/**
 * O QUE ESPERA A DECISÃO DE QUEM ESTÁ OLHANDO (fase 385, escolhido pelo dono em 15/12).
 *
 * Uma aba nos Avisos, para a coordenação da casa, a equipe técnica e a Subgerência
 * (a coordenação com todas as casas), com os pedidos da equipe e o que está para
 * aprovar. Os avisos dizem o que aconteceu; esta aba diz o que ainda espera, e o
 * item sai dela sozinho quando alguém decide.
 *
 * Cada tipo entra só para o cargo que a regra da tela dele deixa decidir: a mesma
 * do servidor e do banco de cada coisa (o `PODE_AUTORIZAR_SUB`, o
 * `app_decide_escrita_na_ata`, o `app_decide_leitura_da_ata`, o
 * `app_approve_followup`, o `app_approve_report`, o `approveCommunication` e o
 * `app_decide_palavra`). Desde a fase 391 (escolhido pelo dono em 19/12), o
 * Líder Diurno e o Líder Noturno Geral também têm a aba, com o que a regra deles
 * deixa decidir: a substituição e o pedido para escrever na ATA do turno deles
 * (desde a 392 a substituição também é só a do turno: `app_decide_substituicao`)
 * e, o Líder Diurno, a leitura da linha restrita. A Enfermagem decide outras
 * coisas e continua de fora.
 *
 * Não importa nada, como o `o-que-mudou.regra.ts`: o servidor, a tela e o
 * protótipo leem a MESMA lista.
 */
export type TipoQueEspera =
  | 'substituicao'
  | 'escrever_na_ata'
  | 'ler_a_linha_restrita'
  | 'acompanhamento'
  | 'relatorio'
  | 'comunicacao_externa'
  | 'palavra'
  | 'rotina_da_casa_de_antes';

/** O que cada cargo encontra na aba. Cargo fora daqui não tem a aba. */
export const O_QUE_ESPERA_CADA_CARGO: Readonly<Record<string, readonly TipoQueEspera[]>> = {
  coordenador: [
    'substituicao', 'escrever_na_ata', 'ler_a_linha_restrita',
    'acompanhamento', 'relatorio', 'comunicacao_externa', 'palavra',
    'rotina_da_casa_de_antes',
  ],
  equipe_tecnica: ['substituicao', 'ler_a_linha_restrita', 'comunicacao_externa', 'rotina_da_casa_de_antes'],
  /* A ATA do turno de cada um: a consulta pergunta o `app_decide_escrita_na_ata(período)`. */
  lider_diurno: ['substituicao', 'escrever_na_ata', 'ler_a_linha_restrita'],
  lider_noturno_geral: ['substituicao', 'escrever_na_ata'],
};

export const TEM_O_QUE_ESPERA = (cargo: string | null | undefined): boolean =>
  !!cargo && Object.prototype.hasOwnProperty.call(O_QUE_ESPERA_CADA_CARGO, cargo);

/** O nome de cada tipo na aba, e a tela onde se decide (a chave `aba` do `portas.ts`). */
export const ONDE_SE_DECIDE: Readonly<Record<TipoQueEspera, { nome: string; aba: string; onde: string }>> = {
  substituicao: { nome: 'Pedido de substituição', aba: 'plantao', onde: 'no Painel do plantão' },
  escrever_na_ata: { nome: 'Pedido para escrever na ATA de outro turno', aba: 'ata', onde: 'na ATA, aba ATA da casa' },
  ler_a_linha_restrita: { nome: 'Pedido para ler a linha restrita da ATA', aba: 'ata', onde: 'na ATA, aba ATA da casa' },
  acompanhamento: { nome: 'Acompanhamento para aprovar', aba: 'acompanhamentos', onde: 'nos Acompanhamentos' },
  relatorio: { nome: 'Relatório para aprovar', aba: 'acompanhamentos', onde: 'nos Acompanhamentos, aba Relatórios' },
  comunicacao_externa: { nome: 'Comunicação externa para revisar', aba: 'ocorrencias', onde: 'nas Ocorrências, aba Comunicações externas' },
  palavra: { nome: 'Palavra ensinada à Acolhe+AI', aba: 'sugestoes', onde: 'nas Sugestões de melhoria' },
  rotina_da_casa_de_antes: { nome: 'O que a criança tinha na rotina da casa de antes', aba: 'rotina', onde: 'em A rotina da casa' },
};

/** Um item da aba. Nada do conteúdo restrito: quem pediu, quando, e o mínimo para reconhecer. */
export interface ItemQueEspera {
  tipo: TipoQueEspera;
  id: string;
  /** O que é, numa linha: a atividade, a criança e o período, o órgão, a palavra. */
  sobre: string;
  /** Quem pediu, enviou ou escreveu. */
  quem: string | null;
  em: string;
  casa: string | null;
}
