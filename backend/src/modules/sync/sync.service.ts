import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../kernel/database/database.service';
import { AuditService } from '../../kernel/audit/audit.service';
import { EventBus } from '../../kernel/events/event-bus.service';
import { AuthenticatedUser } from '../../kernel/contracts';
import { DevicesService } from '../identity';
import { falhaDoItem } from '../../kernel/common/falhas-em-portugues';
import { mensagemParaOLog } from '../../kernel/common/sem-conteudo-no-log';
import { SO_LE_O_GESTOR } from '../../kernel/common/o-gestor-so-le.guard';
import { tipoOffline } from './tipos-offline';

export interface OfflineOp {
  clientOpId: string;
  kind: string;
  houseId?: string;
  payload: Record<string, unknown>;
  /** Horário REAL do evento no aparelho — nunca substituído (§17.3). */
  happenedAt: string;
  queuedAt: string;
  device?: string;
  /** Código do aparelho institucional (§11.7). O servidor confere; o cliente não afirma. */
  deviceToken?: string;
  /** Quem ESCREVEU a operação no aparelho (fase 168). */
  autorId?: string;
  /** Preenchido pelo SERVIDOR a partir de `deviceToken`. Ignorado se vier do cliente. */
  institutionalDevice?: boolean;
}

/**
 * Sincronização offline (§17).
 *
 * O que este módulo NÃO faz, deliberadamente:
 *  * não decide qual versão é a verdadeira num conflito — preserva as duas e
 *    encaminha à equipe técnica (§9, §17.4);
 *  * não aceita confirmação de medicamento fora do aparelho institucional
 *    designado (§11.7) — a regra vale já aqui, na porta de entrada;
 *  * não reescreve horários: o horário real e o de sincronização convivem.
 *
 * A execução de cada tipo de operação é registrada por quem sabe executá-la
 * (`registerHandler`), então este módulo não importa `activities` nem `checks`.
 */
interface Destino { clientOpId: string; status: string; motivo?: string }

const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** O que não tem a forma de um registro da fila. O que veio errado não chega ao banco. */
function malFormado(op: any): boolean {
  if (!op || typeof op !== 'object' || Array.isArray(op)) return true;
  const texto = (v: unknown, max: number) => typeof v === 'string' && v.length > 0 && v.length <= max;
  const data = (v: unknown) => typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v));
  return !texto(op.clientOpId, 200) || !texto(op.kind, 60) || !data(op.happenedAt)
    || (op.queuedAt != null && !data(op.queuedAt))
    || (op.houseId != null && !(typeof op.houseId === 'string' && UUID.test(op.houseId)))
    || (op.payload != null && (typeof op.payload !== 'object' || Array.isArray(op.payload)));
}

type Handler = (user: AuthenticatedUser, op: OfflineOp) => Promise<{ duplicada?: boolean }>;

@Injectable()
export class SyncService {
  private readonly handlers = new Map<string, Handler>();

  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(EventBus) private readonly bus: EventBus,
    @Inject(DevicesService) private readonly devices: DevicesService,
  ) {}

  /** Um módulo declara que sabe aplicar um tipo de operação offline. */
  registerHandler(kind: string, handler: Handler): void {
    this.handlers.set(kind, handler);
  }

  get tiposSuportados(): string[] {
    return [...this.handlers.keys()];
  }

  /**
   * Recebe um lote da fila local. Processa uma a uma e devolve o destino de
   * cada operação, para que o aparelho saiba o que pode limpar (§17.2: dados
   * locais só são apagados depois de sincronização VERIFICADA).
   */
  async push(user: AuthenticatedUser, ops: OfflineOp[]) {
    if (!Array.isArray(ops) || !ops.length) throw new BadRequestException('Nada a sincronizar.');
    if (ops.length > 500) throw new BadRequestException('Lote grande demais. Envie em partes.');

    const resultados: Destino[] = [];
    for (const op of ops) resultados.push(await this.umRegistro(user, op));

    const aplicadas = resultados.filter((r) => r.status === 'aplicada').length;
    await this.audit.log({
      action: 'sync.push', actorId: user.id,
      detail: {
        total: ops.length, aplicadas,
        duplicadas: resultados.filter((r) => r.status === 'duplicada').length,
        conflitos: resultados.filter((r) => r.status === 'conflito').length,
        rejeitadas: resultados.filter((r) => r.status === 'rejeitada').length,
      },
    });

    return {
      recebidas: ops.length,
      resultados,
      // Só o que foi confirmado pode ser apagado do aparelho (§17.2).
      podeLimpar: resultados.filter((r) => ['aplicada', 'duplicada'].includes(r.status)).map((r) => r.clientOpId),
      sincronizadoEm: new Date().toISOString(),
    };
  }

  /**
   * UM REGISTRO NÃO SEGURA OS OUTROS (fase 404). Quem grava sem sinal numa casa e muda de casa
   * antes de o sinal voltar manda um registro que o banco recusa, e recusa também o conflito
   * dele, que é da casa de antes: o lote inteiro respondia 403, nada mudava no aparelho, e ele
   * mandava tudo de novo a cada trinta segundos, com a ocorrência seguinte presa atrás. Aqui
   * cada um tem a sua resposta, sempre: o que não entra volta `rejeitada`, com a frase, e fica
   * à vista no aparelho; o que falhou pelo momento continua pendente.
   */
  private async umRegistro(user: AuthenticatedUser, op: OfflineOp): Promise<Destino> {
    const clientOpId = typeof op?.clientOpId === 'string' ? op.clientOpId.slice(0, 200) : '?';
    if (malFormado(op)) return { clientOpId, status: 'rejeitada', motivo: 'O registro chegou incompleto e não pôde ser lido.' };
    try {
      return await this.aplicar(user, op);
    } catch (e) {
      const falha = falhaDoItem(e);
      if (falha.passageira) return { clientOpId, status: 'pendente', motivo: falha.frase };
      /* Sem a casa, que é o que o banco costuma recusar: fica escrito que chegou e não entrou. */
      await this.registrar(user, { ...op, houseId: undefined }, 'rejeitada', mensagemParaOLog(e)).catch(() => undefined);
      return {
        clientOpId, status: 'rejeitada',
        motivo: `${falha.frase} O registro continua neste aparelho: mostre à coordenação antes de descartar.`,
      };
    }
  }

  /** Aplica um registro da fila e diz o destino dele. */
  private async aplicar(user: AuthenticatedUser, op: OfflineOp): Promise<Destino> {
    /*
     * 0) QUEM ESCREVEU É QUEM ENVIA (fase 168).
     *
     * A fila mora no aparelho, e não na sessão. No computador da casa, a
     * educadora escrevia sem sinal e saía; o colega entrava, o sinal
     * voltava, e o registro dela era aplicado com a identidade DELE. O
     * aparelho já não manda a operação de outra pessoa; isto é a segunda
     * trava. A resposta não é recusa nem conflito: a operação fica no
     * aparelho, esperando quem a escreveu entrar.
     */
    if (op.autorId && op.autorId !== user.id) {
      return {
        clientOpId: op.clientOpId, status: 'aguardando_autor',
        motivo: 'Registrado por outra pessoa neste aparelho. Entra quando ela entrar.',
      };
    }

    // 1) Idempotência: a mesma operação reenviada não é aplicada duas vezes.
    const jaVista = await this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `SELECT status FROM offline_operation WHERE client_op_id = $1`, [op.clientOpId]);
      return r?.status as string | undefined;
    });
    // Só o que FOI APLICADO é duplicata. Uma operação que falhou (conflito)
    // ou foi recusada continua pendente, e o reenvio é uma NOVA tentativa.
    //
    // Antes, qualquer estado gravado respondia "duplicada" e o clientOpId
    // voltava em `podeLimpar` — o aparelho apagava o registro local de uma
    // operação que nunca chegou a existir no servidor. Uma confirmação de
    // dose podia deixar de existir em qualquer lugar. É o oposto do §17.2,
    // que só autoriza apagar depois de sincronização VERIFICADA.
    if (jaVista === 'aplicada' || jaVista === 'duplicada') {
      return { clientOpId: op.clientOpId, status: 'duplicada', motivo: `já ${jaVista}` };
    }
    const retentativa = jaVista != null;   // conflito/rejeitada anteriores

    // 2) Dose não se confirma sem sinal — em aparelho nenhum (0930).
    //
    // Até 08/09/2026 valia o §11.7: só o aparelho institucional registrado
    // da casa, conferido pelo SERVIDOR contra o cadastro (a fase 43 tirou
    // essa afirmação do cliente). A Fundação decidiu que o sistema roda no
    // celular de cada pessoa, com o e-mail institucional: não há mais "o
    // aparelho da casa" para ser a trava contra a mesma dose confirmada em
    // dois lugares, e aceitar de qualquer celular devolveria a duplicidade
    // que a regra evitava.
    //
    // O cadastro de aparelhos CONTINUA sendo conferido — a casa quer saber
    // de qual aparelho veio cada operação —, mas ele não abre mais a porta
    // da dose.
    const aparelhoId = await this.devices.verificar(user, op.houseId, op.deviceToken);
    op.institutionalDevice = aparelhoId != null;

    if (tipoOffline(op.kind)?.foraDaFilaOffline) {
      await this.registrar(user, op, 'rejeitada', 'dose sem sinal');
      return {
        clientOpId: op.clientOpId, status: 'rejeitada',
        motivo: 'Sem internet não dá para confirmar remédio: a mesma dose poderia ser '
          + 'confirmada em dois aparelhos. Confirme assim que o sinal voltar.',
      };
    }

    const handler = this.handlers.get(op.kind);
    if (!handler) {
      await this.registrar(user, op, 'rejeitada', 'tipo não suportado');
      return { clientOpId: op.clientOpId, status: 'rejeitada', motivo: 'tipo de operação desconhecido' };
    }

    /* O GESTOR GERAL LÊ A CASA também por aqui (fase 404): a guarda mora na porta de cada rota,
       e a fila é outra porta para os mesmos registros. */
    if (user.role === 'gestor_geral' && tipoOffline(op.kind)?.oGestorSoLe) {
      await this.registrar(user, op, 'rejeitada', 'o gestor só lê');
      return { clientOpId: op.clientOpId, status: 'rejeitada', motivo: SO_LE_O_GESTOR };
    }

    try {
      const r = await handler(user, op);
      await this.registrar(user, op, r.duplicada ? 'duplicada' : 'aplicada');
      return {
        clientOpId: op.clientOpId,
        status: r.duplicada ? 'duplicada' : 'aplicada',
        motivo: retentativa ? 'aplicada em nova tentativa' : undefined,
      };
    } catch (e: any) {
      /* A OUTRA ABA chegou primeiro (fase 168). Se, depois da falha, a
         operação consta aplicada, a falha foi a corrida — a execução já
         existe —, e a resposta certa é "duplicada": o aparelho pode limpar,
         e nenhum conflito falso vai para a coordenação resolver. */
      const agora = await this.db.asUser(user.id, async (c) => {
        const { rows: [r] } = await c.query(
          `SELECT status FROM offline_operation WHERE client_op_id = $1`, [op.clientOpId]);
        return r?.status as string | undefined;
      });
      if (agora === 'aplicada') {
        return { clientOpId: op.clientOpId, status: 'duplicada', motivo: 'já aplicada' };
      }
      const falha = falhaDoItem(e);
      /* O banco ocupado não é conflito (fase 404): o registro continua na fila do aparelho. */
      if (falha.passageira) return { clientOpId: op.clientOpId, status: 'pendente', motivo: falha.frase };
      // Falha de aplicação vira conflito para revisão humana, não descarte.
      await this.registrar(user, op, 'conflito', mensagemParaOLog(e));
      if (op.houseId) {
        await this.abrirConflito(user, {
          houseId: op.houseId, entity: op.kind, kind: 'estado_divergente',
          description: `Operação offline não pôde ser aplicada: ${falha.frase}`,
          /* A versão A é a do aparelho: a política dos conflitos (1694) lê o
             sigilo nela. A tela diz qual é qual pela `origem` (fase 358). */
          versionA: { origem: 'aparelho', ...semOProtegido(op) },
          versionB: { origem: 'servidor', observacao: 'estado atual no servidor difere do esperado' },
        });
      }
      return { clientOpId: op.clientOpId, status: 'conflito', motivo: falha.frase };
    }
  }

  private async registrar(user: AuthenticatedUser, op: OfflineOp, status: string, error?: string) {
    await this.db.asUser(user.id, async (c) => {
      await c.query(
        `INSERT INTO offline_operation (client_op_id, user_id, house_id, kind, payload,
           happened_at, queued_at, applied_at, status, device, institutional_device, error)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7, CASE WHEN $8='aplicada' THEN now() END, $8,$9,$10,$11)
         -- Na RETENTATIVA a linha já existe com status 'conflito': o resultado
         -- novo precisa substituir o antigo, senão a operação aplicada com
         -- sucesso continuaria marcada como falha para sempre.
         ON CONFLICT (client_op_id) DO UPDATE
           SET status = EXCLUDED.status,
               applied_at = EXCLUDED.applied_at,
               error = EXCLUDED.error,
               payload = EXCLUDED.payload
         -- O que foi APLICADO não é rebaixado (fase 168). Duas abas do mesmo
         -- aparelho mandando a fila juntas: uma aplica, a outra encontra a
         -- execução já gravada e volta "duplicada" — e gravava isso por cima,
         -- apagando o applied_at. O servidor passava a dizer que a operação
         -- nunca tinha sido aplicada.
         WHERE offline_operation.status <> 'aplicada'`,
        [op.clientOpId, user.id, op.houseId ?? null, op.kind, JSON.stringify(semOProtegido(op).payload ?? {}),
         op.happenedAt, op.queuedAt ?? op.happenedAt, status, op.device ?? null,
         op.institutionalDevice ?? false, error ?? null]);
    });
  }

  // ---------- Conflitos ----------

  async abrirConflito(user: AuthenticatedUser, input: {
    houseId: string; entity: string; entityId?: string; kind: string;
    description: string; versionA: unknown; versionB: unknown;
  }) {
    const id = await this.db.asUser(user.id, async (c) => {
      /* Sem RETURNING (fase 297): quem abre o conflito, quase sempre a educadora, não lê
         conflitos (sync/1694), e o RETURNING pede a leitura da linha. */
      const { rows: [r] } = await c.query(`SELECT gen_random_uuid() AS id`);
      await c.query(
        `INSERT INTO sync_conflict (id, house_id, entity, entity_id, kind, description, version_a, version_b)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb)`,
        [r.id, input.houseId, input.entity, input.entityId ?? null, input.kind, input.description,
         JSON.stringify(input.versionA), JSON.stringify(input.versionB)]);
      return r.id as string;
    });
    await this.bus.publish('sync.conflict', { conflitoId: id, tipo: input.kind }, { houseId: input.houseId });
    /* O CONFLITO CHEGA A QUEM DECIDE (varredura de 27/10). Ele esperava a decisão
       da equipe técnica e da coordenação, e ninguém era avisado: ficava parado
       até alguém abrir a Sincronização por conta própria. O aviso leva só o fato,
       nunca o que o registro dizia. */
    await this.bus.publish('escalation.requested', {
      level: 'tecnica_coordenacao', entity: 'sync_conflict', entityId: id,
      reason: 'registro feito sem internet não pôde ser gravado',
      title: 'Registro sem internet esperando decisão',
      body: 'Um registro feito sem internet não pôde ser gravado como chegou. As duas versões estão '
        + 'guardadas na Sincronização, e quem decide qual vale é a equipe técnica ou a coordenação.',
      priority: 'alta', groupKey: `sync-conflict:${input.houseId}`,
    }, { actorId: user.id, houseId: input.houseId });
    return { id };
  }

  async listConflicts(user: AuthenticatedUser, houseId: string) {
    /* alcance:sincronizacao — quem decide é quem lê (fase 297, sync/1694): o conflito guarda o
       registro inteiro, e a recusa vem dita, em vez da lista vazia. */
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(user.role)) {
      throw new ForbiddenException('Os registros sem internet que esperam decisão são vistos pela equipe técnica e pela coordenação.');
    }
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT id, entity, entity_id, kind, description, version_a, version_b,
                status, resolution, created_at
         FROM sync_conflict WHERE house_id = $1 AND status = 'aberto'
         ORDER BY created_at DESC`, [houseId]);
      return rows.map((r) => ({
        id: r.id, entidade: r.entity, entidadeId: r.entity_id, tipo: r.kind,
        descricao: r.description,
        // As duas versões vão íntegras para a tela: quem decide é a equipe.
        versaoA: r.version_a, versaoB: r.version_b,
        criadoEm: r.created_at,
        aviso: 'As duas versões ficam registradas. Quem conhece o caso escolhe qual vale.',
      }));
    });
  }

  /** Resolver = registrar a decisão humana. Nenhuma versão é apagada (§17.4). */
  async resolveConflict(user: AuthenticatedUser, conflictId: string, resolution: string) {
    /* alcance:sincronizacao — quem registra a decisão. Conferido contra `alcance.ts`. */
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(user.role)) {
      throw new ForbiddenException('Somente equipe técnica e coordenação resolvem conflitos de sincronização.');
    }
    if (!resolution?.trim()) throw new BadRequestException('Descreva a decisão e o motivo.');

    const ok = await this.db.asUser(user.id, async (c) => {
      const { rowCount } = await c.query(
        `UPDATE sync_conflict SET status='resolvido', resolved_by=$2, resolved_at=now(), resolution=$3
         WHERE id=$1 AND status='aberto'`, [conflictId, user.id, resolution]);
      return (rowCount ?? 0) > 0;
    });
    if (!ok) throw new NotFoundException('Conflito não encontrado ou já resolvido.');

    await this.audit.log({
      action: 'sync.conflict_resolve', actorId: user.id,
      houseId: await this.audit.casaDoRegistro(user.id, 'sync_conflict', conflictId),
      entity: 'sync_conflict', entityId: conflictId, detail: { decisao: resolution },
    });
    return { ok: true, aviso: 'Decisão registrada. As versões originais permanecem preservadas.' };
  }

  /** O que o aparelho precisa saber ao reconectar. */
  async status(user: AuthenticatedUser) {
    return this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `SELECT count(*) FILTER (WHERE status='aplicada')::int AS aplicadas,
                count(*) FILTER (WHERE status='conflito')::int AS conflitos,
                max(received_at) AS ultima
         FROM offline_operation WHERE user_id = $1`, [user.id]);
      return {
        aplicadas: r.aplicadas, conflitos: r.conflitos,
        ultimaSincronizacao: r.ultima,
        tiposSuportados: this.tiposSuportados,
      };
    });
  }
}

/**
 * O QUE DA FILA SE GUARDA NO SERVIDOR (revisão de segurança da 358).
 *
 * A cópia da operação vai para `offline_operation` e, quando ela não entra, para
 * o conflito que a técnica, a coordenação e o Gestor Geral leem, e nenhum dos dois
 * se apaga. A fala espontânea e os sinais da ocorrência, o relato da ocorrência
 * que nasce restrita e o texto da linha restrita da ATA ficariam ali para sempre,
 * lidos por quem não os lê na origem. Saem daqui: no lugar, só que existiam e o
 * tamanho. O texto continua no aparelho de quem escreveu até a decisão. E o código
 * do aparelho, que é credencial, não vai ao conflito.
 */
const CATEGORIAS_QUE_NASCEM_RESTRITAS = ['violencia_ou_suspeita', 'contencao'];
const tamanho = (v: unknown) => (typeof v === 'string' ? { tinha: true, caracteres: v.length } : undefined);
export function semOProtegido(op: OfflineOp): OfflineOp {
  const { deviceToken: _d, ...resto } = op as any;
  const p = { ...((op.payload ?? {}) as Record<string, unknown>) };
  if (op.kind === 'incident.open') {
    const tirar = ['falaEspontanea', 'sinaisObservados'];
    if (CATEGORIAS_QUE_NASCEM_RESTRITAS.includes(String(p.categoria))) {
      tirar.push('fato', 'medidasImediatas', 'presentes', 'contatos', 'pendencias', 'acolhidos');
    }
    for (const k of tirar) if (k in p) { p[k] = tamanho(p[k]) ?? { tinha: true }; }
  }
  if (op.kind === 'ata.note' && p.restrita === true && 'texto' in p) p.texto = tamanho(p.texto);
  return { ...resto, payload: p } as OfflineOp;
}
