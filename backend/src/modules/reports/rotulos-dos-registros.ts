/**
 * OS NOMES DOS REGISTROS NOS DOCUMENTOS (fase 368).
 *
 * Com trinta registros de cada tipo no perfil de uma criança, o relatório
 * individual saía com "urgencia", "(concluido)" e "(aniversario)", e o do
 * período da casa com "aprovacao_escolar:" na frente da conquista. O código do
 * banco não é palavra de documento: quem recebe o papel é o juízo, o conselho e
 * a família.
 *
 * Os nomes de outro módulo vêm repetidos aqui, porque um módulo não lê arquivo
 * interno de outro; a suíte `o-perfil-com-muitos-registros` confere que batem
 * com os da Enfermagem e com os do dossiê.
 */
export const TIPOS_DE_MARCO = [
  { cod: 'aprovacao_escolar', label: 'Passou de ano', icone: 'livros' },
  { cod: 'conclusao_ensino_fundamental', label: 'Terminou o Fundamental', icone: 'formatura' },
  { cod: 'conclusao_ensino_medio', label: 'Terminou o Ensino Médio', icone: 'formatura' },
  { cod: 'curso_profissionalizante', label: 'Curso profissionalizante', icone: 'ferramenta' },
  { cod: 'certificado', label: 'Certificado', icone: 'certificado' },
  { cod: 'ingresso_faculdade', label: 'Entrou na faculdade', icone: 'instituicao' },
  { cod: 'primeiro_emprego', label: 'Primeiro emprego', icone: 'maleta' },
  { cod: 'estagio', label: 'Estágio', icone: 'maleta' },
  { cod: 'documento_conquistado', label: 'Documento conquistado', icone: 'identidade' },
  { cod: 'esporte_ou_arte', label: 'Esporte, arte ou cultura', icone: 'bola' },
  { cod: 'reinsercao_familiar', label: 'Reinserção familiar', icone: 'casas' },
  { cod: 'outro', label: 'Outro', icone: 'conquista' },
];

export const ROTULO_DO_MARCO: Record<string, string> =
  Object.fromEntries(TIPOS_DE_MARCO.map((t) => [t.cod, t.label]));

/** Os de `TIPO_ATENDIMENTO` (nursing.service.ts). */
export const ROTULO_DO_ATENDIMENTO_DE_SAUDE: Record<string, string> = {
  consulta: 'Consulta', exame: 'Exame', urgencia: 'Urgência',
  emergencia: 'Emergência', internacao: 'Internação', retorno: 'Retorno',
  terapia: 'Terapia',
};

/**
 * A situação de cada registro, na linha do tempo do relatório. Dose, atividade,
 * atendimento e ocorrência, cada um com a palavra que a tela já usa.
 */
export const ROTULO_DA_SITUACAO: Record<string, string> = {
  /* atendimento de saúde */
  em_andamento: 'em andamento', concluido: 'concluído', retorno_pendente: 'retorno marcado',
  /* ocorrência */
  aberta: 'em acompanhamento', encerrada: 'encerrada',
  /* dose */
  administrado_no_horario: 'dada no horário', administrado_com_atraso: 'dada fora do horário',
  recusado: 'recusada', nao_administrado: 'não dada', indisponivel: 'remédio em falta',
  suspenso_conforme_orientacao: 'suspensa conforme orientação', acolhido_ausente: 'criança fora da casa',
  incidente: 'com intercorrência', sem_confirmacao: 'sem confirmação',
  /* atividade */
  agendada: 'agendada', aguardando_ciencia: 'aguardando ciência', ciente: 'ciente',
  concluida_no_horario: 'concluída no horário', concluida_com_atraso: 'concluída fora do horário',
  reagendada: 'reagendada', cancelada_externamente: 'cancelada', recusada_pelo_acolhido: 'recusada pela criança',
  nao_realizada_saude: 'não realizada por saúde', nao_realizada_ausencia_profissional: 'não realizada por falta de profissional',
  nao_realizada_transporte: 'não realizada por transporte', nao_realizada_decisao_institucional: 'não realizada por decisão da instituição',
  nao_aplicavel: 'não se aplica', aguardando_substituicao: 'aguardando substituição',
};

/**
 * O nome de um código pela lista dada. O que não estiver na lista sai sem o
 * sublinhado e com a primeira letra maiúscula: feio, mas legível, e nunca some.
 */
export function rotuloDoCodigo(cod: string | null | undefined, mapa: Record<string, string>): string {
  if (!cod) return '';
  if (mapa[cod]) return mapa[cod];
  const t = String(cod).replace(/_/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
