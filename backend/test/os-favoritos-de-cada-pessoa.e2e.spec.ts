/**
 * OS FAVORITOS DE CADA PESSOA (fase 390, pedido de 18/12).
 *
 *  1. Sem escolha, a pessoa não tem favoritos (`null`): a tela mostra o padrão do cargo.
 *  2. O que a pessoa grava volta para ela, na mesma ordem, em qualquer sessão; a outra
 *     pessoa não vê os favoritos dela.
 *  3. Até cinco telas, sem repetir, e só telas do cargo de quem escolhe; o resto é recusado
 *     com frase.
 *  4. Voltar ao padrão grava `null`, e nada se apaga: cada escolha é uma linha nova.
 *  5. A aplicação não lê nem escreve a tabela direto.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { MAXIMO_DE_FAVORITOS } from '../src/modules/identity/favoritos.regra';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

describe('Os favoritos de cada pessoa', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  const ids: Record<string, string> = {};

  const auth = (k: string) => ({ Authorization: `Bearer ${t[k]}` });
  const get = (k: string) => request(http).get('/api/v1/users/me/favoritos').set(auth(k));
  const gravar = (k: string, telas: unknown) =>
    request(http).post('/api/v1/users/me/favoritos').set(auth(k)).send({ telas });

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
      educador: 'educador.ai3@paodospobres.dev', tecnica: 'tecnica.ai3@paodospobres.dev',
    })) {
      t[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
      ids[k] = (await admin.query(`SELECT id FROM app_user WHERE email = $1`, [email])).rows[0].id;
    }
  });
  afterAll(async () => { await admin.end(); await app.close(); });

  it('a técnica grava os dela, lê de volta na mesma ordem, e o educador não vê', async () => {
    const antes = await get('educador');
    expect(antes.status).toBe(200);
    const escolha = ['acolhidos', 'dia', 'saude'];
    expect((await gravar('tecnica', escolha)).status).toBe(201);
    expect((await get('tecnica')).body.telas).toEqual(escolha);
    expect((await get('educador')).body.telas).toEqual(antes.body.telas);
  });

  it('recusa com frase o que não cabe na regra', async () => {
    const seis = ['dia', 'chamada', 'acolhidos', 'passagem', 'agenda', 'ocorrencias'];
    expect(seis.length).toBeGreaterThan(MAXIMO_DE_FAVORITOS);
    const casos: [unknown, RegExp][] = [
      [seis, /Cabem 5 telas/],
      [[], /pelo menos uma/],
      [['dia', 'dia'], /duas vezes/],
      [['Dia; drop'], /não existe/],
      ['dia', /lista/],
      /* O educador não alcança a Equipe: a tela não é do cargo dele. */
      [['equipe'], /não é do seu cargo/],
    ];
    for (const [telas, frase] of casos) {
      const r = await gravar('educador', telas);
      expect(r.status).toBe(400);
      expect(r.body.message).toMatch(frase);
    }
  });

  it('voltar ao padrão grava nulo, e cada escolha é uma linha nova', async () => {
    const { rows: [a] } = await admin.query(`SELECT count(*)::int AS n FROM user_favorite_screens WHERE user_id = $1`, [ids.tecnica]);
    expect((await gravar('tecnica', null)).status).toBe(201);
    expect((await get('tecnica')).body.telas).toBeNull();
    const { rows: [b] } = await admin.query(`SELECT count(*)::int AS n FROM user_favorite_screens WHERE user_id = $1`, [ids.tecnica]);
    expect(b.n).toBe(a.n + 1);
    await expect(admin.query(`UPDATE user_favorite_screens SET telas = NULL WHERE user_id = $1`, [ids.tecnica]))
      .rejects.toThrow(/favoritos_nao_mudam/);
  });

  it('a aplicação não lê nem escreve a tabela direto', async () => {
    const { rows } = await admin.query(`
      SELECT has_table_privilege('rede_app', 'user_favorite_screens', 'SELECT') AS le,
             has_table_privilege('rede_app', 'user_favorite_screens', 'INSERT') AS escreve`);
    expect(rows[0]).toEqual({ le: false, escreve: false });
  });
});
