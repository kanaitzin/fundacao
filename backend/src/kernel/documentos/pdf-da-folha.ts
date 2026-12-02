/**
 * A FOLHA EM PDF (fase 344; pedido do dono em 02/12: *baixar em Excel, em PDF ou Word, tudo
 * timbrado como Pão*).
 *
 * O mesmo conteúdo do Word (`Folha`), escrito como PDF de texto: a letra é a Helvetica que todo
 * leitor de PDF tem, o texto se copia e se procura, e as fotos das notas entram como imagem. O
 * papel segue a ABNT como o Word: A4, margens de 3 cm em cima e à esquerda e 2 cm embaixo e à
 * direita, texto preto, seções numeradas em caixa alta; cor só no timbre e no fundo do cabeçalho
 * do quadro.
 *
 * Não usa biblioteca de PDF: as larguras das letras vêm da tabela da Helvetica (a mesma do pdf.js),
 * para quebrar as linhas e alinhar os números; a imagem PNG vira JPEG pelo canvas, que o servidor
 * já tem. Sem efeito nenhum: não lê banco e não registra; quem registra a saída é o serviço.
 */
import type { Folha, SecaoDaFolha } from './folha';
import { medidasDoJpeg } from './pdf-de-imagens';

/**
 * O que muda entre o servidor e o navegador (o protótipo gera o mesmo PDF): como virar JPEG uma
 * imagem que não é JPEG, e como comprimir o texto da página (sem compressão, o PDF só fica maior).
 */
export interface MaosDoPdf {
  paraJpeg: (tipo: string, dados: Uint8Array) => Promise<{ jpeg: Uint8Array; largura: number; altura: number } | null>;
  comprimir?: (dados: Uint8Array) => Uint8Array;
}

/* As larguras da Helvetica e da Helvetica-Bold, em milésimos do corpo, pelo código WinAnsi. */
const LARGURAS: Record<number, [number, number]> = {
  32:[278,278],33:[278,333],34:[355,474],35:[556,556],36:[556,556],37:[889,889],38:[667,722],
  39:[191,238],40:[333,333],41:[333,333],42:[389,389],43:[584,584],44:[278,278],45:[333,333],
  46:[278,278],47:[278,278],48:[556,556],49:[556,556],50:[556,556],51:[556,556],52:[556,556],
  53:[556,556],54:[556,556],55:[556,556],56:[556,556],57:[556,556],58:[278,333],59:[278,333],
  60:[584,584],61:[584,584],62:[584,584],63:[556,611],64:[1015,975],65:[667,722],66:[667,722],
  67:[722,722],68:[722,722],69:[667,667],70:[611,611],71:[778,778],72:[722,722],73:[278,278],
  74:[500,556],75:[667,722],76:[556,611],77:[833,833],78:[722,722],79:[778,778],80:[667,667],
  81:[778,778],82:[722,722],83:[667,667],84:[611,611],85:[722,722],86:[667,667],87:[944,944],
  88:[667,667],89:[667,667],90:[611,611],91:[278,333],92:[278,278],93:[278,333],94:[469,584],
  95:[556,556],96:[333,333],97:[556,556],98:[556,611],99:[500,556],100:[556,611],101:[556,556],
  102:[278,333],103:[556,611],104:[556,611],105:[222,278],106:[222,278],107:[500,556],108:[222,278],
  109:[833,889],110:[556,611],111:[556,611],112:[556,611],113:[556,611],114:[333,389],115:[500,556],
  116:[278,333],117:[556,611],118:[500,556],119:[722,778],120:[500,556],121:[500,556],122:[500,500],
  123:[334,389],124:[260,280],125:[334,389],126:[584,584],133:[1000,1000],145:[222,278],146:[222,278],
  147:[333,500],148:[333,500],149:[350,350],150:[556,556],151:[1000,1000],160:[278,278],161:[333,333],
  170:[370,370],171:[556,556],176:[400,400],183:[278,278],186:[365,365],187:[556,556],192:[667,722],
  193:[667,722],194:[667,722],195:[667,722],196:[667,722],199:[722,722],200:[667,667],201:[667,667],
  202:[667,667],203:[667,667],204:[278,278],205:[278,278],206:[278,278],207:[278,278],209:[722,722],
  210:[778,778],211:[778,778],212:[778,778],213:[778,778],214:[778,778],217:[722,722],218:[722,722],
  219:[722,722],220:[722,722],224:[556,556],225:[556,556],226:[556,556],227:[556,556],228:[556,556],
  231:[500,556],232:[556,556],233:[556,556],234:[556,556],235:[556,556],236:[278,278],237:[278,278],
  238:[278,278],239:[278,278],241:[556,611],242:[556,611],243:[556,611],244:[556,611],245:[556,611],
  246:[556,611],249:[556,611],250:[556,611],251:[556,611],252:[556,611],
};

/** O caractere no código WinAnsi; o que não existe nele vira ponto de interrogação. */
const ESPECIAIS: Record<string, number> = {
  '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96,
  '—': 0x97, '…': 0x85, '€': 0x80, ' ': 0x20,
};
function codigo(ch: string): number {
  if (ESPECIAIS[ch] != null) return ESPECIAIS[ch];
  const c = ch.codePointAt(0) ?? 63;
  if (c >= 32 && c <= 126) return c;
  if (c >= 0xa0 && c <= 0xff) return c;
  return 63;
}
const larguraDe = (texto: string, tam: number, negrito = false) =>
  [...texto].reduce((n, ch) => n + (LARGURAS[codigo(ch)]?.[negrito ? 1 : 0] ?? 556), 0) * tam / 1000;
/** O texto em WinAnsi, escapado para dentro de um parêntese do PDF. */
function emPdf(texto: string): string {
  let s = '';
  for (const ch of texto) {
    const c = codigo(ch);
    if (c === 0x28 || c === 0x29 || c === 0x5c) s += '\\' + String.fromCharCode(c);
    else if (c < 128) s += String.fromCharCode(c);
    else s += '\\' + c.toString(8).padStart(3, '0');
  }
  return s;
}
const n = (x: number) => (Math.round(x * 100) / 100).toString();

/** Quebra o texto em linhas que cabem na largura; palavra maior que a linha se parte. */
function quebrar(texto: string, largura: number, tam: number, negrito = false): string[] {
  const linhas: string[] = [];
  for (const paragrafo of String(texto ?? '').split('\n')) {
    let atual = '';
    for (const palavra of paragrafo.split(/\s+/).filter(Boolean)) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra;
      if (larguraDe(tentativa, tam, negrito) <= largura) { atual = tentativa; continue; }
      if (atual) linhas.push(atual);
      atual = palavra;
      while (larguraDe(atual, tam, negrito) > largura && atual.length > 1) {
        let k = atual.length - 1;
        while (k > 1 && larguraDe(atual.slice(0, k), tam, negrito) > largura) k--;
        linhas.push(atual.slice(0, k));
        atual = atual.slice(k);
      }
    }
    linhas.push(atual);
  }
  return linhas;
}

/** O valor que é número (com ou sem o R$): não se parte, e no quadro vai à direita. */
const ehNumero = (v: string) => /^(R\$\s?)?-?[\d.]+(,\d+)?$/.test(v.trim());

/**
 * A largura de cada coluna de um quadro, em pontos, pelo texto (fase 344). O mínimo de cada coluna é
 * a palavra mais larga dela: a data, o CNPJ, o número da nota e o valor (inteiro, com o R$) nunca se
 * partem no meio. O que sobra vai a quem tem texto longo. As larguras são as da Helvetica, que são as
 * da Arial: o Word do servidor e o do protótipo usam a mesma conta.
 */
export function larguraDasColunas(cabecalho: string[], linhas: string[][], larguraUtil: number, tam = 9, pad = 3): number[] {
  const cols = cabecalho.length;
  const t = { cabecalho, linhas };
  const natural = t.cabecalho.map((c, k) => Math.max(
    larguraDe(c, tam, true),
    ...t.linhas.map((l) => Math.min(larguraDe(String(l[k] ?? ''), tam), 220)),
  ) + pad * 2);
  /* O mínimo de cada coluna é a palavra mais larga dela: a data, o CNPJ, o número da nota e o
     valor (inteiro, com o R$) nunca se partem no meio. O que sobra vai a quem tem texto longo. */
  const palavras = (v: string) => ehNumero(v) ? [v.trim()] : v.split(/\s+/);
  const minimo = t.cabecalho.map((c, k) => Math.min(140, Math.max(18,
    ...palavras(c).map((w) => larguraDe(w, tam, true)),
    ...t.linhas.flatMap((l) => palavras(String(l[k] ?? '')).map((w) => larguraDe(w, tam))),
  )) + pad * 2);
  const somaMin = minimo.reduce((a, b) => a + b, 0);
  let larg: number[];
  if (somaMin >= larguraUtil) {
    larg = minimo.map((x) => x * larguraUtil / somaMin);
  } else {
    const desejo = natural.map((x, k) => Math.max(0, x - minimo[k]));
    const somaDesejo = desejo.reduce((a, b) => a + b, 0);
    const sobra = larguraUtil - somaMin;
    larg = minimo.map((x, k) => x + (somaDesejo ? sobra * desejo[k] / somaDesejo : sobra / cols));
  }
  return larg;
}

interface ImagemPdf { nome: string; jpeg: Uint8Array; largura: number; altura: number; cores: number }

/** Os bytes de um texto em latin1 (o PDF por dentro). */
const bytes = (t: string) => { const b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i) & 0xff; return b; };
const juntar = (partes: Uint8Array[]) => {
  const total = partes.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total); let pos = 0;
  for (const p of partes) { out.set(p, pos); pos += p.length; }
  return out;
};

export async function pdfDaFolha(f: Folha, timbre: Uint8Array | null, quando: string, maos: MaosDoPdf): Promise<Uint8Array> {
  /** A foto como JPEG, com as medidas; o JPEG vai como veio, o resto passa pelas mãos de quem chama. */
  const comoJpeg = async (tipo: string, dados: Uint8Array) => {
    try {
      if (/jpe?g/i.test(tipo)) return { jpeg: dados, ...medidasDoJpeg(dados) };
      const r = await maos.paraJpeg(tipo, dados);
      return r ? { ...r, cores: 3 } : null;
    } catch { return null; }
  };
  const [W, H] = f.paisagem ? [841.89, 595.28] : [595.28, 841.89];
  const ESQ = 85.04, DIR = 56.69, TOPO = 85.04, BASE = 56.69;
  const larguraUtil = W - ESQ - DIR;
  const paginas: string[] = [];
  const imagens: ImagemPdf[] = [];
  let pg = '';
  let y = 0;

  const marcaDoTimbre = timbre ? await comoJpeg('image/png', timbre) : null;
  if (marcaDoTimbre) imagens.push({ nome: 'Tb', ...marcaDoTimbre });

  const texto = (x: number, yy: number, t: string, tam: number, negrito = false) => {
    pg += `BT /${negrito ? 'F2' : 'F1'} ${n(tam)} Tf ${n(x)} ${n(yy)} Td (${emPdf(t)}) Tj ET\n`;
  };
  const linha = (x1: number, y1: number, x2: number, y2: number, esp = 0.5) => {
    pg += `${n(esp)} w ${n(x1)} ${n(y1)} m ${n(x2)} ${n(y2)} l S\n`;
  };
  const retangulo = (x: number, yy: number, w: number, h: number, cinza: number) => {
    pg += `${n(cinza)} g ${n(x)} ${n(yy)} ${n(w)} ${n(h)} re f 0 g\n`;
  };

  const novaPagina = () => {
    if (pg) paginas.push(pg);
    pg = '0 g 0 G\n';
    let topo = H - 40;
    if (marcaDoTimbre) {
      const alt = 34;
      const larg = alt * marcaDoTimbre.largura / marcaDoTimbre.altura;
      pg += `q ${n(larg)} 0 0 ${n(alt)} ${n(ESQ)} ${n(topo - alt)} cm /Tb Do Q\n`;
      topo -= alt + 6;
    }
    texto(W - DIR - larguraDe(f.titulo, 8), H - 40 - 10, f.titulo, 8);
    linha(ESQ, topo, W - DIR, topo, 0.4);
    y = Math.min(topo - 18, H - TOPO);
  };
  const cabe = (h: number) => { if (y - h < BASE + 24) novaPagina(); };

  const paragrafo = (t: string, tam = 11, negrito = false, recuo = 0, entre = 1.4) => {
    for (const l of quebrar(t, larguraUtil - recuo, tam, negrito)) {
      cabe(tam * entre);
      y -= tam * entre;
      texto(ESQ + recuo, y, l, tam, negrito);
    }
  };

  novaPagina();

  /* O título, o subtítulo e o rascunho. */
  if (f.rascunho) { y -= 14; texto(ESQ, y, 'RASCUNHO: documento em preparação, não entregar.', 10, true); }
  y -= 8;
  for (const l of quebrar(f.titulo.toUpperCase(), larguraUtil, 14, true)) {
    y -= 19; texto(ESQ + (larguraUtil - larguraDe(l, 14, true)) / 2, y, l, 14, true);
  }
  if (f.subtitulo) {
    for (const l of quebrar(f.subtitulo, larguraUtil, 11)) {
      y -= 15; texto(ESQ + (larguraUtil - larguraDe(l, 11)) / 2, y, l, 11);
    }
  }
  y -= 10;

  /* A identificação: o rótulo em negrito e o valor ao lado. */
  for (const id of f.identificacao) {
    const rot = `${id.rotulo}: `;
    const lr = larguraDe(rot, 11, true);
    const ls = quebrar(id.valor, larguraUtil - lr, 11);
    ls.forEach((l, i) => {
      cabe(15); y -= 15;
      if (i === 0) texto(ESQ, y, rot, 11, true);
      texto(ESQ + lr, y, l, 11);
    });
  }

  /* As seções. */
  for (const [i, s] of f.secoes.entries()) {
    if (s.quebraAntes) novaPagina();
    cabe(40);
    y -= 14;
    const titulo = `${i + 1} ${s.titulo.toUpperCase()}`;
    for (const l of quebrar(titulo, larguraUtil, 11, true)) { cabe(16); y -= 16; texto(ESQ, y, l, 11, true); }
    y -= 4;
    for (const p of s.paragrafos ?? []) { paragrafo(p); y -= 4; }
    for (const it of s.itens ?? []) {
      const ls = quebrar(it, larguraUtil - 14, 11);
      ls.forEach((l, k) => { cabe(15); y -= 15; if (k === 0) texto(ESQ + 2, y, '•', 11); texto(ESQ + 14, y, l, 11); });
    }
    if (s.tabela) await quadro(s);
    if (s.grafico) {
      const maior = Math.max(1, ...s.grafico.barras.map((b) => b.valor));
      for (const b of s.grafico.barras) {
        cabe(18); y -= 16;
        texto(ESQ, y, b.rotulo, 10);
        const x0 = ESQ + larguraUtil * 0.4, wmax = larguraUtil * 0.45;
        retangulo(x0, y - 1, Math.max(1, wmax * b.valor / maior), 9, 0.35);
        texto(x0 + wmax + 6, y, b.valor.toLocaleString('pt-BR'), 10);
      }
    }
    for (const im of s.imagens ?? []) {
      const j = im.foto ? await comoJpeg(im.foto.tipo, im.foto.dados) : null;
      if (j) {
        const nome = `Im${imagens.length}`;
        imagens.push({ nome, ...j });
        const maxH = Math.min(520, H - TOPO - BASE - 60);
        let w = larguraUtil, h = w * j.altura / j.largura;
        if (h > maxH) { h = maxH; w = h * j.largura / j.altura; }
        cabe(h + 30);
        y -= h + 6;
        pg += `q ${n(w)} 0 0 ${n(h)} ${n(ESQ + (larguraUtil - w) / 2)} ${n(y)} cm /${nome} Do Q\n`;
        pg += `0.5 G ${n(ESQ + (larguraUtil - w) / 2)} ${n(y)} ${n(w)} ${n(h)} re S 0 G\n`;
        paragrafo(im.legenda, 9, false, 0, 1.3);
        y -= 8;
      } else {
        paragrafo(`${im.legenda}. ${im.semFoto ?? 'O arquivo está no registro e não é imagem para o papel.'}`, 10);
        y -= 4;
      }
    }
    if (s.aPreencher) {
      paragrafo(s.aPreencher, 11, true);
      for (let k = 0; k < 3; k++) { cabe(22); y -= 22; linha(ESQ, y, W - DIR, y, 0.4); }
    }
    if (s.procedencia) { y -= 2; paragrafo(s.procedencia, 9); }
  }

  /* A ressalva, a assinatura e quem gerou. */
  if (f.ressalva) { y -= 10; paragrafo(f.ressalva, 10); }
  if (f.assinatura) {
    cabe(80); y -= 56;
    const meio = ESQ + larguraUtil / 2;
    linha(meio - 120, y, meio + 120, y, 0.5);
    y -= 13; texto(meio - larguraDe(f.geradoPor, 11) / 2, y, f.geradoPor, 11);
    y -= 13; texto(meio - larguraDe(f.cargo, 10) / 2, y, f.cargo, 10);
  }
  y -= 18;
  paragrafo(`Documento gerado por ${f.geradoPor}, ${f.cargo}, em ${quando}.`, 9);
  paginas.push(pg);

  /* O quadro: largura de cada coluna pelo texto, cabeçalho em negrito com fundo claro, que se repete
     a cada página. */
  async function quadro(s: SecaoDaFolha) {
    const t = s.tabela!;
    const cols = t.cabecalho.length;
    const tam = 9, pad = 3;
    const larg = larguraDasColunas(t.cabecalho, t.linhas, larguraUtil, tam, pad);
    const celulas = (valores: string[], negrito: boolean) => valores.map((v, k) => quebrar(String(v ?? ''), larg[k] - pad * 2, tam, negrito));
    const desenharLinha = (valores: string[], negrito: boolean, fundo: boolean) => {
      const cs = celulas(valores, negrito);
      const alt = Math.max(...cs.map((c) => c.length)) * tam * 1.25 + pad * 2;
      if (y - alt < BASE + 24) { novaPagina(); if (!negrito) desenharLinha(t.cabecalho, true, true); }
      const topo = y;
      if (fundo) retangulo(ESQ, topo - alt, larguraUtil, alt, 0.9);
      let x = ESQ;
      cs.forEach((ls, k) => {
        ls.forEach((l, j) => {
          const yy = topo - pad - (j + 1) * tam * 1.25 + 2;
          const direita = !negrito && ehNumero(valores[k] ?? '');
          texto(direita ? x + larg[k] - pad - larguraDe(l, tam, negrito) : x + pad, yy, l, tam, negrito);
        });
        x += larg[k];
      });
      pg += `0.6 G ${n(ESQ)} ${n(topo - alt)} ${n(larguraUtil)} ${n(alt)} re S\n`;
      x = ESQ;
      for (let k = 0; k < cols - 1; k++) { x += larg[k]; linha(x, topo, x, topo - alt, 0.3); }
      pg += '0 G\n';
      y = topo - alt;
    };
    cabe(40);
    y -= 4;
    desenharLinha(t.cabecalho, true, true);
    for (const l of t.linhas) desenharLinha(l, false, false);
    if (!t.linhas.length) paragrafo('Nada a registrar no período.', 10);
    y -= 6;
  }

  /* O arquivo: catálogo, páginas, letras, imagens e o número de cada página. */
  const objs: (string | Uint8Array)[] = [];
  const add = (o: string | Uint8Array) => { objs.push(o); return objs.length; };
  const catalogo = add('');
  const raiz = add('');
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const imgObj: Record<string, number> = {};
  for (const im of imagens) {
    const cab = `<< /Type /XObject /Subtype /Image /Width ${im.largura} /Height ${im.altura} /ColorSpace /${im.cores === 1 ? 'DeviceGray' : im.cores === 4 ? 'DeviceCMYK' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.jpeg.length} >>\nstream\n`;
    imgObj[im.nome] = add(juntar([bytes(cab), im.jpeg, bytes('\nendstream')]));
  }
  const xobjs = Object.entries(imgObj).map(([k, v]) => `/${k} ${v} 0 R`).join(' ');
  const total = paginas.length;
  const kids: number[] = [];
  paginas.forEach((conteudo, i) => {
    const rodape = `BT /F1 8 Tf ${n(W - DIR - larguraDe(`Página ${i + 1} de ${total}`, 8))} ${n(BASE - 20)} Td (${emPdf(`Página ${i + 1} de ${total}`)}) Tj ET\n`;
    const cru = bytes(conteudo + rodape);
    const corpo = maos.comprimir ? maos.comprimir(cru) : cru;
    const filtro = maos.comprimir ? ' /Filter /FlateDecode' : '';
    const c = add(juntar([bytes(`<< /Length ${corpo.length}${filtro} >>\nstream\n`), corpo, bytes('\nendstream')]));
    kids.push(add(`<< /Type /Page /Parent ${raiz} 0 R /MediaBox [0 0 ${n(W)} ${n(H)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> /XObject << ${xobjs} >> >> /Contents ${c} 0 R >>`));
  });
  objs[catalogo - 1] = `<< /Type /Catalog /Pages ${raiz} 0 R >>`;
  objs[raiz - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  const info = add(`<< /Title (${emPdf(f.titulo)}) /Producer (Rede Acolher) /Creator (${emPdf(f.geradoPor)}) >>`);

  const partes: Uint8Array[] = [bytes('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')];
  let pos = partes[0].length;
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(pos);
    const b = juntar([bytes(`${i + 1} 0 obj\n`), typeof o === 'string' ? bytes(o) : o, bytes('\nendobj\n')]);
    partes.push(b);
    pos += b.length;
  });
  const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
    + `trailer\n<< /Size ${objs.length + 1} /Root ${catalogo} 0 R /Info ${info} 0 R >>\nstartxref\n${pos}\n%%EOF\n`;
  partes.push(bytes(xref));
  return juntar(partes);
}
