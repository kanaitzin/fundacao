/**
 * CINCO ANOS DE HISTÓRICO (fase 368, pedido de 09/12: *uns 5 anos de histórico de um atendido
 * nosso [...] se ele consegue fazer várias páginas de relatório [...] se na página do perfil tem
 * como ter mais de uma página [...] se está tudo salvando direitinho*).
 *
 * A simulação de cinco anos (865 registros numa criança, pela API) achou:
 *  - o servidor cortava calado o histórico de saúde em 100 e a evolução escolar em 60: a
 *    consulta e a lição mais antigas sumiam do perfil sem aviso;
 *  - a criança acolhida em 2021 e cadastrada hoje aparecia "no acolhimento há 0 dias", e o
 *    relatório dizia "Acolhimento nº 1, desde" o dia do cadastro, logo acima de "Acolhido em
 *    2021": o acolhimento conta do ingresso da ficha de entrada (a regra da fase 269);
 *  - o Individual completo cortava a saúde em 40.
 * A tela passou a mostrar os mais recentes e trazer os antigos aos poucos (`aos-poucos.tsx`);
 * isso o ensaio de tela mede, e aqui fica o que o servidor entrega.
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
const br = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

describe('Cinco anos de histórico', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  let AI3 = '', crianca = '';
  const INGRESSO = diasAtras(5 * 365);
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
    for (const [k, email] of Object.entries({
      tecnica: 'tecnica.ai3@paodospobres.dev', educador: 'educador.ai3@paodospobres.dev',
    })) {
      t[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
    }
    const nova = await post(t.tecnica, '/people/admission', {
      houseId: AI3,
      pessoa: { fullName: 'Criança dos Cinco Anos (fictícia)', socialName: 'Cinco Anos', birthDate: '2012-05-20' },
      acolhimento: { admittedOn: INGRESSO, broughtBy: 'Conselho Tutelar',
                     provisionalReason: 'Fixture de teste, sem documentos.',
                     capacityReason: 'Fixture de teste automatizado dos cinco anos de histórico.' },
      judicial: { reasonCategory: 'negligencia', determiningBody: 'vara_da_infancia' },
    });
    expect(nova.status).toBe(201);
    crianca = nova.body.personId;
    /* Mais de 100 idas ao médico e mais de 60 evoluções escolares, ao longo dos anos. */
    for (let i = 0; i < 105; i++) {
      expect((await post(t.educador, '/nursing/evolutions', {
        personId: crianca, houseId: AI3, tipo: 'consulta', local: 'UBS Fictícia',
        quandoAconteceu: isoNaInstituicao(diasAtras(1800 - i * 17), '10:00'),
        estadoRetorno: `Consulta ${i + 1} (fictícia): voltou tranquila.`,
      })).status).toBe(201);
    }
    for (let i = 0; i < 65; i++) {
      expect((await post(t.educador, `/nursing/education/${crianca}/evolutions`, {
        houseId: AI3, em: diasAtras(1800 - i * 27), texto: `Escola ${i + 1} (fictícia): fez a lição.`,
      })).status).toBe(201);
    }
  });

  afterAll(async () => {
    const r = await post(t.tecnica, `/people/${crianca}/discharge`, { motivo: 'Encerramento de fixture de teste' });
    expect([200, 201]).toContain(r.status);
    await app.close(); await admin.end();
  });

  it('tudo o que foi gravado chega ao perfil, sem corte calado', async () => {
    const h = await get(t.educador, `/nursing/history/${crianca}`);
    expect(h.status).toBe(200);
    expect(h.body.evolucoes).toHaveLength(105);
    expect(h.body.atendimentos).toHaveLength(105);
    expect(h.body.evolucoes.some((e: any) => e.estadoRetorno.startsWith('Consulta 1 '))).toBe(true);
    const ed = await get(t.educador, `/nursing/education/${crianca}`);
    expect(ed.body.evolucoes).toHaveLength(65);
    expect(ed.body.evolucoes.some((e: any) => e.texto?.startsWith?.('Escola 1 ') || e.narrative?.startsWith?.('Escola 1 '))).toBe(true);
  });

  it('o acolhimento conta do ingresso da ficha, e não do dia em que ela entrou no sistema', async () => {
    const n = await get(t.educador, `/reports/acolhido/${crianca}/numeros`);
    expect(n.status).toBe(200);
    expect(n.body.geral.acolhidaDesde).toBe(INGRESSO);
    expect(n.body.geral.diasNoAcolhimento).toBeGreaterThanOrEqual(5 * 365 - 1);
    expect(n.body.geral.casaDesde).toBe(INGRESSO);
  });

  it('o Individual completo de cinco anos leva a saúde inteira e diz o acolhimento pelo ingresso', async () => {
    const g = await post(t.tecnica, '/reports', {
      kind: 'individual', personId: crianca, houseId: AI3, de: INGRESSO, ate: hojeNaInstituicao(),
      finalidade: 'Suíte dos cinco anos de histórico (fictício)',
    });
    expect(g.status).toBe(201);
    const p = await post(t.tecnica, `/reports/${g.body.id}/preview`, {});
    const secao = (titulo: string) => (p.body.secoes.find((s: any) => s.titulo === titulo)?.paragrafos ?? []).join('\n');
    expect(secao('Identificação')).toContain(`Acolhimento nº 1, desde ${br(INGRESSO)}`);
    const saude = secao('Saúde e medicação');
    expect((saude.match(/Consulta, UBS Fictícia\./g) ?? []).length).toBe(105);
    expect(saude).not.toContain('Relação limitada');
    expect((secao('Escola, cursos e apoios').match(/Escola \d+ \(fictícia\)/g) ?? []).length).toBe(65);
  });

  it('a história de cinco anos vai inteira, um ano por seção, e quem gera pode tirar o que quiser', async () => {
    const previa = await post(t.tecnica, '/reports/historia/previa', { personId: crianca });
    expect(previa.status).toBe(201);
    expect(previa.body.de).toBe(INGRESSO);
    const regs = previa.body.registros as { chave: string; tipo: string }[];
    expect(regs.filter((r) => r.tipo === 'saude')).toHaveLength(105);
    expect(regs.filter((r) => r.tipo === 'escola')).toHaveLength(65);
    /* Tira a escola inteira pelo tipo e três consultas uma a uma. */
    const tirar = regs.filter((r) => r.tipo === 'saude').slice(0, 3).map((r) => r.chave);
    const g = await post(t.tecnica, '/reports', {
      kind: 'historia', personId: crianca, de: previa.body.de, ate: previa.body.ate,
      finalidade: 'Suíte dos cinco anos, a história (fictício)',
      partes: ['casa', 'saude'], retirados: tirar,
    });
    expect(g.status).toBe(201);
    const p = await post(t.tecnica, `/reports/${g.body.id}/preview`, {});
    const anos = (p.body.secoes as any[]).filter((s) => /^\d{4}$/.test(s.titulo));
    expect(anos.length).toBeGreaterThanOrEqual(5);
    const tudo = anos.map((s) => (s.paragrafos ?? []).join('\n')).join('\n');
    if (process.env.MOSTRAR_HISTORIA) console.log(tudo.slice(0, 3000));
    expect((tudo.match(/ · Consulta/g) ?? []).length).toBe(102);
    expect(tudo).not.toMatch(/Escola \d+ \(fictícia\)/);
    expect(tudo).toContain('Consulta 105 (fictícia)');
    expect(tudo).not.toContain('Consulta 1 (fictícia)');
  });
});
