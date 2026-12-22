import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * A ENTRADA DESCE PRIMEIRO (fase 395). Com sinal fraco, a pessoa esperava o código de todas as
 * telas para ver a entrada. O que protege isso são duas regras que o compilador não vê: a tela
 * entra no `App.tsx` como peça, e nada do que desce com a entrada puxa uma tela junto.
 */
const SRC = join(__dirname, '../../frontend/src');
const ler = (nome: string) => readFileSync(join(SRC, nome), 'utf8');

/** As que precisam estar prontas antes de qualquer tela: a entrada, a senha e o selo do alto. */
const DESCEM_COM_A_ENTRADA = ['Login', 'PrimeiroAcesso', 'SenhaPessoal', 'SeloDaFila'];

/** O que o arquivo importa na hora, sem contar o que é só tipo nem o `import()` sob demanda. */
function importaNaHora(codigo: string): string[] {
  return [...codigo.matchAll(/^import\s+(?!type\b)(?:[^'";]*?from\s+)?'(\.[^']+)'/gm)].map((m) => m[1]);
}

describe('A entrada desce primeiro', () => {
  const app = ler('App.tsx');

  it('toda tela do App é uma peça que desce atrás', () => {
    const naHora = importaNaHora(app).filter((c) => c.startsWith('./screens/')).map((c) => c.replace('./screens/', ''));
    expect(naHora.sort()).toEqual([...DESCEM_COM_A_ENTRADA].sort());
    const pecas = [...app.matchAll(/sobDemanda\(\(\) => import\('\.\/screens\/(\w+)'\)/g)].map((m) => m[1]);
    const desenhadas = readdirSync(join(SRC, 'screens')).filter((f) => f.endsWith('.tsx')).map((f) => f.replace('.tsx', ''))
      .filter((n) => new RegExp(`<${n}\\b`).test(app) && !DESCEM_COM_A_ENTRADA.includes(n));
    expect(desenhadas.length).toBeGreaterThan(30);
    expect(pecas.sort()).toEqual(desenhadas.sort());
  });

  it('nada do que desce com a entrada puxa uma tela, a Acolhe+AI nem o Guia', () => {
    const vistos = new Set<string>();
    const fila = ['main.tsx'];
    while (fila.length) {
      const atual = fila.shift()!;
      if (vistos.has(atual)) continue;
      vistos.add(atual);
      for (const alvo of importaNaHora(ler(atual))) {
        const base = join(atual, '..', alvo);
        if (base.startsWith('..')) continue;   // regra compartilhada com o servidor
        const achado = [`${base}.tsx`, `${base}.ts`].find((c) => {
          try { ler(c); return true; } catch { return false; }
        });
        if (achado) fila.push(achado);
      }
    }
    expect(vistos.size).toBeGreaterThan(20);
    const telas = [...vistos].filter((v) => v.startsWith('screens/')).map((v) => v.replace(/^screens\/|\.tsx$/g, ''));
    expect(telas.sort()).toEqual([...DESCEM_COM_A_ENTRADA].sort());
    for (const pesado of ['acolhe.tsx', 'acolhe-guia.ts', 'guia-do-sistema.ts', 'registrar-de-fora.tsx', 'mock.ts']) {
      expect(vistos.has(pesado)).toBe(false);
    }
  });

  it('todas as telas descem atrás, e a letra não vai dentro do estilo', () => {
    expect(app).toMatch(/void trazerAsTelas\(\)\.then\(guardarNoAparelho\)/);
    const gerador = readFileSync(join(__dirname, '../../scripts/gerar-fontes.mjs'), 'utf8');
    expect(gerador).toContain('url("./fontes/${nome}")');
    expect(gerador).not.toMatch(/src: url\(data:/);
  });

  it('o que está guardado no aparelho assume a página, com a tela ligando o trabalhador', () => {
    const vite = readFileSync(join(__dirname, '../../frontend/vite.config.ts'), 'utf8');
    expect(vite).toMatch(/injectRegister: false/);
    expect(vite).toMatch(/^\s*skipWaiting: true,$/m);
    expect(vite).toMatch(/^\s*clientsClaim: true,$/m);
    expect(ler('versao-nova.tsx')).toMatch(/serviceWorker\.register\('\/sw\.js'/);
  });
});
