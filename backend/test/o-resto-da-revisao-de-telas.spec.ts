/**
 * O RESTO DA REVISÃO DE TELAS (fase 382; a revisão de 14/12, pedida pelo dono depois de
 * instalar a revisão de design: *reviste todas as telas de tudo, veja o que podemos
 * aproveitar*). As fases 378 e 379 fizeram o perfil, os desenhos sem palavra, o código cru,
 * a refeição e a chamada numa linha e a casa só no botão do alto. Esta cobra o resto:
 *
 *  - o recorte da Escala é um filtro, e não três botões de pesos diferentes;
 *  - no celular, o filtro que não cabe rola de lado, e não quebra em duas linhas;
 *  - o botão secundário tem contorno e não o fundo azul-claro que parecia campo de texto;
 *  - o Arquivo documental abre com um aviso só antes da ação;
 *  - o zero dos números da criança recua;
 *  - a Equipe diz só a exceção (Desativado), e não *Ativo* em todo cartão.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

const TELA = join(__dirname, '..', '..', 'frontend', 'src');
const ler = (arquivo: string) => readFileSync(join(TELA, arquivo), 'utf8');

describe('O resto da revisão de telas', () => {
  it('o recorte da Escala é um filtro, com o escolhido marcado', () => {
    const escala = ler('screens/Escala.tsx');
    expect(escala).toMatch(/<nav className="filtros" aria-label="Período da escala">/);
    expect(escala).not.toMatch(/className="btn sec grow"[^>]*aria-pressed/);
    for (const rotulo of ['Próximos 30 dias', 'Mês passado', 'Outras datas']) expect(escala).toContain(rotulo);
  });

  it('no celular o filtro rola de lado, e o botão secundário tem contorno', () => {
    const css = ler('styles.css');
    expect(css).toMatch(/\.filtros\{ flex-wrap:nowrap; overflow-x:auto; scrollbar-width:none \}/);
    expect(css).not.toMatch(/\.filtros\{ flex-wrap:wrap \}/);
    expect(css).toMatch(/\.btn\.sec:not\(\[aria-pressed="true"\]\):not\(:disabled\)\{\s*background:var\(--surface\); border:1\.5px solid/);
    expect(css).toMatch(/\.lista\.contas li\.zero\{ background:transparent; border:1px dashed var\(--line\) \}/);
  });

  it('o Arquivo abre com um aviso só, e a Equipe diz só a exceção', () => {
    const arquivo = ler('screens/Arquivo.tsx');
    const antesDoBotao = arquivo.slice(arquivo.indexOf('<h3 style={{ fontSize: 17, margin: 0 }}>Arquivo documental</h3>'),
      arquivo.indexOf('Processar a fila agora'));
    expect(antesDoBotao.match(/className="notice c-(info|med)"/g) ?? []).toHaveLength(0);
    const equipe = ler('screens/Equipe.tsx');
    expect(equipe).not.toMatch(/<span className="pill c-ok">Ativo<\/span>/);
    expect(equipe).toMatch(/!m\.ativo && <span className="pill c-mute">Desativado<\/span>/);
  });
});
