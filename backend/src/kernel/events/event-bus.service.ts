import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { mensagemParaOLog } from '../common/sem-conteudo-no-log';
import { DirectNotice, DocumentClosed, DomainEvent, EscalationRequest } from '../contracts';
import { DatabaseService } from '../database/database.service';
import { AuditService } from '../audit/audit.service';

/**
 * OS EVENTOS QUE FICAM GUARDADOS ATÉ SAIR (fase 365).
 *
 * São os que têm ouvinte: o escalonamento e o aviso direto (`notifications`) e o
 * documento fechado (`archive`). O barramento é do processo, e o ouvinte que
 * falha (o banco que recusa por um instante, a conexão que cai) levava o aviso
 * junto; hoje o evento é guardado antes da entrega (`evento_a_sair`, identity/1769),
 * marcado quando sai sem falha, e a varredura entrega de novo o que ficou.
 * A lista é a mesma do CHECK da tabela, e a suíte confere as duas.
 */
export const EVENTOS_GUARDADOS = ['escalation.requested', 'notice.requested', 'document.closed'] as const;

/** De minuto em minuto, a varredura procura o que não saiu. */
const VARREDURA_DOS_EVENTOS_MS = 60_000;
/** Espera um minuto e meio antes de entregar de novo: a entrega de agora pode estar no meio. */
const ESPERA_ANTES_DE_REENVIAR_S = 90;

/**
 * Os eventos cujo corpo tem contrato escrito. O nome do evento escolhe o tipo
 * do corpo, e o compilador recusa o que o contrato não aceita (fase 154).
 */
/**
 * AS FALHAS DE OUVINTE DESTE PROCESSO — para a suíte poder reprovar (fase 155).
 *
 * O barramento engole o erro do ouvinte de propósito: um aviso com defeito não
 * pode desfazer a ocorrência que o publicou. Mas o que ele engolia ia só para o
 * log, e o pedido de leitura da ATA restrita morreu ali por meses — o banco
 * recusava a notificação, duas vezes por rodada, e nenhuma suíte via. Aqui fica
 * a mesma falha em memória; `test/setup/ouvinte-nao-falha-calado.ts` confere a
 * lista ao fim de cada suíte e reprova se houver alguma. Em produção a lista
 * é esvaziada a cada cem entradas: não é registro, é só o que a suíte lê.
 */
export const falhasDeOuvinte: { evento: string; erro: string }[] = [];

type EventosComContrato = {
  'escalation.requested': EscalationRequest;
  'notice.requested': DirectNotice;
  'document.closed': DocumentClosed;
};

type Handler = (e: DomainEvent<any>) => void | Promise<void>;

/**
 * KERNEL — Barramento de eventos de domínio (em processo).
 *
 * Existe para que um módulo REAJA a outro sem IMPORTÁ-LO. Exemplo: quando
 * uma atividade vence sem confirmação, o módulo `activities` publica o evento;
 * `notifications` reage. Se `notifications` for removido, nada quebra — o
 * evento simplesmente não tem ouvintes.
 *
 * Regras:
 *  * a publicação nunca falha por causa de um ouvinte (erro é registrado, não propagado);
 *  * o payload carrega IDs e metadados, nunca conteúdo sensível (§20);
 *  * quem publica não sabe quem ouve — e não deve tentar descobrir.
 */
@Injectable()
export class EventBus implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('EventBus');
  private readonly handlers = new Map<string, Handler[]>();
  private varredura: NodeJS.Timeout | null = null;
  private varrendo = false;

  constructor(
    @Optional() @Inject(DatabaseService) private readonly db?: DatabaseService,
    @Optional() @Inject(AuditService) private readonly audit?: AuditService,
  ) {}

  onModuleInit() {
    /* Na suíte, o teste chama a varredura quando precisa: a do relógio, no meio de
       um teste, entregaria o que ele está conferindo (a mesma regra da 364). */
    if (process.env.NODE_ENV === 'test' || !this.db) return;
    this.varredura = setInterval(() => { void this.reenviarOQueFicou(); }, VARREDURA_DOS_EVENTOS_MS);
    this.varredura.unref();
  }

  onModuleDestroy() {
    if (this.varredura) clearInterval(this.varredura);
  }

  on(eventName: string, handler: Handler): void {
    const list = this.handlers.get(eventName) ?? [];
    list.push(handler);
    this.handlers.set(eventName, list);
  }

  /*
   * O PEDIDO DE ACIONAMENTO TEM CONTRATO, e o compilador o cobra (fase 154).
   *
   * `EscalationRequest` sempre disse que a prioridade é normal, alta ou
   * crítica; mas o `publish` genérico aceitava qualquer objeto, e o pedido para
   * ler a observação restrita de uma ATA publicava `priority: 'media'`. O banco
   * recusava a notificação, o ouvinte registrava o erro no log — que ninguém lê —
   * e a técnica e a coordenação nunca ficavam sabendo do pedido. Com a
   * o nome do evento escolhendo o tipo do corpo, evento com contrato só publica
   * o contrato — e o compilador achou esta chamada, e só ela, entre dezesseis.
   */
  async publish<N extends string>(
    name: N,
    payload: N extends keyof EventosComContrato ? EventosComContrato[N] : Record<string, unknown>,
    ctx: { actorId?: string | null; houseId?: string | null; guardar?: boolean } = {},
  ): Promise<{ falhas: string[] }> {
    const { guardar = true, ...quem } = ctx;
    const ouvintes = this.handlers.get(name) ?? [];
    /*
     * Guarda antes de entregar (fase 365). Sem ouvinte não há o que guardar: o
     * módulo que ouviria foi tirado, e o evento não tem para onde ir. Quem já
     * guarda o próprio aviso (a ocorrência, 1767) pede `guardar: false`, ou o
     * aviso sairia por dois caminhos. Guardar que falha não segura a entrega.
     */
    let guardado: string | null = null;
    if (guardar && ouvintes.length && this.db && (EVENTOS_GUARDADOS as readonly string[]).includes(name)) {
      try {
        const { rows: [r] } = await this.db.query(
          `SELECT app_guardar_evento($1, $2::jsonb, $3, $4) AS id`,
          [name, JSON.stringify(payload), quem.houseId ?? null, quem.actorId ?? null]);
        guardado = r?.id ?? null;
      } catch (e) {
        this.log.warn(`Não consegui guardar o evento "${name}" antes de entregar (${(e as Error)?.name ?? 'erro'}); entrego assim mesmo.`);
      }
    }
    const { falhas } = await this.entregar({ name, at: new Date(), payload, ...quem, ...(guardado ? { id: guardado } : {}) });
    if (guardado && !falhas.length) await this.marcarQueSaiu(guardado);
    // Mas quem publicou PRECISA poder saber que falhou.
    //
    // No ensaio de uso, autorizar uma substituição respondeu "o substituto
    // precisa tomar ciência" enquanto o aviso morria aqui dentro em silêncio.
    // Às 23h o líder achou que tinha resolvido o plantão. Engolir o erro
    // protege a operação; escondê-lo de quem chamou é outra coisa.
    return { falhas };
  }

  /** Entrega a cada ouvinte; o que falha vai para a lista e para o log, nunca derruba. */
  private async entregar(event: DomainEvent<Record<string, unknown>>): Promise<{ falhas: string[] }> {
    const name = event.name;
    const falhas: string[] = [];
    for (const handler of this.handlers.get(name) ?? []) {
      try {
        await handler(event);
      } catch (err) {
        // Um ouvinte com defeito não pode derrubar a operação que publicou.
        this.log.error(`ouvinte de "${name}" falhou: ${mensagemParaOLog(err)}`);
        falhas.push((err as Error).message);
        if (falhasDeOuvinte.length >= 100) falhasDeOuvinte.length = 0;
        falhasDeOuvinte.push({ evento: name, erro: (err as Error).message });
      }
    }
    return { falhas };
  }

  private async marcarQueSaiu(id: string): Promise<void> {
    try {
      await this.db!.query(`SELECT app_evento_saiu($1)`, [id]);
    } catch (e) {
      /* Não marcado, a varredura entrega de novo: o escalonamento e o documento não
         repetem, e o aviso direto repete só neste caso, que é raro. */
      this.log.warn(`Não consegui marcar o evento ${id} como entregue (${(e as Error)?.name ?? 'erro'}).`);
    }
  }

  /**
   * O EVENTO QUE FICOU POR SAIR (fase 365). Entrega de novo o que foi guardado e
   * não saiu (o ouvinte falhou, ou o servidor caiu no meio), reservando cada um
   * por cinco minutos para outra varredura não entregar junto; desiste depois de
   * três dias e escreve no log só os identificadores. Nunca derruba quem chama.
   */
  async reenviarOQueFicou(esperaS = ESPERA_ANTES_DE_REENVIAR_S): Promise<number> {
    if (this.varrendo || !this.db) return 0;
    this.varrendo = true;
    let entregues = 0;
    try {
      const { rows } = await this.db.query(`SELECT * FROM app_eventos_por_reenviar($1)`, [esperaS]);
      const abandonados = rows.filter((r: any) => r.abandonado);
      if (abandonados.length) {
        this.log.error(`Eventos que não saíram em três dias: ${abandonados.map((r: any) => `${r.nome} ${r.id}`).join(', ')}.`);
        /* E na auditoria, que a coordenação lê: o log, sozinho, ninguém lê (revisão do banco da 365). */
        for (const r of abandonados) {
          await this.audit?.log({
            action: 'aviso.abandonado', houseId: r.house_id ?? null,
            entity: 'evento_a_sair', entityId: r.id, detail: { evento: r.nome },
          }).catch(() => undefined);
        }
      }
      const daVez = rows.filter((r: any) => !r.abandonado);
      const comeco = Date.now();
      for (const r of daVez) {
        /* A reserva é de cinco minutos: passados quatro, o resto fica para a próxima rodada. */
        if (Date.now() - comeco > 4 * 60_000) break;
        const { falhas } = await this.entregar({
          name: r.nome, id: r.id, at: new Date(r.criado_em), payload: r.corpo ?? {},
          actorId: r.actor_id ?? null, houseId: r.house_id ?? null,
        });
        if (!falhas.length) { await this.marcarQueSaiu(r.id); entregues++; }
      }
      if (daVez.length) this.log.log(`Eventos que tinham ficado por sair: ${entregues} de ${daVez.length} entregues.`);
    } catch (e) {
      /* Só o tipo do erro: a mensagem pode repetir o que estava no pedido (fase 338). */
      this.log.warn(`A varredura dos eventos falhou (${(e as Error)?.name ?? 'erro'}). Tenta de novo no próximo minuto.`);
    } finally {
      this.varrendo = false;
    }
    return entregues;
  }
}
