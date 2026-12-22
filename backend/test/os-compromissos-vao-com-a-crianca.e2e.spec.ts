/**
 * OS COMPROMISSOS VÃO COM A CRIANÇA NA TRANSFERÊNCIA (fase 398, decisão do dono em 22/12,
 * item 57(a) da pauta).
 *
 * O que esta suíte guarda, com uma transferência pedida e aceita pelas rotas de verdade:
 *  - cada data da agenda da criança fica em UMA casa: a que já passou, na de antes; a que
 *    ainda vem, na nova; nenhuma se perde e nenhuma aparece nas duas;
 *  - o corte é a hora, e não o dia; e quem já saiu de casa para a consulta volta com quem levou;
 *  - o responsável com nome só continua se atende a casa nova; senão, é do plantão;
 *  - a linha de hoje que ainda não aconteceu muda de lista, com a substituição pendente encerrada;
 *  - o compromisso da casa toda fica;
 *  - a casa nova administra o compromisso que chegou, e a de antes não.
 *
 * As horas são 00:00 e 23:59 de propósito: uma já passou e a outra ainda vem, a qualquer
 * hora em que a suíte rode.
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

function dia(n: number): string {
  const d = new Date(`${hojeNaInstituicao()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

describe('Os compromissos vão com a criança na transferência', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  const u: Record<string, string> = {};
  const c: Record<string, string> = {};
  let AI3 = '', AI4 = '', crianca = '', transferida = false, hojeId = '';
  let antes: string[] = [];
  const DE = dia(-5), ATE = dia(40), HOJE = dia(0);

  const post = (tok: string, url: string, body: any) =>
    request(http).post(`/api/v1${url}`).set({ Authorization: `Bearer ${tok}` }).send(body);
  const get = (tok: string, url: string) =>
    request(http).get(`/api/v1${url}`).set({ Authorization: `Bearer ${tok}` });
  const agenda = async (tok: string, casa: string) => {
    const r = await get(tok, `/activities/agenda?houseId=${casa}&de=${DE}&ate=${ATE}`);
    expect(r.status).toBe(200);
    return (r.body as any[]).filter((o) => Object.values(c).includes(o.compromissoId));
  };
  const chaves = (l: any[]) => l.map((o) => `${o.compromissoId} ${o.em}`).sort();
  const marcar = async (nome: string, extra: any) => {
    const r = await post(t.tecnica, '/activities/agenda', {
      houseId: AI3, personId: crianca, tipo: 'saude', titulo: `${nome} (fictício)`,
      hora: '23:59', recorrencia: 'diaria', inicio: DE, fim: ATE, ...extra,
    });
    expect(r.status).toBe(201);
    c[nome] = r.body.id;
  };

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
      educador: 'educador2.ai3@paodospobres.dev', enfermagem: 'enfermagem@paodospobres.dev',
      coord4: 'coord.ai4@paodospobres.dev', educador4: 'educador.ai4@paodospobres.dev',
    })) {
      t[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
      u[k] = (await admin.query(`SELECT id FROM app_user WHERE email = $1`, [email])).rows[0].id;
    }
    const nova = await post(t.tecnica, '/people/admission', {
      houseId: AI3,
      pessoa: { fullName: 'Criança dos Compromissos (fictícia)', birthDate: '2013-05-05' },
      acolhimento: { admittedOn: dia(-60), broughtBy: 'Conselho Tutelar',
                     provisionalReason: 'Fixture de teste, sem documentos.',
                     capacityReason: 'Fixture de teste automatizado dos compromissos.' },
      judicial: { reasonCategory: 'negligencia', determiningBody: 'vara_da_infancia' },
    });
    expect(nova.status).toBe(201);
    crianca = nova.body.personId;

    await marcar('noite', { responsavel: 'pessoa', responsavelId: u.educador });
    await marcar('madrugada', { hora: '00:00' });
    await marcar('quinzenal', { recorrencia: 'quinzenal', diasSemana: [1, 4] });
    await marcar('consulta', { recorrencia: 'unica', inicio: dia(30), hora: '09:30',
                               responsavel: 'pessoa', responsavelId: u.enfermagem });
    await marcar('jaFoi', { recorrencia: 'unica', inicio: dia(-3), hora: '09:00' });
    await marcar('jaSaiu', { recorrencia: 'unica', inicio: HOJE, horaSaida: '00:00' });
    await marcar('daCasaToda', { personId: null, tipo: 'lazer' });
    expect((await post(t.tecnica, `/activities/agenda/${c.noite}/skip`,
      { data: dia(5), motivo: 'A clínica fecha neste dia (fictício).' })).status).toBe(201);

    /* A linha de hoje, já designada ao educador da Casa 03, que pede para ser substituído. */
    const { rows: [l] } = await admin.query(
      `SELECT id FROM activity WHERE commitment_id = $1
          AND (scheduled_at AT TIME ZONE 'America/Sao_Paulo')::date = $2::date`, [c.noite, HOJE]);
    hojeId = l.id;
    expect((await post(t.educador, `/activities/${hojeId}/substitution`,
      { motivo: 'Consulta própria no horário (fictício).', reason: 'Consulta própria no horário (fictício).' })).status).toBe(201);
    antes = chaves(await agenda(t.tecnica, AI3));

    const ped = await post(t.tecnica, '/transfers',
      { personId: crianca, toHouseId: AI4, reason: 'Aproximação da família (fictício).' });
    expect(ped.status).toBe(201);
    const ac = await post(t.coord4, `/transfers/${ped.body.id}/accept`, {});
    expect(ac.status).toBe(201);
    expect(ac.body.efeitos.join(' ')).toMatch(/compromissos daqui para a frente/);
    transferida = true;
  });

  afterAll(async () => {
    /* A suíte encerra o que abriu: o compromisso diário ficaria no dia das outras suítes. */
    for (const id of Object.values(c)) {
      await admin.query(`UPDATE commitment SET active = false, canceled_at = now(), canceled_by = created_by,
                           cancel_reason = 'Fixture de teste encerrada.' WHERE id = $1`, [id]);
    }
    await admin.query(`UPDATE activity SET state = 'cancelada_externamente'
                        WHERE commitment_id = ANY($1::uuid[]) AND state IN ('agendada','aguardando_ciencia','ciente','sem_confirmacao')`,
      [Object.values(c)]);
    const r = await post(transferida ? t.coord4 : t.tecnica, `/people/${crianca}/discharge`,
      { motivo: 'Encerramento de fixture de teste' });
    expect([200, 201]).toContain(r.status);
    await app.close(); await admin.end();
  });

  it('cada data fica em uma casa só: a que passou na de antes, a que vem na nova', async () => {
    const velha = await agenda(t.tecnica, AI3);
    const nova = await agenda(t.coord4, AI4);
    expect([...chaves(velha), ...chaves(nova)].sort()).toEqual(antes);

    const datas = (l: any[], id: string) => l.filter((o) => o.compromissoId === id).map((o) => o.em).sort();
    /* 23:59 ainda vem hoje; 00:00 de hoje já foi. */
    expect(datas(velha, c.noite).pop()).toBe(dia(-1));
    expect(datas(nova, c.noite)[0]).toBe(HOJE);
    expect(datas(velha, c.madrugada).pop()).toBe(HOJE);
    expect(datas(nova, c.madrugada)[0]).toBe(dia(1));
    expect(datas(nova, c.consulta)).toEqual([dia(30)]);
    expect(datas(velha, c.jaFoi)).toEqual([dia(-3)]);
    /* Saiu de casa à meia-noite para estar lá às 23:59: volta com quem levou. */
    expect(datas(velha, c.jaSaiu)).toEqual([HOJE]);
    expect(datas(nova, c.jaSaiu)).toEqual([]);
    /* A da casa toda não se move. */
    expect(datas(nova, c.daCasaToda)).toEqual([]);
    /* A data desmarcada vai desmarcada, com o motivo. */
    const d = nova.find((o) => o.compromissoId === c.noite && o.em === dia(5));
    expect(d.desmarcada).toBe(true);
    expect(d.motivoDesmarque).toMatch(/clínica/);
  });

  it('o responsável só continua se atende a casa nova; quem saiu fica escrito', async () => {
    const v = (await get(t.coord4, `/activities/agenda/commitments?houseId=${AI4}`)).body as any[];
    expect(v.find((x) => x.id === c.noite).responsavel).toBe('Plantão do horário');
    expect(v.find((x) => x.id === c.consulta).responsavelNomeado).toBe(true);
    const { rows } = await admin.query(
      `SELECT commitment_id, former_responsible_id, from_house_id, to_house_id, changed_by
         FROM commitment_house_change WHERE commitment_id = ANY($1::uuid[])`, [Object.values(c)]);
    expect(rows.map((r) => r.commitment_id).sort())
      .toEqual([c.noite, c.madrugada, c.quinzenal, c.consulta].sort());
    const n = rows.find((r) => r.commitment_id === c.noite);
    expect(n).toMatchObject({ former_responsible_id: u.educador, from_house_id: AI3, to_house_id: AI4, changed_by: u.coord4 });
    expect(rows.find((r) => r.commitment_id === c.consulta).former_responsible_id).toBeNull();
    const { rows: aud } = await admin.query(
      `SELECT house_id FROM audit_event WHERE action = 'commitment.change_house' AND entity_id = $1`, [c.noite]);
    expect(aud).toEqual([{ house_id: AI4 }]);
  });

  it('a linha de hoje muda de lista, sem o nome da outra casa, e a substituição se encerra', async () => {
    const lista = async (tok: string, casa: string) =>
      (await get(tok, `/activities?houseId=${casa}&date=${HOJE}`)).body as any[];
    expect((await lista(t.tecnica, AI3)).some((a) => a.id === hojeId)).toBe(false);
    const a = (await lista(t.educador4, AI4)).find((x) => x.id === hojeId);
    expect(a).toBeTruthy();
    expect(a.responsavel ?? null).toBeNull();
    expect(a.estado).toBe('agendada');
    const { rows: [s] } = await admin.query(
      `SELECT status, decided_at IS NOT NULL AS decidido FROM substitution_request WHERE activity_id = $1`, [hojeId]);
    expect(s).toEqual({ status: 'cancelada', decidido: true });
    /* A designação de antes continua escrita. */
    const { rows: g } = await admin.query(
      `SELECT user_id FROM activity_assignment WHERE activity_id = $1 ORDER BY assigned_at`, [hojeId]);
    expect(g.map((x) => x.user_id)).toEqual([u.educador, null]);
    /* Gerar o dia de novo, nas duas casas, não repete a linha. */
    await post(t.tecnica, '/activities/agenda/generate', { houseId: AI3, date: HOJE });
    await post(t.coord4, '/activities/agenda/generate', { houseId: AI4, date: HOJE });
    const { rows: [n] } = await admin.query(
      `SELECT count(*)::int AS n FROM activity WHERE commitment_id = $1
          AND (scheduled_at AT TIME ZONE 'America/Sao_Paulo')::date = $2::date`, [c.noite, HOJE]);
    expect(n.n).toBe(1);
  });

  it('a casa nova administra o compromisso que chegou, e a de antes não', async () => {
    const velha = await post(t.coord, `/activities/agenda/${c.quinzenal}/cancel`, { motivo: 'Tentativa da casa de antes (fictício).' });
    expect(velha.status).toBe(403);
    const nova = await post(t.coord4, `/activities/agenda/${c.quinzenal}/cancel`, { motivo: 'O tratamento terminou (fictício).' });
    expect(nova.status).toBe(201);
  });

  it('a aplicação não escreve a mudança de casa direto', async () => {
    const { rows: [p] } = await admin.query(
      `SELECT has_table_privilege('rede_app', 'commitment_house_change', 'INSERT') AS ins,
              has_table_privilege('rede_app', 'commitment_house_change', 'UPDATE') AS upd,
              has_table_privilege('rede_app', 'commitment_house_change', 'DELETE') AS del,
              has_function_privilege('rede_app', 'app_atende_a_casa(uuid,uuid)', 'EXECUTE') AS fn`);
    expect(p).toEqual({ ins: false, upd: false, del: false, fn: false });
  });
});
