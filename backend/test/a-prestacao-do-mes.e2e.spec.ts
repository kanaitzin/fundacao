/**
 * A PRESTAÇÃO DO MÊS (fase 344; pedido do dono em 02/12: *baixar em Excel, em PDF ou Word, tudo
 * timbrado como Pão, em ordem linear e com os números corretos, confira e sinalize se algo estiver
 * irregular, podendo ser inseridas quantas fotos quiserem das notas e comprovantes*).
 *
 * Cobra-se aqui, abrindo cada arquivo como quem o recebe:
 *  - o PDF tem o texto que se lê de volta, as notas numeradas em ordem de data, o total certo, o
 *    que está a conferir nota por nota, a retirada fora da soma, os papéis e o número das páginas;
 *  - o Excel tem as abas, o valor como número e a data como data, e o aviso de cada nota;
 *  - o Word tem o mesmo, com as fotos dos papéis, também as páginas do PDF anexado;
 *  - quem é de fora, o formato que não existe e a finalidade curta são recusados, e o que sai fica
 *    na auditoria com o formato.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { inflateSync } from 'zlib';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import JSZip from 'jszip';
import { createCanvas } from '@napi-rs/canvas';
import { AppModule } from '../src/app.module';
import { pdfDeJpegs } from '../src/kernel/documentos/pdf-de-imagens';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

/** Uma foto de papel, pequena, em JPEG. */
function fotoDoPapel(cor: string): Buffer {
  const c = createCanvas(600, 800);
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 600, 800);
  g.fillStyle = cor; g.fillRect(40, 40, 520, 60);
  g.fillStyle = '#222222'; g.font = '28px sans-serif'; g.fillText('Nota fiscal de teste', 60, 180);
  return c.toBuffer('image/jpeg', 80);
}

/** O texto de um PDF escrito pelo sistema: cada `(...) Tj` dos fluxos, já sem compressão. */
function textoDoPdf(b: Buffer): string {
  const bruto = b.toString('latin1');
  const partes: string[] = [];
  const re = /\bstream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(bruto))) {
    const ini = m.index + m[0].length;
    const fim = bruto.indexOf('endstream', ini);
    if (fim < 0) break;
    const dados = b.subarray(ini, fim);
    let conteudo: string;
    try { conteudo = inflateSync(dados).toString('latin1'); } catch { conteudo = dados.toString('latin1'); }
    for (const t of conteudo.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)) {
      partes.push(t[1].replace(/\\([0-7]{3}|.)/g, (_, x: string) => x.length === 3 ? String.fromCharCode(parseInt(x, 8)) : x));
    }
    re.lastIndex = fim;
  }
  return partes.join(' ').replace(/\s+/g, ' ');
}

describe('A prestação do mês', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  let AI3 = '';
  const auth = (k: string) => ({ Authorization: `Bearer ${t[k]}` });
  /* Um mês sem outras notas da suíte. */
  const DIA = '2024-03-10';
  const sufixo = String(Date.now()).slice(-6);
  const ids: Record<string, string> = {};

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
      tecnica: 'tecnica.ai3@paodospobres.dev', educador: 'educador.ai3@paodospobres.dev',
    })) {
      t[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
    }
    ({ rows: [{ id: AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    const { rows: tipos } = await admin.query(`SELECT id, code FROM house_expense_kind WHERE code IS NOT NULL`);
    const tipo = (c: string) => tipos.find((x: any) => x.code === c).id;

    const lancar = async (corpo: Record<string, unknown>) => {
      const r = await request(http).post('/api/v1/medications/purchases').set(auth('tecnica')).send({ houseId: AI3, ...corpo });
      expect([r.status, r.body.message]).toEqual([201, undefined]);
      return r.body.id as string;
    };
    const foto = fotoDoPapel('#1F5E9E');
    /* A nota em PDF tem 22 páginas, e o papel leva as 20 que o servidor desenha (fase 363: até
       aqui as duas que sobravam sumiam caladas, e a prestação parecia ter o papel inteiro). */
    const outra = fotoDoPapel('#7A4B00');
    const pdf = Buffer.from(pdfDeJpegs(Array.from({ length: 22 }, (_, i) => ({ jpeg: i % 2 ? outra : foto }))));
    /* A de dia 20: material escolar, com a nota em PDF e o comprovante em foto. */
    ids.escolar = await lancar({ em: '2024-03-20', fornecedor: `Papelaria Bom Preço ${sufixo}`, nota: '000.123',
      itens: 'Cadernos, lápis e cola para o mês.', totalCentavos: 100_00, tipoId: tipo('escolar'),
      papeis: [{ tipo: 'nota', conteudo: pdf.toString('base64'), nomeArquivo: 'nota.pdf' },
               { tipo: 'comprovante', conteudo: foto.toString('base64'), nomeArquivo: 'pix.jpg' }] });
    /* A de dia 5: remédio, sem papel nenhum. */
    ids.farmacia = await lancar({ em: '2024-03-05', fornecedor: `Farmácia Central ${sufixo}`,
      itens: 'Dipirona gotas.', totalCentavos: 45_90, tipoId: tipo('medicamentos') });
    /* A de dia 12: limpeza, sem valor lançado. */
    ids.limpeza = await lancar({ em: '2024-03-12', fornecedor: `Casa da Limpeza ${sufixo}`,
      itens: 'Material de limpeza.', tipoId: tipo('limpeza') });
    /* A de dia 15: lançada por engano e retirada. */
    ids.engano = await lancar({ em: '2024-03-15', fornecedor: `Loja Errada ${sufixo}`,
      itens: 'Nota repetida.', totalCentavos: 999_00, tipoId: tipo('outros') });
    await request(http).post(`/api/v1/medications/purchases/${ids.engano}/retirar`).set(auth('coord'))
      .send({ retirar: true, motivo: 'Lançada duas vezes por engano.' }).expect(201);
  });
  afterAll(async () => { await app?.close(); await admin?.end(); });

  /* Com DOCUMENTOS_DIR=pasta, os três arquivos ficam lá para abrir no LibreOffice e no leitor de PDF. */
  const baixar = async (k: string, formato: string, corpo: Record<string, unknown> = {}) => {
    const r = await request(http).post('/api/v1/medications/financeiro/prestacao').set(auth(k))
      .send({ houseId: AI3, dia: DIA, formato, finalidade: `Prestação de contas de março (${sufixo})`, ...corpo });
    const pasta = process.env.DOCUMENTOS_DIR;
    if (pasta && r.status === 201) {
      mkdirSync(pasta, { recursive: true });
      writeFileSync(join(pasta, `prestacao.${formato}`), Buffer.from(r.body.conteudoBase64, 'base64'));
    }
    return r;
  };

  it('o PDF se lê de volta, em ordem, com o total certo e o que está a conferir', async () => {
    const r = await baixar('coord', 'pdf');
    expect([r.status, r.body.message]).toEqual([201, undefined]);
    expect(r.body.nomeArquivo).toMatch(/\.pdf$/);
    const b = Buffer.from(r.body.conteudoBase64, 'base64');
    expect(b.subarray(0, 5).toString()).toBe('%PDF-');
    const texto = textoDoPdf(b);
    expect(texto).toMatch(/Prestação de contas do mês/);
    expect(texto).toMatch(/01\/03\/2024 a 31\/03\/2024/);
    /* As notas que valem, numeradas pela data: farmácia (5), limpeza (12), material escolar (20). */
    const pos = [`Farmácia Central ${sufixo}`, `Casa da Limpeza ${sufixo}`, `Papelaria Bom Preço ${sufixo}`]
      .map((x) => texto.indexOf(x));
    expect(pos.every((p) => p >= 0)).toBe(true);
    expect([...pos].sort((a, b) => a - b)).toEqual(pos);
    expect(texto).toMatch(new RegExp(`Nota 1, Farmácia Central ${sufixo}, 05/03/2024: sem a nota fiscal ou o DANFE; sem o comprovante de pagamento\\.`));
    expect(texto).toMatch(new RegExp(`Nota 2, Casa da Limpeza ${sufixo}, 12/03/2024: sem valor lançado`));
    /* O total soma só o que tem valor e vale: 45,90 + 100,00; a retirada não entra. */
    expect(texto).toMatch(/Total da casa 3 R\$ 145,90/);
    expect(texto).not.toMatch(/R\$ 1\.144,90/);
    expect(texto).toMatch(/AS NOTAS RETIRADAS/);
    expect(texto).toMatch(/Lançada duas vezes por engano/);
    /* Os papéis, com a mesma numeração, e as duas páginas do PDF anexado. */
    expect(texto).toMatch(new RegExp(`Nota 3, Papelaria Bom Preço ${sufixo}, 20/03/2024, número 000.123: Nota fiscal`));
    expect(texto).toMatch(/Comprovante de pagamento/);
    expect((b.toString('latin1').match(/\/Subtype\s*\/Image/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(texto).toMatch(/Página 1 de \d+/);
    /* A voz dos documentos: sem travessão. */
    expect(texto).not.toMatch(/—/);
  });

  it('o Excel tem uma aba por quadro, o valor como número e o aviso de cada nota', async () => {
    const r = await baixar('tecnica', 'xlsx');
    expect([r.status, r.body.message]).toEqual([201, undefined]);
    expect(r.body.nomeArquivo).toMatch(/\.xlsx$/);
    const zip = await JSZip.loadAsync(Buffer.from(r.body.conteudoBase64, 'base64'));
    const livro = await zip.file('xl/workbook.xml')!.async('string');
    const abas = [...livro.matchAll(/<sheet name="([^"]+)"/g)].map((x) => x[1]);
    expect(abas).toEqual(expect.arrayContaining(['Identificação', 'O gasto por tipo', 'O que está a conferir', 'As notas do período, em ordem']));
    const aba = async (nome: string) => zip.file(`xl/worksheets/sheet${abas.indexOf(nome) + 1}.xml`)!.async('string');
    /* O total da casa é o número 145.9, com o formato de reais. */
    const gasto = await aba('O gasto por tipo');
    expect(gasto).toMatch(/Total da casa<\/t><\/is><\/c><c r="B\d+" s="6"><v>3<\/v><\/c><c r="C\d+" s="2"><v>145\.9<\/v>/);
    const notas = await aba('As notas do período, em ordem');
    expect(notas).toMatch(/<c r="B2" s="3"><v>\d+<\/v>/);
    /* A nota com papéis diz quais, também na planilha. */
    expect(notas).toMatch(/Nota fiscal, Comprovante de pagamento/);
    const conferir = await aba('O que está a conferir');
    expect(conferir).toMatch(new RegExp(`Nota 2, Casa da Limpeza ${sufixo}, 12/03/2024: sem valor lançado`));
    /* A planilha não leva as fotos. */
    expect(Object.keys(zip.files).filter((n) => /^xl\/media\//.test(n))).toEqual(['xl/media/timbre.png']);
  });

  it('o Word tem o mesmo, com as fotos dos papéis e as páginas do PDF', async () => {
    const r = await baixar('coord', 'docx');
    expect([r.status, r.body.message]).toEqual([201, undefined]);
    expect(r.body.nomeArquivo).toMatch(/\.docx$/);
    const zip = await JSZip.loadAsync(Buffer.from(r.body.conteudoBase64, 'base64'));
    const texto = (await zip.file('word/document.xml')!.async('string')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    expect(texto).toMatch(/Total da casa 3 R\$ 145,90/);
    expect(texto).toMatch(/sem a nota fiscal ou o DANFE/);
    expect(texto).toMatch(/Nota fiscal, página 2/);
    expect(texto).toMatch(/O papel tem 22 páginas; aqui estão as 20 primeiras, e o arquivo inteiro está no registro/);
    /* O timbre, as duas páginas da nota e o comprovante. */
    expect(Object.keys(zip.files).filter((n) => /^word\/media\//.test(n)).length).toBeGreaterThanOrEqual(4);
  });

  it('quem é de fora, o formato que não existe e a finalidade curta são recusados; o que sai fica na auditoria', async () => {
    expect((await baixar('coord', 'odt')).status).toBe(400);
    expect((await baixar('coord', 'pdf', { finalidade: 'curta' })).status).toBe(400);
    expect([403, 404]).toContain((await baixar('coord4', 'pdf')).status);
    expect([403, 404]).toContain((await baixar('educador', 'pdf')).status);
    const { rows } = await admin.query(
      `SELECT detail->>'formato' AS formato FROM audit_event
        WHERE action = 'documento.export' AND entity = 'house_finance_report' AND purpose LIKE $1`, [`%(${sufixo})`]);
    expect(rows.map((x: any) => x.formato).sort()).toEqual(['docx', 'pdf', 'xlsx']);
  });
});
