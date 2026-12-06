/**
 * A MARCA D'ÁGUA (fase 345; pedido do dono em 15/11, escolhido em 03/12: só a marca d'água, em
 * todo o sistema).
 *
 * Nenhum navegador deixa a página saber do print, no celular nem no computador. O que se faz é
 * deixar o print dizer de quem saiu: o nome, o cargo, o dia e a hora de quem está olhando, em
 * todas as telas, para todos os cargos menos a coordenação (a da casa e a Subgerência) e o
 * Gestor Geral. Aqui se cobra, lendo o código: a regra, que ela está na moldura de toda tela, que
 * não recebe toque nem chega ao leitor de tela, e que vai ao papel.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALCANCE_POR_CARGO } from '../src/modules/identity/alcance';
import { SEM_MARCA_DAGUA, linhasDaMarca, temMarcaDagua } from '../../frontend/src/marca-dagua.regra';

const FRONT = join(__dirname, '..', '..', 'frontend', 'src');
const ler = (f: string) => readFileSync(join(FRONT, f), 'utf8');

describe("A marca d'água", () => {
  it('fica fora só para a coordenação e o Gestor Geral; todo outro cargo a recebe', () => {
    expect([...SEM_MARCA_DAGUA].sort()).toEqual(['coordenador', 'gestor_geral']);
    for (const cargo of Object.keys(ALCANCE_POR_CARGO)) {
      expect([cargo, temMarcaDagua(cargo)]).toEqual([cargo, !SEM_MARCA_DAGUA.includes(cargo)]);
    }
    expect(temMarcaDagua('educador')).toBe(true);
    expect(temMarcaDagua(null)).toBe(false);
  });

  it('diz quem, o cargo, o dia e a hora de Porto Alegre', () => {
    /* 01:30 de Greenwich é 22:30 do dia anterior em Porto Alegre. */
    const [quem, quando] = linhasDaMarca('Mário Silva', 'Educador social', new Date('2026-12-03T01:30:00Z'));
    expect(quem).toBe('Mário Silva · Educador social');
    expect(quando).toBe('02/12/2026 às 22:30');
  });

  it('está na moldura de toda tela, como imagem, sem toque e fora do leitor de tela', () => {
    const app = ler('App.tsx');
    expect(app).toMatch(/<MarcaDagua nome=\{me\.fullName\} cargo=\{me\.role\}/);
    const comp = ler('marca-dagua.tsx');
    expect(comp).toContain('aria-hidden="true"');
    expect(comp).toContain('backgroundImage');
    const css = ler('styles.css');
    const bloco = css.slice(css.indexOf('.marca-dagua {'));
    expect(bloco.slice(0, bloco.indexOf('}'))).toMatch(/pointer-events: none/);
    expect(bloco.slice(0, bloco.indexOf('}'))).toMatch(/print-color-adjust: exact/);
  });

  it('vai ao papel: o bloco da tela no papel não a esconde', () => {
    const css = ler('styles.css');
    const papel = css.slice(css.indexOf('A TELA NO PAPEL (fase 340'), css.indexOf("A MARCA D'ÁGUA (fase 345)"));
    /* A marca só aparece ali como exceção do que se esconde (fase 357): a regra que tira a tela
       de baixo quando uma folha está aberta escondia a marca junto, sem citá-la. */
    expect(papel.replace(/:not\(\.marca-dagua( \*)?\)/g, '')).not.toContain('marca-dagua');
    const daFolha = papel.split('\n').find((l) => l.includes('body:has(.overlay)') && l.includes('display: none'));
    expect(daFolha).toContain(':not(.marca-dagua):not(.marca-dagua *)');
  });
});
