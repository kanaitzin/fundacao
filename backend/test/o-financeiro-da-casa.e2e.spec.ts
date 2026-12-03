/**
 * O FINANCEIRO DA CASA (fase 343; decidido pelo dono em 02/12: *o gasto não é por criança, é a
 * soma de todo o coletivo da casa*, os oito tipos e mais os da casa, *cada um com sua
 * realidade*, o fechamento mensal *nas datas que cada casa quiser*, e lançam a técnica, o Líder
 * Diurno e a coordenação; a de remédio continua também com a Enfermagem).
 *
 * Cobra-se aqui:
 *  - os oito tipos da Fundação, e os da casa criados pela técnica e pela coordenação, sem
 *    repetir nome; o tipo da casa se arquiva, o da Fundação não;
 *  - a nota de outro tipo entra pela técnica, e a Enfermagem fica com a de remédio;
 *  - o resumo soma por tipo, só o que vale;
 *  - o dia do fechamento é da coordenação e decide o período;
 *  - fechado, o período não recebe nota nova nem correção, e reabrir pede o motivo.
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

describe('O financeiro da casa', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  let AI3 = '', AI4 = '';
  const auth = (k: string) => ({ Authorization: `Bearer ${t[k]}` });
  const hoje = hojeNaInstituicao();
  const sufixo = String(Date.now()).slice(-6);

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
      coord: 'coord.ai3@paodospobres.dev', coord4: 'coord.ai4@paodospobres.dev',
      tecnica: 'tecnica.ai3@paodospobres.dev', enfermagem: 'enfermagem@paodospobres.dev',
      educador: 'educador.ai3@paodospobres.dev',
    })) {
      t[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
    }
    ({ rows: [{ id: AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: AI4 }] } = await admin.query(`SELECT id FROM house WHERE code='AI4'`));
  });
  afterAll(async () => { await app?.close(); await admin?.end(); });

  const tipos = async (k: string, casa: string) =>
    (await request(http).get(`/api/v1/medications/financeiro/tipos?houseId=${casa}`).set(auth(k)).expect(200)).body;

  it('os tipos da Fundação, e os da casa criados pela técnica, sem repetir nome', async () => {
    const antes = await tipos('tecnica', AI3);
    expect(antes.filter((x: any) => x.daFundacao).map((x: any) => x.nome)).toEqual([
      'Medicamentos e farmácia', 'Limpeza e higiene', 'Reparos e manutenção',
      'Material escolar e pedagógico', 'Vestuário e enxoval', 'Transporte', 'Outros']);
    const nome = `Gás de cozinha ${sufixo}`;
    const r = await request(http).post('/api/v1/medications/financeiro/tipos').set(auth('tecnica'))
      .send({ houseId: AI3, nome });
    expect(r.status).toBe(201);
    expect((await request(http).post('/api/v1/medications/financeiro/tipos').set(auth('coord'))
      .send({ houseId: AI3, nome: nome.toUpperCase() })).status).toBe(409);
    expect((await request(http).post('/api/v1/medications/financeiro/tipos').set(auth('enfermagem'))
      .send({ houseId: AI3, nome: `Outro ${sufixo}` })).status).toBe(403);
    /* O tipo da casa não aparece na outra casa. */
    expect((await tipos('coord4', AI4)).some((x: any) => x.nome === nome)).toBe(false);
    /* Arquivar: o da casa sai da lista; o da Fundação não se arquiva. */
    expect((await request(http).post(`/api/v1/medications/financeiro/tipos/${r.body.id}/arquivar`).set(auth('coord'))).status).toBe(201);
    expect((await tipos('coord', AI3)).some((x: any) => x.id === r.body.id)).toBe(false);
    const fundacao = antes.find((x: any) => x.codigo === 'outros');
    expect((await request(http).post(`/api/v1/medications/financeiro/tipos/${fundacao.id}/arquivar`).set(auth('coord'))).status).toBe(404);
  });

  it('a nota de outro tipo entra pela técnica, e a Enfermagem fica com a de remédio', async () => {
    const lista = await tipos('tecnica', AI3);
    const limpeza = lista.find((x: any) => x.codigo === 'limpeza').id;
    const remedio = lista.find((x: any) => x.codigo === 'medicamentos').id;
    const lancar = (k: string, tipoId: string, total: number) => request(http).post('/api/v1/medications/purchases')
      .set(auth(k)).send({ houseId: AI3, em: hoje, itens: 'Detergente, água sanitária e sabão.', totalCentavos: total, tipoId });
    const a = await lancar('tecnica', limpeza, 123_45);
    expect([a.status, a.body.message]).toEqual([201, undefined]);
    expect((await lancar('enfermagem', limpeza, 1_00)).status).toBe(403);
    expect((await lancar('enfermagem', remedio, 9_99)).status).toBe(201);
    /* A Enfermagem não corrige nem retira a nota de outro tipo. */
    expect((await request(http).post(`/api/v1/medications/purchases/${a.body.id}/retirar`).set(auth('enfermagem'))
      .send({ retirar: true, motivo: 'tentativa da Enfermagem' })).status).toBe(403);
    /* A lista filtra pelo tipo, e cada linha diz o dela. */
    const l = (await request(http).get(`/api/v1/medications/purchases?houseId=${AI3}&de=${hoje}&ate=${hoje}&tipo=limpeza`)
      .set(auth('coord')).expect(200)).body;
    expect(l.linhas.length).toBeGreaterThan(0);
    expect(l.linhas.every((x: any) => x.tipo === 'Limpeza e higiene')).toBe(true);
    /* O resumo soma por tipo, só o que vale. */
    const antes = (await request(http).get(`/api/v1/medications/financeiro/resumo?houseId=${AI3}&de=${hoje}&ate=${hoje}`)
      .set(auth('coord')).expect(200)).body;
    const totalDe = (r: any, cod: string) => r.porTipo.find((x: any) => x.tipo === cod)?.totalCentavos ?? 0;
    await request(http).post(`/api/v1/medications/purchases/${a.body.id}/retirar`).set(auth('coord'))
      .send({ retirar: true, motivo: 'Lancei a limpeza errada.' }).expect(201);
    const depois = (await request(http).get(`/api/v1/medications/financeiro/resumo?houseId=${AI3}&de=${hoje}&ate=${hoje}`)
      .set(auth('coord')).expect(200)).body;
    expect(totalDe(antes, 'Limpeza e higiene') - totalDe(depois, 'Limpeza e higiene')).toBe(123_45);
    expect(depois.gastoCentavos).toBe(antes.gastoCentavos - 123_45);
    expect(depois.porTipo.reduce((n: number, x: any) => n + x.totalCentavos, 0)).toBe(depois.gastoCentavos);
  });

  it('a casa não compra comida: o tipo saiu, a nota antiga fica, e o nome não volta como tipo da casa', async () => {
    /* Decidido pelo dono em 03/12: a comida é paga pelo Pão e fica com as cozinhas. */
    const { rows: [k] } = await admin.query(
      `SELECT id, archived_at IS NOT NULL AS saiu, archived_by, retired_reason FROM house_expense_kind WHERE code = 'alimentacao'`);
    expect([k.saiu, k.archived_by]).toEqual([true, null]);
    expect(k.retired_reason).toMatch(/cozinhas/);
    expect((await tipos('coord', AI3)).some((x: any) => x.codigo === 'alimentacao')).toBe(false);
    const nova = await request(http).post('/api/v1/medications/purchases').set(auth('tecnica'))
      .send({ houseId: AI3, em: hoje, itens: 'Arroz e feijão.', totalCentavos: 10_00, tipoId: k.id });
    expect(nova.status).toBe(400);
    /* A nota que já estava no tipo continua nele, na soma e na lista. */
    const dia = '2024-05-08';
    const resumo = async () => (await request(http).get(`/api/v1/medications/financeiro/resumo?houseId=${AI3}&de=${dia}&ate=${dia}`)
      .set(auth('coord')).expect(200)).body.porTipo.find((x: any) => x.tipo === 'Alimentação e despensa')?.totalCentavos ?? 0;
    const antes = await resumo();
    const { rows: [n] } = await admin.query(
      `INSERT INTO medication_purchase (house_id, bought_on, items, total_cents, kind_id, bought_by)
       SELECT $1, $2::date, 'Despensa lançada antes de 03/12.', 7700, $3, id FROM app_user WHERE email = 'tecnica.ai3@paodospobres.dev'
       RETURNING id`, [AI3, dia, k.id]);
    /* A suíte não apaga a nota (nada se apaga): conta a diferença. */
    expect((await resumo()) - antes).toBe(7700);
    const l = (await request(http).get(`/api/v1/medications/purchases?houseId=${AI3}&de=${dia}&ate=${dia}`)
      .set(auth('coord')).expect(200)).body;
    expect(l.linhas.some((x: any) => x.id === n.id && x.tipo === 'Alimentação e despensa')).toBe(true);
    /* A casa não recria o tipo com o mesmo nome. */
    const t = await request(http).post('/api/v1/medications/financeiro/tipos').set(auth('coord'))
      .send({ houseId: AI3, nome: 'alimentação  e despensa' });
    expect([t.status, t.body.message]).toEqual([400, expect.stringMatching(/cozinhas/)]);
  });

  it('o dia do fechamento é da coordenação e decide o período', async () => {
    expect((await request(http).post('/api/v1/medications/financeiro/dia-do-fechamento').set(auth('tecnica'))
      .send({ houseId: AI3, diaDoMes: 25 })).status).toBe(403);
    await request(http).post('/api/v1/medications/financeiro/dia-do-fechamento').set(auth('coord4'))
      .send({ houseId: AI4, diaDoMes: 25 }).expect(201);
    const p = (await request(http).get(`/api/v1/medications/financeiro/periodo?houseId=${AI4}&dia=2026-11-30`)
      .set(auth('coord4')).expect(200)).body;
    expect([p.de, p.ate, p.diaDoFechamento]).toEqual(['2026-11-26', '2026-12-25', 25]);
    const q = (await request(http).get(`/api/v1/medications/financeiro/periodo?houseId=${AI4}&dia=2026-11-25`)
      .set(auth('coord4')).expect(200)).body;
    expect([q.de, q.ate]).toEqual(['2026-10-26', '2026-11-25']);
    expect((await request(http).post('/api/v1/medications/financeiro/dia-do-fechamento').set(auth('coord4'))
      .send({ houseId: AI4, diaDoMes: 31 })).status).toBe(400);
    /* Volta ao último dia do mês, para as outras suítes. */
    await request(http).post('/api/v1/medications/financeiro/dia-do-fechamento').set(auth('coord4'))
      .send({ houseId: AI4, diaDoMes: 0 }).expect(201);
    const r = (await request(http).get(`/api/v1/medications/financeiro/periodo?houseId=${AI4}&dia=2026-02-10`)
      .set(auth('coord4')).expect(200)).body;
    expect([r.de, r.ate]).toEqual(['2026-02-01', '2026-02-28']);
  });

  it('fechado, o período não recebe nota nova nem correção, e reabrir pede o motivo', async () => {
    const dia = '2025-01-15';
    const nota = await request(http).post('/api/v1/medications/purchases').set(auth('coord4'))
      .send({ houseId: AI4, em: dia, itens: 'Material de limpeza do mês.', totalCentavos: 50_00 });
    expect(nota.status).toBe(201);
    expect((await request(http).post('/api/v1/medications/financeiro/fechar').set(auth('tecnica'))
      .send({ houseId: AI4, dia })).status).toBe(404);
    const f = await request(http).post('/api/v1/medications/financeiro/fechar').set(auth('coord4')).send({ houseId: AI4, dia });
    expect([f.status, f.body.de, f.body.ate]).toEqual([201, '2025-01-01', '2025-01-31']);
    expect(f.body.resumo.gastoCentavos).toBeGreaterThanOrEqual(50_00);
    expect((await request(http).post('/api/v1/medications/financeiro/fechar').set(auth('coord4'))
      .send({ houseId: AI4, dia })).status).toBe(409);
    /* Nada entra nem muda no período fechado, por nenhum caminho. */
    const nova = await request(http).post('/api/v1/medications/purchases').set(auth('coord4'))
      .send({ houseId: AI4, em: '2025-01-20', itens: 'Outra nota do mês fechado.' });
    expect([nova.status, nova.body.message]).toEqual([409, expect.stringMatching(/já foi fechado/)]);
    expect((await request(http).post(`/api/v1/medications/purchases/${nota.body.id}/corrigir`).set(auth('coord4'))
      .send({ campos: { totalCentavos: 51_00 }, motivo: 'O valor certo é outro.' })).status).toBe(409);
    /* Levar uma nota de fora para dentro do mês fechado também não. */
    const fora = await request(http).post('/api/v1/medications/purchases').set(auth('coord4'))
      .send({ houseId: AI4, em: '2025-02-03', itens: 'Nota de fevereiro.' });
    expect((await request(http).post(`/api/v1/medications/purchases/${fora.body.id}/corrigir`).set(auth('coord4'))
      .send({ campos: { em: '2025-01-28' }, motivo: 'A data certa é de janeiro.' })).status).toBe(409);
    /* O período diz o fechamento. */
    const p = (await request(http).get(`/api/v1/medications/financeiro/periodo?houseId=${AI4}&dia=${dia}`)
      .set(auth('coord4')).expect(200)).body;
    expect(p.fechamento?.id).toBe(f.body.id);
    /* Reabrir: com o motivo. */
    expect((await request(http).post(`/api/v1/medications/financeiro/fechamentos/${f.body.id}/reabrir`).set(auth('coord4'))
      .send({})).status).toBe(400);
    await request(http).post(`/api/v1/medications/financeiro/fechamentos/${f.body.id}/reabrir`).set(auth('coord4'))
      .send({ motivo: 'Chegou o comprovante que faltava.' }).expect(201);
    expect((await request(http).post(`/api/v1/medications/purchases/${nota.body.id}/corrigir`).set(auth('coord4'))
      .send({ campos: { totalCentavos: 51_00 }, motivo: 'O valor certo é outro.' })).status).toBe(201);
    const { rows: [h] } = await admin.query(`SELECT reopen_reason FROM house_closing WHERE id = $1`, [f.body.id]);
    expect(h.reopen_reason).toBe('Chegou o comprovante que faltava.');
  });
});
