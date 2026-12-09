/**
 * A HISTÓRIA DA CRIANÇA EM ORDEM DE DATA (fase 369, pedido do dono em 09/12: *quero um
 * relatório com ordem de data de toda a vivência da criança [...] só uma linha não dá conta [...]
 * antes de montar o relatório, poder escolher o que vai, tirando algumas partes*; e *vai com os
 * 5 anos, mas quem solicitar pode escolher o que tirar*).
 *
 * O que esta suíte guarda:
 *  - a prévia traz cada registro, de todas as fontes, do mais antigo ao mais recente, com
 *    quem registrou, e o período começa no acolhimento quando ninguém diz a data;
 *  - o papel traz o conteúdo inteiro de cada registro, um ano por seção, sem os tipos
 *    desmarcados e sem os registros tirados um a um, e diz quantos foram tirados;
 *  - o sigiloso de saúde e o relato restrito saem só com o dia e o tipo;
 *  - gera e lê quem lê o atendimento técnico: a Enfermagem e o educador, não.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import JSZip from 'jszip';
import { writeFileSync } from 'node:fs';
import { AppModule } from '../src/app.module';
import { hojeNaInstituicao, isoNaInstituicao } from '../src/kernel/common/tempo';
import { TIPOS_DA_HISTORIA } from '../src/modules/reports/rotulos-dos-registros';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

function diasAtras(n: number): string {
  const d = new Date(`${hojeNaInstituicao()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}
const br = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

describe('A história da criança em ordem de data', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  let AI3 = '', crianca = '', ocorrencia = '';
  const INGRESSO = diasAtras(3 * 365);
  const D_ANTIGO = diasAtras(1000), D_MEIO = diasAtras(400), D_RECENTE = diasAtras(15);
  const auth = (x: string) => ({ Authorization: `Bearer ${x}` });
  const post = (tok: string, url: string, body: any) =>
    request(http).post(`/api/v1${url}`).set(auth(tok)).send(body);
  const get = (tok: string, url: string) => request(http).get(`/api/v1${url}`).set(auth(tok));
  const papel = async (id: string) => {
    const p = await post(t.tecnica, `/reports/${id}/preview`, {});
    expect(p.status).toBe(201);
    return p.body.secoes as { titulo: string; paragrafos?: string[] }[];
  };
  const texto = (secoes: { paragrafos?: string[] }[]) =>
    secoes.map((s) => (s.paragrafos ?? []).join('\n')).join('\n');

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
      lider: 'lider.ai3@paodospobres.dev', enfermagem: 'enfermagem@paodospobres.dev',
      coord: 'coord.ai3@paodospobres.dev', coord4: 'coord.ai4@paodospobres.dev',
    })) {
      t[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
    }
    const nova = await post(t.tecnica, '/people/admission', {
      houseId: AI3,
      pessoa: { fullName: 'Criança da História (fictícia)', socialName: 'História', birthDate: '2013-08-08' },
      acolhimento: { admittedOn: INGRESSO, broughtBy: 'Conselho Tutelar',
                     provisionalReason: 'Fixture de teste, sem documentos.',
                     capacityReason: 'Fixture de teste automatizado da história em ordem de data.' },
      judicial: { reasonCategory: 'negligencia', determiningBody: 'vara_da_infancia' },
    });
    expect(nova.status).toBe(201);
    crianca = nova.body.personId;

    /* Registrados fora de ordem, para a ordem ser do dia e não de quando entrou no sistema. */
    expect((await post(t.tecnica, `/people/${crianca}/technical-sessions`, {
      area: 'psicologia', dia: D_RECENTE, hora: '09:00',
      relato: 'Trabalhamos o retorno à escola, com desenho (fictício).',
      ondeFoi: 'interno', local: 'Sala da técnica', forma: 'individual',
    })).status).toBe(201);
    expect((await post(t.educador, '/nursing/evolutions', {
      personId: crianca, houseId: AI3, tipo: 'consulta', local: 'UBS Fictícia da História',
      quandoAconteceu: isoNaInstituicao(D_ANTIGO, '10:00'), estadoRetorno: 'Voltou animada da consulta antiga (fictício).',
    })).status).toBe(201);
    expect((await post(t.educador, '/nursing/evolutions', {
      personId: crianca, houseId: AI3, tipo: 'consulta', local: 'Ambulatório Fictício',
      quandoAconteceu: isoNaInstituicao(D_MEIO, '14:00'), estadoRetorno: 'Conteúdo sigiloso que não pode sair (fictício).',
    })).status).toBe(201);
    const oc = await post(t.lider, '/incidents', {
      houseId: AI3, categoria: 'desorganizacao_relevante', quando: isoNaInstituicao(D_MEIO, '22:00'),
      acolhidos: [crianca], fato: 'Ocorrência fictícia que a técnica vai tirar do relatório.',
    });
    expect(oc.status).toBe(201);
    ocorrencia = oc.body.id;
    expect((await post(t.tecnica, `/nursing/education/${crianca}/evolutions`, {
      houseId: AI3, em: D_ANTIGO, texto: 'Primeira evolução escolar da história (fictícia).',
    })).status).toBe(201);
    expect((await post(t.tecnica, `/people/${crianca}/encontros-e-visitas`, {
      tipo: 'encontro_familiar', local: 'na_casa', quem: 'A tia (fictícia)', dia: D_MEIO,
      relato: 'A tia trouxe fotos da família (fictício).',
    })).status).toBe(201);
    expect((await post(t.tecnica, '/impacto/marcos', {
      personId: crianca, tipo: 'aprovacao_escolar', quando: D_RECENTE, descricao: 'Passou para o sexto ano (fictício).',
    })).status).toBe(201);

    /* O relato do meio fica sigiloso: o Gestor Geral lê o relatório guardado e não lê o sigilo. */
    const h = await get(t.tecnica, `/nursing/history/${crianca}`);
    const sig = h.body.evolucoes.find((e: any) => String(e.estadoRetorno ?? '').startsWith('Conteúdo sigiloso'));
    expect(sig).toBeTruthy();
    expect((await post(t.tecnica, `/nursing/health-records/${sig.id}/confidential`,
      { qual: 'atendimento', sigiloso: true })).status).toBe(201);
  });

  afterAll(async () => {
    const r = await post(t.tecnica, `/people/${crianca}/discharge`, { motivo: 'Encerramento de fixture de teste' });
    expect([200, 201]).toContain(r.status);
    await app.close(); await admin.end();
  });

  it('a prévia traz cada registro do mais antigo ao mais recente, com quem registrou, desde o acolhimento', async () => {
    const r = await post(t.tecnica, '/reports/historia/previa', { personId: crianca });
    expect(r.status).toBe(201);
    expect(r.body.de).toBe(INGRESSO);
    expect(r.body.ate).toBe(hojeNaInstituicao());
    const regs = r.body.registros as { chave: string; tipo: string; dia: string; hora: string | null; titulo: string; por: string | null }[];
    const ordem = regs.map((x) => `${x.dia} ${x.hora ?? '12:00'}`);
    expect(ordem).toEqual([...ordem].sort());
    expect(regs[0].dia).toBe(INGRESSO);
    expect(regs[0].titulo).toMatch(/^Acolhimento/);
    for (const tipo of ['casa', 'saude', 'ocorrencias', 'atendimentos', 'escola', 'familia', 'conquistas']) {
      expect(regs.some((x) => x.tipo === tipo)).toBe(true);
    }
    expect(regs.filter((x) => x.tipo !== 'casa').every((x) => !!x.por)).toBe(true);
    expect(r.body.tipos.map((x: any) => x.cod)).toEqual(TIPOS_DA_HISTORIA.map((x) => x.cod));
    expect(r.body.tipos.find((x: any) => x.cod === 'saude').quantos).toBe(2);
  });

  it('o papel traz cada registro inteiro, um ano por seção, sem o que foi tirado, e diz quanto foi tirado', async () => {
    const previa = await post(t.tecnica, '/reports/historia/previa', { personId: crianca });
    const daOcorrencia = previa.body.registros.find((x: any) => x.chave === `ocorrencia:${ocorrencia}`);
    expect(daOcorrencia).toBeTruthy();
    const g = await post(t.tecnica, '/reports', {
      kind: 'historia', personId: crianca, de: previa.body.de, ate: previa.body.ate,
      finalidade: 'Suíte da história em ordem de data (fictício)',
      partes: TIPOS_DA_HISTORIA.map((x) => x.cod).filter((x) => x !== 'conquistas'),
      retirados: [daOcorrencia.chave],
    });
    expect(g.status).toBe(201);
    const secoes = await papel(g.body.id);
    const titulos = secoes.map((s) => s.titulo);
    expect(titulos[0]).toBe('Identificação');
    expect(titulos[1]).toBe('O que entra neste relatório');
    const anos = titulos.filter((x) => /^\d{4}$/.test(x));
    expect(anos).toEqual([...new Set([INGRESSO, D_ANTIGO, D_MEIO, D_RECENTE].map((d) => d.slice(0, 4)))].sort());
    const tudo = texto(secoes);
    /* O conteúdo inteiro, e não uma linha: o que foi trabalhado e a volta da consulta. */
    expect(tudo).toContain('Trabalhamos o retorno à escola, com desenho (fictício).');
    expect(tudo).toContain('Voltou animada da consulta antiga (fictício).');
    expect(tudo).toContain('A tia trouxe fotos da família (fictício).');
    expect(tudo).toContain(`${br(D_ANTIGO)}, 10:00 · Consulta`);
    expect(tudo).toMatch(/registrou [^\n]+, Educador social/);
    /* O que foi tirado não sai, e o papel diz quanto saiu. */
    expect(tudo).not.toContain('Ocorrência fictícia que a técnica vai tirar');
    expect(tudo).not.toContain('Passou para o sexto ano');
    expect(tudo).toContain('Um registro foi retirado um a um por quem gerou o relatório.');
    expect(tudo).toContain('Ficaram de fora, por escolha de quem gerou: Conquistas e vivências.');
    /* O sigiloso sai só com o dia e o tipo. */
    expect(tudo).not.toContain('Conteúdo sigiloso que não pode sair');
    expect(tudo).toContain('Registro sigiloso de saúde.');
    /* Dentro do ano, a ordem é a do dia. */
    const doMeio = (secoes.find((s) => s.titulo === D_MEIO.slice(0, 4))?.paragrafos ?? []).join('\n');
    /* O encontro só tem o dia e vai ao meio-dia; a consulta das 14:00 vem depois dele. */
    const encontro = doMeio.indexOf(`${br(D_MEIO)} · Encontro familiar`);
    expect(encontro).toBeGreaterThan(-1);
    expect(encontro).toBeLessThan(doMeio.indexOf(`${br(D_MEIO)}, 14:00`));
  });

  it('o Word abre, com o cabeçalho de cada registro em negrito e o conteúdo inteiro', async () => {
    const g = await post(t.tecnica, '/reports', {
      kind: 'historia', personId: crianca, de: INGRESSO, ate: hojeNaInstituicao(),
      finalidade: 'Suíte da história, o Word (fictício)',
    });
    expect(g.status).toBe(201);
    const w = await post(t.tecnica, `/reports/${g.body.id}/export`,
      { formato: 'documento', finalidade: 'Suíte da história, o Word (fictício)' });
    expect(w.status).toBe(201);
    const bytes = Buffer.from(w.body.conteudoBase64, 'base64');
    if (process.env.DOCUMENTOS_DIR) writeFileSync(`${process.env.DOCUMENTOS_DIR}/historia.docx`, bytes);
    const xml = await (await JSZip.loadAsync(bytes)).file('word/document.xml')!.async('string');
    /* O cabeçalho da consulta antiga, num run em negrito; o conteúdo dela, num run sem. */
    const cabeca = `${br(D_ANTIGO)}, 10:00 · Consulta`;
    const run = xml.split('<w:r>').find((r) => r.includes(cabeca));
    expect(run).toBeTruthy();
    expect(run).toMatch(/<w:b\/>|<w:b /);
    const conteudo = xml.split('<w:r>').find((r) => r.includes('Voltou animada da consulta antiga'));
    expect(conteudo).not.toMatch(/<w:b\/>|<w:b /);
  });

  it('gera e lê a história quem lê o atendimento técnico; a Enfermagem e o educador, não', async () => {
    expect((await get(t.enfermagem, '/reports/kinds')).body.some((x: any) => x.cod === 'historia')).toBe(false);
    expect((await get(t.tecnica, '/reports/kinds')).body.some((x: any) => x.cod === 'historia')).toBe(true);
    const corpo = { kind: 'historia', personId: crianca, de: INGRESSO, ate: hojeNaInstituicao(),
                    finalidade: 'Tentativa de quem não gera a história (fictício)' };
    expect((await post(t.enfermagem, '/reports', corpo)).status).toBe(403);
    expect((await post(t.enfermagem, '/reports/historia/previa', { personId: crianca })).status).toBe(403);
    expect((await post(t.educador, '/reports/historia/previa', { personId: crianca })).status).toBe(403);
    /* O relatório guardado: a Enfermagem lê os relatórios da casa, e este não. */
    const g = await post(t.coord, '/reports', { ...corpo, finalidade: 'Relatório guardado da suíte (fictício)' });
    expect(g.status).toBe(201);
    const lista = await get(t.enfermagem, `/reports?personId=${crianca}`);
    expect((lista.body ?? []).some((x: any) => x.id === g.body.id)).toBe(false);
    expect([403, 404]).toContain((await post(t.enfermagem, `/reports/${g.body.id}/preview`, {})).status);
  });

  it('a prévia recusa o que não é da casa, e o pedido recusa lista que não veio inteira', async () => {
    expect((await post(t.coord4, '/reports/historia/previa', { personId: crianca })).status).toBe(404);
    expect((await post(t.tecnica, '/reports/historia/previa', { personId: 'x' })).status).toBe(400);
    const corpo = { kind: 'historia', personId: crianca, de: INGRESSO, ate: hojeNaInstituicao(),
                    finalidade: 'Pedido malformado da suíte (fictício)' };
    expect((await post(t.tecnica, '/reports', { ...corpo, retirados: 'tudo' })).status).toBe(400);
    expect((await post(t.tecnica, '/reports', { ...corpo, partes: ['o_que_nao_existe'] })).status).toBe(400);
    expect((await post(t.tecnica, '/reports', { ...corpo, kind: 'individual', retirados: [] })).status).toBe(400);
  });
});
