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
import { SemConexao, ErroApi } from './api';
import { retratoFicticio, type Feitio } from './retratos';
import {
  AREAS_DO_ATENDIMENTO, MAXIMO_DE_ANEXOS_DO_ATENDIMENTO, QUEM_LE_ATENDIMENTO, QUEM_REGISTRA_ATENDIMENTO, QUEM_REGISTRA_COMPORTAMENTAL, podeRegistrarAtendimento,
  FORMAS_DO_ATENDIMENTO, MAXIMO_DE_PARTICIPANTES, rotuloDaForma,
  rotuloDaArea, ONDE_FOI_O_ATENDIMENTO, QUEM_BAIXA_ATENDIMENTOS,
} from '../../backend/src/modules/people/atendimento-tecnico.regra';
import { LEEM_O_SIGILO, MARCAM_O_SIGILO, TIRAM_O_SIGILO } from '../../backend/src/modules/nursing/sigilo-de-saude.regra';
import { ALCANCE_POR_CARGO } from '../../backend/src/modules/identity/alcance';
import { avaliar, avaliarArquivo, avaliarDrive, TITULOS } from '../../backend/src/modules/relogio/implantacao.regra';
import { QUEM_LE_O_QUE_MUDOU } from '../../backend/src/modules/reports/o-que-mudou.regra';
import { TODOS_OS_VINCULOS, VINCULOS_DO_CONTATO } from '../../backend/src/modules/people/vinculo.regra';
import { FRASE_QUEM_ESCOLHE_O_DO_MES, MOTIVO_DA_TROCA_MINIMO, PORQUE_MINIMO, mesesQueSeEscolhem, rotuloDoMes }
  from '../../backend/src/modules/alignments/funcionario-do-mes.regra';
import { AVISO_DO_RANKING, FINALIDADE_MINIMA, FRASE_QUEM_VE_O_RANKING, GRUPOS_DO_RANKING, TIPOS_DE_REGISTRO, montarRanking,
  pessoasEmOrdem, type ContagensDaCasa, type PessoaNoRanking } from '../../backend/src/modules/reports/ranking.regra';
import { prazoDaReavaliacao } from '../../backend/src/modules/people/reavaliacao.regra';
import { QUEM_LE_O_ULTIMO_CONTATO, VINCULO_QUE_NAO_CONTA, ultimoContato }
  from '../../backend/src/modules/people/ultimo-contato.regra';
import { QUEM_PREPARA_A_SAIDA, ROTULO_DA_VIVENCIA, folhaDeTransicao, folhaDoLivroDaVida }
  from '../../backend/src/modules/reports/saida-folha';
import { quantos } from '../../backend/src/kernel/common/quantos';
import { cnpjConfere, formatarCnpj, normalizarCnpj } from '../../backend/src/kernel/common/cnpj';
import { formatarChave, normalizarChave, numeroDaNota as numeroDaNotaRegra, partesDaChave } from '../../backend/src/kernel/common/chave-da-nota.regra';
import { valorDoItem } from '../../backend/src/kernel/common/dinheiro.regra';
import { folhaDaPrestacao, type NotaNaPrestacao } from '../../backend/src/modules/medications/prestacao-folha';
import { pdfDaFolha } from '../../backend/src/kernel/documentos/pdf-da-folha';
import { xlsxDaFolha } from '../../backend/src/kernel/documentos/xlsx-da-folha';
import { textoDaChamadaAberta, textoDoQueFaltaNaChamada } from '../../backend/src/modules/checks/chamada-no-dia.regra';
import { ESCREVEM_ADENDO } from '../../backend/src/modules/checks/adendo.regra';
import { bytesDoBase64, recusaDosAnexos } from '../../backend/src/kernel/arquivos/anexos-da-mensagem.regra';
import { TIPOS_OFFLINE, TIPOS_OFFLINE_KINDS } from '../../backend/src/modules/sync/tipos-offline';
import {
  folhaDasVivencias, fotosForaPeloCargo, incluiTodasAsFotos, vivenciasEscolhidas,
} from '../../backend/src/modules/people/vivencias-folha';
import { cargoNoDocumento, nomeDoArquivo as nomeDaFolha, nomeDaPlanilha, planilhaDaFolha }
  from '../../backend/src/kernel/documentos/folha';
import { folhaDaAta } from '../../backend/src/modules/shifts/ata-folha';
import { folhaDaOcorrencia } from '../../backend/src/modules/incidents/ocorrencia-folha';
import { folhaDeSaude } from '../../backend/src/modules/nursing/saude-folha';
import { folhaDaGrade } from '../../backend/src/modules/medications/grade-folha';
import { folhaDosCombinados } from '../../backend/src/modules/alignments/combinados-folha';
import { folhaDoEstatuto } from '../../backend/src/modules/alignments/estatuto-folha';
import { folhaDaEscala } from '../../backend/src/modules/identity/escala-folha';
import { folhaDaInternacao } from '../../backend/src/modules/nursing/internacao-folha';
import { folhaDosBeneficios } from '../../backend/src/modules/people/beneficios-folha';
import { folhaDoImpacto, folhaDaTrajetoria }
  from '../../backend/src/modules/reports/impacto-folha';
import { folhaDoPeriodo, PARTES_DO_PERIODO, SECOES_DO_PERIODO }
  from '../../backend/src/modules/reports/periodo-folha';
import { PARTES_DO_INDIVIDUAL, QUEM_LE_O_ATENDIMENTO_TECNICO, QUEM_GERA_A_HISTORIA, TIPOS_DA_HISTORIA,
  MAXIMO_DE_RETIRADOS, ROTULO_DO_ENCONTRO, ROTULO_DO_MARCO, ROTULO_DO_ATENDIMENTO_DE_SAUDE,
  rotuloDoCodigo, rotuloDoLocalDoEncontro }
  from '../../backend/src/modules/reports/rotulos-dos-registros';
import { SECOES_ATA, AMBIENTES_CASA, CLASSIFICACOES_EPISODIO }
  from '../../backend/src/modules/shifts/ata-secoes';
import { TIPOS_ROTINA, DIAS_DA_SEMANA }
  from '../../backend/src/modules/routine/rotina-vocabulario';
import { gerarDocx as gerarDocxDaFolha, nomeDeArquivo } from './docx';
import type { DocumentoWord, SecaoDoDocumento } from './docx';
import { timbreEmBytes } from './timbre';
import { ROTULO_CARGO } from './rotulos';
import { CATEGORIAS_DOSSIE, DOSSIE_EXIGIDO, TIPOS_DE_VIVENCIA, TAMANHO_MAXIMO,
         TIPOS_DE_ARQUIVO, tituloProibido }
  from '../../backend/src/modules/people/dossie-exigido';
import { CASAS_DA_FUNDACAO, CASA_MODELO, trocadorDeNomes, type ConfigDaCasa } from './casas-ficticias';
import { QUEM_POE_FOTO } from '../../backend/src/modules/people/foto.regra';
import { QUEM_VE_CPF_INTEIRO } from '../../backend/src/modules/people/cpf-na-portaria.regra';
import { recusaDasDatasDoCadastro } from '../../backend/src/modules/people/datas-do-cadastro.regra';
import { ITENS_QUE_NAO_SE_APLICAM, numerosDoCns, recusaDosDadosDoCadastro } from '../../backend/src/modules/people/dados-do-cadastro.regra';
import { FRASE_DA_SENHA, senhaAceita, senhaInicialSorteada } from '../../backend/src/kernel/common/senha.regra';
import { PROFISSOES, ehProfissao } from '../../backend/src/modules/identity/profissao.regra';
import { idDoPrototipo, sorteioDoPrototipo, sorteioFixo } from './prototipo-guardado';
import { FRASE_NAO_ACOMPANHA, acompanhaCrianca } from '../../backend/src/modules/identity/quem-acompanha.regra';
import { isoNaInstituicao } from '../../backend/src/kernel/common/tempo';
import { ESCREVE_ENCONTRO, LE_ENCONTRO, TIPOS_DE_ENCONTRO, rotuloDoLocal } from '../../backend/src/modules/people/encontros-e-visitas.regra';
import { DECIDE_A_ESPERA, LE_METRICAS_DE_VISITA, LE_O_MOTIVO_DO_IMPEDIMENTO, MARCA_QUEM_NAO_ENTRA, NAO_PODE_ENTRAR, REGISTRA_O_DESFECHO } from '../../backend/src/modules/people/portao-das-casas.regra';
import { folhaDaNoiteLimpa, oQueFaltaNaFolhaDaNoite, podeEscreverAFolhaDaNoite } from '../../backend/src/modules/houses/folha-da-noite.regra';

/** A senha inicial do protótipo, sorteada como no servidor (fase 291). */
function senhaInicialDoPrototipo(): string {
  /* Dentro de um pedido, o sorteio se repete igual quando o diário volta (fase 312);
     fora dele, vem do crypto.getRandomValues, nunca do Math.random. */
  return senhaInicialSorteada((n) => Math.floor(sorteioDoPrototipo(
    () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) * n) % n);
}

/**
 * UMA CASA DO PROTÓTIPO (fase 225). Tudo o que está abaixo é o servidor de
 * mentira de UMA casa, com o estado dela; o `mock.ts` cria uma por casa, na
 * primeira vez que alguém entra nela, e escolhe a casa de cada pedido. A
 * Casa 03 é a casa-modelo: as outras nascem dela, com os nomes trocados
 * (`casas-ficticias.ts`).
 */
/**
 * AS NOTAS DE TODAS AS CASAS (fase 342): a mesma nota noutra casa avisa, como no servidor. As
 * cópias das casas moram neste módulo, e cada nota nova entra aqui com a casa dela.
 */
const NOTAS_DAS_CASAS: { casa: string; nota: { cnpj?: string | null; nota: string | null; chave?: string | null; retirada?: unknown } }[] = [];

export function criarServidorDaCasa(cfg: ConfigDaCasa) {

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

interface Kid {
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
    genero: 'menina', raca: 'branca', naturalidade: 'Porto Alegre / RS',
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
/* Os meninos que o sorteio fazia quase iguais (o Bruno e o Caio, o Enzo e o
   Felipe) ganham o cabelo e a roupa à mão, para a lista não parecer de clones.
   O resto continua saindo do nome (fase 257). */
const RETRATO_A_MAO: Record<string, { pele?: number; cabelo?: string; cor?: number }> = {
  Bruno: { pele: 6, cabelo: 'raspado', cor: 0 },
  Caio: { pele: 4, cabelo: 'cacheado', cor: 2 },
  Enzo: { pele: 5, cabelo: 'nago', cor: 3 },
  Felipe: { pele: 2, cabelo: 'ondulado', cor: 8 },
  Pedro: { pele: 3, cabelo: 'curto', cor: 10 },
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
interface RelatoMock {
  id: string; entity: string; entityId: string; autor: string; autorId: string;
  testemunho: string; codigoTestemunho: string; relato: string;
  restrito: boolean; quando: string;
  /* SOBRE QUEM (fase 128). Era `null` em todos, e por isso o bloco novo do
     perfil nasceria vazio no único arquivo que o Marcelo abre — o §6.19 pela
     quinta vez. Os três relatos da ocorrência `o1` são sobre o Kauã (`p10`),
     que é de quem a ocorrência fala. */
  personId: string | null;
}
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

// ---------------------------------------------------------------- estado vivo

interface Ev {
  id: string; source: string; at: string; kind: string; title: string;
  personId: string | null; personName: string | null; state: string;
  severity: 'normal' | 'atencao' | 'critico'; responsible?: string | null; note?: string | null;
  actions?: { command: string; label: string }[];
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
  return [...LINHA.filter((e) => !e.id.startsWith('check:')), ...chamadas]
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

interface Chamada {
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

/**
 * AS CHAMADAS DA CASA (fase 211): o dia montado, com nome, horário, pessoas e
 * cor. Os nomes casam com as chamadas semeadas acima, para o protótipo mostrar
 * o café feito, o almoço e a janta abertos, o lanche e a ceia por abrir.
 */
interface ModeloDeChamada {
  id: string; tipo: string; titulo: string; hora: string; pessoas: number | null; cor: string;
  por: string; desde: string; encerrado?: boolean; substitui?: string;
}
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
interface PresencaAnterior {
  id: string; personId: string; tipo: string; titulo: string; quando: string;
  opcao: string; nota: string | null; por: string;
  correcoes?: { antes: string; justificativaAntes: string | null;
                eraDe: string; corrigidoPor: string; em: string }[];
}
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

/**
 * O PRONTUÁRIO DE EDUCAÇÃO no servidor de mentira (fase 111).
 *
 * As duas tabelas existiam no banco desde a migração 0530 e o relatório as
 * lia; nenhuma rota as escrevia. Aqui elas nascem COM conteúdo porque o bloco
 * some quando vazio — e bloco que some precisa de dado, senão a entrega nasce
 * invisível no único arquivo que o Marcelo abre (§6.19).
 */
interface ApoioEdu {
  personId: string; salaDeRecursos: boolean; motivoDaSala: string | null;
  professorDaSala: string | null; servico: string | null; servicoOutro: string | null;
  servicoLocal: string | null; servicoProfissional: string | null;
  aprendiz: boolean; modo: string | null; curso: string | null;
  cursoInicio: string | null; cursoFim: string | null; turno: string | null;
  unidade: string | null; empresa: string | null; enderecoDaEmpresa: string | null;
  atualizadoEm: string; atualizadoPor: string | null;
}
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
/**
 * OS VÍNCULOS EDUCACIONAIS no servidor de mentira (fase 282).
 *
 * Três crianças mostram os três jeitos de a linha ser: a Alice com a educação
 * infantil encerrada e, agora, a escola de manhã e o SCFV à tarde; o Kauã com o
 * fundamental encerrado, o ensino médio de manhã e a aprendizagem à tarde, no
 * último mês, com uma correção no histórico e as notas; o Enzo com uma escola só.
 */
interface VinculoMock {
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
/**
 * A FREQUÊNCIA no servidor de mentira (fase 283). A semana passada do Kauã e da Alice
 * já marcada, com um dia em que ele não foi (com o motivo) e um feriado; o resto
 * fica ainda não verificado, que é o que a tela diz quando ninguém marcou.
 */
interface MarcaDeFrequenciaMock {
  id: string; dia: string; situacao: string; rotulo: string; motivo: string | null;
  comprovante: { nome: string; tipo: string } | null; corrigida: boolean; corrigeUmaAnterior: boolean;
  motivoDaCorrecao: string | null; em: string; por: string | null;
}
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

interface Passagem {
  id: string; quem: string; cargo: string; userId: string;
  contribuicoes: string | null; pendencias: string | null; orientacoes: string | null;
  /** O que a pessoa escreveu sobre as doses do turno (0940). */
  medicacao: string | null;
  assinadaEm: string; horarioReal: string; complementoTardio: boolean; offline: boolean;
  complementos: { id: string; quem: string; texto: string; quando: string; escritoEm: string; offline: boolean }[];
}
interface Plantao {
  id: string; turno: string; status: string; abertoEm: string; fechadoEm: string | null;
  /** Só nos plantões de dias anteriores; sem ele, o plantão é de hoje. */
  data?: string;
  passagens: Passagem[];
  recebimentos: { id: string; quem: string; userId: string; recebidoEm: string;
                  leuOrientacoes: boolean; assumiuPendencias: boolean; nota: string | null }[];
  esperados: { quem: string; cargo: string; userId: string }[];
}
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

interface Compromisso {
  id: string; tipo: string; titulo: string; local: string | null;
  personId: string | null; hora: string; duracaoMin: number | null;
  recorrencia: string; diasSemana: number[]; inicio: string; fim: string | null;
  motivoSemPrazo: string | null; responsavelModo: string; responsavelNome: string | null;
  marcadoPor: string;
  horaSaida?: string | null;
  endereco?: string | null;
}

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

/* AS SAÍDAS PELO PORTÃO (fase 207): uma criança fora agora, e um pouco de história. */
interface SaidaMock {
  id: string; personId: string; sozinho: boolean; comQuem: string | null; destino: string | null;
  voltaPrevista: string | null; saiuEm: string; quemSaida: string; voltouEm: string | null;
  quemVolta: string | null; notaSaida: string | null; notaVolta: string | null;
}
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

interface DoseMock {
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
interface EsquemaMock {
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

/** Quem está nominalmente autorizado a administrar (§11.3). */
interface AutorizacaoMock {
  id: string; userId: string; quem: string; de: string; ate: string | null;
  nota: string | null; autorizadoPor: string | null;
}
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

/**
 * A ESCALA DE PLANTÃO (§5.12, migração 0950).
 *
 * A demonstração começa com a semana montada e com DOIS BURACOS de propósito —
 * a noite de um dia e o dia de outro sem ninguém. Um protótipo com a escala
 * completa esconderia justamente a coisa que o Marcelo pediu para ver: o turno
 * sem gente, antes de virar noite sem educador.
 */
/** O rascunho do mês (fase 165), fora da escala publicada, como no servidor. */
interface RascunhoMock {
  id: string; mes: string; criadoPor: string; criadoEm: string;
  status: 'aberto' | 'publicado' | 'descartado'; motivo?: string;
  itens: { id: string; userId: string; quem: string; cargo: string; data: string; turno: string;
           inicio: string | null; fim: string | null; nota: string | null; incluidoAMao: boolean;
           conflito: string | null; conflitoCasa: string | null; retirado: boolean }[];
}
const RASCUNHOS_DA_ESCALA: RascunhoMock[] = [];

interface EscalaMock {
  id: string; userId: string; quem: string; cargo: string;
  data: string; turno: 'diurno' | 'noturno';
  inicio: string | null; fim: string | null; nota: string | null;
  revogadaEm: string | null; motivoRevogacao: string | null; revogadaPor: string | null;
  /* De quem é o lugar, quando a pessoa entrou por substituição (fase 123). */
  substituiu?: string | null;
}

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

/**
 * AS LINHAS DA ATA, com autor (0970).
 *
 * A demonstração começa com quatro linhas de três pessoas — e uma RESTRITA, que
 * é a que mostra a regra: quem entra como educador vê a contagem, e não o
 * texto. Sem a linha restrita semeada, a demonstração ensinaria que a restrição
 * não existe.
 */
interface LinhaAtaMock {
  id: string; ataId: string; autorId: string; quem: string; cargo: string;
  texto: string; restrita: boolean; quando: string; escritaEm: string;
  /** As fotos e documentos da linha (fase 233), com o conteúdo, para abrir. */
  anexos?: { id: string; nome: string; tipo: string; tamanho: number; conteudo: string }[];
}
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

/**
 * OS PEDIDOS DE LEITURA (1540) — *"a pessoa pode solicitar ler alguma coisa, e
 * cabe à equipe deixar ou não"* (22/09).
 *
 * Nasce com UM pedido esperando resposta, e é §6.19: sem ele, quem aplica o
 * roteiro abriria a tela da coordenação e não veria a fila — a decisão chegaria à
 * casa sem que o gesto de decidir aparecesse na demonstração.
 */
interface PedidoLeituraMock {
  id: string; ataId: string; quem: string; quemId: string; cargo: string;
  motivo: string; em: string;
  liberado: boolean | null; decidiuQuem: string | null; decidiuEm: string | null;
  motivoDaDecisao: string | null;
  retiradoEm: string | null; retiradoPor: string | null; motivoDaRetirada: string | null;
}
const PEDIDOS_DE_LEITURA: PedidoLeituraMock[] = [
  { id: 'pl1', ataId: 'ata-noturna', quem: 'Tainá Souza', quemId: 'u9',
    cargo: 'enfermagem',
    motivo: 'Preciso saber como a Alice passou a noite antes de dar a dose das 9h.',
    em: DE_NOITE ? atePassado(new Date().toISOString(), EM_CURSO.abre, 3) : emHoras(8, 10),
    liberado: null, decidiuQuem: null, decidiuEm: null, motivoDaDecisao: null,
    retiradoEm: null, retiradoPor: null, motivoDaRetirada: null },
];
const DECIDE_LEITURA = ['equipe_tecnica', 'coordenador', 'lider_diurno'];

/** A liberação VIVA desta pessoa para esta ATA. */
/*
 * QUEM ESCREVE NA ATA DE OUTRO TURNO (fase 281, decisão de 06/11): a mesma regra de
 * `app_pode_escrever_na_ata` (shifts/1673). Escrevem sem pedir a técnica, a
 * coordenação, a Enfermagem, o líder do próprio turno e quem está na escala dele;
 * sem escala lançada no turno, ninguém é travado; os outros pedem, e o líder do
 * turno ou a coordenação autoriza ou recusa.
 */
interface PedidoDeEscrita {
  id: string; ataId: string; quemId: string; quem: string; motivo: string; em: string;
  autorizado: boolean | null; decidiu: string | null; decididoEm: string | null; motivoDaDecisao: string | null;
}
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
interface ItemEstoque {
  id: string; medicamento: string; quantidade: number; unidade: string;
  personId: string | null; validade: string | null; estoqueBaixo: boolean;
  atualizadoEm: string;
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
interface MovimentoEstoque {
  id: string; tipo: string; quantidade: number; motivo: string | null;
  quando: string; por: string | null;
  lote?: string | null; validadeDoLote?: string | null; origem?: string | null;
}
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

/**
 * Triagem de enfermagem: evoluções escritas pelo educador que acompanhou o
 * atendimento. A Enfermagem tria, complementa e assina — e a coordenação
 * cobra a pendência, mas nunca assina no lugar dela.
 */
interface Triagem {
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
interface AnexoMock {
  id: string; ocorrenciaId: string; tipo: string; nome: string;
  /* Uma das duas, nunca nenhuma: ou o papel está aqui (`arquivo`), ou ele está
     no Drive (`referencia`). É o CHECK `anexo_tem_onde_estar` da migração 1220
     escrito no servidor de mentira. */
  referencia: string | null; restrito: boolean; autor: string;
  arquivo: string | null; nomeDoArquivo: string | null; mime: string | null;
}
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
interface ComunicacaoMock {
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

/**
 * Ocorrência no vocabulário do servidor: um `status` só, com os mesmos valores
 * do CHECK do banco. O protótipo tinha DOIS campos paralelos
 * (`etapaOperacional` + `situacao`) que juntos diziam menos e podiam
 * contradizer um ao outro — "operacional aberta" com "aguardando revisão".
 */
type StatusOcorrencia = 'aberta' | 'em_acompanhamento' | 'encerrada_operacional'
  | 'aguardando_revisao_tecnica' | 'fechada' | 'reaberta';
interface Ocorrencia {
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
interface AtaMock {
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

/**
 * O ARQUIVO DAS ATAS — dias anteriores desta casa.
 *
 * No servidor o arquivo é uma consulta; aqui é uma semeadura, porque o
 * protótipo não tem um livro com meses dentro. O que ele PRECISA demonstrar é
 * o recorte e o alcance: que dá para pedir a semana e o mês, que a ATA
 * fechada com pendência se anuncia na capa, e que da ATA Geral Noturna sai a
 * LINHA desta casa — nunca a folha das oito.
 */
interface AtaArquivada {
  data: string;
  diurno: any; noturno: any; geral: any;
}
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
interface HistoriaDoTurno {
  abre: string;
  conteudo: Record<string, string>;
  notas: { hora: string; texto: string; quem: string; userId: string; restrita?: boolean }[];
  passagens: { quem: string; userId: string; cargo: string; hora: string }[];
  episodios: { hora: string; acolhidoId: string; acolhido: string; classificacao: string; relato: string; quem: string }[];
}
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
interface Credencial {
  id: string; personId: string; tipoCodigo: string; qual: string | null;
  login: string | null; dica: string; senha: string;
  responsavel: string | null; observacao: string | null; atualizadoEm: string;
}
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
interface CombinadoMock {
  id: string; reuniaoId: string | null; texto: string;
  responsavel: string | null; prazo: string | null; situacao: string;
  motivoDaSituacao: string | null; mudadoPor: string | null; mudadoEm: string | null;
  por: string; criadoEm: string;
  historico: { de: string; para: string; motivo: string; quem: string; quando: string }[];
}
interface ReuniaoMock {
  id: string; data: string; tipo: string; titulo: string;
  participantes: string | null; pauta: string | null; notas: string | null;
  por: string; registradaEm: string;
}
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
interface BeneficioMock {
  id: string; personId: string; tipo: string; numero: string | null;
  banco: string | null; agencia: string | null; agenciaNome: string | null;
  conta: string | null; operacao: string | null; situacao: string;
  pendenciaBancaria: boolean; pendenciaNota: string | null; observacoes: string | null;
  temAcessoGov: boolean; responsavelPeloAcesso: string | null; ondeEstaGuardado: string | null;
  atualizadoEm: string; atualizadoPor: string | null;
}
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

/**
 * TRANSFERÊNCIAS (§15.6). Duas caixas: o que chegou de outras unidades e o
 * que esta casa pediu. A decisão é sempre do DESTINO, recusar exige motivo, e
 * o motivo aparece nas duas casas. O sistema não decide nada disso.
 */
interface Transferencia {
  id: string; caixa: 'recebida' | 'enviada'; nomeCivil: string; nome: string; idade: number;
  outraCasa: string; motivo: string; pedidaPor: string; pedidaEm: string;
  situacao: 'solicitada' | 'aceita' | 'devolvida' | 'cancelada';
  justificativa: string | null; decididaPor: string | null; decididaEm: string | null;
  mensagens: { id: string; casa: string; autor: string; texto: string; em: string }[];
}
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
interface Acompanhamento {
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
interface FonteMock {
  entidade: string; id: string; tipo: string; origem: string;
  titulo: string; quando: string; autor: string | null;
  classificacao: 'operacional' | 'restrito'; resumo: string | null;
}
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
/**
 * O relatório do protótipo, no MESMO formato que o servidor devolve.
 *
 * Esta interface já divergiu: `periodo` era frase aqui e objeto lá, e o
 * `entregas` que a tela percorre não existia na resposta de verdade. O
 * protótipo mostrava a aba inteira funcionando e ela quebrava contra o
 * servidor. O mock é o servidor de mentira — quando ele responde outra coisa,
 * a demonstração passa a ensaiar um sistema que não existe.
 */
interface Relatorio {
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

/**
 * A HISTÓRIA DA CRIANÇA EM ORDEM DE DATA no protótipo (fase 369), lida das mesmas listas que
 * as telas escrevem. A regra de quem gera e dos tipos é a do servidor (`rotulos-dos-registros`).
 */
interface RegistroDaHistoriaMock {
  chave: string; tipo: string; dia: string; hora: string | null; titulo: string; texto: string; por: string | null;
}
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

/**
 * ARQUIVO DOCUMENTAL (Drive institucional).
 *
 * Não é backup do sistema: banco e arquivos têm backup técnico próprio. Aqui
 * vai a CÓPIA do que a instituição fechou. Nunca sobrescreve — correção vira
 * V2_ADENDO ao lado da V1 — e o nome do arquivo não carrega nome, CPF nem
 * diagnóstico.
 */
interface Arquivado {
  id: string; categoria: string; caminho: string; arquivo: string;
  estado: 'verificado' | 'salvo' | 'enviando' | 'aguardando' | 'falhou';
  restrito: boolean; tentativas: number; erro: string | null; fechadoEm: string;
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

/**
 * O ACERVO HISTÓRICO (§15.2) — quem saiu.
 *
 * No protótipo a saída MOVE o acolhido para cá e o retorno o traz de volta, do
 * mesmo jeito que no servidor: nada é apagado, e o perfil é o mesmo. Dois
 * nomes já nascem no acervo para que a tela tenha o que mostrar antes de
 * alguém registrar a primeira saída na demonstração.
 */
interface NoAcervo { kid: Kid; saiuEm: string; motivo: string; episodios: number }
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

/** A ATA de um plantão — criada junto com ele, como no servidor. */
/**
 * EPISÓDIOS (§12.5). O relato é imutável — no banco há gatilho que recusa
 * UPDATE e DELETE, e aqui não existe caminho que reescreva `relato`. A ciência
 * é ato pessoal e única por pessoa: o servidor devolve 400 na segunda.
 */
interface EpisodioMock {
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
interface VersaoRotina {
  id: string; numero: number; vigenteDesde: string; vigenteAte: string | null; nota: string | null;
}
interface ItemRotinaMock {
  id: string; versaoId: string; tipo: string; titulo: string;
  inicio: string; fim: string | null; diasSemana: number[];
  coletiva: boolean; acolhidoId: string | null; instrucoes: string | null;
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

/**
 * O DOSSIÊ e as VIVÊNCIAS no protótipo.
 *
 * Os arquivos ficam em memória, como data-URL — é o que o navegador consegue
 * fazer sozinho, e some ao fechar, como todo o resto da demonstração. O que
 * importa é o CAMINHO ser o mesmo do servidor: anexar não confere, o aceite
 * tem nome, e o judicial some para quem não o alcança.
 */
interface DocumentoMock {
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
interface FotoMock {
  id: string; nome: string; tipo: string; conteudo: string; autorizacaoRegistrada: boolean;
  /* A miniatura feita no aparelho (fase 209). Sem ela, a inteira serve de miniatura. */
  miniatura?: string;
}
/* QUEM APARECE NA FOTO (fase 209): a pessoa marca; a marca retirada fica, com o motivo. */
interface MarcaMock {
  id: string; fotoId: string; personId: string; autorizada: boolean; por: string; em: string;
  retirada?: { por: string; em: string; motivo: string };
}
const MARCAS_FOTO: MarcaMock[] = [];
interface VivenciaMock {
  id: string; personId: string; tipo: string; quando: string; descricao: string;
  /* QUANTAS FOREM (fase 124). `temFoto`, `autorizacaoRegistrada` e `arquivo`
     saem DAQUI na resposta, como no servidor: um contador guardado ao lado da
     lista é a segunda versão da verdade esperando divergir. */
  fotos: FotoMock[];
  registradoPor: string; registradoEm: string;
}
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

/**
 * As correções de cadastro (§6.2). Nada é apagado: a linha guarda o que estava,
 * o que passou a estar, quem corrigiu e por quê.
 */
interface CorrecaoMock {
  id: string; personId: string; campo: string;
  antes: string | null; depois: string | null;
  motivo: string; por: string; quando: string;
}
const CORRECOES: CorrecaoMock[] = [];

/**
 * Os campos descritivos do perfil (§6.4) e o que já mudou neles.
 *
 * `DETALHE` guarda o que está VALENDO agora, por acolhido — a demonstração
 * precisa mostrar o texto novo depois de salvar, e não voltar ao de fábrica.
 * `ALTERACOES` guarda o que estava antes, que é o ponto da migração 0850.
 */
interface AlteracaoMock {
  id: string; personId: string; campo: string;
  antes: string | null; depois: string | null; por: string; quando: string;
}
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

/** Os atendimentos da equipe técnica nesta demonstração (fase 218). */
interface AtendimentoMock {
  id: string; personId: string; area: string; areaOutra: string | null; dia: string; hora: string | null;
  relato: string; registradoEm: string; por: string;
  /* Onde foi, o local e quem atendeu (fase 284). */
  ondeFoi?: string | null; local?: string | null; profissional?: string | null; criadoPorEmail?: string;
  /* A forma e o grupo (fase 309). */
  forma?: string | null; grupo?: string | null;
  anexos: { id: string; nome: string; tipo: string; tamanho: number; legenda: string | null; conteudo: string }[];
}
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

interface PedidoSub {
  id: string; atividade: string; horario: string; motivo: string; status: string;
  pedidoPor: string; substituto: string | null; decidiuNota: string | null;
  solicitadoEm: string; semEfeito: boolean; aviso: string | null;
}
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
interface InternacaoMock {
  id: string; acolhidoId: string; hospital: string; motivo: string;
  desde: string; ate: string | null; status: string; desfecho: string | null;
  abertaPor: string; encerradaPor: string | null; observacaoDoDesfecho: string | null;
  diario: any[]; medicacaoNoHospital: any[]; acompanhantes: any[];
  /** Os educadores autorizados a ler o diário (fase 372). */
  leitoresDoDiario?: any[];
}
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
  // ---- entrada
  // Passo 1 da entrada: esta conta já tem senha?
  if (rota === '/auth/primeiro-acesso') {
    const u = USUARIOS[String(b.email ?? '').toLowerCase().trim()];
    // Conta que não existe responde como as que têm senha: quem digita um
    // e-mail errado não descobre por aqui quem trabalha na Fundação.
    return { temSenha: !u || u.senha !== null };
  }
  /*
   * Convite de primeiro acesso. No protótipo o "e-mail" não sai daqui: o
   * token de mentira é sempre o mesmo, e os dados são fictícios.
   * O que este trecho demonstra é o CAMINHO — conferir antes de pedir senha,
   * gastar o convite uma vez, e o link vencido não contar de quem era.
   */
  if (rota === '/auth/esqueci-a-senha') {
    if (!String(b.email ?? '').trim()) return new Recusa(400, 'Informe o e-mail.');
    const emailPedido = String(b.email).toLowerCase().trim();
    const u = USUARIOS[emailPedido];
    if (u && !EMAIL_A_CONFIRMAR.has(u.id)) gravarEsqueci({ email: emailPedido, gasto: false });
    return {
      ok: true,
      aviso: 'Se este e-mail estiver cadastrado, enviamos para ele um link para criar uma senha '
        + 'nova. O link vale uma hora e serve uma vez. Confira também a caixa de spam. Se não chegar, '
        + 'a coordenação pode reenviar o seu acesso.',
      /* Só aqui, e para todo e-mail igual: o protótipo não manda e-mail. */
      linkDoPrototipo: `?convite=${linkDoEsqueci(emailPedido)}`,
    };
  }
  if ((rota === '/auth/convite/conferir' || rota === '/auth/convite/concluir')
      && (String(b.convite ?? '') === CONVITE_ESQUECI || String(b.convite ?? '').startsWith(`${CONVITE_ESQUECI}.`))) {
    const doLinkNovo = String(b.convite) !== CONVITE_ESQUECI;
    const pedidoEsqueci = doLinkNovo ? pedidoDoLink(String(b.convite)) : lerEsqueci();
    const u = pedidoEsqueci && !pedidoEsqueci.gasto ? USUARIOS[pedidoEsqueci.email] : null;
    if (!u || !pedidoEsqueci) {
      return new Recusa(410, 'Convite inválido ou vencido. Peça um novo à coordenação.');
    }
    if (rota === '/auth/convite/conferir') {
      return { valido: true, nome: u.fullName, email: pedidoEsqueci.email, motivo: 'esqueci' };
    }
    if (!senhaAceita(b.novaSenha)) return new Recusa(400, FRASE_DA_SENHA);
    if (doLinkNovo) gastarOLink(String(b.convite)); else gravarEsqueci({ ...pedidoEsqueci, gasto: true });
    u.senha = String(b.novaSenha);
    eu = u;
    sessaoVencida = false;
    return { ok: true, token: 'prototipo' };
  }
  if (rota === '/auth/convite/conferir') {
    if (String(b.convite ?? '') !== CONVITE_DEMO || conviteGasto) {
      return new Recusa(410, 'Convite inválido ou vencido. Peça um novo à coordenação.');
    }
    return { valido: true, nome: eu.fullName, email: EMAIL_DEMO };
  }
  if (rota === '/auth/convite/concluir') {
    if (String(b.convite ?? '') !== CONVITE_DEMO || conviteGasto) {
      return new Recusa(410, 'Convite inválido ou vencido. Peça um novo à coordenação.');
    }
    if (!senhaAceita(b.novaSenha)) return new Recusa(400, FRASE_DA_SENHA);
    conviteGasto = true;                 // uma vez só, também aqui
    eu.senha = String(b.novaSenha);
    return { ok: true, token: 'prototipo' };
  }
  if (rota.startsWith('/staff/') && rota.endsWith('/convite')) {
    if (EMAIL_A_CONFIRMAR.has(seg[1])) {
      return new Recusa(400, 'Confirme o e-mail desta pessoa em Confirmar o e-mail antes de enviar o convite.');
    }
    return {
      ok: true,
      expiraEm: new Date(Date.now() + 24 * 3600_000).toISOString(),
      aviso: 'Convite enviado para o e-mail institucional. Vale 24 horas e serve uma vez. '
           + 'No protótipo nenhum e-mail é enviado de verdade.',
    };
  }
  if (rota === '/auth/login') {
    const u = USUARIOS[String(b.email ?? '').toLowerCase().trim()];
    if (!u) return new Recusa(401, 'E-mail ou senha inválidos.');
    if (u.senha !== null && b.password !== u.senha) {
      return new Recusa(401, 'E-mail ou senha inválidos.');
    }
    eu = u;
    sessaoVencida = false;
    return { token: 'prototipo' };
  }
  if (rota === '/auth/logout') return { ok: true };
  /*
   * Só no protótipo: o seletor "Ver como" troca o cargo da sessão de mentira
   * também aqui dentro. Sem isto, a tela mudava de cargo e o servidor de
   * mentira continuava respondendo com o cargo do login — e as áreas
   * restritas devolviam 403 para um cargo que, na tela, podia entrar.
   */
  if (rota === '/prototipo/cargo') {
    /*
     * TROCAR DE CARGO TROCA DE PESSOA.
     *
     * Antes esta linha era `eu.role = ...`: o cargo mudava e a PESSOA ficava.
     * O §6 do documento já listava isso como lição — "qualquer verificação de
     * autoria no mock valia para todos os cargos, e a demonstração mentia
     * justamente sobre a política mais estreita do sistema" — e a linha
     * continuava aqui. O preço apareceu na fase 79: a cobrança de relato é do
     * Mário (`u1`), o protótipo abre como Marcelo (`u0`), e "Falta o seu
     * relato" NUNCA aparecia para quem escolhia "Ver como: educador". A tela
     * existia, o servidor respondia, e a demonstração escondia a entrega.
     *
     * Pior: `eu` é uma referência para dentro do `USUARIOS`, então a
     * atribuição corrompia o cargo da conta do Marcelo pelo resto da sessão —
     * depois de "ver como educador", a conta dele ERA educador.
     *
     * A coordenação é a exceção, e é de propósito: é o cargo do Marcelo, e o
     * protótipo é aberto no nome dele. Nos outros ele vê com os olhos de
     * outra pessoa, e o nome no alto da tela diz de quem são os olhos.
     */
    const alvo = String(b.role ?? eu.role);
    const pessoa = PESSOA_DO_CARGO[alvo];
    if (pessoa) eu = pessoa;
    cofreLiberado = false;   // trocar de cargo fecha o cofre: a porta é por pessoa.
    return { ok: true, id: eu.id, fullName: eu.fullName, role: eu.role, todasAsCasas: TODAS_AS_CASAS.has(eu.id),
             profissao: profissaoDe(eu.id, eu.role),
             email: Object.keys(USUARIOS).find((e) => USUARIOS[e].id === eu.id) };
  }
  if (rota === '/auth/password') {
    if (!senhaAceita(b.novaSenha)) return new Recusa(400, FRASE_DA_SENHA);
    // Vale enquanto a página estiver aberta: a partir daqui a conta pede senha.
    eu.senha = String(b.novaSenha ?? '');
    return { ok: true, aviso: 'Senha criada. No protótipo ela vale só nesta janela.' };
  }
  if (rota === '/users/me') {
    return {
      id: eu.id, email: Object.keys(USUARIOS).find((e) => USUARIOS[e].id === eu.id),
      fullName: eu.fullName, role: eu.role,
      mustChangePassword: false, semSenha: eu.senha === null,
      /* A Subgerência não tem casa de trabalho (1634), e quem atende todas as casas
         por função (Gestor Geral, Enfermagem, Líder Noturno Geral) também não: como no
         servidor, o vínculo de casa é de quem trabalha numa casa (fase 315). */
      assignments: TODAS_AS_CASAS.has(eu.id) || ['gestor_geral', 'enfermagem', 'lider_noturno_geral'].includes(eu.role)
        ? [] : [{ code: CASA.code, name: CASA.name, role: eu.role }],
      todasAsCasas: TODAS_AS_CASAS.has(eu.id),
      profissao: profissaoDe(eu.id, eu.role),
      liderDaPortaria: eu.role === 'portaria' && LIDER_DA_PORTARIA.has(eu.id),
    };
  }
  /*
   * AS CASAS DO ALCANCE (fase 98). Devolvia SEMPRE uma só, e por isso o
   * seletor de casas do Gestor Geral nascia com um cartão — a entrega ficava
   * invisível no protótipo, que é a armadilha da §6.14. Quem é transversal
   * (gestor, enfermagem) enxerga as oito, como no servidor.
   */
  if (rota === '/houses') {
    return ['gestor_geral', 'enfermagem'].includes(eu.role) || TODAS_AS_CASAS.has(eu.id) ? CASAS : [CASA];
  }
  /**
   * `GET /houses/directory` no formato do servidor: código, nome, tipo e se é
   * a casa da pessoa. O mock devolvia `CASAS` cru (id/code/name/kind), e a
   * tela lê `codigo`/`nome`/`propria` — a lista aparecia sem nome nenhum.
   */
  if (rota === '/houses/directory') {
    return CASAS.map((c) => ({
      id: c.id, codigo: c.code, nome: c.name, tipo: c.kind, propria: c.id === CASA.id,
    }));
  }
  if (rota.startsWith('/houses/') && rota.endsWith('/occupancy')) {
    const ocupadas = todosKids().length;
    return {
      capacidade: LIMITE.valor, ocupadas, vagas: Math.max(0, LIMITE.valor - ocupadas),
      acimaDoLimite: ocupadas > LIMITE.valor,
      podeAlterar: ['coordenador', 'gestor_geral'].includes(eu.role),
    };
  }
  /*
   * O LIMITE DA UNIDADE — motivo obrigatório, e a mudança não some.
   *
   * As oito casas nascem com 20, que é o número praticado, e até 01/09/2026
   * não havia por onde mudar: a tarja "acima do limite" da admissão apontava
   * para um teto que ninguém conseguia corrigir.
   */
  if (rota.startsWith('/houses/') && rota.endsWith('/capacity-history')
      && metodo === 'GET') {
    return MUDANCAS_DE_LIMITE;
  }
  if (rota.startsWith('/houses/') && rota.endsWith('/capacity') && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403,
        'Somente a coordenação da casa e o Gestor Geral alteram o limite.');
    }
    const nova = Number(b.capacidade);
    if (!Number.isInteger(nova) || nova < 1 || nova > 60) {
      return new Recusa(400, 'O limite precisa estar entre 1 e 60.');
    }
    if (nova === LIMITE.valor) return new Recusa(400, 'O limite informado já é o atual.');
    if (String(b.motivo ?? '').trim().length < 15) {
      return new Recusa(400,
        'Descreva o motivo da mudança de limite (mínimo 15 caracteres).');
    }
    const anterior = LIMITE.valor;
    MUDANCAS_DE_LIMITE.unshift({ de: anterior, para: nova,
      motivo: String(b.motivo).trim(), autor: eu.fullName, em: new Date().toISOString() });
    LIMITE.valor = nova;
    return { capacidade: nova, anterior,
      aviso: `Limite da unidade alterado de ${anterior} para ${nova}. A mudança fica `
        + 'registrada com o seu nome.' };
  }

  /*
   * O HORÁRIO DOS TURNOS DA CASA (fase 159) — o mesmo contrato do servidor.
   *
   * A mudança vale a partir de AMANHÃ, e a demonstração é sempre de hoje: por
   * isso o horário de hoje continua o padrão, e o cartão mostra "a partir de
   * amanhã" com o que foi gravado. É o que o servidor faz, e não um atalho.
   */
  /* A FOLHA DA NOITE (fase 357): o mesmo contrato e a mesma regra do servidor. */
  if (/^\/houses\/[^/]+\/folha-da-noite$/.test(rota)) {
    const folha = () => {
      const f = FOLHA_DA_NOITE[0];
      return {
        versao: f?.id ?? null, telefones: f?.telefones ?? [], orientacoes: f?.orientacoes ?? [],
        escritaPor: f?.por ?? null, escritaEm: f?.em ?? null, versoes: FOLHA_DA_NOITE.length,
        podeEscrever: podeEscreverAFolhaDaNoite(eu.role),
      };
    };
    if (metodo === 'GET') return folha();
    if (metodo === 'POST') {
      if (!podeEscreverAFolhaDaNoite(eu.role)) {
        return new Recusa(403, 'A folha da noite é escrita pela equipe técnica e pela coordenação da casa, e pela Subgerência.');
      }
      const falta = oQueFaltaNaFolhaDaNoite(b.telefones, b.orientacoes);
      if (falta) return new Recusa(400, falta);
      if ((b.versao ?? null) !== (FOLHA_DA_NOITE[0]?.id ?? null)) {
        return new Recusa(409, 'Outra pessoa gravou a folha da noite antes de você. Feche, abra de novo e escreva por cima da versão nova.');
      }
      const limpa = folhaDaNoiteLimpa(b.telefones, b.orientacoes);
      FOLHA_DA_NOITE.unshift({ ...limpa, id: `fn-${cfg.casa.code}-${FOLHA_DA_NOITE.length + 1}`, por: eu.fullName, em: new Date().toISOString() });
      return { ...folha(), aviso: 'Folha da noite gravada. A versão de antes fica guardada.' };
    }
  }
  if (/^\/houses\/[^/]+\/turnos$/.test(rota) && metodo === 'GET') {
    const ultima = HORARIOS_DA_CASA[0];
    const turno = (de: string, ate: string) => ({
      diurno: { de, ate }, noturno: { de: somaMinutosMock(ate, 1), ate: somaMinutosMock(de, -1) } });
    return {
      hoje: turno(INICIO_DO_DIURNO, somaMinutosMock(INICIO_DO_NOTURNO, -1)),
      amanha: ultima ? { ...turno(ultima.diurno.de, ultima.diurno.ate), desde: ultima.desde } : null,
      agora: { dia: HOJE, turno: periodoDaHora(horaDaTurnoNaInstituicao(new Date())) },
      podeMudar: ['coordenador', 'lider_diurno', 'equipe_tecnica'].includes(eu.role),
      historico: HORARIOS_DA_CASA,
      aviso: 'A mudança vale a partir do dia seguinte. As ATAs que já passaram '
        + 'continuam com o horário que tinham.',
    };
  }
  if (/^\/houses\/[^/]+\/turnos$/.test(rota) && metodo === 'POST') {
    if (!['coordenador', 'lider_diurno', 'equipe_tecnica'].includes(eu.role)) {
      return new Recusa(403,
        'O horário dos turnos é definido pela coordenação, pela equipe técnica ou pelo Líder Diurno da casa.');
    }
    const de = String(b.diurnoDe ?? ''); const ate = String(b.diurnoAte ?? '');
    const hora = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!hora.test(de) || !hora.test(ate)) {
      return new Recusa(400, 'Informe o início e o fim do diurno como 08:00 e 20:00.');
    }
    if (!(de > '00:00' && de < ate && ate < '23:59')) {
      return new Recusa(400, 'O diurno precisa começar depois da meia-noite e terminar antes das 23:59, '
        + 'e o início vem antes do fim. O noturno é o resto do dia.');
    }
    const desde = new Date(new Date(isoNaInstituicao(HOJE)).getTime() + 86400_000)
      .toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    HORARIOS_DA_CASA.unshift({ diurno: { de, ate }, desde,
      motivo: String(b.motivo ?? '').trim() || null, autor: eu.fullName, em: new Date().toISOString() });
    return { vigenteDesde: desde,
      aviso: `Horário gravado. Vale a partir de ${desde.split('-').reverse().join('/')}: diurno das ${de} `
        + `às ${ate}, noturno das ${somaMinutosMock(ate, 1)} às ${somaMinutosMock(de, -1)}.` };
  }

  // ---- relatos independentes (§12.2)
  /*
   * As sete opções vêm do SERVIDOR, e é por isso que a tela não inventa a
   * lista: "presenciei integralmente" e "soube depois" não são a mesma frase,
   * e num caso de proteção a diferença entre elas é o dado.
   */
  if (rota === '/statements/options') return OPCOES_TESTEMUNHO;
  /*
   * AS COBRANÇAS DE RELATO (1000).
   *
   * O servidor de mentira responde o que o servidor responde: a cobrança é do
   * educador que estava no turno, e some quando ele escreve — inclusive quando
   * o que ele escreve é "Não presenciei".
   */
  if (rota === '/statements/requests') {
    return COBRANCAS
      .filter((k) => k.userId === eu.id && !k.respondida)
      .map((k) => ({
        id: k.id, casaId: CASA.id, contexto: 'ocorrencia',
        entidade: 'incident', entidadeId: k.incidentId,
        pergunta: k.pergunta, abertaEm: k.abertaEm,
      }));
  }
  if (seg[0] === 'statements' && seg[1] === 'requests' && seg[2] === 'incident') {
    if (!['equipe_tecnica', 'coordenador', 'lider_diurno', 'lider_noturno_geral',
          'gestor_geral'].includes(eu.role)) {
      throw new ErroApi(403, 'Só quem organiza o turno vê quem ainda não relatou.');
    }
    return COBRANCAS.filter((k) => k.incidentId === seg[3]).map((k) => ({
      userId: k.userId, quem: k.quem, respondeu: k.respondida,
      quando: k.respondida ? k.abertaEm : null, origem: k.origem,
    }));
  }

  if (rota === '/statements' && metodo === 'POST') {
    const op = OPCOES_TESTEMUNHO.find((o) => o.code === String(b.witness ?? ''));
    if (!op) {
      return new Recusa(400, 'Informe como você participou do fato: '
        + OPCOES_TESTEMUNHO.map((o) => o.label).join('; ') + '.');
    }
    // "Sem informação adicional" é resposta legítima e dispensa texto. As
    // demais afirmam algo sobre um fato e precisam dizer o quê.
    if (op.code !== 'sem_informacao_adicional' && String(b.body ?? '').trim().length < 10) {
      return new Recusa(400, 'Escreva o que você viu: o fato, o horário e o que foi feito.');
    }
    RELATOS.push({
      id: uid(), entity: String(b.entity ?? ''), entityId: String(b.entityId ?? ''),
      autor: eu.fullName, autorId: eu.id, testemunho: op.label, codigoTestemunho: op.code,
      relato: String(b.body ?? ''), restrito: b.restrito === true,
      quando: String(b.happenedAt ?? new Date().toISOString()),
      /* Sem isto, o relato escrito na demonstração não chegaria ao perfil da
         criança, e o bloco da fase 128 diria que não há nada escrito sobre ela
         um segundo depois de alguém escrever. */
      personId: b.personId ? String(b.personId) : null,
    });
    return { ok: true,
      aviso: 'Relato registrado com o seu nome. Ninguém edita o relato de ninguém — se '
        + 'precisar corrigir, escreva outro ao lado.' };
  }

  if (rota === '/statements' && metodo === 'GET') {
    return relatosDe(String(q.get('entity') ?? ''), String(q.get('entityId') ?? ''));
  }

  /*
   * `GET /statements/person/:personId` — o que se escreveu SOBRE ela (fase 128).
   *
   * A decisão de 20/09 desenha isto: quem ALCANÇA lê o texto; quem não alcança
   * recebe a CONTAGEM, e nada mais. Aqui o recorte é em TypeScript porque não há
   * banco; no servidor de verdade é a policy `st_select` que o faz, por
   * `app_pode_ler_relato`. O perímetro é o mesmo de propósito — mock que
   * responde diferente do servidor é a regra 14 ao contrário, e já custou seis
   * defeitos de uma vez.
   */
  if (seg[0] === 'statements' && seg[1] === 'person' && metodo === 'GET') {
    const pessoa = todosKids().find((k) => k.id === seg[2]);
    if (!pessoa) return new Recusa(404, 'Criança não encontrada.');
    const dela = RELATOS.filter((r) => r.personId === seg[2]);
    const alcanca = (r: RelatoMock) =>
      r.autorId === eu.id
      || ['equipe_tecnica', 'coordenador', 'lider_diurno', 'lider_noturno_geral'].includes(eu.role)
      || !r.restrito;
    const meus = dela.filter(alcanca);
    const restritos = dela.length - meus.length;
    return {
      acolhidoId: pessoa.id,
      nome: pessoa.nome,
      relatos: meus
        .slice()
        .sort((a, b2) => b2.quando.localeCompare(a.quando))
        .map((r) => ({
          id: r.id, contexto: r.entity === 'incident' ? 'ocorrencia' : r.entity,
          entidade: r.entity, entidadeId: r.entityId,
          autor: r.autor, meu: r.autorId === eu.id,
          testemunho: r.testemunho, codigoTestemunho: r.codigoTestemunho,
          relato: r.relato, restrito: r.restrito, quando: r.quando,
        })),
      /* NÚMERO, e só. Nem data, nem autor, nem trecho. */
      restritos,
      /*
       * AS PORTAS OPACAS (fase 136) — *"gestor abrir o que quiser"*.
       *
       * Só para o Gestor Geral, como a `app_relatos_restritos_para_abrir`: para
       * os outros cargos a lista volta vazia, porque ou eles já leem o relato
       * acima, ou não alcançam a criança. Ordem pelo ID, e não pela data — no
       * servidor é `ORDER BY s.id` pela mesma razão: ordenar por data entregaria
       * a cronologia dos relatos sem abrir nenhum, e cronologia já é narrativa.
       */
      paraAbrir: eu.role === 'gestor_geral'
        ? dela.filter((r) => r.restrito && r.autorId !== eu.id)
            .slice().sort((a, b2) => a.id.localeCompare(b2.id))
            .map((r, i) => ({ ordem: i + 1, id: r.id }))
        : [],
      nota: restritos
        ? (restritos === 1
            ? 'Existe 1 relato em área restrita sobre esta criança. '
            : `Existem ${restritos} relatos em área restrita sobre esta criança. `)
          + 'Abrir exige finalidade escrita, e o acesso fica registrado com o seu nome.'
        : 'Todos os relatos que existem sobre esta criança estão nesta lista.',
    };
  }

  /**
   * `POST /statements/:id/exceptional-read` — a leitura excepcional (§26.2 #29).
   *
   * A rota existia no servidor desde a 0300 e **nunca teve quem a chamasse**; o
   * servidor de mentira nem a atendia. As recusas são as de lá, e por inteiro: só
   * o Gestor Geral, finalidade de quinze caracteres, e **o registro acontece
   * antes de o conteúdo ser devolvido** — sem isso a demonstração ensinaria que
   * abrir é grátis.
   */
  if (seg[0] === 'statements' && seg[2] === 'exceptional-read' && metodo === 'POST') {
    const r = RELATOS.find((x) => x.id === seg[1]);
    if (!r) return new Recusa(404, 'Relato não encontrado.');
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 15) {
      return new Recusa(400, 'Descreva a finalidade da leitura (mínimo 15 caracteres). Ela fica '
        + 'registrada junto com o acesso.');
    }
    if (eu.role !== 'gestor_geral') {
      return new Recusa(403, 'Narrativa pessoal não é dado de gestão. A leitura lado a lado cabe '
        + 'à equipe técnica e à coordenação.');
    }
    /* O REGISTRO ANTES DO CONTEÚDO, como no banco (a 0300 insere o
       `audit_event` e só então faz o `RETURN QUERY`). A ação é a do vocabulário
       do kernel, palavra por palavra — `statement.read_exceptional` —, senão a
       tela da auditoria mostraria um código que o servidor nunca escreve. */
    /* `personId` é opcional no relato (há relato de fato, sem criança nomeada);
       a auditoria da demonstração é por criança, então sem criança não há onde
       pendurar a linha — e a leitura continua acontecendo. */
    if (r.personId) (AUDITORIA[r.personId] ??= []).unshift({
      id: uid(), acao: 'Leitura excepcional de relato, com finalidade escrita',
      codigo: 'statement.read_exceptional', quando: new Date().toISOString(),
      por: eu.fullName, finalidade, detalhe: { restrito: r.restrito },
    });

    return { id: r.id, relato: r.relato, testemunho: r.testemunho, quando: r.quando,
      finalidadeRegistrada: finalidade,
      aviso: 'Leitura excepcional registrada em auditoria, com a finalidade informada.' };
  }

  // ---- avisos (§19): a caixa do escalonamento
  /*
   * O protótipo mostra a caixa com o que o sistema escalaria num dia comum da
   * casa: a ATA fechada com pendência, a dose sem confirmação, a ocorrência
   * crítica aguardando análise e a falha do Drive na terceira tentativa. É
   * assim que o educador descobre que "avisa a técnica na hora" tem endereço.
   */
  /* O aviso no celular (fase 189): no protótipo nenhum aviso sai, e a folha diz isso. */
  if (rota === '/avisos-no-celular/chave') return { ligado: false, chave: null, prototipo: true };
  /* A ACOLHE+AI (fase 192): no protótipo não há modelo, e ela responde pelo guia,
     como na instalação sem a chave. As sugestões funcionam de verdade, em memória. */
  /* O ROTEIRO DO ENSAIO (fase 193): o `ensaio:uso` põe em `window` as respostas
     que um modelo daria, para percorrer no navegador o laço inteiro (ler a
     tela, pedir licença, preencher, fazer a conta, montar a tabela). Quem abre
     o protótipo não tem roteiro, e continua no modo guia. */
  const roteiro = (globalThis as { __ACOLHE_ROTEIRO__?: unknown[] }).__ACOLHE_ROTEIRO__;
  if (rota === '/assistente/estado') return { ligada: Array.isArray(roteiro), nome: 'Acolhe+AI', prototipo: true };
  if (rota === '/assistente/conversa' || rota === '/assistente/conversa/aos-poucos') {
    /* O ensaio finge a máquina da Acolhe+AI fora do ar (fase 240). */
    if ((globalThis as { __ACOLHE_FORA__?: boolean }).__ACOLHE_FORA__) {
      throw new Recusa(503, 'O computador da Acolhe+AI não está respondendo. Avise a TI.');
    }
    if (Array.isArray(roteiro) && roteiro.length) {
      const g = globalThis as { __ACOLHE_PEDIDOS__?: unknown[] };
      (g.__ACOLHE_PEDIDOS__ ??= []).push(b.mensagens);
      return { conteudo: roteiro.shift(), parada: 'end_turn', guardar: true };
    }
    throw new Recusa(503, 'A Acolhe+AI ainda não foi ligada nesta instalação: ela responde só pelo guia.');
  }
  if (rota === '/assistente/preparado' || rota === '/assistente/licenca' || rota === '/assistente/tabela') return { ok: true };
  /* AS PALAVRAS QUE A EQUIPE ENSINA (fase 244), em memória: no protótipo ficam na
     casa em que foram ensinadas; no sistema de verdade, a aprovada vale para as oito. */
  if (rota.startsWith('/assistente/palavras')) {
    const decide = eu.role === 'coordenador' || eu.role === 'gestor_geral';
    const situacao = (w: typeof PALAVRAS_ENSINADAS[number]) => w.decisoes.at(-1)?.decisao ?? 'esperando';
    const linha = (w: typeof PALAVRAS_ENSINADAS[number]) => ({ id: w.id, diz: w.diz, querDizer: w.querDizer,
      criadaEm: w.criadaEm, autor: w.autor, cargo: w.cargo, situacao: situacao(w),
      motivo: w.decisoes.at(-1)?.motivo ?? null, decididaPor: w.decisoes.at(-1)?.por ?? null });
    const m = /^\/assistente\/palavras\/([^/]+)\/decisao$/.exec(rota);
    if (m && metodo === 'POST') {
      const w = PALAVRAS_ENSINADAS.find((x) => x.id === m[1]);
      if (!w || !decide) throw new Recusa(404, 'Esta palavra não está entre as que você decide.');
      const d = b.decisao === 'aprovar' ? 'aprovada' : b.decisao === 'recusar' ? 'recusada' : b.decisao === 'retirar' ? 'retirada' : null;
      if (!d) throw new Recusa(400, 'Diga se aprova, recusa ou retira a palavra.');
      const motivo = String(b.motivo ?? '').trim();
      if (d !== 'aprovada' && motivo.length < 3) throw new Recusa(400, 'Escreva o motivo, para quem ensinou saber.');
      if (d !== 'retirada' && w.decisoes.length) throw new Recusa(409, 'Esta palavra já foi decidida.');
      if (d === 'retirada' && situacao(w) !== 'aprovada') throw new Recusa(409, 'Só se retira palavra aprovada.');
      w.decisoes.push({ decisao: d, motivo: motivo || null, por: eu.fullName });
      return { id: w.id, situacao: d };
    }
    if (rota === '/assistente/palavras' && metodo === 'POST') {
      const diz = String(b.diz ?? '').trim().replace(/\s+/g, ' ');
      const querDizer = String(b.querDizer ?? '').trim().replace(/\s+/g, ' ');
      if (diz.length < 2 || diz.length > 60) throw new Recusa(400, 'Escreva a palavra ou o jeito de dizer, com até 60 letras.');
      if (querDizer.length < 2 || querDizer.length > 160) throw new Recusa(400, 'Escreva o que ela quer dizer, com até 160 letras.');
      const nova = { id: `pal${PALAVRAS_ENSINADAS.length + 1}`, diz, querDizer, criadaEm: new Date().toISOString(),
        autor: eu.fullName, cargo: eu.role, autorId: eu.id, decisoes: [] as { decisao: string; motivo: string | null; por: string }[] };
      PALAVRAS_ENSINADAS.unshift(nova);
      return { id: nova.id, criadaEm: nova.criadaEm, situacao: 'esperando' };
    }
    if (rota === '/assistente/palavras') {
      return {
        aprovadas: PALAVRAS_ENSINADAS.filter((w) => situacao(w) === 'aprovada').map((w) => ({ diz: w.diz, querDizer: w.querDizer })),
        decide,
        minhas: PALAVRAS_ENSINADAS.filter((w) => w.autorId === eu.id).map(linha),
        paraDecidir: decide ? PALAVRAS_ENSINADAS.map(linha) : [],
      };
    }
  }
  if (rota === '/assistente/sugestoes' && metodo === 'POST') {
    const texto = String(b.texto ?? '').trim();
    if (texto.length < 10) return new Recusa(400, 'Escreva a sugestão com pelo menos dez letras.');
    const nova = { id: `sug${SUGESTOES.length + 1}`, texto, tela: b.tela ? String(b.tela) : null,
      criadaEm: new Date().toISOString(), casa: 'Casa 03 (piloto)', autor: eu.fullName, cargo: eu.role, autorId: eu.id };
    SUGESTOES.unshift(nova);
    return { id: nova.id, criadaEm: nova.criadaEm };
  }
  if (rota === '/assistente/sugestoes') {
    const leTodas = ['coordenador', 'gestor_geral', 'admin_tecnico'].includes(eu.role);
    return SUGESTOES.filter((x) => leTodas || x.autorId === eu.id);
  }
  if (rota === '/avisos-no-celular/estado') return { ligado: false };
  if (rota === '/avisos-no-celular/desligar') return { ligado: false, desligado: false };
  if (rota === '/notifications/count') {
    return { naoLidas: AVISOS.filter((a) => !a.lida).length,
             tituloSeguro: 'Há uma pendência na Rede Acolher' };
  }
  if (rota === '/notifications' && metodo === 'GET') {
    const so = q.get('unread') === 'true';
    return AVISOS.filter((a) => !so || !a.lida);
  }
  if (seg[0] === 'notifications' && seg[2] === 'read' && metodo === 'POST') {
    const a = AVISOS.find((x) => x.id === seg[1]);
    if (!a) return new Recusa(404, 'Aviso não encontrado.');
    a.lida = true; return { ok: true };
  }
  if (seg[0] === 'notifications' && seg[2] === 'acknowledge' && metodo === 'POST') {
    const a = AVISOS.find((x) => x.id === seg[1]);
    if (!a) return new Recusa(404, 'Aviso não encontrado.');
    a.lida = true; a.ciente = true; return { ok: true };
  }

  // ---- equipe
  /**
   * `GET /staff` no formato do servidor — em PORTUGUÊS.
   *
   * O mock devolvia `fullName`, `role`, `active` e `houses`, e a tela lê
   * `nome`, `cargo`, `setor`, `casa` e `ativo`. O resultado no protótipo era a
   * equipe inteira aparecendo como DESATIVADA, sem setor e com "0 pessoas" em
   * cada função — e ninguém tinha notado, porque a tela não quebra: ela mente
   * baixinho.
   */
  /*
   * OS APARELHOS INSTITUCIONAIS (§11.7, pendência #7).
   *
   * O aparelho é uma CREDENCIAL: o código nasce no registro, aparece UMA vez,
   * e o sistema guarda só a impressão digital dele. Aqui, na demonstração, o
   * "código" é fictício e nada é conferido contra ele — o que a folha precisa
   * ensaiar é o gesto: registrar, anotar o código na hora, e revogar com
   * motivo sem apagar o histórico.
   */
  if (rota === '/devices' && metodo === 'GET') {
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'O cadastro de aparelhos é da coordenação.');
    }
    return APARELHOS;
  }
  if (rota === '/devices' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'O registro de aparelhos é da coordenação.');
    }
    const institucional = !b.houseId;
    if (institucional && eu.role !== 'gestor_geral') {
      return new Recusa(403,
        'O aparelho da instituição, o que vale nas oito casas, é registrado pelo Gestor '
        + 'Geral. A coordenação registra aparelhos da própria casa, informando a casa.');
    }
    const rotulo = String(b.rotulo ?? '').trim();
    if (rotulo.length < 3) {
      return new Recusa(400,
        'Dê um nome ao aparelho, algo que a equipe reconheça na prateleira.');
    }
    if (APARELHOS.some((a) => a.ativo && a.rotulo === rotulo)) {
      return new Recusa(400, 'Já existe um aparelho com este nome nesta casa.');
    }
    const id = uid();
    APARELHOS.unshift({
      id, rotulo, ativo: true,
      escopo: institucional ? 'instituicao' : 'casa',
      registradoEm: new Date().toISOString(),
      revogadoEm: null, motivoRevogacao: null, ultimoUso: null,
    });
    return {
      id, rotulo, escopo: institucional ? 'instituicao' : 'casa',
      // Fictício de propósito, e com o formato do de verdade: quem ensaia
      // precisa ver que é longo o bastante para não ser digitado de cabeça.
      token: `demo-${uid()}${uid()}`.replace(/-/g, '').slice(0, 40),
      aviso: 'Guarde este código no aparelho agora: ele é mostrado uma única vez. O sistema '
        + 'conserva apenas a impressão digital dele — se perder, registre outro aparelho e '
        + 'revogue este.',
    };
  }
  if (seg[0] === 'devices' && seg[2] === 'revoke' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'A revogação de aparelhos é da coordenação.');
    }
    const alvo = APARELHOS.find((a) => a.id === seg[1]);
    if (!alvo) return new Recusa(404, 'Aparelho não encontrado.');
    // Revogado NÃO some da lista: as doses que ele confirmou continuam
    // rastreáveis, e apagá-lo transformaria cada uma num aparelho desconhecido.
    alvo.ativo = false;
    alvo.revogadoEm = new Date().toISOString();
    alvo.motivoRevogacao = String(b.motivo ?? '').trim() || null;
    return { ok: true,
      aviso: 'Aparelho revogado. O registro permanece: as confirmações feitas por ele '
        + 'continuam rastreáveis.' };
  }

  /*
   * SINCRONIZAÇÃO (§17).
   *
   * A demonstração começa com UM conflito em aberto, e ele é o caso real que a
   * regra do §17.4 existe para tratar: a mesma dose confirmada duas vezes —
   * uma pelo tablet que estava sem sinal e subiu depois, outra pelo aparelho
   * que tinha rede. Nenhuma das duas está "errada"; o que resolve é a frase
   * que a equipe escreve, e é ela que fica ao lado das duas versões.
   */
  /*
   * A SAÚDE DA IMPLANTAÇÃO (fase 185). A regra é a MESMA do servidor
   * (`implantacao.regra.ts`); o que é de demonstração são os instantes: o
   * relógio rodou às 5h, o aviso de meia hora há poucos minutos, o backup de
   * madrugada, um e-mail que falhou anteontem, e a restauração conferida há
   * quarenta dias, para a tela mostrar o que é ATENÇÃO.
   */
  /*
   * O QUE MUDOU DESDE O MEU ÚLTIMO PLANTÃO (fase 186). Na demonstração, o
   * último plantão de todo mundo terminou ontem às 20h; o que se passou desde
   * então é fixo e fictício: uma ocorrência, a ATA da noite e dois remédios.
   * O servidor lê pelo cargo de quem pergunta; aqui, o gestor fica de fora
   * como lá.
   */
  /*
   * OS NÚMEROS DE UMA CRIANÇA (fase 221), como `NumerosDaCriancaService`: o que
   * o protótipo guarda (remédio em uso, as doses de hoje, a internação, a
   * convivência, a saída pelo portão, as conquistas e as fotos marcadas) e, para
   * os trinta dias que o protótipo não viveu, uma conta fictícia fixa por
   * criança. Internação e PIA seguem o cargo, como no servidor: `null`, e não zero.
   */
  if (seg[0] === 'reports' && seg[1] === 'acolhido' && seg[3] === 'numeros' && metodo === 'GET') {
    const k = kid(seg[2]);
    if (!k) return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const entre = (de: string, ate: string) =>
      Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);
    const ep = (k.episodios ?? []).find((e: any) => !e.ended_at) ?? null;
    /* A criança cadastrada no protótipo não tem episódio semeado: o acolhimento
       começa no dia da ficha da chegada (fase 253), e não sete meses atrás. */
    const acolhidaDesde = ep?.started_at ?? ACOLHIMENTOS[k.id]?.ingressoEm ?? '2026-02-28';
    const casaDesde = '2026-02-28' > acolhidaDesde ? '2026-02-28' : acolhidaDesde;
    const semente = [...String(k.id)].reduce((t, c) => t + c.charCodeAt(0), 0);
    const deHoje = DOSES.filter((d) => d.personId === k.id);
    const emUso = ESQUEMAS.filter((e) => e.acolhido.id === k.id && e.status === 'ativa').length;
    const base = emUso ? 28 * emUso : 0;
    const fora = emUso ? semente % 3 : 0;
    const naoDadas = emUso ? semente % 2 : 0;
    const noHorario = base - fora - naoDadas + deHoje.filter((d) => d.estado === 'administrado_no_horario').length;
    const daCasa = (x: string) => x >= emDias(-30).slice(0, 10);
    return {
      geral: {
        acolhidaDesde, diasNoAcolhimento: entre(acolhidaDesde, HOJE), episodio: ep?.number ?? 1,
        episodios: (k.episodios ?? []).length || 1, casaDesde, diasNaCasa: entre(casaDesde, HOJE),
        casasNesteAcolhimento: 1,
        /* Como o servidor: quem lê o PIA recebe a data dele, e a criança cadastrada
           nesta demonstração ainda não tem PIA anexado (fase 253). */
        pia: ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)
          ? (ehNova(k)
              ? (() => { const vence = DOSSIE_DOCS.filter((d) => d.personId === k.id && d.chave === 'pia' && d.validoAte)
                    .map((d) => d.validoAte!).sort().pop() ?? null;
                  return { vence, dias: vence ? entre(HOJE, vence) : null }; })()
              : (() => { const vence = emDias(40 + (semente % 90) - 30).slice(0, 10); return { vence, dias: entre(HOJE, vence) }; })())
          : null,
      },
      saude: {
        remediosEmUso: emUso,
        doses30: { previstas: base + deHoje.filter((d) => !d.pendente).length, noHorario, foraDoHorario: fora,
                   naoDadas, semConfirmacao: 0, ausente: 0 },
        /* Do histórico de saúde da criança (fase 226), como o servidor conta. */
        atendimentos90: ATENDIMENTOS.filter((x) => x.personId === k.id && x.quando >= emDias(-90)).length,
        ultimoAtendimento: (() => {
          const x = ATENDIMENTOS.filter((y) => y.personId === k.id && y.quando <= new Date().toISOString())
            .sort((p, q2) => q2.quando.localeCompare(p.quando))[0];
          return x ? { dia: x.quando.slice(0, 10), tipo: x.tipo } : null;
        })(),
        proximoRetorno: ATENDIMENTOS.filter((x) => x.personId === k.id && x.retornoEm && x.retornoEm >= HOJE)
          .map((x) => x.retornoEm!).sort()[0] ?? null,
        internacoes: ['equipe_tecnica', 'coordenador', 'gestor_geral', 'lider_diurno', 'lider_noturno_geral', 'enfermagem', 'educador'].includes(eu.role)
          ? (() => {
              const minhas = INTERNACOES.filter((i) => i.acolhidoId === k.id);
              return { total: minhas.length, agora: minhas.some((i) => !i.ate),
                       ultima: minhas.map((i) => i.desde.slice(0, 10)).sort().pop() ?? null };
            })()
          : null,
      },
      familia: {
        convivencias90: CONVIVENCIAS.filter((c) => c.personId === k.id && c.saiuEm >= emDias(-90)).length,
        comAFamiliaAgora: CONVIVENCIAS.some((c) => c.personId === k.id && c.status !== 'encerrada' && !c.voltouEm),
        saidas30: SAIDAS_PORTAO.filter((x) => x.personId === k.id && daCasa(x.saiuEm)).length,
      },
      vida: {
        conquistas: MARCOS.filter((m) => m.acolhidoId === k.id).length,
        ultimaConquista: (() => {
          const m = MARCOS.filter((x) => x.acolhidoId === k.id).sort((a, b) => b.quando.localeCompare(a.quando))[0];
          return m ? { dia: m.quando, tipo: m.tipo } : null;
        })(),
        fotosEmQueAparece: MARCAS_FOTO.filter((m) => m.personId === k.id && !m.retirada).length,
      },
    };
  }

  /*
   * O QUE MUDOU DESDE O ÚLTIMO PLANTÃO (fase 186), LIDO DO QUE A CASA REGISTROU (fase 310).
   *
   * Até a 310 esta resposta era escrita à mão: uma ocorrência de Bruno e Kauã às
   * 21h40 que não existia na lista das Ocorrências, linhas da ATA que ninguém
   * escreveu e remédios que a Saúde não tinha. Quem abria o detalhe procurava o
   * registro e não achava. Agora ela sai das mesmas listas que as telas leem:
   * a ocorrência registrada aparece aqui, a linha escrita na ATA aparece aqui.
   * Como o servidor, sem o texto da ocorrência e sem linha restrita.
   */
  if (rota.startsWith('/reports/o-que-mudou') && metodo === 'GET') {
    if (!QUEM_LE_O_QUE_MUDOU.includes(eu.role)) {
      throw new Error('Esta folha é de quem trabalha no plantão da casa.');
    }
    /* Desde o começo do turno anterior, fixo: o "já li" de cada pessoa é guardado por este
       instante, e um começo que andasse a cada pedido reabriria o cartão a toda hora. */
    const desde = ANTERIOR.abre;
    const depois = (iso: string | null | undefined) => !!iso && iso >= desde;
    const SITUACAO: Record<string, string> = {
      aberta: 'aberta', em_acompanhamento: 'em acompanhamento', reaberta: 'reaberta',
      encerrada_operacional: 'encerrada pelo plantão', aguardando_revisao_tecnica: 'esperando a técnica',
      fechada: 'fechada',
    };
    const ocorrencias = OCORRENCIAS.filter((o) => depois(o.quando ?? o.abertaEm))
      .sort((x, y) => (x.quando ?? x.abertaEm).localeCompare(y.quando ?? y.abertaEm))
      .map((o) => {
        const cat = CATEGORIAS_OCORRENCIA.find((c) => c.cod === o.categoria)!;
        return {
          id: o.id,
          rotulo: cat.restrita ? 'Ocorrência de acesso restrito' : cat.label,
          quando: o.quando ?? o.abertaEm, situacao: SITUACAO[o.status] ?? o.status,
          restrita: !!cat.restrita,
          criancas: cat.restrita || !o.personId ? null : (kid(o.personId)?.nome ?? null),
          por: o.abertaPor,
        };
      });
    const a = ATAS.find((x) => x.plantaoId === 's0');
    const linhas = a ? LINHAS_ATA.filter((l) => l.ataId === a.id && !l.restrita) : [];
    const ata = a ? {
      data: ANTERIOR.abre.slice(0, 10), turno: ANTERIOR.turno,
      situacao: a.status === 'fechada' ? 'fechada' : 'ainda aberta',
      fechadaPor: a.fechadaPor ?? null,
      pendencias: a.pendencias?.trim() || null, linhas: linhas.length,
      ultimas: [...linhas].sort((x, y) => y.quando.localeCompare(x.quando)).slice(0, 3)
        .map((l) => ({ quem: l.quem, quando: l.quando, texto: l.texto })),
    } : null;
    const remedios = [
      ...ESQUEMAS.filter((e) => depois(e.assinadaEm) && e.status !== 'rascunho')
        .map((e) => ({ tipo: 'novo' as const, crianca: e.acolhido.nome, medicamento: e.medicamento,
                       dose: e.dose, quando: e.assinadaEm! })),
      ...ESQUEMAS.filter((e) => e.status === 'suspensa' && depois(e.suspensaEm))
        .map((e) => ({ tipo: 'suspenso' as const, crianca: e.acolhido.nome, medicamento: e.medicamento,
                       dose: e.dose, quando: e.suspensaEm! })),
    ].sort((x, y) => x.crianca.localeCompare(y.crianca) || x.quando.localeCompare(y.quando));
    return { desde, base: 'plantao', limitado: false, ocorrencias, ata, remedios };
  }

  if (rota === '/implantacao/saude' && metodo === 'GET') {
    if (!(eu.role === 'gestor_geral' || (eu.role === 'coordenador' && TODAS_AS_CASAS.has(eu.id)))) {
      throw new Error('A saúde da implantação é do Gestor Geral e da Subgerência.');
    }
    const agora = Date.now();
    const antes = (horas: number) => new Date(agora - horas * 3_600_000).toISOString();
    const hora = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }));
    const desdeAs = (h: number) => (hora >= h ? hora - h : hora + 24 - h) + 0.2;
    const ok = (horas: number, falhas7d = 0) => ({
      ultimo: { em: antes(horas), ok: true, detalhe: {} }, ultimoOk: antes(horas), falhas7d });
    const eventos: Record<string, ReturnType<typeof ok>> = {
      relogio: ok(desdeAs(5)),
      fim_do_plantao: ok(0.07),
      backup: ok(desdeAs(2)),
      restauracao: ok(24 * 40),
      email: ok(3, 1),
      base: ok(24 * 3),
      copia_arquivos: ok(0.05),
    };
    return {
      agora: new Date(agora).toISOString(),
      sinais: [
        { cod: 'arquivo_continuo', titulo: 'O arquivo contínuo do banco',
          ...avaliarArquivo({ ligado: true, ultimoArquivado: antes(0.01), ultimaFalha: null, falhas: 0 }, agora) },
        ...TITULOS.map(([cod, titulo]) => ({ cod, titulo, ...avaliar(cod, eventos[cod], agora) })),
        { cod: 'drive', titulo: 'A fila do Drive',
          ...avaliarDrive({ aguardando: 2, falhou: 0, maisAntigoAguardando: antes(1), ultimoEnviado: antes(0.5) }, agora) },
      ],
    };
  }

  if (rota === '/sync/status' && metodo === 'GET') {
    return {
      aplicadas: 12,
      conflitos: CONFLITOS.filter((c) => c.aberto).length,
      ultimaSincronizacao: emHoras(7, 10),
      /* A lista vem do arquivo compartilhado, e não escrita à mão aqui: a
       * versão anterior anunciava `check.confirm`, que o servidor não sabe
       * aplicar, e omitia `activity.acknowledge` e `health.evolution`, que
       * ele sabe. Servidor de mentira que responde melhor (ou pior) que o
       * servidor ensaia um sistema que não existe. */
      tiposSuportados: [...TIPOS_OFFLINE_KINDS],
    };
  }

  /*
   * A CHEGADA DA FILA LOCAL (§17.1).
   *
   * Responde como o servidor responde, e não como a tela gostaria: cada
   * operação recebe um destino, e `podeLimpar` traz SÓ o que foi aplicado.
   * O aparelho apaga por essa lista — se ela viesse cheia por educação, o
   * protótipo ensinaria a equipe a confiar num apagamento que o sistema real
   * não faz (§17.2).
   */
  if (rota === '/sync/push' && metodo === 'POST') {
    const ops: any[] = Array.isArray(b.operacoes) ? b.operacoes : [];
    if (!ops.length) return new Recusa(400, 'Nada a sincronizar.');
    const resultados = ops.map((op) => {
      const tipo = TIPOS_OFFLINE.find((t) => t.kind === op.kind);
      if (!tipo) {
        return { clientOpId: op.clientOpId, status: 'rejeitada', motivo: 'tipo de operação desconhecido' };
      }
      // Fase 168: registro de outra pessoa espera por ela, como no servidor.
      if (op.autorId && op.autorId !== eu.id) {
        return { clientOpId: op.clientOpId, status: 'aguardando_autor',
                 motivo: 'Registrado por outra pessoa neste aparelho. Entra quando ela entrar.' };
      }
      // 0930: confirmação de dose não se guarda sem sinal, em aparelho nenhum.
      if (tipo.foraDaFilaOffline) {
        return { clientOpId: op.clientOpId, status: 'rejeitada',
                 motivo: 'Sem internet não dá para confirmar remédio: a mesma dose poderia ser '
                   + 'confirmada em dois aparelhos. Confirme quando o sinal voltar.' };
      }
      /* A linha da ATA e a ocorrência guardadas sem sinal (fase 358) entram de
         verdade, pela mesma rota da tela; a recusa vira conflito, como no servidor. */
      const comoRota: Record<string, () => unknown> = {
        'ata.note': () => responder(`/shifts/ata/${op.payload?.ataId}/notes`,
          ['shifts', 'ata', String(op.payload?.ataId), 'notes'], new URLSearchParams(),
          { texto: op.payload?.texto, restrita: op.payload?.restrita === true,
            __daFila: true, __quando: op.happenedAt, __clientOpId: op.clientOpId }, 'POST'),
        'incident.open': () => responder('/incidents', ['incidents'], new URLSearchParams(),
          { ...(op.payload ?? {}), __daFila: true, __clientOpId: op.clientOpId }, 'POST'),
      };
      if (comoRota[op.kind]) {
        const res: any = comoRota[op.kind]();
        if (res instanceof Recusa) {
          return { clientOpId: op.clientOpId, status: 'conflito', motivo: res.message };
        }
        return { clientOpId: op.clientOpId, status: res?.duplicada ? 'duplicada' : 'aplicada' };
      }
      return { clientOpId: op.clientOpId, status: 'aplicada' };
    });
    return {
      recebidas: ops.length,
      resultados,
      podeLimpar: resultados.filter((r) => ['aplicada', 'duplicada'].includes(r.status))
        .map((r) => r.clientOpId),
      sincronizadoEm: new Date().toISOString(),
    };
  }
  if (rota.startsWith('/sync/conflicts') && metodo === 'GET') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Os registros sem internet que esperam decisão são vistos pela equipe técnica e pela coordenação.');
    }
    return CONFLITOS.filter((c) => c.aberto).map(({ aberto, ...resto }) => ({
      ...resto,
      aviso: 'As duas versões ficam registradas. Quem conhece o caso escolhe qual vale.',
    }));
  }
  if (seg[0] === 'sync' && seg[1] === 'conflicts' && seg[3] === 'resolve'
      && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403,
        'Somente equipe técnica e coordenação resolvem conflitos de sincronização.');
    }
    const alvo = CONFLITOS.find((c) => c.id === seg[2] && c.aberto);
    if (!alvo) return new Recusa(404, 'Conflito não encontrado ou já resolvido.');
    if (!String(b.decisao ?? '').trim()) {
      return new Recusa(400, 'Descreva a decisão e o motivo.');
    }
    // Resolver é registrar a decisão: nenhuma das duas versões é apagada.
    alvo.aberto = false;
    return { ok: true,
      aviso: 'Decisão registrada. As versões originais permanecem preservadas.' };
  }

  /*
   * O TRABALHO DA EQUIPE (fase 117) — antes do ramo `/staff`, porque
   * `/staff/work` cairia nele por prefixo.
   *
   * O mock recusa pelos MESMOS motivos e com as MESMAS frases do servidor
   * (§6.14): cargo fora da lista, finalidade curta, pessoa e setor juntos.
   * Demonstrar uma tela que aceita tudo é pior do que não demonstrar: quem
   * ensaia com ela aprende uma regra que não existe.
   */
  /* As internações de UMA criança, e os ofícios sobre ela (fase 118). */
  if (seg[0] === 'nursing' && seg[1] === 'hospitalizations' && seg[2] === 'person') {
    return INTERNACOES.filter((i) => i.acolhidoId === seg[3]).map((i) => ({
      id: i.id, hospital: i.hospital, motivo: i.motivo,
      desde: i.desde, ate: i.ate, status: i.status, desfecho: i.desfecho,
      abriu: i.abertaPor, encerrou: i.encerradaPor,
    }));
  }
  if (seg[0] === 'incidents' && seg[1] === 'communications' && seg[2] === 'person') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) return [];
    return COMUNICACOES.filter((c) => c.personId === seg[3]).map((c) => ({
      id: c.id, orgao: ORGAOS_EXTERNOS.find((o) => o.cod === c.orgao)?.label ?? c.orgao,
      destinatarioFuncional: c.destinatarioFuncional, canal: c.canal,
      status: c.status, resumo: c.resumo, quando: c.quando,
      aprovadaEm: c.aprovadaEm, entregueEm: c.entregueEm,
      ocorrenciaId: c.ocorrenciaId, responsavel: c.responsavel,
    }));
  }
  /*
   * O PAINEL DAS OITO CASAS (fase 120).
   *
   * Semeado com OITO casas de verdade, e não com a Casa 03 sozinha: a tela
   * existe para comparar, e um painel de uma casa só não demonstra nada
   * (§6.19). Os números são fictícios e DESIGUAIS de propósito — um painel em
   * que todas as casas têm o mesmo número não mostra o que ele quer ver.
   *
   * E a Casa 03, que é a do protótipo, traz os números das outras telas: quem
   * conferir a tabela de lanches na Cozinha encontra o mesmo total aqui.
   */
  if (rota.startsWith('/reports/metrics')) {
    if (eu.role !== 'gestor_geral') {
      return new Recusa(403,
        'O painel das oito casas é do Gestor Geral, que responde pela instituição.');
    }
    /* A linha DESTA casa sai dos registros dela (fase 226); o `mock.ts` junta a
       linha de cada casa, e a soma é a do que se vê entrando em cada uma. */
    const casas = METRICAS_DAS_CASAS.map((m) => (m.codigo === CASA.code ? { ...m, ...numerosDoMes() } : m));
    const soma = (f: (c: typeof casas[number]) => number) =>
      casas.reduce((t, c) => t + f(c), 0);
    const total: Record<string, number> = { casas: casas.length };
    for (const k of Object.keys(casas[0]) as (keyof typeof casas[number])[]) {
      if (typeof casas[0][k] === 'number') total[k as string] = soma((c) => Number(c[k]));
    }
    return {
      de: emDias(-29, 0, 0).slice(0, 10), ate: HOJE,
      casas, total,
      ressalvas: [
        `${quantos(soma((c) => c.notasSemValor), 'nota fiscal', 'notas fiscais')} sem valor lançado `
        + '(o total gasto é maior do que o número acima até elas terem valor).',
        /* Terceira versão desta frase: ela é reescrita junto do código, porque
           frase de tela que envelhece é frase que mente (fase 139). */
        'O painel conta o conceito do bimestre que a equipe escreveu, com o porquê ao lado: '
        + 'quem está acompanhando o ano e quem não está. Quem acompanha com apoio conta como '
        + 'acompanhando, e o apoio aparece na caixa dele.',
        'O conceito conta no bimestre a que se refere, mesmo lançado depois: o do 3º bimestre '
        + 'lançado em novembro conta no 3º. E conta uma vez por criança, na versão mais recente.',
        'As casas aparecem na ordem do código.',
      ],
    };
  }
  /*
   * O RANKING DAS CASAS (fase 323). Esta cópia conta os registros DESTA casa, como o
   * `app_ranking_das_casas` (reports/1727); o `mock.ts` junta a linha de cada casa e a
   * conta das notas é a do `ranking.regra.ts`, a mesma do servidor. Nenhuma criança sai.
   */
  if (rota === '/reports/ranking' || /^\/reports\/ranking\/[^/]+\/pessoas$/.test(rota)) {
    /* O que cada pessoa registrou pede a finalidade (fase 330), como o servidor. */
    if (rota !== '/reports/ranking' && String(b?.finalidade ?? '').trim().length < FINALIDADE_MINIMA) {
      return new Recusa(400, `Escreva a finalidade desta consulta, com pelo menos ${FINALIDADE_MINIMA} letras. Ela fica registrada com o seu nome.`);
    }
    if (!(eu.role === 'gestor_geral' || (eu.role === 'coordenador' && TODAS_AS_CASAS.has(eu.id)))) {
      return new Recusa(403, FRASE_QUEM_VE_O_RANKING);
    }
    semearVisitas();
    /* O período vem na consulta (as casas) ou no corpo (as pessoas, POST desde a 330). */
    const ateQ = (b?.ate as string | undefined) || q.get('ate') || HOJE;
    const ateR = ateQ > HOJE ? HOJE : ateQ;
    const deR = (b?.de as string | undefined) || q.get('de') || emDias(-29, 0, 0).slice(0, 10);
    if (deR > ateR) return new Recusa(400, 'A data inicial vem depois da final. Confira o período.');
    const noPeriodo = (iso: string | null | undefined) => !!iso && iso.slice(0, 10) >= deR && iso.slice(0, 10) <= ateR;
    /* O horário da dose e da chamada é o instante, em ISO: o que já passou é o de antes de agora. */
    const agoraIso = new Date().toISOString();
    /* Os registros de cada pessoa, pelo nome que o protótipo guarda. */
    const registros: { quem: string; tipo: string }[] = [
      ...LINHAS_ATA.filter((l) => noPeriodo(l.escritaEm)).map((l) => ({ quem: l.quem, tipo: 'ata' })),
      ...DOSES.filter((d) => d.confirmadaPor && noPeriodo(d.administradaEm)).map((d) => ({ quem: d.confirmadaPor as string, tipo: 'dose' })),
      ...CHAMADAS.filter((k) => k.status === 'confirmada' && k.confirmadaPor && noPeriodo(k.confirmadaEm ?? HOJE))
        .map((k) => ({ quem: k.confirmadaPor as string, tipo: 'chamada' })),
      ...Object.values(FREQUENCIA_EDU).flat().filter((m) => m.por && noPeriodo(m.em)).map((m) => ({ quem: m.por as string, tipo: 'frequencia' })),
      ...ATENDIMENTOS_TECNICOS.filter((a) => noPeriodo(a.registradoEm)).map((a) => ({ quem: a.por, tipo: 'atendimento' })),
      ...VISITAS.filter((v) => noPeriodo(v.entrou)).map((v) => ({ quem: v.por, tipo: 'visita' })),
      /* O trabalho do plantão, e não a ocorrência (fase 330, como o reports/1741). */
      ...PLANTOES.flatMap((p) => p.passagens).filter((x) => noPeriodo(x.assinadaEm)).map((x) => ({ quem: x.quem, tipo: 'passagem' })),
      /* A chamada em que a pessoa marcou, uma vez (o reports/1748). */
      ...CHAMADAS.flatMap((k) => [...new Set(Object.values(k.resultados).filter((r) => r.por && noPeriodo(r.em))
        .map((r) => r.por as string))]).map((quem) => ({ quem, tipo: 'marcacao' })),
      ...ATIVIDADES_CONCLUIDAS.filter((x) => noPeriodo(x.em)).map((x) => ({ quem: x.quem, tipo: 'atividade' })),
    ];
    const equipe = EQUIPE_CASA.filter((m) => m.cargo !== 'gestor_geral');
    if (rota !== '/reports/ranking') {
      const pessoas: PessoaNoRanking[] = equipe.map((m) => {
        const porTipo = Object.fromEntries(TIPOS_DE_REGISTRO.map((t) => [t.chave,
          registros.filter((x) => x.quem === m.nome && x.tipo === t.chave).length]));
        return { id: m.id, nome: m.nome, cargo: m.cargo, porTipo,
          total: Object.values(porTipo).reduce((t, n) => t + n, 0) };
      });
      return { de: deR, ate: ateR, houseId: CASA.id, aviso: AVISO_DO_RANKING, tipos: TIPOS_DE_REGISTRO,
        pessoas: pessoasEmOrdem(pessoas) };
    }
    const kids = todosKids();
    const docs = (k: { id: string }, chave: string) => DOSSIE_DOCS.filter((d) => d.personId === k.id && d.chave === chave);
    const emDia = (k: { id: string }, chave: string) => docs(k, chave).some((d) => !d.validoAte || d.validoAte >= HOJE);
    const tresMeses = (() => { const d = new Date(`${HOJE}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 3); return d.toISOString().slice(0, 10); })();
    const obrigatorios = DOSSIE_EXIGIDO.filter((i) => i.obrigatorio).map((i) => i.chave);
    const doLivro = ARQUIVO_ATAS.filter((d) => d.data >= deR && d.data <= ateR && d.data < HOJE)
      .flatMap((d) => [d.diurno, d.noturno]).filter(Boolean);
    const dosesDaEquipe = DOSES.filter((d) => d.horario <= agoraIso && ['administrado_no_horario', 'administrado_com_atraso',
      'nao_administrado', 'aguardando_confirmacao'].includes(d.estado));
    const chamadasAteAgora = CHAMADAS.filter((k) => k.horario <= agoraIso);
    let esperada = 0, marcada = 0;
    for (const v of Object.values(VINCULOS_EDU).flat()) {
      const marcas = new Set((FREQUENCIA_EDU[v.id] ?? []).map((m) => m.dia));
      for (let d = new Date(`${deR}T12:00:00Z`); d.toISOString().slice(0, 10) <= ateR; d.setUTCDate(d.getUTCDate() + 1)) {
        const diaIso = d.toISOString().slice(0, 10);
        if (diaIso < v.inicio || (v.encerradoEm && diaIso >= v.encerradoEm.slice(0, 10))) continue;
        if (!v.dias.includes(diaIsoDaSemana(diaIso))) continue;
        esperada += 1; if (marcas.has(diaIso)) marcada += 1;
      }
    }
    const compras = COMPRAS_MED.filter((c) => !c.retirada && c.em >= deR && c.em <= ateR);
    const linha: ContagensDaCasa = {
      houseId: CASA.id, codigo: CASA.code, nome: CASA.name,
      acolhidos: kids.length, equipe: equipe.length,
      piaEmDia: kids.filter((k) => emDia(k, 'pia')).length,
      reavaliacaoEmDia: kids.filter((k) => docs(k, 'relatorio_reavaliacao').some((d) => (d.emitidoEm ?? d.anexadoEm.slice(0, 10)) > tresMeses)
        || (k.episodios ?? []).some((e) => !e.ended_at && e.started_at.slice(0, 10) > tresMeses)).length,
      comReceita: kids.filter((k) => docs(k, 'receita').length > 0).length,
      receitaEmDia: kids.filter((k) => emDia(k, 'receita')).length,
      vacinaEmDia: kids.filter((k) => emDia(k, 'caderneta_vacinacao')).length,
      dossieCompleto: kids.filter((k) => obrigatorios.every((ch) => docs(k, ch).length > 0)).length,
      atas: doLivro.length, atasSemPendencia: doLivro.filter((c: any) => c.status === 'fechada').length,
      doses: dosesDaEquipe.length, dosesNoHorario: dosesDaEquipe.filter((d) => d.estado === 'administrado_no_horario').length,
      chamadas: chamadasAteAgora.length, chamadasConfirmadas: chamadasAteAgora.filter((k) => k.status === 'confirmada').length,
      frequenciaEsperada: esperada, frequenciaMarcada: marcada,
      atendimentos: ATENDIMENTOS_TECNICOS.filter((a) => a.dia >= deR && a.dia <= ateR).length,
      visitas: VISITAS.filter((v) => noPeriodo(v.entrou)).length,
      registros: registros.filter((x) => equipe.some((m) => m.nome === x.quem)).length,
      pessoasQueRegistraram: equipe.filter((m) => registros.some((x) => x.quem === m.nome)).length,
      notasCentavos: compras.reduce((t, c) => t + (c.totalCentavos ?? 0), 0),
      notasSemValor: compras.filter((c) => c.totalCentavos == null).length,
    };
    return { de: deR, ate: ateR, aviso: AVISO_DO_RANKING, grupos: GRUPOS_DO_RANKING, casas: montarRanking([linha]) };
  }
  if (rota === '/staff/work/options') {
    return {
      setores: TIPOS_SETOR.map((t) => ({ cod: t.code, label: t.label, descricao: t.descricao })),
      janelaMaximaDias: 92,
      /* Só o Gestor Geral tem a aba de contagens (fase 119). Quem decide é o
         servidor: uma aba que responde 403 ensina que o sistema é caprichoso. */
      temMetricas: eu.role === 'gestor_geral',
      aviso: 'Aqui está o que foi feito, em ordem, com data e hora, sem somar por pessoa.',
      sobreAFinalidade: 'Escreva por que está abrindo. A frase fica no registro desta consulta, '
        + 'com o seu nome.',
    };
  }
  /*
   * AS CONTAGENS (fase 119). Antes de `/staff/work`, que casaria por prefixo.
   *
   * Recusa pelos MESMOS motivos e com as MESMAS frases do servidor, e devolve
   * os quatro recortes ORDENADOS POR NOME — a ordem é parte da regra, não do
   * capricho da tela (§6.14).
   */
  if (rota === '/staff/work/metrics' && metodo === 'POST') {
    if (eu.role !== 'gestor_geral') {
      return new Recusa(403,
        'A visão de contagens é do Gestor Geral, que responde pelas oito casas.');
    }
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new Recusa(400,
        'Escreva a finalidade desta consulta. Ela fica registrada com o seu nome.');
    }
    const cargoDe = (id: string) => EQUIPE_CASA.find((x) => x.id === id)?.cargo ?? '—';
    const rotuloDoCargo = (c: string) => TIPOS_SETOR.find((t) => t.code === c)?.label ?? c;
    const somar = <T,>(chave: (l: typeof TRABALHO_DA_EQUIPE[number]) => T) => {
      const mapa = new Map<T, number>();
      for (const l of TRABALHO_DA_EQUIPE) mapa.set(chave(l), (mapa.get(chave(l)) ?? 0) + 1);
      return [...mapa.entries()];
    };
    /* Em PORTUGUÊS, como o servidor (fase 119): a colação do banco punha
       "Cátia" depois de "Cida", e quem ordena para a tela é o serviço. Um mock
       com outra ordem ensaiaria uma tela que não existe (§6.14). */
    const porNome = <T extends { rotulo: string }>(xs: T[]) =>
      xs.slice().sort((x, y) => x.rotulo.localeCompare(y.rotulo, 'pt-BR'));
    return {
      de: emDias(-29, 0, 0).slice(0, 10), ate: HOJE,
      porCasa: [{ casa: CASA.code, quantos: TRABALHO_DA_EQUIPE.length }],
      porSetor: porNome(somar((l) => rotuloDoCargo(cargoDe(l.userId)))
        .map(([rotulo, quantos]) => ({ rotulo, quantos })))
        .map((x) => ({ setor: x.rotulo, quantos: x.quantos })),
      porPessoa: porNome(somar((l) => l.userId)
        .map(([id, quantos]) => ({
          rotulo: EQUIPE_CASA.find((x) => x.id === id)?.nome ?? '—',
          cargo: rotuloDoCargo(cargoDe(id)), quantos,
        })))
        .map((x) => ({ quem: x.rotulo, cargo: x.cargo, quantos: x.quantos })),
      porAcao: porNome(somar((l) => l.acao)
        .map(([rotulo, quantos]) => ({ rotulo, quantos })))
        .map((x) => ({ acao: x.rotulo, codigo: '', quantos: x.quantos })),
      aviso: 'Estes números contam REGISTROS, não trabalho. Quem passou a noite com uma '
        + 'criança no colo registrou menos, e fez mais. A lista sai por nome, nunca por '
        + 'total: ordenar por número é uma classificação, e ela precisa ser decisão de '
        + 'quem lê, não desenho da tela.',
      sobreCriancas: 'Nenhuma contagem aqui é por criança acolhida. O que se conta são atos '
        + 'de trabalho — chamadas abertas, doses confirmadas, linhas de ATA.',
    };
  }
  if (rota === '/staff/work' && metodo === 'POST') {
    if (!['equipe_tecnica', 'lider_diurno', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403,
        'O trabalho da equipe é lido pela equipe técnica, pelo Líder Diurno, pela coordenação e '
        + 'pelo Gestor Geral, nas casas que alcançam.');
    }
    const pessoaId = b.pessoaId || null;
    const setor = b.setor || null;
    if (!pessoaId === !setor) {
      return new Recusa(400,
        'Escolha uma pessoa da equipe OU um setor. A busca é por um dos dois, nunca pelos dois.');
    }
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new Recusa(400,
        'Escreva a finalidade desta consulta: por exemplo, "apuração do episódio de 12/09" ou '
        + '"preparação da avaliação semestral". Ela fica registrada com o seu nome.');
    }
    const linhas = TRABALHO_DA_EQUIPE.filter((l) =>
      (pessoaId ? l.userId === pessoaId : true)
      && (setor ? EQUIPE_CASA.find((m) => m.id === l.userId)?.cargo === setor : true));
    return {
      de: emDias(-13, 0, 0).slice(0, 10), ate: HOJE,
      cortado: false,
      linhas: linhas.map((l) => {
        const m = EQUIPE_CASA.find((x) => x.id === l.userId)!;
        return {
          id: l.id, quando: l.quando, acao: l.acao, codigo: l.codigo,
          quem: m.nome, cargo: TIPOS_SETOR.find((t) => t.code === m.cargo)?.label ?? m.cargo,
          casa: CASA.code, entidade: l.entidade, entidadeId: null,
          finalidadeDeclarada: l.finalidadeDeclarada ?? null,
        };
      }),
      aviso: linhas.length
        ? 'O que aparece aqui é o que foi feito, em ordem. Nada está somado: a pergunta é '
          + '"o que foi feito", e não "quem fez mais".'
        : 'Nenhum registro no período, nas casas que você alcança. Isso não quer dizer que '
          + 'ninguém trabalhou — quer dizer que nada deste período chega até aqui.',
    };
  }
  /* ---------- Os encontros de alinhamento (fase 322): a mesma regra do banco (1721). ---------- */
  /* ---------- O funcionário do mês (fase 324): a mesma regra do banco (1728). ---------- */
  if (seg[0] === 'alignments' && seg[1] === 'funcionario-do-mes') {
    const quem = (id: string) => EQUIPE_CASA.find((m) => m.id === id)
      ?? Object.values(USUARIOS).map((u) => ({ id: u.id, nome: u.fullName, cargo: u.role })).find((u) => u.id === id);
    const geral = TODAS_AS_CASAS.has(eu.id);
    const daCasa = (houseId: unknown) => !!houseId;
    const escolhe = (casa: boolean) => eu.role === 'coordenador' && (casa ? !geral : geral);
    const podeSer = (casa: boolean, id: string) => {
      const p = quem(id);
      if (!p || id === eu.id || DESATIVADOS.has(id) || p.cargo === 'gestor_geral') return false;
      return casa ? EQUIPE_CASA.some((m) => m.id === id) : true;
    };
    const vale = (e: typeof DO_MES[number]) => !DO_MES.some((x) => x.substitui === e.id);
    const meses = mesesQueSeEscolhem(HOJE);
    /* Quem vê o histórico e o motivo da troca (fase 330), como o servidor: quem escolhe e a
       gestão veem tudo; a pessoa, o que é dela; quem foi trocada, o motivo; o resto, o mês de agora. */
    const veTudo = (e: typeof DO_MES[number]) => eu.role === 'gestor_geral' || geral || (e.casa && escolhe(true));
    const trocada = (e: typeof DO_MES[number]) => DO_MES.find((x) => x.id === e.substitui)?.pessoaId;
    const visivel = (e: typeof DO_MES[number]) => veTudo(e) || e.pessoaId === eu.id
      || trocada(e) === eu.id || (vale(e) && e.mes === meses[0]);
    const emPortugues = (e: typeof DO_MES[number]) => {
      const p = quem(e.pessoaId);
      return { id: e.id, mes: e.mes, mesRotulo: rotuloDoMes(e.mes), pessoaId: e.pessoaId, pessoa: p?.nome ?? '',
        cargo: p?.cargo ?? '', profissao: p ? profissaoDe(p.id, p.cargo) : null, porque: e.porque,
        por: quem(e.porId)?.nome ?? '', em: e.em, casa: e.casa ? cfg.casa.code : null, vale: vale(e),
        motivoDaTroca: veTudo(e) || e.pessoaId === eu.id || trocada(e) === eu.id ? e.motivoDaTroca : null };
    };
    if (seg[2] === 'candidatos' && metodo === 'GET') {
      const casa = daCasa(q.get('houseId'));
      if (!escolhe(casa)) return new Recusa(403, FRASE_QUEM_ESCOLHE_O_DO_MES);
      const transversais = Object.values(USUARIOS).map((u) => ({ id: u.id, nome: u.fullName, cargo: u.role }))
        .filter((u) => !EQUIPE_CASA.some((m) => m.id === u.id));
      return { pessoas: [...EQUIPE_CASA, ...(casa ? [] : transversais)].filter((p) => podeSer(casa, p.id))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map((p) => ({ id: p.id, nome: p.nome, cargo: p.cargo, profissao: profissaoDe(p.id, p.cargo) })) };
    }
    if (seg.length === 2 && metodo === 'GET') {
      return {
        houseId: q.get('houseId') || null,
        mesesQueSeEscolhem: meses.map((m) => ({ mes: m, rotulo: rotuloDoMes(m) })),
        daCasa: DO_MES.filter((e) => e.casa && visivel(e)).sort((a, b) => b.mes.localeCompare(a.mes) || b.em.localeCompare(a.em)).map(emPortugues),
        daFundacao: DO_MES.filter((e) => !e.casa && visivel(e)).sort((a, b) => b.mes.localeCompare(a.mes) || b.em.localeCompare(a.em)).map(emPortugues),
        podeEscolherDaCasa: !!q.get('houseId') && escolhe(true), podeEscolherDaFundacao: escolhe(false),
      };
    }
    if (seg.length === 2 && metodo === 'POST') {
      const casa = daCasa(b.houseId);
      if (!escolhe(casa)) return new Recusa(403, FRASE_QUEM_ESCOLHE_O_DO_MES);
      const mes = String(b.mes ?? '');
      if (!meses.includes(mes)) return new Recusa(400, 'Escolha o mês: o de agora ou o anterior.');
      if (!podeSer(casa, String(b.pessoaId ?? ''))) {
        return new Recusa(400, casa ? 'Escolha alguém que trabalha nesta casa. Você não escolhe a si mesma.'
          : 'Escolha alguém da Fundação. Você não escolhe a si mesma.');
      }
      const porque = String(b.porque ?? '').trim();
      if (porque.length < PORQUE_MINIMO) return new Recusa(400, `Escreva o porquê da escolha, com pelo menos ${PORQUE_MINIMO} letras.`);
      const atual = DO_MES.find((e) => e.casa === casa && e.mes === mes && vale(e));
      const motivo = String(b.motivoDaTroca ?? '').trim();
      if (atual && motivo.length < MOTIVO_DA_TROCA_MINIMO) {
        return new Recusa(409, `Este mês já tem a escolha. Para trocar, escreva o motivo da troca, com pelo menos ${MOTIVO_DA_TROCA_MINIMO} letras.`);
      }
      const id = uid();
      DO_MES.push({ id, casa, mes, pessoaId: String(b.pessoaId), porque, porId: eu.id, em: new Date().toISOString(),
        substitui: atual?.id ?? null, motivoDaTroca: atual ? motivo : null });
      /* O aviso a quem foi trocada é do servidor: o sino do protótipo não é por pessoa. */
      return { ok: true, id, aviso: 'Escolha registrada. A pessoa é avisada, e o porquê fica na tela dos Encontros.' };
    }
  }
  if (seg[0] === 'alignments' && seg[1] === 'encontros') {
    const pessoaPor = (id: string) => EQUIPE_CASA.find((m) => m.id === id)
      ?? Object.values(USUARIOS).map((u) => ({ id: u.id, nome: u.fullName, cargo: u.role })).find((u) => u.id === id);
    const ehGeral = (id: string) => TODAS_AS_CASAS.has(id);
    const transversais = Object.values(USUARIOS)
      .filter((u) => ['enfermagem', 'lider_noturno_geral'].includes(u.role))
      .map((u) => ({ id: u.id, nome: u.fullName, cargo: u.role }));
    const alinhaCom = (alvo: string) => {
      if (eu.role !== 'coordenador' || alvo === eu.id || DESATIVADOS.has(alvo)) return false;
      const p = pessoaPor(alvo);
      if (!p) return false;
      if (ehGeral(eu.id)) return p.cargo !== 'gestor_geral' && !ehGeral(alvo);
      return p.cargo !== 'coordenador' && !ehGeral(alvo) && EQUIPE_CASA.some((m) => m.id === alvo);
    };
    const le = (e: typeof ENCONTROS[number]) => e.pessoaId === eu.id || e.porId === eu.id
      || (eu.role === 'coordenador' && (ehGeral(eu.id) || (e.casa !== null && pessoaPor(e.pessoaId)?.cargo !== 'coordenador')));
    const emPortugues = (e: typeof ENCONTROS[number]) => ({
      ...e, pessoa: pessoaPor(e.pessoaId)?.nome ?? '', por: pessoaPor(e.porId)?.nome ?? '',
      periodicidadeRotulo: ({ mensal: 'Mensal', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' } as Record<string, string>)[e.periodicidade],
    });
    if (seg[2] === 'vocabulario') {
      return { periodicidades: [
        { code: 'mensal', label: 'Mensal' }, { code: 'trimestral', label: 'Trimestral' },
        { code: 'semestral', label: 'Semestral' }, { code: 'anual', label: 'Anual' }],
        aviso: 'O encontro fica escrito com os pontos positivos, o que podemos melhorar e os combinados.' };
    }
    if (seg[2] === 'comigo') {
      const meus = ENCONTROS.filter((e) => e.pessoaId === eu.id).map(emPortugues);
      return { encontros: meus, semCiencia: meus.filter((e) => !e.ciencia).length };
    }
    if (seg[2] === 'equipe') {
      if (eu.role !== 'coordenador') return { pessoas: [], podeRegistrar: false };
      const todos = [...EQUIPE_CASA, ...(ehGeral(eu.id) ? transversais : [])].filter((p) => alinhaCom(p.id));
      return { podeRegistrar: true, pessoas: todos
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map((p) => {
          const dela = ENCONTROS.filter((e) => e.pessoaId === p.id).sort((a, b) => b.dia.localeCompare(a.dia));
          return { id: p.id, nome: p.nome, cargo: p.cargo, profissao: profissaoDe(p.id, p.cargo), casa: EQUIPE_CASA.some((m) => m.id === p.id) ? cfg.casa.code : null,
                   ultimo: dela[0]?.dia ?? null, proximo: dela[0]?.proximo ?? null };
        }) };
    }
    if (seg[2] === 'pessoa' && metodo === 'GET') {
      const lidos = ENCONTROS.filter((e) => e.pessoaId === seg[3] && le(e)).map(emPortugues);
      const pode = alinhaCom(seg[3]);
      if (!pode && !lidos.length && seg[3] !== eu.id) return new Recusa(404, 'Pessoa não encontrada.');
      return { pessoa: pessoaPor(seg[3])?.nome ?? null, podeRegistrar: pode, encontros: lidos };
    }
    if (seg.length === 2 && metodo === 'POST') {
      if (eu.role !== 'coordenador') {
        return new Recusa(403, 'O encontro de alinhamento é registrado pela coordenação da casa ou pela Subgerência.');
      }
      if (!alinhaCom(String(b.pessoaId ?? ''))) {
        return new Recusa(403, 'Você registra o encontro com quem trabalha na sua casa; a Subgerência, com todos abaixo dela.');
      }
      if (!['mensal', 'trimestral', 'semestral', 'anual'].includes(String(b.periodicidade))) {
        return new Recusa(400, 'Escolha se o encontro é mensal, trimestral, semestral ou anual.');
      }
      const dia = String(b.dia || HOJE);
      if (dia > HOJE) return new Recusa(400, 'O dia do encontro não pode ser depois de hoje.');
      if (String(b.positivos ?? '').trim().length < 10) {
        return new Recusa(400, 'Escreva os pontos positivos, com pelo menos 10 letras.');
      }
      if (b.proximo && String(b.proximo) <= dia) return new Recusa(400, 'O próximo encontro precisa ser depois deste.');
      const id = uid();
      ENCONTROS.unshift({
        id, pessoaId: String(b.pessoaId), porId: eu.id,
        casa: EQUIPE_CASA.some((m) => m.id === b.pessoaId) ? cfg.casa.code : null,
        periodicidade: String(b.periodicidade), dia, positivos: String(b.positivos).trim(),
        melhorar: String(b.melhorar ?? '').trim() || null, combinados: String(b.combinados ?? '').trim() || null,
        proximo: b.proximo ? String(b.proximo) : null, em: new Date().toISOString(), ciencia: null, adendos: [],
      });
      return { ok: true, id, aviso: 'Encontro registrado. A pessoa recebe o aviso para ler e dar ciência.' };
    }
    const e = ENCONTROS.find((x) => x.id === seg[2]);
    if (seg[3] === 'ciencia' && metodo === 'POST') {
      if (!e || e.pessoaId !== eu.id) return new Recusa(404, 'Encontro não encontrado.');
      if (e.ciencia) return new Recusa(409, 'A sua ciência já está registrada neste encontro.');
      const comentario = String(b.comentario ?? '').trim() || null;
      e.ciencia = { em: new Date().toISOString(), comentario };
      return { ok: true, aviso: comentario ? 'Ciência e comentário registrados.' : 'Ciência registrada.' };
    }
    if (seg[3] === 'adendo' && metodo === 'POST') {
      /* Quem registrou e a própria pessoa (fase 330, como o alignments/1742). */
      if (!e || (e.porId !== eu.id && e.pessoaId !== eu.id)) return new Recusa(404, 'Encontro não encontrado.');
      const texto = String(b.texto ?? '').trim();
      if (texto.length < 10) return new Recusa(400, 'Escreva o adendo, com pelo menos 10 letras.');
      e.adendos.push({ id: uid(), texto, por: eu.fullName, em: new Date().toISOString() });
      return { ok: true, aviso: e.pessoaId === eu.id
        ? 'Resposta registrada, com o seu nome. Quem registrou o encontro é avisado.'
        : 'Adendo registrado. O que estava escrito continua como estava.' };
    }
    return new Recusa(404, 'Encontro não encontrado.');
  }
  /* O líder da portaria (fase 353), como o servidor (identity/1759). */
  if (seg[0] === 'staff' && seg[1] === 'porteiros') {
    const souLider = eu.role === 'portaria' && LIDER_DA_PORTARIA.has(eu.id) && !DESATIVADOS.has(eu.id);
    const rotuloDe = (c: { code: string; name: string }) => `${c.code} · ${c.name}`;
    const porteiros = () => [
      ...EQUIPE_CASA.filter((m) => m.cargo === 'portaria').map((m) => ({ id: m.id, nome: m.nome,
        email: Object.keys(USUARIOS).find((e) => USUARIOS[e].id === m.id) ?? `${m.id}@paodospobres.dev`,
        casaId: CASA.id, casa: rotuloDe(CASA) })),
      ...PORTEIROS_NOVOS,
    ].map((p) => ({ ...p, ativo: !DESATIVADOS.has(p.id), lider: LIDER_DA_PORTARIA.has(p.id),
      senhaInicialPendente: PORTEIROS_NOVOS.some((n) => n.id === p.id), proprio: p.id === eu.id }));
    if (seg.length === 2 && metodo === 'GET') {
      if (!souLider && !alcancoTodasAsCasas(eu)) {
        return new Recusa(403, 'A lista dos porteiros é do líder da portaria, do Gestor Geral e da Subgerência.');
      }
      return { souLider, marcaLider: alcancoTodasAsCasas(eu),
        casas: CASAS.map((c) => ({ id: c.id, rotulo: rotuloDe(c) })), porteiros: porteiros() };
    }
    if (!souLider) return new Recusa(403, 'Cadastrar e desativar porteiro é do líder da portaria.');
    if (seg.length === 2 && metodo === 'POST') {
      const nome = String(b.nome ?? '').trim(), email = String(b.email ?? '').trim().toLowerCase();
      const casa = CASAS.find((c) => c.id === b.casaId);
      if (!casa) return new Recusa(400, 'Escolha a casa do porteiro.');
      if (nome.length < 3) return new Recusa(400, 'Informe o nome completo.');
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email)) return new Recusa(400, 'E-mail institucional inválido.');
      if (USUARIOS[email] || PORTEIROS_NOVOS.some((p) => p.email === email)) return new Recusa(409, 'Já existe uma conta com este e-mail.');
      const id = uid();
      PORTEIROS_NOVOS.push({ id, nome, email, casaId: casa.id, casa: rotuloDe(casa) });
      return { ok: true, id, senhaInicial: senhaInicialDoPrototipo(),
        aviso: `${nome} pode entrar na portaria. Entregue esta senha à pessoa; ela é mostrada uma única vez, e a pessoa troca no primeiro acesso.` };
    }
    if (seg.length === 4 && seg[3] === 'ativo' && metodo === 'POST') {
      const alvo = porteiros().find((p) => p.id === seg[2]);
      if (seg[2] === eu.id) return new Recusa(400, 'Você não pode desativar a própria conta.');
      if (!alvo) return new Recusa(404, 'Usuário não encontrado.');
      if (alvo.lider) return new Recusa(403, 'A conta do líder da portaria é cuidada pelo Gestor Geral ou pela Subgerência.');
      if (b.ativo === true) { DESATIVADOS.delete(alvo.id); return { ok: true, ativo: true, aviso: 'Reativado. Ele volta a entrar na portaria.' }; }
      if (String(b.motivo ?? '').trim().length < 5) return new Recusa(400, 'Informe o motivo da desativação. Ele fica registrado.');
      DESATIVADOS.add(alvo.id);
      return { ok: true, ativo: false, aviso: 'Desativado, e as sessões abertas foram encerradas. Tudo o que ele registrou continua com o nome dele.' };
    }
  }
  if (seg[0] === 'staff' && seg[2] === 'lider-da-portaria' && metodo === 'POST') {
    if (!alcancoTodasAsCasas(eu)) return new Recusa(403, 'O líder da portaria é escolhido pelo Gestor Geral ou pela Subgerência.');
    const alvo = EQUIPE_CASA.find((m) => m.id === seg[1]) ?? PORTEIROS_NOVOS.map((p) => ({ id: p.id, nome: p.nome, cargo: 'portaria' }))
      .find((p) => p.id === seg[1]);
    if (!alvo) return new Recusa(404, 'Usuário não encontrado.');
    if (alvo.cargo !== 'portaria') return new Recusa(400, 'O líder da portaria é uma conta da portaria.');
    const lider = b.lider !== false;
    if (lider) LIDER_DA_PORTARIA.add(alvo.id); else LIDER_DA_PORTARIA.delete(alvo.id);
    return { ok: true, lider, aviso: lider
      ? `${alvo.nome} passa a ser o líder da portaria: cadastra, desativa e reativa os porteiros das oito casas.`
      : `${alvo.nome} deixa de ser o líder da portaria.` };
  }
  if (rota === '/staff' && metodo === 'POST') {
    if (b.todasAsCasas && eu.role !== 'gestor_geral') {
      return new Recusa(403, 'Só o Gestor Geral define quem é a Subgerência.');
    }
    if (b.todasAsCasas && (b.cargo !== 'coordenador' || b.casaId)) {
      return new Recusa(400, 'A Subgerência é uma coordenação sem casa: escolha o cargo '
        + 'Coordenação e deixe a casa em branco.');
    }
    if (cargoDeTodasAsCasas(b.cargo) && !alcancoTodasAsCasas(eu)) {
      return new Recusa(403, 'A conta de quem atende todas as casas é criada e alterada pelo Gestor Geral ou pela Subgerência.');
    }
    const senha = String(b.senha ?? '').trim() || senhaInicialDoPrototipo();
    if (!senhaAceita(senha)) return new Recusa(400, FRASE_DA_SENHA);
    return { id: uid(), senhaInicial: senha,
      aviso: 'Entregue esta senha à pessoa. Ela é mostrada uma única vez, e no primeiro acesso '
        + 'a pessoa cria a senha dela antes de começar. No protótipo, a conta não entra na lista.' };
  }
  if (seg[0] === 'staff' && seg[2] === 'coordenacao-geral' && metodo === 'POST') {
    if (eu.role !== 'gestor_geral') {
      return new Recusa(403, 'Só o Gestor Geral define quem é a Subgerência.');
    }
    const alvo = Object.values(USUARIOS).find((u) => u.id === seg[1])
      ?? EQUIPE_CASA.map((m) => ({ id: m.id, fullName: m.nome, role: m.cargo })).find((m) => m.id === seg[1]);
    if (!alvo) return new Recusa(404, 'Pessoa não encontrada.');
    if (alvo.role !== 'coordenador') {
      return new Recusa(400, 'A Subgerência é do cargo Coordenação. Troque o cargo antes.');
    }
    const todas = b.todas !== false;
    /* A senha de antes não acompanha a conta para as oito casas (identity/1683). */
    const senhaNova = todas && !TODAS_AS_CASAS.has(alvo.id) ? senhaInicialDoPrototipo() : null;
    if (todas && !TODAS_AS_CASAS.has(alvo.id)) EMAIL_A_CONFIRMAR.add(alvo.id);
    if (!todas) EMAIL_A_CONFIRMAR.delete(alvo.id);
    if (todas) TODAS_AS_CASAS.add(alvo.id); else TODAS_AS_CASAS.delete(alvo.id);
    return { ok: true, todasAsCasas: todas, ...(senhaNova ? { senhaInicial: senhaNova } : {}),
      ...(todas && EMAIL_A_CONFIRMAR.has(alvo.id) ? { emailAConfirmar: true } : {}),
      aviso: todas
        ? `${alvo.fullName} passa a coordenar as oito casas. O vínculo com a casa em que estava foi encerrado, e o histórico continua.`
          + (senhaNova ? ' A senha de antes deixou de valer e as sessões abertas foram encerradas. Entregue esta senha nova à pessoa; ela é mostrada uma única vez.' : '')
          + (EMAIL_A_CONFIRMAR.has(alvo.id) ? ' Confira o e-mail institucional da pessoa em Confirmar o e-mail: até lá, o esqueci minha senha e o convite não vão a ele.' : '')
        : `${alvo.fullName} deixa de coordenar as oito casas. Para voltar a uma casa, lance o vínculo na equipe dela.` };
  }
  if (rota === '/staff') {
    const podeEditar = ['coordenador', 'gestor_geral', 'equipe_tecnica'].includes(eu.role);
    /* A Subgerência aparece para quem cadastra coordenação: o Gestor Geral. */
    const geral = eu.role === 'gestor_geral'
      ? [...TODAS_AS_CASAS].map((id) => Object.values(USUARIOS).find((u) => u.id === id)!)
          .filter(Boolean).map((u) => ({
            id: u.id, nome: u.fullName, email: Object.keys(USUARIOS).find((e) => USUARIOS[e].id === u.id),
            cargo: u.role, setor: TIPOS_SETOR.find((t) => t.code === u.role)?.label ?? u.role,
            transversal: false, casa: null, casaId: null, ativo: !DESATIVADOS.has(u.id),
            ultimoAcesso: null, senhaInicialPendente: false, editavel: true,
            proprio: false, corDaLinha: null, todasAsCasas: true,
            emailAConfirmar: EMAIL_A_CONFIRMAR.has(u.id),
          }))
      : [];
    return [...EQUIPE_CASA.filter((m) => !TODAS_AS_CASAS.has(m.id)).map((m) => ({
      id: m.id,
      nome: m.nome,
      email: `${m.nome.split(' ')[0].toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}@paodospobres.dev`,
      cargo: m.cargo,
      profissao: profissaoDe(m.id, m.cargo),
      setor: TIPOS_SETOR.find((t) => t.code === m.cargo)?.label ?? m.cargo,
      transversal: TIPOS_SETOR.find((t) => t.code === m.cargo)?.transversal ?? false,
      casa: CASA.code, casaId: CASA.id,
      ativo: !DESATIVADOS.has(m.id),
      ultimoAcesso: null,
      senhaInicialPendente: false,
      /* A conta de quem atende todas as casas só é alterada por quem também alcança
         todas (identity/1681 e 1682): o Gestor Geral e a Subgerência. */
      editavel: podeEditar && (!(TIPOS_SETOR.find((t) => t.code === m.cargo)?.transversal ?? false)
        || eu.role === 'gestor_geral' || TODAS_AS_CASAS.has(eu.id)),
      proprio: m.id === eu.id,
      corDaLinha: CORES_DA_LINHA.get(m.id) ?? null,
      todasAsCasas: false,
      emailAConfirmar: EMAIL_A_CONFIRMAR.has(m.id),
    })), ...geral];
  }
  if (rota.startsWith('/staff/line-colors')) {
    return [...CORES_DA_LINHA.entries()].map(([userId, cor]) => ({
      cor, userId,
      deQuem: EQUIPE_CASA.find((m) => m.id === userId)?.nome ?? '—',
    }));
  }
  if (seg[0] === 'staff' && seg[2] === 'line-color') {
    if (!['coordenador', 'gestor_geral', 'equipe_tecnica'].includes(eu.role)) {
      throw new ErroApi(403, 'Só a equipe técnica ou a coordenação definem a cor da linha.');
    }
    const cor = b.cor ?? null;
    if (cor === null) { CORES_DA_LINHA.delete(seg[1]); return { definida: true, cor: null }; }
    /* O servidor de mentira RECUSA o que o servidor recusa — inclusive
       nomeando de quem é a cor, que é o que faz a recusa ser útil. */
    for (const [outro, c] of CORES_DA_LINHA) {
      if (c === cor && outro !== seg[1]) {
        const dono = EQUIPE_CASA.find((m) => m.id === outro)?.nome ?? 'outra pessoa';
        throw new ErroApi(409, `Esta cor já é de ${dono}.`);
      }
    }
    CORES_DA_LINHA.set(seg[1], cor);
    return { definida: true, cor };
  }
  /**
   * O que cada setor enxerga. No protótipo a lista é a mesma do servidor,
   * copiada de `backend/src/modules/identity/alcance.ts` — e o teste de
   * contrato cobra que as duas não divirjam.
   */
  /**
   * `GET /reports/kitchen` — a projeção deliberadamente pobre da cozinha:
   * nome, o que evitar, a substituição e quando revisar. Sem motivo, sem CPF,
   * sem caso, sem histórico.
   */
  /*
   * O PAINEL DAS UNIDADES (§18.1–§18.3).
   *
   * A ordem é a do CÓDIGO da casa, como no servidor, e nunca a do número:
   * ordenar por ocorrências vira cobrança sobre quem registra mais (§3.3).
   *
   * A Casa 03 é a única com dados de verdade na demonstração; as outras sete
   * aparecem com o que se sabe delas — existir, e ter um teto. Inventar
   * números para as sete faria a demonstração ensinar comparação entre casas,
   * que é exatamente o que o painel recusa.
   */
  if (rota === '/reports/panel' && metodo === 'GET') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'O painel das unidades é da equipe técnica, da coordenação e do '
        + 'Gestor Geral.');
    }
    /* A Subgerência alcança as oito pelo banco, como o Gestor Geral (fase 359). */
    const oitoCasas = alcancoTodasAsCasas(eu);
    /* Na ordem do código, como o `ORDER BY h.code` do servidor (fase 359): o protótipo
       punha a casa aberta primeiro, e a tela diz que segue o código. */
    return (oitoCasas ? [...CASAS].sort((a, b) => a.code.localeCompare(b.code, 'pt-BR', { numeric: true }))
      : [CASA]).map((c) => {
      const daCasa = c.id === CASA.id;
      const ativos = daCasa ? todosKids().length : 0;
      return {
        id: c.id, codigo: c.code, nome: c.name,
        // Só a Casa 03 tem dados de verdade na demonstração; o limite das
        // outras sete é o número praticado, e mudar o desta não mexe no delas.
        ocupacao: { ativos, limite: daCasa ? LIMITE.valor : 20,
                    acimaDoLimite: ativos > (daCasa ? LIMITE.valor : 20) },
        entradas30d: daCasa ? NOVOS.length + todosKids().filter((k) => (k.episodios ?? [])
          .some((e) => !e.ended_at && e.started_at >= emDias(-30).slice(0, 10))).length : 0,
        transferenciasAguardando: daCasa
          ? TRANSFERENCIAS.filter((t) => t.caixa === 'recebida' && t.situacao === 'solicitada').length
          : 0,
        acompanhamentosAbertos: daCasa
          ? ACOMPANHAMENTOS.filter((f) => f.situacao !== 'aprovado').length : 0,
        arquivoComFalha: daCasa ? ARQUIVO.filter((a) => a.estado === 'falhou').length : 0,
      };
    });
  }
  if (rota.startsWith('/reports/house-monthly') && metodo === 'GET') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'O quadro do mês é da equipe técnica, da coordenação e do '
        + 'Gestor Geral.');
    }
    const mesPedido = q.get('mes') ?? '';
    if (!/^\d{4}-\d{2}(-\d{2})?$/.test(mesPedido)) {
      return new Recusa(400, 'Informe o mês no formato AAAA-MM.');
    }
    const daCasa = (q.get('houseId') ?? CASA.id) === CASA.id;
    // Mês que não é o corrente volta sem registro — e a folha diz que isso não
    // é fato negativo, que é o ponto do §14.6.
    const corrente = mesPedido.slice(0, 7) === new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit',
    }).format(new Date()).slice(0, 7);
    const cheio = daCasa && corrente;
    /* O MÊS PELOS REGISTROS DO MÊS (fase 359): a entrada pelo começo da estadia, a
       saída pelo dia em que foi ao acervo, a ocorrência pelo dia em que foi aberta e
       a ATA pelo dia do livro. Antes, todo mês que não era o corrente voltava zero, e
       os seis meses do painel mostrariam cinco zeros que ninguém registrou. */
    const m7 = mesPedido.slice(0, 7);
    const mesSP = (iso: string) => new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' }).format(new Date(iso)).slice(0, 7);
    const noMes = (d: string | null | undefined) => !!d && mesSP(d) === m7;
    const entradas = !daCasa ? 0 : todosKids().filter((k) => (k.episodios ?? [])
      .some((e) => e.started_at.slice(0, 7) === m7)).length;
    const saidas = !daCasa ? 0 : ACERVO.filter((a) => noMes(a.saiuEm)).length;
    const atasDoMes = !daCasa ? 0 : ARQUIVO_ATAS.filter((x) => x.data.slice(0, 7) === m7)
      .reduce((n, x) => n + (x.diurno?.status === 'fechada' ? 1 : 0)
        + (x.noturno?.status === 'fechada' ? 1 : 0), 0);
    return {
      mes: m7,
      ocupacao: { ativosHoje: daCasa ? todosKids().length : 0 },
      fluxo: { entradas, saidas },
      'ocorrências': !daCasa ? 0 : OCORRENCIAS.filter((o) => noMes(o.abertaEm)).length,
      acompanhamentos: {
        aprovados: cheio ? ACOMPANHAMENTOS.filter((f) => f.situacao === 'aprovado').length : 0,
        abertos: cheio ? ACOMPANHAMENTOS.filter((f) => f.situacao !== 'aprovado').length : 0,
      },
      atasFechadas: atasDoMes,
      documentosArquivados: cheio ? ARQUIVO.filter((a) => a.estado === 'verificado').length : 0,
      /* Só o que está EM ABERTO: comida cancelada não é comida que saiu, e
         somá-la inflaria o número que a Fundação usa para pedir doação. */
      porcoesDeLanche: cheio
        ? PEDIDOS_COZINHA.filter((p) => p.tipo === 'lanche' && p.status === 'aberto')
          .reduce((n, p) => n + p.quantidade, 0) : 0,
      cestasBasicas: cheio
        ? PEDIDOS_COZINHA.filter((p) => p.tipo === 'cesta_basica' && p.status === 'aberto')
          .reduce((n, p) => n + p.quantidade, 0) : 0,
      nota: 'Contagens do mês. Nenhum número aqui classifica casas, equipes ou acolhidos, e '
        + 'ausência de registro não é fato negativo (§3.3, §14.6).',
    };
  }
  if (rota === '/reports/kitchen' && metodo === 'GET') {
    /* A mesma lista de `QUEM_LE_AS_RESTRICOES`, no profile.service (fase 173). */
    if (!['cozinha', 'coordenador', 'equipe_tecnica', 'gestor_geral', 'educador',
          'lider_diurno', 'lider_noturno_geral'].includes(eu.role)) {
      return new Recusa(403, 'Sem acesso ao relatório de alimentação.');
    }
    return todosKids()
      .flatMap((k) => restricoesDe(k).map((r) => ({
        nome: k.nome,
        evitar: r.restriction,
        substituicao: r.substitution ?? null,
        orientacao: r.guidance ?? null,
        revisarEm: null,
      })));
  }

  if (rota === '/staff/alcance') return { cargos: ALCANCE_POR_CARGO };

  /**
   * `GET /staff/sectors` — os setores que ESTE cargo pode cadastrar, no
   * formato do servidor (`code`, não `cod`). A coordenação e a técnica montam a
   * equipe da casa; conta que alcança as oito casas (a Enfermagem, o Líder
   * Noturno Geral, o Gestor Geral) é criada só por quem também alcança as oito:
   * o Gestor Geral e a Subgerência (decisão de 08/11, identity/1683).
   */
  if (rota === '/staff/sectors') {
    const podeCadastrar: Record<string, string[]> = {
      coordenador: ['educador', 'lider_diurno', 'equipe_tecnica', 'cozinha', 'portaria',
        ...(TODAS_AS_CASAS.has(eu.id) ? ['enfermagem'] : [])],
      gestor_geral: TIPOS_SETOR.map((t) => t.code),
      equipe_tecnica: ['educador', 'lider_diurno', 'equipe_tecnica', 'cozinha', 'portaria'],
    };
    const meus = podeCadastrar[eu.role] ?? [];
    return TIPOS_SETOR.filter((t) => meus.includes(t.code))
      .map((t) => ({ ...t, exigeCasa: !t.transversal }));
  }
  /**
   * Desativar, reativar e redefinir senha — cada um com a sua frase.
   *
   * Havia um curinga aqui que respondia "no protótipo, a alteração vale só
   * nesta tela" para QUALQUER coisa sob /staff/. Redefinir a senha de alguém
   * não é "uma alteração": encerra as sessões abertas e devolve uma senha que
   * aparece uma única vez. Um curinga que engole isso ensina a equipe uma
   * operação que não é a do sistema.
   */
  if (seg[0] === 'staff' && seg[2] === 'confirm-email' && metodo === 'POST') {
    /* A mesma pergunta do servidor (identity/1686): só a conta que ficou a confirmar, e só
       quem administra aquele cargo (a Subgerência confirma a Enfermagem; a Coordenação
       Geral e o Líder Noturno Geral, só o Gestor Geral). */
    if (!alcancoTodasAsCasas(eu) || !EMAIL_A_CONFIRMAR.has(seg[1])) return new Recusa(404, 'Usuário não encontrado.');
    if (seg[1] === eu.id) return new Recusa(403, 'A sua própria conta é alterada por quem administra a equipe.');
    if (eu.role !== 'gestor_geral' && TODAS_AS_CASAS.has(seg[1])) {
      return new Recusa(403, 'O e-mail da Subgerência é confirmado pelo Gestor Geral.');
    }
    const email = String(b.email ?? '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return new Recusa(400, 'E-mail institucional inválido.');
    EMAIL_A_CONFIRMAR.delete(seg[1]);
    const nome = EQUIPE_CASA.find((m) => m.id === seg[1])?.nome
      ?? Object.values(USUARIOS).find((u) => u.id === seg[1])?.fullName ?? 'a pessoa';
    return { ok: true, aviso: `E-mail de ${nome} confirmado. O esqueci minha senha e o convite passam a ir para ele.` };
  }
  if (seg[0] === 'staff' && seg[2] === 'deactivate' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral', 'equipe_tecnica'].includes(eu.role)) {
      return new Recusa(403, 'Administrar a equipe é da coordenação, da gestão ou da '
        + 'equipe técnica.');
    }
    if (contaDeTodasAsCasas(seg[1]) && !alcancoTodasAsCasas(eu)) return new Recusa(403, 'A conta de quem atende todas as casas é criada e alterada pelo Gestor Geral ou pela Subgerência.');
    DESATIVADOS.add(seg[1]);
    return { ok: true, ativo: false,
      aviso: 'Desativado, e as sessões abertas foram encerradas. O histórico e a autoria '
        + 'de tudo o que registrou permanecem — o sistema não apaga pessoas.' };
  }
  if (seg[0] === 'staff' && seg[2] === 'reactivate' && metodo === 'POST') {
    if (contaDeTodasAsCasas(seg[1]) && !alcancoTodasAsCasas(eu)) return new Recusa(403, 'A conta de quem atende todas as casas é criada e alterada pelo Gestor Geral ou pela Subgerência.');
    DESATIVADOS.delete(seg[1]);
    return { ok: true, ativo: true, aviso: 'Reativado. O histórico dele nunca deixou de existir.' };
  }
  if (seg[0] === 'staff' && seg[2] === 'reset-password' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral', 'equipe_tecnica'].includes(eu.role)) {
      return new Recusa(403, 'Redefinir senha é da coordenação, da gestão ou da '
        + 'equipe técnica.');
    }
    if (contaDeTodasAsCasas(seg[1]) && !alcancoTodasAsCasas(eu)) return new Recusa(403, 'A conta de quem atende todas as casas é criada e alterada pelo Gestor Geral ou pela Subgerência.');
    const senha = String(b.senha ?? '').trim() || senhaInicialDoPrototipo();
    if (!senhaAceita(senha)) return new Recusa(400, FRASE_DA_SENHA);
    return { senhaInicial: senha,
      aviso: 'Senha redefinida e sessões encerradas. Entregue a senha à pessoa; ela é '
        + 'mostrada uma única vez. Quando der, prefira o convite: assim a senha não passa '
        + 'pela mão de quem convida.' };
  }
  if (seg[0] === 'staff' && seg.length === 2 && metodo === 'PATCH') {
    if (seg[1] === eu.id) return new Recusa(403, 'A sua própria conta é alterada por quem administra a equipe.');
    if ((cargoDeTodasAsCasas(b.cargo) || contaDeTodasAsCasas(seg[1])) && !alcancoTodasAsCasas(eu)) {
      return new Recusa(403, 'A conta de quem atende todas as casas é criada e alterada pelo Gestor Geral ou pela Subgerência.');
    }
    /* A senha de antes não acompanha a conta para um cargo que quem a sabia não
       administra (identity/1683): de uma casa para todas, ou para a coordenação, que só o
       Gestor Geral cadastra. */
    const membro = EQUIPE_CASA.find((m) => m.id === seg[1]);
    /* A profissão de quem é da equipe técnica (identity/1722): fica, como no servidor. */
    if (b.profissao !== undefined && b.profissao !== null && b.profissao !== '' && !ehProfissao(b.profissao)) {
      return new Recusa(400, `Escolha a profissão na lista: ${PROFISSOES.map((p) => p.rotulo).join(', ')}.`);
    }
    if ((b.cargo ?? membro?.cargo) !== 'equipe_tecnica') PROFISSAO_DE.delete(seg[1]);
    else if (b.profissao !== undefined) {
      if (b.profissao) PROFISSAO_DE.set(seg[1], String(b.profissao)); else PROFISSAO_DE.delete(seg[1]);
    }
    const estreita = membro && b.cargo && b.cargo !== membro.cargo && !contaDeTodasAsCasas(seg[1])
      && (cargoDeTodasAsCasas(b.cargo) || b.cargo === 'coordenador');
    /* E nem para outra casa (identity/1685): a senha que a casa de antes sabia não vale na nova. */
    const mudouDeCasa = membro && b.casaId && b.casaId !== CASA.id && !cargoDeTodasAsCasas(b.cargo ?? membro.cargo);
    /* Quem passa a atender todas as casas fica com o e-mail a confirmar (1685). */
    const promovida = membro && estreita && cargoDeTodasAsCasas(b.cargo);
    if (promovida) EMAIL_A_CONFIRMAR.add(membro.id);
    if (estreita || mudouDeCasa) {
      return { ok: true, senhaInicial: senhaInicialDoPrototipo(),
        ...(promovida ? { emailAConfirmar: true } : {}),
        aviso: 'A senha de antes deixou de valer e as sessões abertas foram encerradas, porque '
          + 'quem a conhecia não administra mais esta conta. Entregue esta senha nova à '
          + 'pessoa; ela é mostrada uma única vez.'
          + (promovida ? ' Confira o e-mail institucional da pessoa em Confirmar o e-mail: até lá, o esqueci minha senha e o convite não vão a ele.' : '') };
    }
    return { ok: true, aviso: 'Cadastro atualizado. No protótipo a alteração vale só nesta tela.' };
  }

  // ---- o dia
  /*
   * O dia das unidades no protótipo.
   *
   * O servidor de mentira tem uma casa só, então a lista repete a linha do
   * tempo da Casa 03 com a etiqueta da unidade. O que a tela precisa mostrar
   * é o formato: tudo em ordem, com a origem em cada linha, sem contagem que
   * vire comparação entre casas.
   */
  if (rota === '/timeline/all') {
    /* Esta casa só; o `mock.ts` junta as casas que a pessoa alcança (fase 225). */
    const eventos = linhaComChamadas().map((e) => ({ ...comFeito(e), casa: CASA.code }))
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
    return {
      data: String(q.get('date') ?? ''),
      modo: 'casa',
      unidades: [{ casa: CASA.code, nome: CASA.name, eventos: eventos.length }],
      incompleta: false,
      fontesIndisponiveis: [],
      eventos,
      nota: 'Dia completo das unidades que você alcança, das 00h00 às 23h59 no horário '
          + 'de Porto Alegre, em ordem, sem contagem por pessoa nem comparação '
          + 'entre unidades.',
    };
  }

  /*
   * O PAINEL DA CASA — a visão dos 20 (§9). Uma linha por criança, em ORDEM
   * ALFABÉTICA: ordenar por pendência produziria a mesma lista de crianças no
   * topo todo dia, que é ranking de acolhido (§3.3).
   */
  if (rota.startsWith('/timeline/house-panel')) {
    const agora = new Date().toISOString();
    const porPessoa = new Map<string, typeof LINHA>();
    const coletivos: typeof LINHA = [];
    for (const e of linhaComChamadas()) {
      if (!e.personId) { coletivos.push(e); continue; }
      porPessoa.set(e.personId, [...(porPessoa.get(e.personId) ?? []), e]);
    }
    return {
      data: HOJE, incompleta: false, fontesIndisponiveis: [],
      coletivos: coletivos.map((e) => ({
        titulo: e.title, horario: e.at, estado: e.state, severidade: e.severity })),
      acolhidos: [...porPessoa.entries()].map(([id, eventos]) => {
        const proxima = eventos.find((e) => e.at >= agora) ?? null;
        const ultimo = [...eventos].reverse().find((e) => e.at < agora) ?? null;
        const criticos = eventos.filter((e) => e.severity === 'critico');
        return {
          acolhidoId: id,
          nome: kid(id)?.nome ?? '—',
          situacaoAtual: ultimo?.state ?? 'Sem registro hoje',
          ultimoRegistro: ultimo
            ? { titulo: ultimo.title, horario: ultimo.at, estado: ultimo.state } : null,
          proximaAtividade: proxima ? { titulo: proxima.title, horario: proxima.at } : null,
          pendencias: criticos.length,
          alertaEssencial: criticos[0]?.title ?? null,
        };
      }).sort((a, b) => a.nome.localeCompare(b.nome)),
    };
  }

  if (rota === '/timeline') {
    /* OS ATENDIMENTOS DE UMA CRIANÇA (fase 208): o modo individual, por dia. Hoje
       sai da linha viva; os dias anteriores são escritos por sorteio com semente
       na data e na criança, para o mesmo dia contar sempre a mesma coisa. */
    if (q.get('mode') === 'individual' && q.get('personId')) {
      const pid = String(q.get('personId'));
      const k = todosKids().find((x) => x.id === pid);
      const data = String(q.get('date') || HOJE);
      /* A criança cadastrada nesta demonstração não tem dia sorteado (fase 253): o
         dia a dia dela é só o que alguém registrou. */
      const sorteado = (d: string) => (k && ehNova(k) ? [] : diaDaCrianca(d, pid, k?.nome ?? ''));
      const eventos = data === HOJE
        ? [...LINHA.filter((e) => e.personId === pid).map((e) => ({ ...e, actions: [], note: null })),
           ...sorteado(data).filter((e) => Date.parse(e.at) <= Date.now())]
        : sorteado(data);
      return { data, modo: 'individual', incompleta: false, fontesIndisponiveis: [],
        resumo: { total: eventos.length, criticos: 0, atencao: 0, individuais: eventos.length, coletivos: 0 },
        eventos: eventos.map(comFeito) };
    }
    const so = q.get('mode') === 'minhas';
    /*
     * QUEM NÃO ESTÁ NA CASA SAI DA GRADE DO DIA (migração 1470, regra 14).
     *
     * O servidor de verdade filtra a grade por `app_ausente_da_casa`: a criança
     * internada ou em convivência familiar não aparece com item individual, e a
     * atividade COLETIVA não muda. Sem esta linha, abrir uma internação no
     * protótipo deixaria a Fonoaudiologia da Lara pedindo "Estou ciente" com a
     * Lara no hospital — a demonstração ensinando o contrário do sistema.
     *
     * A dose já era filtrada aqui desde a 1010; o item da agenda não era.
     */
    const naCasa = linhaComChamadas().filter((e) => !e.personId
      || !(estaInternado(e.personId) || estaComAFamilia(e.personId)));
    const eventos = so ? naCasa.filter((e) => e.responsible === eu.fullName) : naCasa;
    const criticos = eventos.filter((e) => e.severity === 'critico').length;
    const atencao = eventos.filter((e) => e.severity === 'atencao').length;
    return {
      data: HOJE, incompleta: false, fontesIndisponiveis: [],
      resumo: { total: eventos.length, criticos, atencao,
                individuais: eventos.filter((e) => e.personId).length,
                coletivos: eventos.filter((e) => !e.personId).length },
      eventos: eventos.map((e) => ({
        ...comFeito(e),
        /* O cargo do responsável, como o servidor manda (fase 172). */
        responsibleCargo: cargoPeloNome(e.responsible),
        actions: acoes(e, eu.role),
        note: notaDaLinha(e, eu.role),
      })),
    };
  }
  /* "CONCLUÍ TUDO ATÉ AGORA" (fase 181): só as coletivas pendentes até agora,
     sem remédio, saúde, urgência nem o que espera ciência — a mesma regra do
     servidor, e com o nome de quem marcou. */
  if (rota === '/activities/complete-collective' && metodo === 'POST') {
    const alvo = LINHA.filter((e) => e.id.startsWith('activity:') && !e.personId
      && ['Agendada', 'Ciente', 'Em andamento', 'Sem confirmação'].includes(e.state)
      && !['medicamento', 'saude'].includes(e.kind) && !(e as any).urgente
      && new Date(e.at).getTime() <= Date.now());
    if (!alvo.length) {
      return new Recusa(400, 'Não há atividade coletiva pendente até agora. Remédio, saúde, urgência '
        + 'e o que espera ciência continuam sendo registrados um por um.');
    }
    for (const e of alvo) {
      e.state = 'Concluída no horário'; e.responsible = eu.fullName; e.actions = [];
    }
    return { quantas: alvo.length, atividades: alvo.map((e) => e.title),
      aviso: `${quantos(alvo.length, 'atividade coletiva marcada como concluída', 'atividades coletivas marcadas como concluídas')}, com o seu nome. `
        + 'Remédio e o que pede atenção uma a uma continuam na linha do dia.' };
  }
  /* A ATIVIDADE URGENTE (§8.2): pontual, com autoria e motivo. Antes dos
     ramos `:id`, porque "urgent" é palavra fixa no lugar do identificador. */
  if (rota === '/activities/urgent' && metodo === 'POST') {
    if (!CRIA_URGENTE_MOCK.includes(eu.role)) {
      return new Recusa(403,
        'Somente líderes de plantão, equipe técnica e coordenação criam atividade urgente.');
    }
    if (String(b.reason ?? '').trim().length < 5) {
      return new Recusa(400, 'Informe o motivo da atividade urgente.');
    }
    if (String(b.title ?? '').trim().length < 3) {
      return new Recusa(400, 'Dê um nome à atividade. É o que a próxima pessoa lê na linha.');
    }
    const quem = b.personId ? KIDS.find((k) => k.id === b.personId)?.nome ?? null : null;
    LINHA.push({ id: `activity:${uid()}`, source: 'agenda',
      at: String(b.scheduledAt), kind: 'outro', title: String(b.title).trim(),
      person: quem, responsible: eu.fullName, state: 'Aguardando ciência',
      severity: 'alta', instructions: b.instructions ? String(b.instructions) : null,
      urgente: true, motivoUrgente: String(b.reason).trim() } as any);
    return { aviso: 'Atividade urgente e pontual registrada com autoria e motivo. O '
      + 'planejamento regular não foi alterado.' };
  }
  if (seg[0] === 'activities' && seg[2] === 'acknowledge') {
    const ev = LINHA.find((e) => e.id.endsWith(seg[1]));
    if (ev) ev.state = 'Ciente';
    return { ok: true, aviso: 'Ciência registrada em seu nome.' };
  }
  /**
   * `POST /activities/:id/delegate` — o caminho de CIMA para baixo (§10).
   *
   * A decisão é da fase 10 e existia só no servidor: o líder passa a atividade
   * adiante, com motivo, sem apagar a designação anterior. Quem faltou não
   * pede nada — o pedido de substituição nasce de quem vai sair.
   */
  if (seg[0] === 'activities' && seg[2] === 'delegate' && metodo === 'POST') {
    if (!['lider_diurno', 'lider_noturno_geral', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Somente o líder do turno e a coordenação delegam atividade.');
    }
    if (String(b.motivo ?? '').trim().length < 5) {
      return new Recusa(400, 'Informe o motivo da delegação.');
    }
    const quem = EQUIPE_CASA.find((m) => m.id === String(b.paraId ?? ''));
    if (!quem) return new Recusa(400, 'Esta pessoa não está na equipe desta unidade hoje.');
    if (!acompanhaCrianca(quem.cargo)) return new Recusa(400, FRASE_NAO_ACOMPANHA);
    const ev = LINHA.find((e) => (e.id.split(':')[1] ?? e.id) === seg[1]);
    if (ev) {
      ev.responsible = quem.nome;
      // O estado aqui é RÓTULO, como no resto da linha do tempo: a tela mostra
      // o que está escrito. "aguardando_ciencia" cru vazava para o corredor.
      ev.state = 'Aguardando ciência';
      ev.actions = [{ command: 'activity.acknowledge', label: 'Estou ciente' }];
    }
    AVISOS.unshift({ id: uid(), titulo: 'Uma atividade passou para você',
      texto: `"${ev?.title ?? 'Atividade'}" — tome ciência para assumir.`,
      prioridade: 'alta', entidade: 'activity', entidadeId: seg[1],
      lida: false, ciente: false, em: new Date().toISOString() });
    return { ok: true, para: quem.nome,
      aviso: `Atividade passada para ${quem.nome}, com o motivo registrado. A designação `
        + 'anterior não foi apagada, e a atividade volta a aguardar ciência: designado não '
        + 'é o mesmo que avisado.' };
  }

  if (seg[0] === 'activities' && seg[2] === 'record') {
    const ev = LINHA.find((e) => e.id.endsWith(seg[1]));
    // Registro pelo colega: os DOIS nomes, sempre juntos (§8.2). No protótipo
    // isso aparece exatamente como vai aparecer na linha do tempo real.
    if (b.realizadoPor && !acompanhaCrianca(EQUIPE_CASA.find((m) => m.id === b.realizadoPor)?.cargo)) {
      return new Recusa(400, FRASE_NAO_ACOMPANHA);
    }
    const colega = b.realizadoPor
      ? EQUIPE_CASA.find((m) => m.id === b.realizadoPor)?.nome ?? 'Colega'
      : null;
    if (b.estado === 'concluida_no_horario' || b.estado === 'concluida_com_atraso') {
      ATIVIDADES_CONCLUIDAS.push({ quem: colega ?? eu.fullName, em: new Date().toISOString() });
    }
    if (ev) {
      ev.state = ESTADO_LABEL[b.estado] ?? b.estado;
      ev.severity = b.estado === 'concluida_no_horario' ? 'normal' : 'atencao';
      if (colega) {
        ev.responsible = `${colega} — registrado por ${eu.fullName}`;
        ev.note = `Registrado em nome do colega: ${b.motivoRegistroPorOutro ?? ''}`;
      } else {
        ev.note = b.nota ?? null;
      }
    }
    return colega
      ? { ok: true, aviso: 'Registrado em nome do colega. A atividade mostra os dois nomes, '
                         + 'quem realizou e quem registrou, com o motivo.' }
      : { ok: true, aviso: 'Registrado com o seu nome e o horário de agora.' };
  }
  if (seg[0] === 'activities' && seg[2] === 'delegate') {
    const ev = LINHA.find((e) => e.id.endsWith(seg[1]));
    const para = EQUIPE_CASA.find((m) => m.id === b.paraId)?.nome ?? 'Colega';
    if (ev) { ev.state = 'Aguardando ciência'; ev.responsible = para; }
    return { ok: true, aviso: `Atividade delegada a ${para}. Ela volta a aguardar ciência: `
                            + 'designado não é o mesmo que avisado.' };
  }
  /*
   * Substituição no protótipo. Um dos dois pedidos é justamente o caso que
   * o painel existe para explicar: a atividade foi concluída enquanto o
   * pedido aguardava, e a autorização não cabe mais. A tela precisa mostrar
   * isso, não quebrar no clique.
   */
  if (rota === '/activities/substitutions' && metodo === 'GET') {
    // Os decididos vêm junto: quem pediu precisa poder ler a recusa e o motivo
    // dela sem perguntar a ninguém. O cargo de quem pediu vai junto (fase 172).
    /* O motivo é de quem decide e de quem pediu (fase 330), como o servidor. */
    const leOMotivo = (p: typeof PEDIDOS_SUB[number]) =>
      ['lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador'].includes(eu.role) || p.pedidoPor === eu.fullName;
    return PEDIDOS_SUB.map((p) => ({ ...p, motivo: leOMotivo(p) ? p.motivo : null,
      decidiuNota: leOMotivo(p) ? p.decidiuNota : null,
      pedidoPorCargo: cargoPeloNome(p.pedidoPor) }));
  }
  /* O pedido nasce de QUEM VAI SAIR — e a atividade fica marcada na linha. */
  if (seg[0] === 'activities' && seg[2] === 'substitution' && metodo === 'POST') {
    if (String(b.motivo ?? '').trim().length < 5) {
      return new Recusa(400, 'Informe o motivo do pedido de substituição.');
    }
    const ev = LINHA.find((e) => e.id.endsWith(seg[1]));
    if (!ev) return new Recusa(404, 'Atividade não encontrada');
    if (['Concluída no horário', 'Concluída com atraso', 'Cancelada externamente']
          .includes(ev.state)) {
      return new Recusa(400,
        `Esta atividade já foi encerrada como "${ev.state}". Não cabe substituição no que já `
        + 'aconteceu, uma correção entra como adendo pela equipe técnica.');
    }
    PEDIDOS_SUB.unshift({ id: uid(), atividade: ev.title, horario: ev.at,
      motivo: String(b.motivo).trim(), status: 'solicitada', pedidoPor: eu.fullName,
      substituto: null, decidiuNota: null, solicitadoEm: new Date().toISOString(),
      semEfeito: false, aviso: null });
    ev.state = 'Aguardando substituição';
    return { aviso: 'Pedido registrado, com o seu nome e o motivo. Ele fica em aberto até o '
      + 'líder do turno, a equipe técnica ou a coordenação decidir — ninguém é dado como '
      + 'substituído sozinho.' };
  }
  if (seg[0] === 'activities' && seg[1] === 'substitutions' && seg[3] === 'assign') {
    const p = PEDIDOS_SUB.find((x) => x.id === seg[2]);
    if (!p || p.status !== 'solicitada') {
      return new Recusa(404, 'Pedido não encontrado ou já decidido.');
    }
    if (!DECIDE_SUB_MOCK.includes(eu.role)) {
      return new Recusa(403,
        'Somente o líder do turno, a equipe técnica ou a coordenação decidem substituição.');
    }
    if (p.semEfeito) {
      return new Recusa(400,
        'A atividade já foi encerrada enquanto o pedido esperava. Como ela já aconteceu, '
        + 'recuse o pedido escrevendo o motivo.');
    }
    if (!acompanhaCrianca(EQUIPE_CASA.find((m) => m.id === b.substitutoId)?.cargo)) {
      return new Recusa(400, FRASE_NAO_ACOMPANHA);
    }
    const nome = EQUIPE_CASA.find((m) => m.id === b.substitutoId)?.nome ?? 'Colega';
    // `atribuida` é o valor que o banco aceita — o mock não pode inventar outro.
    p.status = 'atribuida'; p.substituto = nome;
    p.decidiuNota = b.nota ? String(b.nota) : null;
    const ev = LINHA.find((e) => e.title === p.atividade);
    if (ev) { ev.state = 'Aguardando ciência'; ev.responsible = nome; }
    return { ok: true, status: 'atribuida',
      aviso: `Substituição autorizada: ${nome} assume, e precisa tomar ciência. O sistema não `
        + 'dá ninguém como avisado por ter sido escolhido.' };
  }
  if (seg[0] === 'activities' && seg[1] === 'substitutions' && seg[3] === 'decline') {
    const p = PEDIDOS_SUB.find((x) => x.id === seg[2]);
    if (!p) return new Recusa(404, 'Pedido não encontrado ou já decidido.');
    if (!DECIDE_SUB_MOCK.includes(eu.role)) {
      return new Recusa(403,
        'Somente o líder do turno, a equipe técnica ou a coordenação decidem substituição.');
    }
    if (String(b.motivo ?? '').trim().length < 5) {
      return new Recusa(400, 'Informe o motivo da recusa. Quem pediu vai ler.');
    }
    p.status = 'recusada'; p.decidiuNota = String(b.motivo).trim();
    return { ok: true, status: 'recusada',
             aviso: 'Pedido recusado, com motivo e autoria. Quem pediu foi avisado.' };
  }
  if (rota === '/activities/shift-board') {
    // O servidor de verdade devolve o CÓDIGO do estado em `estado` e o texto em
    // `rotulo`; aqui a linha guarda só o texto. A conversão de volta mantém o
    // protótipo fiel ao contrato — sem ela, a tela não separava o que já foi
    // registrado do que está em aberto.
    const codigoDe = (texto: string) =>
      Object.keys(ESTADO_LABEL).find((k) => ESTADO_LABEL[k] === texto) ?? texto;
    return {
      linhas: LINHA.filter((e) => e.id.startsWith('activity:')).map((e) => ({
        atividadeId: e.id, titulo: e.title, horario: e.at,
        estado: codigoDe(e.state), rotulo: e.state,
        responsavel: e.responsible ?? 'Equipe do plantão',
        responsavelCargo: e.responsible ? cargoPeloNome(e.responsible) : null,
        acolhido: e.personName,
      })),
      nota: 'Quem está em quê neste turno, para a equipe se organizar. Não há contagem '
          + 'por pessoa nem ordem por desempenho.',
    };
  }

  // ---- chamada
  if (rota === '/checks' && metodo === 'GET') {
    return CHAMADAS.map((k) => ({
      id: k.id, tipo: k.tipo, titulo: k.titulo, status: k.status, horario: k.horario,
      /* Os mesmos que a folha da chamada lista: sem internado e sem quem está
         com a família, salvo quem já foi marcado (fase 89). */
      esperados: todosKids().filter((p) =>
        (!estaInternado(p.id) && !estaComAFamilia(p.id)) || k.resultados[p.id]).length,
      conferidos: Object.keys(k.resultados).length,
      /* Quem abriu e quem confirmou, com a hora (fase 276), como o servidor. */
      abertaPor: k.abertaPor ?? null, abertaEm: k.abertaEm ?? null,
      confirmadaPor: k.confirmadaPor ?? null, confirmadaEm: k.confirmadaEm ?? null,
    }));
  }
  /* As chamadas da casa (fase 211): palavra fixa antes de `/checks/:id`. */
  if (rota === '/checks/models' && metodo === 'GET') {
    return {
      podeEditar: DEFINE_CHAMADAS.includes(eu.role),
      modelos: CHAMADAS_DA_CASA.filter((m) => !m.encerrado)
        .sort((a, b) => a.hora.localeCompare(b.hora) || a.titulo.localeCompare(b.titulo))
        .map(({ encerrado: _e, substitui: _s, ...m }) => m),
    };
  }
  if (rota === '/checks/models' && metodo === 'POST') {
    if (!DEFINE_CHAMADAS.includes(eu.role)) {
      return new Recusa(403, 'Quem define as chamadas da casa é a coordenação, a equipe técnica ou o Líder Diurno.');
    }
    const tipo = TIPOS_DE_CHAMADA.find((t) => t.cod === String(b.tipo ?? ''));
    if (!tipo) {
      return new Recusa(400, 'Escolha o tipo da chamada: ' + TIPOS_DE_CHAMADA.map((t) => t.label).join('; ') + '.');
    }
    const titulo = String(b.titulo ?? '').trim();
    if (titulo.length < 3 || titulo.length > 60) {
      return new Recusa(400, 'Dê um nome à chamada, entre 3 e 60 letras. É o nome que a equipe lê na tela.');
    }
    const hora = String(b.hora ?? '');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return new Recusa(400, 'O horário vem como HH:MM, por exemplo 07:30.');
    let pessoas: number | null = null;
    if (b.pessoas !== undefined && b.pessoas !== null && b.pessoas !== '') {
      pessoas = Number(b.pessoas);
      if (!Number.isInteger(pessoas) || pessoas < 1 || pessoas > 200) {
        return new Recusa(400, 'Quantas pessoas: um número de 1 a 200, ou deixe em branco.');
      }
    }
    const cor = String(b.cor ?? '');
    if (!/^[a-z0-9-]{2,24}$/.test(cor)) return new Recusa(400, 'Escolha uma cor para a chamada.');
    if (b.substitui) {
      const antes = CHAMADAS_DA_CASA.find((m) => m.id === b.substitui);
      if (!antes) return new Recusa(404, 'Chamada da casa não encontrada.');
      if (antes.encerrado) return new Recusa(409, 'Esta chamada já tinha saído da lista da casa.');
      antes.encerrado = true;
    }
    const novo: ModeloDeChamada = { id: uid(), tipo: tipo.cod, titulo, hora, pessoas, cor,
      por: eu.fullName, desde: new Date().toISOString(), substitui: b.substitui ? String(b.substitui) : undefined };
    CHAMADAS_DA_CASA = [...CHAMADAS_DA_CASA, novo];
    return { id: novo.id, aviso: b.substitui ? 'Chamada da casa mudada.' : 'Chamada da casa criada.' };
  }
  {
    const m = rota.match(/^\/checks\/models\/([^/]+)\/encerrar$/);
    if (m && metodo === 'POST') {
      if (!DEFINE_CHAMADAS.includes(eu.role)) {
        return new Recusa(403, 'Quem define as chamadas da casa é a coordenação, a equipe técnica ou o Líder Diurno.');
      }
      const alvo = CHAMADAS_DA_CASA.find((x) => x.id === m[1]);
      if (!alvo) return new Recusa(404, 'Chamada da casa não encontrada.');
      if (alvo.encerrado) return new Recusa(409, 'Esta chamada já tinha saído da lista da casa.');
      alvo.encerrado = true;
      return { aviso: 'A chamada saiu da lista da casa. As que já foram feitas continuam no registro.' };
    }
  }
  /* Palavra fixa antes de `/checks/:id`: dois segmentos dos dois lados. */
  if (rota === '/checks/kinds' && metodo === 'GET') {
    return {
      tipos: TIPOS_DE_CHAMADA.map((t) => ({ ...t, opcoes: opcoesDoTipo(t.cod) })),
      aviso: 'A chamada confere UMA pessoa por vez. Não existe marcar todos de uma vez: '
        + 'a conferência coletiva é justamente o que impede que alguém passe despercebido.',
    };
  }

  if (rota === '/checks' && metodo === 'POST') {
    const tipo = TIPOS_DE_CHAMADA.find((t) => t.cod === String(b.kind ?? ''));
    if (!tipo) {
      return new Recusa(400, 'Escolha o tipo da chamada: '
        + TIPOS_DE_CHAMADA.map((t) => t.label).join('; ') + '.');
    }
    const titulo = String(b.titulo ?? '').trim() || tipo.sugestao;
    if (titulo.length < 3) {
      return new Recusa(400,
        'Dê um nome à chamada. É o que a próxima pessoa lê na lista do dia.');
    }
    const nova: Chamada = { id: uid(), tipo: tipo.cod, titulo,
                            status: 'aberta', horario: new Date().toISOString(), resultados: {},
                            /* Quem abre assina, como no servidor (`created_by`). */
                            abertaPor: eu.fullName, abertaEm: new Date().toISOString() };
    CHAMADAS = [...CHAMADAS, nova];
    return { id: nova.id,
             esperados: todosKids().filter((p) => !estaInternado(p.id) && !estaComAFamilia(p.id)).length,
             opcoes: opcoesDoTipo(tipo.cod) };
  }
  /**
   * `GET /checks/person/:personId` — a presença de UMA criança (fase 110).
   *
   * Mesmo dado da chamada, recortado pela vida dela. Sem contar nada: nem
   * faltas, nem recusas, nem percentual — um número desses na tela de uma
   * criança é o começo de uma ficha de comportamento (regra 3).
   */
  /**
   * A AUDITORIA, LIDA (fase 112).
   *
   * Duas entradas e nenhuma terceira: pela CRIANÇA e pelo REGISTRO. Não há
   * `/audit/actor/:id` aqui porque não há no servidor — e a ausência é a
   * decisão, não um esquecimento.
   *
   * Quem lê é a coordenação (própria casa) e o Gestor Geral, como a policy
   * `audit_select` já dizia desde a migração 0920.
   */
  if (seg[0] === 'audit') {
    if (!['coordenador', 'gestor_geral', 'admin_tecnico'].includes(eu.role)) {
      return new Recusa(403,
        'A auditoria é lida pela coordenação, na própria casa, e pela gestão geral. '
        + 'Quem age no sistema tem o nome em cada registro, mas ler o rastro é outro ato.');
    }
    if (seg[1] === 'person') {
      return { dias: 90, cortado: false, linhas: AUDITORIA[seg[2]] ?? [] };
    }
    /* A rota é a do servidor, /audit/report/:id (auditoria.controller). O protótipo respondia
       /audit/entity/report/:id, que a tela não chama: o rastro do relatório não abria. */
    if (seg[1] === 'report' || seg[1] === 'entity') {
      if (seg[1] === 'report') seg = ['audit', 'entity', 'report', seg[2]];
      /* O rastro de um relatório: a segunda entrada, pelo DOCUMENTO. Com
         conteúdo, porque bloco vazio nasce invisível (§6.19) — e porque é aqui
         que a FINALIDADE aparece, que é a razão de a tela existir. */
      /* O rastro sai do que foi feito com o relatório: quem escreveu, cada exportação com a
         finalidade, a aprovação e cada entrega. Até a revisão de 11/11 eram duas linhas
         escritas à mão, iguais para todo relatório, mesmo o que ninguém tinha exportado. */
      const r = seg[2] === 'report' ? RELATORIOS.find((x) => x.id === seg[3]) : undefined;
      const doRelatorio = r ? [
        { id: `${r.id}-escrito`, acao: 'Relatório escrito', codigo: 'report.create', quando: r.em,
          por: r.autor, finalidade: r.finalidade, detalhe: {} },
        ...(RASTRO_DOS_RELATORIOS.get(r.id) ?? []),
        ...r.entregas.map((e) => ({ id: e.id, acao: 'Entrega registrada', codigo: 'report.delivery',
          quando: e.em, por: e.por, finalidade: null, detalhe: { destino: e.destino, meio: e.meio } })),
      ].sort((a, b) => String(b.quando).localeCompare(String(a.quando))) : [];
      return { entidade: seg[2], entidadeId: seg[3], linhas: doRelatorio };
    }
  }

  /* O prontuário de educação (fase 111) — leitura e as duas escritas. */
  if (seg[0] === 'nursing' && seg[1] === 'education' && seg[2] === 'kinds') {
    return {
      servicos: [{ cod: 'fono', label: 'Fonoaudiologia' },
                 { cod: 'pedagoga', label: 'Pedagogia' },
                 { cod: 'psicopedagoga', label: 'Psicopedagogia' },
                 { cod: 'outro', label: 'Outro serviço' }],
      modos: [{ cod: 'presencial', label: 'Presencial' }, { cod: 'online', label: 'Online' }],
      /* A lista do conceito vem do servidor, como a dos serviços (§12.2). */
      conceitos: [{ cod: 'acompanha', label: 'Está acompanhando o ano' },
                  { cod: 'acompanha_com_apoio', label: 'Acompanha, com apoio em curso' },
                  { cod: 'nao_acompanha', label: 'Não está acompanhando — pede providência' }],
      bimestres: [1, 2, 3, 4].map((n) => ({ cod: n, label: `${n}º bimestre` })),
      tiposDeVinculo: TIPOS_DE_VINCULO_MOCK,
      turnos: TURNOS_DO_VINCULO_MOCK,
      aviso: 'O que ficar em branco aqui sai como "não há" no relatório e na audiência.',
    };
  }
  if (seg[0] === 'nursing' && seg[1] === 'education' && seg.length === 3 && metodo === 'GET') {
    return { apoio: APOIO_EDU[seg[2]] ?? null, evolucoes: EVOLUCOES_EDU[seg[2]] ?? [],
      conceitos: CONCEITOS_EDU[seg[2]] ?? [],
      vinculos: (VINCULOS_EDU[seg[2]] ?? []).map((v) => ({ ...v, frequencia: frequenciaMock(v) })) };
  }

  /* A FREQUÊNCIA (fase 283): as mesmas recusas do servidor. */
  if (seg[0] === 'nursing' && seg[1] === 'education-attendance' && seg.length === 2 && metodo === 'GET') {
    const dia = q.get('date') || HOJE;
    const vinculos = todosKids().flatMap((k) => (VINCULOS_EDU[k.id] ?? [])
      .filter((v) => v.inicio <= dia && (!v.encerradoEm || v.encerradoEm >= dia)
        && (v.turno === 'variavel' || v.dias.includes(diaIsoDaSemana(dia))))
      .map((v) => {
        const m = (FREQUENCIA_EDU[v.id] ?? []).find((x) => x.dia === dia && !x.corrigida);
        return { id: v.id, personId: k.id, nome: k.nome, tipoRotulo: v.tipoRotulo, instituicao: v.instituicao,
          turnoRotulo: v.turnoRotulo, situacao: m?.situacao ?? 'nao_verificado',
          rotulo: ROTULO_FREQ_MOCK[m?.situacao ?? 'nao_verificado'], motivo: m?.motivo ?? null,
          por: m?.por ?? null, em: m?.em ?? null };
      }));
    return { dia, marca: ['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador'].includes(eu.role),
      corrige: ['equipe_tecnica', 'coordenador'].includes(eu.role), vinculos };
  }
  if (seg[0] === 'nursing' && seg[1] === 'education-attendance' && seg[3] === 'proof' && metodo === 'POST') {
    const m = Object.values(FREQUENCIA_EDU).flat().find((x) => x.id === seg[2]);
    if (!m?.comprovante) return new Recusa(404, 'Comprovante não encontrado, ou fora do seu alcance.');
    return { nome: m.comprovante.nome, tipo: m.comprovante.tipo, conteudo: COMPROVANTES_EDU[m.id] ?? '' };
  }
  if (seg[0] === 'nursing' && seg[1] === 'education-links' && seg[3] === 'attendance' && metodo === 'POST') {
    const papel = eu.role;
    if (!['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador'].includes(papel)) {
      return new Recusa(403, 'Quem marca a frequência é o plantão: educador, líderes, técnica e coordenação.');
    }
    const v = Object.values(VINCULOS_EDU).flat().find((x) => x.id === seg[2]);
    if (!v) return new Recusa(404, 'Vínculo não encontrado.');
    const dia = String(b.dia ?? HOJE);
    const situacao = String(b.situacao ?? '');
    const motivo = String(b.motivo ?? '').trim();
    if (!['presente', 'ausente', 'sem_aula'].includes(situacao)) return new Recusa(400, 'Escolha: foi, não foi, ou não teve aula.');
    if (situacao !== 'presente' && motivo.length < 3) {
      return new Recusa(400, situacao === 'ausente' ? 'Diga o motivo informado: doença, consulta, a escola avisou.'
        : 'Diga por que não teve aula: feriado, recesso, suspensão.');
    }
    if (dia > HOJE) return new Recusa(400, 'Este dia ainda não chegou.');
    if (dia < v.inicio || (v.encerradoEm && dia > v.encerradoEm)) return new Recusa(400, 'Este dia está fora do começo e do encerramento do vínculo.');
    if (v.turno !== 'variavel' && !v.dias.includes(diaIsoDaSemana(dia))) {
      return new Recusa(400, 'Este dia da semana não é dia de aula deste vínculo. Corrija os dias no vínculo, se mudaram.');
    }
    const lista = FREQUENCIA_EDU[v.id] ?? (FREQUENCIA_EDU[v.id] = []);
    const viva = lista.find((x) => x.dia === dia && !x.corrigida);
    const doPlantao = ['educador', 'lider_diurno', 'lider_noturno_geral'].includes(papel);
    if (doPlantao && viva) return new Recusa(400, 'Este dia já foi marcado. Quem corrige é a técnica ou a coordenação.');
    if (doPlantao && dia < diaRelativo(-1)) return new Recusa(400, 'O plantão marca hoje e ontem. Os dias de antes, a técnica ou a coordenação marca.');
    const correcao = String(b.correcao ?? '').trim();
    if (viva && correcao.length < 5) return new Recusa(400, 'Este dia já tinha uma marca. Escreva o motivo da correção.');
    if (viva) viva.corrigida = true;
    const id = uid();
    if (b.comprovante) COMPROVANTES_EDU[id] = String(b.comprovante);
    lista.unshift({ id, dia, situacao, rotulo: ROTULO_FREQ_MOCK[situacao], motivo: motivo || null,
      comprovante: b.comprovante ? { nome: 'comprovante.jpg', tipo: 'image/jpeg' } : null,
      corrigida: false, corrigeUmaAnterior: viva != null, motivoDaCorrecao: viva ? correcao : null,
      em: new Date().toISOString(), por: eu.fullName });
    return { ok: true, aviso: viva ? 'Frequência corrigida. A marca anterior continua legível, com o nome de quem marcou.'
      : `Marcado como ${ROTULO_FREQ_MOCK[situacao]}.` };
  }

  /* OS VÍNCULOS EDUCACIONAIS (fase 282): as mesmas recusas do servidor. */
  const ESCREVE_VINCULO = ['educador', 'lider_diurno', 'equipe_tecnica', 'coordenador', 'gestor_geral'];
  const acharVinculo = (id: string) => {
    for (const [pessoa, lista] of Object.entries(VINCULOS_EDU)) {
      const v = lista.find((x) => x.id === id);
      if (v) return { pessoa, v };
    }
    return null;
  };
  const fotografia = (v: VinculoMock): Record<string, unknown> => ({
    kind: v.tipo, kind_other: v.tipoOutro, institution: v.instituicao, course: v.curso, grade: v.serie,
    class_group: v.turma, shift: v.turno, weekdays: v.dias, training_unit: v.unidade, company: v.empresa,
    address: v.endereco, starts_on: v.inicio, expected_end: v.fimPrevisto,
    ended_on: v.encerradoEm, end_reason: v.motivoDoEncerramento,
  });
  if (seg[0] === 'nursing' && seg[1] === 'education' && seg[3] === 'links' && metodo === 'POST') {
    if (!ESCREVE_VINCULO.includes(eu.role)) {
      return new Recusa(403, 'Quem cadastra e corrige os vínculos educacionais é a equipe da casa: educador, líder, técnica ou coordenação.');
    }
    if (!TIPOS_DE_VINCULO_MOCK.some((t) => t.cod === b.tipo)) {
      return new Recusa(400, 'Escolha o tipo do vínculo: escola, SCFV, aprendizagem, estágio ou outro da lista.');
    }
    if (String(b.instituicao ?? '').trim().length < 2) return new Recusa(400, 'Escreva o nome da escola, do serviço ou da empresa.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.inicio ?? ''))) return new Recusa(400, 'Diga quando o vínculo começou.');
    const v = vinculoMock({
      id: uid(), tipo: b.tipo, tipoOutro: b.tipoOutro || null, instituicao: String(b.instituicao).trim(),
      curso: b.curso || null, serie: b.serie || null, turma: b.turma || null, turno: b.turno || null,
      dias: Array.isArray(b.dias) ? b.dias.map(Number) : [1, 2, 3, 4, 5], unidade: b.unidade || null,
      empresa: b.empresa || null, endereco: b.endereco || null, inicio: b.inicio,
      fimPrevisto: b.fimPrevisto || null, criadoPor: eu.fullName, criadoEm: new Date().toISOString(),
      mudadoPor: eu.fullName, mudadoEm: new Date().toISOString() });
    if (v.tipo === 'outro') v.tipoRotulo = v.tipoOutro ?? 'Outro';
    VINCULOS_EDU[seg[2]] = [v, ...(VINCULOS_EDU[seg[2]] ?? [])];
    return { id: v.id, aviso: 'Vínculo cadastrado com o seu nome.' };
  }
  if (seg[0] === 'nursing' && seg[1] === 'education-links' && metodo === 'POST') {
    if (!ESCREVE_VINCULO.includes(eu.role)) {
      return new Recusa(403, 'Quem cadastra e corrige os vínculos educacionais é a equipe da casa: educador, líder, técnica ou coordenação.');
    }
    const achado = acharVinculo(seg[2]);
    if (!achado) return new Recusa(404, 'Vínculo ou acolhido não encontrado.');
    const v = achado.v;
    if (seg[3] === 'correct') {
      const motivo = String(b.motivo ?? '').trim();
      if (motivo.length < 5) return new Recusa(400, 'Escreva o motivo da correção, em poucas palavras.');
      v.historico = [{ id: uid(), tipo: 'correcao', antes: fotografia(v), motivo,
                       em: new Date().toISOString(), por: eu.fullName }, ...v.historico];
      const campos = ['tipo', 'tipoOutro', 'instituicao', 'curso', 'serie', 'turma', 'turno', 'dias',
                      'unidade', 'empresa', 'endereco', 'inicio', 'fimPrevisto'] as const;
      for (const c of campos) if (b[c] !== undefined) (v as any)[c] = b[c] === '' ? null : b[c];
      v.tipoRotulo = v.tipo === 'outro' ? (v.tipoOutro ?? 'Outro')
        : TIPOS_DE_VINCULO_MOCK.find((t) => t.cod === v.tipo)?.label ?? 'Outro';
      v.turnoRotulo = TURNOS_DO_VINCULO_MOCK.find((t) => t.cod === v.turno)?.label ?? null;
      v.mudadoPor = eu.fullName; v.mudadoEm = new Date().toISOString();
      return { ok: true, aviso: 'Vínculo corrigido. O que constava antes ficou no histórico, com o motivo.' };
    }
    if (seg[3] === 'end') {
      const em = String(b.em ?? '');
      const motivo = String(b.motivo ?? '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(em)) return new Recusa(400, 'Diga em que dia o vínculo terminou.');
      if (motivo.length < 5) return new Recusa(400, 'Escreva por que terminou: concluiu, mudou de escola, desistiu.');
      if (v.encerradoEm) return new Recusa(400, 'Este vínculo já foi encerrado.');
      if (em < v.inicio) return new Recusa(400, 'O encerramento não pode ser antes do começo do vínculo.');
      if (em > HOJE) return new Recusa(400, 'Encerre no dia em que terminou. Para um fim que ainda vem, use a previsão de término.');
      v.historico = [{ id: uid(), tipo: 'encerramento', antes: fotografia(v), motivo,
                       em: new Date().toISOString(), por: eu.fullName }, ...v.historico];
      v.encerradoEm = em; v.motivoDoEncerramento = motivo; v.vigente = false;
      return { ok: true, aviso: 'Vínculo encerrado. Ele continua na linha da criança.' };
    }
    if (seg[3] === 'grades') {
      const periodo = String(b.periodo ?? '').trim();
      const disciplina = String(b.disciplina ?? '').trim();
      const nota = String(b.nota ?? '').trim();
      if (periodo.length < 2) return new Recusa(400, 'Diga o período da nota: 1º trimestre de 2026, por exemplo.');
      if (disciplina.length < 2) return new Recusa(400, 'Diga a disciplina ou a área.');
      if (!nota) return new Recusa(400, 'Escreva a nota como a escola deu.');
      const anterior = b.substitui ? v.notas.find((n) => n.id === b.substitui) : null;
      if (b.substitui && !anterior) return new Recusa(404, 'Nota não encontrada neste vínculo.');
      if (anterior?.substituida) return new Recusa(400, 'Esta nota já foi corrigida. Corrija a mais nova.');
      if (anterior) anterior.substituida = true;
      const id = uid();
      v.notas = [{ id, periodo, disciplina, nota, observacao: b.observacao || null,
                   corrigeUmaAnterior: anterior != null, substituida: false,
                   em: new Date().toISOString(), por: eu.fullName }, ...v.notas];
      return { id, aviso: anterior ? 'Nota corrigida. A anterior continua legível, com o nome de quem a lançou.'
        : 'Nota lançada com o seu nome.' };
    }
  }

  /**
   * `POST /nursing/education/:personId/concepts` — o conceito do bimestre (1430).
   *
   * As recusas são as do servidor: **só a equipe técnica, a coordenação e o
   * Líder Diurno** (decisão de 21/09), o porquê obrigatório, e o bimestre que
   * ainda não aconteceu recusado. E registrar de novo o mesmo bimestre CORRIGE:
   * a versão anterior fica, marcada como substituída.
   */
  if (seg[0] === 'nursing' && seg[1] === 'education' && seg[3] === 'concepts'
      && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'lider_diurno'].includes(eu.role)) {
      return new Recusa(403, 'Quem escreve o conceito do bimestre é a equipe técnica, a '
        + 'coordenação ou o Líder Diurno. Quem acompanha a lição de casa registra a evolução '
        + 'educacional, logo acima.');
    }
    const ROT: Record<string, string> = {
      acompanha: 'Está acompanhando o ano',
      acompanha_com_apoio: 'Acompanha, com apoio em curso',
      nao_acompanha: 'Não está acompanhando — pede providência',
    };
    const conceito = String(b.conceito ?? '');
    if (!ROT[conceito]) return new Recusa(400, 'Escolha um dos conceitos da lista.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) {
      return new Recusa(400, 'Escreva por que o conceito é esse. Um conceito sozinho atravessa '
        + 'meses e vira característica da criança. O motivo é o que o mantém sendo sobre o '
        + 'bimestre.');
    }
    const ano = Number(b.ano); const bim = Number(b.bimestre);
    if (!Number.isInteger(ano) || !Number.isInteger(bim) || bim < 1 || bim > 4) {
      return new Recusa(400, 'Informe o ano e o bimestre (1 a 4).');
    }
    /* O bimestre no futuro não existe — a mesma conta do banco, com o relógio
       da instituição e não o do navegador. */
    const agoraBR = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
    const bimAgora = Math.min(4, Math.max(1, Math.ceil((agoraBR.getMonth() + 1) / 3)));
    if (ano * 10 + bim > agoraBR.getFullYear() * 10 + bimAgora) {
      return new Recusa(400, 'Este bimestre ainda não terminou. O conceito dele se escreve quando o bimestre acabar.');
    }
    const lista = CONCEITOS_EDU[seg[2]] ?? [];
    const anterior = lista.find((k) => k.ano === ano && k.bimestre === bim && !k.substituido);
    if (anterior) anterior.substituido = true;
    CONCEITOS_EDU[seg[2]] = [
      { id: uid(), ano, bimestre: bim, conceito, rotulo: ROT[conceito], motivo,
        por: eu.fullName, escritoEm: new Date().toISOString(),
        substituido: false, corrigeUmAnterior: anterior != null },
      ...lista,
    ];
    return { id: uid(), substituiu: anterior?.id ?? null,
      aviso: anterior
        ? 'Conceito corrigido. O anterior continua legível, com o nome de quem o escreveu — '
          + 'nada se apaga.'
        : 'Conceito registrado com o seu nome. Ele fala do acompanhamento neste bimestre, '
          + 'e não da criança.' };
  }
  if (seg[0] === 'nursing' && seg[1] === 'education' && seg[3] === 'support'
      && metodo === 'POST') {
    if (!['educador', 'lider_diurno', 'equipe_tecnica', 'coordenador',
          'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Quem escreve o apoio educacional é a equipe da casa: '
        + 'educador, líder, técnica ou coordenação.');
    }
    if (b.salaDeRecursos && !String(b.motivoDaSala ?? '').trim()) {
      return new Recusa(400,
        'Sala de recursos exige o motivo: é ele que a escola e a audiência perguntam.');
    }
    if (b.aprendiz && !String(b.curso ?? '').trim()) {
      return new Recusa(400,
        'Aprendizagem profissional sem o nome do curso não diz nada a quem ler o relatório.');
    }
    APOIO_EDU[seg[2]] = {
      personId: seg[2],
      salaDeRecursos: b.salaDeRecursos === true, motivoDaSala: b.motivoDaSala ?? null,
      professorDaSala: b.professorDaSala ?? null, servico: b.servico ?? null,
      servicoOutro: b.servicoOutro ?? null, servicoLocal: b.servicoLocal ?? null,
      servicoProfissional: b.servicoProfissional ?? null,
      aprendiz: b.aprendiz === true, modo: b.modo ?? null, curso: b.curso ?? null,
      cursoInicio: b.cursoInicio ?? null, cursoFim: b.cursoFim ?? null,
      turno: b.turno ?? null, unidade: b.unidade ?? null, empresa: b.empresa ?? null,
      enderecoDaEmpresa: b.enderecoDaEmpresa ?? null,
      atualizadoEm: new Date().toISOString(), atualizadoPor: eu.fullName,
    };
    return { id: uid(), aviso: 'Apoio educacional registrado. O anterior continua no histórico.' };
  }
  if (seg[0] === 'nursing' && seg[1] === 'education' && seg[3] === 'evolutions'
      && metodo === 'POST') {
    if (!['educador', 'lider_diurno', 'equipe_tecnica', 'coordenador',
          'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Quem escreve a evolução educacional é a equipe da casa.');
    }
    const texto = String(b.texto ?? '').trim();
    if (texto.length < 10) {
      return new Recusa(400, 'Escreva o que aconteceu: o que a criança fez, ou o que a escola '
        + 'disse, de um jeito que quem ler daqui a um ano entenda.');
    }
    EVOLUCOES_EDU[seg[2]] = [
      { id: uid(), em: String(b.em ?? '').slice(0, 10) || HOJE, texto,
        por: eu.fullName, escritoEm: new Date().toISOString() },
      ...(EVOLUCOES_EDU[seg[2]] ?? []),
    ];
    return { id: uid(), aviso: 'Evolução registrada com o seu nome e a data. Ela não se edita — '
      + 'correção é um registro novo, como no caderno.' };
  }

  if (seg[0] === 'checks' && seg[1] === 'person' && metodo === 'GET') {
    const pid = seg[2];
    const rotulo = (tipo: string, code: string) =>
      opcoesDoTipo(tipo).find((o: any) => o.code === code);
    const deHoje = CHAMADAS
      .filter((k) => k.resultados[pid])
      .map((k) => {
        const r = k.resultados[pid];
        const o = rotulo(k.tipo, r.opcao);
        return {
          id: `${k.id}:${pid}`, chamadaId: k.id, tipo: k.tipo, titulo: k.titulo,
          quando: k.horario, registradoEm: k.horario,
          resultado: o?.label ?? r.opcao, excecao: o?.excecao ?? false,
          justificativa: r.nota ?? null, por: r.por ?? 'Equipe do plantão', offline: false,
          correcoes: [] as unknown[],
          adendos: (k.adendos ?? []).filter((a) => a.personId === pid).map((a) => ({
            resultado: rotulo(k.tipo, a.opcao)?.label ?? a.opcao, nota: a.nota, por: a.por, em: a.em })),
        };
      });
    const anteriores = PRESENCA_ANTERIOR.filter((a) => a.personId === pid).map((a) => {
      const o = rotulo(a.tipo, a.opcao);
      return {
        id: a.id, chamadaId: a.id, tipo: a.tipo, titulo: a.titulo,
        quando: a.quando, registradoEm: a.quando,
        resultado: o?.label ?? a.opcao, excecao: o?.excecao ?? false,
        justificativa: a.nota, por: a.por, offline: false,
        correcoes: a.correcoes ?? [],
      };
    });
    /* O período pedido, como o servidor (`?dias=`, de 1 a 90; a tela pede 30). */
    const pedidos = Math.min(90, Math.max(1, Number(q.get('dias')) || 14));
    return {
      dias: pedidos,
      linhas: [...deHoje, ...anteriores]
        .sort((x, y) => (x.quando < y.quando ? 1 : -1)),
    };
  }

  if (seg[0] === 'checks' && seg.length === 2) {
    const k = CHAMADAS.find((x) => x.id === seg[1])!;
    /*
     * Quem está internado sai da chamada — e quem JÁ FOI marcado antes de ser
     * internado continua na lista, como no servidor: o registro de quem foi
     * olhado não some.
     */
    const linhas = efetivoDaChamada(k)
      .map((p) => {
      const res = k.resultados[p.id];
      return {
        acolhidoId: p.id, nome: p.nome, idade: p.idade, ativo: true,
        alertas: alertasDe(p).map((a) => a.descricao).join(' · ') || null,
        restricoes: restricoesDe(p).map((r) => r.restriction).join(' · ') || null,
        resultado: res?.opcao ?? null, justificativa: res?.nota ?? null,
        /* Quem marcou e quando, como o servidor (fase 320): antes, toda marcação
           dizia o nome de quem estava olhando, com a hora de agora. */
        registradoPor: res?.por ?? null, registradoEm: res?.em ?? null,
        naConferenciaDeMesa: !!res?.mesa,
        adendos: (k.adendos ?? []).filter((a) => a.personId === p.id).map((a) => ({
          id: a.id, resultado: opcoesDoTipo(k.tipo).find((o) => o.code === a.opcao)?.label ?? a.opcao,
          nota: a.nota, por: a.por, em: a.em })),
      };
    });
    const conferidos = linhas.filter((l) => l.resultado).length;
    const comum = opcoesDoTipo(k.tipo).find((o) => !o.excecao) ?? null;
    return {
      id: k.id, tipo: k.tipo, titulo: k.titulo, status: k.status,
      abertaPor: k.abertaPor ?? null, abertaEm: k.abertaEm ?? null,
      confirmadaPor: k.confirmadaPor ?? null, confirmadaEm: k.confirmadaEm ?? null,
      esperados: linhas.length, conferidos, faltam: linhas.length - conferidos,
      quemFalta: linhas.filter((l) => !l.resultado).map((l) => l.nome),
      linhas, opcoes: opcoesDoTipo(k.tipo),
      podeEscreverAdendo: k.status === 'confirmada' && ESCREVEM_ADENDO.includes(eu.role),
      // A chamada final do turno é um a um: ela existe para alguém CONTAR as
      // crianças antes de dormir, e "todos" ali seria suposição.
      aceitaConferenciaDeMesa: k.tipo !== 'chamada_final' && k.status === 'aberta',
      opcaoDaMesa: comum?.code ?? null,
      conferenciasDeMesa: k.mesas ?? [],
      avisoDaMesa: k.tipo === 'chamada_final'
        ? 'A chamada final do turno é feita criança por criança, contando cada uma antes de dormir.'
        : 'Conferir a mesa registra, de uma vez, o que você olhou de uma vez — com o seu nome, '
          + 'o horário e quantos. Quem já foi marcado NÃO é sobrescrito, e exceção continua '
          + 'sendo uma a uma, com o motivo escrito.',
    };
  }
  // A conferência de mesa ANTES do ramo `mark`/`confirm` não é necessária aqui
  // (os três segmentos diferem), mas fica junto deles por leitura.
  if (seg[0] === 'checks' && seg[2] === 'bulk' && metodo === 'POST') {
    const k = CHAMADAS.find((x) => x.id === seg[1]);
    if (!k) return new Recusa(404, 'Chamada não encontrada');
    if (k.status !== 'aberta') {
      return new Recusa(400,
        'Chamada já confirmada. A correção agora é um adendo, escrito pela equipe técnica ou pela coordenação.');
    }
    if (k.tipo === 'chamada_final') {
      return new Recusa(400,
        'A chamada final do turno é feita criança por criança, contando cada uma antes de dormir.');
    }
    const comum = opcoesDoTipo(k.tipo).find((o) => !o.excecao);
    if (!comum) {
      return new Recusa(400, 'Este tipo de chamada não tem uma opção comum a conferir em bloco.');
    }
    // Só quem AINDA NÃO tem registro. Quem já foi marcado fica como está —
    // inclusive a criança marcada "recusou" antes de a mesa ser conferida.
    const pendentes = efetivoDaChamada(k).filter((p) => !k.resultados[p.id]);
    if (!pendentes.length) {
      return new Recusa(400, 'Todos já foram conferidos nesta chamada, não há o que marcar em bloco.');
    }
    const mesa = uid();
    const quando = new Date().toISOString();
    for (const p of pendentes) k.resultados[p.id] = { opcao: comum.code, mesa, por: eu.fullName, em: quando };
    k.mesas = [...(k.mesas ?? []), { id: mesa, opcao: comum.code, quantos: pendentes.length,
                                     por: eu.fullName, quando: new Date().toISOString() }];
    return { id: mesa, marcados: pendentes.length, opcao: comum.label,
      aviso: `Conferência de mesa registrada: ${pendentes.length} como "${comum.label}", com o `
        + 'seu nome e o horário. Quem já estava marcado não foi tocado. Se alguém não estiver '
        + 'assim, abra o nome dessa criança e corrija — a correção guarda o que constava antes.' };
  }
  /* O ADENDO DA CHAMADA CONFIRMADA (fase 320), com as travas do `app_adendo_da_chamada`. */
  if (seg[0] === 'checks' && seg[2] === 'adendo' && metodo === 'POST') {
    if (!ESCREVEM_ADENDO.includes(eu.role)) {
      return new Recusa(403, 'O adendo da chamada é escrito pela equipe técnica ou pela coordenação.');
    }
    const k = CHAMADAS.find((x) => x.id === seg[1]);
    if (!k) return new Recusa(404, 'Chamada não encontrada');
    const opcao = opcoesDoTipo(k.tipo).find((o) => o.code === b.opcao);
    if (!opcao) {
      return new Recusa(400, `Escolha o que de fato aconteceu: ${opcoesDoTipo(k.tipo).map((o) => o.label).join('; ')}.`);
    }
    const nota = String(b.nota ?? '').trim();
    if (nota.length < 10) return new Recusa(400, 'Escreva o que aconteceu e por que o adendo, com pelo menos 10 letras.');
    if (k.status !== 'confirmada') {
      return new Recusa(400, 'A chamada ainda está aberta: a correção se faz na própria marcação.');
    }
    /* Só quem foi marcado, como o `app_adendo_da_chamada` (1720): a criança que chegou
       depois da chamada não recebe adendo dela. */
    if (!k.resultados[b.personId]) {
      return new Recusa(400, 'Esta criança não está nesta chamada: não foi marcada nela e não estava na casa naquela hora.');
    }
    const id = uid();
    k.adendos = [...(k.adendos ?? []), { id, personId: b.personId, opcao: opcao.code, nota,
                                         por: eu.fullName, em: new Date().toISOString() }];
    return { id, aviso: `Adendo registrado: "${opcao.label}", com o seu nome e o horário. A marcação da hora continua como foi registrada.` };
  }
  if (seg[0] === 'checks' && seg[2] === 'mark') {
    const k = CHAMADAS.find((x) => x.id === seg[1])!;
    if (k.status === 'confirmada') {
      return new Recusa(400,
        'Chamada já confirmada. A correção agora é um adendo, escrito pela equipe técnica ou pela coordenação.');
    }
    // Corrigir uma linha que veio da mesa a torna INDIVIDUAL: alguém olhou
    // aquela criança. A procedência não pode continuar dizendo "na mesa".
    k.resultados[b.personId] = { opcao: b.opcao, nota: b.nota, por: eu.fullName, em: new Date().toISOString() };
    return { ok: true };
  }
  if (seg[0] === 'checks' && seg[2] === 'confirm') {
    const k = CHAMADAS.find((x) => x.id === seg[1])!;
    const faltam = efetivoDaChamada(k).filter((p) => !k.resultados[p.id]);
    if (faltam.length) {
      return new Recusa(400,
        `Faltam ${faltam.length}: ${faltam.slice(0, 5).map((p) => p.nome).join(', ')}`
        + `${faltam.length > 5 ? ' e outros' : ''}. Ninguém é dado como conferido sem registro.`);
    }
    k.status = 'confirmada';
    /* E quem fecha assina (`confirmed_by`, fase 113). */
    k.confirmadaPor = eu.fullName;
    k.confirmadaEm = new Date().toISOString();
    /* A linha do Dia acompanha sozinha (fase 320): ela é lida das chamadas. */
    return { aviso: 'Chamada confirmada. O que foi registrado na hora continua como foi registrado.' };
  }

  // ---- plantão e passagem
  if (rota === '/shifts/ata-sections') {
    return {
      secoes: SECOES_ATA, ambientes: AMBIENTES_CASA,
      classificacoesEpisodio: CLASSIFICACOES_EPISODIO,
      aviso: 'A ATA descreve o TURNO e os AMBIENTES. A organização da casa é do ambiente, '
        + 'nunca de quem arrumou ou deixou de arrumar (§3.3).',
    };
  }
  if (rota === '/shifts/abertas' && metodo === 'GET') {
    const fecha: Record<string, string[]> = {
      diurno: ['lider_diurno', 'equipe_tecnica', 'coordenador'],
      noturno: ['lider_noturno_geral', 'equipe_tecnica', 'coordenador'],
    };
    return PLANTOES.filter((s) => s.data && ataDo(s.id).status === 'aberta').map((s) => ({
      plantaoId: s.id, ataId: ataDo(s.id).id, data: dataDoPlantao(s), turno: s.turno,
      situacao: 'rascunho', podeFechar: fecha[s.turno]?.includes(eu.role) ?? false,
    }));
  }
  if (rota === '/shifts' && metodo === 'GET') {
    return PLANTOES.filter((s) => !s.data).map((s) => {
      const a = ataDo(s.id);
      return {
        id: s.id, turno: s.turno, status: s.status, abertoEm: s.abertoEm, fechadoEm: s.fechadoEm,
        ataId: a.id, ataStatus: a.status,
        passagensAssinadas: s.passagens.length, recebimentos: s.recebimentos.length,
        assinaturasFaltantes: s.esperados.filter(
          (e) => !s.passagens.some((p) => p.userId === e.userId)).length,
      };
    });
  }
  if (rota === '/shifts' && metodo === 'POST') {
    const existente = PLANTOES.find((s) => !s.data && s.turno === b.turno);
    if (existente) return { plantaoId: existente.id, novo: false, turno: b.turno };
    const novo: Plantao = {
      id: uid(), turno: b.turno, status: 'aberto', abertoEm: new Date().toISOString(),
      fechadoEm: null, passagens: [], recebimentos: [],
      esperados: [{ quem: 'Nélio Fontes', cargo: 'lider_noturno_geral', userId: 'u8' }],
    };
    PLANTOES = [...PLANTOES, novo];
    return { plantaoId: novo.id, novo: true, turno: b.turno };
  }
  /**
   * O ARQUIVO DAS ATAS. Fica ANTES de `/shifts/:id`, e não por arrumação: o
   * roteador decide por segmento, `['shifts','ata-archive']` tem o mesmo
   * tamanho de `['shifts', id]`, e a consulta caía na busca do plantão — que
   * não achava nada e estourava com "reading 'id'". É a mesma regra do
   * servidor, onde a rota de palavra fixa vem antes do `:id`.
   *
   * Duas regras de alcance vivem aqui, e são as mesmas do servidor:
   * quem folheia (coordenação, equipe técnica e os dois líderes — o educador
   * não), e o que sai da ATA Geral Noturna (a linha desta casa; o caminho para
   * a folha das oito só para quem responde por ela).
   */
  // ---------- O PEDIDO DE LEITURA DA OBSERVAÇÃO RESTRITA (1540) ----------
  if (rota.startsWith('/shifts/ata-read-requests') && metodo === 'GET') {
    /* Uma rota para os dois lados, como no servidor: quem pediu vê os seus, quem
       decide vê a fila da casa. No servidor é a RLS que decide; aqui é este
       filtro, e ele tem de dizer a MESMA coisa (regra 14). */
    const decide = DECIDE_LEITURA.includes(eu.role);
    return {
      podeDecidir: decide,
      pedidos: PEDIDOS_DE_LEITURA
        .filter((x) => decide || x.quemId === eu.id)
        .map((x) => ({
          id: x.id, ataId: x.ataId, meu: x.quemId === eu.id,
          quem: x.quem, cargo: x.cargo,
          data: HOJE, turno: 'noturno',
          motivo: x.motivo, em: x.em,
          situacao: x.retiradoEm ? 'retirada'
            : x.liberado === null ? 'esperando' : x.liberado ? 'liberado' : 'negado',
          decididoPor: x.decidiuQuem, decididoEm: x.decidiuEm,
          motivoDaDecisao: x.motivoDaDecisao,
          retiradoPor: x.retiradoPor, retiradoEm: x.retiradoEm,
          motivoDaRetirada: x.motivoDaRetirada,
        })),
    };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'read-request'
      && metodo === 'POST') {
    const motivo = String(b.motivo ?? '').trim();
    if (LE_RESTRITA.includes(eu.role)) {
      return new Recusa(400, 'Você já lê as observações restritas desta casa.');
    }
    if (motivo.length < 10) {
      return new Recusa(400, 'Escreva o que você precisa saber. Quem decide lê esta frase, e é '
        + 'por ela que decide.');
    }
    if (!LINHAS_ATA.some((l) => l.ataId === seg[2] && l.restrita)) {
      return new Recusa(400, 'Esta ATA não tem observação restrita nenhuma.');
    }
    if (PEDIDOS_DE_LEITURA.some((x) => x.ataId === seg[2] && x.quemId === eu.id
                                       && x.liberado === null)) {
      return new Recusa(400, 'O seu pedido para esta ATA já está esperando resposta.');
    }
    if (temLiberacao(seg[2], eu.id)) {
      return new Recusa(400, 'Você já foi liberado para ler as observações restritas desta ATA.');
    }
    const id = uid();
    PEDIDOS_DE_LEITURA.push({
      id, ataId: seg[2], quem: eu.fullName, quemId: eu.id, cargo: eu.role,
      motivo, em: new Date().toISOString(),
      liberado: null, decidiuQuem: null, decidiuEm: null, motivoDaDecisao: null,
      retiradoEm: null, retiradoPor: null, motivoDaRetirada: null });
    return { id, aviso: 'Pedido registrado, com o seu motivo. A equipe técnica, a coordenação '
      + 'ou o Líder Diurno responde — e a resposta aparece aqui, liberada ou negada, com o '
      + 'motivo dela.' };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata-read-requests' && seg[3] === 'decide'
      && metodo === 'POST') {
    if (!DECIDE_LEITURA.includes(eu.role)) {
      return new Recusa(403, 'Quem decide sobre a observação restrita é a equipe técnica, a '
        + 'coordenação ou o Líder Diurno da casa.');
    }
    const pedido = PEDIDOS_DE_LEITURA.find((x) => x.id === seg[2]);
    if (!pedido) return new Recusa(404, 'Não encontrado, ou fora do seu alcance.');
    if (pedido.liberado !== null) return new Recusa(400, 'Este pedido já foi respondido.');
    if (pedido.quemId === eu.id) return new Recusa(400, 'Ninguém libera o próprio pedido.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) {
      return new Recusa(400, 'Escreva por que você libera ou nega. Negar é o que a pessoa vai '
        + 'perguntar; liberar é o que alguém vai perguntar pela criança.');
    }
    pedido.liberado = !!b.liberar;
    pedido.decidiuQuem = eu.fullName;
    pedido.decidiuEm = new Date().toISOString();
    pedido.motivoDaDecisao = motivo;
    return { ok: true, aviso: b.liberar
      ? 'Liberado, com o seu nome e o seu motivo. A pessoa passa a ler as observações '
        + 'restritas DESTA ATA, e de mais nenhuma. Você pode retirar a liberação depois.'
      : 'Negado, com o seu nome e o seu motivo. Quem pediu lê a sua resposta.' };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata-read-requests' && seg[3] === 'revoke'
      && metodo === 'POST') {
    if (!DECIDE_LEITURA.includes(eu.role)) {
      return new Recusa(403, 'Quem decide sobre a observação restrita é a equipe técnica, a '
        + 'coordenação ou o Líder Diurno da casa.');
    }
    const pedido = PEDIDOS_DE_LEITURA.find((x) => x.id === seg[2]);
    if (!pedido) return new Recusa(404, 'Não encontrado, ou fora do seu alcance.');
    if (pedido.liberado !== true || pedido.retiradoEm) {
      return { ok: true, mudou: false, aviso: 'Esta liberação já não estava valendo.' };
    }
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) {
      return new Recusa(400, 'Escreva por que a liberação sai. Quem foi liberado vai perguntar.');
    }
    pedido.retiradoEm = new Date().toISOString();
    pedido.retiradoPor = eu.fullName;
    pedido.motivoDaRetirada = motivo;
    return { ok: true, mudou: true,
      aviso: 'Liberação retirada, com o motivo. O pedido e a liberação continuam registrados '
        + '— é a história que responde depois.' };
  }

  if (rota === '/shifts/ata-archive' && metodo === 'GET') {
    /* O EDUCADOR ENTROU NA 1510 — "cada educador pode ver uma ata unificada da
       passagem dos dias anteriores" (22/09). Regra 14: a lista aqui é a mesma da
       `app_consulta_arquivo_ata`. */
    const folheia = ['coordenador', 'equipe_tecnica', 'lider_diurno',
                     'lider_noturno_geral', 'gestor_geral', 'educador'].includes(eu.role);
    if (!folheia) {
      return new Recusa(403,
        'O arquivo das ATAS é de quem trabalha nesta casa. Se você está vendo isto, '
        + 'fale com a coordenação. Pode ser que o seu vínculo com a casa não esteja lançado.');
    }
    /* E A ATA GERAL NOTURNA CONTINUA FORA para quem não a lê (1510): abrir a
       Geral ao educador de carona responderia à §10.2, que é pergunta da
       Fundação. A lista é a da política `gna_select`. */
    const leGeral = ['lider_noturno_geral', 'equipe_tecnica', 'coordenador',
                     'gestor_geral', 'lider_diurno'].includes(eu.role);
    const escala = String(q.get('escala') ?? 'dia');
    const base = String(q.get('data') || HOJE);
    const { de, ate } = janelaDeConsulta(escala, base);
    const veFolhaCompleta = eu.role === 'gestor_geral' || eu.role === 'lider_noturno_geral';

    /* Os plantões vivos saem dos plantões de verdade do protótipo, cada um no dia
       em que começou (fase 206): de dia, o noturno vivo é o de ONTEM; de noite, o
       diurno e o noturno vivos são do dia em que a noite começou. Assim o
       calendário e a tela da Passagem contam a mesma história. */
    const diaDoDiurno = DE_NOITE ? DIA_DO_NOTURNO : HOJE;
    const diaDoNoturno = DE_NOITE ? DIA_DO_NOTURNO : ONTEM_SP;
    const vivos = new Map<string, AtaArquivada>();
    const vivo = (data: string) => {
      if (!vivos.has(data)) {
        const doLivro = ARQUIVO_ATAS.find((x) => x.data === data);
        vivos.set(data, doLivro ? { ...doLivro } : { data, diurno: null, noturno: null, geral: null });
      }
      return vivos.get(data)!;
    };
    vivo(diaDoDiurno).diurno = capaDoPlantao('diurno');
    vivo(diaDoNoturno).noturno = capaDoPlantao('noturno');
    vivo(HOJE).geral = linhaDaCasaNaGeral();
    /* E os plantões de dias anteriores que o protótipo tem vivos (a ATA do
       sábado que ninguém fechou): no calendário eles aparecem abertos. */
    for (const p of PLANTOES.filter((x) => x.data)) {
      (vivo(dataDoPlantao(p)) as any)[p.turno] = capaDe(p);
    }
    const dias = [
      ...[...vivos.values()],
      ...ARQUIVO_ATAS.filter((x) => !vivos.has(x.data)),
    ].sort((x, y) => (x.data < y.data ? 1 : -1))
     .filter((d) => d.data >= de && d.data <= ate)
     .filter((d) => d.diurno || d.noturno || d.geral)
     .map((d) => ({ ...d,
       geral: leGeral && d.geral && { ...d.geral,
         id: veFolhaCompleta ? ATA_GERAL.id : null,
         /* Fase 138: **o id da folha das oito não sai daqui** para quem só
            corrige a linha desta casa — com ele, a linha das outras sete estaria a
            uma chamada de distância. A tela corrige pela DATA. */
         podeCorrigir: ['lider_diurno', 'equipe_tecnica', 'coordenador'].includes(eu.role),
         correcoes: (d.geral as any).correcoes ?? [] } }));

    return { de, ate, escala, dias,
      notaAtaGeral: !leGeral
        ? 'A ATA Geral Noturna — o que a instituição registrou sobre as oito casas — não '
          + 'aparece aqui. Quem lê a linha desta casa na Geral é a coordenação, a equipe '
          + 'técnica e os líderes.'
        : veFolhaCompleta
        ? 'Da ATA Geral Noturna aparece aqui a linha desta casa. A folha completa das oito '
          + 'casas você abre pela ATA Geral do dia.'
        : 'Da ATA Geral Noturna aparece a linha desta casa — o que o Líder Noturno Geral '
          + 'registrou sobre ela. O que ele registrou sobre as outras casas é assunto delas.' };
  }

  // ---------- A ROTINA DA CASA (§8.1) ----------
  // Versionada de verdade também aqui: abrir versão nova ENCERRA a atual com a
  // data de hoje e COPIA os itens. Se a demonstração deixasse a rotina ser
  // reescrita, ela ensinaria o contrário do que o sistema faz.
  // ---------- O DOSSIÊ DO ACOLHIDO (§6.1) e as VIVÊNCIAS (§6.9) ----------
  // Palavra fixa antes dos ramos `:id`, pela mesma razão do servidor.
  if (rota === '/people/dossie/catalogo') {
    semearDossie();
    return { categorias: CATEGORIAS_DOSSIE, itens: DOSSIE_EXIGIDO,
      tiposDeVivencia: TIPOS_DE_VIVENCIA, tamanhoMaximo: TAMANHO_MAXIMO,
      aceitos: TIPOS_DE_ARQUIVO.map((t) => t.rotulo),
      aviso: 'O arquivo é conferido pela assinatura dele, não pela extensão. E o título nunca '
        + 'leva CPF, diagnóstico nem teor de decisão judicial: nome de arquivo aparece em '
        + 'lista, em busca e em pasta compartilhada.' };
  }
  if (seg[0] === 'people' && seg[2] === 'dossie' && metodo === 'GET') {
    semearDossie();
    const meus = DOSSIE_DOCS.filter((d) => d.personId === seg[1])
      .map(({ textos, ...d }) => ({ ...d, texto: textos?.length ? textos[textos.length - 1] : null }));
    const podeJudicial = VE_JUDICIAL.includes(eu.role);
    const categorias = CATEGORIAS_DOSSIE
      .filter((c) => !c.restrita || podeJudicial)
      .map((cat) => {
        const itens = DOSSIE_EXIGIDO.filter((i) => i.categoria === cat.code).map((i) => {
          const dele = meus.filter((d) => d.chave === i.chave);
          return { ...i, documentos: dele,
            situacao: dele.some((d) => d.aceitoEm) ? 'aceito'
              : dele.length ? 'aguardando_conferencia' : 'falta' };
        });
        return { ...cat, itens,
          obrigatoriosQueFaltam: itens.filter((i) => i.obrigatorio && i.situacao === 'falta')
            .map((i) => i.label),
          aguardandoConferencia: itens.filter((i) => i.situacao === 'aguardando_conferencia').length };
      });
    return { categorias, avulsos: meus.filter((d) => !d.chave),
      vence: meus.filter((d) => d.validoAte).slice(0, 5),
      aviso: 'Anexar não é conferir. O arquivo entra, e o aceite é de quem OLHOU e disse que é '
        + 'aquele documento e que está legível — com o nome dessa pessoa e o horário.' };
  }
  if (seg[0] === 'people' && seg[2] === 'documents' && seg.length === 3 && metodo === 'POST') {
    const proibido = tituloProibido(String(b.titulo ?? ''));
    if (proibido) return new Recusa(400, proibido);
    const noNome = tituloProibido(String(b.nomeArquivo ?? 'arquivo'));
    if (noNome) return new Recusa(400, `O NOME DO ARQUIVO tem o mesmo problema: ${noNome}`);
    const tipo = tipoDoDataUrl(String(b.conteudo ?? ''));
    if (!tipo) {
      return new Recusa(400,
        'Este arquivo não é imagem nem PDF. O dossiê guarda documento digitalizado, e a '
        + 'conferência é pela assinatura do arquivo, não pela extensão do nome.');
    }
    const condicaoId = b.condicaoId ? String(b.condicaoId) : null;
    const restricaoId = b.restricaoId ? String(b.restricaoId) : null;
    if (condicaoId && restricaoId) {
      return new Recusa(400, 'Anexe a um registro de cada vez: a alergia ou a restrição.');
    }
    if ((condicaoId || restricaoId) && (b.categoria !== 'saude' || b.chave)) {
      return new Recusa(400, 'O laudo e a receita da alergia ou da restrição ficam na pasta da saúde.');
    }
    const id = uid();
    DOSSIE_DOCS.unshift({ id, personId: String(seg[1]), chave: b.chave ? String(b.chave) : null,
      condicaoId, restricaoId,
      categoria: String(b.categoria), titulo: String(b.titulo).trim(),
      emitidoEm: b.emitidoEm ? String(b.emitidoEm) : null,
      validoAte: b.validoAte ? String(b.validoAte) : null, origem: null,
      anexadoEm: new Date().toISOString(), anexadoPor: eu.fullName,
      aceitoEm: null, aceitoPor: null, notaDoAceite: null, versao: 1,
      conteudo: String(b.conteudo),
      arquivo: { nome: String(b.nomeArquivo), tipo,
                 tamanho: Math.round(String(b.conteudo).length * 0.75), sha256: uid() } });
    return { id, tipo,
      aviso: 'Arquivo guardado — e ainda NÃO conferido. Abra a prévia e confirme que é este '
        + 'documento e que está legível; o aceite fica com o seu nome e o horário.' };
  }
  if (seg[0] === 'people' && seg[2] === 'documents' && seg[4] === 'accept' && metodo === 'POST') {
    const d = DOSSIE_DOCS.find((x) => x.id === seg[3]);
    if (!d) return new Recusa(404, 'Documento não encontrado.');
    if (d.aceitoEm) {
      return new Recusa(400,
        'Este documento não existe nesta criança, ou já foi conferido. Se o arquivo estiver '
        + 'errado, anexe a versão certa. O que foi aceito antes continua registrado.');
    }
    d.aceitoEm = new Date().toISOString(); d.aceitoPor = eu.fullName;
    d.notaDoAceite = b.nota ? String(b.nota) : null;
    return { ok: true, aviso: 'Conferido, com o seu nome e o horário.' };
  }
  /* BAIXAR (fase 124). Mesma leitura, outro ato — e é o servidor que registra
     a saída, e não o navegador salvando os bytes que a prévia já tem. */
  if (seg[0] === 'people' && seg[2] === 'documents' && seg[4] === 'download'
      && metodo === 'POST') {
    const d = DOSSIE_DOCS.find((x) => x.id === seg[3]);
    if (!d) return new Recusa(404, 'Documento não encontrado.');
    const [cab, dados] = d.conteudo.split(',');
    return { nome: d.arquivo.nome, tipo: (cab.match(/data:([^;]+)/) ?? [])[1] ?? 'image/jpeg',
             conteudo: dados ?? '' };
  }
  /* O TEXTO CONFERIDO DO PAPEL (fase 234): quem pode anexar guarda; corrigir acrescenta versão. */
  if (seg[0] === 'people' && seg[2] === 'documents' && seg[4] === 'texto' && metodo === 'POST') {
    const d = DOSSIE_DOCS.find((x) => x.id === seg[3] && x.personId === seg[1]);
    if (!d) return new Recusa(404, 'Documento não encontrado.');
    if (!GUARDA_TEXTO_DO_DOCUMENTO.includes(eu.role)) {
      return new Recusa(403, 'Quem guarda o texto do documento é quem pode anexar documento ao perfil.');
    }
    const texto = typeof b.texto === 'string' ? b.texto.trim() : '';
    if (!texto) return new Recusa(400, 'Escreva ou confira o texto antes de guardar.');
    if (texto.length > 20000) return new Recusa(400, 'O texto passa de 20 mil letras. Guarde só a parte que importa.');
    d.textos ??= [];
    const versao = d.textos.length + 1;
    d.textos.push({ texto, versao, origem: b.origem === 'digitado' ? 'digitado' : 'leitura_no_aparelho',
      por: eu.fullName, em: new Date().toISOString() });
    return { ok: true, versao };
  }
  /* As páginas para ler: a foto volta como veio. O PDF é desenhado pelo servidor
     instalado; o servidor de mentira não tem quem desenhe. */
  if (seg[0] === 'people' && seg[2] === 'documents' && seg[4] === 'paginas' && metodo === 'GET') {
    const d = DOSSIE_DOCS.find((x) => x.id === seg[3]);
    if (!d) return new Recusa(404, 'Documento não encontrado.');
    if (d.conteudo.startsWith('data:image')) return { paginas: [d.conteudo], total: 1 };
    return new Recusa(400, 'Neste protótipo a leitura do PDF fica para o sistema instalado. Com foto, ela lê aqui.');
  }
  if (seg[0] === 'people' && seg[2] === 'documents' && seg[4] === 'file' && metodo === 'GET') {
    const d = DOSSIE_DOCS.find((x) => x.id === seg[3]);
    if (!d) return new Recusa(404, 'Documento não encontrado.');
    const [cab, dados] = d.conteudo.split(',');
    return { nome: d.arquivo.nome, tipo: (cab.match(/data:([^;]+)/) ?? [])[1] ?? 'image/jpeg',
             conteudo: dados ?? '' };
  }
  if (seg[0] === 'people' && seg[2] === 'memories' && seg.length === 3 && metodo === 'GET') {
    semearDossie();
    const itens = VIVENCIAS.filter((v) => v.personId === seg[1]).map((v) => ({
      id: v.id, tipo: v.tipo, quando: v.quando, descricao: v.descricao,
      /* Derivados das fotos que EXISTEM, como no servidor (fase 124). */
      temFoto: v.fotos.length > 0,
      autorizacaoRegistrada: v.fotos.length > 0
        && v.fotos.every((f) => f.autorizacaoRegistrada),
      fotos: v.fotos.map((f) => ({
        id: f.id, nome: f.nome, tipo: f.tipo,
        autorizacaoRegistrada: f.autorizacaoRegistrada,
        temMiniatura: true,
        quemAparece: MARCAS_FOTO.filter((m) => m.fotoId === f.id && !m.retirada).map((m) => ({
          marcaId: m.id, personId: m.personId, nome: todosKids().find((k) => k.id === m.personId)?.nome ?? '',
          autorizacaoRegistrada: m.autorizada, marcadaPor: m.por })),
      })),
      arquivo: v.fotos.length ? { nome: v.fotos[0].nome, tipo: v.fotos[0].tipo } : null,
      registradoPor: v.registradoPor, registradoEm: v.registradoEm,
    }));
    /* Conta FOTOS sem autorização, e não vivências: a autorização é por foto. */
    const semAutorizacao = itens
      .reduce((n, v) => n + v.fotos.filter((f) => !f.autorizacaoRegistrada).length, 0);
    return { itens, tipos: TIPOS_DE_VIVENCIA, semAutorizacao,
      aviso: 'Este álbum é da criança. É o que ela leva quando sai, e costuma ser a única '
        + 'coisa do acolhimento que ela vai querer rever.',
      avisoDaAutorizacao: semAutorizacao > 0
        ? `${semAutorizacao} ${semAutorizacao === 1 ? 'foto está' : 'fotos estão'} sem a `
          + 'autorização de uso de imagem registrada. O sistema não impede — mas registra que '
          + 'não está, para ninguém ser pego de surpresa quando alguém perguntar.'
        : '' };
  }
  if (seg[0] === 'people' && seg[2] === 'memories' && seg.length === 3 && metodo === 'POST') {
    if (!TIPOS_DE_VIVENCIA.some((t) => t.code === b.tipo)) {
      return new Recusa(400, 'Tipo de vivência inválido.');
    }
    if (String(b.descricao ?? '').trim().length < 5) {
      return new Recusa(400,
        'Escreva o que aconteceu. A foto sozinha, daqui a dez anos, não diz de que dia foi.');
    }
    /* Uma lista só, venha ela do campo antigo ou do novo — como no servidor.
       Duas maneiras de receber a mesma coisa é como as duas divergem depois. */
    const pedidas: any[] = [
      ...(b.conteudo ? [{ conteudo: b.conteudo, nomeArquivo: b.nomeArquivo,
                          autorizacaoRegistrada: b.autorizacaoRegistrada }] : []),
      ...(Array.isArray(b.fotos) ? b.fotos : []),
    ];
    for (const f of pedidas) {
      if (!String(f.conteudo ?? '').startsWith('data:image')) {
        return new Recusa(400, 'A vivência recebe FOTO. Documento vai para o dossiê.');
      }
    }
    if (pedidas.length > 12) {
      return new Recusa(400,
        'Envie até 12 fotos por vez. Não é limite do álbum. É o tamanho de um envio que cabe '
        + 'numa conexão de casa; registre outra vivência, ou mande em duas levas.');
    }
    const id = uid();
    const fotos: FotoMock[] = pedidas.map((f) => ({
      id: uid(), nome: String(f.nomeArquivo ?? 'foto'), tipo: 'image/jpeg',
      conteudo: String(f.conteudo), autorizacaoRegistrada: f.autorizacaoRegistrada === true,
      miniatura: f.miniatura ? `data:image/jpeg;base64,${f.miniatura}` : undefined,
    }));
    VIVENCIAS.unshift({ id, personId: String(seg[1]), tipo: String(b.tipo),
      quando: String(b.quando), descricao: String(b.descricao).trim(), fotos,
      registradoPor: eu.fullName, registradoEm: new Date().toISOString() });
    return { id, fotos: fotos.length,
      aviso: fotos.length && !fotos.every((f) => f.autorizacaoRegistrada)
        ? 'Vivência registrada. A autorização de uso de imagem NÃO está registrada nesta foto — '
          + 'fica anotado assim, e o álbum mostra.'
        : 'Vivência registrada no álbum da criança.' };
  }
  /* A MINIATURA (fase 209): antes do ramo da foto inteira, que casaria pelo começo. */
  if (seg[0] === 'people' && seg[2] === 'memories' && seg[4] === 'photos' && seg[6] === 'miniatura' && metodo === 'GET') {
    semearDossie();
    const v = VIVENCIAS.find((x) => x.id === seg[3]);
    const f = v?.fotos.find((x) => x.id === seg[5]);
    if (!f) return new Recusa(404, 'Esta vivência não tem foto.');
    return { nome: f.nome, tipo: 'image/jpeg', conteudo: (f.miniatura ?? f.conteudo).split(',')[1] ?? '' };
  }
  /* QUEM APARECE NA FOTO (fase 209). */
  if (seg[0] === 'people' && seg[1] === 'memory-photos' && seg[3] === 'pessoas' && metodo === 'POST') {
    semearDossie();
    if (!['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador'].includes(eu.role)) {
      return new Recusa(403, 'Quem marca é a equipe da casa.');
    }
    const v = VIVENCIAS.find((x) => x.fotos.some((f) => f.id === seg[2]));
    if (!v || !todosKids().some((k) => k.id === b.personId)) return new Recusa(404, 'Foto ou criança não encontrada nesta casa.');
    if (v.personId === b.personId) return new Recusa(400, 'A foto já é do álbum desta criança.');
    if (MARCAS_FOTO.some((m) => m.fotoId === seg[2] && m.personId === b.personId && !m.retirada)) {
      return new Recusa(409, 'Esta criança já está marcada nesta foto.');
    }
    const id = uid();
    MARCAS_FOTO.push({ id, fotoId: seg[2], personId: String(b.personId), autorizada: b.autorizacaoRegistrada === true,
      por: eu.fullName, em: new Date().toISOString() });
    return { marcaId: id, aviso: 'Marcada. A foto passa a aparecer no álbum dela também.' };
  }
  if (seg[0] === 'people' && seg[1] === 'memory-tags' && seg[3] === 'remover' && metodo === 'POST') {
    const m = MARCAS_FOTO.find((x) => x.id === seg[2]);
    if (!m) return new Recusa(404, 'Marca não encontrada.');
    if (m.retirada) return new Recusa(409, 'Esta marca já foi retirada.');
    if (String(b.motivo ?? '').trim().length < 5) return new Recusa(400, 'Escreva por que a marca sai (ex.: não é ela na foto).');
    m.retirada = { por: eu.fullName, em: new Date().toISOString(), motivo: String(b.motivo).trim() };
    return { aviso: 'A marca saiu, e fica registrado quem tirou e por quê.' };
  }
  if (seg[0] === 'people' && seg[2] === 'aparece-em' && metodo === 'GET') {
    semearDossie();
    return MARCAS_FOTO.filter((m) => m.personId === seg[1] && !m.retirada).flatMap((m) => {
      const v = VIVENCIAS.find((x) => x.fotos.some((f) => f.id === m.fotoId));
      return v ? [{ marcaId: m.id, fotoId: m.fotoId, vivenciaId: v.id, donoId: v.personId,
        descricao: v.descricao, quando: v.quando, autorizacaoRegistrada: m.autorizada,
        marcadaPor: m.por, marcadaEm: m.em }] : [];
    });
  }
  /* UMA foto específica (fase 124). Antes do ramo `/file`, que casaria por
     posição se a ordem se invertesse — é a falha 3 do `contrato-rotas`. */
  if (seg[0] === 'people' && seg[2] === 'memories' && seg[4] === 'photos' && metodo === 'GET') {
    const v = VIVENCIAS.find((x) => x.id === seg[3]);
    const f = v?.fotos.find((x) => x.id === seg[5]);
    if (!f) return new Recusa(404, 'Esta vivência não tem foto.');
    return { nome: f.nome, tipo: f.tipo, conteudo: f.conteudo.split(',')[1] ?? '' };
  }
  if (seg[0] === 'people' && seg[2] === 'memories' && seg[4] === 'file' && metodo === 'GET') {
    const v = VIVENCIAS.find((x) => x.id === seg[3]);
    const f = v?.fotos[0];
    if (!f) return new Recusa(404, 'Esta vivência não tem foto.');
    return { nome: f.nome, tipo: f.tipo, conteudo: f.conteudo.split(',')[1] ?? '' };
  }

  if (seg[0] === 'routine' && seg.length === 1 && metodo === 'GET') {
    const v = VERSOES_ROTINA.find((x) => x.vigenteAte === null) ?? null;
    return {
      versao: v ? { id: v.id, numero: v.numero, vigenteDesde: v.vigenteDesde, nota: v.nota } : null,
      itens: v ? ITENS_ROTINA.filter((i) => i.versaoId === v.id)
        .sort((a, z) => a.inicio.localeCompare(z.inicio))
        .map((i) => ({
          id: i.id, tipo: i.tipo, titulo: i.titulo, inicio: i.inicio, fim: i.fim,
          diasSemana: i.diasSemana, coletiva: i.coletiva,
          acolhido: i.acolhidoId
            ? { id: i.acolhidoId,
                nome: KIDS.find((k) => k.id === i.acolhidoId)?.nome ?? '(fora do seu alcance)',
                visivel: KIDS.some((k) => k.id === i.acolhidoId) }
            : null,
          instrucoes: i.instrucoes, transporte: null,
          prioridade: 3, exigeCiencia: !i.coletiva,
        })) : [],
      tipos: TIPOS_ROTINA, dias: DIAS_DA_SEMANA,
      podeAlterar: ALTERA_ROTINA.includes(eu.role),
      aviso: v
        ? 'Alterar a rotina cria uma VERSÃO NOVA. A anterior continua inteira: é ela que '
          + 'explica por que o dia de dois meses atrás foi daquele jeito.'
        : 'Esta casa ainda não tem rotina registrada. Enquanto não tiver, o dia nasce '
          + 'do que está na agenda e do que a equipe lançar — e não de um molde escrito.',
    };
  }
  if (seg[0] === 'routine' && seg[1] === 'history' && metodo === 'GET') {
    /* Os itens de cada versão vão junto, como no servidor (fase 331). */
    return [...VERSOES_ROTINA].sort((a, z) => z.numero - a.numero).map((v) => ({
      numero: v.numero, vigenteDesde: v.vigenteDesde, vigenteAte: v.vigenteAte,
      nota: v.nota, atual: v.vigenteAte === null,
      itens: ITENS_ROTINA.filter((i) => i.versaoId === v.id)
        .sort((a, z) => a.inicio.localeCompare(z.inicio))
        .map((i) => ({
          id: i.id, tipo: i.tipo, titulo: i.titulo, inicio: i.inicio, fim: i.fim,
          diasSemana: i.diasSemana, coletiva: i.coletiva,
          acolhido: i.acolhidoId
            ? { id: i.acolhidoId, nome: KIDS.find((k) => k.id === i.acolhidoId)?.nome ?? '(fora do seu alcance)',
                visivel: KIDS.some((k) => k.id === i.acolhidoId) }
            : null,
          instrucoes: i.instrucoes, transporte: null, prioridade: 3, exigeCiencia: !i.coletiva,
        })),
    }));
  }
  if (seg[0] === 'routine' && seg[1] === 'versions' && seg.length === 2 && metodo === 'POST') {
    if (!ALTERA_ROTINA.includes(eu.role)) {
      return new Recusa(403, 'Somente equipe técnica e coordenação alteram a rotina.');
    }
    if (!String(b.motivo ?? '').trim()) {
      return new Recusa(400, 'Descreva o motivo da nova versão da rotina.');
    }
    const atual = VERSOES_ROTINA.find((x) => x.vigenteAte === null) ?? null;
    if (atual) atual.vigenteAte = HOJE;
    const nova = { id: uid(), numero: (atual?.numero ?? 0) + 1, vigenteDesde: HOJE,
                   vigenteAte: null as string | null, nota: String(b.motivo).trim() };
    VERSOES_ROTINA.push(nova);
    // Copiar os itens é o que faz a versão nova ser um PONTO DE PARTIDA e não
    // uma folha em branco: ninguém reescreve a rotina inteira para mudar a
    // hora da janta.
    if (atual) {
      for (const i of ITENS_ROTINA.filter((x) => x.versaoId === atual.id)) {
        ITENS_ROTINA.push({ ...i, id: uid(), versaoId: nova.id });
      }
    }
    return { versaoId: nova.id, numero: nova.numero };
  }
  if (seg[0] === 'routine' && seg[1] === 'versions' && seg[3] === 'items' && metodo === 'POST') {
    if (!ALTERA_ROTINA.includes(eu.role)) {
      return new Recusa(403, 'Somente equipe técnica e coordenação alteram a rotina.');
    }
    const v = VERSOES_ROTINA.find((x) => x.id === seg[2]);
    if (!v) return new Recusa(404, 'Versão de rotina não encontrada.');
    if (v.vigenteAte !== null) {
      return new Recusa(409,
        'Esta versão da rotina já foi encerrada e não recebe itens novos. O que ela contém é o '
        + 'que a casa seguiu naquele período. Abra uma versão nova para alterar a rotina.');
    }
    if (!TIPOS_ROTINA.some((t) => t.code === b.kind)) {
      return new Recusa(400, 'Tipo de item de rotina inválido.');
    }
    if (!/^\d{2}:\d{2}$/.test(String(b.startTime ?? ''))) {
      return new Recusa(400, 'Informe o horário de início no formato 07:00.');
    }
    if (String(b.title ?? '').trim().length < 3) {
      return new Recusa(400, 'Dê um nome ao item: é o que a educadora lê na linha do dia.');
    }
    if (!b.collective && !b.personId) {
      return new Recusa(400, 'Item individual precisa indicar o acolhido.');
    }
    const id = uid();
    ITENS_ROTINA.push({
      id, versaoId: v.id, tipo: String(b.kind), titulo: String(b.title).trim(),
      inicio: String(b.startTime), fim: b.endTime ? String(b.endTime) : null,
      diasSemana: Array.isArray(b.weekdays) ? b.weekdays : [0, 1, 2, 3, 4, 5, 6],
      coletiva: b.collective !== false,
      acolhidoId: b.collective === false ? String(b.personId) : null,
      instrucoes: b.instructions ? String(b.instructions) : null,
    });
    return { id };
  }

  // ------------------------------------------------------------------ ATA
  /*
   * A ATA DO TURNO ANTERIOR (0970). Palavra fixa ANTES de `/shifts/:id`: os
   * dois roteadores decidem por segmento, e trocar a ordem faria a consulta
   * virar busca de um plantão chamado "anterior".
   */
  if (rota.startsWith('/shifts/anterior') && metodo === 'GET') {
    const anterior = PLANTOES.find((p) => p.id === 's0');
    if (!anterior) {
      return { existe: false,
        aviso: 'Ainda não há plantão anterior registrado nesta casa. O primeiro turno a fechar '
          + 'é o que a próxima equipe vai ler.' };
    }
    return { existe: true, ...(responder(`/shifts/${anterior.id}`, ['shifts', anterior.id],
                                          q, {}, 'GET') as object) };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata-notes' && seg[2] === 'attachments' && seg[4] === 'file' && metodo === 'GET') {
    /* Quem lê a linha abre o anexo; o da linha restrita, só quem lê a restrita. */
    const linha = LINHAS_ATA.find((l) => (l.anexos ?? []).some((x) => x.id === seg[3]));
    const x = linha?.anexos?.find((y) => y.id === seg[3]);
    if (!linha || !x || (linha.restrita && !LE_RESTRITA.includes(eu.role) && !temLiberacao(linha.ataId, eu.id))) {
      return new Recusa(404, 'Anexo não encontrado, ou fora do seu alcance.');
    }
    return { nome: x.nome, tipo: x.tipo, conteudo: x.conteudo };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'write-requests' && metodo === 'GET') {
    const decide = decideEscritaNaAta(seg[2], eu.role);
    return {
      podeEscrever: podeEscreverNaAta(seg[2], eu.role, eu.id), decide,
      pedidos: PEDIDOS_DE_ESCRITA.filter((x) => x.ataId === seg[2] && (decide || x.quemId === eu.id))
        .slice().reverse().map((x) => ({
          id: x.id, quem: x.quem, motivo: x.motivo, pedidoEm: x.em,
          situacao: x.autorizado === null ? 'esperando' : x.autorizado ? 'autorizado' : 'recusado',
          decidiu: x.decidiu, decididoEm: x.decididoEm, motivoDaDecisao: x.motivoDaDecisao,
        })),
    };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'write-request' && metodo === 'POST') {
    if (eu.role === 'gestor_geral') return new Recusa(403, 'O Gestor Geral lê a ATA e não registra nela.');
    if (podeEscreverNaAta(seg[2], eu.role, eu.id)) return new Recusa(400, 'Você já escreve nesta ATA.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 5) return new Recusa(400, 'Escreva o motivo do pedido.');
    if (PEDIDOS_DE_ESCRITA.some((x) => x.ataId === seg[2] && x.quemId === eu.id && x.autorizado === null)) {
      return new Recusa(400, 'O seu pedido para esta ATA já está esperando resposta.');
    }
    const id = uid();
    PEDIDOS_DE_ESCRITA.push({ id, ataId: seg[2], quemId: eu.id, quem: eu.fullName, motivo,
      em: new Date().toISOString(), autorizado: null, decidiu: null, decididoEm: null, motivoDaDecisao: null });
    return { id, aviso: 'Pedido registrado, com o seu motivo. O líder do turno ou a coordenação responde, e a resposta aparece aqui.' };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata-write-requests' && seg[3] === 'decide' && metodo === 'POST') {
    const pedido = PEDIDOS_DE_ESCRITA.find((x) => x.id === seg[2]);
    if (!pedido) return new Recusa(404, 'Não encontrado, ou fora do seu alcance.');
    if (!decideEscritaNaAta(pedido.ataId, eu.role)) return new Recusa(403, 'Quem autoriza é o líder deste turno ou a coordenação.');
    if (pedido.autorizado !== null) return new Recusa(400, 'Este pedido já foi respondido.');
    if (typeof b.autoriza !== 'boolean') return new Recusa(400, 'Diga se o pedido está autorizado ou recusado.');
    pedido.autorizado = b.autoriza; pedido.decidiu = eu.fullName;
    pedido.decididoEm = new Date().toISOString(); pedido.motivoDaDecisao = String(b.motivo ?? '').trim() || null;
    return { ok: true, aviso: b.autoriza
      ? 'Autorizado, com o seu nome. A pessoa passa a escrever nesta ATA, e em mais nenhuma.'
      : 'Recusado, com o seu nome. Quem pediu lê a resposta.' };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'notes' && metodo === 'POST') {
    /* A linha que sobe pela fila (fase 358) traz a hora do aparelho e o
       identificador; o reenvio encontra a linha. */
    const daFila = b.__daFila === true;
    const opId = String(b.__clientOpId ?? b.clientOpId ?? '');
    if (opId && LINHAS_ATA.some((l: any) => l.clientOpId === opId && l.autorId === eu.id)) {
      return { duplicada: true, aviso: 'Esta linha já estava registrada.' };
    }
    if (ATAS.find((x) => x.id === seg[2])?.status === 'fechada') {
      return new Recusa(409, 'Esta ATA já foi fechada e não recebe linha nova. Escreva na ATA do turno que está aberto, dizendo a hora do fato. Se o que falta é nesta ATA, a coordenação reabre e deixa adendo.');
    }
    if (!podeEscreverNaAta(seg[2], eu.role, eu.id)) {
      return new Recusa(403, 'Você não está na escala deste turno. Peça para escrever nesta ATA: o líder do turno ou a coordenação autoriza.');
    }
    const texto = String(b.texto ?? '').trim();
    if (texto.length < 3) return new Recusa(400, 'Escreva a linha antes de registrar.');
    const restrita = b.restrita === true;
    if (restrita && !LE_RESTRITA.includes(eu.role)) {
      return new Recusa(403, 'A linha restrita é da coordenação, da equipe técnica e dos '
        + 'líderes. Quem escreve uma linha precisa poder relê-la depois.');
    }
    /* Até dez fotos ou documentos (fase 233), com o nome neutro, como no servidor:
       o nome que o arquivo tinha no aparelho não entra. */
    const lista: any[] = Array.isArray(b.anexos) ? b.anexos : [];
    const recusa = recusaDosAnexos(lista.map((a) => bytesDoBase64(String(a?.conteudo ?? ''))));
    if (recusa) return new Recusa(400, recusa);
    const idLinha = uid();
    const anexos = lista.map((a, k) => {
      const pdf = String(a.conteudo).startsWith('JVBER');
      const png = String(a.conteudo).startsWith('iVBOR');
      return { id: `${idLinha}-anexo-${k + 1}`, nome: pdf ? `documento-${k + 1}.pdf` : `foto-${k + 1}.${png ? 'png' : 'jpg'}`,
               tipo: pdf ? 'application/pdf' : png ? 'image/png' : 'image/jpeg',
               tamanho: bytesDoBase64(String(a.conteudo)), conteudo: String(a.conteudo) };
    });
    LINHAS_ATA.push({ id: idLinha, ataId: seg[2], autorId: eu.id, quem: eu.fullName,
      cargo: eu.role, texto, restrita,
      quando: daFila && b.__quando ? String(b.__quando) : new Date().toISOString(),
      escritaEm: new Date().toISOString(), anexos,
      ...(opId ? { clientOpId: opId } : {}), ...(daFila ? { semSinal: true } : {}) } as any);
    return { id: idLinha, anexos: anexos.length,
      aviso: restrita
        ? 'Linha registrada, restrita à coordenação, à equipe técnica e aos líderes. Quem não a '
          + 'alcança vê que ela existe, e não o que ela diz.'
        : 'Linha registrada com o seu nome. Ela não é reescrita: para corrigir, escreva outra.' };
  }

  // ---------------------------------------------------------------- ESCALA
  /*
   * A ESCALA (§5.12). Palavra fixa ANTES do `:id`, como no servidor: os dois
   * roteadores decidem por segmento, e `/escala/folha` cairia em
   * `/escala/:id/...` se a ordem se invertesse — foi o defeito da fase 60 no
   * mock, e o do arquivo das ATAS antes dele.
   */
  if (rota.startsWith('/escala/folha') && metodo === 'GET') {
    const de = String(q.get('de') ?? HOJE);
    const ate = String(q.get('ate') ?? HOJE);
    return folhaDaEscala({
      casa: `${CASA.code} · ${CASA.name}`,
      de, ate,
      linhas: linhasDaEscalaParaFolha(de, ate),
      autor: { nome: eu.fullName, cargo: cargoNoDocumento(eu.role) },
    });
  }
  if (rota === '/escala/export' && metodo === 'POST') {
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 10) {
      return new Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const de = String(b.de ?? HOJE);
    const ate = String(b.ate ?? HOJE);
    const folha = folhaDaEscala({
      casa: `${CASA.code} · ${CASA.name}`, de, ate,
      linhas: linhasDaEscalaParaFolha(de, ate),
      autor: { nome: eu.fullName, cargo: cargoNoDocumento(eu.role) },
    });
    return {
      nomeArquivo: nomeDaFolha(folha.titulo),
      conteudoBase64: gerarDocx(folha, timbreEmBytes()),
      aviso: 'Escala exportada em Word. A saída fica registrada com o seu nome, a finalidade e '
        + 'o horário.',
    };
  }
  /*
   * O RASCUNHO DO MÊS (fase 165), com as regras do servidor: cópia do mesmo
   * dia da semana quatro semanas antes (oito, se cair no próprio mês), um
   * rascunho aberto por mês, só quem monta a escala vê, e nada se apaga.
   */
  if (rota.startsWith('/escala/rascunho')) {
    if (!['lider_diurno', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Quem monta a escala da casa é a coordenação, a equipe técnica ou o Líder Diurno dela.');
    }
    const mesDe = (m: string) => { const r = /^(\d{4})-(\d{2})/.exec(m); return r ? `${r[1]}-${r[2]}-01` : null; };
    const aberto = (mes: string) => RASCUNHOS_DA_ESCALA.find((r) => r.mes === mes && r.status === 'aberto');
    if (rota === '/escala/rascunho' && metodo === 'GET') {
      const mes = mesDe(String(q.get('mes') ?? ''));
      if (!mes) return new Recusa(400, 'Informe o mês no formato 2026-10.');
      const r = aberto(mes);
      if (!r) return { mes, rascunho: null };
      const itens = r.itens.filter((i) => !i.retirado).sort((x, y) => (x.data + x.turno).localeCompare(y.data + y.turno));
      return { mes, rascunho: { id: r.id, criadoPor: r.criadoPor, criadoEm: r.criadoEm, itens, conflitos: 0 } };
    }
    if (rota === '/escala/rascunho' && metodo === 'POST') {
      const mes = mesDe(String(b.mes ?? ''));
      if (!mes) return new Recusa(400, 'Informe o mês no formato 2026-10.');
      if (mes < `${HOJE.slice(0, 7)}-01`) {
        return new Recusa(400, 'O rascunho é para o mês atual ou os próximos; mês que já passou não se remonta.');
      }
      if (aberto(mes)) return new Recusa(400, 'Já existe um rascunho aberto para este mês. Publique ou descarte o anterior.');
      const somar = (iso: string, n: number) => {
        const d = new Date(isoNaInstituicao(iso)); d.setDate(d.getDate() + n);
        return d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
      };
      const r: RascunhoMock = { id: uid(), mes, criadoPor: eu.fullName, criadoEm: new Date().toISOString(),
        status: 'aberto', itens: [] };
      for (let d = mes; d.slice(0, 7) === mes.slice(0, 7); d = somar(d, 1)) {
        const origem = somar(d, -28) < mes ? somar(d, -28) : somar(d, -56);
        /* Quem não entra na escala não é copiado (identity/1729). */
        for (const x of ESCALA.filter((e) => e.data === origem && !e.revogadaEm && acompanhaCrianca(e.cargo))) {
          r.itens.push({ id: uid(), userId: x.userId, quem: x.quem, cargo: x.cargo, data: d, turno: x.turno,
            inicio: x.inicio, fim: x.fim, nota: x.nota, incluidoAMao: false, conflito: null,
            conflitoCasa: null, retirado: false });
        }
      }
      RASCUNHOS_DA_ESCALA.push(r);
      return { rascunhoId: r.id, copiados: r.itens.length, foraPorInativo: [],
        aviso: `Rascunho criado com ${quantos(r.itens.length, 'plantão copiado', 'plantões copiados')} do mesmo dia da semana `
          + 'quatro semanas antes. Ele ainda não vale: revise e publique quando estiver certo.' };
    }
    if (seg[2] === 'itens' && seg[4] === 'retirar' && metodo === 'POST') {
      const it = RASCUNHOS_DA_ESCALA.flatMap((r) => r.status === 'aberto' ? r.itens : []).find((i) => i.id === seg[3] && !i.retirado);
      if (!it) return new Recusa(404, 'Rascunho não encontrado.');
      it.retirado = true;
      return { ok: true };
    }
    const r = RASCUNHOS_DA_ESCALA.find((x) => x.id === seg[2]);
    if (!r) return new Recusa(404, 'Rascunho não encontrado.');
    if (r.status !== 'aberto') return new Recusa(400, 'Este rascunho já foi publicado ou descartado.');
    if (seg[3] === 'itens' && metodo === 'POST') {
      const quem = EQUIPE_CASA.find((m) => m.id === String(b.userId ?? ''));
      if (!quem) return new Recusa(400, 'Esta pessoa não está ativa no sistema.');
      if (!acompanhaCrianca(quem.cargo)) return new Recusa(400, 'A cozinha e a portaria não entram na escala de plantão. Elas veem a própria tela ao entrar, e a equipe da casa imprime o que precisarem.');
      if (String(b.data ?? '').slice(0, 7) !== r.mes.slice(0, 7)) {
        return new Recusa(400, 'O dia precisa ser do mês deste rascunho.');
      }
      if (r.itens.some((i) => !i.retirado && i.userId === quem.id && i.data === b.data && i.turno === b.turno)) {
        return new Recusa(400, 'Esta pessoa já está neste turno no rascunho.');
      }
      const id = uid();
      r.itens.push({ id, userId: quem.id, quem: quem.nome, cargo: quem.cargo, data: String(b.data),
        turno: b.turno === 'noturno' ? 'noturno' : 'diurno', inicio: b.inicio || null, fim: b.fim || null,
        nota: b.nota || null, incluidoAMao: true, conflito: null, conflitoCasa: null, retirado: false });
      return { id, ok: true };
    }
    if (seg[3] === 'publicar' && metodo === 'POST') {
      let publicados = 0; let jaEscalados = 0;
      for (const i of r.itens.filter((x) => !x.retirado)) {
        if (ESCALA.some((x) => x.data === i.data && x.turno === i.turno && x.userId === i.userId && !x.revogadaEm)) {
          jaEscalados++; continue;
        }
        ESCALA.push({ id: uid(), userId: i.userId, quem: i.quem, cargo: i.cargo, data: i.data,
          turno: i.turno as 'diurno' | 'noturno', inicio: i.inicio, fim: i.fim, nota: i.nota,
          revogadaEm: null, motivoRevogacao: null, revogadaPor: null });
        publicados++;
      }
      r.status = 'publicado';
      return { publicados, jaEscalados, foraPorInativo: 0,
        aviso: `${quantos(publicados, 'plantão publicado', 'plantões publicados')} na escala da casa.`
          + (jaEscalados ? ` ${quantos(jaEscalados, 'já estava na escala e ficou como estava', 'já estavam na escala e ficaram como estavam')}.` : '') };
    }
    if (seg[3] === 'descartar' && metodo === 'POST') {
      if (String(b.motivo ?? '').trim().length < 5) return new Recusa(400, 'Escreva por que o rascunho foi descartado.');
      r.status = 'descartado'; r.motivo = String(b.motivo).trim();
      return { ok: true, aviso: 'Rascunho descartado. Ele continua registrado, com o motivo.' };
    }
  }
  if (rota.startsWith('/escala') && metodo === 'GET') {
    const de = String(q.get('de') ?? HOJE);
    const ate = String(q.get('ate') ?? HOJE);
    return escalaDoPeriodo(de, ate);
  }
  if (rota === '/escala' && metodo === 'POST') {
    if (!['lider_diurno', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Quem monta a escala é a coordenação, a equipe técnica ou o Líder Diurno desta casa.');
    }
    if (b.repetirACada && !b.ate) {
      return new Recusa(400, 'Para repetir, diga até quando, uma repetição sem fim escreveria '
        + 'plantão para sempre.');
    }
    const quem = EQUIPE_CASA.find((m) => m.id === String(b.userId ?? ''));
    if (!quem) return new Recusa(400, 'Esta pessoa não está ativa no sistema.');
    if (!acompanhaCrianca(quem.cargo)) return new Recusa(400, 'A cozinha e a portaria não entram na escala de plantão. Elas veem a própria tela ao entrar, e a equipe da casa imprime o que precisarem.');
    const passo = Number(b.repetirACada ?? 0);
    let data = String(b.data);
    let criadas = 0; let jaExistiam = 0;
    for (;;) {
      const existe = ESCALA.some((x) => x.data === data && x.turno === b.turno
        && x.userId === quem.id && !x.revogadaEm);
      if (existe) { jaExistiam++; } else {
        ESCALA.push({ id: uid(), userId: quem.id, quem: quem.nome, cargo: quem.cargo,
          data, turno: b.turno === 'noturno' ? 'noturno' : 'diurno',
          inicio: b.inicio ? String(b.inicio) : null, fim: b.fim ? String(b.fim) : null,
          nota: b.nota ? String(b.nota) : null,
          revogadaEm: null, motivoRevogacao: null, revogadaPor: null });
        criadas++;
      }
      if (!passo || !b.ate) break;
      const d = new Date(isoNaInstituicao(data));
      d.setDate(d.getDate() + passo);
      data = d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
      if (data > String(b.ate)) break;
    }
    return { criadas, jaExistiam,
      aviso: jaExistiam > 0
        ? `${quantos(criadas, 'plantão escalado', 'plantões escalados')}. `
          + `${quantos(jaExistiam, 'já estava na escala e ficou como estava', 'já estavam na escala e ficaram como estavam')}.`
        : `${quantos(criadas, 'plantão escalado', 'plantões escalados')}.` };
  }
  /*
   * SUBSTITUIR NUM GESTO (fase 123) — antes de `revogar` na ordem de leitura.
   *
   * Recusa pelos MESMOS motivos e com as MESMAS frases do servidor, e faz os
   * dois atos na mesma passada: a pessoa nova entra ANTES de a antiga sair,
   * porque é assim que a função do banco faz — se a nova já estivesse no
   * turno, o erro chega com o turno ainda intacto.
   */
  if (seg[0] === 'escala' && seg[2] === 'substituir' && metodo === 'POST') {
    if (!['lider_diurno', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Quem monta a escala é a coordenação, a equipe técnica ou o Líder Diurno desta casa.');
    }
    const alvo = ESCALA.find((x) => x.id === seg[1]);
    if (!alvo) return new Recusa(404, 'Plantão não encontrado na escala.');
    if (alvo.revogadaEm) {
      return new Recusa(400, 'Este plantão já tinha sido retirado da escala. Escale a pessoa '
        + 'nova direto.');
    }
    const novo = EQUIPE_CASA.find((m) => m.id === String(b.novoUserId ?? ''));
    if (!novo) return new Recusa(400, 'Esta pessoa não está ativa no sistema.');
    if (!acompanhaCrianca(novo.cargo)) return new Recusa(400, 'A cozinha e a portaria não entram na escala de plantão. Elas veem a própria tela ao entrar, e a equipe da casa imprime o que precisarem.');
    if (novo.id === alvo.userId) {
      return new Recusa(400, 'A pessoa que entra é a mesma que sai. Para só mudar o horário, '
        + 'retire e escale de novo.');
    }
    /* O MOTIVO É OBRIGATÓRIO SEMPRE desde a fase 144 (decisão da Fundação de
       22/09), e a frase muda com o tempo do plantão porque o motivo é outro: no
       passado ela responde "quem estava na casa naquela noite"; no futuro,
       responde à pessoa que vai perguntar. Regra 14: as duas frases são as do
       servidor, palavra por palavra. */
    const motivoSub = String(b.motivo ?? '').trim();
    if (motivoSub.length < 10) {
      return new Recusa(400, alvo.data < HOJE
        ? 'Este plantão já passou. Escreva por que a escala dele muda. É ela que responde '
          + 'quem estava na casa naquela noite.'
        : 'Escreva por que esta troca acontece. Quem sai vai perguntar, e é esta frase que responde.');
    }
    if (ESCALA.some((x) => x.data === alvo.data && x.turno === alvo.turno
                           && x.userId === novo.id && !x.revogadaEm)) {
      return new Recusa(409, 'Esta pessoa já está escalada neste turno.');
    }
    const novoId = uid();
    ESCALA.push({
      id: novoId, userId: novo.id, quem: novo.nome, cargo: novo.cargo,
      data: alvo.data, turno: alvo.turno,
      inicio: alvo.inicio, fim: alvo.fim, nota: alvo.nota,
      revogadaEm: null, motivoRevogacao: null, revogadaPor: null,
      substituiu: alvo.quem,
    });
    alvo.revogadaEm = new Date().toISOString();
    /* Desde a 144 a frase é sempre a que a pessoa escreveu: o "Substituído(a) por…"
       dizia o que o parentesco já diz, e nunca por quê. */
    alvo.motivoRevogacao = motivoSub;
    alvo.revogadaPor = eu.fullName;
    return {
      id: novoId, saiu: alvo.quem, entrou: novo.nome,
      aviso: `${novo.nome} entrou no lugar de ${alvo.quem}, no mesmo dia e turno. A linha de `
        + `${alvo.quem} continua registrada, revogada e com o seu nome — é ela que responde, `
        + 'meses depois, quem estava escalado naquela noite.',
    };
  }
  if (seg[0] === 'escala' && seg[2] === 'revogar' && metodo === 'POST') {
    if (!['lider_diurno', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Quem monta a escala é a coordenação, a equipe técnica ou o Líder Diurno desta casa.');
    }
    const alvo = ESCALA.find((x) => x.id === seg[1]);
    if (!alvo) return new Recusa(404, 'Plantão não encontrado na escala.');
    if (alvo.revogadaEm) {
      return { ok: true, mudou: false, aviso: 'Este plantão já havia sido retirado da escala.' };
    }
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) {
      return new Recusa(400, alvo.data < HOJE
        ? 'Este plantão já passou. Escreva por que a escala dele muda. É ela que responde '
          + 'quem estava na casa naquela noite.'
        : 'Escreva por que esta pessoa sai do plantão. Ela vai perguntar, e é esta frase que '
          + 'responde. A escala já guarda quem retirou e quando.');
    }
    alvo.revogadaEm = new Date().toISOString();
    alvo.motivoRevogacao = motivo;
    alvo.revogadaPor = eu.fullName;
    return { ok: true, mudou: true,
      aviso: 'Plantão retirado da escala. A linha continua registrada, com o seu nome e o '
        + 'horário — é ela que responde, meses depois, quem estava escalado naquela noite.' };
  }

  /*
   * `GET /shifts/:id` — UM plantão.
   *
   * **A guarda do método e da existência não é zelo: é conserto.** Esta condição
   * era `seg.length === 2` e mais nada, e por isso ela capturava
   * `POST /shifts/general-ata`: "general-ata" é palavra literal caindo na posição
   * de `:id`. O `find(...)!` devolvia `undefined`, o `s.id` estourava, e a tela do
   * Líder Noturno Geral mostrava *"Cannot read properties of undefined"* em vez da
   * folha das oito casas — **a tela dele simplesmente não abria no protótipo.**
   *
   * Ninguém viu porque a cobrança do ensaio olhava o TÍTULO, que aparece também na
   * linha desta casa; a fase 138 passou a cobrar os códigos das oito casas e o
   * defeito apareceu. É a mesma família do achado da fase 128 — casamento de rota
   * que aceita palavra onde espera parâmetro.
   */
  if (seg[0] === 'shifts' && seg.length === 2 && metodo === 'GET'
      && PLANTOES.some((x) => x.id === seg[1])) {
    semearEpisodio();
    const s = PLANTOES.find((x) => x.id === seg[1])!;
    return {
      id: s.id, casaId: CASA.id, data: dataDoPlantao(s), turno: s.turno, status: s.status,
      abertoEm: s.abertoEm, fechadoEm: s.fechadoEm,
      // A ATA vem DENTRO do plantão, como no servidor.
      ata: (() => {
        const a = ataDo(s.id);
        /* O banco chama de rascunho a ATA aberta, e a tela só oferece "Escrever uma
           linha" nesse estado. Devolver "aberta" aqui escondia a caixa: no protótipo
           ninguém conseguia escrever na ATA do turno (fase 204). */
        return { id: a.id, status: a.status === 'aberta' ? 'rascunho' : a.status, versao: a.versao, conteudo: a.conteudo,
                 pendencias: a.pendencias,
                 assinaturasFaltantes: s.esperados.filter(
                   (e) => !s.passagens.some((p) => p.userId === e.userId)).length,
                 fechadaEm: a.fechadaEm };
      })(),
      passagens: s.passagens.map((p) => ({ ...p, propria: p.userId === eu.id })),
      assinaturasPendentes: s.esperados
        .filter((e) => !s.passagens.some((p) => p.userId === e.userId))
        .map((e) => ({ quem: e.quem, cargo: e.cargo })),
      /*
       * A ESCALA DESTE TURNO FOI LANÇADA? (1370)
       *
       * Aqui `esperados` É a escala — no servidor é `shift_assignment`, e quem
       * responde é `app_fonte_da_escala`. As duas bandeiras existem porque a
       * tela precisa distinguir "ninguém deve assinar" de "ninguém foi
       * escalado", e no servidor a lista vem vazia nos dois casos.
       */
      escalaLancada: s.esperados.length > 0,
      nenhumaPassagemAssinada: s.passagens.length === 0,
      minhaPassagemEsperada: s.esperados.some((e) => e.userId === eu.id)
        && !s.passagens.some((p) => p.userId === eu.id),
      recebimentos: s.recebimentos.map((r) => ({ ...r, propria: r.userId === eu.id })),
      /*
       * OS REMÉDIOS DO TURNO (0940), como o servidor devolve. A demonstração
       * precisa mostrar a dose SEM RESPOSTA, que é o caso que motivou o
       * bloco: se aqui viesse tudo confirmado, a passagem pareceria uma tela
       * a mais, e não a hora em que a casa percebe o esquecimento.
       */
      remedios: remediosDoTurno(s.turno),
      /* O retorno da experiência familiar, na passagem e na ATA (1070). */
      convivencias: convivenciasDoTurno(s.turno),
      /* As linhas da ATA, com autor — e a restrita filtrada pelo CARGO, como o
         servidor filtra pela política (regra 14). */
      linhas: linhasDaAta(ataDo(s.id).id, eu.role, eu.id),
      episodios: EPISODIOS.filter((e) => e.ataId === ataDo(s.id).id).map((e) => ({
        id: e.id, acolhidoId: e.acolhidoId,
        acolhido: KIDS.find((k) => k.id === e.acolhidoId)?.nome ?? '—',
        classificacao: e.classificacao, relato: e.relato, quando: e.quando,
        ocorrenciaId: null, registradoPor: e.registradoPor,
        ciencias: e.ciencias.length,
        cienciaPropria: e.ciencias.some((k) => k.userId === eu.id),
        quemDeuCiencia: e.ciencias.map((k) => ({
          id: k.id, quem: k.quem, comentario: k.comentario, quando: k.quando })),
      })),
    };
  }

  /*
   * AS ATAS DO ARQUIVO ABREM (fase 174). As capas do arquivo tinham um
   * identificador que nenhum plantão tinha, e "Abrir esta ATA" dava 404 no
   * protótipo. Agora cada capa abre uma ATA fechada, com as linhas da equipe,
   * e é o que a leitura em sequência mostra.
   */
  if (seg[0] === 'shifts' && seg.length === 2 && metodo === 'GET') {
    for (const d of ARQUIVO_ATAS) {
      for (const turno of ['diurno', 'noturno'] as const) {
        const c: any = (d as any)[turno];
        if (!c || c.plantaoId !== seg[1]) continue;
        const noite = turno === 'noturno';
        /* O livro gerado (fase 206): cada dia com a sua história. */
        const hist = HISTORIA_DO_ARQUIVO.get(c.plantaoId);
        if (hist) {
          return {
            id: c.plantaoId, casaId: CASA.id, data: d.data, turno, status: 'fechado',
            abertoEm: hist.abre, fechadoEm: c.fechadaEm,
            ata: { id: c.ataId, status: c.status, versao: c.aditamentos ? 2 : 1, pendencias: c.pendencias,
                   assinaturasFaltantes: c.assinaturasFaltantes, fechadaEm: c.fechadaEm,
                   conteudo: hist.conteudo },
            passagens: hist.passagens.map((p, i) => ({
              id: `${c.plantaoId}-p${i}`, quem: p.quem, cargo: p.cargo, userId: p.userId,
              contribuicoes: i === 0 ? hist.conteudo.acolhidos
                : hist.notas[i - 1]?.texto ?? 'Acompanhei o turno com a equipe; o que houve está na ATA.',
              pendencias: i === 0 ? c.pendencias : null,
              orientacoes: i === 0 ? hist.conteudo.orientacoes : null,
              medicacao: i === 0 ? hist.conteudo.medicamentos : null,
              assinadaEm: p.hora, horarioReal: p.hora, complementoTardio: false,
              offline: false, complementos: [], propria: false })),
            assinaturasPendentes: [], escalaLancada: true, nenhumaPassagemAssinada: false,
            minhaPassagemEsperada: false, recebimentos: [],
            remedios: { doses: [], total: 0, semResposta: 0, jaEscrito: false, exigeFrase: false },
            convivencias: [],
            linhas: { notas: hist.notas.map((n, i) => ({
                        id: `${c.plantaoId}-n${i}`, texto: n.texto, quem: n.quem, cargo: 'educador',
                        autorId: n.userId, corAutor: null,
                        quando: n.hora, restrita: false, cor: null })),
                      restritas: 0, podeEscreverRestrita: false },
            episodios: hist.episodios.map((e, i) => ({
              id: `${c.plantaoId}-e${i}`, acolhidoId: e.acolhidoId, acolhido: e.acolhido,
              classificacao: e.classificacao, relato: e.relato, quando: e.hora,
              ocorrenciaId: null, registradoPor: e.quem, ciencias: 1, cienciaPropria: false,
              quemDeuCiencia: [{ id: `${c.plantaoId}-c${i}`, quem: 'Tatiane Moraes',
                                 comentario: null, quando: c.fechadaEm }] })),
          };
        }
        return {
          id: c.plantaoId, casaId: CASA.id, data: d.data, turno, status: 'fechado',
          abertoEm: new Date(isoNaInstituicao(d.data, noite ? '20:01' : '08:00')).toISOString(),
          fechadoEm: c.fechadaEm,
          ata: { id: c.ataId, status: c.status, versao: 1, pendencias: c.pendencias,
                 assinaturasFaltantes: c.assinaturasFaltantes, fechadaEm: c.fechadaEm,
                 conteudo: noite
                   ? { acolhidos: 'Todos dormiram até as 22h; ronda à meia-noite e às 3h. A Alice '
                         + 'tossiu de madrugada; água e travesseiro alto, e dormiu de novo.' }
                   : { acolhidos: 'Café, escola e tema de casa no horário; pátio à tarde, sem '
                         + 'intercorrências de saúde no turno.' } },
          passagens: [{ id: `${c.plantaoId}-p`, quem: noite ? 'Nélio Fontes' : 'Tainá Souza',
                        cargo: noite ? 'lider_noturno_geral' : 'educador', userId: noite ? 'u8' : 'u7',
                        contribuicoes: 'Turno registrado na ATA.', pendencias: null, orientacoes: null,
                        medicacao: null, assinadaEm: c.fechadaEm ?? new Date(isoNaInstituicao(d.data, '19:00')).toISOString(),
                        horarioReal: null, complementoTardio: false, offline: false, complementos: [],
                        propria: false }],
          assinaturasPendentes: [], escalaLancada: true, nenhumaPassagemAssinada: false,
          minhaPassagemEsperada: false, recebimentos: [],
          remedios: { doses: [], total: 0, semResposta: 0, jaEscrito: false, exigeFrase: false },
          convivencias: [],
          linhas: { notas: [{ id: `${c.plantaoId}-n`, texto: noite
                      ? 'O Bruno pediu para ligar para a avó amanhã cedo; combinado com a técnica.'
                      : 'A Maria voltou da escola com bilhete da professora; está na mochila dela.',
                      quem: noite ? 'Nélio Fontes' : 'Tainá Souza',
                      cargo: noite ? 'lider_noturno_geral' : 'educador',
                      /* Sem o autor, a tela da ATA quebrava ao pintar a borda (fase 206). */
                      autorId: noite ? 'u8' : 'u7', corAutor: null,
                      quando: new Date(isoNaInstituicao(d.data, noite ? '23:10' : '15:30')).toISOString(),
                      restrita: false, cor: null }],
                    restritas: 0, podeEscreverRestrita: false },
          episodios: [],
        };
      }
    }
  }

  // ---------- Episódio: registrar, e dar ciência ----------
  // Antes dos ramos `:id` do bloco de ATA, pela mesma razão do servidor: um
  // roteador que casa `ata/:id` primeiro engole `ata/:id/episodes`.
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'episodes' && metodo === 'POST') {
    const ata = ATAS.find((x) => x.id === seg[2]);
    if (!ata) return new Recusa(404, 'ATA não encontrada.');
    // A mesma frase do servidor, palavra por palavra: a demonstração não pode
    // ensinar uma recusa que a casa não vai ver.
    if (ata.status !== 'aberta' && ata.status !== 'reaberta') {
      return new Recusa(400,
        'Esta ATA está fechada e não recebe registro novo. O episódio pertence ao plantão que '
        + 'está aberto. Registre nele, com o horário real do fato. Se o que precisa mudar é o '
        + 'texto desta ATA, o caminho é a reabertura, e ela deixa adendo.');
    }
    if (!CLASSIFICACOES_EPISODIO.some((c) => c.code === b.classificacao)) {
      return new Recusa(400, 'Classificação inválida para o episódio.');
    }
    if (String(b.relato ?? '').trim().length < 10) {
      return new Recusa(400,
        'Descreva o fato objetivamente: o que aconteceu, quando e o que foi feito.');
    }
    if (!KIDS.some((k) => k.id === b.acolhidoId)) {
      return new Recusa(400,
        'Este acolhido não está ativo nesta casa. O episódio pertence à casa onde ele está.');
    }
    EPISODIOS.push({
      id: uid(), ataId: ata.id, acolhidoId: String(b.acolhidoId),
      classificacao: String(b.classificacao), relato: String(b.relato).trim(),
      quando: b.happenedAt ? String(b.happenedAt) : new Date().toISOString(),
      registradoPor: eu.fullName, ciencias: [],
    });
    return { aviso: 'Registrado uma única vez: aparece no perfil do acolhido, na linha do tempo '
      + 'e nesta ATA. O relato original não pode ser alterado — o líder registra ciência e, se '
      + 'quiser, comentário próprio.' };
  }
  if (seg[0] === 'shifts' && seg[1] === 'episodes' && seg[3] === 'ack' && metodo === 'POST') {
    const ep = EPISODIOS.find((e) => e.id === seg[2]);
    if (!ep) return new Recusa(404, 'Episódio não encontrado.');
    if (ep.ciencias.some((k) => k.userId === eu.id)) {
      return new Recusa(400, 'Você já registrou ciência sobre este episódio.');
    }
    ep.ciencias.push({ id: uid(), quem: eu.fullName, userId: eu.id,
      comentario: b.comentario ? String(b.comentario) : null,
      quando: new Date().toISOString() });
    return { ok: true, aviso: 'Ciência registrada. O relato original permanece como foi escrito.' };
  }
  if (seg[0] === 'shifts' && seg[2] === 'handover' && seg.length === 3) {
    const s = PLANTOES.find((x) => x.id === seg[1])!;
    if (s.passagens.some((p) => p.userId === eu.id)) {
      return new Recusa(400, 'Você já assinou a passagem deste plantão. Para acrescentar algo, '
        + 'registre um complemento. Ele entra ao lado, sem reescrever o que você assinou.');
    }
    /* A MESMA RECUSA DO SERVIDOR (0940, regra 14): dose sem resposta no turno
       exige a frase. O servidor de mentira que aceitasse aqui ensinaria a
       equipe a assinar sem escrever, e a demonstração mentiria sobre a única
       cobrança nova desta tela. */
    const rem = remediosDoTurno(s.turno);
    if (rem.exigeFrase && String(b.medicacao ?? '').trim().length < 10) {
      const quais = rem.doses.filter((d) => d.semResposta)
        .map((d) => `${d.medicamento} (${d.acolhido})`).join(', ');
      return new Recusa(400,
        `${rem.semResposta === 1 ? 'Uma dose deste turno ficou' : `${rem.semResposta} doses deste turno ficaram`}`
        + ` sem resposta: ${quais}. Escreva o que aconteceu antes de assinar. Quem deu o `
        + 'remédio ainda está na casa agora, e amanhã ninguém vai saber dizer.');
    }
    const tardia = !!b.happenedAt;
    s.passagens = [...s.passagens, {
      id: uid(), quem: eu.fullName, cargo: eu.role, userId: eu.id,
      contribuicoes: b.contribuicoes || null, pendencias: b.pendencias || null,
      orientacoes: b.orientacoes || null, medicacao: b.medicacao || null,
      assinadaEm: new Date().toISOString(),
      horarioReal: b.happenedAt ?? new Date().toISOString(),
      complementoTardio: tardia, offline: false, complementos: [],
    }];
    return { id: 'h', tardia, aviso: tardia
      ? 'Registrada como complemento tardio, com o horário real informado.'
      : 'Passagem assinada. Somente você pode assiná-la, e ela não pode ser reescrita.' };
  }
  if (seg[0] === 'shifts' && seg[3] === 'note') {
    const s = PLANTOES.find((x) => x.id === seg[1])!;
    const minha = s.passagens.find((p) => p.userId === eu.id);
    if (!minha) {
      return new Recusa(400, 'Você ainda não assinou a passagem deste plantão. Assine primeiro.');
    }
    minha.complementos = [...minha.complementos, {
      id: uid(), quem: eu.fullName, texto: b.texto,
      quando: new Date().toISOString(), escritoEm: new Date().toISOString(), offline: false,
    }];
    return { id: 'n', aviso: 'Complemento registrado ao lado da sua passagem. '
      + 'O que já estava escrito continua como estava.' };
  }
  if (seg[0] === 'shifts' && seg[2] === 'receipt') {
    const s = PLANTOES.find((x) => x.id === seg[1])!;
    if (s.recebimentos.some((r) => r.userId === eu.id)) {
      return new Recusa(400, 'Você já confirmou o recebimento deste plantão.');
    }
    s.recebimentos = [...s.recebimentos, {
      id: uid(), quem: eu.fullName, userId: eu.id, recebidoEm: new Date().toISOString(),
      leuOrientacoes: !!b.leuOrientacoes, assumiuPendencias: !!b.assumiuPendencias,
      nota: b.nota ?? null,
    }];
    return { ok: true, aviso: 'Recebimento registrado em seu nome. Confirmar o recebimento não '
      + 'significa concordância com narrativas de colegas — se você tem outra versão do fato, '
      + 'registre o seu relato.' };
  }

  // ---- acolhidos
  /*
   * O ACERVO e as duas pontas do ciclo. Fica ANTES de `/people/:id`: palavra
   * fixa antes do curinga, como no servidor — `['people','archive']` tem dois
   * segmentos, exatamente como `['people', id]`.
   */
  if (rota === '/people/archive' && metodo === 'GET') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'O acervo histórico é da equipe técnica e da coordenação.');
    }
    return {
      aviso: 'O perfil de quem saiu não é apagado — ele fica no acervo, com o histórico '
        + 'inteiro. Um retorno abre episódio NOVO no mesmo perfil, e nada do episódio '
        + 'anterior é reativado sozinho.',
      pessoas: ACERVO.map((a) => ({
        id: a.kid.id, nome: a.kid.nome, idade: a.kid.idade,
        saiuEm: a.saiuEm, motivoDaSaida: a.motivo, episodios: a.episodios,
      })),
    };
  }

  if (seg[0] === 'people' && seg[2] === 'discharge' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Somente equipe técnica e coordenação registram saída.');
    }
    const k = kid(seg[1]);
    if (!k) return new Recusa(404, 'Acolhido não encontrado entre os ativos.');
    const motivo = String(b.motivo ?? '').trim();
    if (!motivo) return new Recusa(400, 'Informe o motivo da saída.');
    ACERVO.unshift({ kid: k, saiuEm: new Date().toISOString(), motivo, episodios: 1 });
    return { ok: true, acervo: true,
      aviso: `${k.nome} saiu da casa. O perfil foi para o acervo com o histórico inteiro.` };
  }

  if (seg[0] === 'people' && seg[2] === 'readmit' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Somente equipe técnica e coordenação registram retorno.');
    }
    const i = ACERVO.findIndex((a) => a.kid.id === seg[1]);
    if (i < 0) return new Recusa(404, 'Perfil não encontrado no acervo.');
    const [saiu] = ACERVO.splice(i, 1);
    // Quem nasceu no acervo (a semeadura) precisa passar a existir na casa.
    if (!KIDS.some((k) => k.id === saiu.kid.id) && !NOVOS.some((k) => k.id === saiu.kid.id)) {
      NOVOS.push(saiu.kid);
    }
    return { personId: saiu.kid.id, episodio: saiu.episodios + 1,
      aviso: 'Revise medicamentos, alergias e restrições com a Enfermagem antes de reativá-los.' };
  }

  /*
   * As seis rotas da cozinha ESCRITAS POR EXTENSO, e não por prefixo.
   *
   * `startsWith('/people/kitchen-requests/folha/')` atende as três, e some do
   * `contrato-rotas.spec`, que confere se o servidor de mentira responde às
   * mesmas rotas que a tela chama. Ele lê literais — e tem razão: um prefixo
   * que atende tudo é o mesmo que não declarar nada.
   */
  if (seg[0] === 'medications' && seg[1] === 'family-stays' && seg[3] === 'to-take') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      throw new ErroApi(403, 'Sem acesso aos medicamentos da saída.');
    }
    /*
     * O QUE VAI JUNTO, DAS RECEITAS DELA (fase 228). A lista era uma Risperidona
     * fixa para toda criança que saísse. Agora são as receitas em uso com
     * horário, como no servidor (`app_medicamentos_para_levar`, 1659): cada
     * horário conta os dias da saída em que a receita vale.
     */
    const saidaDoRemedio = CONVIVENCIAS.find((f) => f.id === seg[2]);
    if (!saidaDoRemedio) throw new ErroApi(404, 'Saída não encontrada.');
    const diaLocal = (iso: string) => new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
      .format(new Date(iso));
    /* Só os dias da saída em que a receita vale, do começo ao fim dela (1659). */
    const diasNaReceita = (inicio: string, fim: string | null) => {
      const de = [diaLocal(saidaDoRemedio.saiuEm), inicio.slice(0, 10)].sort()[1];
      const ate = [diaLocal(saidaDoRemedio.retornoPrevisto), (fim ?? '9999-12-31').slice(0, 10)].sort()[0];
      return Math.max(0, Math.round((Date.parse(ate) - Date.parse(de)) / 86400_000) + 1);
    };
    const itens = ESQUEMAS
      .filter((e) => e.acolhido.id === saidaDoRemedio.personId && e.status === 'ativa' && e.horarios.length
        && diasNaReceita(e.inicio, e.fim) > 0)
      .sort((a, z) => a.medicamento.localeCompare(z.medicamento, 'pt-BR'))
      .map((e) => ({
        prescriptionId: e.id, medicamento: e.medicamento, dose: e.dose, via: e.via,
        orientacoes: null as string | null,
        horarios: [...e.horarios].sort().join(', '), doses: e.horarios.length * diasNaReceita(e.inicio, e.fim),
        emEstoque: ESTOQUE.find((st) => st.medicamento === e.medicamento
          && (st.personId === e.acolhido.id || st.personId === null))?.quantidade ?? null,
        soEnfermagem: e.soEnfermagem,
      }));
    /*
     * A FOLHA DA SAÍDA (fase 228), a mesma do servidor: a criança e quem a
     * recebe vêm da saída escolhida. Até aqui a folha dizia sempre "Ana Paula"
     * com "Rosângela", fosse qual fosse a saída, e com outro título e outra
     * ressalva que os do sistema de verdade.
     */
    const folhaDaSaida = () => {
      const saida = saidaDoRemedio;
      const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
      const soEnfermagem = itens.filter((i) => i.soEnfermagem);
      return {
        titulo: 'Medicação para o período em convivência familiar',
        subtitulo: `${CASA.code} · ${CASA.name}`,
        identificacao: [
          { rotulo: 'Acolhido', valor: saida.quem },
          { rotulo: 'Responsável no período', valor: saida.comQuem },
          { rotulo: 'Período', valor: `${dia(saida.saiuEm)} a ${dia(saida.retornoPrevisto)}` },
        ],
        secoes: [{
          titulo: 'Medicamentos entregues',
          tabela: {
            cabecalho: ['Medicamento', 'Dose', 'Horários', 'Quantidade', 'Orientação'],
            linhas: itens.map((i) => [i.medicamento, i.dose ?? '—', i.horarios ?? '—', String(i.doses), i.orientacoes ?? '—']),
          },
          procedencia: 'Prescrições em uso, com os horários definidos pela Enfermagem.',
        }],
        geradoPor: eu.fullName, cargo: cargoNoDocumento(eu.role), assinatura: true,
        ressalva: itens.length === 0
          ? 'Não há medicação em uso prescrita para o acolhido no período.'
          : 'A quantidade inclui as doses do dia do retorno. '
            + (soEnfermagem.length
              ? 'Há medicamento de administração exclusiva da Enfermagem; a Enfermagem deve '
                + 'orientar o responsável antes da saída. '
              : '')
            + 'Em caso de dúvida sobre qualquer dose, o responsável deve entrar em contato com a '
            + 'unidade antes de administrá-la.',
      };
    };
    if (seg[4] === 'folha') return folhaDaSaida();
    if (seg[4] === 'export') {
      const f = folhaDaSaida();
      return {
        nomeArquivo: nomeDaFolha(f.titulo),
        conteudoBase64: gerarDocx(f as any, timbreEmBytes()),
        aviso: 'Folha exportada em Word. A saída fica registrada com o seu nome, a '
          + 'finalidade e o horário.',
      };
    }
    if (seg[4] === 'register') {
      if (SAIDAS_DE_REMEDIO.has(seg[2])) {
        throw new ErroApi(409, 'A saída dos medicamentos desta ida já foi registrada. '
          + 'A folha pode ser gerada de novo sem dar baixa outra vez.');
      }
      SAIDAS_DE_REMEDIO.set(seg[2], eu.fullName);
      return { registrada: true };
    }
    return {
      itens,
      jaRegistrada: SAIDAS_DE_REMEDIO.has(seg[2])
        ? { itens, registradoPor: SAIDAS_DE_REMEDIO.get(seg[2]),
            em: new Date().toISOString() }
        : null,
    };
  }
  /* Abrir a nota fiscal (fase 108). Antes da rota de lista, que é mais larga. */
  if (seg[0] === 'medications' && seg[1] === 'purchases' && seg[3] === 'file'
      && metodo === 'GET') {
    if (!['enfermagem', 'equipe_tecnica', 'lider_diurno', 'coordenador',
          'gestor_geral'].includes(eu.role)) {
      return new Recusa(404, 'Esta nota fiscal não foi encontrada, ou está fora do seu alcance.');
    }
    const c: any = COMPRAS_MED.find((x: any) => x.id === seg[2]);
    if (!c) return new Recusa(404, 'Esta nota fiscal não foi encontrada.');
    const papel = papeisQueValem(c).sort((x, y) => Number(['nota', 'danfe'].includes(y.tipo)) - Number(['nota', 'danfe'].includes(x.tipo)))[0];
    return papel
      ? { arquivo: { nome: papel.nome, tipo: papel.mime, conteudo: papel.conteudo }, referencia: null, nome: papel.nome }
      : { arquivo: null, referencia: c.referencia ?? null, nome: c.nomeDoAnexo ?? 'Nota fiscal' };
  }

  /* OS PAPÉIS E A NOTA QUE SE CORRIGE E SE RETIRA (fase 342), como o servidor. */
  if (seg[0] === 'medications' && seg[1] === 'purchases' && seg.length >= 3
      && (seg[2] === 'papeis' || ['corrigir', 'retirar', 'papeis'].includes(seg[3] ?? ''))) {
    if (!LANCAM_NOTA.includes(eu.role)) {
      return new Recusa(404, 'Esta nota não foi encontrada, ou está fora do seu alcance.');
    }
    const agora = instanteAgora();
    /* O período fechado e o tipo do cargo valem para todo caminho (fase 343). */
    const daNota = seg[2] === 'papeis'
      ? COMPRAS_MED.find((x) => (x.papeis ?? []).some((pp) => pp.id === seg[3]))
      : COMPRAS_MED.find((x) => x.id === seg[2]);
    if (daNota && !(seg[4] === 'file' && metodo === 'GET')) {
      if (diaFechadoMock(daNota.em)) return new Recusa(409, RECUSA_PERIODO_FECHADO);
      if (!mexeNoTipo(eu.role, tipoDaNota(daNota))) return new Recusa(403, RECUSA_TIPO_DO_CARGO);
    }
    if (seg[2] === 'papeis') {
      const c = COMPRAS_MED.find((x) => (x.papeis ?? []).some((pp) => pp.id === seg[3]));
      const papel = c?.papeis?.find((pp) => pp.id === seg[3]);
      if (!c || !papel) return new Recusa(404, 'Esta nota fiscal não foi encontrada, ou está fora do seu alcance.');
      if (seg[4] === 'file' && metodo === 'GET') {
        return { arquivo: { nome: papel.nome, tipo: papel.mime, conteudo: papel.conteudo }, referencia: null, nome: papel.nome };
      }
      if (seg[4] === 'tirar' && metodo === 'POST') {
        if (papel.tirado) return new Recusa(400, 'Nada mudou na nota: os valores escritos são os que já estavam.');
        if (String(b.motivo ?? '').trim().length < 5) return new Recusa(400, 'Escreva o motivo, com pelo menos 5 letras: ele fica guardado junto do que mudou.');
        papel.tirado = { em: agora, por: eu.fullName, motivo: String(b.motivo).trim() };
        (c.mudancas ??= []).push({ tipo: 'papel_tirado', em: agora, por: eu.fullName, motivo: String(b.motivo).trim(),
          antes: { papel: papel.nome, tipo: papel.tipo }, depois: {} });
        recontarPapeis(c);
        return { ok: true };
      }
    }
    const c = COMPRAS_MED.find((x) => x.id === seg[2]);
    if (!c || metodo !== 'POST') return new Recusa(404, 'Esta nota não foi encontrada, ou está fora do seu alcance.');
    if (seg[3] === 'papeis') {
      if (!TIPOS_DE_PAPEL_MOCK.includes(String(b.tipo))) return new Recusa(400, 'Papel 1: diga se é a nota, o DANFE, o DACTE ou o comprovante.');
      if (String(b.conteudo ?? '').length < 8) return new Recusa(400, 'Papel 1: a foto ou o arquivo não chegou. Tire a foto de novo.');
      const id = uid();
      (c.papeis ??= []).push({ id, tipo: String(b.tipo), nome: String(b.nomeArquivo || NOME_DO_PAPEL_MOCK[String(b.tipo)]),
        mime: mimeDoConteudo(String(b.conteudo)), em: agora, por: eu.fullName, conteudo: String(b.conteudo) });
      recontarPapeis(c);
      return { id };
    }
    if (seg[3] === 'retirar') {
      if (typeof b.retirar !== 'boolean') return new Recusa(400, 'Diga se a nota sai da conta ou volta para ela.');
      if (String(b.motivo ?? '').trim().length < 5) return new Recusa(400, 'Escreva o motivo, com pelo menos 5 letras: ele fica guardado junto do que mudou.');
      if (b.retirar === !!c.retirada) return new Recusa(400, 'Nada mudou na nota: os valores escritos são os que já estavam.');
      if (!b.retirar && TIPOS_DE_GASTO.find((t) => t.id === tipoDaNota(c))?.arquivado) {
        return new Recusa(400, 'O tipo desta nota saiu da lista. Ela fica retirada; se o gasto vale, lance de novo no tipo certo.');
      }
      if (!b.retirar) {
        const outra = notaJaLancada(c.cnpj ?? null, c.nota, c.chave ?? null, c.id);
        if (outra) return new Recusa(409, `Nota repetida: esta nota já foi lançada por ${outra.compradoPor}. Uma nota com o mesmo CNPJ e o mesmo número, ou com a mesma chave, já está lançada nesta casa.`);
      }
      (c.mudancas ??= []).push({ tipo: b.retirar ? 'retirada' : 'devolvida', em: agora, por: eu.fullName,
        motivo: String(b.motivo).trim(), antes: { retirada: !!c.retirada }, depois: { retirada: b.retirar } });
      c.retirada = b.retirar ? { em: agora, por: eu.fullName, motivo: String(b.motivo).trim() } : null;
      return { ok: true };
    }
    /* corrigir */
    if (c.retirada) return new Recusa(400, 'Esta nota está retirada. Devolva a nota antes de corrigir.');
    const entrada = b.campos && typeof b.campos === 'object' ? b.campos as Record<string, any> : {};
    if (!Object.keys(entrada).length) return new Recusa(400, 'Diga o que muda na nota.');
    const novos: Record<string, unknown> = {};
    if ('em' in entrada) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(entrada.em ?? ''))) return new Recusa(400, 'Diga a data da nota, como está no papel.');
      if (String(entrada.em) > HOJE) return new Recusa(400, 'A data da nota está no futuro. Confira o dia que está no papel.');
      novos.em = String(entrada.em);
    }
    if ('cnpj' in entrada || 'nota' in entrada || 'chave' in entrada) {
      const lido = conferirCnpjENotaMock(entrada);
      if (lido instanceof Recusa) return lido;
      if ('cnpj' in entrada || ('chave' in entrada && lido.cnpj)) novos.cnpj = lido.cnpj;
      if ('nota' in entrada || ('chave' in entrada && lido.nota)) novos.nota = lido.nota;
      if ('chave' in entrada) novos.chave = lido.chave;
    }
    for (const k of ['fornecedor', 'observacao']) if (k in entrada) novos[k] = entrada[k] == null ? null : String(entrada[k]).trim();
    if ('totalCentavos' in entrada) novos.totalCentavos = entrada.totalCentavos;
    if ('tipoId' in entrada) {
      const t = TIPOS_DE_GASTO.find((x) => x.id === entrada.tipoId && !x.arquivado);
      if (!t) return new Recusa(400, 'Escolha o tipo do gasto na lista desta casa.');
      if (!mexeNoTipo(eu.role, t.id)) return new Recusa(403, RECUSA_TIPO_DO_CARGO);
      novos.tipo = t.id;
    }
    if ('em' in novos && diaFechadoMock(String(novos.em))) return new Recusa(409, RECUSA_PERIODO_FECHADO);
    if ('itensDaNota' in entrada) novos.itens = (entrada.itensDaNota as any[] ?? []).map((i) => ({
      medicamento: String(i.medicamento), quantidade: Number(i.quantidade), unidade: i.unidade ?? 'unidade',
      valorUnitarioCentavos: i.valorUnitarioCentavos ?? null, lote: i.lote ?? null, validade: i.validade ?? null }));
    const atual: Record<string, unknown> = { em: c.em, fornecedor: c.fornecedor, cnpj: c.cnpj ? normalizarCnpj(c.cnpj) : null,
      nota: c.nota, chave: c.chave ?? null, totalCentavos: c.totalCentavos, observacao: c.observacao,
      itens: c.itensDaNota ?? [], tipo: tipoDaNota(c) };
    const antes: Record<string, unknown> = {}, depois: Record<string, unknown> = {};
    let troca = false;
    for (const [k, v] of Object.entries(novos)) {
      const vazio = v == null || v === '' || (Array.isArray(v) && v.length === 0);
      if (vazio) return new Recusa(400, 'O que já está lançado só se troca por outro valor. Para tirar a nota da conta, use Retirar a nota.');
      const velho = atual[k];
      if (JSON.stringify(velho) === JSON.stringify(v)) continue;
      const tinha = !(velho == null || velho === '' || (Array.isArray(velho) && velho.length === 0));
      if (tinha) troca = true;
      antes[k] = velho; depois[k] = v;
    }
    if (!Object.keys(depois).length) return new Recusa(400, 'Nada mudou na nota: os valores escritos são os que já estavam.');
    if (troca && String(b.motivo ?? '').trim().length < 5) return new Recusa(400, 'Escreva o motivo, com pelo menos 5 letras: ele fica guardado junto do que mudou.');
    if ('cnpj' in depois || 'nota' in depois || 'chave' in depois) {
      const cnpjN = (depois.cnpj ?? atual.cnpj) as string | null;
      const notaN = (depois.nota ?? atual.nota) as string | null;
      const chaveN = (depois.chave ?? atual.chave) as string | null;
      const outra = notaJaLancada(cnpjN ? formatarCnpj(cnpjN) : null, notaN, chaveN, c.id);
      if (outra) return new Recusa(409, `Nota repetida: esta nota já foi lançada por ${outra.compradoPor}. Uma nota com o mesmo CNPJ e o mesmo número, ou com a mesma chave, já está lançada nesta casa.`);
      if (!b.mesmoNoutraCasa && notaNoutraCasa(cnpjN ? formatarCnpj(cnpjN) : null, notaN, chaveN, c)) return new Recusa(409, RECUSA_NOUTRA_CASA);
    }
    if ('em' in depois) c.em = String(depois.em);
    if ('fornecedor' in depois) c.fornecedor = String(depois.fornecedor);
    if ('cnpj' in depois) c.cnpj = formatarCnpj(String(depois.cnpj));
    if ('nota' in depois) c.nota = String(depois.nota);
    if ('chave' in depois) c.chave = String(depois.chave);
    if ('totalCentavos' in depois) c.totalCentavos = Number(depois.totalCentavos);
    if ('observacao' in depois) c.observacao = String(depois.observacao);
    if ('tipo' in depois) c.tipoId = String(depois.tipo);
    if ('itens' in depois) {
      c.itensDaNota = depois.itens as any;
      c.itens = (depois.itens as any[]).map((i) => `${i.quantidade} × ${i.medicamento}`).join('; ');
    }
    (c.mudancas ??= []).push({ tipo: troca ? 'corrigida' : 'completada', em: agora, por: eu.fullName,
      motivo: String(b.motivo ?? '').trim() || null, antes, depois });
    const comValor = (c.itensDaNota ?? []).filter((i) => i.valorUnitarioCentavos != null);
    return { ok: true, mudou: Object.keys(depois).length,
      totalDosItensCentavos: 'itens' in depois && comValor.length
        ? comValor.reduce((n, i) => n + valorDoItem(i.quantidade, i.valorUnitarioCentavos!), 0) : null };
  }

  /* O FINANCEIRO DA CASA (fase 343), como o servidor. */
  if (rota.startsWith('/medications/financeiro/')) {
    if (!LANCAM_NOTA.includes(eu.role)) return new Recusa(404, 'Unidade não encontrada, ou fora do seu alcance.');
    const parte = seg[2];
    const resumoDe = (de: string, ate: string) => {
      const doPeriodo = COMPRAS_MED.filter((c) => c.em >= de && c.em <= ate);
      const valem = doPeriodo.filter((c) => !c.retirada);
      const soma = (c: NotaMock) => {
        const comValor = (c.itensDaNota ?? []).filter((i) => i.valorUnitarioCentavos != null);
        return comValor.length ? comValor.reduce((n, i) => n + valorDoItem(i.quantidade, i.valorUnitarioCentavos!), 0) : null;
      };
      return {
        de, ate, gastoCentavos: valem.reduce((n, c) => n + (c.totalCentavos ?? 0), 0), notas: valem.length,
        porTipo: TIPOS_DE_GASTO.filter((t) => !t.arquivado || valem.some((c) => tipoDaNota(c) === t.id)).map((t) => {
          const dele = valem.filter((c) => tipoDaNota(c) === t.id);
          return { tipoId: t.id, tipo: t.nome, daFundacao: t.daFundacao, notas: dele.length,
            totalCentavos: dele.reduce((n, c) => n + (c.totalCentavos ?? 0), 0),
            semValor: dele.filter((c) => c.totalCentavos == null).length };
        }),
        aConferir: {
          semValor: valem.filter((c) => c.totalCentavos == null).length,
          semNota: valem.filter((c) => !c.temAnexo).length,
          semComprovante: valem.filter((c) => !c.temComprovante).length,
          somaDiferente: valem.filter((c) => { const x = soma(c); return x != null && c.totalCentavos != null && x !== c.totalCentavos; }).length,
          retiradas: doPeriodo.length - valem.length,
        },
      };
    };
    const periodo = (d: string) => {
      const p = periodoDaCasaMock(d);
      const fechamento = FECHAMENTOS.find((f) => !f.reaberto && f.de <= p.ate && f.ate >= p.de) ?? null;
      return { ...p, diaDoFechamento: DIA_DO_FECHAMENTO, fechamento,
        fechamentos: FECHAMENTOS.slice().sort((x, y) => y.ate.localeCompare(x.ate)) };
    };
    if (parte === 'tipos' && metodo === 'GET') {
      return TIPOS_DE_GASTO.filter((t) => !t.arquivado).map(({ arquivado: _a, ...t }) => ({ ...t, criadoPor: null }));
    }
    if (parte === 'tipos' && metodo === 'POST' && !seg[3]) {
      if (!['equipe_tecnica', 'coordenador'].includes(eu.role)) return new Recusa(403, 'Os tipos da casa são criados pela técnica e pela coordenação.');
      const nome = String(b.nome ?? '').trim().replace(/\s+/g, ' ');
      if (nome.length < 3 || nome.length > 60) return new Recusa(400, 'Escreva o nome do tipo, de 3 a 60 letras.');
      if (TIPOS_DE_GASTO.some((t) => t.daFundacao && t.arquivado && nomeSemAcento(t.nome) === nomeSemAcento(nome))) {
        return new Recusa(400, 'Este tipo saiu da lista da Fundação e não volta como tipo da casa. A comida das casas é comprada pelo Pão e fica com as cozinhas.');
      }
      if (TIPOS_DE_GASTO.some((t) => !t.arquivado && t.nome.toLowerCase() === nome.toLowerCase())) {
        return new Recusa(409, 'Esta casa já tem um tipo com este nome.');
      }
      const id = uid();
      TIPOS_DE_GASTO.push({ id, codigo: null, nome, daFundacao: false });
      return { id };
    }
    if (parte === 'tipos' && seg[4] === 'arquivar' && metodo === 'POST') {
      const t = TIPOS_DE_GASTO.find((x) => x.id === seg[3] && !x.arquivado && !x.daFundacao);
      if (!t || !['equipe_tecnica', 'coordenador'].includes(eu.role)) {
        return new Recusa(404, 'Este tipo não foi encontrado. Os oito tipos da Fundação não se arquivam.');
      }
      t.arquivado = true;
      return { ok: true };
    }
    /* A prestação do mês (fase 344): a mesma folha do servidor (`folhaDaPrestacao`) e os mesmos
       escritores do PDF e do Excel, para o arquivo do protótipo ser o do sistema. */
    if (parte === 'prestacao' && metodo === 'POST') {
      const formato = ['docx', 'pdf', 'xlsx'].includes(String(b.formato)) ? String(b.formato) as 'docx' | 'pdf' | 'xlsx' : null;
      if (!formato) return new Recusa(400, 'Escolha o formato: Word, PDF ou Excel.');
      if (String(b.finalidade ?? '').trim().length < 10) {
        return new Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
      }
      const p = periodo(String(b.dia || HOJE));
      const resumo = resumoDe(p.de, p.ate);
      const nomeDoTipo = (c: NotaMock) => TIPOS_DE_GASTO.find((t) => t.id === tipoDaNota(c))?.nome ?? null;
      const bytesDe = (x: string) => Uint8Array.from(atob(x.replace(/^data:[^,]*,/, '')), (ch) => ch.charCodeAt(0));
      const notas: NotaNaPrestacao[] = COMPRAS_MED.filter((c) => c.em >= p.de && c.em <= p.ate).map((c) => {
        const comValor = (c.itensDaNota ?? []).filter((i) => i.valorUnitarioCentavos != null);
        const soma = comValor.length ? comValor.reduce((n, i) => n + valorDoItem(i.quantidade, i.valorUnitarioCentavos!), 0) : null;
        return {
          em: c.em, tipo: nomeDoTipo(c), fornecedor: c.fornecedor, cnpj: c.cnpj ?? null, nota: c.nota, chave: c.chave ?? null,
          totalCentavos: c.totalCentavos, itens: c.itens, compradoPor: c.compradoPor,
          itensDaNota: (c.itensDaNota ?? []).map((i) => ({ medicamento: i.medicamento, quantidade: i.quantidade,
            unidade: i.unidade, valorUnitarioCentavos: i.valorUnitarioCentavos })),
          somaDosItensCentavos: soma, somaDiferenteDoTotal: soma != null && c.totalCentavos != null && soma !== c.totalCentavos,
          temAnexo: !!c.temAnexo, temComprovante: !!c.temComprovante,
          retirada: c.retirada ? { em: c.retirada.em, por: c.retirada.por, motivo: c.retirada.motivo } : null,
          mudancas: (c.mudancas ?? []).map((m) => ({ tipo: m.tipo, em: m.em.slice(0, 10), por: m.por, motivo: m.motivo,
            campos: Object.keys(m.depois ?? {}) })),
          papeis: c.retirada ? [] : papeisQueValem(c).map((pp) => ({ tipo: pp.tipo, nome: pp.nome,
            foto: formato !== 'xlsx' && /^image\/(png|jpeg)$/.test(pp.mime) ? { tipo: pp.mime, dados: bytesDe(pp.conteudo) } : null,
            ...(formato !== 'xlsx' && !/^image\//.test(pp.mime) ? { semFoto: 'O arquivo está no registro, em PDF.' } : {}) })),
        };
      });
      const fechado = FECHAMENTOS.find((f) => !f.reaberto && f.de <= p.ate && f.ate >= p.de) ?? null;
      const crua = folhaDaPrestacao({
        casa: `${CASA.code} · ${CASA.name}`, de: p.de, ate: p.ate,
        fechamento: fechado ? { em: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(fechado.em)), por: fechado.por } : null,
        porTipo: resumo.porTipo, notas, geradoPor: eu.fullName, cargo: cargoNoDocumento(eu.role),
      });
      const folha = (cfg.casa.id === CASA_MODELO ? crua : comOsNomesDaCasa(crua)) as typeof crua;
      if (formato === 'docx') {
        return { nomeArquivo: nomeDaFolha(folha.titulo), conteudoBase64: gerarDocx(folha as any, timbreEmBytes()),
          tipo: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, a finalidade e o horário.' };
      }
      const quando = `${new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}`;
      const emBase64 = (u: Uint8Array) => { let bin = ''; for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(bin); };
      const base = nomeDaFolha(folha.titulo).replace(/\.docx$/, '');
      if (formato === 'xlsx') {
        return { nomeArquivo: `${base}.xlsx`, conteudoBase64: emBase64(xlsxDaFolha(folha, timbreEmBytes(), quando)),
          tipo: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          aviso: 'Planilha gerada para o Excel, com timbre. Exportação registrada com o seu nome, a finalidade e o horário.' };
      }
      /* O PNG vira JPEG pelo próprio navegador, como o servidor faz pelo canvas dele. */
      const paraJpeg = async (tipo: string, dados: Uint8Array) => {
        try {
          const img = await createImageBitmap(new Blob([dados as BlobPart], { type: tipo }));
          const tela = document.createElement('canvas');
          tela.width = img.width; tela.height = img.height;
          const g = tela.getContext('2d')!;
          g.fillStyle = '#ffffff'; g.fillRect(0, 0, img.width, img.height); g.drawImage(img, 0, 0);
          return { jpeg: bytesDe(tela.toDataURL('image/jpeg', 0.85)), largura: img.width, altura: img.height };
        } catch { return null; }
      };
      return pdfDaFolha(folha, timbreEmBytes(), quando, { paraJpeg }).then((pdf) => ({
        nomeArquivo: `${base}.pdf`, conteudoBase64: emBase64(pdf), tipo: 'application/pdf',
        aviso: 'Documento gerado em PDF, com timbre. Exportação registrada com o seu nome, a finalidade e o horário.' }));
    }
    if (parte === 'periodo' && metodo === 'GET') return periodo(q.get('dia') || HOJE);
    if (parte === 'resumo' && metodo === 'GET') return resumoDe(q.get('de') || HOJE, q.get('ate') || HOJE);
    if (parte === 'dia-do-fechamento' && metodo === 'POST') {
      if (eu.role !== 'coordenador') return new Recusa(403, 'O dia do fechamento é escolhido pela coordenação da casa.');
      const d = Number(b.diaDoMes);
      if (!Number.isInteger(d) || d < 0 || d > 28) return new Recusa(400, 'Escolha o dia do fechamento: de 1 a 28, ou o último dia do mês.');
      DIA_DO_FECHAMENTO = d;
      return { ok: true };
    }
    if (parte === 'fechar' && metodo === 'POST') {
      if (eu.role !== 'coordenador') return new Recusa(403, 'O mês é fechado pela coordenação da casa.');
      const p = periodoDaCasaMock(String(b.dia || HOJE));
      if (p.ate > HOJE) return new Recusa(400, `O período vai até ${p.ate.split('-').reverse().join('/')}. Ele fecha a partir desse dia.`);
      if (FECHAMENTOS.some((f) => !f.reaberto && f.de <= p.ate && f.ate >= p.de)) return new Recusa(409, 'Este período já está fechado.');
      const id = uid();
      const resumo = resumoDe(p.de, p.ate);
      FECHAMENTOS.push({ id, ...p, em: instanteAgora(), por: eu.fullName, resumo, reaberto: null });
      return { id, ...p, resumo };
    }
    if (parte === 'fechamentos' && seg[4] === 'reabrir' && metodo === 'POST') {
      const f = FECHAMENTOS.find((x) => x.id === seg[3] && !x.reaberto);
      if (!f || eu.role !== 'coordenador') return new Recusa(404, 'Este fechamento não foi encontrado, ou já foi reaberto.');
      if (String(b.motivo ?? '').trim().length < 5) return new Recusa(400, 'Escreva o motivo de reabrir, com pelo menos 5 letras.');
      f.reaberto = { em: instanteAgora(), por: eu.fullName, motivo: String(b.motivo).trim() };
      return { ok: true };
    }
  }
  if (rota.startsWith('/medications/purchases') && metodo === 'GET') {
    if (!['enfermagem', 'equipe_tecnica', 'lider_diurno', 'coordenador',
          'gestor_geral'].includes(eu.role)) {
      throw new ErroApi(403, 'Sem acesso às compras de medicamento.');
    }
    /* O período pedido, como o servidor (fase 341): a lista devolvia todas as notas, e o
       gasto do mês no protótipo não era o do mês. */
    const ateC = q.get('ate') || HOJE;
    const deC = q.get('de') || `${ateC.slice(0, 7)}-01`;
    const tipoPedido = q.get('tipo');
    const idDoTipo = tipoPedido ? (TIPOS_DE_GASTO.find((t) => t.id === tipoPedido || t.codigo === tipoPedido)?.id ?? '-') : null;
    const linhas = COMPRAS_MED.filter((c) => c.em >= deC && c.em <= ateC && (!idDoTipo || tipoDaNota(c) === idDoTipo)).map((c) => {
      const comValor = (c.itensDaNota ?? []).filter((i) => i.valorUnitarioCentavos != null);
      const somaDosItensCentavos = comValor.length
        ? comValor.reduce((n, i) => n + valorDoItem(i.quantidade, i.valorUnitarioCentavos!), 0) : null;
      const { arquivo: _a, papeis: _p, ...resto } = c;
      return { ...resto, somaDosItensCentavos,
        chave: c.chave ? formatarChave(c.chave) : null,
        papeis: papeisQueValem(c).map(({ conteudo: _c, tirado: _t, ...pp }) => pp),
        temComprovante: papeisQueValem(c).some((pp) => pp.tipo === 'comprovante'),
        mudancas: c.mudancas ?? [], retirada: c.retirada ?? null,
        tipoId: tipoDaNota(c), tipo: TIPOS_DE_GASTO.find((t) => t.id === tipoDaNota(c))?.nome ?? null,
        somaDiferenteDoTotal: somaDosItensCentavos != null && c.totalCentavos != null && somaDosItensCentavos !== c.totalCentavos };
    });
    const valem = linhas.filter((c) => !c.retirada);
    return {
      linhas,
      gastoCentavos: valem.reduce((n, c) => n + (c.totalCentavos ?? 0), 0),
      semAnexo: valem.filter((c) => !c.temAnexo).length,
      semValor: valem.filter((c) => c.totalCentavos == null).length,
      somaDiferente: valem.filter((c) => c.somaDiferenteDoTotal).length,
      semComprovante: valem.filter((c) => !c.temComprovante).length,
      retiradas: linhas.length - valem.length,
    };
  }
  if (rota === '/medications/purchases' && metodo === 'POST') {
    if (!['enfermagem', 'equipe_tecnica', 'lider_diurno', 'coordenador',
          'gestor_geral'].includes(eu.role)) {
      throw new ErroApi(403, 'Registram compra a Enfermagem, a equipe técnica, o líder '
        + 'e a coordenação.');
    }
    const itensNf = Array.isArray(b.itensDaNota) ? (b.itensDaNota as any[]) : [];
    const tipoNovo = b.tipoId ? TIPOS_DE_GASTO.find((t) => t.id === b.tipoId && !t.arquivado) : TIPOS_DE_GASTO[0];
    if (!tipoNovo) throw new ErroApi(400, 'Escolha o tipo do gasto na lista desta casa.');
    if (!mexeNoTipo(eu.role, tipoNovo.id)) throw new ErroApi(403, RECUSA_TIPO_DO_CARGO);
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(b.em ?? '')) && diaFechadoMock(String(b.em))) throw new ErroApi(409, RECUSA_PERIODO_FECHADO);
    if (String(b.itens ?? '').trim().length < 3 && itensNf.length === 0) {
      throw new ErroApi(400, 'Escreva o que foi comprado. Uma nota sem itens não presta '
        + 'contas de nada.');
    }
    const lido = conferirCnpjENotaMock(b);
    if (lido instanceof Recusa) throw new ErroApi(lido.status, lido.message);
    const cnpj = lido.cnpj ?? '';
    const papeisNovos = Array.isArray(b.papeis) ? (b.papeis as any[]) : [];
    for (const [n, pp] of papeisNovos.entries()) {
      if (!TIPOS_DE_PAPEL_MOCK.includes(String(pp?.tipo))) throw new ErroApi(400, `Papel ${n + 1}: diga se é a nota, o DANFE, o DACTE ou o comprovante.`);
      if (String(pp?.conteudo ?? '').length < 8) throw new ErroApi(400, `Papel ${n + 1}: a foto ou o arquivo não chegou. Tire a foto de novo.`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.em ?? ''))) {
      throw new ErroApi(400, 'Diga a data da nota, como está no papel.');
    }
    if (String(b.em) > HOJE) {
      throw new ErroApi(400, 'A data da nota está no futuro. Confira o dia que está no papel.');
    }
    const cnpjFmt = cnpj ? formatarCnpj(cnpj) : null;
    const numero = lido.nota ?? '';
    const repetida = notaJaLancada(cnpjFmt, numero, lido.chave, null);
    if (repetida) {
      throw new ErroApi(409, `Nota repetida: esta nota já foi lançada por ${repetida.compradoPor}. `
        + 'Uma nota com o mesmo CNPJ e o mesmo número, ou com a mesma chave, já está lançada nesta casa.');
    }
    if (!b.mesmoNoutraCasa && notaNoutraCasa(cnpjFmt, numero, lido.chave, null)) throw new ErroApi(409, RECUSA_NOUTRA_CASA);
    const idDaNota = uid();
    const soma = itensNf.reduce((n, i) => n + (i.valorUnitarioCentavos != null
      ? Math.round(Number(i.quantidade) * Number(i.valorUnitarioCentavos)) : 0), 0);
    const temValor = itensNf.some((i) => i.valorUnitarioCentavos != null);
    COMPRAS_MED.unshift({
      cnpj: cnpjFmt,
      itensDaNota: itensNf.map((i) => ({ medicamento: String(i.medicamento), quantidade: Number(i.quantidade),
        unidade: i.unidade ?? 'unidade', valorUnitarioCentavos: i.valorUnitarioCentavos ?? null,
        lote: i.lote ?? null, validade: i.validade ?? null })),
      id: idDaNota, em: b.em, chave: lido.chave, retirada: null, mudancas: [], tipoId: tipoNovo.id,
      itens: String(b.itens ?? '').trim()
        || itensNf.map((i) => `${i.quantidade} × ${i.medicamento}`).join('; '),
      fornecedor: b.fornecedor || null,
      totalCentavos: b.totalCentavos ?? (temValor ? soma : null),
      nota: numero || null, observacao: null,
      temAnexo: false, nomeDoAnexo: b.anexoNome ?? null,
      referencia: b.anexoRef ?? null,
      papeis: [...(String(b.conteudo ?? '').trim() ? [{ tipo: 'nota', conteudo: String(b.conteudo), nomeArquivo: b.anexoNome }] : []), ...papeisNovos]
        .map((pp) => ({ id: uid(), tipo: String(pp.tipo), nome: String(pp.nomeArquivo || NOME_DO_PAPEL_MOCK[String(pp.tipo)]),
          mime: mimeDoConteudo(String(pp.conteudo)), em: instanteAgora(), por: eu.fullName, conteudo: String(pp.conteudo) })),
      compradoPor: eu.fullName,
    });
    recontarPapeis(COMPRAS_MED[0]);
    NOTAS_DAS_CASAS.push({ casa: CASA.code, nota: COMPRAS_MED[0] });
    const total = b.totalCentavos ?? null;
    return { id: idDaNota, totalDosItensCentavos: temValor ? soma : null,
             aviso: temValor && total != null && soma !== total
               ? `A soma dos itens dá ${reaisMock(soma)} e o total da nota é ${reaisMock(total)}. Se há frete `
                 + 'ou desconto, está certo; senão, confira a nota.' : null };
  }
  /* Abrir a receita: as duas formas, como o servidor (fase 108). */
  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[2] === 'documents'
      && seg[4] === 'file' && metodo === 'GET') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(404, 'Esta receita não foi encontrada, ou está fora do seu alcance.');
    }
    for (const lista of Object.values(RECEITAS)) {
      const r: any = (lista as any[]).find((x) => x.id === seg[3]);
      if (!r) continue;
      return r.arquivo
        ? { arquivo: { nome: r.nomeDoArquivo || r.nome, tipo: r.mime ?? 'image/png',
                       conteudo: r.arquivo }, referencia: null, nome: r.nome }
        : { arquivo: null, referencia: r.referencia ?? null, nome: r.nome };
    }
    return new Recusa(404, 'Esta receita não foi encontrada, ou está fora do seu alcance.');
  }

  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[3] === 'documents') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      throw new ErroApi(403, 'Anexam e leem receita a Enfermagem, a equipe técnica e a '
        + 'coordenação.');
    }
    if (metodo === 'GET') return RECEITAS[seg[2]] ?? [];
    const conteudo = String(b.conteudo ?? '').trim();
    if (!conteudo && !String(b.anexoRef ?? '').trim()) {
      return new Recusa(400, 'Anexe a receita digitalizada, ou informe onde ela está no '
        + 'Drive da instituição. Uma das duas. A receita é o que autoriza a prescrição.');
    }
    if (b.tipo && !['receita', 'bula'].includes(String(b.tipo))) {
      return new Recusa(400, 'O papel é receita ou bula.');
    }
    const idR = `rc${Date.now()}`;
    /*
     * E CAI NO PERFIL DA CRIANÇA (fase 125) — só quando há ARQUIVO.
     *
     * O servidor espelha em `document`, apontando para o mesmo objeto. Aqui o
     * espelho é um id: o que importa para a tela é que ele EXISTE, porque é o
     * que decide a frase que a Enfermagem lê. Um mock que devolvesse sempre
     * nulo ensaiaria uma tela que não existe (§6.14).
     */
    const espelho = conteudo ? `doc-espelho-${idR}` : null;
    RECEITAS[seg[2]] = [
      { id: idR, nome: String(b.nome ?? 'Receita'), em: b.em ?? null,
        tipo: b.tipo === 'bula' ? 'bula' : 'receita',
        prescritor: b.prescritor ?? null, anexadoPor: eu.fullName,
        anexadoEm: new Date().toISOString(),
        temArquivo: !!conteudo, nomeDoArquivo: conteudo ? String(b.nomeArquivo ?? '') : null,
        arquivo: conteudo || null, mime: conteudo ? 'image/png' : null,
        referencia: conteudo ? null : String(b.anexoRef ?? '').trim(),
        noDossie: espelho },
      ...(RECEITAS[seg[2]] ?? []),
    ];
    return { id: idR, noDossie: espelho,
      aviso: espelho
        ? 'Guardado, e também no dossiê da criança — é o mesmo arquivo, não uma cópia.'
        : 'Guardado na prescrição. Como veio por referência, e não como arquivo, ele não '
          + 'entra no dossiê: uma linha na pasta que não abre não ajuda ninguém.' };
  }
  if (rota.startsWith('/people/kitchen-requests/folha/lanches')) return folhaDaCozinha('lanches', eu);
  if (rota.startsWith('/people/kitchen-requests/folha/cestas')) return folhaDaCozinha('cestas', eu);
  if (rota.startsWith('/people/kitchen-requests/folha/restricoes')) return folhaDaCozinha('restricoes', eu);

  if (rota === '/people/kitchen-requests/export/lanches') return docxDaCozinha('lanches', eu);
  if (rota === '/people/kitchen-requests/export/cestas') return docxDaCozinha('cestas', eu);
  if (rota === '/people/kitchen-requests/export/restricoes') return docxDaCozinha('restricoes', eu);
  if (rota.startsWith('/people/kitchen-requests/summary')) {
    return resumoDaCozinha();
  }
  if (rota.startsWith('/people/kitchen-requests') && metodo === 'GET' && seg[3] !== 'history') {
    return PEDIDOS_COZINHA.map(({ historico: _h, ...p }) => ({ ...p, lote: p.lote ?? null, edicoes: p.edicoes ?? 0 }));
  }
  if (rota === '/people/kitchen-requests' && metodo === 'POST') {
    if (!['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica',
          'coordenador', 'gestor_geral'].includes(eu.role)) {
      throw new ErroApi(403, 'Sem acesso aos pedidos da cozinha.');
    }
    if (String(b.finalidade ?? '').trim().length < 5) {
      throw new ErroApi(400, 'Escreva para que serve. "1 lanche" sem finalidade obriga '
        + 'a cozinha a adivinhar.');
    }
    /* "Selecionar todos" (fase 162): um pedido por criança, tudo ou nada. */
    if (Array.isArray(b.pessoas)) {
      const pessoas = [...new Set((b.pessoas as string[]).map(String))];
      if (!pessoas.length) throw new ErroApi(400, 'Marque pelo menos uma criança.');
      if (pessoas.some((id) => !todosKids().some((k) => k.id === id))) {
        throw new ErroApi(404, 'Uma das crianças marcadas não está nesta casa. Nada foi registrado. Confira a lista.');
      }
      const lote = `lote-${uid()}`;
      const ids = pessoas.map((pid, i) => {
        const id = `kr${PEDIDOS_COZINHA.length + 1}-${i}`;
        PEDIDOS_COZINHA.unshift({
          id, tipo: b.tipo, personId: pid, paraQuem: todosKids().find((k) => k.id === pid)?.nome ?? '—',
          em: b.em, quantidade: Number(b.quantidade), finalidade: String(b.finalidade).trim(),
          observacao: b.observacao || null, entregarA: b.entregarA || null,
          status: 'aberto', motivoCancelamento: null, pedidoPor: eu.fullName,
          pedidoEm: new Date().toISOString(), lote, edicoes: 0, historico: [] });
        return id;
      });
      return { ids, lote, aviso: `${ids.length} pedidos registrados, um por criança. Cada um pode ser cancelado sozinho.` };
    }
    PEDIDOS_COZINHA.unshift({
      id: `kr${PEDIDOS_COZINHA.length + 1}`, tipo: b.tipo, personId: b.personId ?? null,
      paraQuem: b.personId
        ? (todosKids().find((k) => k.id === b.personId)?.nome ?? '—') : 'Casa toda',
      em: b.em, quantidade: Number(b.quantidade), finalidade: String(b.finalidade).trim(),
      observacao: b.observacao || null, entregarA: b.entregarA || null,
      status: 'aberto', motivoCancelamento: null,
      pedidoPor: eu.fullName, pedidoEm: new Date().toISOString(),
    });
    return { id: `kr${PEDIDOS_COZINHA.length}` };
  }
  /* Editar, até o dia, com o antes guardado (fase 162) — as mesmas recusas do servidor. */
  if (seg[0] === 'people' && seg[1] === 'kitchen-requests' && seg[3] === 'edit' && metodo === 'POST') {
    const p = PEDIDOS_COZINHA.find((x) => x.id === seg[2]);
    if (!p) throw new ErroApi(404, 'Pedido não encontrado.');
    if (p.pedidoPor !== eu.fullName
        && !['coordenador', 'equipe_tecnica', 'lider_diurno', 'lider_noturno_geral', 'gestor_geral'].includes(eu.role)) {
      throw new ErroApi(403, 'Editar é de quem fez o pedido, da coordenação, da técnica ou do líder.');
    }
    if (p.status !== 'aberto') throw new ErroApi(409, 'Este pedido foi cancelado; não se edita.');
    if (p.em < HOJE) {
      throw new ErroApi(409, 'A data deste pedido já passou. A cozinha já serviu. Se foi errado, cancele com o motivo.');
    }
    if (b.em && String(b.em) < HOJE) throw new ErroApi(400, 'A nova data não pode estar no passado.');
    if (String(b.motivo ?? '').trim().length < 5) {
      throw new ErroApi(400, 'Escreva o motivo da mudança (pelo menos 5 caracteres).');
    }
    const antes = { data: p.em, quantidade: p.quantidade, finalidade: p.finalidade };
    if (b.em) p.em = String(b.em);
    if (b.quantidade != null) p.quantidade = Number(b.quantidade);
    if (b.finalidade) p.finalidade = String(b.finalidade).trim();
    const depois = { data: p.em, quantidade: p.quantidade, finalidade: p.finalidade };
    if (JSON.stringify(antes) === JSON.stringify(depois)) throw new ErroApi(400, 'Nada mudou no pedido.');
    p.historico = [...(p.historico ?? []), { id: uid(), antes, depois, motivo: String(b.motivo).trim(),
                                             em: new Date().toISOString(), por: eu.fullName }];
    p.edicoes = p.historico.length;
    return { ok: true, aviso: 'Pedido editado. A versão anterior fica no histórico, com o seu motivo.' };
  }
  if (seg[0] === 'people' && seg[1] === 'kitchen-requests' && seg[3] === 'history' && metodo === 'GET') {
    const p = PEDIDOS_COZINHA.find((x) => x.id === seg[2]);
    if (!p) throw new ErroApi(404, 'Pedido não encontrado.');
    return p.historico ?? [];
  }
  if (seg[0] === 'people' && seg[1] === 'kitchen-requests' && seg[3] === 'cancel') {
    const p = PEDIDOS_COZINHA.find((x) => x.id === seg[2]);
    if (!p) throw new ErroApi(404, 'Pedido não encontrado.');
    if (String(b.motivo ?? '').trim().length < 5) {
      throw new ErroApi(400, 'Escreva o motivo. A cozinha pode já ter comprado, e ela '
        + 'vai ler isto.');
    }
    if (p.status === 'cancelado') throw new ErroApi(409, 'Este pedido já estava cancelado.');
    /* Cancelar NÃO apaga: o pedido continua na lista e na folha. */
    p.status = 'cancelado';
    p.motivoCancelamento = String(b.motivo).trim();
    return { cancelado: true };
  }
  /* ---------- A saída da criança pelo portão (fase 207) ---------- */
  if (rota === '/people/portaria/acolhidos' && metodo === 'GET') {
    if (!['portaria', 'educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica',
          'coordenador', 'gestor_geral'].includes(eu.role)) {
      throw new ErroApi(404, 'Criança não encontrada nesta casa.');
    }
    const ROTULO: Record<string, string> = { liberada: 'pode sair sem acompanhante',
      acompanhada: 'só sai com acompanhante', suspensa: 'não pode sair sem acompanhante' };
    return todosKids().map((k) => {
      const v = (SAIDAS_SOZINHO[k.id] ?? [])[0];
      const fora = SAIDAS_PORTAO.find((x) => x.personId === k.id && !x.voltouEm);
      /* O motivo NÃO sai daqui: o portão vê o que vale e quem decidiu. */
      return {
        personId: k.id, nome: k.nome, situacao: v?.status ?? null,
        rotulo: v ? ROTULO[v.status] : 'ainda sem decisão',
        podeSairSozinho: v?.status === 'liberada', onde: v?.onde ?? null, desde: v?.desde ?? null,
        quemDecidiu: v?.quem ?? null, foraDaCasa: false,
        saida: fora ? { id: fora.id, saiuEm: fora.saiuEm, sozinho: fora.sozinho, comQuem: fora.comQuem,
                        destino: fora.destino, voltaPrevista: fora.voltaPrevista,
                        passouDaHora: !!fora.voltaPrevista && Date.parse(fora.voltaPrevista) < Date.now() } : null,
      };
    }).sort((a, b) => a.nome.localeCompare(b.nome));
  }
  if (rota === '/people/portaria/saidas' && metodo === 'POST') {
    const pid = String(b.personId ?? '');
    if (!todosKids().some((k) => k.id === pid)) throw new ErroApi(404, 'Criança não encontrada nesta casa.');
    if (SAIDAS_PORTAO.some((x) => x.personId === pid && !x.voltouEm)) {
      throw new ErroApi(409, 'Esta criança já está com uma saída aberta. Registre a volta antes.');
    }
    const v = (SAIDAS_SOZINHO[pid] ?? [])[0];
    if (b.sozinho === true && v?.status !== 'liberada') {
      throw new ErroApi(400, v
        ? 'Esta criança não pode sair sem acompanhante agora. Ela só sai com acompanhante; '
          + 'se for preciso, chame o líder do plantão.'
        : 'A equipe ainda não registrou autorização para esta criança sair sem acompanhante. '
          + 'Ela só sai com acompanhante; se for preciso, chame o líder do plantão.');
    }
    if (b.sozinho !== true && String(b.comQuem ?? '').trim().length < 3) {
      throw new ErroApi(400, 'Escreva com quem vai: o nome de quem responde pela criança fora da casa.');
    }
    let volta: string | null = null;
    if (b.volta) {
      const t = Date.parse(isoNaInstituicao(HOJE, b.volta));
      volta = new Date(t < Date.now() ? t + 86400_000 : t).toISOString();
    }
    const id = uid();
    SAIDAS_PORTAO.unshift({ id, personId: pid, sozinho: b.sozinho === true,
      comQuem: b.sozinho === true ? null : String(b.comQuem).trim(), destino: b.destino || null,
      voltaPrevista: volta, saiuEm: new Date().toISOString(), quemSaida: eu.fullName,
      voltouEm: null, quemVolta: null, notaSaida: b.nota || null, notaVolta: null });
    return { id, aviso: `Saída registrada às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}.` };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'saidas' && seg[4] === 'volta' && metodo === 'POST') {
    const x = SAIDAS_PORTAO.find((y) => y.id === seg[3]);
    if (!x) throw new ErroApi(404, 'Saída não encontrada.');
    if (x.voltouEm) throw new ErroApi(409, 'A volta desta saída já foi registrada.');
    const quando = b.voltouEm ? Date.parse(b.voltouEm) : Date.now();
    if (Number.isNaN(quando) || quando < Date.parse(x.saiuEm) || quando > Date.now() + 5 * 60_000) {
      throw new ErroApi(400, 'A hora da volta tem de ser depois da saída, e não pode ser mais tarde que agora.');
    }
    if (quando < Date.now() - 15 * 60_000 && String(b.nota ?? '').trim().length < 10) {
      throw new ErroApi(400, 'A volta está sendo registrada bem depois de acontecer. Escreva em uma frase o que houve (mínimo 10 letras).');
    }
    x.voltouEm = new Date(quando).toISOString(); x.quemVolta = eu.fullName; x.notaVolta = b.nota || null;
    return { aviso: `Volta registrada${b.voltouEm ? ` às ${new Date(quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}` : ''}.` };
  }
  if (seg[0] === 'people' && seg[2] === 'saidas' && seg.length === 3 && metodo === 'GET') {
    if (eu.role === 'portaria' || eu.role === 'cozinha') throw new ErroApi(404, 'Não encontrado.');
    return SAIDAS_PORTAO.filter((x) => x.personId === seg[1])
      .map(({ personId: _p, ...resto }) => resto);
  }

  if (rota.startsWith('/people/outing-permissions')) {
    const hoje = new Date().toISOString().slice(0, 10);
    return Object.entries(SAIDAS_SOZINHO).flatMap(([pid, hist]) => {
      const v = hist[0];
      /* Quem está simplesmente liberado não volta: a lista inteira todo dia
         vira paisagem, e o que se ignora deixa de ser aviso. */
      if (!v || v.status === 'liberada') return [];
      return [{
        personId: pid, quem: todosKids().find((k) => k.id === pid)?.nome ?? '—',
        status: v.status, motivo: v.motivo, ate: v.ate,
        aRevisar: !!v.ate && v.ate <= hoje,
        /* Desde quando vale e quem decidiu (fase 276), como o servidor. */
        desde: v.desde, decididoPor: v.quem, onde: v.onde,
      }];
    });
  }
  if (seg[0] === 'people' && seg[2] === 'outing-permission') {
    const hoje = new Date().toISOString().slice(0, 10);
    if (metodo === 'GET') {
      const hist = SAIDAS_SOZINHO[seg[1]] ?? [];
      const v = hist[0];
      return {
        /* `null` = sem definição. Ausência NÃO é liberação. */
        vigente: v ? { ...v, aRevisar: !!v.ate && v.ate <= hoje } : null,
        historico: hist.map((h, i) => ({
          ...h, ateQuando: i === 0 ? null : hist[i - 1].desde,
        })),
      };
    }
    /* Desde 12/10, a equipe da casa decide (fase 207). */
    if (!['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador'].includes(eu.role)) {
      throw new ErroApi(403, 'Quem decide sobre sair sem acompanhante é a equipe da casa: educador, líder, '
        + 'equipe técnica ou coordenação.');
    }
    if (String(b.motivo ?? '').trim().length < 10) {
      throw new ErroApi(400, 'Escreva o motivo. Quem for conversar com o adolescente '
        + 'na porta precisa dele.');
    }
    if (b.status === 'suspensa' && !b.ate) {
      throw new ErroApi(400, 'Escreva até quando vale a medida. Na data, a equipe revê.');
    }
    SAIDAS_SOZINHO[seg[1]] = [
      { status: b.status, motivo: String(b.motivo).trim(), onde: b.onde || null,
        ate: b.ate || null, desde: new Date().toISOString(), quem: eu.fullName },
      ...(SAIDAS_SOZINHO[seg[1]] ?? []),
    ];
    return { definida: true };
  }
  /*
   * O RELATO DA CONVIVÊNCIA (fase 122) — sem prazo, e quantas vezes precisar.
   *
   * Recusa pelos MESMOS motivos e com as MESMAS frases do servidor. E NÃO há
   * conferência de cargo: *"pode ser registrado quantas vezes for necessário,
   * por qualquer educador"* — quem alcança a casa escreve. Um mock que
   * recusasse ao educador ensaiaria uma tela que não existe (§6.14).
   */
  if (seg[0] === 'people' && seg[1] === 'family-stays' && seg[3] === 'notes'
      && metodo === 'GET') {
    return RELATOS_DA_CONVIVENCIA.filter((n) => n.saidaId === seg[2])
      .map((n) => ({ id: n.id, relato: n.relato, houveAlteracao: n.houveAlteracao,
                     por: n.por, quando: n.quando }));
  }
  if (seg[0] === 'people' && seg[1] === 'family-stays' && seg[3] === 'notes'
      && metodo === 'POST') {
    const f = CONVIVENCIAS.find((x) => x.id === seg[2]);
    if (!f) throw new ErroApi(404, 'Saída para convivência familiar não encontrada.');
    const relato = String(b.relato ?? '').trim();
    if (relato.length < 10) {
      throw new ErroApi(400,
        'Escreva o que foi observado ou o que ela contou (pelo menos 10 caracteres). '
        + 'Não há prazo nenhum aqui: se ainda não há o que registrar, deixe para depois.');
    }
    const alteracao = b.houveAlteracao === true;
    RELATOS_DA_CONVIVENCIA.push({
      id: `rel-${RELATOS_DA_CONVIVENCIA.length + 1}`, saidaId: f.id, personId: f.personId,
      relato, houveAlteracao: alteracao, por: eu.fullName, quando: new Date().toISOString(),
    });
    return {
      id: `rel-${RELATOS_DA_CONVIVENCIA.length}`,
      aviso: alteracao
        ? 'Registrado. A equipe técnica e a coordenação foram avisadas de que há alteração '
          + 'a olhar — o aviso não leva o texto, só diz onde ele está.'
        : 'Registrado no perfil dela. Este espaço continua aberto: se ela contar mais '
          + 'alguma coisa daqui a um mês, é só escrever de novo.',
    };
  }
  /*
   * ATENÇÃO À ORDEM: este `startsWith` é um CURINGA, e ele casa também com
   * `/people/family-stays/<id>/notes`. As rotas do relato vêm ACIMA por isso.
   *
   * Com elas embaixo, a folha do relato abria com uma linha fantasma — "—
   * Invalid Date" —, porque recebia a lista de quem está fora no lugar dos
   * relatos. É exatamente a falha 3 do `contrato-rotas.spec` ("a rota casa por
   * CURINGA"), acontecendo dentro do servidor de mentira: não dá 404, dá
   * resposta errada. O servidor de verdade não erra isso, e o mock respondendo
   * DIFERENTE dele é o §6.14.
   */
  if (rota.startsWith('/people/family-stays') && metodo === 'GET') {
    /* O servidor de mentira responde o que o servidor responde: as duas
       janelas de aviso saem do relógio, não de um campo gravado. */
    const agora = Date.now();
    /* Só quem está fora AGORA: as encerradas continuam guardadas, para a
       passagem e a ATA do turno em que a criança voltou. */
    /* Na ordem do servidor: quem volta primeiro vem primeiro
       (`ORDER BY expected_return_at`, 1010). */
    return CONVIVENCIAS.filter((f) => f.status !== 'encerrada')
      .slice().sort((a, z) => a.retornoPrevisto.localeCompare(z.retornoPrevisto))
      .map((f) => {
      const prev = new Date(f.retornoPrevisto).getTime();
      return {
        id: f.id, personId: f.personId, quem: f.quem, comQuem: f.comQuem,
        vinculo: f.vinculo, saiuEm: f.saiuEm, retornoPrevisto: f.retornoPrevisto,
        avisar: agora >= prev - 3600_000 && agora < prev,
        atrasado: agora >= prev,
        finalidade: f.finalidade,
      };
    });
  }
  if (rota === '/people/family-stays' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'lider_diurno', 'gestor_geral'].includes(eu.role)) {
      throw new ErroApi(403, 'Só a equipe técnica, a coordenação ou o líder do turno '
        + 'registram uma saída para convivência familiar.');
    }
    const kid = todosKids().find((k) => k.id === b.personId);
    const contato = contatosDe(b.personId).find((c: any) => c.id === b.contatoId);
    if (!contato) throw new ErroApi(404, 'Contato não encontrado.');
    /* A recusa que importa, e ela é BARRA — não aviso. */
    if (contato.restrito) {
      throw new ErroApi(403, 'Este contato está marcado com aproximação restrita. A criança '
        + 'não pode sair com ele. Fale com a equipe técnica antes de qualquer combinação.');
    }
    if (CONVIVENCIAS.some((f) => f.personId === b.personId && f.status !== 'encerrada')) {
      throw new ErroApi(409, 'Já existe uma saída em aberto para esta criança.');
    }
    CONVIVENCIAS.push({
      id: `fs-${CONVIVENCIAS.length + 1}`, personId: b.personId,
      quem: kid?.nome ?? '—', comQuem: contato.nome, vinculo: contato.vinculo,
      saiuEm: b.inicio, retornoPrevisto: b.retornoPrevisto,
      finalidade: b.finalidade || null, status: 'em_andamento',
    });
    return { id: `fs-${CONVIVENCIAS.length}` };
  }
  if (seg[0] === 'people' && seg[1] === 'family-stays' && seg[3] === 'return') {
    const f = CONVIVENCIAS.find((x) => x.id === seg[2]);
    if (!f) throw new ErroApi(404, 'Saída não encontrada.');
    if (f.status === 'encerrada') {
      throw new ErroApi(409, 'O retorno desta saída já foi registrado.');
    }
    const quando = String(b.quando ?? new Date().toISOString());
    if (new Date(quando) < new Date(f.saiuEm)) {
      throw new ErroApi(400, 'A hora da chegada é anterior à da saída. Confira o horário: '
        + 'o retorno lançado antes da saída apareceria na passagem de um turno em que ela '
        + 'ainda não tinha ido.');
    }
    /* ENCERRA, não apaga: é o retorno que a passagem e a ATA deste turno
       mostram (1070). Apagar a linha fazia o eco não ter o que ecoar. */
    f.status = 'encerrada';
    f.voltouEm = quando;
    f.recebidaPor = eu.fullName;
    f.comoChegou = String(b.nota ?? '').trim() || null;
    f.trouxe = String(b.trouxe ?? '').trim() || null;
    return { encerrada: true };
  }
  if (rota === '/people' && metodo === 'GET') {
    /* O servidor exige a casa (fase 331): o protótipo aceitava sem ela, e duas folhas que
       pediam a lista sem a casa funcionavam só aqui. */
    if (!q.get('houseId')) return new Recusa(400, 'Abra uma casa para ver a lista das crianças.');
    return todosKids().map((k) => ({
      id: k.id, nome: k.nome, nomeCivil: k.civil, idade: k.idade, nascimento: k.nascimento,
      temFoto: !!k.foto,
      cpf: k.semCpf ? null : `***.***.${k.cpfNumero?.slice(6, 9) ?? '123'}-**`, cpfPendente: !!k.semCpf,
      alertasEssenciais: alertasDe(k).length, restricoesAlimentares: restricoesDe(k).length,
      /* Onde ela está — o FATO e o lugar, para todo mundo da casa. Nunca o
       * motivo, que continua atrás do alcance da internação. */
      noHospital: INTERNACOES.find(
        (i) => i.acolhidoId === k.id && i.status === 'em_andamento')?.hospital,
    }));
  }
  if (rota === '/people/admission/options') {
    return {
      motivos: [['negligencia', 'Negligência'], ['abandono', 'Abandono'],
        ['violencia_fisica', 'Violência física'], ['violencia_psicologica', 'Violência psicológica'],
        ['violencia_sexual', 'Violência sexual'], ['trabalho_infantil', 'Trabalho infantil'],
        ['situacao_de_rua', 'Situação de rua'],
        ['dependencia_quimica_do_responsavel', 'Dependência química do responsável'],
        ['orfandade', 'Orfandade'], ['ausencia_de_responsavel', 'Ausência de responsável'],
        ['entrega_voluntaria', 'Entrega voluntária'], ['outro', 'Outro'],
      ].map(([cod, label]) => ({ cod, label })),
      orgaos: [['vara_da_infancia', 'Vara da Infância e Juventude'],
        ['conselho_tutelar', 'Conselho Tutelar'], ['ministerio_publico', 'Ministério Público'],
        ['delegacia', 'Delegacia'], ['outro', 'Outro'],
      ].map(([cod, label]) => ({ cod, label })),
      medidas: [['acolhimento_institucional', 'Acolhimento institucional'],
        ['acolhimento_familiar', 'Acolhimento familiar'],
        ['medida_protetiva_outra', 'Outra medida protetiva'],
      ].map(([cod, label]) => ({ cod, label })),
    };
  }
  if (rota === '/people/check-cpf') {
    /* A MESMA CONFERÊNCIA DO SERVIDOR (fase 318). Até aqui todo CPF que terminava
       em 0 fingia ser de uma criança do acervo, e o cadastro travava no número que
       todo mundo digita para testar (123.456.789-00). Agora o número tem de fechar
       a conta, e o perfil existente é procurado pelo CPF que está cadastrado. */
    const digitos = String(b.cpf ?? '').replace(/\D/g, '');
    if (!cpfConfere(digitos)) return new Recusa(400, 'CPF inválido. Confira os números digitados.');
    const saiu = ACERVO.find((a) => a.kid.cpfNumero === digitos);
    if (saiu) {
      return { situacao: 'no_acervo', personId: saiu.kid.id,
               acao: 'Iniciar retorno — novo episódio no mesmo perfil' };
    }
    const aqui = todosKids().find((k) => k.cpfNumero === digitos);
    if (aqui) {
      return { situacao: 'ativo_mesma_casa', personId: aqui.id,
               acao: 'Abrir o perfil existente nesta casa' };
    }
    return { situacao: 'livre', personId: null, acao: 'Cadastrar novo acolhido' };
  }
  /* A chegada de noite, pelo plantão (decisão de 28/09): as mesmas recusas do servidor. */
  if (rota === '/people/chegada' && metodo === 'POST') {
    if (!['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador',
          'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Registram a chegada o educador, os líderes, a equipe técnica e a coordenação da casa.');
    }
    if (String(b.nome ?? '').trim().length < 3) {
      return new Recusa(400, 'Escreva o nome como a criança se apresentou. Se ela não disse, escreva como a chamam.');
    }
    const idade = Number(b.idadeAproximada);
    if (b.idadeAproximada === null || b.idadeAproximada === '' || !Number.isInteger(idade)) {
      return new Recusa(400, 'Informe a idade aproximada, em anos. Pode ser um palpite: a técnica corrige de manhã.');
    }
    if (idade < 0 || idade > 21) return new Recusa(400, 'A idade aproximada vai de 0 a 21 anos.');
    if (String(b.trazidaPor ?? '').trim().length < 3) {
      return new Recusa(400, 'Escreva quem trouxe a criança: o Conselho Tutelar, a Brigada, a família.');
    }
    const ano = Number(HOJE.slice(0, 4)) - idade;
    const novo: Kid = {
      id: uid(), nome: String(b.nome).trim(), civil: String(b.nome).trim(), nascimento: `${ano}-01-01`,
      idade, cuidado: '', serie: '—', turno: '—',
      semCpf: true, provisorio: `PROV-${uid().toUpperCase()}`,
      judicial: { motivo: '—', detalhe: '', medida: 'Acolhimento institucional', orgao: '—',
                  vara: '', processo: '', guia: '', guiaEm: '' },
    };
    NOVOS.push(novo);
    const acima = todosKids().length > 20;
    return {
      personId: novo.id, episodeId: uid(), acimaDoLimite: acima,
      aviso: 'Chegada registrada. A criança já está na casa, na chamada e na ATA. A equipe técnica '
        + 'foi avisada para completar o cadastro.'
        + (acima ? ' A casa está no limite de vagas: a coordenação vai conferir.' : ''),
    };
  }
  if (rota === '/people/admission') {
    const acima = todosKids().length + 1 > 20;
    if (acima && String(b.acolhimento?.capacityReason ?? '').trim().length < 15) {
      return new Recusa(409, 'A casa está no limite de vagas. Para acolher assim mesmo, '
        + 'descreva a justificativa. Ela fica registrada com o seu nome.');
    }
    /* As datas que a pressa troca (fase 319): a mesma regra do servidor e da tela. */
    const recusaDeData = recusaDasDatasDoCadastro({ nascimento: b.pessoa?.birthDate,
      acolhimento: b.acolhimento?.admittedOn, guia: b.judicial?.guideDate }, HOJE);
    if (recusaDeData) return new Recusa(400, recusaDeData);
    /* RG, cartão SUS, filiação e raça/cor (fase 326): a mesma regra do servidor. */
    const recusaDosDados = recusaDosDadosDoCadastro(b.pessoa ?? {});
    if (recusaDosDados) return new Recusa(400, recusaDosDados);
    const semCpf = !String(b.pessoa?.cpf ?? '').trim();
    const cpfNumero = String(b.pessoa?.cpf ?? '').replace(/\D/g, '');
    if (!semCpf && !cpfConfere(cpfNumero)) return new Recusa(400, 'CPF inválido. Confira os números digitados.');
    if (!semCpf && [...todosKids(), ...ACERVO.map((a) => a.kid)].some((k) => k.cpfNumero === cpfNumero)) {
      return new Recusa(409, 'Já existe cadastro com este CPF. Abra o perfil existente em vez de duplicar.');
    }
    const nasc = String(b.pessoa?.birthDate ?? HOJE);
    const novo: Kid = {
      id: uid(), nome: b.pessoa?.socialName || b.pessoa?.fullName,
      civil: b.pessoa?.fullName, nascimento: nasc,
      idade: Math.max(0, new Date().getFullYear() - Number(nasc.slice(0, 4))),
      cuidado: b.pessoa?.essentialCare, serie: '—', turno: '—',
      semCpf, provisorio: semCpf ? `PROV-${uid().toUpperCase()}` : undefined,
      cpfNumero: semCpf ? undefined : cpfNumero,
      /* A identificação complementar que o cadastro pede (fase 253): sem isto a
         criança cadastrada no protótipo perdia o gênero, a naturalidade e o NIS. */
      genero: b.pessoa?.gender || undefined, raca: b.pessoa?.race || undefined,
      naturalidade: b.pessoa?.birthplace || undefined, nis: b.pessoa?.nis || undefined,
      registroCivil: b.pessoa?.civilRegistry || undefined,
      rg: String(b.pessoa?.rg ?? '').trim() || undefined,
      cns: numerosDoCns(b.pessoa?.cns) || undefined,
      filiacao: String(b.pessoa?.filiation ?? '').trim() || undefined,
      judicial: {
        motivo: (responder('/people/admission/options', [], q, {}, 'GET') as any)
          .motivos.find((m: any) => m.cod === b.judicial?.reasonCategory)?.label ?? '—',
        detalhe: b.judicial?.reasonDetail ?? '',
        medida: 'Acolhimento institucional',
        orgao: (responder('/people/admission/options', [], q, {}, 'GET') as any)
          .orgaos.find((o: any) => o.cod === b.judicial?.determiningBody)?.label ?? '—',
        vara: b.judicial?.courtName ?? '', processo: b.judicial?.processNumber ?? '',
        guia: b.judicial?.guideNumber ?? '', guiaEm: b.judicial?.guideDate ?? '',
      },
    };
    /* A HISTÓRIA FICTÍCIA É SÓ DE QUEM JÁ ESTAVA (fase 253). As visitas de seis
       meses são semeadas na primeira vez que alguém abre a Portaria ou as visitas,
       para todas as crianças daquele momento: a criança cadastrada antes disso
       ganhava seis meses de visitas que não viveu, e uma família inventada (os
       contatos nascem do `familiaDe` para quem não tem nenhum). Semeia antes,
       e a criança nova começa sem contato. */
    semearVisitas();
    NOVOS.push(novo);
    CONTATOS[novo.id] = [];
    /* A FICHA DA CHEGADA, como o servidor grava em `admission_record` (fase 253).
       Sem isto a criança cadastrada no protótipo nascia sem "Como ela chegou" e
       sem a referência familiar que a técnica acabou de escrever. */
    const ac = b.acolhimento ?? {};
    ACOLHIMENTOS[novo.id] = {
      ingressoEm: String(ac.admittedOn ?? HOJE).slice(0, 10),
      conduzidoPor: ac.broughtBy ?? '', municipioOrigem: ac.originCity ?? '',
      acolhimentoAnterior: ac.previousShelter ?? null, irmaos: ac.siblingsNote ?? null,
      referenciaFamiliar: ac.familyReference ?? null, chegada: ac.arrivalNote ?? '',
      acimaDoLimite: acima, justificativaLimite: acima ? String(ac.capacityReason ?? '') : null,
      ...(semCpf ? { motivoProvisorio: String(ac.provisionalReason ?? '') } : {}),
      cadastradoPor: eu.fullName, cadastradoEm: new Date().toISOString(),
    };
    return {
      personId: novo.id, episodeId: uid(), episodio: 1, cpfPendente: semCpf,
      acimaDoLimite: acima, capacidade: 20, ocupadas: todosKids().length,
      aviso: acima
        ? `Cadastro feito com a casa acima do limite (${todosKids().length} de 20). A justificativa ficou registrada.`
        : 'Acolhido cadastrado. Continue pelo perfil: saúde, escola e documentos.',
    };
  }
  /* CORRIGIR O CADASTRO (§6.2). Antes do ramo `:id`, e com o mesmo caminho do
     servidor: motivo obrigatório, campo que não mudou não vira correção. */
  /* Os encontros e as visitas (fase 352), como o servidor. */
  if (seg[0] === 'people' && seg[2] === 'encontros-e-visitas' && seg.length === 3) {
    if (!kid(seg[1])) return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const rotulos = TIPOS_DE_ENCONTRO as Record<string, string>;
    if (metodo === 'GET') {
      if (!LE_ENCONTRO.includes(eu.role)) return new Recusa(403, 'Os encontros e as visitas são lidos por quem cuida da criança.');
      const itens = [...(ENCONTROS_E_VISITAS[seg[1]] ?? [])].sort((a, c) => (c.dia + c.em).localeCompare(a.dia + a.em));
      return { podeRegistrar: ESCREVE_ENCONTRO.includes(eu.role),
        itens: itens.map((e) => ({ ...e, tipoRotulo: rotulos[e.tipo], localRotulo: rotuloDoLocal(e.tipo, e.local) })) };
    }
    if (metodo === 'POST') {
      if (!ESCREVE_ENCONTRO.includes(eu.role)) {
        return new Recusa(403, 'Registra o encontro ou a visita quem acompanhou: a equipe técnica, a coordenação, a gestão, os líderes e os educadores.');
      }
      const t = (k: string) => String(b[k] ?? '').trim();
      const tipo = t('tipo'), local = t('local'), orgao = t('orgao'), quem = t('quem'), relato = t('relato'), dia = t('dia');
      if (!(tipo in rotulos)) return new Recusa(400, 'Escolha se foi encontro familiar, visita familiar ou visita institucional.');
      if (!['na_casa', 'fora'].includes(local)) return new Recusa(400, 'Diga onde foi: na casa ou fora dela.');
      if (tipo === 'visita_institucional' && orgao.length < 2) {
        return new Recusa(400, 'Diga qual órgão: por exemplo, Conselho Tutelar, CREAS, Fórum ou Ministério Público.');
      }
      if (quem.length < 2) return new Recusa(400, 'Diga quem esteve: o nome e o vínculo, ou quem representou o órgão.');
      if (relato.length < 10) return new Recusa(400, 'Conte como foi, com pelo menos 10 letras.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return new Recusa(400, 'Diga o dia em que aconteceu.');
      if (dia > HOJE) return new Recusa(400, 'O encontro ou a visita é registrado depois de acontecer: o dia não pode ser futuro.');
      const id = uid();
      (ENCONTROS_E_VISITAS[seg[1]] ??= []).push({ id, tipo, local, orgao: tipo === 'visita_institucional' ? orgao : null,
        quem, dia, relato, por: eu.fullName, em: new Date().toISOString() });
      return { ok: true, id, aviso: `${rotulos[tipo]} ${tipo === 'encontro_familiar' ? 'registrado' : 'registrada'}, com o seu nome e o dia. Ele aparece na aba Família do perfil.` };
    }
  }
  /* O que não se aplica no cadastro (fase 330), como o servidor. */
  if (seg[0] === 'people' && seg[2] === 'cadastro' && seg[3] === 'nao-se-aplica' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Dizer que um item não se aplica é de quem cadastra: a equipe técnica, a coordenação e a gestão.');
    }
    if (!kid(seg[1])) return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    if (!ITENS_QUE_NAO_SE_APLICAM.includes(String(b.item ?? ''))) return new Recusa(400, 'Escolha o item do cadastro.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) return new Recusa(400, 'Escreva por que não se aplica, com pelo menos 10 letras.');
    (NAO_SE_APLICA[seg[1]] ??= []).push({ item: String(b.item), motivo, por: eu.fullName,
      em: new Date().toISOString(), volta: b.volta === true });
    return { ok: true, aviso: b.volta === true
      ? 'Registrado, com o seu nome e o porquê. O cartão do cadastro volta a pedir este item.'
      : 'Registrado, com o seu nome e o porquê. O cartão do cadastro não pede mais este item.' };
  }
  if (seg[0] === 'people' && seg[2] === 'corrigir-identificacao' && metodo === 'POST') {
    const k = kid(seg[1]);
    if (!k) return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Corrigir a identificação é da equipe técnica e da coordenação.');
    }
    if (String(b.motivo ?? '').trim().length < 10) {
      return new Recusa(400,
        'Escreva por que o cadastro está sendo corrigido. Quem ler o caso daqui a um ano '
        + 'precisa saber por que o nome mudou. "erro" não explica nada.');
    }
    if (b.nascimento) {
      const recusaDeData = recusaDasDatasDoCadastro({ nascimento: String(b.nascimento) }, HOJE);
      if (recusaDeData) return new Recusa(400, recusaDeData);
    }
    if (b.nome !== undefined && String(b.nome).trim().length < 2) {
      return new Recusa(400,
        'Nome civil e data de nascimento não podem ficar em branco. Se o que está lá é '
        + 'provisório, corrija para o que a certidão diz.');
    }
    const trocas: [string, string, string | null, string | null][] = [];
    /* Os três da lista da casa passam pela MESMA porta do nome — com motivo,
     * e deixando o que constava antes. */
    for (const [campo, rotulo, chave] of [
      ['rg', 'RG', 'rg'], ['cns', 'Cartão SUS', 'cns'], ['filiacao', 'Filiação', 'filiacao'],
    ] as const) {
      const enviado = (b as any)[campo];
      const atual = (k as any)[chave] ?? null;
      if (enviado !== undefined && (enviado || null) !== atual) {
        trocas.push([chave, rotulo, atual, enviado ? String(enviado) : null]);
        (k as any)[chave] = enviado ? String(enviado) : undefined;
      }
    }
    /* O CPF que chegou depois (fase 318): a mesma conferência do servidor, e a
       lista de correções diz que mudou sem mostrar o número. */
    if (b.cpf !== undefined && b.cpf !== null && String(b.cpf).trim() !== '') {
      const d = String(b.cpf).replace(/\D/g, '');
      if (!cpfConfere(d)) return new Recusa(400, 'CPF inválido. Confira os números digitados.');
      if (d !== k.cpfNumero) {
        if ([...todosKids(), ...ACERVO.map((a) => a.kid)].some((x) => x.id !== k.id && x.cpfNumero === d)) {
          return new Recusa(409, 'Este CPF já está no cadastro de outra criança. Confira o número; se for a mesma '
            + 'criança, fale com a coordenação antes de seguir.');
        }
        trocas.push(['cpf', 'CPF', k.semCpf ? '(estava em branco)' : '(havia um CPF)',
                     '(passou a ter CPF)']);
        k.cpfNumero = d; k.semCpf = false; k.provisorio = undefined;
      }
    }
    if (b.nome !== undefined && String(b.nome).trim() !== k.civil) {
      trocas.push(['full_name', 'Nome civil', k.civil, String(b.nome).trim()]);
      k.civil = String(b.nome).trim();
    }
    if (b.nomeSocial !== undefined && (b.nomeSocial ?? '') !== k.nome) {
      trocas.push(['social_name', 'Nome social', k.nome, b.nomeSocial ? String(b.nomeSocial) : null]);
      k.nome = b.nomeSocial ? String(b.nomeSocial) : k.civil;
    }
    if (b.nascimento !== undefined && String(b.nascimento) !== k.nascimento) {
      trocas.push(['birth_date', 'Data de nascimento', k.nascimento, String(b.nascimento)]);
      k.nascimento = String(b.nascimento);
      k.idade = new Date().getFullYear() - Number(String(b.nascimento).slice(0, 4));
    }
    if (!trocas.length) {
      return { corrigidos: 0,
        aviso: 'Nada mudou: o que você enviou é igual ao que já estava. Nenhuma correção foi '
          + 'registrada — uma lista de correções cheia de linhas iguais é uma lista que '
          + 'ninguém lê.' };
    }
    for (const [, campo, antes, depois] of trocas) {
      CORRECOES.unshift({ id: uid(), personId: k.id, campo, antes, depois,
        motivo: String(b.motivo).trim(), por: eu.fullName, quando: new Date().toISOString() });
    }
    return { corrigidos: trocas.length,
      aviso: `${quantos(trocas.length, 'campo corrigido', 'campos corrigidos')}. O que estava antes continua registrado, `
        + 'com o seu nome, o horário e o motivo — e aparece no perfil para quem cuida da criança.' };
  }
  /* O ATENDIMENTO DA EQUIPE TÉCNICA (fase 218): a mesma regra do servidor. */
  /* Baixar (fase 306) é a mesma leitura do arquivo, por POST, como no servidor. */
  if (seg[0] === 'people' && seg[1] === 'technical-sessions' && seg[2] === 'attachments'
      && ((seg[4] === 'file' && metodo === 'GET') || (seg[4] === 'download' && metodo === 'POST'))) {
    semearAtendimentos();
    if (!QUEM_LE_ATENDIMENTO.includes(eu.role)) return new Recusa(404, 'Arquivo não encontrado.');
    const a = ATENDIMENTOS_TECNICOS.flatMap((x) => x.anexos).find((x) => x.id === seg[3]);
    if (!a) return new Recusa(404, 'Arquivo não encontrado.');
    const [cab, dados] = a.conteudo.split(',');
    return { nome: a.nome, tipo: (cab.match(/data:([^;]+)/) ?? [])[1] ?? a.tipo, conteudo: dados ?? '' };
  }
  if (seg[0] === 'people' && seg[2] === 'technical-sessions' && metodo === 'GET') {
    semearAtendimentos();
    if (!QUEM_LE_ATENDIMENTO.includes(eu.role)) {
      return new Recusa(403, 'Os atendimentos da equipe técnica são lidos pela equipe técnica e pela coordenação.');
    }
    return ATENDIMENTOS_TECNICOS.filter((x) => x.personId === seg[1])
      .map(({ personId: _p, anexos, criadoPorEmail, ...x }) => ({
        ...x, areaRotulo: rotuloDaArea(x.area, x.areaOutra),
        ondeFoi: x.ondeFoi ?? null, local: x.local ?? null, profissional: x.profissional ?? null,
        ondeFoiRotulo: ONDE_FOI_O_ATENDIMENTO.find((o) => o.cod === x.ondeFoi)?.label ?? null,
        forma: x.forma ?? null, formaRotulo: rotuloDaForma(x.forma),
        participantes: x.grupo ? ATENDIMENTOS_TECNICOS.filter((o) => o.grupo === x.grupo && o.id !== x.id)
          .map((o) => todosKids().find((k) => k.id === o.personId)?.nome ?? '').filter(Boolean).sort() : [],
        participantesFora: 0,
        /* Junta arquivo depois só quem registrou (fase 284); os semeados são da técnica. */
        podeAnexar: criadoPorEmail ? criadoPorEmail === eu.id : (eu.role === 'equipe_tecnica' && x.por === 'Tatiane Moraes'),
        anexos: anexos.map(({ conteudo: _c, ...r }) => r),
      }));
  }
  /* Juntar arquivo ao atendimento já registrado (fase 284): só quem registrou. */
  if (seg[0] === 'people' && seg[1] === 'technical-sessions' && seg[3] === 'attachments' && metodo === 'POST') {
    semearAtendimentos();
    if (!QUEM_REGISTRA_ATENDIMENTO.includes(eu.role)) {
      return new Recusa(403, 'O arquivo do atendimento é juntado por quem o registrou.');
    }
    const at = ATENDIMENTOS_TECNICOS.find((x) => x.id === seg[2]);
    if (!at) return new Recusa(404, 'Atendimento não encontrado, ou fora do seu alcance.');
    const meu = at.criadoPorEmail ? at.criadoPorEmail === eu.id : (eu.role === 'equipe_tecnica' && at.por === 'Tatiane Moraes');
    if (!meu) return new Recusa(403, 'O arquivo do atendimento é juntado por quem o registrou.');
    const lista = Array.isArray(b.anexos) ? b.anexos : [];
    if (!lista.length) return new Recusa(400, 'Escolha o arquivo para juntar.');
    if (at.anexos.length + lista.length > MAXIMO_DE_ANEXOS_DO_ATENDIMENTO) {
      return new Recusa(400, `Um atendimento leva até ${MAXIMO_DE_ANEXOS_DO_ATENDIMENTO} arquivos, e este já tem ${at.anexos.length}.`);
    }
    const novos = [];
    for (const a of lista) {
      const dataUrl = String(a.conteudo ?? '').startsWith('data:') ? String(a.conteudo)
        : `data:application/octet-stream;base64,${a.conteudo ?? ''}`;
      const tipo = tipoDoDataUrl(dataUrl);
      if (!tipo) return new Recusa(400, 'O atendimento recebe foto ou PDF.');
      novos.push({ id: uid(), nome: String(a.nomeArquivo ?? 'arquivo'), tipo,
        tamanho: Math.round(dataUrl.length * 0.75), legenda: a.legenda ? String(a.legenda) : null,
        conteudo: `data:${tipo};base64,${dataUrl.split(',')[1] ?? ''}` });
    }
    /* No grupo (fase 309), o arquivo vai a cada registro irmão que a mesma pessoa fez. */
    const irmaos = at.grupo ? ATENDIMENTOS_TECNICOS.filter((x) => x.grupo === at.grupo && x.criadoPorEmail === at.criadoPorEmail) : [at];
    for (const x of irmaos) x.anexos.push(...novos.map((n) => ({ ...n, id: uid() })));
    return { ok: true, aviso: `${quantos(novos.length, 'arquivo juntado', 'arquivos juntados')} ao atendimento.` };
  }
  /* Os atendimentos de um período em Word (fase 284): técnica e coordenação, com a finalidade. */
  if (seg[0] === 'people' && seg[2] === 'technical-sessions' && seg[3] === 'export' && metodo === 'POST') {
    semearAtendimentos();
    if (!QUEM_BAIXA_ATENDIMENTOS.includes(eu.role)) {
      return new Recusa(403, 'Os atendimentos são baixados pela equipe técnica e pela coordenação.');
    }
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const de = b.de ? String(b.de) : null;
    const ate = b.ate ? String(b.ate) : null;
    if (de && ate && de > ate) return new Recusa(400, 'A data inicial vem depois da final.');
    const k = todosKids().find((x) => x.id === seg[1]);
    if (!k) return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const lista = ATENDIMENTOS_TECNICOS.filter((x) => x.personId === seg[1]
      && (!de || x.dia >= de) && (!ate || x.dia <= ate)).slice().sort((a, c) => a.dia.localeCompare(c.dia));
    const br = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
    const periodo = de && ate ? `de ${br(de)} a ${br(ate)}` : de ? `a partir de ${br(de)}` : ate ? `até ${br(ate)}` : 'todo o acolhimento';
    const f = {
      titulo: `Atendimentos da equipe técnica de ${k.nome}`, subtitulo: `Período: ${periodo}`,
      identificacao: [
        { rotulo: 'Criança', valor: k.nome }, { rotulo: 'Unidade', valor: cfg.casa.name },
        { rotulo: 'Período', valor: periodo }, { rotulo: 'Atendimentos', valor: String(lista.length) },
      ],
      secoes: lista.length ? lista.map((a) => {
        const onde = ONDE_FOI_O_ATENDIMENTO.find((o) => o.cod === a.ondeFoi)?.label;
        return {
          titulo: `${br(a.dia)}${a.hora ? `, ${a.hora}` : ''}. ${rotuloDaArea(a.area, a.areaOutra)}`,
          paragrafos: [
            [a.profissional ? `Atendimento por ${a.profissional}, registrado por ${a.por}.` : `Atendimento por ${a.por}.`,
             onde ? `${onde}${a.local ? `, em ${a.local}` : ''}.` : (a.local ? `Local: ${a.local}.` : '')]
              .filter(Boolean).join(' '),
            a.relato,
          ],
          itens: a.anexos.length ? a.anexos.map((x) => `Arquivo no registro: ${x.legenda ?? x.nome}`) : undefined,
        };
      }) : [{ titulo: 'Atendimentos', paragrafos: ['Nenhum atendimento registrado no período.'] }],
      geradoPor: eu.fullName, cargo: cargoNoDocumento(eu.role),
      ressalva: 'Documento de acesso restrito à equipe técnica e à coordenação. Os arquivos citados ficam no registro do acolhimento.',
    };
    return { nomeArquivo: nomeDaFolha(f.titulo), conteudoBase64: gerarDocx(f as any, timbreEmBytes()),
             aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, a finalidade e o horário.' };
  }
  if (seg[0] === 'people' && seg[2] === 'technical-sessions' && metodo === 'POST') {
    semearAtendimentos();
    /* O plantão registra o atendimento comportamental (fase 307), como o servidor. */
    if (!podeRegistrarAtendimento(eu.role, b.area)) {
      if (QUEM_REGISTRA_COMPORTAMENTAL.includes(eu.role)) {
        return new Recusa(403, 'Pelo plantão se registra o atendimento comportamental da casa. Os outros atendimentos são da equipe técnica ou da coordenação.');
      }
      return new Recusa(403, 'O atendimento é registrado pela equipe técnica ou pela coordenação.');
    }
    if (!AREAS_DO_ATENDIMENTO.some((a) => a.cod === b.area)) {
      return new Recusa(400, 'Diga a área do atendimento: psicologia, psicopedagogia, Assistência Social, pedagogia ou outra.');
    }
    if (b.ondeFoi && !ONDE_FOI_O_ATENDIMENTO.some((o) => o.cod === b.ondeFoi)) {
      return new Recusa(400, 'Diga se o atendimento foi interno, na casa, ou externo, fora dela.');
    }
    if (b.area === 'outra' && String(b.areaOutra ?? '').trim().length < 3) {
      return new Recusa(400, 'Escreva qual é a área do atendimento.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.dia ?? ''))) return new Recusa(400, 'Diga o dia do atendimento.');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(b.hora ?? ''))) return new Recusa(400, 'Diga a hora do atendimento.');
    if (String(b.dia) > HOJE) return new Recusa(400, 'O dia do atendimento ainda não chegou.');
    const relato = String(b.relato ?? '').trim();
    if (relato.length < 10) return new Recusa(400, 'Escreva o que foi trabalhado no atendimento.');
    /* A forma e as outras crianças da casa (fase 309), como o servidor. */
    const forma = b.forma ? String(b.forma) : null;
    if (forma && !FORMAS_DO_ATENDIMENTO.some((f) => f.cod === forma)) {
      return new Recusa(400, 'Diga a forma do atendimento: individual, familiar ou coletivo.');
    }
    const juntas: string[] = [...new Set<string>((Array.isArray(b.participantes) ? b.participantes : []).map((x: unknown) => String(x)))]
      .filter((x) => x !== seg[1]);
    if (juntas.length && forma !== 'coletivo' && forma !== 'familiar') {
      return new Recusa(400, 'Atendimento individual é de uma criança só. Para mais de uma, escolha coletivo ou familiar.');
    }
    if (forma === 'coletivo' && !juntas.length) {
      return new Recusa(400, 'O atendimento coletivo leva ao menos mais uma criança da casa.');
    }
    if (juntas.length > MAXIMO_DE_PARTICIPANTES) {
      return new Recusa(400, `Um atendimento em grupo leva até ${MAXIMO_DE_PARTICIPANTES + 1} crianças.`);
    }
    if (juntas.some((x) => !todosKids().some((k) => k.id === x))) {
      return new Recusa(400, 'O atendimento em grupo é com crianças da mesma casa. Confira quem participou.');
    }
    const lista = Array.isArray(b.anexos) ? b.anexos : [];
    if (lista.length > MAXIMO_DE_ANEXOS_DO_ATENDIMENTO) {
      return new Recusa(400, `Um atendimento leva até ${MAXIMO_DE_ANEXOS_DO_ATENDIMENTO} arquivos. O resto vai num complemento.`);
    }
    const anexos: AtendimentoMock["anexos"] = [];
    for (const a of lista) {
      const dataUrl = String(a.conteudo ?? '').startsWith('data:') ? String(a.conteudo)
        : `data:application/octet-stream;base64,${a.conteudo ?? ''}`;
      const tipo = tipoDoDataUrl(dataUrl);
      if (!tipo) return new Recusa(400, 'O atendimento recebe foto ou PDF.');
      anexos.push({ id: uid(), nome: String(a.nomeArquivo ?? 'arquivo'), tipo,
        tamanho: Math.round(dataUrl.length * 0.75), legenda: a.legenda ? String(a.legenda) : null,
        conteudo: `data:${tipo};base64,${dataUrl.split(',')[1] ?? ''}` });
    }
    const grupo = juntas.length ? uid() : null;
    const ids = [String(seg[1]), ...juntas].map((pessoa) => {
      const id = uid();
      ATENDIMENTOS_TECNICOS.unshift({ id, personId: pessoa, area: String(b.area),
        areaOutra: b.area === 'outra' ? String(b.areaOutra).trim() : null, dia: String(b.dia), hora: String(b.hora), relato,
        registradoEm: new Date().toISOString(), por: eu.fullName,
        anexos: anexos.map((a) => ({ ...a, id: uid() })), criadoPorEmail: eu.id,
        ondeFoi: b.ondeFoi ? String(b.ondeFoi) : null, local: String(b.local ?? '').trim() || null,
        profissional: String(b.profissional ?? '').trim() || null, forma, grupo });
      return id;
    });
    const id = ids[0];
    if (ids.length > 1) {
      return { id, ids, aviso: `Atendimento registrado no perfil de cada uma das ${ids.length} crianças`
        + (anexos.length ? ', com os arquivos.' : '.') };
    }
    return { id, aviso: anexos.length
      ? 'Atendimento registrado, com os arquivos. Aparece no perfil para a equipe técnica e a coordenação.'
      : 'Atendimento registrado. Aparece no perfil para a equipe técnica e a coordenação.' };
  }
  if (seg[0] === 'people' && seg[2] === 'correcoes' && metodo === 'GET') {
    return CORRECOES.filter((c) => c.personId === seg[1]);
  }
  /* O que o perfil dizia antes (§6.4, migração 0850). Lê quem alcança a
     criança — inclusive o educador, que é quem age sobre o texto novo. */
  if (seg[0] === 'people' && seg[2] === 'detalhe-historico' && metodo === 'GET') {
    return ALTERACOES.filter((a) => a.personId === seg[1]);
  }
  /*
   * A FICHA DE ENTRADA (fase 116).
   *
   * Antes do ramo `:id`, como o judicial. O `motivoProvisorio` sai SÓ para
   * quem abre a área restrita — o servidor decide igual, e o mock não pode
   * mostrar mais nem menos do que ele (§6.14).
   */
  /*
   * AS IDAS DELA (fase 118). Antes do ramo `:id`, como a ficha de entrada.
   * O servidor devolve a lista inteira, encerradas inclusive — é justamente o
   * histórico que faltava.
   */
  if (seg[0] === 'people' && seg[2] === 'family-stays' && metodo === 'GET') {
    return CONVIVENCIAS.filter((f) => f.personId === seg[1])
      .slice().reverse()
      .map((f) => ({
        id: f.id, comQuem: f.comQuem, vinculo: f.vinculo, finalidade: f.finalidade,
        saiuEm: f.saiuEm, retornoPrevisto: f.retornoPrevisto,
        voltouEm: f.voltouEm ?? null,
        status: f.status ?? 'em_andamento',
        comoChegou: f.comoChegou ?? null, trouxeDeCasa: f.trouxe ?? null,
        liberou: 'Equipe técnica', recebeu: f.recebidaPor ?? null,
        /* Junto, numa consulta só, como o servidor (fase 122): a alternativa
           era a tela pedir um por saída, e o perfil de quem passou oito fins de
           semana com a avó faria nove chamadas para desenhar um bloco. */
        relatos: RELATOS_DA_CONVIVENCIA.filter((n) => n.saidaId === f.id)
          .map((n) => ({ id: n.id, relato: n.relato, houveAlteracao: n.houveAlteracao,
                         por: n.por, quando: n.quando })),
      }));
  }
  if (seg[0] === 'people' && seg[2] === 'admission' && metodo === 'GET') {
    const a = ACOLHIMENTOS[seg[1]];
    if (!a) return new Recusa(404, 'Cadastro de acolhimento não encontrado.');
    const { motivoProvisorio, ...resto } = a;
    return ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)
      ? a : resto;
  }
  if (seg[0] === 'people' && seg[2] === 'judicial' && metodo === 'PATCH') {
    const k = kid(seg[1]);
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Somente equipe técnica e coordenação atualizam a área judicial.');
    }
    if (!k?.judicial) return new Recusa(404, 'Não encontrado.');
    // A atualização vale para o acolhimento EM CURSO; o motivo e a medida são
    // do episódio e não se editam por aqui.
    for (const campo of ['vara', 'processo', 'guia', 'situacao', 'observacoes']) {
      if (b[campo] !== undefined) JUDICIAL_EXTRA[campo] = b[campo] ? String(b[campo]) : null;
    }
    return { atualizado: true };
  }
  /* O prazo da reavaliação (fase 269), pela mesma regra do servidor: o último
     relatório de reavaliação do dossiê, ou o dia do ingresso. Área restrita. */
  if (seg[0] === 'people' && seg[2] === 'reavaliacao' && metodo === 'GET') {
    const k = kid(seg[1]);
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'O prazo da reavaliação fica na área restrita, da equipe técnica e da coordenação.');
    }
    if (!k) return new Recusa(404, 'Não há acolhimento em curso para esta criança.');
    semearDossie();
    const desde = ACOLHIMENTOS[k.id]?.ingressoEm
      ?? k.episodios?.find((e) => e.status === 'ativo')?.started_at?.slice(0, 10) ?? diasAtras(40);
    const ultimo = DOSSIE_DOCS.filter((d) => d.personId === k.id && d.chave === 'relatorio_reavaliacao')
      .map((d) => d.emitidoEm ?? d.anexadoEm.slice(0, 10)).sort().pop() ?? null;
    return prazoDaReavaliacao(desde, ultimo, diasAtras(0));
  }
  if (seg[0] === 'people' && seg[2] === 'judicial') {
    const k = kid(seg[1]);
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Seu cargo não tem acesso a este conteúdo.');
    }
    if (!k?.judicial) return new Recusa(404, 'Não encontrado.');
    return { ...k.judicial, situacao: 'Em acompanhamento', observacoes: null,
             ...JUDICIAL_EXTRA };
  }
  /* ATUALIZAR O QUE É DESCRIÇÃO (§6.4). Vem ANTES do ramo de leitura, que casa
     com o mesmo caminho: o verbo é o que separa os dois. Não pede motivo — o
     que fica é o rastro do que estava escrito antes. */
  /*
   * OS ANIVERSÁRIOS ANTES DO PERFIL (fase 98).
   *
   * `/people/birthdays` tem de ser lido ANTES de `/people/:id`, senão
   * "birthdays" é tratado como id de criança e a rota nunca chega aqui — foi o
   * que aconteceu: a faixa do Dia nascia vazia e nada acusava, porque o Dia
   * engole o erro de propósito (a festa não pode derrubar o turno).
   */
  if (rota.startsWith('/people/birthdays') && metodo === 'GET') {
    const dias = Math.min(Math.max(Number(q.get('dias') ?? 7), 0), 366);
    return { dias, aniversariantes: aniversariantes(dias) };
  }

  if (seg[0] === 'people' && seg[1] === 'birthdays' && seg[3] === 'ack' && metodo === 'POST') {
    const k = todosKids().find((x) => x.id === seg[2]);
    if (!k) return new Recusa(404, 'Criança não encontrada, sem data de nascimento, ou fora do seu alcance.');
    CIENTES[k.id] = { por: eu.fullName, em: new Date().toISOString() };
    return { ok: true, aviso: `Ciente do aniversário de ${k.nome}. A casa para de ser avisada.` };
  }
  if (seg[0] === 'people' && seg.length === 2 && metodo === 'PATCH') {
    const k = kid(seg[1]);
    if (!k) return new Recusa(404, 'Perfil não encontrado, ou fora do seu alcance.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Educadores não alteram dados estruturais do perfil.');
    }
    const atual = detalheDe(k);
    let n = 0;
    for (const campo of Object.keys(ROTULO_DETALHE)) {
      if (b[campo] === undefined) continue;
      const novo = String(b[campo] ?? '').trim() || null;
      if (novo === atual[campo]) continue;   // campo que não mudou não vira linha
      ALTERACOES.unshift({ id: uid(), personId: k.id, campo: ROTULO_DETALHE[campo],
        antes: atual[campo], depois: novo, por: eu.fullName,
        quando: new Date().toISOString() });
      DETALHE[k.id] = { ...(DETALHE[k.id] ?? {}), [campo]: novo };
      n += 1;
    }
    if (n === 0) {
      return { ok: true, alterado: 0,
        aviso: 'Nada mudou: o que você enviou é igual ao que já estava.' };
    }
    return { ok: true, alterado: n,
      aviso: `${quantos(n, 'campo atualizado', 'campos atualizados')}. O que estava antes continua registrado, com o seu `
        + 'nome e o horário, e aparece no perfil para quem cuida da criança.' };
  }
  /* ALERGIA, CONDIÇÃO E RESTRIÇÃO (fase 166), com as regras do servidor. */
  if (seg[0] === 'people' && (seg[2] === 'health-conditions' || seg[2] === 'food-restrictions')
      && seg.length === 3 && metodo === 'POST') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Alergias, condições de saúde e restrições alimentares são registradas pela '
        + 'Enfermagem, pela equipe técnica e pela coordenação.');
    }
    const k = kid(seg[1]);
    if (!k) return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    if (seg[2] === 'health-conditions') {
      if (!['alergia', 'intolerancia', 'condicao'].includes(String(b.tipo))) {
        return new Recusa(400, 'Diga se é alergia, intolerância ou outra condição de saúde.');
      }
      const desc = String(b.descricao ?? '').trim();
      if (desc.length < 3) return new Recusa(400, 'Escreva a que a criança é alérgica, ou qual é a condição.');
      const rotulo = b.tipo === 'alergia' ? `Alergia a ${desc}` : b.tipo === 'intolerancia' ? `Intolerância a ${desc}` : desc;
      k.condicoesExtras = [...(k.condicoesExtras ?? []), { id: uid(), kind: b.tipo, description: desc, rotulo,
        severity: b.gravidade || null, essential_alert: !!b.alertaEssencial, source: null, review_on: null }];
      return { ok: true, aviso: 'Registrado. Aparece no perfil e no resumo de saúde.' };
    }
    const rest = String(b.restricao ?? '').trim();
    if (rest.length < 2) return new Recusa(400, 'Escreva o que a criança não pode comer.');
    k.restricoesExtras = [...(k.restricoesExtras ?? []), { id: uid(), restriction: rest,
      substitution: b.substituicao || null, guidance: b.orientacao || null, review_on: null }];
    return { ok: true, aviso: 'Registrado. A restrição aparece na chamada do almoço e na folha da cozinha.' };
  }
  if (seg[0] === 'people' && (seg[1] === 'health-conditions' || seg[1] === 'food-restrictions')
      && seg[3] === 'end' && metodo === 'POST') {
    if (String(b.motivo ?? '').trim().length < 5) return new Recusa(400, 'Escreva por que isto deixou de valer.');
    for (const k of todosKids()) {
      if (seg[1] === 'health-conditions') {
        if (seg[2] === `h1-${k.id}`) { k.alerta = undefined; return { ok: true, aviso: 'Encerrado. O registro continua no histórico, com o motivo.' }; }
        const antes = (k.condicoesExtras ?? []).length;
        k.condicoesExtras = (k.condicoesExtras ?? []).filter((c: any) => c.id !== seg[2]);
        if (k.condicoesExtras.length < antes) return { ok: true, aviso: 'Encerrado. O registro continua no histórico, com o motivo.' };
      } else {
        if (seg[2] === `r1-${k.id}`) { k.restricao = undefined; return { ok: true, aviso: 'Encerrado. O registro continua no histórico, com o motivo.' }; }
        const antes = (k.restricoesExtras ?? []).length;
        k.restricoesExtras = (k.restricoesExtras ?? []).filter((c: any) => c.id !== seg[2]);
        if (k.restricoesExtras.length < antes) return { ok: true, aviso: 'Encerrado. O registro continua no histórico, com o motivo.' };
      }
    }
    return new Recusa(404, 'Registro não encontrado, ou já encerrado.');
  }

  if (rota === '/nursing/hospitalizations/kinds') {
    return {
      tiposDeNota: TIPOS_DE_NOTA_INT,
      categoriasDoAnexo: CATEGORIAS_DO_ANEXO_INT,
      desfechos: [
        { cod: 'alta', label: 'Alta — volta para a casa' },
        { cod: 'transferencia_hospitalar', label: 'Transferência para outro hospital' },
        { cod: 'obito', label: 'Óbito' },
      ],
      nota: 'O relato diário não é obrigatório e não vira pendência de ninguém. '
        + 'Ele existe porque a equipe visita todo dia, e o que foi visto lá se perde '
        + 'se não for escrito no mesmo dia.',
    };
  }

  if (rota === '/nursing/hospitalizations' || rota.startsWith('/nursing/hospitalizations?')) {
    if (metodo === 'GET') {
      if (!QUEM_VE_INT.includes(eu.role)
          && !INTERNACOES.some((i) => i.acompanhantes.some((a: any) => a.quem === eu.fullName))) {
        return new Recusa(403, 'A internação não é do educador social.');
      }
      const todas = q.get('encerradas') === '1';
      return INTERNACOES.filter((i) => todas || i.status === 'em_andamento').map(resumoInternacao);
    }
    if (metodo === 'POST') {
      if (!QUEM_ABRE_INT.includes(eu.role)) {
        return new Recusa(403,
          'Abrir e encerrar internação é da equipe técnica e da coordenação.');
      }
      if (!String(b.hospital ?? '').trim()) {
        return new Recusa(400, 'Escreva em que hospital a criança está.');
      }
      if (String(b.motivo ?? '').trim().length < 10) {
        return new Recusa(400,
          'Escreva por que a criança foi internada. Quem ler daqui a um ano precisa '
          + 'saber o que aconteceu. "internação" não explica nada.');
      }
      if (estaInternado(String(b.personId))) {
        return new Recusa(400,
          'Esta criança já tem uma internação aberta. Encerre a anterior antes.');
      }
      INTERNACOES.unshift({
        id: `int-${proximaInternacao++}`, acolhidoId: String(b.personId),
        hospital: String(b.hospital).trim(), motivo: String(b.motivo).trim(),
        desde: b.desde ? String(b.desde) : new Date().toISOString(), ate: null, status: 'em_andamento', desfecho: null,
        abertaPor: eu.fullName, encerradaPor: null, observacaoDoDesfecho: null,
        diario: [], medicacaoNoHospital: [], acompanhantes: [],
      });
      return {
        id: INTERNACOES[0].id,
        aviso: 'Internação aberta. A criança sai da chamada e da grade de medicação da '
          + 'casa enquanto estiver internada, e continua ocupando a vaga. As doses que '
          + 'estavam previstas não foram apagadas nem marcadas como não administradas — '
          + 'o sistema não conclui o que não viu.',
      };
    }
  }

  /* Tirar a autorização de ler o diário (fase 372), com o motivo; a linha continua. */
  if (seg[0] === 'nursing' && seg[1] === 'hospitalizations' && seg[2] === 'leitores' && seg[4] === 'tirar'
      && metodo === 'POST') {
    if (!QUEM_ABRE_INT.includes(eu.role)) {
      return new Recusa(403, 'Tirar a leitura do diário é da equipe técnica e da coordenação.');
    }
    const l = INTERNACOES.flatMap((x: any) => x.leitoresDoDiario ?? []).find((x: any) => x.id === seg[3] && !x.tirouEm);
    if (!l) return new Recusa(404, 'Internação não encontrada, ou fora do seu alcance.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 5) return new Recusa(400, 'Escreva o motivo, com pelo menos 5 letras.');
    if (motivo.length > 300) return new Recusa(400, 'O motivo passa de 300 letras. Escreva mais curto.');
    Object.assign(l, { tirouPor: eu.fullName, tirouEm: new Date().toISOString(), motivo });
    return { ok: true };
  }

  if (seg[0] === 'nursing' && seg[1] === 'hospitalizations' && seg.length >= 3) {
    const i = INTERNACOES.find((x) => x.id === seg[2]);
    if (!i) return new Recusa(404, 'Internação não encontrada, ou fora do seu alcance.');
    const souAcompanhante = i.acompanhantes.some((a: any) => a.quem === eu.fullName);
    /* O acompanhante grava só no período dele (fase 375, nursing/1795); depois, só lê. */
    const meusPeriodos = i.acompanhantes.filter((a: any) => a.quem === eu.fullName);
    const acompanhoAgora = meusPeriodos.some((a: any) => (!a.de || a.de <= HOJE) && (!a.ate || a.ate > HOJE));
    const podeEscrever = QUEM_VE_INT.includes(eu.role) || acompanhoAgora;
    /* O educador autorizado lê o diário desta internação, sem escrever nele (fase 372). */
    const autorizado = eu.role === 'educador'
      && (i.leitoresDoDiario ?? []).some((l: any) => l.userId === eu.id && !l.tirouEm);
    if (seg[3] === 'leitores' && seg.length === 4 && metodo === 'POST') {
      if (!QUEM_ABRE_INT.includes(eu.role)) {
        return new Recusa(403, 'Autorizar a leitura do diário é da equipe técnica e da coordenação.');
      }
      const alvo = EQUIPE_CASA.find((m) => m.id === b.userId);
      if (!alvo || alvo.cargo !== 'educador' || DESATIVADOS.has(alvo.id)) {
        return new Recusa(400, 'A autorização do diário é para educador da casa, com a conta ativa.');
      }
      i.leitoresDoDiario = i.leitoresDoDiario ?? [];
      const ja = i.leitoresDoDiario.find((l: any) => l.userId === alvo.id && !l.tirouEm);
      if (ja) return { id: ja.id, ok: true };
      const novo = { id: `leitor-${uid()}`, userId: alvo.id, quem: alvo.nome, autorizou: eu.fullName,
                     em: new Date().toISOString(), tirouPor: null, tirouEm: null, motivo: null };
      i.leitoresDoDiario.unshift(novo);
      return { id: novo.id, ok: true };
    }
    /* O educador lê a internação da casa, sem o diário (fase 369, 1773). */
    if (seg.length === 3 && metodo === 'GET' && eu.role === 'educador' && !souAcompanhante && !autorizado) {
      return { ...resumoInternacao(i), observacaoDoDesfecho: i.observacaoDoDesfecho,
               encerradaPor: i.encerradaPor, leODiario: false, podeEscrever: false,
               diario: [], medicacaoNoHospital: [], acompanhantes: [] };
    }
    if (!QUEM_VE_INT.includes(eu.role) && !souAcompanhante && !(autorizado && metodo === 'GET')) {
      return new Recusa(403, 'A internação não é do educador social.');
    }
    if (metodo !== 'GET' && (seg[3] === 'notes' || seg[3] === 'medications') && !podeEscrever) {
      const ate = meusPeriodos.map((a: any) => a.ate).filter(Boolean).sort().pop();
      return new Recusa(403, ate && !autorizado
        ? `O seu acompanhamento desta internação terminou em ${ate.split('-').reverse().join('/')}. `
          + 'Você continua lendo o diário; quem registra agora é quem acompanha, a Enfermagem, '
          + 'a equipe técnica, os líderes e a coordenação.'
        : 'Este registro é de quem acompanha a internação, da equipe técnica, do líder, da Enfermagem e da coordenação.');
    }

    if (seg.length === 3 && metodo === 'GET') {
      return { ...resumoInternacao(i), observacaoDoDesfecho: i.observacaoDoDesfecho,
               encerradaPor: i.encerradaPor, leODiario: true, podeEscrever,
               leitoresDoDiario: (i.leitoresDoDiario ?? []).filter((l: any) => !autorizado || l.userId === eu.id),
               diario: i.diario.map((n: any) => ({
                 ...n, anexos: anexosDaNotaInt(n).map(({ conteudo: _c, ...a }: any) => a) })),
               medicacaoNoHospital: i.medicacaoNoHospital, acompanhantes: i.acompanhantes };
    }
    if (seg[3] === 'notes' && metodo === 'POST') {
      if (!String(b.texto ?? '').trim()) {
        return new Recusa(400,
          'Escreva o que aconteceu. O anexo sozinho, daqui a um ano, não diz o que foi feito.');
      }
      const tipo = String(b.tipo ?? 'relato');
      /* Até dez anexos por registro (fase 233); o anexo único de antes é a lista de um. */
      const lista: any[] = (Array.isArray(b.anexos) && b.anexos.length ? b.anexos
        : b.conteudo ? [{ conteudo: b.conteudo, nomeArquivo: b.nomeArquivo, categoria: b.categoria }] : [])
        .map((a: any) => ({ ...a, categoria: a?.categoria ?? b.categoria }));
      const recusa = recusaDosAnexos(lista.map((a) => bytesDoBase64(String(a.conteudo ?? ''))));
      if (recusa) return new Recusa(400, recusa);
      if (lista.some((a) => !CATEGORIAS_DO_ANEXO_INT.some((c) => c.cod === a.categoria))) {
        return new Recusa(400, 'Diga que documento é o anexo: receita, atestado, relatório médico, '
          + 'exame, encaminhamento, foto de documento ou outro.');
      }
      if (new Set(lista.map((a) => a.conteudo)).size < lista.length) {
        return new Recusa(409, 'O mesmo arquivo está duas vezes nesta mensagem. Tire uma das cópias.');
      }
      /* O mesmo arquivo duas vezes é recusado, como no servidor (1622). */
      const repetido = i.diario.find((n: any) => anexosDaNotaInt(n).some((x: any) => lista.some((a) => a.conteudo === x.conteudo)));
      if (repetido) {
        return new Recusa(409, `Este mesmo arquivo já foi anexado a esta internação, no registro de `
          + `${String(repetido.dia).split('-').reverse().join('/')}, por ${repetido.por}. Não é preciso enviar de novo.`);
      }
      const idNota = `nota-${i.diario.length + 1}`;
      const anexos = lista.map((a, k) => {
        const cod = a.categoria;
        return { id: `${idNota}-anexo-${k + 1}`, nome: a.nomeArquivo || `anexo-${k + 1}`,
                 tipo: String(a.conteudo).startsWith('JVBER') ? 'application/pdf' : 'image/jpeg',
                 categoria: cod, categoriaRotulo: CATEGORIAS_DO_ANEXO_INT.find((c) => c.cod === cod)?.label ?? null,
                 conteudo: a.conteudo };
      });
      const primeiro = anexos[0];
      i.diario.unshift({
        id: idNota, dia: HOJE, tipo,
        tipoRotulo: TIPOS_DE_NOTA_INT.find((t) => t.cod === tipo)?.label ?? tipo,
        texto: String(b.texto).trim(), temAnexo: !!primeiro, anexos,
        nomeDoArquivo: primeiro?.nome ?? null, por: eu.fullName, cargo: eu.role,
        categoria: primeiro?.categoria ?? null, categoriaRotulo: primeiro?.categoriaRotulo ?? null,
        tipoDoArquivo: primeiro?.tipo ?? null,
        em: new Date().toISOString(),
      });
      return { ok: true, id: idNota, anexos: anexos.length };
    }
    if (seg[3] === 'notes' && (seg[5] === 'anexo' || seg[5] === 'anexos') && metodo === 'GET') {
      const n = i.diario.find((x: any) => x.id === seg[4]);
      const lista = n ? anexosDaNotaInt(n) : [];
      const a = seg[5] === 'anexos' ? lista.find((x: any) => x.id === seg[6]) : lista[0];
      if (!a) return new Recusa(404, 'Este registro não tem anexo.');
      /* O que foi anexado nesta sessão volta como entrou; o que não tem conteúdo
         guardado volta como PDF fictício. */
      return { nome: a.nome ?? 'documento.pdf', tipo: a.tipo ?? 'application/pdf',
               conteudo: a.conteudo ?? btoa('%PDF-1.7 documento do hospital, fictício') };
    }
    if ((seg[3] === 'folha' && metodo === 'GET') || (seg[3] === 'export' && metodo === 'POST')) {
      if (!QUEM_BAIXA_INT.includes(eu.role)) {
        return new Recusa(403, 'O relatório da internação é baixado pela equipe técnica, pela '
          + 'coordenação e pelos líderes. Quem acompanha a internação consulta o diário na tela.');
      }
      const f = folhaDaInternacaoMock(i, eu);
      if (seg[3] === 'folha') return f;
      if (String(b.finalidade ?? '').trim().length < 10) {
        return new Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
      }
      return { nomeArquivo: nomeDaFolha(f.titulo), conteudoBase64: gerarDocx(f as any, timbreEmBytes()),
               aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, a '
                 + 'finalidade e o horário. No sistema de verdade, as imagens e as páginas dos PDFs '
                 + 'anexados entram dentro do documento.' };
    }

    if (seg[3] === 'medications' && metodo === 'POST') {
      if (!String(b.medicamento ?? '').trim()) {
        return new Recusa(400, 'Escreva qual medicamento o hospital administrou.');
      }
      i.medicacaoNoHospital.unshift({
        id: `intmed-${i.medicacaoNoHospital.length + 1}`, quando: new Date().toISOString(),
        medicamento: String(b.medicamento).trim(), dose: b.dose || null, via: b.via || null,
        observacao: b.observacao || null,
        /* A origem vai SEMPRE escrita, como no servidor. */
        origem: 'Administrada pelo hospital', registradoPor: eu.fullName,
      });
      return { ok: true,
        aviso: 'Registrado como administrado PELO HOSPITAL. Ele entra no histórico de '
          + 'saúde da criança com essa origem, e não na grade da casa.' };
    }
    if (seg[3] === 'companion' && metodo === 'POST') {
      if (!QUEM_ABRE_INT.includes(eu.role)) {
        return new Recusa(403, 'Designar acompanhante é da equipe técnica e da coordenação.');
      }
      const escolhido = EQUIPE_CASA.find((m: any) => m.id === b.userId);
      if (escolhido && !acompanhaCrianca(escolhido.cargo)) return new Recusa(400, FRASE_NAO_ACOMPANHA);
      for (const a of i.acompanhantes) if (!a.ate) a.ate = HOJE;
      /* A tela manda `userId`; o mock traduz para o nome, como o servidor faz
       * com `app_user_display_name`. */
      i.acompanhantes.unshift({
        id: `acomp-${i.acompanhantes.length + 1}`,
        quem: escolhido?.nome ?? String(b.quem ?? 'Educador'), de: HOJE, ate: null,
        observacao: b.observacao || null, designadoPor: eu.fullName,
      });
      return { ok: true };
    }
    if (seg[3] === 'close' && metodo === 'POST') {
      if (!QUEM_ABRE_INT.includes(eu.role)) {
        return new Recusa(403,
          'Abrir e encerrar internação é da equipe técnica e da coordenação.');
      }
      if (!['alta', 'transferencia_hospitalar', 'obito'].includes(String(b.desfecho))) {
        return new Recusa(400, 'Informe como a internação terminou.');
      }
      i.status = 'encerrada';
      /* A alta fecha o período de quem acompanhava (fase 376, nursing/1800). */
      for (const a of i.acompanhantes) if (!a.ate || a.ate > HOJE) a.ate = (a.de && a.de > HOJE) ? a.de : HOJE;
      i.ate = b.ate ? String(b.ate) : new Date().toISOString();
      i.desfecho = String(b.desfecho);
      i.observacaoDoDesfecho = b.observacao || null;
      i.encerradaPor = eu.fullName;
      return { ok: true,
        aviso: b.desfecho === 'alta'
          ? 'Internação encerrada. A criança volta à chamada, à grade e à rotina da casa a '
            + 'partir de hoje. Confira com a Enfermagem se a medicação mudou no hospital.'
          : 'Internação encerrada.' };
    }
  }

  if (rota === '/people/contacts/kinds') {
    return {
      /* A mesma lista do servidor (fase 330): o vínculo no gênero da pessoa. */
      vinculos: VINCULOS_DO_CONTATO,
      /* Os dias e a nota da visita, como o servidor os manda (1500, regra 14). A
         lista vem do MESMO vocabulário do backend, e não de uma cópia: a
         numeração da semana errada aqui faria a demonstração ensinar terça no
         lugar de quarta. */
      dias: DIAS_DA_SEMANA,
      notaDaVisita: 'O dia e a hora são deste visitante, e não da casa: a avó que vem de '
        + 'ônibus vem no sábado de manhã, e o padrinho que trabalha vem à noite. Sai '
        + 'impresso na folha da guarita — quem está no portão às 21h de uma terça precisa '
        + 'dele para não ter de escolher entre barrar um familiar autorizado e deixar '
        + 'entrar quem não é da hora.',
      nota: 'O vínculo diz quem é, não quem vale mais. Contato com aproximação suspensa '
        + 'entra marcado, com o motivo — quem descobre isso às 23h descobre tarde.',
    };
  }

  /* ------- O que o plantão vê no perfil (fase 93) — as recusas do servidor ------- */
  if (rota.startsWith('/people/profile-fields') && metodo === 'GET') {
    return {
      podeDecidir: DECIDE_CAMPOS.includes(eu.role),
      campos: CAMPOS_DO_PERFIL.map((c) => {
        const d = CAMPOS_DESLIGADOS[c.code];
        return { ...c, visivel: !d, decisao: d ?? null };
      }),
      foraDoAlcance: FORA_DO_ALCANCE,
    };
  }
  if (rota === '/people/profile-fields' && metodo === 'POST') {
    if (!DECIDE_CAMPOS.includes(eu.role)) {
      return new Recusa(403, 'Ligar e desligar campos do perfil é da coordenação da casa.');
    }
    const campo = CAMPOS_DO_PERFIL.find((c) => c.code === b.campo);
    if (!campo) {
      return new Recusa(400, 'Este campo não está na lista do que pode ser ligado e desligado. '
        + `A lista é fechada: ${CAMPOS_DO_PERFIL.map((c) => c.rotulo).join(', ')}.`);
    }
    if (typeof b.visivel !== 'boolean') return new Recusa(400, 'Diga se o campo fica à vista do plantão ou não.');
    const motivo = String(b.motivo ?? '').trim();
    if (!b.visivel && motivo.length < 15) {
      return new Recusa(400, 'Escreva por que este campo sai da vista do plantão. Quem estiver com a criança '
        + 'vai ler este motivo quando procurar o dado.');
    }
    if (b.visivel) delete CAMPOS_DESLIGADOS[campo.code];
    else CAMPOS_DESLIGADOS[campo.code] = { por: eu.fullName, em: new Date().toISOString(), motivo };
    return { ok: true, aviso: b.visivel
      ? `${campo.rotulo}: à vista do plantão de novo.`
      : `${campo.rotulo}: fora da vista do plantão. Quem procurar o dado vai ler que a coordenação `
        + 'desligou, e o motivo — o campo não some sem explicação.' };
  }

  /* ---------------- As visitas (fase 160) — o portão e o perfil, com as recusas do servidor ---------------- */
  /* ---------------- O portão das oito casas (fase 354) ---------------- */
  /* Quem define o limite (06/12): a gestão e a Subgerência, a coordenação da casa (cada cópia é uma
     casa, e a coordenação de uma casa só pede à dela) e o líder da portaria. */
  const defineLimite = () => eu.role === 'gestor_geral' || eu.role === 'coordenador'
    || (eu.role === 'portaria' && LIDER_DA_PORTARIA.has(eu.id) && !DESATIVADOS.has(eu.id));
  if (rota === '/people/portaria/casas' && metodo === 'GET') {
    const registra = REGISTRA_VISITA.includes(eu.role);
    if (registra) { semearVisitas(); semearEsperas(); }
    const lim = limiteDeVisitas();
    const naHora = registra ? entradasNestaHora() : 0;
    const hoje = diaDaInstituicao(new Date().toISOString());
    return {
      podeDefinirLimite: registra && defineLimite(),
      podeRegistrarDesfecho: REGISTRA_O_DESFECHO.includes(eu.role),
      podeVerMetricas: LE_METRICAS_DE_VISITA.includes(eu.role),
      podeDecidirEspera: DECIDE_A_ESPERA.includes(eu.role),
      casas: registra ? [{
        id: CASA.id, codigo: CASA.code, nome: CASA.name, limitePorHora: lim, entradasNaHora: naHora,
        naCasaAgora: VISITAS.filter((v) => !v.saiu).length,
        aguardando: ESPERAS.filter((w) => !w.desfecho).length,
        visitasHoje: VISITAS.filter((v) => diaDaInstituicao(v.entrou) === hoje).length,
        horaCheia: lim !== null && naHora >= lim, podeDefinirLimite: defineLimite(),
      }] : [],
    };
  }
  if (rota === '/people/portaria/esperas' && metodo === 'GET') {
    if (!REGISTRA_VISITA.includes(eu.role)) return [];
    semearEsperas();
    return ESPERAS.filter((w) => !w.desfecho).map((w) => {
      const c = acharContato(w.contatoId); const k = todosKids().find((x) => x.id === w.kidId);
      return { id: w.id, casaId: CASA.id, visitante: (c as any)?.nomeSocial || c?.nome || 'Visitante',
        acolhido: k?.nome ?? '', chegouEm: w.chegou, nota: w.nota, decisao: w.decisao,
        decididoEm: w.decidiu, decididoPor: w.decididoPor, notaDaCasa: w.notaDaCasa };
    });
  }
  if (rota === '/people/portaria/visitas-do-dia' && metodo === 'GET') {
    if (!REGISTRA_VISITA.includes(eu.role)) return new Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    semearVisitas(); semearEsperas();
    const dia = q.get('dia') || diaDaInstituicao(new Date().toISOString());
    return VISITAS.filter((v) => diaDaInstituicao(v.entrou) === dia && Date.parse(v.entrou) <= Date.now())
      .sort((x, y) => y.entrou.localeCompare(x.entrou)).map((v) => {
        const c = acharContato(v.contatoId); const k = todosKids().find((x) => x.id === v.kidId);
        return { id: v.id, visitante: (c as any)?.nomeSocial || c?.nome || 'Visitante',
          /* De quem hoje não pode entrar, a portaria não lê a criança (revisões da 356). */
          acolhido: eu.role === 'portaria' && impedido(c) ? null : (k?.nome ?? ''),
          entrouEm: v.entrou, saiuEm: v.saiu,
          minutos: Math.round(((v.saiu ? Date.parse(v.saiu) : Date.now()) - Date.parse(v.entrou)) / 60000),
          ...(() => {
            /* A portaria lê só a observação que a portaria escreveu (decisão de 06/12). */
            const daPortaria = (cargo: string | null | undefined, nome: string | null) =>
              cargo ? cargo === 'portaria' : nome === 'Paulo Brandão';
            const souPortaria = eu.role === 'portaria';
            const ent = v.nota ?? null; const sai = (v as any).notaSaida ?? null;
            const escondeEnt = souPortaria && !!ent && !daPortaria(v.porCargo, v.por);
            const escondeSai = souPortaria && !!sai && !daPortaria(v.saidaCargo, v.saidaPor);
            return { notaEntrada: escondeEnt ? null : ent, notaSaida: escondeSai ? null : sai,
              notaEntradaDaCasa: escondeEnt, notaSaidaDaCasa: escondeSai };
          })(),
          excecao: !!v.excecao,
          pelaEspera: ESPERAS.some((w) => w.visitaId === v.id) };
      });
  }
  if (rota === '/people/portaria/esperas' && metodo === 'POST') {
    const c = REGISTRA_VISITA.includes(eu.role) ? acharContato(String(b.contatoId ?? '')) : null;
    if (!c || !c.autorizadoAVisitar) return new Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    if (impedido(c)) return new Recusa(403, NAO_PODE_ENTRAR);
    if (String(b.documento ?? '').trim().length < 2) {
      return new Recusa(400, 'Diga qual documento foi conferido no portão (ex.: RG, CPF).');
    }
    if (String(b.documento).trim().length > 60) {
      return new Recusa(400, 'O documento conferido passa do tamanho. Escreva só o tipo e o número.');
    }
    if (String(b.nota ?? '').trim().length > 500) return new Recusa(400, MUITO_LONGO_NO_PORTAO);
    if (VISITAS.some((v) => v.contatoId === c.id && !v.saiu)) {
      return new Recusa(409, 'Este visitante já está com uma visita aberta. Registre a saída antes.');
    }
    semearEsperas();
    if (ESPERAS.some((w) => w.contatoId === c.id && !w.desfecho)) {
      return new Recusa(409, 'Este visitante já está aguardando a casa.');
    }
    const fora = foraDoCombinado(c);
    if (fora) return new Recusa(403, `${fora} A entrada fora do combinado só com exceção da coordenação, da equipe técnica ou do líder.`);
    const lim = limiteDeVisitas();
    if (lim === null || entradasNestaHora() < lim) {
      return new Recusa(409, 'A hora desta casa ainda tem lugar. Registre a entrada.');
    }
    const kidId = todosKids().find((k) => contatosDe(k.id).includes(c))?.id ?? '';
    const w = { id: `esp-${uid()}`, kidId, contatoId: c.id, documento: String(b.documento).trim(),
      nota: String(b.nota ?? '').trim() || null, chegou: new Date().toISOString(), por: eu.fullName, porId: eu.id,
      decisao: null, decidiu: null, decididoPor: null, notaDaCasa: null, desfecho: null, desfechoEm: null, visitaId: null };
    ESPERAS.push(w);
    return { id: w.id, aviso: 'A casa foi avisada. A pessoa aguarda, e a resposta aparece aqui.' };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'esperas' && seg[4] === 'decisao' && metodo === 'POST') {
    semearEsperas();
    const w = REGISTRA_VISITA.includes(eu.role) ? ESPERAS.find((x) => x.id === seg[3]) : undefined;
    if (!w) return new Recusa(404, 'Esta espera não foi encontrada.');
    if (typeof b.liberar !== 'boolean') return new Recusa(400, 'Diga se a visita está liberada ou não.');
    if (!DECIDE_A_ESPERA.includes(eu.role)) return new Recusa(403, 'Quem libera a visita é a equipe da casa.');
    if (w.desfecho) return new Recusa(409, 'Esta espera já terminou.');
    if (w.decisao) return new Recusa(409, 'A casa já respondeu sobre esta espera.');
    if (!esperaDeHoje(w.chegou)) return new Recusa(409, ESPERA_VENCIDA);
    const nota = String(b.nota ?? '').trim();
    if (nota.length > 500) return new Recusa(400, MUITO_LONGO_NO_PORTAO);
    if (!b.liberar && nota.length < 5) {
      return new Recusa(400, 'Para não liberar, escreva o motivo. A portaria vai dizer à pessoa.');
    }
    w.decisao = b.liberar ? 'liberada' : 'nao_liberada'; w.decidiu = new Date().toISOString();
    w.decididoPor = eu.fullName; w.notaDaCasa = nota || null;
    return { ok: true, aviso: b.liberar ? 'Visita liberada. A portaria registra a entrada.'
      : 'Visita não liberada, com o seu motivo. A portaria avisa a pessoa.' };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'esperas' && seg[4] === 'desfecho' && metodo === 'POST') {
    semearEsperas();
    const w = REGISTRA_VISITA.includes(eu.role) ? ESPERAS.find((x) => x.id === seg[3]) : undefined;
    if (!w) return new Recusa(404, 'Esta espera não foi encontrada.');
    if (!REGISTRA_O_DESFECHO.includes(eu.role)) {
      return new Recusa(403, 'Quem registra se a pessoa entrou ou foi embora é a portaria.');
    }
    if (typeof b.entrou !== 'boolean') return new Recusa(400, 'Diga se a pessoa entrou ou foi embora.');
    if (w.desfecho) return new Recusa(409, 'Esta espera já terminou.');
    if (String(b.nota ?? '').trim().length > 500) return new Recusa(400, MUITO_LONGO_NO_PORTAO);
    if (b.entrou && w.decisao !== 'liberada') return new Recusa(403, 'A casa ainda não liberou esta visita.');
    if (b.entrou && !esperaDeHoje(w.chegou)) return new Recusa(409, ESPERA_VENCIDA);
    if (b.entrou) {
      /* O que valia quando a pessoa chegou, conferido de novo na hora de entrar (fase 355). */
      const c = acharContato(w.contatoId);
      if (!c || !c.autorizadoAVisitar) {
        return new Recusa(403, 'A autorização de visita desta pessoa mudou depois que a casa liberou. Fale com a casa.');
      }
      const fora = foraDoCombinado(c);
      if (fora) return new Recusa(403, `${fora} A entrada fora do combinado só com exceção da coordenação, da equipe técnica ou do líder.`);
    }
    w.desfecho = b.entrou ? 'entrou' : 'foi_embora'; w.desfechoEm = new Date().toISOString();
    if (b.entrou) {
      if (VISITAS.some((v) => v.contatoId === w.contatoId && !v.saiu)) {
        w.desfecho = null; w.desfechoEm = null;
        return new Recusa(409, 'Este visitante já está com uma visita aberta. Registre a saída antes.');
      }
      const v = { id: `vis-${uid()}`, kidId: w.kidId, contatoId: w.contatoId, documento: w.documento,
        entrou: w.desfechoEm, saiu: null as string | null, por: eu.fullName, porCargo: eu.role, saidaPor: null as string | null,
        nota: String(b.nota ?? '').trim() || w.nota, excecao: null, corrigida: false };
      VISITAS.push(v); w.visitaId = v.id;
      return { ok: true, visitaId: v.id, aviso: 'Entrada registrada, liberada pela casa.' };
    }
    return { ok: true, visitaId: null, aviso: 'Registrado que a pessoa foi embora.' };
  }
  if (rota === '/people/portaria/limite' && metodo === 'POST') {
    if (!defineLimite()) {
      return new Recusa(403, 'O limite de visitas por hora desta casa é da gestão, da coordenação dela e do líder da portaria.');
    }
    if (b.porHora !== null && b.porHora !== undefined && typeof b.porHora !== 'number') {
      return new Recusa(400, 'O limite vai de 1 a 60 visitas por hora, ou fica sem limite.');
    }
    if (String(b.motivo ?? '').trim().length > 300) return new Recusa(400, MUITO_LONGO_NO_PORTAO);
    const por = b.porHora === null || b.porHora === undefined ? null : Number(b.porHora);
    if (por !== null && (!Number.isInteger(por) || por < 1 || por > 60)) {
      return new Recusa(400, 'O limite vai de 1 a 60 visitas por hora, ou fica sem limite.');
    }
    LIMITES_DE_VISITA.push({ porHora: por, motivo: String(b.motivo ?? '').trim() || null, por: eu.fullName,
      em: new Date().toISOString() });
    return { ok: true, aviso: por === null ? 'Esta casa fica sem limite de visitas por hora.'
      : `Limite de ${por} ${por === 1 ? 'visita' : 'visitas'} por hora nesta casa.` };
  }
  if (rota === '/people/portaria/metricas' && metodo === 'GET') {
    if (!LE_METRICAS_DE_VISITA.includes(eu.role)) {
      return new Recusa(403, 'As métricas das visitas são da portaria, da coordenação e da gestão.');
    }
    semearVisitas(); semearEsperas();
    const ate = q.get('ate') || HOJE;
    const de = q.get('de') || (() => { const d = new Date(`${ate}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 29); return d.toISOString().slice(0, 10); })();
    if (de > ate) return new Recusa(400, 'Escolha um período de até um ano, com o início antes do fim.');
    const no = (iso: string) => { const d = diaDaInstituicao(iso); return d >= de && d <= ate && Date.parse(iso) <= Date.now(); };
    const vs = VISITAS.filter((v) => no(v.entrou));
    const ws = ESPERAS.filter((w) => no(w.chegou));
    const fechadas = vs.filter((v) => v.saiu).map((v) => (Date.parse(v.saiu!) - Date.parse(v.entrou)) / 60000);
    const porHora = new Map<number, number>(); const porDia = new Map<number, number>();
    for (const v of vs) {
      const h = horaDaInstituicao(v.entrou); porHora.set(h, (porHora.get(h) ?? 0) + 1);
      const d = new Date(`${diaDaInstituicao(v.entrou)}T12:00:00Z`).getUTCDay(); porDia.set(d, (porDia.get(d) ?? 0) + 1);
    }
    const pico = [...porHora.entries()].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0];
    return {
      de, ate,
      casas: [{ casaId: CASA.id, visitas: vs.length,
        minutosMedio: fechadas.length ? Math.round(fechadas.reduce((a, x) => a + x, 0) / fechadas.length) : null,
        minutosMaisLonga: fechadas.length ? Math.round(Math.max(...fechadas)) : null,
        comObservacao: vs.filter((v) => v.nota || (v as any).notaSaida).length,
        excecoes: vs.filter((v) => v.excecao).length, esperas: ws.length,
        liberadas: ws.filter((w) => w.decisao === 'liberada').length,
        naoLiberadas: ws.filter((w) => w.decisao === 'nao_liberada').length,
        foramEmbora: ws.filter((w) => w.desfecho === 'foi_embora').length,
        horaDePico: pico ? pico[0] : null, visitasNoPico: pico ? pico[1] : 0 }],
      porHora: [...porHora.entries()].map(([hora, visitas]) => ({ casaId: CASA.id, hora, visitas })),
      porDiaDaSemana: [...porDia.entries()].map(([dia, visitas]) => ({ casaId: CASA.id, dia, visitas })),
    };
  }
  if (rota === '/people/portaria/quem-nao-entra' && metodo === 'GET') {
    if (!REGISTRA_VISITA.includes(eu.role)) return new Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    const pessoas = todosKids().flatMap((k) => contatosDe(k.id).filter((c: any) => impedido(c)))
      .map((c: any) => ({ contatoId: c.id, nome: c.nome, nomeSocial: c.nomeSocial ?? null,
                         temFoto: !!c.temFoto, ate: c.impedimento.ate ?? null }))
      .sort((a, z) => a.nome.localeCompare(z.nome, 'pt-BR'));
    return { pessoas };
  }
  if (seg[0] === 'people' && seg[1] === 'contacts' && (seg[3] === 'impedir' || (seg[3] === 'impedimento' && seg[4] === 'encerrar'))
      && metodo === 'POST') {
    const c = acharContato(seg[2]);
    if (!c || eu.role === 'portaria' || eu.role === 'cozinha') return new Recusa(404, 'Contato não encontrado, ou fora do seu alcance.');
    if (!MARCA_QUEM_NAO_ENTRA.includes(eu.role)) {
      return new Recusa(403, 'Marcar quem não pode entrar é da equipe técnica e da coordenação.');
    }
    const motivo = String(b.motivo ?? '').trim();
    if (seg[3] === 'impedir') {
      if (motivo.length < 10) return new Recusa(400, 'Escreva por que esta pessoa não pode entrar (pelo menos 10 caracteres). Só a equipe técnica e a coordenação leem.');
      if (motivo.length > 500) return new Recusa(400, 'O motivo passa de 500 caracteres.');
      const ate = String(b.ate ?? '') || null;
      if (ate && !/^\d{4}-\d{2}-\d{2}$/.test(ate)) return new Recusa(400, 'A data de até quando não é uma data.');
      if (ate && ate < diaDaInstituicao(new Date().toISOString())) return new Recusa(400, 'A data de até quando já passou.');
      if (impedido(c)) return new Recusa(409, 'Esta pessoa já está marcada como quem não pode entrar.');
      const agora = new Date().toISOString();
      c.impedimentos = [...(c.impedimentos ?? []), ...(c.impedimento ? [{ ...c.impedimento, fim: agora, motivoDoFim: 'Venceu, e um novo impedimento foi marcado.' }] : [])];
      c.impedimento = { ate, desde: agora, por: eu.fullName, motivo };
      /* Quem aguardava a casa vai embora (revisões da 356). */
      semearEsperas();
      for (const w of ESPERAS.filter((x) => x.contatoId === c.id && !x.desfecho)) {
        w.desfecho = 'foi_embora'; w.desfechoEm = agora; (w as any).notaDoDesfecho = 'Encerrada: a pessoa não pode entrar nesta casa.';
      }
      return { ok: true };
    }
    if (!c.impedimento) return new Recusa(404, 'Esta pessoa não está marcada como quem não pode entrar.');
    if (motivo.length < 10) return new Recusa(400, 'Escreva por que a pessoa volta a poder entrar (pelo menos 10 caracteres).');
    if (motivo.length > 500) return new Recusa(400, 'O motivo passa de 500 caracteres.');
    c.impedimentos = [...(c.impedimentos ?? []), { ...c.impedimento, fim: new Date().toISOString(), motivoDoFim: motivo, encerrouPor: eu.fullName }];
    c.impedimento = null;
    return { ok: true };
  }
  if (rota === '/people/portaria/hoje' && metodo === 'GET') {
    if (!REGISTRA_VISITA.includes(eu.role)) return new Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    semearVisitas();
    /* Fase 277: a lista vem com o CPF e o RG escondidos para todos; o inteiro sai
       um visitante por vez, pela rota do documento logo abaixo, como no servidor. */
    const visitantes = todosKids().slice().sort((a, z) => a.nome.localeCompare(z.nome)).flatMap((k) =>
      contatosDe(k.id).filter((c) => (c.ativo && c.autorizadoAVisitar && !c.restrito && !impedido(c))
        || VISITAS.some((v) => v.contatoId === c.id && !v.saiu)).map((c) => {
        const aberta = VISITAS.find((v) => v.contatoId === c.id && !v.saiu);
        return {
          contatoId: c.id, nome: c.nome, nomeSocial: (c as any).nomeSocial ?? null,
          vinculoRotulo: c.vinculoRotulo,
          cpf: c.cpf ? cpfParaTela(c.cpf, 'educador') : null,
          rg: (c as any).rg ? `${'•'.repeat(Math.max(String((c as any).rg).replace(/\D/g, '').length - 3, 0))}${String((c as any).rg).replace(/\D/g, '').slice(-3)}` : null,
          temFoto: c.temFoto, acolhido: k.nome,
          dias: c.visita?.dias?.length ? diasEscritos(c.visita.dias) : null,
          de: c.visita?.de ?? null, ate: c.visita?.ate ?? null,
          validoDe: (c as any).validoDe ?? null, validoAte: (c as any).validoAte ?? null, observacao: c.visita?.observacao ?? null,
          foraDoCombinado: impedido(c) ? 'Não pode entrar nesta casa. Registre a saída e chame a equipe da casa.' : foraDoCombinado(c),
          visitaAberta: aberta ? { id: aberta.id, entrouEm: aberta.entrou } : null,
        };
      }));
    return { podeAbrirExcecao: ABRE_EXCECAO.includes(eu.role),
             podeGerarFolha: ESCREVE_CONTATO.includes(eu.role),
             podeAnexarFoto: QUEM_POE_FOTO.includes(eu.role),
             podeVerCpfInteiro: QUEM_VE_CPF_INTEIRO.includes(eu.role), visitantes };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'visitante' && seg[4] === 'cpf' && metodo === 'POST') {
    if (!QUEM_VE_CPF_INTEIRO.includes(eu.role)) {
      return new Recusa(403, 'O CPF inteiro do visitante é visto pela portaria, pela equipe técnica ou pela coordenação.');
    }
    const c = acharContato(seg[3]);
    if (!c || !c.autorizadoAVisitar || !c.ativo || impedido(c)) return new Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    return { cpf: c.cpf ?? null, rg: (c as any).rg ?? null, aviso: 'A abertura ficou registrada com o seu nome.' };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'visitante' && seg[4] === 'foto') {
    const c = REGISTRA_VISITA.includes(eu.role) ? acharContato(seg[3]) : null;
    if (!c || !((c.autorizadoAVisitar && c.ativo) || impedido(c))) return new Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    if (!c.foto) return new Recusa(404, 'Este visitante ainda não tem foto.');
    return { nome: 'visitante', tipo: /^data:([^;]+)/.exec(c.foto)?.[1] ?? 'image/png',
             conteudo: c.foto.replace(/^data:[^;]+;base64,/, '') };
  }
  if (rota === '/people/portaria/visitas' && metodo === 'POST') {
    const c = REGISTRA_VISITA.includes(eu.role) ? acharContato(String(b.contatoId ?? '')) : null;
    if (!c || !c.autorizadoAVisitar) return new Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    if (impedido(c)) return new Recusa(403, NAO_PODE_ENTRAR);
    if (String(b.documento ?? '').trim().length < 2) {
      return new Recusa(400, 'Diga qual documento foi conferido no portão (ex.: RG, CPF).');
    }
    if (VISITAS.some((v) => v.contatoId === c.id && !v.saiu)) {
      return new Recusa(409, 'Este visitante já está com uma visita aberta. Registre a saída antes.');
    }
    /* Quem aguarda a casa entra pela espera, não por fora dela (fase 355). */
    semearEsperas();
    if (ESPERAS.some((w) => w.contatoId === c.id && !w.desfecho)) {
      return new Recusa(409, 'Este visitante já está aguardando a casa.');
    }
    const fora = foraDoCombinado(c);
    const excecao = String(b.excecao ?? '').trim();
    if (fora && !ABRE_EXCECAO.includes(eu.role)) {
      return new Recusa(403, `${fora} A entrada fora do combinado só com exceção da coordenação, `
        + 'da equipe técnica ou do líder.');
    }
    if (fora && excecao.length < 10) {
      return new Recusa(400, `${fora} Para abrir a exceção, escreva o motivo (pelo menos 10 `
        + 'caracteres). Ele fica registrado.');
    }
    /* A hora cheia (fase 354): depois do combinado, como o servidor. A exceção é a casa decidindo
       (06/12): não é barrada pela hora cheia, e conta na hora. */
    const lim = limiteDeVisitas();
    if (!fora && lim !== null && entradasNestaHora() >= lim) {
      return new Recusa(409, `A casa já recebeu ${lim} ${lim === 1 ? 'visita' : 'visitas'} nesta hora, que é o limite. `
        + 'Registre que a pessoa aguarda, e a casa decide se ela entra.');
    }
    const kidId = todosKids().find((k) => contatosDe(k.id).includes(c))?.id ?? '';
    const v = { id: `vis-${uid()}`, kidId, contatoId: c.id, documento: String(b.documento).trim(),
                entrou: new Date().toISOString(), saiu: null as string | null, por: eu.fullName, porCargo: eu.role,
                saidaPor: null as string | null, nota: String(b.nota ?? '').trim() || null,
                excecao: fora ? excecao : null, corrigida: false };
    VISITAS.push(v);
    return { id: v.id, excecao: !!fora, aviso: fora
      ? 'Entrada registrada como EXCEÇÃO, com o seu motivo. Fica no histórico da visita.'
      : 'Entrada registrada, com o documento conferido e o horário.' };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'visitas' && seg[4] === 'saida'
      && metodo === 'POST') {
    const v = REGISTRA_VISITA.includes(eu.role) ? VISITAS.find((x) => x.id === seg[3]) : undefined;
    if (!v) return new Recusa(404, 'Visita não encontrada.');
    if (v.saiu) return new Recusa(409, 'Esta visita já foi encerrada.');
    v.saiu = new Date().toISOString(); v.saidaPor = eu.fullName; v.saidaCargo = eu.role;
    (v as any).notaSaida = String(b.nota ?? '').trim() || null;
    const min = Math.round((Date.parse(v.saiu) - Date.parse(v.entrou)) / 60000);
    return { saiuEm: v.saiu, minutos: min, aviso: `Saída registrada. A visita durou ${duracaoDaVisita(min)}.` };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'visitas' && seg[4] === 'correcao'
      && metodo === 'POST') {
    if (!ABRE_EXCECAO.includes(eu.role)) {
      return new Recusa(403, 'Corrigir uma visita é da coordenação, da equipe técnica ou do líder.');
    }
    const v = VISITAS.find((x) => x.id === seg[3]);
    if (!v) return new Recusa(404, 'Visita não encontrada.');
    const e = Date.parse(String(b.entrada ?? '')); const s = Date.parse(String(b.saida ?? ''));
    if (Number.isNaN(e) || Number.isNaN(s)) return new Recusa(400, 'Informe a entrada e a saída, com dia e hora.');
    if (String(b.motivo ?? '').trim().length < 10) {
      return new Recusa(400, 'Escreva o motivo da correção (pelo menos 10 caracteres).');
    }
    if (s < e) return new Recusa(400, 'A saída não pode ser antes da entrada.');
    if (s > Date.now()) return new Recusa(400, 'A saída não pode estar no futuro.');
    const antes = { entrouEm: v.entrou, saiuEm: v.saiu };
    v.entrou = new Date(e).toISOString(); v.saiu = new Date(s).toISOString();
    v.saidaPor = v.saidaPor ?? eu.fullName; v.corrigida = true;
    v.correcoes = [...(v.correcoes ?? []), {
      antes, depois: { entrouEm: v.entrou, saiuEm: v.saiu },
      motivo: String(b.motivo).trim(), por: eu.fullName, em: new Date().toISOString() }];
    return { ok: true, aviso: 'Visita corrigida. O horário anterior e o motivo ficam no histórico dela.' };
  }
  if (seg[0] === 'people' && seg[2] === 'visitas' && seg.length === 3 && metodo === 'GET') {
    if (eu.role === 'portaria' || eu.role === 'cozinha') {
      return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    }
    semearVisitas();
    const r = visitasDaCrianca(seg[1], q.get('de') ?? undefined, q.get('ate') ?? undefined);
    /* HÁ QUANTO TEMPO A FAMÍLIA NÃO VISITA (fase 271), pela regra do servidor:
       só para quem lê a área restrita, e só no perfil desta criança. */
    if (!QUEM_LE_O_ULTIMO_CONTATO.includes(eu.role)) return r;
    const diaDe = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo',
      year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
    const visita = VISITAS.filter((v) => v.kidId === seg[1]
        && (acharContato(v.contatoId) as any)?.vinculo !== VINCULO_QUE_NAO_CONTA)
      .map((v) => diaDe(v.entrou)).sort().pop() ?? null;
    const convivencia = CONVIVENCIAS.filter((f) => f.personId === seg[1])
      .map((f) => diaDe(f.saiuEm)).sort().pop() ?? null;
    /* Os encontros e visitas da família do perfil também contam (fase 368), como no servidor. */
    const daFamilia = (ENCONTROS_E_VISITAS[seg[1]] ?? []).filter((e) => e.tipo !== 'visita_institucional');
    const ultimo = (l: (string | null)[]) => l.filter((x): x is string => !!x).sort().pop() ?? null;
    return { ...r, ultimoContato: ultimoContato(
      ultimo([visita, ...daFamilia.filter((e) => e.local === 'na_casa').map((e) => e.dia)]),
      ultimo([convivencia, ...daFamilia.filter((e) => e.local !== 'na_casa').map((e) => e.dia)]),
      ACOLHIMENTOS[seg[1]]?.ingressoEm ?? null, HOJE) };
  }
  if (seg[0] === 'people' && seg[2] === 'visitas' && seg[3] === 'export' && metodo === 'POST') {
    if (eu.role === 'portaria' || eu.role === 'cozinha') {
      return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    }
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const d = visitasDaCrianca(seg[1], b.de, b.ate);
    const k = todosKids().find((x) => x.id === seg[1]);
    /* A convivência familiar no período (fase 330), como o servidor. */
    const diaSP = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo',
      year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
    const horaSP = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo',
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const convs = CONVIVENCIAS.filter((x) => x.personId === seg[1] && diaSP(x.saiuEm) <= d.periodo.ate
      && diaSP(x.voltouEm ?? new Date().toISOString()) >= d.periodo.de)
      .sort((a, b2) => a.saiuEm.localeCompare(b2.saiuEm));
    const f = {
      titulo: 'Relatório de visitas', subtitulo: k?.nome ?? '',
      identificacao: [
        { rotulo: 'Período', valor: `${d.periodo.de.split('-').reverse().join('/')} a ${d.periodo.ate.split('-').reverse().join('/')}` },
        { rotulo: 'Visitas no período', valor: String(d.contagem.noPeriodo) },
        { rotulo: 'Convivências familiares no período', valor: String(convs.length) },
      ],
      secoes: [
        { titulo: 'Visitantes no período', tabela: { cabecalho: ['Visitante', 'Vínculo', 'Visitas', 'Tempo total'],
          linhas: d.visitantes.map((v) => [v.nome, v.vinculo, String(v.visitas), duracaoDaVisita(v.minutos)]) } },
        { titulo: 'Registro das visitas', tabela: { cabecalho: ['Visitante', 'Entrada', 'Saída', 'Duração', 'Registrado por'],
          linhas: d.visitas.slice().reverse().map((v) => [v.visitante, new Date(v.entrouEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
            v.saiuEm ? new Date(v.saiuEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—',
            v.minutos == null ? 'em andamento' : duracaoDaVisita(v.minutos), v.entradaPor]) } },
        { titulo: 'Convivência familiar no período', ...(convs.length
          ? { tabela: { cabecalho: ['Com quem', 'Vínculo', 'Saída', 'Volta'],
              linhas: convs.map((x) => [x.comQuem, x.vinculo || '—', horaSP(x.saiuEm), x.voltouEm ? horaSP(x.voltouEm) : 'em andamento']) } }
          : { paragrafos: ['Não houve saída com a família no período.'] }) },
      ],
      geradoPor: eu.fullName, cargo: cargoNoDocumento(eu.role), assinatura: true,
      ressalva: 'As visitas e as saídas com a família registram a convivência no período e devem '
        + 'ser lidas junto ao acompanhamento da equipe técnica com a família.',
    };
    return { nomeArquivo: nomeDaFolha(f.titulo), conteudoBase64: gerarDocx(f as any, timbreEmBytes()),
             aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, a '
               + 'finalidade e o horário.' };
  }

  /* ---------------- A portaria (fase 92) — as mesmas recusas do servidor ---------------- */
  if (rota.startsWith('/people/portaria/folha') && metodo === 'GET') {
    if (!ESCREVE_CONTATO.includes(eu.role)) {
      return new Recusa(403, 'A folha da portaria é gerada pela equipe técnica ou pela coordenação. '
        + 'É quem responde por quem está autorizado nela.');
    }
    return folhaDaPortaria(eu);
  }
  if (rota === '/people/portaria/export' && metodo === 'POST') {
    if (!ESCREVE_CONTATO.includes(eu.role)) return new Recusa(403, 'A folha da portaria é gerada pela equipe técnica ou pela coordenação.');
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const f = folhaDaPortaria(eu);
    return {
      nomeArquivo: nomeDaFolha(f.titulo),
      conteudoBase64: gerarDocx(f as any, timbreEmBytes()),
      aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, '
        + 'a finalidade e o horário. (No protótipo as fotos saem como a marca "foto".)',
    };
  }
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'visit' && metodo === 'POST') {
    if (!ESCREVE_CONTATO.includes(eu.role)) {
      return new Recusa(403, 'Autorizar visita é da equipe técnica e da coordenação. É quem responde por quem entra.');
    }
    const c = acharContato(seg[2]);
    if (!c) return new Recusa(404, 'Contato não encontrado, ou fora do seu alcance.');
    const cpf = String(b.cpf ?? '').replace(/\D/g, '');
    if (cpf && !cpfConfere(cpf)) {
      return new Recusa(400, 'Este CPF não confere. Os dígitos verificadores não batem. Confira no documento.');
    }
    if (b.autorizado && c.restrito) {
      return new Recusa(400, 'Este contato tem aproximação restrita e não pode ser autorizado a visitar. '
        + 'Se a restrição deixou de valer, isso se resolve com a equipe técnica antes.');
    }
    if (b.autorizado && !c.ativo) return new Recusa(400, 'Este contato foi encerrado. Um contato encerrado não visita.');

    /*
     * O QUANDO E O MOTIVO (1500, regra 14 nos dois sentidos).
     *
     * As recusas são as MESMAS do servidor, com as mesmas frases. Um servidor de
     * mentira que aceitasse autorizar sem horário ensinaria que o campo é
     * decorativo, e quem aplicasse o roteiro descobriria o contrário na frente da
     * equipe.
     */
    const motivo = String(b.motivo ?? '').trim();
    if (!b.autorizado && motivo.length < 10) {
      return new Recusa(400, 'Escreva por que este contato sai da folha da portaria. Quem chegar ao '
        + 'portão daqui a seis meses vai ouvir "não está na folha", e é esta frase que responde.');
    }
    const dias: number[] = Array.isArray(b.dias)
      ? [...new Set((b.dias as any[]).map(Number))].sort((x, y) => x - y) : [];
    const informouJanela = b.dias !== undefined || b.de !== undefined
      || b.ate !== undefined || b.observacao !== undefined;
    if (dias.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
      return new Recusa(400, 'Dia de visita fora da semana. Escolha de domingo a sábado.');
    }
    const de = String(b.de ?? '').trim(); const ate = String(b.ate ?? '').trim();
    if ((de === '') !== (ate === '')) {
      return new Recusa(400, 'A faixa de visita é inteira: hora de início E de fim. Só o começo '
        + 'não diz nada a quem está na guarita.');
    }
    if (de && ate && de >= ate) {
      return new Recusa(400, 'A visita termina depois de começar. Confira as duas horas.');
    }
    if (dias.length > 0 && !de) return new Recusa(400, 'Escolha também a faixa de horário desses dias.');
    if (dias.length === 0 && de) return new Recusa(400, 'Escolha em que dias vale essa faixa de horário.');
    /* A regra é sobre o RESULTADO: reautorizar não pede o horário de novo se ele
       já está guardado. */
    const ficaComHorario = informouJanela ? dias.length > 0 : Boolean(c.visita?.dias?.length);
    if (b.autorizado && !ficaComHorario) {
      return new Recusa(400, 'Escolha em que dias este visitante pode vir, e a faixa de horário. '
        + 'A folha da guarita sai com isso, sem ele, quem está no portão às 21h de uma terça tem '
        + 'de escolher entre barrar um familiar autorizado e deixar entrar fora da hora.');
    }

    c.autorizadoAVisitar = !!b.autorizado;
    c.autorizacao = b.autorizado ? { por: eu.fullName, em: new Date().toISOString() } : null;
    if (b.cpf !== undefined) c.cpf = cpf || null;
    /* Fase 160 — como no servidor, só muda o que veio. */
    if (b.validoDe && b.validoAte && String(b.validoAte) < String(b.validoDe)) {
      return new Recusa(400, 'O fim da validade não pode ser antes do início.');
    }
    const cx = c as any;
    if (b.rg !== undefined) cx.rg = String(b.rg).trim() || null;
    if (b.nomeSocial !== undefined) cx.nomeSocial = String(b.nomeSocial).trim() || null;
    if (b.validoDe !== undefined) cx.validoDe = b.validoDe || null;
    if (b.validoAte !== undefined) cx.validoAte = b.validoAte || null;
    if (informouJanela) {
      c.visita = dias.length
        ? { dias, de, ate, observacao: String(b.observacao ?? '').trim() || null }
        : null;
    }
    /* Append-only, como no servidor: a retirada de hoje não apaga a de março. */
    HISTORICO_DA_VISITA.push({
      contatoId: c.id, autorizado: !!b.autorizado, motivo: motivo || null,
      por: eu.fullName, em: new Date().toISOString(),
    });
    return { ok: true, aviso: b.autorizado
      ? 'Autorizado a visitar, com o dia e a hora combinados. Ele entra na próxima folha da '
        + 'portaria que for gerada — a que está na guarita não muda sozinha.'
      : 'Autorização retirada, com o motivo registrado. Gere uma folha nova para a portaria: '
        + 'a impressa ainda tem o nome.' };
  }
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'visit-history'
      && metodo === 'GET') {
    /* Para o educador a lista volta VAZIA, como no servidor: ele lê a lista de
       contatos, e não o juízo sobre por que um familiar saiu dela. */
    if (!ESCREVE_CONTATO.includes(eu.role)) return [];
    return HISTORICO_DA_VISITA.filter((h) => h.contatoId === seg[2])
      .slice().reverse()
      .map((h, i) => ({ id: `cvc-${i}`, autorizado: h.autorizado, motivo: h.motivo,
                        por: h.por, em: h.em }));
  }
  /* Tirar a foto do familiar (fase 274): com o motivo, e a de antes no histórico. */
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'photo' && seg[4] === 'retirar' && metodo === 'POST') {
    const c = acharContato(seg[2]);
    if (!c) return new Recusa(404, 'Contato não encontrado, ou fora do seu alcance.');
    if (!QUEM_POE_FOTO.includes(eu.role)) return new Recusa(403, 'A foto é tirada pela equipe técnica ou pela coordenação.');
    if (String(b.motivo ?? '').trim().length < 5) return new Recusa(400, 'Escreva o motivo para tirar a foto.');
    if (!c.foto) return new Recusa(400, 'Não há foto para tirar.');
    HISTORICO_DA_FOTO.push({ de: `c:${c.id}`, acao: 'retirada', antes: c.foto, por: eu.id, em: new Date().toISOString(),
                             motivo: String(b.motivo).trim() });
    c.foto = undefined; c.temFoto = false;
    return { ok: true, aviso: 'Foto tirada. Ela continua guardada no histórico, com o motivo.' };
  }
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'photo' && seg.length === 4) {
    const c = acharContato(seg[2]);
    if (!c) return new Recusa(404, 'Contato não encontrado, ou fora do seu alcance.');
    if (metodo === 'POST') {
      if (!QUEM_POE_FOTO.includes(eu.role)) return new Recusa(403, 'A foto do familiar é posta pela equipe técnica ou pela coordenação.');
      if (c.foto) HISTORICO_DA_FOTO.push({ de: `c:${c.id}`, acao: 'trocada', antes: c.foto, por: eu.id, em: new Date().toISOString() });
      if (!String(b.conteudo ?? '')) return new Recusa(400, 'Nenhuma foto foi enviada.');
      c.temFoto = true;
      /* A foto FICA. Até a fase 107 o protótipo guardava só o "sim, tem foto" e
       * recusava a leitura — e o servidor de verdade devolve a imagem
       * (`lerFotoDoContato`). Servidor de mentira que responde PIOR que o
       * servidor esconde um sistema que existe (§6.14): com o botão de olho,
       * quem abrisse a foto na demonstração receberia um erro, e a conclusão
       * seria que o sistema não guarda a foto. Guarda. */
      c.foto = String(b.conteudo ?? '');
      return { ok: true, aviso: 'Foto guardada. Ela entra na próxima folha da portaria.' };
    }
    if (!c.foto) return new Recusa(404, 'Este contato ainda não tem foto 3×4.');
    return {
      nome: 'visitante',
      tipo: /^data:([^;]+)/.exec(c.foto)?.[1] ?? 'image/png',
      conteudo: c.foto.replace(/^data:[^;]+;base64,/, ''),
    };
  }

  if (seg[0] === 'people' && seg[2] === 'contacts' && metodo === 'GET') {
    /* Na forma do servidor: CPF inteiro só para quem escreve no cadastro. E a
     * FOTO não viaja na lista — o servidor devolve `temFoto`, e os bytes só
     * saem pela rota da foto, uma de cada vez. Mandá-la aqui encheria a lista
     * de base64 e faria o protótipo mentir sobre o tamanho da resposta. */
    return contatosDe(seg[1]).map(({ foto: _foto, validoDe, validoAte, ...c }: any) =>
      ({ ...contatoComImpedimento(c, eu.role), cpf: cpfParaTela(c.cpf, eu.role),
         /* A validade viaja DENTRO da visita, como no servidor (fase 160). */
         visita: c.visita ? { ...c.visita, validoDe: validoDe ?? null, validoAte: validoAte ?? null } : c.visita }));
  }

  if (seg[0] === 'people' && seg[2] === 'contacts' && metodo === 'POST') {
    // A MESMA recusa do servidor: o educador lê e não escreve.
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403,
        'Escrever no cadastro de contatos é da equipe técnica e da coordenação.');
    }
    if (!String(b.nome ?? '').trim()) {
      return new Recusa(400, 'Escreva o nome de quem é este contato.');
    }
    if (b.restrito && String(b.motivoDaRestricao ?? '').trim().length < 10) {
      return new Recusa(400,
        'Escreva por que este contato tem aproximação restrita. Quem ler às 23h '
        + 'precisa saber se ainda vale.');
    }
    /* O rótulo vem da regra (fase 330), com os vínculos no gênero. */
    const rotulos: Record<string, string> = Object.fromEntries(TODOS_OS_VINCULOS.map((v) => [v.code, v.label]));
    const novoContato = {
      id: `ct-novo-${proximoContato++}`, nome: String(b.nome).trim(),
      vinculo: b.vinculo,
      vinculoRotulo: b.vinculo === 'outro' ? String(b.vinculoOutro ?? 'Outro')
        : (rotulos[String(b.vinculo)] ?? String(b.vinculo)),
      telefone: b.telefone || null, observacao: b.observacao || null,
      restrito: !!b.restrito, motivoDaRestricao: b.restrito ? String(b.motivoDaRestricao) : null,
      ativo: true, motivoDoEncerramento: null,
      cpf: String(b.cpf ?? '').replace(/\D/g, '') || null,
      autorizadoAVisitar: false, temFoto: false, autorizacao: null,
      por: eu.fullName, em: new Date().toISOString(),
    };
    contatosDe(seg[1]).unshift(novoContato);
    return { id: novoContato.id, ok: true };
  }

  /* Corrigir o contato, com o antes guardado (fase 215). */
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'corrigir' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Quem corrige o cadastro de contatos é a equipe técnica ou a coordenação.');
    }
    if (String(b.motivo ?? '').trim().length < 5) return new Recusa(400, 'Escreva por que o contato está sendo corrigido.');
    for (const lista of Object.values(CONTATOS)) {
      const c = lista.find((x) => x.id === seg[2] && x.ativo);
      if (!c) continue;
      const rotulos: Record<string, string> = Object.fromEntries(TODOS_OS_VINCULOS.map((v) => [v.code, v.label]));
      const antes: Record<string, unknown> = {}; const depois: Record<string, unknown> = {};
      const troca = (campo: string, chave: string, valor: unknown) => {
        if ((c[chave] ?? null) !== (valor ?? null)) { antes[campo] = c[chave] ?? null; depois[campo] = valor ?? null; c[chave] = valor; }
      };
      if (b.nome !== undefined) troca('name', 'nome', String(b.nome).trim());
      if (b.telefone !== undefined) troca('phone', 'telefone', String(b.telefone).trim() || null);
      if (b.observacao !== undefined) troca('note', 'observacao', String(b.observacao).trim() || null);
      if (b.cpf !== undefined) troca('cpf', 'cpf', String(b.cpf).replace(/\D/g, '') || null);
      if (b.vinculo !== undefined) {
        troca('bond', 'vinculo', b.vinculo);
        c.vinculoRotulo = b.vinculo === 'outro' ? String(b.vinculoOutro ?? 'Outro') : (rotulos[String(b.vinculo)] ?? String(b.vinculo));
      }
      if (!Object.keys(depois).length) return new Recusa(400, 'Nada mudou no contato.');
      (c.correcoes ??= []).unshift({ antes, depois, motivo: String(b.motivo).trim(), em: new Date().toISOString(), por: eu.fullName });
      return { ok: true, aviso: 'Contato corrigido. O que constava antes fica no histórico.' };
    }
    return new Recusa(404, 'Contato não encontrado, ou já encerrado.');
  }
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'correcoes' && metodo === 'GET') {
    for (const lista of Object.values(CONTATOS)) {
      const c = lista.find((x) => x.id === seg[2]);
      if (c) return c.correcoes ?? [];
    }
    return [];
  }
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'end' && metodo === 'POST') {
    if (String(b.motivo ?? '').trim().length < 5) {
      return new Recusa(400, 'Escreva por que este familiar está sendo retirado.');
    }
    for (const lista of Object.values(CONTATOS)) {
      const c = lista.find((x) => x.id === seg[2]);
      /* Encerra, não apaga: o telefone que deixou de valer é informação. */
      /* E retira a autorização de visita junto, como o servidor (fase 92). */
      if (c) { c.ativo = false; c.motivoDoEncerramento = String(b.motivo).trim(); c.autorizadoAVisitar = false; c.autorizacao = null; return { ok: true }; }
    }
    return new Recusa(404, 'Contato não encontrado, ou já encerrado.');
  }

  if (seg[0] === 'people' && seg[2] === 'photo' && metodo === 'GET') {
    const k = kid(seg[1]);
    if (!k?.foto) return new Recusa(404, 'Este acolhido ainda não tem foto.');
    return { nome: 'identificacao', tipo: k.fotoTipo ?? 'image/png', conteudo: k.foto };
  }

  /* Tirar a foto da criança (fase 274): com o motivo, e a de antes no histórico. */
  if (seg[0] === 'people' && seg[2] === 'photo' && seg[3] === 'retirar' && metodo === 'POST') {
    if (!QUEM_POE_FOTO.includes(eu.role)) return new Recusa(403, 'A foto é tirada pela equipe técnica ou pela coordenação.');
    const k = kid(seg[1]);
    if (!k) return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    if (String(b.motivo ?? '').trim().length < 5) return new Recusa(400, 'Escreva o motivo para tirar a foto.');
    if (!k.foto) return new Recusa(400, 'Não há foto para tirar.');
    HISTORICO_DA_FOTO.push({ de: `a:${k.id}`, acao: 'retirada', antes: k.foto, por: eu.id, em: new Date().toISOString(),
                             motivo: String(b.motivo).trim() });
    k.foto = undefined; k.fotoTipo = undefined; k.fotoEm = new Date().toISOString();
    return { ok: true, aviso: 'Foto tirada. Ela continua guardada no histórico, com o motivo.' };
  }

  if (seg[0] === 'people' && seg[2] === 'photo' && seg.length === 3 && metodo === 'POST') {
    if (!QUEM_POE_FOTO.includes(eu.role)) {
      return new Recusa(403,
        'A foto de identificação é posta pela equipe técnica ou pela coordenação.');
    }
    const k = kid(seg[1]);
    if (!k) return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const limpo = String(b.conteudo ?? '').replace(/^data:[^;]+;base64,/, '');
    if (!limpo) return new Recusa(400, 'Nenhuma foto foi enviada.');
    /* O servidor confere a ASSINATURA do arquivo, e não a extensão. O mock
     * confere o mesmo: um PDF renomeado para .png é recusado nos dois. */
    const cabeca = atob(limpo.slice(0, 24));
    const ehImagem = cabeca.startsWith('\x89PNG') || cabeca.startsWith('\xFF\xD8\xFF')
      /* RIFF é o contêiner; WebP é o formato, no 9º byte (fase 114). */
      || (cabeca.slice(0, 4) === 'RIFF' && cabeca.slice(8, 12) === 'WEBP');
    if (!ehImagem) return new Recusa(400, 'Envie uma foto em JPG, PNG ou WEBP.');
    if (k.foto) HISTORICO_DA_FOTO.push({ de: `a:${k.id}`, acao: 'trocada', antes: k.foto, por: eu.id, em: new Date().toISOString() });
    k.foto = limpo;
    k.fotoTipo = cabeca.startsWith('\x89PNG') ? 'image/png' : cabeca.startsWith('\xFF\xD8\xFF') ? 'image/jpeg' : 'image/webp';
    k.fotoEm = new Date().toISOString();
    return { ok: true, aviso: 'Foto de identificação guardada. Ela aparece no alto do perfil '
      + 'e não entra em documento nenhum por padrão.' };
  }

  if (seg[0] === 'people' && seg.length === 2) {
    const k = kid(seg[1]);
    if (!k) return new Recusa(404, 'Não encontrado.');
    const podeDoc = !['cozinha'].includes(eu.role);
    return {
      id: k.id, nome: k.nome, nomeCivil: k.civil, nomeSocial: k.nome, idade: k.idade,
      nascimento: k.nascimento, cpf: k.semCpf ? null : '***.***.123-**',
      cpfPendente: !!k.semCpf, idProvisorio: k.provisorio ?? null,
      casaAtual: { id: CASA.id, codigo: CASA.code, nome: CASA.name,
                   desde: ehNova(k) ? ACOLHIMENTOS[k.id]?.ingressoEm ?? HOJE : '2026-02-28' },
      noAcervo: false,
      alertasEssenciais: alertasDe(k),
      condicoesSaude: [...(k.alerta ? [{ id: `h1-${k.id}`, kind: k.alerta.tipo, description: k.alerta.descricao,
        rotulo: k.alerta.descricao, severity: k.alerta.gravidade, essential_alert: true,
        source: 'Relatório médico', review_on: null }] : []), ...(k.condicoesExtras ?? [])]
        .map((c: any) => ({ ...c, documentos: docsDoRegistro('condicaoId', c.id) })),
      restricoesAlimentares: [...(k.restricao ? [{ id: `r1-${k.id}`, ...k.restricao, review_on: null }] : []),
        ...(k.restricoesExtras ?? [])]
        .map((r: any) => ({ ...r, documentos: docsDoRegistro('restricaoId', r.id) })),
      cuidadosEssenciais: campoLiberado('cuidados_essenciais', eu.role)
        ? detalheDe(k).cuidadosEssenciais : null,
      escola: campoLiberado('escola', eu.role)
        ? { nome: detalheDe(k).escolaNome, serie: detalheDe(k).escolaSerie,
            turno: detalheDe(k).escolaTurno, endereco: detalheDe(k).escolaEndereco }
        : null,
      equipeReferencia: campoLiberado('equipe_referencia', eu.role)
        ? detalheDe(k).equipeReferencia : null,
      // As observações só vão para quem pode escrevê-las (§6.2): `undefined`
      // some do JSON, e é assim que a tela sabe que não deve desenhar a seção.
      observacoes: ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)
        ? detalheDe(k).observacoes : undefined,
      episodios: k.episodios
        ?? [{ number: 1, started_at: ehNova(k) ? ACOLHIMENTOS[k.id]?.ingressoEm ?? HOJE : '2026-02-28',
              ended_at: null, end_reason: null, status: 'ativo' }],
      /* OS DOCUMENTOS DA CRIANÇA, como o servidor (fase 253): o que o dossiê guardou,
         pela mesma regra do banco (`app_can_open_doc`), e a contagem do que o cargo
         não abre. A lista era fixa, e o que se anexava no dossiê nunca chegava a ela;
         as quatro de fábrica saíram na revisão de 11/11: estão no dossiê de cada criança semeada. */
      ...(() => {
        semearDossie();
        const doDossie = DOSSIE_DOCS.filter((d) => d.personId === k.id)
          .map((d) => ({ id: d.id, category: d.categoria, title: d.titulo, issued_on: d.emitidoEm, valid_until: d.validoAte }));
        const todos = doDossie;
        const abre = (cat: string) => ({ educador: ['saude', 'escolar'], lider_diurno: ['saude', 'escolar'],
          lider_noturno_geral: ['saude'], enfermagem: ['saude'], cozinha: [] as string[] } as Record<string, string[]>)[eu.role]
          ?.includes(cat) ?? ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role);
        return { documentos: podeDoc ? todos.filter((d) => abre(d.category)) : [],
                 documentosRestritos: todos.filter((d) => !abre(d.category)).length };
      })(),
      rg: k.rg ?? null,
      cns: k.cns ?? null,
      filiacao: k.filiacao ?? null,
      /* Vale a última linha de cada item, e só quem cadastra lê (1747). */
      naoSeAplica: ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)
        ? Object.values(Object.fromEntries((NAO_SE_APLICA[k.id] ?? []).map((x) => [x.item, x])))
          .filter((x) => !x.volta).map(({ volta: _v, ...x }) => x)
        : [],
      /* Cinco campos que o cadastro pede e que nenhum SELECT lia (fase 116). */
      identificacaoComplementar: {
        genero: k.genero ?? null, raca: k.raca ?? null,
        naturalidade: k.naturalidade ?? null, nis: k.nis ?? null,
        registroCivil: k.registroCivil ?? null,
      },
      foto: k.foto ? { rota: `/people/${k.id}/photo`, em: k.fotoEm } : null,
      /* Na forma do servidor, inclusive o CPF por cargo (fase 92) e o que a
         coordenação desligou para o plantão (fase 93). */
      contatos: campoLiberado('contatos', eu.role)
        ? contatosDe(k.id).filter((c: any) => c.ativo)
            .map((c) => ({ ...contatoComImpedimento(c, eu.role), cpf: cpfParaTela(c.cpf, eu.role) }))
        : [],
      camposDesligados: eu.role === 'educador'
        ? CAMPOS_DO_PERFIL.filter((c) => CAMPOS_DESLIGADOS[c.code])
            .map((c) => ({ code: c.code, rotulo: c.rotulo, ...CAMPOS_DESLIGADOS[c.code] }))
        : [],
      /* As memórias são as vivências do álbum dela, como no servidor (o mesmo memory_record).
         Até a revisão de 11/11 toda criança mostrava o mesmo aniversário escrito à mão. */
      memorias: (semearDossie(), VIVENCIAS.filter((v) => v.personId === k.id).map((v) => ({
        id: v.id, event_type: v.tipo, happened_on: v.quando.slice(0, 10), description: v.descricao,
        has_photo: v.fotos.length > 0,
        photo_authorized: v.fotos.length > 0 && v.fotos.every((f) => f.autorizacaoRegistrada),
        por: v.registradoPor ?? null }))),
      beneficios: { acessivel: ['coordenador', 'gestor_geral'].includes(eu.role),
                    rota: `/people/${k.id}/benefits` },
    };
  }

  // ---- medicamentos
  /*
   * `GET /medications?houseId=&personId=` — a grade do dia (`mapDose` no
   * servidor).
   *
   * ESTA ROTA ESTAVA ESCRITA DUAS VEZES, e a de cima ganhava. A de baixo,
   * inalcançável, era a completa: a que devolvia `alergias` e `offline`. O
   * protótipo rodava sem o ⚠ da alergia ao lado da dose — a informação mais
   * cara da tela — e ninguém veria isso numa revisão de olho, porque as duas
   * respondiam e as duas pareciam certas. Agora é uma só.
   */
  if (rota === '/medications' || rota.startsWith('/medications?')) {
    const pid = q.get('personId');
    /* A criança internada sai da grade da casa — igual ao servidor. A dose
     * dela não é dada aqui, e uma grade cheia de pendência impossível é uma
     * grade que a equipe aprende a não olhar. */
    return DOSES.filter((d) => (!pid || d.personId === pid) && !estaInternado(d.personId))
      .map((d) => ({
        ...d,
        acolhido: { id: d.personId, nome: kid(d.personId)?.nome ?? '—', temFoto: !!kid(d.personId)?.foto },
        offline: false,
        // Ao lado de uma dose, "Dipirona" sozinha se lê como o que dar.
        alergias: kid(d.personId) ? alergiasDe(kid(d.personId)!).map((a) => `Alergia a ${a}`).join(' · ') || null : null,
        ...excecaoDaDose(d.medicamento),
        /* `mapDose` as devolve desde a 1390 — o `...d` já as traz, e isto só
           garante que a chave EXISTA mesmo na dose que não é "se necessário". */
        motivoQuandoNecessario: d.motivoQuandoNecessario ?? null,
        desfechoQuandoNecessario: d.desfechoQuandoNecessario ?? null,
      }))
      /* Na ordem da hora, e no empate pelo nome: igual ao servidor (`ORDER BY
         a.scheduled_at, pessoa`). Sem isto a grade lia 08:30, 08:50, 04:35 (fase 256). */
      .sort((a, b) => {
        /* A dose "se necessário" não tem hora e vai para o fim, como o NULL no Postgres. */
        const t = (h: string | null | undefined) => (h ? new Date(h).getTime() : Number.POSITIVE_INFINITY);
        return (t(a.horario) - t(b.horario) || 0) || a.acolhido.nome.localeCompare(b.acolhido.nome, 'pt-BR');
      });
  }

  // ---- agenda
  if (rota === '/activities/agenda/options') {
    return {
      tipos: [['atividade', 'Atividade'], ['saude', 'Saúde — consulta, exame, terapia'],
        ['tratamento', 'Tratamento continuado'], ['escola', 'Escola'],
        ['curso', 'Curso ou profissionalização'], ['visita', 'Visita ou convivência familiar'],
        ['documentacao', 'Documentação'], ['lazer', 'Lazer'], ['outro', 'Outro'],
      ].map(([cod, label]) => ({ cod, label })),
      recorrencias: [['unica', 'Uma vez'], ['diaria', 'Todos os dias'],
        ['semanal', 'Toda semana, nos dias escolhidos'], ['quinzenal', 'A cada 15 dias'],
        ['mensal', 'Todo mês, no mesmo dia'],
      ].map(([cod, label]) => ({ cod, label })),
      diasSemana: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((label, n) => ({ n, label })),
      responsaveis: [
        { cod: 'plantao', label: 'Quem estiver no plantão do horário',
          ajuda: 'Para a rotina e o que qualquer educador de serviço faz.' },
        { cod: 'pessoa', label: 'Um educador com nome',
          ajuda: 'Para o que precisa de preparo — consulta, saída, audiência.' },
      ],
    };
  }
  if (rota === '/activities/agenda/staff') {
    /*
     * A ESCALA LANÇADA DAQUELE DIA (1380) — e não uma regra de dia da semana.
     *
     * Havia aqui "das 7h às 19h, de segunda a sexta", uma escala inventada pelo
     * servidor de mentira. No servidor de verdade a pergunta era feita à
     * `work_schedule`, que nenhuma casa nunca preencheu — então o mock mostrava
     * uma escala que o servidor nunca teria, e a demonstração escondia o defeito
     * em vez de mostrá-lo. É a regra 14 nos dois sentidos de uma vez.
     *
     * Agora os dois olham a escala POR DATA, e o protótipo passa a mostrar os
     * DOIS BURACOS que a `ESCALA` tem de propósito — a noite de depois de amanhã
     * e o dia do sábado seguinte. É justamente a coisa que o Marcelo pediu para
     * ver: o turno sem gente, antes de virar noite sem educador.
     */
    const hora = Number((q.get('hora') ?? '12:00').slice(0, 2));
    const data = String(q.get('data') ?? HOJE);
    const doDia = ESCALA.filter((e) => e.data === data && !e.revogadaEm);
    const haEscala = doDia.length > 0;
    /* A janela: o que a escala gravou, ou a do turno — diurno 08:00–20:00,
       noturno 20:01–07:59 (157). A mesma conta que a 1575 faz no banco. */
    const noHorario = (e: EscalaMock) => {
      if (e.inicio && e.fim) {
        const i = Number(e.inicio.slice(0, 2)); const f = Number(e.fim.slice(0, 2));
        return f > i ? hora >= i && hora < f : hora >= i || hora < f;
      }
      return periodoDaHora(String(q.get('hora') ?? '12:00').slice(0, 5)) === e.turno;
    };
    return {
      haEscala,
      /* A cozinha e a portaria não acompanham criança (1724), como no servidor. */
      equipe: EQUIPE_CASA.filter((m) => acompanhaCrianca(m.cargo)).map((m) => ({
        id: m.id, nome: m.nome, cargo: m.cargo,
        naEscala: doDia.some((e) => e.userId === m.id && noHorario(e)),
      }))
        /* Quem está na escala do horário primeiro, como o servidor ordena. */
        .sort((a, b2) => Number(b2.naEscala) - Number(a.naEscala) || a.nome.localeCompare(b2.nome)),
    };
  }
  if (rota === '/activities/agenda/commitments') {
    return COMPROMISSOS.map((c) => ({
      id: c.id, tipo: c.tipo, titulo: c.titulo, local: c.local,
      pessoa: c.personId ? kid(c.personId)?.nome ?? '—' : 'Casa toda', coletivo: !c.personId,
      inicio: c.inicio, fim: c.fim, indeterminado: c.fim === null,
      motivoSemPrazo: c.motivoSemPrazo, hora: c.hora, duracaoMin: c.duracaoMin,
      recorrencia: c.recorrencia, diasSemana: c.diasSemana,
      responsavel: c.responsavelModo === 'pessoa' ? c.responsavelNome : 'Plantão do horário',
      responsavelNomeado: c.responsavelModo === 'pessoa',
      observacaoResponsavel: null, marcadoPor: c.marcadoPor, marcadoEm: HOJE,
    }));
  }
  if (rota === '/activities/agenda' && metodo === 'GET') {
    // A projeção do período: os dias em que cada compromisso cai.
    const de = q.get('de')!, ate = q.get('ate')!;
    const saida: unknown[] = [];
    for (let d = new Date(`${de}T12:00:00`); d <= new Date(`${ate}T12:00:00`);
         d.setDate(d.getDate() + 1)) {
      const iso = d.toISOString().slice(0, 10);
      const dow = d.getDay();
      for (const c of COMPROMISSOS) {
        if (iso < c.inicio || (c.fim && iso > c.fim)) continue;
        /* O filtro por criança, como o servidor (o perfil pergunta assim desde a fase 202). */
        if (q.get('personId') && c.personId !== q.get('personId')) continue;
        const cai = c.recorrencia === 'diaria'
          || (c.recorrencia === 'unica' && iso === c.inicio)
          || (['semanal', 'quinzenal'].includes(c.recorrencia) && c.diasSemana.includes(dow))
          || (c.recorrencia === 'mensal' && iso.slice(8) === c.inicio.slice(8));
        if (!cai) continue;
        saida.push({
          compromissoId: c.id, em: iso, hora: c.hora, duracaoMin: c.duracaoMin,
          tipo: c.tipo, titulo: c.titulo, local: c.local, personId: c.personId,
          pessoa: c.personId ? kid(c.personId)?.nome ?? '—' : 'Casa toda',
          coletivo: !c.personId, recorrencia: c.recorrencia, indeterminado: c.fim === null,
          horaSaida: c.horaSaida ?? null, endereco: c.endereco ?? null,
          responsavel: c.responsavelModo === 'pessoa' ? c.responsavelNome : null,
          /* O servidor de mentira responde o que o servidor responde: a
             ocorrência desmarcada CONTINUA na lista, marcada. */
          desmarcada: DESMARCADAS.has(`${c.id}:${iso}`),
          motivoDesmarque: DESMARCADAS.get(`${c.id}:${iso}`) ?? null,
        });
      }
    }
    return saida;
  }
  if (rota === '/activities/agenda' && metodo === 'POST') {
    const modo = b.responsavel === 'pessoa' ? 'pessoa' : 'plantao';
    const nome = EQUIPE_CASA.find((m) => m.id === b.responsavelId)?.nome ?? null;
    COMPROMISSOS = [...COMPROMISSOS, {
      id: uid(), tipo: b.tipo, titulo: b.titulo, local: b.local ?? null,
      personId: b.personId ?? null, hora: b.hora, duracaoMin: b.duracaoMin ?? null,
      recorrencia: b.recorrencia, diasSemana: b.diasSemana ?? [],
      inicio: b.inicio, fim: b.recorrencia === 'unica' ? b.inicio : (b.fim ?? null),
      motivoSemPrazo: b.motivoSemPrazo ?? null,
      responsavelModo: modo, responsavelNome: nome, marcadoPor: eu.fullName,
    }];
    return {
      id: 'novo', coletivo: !b.personId, indeterminado: !b.fim, responsavel: modo,
      foraDaEscala: null,
      aviso: (b.fim ? 'Marcado. Aparece na linha do tempo no dia e no horário, inclusive semanas à frente.'
                    : 'Marcado por tempo indeterminado. Vai continuar aparecendo até alguém encerrar.')
        + (modo === 'pessoa'
            ? ' O responsável recebe isto em "Minhas responsabilidades" no dia.'
            : ' Sem nome: quem estiver no plantão daquele horário assume.'),
    };
  }
  if (seg[0] === 'activities' && seg[1] === 'agenda' && seg[3] === 'skip') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      throw new ErroApi(403, 'Só a equipe técnica ou a coordenação desmarcam um atendimento.');
    }
    if (String(b.motivo ?? '').trim().length < 5) {
      throw new ErroApi(400, 'Escreva o motivo. Quem abrir a agenda depois precisa saber por que não houve.');
    }
    DESMARCADAS.set(`${seg[2]}:${b.data}`, String(b.motivo).trim());
    return { desmarcada: true, atividadeCancelada: b.data === HOJE };
  }
  if (seg[0] === 'activities' && seg[1] === 'agenda' && seg[3] === 'unskip') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      throw new ErroApi(403, 'Só a equipe técnica ou a coordenação remarcam um atendimento.');
    }
    DESMARCADAS.delete(`${seg[2]}:${b.data}`);
    return { remarcada: true };
  }
  if (seg[0] === 'activities' && seg[1] === 'agenda' && seg[3] === 'cancel') {
    COMPROMISSOS = COMPROMISSOS.filter((c) => c.id !== seg[2]);
    return { cancelado: true, futurasRemovidas: 0,
             aviso: 'Compromisso encerrado. O que já aconteceu continua na linha do tempo.' };
  }

  // ---- saúde: as rotas do SERVIDOR, com os formatos do servidor
  //
  // Este bloco falava `/health/*`, que não existe no backend. O protótipo
  // funcionava e o aplicativo teria falhado inteiro. Agora responde
  // `/nursing/*` e `/medications/*`, com os mesmos campos, os mesmos códigos
  // de estado e as mesmas recusas — é o que impede protótipo e aplicativo de
  // divergirem de novo.

  /**
   * `GET /medications/prn?houseId=` — o "se necessário" (1390).
   *
   * Duas metades da mesma pergunta, como no servidor: o que se PODE dar, com a
   * condição escrita na frente de quem decide de madrugada; e o que JÁ foi dado
   * hoje, com o motivo e o nome de quem deu.
   */
  if (rota === '/medications/prn' || rota.startsWith('/medications/prn?')) {
    const pid = q.get('personId');
    const disponiveis = ESQUEMAS
      .filter((e) => e.tipo === 'quando_necessario' && e.status === 'ativa' && e.assinadaPor
        && (!pid || e.acolhido.id === pid)
        /* Quem está no hospital ou em casa com a família não recebe dose da
           casa — a mesma regra da grade (0890 e 1010). */
        && !estaInternado(e.acolhido.id))
      .map((e) => ({
        prescricaoId: e.id,
        acolhido: e.acolhido,
        medicamento: e.medicamento, dose: e.dose, via: e.via,
        condicao: e.condicaoUso,
        soEnfermagem: e.soEnfermagem, motivoSoEnfermagem: e.motivoSoEnfermagem,
        vezesHoje: DOSES.filter((d) => d.medicamento === e.medicamento
          && d.personId === e.acolhido.id && d.motivoQuandoNecessario).length,
      }));
    const dadasHoje = DOSES
      .filter((d) => d.motivoQuandoNecessario && (!pid || d.personId === pid))
      .map((d) => ({
        doseId: d.id,
        prescricaoId: ESQUEMAS.find((e) => e.medicamento === d.medicamento)?.id ?? '',
        acolhido: kid(d.personId)?.nome ?? '—',
        medicamento: d.medicamento, dose: d.dose,
        hora: hhmmDe(d.administradaEm ?? d.horario),
        motivo: d.motivoQuandoNecessario,
        desfecho: d.desfechoQuandoNecessario ?? null,
        quemDeu: d.confirmadaPor,
      }))
      .sort((x, y) => y.hora.localeCompare(x.hora));
    return { disponiveis, dadasHoje };
  }

  /**
   * `POST /medications/prescriptions/:id/prn` — a dose nasce DESTE ato (1390).
   *
   * As recusas são as do servidor, e é isso que impede o protótipo de ensinar o
   * contrário: motivo de dez caracteres, orientação válida, e a exceção por
   * medicamento (0930) valendo aqui igual — "quando necessário" não é atalho.
   */
  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[3] === 'prn'
      && metodo === 'POST') {
    if (!['enfermagem', 'educador', 'lider_diurno'].includes(eu.role)) {
      return new Recusa(403, 'Quem confirma a dose é quem a administrou: a Enfermagem ou o educador de plantão.');
    }
    const e = ESQUEMAS.find((x) => x.id === seg[2]);
    if (!e) return new Recusa(404, 'Esquema não encontrado.');
    if (e.tipo !== 'quando_necessario') {
      return new Recusa(400, 'Este esquema tem horário. A dose dele se confirma na grade do dia.');
    }
    if (e.status !== 'ativa' || !e.assinadaPor) {
      return new Recusa(400, 'Este esquema não está com orientação válida: ele foi suspenso ou '
        + 'ainda não foi assinado pela Enfermagem.');
    }
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) {
      return new Recusa(400, 'Escreva por que foi preciso dar agora (mínimo 10 caracteres). '
        + '"Febre" sozinho não diz à Enfermagem se aquilo deve virar prescrição.');
    }
    if (e.soEnfermagem && eu.role !== 'enfermagem') {
      return new Recusa(403, `${e.medicamento} está marcado como exclusivo da Enfermagem: `
        + `${e.motivoSoEnfermagem ?? 'sem motivo registrado'}. Acione a Enfermagem e registre a `
        + 'dose com ela.');
    }
    const quando = b.quando ? new Date(String(b.quando)) : new Date();
    if (quando.getTime() > Date.now() + 5 * 60000) {
      return new Recusa(400, 'A hora está no futuro: dose que "será dada" não é dose dada.');
    }
    const id = uid();
    DOSES = [...DOSES, {
      id, personId: e.acolhido.id, horario: quando.toISOString(),
      medicamento: e.medicamento, dose: e.dose, via: e.via, tipo: 'quando_necessario',
      condicaoUso: e.condicaoUso,
      /* Dose sem hora marcada não pode atrasar (1390). */
      estado: 'administrado_no_horario', rotulo: ESTADO_DOSE['administrado_no_horario'],
      pendente: false, confirmadaPor: eu.fullName, administradaEm: quando.toISOString(),
      observacao: String(b.nota ?? '').trim() || null,
      motivoQuandoNecessario: motivo, desfechoQuandoNecessario: null,
    }];
    return { id,
      aviso: 'Registrado com o seu nome e o horário. O que aconteceu depois pode ser escrito '
        + 'quando se souber. Não há prazo, e ninguém vai cobrar.' };
  }

  /** `POST /medications/doses/:id/prn-outcome` — escrito depois, e uma vez (1390). */
  if (seg[0] === 'medications' && seg[1] === 'doses' && seg[3] === 'prn-outcome'
      && metodo === 'POST') {
    const d = DOSES.find((x) => x.id === seg[2]);
    if (!d) return new Recusa(404, 'Dose não encontrada.');
    if (!d.motivoQuandoNecessario) {
      return new Recusa(400, 'Esta dose não é "quando necessário". O desfecho é o que se '
        + 'observou depois de dar um remédio que dependia da condição do momento.');
    }
    if (d.desfechoQuandoNecessario) {
      return new Recusa(409, 'O desfecho desta dose já foi registrado, e não se reescreve. Se '
        + 'houve outra observação depois, ela precisa de lugar próprio. Fale com a coordenação.');
    }
    const t = String(b.desfecho ?? '').trim();
    if (t.length < 10) {
      return new Recusa(400, 'Escreva o que aconteceu depois (mínimo 10 caracteres). "Melhorou" '
        + 'sozinho não diz à Enfermagem em quanto tempo, nem se voltou.');
    }
    d.desfechoQuandoNecessario = t;
    return { ok: true, aviso: 'Desfecho registrado com o seu nome.' };
  }

  /** `POST /medications/doses/:id/confirm` — uma dose, uma confirmação (§11.2). */
  if (seg[0] === 'medications' && seg[1] === 'doses' && seg[3] === 'confirm' && metodo === 'POST') {
    const d = DOSES.find((x) => x.id === seg[2]);
    if (!d) return new Recusa(404, 'Dose não encontrada.');
    if (!d.pendente) {
      return new Recusa(409, 'Esta dose já foi confirmada por outro profissional.');
    }
    const estado = String(b.estado ?? '');
    if (!ESTADO_DOSE[estado] || estado === 'aguardando_confirmacao') {
      return new Recusa(400, 'Estado inválido para confirmação.');
    }
    if (EXIGEM_NOTA.has(estado) && !String(b.nota ?? '').trim()) {
      return new Recusa(400, `"${ESTADO_DOSE[estado]}" exige observação: descreva o fato de `
        + 'forma objetiva.');
    }
    /* A EXCEÇÃO POR MEDICAMENTO (0930), com a mesma recusa do servidor: o
       educador lê POR QUE aquele frasco não é com ele. Sem isto no servidor de
       mentira, a demonstração deixaria o educador confirmar a insulina — e
       ensinaria o contrário do que o sistema faz. */
    const esqDaDose = ESQUEMAS.find((e) => e.medicamento === d.medicamento);
    if (esqDaDose?.soEnfermagem && eu.role !== 'enfermagem') {
      return new Recusa(403, `${d.medicamento} está marcado como exclusivo da Enfermagem: `
        + `${esqDaDose.motivoSoEnfermagem ?? 'sem motivo registrado'}. Acione a Enfermagem e `
        + 'registre a dose com ela.');
    }
    d.pendente = false;
    d.estado = estado;
    d.confirmadaPor = eu.fullName;
    d.administradaEm = new Date().toISOString();
    /* A dose fora do horário diz as duas horas, como o servidor (§10 item 8). */
    d.rotulo = estado === 'administrado_com_atraso'
      ? rotuloForaDoHorario(d.horario, d.administradaEm) : ESTADO_DOSE[estado];
    d.observacao = String(b.nota ?? '').trim() || null;
    /* A linha do Dia acompanha a dose (fase 273), pelo id que ela carrega. */
    for (const ev of LINHA.filter((e) => e.id === `medication:${d.id}` || e.id === `dose:${d.id}`)) {
      ev.state = d.rotulo; ev.severity = 'normal'; ev.actions = [];
    }
    /*
     * A BAIXA NO ARMÁRIO, como o `app_confirm_dose` (fase 204). O protótipo
     * confirmava a dose e o armário ficava igual: a Enfermagem que dava a dose
     * e abria o Estoque via o mesmo número, e a regra do saldo verdadeiro
     * (pode ficar negativo, decisão de 26/09) nunca aparecia na demonstração.
     * UMA linha só: a nominal da criança, se houver; senão a comum da casa.
     */
    if (estado.startsWith('administrado')) {
      const nominal = ESTOQUE.find((x) => x.medicamento === d.medicamento && x.personId === d.personId);
      const item = nominal ?? ESTOQUE.find((x) => x.medicamento === d.medicamento && x.personId == null);
      if (item) { item.quantidade -= 1; item.atualizadoEm = d.administradaEm; }
    }
    return { ok: true, estado, rotulo: ESTADO_DOSE[estado] };
  }

  /**
   * `POST /medications/prescriptions` — nasce RASCUNHO (§11.1).
   *
   * A receita entregue numa consulta não altera a grade sozinha: alguém
   * confere e assume, com nome e horário. E "quando necessário" exige a
   * condição de uso escrita pelo profissional — o sistema não decide quando
   * dar.
   */
  if (rota === '/medications/prescriptions' && metodo === 'POST') {
    /* Cadastra o rascunho; quem ativa é só a Enfermagem (1664, decisão de 25/10). */
    if (!['enfermagem', 'coordenador', 'equipe_tecnica'].includes(eu.role)) {
      return new Recusa(403,
        'Quem cadastra esquema de medicamento é a Enfermagem, a coordenação ou a equipe técnica.');
    }
    if (b.tipo === 'quando_necessario' && !String(b.condicaoUso ?? '').trim()) {
      return new Recusa(400, 'Medicamento "quando necessário" exige a condição de uso escrita '
        + 'pelo profissional.');
    }
    const id = uid();
    RASCUNHOS.set(id, { medicamento: String(b.medicamento ?? ''), dose: String(b.dose ?? ''),
      via: String(b.via ?? 'oral'), tipo: String(b.tipo ?? 'uso_continuo'),
      personId: String(b.personId ?? ''), horarios: (b.horarios as string[]) ?? [],
      condicaoUso: (b.condicaoUso as string) ?? null,
      prescritaEm: (b.prescritaEm as string) ?? null });
    if (eu.role === 'enfermagem') {
      return { id, status: 'rascunho',
        aviso: 'Esquema registrado como rascunho. Ele começa a gerar dose quando você conferir e ativar, '
          + 'e o seu nome fica ao lado de cada dose.' };
    }
    const k = kid(String(b.personId ?? ''));
    const titulo = `Esquema de remédio${k ? ` de ${k.nome}` : ''} para conferir`;
    AVISOS.unshift({ id: uid(), titulo,
      texto: `${titulo}. Ficou como rascunho, com a receita, e só gera dose depois que a Enfermagem `
        + 'conferir e ativar, na Saúde.',
      prioridade: 'normal', entidade: 'prescription', entidadeId: id,
      lida: false, ciente: false, em: new Date().toISOString() });
    return { id, status: 'rascunho',
      aviso: 'Ficou como rascunho e a Enfermagem foi avisada: ela confere a receita e ativa. Até lá não '
        + 'gera dose. A dose de hoje, dê conforme a receita e escreva na ATA.' };
  }

  /**
   * `GET /medications/prescriptions` — os esquemas da casa.
   *
   * Palavra fixa, e ANTES dos ramos `prescriptions/:id/*`. Antes desta rota, o
   * rascunho ficava gravado e invisível, e não havia de onde suspender.
   */
  if (rota === '/medications/prescriptions' && metodo === 'GET') {
    const ROTULO: Record<string, string> = {
      rascunho: 'Rascunho — fora da grade', ativa: 'Na grade', suspensa: 'Suspenso',
    };
    const daPessoa = (id: string) => KIDS.find((k) => k.id === id)?.nome ?? '(fora do seu alcance)';
    const esquemas = [
      ...[...RASCUNHOS.entries()].map(([id, r]) => ({
        id, medicamento: r.medicamento, dose: r.dose, via: r.via, tipo: r.tipo,
        status: 'rascunho', rotulo: ROTULO.rascunho,
        acolhido: { id: r.personId, nome: daPessoa(r.personId) },
        condicaoUso: r.condicaoUso, prescritor: null,
        inicio: HOJE, fim: null, horarios: r.horarios,
        assinadaPor: null, assinadaEm: null, motivoDaSuspensao: null,
        soEnfermagem: false, motivoSoEnfermagem: null,
      })),
      ...ESQUEMAS,
    ];
    return { esquemas,
      aviso: 'Rascunho NÃO está na grade: ele só começa a gerar dose quando alguém confere e '
        + 'ativa. Suspender é o contrário — tira da grade a partir de hoje, e o que já foi '
        + 'confirmado continua registrado.' };
  }
  /*
   * O PROTOCOLO (§11.3) e a pendência institucional 33.4.1.
   *
   * Enquanto a instituição não decide quem administra em cada período, vale o
   * padrão mais protetivo: somente Enfermagem. A demonstração mostra a casa
   * com o diurno DEFINIDO e o noturno ainda em aberto — que é a situação real
   * da maioria das casas, e é o que a tela precisa saber dizer.
   */
  if (rota === '/medications/protocol' && metodo === 'GET') {
    return { periodos: PROTOCOLO, historico: true,
      respostaDaFundacao:
        'A Enfermagem atende das 9h às 17h; fora disso, quem administra é o educador de '
        + 'plantão, conforme a bula do acolhido. O que existe agora é a exceção por '
        + 'MEDICAMENTO — o que só a Enfermagem dá —, marcada no próprio esquema, com motivo '
        + 'escrito.' };
  }
  /* Cada decisão, com o que valia antes (migração 0860). Lê quem alcança a
     casa: a educadora tem o direito de saber quando a regra mudou. */
  if (rota === '/medications/protocol-history' && metodo === 'GET') {
    return DECISOES_PROTOCOLO;
  }
  if (rota === '/medications/authorizations' && metodo === 'GET') {
    return AUTORIZACOES.map((a) => ({ ...a,
      vigente: (a.ate == null || a.ate >= HOJE) }));
  }
  /*
   * A EXCEÇÃO POR MEDICAMENTO (0930).
   *
   * Substituiu o protocolo por período e a autorização nominal, que decidiam
   * quem podia dar remédio em cada turno. A Fundação respondeu em 08/09/2026:
   * a Enfermagem atende das 9h às 17h e o educador de plantão dá o resto.
   */
  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[3] === 'nurse-only'
      && metodo === 'POST') {
    if (!['enfermagem', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Somente a Enfermagem, a coordenação ou a gestão marcam um '
        + 'medicamento como exclusivo da Enfermagem.');
    }
    const e = ESQUEMAS.find((x) => x.id === seg[2]);
    if (!e) return new Recusa(404, 'Esquema não encontrado.');
    const motivoE = String(b.motivo ?? '').trim();
    if (motivoE.length < 15) {
      return new Recusa(400, 'Escreva por que este medicamento exige a Enfermagem. Quem ler '
        + 'daqui a seis meses precisa entender a decisão.');
    }
    const querMarcar = b.soEnfermagem === true;
    if (e.soEnfermagem === querMarcar) {
      return { ok: true, mudou: false,
        aviso: 'Este esquema já estava assim. Nada foi registrado — marcar duas vezes o mesmo '
          + 'estado não é decisão.' };
    }
    EXCECOES_MEDICAMENTO.unshift({ id: uid(), prescriptionId: e.id,
      antes: e.soEnfermagem, depois: querMarcar, motivo: motivoE,
      por: eu.fullName, quando: new Date().toISOString() });
    e.soEnfermagem = querMarcar;
    e.motivoSoEnfermagem = querMarcar ? motivoE : null;
    return { ok: true, mudou: true,
      aviso: querMarcar
        ? 'Marcado: só a Enfermagem administra este medicamento. O educador que tentar '
          + 'confirmar lê o motivo que você escreveu.'
        : 'Desmarcado: o educador de plantão volta a poder dar este medicamento. O que valia '
          + 'antes continua registrado.' };
  }
  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[3] === 'nurse-only-history'
      && metodo === 'GET') {
    return EXCECOES_MEDICAMENTO.filter((x) => x.prescriptionId === seg[2]);
  }
  /* SUSPENDER — só o que está na grade, e a orientação é obrigatória. */
  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[3] === 'suspend'
      && metodo === 'POST') {
    if (!['enfermagem', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Somente a Enfermagem suspende um esquema.');
    }
    const e = ESQUEMAS.find((x) => x.id === seg[2]);
    if (!e) return new Recusa(404, 'Prescrição não encontrada.');
    if (e.status !== 'ativa') {
      return new Recusa(400, e.status === 'suspensa'
        ? 'Este esquema já está suspenso.'
        : `Só se suspende um esquema ativo. Este está como "${e.status}".`);
    }
    if (String(b.motivo ?? '').trim().length < 3) {
      return new Recusa(400, 'Informe a orientação que motivou a suspensão.');
    }
    e.status = 'suspensa'; e.rotulo = 'Suspenso';
    e.motivoDaSuspensao = String(b.motivo).trim();
    e.suspensaEm = new Date().toISOString();
    // A MESMA regra do servidor, e é uma regra de três partes:
    //
    //  * a dose que AINDA NÃO chegou a hora sai da grade — com estado próprio
    //    e a orientação escrita ao lado. Nada é apagado;
    //  * a dose já confirmada fica exatamente como está: suspender não apaga o
    //    que a criança tomou;
    //  * e a dose que passou da hora e ninguém confirmou CONTINUA pendente. Ela
    //    não foi suspensa — ficou sem resposta, e alguém ainda deve essa
    //    resposta. Suspender hoje não é caneta para apagar a manhã.
    const agora = new Date().toISOString();
    let retiradas = 0;
    for (const d of DOSES) {
      if (d.medicamento !== e.medicamento || !d.pendente || d.horario <= agora) continue;
      d.pendente = false;
      d.estado = 'suspenso_conforme_orientacao';
      d.rotulo = 'Suspenso conforme orientação';
      d.observacao = `Esquema suspenso: ${e.motivoDaSuspensao}`;
      retiradas += 1;
    }
    return { ok: true, status: 'suspensa', dosesRetiradasDaGrade: retiradas,
      aviso: retiradas > 0
        ? `${retiradas === 1 ? '1 dose ainda por vir saiu' : `${retiradas} doses ainda por vir saíram`} da grade de hoje, com a orientação `
          + 'escrita ao lado. O que já foi confirmado continua registrado.'
        : 'Não havia dose por vir hoje. O que já foi confirmado continua registrado.' };
  }

  /** `POST /medications/prescriptions/:id/sign` — é a assinatura que faz valer. */
  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[3] === 'sign' && metodo === 'POST') {
    if (eu.role !== 'enfermagem') {
      return new Recusa(403,
        'Quem ativa o esquema é a Enfermagem. O rascunho fica na lista e ela confere a receita.');
    }
    const r = RASCUNHOS.get(seg[2]);
    if (!r) return new Recusa(404, 'Prescrição não encontrada ou já assinada.');
    RASCUNHOS.delete(seg[2]);
    // Assinada: as doses do dia entram na grade da casa.
    for (const h of (r.horarios.length ? r.horarios : ['08:00'])) {
      DOSES.push({ id: uid(), personId: r.personId,
        horario: emHoras(Number(h.split(':')[0]), Number(h.split(':')[1] ?? 0)),
        medicamento: r.medicamento, dose: r.dose, via: r.via, tipo: r.tipo,
        condicaoUso: r.condicaoUso,
        estado: 'aguardando_confirmacao', rotulo: 'Aguardando confirmação',
        pendente: true, confirmadaPor: null, administradaEm: null, observacao: null });
    }
    ESQUEMAS.unshift({ id: seg[2], medicamento: r.medicamento, dose: r.dose, via: r.via,
      tipo: r.tipo, status: 'ativa', rotulo: 'Na grade',
      acolhido: { id: r.personId, nome: KIDS.find((k) => k.id === r.personId)?.nome ?? '—' },
      condicaoUso: r.condicaoUso, prescritor: null,
      /* A data do papel atravessa o rascunho até o esquema (fase 140): perdê-la
         na assinatura seria pedir a informação e jogá-la fora. */
      prescritaEm: r.prescritaEm ?? null,
      inicio: HOJE, fim: null,
      horarios: r.horarios, assinadaPor: eu.fullName, assinadaEm: new Date().toISOString(),
      motivoDaSuspensao: null, soEnfermagem: false, motivoSoEnfermagem: null });
    return { ok: true, status: 'ativa',
      aviso: `Esquema ativado por você. ${r.medicamento} entrou na grade da casa — a partir `
        + 'de agora existe dose para alguém confirmar, uma a uma.' };
  }

  /** `GET /medications/stock?houseId=` — o armário, sem mínimo calculado. */
  if (rota === '/medications/stock' && metodo === 'GET') {
    const hoje = new Date(isoNaInstituicao(HOJE)).getTime();
    return ESTOQUE.map((i) => {
      const dias = i.validade
        ? Math.ceil((new Date(isoNaInstituicao(i.validade)).getTime() - hoje) / 86_400_000) : null;
      return {
        id: i.id, medicamento: i.medicamento, quantidade: i.quantidade, unidade: i.unidade,
        individual: i.personId != null,
        acolhido: i.personId ? (kid(i.personId)?.nome ?? '(fora do seu alcance)') : null,
        validade: i.validade, diasParaVencer: dias,
        validadeProxima: dias !== null && dias <= 30,
        estoqueBaixo: i.estoqueBaixo, atualizadoEm: i.atualizadoEm,
        saldoNegativo: i.quantidade < 0,
        aviso: i.quantidade < 0
          ? 'Saiu mais do que havia registrado — conferir o armário e fazer a contagem.' : null,
      };
    });
  }

  /**
   * `POST /medications/stock` — as DUAS ações (§8.4).
   *
   * `entrada` soma o que chegou; `contagem` substitui pelo que foi conferido,
   * exige motivo e grava a diferença. O protótipo recusa nos mesmos pontos em
   * que o banco recusa: é o que faz a demonstração valer como conversa com a
   * equipe, e não como propaganda.
   */
  if (rota === '/medications/stock' && metodo === 'POST') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Sem permissão para movimentar estoque.');
    }
    const tipo = String(b.tipo ?? '');
    if (tipo !== 'entrada' && tipo !== 'contagem') {
      return new Recusa(400, 'Informe tipo: "entrada" (chegou remédio, soma) ou "contagem" '
        + '(conferência do armário, substitui).');
    }
    const q = Number(b.quantidade);
    if (!Number.isFinite(q) || q < 0) return new Recusa(400, 'Quantidade inválida.');
    if (tipo === 'entrada' && q === 0) return new Recusa(400, 'Entrada de zero não é entrada.');
    const motivo = String(b.motivo ?? '').trim();
    if (tipo === 'contagem' && motivo.length < 3) {
      return new Recusa(400, 'A contagem exige motivo: o que foi conferido, e por quê.');
    }
    const origem = tipo === 'entrada' && b.origem ? String(b.origem) : null;
    if (origem && !ORIGENS_MOCK[origem]) {
      return new Recusa(400, `De onde veio o remédio: ${Object.values(ORIGENS_MOCK).join(', ')}.`);
    }
    const nome = String(b.medicamento ?? '');
    const pid = (b.personId as string | undefined) ?? null;
    let item = ESTOQUE.find((x) => x.medicamento === nome && x.personId === pid);
    if (!item) {
      item = { id: uid(), medicamento: nome, quantidade: 0, unidade: String(b.unidade ?? 'unidade'),
               personId: pid, validade: (b.validade as string | undefined) ?? null,
               estoqueBaixo: false, atualizadoEm: new Date().toISOString() };
      ESTOQUE.push(item);
    }
    const anterior = item.quantidade;
    item.quantidade = tipo === 'entrada' ? anterior + q : q;
    // Validade: na entrada fica a MAIS PRÓXIMA; na contagem, o que foi conferido.
    const nova = (b.validade as string | undefined) ?? null;
    if (nova) {
      item.validade = tipo === 'entrada' && item.validade
        ? (item.validade < nova ? item.validade : nova) : nova;
    }
    item.atualizadoEm = new Date().toISOString();
    const diferenca = tipo === 'entrada' ? q : item.quantidade - anterior;
    /* E A DIFERENÇA FICA MESMO NO HISTÓRICO. A frase abaixo dizia isso desde
       sempre, e não havia histórico: o servidor de mentira prometia melhor do
       que entregava, que é a outra metade do §6.14. */
    MOVIMENTOS[item.id] = [
      { id: uid(), tipo: tipo === 'entrada' ? 'entrada' : 'ajuste',
        quantidade: diferenca, motivo: motivo || null,
        quando: new Date().toISOString(), por: eu.fullName,
        origem: origem ? ORIGENS_MOCK[origem] : null,
        lote: tipo === 'entrada' ? (String(b.lote ?? '').trim() || null) : null,
        validadeDoLote: tipo === 'entrada' ? ((b.validade as string | undefined) ?? null) : null },
      ...(MOVIMENTOS[item.id] ?? []),
    ];
    return {
      id: item.id, ok: true, tipo, anterior, quantidade: item.quantidade, diferenca,
      aviso: tipo === 'entrada'
        ? `Entrada registrada: ${anterior} + ${q} = ${item.quantidade} ${item.unidade}(s).`
        : `Contagem registrada: de ${anterior} para ${item.quantidade} ${item.unidade}(s). `
          + 'A diferença ficou no histórico, com o motivo e o seu nome.',
    };
  }

  /**
   * `GET /medications/stock/:id/movements` — a história, e não o saldo.
   *
   * Cronológico e SEM contagem por pessoa: cada linha tem autor, e somar
   * movimento por educador é medir gente.
   */
  if (seg[0] === 'medications' && seg[1] === 'stock' && seg[3] === 'movements'
      && metodo === 'GET') {
    const item = ESTOQUE.find((x) => x.id === seg[2]);
    if (!item) {
      return new Recusa(404,
        'Este item do armário não foi encontrado, ou está fora do seu alcance.');
    }
    const linhas = MOVIMENTOS[item.id] ?? [];
    return {
      medicamento: item.medicamento, unidade: item.unidade,
      quantidadeAgora: item.quantidade,
      cortado: linhas.length >= 200,
      linhas: linhas.slice(0, 200),
    };
  }

  /** `POST /medications/stock/:id/saida` — descarte, perda e devolução (fase 161). */
  if (seg[0] === 'medications' && seg[1] === 'stock' && seg[3] === 'saida' && metodo === 'POST') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Sem permissão para movimentar estoque.');
    }
    const tipo = String(b.tipo ?? '');
    if (!SAIDAS_MOCK[tipo]) {
      return new Recusa(400, `Diga que saída é: ${Object.values(SAIDAS_MOCK).join('; ')}.`);
    }
    const qtd = Number(b.quantidade);
    if (!Number.isFinite(qtd) || qtd <= 0) return new Recusa(400, 'A quantidade que saiu é maior que zero.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) {
      return new Recusa(400, 'Escreva o motivo (pelo menos 10 caracteres): é ele que a prestação de contas lê.');
    }
    const item = ESTOQUE.find((x) => x.id === seg[2]);
    if (!item) return new Recusa(404, 'Item do estoque não encontrado, ou fora do seu alcance.');
    if (item.quantidade < qtd) {
      return new Recusa(400, `O armário registra ${item.quantidade} e a saída é de ${qtd}. `
        + 'Faça a contagem antes. Ela corrige o saldo com o motivo.');
    }
    item.quantidade -= qtd; item.atualizadoEm = new Date().toISOString();
    MOVIMENTOS[item.id] = [{ id: uid(), tipo, quantidade: -qtd, motivo, quando: new Date().toISOString(),
                             por: eu.fullName }, ...(MOVIMENTOS[item.id] ?? [])];
    return { ok: true, quantidade: item.quantidade,
             aviso: `${SAIDAS_MOCK[tipo].split(' (')[0]} registrada, com o motivo. O armário fica com ${item.quantidade}.` };
  }

  /** `GET /medications/metrics` — da CASA, por remédio em ordem alfabética (fase 161). */
  if (rota === '/medications/metrics' && metodo === 'GET') {
    if (!['enfermagem', 'equipe_tecnica', 'lider_diurno', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'As métricas do armário são da Enfermagem, da técnica, do líder e da coordenação.');
    }
    return metricasDoArmario();
  }
  if ((rota === '/medications/stock/report/export' || rota === '/medications/purchases/export')
      && metodo === 'POST') {
    if (!['enfermagem', 'equipe_tecnica', 'lider_diurno', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Os relatórios do armário são da Enfermagem, da técnica, do líder e da coordenação.');
    }
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const m = metricasDoArmario();
    const armario = rota.includes('stock');
    const f = armario ? {
      titulo: 'Relatório do armário de medicamentos', subtitulo: `${CASA.code} · ${CASA.name}`,
      identificacao: [
        { rotulo: 'Doses administradas', valor: String(m.doses.administradas) },
        { rotulo: 'Itens a conferir (saldo negativo)', valor: String(m.armario.negativos) },
      ],
      secoes: [{ titulo: 'Movimentação por medicamento', tabela: {
        cabecalho: ['Medicamento', 'Entrada', 'Administrado', 'Descarte', 'Perda', 'Devolução', 'Levado pelo acolhido'],
        linhas: m.porRemedio.map((r) => [r.remedio, String(r.entrada), String(r.consumo), String(r.descarte),
          String(r.perda), String(r.devolucao), String(r.saidaComAcolhido)]) } }],
      geradoPor: eu.fullName, cargo: cargoNoDocumento(eu.role), assinatura: true,
      ressalva: 'Números referentes à unidade no período, sem identificação de acolhido ou de '
        + 'profissional. Itens com saldo negativo indicam medicação administrada sem entrada '
        + 'correspondente e devem ser conferidos no armário.',
    } : (() => {
      /* As mesmas linhas e contas do servidor (`exportarCompras`, fase 341): o período, o gasto
         das notas com valor, as notas sem valor, a soma dos itens e o valor de cada item. */
      const ateW = String(b.ate || HOJE);
      const deW = String(b.de || `${ateW.slice(0, 7)}-01`);
      const br = (d: string) => d.split('-').reverse().join('/');
      const doPeriodo = COMPRAS_MED.filter((c) => c.em >= deW && c.em <= ateW);
      const retiradas = doPeriodo.filter((c) => c.retirada);
      const notas = doPeriodo.filter((c) => !c.retirada).map((c) => {
        const comValor = (c.itensDaNota ?? []).filter((i) => i.valorUnitarioCentavos != null);
        const soma = comValor.length
          ? comValor.reduce((n, i) => n + valorDoItem(i.quantidade, i.valorUnitarioCentavos!), 0) : null;
        return { ...c, soma, diferente: soma != null && c.totalCentavos != null && soma !== c.totalCentavos };
      });
      const gasto = notas.reduce((n, c) => n + (c.totalCentavos ?? 0), 0);
      const semValor = notas.filter((c) => c.totalCentavos == null).length;
      const diferentes = notas.filter((c) => c.diferente).length;
      const semAnexo = notas.filter((c) => !c.temAnexo).length;
      return {
        titulo: 'Notas de compra de medicamentos', subtitulo: `${CASA.code} · ${CASA.name}`,
        identificacao: [
          { rotulo: 'Período', valor: `${br(deW)} a ${br(ateW)}` },
          { rotulo: 'Notas', valor: String(notas.length) },
          ...(retiradas.length ? [{ rotulo: 'Notas retiradas, fora do gasto', valor: String(retiradas.length) }] : []),
          { rotulo: semValor ? 'Gasto das notas com valor' : 'Gasto no período', valor: reaisMock(gasto) },
          ...(semValor ? [{ rotulo: 'Notas sem valor lançado', valor: String(semValor) }] : []),
          ...(diferentes ? [{ rotulo: 'Notas com a soma dos itens diferente do total', valor: String(diferentes) }] : []),
          ...(semAnexo ? [{ rotulo: 'Notas sem documento anexado', valor: String(semAnexo) }] : []),
        ],
        secoes: [
          { titulo: 'Notas fiscais', tabela: {
            cabecalho: ['Data', 'Fornecedor', 'CNPJ', 'Número', 'Total', 'Soma dos itens', 'Lançada por'],
            linhas: notas.map((c) => [br(c.em), c.fornecedor ?? '—', c.cnpj ?? '—', c.nota ?? '—',
              c.totalCentavos != null ? reaisMock(c.totalCentavos) : 'sem valor lançado',
              c.soma != null ? `${reaisMock(c.soma)}${c.diferente ? ' (diferente do total)' : ''}` : '—',
              c.compradoPor ?? '—']) } },
          { titulo: 'Itens das notas', tabela: {
            cabecalho: ['Nota', 'Medicamento', 'Qtd.', 'Valor unit.', 'Valor do item', 'Lote', 'Validade'],
            linhas: notas.flatMap((c) => (c.itensDaNota ?? []).map((i) => [c.nota ?? '—', i.medicamento,
              `${Number(i.quantidade).toLocaleString('pt-BR')} ${i.unidade}`,
              i.valorUnitarioCentavos != null ? reaisMock(i.valorUnitarioCentavos) : '—',
              i.valorUnitarioCentavos != null ? reaisMock(valorDoItem(i.quantidade, i.valorUnitarioCentavos)) : '—',
              i.lote ?? '—', i.validade ? br(i.validade) : '—'])) } },
          ...(retiradas.length ? [{ titulo: 'Notas retiradas', tabela: {
            cabecalho: ['Data', 'Fornecedor', 'Número', 'Total', 'Retirada por', 'Motivo'],
            linhas: retiradas.map((c) => [br(c.em), c.fornecedor ?? '—', c.nota ?? '—',
              c.totalCentavos != null ? reaisMock(c.totalCentavos) : 'sem valor lançado',
              `${c.retirada!.por}, ${br(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(c.retirada!.em)))}`,
              c.retirada!.motivo]) } }] : []),
        ],
        geradoPor: eu.fullName, cargo: cargoNoDocumento(eu.role), assinatura: true,
        ressalva: semValor
          ? 'Valores referentes às compras da unidade no período. O gasto soma apenas as notas com valor lançado.'
          : 'Valores referentes às compras da unidade no período.',
      };
    })();
    return { nomeArquivo: nomeDaFolha(f.titulo), conteudoBase64: gerarDocx(f as any, timbreEmBytes()),
             aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, a finalidade '
               + 'e o horário. (No protótipo a imagem da nota não entra no arquivo.)' };
  }

  /** `POST /medications/stock/:id/flag-low` — estoque baixo é sinalizado à mão (§11.6). */
  if (seg[0] === 'medications' && seg[1] === 'stock' && seg[3] === 'flag-low' && metodo === 'POST') {
    const item = ESTOQUE.find((x) => x.id === seg[2]);
    if (!item) return new Recusa(404, 'Não encontrado.');
    if (!['enfermagem', 'equipe_tecnica', 'coordenador'].includes(eu.role)) {
      return new Recusa(403, 'Somente Enfermagem ou equipe técnica sinalizam estoque baixo.');
    }
    item.estoqueBaixo = b.baixo !== false;
    return { ok: true, estoqueBaixo: item.estoqueBaixo };
  }

  /** `GET /nursing/panel?houseId=&date=` — todos os acolhidos, inclusive sem medicação. */
  if (rota === '/nursing/panel' && metodo === 'GET') {
    const data = String(q.get('date') ?? HOJE);
    const acolhidos = todosKids().map((k) => {
      const doses = DOSES.filter((d) => d.personId === k.id);
      const pendentes = doses.filter((d) => d.pendente);
      const triagens = TRIAGENS.filter((t) => t.personId === k.id && !t.assinada);
      return {
        acolhidoId: k.id, nome: k.nome, nomeCivil: k.civil, idade: k.idade,
        // Dois formatos, de propósito, como no servidor: o PAINEL devolve a
        // descrição crua ("Amendoim e derivados") e a tela põe o rótulo; a
        // GRADE devolve já rotulada, porque ao lado de uma dose o nome sozinho
        // se lê como o que dar. Aqui os dados nascem rotulados, então o painel
        // tira o prefixo — era o que produzia "Alergia a Alergia a Amendoim".
        alergias: alergiasDe(k).join(', ') || null,
        restricoes: restricoesDe(k).map((r) => r.restriction).join(' · ') || null,
        condicoes: [...(k.alerta && k.alerta.tipo === 'condicao' ? [k.alerta.descricao] : []),
          ...(k.condicoesExtras ?? []).filter((c: any) => c.kind === 'condicao').map((c: any) => String(c.description))]
          .join(' · ') || null,
        dosesPrevistas: doses.length,
        proximaDose: pendentes[0]?.horario ?? null,
        ultimaDose: doses.find((d) => !d.pendente)?.administradaEm ?? null,
        dosesPendentes: pendentes.length,
        evolucoesAguardandoTriagem: triagens.length,
        // Antes eram três valores escritos na mão, porque não havia atendimento
        // nenhum no protótipo de onde tirá-los. Agora saem da mesma lista que o
        // histórico lê — e o retorno do Bruno aparece no painel e na folha
        // dizendo a mesma coisa.
        internacaoEmAndamento: ATENDIMENTOS.some(
          (a) => a.personId === k.id && a.tipo === 'internacao' && a.status === 'em_andamento'),
        retornoPendente: ATENDIMENTOS
          .filter((a) => a.personId === k.id && a.status === 'retorno_pendente' && a.retornoEm)
          .map((a) => a.retornoEm!)
          .sort()[0] ?? null,
        receitaVencendo: null,
        semMedicacaoPrevista: doses.length === 0,
      };
    });
    return {
      data,
      hoje: HOJE,
      receitaVencendoAncoradaEm: HOJE,
      revendoOutroDia: data !== HOJE,
      total: acolhidos.length,
      resumo: {
        comMedicacao: acolhidos.filter((a) => !a.semMedicacaoPrevista).length,
        semMedicacao: acolhidos.filter((a) => a.semMedicacaoPrevista).length,
        dosesPendentes: acolhidos.reduce((n, a) => n + a.dosesPendentes, 0),
        triagensPendentes: TRIAGENS.filter((t) => !t.assinada).length,
        internacoes: 0,
      },
      acolhidos,
      aviso: 'Indicadores operacionais. Não constituem diagnóstico nem prioridade clínica automática.',
    };
  }

  /** `GET /nursing/triage?houseId=` — a fila do que ainda não foi assinado. */
  if (rota === '/nursing/triage' && metodo === 'GET') {
    const leTriagem = LEEM_O_SIGILO.includes(eu.role);
    return TRIAGENS.filter((t) => !t.assinada).map((t) => {
      const horas = Math.floor((Date.now() - new Date(t.enviadaEm).getTime()) / 3_600_000);
      /* O sigiloso, para quem não lê, só diz que existe (fase 297, como o servidor). */
      if (t.sigiloso && !leTriagem) {
        return {
          id: t.id, acolhidoId: t.personId, acolhido: kid(t.personId)?.nome ?? '—',
          casa: 'AI3 · Casa 03', tipo: t.tipoSemDetalhe ?? 'Atendimento', quando: t.enviadaEm,
          acompanhante: t.enviadaPor,
          status: t.pedidoComplemento ? 'complemento_solicitado' : 'aguardando_triagem',
          horasNaFila: horas, foraDoPrazo: horas > 24, sigiloso: true,
        };
      }
      return {
        id: t.id, acolhidoId: t.personId, acolhido: kid(t.personId)?.nome ?? '—',
        casa: 'AI3 · Casa 03', tipo: t.tipo, quando: t.enviadaEm,
        local: null, especialidade: null, acompanhante: t.enviadaPor,
        quemLevou: t.quemLevou ?? null,
        comportamentoAoChegar: t.comportamentoAoChegar ?? null,
        comportamentoAoSair: t.comportamentoAoSair ?? null,
        estadoRetorno: t.resumo, receita: t.receita ?? null,
        orientacoes: t.orientacoes ?? null, restricoes: null,
        prazoRetorno: null, offline: false,
        status: t.pedidoComplemento ? 'complemento_solicitado' : 'aguardando_triagem',
        pedidoComplemento: t.pedidoComplemento,
        horasNaFila: horas,
        // Prazo é acompanhamento, não punição.
        foraDoPrazo: horas > 24,
        sigiloso: !!t.sigiloso,
      };
    });
  }

  /**
   * `POST /nursing/evolutions` — quem acompanhou relata; a Enfermagem tria.
   *
   * A fila de triagem existia e não era alimentada por tela nenhuma: a criança
   * ia ao médico e o sistema não ficava sabendo.
   */
  /**
   * `GET /nursing/evolutions/options` — o tipo sai do ENUM, e as quatro opções do
   * papel (fase 140).
   *
   * **A lista aqui é a do `encounter_kind`, palavra por palavra.** A tela tinha a
   * própria e oferecia `vacina`, que o enum não tem: no servidor de verdade isso
   * era 500, e aqui o servidor de mentira nem sabia da rota. Se estas duas listas
   * divergirem de novo, o `contrato-rotas` e o teste do enum reprovam.
   */
  if ((rota === '/nursing/evolutions/options' || rota.startsWith('/nursing/evolutions/options?')) && metodo === 'GET') {
    /* Os retornos marcados da criança (1665), como o servidor. */
    const daCrianca = q.get('personId');
    const TIPO_AT: Record<string, string> = { consulta: 'Consulta', exame: 'Exame', urgencia: 'Urgência',
      emergencia: 'Emergência', internacao: 'Internação', retorno: 'Retorno', terapia: 'Terapia' };
    const retornosMarcados = !daCrianca ? undefined : ATENDIMENTOS
      .filter((a) => a.personId === daCrianca && a.status === 'retorno_pendente' && a.retornoEm)
      .sort((x, y) => x.retornoEm!.localeCompare(y.retornoEm!))
      .map((a) => ({ id: a.id, retornoEm: a.retornoEm!, quando: a.quando,
        /* O retorno de uma consulta sigilosa não diz a especialidade nem o lugar (fase 287). */
        rotulo: a.sigiloso && !LEEM_O_SIGILO.includes(eu.role) ? 'Retorno de um registro sigiloso'
          : [TIPO_AT[a.tipo] ?? a.tipo, a.especialidade, a.local].filter(Boolean).join(' · ') }));
    return {
      ...(retornosMarcados ? { retornosMarcados } : {}),
      tipos: [
        { cod: 'consulta', label: 'Consulta' },
        { cod: 'exame', label: 'Exame' },
        { cod: 'urgencia', label: 'Urgência' },
        { cod: 'emergencia', label: 'Emergência' },
        { cod: 'internacao', label: 'Internação' },
        { cod: 'retorno', label: 'Retorno' },
        { cod: 'terapia', label: 'Terapia' },
      ],
      comportamentos: [
        { cod: 'tranquila', label: 'Tranquila' },
        { cod: 'ansiosa_temerosa_chorosa', label: 'Ansiosa, temerosa ou chorosa' },
        { cod: 'agressiva', label: 'Agressiva' },
        { cod: 'apatica', label: 'Apática' },
      ],
      aviso: 'Como a criança estava ao chegar e ao sair é observação de dois momentos, para a '
        + 'Enfermagem comparar. Não é avaliação da criança, e não é contada em painel nenhum.',
    };
  }

  if (rota === '/nursing/evolutions' && metodo === 'POST') {
    if (!String(b.quandoAconteceu ?? '')) {
      return new Recusa(400, 'Informe o horário real do atendimento.');
    }
    if (String(b.estadoRetorno ?? '').trim().length < 5) {
      return new Recusa(400, 'Descreva o estado observado no retorno.');
    }
    /* O retorno que esta consulta cumpre (1665): da mesma criança e ainda pendente. */
    const cumpre = b.retornoDe ? ATENDIMENTOS.find((a) => a.id === b.retornoDe
      && a.personId === String(b.personId ?? '') && a.status === 'retorno_pendente') : undefined;
    if (b.retornoDe && !cumpre) {
      return new Recusa(400,
        'Esse retorno já foi registrado ou não é desta criança. Abra a folha de novo para ver os retornos marcados.');
    }
    const k = kid(String(b.personId ?? ''));
    /* O retorno de um registro sigiloso nasce sigiloso (fase 297, como o gatilho da 1692). */
    if (cumpre?.sigiloso) b.sigiloso = true;
    const novoAt = { id: uid(), personId: String(b.personId ?? ''), tipo: String(b.tipo ?? 'consulta'),
      quando: String(b.quandoAconteceu), local: (b.local as string) || null,
      especialidade: (b.especialidade as string) || null, profissional: null, motivo: null,
      desfecho: (b.orientacoes as string) || null,
      status: b.prazoRetorno ? 'retorno_pendente' : 'concluido', retornoEm: (b.prazoRetorno as string) || null,
      retornoFeito: false, sigiloso: b.sigiloso === true, autor: eu.fullName, autorId: eu.id };
    ATENDIMENTOS.unshift(novoAt);
    if (cumpre) { cumpre.status = 'concluido'; cumpre.retornoFeito = true; }
    const TIPO: Record<string, string> = {
      consulta: 'Consulta', exame: 'Exame', urgencia: 'Urgência ou emergência',
      internacao: 'Internação', retorno: 'Retorno', vacina: 'Vacina',
    };
    TRIAGENS = [{
      id: uid(), personId: String(b.personId ?? ''),
      tipo: `${TIPO[String(b.tipo)] ?? 'Atendimento'}${b.especialidade ? ` de ${b.especialidade}` : ''}`,
      tipoSemDetalhe: TIPO[String(b.tipo)] ?? 'Atendimento',
      enviadaPor: eu.fullName, enviadaEm: String(b.quandoAconteceu),
      /* Nas duas direções (regra 14): o que a tela manda, o mock guarda. */
      quemLevou: String(b.acompanhanteNome ?? '').trim() || null,
      /* Os dois momentos do papel (fase 140). */
      comportamentoAoChegar: (b.comportamentoAoChegar as string) || null,
      comportamentoAoSair: (b.comportamentoAoSair as string) || null,
      resumo: String(b.estadoRetorno),
      receita: (b.receita as string) ?? null,
      orientacoes: (b.orientacoes as string) ?? null,
      assinada: false, assinadaPor: null, complemento: null, pedidoComplemento: null,
      sigiloso: b.sigiloso === true, atId: novoAt.id, autorId: eu.id,
    }, ...TRIAGENS];
    if (b.sigiloso === true) {
      SIGILO_SAUDE.push({ atId: novoAt.id, evId: TRIAGENS[0].id, sigiloso: true, motivo: null,
                          por: eu.fullName, em: new Date().toISOString() });
    }
    AVISOS.unshift({ id: uid(), titulo: 'Evolução de Saúde aguardando triagem',
      texto: `Atendimento de ${k?.nome ?? 'acolhido'} registrado por ${eu.fullName}.`,
      prioridade: 'normal', entidade: 'health_evolution', entidadeId: 't0',
      lida: false, ciente: false, em: new Date().toISOString() });
    return { ok: true,
      aviso: 'Evolução registrada e enviada para a triagem da Enfermagem. Receita nova só '
        + 'altera a grade de medicamentos depois que a Enfermagem conferir e assinar.' };
  }

  /** `POST /nursing/evolutions/:id/triage` — assinar, ou devolver pedindo complemento. */
  if (seg[0] === 'nursing' && seg[1] === 'evolutions' && seg[3] === 'triage' && metodo === 'POST') {
    const t = TRIAGENS.find((x) => x.id === seg[2]);
    if (!t) return new Recusa(404, 'Evolução não encontrada.');
    if (!['enfermagem', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Somente a Enfermagem tria e assina Evoluções de Saúde. '
        + 'A coordenação acompanha e cobra a pendência.');
    }
    if (t.assinada) return new Recusa(400, 'Esta evolução já foi triada e assinada.');
    if (b.acao === 'pedir_complemento') {
      if (!String(b.pedido ?? '').trim()) {
        return new Recusa(400, 'Descreva o que falta para o acompanhante complementar.');
      }
      t.pedidoComplemento = String(b.pedido);
      return { ok: true, status: 'complemento_solicitado',
               aviso: 'Devolvida ao acompanhante com o pedido registrado.' };
    }
    t.assinada = true; t.assinadaPor = eu.fullName;
    t.complemento = String(b.complemento ?? '').trim() || null;
    return { ok: true, status: 'assinada',
             aviso: 'Evolução conferida e assinada. Agora a grade de medicamentos pode ser '
               + 'atualizada, se for o caso.' };
  }

  /**
   * `GET /nursing/history/:personId` — a linha única do §7.3.
   *
   * Existia no servidor desde a fase 4 e nunca teve tela. Os rótulos vêm daqui
   * porque no servidor vêm de lá: a tela não mantém uma lista paralela.
   */
  /* Marcar ou tirar o sigilo de um registro de saúde (fase 287). */
  if (seg[0] === 'nursing' && seg[1] === 'health-records' && seg[3] === 'confidential' && metodo === 'POST') {
    const at = b.qual === 'consulta' ? ATENDIMENTOS.find((a) => a.id === seg[2]) : undefined;
    const ev = b.qual === 'atendimento' ? TRIAGENS.find((t) => t.id === seg[2]) : undefined;
    if (!at && !ev) return new Recusa(404, 'Registro de saúde não encontrado, ou fora do seu alcance.');
    const parAt = at ?? ATENDIMENTOS.find((a) => a.id === ev?.atId);
    const parEv = ev ?? TRIAGENS.find((t) => t.atId === at?.id);
    const atual = !!(at?.sigiloso ?? ev?.sigiloso);
    const autorId = at?.autorId ?? ev?.autorId;
    const motivo = String(b.motivo ?? '').trim();
    if (b.sigiloso === true) {
      if (atual) return new Recusa(400, 'Este registro já é sigiloso.');
      if (!(MARCAM_O_SIGILO.includes(eu.role) || autorId === eu.id)) {
        return new Recusa(403, 'Marca como sigiloso quem registrou, a Enfermagem, a técnica ou a coordenação.');
      }
    } else {
      if (!atual) return new Recusa(400, 'Este registro não é sigiloso.');
      if (!TIRAM_O_SIGILO.includes(eu.role)) {
        return new Recusa(403, 'Quem tira o sigilo é a equipe técnica ou a coordenação, com o motivo.');
      }
      if (motivo.length < 5) return new Recusa(400, 'Escreva o motivo de tirar o sigilo.');
    }
    if (parAt) parAt.sigiloso = b.sigiloso === true;
    if (parEv) parEv.sigiloso = b.sigiloso === true;
    SIGILO_SAUDE.push({ atId: parAt?.id ?? null, evId: parEv?.id ?? null, sigiloso: b.sigiloso === true,
                        motivo: motivo || null, por: eu.fullName, em: new Date().toISOString() });
    return { ok: true, aviso: b.sigiloso === true
      ? 'Registro marcado como sigiloso. O conteúdo fica para a Enfermagem, a técnica e a coordenação.'
      : 'O sigilo saiu deste registro, com o seu nome e o motivo.' };
  }
  if (seg[0] === 'nursing' && seg[1] === 'history' && seg.length === 3 && metodo === 'GET') {
    const pid = seg[2];
    const TIPO: Record<string, string> = {
      consulta: 'Consulta', exame: 'Exame', urgencia: 'Urgência', emergencia: 'Emergência',
      internacao: 'Internação', retorno: 'Retorno', terapia: 'Terapia',
    };
    const EST_AT: Record<string, string> = {
      em_andamento: 'Em andamento', concluido: 'Concluído', retorno_pendente: 'Retorno marcado',
    };
    const EST_EV: Record<string, string> = {
      aguardando_triagem: 'Aguardando triagem da Enfermagem',
      complemento_solicitado: 'Devolvida para complemento',
      assinada: 'Conferida e assinada',
    };
    const EST_DOSE: Record<string, string> = {
      aguardando_confirmacao: 'Aguardando confirmação',
      administrado_no_horario: 'Administrado no horário',
      administrado_com_atraso: 'Dada fora do horário previsto',
      recusado: 'Recusado pelo acolhido', nao_administrado: 'Não administrado',
      indisponivel: 'Medicamento indisponível',
      suspenso_conforme_orientacao: 'Suspenso conforme orientação',
      acolhido_ausente: 'Acolhido ausente', incidente: 'Incidente registrado',
    };
    /* O sigilo por registro (fase 287), com a regra do servidor. */
    const le = LEEM_O_SIGILO.includes(eu.role);
    const doSigilo = (campo: 'atId' | 'evId', id: string) => le
      ? SIGILO_SAUDE.filter((m) => m[campo] === id).map(({ sigiloso, motivo, por, em }) => ({ sigiloso, motivo, por, em }))
      : [];
    const sigiloDe = (sig: boolean, autorId?: string) => ({
      sigiloso: sig,
      podeMarcar: !sig && (MARCAM_O_SIGILO.includes(eu.role) || autorId === eu.id),
      podeTirar: sig && TIRAM_O_SIGILO.includes(eu.role),
    });
    const atendimentos = ATENDIMENTOS
      .filter((a) => a.personId === pid)
      .sort((a, x) => (a.quando < x.quando ? 1 : -1))
      .map((a) => a.sigiloso && !le ? {
        id: a.id, tipo: a.tipo, tipoRotulo: TIPO[a.tipo] ?? a.tipo, quando: a.quando, por: a.autor ?? null,
        local: null, especialidade: null, profissional: null, motivo: null, desfecho: null,
        status: null, statusRotulo: null, retornoEm: null, retornoVencido: false,
        conteudoOculto: true, historicoDoSigilo: [], ...sigiloDe(true, a.autorId),
      } : ({
        por: a.autor ?? null, historicoDoSigilo: doSigilo('atId', a.id), ...sigiloDe(!!a.sigiloso, a.autorId),
        id: a.id, tipo: a.tipo, tipoRotulo: TIPO[a.tipo] ?? a.tipo, quando: a.quando,
        local: a.local, especialidade: a.especialidade, profissional: a.profissional,
        motivo: a.motivo, desfecho: a.desfecho,
        status: a.status, statusRotulo: a.retornoFeito ? 'Retorno feito' : (EST_AT[a.status] ?? a.status),
        retornoEm: a.retornoEm,
        // A data que já passou não é histórico: é pendência, e vem escrita.
        retornoVencido: a.status === 'retorno_pendente'
          && a.retornoEm != null && a.retornoEm < HOJE,
      }));
    const evolucoes = TRIAGENS.filter((t) => t.personId === pid).map((t) => t.sigiloso && !le ? {
      id: t.id, tipoRotulo: t.tipoSemDetalhe ?? 'Atendimento', quando: t.enviadaEm, acompanhante: t.enviadaPor,
      estadoRetorno: null, orientacoes: null, quemLevou: null, comportamentoAoChegar: null,
      comportamentoAoSair: null, status: null, statusRotulo: null, complementoEnfermagem: null,
      conteudoOculto: true, historicoDoSigilo: [], ...sigiloDe(true, t.autorId),
    } : ({
      historicoDoSigilo: doSigilo('evId', t.id), ...sigiloDe(!!t.sigiloso, t.autorId),
      id: t.id, tipoRotulo: t.tipo, quando: t.enviadaEm,
      estadoRetorno: t.resumo, orientacoes: null, acompanhante: t.enviadaPor,
      quemLevou: t.quemLevou ?? null,
      comportamentoAoChegar: t.comportamentoAoChegar ?? null,
      comportamentoAoSair: t.comportamentoAoSair ?? null,
      status: t.assinada ? 'assinada'
        : t.pedidoComplemento ? 'complemento_solicitado' : 'aguardando_triagem',
      statusRotulo: EST_EV[t.assinada ? 'assinada'
        : t.pedidoComplemento ? 'complemento_solicitado' : 'aguardando_triagem'],
      complementoEnfermagem: t.complemento,
    }));
    const administracoes = DOSES.filter((d) => d.personId === pid && !d.pendente).map((d) => ({
      previsto: d.horario, estado: d.estado, estadoRotulo: EST_DOSE[d.estado] ?? d.rotulo,
      realizado: d.administradaEm, medicamento: d.medicamento, dose: d.dose,
      por: d.confirmadaPor, observacao: d.observacao,
    }));
    return {
      atendimentos, evolucoes, administracoes,
      pendencias: {
        retornosVencidos: atendimentos.filter((a) => a.retornoVencido).length,
        retornosMarcados: atendimentos.filter(
          (a) => a.status === 'retorno_pendente' && !a.retornoVencido).length,
        internacaoEmAndamento: atendimentos.some(
          (a) => a.tipo === 'internacao' && a.status === 'em_andamento'),
        evolucoesAguardandoTriagem: evolucoes.filter((e) => e.status !== 'assinada').length,
      },
      aviso: 'O histórico é a linha única do acolhido: atendimento, evolução de quem '
        + 'acompanhou e dose administrada, na ordem em que aconteceram. Ele não resume, '
        + 'não conclui e não ordena por gravidade — quem lê é quem interpreta.',
    };
  }

  /** `GET /nursing/summary/:personId/issues` — o que já saiu, e para quê. */
  if (seg[0] === 'nursing' && seg[1] === 'summary' && seg[3] === 'issues' && metodo === 'GET') {
    return RESUMOS.filter((r) => r.personId === seg[2])
      .sort((a, b2) => (a.em < b2.em ? 1 : -1))
      .map((r) => ({
        id: r.id, finalidade: r.finalidade, geradoEm: r.em,
        baixadoEm: r.baixadoEm ?? null, versaoOffline: r.offline ?? false, por: r.por,
      }));
  }

  /** `POST /nursing/summary/issues/:id/download` — quem retirou o papel, e quando. */
  if (seg[0] === 'nursing' && seg[1] === 'summary' && seg[2] === 'issues'
      && seg[4] === 'download' && metodo === 'POST') {
    const r = RESUMOS.find((x) => x.id === seg[3]);
    if (!r) return new Recusa(404, 'Emissão não encontrada.');
    r.baixadoEm = new Date().toISOString();
    return { ok: true };
  }

  /** `POST /nursing/summary/:personId` — emissão com finalidade registrada (§7.4). */
  if (seg[0] === 'nursing' && seg[1] === 'summary' && seg.length === 3 && metodo === 'POST') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Seu cargo não emite Resumo de Saúde.');
    }
    if (!FINALIDADES_RESUMO.includes(String(b.finalidade ?? ''))) {
      return new Recusa(400, `Informe a finalidade da emissão: ${FINALIDADES_RESUMO.join(', ')}.`);
    }
    RESUMOS.push({ id: uid(), personId: seg[2], finalidade: String(b.finalidade),
      por: eu.fullName, em: new Date().toISOString() });
    return { ok: true, aviso: 'Resumo de Saúde gerado com o mínimo necessário: identificação, '
      + 'alergias, restrições, condições relevantes, medicamentos ativos e atendimentos '
      + 'recentes. Sem dados bancários, conteúdo judicial nem narrativas. A finalidade e o '
      + 'download ficaram registrados com o seu nome.' };
  }

  // ---- ocorrências: as rotas do servidor (§13)
  //
  // Chamava /incidents/categories, /:id/note, /:id/close e /:id/reopen. O
  // catálogo é /incidents/catalog; a nota é uma SÍNTESE; fechar e reabrir são
  // a MESMA rota de revisão, com decisões opostas. E /categories casava com
  // GET /incidents/:id: o servidor leria "categories" como um id.

  /* Abrir anexo: palavra fixa antes de `/incidents/:id`. */
  if (seg[0] === 'incidents' && seg[1] === 'attachments' && seg[3] === 'open'
      && metodo === 'POST') {
    const a = ANEXOS.find((x) => x.id === seg[2]);
    if (!a) return new Recusa(404, 'Anexo não encontrado.');
    if (a.restrito && !['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Anexo restrito. Você pode ver que ele existe; abri-lo cabe à '
        + 'equipe técnica e à coordenação.');
    }
    if (a.restrito && String(b.finalidade ?? '').trim().length < 15) {
      return new Recusa(400, 'Descreva a finalidade da abertura (mínimo 15 caracteres).');
    }
    /* AS DUAS FORMAS, como o servidor (fase 108): com o papel guardado aqui
       dentro vem `arquivo`; por referência vem o caminho no Drive. */
    return {
      referencia: a.arquivo ? null : a.referencia, tipo: a.tipo, nome: a.nome,
      arquivo: a.arquivo
        ? { nome: a.nomeDoArquivo ?? a.nome, tipo: a.mime ?? 'application/pdf',
            conteudo: a.arquivo }
        : null,
      aviso: a.arquivo
        ? 'Abertura registrada em auditoria, com o seu nome e o horário.'
        : 'Abertura registrada em auditoria. O arquivo está no Drive da instituição, '
          + 'no caminho abaixo.',
    };
  }

  if (seg[0] === 'incidents' && seg[2] === 'attachments' && metodo === 'POST') {
    const o = OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new Recusa(404, 'Ocorrência não encontrada.');
    const tipo = TIPOS_ANEXO.find((t) => t.cod === String(b.tipo ?? ''));
    if (!tipo) {
      return new Recusa(400,
        'Escolha o tipo do anexo: ' + TIPOS_ANEXO.map((t) => t.label).join('; ') + '.');
    }
    const nome = String(b.nome ?? '').trim();
    if (!nome) return new Recusa(400, 'Informe um nome de exibição para o anexo.');
    // §3.3 — a mesma recusa do servidor, pelas mesmas expressões.
    if (/\d{11}|\d{3}\.?\d{3}\.?\d{3}-?\d{2}/.test(nome)
        || /\b(hiv|aids|soropositiv|cid[\s-]?\d|autis|esquizo|depress|transtorn|psiquiatr)/i.test(nome)) {
      return new Recusa(400, 'O nome do arquivo não pode conter CPF, diagnóstico ou '
        + 'referência judicial. Use um nome neutro; o conteúdo fica protegido dentro do anexo.');
    }
    const varios: any[] = Array.isArray(b.anexos) ? b.anexos : [];
    if (!String(b.referencia ?? '').trim() && !String(b.conteudo ?? '').trim() && !varios.length) {
      return new Recusa(400, 'Anexe o documento digitalizado, ou informe onde ele está: a '
        + 'pasta ou o link no Drive da instituição.');
    }
    if (tipo.exigeJustificativa && String(b.justificativa ?? '').trim().length < 15) {
      return new Recusa(400,
        'Foto exige justificativa: para que ela é necessária e qual autorização a ampara.');
    }
    /* Até dez de uma vez (fase 233), com o mesmo tipo e o nome numerado, como no servidor. */
    if (varios.length) {
      const recusa = recusaDosAnexos(varios.map((a) => bytesDoBase64(String(a?.conteudo ?? ''))));
      if (recusa) return new Recusa(400, recusa);
      const novos = varios.map((a, k) => {
        const c = String(a.conteudo ?? '');
        const exibicao = varios.length > 1 ? `${nome} (${k + 1} de ${varios.length})` : nome;
        return { id: uid(), ocorrenciaId: o.id, tipo: tipo.cod, nome: exibicao, referencia: null,
          restrito: b.restrito ?? tipo.restritoPorPadrao, autor: eu.fullName, arquivo: c,
          nomeDoArquivo: String(a.nomeArquivo ?? '').trim() || exibicao,
          mime: c.startsWith('JVBER') ? 'application/pdf' : c.startsWith('iVBOR') ? 'image/png' : 'image/jpeg' };
      });
      ANEXOS = [...ANEXOS, ...novos];
      return { id: novos[0].id, ids: novos.map((x) => x.id),
        aviso: `${novos.length === 1 ? 'Anexo guardado' : `${novos.length} anexos guardados`} no sistema. `
          + 'Quem abrir vê o documento, e a abertura fica registrada.' };
    }
    const conteudo = String(b.conteudo ?? '').trim();
    ANEXOS = [...ANEXOS, {
      id: uid(), ocorrenciaId: o.id, tipo: tipo.cod, nome,
      referencia: conteudo ? null : String(b.referencia ?? '').trim(),
      restrito: b.restrito ?? tipo.restritoPorPadrao, autor: eu.fullName,
      /* O protótipo guarda o base64 em memória, que é o que ele tem. O
         servidor guarda os bytes em `ARQUIVOS_DIR` e só a chave no banco. */
      arquivo: conteudo || null,
      nomeDoArquivo: conteudo ? (String(b.nomeArquivo ?? '').trim() || nome) : null,
      mime: conteudo ? 'application/pdf' : null,
    }];
    return { id: ANEXOS[ANEXOS.length - 1].id,
      aviso: conteudo
        ? 'Anexo guardado no sistema. Quem abrir vê o documento, e a abertura fica registrada.'
        : 'Anexo registrado por referência: o arquivo continua no Drive da instituição.' };
  }

  /*
   * Fala espontânea e sinais observados (§13.2), DEPOIS da abertura — que é
   * quando a criança fala de verdade. As mesmas três recusas do servidor:
   * vazio não registra, ocorrência fechada não recebe, e o registro é único.
   */
  if (seg[0] === 'incidents' && seg[2] === 'protected' && metodo === 'POST') {
    const o = OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new Recusa(404, 'Ocorrência não encontrada, ou fora do seu alcance.');
    const fala = String(b.falaEspontanea ?? '').trim();
    const sinais = String(b.sinaisObservados ?? '').trim();
    if (!fala && !sinais) {
      return new Recusa(400,
        'Escreva ao menos a fala espontânea ou os sinais observados. Este registro é um só por '
        + 'ocorrência, e depois de gravado não se reescreve.');
    }
    if (o.status === 'fechada') {
      return new Recusa(400,
        'A ocorrência está fechada e a cópia documental dela já foi arquivada. Para acrescentar '
        + 'algo, peça a reabertura à equipe técnica. A reabertura fica registrada, e o que '
        + 'você escrever depois nasce datado do dia em que foi escrito.');
    }
    if (o.falaEspontanea || o.sinaisObservados) {
      // Não diz o que já está lá: quem não pode LER o conteúdo protegido não
      // fica sabendo o que ele diz por causa de uma recusa.
      return new Recusa(400,
        'Esta ocorrência não recebe outro registro protegido: ele é único e não se reescreve. '
        + 'Escreva um relato em seu nome. Ele fica ao lado, com a sua assinatura e a sua hora, '
        + 'e ninguém o altera depois.');
    }
    o.falaEspontanea = fala || null;
    o.sinaisObservados = sinais || null;
    o.protegidoPor = eu.fullName;
    o.protegidoPorCargo = eu.role;
    o.protegidoEm = new Date().toISOString();
    return { ok: true, aviso: 'Registrado. Este conteúdo não aparece para colegas do plantão.' };
  }

  /* Contenção (§13.3): cinco campos obrigatórios, e nenhuma avaliação. */
  if (seg[0] === 'incidents' && seg[2] === 'restraint' && metodo === 'POST') {
    const o = OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new Recusa(404, 'Ocorrência não encontrada.');
    if (CONTENCOES[o.id]) {
      return new Recusa(400, 'Esta contenção já foi registrada e não é reescrita.');
    }
    const obrigatorios: [string, string][] = [
      ['antecedentes', 'fatos antecedentes'], ['local', 'local'],
      ['presentes', 'pessoas presentes'], ['tentativasAnteriores', 'tentativas anteriores'],
      ['metodo', 'método utilizado'],
    ];
    const faltando = obrigatorios.filter(([k]) => !String(b[k] ?? '').trim());
    if (faltando.length) {
      return new Recusa(400,
        'Registro de contenção exige: ' + faltando.map(([, l]) => l).join(', ') + '.');
    }
    CONTENCOES[o.id] = { ...b, registradoPor: eu.fullName, em: new Date().toISOString() };
    return { ok: true,
      aviso: 'Registrado. O sistema não avalia se a medida foi adequada — a análise é da '
        + 'equipe técnica.' };
  }

  /*
   * As rotas da comunicação externa. Ficam ANTES de `/incidents/:id`:
   * `['incidents','communications']` tem o mesmo tamanho de
   * `['incidents', id]` — palavra fixa primeiro, como no servidor.
   */
  if (rota === '/incidents/communications' && metodo === 'GET') {
    return COMUNICACOES.map((c) => ({ ...c }));
  }

  if (rota === '/incidents/communications' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403,
        'A comunicação externa é registrada pela equipe técnica ou pela coordenação.');
    }
    if (!ORGAOS_EXTERNOS.some((o) => o.cod === String(b.orgao ?? ''))) {
      return new Recusa(400, 'Órgão inválido.');
    }
    if (!CANAIS_EXTERNOS.some((c) => c.cod === String(b.canal ?? ''))) {
      return new Recusa(400, 'Canal inválido.');
    }
    if (String(b.resumo ?? '').trim().length < 20) {
      return new Recusa(400, 'Descreva o teor da comunicação (mínimo 20 caracteres).');
    }
    if (!String(b.destinatarioFuncional ?? '').trim()) {
      return new Recusa(400,
        'Informe o destinatário funcional (o cargo ou setor), não o nome de uma pessoa.');
    }
    const nova: ComunicacaoMock = {
      id: uid(), orgao: String(b.orgao), canal: String(b.canal),
      destinatarioFuncional: String(b.destinatarioFuncional).trim(),
      status: 'rascunho', resumo: String(b.resumo).trim(),
      quando: String(b.quando ?? new Date().toISOString()),
      aprovadaEm: null, entregueEm: null,
      ocorrenciaId: b.incidentId ? String(b.incidentId) : null,
      responsavel: eu.fullName, autorId: eu.id,
    };
    COMUNICACOES = [nova, ...COMUNICACOES];
    return { id: nova.id, status: 'rascunho',
      aviso: 'Registrada como rascunho. O sistema NÃO envia nada para fora: depois de revisada '
        + 'e aprovada, a entrega é feita por uma pessoa e registrada aqui.' };
  }

  if (seg[0] === 'incidents' && seg[1] === 'communications' && seg[3] === 'submit') {
    const c = COMUNICACOES.find((x) => x.id === seg[2]);
    if (!c) return new Recusa(404, 'Comunicação não encontrada.');
    if (c.status !== 'rascunho') {
      return new Recusa(400, 'Transição não permitida a partir do estado atual.');
    }
    c.status = 'em_revisao';
    return { status: 'em_revisao', aviso: 'Enviada para revisão interna.' };
  }

  if (seg[0] === 'incidents' && seg[1] === 'communications' && seg[3] === 'approve') {
    const c = COMUNICACOES.find((x) => x.id === seg[2]);
    if (!c) return new Recusa(404, 'Comunicação não encontrada.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403,
        'A aprovação cabe à equipe técnica, à coordenação ou ao Gestor Geral.');
    }
    // Padrão protetivo: quem redigiu não aprova. Uma comunicação ao Conselho
    // Tutelar aprovada pelo próprio autor não passou por revisão nenhuma.
    if (c.autorId === eu.id) {
      return new Recusa(400, 'Quem redigiu a comunicação não pode aprová-la. A aprovação é de '
        + 'outra pessoa da equipe técnica, da coordenação ou do Gestor Geral.');
    }
    if (!['rascunho', 'em_revisao'].includes(c.status)) {
      return new Recusa(400, 'Só se aprova comunicação em rascunho ou em revisão.');
    }
    c.status = 'aprovado'; c.aprovadaEm = new Date().toISOString();
    return { status: 'aprovado',
      aviso: 'Aprovada. O documento pode ser gerado e entregue por uma pessoa — o sistema não '
        + 'realiza o envio.' };
  }

  if (seg[0] === 'incidents' && seg[1] === 'communications' && seg[3] === 'delivery') {
    const c = COMUNICACOES.find((x) => x.id === seg[2]);
    if (!c) return new Recusa(404, 'Comunicação não encontrada.');
    if (c.status !== 'aprovado') {
      return new Recusa(400, 'A entrega só é registrada depois da aprovação.');
    }
    c.status = 'entregue_manualmente';
    c.entregueEm = String(b.quando ?? new Date().toISOString());
    return { status: 'entregue_manualmente',
      aviso: 'Entrega registrada, com responsável e horário.' };
  }

  if (rota === '/incidents/catalog') {
    return {
      categorias: CATEGORIAS_OCORRENCIA.map((c) => ({
        code: c.cod, label: c.label, revisaoTecnica: c.exigeRevisao, restrito: c.restrita,
      })),
      orgaos: ORGAOS_EXTERNOS, canais: CANAIS_EXTERNOS, tiposAnexo: TIPOS_ANEXO,
      avisoAnexo: 'O sistema não guarda o arquivo: guarda a REFERÊNCIA dele no Drive da '
        + 'instituição, o nome neutro e quem pode abrir. Nome de arquivo nunca leva CPF, '
        + 'diagnóstico nem conteúdo judicial (§3.3), e abrir um anexo restrito exige dizer '
        + 'para quê — a abertura fica registrada com o seu nome.',
      aviso: 'O registro nunca deve atrasar proteção imediata, atendimento de saúde ou o '
        + 'protocolo institucional. Abra a ocorrência com o mínimo e complete depois.',
      avisoComunicacao: 'O sistema NÃO envia nada para fora. Ele registra o que foi redigido, '
        + 'quem revisou, quem aprovou e quem entregou — a entrega é sempre de uma pessoa.',
    };
  }

  /** Lista MAGRA, como a do servidor: nada de fato, medidas ou fala espontânea. */
  if (rota === '/incidents' && metodo === 'GET') {
    return OCORRENCIAS.map((o) => {
      const cat = CATEGORIAS_OCORRENCIA.find((c) => c.cod === o.categoria)!;
      return {
        id: o.id, categoria: cat.label, codigoCategoria: cat.cod,
        quando: o.quando ?? o.abertaEm, status: o.status,
        nivelAcesso: cat.restrita ? 'restrito' : 'equipe',
        revisaoTecnicaObrigatoria: cat.exigeRevisao,
        prazo: null, abertaPor: o.abertaPor,
        acolhidos: o.personId ? 1 : 0,
        anexos: ANEXOS.filter((a) => a.ocorrenciaId === o.id).length,
      };
    });
  }

  /** Detalhe: é AQUI que a política decide o que devolver. */
  if (seg[0] === 'incidents' && seg.length === 2 && metodo === 'GET') {
    const o = OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new Recusa(404, 'Ocorrência não encontrada, ou fora do seu alcance.');
    const cat = CATEGORIAS_OCORRENCIA.find((c) => c.cod === o.categoria)!;
    const tecnica = ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role);
    // Conteúdo protegido não é escondido na tela: NÃO É DEVOLVIDO.
    /*
     * A política real é `author_id = app_current_user()` — quem ESCREVEU lê o
     * que escreveu. Aqui o "Ver como" troca o cargo e mantém a pessoa, então
     * comparar só o nome faria toda troca de cargo continuar lendo o registro
     * protegido, e a demonstração mentiria justamente sobre a política mais
     * estreita do sistema. No protótipo, portanto, "a mesma pessoa" é o mesmo
     * nome NO MESMO cargo.
     */
    const souAutorDoProtegido = o.protegidoPor === eu.fullName
      && o.protegidoPorCargo === eu.role;
    /*
     * O LÍDER DIURNO ENTROU NA FASE 144 (decisão da Fundação de 22/09) — a mesma
     * lista da política `iprot_select`. A assimetria que existia era real: o
     * RELATO restrito o incluía desde a 0730 e o BLOCO PROTEGIDO não.
     *
     * A SÍNTESE técnica continua fora dele (`tecnica`), e é outra coisa: ela é a
     * leitura que a equipe técnica faz do caso, não o registro do que houve.
     */
    const podeProtegido = tecnica || souAutorDoProtegido
      || eu.role === 'lider_diurno'
      || (eu.role === 'enfermagem' && /saude|medicamento/.test(cat.cod));
    return {
      id: o.id, casaId: 'AI3', categoria: cat.label, codigoCategoria: cat.cod,
      quando: o.quando ?? o.abertaEm, atividade: null,
      /* Quem registrou e quando (fase 310): o fato aparece com o nome e a hora do registro. */
      abertaPor: o.abertaPor, registradaEm: o.abertaEm,
      fato: o.fato, presentes: o.presentes ?? null, medidasImediatas: o.medidas,
      saude: /saude|medicamento/.test(cat.cod), medicamento: cat.cod === 'erro_medicamento',
      contatos: o.contatos ?? null, pendencias: o.pendencias ?? null, prazo: null,
      status: o.status, nivelAcesso: cat.restrita ? 'restrito' : 'equipe',
      revisaoTecnicaObrigatoria: cat.exigeRevisao,
      acolhidos: o.personId
        ? [{ id: o.personId, nome: kid(o.personId)?.nome ?? '(fora do seu alcance)', visivel: true }]
        : [],
      protegido: podeProtegido && (o.falaEspontanea || o.sinaisObservados)
        ? { falaEspontanea: o.falaEspontanea, sinaisObservados: o.sinaisObservados ?? null,
            registradoEm: o.protegidoEm ?? o.abertaEm }
        : null,
      /* A frase nomeava dois cargos e envelheceu na 144: quem lê o aviso precisa
         saber a quem pedir (regra 14 — é a frase do servidor). */
      avisoProtegido: podeProtegido ? null
        : 'Fala espontânea e sinais observados, quando existem, são acessíveis a quem os '
          + 'escreveu, à equipe técnica, à coordenação e ao Líder Diurno da casa — e à '
          + 'Enfermagem quando o registro é de saúde.',
      contencao: CONTENCOES[o.id] ?? null,
      sinteses: tecnica ? o.sinteses : [],
      relatos: relatosDe('incident', o.id),
      avisoAnaliseTecnica: tecnica ? null
        : 'Sínteses técnicas e comunicações externas, quando existem, são acessíveis à '
          + 'equipe técnica e à coordenação.',
      anexos: ANEXOS.filter((a) => a.ocorrenciaId === o.id).map((a) => ({
        id: a.id, tipo: a.tipo, nome: a.nome, restrito: a.restrito, autor: a.autor,
        /* A tela escreve "no sistema" ou "no Drive" ANTES do clique. */
        temArquivo: !!a.arquivo, nomeDoArquivo: a.nomeDoArquivo ?? null,
      })),
      comunicacoesExternas: COMUNICACOES
        .filter((c) => c.ocorrenciaId === o.id)
        .map((c) => ({ id: c.id, orgao: c.orgao, canal: c.canal, status: c.status })),
    };
  }

  if (rota === '/incidents' && metodo === 'POST') {
    const opIdOc = String(b.__clientOpId ?? b.clientOpId ?? '');
    if (opIdOc && OCORRENCIAS.some((o: any) => o.clientOpId === opIdOc && o.abertaPor === eu.fullName)) {
      return { duplicada: true, aviso: 'Esta ocorrência já estava registrada.' };
    }
    if (!['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador', 'enfermagem'].includes(eu.role)) {
      return new Recusa(403, 'Quem registra ocorrência é a equipe da casa.');
    }
    const cat = CATEGORIAS_OCORRENCIA.find((c) => c.cod === b.categoria);
    if (!cat) return new Recusa(400, 'Categoria inválida.');
    if (String(b.fato ?? '').trim().length < 15) {
      return new Recusa(400, 'Descreva o fato objetivamente: o que aconteceu, onde e quando. '
        + 'Sem interpretação e sem juízo sobre a pessoa.');
    }
    if (!b.quando) return new Recusa(400, 'Informe a data e a hora do fato.');
    if (new Date(String(b.quando)).getTime() > Date.now() + 5 * 60_000) {
      return new Recusa(400, 'A hora do fato ainda não chegou. Confira o dia e a hora.');
    }
    const avisados = ['Líder Diurno', 'equipe técnica', 'coordenação']
      .concat(/saude|medicamento/.test(String(b.categoria)) ? ['Enfermagem'] : []);
    const acolhidos: string[] = Array.isArray(b.acolhidos) ? b.acolhidos : [];
    const nova: Ocorrencia = {
      id: uid(), categoria: cat.cod, personId: acolhidos[0] ?? null,
      fato: String(b.fato), medidas: String(b.medidasImediatas ?? ''),
      falaEspontanea: cat.restrita ? (String(b.falaEspontanea ?? '').trim() || null) : null,
      protegidoPor: eu.fullName, protegidoPorCargo: eu.role,
      protegidoEm: new Date().toISOString(),
      abertaPor: eu.fullName, abertaEm: new Date().toISOString(), quando: String(b.quando),
      presentes: String(b.presentes ?? '').trim() || null,
      contatos: String(b.contatos ?? '').trim() || null,
      pendencias: String(b.pendencias ?? '').trim() || null,
      status: 'aberta', avisados, sinteses: [],
      ...(opIdOc ? { clientOpId: opIdOc } : {}), ...(b.__daFila === true ? { semSinal: true } : {}),
    } as Ocorrencia;
    OCORRENCIAS = [nova, ...OCORRENCIAS];
    return { id: nova.id, avisados, exigeRevisao: cat.exigeRevisao,
      aviso: (cat.exigeRevisao
        ? 'Ocorrência aberta. Encerrada a etapa operacional, ela AGUARDA revisão técnica — '
          + 'não se encerra sozinha.'
        : 'Ocorrência aberta e em acompanhamento. Ela não se encerra sozinha.')
        + ` Avisados agora: ${avisados.join(', ')}. O Gestor Geral não recebe automaticamente: `
        + 'quem escalona é a equipe técnica ou a coordenação.' };
  }

  /** Síntese: registro NOVO, ao lado. Nunca reescreve relato nenhum. */
  if (seg[0] === 'incidents' && seg[2] === 'synthesis' && metodo === 'POST') {
    const o = OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new Recusa(404, 'Não encontrado.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'A síntese cabe à equipe técnica e à coordenação.');
    }
    if (String(b.texto ?? '').trim().length < 20) {
      return new Recusa(400, 'A síntese precisa de conteúdo (mínimo 20 caracteres).');
    }
    o.sinteses = [...o.sinteses, { id: uid(), autor: eu.fullName,
      texto: String(b.texto), quando: new Date().toISOString() }];
    return { ok: true, aviso: 'Síntese gravada. Nenhum relato original foi alterado ou apagado.' };
  }

  if (seg[0] === 'incidents' && seg[2] === 'operational-close' && metodo === 'POST') {
    const o = OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new Recusa(404, 'Ocorrência não encontrada.');
    if (o.status === 'fechada') return new Recusa(400, 'Esta ocorrência já está fechada.');
    if (['encerrada_operacional', 'aguardando_revisao_tecnica'].includes(o.status)) {
      return new Recusa(400, 'A etapa operacional desta ocorrência já foi encerrada.');
    }
    if (!['lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador', 'gestor_geral']
        .includes(eu.role)) {
      return new Recusa(403, 'O encerramento da etapa operacional cabe ao líder responsável, '
        + 'à equipe técnica ou à coordenação.');
    }
    const cat = CATEGORIAS_OCORRENCIA.find((c) => c.cod === o.categoria)!;
    o.status = cat.exigeRevisao ? 'aguardando_revisao_tecnica' : 'encerrada_operacional';
    return { status: o.status,
      aviso: cat.exigeRevisao
        ? 'Etapa operacional encerrada. A ocorrência permanece AGUARDANDO REVISÃO TÉCNICA — '
          + 'ela não está fechada.'
        : 'Etapa operacional encerrada.' };
  }

  /** Fechar e reabrir: a MESMA rota, decisões opostas — como no servidor. */
  if (seg[0] === 'incidents' && seg[2] === 'review' && metodo === 'POST') {
    const o = OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new Recusa(404, 'Ocorrência não encontrada.');
    const decisao = String(b.decisao ?? '');
    if (!['validar', 'reabrir'].includes(decisao)) {
      return new Recusa(400, 'Decisão deve ser "validar" ou "reabrir".');
    }
    if (!['equipe_tecnica', 'coordenador'].includes(eu.role)) {
      return new Recusa(403, 'A validação técnica cabe à equipe técnica e à coordenação.');
    }
    if (decisao === 'reabrir') {
      if (!['fechada', 'encerrada_operacional', 'aguardando_revisao_tecnica'].includes(o.status)) {
        return new Recusa(400, 'Só se reabre uma ocorrência encerrada ou fechada.');
      }
      o.status = 'reaberta';
      return { status: 'reaberta', aviso: 'Reaberta, com histórico preservado.' };
    }
    if (o.status === 'fechada') return new Recusa(400, 'Esta ocorrência já está fechada.');
    if (!['aguardando_revisao_tecnica', 'encerrada_operacional'].includes(o.status)) {
      return new Recusa(400, 'A revisão técnica vem depois do encerramento da etapa '
        + 'operacional. O líder responsável precisa encerrá-la primeiro.');
    }
    const cat = CATEGORIAS_OCORRENCIA.find((c) => c.cod === o.categoria)!;
    const grave = /saude|medicamento/.test(cat.cod)
      || ['contencao', 'violencia_ou_suspeita'].includes(cat.cod);
    if (grave && o.sinteses.length === 0) {
      return new Recusa(400, 'Registre a síntese técnica antes de fechar. Em caso de saúde, '
        + 'medicamento, contenção ou violência, o fechamento precisa dizer a que se chegou.');
    }
    o.status = 'fechada';
    enfileirarCopia('ocorrencia', 'incident', o.id);
    return { status: 'fechada',
      aviso: 'Fechada após validação técnica. O histórico permanece consultável e pode ser reaberto.' };
  }

  // ---- ATA: as rotas do servidor (§12)
  //
  // A tela chamava /minutes, /minutes/house/close e /minutes/general/close.
  // Não existe módulo `minutes`: a ATA da casa vive dentro do plantão
  // (/shifts/:id, fechada em /shifts/ata/:ataId/close) e a Geral tem rotas
  // próprias em /shifts/general-ata/*.

  /* PATCH /shifts/ata/:id — escrever o corpo do livro enquanto ela está aberta. */
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg.length === 3 && metodo === 'PATCH') {
    const a = ATAS.find((x) => x.id === seg[2]);
    if (!a) return new Recusa(404, 'ATA não encontrada.');
    if (a.status === 'fechada') {
      return new Recusa(400, 'ATA fechada não é reescrita. Peça reabertura à equipe técnica. '
        + 'A correção entra como adendo, com antes e depois.');
    }
    a.conteudo = { ...(b.conteudo ?? {}) };
    return { ok: true };
  }

  /* Reabrir: grava o estado ANTERIOR no adendo, antes de qualquer alteração. */
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'reopen' && metodo === 'POST') {
    const a = ATAS.find((x) => x.id === seg[2]);
    if (!a) return new Recusa(404, 'ATA não encontrada.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'A reabertura de ATA cabe à equipe técnica e à coordenação.');
    }
    if (a.status !== 'fechada') return new Recusa(400, 'Esta ATA não está fechada.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 15) {
      return new Recusa(400,
        'Descreva o motivo da reabertura (mínimo 15 caracteres). Ele fica gravado no adendo.');
    }
    a.adendos.push({ id: uid(), tipo: 'reabertura', motivo, autor: eu.fullName,
                     quando: new Date().toISOString(),
                     antes: { status: a.status, versao: a.versao, conteudo: { ...a.conteudo } },
                     depois: null });
    a.status = 'reaberta';
    a.versao += 1;
    return { versao: a.versao,
      aviso: 'Reaberta. O estado anterior foi gravado no adendo antes de qualquer alteração.' };
  }

  /* Corrigir: grava o antes e o depois. */
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'amend' && metodo === 'POST') {
    const a = ATAS.find((x) => x.id === seg[2]);
    if (!a) return new Recusa(404, 'ATA não encontrada.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'A correção de ATA cabe à equipe técnica e à coordenação.');
    }
    if (a.status !== 'reaberta') {
      return new Recusa(400,
        'Corrija apenas depois de reabrir: a reabertura é o que grava o estado anterior.');
    }
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 15) return new Recusa(400, 'Descreva o motivo da correção (mínimo 15 caracteres).');
    const antes = { ...a.conteudo };
    a.conteudo = { ...(b.conteudo ?? a.conteudo) };
    a.adendos.push({ id: uid(), tipo: 'correcao', motivo, autor: eu.fullName,
                     quando: new Date().toISOString(),
                     antes: { conteudo: antes }, depois: { conteudo: { ...a.conteudo } } });
    a.status = 'fechada';
    a.versao += 1;
    return { versao: a.versao, status: 'fechada',
      aviso: 'Correção gravada com antes e depois. A versão anterior continua consultável.' };
  }

  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'addenda' && metodo === 'GET') {
    const a = ATAS.find((x) => x.id === seg[2]);
    return a ? a.adendos : [];
  }

  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'close' && metodo === 'POST') {
    const a = ATAS.find((x) => x.id === seg[2]);
    if (!a) return new Recusa(404, 'ATA não encontrada.');
    if (a.status === 'fechada') {
      return new Recusa(400, 'Esta ATA já foi fechada. O que vier depois entra como adendo, '
        + 'ao lado. Registro fechado não é reescrito.');
    }
    if (!['lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador', 'gestor_geral']
        .includes(eu.role)) {
      return new Recusa(403, 'O fechamento da ATA cabe ao líder do turno, à equipe técnica '
        + 'ou à coordenação.');
    }
    const plantao = PLANTOES.find((x) => x.id === a.plantaoId)!;
    const faltam = plantao.esperados.filter(
      (e) => !plantao.passagens.some((p) => p.userId === e.userId));
    const pendencias = String(b.pendencias ?? '').trim();
    if (faltam.length && !pendencias) {
      return new Recusa(400, `Falta a passagem de ${faltam.map((f) => f.quem).join(', ')}. `
        + 'Peça para a pessoa assinar, ou feche com pendência, escrevendo o que faltou.');
    }
    a.status = 'fechada';
    a.pendencias = pendencias || null;
    a.fechadaEm = new Date().toISOString();
    a.fechadaPor = eu.fullName;
    // Fechou, entra na fila do arquivo — a mesma coisa que o servidor faz por
    // evento. O aviso abaixo prometia isso desde sempre; agora é verdade.
    enfileirarCopia('ata', 'ata', a.id);
    ARQUIVO = [{ id: uid(), categoria: 'ATA', caminho: `ACOLHIMENTO/${CASA.code}/2026/08/ata`,
      arquivo: `ata_${HOJE}_${uid()}_V${a.versao}.pdf`, estado: 'aguardando', restrito: false,
      tentativas: 0, erro: null, fechadoEm: new Date().toISOString() }, ...ARQUIVO];
    return { status: 'fechada', assinaturasFaltantes: faltam.length,
      aviso: pendencias
        ? 'ATA fechada COM PENDÊNCIA, com a sua assinatura e o motivo escrito. Nenhuma '
          + 'assinatura foi criada em nome de terceiros. Equipe técnica e coordenação avisadas.'
        : 'ATA fechada e consolidada. A cópia documental entrou na fila do arquivo.' };
  }

  /** Abrir a ATA Geral é do Líder Noturno Geral — e é assim que ela é achada. */
  if (rota === '/shifts/general-ata' && metodo === 'POST') {
    if (eu.role !== 'lider_noturno_geral') {
      return new Recusa(403, 'A ATA Geral Noturna é do Líder Noturno Geral.');
    }
    return { id: ATA_GERAL.id, data: ATA_GERAL.data, casas: ATA_GERAL.casas.length,
      aviso: 'As oito casas já constam na ATA. Casa sem chamado também é registro — não pode '
        + 'ficar em branco.' };
  }

  if (seg[0] === 'shifts' && seg[1] === 'general-ata' && seg.length === 3 && metodo === 'GET') {
    if (seg[2] !== ATA_GERAL.id) return new Recusa(404, 'ATA Geral não encontrada.');
    return ATA_GERAL;
  }

  /**
   * `PATCH /shifts/general-ata/:id/house/:houseId` — a linha da casa (fase 138).
   *
   * Depois de ASSINADA, corrigem o Líder Diurno, a equipe técnica e a coordenação
   * (decisão de 21/09), **com motivo obrigatório**, e o que constava antes fica na
   * folha. Antes da assinatura é o autor montando a própria ATA, e aí não há
   * histórico: guardar cada tecla dele encheria a folha de "antes constava" sobre
   * algo que ninguém leu ainda.
   */
  if (seg[0] === 'shifts'
      && ((seg[1] === 'general-ata' && seg[2] === ATA_GERAL.id && seg[3] === 'house')
          // Pela DATA (1440): o caminho que não exige o id da folha das oito.
          || (seg[1] === 'general-night-line' && seg[3] === 'house'))
      && metodo === 'PATCH') {
    /*
     * DUAS LINHAS POSSÍVEIS, e a diferença é onde a pessoa está olhando.
     *
     * Da folha das oito casas (Líder Noturno Geral, Gestor Geral) vem a linha de
     * hoje, em `ATA_GERAL`. Do **Arquivo** — que é onde a coordenação e a equipe
     * técnica olham a linha da casa delas — vem a de um dia anterior, em
     * `ARQUIVO_ATAS`. No servidor é a mesma tabela e o id da ATA distingue; aqui
     * o servidor de mentira tem uma folha viva e um arquivo semeado, então quem
     * distingue é a PRESENÇA do motivo da correção: corrigir só existe depois de
     * assinada, e o arquivo é todo de folhas assinadas.
     */
    const corrigindoNoArquivo = seg[1] === 'general-night-line'
      || (String(b.motivoDaCorrecao ?? '').trim() !== '' && ATA_GERAL.status !== 'fechada');
    const doArquivo: any = corrigindoNoArquivo
      ? ARQUIVO_ATAS.find((d) => d.geral && d.geral.status === 'fechada')
      : null;
    const linha: any = corrigindoNoArquivo
      ? doArquivo?.geral
      : ATA_GERAL.casas.find((c) => c.casaId === seg[4]);
    if (!linha) return new Recusa(404, 'Casa não encontrada nesta ATA Geral.');
    const assinada = corrigindoNoArquivo || ATA_GERAL.status === 'fechada';

    if (!assinada) {
      if (eu.role !== 'lider_noturno_geral') {
        return new Recusa(403, 'Enquanto é rascunho, a ATA Geral é preenchida por quem a abriu.');
      }
    } else {
      if (!['lider_diurno', 'equipe_tecnica', 'coordenador'].includes(eu.role)) {
        return new Recusa(403, 'A ATA Geral já foi assinada. Depois disso, quem corrige a linha '
          + 'de uma casa é o Líder Diurno, a equipe técnica ou a coordenação, e a correção fica '
          + 'registrada com o nome de quem a fez.');
      }
      if (String(b.motivoDaCorrecao ?? '').trim().length < 10) {
        return new Recusa(400, 'Esta ATA Geral já foi assinada: descreva por que a linha está '
          + 'sendo corrigida (mínimo 10 caracteres). O que constava antes continua legível, e o '
          + 'motivo fica ao lado. É o que explica as duas versões a quem ler depois.');
      }
    }

    const antes = { motivo: linha.motivo, acao: linha.acao, pendencias: linha.pendencias,
                    chegada: linha.chegada, saida: linha.saida,
                    houveContato: linha.houveContato as boolean | null };
    const novo = {
      motivo: b.motivo !== undefined ? (b.motivo as string | null) : linha.motivo,
      acao: b.acao !== undefined ? (b.acao as string | null) : linha.acao,
      pendencias: b.pendencias !== undefined ? (b.pendencias as string | null) : linha.pendencias,
    };
    /* Reenvio idêntico não é correção — não polui o histórico com linhas iguais. */
    const mudou = novo.motivo !== linha.motivo || novo.acao !== linha.acao
      || novo.pendencias !== linha.pendencias;
    linha.motivo = novo.motivo; linha.acao = novo.acao; linha.pendencias = novo.pendencias;
    if (b.confirmarAtaNoturna === true) linha.ataNoturnaConfirmada = true;

    if (assinada && mudou) {
      linha.correcoes = [{ por: eu.fullName, em: new Date().toISOString(),
        motivo: String(b.motivoDaCorrecao ?? '').trim(), antes }, ...(linha.correcoes ?? [])];
    }
    return { ok: true,
      aviso: assinada
        ? 'Corrigido. O que constava antes continua legível na ATA, com o seu nome e o motivo '
          + 'ao lado — nada se apaga.'
        : undefined };
  }

  if (seg[0] === 'shifts' && seg[1] === 'general-ata' && seg[3] === 'sign' && metodo === 'POST') {
    if (ATA_GERAL.status === 'fechada') {
      return new Recusa(400, 'A ATA Geral desta noite já foi fechada.');
    }
    const aguardando = ATA_GERAL.casas.filter((c) => !c.ataNoturnaConfirmada);
    const pendencias = String(b.pendencias ?? '').trim();
    if (aguardando.length && !pendencias) {
      return new Recusa(400, `${aguardando.map((c) => c.codigo).join(', ')} ainda não confirmou `
        + 'a ATA noturna da casa. Feche com pendência, dizendo o que faltou.');
    }
    ATA_GERAL = { ...ATA_GERAL, status: 'fechada', pendencias: pendencias || null,
      assinadaEm: new Date().toISOString() };
    enfileirarCopia('ata', 'general_night_ata', ATA_GERAL.id);
    return { status: 'fechada', aviso: 'ATA Geral Noturna assinada e fechada por você. Cada '
      + 'educador assinou apenas a própria passagem — nenhuma assinatura foi presumida.' };
  }

  // ---- cofre de acessos
  // ---- cofre de acessos: as rotas do servidor (§6.10)
  //
  // Chamava /vault, /vault/history e /vault/reauth — e, pior que o 404, com o
  // desenho errado: no servidor o cofre é DE UM ACOLHIDO
  // (/people/:id/credentials/*), não uma lista da casa. Uma lista única com as
  // senhas de vinte crianças é a planilha solta de novo.

  // ---- alinhamentos: reuniões e combinados (§9.4)
  //
  // Ler é de todo mundo com alcance na casa. Escrever é da equipe técnica e da
  // coordenação — e o servidor recusa de novo por baixo, na policy.

  if (rota === '/alignments/kinds' && metodo === 'GET') {
    return {
      tipos: TIPOS_REUNIAO_MOCK,
      aviso: 'A reunião e os combinados são escritos pela equipe técnica e pela coordenação, '
        + 'e lidos por todo mundo da casa — inclusive por quem não estava na reunião, que é '
        + 'justamente quem mais precisa deles.',
    };
  }

  if (seg[0] === 'alignments' && seg.length === 1 && metodo === 'GET') {
    const escreve = ['equipe_tecnica', 'coordenador'].includes(eu.role);
    const comRotulo = (c: CombinadoMock) => ({
      ...c, situacaoRotulo: SITUACAO_COMBINADO[c.situacao] ?? c.situacao,
    });
    const todos = [...COMBINADOS]
      .sort((a, b2) => (Number(b2.situacao === 'vigente') - Number(a.situacao === 'vigente'))
        || (a.criadoEm < b2.criadoEm ? 1 : -1))
      .map(comRotulo);
    const vigentes = todos.filter((c) => c.situacao === 'vigente');
    return {
      reunioes: REUNIOES.map((r) => ({
        ...r,
        tipoRotulo: TIPOS_REUNIAO_MOCK.find((t) => t.code === r.tipo)?.label ?? r.tipo,
        combinados: todos.filter((c) => c.reuniaoId === r.id),
      })),
      combinados: todos,
      ultimo: vigentes[0] ?? null,
      vigentes: vigentes.length,
      podeEscrever: escreve,
      aviso: escreve
        ? 'Mudou o combinado? Registre outro dizendo que substitui o anterior. O de antes '
          + 'fica guardado, com o que a equipe cumpriu até aqui.'
        : 'Aqui está o que a equipe combinou. Quem registra é a equipe técnica e a '
          + 'coordenação; ler é de todo mundo da casa, e é para isso que existe.',
    };
  }

  /* -------- Os aniversários (fase 98) -------- */


  /* -------- O estatuto: regras de convivência (fase 95) -------- */
  if (rota.startsWith('/alignments/statute/folha')) {
    const publico = q.get('publico') ?? 'todos';
    if (!PUBLICO_ESTATUTO[publico]) return new Recusa(400, 'Público inválido para a folha do estatuto.');
    return folhaDoEstatuto(`${CASA.code} · ${CASA.name}`, regrasParaTela(), publico,
      { nome: eu.fullName, cargo: cargoNoDocumento(eu.role) });
  }
  if (rota === '/alignments/statute/export' && metodo === 'POST') {
    const publico = String(b.publico ?? 'todos');
    if (!PUBLICO_ESTATUTO[publico]) return new Recusa(400, 'Público inválido para a folha do estatuto.');
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const f = folhaDoEstatuto(`${CASA.code} · ${CASA.name}`, regrasParaTela(), publico,
      { nome: eu.fullName, cargo: cargoNoDocumento(eu.role) });
    return { nomeArquivo: nomeDaFolha(f.titulo), conteudoBase64: gerarDocx(f as any, timbreEmBytes()),
      aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, a '
        + 'finalidade e o horário.' };
  }
  if (rota.startsWith('/alignments/statute') && metodo === 'GET') {
    return {
      casa: `${CASA.code} · ${CASA.name}`,
      podeEscrever: ESCREVE_ESTATUTO.includes(eu.role),
      podeEscreverDaInstituicao: eu.role === 'gestor_geral',
      publicos: Object.entries(PUBLICO_ESTATUTO).map(([code, label]) => ({ code, label })),
      regras: regrasParaTela(),
    };
  }
  if (rota === '/alignments/statute' && metodo === 'POST') {
    if (!ESCREVE_ESTATUTO.includes(eu.role)) {
      return new Recusa(403, 'Escrever o estatuto é da coordenação da casa. Ler é de todo mundo '
        + 'que trabalha nela.');
    }
    if (b.daInstituicao && eu.role !== 'gestor_geral') {
      return new Recusa(403, 'Regra que vale para as oito casas é da gestão geral. Nesta tela '
        + 'você escreve a regra desta casa.');
    }
    if (String(b.texto ?? '').trim().length < 15) {
      return new Recusa(400, 'Escreva a regra por inteiro. Ela vai ser lida por quem chegar '
        + 'depois de você, sem ninguém do lado para explicar.');
    }
    const publico = String(b.publico ?? 'todos');
    if (!PUBLICO_ESTATUTO[publico]) {
      return new Recusa(400, 'Diga para quem é esta regra: todos, equipe, ou crianças e adolescentes.');
    }
    if (b.substituiId) {
      const velha = ESTATUTO.find((r) => r.id === b.substituiId);
      if (!velha) return new Recusa(404, 'Regra não encontrada, ou fora do seu alcance.');
      if (velha.situacao !== 'vigente') {
        return new Recusa(409, 'A regra que você ia substituir já tinha sido encerrada por outra '
          + 'pessoa. Abra o estatuto de novo antes de escrever.');
      }
      velha.situacao = 'substituida'; velha.mudadaPor = eu.fullName;
    }
    const id = uid();
    ESTATUTO.unshift({
      id, texto: String(b.texto).trim(), publico,
      desde: String(b.desde ?? '').trim() || HOJE,
      daInstituicao: !!b.daInstituicao, situacao: 'vigente',
      motivoDaSituacao: null, mudadaPor: null, substitui: (b.substituiId as string) ?? null,
      por: eu.fullName, em: new Date().toISOString(),
    });
    return { id, ok: true, aviso: b.substituiId
      ? 'Regra nova no estatuto. A anterior ficou marcada como substituída e continua legível — '
        + 'quem precisar saber o que valia antes consegue ler.'
      : 'Regra escrita no estatuto. Ela vale para quem chegar depois, e está na folha que pode '
        + 'ir para a parede.' };
  }
  if (seg[0] === 'alignments' && seg[1] === 'statute' && seg[3] === 'revoke' && metodo === 'POST') {
    if (!ESCREVE_ESTATUTO.includes(eu.role)) {
      return new Recusa(403, 'Revogar regra do estatuto é da coordenação da casa.');
    }
    const r = ESTATUTO.find((x) => x.id === seg[2]);
    /* Regra da instituição não é da coordenação da casa — e responde como
       inexistente, igual ao servidor (regra 8). */
    if (!r || (r.daInstituicao && eu.role !== 'gestor_geral')) {
      return new Recusa(404, 'Regra não encontrada, ou fora do seu alcance.');
    }
    if (String(b.motivo ?? '').trim().length < 15) {
      return new Recusa(400, 'Escreva por que esta regra deixou de valer. Sem isso, quem ler o '
        + 'estatuto daqui a seis meses não sabe se a regra caiu ou se alguém apagou por engano.');
    }
    if (r.situacao !== 'vigente') return new Recusa(409, 'Esta regra já tinha sido encerrada por outra pessoa.');
    r.situacao = 'revogada'; r.motivoDaSituacao = String(b.motivo).trim(); r.mudadaPor = eu.fullName;
    return { ok: true, aviso: 'Regra revogada. Ela continua legível no estatuto, com o motivo.' };
  }

  /* -------- A pauta que quem trabalha na casa propõe (fase 94) -------- */
  if (rota.startsWith('/alignments/agenda') && metodo === 'GET') {
    return {
      podeResponder: RESPONDE_PAUTA.includes(eu.role),
      podePropor: eu.role !== 'gestor_geral',
      abertas: PAUTAS.filter((p) => p.situacao === 'proposta').length,
      itens: PAUTAS.slice()
        .sort((a, z) => Number(z.situacao === 'proposta') - Number(a.situacao === 'proposta'))
        .map((p) => ({
          ...p,
          situacaoRotulo: p.situacao === 'proposta' ? 'esperando resposta' : DESFECHO_PAUTA[p.situacao],
          minha: p.porId === eu.id,
        })),
    };
  }
  if (rota === '/alignments/agenda' && metodo === 'POST') {
    if (String(b.texto ?? '').trim().length < 10) {
      return new Recusa(400,
        'Escreva o assunto da pauta, uma frase que quem não estava no seu turno entenda.');
    }
    const id = uid();
    PAUTAS.unshift({
      id, texto: String(b.texto).trim(), contexto: String(b.contexto ?? '').trim() || null,
      situacao: 'proposta', resposta: null, respondidaPor: null, respondidaEm: null,
      por: eu.fullName, porId: eu.id, em: new Date().toISOString(),
    });
    return { id, ok: true,
      aviso: 'Proposta registrada. A equipe que conduz a reunião vai responder — e, se não '
        + 'entrar na pauta, você lê aqui o motivo.' };
  }
  if (seg[0] === 'alignments' && seg[1] === 'agenda' && seg[3] === 'answer' && metodo === 'POST') {
    if (!RESPONDE_PAUTA.includes(eu.role)) {
      return new Recusa(403, 'Quem responde a pauta é quem conduz a reunião: equipe técnica, '
        + 'liderança de turno ou coordenação.');
    }
    const p = PAUTAS.find((x) => x.id === seg[2]);
    if (!p) return new Recusa(404, 'Proposta não encontrada, ou fora do seu alcance.');
    if (p.situacao !== 'proposta') {
      return new Recusa(409, 'Outra pessoa já respondeu esta proposta enquanto você escrevia.');
    }
    const situacao = String(b.situacao ?? '');
    if (!DESFECHO_PAUTA[situacao]) {
      return new Recusa(400, 'Diga se a pauta entra, não entra, ou fica para depois.');
    }
    const resposta = String(b.resposta ?? '').trim();
    if (situacao !== 'aceita' && resposta.length < 15) {
      return new Recusa(400, situacao === 'recusada'
        ? 'Escreva por que esta pauta não entra. Quem propôs vai ler a resposta.'
        : 'Escreva por que fica para depois, e o que quem propôs pode esperar.');
    }
    p.situacao = situacao as typeof p.situacao;
    p.resposta = resposta || null;
    p.respondidaPor = eu.fullName; p.respondidaEm = new Date().toISOString();
    return { ok: true, situacao, aviso: situacao === 'aceita'
      ? 'Aceita. Ela entra na pauta da próxima reunião, e quem propôs vê isso.'
      : `${situacao === 'recusada' ? 'Recusada' : 'Adiada'}, com a sua resposta. `
        + 'Quem propôs vai ler o motivo.' };
  }

  if (seg[0] === 'alignments' && seg[1] === 'meetings' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403,
        'Registrar reunião é da equipe técnica e da coordenação. Ler é de todo mundo da casa.');
    }
    if (String(b.titulo ?? '').trim().length < 4) {
      return new Recusa(400, 'Dê um assunto à reunião. É como ela vai ser achada depois.');
    }
    for (const c of (b.combinados ?? []) as any[]) {
      if (String(c.texto ?? '').trim().length < 10) {
        return new Recusa(400,
          'Cada combinado precisa estar escrito por inteiro. Uma linha de três palavras não '
          + 'diz a quem não estava na reunião o que foi que ficou acertado.');
      }
    }
    const id = uid();
    REUNIOES.unshift({
      id, data: String(b.data), tipo: String(b.tipo ?? 'equipe'),
      titulo: String(b.titulo).trim(),
      participantes: (b.participantes as string) ?? null,
      pauta: (b.pauta as string) ?? null, notas: (b.notas as string) ?? null,
      por: eu.fullName, registradaEm: new Date().toISOString(),
    });
    for (const c of (b.combinados ?? []) as any[]) {
      COMBINADOS.unshift({
        id: uid(), reuniaoId: id, texto: String(c.texto).trim(),
        responsavel: c.responsavel ?? null, prazo: c.prazo ?? null, situacao: 'vigente',
        motivoDaSituacao: null, mudadoPor: null, mudadoEm: null,
        por: eu.fullName, criadoEm: new Date().toISOString(), historico: [],
      });
    }
    /*
     * O disparo a quem NÃO estava (fase 94): no protótipo, o aviso cai na
     * caixa de quem está vendo, para a pessoa poder ver que ele existe. No
     * servidor vai para o plantão e para o Líder Noturno — nunca para quem
     * conduziu a reunião.
     */
    const quantos = ((b.combinados ?? []) as any[]).length;
    if (quantos > 0) {
      const primeiro = String(((b.combinados ?? []) as any[])[0].texto).trim();
      AVISOS.unshift({
        id: uid(),
        titulo: quantos === 1 ? 'Um combinado novo na casa' : `${quantos} combinados novos na casa`,
        texto: quantos === 1 ? primeiro
          : `${primeiro} — e mais ${quantos - 1} ${quantos === 2 ? 'combinado' : 'combinados'}.`,
        prioridade: 'normal', entidade: 'team_meeting', entidadeId: id,
        lida: false, ciente: false, em: new Date().toISOString(),
      });
    }
    return { id, ok: true,
      aviso: quantos > 0
        ? 'Reunião registrada. Quem não estava — o plantão e o Líder Noturno — foi avisado dos '
          + 'combinados, e eles já aparecem para toda a casa.'
        : 'Reunião registrada. Sem combinados, ninguém foi avisado: não houve o que avisar.' };
  }

  if (seg[0] === 'alignments' && seg[1] === 'agreements' && seg.length === 2
      && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Registrar combinado é da equipe técnica e da coordenação.');
    }
    if (String(b.texto ?? '').trim().length < 10) {
      return new Recusa(400, 'Escreva o combinado por inteiro. Quem lê não estava na conversa.');
    }
    const id = uid();
    COMBINADOS.unshift({
      id, reuniaoId: (b.reuniaoId as string) ?? null, texto: String(b.texto).trim(),
      responsavel: (b.responsavel as string) ?? null, prazo: (b.prazo as string) ?? null,
      situacao: 'vigente', motivoDaSituacao: null, mudadoPor: null, mudadoEm: null,
      por: eu.fullName, criadoEm: new Date().toISOString(), historico: [],
    });
    return { id, ok: true, aviso: 'Combinado registrado e visível para a casa.' };
  }

  if (seg[0] === 'alignments' && seg[1] === 'agreements' && seg[3] === 'status'
      && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Mudar um combinado é da equipe técnica e da coordenação.');
    }
    const c = COMBINADOS.find((x) => x.id === seg[2]);
    if (!c) return new Recusa(404, 'Combinado não encontrado.');
    if (c.situacao !== 'vigente') {
      return new Recusa(400,
        'Este combinado já não está vigente. Registre um novo em vez de mexer neste.');
    }
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 5) {
      return new Recusa(400,
        'Escreva por que este combinado mudou. Um combinado que some sem explicação deixa a '
        + 'equipe cumprindo o que já foi desfeito.');
    }
    const situacao = String(b.situacao ?? '');
    if (!['cumprido', 'revogado', 'substituido'].includes(situacao)) {
      return new Recusa(400, 'Situação inválida.');
    }
    // O texto não muda: muda a SITUAÇÃO, e a mudança fica registrada ao lado.
    c.historico = [{ de: SITUACAO_COMBINADO[c.situacao], para: SITUACAO_COMBINADO[situacao],
      motivo, quem: eu.fullName, quando: new Date().toISOString() }, ...c.historico];
    c.situacao = situacao; c.motivoDaSituacao = motivo;
    c.mudadoPor = eu.fullName; c.mudadoEm = new Date().toISOString();
    return { ok: true, situacao, rotulo: SITUACAO_COMBINADO[situacao] };
  }

  if (rota === '/people/credentials/kinds' && metodo === 'GET') return TIPOS_CREDENCIAL;

  // ---- benefícios e dados bancários (§6.10): a outra metade da mesma porta
  //
  // Três rotas que o servidor serve com RLS, reautenticação e log por
  // visualização, e que não tinham tela. Aqui valem as mesmas fricções: a
  // consulta pede finalidade, a alteração também, e a tentativa de quem não
  // pode fica escrita.

  if (rota === '/people/benefits/kinds' && metodo === 'GET') {
    return {
      tipos: TIPOS_BENEFICIO_MOCK, situacoes: SITUACOES_BENEFICIO_MOCK,
      aviso: 'Esta área exige a sua senha de novo e registra cada visualização, alteração e '
        + 'exportação, com a finalidade que você declarar. Nada daqui aparece em linha do '
        + 'tempo, ATA, notificação, relatório geral ou busca.',
    };
  }

  if (seg[0] === 'people' && seg[2] === 'benefits' && seg[3] === 'view' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      // A recusa fica registrada: quem responde pela criança precisa saber que
      // alguém tentou abrir a conta dela.
      BENEFICIO_HIST = [{ personId: seg[1], quem: eu.fullName, acao: 'tentativa recusada',
        quando: new Date().toISOString(), finalidade: null, recusada: true }, ...BENEFICIO_HIST];
      return new Recusa(403,
        'Somente a coordenação da casa atual e o Gestor Geral acessam esta área.');
    }
    if (!cofreLiberado) {
      return new Recusa(403, 'Confirme sua senha para acessar benefícios e dados bancários.');
    }
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 5) return new Recusa(400, 'Informe a finalidade do acesso.');
    BENEFICIO_HIST = [{ personId: seg[1], quem: eu.fullName, acao: 'consulta',
      quando: new Date().toISOString(), finalidade, recusada: false }, ...BENEFICIO_HIST];
    const registros = BENEFICIOS.filter((x) => x.personId === seg[1])
      .sort((a, x) => Number(x.pendenciaBancaria) - Number(a.pendenciaBancaria))
      .map((x) => ({
        ...x,
        tipoRotulo: TIPOS_BENEFICIO_MOCK.find((t) => t.cod === x.tipo)?.label ?? x.tipo,
        situacaoRotulo: SITUACOES_BENEFICIO_MOCK.find((s) => s.cod === x.situacao)?.label
          ?? x.situacao,
      }));
    return {
      registros, pendencias: registros.filter((r) => r.pendenciaBancaria).length,
      ultimoAcesso: null,
      aviso: 'Cada visualização, edição, impressão e exportação desta área é registrada.',
    };
  }

  if (seg[0] === 'people' && seg[2] === 'benefits' && seg[3] === 'history' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403,
        'Somente a coordenação da casa atual e o Gestor Geral acessam esta área.');
    }
    return BENEFICIO_HIST.filter((h) => h.personId === seg[1]);
  }

  if (seg[0] === 'people' && seg[2] === 'benefits' && seg[3] === 'export' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Sem permissão para exportar esta área.');
    }
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 5) return new Recusa(400, 'Informe a finalidade da exportação.');
    BENEFICIO_HIST = [{ personId: seg[1], quem: eu.fullName, acao: 'exportação',
      quando: new Date().toISOString(), finalidade, recusada: false }, ...BENEFICIO_HIST];
    /* A folha em Word, pelo MESMO montador do servidor (conserto de 22/10). */
    const f = folhaDosBeneficios(kid(seg[1])?.nome ?? 'acolhido', finalidade,
      BENEFICIOS.filter((x) => x.personId === seg[1])
        .sort((a, x) => Number(x.pendenciaBancaria) - Number(a.pendenciaBancaria))
        .map((x) => ({ ...x,
          tipoRotulo: TIPOS_BENEFICIO_MOCK.find((t) => t.cod === x.tipo)?.label ?? x.tipo,
          situacaoRotulo: SITUACOES_BENEFICIO_MOCK.find((t) => t.cod === x.situacao)?.label ?? x.situacao })),
      { nome: eu.fullName, cargo: cargoNoDocumento(eu.role) });
    return { ok: true, formato: 'docx', nomeArquivo: nomeDaFolha(f.titulo),
      conteudoBase64: gerarDocx(f as any, timbreEmBytes()),
      aviso: 'Documento gerado em Word. A exportação ficou registrada com o seu nome, a finalidade e o horário.' };
  }

  if (seg[0] === 'people' && seg[2] === 'benefits' && seg.length === 3 && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Sem permissão para editar benefícios.');
    }
    if (!cofreLiberado) {
      return new Recusa(403, 'Confirme sua senha para acessar benefícios e dados bancários.');
    }
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 5) return new Recusa(400, 'Informe a finalidade da alteração.');
    if (!TIPOS_BENEFICIO_MOCK.some((t) => t.cod === b.tipo)) {
      return new Recusa(400,
        `Escolha o tipo do benefício: ${TIPOS_BENEFICIO_MOCK.map((t) => t.label).join(', ')}.`);
    }
    if (b.pendenciaBancaria && !String(b.pendenciaNota ?? '').trim()) {
      return new Recusa(400,
        'Escreva qual é a pendência bancária, para a próxima coordenação saber o que falta fazer.');
    }
    // O CHECK da migração 055, em forma de frase: senha não entra aqui.
    const comCaraDeSenha = /(senha|password|passwd)\s*[:=]/i;
    for (const campo of ['observacoes', 'pendenciaNota', 'ondeEstaGuardado']) {
      const valor = String((b as Record<string, unknown>)[campo] ?? '');
      if (valor && comCaraDeSenha.test(valor)) {
        return new Recusa(400,
          `O campo "${campo}" parece conter uma senha. A senha tem lugar próprio e cifrado no `
          + 'cofre de acessos; aqui fica só ONDE ela está guardada e quem responde por ela.');
      }
    }
    const campos = {
      tipo: String(b.tipo), numero: (b.numero as string) ?? null,
      banco: (b.banco as string) ?? null, agencia: (b.agencia as string) ?? null,
      agenciaNome: (b.agenciaNome as string) ?? null, conta: (b.conta as string) ?? null,
      operacao: (b.operacao as string) ?? null, situacao: String(b.situacao ?? 'ativo'),
      pendenciaBancaria: !!b.pendenciaBancaria,
      pendenciaNota: (b.pendenciaNota as string) ?? null,
      observacoes: (b.observacoes as string) ?? null,
      temAcessoGov: !!b.temAcessoGov,
      responsavelPeloAcesso: (b.responsavelPeloAcesso as string) ?? null,
      ondeEstaGuardado: (b.ondeEstaGuardado as string) ?? null,
      atualizadoEm: new Date().toISOString(), atualizadoPor: eu.fullName,
    };
    const existente = b.id ? BENEFICIOS.find((x) => x.id === b.id && x.personId === seg[1]) : null;
    if (b.id && !existente) {
      return new Recusa(404, 'Registro de benefício não encontrado para este acolhido.');
    }
    if (existente) Object.assign(existente, campos);
    else BENEFICIOS.push({ id: uid(), personId: seg[1], ...campos });
    BENEFICIO_HIST = [{ personId: seg[1], quem: eu.fullName,
      acao: existente ? 'alteração' : 'cadastro',
      quando: new Date().toISOString(), finalidade, recusada: false }, ...BENEFICIO_HIST];
    return { ok: true, id: existente?.id ?? BENEFICIOS[BENEFICIOS.length - 1].id };
  }

  /** Reautenticação: o campo é `password`, e a sessão aberta não basta. */
  if (rota === '/auth/reauth' && metodo === 'POST') {
    if (String(b.password ?? '').length < 4) {
      return new Recusa(401, 'Senha incorreta');
    }
    cofreLiberado = true;
    return { ok: true };
  }

  if (seg[0] === 'people' && seg[2] === 'credentials' && seg[3] === 'view' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Somente a coordenação da casa acessa o cofre de acessos.');
    }
    if (!cofreLiberado) return new Recusa(403, 'Confirme sua senha para abrir o cofre de acessos.');
    // Listar JÁ É um ato auditado — por isso é POST, e não GET.
    return COFRE.filter((c) => c.personId === seg[1]).map((c) => ({
      id: c.id,
      tipo: TIPOS_CREDENCIAL.find((t) => t.cod === c.tipoCodigo)?.label ?? c.tipoCodigo,
      tipoCodigo: c.tipoCodigo, qual: c.qual, login: c.login, dica: c.dica,
      responsavel: c.responsavel, observacao: c.observacao, atualizadoEm: c.atualizadoEm,
    }));
  }

  if (seg[0] === 'people' && seg[2] === 'credentials' && seg[3] === 'history' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Somente a coordenação da casa acessa o cofre de acessos.');
    }
    return COFRE_HIST.filter((h) => h.personId === seg[1]);
  }

  if (seg[0] === 'people' && seg[2] === 'credentials' && seg[4] === 'reveal' && metodo === 'POST') {
    if (!cofreLiberado) return new Recusa(403, 'Confirme sua senha para abrir o cofre de acessos.');
    const c = COFRE.find((x) => x.id === seg[3]);
    if (!c) return new Recusa(404, 'Acesso não encontrado.');
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 5) {
      return new Recusa(400, 'Descreva para que precisa deste acesso (mínimo 5 caracteres).');
    }
    // O Gestor Geral entra pela EXCEÇÃO, e a exceção pede motivo institucional.
    if (eu.role === 'gestor_geral' && finalidade.length < 20) {
      return new Recusa(400, 'Acesso excepcional do Gestor Geral: descreva o motivo '
        + 'institucional (mínimo 20 caracteres). Fica registrado como exceção.');
    }
    const excepcional = eu.role === 'gestor_geral';
    COFRE_HIST = [{ personId: c.personId, quem: eu.fullName,
      acao: excepcional ? 'abertura excepcional' : 'abertura',
      quando: new Date().toISOString(), finalidade, excepcional }, ...COFRE_HIST];
    return { senha: c.senha, excepcional,
      aviso: excepcional
        ? 'Acesso excepcional do Gestor Geral registrado como exceção, com o motivo informado.'
        : 'Abertura registrada com o seu nome, o horário e a finalidade.' };
  }

  if (seg[0] === 'people' && seg[2] === 'credentials' && seg.length === 3 && metodo === 'POST') {
    if (eu.role !== 'coordenador') {
      return new Recusa(403, 'O cofre de acessos é da coordenação da casa. O Gestor Geral '
        + 'tem acesso excepcional e justificado.');
    }
    if (!cofreLiberado) return new Recusa(403, 'Confirme sua senha para abrir o cofre de acessos.');
    if (!TIPOS_CREDENCIAL.some((t) => t.cod === b.tipo)) {
      return new Recusa(400, 'Tipo de acesso desconhecido.');
    }
    const senha = String(b.senha ?? '').trim();
    if (!senha) return new Recusa(400, 'Informe a senha a guardar.');
    if (b.tipo === 'outro' && !String(b.qual ?? '').trim()) {
      return new Recusa(400, 'Descreva qual é o acesso.');
    }
    // A "cifra" do protótipo é de mentira; o que importa aqui é a FORMA: a
    // tela nunca mais vê a senha, só a dica.
    const dica = `${senha[0]}${'•'.repeat(Math.max(senha.length - 2, 1))}`
      + `${senha[senha.length - 1]} (${senha.length})`;
    const existente = COFRE.find((c) => c.personId === seg[1] && c.tipoCodigo === b.tipo
      && (c.qual ?? '') === String(b.qual ?? ''));
    if (existente) {
      existente.senha = senha; existente.dica = dica;
      existente.login = (b.login as string) ?? existente.login;
      existente.responsavel = (b.responsavel as string) ?? existente.responsavel;
      existente.observacao = (b.observacao as string) ?? existente.observacao;
      existente.atualizadoEm = new Date().toISOString();
    } else {
      COFRE.push({ id: uid(), personId: seg[1], tipoCodigo: String(b.tipo),
        qual: (b.qual as string) ?? null, login: (b.login as string) ?? null,
        dica, senha, responsavel: (b.responsavel as string) ?? null,
        observacao: (b.observacao as string) ?? null, atualizadoEm: new Date().toISOString() });
    }
    COFRE_HIST = [{ personId: seg[1], quem: eu.fullName,
      acao: existente ? 'troca de senha' : 'cadastro',
      quando: new Date().toISOString(), finalidade: null, excepcional: false }, ...COFRE_HIST];
    return { id: uid(), substituiu: !!existente,
      aviso: existente
        ? 'Acesso atualizado. A troca fica registrada com a data e o seu nome.'
        : 'Acesso guardado e cifrado. Só a coordenação desta casa abre — e cada abertura '
          + 'fica registrada.' };
  }

  // ---- transferências: as rotas do servidor (§15.6)
  //
  // As rotas existiam; a tela é que falava errado com elas. `GET /transfers`
  // só aceita POST no servidor: as caixas são /transfers/inbox e
  // /transfers/outbox, com FORMATOS DIFERENTES — quem recebe vê menos do que
  // quem pediu, e é essa diferença que protege o perfil antes do aceite.
  // Recusar é `decline` (era `refuse`), a conversa é `messages` (era
  // `message`) e sai por rota própria, não junto da lista.

  if (rota === '/transfers/inbox' && metodo === 'GET') {
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Seu cargo não tem acesso a este conteúdo.');
    }
    return {
      aviso: 'Você vê quem é, de onde vem e por quê. O perfil completo, com saúde, documentos, '
        + 'benefícios e histórico, abre depois do aceite.',
      solicitacoes: TRANSFERENCIAS
        .filter((t) => t.caixa === 'recebida' && t.situacao === 'solicitada')
        .map((t) => ({
          id: t.id, nomeCompleto: t.nomeCivil, nomeSocial: t.nome, idade: t.idade,
          origem: { codigo: t.outraCasa.split(' · ')[0], nome: t.outraCasa.split(' · ')[1] ?? t.outraCasa },
          motivo: t.motivo, solicitadaPor: t.pedidaPor, solicitadaEm: t.pedidaEm,
          mensagens: t.mensagens.length,
        })),
    };
  }

  if (rota === '/transfers/outbox' && metodo === 'GET') {
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Seu cargo não tem acesso a este conteúdo.');
    }
    const ROTULO: Record<string, string> = {
      solicitada: 'Aguardando decisão do destino', aceita: 'Aceita — acolhido transferido',
      devolvida: 'Recusada com justificativa', cancelada: 'Cancelada pela origem',
    };
    return {
      solicitacoes: TRANSFERENCIAS.filter((t) => t.caixa === 'enviada').map((t) => ({
        id: t.id, nomeCompleto: t.nomeCivil, nomeSocial: t.nome, idade: t.idade,
        destino: { codigo: t.outraCasa.split(' · ')[0], nome: t.outraCasa.split(' · ')[1] ?? t.outraCasa },
        motivo: t.motivo, status: t.situacao, situacao: ROTULO[t.situacao] ?? t.situacao,
        solicitadaPor: t.pedidaPor, solicitadaEm: t.pedidaEm,
        decididaPor: t.decididaPor, decididaEm: t.decididaEm,
        justificativa: t.justificativa, mensagens: t.mensagens.length,
      })),
    };
  }

  if (rota === '/transfers' && metodo === 'POST') {
    if (String(b.reason ?? '').trim().length < 10) {
      return new Recusa(400, 'O motivo é obrigatório: é ele que a outra coordenação vai ler '
        + 'para decidir.');
    }
    const k = kid(String(b.personId ?? ''));
    if (!k) return new Recusa(400, 'Escolha o acolhido.');
    const casa = CASAS.find((c) => c.id === String(b.toHouseId ?? ''));
    if (!casa) return new Recusa(400, 'Escolha a unidade de destino.');
    TRANSFERENCIAS = [{
      id: uid(), caixa: 'enviada', nomeCivil: k.civil, nome: k.nome, idade: k.idade,
      outraCasa: `${casa.code} · ${casa.name}`, motivo: String(b.reason),
      pedidaPor: eu.fullName, pedidaEm: new Date().toISOString(), situacao: 'solicitada',
      justificativa: null, decididaPor: null, decididaEm: null, mensagens: [],
    }, ...TRANSFERENCIAS];
    return { ok: true, aviso: 'Pedido enviado à coordenação de destino. A criança só muda de '
      + 'casa no aceite — até lá, a responsabilidade continua sendo desta unidade.' };
  }

  if (seg[0] === 'transfers' && seg[2] === 'messages' && metodo === 'GET') {
    const t = TRANSFERENCIAS.find((x) => x.id === seg[1]);
    if (!t) return new Recusa(404, 'Solicitação não encontrada.');
    return t.mensagens.map((m) => ({
      id: m.id, autor: m.autor, casa: m.casa, texto: m.texto, quando: m.em,
      minha: m.autor === eu.fullName,
    }));
  }

  if (seg[0] === 'transfers' && seg[2] === 'messages' && metodo === 'POST') {
    const t = TRANSFERENCIAS.find((x) => x.id === seg[1]);
    if (!t) return new Recusa(404, 'Solicitação não encontrada.');
    if (String(b.texto ?? '').trim().length < 2) return new Recusa(400, 'Escreva a mensagem.');
    t.mensagens = [...t.mensagens, { id: uid(), casa: CASA.code, autor: eu.fullName,
      texto: String(b.texto), em: new Date().toISOString() }];
    return { ok: true, aviso: 'Mensagem registrada dentro do sistema, ligada a esta '
      + 'solicitação. Ela não pode ser apagada, e nenhuma coordenação entra na casa da outra.' };
  }

  if (seg[0] === 'transfers' && seg[2] === 'accept' && metodo === 'POST') {
    const t = TRANSFERENCIAS.find((x) => x.id === seg[1]);
    if (!t) return new Recusa(404, 'Solicitação não encontrada.');
    if (t.caixa !== 'recebida') {
      return new Recusa(400, 'Quem decide é a coordenação de destino. Este pedido é seu; '
        + 'a decisão é da outra casa.');
    }
    if (t.situacao !== 'solicitada') return new Recusa(400, 'Esta solicitação já foi decidida.');
    t.situacao = 'aceita'; t.decididaPor = eu.fullName; t.decididaEm = new Date().toISOString();
    return { ok: true, aviso: `${t.nome} passa a ser desta casa e o perfil abre por completo. `
      + 'Histórico, documentos, medicamentos, alergias e pendências vêm junto; as ATAs fechadas '
      + 'da origem continuam imutáveis; e os dados bancários deixam a coordenação de origem.' };
  }

  if (seg[0] === 'transfers' && seg[2] === 'decline' && metodo === 'POST') {
    const t = TRANSFERENCIAS.find((x) => x.id === seg[1]);
    if (!t) return new Recusa(404, 'Solicitação não encontrada.');
    if (String(b.motivo ?? '').trim().length < 15) {
      return new Recusa(400, 'A justificativa é obrigatória e fica registrada nas duas casas. '
        + 'É por ela que a coordenação de origem decide o próximo passo da criança.');
    }
    t.situacao = 'devolvida'; t.justificativa = String(b.motivo);
    t.decididaPor = eu.fullName; t.decididaEm = new Date().toISOString();
    return { ok: true, aviso: 'Recusa registrada com justificativa nas duas casas. '
      + 'Nada mudou de lugar.' };
  }

  if (seg[0] === 'transfers' && seg[2] === 'cancel' && metodo === 'POST') {
    const t = TRANSFERENCIAS.find((x) => x.id === seg[1]);
    if (!t) return new Recusa(404, 'Solicitação não encontrada.');
    if (t.caixa !== 'enviada') {
      return new Recusa(400, 'Só a casa que pediu cancela o pedido.');
    }
    if (t.situacao !== 'solicitada') return new Recusa(400, 'Esta solicitação já foi decidida.');
    if (String(b.motivo ?? '').trim().length < 10) {
      return new Recusa(400, 'Diga por que o pedido está sendo cancelado. A outra coordenação lê.');
    }
    t.situacao = 'cancelada'; t.justificativa = String(b.motivo);
    t.decididaPor = eu.fullName; t.decididaEm = new Date().toISOString();
    return { ok: true, aviso: 'Pedido cancelado, com o motivo registrado nas duas casas.' };
  }

  // ---- acompanhamentos e relatórios
  if (rota === '/followups/axes') return EIXOS;
  if (rota === '/followups' && metodo === 'GET') {
    return ACOMPANHAMENTOS.map((f) => ({
      ...f, acolhido: kid(f.personId)?.nome ?? '—',
      proprio: f.redator === eu.fullName,
      podeAprovar: ['coordenador', 'gestor_geral'].includes(eu.role),
    }));
  }
  /**
   * `GET /followups/:id/sources` — o que PODE virar fonte (fase 134).
   *
   * Palavra fixa depois do `:id`, e por isso vem ANTES dos ramos que tratam
   * `followups/:id` — palavra literal caindo num `:param` é falha silenciosa.
   */
  if (seg[0] === 'followups' && seg[2] === 'sources' && metodo === 'GET') {
    const f = ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new Recusa(404, 'Acompanhamento não encontrado.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Somente equipe técnica e coordenação redigem acompanhamentos.');
    }
    const tipo = q.get('tipo');
    const candidatos = (FONTES_CANDIDATAS[f.id] ?? [])
      .filter((c) => !tipo || c.tipo === tipo)
      .map((c) => ({ ...c,
        jaEscolhida: FONTES_ESCOLHIDAS.some((e) =>
          e.followupId === f.id && e.entidade === c.entidade && e.id === c.id) }))
      .sort((a, x) => (a.quando < x.quando ? 1 : -1));
    return {
      periodo: { de: null, ate: null },
      aberto: f.situacao !== 'aprovado',
      tipos: [
        { cod: 'atividade', label: 'Linha do tempo' },
        { cod: 'ocorrencia', label: 'Ocorrências' },
        { cod: 'saude', label: 'Evoluções de saúde' },
        { cod: 'atendimento_tecnico', label: 'Atendimentos da equipe técnica' },
      ],
      candidatos,
      aviso: 'O acompanhamento guarda a REFERÊNCIA ao registro, nunca a cópia. '
        + 'O conteúdo de ocorrência restrita não aparece aqui: esta folha se imprime, '
        + 'e quem precisa lê na tela da ocorrência, onde cada abertura fica registrada.',
    };
  }

  /** `POST /followups/:id/sources` — a escolha humana, guardada por referência. */
  if (seg[0] === 'followups' && seg[2] === 'sources' && metodo === 'POST') {
    const f = ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new Recusa(404, 'Acompanhamento não encontrado.');
    if (f.situacao === 'aprovado') {
      return new Recusa(409, 'Acompanhamento aprovado não recebe fonte nova. Corrigir cria a '
        + 'versão seguinte. A aprovada continua sendo o retrato daquele momento.');
    }
    if (!b.entidade || !b.entityId) {
      return new Recusa(400, 'Informe a fonte que está sendo escolhida.');
    }
    const ja = FONTES_ESCOLHIDAS.some((e) => e.followupId === f.id
      && e.entidade === b.entidade && e.id === b.entityId);
    if (!ja) {
      FONTES_ESCOLHIDAS.push({ followupId: f.id, entidade: String(b.entidade),
        id: String(b.entityId) });
    }
    return { escolhida: true,
      aviso: b.classificacao === 'restrito'
        ? 'Fonte restrita: o acompanhamento guarda a referência, não a narrativa. Copiar o '
          + 'texto é decisão sua, feita à mão.'
        : null };
  }

  if (rota === '/followups/generate') {
    /* Sem a casa, o servidor recusa (fase 173): o botão mandava corpo vazio,
       o protótipo aceitava e o sistema de verdade não criava nada. */
    if (!b.houseId) return new Recusa(400, 'Informe a casa dos acompanhamentos.');
    return { criadas: 0, aviso: 'Pendências da semana e do mês criadas para os acolhidos '
      + 'ativos. Os eixos nascem vazios: a automação cria a pendência e nunca escreve a '
      + 'avaliação — o texto é de quem acompanha o caso.' };
  }
  /**
   * Rascunho e envio são DOIS atos, como no servidor: `draft` recebe os eixos
   * direto no corpo e `submit` é a decisão de entregar para aprovação. A tela
   * mandava tudo junto para `/save`, que não existe.
   */
  if (seg[0] === 'followups' && seg[2] === 'draft' && metodo === 'POST') {
    const f = ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new Recusa(404, 'Acompanhamento não encontrado.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Somente equipe técnica e coordenação redigem acompanhamentos.');
    }
    if (f.situacao === 'aprovado') {
      return new Recusa(400, 'Acompanhamento aprovado não se edita. Corrigir cria a versão '
        + 'seguinte, que precisa de nova aprovação, e a anterior continua legível.');
    }
    const eixos = b as Record<string, string>;
    if (!Object.keys(eixos).length) return new Recusa(400, 'Nenhum eixo informado.');
    f.eixos = eixos;
    f.redator = eu.fullName;
    f.situacao = 'rascunho';
    f.historico = [...f.historico, { id: uid(), quem: eu.fullName, acao: 'rascunho salvo',
      em: new Date().toISOString(), nota: null }];
    return { ok: true, aviso: 'Rascunho salvo. Ninguém além de você o lê enquanto não for enviado.' };
  }

  if (seg[0] === 'followups' && seg[2] === 'submit' && metodo === 'POST') {
    const f = ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new Recusa(404, 'Acompanhamento não encontrado.');
    const vazios = EIXOS.filter((e) => !String(f.eixos[e.cod] ?? '').trim());
    if (vazios.length) {
      return new Recusa(400, `Faltam eixos: ${vazios.map((e) => e.label).join('; ')}. `
        + 'Os eixos são obrigatórios. O que não foi observado se escreve como não observado, '
        + 'não se deixa em branco.');
    }
    f.situacao = 'em_aprovacao'; f.devolucao = null;
    f.historico = [...f.historico, { id: uid(), quem: eu.fullName,
      acao: 'enviado para aprovação', em: new Date().toISOString(), nota: null }];
    return { ok: true, aviso: 'Enviado para aprovação, com o seu nome como quem redigiu.' };
  }
  if (seg[0] === 'followups' && seg[2] === 'approve') {
    const f = ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new Recusa(404, 'Não encontrado.');
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Aprovar acompanhamento é da coordenação.');
    }
    if (f.redator === eu.fullName) {
      return new Recusa(400, 'Você redigiu este acompanhamento. Revisão feita pelo próprio '
        + 'autor não é revisão.');
    }
    f.situacao = 'aprovado'; f.aprovador = eu.fullName;
    f.historico = [...f.historico, { id: uid(), quem: eu.fullName, acao: 'aprovado',
      em: new Date().toISOString(), nota: String(b.nota ?? '') || null }];
    ARQUIVO = [{ id: uid(), categoria: 'Acompanhamento',
      caminho: `ACOLHIMENTO/${CASA.code}/2026/08/acompanhamento`,
      arquivo: `acompanhamento_${HOJE}_${uid()}_V${f.versao}.pdf`, estado: 'aguardando',
      restrito: false, tentativas: 0, erro: null, fechadoEm: new Date().toISOString() },
      ...ARQUIVO];
    return { ok: true, aviso: 'Aprovado. Esta versão virou o retrato daquele momento: não se '
      + 'edita mais, e a cópia documental entrou na fila do arquivo.' };
  }
  /*
   * `/followups/:id/return` — a devolução com motivo (fase 181, decisão de
   * 30/09). As mesmas recusas do servidor: só quem aprova, nunca o próprio
   * texto, só o que aguarda aprovação, motivo de 15 caracteres.
   */
  if (seg[0] === 'followups' && seg[2] === 'return' && metodo === 'POST') {
    const f = ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new Recusa(404, 'Acompanhamento não encontrado.');
    if (!['coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Devolver para correção é de quem aprova: a coordenação e o Gestor Geral.');
    }
    if (f.situacao !== 'em_aprovacao') return new Recusa(409, 'Este acompanhamento não está aguardando aprovação.');
    if (f.redator === eu.fullName) return new Recusa(403, 'Quem redigiu não devolve o próprio texto.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 15) {
      return new Recusa(400, 'Escreva o que precisa ser corrigido (mínimo 15 caracteres). É o que quem redigiu vai ler.');
    }
    const em = new Date().toISOString();
    f.devolucoes = [...(f.devolucoes ?? []), { id: uid(), quem: eu.fullName, em, motivo,
      eixos: { saude: f.eixos.saude ?? null, escola: f.eixos.escola ?? null,
               convivencia: f.eixos.convivencia ?? null, familia: f.eixos.familia ?? null } }];
    f.situacao = 'rascunho'; f.devolucao = motivo;
    f.historico = [...f.historico, { id: uid(), quem: eu.fullName, acao: 'devolvido para correção', em, nota: motivo }];
    return { situacao: 'rascunho', aviso: 'Devolvido para correção. Quem redigiu foi avisado, e a versão '
      + 'devolvida fica guardada no histórico, como estava.' };
  }
  if (seg[0] === 'followups' && seg.length === 2 && metodo === 'GET') {
    const f = ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new Recusa(404, 'Acompanhamento não encontrado.');
    return { ...f, acolhido: kid(f.personId)?.nome ?? '—', devolucoes: f.devolucoes ?? [] };
  }
  if (seg[0] === 'followups' && seg[2] === 'amend' && metodo === 'POST') {
    const f = ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new Recusa(404, 'Não encontrado.');
    if (String(b.motivo ?? '').trim().length < 10) {
      return new Recusa(400, 'Diga o que está sendo corrigido e por quê.');
    }
    const nova: Acompanhamento = {
      ...f, id: uid(), versao: f.versao + 1, situacao: 'rascunho',
      aprovador: null, redator: eu.fullName, devolucao: null,
      historico: [{ id: uid(), quem: eu.fullName,
        acao: `nova versão a partir da V${f.versao}`, em: new Date().toISOString(),
        nota: b.motivo }],
    };
    ACOMPANHAMENTOS = [nova, ...ACOMPANHAMENTOS];
    return { ok: true, aviso: `Criada a versão ${nova.versao}, que precisa de nova aprovação. `
      + `A V${f.versao} continua legível exatamente como foi aprovada.` };
  }
  /* A prévia da história (fase 369): as mesmas recusas do servidor. */
  if (rota === '/reports/historia/previa' && metodo === 'POST') {
    if (!QUEM_GERA_A_HISTORIA.includes(eu.role)) {
      return new Recusa(403, 'A história da criança é da equipe técnica, da coordenação e da gestão.');
    }
    const k = kid(String(b.personId ?? ''));
    if (!k) return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const todos = registrosDaHistoriaMock(k.id);
    const desde = ACOLHIMENTOS[k.id]?.ingressoEm?.slice(0, 10) ?? todos[0]?.dia ?? HOJE;
    const de = typeof b.de === 'string' && b.de ? b.de : desde;
    const ate = typeof b.ate === 'string' && b.ate ? b.ate : HOJE;
    if (de > ate) return new Recusa(400, 'A data inicial vem depois da final.');
    const regs = todos.filter((x) => x.dia >= de && x.dia <= ate);
    return {
      acolhido: k.nome, de, ate, desdeOAcolhimento: desde,
      tipos: TIPOS_DA_HISTORIA.map((t) => ({ ...t, quantos: regs.filter((x) => x.tipo === t.cod).length })),
      registros: regs.map((x) => ({ chave: x.chave, tipo: x.tipo, dia: x.dia, hora: x.hora, titulo: x.titulo,
        por: x.por, resumo: x.texto.length > 220 ? `${x.texto.slice(0, 217).trimEnd()}…` : x.texto })),
    };
  }
  if (rota === '/reports/kinds') {
    // Mesma lista do servidor, com o mesmo filtro por cargo: quem não pode
    // ver dado bancário não recebe o tipo de benefícios.
    const podeBanco = ['coordenador', 'gestor_geral'].includes(eu.role);
    return [
      { cod: 'diario', label: 'Diário', escopo: 'casa' },
      { cod: 'semanal', label: 'Semanal', escopo: 'pessoa' },
      { cod: 'mensal', label: 'Mensal', escopo: 'pessoa' },
      { cod: 'periodo', label: 'Período personalizado', escopo: 'casa' },
      { cod: 'individual', label: 'Individual completo', escopo: 'pessoa',
        partes: PARTES_DO_INDIVIDUAL.filter((x) => x !== 'Atendimentos da equipe técnica'
          || QUEM_LE_O_ATENDIMENTO_TECNICO.includes(eu.role)) },
      ...(QUEM_GERA_A_HISTORIA.includes(eu.role)
        ? [{ cod: 'historia', label: 'História da criança em ordem de data', escopo: 'pessoa',
             tiposDaHistoria: TIPOS_DA_HISTORIA }] : []),
      { cod: 'desenvolvimento', label: 'Desenvolvimento da criança na casa', escopo: 'pessoa' },
      { cod: 'ocorrencias', label: 'Ocorrências', escopo: 'casa' },
      { cod: 'alimentacao', label: 'Alimentação e restrições', escopo: 'casa' },
      { cod: 'saude', label: 'Evolução e Resumo de Saúde', escopo: 'pessoa' },
      { cod: 'judiciario', label: 'Judiciário', escopo: 'pessoa', exigeAprovacao: true },
      { cod: 'audiencia', label: 'Audiência concentrada', escopo: 'pessoa', exigeAprovacao: true },
      { cod: 'mensal_da_casa', label: 'Mensal da casa', escopo: 'casa', exigeAprovacao: true },
      ...(podeBanco
        ? [{ cod: 'beneficios', label: 'Benefícios e dados bancários', escopo: 'pessoa' }]
        : []),
    ];
  }
  if (rota === '/reports' && metodo === 'POST') {
    /* As mesmas recusas do servidor (fase 331): o protótipo aceitava sem a casa e com a
       finalidade curta, e o relatório só falhava no sistema de verdade. */
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new Recusa(400, 'Descreva a finalidade do relatório (mínimo 10 caracteres). Ela fica no documento e no registro de exportação.');
    }
    if (!b.personId && !b.houseId) return new Recusa(400, 'Este relatório é da casa: informe a unidade.');
    const cod = String(b.kind ?? '');
    const partes = b.partes === undefined || b.partes === null ? null
      : (Array.isArray(b.partes) ? [...new Set((b.partes as unknown[]).map((x) => String(x)))] : []);
    if (cod === 'historia' && !QUEM_GERA_A_HISTORIA.includes(eu.role)) {
      return new Recusa(403, 'A história da criança é da equipe técnica, da coordenação e da gestão.');
    }
    const listaDasPartes: readonly string[] = cod === 'historia'
      ? TIPOS_DA_HISTORIA.map((t) => t.cod) : PARTES_DO_INDIVIDUAL;
    if (partes && (!['individual', 'historia'].includes(cod) || !partes.length
        || partes.some((x) => !listaDasPartes.includes(x)))) {
      return new Recusa(400, 'Escolha ao menos uma das partes do relatório.');
    }
    const retirados = b.retirados === undefined || b.retirados === null ? null
      : (Array.isArray(b.retirados) && cod === 'historia' && b.retirados.length <= MAXIMO_DE_RETIRADOS
          && (b.retirados as unknown[]).every((x) => typeof x === 'string' && x.length <= 120)
        ? [...new Set(b.retirados as string[])] : 'invalido' as const);
    if (retirados === 'invalido') {
      return new Recusa(400, 'A lista dos registros retirados não veio inteira. Abra a prévia de novo.');
    }
    const acolhido = b.personId ? kid(String(b.personId))?.nome ?? null : null;
    const novo: Relatorio = {
      id: `rel-${Date.now()}`,
      tipo: TIPOS_RELATORIO_ROTULO[cod] ?? cod,
      tipoCod: cod,
      personId: (b.personId as string) ?? null,
      periodo: { de: String(b.de ?? ''), ate: String(b.ate ?? '') },
      unidade: b.personId ? null : CASA.code,
      finalidade: String(b.finalidade ?? ''),
      partes,
      retirados,
      situacao: 'rascunho',
      autor: eu.fullName,
      em: new Date().toISOString(),
      entregas: [],
    };
    RELATORIOS.unshift(novo);
    return {
      id: novo.id, situacao: 'rascunho', acolhido,
      exigeAprovacao: EXIGEM_APROVACAO.includes(cod),
      aviso: EXIGEM_APROVACAO.includes(cod)
        ? 'Rascunho criado, com a parte factual já preenchida pelo sistema. Ele ainda NÃO '
          + 'vale: envie para aprovação, e outra pessoa confere e assina.'
        : 'Rascunho criado com a parte factual já preenchida pelo sistema. '
          + 'Os campos de avaliação ficam em branco para a equipe escrever.',
    };
  }
  if (rota === '/reports' && metodo === 'GET') {
    return RELATORIOS.map((r) => ({
      ...r, acolhido: r.personId ? kid(r.personId)?.nome ?? '—' : null,
      exigeAprovacao: EXIGEM_APROVACAO.includes(r.tipoCod),
      // A mesma regra do servidor: em aprovação, cargo que aprova, e nunca
      // quem redigiu.
      podeAprovar: r.situacao === 'em_aprovacao'
        && ['coordenador', 'gestor_geral'].includes(eu.role) && r.autor !== eu.fullName,
    }));
  }
  /* ENVIAR PARA APROVAÇÃO — o passo que faltava entre gerar e aprovar. */
  if (seg[0] === 'reports' && seg[2] === 'submit' && metodo === 'POST') {
    const r = RELATORIOS.find((x) => x.id === seg[1]);
    if (!r) return new Recusa(404, 'Relatório não encontrado.');
    if (r.situacao === 'em_aprovacao') {
      return new Recusa(409, 'Este relatório já está aguardando aprovação da coordenação.');
    }
    if (r.situacao === 'aprovado') {
      return new Recusa(409,
        'Este relatório já foi aprovado. Aprovado não se reenvia: corrigir gera a versão '
        + 'seguinte, e a anterior continua legível como estava.');
    }
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403,
        'Seu cargo gera o relatório, mas não o envia para aprovação. Quem envia é a equipe '
        + 'técnica ou a coordenação da casa.');
    }
    r.situacao = 'em_aprovacao';
    return { situacao: 'em_aprovacao',
      aviso: 'Enviado para aprovação. Quem redigiu não aprova o próprio relatório: a '
        + 'coordenação da casa é quem confere e assina (§14.6).' };
  }
  if (seg[0] === 'reports' && seg[2] === 'delivery' && metodo === 'GET') {
    return RELATORIOS.find((x) => x.id === seg[1])?.entregas ?? [];
  }
  /*
   * EXPORTAÇÃO EM WORD, DE VERDADE, NO PROTÓTIPO.
   *
   * Antes daqui saía um .txt explicando que "no sistema real isto vem em
   * Word". Era verdade — o servidor gera .docx com timbre desde a fase 7 —,
   * mas quem testa clica em baixar, abre um bloco de notas e conclui, com toda
   * a razão, que o relatório não existe. A parte mais visível da entrega
   * parecia a menos pronta.
   *
   * Agora o protótipo monta o documento no navegador (`docx.ts`), com o timbre
   * do Pão dos Pobres e a folha na ABNT. O CONTEÚDO continua fictício e a
   * primeira folha diz isso — o que muda é que a forma do documento é a de
   * verdade, e é a forma que precisa ser conferida por quem assina.
   */
  /**
   * `POST /reports/:id/preview` — a folha ANTES de baixar.
   *
   * Devolve a ESTRUTURA do documento, não o arquivo: a tela desenha a mesma
   * folha que o Word vai imprimir, e quem confere confere de verdade, sem
   * baixar, achar na pasta e abrir o Word. Baixar continua sendo outro ato, com
   * finalidade declarada e registro próprio — a pré-visualização não substitui
   * nem dispensa isso.
   */

  /*
   * AS FOLHAS DOS DOCUMENTOS (§16).
   *
   * Estas rotas montam a folha com as MESMAS funções que o servidor usa —
   * `ata-folha.ts`, `ocorrencia-folha.ts`, `saude-folha.ts`, `grade-folha.ts`,
   * `combinados-folha.ts` —, e a partir dos MESMOS dados que a tela recebe,
   * chamando aqui dentro a rota de leitura. Um mock que montasse a folha por
   * conta própria seria a terceira versão do documento, e a demonstração
   * ensaiaria um sistema que não existe (a lição que a aba de relatórios
   * cobrou caro).
   *
   * Gerar o .docx no navegador, AQUI, é legítimo: o servidor de mentira é o
   * navegador. No aplicativo de verdade quem gera é o servidor, e é ele que
   * registra a saída.
   */
  const autorDaFolha = () => ({
    nome: eu.fullName, cargo: cargoNoDocumento(eu.role),
  });
  const casaDaFolha = `${CASA.code} · ${CASA.name}`;

  /** Exportar exige a finalidade escrita — a mesma recusa do servidor. */
  const exportarFolha = (folha: any) => {
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 10) {
      return new Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    return {
      nomeArquivo: nomeDaFolha(folha.titulo),
      conteudoBase64: gerarDocx(folha, timbreEmBytes()),
      aviso: folha.rascunho
        ? 'Documento gerado em Word, marcado como RASCUNHO na primeira página. '
          + 'Exportação registrada com o seu nome, a finalidade e o horário.'
        : 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, '
          + 'a finalidade e o horário. Converta para PDF na hora de enviar.',
    };
  };

  const folhaDoPlantao = (plantaoId: string) => {
    const p: any = responder(`/shifts/${plantaoId}`, ['shifts', plantaoId], q, {}, 'GET');
    if (p instanceof Recusa) return p;
    return folhaDaAta(
      {
        data: dataDoPlantao(p), turno: p.turno,
        status: p.ata?.status ?? p.status,
        conteudo: p.ata?.conteudo ?? null,
        pendencias: p.ata?.pendencias ?? null,
        episodios: (p.episodios ?? []).map((e: any) => ({
          quando: e.quando, classificacao: e.classificacao,
          relato: e.relato, por: e.registradoPor,
        })),
        passagens: (p.passagens ?? []).map((h: any) => ({
          quem: h.quem, cargo: cargoNoDocumento(h.cargo), assinadaEm: h.assinadaEm,
        })),
        /* As linhas da equipe, como o servidor passa desde a fase 166. */
        linhas: (p.linhas?.notas ?? []).map((n: any) => ({
          quando: n.quando, texto: n.texto, quem: n.quem,
          cargo: n.cargo ? cargoNoDocumento(n.cargo) : null, restrita: !!n.restrita,
        })),
        restritas: p.linhas?.restritas ?? 0,
      },
      SECOES_ATA.map((x) => ({ chave: x.chave, titulo: x.titulo })),
      casaDaFolha, autorDaFolha());
  };

  const folhaDaOcorrenciaMock = (id: string) => {
    const o: any = responder(`/incidents/${id}`, ['incidents', id], q, {}, 'GET');
    if (o instanceof Recusa) return o;
    return folhaDaOcorrencia({
      categoria: o.categoria, quando: o.quando, status: o.status,
      fato: o.fato, medidasImediatas: o.medidasImediatas,
      abertaPor: o.abertaPor, presentes: o.presentes, contatos: o.contatos, pendencias: o.pendencias,
      acolhidos: (o.acolhidos ?? []).map((a: any) => ({ nome: a.nome })),
      relatos: { relatos: (o.relatos?.relatos ?? []) },
      sinteses: o.sinteses ?? [],
    }, autorDaFolha());
  };

  const folhaDaSaudeMock = (pid: string) => {
    const h: any = responder(`/nursing/history/${pid}`, ['nursing', 'history', pid], q, {}, 'GET');
    if (h instanceof Recusa) return h;
    const pessoa = kid(pid);
    if (!pessoa) return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    return folhaDeSaude({ nome: pessoa.nome }, h, casaDaFolha, autorDaFolha());
  };

  const folhaDaGradeMock = () => {
    const doses: any = responder('/medications', ['medications'], q, {}, 'GET');
    if (doses instanceof Recusa) return doses;
    return folhaDaGrade(casaDaFolha, doses, autorDaFolha());
  };

  const folhaDosCombinadosMock = () => {
    const d: any = responder('/alignments', ['alignments'], q, {}, 'GET');
    if (d instanceof Recusa) return d;
    return folhaDosCombinados(
      casaDaFolha,
      (d.combinados ?? []).map((a: any) => ({
        texto: a.texto, responsavel: a.responsavel, prazo: a.prazo,
        por: a.por, criadoEm: a.criadoEm, situacao: a.situacao,
      })),
      (d.reunioes ?? []).map((m: any) => ({ data: m.data, titulo: m.titulo, por: m.por })),
      autorDaFolha());
  };

  {
    const doImpacto = responderImpacto(rota, seg, q, b, metodo, {
      eu, chamar: responder, exportarFolha,
    });
    if (doImpacto !== undefined) return doImpacto;
    const doPeriodo = responderPeriodo(rota, q, b, metodo, {
      eu, chamar: responder, exportarFolha, autorDaFolha,
    });
    if (doPeriodo !== undefined) return doPeriodo;
  }

  if (seg[0] === 'shifts' && seg[2] === 'folha' && metodo === 'GET') {
    return folhaDoPlantao(seg[1]);
  }
  if (seg[0] === 'shifts' && seg[2] === 'export' && metodo === 'POST') {
    const f = folhaDoPlantao(seg[1]);
    return f instanceof Recusa ? f : exportarFolha(f);
  }
  if (seg[0] === 'incidents' && seg[2] === 'folha' && metodo === 'GET') {
    return folhaDaOcorrenciaMock(seg[1]);
  }
  if (seg[0] === 'incidents' && seg[2] === 'export' && metodo === 'POST') {
    const f = folhaDaOcorrenciaMock(seg[1]);
    return f instanceof Recusa ? f : exportarFolha(f);
  }
  if (seg[0] === 'nursing' && seg[1] === 'history' && seg[3] === 'folha' && metodo === 'GET') {
    return folhaDaSaudeMock(seg[2]);
  }
  if (seg[0] === 'nursing' && seg[1] === 'history' && seg[3] === 'export' && metodo === 'POST') {
    const f = folhaDaSaudeMock(seg[2]);
    return f instanceof Recusa ? f : exportarFolha(f);
  }
  if (rota === '/medications/folha' || rota.startsWith('/medications/folha?')) {
    return folhaDaGradeMock();
  }
  if (rota === '/medications/export' && metodo === 'POST') {
    const f = folhaDaGradeMock();
    return f instanceof Recusa ? f : exportarFolha(f);
  }
  if (rota === '/alignments/folha' || rota.startsWith('/alignments/folha?')) {
    return folhaDosCombinadosMock();
  }
  if (rota === '/alignments/export' && metodo === 'POST') {
    const f = folhaDosCombinadosMock();
    return f instanceof Recusa ? f : exportarFolha(f);
  }

  /* O RELATÓRIO DAS VIVÊNCIAS (fase 237): a mesma regra do servidor
     (`vivencias-folha.ts`), com as escolhas de quem pede e as fotos conforme o cargo.
     Os bytes das fotos só vão para gerar o Word, como no servidor. */
  if (seg[0] === 'people' && seg[2] === 'memories' && (seg[3] === 'folha' || seg[3] === 'export') && metodo === 'POST') {
    semearDossie();
    const crianca = todosKids().find((k) => k.id === seg[1]);
    if (!crianca) return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const dados = {
      crianca: { nome: crianca.nome, casa: `${CASA.code} · ${CASA.name}` },
      itens: VIVENCIAS.filter((v) => v.personId === seg[1]).map((v) => ({
        id: v.id, tipo: v.tipo, quando: String(v.quando).slice(0, 10), descricao: v.descricao,
        registradoPor: v.registradoPor ?? null,
        fotos: v.fotos.map((f) => ({ id: f.id, autorizada: f.autorizacaoRegistrada,
          foto: seg[3] === 'export' ? fotoParaOWord(f.conteudo) : null })),
      })),
      rotulos: Object.fromEntries(TIPOS_DE_VIVENCIA.map((t) => [t.code, t.label])),
    };
    const escolhas = {
      de: b.de || null, ate: b.ate || null,
      tipos: Array.isArray(b.tipos) ? b.tipos : null, ids: Array.isArray(b.ids) ? b.ids : null,
      comFotos: b.comFotos !== false,
    };
    const folha = folhaDasVivencias(dados, escolhas, eu.role, autorDaFolha());
    if (seg[3] === 'export') return exportarFolha(folha);
    return {
      folha,
      fotosForaPeloCargo: escolhas.comFotos ? fotosForaPeloCargo(vivenciasEscolhidas(dados.itens, escolhas), eu.role) : 0,
      incluiTodasAsFotos: incluiTodasAsFotos(eu.role),
    };
  }

  /* A SAÍDA COM A HISTÓRIA (fase 270): a mesma folha do servidor (`saida-folha.ts`),
     com o perfil, os remédios, o dossiê e o álbum do protótipo. O Word leva só as
     fotografias com autorização de imagem, e os bytes só vão para gerar o arquivo. */
  if (seg[0] === 'impacto' && seg[1] === 'saida' && seg.length === 5
      && (seg[4] === 'folha' ? metodo === 'GET' : seg[4] === 'export' && metodo === 'POST')) {
    if (!QUEM_PREPARA_A_SAIDA.includes(eu.role)) {
      return new Recusa(403, 'A folha de transição e o livro da vida são preparados pela equipe técnica e pela coordenação.');
    }
    semearDossie();
    const k = todosKids().find((x) => x.id === seg[2]);
    if (!k) return new Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const perfil: any = responder(`/people/${k.id}`, ['people', k.id], q, {}, 'GET');
    if (perfil instanceof Recusa) return perfil;
    const desde = ACOLHIMENTOS[k.id]?.ingressoEm
      ?? k.episodios?.find((e) => e.status === 'ativo')?.started_at?.slice(0, 10) ?? null;
    const crianca = { nome: k.nome, nascimento: k.nascimento ?? null, casa: `${CASA.code} · ${CASA.name}`, desde };
    let folha;
    if (seg[3] === 'transicao') {
      const ultimoDeCada = new Map<string, DocumentoMock>();
      for (const d of DOSSIE_DOCS.filter((x) => x.personId === k.id && x.categoria !== 'judicial_socioassistencial')) {
        const chave = d.chave ?? d.id;
        const antes = ultimoDeCada.get(chave);
        if (!antes || antes.anexadoEm < d.anexadoEm) ultimoDeCada.set(chave, d);
      }
      folha = folhaDeTransicao({
        crianca,
        cuidados: perfil.cuidadosEssenciais ?? null,
        saude: (perfil.condicoesSaude ?? []).map((c: any) => ({
          tipo: c.kind, descricao: c.rotulo ?? c.description, gravidade: c.severity ?? null })),
        alimentacao: (perfil.restricoesAlimentares ?? []).map((r: any) => ({
          restricao: r.restriction, substituicao: r.substitution ?? null, orientacao: r.guidance ?? null })),
        remedios: ESQUEMAS.filter((e) => e.acolhido.id === k.id && e.status === 'ativa'
            && (!e.fim || e.fim >= diasAtras(0)))
          .map((e) => ({ nome: e.medicamento, dose: e.dose, via: e.via, horarios: [...e.horarios].sort(),
                         orientacao: e.condicaoUso, ate: e.fim })),
        escola: perfil.escola?.nome
          ? { nome: perfil.escola.nome, serie: perfil.escola.serie ?? null, turno: perfil.escola.turno ?? null } : null,
        documentos: [...ultimoDeCada.values()]
          .map((d) => ({ titulo: d.titulo, data: d.emitidoEm ?? null }))
          .sort((a, b) => a.titulo.localeCompare(b.titulo)),
      }, autorDaFolha());
    } else if (seg[3] === 'livro') {
      const traj: any = responder(`/impacto/trajetoria/${k.id}`, ['impacto', 'trajetoria', k.id], q, {}, 'GET');
      folha = folhaDoLivroDaVida({
        crianca: { nome: crianca.nome, casa: crianca.casa, desde },
        marcos: traj instanceof Recusa ? [] : (traj.marcos ?? []).map((m: any) => ({
          tipo: m.tipoRotulo ?? 'Conquista', quando: String(m.quando).slice(0, 10),
          descricao: m.descricao, instituicao: m.instituicao ?? null })),
        vivencias: VIVENCIAS.filter((v) => v.personId === k.id).map((v) => ({
          tipo: ROTULO_DA_VIVENCIA[v.tipo] ?? v.tipo, quando: String(v.quando).slice(0, 10), descricao: v.descricao,
          fotos: v.fotos.map((f) => ({ autorizada: f.autorizacaoRegistrada,
            foto: seg[4] === 'export' && f.autorizacaoRegistrada ? fotoParaOWord(f.conteudo) : null })) })),
      }, autorDaFolha());
    } else return new Recusa(404, 'Não encontrado.');
    return seg[4] === 'export' ? exportarFolha(folha) : folha;
  }

  if (seg[0] === 'reports' && seg[2] === 'preview' && metodo === 'POST') {
    const r = RELATORIOS.find((x) => x.id === seg[1]);
    if (!r) return new Recusa(404, 'Relatório não encontrado.');
    return documentoDoRelatorio(
      r, r.personId ? kid(r.personId) : null,
      r.finalidade, r.situacao !== 'aprovado');
  }

  if (seg[0] === 'reports' && seg[2] === 'export') {
    const r = RELATORIOS.find((x) => x.id === seg[1]);
    if (!r) return new Recusa(404, 'Relatório não encontrado.');
    const finalidade = String(b.finalidade ?? '').trim();
    if (!finalidade) return new Recusa(400, 'Informe a finalidade da exportação.');
    const crianca = r.personId ? kid(r.personId) : null;
    const rascunho = r.situacao !== 'aprovado';

    const doc = documentoDoRelatorio(r, crianca, finalidade, rascunho);
    anotarNoRastro(r.id, { acao: 'Relatório exportado', codigo: 'report.export', finalidade,
      detalhe: { formato: 'docx' } });
    return {
      formato: 'docx',
      nomeArquivo: nomeDeArquivo(`relatorio-${r.tipo}-${r.periodo.de}-a-${r.periodo.ate}`),
      conteudoBase64: gerarDocx(doc, timbreEmBytes()),
      aviso: rascunho
        ? 'Documento gerado em Word, marcado como RASCUNHO na primeira página. '
          + 'Ele só deixa de ser rascunho depois da aprovação de outra pessoa.'
        : 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, '
          + 'a finalidade e o horário. Converta para PDF na hora de enviar.',
    };
  }
  if (seg[0] === 'reports' && seg[2] === 'approve') {
    const r = RELATORIOS.find((x) => x.id === seg[1]);
    if (!r) return new Recusa(404, 'Não encontrado.');
    if (r.autor === eu.fullName) {
      return new Recusa(400, 'Você escreveu este relatório. Quem aprova é outra pessoa.');
    }
    r.situacao = 'aprovado';
    anotarNoRastro(r.id, { acao: 'Relatório aprovado', codigo: 'report.approve' });
    return { ok: true, aviso: 'Relatório aprovado. O sistema gera e não envia: a entrega ao '
      + 'Judiciário, ao Conselho Tutelar ou ao Ministério Público é feita por uma pessoa e '
      + 'registrada aqui.' };
  }
  if (seg[0] === 'reports' && seg[2] === 'delivery') {
    const r = RELATORIOS.find((x) => x.id === seg[1]);
    if (!r) return new Recusa(404, 'Não encontrado.');
    if (!String(b.destino ?? '').trim()) return new Recusa(400, 'Informe o destinatário.');
    r.entregas = [...r.entregas, { id: uid(), destino: b.destino,
      meio: b.meio ?? 'Protocolo presencial', em: new Date().toISOString(),
      protocolo: String(b.protocolo ?? '').trim() || null, por: eu.fullName }];
    return { ok: true, aviso: 'Entrega registrada com destinatário, meio, data e o seu nome. '
      + 'Nenhum envio automático saiu do sistema.' };
  }

  // ---- arquivo documental
  // ---- arquivo documental: as rotas do servidor (§16)
  //
  // Chamava /archive (é /archive/queue), /archive/:id/retry (não existe: a
  // retentativa é da FILA, em /archive/process) e /archive/documents, que
  // casava com GET /archive/:id — o servidor leria "documents" como um id.

  if (rota === '/archive/queue' && metodo === 'GET') {
    if (['educador', 'cozinha', 'enfermagem'].includes(eu.role)) {
      return new Recusa(403, 'A fila do arquivo é da equipe técnica, da coordenação e do '
        + 'Gestor Geral. Educadores não têm acesso às pastas (§16.5).');
    }
    return ARQUIVO
      // A pasta restrita é outra raiz e outra permissão: quem não alcança não
      // recebe a linha. Não é filtro de tela — o item não é devolvido.
      .filter((a) => !a.restrito || ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role))
      .map((a) => ({
        id: a.id, caminho: a.caminho, arquivo: a.arquivo, entidade: a.categoria,
        versao: a.arquivo.includes('_V2') ? 'V2_ADENDO' : 'V1',
        situacao: a.estado, tentativas: a.tentativas, areaRestrita: a.restrito,
      }));
  }

  if (rota === '/archive/reconcile' && metodo === 'GET') {
    if (['educador', 'cozinha'].includes(eu.role)) {
      return new Recusa(403, 'Seu cargo não tem acesso a este conteúdo.');
    }
    const cats = [...new Set(ARQUIVO.map((a) => a.categoria))];
    const porCategoria = cats.map((c) => {
      const dela = ARQUIVO.filter((a) => a.categoria === c);
      return {
        categoria: c,
        aguardando: dela.filter((a) => ['aguardando', 'enviando'].includes(a.estado)).length,
        falhou: dela.filter((a) => a.estado === 'falhou').length,
        verificado: dela.filter((a) => a.estado === 'verificado').length,
      };
    });
    const pendentes = porCategoria.reduce((n, c) => n + c.aguardando + c.falhou, 0);
    return {
      porCategoria, pendentes,
      aviso: pendentes
        ? 'Há documentos fechados que ainda não estão no arquivo. Eles continuam íntegros no sistema.'
        : 'Nada pendente: tudo o que fechou está arquivado e verificado.',
    };
  }

  /** Retentativa é da FILA e é idempotente: mesma versão, mesmo arquivo. */
  if (rota === '/archive/process' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(eu.role)) {
      return new Recusa(403, 'Sem permissão para processar a fila do arquivo.');
    }
    const limite = Number(b.limite ?? 5);
    const pendentes = ARQUIVO
      .filter((a) => ['aguardando', 'enviando', 'falhou', 'salvo'].includes(a.estado))
      .slice(0, limite);
    const itens = pendentes.map((a) => {
      a.tentativas += 1;
      a.estado = 'verificado';
      a.erro = null;
      return { id: a.id, situacao: 'verificado' };
    });
    return { processados: itens.length, itens };
  }

  if (seg[0] === 'archive' && seg.length === 2 && metodo === 'GET') {
    const a = ARQUIVO.find((x) => x.id === seg[1]);
    if (!a) return new Recusa(404, 'Item de arquivo não encontrado.');
    return {
      id: a.id, caminho: a.caminho, arquivo: a.arquivo, categoria: a.categoria,
      entidade: a.categoria, entityId: a.id,
      versao: a.arquivo.includes('_V2') ? 'V2_ADENDO' : 'V1',
      situacao: a.estado, tentativas: a.tentativas, ultimoErro: a.erro,
      driveFileId: null, sha256: null, areaRestrita: a.restrito,
      fechadoEm: a.fechadoEm,
      enviadoEm: a.estado === 'aguardando' ? null : a.fechadoEm,
      verificadoEm: a.estado === 'verificado' ? a.fechadoEm : null,
      historico: a.estado === 'falhou'
        ? [{ de: 'aguardando', para: 'enviando', erro: null, em: a.fechadoEm },
           { de: 'enviando', para: 'falhou', erro: a.erro, em: a.fechadoEm }]
        : [{ de: 'aguardando', para: 'salvo', erro: null, em: a.fechadoEm }],
    };
  }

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
    responder,
    trocar,
    lerEu: () => eu,
    trocarEu: (u: typeof eu) => { eu = u; },
  };
}
