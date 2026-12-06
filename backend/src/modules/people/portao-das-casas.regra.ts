/**
 * Quem faz o quê no portão das oito casas (fase 354). Não importa nada: o servidor, a tela e o
 * protótipo leem a MESMA lista, e o banco (app_decide_espera_de_visita e
 * app_le_metricas_de_visita, people/1760) confere de novo.
 */

/** A equipe da casa libera ou não a visita que aguarda no portão. */
export const DECIDE_A_ESPERA: readonly string[] = [
  'educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador',
];

/** Só a portaria registra se a pessoa entrou ou foi embora (decisão de 06/12). */
export const REGISTRA_O_DESFECHO: readonly string[] = ['portaria'];

/** As métricas das visitas: a portaria e a gestão as oito casas, a coordenação a sua. */
export const LE_METRICAS_DE_VISITA: readonly string[] = ['portaria', 'coordenador', 'gestor_geral'];

/** O limite de entradas por hora: de 1 a 60, ou sem limite. */
export const LIMITE_MINIMO = 1;
export const LIMITE_MAXIMO = 60;
