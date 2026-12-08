import {
  BadRequestException, ConflictException, ForbiddenException,
  Inject, Injectable, NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../kernel/database/database.service';
import { AuditService } from '../../kernel/audit/audit.service';
import { EventBus } from '../../kernel/events/event-bus.service';
import { AuthenticatedUser } from '../../kernel/contracts';
import { hojeNaInstituicao, rotuloForaDoHorario } from '../../kernel/common/tempo';
import { DocumentosService } from '../../kernel/documentos/documentos.service';
import { Folha, diaBR, cargoNoDocumento, imagemGrandeDemais } from '../../kernel/documentos/folha';
import { ArquivosService } from '../../kernel/arquivos/arquivos.service';
import { folhaDaGrade } from './grade-folha';
import { folhaDaPrestacao, type NotaNaPrestacao, type PapelNaPrestacao } from './prestacao-folha';
import { paginasDoPdf } from '../../kernel/documentos/paginas-do-pdf';
import { cnpjConfere, formatarCnpj, normalizarCnpj } from '../../kernel/common/cnpj';
import { valorDoItem } from '../../kernel/common/dinheiro.regra';
import { formatarChave, normalizarChave, numeroDaNota, partesDaChave } from '../../kernel/common/chave-da-nota.regra';

/** Os papéis de uma nota (fase 342). */
export const TIPOS_DE_PAPEL = ['nota', 'danfe', 'dacte', 'comprovante'];

/** De onde veio o remédio que entrou no armário (fase 161). */
export const ORIGENS_DO_REMEDIO: Record<string, string> = {
  compra: 'Compra', doacao: 'Doação', farmacia_publica: 'Farmácia pública (SUS)',
  familia: 'Trazido pela família', hospital: 'Hospital', outro: 'Outro',
};
/** As saídas do armário que não são dose: cada uma com o seu nome e motivo. */
export const SAIDAS_DO_ARMARIO: Record<string, string> = {
  descarte: 'Descarte (vencido ou impróprio)', perda: 'Perda (quebrou, caiu, sumiu)',
  devolucao: 'Devolução (à farmácia, à família ou ao hospital)',
};
/** Quem lê as métricas e o relatório do armário — o mesmo alcance das compras. */
const LE_O_ARMARIO = ['enfermagem', 'equipe_tecnica', 'lider_diurno', 'coordenador', 'gestor_geral'];
/** Quem cadastra o esquema, como rascunho (1664). Quem ATIVA é só a Enfermagem. */
export const CADASTRA_ESQUEMA = ['enfermagem', 'coordenador', 'equipe_tecnica'];

/** Estados que exigem observação obrigatória (§11.4). */
const EXIGEM_NOTA = new Set([
  'administrado_com_atraso', 'recusado', 'nao_administrado',
  'indisponivel', 'acolhido_ausente', 'incidente',
]);

export const ESTADO_DOSE: Record<string, string> = {
  aguardando_confirmacao: 'Aguardando confirmação',
  administrado_no_horario: 'Administrado no horário',
  administrado_com_atraso: 'Dada fora do horário previsto',
  recusado: 'Recusado',
  nao_administrado: 'Não administrado',
  indisponivel: 'Indisponível',
  suspenso_conforme_orientacao: 'Suspenso conforme orientação',
  acolhido_ausente: 'Acolhido ausente',
  incidente: 'Incidente',
};

/** Alertas do §11.3, em minutos relativos ao horário previsto. */
export const ALERTAS_MIN = [-30, -15, 0, 30];

@Injectable()
export class MedicationsService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(EventBus) private readonly bus: EventBus,
    @Inject(DocumentosService) private readonly documentos: DocumentosService,
    @Inject(ArquivosService) private readonly arquivos: ArquivosService,
  ) {}

  /**
   * A CASA DE UM ESQUEMA E A DE UMA DOSE, para a linha de auditoria (fase 149).
   *
   * A `audit_select` (0920) só entrega à coordenação o que tem casa, e quase
   * tudo o que este módulo audita é sobre a criança de uma casa — a dose
   * confirmada, o esquema suspenso, a receita anexada. Sem isto, a coordenadora
   * lia o rastro do remédio da casa dela como uma lista vazia.
   *
   * Lê como DONA, e nada daqui volta para a tela: o valor entra na coluna
   * `house_id` e só. A recusa também é auditada, e recusa acontece justamente
   * quando quem pediu não alcança a linha.
   */
  private async casaDoEsquema(user: AuthenticatedUser, prescriptionId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `SELECT house_id FROM prescription WHERE id = $1`, [prescriptionId]);
      return (r?.house_id as string | null) ?? null;
    });
  }

  private async casaDaDose(user: AuthenticatedUser, administrationId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `SELECT house_id FROM medication_administration WHERE id = $1`, [administrationId]);
      return (r?.house_id as string | null) ?? null;
    });
  }

  // ---------- Prescrição (Enfermagem) ----------

  /**
   * Cadastro do esquema. Nasce como RASCUNHO: só entra na grade depois que
   * alguém o ativa, com o nome dele registrado. Uma receita nova nunca altera
   * a grade sozinha.
   *
   * QUEM CADASTRA mudou em 08/09/2026 (migração 0930): além da Enfermagem, a
   * coordenação e a equipe técnica. A Enfermagem trabalha das 9h às 17h, e a
   * criança chega da consulta com a receita na mão às 20h — exigir a
   * Enfermagem ali é adiar o tratamento até o dia seguinte, ou dar o remédio
   * sem registro. Quem cadastrou e quem ativou continuam gravados, um a um.
   *
   * QUEM ATIVA mudou em 25/10/2026 (migração 1664): só a Enfermagem. De noite, a
   * coordenação ou a técnica deixam o rascunho com a foto da receita, a Enfermagem
   * é avisada e confere de manhã, e a dose daquela noite vai na ATA. O Gestor
   * Geral deixou de cadastrar, porque não está na casa quando a receita chega.
   */
  async prescribe(user: AuthenticatedUser, input: {
    personId: string; houseId: string; tipo: string; medicamento: string; dose: string;
    via: string; horarios?: string[]; diasSemana?: number[]; finalidade?: string;
    instrucoes?: string; condicaoUso?: string; prescritor?: string; inicio?: string; fim?: string;
    /** A data em que o profissional prescreveu — não é `inicio` (1460). */
    prescritaEm?: string;
  }) {
    if (!CADASTRA_ESQUEMA.includes(user.role)) {
      throw new ForbiddenException(
        'Quem cadastra esquema de medicamento é a Enfermagem, a coordenação ou a equipe técnica.');
    }
    if (input.tipo === 'quando_necessario' && !input.condicaoUso?.trim()) {
      // §11.5: o sistema não decide. Exige orientação anterior válida.
      throw new BadRequestException(
        'Medicamento "quando necessário" exige a condição de uso escrita pelo profissional.');
    }

    const id = await this.db.asUser(user.id, async (c) => {
      const { rows: [p] } = await c.query(
        /*
         * `prescribed_on` É A DATA EM QUE O PROFISSIONAL PRESCREVEU (1460), e não
         * é a mesma coisa que `starts_on`.
         *
         * A coluna existe desde a 0200 e nunca foi escrita — a varredura de pontas
         * a achou. `starts_on` é quando a CASA começa a dar, e cai em `app_hoje()`
         * quando ninguém diz: uma receita escrita no dia 10 e digitada no 12
         * gravava só o 12, e a Enfermagem perdia a informação de que a receita já
         * tinha dois dias. Fica opcional, porque o papel às vezes não traz a data.
         */
        `INSERT INTO prescription (person_id, house_id, kind, medication, purpose, dose, route,
           instructions, use_condition, prescriber, prescribed_on, starts_on, ends_on,
           status, created_by)
         VALUES ($1,$2,$3::prescription_kind,$4,$5,$6,$7,$8,$9,$10, $14::date,
                 coalesce($11::date, app_hoje()), $12::date, 'rascunho', $13)
         RETURNING id`,
        [input.personId, input.houseId, input.tipo, input.medicamento, input.finalidade ?? null,
         input.dose, input.via, input.instrucoes ?? null, input.condicaoUso ?? null,
         input.prescritor ?? null, input.inicio ?? null, input.fim ?? null, user.id,
         input.prescritaEm ?? null]);

      for (const h of input.horarios ?? []) {
        await c.query(
          `INSERT INTO medication_schedule (prescription_id, time_of_day, weekdays)
           VALUES ($1,$2,$3)`, [p.id, h, input.diasSemana ?? [0, 1, 2, 3, 4, 5, 6]]);
      }
      return p.id;
    });

    await this.audit.log({
      action: 'prescription.create', actorId: user.id, houseId: input.houseId,
      entity: 'prescription', entityId: id,
      detail: { tipo: input.tipo, horarios: (input.horarios ?? []).length },
    });
    if (user.role === 'enfermagem') {
      return {
        id, status: 'rascunho',
        aviso: 'Esquema registrado como rascunho. Ele começa a gerar dose quando você conferir e ativar, '
          + 'e o seu nome fica ao lado de cada dose.',
      };
    }
    /* Quem ativa é a Enfermagem: ela é avisada do rascunho que a espera. O aviso
       diz a criança e não o remédio, como o da receita que vence (08/10). */
    const nome = await this.db.asUser(user.id, async (c) => (await c.query(
      `SELECT app_person_display_name($1) AS nome`, [input.personId])).rows[0]?.nome as string | null);
    const titulo = `Esquema de remédio${nome ? ` de ${nome}` : ''} para conferir`;
    await this.bus.publish('escalation.requested', {
      level: 'enfermagem',
      entity: 'prescription', entityId: id,
      reason: 'esquema_para_ativar',
      title: titulo,
      body: `${titulo}. Ficou como rascunho, com a receita, e só gera dose depois que a Enfermagem `
        + 'conferir e ativar, na Saúde.',
      priority: 'normal', groupKey: `ativar:${id}`,
    }, { actorId: user.id, houseId: input.houseId });
    return {
      id, status: 'rascunho',
      aviso: 'Ficou como rascunho e a Enfermagem foi avisada: ela confere a receita e ativa. Até lá não '
        + 'gera dose. A dose de hoje, dê conforme a receita e escreva na ATA.',
    };
  }

  /**
   * A assinatura é o que torna o esquema efetivo (§11.1) — e passa a ser de
   * quem responde pelo cuidado na casa, não só da Enfermagem (0930). O nome de
   * quem assinou fica na grade, ao lado de cada dose gerada.
   */
  async sign(user: AuthenticatedUser, prescriptionId: string) {
    if (user.role !== 'enfermagem') {
      throw new ForbiddenException(
        'Quem ativa o esquema é a Enfermagem. O rascunho fica na lista e ela confere a receita.');
    }
    const ok = await this.db.asUser(user.id, async (c) => {
      const { rowCount } = await c.query(
        `UPDATE prescription SET status='ativa', signed_by=$2, signed_at=now(), version=version+1
         WHERE id=$1 AND status='rascunho'`, [prescriptionId, user.id]);
      return (rowCount ?? 0) > 0;
    });
    if (!ok) throw new NotFoundException('Prescrição não encontrada ou já assinada.');

    await this.audit.log({
      action: 'prescription.sign', actorId: user.id,
      houseId: await this.casaDoEsquema(user, prescriptionId),
      entity: 'prescription', entityId: prescriptionId,
    });
    await this.bus.publish('prescription.signed', { prescriptionId }, { actorId: user.id });
    return { ok: true, status: 'ativa' };
  }

  /**
   * OS ESQUEMAS DA CASA — rascunho, ativo e suspenso.
   *
   * Não existia rota que LISTASSE prescrições, só a grade de doses. Duas
   * consequências, e as duas apareceram na casa:
   *
   *  * um rascunho salvo hoje e não assinado não era encontrável amanhã por
   *    tela nenhuma. Ficava gravado e invisível — que é o pior dos dois mundos;
   *  * e não havia de onde SUSPENDER: o médico suspendia o remédio, a grade
   *    continuava cobrando a dose todo dia, e a Enfermagem só tinha o caminho
   *    de marcar "não administrada" indefinidamente.
   *
   * A lista é da casa e o RLS filtra; o rascunho aparece primeiro, porque é o
   * que está esperando alguém.
   */
  async listPrescriptions(user: AuthenticatedUser, houseId: string) {
    const rows = await this.db.asUser(user.id, async (c) => {
      const { rows: r } = await c.query(
        // rls-join-ok: a policy de prescription já filtra por casa e pessoa.
        `SELECT p.id, p.medication, p.dose, p.route, p.kind, p.status, p.use_condition,
                p.prescriber, p.prescribed_on, p.starts_on, p.ends_on,
                p.suspended_reason, p.signed_at,
                p.nurse_only, p.nurse_only_reason,
                p.person_id, app_person_display_name(p.person_id) AS acolhido,
                app_user_display_name(p.signed_by) AS assinada_por,
                (SELECT array_agg(to_char(ms.time_of_day, 'HH24:MI') ORDER BY ms.time_of_day)
                   FROM medication_schedule ms WHERE ms.prescription_id = p.id) AS horarios
           FROM prescription p
          WHERE p.house_id = $1 AND p.status <> 'encerrada'
          ORDER BY (p.status = 'rascunho') DESC, p.status, p.medication`, [houseId]);
      return r;
    });
    const ROTULO: Record<string, string> = {
      rascunho: 'Rascunho — fora da grade', ativa: 'Na grade', suspensa: 'Suspenso',
    };
    return {
      esquemas: rows.map((r: any) => ({
        id: r.id, medicamento: r.medication, dose: r.dose, via: r.route, tipo: r.kind,
        status: r.status, rotulo: ROTULO[r.status] ?? r.status,
        acolhido: { id: r.person_id, nome: r.acolhido ?? '(fora do seu alcance)' },
        condicaoUso: r.use_condition, prescritor: r.prescriber,
        /* A data do papel do médico, ao lado da data em que a casa começa a dar:
           são duas coisas, e a diferença entre elas é informação (1460). */
        prescritaEm: r.prescribed_on ?? null,
        inicio: r.starts_on, fim: r.ends_on,
        horarios: r.horarios ?? [], assinadaPor: r.assinada_por, assinadaEm: r.signed_at,
        motivoDaSuspensao: r.suspended_reason,
        // A exceção (0930): por padrão o educador de plantão pode dar.
        soEnfermagem: r.nurse_only ?? false, motivoSoEnfermagem: r.nurse_only_reason,
      })),
      aviso: 'Rascunho NÃO está na grade: ele só começa a gerar dose quando a Enfermagem '
        + 'confere e assina. Suspender é o contrário — tira da grade a partir de hoje, e o '
        + 'que já foi confirmado continua registrado.',
    };
  }

  /** Quem está nominalmente autorizado a administrar nesta casa (§11.3). */
  async listAuthorizations(user: AuthenticatedUser, houseId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        // `::text` não é enfeite. O driver devolve `date` como Date do
        // JavaScript, e `String(new Date(...))` vira "Mon Sep 01 2026 00:00:00
        // GMT+0000" — que comparado com "2026-09-01" dá sempre falso. A
        // autorização vigente aparecia como VENCIDA na tela da coordenação.
        `SELECT a.id, a.user_id, a.valid_from::text AS valid_from,
                a.valid_to::text AS valid_to, a.note,
                app_user_display_name(a.user_id) AS quem,
                app_user_display_name(a.authorized_by) AS autorizado_por
           FROM medication_authorization a
          WHERE a.house_id = $1 ORDER BY a.valid_from DESC`, [houseId]);
      const hoje = hojeNaInstituicao();
      return rows.map((r: any) => ({
        id: r.id, userId: r.user_id, quem: r.quem,
        de: r.valid_from, ate: r.valid_to, nota: r.note, autorizadoPor: r.autorizado_por,
        // Autorização vencida NÃO some da lista: quem lê precisa saber que
        // existiu, e até quando. Some do alcance, não do papel.
        vigente: r.valid_from <= hoje && (r.valid_to == null || r.valid_to >= hoje),
      }));
    });
  }

  async suspend(user: AuthenticatedUser, prescriptionId: string, motivo: string) {
    if (!['enfermagem', 'gestor_geral'].includes(user.role)) {
      throw new ForbiddenException('Somente a Enfermagem suspende um esquema.');
    }
    if (!motivo?.trim()) throw new BadRequestException('Informe a orientação que motivou a suspensão.');
    // Antes: `rowCount` ignorado e sem pré-condição de estado. Suspender um id
    // inexistente, um rascunho ou uma prescrição de outra casa devolvia
    // {ok:true} e gravava auditoria de suspensão — a Enfermagem acreditava ter
    // suspendido o medicamento enquanto as doses continuavam sendo geradas.
    //
    // E a segunda metade do mesmo defeito: suspender mudava o status da
    // prescrição e DEIXAVA AS DOSES DE HOJE na grade. `app_generate_doses` só
    // gera para 'ativa', então amanhã ficava limpo — mas o remédio suspenso às
    // 10h continuava cobrando a dose das 16h de HOJE, com o botão "Confirmar"
    // ao lado. Alguém dava. É o pior lugar possível para um silêncio.
    //
    // As duas escritas vão na MESMA transação: ou o esquema sai da grade
    // inteiro, ou não sai.
    const suspensa = await this.db.asUser(user.id, async (c) => {
      const { rowCount } = await c.query(
        `UPDATE prescription SET status='suspensa', suspended_reason=$2, version=version+1,
                suspended_at = now(), suspended_by = app_current_user()
          WHERE id=$1 AND status='ativa'`,
        [prescriptionId, motivo]);
      if ((rowCount ?? 0) === 0) return { ok: false, doses: 0 };
      // `scheduled_at > now()`: só o que AINDA NÃO chegou a hora. A dose das
      // 08h que ninguém confirmou não vira "suspensa conforme orientação" —
      // ela não foi suspensa, ela ficou sem confirmação, e continua cobrando
      // essa resposta de alguém. Suspender não é caneta para apagar ontem.
      //
      // Nada é apagado: a linha fica, com estado próprio e a orientação
      // escrita. `administered_by` continua NULO porque ninguém administrou.
      const { rowCount: n } = await c.query(
        `UPDATE medication_administration
            SET state = 'suspenso_conforme_orientacao',
                note = coalesce(note || ' · ', '') || $2
          WHERE prescription_id = $1
            AND state = 'aguardando_confirmacao'
            AND scheduled_at > now()`,
        [prescriptionId, `Esquema suspenso: ${motivo.trim()}`]);
      return { ok: true, doses: n ?? 0 };
    });
    if (!suspensa.ok) {
      const atual = await this.db.asUser(user.id, async (c) => {
        const { rows: [r] } = await c.query(`SELECT status FROM prescription WHERE id=$1`, [prescriptionId]);
        return r?.status as string | undefined;
      });
      if (!atual) throw new NotFoundException('Prescrição não encontrada.');
      throw new BadRequestException(
        atual === 'suspensa' ? 'Este esquema já está suspenso.'
        : `Só se suspende um esquema ativo. Este está como "${atual}".`);
    }
    await this.audit.log({
      action: 'prescription.suspend', actorId: user.id,
      houseId: await this.casaDoEsquema(user, prescriptionId),
      entity: 'prescription', entityId: prescriptionId,
      detail: { motivo, dosesRetiradasDaGrade: suspensa.doses },
    });
    return {
      ok: true, status: 'suspensa', dosesRetiradasDaGrade: suspensa.doses,
      aviso: suspensa.doses > 0
        ? `${suspensa.doses === 1 ? '1 dose ainda por vir saiu' : `${suspensa.doses} doses ainda por vir saíram`} da grade de hoje, com a orientação `
          + 'escrita ao lado. O que já foi confirmado continua registrado.'
        : 'Não havia dose por vir hoje. O que já foi confirmado continua registrado.',
    };
  }

  // ---------- Grade do dia ----------

  async generateDoses(user: AuthenticatedUser, houseId: string, date: string) {
    const n = await this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(`SELECT * FROM app_generate_doses($1,$2)`, [houseId, date]);
      return Number(r.criadas);
    });
    await this.audit.log({
      action: 'medication.generate_doses', actorId: user.id, houseId, detail: { data: date, criadas: n },
    });
    return { criadas: n };
  }

  /**
   * Grade do dia da casa. Mostra TODAS as doses previstas, inclusive as já
   * confirmadas — a leitura completa é o que permite conferir o plantão.
   */
  async dayGrid(user: AuthenticatedUser, houseId: string, date: string, personId?: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT a.id, a.scheduled_at, a.state, a.note, a.administered_at, a.offline,
                a.person_id, coalesce(nullif(p.social_name,''), p.full_name) AS pessoa,
                -- O rosto ao lado da dose (fase 199): só se existe, a tela pede depois.
                p.photo_key IS NOT NULL AS tem_foto,
                pr.medication, pr.dose, pr.route, pr.kind, pr.use_condition,
                -- A EXCEÇÃO VIAJA COM A DOSE (0930).
                --
                -- Sem estas duas colunas a grade do dia não sabe que este
                -- frasco não é do educador, e a recusa só chega DEPOIS do
                -- clique: ele escolhe o estado, escreve a observação, aperta
                -- confirmar e só então lê "só a Enfermagem". Às 22h, com a
                -- criança esperando, isso é uma tela que mente por omissão.
                pr.nurse_only, pr.nurse_only_reason,
                -- O "QUANDO NECESSÁRIO" VIAJA COM A DOSE (1390).
                --
                -- Sem estas duas, a dose registrada de madrugada apareceria na
                -- grade sem dizer POR QUE foi preciso — e era exatamente o dado
                -- que não existia em lugar nenhum até esta fase. Ele é o que a
                -- Enfermagem lê às 9h para decidir se aquilo vira dose fixa.
                a.prn_reason, a.prn_outcome,
                app_user_display_name(a.administered_by) AS confirmado_por,
                -- Ao lado de uma dose, "Dipirona" sozinha se lê como o que
                -- dar. Aqui sai "Alergia a Dipirona" (§6.4, migração 0600).
                (SELECT string_agg(app_condition_label(h.kind, h.description), ' · ')
                   FROM health_condition h
                  WHERE h.person_id = a.person_id AND h.active AND h.kind='alergia') AS alergias
         FROM medication_administration a
         -- rls-join-ok: adm_select é app_person_in_scope(person_id), a MESMA
         -- política de person e prescription — quem lê a dose lê os dois.
         JOIN prescription pr ON pr.id = a.prescription_id
         JOIN person p ON p.id = a.person_id
         WHERE a.house_id = $1
           -- O DIA COMO FAIXA, e não como conversão da coluna.
           --
           -- Escrever '(scheduled_at AT TIME ZONE 'America/Sao_Paulo')::date = $2'
           -- é a forma natural de perguntar "o que é de hoje", e ela custou
           -- 8,4 SEGUNDOS com um ano de registros. O motivo não é o volume: sob
           -- RLS, o Postgres só empurra para o índice os predicados
           -- LEAKPROOF, e 'timezone()' e o cast para 'date' não são. O filtro
           -- do dia ficava, então, DEPOIS da política de segurança — e
           -- 'app_person_in_scope()' era chamada uma vez para cada uma das
           -- vinte mil doses do ano daquela casa, para devolver noventa.
           --
           -- Comparação de 'timestamptz' é leakproof. Convertendo o
           -- PARÂMETRO em vez da coluna, a faixa entra no índice, a política
           -- roda só nas linhas do dia, e a resposta cai para milissegundos.
           -- A fronteira é a mesma: meia-noite local, meia-noite local do dia
           -- seguinte.
           AND a.scheduled_at >= ($2::date::timestamp AT TIME ZONE 'America/Sao_Paulo')
           AND a.scheduled_at <  (($2::date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo')
           /*
            * A CRIANÇA INTERNADA SAI DA GRADE DA CASA.
            *
            * A dose dela não é dada aqui: quem administra no hospital é o
            * hospital, e isso é registrado no diário da internação, com a
            * marca de origem. Deixá-la na grade produziria, todo dia, quatro
            * doses "aguardando confirmação" que ninguém pode confirmar — e
            * uma tela cheia de pendência impossível é uma tela que a equipe
            * aprende a não olhar.
            *
            * A dose continua existindo no banco. Ela não foi apagada nem
            * marcada como não administrada: o sistema não conclui que ela não
            * aconteceu, porque não sabe.
            */
           /*
            * E quem está com a família (1010).
            *
            * Aqui a razão é DIFERENTE da internação: no hospital outro
            * profissional dá a dose; com a mãe, ninguém da casa dá — e é
            * justamente por isso que a casa manda o remédio junto, com as doses
            * do período listadas para a técnica conferir na saída.
            *
            * AS DUAS RAZÕES CONTINUAM ESCRITAS, MAS A PERGUNTA É UMA SÓ (fase
            * 152). Eram dois predicados aqui, e a separação servia ao comentário,
            * não ao filtro: os dois tiravam a criança da grade do mesmo jeito. O
            * risco era o da 141 — acampamento, escola em turno integral, a
            * próxima ausência que alguém escrever no lugar único não chegaria à
            * grade do remédio, e a dose de quem não está na casa voltaria a
            * aparecer como "aguardando confirmação".
            */
           AND NOT app_ausente_da_casa(a.person_id, $2::date)
           AND ($3::uuid IS NULL OR a.person_id = $3)
         ORDER BY a.scheduled_at, pessoa`, [houseId, date, personId ?? null]);
      return rows.map(mapDose);
    });
  }

  /** Pergunta antes de mostrar o botão: este usuário pode confirmar aqui e agora? */
  async canAdminister(user: AuthenticatedUser, houseId: string, periodo: 'diurno' | 'noturno') {
    return this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(`SELECT * FROM app_can_administer($1,$2)`, [houseId, periodo]);
      return { pode: r.pode as boolean, motivo: r.motivo as string | null };
    });
  }

  /**
   * Confirmação de uma dose — o ato mais sensível do sistema (§11.2).
   * Uma dose, uma confirmação, em conta individual. Ninguém confirma por outro,
   * e não existe caminho que marque várias de uma vez.
   */
  async confirmDose(user: AuthenticatedUser, administrationId: string, input: {
    estado: string; nota?: string; happenedAt?: string; offline?: boolean;
    device?: string; institutionalDevice?: boolean; clientOpId?: string;
  }) {
    if (!ESTADO_DOSE[input.estado] || input.estado === 'aguardando_confirmacao') {
      throw new BadRequestException('Estado inválido para confirmação.');
    }
    if (EXIGEM_NOTA.has(input.estado) && !input.nota?.trim()) {
      throw new BadRequestException(
        `"${ESTADO_DOSE[input.estado]}" exige observação: descreva o fato de forma objetiva.`);
    }

    let r: { out_id: string; out_state: string };
    try {
      r = await this.db.asUser(user.id, async (c) => {
        const { rows: [row] } = await c.query(
          `SELECT * FROM app_confirm_dose($1,$2,$3,$4::timestamptz,$5,$6,$7,$8)`,
          [administrationId, input.estado, input.nota ?? null, input.happenedAt ?? null,
           input.offline ?? false, input.device ?? null,
           input.institutionalDevice ?? false, input.clientOpId ?? null]);
        return row;
      });
    } catch (e: any) {
      const msg = e?.message ?? '';
      if (msg.includes('dose_inexistente')) throw new NotFoundException('Dose não encontrada.');
      if (msg.includes('dose_ja_confirmada')) {
        throw new ConflictException('Esta dose já foi confirmada por outro profissional.');
      }
      if (msg.includes('dose_sem_sinal')) {
        // A regra mudou em 08/09/2026 (migração 0930): o sistema roda no
        // celular de cada um, e não existe mais "o aparelho da casa" para ser
        // a trava contra a mesma dose confirmada em dois lugares. A recusa
        // chega agora, com o caminho, em vez de a dose voltar rejeitada horas
        // depois — quando ninguém lembra mais do frasco.
        throw new ForbiddenException(
          'Sem internet não dá para confirmar remédio: a mesma dose poderia ser confirmada em dois '
          + 'aparelhos. Dê o medicamento e confirme assim que o sinal voltar. O resto do turno '
          + 'continua funcionando sem sinal.');
      }
      if (msg.includes('aparelho_nao_institucional')) {
        // Recusa da regra antiga (§11.7), mantida para o caso de um banco que
        // ainda não recebeu a 0930.
        throw new ForbiddenException(
          'Offline, somente o aparelho institucional designado confirma medicamento.');
      }
      if (msg.startsWith('protocolo:')) throw new ForbiddenException(msg.replace('protocolo: ', ''));
      throw e;
    }

    await this.audit.log({
      action: 'medication.confirm', actorId: user.id,
      houseId: await this.casaDaDose(user, administrationId),
      entity: 'medication_administration', entityId: administrationId,
      detail: { estado: input.estado, offline: input.offline ?? false },
    });
    if (input.estado !== 'administrado_no_horario') {
      await this.bus.publish('medication.exception',
        { administrationId, estado: input.estado }, { actorId: user.id });
    }
    return { ok: true, estado: input.estado, rotulo: ESTADO_DOSE[input.estado] };
  }

  /**
   * O QUE ESTÁ DISPONÍVEL "QUANDO NECESSÁRIO" (1390).
   *
   * Rota própria, e não um campo da grade: a grade do dia é a lista de DOSES, e
   * uma prescrição "quando necessário" não tem dose até alguém precisar dela.
   * Misturar as duas faria a contagem de pendências da casa incluir remédio que
   * ninguém deve dar — e tela cheia de pendência impossível é tela que a equipe
   * aprende a não olhar.
   *
   * Por que ela existe: **quem dá a dose das 2h é o educador, e o educador não
   * alcança a tela de Saúde** (§7). Sem esta lista no Dia, o registro que a fase
   * 1390 criou teria porta só para quem não está lá na hora.
   */
  async quandoNecessarioDisponivel(user: AuthenticatedUser, houseId: string, personId?: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT pr.id, pr.person_id, pr.medication, pr.dose, pr.route, pr.use_condition,
                pr.nurse_only, pr.nurse_only_reason,
                coalesce(nullif(p.social_name,''), p.full_name) AS pessoa,
                -- Quantas vezes JÁ foi preciso hoje. É o número que faz alguém
                -- parar e pensar antes da terceira dose da mesma noite.
                (SELECT count(*)::int FROM medication_administration a
                  WHERE a.prescription_id = pr.id
                    AND a.prn_reason IS NOT NULL
                    AND (a.administered_at AT TIME ZONE app_fuso())::date = app_hoje()) AS hoje
           FROM prescription pr
           -- rls-join-ok: adm_select e a política de person são a mesma
           -- (app_person_in_scope) — quem lê a prescrição lê a pessoa.
           JOIN person p ON p.id = pr.person_id
          WHERE pr.house_id = $1
            AND pr.kind = 'quando_necessario'
            AND pr.status = 'ativa'
            AND pr.signed_by IS NOT NULL
            AND ($2::uuid IS NULL OR pr.person_id = $2)
            -- Quem está no hospital ou em casa com a família não recebe dose da
            -- casa, pela mesma razão da grade do dia (0890 e 1010). A pergunta é
            -- a do LUGAR ÚNICO desde a fase 152: regra nova de ausência escrita
            -- em app_ausente_da_casa chega aqui sem ninguém lembrar (lição da 141).
            AND NOT app_ausente_da_casa(pr.person_id, app_hoje())
          ORDER BY pessoa, pr.medication`, [houseId, personId ?? null]);
      const disponiveis = rows.map((r) => ({
        prescricaoId: r.id,
        acolhido: { id: r.person_id, nome: r.pessoa },
        medicamento: r.medication, dose: r.dose, via: r.route,
        /* A condição diz QUANDO se pode dar. Ela vem junto do botão de propósito:
           quem decide às 2h precisa dela na frente, e não noutra tela. */
        condicao: r.use_condition,
        soEnfermagem: r.nurse_only ?? false,
        motivoSoEnfermagem: r.nurse_only_reason ?? null,
        vezesHoje: r.hoje as number,
      }));

      /*
       * O QUE JÁ FOI DADO HOJE, e por que vem na mesma resposta.
       *
       * Sem isto a dose registrada às 2h desaparece da tela no instante em que é
       * salva — quem deu não vê que ficou, e o desfecho não tem por onde ser
       * escrito, porque escrever o desfecho exige o ID da dose. A grade de Saúde
       * tem esse dado desde a 1390, mas o educador não alcança a tela de Saúde
       * (§7), e é ele quem dá a dose da madrugada.
       *
       * O horário é o da instituição, não o do navegador: a linha nasceu no fuso
       * do banco e é assim que a Enfermagem a lê na manhã seguinte.
       */
      const { rows: dadas } = await c.query(
        `SELECT a.id, a.prescription_id, a.prn_reason, a.prn_outcome,
                to_char(a.administered_at AT TIME ZONE app_fuso(), 'HH24:MI') AS hora,
                pr.medication, pr.dose,
                coalesce(nullif(p.social_name,''), p.full_name) AS pessoa,
                /*
                 * O NOME DE QUEM DEU VEM POR FUNÇÃO, e não por JOIN (fase 152).
                 *
                 * Era LEFT JOIN app_user, e app_user tem RLS por linha:
                 * educador, líder e Enfermagem só leem a PRÓPRIA. A dose que a
                 * educadora da noite deu às 2h chegava à Enfermagem, de manhã,
                 * sem nome — e a tela, que escreve "por Fulana" só quando o nome
                 * vem, apagava a frase em silêncio. O mock.ts preenchia sempre,
                 * então o protótipo mostrava o que o produto escondia.
                 *
                 * app_user_display_name é a resposta que a casa já usa para
                 * isto (relatórios, entregas): devolve o NOME e nada mais, e é
                 * por isso que pode atravessar o recorte sem abrir o cadastro.
                 */
                app_user_display_name(a.administered_by) AS quem
           FROM medication_administration a
           -- rls-join-ok (prescription, person): adm_select, a prescrição e a pessoa
           -- seguem a mesma política de casa (app_person_in_scope).
           JOIN prescription pr ON pr.id = a.prescription_id
           JOIN person p ON p.id = a.person_id
          WHERE a.house_id = $1
            AND a.prn_reason IS NOT NULL
            AND ($2::uuid IS NULL OR a.person_id = $2)
            AND (a.administered_at AT TIME ZONE app_fuso())::date = app_hoje()
          ORDER BY a.administered_at DESC`, [houseId, personId ?? null]);

      return {
        disponiveis,
        dadasHoje: dadas.map((r) => ({
          doseId: r.id,
          prescricaoId: r.prescription_id,
          acolhido: r.pessoa,
          medicamento: r.medication, dose: r.dose,
          hora: r.hora,
          motivo: r.prn_reason,
          desfecho: r.prn_outcome as string | null,
          quemDeu: r.quem ?? null,
        })),
      };
    });
  }

  /**
   * A DOSE "QUANDO NECESSÁRIO", REGISTRADA (1390).
   *
   * Ela não nasce da geração do dia — uma prescrição "quando necessário" não tem
   * horário, então `app_generate_doses` não a alcança, e a única porta que
   * existia (`confirmDose`) confirma uma dose QUE JÁ EXISTE. O resultado é que o
   * remédio "se necessário" — o que o educador dá às 2h quando a criança acorda
   * com febre — era dado e não ficava em lugar nenhum.
   *
   * As guardas são as da confirmação, e moram no banco: casa no alcance,
   * protocolo do período, e a exceção `nurse_only` por medicamento (0930). Este
   * método não as repete; ele traduz a recusa para português.
   */
  async registrarQuandoNecessario(user: AuthenticatedUser, prescricaoId: string, input: {
    motivo?: string; quando?: string; nota?: string;
  }) {
    let id: string;
    try {
      id = await this.db.asUser(user.id, async (c) => {
        const { rows: [row] } = await c.query(
          `SELECT * FROM app_registrar_quando_necessario($1,$2,$3::timestamptz,$4)`,
          [prescricaoId, input.motivo ?? '', input.quando ?? null, input.nota ?? null]);
        return row.out_id as string;
      });
    } catch (e: any) {
      const msg = e?.message ?? '';
      if (msg.includes('prescricao_inexistente') || msg.includes('casa_fora_de_escopo')) {
        throw new NotFoundException('Prescrição não encontrada.');
      }
      if (msg.includes('nao_e_quando_necessario')) {
        throw new BadRequestException(
          'Esta prescrição tem horário marcado. A dose dela é confirmada na grade do dia, e não '
          + 'registrada como "quando necessário".');
      }
      if (msg.includes('prescricao_sem_orientacao_valida')) {
        throw new BadRequestException(
          'Esta prescrição não está ativa e assinada. Dar remédio "se necessário" depende de uma '
          + 'orientação válida. Se ela foi suspensa, fale com a Enfermagem antes.');
      }
      if (msg.includes('motivo_insuficiente')) {
        throw new BadRequestException(
          'Escreva por que o remédio foi preciso agora (mínimo 10 caracteres). A condição da '
          + 'prescrição diz quando se PODE dar; isto diz o que aconteceu, e é o que a Enfermagem '
          + 'lê para decidir se este remédio deve virar dose fixa.');
      }
      if (msg.includes('quando_no_futuro')) {
        throw new BadRequestException('A hora informada está no futuro. Dose que será dada não é dose dada.');
      }
      if (msg.startsWith('protocolo:')) throw new ForbiddenException(msg.replace('protocolo: ', ''));
      throw e;
    }

    await this.audit.log({
      action: 'medication.prn_registered', actorId: user.id,
      houseId: await this.casaDoEsquema(user, prescricaoId),
      entity: 'medication_administration', entityId: id,
      // Metadado, nunca o motivo: o conteúdo não vai para o log (§20).
      detail: { prescricaoId },
    });
    return {
      id,
      aviso: 'Registrado com o seu nome e o horário. O que aconteceu depois pode ser escrito '
        + 'quando se souber. Não há prazo, e ninguém vai cobrar.',
    };
  }

  /**
   * O DESFECHO, escrito depois (1390) — e uma vez.
   *
   * *"O que aconteceu depois"* não se sabe na hora de dar o remédio. Nasce nulo
   * e se escreve quando se souber, **sem prazo e sem pendência**, aplicando a
   * correção que a Fundação fez em 16/09 sobre o relato da convivência.
   */
  async desfechoQuandoNecessario(user: AuthenticatedUser, administrationId: string,
                                 desfecho?: string) {
    try {
      await this.db.asUser(user.id, async (c) => {
        await c.query(`SELECT * FROM app_desfecho_quando_necessario($1,$2)`,
          [administrationId, desfecho ?? '']);
      });
    } catch (e: any) {
      const msg = e?.message ?? '';
      if (msg.includes('dose_inexistente')) throw new NotFoundException('Dose não encontrada.');
      if (msg.includes('nao_e_quando_necessario')) {
        throw new BadRequestException(
          'Esta dose não é "quando necessário". O desfecho é o que se observou depois de dar um '
          + 'remédio que dependia da condição do momento.');
      }
      if (msg.includes('desfecho_ja_registrado')) {
        throw new ConflictException(
          'O desfecho desta dose já foi registrado, e não se reescreve. Se houve outra observação '
          + 'depois, ela precisa de lugar próprio. Fale com a coordenação.');
      }
      if (msg.includes('desfecho_insuficiente')) {
        throw new BadRequestException(
          'Escreva o que aconteceu depois (mínimo 10 caracteres). "Melhorou" sozinho não diz à '
          + 'Enfermagem em quanto tempo, nem se voltou.');
      }
      throw e;
    }
    await this.audit.log({
      action: 'medication.prn_outcome', actorId: user.id,
      houseId: await this.casaDaDose(user, administrationId),
      entity: 'medication_administration', entityId: administrationId, detail: {},
    });
    return { ok: true, aviso: 'Desfecho registrado com o seu nome.' };
  }

  /**
   * Doses vencidas: continuam "aguardando confirmação" e são ESCALONADAS.
   * O sistema nunca escreve "não administrado" por conta própria (§11.3) — a
   * diferença entre "não temos registro" e "não foi dado" é a diferença entre
   * apurar e acusar.
   */
  async escalateOverdue(user: AuthenticatedUser, houseId: string, minutos = 30) {
    const pendentes = await this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT a.id, a.scheduled_at, pr.medication,
                coalesce(nullif(p.social_name,''), p.full_name) AS pessoa
         FROM medication_administration a
         -- rls-join-ok (prescription, person): mesma política (app_person_in_scope)
         -- nas três tabelas.
         JOIN prescription pr ON pr.id = a.prescription_id
         JOIN person p ON p.id = a.person_id
         WHERE a.house_id = $1 AND a.state = 'aguardando_confirmacao'
           AND a.scheduled_at < now() - ($2 || ' minutes')::interval
           /* Quem está internado ou com a família não recebe a dose da casa, e
              a grade a esconde (1010). Avisar dela é pedir o impossível: a
              simulação da fase 173 viu três doses de um fim de semana com a
              avó avisadas todo dia, por setenta dias. */
           AND NOT app_ausente_da_casa(a.person_id, (a.scheduled_at AT TIME ZONE app_fuso())::date)
           /* Cada dose é avisada UMA vez (decisão de 28/09). Ela continua
              aguardando confirmação na grade e na passagem; o que não se repete
              é o aviso. Antes, a chave por dia fazia a mesma dose avisar todo dia,
              para sempre: 319 doses esquecidas viraram 32 mil avisos em noventa
              dias, e o texto dizia quantas venceram contando as de novembro. */
           AND NOT EXISTS (SELECT 1 FROM escalation e
                            WHERE e.entity = 'medication_dose' AND e.entity_id = a.id)`, [houseId, minutos]);
      return rows;
    });

    // O escalonamento é por DOSE, não por casa. Antes o `entityId` era a casa,
    // e como a chave de idempotência de `escalation` é (entity, entity_id,
    // level), o primeiro atraso da Casa 03 gastava a chave: nenhuma outra dose,
    // em nenhum outro dia, gerava aviso — para sempre, e em silêncio.
    //
    // O agrupamento na caixa de entrada continua sendo feito por `groupKey`,
    // que existe exatamente para não inundar o educador (§19).
    for (const dose of pendentes) {
      for (const level of ['enfermagem', 'tecnica_coordenacao']) {
        await this.bus.publish('escalation.requested', {
          level, entity: 'medication_dose', entityId: dose.id,
          reason: `dose sem confirmação há mais de ${minutos} min`,
          title: 'Dose de medicamento sem confirmação',
          body: `${pendentes.length === 1 ? '1 dose venceu' : `${pendentes.length} doses venceram`} sem registro nesta casa. `
            + 'Elas continuam aguardando confirmação: confira com quem estava no plantão antes de dar como não administrada.',
          priority: 'critica', groupKey: `dose-overdue:${houseId}:${level}`,
        }, { actorId: user.id, houseId });
      }
    }
    return {
      pendentes: pendentes.length,
      doses: pendentes.map((d) => ({
        id: d.id, acolhido: d.pessoa, medicamento: d.medication, previsto: d.scheduled_at,
      })),
      aviso: 'Permanecem como “aguardando confirmação”. O sistema não conclui que a dose não foi administrada.',
    };
  }

  // ---------- Estoque: só quantidade e validade (§11.6) ----------

  /**
   * O MOVIMENTO DO ARMÁRIO — o que entrou, o que saiu, e por quê.
   *
   * A tabela existia desde a migração 0200, três lugares escreviam nela e
   * **nenhum lia**: a varredura da fase 106 (§9, item 2) encontrou a caixa
   * fechada. A fase 85 tinha existido justamente para gravar o `consumo` que
   * faltava — o comentário da 1040 descreve o sintoma com todas as letras,
   * *"quem abrisse o movimento para entender uma diferença veria as caixas
   * chegando e nenhuma saindo"* — e o lugar de abrir nunca foi construído.
   *
   * `GET /medications/stock` devolve o SALDO. Isto devolve a HISTÓRIA, que é a
   * pergunta de quem conferiu a gaveta e achou dois a menos.
   *
   * **Não conta por pessoa, e não vai contar.** Cada linha tem o nome de quem
   * a fez, porque toda ação tem autor (regra 6); somar movimento por educador
   * é medir gente, como o painel do plantão já proíbe (§7). A lista é
   * cronológica, e é só isso.
   *
   * Sem `SECURITY DEFINER`: a policy `mov_select` já exige que o estoque seja
   * visível, e o estoque é filtrado por casa. O RLS faz o recorte, e não o
   * serviço lembrando de filtrar.
   */
  async movimentoDoArmario(user: AuthenticatedUser, stockId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows: [estoque] } = await c.query(
        `SELECT s.id, s.medication, s.unit, s.quantity
           FROM medication_stock s WHERE s.id = $1`, [stockId]);
      /* Fora de alcance responde 404 idêntico a inexistente (§4.5). */
      if (!estoque) {
        throw new NotFoundException('Este item do armário não foi encontrado, ou está fora do seu alcance.');
      }
      const { rows } = await c.query(
        `SELECT m.id, m.kind, m.quantity, m.reason, m.at, m.lot, m.lot_expires_on::text AS lot_exp, m.origin,
                app_user_display_name(m.by_user) AS por
           FROM medication_stock_movement m
          WHERE m.stock_id = $1
          ORDER BY m.at DESC, m.id DESC
          LIMIT 200`, [stockId]);
      return {
        medicamento: estoque.medication,
        unidade: estoque.unit,
        quantidadeAgora: Number(estoque.quantity),
        /* Corta em 200 e AVISA que cortou, como a linha do tempo corrida
           (§8.13): lista que some sem dizer vira conta que não fecha. */
        cortado: rows.length === 200,
        linhas: rows.map((m) => ({
          id: m.id, tipo: m.kind, quantidade: Number(m.quantity),
          motivo: m.reason, quando: m.at, por: m.por,
          lote: m.lot, validadeDoLote: m.lot_exp,
          origem: m.origin ? ORIGENS_DO_REMEDIO[m.origin] ?? m.origin : null,
        })),
      };
    });
  }

  async stock(user: AuthenticatedUser, houseId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT s.id, s.medication, s.quantity, s.unit, s.expires_on, s.low_flag, s.updated_at, s.person_id,
                -- Sem LEFT JOIN person: um estoque NOMINAL de quem já saiu
                -- aparecia com acolhido nulo, indistinguível de estoque de uso
                -- comum da casa. Medicamento de alguém não pode virar "de todos".
                app_person_display_name(s.person_id) AS pessoa
         FROM medication_stock s
         WHERE s.house_id = $1 ORDER BY s.expires_on NULLS LAST, s.medication`, [houseId]);
      const hoje = new Date(`${hojeNaInstituicao()}T12:00:00Z`);
      return rows.map((r) => {
        const dias = r.expires_on
          ? Math.ceil((new Date(r.expires_on).getTime() - hoje.getTime()) / 86_400_000) : null;
        return {
          id: r.id, medicamento: r.medication, quantidade: Number(r.quantity), unidade: r.unit,
          // `individual` vem do dado, não do nome: um estoque nominal continua
          // nominal mesmo quando o nome não pode ser exibido a quem consulta.
          individual: r.person_id != null,
          acolhido: r.person_id ? (r.pessoa ?? '(fora do seu alcance)') : null,
          validade: r.expires_on, diasParaVencer: dias,
          // Validade próxima é alerta (§11.6). Estoque baixo é sinalizado por
          // pessoa, não calculado: só a equipe sabe o que é pouco para cada caso.
          validadeProxima: dias !== null && dias <= 30,
          estoqueBaixo: r.low_flag,
          /* SALDO NEGATIVO (fase 161, decisão de 26/09): a dose nunca é
             bloqueada, e o número conta a verdade. Negativo quer dizer que saiu
             mais do que o registrado — a caixa que chegou e ninguém lançou. */
          saldoNegativo: Number(r.quantity) < 0,
          aviso: Number(r.quantity) < 0
            ? 'Saiu mais do que havia registrado — conferir o armário e fazer a contagem.' : null,
          atualizadoEm: r.updated_at,
        };
      });
    });
  }

  /**
   * Estoque: DUAS ações, e a pessoa diz qual (§8.4, decidido em 31/08).
   *
   * Havia uma só, e ela mentia. `SET quantity = EXCLUDED.quantity` substituía
   * a quantidade, mas o movimento era gravado como `'entrada'`: chegaram 10
   * frascos sobre os 30 do armário e o armário passava a ter 10, com o
   * histórico afirmando que uma entrada de 10 tinha acontecido. O número
   * errado e a explicação errada, na mesma linha.
   *
   * Agora quem mexe escolhe o que está fazendo, porque são duas rotinas
   * diferentes da casa:
   *
   * - `entrada`   — chegou remédio. SOMA à quantidade que estava lá, grava
   *                 movimento `'entrada'` com o que chegou. Motivo opcional:
   *                 a nota de compra ou a doação explicam sozinhas.
   * - `contagem`  — conferiram o armário. SUBSTITUI pela quantidade contada,
   *                 grava movimento `'ajuste'` com a DIFERENÇA assinada
   *                 (negativa quando falta), e o motivo é OBRIGATÓRIO: some
   *                 remédio do armário, e sumiço sem explicação escrita é
   *                 exatamente o que não pode virar rotina.
   *
   * O sistema não decide qual é qual pelo tamanho do número. Uma contagem que
   * dá mais do que o registrado é possível (frasco que estava em outra
   * gaveta), e uma entrada não deixa de ser entrada por ser pequena.
   */
  async upsertStock(user: AuthenticatedUser, input: {
    tipo?: 'entrada' | 'contagem';
    houseId: string; medicamento: string; quantidade: number; unidade?: string;
    validade?: string; personId?: string; motivo?: string;
    lote?: string; origem?: string;
  }) {
    /* alcance:saude — quem movimenta o armário. Conferido contra `alcance.ts`. */
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(user.role)) {
      throw new ForbiddenException('Sem permissão para movimentar estoque.');
    }
    const tipo = input.tipo;
    if (tipo !== 'entrada' && tipo !== 'contagem') {
      // Sem palpite: o padrão silencioso é o que produziu o defeito.
      throw new BadRequestException(
        'Informe tipo: "entrada" (chegou remédio, soma) ou "contagem" (conferência do armário, substitui).');
    }
    const quantidade = Number(input.quantidade);
    if (!Number.isFinite(quantidade) || quantidade < 0) {
      throw new BadRequestException('Quantidade inválida.');
    }
    if (tipo === 'entrada' && quantidade === 0) {
      throw new BadRequestException('Entrada de zero não é entrada.');
    }
    const motivo = (input.motivo ?? '').trim();
    /* O lote e a origem (fase 161): só na entrada, e só se quem lança sabe. */
    const origem = tipo === 'entrada' && input.origem ? String(input.origem) : null;
    if (origem && !ORIGENS_DO_REMEDIO[origem]) {
      throw new BadRequestException(
        `De onde veio o remédio: ${Object.values(ORIGENS_DO_REMEDIO).join(', ')}.`);
    }
    const lote = tipo === 'entrada' ? (String(input.lote ?? '').trim() || null) : null;
    if (tipo === 'contagem' && motivo.length < 3) {
      throw new BadRequestException('A contagem exige motivo: o que foi conferido, e por quê.');
    }

    const r = await this.db.asUser(user.id, async (c) => {
      const { rows: [antes] } = await c.query(
        `SELECT id, quantity FROM medication_stock
          WHERE house_id=$1 AND medication=$2 AND person_id IS NOT DISTINCT FROM $3::uuid`,
        [input.houseId, input.medicamento, input.personId ?? null]);
      const anterior = antes ? Number(antes.quantity) : 0;

      const { rows: [s] } = await c.query(
        `INSERT INTO medication_stock (house_id, medication, quantity, unit, expires_on, person_id)
         VALUES ($1,$2,$3,coalesce($4,'unidade'),$5::date,$6)
         ON CONFLICT (house_id, medication, person_id) DO UPDATE
           SET quantity = CASE WHEN $7 = 'entrada'
                               THEN medication_stock.quantity + EXCLUDED.quantity
                               ELSE EXCLUDED.quantity END,
               -- Validade: na ENTRADA vale sempre a MAIS PRÓXIMA entre o que
               -- estava e o que chegou, porque é ela que manda descartar. Um
               -- lote novo e longo não pode apagar o lote velho que ainda está
               -- na gaveta. Na CONTAGEM, quem conferiu olhou a caixa: o que
               -- ela informar substitui; se não informar nada, fica o que havia.
               expires_on = CASE
                 WHEN EXCLUDED.expires_on IS NULL THEN medication_stock.expires_on
                 WHEN $7 = 'entrada' THEN least(
                   coalesce(medication_stock.expires_on, EXCLUDED.expires_on), EXCLUDED.expires_on)
                 ELSE EXCLUDED.expires_on END,
               updated_at = now()
         RETURNING id, quantity`,
        [input.houseId, input.medicamento, quantidade, input.unidade ?? null,
         input.validade ?? null, input.personId ?? null, tipo]);

      const depois = Number(s.quantity);
      // O movimento conta o que ACONTECEU: o que chegou, ou a diferença que a
      // conferência encontrou. Nunca o total do armário.
      const delta = tipo === 'entrada' ? quantidade : depois - anterior;
      await c.query(
        `INSERT INTO medication_stock_movement (stock_id, kind, quantity, reason, by_user,
                                                lot, lot_expires_on, origin)
         VALUES ($1,$2,$3,$4,$5,$6,$7::date,$8)`,
        [s.id, tipo === 'entrada' ? 'entrada' : 'ajuste', delta, motivo || null, user.id,
         lote, tipo === 'entrada' ? (input.validade ?? null) : null, origem]);
      return { id: s.id as string, anterior, depois, delta };
    });

    await this.audit.log({
      action: tipo === 'entrada' ? 'stock.entrada' : 'stock.contagem',
      actorId: user.id, houseId: input.houseId,
      entity: 'medication_stock', entityId: r.id,
      // Metadado, não conteúdo: medicamento, números e autor. Sem acolhido.
      detail: { medicamento: input.medicamento, anterior: r.anterior, depois: r.depois, delta: r.delta },
    });
    return { id: r.id, ok: true, tipo, anterior: r.anterior, quantidade: r.depois, diferenca: r.delta };
  }

  /** Estoque baixo é sinalizado MANUALMENTE (§11.6) — o sistema não adivinha. */
  async flagLow(user: AuthenticatedUser, stockId: string, baixo: boolean) {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador'].includes(user.role)) {
      throw new ForbiddenException('Somente Enfermagem ou equipe técnica sinalizam estoque baixo.');
    }
    /*
     * QUANTAS LINHAS MUDARAM (fase 155). A resposta era `ok: true` sempre: para
     * um item que não existe, e para o item de OUTRA casa — o RLS filtra o
     * `UPDATE` calado, zero linhas mudam, e a Enfermagem lia "sinalizado" sobre
     * uma sinalização que não aconteceu. É esta marca que põe o remédio na
     * lista de compra.
     */
    const mudou = await this.db.asUser(user.id, async (c) => {
      const { rowCount } = await c.query(
        `UPDATE medication_stock SET low_flag=$2, low_flagged_by=$3, updated_at=now() WHERE id=$1`,
        [stockId, baixo, user.id]);
      return rowCount ?? 0;
    });
    if (!mudou) {
      throw new NotFoundException('Item do estoque não encontrado, ou fora do seu alcance.');
    }
    return { ok: true, estoqueBaixo: baixo };
  }

  // ---------- Protocolo (pendência institucional 33.4.1) ----------

  async getProtocol(user: AuthenticatedUser, houseId: string) {
    const rows = await this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT period, allows_nursing, allows_authorized_educator, note, decided_at
         FROM medication_protocol WHERE house_id = $1 ORDER BY period`, [houseId]);
      return rows;
    });
    return {
      periodos: rows.map((r) => ({
        periodo: r.period, enfermagem: r.allows_nursing,
        educadorAutorizado: r.allows_authorized_educator, nota: r.note, definidoEm: r.decided_at,
      })),
      // A pendência 33.4.1 foi RESPONDIDA pela Fundação em 08/09/2026, e o que
      // esta lista mostra passou a ser história: o que a casa decidiu enquanto
      // ninguém sabia o horário da Enfermagem. Ela não decide mais nada.
      historico: true,
      respostaDaFundacao:
        'A Enfermagem atende das 9h às 17h; fora disso, quem administra é o educador de plantão, '
        + 'conforme a bula do acolhido. O que existe agora é a exceção por MEDICAMENTO — o que só '
        + 'a Enfermagem dá —, marcada no próprio esquema, com motivo escrito.',
    };
  }

  /**
   * MARCAR UM MEDICAMENTO COMO EXCLUSIVO DA ENFERMAGEM (§11.3, migração 0930).
   *
   * Substitui a decisão por PERÍODO, que deixou de fazer sentido quando se
   * soube que a Enfermagem trabalha das 9h às 17h: a dose das 22h é do
   * educador de plantão por definição, e não por autorização. O que sobra —
   * e é real — é o medicamento que exige a Enfermagem: injetável, controlado,
   * de manejo difícil.
   *
   * O motivo é obrigatório e vai para o histórico junto do antes-e-depois: a
   * educadora que for barrada às 22h lê POR QUE aquele frasco não é com ela.
   */
  async setNurseOnly(user: AuthenticatedUser, prescriptionId: string, input: {
    soEnfermagem: boolean; motivo?: string;
  }) {
    const motivo = (input.motivo ?? '').trim();
    let mudou = false;
    try {
      mudou = await this.db.asUser(user.id, async (c) => {
        const { rows: [r] } = await c.query(
          `SELECT app_definir_so_enfermagem($1,$2,$3) AS mudou`,
          [prescriptionId, input.soEnfermagem, motivo]);
        return !!r?.mudou;
      });
    } catch (e: any) {
      const m = String(e?.message ?? '');
      if (m.includes('prescricao_inexistente')) throw new NotFoundException('Esquema não encontrado.');
      if (m.includes('casa_fora_de_escopo')) {
        throw new ForbiddenException('Este esquema é de uma casa fora do seu alcance.');
      }
      if (m.startsWith('so_enfermagem:')) {
        const frase = m.replace('so_enfermagem: ', '');
        throw m.includes('escreva por que')
          ? new BadRequestException(frase)
          : new ForbiddenException(frase);
      }
      throw e;
    }
    if (!mudou) {
      return { ok: true, mudou: false,
        aviso: 'Este esquema já estava assim. Nada foi registrado — marcar duas vezes o mesmo '
          + 'estado não é decisão.' };
    }
    await this.audit.log({
      action: 'medication.nurse_only', actorId: user.id,
      houseId: await this.casaDoEsquema(user, prescriptionId),
      entity: 'prescription', entityId: prescriptionId,
      detail: { soEnfermagem: input.soEnfermagem },
    });
    return { ok: true, mudou: true,
      aviso: input.soEnfermagem
        ? 'Marcado: só a Enfermagem administra este medicamento. O educador que tentar confirmar '
          + 'lê o motivo que você escreveu.'
        : 'Desmarcado: o educador de plantão volta a poder dar este medicamento. O que valia antes '
          + 'continua registrado.' };
  }

  /** O histórico das exceções deste esquema — quem marcou, quando e por quê. */
  async nurseOnlyHistory(user: AuthenticatedUser, prescriptionId: string) {
    const rows = await this.db.asUser(user.id, async (c) => {
      const { rows: r } = await c.query(
        `SELECT id, was_nurse_only, is_nurse_only, reason, changed_at,
                app_user_display_name(changed_by) AS por
           FROM prescription_restriction_change
          WHERE prescription_id = $1 ORDER BY changed_at DESC LIMIT 50`, [prescriptionId]);
      return r;
    });
    return rows.map((r: any) => ({
      id: r.id, antes: r.was_nurse_only, depois: r.is_nurse_only,
      motivo: r.reason, por: r.por, quando: r.changed_at,
    }));
  }

  /**
   * Cada decisão sobre quem pode administrar, com o que valia antes.
   *
   * Lê quem alcança a casa, e não só quem decide: a educadora que vai — ou não
   * vai — dar o remédio tem o direito de saber quando isso mudou e sob qual
   * decisão, sem precisar pedir à coordenação.
   */
  async protocolHistory(user: AuthenticatedUser, houseId: string) {
    const rows = await this.db.asUser(user.id, async (c) => {
      const { rows: r } = await c.query(
        `SELECT id, period, before_nursing, before_educator, after_nursing, after_educator,
                reason, at, app_user_display_name(decided_by) AS por
           FROM medication_protocol_change WHERE house_id = $1
          ORDER BY at DESC LIMIT 50`, [houseId]);
      return r;
    });
    return rows.map((r: any) => ({
      id: r.id, periodo: r.period,
      // `null` no "antes" não é `false`: significa que não havia definição e
      // valia o padrão protetivo. A tela precisa dizer a diferença.
      antes: r.before_nursing === null
        ? null
        : { enfermagem: r.before_nursing, educadorAutorizado: r.before_educator },
      depois: { enfermagem: r.after_nursing, educadorAutorizado: r.after_educator },
      motivo: r.reason, por: r.por, quando: r.at,
    }));
  }

  /**
   * Coordenador é cargo de UMA casa, e a policy fala em linguagem de banco.
   * Sem isto, escrever o protocolo da casa vizinha devolvia 500 com "new row
   * violates row-level security policy" — que não é uma frase para quem está
   * decidindo quem pode dar remédio.
   */
  private async recusaCasaDeFora<T>(fn: () => Promise<T>, frase: string): Promise<T> {
    try {
      return await fn();
    } catch (e: any) {
      if (String(e?.message ?? '').includes('row-level security')) {
        throw new ForbiddenException(frase);
      }
      throw e;
    }
  }

  // ------------------------------------------------------------------
  // A grade como documento
  // ------------------------------------------------------------------

  /** A folha da grade. Ver não é exportar: não gera arquivo e não registra. */
  async folhaDaGrade(user: AuthenticatedUser, houseId: string, date: string) {
    const doses = await this.dayGrid(user, houseId, date);
    const casa = await this.db.asUser(user.id, async (c) => {
      /*
       * O ESCOPO É CONFERIDO ANTES, e não deduzido do rótulo.
       *
       * `app_house_label` filtra por INSTITUIÇÃO, não por alcance: a
       * coordenação da Casa 03 recebe o código da Casa 04 sem problema
       * nenhum. Quem responde "esta casa é sua?" é `app_house_in_scope`, e
       * sem ela a folha da outra casa saía com título certo e conteúdo
       * vazio — que se lê como "não há nada hoje", e não como "não é sua".
       */
      const { rows: [e] } = await c.query(`SELECT app_house_in_scope($1) AS pode`, [houseId]);
      if (!e?.pode) return null;
      const { rows: [h] } = await c.query(
        `SELECT app_house_label($1) AS code, app_house_name($1) AS name`, [houseId]);
      return [h?.code, h?.name].filter(Boolean).join(' · ');
    });
    /*
     * Casa sem rótulo é casa fora do alcance. Sem esta recusa, a grade de
     * outra unidade sairia com o título vazio — e o RLS teria devolvido lista
     * vazia, que se lê como "casa sem medicação hoje" (a mesma armadilha do
     * "zerar não é recusar").
     */
    if (!casa) throw new NotFoundException('Unidade não encontrada, ou fora do seu alcance.');
    return folhaDaGrade(
      casa,
      doses.map((d: any) => ({
        horario: d.horario, tipo: d.tipo, acolhido: d.acolhido,
        medicamento: d.medicamento, dose: d.dose, via: d.via, rotulo: d.rotulo,
        soEnfermagem: d.soEnfermagem,
      })),
      { nome: user.fullName, cargo: cargoNoDocumento(user.role) },
    );
  }

  async exportarGrade(user: AuthenticatedUser, houseId: string, date: string, finalidade: string) {
    const folha = await this.folhaDaGrade(user, houseId, date);
    return this.documentos.exportar(user, folha, {
      entidade: 'medication_grid', houseId, finalidade,
    });
  }
  /* ---------------- Nota fiscal e receita (1040) ---------------- */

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
    const casa = await this.rotuloDaCasa(user, input.houseId);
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
    return this.abrirDocumento(user, 'app_abrir_papel_da_nota', docId, 'nota fiscal');
  }

  /* ---------------- O armário: saída que não é dose, métricas e relatórios (fase 161) ---------------- */

  /**
   * DESCARTE, PERDA E DEVOLUÇÃO — cada uma com o seu nome e o seu motivo.
   *
   * Até aqui o único jeito de tirar remédio do armário sem ser dose era a
   * CONTAGEM, que grava um "ajuste" sem dizer o que houve. O frasco que quebrou
   * e o vencido que foi para o descarte são coisas diferentes, e a prestação de
   * contas pergunta por elas separadamente.
   *
   * Não tira mais do que há: descartar o que não está na gaveta é o registro
   * que depois não fecha. Quem acha diferença faz a contagem antes.
   */
  async saidaDoArmario(user: AuthenticatedUser, stockId: string, input: {
    tipo?: string; quantidade?: number; motivo?: string;
  }) {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(user.role)) {
      throw new ForbiddenException('Sem permissão para movimentar estoque.');
    }
    const tipo = String(input.tipo ?? '');
    if (!SAIDAS_DO_ARMARIO[tipo]) {
      throw new BadRequestException(`Diga que saída é: ${Object.values(SAIDAS_DO_ARMARIO).join('; ')}.`);
    }
    const quantidade = Number(input.quantidade);
    if (!Number.isFinite(quantidade) || quantidade <= 0) {
      throw new BadRequestException('A quantidade que saiu é maior que zero.');
    }
    const motivo = String(input.motivo ?? '').trim();
    if (motivo.length < 10) {
      throw new BadRequestException('Escreva o motivo (pelo menos 10 caracteres): é ele que a prestação de contas lê.');
    }
    const r = await this.db.asUser(user.id, async (c) => {
      const { rows: [s] } = await c.query(
        `SELECT id, house_id, medication, quantity FROM medication_stock WHERE id = $1 FOR UPDATE`, [stockId]);
      if (!s) throw new NotFoundException('Item do estoque não encontrado, ou fora do seu alcance.');
      if (Number(s.quantity) < quantidade) {
        throw new BadRequestException(`O armário registra ${Number(s.quantity)} e a saída é de ${quantidade}. `
          + 'Faça a contagem antes. Ela corrige o saldo com o motivo.');
      }
      const { rowCount } = await c.query(
        `UPDATE medication_stock SET quantity = quantity - $2, updated_at = now() WHERE id = $1`,
        [stockId, quantidade]);
      if (!rowCount) throw new ForbiddenException('Sem permissão para movimentar estoque.');
      await c.query(
        `INSERT INTO medication_stock_movement (stock_id, kind, quantity, reason, by_user)
         VALUES ($1,$2,$3,$4,$5)`, [stockId, tipo, quantidade, motivo, user.id]);
      return { casa: s.house_id as string, medicamento: s.medication as string,
               depois: Number(s.quantity) - quantidade };
    });
    await this.audit.log({
      /* Montada: as três estão em `ACOES_MONTADAS`, e o conferidor cobra a frase. */
      action: `stock.${tipo}`, actorId: user.id, houseId: r.casa,
      entity: 'medication_stock', entityId: stockId,
      detail: { medicamento: r.medicamento, quantidade, depois: r.depois },
    });
    return { ok: true, quantidade: r.depois,
             aviso: `${SAIDAS_DO_ARMARIO[tipo].split(' (')[0]} registrada, com o motivo. O armário fica com ${r.depois}.` };
  }

  /**
   * AS MÉTRICAS DO REMÉDIO, DA CASA, NUM PERÍODO.
   *
   * Tudo por CASA e por REMÉDIO — nunca por criança nem por quem deu (§7 e a
   * decisão de 26/09: nenhuma comparação entre crianças; somar dose por
   * educador é medir gente). A lista por remédio sai em ordem ALFABÉTICA.
   */
  async metricas(user: AuthenticatedUser, houseId: string, de: string, ate: string) {
    if (!LE_O_ARMARIO.includes(user.role)) {
      throw new ForbiddenException('As métricas do armário são da Enfermagem, da técnica, do líder e da coordenação.');
    }
    ate = ate || hojeNaInstituicao();
    de = de || `${ate.slice(0, 7)}-01`;
    if (de > ate) throw new BadRequestException('O início do período vem antes do fim.');
    return this.db.asUser(user.id, async (c) => {
      const { rows: [dentro] } = await c.query(`SELECT app_house_in_scope($1) AS ok`, [houseId]);
      if (!dentro?.ok) throw new NotFoundException('Unidade não encontrada, ou fora do seu alcance.');
      const { rows: doses } = await c.query(
        `SELECT state::text AS estado, count(*)::int AS n FROM medication_administration
          WHERE house_id = $1 AND (scheduled_at AT TIME ZONE app_fuso())::date BETWEEN $2::date AND $3::date
          GROUP BY 1`, [houseId, de, ate]);
      const { rows: movs } = await c.query(
        `SELECT s.medication AS remedio, m.kind AS tipo, count(*)::int AS n, sum(abs(m.quantity))::float AS qtd
           -- rls-join-ok (medication_stock): o movimento é do armário da própria casa, filtrado por ela.
           FROM medication_stock_movement m JOIN medication_stock s ON s.id = m.stock_id
          WHERE s.house_id = $1 AND (m.at AT TIME ZONE app_fuso())::date BETWEEN $2::date AND $3::date
          GROUP BY 1, 2`, [houseId, de, ate]);
      const { rows: [compras] } = await c.query(
        `SELECT count(*)::int AS n, coalesce(sum(total_cents), 0)::int AS total,
                count(*) FILTER (WHERE storage_ref IS NULL AND mime IS NULL)::int AS sem_papel
           FROM medication_purchase WHERE house_id = $1 AND bought_on BETWEEN $2::date AND $3::date`,
        [houseId, de, ate]);
      const { rows: [armario] } = await c.query(
        `SELECT count(*)::int AS itens,
                count(*) FILTER (WHERE quantity < 0)::int AS negativos,
                count(*) FILTER (WHERE low_flag)::int AS baixos,
                count(*) FILTER (WHERE expires_on < app_hoje())::int AS vencidos,
                count(*) FILTER (WHERE expires_on BETWEEN app_hoje() AND app_hoje() + 30)::int AS vencendo
           FROM medication_stock WHERE house_id = $1`, [houseId]);
      const porEstado = Object.fromEntries(doses.map((d: any) => [d.estado, d.n]));
      const soma = (f: (k: string) => boolean) =>
        doses.filter((d: any) => f(d.estado)).reduce((n: number, d: any) => n + d.n, 0);
      const porRemedio = new Map<string, Record<string, number>>();
      for (const m of movs) {
        const x = porRemedio.get(m.remedio) ?? {};
        x[m.tipo] = (x[m.tipo] ?? 0) + Number(m.qtd);
        porRemedio.set(m.remedio, x);
      }
      return {
        periodo: { de, ate },
        doses: {
          administradas: soma((e) => e.startsWith('administrado')),
          comAtraso: porEstado.administrado_com_atraso ?? 0,
          recusadas: soma((e) => e.startsWith('recus')),
          naoAdministradas: soma((e) => e.startsWith('nao_administrado') || e === 'indisponivel'),
          aguardando: porEstado.aguardando_confirmacao ?? 0,
          porEstado,
        },
        armario: { ...armario },
        compras: { notas: compras.n, totalCentavos: compras.total, semPapel: compras.sem_papel },
        porRemedio: [...porRemedio.entries()]
          .sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
          .map(([remedio, t]) => ({
            remedio, entrada: t.entrada ?? 0, consumo: t.consumo ?? 0,
            descarte: t.descarte ?? 0, perda: t.perda ?? 0, devolucao: t.devolucao ?? 0,
            saidaComAcolhido: t.saida_com_acolhido ?? 0,
          })),
        aviso: 'Contam-se doses e caixas da CASA, nunca de uma criança nem de quem deu. Recusa é '
          + 'direito da criança e informação clínica, não falha de ninguém.',
      };
    });
  }

  /** O relatório do armário num período — em Word, com finalidade. */
  async exportarArmario(user: AuthenticatedUser, input: { houseId?: string; de?: string; ate?: string; finalidade?: string }) {
    const { houseId, de, ate } = this.periodoDoCorpo(input);
    const m = await this.metricas(user, houseId, de, ate);
    const casa = await this.rotuloDaCasa(user, houseId);
    const folha: Folha = {
      titulo: 'Relatório do armário de medicamentos',
      subtitulo: casa,
      identificacao: [
        { rotulo: 'Período', valor: `${diaBR(de)} a ${diaBR(ate)}` },
        { rotulo: 'Doses administradas', valor: String(m.doses.administradas) },
        { rotulo: 'Doses recusadas', valor: String(m.doses.recusadas) },
        { rotulo: 'Doses não administradas', valor: String(m.doses.naoAdministradas) },
        { rotulo: 'Itens no armário hoje', valor: String(m.armario.itens) },
        { rotulo: 'Itens a conferir (saldo negativo)', valor: String(m.armario.negativos) },
        { rotulo: 'Itens vencidos', valor: String(m.armario.vencidos) },
        { rotulo: 'Itens com vencimento em até 30 dias', valor: String(m.armario.vencendo) },
        { rotulo: 'Notas de compra no período', valor: `${m.compras.notas}, total de ${reais(m.compras.totalCentavos)}` },
      ],
      secoes: [{
        titulo: 'Movimentação por medicamento',
        tabela: {
          cabecalho: ['Medicamento', 'Entrada', 'Administrado', 'Descarte', 'Perda', 'Devolução', 'Levado pelo acolhido'],
          linhas: m.porRemedio.map((r) => [r.remedio, String(r.entrada), String(r.consumo), String(r.descarte),
            String(r.perda), String(r.devolucao), String(r.saidaComAcolhido)]),
        },
        procedencia: 'Medicamentos em ordem alfabética. Movimentação registrada pela equipe, com '
          + 'identificação de quem fez cada lançamento.',
      }],
      geradoPor: user.fullName, cargo: cargoNoDocumento(user.role), assinatura: true,
      ressalva: 'Números referentes à unidade no período, sem identificação de acolhido ou de '
        + 'profissional. Itens com saldo negativo indicam medicação administrada sem entrada '
        + 'correspondente e devem ser conferidos no armário.',
    };
    return this.documentos.exportar(user, folha, {
      entidade: 'medication_stock_report', houseId, finalidade: input.finalidade ?? '',
    });
  }

  /**
   * AS NOTAS DO PERÍODO — em Word, com os itens e a imagem de cada nota
   * digitalizada. PDF não vira imagem: a legenda diz que está no sistema.
   */
  async exportarCompras(user: AuthenticatedUser, input: { houseId?: string; de?: string; ate?: string; finalidade?: string }) {
    const { houseId, de, ate } = this.periodoDoCorpo(input);
    if (!LE_O_ARMARIO.includes(user.role)) {
      throw new ForbiddenException('As notas de compra são da Enfermagem, da técnica, do líder e da coordenação.');
    }
    const casa = await this.rotuloDaCasa(user, houseId);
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

  private periodoDoCorpo(input: { houseId?: string; de?: string; ate?: string }) {
    const houseId = String(input.houseId ?? '');
    if (!houseId) throw new BadRequestException('Diga de que casa é o relatório.');
    const ate = input.ate || hojeNaInstituicao();
    const de = input.de || `${ate.slice(0, 7)}-01`;
    if (de > ate) throw new BadRequestException('O início do período vem antes do fim.');
    return { houseId, de, ate };
  }

  private async rotuloDaCasa(user: AuthenticatedUser, houseId: string) {
    const casa = await this.db.asUser(user.id, async (c) => {
      const { rows: [e] } = await c.query(`SELECT app_house_in_scope($1) AS pode`, [houseId]);
      if (!e?.pode) return null;
      const { rows: [h] } = await c.query(
        `SELECT app_house_label($1) AS code, app_house_name($1) AS name`, [houseId]);
      return [h?.code, h?.name].filter(Boolean).join(' · ');
    });
    if (!casa) throw new NotFoundException('Unidade não encontrada, ou fora do seu alcance.');
    return casa;
  }

  /** As receitas digitalizadas de uma prescrição. */
  async receitas(user: AuthenticatedUser, prescriptionId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT * FROM app_receitas_da_prescricao($1)`, [prescriptionId]);
      return rows.map((r) => ({
        id: r.id, nome: r.nome, tipo: r.tipo ?? 'receita', em: r.em, prescritor: r.prescritor,
        anexadoPor: r.anexado_por, anexadoEm: r.anexado_em,
        temArquivo: r.tem_arquivo === true, nomeDoArquivo: r.nome_do_arquivo,
        /* Se chegou ao dossiê da criança. A tela diz isso à Enfermagem em vez
           de deixá-la na dúvida sobre se o papel "caiu no perfil" (fase 125). */
        noDossie: r.no_dossie ?? null,
      }));
    });
  }

  /**
   * ANEXAR A RECEITA — ou a BULA (fase 125).
   *
   * *"Se elas quiserem botar alguma bula, alguma receita, alguma coisa ali pela
   * enfermagem, que já caia direto no perfil da criança."*
   *
   * O papel continua guardado onde estava, preso à prescrição — e agora
   * ESPELHA no dossiê da criança: o mesmo objeto, a mesma soma de verificação,
   * uma linha em `document` que o dossiê enxerga. Só quando há arquivo: um
   * espelho de uma REFERÊNCIA ("está no Drive") seria um documento na pasta que
   * não abre.
   */
  async anexarReceita(user: AuthenticatedUser, prescriptionId: string, input: {
    nome: string; anexoRef?: string; em?: string | null; prescritor?: string;
    conteudo?: string; nomeArquivo?: string; tipo?: string;
  }) {
    try {
      const guardado = await this.arquivos.guardar(input.conteudo);
      const r = await this.db.asUser(user.id, async (c) => {
        const { rows: [row] } = await c.query(
          `SELECT * FROM app_anexar_receita($1,$2,$3,$4::date,$5,$6,$7,$8,$9,$10,$11)`,
          [prescriptionId, input.nome, input.anexoRef ?? null, input.em || null,
           input.prescritor ?? null,
           guardado?.chave ?? null, guardado?.mime ?? null,
           guardado ? ((input.nomeArquivo ?? '').trim() || input.nome) : null,
           guardado?.tamanho ?? null, guardado?.sha256 ?? null,
           input.tipo === 'bula' ? 'bula' : 'receita']);
        return row as { documento_id: string; no_dossie: string | null };
      });
      const id = r.documento_id;
      await this.audit.log({
        action: 'prescription.document', actorId: user.id, institutionId: user.institutionId,
        houseId: await this.casaDoEsquema(user, prescriptionId),
        entity: 'prescription_document', entityId: id,
        detail: { prescriptionId, forma: guardado ? 'arquivo' : 'referencia',
                  tipo: input.tipo === 'bula' ? 'bula' : 'receita',
                  noDossie: !!r.no_dossie },
      });
      return {
        id, noDossie: r.no_dossie,
        aviso: r.no_dossie
          ? 'Guardado, e também no dossiê da criança — é o mesmo arquivo, não uma cópia.'
          : 'Guardado na prescrição. Como veio por referência, e não como arquivo, ele não '
            + 'entra no dossiê: uma linha na pasta que não abre não ajuda ninguém.',
      };
    } catch (e: any) {
      const m = String(e?.message ?? '');
      if (m.includes('sem_permissao_receita')) {
        throw new ForbiddenException(
          'Anexam receita a Enfermagem, a equipe técnica e a coordenação.');
      }
      if (m.includes('prescricao_fora_de_escopo')) {
        throw new NotFoundException('Prescrição não encontrada.');
      }
      if (m.includes('tipo_de_papel_invalido')) {
        throw new BadRequestException('O papel é receita ou bula.');
      }
      if (m.includes('receita_sem_papel')) {
        throw new BadRequestException(
          'Anexe a receita digitalizada, ou informe onde ela está no Drive da instituição. '
          + 'Uma das duas. A receita é o que autoriza a prescrição.');
      }
      throw e;
    }
  }

  /**
   * ABRIR A RECEITA, E ABRIR A NOTA.
   *
   * As duas passam por função que REGISTRA ANTES de devolver — a receita
   * porque nasce restrita (traz CID e o nome de quem prescreveu), a nota
   * porque é documento financeiro. Quem guarda a chave do objeto é o banco; a
   * aplicação não a lê da tabela, só a recebe aqui e vai ao disco com ela.
   */
  async abrirReceita(user: AuthenticatedUser, id: string) {
    return this.abrirDocumento(user, 'app_abrir_receita', id, 'receita');
  }

  async abrirNotaFiscal(user: AuthenticatedUser, id: string) {
    return this.abrirDocumento(user, 'app_abrir_nota_fiscal', id, 'nota fiscal');
  }

  private async abrirDocumento(
    user: AuthenticatedUser, funcao: 'app_abrir_receita' | 'app_abrir_nota_fiscal' | 'app_abrir_papel_da_nota',
    id: string, oQue: string,
  ) {
    let linha: any;
    try {
      linha = await this.db.asUser(user.id, async (c) => {
        const { rows: [row] } = await c.query(`SELECT * FROM ${funcao}($1)`, [id]);
        return row;
      });
    } catch (e: any) {
      const m = String(e?.message ?? '');
      /* Fora de alcance devolve 404 idêntico a inexistente (§4.5): negar de um
       * jeito diferente vazaria a existência do registro. */
      if (m.includes('inexistente')) {
        throw new NotFoundException(`Esta ${oQue} não foi encontrada, ou está fora do seu alcance.`);
      }
      throw e;
    }
    if (!linha) throw new NotFoundException(`Esta ${oQue} não foi encontrada.`);

    if (!linha.out_key) {
      // A forma de referência: não há arquivo, e a tela diz onde ele está.
      return { arquivo: null, referencia: linha.out_ref, nome: linha.out_name };
    }
    const bytes = await this.arquivos.ler(linha.out_key);
    if (!bytes) {
      throw new NotFoundException(
        `O registro desta ${oQue} existe, mas o arquivo não está no acervo. `
        + 'Avise a TI: é o caso de acervo restaurado pela metade (§12.2).');
    }
    return {
      arquivo: {
        nome: linha.out_name, tipo: linha.out_mime ?? 'application/octet-stream',
        conteudo: bytes.toString('base64'),
      },
      referencia: null, nome: linha.out_name,
    };
  }


  /**
   * A FOLHA que vai na mão de quem recebe a criança.
   *
   * Papel, e papel não tem alcance: leva o nome pelo qual ela é chamada, o
   * medicamento, a dose, os horários e a quantidade. Não leva diagnóstico, não
   * leva CID, não leva o motivo do acolhimento — quem dá o remédio precisa
   * saber o quê, quanto e quando.
   */
  async folhaDosMedicamentos(user: AuthenticatedUser, familyStayId: string): Promise<Folha> {
    const { itens } = await this.medicamentosParaLevar(user, familyStayId);
    const dados = await this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        /* rls-join-ok: `person` e `person_contact` são alcançadas pela mesma
           casa de `family_stay`, cujo escopo já foi conferido em
           app_medicamentos_para_levar. O nome da criança e o do contato vêm da
           própria linha — não há como esta consulta devolver alguém de outra
           casa sem que a saída também fosse de outra casa. */
        `SELECT coalesce(nullif(p.social_name,''), p.full_name) AS quem,
                app_house_label(f.house_id) AS casa,
                (f.started_at AT TIME ZONE app_fuso())::date AS de,
                (f.expected_return_at AT TIME ZONE app_fuso())::date AS ate,
                c.name AS com_quem
           FROM family_stay f
           -- rls-join-ok: person e person_contact vêm da PRÓPRIA linha de
           -- family_stay, cuja casa já foi conferida. Não há como devolver
           -- alguém de outra casa sem que a saída também fosse de outra.
           JOIN person p ON p.id = f.person_id
           JOIN person_contact c ON c.id = f.contact_id
          WHERE f.id = $1`, [familyStayId]);
      return r;
    });
    if (!dados) throw new NotFoundException('Saída não encontrada.');

    const soEnfermagem = itens.filter((i) => i.soEnfermagem);

    return {
      titulo: 'Medicação para o período em convivência familiar',
      subtitulo: dados.casa,
      identificacao: [
        { rotulo: 'Acolhido', valor: dados.quem },
        { rotulo: 'Responsável no período', valor: dados.com_quem },
        { rotulo: 'Período', valor: `${diaBR(dados.de)} a ${diaBR(dados.ate)}` },
      ],
      secoes: [{
        titulo: 'Medicamentos entregues',
        tabela: {
          cabecalho: ['Medicamento', 'Dose', 'Horários', 'Quantidade', 'Orientação'],
          linhas: itens.map((i) => [
            i.medicamento, i.dose ?? '—', i.horarios ?? '—',
            String(i.doses), i.orientacoes ?? '—',
          ]),
        },
        procedencia: 'Prescrições em uso, com os horários definidos pela Enfermagem.',
      }],
      geradoPor: user.fullName,
      cargo: cargoNoDocumento(user.role),
      assinatura: true,
      ressalva: itens.length === 0
        ? 'Não há medicação em uso prescrita para o acolhido no período.'
        : 'A quantidade inclui as doses do dia do retorno. '
          + (soEnfermagem.length
              ? 'Há medicamento de administração exclusiva da Enfermagem; a Enfermagem deve '
                + 'orientar o responsável antes da saída. '
              : '')
          + 'Em caso de dúvida sobre qualquer dose, o responsável deve entrar em contato com a '
          + 'unidade antes de administrá-la.',
    };
  }

  async exportarMedicamentosDaSaida(user: AuthenticatedUser, input: {
    familyStayId: string; finalidade: string;
  }) {
    const folha = await this.folhaDosMedicamentos(user, input.familyStayId);
    /*
     * A CASA SAI DA IDA, e não do que a tela manda (fase 154). Até aqui a linha
     * de auditoria gravava o `houseId` do corpo da requisição: a folha era de uma
     * casa e o rastro podia dizer outra — ou nenhuma, e aí a coordenação não lia.
     * E a linha passou a dizer QUAL ida saiu, que é a pergunta de quem apura.
     */
    return this.documentos.exportar(user, folha, {
      entidade: 'medicamento_saida_familiar', entidadeId: input.familyStayId,
      houseId: await this.audit.casaDoRegistro(user.id, 'family_stay', input.familyStayId),
      finalidade: input.finalidade ?? '',
    });
  }

  /* ---------------- O remédio que vai junto (1050) ---------------- */

  /**
   * O que a criança precisa levar no período com a família.
   *
   * Só CALCULA — pode ser chamado quantas vezes for preciso. Quem dá baixa é
   * `registrarSaidaDeMedicamentos`, e é um ato à parte: se fossem a mesma
   * coisa, imprimir a folha de novo daria baixa duas vezes no armário.
   */
  async medicamentosParaLevar(user: AuthenticatedUser, familyStayId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT * FROM app_medicamentos_para_levar($1)`, [familyStayId]);
      const { rows: [ja] } = await c.query(
        `SELECT * FROM app_saida_de_medicamentos($1)`, [familyStayId]);
      return {
        itens: rows.map((r) => ({
          prescriptionId: r.prescription_id, medicamento: r.medicamento,
          dose: r.dose, via: r.via, orientacoes: r.orientacoes,
          horarios: r.horarios, doses: Number(r.doses),
          emEstoque: r.em_estoque == null ? null : Number(r.em_estoque),
          soEnfermagem: r.so_enfermagem === true,
        })),
        /* Já registrada? A tela precisa saber para não oferecer o botão duas
           vezes — e o servidor recusa de qualquer jeito. */
        jaRegistrada: ja ? {
          itens: ja.itens, registradoPor: ja.registrado_por, em: ja.registrado_em,
        } : null,
      };
    });
  }

  async registrarSaidaDeMedicamentos(user: AuthenticatedUser, familyStayId: string) {
    const calculo = await this.medicamentosParaLevar(user, familyStayId);
    if (calculo.jaRegistrada) {
      throw new ConflictException(
        'A saída dos medicamentos desta ida já foi registrada. '
        + 'A folha pode ser gerada de novo sem dar baixa outra vez.');
    }
    /* A casa da ida, para a linha de auditoria (fase 149). */
    let casa: string | null = null;
    try {
      await this.db.asUser(user.id, async (c) => {
        const { rows: [s] } = await c.query(
          `SELECT house_id FROM family_stay WHERE id = $1`, [familyStayId]);
        casa = (s?.house_id as string | null) ?? null;
        await c.query(`SELECT * FROM app_registrar_saida_de_medicamentos($1,$2::jsonb)`,
          [familyStayId, JSON.stringify(calculo.itens)]);
      });
    } catch (e: any) {
      const m = String(e?.message ?? '');
      if (m.includes('uq_family_stay_medication')) {
        throw new ConflictException('A saída dos medicamentos desta ida já foi registrada.');
      }
      if (m.includes('sem_permissao_saida_medicamento')) {
        throw new ForbiddenException(
          'Registram a saída dos medicamentos a Enfermagem, a equipe técnica e a coordenação.');
      }
      if (m.includes('saida_inexistente')) {
        throw new NotFoundException('Saída para convivência familiar não encontrada.');
      }
      throw e;
    }
    await this.audit.log({
      action: 'medication.leave_with_child', actorId: user.id,
      institutionId: user.institutionId, houseId: casa,
      entity: 'family_stay', entityId: familyStayId,
      detail: { itens: calculo.itens.length },
    });
    return { registrada: true };
  }

}

function mapDose(r: any) {
  return {
    id: r.id,
    horario: r.scheduled_at,
    acolhido: { id: r.person_id, nome: r.pessoa, temFoto: r.tem_foto ?? undefined },
    medicamento: r.medication,
    dose: r.dose,
    via: r.route,
    tipo: r.kind,
    condicaoUso: r.use_condition,
    estado: r.state,
    rotulo: r.state === 'administrado_com_atraso'
      ? rotuloForaDoHorario(r.scheduled_at, r.administered_at)
      : ESTADO_DOSE[r.state] ?? r.state,
    confirmadaPor: r.confirmado_por,
    administradaEm: r.administered_at,
    offline: r.offline,
    observacao: r.note,
    alergias: r.alergias,
    soEnfermagem: r.nurse_only ?? false,
    motivoSoEnfermagem: r.nurse_only_reason ?? null,
    pendente: r.state === 'aguardando_confirmacao',
    /*
     * O "quando necessário", registrado (1390). `motivoQuandoNecessario` não
     * nulo é o que diz que esta dose NÃO veio da grade: ela foi dada porque
     * precisou, e alguém escreveu por quê.
     */
    motivoQuandoNecessario: r.prn_reason ?? null,
    desfechoQuandoNecessario: r.prn_outcome ?? null,
  };

}

/** Centavos em reais, como a nota escreve. */
function reais(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
