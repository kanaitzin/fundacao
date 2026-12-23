import {
  BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../kernel/database/database.service';
import { AuditService } from '../../kernel/audit/audit.service';
import { ArquivoGuardado, ArquivosService, RegraDoArquivo } from '../../kernel/arquivos/arquivos.service';
import { bytesDoBase64, recusaDosAnexos } from '../../kernel/arquivos/anexos-da-mensagem.regra';
import { AuthenticatedUser } from '../../kernel/contracts';
import { EventBus } from '../../kernel/events/event-bus.service';
import { DocumentosService } from '../../kernel/documentos/documentos.service';
import { cargoNoDocumento } from '../../kernel/documentos/folha';
import { paginasDoPdf } from '../../kernel/documentos/paginas-do-pdf';
import { folhaDaInternacao, AnexoDaInternacao } from './internacao-folha';
import { FRASE_NAO_ACOMPANHA } from '../identity';

/**
 * A INTERNAÇÃO HOSPITALAR (migração 0890).
 *
 * A criança internada continua da casa: continua na contagem, continua
 * ocupando a vaga, continua sendo responsabilidade da equipe. O que muda é que
 * ela sai da linha do dia — chamada, grade de medicação, rotina — e ganha um
 * diário paralelo, onde se registra o que aconteceu no hospital.
 *
 * A regra que atravessa o módulo inteiro: **o sistema nunca conclui nada sobre
 * o que não viu.** A dose que estava na grade não vira "não administrada" ao
 * abrir a internação — ela sai da tela e continua no banco, sem juízo. A
 * medicação que o hospital deu entra com o nome do hospital, e não com o de
 * ninguém da casa. Quem escreveu no sistema e quem administrou são pessoas
 * diferentes, e o registro diz as duas coisas.
 */
/**
 * O ANEXO DA NOTA DE INTERNAÇÃO — 10 MB, PDF, JPG ou PNG.
 *
 * Mais estreito que o dossiê porque o que chega aqui é o papel que o hospital
 * entrega na hora: receita, resultado de exame, alta. Foi escrito assim na
 * fase 96 e continua assim — a fase 114 mudou só ONDE a regra mora.
 */
const O_ANEXO_DA_INTERNACAO: RegraDoArquivo = {
  aceita: ['application/pdf', 'image/jpeg', 'image/png'],
  maximo: 10 * 1024 * 1024,
  conferirInteireza: true,
  recusas: {
    vazio: 'O anexo chegou vazio.',
    grande: 'O anexo passa de 10 MB. Digitalize em qualidade menor.',
    tipo: 'O anexo precisa ser PDF, JPG ou PNG.',
    incompleto: 'O anexo chegou incompleto, provavelmente porque o sinal caiu durante o envio. '
      + 'Envie de novo.',
  },
};

/** O que o papel anexado é (1622). A lista é a do pedido de 25/09. */
export const CATEGORIAS_DO_ANEXO = [
  { cod: 'receita', label: 'Receita' },
  { cod: 'atestado', label: 'Atestado' },
  { cod: 'relatorio_medico', label: 'Relatório médico' },
  { cod: 'exame', label: 'Exame' },
  { cod: 'encaminhamento', label: 'Encaminhamento' },
  { cod: 'foto_de_documento', label: 'Foto de documento' },
  { cod: 'outro', label: 'Outro documento' },
];

@Injectable()
export class InternacaoService {

  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(ArquivosService) private readonly arquivos: ArquivosService,
    @Inject(DocumentosService) private readonly documentos: DocumentosService,
    @Inject(EventBus) private readonly bus: EventBus,
  ) {}

  private readonly TIPOS_DE_NOTA = [
    { cod: 'relato', label: 'Relato do dia' },
    { cod: 'retorno_medico', label: 'Retorno médico' },
    { cod: 'exame', label: 'Exame' },
    { cod: 'atendimento', label: 'Atendimento' },
    { cod: 'medicacao', label: 'Medicação' },
    { cod: 'solicitacao_do_hospital', label: 'Solicitação do hospital' },
    { cod: 'alta_prevista', label: 'Alta prevista' },
  ];

  private readonly DESFECHOS = [
    { cod: 'alta', label: 'Alta — volta para a casa' },
    { cod: 'transferencia_hospitalar', label: 'Transferência para outro hospital' },
    { cod: 'obito', label: 'Óbito' },
  ];

  vocabulario() {
    return {
      tiposDeNota: this.TIPOS_DE_NOTA,
      desfechos: this.DESFECHOS,
      categoriasDoAnexo: CATEGORIAS_DO_ANEXO,
      nota: 'O relato diário não é obrigatório e não vira pendência de ninguém. '
        + 'Ele existe porque a equipe visita todo dia, e o que foi visto lá se perde '
        + 'se não for escrito no mesmo dia.',
    };
  }

  private soTecnicaOuCoordenacao(user: AuthenticatedUser) {
    if (!['equipe_tecnica', 'coordenador'].includes(user.role)) {
      throw new ForbiddenException(
        'Abrir e encerrar internação é da equipe técnica e da coordenação.');
    }
  }

  // --------------------------------------------------------------- Abrir

  async abrir(user: AuthenticatedUser, input: {
    personId?: string; houseId?: string; hospital?: string; motivo?: string; desde?: string;
  }) {
    this.soTecnicaOuCoordenacao(user);
    if (!(input.hospital ?? '').trim()) {
      throw new BadRequestException('Escreva em que hospital a criança está.');
    }
    /*
     * O motivo é obrigatório e curto demais é recusado. "Internação" não
     * responde nada a quem abrir este registro daqui a um ano — e é a
     * primeira coisa que a audiência pergunta quando a criança passou três
     * semanas fora da casa.
     */
    if ((input.motivo ?? '').trim().length < 10) {
      throw new BadRequestException(
        'Escreva por que a criança foi internada. Quem ler daqui a um ano precisa '
        + 'saber o que aconteceu. "internação" não explica nada.');
    }

    const desde = this.instanteQueJaPassou(input.desde, 'a ida ao hospital');

    const aberta = await this.db.asUser(user.id, async (c) => {
      try {
        const { rows: [r] } = await c.query(
          `INSERT INTO hospitalization (person_id, house_id, hospital, reason,
                                        started_at, opened_by)
           VALUES ($1,$2,$3,$4, coalesce($5::timestamptz, now()), $6) RETURNING id`,
          [input.personId, input.houseId, input.hospital!.trim(), input.motivo!.trim(),
           desde, user.id]);
        await this.audit.log({
          action: 'internacao.aberta', actorId: user.id, institutionId: user.institutionId,
          houseId: input.houseId, entity: 'hospitalization', entityId: r.id,
          // Metadado: o hospital, nunca o motivo — que é conteúdo de saúde.
          detail: { hospital: input.hospital!.trim() },
        }, c);
        return {
          id: r.id,
          aviso: 'Internação aberta. A criança sai da chamada e da grade de medicação da '
            + 'casa enquanto estiver internada, e continua ocupando a vaga. As doses que '
            + 'estavam previstas não foram apagadas nem marcadas como não administradas — '
            + 'o sistema não conclui o que não viu.',
        };
      } catch (e: any) {
        const m = String(e?.message ?? '');
        if (m.includes('uq_internacao_aberta')) {
          throw new BadRequestException(
            'Esta criança já tem uma internação aberta. Encerre a anterior antes.');
        }
        if (m.includes('row-level security')) {
          throw new ForbiddenException(
            'Abrir internação é da equipe técnica e da coordenação, na casa da criança.');
        }
        throw e;
      }
    });
    /* A Subgerência recebe os graves das oito casas (decisão de 28/09, 1635),
       e internação é um deles. O aviso não diz o motivo nem o hospital: quem
       precisa saber, abre. */
    await this.bus.publish('escalation.requested', {
      level: 'coordenacao_geral', entity: 'hospitalization', entityId: aberta.id,
      reason: 'internacao_aberta',
      title: 'Internação aberta',
      body: 'Uma criança foi internada. Abra na Rede Acolher para ver a casa e o acompanhamento.',
      priority: 'alta', groupKey: `internacao:${aberta.id}:coordenacao_geral`,
    }, { actorId: user.id, houseId: input.houseId });
    return aberta;
  }

  /**
   * O instante que a pessoa diz (fase 331): a ida ao hospital às 23h registrada às 9h, a alta
   * registrada no dia seguinte. Tem de ser um instante, e já passado; sem ele, vale o agora.
   */
  private instanteQueJaPassou(x: unknown, oQue: string): string | null {
    if (x === undefined || x === null || x === '') return null;
    const t = typeof x === 'string' ? Date.parse(x) : NaN;
    if (Number.isNaN(t)) throw new BadRequestException(`Escreva o dia e a hora d${oQue}.`);
    if (t > Date.now() + 5 * 60_000) throw new BadRequestException(`O dia e a hora d${oQue} ainda não chegaram. Confira.`);
    return new Date(t).toISOString();
  }

  // ------------------------------------------------------------- Encerrar

  async encerrar(user: AuthenticatedUser, id: string, input: {
    desfecho?: string; observacao?: string; ate?: string;
  }) {
    this.soTecnicaOuCoordenacao(user);
    if (!this.DESFECHOS.some((d) => d.cod === input.desfecho)) {
      throw new BadRequestException('Informe como a internação terminou.');
    }
    const ate = this.instanteQueJaPassou(input.ate, 'a alta');
    await this.casaDeAntes(user, id);
    return this.db.asUser(user.id, async (c) => {
      /* A alta não vem antes da ida ao hospital (fase 331: a tela passou a mandar as duas). */
      if (ate) {
        const { rows: [h] } = await c.query(
          `SELECT started_at <= $2::timestamptz AS ok FROM hospitalization WHERE id = $1`, [id, ate]);
        if (h && !h.ok) throw new BadRequestException('A alta vem depois da ida ao hospital. Confira o dia e a hora.');
      }
      const { rowCount, rows } = await c.query(
        `UPDATE hospitalization
            SET status = 'encerrada', ended_at = coalesce($3::timestamptz, now()),
                outcome = $2, outcome_note = $4, closed_by = $5, closed_at = now()
          WHERE id = $1 AND status = 'em_andamento'
        RETURNING house_id`,
        [id, input.desfecho, ate, (input.observacao ?? '').trim() || null, user.id]);
      if (!rowCount) {
        throw new NotFoundException('Internação não encontrada, ou já encerrada.');
      }
      await this.audit.log({
        action: 'internacao.encerrada', actorId: user.id, institutionId: user.institutionId,
        houseId: (rows[0].house_id as string | null) ?? null,
        entity: 'hospitalization', entityId: id, detail: { desfecho: input.desfecho },
      }, c);
      return {
        ok: true,
        aviso: input.desfecho === 'alta'
          ? 'Internação encerrada. A criança volta à chamada, à grade e à rotina da casa a '
            + 'partir de hoje. Confira com a Enfermagem se a medicação mudou no hospital.'
          : 'Internação encerrada.',
      };
    });
  }

  // --------------------------------------------------------------- Listar

  /** As internações de uma casa — abertas primeiro. */
  /**
   * AS INTERNAÇÕES DELA, NA VIDA DELA (fase 118).
   *
   * A internação é lida pela CASA — quem está no hospital agora —, e a tela de
   * internação abre por ali. O perfil da criança não dizia que ela esteve
   * quinze dias internada em agosto: para saber, alguém tinha de ir à tela de
   * internação e pedir também as encerradas.
   *
   * O alcance é o da `hosp_select`: quem alcança a criança. A Enfermagem vê
   * nas oito casas, e isso é decisão de 03/09 registrada no §10, item 11 —
   * internação é primeiro um fato de saúde.
   */
  async doAcolhido(user: AuthenticatedUser, personId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT h.id, h.hospital, h.reason, h.started_at, h.ended_at, h.status, h.outcome,
                app_user_display_name(h.opened_by)  AS abriu,
                app_user_display_name(h.closed_by)  AS encerrou
           FROM hospitalization h
          WHERE h.person_id = $1
          ORDER BY h.started_at DESC LIMIT 1000`, [personId]);
      return rows.map((r) => ({
        id: r.id, hospital: r.hospital, motivo: r.reason,
        desde: r.started_at, ate: r.ended_at, status: r.status, desfecho: r.outcome,
        abriu: r.abriu, encerrou: r.encerrou,
      }));
    });
  }

  async daCasa(user: AuthenticatedUser, houseId: string, incluirEncerradas = false) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT h.id, h.person_id, app_person_display_name(h.person_id) AS acolhido,
                h.hospital, h.reason, h.started_at, h.ended_at, h.status, h.outcome,
                app_user_display_name(h.opened_by) AS abertaPor,
                (SELECT count(*)::int FROM hospitalization_note n
                  WHERE n.hospitalization_id = h.id) AS notas,
                (SELECT count(DISTINCT n.on_date)::int FROM hospitalization_note n
                  WHERE n.hospitalization_id = h.id) AS diasComRelato,
                (SELECT app_user_display_name(a.user_id) FROM hospitalization_companion a
                  WHERE a.hospitalization_id = h.id AND a.to_date IS NULL
                  ORDER BY a.from_date DESC LIMIT 1) AS acompanhante
           FROM hospitalization h
          -- A criança transferida leva a internação: a casa nova a vê na lista (fase 373).
          /* E a internação aberta de quem foi para outra casa sai da lista da casa de antes
             (fase 375, decisão do dono em 13/12): ela é da casa que cuida agora. A de antes
             continua lendo o que registrou pelo perfil, e a encerrada continua na lista. */
          WHERE ((h.house_id = $1 AND NOT app_internacao_foi_com_a_crianca(h.id, $1))
                 OR h.person_id IN (SELECT s.person_id FROM house_stay s
                                     WHERE s.house_id = $1 AND s.status = 'ativa'))
            AND ($2 OR h.status = 'em_andamento')
          ORDER BY h.status, h.started_at DESC`, [houseId, incluirEncerradas]);
      return rows.map((r) => ({
        id: r.id, acolhidoId: r.person_id, acolhido: r.acolhido,
        hospital: r.hospital, motivo: r.reason,
        desde: r.started_at, ate: r.ended_at,
        status: r.status, desfecho: r.outcome,
        abertaPor: r.abertapor, acompanhante: r.acompanhante,
        /* Dias COM relato, e não "dias sem" — a contagem é informação, não
         * cobrança. O relato diário não é obrigatório (decisão da
         * coordenação, 03/09/2026). */
        diasComRelato: r.diascomrelato, registros: r.notas,
        diasInternada: Math.max(1, Math.ceil(
          ((r.ended_at ? new Date(r.ended_at) : new Date()).getTime()
            - new Date(r.started_at).getTime()) / 86_400_000)),
      }));
    });
  }

  /** O período inteiro: o diário, a medicação do hospital e quem acompanhou. */
  async abrirPeriodo(user: AuthenticatedUser, id: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows: [h] } = await c.query(
        `SELECT h.*, app_person_display_name(h.person_id) AS acolhido,
                app_user_display_name(h.opened_by) AS abertaPor,
                app_user_display_name(h.closed_by) AS encerradaPor,
                /* O educador lê a internação da casa sem o diário (fase 369): a tela diz por
                   que o diário vem vazio, em vez de parecer que ninguém escreveu. */
                app_le_o_diario(h.id) AS le_o_diario,
                /* Quem grava no diário (fase 375): o acompanhante, só no período dele. */
                app_pode_ver_internacao(h.id) AS pode_escrever,
                /* O educador que lê por autorização da técnica ou da coordenação (fase 372). */
                EXISTS (SELECT 1 FROM hospitalization_diary_reader r
                         WHERE r.hospitalization_id = h.id AND r.user_id = app_current_user()
                           AND r.revoked_at IS NULL) AS autorizado,
                coalesce((SELECT s.house_id FROM house_stay s
                           WHERE s.person_id = h.person_id AND s.status = 'ativa' LIMIT 1),
                         h.house_id) AS casa_de_hoje
           FROM hospitalization h WHERE h.id = $1`, [id]);
      if (!h) throw new NotFoundException('Internação não encontrada, ou fora do seu alcance.');

      const { rows: notas } = await c.query(
        `SELECT n.id, n.on_date::text AS on_date, n.kind, n.body, n.file_name, n.storage_key IS NOT NULL AS temAnexo,
                n.doc_category, n.mime,
                app_user_display_name(n.written_by) AS por,
                app_user_cargo_em(n.written_by, n.written_at) AS cargo, n.written_at
           FROM hospitalization_note n WHERE n.hospitalization_id = $1
          ORDER BY n.on_date DESC, n.written_at DESC`, [id]);
      /* Os anexos de cada registro (1661). O registro de antes da fase 233 tem
         o anexo nas próprias colunas, e entra na lista como o primeiro. */
      const { rows: anexosDasNotas } = await c.query(
        `SELECT a.id, a.note_id, a.file_name, a.mime, a.doc_category
           FROM hospitalization_note_attachment a WHERE a.hospitalization_id = $1
          ORDER BY a.note_id, a.position`, [id]);

      const { rows: meds } = await c.query(
        `SELECT m.id, m.given_at, m.medication, m.dose, m.route, m.note,
                app_user_display_name(m.recorded_by) AS registradoPor
           FROM hospitalization_medication m WHERE m.hospitalization_id = $1
          ORDER BY m.given_at DESC`, [id]);

      const { rows: acomp } = await c.query(
        `SELECT a.id, app_user_display_name(a.user_id) AS quem, a.from_date::text AS from_date,
                a.to_date::text AS to_date, a.note,
                app_user_cargo_em(a.user_id, (a.from_date + time '12:00') AT TIME ZONE 'America/Sao_Paulo') AS cargo,
                app_user_display_name(a.assigned_by) AS designadoPor
           FROM hospitalization_companion a WHERE a.hospitalization_id = $1
          ORDER BY a.from_date DESC`, [id]);

      /* Os educadores autorizados a ler o diário desta internação (fase 372). A lista vem
         a quem lê a internação inteira; o educador autorizado vê a própria linha. */
      const { rows: leitores } = await c.query(
        `SELECT r.id, r.user_id, app_user_display_name(r.user_id) AS quem,
                app_user_display_name(r.granted_by) AS autorizou, r.granted_at,
                app_user_display_name(r.revoked_by) AS tirou, r.revoked_at, r.revoke_reason
           FROM hospitalization_diary_reader r WHERE r.hospitalization_id = $1
          ORDER BY r.granted_at DESC`, [id]);

      /*
       * A LEITURA DO DIÁRIO PELO EDUCADOR AUTORIZADO DEIXA LINHA (fase 375, decisão do dono
       * em 13/12). Ele lê porque a técnica ou a coordenação deixaram, internação por
       * internação; quem autorizou consegue ver depois quem leu e quando. Só quando há o que
       * ler, como a fala protegida da ocorrência (1530), e sem nada do conteúdo: o ID, a
       * casa que cuida da criança hoje e o cargo.
       */
      if (user.role === 'educador' && h.autorizado === true && h.le_o_diario === true && notas.length + meds.length > 0) {
        await this.audit.log({
          action: 'internacao.diario.lido', actorId: user.id, institutionId: user.institutionId,
          houseId: (h.casa_de_hoje as string | null) ?? null,
          entity: 'hospitalization', entityId: id,
          detail: { cargo: user.role, registros: notas.length + meds.length },
        }, c);
      }

      return {
        id: h.id, acolhidoId: h.person_id, acolhido: h.acolhido,
        hospital: h.hospital, motivo: h.reason,
        desde: h.started_at, ate: h.ended_at, status: h.status,
        leitoresDoDiario: leitores.map((l) => ({
          id: l.id, userId: l.user_id, quem: l.quem, autorizou: l.autorizou, em: l.granted_at,
          tirouPor: l.tirou, tirouEm: l.revoked_at, motivo: l.revoke_reason,
        })),
        desfecho: h.outcome, observacaoDoDesfecho: h.outcome_note,
        abertaPor: h.abertapor, encerradaPor: h.encerradapor,
        leODiario: h.le_o_diario === true,
        podeEscrever: h.pode_escrever === true,
        diario: notas.map((n) => {
          const rotuloDa = (cod: string | null) => CATEGORIAS_DO_ANEXO.find((c) => c.cod === cod)?.label ?? null;
          const anexos = [
            ...(n.temanexo ? [{ id: n.id, nome: n.file_name ?? 'documento', tipo: n.mime ?? null,
                                 categoria: n.doc_category ?? null, categoriaRotulo: rotuloDa(n.doc_category) }] : []),
            ...anexosDasNotas.filter((a) => a.note_id === n.id).map((a) => ({
              id: a.id, nome: a.file_name, tipo: a.mime, categoria: a.doc_category,
              categoriaRotulo: rotuloDa(a.doc_category) })),
          ];
          const primeiro = anexos[0] ?? null;
          return {
            id: n.id, dia: n.on_date, tipo: n.kind,
            tipoRotulo: this.TIPOS_DE_NOTA.find((t) => t.cod === n.kind)?.label ?? n.kind,
            texto: n.body, anexos,
            /* O primeiro anexo também nos campos de antes: a tela que lê um só continua lendo. */
            temAnexo: !!primeiro, nomeDoArquivo: primeiro?.nome ?? null,
            categoria: primeiro?.categoria ?? null, categoriaRotulo: primeiro?.categoriaRotulo ?? null,
            tipoDoArquivo: primeiro?.tipo ?? null,
            por: n.por, cargo: n.cargo, em: n.written_at,
          };
        }),
        /* A medicação do hospital sai SEMPRE com a origem escrita. Sem essa
         * frase, a linha se leria como dose da casa — e a casa apareceria
         * administrando o que não administrou. */
        medicacaoNoHospital: meds.map((m) => ({
          id: m.id, quando: m.given_at, medicamento: m.medication, dose: m.dose,
          via: m.route, observacao: m.note,
          origem: 'Administrada pelo hospital', registradoPor: m.registradopor,
        })),
        acompanhantes: acomp.map((a) => ({
          id: a.id, quem: a.quem, cargo: a.cargo, de: a.from_date, ate: a.to_date,
          observacao: a.note, designadoPor: a.designadopor,
        })),
      };
    });
  }

  /**
   * O ACOMPANHANTE CUJO PERÍODO TERMINOU (fase 375). Ele continua lendo o que acompanhou e
   * não grava mais (nursing/1795, 1798 e 1800); a recusa diz a data, em vez da frase geral de alcance.
   */
  /**
   * A CASA DE ANTES SÓ LÊ (fase 376, decisão do dono em 13/12): depois da transferência,
   * escrever, dar a medicação, designar acompanhante e dar a alta são da casa onde a
   * criança está (nursing/1800). A recusa diz isso, em vez da frase geral de alcance.
   */
  private async casaDeAntes(user: AuthenticatedUser, id: string) {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral', 'lider_diurno', 'lider_noturno_geral', 'enfermagem'].includes(user.role)) return;
    const deAntes = await this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `SELECT NOT app_internacao_da_casa_que_cuida(h.id) AS de_antes FROM hospitalization h WHERE h.id = $1`, [id]);
      return r?.de_antes === true;
    });
    if (deAntes) {
      throw new ForbiddenException(
        'A criança está hoje em outra casa. Você continua lendo a internação; quem registra, designa o acompanhante e dá a alta é a casa onde ela está.');
    }
  }

  private async periodoQueTerminou(user: AuthenticatedUser, id: string) {
    const ate = await this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `SELECT to_char(max(a.to_date), 'DD/MM/YYYY') AS ate
           FROM hospitalization_companion a
          WHERE a.hospitalization_id = $1 AND a.user_id = app_current_user()
            AND NOT app_pode_ver_internacao($1)
         HAVING bool_and(a.to_date IS NOT NULL AND a.to_date <= app_hoje())`, [id]);
      return (r?.ate as string | null) ?? null;
    });
    if (ate) {
      throw new ForbiddenException(
        `O seu acompanhamento desta internação terminou em ${ate}. Você continua lendo o diário; `
        + 'quem registra agora é quem acompanha, a Enfermagem, a equipe técnica, os líderes e a coordenação.');
    }
  }

  // -------------------------------------------------------------- Escrever

  async registrar(user: AuthenticatedUser, id: string, input: {
    dia?: string; tipo?: string; texto?: string; conteudo?: string; nomeArquivo?: string;
    categoria?: string;
    /** Até dez de uma vez (fase 233): a receita, o exame e o atestado da mesma visita. */
    anexos?: { conteudo?: string; nomeArquivo?: string; categoria?: string }[];
  }) {
    if (!(input.texto ?? '').trim()) {
      throw new BadRequestException(
        'Escreva o que aconteceu. O anexo sozinho, daqui a um ano, não diz o que foi feito.');
    }
    if (input.tipo && !this.TIPOS_DE_NOTA.some((t) => t.cod === input.tipo)) {
      throw new BadRequestException('Tipo de registro desconhecido.');
    }
    await this.periodoQueTerminou(user, id);
    await this.casaDeAntes(user, id);

    /* O anexo único de antes é a lista de um: um caminho só daqui para baixo. */
    const lista = (Array.isArray(input.anexos) && input.anexos.length
      ? input.anexos
      : String(input.conteudo ?? '').trim()
        ? [{ conteudo: input.conteudo, nomeArquivo: input.nomeArquivo, categoria: input.categoria }]
        : []
    ).map((a) => ({ ...a, categoria: a?.categoria ?? input.categoria }));
    if (!lista.length && input.categoria) {
      throw new BadRequestException('A categoria é do anexo, e este registro não tem anexo.');
    }
    const recusa = recusaDosAnexos(lista.map((a) => bytesDoBase64(String(a.conteudo ?? ''))));
    if (recusa) throw new BadRequestException(recusa);
    if (lista.some((a) => !CATEGORIAS_DO_ANEXO.some((c) => c.cod === a.categoria))) {
      throw new BadRequestException(
        'Diga que documento é o anexo: receita, atestado, relatório médico, exame, '
        + 'encaminhamento, foto de documento ou outro.');
    }

    /* O MESMO ARQUIVO DUAS VEZES (1622): conferido ANTES de gravar, para não
       deixar no disco um objeto que nenhum registro aponta. Vale contra os
       registros de antes e dentro da própria mensagem. */
    const somas = lista.map((a) => this.arquivos.somaDe(a.conteudo));
    if (new Set(somas).size < somas.length) {
      throw new ConflictException('O mesmo arquivo está duas vezes nesta mensagem. Tire uma das cópias.');
    }
    for (const soma of somas) {
      if (!soma) continue;
      const repetido = await this.db.asUser(user.id, async (c) => {
        const { rows: [r] } = await c.query(
          `SELECT n.on_date::text AS dia, app_user_display_name(n.written_by) AS quem
             FROM hospitalization_note n
            WHERE n.hospitalization_id = $1
              AND (n.sha256 = $2 OR n.id IN (SELECT a.note_id FROM hospitalization_note_attachment a
                                              WHERE a.hospitalization_id = $1 AND a.sha256 = $2))
            LIMIT 1`, [id, soma]);
        return r;
      });
      if (repetido) {
        const [a, m, d] = String(repetido.dia).split('-');
        throw new ConflictException(
          `Este mesmo arquivo já foi anexado a esta internação, no registro de ${d}/${m}/${a}`
          + (repetido.quem ? `, por ${repetido.quem}` : '') + '. Não é preciso enviar de novo.');
      }
    }

    const guardados: (ArquivoGuardado & { nomeArquivo: string | null; categoria: string })[] = [];
    for (const a of lista) {
      const g = await this.arquivos.guardar(a.conteudo, O_ANEXO_DA_INTERNACAO);
      if (!g) throw new BadRequestException(O_ANEXO_DA_INTERNACAO.recusas!.vazio!);
      guardados.push({ ...g, nomeArquivo: (a.nomeArquivo ?? '').trim() || null, categoria: a.categoria! });
    }

    return this.db.asUser(user.id, async (c) => {
      try {
        const { rows: [r] } = await c.query(
          `INSERT INTO hospitalization_note (hospitalization_id, on_date, kind, body, written_by)
           VALUES ($1, coalesce($2::date, app_hoje()), coalesce($3,'relato'), $4, $5) RETURNING id`,
          [id, input.dia ?? null, input.tipo ?? null, input.texto!.trim(), user.id]);
        const { rows: [h] } = await c.query(`SELECT person_id FROM hospitalization WHERE id = $1`, [id]);

        for (const [i, g] of guardados.entries()) {
          const { rows: [an] } = await c.query(
            `INSERT INTO hospitalization_note_attachment (note_id, hospitalization_id, storage_key,
               sha256, mime, file_name, size_bytes, doc_category, position, created_by)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
            [r.id, id, g.chave, g.sha256, g.mime, g.nomeArquivo ?? `anexo-${i + 1}`, g.tamanho,
             g.categoria, i + 1, user.id]);
          /*
           * E CADA ANEXO CAI NO PERFIL DA CRIANÇA (fase 125).
           *
           * *"Todos os outros lugares onde a gente preenche […] têm que ir
           * individual para cada um no seu registro."* O laudo que o hospital
           * entregou é documento DELA, e ficava só no diário da internação,
           * que some da tela da casa quando a internação encerra. Espelho, e
           * não cópia: o mesmo objeto guardado, na MESMA transação.
           */
          if (h?.person_id) {
            await c.query(
              `SELECT * FROM app_espelhar_no_dossie($1,'saude',NULL,$2,$3,$4,$5,$6,$7,$8,NULL)`,
              [h.person_id, g.nomeArquivo || 'Anexo do diário de internação',
               'Anexo do diário de internação', `hospitalization_note_attachment:${an.id}`,
               g.chave, g.sha256, g.mime, g.nomeArquivo]);
          }
        }
        return { id: r.id, ok: true, anexos: guardados.length };
      } catch (e: any) {
        if (String(e?.message ?? '').includes('row-level security')) {
          throw new ForbiddenException(
            'Este registro é de quem acompanha a internação, da equipe técnica, '
            + 'do líder, da Enfermagem e da coordenação.');
        }
        throw e;
      }
    });
  }

  /**
   * O ANEXO DO DIÁRIO — o laudo, o exame, a solicitação do hospital.
   *
   * Ele era guardado e nunca mais lido: a rota de leitura não existia. Um
   * arquivo que entra e não sai é pior do que arquivo nenhum — a equipe
   * acredita que digitalizou o exame, e no dia em que ele for pedido não há
   * nada, nem o papel, que foi devolvido ao hospital.
   *
   * O alcance é o da própria internação: quem lê o diário lê o anexo dele.
   * Nada de rota separada com regra própria, que é como as duas se
   * desencontram com o tempo.
   */
  async lerAnexo(user: AuthenticatedUser, internacaoId: string, notaId: string, anexoId?: string) {
    const nota = await this.db.asUser(user.id, async (c) => {
      /* rls-join-ok: `hospitalization_note` já é filtrada pela internação; a
         casa vem da internação porque a nota não a guarda (fase 149). */
      const { rows: [r] } = await c.query(
        `SELECT n.storage_key, n.mime, n.file_name, i.house_id
           FROM hospitalization_note n
           JOIN hospitalization i ON i.id = n.hospitalization_id
          WHERE n.id = $1 AND n.hospitalization_id = $2`, [notaId, internacaoId]);
      if (!r) return r;
      /* O anexo pedido pelo número, ou o primeiro (1661): a rota de antes, sem
         o número, continua abrindo o registro de um anexo só. */
      if (anexoId || !r.storage_key) {
        const { rows: [a] } = await c.query(
          `SELECT storage_key, mime, file_name FROM hospitalization_note_attachment
            WHERE note_id = $1 AND ($2::uuid IS NULL OR id = $2::uuid)
            ORDER BY position LIMIT 1`, [notaId, anexoId && anexoId !== notaId ? anexoId : null]);
        if (anexoId && anexoId !== notaId) return a ? { ...a, house_id: r.house_id } : null;
        if (!r.storage_key && a) return { ...a, house_id: r.house_id };
      }
      return r;
    });
    if (!nota) {
      throw new NotFoundException('Registro não encontrado, ou fora do seu alcance.');
    }
    if (!nota.storage_key) throw new NotFoundException('Este registro não tem anexo.');
    const bytes = await this.arquivos.ler(nota.storage_key);
    if (!bytes) {
      /* O banco diz que existe e o disco não tem: é falha de armazenamento, e
       * precisa soar diferente de "não tem anexo". */
      throw new NotFoundException(
        'O anexo está registrado mas não foi encontrado no armazenamento. '
        + 'Avise quem cuida do servidor: é falha de disco ou de restauração.');
    }
    await this.audit.log({
      action: 'internacao.anexo.lido', actorId: user.id, institutionId: user.institutionId,
      houseId: (nota.house_id as string | null) ?? null,
      entity: 'hospitalization_note', entityId: notaId,
      detail: { tipo: nota.mime },
    });
    return {
      nome: nota.file_name ?? 'documento', tipo: nota.mime,
      conteudo: bytes.toString('base64'),
    };
  }

  async registrarMedicacao(user: AuthenticatedUser, id: string, input: {
    quando?: string; medicamento?: string; dose?: string; via?: string; observacao?: string;
  }) {
    if (!(input.medicamento ?? '').trim()) {
      throw new BadRequestException('Escreva qual medicamento o hospital administrou.');
    }
    await this.periodoQueTerminou(user, id);
    await this.casaDeAntes(user, id);
    return this.db.asUser(user.id, async (c) => {
      try {
        const { rows: [r] } = await c.query(
          `INSERT INTO hospitalization_medication (hospitalization_id, given_at, medication,
                                                   dose, route, note, recorded_by)
           VALUES ($1, coalesce($2::timestamptz, now()), $3, $4, $5, $6, $7) RETURNING id`,
          [id, input.quando ?? null, input.medicamento!.trim(),
           (input.dose ?? '').trim() || null, (input.via ?? '').trim() || null,
           (input.observacao ?? '').trim() || null, user.id]);
        return {
          id: r.id, ok: true,
          aviso: 'Registrado como administrado PELO HOSPITAL. Ele entra no histórico de '
            + 'saúde da criança com essa origem, e não na grade da casa.',
        };
      } catch (e: any) {
        if (String(e?.message ?? '').includes('row-level security')) {
          throw new ForbiddenException('Sem alcance para escrever nesta internação.');
        }
        throw e;
      }
    });
  }

  /** Designa o educador que vai acompanhar — e encerra o período do anterior. */
  async designar(user: AuthenticatedUser, id: string, input: {
    userId?: string; de?: string; observacao?: string;
  }) {
    this.soTecnicaOuCoordenacao(user);
    if (!input.userId) throw new BadRequestException('Informe quem vai acompanhar.');
    await this.casaDeAntes(user, id);
    return this.db.asUser(user.id, async (c) => {
      /* A internação é lida ANTES, sob o alcance de quem pede (fase 156): o
         `UPDATE` abaixo filtrava calado, e a política só conferia o cargo — a
         coordenação de outra casa trocava quem acompanha a criança internada. */
      const { rows: [h] } = await c.query(`SELECT id FROM hospitalization WHERE id = $1`, [id]);
      if (!h) throw new NotFoundException('Internação não encontrada, ou fora do seu alcance.');
      /*
       * Fecha o período de quem estava antes. Sem isto, a lista responderia
       * que três pessoas acompanham ao mesmo tempo — e a pergunta "quem
       * estava com ela no dia 12?" voltaria a não ter resposta.
       */
      await c.query(
        `UPDATE hospitalization_companion SET to_date = greatest(from_date, app_hoje())
          WHERE hospitalization_id = $1 AND (to_date IS NULL OR to_date > app_hoje())`, [id]);
      const { rows: [podeAcompanhar] } = await c.query(`SELECT app_acompanha_crianca($1) AS ok`, [input.userId]);
      if (podeAcompanhar?.ok !== true) throw new BadRequestException(FRASE_NAO_ACOMPANHA);
      const { rows: [r] } = await c.query(
        `INSERT INTO hospitalization_companion (hospitalization_id, user_id, from_date,
                                                note, assigned_by)
         VALUES ($1, $2, coalesce($3::date, app_hoje()), $4, $5) RETURNING id`,
        [id, input.userId, input.de ?? null, (input.observacao ?? '').trim() || null, user.id]);
      return { id: r.id, ok: true };
    });
  }

  // ------------------------------------------------------------------
  // Quem lê o diário (fase 372, decidido pelo dono em 11/12)
  // ------------------------------------------------------------------

  /** A técnica ou a coordenação autorizam um educador a ler o diário desta internação. */
  async autorizarLeitura(user: AuthenticatedUser, id: string, input: { userId?: unknown }) {
    if (!['equipe_tecnica', 'coordenador'].includes(user.role)) {
      throw new ForbiddenException('Autorizar a leitura do diário é da equipe técnica e da coordenação.');
    }
    const alvo = typeof input?.userId === 'string' ? input.userId : '';
    if (!/^[0-9a-f-]{36}$/i.test(alvo)) throw new BadRequestException('Escolha o educador.');
    return this.db.asUser(user.id, async (c) => {
      try {
        const { rows: [r] } = await c.query(
          `SELECT app_autorizar_leitura_do_diario($1, $2) AS id`, [id, alvo]);
        return { id: r.id, ok: true };
      } catch (e) {
        throw this.recusaDaLeitura(e);
      }
    });
  }

  /** Tira a autorização, com o motivo. Fica a linha de quem autorizou e de quem tirou. */
  async tirarLeitura(user: AuthenticatedUser, leitorId: string, input: { motivo?: unknown }) {
    if (!['equipe_tecnica', 'coordenador'].includes(user.role)) {
      throw new ForbiddenException('Tirar a leitura do diário é da equipe técnica e da coordenação.');
    }
    const motivo = typeof input?.motivo === 'string' ? input.motivo : '';
    return this.db.asUser(user.id, async (c) => {
      try {
        await c.query(`SELECT app_tirar_leitura_do_diario($1, $2)`, [leitorId, motivo]);
        return { ok: true };
      } catch (e) {
        throw this.recusaDaLeitura(e);
      }
    });
  }

  private recusaDaLeitura(e: unknown) {
    const m = e instanceof Error ? e.message : '';
    if (m.includes('registro_inexistente')) return new NotFoundException('Internação não encontrada, ou fora do seu alcance.');
    if (m.includes('so_educador')) return new BadRequestException('A autorização do diário é para educador da casa, com a conta ativa.');
    if (m.includes('motivo_curto')) return new BadRequestException('Escreva o motivo, com pelo menos 5 letras.');
    if (m.includes('motivo_longo')) return new BadRequestException('O motivo passa de 300 letras. Escreva mais curto.');
    if (m.includes('sem_permissao')) return new ForbiddenException('Autorizar a leitura do diário é da equipe técnica e da coordenação.');
    return e;
  }

  // ------------------------------------------------------------------
  // O relatório completo, em Word (fase 165)
  // ------------------------------------------------------------------

  /** Quem baixa o relatório: a lista do pedido de 25/09, a gestão e, desde a
   *  decisão de 27/09 (§10, item 12), a Enfermagem. A lista mora também no
   *  protótipo (`QUEM_BAIXA_INT`) e na tela (`Internacao.tsx`). */
  private readonly QUEM_BAIXA = ['equipe_tecnica', 'coordenador', 'lider_diurno',
    'lider_noturno_geral', 'gestor_geral', 'enfermagem'];

  private podeBaixar(user: AuthenticatedUser) {
    if (!this.QUEM_BAIXA.includes(user.role)) {
      throw new ForbiddenException(
        'O relatório da internação é baixado pela equipe técnica, pela coordenação, pelos '
        + 'líderes e pela Enfermagem. Quem acompanha a internação consulta o diário na tela.');
    }
  }

  /**
   * A folha do relatório. `desenhar` decide se os anexos entram como imagem:
   * ver na tela não desenha PDF nenhum (é pesado e a tela não precisa); o
   * arquivo em Word desenha tudo.
   */
  async folha(user: AuthenticatedUser, id: string, desenhar = false) {
    this.podeBaixar(user);
    const p = await this.abrirPeriodo(user, id);
    const casa = await this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `SELECT h.house_id, app_house_label(h.house_id) || ' · ' || app_house_name(h.house_id) AS unidade
           FROM hospitalization h WHERE h.id = $1`, [id]);
      return r;
    });

    /* Os anexos em ordem de registro, e dentro do registro na ordem em que
       foram mandados: é a ordem em que o diário os cita. */
    const comAnexo = [...p.diario].filter((n) => n.anexos.length)
      .sort((a, b) => new Date(a.em).getTime() - new Date(b.em).getTime());
    const numeros = new Map<string, number[]>();
    let proximo = 1;
    for (const n of comAnexo) numeros.set(n.id, n.anexos.map(() => proximo++));

    const anexos: AnexoDaInternacao[] = [];
    for (const n of comAnexo) for (const [i, ax] of n.anexos.entries()) {
      const base = {
        numero: numeros.get(n.id)![i], categoria: ax.categoriaRotulo ?? 'Documento',
        nomeDoArquivo: ax.nome, registradoEm: n.em, registradoPor: n.por,
      };
      if (!desenhar) { anexos.push({ ...base, paginas: [] }); continue; }
      const bytes = await this.lerChave(user, id, n.id, ax.id);
      if (!bytes) { anexos.push({ ...base, paginas: [], naoReproduzido: true }); continue; }
      if (ax.tipo === 'application/pdf') {
        const r = await paginasDoPdf(bytes);
        anexos.push({
          ...base, totalDePaginas: r.total, naoReproduzido: r.falhou || !r.paginas.length,
          paginas: r.paginas.map((pg) => ({ tipo: 'image/png', dados: new Uint8Array(pg) })),
        });
      } else {
        anexos.push({ ...base, paginas: [{ tipo: ax.tipo ?? '', dados: new Uint8Array(bytes) }] });
      }
    }

    const folha = folhaDaInternacao({
      acolhido: p.acolhido, unidade: casa?.unidade ?? '', hospital: p.hospital,
      motivo: p.motivo, desde: p.desde, ate: p.ate, status: p.status,
      desfecho: p.desfecho, observacaoDoDesfecho: p.observacaoDoDesfecho,
      abertaPor: p.abertaPor, encerradaPor: p.encerradaPor,
      acompanhantes: [...p.acompanhantes].reverse().map((a: any) => ({
        quem: a.quem, cargo: a.cargo, de: a.de, ate: a.ate, designadoPor: a.designadoPor,
      })),
      diario: p.diario.map((n: any) => ({
        dia: String(n.dia).slice(0, 10),
        em: new Date(n.em).toISOString(), tipoRotulo: n.tipoRotulo, texto: n.texto,
        por: n.por, cargo: n.cargo,
        anexos: n.anexos.map((ax: any, i: number) => ({ numero: numeros.get(n.id)![i], categoria: ax.categoriaRotulo })),
      })),
      medicacao: p.medicacaoNoHospital.map((m: any) => ({
        quando: new Date(m.quando).toISOString(), medicamento: m.medicamento,
        dose: m.dose, via: m.via, observacao: m.observacao,
      })),
    }, anexos, { nome: user.fullName, cargo: cargoNoDocumento(user.role) });
    return { folha, houseId: casa?.house_id as string | undefined };
  }

  async exportar(user: AuthenticatedUser, id: string, finalidade?: string) {
    const { folha, houseId } = await this.folha(user, id, true);
    return this.documentos.exportar(user, folha, {
      entidade: 'hospitalization', entidadeId: id, houseId: houseId ?? null,
      finalidade: finalidade ?? '',
    });
  }

  /** Os bytes de um anexo, sob o alcance de quem pede (a mesma leitura do diário). */
  private async lerChave(user: AuthenticatedUser, internacaoId: string, notaId: string, anexoId: string) {
    const chave = await this.db.asUser(user.id, async (c) => {
      /* O anexo de antes da 233 tem o id da própria nota; o novo, o seu. */
      const { rows: [r] } = await c.query(
        `SELECT storage_key FROM hospitalization_note WHERE id = $1 AND hospitalization_id = $2 AND id = $3
         UNION ALL
         SELECT storage_key FROM hospitalization_note_attachment
          WHERE note_id = $1 AND hospitalization_id = $2 AND id = $3`,
        [notaId, internacaoId, anexoId]);
      return r?.storage_key as string | undefined;
    });
    return chave ? this.arquivos.ler(chave) : null;
  }
}
