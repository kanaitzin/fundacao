/**
 * O SERVIDOR DE MENTIRA — só para o protótipo navegável.
 *
 * O protótipo antigo era um arquivo à parte, escrito à mão, com as telas
 * desenhadas duas vezes: uma em React, outra em HTML solto. Duas versões da
 * mesma tela divergem — e divergiram: o protótipo mostrava coisas que o app
 * não fazia, e o app ganhou telas que o protótipo não tinha.
 *
 * Aqui o protótipo é o APLICATIVO DE VERDADE, com as mesmas telas, o mesmo
 * CSS e o mesmo código; o que muda é só de onde vêm os dados. Este arquivo
 * responde no lugar do servidor, com dados **inteiramente fictícios** (§3.3),
 * em memória: o que for digitado dura enquanto a página estiver aberta e some
 * quando ela fechar. Nada é gravado em lugar nenhum.
 *
 * O que ele NÃO faz, e é bom que não faça: isolamento por casa, Row-Level
 * Security, auditoria, criptografia. Essas proteções vivem no banco de dados,
 * e é lá que elas têm de ser conferidas — um protótipo que fingisse tê-las
 * daria uma sensação de segurança que ele não tem como sustentar.
 */
/*
 * A única coisa que o protótipo importa de fora: a descrição do alcance por
 * cargo, LIDA DA MESMA FONTE que o servidor usa. Uma cópia aqui divergiria na
 * primeira correção — e divergiria justamente na demonstração para a equipe.
 * O arquivo é dado puro, sem dependência nenhuma, e por isso atravessa.
 */
import {
  periodoDaHora, horaNaInstituicao as horaDaTurnoNaInstituicao, INICIO_DO_DIURNO, INICIO_DO_NOTURNO,
} from './turno';
import { ErroApi } from './api';
import { retratoFicticio, type Escolhas, type Feitio } from './retratos';
import { rotuloDaArea } from '../../backend/src/modules/people/atendimento-tecnico.regra';
import { quantos } from '../../backend/src/kernel/common/quantos';
import { cnpjConfere, formatarCnpj, normalizarCnpj } from '../../backend/src/kernel/common/cnpj';
import { normalizarChave, numeroDaNota as numeroDaNotaRegra, partesDaChave } from '../../backend/src/kernel/common/chave-da-nota.regra';
import { textoDaChamadaAberta, textoDoQueFaltaNaChamada } from '../../backend/src/modules/checks/chamada-no-dia.regra';
import { cargoNoDocumento, nomeDoArquivo as nomeDaFolha, nomeDaPlanilha, planilhaDaFolha }
  from '../../backend/src/kernel/documentos/folha';
import { folhaDaInternacao } from '../../backend/src/modules/nursing/internacao-folha';
import { folhaDoImpacto, folhaDaTrajetoria }
  from '../../backend/src/modules/reports/impacto-folha';
import { folhaDoPeriodo, PARTES_DO_PERIODO, SECOES_DO_PERIODO }
  from '../../backend/src/modules/reports/periodo-folha';
import { TIPOS_DA_HISTORIA, ROTULO_DO_ENCONTRO, ROTULO_DO_MARCO, ROTULO_DO_ATENDIMENTO_DE_SAUDE, rotuloDoCodigo, rotuloDoLocalDoEncontro }
  from '../../backend/src/modules/reports/rotulos-dos-registros';
import { DIAS_DA_SEMANA }
  from '../../backend/src/modules/routine/rotina-vocabulario';
import { gerarDocx as gerarDocxDaFolha } from './docx';
import type { DocumentoWord, SecaoDoDocumento } from './docx';
import { timbreEmBytes } from './timbre';
import { ROTULO_CARGO } from './rotulos';
import { TIPOS_DE_ARQUIVO }
  from '../../backend/src/modules/people/dossie-exigido';
import { CASAS_DA_FUNDACAO, CASA_MODELO, trocadorDeNomes, type ConfigDaCasa } from './casas-ficticias';
import { idDoPrototipo, sorteioFixo } from './prototipo-guardado';
import { isoNaInstituicao } from '../../backend/src/kernel/common/tempo';
import { LE_O_MOTIVO_DO_IMPEDIMENTO, MARCA_QUEM_NAO_ENTRA } from '../../backend/src/modules/people/portao-das-casas.regra';
import { rotasEntradaECasa } from './rotas-da-casa/entrada-e-casa';
import { rotasRelatosAvisosEAcolhe } from './rotas-da-casa/relatos-avisos-e-acolhe';
import { rotasEquipe } from './rotas-da-casa/equipe';
import { rotasODia } from './rotas-da-casa/o-dia';
import { rotasChamadaEEscola } from './rotas-da-casa/chamada-e-escola';
import { rotasPlantaoRotinaEDossie } from './rotas-da-casa/plantao-rotina-e-dossie';
import { rotasAtaEEscala } from './rotas-da-casa/ata-e-escala';
import { rotasAcolhidos } from './rotas-da-casa/acolhidos';
import { rotasNotasEFinanceiro } from './rotas-da-casa/notas-e-financeiro';
import { rotasCadastro } from './rotas-da-casa/cadastro';
import { rotasAtendimentos } from './rotas-da-casa/atendimentos';
import { rotasOPerfil } from './rotas-da-casa/o-perfil';
import { rotasRemediosEAgenda } from './rotas-da-casa/remedios-e-agenda';
import { rotasSaude } from './rotas-da-casa/saude';
import { rotasOcorrencias } from './rotas-da-casa/ocorrencias';
import { rotasLivroDaAta } from './rotas-da-casa/livro-da-ata';
import { rotasCofreEEncontros } from './rotas-da-casa/cofre-e-encontros';
import { rotasBeneficios } from './rotas-da-casa/beneficios';
import { rotasTransferencias } from './rotas-da-casa/transferencias';
import { rotasAcompanhamentosERelatorios } from './rotas-da-casa/acompanhamentos-e-relatorios';
import { SEGUE } from './rotas-da-casa/segue';
import { NOTAS_DAS_CASAS } from './rotas-da-casa/comum';
import type { Acompanhamento, AlteracaoMock, AnexoMock, ApoioEdu, Arquivado, AtaArquivada, AtaMock, AtendimentoMock, AutorizacaoMock, BeneficioMock, Chamada, CombinadoMock, Compromisso, ComunicacaoMock, CorrecaoMock, Credencial, DocumentoMock, DoseMock, EpisodioMock, EscalaMock, EsquemaMock, Ev, FonteMock, HistoriaDoTurno, InternacaoMock, ItemEstoque, ItemRotinaMock, RotinaDeAntesMock, Kid, LinhaAtaMock, MarcaDeFrequenciaMock, MarcaMock, ModeloDeChamada, MovimentoEstoque, NoAcervo, Ocorrencia, PedidoDeEscrita, PedidoLeituraMock, PedidoSub, Plantao, PresencaAnterior, RascunhoMock, RegistroDaHistoriaMock, RelatoMock, Relatorio, ReuniaoMock, SaidaMock, Transferencia, Triagem, VersaoRotina, VinculoMock, VivenciaMock } from './rotas-da-casa/tipos';

/** O estado de uma casa, como as rotas de `rotas-da-casa/` o leem (fase 384). */
export type Casa = ReturnType<typeof criarServidorDaCasa>['casa'];

export function criarServidorDaCasa(cfg: ConfigDaCasa) {
/*
 * A CASA PARA AS ROTAS DE CADA ASSUNTO (fase 384). As rotas moram em `rotas-da-casa/`, um
 * arquivo por assunto, e leem o estado desta casa por aqui: cada nome é lido na hora, e o que
 * se reescreve (`let`) também se escreve por aqui. Nome novo que uma rota precise entra nesta lista.
 */
const aCasa = {
  get ABRE_EXCECAO() { return ABRE_EXCECAO; },
  get ACERVO() { return ACERVO; },
  get ACOLHIMENTOS() { return ACOLHIMENTOS; },
  get ACOMPANHAMENTOS() { return ACOMPANHAMENTOS; }, set ACOMPANHAMENTOS(v) { ACOMPANHAMENTOS = v; },
  get ALTERACOES() { return ALTERACOES; },
  get ALTERA_ROTINA() { return ALTERA_ROTINA; },
  get ANEXOS() { return ANEXOS; }, set ANEXOS(v) { ANEXOS = v; },
  get ANTERIOR() { return ANTERIOR; },
  get APARELHOS() { return APARELHOS; },
  get APOIO_EDU() { return APOIO_EDU; },
  get ARQUIVO() { return ARQUIVO; }, set ARQUIVO(v) { ARQUIVO = v; },
  get ARQUIVO_ATAS() { return ARQUIVO_ATAS; },
  get ATAS() { return ATAS; }, set ATAS(v) { ATAS = v; },
  get ATA_GERAL() { return ATA_GERAL; }, set ATA_GERAL(v) { ATA_GERAL = v; },
  get ATENDIMENTOS() { return ATENDIMENTOS; },
  get ATENDIMENTOS_TECNICOS() { return ATENDIMENTOS_TECNICOS; },
  get ATIVIDADES_CONCLUIDAS() { return ATIVIDADES_CONCLUIDAS; },
  get AUDITORIA() { return AUDITORIA; },
  get AUTORIZACOES() { return AUTORIZACOES; },
  get AVISOS() { return AVISOS; },
  get BENEFICIOS() { return BENEFICIOS; },
  get BENEFICIO_HIST() { return BENEFICIO_HIST; }, set BENEFICIO_HIST(v) { BENEFICIO_HIST = v; },
  get CAMPOS_DESLIGADOS() { return CAMPOS_DESLIGADOS; },
  get CAMPOS_DO_PERFIL() { return CAMPOS_DO_PERFIL; },
  get CANAIS_EXTERNOS() { return CANAIS_EXTERNOS; },
  get CASA() { return CASA; },
  get CASAS() { return CASAS; },
  get CATEGORIAS_DO_ANEXO_INT() { return CATEGORIAS_DO_ANEXO_INT; },
  get CATEGORIAS_OCORRENCIA() { return CATEGORIAS_OCORRENCIA; },
  get CHAMADAS() { return CHAMADAS; }, set CHAMADAS(v) { CHAMADAS = v; },
  get CHAMADAS_DA_CASA() { return CHAMADAS_DA_CASA; }, set CHAMADAS_DA_CASA(v) { CHAMADAS_DA_CASA = v; },
  get CIENTES() { return CIENTES; },
  get COBRANCAS() { return COBRANCAS; },
  get COFRE() { return COFRE; },
  get COFRE_HIST() { return COFRE_HIST; }, set COFRE_HIST(v) { COFRE_HIST = v; },
  get COMBINADOS() { return COMBINADOS; }, set COMBINADOS(v) { COMBINADOS = v; },
  get COMPRAS_MED() { return COMPRAS_MED; },
  get COMPROMISSOS() { return COMPROMISSOS; }, set COMPROMISSOS(v) { COMPROMISSOS = v; },
  get COMPROVANTES_EDU() { return COMPROVANTES_EDU; },
  get COMUNICACOES() { return COMUNICACOES; }, set COMUNICACOES(v) { COMUNICACOES = v; },
  get CONCEITOS_EDU() { return CONCEITOS_EDU; },
  get CONFLITOS() { return CONFLITOS; },
  get CONTATOS() { return CONTATOS; },
  get CONTENCOES() { return CONTENCOES; },
  get CONVITE_DEMO() { return CONVITE_DEMO; },
  get CONVITE_ESQUECI() { return CONVITE_ESQUECI; },
  get CONVIVENCIAS() { return CONVIVENCIAS; },
  get CORES_DA_LINHA() { return CORES_DA_LINHA; },
  get CORRECOES() { return CORRECOES; },
  get CRIA_URGENTE_MOCK() { return CRIA_URGENTE_MOCK; },
  get DECIDE_CAMPOS() { return DECIDE_CAMPOS; },
  get DECIDE_LEITURA() { return DECIDE_LEITURA; },
  get DECIDE_SUB_MOCK() { return DECIDE_SUB_MOCK; },
  get DECISOES_PROTOCOLO() { return DECISOES_PROTOCOLO; },
  get DEFINE_CHAMADAS() { return DEFINE_CHAMADAS; },
  get DESATIVADOS() { return DESATIVADOS; },
  get DESFECHO_PAUTA() { return DESFECHO_PAUTA; },
  get DESMARCADAS() { return DESMARCADAS; },
  get DETALHE() { return DETALHE; },
  get DE_NOITE() { return DE_NOITE; },
  get DIA_DO_FECHAMENTO() { return DIA_DO_FECHAMENTO; }, set DIA_DO_FECHAMENTO(v) { DIA_DO_FECHAMENTO = v; },
  get DIA_DO_NOTURNO() { return DIA_DO_NOTURNO; },
  get DOSES() { return DOSES; }, set DOSES(v) { DOSES = v; },
  get DOSSIE_DOCS() { return DOSSIE_DOCS; },
  get DO_MES() { return DO_MES; },
  get EIXOS() { return EIXOS; },
  get EMAIL_A_CONFIRMAR() { return EMAIL_A_CONFIRMAR; },
  get EMAIL_DEMO() { return EMAIL_DEMO; },
  get ENCONTROS() { return ENCONTROS; },
  get ENCONTROS_E_VISITAS() { return ENCONTROS_E_VISITAS; },
  get EPISODIOS() { return EPISODIOS; },
  get EQUIPE_CASA() { return EQUIPE_CASA; },
  get ESCALA() { return ESCALA; },
  get ESCREVE_CONTATO() { return ESCREVE_CONTATO; },
  get ESCREVE_ESTATUTO() { return ESCREVE_ESTATUTO; },
  get ESPERAS() { return ESPERAS; },
  get ESPERA_VENCIDA() { return ESPERA_VENCIDA; },
  get ESQUEMAS() { return ESQUEMAS; },
  get ESTADO_DOSE() { return ESTADO_DOSE; },
  get ESTADO_LABEL() { return ESTADO_LABEL; },
  get ESTATUTO() { return ESTATUTO; },
  get ESTOQUE() { return ESTOQUE; },
  get EVOLUCOES_EDU() { return EVOLUCOES_EDU; },
  get EXCECOES_MEDICAMENTO() { return EXCECOES_MEDICAMENTO; },
  get EXIGEM_APROVACAO() { return EXIGEM_APROVACAO; },
  get EXIGEM_NOTA() { return EXIGEM_NOTA; },
  get FECHAMENTOS() { return FECHAMENTOS; },
  get FINALIDADES_RESUMO() { return FINALIDADES_RESUMO; },
  get FOLHA_DA_NOITE() { return FOLHA_DA_NOITE; },
  get FONTES_CANDIDATAS() { return FONTES_CANDIDATAS; },
  get FONTES_ESCOLHIDAS() { return FONTES_ESCOLHIDAS; },
  get FORA_DO_ALCANCE() { return FORA_DO_ALCANCE; },
  get FREQUENCIA_EDU() { return FREQUENCIA_EDU; },
  get GUARDA_TEXTO_DO_DOCUMENTO() { return GUARDA_TEXTO_DO_DOCUMENTO; },
  get HISTORIA_DO_ARQUIVO() { return HISTORIA_DO_ARQUIVO; },
  get HISTORICO_DA_FOTO() { return HISTORICO_DA_FOTO; },
  get HISTORICO_DA_VISITA() { return HISTORICO_DA_VISITA; },
  get HOJE() { return HOJE; },
  get HORARIOS_DA_CASA() { return HORARIOS_DA_CASA; },
  get INTERNACOES() { return INTERNACOES; },
  get ITENS_ROTINA() { return ITENS_ROTINA; },
  get JUDICIAL_EXTRA() { return JUDICIAL_EXTRA; },
  get KIDS() { return KIDS; },
  get LANCAM_NOTA() { return LANCAM_NOTA; },
  get LE_RESTRITA() { return LE_RESTRITA; },
  get LIDER_DA_PORTARIA() { return LIDER_DA_PORTARIA; },
  get LIMITE() { return LIMITE; },
  get LIMITES_DE_VISITA() { return LIMITES_DE_VISITA; },
  get LINHA() { return LINHA; }, set LINHA(v) { LINHA = v; },
  get LINHAS_ATA() { return LINHAS_ATA; },
  get MARCAS_FOTO() { return MARCAS_FOTO; },
  get MARCOS() { return MARCOS; },
  get METRICAS_DAS_CASAS() { return METRICAS_DAS_CASAS; },
  get MOVIMENTOS() { return MOVIMENTOS; },
  get MUDANCAS_DE_LIMITE() { return MUDANCAS_DE_LIMITE; },
  get MUITO_LONGO_NO_PORTAO() { return MUITO_LONGO_NO_PORTAO; },
  get NAO_SE_APLICA() { return NAO_SE_APLICA; },
  get NOME_DO_PAPEL_MOCK() { return NOME_DO_PAPEL_MOCK; },
  get NOVOS() { return NOVOS; },
  get OCORRENCIAS() { return OCORRENCIAS; }, set OCORRENCIAS(v) { OCORRENCIAS = v; },
  get ONTEM_SP() { return ONTEM_SP; },
  get OPCOES_TESTEMUNHO() { return OPCOES_TESTEMUNHO; },
  get ORGAOS_EXTERNOS() { return ORGAOS_EXTERNOS; },
  get ORIGENS_MOCK() { return ORIGENS_MOCK; },
  get PALAVRAS_ENSINADAS() { return PALAVRAS_ENSINADAS; },
  get PAUTAS() { return PAUTAS; },
  get PEDIDOS_COZINHA() { return PEDIDOS_COZINHA; },
  get PEDIDOS_DE_ESCRITA() { return PEDIDOS_DE_ESCRITA; },
  get PEDIDOS_DE_LEITURA() { return PEDIDOS_DE_LEITURA; },
  get PEDIDOS_SUB() { return PEDIDOS_SUB; },
  get PESSOA_DO_CARGO() { return PESSOA_DO_CARGO; },
  get PLANTOES() { return PLANTOES; }, set PLANTOES(v) { PLANTOES = v; },
  get PORTEIROS_NOVOS() { return PORTEIROS_NOVOS; },
  get PRESENCA_ANTERIOR() { return PRESENCA_ANTERIOR; },
  get PROFISSAO_DE() { return PROFISSAO_DE; },
  get PROTOCOLO() { return PROTOCOLO; },
  get PUBLICO_ESTATUTO() { return PUBLICO_ESTATUTO; },
  get QUEM_ABRE_INT() { return QUEM_ABRE_INT; },
  get QUEM_BAIXA_INT() { return QUEM_BAIXA_INT; },
  get QUEM_VE_INT() { return QUEM_VE_INT; },
  get RASCUNHOS() { return RASCUNHOS; },
  get RASCUNHOS_DA_ESCALA() { return RASCUNHOS_DA_ESCALA; },
  get RASTRO_DOS_RELATORIOS() { return RASTRO_DOS_RELATORIOS; },
  get RECEITAS() { return RECEITAS; },
  get RECUSA_NOUTRA_CASA() { return RECUSA_NOUTRA_CASA; },
  get RECUSA_PERIODO_FECHADO() { return RECUSA_PERIODO_FECHADO; },
  get RECUSA_TIPO_DO_CARGO() { return RECUSA_TIPO_DO_CARGO; },
  get REGISTRA_VISITA() { return REGISTRA_VISITA; },
  get ROTINA_DE_ANTES() { return ROTINA_DE_ANTES; },
  get RELATORIOS() { return RELATORIOS; }, set RELATORIOS(v) { RELATORIOS = v; },
  get RELATOS() { return RELATOS; },
  get RELATOS_DA_CONVIVENCIA() { return RELATOS_DA_CONVIVENCIA; },
  get RESPONDE_PAUTA() { return RESPONDE_PAUTA; },
  get RESUMOS() { return RESUMOS; },
  get REUNIOES() { return REUNIOES; },
  get ROTULO_DETALHE() { return ROTULO_DETALHE; },
  get ROTULO_FREQ_MOCK() { return ROTULO_FREQ_MOCK; },
  get Recusa() { return Recusa; },
  get SAIDAS_DE_REMEDIO() { return SAIDAS_DE_REMEDIO; },
  get SAIDAS_MOCK() { return SAIDAS_MOCK; },
  get SAIDAS_PORTAO() { return SAIDAS_PORTAO; },
  get SAIDAS_SOZINHO() { return SAIDAS_SOZINHO; },
  get SIGILO_SAUDE() { return SIGILO_SAUDE; },
  get SITUACAO_COMBINADO() { return SITUACAO_COMBINADO; },
  get SITUACOES_BENEFICIO_MOCK() { return SITUACOES_BENEFICIO_MOCK; },
  get SUGESTOES() { return SUGESTOES; },
  get TIPOS_ANEXO() { return TIPOS_ANEXO; },
  get TIPOS_BENEFICIO_MOCK() { return TIPOS_BENEFICIO_MOCK; },
  get TIPOS_CREDENCIAL() { return TIPOS_CREDENCIAL; },
  get TIPOS_DE_CHAMADA() { return TIPOS_DE_CHAMADA; },
  get TIPOS_DE_GASTO() { return TIPOS_DE_GASTO; },
  get TIPOS_DE_NOTA_INT() { return TIPOS_DE_NOTA_INT; },
  get TIPOS_DE_PAPEL_MOCK() { return TIPOS_DE_PAPEL_MOCK; },
  get TIPOS_DE_VINCULO_MOCK() { return TIPOS_DE_VINCULO_MOCK; },
  get TIPOS_RELATORIO_ROTULO() { return TIPOS_RELATORIO_ROTULO; },
  get TIPOS_REUNIAO_MOCK() { return TIPOS_REUNIAO_MOCK; },
  get TIPOS_SETOR() { return TIPOS_SETOR; },
  get TODAS_AS_CASAS() { return TODAS_AS_CASAS; },
  get TRABALHO_DA_EQUIPE() { return TRABALHO_DA_EQUIPE; },
  get TRANSFERENCIAS() { return TRANSFERENCIAS; }, set TRANSFERENCIAS(v) { TRANSFERENCIAS = v; },
  get TRIAGENS() { return TRIAGENS; }, set TRIAGENS(v) { TRIAGENS = v; },
  get TURNOS_DO_VINCULO_MOCK() { return TURNOS_DO_VINCULO_MOCK; },
  get USUARIOS() { return USUARIOS; },
  get VERSOES_ROTINA() { return VERSOES_ROTINA; },
  get VE_JUDICIAL() { return VE_JUDICIAL; },
  get VINCULOS_EDU() { return VINCULOS_EDU; },
  get VISITAS() { return VISITAS; },
  get VIVENCIAS() { return VIVENCIAS; },
  get acharContato() { return acharContato; },
  get acoes() { return acoes; },
  get alcancoTodasAsCasas() { return alcancoTodasAsCasas; },
  get alergiasDe() { return alergiasDe; },
  get alertasDe() { return alertasDe; },
  get anexosDaNotaInt() { return anexosDaNotaInt; },
  get aniversariantes() { return aniversariantes; },
  get anotarNoRastro() { return anotarNoRastro; },
  get ataDo() { return ataDo; },
  get campoLiberado() { return campoLiberado; },
  get capaDe() { return capaDe; },
  get capaDoPlantao() { return capaDoPlantao; },
  get cargoDeTodasAsCasas() { return cargoDeTodasAsCasas; },
  get cargoPeloNome() { return cargoPeloNome; },
  get cfg() { return cfg; },
  get cofreLiberado() { return cofreLiberado; }, set cofreLiberado(v) { cofreLiberado = v; },
  get comFeito() { return comFeito; },
  get comOsNomesDaCasa() { return comOsNomesDaCasa; },
  get conferirCnpjENotaMock() { return conferirCnpjENotaMock; },
  get contaDeTodasAsCasas() { return contaDeTodasAsCasas; },
  get contatoComImpedimento() { return contatoComImpedimento; },
  get contatosDe() { return contatosDe; },
  get conviteGasto() { return conviteGasto; }, set conviteGasto(v) { conviteGasto = v; },
  get convivenciasDoTurno() { return convivenciasDoTurno; },
  get cpfConfere() { return cpfConfere; },
  get cpfParaTela() { return cpfParaTela; },
  get dataDoPlantao() { return dataDoPlantao; },
  get decideEscritaNaAta() { return decideEscritaNaAta; },
  get decideSubstituicao() { return decideSubstituicao; },
  get detalheDe() { return detalheDe; },
  get diaDaCrianca() { return diaDaCrianca; },
  get diaDaInstituicao() { return diaDaInstituicao; },
  get diaFechadoMock() { return diaFechadoMock; },
  get diaIsoDaSemana() { return diaIsoDaSemana; },
  get diaRelativo() { return diaRelativo; },
  get diasAtras() { return diasAtras; },
  get diasEscritos() { return diasEscritos; },
  get docsDoRegistro() { return docsDoRegistro; },
  get documentoDoRelatorio() { return documentoDoRelatorio; },
  get docxDaCozinha() { return docxDaCozinha; },
  get duracaoDaVisita() { return duracaoDaVisita; },
  get efetivoDaChamada() { return efetivoDaChamada; },
  get ehNova() { return ehNova; },
  get emDias() { return emDias; },
  get emHoras() { return emHoras; },
  get enfileirarCopia() { return enfileirarCopia; },
  get entradasNestaHora() { return entradasNestaHora; },
  get escalaDoPeriodo() { return escalaDoPeriodo; },
  get esperaDeHoje() { return esperaDeHoje; },
  get estaComAFamilia() { return estaComAFamilia; },
  get estaInternado() { return estaInternado; },
  get eu() { return eu; }, set eu(v) { eu = v; },
  get excecaoDaDose() { return excecaoDaDose; },
  get folhaDaCozinha() { return folhaDaCozinha; },
  get folhaDaInternacaoMock() { return folhaDaInternacaoMock; },
  get folhaDaPortaria() { return folhaDaPortaria; },
  get foraDoCombinado() { return foraDoCombinado; },
  get fotoParaOWord() { return fotoParaOWord; },
  get frequenciaMock() { return frequenciaMock; },
  get gastarOLink() { return gastarOLink; },
  get gerarDocx() { return gerarDocx; },
  get gravarEsqueci() { return gravarEsqueci; },
  get hhmmDe() { return hhmmDe; },
  get horaDaInstituicao() { return horaDaInstituicao; },
  get impedido() { return impedido; },
  get instanteAgora() { return instanteAgora; },
  get janelaDeConsulta() { return janelaDeConsulta; },
  get kid() { return kid; },
  get lerEsqueci() { return lerEsqueci; },
  get limiteDeVisitas() { return limiteDeVisitas; },
  get linhaComChamadas() { return linhaComChamadas; },
  get linhaDaCasaNaGeral() { return linhaDaCasaNaGeral; },
  get linhasDaAta() { return linhasDaAta; },
  get linhasDaEscalaParaFolha() { return linhasDaEscalaParaFolha; },
  get linkDoEsqueci() { return linkDoEsqueci; },
  get metricasDoArmario() { return metricasDoArmario; },
  get mexeNoTipo() { return mexeNoTipo; },
  get mimeDoConteudo() { return mimeDoConteudo; },
  get nomeSemAcento() { return nomeSemAcento; },
  get notaDaLinha() { return notaDaLinha; },
  get notaJaLancada() { return notaJaLancada; },
  get notaNoutraCasa() { return notaNoutraCasa; },
  get numerosDoMes() { return numerosDoMes; },
  get opcoesDoTipo() { return opcoesDoTipo; },
  get papeisQueValem() { return papeisQueValem; },
  get pedidoDoLink() { return pedidoDoLink; },
  get periodoDaCasaMock() { return periodoDaCasaMock; },
  get podeEscreverNaAta() { return podeEscreverNaAta; },
  get profissaoDe() { return profissaoDe; },
  get proximaInternacao() { return proximaInternacao; }, set proximaInternacao(v) { proximaInternacao = v; },
  get proximoContato() { return proximoContato; }, set proximoContato(v) { proximoContato = v; },
  get reaisMock() { return reaisMock; },
  get recontarPapeis() { return recontarPapeis; },
  get registrosDaHistoriaMock() { return registrosDaHistoriaMock; },
  get regrasParaTela() { return regrasParaTela; },
  get relatosDe() { return relatosDe; },
  get remediosDoTurno() { return remediosDoTurno; },
  get responder() { return responder; },
  get responderImpacto() { return responderImpacto; },
  get responderPeriodo() { return responderPeriodo; },
  get restricoesDe() { return restricoesDe; },
  get resumoDaCozinha() { return resumoDaCozinha; },
  get resumoInternacao() { return resumoInternacao; },
  get rotuloForaDoHorario() { return rotuloForaDoHorario; },
  get semearAtendimentos() { return semearAtendimentos; },
  get semearDossie() { return semearDossie; },
  get semearEpisodio() { return semearEpisodio; },
  get semearEsperas() { return semearEsperas; },
  get semearVisitas() { return semearVisitas; },
  get sessaoVencida() { return sessaoVencida; }, set sessaoVencida(v) { sessaoVencida = v; },
  get somaMinutosMock() { return somaMinutosMock; },
  get temLiberacao() { return temLiberacao; },
  get tipoDaNota() { return tipoDaNota; },
  get tipoDoDataUrl() { return tipoDoDataUrl; },
  get turnoDaAta() { return turnoDaAta; },
  get marcadosParaAFrente() { return marcadosParaAFrente; },
  get todosKids() { return todosKids; },
  get uid() { return uid; },
  get vinculoMock() { return vinculoMock; },
  get visitasDaCrianca() { return visitasDaCrianca; },
};


/*
 * O WORD COM OS NOMES DESTA CASA (fase 228). A troca de nomes da cópia vale nos
 * dados e na resposta, mas o Word sai em base64, e a troca da saída não entra
 * nele: a folha montada com uma frase escrita dentro de uma função levava ao
 * papel da Casa 01 o nome de alguém da Casa 03. Aqui a folha troca os nomes
 * antes de virar arquivo. As imagens vão como vieram.
 */
const trocarNaFolha = trocadorDeNomes(cfg.trocas);
const comOsNomesDaCasa = (v: unknown): unknown => {
  if (typeof v === 'string') {
    return v.startsWith('data:') || (v.length > 2000 && !/\s/.test(v.slice(0, 2000))) ? v : trocarNaFolha(v);
  }
  if (Array.isArray(v)) return v.map(comOsNomesDaCasa);
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, comOsNomesDaCasa(x)]));
  }
  return v;
};
const gerarDocx: typeof gerarDocxDaFolha = (folha, timbre) =>
  gerarDocxDaFolha(cfg.casa.id === CASA_MODELO ? folha : comOsNomesDaCasa(folha) as DocumentoWord, timbre);

const HOJE = new Intl.DateTimeFormat('en-CA',
  { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
  .format(new Date());

/**
 * Um horário de hoje, na hora de Porto Alegre.
 *
 * A primeira versão montava a data e depois chamava `setHours`, que usa o
 * fuso de QUEM ABRE a página. O plantão das 7h aparecia como 04:00 num
 * navegador em UTC. O horário aqui é sempre o da instituição, escrito no
 * próprio texto da data.
 */
const emHoras = (h: number, m = 0) =>
  new Date(isoNaInstituicao(HOJE, `${h}:${m}`))
    .toISOString();
/** O mesmo, `d` dias atrás — para a história que a tela de presença olha. */
const emDias = (d: number, h = 12, m = 0) =>
  new Date(new Date(isoNaInstituicao(HOJE, `${h}:${m}`))
    .getTime() + d * 86400_000).toISOString();
/** N dias ANTES de uma data qualquer — e não de hoje (fase 121). */
const diasAntesDe = (dia: string, n: number) =>
  new Date(new Date(isoNaInstituicao(dia)).getTime() - n * 86400_000)
    .toISOString().slice(0, 10);
/**
 * Relógio RELATIVO. Suspender um esquema tira da grade a dose que AINDA NÃO
 * chegou a hora — e "ainda não chegou" depende da hora em que a demonstração
 * for aberta. Com horário fixo, a mesma tela contava histórias diferentes às
 * 10h e às 22h. Estas duas leem o relógio de quem abriu.
 */
const daquiA = (min: number) => new Date(Date.now() + min * 60000).toISOString();
const haMinutos = (min: number) => new Date(Date.now() - min * 60000).toISOString();
const diasAtras = (n: number) => new Intl.DateTimeFormat('en-CA',
  { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
  .format(new Date(Date.now() - n * 86_400_000));
/**
 * A HORA DA INSTITUIÇÃO a partir de um instante — como o `to_char(... AT TIME
 * ZONE app_fuso())` do servidor faz (1390). `slice(11,16)` daria a hora em UTC,
 * e a dose das 2h da manhã apareceria como 05:00 na tela de quem deu.
 */
const hhmmDe = (iso: string) => new Intl.DateTimeFormat('pt-BR',
  { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false })
  .format(new Date(iso));
/* O identificador novo sai do diário do protótipo (fase 312): pelo número do pedido, ou
   pela semente fixa desta casa, para o registro guardado achar amanhã o que ele aponta. */
const sementeDaCasa = sorteioFixo(`casa:${cfg.casa.id}`);
const uid = () => idDoPrototipo(sementeDaCasa);

// ---------------------------------------------------------------- pessoas

const CASA = { id: cfg.casa.id, code: cfg.casa.code, name: cfg.casa.name, kind: cfg.casa.kind as string,
  address: cfg.casa.endereco as string | null };
/** O limite da unidade. Objeto, e não `let`, para a demonstração poder mudá-lo. */
const LIMITE = { valor: cfg.casa.capacidade };
/** As mudanças de limite feitas nesta sessão da demonstração. */
/** As mudanças de horário dos turnos, a mais recente primeiro (fase 159). */
const HORARIOS_DA_CASA: { diurno: { de: string; ate: string }; desde: string;
  motivo: string | null; autor: string; em: string }[] = [];
function somaMinutosMock(hhmm: string, delta: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const x = ((h * 60 + m + delta) % 1440 + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
}
const MUDANCAS_DE_LIMITE: {
  de: number; para: number; motivo: string; autor: string; em: string;
}[] = [];
/* As oito, com esta primeiro, como a semente do sistema de verdade (fase 225). */
const CASAS = [CASA, ...CASAS_DA_FUNDACAO.filter((c) => c.id !== CASA.id)
  .map((c) => ({ id: c.id, code: c.code, name: c.name, kind: c.kind as string, address: c.endereco as string | null }))];

/**
 * A FICHA DE ENTRADA — `admission_record` (fase 116).
 *
 * Ela existe no banco desde a migração 0480 e tem rota de leitura desde
 * então; nenhuma tela a chamava, e por isso o servidor de mentira também não
 * a tinha. Bloco que só existe com dado precisa de dado aqui (§6.19) — sem
 * isto, "Como ela chegou" nasceria invisível no protótipo.
 */
const ACOLHIMENTOS: Record<string, {
  ingressoEm: string; conduzidoPor: string; municipioOrigem: string;
  acolhimentoAnterior: string | null; irmaos: string | null;
  referenciaFamiliar: string | null; chegada: string;
  acimaDoLimite: boolean; justificativaLimite: string | null;
  motivoProvisorio?: string; cadastradoPor: string; cadastradoEm: string;
}> = {
  p01: {
    ingressoEm: '2026-02-28', conduzidoPor: 'Conselho Tutelar',
    municipioOrigem: 'Porto Alegre / RS', acolhimentoAnterior: null,
    irmaos: 'Tem uma irmã acolhida na Casa 01. Elas se veem aos domingos.',
    referenciaFamiliar: 'Avó materna — autorizada a visitar, consta nos contatos.',
    chegada: 'Chegou às 23h40 com a roupa do corpo e uma mochila da escola. '
      + 'Estava com fome e aceitou comer antes de subir.',
    acimaDoLimite: false, justificativaLimite: null,
    cadastradoPor: 'Equipe técnica', cadastradoEm: isoNaInstituicao('2026-02-28', '23:55'),
  },
  p11: {
    ingressoEm: '2026-06-12', conduzidoPor: 'Brigada Militar',
    municipioOrigem: 'Viamão / RS', acolhimentoAnterior: 'Abrigo Municipal, até 05/2026',
    irmaos: null, referenciaFamiliar: null,
    chegada: 'Chegou de madrugada, sem documento nenhum.',
    acimaDoLimite: true,
    justificativaLimite: 'A casa estava com 20 de 20 e não havia vaga na rede naquela noite.',
    /* O campo que a fase 116 fez existir: exigido pela tela desde sempre, e
       gravado em coluna nenhuma até a migração 1250. */
    motivoProvisorio: 'Entrou sem CPF e sem certidão. A mãe ficou de trazer os documentos, '
      + 'e a busca no CadÚnico não achou registro com o nome informado.',
    cadastradoPor: 'Carla Menezes', cadastradoEm: isoNaInstituicao('2026-06-12', '04:20'),
  },
};

/** Um nascimento que cai daqui a `dias`, de quem tem `idade` hoje. */
function aniversarioDaquiA(dias: number, idade: number) {
  const d = new Date(isoNaInstituicao(HOJE));
  d.setUTCDate(d.getUTCDate() + dias);
  const ano = d.getUTCFullYear() - (idade + 1);
  return `${ano}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/**
 * UM RETRATO FICTÍCIO, DE 494 BYTES.
 *
 * Não é foto de ninguém: são duas formas geométricas em cinza-ardósia, do
 * tamanho de uma 3×4. Existe porque o protótipo nascia SEM nenhuma foto
 * guardada — e a fase 107 pôs botão de olho na foto da criança e na do
 * visitante. Bloco que some quando vazio precisa de dado no servidor de
 * mentira (§6.19): sem isto, os dois botões novos nunca apareceriam no único
 * arquivo que o Marcelo abre, e a entrega seria invisível pela quarta vez.
 */
/**
 * UMA FOLHA DIGITALIZADA FICTÍCIA, DE 659 BYTES.
 *
 * Linhas cinza numa página branca: não é documento de ninguém, e é o bastante
 * para a prévia mostrar uma PÁGINA e não um retângulo vazio. A fase 108 deu às
 * três formas de anexo que eram só referência — ocorrência, receita e nota — a
 * possibilidade de guardar o papel; sem um papel no servidor de mentira, o
 * botão de olho nasceria apontando para o nada (§6.19).
 */
const FOLHA_FICTICIA = 'iVBORw0KGgoAAAANSUhEUgAAALQAAADwCAIAAAAmZtkfAAACWklEQVR42u3dsZEiURBEwfFfxgOcwAdkDMAEBAQkMKBhAongV+WLsmA3lf0dc7fd7g+zt9v8CAwOg8PgMDgMDoPD4DA4rBzHU+nBITgEhxbAcTiewgYHHHDAAQcccMABBxxwwAEHHHB4BBMcguNbHOfL1X4wOAwOg8Pg8JuDAw444IDDO4fgEByCQ3AIDsEhOASH4IADDjjktuIuA4fBYXAYHAaHwWFwyDsHHHDAAQccgkNwCA7BITgEh+AQHJ9yufiTL+XhgAMOOOCAAw6Dw+CAAw7vHN454BAcgkNwCA7BITgEh+AQHHDA4bbSfPGBw+AwOAwOg8PgsC4c8s4hOOCAAw7BITgEh+AQHIJDcAiOkdvEEt/RwwEHHHDAAQcccMABBxxwwCHvHHDAAQcccAgOwSE4BIfgEByCQ3Ds5J4ScNOBAw444IDD4DA4DA7rwiHvHIIDDjjgEByCQ3AIDsEhOASH4Bi5awR8oQ8HHHDAAQcccMABh8FhXTjknUNwwAEHHIJDcAgOwSE4BIfgEBwjNw444IADDjjggAMOOOCAAw44vHMIDsEhOASH4IADDjgEh+AQHIJDq+PwdXzA8QgOg8PgMDgMDoPDunDIO4fggAMOOASH4BAcgkNwCA7BIThGThUB/xQAHHDAAQcccMBhcBgc1oVD3jkEBxxwwCE4BIfgEByCQ3AIDsExcuYI+F9g4IADDjjggAMOg8MiccifsoIDDjjgEByCQ3AIDsEhOASH4BAccMABh+AQHIJDcAgOwSE4VIXDmgeHwWFwGBwGh8FhcBgclrIX2qSYxntcSQsAAAAASUVORK5CYII=';

const RETRATO_FICTICIO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHgAAACgCAIAAABIaz/HAAABtUlEQVR42u3csW3DUAwEUO6/WmoPkBFcpHDnFQLZIvnJB9wAwoOgwuZdPP9ekpBAABq0gAYNmgJo0AIaNGgKoEELaNCgBTRoAQ0atIAGLaBBgxbQoAvz8/gF/X3T/wf0vb5HiMck387iMVi5lXUMJm7FHeOJm3DHHuVa61ilXGgd25SrrGOhcol17FTOt461ysnWoMdBN1TOtAY9C7qtcpp1UM6xBg0a9DzlBGvQoEGPVL7bGjRo0KBBgwYN+njo45RvtfZG+3SABg0aNGjQoEH7PRo0aND+BXduABq027vNt3euSUFPhHbxD1orSytLz1BzVnNWF9y6gb0Oex0WaGwq2VSyEmb3zpKjJcdi/eOe2douaNACGjRoBKBBC2jQoCmABi2gQYOmABq0gAYNWkBvhT50j6rDSR9o0KAFNGjQoNtBY/3E2hvt0wFaQIMGDRo0aAENGjRo0HuhWV+unoMGDVpAD4JmfW2EBTRo0JSToFnnne2CBj0LerN19sU/aNCzoHda15SFQOe1siiDngW9x7q+0Ak6rzlLGfQs6NnWvUr3oPPWDSjnzUhQBj0LepL1d1neTlpb2EV9oykAAAAASUVORK5CYII=';

const KIDS: Kid[] = [
  { id: 'p01', nome: 'Alice', civil: 'Alice Ribeiro', idade: 7, nascimento: '2019-03-14',
    rg: '1234567890', cns: '700000000000000',
    filiacao: 'Rosângela Ribeiro',
    genero: 'menina', raca: 'preta', naturalidade: 'Porto Alegre / RS',
    nis: '000.00000.00-0', registroCivil: 'Termo 00000, livro A-00, folha 000',
    alerta: { tipo: 'alergia', descricao: 'Alergia a Amendoim e derivados', gravidade: 'grave' },
    restricao: { restriction: 'Amendoim, pasta de amendoim, doces com traços',
                 substitution: 'Sobremesa de frutas', guidance: 'Conferir rótulos antes de servir.' },
    cuidado: 'Usa inalador em crise; a bombinha fica na sala da técnica.',
    serie: '2º ano', turno: 'manhã',
    /* A única com foto guardada: é ela que mostra o botão de olho do perfil. */
    foto: RETRATO_FICTICIO.replace(/^data:[^;]+;base64,/, ''), fotoEm: emHoras(9, 0) },
  /*
   * BRUNO faz aniversário NESTA SEMANA, sempre (fase 98).
   *
   * Com data fixa, a faixa de aniversário só apareceria na semana certa do
   * ano — e o Marcelo abriria o arquivo em setembro sem ver a entrega, que é
   * a armadilha da §6.14. `aniversarioDaquiA` mantém a idade coerente: o ano
   * é escolhido para a criança fazer `idade + 1` no dia que falta.
   */
  { id: 'p02', nome: 'Bruno', civil: 'Bruno Santos', idade: 9,
    nascimento: aniversarioDaquiA(2, 9),
    serie: '4º ano', turno: 'manhã' },
  { id: 'p03', nome: 'Caio', civil: 'Caio Martins', idade: 11, nascimento: '2015-07-02',
    serie: '6º ano', turno: 'tarde' },
  { id: 'p04', nome: 'Davi', civil: 'Davi Lima', idade: 8, nascimento: '2018-05-27',
    alerta: { tipo: 'intolerancia', descricao: 'Intolerância à lactose', gravidade: 'moderada' },
    restricao: { restriction: 'Leite e derivados', substitution: 'Bebida vegetal sem lactose',
                 guidance: 'Conferir rótulos antes de servir.' },
    serie: '3º ano', turno: 'manhã' },
  { id: 'p05', nome: 'Enzo', civil: 'Enzo Farias', idade: 13, nascimento: '2013-02-09',
    serie: '8º ano', turno: 'manhã' },
  { id: 'p06', nome: 'Felipe', civil: 'Felipe Rocha', idade: 10, nascimento: '2016-04-30',
    serie: '5º ano', turno: 'tarde' },
  { id: 'p07', nome: 'Gabi', civil: 'Gabriela Nunes', idade: 12, nascimento: '2014-09-18',
    serie: '7º ano', turno: 'manhã' },
  { id: 'p08', nome: 'Helena', civil: 'Helena Prado', idade: 6, nascimento: '2020-06-05',
    serie: '1º ano', turno: 'manhã' },
  { id: 'p09', nome: 'Igor', civil: 'Igor Bastos', idade: 15, nascimento: '2011-11-11',
    serie: '9º ano', turno: 'manhã' },
  { id: 'p10', nome: 'Kauã', civil: 'Kauã Teixeira', idade: 16, nascimento: '2010-08-23',
    serie: '1º ano médio', turno: 'manhã' },
  { id: 'p11', nome: 'Lara', civil: 'Lara Moreira', idade: 9, nascimento: '2017-08-24',
    alerta: { tipo: 'alergia', descricao: 'Alergia a Dipirona', gravidade: 'grave' },
    cuidado: 'Nunca administrar dipirona. Em dor ou febre, acionar a Enfermagem.',
    serie: '4º ano', turno: 'manhã',
    /* Ela entrou sem CPF e já esteve acolhida antes: é a criança que mostra o
       motivo do ingresso urgente e o bloco de episódios (§6.19, fase 116). */
    semCpf: true, provisorio: 'PROV-M4X7K2',
    genero: 'menina', raca: 'parda', naturalidade: 'Viamão / RS',
    nis: '000.00000.00-0',
    episodios: [
      { number: 1, started_at: '2024-03-02', ended_at: '2025-11-20',
        end_reason: 'Reintegração familiar', status: 'encerrado' },
      { number: 2, started_at: '2026-06-12', ended_at: null, end_reason: null, status: 'ativo' },
    ],
    judicial: { motivo: 'Negligência', detalhe: 'Determinação por negligência reiterada.',
                medida: 'Acolhimento institucional', orgao: 'Vara da Infância e Juventude',
                vara: '1ª Vara da Infância', processo: '0000000-00.2026.8.21.0001',
                guia: 'GA-2026-0007', guiaEm: '2026-02-25' } },
  { id: 'p12', nome: 'Miguel', civil: 'Miguel Antunes', idade: 12, nascimento: '2014-01-07',
    serie: '7º ano', turno: 'tarde' },
  { id: 'p13', nome: 'Nina', civil: 'Nina Cardoso', idade: 7, nascimento: '2019-10-02',
    serie: '2º ano', turno: 'manhã' },
  { id: 'p14', nome: 'Otávio', civil: 'Otávio Ramos', idade: 16, nascimento: '2010-03-19',
    serie: '1º ano médio', turno: 'noite' },
  { id: 'p15', nome: 'Pedro', civil: 'Pedro Vasques', idade: 11, nascimento: '2015-12-01',
    alerta: { tipo: 'condicao', descricao: 'Diabetes tipo 1', gravidade: 'grave' },
    cuidado: 'Glicemia antes das refeições; lanche extra às 15h.',
    serie: '6º ano', turno: 'manhã' },
  { id: 'p16', nome: 'Rafa', civil: 'Rafael Duarte', idade: 12, nascimento: '2014-05-16',
    serie: '7º ano', turno: 'tarde' },
  { id: 'p17', nome: 'Sofia', civil: 'Sofia Almeida', idade: 8, nascimento: '2018-02-28',
    alerta: { tipo: 'alergia', descricao: 'Alergia a Picada de abelha', gravidade: 'grave' },
    restricao: { restriction: 'Mel e derivados', substitution: 'Geleia de frutas',
                 guidance: 'Conferir rótulos antes de servir.' },
    serie: '3º ano', turno: 'manhã' },
  { id: 'p18', nome: 'Vitória', civil: 'Vitória Lopes', idade: 14, nascimento: '2012-07-21',
    serie: '9º ano', turno: 'manhã' },
  { id: 'p19', nome: 'Yasmin', civil: 'Yasmin Correia', idade: 14, nascimento: '2012-04-04',
    serie: '9º ano', turno: 'manhã' },
  { id: 'p20', nome: 'Théo', civil: 'Théo Barbosa', idade: 10,
    nascimento: '2016-09-09', serie: '5º ano', turno: 'tarde' },
];

/*
 * OS RETRATOS DO PROTÓTIPO (pedido de 11/10): cada criança com o seu desenho,
 * para a lista, o perfil e a portaria parecerem o sistema em uso. São desenhos
 * de propósito (`retratos.ts`), nunca rosto realista. O Théo fica sem foto: é
 * ele que mostra as iniciais e o "Pôr foto" de quem acabou de chegar.
 */
const MENINAS = new Set(['Alice', 'Gabi', 'Helena', 'Lara', 'Nina', 'Sofia', 'Vitória', 'Yasmin']);
/* Cada criança escolhida à mão (fase 400), para a lista não parecer de clones: a pele,
   o cabelo, a roupa, o fundo e o enfeite. O resto continua saindo do nome. */
const RETRATO_A_MAO: Record<string, Escolhas> = {
  Alice: { pele: 5, cabelo: 'crespo', cor: 7, fundo: 1, enfeite: 'laco' },
  Bruno: { pele: 6, cabelo: 'raspado', cor: 0, fundo: 4 },
  Caio: { pele: 4, cabelo: 'cacheado', cor: 2, fundo: 2 },
  Davi: { pele: 1, cabelo: 'tigela', cor: 8, fundo: 0, enfeite: 'bone' },
  Enzo: { pele: 5, cabelo: 'twist', cor: 1, fundo: 3 },
  Felipe: { pele: 2, cabelo: 'topete', cor: 8, fundo: 5, oculos: true },
  Gabi: { pele: 1, cabelo: 'rabo', fio: 5, cor: 10, fundo: 6, enfeite: 'tiara', oculos: false },
  Helena: { pele: 7, cabelo: 'puffs', cor: 4, fundo: 2, enfeite: 'presilha' },
  Igor: { pele: 6, cabelo: 'nago', cor: 9, fundo: 0 },
  Kauã: { pele: 0, cabelo: 'cacheado', fio: 6, cor: 6, fundo: 3 },
  Lara: { pele: 3, cabelo: 'ondulado', cor: 5, fundo: 4, enfeite: 'brinco' },
  Miguel: { pele: 6, cabelo: 'crespo', cor: 1, fundo: 1 },
  Nina: { pele: 4, cabelo: 'coque', cor: 2, fundo: 5, enfeite: 'laco' },
  Otávio: { pele: 4, cabelo: 'curto', cor: 3, fundo: 7 },
  Pedro: { pele: 3, cabelo: 'tigela', cor: 4, fundo: 0 },
  Rafa: { pele: 2, cabelo: 'cacheado', fio: 4, cor: 2, fundo: 5 },
  Sofia: { pele: 5, cabelo: 'trancas', cor: 5, fundo: 4, enfeite: 'presilha' },
  Vitória: { pele: 1, cabelo: 'franja', cor: 1, fundo: 6, enfeite: '' },
  Yasmin: { pele: 3, cabelo: 'liso', cor: 2, fundo: 0, enfeite: 'tiara' },
  Théo: { pele: 7, cabelo: 'crespo', cor: 5 },
};
for (const k of KIDS) {
  if (k.nome === 'Théo') { delete k.foto; continue; }
  /* A idade muda o corpo do desenho (fase 257): o bebê de macacão, o adolescente maior. */
  const r = retratoFicticio(k.civil, (MENINAS.has(k.nome) ? 'menina' : 'menino') as Feitio,
    { idade: k.idade, ...RETRATO_A_MAO[k.nome] });
  k.foto = r.conteudo; k.fotoTipo = r.tipo; k.fotoEm = k.fotoEm ?? emHoras(9, 0);
}
/** O retrato de um adulto, como a foto 3×4 guardada do contato (com o prefixo, como o contato guarda). */
const retratoDeAdulto = (nome: string, feitio: Feitio) => {
  const r = retratoFicticio(nome, feitio);
  return `data:${r.tipo};base64,${r.conteudo}`;
};

// ---------------------------------------------------------------- pessoas do sistema

/**
 * As contas do protótipo.
 *
 * `senha: null` é conta sem senha ainda: entra só com o e-mail e cria a
 * própria senha na hora — é assim que a primeira pessoa da Fundação vai
 * entrar, sem senha inicial circulando em grupo de mensagens.
 */
/*
 * CONTAS DO PROTÓTIPO.
 *
 * A conta do Marcelo estava aqui com `senha: null` — o que, no caminho de dois
 * passos da entrada, significa "ainda não tem senha, use o link do convite".
 * No sistema de verdade isso é o certo; no protótipo, que não manda e-mail
 * nenhum, era um beco sem saída: ele digitava o e-mail dele e não entrava.
 *
 * Agora ele entra em um clique, com o e-mail já escrito na tela. As demais
 * contas existem uma por cargo, para que a demonstração possa ser feita
 * entrando COMO cada função — e não só trocando o cargo depois de entrar.
 */
const USUARIOS: Record<string, { id: string; fullName: string; role: string; senha: string | null }> = {
  'mbarbosa@paodospobres.com.br': { id: 'u0', fullName: 'Marcelo Barbosa', role: 'coordenador', senha: 'senha-dev-123' },
  'educador.ai3@paodospobres.dev': { id: 'u1', fullName: 'Mário Silva', role: 'educador', senha: 'senha-dev-123' },
  'lider.ai3@paodospobres.dev': { id: 'u2', fullName: 'Lúcia Amaral', role: 'lider_diurno', senha: 'senha-dev-123' },
  'tecnica.ai3@paodospobres.dev': { id: 'u3', fullName: 'Tatiane Moraes', role: 'equipe_tecnica', senha: 'senha-dev-123' },
  'coord.ai3@paodospobres.dev': { id: 'u4', fullName: 'Carla Menezes', role: 'coordenador', senha: 'senha-dev-123' },
  'enfermagem@paodospobres.dev': { id: 'u5', fullName: 'Clara Bittencourt', role: 'enfermagem', senha: 'senha-dev-123' },
  'lider.noturno@paodospobres.dev': { id: 'u8', fullName: 'Nélio Fontes', role: 'lider_noturno_geral', senha: 'senha-dev-123' },
  'cozinha@paodospobres.dev': { id: 'u9', fullName: 'Cida Prado', role: 'cozinha', senha: 'senha-dev-123' },
  'gestor@paodospobres.dev': { id: 'u11', fullName: 'Gilberto Assis', role: 'gestor_geral', senha: 'senha-dev-123' },
  /* A portaria entra com login mínimo desde a fase 160 (decisão de 26/09). */
  'portaria.ai3@paodospobres.dev': { id: 'u12', fullName: 'Paulo Brandão', role: 'portaria', senha: 'senha-dev-123' },
  /* A Subgerência (fase 176): o cargo coordenador com a marca das oito
     casas. Desde a 299 o Marcelo também é (plano de 06/11); esta conta continua
     para quem entra pelo e-mail. */
  'coordenacao.geral@paodospobres.dev': { id: 'u13', fullName: 'Graça Vieira', role: 'coordenador', senha: 'senha-dev-123' },
};
/**
 * A PROFISSÃO DE QUEM É DA EQUIPE TÉCNICA (identity/1722, pedido de 14/11): a Tatiane é
 * psicóloga, a Sara é assistente social e a Paula é psicopedagoga. Nas outras casas, as
 * pessoas com o mesmo lugar na equipe têm a mesma profissão.
 */
const PROFISSAO_DE = new Map<string, string>([['u3', 'psicologa'], ['u14', 'assistente_social'], ['u15', 'psicopedagoga']]);
const profissaoDe = (id: string | null | undefined, cargo?: string | null) =>
  (id && cargo === 'equipe_tecnica' ? PROFISSAO_DE.get(id) ?? null : null);
/** Quem coordena as oito casas, como a coluna `todas_as_casas` do servidor (1634). */
const TODAS_AS_CASAS = new Set<string>(['u0', 'u13']);
/** O líder da portaria (fase 353): no protótipo, o Paulo, da portaria da casa. */
const LIDER_DA_PORTARIA = new Set<string>(['u12']);
/** Os porteiros que o líder cadastrou nesta sessão do protótipo. */
const PORTEIROS_NOVOS: { id: string; nome: string; email: string; casaId: string; casa: string }[] = [];

/**
 * OS ENCONTROS DE ALINHAMENTO, semeados (fase 322). A Carla com o Mário (esperando a ciência
 * dele) e com a Joana (com ciência), e o Marcelo, Subgerência, com a Carla.
 */
const diaAntes = (dias: number) => {
  const d = new Date(isoNaInstituicao(HOJE)); d.setDate(d.getDate() - dias);
  return d.toISOString().slice(0, 10);
};
/** O funcionário do mês (fase 324): as escolhas desta casa e, na casa-modelo, as da Fundação. */
const DO_MES: { id: string; casa: boolean; mes: string; pessoaId: string; porque: string; porId: string;
  em: string; substitui: string | null; motivoDaTroca: string | null }[] = [];
const ENCONTROS: {
  id: string; pessoaId: string; porId: string; casa: string | null; periodicidade: string; dia: string;
  positivos: string; melhorar: string | null; combinados: string | null; proximo: string | null; em: string;
  ciencia: { em: string; comentario: string | null } | null;
  adendos: { id: string; texto: string; por: string; em: string }[];
}[] = [
  { id: 'enc1', pessoaId: 'u1', porId: 'u4', casa: cfg.casa.code, periodicidade: 'mensal', dia: diaAntes(6),
    positivos: 'Acolhe as crianças com calma na hora de dormir, e a passagem de plantão dela é clara e completa.',
    melhorar: 'Registrar a linha da ATA antes de sair do turno, para a noite não começar sem ela.',
    combinados: 'Escrever a linha da ATA até as 19h45 e conversar de novo no mês que vem.',
    proximo: diaAntes(-24), em: isoNaInstituicao(diaAntes(6), '15:30'), ciencia: null, adendos: [] },
  { id: 'enc2', pessoaId: 'u6', porId: 'u4', casa: cfg.casa.code, periodicidade: 'mensal', dia: diaAntes(34),
    positivos: 'Conduziu a roda de conversa de sábado com cuidado, e os adolescentes participaram.',
    melhorar: null, combinados: 'Levar a ideia da roda para a reunião de equipe.',
    proximo: diaAntes(-4), em: isoNaInstituicao(diaAntes(34), '16:00'),
    ciencia: { em: isoNaInstituicao(diaAntes(33), '08:10'), comentario: 'Obrigado. Levo a roda para a reunião.' },
    adendos: [] },
  { id: 'enc3', pessoaId: 'u4', porId: 'u0', casa: cfg.casa.code, periodicidade: 'trimestral', dia: diaAntes(40),
    positivos: 'A casa fechou as ATAs no prazo o trimestre inteiro, e a equipe nova foi bem recebida.',
    melhorar: 'Organizar a escala do mês com uma semana de antecedência.',
    combinados: 'Conversar de novo no fim do próximo trimestre.',
    proximo: diaAntes(-50), em: isoNaInstituicao(diaAntes(40), '10:00'), ciencia: null, adendos: [] },
];
/* O e-mail que veio da casa, na conta promovida para todas as casas (identity/1685):
   até o Gestor Geral ou a Subgerência confirmar, o esqueci e o convite esperam. */
const EMAIL_A_CONFIRMAR = new Set<string>();
/** O cargo de uma pessoa do protótipo pelo nome, como o `app_user_cargo` do servidor (fase 172). */
function cargoPeloNome(nome?: string | null): string | null {
  if (!nome) return null;
  const conta = Object.values(USUARIOS).find((u) => u.fullName === nome);
  if (conta) return conta.role;
  return EQUIPE_CASA.find((e) => e.nome === nome)?.cargo ?? null;
}

const EQUIPE_CASA = [
  { id: 'u1', nome: 'Mário Silva', cargo: 'educador' },
  { id: 'u6', nome: 'Joana Lima', cargo: 'educador' },
  { id: 'u7', nome: 'Tainá Souza', cargo: 'educador' },
  { id: 'u2', nome: 'Lúcia Amaral', cargo: 'lider_diurno' },
  { id: 'u3', nome: 'Tatiane Moraes', cargo: 'equipe_tecnica' },
  { id: 'u4', nome: 'Carla Menezes', cargo: 'coordenador' },
  /* A equipe inteira da casa (fase 225): quem já aparecia nos registros sem
     estar na lista (a assistente social, a psicopedagoga, a portaria e a
     cozinha) e quem completa a casa, dia e noite. */
  { id: 'u14', nome: 'Sara Barcelos', cargo: 'equipe_tecnica' },
  { id: 'u15', nome: 'Paula Antunes', cargo: 'equipe_tecnica' },
  { id: 'u12', nome: 'Paulo Brandão', cargo: 'portaria' },
  { id: 'u9', nome: 'Cida Prado', cargo: 'cozinha' },
  ...cfg.equipeQueCompleta,
];

/*
 * A FOLHA DA NOITE (fase 357): as versões da casa, a mais nova primeiro. Nasce com uma,
 * escrita pela coordenação da casa há dez dias, para a demonstração ter o que ler e
 * imprimir; os números de serviço público são os de verdade, os da casa são de mentira.
 */
const FOLHA_DA_NOITE: {
  telefones: { nome: string; numero: string; nota?: string }[];
  orientacoes: { titulo: string; texto: string }[];
  id: string; por: string; em: string;
}[] = [{
  id: `fn-${cfg.casa.code}-1`,
  telefones: [
    { nome: 'Conselho Tutelar de plantão', numero: '(51) 99999-0101', nota: 'Atende a noite toda e nos fins de semana' },
    { nome: 'Sobreaviso da equipe técnica', numero: '(51) 99999-0102' },
    { nome: 'Sobreaviso da coordenação', numero: '(51) 99999-0103', nota: 'Ligue em toda urgência com criança' },
    { nome: 'SAMU', numero: '192' },
    { nome: 'Brigada Militar', numero: '190' },
    { nome: 'Bombeiros', numero: '193' },
    { nome: 'Plantão da companhia de energia', numero: '(51) 99999-0104' },
  ],
  orientacoes: [
    { titulo: 'Criança com febre de madrugada', texto: 'Meça a temperatura e anote na ATA. Se passar de 38,5 ou a criança estiver muito abatida, ligue para o SAMU e depois para o sobreaviso da coordenação. Remédio só o que estiver na receita.' },
    { titulo: 'Faltou luz', texto: 'As lanternas ficam na despensa, na prateleira de cima. Confira se todas as crianças estão bem e ligue para o plantão da companhia de energia. Avise a coordenação de manhã.' },
    { titulo: 'Criança não voltou ou saiu sem avisar', texto: 'Confira a casa toda e a rua da frente. Ligue para o sobreaviso da coordenação e para o Conselho Tutelar de plantão, e registre a ocorrência com o horário.' },
    { titulo: 'Alguém no portão dizendo ser da família', texto: 'Não abra. Ninguém entra à noite sem a coordenação autorizar. Converse pelo portão e ligue para o sobreaviso da coordenação.' },
  ],
  por: EQUIPE_CASA.find((m) => m.cargo === 'coordenador')?.nome ?? 'Coordenação da casa',
  em: new Date(Date.now() - 10 * 86400_000).toISOString(),
}];

/**
 * OS RELATOS DA CONVIVÊNCIA, semeados (fase 122).
 *
 * Dois sobre a MESMA ida da Alice, e é esse o ponto: *"pode ser registrado
 * quantas vezes for necessário, por qualquer educador"*. O primeiro é do dia da
 * chegada; o segundo é de quatro dias depois, quando ela falou — e é o que a
 * Fundação descreveu ao tirar o prazo: *"dessa forma não haverá uma pressão
 * para arrancar a informação da criança"*.
 *
 * Sem os dois, o bloco nasceria invisível no protótipo (§6.19) e ninguém veria
 * que o espaço aceita mais de uma linha, que é a entrega inteira desta fase.
 */
const RELATOS_DA_CONVIVENCIA: {
  id: string; saidaId: string; personId: string; relato: string;
  houveAlteracao: boolean; por: string; quando: string;
}[] = [
  {
    id: 'rel-1', saidaId: 'fs-semente-3', personId: 'p01',
    relato: 'Perguntei como tinha sido o fim de semana e ela disse que não queria falar '
      + 'agora. Ficou no quarto até a hora do jantar e depois assistiu TV com os outros.',
    houveAlteracao: false, por: 'Mário Silva', quando: emDias(-21, 20, 15),
  },
  {
    id: 'rel-2', saidaId: 'fs-semente-3', personId: 'p01',
    relato: 'Hoje, lavando a louça, ela contou por conta própria que a avó passou mal no '
      + 'sábado e que ela ficou com medo. Disse que quer voltar mesmo assim.',
    houveAlteracao: true, por: 'Joana Lima', quando: emDias(-17, 15, 40),
  },
];

/**
 * O TRABALHO DA EQUIPE, semeado (fase 117).
 *
 * A tela só existe com dado: sem isto, a coordenação abriria o período e leria
 * "nenhum registro", e concluiria que a tela não funciona (§6.19). O que está
 * semeado conta o caso que a fez existir — trabalho de gente, em ordem, com a
 * finalidade que cada um declarou NA HORA, e **sem um único total**.
 */
/**
 * O PERÍODO DA CASA, semeado (fase 121).
 *
 * A tela só existe com dado. Sem isto, a coordenação abriria "7 dias" e leria
 * uma tela sem seção nenhuma — e concluiria que o relatório não funciona, que
 * é exatamente a armadilha do §6.19.
 *
 * As datas são RELATIVAS: cada linha diz há quantos dias aconteceu, e o
 * servidor de mentira filtra pelo período pedido, como o de verdade. Escolher
 * "Hoje" e escolher "6 meses" precisam devolver coisas diferentes — senão o
 * ensaio testa uma tela que não existe (§6.14).
 *
 * E a semeadura carrega a decisão do relatório: as CONQUISTAS e as MEMÓRIAS
 * estão lá, junto com as ocorrências. *"As observações que os educadores botam
 * têm que ser ponderadas para ser trazido coisas boas e negativas."*
 */
const EVENTOS_DO_PERIODO: {
  secao: string; ha: number; quem: string | null;
  titulo: string | null; texto: string; autor: string;
}[] = [
  { secao: 'conquista', ha: 3, quem: 'Gabi', titulo: 'Aprovação escolar',
    texto: 'Passou de ano com média em todas as disciplinas. A escola mandou bilhete.',
    autor: 'Carla Souza' },
  { secao: 'conquista', ha: 21, quem: 'Kauã', titulo: 'Primeiro emprego',
    texto: 'Assinou a primeira carteira como jovem aprendiz.', autor: 'Carla Souza' },
  { secao: 'memoria', ha: 1, quem: 'Helena', titulo: 'aniversário',
    texto: 'Bolo de cenoura feito por ela com a educadora. Cantaram na cozinha.',
    autor: 'Joana Lima' },
  { secao: 'memoria', ha: 5, quem: 'Alice', titulo: 'passeio',
    texto: 'Primeira vez na piscina. Entrou na parte rasa e não quis sair.',
    autor: 'Joana Lima' },
  { secao: 'memoria', ha: 40, quem: 'Bruno', titulo: 'esporte',
    texto: 'Marcou o primeiro gol no campeonato do bairro.', autor: 'Pedro Alves' },
  { secao: 'educacao', ha: 2, quem: 'Davi',
    titulo: null, texto: 'Está lendo frases inteiras. A professora pediu para continuar o '
      + 'reforço duas vezes por semana.', autor: 'Carla Souza' },
  { secao: 'educacao', ha: 9, quem: 'Nina',
    titulo: null, texto: 'Faltou três dias por conta da consulta; a escola enviou as tarefas '
      + 'e ela fez todas.', autor: 'Carla Souza' },
  { secao: 'observacao', ha: 0, quem: null, titulo: null,
    texto: 'Turno tranquilo. Jantar às 19h com todos à mesa; a Lara ajudou a servir.',
    autor: 'Joana Lima' },
  { secao: 'observacao', ha: 2, quem: null, titulo: null,
    texto: 'Chuveiro do banheiro de cima pingando desde a manhã. Manutenção avisada.',
    autor: 'Pedro Alves' },
  { secao: 'observacao', ha: 6, quem: null, titulo: null,
    texto: 'Noite com duas crianças acordadas até tarde por causa do temporal.',
    autor: 'Marcos Dias' },
  { secao: 'episodio', ha: 4, quem: 'Enzo', titulo: 'Briga ou conflito',
    texto: 'Discussão com o Igor na sala de estudos por causa do controle da TV. Separados '
      + 'pela educadora; conversaram depois e pediram desculpa.', autor: 'Joana Lima' },
  { secao: 'episodio', ha: 11, quem: 'Igor', titulo: 'Desorganização',
    texto: 'Recusou-se a arrumar o quarto e saiu batendo a porta. Voltou em vinte minutos e '
      + 'arrumou.', autor: 'Pedro Alves' },
  { secao: 'ocorrencia', ha: 4, quem: null, titulo: 'Conflito ou agressão',
    texto: 'Desentendimento entre dois acolhidos na sala de estudos, sem lesão. Separados de '
      + 'imediato; equipe técnica avisada no mesmo turno.', autor: 'Joana Lima' },
  { secao: 'ocorrencia', ha: 18, quem: null, titulo: 'Desorganização com repercussão relevante',
    texto: 'Porta do armário da cozinha danificada durante a tarde. Manutenção acionada e '
      + 'orçamento pedido.', autor: 'Pedro Alves' },
];

/**
 * *"QUEM NÃO ESTÁ COMENDO O QUÊ"*, semeado — e com o caso que a seção existe
 * para mostrar: a Nina recusou o jantar três dias, e a frase ao lado diz que
 * era dor de barriga. Sem a frase, "recusou, recusou, recusou" viraria um
 * traço dela. Com a frase, é um sintoma — e é isso que a técnica precisa ver.
 */
const REFEICOES_DO_PERIODO: {
  personId: string; quem: string; ha: number; refeicao: string;
  opcao: string; nota: string | null; por: string;
}[] = [
  { personId: 'p13', quem: 'Nina', ha: 2, refeicao: 'Jantar', opcao: 'Recusou',
    nota: 'Disse que estava com dor de barriga. Aceitou chá.', por: 'Joana Lima' },
  { personId: 'p13', quem: 'Nina', ha: 3, refeicao: 'Jantar', opcao: 'Recusou',
    nota: 'Mesma queixa de ontem. Enfermagem avisada.', por: 'Pedro Alves' },
  { personId: 'p13', quem: 'Nina', ha: 4, refeicao: 'Almoço', opcao: 'Parcial',
    nota: 'Comeu só o arroz.', por: 'Joana Lima' },
  { personId: 'p05', quem: 'Enzo', ha: 1, refeicao: 'Café da manhã', opcao: 'Parcial',
    nota: 'Levantou atrasado e saiu para a escola com o pão na mão.',
    por: 'Marcos Dias' },
  { personId: 'p01', quem: 'Alice', ha: 5, refeicao: 'Jantar', opcao: 'Desconforto',
    nota: 'Reclamou de enjoo depois do prato. Sem febre.', por: 'Joana Lima' },
];

/**
 * AS OITO CASAS EM NÚMEROS (fase 120).
 *
 * Desiguais de propósito: a pergunta dele é *"qual casa está dando mais
 * resultado? tem um motivo?"*, e um painel com oito números iguais não
 * responde nem à primeira metade. A AI3 é a casa do protótipo, e os números
 * dela batem com os das outras telas.
 */
const METRICAS_DAS_CASAS = [
  { id: 'h1', codigo: 'AI1', nome: 'Acolhimento Institucional 1',
    acolhidos: 18, capacidade: 20, entradas: 2, saidas: 1,
    passouDeAno: 11, marcos: 14, apoioEducacional: 6, evolucoesEducacionais: 22,
    conceitoAcompanha: 12, conceitoNaoAcompanha: 2,
    internacoes: 1, medicamentosSaidos: 84, notasCentavos: 128_40 * 10, notasSemValor: 0,
    lanches: 540, cestas: 4, reunioes: 4, acompanhamentosAprovados: 16,
    acompanhamentosAbertos: 2, relatorios: 5, atasFechadas: 29, atasComPendencia: 1,
    ocorrencias: 6, ocorrenciasRestritas: 1, pessoasNaEscala: 9 },
  { id: 'h2', codigo: 'AI2', nome: 'Acolhimento Institucional 2',
    acolhidos: 20, capacidade: 20, entradas: 3, saidas: 2,
    passouDeAno: 7, marcos: 9, apoioEducacional: 9, evolucoesEducacionais: 11,
    conceitoAcompanha: 10, conceitoNaoAcompanha: 1,
    internacoes: 3, medicamentosSaidos: 156, notasCentavos: 214_90 * 10, notasSemValor: 2,
    lanches: 610, cestas: 6, reunioes: 2, acompanhamentosAprovados: 11,
    acompanhamentosAbertos: 7, relatorios: 3, atasFechadas: 24, atasComPendencia: 6,
    ocorrencias: 14, ocorrenciasRestritas: 4, pessoasNaEscala: 8 },
  { id: 'h3', codigo: 'AI3', nome: 'Acolhimento Institucional 3',
    acolhidos: 20, capacidade: 20, entradas: 1, saidas: 0,
    passouDeAno: 9, marcos: 12, apoioEducacional: 5, evolucoesEducacionais: 18,
    conceitoAcompanha: 14, conceitoNaoAcompanha: 1,
    internacoes: 1, medicamentosSaidos: 97, notasCentavos: 163_20 * 10, notasSemValor: 1,
    lanches: 585, cestas: 5, reunioes: 3, acompanhamentosAprovados: 14,
    acompanhamentosAbertos: 3, relatorios: 4, atasFechadas: 28, atasComPendencia: 2,
    ocorrencias: 8, ocorrenciasRestritas: 2, pessoasNaEscala: 9 },
  { id: 'h4', codigo: 'AI4', nome: 'Acolhimento Institucional 4',
    acolhidos: 16, capacidade: 20, entradas: 0, saidas: 3,
    passouDeAno: 10, marcos: 15, apoioEducacional: 4, evolucoesEducacionais: 25,
    conceitoAcompanha: 14, conceitoNaoAcompanha: 2,
    internacoes: 0, medicamentosSaidos: 61, notasCentavos: 89_70 * 10, notasSemValor: 0,
    lanches: 470, cestas: 3, reunioes: 4, acompanhamentosAprovados: 15,
    acompanhamentosAbertos: 1, relatorios: 6, atasFechadas: 30, atasComPendencia: 0,
    ocorrencias: 4, ocorrenciasRestritas: 0, pessoasNaEscala: 10 },
  { id: 'h5', codigo: 'ARM1', nome: 'Acolhimento Republicano Masculino 1',
    acolhidos: 12, capacidade: 15, entradas: 1, saidas: 2,
    passouDeAno: 6, marcos: 11, apoioEducacional: 7, evolucoesEducacionais: 14,
    conceitoAcompanha: 12, conceitoNaoAcompanha: 1,
    internacoes: 2, medicamentosSaidos: 110, notasCentavos: 176_50 * 10, notasSemValor: 3,
    lanches: 390, cestas: 4, reunioes: 3, acompanhamentosAprovados: 9,
    acompanhamentosAbertos: 4, relatorios: 3, atasFechadas: 26, atasComPendencia: 3,
    ocorrencias: 11, ocorrenciasRestritas: 3, pessoasNaEscala: 7 },
  { id: 'h6', codigo: 'ARM2', nome: 'Acolhimento Republicano Masculino 2',
    acolhidos: 14, capacidade: 15, entradas: 2, saidas: 1,
    passouDeAno: 8, marcos: 10, apoioEducacional: 5, evolucoesEducacionais: 16,
    conceitoAcompanha: 14, conceitoNaoAcompanha: 1,
    internacoes: 1, medicamentosSaidos: 73, notasCentavos: 121_30 * 10, notasSemValor: 0,
    lanches: 430, cestas: 3, reunioes: 4, acompanhamentosAprovados: 12,
    acompanhamentosAbertos: 2, relatorios: 4, atasFechadas: 29, atasComPendencia: 1,
    ocorrencias: 5, ocorrenciasRestritas: 1, pessoasNaEscala: 8 },
  { id: 'h7', codigo: 'ARM3', nome: 'Acolhimento Republicano Masculino 3',
    acolhidos: 15, capacidade: 15, entradas: 4, saidas: 2,
    passouDeAno: 5, marcos: 7, apoioEducacional: 8, evolucoesEducacionais: 9,
    conceitoAcompanha: 10, conceitoNaoAcompanha: 2,
    internacoes: 2, medicamentosSaidos: 132, notasCentavos: 198_00 * 10, notasSemValor: 4,
    lanches: 455, cestas: 6, reunioes: 1, acompanhamentosAprovados: 7,
    acompanhamentosAbertos: 9, relatorios: 2, atasFechadas: 21, atasComPendencia: 8,
    ocorrencias: 17, ocorrenciasRestritas: 5, pessoasNaEscala: 7 },
  { id: 'h8', codigo: 'ARM4', nome: 'Acolhimento Republicano Masculino 4',
    acolhidos: 13, capacidade: 15, entradas: 1, saidas: 1,
    passouDeAno: 9, marcos: 13, apoioEducacional: 3, evolucoesEducacionais: 20,
    conceitoAcompanha: 16, conceitoNaoAcompanha: 1,
    internacoes: 0, medicamentosSaidos: 58, notasCentavos: 94_10 * 10, notasSemValor: 0,
    lanches: 405, cestas: 2, reunioes: 4, acompanhamentosAprovados: 13,
    acompanhamentosAbertos: 1, relatorios: 5, atasFechadas: 30, atasComPendencia: 0,
    ocorrencias: 3, ocorrenciasRestritas: 0, pessoasNaEscala: 9 },
];

/* Os nomes e as vagas das oito como na semente do sistema de verdade (fase 225):
   o painel dizia "Acolhimento Republicano Masculino" com 15 vagas, e a lista
   das unidades dizia "Casa-Lar" com 20. */
for (const m of METRICAS_DAS_CASAS) {
  const c = CASAS_DA_FUNDACAO.find((x) => x.code === m.codigo);
  if (c) { m.nome = c.name; m.capacidade = c.capacidade; m.acolhidos = Math.min(m.acolhidos, c.capacidade); }
}

const TRABALHO_DA_EQUIPE: {
  id: string; userId: string; quando: string; acao: string; codigo: string;
  entidade: string; finalidadeDeclarada?: string;
}[] = [
  { id: 't1', userId: 'u6', quando: emHoras(7, 42), acao: 'Chamada aberta',
    codigo: 'check.open', entidade: 'collective_check' },
  { id: 't2', userId: 'u6', quando: emHoras(8, 5), acao: 'Conferência de mesa registrada',
    codigo: 'check.bulk', entidade: 'collective_check' },
  { id: 't3', userId: 'u6', quando: emHoras(8, 20), acao: 'Dose confirmada',
    codigo: 'medication.confirm', entidade: 'medication_administration' },
  { id: 't4', userId: 'u1', quando: emHoras(9, 10), acao: 'Registro escrito na ATA',
    codigo: 'ata.note', entidade: 'ata_note' },
  { id: 't5', userId: 'u1', quando: emHoras(11, 2), acao: 'Pedido à cozinha registrado',
    codigo: 'kitchen.request', entidade: 'kitchen_request' },
  { id: 't6', userId: 'u2', quando: emHoras(13, 30), acao: 'ATA fechada',
    codigo: 'ata.close', entidade: 'ata' },
  { id: 't7', userId: 'u3', quando: emDias(-1, 15, 20), acao: 'Relatório exportado',
    codigo: 'report.export', entidade: 'report_document',
    finalidadeDeclarada: 'Audiência concentrada de outubro — cópia para a Defensoria.' },
  { id: 't8', userId: 'u3', quando: emDias(-2, 10, 5), acao: 'Anexo de ocorrência aberto',
    codigo: 'incident.attachment_open', entidade: 'incident_attachment',
    finalidadeDeclarada: 'Conferir a orientação da consulta antes da reunião de equipe.' },
  { id: 't9', userId: 'u7', quando: emDias(-3, 19, 40), acao: 'Evolução educacional escrita',
    codigo: 'education.evolution', entidade: 'education_evolution' },
  { id: 't10', userId: 'u1', quando: emDias(-4, 21, 15), acao: 'Passagem de plantão assinada',
    codigo: 'handover.sign', entidade: 'handover' },
];

/**
 * QUEM CADA CARGO É, no seletor "Ver como".
 *
 * Existe porque trocar de cargo tem de trocar de PESSOA: metade do sistema
 * pergunta "isto é seu?" — a cobrança de relato, a passagem que só o autor
 * assina, o cofre que é por pessoa, a dose que só quem administrou confirma.
 * Com a pessoa parada, todas essas perguntas respondiam "sim" para qualquer
 * cargo, e a demonstração ficava mais permissiva que o sistema.
 *
 * A COORDENAÇÃO é o Marcelo de propósito: é o cargo dele, e o protótipo é
 * aberto no nome dele. Nos outros cargos ele vê com os olhos de outra pessoa,
 * e o nome no alto da tela diz de quem são.
 *
 * A cozinha continua aqui, como no `role_code`: o cargo saiu do seletor na
 * fase 83, não do banco.
 */
const PESSOA_DO_CARGO: Record<string, { id: string; fullName: string; role: string; senha: string | null }> = {
  /* O Marcelo é a Subgerência (plano de 06/11, fase 299); a coordenação de uma casa é a
     Carla, da Casa 03. */
  coordenacao_geral: USUARIOS['mbarbosa@paodospobres.com.br'],
  coordenador: USUARIOS['coord.ai3@paodospobres.dev'],
  educador: USUARIOS['educador.ai3@paodospobres.dev'],
  lider_diurno: USUARIOS['lider.ai3@paodospobres.dev'],
  equipe_tecnica: USUARIOS['tecnica.ai3@paodospobres.dev'],
  enfermagem: USUARIOS['enfermagem@paodospobres.dev'],
  lider_noturno_geral: USUARIOS['lider.noturno@paodospobres.dev'],
  cozinha: USUARIOS['cozinha@paodospobres.dev'],
  portaria: USUARIOS['portaria.ai3@paodospobres.dev'],
  gestor_geral: USUARIOS['gestor@paodospobres.dev'],
};

let eu = USUARIOS['educador.ai3@paodospobres.dev'];
/** As sugestões de melhoria deixadas com a Acolhe+AI (fase 192). Fictícias. */
const PALAVRAS_ENSINADAS: { id: string; diz: string; querDizer: string; criadaEm: string; autor: string; cargo: string;
  autorId: string; decisoes: { decisao: string; motivo: string | null; por: string }[] }[] = [];
const SUGESTOES: { id: string; texto: string; tela: string | null; criadaEm: string; casa: string;
  autor: string; cargo: string; autorId: string }[] = [
  { id: 'sug1', texto: 'Seria bom marcar na chamada quem tomou banho antes de dormir, para a passagem da noite.',
    tela: 'Chamada', criadaEm: new Date(Date.now() - 2 * 864e5).toISOString(), casa: 'Casa 03 (piloto)',
    autor: 'Mário Silva', cargo: 'educador', autorId: 'u1' },
  { id: 'sug2', texto: 'Na cozinha, poder repetir o pedido de lanche da semana passada com um toque.',
    tela: 'Cozinha', criadaEm: new Date(Date.now() - 5 * 864e5).toISOString(), casa: 'Casa 03 (piloto)',
    autor: 'Lúcia Amaral', cargo: 'lider_diurno', autorId: 'u2' },
];
/**
 * AVISOS (§19). O texto diz que existe algo e onde continuar — nunca repete o
 * conteúdo: a notificação chega na tela de bloqueio do aparelho da casa, que
 * fica em cima da mesa.
 */
/**
 * Os aniversários (fase 98). A data sai do PERFIL, como no servidor — não há
 * cadastro novo. A ciência vive só enquanto a demonstração estiver aberta.
 */
const CIENTES: Record<string, { por: string; em: string }> = {};

function aniversariantes(dias: number) {
  const hoje = new Date(isoNaInstituicao(HOJE));
  return todosKids().map((k) => {
    const [, m, d] = String(k.nascimento).split('-').map(Number);
    /* 29/02 em ano comum cai em 28/02, como a função do banco. */
    const dia = m === 2 && d === 29 ? 28 : d;
    let proximo = new Date(Date.UTC(hoje.getUTCFullYear(), m - 1, dia, 12));
    if (proximo < hoje) proximo = new Date(Date.UTC(hoje.getUTCFullYear() + 1, m - 1, dia, 12));
    const faltam = Math.round((proximo.getTime() - hoje.getTime()) / 86400000);
    const c = CIENTES[k.id];
    return {
      personId: k.id, nome: k.nome, dia: proximo.toISOString().slice(0, 10),
      idadeQueFaz: proximo.getUTCFullYear() - Number(String(k.nascimento).slice(0, 4)),
      faltam,
      quando: faltam === 0 ? 'hoje' : faltam === 1 ? 'amanhã' : `em ${faltam} dias`,
      ciente: !!c, cientePor: c?.por ?? null, cienteEm: c?.em ?? null,
    };
  }).filter((a) => a.faltam <= dias).sort((a, z) => a.faltam - z.faltam);
}

const ESCREVE_ESTATUTO = ['coordenador', 'gestor_geral'];
const PUBLICO_ESTATUTO: Record<string, string> = {
  todos: 'Todos', equipe: 'Equipe', acolhidos: 'Crianças e adolescentes',
};
/** O protótipo abre com o estatuto escrito: bloco vazio esconde a entrega (§6.14). */
const ESTATUTO: {
  id: string; texto: string; publico: string; desde: string; daInstituicao: boolean;
  situacao: 'vigente' | 'revogada' | 'substituida';
  motivoDaSituacao: string | null; mudadaPor: string | null; substitui: string | null;
  por: string; em: string;
}[] = [
  { id: 'es1', texto: 'Nenhuma criança é chamada por apelido que ela não escolheu.',
    publico: 'todos', desde: '2026-03-02', daInstituicao: true, situacao: 'vigente',
    motivoDaSituacao: null, mudadaPor: null, substitui: null,
    por: 'Gestor Geral', em: emHoras(10, 0) },
  { id: 'es2', texto: 'Ninguém entra no quarto sem bater — inclusive quem trabalha na casa.',
    publico: 'todos', desde: '2026-04-15', daInstituicao: false, situacao: 'vigente',
    motivoDaSituacao: null, mudadaPor: null, substitui: null,
    por: 'Carla Menezes', em: emHoras(10, 0) },
  { id: 'es3', texto: 'O silêncio no corredor começa às 22h, para quem dorme cedo.',
    publico: 'acolhidos', desde: '2026-04-15', daInstituicao: false, situacao: 'vigente',
    motivoDaSituacao: null, mudadaPor: null, substitui: null,
    por: 'Carla Menezes', em: emHoras(10, 0) },
  { id: 'es4', texto: 'Não se fala do processo judicial da criança na frente dela.',
    publico: 'equipe', desde: '2026-03-02', daInstituicao: false, situacao: 'vigente',
    motivoDaSituacao: null, mudadaPor: null, substitui: null,
    por: 'Carla Menezes', em: emHoras(10, 0) },
  { id: 'es5', texto: 'A TV da sala desliga às 21h nos dias de aula.',
    publico: 'acolhidos', desde: '2026-02-10', daInstituicao: false, situacao: 'substituida',
    motivoDaSituacao: null, mudadaPor: 'Carla Menezes', substitui: null,
    por: 'Carla Menezes', em: emHoras(10, 0) },
];

function regrasParaTela() {
  return ESTATUTO.slice()
    .sort((a, z) => Number(z.situacao === 'vigente') - Number(a.situacao === 'vigente'))
    .map((r) => ({
      ...r,
      publicoRotulo: PUBLICO_ESTATUTO[r.publico],
      origem: r.daInstituicao ? 'Regra da instituição' : 'Regra desta casa',
      aindaNaoVale: r.situacao === 'vigente' && r.desde > HOJE,
    }));
}

const RESPONDE_PAUTA = ['equipe_tecnica', 'coordenador',
  'lider_diurno', 'lider_noturno_geral'];
const DESFECHO_PAUTA: Record<string, string> = {
  aceita: 'entra na pauta', recusada: 'não entra', adiada: 'fica para depois',
};
/**
 * O protótipo abre com uma proposta ESPERANDO resposta e uma já respondida com
 * não — é a metade do pedido que mais importa ver (fase 94). Sem dado aqui, a
 * seção nasceria vazia e o Marcelo não veria a entrega (§6.14).
 */
const PAUTAS: {
  id: string; texto: string; contexto: string | null;
  situacao: 'proposta' | 'aceita' | 'recusada' | 'adiada';
  resposta: string | null; respondidaPor: string | null; respondidaEm: string | null;
  por: string; porId: string; em: string;
}[] = [
  { id: 'pa1',
    texto: 'A troca de turno às 19h está atropelando o jantar das crianças menores.',
    contexto: 'Na quarta e na quinta as menores comeram às 20h30.',
    situacao: 'proposta', resposta: null, respondidaPor: null, respondidaEm: null,
    por: 'Tainá Souza', porId: 'u3', em: emHoras(9, 10) },
  { id: 'pa2',
    texto: 'Rever quem acompanha as idas ao dentista às terças de manhã.',
    contexto: null,
    situacao: 'recusada',
    resposta: 'Isto é assunto da escala, e já está sendo tratado com a subgerência. '
      + 'Volto com a resposta na reunião do mês que vem.',
    respondidaPor: 'Equipe técnica', respondidaEm: emHoras(14, 0),
    /* Proposta ONTEM: `emHoras` é hora do dia, não horas atrás — 30 ali gerava
       uma data inválida, e a página inteira não subia (fase 94). */
    por: 'Nélio Fontes', porId: 'u8', em: haMinutos(26 * 60) },
];

const AVISOS = [
  { id: 'n1', titulo: 'ATA fechada com assinatura pendente',
    texto: '1 passagem não assinada no plantão de ontem. A ATA foi fechada com pendência registrada.',
    prioridade: 'alta', entidade: 'ata', entidadeId: 'a1',
    lida: false, ciente: false, em: emHoras(19, 40) },
  { id: 'n2', titulo: 'Ocorrência aguardando revisão técnica',
    texto: 'A etapa operacional foi encerrada. A validação técnica ainda é necessária para fechar.',
    prioridade: 'critica', entidade: 'incident_review', entidadeId: 'o2',
    lida: false, ciente: false, em: emHoras(9, 5) },
  { id: 'n3', titulo: 'Dose sem confirmação há mais de 30 minutos',
    texto: 'Uma dose prevista continua aguardando confirmação. O sistema não conclui por ninguém.',
    prioridade: 'alta', entidade: 'medication_administration', entidadeId: 'd2',
    lida: false, ciente: false, em: emHoras(16, 35) },
  { id: 'n4', titulo: 'Documento não chegou ao arquivo',
    texto: 'Terceira tentativa de envio ao Drive falhou. O documento continua íntegro no sistema.',
    prioridade: 'alta', entidade: 'archive', entidadeId: 'a4',
    lida: true, ciente: false, em: emHoras(7, 10) },
  { id: 'n5', titulo: 'Compromisso marcado para a casa',
    texto: 'Fonoaudiologia da Lara às 15h, na Clínica do Bairro. Responsável designado.',
    prioridade: 'normal', entidade: 'activity', entidadeId: 'c1',
    lida: true, ciente: true, em: emHoras(8, 0) },
  /* O PIA que está chegando (fase 178, decisão de 28/09): trinta dias antes, por
     criança, à técnica e à coordenação. A data é a validade do último PIA. */
  { id: 'n6', titulo: `O PIA de Alice vence em ${new Date(Date.now() + 18 * 864e5).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' })}`,
    texto: 'O próximo PIA de Alice está previsto para daqui a dezoito dias. O plano está no dossiê da criança, na parte restrita.',
    prioridade: 'normal', entidade: 'pia', entidadeId: 'pia1',
    lida: false, ciente: false, em: emHoras(5, 0) },
  /* A caderneta de vacinação que está vencendo (fase 191, decisão de 08/10):
     quinze dias antes, à Enfermagem e à técnica e coordenação. A receita avisa
     dez dias antes, do mesmo jeito. O aviso não diz a vacina nem o remédio. */
  { id: 'n6b', titulo: `A caderneta de vacinação de Lara vence em ${new Date(Date.now() + 12 * 864e5).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' })}`,
    texto: 'A caderneta de vacinação de Lara vence daqui a doze dias. O documento está no dossiê da criança.',
    prioridade: 'normal', entidade: 'document', entidadeId: 'cad1',
    lida: false, ciente: false, em: emHoras(5, 0) },
  /* A meia hora antes do fim do plantão (fase 180, decisão de 30/09): quem não
     assinou recebe o próprio aviso, e o líder do turno um só, com os nomes. */
  { id: 'n7', titulo: 'Passagens ainda não assinadas na AI3',
    texto: 'O plantão diurno da Casa 03 (piloto) termina às 20:00. Ainda não assinaram a passagem: Mário Silva.',
    prioridade: 'normal', entidade: 'shift_fim_aviso', entidadeId: 'fim1',
    lida: false, ciente: false, em: emHoras(19, 30) },
];

/**
 * RELATOS INDEPENDENTES (§12.2) — as sete opções e o que já foi escrito.
 *
 * A narrativa pessoal (`restrito`) não circula pelo plantão: abrem a equipe
 * técnica, a coordenação e o líder do turno. Educador e enfermagem só veem o
 * próprio — e a tela DIZ isso, em vez de mostrar uma lista curta sem explicar.
 */
const OPCOES_TESTEMUNHO = [
  { code: 'presenciei_integralmente', label: 'Presenciei integralmente', pendente: false },
  { code: 'presenciei_parcialmente', label: 'Presenciei parcialmente', pendente: false },
  { code: 'nao_presenciei', label: 'Não presenciei', pendente: false },
  { code: 'soube_depois', label: 'Soube depois', pendente: false },
  { code: 'intervim', label: 'Intervim', pendente: false },
  { code: 'sem_informacao_adicional', label: 'Sem informação adicional', pendente: false },
  { code: 'preciso_complementar', label: 'Preciso complementar', pendente: true },
];
const RELATOS: RelatoMock[] = [
  { id: 'r1', entity: 'incident', entityId: 'o1', autor: 'Joana Lima', autorId: 'u6',
    testemunho: 'Presenciei parcialmente', codigoTestemunho: 'presenciei_parcialmente',
    relato: 'Por volta das 21h40 vi o portão dos fundos aberto e o Kauã não estava na sala. '
      + 'Avisei o Líder Noturno Geral na hora e conferi os quartos.',
    restrito: false, quando: emHoras(21, 45), personId: 'p10' },
  { id: 'r2', entity: 'incident', entityId: 'o1', autor: 'Nélio Fontes', autorId: 'u8',
    testemunho: 'Intervim', codigoTestemunho: 'intervim',
    relato: 'Recebi o aviso às 21h45 e segui o protocolo da casa. O acolhido retornou às '
      + '23h15, acompanhado, sem lesão referida.',
    restrito: false, quando: emHoras(23, 20), personId: 'p10' },
  // Narrativa pessoal (§26.2 #11): fala do que a pessoa sentiu. Não circula
  // pelo plantão — a equipe técnica, a coordenação e o líder do turno abrem;
  // o colega educador não. Está aqui no protótipo justamente para que a
  // diferença apareça na demonstração, e não só no texto da tela.
  { id: 'r3', entity: 'incident', entityId: 'o1', autor: 'Tainá Souza', autorId: 'u7',
    testemunho: 'Presenciei parcialmente', codigoTestemunho: 'presenciei_parcialmente',
    relato: 'Estava sozinha com os outros seis quando percebi a ausência. Fiquei com medo '
      + 'de sair para procurar e deixar a casa, e por isso chamei antes de ir.',
    restrito: true, quando: emHoras(21, 50), personId: 'p10' },
  /*
   * O SEGUNDO RESTRITO SOBRE A MESMA CRIANÇA (fase 136).
   *
   * Ele existe por causa da decisão de 21/09 — *"gestor abrir o que quiser"*.
   * Com UM relato restrito só, o protótipo mostrava a porta e não mostrava a
   * ESCOLHA, que é a coisa que a decisão desenha: ele abre uma, lê, e para quando
   * achar o que procurava. É o §6.19 pela sexta vez — o caso que a decisão cria
   * nasceria invisível no único arquivo que o Marcelo abre.
   *
   * De outro autor e de outro dia, de propósito: a lista de portas não diz nem
   * autor nem data, e tem de continuar não dizendo com dois.
   */
  { id: 'r4', entity: 'incident', entityId: 'o1', autor: 'Tatiane Moraes',
    autorId: 'u3',
    testemunho: 'Soube depois', codigoTestemunho: 'soube_depois',
    relato: 'Conversei com ele no dia seguinte. Contou que saiu porque combinou de encontrar '
      + 'a irmã, e que não pediu autorização por achar que seria negada. Chorou ao falar da '
      + 'irmã e pediu para que ninguém da casa soubesse.',
    restrito: true, quando: emDias(-1, 15, 30), personId: 'p10' },
];
function relatosDe(entity: string, entityId: string) {
  const ladoALado = ['equipe_tecnica', 'coordenador', 'lider_diurno', 'lider_noturno_geral']
    .includes(eu.role);
  const meus = RELATOS.filter((r) => r.entity === entity && r.entityId === entityId
    && (ladoALado || !r.restrito || r.autorId === eu.id));
  return {
    modo: ladoALado ? 'lado_a_lado' : 'restrito_ao_proprio',
    nota: ladoALado
      ? 'Todos os relatos deste fato, na ordem em que aconteceram. Nenhum foi alterado.'
      : 'Você vê o seu relato e os registros abertos à equipe. Narrativas pessoais de '
        + 'colegas não são exibidas.',
    relatos: meus
      .sort((a, b2) => a.quando.localeCompare(b2.quando))
      .map((r) => ({
        id: r.id, autor: r.autor, meu: r.autorId === eu.id,
        testemunho: r.testemunho, codigoTestemunho: r.codigoTestemunho,
        relato: r.relato, restrito: r.restrito, acolhidoId: r.personId,
        quando: r.quando, registradoEm: r.quando, complementaId: null,
      })),
  };
}

/** Prescrições em rascunho — no protótipo, enquanto a página está aberta. */
const RASCUNHOS = new Map<string, {
  medicamento: string; dose: string; via: string; tipo: string; personId: string;
  horarios: string[]; condicaoUso: string | null;
  /** A data do papel do médico (fase 140). */
  prescritaEm?: string | null;
}>();

/** Quem foi desativado no protótipo — some da escala, nunca do histórico. */
const DESATIVADOS = new Set<string>();

/** Os setores do §5, na ordem da casa para fora — como em `staff.service.ts`. */
const TIPOS_SETOR = [
  { code: 'educador', label: 'Educador social', transversal: false,
    descricao: 'Plantão, rotina, chamadas e passagem individual' },
  { code: 'lider_diurno', label: 'Líder Diurno', transversal: false,
    descricao: 'Conduz o plantão diurno e fecha a ATA da casa' },
  { code: 'equipe_tecnica', label: 'Equipe técnica', transversal: false,
    descricao: 'Perfil do acolhido, acompanhamentos e revisão técnica' },
  { code: 'cozinha', label: 'Cozinha', transversal: false,
    descricao: 'Somente o relatório de restrições alimentares' },
  { code: 'portaria', label: 'Portaria', transversal: false,
    descricao: 'Somente quem pode visitar hoje, e a entrada e a saída das visitas, sem acesso a perfil' },
  { code: 'enfermagem', label: 'Enfermagem', transversal: true,
    descricao: 'Saúde das oito casas' },
  { code: 'lider_noturno_geral', label: 'Líder Noturno Geral', transversal: true,
    descricao: 'Plantão noturno das oito casas e ATA Geral Noturna' },
  { code: 'coordenador', label: 'Coordenação', transversal: false,
    descricao: 'Equipe da casa, aprovações, transferências e cofre' },
  { code: 'gestor_geral', label: 'Gestor Geral', transversal: true,
    descricao: 'Escopo institucional; abre uma casa por vez, com auditoria' },
];

/* Quem alcança todas as casas, e quem pode criar ou alterar conta que alcança todas: o
   Gestor Geral e a Subgerência (identity/1681 a 1683, decisão de 08/11). */
function cargoDeTodasAsCasas(cargo?: string | null): boolean {
  return !!cargo && (TIPOS_SETOR.find((t) => t.code === cargo)?.transversal ?? false);
}
function alcancoTodasAsCasas(eu: { id: string; role: string }): boolean {
  return eu.role === 'gestor_geral' || TODAS_AS_CASAS.has(eu.id);
}
/* A conta já atende todas as casas: pelo cargo, ou pela marca da Subgerência, que é
   coordenador (o `app_conta_de_toda_a_instituicao` do banco faz as duas perguntas). */
function contaDeTodasAsCasas(id: string): boolean {
  if (TODAS_AS_CASAS.has(id)) return true;
  const membro = EQUIPE_CASA.find((m) => m.id === id);
  return cargoDeTodasAsCasas(membro?.cargo ?? Object.values(USUARIOS).find((u) => u.id === id)?.role);
}

/**
 * As ações de cada linha — e a diferença que o protótipo escondia.
 *
 * Até 08/09/2026 esta função devolvia `activity.record` para TUDO, inclusive
 * para dose de medicamento. O servidor nunca fez isso: o provedor de linha do
 * tempo do módulo `medications` manda `medication.confirm`. O protótipo, com a
 * ação errada, mostrava "Concluí" e "Não aconteceu" em cima de uma dose — dois
 * botões que registram ATIVIDADE, não dose — e assim escondia o defeito que a
 * fase 75 encontrou do outro lado: a tela do Dia não sabia o que fazer com
 * `medication.confirm` e não desenhava botão nenhum.
 *
 * Aqui as duas regras do 0930 valem inteiras: a dose exclusiva não oferece
 * botão a quem não é Enfermagem, e o motivo vai escrito na linha.
 */
/**
 * A NOTA da linha — onde o educador lê que aquela dose não é com ele.
 *
 * Espelha `medications.timeline.ts`: some o botão, fica o motivo. Sumir os
 * dois deixaria a dose muda na tela, e às 22h ninguém adivinha por que não há
 * o que apertar.
 */
function notaDaLinha(e: Ev, papel: string): string | null {
  if (e.kind === 'medicamento') {
    const exc = excecaoDaDose(e.title.split(' — ')[0]);
    if (exc.soEnfermagem && papel !== 'enfermagem') {
      return `Só a Enfermagem administra${exc.motivoSoEnfermagem ? ` — ${exc.motivoSoEnfermagem}` : ''}`;
    }
  }
  return e.note ?? null;
}

const acoes = (e: Ev, papel: string) => {
  if (e.kind === 'medicamento') {
    if (e.state !== 'Aguardando confirmação') return [];
    const exc = excecaoDaDose(e.title.split(' — ')[0]);
    if (exc.soEnfermagem && papel !== 'enfermagem') return [];
    if (!['enfermagem', 'educador', 'lider_diurno'].includes(papel)) return [];
    return [{ command: 'medication.confirm', label: 'Confirmar dose' }];
  }
  /* A ação DECLARADA no evento manda. Até 09/09/2026 esta função sobrescrevia
     tudo pelo estado, e com isso o protótipo perdia o "Estou ciente" da
     atividade designada e não tinha como mostrar as ações que levam a outra
     tela — que é justamente o que a fase 75 encontrou faltando no aplicativo. */
  if (e.actions) return e.actions;
  const final = ['Concluída no horário', 'Concluída com atraso', 'Reagendada',
    'Cancelada externamente', 'Recusada pelo acolhido', 'Não realizada — saúde',
    'Não realizada — ausência profissional', 'Não realizada — transporte',
    'Não realizada — decisão institucional', 'Não aplicável'].includes(e.state);
  if (final) return [];
  /* As duas do servidor (`activities.timeline`): registrar o resultado e
     pedir substituição. A segunda é de QUALQUER pessoa do turno — quem vai
     sair mais cedo é quem sabe que vai. */
  return [
    { command: 'activity.record', label: 'Registrar' },
    { command: 'activity.substitution', label: 'Pedir substituição' },
  ];
};

/* JÁ FOI FEITO (fase 273): o mesmo que o servidor manda em `feito`, aqui lido do
   estado da linha, que é o rótulo que o servidor escreve. Recusa, não realizada,
   cancelada e reagendada não são feito. */
const ESTADO_FEITO = /^(Concluída no horário|Concluída com atraso|Administrado no horário|Chamada confirmada|ATA fechada)$|^Dada (às|fora do horário)/;
const comFeito = <T extends { state: string }>(e: T) => ({ ...e, feito: ESTADO_FEITO.test(e.state) });

/**
 * AS CHAMADAS NA LINHA DO DIA, lidas das chamadas (fase 320). A linha era escrita à
 * mão (Almoço às 12:00, 4 de 12) e a tela da Chamada dizia outra coisa (11:30, 2 de
 * 14). Agora sai das mesmas chamadas, com a conta e a frase do servidor
 * (`checks.timeline.ts`).
 */
/**
 * O QUE AINDA ESTÁ MARCADO PARA UMA CRIANÇA (fase 401), como a `app_compromissos_da_saida`
 * (1808): cada compromisso dela daqui para a frente, com a próxima data que não foi desmarcada.
 */
function marcadosParaAFrente(personId: string) {
  const agora = new Date().toISOString();
  const passo = (n: number) => {
    const d = new Date(`${HOJE}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const ainda = (dia: string, c: Compromisso) =>
    new Date(isoNaInstituicao(dia, c.horaSaida ?? c.hora)).toISOString() > agora;
  return COMPROMISSOS.filter((c) => c.personId === personId && (!c.fim || ainda(c.fim, c))).map((c) => {
    let proxima: string | null = null;
    for (let n = 0; n <= 400 && !proxima; n++) {
      const dia = passo(n);
      if (dia < c.inicio || (c.fim && dia > c.fim) || !ainda(dia, c) || DESMARCADAS.has(`${c.id}:${dia}`)) continue;
      const semana = new Date(`${dia}T12:00:00Z`).getUTCDay();
      if (c.recorrencia === 'diaria' || (c.recorrencia === 'unica' && dia === c.inicio)
        || (['semanal', 'quinzenal'].includes(c.recorrencia) && c.diasSemana.includes(semana))
        || (c.recorrencia === 'mensal' && dia.slice(8) === c.inicio.slice(8))) proxima = dia;
    }
    return { id: c.id, origem: 'compromisso' as const, tipo: c.tipo, titulo: c.titulo, local: c.local, proxima,
      hora: c.hora, recorrencia: c.recorrencia, ate: c.recorrencia === 'unica' ? c.inicio : c.fim,
      responsavel: c.responsavelModo === 'pessoa' ? c.responsavelNome : null };
  }).sort((a, z) => String(a.proxima ?? '9').localeCompare(String(z.proxima ?? '9')) || a.hora.localeCompare(z.hora));
}

function linhaComChamadas(): Ev[] {
  const chamadas: Ev[] = CHAMADAS.map((k) => {
    const pendente = k.status !== 'confirmada';
    const esperados = todosKids().filter((p) =>
      (!estaInternado(p.id) && !estaComAFamilia(p.id)) || k.resultados[p.id]).length;
    const conferidos = Object.keys(k.resultados).length;
    const faltam = esperados - conferidos;
    return {
      id: `check:${k.id}`, source: 'chamada', at: k.horario,
      kind: k.tipo === 'alimentacao' ? 'refeicao' : 'chamada',
      title: k.titulo, personId: null, personName: null,
      state: pendente ? textoDaChamadaAberta(conferidos, esperados) : 'Chamada confirmada',
      severity: pendente && faltam > 0 ? 'atencao' : 'normal',
      note: pendente && faltam > 0 ? textoDoQueFaltaNaChamada(faltam) : undefined,
      actions: pendente ? [{ command: 'check.open', label: 'Abrir chamada' }] : [],
    } as Ev;
  });
  /* Passar para outra pessoa: só para quem decide aquela atividade (fase 393), como o servidor. */
  const passaAdiante = (e: Ev): Ev => (e.id.startsWith('activity:') && e.actions?.some((a) => a.command === 'activity.record')
    && decideSubstituicao(e.at, eu.role)
    ? { ...e, actions: [...e.actions, { command: 'activity.delegate', label: 'Passar para outra pessoa' }] } : e);
  /* A atividade de quem saiu do acolhimento não fica cobrada no Dia (fase 401). */
  const deQuemSaiu = (e: Ev): Ev => (e.id.startsWith('activity:') && e.personId && e.actions?.length
    && ACERVO.some((x) => x.kid.id === e.personId)
    ? { ...e, actions: [], severity: 'normal', state: 'Cancelada: a criança saiu do acolhimento' } : e);
  return [...LINHA.filter((e) => !e.id.startsWith('check:')).map(deQuemSaiu).map(passaAdiante), ...chamadas]
    .sort((a, b) => a.at.localeCompare(b.at));
}

let LINHA: Ev[] = [
  { id: 'activity:a1', source: 'rotina', at: emHoras(7, 0), kind: 'rotina', title: 'Despertar e higiene',
    personId: null, personName: null, state: 'Concluída no horário', severity: 'normal' },
  { id: 'activity:a2', source: 'rotina', at: emHoras(7, 30), kind: 'refeicao', title: 'Café da manhã',
    personId: null, personName: null, state: 'Concluída no horário', severity: 'normal' },
  /* O ID DA LINHA CARREGA O ID DA DOSE, como no servidor (`dose:<uuid>`): a
     tela do Dia busca a dose na grade por ele para abrir a folha com a
     alergia e a via. Com um id inventado ('m1'), a folha não abriria. */
  { id: 'medication:d1', source: 'medicamento', at: emHoras(8, 30), kind: 'medicamento',
    title: 'Colírio lubrificante — 1 gota em cada olho', personId: 'p11', personName: 'Lara',
    state: 'Aguardando confirmação', severity: 'atencao' },
  { id: 'activity:a3', source: 'rotina', at: emHoras(8, 0), kind: 'saida', title: 'Saída para a escola',
    personId: null, personName: null, state: 'Concluída no horário', severity: 'normal' },
  { id: 'activity:a4', source: 'agenda', at: emHoras(11, 30), kind: 'refeicao', title: 'Almoço',
    personId: null, personName: null, state: 'Concluída no horário', severity: 'normal' },
  { id: 'activity:a5', source: 'agenda', at: emHoras(15, 0), kind: 'saida',
    title: 'Fonoaudiologia — Clínica do Bairro', personId: 'p11', personName: 'Lara',
    state: 'Agendada', severity: 'normal', responsible: 'Mário Silva',
    actions: [{ command: 'activity.acknowledge', label: 'Estou ciente' },
              { command: 'activity.record', label: 'Registrar' }] },
  { id: 'activity:a6', source: 'agenda', at: emHoras(16, 0), kind: 'atividade',
    title: 'Reforço escolar', personId: null, personName: null, state: 'Agendada',
    severity: 'normal', actions: [{ command: 'activity.record', label: 'Registrar' }] },
  { id: 'medication:d4', source: 'medicamento', at: emHoras(16, 0), kind: 'medicamento',
    title: 'Amoxicilina 250 mg/5 mL — 5 mL', personId: 'p02', personName: 'Bruno',
    state: 'Aguardando confirmação', severity: 'critico' },
  { id: 'activity:a7', source: 'rotina', at: emHoras(18, 30), kind: 'refeicao', title: 'Janta',
    personId: null, personName: null, state: 'Agendada', severity: 'normal',
    actions: [{ command: 'activity.record', label: 'Registrar' }] },
  /*
   * OS EVENTOS QUE LEVAM A OUTRA TELA.
   *
   * O servidor monta a linha do tempo com seis módulos, e quatro deles mandam
   * ação de NAVEGAÇÃO. O protótipo não tinha nenhum evento desses, e por isso
   * não mostrava — nem denunciava — que a tela do Dia não sabia atendê-los.
   */
  { id: 'shift:s1', source: 'plantao', at: emHoras(7, 0), kind: 'plantao',
    title: 'Plantão diurno', personId: null, personName: null,
    state: 'Plantão aberto, 1 passagem assinada', severity: 'normal',
    note: 'Cada profissional assina a própria passagem.',
    actions: [{ command: 'handover.sign', label: 'Assinar minha passagem' }] },
  { id: 'shift:s0', source: 'plantao', at: emHoras(19, 0), kind: 'plantao',
    title: 'Plantão noturno', personId: null, personName: null,
    state: 'ATA fechada', severity: 'normal',
    actions: [{ command: 'ata.view', label: 'Ver ATA' }] },
  { id: 'incident:o2', source: 'ocorrencia', at: emHoras(10, 15), kind: 'ocorrencia',
    title: 'Erro de medicamento', personId: 'p02', personName: 'Bruno',
    state: 'Aguardando revisão técnica', severity: 'critico',
    actions: [{ command: 'incident.open', label: 'Abrir ocorrência' }] },
  /* A dose das 22h da Gabi: a que a Enfermagem já não está na casa para dar, e
     que mesmo assim não é do educador. O protótipo precisa desse estado — é
     ele que a coordenação vai olhar antes de marcar a exceção de verdade. */
  { id: 'medication:d6', source: 'medicamento', at: emHoras(22, 0), kind: 'medicamento',
    title: 'Insulina NPH — 8 unidades', personId: 'p07', personName: 'Gabi',
    state: 'Aguardando confirmação', severity: 'atencao' },
  { id: 'activity:a8', source: 'rotina', at: emHoras(20, 30), kind: 'rotina', title: 'Rotina de dormir',
    personId: null, personName: null, state: 'Agendada', severity: 'normal',
    actions: [{ command: 'activity.record', label: 'Registrar' }] },
];

/*
 * As OPÇÕES por tipo de chamada, nos códigos do servidor (`checks.service`).
 *
 * A lista antiga tinha "comeu_pouco" e "ausente_sem_autorizacao", que o
 * servidor não conhece — e o `tipo` de uma das chamadas semeadas era
 * "presenca", fora do enum `check_type`. O protótipo mostrava um vocabulário
 * que o sistema recusaria.
 */
const OPCOES_POR_TIPO: Record<string, { code: string; label: string; excecao: boolean }[]> = {
  alimentacao: [
    { code: 'normal', label: 'Normal', excecao: false },
    { code: 'parcial', label: 'Parcial', excecao: true },
    { code: 'recusou', label: 'Recusou', excecao: true },
    { code: 'ausente_externa', label: 'Ausente / atividade externa', excecao: true },
    { code: 'dieta_adaptada', label: 'Dieta adaptada', excecao: false },
    { code: 'desconforto', label: 'Desconforto', excecao: true },
    { code: 'nao_aplicavel', label: 'Não aplicável', excecao: false },
    { code: 'outro', label: 'Outro', excecao: true },
  ],
  escola: [
    { code: 'compareceu', label: 'Compareceu', excecao: false },
    { code: 'atraso', label: 'Atraso', excecao: true },
    { code: 'ausencia_saude', label: 'Ausência por saúde', excecao: true },
    { code: 'transporte', label: 'Transporte', excecao: true },
    { code: 'cancelamento', label: 'Cancelamento', excecao: true },
    { code: 'decisao_institucional', label: 'Decisão institucional', excecao: true },
    { code: 'outro', label: 'Outro', excecao: true },
  ],
  lazer: [
    { code: 'participou', label: 'Participou', excecao: false },
    { code: 'preferiu_nao', label: 'Preferiu não participar', excecao: false },
    { code: 'outra_atividade', label: 'Estava em outra atividade', excecao: false },
    { code: 'doenca', label: 'Doença', excecao: true },
    { code: 'restricao_saude', label: 'Restrição de saúde', excecao: true },
    { code: 'transporte_indisponivel', label: 'Transporte indisponível', excecao: true },
    { code: 'decisao_institucional', label: 'Decisão institucional', excecao: true },
    { code: 'outro', label: 'Outro', excecao: true },
  ],
  chamada_final: [
    { code: 'sem_alteracao', label: 'Sem alteração relevante', excecao: false },
    { code: 'com_registro', label: 'Com registro no plantão', excecao: true },
  ],
};
const opcoesDoTipo = (tipo: string) => OPCOES_POR_TIPO[tipo] ?? OPCOES_POR_TIPO.alimentacao;

/**
 * DE QUEM A CHAMADA TRATA, numa lista só (fase 320), como o `app_efetivo_da_chamada`
 * do servidor: quem está na casa, sem internado nem quem está com a família, mais quem
 * já foi marcado. A conferência de mesa e o fechamento contavam a casa inteira, e
 * marcavam como almoçando a criança que estava com a família.
 */
function efetivoDaChamada(k: Chamada) {
  return todosKids().filter((p) => (!estaInternado(p.id) && !estaComAFamilia(p.id)) || k.resultados[p.id]);
}

/** Os oito tipos do enum `check_type`, com o nome que a casa usa. */
const TIPOS_DE_CHAMADA = [
  { cod: 'acordar', label: 'Acordar', sugestao: 'Acordar' },
  { cod: 'alimentacao', label: 'Refeição', sugestao: 'Refeição' },
  { cod: 'escola', label: 'Escola', sugestao: 'Saída para a escola' },
  { cod: 'banho', label: 'Banho', sugestao: 'Banho' },
  { cod: 'lazer', label: 'Lazer ou atividade', sugestao: 'Atividade de lazer' },
  { cod: 'dormir', label: 'Rotina de dormir', sugestao: 'Rotina de dormir' },
  { cod: 'chamada_final', label: 'Chamada final do turno', sugestao: 'Chamada final do turno' },
  { cod: 'outro', label: 'Outra conferência', sugestao: '' },
];
/** O que não se aplica no cadastro de cada criança (fase 330). */
/** Os encontros e as visitas de cada criança (fase 352), como o servidor (people/1758). */
const ENCONTROS_E_VISITAS: Record<string, { id: string; tipo: string; local: string; orgao: string | null; quem: string;
  dia: string; relato: string; por: string; em: string }[]> = {};
const NAO_SE_APLICA: Record<string, { item: string; motivo: string; por: string; em: string; volta: boolean }[]> = {};
/** Quem concluiu atividade, e quando (fase 330): o ranking conta o trabalho do plantão. */
const ATIVIDADES_CONCLUIDAS: { quem: string; em: string }[] = [];
let CHAMADAS: Chamada[] = [
  { id: 'k1', tipo: 'alimentacao', titulo: 'Café da manhã', status: 'confirmada',
    horario: emHoras(7, 30),
    resultados: Object.fromEntries(KIDS.map((k) => [k.id, { opcao: 'normal', por: 'Joana Lima', em: emHoras(7, 40) }])),
    abertaPor: 'Joana Lima', abertaEm: emHoras(7, 25),
    confirmadaPor: 'Lúcia Amaral', confirmadaEm: emHoras(8, 5) },
  { id: 'k2', tipo: 'alimentacao', titulo: 'Almoço', status: 'aberta', horario: emHoras(11, 30),
    abertaPor: 'Joana Lima', abertaEm: emHoras(11, 25),
    resultados: { p02: { opcao: 'normal', por: 'Joana Lima', em: emHoras(11, 40) },
                  p04: { opcao: 'normal', por: 'Joana Lima', em: emHoras(11, 40) },
                  p11: { opcao: 'parcial', nota: 'Comeu metade e disse que estava sem fome.',
                         por: 'Joana Lima', em: emHoras(11, 45) } } },
  { id: 'k3', tipo: 'alimentacao', titulo: 'Janta', status: 'aberta', horario: emHoras(18, 30),
    resultados: {}, abertaPor: 'Joana Lima', abertaEm: emHoras(18, 25) },
];
let CHAMADAS_DA_CASA: ModeloDeChamada[] = [
  { id: 'mc1', tipo: 'alimentacao', titulo: 'Café da manhã', hora: '07:30', pessoas: 24, cor: 'girassol',
    por: 'Coordenação da casa', desde: emDias(-40, 10, 0) },
  { id: 'mc2', tipo: 'alimentacao', titulo: 'Almoço', hora: '11:30', pessoas: 26, cor: 'tomate',
    por: 'Coordenação da casa', desde: emDias(-40, 10, 0) },
  { id: 'mc3', tipo: 'alimentacao', titulo: 'Lanche da tarde', hora: '15:30', pessoas: 22, cor: 'laranja',
    por: 'Coordenação da casa', desde: emDias(-40, 10, 0) },
  { id: 'mc4', tipo: 'alimentacao', titulo: 'Janta', hora: '18:30', pessoas: 25, cor: 'mar',
    por: 'Lúcia Amaral', desde: emDias(-12, 9, 0) },
  { id: 'mc5', tipo: 'alimentacao', titulo: 'Ceia', hora: '21:00', pessoas: 20, cor: 'lavanda',
    por: 'Lúcia Amaral', desde: emDias(-12, 9, 0) },
];
const DEFINE_CHAMADAS = ['coordenador', 'equipe_tecnica', 'lider_diurno'];
const PRESENCA_ANTERIOR: PresencaAnterior[] = [
  { id: 'pa1', personId: 'p01', tipo: 'alimentacao', titulo: 'Janta',
    quando: emDias(-2, 18, 30), opcao: 'recusou', por: 'Joana Lima',
    nota: 'Recusou o jantar; comeu a fruta depois, na cozinha, com a educadora.' },
  { id: 'pa2', personId: 'p01', tipo: 'escola', titulo: 'Saída para a escola',
    quando: emDias(-3, 7, 10), opcao: 'atraso', por: 'Mário Silva',
    nota: 'O transporte atrasou vinte minutos; a escola foi avisada por telefone.',
    correcoes: [{ antes: 'Ausência por saúde',
                  justificativaAntes: 'Marquei ausência, mas ela foi — chegou atrasada.',
                  eraDe: 'Mário Silva', corrigidoPor: 'Líder Diurno',
                  em: emDias(-3, 9, 40) }] },
  { id: 'pa3', personId: 'p01', tipo: 'alimentacao', titulo: 'Almoço',
    quando: emDias(-5, 11, 30), opcao: 'normal', por: 'Joana Lima', nota: null },
  { id: 'pa4', personId: 'p11', tipo: 'lazer', titulo: 'Tarde no pátio',
    quando: emDias(-1, 15, 0), opcao: 'preferiu_nao', por: 'Joana Lima',
    nota: 'Preferiu ficar lendo na sala; disse que estava cansada.' },
];
const APOIO_EDU: Record<string, ApoioEdu> = {
  p01: {
    personId: 'p01', salaDeRecursos: true,
    motivoDaSala: 'Apoio em leitura e escrita, duas vezes por semana, pedido pela escola.',
    professorDaSala: 'Professora Márcia', servico: 'fono', servicoOutro: null,
    servicoLocal: 'UBS do Bairro', servicoProfissional: 'Fonoaudióloga Beatriz',
    aprendiz: false, modo: null, curso: null, cursoInicio: null, cursoFim: null,
    turno: null, unidade: null, empresa: null, enderecoDaEmpresa: null,
    atualizadoEm: emDias(-12), atualizadoPor: 'Equipe técnica',
  },
};
const EVOLUCOES_EDU: Record<string, { id: string; em: string; texto: string;
                                      por: string; escritoEm: string }[]> = {
  p01: [
    { id: 'ee1', em: emDias(-1).slice(0, 10),
      texto: 'Entregou o trabalho de ciências sem precisar de lembrete. A professora mandou '
        + 'bilhete elogiando a apresentação em grupo.',
      por: 'Joana Lima', escritoEm: emDias(-1) },
    { id: 'ee2', em: emDias(-9).slice(0, 10),
      texto: 'Começou na sala de recursos. Voltou dizendo que gostou da professora e que quer '
        + 'levar o livro dela para casa.',
      por: 'Equipe técnica', escritoEm: emDias(-9) },
  ],
};
const TIPOS_DE_VINCULO_MOCK = [
  { cod: 'educacao_infantil', label: 'Educação infantil' },
  { cod: 'ensino_fundamental', label: 'Ensino fundamental' },
  { cod: 'ensino_medio', label: 'Ensino médio' },
  { cod: 'eja', label: 'EJA' },
  { cod: 'ensino_tecnico', label: 'Ensino técnico' },
  { cod: 'ensino_superior', label: 'Ensino superior' },
  { cod: 'educacao_integral', label: 'Educação integral' },
  { cod: 'scfv', label: 'SCFV' },
  { cod: 'aprendizagem', label: 'Aprendizagem profissional' },
  { cod: 'estagio', label: 'Estágio' },
  { cod: 'curso', label: 'Curso' },
  { cod: 'outro', label: 'Outro' },
];
const TURNOS_DO_VINCULO_MOCK = [
  { cod: 'manha', label: 'Manhã' }, { cod: 'tarde', label: 'Tarde' }, { cod: 'noite', label: 'Noite' },
  { cod: 'integral', label: 'Integral' }, { cod: 'variavel', label: 'Horário variável' },
];
function vinculoMock(v: Partial<VinculoMock> & { id: string; tipo: string; instituicao: string; inicio: string }): VinculoMock {
  return {
    tipoOutro: null, curso: null, serie: null, turma: null, turno: null, dias: [1, 2, 3, 4, 5],
    unidade: null, empresa: null, endereco: null, fimPrevisto: null, encerradoEm: null,
    motivoDoEncerramento: null, criadoPor: 'Equipe técnica', criadoEm: emDias(-60),
    mudadoPor: 'Equipe técnica', mudadoEm: emDias(-60), historico: [], notas: [],
    ...v,
    tipoRotulo: TIPOS_DE_VINCULO_MOCK.find((t) => t.cod === v.tipo)?.label ?? 'Outro',
    turnoRotulo: TURNOS_DO_VINCULO_MOCK.find((t) => t.cod === v.turno)?.label ?? null,
    vigente: !v.encerradoEm,
  };
}
const VINCULOS_EDU: Record<string, VinculoMock[]> = {
  p01: [
    vinculoMock({ id: 've1', tipo: 'educacao_infantil', instituicao: 'EMEI Pequeno Príncipe',
      turno: 'tarde', inicio: '2023-02-06', fimPrevisto: '2024-12-13', encerradoEm: '2024-12-13',
      motivoDoEncerramento: 'Concluiu a educação infantil e foi para o primeiro ano.' }),
    vinculoMock({ id: 've2', tipo: 'ensino_fundamental', instituicao: 'EMEF Jardim das Acácias',
      serie: '2º ano', turma: '21', turno: 'manha', inicio: '2025-02-17', fimPrevisto: '2026-12-18',
      endereco: 'Rua das Acácias, 120, Partenon',
      notas: [
        { id: 'vn1', periodo: '2º trimestre de 2026', disciplina: 'Língua Portuguesa', nota: 'Satisfatório',
          observacao: 'A professora destacou a leitura em voz alta.', corrigeUmaAnterior: false,
          substituida: false, em: emDias(-20), por: 'Equipe técnica' },
        { id: 'vn2', periodo: '2º trimestre de 2026', disciplina: 'Matemática', nota: 'Em desenvolvimento',
          observacao: null, corrigeUmaAnterior: false, substituida: false, em: emDias(-20), por: 'Equipe técnica' },
      ] }),
    vinculoMock({ id: 've3', tipo: 'scfv', instituicao: 'SCFV Bom Fim', turno: 'tarde', dias: [2, 4],
      inicio: '2025-03-10', endereco: 'Av. Oswaldo Aranha, 900' }),
  ],
  p10: [
    vinculoMock({ id: 've4', tipo: 'ensino_fundamental', instituicao: 'Escola Estadual Pôr do Sol',
      serie: '9º ano', turno: 'manha', inicio: '2022-02-21', fimPrevisto: '2025-12-19',
      encerradoEm: '2025-12-19', motivoDoEncerramento: 'Concluiu o ensino fundamental.' }),
    vinculoMock({ id: 've5', tipo: 'ensino_medio', instituicao: 'Escola Estadual Pôr do Sol',
      serie: '1º ano', turma: '101', turno: 'manha', inicio: '2026-02-23', fimPrevisto: '2028-12-15',
      endereco: 'Rua Saturnino de Brito, 45',
      historico: [{ id: 'vh1', tipo: 'correcao', antes: { class_group: '102' },
        motivo: 'A escola mudou a turma depois da primeira semana.', em: emDias(-200), por: 'Joana Lima' }],
      notas: [
        { id: 'vn3', periodo: '1º trimestre de 2026', disciplina: 'Matemática', nota: '6,0', observacao: null,
          corrigeUmaAnterior: false, substituida: true, em: emDias(-150), por: 'Equipe técnica' },
        { id: 'vn4', periodo: '1º trimestre de 2026', disciplina: 'Matemática', nota: '7,0',
          observacao: 'A escola corrigiu o boletim.', corrigeUmaAnterior: true, substituida: false,
          em: emDias(-140), por: 'Equipe técnica' },
        { id: 'vn5', periodo: '1º trimestre de 2026', disciplina: 'Língua Portuguesa', nota: '8,0',
          observacao: null, corrigeUmaAnterior: false, substituida: false, em: emDias(-150), por: 'Equipe técnica' },
      ] }),
    vinculoMock({ id: 've6', tipo: 'aprendizagem', instituicao: 'Programa Jovem Aprendiz Horizonte',
      curso: 'Auxiliar administrativo', turno: 'tarde', dias: [2, 3, 4], unidade: 'Unidade Centro',
      empresa: 'Cais do Porto Logística', endereco: 'Av. Mauá, 1050', inicio: diaRelativo(-330),
      fimPrevisto: diaRelativo(20) }),
  ],
  p05: [
    vinculoMock({ id: 've7', tipo: 'ensino_fundamental', instituicao: 'EMEF Jardim das Acácias',
      serie: '7º ano', turma: '72', turno: 'tarde', inicio: '2026-02-17', fimPrevisto: '2026-12-18' }),
  ],
};
const ROTULO_FREQ_MOCK: Record<string, string> = {
  presente: 'Foi', ausente: 'Não foi', sem_aula: 'Não teve aula', nao_verificado: 'Ainda não verificado',
};
function diaIsoDaSemana(d: string): number {
  const n = new Date(`${d}T12:00:00Z`).getUTCDay(); return n === 0 ? 7 : n;
}
function marcaMock(dia: string, situacao: string, motivo: string | null, por: string): MarcaDeFrequenciaMock {
  return { id: `fm-${dia}-${situacao}-${por.length}`, dia, situacao, rotulo: ROTULO_FREQ_MOCK[situacao], motivo,
    comprovante: null, corrigida: false, corrigeUmaAnterior: false, motivoDaCorrecao: null,
    em: isoNaInstituicao(dia, '13:30'), por };
}
const FREQUENCIA_EDU: Record<string, MarcaDeFrequenciaMock[]> = {};
const COMPROVANTES_EDU: Record<string, string> = {};
function semearFrequencia() {
  for (const id of ['ve2', 've5', 've6']) {
    const lista: MarcaDeFrequenciaMock[] = [];
    for (let n = 1; n <= 8; n++) {
      const d = diaRelativo(-n);
      const v = Object.values(VINCULOS_EDU).flat().find((x) => x.id === id);
      if (!v || !v.dias.includes(diaIsoDaSemana(d)) || d < v.inicio) continue;
      if (id === 've5' && n === 3) lista.push(marcaMock(d, 'ausente', 'Febre de manhã; a Enfermagem acompanhou', 'Joana Lima'));
      else if (n === 6) lista.push(marcaMock(d, 'sem_aula', 'Feriado municipal', 'Joana Lima'));
      else if (n !== 2) lista.push(marcaMock(d, 'presente', null, 'Joana Lima'));
    }
    FREQUENCIA_EDU[id] = lista;
  }
}
semearFrequencia();
function frequenciaMock(v: VinculoMock) {
  const marcas = FREQUENCIA_EDU[v.id] ?? [];
  const ate = v.encerradoEm && v.encerradoEm < HOJE ? v.encerradoEm : HOJE;
  const deMin = diaRelativo(-29);
  const de = v.inicio > deMin ? v.inicio : deMin;
  const vivas = new Map(marcas.filter((m) => !m.corrigida).map((m) => [m.dia, m]));
  const dias: { dia: string; situacao: string }[] = [];
  for (let n = 0; n <= 29; n++) {
    const d = diaRelativo(-n);
    if (d < de || d > ate) continue;
    if (v.turno === 'variavel' ? !vivas.has(d) : !v.dias.includes(diaIsoDaSemana(d))) continue;
    dias.push({ dia: d, situacao: vivas.get(d)?.situacao ?? 'nao_verificado' });
  }
  const contagem: Record<string, number> = { presente: 0, ausente: 0, sem_aula: 0, nao_verificado: 0 };
  for (const d of dias) contagem[d.situacao] += 1;
  return { de, ate, dias, contagem, marcas };
}
/**
 * O CONCEITO POR BIMESTRE (fase 137).
 *
 * Três linhas de propósito, e são três casos diferentes: o bimestre que foi bem,
 * o que pediu providência — com o motivo escrito, que é o que impede o conceito
 * de virar rótulo — e **um par que mostra a CORREÇÃO**: a versão substituída fica
 * legível, em cinza, com o nome de quem a escreveu. Sem o par, a demonstração
 * mostraria só o caminho fácil, e a coisa que a Fundação mais precisa ver aqui é
 * que nada se sobrescreve.
 */
const CONCEITOS_EDU: Record<string, { id: string; ano: number; bimestre: number;
                                      conceito: string; rotulo: string; motivo: string;
                                      por: string; escritoEm: string;
                                      substituido: boolean;
                                      corrigeUmAnterior: boolean }[]> = {
  p01: [
    { id: 'ce3', ano: 2026, bimestre: 2, conceito: 'acompanha',
      rotulo: 'Está acompanhando o ano',
      motivo: 'A escola devolveu o retorno do bimestre em 10/09: entregou os trabalhos e '
        + 'melhorou em leitura depois do reforço às terças. O registro anterior foi feito antes '
        + 'desse retorno.',
      por: 'Tatiane Moraes', escritoEm: emDias(-3),
      substituido: false, corrigeUmAnterior: true },
    { id: 'ce2', ano: 2026, bimestre: 2, conceito: 'acompanha_com_apoio',
      rotulo: 'Acompanha, com apoio em curso',
      motivo: 'Estava na sala de recursos duas vezes por semana e ainda sem retorno da escola '
        + 'sobre o bimestre.',
      por: 'Carla Menezes', escritoEm: emDias(-20),
      substituido: true, corrigeUmAnterior: false },
    { id: 'ce1', ano: 2026, bimestre: 1, conceito: 'nao_acompanha',
      rotulo: 'Não está acompanhando — pede providência',
      motivo: 'Faltou sete dias por causa das consultas e ficou para trás em matemática. '
        + 'Combinado reforço às terças com a escola a partir de abril.',
      por: 'Tatiane Moraes', escritoEm: emDias(-120),
      substituido: false, corrigeUmAnterior: false },
  ],
};

/**
 * O RASTRO DE UMA CRIANÇA no servidor de mentira (fase 112).
 *
 * A auditoria era escrita por todo serviço e não tinha por onde ser lida, e é
 * por isso que ela nunca precisou de fixture aqui. Agora precisa: bloco que
 * some quando vazio nasce invisível no único arquivo que o Marcelo abre
 * (§6.19).
 *
 * As linhas foram escolhidas para mostrar as DUAS naturezas que a tela separa
 * por cor: o que alguém fez, e o que alguém fez **dizendo para quê**.
 */
const AUDITORIA: Record<string, { id: string; acao: string; codigo: string;
                                  quando: string; por: string;
                                  finalidade: string | null;
                                  detalhe: Record<string, unknown> }[]> = {
  p01: [
    { id: 'au1', acao: 'Relatório exportado', codigo: 'report.export',
      quando: emDias(-2, 15, 20), por: 'Equipe técnica',
      finalidade: 'Audiência concentrada de outubro — cópia para a Defensoria.',
      detalhe: { formato: 'docx' } },
    { id: 'au2', acao: 'Documento do dossiê aberto', codigo: 'document.open',
      quando: emDias(-2, 14, 5), por: 'Carla Menezes',
      finalidade: null, detalhe: {} },
    { id: 'au3', acao: 'Evolução educacional escrita', codigo: 'education.evolution',
      quando: emDias(-1, 19, 40), por: 'Joana Lima',
      finalidade: null, detalhe: {} },
    /* `incident.attachment_open` sai de dentro de `app_open_attachment`, no
       SQL — é uma das vinte e cinco ações que o banco escreve por conta
       própria justamente para que nenhum caminho da aplicação escape delas
       (fase 115). A frase é a do vocabulário do kernel, palavra por palavra. */
    { id: 'au4', acao: 'Anexo de ocorrência aberto', codigo: 'incident.attachment_open',
      quando: emDias(-6, 10, 15), por: 'Equipe técnica',
      finalidade: 'Conferir a orientação da consulta antes da reunião de equipe.',
      detalhe: { restrito: true, forma: 'arquivo' } },
    /* Uma linha de ação SENSÍVEL, e vinda do SQL: sem ela o protótipo mostraria
       só rastro de leitura, e a coordenação não veria como a tela apresenta o
       que mais importa ver. */
    { id: 'au5', acao: 'Leitura excepcional de relato, com finalidade escrita',
      codigo: 'statement.read_exceptional',
      quando: emDias(-9, 16, 30), por: 'Gestor Geral',
      finalidade: 'Pedido da Defensoria sobre o episódio de 02/09 — leitura única.',
      detalhe: { relatos: 2 } },
  ],
};
/*
 * OS DOIS PLANTÕES DE HOJE, PELA HORA DE AGORA (fase 204).
 *
 * Eram fixos: o anterior era sempre um noturno aberto às 19:00 de HOJE e
 * fechado às 07:10 de HOJE (fechado antes de abrir), e o em curso era sempre o
 * diurno, aberto às 07:00, com uma passagem assinada às 13:00. Quem abria o
 * protótipo à noite, que é a hora do plantão noturno, via o diurno de amanhã já
 * assinado. E as horas eram as de antes da regra de 25/09.
 *
 * Agora: o em curso é o turno da hora de agora (diurno das 08:00 às 20:00,
 * noturno das 20:01 às 07:59, com a data do dia em que começou), e o anterior é
 * o que fechou logo antes. Nenhuma assinatura cai no futuro. Achado usando cada
 * setor ponta a ponta, de madrugada.
 */
const AGORA_SP = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo',
  hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
const DE_NOITE = !(AGORA_SP >= '08:00' && AGORA_SP < '20:01');
const ONTEM_SP = (() => {
  const d = new Date(`${HOJE}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
})();
/** Um horário numa data, na hora de Porto Alegre. */
const naData = (data: string, h: number, m = 0) =>
  new Date(isoNaInstituicao(data, `${h}:${m}`)).toISOString();
/** O instante, mas nunca depois de agora menos `folga` minutos, nem antes de `minimo`. */
const atePassado = (iso: string, minimo: string, folga = 5) => {
  const teto = Date.now() - folga * 60e3;
  /* Nunca depois de agora: no primeiro minuto do turno, o "um minuto depois de abrir"
     caía no futuro, e a passagem aparecia assinada às 20:02 quando eram 20:01 (achado
     pelo ensaio:uso em 14/11, que rodou nesse minuto). */
  return new Date(Math.min(Date.now(),
    Math.max(new Date(minimo).getTime() + 60e3, Math.min(new Date(iso).getTime(), teto)))).toISOString();
};
/* De dia: o noturno de ontem fechou às 08:05, e o diurno de hoje está aberto.
   De noite: o diurno do dia em que o noturno começou fechou às 20:05, e o
   noturno está aberto desde as 20:01 (de hoje, ou de ontem se já passou da meia-noite). */
const DIA_DO_NOTURNO = DE_NOITE ? (AGORA_SP >= '20:01' ? HOJE : ONTEM_SP) : ONTEM_SP;
const ANTERIOR = DE_NOITE
  ? { turno: 'diurno', abre: naData(DIA_DO_NOTURNO, 8, 0), fecha: naData(DIA_DO_NOTURNO, 20, 5), assina: naData(DIA_DO_NOTURNO, 19, 55) }
  : { turno: 'noturno', abre: naData(ONTEM_SP, 20, 1), fecha: naData(HOJE, 8, 5), assina: naData(HOJE, 7, 55) };
const EM_CURSO = DE_NOITE
  ? { turno: 'noturno', abre: naData(DIA_DO_NOTURNO, 20, 1) }
  : { turno: 'diurno', abre: naData(HOJE, 8, 0) };
/* Os dois plantões na linha do Dia seguem a regra das oito às oito e o turno em
   curso. Até a fase 248 eles diziam 07:00 e 19:00, e às 23h o diurno aparecia
   aberto, pedindo à educadora da noite que assinasse a passagem dele. */
for (const ev of LINHA) {
  if (ev.id === 'shift:s1') { ev.at = EM_CURSO.abre; ev.title = `Plantão ${EM_CURSO.turno}`; }
  if (ev.id === 'shift:s0') { ev.at = ANTERIOR.abre; ev.title = `Plantão ${ANTERIOR.turno}`; }
}
/* O que cada turno contou na passagem: a equipe da noite e a do dia. */
const PASSAGEM_DA_NOITE = {
  quem: 'Nélio Fontes', userId: 'u8', cargo: 'lider_noturno_geral',
  contribuicoes: 'Plantão noturno sem intercorrência grave; dois despertares.',
  pendencias: 'O portão dos fundos está emperrado.',
  orientacoes: 'A Maria pode estar cansada hoje — não dormiu bem.',
  medicacao: 'As doses das 22h foram dadas e confirmadas.',
};
const PASSAGEM_DO_DIA = {
  quem: 'Tainá Souza', userId: 'u7', cargo: 'educador',
  contribuicoes: 'Acompanhei o café e a saída para a escola; tudo tranquilo.',
  pendencias: 'Falta buscar o resultado do exame do Bruno na unidade de saúde.',
  orientacoes: 'A Alice acordou com tosse; se piorar, acionar a Enfermagem.',
  medicacao: null as string | null,
};

/** A data de um plantão: a do dia em que ele começou, como a regra de 25/09 (o noturno das 20:01 leva a data do início). */
const dataDoPlantao = (p: { data?: string; abertoEm: string }) => p.data
  ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(p.abertoEm));

/* O sábado mais recente antes de hoje: a ATA diurna dele fica aberta (28/09). */
const SABADO_PASSADO = (() => {
  const d = new Date(`${HOJE}T12:00:00Z`);
  do { d.setUTCDate(d.getUTCDate() - 1); } while (d.getUTCDay() !== 6);
  return d.toISOString().slice(0, 10);
})();

let PLANTOES: Plantao[] = [
  /*
   * A ATA DIURNA DO SÁBADO, AINDA ABERTA (decisão de 28/09). Quem fecha a
   * diurna não trabalha no fim de semana, e a simulação de noventa dias deixou
   * vinte e cinco assim. Na segunda o Líder Diurno a vê no alto da tela da ATA
   * e a fecha; sem ela aqui, a lista nasceria invisível no protótipo (§6.19).
   */
  { id: 's-sabado', turno: 'diurno', status: 'aberto', data: SABADO_PASSADO,
    abertoEm: new Date(isoNaInstituicao(SABADO_PASSADO, '08:00')).toISOString(), fechadoEm: null,
    passagens: [
      { id: 'h-sab', quem: 'Tainá Souza', cargo: 'educador', userId: 'u7',
        contribuicoes: 'Sábado de pátio e piscina de plástico; almoço com a avó da Alice na visita.',
        pendencias: 'Nenhuma.', orientacoes: 'Seguir a rotina de domingo.', medicacao: null,
        assinadaEm: new Date(isoNaInstituicao(SABADO_PASSADO, '19:05')).toISOString(),
        horarioReal: new Date(isoNaInstituicao(SABADO_PASSADO, '19:05')).toISOString(),
        complementoTardio: false, offline: false, complementos: [] },
    ],
    recebimentos: [],
    esperados: [{ quem: 'Tainá Souza', cargo: 'educador', userId: 'u7' }] },
  /* O turno anterior — a noite que acabou de terminar. É o que a equipe que
     entra abre para ler, e por isso vem fechado, com passagem assinada. */
  { id: 's0', turno: ANTERIOR.turno, status: 'fechado', abertoEm: ANTERIOR.abre,
    fechadoEm: ANTERIOR.fecha,
    passagens: [
      { id: 'h0', ...(ANTERIOR.turno === 'noturno' ? PASSAGEM_DA_NOITE : PASSAGEM_DO_DIA),
        assinadaEm: ANTERIOR.assina, horarioReal: ANTERIOR.assina,
        complementoTardio: false, offline: false, complementos: [] },
    ],
    recebimentos: [],
    /*
     * A NOITE SEM ESCALA LANÇADA (1370) — e ela está aqui de propósito.
     *
     * A Fundação decidiu em 20/09/2026 que **não se deduz escala**. O aviso que
     * nasceu disso — *"ninguém lançou a escala deste turno"* — só aparece num
     * turno sem escala, e sem um aqui ele nasceria invisível no único arquivo
     * que o Marcelo abre: o §6.19 pela sexta vez.
     *
     * É o caso REAL dos primeiros dias do piloto: a casa ainda não pegou o
     * hábito de lançar, e o Nélio, que ESTEVE, assinou. A tela mostra a metade
     * calma da decisão — o sistema não diz quem devia estar, e diz quem esteve.
     * A outra metade (sem escala E sem ninguém assinando, que fecha a ATA com
     * pendência) tem teste de servidor e não entra no protótipo: um turno sem
     * passagem nenhuma faria a demonstração abrir numa casa que não registrou
     * nada.
     *
     * A NOITE é sempre a sem escala, e o DIA sempre o com escala, qualquer que
     * seja a hora em que o protótipo abre (fase 204): de noite o anterior é o
     * diurno, e ele traz a escala com quem não passou o plantão.
     */
    esperados: ANTERIOR.turno === 'noturno' ? [] : [
      { quem: 'Tainá Souza', cargo: 'educador', userId: 'u7' },
      { quem: 'Mário Silva', cargo: 'educador', userId: 'u1' },
    ] },
  { id: 's1', turno: EM_CURSO.turno, status: 'aberto', abertoEm: EM_CURSO.abre, fechadoEm: null,
    passagens: [
      /* Quem saiu antes do fim do turno e já assinou: às 13:00 de dia, às 23:30
         de noite, e nunca depois de agora. */
      { id: 'h1', ...(EM_CURSO.turno === 'diurno' ? PASSAGEM_DO_DIA : PASSAGEM_DA_NOITE),
        assinadaEm: atePassado(EM_CURSO.turno === 'diurno' ? naData(HOJE, 13, 0) : naData(DIA_DO_NOTURNO, 23, 30), EM_CURSO.abre),
        horarioReal: atePassado(EM_CURSO.turno === 'diurno' ? naData(HOJE, 13, 0) : naData(DIA_DO_NOTURNO, 23, 30), EM_CURSO.abre),
        complementoTardio: false, offline: false, complementos: [] },
    ],
    recebimentos: [],
    /* O diurno tem escala; o noturno é o sem escala da demonstração (acima). */
    esperados: EM_CURSO.turno === 'noturno' ? [] : [
      { quem: 'Mário Silva', cargo: 'educador', userId: 'u1' },
      { quem: 'Joana Lima', cargo: 'educador', userId: 'u6' },
      { quem: 'Lúcia Amaral', cargo: 'lider_diurno', userId: 'u2' },
    ] },
];

/* Ocorrências desmarcadas: "compromissoId:data" → motivo. Vive FORA de
   COMPROMISSOS porque desmarcar uma quarta não altera o combinado. */
const DESMARCADAS = new Map<string, string>();

/*
 * A COR DA LINHA DE CADA PESSOA (0990), e por que duas já vêm escolhidas.
 *
 * O mapa nascia VAZIO, e a ATA caía no tom automático — que é como o sistema
 * se comportava ANTES da 0990. Funcionava para a ATA, onde a cor automática
 * também pinta; deixou de funcionar na fase 123, quando a escala passou a
 * carregar a cor: uma demonstração em que nenhuma cor foi ESCOLHIDA não mostra
 * o que a Fundação pediu — *"cada um com a sua cor diferente"* — e é o §6.19
 * outra vez.
 *
 * TRÊS, e não todas: a tarefa 5.16 do roteiro é escolher a cor de uma
 * EDUCADORA e depois tentar repetir. Das três educadoras, a Tainá fica livre —
 * é ela que a coordenação vai pintar na demonstração —, e as outras duas já
 * ocupam tons, que é o que faz a recusa da repetição ter o que recusar. A
 * Lúcia entrou porque é Líder Diurna, e não educadora: sem ela, a escala abria
 * com duas linhas na mesma cor automática (que colide — é o defeito que a 0990
 * corrigiu) bem na tela que existe para mostrar o contrário.
 */
const CORES_DA_LINHA = new Map<string, string>([
  ['u1', 'c-brand'],   // Mário Silva
  ['u6', 'c-ok'],      // Joana Lima
  ['u2', 'c-info'],    // Lúcia Amaral
]);

/* As cobranças de relato de uma ocorrência grave já aberta na casa fictícia:
   quatro pessoas do turno, duas ainda sem escrever. */
/*
 * ACOLHIDO EM EXPERIÊNCIA FAMILIAR (1010).
 *
 * Vazio no começo: a demonstração fica mais honesta quando quem abre registra
 * a primeira saída e vê o estado mudar, em vez de encontrar uma criança já
 * fora sem saber quem a mandou.
 */
/*
 * SAIR SOZINHO (1020). Um caso na casa fictícia, porque é o que o Marcelo
 * descreveu: alguém que precisa ir acompanhado hoje, com o motivo à vista.
 */
const SAIDAS_SOZINHO: Record<string, {
  status: string; motivo: string; onde: string | null; ate: string | null;
  desde: string; quem: string;
}[]> = {
  /*
   * A CHAVE É O ID DO ACOLHIDO, E ELE TEM DOIS DÍGITOS.
   *
   * Estava `p3`, e os ids são `p01`…`p20`. O `find` não achava ninguém e a
   * lista caía no `?? '—'`: a casa abria com "— · sai acompanhado · Medida
   * disciplinar combinada com ele na quinta". Um travessão no lugar do nome,
   * com uma medida disciplinar escrita ao lado — o pior lugar da tela para um
   * nome faltar. Nada acusava: não é erro de tipo, e o `?? '—'` existe
   * justamente para a tela não quebrar.
   *
   * E é um ADOLESCENTE, porque é de quem a autorização trata: quem vai só à
   * escola, ao curso, ao trabalho.
   */
  p10: [{
    status: 'acompanhada',
    motivo: 'Medida disciplinar combinada com ele na quinta; vai ao curso acompanhado.',
    onde: 'Curso profissionalizante, acompanhado.',
    ate: new Date(Date.now() + 11 * 86400_000).toISOString().slice(0, 10),
    /* `emHoras` é a HORA DO DIA, não um deslocamento: emHoras(72) monta
       "T72:00:00" e o Date sai inválido — o protótipo inteiro deixava de
       subir, e nem o tsc nem a suíte veem isso. Quem viu foi o ensaio. */
    desde: new Date(Date.now() - 3 * 86400_000).toISOString(),
    /* QUEM DECIDIU É DA EQUIPE DESTA CASA. Estava 'Fernanda Alves',
       que não é nenhuma das seis pessoas do quadro — e esta é a decisão que a
       técnica vai defender numa audiência (§8.7.2). Autor que não existe é
       autor que ninguém pode procurar para perguntar por quê. */
    quem: 'Tatiane Moraes',
  }],
  /* Fase 207: mais três, para o portão ter o que mostrar. Quem decide agora é a
     equipe da casa, educador e líder inclusive. */
  p14: [{
    status: 'liberada',
    motivo: 'Vai e volta da escola e do trabalho de aprendiz desde agosto, sem intercorrência.',
    onde: 'Escola e trabalho de aprendiz.', ate: null,
    desde: new Date(Date.now() - 40 * 86400_000).toISOString(), quem: 'Tatiane Moraes',
  }],
  p09: [{
    status: 'liberada',
    motivo: 'Combinado com ele e com a técnica: escola e treino de futebol no bairro.',
    onde: 'Escola e treino de futebol.', ate: null,
    desde: new Date(Date.now() - 20 * 86400_000).toISOString(), quem: 'Mário Silva',
  }],
  p18: [{
    status: 'suspensa',
    motivo: 'Voltou duas horas depois do combinado ontem; conversamos e combinamos uma semana acompanhada.',
    onde: null, ate: new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 10),
    desde: new Date(Date.now() - 1 * 86400_000).toISOString(), quem: 'Lúcia Amaral',
  }, {
    status: 'liberada', motivo: 'Vai sozinha à escola desde o começo do ano letivo.',
    onde: 'Escola.', ate: null,
    desde: new Date(Date.now() - 200 * 86400_000).toISOString(), quem: 'Tatiane Moraes',
  }],
};
const SAIDAS_PORTAO: SaidaMock[] = [
  { id: 'sp1', personId: 'p14', sozinho: true, comQuem: null, destino: 'Escola',
    voltaPrevista: new Date(Date.now() + 2 * 3600_000).toISOString(),
    saiuEm: new Date(Date.now() - 3 * 3600_000).toISOString(), quemSaida: 'Paulo Brandão',
    voltouEm: null, quemVolta: null, notaSaida: null, notaVolta: null },
  { id: 'sp2', personId: 'p09', sozinho: true, comQuem: null, destino: 'Treino de futebol',
    voltaPrevista: null, saiuEm: new Date(Date.now() - 26 * 3600_000).toISOString(),
    quemSaida: 'Paulo Brandão', voltouEm: new Date(Date.now() - 23 * 3600_000).toISOString(),
    quemVolta: 'Paulo Brandão', notaSaida: null, notaVolta: null },
  { id: 'sp3', personId: 'p10', sozinho: false, comQuem: 'Educador Mário', destino: 'Curso profissionalizante',
    voltaPrevista: null, saiuEm: new Date(Date.now() - 50 * 3600_000).toISOString(),
    quemSaida: 'Mário Silva', voltouEm: new Date(Date.now() - 46 * 3600_000).toISOString(),
    quemVolta: 'Paulo Brandão', notaSaida: null, notaVolta: null },
];

/* PEDIDOS PARA A COZINHA (1030). Um de cada, para a demonstração mostrar a
   folha com conteúdo — e um cancelado, porque ele NÃO some da folha. */
/* COMPRAS DE MEDICAMENTO (1040). Uma com nota anexada e uma sem — a segunda
   existe para a demonstração mostrar o aviso de "sem a nota anexada", que é o
   que trava a prestação de contas no fim do mês. */
const COMPRAS_MED: {
  id: string; em: string; itens: string; fornecedor: string | null;
  totalCentavos: number | null; nota: string | null; observacao: string | null;
  temAnexo: boolean; nomeDoAnexo: string | null; compradoPor: string;
  /* Fase 161: o CNPJ e os itens da nota. */
  cnpj?: string | null; itensDaNota?: { medicamento: string; quantidade: number; unidade: string;
    valorUnitarioCentavos: number | null; lote: string | null; validade: string | null }[];
  /* As duas formas do papel (fase 108): guardado aqui, ou no Drive. */
  arquivo?: string | null; mime?: string | null; referencia?: string | null;
  /* Fase 342: a chave do DANFE, os papéis, o que mudou e a retirada. */
  chave?: string | null; temComprovante?: boolean;
  papeis?: { id: string; tipo: string; nome: string; mime: string; em: string; por: string;
             conteudo: string; tirado?: { em: string; por: string; motivo: string } }[];
  mudancas?: { tipo: string; em: string; por: string; motivo: string | null;
               antes: Record<string, unknown>; depois: Record<string, unknown> }[];
  retirada?: { em: string; por: string; motivo: string } | null;
  /* Fase 343: o tipo de gasto; sem ele, a nota é de remédio. */
  tipoId?: string;
}[] = [
  /* Dentro do mês corrente (fase 341): a lista da Saúde pede o mês, e no começo do mês a nota
     de seis dias atrás caía no mês passado e a demonstração ficava sem a nota com papel. */
  { id: 'cm1', em: noMesCorrente(6),
    itens: 'Dipirona 500mg — 2 caixas; Amoxicilina suspensão — 1 frasco.',
    fornecedor: 'Farmácia do Bairro', totalCentavos: 8790, nota: '00123',
    /* CNPJ de exemplo com dígitos válidos — não é de empresa nenhuma. */
    cnpj: '11.222.333/0001-81',
    itensDaNota: [
      { medicamento: 'Amoxicilina 250 mg/5 mL', quantidade: 1, unidade: 'frasco',
        valorUnitarioCentavos: 3790, lote: 'AMX2291', validade: '2027-01-31' },
      { medicamento: 'Dipirona 500 mg', quantidade: 2, unidade: 'caixa',
        valorUnitarioCentavos: 2500, lote: 'DP7710', validade: '2027-06-30' },
    ],
    observacao: null, temAnexo: true, nomeDoAnexo: 'nota-00123.png',
    /* A primeira tem o papel GUARDADO: é ela que mostra o botão de olho. E o comprovante
       (fase 342), para a demonstração mostrar os dois papéis. */
    arquivo: FOLHA_FICTICIA, mime: 'image/png', referencia: null, temComprovante: true,
    papeis: [
      { id: 'pp-cm1-nota', tipo: 'nota', nome: 'nota-00123.png', mime: 'image/png',
        em: isoNaInstituicao(noMesCorrente(6), "15:10"), por: 'Fernanda Alves', conteudo: FOLHA_FICTICIA },
      { id: 'pp-cm1-pix', tipo: 'comprovante', nome: 'comprovante-pix.png', mime: 'image/png',
        em: isoNaInstituicao(noMesCorrente(6), "15:11"), por: 'Fernanda Alves', conteudo: FOLHA_FICTICIA },
    ],
    compradoPor: 'Fernanda Alves' },
  { id: 'cm2', em: noMesCorrente(2),
    itens: 'Soro fisiológico — 4 frascos.',
    fornecedor: null, totalCentavos: 2400, nota: null,
    observacao: null, temAnexo: false, nomeDoAnexo: null,
    compradoPor: 'Beatriz Nunes' },
  /* As notas da casa de outros tipos (fase 343): o material escolar, a limpeza e um reparo, para o
     Financeiro mostrar o gasto por tipo e o que está a conferir. Comida a casa não compra (346). */
  { id: 'cm3', em: noMesCorrente(5), tipoId: 'tg-escolar',
    itens: 'Cadernos, lápis de cor, cola e papel pardo para o tema de casa.',
    fornecedor: 'Papelaria do Bairro', totalCentavos: 186_40, nota: '5521', cnpj: '11.222.333/0001-81',
    observacao: null, temAnexo: true, nomeDoAnexo: 'cupom-5521.png', temComprovante: true,
    papeis: [
      { id: 'pp-cm3-nota', tipo: 'nota', nome: 'cupom-5521.png', mime: 'image/png',
        em: isoNaInstituicao(noMesCorrente(5), '10:20'), por: 'Clara Bittencourt', conteudo: FOLHA_FICTICIA },
      { id: 'pp-cm3-pix', tipo: 'comprovante', nome: 'pix-papelaria.png', mime: 'image/png',
        em: isoNaInstituicao(noMesCorrente(5), '10:21'), por: 'Clara Bittencourt', conteudo: FOLHA_FICTICIA },
    ],
    compradoPor: 'Clara Bittencourt' },
  { id: 'cm4', em: noMesCorrente(3), tipoId: 'tg-limpeza',
    itens: 'Detergente, água sanitária e sabão em pó.',
    fornecedor: 'Supermercado do Bairro', totalCentavos: 98_60, nota: '5598', cnpj: '11.222.333/0001-81',
    observacao: null, temAnexo: false, nomeDoAnexo: null,
    compradoPor: 'Clara Bittencourt' },
  { id: 'cm5', em: noMesCorrente(1), tipoId: 'tg-reparos',
    itens: 'Troca da resistência do chuveiro do banheiro dos meninos.',
    fornecedor: 'Elétrica Central', totalCentavos: null, nota: null,
    observacao: 'O eletricista manda a nota amanhã.', temAnexo: false, nomeDoAnexo: null,
    compradoPor: 'Fernanda Alves' },
];

/* O FINANCEIRO DA CASA (fase 343), como o servidor: os oito tipos da Fundação e os da casa, o
   dia do fechamento e os fechamentos. */
const TIPOS_DE_GASTO: { id: string; codigo: string | null; nome: string; daFundacao: boolean; arquivado?: boolean }[] = [
  ['medicamentos', 'Medicamentos e farmácia'], ['alimentacao', 'Alimentação e despensa'], ['limpeza', 'Limpeza e higiene'],
  ['reparos', 'Reparos e manutenção'], ['escolar', 'Material escolar e pedagógico'], ['vestuario', 'Vestuário e enxoval'],
  ['transporte', 'Transporte'], ['outros', 'Outros'],
].map(([codigo, nome]) => ({ id: `tg-${codigo}`, codigo, nome, daFundacao: true,
  /* A casa não compra comida (fase 346, decisão de 03/12): o Pão paga e as cozinhas guardam. */
  ...(codigo === 'alimentacao' ? { arquivado: true } : {}) }));
let DIA_DO_FECHAMENTO = 0;
const FECHAMENTOS: { id: string; de: string; ate: string; em: string; por: string; resumo: unknown;
  reaberto: { em: string; por: string; motivo: string } | null }[] = [];
const tipoDaNota = (c: { tipoId?: string }) => c.tipoId ?? 'tg-medicamentos';
/** O período que contém o dia, pelo dia do fechamento: a mesma conta do `app_periodo_da_casa`. */
function periodoDaCasaMock(d: string): { de: string; ate: string } {
  /* Como o servidor desde a 347: o dia num fechamento é dele, e o período começa depois do último
     fechamento e termina antes do próximo. */
  const valem = FECHAMENTOS.filter((f) => !f.reaberto);
  const dentro = valem.find((f) => d >= f.de && d <= f.ate);
  if (dentro) return { de: dentro.de, ate: dentro.ate };
  const base = periodoPeloDia(d);
  const somar = (x: string, n: number) => { const t = new Date(`${x}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  const antes = valem.filter((f) => f.ate >= base.de && f.ate < d).map((f) => somar(f.ate, 1)).sort().pop();
  const depois = valem.filter((f) => f.de <= base.ate && f.de > d).map((f) => somar(f.de, -1)).sort()[0];
  return { de: antes && antes > base.de ? antes : base.de, ate: depois && depois < base.ate ? depois : base.ate };
}
function periodoPeloDia(d: string): { de: string; ate: string } {
  const [a, m, dd] = d.split('-').map(Number);
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  if (DIA_DO_FECHAMENTO === 0) {
    return { de: iso(new Date(Date.UTC(a, m - 1, 1))), ate: iso(new Date(Date.UTC(a, m, 0))) };
  }
  const ate = dd <= DIA_DO_FECHAMENTO ? new Date(Date.UTC(a, m - 1, DIA_DO_FECHAMENTO)) : new Date(Date.UTC(a, m, DIA_DO_FECHAMENTO));
  const antes = new Date(Date.UTC(ate.getUTCFullYear(), ate.getUTCMonth() - 1, DIA_DO_FECHAMENTO + 1));
  return { de: iso(antes), ate: iso(ate) };
}
/** A mesma conta do `app_nome_sem_acento` (fase 347). */
const nomeSemAcento = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const diaFechadoMock = (d: string) => FECHAMENTOS.some((f) => !f.reaberto && d >= f.de && d <= f.ate);
const RECUSA_PERIODO_FECHADO = 'O mês desta nota já foi fechado. Para mudar, a coordenação reabre o período, com o motivo.';
const RECUSA_TIPO_DO_CARGO = 'A Enfermagem e o Gestor Geral lançam as notas de remédio. As outras são da técnica, do Líder Diurno e da coordenação.';
const mexeNoTipo = (role: string, tipoId: string) =>
  ['equipe_tecnica', 'lider_diurno', 'coordenador'].includes(role)
  || (['enfermagem', 'gestor_geral'].includes(role) && tipoId === 'tg-medicamentos');

/* AS NOTAS QUE SE CORRIGEM, SE RETIRAM E TÊM PAPÉIS (fase 342), como o servidor. */
const instanteAgora = () => new Date().toISOString();
const LANCAM_NOTA = ['enfermagem', 'equipe_tecnica', 'lider_diurno', 'coordenador', 'gestor_geral'];
const TIPOS_DE_PAPEL_MOCK = ['nota', 'danfe', 'dacte', 'comprovante'];
const NOME_DO_PAPEL_MOCK: Record<string, string> = { nota: 'Nota fiscal', danfe: 'DANFE', dacte: 'DACTE', comprovante: 'Comprovante de pagamento' };
const RECUSA_NOUTRA_CASA = 'Esta nota já foi lançada noutra casa da Fundação. Se a compra foi dividida entre as casas, '
  + 'confirme e siga; senão, confira com a outra casa antes de lançar.';
type NotaMock = (typeof COMPRAS_MED)[number];
const papeisQueValem = (c: NotaMock) => (c.papeis ?? []).filter((pp) => !pp.tirado);
function recontarPapeis(c: NotaMock) {
  c.temAnexo = !!c.referencia || papeisQueValem(c).some((pp) => pp.tipo === 'nota' || pp.tipo === 'danfe');
  c.temComprovante = papeisQueValem(c).some((pp) => pp.tipo === 'comprovante');
}
const mimeDoConteudo = (x: string) => {
  const m = /^data:([^;]+);/.exec(x);
  if (m) return m[1];
  return x.startsWith('JVBER') ? 'application/pdf' : x.startsWith('/9j/') ? 'image/jpeg' : 'image/png';
};
const mesmaNota = (x: { cnpj?: string | null; nota: string | null; chave?: string | null },
                   cnpj: string | null, nota: string | null, chave: string | null) =>
  (!!chave && x.chave === chave)
  || (!!cnpj && !!numeroDaNotaRegra(nota) && x.cnpj === cnpj && numeroDaNotaRegra(x.nota) === numeroDaNotaRegra(nota));
function notaJaLancada(cnpj: string | null, nota: string | null, chave: string | null, fora: string | null) {
  return COMPRAS_MED.find((c) => c.id !== fora && !c.retirada && mesmaNota(c, cnpj, nota, chave)) ?? null;
}
function notaNoutraCasa(cnpj: string | null, nota: string | null, chave: string | null, fora: NotaMock | null) {
  return NOTAS_DAS_CASAS.some((x) => x.casa !== CASA.code && x.nota !== fora && !x.nota.retirada
    && mesmaNota(x.nota, cnpj, nota, chave));
}
/** O CNPJ, o número e a chave, conferidos juntos, com as frases do servidor. */
function conferirCnpjENotaMock(e: Record<string, any>): { cnpj: string | null; nota: string | null; chave: string | null } | Recusa {
  let cnpj: string | null = null;
  if (e.cnpj != null && String(e.cnpj).trim() !== '') {
    cnpj = normalizarCnpj(String(e.cnpj));
    if (!cnpjConfereMock(cnpj)) return new Recusa(400, 'Este CNPJ não confere. Os dígitos verificadores não batem. Confira na nota.');
  }
  let nota: string | null = e.nota != null && String(e.nota).trim() !== '' ? String(e.nota).trim() : null;
  let chave: string | null = null;
  if (e.chave != null && String(e.chave).trim() !== '') {
    chave = normalizarChave(String(e.chave));
    if (chave.length !== 44) return new Recusa(400, `A chave de acesso tem 44 caracteres, e aqui há ${chave.length}. Confira no DANFE, acima do código de barras.`);
    const partes = partesDaChave(chave);
    if (!partes) return new Recusa(400, 'Esta chave de acesso não confere: o último dígito não bate com os outros. Confira no DANFE.');
    if (cnpj && cnpj !== partes.cnpj) return new Recusa(400, `A chave diz o CNPJ ${formatarCnpj(partes.cnpj)}, e o CNPJ escrito é outro. Confira os dois na nota.`);
    if (nota && numeroDaNotaRegra(nota) !== partes.numero) return new Recusa(400, `A chave diz a nota número ${partes.numero}, e o número escrito é outro. Confira os dois na nota.`);
    cnpj = cnpj ?? partes.cnpj;
    nota = nota ?? partes.numero;
  }
  return { cnpj, nota, chave };
}

/** Um dia de até `n` dias atrás, sem sair do mês corrente: no dia 2, volta o dia 1. */
function noMesCorrente(n: number): string {
  const d = diasAntesDe(HOJE, n);
  return d.slice(0, 7) === HOJE.slice(0, 7) ? d : `${HOJE.slice(0, 7)}-01`;
}

const PEDIDOS_COZINHA: {
  id: string; tipo: string; personId: string | null; paraQuem: string;
  em: string; quantidade: number; finalidade: string; observacao: string | null;
  entregarA: string | null; status: string; motivoCancelamento: string | null;
  pedidoPor: string; pedidoEm: string;
  /* Fase 162: o lote do "Selecionar todos", e o histórico de edições. */
  lote?: string | null; edicoes?: number;
  historico?: { id: string; antes: any; depois: any; motivo: string; em: string; por: string }[];
}[] = [
  { id: 'kr1', tipo: 'lanche', personId: null, paraQuem: 'Casa toda',
    em: new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10),
    quantidade: 20, finalidade: 'Saída ao parque no sábado à tarde.',
    observacao: null, entregarA: 'Educador do plantão diurno',
    status: 'aberto', motivoCancelamento: null,
    pedidoPor: 'Mário Silva', pedidoEm: haMinutos(30 * 60),
    /* EDITADO UMA VEZ (fase 162, §6.19): sem esta linha o botão do histórico
       nasceria invisível no único arquivo que o Marcelo abre. */
    edicoes: 1,
    historico: [{ id: 'krh1', motivo: 'Dois colegas da escola vão junto no passeio.',
      antes: { data: new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10), quantidade: 18,
               finalidade: 'Saída ao parque no sábado à tarde.' },
      depois: { data: new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10), quantidade: 20,
                finalidade: 'Saída ao parque no sábado à tarde.' },
      em: haMinutos(29 * 60), por: 'Lúcia Amaral' }] },
  /*
   * O NOME QUE VAI PARA A FOLHA TEM DE SER DE UMA CRIANÇA DA CASA.
   *
   * Estava `personId: 'p3'` — id que não existe — com `paraQuem: 'Ana Paula
   *'`, um nome que não é de nenhuma das vinte. E `paraQuem` é
   * texto guardado: sai IMPRESSO na "Solicitação de cesta básica" que vai
   * para a cozinha. A demonstração entregava uma folha nomeando uma criança
   * que não mora aqui — e numa folha sobre comida, com o nome ao lado, é o
   * tipo de coisa que faz a equipe desconfiar da tela inteira.
   *
   * O `pedidoPor` tinha o mesmo problema do outro lado: 'Fernanda Alves', que
   * não é do quadro. Pede quem está no turno, e o controle aqui é de autoria.
   */
  { id: 'kr2', tipo: 'cesta_basica', personId: 'p18', paraQuem: 'Vitória',
    em: new Date(Date.now() + 4 * 86400_000).toISOString().slice(0, 10),
    quantidade: 1, finalidade: 'Fim de semana com a família.',
    observacao: null, entregarA: null, status: 'aberto', motivoCancelamento: null,
    pedidoPor: 'Joana Lima', pedidoEm: haMinutos(26 * 60) },
  { id: 'kr3', tipo: 'lanche', personId: 'p02', paraQuem: 'Bruno',
    em: new Date(Date.now() + 1 * 86400_000).toISOString().slice(0, 10),
    quantidade: 1, finalidade: 'Consulta no posto pela manhã.',
    observacao: null, entregarA: null, status: 'cancelado',
    motivoCancelamento: 'A consulta foi remarcada para a semana que vem.',
    pedidoPor: 'Mário Silva', pedidoEm: haMinutos(28 * 60) },
];

/* RECEITAS DIGITALIZADAS por prescrição (1040). Documento médico: nasce
   restrito, e o educador não alcança. */
/* Baixa dos remédios que saíram com a criança: uma vez por ida. */
const SAIDAS_DE_REMEDIO = new Map<string, string>();

const RECEITAS: Record<string, { id: string; nome: string; em: string | null;
  /* Receita ou BULA (fase 125). A mesma tabela no servidor, porque é o mesmo
     fato — um papel digitalizado preso a uma prescrição. */
  tipo?: string;
  prescritor: string | null; anexadoPor: string; anexadoEm: string;
  /* As duas formas (fase 108). `temArquivo` é o que a tela lê antes do clique. */
  temArquivo?: boolean; nomeDoArquivo?: string | null;
  arquivo?: string | null; mime?: string | null; referencia?: string | null;
  /* O espelho no dossiê da criança (fase 125). Nulo quando é referência: um
     documento na pasta que não abre é uma linha a mais e nada a mais. */
  noDossie?: string | null }[]> = {
  /* Uma receita JÁ GUARDADA, no esquema do colírio: sem ela, o botão de olho
     desta tela nasceria sem nada para abrir, e a entrega seria invisível no
     único arquivo que o Marcelo abre (§6.19). */
  esq1: [{
    id: 'rc-fic-1', nome: 'Receita da consulta de oftalmologia',
    em: new Date(Date.now() - 20 * 86400_000).toISOString().slice(0, 10),
    prescritor: 'Dra. Lívia Prates (CRM 00000)', anexadoPor: 'Clara Bittencourt',
    anexadoEm: new Date(Date.now() - 19 * 86400_000).toISOString(),
    tipo: 'receita',
    temArquivo: true, nomeDoArquivo: 'receita-oftalmo.png',
    arquivo: FOLHA_FICTICIA, mime: 'image/png', referencia: null,
    noDossie: 'doc-espelho-receita',
  }, {
    /* E uma BULA (fase 125), porque ela não existia em lugar nenhum — e sem a
       semente a pílula que separa um papel do outro nasceria invisível no
       protótipo (§6.19). */
    id: 'rc-fic-2', nome: 'Bula do colírio',
    em: new Date(Date.now() - 20 * 86400_000).toISOString().slice(0, 10),
    tipo: 'bula',
    prescritor: null, anexadoPor: 'Clara Bittencourt',
    anexadoEm: new Date(Date.now() - 19 * 86400_000).toISOString(),
    temArquivo: true, nomeDoArquivo: 'bula-colirio.png',
    arquivo: FOLHA_FICTICIA, mime: 'image/png', referencia: null,
    noDossie: 'doc-espelho-bula',
  }],
};

const CONVIVENCIAS: { id: string; personId: string; quem: string; comQuem: string;
                      vinculo: string; saiuEm: string; retornoPrevisto: string;
                      finalidade: string | null;
                      /* O RETORNO FICA (1060/1070). Antes o mock APAGAVA a linha
                         no retorno — `splice` —, e com ela ia embora tudo o que
                         a passagem e a ATA precisam mostrar: a hora da chegada,
                         quem recebeu, como ela chegou e o que trouxe. O servidor
                         não apaga nada: ele encerra (regra 14, e a regra 6). */
                      voltouEm?: string | null; recebidaPor?: string | null;
                      comoChegou?: string | null; trouxe?: string | null;
                      status?: 'em_andamento' | 'encerrada' }[] = [
  /*
   * UM RETORNO JÁ REGISTRADO, para o protótipo abrir com a entrega à vista.
   *
   * A lista nascia VAZIA, e o bloco da fase 88 some quando não há nada a
   * mostrar. Resultado: o `ensaio` e o `ensaio:acessibilidade` passaram verdes
   * sem nunca desenhar o bloco — a cor nova não foi conferida —, e o Marcelo
   * abria o arquivo sem ver a entrega. É a segunda metade da regra 14 outra
   * vez: o servidor de mentira respondendo PIOR que o servidor esconde um
   * sistema que existe (fase 89).
   *
   * Por que um retorno ENCERRADO, e não uma criança ainda fora: quem está fora
   * ganha o botão "Chegou" na lista da casa, e o bloco 13 do `ensaio:uso`
   * registra a chegada da Alice clicando nesse botão.
   *
   * O SEGUNDO MOTIVO QUE ESTAVA AQUI VENCEU, e a frase ficou mentindo. Ela
   * dizia que este servidor de mentira não tirava da chamada quem está com a
   * família; ele tira, desde a fase 89, e as duas consultas da chamada aqui
   * embaixo trazem o filtro com o comentário. Corrigida na fase 141, que é
   * quando a grade do dia passou a filtrar também. Frase de código que
   * envelhece é frase que mente — e esta explicava uma decisão de semente por
   * um defeito que já não existia.
   */
  retornoDeSemente(),
  /*
   * E UMA CRIANÇA AINDA FORA, para a tarefa de registrar a chegada existir
   * sozinha no roteiro. Sem ela, a chegada dependia de a técnica ter
   * registrado uma saída ANTES, na mesma aba — e o roteiro é aplicado uma
   * pessoa por vez, com o arquivo reaberto. O Felipe não tem dose na grade e
   * não aparece em nenhum ensaio; ele sai da chamada como no servidor.
   */
  ...foraDeSemente(),
  /*
   * E UMA IDA ANTIGA DA ALICE, encerrada há semanas (fase 118).
   *
   * O bloco "Convivência familiar" do perfil só existe com dado, e as duas
   * sementes acima são de outras crianças — o percurso dos ensaios abre o
   * perfil da Alice. Sem esta linha, o bloco nasceria invisível no protótipo
   * (§6.19), que é o mesmo defeito que a fase 89 corrigiu na lista da casa.
   *
   * Encerrada e no passado de propósito: uma ida ABERTA tiraria a Alice da
   * chamada, e é nela que metade dos ensaios entra.
   */
  {
    id: 'fs-semente-3', personId: 'p01', quem: 'Alice',
    comQuem: 'Avó Terezinha', vinculo: 'avo_f',
    saiuEm: emDias(-23, 10, 0), retornoPrevisto: emDias(-21, 18, 0),
    finalidade: 'Fim de semana com a avó materna.',
    voltouEm: emDias(-21, 17, 30), recebidaPor: 'Mário Silva',
    comoChegou: 'Chegou quieta e foi direto para o quarto; jantou mais tarde, com a educadora.',
    trouxe: 'Uma sacola de roupa e a bombinha que tinha ficado na casa da avó.',
    status: 'encerrada' as const,
  },
];

/**
 * A chegada da Helena cai SEMPRE no turno diurno, que é o plantão aberto do
 * protótipo, e SEMPRE no passado — calculada no fuso da instituição a partir
 * do relógio de quem abriu o arquivo. Horário fixo contaria histórias
 * diferentes às 8h e às 22h (armadilha 2 do §6).
 */
function foraDeSemente() {
  const base = new Date(isoNaInstituicao(HOJE)).getTime();
  const dia = (d: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(base + d * 86400_000));
  return [{
    id: 'fs-semente-2', personId: 'p06', quem: 'Felipe',
    comQuem: familiaDe('p06').mae, vinculo: 'genitora',
    saiuEm: new Date(isoNaInstituicao(dia(-2), '16:00')).toISOString(),
    retornoPrevisto: new Date(isoNaInstituicao(dia(2), '18:00')).toISOString(),
    finalidade: 'Visita estendida à mãe.',
    status: 'em_andamento' as const,
  }];
}

function retornoDeSemente() {
  const naInstituicao = (dias: number, hh: string) => {
    const base = new Date(isoNaInstituicao(HOJE)).getTime() + dias * 86400_000;
    const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo',
      year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(base));
    return new Date(isoNaInstituicao(dia, hh)).toISOString();
  };
  /* A chegada cai no turno de AGORA, pela regra de 25/09 (fase 157), uns
     quarenta minutos antes da hora: a passagem e a ATA do turno mostram a volta.
     Ela caía às 17h40 de noite, no turno do dia, e de noite a passagem não a
     mostrava (achado da fase 243, num ensaio à meia-noite). */
  const hhmm = horaDaTurnoNaInstituicao(new Date());
  const diaDaChegada = hhmm < INICIO_DO_DIURNO ? -1 : 0;
  const inicioDoTurno = periodoDaHora(hhmm) === 'diurno'
    ? naInstituicao(0, INICIO_DO_DIURNO) : naInstituicao(diaDaChegada, INICIO_DO_NOTURNO);
  const chegada = new Date(Math.max(new Date(inicioDoTurno).getTime(), Date.now() - 40 * 60000)).toISOString();
  return {
    id: 'fs-semente-1', personId: 'p08', quem: 'Helena',
    comQuem: familiaDe('p08').segundo, vinculo: familiaDe('p08').segundoVinculo,
    saiuEm: naInstituicao(diaDaChegada - 2, '10:00'),
    retornoPrevisto: naInstituicao(diaDaChegada, '18:00'),
    finalidade: 'Fim de semana com a madrinha.',
    voltouEm: chegada, recebidaPor: 'Tainá Souza',
    comoChegou: 'Chegou conversando e pediu para mostrar os desenhos que fez no fim de semana.',
    trouxe: 'Uma sacola de roupa limpa e o caderno de tarefas assinado pela madrinha.',
    status: 'encerrada' as const,
  };
}

const COBRANCAS: { id: string; incidentId: string; userId: string; quem: string;
                   pergunta: string; abertaEm: string; respondida: boolean;
                   origem: 'escala' | 'vinculo' }[] = [
  /* A ocorrência 'o2' é erro de medicamento — categoria que cobra relato.
     Joana já escreveu; Mário e Tainá ainda não. */
  { id: 'k1', incidentId: 'o2', userId: 'u6', quem: 'Joana Lima',
    pergunta: 'Houve erro de medicamento na casa no seu turno. Você presenciou alguma coisa?',
    abertaEm: emHoras(20, 10), respondida: true, origem: 'escala' },
  { id: 'k2', incidentId: 'o2', userId: 'u1', quem: 'Mário Silva',
    pergunta: 'Houve erro de medicamento na casa no seu turno. Você presenciou alguma coisa?',
    abertaEm: emHoras(20, 10), respondida: false, origem: 'escala' },
  { id: 'k3', incidentId: 'o2', userId: 'u7', quem: 'Tainá Souza',
    pergunta: 'Houve erro de medicamento na casa no seu turno. Você presenciou alguma coisa?',
    abertaEm: emHoras(20, 10), respondida: false, origem: 'escala' },
];

let COMPROMISSOS: Compromisso[] = [
  /*
   * A HORA DE SAIR E O ENDEREÇO (1000).
   *
   * A fase 76 acrescentou `horaSaida` e `endereco` ao compromisso, e o mock
   * plumbou os dois campos na resposta — e nenhum compromisso os PREENCHIA.
   * A agenda mostrava "15:00 · Fonoaudiologia · Clínica do Bairro — Centro" e
   * nunca "Sair 14:00 · estar lá 15:00", que é a coisa que o Marcelo pediu,
   * descrita pelo trânsito que cabe entre as duas horas. O campo existia, o
   * dado não — e o protótipo é a única coisa que ele abre.
   *
   * Este é o compromisso certo para carregá-los: consulta fora da casa, com
   * criança nomeada. O endereço vem separado do nome do lugar porque
   * "Clínica do Bairro — Centro" não se digita no aplicativo do ônibus.
   */
  { id: 'c1', tipo: 'saude', titulo: 'Fonoaudiologia', local: 'Clínica do Bairro — Centro',
    personId: 'p11', hora: '15:00', duracaoMin: 45, recorrencia: 'semanal', diasSemana: [2, 4],
    inicio: HOJE, fim: null,
    motivoSemPrazo: 'Tratamento contínuo conforme laudo fonoaudiológico, sem previsão de alta.',
    responsavelModo: 'pessoa', responsavelNome: 'Mário Silva',
    marcadoPor: 'Tatiane Moraes',
    horaSaida: '14:00', endereco: 'Rua das Laranjeiras dos Andradas, 1200 — Centro Histórico' },
  { id: 'c2', tipo: 'atividade', titulo: 'Reforço escolar', local: 'Sala de estudos',
    personId: null, hora: '16:00', duracaoMin: 60, recorrencia: 'semanal', diasSemana: [1, 3, 5],
    inicio: HOJE, fim: null, motivoSemPrazo: 'Acompanhamento pedagógico contínuo da casa.',
    responsavelModo: 'plantao', responsavelNome: null, marcadoPor: 'Lúcia Amaral' },
  { id: 'c3', tipo: 'visita', titulo: 'Visita da avó materna', local: 'Sala de visitas',
    personId: 'p02', hora: '14:00', duracaoMin: 90, recorrencia: 'quinzenal', diasSemana: [6],
    inicio: HOJE, fim: null, motivoSemPrazo: 'Convivência familiar autorizada, sem prazo na decisão.',
    responsavelModo: 'pessoa', responsavelNome: 'Tatiane Moraes',
    marcadoPor: 'Tatiane Moraes' },
];
/** O antes-e-depois de cada exceção marcada (0930). */
const EXCECOES_MEDICAMENTO: { id: string; prescriptionId: string; antes: boolean;
  depois: boolean; motivo: string; por: string; quando: string }[] = [];
const ESQUEMAS: EsquemaMock[] = [
  { id: 'esq1', medicamento: 'Colírio lubrificante', dose: '1 gota em cada olho',
    via: 'oftálmica', tipo: 'uso_continuo', status: 'ativa', rotulo: 'Na grade',
    acolhido: { id: 'p11', nome: 'Lara' }, condicaoUso: null,
    prescritor: 'Oftalmologia — Clínica do Bairro',
    /* A data do PAPEL, três dias antes de a casa começar a dar (fase 140): é a
       diferença entre as duas que a Enfermagem lê. */
    prescritaEm: '2026-05-29',
    inicio: '2026-06-01', fim: null,
    horarios: ['07:30', '19:30'], assinadaPor: 'Clara Bittencourt',
    assinadaEm: isoNaInstituicao('2026-06-01', '10:00'), motivoDaSuspensao: null,
    soEnfermagem: false, motivoSoEnfermagem: null },
  { id: 'esq2', medicamento: 'Amoxicilina 250 mg/5 mL', dose: '5 mL',
    via: 'oral', tipo: 'tratamento', status: 'ativa', rotulo: 'Na grade',
    acolhido: { id: 'p02', nome: 'Bruno' }, condicaoUso: null,
    prescritor: 'Pediatria — UBS do Bairro', inicio: '2026-08-28', fim: '2026-09-04',
    horarios: ['08:00', '16:00', '00:00'], assinadaPor: 'Clara Bittencourt',
    assinadaEm: isoNaInstituicao('2026-08-28', '09:20'), motivoDaSuspensao: null,
    soEnfermagem: false, motivoSoEnfermagem: null },
  { id: 'esq3', medicamento: 'Anti-histamínico', dose: '1 comprimido',
    via: 'oral', tipo: 'uso_continuo', status: 'suspensa', rotulo: 'Suspenso',
    acolhido: { id: 'p01', nome: 'Alice' }, condicaoUso: null,
    prescritor: 'Alergologia — Clínica do Bairro', inicio: '2026-04-10', fim: null,
    horarios: ['20:00'], assinadaPor: 'Clara Bittencourt',
    assinadaEm: isoNaInstituicao('2026-04-10', '11:00'),
    motivoDaSuspensao: 'Consulta de retorno em 12/08 na Clínica do Bairro: a alergologista '
      + 'suspendeu o uso contínuo e manterá só o inalador em crise.',
    soEnfermagem: false, motivoSoEnfermagem: null },
  /* Um esquema com a EXCEÇÃO marcada, para a demonstração mostrar como ela
     aparece para quem NÃO pode dar — que é o educador, à noite. */
  { id: 'esq4', medicamento: 'Insulina NPH', dose: '8 unidades',
    via: 'subcutânea', tipo: 'uso_continuo', status: 'ativa', rotulo: 'Na grade',
    /* p07 é a Gabi. O nome errado aqui fazia a mesma criança aparecer com
       dois nomes em duas telas do protótipo — numa demonstração, isso lê como
       "o sistema trocou o remédio de criança". */
    acolhido: { id: 'p07', nome: 'Gabi' }, condicaoUso: null,
    prescritor: 'Endocrinologia — Ambulatório de Referência', inicio: '2026-07-15', fim: null,
    horarios: ['07:00', '22:00'], assinadaPor: 'Clara Bittencourt',
    assinadaEm: isoNaInstituicao('2026-07-15', '08:40'), motivoDaSuspensao: null,
    soEnfermagem: true,
    motivoSoEnfermagem: 'Aplicação subcutânea com ajuste de dose pela glicemia; a Enfermagem '
      + 'orientou que a aplicação seja feita por ela, conforme a consulta de 15/07.' },
  /*
   * O ESQUEMA "QUANDO NECESSÁRIO" (1390), que faltava no catálogo.
   *
   * Sem ele o bloco do Dia nasceria vazio no único arquivo que o Marcelo abre
   * (§6.19) — e é justamente o remédio da madrugada, o caso que a fase 132
   * existe para resolver. Sem horário, de propósito: quem diz quando dar é a
   * condição escrita pela Enfermagem, não a grade.
   */
  { id: 'esq5', medicamento: 'Paracetamol 500 mg', dose: '1 comprimido',
    via: 'oral', tipo: 'quando_necessario', status: 'ativa', rotulo: 'Se necessário',
    acolhido: { id: 'p10', nome: 'Kauã' },
    condicaoUso: 'Dor de cabeça referida ou temperatura acima de 37,8 °C. Intervalo mínimo '
      + 'de 6 horas.',
    prescritor: 'Pediatria — UBS do Bairro', inicio: '2026-09-01', fim: null,
    horarios: [], assinadaPor: 'Clara Bittencourt',
    assinadaEm: isoNaInstituicao('2026-09-01', '09:10'), motivoDaSuspensao: null,
    soEnfermagem: false, motivoSoEnfermagem: null },
  /* Um remédio que a Enfermagem ativou no turno anterior (fase 310): é ele que o cartão do
     que mudou mostra, lido daqui, e não uma linha escrita à mão. "Se necessário", para não
     mexer na grade das doses. */
  { id: 'esq6', medicamento: 'Xarope de guaco', dose: '5 mL',
    via: 'oral', tipo: 'quando_necessario', status: 'ativa', rotulo: 'Se necessário',
    acolhido: { id: 'p11', nome: 'Lara' },
    condicaoUso: 'Tosse que atrapalha o sono. No máximo três vezes ao dia.',
    prescritor: 'Pediatria — UBS do Bairro', inicio: ANTERIOR.abre.slice(0, 10), fim: null,
    horarios: [], assinadaPor: 'Clara Bittencourt',
    assinadaEm: new Date(new Date(ANTERIOR.abre).getTime() + 2 * 3_600_000).toISOString(),
    motivoDaSuspensao: null, soEnfermagem: false, motivoSoEnfermagem: null },
];
/** O protocolo por período. O noturno fica em aberto de propósito (33.4.1). */
const PROTOCOLO: { periodo: string; enfermagem: boolean; educadorAutorizado: boolean;
                   nota: string | null; definidoEm: string | null }[] = [
  { periodo: 'diurno', enfermagem: true, educadorAutorizado: false,
    nota: 'Enfermagem presente das 7h às 19h.', definidoEm: isoNaInstituicao('2026-03-02', '10:00') },
];

const AUTORIZACOES: AutorizacaoMock[] = [];

/** Os conflitos de sincronização em aberto (§17.4). */
const CONFLITOS: {
  id: string; entidade: string; entidadeId: string | null; tipo: string;
  descricao: string; versaoA: Record<string, unknown>; versaoB: Record<string, unknown>;
  criadoEm: string; aberto: boolean;
}[] = [
  { id: 'cf1', entidade: 'medication_administration', entidadeId: 'd3',
    tipo: 'medication.confirm', aberto: true,
    descricao: 'A mesma dose foi confirmada duas vezes: uma no tablet que estava sem sinal '
      + 'e subiu às 23h, outra no aparelho com rede.',
    versaoA: {
      'medicamento': 'Amoxicilina 250 mg/5 mL',
      'estado': 'administrado_no_horario',
      'confirmada por': 'Tainá Souza',
      'horário do fato': '08:05',
      'chegou ao servidor': '08:05',
    },
    versaoB: {
      'medicamento': 'Amoxicilina 250 mg/5 mL',
      'estado': 'administrado_com_atraso',
      'confirmada por': 'Mário Silva',
      'horário do fato': '08:20',
      'chegou ao servidor': '23:04',
      'observação': 'Sem sinal na casa; registrado no tablet do plantão.',
    },
    criadoEm: emHoras(23, 4) },
];

/**
 * Os aparelhos institucionais da casa (§11.7, pendência #7).
 *
 * A demonstração começa com UM aparelho ativo e um revogado — porque o que a
 * folha precisa mostrar não é a lista cheia, é que o revogado NÃO some: as
 * doses que ele confirmou continuam rastreáveis.
 */
const APARELHOS: {
  id: string; rotulo: string; ativo: boolean; escopo: 'casa' | 'instituicao';
  registradoEm: string; revogadoEm: string | null;
  motivoRevogacao: string | null; ultimoUso: string | null;
}[] = [
  { id: 'ap1', rotulo: 'Tablet da sala da coordenação', ativo: true, escopo: 'casa',
    registradoEm: isoNaInstituicao('2026-03-02', '09:00'), revogadoEm: null, motivoRevogacao: null,
    ultimoUso: emHoras(8, 5) },
  { id: 'ap2', rotulo: 'Celular do plantão noturno (antigo)', ativo: false, escopo: 'casa',
    registradoEm: isoNaInstituicao('2025-11-10', '10:00'), revogadoEm: isoNaInstituicao('2026-06-18', '14:20'),
    motivoRevogacao: 'Aparelho devolvido à administração na troca dos equipamentos da casa.',
    ultimoUso: isoNaInstituicao('2026-06-17', '21:40') },
];

/** Cada decisão sobre quem pode administrar, com o que valia antes (0860). */
const DECISOES_PROTOCOLO: {
  id: string; periodo: string;
  antes: { enfermagem: boolean; educadorAutorizado: boolean } | null;
  depois: { enfermagem: boolean; educadorAutorizado: boolean };
  motivo: string; por: string; quando: string;
}[] = [];

/**
 * A exceção do 0930 viaja COM a dose, como no servidor (`pr.nurse_only`).
 *
 * Sem isto a grade do protótipo não sabe que aquele frasco não é do educador,
 * e a recusa só apareceria depois do clique — que é o defeito que a fase 75
 * corrigiu no servidor.
 */
function excecaoDaDose(medicamento: string) {
  const e = ESQUEMAS.find((x) => x.medicamento === medicamento);
  return {
    soEnfermagem: e?.soEnfermagem ?? false,
    motivoSoEnfermagem: e?.soEnfermagem ? e.motivoSoEnfermagem : null,
  };
}

let DOSES: DoseMock[] = [
  /* 08:30, e não 07:30 (fase 165): desde a regra de 25/09 o diurno começa às
     08:00, e às 07:30 esta dose era da NOITE. Durante o dia as doses "há 45
     minutos" e "daqui a 2 horas" caíam no diurno por coincidência; entre a
     meia-noite e as 6h o plantão diurno aberto ficava sem dose nenhuma, e o
     ensaio da passagem reprovava só nessa hora. */
  { id: 'd1', personId: 'p11', horario: emHoras(8, 30), medicamento: 'Colírio lubrificante',
    dose: '1 gota em cada olho', via: 'oftálmica', tipo: 'uso_continuo', condicaoUso: null,
    estado: 'aguardando_confirmacao', rotulo: 'Aguardando confirmação', pendente: true,
    confirmadaPor: null, administradaEm: null, observacao: null },
  { id: 'd2', personId: 'p11', horario: haMinutos(45), medicamento: 'Colírio lubrificante',
    dose: '1 gota em cada olho', via: 'oftálmica', tipo: 'uso_continuo', condicaoUso: null,
    estado: 'aguardando_confirmacao', rotulo: 'Aguardando confirmação', pendente: true,
    confirmadaPor: null, administradaEm: null, observacao: null },
  { id: 'd3', personId: 'p02', horario: haMinutos(300), medicamento: 'Amoxicilina 250 mg/5 mL',
    dose: '5 mL', via: 'oral', tipo: 'tratamento', condicaoUso: null,
    estado: 'administrado_no_horario', rotulo: 'Administrado no horário', pendente: false,
    confirmadaPor: 'Tainá Souza', administradaEm: emHoras(8, 5), observacao: null },
  { id: 'd4', personId: 'p02', horario: daquiA(120), medicamento: 'Amoxicilina 250 mg/5 mL',
    dose: '5 mL', via: 'oral', tipo: 'tratamento', condicaoUso: null,
    estado: 'aguardando_confirmacao', rotulo: 'Aguardando confirmação', pendente: true,
    confirmadaPor: null, administradaEm: null, observacao: null },
  /* A DOSE QUE NÃO É DO EDUCADOR, às 22h — depois de a Enfermagem ir embora.
     É o estado que a decisão de 08/09 criou, e sem ele o protótipo demonstra
     a regra só por escrito. */
  { id: 'd6', personId: 'p07', horario: emHoras(22, 0), medicamento: 'Insulina NPH',
    dose: '8 unidades', via: 'subcutânea', tipo: 'uso_continuo', condicaoUso: null,
    estado: 'aguardando_confirmacao', rotulo: 'Aguardando confirmação', pendente: true,
    confirmadaPor: null, administradaEm: null, observacao: null },
  /*
   * A DOSE "QUANDO NECESSÁRIO" DA MADRUGADA (1390) — e o que ela era antes.
   *
   * Esta linha vinha aqui `pendente: true`, "Aguardando confirmação". **O
   * servidor nunca produz isso**: prescrição "quando necessário" não tem
   * horário, então `app_generate_doses` não a alcança e ela não gera dose
   * nenhuma. O protótipo mostrava, todo dia, um remédio pendente que ninguém
   * deve dar — e a demonstração ensinava o contrário do sistema (regra 14).
   *
   * Agora ela é o que de fato existe: a dose que o educador DEU às 2h, com o
   * motivo escrito, esperando só o desfecho. O `s/n` na coluna da hora continua
   * exercitado, que é o caminho da folha da parede.
   */
  { id: 'd5', personId: 'p10', horario: emHoras(2, 10), medicamento: 'Paracetamol 500 mg',
    dose: '1 comprimido', via: 'oral', tipo: 'quando_necessario',
    condicaoUso: 'Dor de cabeça referida ou temperatura acima de 37,8 °C. Intervalo mínimo de 6 horas.',
    estado: 'administrado_no_horario', rotulo: 'Administrado no horário', pendente: false,
    confirmadaPor: 'Tainá Souza', administradaEm: emHoras(2, 10), observacao: null,
    motivoQuandoNecessario: 'Acordou às 2h dizendo que a cabeça doía muito; 37,9 °C na aferição. '
      + 'Ofereci água e ele não conseguiu voltar a dormir.',
    desfechoQuandoNecessario: null },
];
const RASCUNHOS_DA_ESCALA: RascunhoMock[] = [];

function diaRelativo(n: number): string {
  const d = new Date(isoNaInstituicao(HOJE));
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
}

const ESCALA: EscalaMock[] = (() => {
  const out: EscalaMock[] = [];
  const gente = [
    { userId: 'u1', quem: 'Mário Silva', cargo: 'educador' },
    { userId: 'u6', quem: 'Joana Lima', cargo: 'educador' },
    { userId: 'u7', quem: 'Tainá Souza', cargo: 'educador' },
    { userId: 'u2', quem: 'Lúcia Amaral', cargo: 'lider_diurno' },
  ];
  let n = 0;
  for (let d = -7; d <= 21; d++) {
    const data = diaRelativo(d);
    /* Dois buracos combinados: a noite de depois de amanhã e o dia do sábado
       seguinte. São eles que fazem o aviso aparecer na demonstração. */
    const semNoturno = d === 2;
    const semDiurno = d === 5;
    if (!semDiurno) {
      const p = gente[(d + 7) % 2];
      out.push({ id: `esc-${++n}`, ...p, data, turno: 'diurno',
        inicio: null, fim: null, nota: null,
        revogadaEm: null, motivoRevogacao: null, revogadaPor: null });
      if (d % 3 === 0) {
        const l = gente[3];
        out.push({ id: `esc-${++n}`, ...l, data, turno: 'diurno',
          inicio: null, fim: null, nota: null,
          revogadaEm: null, motivoRevogacao: null, revogadaPor: null });
      }
    }
    if (!semNoturno) {
      const p = gente[2 - ((d + 7) % 2)];
      out.push({ id: `esc-${++n}`, ...p, data, turno: 'noturno',
        inicio: null, fim: null, nota: null,
        revogadaEm: null, motivoRevogacao: null, revogadaPor: null });
    }
  }
  /* O EDUCADOR DA DEMONSTRAÇÃO NO TURNO ABERTO (fase 281): o Mário está na escala de
     hoje nos dois turnos e na noite de ontem, para escrever na ATA aberta a qualquer
     hora; na ATA do sábado, em que não está, ele vê o pedido para escrever. */
  for (const [d, turno] of [[0, 'diurno'], [0, 'noturno'], [-1, 'noturno']] as const) {
    const data = diaRelativo(d);
    if (!out.some((e) => e.userId === 'u1' && e.data === data && e.turno === turno)) {
      out.push({ id: `esc-${++n}`, ...gente[0], data, turno,
        inicio: null, fim: null, nota: null, revogadaEm: null, motivoRevogacao: null, revogadaPor: null });
    }
  }
  /* Uma retirada, para a demonstração mostrar que nada some: a linha fica
     riscada, com quem retirou e o motivo. */
  out.push({ id: 'esc-ret-1', userId: 'u6', quem: 'Joana Lima', cargo: 'educador',
    data: diaRelativo(3), turno: 'noturno', inicio: null, fim: null, nota: null,
    revogadaEm: emHoras(9, 15), motivoRevogacao: 'Trocou o plantão com a Tainá.',
    revogadaPor: 'Carla Menezes' });
  return out;
})();
/* A hora de uma linha da noite: de dia, a madrugada de hoje (a noite já fechou);
   de noite, a madrugada do turno em curso, e nunca depois de agora (fase 204).
   A `folga` diferente por linha guarda a ordem quando todas caem no teto. */
const naNoite = (h: number, m: number, folga: number) => !DE_NOITE ? emHoras(h, m)
  : atePassado(new Date(new Date(naData(DIA_DO_NOTURNO, h, m)).getTime() + 864e5).toISOString(),
    EM_CURSO.abre, folga);
const LINHAS_ATA: LinhaAtaMock[] = [
  { id: 'ln1', ataId: 'ata-noturna', autorId: 'u8', quem: 'Nélio Fontes',
    cargo: 'lider_noturno_geral',
    texto: 'A Maria não dormiu bem e fez xixi; troquei a roupa de cama e ela voltou a dormir. '
      + 'Vale ficar de olho amanhã à tarde.',
    restrita: false, quando: naNoite(4, 10, 16), escritaEm: naNoite(4, 12, 15) },
  { id: 'ln2', ataId: 'ata-noturna', autorId: 'u8', quem: 'Nélio Fontes',
    cargo: 'lider_noturno_geral',
    texto: 'O portão dos fundos ficou emperrado. Avisei a manutenção pelo caderno da casa.',
    restrita: false, quando: naNoite(5, 30, 12), escritaEm: naNoite(5, 31, 11) },
  { id: 'ln3', ataId: 'ata-noturna', autorId: 'u6', quem: 'Joana Lima',
    cargo: 'educador',
    texto: 'O Bruno acordou duas vezes com dor de barriga; tomou água e melhorou.',
    restrita: false, quando: naNoite(3, 5, 20), escritaEm: naNoite(3, 6, 19) },
  { id: 'ln4', ataId: 'ata-noturna', autorId: 'u3', quem: 'Carla Menezes',
    cargo: 'coordenador',
    texto: 'A visita da genitora da Alice, marcada para sexta, foi remarcada pela Vara. A '
      + 'equipe técnica conversa com ela antes de contar.',
    restrita: true, quando: naNoite(6, 40, 8), escritaEm: naNoite(6, 41, 7) },
  /* De noite, o turno anterior é o DIA, e quem entra lê a ATA dele: ela também
     tem linhas, e uma restrita, senão a regra da contagem sumiria justamente na
     ATA que a equipe da noite abre (fase 204). */
  ...(DE_NOITE ? [
    { id: 'ld1', ataId: 'ata-diurna', autorId: 'u7', quem: 'Tainá Souza',
      cargo: 'educador',
      texto: 'Todos foram à escola. O Bruno voltou com bilhete pedindo material de artes '
        + 'para quinta.',
      restrita: false, quando: naData(DIA_DO_NOTURNO, 13, 10), escritaEm: naData(DIA_DO_NOTURNO, 13, 12) },
    { id: 'ld2', ataId: 'ata-diurna', autorId: 'u7', quem: 'Tainá Souza',
      cargo: 'educador',
      texto: 'A Alice tossiu à tarde, sem febre. Ficou no pátio coberto e jantou bem.',
      restrita: false, quando: naData(DIA_DO_NOTURNO, 17, 40), escritaEm: naData(DIA_DO_NOTURNO, 17, 41) },
    { id: 'ld3', ataId: 'ata-diurna', autorId: 'u3', quem: 'Carla Menezes',
      cargo: 'coordenador',
      texto: 'A Vara pediu o relatório da Alice até sexta. A equipe técnica conversa com a '
        + 'genitora antes de a visita ser remarcada.',
      restrita: true, quando: naData(DIA_DO_NOTURNO, 15, 20), escritaEm: naData(DIA_DO_NOTURNO, 15, 22) },
  ] : []),
];

const LE_RESTRITA = ['coordenador', 'equipe_tecnica', 'lider_diurno',
                     'lider_noturno_geral', 'gestor_geral'];
const PEDIDOS_DE_LEITURA: PedidoLeituraMock[] = [
  { id: 'pl1', ataId: 'ata-noturna', quem: 'Tainá Souza', quemId: 'u9',
    cargo: 'enfermagem',
    motivo: 'Preciso saber como a Alice passou a noite antes de dar a dose das 9h.',
    em: DE_NOITE ? atePassado(new Date().toISOString(), EM_CURSO.abre, 3) : emHoras(8, 10),
    liberado: null, decidiuQuem: null, decidiuEm: null, motivoDaDecisao: null,
    retiradoEm: null, retiradoPor: null, motivoDaRetirada: null },
];
const DECIDE_LEITURA = ['equipe_tecnica', 'coordenador', 'lider_diurno'];
const PEDIDOS_DE_ESCRITA: PedidoDeEscrita[] = [];
function turnoDaAta(ataId: string): { data: string; turno: string } | null {
  const a = ATAS.find((x) => x.id === ataId);
  const p = a && PLANTOES.find((x) => x.id === a.plantaoId);
  return p ? { data: p.data ?? HOJE, turno: p.turno } : null;
}
function podeEscreverNaAta(ataId: string, papel: string, quemId: string): boolean {
  if (['equipe_tecnica', 'coordenador', 'enfermagem'].includes(papel)) return true;
  const t = turnoDaAta(ataId);
  if (!t) return true;
  if ((t.turno === 'diurno' && papel === 'lider_diurno') || (t.turno === 'noturno' && papel === 'lider_noturno_geral')) return true;
  const doTurno = ESCALA.filter((e) => e.data === t.data && e.turno === t.turno && !e.revogadaEm);
  if (!doTurno.length || doTurno.some((e) => e.userId === quemId)) return true;
  return PEDIDOS_DE_ESCRITA.some((x) => x.ataId === ataId && x.quemId === quemId && x.autorizado === true);
}
/* O LÍDER DECIDE A SUBSTITUIÇÃO DO TURNO DELE (fase 392), como o `app_decide_substituicao`
   do servidor: a técnica e a coordenação, sempre; cada líder, a atividade do turno dele. */
function decideSubstituicao(horario: string, papel: string): boolean {
  if (['equipe_tecnica', 'coordenador'].includes(papel)) return true;
  const turno = periodoDaHora(horaDaTurnoNaInstituicao(new Date(horario)));
  return (turno === 'diurno' && papel === 'lider_diurno') || (turno === 'noturno' && papel === 'lider_noturno_geral');
}
function decideEscritaNaAta(ataId: string, papel: string): boolean {
  const t = turnoDaAta(ataId);
  return papel === 'coordenador' || (t?.turno === 'diurno' && papel === 'lider_diurno')
    || (t?.turno === 'noturno' && papel === 'lider_noturno_geral');
}

function temLiberacao(ataId: string, quemId: string) {
  return PEDIDOS_DE_LEITURA.some((x) => x.ataId === ataId && x.quemId === quemId
    && x.liberado === true && !x.retiradoEm);
}

/** As linhas de uma ATA, já filtradas pelo que o cargo alcança. */
function linhasDaAta(ataId: string, papel: string, quemId = '') {
  const todas = LINHAS_ATA.filter((l) => l.ataId === ataId);
  const restritas = todas.filter((l) => l.restrita).length;
  /* A terceira porta (1540): a liberação por ATA e por pessoa, revogável. */
  const alcanca = LE_RESTRITA.includes(papel) || temLiberacao(ataId, quemId);
  const visiveis = alcanca ? todas : todas.filter((l) => !l.restrita);
  return {
    notas: visiveis.map((l) => ({
      id: l.id, autorId: l.autorId, quem: l.quem, cargo: l.cargo, profissao: profissaoDe(l.autorId, l.cargo),
      texto: l.texto, restrita: l.restrita,
      /* A cor escolhida do autor, como no servidor. Sem escolha, null — e a
         tela cai no tom automático. */
      corAutor: CORES_DA_LINHA.get(l.autorId) ?? null,
      quando: l.quando, escritaEm: l.escritaEm, propria: false,
      anexos: (l.anexos ?? []).map(({ conteudo: _c, ...x }) => x),
    })),
    restritas,
    restritasOcultas: restritas - visiveis.filter((l) => l.restrita).length,
    /* ESCREVER restrita continua sendo dos cargos — a liberação é para LER. */
    podeEscreverRestrita: LE_RESTRITA.includes(papel) && papel !== 'gestor_geral',
  };
}

/** O período com os dois turnos de TODOS os dias, como o servidor devolve. */
function escalaDoPeriodo(de: string, ate: string) {
  const dias: any[] = [];
  for (let d = new Date(isoNaInstituicao(de));
       d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }) <= ate;
       d.setDate(d.getDate() + 1)) {
    const data = d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    const doDia = ESCALA.filter((x) => x.data === data);
    /* A COR vem do mesmo mapa que a ATA usa (0990), como no servidor: ela é da
       PESSOA, e não do plantão. Um segundo mapa aqui faria a mesma educadora
       sair de um tom na ATA e de outro na escala (§6.14). */
    const comCor = (x: EscalaMock) => ({
      ...x, cor: CORES_DA_LINHA.get(x.userId) ?? null, profissao: profissaoDe(x.userId, x.cargo),
      substituiu: x.substituiu ?? null,
    });
    const vivos = (t: string) =>
      doDia.filter((x) => x.turno === t && !x.revogadaEm).map(comCor);
    dias.push({
      data,
      diurno: vivos('diurno'),
      noturno: vivos('noturno'),
      revogadas: doDia.filter((x) => x.revogadaEm).map(comCor),
      semNinguem: [
        ...(vivos('diurno').length ? [] : ['diurno']),
        ...(vivos('noturno').length ? [] : ['noturno']),
      ],
    });
  }
  const buracos = dias.flatMap((x) => x.semNinguem.map((t: string) => ({ data: x.data, turno: t })));
  return {
    de, ate, dias, turnosSemNinguem: buracos,
    aviso: buracos.length
      ? `${quantos(buracos.length, 'turno', 'turnos')} deste período ${buracos.length === 1 ? 'ainda não tem' : 'ainda não têm'} ninguém escalado. A escala `
        + 'informa quem devia estar; ela não impede ninguém de trabalhar.'
      : 'Todos os turnos deste período têm alguém escalado.',
  };
}

/** As linhas que a folha da parede desenha — o turno vazio sai ESCRITO. */
function linhasDaEscalaParaFolha(de: string, ate: string) {
  return escalaDoPeriodo(de, ate).dias.flatMap((d: any) => {
    const dos = (turno: 'diurno' | 'noturno') => (d[turno].length
      ? d[turno].map((p: any) => ({ data: d.data, turno, quem: p.quem, cargo: p.cargo,
                                    inicio: p.inicio, fim: p.fim, nota: p.nota }))
      : [{ data: d.data, turno, quem: null, cargo: null, inicio: null, fim: null, nota: null }]);
    return [...dos('diurno'), ...dos('noturno')];
  });
}

/**
 * OS REMÉDIOS DE UM TURNO (0940), para a passagem ler de volta.
 *
 * O recorte é o mesmo do servidor: 08:00–20:00 no diurno, 20:01–07:59 no noturno (157). Ele
 * lê a MESMA grade que a tela da Saúde mostra — se fosse uma lista à parte, a
 * demonstração poderia dizer "tudo confirmado" na passagem enquanto a Saúde
 * mostrava dose pendente, e o protótipo ensinaria a não olhar nem uma nem
 * outra.
 */
/**
 * A HORA NO FUSO DA INSTITUIÇÃO, e nunca a do aparelho.
 *
 * `new Date(iso).getHours()` devolve a hora LOCAL de quem abriu o arquivo. O
 * protótipo roda no celular de cada pessoa, e no celular da Casa 03 isso dá
 * certo por coincidência — Porto Alegre é o fuso da instituição. Em qualquer
 * outro fuso, e no navegador dos ensaios (que roda em UTC), a mesma dose e o
 * mesmo retorno caem no turno ERRADO: às 21h UTC uma chegada das 18h de Porto
 * Alegre era classificada como noturna, e o bloco não aparecia no plantão
 * diurno que estava aberto.
 *
 * É a regra 4.6 dentro do servidor de mentira, e ela vale aqui pelo mesmo
 * motivo que vale no servidor: quem decide o dia e o turno é o fuso da
 * instituição. No servidor isso é `app_fuso()`; aqui é isto.
 */
const horaNoTurno = (iso: string, turno: string) =>
  periodoDaHora(horaDaTurnoNaInstituicao(new Date(iso))) === turno;

function remediosDoTurno(turno: string) {
  const noTurno = (iso: string) => horaNoTurno(iso, turno);
  const doses = DOSES.filter((d) => noTurno(d.horario)).map((d) => ({
    id: d.id,
    acolhido: KIDS.find((k) => k.id === d.personId)?.nome ?? '—',
    medicamento: d.medicamento,
    previsto: d.horario,
    estado: d.estado,
    confirmou: d.confirmadaPor,
    soEnfermagem: ESQUEMAS.some(
      (e) => e.medicamento === d.medicamento && e.soEnfermagem),
    semResposta: d.estado === 'aguardando_confirmacao',
  }));
  const semResposta = doses.filter((d) => d.semResposta).length;
  /* "Alguém tem que dizer", e não "cada um tem que dizer": a cobrança é de
     quem assina primeiro. */
  const jaEscrito = PLANTOES.some((p) => !p.data && p.turno === turno
    && p.passagens.some((h) => (h.medicacao ?? '').trim().length > 0));
  return { doses, total: doses.length, semResposta, jaEscrito,
           exigeFrase: semResposta > 0 && !jaEscrito };
}
/**
 * AS CONVIVÊNCIAS FAMILIARES DO TURNO (1070), como o servidor devolve.
 *
 * Três situações, e a ordem é a da urgência de quem chega: quem VOLTOU no
 * turno, quem SAIU no turno, e quem CONTINUA fora. A terceira é a que o turno
 * seguinte mais usa — uma criança que saiu na terça e volta no domingo não
 * aparece em nenhum turno se o recorte for só o das bordas, e é justamente nos
 * dias do meio que ninguém sabe o que está acontecendo.
 *
 * O RECORTE É UMA JANELA COM DATA, como no servidor (1070) — e não só a hora.
 *
 * A primeira versão usava a hora do dia, como `remediosDoTurno`. Para doses
 * isso basta, porque a grade do protótipo é de um dia só. Para convivência
 * não: uma saída de dois dias atrás às 10h aparecia como "saiu neste turno"
 * no diurno de hoje, que é a mentira que a regra 14 descreve (fase 89). A
 * janela é a do turno CORRENTE ou do mais recente daquele período — que é o
 * que os dois cartões do protótipo representam.
 */
function janelaDoTurno(turno: string): [number, number] {
  /* A regra de 25/09 (fase 157), pelos horários de `turno.ts`: diurno
     [08:00, 20:01), noturno [20:01, 08:00 do dia seguinte). Antes das 08:00
     ainda é a noite de ontem. Esta era a SÉTIMA cópia do 7h–19h, escrita como
     `em(0, 7)` — a busca pela hora escrita não a achou; achou o ensaio. */
  const agora = horaDaTurnoNaInstituicao(new Date());
  const em = (dias: number, hhmm: string) =>
    new Date(isoNaInstituicao(HOJE, hhmm)).getTime() + dias * 86400_000;
  const madrugada = agora < INICIO_DO_DIURNO;
  if (turno === 'diurno') {
    return madrugada ? [em(-1, INICIO_DO_DIURNO), em(-1, INICIO_DO_NOTURNO)]
      : [em(0, INICIO_DO_DIURNO), em(0, INICIO_DO_NOTURNO)];
  }
  return madrugada ? [em(-1, INICIO_DO_NOTURNO), em(0, INICIO_DO_DIURNO)]
    : [em(0, INICIO_DO_NOTURNO), em(1, INICIO_DO_DIURNO)];
}

function convivenciasDoTurno(turno: string) {
  const [de, ate] = janelaDoTurno(turno);
  const noTurno = (iso: string) => {
    const t = new Date(iso).getTime();
    return t >= de && t < ate;
  };
  const agora = Date.now();
  const linhas = CONVIVENCIAS
    .map((f) => {
      const voltouNoTurno = !!f.voltouEm && noTurno(f.voltouEm);
      const saiuNoTurno = noTurno(f.saiuEm);
      /* Atravessa o turno: saiu antes dele e não voltou até o fim dele. */
      const atravessa = new Date(f.saiuEm).getTime() < de
        && (!f.voltouEm || new Date(f.voltouEm).getTime() >= ate);
      /* A ordem de teste importa: uma saída que começou E terminou no mesmo
         turno é 'voltou' — o que interessa é que ela está de volta. */
      const situacao = voltouNoTurno ? 'voltou'
        : saiuNoTurno ? 'saiu'
          : (atravessa ? 'fora' : null);
      if (!situacao) return null;
      return {
        id: f.id, personId: f.personId, acolhido: f.quem,
        comQuem: f.comQuem, vinculo: f.vinculo,
        situacao, saiuEm: f.saiuEm, retornoPrevisto: f.retornoPrevisto,
        voltouEm: f.voltouEm ?? null, recebidaPor: f.recebidaPor ?? null,
        comoChegou: f.comoChegou ?? null, trouxe: f.trouxe ?? null,
        /* Do RELÓGIO, nunca da criança. */
        atrasado: !f.voltouEm && agora >= new Date(f.retornoPrevisto).getTime(),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const peso = { voltou: 0, saiu: 1, fora: 2 } as Record<string, number>;
  return linhas.sort((a, z) => peso[a.situacao] - peso[z.situacao]);
}
/** Os vocabulários do armário — os mesmos de `medications.service.ts` (fase 161). */
const ORIGENS_MOCK: Record<string, string> = {
  compra: 'Compra', doacao: 'Doação', farmacia_publica: 'Farmácia pública (SUS)',
  familia: 'Trazido pela família', hospital: 'Hospital', outro: 'Outro',
};
const SAIDAS_MOCK: Record<string, string> = {
  descarte: 'Descarte (vencido ou impróprio)', perda: 'Perda (quebrou, caiu, sumiu)',
  devolucao: 'Devolução (à farmácia, à família ou ao hospital)',
};
const reaisMock = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
/* A conta do CNPJ é a do servidor, com as letras de julho de 2026 (fase 341). */
const cnpjConfereMock = (c: string) => cnpjConfere(c);
/* O número da nota para comparar, como o `app_numero_da_nota` do banco (fase 341). */
const numeroDaNota = numeroDaNotaRegra;
/** As métricas do armário, na forma de `medications.service.ts#metricas`. */
function metricasDoArmario() {
  const por = new Map<string, Record<string, number>>();
  for (const i of ESTOQUE) {
    const t: Record<string, number> = {};
    for (const m of MOVIMENTOS[i.id] ?? []) t[m.tipo] = (t[m.tipo] ?? 0) + Math.abs(m.quantidade);
    por.set(i.medicamento, t);
  }
  const hojeMs = new Date(isoNaInstituicao(HOJE)).getTime();
  const diasAte = (v: string | null) => (v ? (new Date(isoNaInstituicao(v)).getTime() - hojeMs) / 86_400_000 : null);
  return {
    doses: { administradas: 38, comAtraso: 3, recusadas: 2, naoAdministradas: 1, aguardando: 0 },
    armario: { itens: ESTOQUE.length, negativos: ESTOQUE.filter((i) => i.quantidade < 0).length,
               baixos: ESTOQUE.filter((i) => i.estoqueBaixo).length,
               vencidos: ESTOQUE.filter((i) => (diasAte(i.validade) ?? 1) < 0).length,
               vencendo: ESTOQUE.filter((i) => { const d = diasAte(i.validade); return d !== null && d >= 0 && d <= 30; }).length },
    /* A nota retirada não conta (fase 342). */
    compras: { notas: COMPRAS_MED.filter((c) => !c.retirada).length,
               totalCentavos: COMPRAS_MED.filter((c) => !c.retirada).reduce((n, c) => n + (c.totalCentavos ?? 0), 0),
               semPapel: COMPRAS_MED.filter((c) => !c.retirada && !c.temAnexo).length },
    porRemedio: [...por.entries()].sort((a, z) => a[0].localeCompare(z[0], 'pt-BR')).map(([remedio, t]) => ({
      remedio, entrada: t.entrada ?? 0, consumo: t.consumo ?? 0, descarte: t.descarte ?? 0,
      perda: t.perda ?? 0, devolucao: t.devolucao ?? 0, saidaComAcolhido: t.saida_com_acolhido ?? 0 })),
    aviso: 'Contam-se doses e caixas da CASA, nunca de uma criança nem de quem deu. Recusa é '
      + 'direito da criança e informação clínica, não falha de ninguém.',
  };
}
const ESTOQUE: ItemEstoque[] = [
  { id: 'e1', medicamento: 'Amoxicilina 250 mg/5 mL', unidade: 'frasco',
    quantidade: 2, personId: null, validade: '2027-01-31', estoqueBaixo: false,
    atualizadoEm: emHoras(9, 15) },
  { id: 'e2', medicamento: 'Colírio lubrificante', unidade: 'frasco',
    quantidade: 5, personId: null, validade: '2026-12-10', estoqueBaixo: false,
    atualizadoEm: emHoras(9, 20) },
  { id: 'e3', medicamento: 'Paracetamol 500 mg', unidade: 'comprimido',
    quantidade: 8, personId: null, validade: '2026-11-30', estoqueBaixo: true,
    atualizadoEm: emHoras(20, 30) },
  { id: 'e4', medicamento: 'Insulina — caneta', unidade: 'caneta',
    quantidade: 3, personId: 'p11', validade: '2026-10-05', estoqueBaixo: false,
    atualizadoEm: emHoras(9, 25) },
  /* O SALDO NEGATIVO (fase 161, §6.19): a dose nunca é bloqueada, e o frasco
     que chegou e ninguém lançou aparece assim — o número conta a verdade, e o
     aviso pede a contagem. Sem esta linha a entrega nasceria invisível. */
  { id: 'e5', medicamento: 'Ibuprofeno gotas', unidade: 'frasco',
    quantidade: -1, personId: null, validade: '2027-03-31', estoqueBaixo: false,
    atualizadoEm: emHoras(21, 10) },
];
const MOVIMENTOS: Record<string, MovimentoEstoque[]> = {
  e5: [
    { id: 'mv7', tipo: 'consumo', quantidade: -1, motivo: 'Dose das 21:00 confirmada.',
      quando: emHoras(21, 10), por: 'Joana Lima' },
    { id: 'mv8', tipo: 'consumo', quantidade: -1, motivo: 'Dose das 13:00 confirmada.',
      quando: emHoras(13, 5), por: 'Joana Lima' },
    { id: 'mv9', tipo: 'entrada', quantidade: 1, motivo: null, origem: 'Doação', lote: 'IBU0042',
      validadeDoLote: '2027-03-31', quando: emHoras(8, 0), por: 'Clara Bittencourt' },
  ],
  e1: [
    { id: 'mv1', tipo: 'entrada', quantidade: 3, motivo: null,
      quando: emHoras(9, 15), por: 'Clara Bittencourt' },
    { id: 'mv2', tipo: 'consumo', quantidade: -1, motivo: 'Dose das 08:00 confirmada.',
      quando: emHoras(8, 5), por: 'Joana Lima' },
  ],
  e2: [
    { id: 'mv3', tipo: 'entrada', quantidade: 6, motivo: null,
      quando: emHoras(9, 20), por: 'Clara Bittencourt' },
    { id: 'mv4', tipo: 'consumo', quantidade: -1, motivo: 'Dose das 20:00 confirmada.',
      quando: emHoras(20, 10), por: 'Joana Lima' },
  ],
  e3: [
    { id: 'mv5', tipo: 'entrada', quantidade: 20, motivo: null,
      quando: emHoras(9, 0), por: 'Clara Bittencourt' },
    /* A CONFERÊNCIA QUE NÃO FECHOU: é exatamente o caso que fez esta tela
       existir — quem abriu a gaveta achou menos do que o sistema dizia, e o
       movimento é o único lugar onde a diferença tem motivo e nome. */
    { id: 'mv6', tipo: 'ajuste', quantidade: -4, motivo: 'Conferência da gaveta: achei 8, o '
      + 'sistema dizia 12. Não achei registro das quatro.',
      quando: emHoras(20, 30), por: 'Carla Menezes' },
  ],
};
/** Quem marcou e quem tirou o sigilo de um registro de saúde (fase 287). */
const SIGILO_SAUDE: { atId: string | null; evId: string | null; sigiloso: boolean; motivo: string | null;
                      por: string; em: string }[] = [
  { atId: 'at-sig-1', evId: null, sigiloso: true, motivo: 'Pedido da equipe técnica.',
    por: 'Clara Bittencourt', em: isoNaInstituicao(diasAtras(12), '15:00') },
];
let TRIAGENS: Triagem[] = [
  { id: 't1', personId: 'p08', tipo: 'Consulta de pediatria', enviadaPor: 'Mário Silva',
    enviadaEm: emHoras(10, 40), assinada: false, assinadaPor: null, complemento: null,
    resumo: 'Consulta de rotina. Pediatra pediu exame de sangue e retorno em 30 dias. '
      + 'Receita anexada; vitamina D mantida.' },
  /* A URGÊNCIA QUE O MOTORISTA LEVOU (1400). Sem uma linha assim, o campo que
     esta fase ligou nasceria invisível no único arquivo que o Marcelo abre: é o
     caso real — quem levou não tem conta no sistema, e o nome dele não tinha
     onde caber a não ser no meio das observações, onde ninguém procura. */
  { id: 't2', personId: 'p09', tipo: 'Urgência odontológica', enviadaPor: 'Joana Lima',
    quemLevou: 'Seu Jorge, motorista da Fundação',
    /* Os dois momentos do papel (fase 140): chegou ansiosa e saiu tranquila. É a
       COMPARAÇÃO que a Enfermagem lê, e sem uma linha assim ela nasceria
       invisível no único arquivo que o Marcelo abre (§6.19). */
    comportamentoAoChegar: 'ansiosa_temerosa_chorosa', comportamentoAoSair: 'tranquila',
    enviadaEm: emHoras(16, 20), assinada: false, assinadaPor: null, complemento: null,
    resumo: 'Dor de dente referida depois do almoço. Atendido na unidade de saúde; '
      + 'prescrita amoxicilina 500 mg 8/8h por 7 dias.' },
  { id: 't3', personId: 'p15', tipo: 'Retorno de endocrinologia', enviadaPor: 'Tainá Souza',
    enviadaEm: emHoras(9, 10), assinada: true, assinadaPor: 'Clara Bittencourt',
    complemento: 'Grade de glicemia conferida com a receita nova antes de valer na casa.',
    resumo: 'Ajuste de dose conforme laudo. Glicemia antes das refeições mantida.' },
];

/**
 * ATENDIMENTOS DE SAÚDE — a linha única do §7.3.
 *
 * O protótipo não tinha nenhum, e por isso o painel devolvia `internacao: false`
 * e `retornoPendente: null` escritos na mão: não havia de onde tirar. Com estes
 * quatro, as três situações que a casa realmente vive aparecem — o retorno que
 * já venceu, o que ainda vem, e a internação em andamento.
 */
const ATENDIMENTOS: {
  id: string; personId: string; tipo: string; quando: string; local: string | null;
  especialidade: string | null; profissional: string | null; motivo: string | null;
  desfecho: string | null; status: string; retornoEm: string | null;
  /** Cumprido por uma consulta registrada depois (1665). */
  retornoFeito?: boolean;
  /** O sigilo por registro (fase 287) e quem registrou. */
  sigiloso?: boolean; autor?: string; autorId?: string;
}[] = [
  /* Uma consulta sigilosa da Alice (fase 287), marcada pela Enfermagem: quem não lê o
     sigilo vê só que existe, o dia e quem registrou. */
  { id: 'at-sig-1', personId: 'p01', tipo: 'consulta', quando: isoNaInstituicao(diasAtras(12), '10:00'),
    local: 'Ambulatório de especialidades', especialidade: 'Psiquiatria da infância',
    profissional: 'Dra. Helena Duarte (CRM 00000)', motivo: 'Primeira consulta de acompanhamento.',
    desfecho: 'Acompanhamento mensal combinado com a equipe técnica.',
    status: 'concluido', retornoEm: null, sigiloso: true, autor: 'Clara Bittencourt' },
  { id: 'at1', personId: 'p08', tipo: 'consulta', quando: isoNaInstituicao(diasAtras(21), '09:30'),
    local: 'UBS Centro', especialidade: 'Pediatria',
    profissional: 'Dra. Lívia Prates (CRM 00000)',
    motivo: 'Consulta de rotina do acolhimento.',
    desfecho: 'Solicitado exame de sangue; retorno marcado.',
    // Retorno que JÁ PASSOU: é a pendência que some quando ninguém a escreve.
    status: 'retorno_pendente', retornoEm: diasAtras(4) },
  { id: 'at2', personId: 'p08', tipo: 'exame', quando: isoNaInstituicao(diasAtras(9), '08:00'),
    local: 'Laboratório de análises', especialidade: null, profissional: null,
    motivo: 'Hemograma pedido na consulta de pediatria.',
    desfecho: 'Coleta realizada; resultado ainda não retirado.',
    status: 'concluido', retornoEm: null },
  { id: 'at3', personId: 'p15', tipo: 'retorno', quando: isoNaInstituicao(diasAtras(6), '14:00'),
    local: 'Ambulatório de especialidades', especialidade: 'Endocrinologia',
    profissional: 'Dr. Paulo Mendes (CRM 00000)',
    motivo: 'Retorno para ajuste de dose.',
    desfecho: 'Dose ajustada conforme laudo; nova avaliação em 60 dias.',
    status: 'retorno_pendente', retornoEm: diasAtras(-54) },
  { id: 'at4', personId: 'p09', tipo: 'urgencia', quando: isoNaInstituicao(diasAtras(1), '19:20'),
    local: 'Pronto-atendimento da região', especialidade: 'Odontologia',
    profissional: 'Equipe do plantão', motivo: 'Dor de dente referida depois do almoço.',
    desfecho: 'Prescrito antibiótico por 7 dias; orientado retorno se piorar.',
    status: 'concluido', retornoEm: null },
];

/** Cada emissão de Resumo de Saúde pede finalidade — e a finalidade fica. */
const RESUMOS: { id: string; personId: string; finalidade: string;
                 por: string; em: string; baixadoEm?: string | null;
                 offline?: boolean }[] = [
  // Gerado e nunca retirado: o papel que ninguém pegou não chegou a lugar
  // nenhum, e é por isso que ele continua aparecendo na lista.
  { id: 'res1', personId: 'p08', finalidade: 'consulta',
    por: 'Clara Bittencourt', em: isoNaInstituicao(diasAtras(22), '08:10'), baixadoEm: null },
  { id: 'res2', personId: 'p15', finalidade: 'exame',
    por: 'Clara Bittencourt', em: isoNaInstituicao(diasAtras(30), '11:00'),
    baixadoEm: isoNaInstituicao(diasAtras(30), '11:05') },
];

/**
 * OCORRÊNCIAS (§13).
 *
 * `exigeRevisao` = a categoria não encerra sem validação técnica ou da
 * coordenação. `restrita` = o registro nasce restrito: colega de plantão não
 * abre. Nenhuma delas se encerra sozinha, e nenhuma delas é classificada
 * pelo sistema — quem classifica é quem estava lá.
 */
const CATEGORIAS_OCORRENCIA = [
  { cod: 'violencia_ou_suspeita', label: 'Violência ou suspeita de violação', tom: 'c-crit',
    exigeRevisao: true, restrita: true },
  { cod: 'conflito_agressao', label: 'Conflito ou agressão', tom: 'c-warn',
    exigeRevisao: false, restrita: false },
  { cod: 'saida_nao_autorizada', label: 'Saída não autorizada', tom: 'c-move',
    exigeRevisao: false, restrita: false },
  { cod: 'erro_medicamento', label: 'Erro de medicamento', tom: 'c-med',
    exigeRevisao: true, restrita: false },
  { cod: 'emergencia_saude', label: 'Emergência de saúde', tom: 'c-crit',
    exigeRevisao: true, restrita: false },
  { cod: 'contencao', label: 'Contenção', tom: 'c-other', exigeRevisao: true, restrita: true },
  { cod: 'desorganizacao_relevante', label: 'Desorganização relevante', tom: 'c-info',
    exigeRevisao: false, restrita: false },
  { cod: 'dano_recusa_critica', label: 'Dano ou recusa crítica', tom: 'c-warn',
    exigeRevisao: false, restrita: false },
  { cod: 'outro', label: 'Outro', tom: 'c-mute', exigeRevisao: false, restrita: false },
];

/**
 * COMUNICAÇÃO EXTERNA (§13.6) — o vocabulário e o que já foi escrito.
 *
 * O protótipo demonstra o que mais importa aqui: as QUATRO ETAPAS e a ausência
 * de envio. Uma comunicação semeada fica em "aprovada e não entregue", que é o
 * estado que engana — parece pronto, e a criança continua sem que o órgão
 * saiba.
 */
/**
 * TIPOS DE ANEXO (§13.7). Anexo não é upload: é a REFERÊNCIA de um arquivo que
 * vive no Drive da instituição, com nome neutro e finalidade para abrir.
 */
const TIPOS_ANEXO = [
  { cod: 'documento_medico', label: 'Documento médico',
    ajuda: 'Receita, atestado, encaminhamento, laudo.',
    restritoPorPadrao: true, exigeJustificativa: false },
  { cod: 'comunicacao_oficial', label: 'Comunicação oficial',
    ajuda: 'Ofício recebido ou enviado, decisão, guia.',
    restritoPorPadrao: false, exigeJustificativa: false },
  { cod: 'foto_autorizada', label: 'Foto autorizada',
    ajuda: 'Só com autorização, e nunca na linha do tempo. Exige justificativa escrita.',
    restritoPorPadrao: true, exigeJustificativa: true },
  { cod: 'documento_escolar', label: 'Documento escolar',
    ajuda: 'Boletim, declaração de matrícula, comunicado da escola.',
    restritoPorPadrao: false, exigeJustificativa: false },
  { cod: 'documento_tecnico', label: 'Documento técnico',
    ajuda: 'Relatório ou parecer produzido pela equipe.',
    restritoPorPadrao: true, exigeJustificativa: false },
];
let ANEXOS: AnexoMock[] = [
  { id: 'ax1', ocorrenciaId: 'o2', tipo: 'documento_medico',
    nome: 'orientação da consulta de 31-08',
    referencia: 'RESTRITO/AI3/2026/08/saude/orientacao-3108.pdf',
    restrito: true, autor: 'Clara Bittencourt',
    arquivo: null, nomeDoArquivo: null, mime: null },
  /* O MESMO TIPO DE ANEXO, NA OUTRA FORMA (fase 108): este está guardado no
     sistema, e o botão de olho abre a folha. Os dois convivem de propósito —
     é assim que a casa vai encontrá-los, e a tela tem de dizer qual é qual. */
  { id: 'ax2', ocorrenciaId: 'o2', tipo: 'documento_escolar',
    nome: 'bilhete da escola sobre a semana',
    referencia: null,
    restrito: false, autor: 'Equipe técnica',
    arquivo: FOLHA_FICTICIA, nomeDoArquivo: 'bilhete-da-escola.png', mime: 'image/png' },
];
/** A contenção registrada por ocorrência (§13.3). */
const CONTENCOES: Record<string, Record<string, unknown>> = {};

const ORGAOS_EXTERNOS = [
  { cod: 'judiciario', label: 'Judiciário (Vara da Infância)' },
  { cod: 'conselho_tutelar', label: 'Conselho Tutelar' },
  { cod: 'ministerio_publico', label: 'Ministério Público' },
  { cod: 'saude', label: 'Rede de saúde' },
  { cod: 'escola', label: 'Escola' },
  { cod: 'rede', label: 'Outro serviço da rede' },
  { cod: 'outro', label: 'Outro' },
];
const CANAIS_EXTERNOS = [
  { cod: 'oficio', label: 'Ofício em papel' },
  { cod: 'email_institucional', label: 'E-mail institucional' },
  { cod: 'presencial', label: 'Entrega presencial' },
  { cod: 'telefone', label: 'Telefone' },
  { cod: 'sistema_externo', label: 'Sistema do órgão' },
];
let COMUNICACOES: ComunicacaoMock[] = [
  { id: 'c1', orgao: 'conselho_tutelar',
    destinatarioFuncional: 'Conselho Tutelar — Regional Centro', canal: 'oficio',
    status: 'aprovado',
    resumo: 'Comunicamos a saída não autorizada ocorrida em 31/08, o retorno às 23h15 '
      + 'acompanhado e as medidas adotadas pela unidade.',
    quando: emHoras(9, 20), aprovadaEm: emHoras(11, 5), entregueEm: null,
    ocorrenciaId: 'o1', responsavel: 'Tatiane Moraes', autorId: 'u3',
    personId: 'p01' },
  { id: 'c2', orgao: 'judiciario',
    destinatarioFuncional: 'Vara da Infância e Juventude — 1ª Vara', canal: 'oficio',
    status: 'entregue_manualmente',
    resumo: 'Encaminhamento do relatório semestral de acompanhamento, conforme determinação.',
    quando: emHoras(8, 0), aprovadaEm: emHoras(8, 40),
    entregueEm: new Date(Date.now() - 3 * 86_400_000).toISOString(),
    ocorrenciaId: null, responsavel: 'Carla Menezes', autorId: 'u4',
    personId: 'p01' },
];
let OCORRENCIAS: Ocorrencia[] = [
  { id: 'o1', categoria: 'saida_nao_autorizada', personId: 'p10',
    fato: 'Saiu pelo portão dos fundos por volta das 21h40. Retornou às 23h15, acompanhado.',
    medidas: 'Líder Noturno Geral acionado na hora; busca conforme protocolo da casa; '
      + 'acolhido recebido e avaliado pela equipe do plantão.',
    falaEspontanea: null, abertaPor: 'Joana Lima', abertaEm: emHoras(21, 55), quando: emHoras(21, 40),
    presentes: 'Joana Lima e Nélio Fontes.',
    contatos: 'Líder Noturno Geral às 21h45. Família informada pela coordenação às 23h30.',
    pendencias: 'Conversa da equipe técnica com o acolhido amanhã de manhã.',
    status: 'encerrada_operacional',
    avisados: ['Líder Diurno', 'equipe técnica', 'coordenação'],
    sinteses: [
      { id: 'oa1', autor: 'Nélio Fontes',
        texto: 'Etapa operacional encerrada às 23h40, com o acolhido na casa e sem lesão referida.',
        quando: emHoras(23, 40) },
    ] },
  { id: 'o2', categoria: 'erro_medicamento', personId: 'p02',
    fato: 'A dose das 8h foi ofertada com 40 minutos de atraso, por indisponibilidade do frasco na casa.',
    medidas: 'Enfermagem avisada na hora; frasco reposto do estoque da unidade; '
      + 'horário real anotado na grade.',
    falaEspontanea: null, abertaPor: 'Tainá Souza', abertaEm: emHoras(8, 45),
    status: 'aguardando_revisao_tecnica',
    avisados: ['Líder Diurno', 'equipe técnica', 'coordenação', 'Enfermagem'],
    sinteses: [] },
  /*
   * UMA OCORRÊNCIA COM BLOCO PROTEGIDO — §6.19 pela oitava vez, e desta vez a
   * lacuna ficou visível porque a Fundação decidiu QUEM o lê (fase 144).
   *
   * As duas ocorrências acima são de categorias não restritas e nasciam com
   * `falaEspontanea: null`: no único arquivo que o Marcelo abre, **o bloco
   * protegido não existia**. A regra mais cuidadosa do sistema — quem lê a fala
   * espontânea de uma criança — não tinha como ser mostrada a ninguém, e a
   * decisão de 22/09 chegaria à casa sem que o efeito dela aparecesse.
   *
   * O texto é curto e contido de propósito. Ele existe para a equipe ver COMO o
   * registro se comporta — quem alcança, quem não alcança, e a frase que a tela
   * dá a quem não alcança —, e não para ilustrar um caso. Dado fictício, como
   * todo o resto deste arquivo.
   */
  { id: 'o3', categoria: 'violencia_ou_suspeita', personId: 'p07',
    fato: 'Durante a arrumação do quarto, a acolhida falou sozinha sobre a casa da tia e '
      + 'pediu para não voltar no fim de semana. Nada foi perguntado.',
    medidas: 'Equipe técnica avisada na hora. Visita do fim de semana suspensa até a conversa '
      + 'com a técnica. Nenhuma pergunta feita à acolhida.',
    falaEspontanea: '"eu não quero ir pra casa da tia, lá tem um moço que fica no meu quarto."',
    sinaisObservados: 'Chorou ao falar e pediu para ficar perto da educadora o resto da tarde. '
      + 'Sem lesão visível.',
    protegidoPor: 'Joana Lima', protegidoPorCargo: 'educador',
    protegidoEm: emHoras(16, 20),
    abertaPor: 'Joana Lima', abertaEm: emHoras(16, 15),
    status: 'aguardando_revisao_tecnica',
    avisados: ['Líder Diurno', 'equipe técnica', 'coordenação'],
    sinteses: [] },
];
/*
 * A ATA do turno ANTERIOR já nasce semeada e FECHADA (0970).
 *
 * O protótipo só tinha o plantão de hoje, e "todos leem a ATA do turno
 * anterior" — o pedido do Marcelo — não teria o que mostrar: a tela responderia
 * "ainda não há plantão anterior", que é verdade no arquivo e mentira na casa.
 */
let ATAS: AtaMock[] = [
  { id: ANTERIOR.turno === 'noturno' ? 'ata-noturna' : 'ata-diurna', plantaoId: 's0', status: 'fechada', versao: 2,
    /* O que quem fechou deixou escrito para o turno seguinte, no campo de fechar com pendência. */
    pendencias: 'Ligar para a escola do Felipe para confirmar a reunião de quinta.', fechadaEm: ANTERIOR.fecha,
    fechadaPor: ANTERIOR.turno === 'noturno' ? 'Nélio Fontes' : 'Lúcia Amaral',
    /* O conteúdo é o do turno anterior: a noite, de dia; o dia, de noite (fase 204). */
    conteudo: ANTERIOR.turno === 'noturno' ? {
      intercorrencias: 'Noite tranquila, com dois despertares.',
      medicacao: 'Doses das 22h administradas e confirmadas.',
    } : {
      intercorrencias: 'Dia de escola sem intercorrência; tarde no pátio.',
      medicacao: 'Doses do dia administradas e confirmadas.',
    },
    adendos: [] },
  /* De noite, a ATA da noite é a do turno em curso, ainda aberta: é nela que
     moram as linhas semeadas, a restrita entre elas (fase 204). */
  ...(EM_CURSO.turno === 'noturno' ? [{ id: 'ata-noturna', plantaoId: 's1', status: 'aberta' as const, versao: 1,
    pendencias: null, fechadaEm: null, conteudo: {}, adendos: [] }] : []),
];
/*
 * As seções vêm do MESMO arquivo que o servidor usa.
 *
 * Aqui havia nove seções inventadas — "Presentes e ausências", "Visitas" —
 * enquanto o servidor serve as dezesseis do LIVRO ATA de papel da Casa 03. A
 * demonstração mostrava um formulário que a casa não usa, para quem entregou
 * o livro. `ata-secoes.ts` não importa nada, exatamente para poder ser lido
 * daqui.
 */
let ATA_GERAL = {
  id: 'g1', data: HOJE, status: 'aberta' as 'aberta' | 'fechada',
  pendencias: null as string | null, assinadaEm: null as string | null,
  casas: CASAS.map((c, i) => ({
    casaId: c.id, codigo: c.code, nome: c.name,
    // Casa sem chamado também entra: a ausência de demanda é registrada, não omitida.
    houveContato: i === 2 || i === 5,
    motivo: i === 2 ? 'Chamado às 02h10 — saúde; enfermagem orientou por telefone.'
          : i === 5 ? 'Visita de rotina às 01h20; sem intercorrência.' : null,
    acao: null as string | null, pendencias: null as string | null,
    ataNoturnaConfirmada: i !== 2,
    chegada: null as string | null, saida: null as string | null,
    /*
     * O QUE CONSTAVA ANTES (fase 138). A casa 6 já tem uma correção, e de
     * propósito: sem ela o bloco "Correções desta folha" nasceria invisível no
     * único arquivo que o Marcelo abre (§6.19), e a coisa que a decisão de 21/09
     * mais precisa mostrar é que **nada se apaga** ao corrigir.
     */
    correcoes: i === 5 ? [{
      por: 'Carla Menezes', em: emHoras(9, 40),
      motivo: 'O horário da visita estava 01h20; o registro da portaria mostra 00h50.',
      antes: {
        motivo: 'Visita de rotina às 01h20; sem intercorrência.',
        acao: null as string | null, pendencias: null as string | null,
        chegada: null as string | null, saida: null as string | null,
        houveContato: true as boolean | null,
      },
    }] : [] as { por: string; em: string; motivo: string;
                 antes: { motivo: string | null; acao: string | null;
                          pendencias: string | null; chegada: string | null;
                          saida: string | null; houveContato: boolean | null } }[],
  })),
};
const capa = (o: Partial<Record<string, any>> = {}) => ({
  ataId: uid(), plantaoId: uid(), status: 'fechada',
  pendencias: null, assinaturasFaltantes: 0, fechadaEm: null, fechadaPor: null,
  aditamentos: 0, episodios: 0, passagens: 3, ...o,
});
/**
 * A janela de consulta — a MESMA conta do servidor
 * (`kernel/common/tempo.ts`). Semana é de calendário, segunda a domingo, e
 * mês vai do dia 1 ao último. Se as duas contas divergirem, o protótipo
 * mostra um período e o sistema real mostra outro — e a diferença só
 * apareceria na frente da equipe.
 */
function janelaDeConsulta(escala: string, data: string): { de: string; ate: string } {
  if (escala === 'dia') return { de: data, ate: data };
  if (escala === '30dias') {
    const inicio = new Date(Date.parse(`${data}T00:00:00Z`) - 29 * 86_400_000);
    return { de: inicio.toISOString().slice(0, 10), ate: data };
  }
  if (escala === 'mes') {
    const [ano, mes] = data.split('-').map(Number);
    const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
    return { de: `${data.slice(0, 7)}-01`,
             ate: `${data.slice(0, 7)}-${String(ultimo).padStart(2, '0')}` };
  }
  const d = new Date(`${data}T00:00:00Z`);
  const recuo = (d.getUTCDay() + 6) % 7;
  const segunda = new Date(d.getTime() - recuo * 86_400_000);
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  return { de: iso(segunda), ate: iso(new Date(segunda.getTime() + 6 * 86_400_000)) };
}

const ARQUIVO_ATAS: AtaArquivada[] = [
  { data: diasAtras(1),
    diurno: capa({ fechadaEm: emHoras(19, 10), fechadaPor: 'Lúcia Amaral' }),
    noturno: capa({ status: 'fechada_com_pendencia', assinaturasFaltantes: 1,
                    pendencias: 'Mário Silva saiu antes do fim do turno e não assinou '
                      + 'a passagem. Fechada com pendência, sem assinatura em nome dele.',
                    episodios: 1, passagens: 2,
                    fechadaEm: emHoras(7, 20), fechadaPor: 'Nélio Fontes' }),
    geral: { id: null, status: 'fechada', houveContato: true, categoria: 'saude',
             motivo: 'Chamado às 02h10 — Bruno com febre; enfermagem orientada por telefone.',
             acao: 'Fui à casa, acompanhei a medicação e conferi o registro.',
             pendencias: null, chegada: emHoras(2, 25), saida: emHoras(3, 40),
             /*
              * UMA CORREÇÃO JÁ FEITA (fase 138), na linha desta casa e no lugar
              * onde a coordenação a lê. Sem ela, o "Antes constava" nasceria
              * invisível no único arquivo que o Marcelo abre (§6.19).
              */
             correcoes: [{
               por: 'Lúcia Amaral', em: emHoras(8, 15),
               motivo: 'O horário da saída estava 04h10; o registro da portaria mostra 03h40.',
               antes: {
                 motivo: 'Chamado às 02h10 — Bruno com febre; enfermagem orientada por telefone.',
                 acao: 'Fui à casa e acompanhei a medicação.',
                 pendencias: null, chegada: emHoras(2, 25), saida: emHoras(4, 10),
                 houveContato: true,
               },
             }] } },
  { data: diasAtras(2),
    diurno: capa({ fechadaEm: emHoras(19, 5), fechadaPor: 'Lúcia Amaral' }),
    noturno: capa({ fechadaEm: emHoras(7, 5), fechadaPor: 'Nélio Fontes', passagens: 2 }),
    geral: { id: null, status: 'fechada', houveContato: false, categoria: null,
             motivo: null, acao: null, pendencias: null, chegada: null, saida: null } },
  { data: diasAtras(5),
    diurno: capa({ aditamentos: 1, fechadaEm: emHoras(19, 30),
                   fechadaPor: 'Carla Menezes' }),
    noturno: null,
    geral: null },
];

/*
 * MESES DE LIVRO NO PROTÓTIPO (fase 206).
 *
 * O pedido de 12/10 foi um calendário com as ATAs de todos os meses desde que a
 * casa começou a usar o sistema, e um calendário de três dias não mostra nada.
 * O servidor tem o livro de verdade; aqui ele é escrito por um sorteio com
 * semente na DATA, para que o mesmo dia conte sempre a mesma história, e com
 * frases do dia a dia de uma casa: escola, febre, visita, telefonema, a ronda.
 * Nenhuma frase compara crianças nem as qualifica: o que se escreve é o fato.
 */
/* Seis meses de livro (fase 226): o que a casa teria escrito desde abril. */
const INICIO_DO_LIVRO = diasAtras(183);
/** O que cada capa do arquivo tem dentro, pelo id do plantão. */
const HISTORIA_DO_ARQUIVO = new Map<string, HistoriaDoTurno>();

function sorteioDoDia(data: string) {
  let h = 2166136261;
  /* Cada casa conta a sua história (fase 225): a semente da casa-modelo é vazia,
     e o livro dela continua o mesmo. */
  for (const ch of cfg.semente + data) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let x = h >>> 0;
  const proximo = () => {
    x = (x + 0x6D2B79F5) >>> 0;
    let t = x;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    chance: (p: number) => proximo() < p,
    um: <T,>(xs: readonly T[]): T => xs[Math.floor(proximo() * xs.length)],
    entre: (a: number, b: number) => a + Math.floor(proximo() * (b - a + 1)),
  };
}

const EQUIPE_DO_DIA = [
  { quem: 'Tainá Souza', userId: 'u7' },
  { quem: 'Mário Silva', userId: 'u1' },
  { quem: 'Joana Lima', userId: 'u6' },
];
/* A noite é da mesma equipe da casa, em rodízio: quem assina tem de estar no quadro. */
const EQUIPE_DA_NOITE = [
  { quem: 'Joana Lima', userId: 'u6' },
  { quem: 'Mário Silva', userId: 'u1' },
];
const ACOLHIDOS_DO_DIA = [
  'Café às 7h30 com todos; {a} e {b} foram para a escola de van, os menores para a creche. Almoço tranquilo e tema de casa até as 16h.',
  'Manhã de escola. À tarde, oficina de desenho na sala de estudos; {a} terminou o cartaz do aniversário da casa.',
  'Sem aula hoje (conselho de classe). Manhã no pátio com bola e corda, tarde de filme na sala. Todos almoçaram bem.',
  'Escola no horário. {a} voltou mais cedo com dor de cabeça; ficou em repouso e melhorou depois do lanche.',
  'Dia de futebol na quadra do bairro com o educador social. {a} e {b} levaram o lanche e voltaram às 17h.',
  'Manhã de faxina dos quartos com música; tarde de jogos de tabuleiro. {a} ensinou o dominó para {b}.',
  'Escola e tema de casa. {a} pediu ajuda com frações e fizemos juntos na mesa da cozinha.',
  'Passeio ao Parque da Redenção à tarde, com lanche. Voltamos às 17h30, todos juntos.',
  'Manhã de escola; à tarde, corte de cabelo para {a}, {b} e mais três, no salão parceiro.',
  'Dia de chuva: atividades na sala, pintura e massinha com os menores, leitura com os maiores.',
  'Escola no horário. Reunião de pais na escola de {a}: fui eu, e a professora elogiou a leitura.',
  'Horta pela manhã com a turma dos menores; colhemos alface para o almoço. Tarde de tema e banho.',
];
const ACOLHIDOS_DA_NOITE = [
  'Janta às 19h e banho em sequência. Todos deitados às 22h; ronda à meia-noite e às 3h sem intercorrência.',
  '{a} demorou a dormir, pediu para conversar; ficamos na sala até as 23h e depois dormiu. Ronda sem intercorrência.',
  'Noite tranquila. {a} acordou com sede às 2h, tomou água e voltou a dormir.',
  'Janta e novela com os maiores até as 21h30. {a} teve pesadelo às 4h; acolhida, luz do corredor acesa, dormiu de novo.',
  'Todos dormiram até as 22h30. {a} tossiu de madrugada: travesseiro alto e água, sem febre.',
  'Noite de sexta, filme na sala com pipoca até as 22h. Ronda à meia-noite e às 3h, todos dormindo.',
  'Janta tranquila. {a} e {b} discutiram pela televisão; conversamos, combinaram a vez de cada um e se acertaram.',
  '{a} acordou com frio às 3h; cobertor a mais, e dormiu de novo.',
  'Noite calma. Preparei as mochilas da escola com {a} e {b} antes de dormir.',
  'A luz do banheiro de cima queimou às 21h; usamos o de baixo. Todos dormiram às 22h.',
];
const CONVIVENCIA = [
  'Visita da avó de {a} à tarde, das 15h às 17h, acompanhada por mim na sala de visitas.',
  'Videochamada de {a} com a mãe às 18h, combinada com a técnica. Ficou contente depois.',
  'O tio de {a} trouxe roupas e um bolo; ficou meia hora na portaria com ela.',
  'Ligação do pai de {a}, no horário combinado. Conversaram por vinte minutos.',
];
const SAUDE = [
  'Consulta de rotina de {a} na unidade de saúde às 9h, acompanhada por mim. Sem alteração.',
  '{a} foi ao dentista às 14h; restauração feita, volta em 30 dias.',
  'Vacina da gripe de {a} e {b} na unidade de saúde. Carteira atualizada no dossiê.',
  'Exame de vista de {a} no ambulatório; receita de óculos entregue à técnica.',
];
const NOTAS_DO_DIA = [
  '{a} voltou da escola com bilhete da professora; está na mochila dela.',
  'A van da escola atrasou vinte minutos; avisei a coordenação da escola por telefone.',
  'Faltou leite para o lanche da tarde; a cozinha já pediu para amanhã.',
  '{a} ganhou medalha na gincana da escola e quer mostrar para a técnica.',
  'O conserto do chuveiro do banheiro de cima ficou para amanhã cedo.',
  '{a} pediu para ligar para a avó no fim de semana; anotei para a técnica combinar.',
  'Entreguei o uniforme novo de {a} e de {b}; os antigos foram para a doação.',
  '{a} esqueceu o casaco na escola; a professora vai guardar.',
  'Reunião rápida com a técnica sobre a rotina de tema de casa dos maiores.',
  '{a} começou o curso de violão no sábado de manhã, no centro comunitário.',
];
const NOTAS_DA_NOITE = [
  '{a} pediu para ligar para a avó amanhã cedo; combinado com a técnica.',
  'Ronda das 3h: todos dormindo, porta da frente trancada, gás fechado.',
  '{a} acordou com dor de ouvido às 1h; compressa morna, dormiu às 1h40. Fica para a Enfermagem olhar de manhã.',
  'A geladeira da cozinha fez barulho a noite toda; anotei para a manutenção.',
  '{a} e {b} ficaram acordados conversando até as 23h; pedi silêncio duas vezes, e dormiram.',
  'Faltou papel higiênico no banheiro de baixo; reposto do estoque.',
  'Separei a roupa da escola de {a} que estava molhada no varal.',
];
const PENDENCIAS = [
  '{e} saiu antes do fim do turno por motivo de saúde e não assinou a passagem. Fechada com pendência, sem assinatura em nome dele ou dela.',
  'A escala dizia três educadores e só dois vieram; {e} avisou a falta às 6h. Fechada com pendência.',
  'O armário de remédios ficou sem conferência no fim do turno; a Enfermagem confere de manhã.',
  '{e} estava em atendimento externo com uma criança e assina quando voltar.',
];
const EPISODIOS_DO_LIVRO = [
  { classificacao: 'briga_conflito', relato: '{a} e {b} discutiram pelo controle da televisão e houve empurrão. Separados, conversa com cada um, e se acalmaram em dez minutos.' },
  { classificacao: 'desorganizacao', relato: '{a} chorou muito depois do telefonema da família e jogou o travesseiro. Ficamos juntos na varanda até se acalmar.' },
  { classificacao: 'saude', relato: '{a} teve febre de 38,2 às 21h. Antitérmico conforme a prescrição, Enfermagem avisada por telefone, febre baixou às 22h30.' },
  { classificacao: 'saida_nao_autorizada', relato: '{a} saiu pelo portão às 19h40 sem avisar e voltou sozinho às 20h15. Conversa ao voltar; técnica avisada.' },
  { classificacao: 'medicamento', relato: 'A dose das 20h de {a} foi dada às 21h10, porque estava no banho; registrado na grade com as duas horas.' },
];
const CONTATOS_DA_GERAL = [
  { categoria: 'saude', motivo: 'Chamado às 23h40 por febre de {a}; orientação por telefone e retorno às 0h30.', acao: 'Orientei a medicação prescrita e pedi nova medida às 0h30.' },
  { categoria: 'falta_de_pessoal', motivo: 'A casa ficou com um educador só até as 21h30 por falta avisada em cima da hora.', acao: 'Remanejei um educador da ARM2 até as 23h.' },
  { categoria: 'ocorrencia', motivo: 'Conflito entre dois acolhidos às 22h; a equipe separou e conversou.', acao: 'Passei na casa às 22h40 e conferi que estavam todos deitados.' },
  { categoria: 'outro_apoio', motivo: 'Faltou luz no bairro das 0h às 1h20.', acao: 'Levei lanternas e fiquei até a luz voltar.' },
];

function gerarLivroDaCasa(): AtaArquivada[] {
  const feitos = new Set(ARQUIVO_ATAS.map((d) => d.data));
  const nomes = KIDS.map((k) => k.nome);
  const out: AtaArquivada[] = [];
  const ultimo = diasAtras(3);
  for (let t = Date.parse(`${INICIO_DO_LIVRO}T12:00:00Z`); ; t += 86_400_000) {
    const data = new Date(t).toISOString().slice(0, 10);
    if (data > ultimo) break;
    if (feitos.has(data)) continue;
    const r = sorteioDoDia(data);
    const semana = new Date(`${data}T12:00:00Z`).getUTCDay();
    const fimDeSemana = semana === 0 || semana === 6;
    const preencher = (txt: string) => {
      const a = r.um(nomes);
      let b = r.um(nomes);
      if (b === a) b = nomes[(nomes.indexOf(a) + 3) % nomes.length];
      return txt.replace(/\{a\}/g, a).replace(/\{b\}/g, b);
    };
    const hora = (base: string, h: number, m: number) => {
      const [y, mo, d] = base.split('-').map(Number);
      const dia = new Date(Date.UTC(y, mo - 1, d) + (h >= 24 ? 86_400_000 : 0)).toISOString().slice(0, 10);
      return new Date(isoNaInstituicao(dia, `${h % 24}:${m}`)).toISOString();
    };
    /* A primeira semana do livro só tem o diurno: a casa começou pelo dia,
       como a Casa 03 começou o piloto. É o que o calendário mostra vazio. */
    const comecoDoLivro = Date.parse(data) - Date.parse(INICIO_DO_LIVRO) < 7 * 86_400_000;
    const turno = (qual: 'diurno' | 'noturno') => {
      const noite = qual === 'noturno';
      const equipe = noite ? EQUIPE_DA_NOITE : EQUIPE_DO_DIA;
      const presentes = r.chance(0.12) ? [r.um(equipe)] : equipe.filter(() => r.chance(0.8));
      if (presentes.length === 0) presentes.push(equipe[0]);
      const pendente = r.chance(0.07);
      const faltou = pendente ? r.um(equipe) : null;
      const episodios = r.chance(noite ? 0.1 : 0.08) ? [r.um(EPISODIOS_DO_LIVRO)] : [];
      const aditamento = !pendente && r.chance(0.03);
      const fecha = noite ? hora(data, 32, r.entre(5, 40)) : hora(data, 20, r.entre(0, 35));
      const fechadaPor = noite ? presentes[0].quem : 'Lúcia Amaral';
      const conteudo: Record<string, string> = {
        equipe_presente: presentes.map((p) => p.quem).join(', '),
        acolhidos: preencher(r.um(noite ? ACOLHIDOS_DA_NOITE : ACOLHIDOS_DO_DIA)),
        saida_nao_autorizada: episodios.some((e) => e.classificacao === 'saida_nao_autorizada')
          ? 'Sim. Detalhe no episódio registrado no turno.' : 'Não.',
        enfermagem: episodios.some((e) => e.classificacao === 'saude')
          ? 'Sim, por telefone, com orientação seguida.' : 'Não.',
        medicamentos: noite ? 'Doses das 20h e das 22h dadas e conferidas na grade.'
          : 'Doses da manhã e do almoço dadas e conferidas na grade.',
        orientacoes: noite ? 'Acordar os da escola às 6h30. Conferir as mochilas.'
          : 'Janta às 19h. Banho dos menores antes da novela.',
      };
      if (!noite && fimDeSemana) conteudo.convivencia_familiar = preencher(r.um(CONVIVENCIA));
      if (!noite && !fimDeSemana && r.chance(0.3)) conteudo.saude_deslocamentos = preencher(r.um(SAUDE));
      if (!noite && r.chance(0.2)) conteudo.ligacoes = preencher(r.um(CONVIVENCIA));
      const notas = Array.from({ length: r.entre(1, 3) }, (_, i) => ({
        hora: noite ? hora(data, 21 + i * 2, r.entre(0, 59)) : hora(data, 9 + i * 3, r.entre(0, 59)),
        texto: preencher(r.um(noite ? NOTAS_DA_NOITE : NOTAS_DO_DIA)),
        ...r.um(presentes),
      }));
      const passagens = presentes
        .filter((p) => !faltou || p.userId !== faltou.userId)
        .map((p) => ({ ...p, cargo: 'educador', hora: fecha }));
      if (!noite) passagens.push({ quem: 'Lúcia Amaral', userId: 'u2', cargo: 'lider_diurno', hora: fecha });
      const plantaoId = uid();
      HISTORIA_DO_ARQUIVO.set(plantaoId, {
        abre: noite ? hora(data, 20, 1) : hora(data, 8, 0),
        conteudo, notas, passagens,
        episodios: episodios.map((e) => {
          const [a, b] = [r.um(KIDS), r.um(KIDS)];
          return { hora: noite ? hora(data, 21, r.entre(0, 59)) : hora(data, 15, r.entre(0, 59)),
                   acolhidoId: a.id, acolhido: a.nome, classificacao: e.classificacao,
                   relato: e.relato.replace(/\{a\}/g, a.nome).replace(/\{b\}/g, b.id === a.id ? 'outro acolhido' : b.nome),
                   quem: presentes[0].quem };
        }),
      });
      return capa({
        plantaoId,
        status: pendente ? 'fechada_com_pendencia' : 'fechada',
        pendencias: pendente ? r.um(PENDENCIAS).replace(/\{e\}/g, faltou!.quem) : null,
        assinaturasFaltantes: pendente ? 1 : 0,
        fechadaEm: fecha, fechadaPor,
        aditamentos: aditamento ? 1 : 0,
        episodios: episodios.length,
        passagens: passagens.length,
      });
    };
    const diurno = turno('diurno');
    const noturno = comecoDoLivro ? null : turno('noturno');
    const contato = !comecoDoLivro && r.chance(0.18) ? r.um(CONTATOS_DA_GERAL) : null;
    out.push({
      data, diurno, noturno,
      geral: comecoDoLivro ? null : contato
        ? { id: null, status: 'fechada', houveContato: true, categoria: contato.categoria,
            motivo: preencher(contato.motivo), acao: contato.acao, pendencias: null,
            chegada: hora(data, 23, r.entre(0, 50)), saida: hora(data, 24, r.entre(10, 50)) }
        : { id: null, status: 'fechada', houveContato: false, categoria: null,
            motivo: null, acao: null, pendencias: null, chegada: null, saida: null },
    });
  }
  return out;
}
ARQUIVO_ATAS.push(...gerarLivroDaCasa());

/* Um dia passado de uma criança, para os Atendimentos do perfil (fase 208). */
function diaDaCrianca(data: string, pid: string, nome: string) {
  const r = sorteioDoDia(`${data}:${pid}`);
  const semana = new Date(`${data}T12:00:00Z`).getUTCDay();
  const util = semana !== 0 && semana !== 6;
  const em = (h: number, m: number) => new Date(isoNaInstituicao(data, `${h}:${m}`)).toISOString();
  const ev = (id: string, at: string, kind: string, title: string, state: string, responsible: string | null) => ({
    id: `dia:${data}:${pid}:${id}`, source: 'prototipo', at, kind, title, personId: pid, personName: nome,
    houseId: CASA.id, state, severity: 'normal', responsible, actions: [], note: null });
  const quem = r.um(['Tainá Souza', 'Mário Silva', 'Joana Lima']);
  const out = [
    ev('cafe', em(7, 30), 'refeicao', 'Café da manhã', 'Presente', quem),
    ev('almoco', em(12, 0), 'refeicao', 'Almoço', 'Presente', quem),
    ev('janta', em(19, 0), 'refeicao', 'Janta', 'Presente', r.um(['Joana Lima', 'Mário Silva'])),
  ];
  if (util) out.push(ev('escola', em(13, 15), 'saida', 'Escola', r.chance(0.92) ? 'Foi à escola' : 'Faltou: dor de cabeça, ficou em repouso', quem));
  if (r.chance(0.45)) out.push(ev('ativ', em(16, r.entre(0, 30)), 'atividade',
    r.um(['Tema de casa', 'Oficina de desenho', 'Futebol na quadra', 'Leitura na sala de estudos', 'Horta']),
    'Concluída no horário', quem));
  if (r.chance(0.12)) out.push(ev('saude', em(10, 0), 'saude', r.um(['Consulta de rotina na unidade de saúde', 'Dentista']), 'Atendimento registrado', 'Tatiane Moraes'));
  if (!util && r.chance(0.5)) out.push(ev('visita', em(15, 0), 'plantao', 'Visita da família na sala de visitas', 'Registrada na portaria', 'Paulo Brandão'));
  return out;
}
ARQUIVO_ATAS.sort((x, y) => (x.data < y.data ? 1 : -1));

/** A capa da ATA de hoje, montada a partir do plantão vivo. */
function capaDoPlantao(turno: string) {
  const s = PLANTOES.find((x) => !x.data && x.turno === turno);
  return s ? capaDe(s) : null;
}
function capaDe(s: (typeof PLANTOES)[number]) {
  const a = ataDo(s.id);
  const faltam = s.esperados.filter(
    (e) => !s.passagens.some((p) => p.userId === e.userId)).length;
  return { ataId: a.id, plantaoId: s.id, status: a.status === 'aberta' ? 'rascunho' : a.status,
    pendencias: a.pendencias, assinaturasFaltantes: faltam,
    fechadaEm: a.fechadaEm, fechadaPor: a.fechadaEm ? 'Lúcia Amaral' : null,
    aditamentos: 0, episodios: 0, passagens: s.passagens.length };
}

/**
 * A linha DESTA casa na ATA Geral Noturna de hoje — e só ela. O recorte é
 * feito aqui, do lado do servidor de mentira, pelo mesmo motivo do servidor
 * de verdade: se a tela recebesse as oito e escondesse sete, a primeira tela
 * nova perderia a proteção.
 */
function linhaDaCasaNaGeral() {
  const linha = ATA_GERAL.casas.find((c) => c.casaId === CASA.id);
  if (!linha) return null;
  return { id: null as string | null, status: ATA_GERAL.status,
    houveContato: linha.houveContato, categoria: null as string | null,
    motivo: linha.motivo, acao: linha.acao, pendencias: linha.pendencias,
    chegada: null as string | null, saida: null as string | null };
}

/**
 * COFRE DE ACESSOS.
 *
 * A coordenação tem a guarda e precisa destes acessos. O que muda em relação
 * à planilha não é o guardar — é o cofre ter porta: a lista mostra a DICA, a
 * senha só aparece com finalidade escrita, e cada abertura fica com nome e
 * hora. No protótipo a "cifra" é de mentira; no sistema real nem quem
 * administra o banco lê a senha.
 */
/** Tipos de acesso, nos códigos do servidor (§6.10). */
const TIPOS_CREDENCIAL = [
  { cod: 'gov_br', label: 'gov.br' },
  { cod: 'inss', label: 'INSS / Meu INSS' },
  { cod: 'ctps', label: 'Carteira de Trabalho Digital' },
  { cod: 'banco', label: 'Banco / poupança social' },
  { cod: 'escola', label: 'Portal da escola' },
  { cod: 'outro', label: 'Outro acesso' },
];
const COFRE: Credencial[] = [
  { id: 'v1', personId: 'p01', tipoCodigo: 'gov_br', qual: null, login: '000.000.000-00',
    dica: 'F••••••••3 (13)', senha: 'Ficticia@2013', responsavel: 'Coordenação da Casa 03',
    observacao: null, atualizadoEm: emHoras(7, 40) },
  { id: 'v2', personId: 'p01', tipoCodigo: 'banco', qual: null, login: 'ag. 0000 · c/ 00000-0',
    dica: 'P••••••••1 (11)', senha: 'Poupanca#1', responsavel: 'Coordenação da Casa 03',
    observacao: null, atualizadoEm: emHoras(7, 45) },
  { id: 'v3', personId: 'p02', tipoCodigo: 'inss', qual: null, login: '000.000.000-00',
    dica: 'M•••••••0 (10)', senha: 'MeuINSS@10', responsavel: 'Coordenação da Casa 03',
    observacao: null, atualizadoEm: emHoras(8, 10) },
  { id: 'v4', personId: 'p10', tipoCodigo: 'ctps', qual: null, login: '000.000.000-00',
    dica: 'C•••••••7 (12)', senha: 'CtpsFicti@7', responsavel: 'Coordenação da Casa 03',
    observacao: null, atualizadoEm: emHoras(8, 30) },
];
/** Histórico POR ACOLHIDO, como no servidor. */
let COFRE_HIST: { personId: string; quando: string; quem: string;
                  finalidade: string | null; acao: string; excepcional: boolean }[] = [
  { personId: 'p01', quem: 'Carla Menezes', acao: 'abertura', quando: emHoras(9, 12),
    finalidade: 'Atualizar cadastro do benefício no gov.br', excepcional: false },
  /* O Gestor Geral da casa fictícia é o Gilberto. Estava 'João Gestor
    ', que não existe em lugar nenhum — e numa tela cujo assunto
     inteiro é QUEM abriu o cofre e para quê, um nome sem dono é a pior linha
     possível do histórico. */
  { personId: 'p01', quem: 'Gilberto Assis', acao: 'abertura excepcional', quando: emHoras(8, 5),
    finalidade: 'Coordenadora em licença; benefício vencia na semana', excepcional: true },
  { personId: 'p01', quem: 'Carla Menezes', acao: 'cadastro',
    quando: emHoras(7, 40), finalidade: null, excepcional: false },
];
/**
 * REUNIÕES E COMBINADOS (§9.4).
 *
 * O que a equipe estabeleceu, escrito num lugar só. Escreve a técnica e a
 * coordenação; lê todo mundo da casa — inclusive quem não estava na reunião,
 * que é quem mais precisa.
 */
const TIPOS_REUNIAO_MOCK = [
  { code: 'equipe', label: 'Reunião de equipe' },
  { code: 'tecnica', label: 'Reunião técnica' },
  { code: 'extraordinaria', label: 'Reunião extraordinária' },
  { code: 'capacitacao', label: 'Capacitação' },
  { code: 'supervisao', label: 'Supervisão' },
];
const SITUACAO_COMBINADO: Record<string, string> = {
  vigente: 'Vigente', cumprido: 'Cumprido',
  revogado: 'Revogado', substituido: 'Substituído por outro',
};
const REUNIOES: ReuniaoMock[] = [
  { id: 'rn1', data: diasAtras(3), tipo: 'equipe',
    titulo: 'Organização das saídas para a escola',
    participantes: 'Carla Menezes, Tatiane Moraes, Joana Lima, Mário Silva e a '
      + 'Enfermagem.',
    pauta: 'Horários de saída, quem acompanha cada criança e o que fazer quando falta '
      + 'gente no turno.',
    notas: 'A escola mudou o horário da saída da tarde. A equipe combinou dois ajustes, '
      + 'registrados abaixo, e a coordenação ficou de avisar a Enfermagem sobre o novo '
      + 'horário da medicação da volta.',
    por: 'Tatiane Moraes', registradaEm: isoNaInstituicao(diasAtras(3), '16:40') },
  { id: 'rn2', data: diasAtras(24), tipo: 'tecnica',
    titulo: 'Revisão dos PIAs do trimestre',
    participantes: 'Tatiane Moraes e Carla Menezes.',
    pauta: 'Prazos de revisão e o que falta de documento em cada dossiê.',
    notas: 'Combinado que o dossiê é conferido junto com o PIA, para não descobrir '
      + 'documento vencido na véspera da audiência.',
    por: 'Tatiane Moraes', registradaEm: isoNaInstituicao(diasAtras(24), '15:10') },
];
let COMBINADOS: CombinadoMock[] = [
  { id: 'cb1', reuniaoId: 'rn1',
    texto: 'A partir de segunda, a saída para a fono é com a educadora do turno da tarde, '
      + 'e não mais com quem estiver de folga entrando mais cedo.',
    responsavel: 'Turno da tarde', prazo: null, situacao: 'vigente',
    motivoDaSituacao: null, mudadoPor: null, mudadoEm: null,
    por: 'Tatiane Moraes', criadoEm: isoNaInstituicao(diasAtras(3), '16:45'),
    historico: [] },
  { id: 'cb2', reuniaoId: 'rn1',
    texto: 'Ninguém entra no quarto do Bruno sem bater e esperar resposta — inclusive na '
      + 'ronda da noite, que passa a bater antes de abrir.',
    responsavel: 'Todos os turnos', prazo: null, situacao: 'vigente',
    motivoDaSituacao: null, mudadoPor: null, mudadoEm: null,
    por: 'Carla Menezes', criadoEm: isoNaInstituicao(diasAtras(3), '16:52'),
    historico: [] },
  { id: 'cb3', reuniaoId: 'rn2',
    texto: 'O dossiê é conferido junto com a revisão do PIA, e o que estiver vencido entra '
      + 'na pauta da reunião seguinte.',
    responsavel: 'Equipe técnica', prazo: diasAtras(-45), situacao: 'vigente',
    motivoDaSituacao: null, mudadoPor: null, mudadoEm: null,
    por: 'Tatiane Moraes', criadoEm: isoNaInstituicao(diasAtras(24), '15:20'),
    historico: [] },
  // O encerrado NÃO some: ele fica, com o motivo, porque a equipe cumpriu ele
  // durante semanas e precisa entender por que parou.
  { id: 'cb4', reuniaoId: 'rn2',
    texto: 'A conferência do armário de medicação passa a ser às quintas, no fim do turno '
      + 'da tarde.',
    responsavel: 'Enfermagem', prazo: null, situacao: 'revogado',
    motivoDaSituacao: 'A Enfermagem passou a vir às terças. A conferência foi para a terça, '
      + 'e o combinado novo está registrado.',
    mudadoPor: 'Carla Menezes', mudadoEm: isoNaInstituicao(diasAtras(10), '11:00'),
    por: 'Tatiane Moraes', criadoEm: isoNaInstituicao(diasAtras(24), '15:25'),
    historico: [{ de: 'Vigente', para: 'Revogado',
      motivo: 'A Enfermagem passou a vir às terças. A conferência foi para a terça, e o '
        + 'combinado novo está registrado.',
      quem: 'Carla Menezes', quando: isoNaInstituicao(diasAtras(10), '11:00') }] },
];

/** A reautenticação vale enquanto a página estiver aberta. */
let cofreLiberado = false;

/**
 * BENEFÍCIOS E DADOS BANCÁRIOS (§6.10) — os campos da planilha real.
 *
 * A planilha "DADOS BANCÁRIOS - AI 03" tem número do benefício, operação da
 * conta, nome da agência e a coluna PENDÊNCIA BANCÁRIA, que é o motivo de ela
 * existir. O banco tinha as colunas desde a migração 055 e o serviço nunca as
 * leu; aqui elas aparecem para que a demonstração mostre a casa como ela é.
 */
const TIPOS_BENEFICIO_MOCK = [
  { cod: 'bpc', label: 'BPC — Benefício de Prestação Continuada' },
  { cod: 'pensao', label: 'Pensão' },
  { cod: 'poupanca_institucional', label: 'Poupança institucional' },
  { cod: 'bolsa_familia', label: 'Bolsa Família / transferência de renda' },
  { cod: 'auxilio_judicial', label: 'Valor depositado por decisão judicial' },
  { cod: 'outro', label: 'Outro benefício ou conta' },
];
const SITUACOES_BENEFICIO_MOCK = [
  { cod: 'ativo', label: 'Ativo' },
  { cod: 'em_regularizacao', label: 'Em regularização' },
  { cod: 'encerrado', label: 'Encerrado' },
];
const BENEFICIOS: BeneficioMock[] = [
  { id: 'b1', personId: 'p01', tipo: 'bpc', numero: '000.000.000-0',
    banco: 'Banco do Bairro', agencia: '0000', agenciaNome: 'Agência Centro',
    conta: '00000-0', operacao: '013', situacao: 'ativo',
    pendenciaBancaria: false, pendenciaNota: null,
    observacoes: 'Saque mensal acompanhado pela coordenação, com recibo arquivado.',
    temAcessoGov: true, responsavelPeloAcesso: 'Coordenação da Casa 03',
    ondeEstaGuardado: 'Guardada no cofre de acessos deste sistema.',
    atualizadoEm: emHoras(7, 50), atualizadoPor: 'Carla Menezes' },
  // A pendência é o caso que a planilha existe para lembrar.
  { id: 'b2', personId: 'p01', tipo: 'poupanca_institucional', numero: null,
    banco: 'Banco do Bairro', agencia: '0000', agenciaNome: 'Agência Centro',
    conta: '11111-1', operacao: '023', situacao: 'em_regularizacao',
    pendenciaBancaria: true,
    pendenciaNota: 'Conta bloqueada por falta de atualização cadastral. Atendimento agendado '
      + 'na agência para o dia 12; levar certidão de nascimento e a guia de acolhimento.',
    observacoes: null,
    temAcessoGov: false, responsavelPeloAcesso: null, ondeEstaGuardado: null,
    atualizadoEm: emHoras(8, 20), atualizadoPor: 'Carla Menezes' },
  { id: 'b3', personId: 'p02', tipo: 'pensao', numero: '111.111.111-1',
    banco: 'Banco do Bairro', agencia: '0001', agenciaNome: 'Agência Norte',
    conta: '22222-2', operacao: null, situacao: 'ativo',
    pendenciaBancaria: false, pendenciaNota: null,
    observacoes: 'Depósito por decisão judicial; extrato conferido todo mês.',
    temAcessoGov: false, responsavelPeloAcesso: null, ondeEstaGuardado: null,
    atualizadoEm: emHoras(9, 5), atualizadoPor: 'Carla Menezes' },
];
/** Quem abriu, alterou — ou TENTOU e foi recusado. A tentativa não some. */
let BENEFICIO_HIST: { personId: string; quando: string; quem: string;
                      finalidade: string | null; acao: string; recusada: boolean }[] = [
  { personId: 'p01', quem: 'Carla Menezes', acao: 'consulta',
    quando: emHoras(9, 30), finalidade: 'Conferir a conta para o saque do BPC de setembro',
    recusada: false },
  { personId: 'p01', quem: 'Mário Silva', acao: 'tentativa recusada',
    quando: emHoras(8, 55), finalidade: null, recusada: true },
  { personId: 'p01', quem: 'Carla Menezes', acao: 'alteração',
    quando: emHoras(8, 20), finalidade: 'Registro da pendência informada pelo banco',
    recusada: false },
];
let TRANSFERENCIAS: Transferencia[] = [
  { id: 'x1', caixa: 'recebida', nomeCivil: 'Kauã Teixeira', nome: 'Kauã', idade: 16,
    outraCasa: 'AI4 · Abrigo Institucional 4',
    motivo: 'Aproximação da rede de apoio familiar materna, que reside no bairro desta unidade.',
    pedidaPor: 'Cátia Rezende', pedidaEm: emHoras(16, 20), situacao: 'solicitada',
    justificativa: null, decididaPor: null, decididaEm: null,
    mensagens: [{ id: 'm1', casa: 'AI4', autor: 'Cátia Rezende',
      texto: 'Temos relatório escolar e da equipe técnica prontos para enviar assim que houver aceite.',
      em: emHoras(16, 25) }] },
  { id: 'x2', caixa: 'enviada', nomeCivil: 'Helena Prado', nome: 'Helena', idade: 6,
    outraCasa: 'ARM2 · Casa-Lar ARM2',
    motivo: 'Perfil de casa-lar indicado pela equipe técnica depois da audiência concentrada.',
    pedidaPor: 'Carla Menezes', pedidaEm: emHoras(10, 0), situacao: 'solicitada',
    justificativa: null, decididaPor: null, decididaEm: null, mensagens: [] },
  { id: 'x3', caixa: 'enviada', nomeCivil: 'Enzo Farias', nome: 'Enzo', idade: 13,
    outraCasa: 'AI1 · Abrigo Institucional 1',
    motivo: 'Pedido da equipe técnica para reaproximação de irmãos.',
    pedidaPor: 'Tatiane Moraes', pedidaEm: emHoras(9, 0), situacao: 'devolvida',
    justificativa: 'Sem vaga no perfil etário até o fim do mês; sugerimos reavaliar em 30 dias.',
    decididaPor: 'Coordenação AI1', decididaEm: emHoras(11, 0), mensagens: [] },
];

/**
 * ACOMPANHAMENTOS E RELATÓRIOS.
 *
 * A automação cria a PENDÊNCIA e nunca escreve a avaliação: os eixos nascem
 * vazios. Aprovado não se edita — corrigir gera a versão seguinte, e a
 * anterior continua legível como estava.
 */
const EIXOS = [
  { cod: 'saude', label: 'Saúde, alimentação e medicamentos' },
  { cod: 'escola', label: 'Escola, cursos e atividades' },
  { cod: 'convivencia', label: 'Convivência e desenvolvimento' },
  { cod: 'familia', label: 'Família, rede e situação judicial' },
];
const FONTES_CANDIDATAS: Record<string, FonteMock[]> = {
  f2: [
    { entidade: 'activity', id: 'fc1', tipo: 'atividade', origem: 'Linha do tempo',
      titulo: 'Consulta odontológica', quando: emDias(-9, 14, 0),
      autor: 'Joana Lima', classificacao: 'operacional', resumo: 'Realizada' },
    /* O atendimento da psicologia (fase 218): como referência, sem o que foi trabalhado. */
    { entidade: 'technical_session', id: 'fc-atend', tipo: 'atendimento_tecnico',
      origem: 'Atendimentos da equipe técnica', titulo: 'Psicologia', quando: emDias(-6, 15, 0),
      autor: 'Tatiane Moraes', classificacao: 'restrito', resumo: '1 arquivo anexado' },
    { entidade: 'health_evolution', id: 'fc2', tipo: 'saude', origem: 'Evoluções de saúde',
      titulo: 'Consulta', quando: emDias(-9, 16, 30), autor: 'Joana Lima',
      classificacao: 'operacional',
      resumo: 'Voltou tranquilo, sem dor referida; comeu bem no jantar.' },
    { entidade: 'incident', id: 'fc3', tipo: 'ocorrencia', origem: 'Ocorrências',
      titulo: 'conflito_agressao', quando: emDias(-6, 21, 10),
      autor: 'Mário Silva', classificacao: 'operacional',
      resumo: 'Discussão por causa do revezamento do videogame; separados e conversados '
        + 'na mesma noite, sem ferimento.' },
    /* A RESTRITA: aparece, e sem o texto. Esconder que ela existe faria a
       técnica procurar noutro lugar; mostrar o texto poria conteúdo sensível
       numa folha que se imprime (precedente da fase 121). */
    { entidade: 'incident', id: 'fc4', tipo: 'ocorrencia', origem: 'Ocorrências',
      titulo: 'violencia_ou_suspeita', quando: emDias(-4, 19, 45),
      autor: 'Tatiane Moraes', classificacao: 'restrito', resumo: null },
    { entidade: 'activity', id: 'fc5', tipo: 'atividade', origem: 'Linha do tempo',
      titulo: 'Reunião de responsáveis na escola', quando: emDias(-2, 9, 0),
      autor: 'Tatiane Moraes', classificacao: 'operacional', resumo: 'Realizada' },
  ],
  f3: [
    { entidade: 'activity', id: 'fc6', tipo: 'atividade', origem: 'Linha do tempo',
      titulo: 'Entrega do trabalho de ciências', quando: emDias(-3, 10, 0),
      autor: 'Mário Silva', classificacao: 'operacional',
      resumo: 'Realizada com atraso combinado' },
  ],
};
/** As já escolhidas — o POST acrescenta aqui, e a lista volta marcada. */
const FONTES_ESCOLHIDAS: { followupId: string; entidade: string; id: string }[] = [
  { followupId: 'f2', entidade: 'health_evolution', id: 'fc2' },
];

let ACOMPANHAMENTOS: Acompanhamento[] = [
  { id: 'f1', personId: 'p01', tipo: 'mensal', periodo: 'agosto de 2026', situacao: 'pendente',
    versao: 1, redator: null, aprovador: null, eixos: {}, devolucao: null, historico: [] },
  { id: 'f2', personId: 'p02', tipo: 'mensal', periodo: 'agosto de 2026', situacao: 'em_aprovacao',
    versao: 1, redator: 'Tatiane Moraes', aprovador: null, devolucao: null,
    eixos: {
      saude: 'Consulta odontológica realizada em 12/08, sem intercorrências.',
      escola: 'Frequência regular; reunião de responsáveis em 20/08.',
      convivencia: 'Participou das atividades coletivas e combinou o revezamento do videogame.',
      familia: 'Visita da avó materna autorizada em 16/08.',
    },
    historico: [{ id: 'h1', quem: 'Tatiane Moraes', acao: 'enviado para aprovação',
      em: emHoras(11, 0), nota: null }] },
  { id: 'f3', personId: 'p03', tipo: 'semanal', periodo: 'semana de 24 a 30 de agosto',
    situacao: 'rascunho', versao: 1, redator: 'Tatiane Moraes', aprovador: null,
    devolucao: null, eixos: { escola: 'Entregou o trabalho de ciências em atraso combinado com a escola.' },
    historico: [] },
  { id: 'f4', personId: 'p04', tipo: 'mensal', periodo: 'julho de 2026', situacao: 'aprovado',
    versao: 1, redator: 'Tatiane Moraes', aprovador: 'Carla Menezes',
    devolucao: null,
    eixos: {
      saude: 'Dieta sem lactose mantida; sem intercorrência no período.',
      escola: 'Boletim do semestre entregue; sem faltas.',
      convivencia: 'Boa adaptação ao quarto novo.',
      familia: 'Sem visitas no período; contato telefônico autorizado mantido.',
    },
    historico: [{ id: 'h2', quem: 'Carla Menezes', acao: 'aprovado',
      em: emHoras(8, 0), nota: null }] },
];
/** O que foi feito com cada relatório depois de escrito: exportações e aprovação (revisão de 11/11). */
const RASTRO_DOS_RELATORIOS = new Map<string, { id: string; acao: string; codigo: string; quando: string;
  por: string; finalidade: string | null; detalhe: Record<string, unknown> }[]>();
function anotarNoRastro(id: string, linha: { acao: string; codigo: string; finalidade?: string | null;
  detalhe?: Record<string, unknown> }) {
  const lista = RASTRO_DOS_RELATORIOS.get(id) ?? [];
  lista.push({ id: uid(), acao: linha.acao, codigo: linha.codigo, quando: new Date().toISOString(),
    por: eu.fullName, finalidade: linha.finalidade ?? null, detalhe: linha.detalhe ?? {} });
  RASTRO_DOS_RELATORIOS.set(id, lista);
}
/** Os que exigem aprovação de outra pessoa — a mesma lista do servidor. */
const EXIGEM_APROVACAO = ['judiciario', 'audiencia', 'mensal_da_casa'];
/** O rótulo do tipo. O servidor devolve a frase, não o código. */
const TIPOS_RELATORIO_ROTULO: Record<string, string> = {
  diario: 'Diário', semanal: 'Semanal', mensal: 'Mensal',
  periodo: 'Período personalizado', individual: 'Individual completo',
  desenvolvimento: 'Desenvolvimento da criança na casa', ocorrencias: 'Ocorrências',
  alimentacao: 'Alimentação e restrições', saude: 'Evolução e Resumo de Saúde',
  judiciario: 'Judiciário', audiencia: 'Audiência concentrada',
  mensal_da_casa: 'Mensal da casa', beneficios: 'Benefícios e dados bancários',
  historia: 'História da criança em ordem de data',
};
function partesDoInstante(iso: string): { dia: string; hora: string } {
  const d = new Date(iso);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', ...o }).format(d);
  return { dia: f({ year: 'numeric', month: '2-digit', day: '2-digit' }),
           hora: f({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) };
}
function registrosDaHistoriaMock(k: string): RegistroDaHistoriaMock[] {
  semearAtendimentos();
  const l: RegistroDaHistoriaMock[] = [];
  const noDia = (tipo: string, chave: string, d: string, titulo: string, texto: string, por: string | null) =>
    l.push({ chave, tipo, dia: String(d).slice(0, 10), hora: null, titulo, texto, por });
  const noInstante = (tipo: string, chave: string, iso: string, titulo: string, texto: string, por: string | null) => {
    const { dia, hora } = partesDoInstante(iso);
    l.push({ chave, tipo, dia, hora, titulo, texto, por });
  };
  const linhas = (...x: (string | null | undefined | false)[]) => x.filter((y): y is string => !!y && !!y.trim()).join('\n');
  const a = ACOLHIMENTOS[k];
  if (a) noDia('casa', `acolhimento:${k}`, a.ingressoEm, `Acolhimento, unidade ${CASA.code} ${CASA.name}`,
    linhas(a.conduzidoPor && `Quem trouxe: ${a.conduzidoPor}.`, a.municipioOrigem && `Município de origem: ${a.municipioOrigem}.`,
           a.chegada && `Na chegada: ${a.chegada}`), a.cadastradoPor);
  for (const x of ATENDIMENTOS.filter((y) => y.personId === k)) {
    noInstante('saude', `consulta:${x.id}`, x.quando,
      `${rotuloDoCodigo(x.tipo, ROTULO_DO_ATENDIMENTO_DE_SAUDE)}${!x.sigiloso && x.especialidade ? ` de ${x.especialidade}` : ''}`,
      x.sigiloso ? 'Registro sigiloso de saúde. O conteúdo fica no registro eletrônico, com a Enfermagem, a equipe técnica e a coordenação.'
        : linhas(x.local && `Onde: ${x.local}.`, x.profissional && `Profissional: ${x.profissional}.`,
                 x.motivo && `Motivo: ${x.motivo}`, x.desfecho && `Resultado: ${x.desfecho}`),
      x.autor ?? null);
  }
  for (const i of INTERNACOES.filter((y) => y.acolhidoId === k)) {
    noInstante('internacao', `internacao:${i.id}`, i.desde, `Internação no ${i.hospital}`, i.motivo, i.abertaPor);
    for (const n of i.diario) {
      noDia('internacao', `internacao-nota:${n.id}`, n.dia, `Diário da internação, ${String(n.tipoRotulo ?? n.tipo).toLowerCase()}`,
        n.texto ?? '', n.por ?? null);
    }
    if (i.ate) noInstante('internacao', `internacao:${i.id}:fim`, i.ate, `Fim da internação (${i.hospital})`,
      i.observacaoDoDesfecho ?? '', i.encerradaPor);
  }
  for (const o of OCORRENCIAS.filter((y) => y.personId === k)) {
    noInstante('ocorrencias', `ocorrencia:${o.id}`, o.quando ?? o.abertaEm, `Ocorrência: ${CATEGORIAS_OCORRENCIA.find((c) => c.cod === o.categoria)?.label ?? rotuloDoCodigo(o.categoria, {})}`,
      o.protegidoPor ? 'Relato sob acesso restrito; consulte a ocorrência.'
        : linhas(o.fato, o.medidas && `O que foi feito na hora: ${o.medidas}`,
                 o.pendencias && `O que ficou pendente: ${o.pendencias}`), o.abertaPor);
  }
  for (const t of ATENDIMENTOS_TECNICOS.filter((y) => y.personId === k)) {
    l.push({ chave: `atendimento:${t.id}`, tipo: 'atendimentos', dia: t.dia, hora: t.hora,
      titulo: `Atendimento técnico: ${rotuloDaArea(t.area, t.areaOutra)}`,
      texto: linhas(`${t.ondeFoi === 'externo' ? 'Fora da casa' : 'Na casa'}${t.local ? `, ${t.local}` : ''}.`,
                    t.profissional && `Atendeu: ${t.profissional}.`, `O que foi trabalhado: ${t.relato}`),
      por: t.por });
  }
  for (const e of ENCONTROS_E_VISITAS[k] ?? []) {
    noDia('familia', `encontro:${e.id}`, e.dia, `${rotuloDoCodigo(e.tipo, ROTULO_DO_ENCONTRO)}${e.orgao ? ` (${e.orgao})` : ''}`,
      linhas(`${rotuloDoLocalDoEncontro(e.tipo, e.local)}.`, `Com: ${e.quem}.`, e.relato), e.por);
  }
  for (const c of CONVIVENCIAS.filter((y) => y.personId === k)) {
    noInstante('familia', `convivencia:${c.id}`, c.saiuEm, `Convivência com a família, com ${c.comQuem}`,
      linhas(c.voltouEm ? `Voltou em ${diaDaHistoria(String(c.voltouEm).slice(0, 10))}.` : 'Ainda com a família nesta data.',
             c.finalidade && `Para: ${c.finalidade}`, c.trouxe && `Trouxe: ${c.trouxe}`), c.quem);
  }
  for (const v of VISITAS.filter((y) => y.kidId === k)) {
    noInstante('familia', `visita:${v.id}`, v.entrou, 'Visita recebida na casa',
      linhas(v.saiu && `Até as ${partesDoInstante(v.saiu).hora}.`), v.por);
  }
  for (const e of EVOLUCOES_EDU[k] ?? []) noDia('escola', `escola:${e.id}`, e.em, 'Evolução escolar', e.texto, e.por);
  for (const m of MARCOS.filter((y) => y.acolhidoId === k)) {
    noDia('conquistas', `conquista:${m.id}`, m.quando, `Conquista: ${rotuloDoCodigo(m.tipo, ROTULO_DO_MARCO)}`,
      linhas(m.descricao, m.instituicao && `Onde: ${m.instituicao}.`), m.por ?? null);
  }
  const ordem = (r: RegistroDaHistoriaMock) => `${r.dia} ${r.hora ?? '12:00'}`;
  return l.sort((x, y) => ordem(x).localeCompare(ordem(y)) || x.chave.localeCompare(y.chave));
}
function diaDaHistoria(d: string): string { return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`; }

let RELATORIOS: Relatorio[] = [
  { id: 'r1', tipo: 'Judiciário', tipoCod: 'judiciario', personId: 'p02',
    periodo: { de: '2026-08-01', ate: '2026-08-31' }, unidade: 'AI3',
    situacao: 'em_aprovacao', finalidade: 'Audiência concentrada marcada para setembro.',
    autor: 'Tatiane Moraes', em: emHoras(10, 0), entregas: [] },
  { id: 'r2', tipo: 'Mensal da casa', tipoCod: 'mensal_da_casa', personId: null,
    periodo: { de: '2026-07-01', ate: '2026-07-31' }, unidade: 'AI3',
    situacao: 'aprovado', finalidade: 'Prestação de contas interna da unidade.',
    autor: 'Carla Menezes', em: emHoras(9, 0),
    entregas: [{ id: 'en1', destino: 'Diretoria da Fundação', meio: 'Entrega em mãos',
      em: emHoras(9, 30), protocolo: null, por: 'Carla Menezes' }] },
  { id: 'r3', tipo: 'Alimentação e restrições', tipoCod: 'alimentacao', personId: null,
    periodo: { de: '2026-08-01', ate: '2026-08-31' }, unidade: 'AI3',
    situacao: 'aprovado', finalidade: 'Planejamento do cardápio da cozinha.',
    autor: 'Tatiane Moraes', em: emHoras(11, 0), entregas: [] },
];

/**
 * O RELATÓRIO COMO DOCUMENTO — a folha que sai daqui e vai para fora.
 *
 * O que o sistema sabe escrever sozinho, ele escreve, e diz de ONDE tirou. O
 * que só uma pessoa pode escrever — avaliação técnica, encaminhamento,
 * parecer — sai em branco e marcado "a preencher". Um relatório que chegasse
 * preenchido pelo sistema seria decisão automática sobre a vida de uma
 * criança, que é a coisa que este projeto mais recusa.
 */
function documentoDoRelatorio(
  r: Relatorio, crianca: ReturnType<typeof kid> | null, finalidade: string, rascunho: boolean,
): DocumentoWord {
  const secoes: SecaoDoDocumento[] = [];
  // O período é objeto, como no servidor; a folha o escreve como frase.
  const dePara = (d: string) => {
    const data = new Date(`${String(d).slice(0, 10)}T12:00:00`);
    return Number.isNaN(data.getTime()) ? String(d)
      : data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };
  const periodoEscrito = `${dePara(r.periodo.de)} a ${dePara(r.periodo.ate)}`;

  if (crianca && r.tipoCod === 'historia') {
    const tipos = r.partes?.length ? r.partes : TIPOS_DA_HISTORIA.map((t) => t.cod);
    const fora = new Set(r.retirados ?? []);
    const todos = registrosDaHistoriaMock(crianca.id)
      .filter((x) => tipos.includes(x.tipo) && x.dia >= r.periodo.de && x.dia <= r.periodo.ate);
    const ficam = todos.filter((x) => !fora.has(x.chave));
    const tirados = todos.length - ficam.length;
    secoes.push({
      titulo: 'O que entra neste relatório',
      paragrafos: [
        `Os registros da criança no período, do mais antigo ao mais recente, cada um com quem registrou: ${
          TIPOS_DA_HISTORIA.filter((t) => tipos.includes(t.cod)).map((t) => t.label).join('; ')}.`,
        ...(tipos.length < TIPOS_DA_HISTORIA.length ? [`Ficaram de fora, por escolha de quem gerou: ${
          TIPOS_DA_HISTORIA.filter((t) => !tipos.includes(t.cod)).map((t) => t.label).join('; ')}.`] : []),
        ...(tirados ? [`${tirados === 1 ? 'Um registro foi retirado' : `${tirados} registros foram retirados`} um a um por quem gerou o relatório.`] : []),
        'O registro de saúde sigiloso e o relato de ocorrência restrita saem só com o dia e o tipo.',
      ],
      procedencia: 'escolha de quem gerou o relatório',
    });
    const anos = [...new Set(ficam.map((x) => x.dia.slice(0, 4)))];
    for (const ano of anos) {
      const doAno = ficam.filter((x) => x.dia.startsWith(ano));
      secoes.push({
        titulo: ano,
        paragrafos: doAno.flatMap((x) => [
          `${diaDaHistoria(x.dia)}${x.hora ? `, ${x.hora}` : ''} · ${x.titulo}${x.por ? ` · registrou ${x.por}` : ''}`,
          ...x.texto.split('\n').filter(Boolean),
        ]),
        procedencia: `registros da equipe em ${ano}, em ordem de data (${quantos(doAno.length, 'registro', 'registros')})`,
      });
    }
    if (!ficam.length) secoes.push({ titulo: 'Registros do período', paragrafos: [
      'Não há registros destes tipos no período. Confira as datas antes de concluir que nada aconteceu.'] });
    secoes.push({ titulo: 'Síntese da trajetória', aPreencher: 'a leitura da equipe técnica sobre a trajetória' });
  } else if (crianca) {
    const doses = DOSES.filter((d) => d.personId === crianca.id);
    const atend = ATENDIMENTOS.filter((a) => a.personId === crianca.id);
    const acomp = ACOMPANHAMENTOS
      .filter((a) => a.personId === crianca.id && a.situacao === 'aprovado');

    secoes.push({
      titulo: 'Saúde no período',
      paragrafos: atend.length
        ? []
        : ['Não há atendimento de saúde registrado para o acolhido no período.'],
      tabela: atend.length ? {
        cabecalho: ['Data', 'Atendimento', 'Serviço', 'Situação'],
        linhas: atend.map((a) => [
          String(a.quando).slice(8, 10) + '/' + String(a.quando).slice(5, 7),
          a.tipo, a.local ?? '—',
          a.status === 'retorno_pendente'
            ? `Retorno em ${a.retornoEm ?? '—'}` : 'Concluído',
        ]),
      } : undefined,
      procedencia: 'atendimentos e evoluções registrados no módulo de Enfermagem.',
    });

    secoes.push({
      titulo: 'Medicação',
      paragrafos: doses.length
        ? [`No período constam ${quantos(doses.length, 'dose prevista', 'doses previstas')} na grade da casa, `
           + `das quais ${doses.filter((d) => !d.pendente).length} com confirmação `
           + 'registrada por quem administrou.']
        : ['O acolhido não tem medicação prevista na grade da casa.'],
      procedencia: 'grade de medicamentos; cada dose é confirmada por quem a administrou.',
    });

    if (acomp.length) {
      secoes.push({
        titulo: 'Acompanhamento aprovado',
        itens: acomp.flatMap((a) => Object.entries(a.eixos ?? {})
          .map(([eixo, texto]) => `${eixo}: ${texto}`)),
        procedencia: 'acompanhamentos com aprovação de segunda pessoa.',
      });
    }
  } else {
    const ocorr = OCORRENCIAS.length;
    secoes.push({
      titulo: 'Movimento da unidade no período',
      itens: [
        `${todosKids().length} acolhidos na unidade ao fim do período.`,
        `${quantos(ocorr, 'ocorrência registrada', 'ocorrências registradas')}, com etapa operacional encerrada `
        + 'ou em revisão técnica.',
        `${quantos(DOSES.length, 'dose', 'doses')} na grade de medicamentos do dia de referência.`,
      ],
      procedencia: 'registros operacionais da unidade no período informado.',
    });
  }

  /* A escolha de quem gera (fase 368), com os títulos do protótipo levados às partes do servidor. */
  if (r.partes) {
    const parteDe: Record<string, string> = {
      'Saúde no período': 'Saúde e medicação', 'Medicação': 'Saúde e medicação',
      'Acompanhamento aprovado': 'Acompanhamento técnico do período',
    };
    for (let i = secoes.length - 1; i >= 0; i--) {
      const parte = parteDe[secoes[i].titulo];
      if (parte && !r.partes.includes(parte)) secoes.splice(i, 1);
    }
  }
  if (r.tipoCod !== 'historia') {
    secoes.push({
      titulo: 'Avaliação técnica',
      aPreencher: 'avaliação técnica, a ser redigida pelo profissional que assina',
    });
    secoes.push({
      titulo: 'Encaminhamentos',
      aPreencher: 'o que a equipe propõe, e para quem',
    });
  }

  return {
    titulo: `Relatório ${r.tipo}`,
    subtitulo: `Período de referência: ${periodoEscrito}`,
    identificacao: [
      ...(crianca
        ? [{ rotulo: 'Acolhido', valor: `${crianca.nome} (${crianca.idade} anos)` }]
        : [{ rotulo: 'Abrangência', valor: 'Unidade' }]),
      { rotulo: 'Unidade', valor: 'AI3 · Casa 03' },
      { rotulo: 'Período', valor: periodoEscrito },
      { rotulo: 'Finalidade declarada', valor: finalidade },
      { rotulo: 'Situação do documento', valor: rascunho ? 'Rascunho, ainda não aprovado' : 'Aprovado' },
    ],
    secoes,
    rascunho,
    geradoPor: eu.fullName,
    cargo: ROTULO_CARGO[eu.role] ?? eu.role,
    ressalva: 'Documento de demonstração, com dados fictícios. As seções descritivas foram '
      + 'elaboradas a partir dos registros da equipe, com a origem indicada em cada uma. A '
      + 'avaliação técnica e os encaminhamentos são de autoria do profissional que assina.',
  };
}
let ARQUIVO: Arquivado[] = [
  { id: 'a1', categoria: 'ATA', caminho: 'ACOLHIMENTO/AI3/2026/08/ata',
    arquivo: 'ata_2026-08-27_9f2c1a44_V1.pdf', estado: 'verificado', restrito: false,
    tentativas: 1, erro: null, fechadoEm: emHoras(19, 10) },
  { id: 'a2', categoria: 'Adendo', caminho: 'ACOLHIMENTO/AI3/2026/08/adendo',
    arquivo: 'adendo_2026-08-27_9f2c1a44_V2_ADENDO.pdf', estado: 'verificado', restrito: false,
    tentativas: 1, erro: null, fechadoEm: emHoras(20, 5) },
  { id: 'a3', categoria: 'Narrativa restrita', caminho: 'RESTRITO/AI3/2026/08/narrativa_restrita',
    arquivo: 'narrativa_restrita_2026-08-26_5b1e77a0_V1.pdf', estado: 'salvo', restrito: true,
    tentativas: 1, erro: null, fechadoEm: emHoras(7, 50) },
  { id: 'a4', categoria: 'Ocorrência', caminho: 'ACOLHIMENTO/AI3/2026/08/ocorrencia',
    arquivo: 'ocorrencia_2026-08-26_c31d0e12_V1.pdf', estado: 'falhou', restrito: false,
    tentativas: 3, erro: 'Drive indisponível', fechadoEm: emHoras(6, 30) },
];

/**
 * O LAÇO DO ARQUIVO no protótipo (§16.2): fechou, entra na fila.
 *
 * O protótipo já dizia, ao fechar a ATA, que "a cópia documental entrou na
 * fila do arquivo" — e não entrava, nem aqui nem no servidor. Agora entra dos
 * dois lados, e a tela do Arquivo mostra o que a demonstração acabou de gerar.
 *
 * Idempotente pela mesma chave do servidor: fechar de novo depois de reabrir
 * não cria uma segunda cópia.
 */
function enfileirarCopia(categoria: string, entidade: string, entityId: string,
                         restrito = false) {
  const rotulo: Record<string, string> = {
    ata: 'ATA', ocorrencia: 'Ocorrência', acompanhamento: 'Acompanhamento',
  };
  const dia = HOJE;
  const arquivo = `${categoria}_${dia}_${entityId.slice(0, 8).padEnd(8, '0')}_V1.pdf`;
  if (ARQUIVO.some((a) => a.arquivo === arquivo)) return;
  const raiz = restrito ? 'RESTRITO' : 'ACOLHIMENTO';
  ARQUIVO = [{
    id: uid(), categoria: rotulo[categoria] ?? categoria,
    caminho: `${raiz}/${CASA.code}/${dia.slice(0, 4)}/${dia.slice(5, 7)}/${categoria}`,
    arquivo, estado: 'aguardando', restrito, tentativas: 0, erro: null,
    fechadoEm: new Date().toISOString(),
  }, ...ARQUIVO];
}
/** Documentos por acolhido, com versões. A V1 nunca some quando entra a V2. */
const DOCUMENTOS = [
  { id: 'dc1', personId: 'p01', categoria: 'saude', titulo: 'Receita em vigência',
    versoes: [
      { versao: 1, arquivo: 'receita_2026-06-02_1a2b3c44_V1.pdf', em: emHoras(6, 0),
        por: 'Clara Bittencourt', vigente: false },
      { versao: 2, arquivo: 'receita_2026-08-01_1a2b3c44_V2_ADENDO.pdf', em: emHoras(6, 10),
        por: 'Clara Bittencourt', vigente: true },
    ] },
  { id: 'dc2', personId: 'p01', categoria: 'escolar', titulo: 'Boletim do semestre',
    versoes: [{ versao: 1, arquivo: 'boletim_2026-07-15_7c9d0e21_V1.pdf', em: emHoras(6, 20),
      por: 'Tatiane Moraes', vigente: true }] },
  { id: 'dc3', personId: 'p11', categoria: 'judicial_socioassistencial', titulo: 'Guia de acolhimento',
    versoes: [{ versao: 1, arquivo: 'guia_2026-02-25_44ff10ab_V1.pdf', em: emHoras(6, 30),
      por: 'Carla Menezes', vigente: true }] },
  { id: 'dc4', personId: 'p02', categoria: 'saude', titulo: 'Encaminhamento odontológico',
    versoes: [{ versao: 1, arquivo: 'encaminhamento_2026-08-12_31ac77e0_V1.pdf', em: emHoras(6, 40),
      por: 'Tatiane Moraes', vigente: true }] },
];

/** Acolhidos criados no protótipo entram aqui e aparecem em tudo. */
const NOVOS: Kid[] = [];
const ACERVO: NoAcervo[] = [
  /* O CPF da Marina (fase 318) deixa a demonstração mostrar o que o cadastro faz
     com quem já esteve na casa: digitar 987.654.321-00 leva ao retorno dela. */
  { kid: { id: 'ac1', nome: 'Marina', civil: 'Marina', idade: 13,
           nascimento: '2013-04-18', cpfNumero: '98765432100' } as Kid,
    saiuEm: new Date(Date.now() - 47 * 86_400_000).toISOString(),
    motivo: 'Reintegração familiar, com acompanhamento da rede de origem.', episodios: 1 },
  { kid: { id: 'ac2', nome: 'Tiago', civil: 'Tiago', idade: 16,
           nascimento: '2010-01-09' } as Kid,
    saiuEm: new Date(Date.now() - 12 * 86_400_000).toISOString(),
    motivo: 'Transferência para outro serviço de acolhimento, por decisão da Vara.',
    episodios: 2 },
];

/*
 * A CASA 03 COM QUINZE (fase 277, decisão de 05/11). Na avaliação, a casa cheia
 * de vinte parecia irreal para a demonstração; cinco crianças passam a ter saído
 * nos últimos meses e ficam no acervo, com a ficha inteira: nada some. Elas
 * entram no acervo sem sair da lista de fábrica, para o sorteio das outras casas
 * continuar o mesmo; quem conta a casa usa o `todosKids()`.
 */
if (cfg.casa.id === CASA_MODELO) {
  const EGRESSOS: [string, number, string][] = [
    ['p03', 34, 'Reintegração familiar, com acompanhamento da rede de origem.'],
    ['p04', 61, 'Guarda para a avó materna, pela Vara.'],
    ['p12', 96, 'Transferência para outro serviço de acolhimento, por decisão da Vara.'],
    ['p16', 128, 'Adoção concluída pela Vara.'],
    ['p19', 152, 'Reintegração familiar, com acompanhamento da rede de origem.'],
  ];
  for (const [id, dias, motivo] of EGRESSOS) {
    const k = KIDS.find((x) => x.id === id);
    if (k) ACERVO.push({ kid: k, saiuEm: new Date(Date.now() - dias * 86_400_000).toISOString(), motivo, episodios: 1 });
  }
  /* Quem saiu há meses não come na casa hoje (fase 320): as chamadas semeadas
     nasciam com a lista de fábrica, e o café dizia 20 de 15 conferidos. */
  for (const c of CHAMADAS) for (const [id] of EGRESSOS) delete c.resultados[id];
}

const todosKids = () => [...KIDS, ...NOVOS].filter(
  (k) => !ACERVO.some((a) => a.kid.id === k.id));
const kid = (id: string) => [...KIDS, ...NOVOS, ...ACERVO.map((a) => a.kid)]
  .find((k) => k.id === id);

/*
 * AS ALERGIAS, OS ALERTAS E AS RESTRIÇÕES DE UMA CRIANÇA, a de fábrica e as
 * registradas depois (fase 204). O servidor lê todas as condições ativas; o
 * protótipo lia só a que a semente trazia, e a alergia que a técnica registrava
 * aparecia no perfil e em nenhum outro lugar: nem no alerta do alto, nem ao lado
 * da dose, nem no resumo de saúde, nem na chamada do almoço, nem na cozinha.
 * Achado usando cada setor ponta a ponta.
 */
function alergiasDe(k: Kid): string[] {
  return [
    ...(k.alerta?.tipo === 'alergia' ? [k.alerta.descricao.replace(/^Alergia a /, '')] : []),
    ...(k.condicoesExtras ?? []).filter((c: any) => c.kind === 'alergia').map((c: any) => String(c.description)),
  ];
}
function alertasDe(k: Kid): { tipo: string; descricao: string; gravidade: string | null }[] {
  return [
    ...(k.alerta ? [{ tipo: k.alerta.tipo, descricao: k.alerta.descricao, gravidade: k.alerta.gravidade }] : []),
    ...(k.condicoesExtras ?? []).filter((c: any) => c.essential_alert)
      .map((c: any) => ({ tipo: c.kind, descricao: c.rotulo, gravidade: c.severity ?? null })),
  ];
}
function restricoesDe(k: Kid): { restriction: string; substitution?: string | null; guidance?: string | null }[] {
  return [...(k.restricao ? [k.restricao] : []), ...(k.restricoesExtras ?? [])];
}
/* O Gestor Geral lê a rotina e não a escreve (fase 246). */
const ALTERA_ROTINA = ['equipe_tecnica', 'coordenador'];

const VERSOES_ROTINA: VersaoRotina[] = [
  { id: 'rv1', numero: 1, vigenteDesde: '2026-02-01', vigenteAte: '2026-07-31',
    nota: 'Primeira rotina escrita da casa, transcrita do quadro da cozinha.' },
  { id: 'rv2', numero: 2, vigenteDesde: '2026-08-01', vigenteAte: null,
    nota: 'A escola passou os cinco maiores para o turno da tarde; o almoço e o banho '
      + 'mudaram de hora por causa disso.' },
];

const DIAS_UTEIS = [1, 2, 3, 4, 5];
const TODOS_OS_DIAS = [0, 1, 2, 3, 4, 5, 6];
const ITENS_ROTINA: ItemRotinaMock[] = [
  { id: 'ri1', versaoId: 'rv2', tipo: 'acordar', titulo: 'Acordar', inicio: '06:40', fim: '07:00',
    diasSemana: DIAS_UTEIS, coletiva: true, acolhidoId: null,
    instrucoes: 'Os menores primeiro; quem vai para a escola da manhã sai às 07h20.' },
  { id: 'ri2', versaoId: 'rv2', tipo: 'refeicao', titulo: 'Café da manhã', inicio: '07:00',
    fim: '07:40', diasSemana: TODOS_OS_DIAS, coletiva: true, acolhidoId: null,
    instrucoes: 'Conferir as restrições alimentares antes de servir.' },
  { id: 'ri3', versaoId: 'rv2', tipo: 'escola', titulo: 'Escola — turno da manhã', inicio: '07:20',
    fim: '12:00', diasSemana: DIAS_UTEIS, coletiva: true, acolhidoId: null, instrucoes: null },
  { id: 'ri4', versaoId: 'rv2', tipo: 'refeicao', titulo: 'Almoço', inicio: '11:30', fim: '12:30',
    diasSemana: TODOS_OS_DIAS, coletiva: true, acolhidoId: null,
    instrucoes: 'Quem estuda de tarde almoça primeiro.' },
  { id: 'ri5', versaoId: 'rv2', tipo: 'escola', titulo: 'Escola — turno da tarde', inicio: '13:00',
    fim: '17:20', diasSemana: DIAS_UTEIS, coletiva: true, acolhidoId: null, instrucoes: null },
  { id: 'ri6', versaoId: 'rv2', tipo: 'saude', titulo: 'Fonoaudiologia', inicio: '15:00',
    fim: '16:00', diasSemana: [2], coletiva: false, acolhidoId: 'p11',
    instrucoes: 'Clínica do Bairro, no Centro. Levar a carteirinha e o caderno de casa.' },
  { id: 'ri7', versaoId: 'rv2', tipo: 'educacao', titulo: 'Reforço escolar', inicio: '16:00',
    fim: '17:00', diasSemana: [1, 3, 5], coletiva: true, acolhidoId: null, instrucoes: null },
  { id: 'ri8', versaoId: 'rv2', tipo: 'banho', titulo: 'Banho', inicio: '17:30', fim: '18:20',
    diasSemana: TODOS_OS_DIAS, coletiva: true, acolhidoId: null,
    instrucoes: 'Em escala, dos menores para os maiores.' },
  { id: 'ri9', versaoId: 'rv2', tipo: 'refeicao', titulo: 'Janta', inicio: '18:30', fim: '19:15',
    diasSemana: TODOS_OS_DIAS, coletiva: true, acolhidoId: null, instrucoes: null },
  { id: 'ri10', versaoId: 'rv2', tipo: 'lazer', titulo: 'Convivência na sala', inicio: '19:15',
    fim: '20:45', diasSemana: TODOS_OS_DIAS, coletiva: true, acolhidoId: null, instrucoes: null },
  { id: 'ri11', versaoId: 'rv2', tipo: 'sono', titulo: 'Dormir', inicio: '21:00', fim: null,
    diasSemana: TODOS_OS_DIAS, coletiva: true, acolhidoId: null,
    instrucoes: 'Os maiores podem ficar até as 22h na sexta e no sábado.' },
  // A versão encerrada, com o horário antigo — é o que prova que ela continua.
  { id: 'ri0a', versaoId: 'rv1', tipo: 'refeicao', titulo: 'Almoço', inicio: '12:00', fim: '13:00',
    diasSemana: TODOS_OS_DIAS, coletiva: true, acolhidoId: null, instrucoes: null },
  { id: 'ri0b', versaoId: 'rv1', tipo: 'banho', titulo: 'Banho', inicio: '16:30', fim: '17:30',
    diasSemana: TODOS_OS_DIAS, coletiva: true, acolhidoId: null, instrucoes: null },
];
/*
 * O FELIPE CHEGOU POR TRANSFERÊNCIA há dois dias, e a rotina que era só dele na outra casa
 * espera a decisão desta (fase 402). Dois itens, para a demonstração mostrar os dois caminhos.
 */
const ROTINA_DE_ANTES: RotinaDeAntesMock[] = [
  { id: 'rda1', personId: 'p06', tipo: 'sono', titulo: 'Leitura antes de dormir', inicio: '20:30', fim: '20:50',
    diasSemana: TODOS_OS_DIAS, instrucoes: 'Uma história curta, com a luz do corredor acesa.',
    deOnde: cfg.casa.code === 'AI1' ? 'AI2' : 'AI1', chegouEm: emDias(-2, 15, 0), trouxe: 'Carla Menezes',
    decisao: null, decididoPor: null, decididoEm: null },
  { id: 'rda2', personId: 'p06', tipo: 'banho', titulo: 'Banho antes do futebol', inicio: '16:40', fim: null,
    diasSemana: [2, 4], instrucoes: null,
    deOnde: cfg.casa.code === 'AI1' ? 'AI2' : 'AI1', chegouEm: emDias(-2, 15, 0), trouxe: 'Carla Menezes',
    decisao: null, decididoPor: null, decididoEm: null },
];
const MARCAS_FOTO: MarcaMock[] = [];
/* alcance:judicial — quem lê a área restrita. O educador não entra. */
const VE_JUDICIAL = ['equipe_tecnica', 'coordenador', 'gestor_geral'];

/** Os bytes de uma foto guardada, para o Word (05/11): só JPEG e PNG, como no servidor. */
function fotoParaOWord(conteudo: string | undefined | null): { tipo: string; dados: Uint8Array } | null {
  if (!conteudo) return null;
  const tipo = tipoDoDataUrl(conteudo);
  if (tipo !== 'image/jpeg' && tipo !== 'image/png') return null;
  try {
    const bin = atob(conteudo.split(',')[1] ?? '');
    const dados = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) dados[i] = bin.charCodeAt(i);
    return { tipo, dados };
  } catch { return null; }
}

/** O tipo REAL, pelos primeiros bytes — a extensão não entra na conta. */
function tipoDoDataUrl(dataUrl: string): string | null {
  const b64 = (dataUrl.split(',')[1] ?? '').slice(0, 24);
  let bin = '';
  try { bin = atob(b64); } catch { return null; }
  const hex = [...bin].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
  if (hex.slice(8, 16) === '66747970') return 'image/heic';
  const achado = TIPOS_DE_ARQUIVO.find((t) => hex.startsWith(t.assinatura));
  /* `RIFF` sozinho não é WebP — carrega AVI e WAV também, e o formato fica no
     9º byte. O servidor passou a conferir isso na fase 114, e aqui confere o
     mesmo: o mock não recusa nem aceita o que o de verdade não recusaria nem
     aceitaria (§6.14). */
  if (achado?.tipo === 'image/webp' && bin.slice(8, 12) !== 'WEBP') return null;
  return achado ? achado.tipo : null;
}

/**
 * Um JPEG mínimo de verdade, desenhado no momento: a demonstração precisa de
 * uma prévia que ABRA, e não de um retângulo cinza dizendo "documento".
 */
function jpegFicticio(rotulo: string): string {
  const cv = document.createElement('canvas');
  cv.width = 560; cv.height = 360;
  const x = cv.getContext('2d')!;
  x.fillStyle = '#E8EEF5'; x.fillRect(0, 0, 560, 360);
  x.fillStyle = '#FFFFFF'; x.fillRect(20, 20, 520, 320);
  x.fillStyle = '#003262'; x.font = 'bold 24px system-ui';
  x.fillText(rotulo.toUpperCase(), 44, 78);
  x.font = '15px system-ui'; x.fillStyle = '#26374D';
  x.fillText('Documento FICTÍCIO, gerado para a demonstração.', 44, 124);
  x.fillText('Nenhum dado real de criança entra aqui.', 44, 150);
  x.save(); x.translate(280, 250); x.rotate(-0.08);
  x.font = 'bold 30px system-ui'; x.fillStyle = 'rgba(185,28,28,.72)';
  x.textAlign = 'center'; x.fillText('FICTÍCIO — DEMONSTRAÇÃO', 0, 0); x.restore();
  return cv.toDataURL('image/jpeg', 0.82);
}
const CORRECOES: CorrecaoMock[] = [];
const ALTERACOES: AlteracaoMock[] = [];
const DETALHE: Record<string, Record<string, string | null>> = {};
/** O rótulo é o mesmo que o servidor devolve — escrito duas vezes, divergiria. */
const ROTULO_DETALHE: Record<string, string> = {
  cuidadosEssenciais: 'Cuidados essenciais', escolaNome: 'Escola',
  escolaSerie: 'Série', escolaTurno: 'Turno da escola',
  escolaEndereco: 'Endereço da escola', equipeReferencia: 'Equipe de referência',
  observacoes: 'Observações',
};
/** A criança cadastrada nesta demonstração, que não tem história semeada (fase 253). */
function ehNova(k: Kid): boolean { return NOVOS.includes(k); }

/** O que está valendo: o de fábrica da criança, coberto pelo que foi editado. */
function detalheDe(k: Kid): Record<string, string | null> {
  /* A criança cadastrada nesta demonstração não tem escola nem equipe de fábrica
     (fase 253): o cadastro não pergunta, e quem preenche é o Atualizar escola. */
  const nova = ehNova(k);
  return {
    cuidadosEssenciais: k.cuidado ?? null,
    escolaNome: nova ? null : 'EMEF Vila Nova',
    escolaSerie: nova ? null : k.serie,
    escolaTurno: nova ? null : k.turno,
    escolaEndereco: nova ? null : 'Rua das Laranjeiras, 100 — Porto Alegre/RS',
    equipeReferencia: nova ? null : 'Equipe técnica Casa 03',
    observacoes: null,
    ...(DETALHE[k.id] ?? {}),
  };
}

/** O que a atualização judicial já mudou nesta sessão da demonstração. */
const JUDICIAL_EXTRA: Record<string, string | null> = {};
const ATENDIMENTOS_TECNICOS: AtendimentoMock[] = [];
/** Um atendimento de psicologia da Alice, com o desenho, para a tela não abrir vazia. */
function semearAtendimentos() {
  if (ATENDIMENTOS_TECNICOS.length) return;
  ATENDIMENTOS_TECNICOS.push({
    id: 'atend-alice-1', personId: 'p01', area: 'psicologia', areaOutra: null, dia: diasAtras(6), hora: '14:30',
    relato: 'Desenho livre com o tema da casa. Alice desenhou a família e os colegas do quarto, falou com '
      + 'calma sobre a visita da avó. Fica para o próximo encontro retomar o desenho.',
    registradoEm: isoNaInstituicao(diasAtras(6), '15:20'), por: 'Tatiane Moraes',
    ondeFoi: 'interno', local: 'Sala de atendimento da casa', profissional: null,
    anexos: [{ id: 'atend-alice-1-a', nome: 'desenho.jpg', tipo: 'image/jpeg', tamanho: 48_000,
               legenda: 'O desenho da sessão', conteudo: jpegFicticio('Desenho da sessão') }],
  });
  /* O relatório da Alice descendo no tempo (fase 221): a psicopedagoga e o serviço
     social também atendem, e o caderno de meses anteriores continua aqui. */
  const mais: [number, string, string, string][] = [
    [20, 'psicopedagogia', 'Paula Antunes', 'Leitura de palavras com sílabas simples e jogo da memória '
      + 'com figuras. Alice reconheceu as vogais sem ajuda e pediu para levar o jogo para o quarto. Próximo encontro: '
      + 'sílabas com M e P.'],
    [34, 'servico_social', 'Sara Barcelos', 'Conversa sobre a visita da avó no domingo. Alice contou '
      + 'que gosta quando a avó traz o caderno de desenhos. Combinado com a família o horário das próximas visitas.'],
    /* O atendimento comportamental da casa (fase 306): a conversa sobre o que aconteceu e o combinado. */
    [13, 'comportamental', 'Carla Menezes', 'Conversa com a Alice sobre a briga com a colega do quarto '
      + 'por causa do estojo. Ela contou o que sentiu e pediu desculpas do jeito dela. Combinado: quando ficar '
      + 'brava, chama a educadora antes. A equipe da noite vai lembrar o combinado na hora de dormir.'],
    [41, 'psicologia', 'Tatiane Moraes', 'Atendimento com massinha. Alice montou a casa e o quarto, '
      + 'nomeou as colegas e disse que dorme melhor com a luz do corredor acesa. Combinado com a equipe da noite.'],
    [63, 'psicopedagogia', 'Paula Antunes', 'Primeira avaliação: atenção boa em atividades curtas, '
      + 'cansa depois de quinze minutos. Plano: encontros semanais de meia hora, com jogo no fim.'],
  ];
  for (const [d, area, por, relato] of mais) {
    /* A hora de cada atendimento (fase 275), e o registro feito no fim da tarde do mesmo dia. */
    const hora = ['09:00', '10:30', '14:00', '15:30'][d % 4];
    ATENDIMENTOS_TECNICOS.push({ id: `atend-alice-${d}`, personId: 'p01', area, areaOutra: null, dia: diasAtras(d),
      hora, relato, registradoEm: isoNaInstituicao(diasAtras(d), `17:${10 + (d % 40)}`), por, anexos: [],
      ondeFoi: area === 'servico_social' ? 'externo' : 'interno',
      local: area === 'servico_social' ? 'Casa da avó, no bairro Partenon' : area === 'psicopedagogia'
        ? 'Sala de estudos da casa' : area === 'comportamental' ? 'Sala da coordenação' : 'Sala de atendimento da casa',
      profissional: null });
  }
}
const DOSSIE_DOCS: DocumentoMock[] = [];
/** Quem guarda o texto conferido: quem pode anexar ao perfil (`app_can_edit_profile`/`_health`). */
const GUARDA_TEXTO_DO_DOCUMENTO = ['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'];
/** O laudo e a receita de um registro de saúde, na forma do perfil (fase 217). */
function docsDoRegistro(campo: 'condicaoId' | 'restricaoId', id: string) {
  semearDossie();
  return DOSSIE_DOCS.filter((d) => d[campo] === id).reverse()
    .map((d) => ({ id: d.id, titulo: d.titulo, anexadoEm: d.anexadoEm, conferido: !!d.aceitoEm }));
}
const VIVENCIAS: VivenciaMock[] = [];

/**
 * Semeia a pasta da Alice: um documento CONFERIDO, um AGUARDANDO conferência e
 * uma vivência com foto sem autorização registrada. Sem isso a tela abre em
 * três estados vazios e não mostra a diferença entre eles — que é a coisa
 * inteira que ela existe para mostrar.
 */
function semearDossie() {
  if (DOSSIE_DOCS.length) return;
  /* Cada papel com o seu dia (fase 305): na linha do perfil, todos com a data de hoje
     empurravam os atendimentos para baixo, e nenhuma casa recebe a pasta inteira num dia. */
  const doc = (chave: string, categoria: string, titulo: string, aceito: boolean,
               validoAte: string | null = null, dias = 0): DocumentoMock => ({
    id: uid(), personId: 'p01', chave, categoria, titulo,
    emitidoEm: null, validoAte, origem: null,
    anexadoEm: emDias(-dias, 9, 15), anexadoPor: 'Tatiane Moraes',
    aceitoEm: aceito ? emDias(-dias, 9, 40) : null,
    aceitoPor: aceito ? 'Marcelo Barbosa' : null,
    notaDoAceite: aceito ? 'Legível, e é a certidão dela.' : null,
    versao: 1, conteudo: jpegFicticio(titulo),
    arquivo: { nome: `${chave}.jpg`, tipo: 'image/jpeg', tamanho: 48_000, sha256: uid() },
  });
  /*
   * OS ESPELHOS (fase 125) — a receita e o laudo da internação, que nasceram
   * em outras telas e agora CHEGAM ao dossiê.
   *
   * Sem eles, a entrega da fase seria invisível no único arquivo que o Marcelo
   * abre: a pasta da Alice mostraria a mesma coisa de antes, e a frase *"que
   * já caia direto no perfil da criança"* não teria como ser conferida (§6.19).
   *
   * Chegam CONFERIDOS, por quem anexou na tela de origem, e com a origem
   * escrita — é o que impede alguém de achar que apareceram do nada.
   */
  const espelho = (id: string, chave: string | null, titulo: string,
                   origem: string, dias = 0): DocumentoMock => ({
    id, personId: 'p01', chave, categoria: 'saude', titulo,
    emitidoEm: null, validoAte: null, origem,
    anexadoEm: emDias(-dias, 10, 5), anexadoPor: 'Clara Bittencourt',
    aceitoEm: emDias(-dias, 10, 5), aceitoPor: 'Clara Bittencourt',
    notaDoAceite: `Conferida na tela de origem, por quem anexou: ${origem}`,
    versao: 1, conteudo: jpegFicticio(titulo),
    arquivo: { nome: `${titulo}.jpg`, tipo: 'image/jpeg', tamanho: 41_000, sha256: uid() },
  });
  DOSSIE_DOCS.push(
    espelho('doc-espelho-receita', 'receita', 'Receita da consulta de oftalmologia',
            'Receita anexada à prescrição de Colírio', 34),
    espelho('doc-espelho-bula', null, 'Bula do colírio',
            'Bula anexada à prescrição de Colírio', 34),
    espelho('doc-espelho-laudo', null, 'Laudo da radiografia de tórax',
            'Anexo do diário de internação', 52),
    /* O laudo da alergia ao amendoim, ligado a ela (fase 217): aparece junto da
       alergia, na aba Saúde do perfil. */
    { ...espelho('doc-laudo-alergia', null, 'Laudo médico', 'Anexado à alergia pela Enfermagem', 96),
      condicaoId: 'h1-p01' },
    doc('certidao_nascimento', 'pessoal', 'Certidão de nascimento', true, null, 168),
    doc('cartao_sus', 'pessoal', 'Cartão SUS', false, null, 2),
    doc('caderneta_vacinacao', 'pessoal', 'Caderneta de vacinação', true, diasAtras(-120), 140),
    /* O boletim da Alice (fase 314): o roteiro da Casa 03 manda o educador achá-lo na
       aba Documentos (tarefa 1.13.2), e desde a 313, quando o perfil passou a ler só o
       dossiê, ele não estava em lugar nenhum. As outras crianças já tinham o delas. */
    doc('boletim', 'escolar', 'Boletim do semestre', true, null, 60),
    doc('guia_acolhimento', 'judicial_socioassistencial', 'Guia de acolhimento', true, null, 170),
    /* O último relatório de reavaliação da Alice (fase 269), enviado há oitenta dias:
       o próximo prazo cai em dez, e a área restrita mostra o prazo chegando. */
    { ...doc('relatorio_reavaliacao', 'judicial_socioassistencial', 'Relatório de reavaliação', true, null, 79),
      emitidoEm: diasAtras(80) },
  );
  VIVENCIAS.push(
    /* TRÊS FOTOS numa vivência só (fase 124): é a festa que antes virava três
       vivências com a mesma data e a mesma descrição. Sem a semente, o "Foto 1
       de 3" e as setas nasceriam invisíveis no protótipo (§6.19).
       E a do meio está SEM autorização, porque a autorização é POR FOTO. */
    { id: uid(), personId: 'p01', tipo: 'aniversario', quando: diasAtras(110),
      descricao: 'Aniversário de 7 anos, com bolo de chocolate feito na casa e a turma toda cantando.',
      fotos: [
        { id: uid(), nome: 'aniversario-1.jpg', tipo: 'image/jpeg',
          conteudo: jpegFicticio('Foto do aniversário'), autorizacaoRegistrada: true },
        { id: uid(), nome: 'aniversario-2.jpg', tipo: 'image/jpeg',
          conteudo: jpegFicticio('O bolo, na cozinha'), autorizacaoRegistrada: false },
        { id: uid(), nome: 'aniversario-3.jpg', tipo: 'image/jpeg',
          conteudo: jpegFicticio('A turma cantando'), autorizacaoRegistrada: true },
      ],
      registradoPor: 'Tainá Souza', registradoEm: emHoras(20, 0) },
    /* Uma foto do Bruno em que a Alice também aparece (fase 209). */
    { id: uid(), personId: 'p02', tipo: 'passeio', quando: diasAtras(12),
      descricao: 'Passeio ao Parque da Redenção com a turma dos menores; piquenique e pedalinho.',
      fotos: [
        { id: 'foto-redencao', nome: 'redencao.jpg', tipo: 'image/jpeg',
          conteudo: jpegFicticio('No pedalinho'), autorizacaoRegistrada: true },
      ],
      registradoPor: 'Mário Silva', registradoEm: emHoras(18, 0) },
    { id: uid(), personId: 'p01', tipo: 'conquista', quando: diasAtras(30),
      descricao: 'Aprendeu a andar de bicicleta sem rodinhas no pátio, num sábado de manhã.',
      fotos: [],
      registradoPor: 'Lúcia Amaral', registradoEm: emHoras(11, 30) },
  );
  MARCAS_FOTO.push({ id: 'marca-1', fotoId: 'foto-redencao', personId: 'p01', autorizada: true,
    por: 'Mário Silva', em: emHoras(18, 5) });
  /* Os papéis básicos das outras crianças semeadas (revisão de 11/11). O perfil mostrava, para
     cada uma, receita, boletim, certidão e guia escritos à mão, que o dossiê não tinha: o perfil
     dizia que havia boletim e a pasta, aberta, não mostrava nada. Agora estão no dossiê, com o
     dia e quem anexou, e o perfil lê de lá. Uma imagem por título, para não pesar. */
  const imagem = new Map<string, string>();
  const papel = (k: { id: string }, i: number, chave: string, categoria: string, titulo: string,
                 dias: number, aceito: boolean): DocumentoMock => {
    if (!imagem.has(titulo)) imagem.set(titulo, jpegFicticio(titulo));
    return { id: uid(), personId: k.id, chave, categoria, titulo, emitidoEm: null, validoAte: null, origem: null,
      anexadoEm: emDias(-(dias + i), 9, 15), anexadoPor: 'Tatiane Moraes',
      aceitoEm: aceito ? emDias(-(dias + i), 9, 40) : null, aceitoPor: aceito ? 'Carla Menezes' : null,
      notaDoAceite: aceito ? 'Legível, e é o papel dela.' : null,
      versao: 1, conteudo: imagem.get(titulo)!,
      arquivo: { nome: `${chave}.jpg`, tipo: 'image/jpeg', tamanho: 48_000, sha256: uid() } };
  };
  KIDS.filter((k) => k.id !== 'p01' && !ehNova(k)).forEach((k, i) => {
    DOSSIE_DOCS.push(
      papel(k, i, 'certidao_nascimento', 'pessoal', 'Certidão de nascimento', 160, true),
      papel(k, i, 'guia_acolhimento', 'judicial_socioassistencial', 'Guia de acolhimento', 150, true),
      papel(k, i, 'boletim', 'escolar', 'Boletim do semestre', 60, true),
      papel(k, i, 'receita', 'saude', 'Receita em vigência', 20, false),
    );
  });
}

const EPISODIOS: EpisodioMock[] = [];

/**
 * Um episódio semeado, com uma ciência já registrada: sem ele a seção abre
 * vazia e quem está vendo o protótipo não descobre que o relato do colega e o
 * comentário de quem assume ficam LADO A LADO, cada um com o seu nome — que é
 * a coisa inteira que a seção existe para mostrar.
 */
function semearEpisodio() {
  if (EPISODIOS.length) return;
  /* O plantão em curso, seja qual for o turno (fase 204). */
  const s = PLANTOES.find((x) => x.id === 's1');
  if (!s) return;
  /* De noite, o episódio é do turno em curso e ainda não tem a ciência do dia: a
     madrugada e a manhã seguinte não aconteceram (fase 248). */
  EPISODIOS.push({
    id: 'ep1', ataId: ataDo(s.id).id, acolhidoId: 'p01',
    classificacao: 'desorganizacao',
    relato: 'Acordou chorando e não quis voltar para o quarto. Ficou na sala com a '
      + 'educadora por uns quarenta minutos, tomou água e dormiu em seguida.',
    quando: DE_NOITE ? naNoite(2, 20, 30) : emHoras(2, 20), registradoPor: 'Nélio Fontes',
    ciencias: DE_NOITE ? [] : [{ id: 'k1', quem: 'Lúcia Amaral', userId: 'u2',
      comentario: 'Acompanhei pela manhã; acordou bem e foi para a escola no horário.',
      quando: emHoras(7, 15) }],
  });
}

function ataDo(plantaoId: string): AtaMock {
  let a = ATAS.find((x) => x.plantaoId === plantaoId);
  if (!a) {
    a = { id: uid(), plantaoId, status: 'aberta', versao: 1, pendencias: null,
          fechadaEm: null, conteudo: {}, adendos: [] };
    ATAS.push(a);
  }
  return a;
}

// ---------------------------------------------------------------- roteador

const ESTADO_LABEL: Record<string, string> = {
  concluida_no_horario: 'Concluída no horário', concluida_com_atraso: 'Concluída com atraso',
  reagendada: 'Reagendada', cancelada_externamente: 'Cancelada externamente',
  recusada_pelo_acolhido: 'Recusada pelo acolhido', nao_realizada_saude: 'Não realizada — saúde',
  nao_realizada_ausencia_profissional: 'Não realizada — ausência profissional',
  nao_realizada_transporte: 'Não realizada — transporte',
  nao_realizada_decisao_institucional: 'Não realizada — decisão institucional',
  nao_aplicavel: 'Não aplicável',
};

/**
 * Os estados de dose são os do servidor (§11.2) — mesma chave, mesmo rótulo.
 * A tela e o protótipo tinham uma lista paralela, no feminino, que o servidor
 * teria recusado com 400 em toda confirmação.
 */
/** A mesma frase do servidor (`rotuloForaDoHorario`, kernel/common/tempo.ts). */
function rotuloForaDoHorario(previsto?: string | null, dada?: string | null): string {
  if (!previsto || !dada) return 'Dada fora do horário previsto';
  const h = (x: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo',
    hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(x)).replace(':', 'h');
  return `Dada às ${h(dada)}, prevista para as ${h(previsto)}`;
}
const ESTADO_DOSE: Record<string, string> = {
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
/** Estados que exigem observação obrigatória (§11.4). */
const EXIGEM_NOTA = new Set([
  'administrado_com_atraso', 'recusado', 'nao_administrado',
  'indisponivel', 'acolhido_ausente', 'incidente',
]);
/** Finalidades do Resumo de Saúde, nos códigos do servidor (§7.4). */
const FINALIDADES_RESUMO = [
  'consulta', 'exame', 'urgencia', 'internacao', 'transferencia_assistencial',
];

/* A recusa do servidor de mentira é a mesma do servidor de verdade: a tela
   que distingue o 404 (campo ainda não preenchido) do resto distingue aqui
   também. Até a fase 216 era um Error à parte, e a área restrita do protótipo
   mostrava "Não encontrado" onde o sistema mostra o que falta preencher. */
class Recusa extends ErroApi {
  constructor(status: number, message: string) { super(status, message); }
}

/*
 * SEM SINAL, NO PROTÓTIPO.
 *
 * O arquivo do protótipo não tem rede: sem isto, a fila local seria a única
 * parte do sistema que ninguém consegue ver antes do piloto — e ela é
 * justamente a que muda o comportamento do aplicativo fora da tela. Com o
 * botão ligado, o servidor de mentira para de responder como um servidor
 * inalcançável responde: silêncio, e não recusa. É o que a `SemConexao` do
 * `api.ts` distingue.
 *
 * Isto NÃO existe no aplicativo de verdade, como o "Ver como" não existe.
 */
/* O sem sinal e a sessão que termina moram no `mock.ts`, que é um só para as
   oito casas (fase 225). A entrada zera a sessão vencida lá. */
let sessaoVencida = false;

/** Pedidos de substituição do protótipo — um deles já sem efeito. */
/* alcance:substituicao — quem decide. Espelha PODE_AUTORIZAR_SUB do servidor. */
const DECIDE_SUB_MOCK = ['lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador'];
/* Quem cria atividade urgente (§8.2) — espelha PODE_URGENTE do servidor. */
const CRIA_URGENTE_MOCK = ['lider_diurno', 'lider_noturno_geral', 'equipe_tecnica',
                           'coordenador', 'gestor_geral'];
const PEDIDOS_SUB: PedidoSub[] = [
  { id: 'sub1', atividade: 'Consulta odontológica — Luiz', horario: emHoras(15, 0),
    motivo: 'Preciso sair às 16h para uma consulta e não volto a tempo de levá-lo.',
    status: 'solicitada', pedidoPor: 'Mário Silva', substituto: null,
    decidiuNota: null, solicitadoEm: new Date().toISOString(),
    semEfeito: false, aviso: null },
  { id: 'sub2', atividade: 'Café da manhã', horario: emHoras(7, 0),
    motivo: 'Fiquei retido no transporte e cheguei depois das oito.',
    status: 'solicitada', pedidoPor: 'Joana Lima', substituto: null,
    decidiuNota: null, solicitadoEm: new Date().toISOString(), semEfeito: true,
    aviso: 'A atividade já foi encerrada como "Concluída no horário" enquanto o pedido '
         + 'aguardava. Como ela já aconteceu, recuse o pedido escrevendo o motivo.' },
];

/** Token de mentira do protótipo: entre com ?convite=demo na barra de endereço. */
const CONVITE_DEMO = 'demo';
const EMAIL_DEMO = 'mbarbosa@paodospobres.com.br';
let conviteGasto = false;
/* O esqueci minha senha do protótipo (fase 188): de quem foi o último pedido.
   Nenhum e-mail sai; a tela mostra o link que iria. */
const CONVITE_ESQUECI = 'esqueci';
/* Na aba (`sessionStorage`), porque o link recarrega a página e a memória do
   servidor de mentira começaria do zero. */
const CHAVE_ESQUECI = 'rede-acolher.prototipo.esqueci';
const lerEsqueci = (): { email: string; gasto: boolean } | null => {
  try { return JSON.parse(sessionStorage.getItem(CHAVE_ESQUECI) ?? 'null'); } catch { return null; }
};
const gravarEsqueci = (p: { email: string; gasto: boolean }) => {
  try { sessionStorage.setItem(CHAVE_ESQUECI, JSON.stringify(p)); } catch { /* sem armazenamento */ }
};
/*
 * O LINK QUE ABRE EM OUTRA ABA OU NO CELULAR (fase 321). O pedido ficava só na aba
 * em que foi feito, e o link aberto pelo e-mail dizia sempre *Convite inválido*. O
 * link do protótipo passa a levar de quem é e quando foi pedido: vale uma hora e
 * serve uma vez neste navegador. No sistema de verdade o link é um segredo sorteado
 * pelo servidor; aqui as contas são de demonstração.
 */
const CHAVE_ESQUECI_USADOS = 'rede-acolher.prototipo.esqueci-usados';
const UMA_HORA_MS = 3600_000;
const paraLink = (t: string) => btoa(String.fromCharCode(...new TextEncoder().encode(t)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const doLink = (t: string) => new TextDecoder().decode(
  Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
const linkDoEsqueci = (email: string, quando = Date.now()) =>
  `${CONVITE_ESQUECI}.${paraLink(email)}.${quando.toString(36)}`;
const usadosDoEsqueci = (): string[] => {
  try { return JSON.parse(localStorage.getItem(CHAVE_ESQUECI_USADOS) ?? '[]'); } catch { return []; }
};
/** O pedido que o link carrega: de quem, se ainda vale e se já foi usado neste navegador. */
function pedidoDoLink(convite: string): { email: string; gasto: boolean } | null {
  const [marca, email64, quando36] = convite.split('.');
  if (marca !== CONVITE_ESQUECI || !email64 || !quando36) return null;
  let email = '';
  try { email = doLink(email64).toLowerCase().trim(); } catch { return null; }
  const quando = parseInt(quando36, 36);
  if (!Number.isFinite(quando) || Date.now() - quando > UMA_HORA_MS || quando - Date.now() > 60_000) return null;
  return { email, gasto: usadosDoEsqueci().includes(convite) };
}
const gastarOLink = (convite: string) => {
  try { localStorage.setItem(CHAVE_ESQUECI_USADOS, JSON.stringify([...usadosDoEsqueci(), convite].slice(-50))); }
  catch { /* sem armazenamento */ }
};
const INTERNACOES: InternacaoMock[] = [
  /*
   * UMA INTERNAÇÃO JÁ ENCERRADA (fase 118).
   *
   * A lista nascia VAZIA, e por isso o bloco de internações do perfil nunca
   * apareceria no protótipo (§6.19). Encerrada de propósito: a em andamento
   * tiraria a criança da chamada e da grade de medicação — que é o que o
   * servidor faz, e não é o que este dado existe para demonstrar.
   */
  { id: 'int1', acolhidoId: 'p01', hospital: 'Hospital de Referência da Criança',
    motivo: 'Crise respiratória; ficou em observação e recebeu alta com receita.',
    desde: emDias(-40, 14, 30), ate: emDias(-36, 11, 0),
    status: 'encerrada', desfecho: 'alta',
    abertaPor: 'Clara Bittencourt', encerradaPor: 'Clara Bittencourt',
    observacaoDoDesfecho: 'Alta com receita de corticoide por cinco dias.',
    diario: [], medicacaoNoHospital: [], acompanhantes: [] },
];
let proximaInternacao = 1;

/** A regra do dia: o dia da ALTA é dia de casa. */
function estaComAFamilia(personId: string) {
  return CONVIVENCIAS.some((f) => f.personId === personId && f.status !== 'encerrada');
}

function estaInternado(personId: string) {
  return INTERNACOES.some((i) => i.acolhidoId === personId && i.status === 'em_andamento');
}

const TIPOS_DE_NOTA_INT = [
  { cod: 'relato', label: 'Relato do dia' },
  { cod: 'retorno_medico', label: 'Retorno médico' },
  { cod: 'exame', label: 'Exame' },
  { cod: 'atendimento', label: 'Atendimento' },
  { cod: 'medicacao', label: 'Medicação' },
  { cod: 'solicitacao_do_hospital', label: 'Solicitação do hospital' },
  { cod: 'alta_prevista', label: 'Alta prevista' },
];

const QUEM_ABRE_INT = ['equipe_tecnica', 'coordenador', 'gestor_geral'];
const QUEM_BAIXA_INT = ['equipe_tecnica', 'coordenador', 'lider_diurno', 'lider_noturno_geral', 'gestor_geral',
                        'enfermagem'];
const CATEGORIAS_DO_ANEXO_INT = [
  { cod: 'receita', label: 'Receita' }, { cod: 'atestado', label: 'Atestado' },
  { cod: 'relatorio_medico', label: 'Relatório médico' }, { cod: 'exame', label: 'Exame' },
  { cod: 'encaminhamento', label: 'Encaminhamento' },
  { cod: 'foto_de_documento', label: 'Foto de documento' }, { cod: 'outro', label: 'Outro documento' },
];

/** Os anexos de um registro do diário (fase 233): os de antes, um por registro, entram como lista de um. */
function anexosDaNotaInt(n: any): any[] {
  if (Array.isArray(n.anexos)) return n.anexos;
  return n.temAnexo ? [{ id: n.id, nome: n.nomeDoArquivo ?? 'documento', tipo: n.tipoDoArquivo ?? null,
                         categoria: n.categoria ?? null, categoriaRotulo: n.categoriaRotulo ?? null,
                         conteudo: n.conteudo ?? null }] : [];
}

/** A folha do relatório da internação, pelo MESMO montador do servidor (fase 165). */
function folhaDaInternacaoMock(i: InternacaoMock, eu: { fullName: string; role: string }) {
  const comAnexo = [...i.diario].filter((n: any) => anexosDaNotaInt(n).length).reverse();
  const numeros = new Map<string, number[]>();
  let proximo = 1;
  for (const n of comAnexo) numeros.set(n.id, anexosDaNotaInt(n).map(() => proximo++));
  return folhaDaInternacao({
    acolhido: kid(i.acolhidoId)?.nome ?? '—', unidade: `${CASA.code} · ${CASA.name}`,
    hospital: i.hospital, motivo: i.motivo, desde: i.desde, ate: i.ate, status: i.status,
    desfecho: i.desfecho, observacaoDoDesfecho: i.observacaoDoDesfecho,
    abertaPor: i.abertaPor, encerradaPor: i.encerradaPor,
    acompanhantes: [...i.acompanhantes].reverse().map((a: any) => ({
      quem: a.quem, cargo: 'educador', de: a.de, ate: a.ate, designadoPor: a.designadoPor })),
    diario: i.diario.map((n: any) => ({ dia: n.dia, em: n.em, tipoRotulo: n.tipoRotulo, texto: n.texto,
      por: n.por, cargo: n.cargo ?? null,
      anexos: anexosDaNotaInt(n).map((a: any, k: number) => ({ numero: numeros.get(n.id)![k], categoria: a.categoriaRotulo ?? null })) })),
    medicacao: i.medicacaoNoHospital.map((m: any) => ({ quando: m.quando, medicamento: m.medicamento,
      dose: m.dose, via: m.via, observacao: m.observacao })),
  }, comAnexo.flatMap((n: any) => anexosDaNotaInt(n).map((a: any, k: number) => ({
    numero: numeros.get(n.id)![k], categoria: a.categoriaRotulo ?? 'Documento', nomeDoArquivo: a.nome,
    registradoEm: n.em, registradoPor: n.por, paginas: [],
  }))), { nome: eu.fullName, cargo: cargoNoDocumento(eu.role) });
}
const QUEM_VE_INT = [...QUEM_ABRE_INT, 'lider_diurno', 'lider_noturno_geral', 'enfermagem'];

function resumoInternacao(i: InternacaoMock) {
  const dias = new Set(i.diario.map((n: any) => n.dia));
  const acomp = i.acompanhantes.find((a: any) => !a.ate);
  return {
    id: i.id, acolhidoId: i.acolhidoId, acolhido: kid(i.acolhidoId)?.nome ?? '—',
    hospital: i.hospital, motivo: i.motivo, desde: i.desde, ate: i.ate,
    status: i.status, desfecho: i.desfecho, abertaPor: i.abertaPor,
    acompanhante: acomp?.quem ?? null,
    diasComRelato: dias.size, registros: i.diario.length,
    diasInternada: Math.max(1, Math.ceil(
      ((i.ate ? new Date(i.ate) : new Date()).getTime() - new Date(i.desde).getTime()) / 86400000)),
  };
}


/*
 * OS CONTATOS FICTÍCIOS, na forma da lista que a casa mantém à mão.
 *
 * Genitora, madrinha e vínculo comunitário na mesma lista, como está no
 * documento de texto que a equipe técnica reenvia inteiro toda vez que uma
 * linha muda — e um contato com aproximação restrita, que é o caso que a tela
 * precisa saber mostrar antes dos outros.
 */
const CONTATOS: Record<string, any[]> = {};
let proximoContato = 1;
const ESCREVE_CONTATO = ['equipe_tecnica', 'coordenador', 'gestor_geral'];
/* A foto de antes, a cada troca ou retirada (fase 274), como a `photo_change` do servidor: nada se apaga. */
const HISTORICO_DA_FOTO: { de: string; acao: 'trocada' | 'retirada'; antes: string; por: string; em: string; motivo?: string }[] = [];

/**
 * O que a coordenação liga e desliga para o plantão (fase 93). A mesma lista
 * fechada de `campos-do-perfil.ts` e do CHECK da migração 1130 — o
 * `servidor-de-mentira.spec.ts` cobra que não divirjam.
 */
const DECIDE_CAMPOS = ['coordenador', 'gestor_geral'];
const CAMPOS_DO_PERFIL = [
  { code: 'escola', rotulo: 'Escola',
    oQueSome: 'Nome, série, turno e endereço da escola, e o telefone para ligar quando a criança falta.' },
  { code: 'contatos', rotulo: 'Quem aparece pela criança',
    oQueSome: 'A lista de contatos e os telefones. O educador deixa de saber quem é a pessoa que apareceu no portão.' },
  { code: 'equipe_referencia', rotulo: 'Equipe de referência',
    oQueSome: 'O serviço da rede que acompanha a criança: CRAS, CAPS, unidade de saúde.' },
  { code: 'cuidados_essenciais', rotulo: 'Cuidados essenciais',
    oQueSome: 'O texto de como cuidar desta criança no dia a dia.' },
];
const FORA_DO_ALCANCE = ['Motivo judicial', 'Narrativa pessoal restrita', 'Cofre de acessos',
  'Benefícios e dados bancários', 'Ocorrência restrita'];
/* Nasce vazio: o padrão é ligado, como no banco. */
const CAMPOS_DESLIGADOS: Record<string, { por: string; em: string; motivo: string }> = {};

/** Vale só para o educador, como no servidor. */
function campoLiberado(code: string, papel: string) {
  return papel !== 'educador' || !CAMPOS_DESLIGADOS[code];
}

function acharContato(id: string) {
  for (const lista of Object.values(CONTATOS)) {
    const c = lista.find((x) => x.id === id);
    if (c) return c;
  }
  return null;
}

/** Os mesmos dígitos verificadores de `kernel/common/cpf.ts`. */
function cpfConfere(cpf: string) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const dig = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dig(9) === Number(cpf[9]) && dig(10) === Number(cpf[10]);
}

function cpfParaTela(cpf: string | null, papel: string) {
  if (!cpf) return null;
  return ESCREVE_CONTATO.includes(papel)
    ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}`
    : `***.***.${cpf.slice(6, 9)}-**`;
}

/**
 * A folha da portaria no protótipo — a mesma forma de `portaria.service.ts`.
 * As fotos saem como a marca "foto"/"sem foto": o gerador de Word do protótipo
 * não embute imagem, e as pessoas daqui são fictícias.
 */
/**
 * O HISTÓRICO DA FOLHA DA PORTARIA (1500) — append-only, como no servidor.
 *
 * Nasce com DUAS linhas sobre o Tio Rogério, e isto é §6.19: sem elas o bloco
 * do histórico nasceria invisível no único arquivo que o Marcelo abre, e a coisa
 * que a Fundação pediu em 22/09 — *"caso alguém seja removido que tenha motivos
 * para tal escrito"* — não apareceria na demonstração. Duas, e não uma, porque o
 * que importa é que a retirada de hoje NÃO APAGA a de antes.
 */
const HISTORICO_DA_VISITA: { contatoId: string; autorizado: boolean; motivo: string | null;
                             por: string; em: string }[] = [];

function folhaDaPortaria(eu: { fullName: string; role: string }) {
  const linhas: string[][] = [];
  let visitantes = 0, sem = 0, semFoto = 0, semHorario = 0;
  const criancas = todosKids().slice().sort((a, z) => a.nome.localeCompare(z.nome));
  for (const k of criancas) {
    const autorizados = contatosDe(k.id)
      .filter((c) => c.ativo && c.autorizadoAVisitar && !c.restrito)
      .sort((a, z) => a.nome.localeCompare(z.nome));
    const col = [k.foto ? 'foto' : 'sem foto', k.nome];
    if (!autorizados.length) {
      sem++;
      linhas.push([...col, '', 'Nenhum visitante autorizado', '—', '—', '—', '—']);
      continue;
    }
    autorizados.forEach((c, i) => {
      visitantes++;
      if (!c.temFoto) semFoto++;
      linhas.push([
        ...(i === 0 ? col : ['', '']),
        c.temFoto ? 'foto' : 'sem foto; solicitar documento com foto',
        c.nome, c.vinculoRotulo,
        quandoPodeVir(c),
        c.cpf ? cpfParaTela(c.cpf, 'coordenador')! : 'não cadastrado; solicitar documento com foto',
        c.telefone ?? '—',
      ]);
      if (!c.visita?.dias?.length) semHorario++;
    });
  }
  const agora = new Date();
  return {
    titulo: 'Relação de visitantes autorizados',
    subtitulo: `${CASA.code} · ${CASA.name}`,
    paisagem: true,
    identificacao: [
      { rotulo: 'Emitida em', valor: `${agora.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}, às ${agora.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })}` },
      { rotulo: 'Acolhidos na unidade', valor: String(criancas.length) },
      { rotulo: 'Visitantes autorizados', valor: String(visitantes) },
      ...(sem ? [{ rotulo: 'Acolhidos sem visitante autorizado', valor: String(sem) }] : []),
      ...(semFoto ? [{ rotulo: 'Visitantes sem foto cadastrada', valor: String(semFoto) }] : []),
      ...(semHorario ? [{ rotulo: 'Visitantes sem dia e horário definidos', valor: String(semHorario) }] : []),
    ],
    secoes: [{
      titulo: 'Visitantes autorizados, por acolhido',
      tabela: { cabecalho: ['Foto', 'Acolhido', 'Foto', 'Visitante', 'Vínculo',
                            'Dias e horários', 'CPF', 'Telefone'], linhas },
      procedencia: 'Visitantes autorizados pela equipe técnica ou pela coordenação, conforme o '
        + 'cadastro de contatos de cada acolhido.',
    }],
    geradoPor: eu.fullName, cargo: cargoNoDocumento(eu.role), assinatura: true,
    ressalva: 'Visitas fora do dia e do horário indicados dependem de autorização da equipe '
      + 'técnica ou da coordenação. Pessoas que não constam nesta relação, inclusive '
      + 'familiares, só podem entrar após contato com a unidade. Esta relação substitui a '
      + 'anterior, que deve ser descartada. Por conter fotos, CPF e telefone de acolhidos e '
      + 'familiares, deve ser mantida em local reservado da portaria e não pode ser fotografada.',
  };
}

/*
 * AS VISITAS (fase 160) — quem visitou, e não só quem podia.
 *
 * Nascem com uma HISTÓRIA na primeira criança da lista (§6.19: dado que nasce
 * vazio é tela que ninguém vê na demonstração) e com UMA visita aberta: a
 * madrinha entrou há quarenta minutos por exceção — é o que mostra, na tela do
 * portão, o botão da saída e a linha da exceção com o motivo.
 */
/** Quem registra visita — o mesmo que `app_registra_visita` (people/1592). */
const REGISTRA_VISITA = ['portaria', 'educador', 'lider_diurno', 'lider_noturno_geral',
  'equipe_tecnica', 'coordenador', 'gestor_geral'];
/** Quem abre exceção e corrige — o mesmo que `app_abre_excecao_de_visita`. */
const ABRE_EXCECAO = ['coordenador', 'equipe_tecnica', 'lider_diurno', 'lider_noturno_geral'];
const VISITAS: { id: string; kidId: string; contatoId: string; documento: string; entrou: string;
  saiu: string | null; por: string; saidaPor: string | null; nota: string | null;
  /* O cargo de quem registrou a entrada e a saída: a portaria lê só a observação da portaria
     (decisão de 06/12). Sem o campo, a semente: o Paulo é o porteiro. */
  porCargo?: string; saidaCargo?: string | null;
  excecao: string | null; corrigida: boolean;
  correcoes?: { antes: { entrouEm: string; saiuEm: string | null };
                depois: { entrouEm: string; saiuEm: string | null };
                motivo: string; por: string; em: string }[] }[] = [];
let visitasSemeadas = false;
function semearVisitas() {
  if (visitasSemeadas) return;
  visitasSemeadas = true;
  const k = todosKids().slice().sort((a, z) => a.nome.localeCompare(z.nome))[0];
  if (!k) return;
  const [mae, madrinha] = contatosDe(k.id);
  const passadas: [number, typeof mae, number][] = [
    [-70, madrinha, 16], [-40, mae, 9], [-17, mae, 9], [-10, madrinha, 16], [-3, mae, 9]];
  for (const [d, c, h] of passadas) {
    const entrou = emDias(d, h, 10);
    VISITAS.push({ id: `vis-${uid()}`, kidId: k.id, contatoId: c.id, documento: c.cpf ? 'CPF' : 'RG',
      entrou, saiu: new Date(Date.parse(entrou) + 95 * 60000).toISOString(),
      por: 'Paulo Brandão', saidaPor: 'Paulo Brandão',
      nota: null, excecao: null, corrigida: false });
  }
  VISITAS.push({ id: `vis-${uid()}`, kidId: k.id, contatoId: madrinha.id, documento: 'CPF',
    entrou: haMinutos(40), saiu: null, por: 'Tatiane Moraes', saidaPor: null,
    nota: 'Trouxe o material da escola.',
    excecao: 'Visita remarcada por telefone com a equipe técnica, por causa da consulta de sexta.',
    corrigida: false });
  /* E as visitas das outras crianças (fase 198): o perfil de cada uma mostra
     quem a visitou, com o rosto, como vai ser com a casa em uso. A primeira
     criança continua com as de antes, de que os ensaios dependem. */
  const outras = todosKids().slice().sort((a, z) => a.nome.localeCompare(z.nome)).slice(1, 6);
  outras.forEach((o, n) => {
    const [m, mad] = contatosDe(o.id);
    for (const [d, c, h] of [[-50 + n, mad, 15], [-24 + n, m, 10], [-8 + n, m, 10]] as [number, typeof m, number][]) {
      const entrou = emDias(d, h, 0);
      VISITAS.push({ id: `vis-${uid()}`, kidId: o.id, contatoId: c.id, documento: c.cpf ? 'CPF' : 'RG',
        entrou, saiu: new Date(Date.parse(entrou) + (70 + n * 10) * 60000).toISOString(),
        por: 'Paulo Brandão', saidaPor: 'Paulo Brandão',
        nota: null, excecao: null, corrigida: false });
    }
  });

  /*
   * SEIS MESES DE VISITAS (fase 226). Cada criança recebe a família no dia
   * combinado de cada visitante, quase toda semana, desde seis meses atrás; uma
   * em cada quatro semanas ninguém vem, como acontece. A semente é da casa: a
   * mesma casa conta sempre a mesma história.
   */
  const NOTAS_DA_VISITA = ['Trouxe roupas para a semana.', 'Trouxe bolo para dividir com a casa.',
    'Ficaram no pátio conversando.', 'Combinaram a próxima visita no portão.', 'Trouxe fotos da família.',
    'Trouxe o material da escola.', 'Saíram juntas para a pracinha da frente, com a educadora.',
    'Pediu para falar com a equipe técnica antes de sair; a técnica atendeu no mesmo dia.'];
  const ja = new Set(VISITAS.map((v) => `${v.kidId}|${v.entrou.slice(0, 10)}`));
  for (const k of todosKids()) {
    for (const c of contatosDe(k.id).filter((x: any) => x.autorizadoAVisitar && !x.restrito && x.visita)) {
      const dia = c.visita.dias[0];
      for (let d = -183; d <= -2; d++) {
        const quando = emDias(d, 12, 0);
        if (new Date(quando).getUTCDay() !== dia) continue;
        const r = sorteioDoDia(`visita|${k.id}|${c.id}|${d}`);
        if (r.chance(0.25)) continue;
        const [h, m] = String(c.visita.de).split(':').map(Number);
        const entrou = emDias(d, h, m + r.entre(0, 25));
        if (ja.has(`${k.id}|${entrou.slice(0, 10)}`)) continue;
        ja.add(`${k.id}|${entrou.slice(0, 10)}`);
        VISITAS.push({ id: `vis-h-${k.id}-${c.id}-${-d}`, kidId: k.id, contatoId: c.id, documento: c.cpf ? 'CPF' : 'RG',
          entrou, saiu: new Date(Date.parse(entrou) + r.entre(55, 130) * 60000).toISOString(),
          por: 'Paulo Brandão', saidaPor: 'Paulo Brandão',
          nota: r.chance(0.3) ? r.um(NOTAS_DA_VISITA) : null, excecao: null, corrigida: false });
      }
    }
  }
}
/** A visita cabe no combinado agora? A mesma ordem e as mesmas frases do servidor. */
function foraDoCombinado(c: { ativo: boolean; autorizadoAVisitar: boolean;
                              visita?: { dias: number[]; de: string; ate: string } | null }) {
  if (!c.ativo || !c.autorizadoAVisitar) return 'Este visitante não está autorizado a visitar.';
  const val = c as { validoDe?: string | null; validoAte?: string | null };
  if (val.validoDe && HOJE < val.validoDe) {
    return `A autorização deste visitante começa em ${val.validoDe.split('-').reverse().join('/')}.`;
  }
  if (val.validoAte && HOJE > val.validoAte) {
    return `A autorização deste visitante terminou em ${val.validoAte.split('-').reverse().join('/')}.`;
  }
  const v = c.visita;
  if (!v?.dias?.length) {
    return 'Este visitante não tem dias de visita combinados. A equipe técnica precisa combinar.';
  }
  const dow = new Date(isoNaInstituicao(HOJE)).getUTCDay();
  if (!v.dias.includes(dow)) return 'Hoje não é dia de visita combinado para este visitante.';
  const agora = hhmmDe(new Date().toISOString());
  if (agora < v.de) return `Ainda não é o horário de visita deste visitante (a partir das ${v.de}).`;
  if (agora > v.ate) return `Já passou o horário de visita deste visitante (até as ${v.ate}).`;
  return null;
}
/*
 * O PORTÃO DAS OITO CASAS (fase 354): o limite de visitas por hora e quem aguarda a casa, como a
 * people/1760. As regras de quem decide e quem lê as métricas são as do servidor
 * (`portao-das-casas.regra.ts`). A hora é a do relógio da instituição.
 */
const LIMITES_DE_VISITA: { porHora: number | null; motivo: string | null; por: string; em: string }[] = [];
const MUITO_LONGO_NO_PORTAO = 'O texto passa do tamanho. Escreva o essencial, em poucas linhas.';
const ESPERA_VENCIDA = 'Esta espera é de outro dia. Registre que a pessoa foi embora; se ela voltou, comece de novo.';
/** A espera vale no dia em que a pessoa chegou (fase 355), como no servidor. */
const esperaDeHoje = (chegou: string) =>
  diaDaInstituicao(chegou) === diaDaInstituicao(new Date().toISOString());
const ESPERAS: { id: string; kidId: string; contatoId: string; documento: string; nota: string | null;
  chegou: string; por: string; porId: string; decisao: 'liberada' | 'nao_liberada' | null; decidiu: string | null;
  decididoPor: string | null; notaDaCasa: string | null; desfecho: 'entrou' | 'foi_embora' | null;
  desfechoEm: string | null; visitaId: string | null }[] = [];
let esperasSemeadas = false;
const limiteDeVisitas = () => LIMITES_DE_VISITA.length ? LIMITES_DE_VISITA[LIMITES_DE_VISITA.length - 1].porHora : null;
const horaDaInstituicao = (iso: string) => Number(new Date(iso).toLocaleString('en-US',
  { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }));
const diaDaInstituicao = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo',
  year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
function entradasNestaHora() {
  const agora = new Date().toISOString();
  return VISITAS.filter((v) => diaDaInstituicao(v.entrou) === diaDaInstituicao(agora)
    && horaDaInstituicao(v.entrou) === horaDaInstituicao(agora) && Date.parse(v.entrou) <= Date.now()).length;
}
/** As esperas de história, para as métricas mostrarem como a casa usa a espera. */
function semearEsperas() {
  if (esperasSemeadas) return;
  esperasSemeadas = true;
  semearVisitas();
  const r = sorteioFixo(`esperas:${CASA.id}`);
  const comNota = VISITAS.filter((v) => v.saiu && Date.parse(v.entrou) < Date.now() - 3 * 86400000);
  for (let i = 0; i < Math.min(6, comNota.length); i++) {
    const v = comNota[(i * 7 + 3) % comNota.length];
    const chegou = new Date(Date.parse(v.entrou) - 15 * 60000).toISOString();
    const liberada = i % 3 !== 2;
    ESPERAS.push({ id: `esp-h-${i}`, kidId: v.kidId, contatoId: v.contatoId, documento: v.documento,
      nota: null, chegou, por: 'Paulo Brandão', porId: 'portaria', decisao: liberada ? 'liberada' : 'nao_liberada',
      decidiu: new Date(Date.parse(chegou) + 8 * 60000).toISOString(), decididoPor: 'Carla Menezes',
      notaDaCasa: liberada ? null : 'As crianças estavam no banho, pode voltar em uma hora.',
      desfecho: liberada ? 'entrou' : 'foi_embora', desfechoEm: v.entrou, visitaId: liberada ? v.id : null });
  }
  void r;
  /* Para a demonstração: as casas fora da Casa 03 com um limite por hora definido pela gestão, e
     a Casa 04 com uma pessoa aguardando a resposta da casa. */
  const LIMITE_DA_DEMONSTRACAO: Record<string, number> = { AI1: 4, AI2: 4, AI4: 3, ARM1: 2, ARM2: 2, ARM3: 2, ARM4: 2 };
  if (LIMITE_DA_DEMONSTRACAO[CASA.code] && !LIMITES_DE_VISITA.length) {
    LIMITES_DE_VISITA.push({ porHora: LIMITE_DA_DEMONSTRACAO[CASA.code], motivo: 'A sala de visitas da casa.',
      por: 'Gestão', em: emDias(-30, 10, 0) });
  }
  if (CASA.code === 'AI4') {
    const k = todosKids().slice().sort((a, z) => a.nome.localeCompare(z.nome))[1];
    const c = k ? contatosDe(k.id).find((x: any) => x.autorizadoAVisitar && !x.restrito && x.ativo) : undefined;
    if (k && c) {
      ESPERAS.push({ id: 'esp-agora', kidId: k.id, contatoId: c.id, documento: 'RG',
        nota: 'Chegou com um bolo de aniversário.', chegou: haMinutos(6), por: 'Paulo Brandão', porId: 'portaria',
        decisao: null, decidiu: null, decididoPor: null, notaDaCasa: null, desfecho: null, desfechoEm: null, visitaId: null });
    }
  }
}

function duracaoDaVisita(min: number) {
  if (!min) return '0 min';
  const h = Math.floor(min / 60); const m = min % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}
/** As visitas de uma criança — a mesma forma de `visitas.service.ts#daCrianca`. */
function visitasDaCrianca(kidId: string, de?: string, ate?: string) {
  const fim = ate || HOJE;
  /* Sem período, desde o acolhimento (decisão de 28/09), como no servidor. */
  const inicio = de || ACOLHIMENTOS[kidId]?.ingressoEm || `${fim.slice(0, 4)}-01-01`;
  const diaDe = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  const minutos = (v: { entrou: string; saiu: string | null }) =>
    (v.saiu ? Math.round((Date.parse(v.saiu) - Date.parse(v.entrou)) / 60000) : null);
  const linhas = VISITAS.filter((v) => v.kidId === kidId)
    .sort((a, z) => z.entrou.localeCompare(a.entrou));
  const conta = (a: string, z: string) => linhas.filter((v) => diaDe(v.entrou) >= a && diaDe(v.entrou) <= z).length;
  const noPeriodo = linhas.filter((v) => diaDe(v.entrou) >= inicio && diaDe(v.entrou) <= fim);
  const ano = HOJE.slice(0, 4);
  const semestre = Number(HOJE.slice(5, 7)) <= 6 ? [`${ano}-01-01`, `${ano}-06-30`] : [`${ano}-07-01`, `${ano}-12-31`];
  const porVisitante = new Map<string, { nome: string; vinculo: string; visitas: number; minutos: number;
                                         contatoId: string; temFoto: boolean }>();
  for (const v of noPeriodo) {
    const c = acharContato(v.contatoId)!;
    const x = porVisitante.get(c.id) ?? { nome: c.nome, vinculo: c.vinculoRotulo, visitas: 0, minutos: 0,
                                         contatoId: c.id, temFoto: !!c.temFoto };
    x.visitas += 1; x.minutos += minutos(v) ?? 0;
    porVisitante.set(c.id, x);
  }
  return {
    periodo: { de: inicio, ate: fim },
    contagem: { noPeriodo: noPeriodo.length, noMes: conta(`${HOJE.slice(0, 7)}-01`, HOJE),
                noSemestre: conta(semestre[0], semestre[1]), noAno: conta(`${ano}-01-01`, `${ano}-12-31`),
                total: linhas.length },
    visitantes: [...porVisitante.values()].sort((a, z) => a.nome.localeCompare(z.nome, 'pt-BR')),
    visitas: noPeriodo.map((v) => {
      const c = acharContato(v.contatoId)!;
      return { id: v.id, visitante: c.nome, vinculoRotulo: c.vinculoRotulo, entrouEm: v.entrou,
               saiuEm: v.saiu, minutos: minutos(v), documento: v.documento, entradaPor: v.por,
               saidaPor: v.saidaPor, observacaoEntrada: v.nota, observacaoSaida: null,
               excecao: v.excecao, corrigida: v.corrigida, correcoes: v.correcoes ?? [],
               aberta: !v.saiu };
    }),
    aviso: 'O número diz quantas visitas aconteceram. O que elas significam para a criança, '
      + 'a equipe técnica conversa e escreve no acompanhamento.',
  };
}

/** Como a guarita lê o quando. A frase do "ainda não combinado" é INSTRUÇÃO: um
 *  traço na coluna faria o porteiro adivinhar. */
function quandoPodeVir(c: { visita?: { dias: number[]; de: string; ate: string;
                                       observacao: string | null } | null }) {
  const v = c.visita;
  if (!v?.dias?.length || !v.de) return 'sem dia combinado — confirme com a casa antes de deixar entrar';
  return `${diasEscritos(v.dias)}, das ${v.de} às ${v.ate}`
    + (v.observacao ? ` · ${v.observacao}` : '');
}

/** "seg, ter e qui" — a mesma forma do servidor (`diasEmPortugues`). */
function diasEscritos(dias: number[]) {
  const ord = [...new Set(dias)].sort((a, b) => a - b);
  if (ord.length === 7) return 'todos os dias';
  const nomes = ord.map((n) => DIAS_DA_SEMANA.find((d) => d.n === n)?.curto ?? String(n));
  return nomes.length === 1 ? nomes[0]
    : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}

/**
 * A FAMÍLIA DE CADA CRIANÇA (fase 226). Até aqui toda criança tinha a mesma mãe
 * (Rosângela), a mesma madrinha e o mesmo tio: com seis meses de visitas, a
 * portaria mostrava a mesma senhora visitando vinte crianças. A Alice continua
 * com a família de antes, que os ensaios conhecem; as outras ganham a sua, por
 * sorteio com a semente da casa. Função pura: pode ser lida antes dos contatos
 * existirem (as convivências semeadas usam o nome da mãe).
 */
function familiaDe(id: string) {
  if (id === 'p01') {
    return { mae: 'Rosângela', segundo: 'Madrinha Simoni', segundoHomem: false, segundoVinculo: 'madrinha',
             segundoRotulo: 'Madrinha', restrito: true, diaDaMae: 0, diaDoSegundo: 5 };
  }
  const MAES = ['Marlene', 'Josiane', 'Cleonice', 'Rosemeri', 'Elisete', 'Ivanete', 'Zuleica', 'Neiva',
    'Sirlei', 'Dalva', 'Loiva', 'Lenir', 'Iolanda', 'Maristela', 'Nair', 'Vilma', 'Zélia', 'Odila',
    'Celoí', 'Irene', 'Jandira', 'Gessi', 'Teresinha Maria', 'Eroni'];
  const SEGUNDOS: [string, string, string][] = [
    ['Avó', 'avo_f', 'Avó'], ['Tia', 'tia', 'Tia'], ['Madrinha', 'madrinha', 'Madrinha'],
    ['Pai', 'genitor', 'Genitor'], ['Irmã mais velha', 'irma', 'Irmã'], ['Avô', 'avo_m', 'Avô']];
  const NOMES2 = ['Celina', 'Dirce', 'Edite', 'Fani', 'Gládis', 'Hortência', 'Isaura', 'Jurema',
    'Leni', 'Mafalda', 'Nilza', 'Otília', 'Rute', 'Selma', 'Tereza', 'Ulda'];
  const NOMES2_H = ['Valdir', 'Ademir', 'Jairo', 'Ilson', 'Lauri', 'Nestor', 'Orlando', 'Sadi'];
  let h = 2166136261;
  for (const ch of `${cfg.semente}familia|${id}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const n = (k: number) => ((h >>> 0) >>> k) % 997;
  const seg = SEGUNDOS[n(3) % SEGUNDOS.length];
  const homem = seg[0] === 'Pai' || seg[0] === 'Avô';
  const nome2 = homem ? NOMES2_H[n(5) % NOMES2_H.length] : NOMES2[n(5) % NOMES2.length];
  return {
    mae: `${MAES[n(0) % MAES.length]}`,
    segundo: `${seg[0]} ${nome2}`, segundoHomem: homem,
    segundoVinculo: seg[1], segundoRotulo: seg[2],
    restrito: n(7) % 4 === 0,
    diaDaMae: [0, 6, 0, 3][n(9) % 4], diaDoSegundo: [5, 3, 6, 2][n(11) % 4],
  };
}

/*
 * QUEM NÃO ENTRA (fase 356), como o servidor (people/1762): a marca mora no contato, o motivo
 * só sai para a técnica, a coordenação e a gestão, e a que venceu deixa de valer sozinha.
 */
function impedido(c: any): boolean {
  const i = c?.impedimento;
  return !!i && (!i.ate || i.ate >= diaDaInstituicao(new Date().toISOString()));
}
function contatoComImpedimento(c: any, papel: string) {
  const { impedimento: _i, impedimentos: _h, ...resto } = c;
  return {
    ...resto,
    naoPodeEntrar: impedido(c) ? { ate: c.impedimento.ate ?? null, desde: c.impedimento.desde,
      por: c.impedimento.por, motivo: LE_O_MOTIVO_DO_IMPEDIMENTO.includes(papel) ? c.impedimento.motivo : null } : null,
    podeMarcarQueNaoEntra: MARCA_QUEM_NAO_ENTRA.includes(papel) && !!c.ativo,
  };
}

function contatosDe(id: string) {
  if (!CONTATOS[id]) {
    const fam = familiaDe(id);
    CONTATOS[id] = [
      { id: `ct-${id}-1`, nome: fam.mae, vinculo: 'genitora',
        vinculoRotulo: 'Genitora', telefone: '51 98888-0001',
        observacao: 'Liga aos domingos de manhã.',
        restrito: false, motivoDaRestricao: null, ativo: true, motivoDoEncerramento: null,
        /* A portaria (fase 92): autorizada, sem CPF nem foto — a folha mostra os
           dois espaços marcados. */
        cpf: null as string | null, autorizadoAVisitar: true, temFoto: false,
        /* A genitora vem no domingo de manhã — é o horário que ela combinou com
           a casa, e é o que sai impresso na guarita (1500). */
        visita: { dias: [fam.diaDaMae], de: '09:00', ate: '11:30', observacao: null } as
          { dias: number[]; de: string; ate: string; observacao: string | null } | null,
        autorizacao: { por: 'Equipe técnica', em: emHoras(9, 5) } as { por: string; em: string } | null,
        por: 'Equipe técnica', em: emHoras(9, 0) },
      { id: `ct-${id}-2`, nome: fam.segundo, vinculo: fam.segundoVinculo,
        vinculoRotulo: fam.segundoRotulo, telefone: '51 98888-0002',
        observacao: 'Busca na escola às sextas.',
        restrito: false, motivoDaRestricao: null, ativo: true, motivoDoEncerramento: null,
        /* CPF de exemplo com dígitos válidos — não é de ninguém. */
        /* A única com foto 3×4 guardada, para o botão de olho ter o que abrir. */
        cpf: '52998224725', autorizadoAVisitar: true, temFoto: true,
        /* A madrinha busca na escola às sextas, e a guarita precisa saber que ela
           entra pelo portão dos fundos — é o campo da observação servindo para o
           que ele existe. */
        visita: { dias: [fam.diaDoSegundo], de: '16:00', ate: '18:00',
                  observacao: 'Entra pelo portão dos fundos' } as
          { dias: number[]; de: string; ate: string; observacao: string | null } | null,
        foto: retratoDeAdulto(fam.segundo.replace(/ \(.*\)$/, ''),
          fam.segundoHomem ? 'homem' : 'mulher') as string | null,
        autorizacao: { por: 'Equipe técnica', em: emHoras(9, 5) },
        por: 'Equipe técnica', em: emHoras(9, 0) },
      ...(fam.restrito ? [{ id: `ct-${id}-3`, nome: 'Tio Rogério', vinculo: 'tio_m', vinculoRotulo: 'Tio',
        telefone: '51 98888-0003', observacao: null,
        restrito: true,
        motivoDaRestricao: 'Aproximação suspensa por decisão judicial de 06/2026. '
          + 'Antes de qualquer contato, falar com a equipe técnica.',
        ativo: true, motivoDoEncerramento: null,
        cpf: null, autorizadoAVisitar: false, temFoto: false, autorizacao: null,
        visita: null, por: 'Equipe técnica', em: emHoras(10, 30) }] : []),
    ];
    /*
     * E O HISTÓRICO DA FOLHA nasce cheio — §6.19 pela sétima vez, e eu errei o
     * alvo na primeira tentativa.
     *
     * Sem linhas semeadas o bloco nasceria invisível no único arquivo que o
     * Marcelo abre, e o que a Fundação pediu em 22/09 — *"caso alguém seja
     * removido que tenha motivos para tal escrito para registro"* — não
     * apareceria na demonstração. **Semeei primeiro no Tio Rogério, e o ensaio
     * reprovou com razão:** ele tem aproximação restrita, e a folha de autorizar
     * dele não abre de propósito — o histórico ficava num lugar onde ninguém pode
     * chegar. É a §6.19 cobrando a si mesma: não basta o dado existir, ele tem de
     * estar onde alguém passa.
     *
     * Então mora na GENITORA, que está autorizada e cuja folha abre. São TRÊS
     * linhas porque o que importa demonstrar é que nada se sobrescreve: ela foi
     * autorizada, a visita foi suspensa pela Vara, e depois liberada de novo — e
     * a linha da suspensão continua lá, que é justamente a que explica a história
     * a quem ler em março.
     */
    HISTORICO_DA_VISITA.push(
      { contatoId: `ct-${id}-1`, autorizado: true, motivo: null,
        por: 'Equipe técnica', em: emDias(-210, 10, 0) },
      { contatoId: `ct-${id}-1`, autorizado: false,
        motivo: 'A Vara suspendeu as visitas até a audiência de julho. A folha da portaria foi '
          + 'refeita no mesmo dia e a guarita recebeu a nova.',
        por: 'Carla Menezes', em: emDias(-150, 15, 20) },
      { contatoId: `ct-${id}-1`, autorizado: true, motivo: null,
        por: 'Equipe técnica', em: emDias(-80, 11, 10) },
    );
  }
  return CONTATOS[id];
}

/*
 * O TRABALHO SOCIAL — os marcos de vida, no servidor de mentira.
 *
 * Números fictícios que fazem a leitura do Gestor Geral ter alguma coisa para
 * mostrar. Duas coisas são de propósito e valem mais que os números:
 *
 *  * as casas SAEM NA ORDEM DO CADASTRO, e a casa com mais conquistas não é a
 *    primeira. Se o mock ordenasse por resultado, a demonstração ensinaria um
 *    ranking que o sistema recusa a fazer;
 *  * há casa com zero conquistas registradas. Ela existe na lista para a
 *    conversa acontecer na frente de quem decide: zero aqui quer dizer que
 *    ninguém escreveu, e não que nada aconteceu.
 */
const TIPOS_DE_MARCO = [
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

const MARCOS: any[] = [
  { id: 'mk1', acolhidoId: 'p12', acolhido: 'Miguel', casa: 'AI3', casaId: 'casa-ai3',
    tipo: 'primeiro_emprego', quando: `${HOJE.slice(0, 4)}-03-11`,
    descricao: 'Assinou a primeira carteira como jovem aprendiz na Padaria do Bairro, '
      + 'depois do curso de panificação.', instituicao: 'Padaria do Bairro',
    temComprovante: true, por: 'Tatiane Moraes' },
  { id: 'mk2', acolhidoId: 'p18', acolhido: 'Rafa', casa: 'AI3', casaId: 'casa-ai3',
    tipo: 'ingresso_faculdade', quando: `${HOJE.slice(0, 4)}-02-04`,
    descricao: 'Passou em Pedagogia pelo ProUni. Vai continuar na casa até completar 18.',
    instituicao: 'Faculdade Parceira', temComprovante: true,
    por: 'Tatiane Moraes' },
  { id: 'mk3', acolhidoId: 'p01', acolhido: 'Alice', casa: 'AI3', casaId: 'casa-ai3',
    tipo: 'aprovacao_escolar', quando: `${Number(HOJE.slice(0, 4)) - 1}-12-18`,
    descricao: 'Passou para o 2º ano na Escola do Bairro, com reforço em leitura '
      + 'desde agosto.', instituicao: 'Escola Municipal do Bairro',
    temComprovante: false, por: 'Tatiane Moraes' },
  { id: 'mk4', acolhidoId: 'p09', acolhido: 'Igor', casa: 'AI3', casaId: 'casa-ai3',
    tipo: 'curso_profissionalizante', quando: `${HOJE.slice(0, 4)}-05-30`,
    descricao: 'Concluiu o curso de elétrica predial de 160 horas.',
    instituicao: 'Centro de Formação Profissional', temComprovante: true,
    por: 'Carla Menezes' },
  { id: 'mk5', acolhidoId: 'p14', acolhido: 'Nina', casa: 'AI3', casaId: 'casa-ai3',
    tipo: 'esporte_ou_arte', quando: `${HOJE.slice(0, 4)}-04-20`,
    descricao: 'Entrou no time de vôlei da escola e viajou para o intermunicipal.',
    instituicao: 'Escola Municipal do Bairro', temComprovante: false,
    por: 'Tatiane Moraes' },
];

/* Conquistas das outras casas, só como contagem — a demonstração não inventa
 * nome de criança de casa que não é a do piloto. */
const MARCOS_DE_OUTRAS: Record<string, number> = {
  'casa-ai1': 7, 'casa-ai2': 3, 'casa-ai4': 0,
  'casa-arm1': 2, 'casa-arm2': 4, 'casa-arm3': 1, 'casa-arm4': 2,
};
const ACOLHIDOS_POR_CASA: Record<string, number> = {
  'casa-ai1': 19, 'casa-ai2': 20, 'casa-ai4': 17,
  'casa-arm1': 8, 'casa-arm2': 7, 'casa-arm3': 9, 'casa-arm4': 6,
};

/*
 * O IMPACTO RESPONDE FORA DE `responder()`.
 *
 * Não é organização: é necessidade. `responder()` passou de seis mil linhas, e
 * quando estes quatro tratadores entraram nela o `vite build` começou a
 * estourar a memória — "JavaScript heap out of memory", com 3 GB de heap, numa
 * função que o esbuild precisa analisar inteira de uma vez. O protótipo
 * simplesmente parou de ser gerado.
 *
 * O sintoma some quebrando a função. A lição fica: o servidor de mentira
 * cresce a cada fase, e uma função única não escala — as próximas partições
 * nascem aqui fora.
 *
 * `chamar` é o próprio `responder`, passado de fora: estes tratadores montam a
 * folha a partir das MESMAS rotas que a tela usa, e não de uma segunda versão
 * dos dados.
 */

/**
 * O PERÍODO DA CASA (fase 121) — num tratador SEPARADO, como o trabalho social.
 *
 * Não é organização por gosto. Este bloco nasceu dentro de `responder`, que já
 * tem nove mil linhas, e o `npm run prototipo` passou a morrer com "Killed"
 * depois de subir a 5,7 GB: o transformador não dá conta da função quando ela
 * cresce e ganha chamadas a si mesma. `responderImpacto` existe pela mesma
 * razão, e o comentário dele diz o mesmo.
 *
 * `chamar` é o próprio `responder`, passado de fora: a folha é montada a
 * partir da MESMA rota que a tela usa, e não de uma segunda versão dos dados.
 */
function responderPeriodo(
  rota: string, q: URLSearchParams, b: any, metodo: string,
  ctx: {
    eu: any;
    chamar: (rota: string, seg: string[], q: URLSearchParams, b: any, metodo: string) => unknown;
    exportarFolha: (folha: any) => unknown;
    autorDaFolha: () => { nome: string; cargo: string };
  },
): unknown {
  const { eu, chamar: responder, exportarFolha, autorDaFolha } = ctx;
  /*
   * O PERÍODO DA CASA (fase 121) — *"uma ata geral de toda semana"*.
   *
   * Recusa pelos MESMOS motivos e com as MESMAS frases do servidor: cargo fora
   * do círculo, data invertida, janela maior que seis meses. E filtra pelo
   * período de verdade — escolher "Hoje" e escolher "6 meses" devolvem coisas
   * diferentes, porque uma tela ensaiada contra um mock que ignora o filtro é
   * uma tela que ninguém testou (§6.14).
   */
  /* As refeições da CASA (fase 162) — por refeição, nunca por criança. */
  /* O plano do dia da cozinha (fase 286), com a mesma regra do `app_plano_da_cozinha`. */
  if (rota.startsWith('/reports/period/kitchen-plan') && metodo === 'GET') {
    const emCasa = todosKids().filter((k) => !estaComAFamilia(k.id) && !estaInternado(k.id));
    const fora = todosKids().length - emCasa.length;
    const refeicoes = CHAMADAS_DA_CASA.filter((m) => !m.encerrado && m.tipo === 'alimentacao')
      .sort((x, y) => x.hora.localeCompare(y.hora) || x.titulo.localeCompare(y.titulo))
      .map((m) => {
        const feitas = CHAMADAS.filter((c) => c.tipo === 'alimentacao'
          && c.titulo.trim().toLowerCase() === m.titulo.trim().toLowerCase()
          && String(c.horario).slice(0, 10) === HOJE);
        const daCasa = new Set(todosKids().map((k) => k.id));
        const ops = feitas.flatMap((c) => Object.entries(c.resultados).filter(([id]) => daCasa.has(id)).map(([, r]) => r.opcao));
        const conta = (...cods: string[]) => ops.filter((o) => cods.includes(o)).length;
        return { titulo: m.titulo, hora: m.hora, pessoasDeCostume: m.pessoas ?? null, cor: m.cor,
                 chamada: ops.length ? { feita: true, confirmada: feitas.every((c) => c.status === 'confirmada'),
                   conferidas: ops.length, comeram: conta('normal', 'dieta_adaptada', 'parcial'),
                   parcial: conta('parcial'), recusou: conta('recusou'), ausente: conta('ausente_externa'),
                   dietaAdaptada: conta('dieta_adaptada') } : null };
      });
    const restricoes = emCasa.flatMap((k) => [...(k.restricao ? [k.restricao] : []), ...(k.restricoesExtras ?? [])]
      .map((r: any) => ({ nome: k.nome, restricao: r.restriction, substituicao: r.substitution ?? null,
                          orientacao: r.guidance ?? null })))
      .sort((x, y) => x.nome.localeCompare(y.nome));
    const pedidos = PEDIDOS_COZINHA.filter((x) => x.em === HOJE && x.status === 'aberto')
      .map((x) => ({ id: x.id, tipo: x.tipo, paraQuem: x.paraQuem, quantidade: x.quantidade,
                     finalidade: x.finalidade, entregarA: x.entregarA ?? null }));
    return { dia: HOJE, emCasa: emCasa.length, fora, refeicoes, restricoes, pedidos };
  }
  if (rota === '/reports/period/meals' && metodo === 'GET') {
    const porRefeicao = [
      { refeicao: 'Almoço', chamadas: 26, registros: 498, comeram: 471, parcial: 18, recusou: 9, ausente: 18, dietaAdaptada: 26, outros: 0 },
      { refeicao: 'Café da manhã', chamadas: 26, registros: 501, comeram: 480, parcial: 12, recusou: 6, ausente: 15, dietaAdaptada: 26, outros: 0 },
      { refeicao: 'Janta', chamadas: 25, registros: 482, comeram: 466, parcial: 10, recusou: 7, ausente: 9, dietaAdaptada: 25, outros: 0 },
    ];
    const soma = (k: string) => porRefeicao.reduce((n, r: any) => n + r[k], 0);
    return {
      periodo: { de: q.get('de'), ate: q.get('ate') },
      total: { chamadas: soma('chamadas'), registros: soma('registros'), comeram: soma('comeram'),
               parcial: soma('parcial'), recusou: soma('recusou'), ausente: soma('ausente') },
      porRefeicao,
      aviso: 'Contam-se as refeições da CASA, nunca de uma criança. Recusa é direito da criança e '
        + 'informação de cuidado — não é falha de quem serviu nem de quem comeu.',
    };
  }
  if (rota === '/reports/period/options') {
    return { secoes: SECOES_DO_PERIODO, partes: PARTES_DO_PERIODO, janelaMaximaDias: 184 };
  }
  if (rota === '/reports/period' || rota.startsWith('/reports/period?')) {
    if (!['lider_diurno', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403,
        'O relatório do período é da coordenação, da equipe técnica, do Líder Diurno e da '
        + 'gestão. O que você registrou continua inteiro na sua tela, com o seu nome.');
    }
    const ate = q.get('ate') || HOJE;
    const de = q.get('de') || emDias(-6).slice(0, 10);
    if (de > ate) {
      return new Recusa(400, 'A data inicial vem depois da final. Confira o período.');
    }
    const diaN = (s: string) => Math.round(new Date(isoNaInstituicao(s)).getTime() / 86400_000);
    const dias = diaN(ate) - diaN(de) + 1;
    if (dias > 184) {
      return new Recusa(400,
        'O período vai até seis meses. Para um recorte maior, tire dois relatórios: '
        + 'um resumo de um ano inteiro deixa de ser leitura e vira arquivo.');
    }
    /* A escolha de quem tira (fase 368), conferida como no servidor. */
    const partesTexto = q.get('partes');
    const partes = partesTexto ? [...new Set(partesTexto.split(',').map((x) => x.trim()).filter(Boolean))] : null;
    if (partes && (!partes.length || partes.some((x) => !PARTES_DO_PERIODO.some((p) => p.cod === x)))) {
      return new Recusa(400, 'Escolha ao menos uma das partes do relatório.');
    }
    const personId = q.get('personId') || null;
    const escolhida = personId ? todosKids().find((k) => k.id === personId) : null;
    if (personId && !escolhida) {
      return new Recusa(404, 'Esta criança não morou nesta casa no período escolhido.');
    }
    /* No protótipo, a criança se acha pelo nome da linha; a ocorrência, que não diz o
       nome, fica fora da folha de uma criança (o servidor a acha pela lista de envolvidos). */
    const daCrianca = (quem: string | null) => !escolhida || quem === escolhida.nome;
    const dentro = (ha: number) => {
      const d = emDias(-ha).slice(0, 10);
      return d >= de && d <= ate;
    };
    /* Contagem POR TAXA, e não número fixo: um total que não muda com o
       período ensinaria que o filtro não faz nada. */
    const porDia = (taxa: number) => Math.round(taxa * dias);
    const excecoes = REFEICOES_DO_PERIODO.filter((r) => dentro(r.ha) && (!personId || r.personId === personId));
    const porCrianca = new Map<string, any>();
    for (const r of excecoes) {
      if (!porCrianca.has(r.personId)) {
        porCrianca.set(r.personId, { personId: r.personId, quem: r.quem, linhas: [] });
      }
      porCrianca.get(r.personId).linhas.push({
        quando: emDias(-r.ha).slice(0, 10), refeicao: r.refeicao,
        opcao: r.opcao, nota: r.nota, por: r.por,
      });
    }
    const numeros = {
      acolhidos: todosKids().length, capacidade: LIMITE.valor,
      entradas: dias > 20 ? 1 : 0, saidas: dias > 60 ? 1 : 0,
      chamadas: porDia(6), chamadasConfirmadas: porDia(6) - (dias > 2 ? 1 : 0),
      chamadasAbertas: dias > 2 ? 1 : 0,
      refeicoesConferidas: porDia(3 * todosKids().length),
      refeicoesComExcecao: excecoes.length, criancasComExcecao: porCrianca.size,
      ocorrencias: EVENTOS_DO_PERIODO.filter((e) => e.secao === 'ocorrencia' && dentro(e.ha)).length,
      ocorrenciasRestritas: dias > 25 ? 1 : 0,
      desorganizacao: EVENTOS_DO_PERIODO
        .filter((e) => e.secao === 'ocorrencia' && dentro(e.ha)
          && String(e.titulo).startsWith('Desorganização')).length,
      atas: porDia(2), atasFechadas: porDia(2) - (dias > 3 ? 2 : 0),
      atasComPendencia: dias > 3 ? 1 : 0, atasAbertas: dias > 3 ? 1 : 0,
      passagens: porDia(2), passagensSemRecibo: dias > 10 ? 1 : 0,
      /* O par que responde a *"aumento de medicamentos"*: os dois números lado
         a lado, e a conta é de quem lê. */
      doses: porDia(9), dosesConfirmadas: porDia(9) - (dias > 1 ? 2 : 0),
      dosesSemResposta: dias > 1 ? 2 : 0, dosesAnterior: Math.round(porDia(9) * 0.78),
      internacoes: dias > 45 ? 1 : 0,
      idasAFamilia: Math.max(1, Math.round(dias / 14)),
      marcos: EVENTOS_DO_PERIODO.filter((e) => e.secao === 'conquista' && dentro(e.ha)).length,
      evolucoesEducacionais: EVENTOS_DO_PERIODO
        .filter((e) => e.secao === 'educacao' && dentro(e.ha)).length,
      evolucoesDeSaude: Math.max(0, Math.round(dias / 9)),
      memorias: EVENTOS_DO_PERIODO.filter((e) => e.secao === 'memoria' && dentro(e.ha)).length,
      reunioes: Math.max(0, Math.round(dias / 7)),
      lanches: porDia(20), cestas: Math.round(dias / 7),
      acompanhamentosAprovados: Math.round(dias / 10),
      acompanhamentosAbertos: dias > 5 ? 2 : 0,
      notasRestritas: dias > 25 ? 1 : 0,
    };
    const ressalvas: string[] = [];
    if (numeros.ocorrenciasRestritas > 0 || numeros.notasRestritas > 0) {
      ressalvas.push(
        `${quantos(numeros.ocorrenciasRestritas, 'ocorrência', 'ocorrências')} de acesso restrito e `
        + `${quantos(numeros.notasRestritas, 'observação restrita', 'observações restritas')} de ATA foram registradas no `
        + 'período e constam apenas na contagem. O conteúdo pode ser consultado no registro '
        + 'eletrônico, pelos profissionais autorizados.');
    }
    if (numeros.atasAbertas > 0 || numeros.chamadasAbertas > 0 || numeros.passagensSemRecibo > 0) {
      ressalvas.push(
        'Há registros do período ainda em aberto (ATA, chamada ou passagem de plantão sem '
        + 'confirmação). Os números podem mudar após a emissão deste relatório.');
    }
    ressalvas.push(
      'Este relatório reúne o que foi registrado pela equipe. A ausência de registro não '
      + 'significa ausência de acontecimentos ou de trabalho no período.');
    ressalvas.push(
      'Os acolhidos aparecem em ordem alfabética e os fatos em ordem cronológica. Os números '
      + 'não são somados por acolhido, por profissional ou por turno.');
    return {
      casa: { id: CASA.id, codigo: CASA.code, nome: CASA.name },
      periodo: { de, ate, dias },
      periodoAnterior: { de: diasAntesDe(de, dias), ate: diasAntesDe(de, 1) },
      numeros,
      /* Por NOME, em português — a mesma ordem do serviço. Um mock com outra
         ordem ensaiaria uma tela que não existe (§6.14). */
      alimentacao: [...porCrianca.values()]
        .sort((a, b) => String(a.quem).localeCompare(String(b.quem), 'pt-BR')),
      secoes: SECOES_DO_PERIODO.map((s) => ({
        cod: s.cod, label: s.label, ajuda: s.ajuda,
        linhas: EVENTOS_DO_PERIODO
          .filter((e) => e.secao === s.cod && dentro(e.ha) && daCrianca(e.quem)
            && !(escolhida && s.cod === 'observacao'))
          .map((e) => ({
            quando: emDias(-e.ha).slice(0, 10), quem: e.quem,
            titulo: e.titulo, texto: e.texto, autor: e.autor,
          })),
        truncada: false,
      })),
      ressalvas,
      escolha: partes || escolhida
        ? { partes, crianca: escolhida ? { id: escolhida.id, nome: escolhida.nome } : null } : undefined,
    };
  }
  /*
   * A FOLHA DO PERÍODO (fase 121) — por um AJUDANTE, e não por duas recursões.
   *
   * A primeira versão fazia `/export` chamar `responder('/…/preview')`, que
   * chamava `responder('/…/period')`. Compilava, e o `npm run prototipo`
   * passou a morrer com "Killed" depois de subir a 5,7 GB: dois níveis de
   * recursão dentro desta função de nove mil linhas estouram o transformador.
   *
   * O ajudante local é o padrão que `folhaDoPlantao`, `folhaDaGradeMock` e
   * `folhaDosCombinadosMock` já usam aqui — um nível de chamada, como as
   * outras. O sintoma era de memória; a causa era desenho.
   */
  const folhaDoPeriodoMock = () => {
    const d: any = responder(
      `/reports/period?houseId=${b.houseId ?? ''}&de=${b.de ?? ''}&ate=${b.ate ?? ''}`,
      ['reports', 'period'],
      new URLSearchParams({ houseId: String(b.houseId ?? ''),
                            de: String(b.de ?? ''), ate: String(b.ate ?? ''),
                            ...(Array.isArray(b.partes) ? { partes: b.partes.join(',') } : {}),
                            ...(b.personId ? { personId: String(b.personId) } : {}) }),
      {}, 'GET');
    return d instanceof Recusa ? d : folhaDoPeriodo(d, autorDaFolha());
  };
  if (rota === '/reports/period/preview' && metodo === 'POST') {
    /* A MESMA folha do servidor, montada pela MESMA função compartilhada. */
    return folhaDoPeriodoMock();
  }
  if (rota === '/reports/period/export' && metodo === 'POST') {
    const f = folhaDoPeriodoMock();
    if (f instanceof Recusa) return f;
    /* A planilha dos mesmos números (fase 236), com a mesma finalidade exigida. */
    if (b.formato === 'csv') {
      if (String(b.finalidade ?? '').trim().length < 10) {
        return new Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
      }
      const texto = planilhaDaFolha(f);
      const bytes = new TextEncoder().encode(texto);
      let bin = ''; bytes.forEach((x) => { bin += String.fromCharCode(x); });
      return { nomeArquivo: nomeDaPlanilha(f.titulo), conteudoBase64: btoa(bin), tipo: 'text/csv',
        aviso: 'Planilha gerada, para abrir no Excel. Exportação registrada com o seu nome, a finalidade e o horário.' };
    }
    return exportarFolha(f);
  }

  return undefined;
}

function responderImpacto(
  rota: string, seg: string[], q: URLSearchParams, b: any, metodo: string,
  ctx: {
    eu: any;
    chamar: (rota: string, seg: string[], q: URLSearchParams, b: any, metodo: string) => unknown;
    exportarFolha: (folha: any) => unknown;
  },
): unknown {
  const { eu, chamar: responder, exportarFolha } = ctx;
  {
  if (rota === '/impacto/kinds') {
    return {
      tipos: TIPOS_DE_MARCO,
      nota: 'O marco é da criança; a casa é onde ela estava. Esta tela não compara casas '
        + 'e não ordena por resultado.',
    };
    }

    if (rota === '/impacto/panorama' || rota.startsWith('/impacto/panorama?')) {
    /*
     * COM `houseId`, é a casa da própria pessoa — e aí a coordenação entra. A
     * visão das OITO continua sendo só do Gestor Geral.
     */
    const soUma = q.get('houseId');
    if (!soUma && !['gestor_geral', 'admin_tecnico'].includes(eu.role)) {
      return new Recusa(403,
        'O panorama das oito casas é do Gestor Geral. A coordenação tem o painel da casa dela.');
    }
    /* ORDEM DO CADASTRO. A casa com mais conquistas não é a primeira, e isso
     * é o que a demonstração precisa mostrar. */
    const casas = [...CASAS].sort((a, b) => a.code.localeCompare(b.code)).map((c) => ({
      id: c.id, codigo: c.code, nome: c.name,
      acolhidos: c.id === CASA.id ? todosKids().length : (ACOLHIDOS_POR_CASA[c.id] ?? 0),
      capacidade: c.id === CASA.id ? LIMITE.valor : 20,
      entradas: c.id === CASA.id
        ? todosKids().filter((k) => (k.episodios ?? []).some((e) => e.started_at >= `${HOJE.slice(0, 4)}-01-01`)).length + NOVOS.length
        : 2,
      saidas: c.id === CASA.id ? ACERVO.filter((x) => x.saiuEm >= `${HOJE.slice(0, 4)}-01-01`).length : 1,
      ocorrencias: c.id === CASA.id ? OCORRENCIAS.length : 1,
      marcos: c.id === CASA.id ? MARCOS.length : (MARCOS_DE_OUTRAS[c.id] ?? 0),
    }));
    const soUmaLista = soUma ? casas.filter((c) => c.id === soUma) : casas;
    if (soUma && !soUmaLista.length) {
      /* Casa fora do alcance é RECUSA, e não painel zerado: zero se leria
       * como "esta casa não fez nada". */
      return new Recusa(404, 'Unidade não encontrada, ou fora do seu alcance.');
    }
    const soma = (campo: string) =>
      soUmaLista.reduce((t, x: any) => t + Number(x[campo] ?? 0), 0);
    return {
      periodo: { de: `${HOJE.slice(0, 4)}-01-01`, ate: HOJE },
      casas: soUmaLista,
      total: {
        casas: soUmaLista.length, acolhidos: soma('acolhidos'), capacidade: soma('capacidade'),
        entradas: soma('entradas'), saidas: soma('saidas'),
        ocorrencias: soma('ocorrencias'), marcos: soma('marcos'),
      },
      marcosPorTipo: TIPOS_DE_MARCO
        .map((t) => ({ ...t, n: MARCOS.filter((m) => m.tipo === t.cod).length }))
        .filter((t) => t.n > 0),
      aviso: 'As casas aparecem na ordem do cadastro, e não por resultado. Este painel '
        + 'não compara casas: o número de cada uma se lê ao lado do número de acolhidos '
        + 'dela, e por quem conhece a casa.',
    };
    }

    if (rota === '/impacto/marcos' || rota.startsWith('/impacto/marcos?')) {
    if (metodo === 'POST') {
      if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
        return new Recusa(403,
          'Registrar um marco é da equipe técnica, da coordenação e do Gestor Geral.');
      }
      if (String(b.descricao ?? '').trim().length < 10) {
        return new Recusa(400,
          'Escreva o que aconteceu. O tipo já diz a categoria. Esta linha é a história.');
      }
      const t = TIPOS_DE_MARCO.find((x) => x.cod === b.tipo);
      if (!t) return new Recusa(400, 'Escolha o tipo do marco.');
      MARCOS.unshift({
        id: `mk-${MARCOS.length + 1}`, acolhidoId: String(b.personId),
        acolhido: kid(String(b.personId))?.nome ?? '—', casa: CASA.code, casaId: CASA.id,
        tipo: b.tipo, quando: b.quando ?? HOJE, descricao: String(b.descricao).trim(),
        instituicao: b.instituicao || null, temComprovante: !!b.conteudo, por: eu.fullName,
      });
      return { id: MARCOS[0].id, ok: true };
    }
    const tipo = q.get('tipo');
    const pid = q.get('personId');
    return MARCOS
      .filter((m) => (!tipo || m.tipo === tipo) && (!pid || m.acolhidoId === pid))
      /* Por DATA, e nunca por criança com mais conquistas. */
      .sort((a, b2) => String(b2.quando).localeCompare(String(a.quando)))
      .map((m) => ({
        ...m,
        tipoRotulo: TIPOS_DE_MARCO.find((t) => t.cod === m.tipo)?.label ?? m.tipo,
        icone: TIPOS_DE_MARCO.find((t) => t.cod === m.tipo)?.icone ?? 'conquista',
      }));
    }

    /* `seg.length === 3`: sem isto, esta rota captura também
     * `/impacto/trajetoria/:id/folha` e devolve a trajetória crua no lugar da
     * folha — a tela recebe um objeto sem seções e não desenha nada, sem erro
     * nenhum na tela. */
    if (seg[0] === 'impacto' && seg[1] === 'marcos' && seg[3] === 'comprovante') {
      const m = MARCOS.find((x) => x.id === seg[2]);
      if (!m?.temComprovante) return new Recusa(404, 'Este marco não tem comprovante.');
      /* Um PDF mínimo de mentira: o que a demonstração precisa provar é que o
       * arquivo SAI, e não o conteúdo dele. */
      return { nome: 'comprovante.pdf', tipo: 'application/pdf',
               conteudo: btoa('%PDF-1.7 comprovante fictício') };
    }

    if (seg[0] === 'impacto' && seg[1] === 'trajetoria' && seg.length === 3
        && metodo === 'GET') {
    const k = kid(seg[2]);
    if (!k) return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    return {
      acolhido: k.nome,
      acolhidoDesde: emHoras(9, 0),
      casasPorOndePassou: [{ casa: CASA.code, de: emHoras(9, 0), ate: null }],
      marcos: MARCOS.filter((m) => m.acolhidoId === k.id).map((m) => ({
        ...m,
        tipoRotulo: TIPOS_DE_MARCO.find((t) => t.cod === m.tipo)?.label ?? m.tipo,
        icone: TIPOS_DE_MARCO.find((t) => t.cod === m.tipo)?.icone ?? 'conquista',
      })),
      aviso: 'Esta é a linha do que foi conquistado. Saúde, ocorrências e conteúdo '
        + 'judicial não entram aqui — eles ficam nas telas do caso, com quem cuida dele.',
    };
    }

    if (rota === '/impacto/folha' || rota.startsWith('/impacto/folha?')) {
    /* A MESMA folha do servidor, montada pela MESMA função compartilhada. */
    const pan: any = responder('/impacto/panorama', ['impacto', 'panorama'], q, {}, 'GET');
    if (pan instanceof Recusa) return pan;
    const lista: any = responder('/impacto/marcos', ['impacto', 'marcos'], q, {}, 'GET');
    return folhaDoImpacto(
      pan.periodo, pan.total, pan.casas,
      pan.marcosPorTipo.map((t: any) => ({ label: t.label, n: t.n })),
      (lista as any[]).map((m) => ({
        acolhido: m.acolhido, casa: m.casa, tipoRotulo: m.tipoRotulo,
        quando: m.quando, descricao: m.descricao, instituicao: m.instituicao,
      })),
      { nome: eu.fullName, cargo: cargoNoDocumento(eu.role) },
      /* Uma casa só: o título diz qual, e o quadro "casa a casa" não entra. */
      q.get('houseId') ? `${pan.casas[0].codigo} — ${pan.casas[0].nome}` : undefined,
    );
    }

    if (seg[0] === 'impacto' && seg[1] === 'trajetoria' && seg[3] === 'folha') {
    const t: any = responder(`/impacto/trajetoria/${seg[2]}`,
      ['impacto', 'trajetoria', seg[2]], q, {}, 'GET');
    if (t instanceof Recusa) return t;
    return folhaDaTrajetoria(t.acolhido, t.acolhidoDesde, t.casasPorOndePassou,
      t.marcos.map((m: any) => ({
        tipoRotulo: m.tipoRotulo, quando: m.quando,
        descricao: m.descricao, instituicao: m.instituicao,
      })),
      { nome: eu.fullName, cargo: cargoNoDocumento(eu.role) });
  }

  if (seg[0] === 'impacto' && seg[1] === 'trajetoria' && seg[3] === 'export'
      && metodo === 'POST') {
    const f: any = responder(`/impacto/trajetoria/${seg[2]}/folha`,
      ['impacto', 'trajetoria', seg[2], 'folha'], q, {}, 'GET');
    if (f instanceof Recusa) return f;
    return exportarFolha(f);
  }

  if (rota === '/impacto/export' && metodo === 'POST') {
    const f: any = responder('/impacto/folha', ['impacto', 'folha'], q, {}, 'GET');
    if (f instanceof Recusa) return f;
    return exportarFolha(f);
    }
  }
  return undefined;
}

/** As rotas de escrita que o Gestor Geral só lê (fase 246), espelho do `@OGestorSoLe()`. */
const GESTOR_SO_LE: RegExp[] = [
  /^\/shifts$/, /^\/shifts\/ata\/[^/]+(\/(close|reopen|amend|episodes|notes))?$/,
  /^\/shifts\/episodes\/[^/]+\/ack$/, /^\/shifts\/[^/]+\/(handover|handover\/note|receipt)$/,
  /^\/activities\/(generate-day|urgent|complete-collective|mark-unconfirmed)$/,
  /^\/activities\/[^/]+\/(acknowledge|record|delegate|substitution)$/,
  /^\/activities\/substitutions\/[^/]+\/(assign|decline)$/,
  /^\/nursing\/hospitalizations$/, /^\/nursing\/hospitalizations\/[^/]+\/(close|notes|medications|companion)$/,
  /^\/alignments\/(meetings|agenda|agreements)$/, /^\/alignments\/agenda\/[^/]+\/answer$/,
  /^\/alignments\/agreements\/[^/]+\/status$/,
  /^\/people\/kitchen-requests$/, /^\/people\/kitchen-requests\/[^/]+\/(edit|cancel)$/,
  /^\/people\/birthdays\/[^/]+\/ack$/,
  /^\/routine\/da-casa-de-antes\/[^/]+\/dispensar$/,
  /^\/routine\/versions$/, /^\/routine\/versions\/[^/]+\/items$/,
  /^\/escala$/, /^\/escala\/rascunho$/, /^\/escala\/rascunho\/itens\/[^/]+\/retirar$/,
  /^\/escala\/rascunho\/[^/]+\/(itens|publicar|descartar)$/, /^\/escala\/[^/]+\/(substituir|revogar)$/,
  /^\/houses\/[^/]+\/turnos$/, /^\/houses\/[^/]+\/folha-da-noite$/,
];

function responder(rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  /* O GESTOR GERAL LÊ A CASA E NÃO REGISTRA NELA (fase 246, decisão de 25/10), as
     mesmas rotas que levam `@OGestorSoLe()` no servidor. Exportar continua livre. */
  if (eu?.role === 'gestor_geral' && metodo !== 'GET' && (GESTOR_SO_LE.some((re) => re.test(rota))
      || (rota === '/alignments/statute' && !b?.daInstituicao))) {
    return new Recusa(403, 'O Gestor Geral acompanha esta parte e não registra nela. Quem registra é a equipe da casa.');
  }
  /* a entrada, a conta, o protótipo, a casa e a folha da noite: rotas-da-casa/entrada-e-casa.ts */
  { const r = rotasEntradaECasa(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* os relatos independentes, os avisos, a Acolhe+AI e o aviso no celular: rotas-da-casa/relatos-avisos-e-acolhe.ts */
  { const r = rotasRelatosAvisosEAcolhe(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* a equipe, a escala de quem trabalha, a implantação e a sincronização: rotas-da-casa/equipe.ts */
  { const r = rotasEquipe(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* o dia da casa e as atividades: rotas-da-casa/o-dia.ts */
  { const r = rotasODia(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* a chamada, a frequência escolar, os vínculos educacionais e o adendo da chamada: rotas-da-casa/chamada-e-escola.ts */
  { const r = rotasChamadaEEscola(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* o plantão e a passagem, a rotina, o dossiê, as vivências e as fotos: rotas-da-casa/plantao-rotina-e-dossie.ts */
  { const r = rotasPlantaoRotinaEDossie(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* a ATA do turno, a escala e os episódios: rotas-da-casa/ata-e-escala.ts */
  { const r = rotasAtaEEscala(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* os acolhidos: rotas-da-casa/acolhidos.ts */
  { const r = rotasAcolhidos(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* as notas, os papéis e o financeiro da casa: rotas-da-casa/notas-e-financeiro.ts */
  { const r = rotasNotasEFinanceiro(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* o cadastro e a correção do cadastro: rotas-da-casa/cadastro.ts */
  { const r = rotasCadastro(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* os atendimentos da equipe técnica: rotas-da-casa/atendimentos.ts */
  { const r = rotasAtendimentos(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* o que o perfil da criança lê e registra: a saúde, a família, as visitas e a portaria: rotas-da-casa/o-perfil.ts */
  { const r = rotasOPerfil(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* os medicamentos e a agenda: rotas-da-casa/remedios-e-agenda.ts */
  { const r = rotasRemediosEAgenda(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* a saúde, com as rotas do servidor: rotas-da-casa/saude.ts */
  { const r = rotasSaude(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* as ocorrências: rotas-da-casa/ocorrencias.ts */
  { const r = rotasOcorrencias(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* o livro da ATA, com as rotas do servidor: rotas-da-casa/livro-da-ata.ts */
  { const r = rotasLivroDaAta(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* o cofre de acessos e os encontros: rotas-da-casa/cofre-e-encontros.ts */
  { const r = rotasCofreEEncontros(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* os benefícios e os dados bancários: rotas-da-casa/beneficios.ts */
  { const r = rotasBeneficios(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* as transferências: rotas-da-casa/transferencias.ts */
  { const r = rotasTransferencias(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }
  /* os acompanhamentos, os relatórios e o arquivo documental: rotas-da-casa/acompanhamentos-e-relatorios.ts */
  { const r = rotasAcompanhamentosERelatorios(aCasa, rota, seg, q, b, metodo); if (r !== SEGUE) return r; }

  return new Recusa(404, 'Esta parte do sistema ainda não está no protótipo.');
}

/**
 * As três folhas da cozinha, no servidor de mentira.
 *
 * Mesma estrutura do servidor — regra 14: quando o mock responde melhor que o
 * servidor, a demonstração ensaia um sistema que não existe.
 */
function folhaDaCozinha(qual: string, eu: { fullName: string; role: string }) {
  const autor = { nome: eu.fullName, cargo: cargoNoDocumento(eu.role) };
  const casa = `${CASA.code} · ${CASA.name}`;
  const diaBR = (iso: string) => new Date(isoNaInstituicao(iso))
    .toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const hoje = diaBR(new Date().toISOString().slice(0, 10));

  if (qual === 'restricoes') {
    const linhas = todosKids().flatMap((k) => [
      ...(k.restricao ? [k.restricao] : []), ...(k.restricoesExtras ?? []),
    ].map((r: any) => [k.nome, r.restriction, r.substitution ?? '—', r.guidance ?? '—']));
    return {
      titulo: 'Restrições alimentares', subtitulo: casa,
      identificacao: [
        { rotulo: 'Emitida em', valor: hoje },
        { rotulo: 'Acolhidos com restrição', valor: String(linhas.length) },
      ],
      secoes: [{
        titulo: 'Restrições por acolhido',
        tabela: { cabecalho: ['Acolhido', 'Não servir', 'Substituir por', 'Orientação'], linhas },
        procedencia: 'Restrições registradas pela equipe técnica e pela Enfermagem no prontuário '
          + 'de cada acolhido.',
      }],
      geradoPor: autor.nome, cargo: autor.cargo, assinatura: true,
      ressalva: 'O motivo clínico das restrições não é informado nesta relação. Esta folha '
        + 'substitui a anterior; em caso de dúvida, confirme com a Enfermagem antes de servir.',
    };
  }

  const lanche = qual === 'lanches';
  const doTipo = PEDIDOS_COZINHA.filter(
    (p) => p.tipo === (lanche ? 'lanche' : 'cesta_basica'));
  const abertos = doTipo.filter((p) => p.status === 'aberto');
  const cancelados = doTipo.filter((p) => p.status === 'cancelado');

  return {
    titulo: lanche ? 'Solicitação de lanche' : 'Solicitação de cesta básica',
    subtitulo: casa,
    identificacao: [
      { rotulo: 'Pedidos em aberto', valor: String(abertos.length) },
      ...(lanche ? [{
        rotulo: 'Porções no total',
        valor: String(abertos.reduce((n, p) => n + p.quantidade, 0)),
      }] : []),
    ],
    secoes: [
      {
        titulo: lanche ? 'Lanches solicitados' : 'Cestas para acompanhamento familiar',
        tabela: {
          cabecalho: ['Dia', lanche ? 'Para quem' : 'Acolhido', 'Qtd.', 'Para quê',
                      'Entregar a', 'Pediu'],
          linhas: abertos.map((p) => [
            diaBR(p.em), p.paraQuem, String(p.quantidade),
            p.finalidade, p.entregarA ?? '—', p.pedidoPor,
          ]),
        },
        procedencia: 'Pedidos registrados pela equipe da casa no período.',
      },
      /* O cancelado NÃO some: a cozinha pode já ter comprado. */
      ...(lanche && cancelados.length ? [{
        titulo: 'Cancelados no período',
        tabela: {
          cabecalho: ['Dia', 'Para quem', 'Qtd.', 'Motivo do cancelamento'],
          linhas: cancelados.map((p) => [
            diaBR(p.em), p.paraQuem, String(p.quantidade), p.motivoCancelamento ?? '—',
          ]),
        },
        procedencia: 'Pedidos cancelados, com o motivo informado por quem cancelou.',
      }] : []),
    ],
    geradoPor: autor.nome, cargo: autor.cargo, assinatura: true,
    ...(abertos.length === 0 && lanche
      ? { ressalva: 'Não há lanches solicitados para o período.' }
      : {}),
  };
}

/* No protótipo o .docx é montado no navegador — o sistema real gera no kernel,
   e é ele que registra a saída. */
function docxDaCozinha(qual: string, eu: { fullName: string; role: string }) {
  const f = folhaDaCozinha(qual, eu);
  return {
    nomeArquivo: nomeDaFolha(f.titulo),
    conteudoBase64: gerarDocx(f as any, timbreEmBytes()),
    aviso: 'Folha exportada em Word. A saída fica registrada com o seu nome, a '
      + 'finalidade e o horário.',
  };
}

/** Porções e pedidos são números diferentes — ver a nota na migração 1030. */
function resumoDaCozinha() {
  const abertos = PEDIDOS_COZINHA.filter((p) => p.status === 'aberto');
  const lanches = abertos.filter((p) => p.tipo === 'lanche');
  const cestas = abertos.filter((p) => p.tipo === 'cesta_basica');
  const distintos = (xs: typeof PEDIDOS_COZINHA) =>
    new Set(xs.map((p) => p.personId).filter(Boolean)).size;
  return {
    lanchesPorcoes: lanches.reduce((n, p) => n + p.quantidade, 0),
    lanchesPedidos: lanches.length,
    lanchesCriancas: distintos(lanches),
    cestas: cestas.reduce((n, p) => n + p.quantidade, 0),
    cestasCriancas: distintos(cestas),
    cancelados: PEDIDOS_COZINHA.filter((p) => p.status === 'cancelado').length,
    quemPediu: new Set(PEDIDOS_COZINHA.map((p) => p.pedidoPor)).size,
  };
}

  /**
   * OS NÚMEROS DO MÊS DESTA CASA, para o painel do Gestor Geral (fase 226).
   * Os últimos trinta dias, contados dos registros que a casa tem. O que o
   * protótipo não guarda dia a dia (as ATAs fechadas e os remédios que saíram)
   * fica com o número escrito à mão.
   */
  function numerosDoMes() {
    const desde = emDias(-29, 0, 0);
    const desdeDia = desde.slice(0, 10);
    const ultimo = (k: Kid) => (CONCEITOS_EDU[k.id] ?? []).filter((c) => !c.substituido)
      .sort((x, y) => y.bimestre - x.bimestre)[0];
    const kids = todosKids();
    const pedidos = PEDIDOS_COZINHA.filter((p) => p.status !== 'cancelado' && p.em >= desdeDia);
    const compras = COMPRAS_MED.filter((c) => !c.retirada && c.em >= desdeDia);
    /* Os quatro que eram escritos à mão até a revisão de 11/11, contados como o servidor
       (`1450_o_painel_conta_o_conceito`): o marco de passar de ano, o que saiu do armário,
       e as ATAs fechadas, com e sem pendência, do livro e das abertas no protótipo. */
    const doLivro = ARQUIVO_ATAS.filter((d) => d.data >= desdeDia)
      .flatMap((d) => [d.diurno, d.noturno]).filter(Boolean);
    const noLivro = new Set(doLivro.map((c: any) => c.plantaoId));
    const fechadasAgora = ATAS.filter((a) => a.status === 'fechada' && (a.fechadaEm ?? '') >= desde
      && !noLivro.has(a.plantaoId));
    const atasFechadas = doLivro.filter((c: any) => c.status === 'fechada').length
      + fechadasAgora.filter((a) => !a.pendencias).length;
    const atasComPendencia = doLivro.filter((c: any) => c.status === 'fechada_com_pendencia').length
      + fechadasAgora.filter((a) => !!a.pendencias).length;
    const medicamentosSaidos = Object.values(MOVIMENTOS).flat()
      .filter((m) => ['consumo', 'descarte', 'saida_com_acolhido'].includes(m.tipo) && m.quando >= desde)
      .reduce((t, m) => t + Math.abs(m.quantidade), 0);
    return {
      passouDeAno: MARCOS.filter((m) => m.tipo === 'aprovacao_escolar' && m.quando >= desdeDia).length,
      medicamentosSaidos, atasFechadas, atasComPendencia,
      acolhidos: kids.length, capacidade: LIMITE.valor,
      entradas: kids.filter((k) => (k.episodios ?? []).some((e) => !e.ended_at && e.started_at >= desdeDia)).length,
      saidas: ACERVO.filter((x) => x.saiuEm >= desde).length,
      marcos: MARCOS.filter((m) => m.quando >= desdeDia).length,
      apoioEducacional: kids.filter((k) => ultimo(k)?.conceito === 'acompanha_com_apoio').length,
      evolucoesEducacionais: Object.values(EVOLUCOES_EDU).flat().filter((e) => e.em >= desdeDia).length,
      conceitoAcompanha: kids.filter((k) => /^acompanha/.test(ultimo(k)?.conceito ?? '')).length,
      conceitoNaoAcompanha: kids.filter((k) => ultimo(k)?.conceito === 'nao_acompanha').length,
      internacoes: INTERNACOES.filter((i) => i.desde >= desde).length,
      notasCentavos: compras.reduce((t, c) => t + (c.totalCentavos ?? 0), 0),
      notasSemValor: compras.filter((c) => c.totalCentavos == null).length,
      lanches: pedidos.filter((p) => p.tipo === 'lanche').reduce((t, p) => t + p.quantidade, 0),
      cestas: pedidos.filter((p) => p.tipo === 'cesta_basica').reduce((t, p) => t + p.quantidade, 0),
      reunioes: REUNIOES.filter((x) => x.data >= desdeDia).length,
      acompanhamentosAprovados: ACOMPANHAMENTOS.filter((f) => f.situacao === 'aprovado'
        && f.historico.some((h) => h.acao === 'aprovado' && h.em >= desde)).length,
      acompanhamentosAbertos: ACOMPANHAMENTOS.filter((f) => f.situacao !== 'aprovado').length,
      relatorios: RELATORIOS.length,
      ocorrencias: OCORRENCIAS.filter((o) => o.abertaEm >= desde).length,
      ocorrenciasRestritas: OCORRENCIAS.filter((o) => o.abertaEm >= desde
        && CATEGORIAS_OCORRENCIA.some((c: any) => (c.cod ?? c.code) === o.categoria && c.restrita)).length,
      pessoasNaEscala: new Set(ESCALA.filter((e) => e.data >= desdeDia && !e.revogadaEm).map((e) => e.userId)).size,
    };
  }

  /*
   * SEIS MESES DE CASA (fase 226, pedido de 19/10: "seis meses de históricos
   * fictícios em tudo, para o Marcelo e a equipe verem como podem trabalhar e
   * como ficam os registros"). Escritos uma vez, quando a cópia da casa nasce,
   * por sorteio com a semente da casa: cada casa tem a sua história, e a mesma
   * casa conta sempre a mesma. O que estava semeado à mão continua (os ensaios o
   * conhecem); o que vem aqui é o que uma casa acumula em seis meses de uso.
   *
   * As frases são da equipe de acolhimento: o fato, quem, quando, o que se
   * combinou. Nenhuma compara crianças, dá nota a comportamento ou decide por
   * alguém. Tudo é inventado.
   */
  function escreverSeisMeses() {
    /* Os atendimentos semeados da Alice (com o desenho) só nascem com a lista
       vazia: primeiro eles, depois a história. */
    semearAtendimentos();
    const r = sorteioDoDia('seis-meses');
    const ela = (k: Kid) => (MENINAS.has(k.nome) ? 'ela' : 'ele');
    const dela = (k: Kid) => (MENINAS.has(k.nome) ? 'dela' : 'dele');
    const a = (k: Kid) => (MENINAS.has(k.nome) ? 'a' : 'o');
    const tecnica = 'Tatiane Moraes';
    const social = 'Sara Barcelos';
    const psicoped = 'Paula Antunes';
    const coordenacao = 'Carla Menezes';
    const educadores = ['Mário Silva', 'Joana Lima', 'Tainá Souza',
      ...cfg.equipeQueCompleta.filter((p) => p.cargo === 'educador').map((p) => p.nome)];
    const dia = (d: number) => emDias(d).slice(0, 10);
    const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto',
      'setembro', 'outubro', 'novembro', 'dezembro'];

    /* Nas outras casas, de zero a quatro crianças saíram nestes meses: as que a
       casa-modelo só cita na própria ficha. Cada casa fica com entre 16 e 20. */
    if (cfg.casa.id !== CASA_MODELO) {
      const podemSair = ['p16', 'p17', 'p19', 'p20'].sort(() => (r.chance(0.5) ? 1 : -1));
      const MOTIVOS = ['Reintegração familiar, com acompanhamento da rede de origem.', 'Adoção concluída pela Vara.',
        'Completou 18 anos e foi para a república, com acompanhamento.', 'Guarda para a avó materna, pela Vara.'];
      for (const id of podemSair.slice(0, r.entre(0, 4))) {
        const i = KIDS.findIndex((k) => k.id === id);
        if (i < 0) continue;
        const [k] = KIDS.splice(i, 1);
        ACERVO.push({ kid: k, saiuEm: emDias(-r.entre(10, 170), 15, 0), motivo: r.um(MOTIVOS), episodios: 1 });
      }
    }
    const criancas = KIDS.filter((k) => !ACERVO.some((x) => x.kid.id === k.id));
    /* Quando cada criança chegou: a maioria antes destes seis meses, algumas
       dentro deles. A Alice e o Igor continuam com o que já tinham. */
    for (const k of criancas) {
      if ((k.episodios ?? []).length || k.id === 'p01') continue;
      const d = r.chance(0.25) ? r.entre(20, 170) : r.entre(200, 900);
      k.episodios = [{ number: 1, started_at: dia(-d), ended_at: null, end_reason: null, status: 'ativo' }];
    }

    /* Os atendimentos da equipe técnica: a cada duas ou três semanas, em
       rodízio entre a psicologia, o serviço social e a psicopedagogia. */
    const RELATOS: Record<string, ((k: Kid) => string)[]> = {
      psicologia: [
        (k) => `Atendimento com jogo de cartas de emoções. ${k.nome} escolheu as cartas da saudade e da alegria e falou da última visita da família. Combinado retomar na próxima semana.`,
        (k) => `${k.nome} pediu para desenhar a casa onde morava antes. Desenhou o quintal e o cachorro. A conversa ficou no que ${ela(k)} lembra com carinho.`,
        (k) => `Conversa sobre a rotina da noite. ${k.nome} contou que demora a dormir quando o quarto fica em silêncio; combinado com a equipe da noite deixar a música baixa por meia hora.`,
        (k) => `Atendimento com massinha. ${k.nome} montou a família e os colegas da casa e deu nome a cada um. Sem intercorrência.`,
        (k) => `Retomada do combinado da semana. ${k.nome} disse que conseguiu pedir ajuda à educadora quando ficou nervos${a(k)} na escola. Reforçado o caminho.`,
      ],
      servico_social: [
        (k) => `Contato com a família de ${k.nome} para combinar as visitas do mês. A família confirmou os horários e pediu notícias da escola.`,
        (k) => `Atualização da documentação de ${k.nome}: pedida a segunda via da certidão no cartório. Previsão de retirada em quinze dias.`,
        (k) => `Visita domiciliar à família de ${k.nome}, com a equipe técnica. Casa organizada, família recebeu bem. Relatório segue para o PIA.`,
        (k) => `Encaminhamento de ${k.nome} ao CRAS do território da família para atualização do CadÚnico.`,
        (k) => `Conversa com ${k.nome} sobre a audiência marcada. ${ela(k)[0].toUpperCase() + ela(k).slice(1)} fez perguntas sobre quem vai estar lá; respondidas com calma.`,
      ],
      psicopedagogia: [
        (k) => `Leitura compartilhada de um livro curto. ${k.nome} leu duas páginas em voz alta e pediu para levar o livro para o quarto.`,
        (k) => `Jogo de tabuleiro com contas de somar. ${k.nome} contou as casas sozinh${a(k)} e conferiu as do colega.`,
        (k) => `Revisão do caderno da escola com ${k.nome}. Tarefas em dia; combinado com a escola o reforço de matemática às quintas.`,
        (k) => `Atividade de escrita de bilhete para a família. ${k.nome} escreveu três linhas e pediu para entregar na próxima visita.`,
      ],
    };
    const POR_AREA: Record<string, string> = { psicologia: tecnica, servico_social: social, psicopedagogia: psicoped };
    const areas = Object.keys(RELATOS);
    for (const k of criancas) {
      let d = -183 + r.entre(0, 12);
      let i = r.entre(0, 2);
      while (d < -7) {
        const area = areas[i % areas.length];
        if (!(k.id === 'p01' && d > -70)) {
          ATENDIMENTOS_TECNICOS.push({
            id: `atend-h-${k.id}-${-d}`, personId: k.id, area, areaOutra: null, dia: dia(d),
            /* A hora pelo próprio dia, sem sortear: o sorteio desta casa segue igual (fase 275). */
            hora: `${String(9 + (-d % 7)).padStart(2, '0')}:${['00', '15', '30', '45'][-d % 4]}`,
            relato: r.um(RELATOS[area])(k), registradoEm: emDias(d, 16, r.entre(0, 50)), por: POR_AREA[area], anexos: [],
          });
        }
        d += r.entre(12, 22); i++;
      }
    }

    /* A saúde: a consulta de rotina, o dentista, a vacina, a urgência que
       acontece. */
    const SAUDE: [string, string, string, string, string][] = [
      ['consulta', 'UBS do bairro', 'Pediatria', 'Consulta de rotina do acolhimento.', 'Sem alteração; próxima consulta em seis meses.'],
      ['consulta', 'CEO da região', 'Odontologia', 'Avaliação odontológica.', 'Limpeza feita; orientada a escovação depois do jantar.'],
      ['consulta', 'Ambulatório de especialidades', 'Oftalmologia', 'Queixa de dor de cabeça ao ler.', 'Receitados óculos; a casa providencia na ótica conveniada.'],
      ['exame', 'Laboratório de análises', 'Exames', 'Hemograma de rotina.', 'Resultado entregue à Enfermagem, dentro do esperado.'],
      ['consulta', 'UBS do bairro', 'Vacinação', 'Atualização da caderneta.', 'Vacinas do calendário aplicadas; caderneta conferida.'],
      ['urgencia', 'Pronto-atendimento da região', 'Clínica', 'Febre durante a noite.', 'Medicada no local; orientada hidratação; voltou para casa.'],
    ];
    for (const k of criancas) {
      const n = r.entre(1, 3);
      for (let j = 0; j < n; j++) {
        const [tipo, local, esp, motivo, desfecho] = r.um(SAUDE);
        const d = -r.entre(10, 180);
        ATENDIMENTOS.push({ id: `at-h-${k.id}-${j}`, personId: k.id, tipo, quando: emDias(d, r.entre(8, 16), 0),
          local, especialidade: esp, profissional: tipo === 'urgencia' ? 'Equipe do plantão' : 'Profissional da unidade',
          motivo, desfecho, status: 'concluido', retornoEm: null });
      }
    }

    /* As ocorrências de seis meses, todas já fechadas, com a síntese de quem fechou. */
    const OCORR: [string, (k: Kid) => string, string][] = [
      ['conflito_agressao', (k) => `Discussão entre ${k.nome} e um colega na hora do videogame, com empurrão. Separados pela educadora; ninguém se machucou.`, 'Conversa com os dois no mesmo dia; combinado o revezamento com horário na porta da sala.'],
      ['saida_nao_autorizada', (k) => `${k.nome} não voltou da escola no horário combinado. Retornou uma hora e meia depois, com um colega.`, 'Líder do plantão avisado; família avisada; conversa sobre o combinado de horário.'],
      ['emergencia_saude', (k) => `${k.nome} caiu da bicicleta no pátio e ralou o joelho.`, 'Curativo feito pela educadora; Enfermagem avisada; sem necessidade de atendimento externo.'],
      ['desorganizacao_relevante', (k) => `${k.nome} ficou muito agitad${a(k)} depois de um telefonema e chorou por um tempo longo.`, 'Educadora ficou junto até acalmar; equipe técnica avisada para o atendimento da semana.'],
      ['dano_recusa_critica', (k) => `${k.nome} quebrou a porta do armário do quarto ao fechar com força.`, 'Conserto pedido à manutenção; conversa sobre o que aconteceu antes.'],
    ];
    for (let j = 0, total = r.entre(6, 16); j < total; j++) {
      const k = r.um(criancas);
      const [categoria, fato, medidas] = r.um(OCORR);
      const d = -r.entre(8, 180);
      const quem = r.um(educadores);
      OCORRENCIAS.push({ id: `o-h-${j}`, categoria, personId: k.id, fato: fato(k), medidas,
        falaEspontanea: null, abertaPor: quem, abertaEm: emDias(d, r.entre(9, 21), r.entre(0, 59)),
        status: 'fechada', avisados: ['Líder Diurno', 'equipe técnica', 'coordenação'],
        sinteses: [{ id: `o-h-${j}-s`, autor: tecnica,
          texto: 'Revisto com a equipe na reunião da semana. O combinado ficou registrado no acompanhamento.',
          quando: emDias(d + r.entre(1, 5), 15, 0) }] });
    }

    /* As conquistas desses meses. */
    const CONQ: [string, (k: Kid) => string, string][] = [
      ['esporte_ou_arte', (k) => `${k.nome} se apresentou no recital de dança da escola.`, 'Escola Municipal do Bairro'],
      ['documento_conquistado', (k) => `${k.nome} tirou a primeira carteira de identidade.`, 'Posto de identificação'],
      ['certificado', (k) => `${k.nome} recebeu o certificado do curso de informática básica.`, 'Telecentro do bairro'],
      ['esporte_ou_arte', (k) => `${k.nome} entrou para a escolinha de futebol do bairro.`, 'Escolinha do bairro'],
      ['outro', (k) => `${k.nome} aprendeu a andar de bicicleta sem rodinha.`, 'Casa'],
    ];
    for (let j = 0, total = r.entre(3, 11); j < total; j++) {
      const k = r.um(criancas);
      const [tipo, descricao, instituicao] = r.um(CONQ);
      MARCOS.push({ id: `mk-h-${j}`, acolhidoId: k.id, acolhido: k.nome, casa: CASA.code, casaId: CASA.id,
        tipo, quando: dia(-r.entre(5, 180)), descricao: descricao(k), instituicao,
        temComprovante: r.chance(0.5), por: tecnica });
    }

    /* Os acompanhamentos mensais dos meses fechados, aprovados pela coordenação. */
    const hoje = new Date(isoNaInstituicao(HOJE));
    for (let m = 6; m >= 1; m--) {
      const ref = new Date(hoje.getFullYear(), hoje.getMonth() - m, 15);
      const periodo = `${MESES[ref.getMonth()]} de ${ref.getFullYear()}`;
      const aprovadoEm = new Date(ref.getFullYear(), ref.getMonth() + 1, r.entre(3, 9), 15).toISOString();
      for (const k of criancas.filter(() => r.chance(0.5))) {
        if (ACOMPANHAMENTOS.some((f) => f.personId === k.id && f.periodo === periodo)) continue;
        ACOMPANHAMENTOS.push({ id: `f-h-${k.id}-${m}`, personId: k.id, tipo: 'mensal', periodo, situacao: 'aprovado',
          versao: 1, redator: tecnica, aprovador: coordenacao, devolucao: null,
          eixos: {
            saude: r.um(['Sem intercorrência de saúde no mês.', 'Consulta de rotina realizada; sem alteração.',
              'Vacinas em dia, conferidas pela Enfermagem.']),
            escola: r.um([`Frequência regular; tarefas em dia.`, `Reunião na escola; a professora relatou bom acompanhamento.`,
              `Começou o reforço de leitura às terças.`]),
            convivencia: r.um([`Participou das atividades coletivas da casa.`, `Ajudou a organizar a festa de aniversários do mês.`,
              `Combinou com os colegas o revezamento da sala de TV.`]),
            familia: r.um([`Visitas da família no dia combinado.`, `Família manteve contato por telefone aos domingos.`,
              `Visita domiciliar realizada pelo serviço social.`]),
          },
          historico: [
            { id: `f-h-${k.id}-${m}-1`, quem: tecnica, acao: 'enviado para aprovação', em: aprovadoEm, nota: null },
            { id: `f-h-${k.id}-${m}-2`, quem: coordenacao, acao: 'aprovado', em: aprovadoEm, nota: null },
          ] });
      }
    }

    /* E os do mês passado que ainda esperam alguém: a técnica escrevendo, a
       coordenação aprovando. Quantos, depende da casa. */
    {
      const ref = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 15);
      const periodo = `${MESES[ref.getMonth()]} de ${ref.getFullYear()}`;
      const semRelatorio = criancas.filter((k) => !ACOMPANHAMENTOS.some((f) => f.personId === k.id && f.periodo === periodo));
      for (const k of semRelatorio.slice(0, r.entre(0, 5))) {
        const emAprovacao = r.chance(0.5);
        ACOMPANHAMENTOS.push({ id: `f-h-${k.id}-aberto`, personId: k.id, tipo: 'mensal', periodo,
          situacao: emAprovacao ? 'em_aprovacao' : 'rascunho', versao: 1, redator: tecnica, aprovador: null,
          devolucao: null, eixos: { saude: 'Sem intercorrência de saúde no mês.', escola: 'Frequência regular.' },
          historico: emAprovacao ? [{ id: `f-h-${k.id}-ab`, quem: tecnica, acao: 'enviado para aprovação',
            em: emDias(-r.entre(1, 6), 11, 0), nota: null }] : [] });
      }
    }

    /* As reuniões do mês, com o que se combinou. */
    const TEMAS: [string, string, string, string][] = [
      ['equipe', 'Organização das férias escolares', 'Passeios, horários e quem acompanha cada saída.', 'Combinados três passeios e o rodízio de quem acompanha.'],
      ['tecnica', 'Revisão dos PIAs do bimestre', 'Prazos de revisão e documentos de cada dossiê.', 'Dossiês conferidos junto com o PIA.'],
      ['equipe', 'Rotina da noite', 'Horário de dormir, uso do celular e a ronda.', 'Celulares guardados às 22h na sala da equipe.'],
      ['capacitacao', 'Primeiros socorros', 'Capacitação com a Enfermagem.', 'Kit de primeiros socorros revisado em cada andar.'],
      ['supervisao', 'Supervisão do mês', 'Casos que pediram mais da equipe.', 'Ajustada a passagem de plantão para incluir o que cada criança contou.'],
    ];
    for (let m = 6; m >= 1; m--) {
      const [tipo, titulo, pauta, notas] = r.um(TEMAS);
      const d = -m * 30 + r.entre(-5, 5);
      const id = `rn-h-${m}`;
      REUNIOES.push({ id, data: dia(d), tipo, titulo,
        participantes: `${coordenacao}, ${tecnica} e a equipe do turno.`,
        pauta, notas, por: tecnica, registradaEm: emDias(d, 16, 30) });
      COMBINADOS.push({ id: `cb-h-${m}`, reuniaoId: id, texto: notas, responsavel: coordenacao,
        prazo: dia(d + 15), situacao: 'cumprido', motivoDaSituacao: 'Feito no prazo combinado.',
        mudadoPor: coordenacao, mudadoEm: emDias(d + 12, 10, 0), por: tecnica, criadoEm: emDias(d, 16, 40),
        historico: [] } as CombinadoMock);
    }

    /* Os fins de semana com a família, já voltados. */
    for (let j = 0, total = r.entre(5, 14); j < total; j++) {
      const k = r.um(criancas.filter((x) => x.id !== 'p06' && x.id !== 'p08'));
      const fam = familiaDe(k.id);
      const d = -r.entre(14, 175);
      CONVIVENCIAS.push({ id: `fs-h-${j}`, personId: k.id, quem: k.nome, comQuem: fam.mae, vinculo: 'genitora',
        saiuEm: emDias(d, 10, 0), retornoPrevisto: emDias(d + 2, 18, 0),
        finalidade: 'Fim de semana com a família.',
        voltouEm: emDias(d + 2, 17, r.entre(20, 59)), recebidaPor: r.um(educadores),
        comoChegou: r.um([`Chegou contando do almoço de domingo.`, `Chegou cansad${a(k)} e foi direto tomar banho.`,
          `Chegou com fotos no celular da mãe para mostrar.`]),
        trouxe: r.um(['Roupas lavadas.', 'Um bolo para o lanche.', null]), status: 'encerrada' });
    }

    /* As compras da farmácia, uma ou duas por mês. */
    for (let m = 6; m >= 1; m--) {
      for (let j = 0; j < r.entre(1, 2); j++) {
        const d = -m * 30 + r.entre(-10, 10);
        /* Uma em cada seis notas chega antes do valor: fica sem valor lançado, e o
           painel diz que o gasto real é maior. */
        const total = r.chance(1 / 6) ? null : r.entre(25, 180) * 100 + r.entre(0, 99);
        COMPRAS_MED.push({ id: `cm-h-${m}-${j}`, em: dia(d),
          itens: r.um(['Dipirona 500mg, 2 caixas.', 'Soro fisiológico, 4 frascos.', 'Pomada para assadura, 2 tubos.',
            'Paracetamol gotas, 1 frasco; termômetro, 1 unidade.', 'Protetor solar, 2 frascos.']),
          fornecedor: 'Farmácia do Bairro', totalCentavos: total, nota: String(1000 + r.entre(0, 8999)),
          cnpj: '11.222.333/0001-81', observacao: null, temAnexo: false, nomeDoAnexo: null,
          compradoPor: r.um([coordenacao, 'Clara Bittencourt']) });
      }
    }

    /* A escala dos seis meses de antes: dia e noite, com quem trabalha na casa. */
    const turnoDe = [...educadores.map((quem) => ({ quem, cargo: 'educador' }))];
    let n = ESCALA.length;
    for (let d = -183; d < -7; d++) {
      for (const turno of ['diurno', 'noturno'] as const) {
        const p = turnoDe[(d + 400 + (turno === 'noturno' ? 3 : 0)) % turnoDe.length];
        const membro = EQUIPE_CASA.find((m) => m.nome === p.quem);
        ESCALA.push({ id: `esc-h-${++n}`, userId: membro?.id ?? 'u1', quem: p.quem, cargo: p.cargo, data: dia(d), turno,
          inicio: null, fim: null, nota: null, revogadaEm: null, motivoRevogacao: null, revogadaPor: null });
      }
    }

    /* As trocas de plantão desses meses: quem não pôde vir sai da escala com o
       motivo escrito, e a linha dela continua legível no passado. */
    const passado = ESCALA.filter((e) => String(e.id).startsWith('esc-h-'));
    const mesPassado = (() => {
      const d = new Date(isoNaInstituicao(HOJE));
      return new Date(d.getFullYear(), d.getMonth() - 1, 15).toISOString().slice(0, 7);
    })();
    for (let j = 0, total = r.entre(3, 8); j < total && passado.length; j++) {
      /* A primeira cai no mês passado: é o recorte que a escala abre para quem investiga. */
      const doMes = passado.filter((x) => x.data.startsWith(mesPassado));
      const e = j === 0 && doMes.length ? r.um(doMes) : r.um(passado);
      if (e.revogadaEm) continue;
      const quem = r.um(educadores.filter((x) => x !== e.quem));
      const membro = EQUIPE_CASA.find((m) => m.nome === quem);
      e.revogadaEm = isoNaInstituicao(e.data, `07:${r.entre(10, 50)}`);
      e.motivoRevogacao = r.um(['Atestado médico entregue pela manhã.', 'Troca combinada com a colega, aprovada pela coordenação.',
        'Falecimento na família; dispensa de dois dias.', 'Consulta marcada sem outro horário possível.']);
      e.revogadaPor = coordenacao;
      ESCALA.push({ ...e, id: `${e.id}-sub`, userId: membro?.id ?? 'u1', quem, revogadaEm: null, motivoRevogacao: null,
        revogadaPor: null, substituiu: e.quem });
    }

    /* A escola: anotações de quinze em quinze dias e o conceito dos dois
       bimestres fechados. */
    for (const k of criancas) {
      const lista = (EVOLUCOES_EDU[k.id] ??= []);
      for (let d = -175 + r.entre(0, 10); d < -12; d += r.entre(14, 24)) {
        lista.push({ id: `ee-h-${k.id}-${-d}`, em: dia(d),
          texto: r.um([`Tarefa de casa feita com a educadora depois do lanche.`, `A professora mandou bilhete pedindo a autorização do passeio; assinada.`,
            `Reunião de responsáveis na escola; a técnica foi.`, `Prova de matemática; estudou com a educadora na véspera.`,
            `Faltou um dia por consulta médica; atestado entregue na secretaria.`]),
          por: r.um(educadores), escritoEm: emDias(d, 18, 0) });
      }
      lista.sort((x, y) => y.em.localeCompare(x.em));   // a mais recente em cima, como as semeadas
      const conc = (CONCEITOS_EDU[k.id] ??= []);
      for (const b of [1, 2]) {
        if (conc.some((c) => c.bimestre === b)) continue;
        const apoio = r.chance(0.2);
        conc.push({ id: `ce-h-${k.id}-${b}`, ano: Number(HOJE.slice(0, 4)), bimestre: b,
          conceito: apoio ? 'acompanha_com_apoio' : 'acompanha',
          rotulo: apoio ? 'Acompanha, com apoio em curso' : 'Está acompanhando o ano',
          motivo: apoio ? 'Reforço de leitura duas vezes por semana, combinado com a escola.'
            : 'Boletim entregue pela escola, sem pendência.',
          por: tecnica, escritoEm: emDias(b === 1 ? -150 : -85, 14, 0), substituido: false, corrigeUmAnterior: false });
      }
    }

    /* A cozinha: o lanche dos passeios da casa e a cesta de quem passa o fim de
       semana com a família. */
    for (let m = 6; m >= 1; m--) {
      for (let j = 0; j < r.entre(2, 3); j++) {
        const d = -m * 30 + r.entre(-12, 12);
        PEDIDOS_COZINHA.push({ id: `kr-h-${m}-${j}`, tipo: 'lanche', personId: null, paraQuem: 'Casa toda', em: dia(d),
          quantidade: r.entre(14, 20), finalidade: r.um(['Passeio ao parque no sábado.', 'Saída para o cinema.',
            'Visita ao museu com a escola.', 'Piquenique na praça.']),
          observacao: null, entregarA: 'Educador do plantão diurno', status: 'aberto', motivoCancelamento: null,
          pedidoPor: r.um(educadores), pedidoEm: emDias(d - 3, 10, 0) });
      }
    }
    for (const c of CONVIVENCIAS.filter((x) => String(x.id).startsWith('fs-h-'))) {
      PEDIDOS_COZINHA.push({ id: `kr-h-${c.id}`, tipo: 'cesta_basica', personId: c.personId, paraQuem: c.quem,
        em: c.saiuEm.slice(0, 10), quantidade: 1, finalidade: 'Fim de semana com a família.', observacao: null,
        entregarA: 'Família, na saída', status: 'aberto', motivoCancelamento: null,
        pedidoPor: tecnica, pedidoEm: c.saiuEm });
    }

    /* As internações curtas de meses atrás, encerradas (nenhuma, uma ou duas). */
    for (let j = 0, total = r.entre(0, 2); j < total; j++) {
    const internado = criancas[r.entre(2, criancas.length - 1)];
    const d = -r.entre(30, 170);
    INTERNACOES.push({ id: `int-h-${j}`, acolhidoId: internado.id, hospital: 'Hospital de Referência da Criança',
      motivo: r.um(['Pneumonia; ficou três dias em observação.', 'Crise de asma; ficou dois dias em observação.',
        'Desidratação por virose; ficou um dia em observação.']), desde: emDias(d, 10, 0), ate: emDias(d + 3, 15, 0),
      status: 'encerrada', desfecho: 'alta', abertaPor: 'Clara Bittencourt', encerradaPor: 'Clara Bittencourt',
      observacaoDoDesfecho: 'Alta com receita, administrada na casa.',
      diario: [], medicacaoNoHospital: [], acompanhantes: [] });
    }

    /* As saídas sozinhas dos mais velhos: escola, curso e treino. */
    const velhos = criancas.filter((k) => k.idade >= 12);
    for (const k of velhos) {
      const destino = r.um(['Escola', 'Curso profissionalizante', 'Treino de futebol', 'Biblioteca pública']);
      for (let d = -180; d < -2; d += r.entre(5, 9)) {
        const saiu = emDias(d, r.entre(7, 14), 0);
        SAIDAS_PORTAO.push({ id: `sp-h-${k.id}-${-d}`, personId: k.id, sozinho: true, comQuem: null, destino,
          voltaPrevista: null, saiuEm: saiu, quemSaida: 'Paulo Brandão',
          voltouEm: new Date(Date.parse(saiu) + r.entre(3, 6) * 3600_000).toISOString(),
          quemVolta: 'Paulo Brandão', notaSaida: null, notaVolta: null });
      }
    }
    void ela; void dela;
  }
  escreverSeisMeses();

  /*
   * OS NOMES DESTA CASA (fase 225). A cópia nasce com os dados da casa-modelo;
   * aqui, uma vez, os nomes das crianças, das famílias e da equipe viram os
   * desta casa, dentro dos próprios dados. Ficam de fora a casa, a lista das
   * oito, o painel das unidades e a ATA Geral, que falam de todas as casas.
   */
  const trocar = trocadorDeNomes(cfg.trocas);
  if (cfg.casa.id !== CASA_MODELO) {
    const vistos = new WeakSet<object>();
    const andar = (v: unknown): unknown => {
      /* A casa dos registros (as conquistas dizem de que casa são) é esta. */
      if (v === CASA_MODELO) return CASA.id;
      if (typeof v === 'string') return trocar(v);
      if (!v || typeof v !== 'object' || vistos.has(v as object)) return v;
      vistos.add(v as object);
      if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = andar(v[i]); return v; }
      if (v instanceof Map) { for (const [k, x] of [...v]) v.set(k, andar(x)); return v; }
      if (v instanceof Set) { const xs = [...v].map(andar); v.clear(); xs.forEach((x) => v.add(x)); return v; }
      if (Object.getPrototypeOf(v) === Object.prototype) {
        for (const k of Object.keys(v as object)) (v as Record<string, unknown>)[k] = andar((v as Record<string, unknown>)[k]);
      }
      return v;
    };
    andar([
      HORARIOS_DA_CASA,
      MUDANCAS_DE_LIMITE,
      ACOLHIMENTOS,
      KIDS,
      MENINAS,
      USUARIOS,
      TODAS_AS_CASAS,
      EQUIPE_CASA,
      RELATOS_DA_CONVIVENCIA,
      EVENTOS_DO_PERIODO,
      REFEICOES_DO_PERIODO,
      TRABALHO_DA_EQUIPE,
      PESSOA_DO_CARGO,
      SUGESTOES,
      CIENTES,
      ESCREVE_ESTATUTO,
      PUBLICO_ESTATUTO,
      ESTATUTO,
      RESPONDE_PAUTA,
      DESFECHO_PAUTA,
      PAUTAS,
      AVISOS,
      OPCOES_TESTEMUNHO,
      RELATOS,
      RASCUNHOS,
      DESATIVADOS,
      TIPOS_SETOR,
      LINHA,
      OPCOES_POR_TIPO,
      TIPOS_DE_CHAMADA,
      CHAMADAS,
      CHAMADAS_DA_CASA,
      DEFINE_CHAMADAS,
      PRESENCA_ANTERIOR,
      APOIO_EDU,
      EVOLUCOES_EDU,
      CONCEITOS_EDU,
      AUDITORIA,
      PASSAGEM_DA_NOITE,
      PASSAGEM_DO_DIA,
      PLANTOES,
      DESMARCADAS,
      CORES_DA_LINHA,
      SAIDAS_SOZINHO,
      SAIDAS_PORTAO,
      COMPRAS_MED,
      PEDIDOS_COZINHA,
      SAIDAS_DE_REMEDIO,
      RECEITAS,
      CONVIVENCIAS,
      COBRANCAS,
      COMPROMISSOS,
      EXCECOES_MEDICAMENTO,
      ESQUEMAS,
      PROTOCOLO,
      AUTORIZACOES,
      CONFLITOS,
      APARELHOS,
      DECISOES_PROTOCOLO,
      DOSES,
      RASCUNHOS_DA_ESCALA,
      ESCALA,
      LINHAS_ATA,
      LE_RESTRITA,
      PEDIDOS_DE_LEITURA,
      DECIDE_LEITURA,
      ORIGENS_MOCK,
      SAIDAS_MOCK,
      ESTOQUE,
      MOVIMENTOS,
      TRIAGENS,
      ATENDIMENTOS,
      RESUMOS,
      CATEGORIAS_OCORRENCIA,
      TIPOS_ANEXO,
      ANEXOS,
      CONTENCOES,
      ORGAOS_EXTERNOS,
      CANAIS_EXTERNOS,
      COMUNICACOES,
      OCORRENCIAS,
      ATAS,
      ARQUIVO_ATAS,
      HISTORIA_DO_ARQUIVO,
      EQUIPE_DO_DIA,
      EQUIPE_DA_NOITE,
      ACOLHIDOS_DO_DIA,
      ACOLHIDOS_DA_NOITE,
      CONVIVENCIA,
      SAUDE,
      NOTAS_DO_DIA,
      NOTAS_DA_NOITE,
      PENDENCIAS,
      EPISODIOS_DO_LIVRO,
      CONTATOS_DA_GERAL,
      TIPOS_CREDENCIAL,
      COFRE,
      COFRE_HIST,
      TIPOS_REUNIAO_MOCK,
      SITUACAO_COMBINADO,
      REUNIOES,
      COMBINADOS,
      TIPOS_BENEFICIO_MOCK,
      SITUACOES_BENEFICIO_MOCK,
      BENEFICIOS,
      BENEFICIO_HIST,
      TRANSFERENCIAS,
      EIXOS,
      FONTES_CANDIDATAS,
      FONTES_ESCOLHIDAS,
      ACOMPANHAMENTOS,
      EXIGEM_APROVACAO,
      TIPOS_RELATORIO_ROTULO,
      RELATORIOS,
      ARQUIVO,
      DOCUMENTOS,
      NOVOS,
      ACERVO,
      ALTERA_ROTINA,
      VERSOES_ROTINA,
      DIAS_UTEIS,
      TODOS_OS_DIAS,
      ITENS_ROTINA,
      ROTINA_DE_ANTES,
      MARCAS_FOTO,
      VE_JUDICIAL,
      CORRECOES,
      ALTERACOES,
      DETALHE,
      ROTULO_DETALHE,
      JUDICIAL_EXTRA,
      ATENDIMENTOS_TECNICOS,
      DOSSIE_DOCS,
      VIVENCIAS,
      EPISODIOS,
      ESTADO_LABEL,
      ESTADO_DOSE,
      EXIGEM_NOTA,
      FINALIDADES_RESUMO,
      DECIDE_SUB_MOCK,
      CRIA_URGENTE_MOCK,
      PEDIDOS_SUB,
      INTERNACOES,
      TIPOS_DE_NOTA_INT,
      QUEM_ABRE_INT,
      QUEM_BAIXA_INT,
      CATEGORIAS_DO_ANEXO_INT,
      QUEM_VE_INT,
      CONTATOS,
      ESCREVE_CONTATO,
      DECIDE_CAMPOS,
      CAMPOS_DO_PERFIL,
      FORA_DO_ALCANCE,
      CAMPOS_DESLIGADOS,
      HISTORICO_DA_VISITA,
      REGISTRA_VISITA,
      ABRE_EXCECAO,
      VISITAS,
      TIPOS_DE_MARCO,
      MARCOS,
      MARCOS_DE_OUTRAS,
      ACOLHIDOS_POR_CASA,
    ]);
  }

  return {
    /* a casa, para o tipo das rotas de cada assunto (fase 384) */
    casa: aCasa,
    responder,
    trocar,
    lerEu: () => eu,
    trocarEu: (u: typeof eu) => { eu = u; },
  };
}
