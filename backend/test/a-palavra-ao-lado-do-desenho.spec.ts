/**
 * A PALAVRA AO LADO DO DESENHO, E O PERFIL QUE ABRE NA ABA (fase 378, a revisão de
 * telas de 14/12, pedida pelo dono depois de instalar a revisão de design).
 *
 * Cobra quatro coisas que a revisão achou: os botões do alto (Buscar, Registrar,
 * Avisos) eram só desenho; a lista dos acolhidos dizia só o triângulo e um número; a
 * Sincronização mostrava o estado da dose pelo código do banco; e, no celular, as
 * abas do perfil em grade empurravam o conteúdo da aba para baixo da dobra.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { ESTADO_DOSE } from '../src/modules/medications/estado-da-dose.regra';
import { ESTADO_DOSE as DO_SERVICO } from '../src/modules/medications';

const TELA = join(__dirname, '..', '..', 'frontend', 'src');
const ler = (arquivo: string) => readFileSync(join(TELA, arquivo), 'utf8');

describe('A palavra ao lado do desenho', () => {
  it('Buscar, Registrar e Avisos, no alto, dizem a palavra', () => {
    const app = ler('App.tsx');
    const registrar = ler('registrar-de-fora.tsx');
    for (const palavra of ['Buscar', 'Avisos']) {
      expect(app).toMatch(new RegExp(`<span className="rotulo-topo" aria-hidden="true">${palavra}</span>`));
    }
    expect(registrar).toMatch(/<span className="rotulo-topo" aria-hidden="true">Registrar<\/span>/);
  });

  it('a lista dos acolhidos diz quantos alertas e quantas restrições, com a palavra', () => {
    const lista = ler('screens/Acolhidos.tsx');
    expect(lista).toMatch(/quantos\(p\.alertasEssenciais, 'alerta', 'alertas'\)/);
    expect(lista).toMatch(/quantos\(p\.restricoesAlimentares, 'restrição', 'restrições'\)/);
  });

  it('a Sincronização diz o estado da dose pelo nome, lido da mesma lista do servidor', () => {
    expect(DO_SERVICO).toBe(ESTADO_DOSE);
    expect(ESTADO_DOSE.administrado_no_horario).toBe('Administrado no horário');
    const sinc = ler('screens/Sincronizacao.tsx');
    expect(sinc).toMatch(/from '..\/..\/..\/backend\/src\/modules\/medications\/estado-da-dose\.regra'/);
    expect(sinc).toMatch(/valorLegivel\(valor\)/);
    expect(sinc).not.toMatch(/: String\(valor\)\}/);
  });

  it('no celular, as abas do perfil e a barra de registrar são faixas de uma linha', () => {
    const css = ler('styles.css');
    const celular = css.slice(css.indexOf('AS ABAS NUMA FAIXA (fase 378'));
    expect(celular).toMatch(/\.abas-perfil\{ flex-wrap:nowrap; overflow-x:auto/);
    expect(celular).toMatch(/\.acoes-do-perfil\{ flex-wrap:nowrap; overflow-x:auto/);
    /* A grade de duas colunas das abas, que empurrava a aba para baixo da dobra, saiu. */
    expect(css).not.toMatch(/\.abas-perfil\{ display:grid; grid-template-columns:repeat\(2/);
    /* E a aba aberta entra na vista sozinha. */
    expect(ler('screens/perfil/perfil.tsx')).toMatch(/aria-label="Partes do perfil" ref=\{faixa\}/);
  });
});
