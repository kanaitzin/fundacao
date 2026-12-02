/**
 * O LOG NÃO GUARDA O QUE A PESSOA ESCREVEU (fase 338; o item 3 do relato da 332).
 *
 * A regra do §5 é *log nunca copia conteúdo sensível, só ID e metadado*, e até aqui só o
 * envio do e-mail tinha teste. A simulação contra o servidor deixou o log limpo, mas passou
 * só pelo caminho sem erro; e é no erro que o servidor escreve: o filtro das falhas
 * (`FalhasEmPortugues`) anota o que o banco disse, e o banco, quando recusa um valor
 * (*invalid input syntax for type uuid: "…"*), repete o valor que a pessoa digitou.
 *
 * Aqui o servidor sobe com um log que guarda tudo o que se escreve nele, e a coordenação da
 * Casa 04 passa por TODA rota de escrita (lidas do código, como na sondagem de escrita) com
 * um nome e um CPF fictícios em cada campo do corpo, na consulta e no lugar dos
 * identificadores. Nenhuma linha do log pode trazer o nome nem o CPF.
 *
 * Roda depois das sondagens (`zz-`): escreve no banco da Casa 04 o que as rotas aceitarem.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, LoggerService, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { escritas } from './setup/as-rotas-de-escrita';
import { caminhoParaOLog, mensagemParaOLog } from '../src/kernel/common/sem-conteudo-no-log';

const SENHA = 'senha-dev-123';

/** O nome e o CPF que ninguém tem: se aparecerem no log, vieram do pedido. */
const NOME = 'Joana Sentinela';
const CPF = '529.982.247-25';
const ESCRITO = `${NOME} ${CPF}`;
const VAZOU = /Sentinela|529\.?982\.?247-?25/i;

/** Os campos que as rotas costumam ler, cada um com o que a pessoa escreveu. */
const CAMPOS = ['personId', 'pessoaId', 'childId', 'userId', 'contactId', 'id', 'houseId', 'casaId',
  'date', 'data', 'dia', 'de', 'ate', 'quando', 'inicio', 'fim', 'horario', 'hora', 'time', 'startsAt',
  'scheduledAt', 'text', 'texto', 'nome', 'name', 'fullName', 'descricao', 'description', 'motivo',
  'reason', 'cpf', 'status', 'kind', 'tipo', 'quantidade', 'quantity', 'valor', 'amount', 'nota'];

const FORA = ['/auth', '/activities/agenda/generate', '/activities/generate-day', '/archive/process',
  '/medications/generate-doses', '/medications/escalate-overdue', '/followups/generate'];

class LogQueGuarda implements LoggerService {
  linhas: string[] = [];
  private guarda(...a: unknown[]) { this.linhas.push(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')); }
  log(...a: unknown[]) { this.guarda(...a); }
  error(...a: unknown[]) { this.guarda(...a); }
  warn(...a: unknown[]) { this.guarda(...a); }
  debug(...a: unknown[]) { this.guarda(...a); }
  verbose(...a: unknown[]) { this.guarda(...a); }
}

describe('O log não guarda o que a pessoa escreveu', () => {
  let app: INestApplication, http: any;
  const log = new LogQueGuarda();
  const doConsole: string[] = [];
  const espioes: jest.SpyInstance[] = [];
  let token = '';

  beforeAll(async () => {
    for (const m of ['log', 'error', 'warn', 'info'] as const) {
      espioes.push(jest.spyOn(console, m).mockImplementation((...a: unknown[]) => { doConsole.push(a.map(String).join(' ')); }));
    }
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ logger: log });
    app.useLogger(log);
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
    http = app.getHttpServer();
    token = (await request(http).post('/api/v1/auth/login')
      .send({ email: 'coord.ai4@paodospobres.dev', password: SENHA })).body.token;
    expect(token).toBeTruthy();
  });

  afterAll(async () => {
    await app.close();
    for (const e of espioes) e.mockRestore();
  });

  it('o caminho e a mensagem do banco vão ao log sem o que a pessoa escreveu', () => {
    /* A consulta leva as chaves, nunca os valores. */
    expect(caminhoParaOLog({ path: '/api/v1/people', originalUrl: `/api/v1/people?houseId=1&q=${encodeURIComponent(ESCRITO)}` }))
      .toBe('/api/v1/people?houseId=…&q=…');
    /* O trecho do caminho com texto escrito também sai; o identificador fica. */
    expect(caminhoParaOLog({ originalUrl: `/api/v1/staff/${encodeURIComponent(NOME)}/line-color` })).toBe('/api/v1/staff/…/line-color');
    expect(caminhoParaOLog({ originalUrl: '/api/v1/people/3f0c2b6e-1a2b-4c3d-8e9f-0a1b2c3d4e5f/visitas' }))
      .toBe('/api/v1/people/3f0c2b6e-1a2b-4c3d-8e9f-0a1b2c3d4e5f/visitas');
    /* O valor que o banco repete sai; o tipo, a regra e o nome da restrição ficam. */
    expect(mensagemParaOLog({ code: '22P02', message: `invalid input syntax for type uuid: "${ESCRITO}"` }))
      .toBe('invalid input syntax for type uuid: "…"');
    expect(mensagemParaOLog({ code: '23514', message: 'new row for relation "person" violates check constraint "person_cpf_chk"' }))
      .toBe('new row for relation "person" violates check constraint "person_cpf_chk"');
    /* A recusa escrita no banco guarda a etiqueta, e o resto sai. */
    expect(mensagemParaOLog({ code: 'P0001', message: `fora_do_combinado: ${NOME}` })).toBe('fora_do_combinado: …');
    expect(mensagemParaOLog({ code: 'P0001', message: 'registro imutável' })).toBe('registro imutável');
    /* E o CPF, em qualquer lugar, sai. */
    expect(mensagemParaOLog(new Error(`deu errado com ${CPF} e 52998224725`))).not.toMatch(VAZOU);
  });

  it('nenhuma rota de escrita, com o nome e o CPF em todo campo, deixa os dois no log', async () => {
    const corpo = Object.fromEntries(CAMPOS.map((c) => [c, ESCRITO]));
    const achados: string[] = [];
    let passou = 0;
    for (const e of escritas()) {
      if (FORA.some((f) => e.url === f || e.url.startsWith(`${f}/`))) continue;
      /* Metade dos identificadores leva o que a pessoa escreveu, metade um que não existe. */
      const ids = (e.params.length % 2 ? encodeURIComponent(ESCRITO) : randomUUID());
      const url = e.params.reduce((u, p) => u.replace(`:${p}`, ids), e.url);
      const antes = log.linhas.length + doConsole.length;
      await request(http)[e.metodo](`/api/v1${url}?nome=${encodeURIComponent(ESCRITO)}`)
        .set({ Authorization: `Bearer ${token}` }).send(corpo);
      passou++;
      const novas = [...log.linhas, ...doConsole].slice(antes);
      const vazou = novas.filter((l) => VAZOU.test(l));
      if (vazou.length) achados.push(`${e.metodo.toUpperCase()} ${e.url}: ${vazou[0].slice(0, 200)}`);
      /* Com os identificadores no lugar certo também, uma segunda vez. */
      if (e.params.length) {
        const url2 = e.params.reduce((u, p) => u.replace(`:${p}`, encodeURIComponent(ESCRITO)), e.url);
        const antes2 = log.linhas.length + doConsole.length;
        await request(http)[e.metodo](`/api/v1${url2}`).set({ Authorization: `Bearer ${token}` }).send(corpo);
        const v2 = [...log.linhas, ...doConsole].slice(antes2).filter((l) => VAZOU.test(l));
        if (v2.length) achados.push(`${e.metodo.toUpperCase()} ${e.url} (identificador escrito): ${v2[0].slice(0, 200)}`);
      }
    }
    // eslint-disable-next-line no-console
    process.stdout.write(`\nLog no caminho do erro: ${passou} rotas de escrita, ${log.linhas.length} linhas de log, ${achados.length} com o que a pessoa escreveu\n`);
    expect(passou).toBeGreaterThan(150);
    /* A medida só vale se o caminho do erro foi de fato percorrido. */
    expect(log.linhas.some((l) => /usuário/.test(l))).toBe(true);
    expect(achados).toEqual([]);
  });
});
