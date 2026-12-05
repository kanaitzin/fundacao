/**
 * O LÍDER DA PORTARIA (fase 353, pedido e decisão do dono em 05/12).
 *
 * O que este teste guarda: só o Gestor Geral e a Subgerência marcam o líder; o líder
 * cadastra porteiro em qualquer casa da instituição e só conta de portaria; desativa e
 * reativa porteiro com o motivo, mas não a própria conta nem a de outro líder; o porteiro
 * comum não cadastra; o líder continua sem alcançar a casa (o login mínimo da portaria); e a
 * marca não se escreve por fora da função e cai quando a conta deixa a portaria.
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

describe('O líder da portaria', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  const ids: Record<string, string> = {};
  const rodada = Date.now();
  const auth = (k: string) => ({ Authorization: `Bearer ${k}` });
  const post = (tok: string, url: string, body: any = {}) => request(http).post(`/api/v1${url}`).set(auth(tok)).send(body);
  const get = (tok: string, url: string) => request(http).get(`/api/v1${url}`).set(auth(tok));
  const login = async (email: string) => {
    const res = await request(http).post('/api/v1/auth/login').send({ email, password: SENHA });
    if (res.status !== 201) throw new Error(`login ${email}: ${res.status}`);
    return res.body.token as string;
  };
  const novaPortaria = async (tok: string, casa: string, nome: string) => {
    const email = `portaria.353.${nome.toLowerCase().replace(/\W/g, '')}.${rodada}@paodospobres.dev`;
    const r = await post(tok, '/staff', { nome: `${nome} (fictício)`, email, cargo: 'portaria', casaId: casa });
    expect(r.status).toBe(201);
    return { id: r.body.id as string, email, senha: r.body.senhaInicial as string };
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
    t.gestor = await login('gestor@paodospobres.dev');
    t.coord3 = await login('coord.ai3@paodospobres.dev');
    ({ rows: [{ id: ids.AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: ids.AI4 }] } = await admin.query(`SELECT id FROM house WHERE code='AI4'`));
    const lider = await novaPortaria(t.coord3, ids.AI3, 'Lider Porteiro');
    ids.lider = lider.id;
    t.lider = await entrarPelaPrimeiraVez(http, lider.email, lider.senha);
    const comum = await novaPortaria(t.coord3, ids.AI3, 'Porteiro Comum');
    ids.comum = comum.id;
    t.comum = await entrarPelaPrimeiraVez(http, comum.email, comum.senha);
  });

  afterAll(async () => {
    for (const id of [ids.lider, ids.comum, ids.novo].filter(Boolean)) {
      await admin.query(`UPDATE app_user SET active = false, lider_da_portaria = false WHERE id = $1`, [id]);
    }
    await app.close(); await admin.end();
  });

  it('só o Gestor Geral e a Subgerência marcam o líder, e só conta da portaria', async () => {
    expect((await post(t.coord3, `/staff/${ids.lider}/lider-da-portaria`, { lider: true })).status).toBe(403);
    expect((await post(t.comum, `/staff/${ids.lider}/lider-da-portaria`, { lider: true })).status).toBe(403);
    const { rows: [educ] } = await admin.query(
      `SELECT id FROM app_user WHERE role = 'educador' AND active LIMIT 1`);
    expect((await post(t.gestor, `/staff/${educ.id}/lider-da-portaria`, { lider: true })).status).toBe(400);
    const ok = await post(t.gestor, `/staff/${ids.lider}/lider-da-portaria`, { lider: true });
    expect(ok.status).toBe(201);
    expect(ok.body.lider).toBe(true);
    const me = await get(t.lider, '/users/me');
    expect(me.body.liderDaPortaria).toBe(true);
    expect((await get(t.comum, '/users/me')).body.liderDaPortaria).toBe(false);
  });

  it('o líder cadastra porteiro em outra casa, só de portaria, e a senha vem uma vez', async () => {
    const email = `portaria.353.novo.${rodada}@paodospobres.dev`;
    const r = await post(t.lider, '/staff/porteiros', { nome: 'Porteiro Novo (fictício)', email, casaId: ids.AI4 });
    expect(r.status).toBe(201);
    expect(r.body.senhaInicial).toBeTruthy();
    ids.novo = r.body.id;
    const { rows: [u] } = await admin.query(
      `SELECT u.role, u.must_change_password, u.lider_da_portaria, a.house_id FROM app_user u
         JOIN user_house_assignment a ON a.user_id = u.id AND a.valid_to IS NULL WHERE u.id = $1`, [ids.novo]);
    expect(u).toEqual({ role: 'portaria', must_change_password: true, lider_da_portaria: false, house_id: ids.AI4 });
    const repetido = await post(t.lider, '/staff/porteiros', { nome: 'Outro (fictício)', email, casaId: ids.AI4 });
    expect(repetido.status).toBe(409);
    const lista = await get(t.lider, '/staff/porteiros');
    expect(lista.status).toBe(200);
    expect(lista.body.souLider).toBe(true);
    expect(lista.body.casas.length).toBeGreaterThanOrEqual(2);
    expect(lista.body.porteiros.map((p: any) => p.id)).toEqual(expect.arrayContaining([ids.lider, ids.comum, ids.novo]));
    /* O cadastro comum da Equipe continua fechado para a portaria. */
    expect((await post(t.lider, '/staff', { nome: 'Educador (fictício)', email: `x.${rodada}@paodospobres.dev`,
      cargo: 'educador', casaId: ids.AI3 })).status).toBeGreaterThanOrEqual(400);
  });

  it('o porteiro comum não cadastra nem lista', async () => {
    expect((await get(t.comum, '/staff/porteiros')).status).toBe(403);
    expect((await post(t.comum, '/staff/porteiros', { nome: 'Nao (fictício)',
      email: `nao.${rodada}@paodospobres.dev`, casaId: ids.AI3 })).status).toBe(403);
  });

  it('o líder desativa com o motivo e reativa, mas não a si nem a outro líder', async () => {
    expect((await post(t.lider, `/staff/porteiros/${ids.comum}/ativo`, { ativo: false })).status).toBe(400);
    const des = await post(t.lider, `/staff/porteiros/${ids.comum}/ativo`, { ativo: false, motivo: 'Saiu da escala da portaria.' });
    expect(des.status).toBe(201);
    expect((await get(t.comum, '/users/me')).status).toBe(401);
    expect((await post(t.lider, `/staff/porteiros/${ids.comum}/ativo`, { ativo: true })).status).toBe(201);
    expect((await post(t.lider, `/staff/porteiros/${ids.lider}/ativo`, { ativo: false, motivo: 'Tentando sair.' })).status).toBe(400);
    const { rows: [educ] } = await admin.query(`SELECT id FROM app_user WHERE role = 'educador' AND active LIMIT 1`);
    expect((await post(t.lider, `/staff/porteiros/${educ.id}/ativo`, { ativo: false, motivo: 'Não é porteiro.' })).status).toBe(404);
  });

  it('o líder continua com o login mínimo da portaria', async () => {
    const { rows: [p] } = await admin.query(
      `SELECT person_id FROM house_stay WHERE house_id = $1 AND status = 'ativa' LIMIT 1`, [ids.AI3]);
    const perfil = await get(t.lider, `/people/${p.person_id}`);
    expect([403, 404]).toContain(perfil.status);
    expect((await get(t.lider, '/staff')).body).not.toEqual(expect.arrayContaining([expect.objectContaining({ cargo: 'educador' })]));
  });

  it('a marca não se escreve por fora, e cai quando a conta deixa a portaria', async () => {
    const { rows: [g] } = await admin.query(
      `SELECT has_column_privilege('rede_app', 'app_user', 'lider_da_portaria', 'UPDATE') AS u`);
    expect(g.u).toBe(false);
    await expect(admin.query(`UPDATE app_user SET lider_da_portaria = true WHERE role = 'educador' AND active`))
      .rejects.toThrow(/lider_da_portaria_so_portaria/);
    await admin.query(`UPDATE app_user SET role = 'cozinha' WHERE id = $1`, [ids.lider]);
    const { rows: [u] } = await admin.query(`SELECT lider_da_portaria FROM app_user WHERE id = $1`, [ids.lider]);
    expect(u.lider_da_portaria).toBe(false);
    await admin.query(`UPDATE app_user SET role = 'portaria' WHERE id = $1`, [ids.lider]);
  });
});
