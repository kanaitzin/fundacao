import { Fragment, useEffect, useRef, useState } from 'react';
import { VELOCIDADES, escolherVelocidade, escolherVoz, listarVozes, prepararFala, quandoAsVozesChegarem,
  velocidadeDaLeitura, vozDaLeitura, type VozDoAparelho } from './voz-da-leitura';
import { api, apiAosPoucos, ErroApi, SemConexao } from './api';
import { Icone, SimboloDaAcolhe } from './icones';
import { AnexosDaMensagem, EscolherAnexo, Escolhido, base64De, oferecerFotosDaAcolhe } from './anexos';
import { recusaDosAnexos } from '../../backend/src/kernel/arquivos/anexos-da-mensagem.regra';
import { MEXEM_NA_TELA, rotaDeLeituraPermitida } from '../../backend/src/modules/assistente/ferramentas';
import { calcular, numeroEmPortugues } from '../../backend/src/modules/assistente/calculo';
import { notaDoMomento } from '../../backend/src/modules/assistente/momento';
import { INICIO_DO_DIURNO, horaNaInstituicao, turnoAgora } from './turno';
import { PRECISA_DA_CRIANCA, TELAS_DA_PERGUNTA, criancaDaPergunta, perguntaQueLe, respostaQueLe, rotasDaPergunta } from './acolhe-que-le';
import type { ContextoQueLe, Lido, PerguntaQueLe } from './acolhe-que-le';
import { porQueNaoConsigo, sugestaoDoNaoEntendido } from './acolhe-por-que';
import { FIM_DO_PASSO, Passo, fraseDoPasso, nomeDoBotao, oQueSeQuerFazer, botaoServeAoPedido, pedeOPassoAPasso } from './acolhe-passo-a-passo';
import { palavrasEnsinadas } from '../../backend/src/modules/assistente/palavras-da-casa';
import type { PalavraDaCasa } from '../../backend/src/modules/assistente/palavras-da-casa';
import { CriancaDaCasa, DESTINOS_DE_TEXTO, criancasNoPedido, ehPergunta, pedeAcao, pedeFormulario, responderPeloGuia, TelaDoGuia } from './acolhe-guia';
import { apertarBotao, apertarEste, botoesDaTela, camposDaTela, preencherCampo, textoDaTela } from './acolhe-tela';
import { APRESENTACAO, COMO_CONVERSAR, DOCUMENTOS_QUE_EU_FACO, FRASES_PRONTAS, boasVindas, frasesDoCargo } from './acolhe-boas-vindas';
import { Ditado, aceitarAvisoDaVoz, avisoDaVozAceito, iniciarDitado, juntarAoTexto, reconhecimentoDeVoz } from './ditado';

/**
 * O dia e o turno de agora PELO HORÁRIO DA CASA (fase 363): cada casa define o seu
 * desde a 159, e o turno fixo das oito errava o plantão da casa que mudou o horário.
 * Quem responde é o servidor (`app_turno_de`); sem resposta, vale o padrão da Fundação.
 */
async function turnoDaCasa(casaId: string): Promise<{ dia: string; turno: 'diurno' | 'noturno' } | null> {
  const h = await api<{ agora?: { dia: string; turno: 'diurno' | 'noturno' } }>(`/houses/${casaId}/turnos`)
    .catch(() => null);
  return h?.agora ?? null;
}

/**
 * A ACOLHE+AI, EM TODAS AS TELAS (fase 192; pedido e decisões de 08/10).
 *
 * Minimizada num botão no canto; aberta, é uma conversa. Ela:
 *  - explica o sistema e leva à tela certa, por link ou indo junto;
 *  - lê os dados com o acesso de quem conversa: quem executa a leitura é ESTA
 *    tela, pelas rotas de sempre (`ferramentas.ts` explica por quê);
 *  - propõe registros, e NUNCA grava sozinha: a proposta é um cartão, e a
 *    pessoa confirma; a gravação sai no nome dela, e a auditoria anota que foi
 *    preparada com a assistente;
 *  - lê o que a pessoa anexar (foto ou PDF) e propõe onde guardar;
 *  - fala (lê a resposta e a tela em voz alta) e ouve (o microfone do navegador);
 *  - anota as sugestões de melhoria da equipe;
 *  - mexe na tela junto com a pessoa (fase 193): com a licença dela, uma vez
 *    por conversa, abre o formulário e escreve nos campos à vista, e o painel
 *    vira uma faixa para a pessoa ver o trabalho. NUNCA salva (`acolhe-tela.ts`);
 *  - faz a conta exata e monta a tabela para apresentar, com a planilha para
 *    baixar, que fica na auditoria como toda exportação (fase 193).
 *
 * E escreve como gente (fase 193): o `humanizar` tira o travessão, a lista e o
 * negrito que escaparem do modelo, porque a conversa é de colega para colega.
 *
 * A conversa mora AQUI, e some ao sair ou ao começar outra: não é registro, e
 * o que importa dela vira registro pela proposta confirmada.
 */
type Bloco = { type: string; [k: string]: unknown };
type MensagemDoModelo = { role: 'user' | 'assistant'; content: string | Bloco[] };
/** Antes do limite do servidor (80 mensagens, 25 MB de corpo), a conversa vira resumo: 50, mais as doze voltas de uma pergunta (24), cabe nas 80. */
const LIMITE_DA_CONVERSA = { mensagens: 50, bytes: 12_000_000 };

type Proposta =
  | { tipo: 'propor_linha_na_ata'; ataId: string; texto: string; restrita?: boolean }
  | { tipo: 'propor_anexo_no_dossie'; pessoaId: string; anexo: number; chave: string; titulo: string; validoAte?: string }
  | { tipo: 'propor_sugestao'; texto: string; tela?: string };

interface Tabela { titulo: string; colunas: string[]; linhas: (string | number | null)[][]; fonte: string }

interface Linha {
  id: number;
  quem: 'pessoa' | 'acolhe' | 'nota';
  texto: string;
  anexo?: string;
  proposta?: Proposta & { estado: 'aberta' | 'feita' | 'recusada' | 'erro'; detalhe?: string };
  conta?: { rotulo: string; conta: string; resultado: string };
  tabela?: Tabela;
  licenca?: 'aberta' | 'sim' | 'nao';
  rascunho?: Rascunho;
  /** O que a Acolhe+AI escreveu na tela nesta vez, para a pessoa conferir (fase 195). */
  feito?: { campo: string; valor: string }[];
}

/**
 * O RASCUNHO (fase 195): o texto que a Acolhe+AI organizou, antes de qualquer
 * registro. A pessoa edita, aprova, acrescenta falando, anexa foto e o leva
 * para a tela onde ele fica, e ali ainda confere e salva.
 */
interface Rascunho {
  titulo: string; texto: string; tela?: string; fotos: Escolhido[];
  estado: 'aberto' | 'aprovado' | 'levado' | 'descartado';
}


/**
 * A conversa de colega para colega (fase 193): o que escapar do modelo em
 * forma de documento técnico vira frase. Travessão vira vírgula, marcador de
 * lista e título somem, negrito some. O link [texto](tela:x) fica.
 */
export function humanizar(t: string): string {
  return t
    .replace(/\s*[\u2014\u2013]\s*/g, ', ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*(?:[-*\u2022]|\d{1,2}[.)])\s+/gm, '')
    .replace(/\*\*|__/g, '')
    .replace(/,\s*,/g, ',')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** A planilha como o Excel em português abre: ponto e vírgula, vírgula decimal, BOM. */
function emPlanilha(t: Tabela): string {
  const celula = (v: string | number | null) => {
    if (v === null || v === undefined) return '';
    let x = typeof v === 'number' ? String(v).replace('.', ',') : String(v);
    /* Texto que o Excel leria como fórmula ganha um apóstrofo, como na planilha do servidor (fase 404). */
    if (typeof v === 'string' && /^[=+\-@\t]/.test(x) && !/^[+-]?[\d.,]+$/.test(x)) x = `'${x}`;
    return /[;"\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
  };
  return '\ufeff' + [t.colunas, ...t.linhas].map((l) => l.map(celula).join(';')).join('\r\n');
}

const VOZES = ['Toda a equipe', 'Coordenação de acolhimento', 'Psicologia', 'Análise de sistemas', 'Engenharia'];
const MAX_VOLTAS = 12;
const LIMITE_RESULTADO = 30_000;

/** Lê em voz alta, em português, com a voz que o aparelho tiver. */
function falar(texto: string, aoTerminar?: () => void) {
  if (!('speechSynthesis' in window)) { aoTerminar?.(); return; }
  window.speechSynthesis.cancel();
  const fala = new SpeechSynthesisUtterance(texto.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').slice(0, 4000));
  /* A melhor voz do aparelho, ou a escolhida na folha Voz da leitura, um pouco mais ágil (fase 311). */
  prepararFala(fala);
  if (aoTerminar) { fala.onend = aoTerminar; fala.onerror = aoTerminar; }
  window.speechSynthesis.speak(fala);
}

/** O texto da resposta sem os links da conversa, para copiar e ouvir. */
const textoLimpo = (t: string) => t.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*/g, '');

const DESCRICAO: Record<Proposta['tipo'], string> = {
  propor_linha_na_ata: 'Escrever esta linha na ATA do plantão',
  propor_anexo_no_dossie: 'Guardar o anexo no dossiê da criança',
  propor_sugestao: 'Registrar esta sugestão de melhoria',
};

const sem = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** No perfil, o verbo e as palavras de ligação não escolhem botão: o que escolhe é o assunto. */
const GENERICAS = /^(quero|preciso|gostaria|registrar|registra|escrever|escreve|acrescentar|acrescenta|atualizar|atualiza|lancar|lanca|anotar|anota|cadastrar|incluir|abrir|abre|abra|perfil|ficha|dela|dele|sobre|para|crianca|fazer|nova|novo|uma|pode|leva|mostra|mostrar)$/;

/* O PERFIL EM ABAS (fase 208; reorganizado na 221): o assunto do pedido escolhe a aba, como a
   pessoa escolheria ("as visitas do Bruno" abre Família e visitas). Aba não grava. O passo a
   passo (fase 337) lê a mesma lista para acender a aba. */
  /** Os papéis da criança, que moram no dossiê dela (fase 205). */
const DO_DOSSIE = /\b(vacina\w*|receita\w*|certidao|carteira de vacina\w*|documento\w*|rg|laudo\w*|declaracao)\b/;

const ABA_DO_ASSUNTO: [RegExp, string][] = [
    /* A saída com a história (fase 270) mora na aba Documentos, antes da regra das saídas. */
    [/\b(livro da vida|folha de transicao|transicao)\b/, 'Documentos'],
    [/\b(atendimento\w*|psicolog\w*|psicopedagog\w*|servico social|sessao|sessoes|desenho\w*)\b/, 'Atendimentos'],
    [/\b(dia a dia|historico|o dia d[ea]l[ea]|refeic\w*|almoc\w*|janta\w*|chamada\w*|presenca)\b/, 'Dia a dia'],
    [/\b(tudo sobre|quem e|dados d[ea]l[ea]|idade|quanto tempo|tempo de acolhimento|pia)\b/, 'Geral'],
    [/\b(visita\w*|familia\w*|contato\w*|mae|pai|avo|tia|tio|madrinha|sair|saida\w*|portao|acompanhante)\b/, 'Família e visitas'],
    [/\b(saude|alergi\w*|remedio\w*|doenca\w*|consulta\w*|internac\w*|restric\w*)\b/, 'Saúde'],
    [/\b(escola\w*|educac\w*|estud\w*|bimestre|conceito|curso\w*)\b/, 'Educação'],
    [/\b(judic\w*|juiz\w*|juizo|processo\w*|oficio\w*|reavalia\w*|como (ela |ele )?chegou)\b/, 'Judiciário'],
    [/\b(aniversari\w*|conquista\w*|foto\w*|memoria\w*|vivencia\w*)\b/, 'Vivências'],
    [/\b(documento\w*|cadastro|correc\w*|quem mexeu|certidao|rg|cpf)\b/, 'Documentos'],
  ];

export function AcolheAI({ casa, telaAtual, telas, navegar, abrirCrianca, nome, papel }: {
  casa: { id: string; nome: string } | null;
  /** O nome de quem conversa, para as boas-vindas (fase 300). */
  nome?: string;
  /** O cargo de quem conversa, para as frases prontas que só alguns cargos usam (fase 303). */
  papel?: string;
  telaAtual: string;
  telas: TelaDoGuia[];
  navegar: (tela: string) => void;
  abrirCrianca: (pessoaId: string) => void;
}) {
  const [aberta, setAberta] = useState(false);
  const [ligada, setLigada] = useState<boolean | null>(null);
  const relatoPedido = useRef(false);
  const [escolhendoVoz, setEscolhendoVoz] = useState(false);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [texto, setTexto] = useState('');
  /* Até dez fotos ou PDFs por pergunta (fase 233), como no WhatsApp. */
  const [anexosDaPergunta, setAnexosDaPergunta] = useState<Escolhido[]>([]);
  const [anexando, setAnexando] = useState(false);
  /* O botão de câmera (fase 194) abre o anexo já na câmera, no modo documento. */
  const [pelaCamera, setPelaCamera] = useState(false);
  const [ocupada, setOcupada] = useState(false);
  /* A pergunta da licença espera resposta, e o Enviar fica parado até ela (fase 303: parecia travado). */
  const [esperaLicenca, setEsperaLicenca] = useState(false);
  const [lendo, setLendo] = useState('');
  /* A resposta enquanto é escrita (fase 240): só para ver; a fala de verdade
     entra na conversa quando ela termina. */
  const [escrevendo, setEscrevendo] = useState('');
  const [voz, setVoz] = useState(VOZES[0]);
  /* OUVIR E COPIAR (fase 300): cada resposta tem os dois, embaixo, como nos
     aplicativos de IA. A leitura de uma resposta se para tocando de novo. */
  const [falandoId, setFalandoId] = useState<number | null>(null);
  const [copiadoId, setCopiadoId] = useState<number | null>(null);
  /* A CONVERSA POR VOZ (fase 300) é a das mãos ocupadas da 242, com tela própria:
     ela fala a resposta e o microfone volta. `falandoAgora` acende o círculo. */
  const [falandoAgora, setFalandoAgora] = useState(false);
  /* MÃOS OCUPADAS (fase 242): a pessoa fala, a pergunta vai sozinha depois de
     um silêncio, a resposta é lida em voz alta e o microfone volta a ouvir
     quando a leitura acaba (antes disso ele ouviria a própria Acolhe+AI). */
  const [maos, setMaos] = useState(false);
  /* As palavras que a equipe ensinou e a coordenação aprovou (fase 244). */
  const [ensinadas, setEnsinadas] = useState<PalavraDaCasa[]>([]);
  const [ensinando, setEnsinando] = useState(false);
  const [palavraDiz, setPalavraDiz] = useState('');
  const [palavraQuer, setPalavraQuer] = useState('');
  const maosRef = useRef(false);
  const falado = useRef('');
  const silencio = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ouvindo, setOuvindo] = useState(false);
  const [avisoVoz, setAvisoVoz] = useState(false);
  /** Recolhida numa faixa enquanto mexe na tela, para a pessoa ver o trabalho. */
  const [recolhida, setRecolhida] = useState(false);
  const [faixa, setFaixa] = useState('');
  const licenca = useRef<'perguntar' | 'sim' | 'nao'>('perguntar');
  const respostaDaLicenca = useRef<((sim: boolean) => void) | null>(null);
  const parar = useRef(false);
  const historico = useRef<MensagemDoModelo[]>([]);
  const anexos = useRef<Escolhido[]>([]);
  const seq = useRef(0);
  const fim = useRef<HTMLDivElement | null>(null);
  const ditado = useRef<Ditado | null>(null);
  const preenchidos = useRef<{ campo: string; valor: string }[]>([]);
  const ditadoDoRascunho = useRef<{ id: number; d: Ditado } | null>(null);
  const [rascunhoOuvindo, setRascunhoOuvindo] = useState<number | null>(null);
  const [falaProvisoria, setFalaProvisoria] = useState('');
  /** O que a pessoa confirmou ou recusou desde a última pergunta: vai junto com a próxima. */
  const pendenteParaOModelo = useRef<string[]>([]);
  /** As crianças da casa aberta, para o guia achar o nome no pedido (fase 196). */
  const criancas = useRef<{ casa: string; lista: CriancaDaCasa[] } | null>(null);
  /** As frases prontas só oferecem o que a pessoa alcança. */
  const alcanca = (tela: string) => telas.some((x) => x.chave === tela);

  useEffect(() => {
    if (!aberta || ligada !== null) return;
    api<{ ligada: boolean }>('/assistente/estado')
      .then((r) => setLigada(!!r.ligada)).catch(() => setLigada(false));
  }, [aberta, ligada]);
  /* As palavras aprovadas, toda vez que o painel abre: a coordenação pode ter aprovado uma agora. */
  useEffect(() => {
    if (!aberta) return;
    api<{ aprovadas: { diz: string; querDizer: string }[] }>('/assistente/palavras')
      .then((r) => setEnsinadas(palavrasEnsinadas(r.aprovadas ?? []))).catch(() => undefined);
  }, [aberta]);

  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }); }, [linhas, lendo]);

  const acrescentar = (l: Omit<Linha, 'id'>) => setLinhas((xs) => [...xs, { ...l, id: ++seq.current }]);
  const mudarProposta = (id: number, estado: NonNullable<Linha['proposta']>['estado'], detalhe?: string) =>
    setLinhas((xs) => xs.map((l) => (l.id === id && l.proposta ? { ...l, proposta: { ...l.proposta, estado, detalhe } } : l)));

  function novaConversa() {
    relatoPedido.current = false;
    historico.current = []; anexos.current = [];
    licenca.current = 'perguntar'; respostaDaLicenca.current?.(false); respostaDaLicenca.current = null;
    setPelaCamera(false); setAnexando(false);
    setLinhas([]); setTexto(''); setAnexosDaPergunta([]); setLendo(''); setRecolhida(false);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  function dizer(t: string) {
    const h = humanizar(t);
    acrescentar({ quem: 'acolhe', texto: h });
    setFaixa(h.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').split('\n')[0].slice(0, 160));
    /* Com as mãos ocupadas, lê sempre: a escolha acabou de mudar e este trecho ainda veria o valor de antes. */
    if (maosRef.current) falar(h);
  }

  /** A licença para mexer na tela: uma vez por conversa, e a resposta fica na auditoria. */
  function pedirLicenca(): Promise<boolean> {
    if (licenca.current === 'sim') return Promise.resolve(true);
    if (licenca.current === 'nao') return Promise.resolve(false);
    setRecolhida(false);
    setEsperaLicenca(true);
    acrescentar({ quem: 'acolhe', texto: '', licenca: 'aberta' });
    return new Promise((resolver) => { respostaDaLicenca.current = resolver; });
  }
  function responderLicenca(id: number, sim: boolean) {
    setEsperaLicenca(false);
    licenca.current = sim ? 'sim' : 'nao';
    setLinhas((xs) => xs.map((l) => (l.id === id ? { ...l, licenca: sim ? 'sim' : 'nao' } : l)));
    if (sim) {
      void api('/assistente/licenca', { method: 'POST', body: JSON.stringify({ tela: telaAtual, casaId: casa?.id }) })
        .catch(() => undefined);
    }
    respostaDaLicenca.current?.(sim);
    respostaDaLicenca.current = null;
  }

  // ---------- As ferramentas, executadas aqui, com a sessão de quem conversa ----------

  async function executar(nome: string, entrada: Record<string, unknown>): Promise<{ conteudo: string; erro?: boolean }> {
    if (nome === 'consultar_sistema') {
      const rota = String(entrada.rota ?? '');
      if (!rotaDeLeituraPermitida(rota)) return { conteudo: 'Esta rota não está no catálogo de leitura.', erro: true };
      setLendo(typeof entrada.motivo === 'string' ? entrada.motivo : 'lendo o sistema');
      try {
        const r = await api<unknown>(rota);
        /* O motivo de quem não pode entrar na casa não vai ao modelo (fase 356). */
        const s = JSON.stringify(r, (k, v) => (k === 'naoPodeEntrar' && v && typeof v === 'object'
          ? { ...v, motivo: v.motivo ? 'reservado à equipe técnica e à coordenação' : null } : v));
        return { conteudo: s.length > LIMITE_RESULTADO ? `${s.slice(0, LIMITE_RESULTADO)} …(cortado)` : s };
      } catch (e) {
        const status = (e as { status?: number })?.status ?? 0;
        return { conteudo: `A tela recebeu ${status || 'falha de conexão'}: ${(e as Error).message}`, erro: true };
      }
    }
    if (nome === 'abrir_tela') {
      const tela = String(entrada.tela ?? '');
      if (typeof entrada.pessoaId === 'string' && entrada.pessoaId) {
        abrirCrianca(entrada.pessoaId);
        return { conteudo: 'O perfil da criança foi aberto.' };
      }
      if (!telas.some((t) => t.chave === tela)) return { conteudo: 'Esta tela não está no alcance da pessoa.', erro: true };
      navegar(tela);
      return { conteudo: `A tela ${tela} foi aberta.` };
    }
    if (nome === 'ver_tela') {
      await new Promise((r) => setTimeout(r, 200));
      return { conteudo: JSON.stringify({ tela: telaAtual, campos: camposDaTela(), botoes: botoesDaTela(), texto: textoDaTela() }) };
    }
    if (MEXEM_NA_TELA.includes(nome)) {
      if (parar.current) return { conteudo: 'A pessoa pediu para parar. Não mexa mais na tela nesta resposta.', erro: true };
      if (!(await pedirLicenca())) {
        return { conteudo: 'A pessoa não deixou mexer na tela. Explique o passo a passo para ela fazer.', erro: true };
      }
      setRecolhida(true);
      if (nome === 'preencher_campo') {
        setFaixa(`Escrevendo em ${String(entrada.campo ?? '')}…`);
        const r = await preencherCampo(String(entrada.campo ?? ''), String(entrada.valor ?? ''));
        if (r.ok && r.campo) preenchidos.current.push({ campo: r.campo, valor: String(entrada.valor ?? '') });
        return { conteudo: r.frase, erro: !r.ok };
      }
      if (nome === 'apertar_botao') {
        setFaixa(`Abrindo ${String(entrada.botao ?? '')}…`);
        const r = await apertarBotao(String(entrada.botao ?? ''));
        return { conteudo: r.frase, erro: !r.ok };
      }
      return { conteudo: `A ferramenta ${nome} não mexe na tela por aqui.`, erro: true };
    }
    if (nome === 'mostrar_rascunho') {
      const texto = humanizar(String(entrada.texto ?? '')).slice(0, 8000);
      if (texto.length < 3) return { conteudo: 'O rascunho veio vazio.', erro: true };
      const tela = typeof entrada.tela === 'string' && telas.some((x) => x.chave === entrada.tela) ? entrada.tela : undefined;
      acrescentar({ quem: 'acolhe', texto: '', rascunho: {
        titulo: humanizar(String(entrada.titulo ?? 'Rascunho')).slice(0, 120), texto, tela, fotos: [], estado: 'aberto' } });
      return { conteudo: 'O rascunho foi mostrado. Espere a pessoa aprovar, editar, acrescentar ou anexar foto; não preencha a tela antes.' };
    }
    if (nome === 'calcular') {
      const conta = String(entrada.conta ?? '');
      const rotulo = String(entrada.rotulo ?? 'Conta');
      const r = calcular(conta);
      if (!r.ok) return { conteudo: `A conta não fechou: ${r.erro}`, erro: true };
      acrescentar({ quem: 'nota', texto: '', conta: { rotulo, conta, resultado: numeroEmPortugues(r.valor) } });
      return { conteudo: `${rotulo}: ${conta} = ${r.valor}` };
    }
    if (nome === 'montar_tabela') {
      const colunas = Array.isArray(entrada.colunas) ? entrada.colunas.map((c) => String(c).slice(0, 60)) : [];
      const brutas = Array.isArray(entrada.linhas) ? entrada.linhas : [];
      if (!colunas.length || colunas.length > 12) return { conteudo: 'A tabela precisa de 1 a 12 colunas.', erro: true };
      if (brutas.length > 500) return { conteudo: 'A tabela passou de 500 linhas: resuma ou divida.', erro: true };
      const linhas = brutas.map((l) => (Array.isArray(l) ? l : []).slice(0, colunas.length)
        .map((v) => (typeof v === 'number' || v === null ? v : String(v).slice(0, 300))));
      if (linhas.some((l) => l.length !== colunas.length)) return { conteudo: 'Cada linha precisa de um valor por coluna.', erro: true };
      acrescentar({ quem: 'acolhe', texto: '', tabela: {
        titulo: humanizar(String(entrada.titulo ?? 'Tabela')).slice(0, 120), colunas, linhas,
        fonte: humanizar(String(entrada.fonte ?? '')).slice(0, 300) } });
      return { conteudo: 'A tabela foi mostrada à pessoa, com o botão de baixar como planilha.' };
    }
    if (nome.startsWith('propor_')) {
      const p = { ...entrada, tipo: nome } as unknown as Proposta;
      if (p.tipo === 'propor_anexo_no_dossie' && !anexos.current[(p.anexo ?? 0) - 1]) {
        return { conteudo: 'Não há anexo com esse número nesta conversa.', erro: true };
      }
      acrescentar({ quem: 'acolhe', texto: DESCRICAO[p.tipo], proposta: { ...p, estado: 'aberta' } });
      return { conteudo: 'A proposta foi mostrada à pessoa, que decide se confirma. Não diga que foi gravado.' };
    }
    return { conteudo: 'Ferramenta desconhecida.', erro: true };
  }

  async function confirmar(l: Linha) {
    const p = l.proposta!;
    try {
      let entidadeId: string | undefined;
      if (p.tipo === 'propor_linha_na_ata') {
        const r = await api<{ id?: string }>(`/shifts/ata/${p.ataId}/notes`, {
          method: 'POST', body: JSON.stringify({ texto: p.texto, restrita: p.restrita === true }) });
        entidadeId = r?.id;
      } else if (p.tipo === 'propor_anexo_no_dossie') {
        const arq = anexos.current[p.anexo - 1];
        const cat = await api<{ itens: { chave: string; categoria: string }[] }>('/people/dossie/catalogo');
        const item = cat.itens.find((i) => i.chave === p.chave);
        if (!item) throw new Error('Esse tipo de documento não está no catálogo do dossiê.');
        const r = await api<{ id?: string }>(`/people/${p.pessoaId}/documents`, {
          method: 'POST', body: JSON.stringify({ chave: item.chave, categoria: item.categoria, titulo: p.titulo,
            conteudo: arq.dataUrl, nomeArquivo: arq.nome, validoAte: p.validoAte || undefined }) });
        entidadeId = r?.id;
      } else {
        const r = await api<{ id?: string }>('/assistente/sugestoes', {
          method: 'POST', body: JSON.stringify({ texto: p.texto, tela: p.tela ?? telaAtual, casaId: casa?.id }) });
        entidadeId = r?.id;
      }
      await api('/assistente/preparado', { method: 'POST',
        body: JSON.stringify({ acao: p.tipo, entidadeId, casaId: casa?.id }) }).catch(() => undefined);
      mudarProposta(l.id, 'feita', 'Feito, em seu nome.');
      pendenteParaOModelo.current.push(`[A pessoa confirmou e foi gravado: ${DESCRICAO[p.tipo].toLowerCase()}.]`);
    } catch (e) {
      mudarProposta(l.id, 'erro', e instanceof Error ? e.message : 'Não foi possível gravar.');
    }
  }
  function recusar(l: Linha) {
    mudarProposta(l.id, 'recusada', 'Não foi feito.');
    pendenteParaOModelo.current.push(`[A pessoa recusou: ${DESCRICAO[l.proposta!.tipo].toLowerCase()}.]`);
  }

  // ---------- A conversa ----------

  /** A lista que a busca do topo já lê: só a casa aberta, só para quem vê os acolhidos. */
  async function criancasDaCasa(): Promise<CriancaDaCasa[]> {
    if (!casa || !telas.some((x) => x.chave === 'acolhidos')) return [];
    if (criancas.current?.casa === casa.id) return criancas.current.lista;
    const lista = await api<CriancaDaCasa[]>(`/people?houseId=${casa.id}`).catch(() => []);
    criancas.current = { casa: casa.id, lista: Array.isArray(lista) ? lista : [] };
    return criancas.current.lista;
  }

  async function pelosGuias(t: string, comAnexo = false) {
    if (comAnexo) {
      const dossie = telas.find((x) => x.chave === 'acolhidos');
      dizer(`Documento se guarda no dossiê da criança: abra o perfil dela e o dossiê${dossie ? ': [Abrir os Acolhidos](tela:acolhidos)' : '.'}`);
      return;
    }
    /* A resposta anterior pediu o relato (fase 311): o que vier agora é o relato. */
    const r = responderPeloGuia(t, telas, linhas.filter((l) => l.quem === 'acolhe').length === 0, ensinadas, relatoPedido.current);
    relatoPedido.current = !!r.pedeORelato;
    /* AS RESPOSTAS QUE LEEM (fase 333): "tem dose atrasada?", "quem está de plantão?",
       "a Alice tem alergia?". Sem modelo, ela lê pelas rotas que a tela usa, com a sessão
       de quem pergunta, e diz o que o registro diz. */
    /* POR QUE NÃO CONSIGO (fase 334): quem abre a tela, pela regra do alcance. */
    /* Vem antes do rascunho: "por que não consigo abrir o cofre?" é pergunta, não relato. Só o
       cuidado vem antes. */
    if (!r.cuidado) {
      const porque = porQueNaoConsigo(t, papel, telas.map((x) => x.chave));
      if (porque) { dizer(porque); return; }
    }
    /* O PASSO A PASSO (fase 337): "me mostra como registrar uma visita". Ela leva à tela e
       acende cada botão do caminho; quem toca é a pessoa. Só o cuidado vem antes. */
    if (!r.cuidado && pedeOPassoAPasso(t) && (await mostrarOCaminho(t))) return;
    if (!r.rascunho && !r.sugestao && !r.conta && !r.cuidado && !r.pedeORelato) {
      const pq = perguntaQueLe(t);
      if (pq && (await responderLendo(pq, t))) return;
    }
    /* A criança nomeada (fase 196): o perfil é o lugar dela. O rascunho, a
       sugestão e a conta continuam vindo antes: "relatório: a Alice voltou da
       escola" é texto para conferir, e não ida ao perfil. */
    let daCrianca: CriancaDaCasa | undefined;
    if (!r.rascunho && !r.sugestao && !r.conta && !r.cuidado && !r.pedeORelato) {
      const achadas = criancasNoPedido(t, await criancasDaCasa());
      if (achadas.length > 1) {
        dizer(`Há ${achadas.length} crianças com esse nome nesta casa: ${achadas.map((c) => `[${c.nome}](crianca:${c.id})`).join('  ')}. Qual delas?`);
        return;
      }
      if (achadas.length === 1 && (await peloPerfil(t, achadas[0], r.ir))) return;
      daCrianca = achadas[0];
    }
    /* Pedido sem nome de tela ("quero registrar um complemento", com o plantão
       aberto): vale para a tela em que a pessoa está, se ela tem esse formulário. */
    /* O relatório que ela faz no chat (`pedeORelato`) não procura botão na tela: com a folha da
       noite no Dia (fase 357), "faz um relatório completo da Alice" pedia licença para mexer nela. */
    if (!r.ir && !r.rascunho && !r.sugestao && !r.conta && !r.cuidado && !r.pedeORelato && !daCrianca && pedeAcao(t)) {
      /* `telaAtual` é o título; a chave sai da lista (achado na fase 337: comparava o título
         com a chave, e a procura nos registros da tela navegava para um título). */
      const aqui = telas.find((x) => x.titulo === telaAtual);
      if (await abrirOFormulario(t, true, { tela: aqui?.titulo, chave: aqui?.chave })) {
        dizer('Abri o formulário aqui nesta tela. Preencha e salve quando estiver certo.');
        return;
      }
    }
    dizer(r.texto);
    /* O QUE ELA NÃO ENTENDEU CHEGA À EQUIPE (fase 334): só se a pessoa confirmar, e sem o nome
       das crianças. É assim que o piloto ensina a Acolhe+AI a falar como a casa. */
    if (r.naoEntendi && t.trim().length >= 6) {
      /* `telaAtual` já é o título da tela aberta. */
      const titulo = telaAtual || undefined;
      dizer('Se quiser, mando este pedido para quem cuida do sistema, para eu aprender a entender. Tirei os nomes das crianças; confira antes.');
      acrescentar({ quem: 'acolhe', texto: DESCRICAO.propor_sugestao,
        proposta: { tipo: 'propor_sugestao', texto: sugestaoDoNaoEntendido(t, await criancasDaCasa(), titulo), tela: telaAtual, estado: 'aberta' } });
    }
    if (r.conta) void executar('calcular', { conta: r.conta, rotulo: 'A conta' }).then((x) => { if (x.erro) dizer(x.conteudo); });
    if (r.ir) navegar(r.ir);
    /* "O diário da internação da Alice": na tela de destino, entra primeiro no
       registro dela (o cartão com o nome) e abre o formulário de dentro. */
    const titulo = telas.find((x) => x.chave === r.ir)?.titulo;
    const daCriancaNaTela = daCrianca
      ? { ignorar: sem(daCrianca.nome).split(/[^a-z0-9]+/), entrar: true, nomeDaCrianca: daCrianca.nome, tela: titulo }
      : { tela: titulo, chave: r.ir };
    if (r.ir && r.abrirFormulario) {
      if (await abrirOFormulario(t, false, daCriancaNaTela)) dizer('Abri o formulário. Preencha e salve quando estiver certo.');
    }
    else if (r.ir) await abrirOFormulario(t, true, daCriancaNaTela);
    if (r.rascunho) {
      const tela = r.rascunho.tela && telas.some((x) => x.chave === r.rascunho!.tela) ? r.rascunho.tela : undefined;
      acrescentar({ quem: 'acolhe', texto: '', rascunho: { ...r.rascunho, tela, fotos: [], estado: 'aberto' } });
    }
    if (r.sugestao) acrescentar({ quem: 'acolhe', texto: DESCRICAO.propor_sugestao,
      proposta: { tipo: 'propor_sugestao', texto: r.sugestao, tela: telaAtual, estado: 'aberta' } });
  }

  /**
   * Responde lendo o sistema (fase 333). Devolve falso quando não cabe aqui (o cargo não
   * abre a tela, ou a pergunta é de uma criança que não está nesta casa): o caminho de
   * sempre segue.
   */
  async function responderLendo(pq: PerguntaQueLe, t: string): Promise<boolean> {
    const tela = TELAS_DA_PERGUNTA[pq].find((x) => telas.some((y) => y.chave === x.chave));
    if (!casa || !tela) return false;
    const agora = new Date();
    const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
    const ontem = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })
      .format(new Date(agora.getTime() - 24 * 60 * 60 * 1000));
    const daCasa = await turnoDaCasa(casa.id);
    const ctx: ContextoQueLe = { casaId: casa.id, hoje, agora: agora.getTime(),
      turnoDeAgora: daCasa?.turno ?? turnoAgora(),
      diaDoPlantao: daCasa?.dia ?? (horaNaInstituicao(agora) < INICIO_DO_DIURNO ? ontem : hoje) };
    if (PRECISA_DA_CRIANCA.has(pq)) {
      const achadas = criancaDaPergunta(t, await criancasDaCasa());
      if (!achadas.length) return false;
      if (achadas.length > 1) {
        dizer(`Há ${achadas.length} crianças com esse nome nesta casa: ${achadas.map((c) => `[${c.nome}](crianca:${c.id})`).join('  ')}. Qual delas?`);
        return true;
      }
      ctx.crianca = achadas[0];
    }
    const rotas = rotasDaPergunta(pq, ctx).filter(rotaDeLeituraPermitida);
    if (!rotas.length) return false;
    const lidos: Lido[] = await Promise.all(rotas.map((rota) => api<unknown>(rota)
      .then((corpo): Lido => ({ ok: true, corpo }))
      .catch((e): Lido => ({ ok: false, status: e instanceof ErroApi ? e.status : e instanceof SemConexao ? 0 : 500 }))));
    dizer(`${respostaQueLe(pq, lidos, ctx)} [${tela.titulo}](tela:${tela.chave})`);
    return true;
  }

  /**
   * O passo a passo (fase 337). Devolve falso quando o pedido não cabe aqui (o cuidado, o
   * rascunho, duas crianças com o mesmo nome): o caminho de sempre segue.
   */
  async function mostrarOCaminho(t: string): Promise<boolean> {
    const quer = oQueSeQuerFazer(t);
    const r = responderPeloGuia(quer, telas, false, ensinadas, false);
    if (r.cuidado || r.rascunho || r.sugestao || r.conta) return false;
    /* "como registro uma visita da Alice": o pedido já disse que quer, e o nome basta. */
    const achadas = criancasNoPedido(`ver ${quer}`, await criancasDaCasa());
    if (achadas.length > 1) return false;
    const c = achadas[0];
    /* `telaAtual` é o título da tela aberta; a chave sai da lista. */
    const destino = c ? 'acolhidos' : r.ir ?? telas.find((x) => x.titulo === telaAtual)?.chave;
    const tela = telas.find((x) => x.chave === destino);
    if (!tela) return false;
    if (c) {
      dizer(`Vou mostrar o caminho no perfil de ${c.nome}. Eu acendo cada botão e você toca; eu não aperto nada.`);
      abrirCrianca(c.id);
      const primeiro = sem(c.nome).split(/[^a-z0-9]+/)[0];
      for (let i = 0; i < 30; i++) {
        const h = document.querySelector<HTMLElement>('main.conteudo h2');
        if (h && sem(h.innerText).includes(primeiro)) break;
        await new Promise((ok) => setTimeout(ok, 150));
      }
    } else {
      dizer(`Vou mostrar o caminho em ${tela.titulo}. Eu acendo cada botão e você toca; eu não aperto nada.`);
      if (tela.titulo !== telaAtual) navegar(tela.chave);
    }
    /* No perfil, a aba do assunto vem primeiro, pela mesma lista que a Acolhe+AI usa para
       abrir ("alergia" é da aba Saúde, que não tem a palavra no nome). */
    let passoInicial = 0;
    /* Os papéis da criança (a receita, a vacina, o laudo) moram no dossiê, na aba Documentos,
       como no pedido de abrir (fase 205). */
    const doDossie = !!c && DO_DOSSIE.test(sem(quer));
    const daAba = c ? (doDossie ? 'Documentos' : ABA_DO_ASSUNTO.find(([re]) => re.test(sem(quer)))?.[1]) : undefined;
    const aba = daAba ? Array.from(document.querySelectorAll<HTMLElement>('main.conteudo nav.abas-perfil [role=tab]'))
      .find((el) => el.innerText.trim() === daAba) : undefined;
    if (aba && aba.getAttribute('aria-selected') !== 'true') {
      const r1 = await mostrarEEsperar(aba, { nome: daAba!, numero: 1, ehOFim: false, ehAba: true });
      if (r1 !== 'tocou') { setFaixa(FIM_DO_PASSO[r1]); dizer(FIM_DO_PASSO[r1]); return true; }
      passoInicial = 1;
      await new Promise((ok) => setTimeout(ok, 450));
    }
    const opcoes = c
      ? { ignorar: sem(c.nome).split(/[^a-z0-9]+/), entrar: true, nomeDaCrianca: c.nome, mostrar: true, passoInicial }
      : { tela: tela.titulo, chave: destino, mostrar: true };
    if (!(await abrirOFormulario(doDossie ? `${quer} dossie` : quer, false, opcoes))) dizer(FIM_DO_PASSO.semCaminho);
    return true;
  }

  /**
   * Acende o botão e espera a pessoa tocar (fase 337). Não aperta: só observa o toque. Termina
   * no toque, quando o botão sai da tela, quando a pessoa pede para parar, ou em dois minutos.
   */
  function mostrarEEsperar(el: HTMLElement, passo: Passo): Promise<'tocou' | 'esperou' | 'saiu' | 'parou'> {
    setRecolhida(true);
    setFaixa(fraseDoPasso(passo));
    el.classList.add('acolhe-mostra');
    const calmo = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'center', behavior: calmo ? 'auto' : 'smooth' });
    const inicio = Date.now();
    return new Promise((ok) => {
      let fim = false;
      const terminar = (x: 'tocou' | 'esperou' | 'saiu' | 'parou') => {
        if (fim) return;
        fim = true;
        el.removeEventListener('click', tocou, true);
        el.removeEventListener('focus', tocou, true);
        clearInterval(relogio);
        el.classList.remove('acolhe-mostra');
        ok(x);
      };
      const tocou = () => terminar('tocou');
      el.addEventListener('click', tocou, true);
      el.addEventListener('focus', tocou, true);
      const relogio = setInterval(() => {
        if (parar.current) terminar('parou');
        else if (!el.isConnected || !el.getClientRects().length) terminar('saiu');
        else if (Date.now() - inicio > 120_000) terminar('esperou');
      }, 200);
    });
  }

  /**
   * Abre o perfil da criança e, se o pedido nomeia um formulário dele, abre o
   * formulário (ou entra no dossiê e abre o de lá). Devolve falso quando o pedido
   * era de outra tela ("a ocorrência da Alice"): aí o caminho de sempre segue.
   */
  async function peloPerfil(t: string, c: CriancaDaCasa, outraTela?: string): Promise<boolean> {
    abrirCrianca(c.id);
    const primeiro = sem(c.nome).split(/[^a-z0-9]+/)[0];
    for (let i = 0; i < 30; i++) {
      const h = document.querySelector<HTMLElement>('main.conteudo h2');
      if (h && sem(h.innerText).includes(primeiro)) break;
      await new Promise((ok) => setTimeout(ok, 150));
    }
    const ignorar = sem(c.nome).split(/[^a-z0-9]+/);
    /* O assunto escolhe a aba (ABA_DO_ASSUNTO, no alto). Atendimento é o da equipe técnica;
       o que a casa registrou no dia é o Dia a dia. */
    const daAba = ABA_DO_ASSUNTO.find(([re]) => re.test(sem(t)))?.[1];
    if (daAba) {
      const aba = Array.from(document.querySelectorAll<HTMLElement>('main.conteudo nav.abas-perfil [role=tab]'))
        .find((el) => el.innerText.trim() === daAba);
      if (aba && aba.getAttribute('aria-selected') !== 'true') {
        aba.click();
        await new Promise((ok) => setTimeout(ok, 400));
      }
    }
    /* A vacina, a receita e os papéis da criança moram no dossiê dela, cada um no seu
       item (fase 205). Ela entra no dossiê e diz onde; anexar é da pessoa. */
    if (DO_DOSSIE.test(sem(t))) {
      const dossie = Array.from(document.querySelectorAll<HTMLElement>('main.conteudo [data-acolhe-entra]'))
        .find((el) => el.getClientRects().length > 0 && sem(el.innerText).includes('dossie'));
      if (dossie) {
        const r = await apertarAqui(dossie);
        if (r.erro) { dizer(r.conteudo); return true; }
        dizer(`Abri o dossiê de ${c.nome}. A carteira de vacinação, a receita e os outros papéis ficam aqui, cada um no seu item, com a validade quando houver: aperte Anexar no item certo.`);
        return true;
      }
    }
    /* O fato contado, sem pedido ("a escola ligou dizendo que o Kauã não foi"): abre o
       perfil e nada mais. Abria o Atualizar dados do perfil por causa da palavra escola (fase 205). */
    if (!pedeAcao(t) && !ehPergunta(t) && !/\b(perfil|ficha)\b/.test(sem(t))) {
      dizer(`Abrindo o perfil de ${c.nome}. Se for para registrar o que aconteceu, a ATA do turno é o lugar; diga "registrar que..." e eu monto o rascunho.`);
      return true;
    }
    /* Pergunta não abre formulário: "a Lara é alérgica a quê" abria o de cadastrar
       alergia (achado fazendo o papel da Enfermagem, fase 200). */
    if (ehPergunta(t) && !pedeFormulario(t)) {
      dizer(`Abrindo o perfil de ${c.nome}. O que está registrado aparece no perfil, cada coisa na sua aba.`);
      return true;
    }
    const abriu = await abrirOFormulario(t, true, { ignorar, entrar: true });
    if (abriu) { dizer(`Abri o perfil de ${c.nome} e o que você pediu. Se for um formulário, preencha e salve quando estiver certo.`); return true; }
    /* "Ver a internação da Alice": o pedido nomeou outra tela e não o perfil. */
    if (outraTela && outraTela !== 'acolhidos' && !/\b(perfil|ficha)\b/.test(sem(t))) return false;
    dizer(pedeFormulario(t)
      ? `Abri o perfil de ${c.nome}. Não achei nele um formulário com esse nome: os botões de registrar ficam em cada parte do perfil.`
      : `Abrindo o perfil de ${c.nome}.`);
    return true;
  }

  /**
   * No modo guia: com a licença, aperta o botão que abre o formulário da tela.
   * Com `ignorar` (o nome da criança) e `entrar` (fase 196), conta só as palavras
   * do que se quer, aceita uma em comum, e passa por um botão de entrar (o
   * dossiê) antes do formulário de dentro dele.
   */
  async function abrirOFormulario(pedido: string, soSeCombinar = false,
    { ignorar = [], entrar = false, nomeDaCrianca, tela, chave, mostrar = false, passoInicial = 0 }: { ignorar?: string[]; entrar?: boolean; nomeDaCrianca?: string; tela?: string; chave?: string; mostrar?: boolean; passoInicial?: number } = {}): Promise<boolean> {
    await new Promise((r) => setTimeout(r, 350));
    /* O nome da tela de destino já levou à tela: não escolhe aba nem cartão
       ("me leva para Internação hospitalar" não entra no Hospital Fictício). */
    const daTela = tela ? sem(tela).split(/[^a-z]+/) : [];
    /* Com a criança nomeada, o nome da tela já escolheu a tela e o cartão dela: não
       escolhe também o botão de dentro. "Ver a internação da Caio" abria o Relatório
       completo da internação, porque o botão tem a palavra (achado do ensaio:acolhe). */
    const doNomeDaTela = (w: string) => daTela.some((d) => d.length > 3 && d.slice(0, 5) === w.slice(0, 5));
    const palavras = sem(pedido).split(/[^a-z]+/)
      /* O "não" fica: no nome do botão ele diz o que o botão faz ("Não liberar", fase 355). */
      .filter((w) => (w.length > 3 || w === 'nao') && !ignorar.includes(w) && !(entrar && GENERICAS.test(w))
        && !(entrar && nomeDaCrianca && doNomeDaTela(w)));
    const tem = (texto: string) => palavras.filter((w) => sem(texto).includes(w.slice(0, 5))).length;
    /* O que o pedido diz além do nome da tela e dos verbos: "me leva para a Cozinha" não diz nada. */
    const assunto = palavras.filter((w) => !daTela.includes(w) && !GENERICAS.test(w));
    const temNoCaminho = (texto: string) => palavras.filter((w) => !daTela.includes(w) && sem(texto).includes(w.slice(0, 5))).length;
    /* Formulário pedido sem a criança precisa de duas palavras em comum ("quero
       abrir uma chamada"); com ela, ou no perfil, uma basta. */
    const minimo = entrar ? 1 : 2;
    const jaApertados: HTMLElement[] = [];
    let esperas = 0;
    const abasOlhadas: string[] = [];
    /* O caminho pode passar por uma entrada (o dossiê, o acervo, o plantão) e por
       uma aba (Vivências, Compras) antes do formulário: até três passos, mais as
       abas que ela olha uma a uma quando nenhuma casa com o pedido. */
    for (let nivel = 0, passos = 0; nivel < 3 && passos < 10; passos++) {
      const visivel = (el: HTMLElement) => el.getClientRects().length > 0 && !jaApertados.includes(el);
      const formularios = Array.from(document.querySelectorAll<HTMLElement>('main.conteudo [data-acolhe-abre]')).filter(visivel);
      const caminhos = Array.from(document.querySelectorAll<HTMLElement>(
        'main.conteudo [data-acolhe-entra], main.conteudo [role="tab"]:not([aria-selected="true"])')).filter(visivel);
      /* O botão repetido em cada linha (o "Registrar retorno" de cada criança)
         desempata pela linha: a palavra do pedido escrita ao lado dele. */
      const pontos = (el: HTMLElement) => {
        const linha = el.closest('li, .card, .row');
        return tem(el.innerText) * 2 + (linha && linha !== el ? Math.min(1, tem((linha as HTMLElement).innerText) - tem(el.innerText)) : 0);
      };
      const melhor = (xs: HTMLElement[]) => xs.reduce<HTMLElement | undefined>((m, el) => (!m || pontos(el) > pontos(m) ? el : m), undefined);
      /* O registro com o nome da criança vem antes de tudo. */
      const doNome = nomeDaCrianca && nivel === 0
        ? caminhos.find((el) => el.hasAttribute('data-acolhe-entra') && sem(el.innerText).includes(sem(nomeDaCrianca).split(/[^a-z0-9]+/)[0]))
        : undefined;
      /* O pedido que diz o botão inteiro ("quero não liberar"): a palavra curta ("não") saía da
         conta das palavras, e o botão de duas palavras nunca chegava às duas em comum (achado do
         ensaio:acolhe na fase 355). Só para botão de duas palavras ou mais. */
      const pedidoSem = ` ${sem(pedido).replace(/[^a-z0-9]+/g, ' ').trim()} `;
      const peloNome = formularios.find((el) => {
        const nome = sem(el.innerText).replace(/[^a-z0-9]+/g, ' ').trim();
        return nome.includes(' ') && pedidoSem.includes(` ${nome} `);
      });
      const form = peloNome ?? melhor(formularios);
      const caminho = caminhos.reduce<HTMLElement | undefined>((m, el) => (!m || temNoCaminho(el.innerText) > temNoCaminho(m.innerText) ? el : m), undefined);
      const pf = form ? tem(form.innerText) : 0;
      /* O que o botão casa além do nome da tela: "Registrar saúde de uma criança" casava com
         "saúde" em todo pedido feito na Saúde, e ela deixava de olhar as abas onde moram o
         Completar ou corrigir e o Juntar papel da nota (achado do ensaio:acolhe na fase 376). */
      const pfAssunto = form ? assunto.filter((w) => sem(form.innerText).includes(w.slice(0, 5))).length : 0;
      const pc = caminho ? temNoCaminho(caminho.innerText) : 0;
      let alvo: HTMLElement | undefined;
      if (doNome) alvo = doNome;
      else if (peloNome) alvo = peloNome;
      else if (form && pf >= minimo && pf >= pc) alvo = form;
      else if (caminho && pc >= 1) alvo = caminho;
      /* Pediu para criar sem dizer o quê ("quero registrar na Cozinha"): o primeiro
         formulário da tela. Com assunto que não casa com nenhum botão, nenhum: "preciso
         cadastrar a vacina do Bruno" abria o Registrar compra da Saúde (fase 205). */
      else if (form && !soSeCombinar && nivel === 0 && (assunto.length === 0 || pfAssunto >= 1) && (!mostrar || pf >= 1)) alvo = form;
      /* Nada casa, mas a tela tem abas que ela ainda não olhou: olha a próxima
         (aba só mostra; o formulário pedido pode estar atrás dela). */
      /* No passo a passo (fase 337) ela não olha aba por aba nem entra nos registros para
         procurar: isso seria apertar. Acende só o que casa com o pedido. */
      if (!mostrar && !alvo && !(form && pfAssunto >= 1) && assunto.length >= (soSeCombinar ? 2 : 1)) {
        const aba = Array.from(document.querySelectorAll<HTMLElement>('main.conteudo [role="tab"]'))
          .find((el) => el.getClientRects().length > 0 && !abasOlhadas.includes(el.innerText.trim()) && el.getAttribute('aria-selected') !== 'true');
        if (aba) {
          document.querySelectorAll<HTMLElement>('main.conteudo [role="tab"][aria-selected="true"]').forEach((el) => abasOlhadas.push(el.innerText.trim()));
          abasOlhadas.push(aba.innerText.trim());
          const r = await apertarAqui(aba);
          if (r.erro) { dizer(r.conteudo); return false; }
          await new Promise((ok) => setTimeout(ok, 350));
          continue;
        }
      }
      /* Nada casa e não há aba: o formulário pode morar dentro de um dos
         registros da tela (o complemento, no plantão em que a pessoa assinou).
         Ela entra em cada um, até quatro, e procura. */
      if (!mostrar && !alvo && nivel === 0 && chave && !nomeDaCrianca && assunto.length >= (soSeCombinar ? 2 : 1)) {
        if (await procurarNasEntradas(chave, (t) => assunto.filter((w) => sem(t).includes(w.slice(0, 5))).length)) return true;
      }
      /* Escrever é num campo, e não num botão ("como escrevo na ATA?"): ela acende o campo. */
      if (!alvo && mostrar && /\b(escrev|anot)\w*/.test(sem(pedido))) {
        const campo = Array.from(document.querySelectorAll<HTMLElement>('main.conteudo textarea:not([disabled])')).find(visivel);
        if (campo) {
          const rotulo = nomeDoBotao(campo.getAttribute('aria-label')
            || (campo.id && document.querySelector<HTMLElement>(`label[for="${campo.id}"]`)?.innerText)
            || campo.closest('label')?.innerText || campo.getAttribute('placeholder') || 'o campo de texto');
          const r = await mostrarEEsperar(campo, { nome: rotulo, numero: passoInicial + nivel + 1, ehOFim: true, ehAba: false, ehCampo: true });
          const fim = r === 'tocou' ? FIM_DO_PASSO.noCampo : FIM_DO_PASSO[r];
          setFaixa(fim); dizer(fim);
          return true;
        }
      }
      /* No passo a passo, o botão sem marca também pode ser o fim do caminho: ela não aperta,
         só acende, e quem toca é a pessoa ("Registrar entrada", no cartão da Portaria). Como
         não se sabe se ele grava, a frase avisa. Conta só o que o pedido diz além do nome da tela. */
      let semMarca = false;
      /* O atalho que só leva a outro lugar da tela ("Escrever na ATA", fase 316) é um passo do
         caminho, e não o fim dele. */
      if (!alvo && mostrar) {
        alvo = Array.from(document.querySelectorAll<HTMLElement>('main.conteudo [data-acolhe-leva]'))
          .find((el) => visivel(el) && botaoServeAoPedido(pedido, el.innerText, tela ?? '', ignorar) > 0);
      }
      if (!alvo && mostrar) {
        const nota = (el: HTMLElement) => {
          const linha = el.closest('li, .card, .row');
          return botaoServeAoPedido(pedido, el.getAttribute('aria-label') || el.innerText, tela ?? '', ignorar,
            linha && linha !== el ? (linha as HTMLElement).innerText.slice(0, 200) : '');
        };
        const solto = Array.from(document.querySelectorAll<HTMLElement>('main.conteudo button:not([disabled]):not([role="tab"])'))
          .filter(visivel)
          .reduce<HTMLElement | undefined>((m, el) => (!m || nota(el) > nota(m) ? el : m), undefined);
        if (solto && nota(solto) >= 1) { alvo = solto; semMarca = true; }
        /* A lista recolhida ("Ver todos os autorizados", na Portaria sem visita combinada para
           agora): o botão do caminho pode estar dentro dela. Abrir a lista só mostra. */
        if (!alvo) {
          alvo = Array.from(document.querySelectorAll<HTMLElement>('main.conteudo button[aria-expanded="false"]'))
            .find((el) => visivel(el) && /^(ver|mostrar) tod/.test(sem(el.innerText.trim())));
        }
      }
      /* O que vem depois do toque pode estar chegando (a aba lê do servidor): espera um pouco. */
      if (!alvo && mostrar && esperas < 4) { esperas++; await new Promise((ok) => setTimeout(ok, 500)); continue; }
      if (!alvo && mostrar) {
        if (nivel + passoInicial > 0) dizer(FIM_DO_PASSO.semProximo);
        return nivel + passoInicial > 0;
      }
      if (mostrar && alvo) {
        const ehOFim = semMarca || alvo.hasAttribute('data-acolhe-abre');
        const nomeDele = nomeDoBotao(alvo.getAttribute('aria-label') || alvo.innerText);
        const iguais = semMarca ? Array.from(document.querySelectorAll<HTMLElement>('main.conteudo button'))
          .filter((el) => visivel(el) && nomeDoBotao(el.getAttribute('aria-label') || el.innerText) === nomeDele).length : 1;
        const r = await mostrarEEsperar(alvo, {
          nome: nomeDele, numero: passoInicial + nivel + 1, ehOFim, ehAba: alvo.getAttribute('role') === 'tab', semMarca, repetido: iguais > 1,
        });
        if (r !== 'tocou') { setFaixa(FIM_DO_PASSO[r]); dizer(FIM_DO_PASSO[r]); return true; }
        if (ehOFim) {
          const fim = semMarca ? FIM_DO_PASSO.tocouSemMarca : FIM_DO_PASSO.abriu;
          setFaixa(fim); dizer(fim); return true;
        }
        jaApertados.push(alvo);
        nivel++;
        esperas = 0;
        await new Promise((ok) => setTimeout(ok, 450));
        continue;
      }
      if (!alvo) {
        if (nivel > 0) return true;
        if (!soSeCombinar) dizer('Não achei aqui um botão que só abra um formulário com esse nome. Quando a ação é num registro da lista, como a saída de uma visita, o botão fica no próprio cartão e grava na hora, por isso quem aperta é você.');
        return false;
      }
      const r = await apertarAqui(alvo);
      if (r.erro) { dizer(r.conteudo); return false; }
      if (alvo.hasAttribute('data-acolhe-abre')) {
        setFaixa('Abri o formulário. Preencha e salve quando estiver certo.');
        return true;
      }
      jaApertados.push(alvo);
      abasOlhadas.length = 0;
      nivel++;
      await new Promise((ok) => setTimeout(ok, 450));
    }
    return true;
  }

  async function procurarNasEntradas(chave: string, tem: (t: string) => number): Promise<boolean> {
    const entradas = () => Array.from(document.querySelectorAll<HTMLElement>('main.conteudo [data-acolhe-entra]'))
      .filter((el) => el.getClientRects().length > 0);
    const total = Math.min(4, entradas().length);
    const outra = telas.find((x) => x.chave !== chave)?.chave;
    for (let k = 0; k < total; k++) {
      if (k > 0) {
        if (!outra) return false;
        navegar(outra); await new Promise((ok) => setTimeout(ok, 250));
        navegar(chave); await new Promise((ok) => setTimeout(ok, 700));
      }
      const el = entradas()[k];
      if (!el) break;
      const r = await apertarAqui(el);
      if (r.erro) { dizer(r.conteudo); return false; }
      await new Promise((ok) => setTimeout(ok, 700));
      const form = Array.from(document.querySelectorAll<HTMLElement>('main.conteudo [data-acolhe-abre]'))
        .filter((x) => x.getClientRects().length > 0)
        .reduce<HTMLElement | undefined>((m, x) => (!m || tem(x.innerText) > tem(m.innerText) ? x : m), undefined);
      if (form && tem(form.innerText) >= 1) {
        const f = await apertarAqui(form);
        if (f.erro) { dizer(f.conteudo); return false; }
        setFaixa('Abri o formulário. Preencha e salve quando estiver certo.');
        return true;
      }
    }
    if (total && outra) { navegar(outra); await new Promise((ok) => setTimeout(ok, 250)); navegar(chave); }
    return false;
  }

  /** O guia aperta o elemento que escolheu, com as mesmas regras das ferramentas: parar, licença, faixa. */
  async function apertarAqui(el: HTMLElement): Promise<{ conteudo: string; erro?: boolean }> {
    if (parar.current) return { conteudo: 'Parei, como você pediu.', erro: true };
    if (!(await pedirLicenca())) return { conteudo: 'Tudo bem, não mexo na tela. O botão para começar está na própria tela.', erro: true };
    setRecolhida(true);
    const nome = (el.getAttribute('aria-label') || el.innerText || '').trim().split('\n')[0];
    setFaixa(`Abrindo ${nome}…`);
    const r = await apertarEste(el);
    return { conteudo: r.frase, erro: !r.ok };
  }

  // ---------- O rascunho (fase 195) ----------

  const mudarRascunho = (id: number, patch: Partial<Rascunho>) =>
    setLinhas((xs) => xs.map((l) => (l.id === id && l.rascunho ? { ...l, rascunho: { ...l.rascunho, ...patch } } : l)));

  /** O resumo do que foi escrito na tela, para a pessoa conferir antes de salvar. */
  function mostrarFeito() {
    const lista = preenchidos.current.splice(0);
    if (lista.length) acrescentar({ quem: 'nota', texto: '', feito: lista });
  }

  function acrescentarFalando(l: Linha) {
    if (ditadoDoRascunho.current) {
      const era = ditadoDoRascunho.current.id;
      ditadoDoRascunho.current.d.parar();
      if (era === l.id) return;
    }
    if (!reconhecimentoDeVoz()) { dizer('Este navegador não ouve pelo microfone. Escreva no rascunho, por favor.'); return; }
    if (!avisoDaVozAceito()) { setAvisoVoz(true); return; }
    const d = iniciarDitado({
      onCerto: (t) => setLinhas((xs) => xs.map((x) => (x.id === l.id && x.rascunho
        ? { ...x, rascunho: { ...x.rascunho, texto: juntarAoTexto(x.rascunho.texto, t) } } : x))),
      onProvisorio: setFalaProvisoria,
      onFim: () => { ditadoDoRascunho.current = null; setRascunhoOuvindo(null); setFalaProvisoria(''); },
      onErro: (f) => dizer(f),
    });
    if (d) { ditadoDoRascunho.current = { id: l.id, d }; setRascunhoOuvindo(l.id); }
  }

  function aprovar(l: Linha) {
    const r = l.rascunho!;
    ditadoDoRascunho.current?.d.parar();
    mudarRascunho(l.id, { estado: 'aprovado' });
    if (ligada) {
      r.fotos.forEach((f) => anexos.current.push(f));
      pendenteParaOModelo.current.push(`[A pessoa aprovou o rascunho "${r.titulo}"${r.fotos.length ? `, com ${r.fotos.length === 1 ? '1 foto anexada' : `${r.fotos.length} fotos anexadas`} à conversa` : ''}. O texto final, como ela deixou:\n${r.texto}]`);
      void enviar('Aprovei o rascunho.');
      return;
    }
    dizer(r.tela
      ? 'Ótimo. Agora é só levar o texto para a tela: eu abro o formulário e escrevo, e você confere e salva.'
      : 'Ótimo. Escolha no cartão onde o texto vai ficar, e eu levo: abro o formulário e escrevo, e você confere e salva.');
  }

  /** Leva o rascunho aprovado à tela: abre, abre o formulário, escreve no campo de texto longo, oferece as fotos. */
  async function levar(l: Linha) {
    const r = l.rascunho!;
    if (!r.tela) return;
    /* Tocar em Levar para a tela é a pessoa pedindo de novo: o Parar de antes não vale aqui. */
    parar.current = false;
    navegar(r.tela);
    await new Promise((ok) => setTimeout(ok, 500));
    /* O rascunho da ATA vai para a LINHA do turno, com o nome de quem escreve (fase 205).
       Ele ia para o formulário de episódio, que é de uma criança e pede ciência: a ronda
       das 3h virava episódio de alguém. Com foto, segue o episódio, que tem anexo. */
    if (r.tela === 'ata' && !r.fotos.length) {
      for (let i = 0; i < 20 && !document.getElementById('linha-ata'); i++) await new Promise((ok) => setTimeout(ok, 150));
      if (document.getElementById('linha-ata')) {
        const e = await executar('preencher_campo', { campo: 'Escrever uma linha', valor: r.texto });
        if (e.erro) { dizer(e.conteudo); return; }
        mudarRascunho(l.id, { estado: 'levado' });
        mostrarFeito();
        setFaixa('Escrevi o rascunho na linha da ATA do turno. Confira, mude o que quiser e aperte Registrar linha.');
        return;
      }
    }
    /* O formulário que casa com o texto; se nenhum casa, o primeiro da tela de destino,
       que foi a pessoa quem escolheu (fase 205: sem isto, o conserto da vacina deixava
       o rascunho sem formulário). */
    const formularios = Array.from(document.querySelectorAll<HTMLElement>('main.conteudo [data-acolhe-abre]'))
      .filter((el) => el.getClientRects().length > 0);
    const palavras = sem(`${r.titulo} ${r.texto.slice(0, 200)}`).split(/[^a-z]+/).filter((w) => w.length > 3);
    const casa = (el: HTMLElement) => palavras.filter((w) => sem(el.innerText).includes(w.slice(0, 5))).length;
    const alvo = formularios.reduce<HTMLElement | undefined>((m, el) => (!m || casa(el) > casa(m) ? el : m), undefined);
    if (!alvo) {
      dizer('Abri a tela, mas não achei nela um formulário para o rascunho. Ele continua aqui para você copiar.');
      return;
    }
    const apertou = await apertarAqui(alvo);
    if (apertou.erro) { dizer(apertou.conteudo); return; }
    await new Promise((ok) => setTimeout(ok, 400));
    const campo = camposDaTela().find((c) => c.tipo === 'texto longo');
    if (!campo) {
      dizer('Abri o formulário, mas não achei nele um campo de texto longo. O rascunho continua aqui para você copiar.');
      return;
    }
    const e = await executar('preencher_campo', { campo: String(campo.n), valor: r.texto });
    if (e.erro) { dizer(e.conteudo); return; }
    if (r.fotos.length) oferecerFotosDaAcolhe(r.fotos);
    mudarRascunho(l.id, { estado: 'levado' });
    mostrarFeito();
    setFaixa(r.fotos.length
      ? 'Escrevi o rascunho no formulário. No anexo, use Usar a foto da Acolhe+AI. Confira tudo e salve.'
      : 'Escrevi o rascunho no formulário. Confira, mude o que quiser e salve.');
  }

  /**
   * A conversa longa vira um resumo (fase 223). O servidor recebe a conversa
   * inteira a cada pergunta, e ela tem limite: oitenta mensagens e o tamanho
   * das fotos. Antes de chegar lá, a tela troca tudo o que veio antes por um
   * resumo do que está escrito no painel, e a conversa recomeça dele, sem as
   * fotos (os anexos continuam guardados aqui pelo número). Nada é editado no
   * meio: ou a conversa cresce, ou recomeça inteira.
   */
  function compactarSePreciso(conteudo: Bloco[]): MensagemDoModelo[] | null {
    /* O que vai entrar conta junto: dez fotos numa pergunta só pesam, e a
       conversa recomeça antes de passar do que o servidor lê de uma vez. */
    const tamanho = JSON.stringify(historico.current).length + JSON.stringify(conteudo).length;
    if (historico.current.length < LIMITE_DA_CONVERSA.mensagens && tamanho < LIMITE_DA_CONVERSA.bytes) return null;
    const anterior = historico.current;
    const ditas = linhas.filter((l) => l.quem !== 'nota' && l.texto.trim())
      .slice(-30).map((l) => `${l.quem === 'pessoa' ? 'Pessoa' : 'Acolhe+AI'}: ${l.texto.trim().slice(0, 600)}`);
    historico.current = [];
    conteudo.unshift({ type: 'text', text: `[Resumo da conversa até aqui, feito pela tela: a conversa ficou longa e recomeçou daqui. As fotos e documentos anexados antes continuam valendo pelo número.\n${ditas.join('\n')}]` });
    return anterior;
  }

  async function enviar(forcado?: string) {
    const t = (forcado ?? texto).trim();
    if ((!t && !anexosDaPergunta.length) || ocupada) return;
    const meus = forcado ? [] : anexosDaPergunta;
    if (recusaDosAnexos(meus.map((a) => a.tamanho))) return;
    ditado.current?.parar();
    if (!forcado) { setTexto(''); setAnexosDaPergunta([]); setAnexando(false); setPelaCamera(false); }
    const veja = meus.length > 1 ? 'Veja estes arquivos.' : 'Veja este arquivo.';
    acrescentar({ quem: 'pessoa', texto: t || veja, anexo: meus.length ? meus.map((a) => a.nome).join(', ') : undefined });
    /* O Parar vale para a resposta em que foi apertado. Pedido novo é licença nova de mexer
       na tela: sem modelo, a marca ficava de pé e recusava a próxima ação ("a pessoa pediu
       para parar"), achado pelo ensaio contra o servidor depois do passo a passo (fase 337). */
    parar.current = false;
    if (!ligada) {
      /* O guia também trabalha na tela (abre o perfil, o formulário): "Pensando…" enquanto isso. */
      setOcupada(true);
      void pelosGuias(t, meus.length > 0 && !t).finally(() => setOcupada(false));
      return;
    }

    const conteudo: Bloco[] = [];
    const primeiro = anexos.current.length + 1;
    for (const meu of meus) {
      anexos.current.push(meu);
      const dados = base64De(meu.dataUrl);
      conteudo.push(meu.tipo === 'application/pdf'
        ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: dados } }
        : { type: 'image', source: { type: 'base64', media_type: meu.tipo, data: dados } });
    }
    /* O número de cada anexo na conversa: é por ele que a proposta de guardar no
       dossiê diz qual arquivo é. */
    const quais = meus.length === 1 ? `(Anexo ${primeiro}: ${meus[0].nome})`
      : meus.length ? `(Anexos ${primeiro} a ${anexos.current.length}: ${meus.map((a, i) => `${primeiro + i} ${a.nome}`).join('; ')})` : '';
    const notas = pendenteParaOModelo.current.splice(0);
    /* A nota do momento (fase 223): a hora, o turno, a tela e a casa vão aqui,
       na pergunta, e não nas instruções, que ficam fixas durante a conversa. */
    const momento = notaDoMomento({ agora: new Date(),
      turno: (casa ? (await turnoDaCasa(casa.id))?.turno : null) ?? turnoAgora(), tela: telaAtual,
      casa, voz: voz === VOZES[0] ? null : voz, maosOcupadas: maos });
    const fala = [momento, ...notas, quais, t || veja]
      .filter(Boolean).join('\n');
    conteudo.push({ type: 'text', text: fala });
    const anterior = compactarSePreciso(conteudo);
    /* A conversa só cresce. Onde ela estava antes desta pergunta, para voltar
       inteira se der errado: tirar só a pergunta deixaria resposta sem pergunta. */
    const antes = historico.current.length;
    const ultima = historico.current[antes - 1];
    let juntouNaUltima = false;
    if (ultima?.role === 'user' && Array.isArray(ultima.content)) {
      /* A volta anterior parou num resultado de ferramenta (a pessoa pediu para
         parar, ou a volta chegou ao limite): a pergunta entra na mesma mensagem,
         porque duas mensagens seguidas da pessoa não se mandam. */
      ultima.content.push(...conteudo);
      juntouNaUltima = true;
    } else {
      historico.current.push({ role: 'user', content: conteudo });
    }
    const voltarAoDeAntes = () => {
      if (anterior) historico.current = anterior;
      else historico.current.length = antes;
      if (juntouNaUltima && Array.isArray(ultima?.content)) ultima.content.splice(-conteudo.length);
      pendenteParaOModelo.current.unshift(...notas);
    };

    setOcupada(true);
    parar.current = false;
    try {
      for (let volta = 0; volta < MAX_VOLTAS; volta++) {
        const r = await apiAosPoucos<{ conteudo: Bloco[]; parada: string; guardar: boolean }>('/assistente/conversa/aos-poucos', {
          method: 'POST',
          body: JSON.stringify({ mensagens: historico.current, contexto: {
            casaId: casa?.id, casaNome: casa?.nome, tela: telaAtual, voz: voz === VOZES[0] ? null : voz,
            telas: telas.map((x) => ({ chave: x.chave, titulo: x.titulo, frase: x.frase })),
          } }),
        }, setEscrevendo);
        setEscrevendo('');
        if (!r.guardar) {
          voltarAoDeAntes();
          r.conteudo.forEach((b) => b.type === 'text' && dizer(String(b.text)));
          break;
        }
        historico.current.push({ role: 'assistant', content: r.conteudo });
        const falas = r.conteudo.filter((b) => b.type === 'text').map((b) => String(b.text)).join('\n').trim();
        if (falas) dizer(falas);
        const pedidos = r.conteudo.filter((b) => b.type === 'tool_use');
        if (!pedidos.length) break;
        const resultados: Bloco[] = [];
        if (parar.current) {
          pedidos.forEach((p) => resultados.push({ type: 'tool_result', tool_use_id: p.id, content: 'A pessoa pediu para parar.', is_error: true }));
          historico.current.push({ role: 'user', content: resultados });
          dizer('Parei. O que já estava escrito na tela continua lá, para você conferir.');
          break;
        }
        for (const p of pedidos) {
          const res = await executar(String(p.name), (p.input ?? {}) as Record<string, unknown>);
          resultados.push({ type: 'tool_result', tool_use_id: p.id, content: res.conteudo, ...(res.erro ? { is_error: true } : {}) });
        }
        setLendo('');
        historico.current.push({ role: 'user', content: resultados });
        if (volta === MAX_VOLTAS - 1) dizer('Parei aqui para não demorar demais. Pergunte de novo, por partes, se precisar.');
      }
    } catch (e) {
      voltarAoDeAntes();
      const status = (e as { status?: number })?.status;
      const frase = e instanceof Error ? e.message : 'A Acolhe+AI não respondeu agora.';
      /* O protótipo recusa como o servidor sem a chave: 503, "responde só pelo guia". */
      if (status === 503 && /guia/.test(frase)) {
        setLigada(false);
        void pelosGuias(t, meus.length > 0 && !t);
      } else if (status === 503 || e instanceof SemConexao) {
        /* A máquina da Acolhe+AI não respondeu, a fila encheu ou caiu a rede
           (fase 240). O guia mora na tela e responde assim mesmo, só nesta
           pergunta: a próxima tenta a máquina de novo. */
        dizer(e instanceof SemConexao
          ? 'Estou sem conexão com o servidor agora. Enquanto isso, respondo pelo guia, sem ler os dados da casa.'
          : `${frase} Enquanto isso, respondo pelo guia, sem ler os dados da casa.`);
        void pelosGuias(t, meus.length > 0 && !t);
      } else {
        dizer(frase);
      }
    } finally {
      setOcupada(false); setLendo(''); setEscrevendo('');
      mostrarFeito();
    }
  }

  /**
   * O microfone da Acolhe+AI é o ditado longo (fase 195): o relatório falado
   * aparece na caixa enquanto a pessoa fala, e ela confere antes de enviar.
   * Fala até apertar de novo; uma pausa para pensar não corta.
   */
  function ouvir() {
    if (ouvindo) { ditado.current?.parar(); return; }
    if (!reconhecimentoDeVoz()) { dizer('Este navegador não ouve pelo microfone. Escreva, por favor.'); return; }
    if (!avisoDaVozAceito()) { setAvisoVoz(true); return; }
    ditado.current = iniciarDitado({
      onCerto: (t) => setTexto((x) => juntarAoTexto(x, t)),
      onProvisorio: setFalaProvisoria,
      onFim: () => { ditado.current = null; setOuvindo(false); setFalaProvisoria(''); },
      onErro: (f) => dizer(f),
    });
    if (ditado.current) setOuvindo(true);
  }

  /** O microfone das mãos ocupadas: ouve até um silêncio de dois segundos e meio, e manda. */
  function ouvirSozinho() {
    if (!maosRef.current || ditado.current) return;
    if (!reconhecimentoDeVoz()) { dizer('Este navegador não ouve pelo microfone. Escreva, por favor.'); return; }
    falado.current = '';
    const mandar = () => {
      silencio.current = null;
      ditado.current?.parar();
    };
    const esperar = () => {
      if (silencio.current) clearTimeout(silencio.current);
      silencio.current = setTimeout(mandar, 2500);
    };
    ditado.current = iniciarDitado({
      onCerto: (t) => { falado.current = juntarAoTexto(falado.current, t); setTexto(falado.current); esperar(); },
      onProvisorio: (t) => { setFalaProvisoria(t); esperar(); },
      onFim: () => {
        ditado.current = null; setOuvindo(false); setFalaProvisoria('');
        if (silencio.current) { clearTimeout(silencio.current); silencio.current = null; }
        const t = falado.current.trim();
        falado.current = '';
        if (t && maosRef.current) { setTexto(''); void enviar(t); }
      },
      onErro: (f) => dizer(f),
    });
    if (ditado.current) setOuvindo(true);
  }

  function ligarMaos(sim: boolean) {
    maosRef.current = sim;
    setMaos(sim);
    if (sim) {
      if (!avisoDaVozAceito()) { setAvisoVoz(true); return; }
      ouvirSozinho();
    } else {
      if (silencio.current) { clearTimeout(silencio.current); silencio.current = null; }
      falado.current = '';
      ditado.current?.parar();
    }
  }

  /* Fechada a Acolhe+AI, o microfone das mãos ocupadas desliga: ele não fica ouvindo escondido. */
  useEffect(() => { if (!aberta && maosRef.current) ligarMaos(false); }, [aberta]);

  /* Com as mãos ocupadas, o microfone volta quando ela parou de pensar e de falar. */
  useEffect(() => {
    if (!maos || ocupada || ouvindo || !aberta) return;
    const vez = setInterval(() => {
      const falando = 'speechSynthesis' in window && (window.speechSynthesis.speaking || window.speechSynthesis.pending);
      if (!falando) { clearInterval(vez); ouvirSozinho(); }
    }, 300);
    return () => clearInterval(vez);
  }, [maos, ocupada, ouvindo, aberta]);

  async function ensinar() {
    try {
      await api('/assistente/palavras', { method: 'POST',
        body: JSON.stringify({ diz: palavraDiz, querDizer: palavraQuer, casaId: casa?.id }) });
      setEnsinando(false); setPalavraDiz(''); setPalavraQuer('');
      dizer(`Obrigada! Mandei ${palavraDiz.trim()} para a coordenação conferir. Quando ela aprovar, eu passo a entender, e para todo mundo.`);
    } catch (e) {
      dizer(e instanceof Error ? e.message : 'Não consegui guardar a palavra agora.');
    }
  }

  function ouvirResposta(l: Linha) {
    if (falandoId === l.id) {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      setFalandoId(null);
      return;
    }
    setFalandoId(l.id);
    falar(textoLimpo(l.texto), () => setFalandoId((x) => (x === l.id ? null : x)));
  }
  function copiarResposta(l: Linha) {
    const ok = () => { setCopiadoId(l.id); setTimeout(() => setCopiadoId((x) => (x === l.id ? null : x)), 1600); };
    try {
      void navigator.clipboard.writeText(textoLimpo(l.texto)).then(ok, () => undefined);
    } catch { /* o navegador não deixou copiar */ }
  }
  /* Na conversa por voz, o círculo sabe quando ela está falando. */
  useEffect(() => {
    if (!maos) { setFalandoAgora(false); return; }
    const vez = setInterval(() => {
      setFalandoAgora('speechSynthesis' in window && (window.speechSynthesis.speaking || window.speechSynthesis.pending));
    }, 250);
    return () => clearInterval(vez);
  }, [maos]);
  function interromperFala() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setFalandoAgora(false);
  }

  function lerTela() {
    const t = (document.querySelector('main.conteudo') as HTMLElement | null)?.innerText?.trim();
    if (!t) { dizer('Não achei texto nesta tela para ler.'); return; }
    falar(t);
  }

  // ---------- A tela ----------

  function Texto({ t }: { t: string }) {
    const partes = t.split(/(\[[^\]]+\]\((?:tela|crianca):[^)\s]+\))/g);
    return (
      <p className="acolhe-texto">
        {partes.map((p, i) => {
          const m = /^\[([^\]]+)\]\((tela|crianca):([^)\s]+)\)$/.exec(p);
          if (!m) return <Fragment key={i}>{p.replace(/\*\*/g, '')}</Fragment>;
          const [, rotulo, tipo, alvo] = m;
          if (tipo === 'tela' && !telas.some((x) => x.chave === alvo)) return <Fragment key={i}>{rotulo}</Fragment>;
          return (
            <button key={i} type="button" className="acolhe-link"
                    onClick={() => (tipo === 'tela' ? navegar(alvo) : abrirCrianca(alvo))}>
              {rotulo}
            </button>
          );
        })}
      </p>
    );
  }

  function Cartao({ l }: { l: Linha }) {
    const p = l.proposta!;
    return (
      <div className="acolhe-proposta" role="group" aria-label={DESCRICAO[p.tipo]}>
        <strong>{DESCRICAO[p.tipo]}</strong>
        {p.tipo === 'propor_linha_na_ata' && <p className="acolhe-texto">{p.texto}{p.restrita ? ' (restrita)' : ''}</p>}
        {p.tipo === 'propor_sugestao' && <p className="acolhe-texto">{p.texto}</p>}
        {p.tipo === 'propor_anexo_no_dossie' && (
          <p className="acolhe-texto">
            {anexos.current[p.anexo - 1]?.nome} · {p.titulo}{p.validoAte ? ` · vale até ${p.validoAte.split('-').reverse().join('/')}` : ''}
          </p>
        )}
        {p.estado === 'aberta' ? (
          <div className="row" style={{ gap: 8 }}>
            <button className="btn sm" onClick={() => void confirmar(l)}>Confirmar</button>
            <button className="btn sm sec" onClick={() => recusar(l)}>Não fazer</button>
          </div>
        ) : (
          <p className={`acolhe-estado ${p.estado}`} role="status">{p.detalhe}</p>
        )}
      </div>
    );
  }

  function Licenca({ l }: { l: Linha }) {
    if (l.licenca !== 'aberta') {
      return (
        <p className="acolhe-estado" role="status">
          {l.licenca === 'sim' ? 'Você deixou a Acolhe+AI preencher a tela nesta conversa.' : 'Você preferiu fazer na tela por conta própria.'}
        </p>
      );
    }
    return (
      <div className="acolhe-proposta" role="group" aria-labelledby={`t-licenca-${l.id}`}>
        <strong id={`t-licenca-${l.id}`}>Posso mexer na tela com você?</strong>
        <p className="acolhe-texto">
          Eu abro o formulário e escrevo nos campos, e você vê tudo acontecendo. Nada é salvo por mim:
          você confere, muda o que quiser e salva quando estiver certo.
        </p>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn sm" onClick={() => responderLicenca(l.id, true)}>Pode mexer</button>
          <button className="btn sm sec" onClick={() => responderLicenca(l.id, false)}>Prefiro eu fazer</button>
        </div>
      </div>
    );
  }

  /*
   * O CARTÃO DO RASCUNHO. Chamado como função, e não como componente: um
   * componente declarado aqui dentro nasceria de novo a cada letra, e o campo
   * perderia o cursor no meio da frase.
   */
  function cartaoDoRascunho(l: Linha) {
    const r = l.rascunho!;
    const destinos = telas.filter((x) => DESTINOS_DE_TEXTO.includes(x.chave));
    const aberto = r.estado === 'aberto';
    const ouvindoAqui = rascunhoOuvindo === l.id;
    return (
      <div className="acolhe-proposta acolhe-rascunho" role="group" aria-labelledby={`t-rasc-${l.id}`}>
        <strong id={`t-rasc-${l.id}`}>Rascunho: {r.titulo}</strong>
        <label htmlFor={`rasc-${l.id}`} className="so-leitor">O texto do rascunho</label>
        <textarea id={`rasc-${l.id}`} rows={Math.min(12, Math.max(4, Math.ceil(r.texto.length / 50)))}
                  value={r.texto} readOnly={r.estado === 'levado' || r.estado === 'descartado'}
                  onChange={(e) => mudarRascunho(l.id, { texto: e.target.value })} />
        {ouvindoAqui && (
          <p className="acolhe-fala" role="status" aria-live="polite">{falaProvisoria || 'Ouvindo. O que você falar entra no fim do rascunho.'}</p>
        )}
        {r.fotos.length > 0 && (
          <ul className="acolhe-rascunho-fotos" aria-label="Fotos do rascunho">
            {r.fotos.map((f, i) => (
              <li key={i}>
                {f.dataUrl.startsWith('data:image')
                  ? <img src={f.dataUrl} alt={`Foto ${i + 1} do rascunho`} />
                  : <span className="mutetxt">{f.nome}</span>}
                {aberto && (
                  <button type="button" className="btn sm ghost" onClick={() => mudarRascunho(l.id, { fotos: r.fotos.filter((_, j) => j !== i) })}>
                    Tirar a foto {i + 1}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {aberto && (
          <EscolherAnexo id={`rasc-foto-${l.id}`} arquivo={null} multiplos aceita="image/jpeg,image/png"
                         onEscolher={(f) => { if (f) mudarRascunho(l.id, { fotos: [...r.fotos, f] }); }} />
        )}
        {(aberto || r.estado === 'aprovado') && destinos.length > 0 && (
          <label className="acolhe-destino">
            <span>Onde vai ficar</span>
            <select value={r.tela ?? ''} onChange={(e) => mudarRascunho(l.id, { tela: e.target.value || undefined })}>
              <option value="">Escolha a tela</option>
              {destinos.map((d) => <option key={d.chave} value={d.chave}>{d.titulo}</option>)}
            </select>
          </label>
        )}
        {aberto && (
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn sm" onClick={() => aprovar(l)}><Icone nome="certo" /> Está bom</button>
            <button className="btn sm sec" aria-pressed={ouvindoAqui} onClick={() => acrescentarFalando(l)}>
              <Icone nome="microfone" /> {ouvindoAqui ? 'Parar de ouvir' : 'Acrescentar falando'}
            </button>
            <button className="btn sm ghost" onClick={() => mudarRascunho(l.id, { estado: 'descartado' })}>Descartar</button>
          </div>
        )}
        {r.estado === 'aprovado' && (
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn sm" disabled={!r.tela} onClick={() => void levar(l)}>
              Levar para a tela{r.tela ? `: ${telas.find((x) => x.chave === r.tela)?.titulo ?? r.tela}` : ''}
            </button>
            <button className="btn sm ghost" onClick={() => mudarRascunho(l.id, { estado: 'aberto' })}>Mexer mais</button>
          </div>
        )}
        {r.estado === 'levado' && <p className="acolhe-estado feita" role="status">Escrito no formulário. Confira lá e salve.</p>}
        {r.estado === 'descartado' && <p className="acolhe-estado" role="status">Descartado. Nada foi guardado.</p>}
      </div>
    );
  }

  /** O que a Acolhe+AI escreveu na tela, campo por campo, para a pessoa conferir. */
  function feitoNaTela(lista: { campo: string; valor: string }[]) {
    return (
      <div className="acolhe-proposta" role="group" aria-label="O que eu escrevi na tela">
        <strong>O que eu escrevi na tela</strong>
        <dl className="acolhe-feito">
          {lista.map((f, i) => (
            <div key={i}><dt>{f.campo}</dt><dd>{f.valor.length > 240 ? `${f.valor.slice(0, 240)}…` : f.valor}</dd></div>
          ))}
        </dl>
        <p className="mutetxt" style={{ margin: 0 }}>Confira na tela, mude o que quiser e salve. Nada foi salvo por mim.</p>
      </div>
    );
  }

  function Conta({ c }: { c: NonNullable<Linha['conta']> }) {
    return (
      <p className="acolhe-conta">
        <span>{c.rotulo}</span>
        <span className="acolhe-conta-linha"><code>{c.conta}</code> = <strong>{c.resultado}</strong></span>
      </p>
    );
  }

  async function baixar(t: Tabela) {
    await api('/assistente/tabela', { method: 'POST',
      body: JSON.stringify({ linhas: t.linhas.length, colunas: t.colunas.length, casaId: casa?.id }) }).catch(() => undefined);
    const url = URL.createObjectURL(new Blob([emPlanilha(t)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `tabela-acolhe-${new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function TabelaDaConversa({ t }: { t: Tabela }) {
    const fmt = (v: string | number | null) => (typeof v === 'number' ? numeroEmPortugues(v) : v ?? '');
    return (
      <div className="acolhe-tabela">
        <strong>{t.titulo}</strong>
        <div className="acolhe-tabela-rolar" tabIndex={0} role="region" aria-label={t.titulo}>
          <table>
            <thead><tr>{t.colunas.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
            <tbody>
              {t.linhas.map((l, i) => (
                <tr key={i}>{l.map((v, j) => <td key={j} className={typeof v === 'number' ? 'num' : undefined}>{fmt(v)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        {t.fonte && <p className="mutetxt" style={{ margin: 0, fontSize: 13 }}>Fonte: {t.fonte}</p>}
        <button className="btn sm sec" onClick={() => void baixar(t)}>Baixar como planilha</button>
      </div>
    );
  }

  if (aberta && recolhida) {
    return (
      <div className="acolhe-faixa" role="status" aria-live="polite" data-ocupada={ocupada ? '1' : undefined}>
        <SimboloDaAcolhe tamanho={26} />
        <span className="acolhe-faixa-texto">{ocupada ? (faixa || 'Trabalhando na tela…') : (faixa || 'Pronto. Confira a tela.')}</span>
        {ocupada && (
          <button className="btn sm sec" onClick={() => { parar.current = true; setFaixa('Parando…'); }}>Parar</button>
        )}
        <button className="btn sm" onClick={() => setRecolhida(false)}>Ver a conversa</button>
        {!ocupada && (
          <button className="iconbtn" aria-label="Fechar a Acolhe+AI" title="Fechar"
                  onClick={() => { setAberta(false); setRecolhida(false); setPelaCamera(false); }}>
            <Icone nome="fechar" />
          </button>
        )}
      </div>
    );
  }

  if (!aberta) {
    return (
      <button className="acolhe-botao" aria-label="Abrir a Acolhe+AI, a assistente" onClick={() => setAberta(true)}>
        <SimboloDaAcolhe tamanho={34} />
        <span className="acolhe-nome">Acolhe+AI</span>
      </button>
    );
  }

  const avisoDaVoz = (
        <div className="acolhe-aviso" role="alertdialog" aria-labelledby="t-aviso-voz">
          <strong id="t-aviso-voz">Antes de usar o microfone</strong>
          <p>O que você falar é transformado em texto pelo serviço do navegador (no Chrome, o do Google). Evite dizer nome completo e dados de criança em voz alta; escreva quando puder.</p>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn sm" onClick={() => { aceitarAvisoDaVoz(); setAvisoVoz(false); if (maosRef.current) ouvirSozinho(); else ouvir(); }}>
              Entendi, usar o microfone
            </button>
            <button className="btn sm sec" onClick={() => { setAvisoVoz(false); if (maosRef.current) ligarMaos(false); }}>Agora não</button>
          </div>
        </div>
  );

  return (
    <div className="acolhe-painel" role="dialog" aria-modal="false" aria-labelledby="t-acolhe" data-ocupada={ocupada ? '1' : undefined}>
      <header className="acolhe-topo">
        <SimboloDaAcolhe tamanho={30} />
        <h2 id="t-acolhe" className="grow">Acolhe+AI</h2>
        <button className="iconbtn" aria-label="Ler esta tela em voz alta" title="Ler esta tela" onClick={lerTela}>
          <Icone nome="ouvir" />
        </button>
        <button className="iconbtn" aria-label="Minimizar a Acolhe+AI" title="Minimizar" onClick={() => { setAberta(false); setRecolhida(false); setPelaCamera(false); }}>
          <Icone nome="fechar" />
        </button>
      </header>
      <div className="acolhe-opcoes">
        <label className="acolhe-voz">
          <span>Falar com</span>
          <select value={voz} onChange={(e) => setVoz(e.target.value)}>
            {VOZES.map((v) => <option key={v}>{v}</option>)}
          </select>
        </label>
        <button type="button" className="btn sm ghost" aria-expanded={ensinando} onClick={() => setEnsinando((x) => !x)}>
          Ensinar uma palavra
        </button>
        <button type="button" className="btn sm ghost" aria-expanded={escolhendoVoz} onClick={() => setEscolhendoVoz((x) => !x)}>
          Voz da leitura
        </button>
      </div>
      {escolhendoVoz && <EscolherVozDaLeitura aoFechar={() => setEscolhendoVoz(false)} />}
      {ensinando && (
        <div className="acolhe-ensinar stack" role="group" aria-labelledby="t-ensinar">
          <strong id="t-ensinar">Ensinar uma palavra à Acolhe+AI</strong>
          <label className="f" htmlFor="acolhe-palavra-diz">A palavra ou o jeito de dizer</label>
          <input id="acolhe-palavra-diz" value={palavraDiz} maxLength={60} onChange={(e) => setPalavraDiz(e.target.value)}
                 placeholder="Ex.: dar um bico" />
          <label className="f" htmlFor="acolhe-palavra-quer">O que quer dizer</label>
          <input id="acolhe-palavra-quer" value={palavraQuer} maxLength={160} onChange={(e) => setPalavraQuer(e.target.value)}
                 placeholder="Ex.: chutar" />
          <p className="mutetxt" style={{ margin: 0 }}>A coordenação confere e, se aprovar, a palavra passa a valer para todos.</p>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn sm" disabled={palavraDiz.trim().length < 2 || palavraQuer.trim().length < 2}
                    onClick={() => void ensinar()}>Mandar para a coordenação</button>
            <button type="button" className="btn sm sec" onClick={() => setEnsinando(false)}>Cancelar</button>
          </div>
        </div>
      )}
      <div className="acolhe-conversa" aria-live="polite">
        {linhas.length === 0 && (
          <div className="acolhe-boas-vindas">
            <div className="acolhe-ola">
              <SimboloDaAcolhe tamanho={44} />
              <strong>{boasVindas(nome)}</strong>
            </div>
            {APRESENTACAO.map((p) => <p key={p}>{p}</p>)}
            <div className="eyebrow">Para começar</div>
            <div className="acolhe-frases" role="group" aria-label="Frases prontas para começar">
              {frasesDoCargo(FRASES_PRONTAS, alcanca, papel).map((f) => (
                <button key={f.rotulo} type="button" className="acolhe-frase"
                        onClick={() => void enviar(f.pedido.replace('{tela}', telaAtual))}>
                  {f.rotulo}
                </button>
              ))}
            </div>
            <div className="eyebrow">Documentos que eu monto com você</div>
            <div className="acolhe-frases" role="group" aria-label="Documentos que a Acolhe+AI monta">
              {frasesDoCargo(DOCUMENTOS_QUE_EU_FACO, alcanca, papel).map((f) => (
                <button key={f.rotulo} type="button" className="acolhe-frase doc"
                        onClick={() => void enviar(f.pedido)}>
                  <Icone nome="documento" tamanho={16} /> {f.rotulo}
                </button>
              ))}
            </div>
            <p className="mutetxt acolhe-como">{COMO_CONVERSAR}</p>
          </div>
        )}
        {linhas.map((l) => (
          <div key={l.id} className={`acolhe-linha ${l.quem}`}>
            {l.quem === 'pessoa' && <span className="so-leitor">Você: </span>}
            {l.quem === 'acolhe' && <span className="so-leitor">Acolhe+AI: </span>}
            {l.anexo && <span className="acolhe-anexo"><Icone nome="anexo" tamanho={14} /> {l.anexo}</span>}
            {l.licenca ? <Licenca l={l} />
              : l.rascunho ? cartaoDoRascunho(l)
              : l.feito ? feitoNaTela(l.feito)
              : l.conta ? <Conta c={l.conta} />
                : l.tabela ? <TabelaDaConversa t={l.tabela} />
                  : l.proposta ? <Cartao l={l} /> : <Texto t={l.texto} />}
            {l.quem === 'acolhe' && !l.proposta && !l.licenca && !l.tabela && !l.rascunho && l.texto.trim() && (
              <div className="acolhe-resposta-acoes">
                <button type="button" className={`acolhe-acao${falandoId === l.id ? ' ativo' : ''}`}
                        aria-pressed={falandoId === l.id}
                        aria-label={falandoId === l.id ? 'Parar a leitura' : 'Ouvir esta resposta'}
                        title={falandoId === l.id ? 'Parar' : 'Ouvir'} onClick={() => ouvirResposta(l)}>
                  <Icone nome={falandoId === l.id ? 'parar' : 'ouvir'} tamanho={16} />
                  <span>{falandoId === l.id ? 'Parar' : 'Ouvir'}</span>
                </button>
                <button type="button" className="acolhe-acao" aria-label="Copiar esta resposta"
                        title="Copiar" onClick={() => copiarResposta(l)}>
                  <Icone nome={copiadoId === l.id ? 'certo' : 'copiar'} tamanho={16} />
                  <span>{copiadoId === l.id ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            )}
          </div>
        ))}
        {escrevendo.trim() && (
          <div className="acolhe-linha acolhe escrevendo" aria-hidden="true">
            <Texto t={humanizar(escrevendo)} />
          </div>
        )}
        {(ocupada || lendo) && (
          <p className="mutetxt acolhe-pensa" role="status">
            {lendo ? `Lendo: ${lendo}` : escrevendo.trim() ? 'Escrevendo' : 'Pensando'}
            <span className="pontos" aria-hidden="true"><i /><i /><i /></span>
          </p>
        )}
        <div ref={fim} />
      </div>
      {maos && (() => {
        const estado = falandoAgora ? 'falando' : ocupada ? 'pensando' : ouvindo ? 'ouvindo' : 'esperando';
        const ultimaDela = [...linhas].reverse().find((l) => l.quem === 'acolhe' && l.texto.trim());
        const frase = {
          falando: 'Falando. Toque em Interromper para falar por cima.',
          pensando: 'Pensando no que você disse',
          ouvindo: 'Pode falar, estou ouvindo',
          esperando: 'Um instante, já volto a ouvir',
        }[estado];
        return (
          <div className="acolhe-voz-modo" role="dialog" aria-modal="false" aria-labelledby="t-voz-modo" data-estado={estado}>
            <h3 id="t-voz-modo" className="so-leitor">Conversa por voz</h3>
            {avisoVoz ? avisoDaVoz : (<>
            <div className="acolhe-voz-circulo" aria-hidden="true">
              <span className="anel a1" /><span className="anel a2" /><span className="anel a3" />
              <span className="miolo"><SimboloDaAcolhe tamanho={64} /></span>
            </div>
            <p className="acolhe-voz-estado" role="status" aria-live="polite">{frase}</p>
            <p className="acolhe-voz-fala">
              {ouvindo && (falaProvisoria || texto)
                ? <><small>Você</small>{falaProvisoria || texto}</>
                : ultimaDela ? <><small>Acolhe+AI</small>{textoLimpo(ultimaDela.texto).slice(0, 280)}</> : null}
            </p>
            <div className="acolhe-voz-botoes">
              {falandoAgora && (
                <button type="button" className="btn sec" onClick={interromperFala}>
                  <Icone nome="parar" tamanho={16} /> Interromper
                </button>
              )}
              <button type="button" className="btn" onClick={() => { interromperFala(); ligarMaos(false); }}>
                <Icone nome="fechar" tamanho={16} /> Encerrar a conversa por voz
              </button>
            </div>
            <p className="mutetxt acolhe-voz-dica">A conversa fica escrita embaixo, para você conferir depois.</p>
            </>)}
          </div>
        );
      })()}
      {avisoVoz && !maos && avisoDaVoz}
      {anexando && (
        <div className="acolhe-anexar">
          <AnexosDaMensagem key={pelaCamera ? 'camera' : 'anexo'} id="acolhe-anexo" anexos={anexosDaPergunta}
                            onMudar={setAnexosDaPergunta} iniciarNaCamera={pelaCamera ? 'documento' : undefined}
                            rotulo="Fotos ou PDFs para a Acolhe+AI ler" />
        </div>
      )}
      <form className="acolhe-escrever" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
        <label htmlFor="acolhe-pergunta" className="so-leitor">Sua pergunta para a Acolhe+AI</label>
        <textarea id="acolhe-pergunta" rows={2} value={texto} placeholder="Escreva ou fale com a Acolhe+AI"
                  onChange={(e) => setTexto(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void enviar(); } }} />
        {esperaLicenca && (
          <p className="acolhe-fala" role="status" aria-live="polite">Responda acima: Pode mexer ou Prefiro eu fazer. Depois a conversa segue.</p>
        )}
        {ouvindo && (
          <p className="acolhe-fala" role="status" aria-live="polite">
            {falaProvisoria || 'Ouvindo. Fale à vontade, pausas não cortam; aperte o microfone para parar e confira antes de enviar.'}
          </p>
        )}
        <div className="row acolhe-acoes">
          <button type="button" className={`iconbtn ${anexando && !pelaCamera ? 'ativo' : ''}`} aria-pressed={anexando && !pelaCamera}
                  aria-label="Anexar foto ou documento" title="Anexar"
                  onClick={() => { setPelaCamera(false); setAnexando((x) => !(x && !pelaCamera)); }}>
            <Icone nome="anexo" />
          </button>
          <button type="button" className="iconbtn" aria-label="Fotografar ou digitalizar um documento" title="Câmera"
                  onClick={() => { setPelaCamera(true); setAnexando(true); }}>
            <Icone nome="foto" />
          </button>
          <button type="button" className={`iconbtn ${ouvindo ? 'ativo' : ''}`} aria-pressed={ouvindo}
                  aria-label={ouvindo ? 'Parar de ouvir' : 'Falar pelo microfone'} title="Microfone" onClick={ouvir}>
            <Icone nome="microfone" />
          </button>
          <button type="button" className="acolhe-voz-botao" aria-pressed={maos}
                  aria-label="Conversa por voz: você fala e ela responde falando" title="Conversa por voz"
                  onClick={() => ligarMaos(!maos)}>
            <Icone nome="onda" tamanho={18} /> <span>Conversa por voz</span>
          </button>
          <button type="button" className="btn sm ghost" onClick={novaConversa}>Nova conversa</button>
          <span className="grow" />
          <button type="submit" className="btn sm"
                  disabled={ocupada || (!texto.trim() && !anexosDaPergunta.length) || !!recusaDosAnexos(anexosDaPergunta.map((a) => a.tamanho))}>
            Enviar
          </button>
        </div>
      </form>
    </div>
  );
}


/**
 * A folha Voz da leitura (fase 311): as vozes em português deste aparelho, da melhor para
 * a pior, a velocidade, e um exemplo para ouvir antes de escolher. A escolha fica neste aparelho.
 */
function EscolherVozDaLeitura({ aoFechar }: { aoFechar: () => void }) {
  const [vozes, setVozes] = useState<VozDoAparelho[]>(() => listarVozes());
  const [voz, setVoz] = useState<string>(() => { const v = vozDaLeitura(); return v ? (v.voiceURI || v.name) : ''; });
  const [velocidade, setVelocidade] = useState<number>(() => velocidadeDaLeitura());
  useEffect(() => quandoAsVozesChegarem(() => {
    setVozes(listarVozes());
    setVoz((atual) => { if (atual) return atual; const v = vozDaLeitura(); return v ? (v.voiceURI || v.name) : ''; });
  }), []);
  const daInternet = vozes.find((v) => v.id === voz && !v.doAparelho);
  const exemplo = () => falar('Oi! Eu sou a Acolhe mais AI. É assim que eu leio as respostas para você.');
  return (
    <div className="acolhe-ensinar stack" role="group" aria-labelledby="t-voz-leitura">
      <strong id="t-voz-leitura">Voz da leitura</strong>
      {vozes.length === 0 ? (
        <p className="mutetxt" style={{ margin: 0 }}>Este aparelho não tem voz em português para ler. No celular, ela vem nas configurações de voz do aparelho.</p>
      ) : (
        <>
          <label className="f" htmlFor="acolhe-voz-leitura">Voz</label>
          <select id="acolhe-voz-leitura" value={voz} onChange={(e) => { setVoz(e.target.value); escolherVoz(e.target.value); }}>
            {vozes.map((v) => (
              <option key={v.id} value={v.id}>{v.nome}{v.doAparelho ? '' : ' (pela internet)'}</option>
            ))}
          </select>
          {daInternet && (
            <p className="mutetxt" style={{ margin: 0 }}>Esta voz lê pela internet: o texto da resposta vai ao serviço de voz do navegador para ser lido.</p>
          )}
        </>
      )}
      <span className="f">Velocidade</span>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {VELOCIDADES.map((v) => (
          <button key={v.valor} type="button" className={`btn sm ${velocidade === v.valor ? '' : 'sec'}`} aria-pressed={velocidade === v.valor}
                  onClick={() => { setVelocidade(v.valor); escolherVelocidade(v.valor); }}>{v.rotulo}</button>
        ))}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn sm" disabled={vozes.length === 0} onClick={exemplo}>Ouvir um exemplo</button>
        <button type="button" className="btn sm sec" onClick={() => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); aoFechar(); }}>Fechar</button>
      </div>
    </div>
  );
}
