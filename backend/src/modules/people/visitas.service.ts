import {
  BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../kernel/database/database.service';
import { AuditService } from '../../kernel/audit/audit.service';
import { ArquivosService } from '../../kernel/arquivos/arquivos.service';
import { DocumentosService } from '../../kernel/documentos/documentos.service';
import { Folha, cargoNoDocumento } from '../../kernel/documentos/folha';
import { AuthenticatedUser } from '../../kernel/contracts';
import { maskCpf } from '../../kernel/common/cpf';
import { diasEmPortugues } from '../../kernel/common/semana';
import { hojeNaInstituicao } from '../../kernel/common/tempo';
import { QUEM_LE_O_ULTIMO_CONTATO, UltimoContato, VINCULO_QUE_NAO_CONTA, ultimoContato } from './ultimo-contato.regra';
import { ESCREVE_CONTATO, rotuloDoVinculo } from './contatos.service';
import { QUEM_VE_CPF_INTEIRO } from './cpf-na-portaria.regra';
import { QUEM_POE_FOTO } from './foto.regra';
import { NAO_PODE_ENTRAR } from './portao-das-casas.regra';

/**
 * A VISITA QUE ENTRA E SAI (fase 160).
 *
 * Até aqui o sistema sabia quem PODIA visitar (1120, 1500) e não sabia quem
 * VISITOU. Este serviço é o portão: a lista de quem pode vir hoje, a entrada
 * com o documento conferido, a saída, e a correção da visita esquecida aberta.
 *
 * DUAS DECISÕES DO HUMANO em 26/09 moram aqui:
 *
 *  * a portaria tem login MÍNIMO — ela usa a lista e registra entrada e saída,
 *    e o banco não lhe dá mais nada (identity/1591);
 *  * a contagem de uma criança existe SÓ no perfil dela, e os visitantes saem
 *    por NOME com o número ao lado — nunca "quem mais veio" (a regra passou de
 *    "nenhuma contagem por criança" a "nenhuma comparação entre crianças").
 *
 * E uma regra do §6 que as métricas não podem virar: quantidade de visitas não
 * é avaliação da família. O relatório diz o que houve, e não o que isso quer
 * dizer.
 */

/** Quem abre exceção e corrige — o mesmo que `app_abre_excecao_de_visita`. */
const ABRE_EXCECAO = ['coordenador', 'equipe_tecnica', 'lider_diurno', 'lider_noturno_geral'];

@Injectable()
export class VisitasService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(ArquivosService) private readonly arquivos: ArquivosService,
    @Inject(DocumentosService) private readonly documentos: DocumentosService,
  ) {}

  /** As recusas do banco, em português. */
  private traduz(e: any): never {
    const m = String(e?.message ?? '');
    if (m.includes('fora_de_escopo') || m.includes('visitante_inexistente')) {
      throw new NotFoundException('Visitante não encontrado, ou fora do seu alcance.');
    }
    if (m.includes('visita_inexistente')) throw new NotFoundException('Visita não encontrada.');
    if (m.includes('nao_pode_entrar')) throw new ForbiddenException(NAO_PODE_ENTRAR);
    if (m.includes('hora_cheia:')) {
      /* A hora desta casa está cheia (fase 354): a tela oferece Aguardar a casa. */
      const lim = m.split('hora_cheia:')[1].trim().split(/\s/)[0];
      throw new ConflictException({ statusCode: 409, horaCheia: true, limitePorHora: Number(lim),
        message: `A casa já recebeu ${lim} ${lim === '1' ? 'visita' : 'visitas'} nesta hora, que é o limite. `
          + 'Registre que a pessoa aguarda, e a casa decide se ela entra.' });
    }
    if (m.includes('documento_obrigatorio')) {
      throw new BadRequestException('Diga qual documento foi conferido no portão (ex.: RG, CPF).');
    }
    if (m.includes('visita_ja_aberta')) {
      throw new ConflictException('Este visitante já está com uma visita aberta. Registre a saída antes.');
    }
    if (m.includes('visita_ja_encerrada')) throw new ConflictException('Esta visita já foi encerrada.');
    if (m.includes('espera_ja_aberta')) {
      throw new ConflictException('Esta pessoa está aguardando a casa. A entrada é registrada pela espera, em Aguardando a casa.');
    }
    if (m.includes('excecao_sem_motivo:')) {
      throw new BadRequestException(`${m.split('excecao_sem_motivo:')[1].trim()} Para abrir a `
        + 'exceção, escreva o motivo (pelo menos 10 caracteres). Ele fica registrado.');
    }
    if (m.includes('fora_do_combinado:')) {
      throw new ForbiddenException(`${m.split('fora_do_combinado:')[1].trim()} A entrada fora do `
        + 'combinado só com exceção da coordenação, da equipe técnica ou do líder.');
    }
    if (m.includes('sem_permissao_corrigir_visita')) {
      throw new ForbiddenException('Corrigir uma visita é da coordenação, da equipe técnica ou do líder.');
    }
    if (m.includes('motivo_insuficiente')) {
      throw new BadRequestException('Escreva o motivo da correção (pelo menos 10 caracteres).');
    }
    if (m.includes('saida_antes_da_entrada')) {
      throw new BadRequestException('A saída não pode ser antes da entrada.');
    }
    if (m.includes('saida_no_futuro')) throw new BadRequestException('A saída não pode estar no futuro.');
    throw e;
  }

  /** A lista do portão: quem pode visitar as crianças da casa, e quem está lá dentro agora. */
  async doPortao(user: AuthenticatedUser, houseId: string) {
    const rows = await this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(`SELECT * FROM app_portaria_da_casa($1)`, [houseId]);
      return rows;
    }).catch((e) => this.traduz(e));
    /* O documento do visitante é de TERCEIRO: na lista, os dígitos do meio para
       todos (fase 277, decisão de 05/11). O número inteiro sai um visitante por
       vez, ao tocar em Ver o CPF, e cada pedido vai à auditoria (`cpfInteiro`). */
    const mascara = (doc: string | null) => {
      if (!doc) return null;
      const d = doc.replace(/\D/g, '');
      return d.length === 11 ? maskCpf(d) : `${'•'.repeat(Math.max(d.length - 3, 0))}${d.slice(-3)}`;
    };
    return {
      podeAbrirExcecao: ABRE_EXCECAO.includes(user.role),
      /* A folha em papel continua de quem responde pelo cadastro (fase 92). */
      podeGerarFolha: ESCREVE_CONTATO.includes(user.role),
      /* A foto 3×4 é anexada por quem responde pelo cadastro (decisão de
         27/09): a portaria VÊ a foto grande para conferir com o documento, e
         não anexa nem troca. A rota é a do contato (`/people/contacts/:id/photo`). */
      podeAnexarFoto: QUEM_POE_FOTO.includes(user.role),
      podeVerCpfInteiro: QUEM_VE_CPF_INTEIRO.includes(user.role),
      visitantes: rows.map((r: any) => ({
        contatoId: r.contact_id, nome: r.visitante, nomeSocial: r.nome_social,
        vinculoRotulo: rotuloDoVinculo(r.vinculo, r.vinculo_outro),
        cpf: mascara(r.cpf), rg: mascara(r.rg), temFoto: r.tem_foto,
        acolhido: r.acolhido,
        dias: diasEmPortugues(r.dias), de: hhmm(r.de), ate: hhmm(r.ate),
        validoDe: r.valido_de, validoAte: r.valido_ate, observacao: r.observacao,
        foraDoCombinado: r.fora_do_combinado,
        visitaAberta: r.visita_aberta ? { id: r.visita_aberta, entrouEm: r.entrou_em } : null,
      })),
    };
  }

  /**
   * O DOCUMENTO INTEIRO DE UM VISITANTE, CPF e RG (fase 277, decisão de 05/11): só para quem
   * confere no portão ou responde pelo cadastro, e cada pedido fica na auditoria
   * com a casa. O número nunca vai ao log nem à auditoria: só o id do contato.
   */
  async cpfInteiro(user: AuthenticatedUser, contatoId: string) {
    if (!QUEM_VE_CPF_INTEIRO.includes(user.role)) {
      throw new ForbiddenException('O CPF inteiro do visitante é visto pela portaria, pela equipe técnica ou pela coordenação.');
    }
    const r = await this.db.asUser(user.id, async (c) => {
      const { rows: [x] } = await c.query(`SELECT * FROM app_cpf_do_visitante($1)`, [contatoId]);
      return x;
    }).catch((e) => {
      if (String(e?.message ?? '').includes('sem_permissao_cpf_inteiro')) {
        throw new ForbiddenException('O CPF inteiro do visitante é visto pela portaria, pela equipe técnica ou pela coordenação.');
      }
      return this.traduz(e);
    });
    if (!r) throw new NotFoundException('Visitante não encontrado, ou fora do seu alcance.');
    await this.audit.log({
      action: 'visitante.cpf_visto', actorId: user.id, institutionId: user.institutionId,
      houseId: r.house_id, entity: 'person_contact', entityId: contatoId,
      detail: { temCpf: !!r.cpf, temRg: !!r.rg },
    });
    return { cpf: r.cpf ?? null, rg: r.rg ?? null, aviso: 'A abertura ficou registrada com o seu nome.' };
  }

  /**
   * QUEM NÃO ENTRA nesta casa (fase 356): só o nome, a foto e até quando. Nem a criança nem
   * o motivo, que ficam com a equipe da casa. Não vai à folha impressa da guarita.
   */
  async quemNaoEntra(user: AuthenticatedUser, houseId: string) {
    const rows = await this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(`SELECT * FROM app_quem_nao_entra($1)`, [houseId]);
      return rows;
    }).catch((e) => this.traduz(e));
    return {
      pessoas: rows.map((r: any) => ({
        contatoId: r.contact_id, nome: r.nome, nomeSocial: r.nome_social ?? null,
        temFoto: r.tem_foto, ate: r.ate ?? null,
      })).sort((a: any, b: any) => a.nome.localeCompare(b.nome, 'pt-BR')),
    };
  }

  async fotoDoVisitante(user: AuthenticatedUser, contatoId: string) {
    const r = await this.db.asUser(user.id, async (c) => {
      const { rows: [x] } = await c.query(`SELECT * FROM app_foto_do_visitante($1)`, [contatoId]);
      return x;
    }).catch((e) => this.traduz(e));
    if (!r?.storage_key) throw new NotFoundException('Este visitante ainda não tem foto.');
    const bytes = await this.arquivos.ler(r.storage_key);
    if (!bytes) throw new NotFoundException('A foto não está no armazenamento.');
    return { nome: 'visitante', tipo: r.mime, conteudo: bytes.toString('base64') };
  }

  async entrar(user: AuthenticatedUser, input: {
    contatoId?: string; documento?: string; nota?: string; excecao?: string;
  }) {
    const r = await this.db.asUser(user.id, async (c) => {
      const { rows: [x] } = await c.query(
        `SELECT * FROM app_iniciar_visita($1, $2, $3, $4)`,
        [input.contatoId, input.documento ?? '', input.nota ?? null, input.excecao ?? null]);
      return x;
    }).catch((e) => this.traduz(e));
    return {
      id: r.visita, excecao: r.excecao,
      aviso: r.excecao
        ? 'Entrada registrada como EXCEÇÃO, com o seu motivo. Fica no histórico da visita.'
        : 'Entrada registrada, com o documento conferido e o horário.',
    };
  }

  async sair(user: AuthenticatedUser, visitaId: string, nota?: string) {
    const r = await this.db.asUser(user.id, async (c) => {
      const { rows: [x] } = await c.query(`SELECT * FROM app_encerrar_visita($1, $2)`, [visitaId, nota ?? null]);
      return x;
    }).catch((e) => this.traduz(e));
    return { saiuEm: r.saiu_em, minutos: r.minutos,
      aviso: `Saída registrada. A visita durou ${duracao(r.minutos)}.` };
  }

  async corrigir(user: AuthenticatedUser, visitaId: string, input: {
    entrada?: string; saida?: string; motivo?: string;
  }) {
    if (!ABRE_EXCECAO.includes(user.role)) {
      throw new ForbiddenException('Corrigir uma visita é da coordenação, da equipe técnica ou do líder.');
    }
    const quando = (s?: string) => (s && !Number.isNaN(Date.parse(s)) ? new Date(s).toISOString() : null);
    if (!quando(input.entrada) || !quando(input.saida)) {
      throw new BadRequestException('Informe a entrada e a saída, com dia e hora.');
    }
    await this.db.asUser(user.id, async (c) => {
      await c.query(`SELECT * FROM app_corrigir_visita($1, $2::timestamptz, $3::timestamptz, $4)`,
        [visitaId, quando(input.entrada), quando(input.saida), input.motivo ?? '']);
    }).catch((e) => this.traduz(e));
    return { ok: true, aviso: 'Visita corrigida. O horário anterior e o motivo ficam no histórico dela.' };
  }

  /**
   * AS VISITAS DE UMA CRIANÇA — no perfil dela, e só nele.
   *
   * A contagem é desta criança (decisão de 26/09) e nunca ao lado de outra. Os
   * visitantes vêm por NOME, com quantas vezes vieram e o tempo somado: mostra
   * quem vem sem montar um ranking da família.
   */
  async daCrianca(user: AuthenticatedUser, personId: string, de?: string, ate?: string) {
    const hoje = hojeNaInstituicao();
    const fim = ate || hoje;
    /*
     * SEM PERÍODO, DESDE O ACOLHIMENTO (decisão de 28/09). Começava em 1º de
     * janeiro: em fevereiro, a Lara da simulação aparecia com 2 visitas quando
     * tinha 9 desde que chegou em novembro. As contagens do mês, do semestre e
     * do ano continuam ao lado.
     */
    const desdeQuando = de ? null : await this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `SELECT min((started_at AT TIME ZONE app_fuso())::date)::text AS d
           FROM house_stay WHERE person_id = $1`, [personId]);
      return (r?.d as string | null) ?? null;
    });
    const inicio = de || desdeQuando || `${fim.slice(0, 4)}-01-01`;
    if (inicio > fim) throw new BadRequestException('O início do período vem antes do fim.');
    const linhas = await this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT v.id, v.started_at, v.ended_at, v.document_checked, v.start_note, v.end_note,
                v.exception_reason, pc.name AS visitante, pc.social_name, pc.bond, pc.bond_other,
                pc.id AS contato_id, pc.photo_key IS NOT NULL AS tem_foto,
                (v.started_at AT TIME ZONE app_fuso())::date::text AS dia,
                app_user_display_name(v.started_by) AS entrada_por,
                app_user_display_name(v.ended_by) AS saida_por,
                EXISTS (SELECT 1 FROM visit_correction k WHERE k.visit_id = v.id) AS corrigida
           -- rls-join-ok (person_contact): o contato é o da própria visita, e a
           -- visita só chega aqui se a casa dela está no alcance de quem lê.
           FROM visit v JOIN person_contact pc ON pc.id = v.contact_id
          WHERE v.person_id = $1
          ORDER BY v.started_at DESC`, [personId]);
      /*
       * AS CORREÇÕES, com o antes, o depois, o motivo, quem e quando (fase 179).
       * A tela dizia "o horário anterior e o motivo ficam no histórico dela", e
       * o histórico era gravado e nunca lido: a varredura de pontas achou o
       * `corrected_at` sem leitor, e atrás dele a tabela inteira.
       */
      const { rows: correcoes } = await c.query(
        `SELECT k.visit_id, k.before_start, k.before_end, k.after_start, k.after_end,
                k.reason, k.corrected_at, app_user_display_name(k.corrected_by) AS por
           FROM visit_correction k JOIN visit v ON v.id = k.visit_id
          WHERE v.person_id = $1
          ORDER BY k.corrected_at`, [personId]);
      const porVisita = new Map<string, any[]>();
      for (const k of correcoes) {
        porVisita.set(k.visit_id, [...(porVisita.get(k.visit_id) ?? []), {
          antes: { entrouEm: k.before_start, saiuEm: k.before_end },
          depois: { entrouEm: k.after_start, saiuEm: k.after_end },
          motivo: k.reason, por: k.por, em: k.corrected_at,
        }]);
      }
      return rows.map((r: any) => ({ ...r, correcoes: porVisita.get(r.id) ?? [] }));
    });
    const minutos = (r: any) => (r.ended_at
      ? Math.round((new Date(r.ended_at).getTime() - new Date(r.started_at).getTime()) / 60000) : null);
    const noPeriodo = linhas.filter((r: any) => r.dia >= inicio && r.dia <= fim);
    const ano = hoje.slice(0, 4);
    const semestre = Number(hoje.slice(5, 7)) <= 6 ? [`${ano}-01-01`, `${ano}-06-30`] : [`${ano}-07-01`, `${ano}-12-31`];
    const conta = (a: string, b: string) => linhas.filter((r: any) => r.dia >= a && r.dia <= b).length;

    /* O contato e se ele tem foto 3×4 (fase 198): a tela mostra o rosto de quem
       visitou, pela rota da foto do contato, que confere o alcance de novo. */
    const porVisitante = new Map<string, { nome: string; vinculo: string; visitas: number; minutos: number;
                                           contatoId: string; temFoto: boolean }>();
    for (const r of noPeriodo) {
      const nome = r.social_name || r.visitante;
      const k = `${nome}|${r.bond}`;
      const x = porVisitante.get(k) ?? { nome, vinculo: rotuloDoVinculo(r.bond, r.bond_other), visitas: 0, minutos: 0,
                                         contatoId: r.contato_id, temFoto: !!r.tem_foto };
      x.visitas += 1; x.minutos += minutos(r) ?? 0;
      porVisitante.set(k, x);
    }
    /*
     * HÁ QUANTO TEMPO A FAMÍLIA NÃO VISITA (fase 271): a última visita, de todas e
     * não só do período, e a última ida à casa da família. Só para quem lê a área
     * restrita, e só no perfil desta criança.
     */
    let contato: UltimoContato | undefined;
    if (QUEM_LE_O_ULTIMO_CONTATO.includes(user.role)) {
      const daFamilia = linhas.filter((r: any) => r.bond !== VINCULO_QUE_NAO_CONTA);
      const peloPortao = daFamilia.length ? String(daFamilia[0].dia) : null;
      /* O encontro e a visita da família registrados no perfil (fase 352) também contam
         (fase 368): com vinte encontros com a avó registrados, a frase dizia "não há
         visita da família desde o acolhimento". Na casa é visita; fora, a criança foi à família. */
      const base = await this.db.asUser(user.id, async (c) => (await c.query(
        `SELECT (SELECT max((f.started_at AT TIME ZONE app_fuso())::date)::text
                   FROM family_stay f WHERE f.person_id = $1) AS convivencia,
                (SELECT max(e.ocorreu_em)::text FROM encontro_ou_visita e
                  WHERE e.person_id = $1 AND e.tipo IN ('visita_familiar', 'encontro_familiar')
                    AND e.local = 'na_casa') AS encontro_na_casa,
                (SELECT max(e.ocorreu_em)::text FROM encontro_ou_visita e
                  WHERE e.person_id = $1 AND e.tipo IN ('visita_familiar', 'encontro_familiar')
                    AND e.local <> 'na_casa') AS encontro_fora,
                (SELECT out_desde::text FROM app_reavaliacao_base($1)) AS desde`, [personId])).rows[0]);
      const maisRecente = (...l: (string | null | undefined)[]) =>
        l.filter((x): x is string => !!x).map((x) => x.slice(0, 10)).sort().pop() ?? null;
      contato = ultimoContato(maisRecente(peloPortao, base?.encontro_na_casa),
        maisRecente(base?.convivencia, base?.encontro_fora), base?.desde ?? desdeQuando, hoje);
    }
    return {
      periodo: { de: inicio, ate: fim },
      ultimoContato: contato,
      contagem: {
        noPeriodo: noPeriodo.length,
        noMes: conta(`${hoje.slice(0, 7)}-01`, hoje),
        noSemestre: conta(semestre[0], semestre[1]),
        noAno: conta(`${ano}-01-01`, `${ano}-12-31`),
        total: linhas.length,
      },
      /* Por NOME, nunca por total (decisão de 26/09). */
      visitantes: [...porVisitante.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
      visitas: noPeriodo.map((r: any) => ({
        id: r.id, visitante: r.social_name || r.visitante,
        vinculoRotulo: rotuloDoVinculo(r.bond, r.bond_other),
        entrouEm: r.started_at, saiuEm: r.ended_at, minutos: minutos(r),
        documento: r.document_checked, entradaPor: r.entrada_por, saidaPor: r.saida_por,
        observacaoEntrada: r.start_note, observacaoSaida: r.end_note,
        excecao: r.exception_reason, corrigida: r.corrigida, correcoes: r.correcoes,
        aberta: !r.ended_at,
      })),
      aviso: 'O número diz quantas visitas aconteceram. O que elas significam para a criança, '
        + 'a equipe técnica conversa e escreve no acompanhamento.',
    };
  }

  /** O relatório das visitas de uma criança, num período — em Word, com finalidade. */
  async exportar(user: AuthenticatedUser, personId: string, input: {
    de?: string; ate?: string; finalidade?: string;
  }) {
    const d = await this.daCrianca(user, personId, input.de, input.ate);
    const casa = await this.audit.casaDoAcolhido(user.id, personId);
    const nome = await this.db.asUser(user.id, async (c) => {
      const { rows: [p] } = await c.query(`SELECT app_person_display_name($1) AS n`, [personId]);
      return p?.n as string | null;
    });
    if (!nome) throw new NotFoundException('Acolhido não encontrado, ou fora do seu alcance.');
    /*
     * A CONVIVÊNCIA FAMILIAR NO PERÍODO (fase 330, revisão de cuidado de 01/12). O relatório
     * vai à audiência, e contava só o portão: a mãe que leva a criança todo fim de semana
     * aparecia com poucas visitas. Entram as saídas com a família que tocam o período.
     */
    const convivencias = await this.db.asUser(user.id, async (c) => {
      const { rows: fs } = await c.query(
        `SELECT contact_id, started_at, returned_at, status FROM family_stay
          WHERE person_id = $1
            AND (started_at AT TIME ZONE app_fuso())::date <= $3::date
            AND (coalesce(returned_at, now()) AT TIME ZONE app_fuso())::date >= $2::date
          ORDER BY started_at`, [personId, d.periodo.de, d.periodo.ate]);
      const ids = [...new Set(fs.map((f: any) => f.contact_id))];
      const { rows: cs } = ids.length ? await c.query(
        `SELECT id, name, social_name, bond, bond_other FROM person_contact WHERE id = ANY($1::uuid[])`, [ids])
        : { rows: [] as any[] };
      const contato = new Map(cs.map((x: any) => [x.id, x]));
      return fs.map((f: any) => {
        const ct: any = contato.get(f.contact_id);
        return { com: ct ? (ct.social_name || ct.name) : 'Familiar',
          vinculo: ct ? rotuloDoVinculo(ct.bond, ct.bond_other) : '', saiu: f.started_at, voltou: f.returned_at };
      });
    });
    const dia = (iso: string) => iso.split('-').reverse().join('/');
    /* Com o ano (fase 173): um relatório de novembro a fevereiro dizia 30/01 e
       22/11 lado a lado, e quem lê não sabe de que ano é cada visita. */
    const hora = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', {
      timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    }) : '—');
    const folha: Folha = {
      titulo: 'Relatório de visitas',
      subtitulo: nome,
      identificacao: [
        { rotulo: 'Período', valor: `${dia(d.periodo.de)} a ${dia(d.periodo.ate)}` },
        { rotulo: 'Visitas no período', valor: String(d.contagem.noPeriodo) },
        { rotulo: 'Convivências familiares no período', valor: String(convivencias.length) },
      ],
      secoes: [
        {
          titulo: 'Visitantes no período',
          tabela: {
            cabecalho: ['Visitante', 'Vínculo', 'Visitas', 'Tempo total'],
            linhas: d.visitantes.map((v) => [v.nome, v.vinculo, String(v.visitas), duracao(v.minutos)]),
          },
        },
        {
          titulo: 'Registro das visitas',
          tabela: {
            cabecalho: ['Visitante', 'Entrada', 'Saída', 'Duração', 'Registrado por'],
            linhas: d.visitas.slice().reverse().map((v) => [
              v.visitante, hora(v.entrouEm), hora(v.saiuEm),
              v.minutos == null ? 'em andamento' : duracao(v.minutos), v.entradaPor ?? '—',
            ]),
          },
        },
        {
          titulo: 'Convivência familiar no período',
          ...(convivencias.length ? {
            tabela: {
              cabecalho: ['Com quem', 'Vínculo', 'Saída', 'Volta'],
              linhas: convivencias.map((x) => [x.com, x.vinculo || '—', hora(x.saiu), x.voltou ? hora(x.voltou) : 'em andamento']),
            },
          } : { paragrafos: ['Não houve saída com a família no período.'] }),
        },
      ],
      geradoPor: user.fullName,
      cargo: cargoNoDocumento(user.role),
      assinatura: true,
      ressalva: 'As visitas e as saídas com a família registram a convivência no período e devem '
        + 'ser lidas junto ao acompanhamento da equipe técnica com a família.',
    };
    return this.documentos.exportar(user, folha, {
      entidade: 'visit_report', entidadeId: personId, houseId: casa,
      finalidade: input.finalidade ?? '',
    });
  }
}

const hhmm = (t: string | null) => (t ? String(t).slice(0, 5) : null);

function duracao(min: number): string {
  if (!min) return '0 min';
  const h = Math.floor(min / 60); const m = min % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}
