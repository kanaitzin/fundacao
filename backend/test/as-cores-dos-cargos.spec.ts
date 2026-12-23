/**
 * AS CORES DOS CARGOS (fase 403, escolhido pelo dono em 23/12).
 *
 * A cor do cargo diz de que setor é a pessoa, e nunca pode ser lida como estado. Até a 402 três
 * delas eram, ao hex, a letra de uma pílula de estado, e só um estudo de cor viu. Aqui a conta
 * se refaz: contraste com a letra branca, distância das cores de estado (lidas do `styles.css`)
 * e distância entre os cargos, também para quem não distingue o vermelho do verde.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '..', '..', 'frontend', 'src');
const cargos = (() => {
  const t = readFileSync(join(SRC, 'cargos.tsx'), 'utf8');
  const bloco = t.slice(t.indexOf('COR_DO_CARGO'), t.indexOf('};', t.indexOf('COR_DO_CARGO')));
  return Object.fromEntries([...bloco.matchAll(/(\w+):\s*'(#[0-9A-F]{6})'/g)].map((m) => [m[1], m[2]]));
})();
const css = readFileSync(join(SRC, 'styles.css'), 'utf8');
/* As do tema claro, que são as de quase todo tema: concluída, atenção, informação e crítico. */
const estado = Object.fromEntries(['emerald', 'amber', 'blue', 'red'].map((n) => {
  const m = new RegExp(`--${n}-solid:(#[0-9A-Fa-f]{6})`).exec(css);
  return [n, m![1]];
}));

type Tres = [number, number, number];
const rgb = (h: string) => [1, 3, 5].map((i) => {
  const c = parseInt(h.slice(i, i + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}) as Tres;
const lab = ([r, g, b]: Tres): Tres => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const distancia = (a: Tres, b: Tres) => 100 * Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
/* Como vê quem não distingue o vermelho do verde (Machado e colegas, 2009). */
const SEM_VERDE = [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]];
const SEM_VERMELHO = [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]];
const visto = (c: Tres, m: number[][]) => m.map((l) => Math.max(0, l.reduce((s, v, i) => s + v * c[i], 0))) as Tres;

describe('As cores dos cargos', () => {
  it('os dez cargos têm cor, e a letra branca se lê em todas', () => {
    expect(Object.keys(cargos)).toHaveLength(10);
    const fracas = Object.entries(cargos).filter(([, h]) => {
      const [r, g, b] = rgb(h);
      return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) < 5;
    });
    expect(fracas).toEqual([]);
  });

  it('nenhum cargo se parece com uma cor de estado', () => {
    const perto = Object.entries(cargos).flatMap(([k, h]) => Object.entries(estado)
      .filter(([, e]) => distancia(rgb(h), rgb(e)) < 7).map(([e]) => `${k} parece ${e}`));
    expect(perto).toEqual([]);
  });

  it('dois cargos não se confundem, nem para quem não distingue o vermelho do verde', () => {
    /* A conta técnica está aposentada e não aparece ao lado de ninguém. */
    const lista = Object.entries(cargos).filter(([k]) => k !== 'admin_tecnico').map(([k, h]) => [k, rgb(h)] as const);
    const iguais: string[] = [];
    lista.forEach(([a, x], i) => lista.slice(i + 1).forEach(([b, y]) => {
      if (distancia(x, y) < 9) iguais.push(`${a} e ${b}`);
      for (const m of [SEM_VERDE, SEM_VERMELHO]) {
        if (distancia(visto(x, m), visto(y, m)) < 5) iguais.push(`${a} e ${b}, para quem não distingue`);
      }
    }));
    expect(iguais).toEqual([]);
  });
});
