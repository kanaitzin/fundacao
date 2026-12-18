/**
 * O MOTIVO NA FOLHA (fase 389).
 *
 * Desde a 331, o motivo ou a finalidade que um botão pede vai num campo à
 * vista, com o que falta dito acima do botão, e nunca pela caixa do navegador
 * (`prompt`): a caixa não diz o que falta, some com um toque fora e no celular
 * cobre a tela. A regra ficou escrita e três telas continuaram com a caixa
 * (o Desativar da Equipe, o Reabrir das Ocorrências e o Baixar dos
 * Acompanhamentos). Este teste lê as telas e reprova a caixa que voltar.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '..', '..', 'frontend', 'src');

function arquivos(): string[] {
  return (readdirSync(SRC, { recursive: true }) as string[])
    .filter((f) => /\.(tsx|ts)$/.test(f))
    .map((f) => join(SRC, f));
}

/** Tira os comentários, para a explicação que cita a caixa não contar como caixa. */
function semComentarios(texto: string): string {
  return texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

describe('O motivo na folha', () => {
  it('nenhuma tela pede motivo ou finalidade pela caixa do navegador', () => {
    const comCaixa = arquivos().filter((f) =>
      /(^|[^\w.])(window\.)?prompt\s*\(/.test(semComentarios(readFileSync(f, 'utf8'))));
    expect(comCaixa.map((f) => f.slice(SRC.length + 1))).toEqual([]);
  });

  it('as três telas que usavam a caixa abrem a folha do motivo', () => {
    for (const tela of ['Equipe.tsx', 'Ocorrencias.tsx', 'Acompanhamentos.tsx']) {
      expect(readFileSync(join(SRC, 'screens', tela), 'utf8')).toMatch(/<FolhaDoMotivo\b/);
    }
  });
});
