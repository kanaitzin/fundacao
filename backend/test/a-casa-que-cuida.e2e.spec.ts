/**
 * A CASA NOVA É A CASA QUE CUIDA (fase 373, a revisão do banco da fase 372).
 *
 * A 372 deu à casa nova o que a casa de antes registrou, perguntando pelo conjunto
 * `app_pessoas_no_alcance`. A revisão leu esse conjunto para a criança SEM acolhimento ativo e
 * achou que ele dava:
 *  - ao Gestor Geral de OUTRA instituição, todas as crianças desacolhidas, com a internação, o
 *    diário e a gravação no diário;
 *  - à técnica de TODA casa por onde a criança passou, o que as outras casas registraram.
 * E a contagem dos relatos restritos dizia que a casa nova não abria o que ela lia.
 *
 * Esta suíte guarda, lendo como o papel da aplicação:
 *  - o Gestor Geral de outra instituição não alcança a criança desacolhida, e o da própria, sim;
 *  - depois do desacolhimento, a casa de antes lê o que ELA registrou, e não o que a última casa
 *    registrou; a última casa lê tudo;
 *  - a contagem dos restritos é o que a leitura não abre;
 *  - a lista das internações da casa nova traz a internação aberta da criança que chegou.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { hojeNaInstituicao } from '../src/kernel/common/tempo';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';
const appUrl = process.env.DATABASE_APP_URL
  ?? 'postgres://rede_app:dev-only-change-me-app@127.0.0.1:5432/rede_acolher';

function diasAtras(n: number): string {
  const d = new Date(`${hojeNaInstituicao()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

describe('A casa nova é a casa que cuida', () => {
  let app: INestApplication, http: any, admin: Client, comoApp: Client;
  const t: Record<string, string> = {};
  const u: Record<string, string> = {};
  let AI3 = '', AI4 = '', crianca = '', int3 = '', int4 = '', relato = '';
  let int4Aberta = false, int3Aberta = true;
  let outraInstituicao = '', gestorDeFora = '', gestorDaCasa = '';
  let desacolhida = false;
  const auth = (x: string) => ({ Authorization: `Bearer ${x}` });
  const post = (tok: string, url: string, body: any) =>
    request(http).post(`/api/v1${url}`).set(auth(tok)).send(body);
  const get = (tok: string, url: string) => request(http).get(`/api/v1${url}`).set(auth(tok));

  /** Uma consulta como o papel da aplicação, com a identidade de `quem`; desfeita sempre. */
  const comoQuem = async <T = any>(quem: string, sql: string, p: unknown[] = []): Promise<T[]> => {
    await comoApp.query('BEGIN');
    try {
      await comoApp.query(`SELECT set_config('app.user_id', $1, true)`, [quem]);
      return (await comoApp.query(sql, p)).rows;
    } finally {
      await comoApp.query('ROLLBACK');
    }
  };
  const internacoesDaCrianca = async (quem: string) =>
    (await comoQuem<{ id: string }>(quem,
      `SELECT id FROM hospitalization WHERE person_id = $1 ORDER BY started_at`, [crianca])).map((r) => r.id);
  const notasDaCrianca = async (quem: string) =>
    (await comoQuem<{ hospitalization_id: string }>(quem,
      `SELECT n.hospitalization_id FROM hospitalization_note n WHERE n.hospitalization_id = ANY($1::uuid[])`,
      [[int3, int4]])).map((r) => r.hospitalization_id);

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    comoApp = new Client({ connectionString: appUrl });
    await admin.connect(); await comoApp.connect();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
    http = app.getHttpServer();
    ({ rows: [{ id: AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: AI4 }] } = await admin.query(`SELECT id FROM house WHERE code='AI4'`));
    for (const [k, email] of Object.entries({
      tecnica: 'tecnica.ai3@paodospobres.dev', educador: 'educador2.ai3@paodospobres.dev',
      coord4: 'coord.ai4@paodospobres.dev',
    })) {
      t[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
      u[k] = (await admin.query(`SELECT id FROM app_user WHERE email = $1`, [email])).rows[0].id;
    }
    gestorDaCasa = (await admin.query(
      `SELECT u.id FROM app_user u JOIN house h ON h.institution_id = u.institution_id
        WHERE h.id = $1 AND u.role = 'gestor_geral' AND u.active ORDER BY u.created_at LIMIT 1`, [AI3])).rows[0].id;
    /* Outra instituição, com o Gestor Geral dela. */
    outraInstituicao = (await admin.query(
      `INSERT INTO institution (name) VALUES ('Instituição de fora da 373 (fictícia)') RETURNING id`)).rows[0].id;
    gestorDeFora = (await admin.query(
      `INSERT INTO app_user (institution_id, email, full_name, password_hash, role, active, must_change_password)
       VALUES ($1, 'gestor.de.fora.373@exemplo.dev', 'Gestor de fora da 373', 'sem-senha', 'gestor_geral', true, false)
       RETURNING id`, [outraInstituicao])).rows[0].id;

    const nova = await post(t.tecnica, '/people/admission', {
      houseId: AI3,
      pessoa: { fullName: 'Criança da Casa que Cuida (fictícia)', socialName: 'Cuida', birthDate: '2013-03-03' },
      acolhimento: { admittedOn: diasAtras(200), broughtBy: 'Conselho Tutelar',
                     provisionalReason: 'Fixture de teste, sem documentos.',
                     capacityReason: 'Fixture de teste automatizado da casa que cuida.' },
      judicial: { reasonCategory: 'negligencia', determiningBody: 'vara_da_infancia' },
    });
    expect(nova.status).toBe(201);
    crianca = nova.body.personId;

    /* A Casa 03 interna e escreve no diário; a internação segue aberta na transferência. */
    const h3 = await post(t.tecnica, '/nursing/hospitalizations', {
      personId: crianca, houseId: AI3, hospital: 'Hospital Fictício da Casa 03', motivo: 'Febre alta, observação (fictício).',
    });
    expect(h3.status).toBe(201);
    int3 = h3.body.id;
    expect((await post(t.tecnica, `/nursing/hospitalizations/${int3}/notes`,
      { tipo: 'relato', texto: 'Relato da Casa 03 (fictício).' })).status).toBe(201);

    /* Um relato restrito escrito na Casa 03 sobre a criança. */
    const testemunha = (await admin.query(`SELECT code FROM witness_option ORDER BY code LIMIT 1`)).rows[0].code;
    relato = (await admin.query(
      `INSERT INTO statement (house_id, context, entity, entity_id, person_id, author_id, witness, body, restricted)
       VALUES ($1, 'passagem', 'person', $2, $2, $3, $4, 'Relato restrito da Casa 03 (fictício).', true) RETURNING id`,
      [AI3, crianca, u.educador, testemunha])).rows[0].id;

    /* A criança passa para a Casa 04, como dono (a transferência pela tela é de outra suíte). */
    await admin.query(`UPDATE house_stay SET status = 'encerrada', ended_at = now() - interval '2 hours',
                         end_reason = 'transferencia' WHERE person_id = $1 AND status = 'ativa'`, [crianca]);
    await admin.query(`INSERT INTO house_stay (episode_id, person_id, house_id, started_at, created_by)
                       SELECT episode_id, person_id, $2, now() - interval '2 hours', $3 FROM house_stay
                        WHERE person_id = $1 ORDER BY started_at DESC LIMIT 1`, [crianca, AI4, u.coord4]);
  });

  afterAll(async () => {
    if (int3Aberta) {
      await post(t.coord4, `/nursing/hospitalizations/${int3}/close`,
        { desfecho: 'alta', observacao: 'Alta da fixture de teste.' });
    }
    if (int4Aberta) {
      await post(t.coord4, `/nursing/hospitalizations/${int4}/close`,
        { desfecho: 'alta', observacao: 'Alta da fixture de teste.' });
    }
    if (!desacolhida) {
      const r = await post(t.coord4, `/people/${crianca}/discharge`, { motivo: 'Encerramento de fixture de teste' });
      expect([200, 201]).toContain(r.status);
    }
    if (gestorDeFora) {
      await admin.query(`DELETE FROM app_user_role_period WHERE user_id = $1`, [gestorDeFora]);
      await admin.query(`DELETE FROM app_user WHERE id = $1`, [gestorDeFora]);
    }
    if (outraInstituicao) await admin.query(`DELETE FROM institution WHERE id = $1`, [outraInstituicao]);
    await app.close(); await comoApp.end(); await admin.end();
  });

  it('a contagem dos restritos é o que a leitura não abre, na casa nova', async () => {
    const lidos = await comoQuem(u.coord4, `SELECT id FROM statement WHERE id = $1`, [relato]);
    expect(lidos).toHaveLength(1);
    const [{ n }] = await comoQuem<{ n: number }>(u.coord4,
      `SELECT app_count_restricted_statements($1) AS n`, [crianca]);
    expect(n).toBe(0);
  });

  it('a casa nova vê na lista a internação aberta da criança que chegou', async () => {
    const lista = await get(t.coord4, `/nursing/hospitalizations?houseId=${AI4}`);
    expect(lista.status).toBe(200);
    expect(lista.body.map((h: any) => h.id)).toContain(int3);
    expect((await post(t.coord4, `/nursing/hospitalizations/${int3}/close`,
      { desfecho: 'alta', observacao: 'Alta registrada pela casa nova (fictício).' })).status).toBe(201);
    int3Aberta = false;

    const h4 = await post(t.coord4, '/nursing/hospitalizations', {
      personId: crianca, houseId: AI4, hospital: 'Hospital Fictício da Casa 04', motivo: 'Crise de asma (fictício).',
    });
    expect(h4.status).toBe(201);
    int4 = h4.body.id;
    int4Aberta = true;
    expect((await post(t.coord4, `/nursing/hospitalizations/${int4}/notes`,
      { tipo: 'relato', texto: 'Relato da Casa 04 (fictício).' })).status).toBe(201);
    expect((await post(t.coord4, `/nursing/hospitalizations/${int4}/close`,
      { desfecho: 'alta', observacao: 'Alta da Casa 04 (fictício).' })).status).toBe(201);
    int4Aberta = false;
  });

  it('depois do desacolhimento, a casa de antes lê só o que registrou, e a última casa lê tudo', async () => {
    const r = await post(t.coord4, `/people/${crianca}/discharge`, { motivo: 'Desacolhimento da fixture (fictício)' });
    expect([200, 201]).toContain(r.status);
    desacolhida = true;
    const internacao4 = int4;

    /* A técnica da Casa 03: a internação e o diário dela, e não os da Casa 04. */
    expect(await internacoesDaCrianca(u.tecnica)).toEqual([int3]);
    expect(await notasDaCrianca(u.tecnica)).toEqual([int3]);
    /* A coordenação da Casa 04, a última casa: as duas. */
    expect((await internacoesDaCrianca(u.coord4)).sort()).toEqual([int3, internacao4].sort());
    expect((await notasDaCrianca(u.coord4)).sort()).toEqual([int3, internacao4].sort());
    /* E a técnica da Casa 03 não grava no diário da Casa 04. */
    const grava = await post(t.tecnica, `/nursing/hospitalizations/${internacao4}/notes`,
      { tipo: 'relato', texto: 'A casa de antes tenta escrever na internação da casa nova.' });
    expect(grava.status).not.toBe(201);
  });

  it('o Gestor Geral de outra instituição não alcança a criança desacolhida, e o da própria, sim', async () => {
    expect(desacolhida).toBe(true);
    expect(await internacoesDaCrianca(gestorDeFora)).toEqual([]);
    expect(await notasDaCrianca(gestorDeFora)).toEqual([]);
    const [fora] = await comoQuem<{ pessoa: boolean; conjunto: boolean }>(gestorDeFora,
      `SELECT app_person_in_scope($1) AS pessoa,
              $1 IN (SELECT app_pessoas_no_alcance()) AS conjunto`, [crianca]);
    expect(fora).toEqual({ pessoa: false, conjunto: false });
    const [daCasa] = await comoQuem<{ pessoa: boolean; conjunto: boolean }>(gestorDaCasa,
      `SELECT app_person_in_scope($1) AS pessoa,
              $1 IN (SELECT app_pessoas_no_alcance()) AS conjunto`, [crianca]);
    expect(daCasa).toEqual({ pessoa: true, conjunto: true });
    expect((await internacoesDaCrianca(gestorDaCasa)).length).toBe(2);
  });
});
