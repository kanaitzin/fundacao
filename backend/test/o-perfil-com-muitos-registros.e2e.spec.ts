/**
 * O PERFIL COM MUITOS REGISTROS (fase 368, pedido de 09/12: *"crie lá 30 registros de
 * todos os lugares [...] se aparece o nome de quem registrou e o lugar, se fica em ordem
 * linear por data [...] se o relatório monta certinho"*).
 *
 * Com trinta registros de cada tipo no perfil de uma criança, o que a suíte não via:
 *  - o relatório individual datava a evolução escolar, a memória e a entrada um dia
 *    antes (a coluna `date` lida como meia-noite de Greenwich);
 *  - "Marcos e conquistas" trazia só as memórias, e as conquistas não chegavam;
 *  - o documento saía com "urgencia", "(concluido)" e "aprovacao_escolar:";
 *  - as fontes do acompanhamento saíam na ordem do alfabeto do dia da semana
 *    (`String()` de um Date), com o atendimento técnico sempre no fim;
 *  - o histórico de saúde contava cada ida ao médico duas vezes (a consulta e o
 *    relato de quem acompanhou), e agora o relato diz de qual consulta é;
 *  - o último contato com a família dizia "não há visita" com encontros registrados.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { hojeNaInstituicao, isoNaInstituicao } from '../src/kernel/common/tempo';
import {
  ROTULO_DO_ATENDIMENTO_DE_SAUDE, ROTULO_DO_MARCO, TIPOS_DE_MARCO,
} from '../src/modules/reports/rotulos-dos-registros';
import { folhaDoPeriodo } from '../src/modules/reports/periodo-folha';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

/** AAAA-MM-DD de n dias antes de hoje, no calendário de Porto Alegre. */
function diasAtras(n: number): string {
  const d = new Date(`${hojeNaInstituicao()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}
const br = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

describe('O perfil com muitos registros', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  let AI3 = '', crianca = '', followupId = '';
  const D1 = diasAtras(10), D0 = diasAtras(11), DM = diasAtras(12);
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
      lider: 'lider.ai3@paodospobres.dev', enfermagem: 'enfermagem@paodospobres.dev',
    })) {
      t[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
    }
    const nova = await post(t.tecnica, '/people/admission', {
      houseId: AI3,
      pessoa: { fullName: 'Criança dos Muitos Registros (fictícia)', socialName: 'Muitos', birthDate: '2015-03-03' },
      acolhimento: { broughtBy: 'Conselho Tutelar', provisionalReason: 'Fixture de teste, sem documentos.',
                     capacityReason: 'Fixture de teste automatizado do perfil com muitos registros.' },
      judicial: { reasonCategory: 'negligencia', determiningBody: 'vara_da_infancia' },
    });
    expect(nova.status).toBe(201);
    crianca = nova.body.personId;

    /* Um dia com três registros de origens diferentes, em horas que o texto ordenaria errado. */
    expect((await post(t.tecnica, `/people/${crianca}/technical-sessions`, {
      area: 'psicologia', dia: D1, hora: '09:00', relato: 'Atendimento fictício da suíte dos muitos registros.',
      ondeFoi: 'interno', local: 'Sala da técnica', forma: 'individual',
    })).status).toBe(201);
    expect((await post(t.educador, '/nursing/evolutions', {
      personId: crianca, houseId: AI3, tipo: 'urgencia', local: 'UPA Fictícia',
      quandoAconteceu: isoNaInstituicao(D1, '15:00'), estadoRetorno: 'Voltou tranquila (fictício).',
    })).status).toBe(201);
    const oc = await post(t.lider, '/incidents', {
      houseId: AI3, categoria: 'desorganizacao_relevante', quando: isoNaInstituicao(D0, '23:30'),
      acolhidos: [crianca], fato: 'Ocorrência fictícia da suíte dos muitos registros, à noite.',
    });
    expect(oc.status).toBe(201);
    expect((await post(t.tecnica, `/people/${crianca}/memories`, {
      tipo: 'aniversario', quando: DM, descricao: 'Memória fictícia da suíte dos muitos registros.',
    })).status).toBe(201);
    expect((await post(t.tecnica, '/impacto/marcos', {
      personId: crianca, tipo: 'aprovacao_escolar', quando: D1, descricao: 'Conquista fictícia da suíte.',
    })).status).toBe(201);
    expect((await post(t.tecnica, `/nursing/education/${crianca}/evolutions`, {
      houseId: AI3, em: DM, texto: 'Evolução escolar fictícia da suíte dos muitos registros.',
    })).status).toBe(201);
    expect((await post(t.tecnica, `/people/${crianca}/encontros-e-visitas`, {
      tipo: 'encontro_familiar', local: 'na_casa', quem: 'A avó (fictícia)', dia: D1,
      relato: 'Encontro fictício da suíte dos muitos registros.',
    })).status).toBe(201);

    /* A convivência com a avó e uma internação, para o Individual completo (item 58(b)). */
    const contato = await post(t.tecnica, `/people/${crianca}/contacts`,
      { nome: 'Avó da suíte (fictícia)', vinculo: 'avo_f' });
    expect(contato.status).toBe(201);
    const ida = await post(t.tecnica, '/people/family-stays', {
      personId: crianca, contatoId: contato.body.id,
      inicio: isoNaInstituicao(D0, '09:00'), retornoPrevisto: isoNaInstituicao(D1, '18:00'),
      finalidade: 'Fim de semana fictício com a avó.',
    });
    expect(ida.status).toBe(201);
    expect((await post(t.educador, `/people/family-stays/${ida.body.id}/return`,
      { quando: isoNaInstituicao(D1, '18:00'), nota: 'Voltou contando do almoço.' })).status).toBe(201);
    const h = await post(t.tecnica, '/nursing/hospitalizations',
      { personId: crianca, houseId: AI3, hospital: 'Hospital Fictício da Suíte', motivo: 'Observação (fictício).' });
    expect(h.status).toBe(201);
    expect((await post(t.tecnica, `/nursing/hospitalizations/${h.body.id}/close`,
      { desfecho: 'alta', observacao: 'Alta fictícia.' })).status).toBe(201);

    const { rows: [f] } = await admin.query(
      `INSERT INTO followup (person_id, house_id, episode_id, kind, period_start, period_end)
       SELECT $1, $2, e.id, 'mensal', $3::date, $4::date FROM care_episode e
        WHERE e.person_id = $1 ORDER BY e.number DESC LIMIT 1 RETURNING id`,
      [crianca, AI3, diasAtras(20), hojeNaInstituicao()]);
    followupId = f.id;
  });

  afterAll(async () => {
    await admin.query(`DELETE FROM followup_source WHERE followup_id = $1`, [followupId]);
    await admin.query(`DELETE FROM followup WHERE id = $1`, [followupId]);
    const r = await post(t.tecnica, `/people/${crianca}/discharge`, { motivo: 'Encerramento de fixture de teste' });
    expect([200, 201]).toContain(r.status);
    await app.close(); await admin.end();
  });

  it('os nomes repetidos nos documentos são os da Enfermagem e os do vocabulário das conquistas', async () => {
    const op = await get(t.tecnica, `/nursing/evolutions/options?personId=${crianca}`);
    expect(op.status).toBe(200);
    expect(ROTULO_DO_ATENDIMENTO_DE_SAUDE)
      .toEqual(Object.fromEntries(op.body.tipos.map((x: any) => [x.cod, x.label])));
    const voc = await get(t.tecnica, '/impacto/vocabulario');
    if (voc.status === 200) expect(voc.body.tipos).toEqual(TIPOS_DE_MARCO);
    expect(ROTULO_DO_MARCO.aprovacao_escolar).toBe('Passou de ano');
  });

  it('as fontes do acompanhamento saem pelo instante, com o atendimento técnico no lugar dele', async () => {
    const r = await get(t.tecnica, `/followups/${followupId}/sources`);
    expect(r.status).toBe(200);
    const ordem = r.body.candidatos.map((c: any) => c.tipo);
    /* Saúde às 15h do dia D1, atendimento técnico no D1 (meio-dia), ocorrência na noite de antes. */
    expect(ordem).toEqual(['saude', 'atendimento_tecnico', 'ocorrencia']);
    const titulos = r.body.candidatos.map((c: any) => c.titulo);
    expect(titulos).toEqual(['Urgência', 'Psicologia', 'Desorganização com repercussão relevante']);
  });

  it('o relatório individual data cada registro no dia dele, traz as conquistas e fala sem código', async () => {
    const g = await post(t.tecnica, '/reports', {
      kind: 'individual', personId: crianca, houseId: AI3, de: diasAtras(20), ate: hojeNaInstituicao(),
      finalidade: 'Suíte do perfil com muitos registros (fictício)',
    });
    expect(g.status).toBe(201);
    const p = await post(t.tecnica, `/reports/${g.body.id}/preview`, {});
    expect(p.status).toBe(201);
    const secao = (titulo: string) => (p.body.secoes.find((s: any) => s.titulo === titulo)?.paragrafos ?? []).join('\n');
    const marcos = secao('Marcos e conquistas do período');
    expect(marcos).toContain(`${br(D1)}: Passou de ano. Conquista fictícia da suíte.`);
    expect(marcos).toContain(`${br(DM)}: Aniversário. Memória fictícia`);
    expect(secao('Escola, cursos e apoios')).toContain(`${br(DM)}: Evolução escolar fictícia`);
    expect(secao('Saúde e medicação')).toContain(`${br(D1)} Urgência, UPA Fictícia.`);
    const tudo = JSON.stringify(p.body);
    for (const cod of ['urgencia', 'aprovacao_escolar', 'aniversario', '(concluido)', 'desorganizacao_relevante']) {
      expect(tudo).not.toContain(cod);
    }
  });

  it('o relatório do período da casa diz o tipo pelo nome e põe os fatos em ordem cronológica', async () => {
    const r = await post(t.tecnica, '/reports/period/preview', { houseId: AI3, de: diasAtras(20), ate: hojeNaInstituicao() });
    expect(r.status).toBe(201);
    const conquistas = r.body.secoes.find((s: any) => s.titulo === 'Conquistas');
    expect(conquistas).toBeTruthy();
    const linhas: string[][] = conquistas.tabela.linhas;
    expect(linhas.some((l) => l[2].startsWith('Passou de ano: Conquista fictícia da suíte.'))).toBe(true);
    expect(JSON.stringify(r.body)).not.toContain('aprovacao_escolar');
    for (const s of r.body.secoes.filter((x: any) => x.tabela?.cabecalho?.[0] === 'Data')) {
      const datas = s.tabela.linhas.map((l: string[]) => l[0].split('/').reverse().join('-'));
      expect(datas).toEqual([...datas].sort());
    }
    /* A folha é a mesma regra no protótipo: a ordem mora nela, e não na consulta. */
    const folha = folhaDoPeriodo({
      casa: { id: AI3, codigo: 'AI3', nome: 'Casa 03' }, periodo: { de: DM, ate: D1, dias: 3 },
      periodoAnterior: { de: DM, ate: D1 }, alimentacao: [], ressalvas: [],
      numeros: r.body.numeros ?? {} as any,
      secoes: [{ cod: 'conquista', label: 'Conquistas', ajuda: '', truncada: false, linhas: [
        { quando: D1, quem: 'A', titulo: 'x', texto: 'depois', autor: null },
        { quando: DM, quem: 'A', titulo: 'x', texto: 'antes', autor: null }] }],
    } as any, { nome: 'Suíte', cargo: 'Equipe técnica' } as any);
    const t0 = (folha.secoes[0] as any).tabela.linhas.map((l: string[]) => l[2]);
    expect(t0).toEqual(['x: antes', 'x: depois']);
  });

  it('o relato de quem acompanhou diz de qual consulta é, e o histórico não conta a ida ao médico duas vezes', async () => {
    const h = await get(t.tecnica, `/nursing/history/${crianca}`);
    expect(h.status).toBe(200);
    expect(h.body.evolucoes).toHaveLength(1);
    expect(h.body.atendimentos.map((a: any) => a.id)).toContain(h.body.evolucoes[0].consultaId);
  });

  it('o relato sigiloso diz de qual consulta é, e nada do que foi contado, a quem não lê o sigilo', async () => {
    const h = await get(t.tecnica, `/nursing/history/${crianca}`);
    const ev = h.body.evolucoes[0];
    expect((await post(t.tecnica, `/nursing/health-records/${ev.id}/confidential`,
      { qual: 'atendimento', sigiloso: true })).status).toBe(201);
    const doEducador = await get(t.educador, `/nursing/history/${crianca}`);
    expect(doEducador.status).toBe(200);
    const oculto = doEducador.body.evolucoes.find((e: any) => e.id === ev.id);
    expect(oculto.conteudoOculto).toBe(true);
    expect(oculto.consultaId).toBe(ev.consultaId);
    expect(JSON.stringify(oculto)).not.toContain('Voltou tranquila');
  });

  it('o período da casa sai de uma criança só, com as partes escolhidas (item 58(a))', async () => {
    const corpo = { houseId: AI3, de: diasAtras(20), ate: hojeNaInstituicao() };
    const so = await post(t.tecnica, '/reports/period/preview', { ...corpo, personId: crianca });
    expect(so.status).toBe(201);
    expect(so.body.titulo).toBe('Relatório do período de Muitos');
    const conquistas = so.body.secoes.find((s: any) => s.titulo === 'Conquistas');
    expect(conquistas.tabela.linhas.every((l: string[]) => l[1] === 'Muitos')).toBe(true);
    const ocorrencias = so.body.secoes.find((s: any) => s.titulo === 'Ocorrências');
    expect(ocorrencias.tabela.linhas.map((l: string[]) => l[2]).join(' ')).toContain('Ocorrência fictícia da suíte');
    const titulos = so.body.secoes.map((s: any) => s.titulo);
    /* A observação do turno e os números são da casa inteira: não saem na folha de uma criança. */
    expect(titulos).not.toContain('Observações do turno');
    expect(titulos).not.toContain('Síntese do período');

    const parte = await post(t.tecnica, '/reports/period/preview', { ...corpo, partes: ['conquista'] });
    expect(parte.status).toBe(201);
    expect(parte.body.secoes.map((s: any) => s.titulo)).toEqual(['Conquistas']);
    const tela = await get(t.tecnica, `/reports/period?houseId=${AI3}&de=${corpo.de}&ate=${corpo.ate}`
      + `&partes=conquista,numeros&personId=`);
    expect(tela.status).toBe(200);
    expect(tela.body.escolha.partes).toEqual(['conquista', 'numeros']);

    expect((await post(t.tecnica, '/reports/period/preview', { ...corpo, partes: ['o_que_nao_existe'] })).status).toBe(400);
    expect((await post(t.tecnica, '/reports/period/preview', { ...corpo, partes: [] })).status).toBe(400);
    const { rows: [fora] } = await admin.query(
      `SELECT s.person_id FROM house_stay s JOIN house h ON h.id = s.house_id
        WHERE h.code <> 'AI3' AND s.status = 'ativa' LIMIT 1`);
    expect((await post(t.tecnica, '/reports/period/preview', { ...corpo, personId: fora.person_id })).status).toBe(404);
  });

  it('o Individual completo traz os atendimentos técnicos, os encontros, a convivência e a internação (item 58(b))', async () => {
    const g = await post(t.tecnica, '/reports', {
      kind: 'individual', personId: crianca, houseId: AI3, de: diasAtras(20), ate: hojeNaInstituicao(),
      finalidade: 'Suíte do perfil com muitos registros (fictício)',
    });
    const p = await post(t.tecnica, `/reports/${g.body.id}/preview`, {});
    const secao = (titulo: string) => (p.body.secoes.find((s: any) => s.titulo === titulo)?.paragrafos ?? []).join('\n');
    expect(secao('Atendimentos da equipe técnica')).toContain(`${br(D1)}, 09:00: Psicologia, na casa, Sala da técnica.`);
    /* O que foi trabalhado não vai ao relatório guardado: a Enfermagem o lê. */
    expect(JSON.stringify(p.body)).not.toContain('Atendimento fictício da suíte');
    expect(secao('Encontros e visitas')).toContain(`${br(D1)}: Encontro familiar, na casa. Com A avó (fictícia).`);
    expect(secao('Convivência familiar')).toContain('com Avó da suíte (fictícia). Fim de semana fictício com a avó.');
    expect(secao('Internações hospitalares')).toContain('Hospital Fictício da Suíte.');

    /* A Enfermagem gera o relatório sem os atendimentos técnicos, e nem os vê na escolha. */
    const tipos = await get(t.enfermagem, '/reports/kinds');
    expect(tipos.body.find((x: any) => x.cod === 'individual').partes).not.toContain('Atendimentos da equipe técnica');
    const ge = await post(t.enfermagem, '/reports', {
      kind: 'individual', personId: crianca, houseId: AI3, de: diasAtras(20), ate: hojeNaInstituicao(),
      finalidade: 'Suíte do perfil com muitos registros (fictício)',
    });
    expect(ge.status).toBe(201);
    const pe = await post(t.enfermagem, `/reports/${ge.body.id}/preview`, {});
    expect(pe.body.secoes.map((s: any) => s.titulo)).not.toContain('Atendimentos da equipe técnica');
  });

  it('quem gera o Individual completo escolhe as partes, e a identificação e a avaliação ficam (item 58(c))', async () => {
    const g = await post(t.tecnica, '/reports', {
      kind: 'individual', personId: crianca, houseId: AI3, de: diasAtras(20), ate: hojeNaInstituicao(),
      finalidade: 'Suíte do perfil com muitos registros (fictício)', partes: ['Encontros e visitas'],
    });
    expect(g.status).toBe(201);
    const p = await post(t.tecnica, `/reports/${g.body.id}/preview`, {});
    expect(p.body.secoes.map((s: any) => s.titulo))
      .toEqual(['Identificação', 'Encontros e visitas', 'Avaliação técnica', 'Encaminhamentos']);
    for (const partes of [[], ['Parte que não existe']]) {
      expect((await post(t.tecnica, '/reports', {
        kind: 'individual', personId: crianca, houseId: AI3, de: diasAtras(20), ate: hojeNaInstituicao(),
        finalidade: 'Suíte do perfil com muitos registros (fictício)', partes,
      })).status).toBe(400);
    }
    expect((await post(t.tecnica, '/reports', {
      kind: 'semanal', personId: crianca, houseId: AI3, de: diasAtras(7), ate: hojeNaInstituicao(),
      finalidade: 'Suíte do perfil com muitos registros (fictício)', partes: ['Encontros e visitas'],
    })).status).toBe(400);
  });

  it('o encontro com a família registrado no perfil conta no último contato', async () => {
    const r = await get(t.tecnica, `/people/${crianca}/visitas`);
    expect(r.status).toBe(200);
    expect(r.body.ultimoContato.ultimaVisita).toBe(D1);
    expect(r.body.ultimoContato.frases[0]).toContain(br(D1));
  });
});
