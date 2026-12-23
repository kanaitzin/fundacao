/**
 * A SAÍDA PERGUNTA DOS COMPROMISSOS (fase 401, escolhido pelo dono em 23/12, item 62(a)).
 *
 * O que esta suíte guarda, pelas rotas de verdade:
 *  - a folha da saída lista o que ainda está marcado para a criança: o compromisso da agenda e
 *    a atividade avulsa, com a próxima data; e não o que já passou nem o da casa toda;
 *  - sem uma decisão para CADA um, a saída inteira é recusada, e a criança continua na casa;
 *  - o encerrado sai da agenda dizendo só que foi na saída, sem o motivo dela, que a casa toda
 *    não lê (fase 404); o mantido continua;
 *  - o que outra pessoa registra ou marca no mesmo instante não se perde nem escapa (fase 404);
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
import { corrida } from './setup/corrida-no-banco';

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
                         cancel_reason = 'Fixture de teste encerrada.'
                        WHERE (id = ANY($1::uuid[]) OR person_id = ANY($2::uuid[])) AND active`, [meus, criancas.map((k) => k.id)]);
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

  it('o encerrado sai sem o motivo da saída, o mantido fica, e a rotina dela de hoje se encerra', async () => {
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
    expect(um(c.semanal)).toMatchObject({ active: false, cancel_reason: 'Encerrado na saída do acolhimento.' });
    expect(um(c.consulta).active).toBe(false);
    expect(um(c.audiencia).active).toBe(true);
    expect(um(c.daCasaToda).active).toBe(true);
    for (const id of [c.avulsa, daRotina]) {
      expect(await estado(id)).toMatchObject({ state: 'cancelada_externamente' });
      expect((await estado(id)).exception_note).toBe('Encerrado na saída do acolhimento.');
    }
    /* O motivo mora no episódio. No Dia, que a casa toda lê, e na auditoria, ele não aparece. */
    const { rows: [ep] } = await admin.query(
      `SELECT end_reason FROM care_episode WHERE person_id = $1 AND status = 'encerrado'`, [crianca]);
    expect(ep.end_reason).toBe('Reintegração familiar (fictício)');
    const doDia = await get(t.educador, `/activities?houseId=${AI3}&date=${HOJE}`);
    expect(doDia.status).toBe(200);
    expect(JSON.stringify(doDia.body)).toContain('Encerrado na saída do acolhimento.');
    expect(JSON.stringify(doDia.body)).not.toContain('Reintegração familiar');
    const { rows: rastro } = await admin.query(
      `SELECT detail FROM audit_event WHERE action = 'person.discharge' AND entity_id = $1`, [crianca]);
    expect(rastro).toHaveLength(1);
    expect(JSON.stringify(rastro)).not.toContain('Reintegração');
    expect(rastro[0].detail.mantidos).toEqual([c.audiencia]);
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

  const compromisso = (pessoa: string, casa: string) => ({
    sql: `INSERT INTO commitment (house_id, person_id, kind, title, start_date, end_date, time_of_day, recurrence,
                                  weekdays, created_by, updated_by)
          VALUES ($1,$2,'saude','Marcado no mesmo instante (fictício)',$3::date,$3::date,'10:00','unica','{}',
                  app_current_user(), app_current_user())`,
    params: [casa, pessoa, dia(5)] as unknown[],
  });
  const saida = `WITH decidido AS (SELECT * FROM app_encerrar_na_saida($1, '{}', '{}', 'Fixture'))
     UPDATE house_stay SET status = 'encerrada', ended_at = now(), end_reason = 'encerramento_episodio'
      WHERE person_id = $1 AND status = 'ativa' AND (SELECT count(*) FROM decidido) = 1`;

  it('o que se marca enquanto a saída se registra é recusado, e não fica cobrado da casa (fase 404)', async () => {
    const vai = await chega('Criança da Corrida da Saída');
    expect(await corrida(admin,
      { email: 'tecnica.ai3@paodospobres.dev', sql: saida, params: [vai] },
      { email: 'lider.ai3@paodospobres.dev', ...compromisso(vai, AI3) })).toMatch(/crianca_nao_esta_na_casa/);
    const { rows } = await admin.query(`SELECT 1 FROM commitment WHERE person_id = $1`, [vai]);
    expect(rows).toHaveLength(0);
    /* Pelas rotas, a recusa chega com frase. */
    const depois = await post(t.tecnica, '/activities/agenda', {
      houseId: AI3, personId: vai, tipo: 'saude', titulo: 'Consulta (fictício)', hora: '10:00',
      recorrencia: 'unica', inicio: dia(5) });
    expect(depois.status).toBe(409);
    expect(depois.body.message).toMatch(/não está mais nesta casa/);
    const urgente = await post(t.tecnica, '/activities/urgent', {
      houseId: AI3, personId: vai, title: 'Buscar (fictício)', scheduledAt: isoNaInstituicao(HOJE, '23:59'),
      reason: 'Fixture de teste.' });
    expect(urgente.status).toBe(409);
  });

  it('e o marcado um instante antes entra na pergunta (fase 404)', async () => {
    const vai = await chega('Criança da Corrida ao Contrário');
    expect(await corrida(admin,
      { email: 'lider.ai3@paodospobres.dev', ...compromisso(vai, AI3) },
      { email: 'tecnica.ai3@paodospobres.dev', sql: saida, params: [vai] })).toMatch(/compromissos_por_decidir/);
    expect(await naCasa(vai)).toBe(true);
  });

  it('o que alguém concluiu no mesmo instante continua concluído (fase 404)', async () => {
    const vai = await chega('Criança da Corrida do Registro');
    const linha = await linhaDeHoje(vai, 'Banho dela (fictício)', randomUUID());
    expect(await corrida(admin,
      { email: 'educador2.ai3@paodospobres.dev',
        sql: `UPDATE activity SET state = 'concluida_no_horario', version = version + 1 WHERE id = $1`, params: [linha] },
      { email: 'tecnica.ai3@paodospobres.dev', sql: saida, params: [vai] })).toBe('aceito');
    expect((await estado(linha)).state).toBe('concluida_no_horario');
  });

  it('a lista com um vazio dentro não dispensa a decisão (fase 404)', async () => {
    const vai = await chega('Criança da Lista Vazia');
    await admin.query(compromisso(vai, AI3).sql.replace(/app_current_user\(\)/g, '(SELECT id FROM app_user LIMIT 1)'),
      compromisso(vai, AI3).params);
    await admin.query('BEGIN');
    await admin.query(`SELECT set_config('app.user_id', (SELECT id::text FROM app_user WHERE email = 'tecnica.ai3@paodospobres.dev'), true)`);
    await expect(admin.query(`SELECT * FROM app_encerrar_na_saida($1, ARRAY[NULL]::uuid[], '{}', 'x')`, [vai]))
      .rejects.toThrow(/compromissos_por_decidir/);
    await admin.query('ROLLBACK');
  });

  it('nenhuma tabela força a política sobre a própria dona (fase 404)', async () => {
    /* Quem grava nelas é função da dona do banco. Com um dono que não seja superusuário, o FORCE
       recusaria a própria função: a transferência, a nota corrigida, o fechamento do mês. */
    const { rows } = await admin.query(
      `SELECT relname FROM pg_class WHERE relkind = 'r' AND relforcerowsecurity`);
    expect(rows).toEqual([]);
  });

  it('a aplicação não chama as funções de dentro', async () => {
    const { rows: [p] } = await admin.query(
      `SELECT has_function_privilege('rede_app', 'app_marcados_para_a_frente(uuid,uuid)', 'EXECUTE') AS a,
              has_function_privilege('rede_app', 'app_encerra_linhas_do_dia(uuid[],text)', 'EXECUTE') AS b,
              has_function_privilege('rede_app', 'app_encerra_a_rotina_dela(uuid,uuid,text)', 'EXECUTE') AS c`);
    expect(p).toEqual({ a: false, b: false, c: false });
  });
});
