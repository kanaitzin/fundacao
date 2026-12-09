/**
 * NENHUM AVISO QUE SAI DEPOIS DE GRAVAR SE PERDE (fase 365, identity/1769).
 *
 * O barramento é do processo: o ouvinte que falhava (o banco que recusa por um
 * instante, a conexão que cai) levava o aviso junto, e só o log sabia. Hoje os
 * três eventos que têm ouvinte (o escalonamento, o aviso direto e o documento
 * fechado) são guardados antes da entrega, marcados quando saem, e a varredura do
 * servidor entrega de novo o que ficou.
 *
 * A falha se provoca no ouvinte de verdade (o NotificationsService), e o teste
 * esvazia a lista do `ouvinte-nao-falha-calado` depois de conferir que ela
 * aconteceu, como aquela regra pede.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { EventBus, EVENTOS_GUARDADOS, falhasDeOuvinte } from '../src/kernel/events/event-bus.service';
import { NotificationsService } from '../src/modules/notifications';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

describe('Nenhum aviso que sai depois de gravar se perde', () => {
  let app: INestApplication, http: any, admin: Client, bus: EventBus;
  let token = '', AI3 = '', lider = '';

  const avisosDe = async (entityId: string) =>
    ((await request(http).get('/api/v1/notifications').set({ Authorization: `Bearer ${token}` }).expect(200))
      .body as any[]).filter((n) => n.entidadeId === entityId);

  async function publicarAoLider(entityId: string, ctx: Record<string, unknown> = {}) {
    /* O que é deste pedido sai pela diferença da fila antes e depois, e não pelo relógio do Node
       contra o do banco: com os dois a milissegundos um do outro, o segundo pedido pegava o
       evento do primeiro, e o teste envelhecia o evento errado (fase 368). */
    const ja = new Set((await admin.query(`SELECT id FROM evento_a_sair WHERE house_id = $1`, [AI3]))
      .rows.map((x: any) => x.id as string));
    const r = await bus.publish('escalation.requested', {
      level: 'lider', entity: 'teste_365', entityId, reason: 'teste:365',
      title: 'Aviso de teste da fase 365', body: 'Texto neutro de teste.', priority: 'normal',
    }, { houseId: AI3, actorId: lider, ...ctx });
    const { rows } = await admin.query(
      `SELECT id FROM evento_a_sair WHERE house_id = $1 ORDER BY criado_em`, [AI3]);
    return { ...r, guardados: rows.map((x: any) => x.id as string).filter((id: string) => !ja.has(id)) };
  }

  const envelhecer = (id: string, intervalo = '2 minutes') => admin.query(
    `UPDATE evento_a_sair SET criado_em = clock_timestamp() - $2::interval, reservado_ate = NULL WHERE id = $1`,
    [id, intervalo]);

  /** O ouvinte de verdade falha uma vez, como o banco que recusa por um instante. */
  function falhaUmaVez(metodo: 'escalate' | 'notify') {
    const servico = app.get(NotificationsService) as any;
    return jest.spyOn(servico, metodo).mockRejectedValueOnce(new Error('o banco recusou por um instante'));
  }

  /** A falha provocada aconteceu, e é tirada da lista do `ouvinte-nao-falha-calado`. */
  function conferirAFalhaProvocada(quantas = 1) {
    const provocadas = falhasDeOuvinte.splice(0);
    expect(provocadas.map((f) => f.erro)).toEqual(Array(quantas).fill('o banco recusou por um instante'));
  }

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
    http = app.getHttpServer();
    bus = app.get(EventBus);
    token = (await request(http).post('/api/v1/auth/login')
      .send({ email: 'lider.ai3@paodospobres.dev', password: SENHA })).body.token;
    ({ rows: [{ id: AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: lider }] } = await admin.query(`SELECT id FROM app_user WHERE email='lider.ai3@paodospobres.dev'`));
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app?.close();
    await admin?.end();
  });

  it('a lista dos eventos guardados é a mesma do banco', async () => {
    const { rows: [r] } = await admin.query(
      `SELECT pg_get_constraintdef(c.oid) AS def FROM pg_constraint c
        WHERE c.conrelid = 'evento_a_sair'::regclass AND pg_get_constraintdef(c.oid) LIKE '%nome%'`);
    const doBanco = [...r.def.matchAll(/'([a-z.]+)'/g)].map((m) => m[1]).sort();
    expect(doBanco).toEqual([...EVENTOS_GUARDADOS].sort());
  });

  it('o aviso que sai é guardado e marcado, e o corpo vai embora', async () => {
    const entityId = randomUUID();
    const { falhas, guardados } = await publicarAoLider(entityId);
    expect(falhas).toEqual([]);
    expect(guardados).toHaveLength(1);
    const { rows: [g] } = await admin.query(
      `SELECT nome, corpo, saiu_em, actor_id, house_id FROM evento_a_sair WHERE id = $1`, [guardados[0]]);
    expect(g.nome).toBe('escalation.requested');
    expect(g.saiu_em).not.toBeNull();
    expect(g.corpo).toBeNull();
    expect([g.actor_id, g.house_id]).toEqual([lider, AI3]);
    expect(await avisosDe(entityId)).toHaveLength(1);
  });

  it('o ouvinte que falha não leva o aviso junto: a varredura entrega, uma vez', async () => {
    const entityId = randomUUID();
    falhaUmaVez('escalate');
    const { falhas, guardados } = await publicarAoLider(entityId);
    conferirAFalhaProvocada();
    expect(falhas).toHaveLength(1);
    expect(await avisosDe(entityId)).toHaveLength(0);
    const { rows: [antes] } = await admin.query(`SELECT saiu_em, corpo FROM evento_a_sair WHERE id = $1`, [guardados[0]]);
    expect(antes.saiu_em).toBeNull();
    expect(antes.corpo.entityId).toBe(entityId);

    /* Logo depois da falha, a varredura ainda não pega: a entrega pode estar no meio. */
    await bus.reenviarOQueFicou(30);
    expect(await avisosDe(entityId)).toHaveLength(0);
    await envelhecer(guardados[0]);
    expect(await bus.reenviarOQueFicou(30)).toBeGreaterThanOrEqual(1);
    expect(await avisosDe(entityId)).toHaveLength(1);
    const { rows: [depois] } = await admin.query(
      `SELECT saiu_em, corpo, tentativas FROM evento_a_sair WHERE id = $1`, [guardados[0]]);
    expect([depois.saiu_em !== null, depois.corpo, depois.tentativas]).toEqual([true, null, 1]);

    /* Outra varredura não entrega de novo. */
    await envelhecer(guardados[0]);
    await bus.reenviarOQueFicou(30);
    expect(await avisosDe(entityId)).toHaveLength(1);
  });

  it('o aviso direto que falhou sai pela varredura, e só uma vez', async () => {
    const entityId = randomUUID();
    falhaUmaVez('notify');
    const antes = new Date();
    const { falhas } = await bus.publish('notice.requested', {
      userId: lider, title: 'Aviso direto de teste da fase 365', priority: 'normal',
      entity: 'teste_365', entityId,
    }, { houseId: AI3, actorId: lider });
    conferirAFalhaProvocada();
    expect(falhas).toHaveLength(1);
    const { rows: [g] } = await admin.query(
      `SELECT id FROM evento_a_sair WHERE criado_em >= $1 AND nome = 'notice.requested' AND corpo->>'entityId' = $2`,
      [antes, entityId]);
    expect(g).toBeDefined();
    await envelhecer(g.id);
    await bus.reenviarOQueFicou(30);
    await envelhecer(g.id);
    await bus.reenviarOQueFicou(30);
    expect(await avisosDe(entityId)).toHaveLength(1);
  });

  it('o aviso que saiu e não foi marcado não repete na segunda entrega (1770)', async () => {
    /* A marca falha: o evento saiu, mas fica guardado como se não tivesse saído. */
    const bus2 = bus as any;
    const espia = jest.spyOn(bus2, 'marcarQueSaiu').mockResolvedValue(undefined);
    const direto = randomUUID(), escalado = randomUUID();
    const antes = new Date();
    await bus.publish('notice.requested', {
      userId: lider, title: 'Aviso direto de teste da fase 365', priority: 'normal',
      entity: 'teste_365', entityId: direto,
    }, { houseId: AI3, actorId: lider });
    await publicarAoLider(escalado);
    espia.mockRestore();
    const { rows } = await admin.query(
      `SELECT id FROM evento_a_sair WHERE criado_em >= $1 AND corpo->>'entityId' = ANY($2::text[])`,
      [antes, [direto, escalado]]);
    expect(rows).toHaveLength(2);
    for (const r of rows) await envelhecer(r.id);
    await bus.reenviarOQueFicou(30);
    expect(await avisosDe(direto)).toHaveLength(1);
    expect(await avisosDe(escalado)).toHaveLength(1);
  });

  it('o dia do escalonamento é o do evento, e não o da entrega (1770)', async () => {
    const entityId = randomUUID();
    const ontem = new Date(Date.now() - 24 * 3_600_000);
    const emitir = () => admin.query(
      `SELECT app_emit_escalation($1,'teste_365',$2,'lider','teste:365','Teste','Texto neutro.','normal',NULL,$3) AS n`,
      [AI3, entityId, ontem]);
    expect(Number((await emitir()).rows[0].n)).toBeGreaterThan(0);
    /* A segunda entrega do mesmo evento, hoje, cai no mesmo dia da chave: não repete. */
    expect(Number((await emitir()).rows[0].n)).toBe(0);
    const { rows } = await admin.query(
      `SELECT on_date::text AS dia FROM escalation WHERE entity_id = $1`, [entityId]);
    const diaDeOntem = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(ontem);
    expect(rows.map((r: any) => r.dia)).toEqual([diaDeOntem]);
  });

  it('a reserva impede duas varreduras de pegar o mesmo evento, e três dias é o limite', async () => {
    const a = randomUUID(), b = randomUUID();
    falhaUmaVez('escalate');
    const ra = await publicarAoLider(a);
    falhaUmaVez('escalate');
    const rb = await publicarAoLider(b);
    conferirAFalhaProvocada(2);
    await envelhecer(ra.guardados[0]);
    await envelhecer(rb.guardados[0], '4 days');

    /* Duas varreduras, como as de dois processos: só a primeira leva o evento. */
    const vez1 = (await admin.query(`SELECT id, abandonado FROM app_eventos_por_reenviar(30)`)).rows;
    const vez2 = (await admin.query(`SELECT id, abandonado FROM app_eventos_por_reenviar(30)`)).rows;
    expect(vez1.filter((r: any) => r.id === ra.guardados[0])).toEqual([{ id: ra.guardados[0], abandonado: false }]);
    expect(vez2.filter((r: any) => r.id === ra.guardados[0])).toEqual([]);
    /* O de quatro dias foi abandonado, e o corpo foi embora junto. */
    expect(vez1.filter((r: any) => r.id === rb.guardados[0])).toEqual([{ id: rb.guardados[0], abandonado: true }]);
    const { rows: [desistido] } = await admin.query(
      `SELECT desistido_em, corpo FROM evento_a_sair WHERE id = $1`, [rb.guardados[0]]);
    expect([desistido.desistido_em !== null, desistido.corpo]).toEqual([true, null]);
    expect(await avisosDe(b)).toHaveLength(0);

    /* A reserva de cinco minutos passa, e a varredura do servidor entrega o primeiro. */
    await envelhecer(ra.guardados[0]);
    await bus.reenviarOQueFicou(30);
    expect(await avisosDe(a)).toHaveLength(1);
  });

  it('quem guarda o próprio aviso não guarda de novo, e evento sem ouvinte não fica', async () => {
    const entityId = randomUUID();
    const r = await publicarAoLider(entityId, { guardar: false });
    expect(r.guardados).toEqual([]);
    expect(await avisosDe(entityId)).toHaveLength(1);

    const antes = new Date();
    await bus.publish('activity.recorded', { activityId: randomUUID() }, { houseId: AI3, actorId: lider });
    const { rows } = await admin.query(`SELECT id FROM evento_a_sair WHERE criado_em >= $1`, [antes]);
    expect(rows).toEqual([]);
  });

  it('a aplicação não lê a fila, e numa transação de usuário as funções da fila e as que emitem aviso recusam', async () => {
    for (const sql of [
      `SELECT id FROM evento_a_sair LIMIT 1`,
      `SELECT app_guardar_evento('escalation.requested', '{}'::jsonb, NULL, NULL)`,
      `SELECT * FROM app_eventos_por_reenviar(30)`,
      `SELECT app_evento_saiu('${randomUUID()}')`,
      /* E quem escreve na caixa dos outros também é só o servidor (1771). */
      `SELECT app_emit_notification('${randomUUID()}', NULL, 'Aviso forjado', NULL, 'normal', NULL, NULL)`,
      `SELECT app_emit_escalation(NULL, 'teste_365', '${randomUUID()}', 'lider', 'x', 'Aviso forjado', 'x', 'normal', NULL)`,
    ]) {
      await admin.query('BEGIN');
      try {
        await admin.query('SET LOCAL ROLE rede_app');
        await admin.query(`SELECT set_config('app.user_id', $1, true)`, [lider]);
        await expect(admin.query(sql)).rejects.toThrow(/permission denied|so_o_servidor/);
      } finally { await admin.query('ROLLBACK'); }
    }
  });
});
