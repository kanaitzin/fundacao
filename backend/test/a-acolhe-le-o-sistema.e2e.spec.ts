/**
 * A ACOLHE+AI LÊ O SISTEMA, SEM MODELO (fase 333; o caminho da 332, pauta F54a).
 *
 * No 1.0 a Acolhe+AI não tem modelo, e até aqui não lia dado nenhum: *tem dose atrasada?*
 * só levava à Saúde. Agora umas perguntas de todo dia se respondem lendo as MESMAS rotas que
 * as telas usam, com a sessão de quem pergunta (`frontend/src/acolhe-que-le.ts`).
 *
 * O que se cobra aqui:
 *  - que pergunta é pergunta, e pedido de registrar não é (vai ao formulário, como sempre);
 *  - que a resposta escrita com o que o SERVIDOR DE VERDADE devolve diz o que está lá: cada
 *    nome, cada dose, cada alergia; se o nome de um campo mudar de um lado só, reprova (a
 *    lição da Transferência, fase 331, que saía em branco);
 *  - que quem não alcança a casa recebe a recusa, e não um vazio que mente;
 *  - que toda rota que ela lê está no catálogo de leitura da Acolhe+AI;
 *  - que a frase é de colega: sem travessão, sem lista, sem "undefined".
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { rotaDeLeituraPermitida } from '../src/modules/assistente';
import {
  ContextoQueLe, FINALIZADOS_DO_DIA, Lido, PerguntaQueLe, criancaDaPergunta, perguntaQueLe, respostaQueLe,
  rotasDaPergunta,
} from '../../frontend/src/acolhe-que-le';

const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';
const SENHA = 'senha-dev-123';

describe('A Acolhe+AI lê o sistema, sem modelo', () => {
  let app: INestApplication, http: any, admin: Client;
  const tok: Record<string, string> = {};
  let AI3 = '', hoje = '';

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
    http = app.getHttpServer();
    AI3 = (await admin.query(`SELECT id FROM house WHERE code = 'AI3'`)).rows[0].id;
    /* O dia vem do banco, no fuso da instituição (regra 13 do §6). */
    hoje = (await admin.query(`SELECT app_hoje()::text AS d`)).rows[0].d;
    for (const [k, email] of [['edu', 'educador.ai3'], ['tec', 'tecnica.ai3'], ['edu4', 'educador.ai4']] as const) {
      tok[k] = (await request(http).post('/api/v1/auth/login')
        .send({ email: `${email}@paodospobres.dev`, password: SENHA })).body.token;
      expect(tok[k]).toBeTruthy();
    }
  });

  afterAll(async () => { await app.close(); await admin.end(); });

  /** O mesmo caminho do `acolhe.tsx`: lê cada rota com a sessão da pessoa. */
  async function ler(quem: string, p: PerguntaQueLe, ctx: ContextoQueLe): Promise<Lido[]> {
    const rotas = rotasDaPergunta(p, ctx);
    for (const r of rotas) expect(rotaDeLeituraPermitida(r)).toBe(true);
    return Promise.all(rotas.map(async (r) => {
      const res = await request(http).get(`/api/v1${r}`).set({ Authorization: `Bearer ${tok[quem]}` });
      return res.status === 200 ? { ok: true as const, corpo: res.body } : { ok: false as const, status: res.status };
    }));
  }
  const contexto = (extra: Partial<ContextoQueLe> = {}): ContextoQueLe => {
    return { casaId: AI3, hoje, diaDoPlantao: hoje, turnoDeAgora: 'diurno', agora: Date.now(), ...extra };
  };
  /** O texto dela, sem o que veio do registro (o nome de um remédio pode ter travessão). */
  const deColega = (frase: string, doRegistro: string[] = []) => {
    expect(frase).not.toMatch(/undefined|NaN|null|\[object/);
    const delas = doRegistro.filter(Boolean).reduce((t, d) => t.split(d).join('X'), frase);
    expect(delas).not.toMatch(/ — | – |\n\s*[-*•] /);
    expect(frase.length).toBeGreaterThan(20);
  };

  it('reconhece a pergunta de todo dia, e deixa o pedido de registrar ir ao formulário', () => {
    const casos: [string, PerguntaQueLe | null][] = [
      ['tem dose atrasada?', 'doses'],
      ['Tem algum remédio pra dar agora?', 'doses'],
      ['quem toma remédio agora', 'doses'],
      ['quem está na casa?', 'quem_na_casa'],
      ['quantas crianças tem hoje', 'quem_na_casa'],
      ['quem está fora?', 'quem_fora'],
      ['quem tá com a família', 'quem_fora'],
      ['quem está de plantão', 'plantao'],
      ['quem trabalha hoje à noite?', 'plantao'],
      ['o que está pendente?', 'pendente'],
      ['o que falta fazer no turno', 'pendente'],
      ['a Alice tem alergia?', 'alergias'],
      ['o que a Alice não pode comer?', 'alergias'],
      ['quando é a consulta do Bruno?', 'compromissos'],
      ['tem compromisso da Lara essa semana?', 'compromissos'],
      ['cadastrar a alergia da Alice', null],
      ['marcar consulta do Bruno', null],
      ['registrar a dose da Lara', null],
      ['a Alice foi ao dentista hoje de manhã', null],
      ['oi, bom dia', null],
    ];
    for (const [frase, esperado] of casos) expect([frase, perguntaQueLe(frase)]).toEqual([frase, esperado]);
  });

  it('acha a criança pelo primeiro nome, e as duas quando o nome se repete', () => {
    const lista = [{ id: '1', nome: 'Alice Souza' }, { id: '2', nome: 'Bruno Lima' }, { id: '3', nome: 'Alice Ramos' }];
    expect(criancaDaPergunta('a Alice tem alergia?', lista).map((c) => c.id)).toEqual(['1', '3']);
    expect(criancaDaPergunta('a Alice Ramos tem alergia?', lista).map((c) => c.id)).toEqual(['3']);
    expect(criancaDaPergunta('a Lara tem alergia?', lista)).toEqual([]);
  });

  it('quem está na casa: cada criança que a casa tem aparece pelo nome', async () => {
    const ctx = contexto();
    const lidos = await ler('edu', 'quem_na_casa', ctx);
    expect(lidos[0].ok).toBe(true);
    const lista: { nome: string }[] = (lidos[0] as any).corpo;
    expect(lista.length).toBeGreaterThan(0);
    const frase = respostaQueLe('quem_na_casa', lidos, ctx);
    deColega(frase);
    expect(frase).toContain(`A casa tem ${lista.length} `);
    for (const c of lista) expect(frase).toContain(c.nome);
    deColega(respostaQueLe('quem_fora', lidos, ctx));
  });

  it('as doses: depois do último horário, toda dose sem confirmação aparece com o remédio e a criança', async () => {
    const lidos = await ler('edu', 'doses', contexto());
    expect(lidos[0].ok).toBe(true);
    const doses: { horario: string; pendente: boolean; medicamento: string; acolhido: { nome: string } }[] = (lidos[0] as any).corpo;
    const ultimo = Math.max(0, ...doses.map((d) => new Date(d.horario).getTime()));
    const frase = respostaQueLe('doses', lidos, contexto({ agora: ultimo + 60_000 }));
    deColega(frase, doses.map((d) => `${d.medicamento} ${(d as any).dose ?? ''}`.trim()).concat(doses.map((d) => d.medicamento)));
    const pendentes = doses.filter((d) => d.pendente);
    if (!pendentes.length) expect(frase).toMatch(/nenhuma dose passou da hora/);
    for (const d of pendentes) {
      expect(frase).toContain(d.medicamento);
      expect(frase).toContain(d.acolhido.nome);
    }
    /* Antes do primeiro horário, nada passou da hora. */
    const primeiro = Math.min(...doses.map((d) => new Date(d.horario).getTime()));
    if (doses.length) expect(respostaQueLe('doses', lidos, contexto({ agora: primeiro - 2 * 3600_000 }))).not.toMatch(/Passou|Passaram/);
  });

  it('o que está pendente: a resposta lê a linha do dia com a mesma regra do Dia', async () => {
    const lidos = await ler('edu', 'pendente', contexto());
    expect(lidos[0].ok).toBe(true);
    const eventos: { title: string; feito?: boolean; state: string }[] = (lidos[0] as any).corpo.eventos;
    expect(Array.isArray(eventos)).toBe(true);
    const frase = respostaQueLe('pendente', lidos, contexto());
    deColega(frase, eventos.map((e) => e.title));
    const esperam = eventos.filter((e) => !e.feito && !FINALIZADOS_DO_DIA.has(e.state));
    if (!esperam.length) expect(frase).toMatch(/nada está pendente/);
    else expect(esperam.some((e) => frase.includes(e.title))).toBe(true);
  });

  it('quem está de plantão: os nomes da escala do turno', async () => {
    for (const turno of ['diurno', 'noturno'] as const) {
      const ctx = contexto({ turnoDeAgora: turno });
      const lidos = await ler('edu', 'plantao', ctx);
      expect(lidos[0].ok).toBe(true);
      const dia = (lidos[0] as any).corpo.dias[0];
      expect(dia).toBeTruthy();
      const frase = respostaQueLe('plantao', lidos, ctx);
      deColega(frase);
      const nomes: string[] = (dia[turno] ?? []).map((x: { quem: string }) => x.quem);
      if (!nomes.length) expect(frase).toMatch(/não tem ninguém lançado/);
      for (const n of nomes) expect(frase).toContain(n);
    }
  });

  it('as alergias e os compromissos de uma criança: o que o perfil e a agenda dizem', async () => {
    const lista = (await request(http).get(`/api/v1/people?houseId=${AI3}`).set({ Authorization: `Bearer ${tok.edu}` })).body;
    const ids = lista.map((x: { id: string }) => x.id);
    const { rows } = await admin.query(
      `SELECT person_id, description FROM health_condition WHERE kind = 'alergia' AND active AND person_id = ANY($1::uuid[])`, [ids]);
    const com = rows[0] ?? { person_id: ids[0], description: null };
    const crianca = lista.find((x: { id: string }) => x.id === com.person_id);
    const ctx = contexto({ crianca: { id: crianca.id, nome: crianca.nome } });
    const al = await ler('edu', 'alergias', ctx);
    expect(al[0].ok).toBe(true);
    const frase = respostaQueLe('alergias', al, ctx);
    deColega(frase);
    expect(frase).toContain(crianca.nome);
    if (com.description) expect(frase).toContain(com.description);

    const ag = await ler('tec', 'compromissos', ctx);
    expect(ag[0].ok).toBe(true);
    const frase2 = respostaQueLe('compromissos', ag, ctx);
    deColega(frase2);
    expect(frase2).toContain(crianca.nome);
  });

  it('quem é de outra casa recebe a recusa, e não um vazio que diz que não há nada', async () => {
    for (const p of ['doses', 'pendente', 'plantao', 'quem_na_casa'] as const) {
      const ctx = contexto();
      const lidos = await ler('edu4', p, ctx);
      expect(lidos[0].ok).toBe(false);
      expect(respostaQueLe(p, lidos, ctx)).toMatch(/seu cargo não abre/);
    }
    expect(respostaQueLe('doses', [{ ok: false, status: 0 }], contexto())).toMatch(/Não consegui ler/);
  });
});
