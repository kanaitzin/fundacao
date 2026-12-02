/**
 * A TELA NO PAPEL (fase 340; o item 6 do relato da 332).
 *
 * Os documentos saem pelo Word, mas alguém vai imprimir a tela pelo navegador (Ctrl+P), e
 * ninguém tinha olhado o que sai. Medido no protótipo: a barra das abas, fixa, saía em cima do
 * conteúdo no pé de cada página, o botão da Acolhe+AI cobria o texto, o Ver como e os botões do
 * topo iam junto, e com o tema escuro a letra clara saía em papel branco (o navegador não imprime
 * o fundo). E o pior: com a tela travada por tempo parado (fase 335), o papel levava tudo o que a
 * trava esconde, inclusive o que a educadora tinha deixado escrito.
 *
 * O que se cobra aqui, lendo o código: o bloco de impressão do `styles.css` e a troca para o
 * claro no `tema.ts`. O papel de verdade, impresso pelo navegador com o tema escuro e com a tela
 * travada, está no `ensaio:uso` (*A tela no papel*).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FRONT = join(__dirname, '..', '..', 'frontend', 'src');
const css = readFileSync(join(FRONT, 'styles.css'), 'utf8');
const ini = css.indexOf('A TELA NO PAPEL (fase 340');
const bloco = css.slice(ini);

describe('A tela no papel', () => {
  it('a moldura fica fora do papel: a barra das abas, a Acolhe+AI, o Ver como e os botões do topo', () => {
    expect(ini).toBeGreaterThan(0);
    const fora = bloco.slice(bloco.indexOf('@media print'), bloco.indexOf('display: none !important'));
    for (const q of ['.navegacao', '.acolhe-botao', '.acolhe-painel', '.troca-cargo', '.pular-para-o-conteudo', '.appbar button']) {
      expect([q, fora.includes(q)]).toEqual([q, true]);
    }
  });

  it('o cartão não se parte entre duas páginas, e a folha aberta sai no lugar da tela', () => {
    expect(bloco).toMatch(/\.card[^{]*\{ break-inside: avoid; \}/);
    expect(bloco).toMatch(/body:has\(\.overlay\):not\(:has\(\.trava-tempo\)\) #root \*:not\(:has\(\.overlay\)\)/);
    expect(bloco).toMatch(/\.overlay \.sheet \{ position: static !important; max-height: none !important; overflow: visible !important;/);
  });

  it('com a tela travada, sai só a trava: o que ela esconde na tela não vai ao papel', () => {
    expect(bloco).toMatch(/body:has\(\.trava-tempo\) #root \*:not\(:has\(\.trava-tempo\)\):not\(\.trava-tempo\):not\(\.trava-tempo \*\) \{ display: none !important; \}/);
  });

  it('enquanto o navegador imprime, vale o tema claro, e depois volta o que estava', () => {
    const tema = readFileSync(join(FRONT, 'tema.ts'), 'utf8');
    expect(tema).toMatch(/const vale = imprimindo \? 'light' : noite \? 'dark' : escolhido;/);
    expect(tema).toMatch(/addEventListener\('beforeprint', \(\) => imprimirNoClaro\(true\)\)/);
    expect(tema).toMatch(/addEventListener\('afterprint', \(\) => imprimirNoClaro\(false\)\)/);
  });
});
