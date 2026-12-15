/**
 * A NOTA SEM ERRO (fase 341; a conferência do financeiro pedida em 02/12: *é muito importante
 * e não pode ter nenhum erro*).
 *
 * O que a conferência achou, e o que se cobra aqui:
 *  - a folha da nota lia *45.90* como R$ 4.590,00, *R$ 45,90* como nota sem valor e a
 *    quantidade *2,5* tirava o item da nota: hoje a leitura é uma só (`dinheiro.regra.ts`) e o
 *    que não dá para ler com certeza volta como frase;
 *  - o CNPJ com letras, que a Receita dá desde julho de 2026, era recusado como *não confere*;
 *  - a nota 000.123 e a nota 123 do mesmo fornecedor entravam as duas, e o gasto da casa
 *    contava a mesma nota duas vezes;
 *  - a data da nota no futuro passava, e levava a nota para outro mês da prestação;
 *  - o gasto do mês somava só as notas com valor e o papel não dizia que havia notas sem valor.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import JSZip from 'jszip';
import { AppModule } from '../src/app.module';
import { lerQuantidade, lerValor, valorDoItem } from '../src/kernel/common/dinheiro.regra';
import { cnpjConfere, formatarCnpj, normalizarCnpj } from '../src/kernel/common/cnpj';
import { lerOServidorDeMentira } from './setup/o-servidor-de-mentira';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';
const FRONT = join(__dirname, '..', '..', 'frontend', 'src');

const dia = (offset = 0) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date(Date.now() + offset * 86400_000));

describe('A nota sem erro', () => {
  let app: INestApplication, http: any, admin: Client, token = '', AI3 = '';
  const auth = () => ({ Authorization: `Bearer ${token}` });
  /* Um número de nota que nenhuma outra suíte usa: o banco é um só. */
  const numero = String(700_000_000 + Math.floor(Math.random() * 99_999_999));

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
    http = app.getHttpServer();
    token = (await request(http).post('/api/v1/auth/login')
      .send({ email: 'coord.ai3@paodospobres.dev', password: SENHA })).body.token;
    ({ rows: [{ id: AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
  });
  afterAll(async () => { await app?.close(); await admin?.end(); });

  it('o valor é lido como está na nota, e o que não dá para ler com certeza volta como frase', () => {
    const c = (t: string) => { const x = lerValor(t); return x && 'centavos' in x ? x.centavos : x && 'erro' in x ? 'erro' : null; };
    expect(c('45,90')).toBe(4590);
    expect(c('45.90')).toBe(4590);          // virava R$ 4.590,00
    expect(c('R$ 45,90')).toBe(4590);       // virava nota sem valor
    expect(c('1.234,56')).toBe(123456);
    expect(c('1234,5')).toBe(123450);
    expect(c('45')).toBe(4500);
    expect(c('0,05')).toBe(5);
    expect(c('')).toBe(null);
    expect(c('1.234')).toBe('erro');        // mil duzentos e trinta e quatro, ou um real e vinte e três?
    expect(c('45,905')).toBe('erro');
    expect(c('quarenta')).toBe('erro');
    expect(c('-45,90')).toBe('erro');
    expect(lerQuantidade('2,5')).toBe(2.5); // tirava o item da nota
    expect(lerQuantidade('2')).toBe(2);
    expect(lerQuantidade('0')).toBe(null);
    expect(valorDoItem(2.5, 1999)).toBe(4998);
  });

  it('o CNPJ com letras da Receita confere, e o só de números continua conferindo', () => {
    expect(cnpjConfere('12.ABC.345/01DE-35')).toBe(true);   // o exemplo da Receita
    expect(cnpjConfere('12abc34501de35')).toBe(true);
    expect(cnpjConfere('12.ABC.345/01DE-36')).toBe(false);
    expect(cnpjConfere('11.222.333/0001-81')).toBe(true);
    expect(cnpjConfere('11.222.333/0001-82')).toBe(false);
    expect(normalizarCnpj('12.abc.345/01de-35')).toBe('12ABC34501DE35');
    expect(formatarCnpj('12ABC34501DE35')).toBe('12.ABC.345/01DE-35');
  });

  it('a nota com CNPJ de letras entra, e a mesma nota escrita de outro jeito é recusada', async () => {
    const corpo = (nota: string, extra: Record<string, unknown> = {}) => ({
      houseId: AI3, em: dia(), cnpj: '12.ABC.345/01DE-35', nota, fornecedor: 'Farmácia de teste',
      itensDaNota: [{ medicamento: 'Dipirona 500mg', quantidade: 2, valorUnitarioCentavos: 1000 }], ...extra,
    });
    const a = await request(http).post('/api/v1/medications/purchases').set(auth()).send(corpo(`Nº 000.${numero}`));
    expect([a.status, a.body.message]).toEqual([201, undefined]);
    const { rows: [g] } = await admin.query(
      `SELECT supplier_cnpj, invoice_ref FROM medication_purchase WHERE id = $1`, [a.body.id]);
    expect(g).toEqual({ supplier_cnpj: '12ABC34501DE35', invoice_ref: `Nº 000.${numero}` });
    for (const outro of [numero, `NF ${numero}`, `0${numero}`]) {
      const b = await request(http).post('/api/v1/medications/purchases').set(auth()).send(corpo(outro));
      expect([outro, b.status]).toEqual([outro, 409]);
    }
  });

  it('a nota com a data no futuro é recusada, no servidor e no banco', async () => {
    const r = await request(http).post('/api/v1/medications/purchases').set(auth())
      .send({ houseId: AI3, em: dia(2), itens: 'Soro fisiológico, 2 frascos.' });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/futuro/);
    /* E pelo banco, como a aplicação, sem passar pelo servidor. */
    const { rows: [{ id: coord }] } = await admin.query(`SELECT id FROM app_user WHERE email='coord.ai3@paodospobres.dev'`);
    await admin.query('BEGIN');
    try {
      await admin.query('SET LOCAL ROLE rede_app');
      await admin.query(`SELECT set_config('app.user_id', $1, true)`, [coord]);
      await expect(admin.query(
        `SELECT * FROM app_registrar_nota_de_compra($1,app_hoje()+1,'Soro, 2 frascos.',null,null,null,null,null,null,null,null,null,null,null,'[]'::jsonb,null,false,null)`,
        [AI3])).rejects.toThrow(/compra_no_futuro/);
    } finally { await admin.query('ROLLBACK'); }
  });

  it('a lista do mês diz as notas sem valor e a soma dos itens que não bate, e o papel também', async () => {
    const semValor = await request(http).post('/api/v1/medications/purchases').set(auth())
      .send({ houseId: AI3, em: dia(), itens: 'Gaze e esparadrapo, nota ainda sem valor.' });
    expect(semValor.status).toBe(201);
    const diferente = await request(http).post('/api/v1/medications/purchases').set(auth())
      .send({ houseId: AI3, em: dia(), totalCentavos: 5000, cnpj: '11.222.333/0001-81', nota: `${numero}9`,
              itensDaNota: [{ medicamento: 'Paracetamol 750mg', quantidade: 2.5, valorUnitarioCentavos: 1999 }] });
    expect(diferente.body.aviso).toMatch(/R\$\s?49,98.*R\$\s?50,00/);
    const l = await request(http).get(`/api/v1/medications/purchases?houseId=${AI3}&de=${dia(-1)}&ate=${dia()}`)
      .set(auth()).expect(200);
    expect(l.body.semValor).toBeGreaterThanOrEqual(1);
    expect(l.body.somaDiferente).toBeGreaterThanOrEqual(1);
    const linha = l.body.linhas.find((x: any) => x.id === diferente.body.id);
    expect([linha.somaDosItensCentavos, linha.somaDiferenteDoTotal]).toEqual([4998, true]);

    const w = await request(http).post('/api/v1/medications/purchases/export').set(auth())
      .send({ houseId: AI3, de: dia(-1), ate: dia(), finalidade: 'Prestação de contas do mês de teste.' });
    expect(w.status).toBe(201);
    const zip = await JSZip.loadAsync(Buffer.from(w.body.conteudoBase64, 'base64'));
    const texto = (await zip.file('word/document.xml')!.async('string')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    expect(texto).toMatch(/Gasto das notas com valor/);
    expect(texto).toMatch(/Notas sem valor lançado/);
    expect(texto).toMatch(/diferente do total/);
    expect(texto).toMatch(/Valor do item/);
    expect(texto).toMatch(/2,5 unidade/);
  });

  it('a tela e o protótipo leem o dinheiro e o CNPJ pela mesma regra do servidor', () => {
    /* A folha da nota mora em `notas-da-casa.tsx` desde a fase 342 (a Saúde e o Financeiro a usam). */
    const saude = readFileSync(join(FRONT, 'notas-da-casa.tsx'), 'utf8');
    expect(saude).not.toMatch(/replace\(\/\\\.\/g, ''\)\.replace\(',', '\.'\)\) \* 100/);
    expect(saude).toMatch(/lerValor/);
    expect(saude).not.toMatch(/id="cp-cnpj" inputMode="numeric"/);
    const mock = lerOServidorDeMentira();
    expect(mock).toMatch(/from '\.\.\/\.\.\/backend\/src\/kernel\/common\/cnpj'/);
    expect(mock).toMatch(/const deC = q\.get\('de'\)/);
  });
});
