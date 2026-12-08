/**
 * O AVISO DA OCORRÊNCIA NÃO SE PERDE (fase 364).
 *
 * A ocorrência era gravada numa transação e o aviso saía depois, pelo barramento
 * do processo. Se o servidor caísse entre as duas coisas, ou o ouvinte falhasse, a
 * ocorrência ficava registrada e ninguém era avisado: nem o líder, nem a técnica,
 * nem quem teve o relato pedido. Hoje a abertura anota a pendência na mesma
 * transação, marca cada parte quando ela sai sem falha, e a varredura do servidor
 * manda o que ficou.
 *
 * Aqui a queda se provoca trocando o `publish` do barramento por um que diz que
 * falhou sem chamar ninguém: é o que a pessoa vive quando o servidor cai antes de
 * avisar. Sem a 1767 e a varredura, os dois avisos nunca saem.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { EventBus } from '../src/kernel/events/event-bus.service';
import { IncidentsService } from '../src/modules/incidents';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

const hoje = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

describe('O aviso da ocorrência não se perde', () => {
  let app: INestApplication, http: any, admin: Client;
  const tokens: Record<string, string> = {};
  let AI3 = '', educador = '', lider = '';
  const ocorrencias: string[] = [];
  const escalas: string[] = [];
  const auth = (k: string) => ({ Authorization: `Bearer ${tokens[k]}` });

  async function abrir(categoria: string) {
    const r = await request(http).post('/api/v1/incidents').set(auth('lider')).send({
      houseId: AI3, categoria, quando: new Date().toISOString(),
      fato: 'Fato fictício registrado pela suíte do aviso que não se perde, com detalhe suficiente.',
    });
    expect([r.status, r.body.message]).toEqual([201, undefined]);
    ocorrencias.push(r.body.id);
    return r.body.id as string;
  }

  const avisosDe = async (k: string, id: string, titulo: RegExp) =>
    ((await request(http).get('/api/v1/notifications').set(auth(k)).expect(200)).body as any[])
      .filter((n) => n.entidadeId === id && titulo.test(n.titulo));

  const pendencia = async (id: string) => (await admin.query(
    `SELECT notices_sent_at, sent_at, attempts FROM incident_notice_pending WHERE incident_id = $1`, [id])).rows[0];

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
    http = app.getHttpServer();
    for (const [k, email] of Object.entries({
      lider: 'lider.ai3@paodospobres.dev', tecnica: 'tecnica.ai3@paodospobres.dev',
      educador: 'educador.ai3@paodospobres.dev',
    })) tokens[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
    ({ rows: [{ id: AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: educador }] } = await admin.query(`SELECT id FROM app_user WHERE email='educador.ai3@paodospobres.dev'`));
    ({ rows: [{ id: lider }] } = await admin.query(`SELECT id FROM app_user WHERE email='lider.ai3@paodospobres.dev'`));
    /* O educador está no turno de agora, de dia ou de noite: é dele o relato pedido. */
    for (const periodo of ['diurno', 'noturno']) {
      const { rows } = await admin.query(
        `INSERT INTO shift_assignment (house_id, user_id, on_date, period, created_by)
         VALUES ($1,$2,$3::date,$4,$2)
         ON CONFLICT (house_id, user_id, on_date, period) WHERE revoked_at IS NULL
         DO NOTHING RETURNING id`, [AI3, educador, hoje(), periodo]);
      if (rows[0]) escalas.push(rows[0].id);
    }
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    if (escalas.length) {
      await admin.query(
        `UPDATE shift_assignment SET revoked_at = now(), revoked_by = created_by,
                revoke_reason = 'Escala fictícia criada pela suíte de teste.'
          WHERE id = ANY($1::uuid[])`, [escalas]);
    }
    /* A cobrança é estado vivo: a pendência fictícia não fica na tela de ninguém. */
    if (ocorrencias.length) {
      await admin.query(`DELETE FROM statement_request WHERE entity_id = ANY($1::uuid[])`, [ocorrencias]);
    }
    await app?.close(); await admin?.end();
  });

  it('a ocorrência aberta anota a pendência e a marca como avisada', async () => {
    const id = await abrir('desorganizacao_relevante');
    const p = await pendencia(id);
    expect(p).toBeTruthy();
    expect(p.notices_sent_at).not.toBeNull();
    expect(p.sent_at).not.toBeNull();
    expect(await avisosDe('tecnica', id, /^Ocorrência aberta/)).toHaveLength(1);
  });

  it('o aviso que não saiu sai pela varredura, uma vez só', async () => {
    const bus = app.get(EventBus);
    const publicar = bus.publish.bind(bus);
    const espia = jest.spyOn(bus, 'publish').mockImplementation((async (nome: string, corpo: any, ctx: any) => (
      nome === 'escalation.requested' || nome === 'notice.requested'
        ? { falhas: ['o servidor caiu antes de avisar'] }
        : publicar(nome as any, corpo, ctx))) as any);
    const id = await abrir('contencao');
    espia.mockRestore();

    /* Registrada, e ninguém avisado. */
    expect(await avisosDe('tecnica', id, /^Ocorrência aberta/)).toHaveLength(0);
    expect(await avisosDe('educador', id, /relato foi pedido/)).toHaveLength(0);
    const antes = await pendencia(id);
    expect([antes.notices_sent_at, antes.sent_at]).toEqual([null, null]);

    /* A varredura não pega a pendência recém-nascida, que ainda pode estar saindo. */
    await app.get(IncidentsService).avisarOQueFicou(30);
    expect((await pendencia(id)).sent_at).toBeNull();

    await admin.query(
      `UPDATE incident_notice_pending SET created_at = clock_timestamp() - interval '2 minutes' WHERE incident_id = $1`, [id]);
    expect(await app.get(IncidentsService).avisarOQueFicou(30)).toBeGreaterThanOrEqual(1);
    expect(await avisosDe('tecnica', id, /^Ocorrência aberta/)).toHaveLength(1);
    expect(await avisosDe('educador', id, /relato foi pedido/)).toHaveLength(1);
    // Quem abriu já está nela, e não recebe o aviso do próprio relato.
    expect(await avisosDe('lider', id, /relato foi pedido/)).toHaveLength(0);
    const depois = await pendencia(id);
    expect(depois.sent_at).not.toBeNull();
    expect(depois.attempts).toBeGreaterThanOrEqual(1);

    /* De novo: nada sai outra vez. */
    await app.get(IncidentsService).avisarOQueFicou(30);
    expect(await avisosDe('tecnica', id, /^Ocorrência aberta/)).toHaveLength(1);
    expect(await avisosDe('educador', id, /relato foi pedido/)).toHaveLength(1);
  });

  it('o aviso de relato que saiu não sai de novo quando só o escalonamento falhou', async () => {
    const bus = app.get(EventBus);
    const publicar = bus.publish.bind(bus);
    const espia = jest.spyOn(bus, 'publish').mockImplementation((async (nome: string, corpo: any, ctx: any) => (
      nome === 'escalation.requested' ? { falhas: ['o ouvinte do escalonamento falhou'] } : publicar(nome as any, corpo, ctx))) as any);
    const id = await abrir('contencao');
    espia.mockRestore();
    expect(await avisosDe('educador', id, /relato foi pedido/)).toHaveLength(1);
    const p = await pendencia(id);
    expect(p.notices_sent_at).not.toBeNull();
    expect(p.sent_at).toBeNull();

    await admin.query(
      `UPDATE incident_notice_pending SET created_at = clock_timestamp() - interval '2 minutes' WHERE incident_id = $1`, [id]);
    await app.get(IncidentsService).avisarOQueFicou(30);
    expect(await avisosDe('tecnica', id, /^Ocorrência aberta/)).toHaveLength(1);
    expect(await avisosDe('educador', id, /relato foi pedido/)).toHaveLength(1);
  });

  it('só o servidor varre, e só quem abriu anota e marca', async () => {
    const id = ocorrencias[0];
    for (const [quem, sql] of [
      [lider, `SELECT * FROM app_ocorrencias_por_avisar(30)`],
      [educador, `SELECT app_ocorrencia_a_avisar('${id}')`],
      [educador, `SELECT app_ocorrencia_avisada('${id}', 'escalonamento')`],
    ] as const) {
      await admin.query('BEGIN');
      try {
        await admin.query('SET LOCAL ROLE rede_app');
        await admin.query(`SELECT set_config('app.user_id', $1, true)`, [quem]);
        await expect(admin.query(sql)).rejects.toThrow(/so_o_servidor|fora_de_escopo/);
      } finally { await admin.query('ROLLBACK'); }
    }
    /* E a aplicação não lê nem escreve a tabela direto. */
    await admin.query('BEGIN');
    try {
      await admin.query('SET LOCAL ROLE rede_app');
      await expect(admin.query(`SELECT count(*) FROM incident_notice_pending`)).rejects.toThrow(/permission denied/);
    } finally { await admin.query('ROLLBACK'); }
  });
});
