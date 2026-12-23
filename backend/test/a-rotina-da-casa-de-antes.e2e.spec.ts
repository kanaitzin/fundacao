/**
 * A ROTINA QUE ERA SÓ DELA, AVISADA À CASA NOVA (fase 402, escolhido pelo dono em 23/12, item
 * 62(b) da pauta).
 *
 * O que esta suíte guarda, com uma transferência pedida e aceita pelas rotas de verdade:
 *  - a casa nova vê o item que era só da criança, e não o da casa toda;
 *  - nada entra sozinho na rotina da casa nova;
 *  - a técnica e a coordenação decidem: pôr na rotina (pela folha de sempre) ou não precisa; e
 *    o dispensado ainda pode entrar depois; a educadora lê e não decide;
 *  - a casa nova é avisada, sem o nome da criança nem o item no aviso, e a aba Esperando por
 *    você mostra uma linha por criança, que sai quando tudo foi decidido;
 *  - a casa de antes não lê nem decide; e a aplicação não escreve a tabela direto.
 *
 * Trabalha na ARM1 e na ARM2, com contas próprias: a `operacao` é dona da rotina da Casa 03 e
 * a `rotina-versionada`, da Casa 04.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { hojeNaInstituicao } from '../src/kernel/common/tempo';
import { entrarPelaPrimeiraVez } from './setup/a-senha-dela';

const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

describe('A rotina que era só dela, avisada à casa nova', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  const contas: string[] = [];
  let DE = '', PARA = '', crianca = '', casaDela = '', versaoNova = '';
  let antiga = '';

  const post = (tok: string, url: string, body: any = {}) =>
    request(http).post(`/api/v1${url}`).set({ Authorization: `Bearer ${tok}` }).send(body);
  const get = (tok: string, url: string) =>
    request(http).get(`/api/v1${url}`).set({ Authorization: `Bearer ${tok}` });
  const conta = async (chave: string, cargo: string, casaId: string) => {
    const email = `rotina.${chave}.${randomUUID().slice(0, 8)}@paodospobres.dev`;
    const r = await post(t.gestor, '/staff', { nome: `Conta ${chave} da rotina (fictícia)`, email, cargo,
      casaId, senhaInicial: 'Senha-da-rotina-1!' });
    expect(r.status).toBe(201);
    contas.push(r.body.id);
    t[chave] = await entrarPelaPrimeiraVez(http, email, 'Senha-da-rotina-1!');
  };
  const versao = async (tok: string, casa: string) => {
    const r = await post(tok, '/routine/versions', { houseId: casa, motivo: 'Fixture da rotina de antes (fictício).' });
    expect(r.status).toBe(201);
    return r.body.versaoId as string;
  };
  const rotina = async (tok: string, casa = PARA) => {
    const r = await get(tok, `/routine?houseId=${casa}`);
    expect(r.status).toBe(200);
    return r.body;
  };
  const esperando = async (tok: string) => ((await get(tok, '/reports/esperando-por-voce')).body as any[])
    .filter((x) => x.tipo === 'rotina_da_casa_de_antes');

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
    http = app.getHttpServer();
    ({ rows: [{ id: DE }] } = await admin.query(`SELECT id FROM house WHERE code='ARM1'`));
    ({ rows: [{ id: PARA }] } = await admin.query(`SELECT id FROM house WHERE code='ARM2'`));
    t.gestor = (await request(http).post('/api/v1/auth/login')
      .send({ email: 'gestor@paodospobres.dev', password: 'senha-dev-123' })).body.token;
    await conta('coordDe', 'coordenador', DE);
    await conta('coordPara', 'coordenador', PARA);
    await conta('tecnicaPara', 'equipe_tecnica', PARA);
    await conta('educadoraPara', 'educador', PARA);

    const nova = await post(t.coordDe, '/people/admission', {
      houseId: DE,
      pessoa: { fullName: 'Criança da Rotina de Antes (fictícia)', birthDate: '2015-05-05' },
      acolhimento: { admittedOn: hojeNaInstituicao(), broughtBy: 'Conselho Tutelar',
                     provisionalReason: 'Fixture de teste, sem documentos.',
                     capacityReason: 'Fixture de teste automatizado da rotina.' },
      judicial: { reasonCategory: 'negligencia', determiningBody: 'vara_da_infancia' },
    });
    expect(nova.status).toBe(201);
    crianca = nova.body.personId; casaDela = DE;

    const v = await versao(t.coordDe, DE);
    for (const item of [
      { kind: 'sono', title: 'Leitura antes de dormir (fictício)', startTime: '20:30', endTime: '20:50',
        collective: false, personId: crianca, instructions: 'Uma história curta, com a luz do corredor acesa.' },
      { kind: 'banho', title: 'Banho mais cedo (fictício)', startTime: '16:40', weekdays: [1, 3, 5],
        collective: false, personId: crianca },
      { kind: 'refeicao', title: 'Janta da casa (fictício)', startTime: '18:30', collective: true },
    ]) expect((await post(t.coordDe, `/routine/versions/${v}/items`, { houseId: DE, ...item })).status).toBe(201);

    const ped = await post(t.coordDe, '/transfers',
      { personId: crianca, toHouseId: PARA, reason: 'Aproximação da família (fictício).' });
    expect(ped.status).toBe(201);
    const ac = await post(t.coordPara, `/transfers/${ped.body.id}/accept`);
    expect(ac.status).toBe(201);
    expect(ac.body.efeitos.join(' ')).toMatch(/rotina da casa de antes/);
    casaDela = PARA;
  });

  afterAll(async () => {
    const r = await post(casaDela === PARA ? t.coordPara : t.coordDe, `/people/${crianca}/discharge`,
      { motivo: 'Encerramento de fixture de teste' });
    expect([200, 201]).toContain(r.status);
    for (const id of contas) {
      expect((await post(t.gestor, `/staff/${id}/deactivate`, { motivo: 'Fixture de teste encerrada.' })).status)
        .toBeLessThan(300);
    }
    await app.close(); await admin.end();
  });

  it('a casa nova vê o que era só dela, e nada entrou sozinho', async () => {
    const r = await rotina(t.educadoraPara);
    expect(r.chegaram.map((x: any) => x.titulo))
      .toEqual(['Banho mais cedo (fictício)', 'Leitura antes de dormir (fictício)']);
    expect(r.chegaram[1]).toMatchObject({
      inicio: '20:30', fim: '20:50', tipo: 'sono', decisao: null, acolhido: { id: crianca },
      instrucoes: 'Uma história curta, com a luz do corredor acesa.' });
    expect(r.chegaram[1].deOnde).toMatch(/ARM1|Meninos|Lar/i);
    expect(r.itens.filter((i: any) => i.acolhido?.id === crianca)).toEqual([]);
    /* A casa de antes não lê a lista da casa nova. */
    expect((await rotina(t.coordDe, DE)).chegaram).toEqual([]);
  });

  it('a casa nova é avisada, sem o nome nem o item, e a aba tem uma linha por criança', async () => {
    const avisos = (await get(t.tecnicaPara, '/notifications')).body as any[];
    const a = avisos.find((x) => x.entidade === 'routine_from_transfer');
    expect(a).toBeTruthy();
    expect(a.texto).toMatch(/2 itens só dela/);
    expect(`${a.titulo} ${a.texto}`).not.toMatch(/Leitura|Banho mais|Rotina de Antes/);
    for (const tok of [t.coordPara, t.tecnicaPara]) {
      const e = await esperando(tok);
      expect(e).toHaveLength(1);
      expect(e[0].sobre).toMatch(/2 itens para decidir/);
    }
    expect(await esperando(t.coordDe)).toEqual([]);
  });

  it('a educadora lê e não decide; a casa de antes também não', async () => {
    const id = (await rotina(t.coordPara)).chegaram[0].id;
    expect((await post(t.educadoraPara, `/routine/da-casa-de-antes/${id}/dispensar`)).status).toBe(403);
    expect((await post(t.gestor, `/routine/da-casa-de-antes/${id}/dispensar`)).status).toBe(403);
    expect((await post(t.coordDe, `/routine/da-casa-de-antes/${id}/dispensar`)).status).toBe(404);
  });

  it('a técnica põe na rotina, a coordenação dispensa, e o dispensado ainda entra depois', async () => {
    versaoNova = await versao(t.coordPara, PARA);
    const [banho, leitura] = (await rotina(t.coordPara)).chegaram;
    const item = { houseId: PARA, kind: 'sono', title: leitura.titulo, startTime: '20:15',
                   collective: false, personId: crianca, daTransferencia: leitura.id };
    /* Item da casa toda não responde pelo que era só dela, e a recusa não deixa item solto. */
    const errado = await post(t.tecnicaPara, `/routine/versions/${versaoNova}/items`,
      { ...item, collective: true, personId: undefined });
    expect(errado.status).toBe(400);
    expect((await rotina(t.coordPara)).itens).toHaveLength(0);
    expect((await post(t.tecnicaPara, `/routine/versions/${versaoNova}/items`, { ...item, daTransferencia: 'x' })).status).toBe(400);

    expect((await post(t.tecnicaPara, `/routine/versions/${versaoNova}/items`, item)).status).toBe(201);
    expect((await post(t.coordPara, `/routine/da-casa-de-antes/${leitura.id}/dispensar`)).status).toBe(409);
    expect((await post(t.coordPara, `/routine/da-casa-de-antes/${banho.id}/dispensar`)).status).toBe(201);
    expect((await post(t.coordPara, `/routine/da-casa-de-antes/${banho.id}/dispensar`)).status).toBe(409);
    expect(await esperando(t.coordPara)).toEqual([]);

    const r = await rotina(t.educadoraPara);
    expect(r.itens.map((i: any) => [i.titulo, i.inicio, i.acolhido.id]))
      .toEqual([['Leitura antes de dormir (fictício)', '20:15', crianca]]);
    expect(r.chegaram.map((x: any) => x.decisao)).toEqual(['dispensado', 'entrou']);
    expect(r.chegaram.every((x: any) => x.decididoPor)).toBe(true);

    expect((await post(t.coordPara, `/routine/versions/${versaoNova}/items`, {
      houseId: PARA, kind: 'banho', title: banho.titulo, startTime: '17:00', collective: false,
      personId: crianca, daTransferencia: banho.id })).status).toBe(201);
    expect((await rotina(t.coordPara)).chegaram.map((x: any) => x.decisao)).toEqual(['entrou', 'entrou']);
    /* Quem tinha dispensado continua escrito (fase 404). */
    const { rows: [f] } = await admin.query(
      `SELECT dismissed_by, decided_by, dismissed_at IS NOT NULL AS ha FROM routine_from_transfer WHERE id = $1`, [banho.id]);
    expect(f.ha).toBe(true);
    expect(f.dismissed_by).toBeTruthy();
    antiga = banho.id;
  });

  it('quem foi, voltou e veio de novo traz só a lista desta chegada (fase 404)', async () => {
    const muda = async (sai: string, chega: string, para: string) => {
      const ped = await post(sai, '/transfers', { personId: crianca, toHouseId: para, reason: 'Volta (fictício).' });
      expect(ped.status).toBe(201);
      expect((await post(chega, `/transfers/${ped.body.id}/accept`)).status).toBe(201);
      casaDela = para;
    };
    await muda(t.coordPara, t.coordDe, DE);
    /* A casa que ela deixou não decide mais nada do que tinha chegado. */
    expect((await post(t.coordPara, `/routine/da-casa-de-antes/${antiga}/dispensar`)).status).toBe(404);
    await muda(t.coordDe, t.coordPara, PARA);
    const { chegaram } = await rotina(t.coordPara);
    expect(chegaram.map((x: any) => [x.titulo, x.inicio, x.decisao])).toEqual([
      ['Banho mais cedo (fictício)', '16:40', null], ['Leitura antes de dormir (fictício)', '20:30', null]]);
    expect((await esperando(t.coordPara))[0].sobre).toMatch(/2 itens para decidir/);
    expect((await post(t.coordPara, `/routine/da-casa-de-antes/${antiga}/dispensar`)).status).toBe(404);
  });

  it('a aplicação não escreve a tabela direto', async () => {
    const { rows: [p] } = await admin.query(
      `SELECT has_table_privilege('rede_app', 'routine_from_transfer', 'INSERT') AS ins,
              has_table_privilege('rede_app', 'routine_from_transfer', 'UPDATE') AS upd,
              has_table_privilege('rede_app', 'routine_from_transfer', 'DELETE') AS del`);
    expect(p).toEqual({ ins: false, upd: false, del: false });
  });
});
