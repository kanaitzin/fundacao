/**
 * OS FAVORITOS DE CADA PESSOA (fase 390, escolhido pelo dono em 18/12).
 *
 * A pessoa escolhe até cinco telas, e elas são o principal dela: no celular viram a
 * barra de baixo, no computador ficam no alto da coluna. São os MESMOS nos dois,
 * porque ficam guardados com a pessoa, no servidor: a educadora que usa o tablet da
 * casa e o celular dela vê os mesmos cinco. Nada some: o Mais continua com todas.
 *
 * ESTE ARQUIVO NÃO IMPORTA NADA, como o `alcance.ts`: o servidor, a tela e o
 * protótipo leem a mesma regra.
 */

/** Quantas telas cabem na barra de baixo do celular, ao lado do Mais. */
export const MAXIMO_DE_FAVORITOS = 5;

/** A chave de uma tela é a do menu (`dia`, `chamada`, `saude`…). */
const CHAVE_DE_TELA = /^[a-z_]{1,40}$/;

/**
 * O que está errado na lista, numa frase de colega, ou `null` quando ela vale.
 * `null` na lista é voltar ao padrão do cargo. `alcanca` diz se o cargo abre a tela.
 */
export function recusaDosFavoritos(telas: unknown, alcanca: (tela: string) => boolean): string | null {
  if (telas === null) return null;
  if (!Array.isArray(telas)) return 'Mande a lista das telas escolhidas.';
  if (telas.length === 0) return 'Escolha pelo menos uma tela, ou volte ao padrão.';
  if (telas.length > MAXIMO_DE_FAVORITOS) {
    return `Cabem ${MAXIMO_DE_FAVORITOS} telas nos favoritos. Tire uma antes de pôr outra.`;
  }
  if (telas.some((t) => typeof t !== 'string' || !CHAVE_DE_TELA.test(t))) return 'Uma das telas não existe.';
  if (new Set(telas).size !== telas.length) return 'A mesma tela está duas vezes.';
  if (telas.some((t) => !alcanca(t as string))) return 'Uma das telas escolhidas não é do seu cargo.';
  return null;
}
