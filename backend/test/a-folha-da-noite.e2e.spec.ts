/**
 * A FOLHA DA NOITE (fase 357, decidido pelo dono em 06/12).
 *
 *  1. Toda a equipe que alcança a casa lê a folha (a casa sem folha diz que não tem).
 *  2. Escreve só a equipe técnica e a coordenação da casa, e a Subgerência; o educador,
 *     o Líder Noturno Geral, a Enfermagem e o Gestor Geral não escrevem, e a coordenação
 *     de outra casa nem acha a casa.
 *  3. O conteúdo é livre, com limites de tamanho conferidos no servidor e no banco.
 *  4. Cada gravação é uma versão; vale a mais nova, com quem escreveu, e nada se apaga.
 *  5. A auditoria leva a casa e só as contagens, nunca os números nem os textos.
 *  6. A aplicação não lê nem escreve a tabela direto.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

const FOLHA = {
  telefones: [
    { nome: 'Conselho Tutelar de plantão (fictício)', numero: '(51) 0000-0001', nota: 'Atende a noite toda' },
    { nome: 'Sobreaviso da técnica (fictício)', numero: '(51) 90000-0002' },
  ],
  orientacoes: [
    { titulo: 'Faltou luz', texto: 'Lanternas na despensa. Ligue para a coordenação de sobreaviso.' },
  ],
};

describe('A folha da noite', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  const ids: Record<string, string> = {};

  const login = async (email: string) =>
    (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token as string;
  const auth = (k: string) => ({ Authorization: `Bearer ${t[k]}` });
  const get = (k: string, url: string) => request(http).get(`/api/v1${url}`).set(auth(k));
  const post = (k: string, url: string, body: any = {}) => request(http).post(`/api/v1${url}`).set(auth(k)).send(body);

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
      tecnica3: 'tecnica.ai3@paodospobres.dev', enfermagem: 'enfermagem@paodospobres.dev',
      noturno: 'lider.noturno@paodospobres.dev',
    })) t[k] = await login(email);
    ({ rows: [{ id: ids.AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: ids.AI4 }] } = await admin.query(`SELECT id FROM house WHERE code='AI4'`));
  });

  afterAll(async () => { await app.close(); await admin.end(); });

  it('a casa sem folha diz que não tem, e diz quem pode escrever', async () => {
    const r = await get('coord4', `/houses/${ids.AI4}/folha-da-noite`);
    expect(r.status).toBe(200);
    const { rows: [{ n }] } = await admin.query(
      `SELECT count(*)::int AS n FROM house_night_sheet WHERE house_id = $1`, [ids.AI4]);
    if (n === 0) {
      expect(r.body).toMatchObject({ telefones: [], orientacoes: [], versoes: 0, escritaPor: null });
    }
    expect(r.body.podeEscrever).toBe(true);
    expect((await get('educador3', `/houses/${ids.AI3}/folha-da-noite`)).body.podeEscrever).toBe(false);
  });

  it('a técnica escreve, e toda a equipe da casa lê a mais nova com quem escreveu', async () => {
    const antes = (await get('educador3', `/houses/${ids.AI3}/folha-da-noite`)).body.versoes as number;
    const r = await post('tecnica3', `/houses/${ids.AI3}/folha-da-noite`, {
      ...FOLHA,
      telefones: FOLHA.telefones.map((x) => ({ ...x, nome: `  ${x.nome}  ` })),
    });
    expect(r.status).toBe(201);
    expect(r.body.versoes).toBe(antes + 1);
    for (const k of ['educador3', 'noturno', 'enfermagem', 'gestor', 'coord3']) {
      const l = await get(k, `/houses/${ids.AI3}/folha-da-noite`);
      expect(l.status).toBe(200);
      expect(l.body.telefones).toEqual(FOLHA.telefones);
      expect(l.body.orientacoes).toEqual(FOLHA.orientacoes);
      expect(l.body.escritaPor).toBeTruthy();
      expect(l.body.escritaEm).toBeTruthy();
    }
  });

  it('a coordenação grava uma versão nova, e a de antes fica guardada', async () => {
    const r = await post('coord3', `/houses/${ids.AI3}/folha-da-noite`, {
      telefones: [{ nome: 'SAMU', numero: '192' }], orientacoes: [],
    });
    expect(r.status).toBe(201);
    expect(r.body.telefones).toEqual([{ nome: 'SAMU', numero: '192' }]);
    const { rows } = await admin.query(
      `SELECT phones FROM house_night_sheet WHERE house_id = $1 ORDER BY written_at DESC LIMIT 2`, [ids.AI3]);
    expect(rows[1].phones).toEqual(FOLHA.telefones);
  });

  it('quem não escreve é recusado, e a outra casa nem acha a casa', async () => {
    for (const k of ['educador3', 'noturno', 'enfermagem']) {
      expect((await post(k, `/houses/${ids.AI3}/folha-da-noite`, FOLHA)).status).toBe(403);
    }
    expect((await post('gestor', `/houses/${ids.AI3}/folha-da-noite`, FOLHA)).status).toBe(403);
    expect((await post('coord4', `/houses/${ids.AI3}/folha-da-noite`, FOLHA)).status).toBe(404);
    expect([403, 404]).toContain((await get('coord4', `/houses/${ids.AI3}/folha-da-noite`)).status);
  });

  it('o conteúdo fora da medida é recusado com frase', async () => {
    const ruins: any[] = [
      {},
      { telefones: [], orientacoes: [] },
      { telefones: [{ nome: 'X', numero: '192' }], orientacoes: [] },
      { telefones: [{ nome: 'SAMU', numero: '' }], orientacoes: [] },
      { telefones: [{ nome: 'SAMU', numero: '192', cpf: '1' }], orientacoes: [] },
      { telefones: [], orientacoes: [{ titulo: 'Luz', texto: 'a'.repeat(1501) }] },
      { telefones: Array.from({ length: 41 }, () => ({ nome: 'SAMU', numero: '192' })), orientacoes: [] },
      { telefones: 'SAMU 192', orientacoes: [] },
    ];
    for (const b of ruins) {
      const r = await post('coord3', `/houses/${ids.AI3}/folha-da-noite`, b);
      expect(r.status).toBe(400);
      expect(typeof r.body.message).toBe('string');
    }
  });

  it('o banco confere de novo: cargo, casa e forma', async () => {
    const tentar = async (email: string, casa: string, tel: any, ori: any = []) => {
      await admin.query('BEGIN');
      try {
        const { rows: [u] } = await admin.query(`SELECT id FROM app_user WHERE email = $1`, [email]);
        await admin.query('SET LOCAL ROLE rede_app');
        await admin.query(`SELECT set_config('app.user_id', $1, true)`, [u.id]);
        await admin.query(`SELECT app_gravar_folha_da_noite($1, $2::jsonb, $3::jsonb)`,
          [casa, JSON.stringify(tel), JSON.stringify(ori)]);
        return 'gravou';
      } catch (e: any) { return String(e.message); } finally { await admin.query('ROLLBACK'); }
    };
    expect(await tentar('educador.ai3@paodospobres.dev', ids.AI3, FOLHA.telefones)).toMatch(/sem_permissao/);
    expect(await tentar('coord.ai4@paodospobres.dev', ids.AI3, FOLHA.telefones)).toMatch(/fora_de_escopo/);
    expect(await tentar('coord.ai3@paodospobres.dev', ids.AI3, [{ nome: 'SAMU', numero: 192 }])).toMatch(/telefone_invalido/);
    expect(await tentar('coord.ai3@paodospobres.dev', ids.AI3, [], [{ titulo: 'Luz' }])).toMatch(/orientacao_invalida/);
    expect(await tentar('coord.ai3@paodospobres.dev', ids.AI3, FOLHA.telefones)).toBe('gravou');
  });

  it('a Subgerência escreve em qualquer casa', async () => {
    await admin.query('BEGIN');
    try {
      const { rows: [u] } = await admin.query(`SELECT id FROM app_user WHERE email = 'coord.ai3@paodospobres.dev'`);
      await admin.query(`UPDATE app_user SET todas_as_casas = true WHERE id = $1`, [u.id]);
      await admin.query('SET LOCAL ROLE rede_app');
      await admin.query(`SELECT set_config('app.user_id', $1, true)`, [u.id]);
      const { rows: [r] } = await admin.query(
        `SELECT app_gravar_folha_da_noite($1, $2::jsonb, '[]'::jsonb) AS id`, [ids.AI4, JSON.stringify(FOLHA.telefones)]);
      expect(r.id).toBeTruthy();
    } finally { await admin.query('ROLLBACK'); }
  });

  it('a auditoria leva a casa e só as contagens', async () => {
    const { rows: [a] } = await admin.query(
      `SELECT house_id, detail FROM audit_event WHERE action = 'house.folha_da_noite' AND house_id = $1
        ORDER BY at DESC LIMIT 1`, [ids.AI3]);
    expect(a.house_id).toBe(ids.AI3);
    expect(a.detail).toEqual({ telefones: 1, orientacoes: 0 });
  });

  it('a aplicação não lê nem escreve a tabela direto, e nada se apaga', async () => {
    const { rows: [p] } = await admin.query(
      `SELECT has_table_privilege('rede_app', 'house_night_sheet', 'SELECT') AS le,
              has_table_privilege('rede_app', 'house_night_sheet', 'INSERT') AS escreve,
              has_table_privilege('rede_app', 'house_night_sheet', 'UPDATE') AS muda,
              has_table_privilege('rede_app', 'house_night_sheet', 'DELETE') AS apaga`);
    expect(p).toEqual({ le: false, escreve: false, muda: false, apaga: false });
  });
});
