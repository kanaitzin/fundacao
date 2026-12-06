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
 *  7. Duas pessoas gravando juntas: a segunda é avisada, e não apaga a primeira sem saber.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { entrarPelaPrimeiraVez } from './setup/a-senha-dela';
import { numeroParaLigar } from '../src/modules/houses/folha-da-noite.regra';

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
      noturno: 'lider.noturno@paodospobres.dev', cozinha: 'cozinha.ai3@paodospobres.dev',
    })) t[k] = await login(email);
    ({ rows: [{ id: ids.AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: ids.AI4 }] } = await admin.query(`SELECT id FROM house WHERE code='AI4'`));
    const email = `portaria.357.${Date.now()}@paodospobres.dev`;
    const r = await post('coord3', '/staff',
      { nome: 'Porteiro da Folha da Noite (fictício)', email, cargo: 'portaria', casaId: ids.AI3 });
    expect(r.status).toBe(201);
    t.portaria = await entrarPelaPrimeiraVez(http, email, r.body.senhaInicial);
  });
  const versaoNoBanco = async (casa: string) => (await admin.query(
    `SELECT s.id FROM house_night_sheet s WHERE s.house_id = $1 ORDER BY s.written_at DESC, s.id DESC LIMIT 1`,
    [casa])).rows[0]?.id ?? null;
  const versao = async () => (await get('coord3', `/houses/${ids.AI3}/folha-da-noite`)).body.versao as string | null;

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
      ...FOLHA, versao: await versao(),
      telefones: FOLHA.telefones.map((x) => ({ ...x, nome: `  ${x.nome}  ` })),
    });
    expect(r.status).toBe(201);
    expect(r.body.versoes).toBe(antes + 1);
    for (const k of ['educador3', 'noturno', 'enfermagem', 'gestor', 'coord3', 'cozinha']) {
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
      versao: await versao(), telefones: [{ nome: 'SAMU', numero: '192' }], orientacoes: [],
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
    /* A portaria não alcança a casa pelo alcance (fase 160): nem lê nem escreve. */
    expect((await get('portaria', `/houses/${ids.AI3}/folha-da-noite`)).status).toBe(404);
    expect((await post('portaria', `/houses/${ids.AI3}/folha-da-noite`, FOLHA)).status).toBe(403);
  });

  it('quem gravou por cima da folha que outra pessoa mudou é avisado, e nada se perde', async () => {
    const aberta = await versao();
    expect((await post('tecnica3', `/houses/${ids.AI3}/folha-da-noite`,
      { versao: aberta, telefones: [{ nome: 'Bombeiros', numero: '193' }], orientacoes: [] })).status).toBe(201);
    const r = await post('coord3', `/houses/${ids.AI3}/folha-da-noite`,
      { versao: aberta, telefones: [{ nome: 'SAMU', numero: '192' }], orientacoes: [] });
    expect(r.status).toBe(409);
    expect(r.body.message).toMatch(/Outra pessoa gravou/);
    expect((await get('educador3', `/houses/${ids.AI3}/folha-da-noite`)).body.telefones)
      .toEqual([{ nome: 'Bombeiros', numero: '193' }]);
    expect((await post('coord3', `/houses/${ids.AI3}/folha-da-noite`,
      { versao: 'não-é-versão', ...FOLHA })).status).toBe(400);
  });

  it('a folha cheia de acento é recusada com frase, sem 500, no servidor e no banco', async () => {
    const orientacoes = Array.from({ length: 20 }, (_, i) => ({ titulo: `Situação ${i + 1}`, texto: 'ç'.repeat(1500) }));
    const telefones = Array.from({ length: 40 }, () => ({ nome: 'ã'.repeat(80), numero: '9'.repeat(40), nota: 'õ'.repeat(200) }));
    /* Cabe: 20 × 1500 letras com acento é a folha cheia que a regra deixa. */
    const cheia = await post('coord3', `/houses/${ids.AI3}/folha-da-noite`, { versao: await versao(), telefones, orientacoes });
    expect(cheia.status).toBe(201);
    /* O banco confere o teto em bytes também, e responde com o código, não com o texto. */
    await admin.query('BEGIN');
    try {
      const { rows: [u] } = await admin.query(`SELECT id FROM app_user WHERE email = 'coord.ai3@paodospobres.dev'`);
      await admin.query('SET LOCAL ROLE rede_app');
      await admin.query(`SELECT set_config('app.user_id', $1, true)`, [u.id]);
      /* O caractere de controle vira seis bytes no texto do jsonb: passa do teto antes de qualquer outra conferência. */
      const ori = JSON.stringify(Array.from({ length: 20 }, () => ({ titulo: 'Luz', texto: '\u0001'.repeat(1500) })));
      const tel = JSON.stringify(Array.from({ length: 40 }, () => ({ nome: 'SAMU', numero: '192', nota: '\u0001'.repeat(200) })));
      await expect(admin.query(`SELECT app_gravar_folha_da_noite($1, NULL, $2::jsonb, $3::jsonb)`, [ids.AI3, tel, ori]))
        .rejects.toThrow(/^folha_longa$/);
    } finally { await admin.query('ROLLBACK'); }
  });

  it('o toque de ligar só leva um número', () => {
    expect(numeroParaLigar('192')).toBe('192');
    expect(numeroParaLigar('(51) 3333-4444 ramal 23')).toBe('5133334444');
    expect(numeroParaLigar('190 / 193')).toBe('190');
    expect(numeroParaLigar('+55 51 99999-0101')).toBe('+5551999990101');
    expect(numeroParaLigar('ver na geladeira')).toBeNull();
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
        const base = await versaoNoBanco(casa);
        await admin.query('SET LOCAL ROLE rede_app');
        await admin.query(`SELECT set_config('app.user_id', $1, true)`, [u.id]);
        await admin.query(`SELECT app_gravar_folha_da_noite($1, $2, $3::jsonb, $4::jsonb)`,
          [casa, base, JSON.stringify(tel), JSON.stringify(ori)]);
        return 'gravou';
      } catch (e: any) { return String(e.message); } finally { await admin.query('ROLLBACK'); }
    };
    expect(await tentar('educador.ai3@paodospobres.dev', ids.AI3, FOLHA.telefones)).toMatch(/sem_permissao/);
    expect(await tentar('coord.ai4@paodospobres.dev', ids.AI3, FOLHA.telefones)).toMatch(/fora_de_escopo/);
    expect(await tentar('coord.ai3@paodospobres.dev', ids.AI3, [{ nome: 'SAMU', numero: 192 }])).toMatch(/telefone_invalido/);
    expect(await tentar('coord.ai3@paodospobres.dev', ids.AI3, [], [{ titulo: 'Luz' }])).toMatch(/orientacao_invalida/);
    expect(await tentar('coord.ai3@paodospobres.dev', ids.AI3, FOLHA.telefones)).toBe('gravou');
  });

  it('a conta desativada não lê nem escreve, no banco', async () => {
    await admin.query('BEGIN');
    try {
      const { rows: [u] } = await admin.query(`SELECT id FROM app_user WHERE email = 'coord.ai3@paodospobres.dev'`);
      await admin.query(`UPDATE app_user SET active = false WHERE id = $1`, [u.id]);
      await admin.query('SET LOCAL ROLE rede_app');
      await admin.query(`SELECT set_config('app.user_id', $1, true)`, [u.id]);
      await admin.query('SAVEPOINT s');
      await expect(admin.query(`SELECT * FROM app_folha_da_noite($1)`, [ids.AI3])).rejects.toThrow(/fora_de_escopo/);
      await admin.query('ROLLBACK TO SAVEPOINT s');
      await expect(admin.query(`SELECT app_gravar_folha_da_noite($1, NULL, $2::jsonb, '[]'::jsonb)`,
        [ids.AI3, JSON.stringify(FOLHA.telefones)])).rejects.toThrow(/fora_de_escopo|sem_permissao/);
    } finally { await admin.query('ROLLBACK'); }
  });

  it('a Subgerência escreve em qualquer casa', async () => {
    await admin.query('BEGIN');
    try {
      const { rows: [u] } = await admin.query(`SELECT id FROM app_user WHERE email = 'coord.ai3@paodospobres.dev'`);
      await admin.query(`UPDATE app_user SET todas_as_casas = true WHERE id = $1`, [u.id]);
      const base = await versaoNoBanco(ids.AI4);
      await admin.query('SET LOCAL ROLE rede_app');
      await admin.query(`SELECT set_config('app.user_id', $1, true)`, [u.id]);
      const { rows: [r] } = await admin.query(
        `SELECT app_gravar_folha_da_noite($1, $2, $3::jsonb, '[]'::jsonb) AS id`, [ids.AI4, base, JSON.stringify(FOLHA.telefones)]);
      expect(r.id).toBeTruthy();
    } finally { await admin.query('ROLLBACK'); }
  });

  it('a auditoria leva a casa e só as contagens', async () => {
    const { rows: [a] } = await admin.query(
      `SELECT house_id, detail FROM audit_event WHERE action = 'house.folha_da_noite' AND house_id = $1
        ORDER BY at DESC LIMIT 1`, [ids.AI3]);
    expect(a.house_id).toBe(ids.AI3);
    expect(a.detail).toEqual({ telefones: expect.any(Number), orientacoes: expect.any(Number) });
    expect(Object.keys(a.detail).sort()).toEqual(['orientacoes', 'telefones']);
  });

  it('a aplicação não lê nem escreve a tabela direto, e nada se apaga', async () => {
    const { rows: [p] } = await admin.query(
      `SELECT has_table_privilege('rede_app', 'house_night_sheet', 'SELECT') AS le,
              has_table_privilege('rede_app', 'house_night_sheet', 'INSERT') AS escreve,
              has_table_privilege('rede_app', 'house_night_sheet', 'UPDATE') AS muda,
              has_table_privilege('rede_app', 'house_night_sheet', 'DELETE') AS apaga`);
    expect(p).toEqual({ le: false, escreve: false, muda: false, apaga: false });
    /* Nem o dono do banco reescreve uma versão: o gatilho recusa. */
    await expect(admin.query(`UPDATE house_night_sheet SET phones = '[]'::jsonb WHERE house_id = $1`, [ids.AI3]))
      .rejects.toThrow(/folha_da_noite_nao_muda/);
    await expect(admin.query(`DELETE FROM house_night_sheet WHERE house_id = $1`, [ids.AI3]))
      .rejects.toThrow(/folha_da_noite_nao_muda/);
  });
});
