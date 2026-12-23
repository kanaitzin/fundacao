/**
 * OS RETRATOS FICTÍCIOS DO PROTÓTIPO, terceira versão (fase 400, pedido do dono em 23/12:
 * *modernize as fotos das crianças*).
 *
 * Ilustração com volume: luz de um lado, sombra do outro, o cabelo com mechas e
 * brilho, os olhos com íris, a roupa com gola, listra ou capuz, e o fundo em
 * duas cores. Continua sendo DESENHO, de propósito: ninguém o confunde com a
 * foto de uma criança.
 *
 * Da segunda versão (fase 257) ficaram as regras:
 * - a idade muda o corpo (bebê, criança, adolescente, adulto), e não só o tamanho;
 * - o cabelo é uma silhueta que emoldura o rosto, com textura própria;
 * - a cor do cabelo e da boca nasce da pele, e não de um sorteio solto;
 * - a roupa e o fundo usam tons que nunca lembram as cores de estado da tela.
 *
 * Sem dependência. O mesmo nome dá sempre o mesmo retrato.
 */

export type Feitio = 'menina' | 'menino' | 'mulher' | 'homem' | 'senhora' | 'senhor';
export type Escolhas = { idade?: number; pele?: number; cabelo?: string; cor?: number; oculos?: boolean; fundo?: number; enfeite?: string; fio?: number };

/* Do claro ao retinto. */
const PELES = ['#F7DAC4', '#EEC3A0', '#DFAA80', '#CA8E62', '#AE7449', '#8D5A39', '#6E432A', '#4E2E1D'];
const FIOS = ['#1D1512', '#2E2019', '#45301F', '#6A4630', '#9C6B44', '#CDA165', '#9A4A2B'];
const BRANCOS = ['#C9C4BD', '#9E9993', '#E7E3DC'];
const ROUPAS = ['#4F7FC0', '#4FA08C', '#8B78CF', '#2F8F9A', '#E08A6A', '#C983B4', '#56688A', '#8AA45A', '#3D4F7C', '#EBD9BC', '#C9A24E'];
/* O fundo em duas cores, claras: o rosto é que aparece. */
const FUNDOS: [string, string][] = [['#CFE4FF', '#9CC4F5'], ['#FFE3D3', '#F8BFA6'], ['#D5F0E6', '#9FD8C6'], ['#E7DDFB', '#C0ADEE'],
  ['#FFF0CC', '#F6D58C'], ['#D3EFF4', '#97D2DF'], ['#FBDDEA', '#EDB1CC'], ['#E3E7F3', '#B7C1DB']];
const IRIS = ['#2A1A12', '#3A2416', '#4A2D1A', '#6B4423', '#7A5A2E', '#5F7345', '#4C6F86'];

function sorteio(semente: string) {
  let h = 2166136261;
  for (let i = 0; i < semente.length; i++) { h ^= semente.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h += 0x6D2B79F5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mistura duas cores: f=0 é a primeira, f=1 é a segunda. */
const mix = (a: string, b: string, f: number) => {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * f).toString(16).padStart(2, '0')).join('');
};
const n = (v: number) => +v.toFixed(1);

/** Borda ondulada sobre uma elipse, de um ângulo a outro (graus, 0 = direita, sentido horário). */
function nuvem(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, bolas: number, k: number) {
  const pt = (a: number, f: number) => [n(cx + Math.cos(a * Math.PI / 180) * rx * f), n(cy + Math.sin(a * Math.PI / 180) * ry * f)];
  let d = `M${pt(a0, 1)}`;
  const passo = (a1 - a0) / bolas;
  for (let i = 0; i < bolas; i++) {
    const a = a0 + passo * i;
    d += `Q${pt(a + passo / 2, 1 + k)} ${pt(a + passo, 1)}`;
  }
  return d;
}

export function retratoSvg(semente: string, feitio: Feitio, e: Escolhas = {}): string {
  const r = sorteio(`${semente}|${feitio}`);
  const um = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  /* O jeito de cada rosto, num sorteio à parte: mais redondo ou mais fino, os
     olhos mais juntos, a sobrancelha mais alta. É o que evita a lista de clones. */
  const j = sorteio(`${semente}|jeito`);
  const jeito = { largo: 0.95 + j() * 0.1, queixo: j() * 0.2 - 0.08, olho: 0.93 + j() * 0.16, junto: j() * 0.06 - 0.03, sob: j() * 1.6 - 0.8, ang: j() * 1.6 - 0.5, boca: j() };
  const fem = /^(menina|mulher|senhora)$/.test(feitio);
  const velho = feitio[0] === 's';
  const crianca = feitio.startsWith('men');
  const idade = e.idade ?? (crianca ? 3 + Math.floor(r() * 13) : velho ? 66 : 28 + Math.floor(r() * 25));
  /* De 0 (recém-nascido) a 1 (adulto): é o que dá a proporção. */
  const t = Math.min(1, idade / 18);
  const bebe = idade < 3;

  const iPele = e.pele ?? Math.floor(r() * PELES.length);
  const pele = PELES[iPele];
  const sombra = mix(pele, '#3A1D12', 0.2);
  const boca = mix(pele, '#6E2422', iPele > 5 ? 0.45 : 0.38);
  const traco = mix('#21160F', pele, 0.08);
  const fios = velho ? um(BRANCOS)
    : um(iPele > 4 ? [0, 0, 1, 1, 2] : iPele > 2 ? [0, 1, 1, 2, 3, 4] : [1, 2, 3, 3, 4, 5, 5, 6]).toString();
  const cabelo = velho ? fios : FIOS[e.fio ?? +fios];
  const brilho = mix(cabelo, iPele > 4 ? '#B98A6A' : '#FFE2B8', velho ? 0.5 : 0.34);
  const [fundoA, fundoB] = FUNDOS[e.fundo ?? Math.floor(r() * FUNDOS.length)];
  const roupa = ROUPAS[e.cor ?? Math.floor(r() * ROUPAS.length)];

  /* A cabeça: o bebê é quase redondo, o adulto tem rosto mais longo e queixo. */
  const cx = 60;
  const w = (25.5 - t * 4.5) * jeito.largo;
  const h = (25.5 - t * 4.5) * (1 + t * 0.2) * (2 - jeito.largo);
  const cy = 54 - t * 2;
  const queixo = 0.62 - t * 0.2 + jeito.queixo;
  const testa = cy - h * 0.1;
  const topo = cy - h * 0.81;
  const cara = `M${n(cx - w)} ${n(testa)}C${n(cx - w)} ${n(cy - h * 1.05)} ${n(cx + w)} ${n(cy - h * 1.05)} ${n(cx + w)} ${n(testa)}`
    + `C${n(cx + w)} ${n(cy + h * 0.55)} ${n(cx + w * queixo)} ${n(cy + h)} ${cx} ${n(cy + h)}`
    + `C${n(cx - w * queixo)} ${n(cy + h)} ${n(cx - w)} ${n(cy + h * 0.55)} ${n(cx - w)} ${n(testa)}Z`;

  /* O corpo: o bebê quase sem pescoço, o adulto com ombros largos. */
  const queixoY = cy + h;
  const pesc = w * (0.42 - t * 0.04);
  const ombroY = queixoY + 2 + t * 7;
  const ombro = 27 + t * 15;
  const corpo = `M${cx - ombro} 121V${n(ombroY + 16)}Q${cx - ombro} ${n(ombroY)} ${cx - ombro + 18} ${n(ombroY)}H${cx + ombro - 18}Q${cx + ombro} ${n(ombroY)} ${cx + ombro} ${n(ombroY + 16)}V121Z`;

  /* O cabelo: o que fica atrás da cabeça e o que cai na frente. */
  const estilos = bebe ? [iPele > 3 ? 'cachinho' : 'bebe']
    : velho ? (fem ? ['curtoF', 'coque', 'cacheado', 'chanel'] : ['careca', 'curto', 'raspado'])
    : fem ? (iPele > 3 ? ['crespo', 'trancas', 'puffs', 'cacheado', 'coque', 'nago', 'liso', 'rabo'] : ['liso', 'ondulado', 'franja', 'cacheado', 'rabo', 'chanel', 'coque', 'trancas'])
    : (iPele > 3 ? ['raspado', 'crespo', 'curto', 'nago', 'cacheado', 'twist'] : ['curto', 'topete', 'raspado', 'cacheado', 'tigela']);
  const estilo = e.cabelo ?? um(estilos);
  const atras: string[] = [];
  const frente: string[] = [];
  const fill = (d: string, c = 'url(#cab)', x = '') => `<path d="${d}" fill="${c}"${x}/>`;
  /* A calota: cobre o crânio até a têmpora; a borda da frente muda com o penteado. */
  const calota = (borda: string, desce = 0.12, g = 3.2) => {
    const yd = cy + h * desce, ys = Math.min(yd - 2, cy - h * 0.3);
    return `M${n(cx - w + 1.5)} ${n(yd)}C${n(cx - w - g * 0.6)} ${n(yd - 2)} ${n(cx - w - g)} ${n(ys + 4)} ${n(cx - w - g)} ${n(ys)}`
      + `C${n(cx - w - g)} ${n(cy - h * 1.12 - g)} ${n(cx + w + g)} ${n(cy - h * 1.12 - g)} ${n(cx + w + g)} ${n(ys)}`
      + `C${n(cx + w + g)} ${n(ys + 4)} ${n(cx + w + g * 0.6)} ${n(yd - 2)} ${n(cx + w - 1.5)} ${n(yd)}` + borda + 'Z';
  };
  /* Bordas da franja (vão da têmpora direita à esquerda). */
  const risca = `C${n(cx + w - 2)} ${n(cy - h * 0.5)} ${n(cx + w * 0.2)} ${n(topo + 5)} ${n(cx - w * 0.15)} ${n(topo + 3)}`
    + `C${n(cx - w * 0.55)} ${n(topo + 9)} ${n(cx - w + 1)} ${n(cy - h * 0.35)} ${n(cx - w + 1)} ${n(cy + h * 0.12)}`;
  const meio = `C${n(cx + w - 2)} ${n(cy - h * 0.6)} ${n(cx + 4)} ${n(topo + 6)} ${cx} ${n(topo + 3)}`
    + `C${n(cx - 4)} ${n(topo + 6)} ${n(cx - w + 2)} ${n(cy - h * 0.6)} ${n(cx - w + 1)} ${n(cy + h * 0.12)}`;
  const reta = (y: number) => `C${n(cx + w)} ${n(y)} ${n(cx + w * 0.6)} ${n(y)} ${cx} ${n(y)}C${n(cx - w * 0.6)} ${n(y)} ${n(cx - w)} ${n(y)} ${n(cx - w + 1)} ${n(cy + h * 0.12)}`;
  const linha = (y: number) => `C${n(cx + w - 1)} ${n(y + 3)} ${n(cx + w * 0.5)} ${n(y)} ${cx} ${n(y)}C${n(cx - w * 0.5)} ${n(y)} ${n(cx - w + 1)} ${n(y + 3)} ${n(cx - w + 1)} ${n(cy + h * 0.12)}`;
  const longoAte = (y: number, onda: boolean) => {
    const L = cx - w - 5.2, R = cx + w + 5.2;
    if (!onda) return `M${L} ${n(cy - h * 0.3)}C${L - 1} ${n(y - 6)} ${L} ${y} ${L + 8} ${y}H${R - 8}C${R} ${y} ${R + 1} ${n(y - 6)} ${R} ${n(cy - h * 0.3)}Z`;
    let d = `M${L} ${n(cy - h * 0.3)}`;
    for (let yy = cy - h * 0.3, s = 1; yy < y - 8; yy += 10, s = -s) d += `Q${L - 3 * s - 2} ${n(yy + 5)} ${L - 1} ${n(yy + 10)}`;
    d += `Q${L} ${y} ${L + 9} ${y}H${R - 9}Q${R} ${y} ${R + 1}`;
    let yy = y - 8; d += ` ${n(yy)}`;
    for (let s = 1; yy > cy - h * 0.3 + 4; yy -= 10, s = -s) d += `Q${R + 3 * s + 2} ${n(yy - 5)} ${R} ${n(yy - 10)}`;
    return d + 'Z';
  };
  switch (estilo) {
    case 'liso': case 'ondulado':
      atras.push(fill(longoAte(fem ? ombroY + 14 + r() * 10 : queixoY + 3, estilo === 'ondulado')));
      frente.push(fill(calota(r() < 0.5 ? risca : meio)));
      break;
    case 'franja':
      atras.push(fill(longoAte(fem ? ombroY + 10 + r() * 8 : queixoY + 2, false)));
      frente.push(fill(calota(reta(topo + h * 0.36))));
      break;
    case 'tigela':
      frente.push(fill(calota(reta(topo + h * 0.34), 0.1)));
      break;
    case 'topete':
      /* O volume alto, jogado de lado: a luz bate na crista. */
      frente.push(fill(calota(`C${n(cx + w - 2)} ${n(topo + 9)} ${n(cx + w * 0.4)} ${n(topo + 6)} ${cx} ${n(topo + 6)}C${n(cx - w * 0.5)} ${n(topo + 6)} ${n(cx - w + 1)} ${n(topo + 9)} ${n(cx - w + 1)} ${n(cy + h * 0.12)}`, -0.04, 1.2)));
      frente.push(fill(`M${n(cx - w * 0.86)} ${n(topo + 8)}C${n(cx - w * 1.02)} ${n(topo - 6)} ${n(cx - w * 0.2)} ${n(topo - 13)} ${n(cx + w * 0.62)} ${n(topo - 8)}C${n(cx + w * 1.12)} ${n(topo - 5)} ${n(cx + w * 0.96)} ${n(topo + 6)} ${n(cx + w * 0.8)} ${n(topo + 8)}C${n(cx + w * 0.3)} ${n(topo + 3)} ${n(cx - w * 0.3)} ${n(topo + 11)} ${n(cx - w * 0.86)} ${n(topo + 8)}Z`));
      break;
    case 'twist': {
      /* Torcidinhos curtos, um ao lado do outro. */
      frente.push(fill(calota(linha(topo + 7), -0.02)));
      for (let i = 0; i < 11; i++) {
        const a = (198 + i * 14.4) * Math.PI / 180;
        const x = cx + Math.cos(a) * (w + 0.5), y = cy - h * 0.28 + Math.sin(a) * h * 0.72;
        frente.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="3.1" ry="5.4" transform="rotate(${n(a * 180 / Math.PI + 90)} ${n(x)} ${n(y)})" fill="url(#cab)"/>`);
      }
      for (let i = 0; i < 6; i++) frente.push(`<ellipse cx="${n(cx + (i - 2.5) * w * 0.3)}" cy="${n(topo + 4 + Math.abs(i - 2.5) * 0.9)}" rx="2.7" ry="4.6" fill="url(#cab)"/>`);
      break;
    }
    case 'chanel':
      atras.push(fill(longoAte(queixoY + 2, false)));
      frente.push(fill(calota(risca)));
      break;
    case 'rabo':
      atras.push(fill(`M${n(cx + w - 2)} ${n(topo + 4)}C${n(cx + w + 16)} ${n(topo)} ${n(cx + w + 14)} ${n(cy + h * 0.7)} ${n(cx + w + 4)} ${n(queixoY + 8)}C${n(cx + w + 2)} ${n(cy + h * 0.4)} ${n(cx + w - 2)} ${n(cy - h * 0.2)} ${n(cx + w - 6)} ${n(topo + 10)}Z`));
      frente.push(fill(calota(meio, 0.02)));
      break;
    case 'coque':
      frente.push(`<circle cx="${cx}" cy="${n(topo - 7)}" r="${8.5 + (iPele > 3 ? 1 : 0)}" fill="url(#cab)"/>`);
      frente.push(fill(calota(meio, 0.02)));
      break;
    case 'puffs':
      for (const s of [-1, 1]) atras.push(fill(nuvem(cx + s * (w + 3), topo + 2, 9.5, 9, 0, 360, 9, 0.08) + 'Z'));
      frente.push(fill(calota(meio, 0.02)));
      break;
    case 'crespo': {
      const R = w + 7 + r() * 2;
      atras.push(fill(nuvem(cx, cy - h * 0.32, R, R * 0.9, 140, 400, 12, 0.07) + `Q${cx} ${n(cy + h * 0.2)} ${n(cx + Math.cos(2.44) * R)} ${n(cy - h * 0.32 + Math.sin(2.44) * R * 0.9)}Z`));
      frente.push(fill(calota(nuvem(cx, cy - h * 0.2, w - 1, h * 0.62, 5, -185, 6, -0.07).replace(/^M[^QC]+/, ''))));
      break;
    }
    case 'cacheado':
      atras.push(fill(nuvem(cx, cy - h * 0.1, w + 5, fem ? h * 1.15 : h * 0.85, 150, 390, 12, 0.08) + 'Z'));
      frente.push(fill(calota(nuvem(cx, cy - h * 0.28, w - 1, h * 0.55, 5, -185, 7, 0.12).replace(/^M[^QC]+/, ''))));
      break;
    case 'bebe': case 'cachinho': {
      const a = cy - h * (estilo === 'bebe' ? 0.5 : 0.3);
      frente.push(fill(`M${n(cx - w * 0.78)} ${n(a)}C${n(cx - w * 0.6)} ${n(topo - 3)} ${n(cx + w * 0.6)} ${n(topo - 3)} ${n(cx + w * 0.78)} ${n(a)}`
        + (estilo === 'bebe' ? `C${n(cx + w * 0.4)} ${n(topo + 6)} ${n(cx - w * 0.4)} ${n(topo + 6)} ${n(cx - w * 0.78)} ${n(a)}Z`
          : nuvem(cx, a + 2, w * 0.78, h * 0.36, -5, -175, 6, -0.12).replace(/^M[^QC]+/, '') + 'Z'), mix(cabelo, pele, estilo === 'bebe' ? 0.45 : 0.15)));
      if (estilo === 'bebe') frente.push(`<path d="M${n(cx - 2)} ${n(topo + 2)}c0 -4 3 -6 6 -5c-3 1 -4 3 -3 6z" fill="${mix(cabelo, pele, 0.3)}"/>`);
      break;
    }
    case 'trancas': {
      const fim = ombroY + 16 + r() * 8;
      const mios: string[] = [];
      for (let i = 0; i < 10; i++) {
        const s = i < 5 ? -1 : 1, k = i < 5 ? i : 9 - i;
        const x = cx + s * (w + 2.5 - k * 2.6);
        mios.push(`M${n(x)} ${n(cy - h * 0.45)}Q${n(x + s * 2)} ${n(cy + h * 0.4)} ${n(x + s * (3 - k * 0.4))} ${n(fim - k * 2)}`);
      }
      const d = mios.join('');
      atras.push(`<g fill="none" stroke-linecap="round"><path d="${d}" stroke="${cabelo}" stroke-width="4.6"/><path d="${d}" stroke="${brilho}" stroke-width="1" stroke-dasharray="1.6 2.4"/></g>`);
      frente.push(fill(calota(meio)));
      frente.push(`<path d="M${cx} ${n(topo - 1)}V${n(topo + 4)}" stroke="${mix(cabelo, pele, 0.4)}" stroke-width="1"/>`);
      break;
    }
    case 'nago': {
      frente.push(fill(calota(linha(topo + 8), 0.02)));
      const linhas: string[] = [];
      for (let i = -2; i <= 2; i++) linhas.push(`M${n(cx + i * w * 0.34)} ${n(topo + 7.5 - Math.abs(i) * 0.6)}Q${n(cx + i * w * 0.3)} ${n(topo + 1)} ${n(cx + i * w * 0.12)} ${n(topo - 3.5)}`);
      frente.push(`<path d="${linhas.join('')}" fill="none" stroke="${brilho}" stroke-width=".9" stroke-linecap="round"/>`);
      if (fem) atras.push(`<circle cx="${cx}" cy="${n(topo - 6)}" r="8.5" fill="url(#cab)"/>`);
      break;
    }
    case 'curtoF':
      frente.push(fill(calota(risca, 0.3)));
      break;
    case 'raspado':
      frente.push(fill(calota(`Q${n(cx + w - 3)} ${n(topo + 9)} ${n(cx + w * 0.45)} ${n(topo + 7)}Q${cx} ${n(topo + 5)} ${n(cx - w * 0.45)} ${n(topo + 7)}Q${n(cx - w + 3)} ${n(topo + 9)} ${n(cx - w + 1.5)} ${n(cy - h * 0.12)}`, -0.12, 0.7), mix(cabelo, pele, 0.28)));
      break;
    case 'careca':
      frente.push(fill(`M${n(cx - w - 1)} ${n(cy + 2)}C${n(cx - w - 1)} ${n(cy - h * 0.4)} ${n(cx - w + 2)} ${n(cy - h * 0.55)} ${n(cx - w + 4)} ${n(cy - h * 0.55)}L${n(cx - w + 2)} ${n(cy + 2)}Z`
        + `M${n(cx + w + 1)} ${n(cy + 2)}C${n(cx + w + 1)} ${n(cy - h * 0.4)} ${n(cx + w - 2)} ${n(cy - h * 0.55)} ${n(cx + w - 4)} ${n(cy - h * 0.55)}L${n(cx + w - 2)} ${n(cy + 2)}Z`));
      break;
    default: // curto
      frente.push(fill(calota(`C${n(cx + w - 2)} ${n(topo + 9)} ${n(cx + w * 0.3)} ${n(topo + 10)} ${n(cx - w * 0.2)} ${n(topo + 7)}C${n(cx - w * 0.6)} ${n(topo + 6)} ${n(cx - w + 1)} ${n(topo + 9)} ${n(cx - w + 1)} ${n(cy + h * 0.12)}`, -0.02, 2)));
  }

  /*
   * AS MECHAS: riscos finos no sentido do cabelo, claros onde a luz bate; no
   * cabelo de cacho, pequenos caracóis. É o que tira a cara de recorte.
   */
  const cacho = /crespo|cache|puffs|cachinho/.test(estilo);
  const liso = /^(liso|ondulado|chanel|rabo|coque|curto|curtoF|trancas|franja|tigela|topete)$/.test(estilo);
  const fiosClip = cacho ? `<clipPath id="fio">${atras.concat(frente).join('')}</clipPath>` : '';
  let mechas = '';
  if (liso) {
    const m: string[] = [];
    for (let i = 0; i < 5; i++) {
      const f = 0.18 + i * 0.17;
      m.push(`M${n(cx - w * f)} ${n(topo + 2 + i * 1.5)}Q${n(cx - w * (f + 0.32))} ${n(topo + 1 + i * 2)} ${n(cx - w - 1.2 + i * 0.4)} ${n(cy - h * (0.34 - i * 0.05))}`);
      if (i < 4) m.push(`M${n(cx + w * f)} ${n(topo + 1.5 + i * 1.5)}Q${n(cx + w * (f + 0.32))} ${n(topo + 1 + i * 2)} ${n(cx + w + 1 - i * 0.4)} ${n(cy - h * (0.34 - i * 0.05))}`);
    }
    mechas = `<path d="${m.join('')}" fill="none" stroke="${brilho}" stroke-width=".9" stroke-linecap="round" opacity=".5"/>`;
  } else if (cacho && !bebe) {
    const m: string[] = [];
    for (let i = 0; i < 15; i++) {
      const a = (200 + i * 10 + r() * 6) * Math.PI / 180, k = 0.98 + (i % 3) * 0.15;
      const x = cx + Math.cos(a) * w * (k - 0.06) - 1.4, y = cy - h * 0.26 + Math.sin(a) * h * 0.62 * k;
      m.push(`M${n(x)} ${n(y)}q2.4 -2.4 3.4 .4q.2 2 -1.8 1.8`);
    }
    mechas = `<g clip-path="url(#fio)"><path d="${m.join('')}" fill="none" stroke="${brilho}" stroke-width="1" stroke-linecap="round" opacity=".5"/></g>`;
  }
  /* O brilho largo, do lado da luz. */
  const lustro = /raspado|careca|bebe|cachinho|nago|twist/.test(estilo) || e.enfeite === 'bone' ? ''
    : `<path d="M${n(cx - w * 0.72)} ${n(topo + 5)}Q${n(cx - w * 0.42)} ${n(topo - 2.4)} ${n(cx + w * 0.02)} ${n(topo - 2.6)}" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity="${iPele > 4 ? 0.16 : 0.26}"/>`;

  /* O rosto: olhos baixos no bebê, com íris e luz; sobrancelha com corpo. */
  const olhoY = cy + h * (0.2 - t * 0.13);
  const ex = w * (0.41 - t * 0.01 + jeito.junto);
  const ro = (3.9 - t * 0.9) * jeito.olho;
  const semblante = r();
  const iris = IRIS[iPele > 3 ? Math.floor(r() * 3) : Math.floor(r() * IRIS.length)];
  const dormindo = bebe && semblante < 0.35;
  const olho = (x: number) => `<ellipse cx="${n(x)}" cy="${n(olhoY)}" rx="${n(ro * 1.12)}" ry="${n(ro)}" fill="#FFFDFB"/>`
    + `<circle cx="${n(x)}" cy="${n(olhoY + 0.2)}" r="${n(ro * 0.78)}" fill="${iris}"/>`
    + `<circle cx="${n(x)}" cy="${n(olhoY + 0.2)}" r="${n(ro * 0.4)}" fill="#120B07"/>`
    + `<circle cx="${n(x - ro * 0.28)}" cy="${n(olhoY - ro * 0.3)}" r="${n(ro * 0.27)}" fill="#fff"/>`
    + `<circle cx="${n(x + ro * 0.3)}" cy="${n(olhoY + ro * 0.42)}" r="${n(ro * 0.13)}" fill="#fff" opacity=".7"/>`
    + `<path d="M${n(x - ro * 1.2)} ${n(olhoY - ro * 0.25)}Q${n(x - ro * 0.4)} ${n(olhoY - ro * 1.32)} ${n(x + ro * 1.2)} ${n(olhoY - ro * 0.35)}" fill="none" stroke="${traco}" stroke-width="${n(fem ? 1.3 : 1.05)}" stroke-linecap="round"/>`
    + (fem && !bebe ? `<path d="M${n(x + (x > cx ? 1 : -1) * ro * 1.15)} ${n(olhoY - ro * 0.35)}l${x > cx ? 1.5 : -1.5} -1.1" stroke="${traco}" stroke-width="1" stroke-linecap="round"/>` : '');
  const olhos = dormindo
    ? `<path d="M${n(cx - ex - 3)} ${n(olhoY)}q3 2.8 6 0M${n(cx + ex - 3)} ${n(olhoY)}q3 2.8 6 0" fill="none" stroke="${traco}" stroke-width="1.6" stroke-linecap="round"/>`
    : olho(cx - ex) + olho(cx + ex);
  const sobY = olhoY - ro - 2.8 - t * 0.9 + jeito.sob * 0.6;
  const corSob = velho ? mix(cabelo, traco, 0.3) : mix(cabelo, traco, 0.35);
  const gs = n((fem ? 1.3 : 1.7) + t * 0.4);
  const sobr = bebe ? '' : `<path d="M${n(cx - ex - 3.8)} ${n(sobY + 1)}q3.6 -2.3 7 ${n(-0.5 + jeito.ang)}M${n(cx + ex + 3.8)} ${n(sobY + 1)}q-3.6 -2.3 -7 ${n(-0.5 + jeito.ang)}" fill="none" stroke="${corSob}" stroke-width="${gs}" stroke-linecap="round" opacity=".92"/>`;
  const narizY = olhoY + ro + 2.4 + t * 2.4;
  const nariz = `<ellipse cx="${cx}" cy="${n(narizY)}" rx="${n(2.3 + (iPele > 3 ? 0.5 : 0))}" ry="1.5" fill="${sombra}" opacity=".55"/>`
    + `<ellipse cx="${n(cx - 0.6)}" cy="${n(narizY - 1.1)}" rx="1.3" ry=".9" fill="${mix(pele, '#ffffff', 0.5)}" opacity=".7"/>`;
  const bocaY = narizY + 4 + t * 1.1;
  const lb = 4 + t * 0.8;
  const sorriso = dormindo
    ? `<path d="M${n(cx - 2.2)} ${n(bocaY)}q2.2 1.5 4.4 0" fill="none" stroke="${boca}" stroke-width="1.6" stroke-linecap="round"/>`
    : jeito.boca > 0.52
      /* O sorriso aberto: os dentes em cima, a língua embaixo. */
      ? `<clipPath id="boca"><path d="M${n(cx - lb)} ${n(bocaY - 0.8)}Q${cx} ${n(bocaY + 0.6)} ${n(cx + lb)} ${n(bocaY - 0.8)}Q${n(cx + lb * 0.8)} ${n(bocaY + 5)} ${cx} ${n(bocaY + 5)}Q${n(cx - lb * 0.8)} ${n(bocaY + 5)} ${n(cx - lb)} ${n(bocaY - 0.8)}Z"/></clipPath>`
        + `<g clip-path="url(#boca)"><rect x="${n(cx - 7)}" y="${n(bocaY - 3)}" width="14" height="10" fill="${mix('#5A1B1E', pele, 0.08)}"/><rect x="${n(cx - 7)}" y="${n(bocaY - 3)}" width="14" height="${n(4.4)}" rx="1.4" fill="#FFFDF8"/><ellipse cx="${cx}" cy="${n(bocaY + 5.2)}" rx="${n(lb * 0.6)}" ry="1.9" fill="#D9737A"/></g>`
      : `<path d="M${n(cx - lb)} ${n(bocaY - 0.2)}Q${cx} ${n(bocaY + 3.6)} ${n(cx + lb)} ${n(bocaY - 0.2)}" fill="none" stroke="${boca}" stroke-width="1.8" stroke-linecap="round"/>`
        + (jeito.boca < 0.26 ? `<path d="M${n(cx - lb - 1.2)} ${n(bocaY - 1.4)}q-1 .9 -.3 2M${n(cx + lb + 1.2)} ${n(bocaY - 1.4)}q1 .9 .3 2" fill="none" stroke="${sombra}" stroke-width="1" stroke-linecap="round" opacity=".6"/>` : '');
  const rubor = mix(pele, '#F2705E', iPele > 4 ? 0.42 : 0.5);
  const bochecha = `<g fill="url(#rubor)"><circle cx="${n(cx - ex - 2.6)}" cy="${n(narizY + 1.2)}" r="5.4"/><circle cx="${n(cx + ex + 2.6)}" cy="${n(narizY + 1.2)}" r="5.4"/></g>`;
  /* Sardas, em pele clara, às vezes. */
  const sardas = iPele < 3 && crianca && r() < 0.35
    ? `<g fill="${mix(pele, '#A5522E', 0.5)}" opacity=".7">${[[-7.4, 0], [-5.4, 1.2], [-9, 1.6], [7.4, 0], [5.4, 1.2], [9, 1.6]].map(([dx, dy]) => `<circle cx="${n(cx + dx)}" cy="${n(narizY + dy)}" r=".55"/>`).join('')}</g>` : '';

  const oculos = e.oculos ?? (crianca ? r() < 0.12 && !bebe : r() < 0.35)
    ? `<g fill="#ffffff" fill-opacity=".14" stroke="${mix(traco, roupa, 0.45)}" stroke-width="1.4"><rect x="${n(cx - ex - 6)}" y="${n(olhoY - 5.2)}" width="12" height="10.4" rx="4.8"/><rect x="${n(cx + ex - 6)}" y="${n(olhoY - 5.2)}" width="12" height="10.4" rx="4.8"/><path d="M${n(cx - ex + 6)} ${n(olhoY - 1)}q${n(ex - 6)} -2 ${n(2 * ex - 12)} 0" fill="none"/></g>`
    : '';
  const barba = feitio.endsWith('m') || feitio === 'senhor'
    ? (r() < 0.35 ? fill(`M${n(cx - w + 0.5)} ${n(cy + h * 0.1)}C${n(cx - w + 1)} ${n(cy + h * 0.8)} ${n(cx - w * 0.4)} ${n(cy + h + 1.5)} ${cx} ${n(cy + h + 1.5)}C${n(cx + w * 0.4)} ${n(cy + h + 1.5)} ${n(cx + w - 1)} ${n(cy + h * 0.75)} ${n(cx + w - 0.5)} ${n(cy + h * 0.1)}C${n(cx + w * 0.45)} ${n(bocaY - 2.5)} ${n(cx - w * 0.45)} ${n(bocaY - 2.5)} ${n(cx - w + 0.5)} ${n(cy + h * 0.1)}Z`
      + `M${n(cx - lb - 1.5)} ${n(bocaY + 1)}Q${cx} ${n(bocaY + 6)} ${n(cx + lb + 1.5)} ${n(bocaY + 1)}Q${cx} ${n(bocaY + 3)} ${n(cx - lb - 1.5)} ${n(bocaY + 1)}Z`, velho ? mix(cabelo, pele, 0.25) : cabelo, ' fill-rule="evenodd" opacity=".9"') : '')
    : '';

  /* A roupa: gola careca, em V, listrada ou com capuz; o bebê de macacão. */
  const gola = r();
  const roupaEscura = mix(roupa, '#101A33', 0.28);
  const roupaClara = mix(roupa, '#ffffff', 0.32);
  const golaV = !bebe && gola >= 0.3 && gola < 0.5;
  const comCapuz = !bebe && gola >= 0.72;
  const listras = !bebe && gola >= 0.5 && gola < 0.72;
  const decote = golaV
    ? `M${n(cx - pesc - 1)} ${n(ombroY - 0.5)}L${cx} ${n(ombroY + 11)}L${n(cx + pesc + 1)} ${n(ombroY - 0.5)}Z`
    : `M${n(cx - pesc - 2)} ${n(ombroY - 0.5)}Q${cx} ${n(ombroY + 8)} ${n(cx + pesc + 2)} ${n(ombroY - 0.5)}Z`;
  const bordaDaGola = golaV
    ? `M${n(cx - pesc - 1.8)} ${n(ombroY - 0.4)}L${cx} ${n(ombroY + 12)}L${n(cx + pesc + 1.8)} ${n(ombroY - 0.4)}`
    : `M${n(cx - pesc - 2.8)} ${n(ombroY - 0.4)}Q${cx} ${n(ombroY + 9.6)} ${n(cx + pesc + 2.8)} ${n(ombroY - 0.4)}`;
  const estampa = comCapuz
    ? `<path d="M${n(cx - pesc - 11)} ${n(ombroY + 0.5)}Q${cx} ${n(ombroY + 17)} ${n(cx + pesc + 11)} ${n(ombroY + 0.5)}" fill="none" stroke="${roupaEscura}" stroke-width="5.4" stroke-linecap="round" opacity=".75"/><path d="M${cx - 4.5} ${n(ombroY + 10.5)}v8M${cx + 4.5} ${n(ombroY + 10.5)}v8" stroke="${roupaClara}" stroke-width="1.6" stroke-linecap="round"/>`
    : bebe ? `<g fill="${roupaClara}"><circle cx="${cx}" cy="${n(ombroY + 13)}" r="1.6"/><circle cx="${cx}" cy="${n(ombroY + 19)}" r="1.6"/></g>`
      : listras ? `<g clip-path="url(#corpo)" stroke="${roupaClara}" stroke-width="3.6" opacity=".75"><path d="M0 ${n(ombroY + 15)}H120M0 ${n(ombroY + 24)}H120"/></g>` : '';

  /* O enfeite: tiara, presilha, laço ou brinco; boné em menino, às vezes. */
  const enfeite = e.enfeite ?? (!crianca || bebe ? (fem && r() < 0.6 ? 'brinco' : '')
    : fem ? um(['tiara', 'laco', 'presilha', 'brinco', '', '']) : '');
  const corEnf = ROUPAS[(ROUPAS.indexOf(roupa) + 4) % ROUPAS.length];
  const enfeites: Record<string, string> = {
    tiara: `<path d="M${n(cx - w - 1.6)} ${n(cy - h * 0.42)}C${n(cx - w * 0.72)} ${n(topo - h * 0.12)} ${n(cx + w * 0.72)} ${n(topo - h * 0.12)} ${n(cx + w + 1.6)} ${n(cy - h * 0.42)}" fill="none" stroke="${corEnf}" stroke-width="3.4" stroke-linecap="round"/>`,
    laco: `<g transform="translate(${n(cx + w * 0.62)} ${n(topo + 1)}) rotate(24)"><path d="M0 0C-3 -6 -10 -5 -9 0C-10 5 -3 6 0 0C3 6 10 5 9 0C10 -5 3 -6 0 0Z" fill="${corEnf}"/><circle r="2.1" fill="${mix(corEnf, '#101A33', 0.25)}"/></g>`,
    /* O boné: a copa por cima do cabelo e a aba na frente. */
    bone: `<path d="M${n(cx - w - 1.6)} ${n(cy - h * 0.3)}C${n(cx - w - 2.4)} ${n(topo - h * 0.36)} ${n(cx + w + 2.4)} ${n(topo - h * 0.36)} ${n(cx + w + 1.6)} ${n(cy - h * 0.3)}Q${cx} ${n(cy - h * 0.62)} ${n(cx - w - 1.6)} ${n(cy - h * 0.3)}Z" fill="${corEnf}"/>`
      + `<path d="M${n(cx - w * 0.34)} ${n(cy - h * 0.46)}C${n(cx - w * 0.4)} ${n(topo - 2)} ${n(cx - w * 0.12)} ${n(topo - h * 0.18)} ${cx} ${n(topo - h * 0.2)}C${n(cx + w * 0.12)} ${n(topo - h * 0.18)} ${n(cx + w * 0.4)} ${n(topo - 2)} ${n(cx + w * 0.34)} ${n(cy - h * 0.46)}" fill="none" stroke="${mix(corEnf, '#101A33', 0.25)}" stroke-width=".9" opacity=".6"/>`
      + `<path d="M${n(cx - w * 0.92)} ${n(cy - h * 0.38)}Q${cx} ${n(cy - h * 0.72)} ${n(cx + w * 0.92)} ${n(cy - h * 0.38)}Q${n(cx + w * 0.98)} ${n(cy - h * 0.2)} ${n(cx + w * 0.7)} ${n(cy - h * 0.22)}Q${cx} ${n(cy - h * 0.42)} ${n(cx - w * 0.7)} ${n(cy - h * 0.22)}Q${n(cx - w * 0.98)} ${n(cy - h * 0.2)} ${n(cx - w * 0.92)} ${n(cy - h * 0.38)}Z" fill="${mix(corEnf, '#101A33', 0.3)}"/>`
      + `<path d="M${n(cx - w * 0.78)} ${n(topo + 1)}Q${n(cx - w * 0.5)} ${n(topo - h * 0.18)} ${n(cx - w * 0.1)} ${n(topo - h * 0.2)}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".32"/>`,
    presilha: `<g stroke="${corEnf}" stroke-width="2.4" stroke-linecap="round"><path d="M${n(cx - w * 0.86)} ${n(cy - h * 0.46)}l5.4 -3.4M${n(cx - w * 0.92)} ${n(cy - h * 0.28)}l5 -2.6"/></g>`,
    brinco: `<g fill="#F2C65B"><circle cx="${n(cx - w - 0.6)}" cy="${n(olhoY + 7.4)}" r="1.35"/><circle cx="${n(cx + w + 0.6)}" cy="${n(olhoY + 7.4)}" r="1.35"/></g>`,
  };

  const orelha = (s: number) => `<ellipse cx="${n(cx + s * (w - 0.2))}" cy="${n(olhoY + 2)}" rx="3.9" ry="5" fill="${mix(pele, sombra, 0.35)}"/>`
    + `<ellipse cx="${n(cx + s * (w + 0.5))}" cy="${n(olhoY + 2.2)}" rx="1.9" ry="2.9" fill="${sombra}" opacity=".65"/>`;
  const frontal = frente.join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 9 92 92" width="240" height="240"><defs>`
    + `<linearGradient id="fundo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${fundoA}"/><stop offset="1" stop-color="${fundoB}"/></linearGradient>`
    + `<radialGradient id="pele" cx=".36" cy=".3" r=".86"><stop offset="0" stop-color="${mix(pele, '#FFF1E2', iPele > 4 ? 0.2 : 0.36)}"/><stop offset=".52" stop-color="${pele}"/><stop offset="1" stop-color="${mix(pele, '#6A2B1A', 0.24)}"/></radialGradient>`
    + `<linearGradient id="cab" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="${mix(cabelo, brilho, 0.55)}"/><stop offset=".45" stop-color="${cabelo}"/><stop offset="1" stop-color="${mix(cabelo, '#000000', velho ? 0.12 : 0.3)}"/></linearGradient>`
    + `<linearGradient id="roupa" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="${mix(roupa, '#ffffff', 0.2)}"/><stop offset="1" stop-color="${mix(roupa, '#101A33', 0.2)}"/></linearGradient>`
    + `<radialGradient id="rubor"><stop offset="0" stop-color="${rubor}" stop-opacity=".62"/><stop offset="1" stop-color="${rubor}" stop-opacity="0"/></radialGradient>`
    + `<clipPath id="cara"><path d="${cara}"/></clipPath><clipPath id="corpo"><path d="${corpo}"/></clipPath>${fiosClip}</defs>`
    + `<rect width="120" height="120" fill="url(#fundo)"/>`
    + `<circle cx="${n(cx + 20 - r() * 40)}" cy="${n(34 + r() * 14)}" r="${n(34 + r() * 8)}" fill="#fff" opacity=".28"/>`
    + atras.join('')
    + `<path d="${corpo}" fill="url(#roupa)"/>`
    + `<path d="${decote}" fill="${mix(pele, sombra, 0.45)}"/>`
    + `<path d="M${n(cx - pesc)} ${n(cy + h * 0.5)}V${n(ombroY + 1)}Q${cx} ${n(ombroY + 7)} ${n(cx + pesc)} ${n(ombroY + 1)}V${n(cy + h * 0.5)}Z" fill="${mix(pele, sombra, 0.7)}"/>`
    + estampa
    + (comCapuz ? '' : `<path d="${bordaDaGola}" fill="none" stroke="${roupaEscura}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>`)
    + orelha(-1) + orelha(1)
    + `<path d="${cara}" fill="url(#pele)"/>`
    /* A sombra que o cabelo faz na testa: a mesma silhueta, um pouco abaixo, só dentro do rosto. */
    + `<g clip-path="url(#cara)" opacity=".34"><g transform="translate(.6 2.8)">${frontal.replace(/(fill|stroke)="(?!none)[^"]*"/g, `$1="${mix(pele, '#3A1D12', 0.55)}"`)}</g></g>`
    + `<g id="rosto">${bochecha + sardas + barba + nariz + sorriso + olhos + sobr}</g>`
    + frontal + mechas + lustro + oculos + (enfeites[enfeite] ?? '')
    + `</svg>`;
}

export function retratoFicticio(semente: string, feitio: Feitio, e: Escolhas = {}): { conteudo: string; tipo: string } {
  return { conteudo: btoa(retratoSvg(semente, feitio, e)), tipo: 'image/svg+xml' };
}
