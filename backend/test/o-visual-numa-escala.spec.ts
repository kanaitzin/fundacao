/**
 * O VISUAL NUMA ESCALA SÓ (fase 386, auditoria de consistência de 16/12).
 *
 * A auditoria contou, no `styles.css`, 41 tamanhos de letra (a maioria em meio
 * pixel: 12,5, 13,5, 14,5...) e 26 cantos diferentes, e no computador, a 1366 e
 * a 1920 px, o título da tela em três tamanhos, botões de 1046 px de largura e
 * cartões encostados. A fase 386 pôs a letra e o canto numa escala, e esta suíte
 * cobra que ela continue: valor fora da escala reprova, até alguém escolher um
 * da escala ou escrever aqui por que precisa de outro.
 *
 * O que fica de fora, de propósito: `em`, `rem`, `pt` (o papel) e `clamp`, que
 * são relativos; e os tamanhos abaixo de 11 px, que existem para a barra do pé
 * caber com a letra Maior (a letra é um zoom da página, fase 272).
 */
import { readFileSync } from 'fs';
import { join } from 'path';

const CSS = readFileSync(join(__dirname, '..', '..', 'frontend', 'src', 'styles.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');

/** A escala da letra, em px. */
const LETRA = [9, 10, 10.5, 11, 12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 26, 28, 38];
/** A escala do canto, em px (além do 50% do círculo e das variáveis `--r-*`). */
const CANTO = [0, 1, 2, 3, 4, 6, 10, 12, 16, 20, 999];

function declaracoes(prop: RegExp): string[] {
  const fora: string[] = [];
  for (const m of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const d of m[2].split(';')) {
      const i = d.indexOf(':');
      if (i < 0) continue;
      const p = d.slice(0, i).trim();
      if (p.startsWith('--') || !prop.test(p)) continue;
      fora.push(`${m[1].trim().split('\n').pop()} { ${d.trim()} }`);
    }
  }
  return fora;
}

describe('O visual numa escala só', () => {
  it('toda letra em px está na escala', () => {
    const fora = declaracoes(/^font-size$/).filter((d) => {
      const px = /:\s*([0-9.]+)px/.exec(d);
      return px !== null && !LETRA.includes(Number(px[1]));
    });
    expect(fora).toEqual([]);
  });

  it('todo canto em px está na escala', () => {
    const fora = declaracoes(/^border(-(top|bottom)-(left|right))?-radius$/).filter((d) =>
      [...d.slice(d.indexOf(':') + 1).matchAll(/([0-9.]+)px/g)].some((m) => !CANTO.includes(Number(m[1]))));
    expect(fora).toEqual([]);
  });

  it('os cantos têm um nome só, e o selo dos Avisos usa o vermelho da paleta', () => {
    // As variáveis do canto moram num lugar só; a fase 314 as redefinia mais embaixo,
    // e o cartão do tema claro e o do acabamento tinham cantos diferentes.
    const r = CSS.match(/--r-md\s*:/g) ?? [];
    expect(r).toHaveLength(1);
    // `--crit` nunca existiu: o selo caía sempre no vermelho escrito à mão,
    // igual no escuro e no claro.
    expect(CSS).not.toMatch(/var\(--crit\b/);
  });

  it('no computador, o botão largo fica do tamanho do que diz, e o título da tela tem um tamanho', () => {
    const camada = CSS.slice(CSS.indexOf('.conteudo .btn.block:not('));
    expect(camada.length).toBeGreaterThan(0);
    expect(camada).toMatch(/width:auto/);
    expect(CSS).toMatch(/:where\(\.conteudo\) :where\(h2\)\s*\{\s*font-size:22px/);
    expect(CSS).toMatch(/:where\(\.conteudo\) :where\(h2\), \.titulo-da-tela, \.diahead h2\s*\{\s*font-size:26px/);
  });
});
