/**
 * O DIÁRIO AUTORIZADO, E A CASA NOVA VÊ TUDO O QUE É DA CRIANÇA (fase 372, decisões do dono em
 * 11/12, item 59 da pauta).
 *
 * O que esta suíte guarda:
 *  - o educador lê o diário da internação quando a técnica ou a coordenação o autorizam, por
 *    internação; autorizar é para ler, não para escrever; tirar pede o motivo e a linha fica;
 *  - só a técnica e a coordenação autorizam, e só educador é autorizado;
 *  - na transferência, a casa nova lê a internação, o diário e as ocorrências da casa de antes,
 *    inteiras, com quem estava; e a história da criança gerada pela casa nova os leva;
 *  - o educador da casa de antes deixa de ler a internação de quem saiu.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { hojeNaInstituicao, isoNaInstituicao } from '../src/kernel/common/tempo';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

function diasAtras(n: number): string {
  const d = new Date(`${hojeNaInstituicao()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

describe('O diário autorizado, e a casa nova vê tudo o que é da criança', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  const u: Record<string, string> = {};
  let AI3 = '', AI4 = '', crianca = '', internacao = '', ocorrencia = '', leitor = '';
  let transferida = false, encerrada = false;
  const INGRESSO = diasAtras(120);
  const auth = (x: string) => ({ Authorization: `Bearer ${x}` });
  const post = (tok: string, url: string, body: any) =>
    request(http).post(`/api/v1${url}`).set(auth(tok)).send(body);
  const get = (tok: string, url: string) => request(http).get(`/api/v1${url}`).set(auth(tok));

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
    http = app.getHttpServer();
    ({ rows: [{ id: AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: AI4 }] } = await admin.query(`SELECT id FROM house WHERE code='AI4'`));
    for (const [k, email] of Object.entries({
      tecnica: 'tecnica.ai3@paodospobres.dev', coord: 'coord.ai3@paodospobres.dev',
      lider: 'lider.ai3@paodospobres.dev', educador: 'educador2.ai3@paodospobres.dev',
      coord4: 'coord.ai4@paodospobres.dev', educador4: 'educador.ai4@paodospobres.dev',
    })) {
      t[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
      u[k] = (await admin.query(`SELECT id FROM app_user WHERE email = $1`, [email])).rows[0].id;
    }
    const nova = await post(t.tecnica, '/people/admission', {
      houseId: AI3,
      pessoa: { fullName: 'Criança do Diário Autorizado (fictícia)', socialName: 'Diário', birthDate: '2014-04-04' },
      acolhimento: { admittedOn: INGRESSO, broughtBy: 'Conselho Tutelar',
                     provisionalReason: 'Fixture de teste, sem documentos.',
                     capacityReason: 'Fixture de teste automatizado do diário autorizado.' },
      judicial: { reasonCategory: 'negligencia', determiningBody: 'vara_da_infancia' },
    });
    expect(nova.status).toBe(201);
    crianca = nova.body.personId;
    const h = await post(t.tecnica, '/nursing/hospitalizations', {
      personId: crianca, houseId: AI3, hospital: 'Hospital Fictício do Diário',
      motivo: 'Crise respiratória, internada para observação (fictício).',
    });
    expect(h.status).toBe(201);
    internacao = h.body.id;
    expect((await post(t.tecnica, `/nursing/hospitalizations/${internacao}/notes`, {
      tipo: 'relato', texto: 'Dormiu bem, a mãe ligou à tarde (fictício).',
    })).status).toBe(201);
    const oc = await post(t.lider, '/incidents', {
      houseId: AI3, categoria: 'desorganizacao_relevante', quando: isoNaInstituicao(diasAtras(10), '21:00'),
      acolhidos: [crianca], fato: 'Ocorrência da casa de antes, que a casa nova passa a ler (fictício).',
      presentes: 'Outra criança da casa de antes (fictício)',
    });
    expect(oc.status).toBe(201);
    ocorrencia = oc.body.id;
  });

  afterAll(async () => {
    if (!encerrada) {
      const f = await post(t.tecnica, `/nursing/hospitalizations/${internacao}/close`,
        { desfecho: 'alta', observacao: 'Alta da fixture de teste.' });
      expect(f.status).toBe(201);
    }
    const r = await post(transferida ? t.coord4 : t.tecnica, `/people/${crianca}/discharge`,
      { motivo: 'Encerramento de fixture de teste' });
    expect([200, 201]).toContain(r.status);
    await app.close(); await admin.end();
  });

  it('o educador autorizado lê o diário desta internação, e não escreve nele', async () => {
    const antes = await get(t.educador, `/nursing/hospitalizations/${internacao}`);
    expect(antes.status).toBe(200);
    expect(antes.body.leODiario).toBe(false);
    expect(antes.body.diario).toEqual([]);

    const a = await post(t.tecnica, `/nursing/hospitalizations/${internacao}/leitores`, { userId: u.educador });
    expect(a.status).toBe(201);
    leitor = a.body.id;
    /* Autorizar de novo a mesma pessoa não cria outra linha. */
    expect((await post(t.coord, `/nursing/hospitalizations/${internacao}/leitores`, { userId: u.educador })).body.id).toBe(leitor);

    const depois = await get(t.educador, `/nursing/hospitalizations/${internacao}`);
    expect(depois.body.leODiario).toBe(true);
    expect(depois.body.diario.map((n: any) => n.texto)).toContain('Dormiu bem, a mãe ligou à tarde (fictício).');
    const escreve = await post(t.educador, `/nursing/hospitalizations/${internacao}/notes`,
      { tipo: 'relato', texto: 'O autorizado tenta escrever, e não escreve.' });
    expect(escreve.status).not.toBe(201);

    const daTecnica = await get(t.tecnica, `/nursing/hospitalizations/${internacao}`);
    expect(daTecnica.body.leitoresDoDiario.map((l: any) => l.userId)).toEqual([u.educador]);
  });

  it('só a técnica e a coordenação autorizam, só educador é autorizado, e tirar pede o motivo', async () => {
    expect((await post(t.lider, `/nursing/hospitalizations/${internacao}/leitores`, { userId: u.educador })).status).toBe(403);
    expect((await post(t.tecnica, `/nursing/hospitalizations/${internacao}/leitores`, { userId: u.lider })).status).toBe(400);
    expect((await post(t.coord4, `/nursing/hospitalizations/${internacao}/leitores`, { userId: u.educador4 })).status).toBe(404);

    expect((await post(t.tecnica, `/nursing/hospitalizations/leitores/${leitor}/tirar`, { motivo: 'ok' })).status).toBe(400);
    expect((await post(t.tecnica, `/nursing/hospitalizations/leitores/${leitor}/tirar`,
      { motivo: 'A criança voltou e o plantão já sabe o que precisa.' })).status).toBe(201);
    const depois = await get(t.educador, `/nursing/hospitalizations/${internacao}`);
    expect(depois.body.leODiario).toBe(false);
    expect(depois.body.diario).toEqual([]);
    /* A linha fica, com quem tirou e o motivo. */
    const { rows: [l] } = await admin.query(
      `SELECT revoked_at IS NOT NULL AS tirada, revoke_reason FROM hospitalization_diary_reader WHERE id = $1`, [leitor]);
    expect(l).toEqual({ tirada: true, revoke_reason: 'A criança voltou e o plantão já sabe o que precisa.' });
  });

  it('na transferência, a casa nova lê a internação, o diário e a ocorrência inteira da casa de antes', async () => {
    /* Antes, a Casa 04 não lê nada. */
    expect((await get(t.coord4, `/nursing/hospitalizations/${internacao}`)).status).toBe(404);
    expect((await get(t.coord4, `/incidents/${ocorrencia}`)).status).toBe(404);

    /* A criança passa para a Casa 04, como dono (a transferência pela tela é de outra suíte). */
    await admin.query(`UPDATE house_stay SET status = 'encerrada', ended_at = now() - interval '1 hour',
                         end_reason = 'transferencia' WHERE person_id = $1 AND status = 'ativa'`, [crianca]);
    await admin.query(`INSERT INTO house_stay (episode_id, person_id, house_id, started_at, created_by)
                       SELECT episode_id, person_id, $2, now() - interval '1 hour', $3 FROM house_stay
                        WHERE person_id = $1 ORDER BY started_at DESC LIMIT 1`, [crianca, AI4, u.coord4]);
    transferida = true;

    const int = await get(t.coord4, `/nursing/hospitalizations/${internacao}`);
    expect(int.status).toBe(200);
    expect(int.body.leODiario).toBe(true);
    expect(int.body.diario.map((n: any) => n.texto)).toContain('Dormiu bem, a mãe ligou à tarde (fictício).');
    const oc = await get(t.coord4, `/incidents/${ocorrencia}`);
    expect(oc.status).toBe(200);
    expect(JSON.stringify(oc.body)).toContain('Outra criança da casa de antes (fictício)');

    /* O educador da casa nova lê a internação (sem o diário); o da casa de antes deixa de ler. */
    const ed4 = await get(t.educador4, `/nursing/hospitalizations/${internacao}`);
    expect(ed4.status).toBe(200);
    expect(ed4.body.leODiario).toBe(false);
    expect((await get(t.educador, `/nursing/hospitalizations/${internacao}`)).status).toBe(404);
    /* A técnica da casa de antes continua lendo o que a casa registrou. */
    expect((await get(t.tecnica, `/nursing/hospitalizations/${internacao}`)).status).toBe(200);

    const f = await post(t.coord4, `/nursing/hospitalizations/${internacao}/close`,
      { desfecho: 'alta', observacao: 'Alta registrada pela casa nova (fictício).' });
    expect(f.status).toBe(201);
    encerrada = true;
  });

  it('a história gerada pela casa nova leva a internação e a ocorrência da casa de antes', async () => {
    const p = await post(t.coord4, '/reports/historia/previa', { personId: crianca });
    expect(p.status).toBe(201);
    expect(p.body.registros.some((r: any) => r.chave === `ocorrencia:${ocorrencia}`)).toBe(true);
    expect(p.body.registros.some((r: any) => r.chave === `internacao:${internacao}`)).toBe(true);
    const g = await post(t.coord4, '/reports', {
      kind: 'historia', personId: crianca, de: p.body.de, ate: p.body.ate,
      finalidade: 'Suíte da casa nova que vê tudo (fictício)',
    });
    expect(g.status).toBe(201);
    const v = await post(t.coord4, `/reports/${g.body.id}/preview`, {});
    const tudo = (v.body.secoes as { paragrafos?: string[] }[]).map((s) => (s.paragrafos ?? []).join('\n')).join('\n');
    expect(tudo).toContain('Ocorrência da casa de antes, que a casa nova passa a ler (fictício).');
    expect(tudo).toContain('Dormiu bem, a mãe ligou à tarde (fictício).');
    expect(tudo).not.toMatch(/Podem faltar registros/);
  });
});
