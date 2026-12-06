/**
 * A PORTARIA DAS OITO CASAS (fase 354, pedido de 05/12).
 *
 * Decidido pelo dono no mesmo dia, e o que esta suíte cobra de cada um:
 *
 *  1. A PORTARIA É UMA SÓ PARA TODAS AS CASAS: ela abre o portão de cada casa da instituição,
 *     com a cor e o nome de cada uma, e registra a entrada de qualquer uma. Só o portão: a
 *     criança de lá continua fora do alcance dela.
 *  2. O LIMITE DE VISITAS POR HORA é do Gestor Geral e da Subgerência, da coordenação da casa (a
 *     sua) e do líder da portaria (decidido em 06/12, fase 355). Nada se apaga: cada limite novo é
 *     uma linha.
 *  3. COM A HORA CHEIA, a entrada é recusada, a portaria registra que a pessoa aguarda, a casa é
 *     avisada e libera ou não (com o motivo); a portaria registra se a pessoa entrou ou foi
 *     embora. A portaria não decide pela casa.
 *  5. AS REVISÕES DA 1760 (fase 355, decidido pelo dono em 06/12): a espera vale no dia em que a
 *     pessoa chegou; *entrou* confere de novo a autorização e o combinado; os textos têm tamanho;
 *     a portaria lê só a observação que a portaria escreveu; o Líder Noturno Geral é avisado; só a
 *     portaria registra se a pessoa entrou ou foi embora; quem aguarda não entra por fora da
 *     espera; a exceção que a casa abre não é barrada pela hora cheia, e conta nela.
 *  4. AS MÉTRICAS são por casa (quantas visitas, quanto tempo, a hora de pico, as esperas), para
 *     a portaria, a coordenação e a gestão; o educador não lê. Nunca por criança.
 *
 * Os visitantes desta suíte são fictícios e ficam inativos no fim; o limite volta a nenhum.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { entrarPelaPrimeiraVez } from './setup/a-senha-dela';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

describe('A portaria das oito casas', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  const ids: Record<string, string> = {};
  const criados: string[] = [];
  const esperas: string[] = [];

  const login = async (email: string) =>
    (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token as string;
  const auth = (k: string) => ({ Authorization: `Bearer ${t[k]}` });
  const get = (k: string, url: string) => request(http).get(`/api/v1${url}`).set(auth(k));
  const post = (k: string, url: string, body: any = {}) => request(http).post(`/api/v1${url}`).set(auth(k)).send(body);

  const visitante = async (nome: string, crianca: string) => {
    const { rows: [r] } = await admin.query(
      `INSERT INTO person_contact (person_id, name, bond, visit_authorized, visit_authorized_by,
                                   visit_authorized_at, visit_weekdays, visit_from, visit_to,
                                   created_by, updated_by)
       VALUES ($1, $2, 'tio', true, $3, now(), '{0,1,2,3,4,5,6}', '00:00', '23:59', $3, $3)
       RETURNING id`, [crianca, nome, ids.gestorId]);
    criados.push(r.id);
    return r.id as string;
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
    for (const [k, email] of Object.entries({
      gestor: 'gestor@paodospobres.dev', coord3: 'coord.ai3@paodospobres.dev',
      coord4: 'coord.ai4@paodospobres.dev', educador3: 'educador.ai3@paodospobres.dev',
      noturno: 'lider.noturno@paodospobres.dev',
    })) t[k] = await login(email);
    ({ rows: [{ id: ids.AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: ids.AI4 }] } = await admin.query(`SELECT id FROM house WHERE code='AI4'`));
    ({ rows: [{ id: ids.gestorId }] } = await admin.query(
      `SELECT id FROM app_user WHERE email='gestor@paodospobres.dev'`));
    /* Uma criança da Casa 04, em casa hoje. */
    ({ rows: [{ person_id: ids.crianca4 }] } = await admin.query(
      `SELECT person_id FROM house_stay
        WHERE house_id = $1 AND status = 'ativa' AND NOT app_ausente_da_casa(person_id, app_hoje())
        ORDER BY person_id LIMIT 1`, [ids.AI4]));

    /* A portaria é desta suíte, cadastrada na Casa 03 pela coordenação de lá. */
    const email = `portaria.354.${Date.now()}@paodospobres.dev`;
    const r = await post('coord3', '/staff',
      { nome: 'Porteiro das Oito Casas (fictício)', email, cargo: 'portaria', casaId: ids.AI3 });
    expect(r.status).toBe(201);
    ids.portariaId = r.body.id;
    t.portaria = await entrarPelaPrimeiraVez(http, email, r.body.senhaInicial);

    ids.v1 = await visitante('Primo Um das Oito (fictício)', ids.crianca4);
    ids.v2 = await visitante('Prima Dois das Oito (fictícia)', ids.crianca4);
    ids.v3 = await visitante('Tio Três das Oito (fictício)', ids.crianca4);
    ids.v4 = await visitante('Tia Quatro das Oito (fictícia)', ids.crianca4);
    ids.v5 = await visitante('Avô Cinco das Oito (fictício)', ids.crianca4);
    /* Um visitante sem dia combinado hoje: só entra por exceção. */
    ids.v6 = await visitante('Madrinha Seis das Oito (fictícia)', ids.crianca4);
    await admin.query(`UPDATE person_contact SET visit_weekdays = '{}' WHERE id = $1`, [ids.v6]);
    ({ rows: [{ id: ids.noturnoId }] } = await admin.query(
      `SELECT id FROM app_user WHERE email='lider.noturno@paodospobres.dev'`));
  });

  afterAll(async () => {
    await admin.query(`UPDATE visit SET ended_at = now(), ended_by = $2
                        WHERE contact_id = ANY($1::uuid[]) AND ended_at IS NULL`, [criados, ids.gestorId]);
    await admin.query(`UPDATE visit_wait SET outcome = 'foi_embora', outcome_at = now(), outcome_by = $2
                        WHERE id = ANY($1::uuid[]) AND outcome IS NULL AND decision IS DISTINCT FROM 'liberada'`,
    [esperas, ids.gestorId]).catch(() => undefined);
    await admin.query(`UPDATE person_contact SET visit_authorized = false, active = false,
                              ended_reason = 'Visitante fictício da conferência da fase 354.'
                        WHERE id = ANY($1::uuid[])`, [criados]);
    /* O limite volta a nenhum, por uma linha nova, como faz a gestão. */
    await post('gestor', '/people/portaria/limite',
      { houseId: ids.AI4, porHora: null, motivo: 'Fim da conferência da fase 354.' });
    await app.close(); await admin.end();
  });

  it('a portaria vê as oito casas da instituição, com o nome de cada uma', async () => {
    const r = await get('portaria', '/people/portaria/casas');
    expect(r.status).toBe(200);
    const codigos = r.body.casas.map((c: any) => c.codigo).sort();
    expect(codigos).toEqual(expect.arrayContaining(['AI1', 'AI2', 'AI3', 'AI4', 'ARM1', 'ARM2', 'ARM3', 'ARM4']));
    expect(r.body.casas.every((c: any) => c.nome && typeof c.naCasaAgora === 'number')).toBe(true);
    expect(r.body.podeVerMetricas).toBe(true);
    expect(r.body.podeDefinirLimite).toBe(false);
    expect(r.body.podeDecidirEspera).toBe(false);
    /* A coordenação da casa vê o portão só da casa dela. */
    const c = await get('coord4', '/people/portaria/casas');
    expect(c.body.casas.map((x: any) => x.codigo)).toEqual(['AI4']);
  });

  it('a portaria registra a entrada noutra casa, e a criança de lá continua fora do alcance dela', async () => {
    const e = await post('portaria', '/people/portaria/visitas',
      { contatoId: ids.v1, documento: 'RG', nota: 'Trouxe um bolo (fictício).' });
    expect(e.status).toBe(201);
    ids.visita1 = e.body.id ?? e.body.visitaId;
    const perfil = await get('portaria', `/people/${ids.crianca4}`);
    expect([403, 404]).toContain(perfil.status);
    const dia = await get('portaria', `/people/portaria/visitas-do-dia?houseId=${ids.AI4}`);
    expect(dia.status).toBe(200);
    const linha = dia.body.find((v: any) => v.notaEntrada === 'Trouxe um bolo (fictício).');
    expect(linha).toBeTruthy();
    expect(linha.saiuEm).toBeNull();
  });

  it('o limite por hora é da gestão, da coordenação da casa e do líder da portaria; o porteiro não define', async () => {
    expect((await post('portaria', '/people/portaria/limite', { houseId: ids.AI4, porHora: 5 })).status).toBe(403);
    /* A coordenação define o da sua casa, e não o de outra. */
    expect((await post('coord3', '/people/portaria/limite', { houseId: ids.AI4, porHora: 5 })).status).toBe(403);
    const c4 = await get('coord4', '/people/portaria/casas');
    expect(c4.body.podeDefinirLimite).toBe(true);
    expect((await post('coord4', '/people/portaria/limite',
      { houseId: ids.AI4, porHora: 5, motivo: 'Dia de festa no pátio (fictício).' })).status).toBe(201);
    expect((await post('gestor', '/people/portaria/limite', { houseId: ids.AI4, porHora: 0 })).status).toBe(400);
    expect((await post('gestor', '/people/portaria/limite', { houseId: ids.AI4, porHora: 61 })).status).toBe(400);
    const ok = await post('gestor', '/people/portaria/limite',
      { houseId: ids.AI4, porHora: 1, motivo: 'Conferência da fase 354.' });
    expect(ok.status).toBe(201);
    const casas = await get('portaria', '/people/portaria/casas');
    const ai4 = casas.body.casas.find((c: any) => c.codigo === 'AI4');
    expect(ai4.limitePorHora).toBe(1);
    expect(ai4.horaCheia).toBe(true);
  });

  it('com a hora cheia, a entrada é recusada e a pessoa aguarda; a casa é avisada', async () => {
    const e = await post('portaria', '/people/portaria/visitas', { contatoId: ids.v2, documento: 'RG' });
    expect(e.status).toBe(409);
    expect(e.body.horaCheia).toBe(true);
    /* Sem a hora cheia não se aguarda: a Casa 03 não tem limite. */
    const w = await post('portaria', '/people/portaria/esperas',
      { contatoId: ids.v2, documento: 'RG', nota: 'Chegou com a mãe (fictício).' });
    expect(w.status).toBe(201);
    ids.espera2 = w.body.id; esperas.push(w.body.id);
    expect((await post('portaria', '/people/portaria/esperas', { contatoId: ids.v2, documento: 'RG' })).status).toBe(409);
    /* Quem aguarda não entra por fora da espera. */
    const direta = await post('portaria', '/people/portaria/visitas', { contatoId: ids.v2, documento: 'RG' });
    expect(direta.status).toBe(409);
    expect(direta.body.horaCheia).toBeFalsy();
    const lista = await get('portaria', '/people/portaria/esperas');
    expect(lista.body.find((x: any) => x.id === ids.espera2)?.decisao).toBeNull();
    const { rows } = await admin.query(
      `SELECT count(*)::int AS n FROM notification WHERE entity = 'visit_wait' AND entity_id = $1`, [ids.espera2]);
    expect(rows[0].n).toBeGreaterThan(0);
    /* O Líder Noturno Geral também libera, nas oito, e é avisado (decisão de 06/12). */
    const { rows: [noite] } = await admin.query(
      `SELECT count(*)::int AS n FROM notification WHERE user_id = $1 AND entity = 'visit_wait' AND entity_id = $2`,
      [ids.noturnoId, ids.espera2]);
    expect(noite.n).toBeGreaterThan(0);
  });

  it('a portaria não decide pela casa, e a outra casa não decide; não liberar pede o motivo', async () => {
    expect((await post('portaria', `/people/portaria/esperas/${ids.espera2}/decisao`, { liberar: true })).status).toBe(403);
    /* A outra casa nem acha a espera. */
    expect([403, 404]).toContain((await post('coord3', `/people/portaria/esperas/${ids.espera2}/decisao`, { liberar: true })).status);
    expect((await post('coord4', `/people/portaria/esperas/${ids.espera2}/decisao`, { liberar: false })).status).toBe(400);
    /* Antes de a casa liberar, a portaria não registra a entrada. */
    expect((await post('portaria', `/people/portaria/esperas/${ids.espera2}/desfecho`, { entrou: true })).status).toBe(403);
    const d = await post('coord4', `/people/portaria/esperas/${ids.espera2}/decisao`,
      { liberar: true, nota: 'Pode subir, estamos no pátio.' });
    expect(d.status).toBe(201);
    expect((await post('coord4', `/people/portaria/esperas/${ids.espera2}/decisao`, { liberar: false, nota: 'Mudei de ideia.' })).status).toBe(409);
    const { rows } = await admin.query(
      `SELECT count(*)::int AS n FROM notification WHERE user_id = $1 AND entity = 'visit_wait' AND entity_id = $2`,
      [ids.portariaId, ids.espera2]);
    expect(rows[0].n).toBe(1);
  });

  it('liberada, a portaria registra que entrou, mesmo com a hora cheia; a visita nasce pela espera', async () => {
    const r = await post('portaria', `/people/portaria/esperas/${ids.espera2}/desfecho`,
      { entrou: true, nota: 'Entrou às pressas.' });
    expect(r.status).toBe(201);
    expect(r.body.visitaId).toBeTruthy();
    ids.visita2 = r.body.visitaId;
    const dia = await get('portaria', `/people/portaria/visitas-do-dia?houseId=${ids.AI4}`);
    expect(dia.body.find((v: any) => v.id === r.body.visitaId)?.pelaEspera).toBe(true);
    expect((await post('portaria', `/people/portaria/esperas/${ids.espera2}/desfecho`, { entrou: false })).status).toBe(409);
  });

  it('a exceção que a casa abre não é barrada pela hora cheia, e conta nela', async () => {
    const antes = (await get('portaria', '/people/portaria/casas')).body.casas.find((c: any) => c.codigo === 'AI4');
    expect(antes.horaCheia).toBe(true);
    /* A portaria não abre a exceção; a coordenação da casa abre, com o motivo. */
    expect((await post('portaria', '/people/portaria/visitas', { contatoId: ids.v6, documento: 'RG' })).status).toBe(403);
    const e = await post('coord4', '/people/portaria/visitas',
      { contatoId: ids.v6, documento: 'RG', excecao: 'A madrinha veio de longe, a casa aceita (fictício).' });
    expect(e.status).toBe(201);
    expect(e.body.excecao).toBe(true);
    const depois = (await get('portaria', '/people/portaria/casas')).body.casas.find((c: any) => c.codigo === 'AI4');
    expect(depois.entradasNaHora).toBe(antes.entradasNaHora + 1);
  });

  it('não liberada, a pessoa vai embora, com a nota da casa à vista da portaria', async () => {
    const w = await post('portaria', '/people/portaria/esperas', { contatoId: ids.v3, documento: 'CPF' });
    expect(w.status).toBe(201);
    esperas.push(w.body.id);
    const d = await post('coord4', `/people/portaria/esperas/${w.body.id}/decisao`,
      { liberar: false, nota: 'A criança está dormindo, pode voltar amanhã.' });
    expect(d.status).toBe(201);
    expect((await post('portaria', `/people/portaria/esperas/${w.body.id}/desfecho`, { entrou: true })).status).toBe(403);
    /* Só a portaria registra o desfecho: a casa, que decidiu, não. */
    const casa = await post('coord4', `/people/portaria/esperas/${w.body.id}/desfecho`, { entrou: false });
    expect(casa.status).toBe(403);
    expect(casa.body.message).toMatch(/portaria/);
    const lista = await get('portaria', '/people/portaria/esperas');
    const x = lista.body.find((e: any) => e.id === w.body.id);
    expect(x.decisao).toBe('nao_liberada');
    expect(x.notaDaCasa).toMatch(/dormindo/);
    expect((await post('portaria', `/people/portaria/esperas/${w.body.id}/desfecho`, { entrou: false })).status).toBe(201);
    const depois = await get('portaria', '/people/portaria/esperas');
    expect(depois.body.some((e: any) => e.id === w.body.id)).toBe(false);
  });

  it('liberada, a pessoa só entra se a autorização ainda vale; a espera de outro dia vence', async () => {
    /* Liberada, e a técnica tira a autorização antes de a pessoa entrar. */
    const w = await post('portaria', '/people/portaria/esperas', { contatoId: ids.v4, documento: 'RG' });
    expect(w.status).toBe(201); esperas.push(w.body.id);
    expect((await post('noturno', `/people/portaria/esperas/${w.body.id}/decisao`, { liberar: true })).status).toBe(201);
    await admin.query(`UPDATE person_contact SET visit_authorized = false WHERE id = $1`, [ids.v4]);
    expect((await post('portaria', `/people/portaria/esperas/${w.body.id}/desfecho`, { entrou: true })).status).toBe(403);
    expect((await post('portaria', `/people/portaria/esperas/${w.body.id}/desfecho`, { entrou: false })).status).toBe(201);
    /* A espera que ficou aberta desde ontem: ninguém decide nem entra por ela; só se encerra. */
    const v = await post('portaria', '/people/portaria/esperas', { contatoId: ids.v5, documento: 'RG' });
    expect(v.status).toBe(201); esperas.push(v.body.id);
    await admin.query(`UPDATE visit_wait SET arrived_at = arrived_at - interval '1 day' WHERE id = $1`, [v.body.id]);
    expect((await post('coord4', `/people/portaria/esperas/${v.body.id}/decisao`, { liberar: true })).status).toBe(409);
    expect((await post('portaria', `/people/portaria/esperas/${v.body.id}/desfecho`, { entrou: false })).status).toBe(201);
  });

  it('os textos do portão têm tamanho, e o formato errado é recusado sem 500', async () => {
    const longo = 'a'.repeat(501);
    expect((await post('portaria', '/people/portaria/esperas',
      { contatoId: ids.v5, documento: 'RG', nota: longo })).status).toBe(400);
    expect((await post('portaria', '/people/portaria/esperas',
      { contatoId: ids.v5, documento: 'R'.repeat(61) })).status).toBe(400);
    expect((await post('portaria', '/people/portaria/esperas', { contatoId: 'x', documento: 'RG' })).status).toBe(400);
    expect((await post('gestor', '/people/portaria/limite', { houseId: ids.AI4, porHora: true })).status).toBe(400);
    expect((await post('gestor', '/people/portaria/limite', { houseId: ids.AI4, porHora: '5' })).status).toBe(400);
    expect((await post('gestor', '/people/portaria/limite',
      { houseId: ids.AI4, porHora: 1, motivo: 'm'.repeat(301) })).status).toBe(400);
    /* O educador de outra casa não vê nem decide a espera da Casa 04. */
    const lista = await get('educador3', '/people/portaria/esperas');
    expect(lista.status).toBe(200);
    expect(lista.body.some((x: any) => x.casaId === ids.AI4)).toBe(false);
    expect([403, 404]).toContain((await post('educador3',
      `/people/portaria/esperas/${esperas[esperas.length - 1]}/decisao`, { liberar: true })).status);
  });

  it('a portaria lê a observação da portaria; a da equipe da casa, só que existe', async () => {
    const s = await post('coord4', `/people/portaria/visitas/${ids.visita2}/saida`,
      { nota: 'Saiu chorando, a técnica conversa amanhã (fictício).' });
    expect(s.status).toBe(201);
    const pela = await get('portaria', `/people/portaria/visitas-do-dia?houseId=${ids.AI4}`);
    const linha = pela.body.find((v: any) => v.id === ids.visita2);
    expect(linha.notaEntrada).toMatch(/pressas/);
    expect(linha.notaEntradaDaCasa).toBe(false);
    expect(linha.notaSaida).toBeNull();
    expect(linha.notaSaidaDaCasa).toBe(true);
    expect(JSON.stringify(pela.body)).not.toMatch(/chorando/);
    const casa = await get('coord4', `/people/portaria/visitas-do-dia?houseId=${ids.AI4}`);
    expect(casa.body.find((v: any) => v.id === ids.visita2).notaSaida).toMatch(/chorando/);
  });

  it('a saída devolve a duração, e as métricas são por casa, para quem pode', async () => {
    const s = await post('portaria', `/people/portaria/visitas/${ids.visita1}/saida`, { nota: 'Saiu contente.' });
    expect(s.status).toBe(201);
    const m = await get('portaria', '/people/portaria/metricas');
    expect(m.status).toBe(200);
    const ai4 = m.body.casas.find((c: any) => c.casaId === ids.AI4);
    expect(ai4.visitas).toBeGreaterThanOrEqual(2);
    expect(ai4.esperas).toBeGreaterThanOrEqual(2);
    expect(ai4.liberadas).toBeGreaterThanOrEqual(1);
    expect(ai4.naoLiberadas).toBeGreaterThanOrEqual(1);
    expect(m.body.porHora.some((h: any) => h.casaId === ids.AI4)).toBe(true);
    /* Nada por criança nem por visitante. */
    expect(JSON.stringify(m.body)).not.toMatch(/visitante|acolhido|person/i);
    /* A coordenação lê só a sua casa; o educador não lê. */
    const c = await get('coord3', '/people/portaria/metricas');
    expect(c.status).toBe(200);
    expect(c.body.casas.every((x: any) => x.casaId === ids.AI3)).toBe(true);
    expect((await get('educador3', '/people/portaria/metricas')).status).toBe(403);
    expect((await get('gestor', '/people/portaria/metricas?de=2026-01-01&ate=2025-01-01')).status).toBe(400);
  });

  it('nada se apaga: a aplicação não apaga espera nem limite, e cada ato vai à auditoria da casa', async () => {
    await admin.query('BEGIN');
    try {
      await admin.query('SET LOCAL ROLE rede_app');
      await expect(admin.query('DELETE FROM visit_wait')).rejects.toThrow();
    } finally { await admin.query('ROLLBACK'); }
    await admin.query('BEGIN');
    try {
      await admin.query('SET LOCAL ROLE rede_app');
      await expect(admin.query('DELETE FROM house_visit_limit')).rejects.toThrow();
    } finally { await admin.query('ROLLBACK'); }
    const { rows } = await admin.query(
      `SELECT action, house_id FROM audit_event
        WHERE action IN ('visita.limite', 'visita.espera', 'visita.espera_decisao', 'visita.espera_desfecho')
          AND at > now() - interval '10 minutes'`);
    const acoes = new Set(rows.map((r: any) => r.action));
    expect(acoes).toEqual(new Set(['visita.limite', 'visita.espera', 'visita.espera_decisao', 'visita.espera_desfecho']));
    expect(rows.every((r: any) => r.house_id === ids.AI4)).toBe(true);
  });
});
