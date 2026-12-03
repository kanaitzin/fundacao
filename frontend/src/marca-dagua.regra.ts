/**
 * A MARCA D'ÁGUA (fase 345; pedido do dono em 15/11, escolhido em 03/12).
 *
 * Nenhum navegador deixa a página saber do print, no celular nem no computador, e a foto da tela
 * com outro aparelho passa por qualquer bloqueio. O que se faz é deixar o print dizer de quem saiu:
 * o nome, o cargo, o dia e a hora de quem está olhando, claros e repetidos, em todas as telas.
 * A coordenação da casa, a Coordenação Geral (que é coordenação com as oito casas) e o Gestor Geral
 * não a recebem: são quem responde pelo que sai.
 *
 * Não importa nada: a suíte do servidor lê a mesma regra.
 */
export const SEM_MARCA_DAGUA: readonly string[] = ['coordenador', 'gestor_geral'];

export function temMarcaDagua(cargo: string | null | undefined): boolean {
  return !!cargo && !SEM_MARCA_DAGUA.includes(cargo);
}

/** As duas linhas da marca: quem, e quando (no fuso da instituição). */
export function linhasDaMarca(nome: string, cargo: string, agora: Date): [string, string] {
  const quando = agora.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).replace(',', ' às');
  return [`${nome} · ${cargo}`, quando];
}
