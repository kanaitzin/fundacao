import {
  BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException,
} from '@nestjs/common';
import { MARCA_QUEM_NAO_ENTRA } from './portao-das-casas.regra';
import { QUEM_POE_FOTO } from './foto.regra';
import { TODOS_OS_VINCULOS, VINCULOS_DO_CONTATO, rotuloDoVinculo } from './vinculo.regra';
import { createHash } from 'node:crypto';
import { DatabaseService } from '../../kernel/database/database.service';
import { AuditService } from '../../kernel/audit/audit.service';
import { ArquivosService, RegraDoArquivo } from '../../kernel/arquivos/arquivos.service';
import { AuthenticatedUser } from '../../kernel/contracts';
import { formatCpf, isValidCpf, maskCpf, normalizeCpf } from '../../kernel/common/cpf';
import { DIAS_DA_SEMANA, diasEmPortugues } from '../../kernel/common/semana';

/** Quem ESCREVE no cadastro de contatos — e quem autoriza visita (fase 92). */
export const ESCREVE_CONTATO = ['equipe_tecnica', 'coordenador', 'gestor_geral'];
/* Quem põe, troca e tira foto mora na regra (fase 274), lida também pela tela. */
export { QUEM_POE_FOTO };

/* O vínculo mora na regra (fase 330), lida também pela tela e pelo protótipo. */
export { VINCULOS_DO_CONTATO, rotuloDoVinculo };

/**
 * O CONTATO COMO A TELA LÊ — um lugar só (fase 92).
 *
 * O perfil tinha consulta e forma próprias, e devolvia as linhas cruas do
 * banco: contra o servidor de verdade a seção de contatos saía vazia, porque a
 * tela filtra por `ativo` e lê `nome`. Colunas e forma moram aqui, e a lista de
 * contatos e o perfil usam as duas.
 */
export const COLUNAS_DO_CONTATO = `id, name, bond, bond_other, phone, note, restricted, restriction_note,
       active, ended_reason, cpf, visit_authorized, visit_authorized_at,
       visit_weekdays, visit_from, visit_to, visit_note,
       rg, social_name, visit_valid_from::text AS visit_valid_from, visit_valid_to::text AS visit_valid_to,
       app_user_display_name(visit_authorized_by) AS autorizado_por,
       photo_key IS NOT NULL AS tem_foto,
       app_user_display_name(created_by) AS por, created_at`;

/** Quem não pode entrar (fase 356): a marca e até quando para todos que leem os contatos; o
 *  motivo, o banco só entrega à técnica, à coordenação e à gestão (people/1762). */
export const SQL_DOS_IMPEDIMENTOS =
  `SELECT contact_id, ate::text AS ate, desde, por, motivo FROM app_impedimentos_da_crianca($1)`;

export function contatosComImpedimento(rows: any[], impedimentos: any[], papel: string) {
  const porContato = new Map(impedimentos.map((i: any) => [i.contact_id, i]));
  const podeMarcar = MARCA_QUEM_NAO_ENTRA.includes(papel);
  return rows.map((r) => {
    const i: any = porContato.get(r.id);
    return {
      ...contatoParaTela(r, papel),
      naoPodeEntrar: i ? { ate: i.ate ?? null, desde: i.desde, por: i.por, motivo: i.motivo ?? null } : null,
      podeMarcarQueNaoEntra: podeMarcar && !!r.active,
    };
  });
}

export function contatoParaTela(r: any, papel: string) {
  /*
   * O CPF é de TERCEIRO. Inteiro só para quem escreve no cadastro; o educador,
   * que lê os contatos para saber quem aparece no portão, vê os três dígitos
   * do meio — o bastante para conferir um documento, pouco para copiar.
   */
  const inteiro = ESCREVE_CONTATO.includes(papel);
  return {
    id: r.id, nome: r.name,
    vinculo: r.bond,
    vinculoRotulo: rotuloDoVinculo(r.bond, r.bond_other),
    telefone: r.phone, observacao: r.note,
    restrito: r.restricted, motivoDaRestricao: r.restriction_note,
    ativo: r.active, motivoDoEncerramento: r.ended_reason,
    cpf: r.cpf ? (inteiro ? formatCpf(r.cpf) : maskCpf(r.cpf)) : null,
    /* RG e nome social (fase 160): o RG segue a regra do CPF — inteiro só para
       quem escreve no cadastro. */
    rg: r.rg ? (inteiro ? r.rg : `${'•'.repeat(Math.max(String(r.rg).length - 3, 0))}${String(r.rg).slice(-3)}`) : null,
    nomeSocial: r.social_name ?? null,
    autorizadoAVisitar: r.visit_authorized,
    autorizacao: r.visit_authorized ? { por: r.autorizado_por, em: r.visit_authorized_at } : null,
    /*
     * QUANDO ELE PODE VIR (1500).
     *
     * Sai para TODO contato, e não só para o autorizado, porque a técnica combina
     * o horário ANTES de marcar a autorização — e se o campo só aparecesse depois
     * ela teria de autorizar primeiro para poder combinar, o que inverte a ordem
     * dos atos. `dias` vem também escrito em português: quem lê a lista no
     * celular às 20h não conta números de dia da semana.
     */
    visita: {
      dias: (r.visit_weekdays ?? null) as number[] | null,
      diasEscritos: diasEmPortugues(r.visit_weekdays),
      de: r.visit_from, ate: r.visit_to,
      observacao: r.visit_note,
      combinado: Boolean(r.visit_weekdays && r.visit_from),
      /* A validade da autorização (fase 160): de/até, por data. */
      validoDe: r.visit_valid_from ?? null, validoAte: r.visit_valid_to ?? null,
    },
    temFoto: r.tem_foto,
    por: r.por, em: r.created_at,
  };
}


/**
 * A FOTO DE IDENTIFICAÇÃO E OS TELEFONES DE QUEM APARECE.
 *
 * Os dois vêm da lista que a equipe técnica mantém à mão — um documento de
 * texto com as vinte crianças da casa, reenviado inteiro toda vez que uma
 * linha muda. Ele traz, por criança, a filiação, os documentos e os telefones
 * da mãe, do padrinho, da tia e do vínculo comunitário. É esse arquivo solto
 * que este módulo existe para aposentar.
 *
 * **A foto é de identificação, e não é retrato.** A casa recebe vinte
 * crianças, o plantão troca a cada doze horas, e entra gente nova toda semana.
 * A coordenação decidiu em 03/09/2026 que ela não depende de autorização de
 * imagem: serve para a equipe saber quem é quem, e se sair num documento é
 * para o Juízo, que responde pela proteção da criança tanto quanto a casa.
 * Mesmo assim ela NÃO entra em documento nenhum por padrão — quem a quiser
 * numa folha vai ter que pedir, e aí a decisão é de quem pede.
 *
 * **Os contatos são do educador também.** Foi a outra decisão do mesmo dia:
 * quem está com a criança precisa saber quem é a madrinha que aparece no
 * portão. Escrever no cadastro continua sendo da técnica e da coordenação.
 */
/**
 * AS DUAS FOTOS — 4 MB, e SÓ IMAGEM.
 *
 * A regra é mais estreita que a do kernel de propósito, e a diferença tem
 * motivo: um PDF como retrato de uma criança não é documento, é engano — e a
 * folha da portaria desenha a foto num quadro 3×4, onde um PDF não entra.
 * Quatro megabytes é o que uma foto de celular pesa; o dossiê aceita quinze
 * porque lá cabe uma certidão digitalizada de dez páginas.
 */
const A_FOTO: RegraDoArquivo = {
  aceita: ['image/jpeg', 'image/png', 'image/webp'],
  maximo: 4 * 1024 * 1024,
  recusas: {
    vazio: 'A foto chegou vazia.',
    grande: 'A foto passa de 4 MB. A do celular costuma resolver.',
    tipo: 'Envie uma foto em JPG, PNG ou WEBP.',
  },
};

@Injectable()
export class ContatosService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(ArquivosService) private readonly arquivos: ArquivosService,
  ) {}

  private readonly VINCULOS = VINCULOS_DO_CONTATO;

  vocabulario() {
    return {
      vinculos: this.VINCULOS,
      /*
       * A frase que a tela mostra sobre a ordem. O vínculo é um RÓTULO e não
       * uma hierarquia: em várias dessas histórias, quem aparece é a
       * madrinha, e não a genitora.
       */
      nota: 'O vínculo diz quem é, não quem vale mais. Contato com aproximação '
        + 'suspensa entra marcado, com o motivo — quem descobre isso às 23h descobre tarde.',
      /* Os dias vêm do kernel: a mesma numeração da rotina da casa (1500). */
      dias: DIAS_DA_SEMANA,
      notaDaVisita: 'O dia e a hora são deste visitante, e não da casa: a avó que vem de '
        + 'ônibus vem no sábado de manhã, e o padrinho que trabalha vem à noite. Sai '
        + 'impresso na folha da guarita — quem está no portão às 21h de uma terça precisa '
        + 'dele para não ter de escolher entre barrar um familiar autorizado e deixar '
        + 'entrar quem não é da hora.',
    };
  }

  // ------------------------------------------------------------- Contatos

  async listar(user: AuthenticatedUser, personId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT ${COLUNAS_DO_CONTATO}
           FROM person_contact WHERE person_id = $1
          ORDER BY active DESC, restricted DESC, name`, [personId]);
      /* Quem não pode entrar (fase 356): a marca e até quando para todos que leem os
         contatos; o motivo só para a técnica, a coordenação e a gestão (o banco decide). */
      const { rows: imp } = await c.query(SQL_DOS_IMPEDIMENTOS, [personId]);
      return contatosComImpedimento(rows, imp, user.role);
    });
  }

  /**
   * QUEM NÃO ENTRA (fase 356): a técnica ou a coordenação marca que este contato não pode
   * entrar na casa, com o motivo e, se houver, até quando. O banco recusa a entrada e a espera
   * dele por qualquer caminho, e a portaria passa a ver só o nome, a foto e até quando.
   */
  async impedir(user: AuthenticatedUser, contatoId: string, input: { motivo?: unknown; ate?: unknown }) {
    if (input.motivo != null && typeof input.motivo !== 'string') throw new BadRequestException('O motivo precisa ser um texto.');
    if (input.ate != null && typeof input.ate !== 'string') throw new BadRequestException('A data de até quando não é uma data.');
    const motivo = ((input.motivo as string) ?? '').trim();
    if (motivo.length < 10) {
      throw new BadRequestException('Escreva por que esta pessoa não pode entrar (pelo menos 10 caracteres). Só a equipe técnica e a coordenação leem.');
    }
    if (motivo.length > 500) throw new BadRequestException('O motivo passa de 500 caracteres.');
    const ate = ((input.ate as string) ?? '') || null;
    if (ate && !/^\d{4}-\d{2}-\d{2}$/.test(ate)) throw new BadRequestException('A data de até quando não é uma data.');
    return this.db.asUser(user.id, async (c) => {
      await c.query(`SELECT app_impedir_contato($1, $2::date, $3)`, [contatoId, ate, motivo]);
      return { ok: true };
    }).catch((e) => this.traduzImpedimento(e));
  }

  async encerrarImpedimento(user: AuthenticatedUser, contatoId: string, input: { motivo?: unknown }) {
    if (input.motivo != null && typeof input.motivo !== 'string') throw new BadRequestException('O motivo precisa ser um texto.');
    const motivo = ((input.motivo as string) ?? '').trim();
    if (motivo.length < 10) {
      throw new BadRequestException('Escreva por que a pessoa volta a poder entrar (pelo menos 10 caracteres).');
    }
    if (motivo.length > 500) throw new BadRequestException('O motivo passa de 500 caracteres.');
    return this.db.asUser(user.id, async (c) => {
      await c.query(`SELECT app_encerrar_impedimento($1, $2)`, [contatoId, motivo]);
      return { ok: true };
    }).catch((e) => this.traduzImpedimento(e));
  }

  private traduzImpedimento(e: any): never {
    const m = String(e?.message ?? '');
    if (m.includes('contato_inexistente')) throw new NotFoundException('Contato não encontrado, ou fora do seu alcance.');
    if (m.includes('impedimento_da_casa')) {
      throw new ForbiddenException('Marcar quem não pode entrar é da equipe técnica e da coordenação.');
    }
    if (m.includes('crianca_sem_casa')) throw new BadRequestException('A criança não está numa casa agora.');
    if (m.includes('motivo_obrigatorio')) throw new BadRequestException('Escreva o motivo (pelo menos 10 caracteres).');
    if (m.includes('texto_longo')) throw new BadRequestException('O motivo passa de 500 caracteres.');
    if (m.includes('data_passada')) throw new BadRequestException('A data de até quando já passou.');
    if (m.includes('ja_impedido')) throw new ConflictException('Esta pessoa já está marcada como quem não pode entrar.');
    if (m.includes('sem_impedimento')) throw new NotFoundException('Esta pessoa não está marcada como quem não pode entrar.');
    if (m.includes('invalid input syntax for type date') || m.includes('date/time field value out of range')) {
      throw new BadRequestException('A data de até quando não é uma data.');
    }
    throw e;
  }


  async criar(user: AuthenticatedUser, personId: string, input: {
    nome?: string; vinculo?: string; vinculoOutro?: string; telefone?: string;
    observacao?: string; restrito?: boolean; motivoDaRestricao?: string; cpf?: string;
  }) {
    const cpf = this.cpfOuNulo(input.cpf);
    if (!(input.nome ?? '').trim()) {
      throw new BadRequestException('Escreva o nome de quem é este contato.');
    }
    if (!this.VINCULOS.some((v) => v.code === input.vinculo)) {
      throw new BadRequestException('Informe o vínculo desta pessoa com o acolhido.');
    }
    if (input.vinculo === 'outro' && !(input.vinculoOutro ?? '').trim()) {
      throw new BadRequestException('Em "outro", escreva qual é o vínculo.');
    }
    /*
     * Restrição sem motivo não entra. Um telefone marcado como "não acionar",
     * sem dizer por quê, vira uma proibição que ninguém sabe se ainda vale — e
     * a educadora de plantão fica sem saber se pode chamar a avó às duas da
     * manhã.
     */
    if (input.restrito && (input.motivoDaRestricao ?? '').trim().length < 10) {
      throw new BadRequestException(
        'Escreva por que este contato tem aproximação restrita. Quem ler às 23h '
        + 'precisa saber se ainda vale.');
    }

    return this.db.asUser(user.id, async (c) => {
      try {
        const { rows: [r] } = await c.query(
          `INSERT INTO person_contact (person_id, name, bond, bond_other, phone, note,
                                       restricted, restriction_note, cpf, created_by, updated_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$10,$9,$9) RETURNING id`,
          [personId, input.nome!.trim(), input.vinculo,
           input.vinculo === 'outro' ? input.vinculoOutro!.trim() : null,
           (input.telefone ?? '').trim() || null, (input.observacao ?? '').trim() || null,
           !!input.restrito, input.restrito ? input.motivoDaRestricao!.trim() : null,
           user.id, cpf]);
        await this.audit.log({
          action: 'contato.criado', actorId: user.id, institutionId: user.institutionId,
          houseId: await this.audit.casaDoAcolhido(user.id, personId, c),
          entity: 'person_contact', entityId: r.id,
          // Metadado, nunca conteúdo: o vínculo, e não o nome nem o telefone.
          detail: { vinculo: input.vinculo, restrito: !!input.restrito },
        }, c);
        return { id: r.id, ok: true };
      } catch (e: any) {
        if (String(e?.message ?? '').includes('violates row-level security')) {
          throw new ForbiddenException(
            'Escrever no cadastro de contatos é da equipe técnica e da coordenação.');
        }
        throw e;
      }
    });
  }

  /**
   * Encerra um contato. Não apaga: o telefone que deixou de valer é
   * informação — alguém tentou por ele e não conseguiu.
   */
  async encerrar(user: AuthenticatedUser, contatoId: string, motivo: string) {
    if ((motivo ?? '').trim().length < 5) {
      throw new BadRequestException('Escreva por que este familiar está sendo retirado.');
    }
    return this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `UPDATE person_contact SET active = false, ended_reason = $2,
                visit_authorized = false,
                updated_at = now(), updated_by = $3
          WHERE id = $1 AND active RETURNING person_id`, [contatoId, motivo.trim(), user.id]);
      if (!r) throw new NotFoundException('Contato não encontrado, ou já encerrado.');
      /* Encerrar não deixava rastro na auditoria, e criar deixava (fase 215). */
      await this.audit.log({
        action: 'contato.encerrado', actorId: user.id, institutionId: user.institutionId,
        houseId: await this.audit.casaDoAcolhido(user.id, r.person_id, c),
        entity: 'person_contact', entityId: contatoId, detail: {},
      }, c);
      return { ok: true };
    });
  }

  /**
   * CORRIGIR UM CONTATO (fase 215, pedido de 14/10).
   *
   * O telefone que mudou, o vínculo escrito errado, o CPF que chegou depois.
   * Encerrar e cadastrar de novo perdia a marca de visita, a foto e o
   * histórico. A correção guarda o antes e o depois de cada campo que mudou,
   * com quem e por quê. A aproximação restrita fica de fora: é decisão, com
   * motivo próprio.
   */
  async corrigir(user: AuthenticatedUser, contatoId: string, input: {
    nome?: string; vinculo?: string; vinculoOutro?: string; telefone?: string;
    observacao?: string; cpf?: string; motivo?: string;
  }) {
    const motivo = (input.motivo ?? '').trim();
    if (motivo.length < 5) throw new BadRequestException('Escreva por que o contato está sendo corrigido.');
    /* A correção aceita o vínculo de antes, que o contato já tinha (fase 330). */
    if (input.vinculo !== undefined && !TODOS_OS_VINCULOS.some((v) => v.code === input.vinculo)) {
      throw new BadRequestException('Informe o vínculo desta pessoa com o acolhido.');
    }
    if (input.nome !== undefined && !String(input.nome).trim()) {
      throw new BadRequestException('Escreva o nome de quem é este contato.');
    }
    const cpf = input.cpf !== undefined ? this.cpfOuNulo(input.cpf) : undefined;
    return this.db.asUser(user.id, async (c) => {
      const { rows: [atual] } = await c.query(
        `SELECT id, person_id, name, bond, bond_other, phone, note, cpf, active
           FROM person_contact WHERE id = $1`, [contatoId]);
      if (!atual || !atual.active) throw new NotFoundException('Contato não encontrado, ou já encerrado.');
      const vinculo = input.vinculo ?? atual.bond;
      const novo: Record<string, string | null> = {
        name: input.nome !== undefined ? String(input.nome).trim() : atual.name,
        bond: vinculo,
        bond_other: vinculo === 'outro'
          ? (input.vinculoOutro !== undefined ? String(input.vinculoOutro).trim() || null : atual.bond_other)
          : null,
        phone: input.telefone !== undefined ? String(input.telefone).trim() || null : atual.phone,
        note: input.observacao !== undefined ? String(input.observacao).trim() || null : atual.note,
        cpf: cpf !== undefined ? cpf : atual.cpf,
      };
      if (novo.bond === 'outro' && !novo.bond_other) {
        throw new BadRequestException('Em "outro", escreva qual é o vínculo.');
      }
      const antes: Record<string, unknown> = {};
      const depois: Record<string, unknown> = {};
      for (const k of Object.keys(novo)) {
        if ((atual[k] ?? null) !== (novo[k] ?? null)) { antes[k] = atual[k] ?? null; depois[k] = novo[k] ?? null; }
      }
      if (!Object.keys(depois).length) throw new BadRequestException('Nada mudou no contato.');
      try {
        await c.query(
          `UPDATE person_contact SET name = $2, bond = $3, bond_other = $4, phone = $5, note = $6,
                  cpf = $7, updated_at = now(), updated_by = $8 WHERE id = $1`,
          [contatoId, novo.name, novo.bond, novo.bond_other, novo.phone, novo.note, novo.cpf, user.id]);
        await c.query(
          `INSERT INTO person_contact_change (contact_id, person_id, changed_by, reason, before, after)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)`,
          [contatoId, atual.person_id, user.id, motivo, JSON.stringify(antes), JSON.stringify(depois)]);
      } catch (e: any) {
        if (String(e?.message ?? '').includes('row-level security')) {
          throw new ForbiddenException('Quem corrige o cadastro de contatos é a equipe técnica ou a coordenação.');
        }
        throw e;
      }
      await this.audit.log({
        action: 'contato.corrigido', actorId: user.id, institutionId: user.institutionId,
        houseId: await this.audit.casaDoAcolhido(user.id, atual.person_id, c),
        entity: 'person_contact', entityId: contatoId,
        // Só os NOMES dos campos que mudaram, nunca o telefone nem o CPF.
        detail: { campos: Object.keys(depois) },
      }, c);
      return { ok: true, aviso: 'Contato corrigido. O que constava antes fica no histórico.' };
    });
  }

  /** As correções de um contato, da mais recente, com quem e por quê. */
  async correcoesDoContato(user: AuthenticatedUser, contatoId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT before, after, reason, changed_at, app_user_display_name(changed_by) AS por
           FROM person_contact_change WHERE contact_id = $1 ORDER BY changed_at DESC`, [contatoId]);
      return rows.map((r) => ({ antes: r.before, depois: r.after, motivo: r.reason, em: r.changed_at, por: r.por }));
    });
  }

  /** CPF opcional: vazio vira nulo; preenchido tem de ser um CPF de verdade. */
  private cpfOuNulo(bruto?: string | null): string | null {
    const limpo = normalizeCpf(bruto ?? '');
    if (!limpo) return null;
    if (!isValidCpf(limpo)) {
      throw new BadRequestException(
        'Este CPF não confere. Os dígitos verificadores não batem. Confira no documento.');
    }
    return limpo;
  }

  // ------------------------------------------------- Autorizado a visitar

  /**
   * A MARCA DE QUEM PODE VISITAR (fase 92), com o CPF junto.
   *
   * É um ato separado de criar o contato, de propósito: a auditoria registra
   * QUEM autorizou e quando, e é essa pessoa que responde se alguém entrou na
   * casa por causa da folha da guarita.
   */
  async definirVisita(user: AuthenticatedUser, contatoId: string, input: {
    autorizado?: boolean; cpf?: string; motivo?: string;
    dias?: number[]; de?: string; ate?: string; observacao?: string;
    rg?: string; nomeSocial?: string; validoDe?: string; validoAte?: string;
  }) {
    if (!ESCREVE_CONTATO.includes(user.role)) {
      throw new ForbiddenException(
        'Autorizar visita é da equipe técnica e da coordenação. É quem responde por quem entra.');
    }
    if (typeof input.autorizado !== 'boolean') {
      throw new BadRequestException('Diga se este contato está autorizado a visitar ou não.');
    }
    const cpf = input.cpf === undefined ? undefined : this.cpfOuNulo(input.cpf);
    /* Os campos da fase 160 — só mudam quando vêm no pedido. */
    const data = (s?: string) => {
      if (s === undefined) return undefined;
      if (s === '' || s === null) return null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(`${s}T12:00:00Z`))) {
        throw new BadRequestException('A validade precisa vir como 2026-09-26. Ano, mês e dia.');
      }
      return s;
    };
    const validoDe = data(input.validoDe);
    const validoAte = data(input.validoAte);
    if (validoDe && validoAte && validoAte < validoDe) {
      throw new BadRequestException('O fim da validade não pode ser antes do início.');
    }
    const texto = (s?: string) => (s === undefined ? undefined : (String(s).trim() || null));
    const rg = texto(input.rg);
    const nomeSocial = texto(input.nomeSocial);
    const janela = this.janelaDaVisita(input);

    /*
     * RETIRAR PEDE MOTIVO (1500), e AUTORIZAR não pede.
     *
     * A autorização já é o ato, e a 1120 guarda quem a deu. A retirada é o que
     * alguém vai perguntar depois: a família chega ao portão, ouve "não está na
     * folha", e se ninguém escreveu o porquê não há quem responda. Dez
     * caracteres é o mesmo piso do relato e do "se necessário" — "mudou" não
     * socorre a pessoa que está no portão.
     */
    const motivo = (input.motivo ?? '').trim();
    if (!input.autorizado && motivo.length < 10) {
      throw new BadRequestException(
        'Escreva por que este contato sai da folha da portaria. Quem chegar ao portão '
        + 'daqui a seis meses vai ouvir "não está na folha", e é esta frase que responde.');
    }

    const r = await this.db.asUser(user.id, async (c) => {
      const { rows: [antes] } = await c.query(
        `SELECT id, person_id, bond, restricted, active, visit_authorized, visit_weekdays
           FROM person_contact WHERE id = $1`, [contatoId]);
      if (!antes) return null;
      /*
       * A leitura DIAGNOSTICA, com a frase certa; quem garante é o banco — a
       * restrição `contato_restrito_nao_visita` recusa de qualquer jeito.
       */
      if (input.autorizado && antes.restricted) {
        throw new BadRequestException(
          'Este contato tem aproximação restrita e não pode ser autorizado a visitar. '
          + 'Se a restrição deixou de valer, isso se resolve com a equipe técnica antes.');
      }
      if (input.autorizado && !antes.active) {
        throw new BadRequestException('Este contato foi encerrado. Um contato encerrado não visita.');
      }
      /*
       * E AUTORIZAR PEDE O QUANDO — mas DEPOIS da restrição e do encerramento, e
       * a regra é sobre o RESULTADO, não sobre o que veio no pedido.
       *
       * A ordem importa e eu a escrevi errada primeiro: para um contato com
       * aproximação restrita, a resposta certa é a restrição, não "falta combinar
       * o horário". Quem lê a segunda frase vai combinar o horário e tentar de
       * novo — e a recusa que interessa é a que diz que isto se resolve com a
       * equipe técnica antes. Foi a suíte da portaria, escrita na fase 92, que
       * pegou a inversão.
       *
       * Escrevi isto ao contrário na primeira versão e o teste pegou: eu exigia o
       * horário no corpo da chamada, e então REAUTORIZAR alguém pedia à técnica
       * que digitasse de novo um horário que já estava guardado — justamente o
       * caso da família cuja visita a Vara suspendeu e voltou a liberar. O que
       * tem de ser verdade é que o contato TERMINE autorizado com dia e hora, e
       * ele termina se o pedido trouxe ou se o cadastro já tinha.
       *
       * O banco continua aceitando autorização sem horário de propósito — é a
       * decisão da FOTO, na 1120: travar deixaria de fora o visitante de verdade
       * que ainda não combinou. Quem cobra é este lugar, no momento do ato.
       */
      const ficaComHorario = janela.informada ? Boolean(janela.dias) : Boolean(antes.visit_weekdays);
      if (input.autorizado && !ficaComHorario) {
        throw new BadRequestException(
          'Escolha em que dias este visitante pode vir, e a faixa de horário. '
          + 'A folha da guarita sai com isso, sem ele, quem está no portão às 21h de uma '
          + 'terça tem de escolher entre barrar um familiar autorizado e deixar entrar fora da hora.');
      }
      await c.query(
        `UPDATE person_contact
            SET visit_authorized = $2,
                visit_authorized_by = CASE WHEN $2 THEN $3::uuid ELSE NULL END,
                visit_authorized_at = CASE WHEN $2 THEN now() ELSE NULL END,
                cpf = CASE WHEN $4::boolean THEN $5 ELSE cpf END,
                visit_weekdays = CASE WHEN $6::boolean THEN $7::smallint[] ELSE visit_weekdays END,
                visit_from     = CASE WHEN $6::boolean THEN $8::time     ELSE visit_from END,
                visit_to       = CASE WHEN $6::boolean THEN $9::time     ELSE visit_to END,
                visit_note     = CASE WHEN $6::boolean THEN $10          ELSE visit_note END,
                rg          = CASE WHEN $11::boolean THEN $12 ELSE rg END,
                social_name = CASE WHEN $13::boolean THEN $14 ELSE social_name END,
                visit_valid_from = CASE WHEN $15::boolean THEN $16::date ELSE visit_valid_from END,
                visit_valid_to   = CASE WHEN $17::boolean THEN $18::date ELSE visit_valid_to END,
                updated_at = now(), updated_by = $3
          WHERE id = $1`,
        [contatoId, input.autorizado, user.id, cpf !== undefined, cpf ?? null,
         janela.informada, janela.dias, janela.de, janela.ate, janela.observacao,
         rg !== undefined, rg ?? null, nomeSocial !== undefined, nomeSocial ?? null,
         validoDe !== undefined, validoDe ?? null, validoAte !== undefined, validoAte ?? null]);
      /*
       * A LINHA DO HISTÓRICO, e ela é o coração desta fase. Append-only: a
       * retirada de hoje não apaga a de março, e um contato pode ser retirado,
       * reautorizado e retirado de novo — a primeira é justamente a que explica
       * a história. O motivo NÃO vai para a auditoria: ele conta algo sobre uma
       * família, e log não copia conteúdo sensível (§5).
       */
      await c.query(
        `INSERT INTO contact_visit_change (contact_id, person_id, authorized, reason, changed_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [contatoId, antes.person_id, input.autorizado, motivo || null, user.id]);
      return antes;
    });
    if (!r) throw new NotFoundException('Contato não encontrado, ou fora do seu alcance.');

    await this.audit.log({
      action: input.autorizado ? 'contato.visita.autorizada' : 'contato.visita.retirada',
      actorId: user.id, institutionId: user.institutionId,
      houseId: await this.audit.casaDoAcolhido(user.id, r.person_id),
      entity: 'person_contact', entityId: contatoId,
      // Metadado: o vínculo, se o CPF mudou e se o horário foi combinado. Nunca
      // o CPF, e nunca o MOTIVO — a frase é sobre uma família.
      detail: { vinculo: r.bond, cpfInformado: cpf !== undefined && cpf !== null,
                horarioCombinado: janela.informada },
    });
    return {
      ok: true,
      aviso: input.autorizado
        ? 'Autorizado a visitar, com o dia e a hora combinados. Ele entra na próxima folha '
          + 'da portaria que for gerada — a que está na guarita não muda sozinha.'
        : 'Autorização retirada, com o motivo registrado. Gere uma folha nova para a '
          + 'portaria: a impressa ainda tem o nome.',
    };
  }

  /**
   * O DIA E A HORA, conferidos antes de chegarem ao banco.
   *
   * `informada` distingue "não mexeu no horário" de "apagou o horário" — sem
   * isso, retirar a autorização de alguém limparia o horário que a técnica
   * combinou, e reautorizar amanhã pediria tudo de novo.
   */
  private janelaDaVisita(input: { dias?: number[]; de?: string; ate?: string; observacao?: string }) {
    const informada = input.dias !== undefined || input.de !== undefined
      || input.ate !== undefined || input.observacao !== undefined;
    if (!informada) {
      return { informada: false, dias: null as number[] | null, de: null, ate: null, observacao: null };
    }
    const dias = Array.isArray(input.dias)
      ? [...new Set(input.dias.map((d) => Number(d)))].sort((a, b) => a - b) : [];
    if (dias.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
      throw new BadRequestException('Dia de visita fora da semana. Escolha de domingo a sábado.');
    }
    const hora = (v?: string) => {
      const s = String(v ?? '').trim();
      if (!s) return null;
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) {
        throw new BadRequestException('Escreva a hora como 14:00.');
      }
      return s;
    };
    const de = hora(input.de); const ate = hora(input.ate);
    if ((de === null) !== (ate === null)) {
      throw new BadRequestException(
        'A faixa de visita é inteira: hora de início E de fim. Só o começo não diz nada a '
        + 'quem está na guarita.');
    }
    if (de && ate && de >= ate) {
      throw new BadRequestException('A visita termina depois de começar. Confira as duas horas.');
    }
    if (dias.length > 0 && !de) {
      throw new BadRequestException('Escolha também a faixa de horário desses dias.');
    }
    if (dias.length === 0 && de) {
      throw new BadRequestException('Escolha em que dias vale essa faixa de horário.');
    }
    return {
      informada: true,
      dias: dias.length ? dias : null,
      de, ate,
      observacao: (input.observacao ?? '').trim() || null,
    };
  }

  /**
   * O HISTÓRICO DA FOLHA — quem entrou, quem saiu e por quê (1500).
   *
   * Lido pelos três que respondem por quem entra na casa; a RLS da tabela é que
   * decide, e não esta função. Para o educador a lista volta vazia, e é decisão:
   * o motivo de alguém ter saído da folha é um juízo sobre um familiar, e
   * espalhá-lo pelo plantão inteiro muda o que a técnica se sente à vontade
   * para escrever — frase que não se escreve não protege ninguém.
   */
  async historicoDaVisita(user: AuthenticatedUser, contatoId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT v.id, v.authorized, v.reason, v.changed_at,
                app_user_display_name(v.changed_by) AS por
           FROM contact_visit_change v
          WHERE v.contact_id = $1
          ORDER BY v.changed_at DESC`, [contatoId]);
      return rows.map((r) => ({
        id: r.id,
        autorizado: r.authorized,
        motivo: r.reason,
        por: r.por,
        em: r.changed_at,
      }));
    });
  }

  // ----------------------------------------------------------------- Foto

  /**
   * A mesma conferência para as duas fotos — hoje feita pelo kernel, com a
   * regra deste lugar (fase 114). A decodificação, a medida, a leitura da
   * assinatura e a gravação moram num arquivo só; o que continua sendo daqui
   * é O QUE se aceita, e a frase com que se recusa.
   */
  private async guardarAFoto(input: { conteudo?: string }) {
    const guardado = await this.arquivos.guardar(input.conteudo, A_FOTO);
    if (!guardado) throw new BadRequestException('Nenhuma foto foi enviada.');
    return guardado;
  }

  /**
   * A FOTO 3×4 DO VISITANTE (fase 92). Opcional: a folha sai sem ela, com o
   * espaço marcado. Guardada como a do acolhido, e pelas mesmas pessoas.
   */
  async guardarFotoDoContato(user: AuthenticatedUser, contatoId: string, input: { conteudo?: string }) {
    if (!QUEM_POE_FOTO.includes(user.role)) {
      throw new ForbiddenException('A foto do familiar é posta pela equipe técnica ou pela coordenação.');
    }
    const { chave, mime: tipo, tamanho } = await this.guardarAFoto(input);
    /* De quem é este visitante: a casa da linha de auditoria vem da criança. */
    const deQuem = await this.db.asUser(user.id, async (c) => {
      const { rows: [antes] } = await c.query(
        `SELECT person_id, photo_key, photo_mime, photo_at, photo_by
           FROM person_contact WHERE id = $1 AND active FOR UPDATE`, [contatoId]);
      if (!antes) throw new NotFoundException('Contato não encontrado, encerrado, ou fora do seu alcance.');
      /* A foto de antes não some (fase 274). */
      if (antes.photo_key) await this.guardarAFotoDeAntes(c, user, antes.person_id, contatoId, antes, 'trocada', null);
      await c.query(
        `UPDATE person_contact SET photo_key = $2, photo_mime = $3, photo_at = now(), photo_by = $4
          WHERE id = $1`, [contatoId, chave, tipo, user.id]);
      return antes.person_id as string;
    });
    await this.audit.log({
      action: 'foto.contato.guardada', actorId: user.id, institutionId: user.institutionId,
      houseId: await this.audit.casaDoAcolhido(user.id, deQuem),
      entity: 'person_contact', entityId: contatoId, detail: { tipo, bytes: tamanho },
    });
    return { ok: true, aviso: tipo === 'image/webp'
      ? 'Foto guardada. Ela está em WEBP, que o Word não imprime: na folha da portaria sai o '
        + 'espaço marcado. Uma foto em JPG ou PNG resolve.'
      : 'Foto guardada. Ela entra na próxima folha da portaria.' };
  }

  async lerFotoDoContato(user: AuthenticatedUser, contatoId: string) {
    const r = await this.db.asUser(user.id, async (c) => {
      const { rows: [x] } = await c.query(
        `SELECT photo_key, photo_mime FROM person_contact WHERE id = $1`, [contatoId]);
      return x;
    });
    if (!r) throw new NotFoundException('Contato não encontrado, ou fora do seu alcance.');
    if (!r.photo_key) throw new NotFoundException('Este contato ainda não tem foto.');
    const bytes = await this.arquivos.ler(r.photo_key);
    if (!bytes) throw new NotFoundException('A foto não está no armazenamento.');
    return { nome: 'visitante', tipo: r.photo_mime, conteudo: bytes.toString('base64') };
  }

  /** Bytes de uma foto guardada — só para quem monta a folha, dentro do módulo. */
  async bytesDaFoto(chave: string | null): Promise<Buffer | null> {
    if (!chave) return null;
    return this.arquivos.ler(chave);
  }

  async guardarFoto(user: AuthenticatedUser, personId: string, input: {
    conteudo?: string; nomeArquivo?: string;
  }) {
    if (!QUEM_POE_FOTO.includes(user.role)) {
      throw new ForbiddenException('A foto de identificação é posta pela equipe técnica ou pela coordenação.');
    }
    /*
     * O tipo vem da ASSINATURA do arquivo, e não da extensão: renomear é um
     * toque, e quem guarda arquivo de criança confere os primeiros bytes.
     */
    const { chave, mime: tipo, tamanho } = await this.guardarAFoto(input);

    await this.db.asUser(user.id, async (c) => {
      const { rows: [antes] } = await c.query(
        `SELECT photo_key, photo_mime, photo_at, photo_by FROM person WHERE id = $1 FOR UPDATE`, [personId]);
      if (!antes) throw new NotFoundException('Acolhido não encontrado, ou fora do seu alcance.');
      /* A foto de antes não some (fase 274). */
      if (antes.photo_key) await this.guardarAFotoDeAntes(c, user, personId, null, antes, 'trocada', null);
      await c.query(
        `UPDATE person SET photo_key = $2, photo_mime = $3, photo_at = now(), photo_by = $4
          WHERE id = $1`, [personId, chave, tipo, user.id]);
    });

    await this.audit.log({
      action: 'foto.identificacao.guardada', actorId: user.id,
      institutionId: user.institutionId,
      houseId: await this.audit.casaDoAcolhido(user.id, personId),
      entity: 'person', entityId: personId,
      detail: { tipo, bytes: tamanho },
    });
    return { ok: true, aviso: 'Foto de identificação guardada. Ela aparece no alto do perfil '
      + 'e não entra em documento nenhum por padrão.' };
  }

  /** A foto de antes, no histórico (fase 274): o arquivo fica, e aqui fica de quem era. */
  private async guardarAFotoDeAntes(c: any, user: AuthenticatedUser, personId: string, contatoId: string | null,
                                    antes: { photo_key: string; photo_mime: string | null; photo_at: string | null; photo_by: string | null },
                                    acao: 'trocada' | 'retirada', motivo: string | null) {
    await c.query(
      `INSERT INTO photo_change (person_id, contact_id, action, previous_key, previous_mime, previous_at,
                                 previous_by, changed_by, reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [personId, contatoId, acao, antes.photo_key, antes.photo_mime, antes.photo_at, antes.photo_by, user.id, motivo]);
  }

  /**
   * TIRAR A FOTO (fase 274): a da criança ou a do familiar, com o motivo. O arquivo
   * continua guardado e a foto de antes fica no histórico; o perfil volta a mostrar
   * as iniciais, e a folha da portaria, o espaço marcado.
   */
  async retirarFoto(user: AuthenticatedUser, quem: { personId?: string; contatoId?: string },
                    input: { motivo?: string }) {
    if (!QUEM_POE_FOTO.includes(user.role)) {
      throw new ForbiddenException('A foto é tirada pela equipe técnica ou pela coordenação.');
    }
    const motivo = String(input?.motivo ?? '').trim();
    if (motivo.length < 5) throw new BadRequestException('Escreva o motivo para tirar a foto.');
    const deQuem = await this.db.asUser(user.id, async (c) => {
      const tabela = quem.contatoId ? 'person_contact' : 'person';
      const { rows: [antes] } = await c.query(
        `SELECT ${quem.contatoId ? 'person_id' : 'id AS person_id'}, photo_key, photo_mime, photo_at, photo_by
           FROM ${tabela} WHERE id = $1 FOR UPDATE`, [quem.contatoId ?? quem.personId]);
      if (!antes) throw new NotFoundException(quem.contatoId
        ? 'Contato não encontrado, ou fora do seu alcance.' : 'Acolhido não encontrado, ou fora do seu alcance.');
      if (!antes.photo_key) throw new BadRequestException('Não há foto para tirar.');
      await this.guardarAFotoDeAntes(c, user, antes.person_id, quem.contatoId ?? null, antes, 'retirada', motivo);
      await c.query(
        `UPDATE ${tabela} SET photo_key = NULL, photo_mime = NULL, photo_at = now(), photo_by = $2
          WHERE id = $1`, [quem.contatoId ?? quem.personId, user.id]);
      return antes.person_id as string;
    });
    await this.audit.log({
      action: quem.contatoId ? 'foto.contato.retirada' : 'foto.identificacao.retirada',
      actorId: user.id, institutionId: user.institutionId,
      houseId: await this.audit.casaDoAcolhido(user.id, deQuem),
      entity: quem.contatoId ? 'person_contact' : 'person', entityId: quem.contatoId ?? deQuem,
      detail: {},
    });
    return { ok: true, aviso: 'Foto tirada. Ela continua guardada no histórico, com o motivo.' };
  }

  async lerFoto(user: AuthenticatedUser, personId: string) {
    const p = await this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `SELECT photo_key, photo_mime FROM person WHERE id = $1`, [personId]);
      return r;
    });
    if (!p) throw new NotFoundException('Acolhido não encontrado, ou fora do seu alcance.');
    if (!p.photo_key) throw new NotFoundException('Este acolhido ainda não tem foto.');
    const bytes = await this.arquivos.ler(p.photo_key);
    if (!bytes) throw new NotFoundException('A foto não está no armazenamento.');
    /*
     * Ver a foto NÃO é acesso registrado, e isso é escolha.
     *
     * Ela aparece no alto do perfil, e o perfil já deixa rastro. Registrar
     * cada carregamento de imagem encheria a auditoria de linhas que ninguém
     * lê, e a auditoria cheia de ruído é auditoria que não se usa quando
     * precisa.
     */
    return { nome: 'identificacao', tipo: p.photo_mime, conteudo: bytes.toString('base64') };
  }

  /** O sha da foto — para o ensaio conferir que ela é a que foi enviada. */
  static impressao(bytes: Buffer) {
    return createHash('sha256').update(bytes).digest('hex');
  }
}
