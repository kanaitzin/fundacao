/**
 * AS ROTAS DE ESCRITA, LIDAS DO CÓDIGO (fase 171; num arquivo só desde a 338).
 *
 * Toda `@Post`, `@Patch`, `@Put` e `@Delete` de todo controlador, com o prefixo, os
 * parâmetros e o que o `@RegistroDaRota` declara. Lê o código, e não uma lista escrita
 * à mão: rota nova entra sozinha nas sondagens que passam por todas.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export interface Escrita { metodo: 'post' | 'patch' | 'put' | 'delete'; url: string; params: string[]; declarado: Record<string, string> }

export function escritas(): Escrita[] {
  const raiz = join(__dirname, '..', '..', 'src', 'modules');
  const out: Escrita[] = [];
  for (const mod of readdirSync(raiz)) {
    if (!statSync(join(raiz, mod)).isDirectory()) continue;
    for (const f of readdirSync(join(raiz, mod))) {
      if (!f.endsWith('.controller.ts')) continue;
      const L = readFileSync(join(raiz, mod, f), 'utf8').split('\n');
      let prefixo = '';
      L.forEach((l, i) => {
        const c = /@Controller\('([^']*)'\)/.exec(l);
        if (c) prefixo = c[1];
        const g = /^\s*@(Post|Patch|Put|Delete)\((?:'([^']*)')?\)/.exec(l);
        if (!g) return;
        const caminho = g[2] ?? '';
        const declarado: Record<string, string> = {};
        for (const k of [1, 2, 3]) {
          const d = /@RegistroDaRota\('(\w+)', '(\w+)'\)/.exec(L[i - k] ?? '');
          if (d) declarado[d[1]] = d[2];
        }
        out.push({
          metodo: g[1].toLowerCase() as Escrita['metodo'],
          url: `/${prefixo}${caminho ? `/${caminho}` : ''}`,
          params: [...caminho.matchAll(/:(\w+)/g)].map((m) => m[1]),
          declarado,
        });
      });
    }
  }
  return out;
}
