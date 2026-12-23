import {
  BadRequestException, ConflictException, ForbiddenException,
  Inject, Injectable, NotFoundException,
} from '@nestjs/common';
import { PoolClient } from 'pg';
import { DatabaseService } from '../../kernel/database/database.service';
import { AuditService } from '../../kernel/audit/audit.service';
import { AuthenticatedUser } from '../../kernel/contracts';
import { TIPOS_ROTINA, DIAS_DA_SEMANA } from './rotina-vocabulario';

export interface RoutineItemInput {
  kind: string;
  title: string;
  startTime: string;          // "07:00"
  endTime?: string;
  weekdays?: number[];        // 0=domingo … 6=sábado
  collective?: boolean;
  personId?: string;
  instructions?: string;
  transport?: string;
  priority?: number;
  requiresAck?: boolean;
  /** O item que veio da rotina da casa de antes (fase 402), e que este põe na rotina. */
  daTransferencia?: string;
}

/**
 * Rotina versionada da casa (§8.1).
 *
 * Alterar a rotina cria uma versão nova e copia os itens: o molde antigo
 * permanece explicando os registros que nasceram dele. A equipe técnica e a
 * coordenação editam; líderes de plantão não alteram o planejamento regular
 * — o que eles podem fazer (atividade urgente e pontual) vive em `activities`.
 */
@Injectable()
export class RoutineService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async current(user: AuthenticatedUser, houseId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows: [v] } = await c.query(
        `SELECT id, number, valid_from, note FROM routine_version
         WHERE house_id = $1 AND valid_to IS NULL`, [houseId]);
      const chegaram = await this.queChegaram(c, houseId);
      if (!v) {
        return {
          versao: null, itens: [], chegaram, tipos: TIPOS_ROTINA, dias: DIAS_DA_SEMANA,
          podeAlterar: ['equipe_tecnica', 'coordenador'].includes(user.role),
          aviso: 'Esta casa ainda não tem rotina registrada. Enquanto não tiver, o dia nasce '
            + 'do que está na agenda e do que a equipe lançar — e não de um molde escrito.',
        };
      }

      const { rows: itens } = await c.query(
        `SELECT ri.id, ri.kind, ri.title, ri.start_time, ri.end_time, ri.weekdays,
                ri.collective, ri.person_id, ri.instructions, ri.transport,
                ri.priority, ri.requires_ack,
                app_person_display_name(ri.person_id) AS pessoa
         FROM routine_item ri
         WHERE ri.version_id = $1
         ORDER BY ri.start_time, ri.title`, [v.id]);

      return {
        versao: { id: v.id, numero: v.number, vigenteDesde: v.valid_from, nota: v.note },
        itens: itens.map(mapItem), chegaram,
        tipos: TIPOS_ROTINA, dias: DIAS_DA_SEMANA,
        // Quem lê e quem ALTERA são conjuntos diferentes: a casa inteira
        // precisa saber a que horas é a janta; mudar o molde é da técnica e da
        // coordenação. A tela pergunta ao servidor em vez de repetir a lista.
        podeAlterar: ['equipe_tecnica', 'coordenador'].includes(user.role),
        aviso: 'Alterar a rotina cria uma VERSÃO NOVA. A anterior continua inteira: é ela que '
          + 'explica por que o dia de dois meses atrás foi daquele jeito.',
      };
    });
  }

  /**
   * O QUE ERA SÓ DELA NA CASA DE ANTES (fase 402, escolhido pelo dono em 23/12).
   *
   * Só da criança que está na casa: quem saiu ou mudou de novo não pede decisão a ninguém. E só
   * o que veio nesta chegada: quem foi, voltou e veio de novo não traz a lista de antes repetida.
   */
  private async queChegaram(c: PoolClient, houseId: string) {
    const { rows } = await c.query(
      `SELECT f.id, f.person_id, f.kind, f.title, f.start_time, f.end_time, f.weekdays,
              f.instructions, f.transport, f.arrived_at, f.decision, f.decided_at,
              app_person_display_name(f.person_id) AS pessoa,
              app_house_label(f.from_house_id) AS de_onde,
              app_user_display_name(f.decided_by) AS decidiu
         FROM routine_from_transfer f
        WHERE f.to_house_id = $1
          AND EXISTS (SELECT 1 FROM house_stay s
                       WHERE s.person_id = f.person_id AND s.house_id = $1 AND s.status = 'ativa'
                         AND f.arrived_at >= s.started_at)
        ORDER BY pessoa, f.start_time, f.title`, [houseId]);
    return rows.map((r) => ({
      id: r.id, acolhido: { id: r.person_id, nome: r.pessoa ?? 'Acolhido' },
      tipo: r.kind, titulo: r.title,
      inicio: String(r.start_time).slice(0, 5),
      fim: r.end_time ? String(r.end_time).slice(0, 5) : null,
      diasSemana: r.weekdays, instrucoes: r.instructions, transporte: r.transport,
      deOnde: r.de_onde, chegouEm: r.arrived_at,
      decisao: r.decision as 'entrou' | 'dispensado' | null,
      decididoPor: r.decidiu ?? null, decididoEm: r.decided_at,
    }));
  }

  /** A casa nova diz que não precisa daquele item. Ele continua escrito, com quem disse. */
  async dispensar(user: AuthenticatedUser, id: string) {
    if (!['equipe_tecnica', 'coordenador'].includes(user.role)) {
      throw new ForbiddenException('Somente equipe técnica e coordenação alteram a rotina.');
    }
    const houseId = await this.db.asUser(user.id, (c) => decideOQueChegou(c, id, null));
    await this.audit.log({
      action: 'routine.from_transfer_dismiss', actorId: user.id, houseId,
      entity: 'routine_from_transfer', entityId: id,
    });
    return { ok: true, aviso: 'Anotado. O item continua escrito em "O que já foi decidido".' };
  }

  async history(user: AuthenticatedUser, houseId: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT id, number, valid_from, valid_to, note FROM routine_version
         WHERE house_id = $1 ORDER BY number DESC`, [houseId]);
      /* Os itens de cada versão vão junto (fase 331): a tela prometia o molde antigo em
         "Como já foi", e o histórico trazia só o número, as datas e a nota. */
      const { rows: itens } = rows.length ? await c.query(
        `SELECT ri.version_id, ri.id, ri.kind, ri.title, ri.start_time, ri.end_time, ri.weekdays,
                ri.collective, ri.person_id, ri.instructions, ri.transport,
                ri.priority, ri.requires_ack,
                app_person_display_name(ri.person_id) AS pessoa
         FROM routine_item ri
         WHERE ri.version_id = ANY($1::uuid[])
         ORDER BY ri.start_time, ri.title`, [rows.map((r) => r.id)]) : { rows: [] as any[] };
      return rows.map((r) => ({
        numero: r.number, vigenteDesde: r.valid_from, vigenteAte: r.valid_to,
        nota: r.note, atual: r.valid_to === null,
        itens: itens.filter((i) => i.version_id === r.id).map(mapItem),
      }));
    });
  }

  /** Abre uma versão nova (copiando os itens vigentes) para poder alterar. */
  async newVersion(user: AuthenticatedUser, houseId: string, note: string) {
    /* alcance:rotina — quem altera o molde da casa. Conferido contra `alcance.ts`. */
    if (!['equipe_tecnica', 'coordenador'].includes(user.role)) {
      throw new ForbiddenException('Somente equipe técnica e coordenação alteram a rotina.');
    }
    if (!note?.trim()) throw new BadRequestException('Descreva o motivo da nova versão da rotina.');

    const v = await this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `SELECT * FROM app_new_routine_version($1, $2)`, [houseId, note]);
      return r;
    });
    await this.audit.log({
      action: 'routine.new_version', actorId: user.id, houseId,
      entity: 'routine_version', entityId: v.out_version_id, detail: { numero: v.out_number },
    });
    return { versaoId: v.out_version_id, numero: v.out_number };
  }

  async addItem(user: AuthenticatedUser, houseId: string, versionId: string, input: RoutineItemInput) {
    if (!['equipe_tecnica', 'coordenador'].includes(user.role)) {
      throw new ForbiddenException('Somente equipe técnica e coordenação alteram a rotina.');
    }
    if (!TIPOS_ROTINA.some((t) => t.code === input.kind)) {
      throw new BadRequestException('Tipo de item de rotina inválido.');
    }
    if (!/^\d{2}:\d{2}$/.test(input.startTime ?? '')) {
      throw new BadRequestException('Informe o horário de início no formato 07:00.');
    }
    if ((input.title ?? '').trim().length < 3) {
      throw new BadRequestException('Dê um nome ao item: é o que a educadora lê na linha do dia.');
    }
    /*
     * COLETIVO é o padrão, e a guarda precisa usar o MESMO padrão que o INSERT.
     *
     * Ela dizia `!input.collective`, e `undefined` é falso: omitir o campo — que
     * é a forma natural de dizer "da casa toda", e o que o próprio INSERT
     * entende assim duas linhas abaixo — era recusado como "item individual sem
     * acolhido". A rota nunca teve tela, e por isso ninguém tinha esbarrado.
     */
    const coletiva = input.collective ?? true;
    if (!coletiva && !input.personId) {
      throw new BadRequestException('Item individual precisa indicar o acolhido.');
    }
    const veio = input.daTransferencia;
    if (veio !== undefined && (typeof veio !== 'string' || !UUID.test(veio))) {
      throw new BadRequestException('O item da casa de antes não foi reconhecido. Abra a rotina de novo.');
    }
    const id = await this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `INSERT INTO routine_item (version_id, house_id, kind, title, start_time, end_time,
           weekdays, collective, person_id, instructions, transport, priority, requires_ack, created_by)
         VALUES ($1,$2,$3::routine_kind,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
        [versionId, houseId, input.kind, input.title, input.startTime, input.endTime ?? null,
         input.weekdays ?? [0, 1, 2, 3, 4, 5, 6], coletiva, input.personId ?? null,
         input.instructions ?? null, input.transport ?? null, input.priority ?? 3,
         input.requiresAck ?? !coletiva, user.id]);
      if (veio) await decideOQueChegou(c, veio, r.id);
      return r.id;
    }).catch((e: any) => {
      // As travas vivem no gatilho tg_routine_item_guard (migração 0680); aqui
      // só traduzimos. A mensagem diz o que fazer, não só o que deu errado:
      // quem está com a tela aberta às 23h precisa saber o próximo passo.
      const m = String(e?.message ?? '');
      if (m.includes('versao_fechada')) {
        throw new ConflictException(
          'Esta versão da rotina já foi encerrada e não recebe itens novos. O que ela contém é o que a casa seguiu naquele período. '
          + 'Abra uma versão nova para alterar a rotina.');
      }
      if (m.includes('versao_de_outra_casa')) {
        throw new BadRequestException('Esta versão de rotina é de outra unidade.');
      }
      if (m.includes('versao_inexistente')) {
        throw new NotFoundException('Versão de rotina não encontrada.');
      }
      throw e;
    });
    await this.audit.log({
      action: 'routine.item_add', actorId: user.id, houseId,
      entity: 'routine_item', entityId: id, detail: { kind: input.kind, coletiva, daCasaDeAntes: !!veio },
    });
    return { id };
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A decisão mora no banco (`app_decide_a_rotina_que_chegou`, 1809); aqui se traduz a recusa. */
async function decideOQueChegou(c: PoolClient, id: string, item: string | null): Promise<string> {
  try {
    const { rows: [r] } = await c.query(
      `SELECT app_decide_a_rotina_que_chegou($1,$2) AS casa`, [id, item]);
    return r.casa;
  } catch (e: any) {
    const m = String(e?.message ?? '');
    if (m.includes('item_que_chegou_inexistente')) {
      throw new NotFoundException('Este item da casa de antes não foi encontrado.');
    }
    if (m.includes('item_que_chegou_ja_decidido')) {
      throw new ConflictException('Alguém já decidiu este item. Abra a rotina de novo para ver.');
    }
    if (m.includes('item_de_outra_crianca')) {
      throw new BadRequestException('Este item era só de outra criança. Escolha a criança de quem ele era.');
    }
    throw e;
  }
}

function mapItem(r: any) {
  return {
    id: r.id, tipo: r.kind, titulo: r.title,
    inicio: String(r.start_time).slice(0, 5),
    fim: r.end_time ? String(r.end_time).slice(0, 5) : null,
    diasSemana: r.weekdays,
    coletiva: r.collective,
    acolhido: r.person_id
      ? { id: r.person_id, nome: r.pessoa ?? '(fora do seu alcance)', visivel: r.pessoa != null }
      : null,
    instrucoes: r.instructions, transporte: r.transport,
    prioridade: r.priority, exigeCiencia: r.requires_ack,
  };
}
