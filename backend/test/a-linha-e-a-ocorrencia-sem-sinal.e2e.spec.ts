/**
 * A LINHA DA ATA E A OCORRÊNCIA SEM SINAL (fase 358).
 *
 * Escolhido pelo dono em 06/12 (`docs/historico/melhorias-para-ponderar-06-12.md`,
 * item 3): a linha da ATA e a ocorrência eram o que mais se escreve à noite, e
 * desde a 267 diziam *NÃO foi salvo* sem sinal. Agora vão à fila do aparelho,
 * como a chamada e a passagem. O que esta suíte guarda:
 *
 *  * a linha que sobe pela fila entra uma vez só, com a hora do aparelho, e o
 *    reenvio encontra a que já existe;
 *  * a hora do aparelho tem limite: nem no futuro nem de mais de 72 horas;
 *  * a ATA fechada não recebe linha nova, pela fila (vira conflito para a
 *    coordenação) nem pela rota;
 *  * a ocorrência pela fila abre uma vez, avisa uma vez, e o aviso diz que o
 *    fato não é de agora.
 *
 * Casa 04, um plantão de nove dias atrás, só desta suíte.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

describe('A linha da ATA e a ocorrência sem sinal', () => {
  let app: INestApplication, http: any, admin: Client;
  const tokens: Record<string, string> = {};
  const ids: Record<string, string> = {};

  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const login = async (email: string) => {
    const res = await request(http).post('/api/v1/auth/login').send({ email, password: SENHA });
    if (res.status !== 201) throw new Error(`login ${email}: ${res.status}`);
    return res.body.token as string;
  };
  const push = (token: string, ops: any[]) =>
    request(http).post('/api/v1/sync/push').set(auth(token)).send({ operacoes: ops });
  const linha = (texto: string, happenedAt: string, clientOpId = `fase358-${randomUUID()}`) => ({
    clientOpId, kind: 'ata.note', houseId: ids.AI4, happenedAt,
    payload: { ataId: ids.ata, texto, restrita: false },
  });
  const minutosAtras = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
    http = app.getHttpServer();
    tokens.educador = await login('educador.ai4@paodospobres.dev');
    tokens.coord = await login('coord.ai4@paodospobres.dev');
    tokens.gestor = await login('gestor@paodospobres.dev');
    ({ rows: [{ id: ids.AI4 }] } = await admin.query(`SELECT id FROM house WHERE code='AI4'`));
    ({ rows: [{ id: ids.educador }] } = await admin.query(
      `SELECT id FROM app_user WHERE email='educador.ai4@paodospobres.dev'`));
    const dia = (await admin.query(`SELECT (app_hoje()-9)::text AS d`)).rows[0].d;
    const aberto = await request(http).post('/api/v1/shifts').set(auth(tokens.coord))
      .send({ houseId: ids.AI4, data: dia, turno: 'noturno' });
    ids.plantao = aberto.body.plantaoId;
    ids.ata = aberto.body.ataId;
    expect(ids.ata).toBeTruthy();
  });

  afterAll(async () => { await app.close(); await admin.end(); });

  it('a linha guardada sem sinal entra com a hora do aparelho, e o reenvio não grava outra', async () => {
    const quando = minutosAtras(95);
    const op = linha('Fase 358: o Pedro acordou às 3h com dor de ouvido; dei água e ele voltou a dormir.', quando);
    const r1 = await push(tokens.educador, [op]);
    expect(r1.status).toBe(201);
    expect(r1.body.resultados[0].status).toBe('aplicada');

    const r2 = await push(tokens.educador, [op]);
    expect(['duplicada', 'aplicada']).toContain(r2.body.resultados[0].status);
    expect(r2.body.podeLimpar).toContain(op.clientOpId);

    const { rows } = await admin.query(
      `SELECT happened_at, created_at, offline, client_op_id FROM ata_note WHERE client_op_id = $1`, [op.clientOpId]);
    expect(rows).toHaveLength(1);
    expect(rows[0].offline).toBe(true);
    expect(Math.abs(new Date(rows[0].happened_at).getTime() - new Date(quando).getTime())).toBeLessThan(1000);

    const p = (await request(http).get(`/api/v1/shifts/${ids.plantao}`).set(auth(tokens.educador))).body;
    const n = p.linhas.notas.find((x: any) => /dor de ouvido/.test(x.texto));
    expect(n.semSinal).toBe(true);
    expect(new Date(n.escritaEm).getTime() - new Date(n.quando).getTime()).toBeGreaterThan(60 * 60_000);
  });

  it('o reenvio que chega pela rota com o mesmo identificador também não duplica', async () => {
    const op = linha('Fase 358: a Ana pediu para ligar para a avó amanhã cedo.', minutosAtras(20));
    await push(tokens.educador, [op]);
    /* A fila apaga só o que o servidor confirmou; se a confirmação se perdeu, o
       mesmo identificador volta. A tabela não deixa dois. */
    await expect(admin.query(
      `INSERT INTO ata_note (ata_id, author_id, body, happened_at, client_op_id)
       VALUES ($1,$2,'repetida',now(),$3)`, [ids.ata, ids.educador, op.clientOpId])).rejects.toThrow();
  });

  it('a hora do aparelho no futuro ou de mais de 72 horas não entra', async () => {
    const futuro = await push(tokens.educador, [linha('Fase 358: linha com a hora de amanhã.',
      new Date(Date.now() + 24 * 3600_000).toISOString())]);
    expect(futuro.body.resultados[0].status).not.toMatch(/aplicada|duplicada/);

    const velha = await request(http).post(`/api/v1/shifts/ata/${ids.ata}/notes`).set(auth(tokens.educador))
      .send({ texto: 'Fase 358: linha de quatro dias atrás.', happenedAt: minutosAtras(4 * 24 * 60) });
    expect(velha.status).toBe(400);
    expect(velha.body.message).toMatch(/três dias/i);
  });

  it('pela rota, a linha nunca é marcada como escrita sem sinal, e o mesmo identificador não grava duas', async () => {
    const clientOpId = `fase358-${randomUUID()}`;
    const corpo = { texto: 'Fase 358: a resposta não chegou, e a tela mandou de novo.', offline: true, clientOpId };
    const r1 = await request(http).post(`/api/v1/shifts/ata/${ids.ata}/notes`).set(auth(tokens.educador)).send(corpo);
    expect(r1.status).toBe(201);
    const r2 = await request(http).post(`/api/v1/shifts/ata/${ids.ata}/notes`).set(auth(tokens.educador)).send(corpo);
    expect(r2.body.duplicada).toBe(true);
    const { rows } = await admin.query(`SELECT offline FROM ata_note WHERE client_op_id = $1`, [clientOpId]);
    expect(rows).toEqual([{ offline: false }]);
  });

  it('o identificador de outra pessoa não faz a linha sumir como já registrada', async () => {
    const clientOpId = `fase358-${randomUUID()}`;
    await push(tokens.educador, [linha('Fase 358: a linha do educador.', minutosAtras(5), clientOpId)]);
    const daCoord = await request(http).post(`/api/v1/shifts/ata/${ids.ata}/notes`).set(auth(tokens.coord))
      .send({ texto: 'Fase 358: a linha da coordenação com o mesmo identificador.', clientOpId });
    expect(daCoord.status).toBe(201);
    expect(daCoord.body.duplicada).toBeFalsy();
    const { rows: [n] } = await admin.query(`SELECT count(*)::int AS n FROM ata_note WHERE client_op_id = $1`, [clientOpId]);
    expect(n.n).toBe(2);
  });

  it('o Gestor Geral não escreve na ATA também pela fila', async () => {
    const op = linha('Fase 358: linha do Gestor Geral pela fila.', minutosAtras(5));
    const r = await push(tokens.gestor, [op]);
    expect(r.body.resultados[0].status).not.toMatch(/aplicada|duplicada/);
    const { rows: [n] } = await admin.query(`SELECT count(*)::int AS n FROM ata_note WHERE client_op_id = $1`, [op.clientOpId]);
    expect(n.n).toBe(0);
  });

  it('a ATA fechada não recebe linha nova: pela fila vira conflito, pela rota a recusa diz o caminho', async () => {
    const fechou = await request(http).post(`/api/v1/shifts/ata/${ids.ata}/close`)
      .set(auth(tokens.coord)).send({ pendencias: 'Fechada pela suíte da fase 358.' });
    expect([200, 201]).toContain(fechou.status);

    const op = linha('Fase 358: linha escrita sem sinal antes de a ATA fechar.', minutosAtras(10));
    const r = await push(tokens.educador, [op]);
    expect(r.body.resultados[0].status).toBe('conflito');
    expect(r.body.podeLimpar).not.toContain(op.clientOpId);
    const { rows: [c] } = await admin.query(
      `SELECT count(*)::int AS n FROM sync_conflict WHERE house_id = $1 AND created_at > now() - interval '1 minute'`, [ids.AI4]);
    expect(c.n).toBeGreaterThan(0);
    const { rows: [nada] } = await admin.query(
      `SELECT count(*)::int AS n FROM ata_note WHERE client_op_id = $1`, [op.clientOpId]);
    expect(nada.n).toBe(0);

    const direto = await request(http).post(`/api/v1/shifts/ata/${ids.ata}/notes`).set(auth(tokens.educador))
      .send({ texto: 'Fase 358: linha pela rota na ATA fechada.' });
    expect(direto.status).toBeGreaterThanOrEqual(400);
    expect(direto.body.message).toMatch(/fechada/i);
    expect(direto.body.message).toMatch(/adendo/i);
  });

  it('a ocorrência guardada sem sinal abre uma vez, avisa uma vez e diz que chegou depois', async () => {
    const quando = minutosAtras(80);
    const op = {
      clientOpId: `fase358-${randomUUID()}`, kind: 'incident.open', houseId: ids.AI4, happenedAt: quando,
      payload: { categoria: 'conflito_agressao', quando,
                 fato: 'Fase 358: discussão no quarto 2 às 22h, separados pela educadora, sem ferimento.',
                 medidasImediatas: 'Separados e acalmados.' },
    };
    const r1 = await push(tokens.educador, [op]);
    expect(r1.body.resultados[0].status).toBe('aplicada');
    const r2 = await push(tokens.educador, [op]);
    expect(['duplicada', 'aplicada']).toContain(r2.body.resultados[0].status);

    const { rows } = await admin.query(
      `SELECT id, offline, happened_at FROM incident WHERE client_op_id = $1`, [op.clientOpId]);
    expect(rows).toHaveLength(1);
    expect(rows[0].offline).toBe(true);

    const { rows: avisos } = await admin.query(
      `SELECT body FROM notification WHERE entity_id = $1`, [rows[0].id]);
    expect(avisos.length).toBeGreaterThan(0);
    expect(avisos.every((a: any) => /sem internet/i.test(a.body))).toBe(true);
    /* O reenvio não avisou de novo: um aviso por destinatário. */
    const { rows: [rep] } = await admin.query(
      `SELECT count(*)::int AS n FROM (SELECT user_id FROM notification WHERE entity_id = $1
         GROUP BY user_id HAVING count(*) > 1) x`, [rows[0].id]);
    expect(rep.n).toBe(0);
  });

  it('o banco recusa a linha na ATA fechada, mesmo que o servidor tenha conferido antes', async () => {
    await admin.query('BEGIN');
    try {
      await admin.query(`SELECT set_config('app.user_id', $1, true)`, [ids.educador]);
      await expect(admin.query(
        `INSERT INTO ata_note (ata_id, house_id, author_id, body, happened_at)
         VALUES ($1,$2,$3,'Fase 358: linha que passou pela conferência e chegou depois do fechamento.', now())`,
        [ids.ata, ids.AI4, ids.educador])).rejects.toThrow(/ata_fechada/);
    } finally { await admin.query('ROLLBACK'); }
  });

  it('o que não entra não deixa a fala da criança nem o código do aparelho no servidor', async () => {
    const op = {
      clientOpId: `fase358-${randomUUID()}`, kind: 'incident.open', houseId: ids.AI4,
      happenedAt: minutosAtras(30), deviceToken: 'codigo-do-aparelho-358',
      payload: { categoria: 'categoria_que_nao_existe', quando: minutosAtras(30),
                 fato: 'Fase 358: fato da ocorrência que não vai entrar.',
                 falaEspontanea: 'FALA-358-QUE-NAO-PODE-FICAR', sinaisObservados: 'SINAIS-358' },
    };
    const r = await push(tokens.educador, [op]);
    expect(r.body.resultados[0].status).toBe('conflito');
    const { rows: [fila] } = await admin.query(
      `SELECT payload::text AS p FROM offline_operation WHERE client_op_id = $1`, [op.clientOpId]);
    expect(fila.p).not.toMatch(/FALA-358|SINAIS-358/);
    const { rows: conflitos } = await admin.query(
      `SELECT version_a::text AS a FROM sync_conflict WHERE version_a #>> '{clientOpId}' = $1`, [op.clientOpId]);
    expect(conflitos).toHaveLength(1);
    expect(conflitos[0].a).not.toMatch(/FALA-358|SINAIS-358|codigo-do-aparelho-358/);
  });
});
