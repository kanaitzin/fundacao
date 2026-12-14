/**
 * O NOME DE CADA ESTADO DA DOSE, num lugar só (fase 378).
 *
 * Não importa nada: o servidor e a tela leem a mesma lista. A tela da
 * Sincronização mostrava o conflito de uma dose com o código do banco
 * (`administrado_no_horario`), e quem decide o conflito é a coordenação.
 */
export const ESTADO_DOSE: Record<string, string> = {
  aguardando_confirmacao: 'Aguardando confirmação',
  administrado_no_horario: 'Administrado no horário',
  administrado_com_atraso: 'Dada fora do horário previsto',
  recusado: 'Recusado',
  nao_administrado: 'Não administrado',
  indisponivel: 'Indisponível',
  suspenso_conforme_orientacao: 'Suspenso conforme orientação',
  acolhido_ausente: 'Acolhido ausente',
  incidente: 'Incidente',
};
