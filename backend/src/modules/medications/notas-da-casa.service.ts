import {
  BadRequestException, ConflictException, ForbiddenException,
  Inject, Injectable, NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../kernel/database/database.service';
import { AuditService } from '../../kernel/audit/audit.service';
import { AuthenticatedUser } from '../../kernel/contracts';
import { hojeNaInstituicao } from '../../kernel/common/tempo';
import { DocumentosService } from '../../kernel/documentos/documentos.service';
import { Folha, diaBR, cargoNoDocumento, imagemGrandeDemais } from '../../kernel/documentos/folha';
import { ArquivosService } from '../../kernel/arquivos/arquivos.service';
import { folhaDaPrestacao, type NotaNaPrestacao, type PapelNaPrestacao } from './prestacao-folha';
import { paginasDoPdf } from '../../kernel/documentos/paginas-do-pdf';
import { cnpjConfere, formatarCnpj, normalizarCnpj } from '../../kernel/common/cnpj';
import { valorDoItem } from '../../kernel/common/dinheiro.regra';
import { formatarChave, normalizarChave, numeroDaNota, partesDaChave } from '../../kernel/common/chave-da-nota.regra';
import { LE_O_ARMARIO, reais, periodoDoCorpo, rotuloDaCasa, abrirDocumento } from './armario-e-notas.comum';

/** Os papéis de uma nota (fase 342). */
export const TIPOS_DE_PAPEL = ['nota', 'danfe', 'dacte', 'comprovante'];

/**
 * AS NOTAS E O FINANCEIRO DA CASA (fase 383, saídos do `medications.service.ts`).
 *
 * A nota de compra nasceu com o remédio (fase 161) e virou a nota de todo gasto
 * da casa (fase 343): os tipos de gasto, o período de prestação, o fechamento,
 * a prestação do mês, o lançamento, a correção, a retirada e os papéis. As rotas
 * continuam em `/medications/...` e no mesmo controlador; só o lugar do código
 * mudou.
 */
@Injectable()
export class NotasDaCasaService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(DocumentosService) private readonly documentos: DocumentosService,
    @Inject(ArquivosService) private readonly arquivos: ArquivosService,
  ) {}

  /**
   * As compras do período, com o gasto somado.
   *
   * A soma é do PERÍODO e da CASA, nunca por comprador: quem comprou tem nome
   * em cada linha, mas somar por pessoa é medir gente.
   */
  async compras(user: AuthenticatedUser, houseId: string, de: string, ate: string, tipo?: string | null) {
    return this.db.asUser(user.id, async (c) => {
      const { rows: todas } = await c.query(
        `SELECT * FROM app_compras_de_medicamento($1,$2::date,$3::date)`, [houseId, de, ate]);
      /* O tipo de gasto (fase 343): a Saúde pede só as notas de remédio; o Financeiro, todas ou um tipo. */
      let rows = todas;
      if (tipo) {
        const { rows: [k] } = await c.query(
          `SELECT id FROM house_expense_kind WHERE id::text = $1 OR code = $1`, [tipo]);
        rows = todas.filter((r: any) => r.tipo_id === (k?.id ?? null));
      }
      const linhas = rows.map((r: any) => {
        const itensDaNota = (r.itens_nf ?? []).map((i: any) => ({
          medicamento: i.medicamento, quantidade: Number(i.quantidade), unidade: i.unidade,
          valorUnitarioCentavos: i.valorUnitarioCentavos, lote: i.lote, validade: i.validade,
        }));
        /* A soma dos itens com valor (fase 341), ao lado do total: quando as duas não batem,
           a prestação mostra, e quem confere decide se é frete, desconto ou engano. */
        const comValor = itensDaNota.filter((i: any) => i.valorUnitarioCentavos != null);
        const somaDosItensCentavos = comValor.length
          ? comValor.reduce((n: number, i: any) => n + valorDoItem(i.quantidade, i.valorUnitarioCentavos), 0) : null;
        return {
        id: r.id, em: r.em, itens: r.itens, fornecedor: r.fornecedor,
        totalCentavos: r.total_cents, nota: r.nota, observacao: r.observacao,
        temAnexo: r.tem_anexo === true, nomeDoAnexo: r.nome_do_anexo,
        compradoPor: r.comprado_por,
        cnpj: r.cnpj ? formatarCnpj(r.cnpj) : null,
        /* A chave do DANFE em blocos de quatro, como está no papel (fase 342). */
        chave: r.chave ? formatarChave(r.chave) : null,
        referencia: r.referencia ?? null,
        itensDaNota,
        somaDosItensCentavos,
        somaDiferenteDoTotal: somaDosItensCentavos != null && r.total_cents != null && somaDosItensCentavos !== r.total_cents,
        /* Os papéis da nota (fase 342): a nota, o DANFE, o DACTE e o comprovante, quantos forem. */
        papeis: (r.papeis ?? []).map((d: any) => ({
          id: d.id, tipo: d.tipo, nome: d.nome, mime: d.mime, em: d.em, por: d.por,
        })),
        temComprovante: (r.papeis ?? []).some((d: any) => d.tipo === 'comprovante'),
        /* O que mudou na nota, com quem e o motivo: nada se apaga. */
        mudancas: (r.mudancas ?? []).map((m: any) => ({
          tipo: m.tipo, em: m.em, por: m.por, motivo: m.motivo, antes: m.antes, depois: m.depois,
        })),
        /* A nota retirada fica na lista e sai das somas. */
        retirada: r.retirada_em
          ? { em: r.retirada_em, por: r.retirada_por, motivo: r.motivo_da_retirada } : null,
        tipoId: r.tipo_id ?? null, tipo: r.tipo ?? null,
      };
      });
      /* As somas contam só as notas que valem: a retirada fica na lista, dita, e fora da conta. */
      const valem = linhas.filter((l) => !l.retirada);
      return {
        linhas,
        gastoCentavos: valem.reduce((n, l) => n + (l.totalCentavos ?? 0), 0),
        /* As notas sem valor lançado (fase 341): o gasto acima não as soma, e quem lê o total
           precisa saber que ele é menor do que o gasto de verdade até elas terem valor. */
        semValor: valem.filter((l) => l.totalCentavos == null).length,
        somaDiferente: valem.filter((l) => l.somaDiferenteDoTotal).length,
        /* Quantas linhas ainda estão sem o papel. A prestação de contas para
           por causa delas, e no fim do mês ninguém lembra qual foi. */
        semAnexo: valem.filter((l) => !l.temAnexo).length,
        semComprovante: valem.filter((l) => !l.temComprovante).length,
        retiradas: linhas.length - valem.length,
      };
    });
  }

  /**
   * O que a pessoa digitou no CNPJ, no número e na chave, conferido junto (fases 341 e 342).
   * Com a chave, o CNPJ e o número que ela diz valem: o que foi digitado diferente é recusado, e
   * o que ficou em branco se completa por ela.
   */
  private conferirCnpjENota(input: { cnpj?: unknown; nota?: unknown; chave?: unknown }) {
    let cnpj: string | null = null;
    if (input.cnpj != null && String(input.cnpj).trim() !== '') {
      cnpj = normalizarCnpj(String(input.cnpj));
      if (!cnpjConfere(cnpj)) {
        throw new BadRequestException('Este CNPJ não confere. Os dígitos verificadores não batem. Confira na nota.');
      }
    }
    let nota: string | null = input.nota != null && String(input.nota).trim() !== '' ? String(input.nota).trim() : null;
    let chave: string | null = null;
    if (input.chave != null && String(input.chave).trim() !== '') {
      chave = normalizarChave(String(input.chave));
      if (chave.length !== 44) {
        throw new BadRequestException(`A chave de acesso tem 44 caracteres, e aqui há ${chave.length}. Confira no DANFE, acima do código de barras.`);
      }
      const partes = partesDaChave(chave);
      if (!partes) {
        throw new BadRequestException('Esta chave de acesso não confere: o último dígito não bate com os outros. Confira no DANFE.');
      }
      if (cnpj && cnpj !== partes.cnpj) {
        throw new BadRequestException(`A chave diz o CNPJ ${formatarCnpj(partes.cnpj)}, e o CNPJ escrito é outro. Confira os dois na nota.`);
      }
      if (nota && numeroDaNota(nota) !== partes.numero) {
        throw new BadRequestException(`A chave diz a nota número ${partes.numero}, e o número escrito é outro. Confira os dois na nota.`);
      }
      cnpj = cnpj ?? partes.cnpj;
      nota = nota ?? partes.numero;
    }
    return { cnpj, nota, chave };
  }

  /** O tipo pedido: o id de um tipo, ou nada (a nota de remédio, como antes da fase 343). */
  private async tipoPedido(_c: unknown, tipoId?: string | null) {
    if (tipoId == null || tipoId === '') return null;
    if (typeof tipoId !== 'string' || !/^[0-9a-f-]{36}$/i.test(tipoId)) {
      throw new BadRequestException('Escolha o tipo do gasto na lista.');
    }
    return tipoId;
  }

  /* ---------------- O financeiro da casa (fase 343) ---------------- */

  /** Os tipos de gasto da casa: os oito da Fundação e os da casa, em ordem. */
  async tiposDeGasto(user: AuthenticatedUser, houseId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows: [e] } = await c.query(`SELECT app_house_in_scope($1) AND app_lanca_nota_de_compra() AS pode`, [houseId]);
      if (!e?.pode) throw new NotFoundException('Unidade não encontrada, ou fora do seu alcance.');
      const { rows } = await c.query(
        `SELECT id, code, name, house_id IS NULL AS da_fundacao, app_user_display_name(created_by) AS criado_por
           FROM house_expense_kind
          WHERE archived_at IS NULL AND (house_id IS NULL OR house_id = $1)
          ORDER BY position, name`, [houseId]);
      return rows.map((r: any) => ({ id: r.id, codigo: r.code, nome: r.name, daFundacao: r.da_fundacao,
        criadoPor: r.criado_por ?? null }));
    });
  }

  async criarTipoDeGasto(user: AuthenticatedUser, input: { houseId?: string; nome?: string }) {
    if (typeof input?.houseId !== 'string' || !/^[0-9a-f-]{36}$/i.test(input.houseId)) {
      throw new BadRequestException('Diga de que casa é o tipo.');
    }
    try {
      const id = await this.db.asUser(user.id, async (c) => {
        const { rows: [r] } = await c.query(`SELECT app_criar_tipo_de_gasto($1, $2) AS id`, [input.houseId, input.nome ?? '']);
        return r.id as string;
      });
      await this.audit.log({ action: 'finance.kind_created', actorId: user.id, institutionId: user.institutionId,
        houseId: input.houseId, entity: 'house_expense_kind', entityId: id, detail: {} });
      return { id };
    } catch (e: any) {
      const m = String(e?.message ?? '');
      if (m.includes('nome_do_tipo')) throw new BadRequestException('Escreva o nome do tipo, de 3 a 60 letras.');
      if (m.includes('tipo_aposentado')) throw new BadRequestException('Este tipo saiu da lista da Fundação e não volta como tipo da casa. A comida das casas é comprada pelo Pão e fica com as cozinhas.');
      if (m.includes('tipo_repetido')) throw new ConflictException('Esta casa já tem um tipo com este nome.');
      if (m.includes('sem_permissao_tipo')) throw new ForbiddenException('Os tipos da casa são criados pela técnica e pela coordenação.');
      throw e;
    }
  }

  async arquivarTipoDeGasto(user: AuthenticatedUser, id: string) {
    try {
      const casa = await this.db.asUser(user.id, async (c) => {
        const { rows: [r] } = await c.query(`SELECT app_arquivar_tipo_de_gasto($1) AS casa`, [id]);
        return r.casa as string;
      });
      await this.audit.log({ action: 'finance.kind_archived', actorId: user.id, institutionId: user.institutionId,
        houseId: casa, entity: 'house_expense_kind', entityId: id, detail: {} });
      return { ok: true };
    } catch (e: any) {
      if (String(e?.message ?? '').includes('tipo_inexistente')) {
        throw new NotFoundException('Este tipo não foi encontrado. Os oito tipos da Fundação não se arquivam.');
      }
      throw e;
    }
  }

  /** O período de prestação que contém o dia, o dia do fechamento e os fechamentos da casa. */
  async periodoDaCasa(user: AuthenticatedUser, houseId: string, dia?: string) {
    const ref = dia || hojeNaInstituicao();
    return this.db.asUser(user.id, async (c) => {
      const { rows: [e] } = await c.query(`SELECT app_house_in_scope($1) AND app_lanca_nota_de_compra() AS pode`, [houseId]);
      if (!e?.pode) throw new NotFoundException('Unidade não encontrada, ou fora do seu alcance.');
      const { rows: [p] } = await c.query(
        `SELECT de::text AS de, ate::text AS ate, app_dia_do_fechamento($1) AS dia FROM app_periodo_da_casa($1, $2::date)`,
        [houseId, ref]);
      const { rows: fechados } = await c.query(
        `SELECT id, period_start::text AS de, period_end::text AS ate, closed_at, app_user_display_name(closed_by) AS por,
                summary, reopened_at, app_user_display_name(reopened_by) AS reaberto_por, reopen_reason
           FROM house_closing WHERE house_id = $1 ORDER BY period_end DESC, closed_at DESC LIMIT 24`, [houseId]);
      const comoFechamento = (f: any) => ({
        id: f.id, de: f.de, ate: f.ate, em: f.closed_at, por: f.por, resumo: f.summary,
        reaberto: f.reopened_at ? { em: f.reopened_at, por: f.reaberto_por, motivo: f.reopen_reason } : null,
      });
      const lista = fechados.map(comoFechamento);
      /* O fechamento que vale para ESTE período se pergunta ao banco, e não à lista dos 24
         mais novos (fase 363): o período de três anos atrás também tem fechamento, e a lista
         curta o dava como aberto, na tela e na prestação. */
      const { rows: [vale] } = await c.query(
        `SELECT id, period_start::text AS de, period_end::text AS ate, closed_at, app_user_display_name(closed_by) AS por,
                summary, reopened_at, app_user_display_name(reopened_by) AS reaberto_por, reopen_reason
           FROM house_closing
          WHERE house_id = $1 AND reopened_at IS NULL AND period_start <= $3::date AND period_end >= $2::date
          ORDER BY closed_at DESC LIMIT 1`, [houseId, p.de, p.ate]);
      const fechamento = vale ? comoFechamento(vale) : null;
      return { de: p.de, ate: p.ate, diaDoFechamento: Number(p.dia), fechamento, fechamentos: lista };
    });
  }

  async escolherDiaDoFechamento(user: AuthenticatedUser, input: { houseId?: string; diaDoMes?: number }) {
    const dia = Number(input?.diaDoMes);
    if (typeof input?.houseId !== 'string' || !Number.isInteger(dia) || dia < 0 || dia > 28) {
      throw new BadRequestException('Escolha o dia do fechamento: de 1 a 28, ou o último dia do mês.');
    }
    try {
      await this.db.asUser(user.id, (c) => c.query(`SELECT app_escolher_dia_do_fechamento($1, $2::smallint)`, [input.houseId, dia]));
    } catch (e: any) {
      if (String(e?.message ?? '').includes('sem_permissao_fechamento')) {
        throw new ForbiddenException('O dia do fechamento é escolhido pela coordenação da casa.');
      }
      throw e;
    }
    await this.audit.log({ action: 'finance.closing_day', actorId: user.id, institutionId: user.institutionId,
      houseId: input.houseId, entity: 'house', entityId: input.houseId, detail: { dia } });
    return { ok: true };
  }

  /**
   * O RESUMO DO PERÍODO: o gasto por tipo e o que está a conferir. É a mesma conta da lista, da
   * prestação e do fechamento.
   */
  async resumoDoGasto(user: AuthenticatedUser, houseId: string, de: string, ate: string) {
    const lista = await this.compras(user, houseId, de, ate);
    const porTipo = await this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(`SELECT * FROM app_gasto_da_casa($1, $2::date, $3::date)`, [houseId, de, ate]);
      return rows.map((r: any) => ({ tipoId: r.tipo_id, tipo: r.tipo, daFundacao: r.da_fundacao,
        notas: Number(r.notas), totalCentavos: Number(r.total_cents), semValor: Number(r.sem_valor) }));
    });
    const valem = lista.linhas.filter((l) => !l.retirada);
    return {
      de, ate, gastoCentavos: lista.gastoCentavos, notas: valem.length, porTipo,
      aConferir: {
        semValor: lista.semValor, semNota: lista.semAnexo, semComprovante: lista.semComprovante,
        somaDiferente: lista.somaDiferente, retiradas: lista.retiradas,
      },
    };
  }

  /** FECHAR o período que contém o dia: a coordenação, com o resumo daquele instante. */
  async fecharPeriodo(user: AuthenticatedUser, input: { houseId?: string; dia?: string }) {
    if (typeof input?.houseId !== 'string' || !/^[0-9a-f-]{36}$/i.test(input.houseId)) {
      throw new BadRequestException('Diga de que casa é o fechamento.');
    }
    if (input.dia != null && !/^\d{4}-\d{2}-\d{2}$/.test(String(input.dia))) {
      throw new BadRequestException('Diga um dia do período, como 2026-12-02.');
    }
    const p = await this.periodoDaCasa(user, input.houseId, input.dia);
    if (p.ate > hojeNaInstituicao()) {
      throw new BadRequestException(`O período vai até ${diaBR(p.ate)}. Ele fecha a partir desse dia.`);
    }
    let resumo = await this.resumoDoGasto(user, input.houseId, p.de, p.ate);
    try {
      /* O banco confere o resumo depois da trava (fase 347): se uma nota entrou no meio, conta de novo. */
      let id = '';
      for (let tentativa = 1; ; tentativa++) {
        try {
          id = await this.db.asUser(user.id, async (c) => {
            const { rows: [r] } = await c.query(`SELECT app_fechar_periodo($1, $2::date, $3::date, $4::jsonb) AS id`,
              [input.houseId, p.de, p.ate, JSON.stringify(resumo)]);
            return r.id as string;
          });
          break;
        } catch (e: any) {
          if (tentativa >= 3 || !String(e?.message ?? '').includes('resumo_mudou')) throw e;
          resumo = await this.resumoDoGasto(user, input.houseId, p.de, p.ate);
        }
      }
      await this.audit.log({ action: 'finance.period_closed', actorId: user.id, institutionId: user.institutionId,
        houseId: input.houseId, entity: 'house_closing', entityId: id, detail: { de: p.de, ate: p.ate } });
      return { id, de: p.de, ate: p.ate, resumo };
    } catch (e: any) {
      const m = String(e?.message ?? '');
      if (m.includes('periodo_ja_fechado')) throw new ConflictException('Este período já está fechado.');
      if (m.includes('resumo_mudou')) throw new ConflictException('As notas do período mudaram enquanto o mês fechava. Tente de novo.');
      if (m.includes('sem_permissao_fechamento')) throw new ForbiddenException('O mês é fechado pela coordenação da casa.');
      if (m.includes('periodo_invalido')) throw new BadRequestException('Este período ainda não terminou.');
      throw e;
    }
  }

  async reabrirPeriodo(user: AuthenticatedUser, id: string, input: { motivo?: string }) {
    try {
      const casa = await this.db.asUser(user.id, async (c) => {
        const { rows: [r] } = await c.query(`SELECT app_reabrir_periodo($1, $2) AS casa`, [id, input?.motivo ?? null]);
        return r.casa as string;
      });
      await this.audit.log({ action: 'finance.period_reopened', actorId: user.id, institutionId: user.institutionId,
        houseId: casa, entity: 'house_closing', entityId: id, detail: {} });
      return { ok: true };
    } catch (e: any) {
      const m = String(e?.message ?? '');
      if (m.includes('motivo_obrigatorio')) throw new BadRequestException('Escreva o motivo de reabrir, com pelo menos 5 letras.');
      if (m.includes('fechamento_inexistente')) throw new NotFoundException('Este fechamento não foi encontrado, ou já foi reaberto.');
      throw e;
    }
  }

  /**
   * A PRESTAÇÃO DE CONTAS DO MÊS (fase 344; pedido do dono em 02/12): o período que contém o dia,
   * em Word, PDF ou Excel, com o timbre; as notas em ordem e, no Word e no PDF, os papéis de cada
   * uma, na mesma ordem. Os papéis saem pela função que abre e registra a abertura, como na tela; o
   * PDF de nota escaneada entra com as páginas desenhadas.
   */
  async prestacao(user: AuthenticatedUser, input: { houseId?: string; dia?: string; formato?: string; finalidade?: string }) {
    if (typeof input?.houseId !== 'string' || !/^[0-9a-f-]{36}$/i.test(input.houseId)) {
      throw new BadRequestException('Diga de que casa é a prestação.');
    }
    const formato = input.formato === 'pdf' || input.formato === 'xlsx' || input.formato === 'docx' ? input.formato : null;
    if (!formato) throw new BadRequestException('Escolha o formato: Word, PDF ou Excel.');
    if (input.dia != null && !/^\d{4}-\d{2}-\d{2}$/.test(String(input.dia))) {
      throw new BadRequestException('Diga um dia do período, como 2026-12-02.');
    }
    if (String(input.finalidade ?? '').trim().length < 10) {
      throw new BadRequestException('Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const p = await this.periodoDaCasa(user, input.houseId, input.dia);
    const casa = await rotuloDaCasa(this.db, user, input.houseId);
    const lista = await this.compras(user, input.houseId, p.de, p.ate);
    const resumo = await this.resumoDoGasto(user, input.houseId, p.de, p.ate);
    const NOME: Record<string, string> = { nota: 'Nota fiscal', danfe: 'DANFE', dacte: 'DACTE', comprovante: 'Comprovante de pagamento' };
    const notas: NotaNaPrestacao[] = [];
    /* O TETO DO PAPEL (fase 347): sem ele, um mês com muitos PDFs longos desenhava milhares de páginas
       e prendia o servidor. Passado o teto, o papel fica no registro e a folha diz isso. */
    let paginasNoPapel = 0;
    const TETO = { paginas: 150, bytes: 120 * 1024 * 1024 };
    let bytesNoPapel = 0;
    const cheio = () => paginasNoPapel >= TETO.paginas || bytesNoPapel >= TETO.bytes;
    const NO_REGISTRO = 'A prestação chegou ao limite de páginas; este papel está no registro.';
    for (const l of lista.linhas) {
      const papeis: PapelNaPrestacao[] = [];
      if (!l.retirada) {
        for (const papel of l.papeis) {
          /* A planilha diz quais papéis a nota tem, sem as fotos. */
          if (formato === 'xlsx') { papeis.push({ tipo: papel.tipo, nome: papel.nome, foto: null }); continue; }
          if (cheio()) { papeis.push({ tipo: papel.tipo, nome: papel.nome, foto: null, semFoto: NO_REGISTRO }); continue; }
          const a: any = await this.db.asUser(user.id, async (c) => {
            const { rows: [row] } = await c.query(`SELECT * FROM app_abrir_papel_da_nota($1)`, [papel.id]);
            return row;
          });
          const bytes = a?.out_key ? await this.arquivos.ler(a.out_key) : null;
          if (!bytes) { papeis.push({ tipo: papel.tipo, nome: papel.nome, foto: null, semFoto: 'O arquivo não está no acervo.' }); continue; }
          if (/^image\/(png|jpeg)$/.test(a.out_mime ?? '') && imagemGrandeDemais(new Uint8Array(bytes))) {
            papeis.push({ tipo: papel.tipo, nome: papel.nome, foto: null, semFoto: 'A imagem é grande demais para o papel; o arquivo está no registro.' });
          } else if (/^image\/(png|jpeg)$/.test(a.out_mime ?? '')) {
            paginasNoPapel++; bytesNoPapel += bytes.length;
            papeis.push({ tipo: papel.tipo, nome: papel.nome, foto: { tipo: a.out_mime, dados: new Uint8Array(bytes) } });
          } else if (a.out_mime === 'application/pdf') {
            const r = await paginasDoPdf(bytes);
            if (r.falhou || !r.paginas.length) papeis.push({ tipo: papel.tipo, nome: papel.nome, foto: null, semFoto: 'O PDF não pôde ser reproduzido no papel; o arquivo está no registro.' });
            const cabem = r.paginas.slice(0, Math.max(0, TETO.paginas - paginasNoPapel));
            paginasNoPapel += cabem.length; bytesNoPapel += cabem.reduce((n, pg) => n + pg.length, 0);
            if (cabem.length < r.paginas.length) papeis.push({ tipo: papel.tipo, nome: papel.nome, foto: null, semFoto: NO_REGISTRO });
            cabem.forEach((pg, k) => papeis.push({ tipo: papel.tipo, nome: papel.nome, pagina: r.paginas.length > 1 ? k + 1 : undefined,
              foto: { tipo: 'image/png', dados: new Uint8Array(pg) } }));
            /* O PDF maior que o desenho de páginas (fase 363, achado da revisão de fora): um papel
               de 21 páginas saía com 20, sem dizer. Hoje o papel diz quantas foram e quantas são. */
            if (!r.falhou && r.total > r.paginas.length && cabem.length === r.paginas.length) {
              papeis.push({ tipo: papel.tipo, nome: papel.nome, foto: null,
                semFoto: `O papel tem ${r.total} páginas; aqui estão as ${r.paginas.length} primeiras, e o arquivo inteiro está no registro.` });
            }
          } else {
            papeis.push({ tipo: papel.tipo, nome: papel.nome, foto: null, semFoto: `O ${NOME[papel.tipo] ?? 'papel'} está no registro em outro formato.` });
          }
        }
      }
      notas.push({
        em: String(l.em).slice(0, 10), tipo: l.tipo, fornecedor: l.fornecedor, cnpj: l.cnpj, nota: l.nota, chave: l.chave,
        totalCentavos: l.totalCentavos, itens: l.itens, compradoPor: l.compradoPor,
        itensDaNota: l.itensDaNota, somaDosItensCentavos: l.somaDosItensCentavos, somaDiferenteDoTotal: l.somaDiferenteDoTotal,
        temAnexo: l.temAnexo, temComprovante: l.temComprovante,
        retirada: l.retirada ? { em: String(l.retirada.em), por: l.retirada.por, motivo: l.retirada.motivo } : null,
        mudancas: l.mudancas.map((m: any) => ({ tipo: m.tipo, em: hojeNaInstituicao(new Date(m.em)), por: m.por, motivo: m.motivo,
          campos: Object.keys(m.depois ?? {}) })),
        papeis,
      });
    }
    const folha = folhaDaPrestacao({
      casa, de: p.de, ate: p.ate,
      fechamento: p.fechamento ? { em: hojeNaInstituicao(new Date(p.fechamento.em)), por: p.fechamento.por } : null,
      porTipo: resumo.porTipo, notas, geradoPor: user.fullName, cargo: cargoNoDocumento(user.role),
    });
    return this.documentos.exportarComo(user, folha, {
      entidade: 'house_finance_report', houseId: input.houseId, finalidade: String(input.finalidade).trim(),
    }, formato);
  }

  /** A data da nota, conferida (fase 341). */
  private conferirDataDaNota(em: unknown) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(em ?? '')) || Number.isNaN(Date.parse(`${em}T12:00:00Z`))) {
      throw new BadRequestException('Diga a data da nota, como está no papel.');
    }
    if (String(em) > hojeNaInstituicao()) {
      throw new BadRequestException('A data da nota está no futuro. Confira o dia que está no papel.');
    }
  }

  /** Os itens da nota, conferidos. */
  private conferirItensDaNota(lista: unknown) {
    const itens = Array.isArray(lista) ? lista as any[] : [];
    for (const [n, it] of itens.entries()) {
      const onde = `Item ${n + 1} da nota`;
      if (String(it?.medicamento ?? '').trim().length < 2) {
        throw new BadRequestException(`${onde}: escreva o nome do que foi comprado.`);
      }
      if (!(Number(it.quantidade) > 0)) throw new BadRequestException(`${onde}: a quantidade é maior que zero.`);
      if (it.valorUnitarioCentavos != null
          && (!Number.isInteger(Number(it.valorUnitarioCentavos)) || Number(it.valorUnitarioCentavos) < 0)) {
        throw new BadRequestException(`${onde}: o valor unitário vem em centavos, sem sinal.`);
      }
      if (it.validade && (!/^\d{4}-\d{2}-\d{2}$/.test(it.validade) || Number.isNaN(Date.parse(`${it.validade}T12:00:00Z`)))) {
        throw new BadRequestException(`${onde}: a validade precisa vir como 2026-09-26.`);
      }
    }
    return itens.map((it) => ({
      medicamento: String(it.medicamento).trim(), quantidade: Number(it.quantidade),
      unidade: it.unidade ?? null, valorUnitarioCentavos: it.valorUnitarioCentavos ?? null,
      lote: it.lote ?? null, validade: it.validade || null }));
  }

  /** Os papéis que chegam com a nota ou depois, conferidos antes de guardar. */
  private conferirPapeis(lista: unknown) {
    const papeis = Array.isArray(lista) ? lista as any[] : [];
    for (const [n, p] of papeis.entries()) {
      if (!TIPOS_DE_PAPEL.includes(p?.tipo)) {
        throw new BadRequestException(`Papel ${n + 1}: diga se é a nota, o DANFE, o DACTE ou o comprovante.`);
      }
      if (typeof p?.conteudo !== 'string' || p.conteudo.length < 8) {
        throw new BadRequestException(`Papel ${n + 1}: a foto ou o arquivo não chegou. Tire a foto de novo.`);
      }
    }
    return papeis as { tipo: string; conteudo: string; nomeArquivo?: string }[];
  }

  /** A recusa da nota, dita como a pessoa entende. */
  private recusaDaNota(e: any): never {
    const m = String(e?.message ?? '');
    if (m.includes('nota_repetida:')) {
      throw new ConflictException(`Nota repetida: ${m.split('nota_repetida:')[1].trim()} `
        + 'Uma nota com o mesmo CNPJ e o mesmo número, ou com a mesma chave, já está lançada nesta casa.');
    }
    if (e?.code === '23505' && (m.includes('uq_nota_da_casa') || m.includes('uq_chave_da_nota_na_casa'))) {
      throw new ConflictException('Nota repetida: a mesma nota já foi lançada nesta casa.');
    }
    if (m.includes('nota_noutra_casa')) {
      throw new ConflictException({
        message: 'Esta nota já foi lançada noutra casa da Fundação. Se a compra foi dividida entre as casas, '
          + 'confirme e siga; senão, confira com a outra casa antes de lançar.',
        notaNoutraCasa: true,
      });
    }
    if (m.includes('compra_no_futuro')) {
      throw new BadRequestException('A data da nota está no futuro. Confira o dia que está no papel.');
    }
    if (m.includes('itens_obrigatorios')) {
      throw new BadRequestException('Escreva o que foi comprado. Uma nota sem itens não presta contas de nada.');
    }
    if (m.includes('motivo_obrigatorio')) {
      throw new BadRequestException('Escreva o motivo, com pelo menos 5 letras: ele fica guardado junto do que mudou.');
    }
    if (m.includes('corrigir_nao_apaga')) {
      throw new BadRequestException('O que já está lançado só se troca por outro valor. Para tirar a nota da conta, use Retirar a nota.');
    }
    if (m.includes('nada_mudou')) {
      throw new BadRequestException('Nada mudou na nota: os valores escritos são os que já estavam.');
    }
    if (m.includes('nota_retirada')) {
      throw new BadRequestException('Esta nota está retirada. Devolva a nota antes de corrigir.');
    }
    if (m.includes('periodo_fechado')) {
      throw new ConflictException('O mês desta nota já foi fechado. Para mudar, a coordenação reabre o período, com o motivo.');
    }
    if (m.includes('tipo_nao_e_do_cargo')) {
      throw new ForbiddenException('A Enfermagem e o Gestor Geral lançam as notas de remédio. As outras são da técnica, do Líder Diurno e da coordenação.');
    }
    if (m.includes('tipo_fora_da_lista')) {
      throw new BadRequestException('O tipo desta nota saiu da lista. Ela fica retirada; se o gasto vale, lance de novo no tipo certo.');
    }
    if (m.includes('tipo_de_gasto_invalido')) {
      throw new BadRequestException('Escolha o tipo do gasto na lista desta casa.');
    }
    if (m.includes('tipo_de_papel')) {
      throw new BadRequestException('Diga se o papel é a nota, o DANFE, o DACTE ou o comprovante.');
    }
    if (m.includes('sem_permissao_compra')) {
      throw new ForbiddenException('Lançam e corrigem as notas a Enfermagem, a equipe técnica, o Líder Diurno e a coordenação.');
    }
    if (m.includes('casa_fora_de_escopo') || m.includes('nota_inexistente')) {
      throw new NotFoundException('Esta nota não foi encontrada, ou está fora do seu alcance.');
    }
    throw e;
  }

  /**
   * A nota entra digitalizada (`conteudo`), por referência no Drive
   * (`anexoRef`), ou sem papel nenhum — este último é o caso que o resumo conta
   * como pendente, e ele existe porque quem lança o gasto no fim do mês muitas
   * vezes ainda vai atrás da nota.
   */
  async registrarCompra(user: AuthenticatedUser, input: {
    houseId: string; em: string; itens?: string; fornecedor?: string; cnpj?: string;
    totalCentavos?: number | null; nota?: string; observacao?: string; chave?: string;
    anexoRef?: string; anexoNome?: string; conteudo?: string; mesmoNoutraCasa?: boolean; tipoId?: string;
    papeis?: { tipo: string; conteudo: string; nomeArquivo?: string }[];
    itensDaNota?: { medicamento?: string; quantidade?: number; unidade?: string;
                    valorUnitarioCentavos?: number | null; lote?: string; validade?: string }[];
  }) {
    /* O CNPJ, o número e a chave, conferidos juntos: são eles que impedem a mesma nota de entrar
       duas vezes na prestação de contas. */
    const { cnpj, nota, chave } = this.conferirCnpjENota(input);
    /* A data da nota (fase 341): uma data trocada leva a nota para outro mês da prestação. */
    this.conferirDataDaNota(input.em);
    if (input.totalCentavos != null
        && (!Number.isInteger(Number(input.totalCentavos)) || Number(input.totalCentavos) < 0)) {
      throw new BadRequestException('O total da nota vem em centavos, sem sinal (ex.: 4590 para R$ 45,90).');
    }
    const itens = this.conferirItensDaNota(input.itensDaNota);
    const papeis = this.conferirPapeis(input.papeis);
    try {
      const guardado = await this.arquivos.guardar(input.conteudo);
      const guardados: { p: { tipo: string; conteudo: string; nomeArquivo?: string }; g: Awaited<ReturnType<ArquivosService["guardar"]>> }[] = [];
      for (const p of papeis) guardados.push({ p, g: await this.arquivos.guardar(p.conteudo) });
      const r = await this.db.asUser(user.id, async (c) => {
        const { rows: [row] } = await c.query(
          `SELECT * FROM app_registrar_nota_de_compra(
             $1,$2::date,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16,$17,$18)`,
          [input.houseId, input.em, input.itens ?? '', input.fornecedor ?? null, cnpj,
           input.totalCentavos ?? null, nota, input.observacao ?? null,
           input.anexoRef ?? null,
           guardado ? (input.anexoNome || 'Nota fiscal') : (input.anexoNome ?? null),
           guardado?.chave ?? null, guardado?.mime ?? null,
           guardado?.tamanho ?? null, guardado?.sha256 ?? null,
           JSON.stringify(itens), chave, input.mesmoNoutraCasa === true, await this.tipoPedido(c, input.tipoId)]);
        /* Os papéis entram na mesma transação: ou a nota entra com todos, ou não entra. */
        for (const { p, g } of guardados) {
          if (!g) continue;
          await c.query(`SELECT app_anexar_papel_da_nota($1,$2,$3,$4,$5,$6,$7)`,
            [row.compra_id, p.tipo, p.nomeArquivo ?? null, g.chave, g.mime, g.tamanho, g.sha256]);
        }
        return row as { compra_id: string; total_dos_itens: number | null };
      });
      await this.audit.log({
        action: 'medication.purchase', actorId: user.id, institutionId: user.institutionId,
        houseId: input.houseId, entity: 'medication_purchase', entityId: r.compra_id,
        detail: { forma: guardado || papeis.length ? 'arquivo' : (input.anexoRef ? 'referencia' : 'sem_papel'),
                  itens: itens.length, papeis: papeis.length + (guardado ? 1 : 0),
                  chave: chave != null, noutraCasa: input.mesmoNoutraCasa === true },
      });
      /* A soma dos itens não é o total da nota quando há frete ou desconto —
         por isso não recusa: diz, e quem lançou confere. */
      const soma = r.total_dos_itens;
      const total = input.totalCentavos ?? null;
      return {
        id: r.compra_id, totalDosItensCentavos: soma,
        aviso: soma != null && total != null && soma !== total
          ? `A soma dos itens dá ${reais(soma)} e o total da nota é ${reais(total)}. Se há frete ou `
            + 'desconto, está certo; senão, confira a nota.'
          : null,
      };
    } catch (e: any) {
      this.recusaDaNota(e);
    }
  }

  /**
   * COMPLETAR E CORRIGIR A NOTA (fase 342; decidido pelo dono em 02/12).
   *
   * `campos` traz só o que muda. O que estava em branco se completa sem motivo; o que já tinha
   * valor só se troca com o motivo, e o antes fica guardado com quem mudou e quando.
   */
  async corrigirCompra(user: AuthenticatedUser, id: string, input: {
    campos?: Record<string, unknown>; motivo?: string; mesmoNoutraCasa?: boolean;
  }) {
    const entrada = input?.campos && typeof input.campos === 'object' && !Array.isArray(input.campos)
      ? input.campos as Record<string, any> : null;
    if (!entrada || Object.keys(entrada).length === 0) {
      throw new BadRequestException('Diga o que muda na nota.');
    }
    const campos: Record<string, unknown> = {};
    if ('em' in entrada) { this.conferirDataDaNota(entrada.em); campos.em = String(entrada.em); }
    if ('cnpj' in entrada || 'nota' in entrada || 'chave' in entrada) {
      const lido = this.conferirCnpjENota(entrada);
      if ('cnpj' in entrada || ('chave' in entrada && lido.cnpj)) campos.cnpj = lido.cnpj;
      if ('nota' in entrada || ('chave' in entrada && lido.nota)) campos.nota = lido.nota;
      if ('chave' in entrada) campos.chave = lido.chave;
    }
    for (const k of ['fornecedor', 'observacao']) {
      if (k in entrada) campos[k] = entrada[k] == null ? null : String(entrada[k]).trim();
    }
    if ('totalCentavos' in entrada) {
      const t = entrada.totalCentavos;
      if (t != null && (!Number.isInteger(Number(t)) || Number(t) < 0)) {
        throw new BadRequestException('O total da nota vem em centavos, sem sinal (ex.: 4590 para R$ 45,90).');
      }
      campos.totalCentavos = t == null ? null : Number(t);
    }
    if ('tipoId' in entrada) {
      if (typeof entrada.tipoId !== 'string' || !/^[0-9a-f-]{36}$/i.test(entrada.tipoId)) {
        throw new BadRequestException('Escolha o tipo do gasto na lista.');
      }
      campos.tipo = entrada.tipoId;
    }
    if ('itensDaNota' in entrada) {
      const itens = this.conferirItensDaNota(entrada.itensDaNota);
      campos.itens = itens;
    }
    for (const k of Object.keys(entrada)) {
      if (!['em', 'cnpj', 'nota', 'chave', 'fornecedor', 'observacao', 'totalCentavos', 'itensDaNota', 'tipoId'].includes(k)) {
        throw new BadRequestException(`O campo ${k} não se corrige por aqui.`);
      }
    }
    try {
      const r = await this.db.asUser(user.id, async (c) => {
        const { rows: [row] } = await c.query(
          `SELECT * FROM app_corrigir_nota_de_compra($1, $2::jsonb, $3, $4)`,
          [id, JSON.stringify(campos), input.motivo ?? null, input.mesmoNoutraCasa === true]);
        const { rows: [casa] } = await c.query(`SELECT house_id FROM medication_purchase WHERE id = $1`, [id]);
        return { ...row, house_id: casa?.house_id ?? null } as { mudou: number; total_dos_itens: number | null; house_id: string | null };
      });
      await this.audit.log({
        action: 'medication.purchase_change', actorId: user.id, institutionId: user.institutionId,
        houseId: r.house_id, entity: 'medication_purchase', entityId: id,
        detail: { campos: Object.keys(campos), comMotivo: Boolean(String(input.motivo ?? '').trim()) },
      });
      return { ok: true, mudou: r.mudou, totalDosItensCentavos: r.total_dos_itens };
    } catch (e: any) {
      this.recusaDaNota(e);
    }
  }

  /** RETIRAR a nota lançada por engano, ou DEVOLVER a retirada por engano, com o motivo. */
  async retirarCompra(user: AuthenticatedUser, id: string, input: { retirar?: boolean; motivo?: string }) {
    if (typeof input?.retirar !== 'boolean') {
      throw new BadRequestException('Diga se a nota sai da conta ou volta para ela.');
    }
    try {
      const casa = await this.db.asUser(user.id, async (c) => {
        await c.query(`SELECT app_retirar_nota_de_compra($1, $2, $3)`, [id, input.retirar, input.motivo ?? null]);
        const { rows: [x] } = await c.query(`SELECT house_id FROM medication_purchase WHERE id = $1`, [id]);
        return x?.house_id ?? null;
      });
      await this.audit.log({
        action: input.retirar ? 'medication.purchase_withdraw' : 'medication.purchase_return',
        actorId: user.id, institutionId: user.institutionId, houseId: casa,
        entity: 'medication_purchase', entityId: id, detail: {},
      });
      return { ok: true };
    } catch (e: any) {
      this.recusaDaNota(e);
    }
  }

  /** O PAPEL QUE CHEGA DEPOIS: a nota, o DANFE, o DACTE ou o comprovante. */
  async anexarPapelDaCompra(user: AuthenticatedUser, id: string, input: { tipo?: string; conteudo?: string; nomeArquivo?: string }) {
    const [p] = this.conferirPapeis([input ?? {}]);
    try {
      const g = await this.arquivos.guardar(p.conteudo);
      if (!g) throw new BadRequestException('A foto ou o arquivo não chegou. Tire a foto de novo.');
      const r = await this.db.asUser(user.id, async (c) => {
        const { rows: [x] } = await c.query(`SELECT app_anexar_papel_da_nota($1,$2,$3,$4,$5,$6,$7) AS id`,
          [id, p.tipo, p.nomeArquivo ?? null, g.chave, g.mime, g.tamanho, g.sha256]);
        const { rows: [casa] } = await c.query(`SELECT house_id FROM medication_purchase WHERE id = $1`, [id]);
        return { id: x.id as string, house: casa?.house_id ?? null };
      });
      await this.audit.log({
        action: 'medication.purchase_paper', actorId: user.id, institutionId: user.institutionId,
        houseId: r.house, entity: 'medication_purchase', entityId: id, detail: { papel: p.tipo },
      });
      return { id: r.id };
    } catch (e: any) {
      if (e instanceof BadRequestException) throw e;
      this.recusaDaNota(e);
    }
  }

  /** TIRAR o papel posto por engano, com o motivo; o arquivo fica guardado. */
  async tirarPapelDaCompra(user: AuthenticatedUser, docId: string, input: { motivo?: string }) {
    try {
      const r = await this.db.asUser(user.id, async (c) => {
        await c.query(`SELECT app_tirar_papel_da_nota($1, $2)`, [docId, input?.motivo ?? null]);
        const { rows: [x] } = await c.query(
          `SELECT purchase_id, house_id FROM medication_purchase_document WHERE id = $1`, [docId]);
        return x as { purchase_id: string; house_id: string };
      });
      await this.audit.log({
        action: 'medication.purchase_paper_removed', actorId: user.id, institutionId: user.institutionId,
        houseId: r.house_id, entity: 'medication_purchase', entityId: r.purchase_id, detail: {},
      });
      return { ok: true };
    } catch (e: any) {
      this.recusaDaNota(e);
    }
  }

  async abrirPapelDaCompra(user: AuthenticatedUser, docId: string) {
    return abrirDocumento(this.db, this.arquivos, user, 'app_abrir_papel_da_nota', docId, 'nota fiscal');
  }

  /**
   * AS NOTAS DO PERÍODO — em Word, com os itens e a imagem de cada nota
   * digitalizada. PDF não vira imagem: a legenda diz que está no sistema.
   */
  async exportarCompras(user: AuthenticatedUser, input: { houseId?: string; de?: string; ate?: string; finalidade?: string }) {
    const { houseId, de, ate } = periodoDoCorpo(input);
    if (!LE_O_ARMARIO.includes(user.role)) {
      throw new ForbiddenException('As notas de compra são da Enfermagem, da técnica, do líder e da coordenação.');
    }
    const casa = await rotuloDaCasa(this.db, user, houseId);
    const d = await this.compras(user, houseId, de, ate);
    /* A chave do arquivo não é lida direto (a coluna nem é concedida): ela sai
       pela MESMA função que abre a nota na tela, e que registra a abertura. A
       nota embutida no Word é uma nota aberta, e fica escrito que foi. */
    const imagens: NonNullable<Folha['secoes'][number]['imagens']> = [];
    /* As notas que valem; a retirada vai numa parte própria, fora das somas (fase 342). */
    const valem = d.linhas.filter((l) => !l.retirada);
    const retiradas = d.linhas.filter((l) => l.retirada);
    const NOME_DO_PAPEL: Record<string, string> = { nota: 'Nota fiscal', danfe: 'DANFE', dacte: 'DACTE', comprovante: 'Comprovante de pagamento' };
    for (const l of valem) {
      for (const papel of l.papeis) {
        const a: any = await this.db.asUser(user.id, async (c) => {
          const { rows: [row] } = await c.query(`SELECT * FROM app_abrir_papel_da_nota($1)`, [papel.id]);
          return row;
        });
        if (!a?.out_key) continue;
        const bytes = /^image\/(png|jpeg)$/.test(a.out_mime ?? '') ? await this.arquivos.ler(a.out_key) : null;
        imagens.push({
          legenda: `${NOME_DO_PAPEL[papel.tipo] ?? 'Papel'} da nota ${l.nota ?? 'sem número'}, ${l.fornecedor ?? 'fornecedor não informado'}, ${diaBR(String(l.em).slice(0, 10))}`,
          foto: bytes ? { tipo: a.out_mime, dados: new Uint8Array(bytes) } : null,
        });
      }
    }
    const folha: Folha = {
      titulo: 'Notas de compra de medicamentos',
      subtitulo: casa,
      identificacao: [
        { rotulo: 'Período', valor: `${diaBR(de)} a ${diaBR(ate)}` },
        { rotulo: 'Notas', valor: String(valem.length) },
        ...(retiradas.length ? [{ rotulo: 'Notas retiradas, fora do gasto', valor: String(retiradas.length) }] : []),
        { rotulo: d.semValor ? 'Gasto das notas com valor' : 'Gasto no período', valor: reais(d.gastoCentavos) },
        ...(d.semValor ? [{ rotulo: 'Notas sem valor lançado', valor: String(d.semValor) }] : []),
        ...(d.somaDiferente ? [{ rotulo: 'Notas com a soma dos itens diferente do total', valor: String(d.somaDiferente) }] : []),
        ...(d.semAnexo ? [{ rotulo: 'Notas sem documento anexado', valor: String(d.semAnexo) }] : []),
      ],
      secoes: [
        {
          titulo: 'Notas fiscais',
          tabela: {
            cabecalho: ['Data', 'Fornecedor', 'CNPJ', 'Número', 'Total', 'Soma dos itens', 'Lançada por'],
            linhas: valem.map((l) => [diaBR(String(l.em).slice(0, 10)), l.fornecedor ?? '—', l.cnpj ?? '—',
              l.nota ?? '—', l.totalCentavos != null ? reais(l.totalCentavos) : 'sem valor lançado',
              l.somaDosItensCentavos != null
                ? `${reais(l.somaDosItensCentavos)}${l.somaDiferenteDoTotal ? ' (diferente do total)' : ''}` : '—',
              l.compradoPor ?? '—']),
          },
        },
        {
          titulo: 'Itens das notas',
          tabela: {
            cabecalho: ['Nota', 'Medicamento', 'Qtd.', 'Valor unit.', 'Valor do item', 'Lote', 'Validade'],
            linhas: valem.flatMap((l) => l.itensDaNota.map((i: any) => [l.nota ?? '—', i.medicamento,
              `${Number(i.quantidade).toLocaleString('pt-BR')} ${i.unidade}`,
              i.valorUnitarioCentavos != null ? reais(i.valorUnitarioCentavos) : '—',
              i.valorUnitarioCentavos != null ? reais(valorDoItem(i.quantidade, i.valorUnitarioCentavos)) : '—',
              i.lote ?? '—', i.validade ? diaBR(i.validade) : '—'])),
          },
        },
        ...(retiradas.length ? [{
          titulo: 'Notas retiradas',
          tabela: {
            cabecalho: ['Data', 'Fornecedor', 'Número', 'Total', 'Retirada por', 'Motivo'],
            linhas: retiradas.map((l) => [diaBR(String(l.em).slice(0, 10)), l.fornecedor ?? '—', l.nota ?? '—',
              l.totalCentavos != null ? reais(l.totalCentavos) : 'sem valor lançado',
              `${l.retirada!.por ?? '—'}, ${diaBR(hojeNaInstituicao(new Date(l.retirada!.em)))}`,
              l.retirada!.motivo ?? '—']),
          },
        }] : []),
        ...(imagens.length ? [{ titulo: 'Notas digitalizadas', imagens }] : []),
      ],
      geradoPor: user.fullName, cargo: cargoNoDocumento(user.role), assinatura: true,
      ressalva: d.semValor
        ? 'Valores referentes às compras da unidade no período. O gasto soma apenas as notas com valor lançado.'
        : 'Valores referentes às compras da unidade no período.',
    };
    return this.documentos.exportar(user, folha, {
      entidade: 'medication_purchase_report', houseId, finalidade: input.finalidade ?? '',
    });
  }

  async abrirNotaFiscal(user: AuthenticatedUser, id: string) {
    return abrirDocumento(this.db, this.arquivos, user, 'app_abrir_nota_fiscal', id, 'nota fiscal');
  }
}
