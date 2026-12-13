/**
 * AS QUATRO ESCOLHAS DA REVISÃO DA 373 (fase 375, respondidas pelo dono em 13/12).
 *
 * O que esta suíte guarda:
 *  - o acompanhante da internação grava no diário só dentro do período dele, do dia de
 *    começo até a véspera do fim; terminado o período, continua lendo, e a recusa diz a
 *    data (nursing/1795 e 1798);
 *  - na transferência, o período de quem acompanhava pela casa de antes termina no dia
 *    (nursing/1798);
 *  - a leitura do diário pelo educador autorizado vai à auditoria, com a casa e sem conteúdo;
 *  - na transferência, a casa nova lê também a parte protegida da ocorrência e a síntese
 *    (incidents/1796);
 *  - a internação aberta de quem saiu deixa a lista da casa de antes e entra na da nova;
 *  - depois da transferência, a casa de antes só lê: quem registra, designa o acompanhante
 *    e dá a alta é a casa onde a criança está (nursing/1800, decidido pelo dono em 13/12);
 *  - a alta fecha o período de quem acompanhava, e a volta à mesma casa não o fecha (1800);
 *  - a aplicação não muda a ocorrência por fora das funções (incidents/1801).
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

describe('As quatro escolhas da revisão da 373', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  const u: Record<string, string> = {};
  let AI3 = '', AI4 = '', crianca = '', internacao = '', ocorrencia = '';
  let transferida = false, altaDada = false;
  const FALA = 'Disse que não queria voltar para o quarto (fictício).';
  const SINTESE = 'Síntese técnica da casa de antes (fictício).';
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
      tecnica: 'tecnica.ai3@paodospobres.dev', lider: 'lider.ai3@paodospobres.dev',
      acompanhante: 'educador.ai3@paodospobres.dev', autorizado: 'educador2.ai3@paodospobres.dev',
      coord4: 'coord.ai4@paodospobres.dev', educador4: 'educador.ai4@paodospobres.dev',
    })) {
      t[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
      u[k] = (await admin.query(`SELECT id FROM app_user WHERE email = $1`, [email])).rows[0].id;
    }
    const nova = await post(t.tecnica, '/people/admission', {
      houseId: AI3,
      pessoa: { fullName: 'Criança das Escolhas da Revisão (fictícia)', socialName: 'Escolhas', birthDate: '2013-03-03' },
      acolhimento: { admittedOn: diasAtras(90), broughtBy: 'Conselho Tutelar',
                     provisionalReason: 'Fixture de teste, sem documentos.',
                     capacityReason: 'Fixture de teste automatizado das escolhas da revisão.' },
      judicial: { reasonCategory: 'negligencia', determiningBody: 'vara_da_infancia' },
    });
    expect(nova.status).toBe(201);
    crianca = nova.body.personId;
    const h = await post(t.tecnica, '/nursing/hospitalizations', {
      personId: crianca, houseId: AI3, hospital: 'Hospital Fictício das Escolhas',
      motivo: 'Febre alta, internada para observação (fictício).',
    });
    expect(h.status).toBe(201);
    internacao = h.body.id;
    expect((await post(t.tecnica, `/nursing/hospitalizations/${internacao}/notes`, {
      tipo: 'relato', texto: 'Comeu pouco e dormiu cedo (fictício).',
    })).status).toBe(201);
    const oc = await post(t.lider, '/incidents', {
      houseId: AI3, categoria: 'desorganizacao_relevante', quando: isoNaInstituicao(diasAtras(5), '20:00'),
      acolhidos: [crianca], fato: 'Ocorrência com parte protegida, da casa de antes (fictício).',
      falaEspontanea: FALA,
    });
    expect(oc.status).toBe(201);
    ocorrencia = oc.body.id;
    expect((await post(t.tecnica, `/incidents/${ocorrencia}/synthesis`, { texto: SINTESE })).status).toBe(201);
  });

  afterAll(async () => {
    if (!altaDada) {
      const f = await post(transferida ? t.coord4 : t.tecnica, `/nursing/hospitalizations/${internacao}/close`,
        { desfecho: 'alta', observacao: 'Alta da fixture de teste.' });
      expect(f.status).toBe(201);
    }
    const r = await post(transferida ? t.coord4 : t.tecnica, `/people/${crianca}/discharge`,
      { motivo: 'Encerramento de fixture de teste' });
    expect([200, 201]).toContain(r.status);
    await app.close(); await admin.end();
  });

  it('o acompanhante grava só dentro do período dele, e depois continua lendo', async () => {
    expect((await post(t.tecnica, `/nursing/hospitalizations/${internacao}/companion`,
      { userId: u.acompanhante, de: diasAtras(3) })).status).toBe(201);

    /* Marcado para começar amanhã, ainda não grava. */
    await admin.query(`UPDATE hospitalization_companion SET from_date = $2::date
                        WHERE hospitalization_id = $1 AND user_id = $3`, [internacao, diasAtras(-1), u.acompanhante]);
    expect((await get(t.acompanhante, `/nursing/hospitalizations/${internacao}`)).body.podeEscrever).toBe(false);
    expect((await post(t.acompanhante, `/nursing/hospitalizations/${internacao}/notes`,
      { tipo: 'relato', texto: 'Escrito antes do começo do período.' })).status).toBe(403);
    await admin.query(`UPDATE hospitalization_companion SET from_date = $2::date
                        WHERE hospitalization_id = $1 AND user_id = $3`, [internacao, diasAtras(3), u.acompanhante]);

    const durante = await get(t.acompanhante, `/nursing/hospitalizations/${internacao}`);
    expect(durante.body.podeEscrever).toBe(true);
    expect((await post(t.acompanhante, `/nursing/hospitalizations/${internacao}/notes`,
      { tipo: 'relato', texto: 'Escrito no período do acompanhamento (fictício).' })).status).toBe(201);

    /* O período termina hoje, como na troca de acompanhante: no dia da troca, quem sai já
       não grava. */
    await admin.query(`UPDATE hospitalization_companion SET to_date = $2::date
                        WHERE hospitalization_id = $1 AND user_id = $3`, [internacao, diasAtras(0), u.acompanhante]);
    const recusa = await post(t.acompanhante, `/nursing/hospitalizations/${internacao}/notes`,
      { tipo: 'relato', texto: 'Escrito depois do fim do período.' });
    expect(recusa.status).toBe(403);
    expect(recusa.body.message).toContain(diasAtras(0).split('-').reverse().join('/'));
    expect((await post(t.acompanhante, `/nursing/hospitalizations/${internacao}/medications`,
      { medicamento: 'Dipirona', dose: '1 comprimido' })).status).toBe(403);
    const depois = await get(t.acompanhante, `/nursing/hospitalizations/${internacao}`);
    expect(depois.status).toBe(200);
    expect(depois.body.podeEscrever).toBe(false);
    expect(depois.body.diario.map((n: any) => n.texto)).toContain('Escrito no período do acompanhamento (fictício).');
  });

  it('a leitura do diário pelo educador autorizado vai à auditoria, sem o conteúdo', async () => {
    expect((await post(t.tecnica, `/nursing/hospitalizations/${internacao}/leitores`,
      { userId: u.autorizado })).status).toBe(201);
    const antes = (await admin.query(
      `SELECT count(*)::int AS n FROM audit_event WHERE action = 'internacao.diario.lido' AND entity_id = $1`,
      [internacao])).rows[0].n;
    const v = await get(t.autorizado, `/nursing/hospitalizations/${internacao}`);
    expect(v.body.leODiario).toBe(true);
    expect(v.body.podeEscrever).toBe(false);
    const { rows } = await admin.query(
      `SELECT actor_id, house_id, detail::text AS detalhe FROM audit_event
        WHERE action = 'internacao.diario.lido' AND entity_id = $1 ORDER BY at`, [internacao]);
    expect(rows.length).toBe(antes + 1);
    const l = rows[rows.length - 1];
    expect(l.actor_id).toBe(u.autorizado);
    expect(l.house_id).toBe(AI3);
    expect(l.detalhe).not.toContain('Comeu pouco');
    /* A técnica abrindo não é a leitura autorizada: não conta. */
    await get(t.tecnica, `/nursing/hospitalizations/${internacao}`);
    expect((await admin.query(
      `SELECT count(*)::int AS n FROM audit_event WHERE action = 'internacao.diario.lido' AND entity_id = $1`,
      [internacao])).rows[0].n).toBe(antes + 1);
  });

  it('na transferência, a casa nova lê a parte protegida e a síntese, e a lista muda de casa', async () => {
    const lista = async (tok: string, casa: string) =>
      ((await get(tok, `/nursing/hospitalizations?houseId=${casa}`)).body as any[]).map((h) => h.id);
    expect(await lista(t.tecnica, AI3)).toContain(internacao);
    /* O acompanhante da casa de antes volta a acompanhar, sem data de fim. */
    await admin.query(`UPDATE hospitalization_companion SET to_date = NULL
                        WHERE hospitalization_id = $1 AND user_id = $2`, [internacao, u.acompanhante]);
    expect((await get(t.acompanhante, `/nursing/hospitalizations/${internacao}`)).body.podeEscrever).toBe(true);

    await admin.query(`UPDATE house_stay SET status = 'encerrada', ended_at = now() - interval '1 hour',
                         end_reason = 'transferencia' WHERE person_id = $1 AND status = 'ativa'`, [crianca]);
    await admin.query(`INSERT INTO house_stay (episode_id, person_id, house_id, started_at, created_by)
                       SELECT episode_id, person_id, $2, now() - interval '1 hour', $3 FROM house_stay
                        WHERE person_id = $1 ORDER BY started_at DESC LIMIT 1`, [crianca, AI4, u.coord4]);
    transferida = true;

    /* A transferência fecha o período dele no dia: continua lendo, não grava. */
    const { rows: [periodo] } = await admin.query(
      `SELECT to_date::text AS ate FROM hospitalization_companion
        WHERE hospitalization_id = $1 AND user_id = $2`, [internacao, u.acompanhante]);
    expect(periodo.ate).toBe(hojeNaInstituicao());
    const leitura = await get(t.acompanhante, `/nursing/hospitalizations/${internacao}`);
    expect(leitura.status).toBe(200);
    expect(leitura.body.podeEscrever).toBe(false);
    expect((await post(t.acompanhante, `/nursing/hospitalizations/${internacao}/notes`,
      { tipo: 'relato', texto: 'Escrito depois da transferência.' })).status).toBe(403);

    const oc = await get(t.coord4, `/incidents/${ocorrencia}`);
    expect(oc.status).toBe(200);
    expect(oc.body.protegido?.falaEspontanea).toBe(FALA);
    expect(oc.body.sinteses.map((s: any) => s.texto)).toContain(SINTESE);

    expect(await lista(t.tecnica, AI3)).not.toContain(internacao);
    expect(await lista(t.coord4, AI4)).toContain(internacao);
    /* A casa de antes continua lendo o que registrou, pelo registro, e não grava mais. */
    const deAntes = await get(t.tecnica, `/nursing/hospitalizations/${internacao}`);
    expect(deAntes.status).toBe(200);
    expect(deAntes.body.podeEscrever).toBe(false);
    const nota = await post(t.tecnica, `/nursing/hospitalizations/${internacao}/notes`,
      { tipo: 'relato', texto: 'Escrito pela casa de antes depois da transferência.' });
    expect(nota.status).toBe(403);
    expect(nota.body.message).toContain('outra casa');
    expect((await post(t.tecnica, `/nursing/hospitalizations/${internacao}/companion`,
      { userId: u.autorizado, de: diasAtras(0) })).status).toBe(403);
    expect((await post(t.tecnica, `/nursing/hospitalizations/${internacao}/close`,
      { desfecho: 'alta', observacao: 'Alta pela casa de antes.' })).status).toBe(403);
    /* A casa nova grava. */
    expect((await get(t.coord4, `/nursing/hospitalizations/${internacao}`)).body.podeEscrever).toBe(true);
    expect((await post(t.coord4, `/nursing/hospitalizations/${internacao}/notes`,
      { tipo: 'relato', texto: 'Escrito pela casa nova (fictício).' })).status).toBe(201);
  });

  it('a volta à mesma casa não fecha o período, e a alta fecha', async () => {
    expect((await post(t.coord4, `/nursing/hospitalizations/${internacao}/companion`,
      { userId: u.educador4, de: diasAtras(0) })).status).toBe(201);
    const ateDe = async () => (await admin.query(
      `SELECT to_date::text AS ate FROM hospitalization_companion
        WHERE hospitalization_id = $1 AND user_id = $2`, [internacao, u.educador4])).rows[0].ate;
    expect(await ateDe()).toBeNull();
    /* Uma estadia nova na mesma casa (a volta) não encerra quem acompanha. */
    await admin.query(`UPDATE house_stay SET status = 'encerrada', ended_at = now() - interval '30 minutes',
                         end_reason = 'transferencia' WHERE person_id = $1 AND status = 'ativa'`, [crianca]);
    await admin.query(`INSERT INTO house_stay (episode_id, person_id, house_id, started_at, created_by)
                       SELECT episode_id, person_id, $2, now() - interval '30 minutes', $3 FROM house_stay
                        WHERE person_id = $1 ORDER BY started_at DESC LIMIT 1`, [crianca, AI4, u.coord4]);
    expect(await ateDe()).toBeNull();
    expect((await get(t.educador4, `/nursing/hospitalizations/${internacao}`)).body.podeEscrever).toBe(true);

    const alta = await post(t.coord4, `/nursing/hospitalizations/${internacao}/close`,
      { desfecho: 'alta', observacao: 'Alta da fixture de teste.' });
    expect(alta.status).toBe(201);
    altaDada = true;
    expect(await ateDe()).toBe(hojeNaInstituicao());
    const depois = await get(t.educador4, `/nursing/hospitalizations/${internacao}`);
    expect(depois.status).toBe(200);
    expect(depois.body.podeEscrever).toBe(false);
  });

  it('a aplicação não muda a ocorrência por fora das funções', async () => {
    const app_ = new Client({ connectionString: process.env.DATABASE_APP_URL
      ?? 'postgres://rede_app:dev-only-change-me-app@127.0.0.1:5432/rede_acolher' });
    await app_.connect();
    try {
      await app_.query('BEGIN');
      await app_.query(`SELECT set_config('app.user_id', $1, true)`, [u.coord4]);
      await expect(app_.query(`UPDATE incident SET house_id = $2 WHERE id = $1`, [ocorrencia, AI4]))
        .rejects.toThrow(/permission denied/);
    } finally {
      await app_.query('ROLLBACK').catch(() => undefined);
      await app_.end();
    }
  });
});
