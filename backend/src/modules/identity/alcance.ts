/**
 * O QUE CADA SETOR ENXERGA — a resposta escrita, para não ser respondida
 * trocando de conta.
 *
 * A pergunta é da coordenação e é constante: "o educador vê isso?". Hoje ela
 * só se responde entrando com a conta de outra pessoa, e conta emprestada é
 * exatamente o que o §2 proíbe. Esta é a resposta, no código, ao lado das
 * regras que ela descreve.
 *
 * TRÊS AVISOS QUE ESTA LISTA PRECISA CARREGAR:
 *
 * 1. ela descreve o alcance de LEITURA e de AÇÃO por área. Não substitui o
 *    banco: quem recusa de verdade é a RLS e a regra do serviço, e é lá que
 *    uma dúvida se tira;
 * 2. esconder o botão é gentileza com quem usa. A proteção mora embaixo, e o
 *    servidor recusa de novo mesmo quando a tela ofereceu;
 * 3. a lista é mantida à mão, e por isso o teste `alcance.spec.ts` cobra que
 *    ela cubra todos os cargos, que não invente cargo nenhum, e que concorde
 *    com o menu do aplicativo. Divergência entre esta página e o menu é
 *    defeito dos dois lados — não se conserta só aqui.
 *
 * ESTE ARQUIVO NÃO IMPORTA NADA, de propósito: o protótipo o lê direto, para
 * que a resposta mostrada na demonstração seja a MESMA que o servidor dá. Uma
 * segunda cópia em `mock.ts` divergiria na primeira correção, e a divergência
 * apareceria justamente na conversa com a equipe.
 */

export interface AreaAlcance {
  /** Chave usada pelo menu do aplicativo, quando a área tem uma tela própria. */
  area: string;
  titulo: string;
  /** O que a pessoa faz ali. Frase de quem trabalha na casa, não de sistema. */
  faz: string;
  /** A regra que o SERVIDOR aplica, quando ela é mais estrita que o menu. */
  servidor?: string;
}

export interface Alcance {
  cargo: string;
  /** Alcança mais de uma casa por função (§2, exceções funcionais). */
  transversal: boolean;
  resumo: string;
  areas: AreaAlcance[];
  /** O que este cargo NÃO alcança, dito por extenso — ausência é informação. */
  naoAlcanca: string[];
  /**
   * Cargo que existe no banco mas não se oferece para ninguém escolher.
   *
   * Não é remoção: o valor continua no `role_code`, e quem já foi cadastrado
   * assim continua existindo, com histórico. Ocultar é reversível numa linha;
   * apagar exigiria migração destrutiva.
   */
  oculto?: boolean;
}

/** Áreas com tela própria; a chave é a mesma que o menu usa. */
export const AREAS = {
  dia: 'O dia da casa',
  chamada: 'Chamada',
  acolhidos: 'Acolhidos',
  passagem: 'Passagem de plantão',
  agenda: 'Agenda',
  plantao: 'Painel do plantão',
  ata: 'ATA',
  ocorrencias: 'Ocorrências',
  saude: 'Saúde',
  internacao: 'Internação hospitalar',
  impacto: 'O trabalho social',
  acompanhamentos: 'Acompanhamentos e relatórios',
  transferencias: 'Transferências',
  cofre: 'Cofre de acessos',
  arquivo: 'Arquivo documental',
  equipe: 'Equipe',
  unidades: 'O dia das unidades',
  rotina: 'A rotina da casa',
  escala: 'A escala de plantão',
  alinhamentos: 'Reuniões e combinados da equipe',
  painel: 'Painel das unidades',
  sincronizacao: 'Sincronização',
  implantacao: 'Saúde da implantação',
  setores: 'O que cada setor enxerga',
  cozinha: 'Cozinha: pedidos e restrições',
  portaria: 'Portaria: quem pode visitar',
  campos_do_perfil: 'O que o plantão vê no perfil',
  trabalho: 'O trabalho da equipe',
  encontros: 'Encontros de alinhamento',
  periodo: 'O período da casa',
  metricas: 'As oito casas, em números',
  ranking: 'Ranking das casas',
  financeiro: 'O financeiro da casa',
  casas: 'Unidades',
  sugestoes: 'Sugestões de melhoria',
  guia: 'Guia do sistema',
} as const;

/**
 * O QUE NINGUÉM ALCANÇA — e uma linha que precisou mudar em 15/09/2026.
 *
 * Esta lista dizia *"ranking de casas, de acolhidos ou de equipe"*, e era
 * verdade para todo mundo. Deixou de ser: a Fundação decidiu que o Gestor
 * Geral tem uma visão de **contagens** do trabalho da equipe, por casa, por
 * setor e por pessoa (fase 119).
 *
 * Então a frase mudou em vez de continuar bonita. Esta tela é lida pela
 * equipe — é onde ela confere o que o sistema diz sobre si mesmo —, e uma
 * promessa que o código não cumpre mais é pior do que uma verdade
 * desconfortável: a primeira vez que alguém descobrisse a diferença, tudo o
 * que está escrito aqui viraria suspeito.
 *
 * **O que segue valendo para TODO MUNDO, inclusive para o Gestor Geral:**
 * nenhuma criança é comparada com outra (a contagem de uma criança existe só no
 * perfil dela, desde 26/09), e não há pontuação de comportamento. Lista ordenada
 * por total só existe no Ranking das casas (fase 323), do Gestor Geral e da
 * Coordenação Geral, e nela nenhuma criança aparece.
 */
const NUNCA_NINGUEM = [
  'WhatsApp ou envio de dados por WhatsApp',
  'GPS ou rastreamento de pessoa',
  'conta compartilhada',
  /* A regra mudou em 26/09 (fase 160): era "nenhuma contagem por criança". A
     contagem de UMA criança passou a existir no perfil dela (as visitas que
     recebeu); o que continua proibido é pôr crianças lado a lado. */
  'ranking de acolhidos, ou comparação entre crianças (a contagem de uma criança fica só no perfil dela)',
  'pontuação de comportamento',
  /* Mudou em 14/11 (fase 323, decisão do dono): o Ranking das casas põe as casas e as pessoas
     da equipe em ordem, e só o Gestor Geral e a Coordenação Geral o abrem. A frase dizia que
     nenhuma lista saía ordenada por total, e deixou de ser verdade (revisão de 01/12). */
  'lista ordenada por total fora do Ranking das casas, que só o Gestor Geral e a Coordenação Geral abrem',
  'decisão automática sobre diagnóstico, culpa, risco, punição, visita, medicação, destino ou transferência',
  'exclusão de registro: nada some, nem pessoa nem texto',
];

/**
 * E o que não alcança quem está NA CASA — separado da lista acima desde a
 * fase 119, quando a contagem por pessoa passou a existir para um cargo só.
 */
const NUNCA_NA_CASA = [
  'contagem do trabalho por pessoa ou por casa (a leitura mostra o que foi feito, sem somar), fora da Coordenação Geral',
];

export const ALCANCE_POR_CARGO: Alcance[] = [
  {
    cargo: 'educador',
    transversal: false,
    resumo: 'O turno da casa dele, com a criança na frente. É quem mais registra e quem menos '
      + 'precisa navegar.',
    areas: [
      { area: 'encontros', titulo: AREAS.encontros,
        faz: 'Lê o funcionário do mês da casa e o da Fundação, com o porquê, e o registro dos próprios encontros de alinhamento com a coordenação, dá ciência e pode comentar.',
        servidor: 'Lê só os encontros registrados com ele. Quem registra é a coordenação da casa e a Coordenação Geral.' },
      { area: 'cozinha', titulo: AREAS.cozinha,
        faz: 'Pede lanche e cesta básica à cozinha, e gera as folhas em Word: a '
          + 'solicitação de lanche, a de cesta e a tabela de restrições da casa.',
        servidor: 'A folha vai para a cozinha em papel, com nome, data e quantidade. Ela não '
          + 'leva diagnóstico, CPF, motivo judicial nem a razão de uma restrição.' },
      { area: 'portaria', titulo: AREAS.portaria,
        faz: 'Registra a entrada e a saída da visita quando a casa recebe no portão.',
        servidor: 'Fora do dia, do horário ou da validade combinados, a entrada é recusada. A '
          + 'exceção, com motivo escrito, é da coordenação, da equipe técnica ou do líder.' },
      { area: 'escala', titulo: AREAS.escala,
        faz: 'Lê a escala de plantão da casa: quando ele trabalha, e quem está com ele no turno.',
        servidor: 'Quem monta a escala é a coordenação, a equipe técnica ou o Líder Diurno da casa. A escala informa quem devia estar, sem impedir ninguém de trabalhar: quem cobre um turno fora dela assina a passagem com o aviso de que não constava.' },
      { area: 'alinhamentos', titulo: AREAS.alinhamentos,
        faz: 'Lê o que a equipe combinou, inclusive o que foi decidido em reunião em que não esteve.',
        servidor: 'Registrar reunião e combinado é da equipe técnica e da coordenação.' },
      { area: 'rotina', titulo: AREAS.rotina,
        faz: 'Lê o molde da casa: a que horas é cada coisa, e para quem.',
        servidor: 'Alterar a rotina é da equipe técnica e da coordenação; o que o turno pode criar é atividade urgente e pontual.' },
      { area: 'dia', titulo: AREAS.dia, faz: 'Vê a rotina do dia e registra o que aconteceu.' },
      { area: 'chamada', titulo: AREAS.chamada,
        faz: 'Confere presença um a um.',
        servidor: 'Quem marca presença é quem olhou a criança, na própria conta.' },
      { area: 'acolhidos', titulo: AREAS.acolhidos,
        faz: 'Abre o perfil de quem está na casa dele.',
        servidor: 'Dados bancários, cofre e conteúdo judicial não são devolvidos ao educador.' },
      { area: 'passagem', titulo: AREAS.passagem,
        faz: 'Escreve e assina a própria passagem.',
        servidor: 'Assina a sua, e só a sua.' },
      { area: 'agenda', titulo: AREAS.agenda, faz: 'Vê o que está marcado para a casa.' },
      { area: 'plantao', titulo: AREAS.plantao, faz: 'Vê quem está em cada atividade agora.' },
      { area: 'ocorrencias', titulo: AREAS.ocorrencias,
        faz: 'Abre ocorrência e acompanha as da casa.',
        servidor: 'Fala espontânea e sinais observados ficam com a técnica e a coordenação, '
          + 'inclusive quando outra pessoa abriu a ocorrência.' },
      { area: 'ata', titulo: AREAS.ata, faz: 'Lê a ATA do turno; não fecha.' },
      { area: 'casas', titulo: AREAS.casas, faz: 'A lista das unidades, sem entrar em nenhuma.' },
    ],
    naoAlcanca: [
      'outra casa',
      'o Drive institucional (o que precisa ler está no perfil, com registro)',
      'o cofre de acessos e os dados bancários',
      'acompanhamentos e relatórios técnicos',
      'transferências',
      'a equipe (cadastro, senha, desativação)',
      ...NUNCA_NA_CASA,
      ...NUNCA_NINGUEM,
    ],
  },
  {
    cargo: 'lider_diurno',
    transversal: false,
    resumo: 'Conduz o turno diurno da casa: o que o educador alcança, mais o fechamento.',
    areas: [
      { area: 'financeiro', titulo: AREAS.financeiro,
        faz: 'Lança as notas da casa de todo tipo, com a nota, o DANFE, o DACTE e o comprovante, completa, corrige com o '
          + 'motivo e retira a lançada por engano. Vê o gasto do período por tipo e o que está a conferir.',
        servidor: 'Decidido pelo dono em 02/12: o gasto é da casa, e não por criança; os oito tipos da '
          + 'Fundação e os da casa; o fechamento no dia que a casa escolhe trava o período. Nada se apaga: a '
          + 'correção guarda o antes, a nota retirada fica na lista, e reabrir pede o motivo.' },
      { area: 'encontros', titulo: AREAS.encontros,
        faz: 'Lê o funcionário do mês da casa e o da Fundação, com o porquê, e o registro dos próprios encontros de alinhamento com a coordenação, dá ciência e pode comentar.',
        servidor: 'Lê só os encontros registrados com ele. Quem registra é a coordenação da casa e a Coordenação Geral.' },
      { area: 'cozinha', titulo: AREAS.cozinha,
        faz: 'Pede lanche e cesta básica à cozinha, e gera as folhas em Word: a '
          + 'solicitação de lanche, a de cesta e a tabela de restrições da casa.',
        servidor: 'A folha vai para a cozinha em papel, com nome, data e quantidade. Ela não '
          + 'leva diagnóstico, CPF, motivo judicial nem a razão de uma restrição.' },
      { area: 'portaria', titulo: AREAS.portaria,
        faz: 'Registra a entrada e a saída da visita, e abre a exceção de dia ou de horário com '
          + 'motivo escrito.',
        servidor: 'A exceção fica na visita, com o motivo e o nome de quem abriu.' },
      { area: 'escala', titulo: AREAS.escala,
        faz: 'Monta e lê a escala do dia e da semana: lança, substitui num gesto e retira '
          + 'com registro. É ele quem descobre às 6h50 que alguém não veio.',
        servidor: 'Passou a montar em 15/09, por decisão da Fundação: *"pela equipe técnica, '
          + 'o coordenador ou o educador líder"*. Retirar ou substituir num plantão que JÁ '
          + 'PASSOU pede motivo escrito, porque a escala responde quem estava na casa '
          + 'naquela noite. A escala informa quem devia estar, sem impedir ninguém de '
          + 'trabalhar.' },
      { area: 'trabalho', titulo: AREAS.trabalho,
        faz: 'Abre o que uma pessoa da equipe ou um setor registrou na casa, no período escolhido.',
        servidor: 'Nada é somado: nem registros, nem plantões, nem médias. A leitura mostra o '
          + 'que foi feito, em ordem, com data e hora. Abrir pede a finalidade escrita, que '
          + 'fica registrada com o nome de quem abriu.' },
      { area: 'periodo', titulo: AREAS.periodo,
        faz: 'Tira o relatório do período da casa: um dia, uma semana, um mês, até seis meses.',
        servidor: 'Traz o que aconteceu em texto, com a parte boa primeiro: conquistas, '
          + 'memórias e evolução escolar antes de ocorrência e episódio. A ocorrência de '
          + 'acesso restrito e a nota de ATA restrita entram só como contagem, com o caminho '
          + 'da tela onde se leem. Nada é somado por criança, por educador ou por turno. '
          + 'Exportar pede a finalidade escrita.' },
      { area: 'plantao', titulo: AREAS.plantao,
        faz: 'Vê o turno inteiro e delega atividade com motivo.',
        servidor: 'Delegar não apaga a designação anterior, e a atividade volta a aguardar ciência.' },
      { area: 'passagem', titulo: AREAS.passagem,
        faz: 'Assina a sua e registra pelo colega que não conseguiu registrar.',
        servidor: 'O registro por outro guarda os DOIS nomes e o motivo. Nunca vale para dose '
          + 'de medicamento nem para chamada.' },
      { area: 'ata', titulo: AREAS.ata,
        faz: 'Fecha a ATA da casa, com pendência quando falta assinatura.',
        servidor: 'Cada pessoa assina a sua. Quando falta assinatura, a pendência fica registrada.' },
      { area: 'ocorrencias', titulo: AREAS.ocorrencias,
        faz: 'Encerra a ETAPA OPERACIONAL.',
        servidor: 'A análise técnica é de outro cargo, e é ela que fecha a ocorrência.' },
      { area: 'internacao', titulo: AREAS.internacao,
        faz: 'Lê o período no hospital e escreve no diário quando acompanha a visita.',
        servidor: 'Abrir e encerrar é da equipe técnica e da coordenação.' },
      { area: 'saude', titulo: AREAS.saude,
        faz: 'Acompanha doses e triagem da casa.',
        servidor: 'Não assina evolução de saúde: a assinatura é da Enfermagem.' },
      { area: 'alinhamentos', titulo: AREAS.alinhamentos,
        faz: 'Lê o que a equipe combinou, inclusive o que foi decidido em reunião em que não esteve.',
        servidor: 'Registrar reunião e combinado é da equipe técnica e da coordenação.' },
      { area: 'rotina', titulo: AREAS.rotina,
        faz: 'Lê o molde da casa: a que horas é cada coisa, e para quem.',
        servidor: 'Alterar a rotina é da equipe técnica e da coordenação; o que o turno pode criar é atividade urgente e pontual.' },
      { area: 'dia', titulo: AREAS.dia, faz: 'Conduz o dia e distribui as atividades.' },
      { area: 'chamada', titulo: AREAS.chamada, faz: 'Confere a chamada.' },
      { area: 'acolhidos', titulo: AREAS.acolhidos, faz: 'Abre o perfil de quem está na casa.' },
      { area: 'agenda', titulo: AREAS.agenda, faz: 'Vê e marca o que está combinado.' },
      { area: 'casas', titulo: AREAS.casas, faz: 'A lista das unidades.' },
    ],
    naoAlcanca: [
      'outra casa',
      'o cofre de acessos e os dados bancários',
      'aprovar acompanhamento',
      'transferências',
      ...NUNCA_NA_CASA,
      ...NUNCA_NINGUEM,
    ],
  },
  {
    cargo: 'equipe_tecnica',
    transversal: false,
    resumo: 'Psicologia e serviço social da casa: o caso, não o turno.',
    areas: [
      { area: 'financeiro', titulo: AREAS.financeiro,
        faz: 'Lança as notas da casa de todo tipo, com a nota, o DANFE, o DACTE e o comprovante, completa, corrige com o '
          + 'motivo e retira a lançada por engano. Cria os tipos de gasto da casa. Vê o gasto do período por tipo.',
        servidor: 'Decidido pelo dono em 02/12: o gasto é da casa, e não por criança; os oito tipos da '
          + 'Fundação e os da casa; o fechamento no dia que a casa escolhe trava o período. Nada se apaga: a '
          + 'correção guarda o antes, a nota retirada fica na lista, e reabrir pede o motivo.' },
      { area: 'encontros', titulo: AREAS.encontros,
        faz: 'Lê o funcionário do mês da casa e o da Fundação, com o porquê, e o registro dos próprios encontros de alinhamento com a coordenação, dá ciência e pode comentar.',
        servidor: 'Lê só os encontros registrados com ele. Quem registra é a coordenação da casa e a Coordenação Geral.' },
      { area: 'portaria', titulo: AREAS.portaria,
        faz: 'Marca, no contato da criança, quem está autorizado a visitar, com CPF e foto 3×4, '
          + 'e gera a folha em Word que vai para a guarita.',
        servidor: 'Estar no cadastro não é estar autorizado: só a marca entra na folha. Contato com '
          + 'aproximação restrita nunca é autorizado, e o banco recusa. A folha não traz motivo de '
          + 'restrição, observação, motivo judicial nem diagnóstico, e a saída fica registrada com '
          + 'finalidade.' },
      { area: 'cozinha', titulo: AREAS.cozinha,
        faz: 'Pede lanche e cesta básica à cozinha, e gera as folhas em Word: a '
          + 'solicitação de lanche, a de cesta e a tabela de restrições da casa.',
        servidor: 'A folha vai para a cozinha em papel, com nome, data e quantidade. Ela não '
          + 'leva diagnóstico, CPF, motivo judicial nem a razão de uma restrição.' },
      { area: 'escala', titulo: AREAS.escala,
        faz: 'Monta e lê a escala da casa: lança, substitui num gesto e retira com '
          + 'registro. É quem remaneja quando a coordenação está em audiência.',
        servidor: 'Passou a montar em 15/09, por decisão da Fundação: *"pela equipe técnica, '
          + 'o coordenador ou o educador líder"*. Retirar ou substituir num plantão que JÁ '
          + 'PASSOU pede motivo escrito, porque a escala responde quem estava na casa '
          + 'naquela noite. A escala informa quem devia estar, sem impedir ninguém de '
          + 'trabalhar.' },
      { area: 'trabalho', titulo: AREAS.trabalho,
        faz: 'Abre o trabalho de uma pessoa da equipe ou de um setor, para acompanhar um caso.',
        servidor: 'Nada é somado: nem registros, nem plantões, nem médias. A leitura mostra o '
          + 'que foi feito, em ordem, com data e hora. Abrir pede a finalidade escrita, que '
          + 'fica registrada com o nome de quem abriu.' },
      { area: 'periodo', titulo: AREAS.periodo,
        faz: 'Tira o relatório do período da casa, no intervalo que escolher, para a reunião de rede e para o acompanhamento do caso.',
        servidor: 'Traz o que aconteceu em texto, com a parte boa primeiro: conquistas, '
          + 'memórias e evolução escolar antes de ocorrência e episódio. A ocorrência de '
          + 'acesso restrito e a nota de ATA restrita entram só como contagem, com o caminho '
          + 'da tela onde se leem. Nada é somado por criança, por educador ou por turno. '
          + 'Exportar pede a finalidade escrita.' },
      { area: 'acolhidos', titulo: AREAS.acolhidos,
        faz: 'Perfil completo, histórico, documentos e situação judicial.' },
      { area: 'acompanhamentos', titulo: AREAS.acompanhamentos,
        faz: 'Redige acompanhamentos e gera relatórios.',
        servidor: 'Quem redigiu não aprova o próprio texto.' },
      { area: 'sincronizacao', titulo: AREAS.sincronizacao,
        faz: 'Decide o que fazer quando duas versões do mesmo registro chegam ao servidor.',
        servidor: 'Nenhuma versão é apagada. Quem decide escreve qual vale, e a decisão fica '
          + 'ao lado das duas.' },
      { area: 'painel', titulo: AREAS.painel,
        faz: 'Vê a ocupação, o fluxo e as pendências da unidade, e o quadro de cada mês.',
        servidor: 'Os cartões saem na ordem do código da casa. Dia sem registro não quer dizer '
          + 'que algo deu errado.' },
      { area: 'ocorrencias', titulo: AREAS.ocorrencias,
        faz: 'Lê os relatos lado a lado, escreve a síntese e valida o fechamento.',
        servidor: 'Caso de saúde, medicamento, contenção ou violência não fecha sem síntese.' },
      { area: 'arquivo', titulo: AREAS.arquivo,
        faz: 'Confere se o que fechou chegou ao Drive, e reprocessa a fila quando o envio falha.' },
      /*
       * As duas áreas abaixo vieram da administração técnica, aposentada em
       * 01/09/2026 (migração 0770). Cadastrar conta e redefinir senha ficam com
       * quem já responde pelo caso e está na casa — não com um cargo de
       * infraestrutura que enxergava perfil de criança sem precisar.
       */
      { area: 'equipe', titulo: AREAS.equipe,
        faz: 'Cadastra contas da casa, convida e redefine senha.',
        servidor: 'Quem sai da equipe é desativado, e o que a pessoa registrou continua com o '
          + 'nome dela.' },
      { area: 'setores', titulo: AREAS.setores,
        faz: 'Consulta o que cada cargo alcança, sem ver registro de ninguém.' },
      { area: 'internacao', titulo: AREAS.internacao,
        faz: 'Abre e encerra a internação, escreve o diário e designa quem acompanha.',
        servidor: 'A criança internada continua da casa e sai da chamada, da grade e da rotina '
          + 'do dia, e volta a elas na alta.' },
      { area: 'saude', titulo: AREAS.saude, faz: 'Acompanha o painel e movimenta o armário.',
        servidor: 'Deixa o remédio da receita como rascunho, com a foto; quem ativa é a Enfermagem.' },
      { area: 'agenda', titulo: AREAS.agenda, faz: 'Marca compromissos e troca quem vai.' },
      { area: 'alinhamentos', titulo: AREAS.alinhamentos,
        faz: 'Registra a reunião e os combinados, e encerra um combinado com o motivo escrito.',
        servidor: 'Para mudar um combinado, registra-se outro; a mudança fica com autor e motivo.' },
      { area: 'rotina', titulo: AREAS.rotina,
        faz: 'Escreve o molde da casa e abre versão nova quando ele muda.',
        servidor: 'Alterar cria VERSÃO NOVA; a anterior continua inteira, explicando o dia que nasceu dela.' },
      { area: 'dia', titulo: AREAS.dia, faz: 'Acompanha o dia da casa.' },
      { area: 'chamada', titulo: AREAS.chamada, faz: 'Confere a chamada quando precisa.' },
      { area: 'passagem', titulo: AREAS.passagem, faz: 'Lê as passagens do turno.' },
      { area: 'plantao', titulo: AREAS.plantao, faz: 'Vê quem está em cada atividade.' },
      { area: 'ata', titulo: AREAS.ata, faz: 'Lê e fecha a ATA quando o líder não está.' },
      { area: 'unidades', titulo: AREAS.unidades, faz: 'O dia das casas que alcança.' },
      { area: 'casas', titulo: AREAS.casas, faz: 'A lista das unidades.' },
    ],
    naoAlcanca: [
      'outra casa',
      'o cofre de acessos e os dados bancários',
      'aprovar o próprio acompanhamento',
      'assinar evolução de saúde',
      ...NUNCA_NA_CASA,
      ...NUNCA_NINGUEM,
    ],
  },
  {
    cargo: 'cozinha',
    transversal: false,
    /*
     * OCULTO desde 09/09/2026, por decisão da Fundação: a cozinha NÃO entra no
     * sistema por enquanto. A casa gera as folhas e entrega em papel.
     *
     * O cargo continua aqui, e no `role_code`, de propósito. Apagá-lo exigiria
     * migração destrutiva e levaria junto o histórico de quem já foi cadastrado
     * assim. Se a cozinha entrar daqui a seis meses, voltar é tirar esta linha.
     */
    oculto: true,
    resumo: 'Cargo não utilizado por enquanto: a cozinha recebe as folhas em papel, '
      + 'e quem as gera é a equipe da casa.',
    areas: [
      { area: 'encontros', titulo: AREAS.encontros,
        faz: 'Lê o funcionário do mês da casa e o da Fundação, com o porquê, e o registro dos próprios encontros de alinhamento com a coordenação, dá ciência e pode comentar.',
        servidor: 'Lê só os encontros registrados com ele. Quem registra é a coordenação da casa e a Coordenação Geral.' },
      { area: 'cozinha', titulo: AREAS.cozinha,
        faz: 'Vê nome, restrição e substituição orientada.',
        servidor: 'Sem perfil, sem CPF, sem diagnóstico, sem caso, sem histórico. A lista traz '
          + 'a restrição, não a razão dela.' },
    ],
    naoAlcanca: [
      'o perfil do acolhido',
      'ocorrências, ATA, plantão e agenda',
      'saúde além da restrição alimentar',
      'qualquer documento',
      ...NUNCA_NA_CASA,
      ...NUNCA_NINGUEM,
    ],
  },
  {
    cargo: 'portaria',
    transversal: false,
    /*
     * LOGIN MÍNIMO (fase 160, decisão de 26/09). A portaria tem vínculo com a
     * casa e mesmo assim NÃO alcança a casa: `app_house_in_scope` diz não a ela.
     * O que ela vê vem de três funções feitas para ela — a lista do portão, a
     * foto do visitante e a entrada e a saída.
     */
    resumo: 'Vê quem pode visitar hoje, com foto, documento e horário combinado, e registra a '
      + 'entrada e a saída. Não abre perfil, saúde, relato, ocorrência nem ATA.',
    areas: [
      { area: 'encontros', titulo: AREAS.encontros,
        faz: 'Lê o funcionário do mês da casa e o da Fundação, com o porquê, e o registro dos próprios encontros de alinhamento com a coordenação, dá ciência e pode comentar.',
        servidor: 'Lê só os encontros registrados com ele. Quem registra é a coordenação da casa e a Coordenação Geral.' },
      { area: 'portaria', titulo: AREAS.portaria,
        faz: 'Confere quem chega pela foto e pelo documento, e registra a entrada e a saída da visita.',
        servidor: 'Fora do dia, do horário ou da validade combinados, a entrada é recusada. A '
          + 'exceção é da coordenação, da equipe técnica ou do líder, com motivo escrito.' },
    ],
    naoAlcanca: [
      'o perfil do acolhido',
      'saúde, relatos, ocorrências, ATA, plantão e agenda',
      'o histórico de visitas da criança',
      'abrir exceção de dia ou de horário',
      ...NUNCA_NA_CASA,
      ...NUNCA_NINGUEM,
    ],
  },
  {
    cargo: 'enfermagem',
    transversal: true,
    resumo: 'Saúde das oito unidades. Alcança mais de uma casa pela função, como o Líder '
      + 'Noturno Geral e a Coordenação Geral.',
    areas: [
      { area: 'encontros', titulo: AREAS.encontros,
        faz: 'Lê o funcionário do mês da casa e o da Fundação, com o porquê, e o registro dos próprios encontros de alinhamento com a coordenação, dá ciência e pode comentar.',
        servidor: 'Lê só os encontros registrados com ele. Quem registra é a coordenação da casa e a Coordenação Geral.' },
      { area: 'internacao', titulo: AREAS.internacao,
        faz: 'Acompanha a criança internada, registra a medicação que o hospital deu e baixa o '
          + 'relatório completo da internação.',
        servidor: 'A medicação do hospital entra com a origem escrita, e não na grade da casa.' },
      { area: 'saude', titulo: AREAS.saude,
        faz: 'Cadastra o remédio da receita e é quem ativa o esquema, tria evoluções, assina e cuida do armário.',
        servidor: 'A dose é confirmada por quem administrou, e a Enfermagem não confirma pelo '
          + 'educador.' },
      { area: 'acolhidos', titulo: AREAS.acolhidos,
        faz: 'Vê o necessário de saúde de quem atende.',
        servidor: 'Sem dados bancários, sem cofre, sem conteúdo judicial.' },
      { area: 'unidades', titulo: AREAS.unidades, faz: 'O dia das casas que alcança, em ordem.' },
      { area: 'dia', titulo: AREAS.dia, faz: 'Vê o dia da casa que está atendendo.' },
      { area: 'agenda', titulo: AREAS.agenda, faz: 'Marca consulta, exame e retorno.' },
      { area: 'plantao', titulo: AREAS.plantao, faz: 'Vê quem está em cada atividade.' },
      { area: 'ocorrencias', titulo: AREAS.ocorrencias, faz: 'Abre e acompanha ocorrência de saúde.' },
      { area: 'casas', titulo: AREAS.casas, faz: 'A lista das unidades.' },
    ],
    naoAlcanca: [
      'o cofre de acessos e os dados bancários',
      'ATA, transferências e equipe',
      'acompanhamentos técnicos',
      'procurar uma criança nas oito casas de uma vez',
      ...NUNCA_NA_CASA,
      ...NUNCA_NINGUEM,
    ],
  },
  {
    cargo: 'lider_noturno_geral',
    transversal: true,
    resumo: 'A noite das oito unidades. Também exceção funcional.',
    areas: [
      { area: 'encontros', titulo: AREAS.encontros,
        faz: 'Lê o funcionário do mês da casa e o da Fundação, com o porquê, e o registro dos próprios encontros de alinhamento com a coordenação, dá ciência e pode comentar.',
        servidor: 'Lê só os encontros registrados com ele. Quem registra é a coordenação da casa e a Coordenação Geral.' },
      { area: 'cozinha', titulo: AREAS.cozinha,
        faz: 'Pede lanche e cesta básica à cozinha, e gera as folhas em Word: a '
          + 'solicitação de lanche, a de cesta e a tabela de restrições da casa.',
        servidor: 'A folha vai para a cozinha em papel, com nome, data e quantidade. Ela não '
          + 'leva diagnóstico, CPF, motivo judicial nem a razão de uma restrição.' },
      { area: 'portaria', titulo: AREAS.portaria,
        faz: 'Registra a entrada e a saída da visita, e abre a exceção de dia ou de horário com '
          + 'motivo escrito.',
        servidor: 'A exceção fica na visita, com o motivo e o nome de quem abriu.' },
      { area: 'escala', titulo: AREAS.escala,
        faz: 'Lê a escala das casas que alcança, para saber quem está de plantão à noite.',
        servidor: 'Quem monta a escala é a coordenação, a equipe técnica ou o Líder Diurno da casa. A escala informa quem devia estar, sem impedir ninguém de trabalhar: quem cobre um turno fora dela assina a passagem com o aviso de que não constava.' },
      { area: 'plantao', titulo: AREAS.plantao, faz: 'Acompanha o turno das casas que alcança.' },
      { area: 'ata', titulo: 'ATA Geral Noturna',
        faz: 'Abre, preenche casa a casa e assina.',
        servidor: 'Casa sem chamado também entra, com a noite tranquila registrada.' },
      { area: 'ocorrencias', titulo: AREAS.ocorrencias, faz: 'Abre e encerra a etapa operacional.' },
      /* Os combinados chegam a ele por aviso, e é ele quem responde a pauta que o
         educador da noite propõe (fase 94); sem a área, o aviso levava a uma tela
         que ele não abria (fase 251). */
      { area: 'alinhamentos', titulo: AREAS.alinhamentos,
        faz: 'Lê os combinados das casas que alcança e responde a pauta que o educador da noite propõe.',
        servidor: 'Registrar reunião e combinado é da equipe técnica e da coordenação.' },
      { area: 'unidades', titulo: AREAS.unidades, faz: 'O dia das unidades, em ordem.' },
      { area: 'dia', titulo: AREAS.dia, faz: 'Vê o dia da casa que está acompanhando.' },
      { area: 'chamada', titulo: AREAS.chamada, faz: 'Confere a chamada da noite.' },
      { area: 'acolhidos', titulo: AREAS.acolhidos, faz: 'Abre o perfil de quem está na casa.' },
      { area: 'passagem', titulo: AREAS.passagem, faz: 'Assina a própria passagem.' },
      { area: 'agenda', titulo: AREAS.agenda, faz: 'Vê o que está marcado.' },
      { area: 'internacao', titulo: AREAS.internacao,
        faz: 'Lê o período no hospital; não abre nem encerra.' },
      { area: 'saude', titulo: AREAS.saude, faz: 'Acompanha doses da noite.' },
      { area: 'casas', titulo: AREAS.casas, faz: 'A lista das unidades.' },
    ],
    naoAlcanca: [
      'o cofre de acessos e os dados bancários',
      'aprovar acompanhamento',
      'transferências',
      ...NUNCA_NA_CASA,
      ...NUNCA_NINGUEM,
    ],
  },
  {
    cargo: 'coordenador',
    transversal: false,
    resumo: 'Responde pela casa: equipe, aprovações, transferências e o cofre.',
    areas: [
      { area: 'financeiro', titulo: AREAS.financeiro,
        faz: 'Lança e corrige as notas da casa, cria os tipos de gasto, escolhe o dia em que a casa fecha o mês, fecha '
          + 'o período e o reabre com o motivo. Vê o gasto do período por tipo e o que está a conferir.',
        servidor: 'Decidido pelo dono em 02/12: o gasto é da casa, e não por criança; os oito tipos da '
          + 'Fundação e os da casa; o fechamento no dia que a casa escolhe trava o período. Nada se apaga: a '
          + 'correção guarda o antes, a nota retirada fica na lista, e reabrir pede o motivo.' },
      { area: 'ranking', titulo: AREAS.ranking,
        faz: 'Só a Coordenação Geral: as casas em ordem pela organização documental, pelo cuidado registrado e pelo uso do '
          + 'sistema, o gasto de cada casa e, dentro de cada casa, o que cada pessoa registrou.',
        servidor: 'Decisão do dono em 14/11: o ranking das casas e da equipe é do Gestor Geral e da '
          + 'Coordenação Geral. Mede o registro, não o cuidado, e a tela diz isso. Nenhuma criança '
          + 'aparece, nem contagem por criança. Abrir fica registrado.' },
      { area: 'encontros', titulo: AREAS.encontros,
        faz: 'Registra o encontro de alinhamento com quem trabalha na casa (mensal, trimestral, semestral ou '
          + 'anual), com os pontos positivos, o que podemos melhorar e os combinados, e lê os de antes. A '
          + 'Coordenação Geral registra com todos abaixo dela. E lê os próprios encontros. Escolhe o funcionário do mês: a '
          + 'coordenação da casa, o da casa; a Coordenação Geral, o da Fundação, sempre com o porquê.',
        servidor: 'Não há nota nem pontuação. O registro não se reescreve: a correção é um adendo. A coordenação '
          + 'da casa não lê o encontro de outra coordenação; quem lê é a pessoa, quem registrou, a coordenação da '
          + 'casa e a Coordenação Geral.' },
      { area: 'sugestoes', titulo: AREAS.sugestoes,
        faz: 'Lê as sugestões de melhoria que a equipe da casa deixou com a Acolhe+AI, com o nome '
          + 'de quem sugeriu. A Coordenação Geral lê as das oito casas.',
        servidor: 'Ninguém sugere em nome de outro, e nada se apaga. Quem sugeriu lê as suas.' },
      { area: 'campos_do_perfil', titulo: AREAS.campos_do_perfil,
        faz: 'Liga e desliga, na própria casa, os campos do perfil que o educador em plantão vê: '
          + 'escola, contatos, equipe de referência, cuidados essenciais.',
        servidor: 'A lista é fechada no código E no banco: campo novo entra por migração. O padrão é '
          + 'ligado, desligar exige motivo, e o campo desligado continua aparecendo para o educador '
          + 'como desligado, com o motivo. Motivo '
          + 'judicial, narrativa restrita, cofre, benefícios e ocorrência restrita ficam fora do '
          + 'alcance do botão.' },
      { area: 'portaria', titulo: AREAS.portaria,
        faz: 'Marca, no contato da criança, quem está autorizado a visitar, com CPF e foto 3×4, '
          + 'e gera a folha em Word que vai para a guarita.',
        servidor: 'Estar no cadastro não é estar autorizado: só a marca entra na folha. Contato com '
          + 'aproximação restrita nunca é autorizado, e o banco recusa. A folha não traz motivo de '
          + 'restrição, observação, motivo judicial nem diagnóstico, e a saída fica registrada com '
          + 'finalidade.' },
      { area: 'cozinha', titulo: AREAS.cozinha,
        faz: 'Pede lanche e cesta básica à cozinha, e gera as folhas em Word: a '
          + 'solicitação de lanche, a de cesta e a tabela de restrições da casa.',
        servidor: 'A folha vai para a cozinha em papel, com nome, data e quantidade. Ela não '
          + 'leva diagnóstico, CPF, motivo judicial nem a razão de uma restrição.' },
      { area: 'escala', titulo: AREAS.escala,
        faz: 'Monta a escala da casa por dia e por turno, repete o padrão até o fim do mês, '
          + 'substitui alguém num gesto só, retira com registro, e gera a folha para a parede.',
        servidor: 'Retirar alguém de um plantão que JÁ PASSOU exige motivo escrito: é a escala que responde quem estava na casa naquela noite.' },
      { area: 'setores', titulo: AREAS.setores,
        faz: 'Responde "o educador vê isso?" sem entrar com a conta de ninguém.' },
      { area: 'trabalho', titulo: AREAS.trabalho,
        faz: 'Abre o trabalho de cada pessoa da equipe e de cada setor da casa, no período escolhido.',
        servidor: 'Nada é somado: nem registros, nem plantões, nem médias. A leitura mostra o '
          + 'que foi feito, em ordem, com data e hora. Abrir pede a finalidade escrita, que '
          + 'fica registrada com o nome de quem abriu.' },
      { area: 'periodo', titulo: AREAS.periodo,
        faz: 'Tira o relatório do período da casa: a "ata geral" da semana, ou o recorte '
          + 'que precisar, até seis meses.',
        servidor: 'Traz o que aconteceu em texto, com a parte boa primeiro: conquistas, '
          + 'memórias e evolução escolar antes de ocorrência e episódio. A ocorrência de '
          + 'acesso restrito e a nota de ATA restrita entram só como contagem, com o caminho '
          + 'da tela onde se leem. Nada é somado por criança, por educador ou por turno. '
          + 'Exportar pede a finalidade escrita.' },
      { area: 'equipe', titulo: AREAS.equipe,
        faz: 'Cadastra, convida, desativa e redefine senha. Registra e revoga os aparelhos '
          + 'institucionais da casa.',
        servidor: 'Quem sai da equipe é desativado, e a autoria do que registrou permanece. O '
          + 'aparelho revogado também fica na lista, com o motivo, e as doses que ele '
          + 'confirmou continuam rastreáveis.' },
      { area: 'acompanhamentos', titulo: AREAS.acompanhamentos,
        faz: 'Aprova acompanhamentos e relatórios.',
        servidor: 'Não aprova o que ela mesma redigiu.' },
      { area: 'sincronizacao', titulo: AREAS.sincronizacao,
        faz: 'Resolve os conflitos de registro feitos sem sinal, escrevendo o que valeu.',
        servidor: 'Nenhuma versão é descartada; a decisão é um registro novo.' },
      { area: 'implantacao', titulo: AREAS.implantacao,
        faz: 'Só a Coordenação Geral: vê se o que roda sozinho no servidor está rodando: '
          + 'o relógio das 5h, o aviso de meia hora, o backup, a restauração conferida, o '
          + 'e-mail e a fila do Drive.',
        servidor: 'A coordenação de uma casa não alcança: o servidor é das oito. Só '
          + 'metadado, nunca endereço, nome ou documento.' },
      { area: 'painel', titulo: AREAS.painel,
        faz: 'Abre o quadro da casa: ocupação, entradas e saídas, ATAs fechadas e o que está '
          + 'esperando alguém.',
        servidor: 'O Painel não põe casas em ordem nem conta por educador (§3.3); o ranking mora na própria tela, só para a Coordenação Geral.' },
      { area: 'transferencias', titulo: AREAS.transferencias,
        faz: 'Pede, aceita e recusa com motivo.',
        servidor: 'A criança só muda de casa no aceite; recusar exige motivo, e o motivo '
          + 'aparece nas duas casas.' },
      { area: 'cofre', titulo: AREAS.cofre,
        faz: 'Guarda e abre os acessos das crianças da casa.',
        servidor: 'Pede a senha de novo, mesmo com a sessão aberta, e cada abertura pede a '
          + 'finalidade escrita e fica registrada.' },
      { area: 'ocorrencias', titulo: AREAS.ocorrencias, faz: 'Valida, fecha e reabre com histórico.' },
      { area: 'arquivo', titulo: AREAS.arquivo, faz: 'Confere a fila do arquivo.' },
      { area: 'ata', titulo: AREAS.ata, faz: 'Fecha a ATA quando o líder não está.' },
      { area: 'internacao', titulo: AREAS.internacao,
        faz: 'Abre e encerra a internação, e designa o educador que acompanha as visitas.' },
      { area: 'saude', titulo: AREAS.saude, faz: 'Acompanha o painel; não assina evolução.',
        servidor: 'Deixa o remédio da receita como rascunho, com a foto; quem ativa é a Enfermagem.' },
      { area: 'alinhamentos', titulo: AREAS.alinhamentos,
        faz: 'Registra a reunião e os combinados, e encerra um combinado com o motivo escrito.',
        servidor: 'Para mudar um combinado, registra-se outro; a mudança fica com autor e motivo.' },
      { area: 'rotina', titulo: AREAS.rotina,
        faz: 'Escreve o molde da casa e abre versão nova quando ele muda.',
        servidor: 'Alterar cria VERSÃO NOVA; a anterior continua inteira, explicando o dia que nasceu dela.' },
      { area: 'dia', titulo: AREAS.dia, faz: 'Acompanha o dia da casa.' },
      { area: 'chamada', titulo: AREAS.chamada, faz: 'Confere a chamada quando precisa.' },
      { area: 'acolhidos', titulo: AREAS.acolhidos, faz: 'Perfil completo de quem está na casa.' },
      { area: 'passagem', titulo: AREAS.passagem, faz: 'Lê as passagens do turno.' },
      { area: 'agenda', titulo: AREAS.agenda, faz: 'Marca e acompanha compromissos.' },
      { area: 'plantao', titulo: AREAS.plantao, faz: 'Vê quem está em cada atividade.' },
      { area: 'unidades', titulo: AREAS.unidades, faz: 'O dia das casas que alcança.' },
      { area: 'casas', titulo: AREAS.casas, faz: 'A lista das unidades.' },
    ],
    naoAlcanca: [
      'outra casa',
      'assinar evolução de saúde',
      'ver a senha de alguém da equipe (a senha se redefine, nunca se lê)',
      ...NUNCA_NA_CASA,
      ...NUNCA_NINGUEM,
    ],
  },
  {
    cargo: 'gestor_geral',
    transversal: true,
    resumo: 'Escopo institucional. Abre UMA casa por vez, e cada abertura fica registrada.',
    areas: [
      { area: 'financeiro', titulo: AREAS.financeiro,
        faz: 'Vê o financeiro de cada casa: o gasto por tipo, as notas e os fechamentos. Lança a nota de remédio.',
        servidor: 'Decidido pelo dono em 02/12: o gasto é da casa, e não por criança; os oito tipos da '
          + 'Fundação e os da casa; o fechamento no dia que a casa escolhe trava o período. Nada se apaga: a '
          + 'correção guarda o antes, a nota retirada fica na lista, e reabrir pede o motivo.' },
      { area: 'ranking', titulo: AREAS.ranking,
        faz: 'As casas em ordem pela organização documental, pelo cuidado registrado e pelo uso do '
          + 'sistema, o gasto de cada casa e, dentro de cada casa, o que cada pessoa registrou, '
          + 'com a finalidade escrita. E lê o funcionário do mês da Fundação e o de cada casa.',
        servidor: 'Decisão do dono em 14/11: o ranking das casas e da equipe é do Gestor Geral e da '
          + 'Coordenação Geral. Mede o registro, não o cuidado, e a tela diz isso. Nenhuma criança '
          + 'aparece, nem contagem por criança. Abrir fica registrado, e o registro de cada pessoa '
          + 'pede a finalidade (fase 330).' },
      { area: 'sugestoes', titulo: AREAS.sugestoes,
        faz: 'Lê as sugestões de melhoria das oito casas, com o nome de quem sugeriu.',
        servidor: 'Ninguém sugere em nome de outro, e nada se apaga.' },
      { area: 'campos_do_perfil', titulo: AREAS.campos_do_perfil,
        faz: 'Liga e desliga, na própria casa, os campos do perfil que o educador em plantão vê: '
          + 'escola, contatos, equipe de referência, cuidados essenciais.',
        servidor: 'A lista é fechada no código E no banco: campo novo entra por migração. O padrão é '
          + 'ligado, desligar exige motivo, e o campo desligado continua aparecendo para o educador '
          + 'como desligado, com o motivo. Motivo '
          + 'judicial, narrativa restrita, cofre, benefícios e ocorrência restrita ficam fora do '
          + 'alcance do botão.' },
      { area: 'portaria', titulo: AREAS.portaria,
        faz: 'Marca, no contato da criança, quem está autorizado a visitar, com CPF e foto 3×4, '
          + 'e gera a folha em Word que vai para a guarita.',
        servidor: 'Estar no cadastro não é estar autorizado: só a marca entra na folha. Contato com '
          + 'aproximação restrita nunca é autorizado, e o banco recusa. A folha não traz motivo de '
          + 'restrição, observação, motivo judicial nem diagnóstico, e a saída fica registrada com '
          + 'finalidade.' },
      { area: 'cozinha', titulo: AREAS.cozinha,
        faz: 'Lê os pedidos de lanche e cesta da casa e tira as folhas em Word.',
        servidor: 'Quem pede é a equipe da casa (decisão de 25/10).' },
      { area: 'escala', titulo: AREAS.escala,
        faz: 'Lê a escala de qualquer casa e tira a folha do período.',
        servidor: 'Quem monta é a coordenação, a equipe técnica e o Líder Diurno (decisão de 25/10).' },
      { area: 'unidades', titulo: AREAS.unidades, faz: 'O dia das oito unidades, em ordem.' },
      { area: 'casas', titulo: AREAS.casas, faz: 'A lista das unidades e a ocupação de cada uma.' },
      { area: 'alinhamentos', titulo: AREAS.alinhamentos,
        faz: 'Lê o que cada casa combinou e escreve a regra que vale para as oito casas.',
        servidor: 'A reunião, o combinado e a regra da casa são da equipe da casa (decisão de 25/10).' },
      { area: 'rotina', titulo: AREAS.rotina,
        faz: 'Lê o molde de cada casa.',
        servidor: 'Quem escreve a rotina é a equipe técnica e a coordenação (decisão de 25/10).' },
      { area: 'dia', titulo: AREAS.dia,
        faz: 'Abre o dia de UMA casa por vez, para ler.',
        servidor: 'Cada abertura de casa fica registrada. Quem registra no Dia e na ATA é a equipe da casa (decisão de 25/10).' },
      { area: 'acolhidos', titulo: AREAS.acolhidos, faz: 'Abre o perfil quando precisa, com registro.' },
      { area: 'equipe', titulo: AREAS.equipe,
        faz: 'Cadastra contas de alcance institucional e registra o aparelho que vale nas '
          + 'oito casas.' },
      { area: 'setores', titulo: AREAS.setores, faz: 'Consulta o alcance de cada cargo.' },
      { area: 'acompanhamentos', titulo: AREAS.acompanhamentos, faz: 'Aprova e acompanha.' },
      { area: 'sincronizacao', titulo: AREAS.sincronizacao,
        faz: 'Acompanha e decide conflitos de sincronização.' },
      { area: 'implantacao', titulo: AREAS.implantacao,
        faz: 'Vê se o que roda sozinho no servidor está rodando: o relógio das 5h, o aviso '
          + 'de meia hora, o backup, a restauração conferida, o e-mail e a fila do Drive.',
        servidor: 'Só metadado: quando rodou e se deu certo. Nunca endereço, nome ou documento.' },
      { area: 'metricas', titulo: AREAS.metricas,
        faz: 'A tela inicial dele: as oito casas em números, no período que escolher: '
          + 'crianças acolhidas, quem passou de ano, conquistas, reuniões, escala, '
          + 'internações, medicamentos, lanches e cestas, acompanhamentos, ATAs, '
          + 'ocorrências e o gasto com medicamento.',
        servidor: 'Decisão da Fundação em 15/09/2026, e ela pediu a comparação entre casas '
          + 'com a razão escrita: descobrir o que uma casa está fazendo que as outras podem '
          + 'aprender. As casas saem na ordem do código. Nenhuma contagem é por criança '
          + 'nomeada. O gasto soma o que foi lançado, e a tela diz quantas notas ainda estão '
          + 'sem valor. Na escola, o painel mostra o conceito do bimestre escrito pela equipe.' },
      { area: 'trabalho', titulo: AREAS.trabalho,
        faz: 'Abre o trabalho de qualquer pessoa da equipe e de qualquer setor, nas oito '
          + 'casas e, só ele, a visão de contagens: por casa, por setor, por pessoa e por '
          + 'tipo de ação.',
        servidor: 'Decisão da Fundação em 15/09/2026. As contagens saem na ordem do nome. Nenhuma '
          + 'contagem é por criança acolhida. A tela lembra que se contam registros, e quem '
          + 'passou a noite com uma criança no colo registrou menos e fez muito. Abrir pede '
          + 'a finalidade escrita, e a consulta fica registrada com o nome de quem olhou.' },
      { area: 'periodo', titulo: AREAS.periodo,
        faz: 'Tira o relatório do período de qualquer uma das oito casas, no intervalo que escolher.',
        servidor: 'Traz o que aconteceu em texto, com a parte boa primeiro: conquistas, '
          + 'memórias e evolução escolar antes de ocorrência e episódio. A ocorrência de '
          + 'acesso restrito e a nota de ATA restrita entram só como contagem, com o caminho '
          + 'da tela onde se leem. Nada é somado por criança, por educador ou por turno. '
          + 'Exportar pede a finalidade escrita.' },
      { area: 'painel', titulo: AREAS.painel,
        faz: 'Vê as oito unidades lado a lado, na ordem do código.',
        servidor: 'Nenhuma lista aqui é ordenada por número.' },
      { area: 'transferencias', titulo: AREAS.transferencias, faz: 'Acompanha as transferências.' },
      { area: 'ocorrencias', titulo: AREAS.ocorrencias, faz: 'Acompanha e valida.' },
      { area: 'ata', titulo: AREAS.ata, faz: 'Lê as ATAs das unidades que abriu, sem escrever nelas.' },
      { area: 'impacto', titulo: AREAS.impacto,
        faz: 'Vê as oito casas pelo que o acolhimento produziu: quantas crianças, '
          + 'quantas entraram e saíram, e o que aconteceu de bom no período.',
        servidor: 'As casas saem na ordem do cadastro.' },
      { area: 'internacao', titulo: AREAS.internacao,
        faz: 'Lê as internações das oito casas.' },
      { area: 'saude', titulo: AREAS.saude, faz: 'Acompanha o painel de saúde.' },
      { area: 'cofre', titulo: AREAS.cofre,
        faz: 'Abre um acesso pela exceção.',
        servidor: 'A exceção pede motivo institucional de 20 letras, e aparece marcada como '
          + 'exceção no histórico.' },
      { area: 'arquivo', titulo: AREAS.arquivo, faz: 'Confere o arquivo das unidades.' },
    ],
    naoAlcanca: [
      /* Esta linha mudou na fase 119 (ele PASSA a contar o trabalho da equipe) e de novo
         na 323: o Ranking das casas põe casas e pessoas em ordem, e é dele. O que continua
         não existindo é qualquer contagem sobre criança. */
      'contagem sobre criança acolhida, em qualquer recorte',
      'receber ocorrência automaticamente: quem escalona é a técnica ou a coordenação',
      ...NUNCA_NINGUEM,
    ],
  },
];

/*
 * O GUIA DO SISTEMA (fase 231) é de todo cargo que tem menu, e por isso entra
 * aqui de uma vez, e não cargo por cargo: uma tela de ajuda que um cargo
 * esquecesse de listar ficaria sem porta. A portaria fica de fora: ela tem uma
 * tela só, sem barra, e o Guia seria a segunda porta da barra dela.
 */
for (const a of ALCANCE_POR_CARGO) {
  if (a.cargo === 'portaria') continue;
  a.areas.unshift({ area: 'guia', titulo: AREAS.guia,
    faz: 'Lê como cada tela funciona, o que o seu cargo faz em cada uma e o que a Acolhe+AI faz junto, com o link para abrir a tela.' });
}

/*
 * A ADMINISTRAÇÃO TÉCNICA existia aqui e saiu em 01/09/2026 (migração 0770).
 * O cargo não existe na Fundação: cadastrar contas, redefinir senha e
 * processar a fila do arquivo passaram para a equipe técnica e a coordenação.
 *
 * O valor continua no enum do banco, porque contas e registros de auditoria
 * antigos o carregam — apagá-lo reescreveria quem fez o quê. O que sumiu foi o
 * ALCANCE: sem entrada aqui, o menu não oferece nada, e `staff_role_grant` não
 * deixa mais ninguém ser cadastrado com ele.
 */
