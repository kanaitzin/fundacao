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

/*
 * QUEM NÃO ENTRA (fase 356): quem marca no contato que a pessoa não pode entrar, quem lê o
 * motivo, e a frase que a portaria e a casa recebem. Lidos pelo servidor, pela tela e pelo
 * protótipo; o banco confere de novo (app_marca_quem_nao_entra, people/1762).
 */
export const MARCA_QUEM_NAO_ENTRA = ['equipe_tecnica', 'coordenador'];
export const LE_O_MOTIVO_DO_IMPEDIMENTO = ['equipe_tecnica', 'coordenador', 'gestor_geral'];
export const NAO_PODE_ENTRAR = 'Esta pessoa não pode entrar nesta casa. '
  + 'Não registre a entrada e chame a equipe da casa.';
