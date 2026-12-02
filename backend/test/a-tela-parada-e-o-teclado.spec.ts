/**
 * A TELA PARADA SE TRAVA, E O TECLADO PULA PARA O CONTEÚDO (fase 335; o que ainda não
 * procurávamos, relato da 332, pauta F54d).
 *
 *  - O tablet é da casa e a sessão dura até 14 horas: parada, a tela se cobre e pede a senha de
 *    quem está entrado, pela reautenticação do servidor (a mesma conferência, com o mesmo limite
 *    de tentativas), sem desmontar a tela de baixo. Quem não é a pessoa sai.
 *  - O primeiro Tab da tela é *Ir para o conteúdo* (WCAG 2.4.1): eram cinquenta até a tela.
 *  - A Acolhe+AI explica a trava pelo mesmo número de minutos.
 *
 * Estático: o percurso no navegador (a trava, a senha errada, a certa, o texto que fica e o
 * atalho) está no `ensaio:uso`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MINUTOS_PARADO } from '../../frontend/src/tempo-parado.regra';
import { responderPeloGuia } from '../../frontend/src/acolhe-guia';

const FRONT = join(__dirname, '..', '..', 'frontend', 'src');
const ler = (f: string) => readFileSync(join(FRONT, f), 'utf8');

describe('A tela parada se trava, e o teclado pula para o conteúdo', () => {
  it('a trava pede a senha pela reautenticação do servidor, e não desmonta a tela', () => {
    const trava = ler('tempo-parado.tsx');
    expect(trava).toMatch(/api\('\/auth\/reauth'/);
    expect(trava).toMatch(/password: senha/);
    /* Ela só cobre: quem a desenha é o App, ao lado da tela, e não no lugar dela. */
    const app = ler('App.tsx');
    expect(app).toMatch(/<TravaPorTempoParado nome=\{me\.fullName\} aoSair=\{\(\) => void sair\(\)\} \/>/);
    expect(app).not.toMatch(/travada \? null/);
  });

  it('o tempo mora num número só, e sob o ensaio a trava só liga quando o ensaio pede', () => {
    expect(MINUTOS_PARADO).toBe(15);
    const trava = ler('tempo-parado.tsx');
    expect(trava).toMatch(/navigator\.webdriver/);
    expect(trava).toMatch(/rede-acolher\.trava-no-ensaio/);
    /* A aba escondida não conta o tempo: ao voltar, confere pelo instante. */
    expect(trava).toMatch(/visibilitychange/);
  });

  it('o primeiro foco da tela é o Ir para o conteúdo, que leva ao conteúdo', () => {
    const app = ler('App.tsx');
    const inicio = app.indexOf('<div className={`app${');
    const atalho = app.indexOf('pular-para-o-conteudo', inicio);
    const topo = app.indexOf('<header className="appbar">', inicio);
    expect(atalho).toBeGreaterThan(inicio);
    expect(atalho).toBeLessThan(topo);
    expect(app).toMatch(/<main id="conteudo" tabIndex=\{-1\}/);
    expect(ler('styles.css')).toMatch(/\.pular-para-o-conteudo:focus \{ top: 8px; \}/);
  });

  it('a Acolhe+AI explica a trava pelo mesmo número de minutos', () => {
    const r = responderPeloGuia('a tela travou e pediu a senha', [], false).texto;
    expect(r).toContain(`${MINUTOS_PARADO} minutos`);
    expect(r).toMatch(/Não sou/);
    expect(r).not.toMatch(/ — | – /);
  });
});
