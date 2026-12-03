/**
 * A FOLHA EM EXCEL (fase 344; pedido do dono em 02/12: *baixar em Excel planilha, em PDF ou Word,
 * tudo timbrado como Pão*).
 *
 * Uma planilha .xlsx de verdade, e não o CSV da fase 236: a primeira aba com o timbre, o título e a
 * identificação; uma aba por quadro da folha, com o cabeçalho preso, o filtro e as colunas na
 * largura do texto. O valor em reais vira número com o formato de reais, a data vira data e o
 * número vira número: quem confere soma, filtra e ordena no Excel sem retrabalho.
 *
 * Não usa biblioteca: o .xlsx é um zip de XML, escrito sem compressão (o arquivo é pequeno). Roda no
 * servidor e no navegador (o protótipo gera a mesma planilha). Sem efeito nenhum: não lê banco e não
 * registra.
 */
import type { Folha } from './folha';

/* ---- O zip, sem compressão. ---- */
const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; }
  return t;
})();
function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = TABELA_CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const utf8 = (t: string) => new TextEncoder().encode(t);
function zipar(arquivos: { nome: string; dados: Uint8Array }[]): Uint8Array {
  const partes: Uint8Array[] = [], centrais: Uint8Array[] = [];
  let pos = 0;
  for (const a of arquivos) {
    const nome = utf8(a.nome);
    const crc = crc32(a.dados);
    const l = new Uint8Array(30); const lv = new DataView(l.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, a.dados.length, true); lv.setUint32(22, a.dados.length, true);
    lv.setUint16(26, nome.length, true);
    partes.push(l, nome, a.dados);
    const c = new Uint8Array(46); const cv = new DataView(c.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, a.dados.length, true); cv.setUint32(24, a.dados.length, true);
    cv.setUint16(28, nome.length, true); cv.setUint32(42, pos, true);
    centrais.push(c, nome);
    pos += 30 + nome.length + a.dados.length;
  }
  const tamCentral = centrais.reduce((n, x) => n + x.length, 0);
  const fim = new Uint8Array(22); const fv = new DataView(fim.buffer);
  fv.setUint32(0, 0x06054b50, true); fv.setUint16(8, arquivos.length, true); fv.setUint16(10, arquivos.length, true);
  fv.setUint32(12, tamCentral, true); fv.setUint32(16, pos, true);
  const tudo = [...partes, ...centrais, fim];
  const out = new Uint8Array(tudo.reduce((n, x) => n + x.length, 0)); let k = 0;
  for (const x of tudo) { out.set(x, k); k += x.length; }
  return out;
}

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  /* A célula do Excel guarda até 32.767 caracteres; o texto maior abre como planilha danificada. */
  .slice(0, 32_000);
const coluna = (k: number) => { let s = ''; k++; while (k > 0) { const r = (k - 1) % 26; s = String.fromCharCode(65 + r) + s; k = Math.floor((k - 1) / 26); } return s; };

/** O que a célula é: reais, data, número ou texto. */
type Celula = { tipo: 'reais' | 'data' | 'numero'; valor: number } | { tipo: 'texto'; valor: string };
function lerCelula(v: string): Celula {
  const t = String(v ?? '').trim();
  const reais = /^(-)?R\$\s?(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})$/.exec(t);
  if (reais) return { tipo: 'reais', valor: (reais[1] ? -1 : 1) * Number(`${reais[2].replace(/\./g, '')}.${reais[3]}`) };
  const data = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t);
  if (data) {
    const ms = Date.UTC(Number(data[3]), Number(data[2]) - 1, Number(data[1]));
    return { tipo: 'data', valor: ms / 86_400_000 + 25569 };
  }
  if (/^-?\d{1,9}$/.test(t) && !/^0\d/.test(t)) return { tipo: 'numero', valor: Number(t) };
  return { tipo: 'texto', valor: t };
}

/* Os estilos: 0 normal, 1 negrito com fundo (cabeçalho), 2 reais, 3 data, 4 título, 5 rótulo, 6 número;
   7, 8 e 9 são reais, data e número da identificação, sem borda e à esquerda, como o texto ao lado. */
const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;R$&quot;\\ #,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6E6E6"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FF999999"/></left><right style="thin"><color rgb="FF999999"/></right><top style="thin"><color rgb="FF999999"/></top><bottom style="thin"><color rgb="FF999999"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="10">
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"><alignment vertical="top"/></xf>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="top"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="left"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const nomeDaAba = (s: string, usados: Set<string>) => {
  let base = s.replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31).trim() || 'Quadro';
  let nome = base, k = 2;
  while (usados.has(nome.toLowerCase())) nome = `${base.slice(0, 28).trim()} ${k++}`;
  usados.add(nome.toLowerCase());
  return nome;
};

export function xlsxDaFolha(f: Folha, timbre: Uint8Array | null, quando: string): Uint8Array {
  const abas: { nome: string; xml: string; desenho: boolean }[] = [];
  const usados = new Set<string>();

  /* A primeira aba: o timbre, o título, a identificação, a ressalva e quem gerou. */
  {
    const linhas: string[] = [];
    let r = timbre ? 5 : 1;
    const cel = (ref: string, estilo: number, texto: string) => `<c r="${ref}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${esc(texto)}</t></is></c>`;
    linhas.push(`<row r="${r}">${cel(`A${r}`, 4, f.titulo)}</row>`); r++;
    if (f.subtitulo) { linhas.push(`<row r="${r}"><c r="A${r}" t="inlineStr"><is><t>${esc(f.subtitulo)}</t></is></c></row>`); r++; }
    r++;
    for (const id of f.identificacao) {
      const v = lerCelula(id.valor);
      const valor = v.tipo === 'texto'
        ? `<c r="B${r}" t="inlineStr"><is><t xml:space="preserve">${esc(v.valor)}</t></is></c>`
        : `<c r="B${r}" s="${v.tipo === 'reais' ? 7 : v.tipo === 'data' ? 8 : 9}"><v>${v.valor}</v></c>`;
      linhas.push(`<row r="${r}">${cel(`A${r}`, 5, id.rotulo)}${valor}</row>`); r++;
    }
    r++;
    if (f.ressalva) { linhas.push(`<row r="${r}"><c r="A${r}" t="inlineStr"><is><t xml:space="preserve">${esc(f.ressalva)}</t></is></c></row>`); r++; }
    linhas.push(`<row r="${r}"><c r="A${r}" t="inlineStr"><is><t xml:space="preserve">${esc(`Documento gerado por ${f.geradoPor}, ${f.cargo}, em ${quando}.`)}</t></is></c></row>`);
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>
<cols><col min="1" max="1" width="34" customWidth="1"/><col min="2" max="2" width="60" customWidth="1"/></cols>
<sheetData>${linhas.join('')}</sheetData>
<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>${timbre ? '<drawing r:id="rId1"/>' : ''}</worksheet>`;
    abas.push({ nome: nomeDaAba('Identificação', usados), xml, desenho: !!timbre });
  }

  /* Uma aba por quadro. A seção só de texto (o que está a conferir, nota por nota) vira um
     quadro de uma coluna, com o título da seção no cabeçalho: na planilha, o aviso não some. */
  for (const s of f.secoes) {
    const texto = [...(s.paragrafos ?? []), ...(s.itens ?? [])];
    if (!s.tabela && !texto.length) continue;
    const t = s.tabela ?? { cabecalho: [s.titulo], linhas: texto.map((x) => [x]) };
    const larg = t.cabecalho.map((c, k) => Math.min(s.tabela ? 60 : 75, Math.max(10, c.length + 2,
      ...t.linhas.map((l) => String(l[k] ?? '').length + 2))));
    const cab = `<row r="1">${t.cabecalho.map((c, k) => `<c r="${coluna(k)}1" s="1" t="inlineStr"><is><t xml:space="preserve">${esc(c)}</t></is></c>`).join('')}</row>`;
    /* A altura de cada linha vai escrita: o LibreOffice não a aumenta sozinho, e o texto longo
       (o aviso de cada nota, o motivo da retirada) ficaria cortado na célula. */
    const altura = (l: string[]) => {
      const n = Math.max(1, ...l.map((v, k) => Math.ceil(String(v ?? '').length / Math.max(1, larg[k] - 2))));
      return n > 1 ? ` ht="${15 * n}" customHeight="1"` : '';
    };
    const corpo = t.linhas.map((l, i) => `<row r="${i + 2}"${altura(l)}>${t.cabecalho.map((_, k) => {
      const ref = `${coluna(k)}${i + 2}`;
      const v = lerCelula(String(l[k] ?? ''));
      if (v.tipo === 'texto') return `<c r="${ref}" s="0" t="inlineStr"><is><t xml:space="preserve">${esc(v.valor)}</t></is></c>`;
      return `<c r="${ref}" s="${v.tipo === 'reais' ? 2 : v.tipo === 'data' ? 3 : 6}"><v>${v.valor}</v></c>`;
    }).join('')}</row>`).join('');
    const ultima = `${coluna(t.cabecalho.length - 1)}${Math.max(1, t.linhas.length + 1)}`;
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${larg.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${cab}${corpo}</sheetData>
${t.linhas.length ? `<autoFilter ref="A1:${ultima}"/>` : ''}
<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="${t.cabecalho.length > 5 ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
    abas.push({ nome: nomeDaAba(s.titulo, usados), xml, desenho: false });
  }

  const arquivos: { nome: string; dados: Uint8Array }[] = [];
  const add = (nome: string, texto: string | Uint8Array) => arquivos.push({ nome, dados: typeof texto === 'string' ? utf8(texto) : texto });
  add('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n')}
${timbre ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ''}
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`);
  add('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`);
  add('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(f.titulo)}</dc:title><dc:creator>${esc(f.geradoPor)}</dc:creator></cp:coreProperties>`);
  add('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${abas.map((a, i) => `<sheet name="${esc(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
</workbook>`);
  add('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('\n')}
<Relationship Id="rId${abas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`);
  add('xl/styles.xml', ESTILOS);
  abas.forEach((a, i) => add(`xl/worksheets/sheet${i + 1}.xml`, a.xml));
  if (timbre) {
    /* O timbre na primeira aba, com a proporção dele, numa altura de umas quatro linhas. */
    const dv = new DataView(timbre.buffer, timbre.byteOffset, timbre.byteLength);
    const larguraPng = dv.getUint32(16), alturaPng = dv.getUint32(20);
    const altEmu = 720000, largEmu = Math.round(altEmu * larguraPng / Math.max(1, alturaPng));
    add('xl/worksheets/_rels/sheet1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>`);
    add('xl/drawings/_rels/drawing1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/timbre.png"/></Relationships>`);
    add('xl/drawings/drawing1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${largEmu}" cy="${altEmu}"/>
<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Timbre"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>
<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${largEmu}" cy="${altEmu}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>
</xdr:wsDr>`);
    add('xl/media/timbre.png', timbre);
  }
  return zipar(arquivos);
}
