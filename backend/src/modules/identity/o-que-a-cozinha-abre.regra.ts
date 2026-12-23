/**
 * O QUE A CONTA DA COZINHA ABRE (fase 404).
 *
 * O `alcance.ts` diz que a cozinha vê a restrição, e nunca o perfil, o CPF, o diagnóstico, o
 * remédio, a ATA nem documento. Era verdade só na tela: a conta tem vínculo com a casa, e a API
 * respondia a ela como a uma educadora. A revisão de segurança de 23/12 mediu 220 leituras
 * abertas, o nome civil e o remédio de cada criança entre elas.
 *
 * Aqui a pergunta se inverte: a conta da cozinha abre SÓ o que está nesta lista, e o resto do
 * servidor recusa, na mesma guarda que confere a sessão. Rota nova nasce fechada para ela.
 * Este arquivo não importa nada.
 */
const ABRE: readonly RegExp[] = [
  // Entrar, sair, a própria senha, os próprios dados e as telas favoritas.
  /^\/auth\/(logout|password|reauth)$/,
  /^\/users\/me(\/favoritos)?$/,
  // O nome das casas dela e o horário do turno.
  /^\/houses$/,
  /^\/houses\/[^/]+\/turnos$/,
  // Os avisos dela, no sistema e no aparelho.
  /^\/notifications(\/count|\/[^/]+\/(read|acknowledge))?$/,
  /^\/avisos-no-celular(\/|$)/,
  // A Cozinha: os pedidos, as folhas, as restrições sem o motivo, as refeições e o plano do dia.
  /^\/people\/kitchen-requests(\/|$)/,
  /^\/reports\/kitchen$/,
  /^\/reports\/period\/(meals|kitchen-plan)$/,
  // Os encontros de alinhamento dela e o funcionário do mês.
  /^\/alignments\/(encontros|funcionario-do-mes)(\/|$)/,
  // A página de quem vê o quê, e a Acolhe+AI, que só lê pelas rotas acima.
  /^\/staff\/alcance$/,
  /^\/assistente(\/|$)/,
];

export const SO_A_COZINHA = 'A conta da cozinha abre a Cozinha e os encontros de alinhamento. '
  + 'O restante é da equipe que cuida das crianças.';

/** O caminho sem o `/api/v1` e sem a consulta. */
export function aCozinhaAbre(url: string): boolean {
  const caminho = (url.split('?')[0] ?? '').replace(/^\/api\/v1(?=\/)/, '').replace(/\/+$/, '');
  return ABRE.some((r) => r.test(caminho));
}
