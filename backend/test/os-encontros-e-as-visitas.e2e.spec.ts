/**
 * OS ENCONTROS E AS VISITAS NA FAMÍLIA DA CRIANÇA (fase 352, pedido do dono em 05/12).
 *
 * O que este teste guarda: quem acompanhou registra (o educador também), a visita
 * institucional diz o órgão e se ele veio à casa ou a criança foi até ele, o dia não é
 * futuro, a portaria não lê nem escreve, quem é de outra casa não alcança a criança, e
 * nada se apaga nem se escreve por fora da função.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { hojeNaInstituicao } from '../src/kernel/common/tempo';
import { entrarPelaPrimeiraVez } from './setup/a-senha-dela';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

describe('Os encontros e as visitas na família da criança', () => {
  let app: INestApplication, http: any, admin: Client;
  const tokens: Record<string, string> = {};
  const ids: Record<string, string> = {};
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const login = async (email: string) => {
    const res = await request(http).post('/api/v1/auth/login').send({ email, password: SENHA });
    if (res.status !== 201) throw new Error(`login ${email}: ${res.status}`);
    return res.body.token as string;
  };
  const url = () => `/api/v1/people/${ids.crianca}/encontros-e-visitas`;
  const registrar = (t: string, corpo: any) => request(http).post(url()).set(auth(t)).send(corpo);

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
      educador: 'educador.ai3@paodospobres.dev',
      tecnica: 'tecnica.ai3@paodospobres.dev',
      coord: 'coord.ai3@paodospobres.dev',
      outra: 'coord.ai4@paodospobres.dev',
    })) tokens[k] = await login(email);
    ({ rows: [{ id: ids.AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    /* A portaria da própria suíte: a de outra suíte pode ter outra senha, ou já ter saído. */
    const emailPortaria = `portaria.352.${Date.now()}@paodospobres.dev`;
    const nova = await request(http).post('/api/v1/staff').set(auth(tokens.coord))
      .send({ nome: 'Porteiro Encontro (fictício)', email: emailPortaria, cargo: 'portaria', casaId: ids.AI3 });
    expect(nova.status).toBe(201);
    ids.portaria = nova.body.id;
    tokens.portaria = await entrarPelaPrimeiraVez(http, emailPortaria, nova.body.senhaInicial);
    const nasce = await request(http).post('/api/v1/people').set(auth(tokens.tecnica))
      .send({ houseId: ids.AI3, fullName: 'Lia Encontro (fictícia)', birthDate: '2016-05-10',
              provisionalReason: 'Ingresso de teste automatizado, dados fictícios' });
    expect(nasce.status).toBe(201);
    ids.crianca = nasce.body.personId;
  });

  afterAll(async () => {
    if (ids.crianca) {
      await request(http).post(`/api/v1/people/${ids.crianca}/discharge`)
        .set(auth(tokens.coord)).send({ motivo: 'Encerramento de fixture de teste' });
    }
    if (ids.portaria) await admin.query(`UPDATE app_user SET active = false WHERE id = $1`, [ids.portaria]);
    await app.close(); await admin.end();
  });

  it('o educador registra a visita familiar, e ela volta com quem escreveu', async () => {
    const r = await registrar(tokens.educador, { tipo: 'visita_familiar', local: 'fora', quem: 'A avó materna',
      dia: hojeNaInstituicao(), relato: 'Passou a tarde na casa da avó, voltou tranquila e contou do almoço.' });
    expect(r.status).toBe(201);
    const l = await request(http).get(url()).set(auth(tokens.tecnica));
    expect(l.status).toBe(200);
    expect(l.body.podeRegistrar).toBe(true);
    const v = l.body.itens.find((x: any) => x.tipo === 'visita_familiar');
    expect(v.localRotulo).toBe('A criança foi à família');
    expect(v.por).toBeTruthy();
    expect(v.orgao).toBeNull();
  });

  it('a visita institucional pede o órgão, e diz se ele veio ou se a criança foi', async () => {
    const sem = await registrar(tokens.tecnica, { tipo: 'visita_institucional', local: 'na_casa', quem: 'A conselheira',
      dia: hojeNaInstituicao(), relato: 'Veio conversar com a criança e com a coordenação.' });
    expect(sem.status).toBe(400);
    expect(sem.body.message).toMatch(/órgão/);
    for (const local of ['na_casa', 'fora']) {
      const ok = await registrar(tokens.tecnica, { tipo: 'visita_institucional', local, orgao: 'Conselho Tutelar',
        quem: 'A conselheira de plantão', dia: hojeNaInstituicao(), relato: 'Conversa sobre a rotina e a escola.' });
      expect(ok.status).toBe(201);
    }
    const l = await request(http).get(url()).set(auth(tokens.coord));
    const rotulos = l.body.itens.filter((x: any) => x.tipo === 'visita_institucional').map((x: any) => x.localRotulo).sort();
    expect(rotulos).toEqual(['A criança foi ao órgão', 'O órgão veio à casa']);
  });

  it('o dia futuro, o relato curto e o tipo inventado são recusados', async () => {
    const amanha = new Date(Date.parse(`${hojeNaInstituicao()}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
    const base = { tipo: 'encontro_familiar', local: 'na_casa', quem: 'A mãe', relato: 'Encontro com a técnica na casa.' };
    expect((await registrar(tokens.tecnica, { ...base, dia: amanha })).status).toBe(400);
    expect((await registrar(tokens.tecnica, { ...base, dia: hojeNaInstituicao(), relato: 'curto' })).status).toBe(400);
    expect((await registrar(tokens.tecnica, { ...base, dia: hojeNaInstituicao(), tipo: 'passeio' })).status).toBe(400);
    expect((await registrar(tokens.tecnica, { ...base, dia: hojeNaInstituicao() })).status).toBe(201);
  });

  it('a portaria não lê nem registra, e a outra casa não alcança a criança', async () => {
    if (tokens.portaria) {
      /* A portaria não alcança a criança: a porta da rota responde antes do cargo (fase 158). */
      expect((await request(http).get(url()).set(auth(tokens.portaria))).status).toBe(404);
      expect((await registrar(tokens.portaria, { tipo: 'encontro_familiar', local: 'na_casa', quem: 'A mãe',
        dia: hojeNaInstituicao(), relato: 'Tentativa de quem não registra.' })).status).toBe(403);
    }
    const fora = await registrar(tokens.outra, { tipo: 'encontro_familiar', local: 'na_casa', quem: 'A mãe',
      dia: hojeNaInstituicao(), relato: 'Tentativa de outra casa sobre esta criança.' });
    expect(fora.status).toBe(404);
    const lida = await request(http).get(url()).set(auth(tokens.outra));
    expect(lida.status).toBe(404);
  });

  it('nada se escreve por fora da função, nem se apaga', async () => {
    const { rows: [p] } = await admin.query(
      `SELECT has_table_privilege('rede_app', 'encontro_ou_visita', 'INSERT') AS i,
              has_table_privilege('rede_app', 'encontro_ou_visita', 'UPDATE') AS u,
              has_table_privilege('rede_app', 'encontro_ou_visita', 'DELETE') AS d`);
    expect(p).toEqual({ i: false, u: false, d: false });
  });
});
