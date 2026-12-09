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

/** Os de `TIPOS_DE_ENCONTRO` (people/encontros-e-visitas.regra.ts). */
export const ROTULO_DO_ENCONTRO: Record<string, string> = {
  encontro_familiar: 'Encontro familiar',
  visita_familiar: 'Visita familiar',
  visita_institucional: 'Visita institucional',
};

/** O mesmo `rotuloDoLocal` dos encontros, repetido pela fronteira entre os módulos. */
export function rotuloDoLocalDoEncontro(tipo: string, local: string): string {
  if (tipo === 'visita_institucional') return local === 'na_casa' ? 'O órgão veio à casa' : 'A criança foi ao órgão';
  if (tipo === 'visita_familiar') return local === 'na_casa' ? 'A família veio à casa' : 'A criança foi à família';
  return local === 'na_casa' ? 'Na casa' : 'Fora da casa';
}

/** Os de `QUEM_LE_ATENDIMENTO` (people/atendimento-tecnico.regra.ts). */
export const QUEM_LE_O_ATENDIMENTO_TECNICO = ['equipe_tecnica', 'coordenador', 'gestor_geral'];

/**
 * AS PARTES DO INDIVIDUAL COMPLETO que quem gera escolhe (fase 368, item 58(c), escolhido
 * pelo dono em 09/12). A identificação vem sempre, e os campos que a equipe escreve à mão
 * também; o resto entra se estiver marcado. Sem escolha, entra tudo, como sempre foi.
 */
export const PARTES_DO_INDIVIDUAL = [
  'Entrada na unidade',
  'Escola, cursos e apoios',
  'Condições de saúde em acompanhamento',
  'Saúde e medicação',
  'Internações hospitalares',
  'Restrições alimentares',
  'Atividades e rotina',
  'Ocorrências',
  'Atendimentos da equipe técnica',
  'Encontros e visitas',
  'Convivência familiar',
  'Marcos e conquistas do período',
  'Acompanhamento técnico do período',
  'Linha do tempo do período',
];

/**
 * A HISTÓRIA DA CRIANÇA EM ORDEM DE DATA (fase 369, pedido do dono em 09/12).
 *
 * "Quero um relatório com ordem de data de toda a vivência da criança [...] só uma linha não
 * dá conta." O Individual completo separa por assunto, e a linha do tempo dele tem uma linha
 * por registro e para em 120. Este relatório traz cada registro inteiro, com quem registrou,
 * do mais antigo ao mais recente, e quem gera tira antes os tipos e os registros que não quer.
 *
 * Os tipos são os que quem gera marca e desmarca; a tela, o servidor e o protótipo leem esta
 * lista. Gera e lê este relatório quem lê o atendimento técnico (a equipe técnica, a
 * coordenação e a gestão): ele traz o que foi trabalhado em cada atendimento.
 */
export const TIPOS_DA_HISTORIA = [
  { cod: 'casa', label: 'Chegada e passagens pelas casas' },
  { cod: 'saude', label: 'Saúde: consultas, atendimentos e condições' },
  { cod: 'remedios', label: 'Remédios iniciados e suspensos' },
  { cod: 'internacao', label: 'Internações hospitalares, com o diário' },
  { cod: 'ocorrencias', label: 'Ocorrências' },
  { cod: 'atendimentos', label: 'Atendimentos da equipe técnica' },
  { cod: 'acompanhamentos', label: 'Acompanhamentos técnicos aprovados' },
  { cod: 'familia', label: 'Família: encontros, visitas e convivência' },
  { cod: 'escola', label: 'Escola e cursos' },
  { cod: 'conquistas', label: 'Conquistas e vivências' },
  { cod: 'documentos', label: 'Documentos e ofícios' },
] as const;

export const ROTULO_DO_TIPO_DA_HISTORIA: Record<string, string> =
  Object.fromEntries(TIPOS_DA_HISTORIA.map((t) => [t.cod, t.label]));

/** Quem gera e lê a história (os mesmos que leem o atendimento técnico). */
export const QUEM_GERA_A_HISTORIA = QUEM_LE_O_ATENDIMENTO_TECNICO;

/** Quantos registros quem gera pode tirar um a um (o teto só segura o absurdo). */
export const MAXIMO_DE_RETIRADOS = 20000;

/** Os de `TIPOS_DE_VINCULO` (nursing/educacao.service.ts). */
export const ROTULO_DO_VINCULO_EDUCACIONAL: Record<string, string> = {
  educacao_infantil: 'Educação infantil', ensino_fundamental: 'Ensino fundamental',
  ensino_medio: 'Ensino médio', eja: 'EJA', ensino_tecnico: 'Ensino técnico',
  ensino_superior: 'Ensino superior', educacao_integral: 'Educação integral', scfv: 'SCFV',
  aprendizagem: 'Aprendizagem profissional', estagio: 'Estágio', curso: 'Curso', outro: 'Outro',
};

/** Os de `ORGAOS_LISTA` (incidents/incidents.service.ts). */
export const ROTULO_DO_ORGAO: Record<string, string> = {
  judiciario: 'Judiciário (Vara da Infância)', conselho_tutelar: 'Conselho Tutelar',
  ministerio_publico: 'Ministério Público', saude: 'Rede de saúde', escola: 'Escola',
  rede: 'Outro serviço da rede', outro: 'Outro',
};

/** As categorias do dossiê (`doc_category`). */
export const ROTULO_DA_CATEGORIA_DO_DOCUMENTO: Record<string, string> = {
  saude: 'saúde', escolar: 'escolar', pessoal: 'pessoal',
  judicial_socioassistencial: 'judicial e socioassistencial', convivencia: 'convivência',
};
