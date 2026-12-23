/*
 * OS TIPOS DO SERVIDOR DE MENTIRA DE UMA CASA (fase 384): moravam dentro da fábrica do
 * `mock-casa.ts` e vieram para cá, só mudando de lugar, para as rotas de cada assunto lerem.
 * O `NotaMock` fica na fábrica, porque nasce do `typeof` de um valor dela.
 */

export interface Kid {
  id: string; nome: string; civil: string; idade: number; nascimento: string;
  alerta?: { tipo: string; descricao: string; gravidade: string };
  restricao?: { restriction: string; substitution: string; guidance: string };
  /** O que a equipe registrou nesta sessão (fase 166). */
  condicoesExtras?: any[];
  restricoesExtras?: any[];
  cuidado?: string; serie: string; turno: string;
  semCpf?: boolean; provisorio?: string;
  /** O CPF, só os números (fase 318): é por ele que o cadastro confere se a criança já tem perfil. */
  cpfNumero?: string;
  judicial?: Record<string, string>;
  /* Os campos que vieram da lista que a equipe técnica mantinha à mão. */
  rg?: string; cns?: string; filiacao?: string;
  foto?: string; fotoEm?: string; fotoTipo?: string;
  /* Pedidos no cadastro desde a fase 40, lidos por nada até a 116. */
  genero?: string; raca?: string; naturalidade?: string; nis?: string; registroCivil?: string;
  /* Quantos episódios de acolhimento — mais de um é reacolhimento (fase 116). */
  episodios?: { number: number; started_at: string; ended_at: string | null;
                end_reason: string | null; status: string }[];
}
export interface RelatoMock {
  id: string; entity: string; entityId: string; autor: string; autorId: string;
  testemunho: string; codigoTestemunho: string; relato: string;
  restrito: boolean; quando: string;
  /* SOBRE QUEM (fase 128). Era `null` em todos, e por isso o bloco novo do
     perfil nasceria vazio no único arquivo que o Marcelo abre — o §6.19 pela
     quinta vez. Os três relatos da ocorrência `o1` são sobre o Kauã (`p10`),
     que é de quem a ocorrência fala. */
  personId: string | null;
}
// ---------------------------------------------------------------- estado vivo

export interface Ev {
  id: string; source: string; at: string; kind: string; title: string;
  personId: string | null; personName: string | null; state: string;
  severity: 'normal' | 'atencao' | 'critico'; responsible?: string | null; note?: string | null;
  actions?: { command: string; label: string }[];
}
export interface Chamada {
  id: string; tipo: string; titulo: string; status: string; horario: string;
  /** `mesa` guarda de qual conferência de mesa a linha nasceu, se nasceu. */
  resultados: Record<string, { opcao: string; nota?: string; mesa?: string; por?: string; em?: string }>;
  /** Os adendos da chamada confirmada (fase 320). */
  adendos?: { id: string; personId: string; opcao: string; nota: string; por: string; em: string }[];
  /** As conferências de mesa desta chamada — o ato, com nome e horário. */
  mesas?: { id: string; opcao: string; quantos: number; por: string; quando: string }[];
  /* Quem abriu e quem fechou (fase 113). O café já vem confirmado por alguém:
     o nome do fecho é um bloco que só existe com dado, e sem uma chamada
     confirmada semeada ele nunca apareceria no protótipo (§6.19). */
  abertaPor?: string; abertaEm?: string;
  confirmadaPor?: string; confirmadaEm?: string;
}
/**
 * AS CHAMADAS DA CASA (fase 211): o dia montado, com nome, horário, pessoas e
 * cor. Os nomes casam com as chamadas semeadas acima, para o protótipo mostrar
 * o café feito, o almoço e a janta abertos, o lanche e a ceia por abrir.
 */
export interface ModeloDeChamada {
  id: string; tipo: string; titulo: string; hora: string; pessoas: number | null; cor: string;
  por: string; desde: string; encerrado?: boolean; substitui?: string;
}
/**
 * A PRESENÇA DE DIAS ANTERIORES.
 *
 * As chamadas do mock são só as de HOJE — é o que a tela da chamada precisa. O
 * bloco "Presença" do perfil (fase 110) olha duas semanas, e sem história ele
 * nasceria mostrando o dia de hoje e mais nada: bloco que só existe com dado
 * precisa de dado no servidor de mentira (§6.19).
 *
 * O que está semeado conta o caso que fez a tela existir: uma recusa com o
 * FATO escrito ao lado, e um registro CORRIGIDO — o histórico da chamada era
 * guardado por gatilho desde a fase 67 e nunca tinha sido lido por nada.
 */
export interface PresencaAnterior {
  id: string; personId: string; tipo: string; titulo: string; quando: string;
  opcao: string; nota: string | null; por: string;
  correcoes?: { antes: string; justificativaAntes: string | null;
                eraDe: string; corrigidoPor: string; em: string }[];
}
/**
 * O PRONTUÁRIO DE EDUCAÇÃO no servidor de mentira (fase 111).
 *
 * As duas tabelas existiam no banco desde a migração 0530 e o relatório as
 * lia; nenhuma rota as escrevia. Aqui elas nascem COM conteúdo porque o bloco
 * some quando vazio — e bloco que some precisa de dado, senão a entrega nasce
 * invisível no único arquivo que o Marcelo abre (§6.19).
 */
export interface ApoioEdu {
  personId: string; salaDeRecursos: boolean; motivoDaSala: string | null;
  professorDaSala: string | null; servico: string | null; servicoOutro: string | null;
  servicoLocal: string | null; servicoProfissional: string | null;
  aprendiz: boolean; modo: string | null; curso: string | null;
  cursoInicio: string | null; cursoFim: string | null; turno: string | null;
  unidade: string | null; empresa: string | null; enderecoDaEmpresa: string | null;
  atualizadoEm: string; atualizadoPor: string | null;
}
/**
 * OS VÍNCULOS EDUCACIONAIS no servidor de mentira (fase 282).
 *
 * Três crianças mostram os três jeitos de a linha ser: a Alice com a educação
 * infantil encerrada e, agora, a escola de manhã e o SCFV à tarde; o Kauã com o
 * fundamental encerrado, o ensino médio de manhã e a aprendizagem à tarde, no
 * último mês, com uma correção no histórico e as notas; o Enzo com uma escola só.
 */
export interface VinculoMock {
  id: string; tipo: string; tipoRotulo: string; tipoOutro: string | null; instituicao: string;
  curso: string | null; serie: string | null; turma: string | null; turno: string | null;
  turnoRotulo: string | null; dias: number[]; unidade: string | null; empresa: string | null;
  endereco: string | null; inicio: string; fimPrevisto: string | null; encerradoEm: string | null;
  motivoDoEncerramento: string | null; vigente: boolean; criadoPor: string | null; criadoEm: string;
  mudadoPor: string | null; mudadoEm: string;
  historico: { id: string; tipo: string; antes: Record<string, unknown>; motivo: string; em: string; por: string | null }[];
  notas: { id: string; periodo: string; disciplina: string; nota: string; observacao: string | null;
           corrigeUmaAnterior: boolean; substituida: boolean; em: string; por: string | null }[];
}
/**
 * A FREQUÊNCIA no servidor de mentira (fase 283). A semana passada do Kauã e da Alice
 * já marcada, com um dia em que ele não foi (com o motivo) e um feriado; o resto
 * fica ainda não verificado, que é o que a tela diz quando ninguém marcou.
 */
export interface MarcaDeFrequenciaMock {
  id: string; dia: string; situacao: string; rotulo: string; motivo: string | null;
  comprovante: { nome: string; tipo: string } | null; corrigida: boolean; corrigeUmaAnterior: boolean;
  motivoDaCorrecao: string | null; em: string; por: string | null;
}
export interface Passagem {
  id: string; quem: string; cargo: string; userId: string;
  contribuicoes: string | null; pendencias: string | null; orientacoes: string | null;
  /** O que a pessoa escreveu sobre as doses do turno (0940). */
  medicacao: string | null;
  assinadaEm: string; horarioReal: string; complementoTardio: boolean; offline: boolean;
  complementos: { id: string; quem: string; texto: string; quando: string; escritoEm: string; offline: boolean }[];
}
export interface Plantao {
  id: string; turno: string; status: string; abertoEm: string; fechadoEm: string | null;
  /** Só nos plantões de dias anteriores; sem ele, o plantão é de hoje. */
  data?: string;
  passagens: Passagem[];
  recebimentos: { id: string; quem: string; userId: string; recebidoEm: string;
                  leuOrientacoes: boolean; assumiuPendencias: boolean; nota: string | null }[];
  esperados: { quem: string; cargo: string; userId: string }[];
}
export interface Compromisso {
  id: string; tipo: string; titulo: string; local: string | null;
  personId: string | null; hora: string; duracaoMin: number | null;
  recorrencia: string; diasSemana: number[]; inicio: string; fim: string | null;
  motivoSemPrazo: string | null; responsavelModo: string; responsavelNome: string | null;
  marcadoPor: string;
  horaSaida?: string | null;
  endereco?: string | null;
}
/* AS SAÍDAS PELO PORTÃO (fase 207): uma criança fora agora, e um pouco de história. */
export interface SaidaMock {
  id: string; personId: string; sozinho: boolean; comQuem: string | null; destino: string | null;
  voltaPrevista: string | null; saiuEm: string; quemSaida: string; voltouEm: string | null;
  quemVolta: string | null; notaSaida: string | null; notaVolta: string | null;
}
export interface DoseMock {
  id: string; personId: string; horario: string; medicamento: string; dose: string;
  via: string; tipo: string; condicaoUso: string | null;
  estado: string; rotulo: string; pendente: boolean;
  confirmadaPor: string | null; administradaEm: string | null; observacao: string | null;
  /* As duas colunas da 1390: por que foi preciso, e o que aconteceu depois. */
  motivoQuandoNecessario?: string | null;
  desfechoQuandoNecessario?: string | null;
}
/**
 * Os ESQUEMAS de medicamento da casa (§11.1), semeados com os três estados:
 * um na grade, um já suspenso. Sem os três, a tela abre mostrando um só e não
 * explica a diferença — que é a coisa inteira que ela existe para mostrar.
 */
export interface EsquemaMock {
  id: string; medicamento: string; dose: string; via: string; tipo: string;
  status: string; rotulo: string;
  acolhido: { id: string; nome: string };
  condicaoUso: string | null; prescritor: string | null;
  /** A data do papel do médico (fase 140) — não é o início na casa. */
  prescritaEm?: string | null;
  inicio: string; fim: string | null; horarios: string[];
  assinadaPor: string | null; assinadaEm: string | null; motivoDaSuspensao: string | null;
  /** Quando foi suspenso (fase 310): o cartão do que mudou lê daqui, como o servidor lê `suspended_at`. */
  suspensaEm?: string | null;
  /** A exceção do 0930: o padrão é o educador de plantão poder dar. */
  soEnfermagem: boolean; motivoSoEnfermagem: string | null;
}
/** Quem está nominalmente autorizado a administrar (§11.3). */
export interface AutorizacaoMock {
  id: string; userId: string; quem: string; de: string; ate: string | null;
  nota: string | null; autorizadoPor: string | null;
}
/**
 * A ESCALA DE PLANTÃO (§5.12, migração 0950).
 *
 * A demonstração começa com a semana montada e com DOIS BURACOS de propósito —
 * a noite de um dia e o dia de outro sem ninguém. Um protótipo com a escala
 * completa esconderia justamente a coisa que o Marcelo pediu para ver: o turno
 * sem gente, antes de virar noite sem educador.
 */
/** O rascunho do mês (fase 165), fora da escala publicada, como no servidor. */
export interface RascunhoMock {
  id: string; mes: string; criadoPor: string; criadoEm: string;
  status: 'aberto' | 'publicado' | 'descartado'; motivo?: string;
  itens: { id: string; userId: string; quem: string; cargo: string; data: string; turno: string;
           inicio: string | null; fim: string | null; nota: string | null; incluidoAMao: boolean;
           conflito: string | null; conflitoCasa: string | null; retirado: boolean }[];
}
export interface EscalaMock {
  id: string; userId: string; quem: string; cargo: string;
  data: string; turno: 'diurno' | 'noturno';
  inicio: string | null; fim: string | null; nota: string | null;
  revogadaEm: string | null; motivoRevogacao: string | null; revogadaPor: string | null;
  /* De quem é o lugar, quando a pessoa entrou por substituição (fase 123). */
  substituiu?: string | null;
}
/**
 * AS LINHAS DA ATA, com autor (0970).
 *
 * A demonstração começa com quatro linhas de três pessoas — e uma RESTRITA, que
 * é a que mostra a regra: quem entra como educador vê a contagem, e não o
 * texto. Sem a linha restrita semeada, a demonstração ensinaria que a restrição
 * não existe.
 */
export interface LinhaAtaMock {
  id: string; ataId: string; autorId: string; quem: string; cargo: string;
  texto: string; restrita: boolean; quando: string; escritaEm: string;
  /** As fotos e documentos da linha (fase 233), com o conteúdo, para abrir. */
  anexos?: { id: string; nome: string; tipo: string; tamanho: number; conteudo: string }[];
}
/**
 * OS PEDIDOS DE LEITURA (1540) — *"a pessoa pode solicitar ler alguma coisa, e
 * cabe à equipe deixar ou não"* (22/09).
 *
 * Nasce com UM pedido esperando resposta, e é §6.19: sem ele, quem aplica o
 * roteiro abriria a tela da coordenação e não veria a fila — a decisão chegaria à
 * casa sem que o gesto de decidir aparecesse na demonstração.
 */
export interface PedidoLeituraMock {
  id: string; ataId: string; quem: string; quemId: string; cargo: string;
  motivo: string; em: string;
  liberado: boolean | null; decidiuQuem: string | null; decidiuEm: string | null;
  motivoDaDecisao: string | null;
  retiradoEm: string | null; retiradoPor: string | null; motivoDaRetirada: string | null;
}
/** A liberação VIVA desta pessoa para esta ATA. */
/*
 * QUEM ESCREVE NA ATA DE OUTRO TURNO (fase 281, decisão de 06/11): a mesma regra de
 * `app_pode_escrever_na_ata` (shifts/1673). Escrevem sem pedir a técnica, a
 * coordenação, a Enfermagem, o líder do próprio turno e quem está na escala dele;
 * sem escala lançada no turno, ninguém é travado; os outros pedem, e o líder do
 * turno ou a coordenação autoriza ou recusa.
 */
export interface PedidoDeEscrita {
  id: string; ataId: string; quemId: string; quem: string; motivo: string; em: string;
  autorizado: boolean | null; decidiu: string | null; decididoEm: string | null; motivoDaDecisao: string | null;
}
/**
 * Estoque da casa. Não é farmácia: é o que existe no armário, para a
 * Enfermagem ver o que vai faltar antes de faltar. Quantidade baixa é
 * ESTADO OPERACIONAL do armário — não diz nada sobre nenhuma criança.
 *
 * Estoque no formato do servidor (`GET /medications/stock`): sem "mínimo".
 *
 * O protótipo tinha um campo `minimo` e pintava "Abaixo do mínimo" sozinho.
 * O sistema de verdade recusa isso de propósito (§11.6): estoque baixo é
 * SINALIZADO À MÃO, com autor, porque só a equipe sabe o que é pouco em cada
 * caso — dois frascos de um xarope eventual sobram, e dois de um contínuo
 * acabam na quinta. O protótipo estava mostrando um julgamento automático que
 * o aplicativo nunca faria.
 */
export interface ItemEstoque {
  id: string; medicamento: string; quantidade: number; unidade: string;
  personId: string | null; validade: string | null; estoqueBaixo: boolean;
  atualizadoEm: string;
}
/**
 * O MOVIMENTO DO ARMÁRIO — o que o protótipo prometia e não guardava.
 *
 * A resposta do POST já dizia "a diferença ficou no histórico, com o motivo e
 * o seu nome", e não havia histórico nenhum: nem aqui, nem numa tela do
 * sistema (§9, item 2). Agora as duas coisas existem, e o servidor de mentira
 * guarda o que o servidor guarda (§6.14).
 *
 * As linhas semeadas contam a história que a fase 85 tornou possível: entrada,
 * dose administrada e conferência do armário. Sem elas o botão novo abriria
 * uma lista vazia, e a entrega nasceria invisível (§6.19).
 */
export interface MovimentoEstoque {
  id: string; tipo: string; quantidade: number; motivo: string | null;
  quando: string; por: string | null;
  lote?: string | null; validadeDoLote?: string | null; origem?: string | null;
}
/**
 * Triagem de enfermagem: evoluções escritas pelo educador que acompanhou o
 * atendimento. A Enfermagem tria, complementa e assina — e a coordenação
 * cobra a pendência, mas nunca assina no lugar dela.
 */
export interface Triagem {
  id: string; personId: string; tipo: string; enviadaPor: string; enviadaEm: string;
  resumo: string; receita?: string | null; orientacoes?: string | null;
  assinada: boolean; assinadaPor: string | null; complemento: string | null;
  /** Devolvida pedindo o que falta — o pedido fica escrito para quem acompanhou. */
  pedidoComplemento?: string | null;
  /** Quem LEVOU a criança, quando não foi quem escreveu (1400). */
  quemLevou?: string | null;
  /** Como ela estava ao chegar e ao sair (fase 140). */
  comportamentoAoChegar?: string | null;
  comportamentoAoSair?: string | null;
  /** O sigilo por registro (fase 287): a consulta que nasceu junto, e quem registrou. */
  sigiloso?: boolean; atId?: string; autorId?: string;
  /** O tipo sem a especialidade, para a linha do sigiloso de quem não lê (fase 297). */
  tipoSemDetalhe?: string;
}
export interface AnexoMock {
  id: string; ocorrenciaId: string; tipo: string; nome: string;
  /* Uma das duas, nunca nenhuma: ou o papel está aqui (`arquivo`), ou ele está
     no Drive (`referencia`). É o CHECK `anexo_tem_onde_estar` da migração 1220
     escrito no servidor de mentira. */
  referencia: string | null; restrito: boolean; autor: string;
  arquivo: string | null; nomeDoArquivo: string | null; mime: string | null;
}
export interface ComunicacaoMock {
  id: string; orgao: string; destinatarioFuncional: string; canal: string;
  status: 'rascunho' | 'em_revisao' | 'aprovado' | 'entregue_manualmente';
  resumo: string; quando: string | null; aprovadaEm: string | null;
  entregueEm: string | null; ocorrenciaId: string | null;
  responsavel: string; autorId: string;
  /* `person_id` existe na tabela desde a migração 0320 e nenhuma consulta o
     lia (fase 118). O mock tinha o mesmo buraco: sem este campo, o bloco de
     ofícios do perfil nasceria vazio no protótipo. */
  personId?: string | null;
}
/**
 * Ocorrência no vocabulário do servidor: um `status` só, com os mesmos valores
 * do CHECK do banco. O protótipo tinha DOIS campos paralelos
 * (`etapaOperacional` + `situacao`) que juntos diziam menos e podiam
 * contradizer um ao outro — "operacional aberta" com "aguardando revisão".
 */
export type StatusOcorrencia = 'aberta' | 'em_acompanhamento' | 'encerrada_operacional'
  | 'aguardando_revisao_tecnica' | 'fechada' | 'reaberta';
export interface Ocorrencia {
  id: string; categoria: string; personId: string | null; fato: string; medidas: string;
  falaEspontanea: string | null; sinaisObservados?: string | null;
  protegidoPor?: string | null; protegidoPorCargo?: string | null;
  protegidoEm?: string | null;
  abertaPor: string; abertaEm: string;
  /** A hora do FATO (fase 310), que pode ser antes do registro; sem ela, a de abertura. */
  quando?: string;
  /** Quem da equipe estava, quem foi avisado e o que ficou pendente (fase 310). */
  presentes?: string | null; contatos?: string | null; pendencias?: string | null;
  status: StatusOcorrencia;
  avisados: string[];
  sinteses: { id: string; texto: string; autor: string; quando: string }[];
}
/**
 * ATAs. A da casa fecha depois das passagens; a Geral Noturna fecha depois
 * das oito ATAs de casa. Fechar COM PENDÊNCIA é uma saída de verdade — a
 * alternativa seria o sistema presumir uma assinatura que ninguém deu.
 */
/**
 * A ATA da casa VIVE DENTRO DO PLANTÃO, como no servidor: uma por turno, com
 * as assinaturas daquele turno. O protótipo tinha uma ATA solta, sem turno, e
 * por isso não sabia dizer de qual plantão eram as passagens que mostrava.
 */
export interface AtaMock {
  id: string; plantaoId: string; status: 'aberta' | 'fechada' | 'reaberta'; versao: number;
  pendencias: string | null; fechadaEm: string | null;
  /** Quem fechou (fase 310): o cartão do que mudou diz o nome, como o servidor. */
  fechadaPor?: string | null;
  /** O corpo do livro, por seção. Vazio até alguém escrever. */
  conteudo: Record<string, string>;
  /*
   * Adendos: o antes e o depois de cada correção (§12.7).
   *
   * O estado vai EMBRULHADO, como o servidor guarda — `{status, versao,
   * conteudo}` na reabertura e `{conteudo}` na correção. A primeira versão
   * daqui guardava o texto cru, e a tela, que lê `antes.conteudo`, mostrava
   * "nenhuma seção alterada" em toda correção do protótipo.
   */
  adendos: { id: string; tipo: string; motivo: string; autor: string; quando: string;
             antes: Record<string, unknown> | null;
             depois: Record<string, unknown> | null }[];
}
/**
 * O ARQUIVO DAS ATAS — dias anteriores desta casa.
 *
 * No servidor o arquivo é uma consulta; aqui é uma semeadura, porque o
 * protótipo não tem um livro com meses dentro. O que ele PRECISA demonstrar é
 * o recorte e o alcance: que dá para pedir a semana e o mês, que a ATA
 * fechada com pendência se anuncia na capa, e que da ATA Geral Noturna sai a
 * LINHA desta casa — nunca a folha das oito.
 */
export interface AtaArquivada {
  data: string;
  diurno: any; noturno: any; geral: any;
}
export interface HistoriaDoTurno {
  abre: string;
  conteudo: Record<string, string>;
  notas: { hora: string; texto: string; quem: string; userId: string; restrita?: boolean }[];
  passagens: { quem: string; userId: string; cargo: string; hora: string }[];
  episodios: { hora: string; acolhidoId: string; acolhido: string; classificacao: string; relato: string; quem: string }[];
}
export interface Credencial {
  id: string; personId: string; tipoCodigo: string; qual: string | null;
  login: string | null; dica: string; senha: string;
  responsavel: string | null; observacao: string | null; atualizadoEm: string;
}
export interface CombinadoMock {
  id: string; reuniaoId: string | null; texto: string;
  responsavel: string | null; prazo: string | null; situacao: string;
  motivoDaSituacao: string | null; mudadoPor: string | null; mudadoEm: string | null;
  por: string; criadoEm: string;
  historico: { de: string; para: string; motivo: string; quem: string; quando: string }[];
}
export interface ReuniaoMock {
  id: string; data: string; tipo: string; titulo: string;
  participantes: string | null; pauta: string | null; notas: string | null;
  por: string; registradaEm: string;
}
export interface BeneficioMock {
  id: string; personId: string; tipo: string; numero: string | null;
  banco: string | null; agencia: string | null; agenciaNome: string | null;
  conta: string | null; operacao: string | null; situacao: string;
  pendenciaBancaria: boolean; pendenciaNota: string | null; observacoes: string | null;
  temAcessoGov: boolean; responsavelPeloAcesso: string | null; ondeEstaGuardado: string | null;
  atualizadoEm: string; atualizadoPor: string | null;
}
/**
 * TRANSFERÊNCIAS (§15.6). Duas caixas: o que chegou de outras unidades e o
 * que esta casa pediu. A decisão é sempre do DESTINO, recusar exige motivo, e
 * o motivo aparece nas duas casas. O sistema não decide nada disso.
 */
export interface Transferencia {
  id: string; caixa: 'recebida' | 'enviada'; nomeCivil: string; nome: string; idade: number;
  outraCasa: string; motivo: string; pedidaPor: string; pedidaEm: string;
  situacao: 'solicitada' | 'aceita' | 'devolvida' | 'cancelada';
  justificativa: string | null; decididaPor: string | null; decididaEm: string | null;
  mensagens: { id: string; casa: string; autor: string; texto: string; em: string }[];
}
export interface Acompanhamento {
  id: string; personId: string; tipo: 'semanal' | 'mensal'; periodo: string;
  situacao: 'pendente' | 'rascunho' | 'em_aprovacao' | 'aprovado';
  versao: number; redator: string | null; aprovador: string | null;
  eixos: Record<string, string>;
  devolucao: string | null;
  historico: { id: string; quem: string; acao: string; em: string; nota: string | null }[];
  /* As versões devolvidas, como estavam (fase 181). */
  devolucoes?: { id: string; quem: string; em: string; motivo: string;
                 eixos: Record<string, string | null> }[];
}
/**
 * O QUE PODE VIRAR FONTE DE UM ACOMPANHAMENTO (§14.4, fase 134).
 *
 * No servidor isto é uma consulta a três tabelas dentro do período do
 * acompanhamento; aqui é dado de demonstração, porque o servidor de mentira não
 * tem as três tabelas. O que TEM de ser igual — e é o que a regra 14 cobra — é a
 * FORMA da resposta e as recusas: uma lista só, com tipo, origem, autor, data e
 * classificação, e **sem o conteúdo da ocorrência restrita**.
 *
 * A ocorrência restrita está aqui de propósito: é o caso que a decisão de 20/09
 * desenha, e sem ela a demonstração mostraria só a metade fácil.
 */
export interface FonteMock {
  entidade: string; id: string; tipo: string; origem: string;
  titulo: string; quando: string; autor: string | null;
  classificacao: 'operacional' | 'restrito'; resumo: string | null;
}
/**
 * O relatório do protótipo, no MESMO formato que o servidor devolve.
 *
 * Esta interface já divergiu: `periodo` era frase aqui e objeto lá, e o
 * `entregas` que a tela percorre não existia na resposta de verdade. O
 * protótipo mostrava a aba inteira funcionando e ela quebrava contra o
 * servidor. O mock é o servidor de mentira — quando ele responde outra coisa,
 * a demonstração passa a ensaiar um sistema que não existe.
 */
export interface Relatorio {
  id: string; tipo: string; tipoCod: string; personId: string | null;
  periodo: { de: string; ate: string }; unidade: string | null;
  situacao: 'rascunho' | 'em_aprovacao' | 'aprovado';
  finalidade: string; autor: string; em: string;
  /** As partes escolhidas do Individual completo (fase 368); na história, os tipos (369). */
  partes?: string[] | null;
  /** Os registros tirados um a um da história (fase 369). */
  retirados?: string[] | null;
  entregas: { id: string; destino: string; meio: string; em: string; protocolo: string | null;
              por: string }[];
}
/**
 * A HISTÓRIA DA CRIANÇA EM ORDEM DE DATA no protótipo (fase 369), lida das mesmas listas que
 * as telas escrevem. A regra de quem gera e dos tipos é a do servidor (`rotulos-dos-registros`).
 */
export interface RegistroDaHistoriaMock {
  chave: string; tipo: string; dia: string; hora: string | null; titulo: string; texto: string; por: string | null;
}
/**
 * ARQUIVO DOCUMENTAL (Drive institucional).
 *
 * Não é backup do sistema: banco e arquivos têm backup técnico próprio. Aqui
 * vai a CÓPIA do que a instituição fechou. Nunca sobrescreve — correção vira
 * V2_ADENDO ao lado da V1 — e o nome do arquivo não carrega nome, CPF nem
 * diagnóstico.
 */
export interface Arquivado {
  id: string; categoria: string; caminho: string; arquivo: string;
  estado: 'verificado' | 'salvo' | 'enviando' | 'aguardando' | 'falhou';
  restrito: boolean; tentativas: number; erro: string | null; fechadoEm: string;
}
/**
 * O ACERVO HISTÓRICO (§15.2) — quem saiu.
 *
 * No protótipo a saída MOVE o acolhido para cá e o retorno o traz de volta, do
 * mesmo jeito que no servidor: nada é apagado, e o perfil é o mesmo. Dois
 * nomes já nascem no acervo para que a tela tenha o que mostrar antes de
 * alguém registrar a primeira saída na demonstração.
 */
export interface NoAcervo { kid: Kid; saiuEm: string; motivo: string; episodios: number }
/** A ATA de um plantão — criada junto com ele, como no servidor. */
/**
 * EPISÓDIOS (§12.5). O relato é imutável — no banco há gatilho que recusa
 * UPDATE e DELETE, e aqui não existe caminho que reescreva `relato`. A ciência
 * é ato pessoal e única por pessoa: o servidor devolve 400 na segunda.
 */
export interface EpisodioMock {
  id: string; ataId: string; acolhidoId: string; classificacao: string;
  relato: string; quando: string; registradoPor: string;
  ciencias: { id: string; quem: string; userId: string;
              comentario: string | null; quando: string }[];
}
/**
 * A ROTINA VERSIONADA (§8.1).
 *
 * Duas versões semeadas de propósito: uma encerrada e a que vale. Com uma só, o
 * histórico abre vazio e a coisa inteira que a tela precisa mostrar — que a
 * versão antiga CONTINUA e é ela que explica o registro daquela época — fica
 * invisível justamente na conversa em que ela importa.
 */
export interface VersaoRotina {
  id: string; numero: number; vigenteDesde: string; vigenteAte: string | null; nota: string | null;
}
/** O que era só da criança na rotina da casa de antes, para esta casa decidir (fase 402). */
export interface RotinaDeAntesMock {
  id: string; personId: string; tipo: string; titulo: string; inicio: string; fim: string | null;
  diasSemana: number[]; instrucoes: string | null; deOnde: string; chegouEm: string; trouxe: string;
  decisao: 'entrou' | 'dispensado' | null; decididoPor: string | null; decididoEm: string | null;
}
export interface ItemRotinaMock {
  id: string; versaoId: string; tipo: string; titulo: string;
  inicio: string; fim: string | null; diasSemana: number[];
  coletiva: boolean; acolhidoId: string | null; instrucoes: string | null;
}
/**
 * O DOSSIÊ e as VIVÊNCIAS no protótipo.
 *
 * Os arquivos ficam em memória, como data-URL — é o que o navegador consegue
 * fazer sozinho, e some ao fechar, como todo o resto da demonstração. O que
 * importa é o CAMINHO ser o mesmo do servidor: anexar não confere, o aceite
 * tem nome, e o judicial some para quem não o alcança.
 */
export interface DocumentoMock {
  id: string; personId: string; chave: string | null; categoria: string; titulo: string;
  emitidoEm: string | null; validoAte: string | null; origem: string | null;
  anexadoEm: string; anexadoPor: string;
  aceitoEm: string | null; aceitoPor: string | null; notaDoAceite: string | null;
  versao: number; conteudo: string;
  arquivo: { nome: string; tipo: string; tamanho: number; sha256: string };
  /** O registro de saúde a que o laudo ou a receita responde (fase 217). */
  condicaoId?: string | null; restricaoId?: string | null;
  /** O texto conferido do papel, todas as versões; a última vale (fase 234). */
  textos?: { texto: string; versao: number; origem: string; por: string; em: string }[];
}
export interface FotoMock {
  id: string; nome: string; tipo: string; conteudo: string; autorizacaoRegistrada: boolean;
  /* A miniatura feita no aparelho (fase 209). Sem ela, a inteira serve de miniatura. */
  miniatura?: string;
}
/* QUEM APARECE NA FOTO (fase 209): a pessoa marca; a marca retirada fica, com o motivo. */
export interface MarcaMock {
  id: string; fotoId: string; personId: string; autorizada: boolean; por: string; em: string;
  retirada?: { por: string; em: string; motivo: string };
}
export interface VivenciaMock {
  id: string; personId: string; tipo: string; quando: string; descricao: string;
  /* QUANTAS FOREM (fase 124). `temFoto`, `autorizacaoRegistrada` e `arquivo`
     saem DAQUI na resposta, como no servidor: um contador guardado ao lado da
     lista é a segunda versão da verdade esperando divergir. */
  fotos: FotoMock[];
  registradoPor: string; registradoEm: string;
}
/**
 * As correções de cadastro (§6.2). Nada é apagado: a linha guarda o que estava,
 * o que passou a estar, quem corrigiu e por quê.
 */
export interface CorrecaoMock {
  id: string; personId: string; campo: string;
  antes: string | null; depois: string | null;
  motivo: string; por: string; quando: string;
}
/**
 * Os campos descritivos do perfil (§6.4) e o que já mudou neles.
 *
 * `DETALHE` guarda o que está VALENDO agora, por acolhido — a demonstração
 * precisa mostrar o texto novo depois de salvar, e não voltar ao de fábrica.
 * `ALTERACOES` guarda o que estava antes, que é o ponto da migração 0850.
 */
export interface AlteracaoMock {
  id: string; personId: string; campo: string;
  antes: string | null; depois: string | null; por: string; quando: string;
}
/** Os atendimentos da equipe técnica nesta demonstração (fase 218). */
export interface AtendimentoMock {
  id: string; personId: string; area: string; areaOutra: string | null; dia: string; hora: string | null;
  relato: string; registradoEm: string; por: string;
  /* Onde foi, o local e quem atendeu (fase 284). */
  ondeFoi?: string | null; local?: string | null; profissional?: string | null; criadoPorEmail?: string;
  /* A forma e o grupo (fase 309). */
  forma?: string | null; grupo?: string | null;
  anexos: { id: string; nome: string; tipo: string; tamanho: number; legenda: string | null; conteudo: string }[];
}
export interface PedidoSub {
  id: string; atividade: string; horario: string; motivo: string; status: string;
  pedidoPor: string; substituto: string | null; decidiuNota: string | null;
  solicitadoEm: string; semEfeito: boolean; aviso: string | null;
}
/*
 * O ESTADO DO SERVIDOR DE MENTIRA VIVE FORA DA FUNÇÃO QUE RESPONDE.
 *
 * A primeira versão destes dois blocos foi declarada DENTRO de `responder()`.
 * Compilava, e a demonstração respondia "internação aberta" — e a lista
 * seguinte vinha vazia, porque o array nascia de novo a cada chamada. O
 * defeito não aparece num teste de tela: aparece quando alguém tenta usar a
 * demonstração como se fosse o sistema, que é exatamente o que a casa vai
 * fazer com ela.
 */
/*
 * INTERNAÇÃO HOSPITALAR, no servidor de mentira.
 *
 * O efeito que importa aqui é o mesmo do servidor: a criança internada SOME da
 * chamada e da grade de medicação da casa. Um mock que mostrasse a internação
 * como uma lista bonita, sem tirar a criança da linha do dia, ensaiaria
 * exatamente o contrário do que o sistema faz — e a demonstração combinaria
 * com a explicação enquanto nenhuma das duas combinasse com o produto.
 */
export interface InternacaoMock {
  id: string; acolhidoId: string; hospital: string; motivo: string;
  desde: string; ate: string | null; status: string; desfecho: string | null;
  abertaPor: string; encerradaPor: string | null; observacaoDoDesfecho: string | null;
  diario: any[]; medicacaoNoHospital: any[]; acompanhantes: any[];
  /** Os educadores autorizados a ler o diário (fase 372). */
  leitoresDoDiario?: any[];
}
