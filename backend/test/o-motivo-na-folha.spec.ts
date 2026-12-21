/**
 * O MOTIVO NA FOLHA (fase 389).
 *
 * Desde a 331, o motivo ou a finalidade que um botão pede vai num campo à
 * vista, com o que falta dito acima do botão, e nunca pela caixa do navegador
 * (`prompt`): a caixa não diz o que falta, some com um toque fora e no celular
 * cobre a tela. A regra ficou escrita e três telas continuaram com a caixa
 * (o Desativar da Equipe, o Reabrir das Ocorrências e o Baixar dos
 * Acompanhamentos). Este teste lê as telas e reprova a caixa que voltar.
 *
 * E desde a fase 392, a folha só fecha quando gravou: o Desativar e o Baixar a
 * fechavam ANTES de o pedido voltar, e a recusa do servidor apagava o que a
 * pessoa tinha escrito.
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

  it('a folha do motivo só fecha depois que o pedido voltou', () => {
    const fechaAntes: string[] = [];
    for (const f of arquivos()) {
      const texto = semComentarios(readFileSync(f, 'utf8'));
      for (const m of texto.matchAll(/<FolhaDoMotivo\b[\s\S]*?onEnviar=\{([\s\S]*?)\n\s*\}\}/g)) {
        const corpo = m[1];
        /* Fecha a folha (set…(null)) antes do primeiro await: a recusa apagaria o texto. */
        const fecha = corpo.search(/set\w+\(null\)/);
        const espera = corpo.search(/\bawait\b/);
        if (fecha >= 0 && (espera < 0 || fecha < espera)) fechaAntes.push(f.slice(SRC.length + 1));
      }
    }
    expect(fechaAntes).toEqual([]);
  });
});
