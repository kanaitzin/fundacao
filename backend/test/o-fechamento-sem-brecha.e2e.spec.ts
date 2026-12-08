/**
 * O FECHAMENTO SEM BRECHA (fase 347): o que as revisões do banco e de segurança acharam no
 * financeiro das 343 a 346, cada caso provado pelo caminho que a pessoa usa ou pelo papel da
 * aplicação. Reprova sem a medications/1756 e sem o limite da imagem.
 *
 * Os fechamentos são da Casa 04, de 2017 a 2023, fora de toda outra suíte; no começo, os que uma rodada
 * anterior deixou de pé são reabertos (nada se apaga), e no fim o dia do fechamento volta ao último.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { crc32, deflateSync } from 'node:zlib';
import { AppModule } from '../src/app.module';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

/** Um PNG de verdade, cinza, de largura x altura: pequeno no arquivo, enorme na memória. */
function pngCinza(largura: number, altura: number): Buffer {
  const pedaco = (tipo: string, dados: Buffer) => {
    const t = Buffer.concat([Buffer.from(tipo, 'ascii'), dados]);
    const tam = Buffer.alloc(4); tam.writeUInt32BE(dados.length);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc32(t) >>> 0);
    return Buffer.concat([tam, t, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0); ihdr.writeUInt32BE(altura, 4); ihdr[8] = 8; ihdr[9] = 0;
  const linha = Buffer.alloc(largura + 1, 200); linha[0] = 0;
  const cru = Buffer.concat(Array.from({ length: altura }, () => linha));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pedaco('IHDR', ihdr), pedaco('IDAT', deflateSync(cru)), pedaco('IEND', Buffer.alloc(0))]);
}

describe('O fechamento sem brecha', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  let AI3 = '', AI4 = '', COORD4 = '', ALIMENTACAO = '';
  const auth = (k: string) => ({ Authorization: `Bearer ${t[k]}` });

  /** Roda como o papel da aplicação, com a identidade da pessoa, e desfaz tudo. */
  const comoAplicacao = async <T>(usuario: string, f: () => Promise<T>): Promise<T> => {
    await admin.query('BEGIN');
    try {
      await admin.query('SET LOCAL ROLE rede_app');
      await admin.query(`SELECT set_config('app.user_id', $1, true)`, [usuario]);
      return await f();
    } finally { await admin.query('ROLLBACK'); }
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
      coord: 'coord.ai3@paodospobres.dev', coord4: 'coord.ai4@paodospobres.dev', tecnica: 'tecnica.ai3@paodospobres.dev',
    })) t[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
    ({ rows: [{ id: AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: AI4 }] } = await admin.query(`SELECT id FROM house WHERE code='AI4'`));
    ({ rows: [{ id: COORD4 }] } = await admin.query(`SELECT id FROM app_user WHERE email='coord.ai4@paodospobres.dev'`));
    ({ rows: [{ id: ALIMENTACAO }] } = await admin.query(`SELECT id FROM house_expense_kind WHERE code='alimentacao'`));
    await admin.query(
      `UPDATE house_closing SET reopened_at = now(), reopened_by = $2, reopen_reason = 'Reaberto pela suíte, rodada anterior.'
        WHERE house_id = $1 AND reopened_at IS NULL AND period_start >= '2017-01-01' AND period_end <= '2023-12-31'`, [AI4, COORD4]);
  });
  afterAll(async () => {
    await request(http).post('/api/v1/medications/financeiro/dia-do-fechamento').set(auth('coord4'))
      .send({ houseId: AI4, diaDoMes: 0 });
    await app?.close(); await admin?.end();
  });

  it('a nota retirada de um tipo que saiu da lista não volta a contar', async () => {
    const { rows: [n] } = await admin.query(
      `INSERT INTO medication_purchase (house_id, bought_on, items, total_cents, kind_id, bought_by, withdrawn_at, withdrawn_by, withdraw_reason)
       SELECT $1, '2024-06-03', 'Despensa de antes de 03/12.', 5000, $2, id, now(), id, 'Lançada no tipo errado.'
         FROM app_user WHERE email = 'coord.ai3@paodospobres.dev' RETURNING id`, [AI3, ALIMENTACAO]);
    const r = await request(http).post(`/api/v1/medications/purchases/${n.id}/retirar`).set(auth('coord'))
      .send({ retirar: false, motivo: 'Tentando devolver a despensa.' });
    expect([r.status, r.body.message]).toEqual([400, expect.stringMatching(/saiu da lista/)]);
    const { rows: [depois] } = await admin.query(`SELECT withdrawn_at IS NOT NULL AS retirada FROM medication_purchase WHERE id = $1`, [n.id]);
    expect(depois.retirada).toBe(true);
  });

  it('trocar o dia depois de fechar o mês não deixa dia sem período', async () => {
    const dia = (d: number) => request(http).post('/api/v1/medications/financeiro/dia-do-fechamento').set(auth('coord4'))
      .send({ houseId: AI4, diaDoMes: d }).expect(201);
    const periodo = async (d: string) => (await request(http).get(`/api/v1/medications/financeiro/periodo?houseId=${AI4}&dia=${d}`)
      .set(auth('coord4')).expect(200)).body;
    await dia(0);
    const out = await request(http).post('/api/v1/medications/financeiro/fechar').set(auth('coord4')).send({ houseId: AI4, dia: '2023-10-15' });
    expect([out.status, out.body.de, out.body.ate]).toEqual([201, '2023-10-01', '2023-10-31']);
    await dia(10);
    /* O dia de outubro continua no fechamento de outubro. */
    expect([(await periodo('2023-10-05')).de, (await periodo('2023-10-05')).ate]).toEqual(['2023-10-01', '2023-10-31']);
    /* Novembro começa no dia 1º e vai até o dia 10, e fecha. */
    const p = await periodo('2023-11-05');
    expect([p.de, p.ate]).toEqual(['2023-11-01', '2023-11-10']);
    const nov = await request(http).post('/api/v1/medications/financeiro/fechar').set(auth('coord4')).send({ houseId: AI4, dia: '2023-11-05' });
    expect([nov.status, nov.body.de, nov.body.ate]).toEqual([201, '2023-11-01', '2023-11-10']);
    /* Depois, o período volta ao dia 10: de 11/11 a 10/12. */
    const q = await periodo('2023-11-20');
    expect([q.de, q.ate]).toEqual(['2023-11-11', '2023-12-10']);
    for (const f of [out.body.id, nov.body.id]) {
      await request(http).post(`/api/v1/medications/financeiro/fechamentos/${f}/reabrir`).set(auth('coord4'))
        .send({ motivo: 'Reaberto ao fim da suíte.' });
    }
    await dia(0);
  });

  it('o fechamento de muitos meses atrás continua valendo para aquele período (fase 363)', async () => {
    /* A tela e a prestação liam o fechamento só entre os 24 mais novos: com dois anos de meses
       fechados depois, janeiro de 2017 aparecia como aberto. */
    await request(http).post('/api/v1/medications/financeiro/dia-do-fechamento').set(auth('coord4'))
      .send({ houseId: AI4, diaDoMes: 0 }).expect(201);
    const jan = await request(http).post('/api/v1/medications/financeiro/fechar').set(auth('coord4'))
      .send({ houseId: AI4, dia: '2017-01-15' });
    expect([jan.status, jan.body.de, jan.body.ate]).toEqual([201, '2017-01-01', '2017-01-31']);
    await admin.query(
      `INSERT INTO house_closing (house_id, period_start, period_end, closed_by, summary)
       SELECT $1, m::date, (m + interval '1 month - 1 day')::date, $2, '{"gastoCentavos":0,"notas":0}'
         FROM generate_series('2017-02-01'::date, '2019-03-01'::date, interval '1 month') m`, [AI4, COORD4]);
    const p = (await request(http).get(`/api/v1/medications/financeiro/periodo?houseId=${AI4}&dia=2017-01-15`)
      .set(auth('coord4')).expect(200)).body;
    expect([p.de, p.ate, p.fechamento?.id]).toEqual(['2017-01-01', '2017-01-31', jan.body.id]);
    expect(p.fechamentos.length).toBeLessThanOrEqual(24);
    await admin.query(
      `UPDATE house_closing SET reopened_at = now(), reopened_by = $2, reopen_reason = 'Reaberto ao fim da suíte.'
        WHERE house_id = $1 AND reopened_at IS NULL AND period_start >= '2017-01-01' AND period_end <= '2019-03-31'`, [AI4, COORD4]);
  });

  it('o banco só fecha o período da casa, com o resumo que confere', async () => {
    await comoAplicacao(COORD4, async () => {
      await expect(admin.query(`SELECT app_fechar_periodo($1, '2020-01-01', '2023-01-31', '{"gastoCentavos":1,"notas":0}')`, [AI4]))
        .rejects.toThrow(/periodo_invalido/);
    });
    await comoAplicacao(COORD4, async () => {
      await expect(admin.query(`SELECT app_fechar_periodo($1, '2023-02-01', '2023-02-28', '{"gastoCentavos":999,"notas":7}')`, [AI4]))
        .rejects.toThrow(/resumo_mudou/);
    });
  });

  it('quem é de fora não lê o dia nem o período da casa', async () => {
    await comoAplicacao(COORD4, async () => {
      expect((await admin.query(`SELECT app_dia_do_fechamento($1) AS d`, [AI3])).rows[0].d).toBeNull();
      expect((await admin.query(`SELECT * FROM app_periodo_da_casa($1, '2026-01-10')`, [AI3])).rows).toHaveLength(0);
    });
    await comoAplicacao(COORD4, async () => {
      await expect(admin.query(`SELECT app_dia_fechado($1, '2026-01-10')`, [AI3])).rejects.toThrow(/permission denied/);
    });
  });

  it('o nome do tipo aposentado não volta nem sem acento', async () => {
    for (const nome of ['Alimentacao e despensa', 'ALIMENTAÇÃO E DESPENSA']) {
      const r = await request(http).post('/api/v1/medications/financeiro/tipos').set(auth('tecnica')).send({ houseId: AI3, nome });
      expect([nome, r.status]).toEqual([nome, 400]);
    }
  });

  it('a imagem de muitos pixels não entra, e a do tamanho certo entra', async () => {
    const lancar = (png: Buffer) => request(http).post('/api/v1/medications/purchases').set(auth('tecnica'))
      .send({ houseId: AI3, em: '2024-06-04', itens: 'Material de limpeza.', totalCentavos: 1234,
        papeis: [{ tipo: 'nota', conteudo: png.toString('base64'), nomeArquivo: 'nota.png' }] });
    const grande = pngCinza(12_000, 2);
    expect(grande.length).toBeLessThan(100_000);
    const r = await lancar(grande);
    expect([r.status, r.body.message]).toEqual([400, expect.stringMatching(/10 mil pixels/)]);
    expect((await lancar(pngCinza(400, 300))).status).toBe(201);
  });
});
