/**
 * A SAÍDA PERGUNTA DOS COMPROMISSOS (fase 401, escolhido pelo dono em 23/12, item 62(a)).
 *
 * O que esta suíte guarda, pelas rotas de verdade:
 *  - a folha da saída lista o que ainda está marcado para a criança: o compromisso da agenda e
 *    a atividade avulsa, com a próxima data; e não o que já passou nem o da casa toda;
 *  - sem uma decisão para CADA um, a saída inteira é recusada, e a criança continua na casa;
 *  - o encerrado sai da agenda com o motivo da saída; o mantido continua;
 *  - a linha de hoje da rotina que era só dela se encerra junto, na saída e na transferência;
 *  - quem não registra saída e quem é de outra casa não leem a lista;
 *  - as funções de dentro não se chamam pela aplicação.
 *
 * As horas são 00:00 e 23:59 de propósito: uma já passou e a outra ainda vem, a qualquer hora.
 */
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { hojeNaInstituicao, isoNaInstituicao } from '../src/kernel/common/tempo';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

function dia(n: number): string {
  const d = new Date(`${hojeNaInstituicao()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

describe('A saída pergunta dos compromissos', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  const c: Record<string, string> = {};
  const criancas: { id: string; casa: string; fora?: boolean }[] = [];
  let AI3 = '', AI4 = '', crianca = '';
  const HOJE = dia(0);

  const post = (tok: string, url: string, body: any) =>
    request(http).post(`/api/v1${url}`).set({ Authorization: `Bearer ${tok}` }).send(body);
  const get = (tok: string, url: string) =>
    request(http).get(`/api/v1${url}`).set({ Authorization: `Bearer ${tok}` });
  const chega = async (nome: string) => {
    const nova = await post(t.tecnica, '/people/admission', {
      houseId: AI3,
      pessoa: { fullName: `${nome} (fictícia)`, birthDate: '2013-05-05' },
      acolhimento: { admittedOn: dia(-60), broughtBy: 'Conselho Tutelar',
                     provisionalReason: 'Fixture de teste, sem documentos.',
                     capacityReason: 'Fixture de teste automatizado da saída.' },
      judicial: { reasonCategory: 'negligencia', determiningBody: 'vara_da_infancia' },
    });
    expect(nova.status).toBe(201);
    criancas.push({ id: nova.body.personId, casa: AI3 });
    return nova.body.personId as string;
  };
  const marcar = async (nome: string, extra: any = {}) => {
    const r = await post(t.tecnica, '/activities/agenda', {
      houseId: AI3, personId: crianca, tipo: 'saude', titulo: `${nome} (fictício)`,
      hora: '23:59', recorrencia: 'unica', inicio: dia(10), ...extra,
    });
    expect(r.status).toBe(201);
    c[nome] = r.body.id;
  };
  /** Uma linha de hoje às 23:59, de item da rotina ou avulsa. */
  const linhaDeHoje = async (pessoa: string, titulo: string, item: string | null) => (await admin.query(
    `INSERT INTO activity (house_id, person_id, routine_item_id, kind, title, scheduled_at)
     VALUES ($1,$2,$3,'saude',$4,$5) RETURNING id`,
    [AI3, pessoa, item, titulo, isoNaInstituicao(HOJE, '23:59')])).rows[0].id as string;
  const estado = async (id: string) => (await admin.query(
    `SELECT state, exception_note FROM activity WHERE id = $1`, [id])).rows[0];
  const naCasa = async (pessoa: string) => (await admin.query(
    `SELECT 1 FROM house_stay WHERE person_id = $1 AND status = 'ativa'`, [pessoa])).rowCount === 1;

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
      tecnica: 'tecnica.ai3@paodospobres.dev', educador: 'educador2.ai3@paodospobres.dev',
      coord4: 'coord.ai4@paodospobres.dev',
    })) {
      t[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
      expect(t[k]).toBeTruthy();
    }
    crianca = await chega('Criança da Saída Perguntada');
    await marcar('semanal', { recorrencia: 'semanal', diasSemana: [0, 1, 2, 3, 4, 5, 6], inicio: dia(-7), fim: dia(60) });
    await marcar('consulta');
    await marcar('audiencia', { tipo: 'outro', inicio: dia(20), hora: '14:00' });
    await marcar('jaFoi', { inicio: dia(-3), hora: '09:00' });
    await marcar('daCasaToda', { personId: null, tipo: 'lazer' });
    c.avulsa = await linhaDeHoje(crianca, 'Buscar o óculos (fictício)', null);
  });

  afterAll(async () => {
    const meus = Object.values(c);
    /* A linha "da rotina" desta suíte não nasceu de rotina nenhuma: sem o item inventado, a
       `operacao` não a conta como o dia já gerado da Casa 03. */
    await admin.query(`UPDATE activity SET routine_item_id = NULL WHERE person_id = ANY($1::uuid[])`,
      [criancas.map((k) => k.id)]);
    await admin.query(`UPDATE commitment SET active = false, canceled_at = now(), canceled_by = created_by,
                         cancel_reason = 'Fixture de teste encerrada.' WHERE id = ANY($1::uuid[]) AND active`, [meus]);
    await admin.query(`UPDATE activity SET state = 'cancelada_externamente'
                        WHERE (person_id = ANY($1::uuid[]) OR commitment_id = ANY($2::uuid[]))
                          AND state IN ('agendada','aguardando_ciencia','ciente','sem_confirmacao')`,
      [criancas.map((k) => k.id), meus]);
    for (const k of criancas) {
      if (!(await naCasa(k.id))) continue;
      const r = await post(k.casa === AI3 ? t.tecnica : t.coord4, `/people/${k.id}/discharge`,
        { motivo: 'Encerramento de fixture de teste' });
      expect([200, 201]).toContain(r.status);
    }
    await app.close(); await admin.end();
  });

  it('a folha lista o que ainda está marcado para ela, com a próxima data', async () => {
    const r = await get(t.tecnica, `/activities/agenda/saida/${crianca}`);
    expect(r.status).toBe(200);
    expect(r.body.map((x: any) => x.id).sort())
      .toEqual([c.semanal, c.consulta, c.audiencia, c.avulsa].sort());
    const um = (id: string) => r.body.find((x: any) => x.id === id);
    expect(um(c.semanal)).toMatchObject({ proxima: HOJE, hora: '23:59', recorrencia: 'semanal', ate: dia(60) });
    expect(um(c.consulta)).toMatchObject({ origem: 'compromisso', proxima: dia(10) });
    expect(um(c.avulsa)).toMatchObject({ origem: 'atividade', proxima: HOJE, hora: '23:59' });
  });

  it('quem não registra saída e quem é de outra casa não leem a lista', async () => {
    expect((await get(t.educador, `/activities/agenda/saida/${crianca}`)).status).toBe(403);
    expect((await get(t.coord4, `/activities/agenda/saida/${crianca}`)).status).toBe(404);
  });

  it('sem uma decisão para cada um, a saída inteira é recusada', async () => {
    const motivo = 'Reintegração familiar (fictício)';
    const nada = await post(t.tecnica, `/people/${crianca}/discharge`, { motivo });
    expect(nada.status).toBe(409);
    expect(nada.body.message).toMatch(/diga, em cada um/);
    const falta = await post(t.tecnica, `/people/${crianca}/discharge`,
      { motivo, encerrar: [c.semanal, c.consulta], manter: [c.audiencia] });
    expect(falta.status).toBe(409);
    const asDuas = await post(t.tecnica, `/people/${crianca}/discharge`,
      { motivo, encerrar: [c.semanal, c.consulta, c.avulsa, c.audiencia], manter: [c.audiencia] });
    expect(asDuas.status).toBe(409);
    for (const encerrar of ['tudo', ['x'], [1], { a: 1 }]) {
      expect((await post(t.tecnica, `/people/${crianca}/discharge`, { motivo, encerrar })).status).toBe(400);
    }
    expect(await naCasa(crianca)).toBe(true);
    const { rows } = await admin.query(
      `SELECT id FROM commitment WHERE id = ANY($1::uuid[]) AND active`, [[c.semanal, c.consulta, c.audiencia]]);
    expect(rows).toHaveLength(3);
  });

  it('o encerrado sai com o motivo, o mantido fica, e a rotina dela de hoje se encerra', async () => {
    const daRotina = await linhaDeHoje(crianca, 'Banho dela (fictício)', randomUUID());
    const r = await post(t.tecnica, `/people/${crianca}/discharge`, {
      motivo: 'Reintegração familiar (fictício)',
      encerrar: [c.semanal, c.consulta, c.avulsa], manter: [c.audiencia] });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ compromissosEncerrados: 3, compromissosMantidos: 1 });
    expect(await naCasa(crianca)).toBe(false);

    const { rows } = await admin.query(
      `SELECT id, active, cancel_reason FROM commitment WHERE id = ANY($1::uuid[])`,
      [[c.semanal, c.consulta, c.audiencia, c.daCasaToda]]);
    const um = (id: string) => rows.find((x) => x.id === id);
    expect(um(c.semanal)).toMatchObject({ active: false, cancel_reason: 'Saída do acolhimento: Reintegração familiar (fictício)' });
    expect(um(c.consulta).active).toBe(false);
    expect(um(c.audiencia).active).toBe(true);
    expect(um(c.daCasaToda).active).toBe(true);
    for (const id of [c.avulsa, daRotina]) {
      expect(await estado(id)).toMatchObject({ state: 'cancelada_externamente' });
      expect((await estado(id)).exception_note).toMatch(/^Saída do acolhimento/);
    }
    /* A linha de hoje do compromisso semanal, que a agenda já tinha posto no Dia. */
    const { rows: hoje } = await admin.query(
      `SELECT state FROM activity WHERE commitment_id = $1 AND scheduled_at > now()`, [c.semanal]);
    expect(hoje.every((x) => x.state === 'cancelada_externamente')).toBe(true);

    const agenda = await get(t.tecnica, `/activities/agenda?houseId=${AI3}&de=${HOJE}&ate=${dia(40)}`);
    const ids = new Set((agenda.body as any[]).map((o) => o.compromissoId));
    expect([ids.has(c.semanal), ids.has(c.consulta), ids.has(c.audiencia)]).toEqual([false, false, true]);

    const { rows: aud } = await admin.query(
      `SELECT entity_id FROM audit_event WHERE action = 'commitment.cancel' AND house_id = $1
          AND detail->>'naSaida' = 'true' AND detail->>'personId' = $2`, [AI3, crianca]);
    expect(aud.map((x) => x.entity_id).sort()).toEqual([c.semanal, c.consulta].sort());
  });

  it('quem não tem nada marcado sai como sempre', async () => {
    const outra = await chega('Criança Sem Agenda');
    expect((await get(t.tecnica, `/activities/agenda/saida/${outra}`)).body).toEqual([]);
    expect((await post(t.tecnica, `/people/${outra}/discharge`, { motivo: 'Determinação judicial (fictício)' })).status).toBe(201);
  });

  it('na transferência, a linha de hoje da rotina dela não fica cobrada na casa de antes', async () => {
    const vai = await chega('Criança que Muda de Casa');
    const linha = await linhaDeHoje(vai, 'Leitura antes de dormir (fictício)', randomUUID());
    const ped = await post(t.tecnica, '/transfers',
      { personId: vai, toHouseId: AI4, reason: 'Aproximação da família (fictício).' });
    expect(ped.status).toBe(201);
    expect((await post(t.coord4, `/transfers/${ped.body.id}/accept`, {})).status).toBe(201);
    criancas.find((k) => k.id === vai)!.casa = AI4;
    expect(await estado(linha)).toEqual({ state: 'cancelada_externamente', exception_note: 'A criança mudou de casa.' });
  });

  it('a aplicação não chama as funções de dentro', async () => {
    const { rows: [p] } = await admin.query(
      `SELECT has_function_privilege('rede_app', 'app_marcados_para_a_frente(uuid,uuid)', 'EXECUTE') AS a,
              has_function_privilege('rede_app', 'app_encerra_linhas_do_dia(uuid[],text)', 'EXECUTE') AS b,
              has_function_privilege('rede_app', 'app_encerra_a_rotina_dela(uuid,uuid,text)', 'EXECUTE') AS c`);
    expect(p).toEqual({ a: false, b: false, c: false });
  });
});
