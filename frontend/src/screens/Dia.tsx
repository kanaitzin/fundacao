import { OQueMudou } from './OQueMudou';
import { FolhaDaNoite } from '../folha-da-noite';
import { CATEGORIA, ICONE, TRABALHO_DO_CARGO, categoriaDe, eDoTrabalhoDoCargo } from '../categorias-do-dia';
import { AvisoQueAbre } from '../aviso-que-abre';
import { chamadaPendente, juntarRefeicaoEChamada } from '../refeicao-e-chamada';
import { FINALIZADOS_DO_DIA } from '../acolhe-que-le';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { api, apiOuFila } from '../api';
import { Cargo } from '../cargos';
import { Icone } from '../icones';
import type { AoEnfileirar } from '../fila-offline';
import { FolhaDose } from './Saude';
import type { Dose } from './Saude';
import { quantos } from '../../../backend/src/kernel/common/quantos';
import { isoDoCampo } from '../../../backend/src/kernel/common/tempo';
import { EscolherAnexo, base64De } from '../anexos';
import type { Escolhido } from '../anexos';
import { OQueFalta } from '../o-que-falta';
import { FolhaDoMotivo } from '../folha-do-motivo';
import { pedirAChamada } from '../chamada-a-abrir';

/**
 * O DIA — a linha do tempo (§9).
 *
 * É a tela mais usada do sistema e a que decide se ele vai ser usado. O
 * educador abre isto no começo do plantão e volta a ela dezenas de vezes;
 * cada toque a mais aqui é um motivo a mais para a equipe voltar ao papel ou
 * ao aplicativo de conversa.
 *
 * As decisões de tela, todas com a mesma razão — velocidade no meio do turno:
 *
 *  * **filtros, não uma busca.** "Pendentes", "Toda a rotina" e "Minhas" recortam a mesma
 *    linha; "Por criança" troca a pergunta — de "o que acontece agora" para
 *    "como está cada um". Quem está de plantão quer ver, não pesquisar;
 *  * **o que já passou não some.** Some do topo, mas continua na lista, com o
 *    estado que recebeu. Sumir esconderia o que ficou sem registro;
 *  * **o resultado é um toque, a exceção é dois.** Concluir é o caminho
 *    comum. Exceção abre a folha com as opções e a justificativa, porque
 *    exceção sem fato não informa nada a quem ler amanhã;
 *  * **estado em palavra, não em cor sozinha.** A cor ajuda; quem enxerga
 *    pouco, ou está no corredor com a tela clara, lê a palavra.
 */

interface Evento {
  id: string;
  source: string;
  at: string;
  kind: string;
  title: string;
  personId: string | null;
  personName: string | null;
  state: string;
  severity: 'normal' | 'atencao' | 'critico';
  responsible?: string | null;
  responsibleCargo?: string | null;
  note?: string | null;
  actions?: { command: string; label: string }[];
  /** Já foi feito (fase 273): concluída, dose dada, chamada confirmada, ATA fechada. */
  feito?: boolean;
  /** A chamada da mesma refeição, junta na linha da atividade (fase 379). */
  chamada?: Evento;
}

interface Aniversariante {
  personId: string; nome: string; dia: string; idadeQueFaz: number;
  faltam: number; quando: string; ciente: boolean;
  cientePor: string | null; cienteEm: string | null;
}

interface Resposta {
  data: string;
  incompleta: boolean;
  fontesIndisponiveis: string[];
  resumo: { total: number; criticos: number; atencao: number; individuais: number; coletivos: number };
  eventos: Evento[];
}

/**
 * PARA ONDE CADA AÇÃO LEVA.
 *
 * A linha do tempo é montada por seis módulos, e cada um manda a ação que faz
 * sentido para ele. As que se resolvem aqui mesmo (`activity.record`,
 * `activity.acknowledge`, `medication.confirm`) têm folha própria; estas
 * quatro são NAVEGAÇÃO — o trabalho acontece na tela do módulo, que é onde
 * mora o resto do contexto.
 *
 * O teste `rotas-sem-porta` cobra esta tabela: ação que o servidor manda e que
 * esta tela não sabe atender é botão que não existe, e ninguém percebe pelo
 * `tsc`.
 */
/**
 * DE ONDE VEM CADA LINHA (fase 278): o Ver detalhes leva ao registro de origem, e
 * a tela de origem continua sendo o único lugar em que ele se edita.
 */
const ORIGEM: Record<string, { aba: string; rotulo: string }> = {
  medicamento: { aba: 'saude', rotulo: 'Abrir na Saúde' },
  saude: { aba: 'saude', rotulo: 'Abrir na Saúde' },
  chamada: { aba: 'chamada', rotulo: 'Abrir a Chamada' },
  refeicao: { aba: 'chamada', rotulo: 'Abrir a Chamada' },
  ocorrencia: { aba: 'ocorrencias', rotulo: 'Abrir nas Ocorrências' },
  plantao: { aba: 'passagem', rotulo: 'Abrir a Passagem' },
  rotina: { aba: 'rotina', rotulo: 'Abrir a rotina da casa' },
  atividade: { aba: 'agenda', rotulo: 'Abrir na Agenda' },
  saida: { aba: 'acolhidos', rotulo: 'Abrir os Acolhidos' },
};
/** Manhã das 5h ao meio-dia, tarde até as 18h, noite o resto, no relógio de Porto Alegre. */
function parteDoDia(iso: string): 'manha' | 'tarde' | 'noite' {
  const h = Number(new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', hour12: false, timeZone: 'America/Sao_Paulo' }).slice(0, 2));
  return h >= 5 && h < 12 ? 'manha' : h >= 12 && h < 18 ? 'tarde' : 'noite';
}

const DESTINO: Record<string, string> = {
  'check.open': 'chamada',
  'handover.sign': 'passagem',
  'ata.view': 'ata',
  'incident.open': 'ocorrencias',
};

/** Exceções, com o rótulo que a equipe usa. Justificativa obrigatória (§8.4). */
const EXCECOES = [
  { cod: 'reagendada', label: 'Reagendada' },
  { cod: 'cancelada_externamente', label: 'Cancelada externamente' },
  { cod: 'recusada_pelo_acolhido', label: 'Recusada pelo acolhido' },
  { cod: 'nao_realizada_saude', label: 'Não realizada — saúde' },
  { cod: 'nao_realizada_ausencia_profissional', label: 'Não realizada — ausência profissional' },
  { cod: 'nao_realizada_transporte', label: 'Não realizada — transporte' },
  { cod: 'nao_realizada_decisao_institucional', label: 'Não realizada — decisão institucional' },
  { cod: 'nao_aplicavel', label: 'Não aplicável' },
];

const TOM_SEVERIDADE: Record<string, string> = {
  normal: 'c-info', atencao: 'c-warn', critico: 'c-crit',
};
/* As categorias e os desenhos do dia moram em `categorias-do-dia.ts` (fase 210): o
   O dia, em ordem das unidades usa os mesmos. */
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR',
  { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

/** Cargos que podem registrar pelo colega (§8.2). Quem passa adiante vem na ação de cada linha (fase 393). */
const LIDERA = ['lider_diurno', 'lider_noturno_geral', 'coordenador', 'gestor_geral'];

/* alcance:urgente — quem cria atividade urgente. Conferido contra `alcance.ts`. */
const CRIA_URGENTE = ['lider_diurno', 'lider_noturno_geral', 'equipe_tecnica',
                      'coordenador'];
/** Quem DECIDE uma substituição — o mesmo alcance do servidor. */
export const DECIDE_SUB = ['lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador'];

/**
 * Um pedido de substituição (§8.3).
 *
 * DELEGAR e SUBSTITUIR não são a mesma coisa, e a tela não pode misturá-las:
 * delegar é de cima para baixo — o líder passa a atividade para outra pessoa;
 * o pedido de substituição nasce de QUEM VAI SAIR, e fica em aberto até
 * alguém decidir. Quem faltou não pede nada.
 */
interface Substituicao {
  id: string; atividade: string; horario: string;
  /** Só para quem decide e quem pediu (fase 330); para o resto do plantão vem nulo. */
  motivo: string | null;
  status: string; pedidoPor: string; substituto: string | null;
  decidiuNota: string | null; solicitadoEm: string;
  semEfeito: boolean; aviso?: string;
  /** Quem olha decide ESTE pedido (fase 392): o líder, só o da atividade do turno dele. */
  podeDecidir?: boolean;
  /** O pedido é de quem olha: outra pessoa decide (fase 397). */
  pedidoPorMim?: boolean;
}

/**
 * O PAINEL DA CASA — a visão dos 20 (§9).
 *
 * `GET /timeline/house-panel` existia desde a fase 3 e nunca teve tela. A linha
 * do dia responde "o que acontece agora"; esta responde a outra pergunta, que
 * é a da troca de turno e a da coordenação passando na casa: **"e a Alice,
 * como está?"** — vinte vezes, sem rolar uma cronologia inteira atrás do nome
 * de cada uma.
 *
 * ORDEM ALFABÉTICA, e nada mais. O servidor devolve assim, e a tela não
 * reordena: ordenar por pendências viraria uma lista das crianças "que dão
 * mais trabalho", com as mesmas no topo todo dia. Isso é ranking de acolhido, e
 * é proibido (§3.3). O número de pendências aparece na linha de cada uma, onde
 * é informação; numa ordenação, viraria juízo.
 */
interface PainelCasa {
  data: string;
  incompleta: boolean;
  fontesIndisponiveis: string[];
  coletivos: { titulo: string; horario: string; estado: string; severidade: string }[];
  acolhidos: {
    acolhidoId: string; nome: string; situacaoAtual: string;
    ultimoRegistro: { titulo: string; horario: string; estado: string } | null;
    proximaAtividade: { titulo: string; horario: string } | null;
    pendencias: number; alertaEssencial: string | null;
  }[];
}

export function Dia({ houseId, casaLabel, papel, irPara, alcanca = () => true, pessoa = '', meuNome = '' }: {
  houseId: string; casaLabel: string; papel: string;
  /** O nome de quem usa (fase 278): a linha da pessoa diz Você. */
  meuNome?: string;
  /** Quem está usando (fase 186): o "já li" da folha do plantão é por pessoa. */
  pessoa?: string;
  /** Leva a pessoa à tela que o evento aponta — ver `DESTINO` abaixo. */
  irPara: (aba: string) => void;
  /** Se o cargo alcança a tela (fase 186): a folha do plantão só oferece a porta que abre. */
  alcanca?: (aba: string) => boolean;
}) {
  const lidera = LIDERA.includes(papel);
  /* O Gestor Geral lê o Dia e não registra nele (fase 246, decisão de 25/10). */
  const soLe = papel === 'gestor_geral';
  const [dados, setDados] = useState<Resposta | null>(null);
  const [erro, setErro] = useState('');
  /* PENDENTES E TODA A ROTINA (fase 278, avaliação de 05/11): o Dia da Casa abre no
     que ainda espera alguém; Toda a rotina traz o feito, o passado e o que vem,
     por manhã, tarde e noite. O feito sai de Pendentes e continua no registro. */
  const [filtro, setFiltro] = useState<'pendentes' | 'minhas' | 'tudo' | 'os20'>('pendentes');
  const [parte, setParte] = useState<'dia' | 'manha' | 'tarde' | 'noite'>('dia');
  /** A atividade aberta em Ver detalhes, uma por vez. */
  const [detalhe, setDetalhe] = useState<string | null>(null);
  const [painel, setPainel] = useState<PainelCasa | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  /** Qual atividade está com as ações do líder abertas — uma por vez. */
  const [maisAcoes, setMaisAcoes] = useState<string | null>(null);
  const [excecao, setExcecao] = useState<Evento | null>(null);
  /* Os aniversários da semana (fase 98). */
  const [festas, setFestas] = useState<Aniversariante[]>([]);
  /*
   * A DOSE CONFIRMADA AQUI (0930 + decisão de 08/09/2026).
   *
   * O provedor de linha do tempo do módulo de medicamentos manda, desde a fase
   * 12, a ação `medication.confirm` — e esta tela não sabia o que fazer com
   * ela. O efeito era mudo e caro: a dose aparecia na linha do educador, como
   * a Fundação pediu, e SEM BOTÃO NENHUM. Ele via que havia remédio às 22h e
   * não tinha por onde confirmar: a tela de Saúde não está no alcance do cargo
   * dele. A dose era dada — a criança precisa dela — e ficava sem registro,
   * que é exatamente o que este sistema existe para não deixar acontecer.
   */
  const [dosando, setDosando] = useState<Dose | null>(null);
  const [erroDose, setErroDose] = useState('');
  const [delegando, setDelegando] = useState<Evento | null>(null);
  const [porOutro, setPorOutro] = useState<Evento | null>(null);
  const [aviso, setAviso] = useState('');
  /** "Não vou conseguir levar o Bruno na fono" — quem VAI SAIR pede (§8.3). */
  const [pedindoSub, setPedindoSub] = useState<Evento | null>(null);
  const [urgente, setUrgente] = useState(false);
  const [substituicoes, setSubstituicoes] = useState<Substituicao[]>([]);
  const [decidindo, setDecidindo] = useState<Substituicao | null>(null);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      // A visão dos 20 é outra rota, e não um filtro da linha: ela agrupa POR
      // CRIANÇA, e agrupar no navegador daria uma lista diferente da que o
      // servidor monta — com as pendências contadas de outro jeito.
      if (filtro === 'os20') {
        setPainel(await api<PainelCasa>(`/timeline/house-panel?houseId=${houseId}`));
        return;
      }
      const q = filtro === 'minhas' ? '&mode=minhas' : '';
      setDados(await api<Resposta>(`/timeline?houseId=${houseId}${q}`));
      // Falhar aqui não trava o dia: sem a lista de pedidos, a linha do tempo
      // continua servindo o turno.
      setSubstituicoes(await api<Substituicao[]>(
        `/activities/substitutions?houseId=${houseId}`).catch(() => []));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar o dia.');
    }
  }, [houseId, filtro]);

  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => {
    api<{ aniversariantes: Aniversariante[] }>(`/people/birthdays?houseId=${houseId}`)
      .then((r) => setFestas(r.aniversariantes))
      /* A festa não pode derrubar o Dia: se falhar, o turno continua. */
      .catch(() => setFestas([]));
  }, [houseId]);

  /**
   * "Pendentes" mostra o que ainda espera alguém, e o que foi feito sai da lista
   * sem sair do registro; "Toda a rotina" mostra o dia inteiro, com o feito em
   * verde, ou só a manhã, a tarde ou a noite (fase 278).
   */
  const eventos = useMemo(() => {
    const lista = juntarRefeicaoEChamada(dados?.eventos ?? []);
    if (filtro === 'pendentes') {
      return lista.filter((e) => ((!e.feito && !FINALIZADOS.has(e.state)) || chamadaPendente(e)) && eDoTrabalhoDoCargo(papel, e.kind))
        .sort((a, b) => a.at.localeCompare(b.at));
    }
    if (filtro === 'tudo' && parte !== 'dia') return lista.filter((e) => parteDoDia(e.at) === parte);
    return lista;
  }, [dados, filtro, parte, papel]);

  /* Onde entra o traço do AGORA: antes do primeiro evento que ainda vem. Sem
     evento depois de agora, ou sem nenhum antes, o traço não aparece. */
  const indiceDoAgora = useMemo(() => {
    const agora = Date.now();
    const i = eventos.findIndex((e) => new Date(e.at).getTime() > agora);
    return i > 0 ? i : -1;
  }, [eventos]);

  /*
   * "CONCLUÍ TUDO ATÉ AGORA" (fase 181, decisão de 30/09, §10 item 3): só as
   * atividades COLETIVAS pendentes até agora. Remédio e saúde nunca, e a
   * confirmação mostra o que vai ser marcado antes de marcar. O servidor decide
   * de novo (e tira também a urgente), e o ato fica registrado com o nome.
   */
  const [concluindo, setConcluindo] = useState(false);
  const coletivasAteAgora = useMemo(() => (dados?.eventos ?? []).filter((e) =>
    e.id.startsWith('activity:') && !e.personId
    && ['Agendada', 'Ciente', 'Em andamento', 'Sem confirmação'].includes(e.state)
    && !['medicamento', 'saude'].includes(e.kind)
    && new Date(e.at).getTime() <= Date.now()), [dados]);

  /** Ação que não pertence a uma linha da agenda: pedido e atividade urgente. */
  async function acaoSolta(fn: () => Promise<any>): Promise<boolean> {
    setErro(''); setAviso('');
    try {
      const r = await fn();
      if (r?.aviso) setAviso(r.aviso);
      await carregar();
      return true;
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível concluir.');
      return false;
    }
  }

  const emAberto = substituicoes.filter((s) => s.status === 'solicitada');
  const decididos = substituicoes.filter((s) => s.status !== 'solicitada').slice(0, 5);

  /* Devolve se deu certo: a folha do motivo só fecha quando gravou (fase 392). */
  async function acao(ev: Evento, fn: () => Promise<any>): Promise<boolean> {
    setOcupado(ev.id); setErro(''); setAviso('');
    try {
      const r = await fn();
      if (r?.aviso) setAviso(r.aviso);
      await carregar();
      return true;
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível registrar.');
      return false;
    } finally {
      setOcupado(null);
    }
  }

  const idDe = (ev: Evento) => ev.id.split(':')[1] ?? ev.id;
  const passaAdiante = (ev: Evento) => !!ev.actions?.some((a) => a.command === 'activity.delegate');

  /**
   * Abre a folha da dose a partir do evento da linha do tempo.
   *
   * O evento não é a dose: ele traz título, estado e severidade, e a folha
   * precisa do medicamento, da via, do horário previsto e — o que mais
   * importa — do ALERTA DE ALERGIA. Por isso a dose é buscada na grade do dia
   * pelo id do evento (`dose:<uuid>`), em vez de montada com o que a linha
   * mostra: uma folha com meia informação, na hora de dar remédio, é pior que
   * folha nenhuma.
   */
  async function abrirDose(ev: Evento) {
    setErroDose('');
    setOcupado(ev.id);
    try {
      const grade = await api<Dose[]>(
        `/medications?houseId=${houseId}&personId=${ev.personId ?? ''}`);
      const dose = grade.find((d) => d.id === idDe(ev));
      if (!dose) {
        setErroDose('Esta dose não está mais na grade de hoje. Recarregue o dia.');
        return;
      }
      setDosando(dose);
    } catch (e) {
      setErroDose(e instanceof Error ? e.message : 'Não foi possível abrir a dose.');
    } finally {
      setOcupado(null);
    }
  }

  /**
   * A ação que sobrevive à falta de sinal (§17.1).
   *
   * Igual à `acao`, com uma diferença: sem internet, o registro fica guardado
   * neste aparelho com o horário em que a atividade aconteceu, e a linha do
   * dia NÃO é recarregada — recarregar sem servidor apagaria da tela o que a
   * pessoa acabou de registrar, e ela registraria de novo.
   */
  async function acaoComFila(
    ev: Evento, path: string, init: RequestInit, offline: AoEnfileirar,
  ): Promise<boolean> {
    setOcupado(ev.id); setErro(''); setAviso('');
    try {
      const r = await apiOuFila<{ aviso?: string }>(path, init, offline);
      if (r.recusa) { setErro(r.recusa); return false; }
      if (r.enfileirada) {
        setAviso('Sem internet. O registro ficou guardado neste aparelho, com a hora de agora, e sobe quando a conexão voltar.');
        return true;
      }
      if (r.resposta?.aviso) setAviso(r.resposta.aviso);
      await carregar();
      return true;
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível registrar.');
      return false;
    } finally {
      setOcupado(null);
    }
  }

  const proximaFesta = festas.filter((f) => !f.ciente);

  /*
   * DEPOIS DAS 20H, O QUE PASSOU DA HORA SOBE (fase 330, revisão de cuidado de 01/12). Às
   * 23h49 a primeira tela mostrava os aniversários, os cartões e o Foi à aula?, e a dose das
   * 22h sem confirmação ficava abaixo da dobra. À noite, o que passou da hora e ainda espera
   * alguém vem primeiro, com um toque que leva à linha; o Foi à aula? desce para depois do dia.
   */
  const horaAqui = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  const noite = horaAqui >= 20 || horaAqui < 8;
  const passouDaHora = noite && dados
    ? juntarRefeicaoEChamada(dados.eventos).filter((e) => ((!e.feito && !FINALIZADOS.has(e.state)) || chamadaPendente(e)) && new Date(e.at).getTime() < Date.now()
        && (e.severity !== 'normal' || (!!e.chamada && e.chamada.severity !== 'normal')) && eDoTrabalhoDoCargo(papel, e.kind)).sort((a, b) => a.at.localeCompare(b.at))
    : [];
  const irParaALinha = (id: string) => {
    setFiltro('pendentes'); setParte('dia');
    window.setTimeout(() => {
      document.querySelector(`[data-ev="${id}"]`)?.scrollIntoView({
        block: 'center',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    }, 60);
  };

  return (
    <>
      {/* A capa primeiro (fase 399), e o que passou da hora logo embaixo dela. */}
      <div className="diahead">
        <div>
          <div className="eyebrow" style={{ margin: 0 }}>{casaLabel}</div>
          <h2>O Dia da Casa</h2>
        </div>
        {dados && filtro !== 'os20' && (
          <div className="resumo">
            <span className="pill c-info">{dados.resumo.total} no dia</span>
            {dados.resumo.criticos > 0 && (
              <span className="pill c-crit">{quantos(dados.resumo.criticos, 'crítico', 'críticos')}</span>
            )}
            {dados.resumo.atencao > 0 && (
              <span className="pill c-warn">{dados.resumo.atencao} em atenção</span>
            )}
          </div>
        )}
      </div>

      {passouDaHora.length > 0 && (
        /* O AVISO QUE ABRE (fase 377): à noite, fechado numa linha com quantos passaram da
           hora; um toque abre cada um, com a hora, o nome e o Ver na linha. */
        <AvisoQueAbre chave="passou-da-hora" tom="c-crit" quantos={passouDaHora.length}
                      titulo="Passou da hora e ainda espera alguém">
          {passouDaHora.slice(0, 5).map((e) => (
            <div key={e.id} className="row">
              <span className="grow"><b>{hhmm(e.at)}</b> {e.title}{e.personName ? `, ${e.personName}` : ''}</span>
              <button type="button" className="btn sm ghost" onClick={() => irParaALinha(e.id)}>Ver na linha</button>
            </div>
          ))}
          {passouDaHora.length > 5 && <div className="mutetxt">E mais {passouDaHora.length - 5} em Pendentes.</div>}
        </AvisoQueAbre>
      )}
      {/*
        * ANIVERSÁRIO NA SEMANA (fase 98, pedido do Marcelo).
        *
        * Fica no alto do Dia, e não numa tela própria: ele pediu justamente
        * para ninguém precisar ir procurar — "pra não ter que ler papel na
        * parede". Some quando a casa se dá por ciente, porque aviso que não
        * some ensina a ignorar aviso. Quem já está ciente continua na lista
        * de quem abre a semana, mas sem a faixa.
        */}
      {proximaFesta.length > 0 && (
        /* O AVISO QUE ABRE (fase 377): os aniversários da semana nascem fechados numa linha. */
        <AvisoQueAbre chave="aniversarios" tom="c-brand" quantos={proximaFesta.length}
                      titulo="Aniversário na semana">
          {proximaFesta.map((f) => (
            <div className="row" key={f.personId}>
              <span className="grow">
                <b className="ff">{f.nome}</b> faz {f.idadeQueFaz} anos <b>{f.quando}</b>.
              </span>
              {!soLe && <button className="btn sm ghost" onClick={async () => {
                await api(`/people/birthdays/${f.personId}/ack`, { method: 'POST', body: '{}' })
                  .catch(() => undefined);
                setFestas(await api<{ aniversariantes: Aniversariante[] }>(
                  `/people/birthdays?houseId=${houseId}`).then((r) => r.aniversariantes)
                  .catch(() => festas));
              }}>
                A casa está ciente
              </button>}
            </div>
          ))}
        </AvisoQueAbre>
      )}

      {/* O ROTEIRO DO TURNO (fase 316, decisão de 12/11): os quatro passos de todo plantão,
          com a situação de cada um e um toque para ir. Sai da própria linha do dia. */}
      {!soLe && dados && filtro !== 'os20' && (
        <RoteiroDoTurno eventos={dados.eventos} alcanca={alcanca} irPara={irPara}
          irParaADose={(id) => {
            setFiltro('pendentes'); setParte('dia');
            window.setTimeout(() => {
              document.querySelector(`[data-ev="${id}"]`)?.scrollIntoView({
                block: 'center',
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
              });
            }, 60);
          }} />
      )}

      {/*
        * O DIA EM DUAS COLUNAS (fase 387, escolhido pelo dono em 16/12).
        *
        * No computador largo, a linha do dia começava a quase 900 px do topo, embaixo de
        * cinco cartões de apoio esticados pela tela inteira. Lá, os cartões de apoio vão
        * para a coluna do lado (`dia-lado`) e a linha do dia fica na principal
        * (`dia-principal`), as duas a partir do alto. Abaixo de 1280 px os dois invólucros
        * não desenham caixa nenhuma (`display:contents`), e a ordem é a de sempre: os
        * cartões de apoio antes do filtro do dia. Cartão novo de apoio entra no `dia-lado`;
        * o que é da linha do dia, no `dia-principal`.
        */}
      <div className="dia-colunas">
      <div className="dia-lado">
      {/* O que mudou desde o último plantão (fase 186): antes do filtro do dia,
          porque é a primeira coisa que quem chega precisa saber. */}
      <OQueMudou pessoa={pessoa} papel={papel} houseId={houseId} irPara={irPara} alcanca={alcanca} />

      {/*
        * OS PEDIDOS DE SUBSTITUIÇÃO EM ABERTO, NO ALTO (fase 379, decidido pelo dono em 14/12:
        * *sobe os pedidos*). Ficavam depois da linha do dia, a uns 9 mil pixels no celular, e
        * quem decide é a coordenação. Aqui, logo depois do que mudou, num aviso que abre com
        * um toque. A atividade continua marcada na linha.
        */}
      {emAberto.length > 0 && (!TRABALHO_DO_CARGO[papel] || DECIDE_SUB.includes(papel)) && (
        <AvisoQueAbre chave="pedidos-de-substituicao" desenho="equipe" tom="c-warn" quantos={emAberto.length}
                      titulo="Pedidos de substituição esperando decisão">
          {emAberto.map((s) => (
            <div key={s.id}>
              <div className="row">
                <div className="grow">
                  <b className="ff">{s.atividade}</b>
                  <div className="mutetxt linhadois">
                    {hhmm(s.horario)} · pedido por {s.pedidoPor}
                  </div>
                </div>
                {DECIDE_SUB.includes(papel) && s.podeDecidir !== false && (
                  <button className="btn sec sm" onClick={() => setDecidindo(s)}>
                    Decidir
                  </button>
                )}
                {DECIDE_SUB.includes(papel) && s.podeDecidir === false && (
                  <span className="mutetxt">
                    {s.pedidoPorMim ? 'Você pediu, outra pessoa decide' : 'Decide o líder do outro turno'}
                  </span>
                )}
              </div>
              {s.motivo && <p style={{ margin: '6px 0 0' }}>{s.motivo}</p>}
              {/* O pedido ficou sem sentido enquanto esperava: o servidor diz isso, e a
                  tela mostra ANTES de a pessoa tentar decidir. */}
              {s.semEfeito && s.aviso && (
                <div className="notice c-mute" style={{ marginTop: 8 }}>{s.aviso}</div>
              )}
            </div>
          ))}
        </AvisoQueAbre>
      )}

      {/* A folha da noite (fase 357): os telefones e o que fazer, escritos pela casa. À noite,
          aberta logo aqui; de dia, numa linha, depois do Foi à aula. */}
      {noite && <FolhaDaNoite houseId={houseId} noite casaLabel={casaLabel} />}

      {/* Foi à aula? (fase 283): os vínculos com aula hoje, para o plantão marcar. À noite
          ele desce para depois do dia (fase 330). */}
      {!noite && <FoiAAula houseId={houseId} />}
      {!noite && <FolhaDaNoite houseId={houseId} noite={false} casaLabel={casaLabel} />}
      </div>

      <div className="dia-principal">
      <nav className="filtros" aria-label="Filtro do dia">
        {([['pendentes', 'Pendentes'], ['tudo', 'Toda a rotina'], ['minhas', 'Minhas'],
           ['os20', 'Por criança']] as const).map(([cod, label]) => (
          <button key={cod} className={filtro === cod ? 'on' : ''}
                  aria-pressed={filtro === cod} onClick={() => setFiltro(cod)}>
            {label}
          </button>
        ))}
      </nav>
      {filtro === 'pendentes' && TRABALHO_DO_CARGO[papel] && (
        <p className="mutetxt">Em Pendentes ficam o remédio e a saúde. A rotina inteira da casa está em Toda a rotina.</p>
      )}
      {filtro === 'tudo' && (
        <nav className="filtros" aria-label="Parte do dia">
          {([['dia', 'O dia inteiro'], ['manha', 'Manhã'], ['tarde', 'Tarde'], ['noite', 'Noite']] as const).map(([cod, label]) => (
            <button key={cod} className={parte === cod ? 'on' : ''}
                    aria-pressed={parte === cod} onClick={() => setParte(cod)}>
              {label}
            </button>
          ))}
        </nav>
      )}

      {!soLe && !TRABALHO_DO_CARGO[papel] && filtro !== 'os20' && coletivasAteAgora.length > 0 && !concluindo && (
        <button className="btn sec block" onClick={() => setConcluindo(true)}>
          Concluí as atividades coletivas até agora
        </button>
      )}
      {concluindo && (
        <div className="notice c-info stack" role="group" aria-label="Concluir as atividades coletivas">
          <div>
            Marcar como concluídas, com o seu nome, as atividades coletivas pendentes até agora:
          </div>
          <ul>{coletivasAteAgora.map((e) => <li key={e.id}>{e.title}</li>)}</ul>
          <div className="mutetxt">
            Remédio, saúde, atividade urgente e o que espera ciência continuam sendo registrados
            um por um, na linha do dia.
          </div>
          <div className="row">
            <button className="btn sm sec" onClick={() => setConcluindo(false)}>Cancelar</button>
            <button className="btn sm" onClick={async () => {
              if (await acaoSolta(() => api('/activities/complete-collective', {
                method: 'POST', body: JSON.stringify({ houseId }) }))) setConcluindo(false);
            }}>Concluir estas</button>
          </div>
        </div>
      )}
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {/* A recusa da dose fica separada do erro do dia: ela é a que a pessoa
          precisa LER — "só a Enfermagem administra", "dose sem sinal não se
          confirma" — e some quando ela abre a folha de novo. */}
      {erroDose && <div className="notice c-crit" role="alert">{erroDose}</div>}
      {aviso && <div className="notice c-ok" role="status">{aviso}</div>}

      {/* Transparência honesta: a tela diz quando está incompleta (§9). */}
      {filtro !== 'os20' && dados?.incompleta && (
        <div className="notice c-warn" role="status">
          Parte do dia não carregou ({dados.fontesIndisponiveis.join(', ')}). O que está
          aqui é verdadeiro; o que falta, falta — não confie nesta tela como lista completa
          até recarregar.
        </div>
      )}

      {filtro !== 'os20' && (
      <>
      {(() => {
        /* A legenda mostra só as categorias que o DIA tem. Uma legenda fixa de
           oito itens ensina a ignorá-la; uma que muda com o dia se lê. */
        const presentes = CATEGORIA.filter((c) => eventos.some((e) => categoriaDe(e.kind) === c));
        return presentes.length > 1 ? (
          <div className="legenda">
            {presentes.map((c) => (
              <span key={c.classe} className={`item ${c.classe}`}>
                <span className="ponto" aria-hidden="true" />
                {c.rotulo}
              </span>
            ))}
          </div>
        ) : null;
      })()}
      <ol className="linha">
        {eventos.map((ev, i) => (
          <Fragment key={ev.id}>
          {/* O AGORA (fase 198): o traço entre o que já passou e o que vem. É
              enfeite de orientação, para o olho achar o meio do dia; o leitor
              de tela já lê as horas, e por isso ele é escondido. */}
          {i === indiceDoAgora && (
            <li className="agora" aria-hidden="true"><span>agora · {hhmm(new Date().toISOString())}</span></li>
          )}
          <li data-ev={ev.id}
              className={`ev ${categoriaDe(ev.kind).classe} ${chamadaPendente(ev) ? '' : ev.feito ? 'feito feito-ok' : FINALIZADOS.has(ev.state) ? 'feito' : ''}`}>
            <div className="hora">{hhmm(ev.at)}</div>
            <div className="corpo">
              <div className="tit">
                <span className="ic"><Icone nome={ICONE[ev.kind] ?? 'ponto'} /></span>
                <b className="ff">{ev.title}</b>
              </div>
              {/* A categoria por EXTENSO. A borda colorida é o atalho; esta
                  linha é o que sobra na impressão em preto e branco. */}
              <div className="catrot">{categoriaDe(ev.kind).rotulo}</div>
              <div className="mutetxt com-cargo">
                {/* VOCÊ E COLETIVO (fase 278): o que é da pessoa que usa e o que é de quem
                    estiver no plantão, escrito na linha. */}
                {meuNome && ev.responsible === meuNome
                  ? <span className="pill c-info pill-voce">Você</span>
                  : !ev.responsible && <span className="pill c-mute pill-voce">{ev.personName ? 'Do plantão' : 'Coletivo'}</span>}{' '}
                {ev.personName ?? 'Casa toda'}{ev.responsible ? ' · ' : ''}
                {/* O círculo do cargo de quem é responsável (fase 172). O nome
                    continua escrito ao lado: o círculo é apoio, não substituto. */}
                {ev.responsibleCargo && <Cargo nome={ev.responsible} cargo={ev.responsibleCargo} tamanho="sm" />}
                {ev.responsible}
              </div>
              <div className="estado">
                {/* O FEITO EM VERDE (fase 273): a cor nunca sozinha; o visto e a palavra do
                    estado vão junto, para quem não distingue a cor e no tema do Rio Grande do
                    Sul, que tem o verde da bandeira na moldura. */}
                <span className={`pill ${ev.feito ? 'c-ok pill-feito' : TOM_SEVERIDADE[ev.severity]}`}>
                  {ev.feito && <Icone nome="conferido" tamanho={14} />}{ev.state}
                </span>
                {/* VER DETALHES (fase 278): o resumo do que já existe e a porta para o
                    registro de origem, sem copiar o registro para cá. Desde a 315 mora
                    na linha da situação: numa linha só dele, cada cartão ficava um botão
                    mais alto, e eram quinze cartões por dia. */}
                <button type="button" className="btn sm ghost ver-detalhes" aria-expanded={detalhe === ev.id}
                        onClick={() => setDetalhe(detalhe === ev.id ? null : ev.id)}>
                  {detalhe === ev.id ? 'Fechar os detalhes' : 'Ver detalhes'}
                </button>
              </div>
              {ev.note && <div className="mutetxt">{ev.note}</div>}
              {ev.chamada && (
                <div className="estado chamada-junta">
                  <span className="mutetxt">Chamada:</span>{' '}
                  <span className={`pill ${ev.chamada.feito ? 'c-ok pill-feito' : TOM_SEVERIDADE[ev.chamada.severity]}`}>
                    {ev.chamada.feito && <Icone nome="conferido" tamanho={14} />}{ev.chamada.state}
                  </span>
                  {!soLe && !ev.chamada.feito && (ev.chamada.actions ?? []).some((a) => a.command === 'check.open') && (
                    <button type="button" className="btn sm" onClick={() => {
                      pedirAChamada(ev.chamada!.id.slice(6)); irPara('chamada');
                    }}>Abrir chamada</button>
                  )}
                </div>
              )}

              {detalhe === ev.id && (
                <dl className="detalhes-do-dia">
                  <dt>Quando</dt><dd>{hhmm(ev.at)}, {categoriaDe(ev.kind).rotulo.toLowerCase()}</dd>
                  <dt>Situação</dt><dd>{ev.state}</dd>
                  <dt>Com quem</dt><dd>{ev.personName ?? 'A casa toda'}</dd>
                  <dt>Responsável</dt><dd>{ev.responsible ?? 'Quem estiver no plantão'}</dd>
                  {ev.note && <><dt>Anotação</dt><dd>{ev.note}</dd></>}
                  {ORIGEM[ev.kind] && alcanca(ORIGEM[ev.kind].aba) && (
                    <dd className="detalhes-origem">
                      <button type="button" className="btn sm sec" onClick={() => irPara(ORIGEM[ev.kind].aba)}>
                        {ORIGEM[ev.kind].rotulo}
                      </button>
                    </dd>
                  )}
                </dl>
              )}

              {!soLe && (ev.actions ?? []).length > 0 && (
                <div className="acoes">
                  {ev.actions!.some((a) => a.command === 'activity.acknowledge') && (
                    <button className="btn sm ghost" disabled={ocupado === ev.id}
                            onClick={() => acaoComFila(ev,
                              `/activities/${idDe(ev)}/acknowledge`, { method: 'POST', body: '{}' },
                              { kind: 'activity.acknowledge', houseId, payload: { activityId: idDe(ev) } })}>
                      Estou ciente
                    </button>
                  )}
                  {/*
                    * AS AÇÕES QUE LEVAM A OUTRA TELA.
                    *
                    * Quatro módulos mandam ação de navegação para a linha do
                    * tempo desde a fase 12 — "Abrir chamada", "Assinar minha
                    * passagem", "Ver ATA", "Abrir ocorrência" — e esta tela
                    * não sabia o que fazer com nenhuma delas. O evento
                    * aparecia com o estado certo, a cor certa e NENHUM botão:
                    * "Chamada aberta — 4/12 conferidos" e nada para tocar.
                    * Quem está de plantão lê isso como "o sistema mostra e
                    * não deixa fazer", e volta ao papel.
                    */}
                  {ev.actions!.map((a) => DESTINO[a.command] && (
                    <button key={a.command} className="btn sm"
                            onClick={() => {
                              if (a.command === 'check.open' && ev.id.startsWith('check:')) pedirAChamada(ev.id.slice(6));
                              irPara(DESTINO[a.command]);
                            }}>
                      {a.label}
                    </button>
                  ))}
                  {/* Pedir substituição: a mesma folha do "⋯", agora também
                      pela ação que o servidor manda. */}
                  {ev.actions!.some((a) => a.command === 'activity.substitution')
                    && maisAcoes !== ev.id && (
                    <button className="btn sm ghost" disabled={ocupado === ev.id}
                            onClick={() => setPedindoSub(ev)}>
                      Não vou conseguir
                    </button>
                  )}
                  {/* A dose: a mesma folha da tela de Saúde, com os mesmos
                      resultados e o mesmo alerta de alergia. */}
                  {ev.actions!.some((a) => a.command === 'medication.confirm') && (
                    <button className="btn sm" disabled={ocupado === ev.id}
                            onClick={() => abrirDose(ev)}>
                      Confirmar dose
                    </button>
                  )}
                  {ev.actions!.some((a) => a.command === 'activity.record') && (
                    <>
                      <button className="btn sm" disabled={ocupado === ev.id}
                              onClick={() => acaoComFila(ev,
                                `/activities/${idDe(ev)}/record`,
                                { method: 'POST', body: JSON.stringify({ estado: 'concluida_no_horario' }) },
                                { kind: 'activity.record', houseId,
                                  payload: { activityId: idDe(ev), estado: 'concluida_no_horario' } })}>
                        Concluí
                      </button>
                      <button className="btn sm ghost" disabled={ocupado === ev.id}
                              onClick={() => setExcecao(ev)}>
                        Não aconteceu
                      </button>
                      {/*
                        * AS AÇÕES DO LÍDER FICAM ATRÁS DE UM TOQUE.
                        *
                        * Registrar pelo colega e delegar são atos de quem
                        * conduz o turno, e não do plantão inteiro — mas ficavam
                        * lado a lado com "Concluí", com o mesmo tamanho. Numa
                        * tela de celular isso virava quatro botões iguais em
                        * três linhas por atividade: o cartão ficava mais alto
                        * que a própria atividade, e nenhum botão era o
                        * principal. Quem está com pressa toca no errado.
                        *
                        * O educador continua vendo dois botões. O líder vê os
                        * dois e um "⋯" que abre os dele.
                        *
                        * DELEGAR é o caminho de cima para baixo (§10), e é
                        * diferente de substituição: o pedido de substituição
                        * nasce de quem VAI SAIR; quem faltou não pede nada.
                        */}
                      {maisAcoes === ev.id && (
                        /* Pedir substituição é de QUALQUER pessoa do turno —
                           quem vai sair mais cedo é quem sabe que vai. */
                        <button className="btn sm ghost" disabled={ocupado === ev.id}
                                onClick={() => setPedindoSub(ev)}>
                          Não vou conseguir
                        </button>
                      )}
                      {!lidera && !passaAdiante(ev) && maisAcoes !== ev.id && (
                        <button className="btn sm ghost acoesmais" aria-expanded={false}
                                aria-label="Mais ações para esta atividade"
                                onClick={() => setMaisAcoes(ev.id)}>
                          ⋯
                        </button>
                      )}
                      {(lidera || passaAdiante(ev)) && (
                        maisAcoes === ev.id ? (
                          <>
                            {lidera && (
                              <button className="btn sm ghost" disabled={ocupado === ev.id}
                                      onClick={() => setPorOutro(ev)}>
                                Registrar pelo colega
                              </button>
                            )}
                            {passaAdiante(ev) && (
                              <button className="btn sm ghost" disabled={ocupado === ev.id}
                                      onClick={() => setDelegando(ev)}>
                                Passar para outra pessoa
                              </button>
                            )}
                          </>
                        ) : (
                          <button className="btn sm ghost acoesmais" aria-expanded={false}
                                  aria-label="Mais ações do líder para esta atividade"
                                  onClick={() => setMaisAcoes(ev.id)}>
                            ⋯
                          </button>
                        )
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </li>
          </Fragment>
        ))}
      </ol>
      </>
      )}

      {/*
        * A VISÃO DOS 20 (§9).
        *
        * Uma linha por criança, em ordem alfabética — a mesma ordem sempre.
        * Serve à troca de turno e a quem passa na casa: "e a Alice, como
        * está?", sem rolar a cronologia inteira atrás do nome de cada uma.
        *
        * O contador de pendências fica NA LINHA e não ORDENA a lista: ordenar
        * por pendência produziria, todo dia, a mesma lista de crianças no
        * topo — que é ranking de acolhido, e é proibido (§3.3).
        */}
      {filtro === 'os20' && (
        <>
          {painel?.incompleta && (
            <div className="notice c-warn" role="status">
              Parte do dia não carregou ({painel.fontesIndisponiveis.join(', ')}). O que está
              aqui é verdadeiro; o que falta, falta.
            </div>
          )}

          {!painel && !erro && <p className="mutetxt">Abrindo…</p>}

          {painel && painel.coletivos.length > 0 && (
            <>
              <div className="eyebrow">Da casa toda · {painel.coletivos.length}</div>
              <ul className="lista">
                {painel.coletivos.map((c, i) => (
                  <li key={i} className="row">
                    <span className="hora">{hhmm(c.horario)}</span>
                    <span className="grow"><b className="ff">{c.titulo}</b></span>
                    <span className={`pill ${TOM_SEVERIDADE[c.severidade] ?? 'c-info'}`}>
                      {c.estado}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {painel && (
            <>
              <div className="eyebrow">
                Por criança · {painel.acolhidos.length} · em ordem alfabética
              </div>
              {painel.acolhidos.length === 0 && (
                <p className="mutetxt">Nenhum registro individual hoje.</p>
              )}
              <div className="stack">
                {painel.acolhidos.map((a) => (
                  <article className="card stack" key={a.acolhidoId}>
                    <div className="row">
                      <b className="ff grow">{a.nome}</b>
                      {a.pendencias > 0 && (
                        <span className="pill c-crit">
                          {quantos(a.pendencias, 'pendência', 'pendências')}
                        </span>
                      )}
                    </div>

                    {/* O alerta essencial primeiro: é o que muda o que a
                        pessoa vai fazer nos próximos minutos. */}
                    {a.alertaEssencial && (
                      <div className="notice c-crit" role="alert"><Icone nome="alerta" /> {a.alertaEssencial}</div>
                    )}

                    <div className="mutetxt">{a.situacaoAtual}</div>

                    {a.ultimoRegistro && (
                      <div className="mutetxt">
                        Último: {hhmm(a.ultimoRegistro.horario)} · {a.ultimoRegistro.titulo}
                        {' · '}{a.ultimoRegistro.estado}
                      </div>
                    )}
                    {a.proximaAtividade ? (
                      <div className="mutetxt">
                        A seguir: {hhmm(a.proximaAtividade.horario)} · {a.proximaAtividade.titulo}
                      </div>
                    ) : (
                      <div className="mutetxt">Nada previsto até o fim do dia.</div>
                    )}
                  </article>
                ))}
              </div>
              <p className="mutetxt" style={{ marginTop: 12 }}>
                Esta lista não é ordenada por número de pendências, e não conta nada por
                educador. Ela responde "como está cada um agora" — não "quem dá mais
                trabalho".
              </p>
            </>
          )}
        </>
      )}

      {/*
        * O "SE NECESSÁRIO" (fase 132).
        *
        * Fica DEPOIS da linha do tempo e não dentro dela, e por uma razão: a
        * prescrição "quando necessário" NÃO É uma dose marcada. Pô-la na linha
        * faria a casa ver, todo dia, um remédio pendente que ninguém deve dar —
        * e tela cheia de pendência impossível é tela que a equipe aprende a não
        * olhar (é o mesmo argumento da dose da criança internada).
        *
        * E fica NO DIA, e não na tela de Saúde, porque quem dá a dose das 2h é o
        * educador — e o educador não alcança a tela de Saúde (§7).
        */}
      <SeNecessario houseId={houseId} papel={papel} />

      {/* Os pedidos já decididos ficam legíveis: quem pediu precisa poder ver
          a recusa e o motivo dela sem perguntar a ninguém. */}
      {decididos.length > 0 && (
        <>
          <div className="eyebrow">Substituições decididas hoje</div>
          <ul className="lista">
            {decididos.map((s) => (
              <li key={s.id} className="row">
                <div className="grow">
                  <b className="ff">{s.atividade}</b>
                  <div className="mutetxt linhadois">
                    pedido por {s.pedidoPor}
                    {s.substituto ? ` · assumida por ${s.substituto}` : ''}
                  </div>
                  {s.decidiuNota && <div className="mutetxt">{s.decidiuNota}</div>}
                </div>
                {/* `atribuida` é o valor do banco; "Assumida" é o que a casa diz. */}
                <span className={`pill ${s.status === 'atribuida' ? 'c-ok' : 'c-mute'}`}>
                  {s.status === 'atribuida' ? 'Assumida' : 'Recusada'}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* A ATIVIDADE URGENTE (§8.2): o que apareceu agora e não estava na
          agenda. Fica no fim porque é exceção, e exceção não abre a tela. */}
      {CRIA_URGENTE.includes(papel) && (
        <button data-acolhe-abre="" className="btn sec block" style={{ marginTop: 16 }} onClick={() => setUrgente(true)}>
          + Atividade urgente
        </button>
      )}

      {dados && eventos.length === 0 && (
        <div className="card">
          <p className="mutetxt" style={{ margin: 0 }}>
            {filtro === 'pendentes'
              ? 'Nada pendente agora. Toque em Toda a rotina para ver o dia inteiro, com o que já foi feito.'
              : filtro === 'tudo' && parte !== 'dia'
                ? 'Nada nesta parte do dia.'
              : filtro === 'minhas'
                ? 'Nada atribuído a você hoje. O que é do plantão aparece em Toda a rotina.'
                : 'O dia ainda não foi gerado. Fale com o Líder Diurno.'}
          </p>
        </div>
      )}

      {porOutro && (
        <FolhaPorOutro
          evento={porOutro}
          houseId={houseId}
          onFechar={() => setPorOutro(null)}
          onRegistrar={async (realizadoPor, motivo) => {
            const ev = porOutro;
            const ok = await acao(ev, () => api(`/activities/${idDe(ev)}/record`, {
              method: 'POST',
              body: JSON.stringify({
                estado: 'concluida_no_horario',
                realizadoPor, motivoRegistroPorOutro: motivo,
              }),
            }));
            if (ok) setPorOutro(null);
          }}
        />
      )}

      {pedindoSub && (
        <FolhaDoMotivo
          titulo={`Não vou conseguir · ${pedindoSub.title}`}
          explicacao={'O pedido fica EM ABERTO até o líder do turno, a equipe técnica ou a '
            + 'coordenação decidir — e a atividade continua na linha do dia, marcada como '
            + 'aguardando substituição. Ninguém é dado como substituído sozinho.'}
          rotulo="Por que você não vai conseguir"
          exemplo="Ex.: preciso sair às 16h para uma consulta; a fono do Bruno é às 15h e volto tarde."
          botao="Pedir substituição"
          onFechar={() => setPedindoSub(null)}
          onEnviar={async (motivo) => {
            const ev = pedindoSub;
            const ok = await acao(ev, () => api(`/activities/${idDe(ev)}/substitution`, {
              method: 'POST', body: JSON.stringify({ motivo }) }));
            if (ok) setPedindoSub(null);
          }} />
      )}

      {decidindo && (
        <FolhaDecidirSub
          pedido={decidindo} houseId={houseId}
          onFechar={() => setDecidindo(null)}
          onAssumir={async (substitutoId, nota) => {
            const p = decidindo;
            /* A folha só fecha quando gravou (fase 392): a recusa não apaga a nota. */
            if (await acaoSolta(() => api(`/activities/substitutions/${p.id}/assign`, {
              method: 'POST', body: JSON.stringify({ substitutoId, nota }) }))) setDecidindo(null);
          }}
          onRecusar={async (motivo) => {
            const p = decidindo;
            /* A folha só fecha quando gravou (fase 392): a recusa não apaga a nota. */
            if (await acaoSolta(() => api(`/activities/substitutions/${p.id}/decline`, {
              method: 'POST', body: JSON.stringify({ motivo }) }))) setDecidindo(null);
          }} />
      )}

      {urgente && (
        <FolhaUrgente
          houseId={houseId}
          onFechar={() => setUrgente(false)}
          onCriar={async (dados) => {
            /* A folha só fecha quando gravou (fase 393): a recusa não apaga o que foi escrito. */
            if (await acaoSolta(() => api('/activities/urgent', {
              method: 'POST', body: JSON.stringify({ houseId, ...dados }) }))) setUrgente(false);
          }} />
      )}

      {delegando && (
        <FolhaDelegar
          evento={delegando}
          houseId={houseId}
          onFechar={() => setDelegando(null)}
          onDelegar={async (paraId, motivo) => {
            const ev = delegando;
            const ok = await acao(ev, () => api(`/activities/${idDe(ev)}/delegate`, {
              method: 'POST', body: JSON.stringify({ paraId, motivo }),
            }));
            if (ok) setDelegando(null);
          }} />
      )}

      {excecao && (
        <FolhaExcecao
          evento={excecao}
          onFechar={() => setExcecao(null)}
          onRegistrar={async (estado, nota) => {
            const ev = excecao;
            const ok = await acaoComFila(ev,
              `/activities/${idDe(ev)}/record`,
              { method: 'POST', body: JSON.stringify({ estado, nota }) },
              { kind: 'activity.record', houseId, payload: { activityId: idDe(ev), estado, nota } });
            if (ok) setExcecao(null);
          }}
        />
      )}

      {/*
        * A DOSE, NA LINHA DO TEMPO.
        *
        * Sem fila offline, e isso é regra do servidor desde a 0930: dose não
        * se confirma sem sinal, em aparelho nenhum. Guardar a confirmação no
        * celular devolveria a mesma dose confirmada duas vezes por duas
        * pessoas que não se enxergam — e as duas só descobririam horas depois.
        */}
      {dosando && (
        <FolhaDose
          dose={dosando}
          onFechar={() => setDosando(null)}
          onConfirmar={async (estado, nota) => {
            const id = dosando.id;
            setErroDose('');
            setOcupado(`dose:${id}`);
            try {
              const r = await api<{ aviso?: string }>(`/medications/doses/${id}/confirm`, {
                method: 'POST', body: JSON.stringify({ estado, nota }),
              });
              /* A folha só fecha quando gravou (fase 393): a recusa não apaga a observação. */
              setDosando(null);
              if (r?.aviso) setAviso(r.aviso);
              await carregar();
            } catch (e) {
              setErroDose(e instanceof Error ? e.message : 'Não foi possível confirmar a dose.');
            } finally {
              setOcupado(null);
            }
          }}
        />
      )}
      {noite && <FoiAAula houseId={houseId} />}
      </div>
      </div>
    </>
  );
}

/**
 * Registrar pelo colega (§8.2).
 *
 * A tela existe porque o caso é real: a atividade aconteceu, o aparelho da
 * casa não pegou e o educador não usa o próprio celular. Sem isto, o buraco no
 * histórico — que é pior do que qualquer registro imperfeito, porque é o que
 * ninguém sabe explicar meses depois.
 *
 * O que ela NÃO faz: assinar no lugar de alguém. Os dois nomes ficam, e o
 * aviso na própria folha diz isso antes de a pessoa confirmar — quem registra
 * precisa saber que o nome dele vai junto.
 */
function FolhaPorOutro({ evento, houseId, onFechar, onRegistrar }: {
  evento: Evento;
  houseId: string;
  onFechar: () => void;
  onRegistrar: (realizadoPor: string, motivo: string) => void;
}) {
  const [equipe, setEquipe] = useState<{ id: string; nome: string }[]>([]);
  /* A lista da equipe que não chegou deixava o Escolha… vazio sem frase (fase 320). */
  const [equipeFalhou, setEquipeFalhou] = useState(false);
  const [quem, setQuem] = useState('');
  const [motivo, setMotivo] = useState('');
  const pode = quem !== '' && motivo.trim().length >= 5;

  useEffect(() => {
    // A rota devolve `{equipe}` na agenda e lista simples em outros pontos;
    // aceitar os dois formatos evita que a folha fique vazia por um detalhe
    // de contrato — e uma folha vazia às 23h é a folha que ninguém usa.
    api<any>(`/activities/agenda/staff?houseId=${houseId}`)
      .then((r) => { setEquipe(Array.isArray(r) ? r : (r?.equipe ?? [])); setEquipeFalhou(false); })
      .catch(() => { setEquipe([]); setEquipeFalhou(true); });
  }, [houseId]);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-por"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-por">Quem realizou?</h3>
        <p className="mutetxt">{evento.title} · {hhmm(evento.at)} · {evento.personName ?? 'Casa toda'}</p>

        <label className="f" htmlFor="quem">A pessoa que realizou a atividade</label>
        <select id="quem" value={quem} onChange={(e) => setQuem(e.target.value)}>
          <option value="">Escolha…</option>
          {equipe.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>

        <label className="f" htmlFor="motivo">
          Por que você está registrando no lugar dela <small>— o fato, não a justificativa</small>
        </label>
        <textarea id="motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: o aparelho da casa ficou sem sinal e ela não tem acesso pelo celular." />

        <div className="notice c-info" role="status">
          A atividade vai mostrar os <strong>dois nomes</strong>: quem realizou e você, que
          registrou, com este motivo. Ninguém assina no lugar de ninguém.
        </div>

        {equipeFalhou && (
          <div className="notice c-warn" role="status">
            Não consegui carregar a equipe da casa. Feche a folha e abra de novo; se continuar, confira a internet.
          </div>
        )}
        <OQueFalta itens={[
          !quem && 'escolher quem realizou',
          motivo.trim().length < 5 && 'escrever por que você está registrando, com pelo menos 5 letras',
        ]} />
        <div className="row rodape">
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!pode}
                  onClick={() => onRegistrar(quem, motivo.trim())}>
            Registrar
          </button>
        </div>
      </div>
    </div>
  );
}

/* A lista mora num lugar só (fase 333): a Acolhe+AI responde ao "o que está pendente" com ela. */
const FINALIZADOS = FINALIZADOS_DO_DIA;

/**
 * A folha da exceção.
 *
 * Duas exigências que não são burocracia: a opção diz O QUE aconteceu, e o
 * texto diz o FATO. "Recusada pelo acolhido" sem contexto vira, no relatório
 * de daqui a três meses, uma característica da criança — e não era isso que
 * o educador quis dizer às 19h de uma terça.
 */
function FolhaExcecao({ evento, onFechar, onRegistrar }: {
  evento: Evento;
  onFechar: () => void;
  onRegistrar: (estado: string, nota: string) => void;
}) {
  const [estado, setEstado] = useState('');
  const [nota, setNota] = useState('');
  const podeRegistrar = estado !== '' && nota.trim().length >= 5;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-exc"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-exc">O que aconteceu?</h3>
        <p className="mutetxt">{evento.title} · {hhmm(evento.at)} · {evento.personName ?? 'Casa toda'}</p>

        <div className="opts">
          {EXCECOES.map((x) => (
            <button key={x.cod} type="button" className={`opt c-warn`}
                    aria-pressed={estado === x.cod} onClick={() => setEstado(x.cod)}>
              {x.label}
            </button>
          ))}
        </div>

        <label className="f" htmlFor="nota">
          O fato <small>— o que aconteceu, sem rótulo sobre a pessoa</small>
        </label>
        <textarea id="nota" value={nota} onChange={(e) => setNota(e.target.value)}
                  placeholder="Ex.: o transporte não chegou até as 14h30; a clínica remarcou para sexta." />

        <OQueFalta itens={[
          !estado && 'escolher o que aconteceu',
          nota.trim().length < 5 && 'escrever o fato, com pelo menos 5 letras',
        ]} />
        <div className="row rodape">
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!podeRegistrar}
                  onClick={() => onRegistrar(estado, nota.trim())}>
            Registrar
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * PASSAR A ATIVIDADE PARA OUTRA PESSOA (§10).
 *
 * Delegar não é substituir. A substituição nasce de quem VAI SAIR e pede;
 * quem faltou não pede nada, e é aí que a atividade some. Delegar é o caminho
 * de cima para baixo: o líder passa adiante, com motivo, sem apagar a
 * designação anterior — e a atividade volta a AGUARDAR CIÊNCIA, porque
 * designado não é o mesmo que avisado.
 */
function FolhaDelegar({ evento, houseId, onFechar, onDelegar }: {
  evento: Evento; houseId: string;
  onFechar: () => void; onDelegar: (paraId: string, motivo: string) => void;
}) {
  const [equipe, setEquipe] = useState<{ id: string; nome: string }[]>([]);
  /* A lista da equipe que não chegou deixava o Escolha… vazio sem frase (fase 320). */
  const [equipeFalhou, setEquipeFalhou] = useState(false);
  const [quem, setQuem] = useState('');
  const [motivo, setMotivo] = useState('');
  const pode = quem !== '' && motivo.trim().length >= 5;

  useEffect(() => {
    api<any>(`/activities/agenda/staff?houseId=${houseId}`)
      .then((r) => { setEquipe(Array.isArray(r) ? r : (r?.equipe ?? [])); setEquipeFalhou(false); })
      .catch(() => { setEquipe([]); setEquipeFalhou(true); });
  }, [houseId]);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-del"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-del">Passar para outra pessoa</h3>
        <p className="mutetxt">
          {evento.title} · {hhmm(evento.at)} · {evento.personName ?? 'Casa toda'}
        </p>
        <div className="notice c-info">
          A designação anterior <b>não é apagada</b>, e a atividade volta a aguardar
          ciência: quem recebe precisa dizer que soube.
        </div>

        <label className="f" htmlFor="del-quem">Quem assume</label>
        <select id="del-quem" value={quem} onChange={(e) => setQuem(e.target.value)}>
          <option value="">Escolha…</option>
          {equipe.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>

        <label className="f" htmlFor="del-motivo">
          Motivo <small>— quem recebe vai ler, e fica no histórico</small>
        </label>
        <textarea id="del-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: Mário foi acompanhar a Lara na consulta; Joana assume o reforço." />

        {equipeFalhou && (
          <div className="notice c-warn" role="status">
            Não consegui carregar a equipe da casa. Feche a folha e abra de novo; se continuar, confira a internet.
          </div>
        )}
        <OQueFalta itens={[
          !quem && 'escolher quem assume',
          motivo.trim().length < 5 && 'escrever o motivo, com pelo menos 5 letras',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode} onClick={() => onDelegar(quem, motivo.trim())}>
            Passar adiante
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * FOLHA DA DECISÃO — assumir ou recusar um pedido.
 *
 * Recusar EXIGE motivo, e o servidor avisa quem pediu. É o que substitui o
 * recado no corredor: a pessoa que ia sair mais cedo precisa saber, antes de
 * sair, que ninguém vai cobrir — e precisa saber por quê.
 */
export function FolhaDecidirSub({ pedido, houseId, onFechar, onAssumir, onRecusar }: {
  pedido: { id: string; atividade: string; motivo: string | null; pedidoPor: string; semEfeito: boolean };
  houseId: string; onFechar: () => void;
  onAssumir: (substitutoId: string, nota?: string) => void;
  onRecusar: (motivo: string) => void;
}) {
  const [equipe, setEquipe] = useState<{ id: string; nome: string; cargo: string }[]>([]);
  const [equipeFalhou, setEquipeFalhou] = useState(false);
  const [quem, setQuem] = useState('');
  const [nota, setNota] = useState('');
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState('');

  useEffect(() => {
    api<any>(`/activities/agenda/staff?houseId=${houseId}`)
      .then((r) => { setEquipe(Array.isArray(r) ? r : (r?.equipe ?? [])); setEquipeFalhou(false); })
      .catch(() => { setEquipe([]); setEquipeFalhou(true); });
  }, [houseId]);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-dec"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <div className="row">
          <h3 id="t-dec" className="grow">{pedido.atividade}</h3>
          {/* A folha nascia sem Fechar (fase 320): quem só queria ler o pedido
              tinha de decidir ou tocar fora dela. */}
          <button type="button" className="btn sm ghost" onClick={onFechar}>Fechar</button>
        </div>
        <div className="bloco">
          <small>O que {pedido.pedidoPor} escreveu</small>
          {pedido.motivo}
        </div>

        {pedido.semEfeito && (
          <div className="notice c-warn">
            A atividade já foi encerrada enquanto o pedido esperava. Como ela já aconteceu,
            recuse o pedido escrevendo o motivo.
          </div>
        )}

        {!recusando ? (
          <>
            <label className="f" htmlFor="dec-quem">Quem assume</label>
            <select id="dec-quem" value={quem} onChange={(e) => setQuem(e.target.value)}>
              <option value="">Escolha…</option>
              {equipe.map((p) => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </select>
            <label className="f" htmlFor="dec-nota">Observação <small>— opcional</small></label>
            <input id="dec-nota" value={nota} onChange={(e) => setNota(e.target.value)}
                   placeholder="Ex.: combinei com a Joana; ela já leva a Alice na mesma clínica." />
            <p className="mutetxt">
              Quem assume recebe o aviso e toma ciência na própria conta.
            </p>
            {equipeFalhou && (
              <div className="notice c-warn" role="status">
                Não consegui carregar a equipe da casa. Feche a folha e abra de novo; se continuar, confira a internet.
              </div>
            )}
            <OQueFalta itens={[!quem && 'escolher quem assume, ou tocar em Não vai ter substituto']} />
            <div className="row rodape">
              <button className="btn sec grow" onClick={() => setRecusando(true)}>
                Não vai ter substituto
              </button>
              <button className="btn grow" disabled={!quem}
                      onClick={() => onAssumir(quem, nota.trim() || undefined)}>
                Passar para esta pessoa
              </button>
            </div>
          </>
        ) : (
          <>
            <label className="f" htmlFor="dec-mot">
              Por que não vai ter substituto <small>— quem pediu vai ler</small>
            </label>
            <textarea id="dec-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                      placeholder="Ex.: não há outra pessoa na escala hoje; a consulta será remarcada pela técnica." />
            <OQueFalta itens={[motivo.trim().length < 10 && 'escrever o motivo, com pelo menos 10 letras']} />
            <div className="row rodape">
              <button className="btn sec grow" onClick={() => setRecusando(false)}>Voltar</button>
              <button className="btn grow" disabled={motivo.trim().length < 10}
                      onClick={() => onRecusar(motivo.trim())}>
                Recusar, com este motivo
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * FOLHA DA ATIVIDADE URGENTE (§8.2).
 *
 * O que apareceu agora e não estava na agenda: a consulta que foi encaixada, a
 * ida ao Conselho, a visita que remarcou. Ela é PONTUAL — não muda a rotina da
 * casa, e a tela diz isso, porque é a confusão mais fácil de fazer: quem quer
 * mudar o horário da janta para sempre precisa da tela da Rotina.
 */
function FolhaUrgente({ houseId, onFechar, onCriar }: {
  houseId: string; onFechar: () => void;
  onCriar: (d: { title: string; scheduledAt: string; reason: string;
                 personId?: string; instructions?: string }) => void;
}) {
  const [titulo, setTitulo] = useState('');
  const [quando, setQuando] = useState('');
  const [motivo, setMotivo] = useState('');
  const [pessoa, setPessoa] = useState('');
  const [instrucoes, setInstrucoes] = useState('');
  const [acolhidos, setAcolhidos] = useState<{ id: string; nome: string }[]>([]);

  useEffect(() => {
    api<{ id: string; nome: string }[]>(`/people?houseId=${houseId}`)
      .then(setAcolhidos).catch(() => setAcolhidos([]));
  }, [houseId]);

  const pode = titulo.trim().length >= 3 && quando !== '' && motivo.trim().length >= 10;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-urg"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-urg">Atividade urgente</h3>
        <div className="notice c-info">
          Isto é <b>pontual</b>: entra no dia e na hora escolhidos, com autoria e motivo, e <b>não altera a
          rotina da casa</b>. Para mudar o horário de sempre, o caminho é a tela da Rotina — e
          lá a mudança abre versão nova.
        </div>

        <label className="f" htmlFor="urg-tit">O que é</label>
        <input id="urg-tit" value={titulo} onChange={(e) => setTitulo(e.target.value)}
               placeholder="Ex.: Consulta encaixada na UBS" />

        <label className="f" htmlFor="urg-quando">Quando</label>
        <input id="urg-quando" type="datetime-local" value={quando}
               onChange={(e) => setQuando(e.target.value)} />

        <label className="f" htmlFor="urg-quem">
          De quem <small>— em branco, é da casa toda</small>
        </label>
        <select id="urg-quem" value={pessoa} onChange={(e) => setPessoa(e.target.value)}>
          <option value="">Da casa toda</option>
          {acolhidos.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
        </select>

        <label className="f" htmlFor="urg-mot">
          Por que ela é urgente <small>— fica registrado com o seu nome</small>
        </label>
        <textarea id="urg-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: a UBS ligou agora oferecendo a vaga que estava na fila desde março." />

        <label className="f" htmlFor="urg-ins">
          Como se faz <small>— opcional, e é o que evita a pergunta no meio do turno</small>
        </label>
        <textarea id="urg-ins" value={instrucoes} onChange={(e) => setInstrucoes(e.target.value)}
                  placeholder="Ex.: levar a carteirinha e a caderneta de vacinação; a van sai às 13h30." />

        <OQueFalta itens={[
          titulo.trim().length < 3 && 'dizer o que é, com pelo menos 3 letras',
          !quando && 'escolher o dia e a hora',
          motivo.trim().length < 10 && 'escrever por que ela é urgente, com pelo menos 10 letras',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode} onClick={() => onCriar({
            title: titulo.trim(), scheduledAt: isoDoCampo(quando),
            reason: motivo.trim(), personId: pessoa || undefined,
            instructions: instrucoes.trim() || undefined,
          })}>
            Registrar atividade urgente
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* O "SE NECESSÁRIO" (fase 132).                                              */
/* -------------------------------------------------------------------------- */

interface PrnDisponivel {
  prescricaoId: string;
  acolhido: { id: string; nome: string };
  medicamento: string; dose: string; via: string;
  condicao: string | null;
  soEnfermagem: boolean; motivoSoEnfermagem: string | null;
  vezesHoje: number;
}
interface PrnDada {
  doseId: string; prescricaoId: string; acolhido: string;
  medicamento: string; dose: string; hora: string;
  motivo: string; desfecho: string | null; quemDeu: string | null;
}

/**
 * A MEDICAÇÃO "QUANDO NECESSÁRIO", REGISTRADA POR QUEM DÁ (1390).
 *
 * Esta é a dose que o educador dá às 2h da manhã, sozinho, quando a criança
 * acorda com febre — e que até a fase 132 era dada e **não ficava em lugar
 * nenhum**: a prescrição "quando necessário" não tem horário, então não gera
 * dose, e a única porta de confirmação exigia uma dose que já existisse.
 *
 * O bloco é um só e mostra as duas metades da mesma pergunta:
 *
 *  * **o que se pode dar** — com a condição escrita pela Enfermagem na frente
 *    de quem decide ("se a febre passar de 38°C"), porque quem decide de
 *    madrugada não vai a outra tela conferir;
 *  * **o que já foi dado hoje** — com o motivo e o nome de quem deu. É o número
 *    que faz alguém parar antes da terceira dose da mesma noite, e é o registro
 *    de que a Enfermagem precisa às 9h para decidir se aquilo vira prescrição.
 *
 * O desfecho ("o que aconteceu depois") **não tem prazo e não gera pendência** —
 * é a correção que a Fundação fez em 16/09 sobre o relato da convivência.
 * Cobrança com prazo sobre quem cuidou da criança de madrugada tem uma só forma
 * de ser baixada, e não é a boa.
 */
/** Quem dá remédio, a mesma lista do `app_can_administer` (fase 246: a técnica e a
 *  coordenação viam o botão e o servidor recusava). */
const DA_REMEDIO = ['enfermagem', 'educador', 'lider_diurno'];

function SeNecessario({ houseId, papel }: { houseId: string; papel: string }) {
  const [disponiveis, setDisponiveis] = useState<PrnDisponivel[]>([]);
  const [dadasHoje, setDadasHoje] = useState<PrnDada[]>([]);
  const [dando, setDando] = useState<PrnDisponivel | null>(null);
  const [contando, setContando] = useState<PrnDada | null>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  const carregar = useCallback(async () => {
    try {
      const r = await api<{ disponiveis: PrnDisponivel[]; dadasHoje: PrnDada[] }>(
        `/medications/prn?houseId=${houseId}`);
      setDisponiveis(r.disponiveis); setDadasHoje(r.dadasHoje);
    } catch {
      /* Sem a lista, o resto do Dia continua servindo o turno. */
      setDisponiveis([]); setDadasHoje([]);
    }
  }, [houseId]);
  useEffect(() => { carregar(); }, [carregar]);

  /* Casa sem prescrição "quando necessário" não vê bloco vazio: o Dia é a tela
     mais usada do sistema, e espaço gasto aqui é rolagem no meio do turno. */
  if (disponiveis.length === 0 && dadasHoje.length === 0) return null;

  async function registrar(p: PrnDisponivel, dados: { motivo: string; quando?: string; nota?: string }) {
    setErro(''); setAviso('');
    try {
      const r = await api<{ aviso?: string }>(
        `/medications/prescriptions/${p.prescricaoId}/prn`,
        { method: 'POST', body: JSON.stringify(dados) });
      setDando(null);
      if (r?.aviso) setAviso(r.aviso);
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível registrar a dose.');
    }
  }

  async function contar(d: PrnDada, desfecho: string) {
    setErro(''); setAviso('');
    try {
      const r = await api<{ aviso?: string }>(`/medications/doses/${d.doseId}/prn-outcome`,
        { method: 'POST', body: JSON.stringify({ desfecho }) });
      setContando(null);
      if (r?.aviso) setAviso(r.aviso);
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível registrar o desfecho.');
    }
  }

  return (
    <>
      <div className="eyebrow">Se necessário · {disponiveis.length}</div>
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {aviso && <div className="notice c-ok" role="status">{aviso}</div>}

      <div className="stack">
        {disponiveis.map((p) => (
          <article className="card" key={p.prescricaoId}>
            <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
              <div>
                <strong>{p.acolhido.nome}</strong>
                <div className="mutetxt">{p.medicamento} · {p.dose} · {p.via}</div>
              </div>
              {/* Contagem, não julgamento: o número diz quantas vezes foi preciso,
                  e é da Enfermagem a leitura do que isso significa. */}
              {p.vezesHoje > 0 && (
                <span className="pill c-info">
                  {p.vezesHoje === 1 ? 'dada 1× hoje' : `dada ${p.vezesHoje}× hoje`}
                </span>
              )}
            </div>

            {p.condicao && (
              <p style={{ margin: '8px 0 0' }}>
                <span className="mutetxt">Só se: </span>{p.condicao}
              </p>
            )}
            {p.soEnfermagem && (
              <p style={{ margin: '8px 0 0' }}>
                <span className="pill c-warn">Só a Enfermagem administra</span>
                {p.motivoSoEnfermagem && <span className="mutetxt"> — {p.motivoSoEnfermagem}</span>}
              </p>
            )}

            {DA_REMEDIO.includes(papel) ? (
              <div className="row" style={{ marginTop: 12 }}>
                <button type="button" className="btn grow" onClick={() => setDando(p)}>
                  Registrar que foi dado
                </button>
              </div>
            ) : (
              <p className="mutetxt" style={{ margin: '8px 0 0' }}>
                Quem registra é quem deu: a Enfermagem ou o educador de plantão.
              </p>
            )}
          </article>
        ))}
      </div>

      {dadasHoje.length > 0 && (
        <>
          <div className="eyebrow">Dadas hoje · {dadasHoje.length}</div>
          <div className="stack">
            {dadasHoje.map((d) => (
              <article className="card" key={d.doseId}>
                <div>
                  <strong>{d.hora} · {d.acolhido}</strong>
                  <div className="mutetxt">
                    {d.medicamento} · {d.dose}{d.quemDeu ? ` · por ${d.quemDeu}` : ''}
                  </div>
                </div>
                <p style={{ margin: '8px 0 0' }}>
                  <span className="mutetxt">Motivo: </span>{d.motivo}
                </p>
                {d.desfecho ? (
                  <p style={{ margin: '8px 0 0' }}>
                    <span className="mutetxt">Depois: </span>{d.desfecho}
                  </p>
                ) : (
                  <div className="row" style={{ marginTop: 12 }}>
                    <button type="button" className="btn sec grow" onClick={() => setContando(d)}>
                      Escrever o que aconteceu depois
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
          {dadasHoje.some((d) => !d.desfecho) && (
            /* Dito em palavra, e não em cor: não é pendência, e a tela não deve
               deixar dúvida sobre isso para quem vai dormir depois do plantão. */
            <p className="mutetxt">
              O que aconteceu depois pode ser escrito quando se souber. Não há prazo,
              e ninguém vai cobrar.
            </p>
          )}
        </>
      )}

      {dando && (
        <FolhaSeNecessario prescricao={dando} onFechar={() => setDando(null)}
                           onRegistrar={(dados) => registrar(dando, dados)} />
      )}
      {contando && (
        <FolhaDesfecho dose={contando} onFechar={() => setContando(null)}
                       onRegistrar={(t) => contar(contando, t)} />
      )}
    </>
  );
}

/**
 * A FOLHA DE REGISTRO DA DOSE "QUANDO NECESSÁRIO".
 *
 * O motivo é obrigatório com dez caracteres, o mesmo piso do relato (0300), e
 * ele existe porque *"febre"* não diz à Enfermagem das 9h o que ela precisa
 * saber. A condição da prescrição fica visível enquanto se escreve: quem decide
 * às 2h precisa dela na frente.
 */
function FolhaSeNecessario({ prescricao, onFechar, onRegistrar }: {
  prescricao: PrnDisponivel;
  onFechar: () => void;
  onRegistrar: (dados: { motivo: string; quando?: string; nota?: string }) => void;
}) {
  const [motivo, setMotivo] = useState('');
  const [hora, setHora] = useState('');
  const [nota, setNota] = useState('');
  const pode = motivo.trim().length >= 10;

  /**
   * A HORA, quando não é agora — e a virada da meia-noite.
   *
   * O plantão noturno atravessa o dia: quem registra às 00h30 a dose que deu às
   * 23h50 está falando de ANTES, não de daqui a 23 horas. Por isso, hora que
   * cairia no futuro é lida como a de ontem — e o servidor recusa futuro de
   * qualquer forma, porque dose que "será dada" não é dose dada.
   */
  function quandoISO(): string | undefined {
    if (!hora) return undefined;
    const [h, m] = hora.split(':').map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1);
    return d.toISOString();
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-prn"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-prn">Registrar {prescricao.medicamento}</h3>
        <p className="mutetxt">
          {prescricao.acolhido.nome} · {prescricao.dose} · {prescricao.via}
        </p>
        {prescricao.condicao && (
          <p><span className="mutetxt">A orientação diz: </span>{prescricao.condicao}</p>
        )}

        <label className="f" htmlFor="prn-mot">
          Por que foi preciso agora <small>— é o que a Enfermagem vai ler amanhã</small>
        </label>
        <textarea id="prn-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: acordou às 2h com 38,4°C, queixando dor de cabeça; ofereci água antes." />

        <label className="f" htmlFor="prn-hora">
          A hora <small>— em branco, fica a de agora</small>
        </label>
        <input id="prn-hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />

        <label className="f" htmlFor="prn-nota">
          Observação <small>— opcional</small>
        </label>
        <textarea id="prn-nota" value={nota} onChange={(e) => setNota(e.target.value)}
                  placeholder="Ex.: tomou com suco; voltou a dormir em 20 minutos." />

        <OQueFalta itens={[motivo.trim().length < 10
          && 'escrever por que foi preciso agora, com pelo menos 10 letras: febre sozinho não diz à Enfermagem se deve virar prescrição']} />
        <div className="row rodape">
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!pode}
                  onClick={() => onRegistrar({
                    motivo: motivo.trim(), quando: quandoISO(),
                    nota: nota.trim() || undefined,
                  })}>
            Registrar com o meu nome
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * O DESFECHO, escrito depois — e uma vez (1390).
 *
 * Escrito uma vez porque nada se sobrescreve (§5.1): a primeira observação é
 * justamente a que a Enfermagem compara. A folha diz isso antes de salvar.
 */
function FolhaDesfecho({ dose, onFechar, onRegistrar }: {
  dose: PrnDada;
  onFechar: () => void;
  onRegistrar: (desfecho: string) => void;
}) {
  const [texto, setTexto] = useState('');
  const pode = texto.trim().length >= 10;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-prn-d"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-prn-d">O que aconteceu depois?</h3>
        <p className="mutetxt">
          {dose.hora} · {dose.acolhido} · {dose.medicamento}
        </p>
        <p><span className="mutetxt">Foi dado porque: </span>{dose.motivo}</p>

        <label className="f" htmlFor="prn-desf">
          O que se observou <small>— em quanto tempo, e se voltou</small>
        </label>
        <textarea id="prn-desf" value={texto} onChange={(e) => setTexto(e.target.value)}
                  placeholder="Ex.: a febre cedeu em cerca de 40 minutos; dormiu até as 7h e não voltou." />

        <OQueFalta itens={[texto.trim().length < 10 && 'escrever o que se observou, com pelo menos 10 letras']} />
        <div className="row rodape">
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!pode}
                  onClick={() => onRegistrar(texto.trim())}>
            Registrar
          </button>
        </div>
        <p className="mutetxt" style={{ marginBottom: 0 }}>
          Escreve-se uma vez e não se reescreve: é esta observação que a Enfermagem compara
          com a próxima.
        </p>
      </div>
    </div>
  );
}


/* ======================================================================
 * FOI À AULA? (fase 283, decidido em 06/11).
 *
 * Os vínculos educacionais com aula hoje, para o plantão marcar: foi, não foi com o
 * motivo informado, ou não teve aula. Sem marca fica ainda não verificado, e nunca
 * falta. O plantão marca uma vez; quem corrige é a técnica e a coordenação, no perfil.
 * ====================================================================== */
interface VinculoDoDia {
  id: string; personId: string; nome: string; tipoRotulo: string; instituicao: string;
  turnoRotulo: string | null; situacao: string; rotulo: string; motivo: string | null;
  por: string | null; em: string | null;
}
function horaDoInstante(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
}
export const COR_DA_FREQUENCIA: Record<string, string> = {
  presente: 'c-ok', ausente: 'c-info', sem_aula: 'c-mute', nao_verificado: 'c-warn',
};

/**
 * O ROTEIRO DO TURNO (fase 316, decisão de 12/11).
 *
 * Todo plantão passa por quatro coisas: a passagem, a chamada, as doses e a ATA. Elas
 * já existiam, cada uma na sua tela, e a linha do dia as mistura com o resto. Aqui
 * ficam lado a lado, com a situação de cada uma e um toque para ir.
 *
 * NÃO HÁ DADO NOVO: tudo sai dos eventos que a linha do dia já recebeu. Por isso a
 * passagem diz quantas foram assinadas no plantão, e não se a SUA foi: o servidor
 * manda a mesma linha para todos. E não há número de pessoa nem comparação: são as
 * tarefas da casa neste momento.
 *
 * A cor é a de estado: atenção no que já passou da hora e espera alguém, o verde do
 * feito com o visto, e neutro no que ainda vem. Só aparece o passo que o cargo abre.
 */
function RoteiroDoTurno({ eventos, alcanca, irPara, irParaADose }: {
  eventos: Evento[]; alcanca: (aba: string) => boolean; irPara: (aba: string) => void;
  irParaADose: (id: string) => void;
}) {
  const agora = Date.now();
  const naHora = (e: Evento) => new Date(e.at).getTime() <= agora;
  const espera = (e: Evento) => !e.feito && !FINALIZADOS.has(e.state);
  type Passo = { cod: string; nome: string; icone: string; situacao: string; tom: 'espera' | 'feito' | 'neutro'; ir: () => void };
  const passos: Passo[] = [];

  const plantoes = eventos.filter((e) => e.kind === 'plantao');
  const aberto = plantoes.filter((e) => e.actions?.some((a) => a.command === 'handover.sign'))
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  if (alcanca('passagem')) {
    passos.push({
      cod: 'passagem', nome: 'Passagem', icone: 'passagem',
      situacao: aberto ? aberto.state.replace(/^Plantão aberto,\s*/i, '') : 'Nenhum plantão aberto',
      tom: 'neutro', ir: () => irPara('passagem'),
    });
  }

  const doTipo = (tipos: string[], comando: string) => eventos
    .filter((e) => tipos.includes(e.kind) && (e.feito || e.actions?.some((a) => a.command === comando) || !espera(e)))
    .sort((a, b) => a.at.localeCompare(b.at));
  const resumo = (lista: Evento[]): Pick<Passo, 'situacao' | 'tom'> & { alvo: Evento | null } => {
    const devidas = lista.filter((e) => espera(e) && naHora(e));
    const proxima = lista.find((e) => espera(e) && !naHora(e)) ?? null;
    if (devidas.length) return { situacao: `${devidas.length} para confirmar`, tom: 'espera', alvo: devidas[0] };
    if (proxima) return { situacao: `Próxima às ${hhmm(proxima.at)}`, tom: 'neutro', alvo: proxima };
    if (lista.length) return { situacao: 'Em dia', tom: 'feito', alvo: null };
    return { situacao: 'Nenhuma hoje', tom: 'neutro', alvo: null };
  };

  if (alcanca('chamada')) {
    const r = resumo(doTipo(['chamada', 'refeicao'], 'check.open'));
    passos.push({ cod: 'chamada', nome: 'Chamada', icone: 'chamada', situacao: r.situacao, tom: r.tom, ir: () => irPara('chamada') });
  }
  const doses = doTipo(['medicamento'], 'medication.confirm');
  if (doses.length) {
    const r = resumo(doses);
    passos.push({
      cod: 'doses', nome: 'Doses', icone: 'medicamento', situacao: r.situacao, tom: r.tom,
      ir: () => (r.alvo ? irParaADose(r.alvo.id) : alcanca('saude') ? irPara('saude') : undefined),
    });
  }
  if (alcanca('ata')) {
    const fechado = plantoes.filter((e) => e.actions?.some((a) => a.command === 'ata.view'))
      .sort((a, b) => b.at.localeCompare(a.at))[0];
    passos.push({
      cod: 'ata', nome: 'ATA', icone: 'ata',
      situacao: aberto ? 'Aberta, para escrever' : fechado ? fechado.state.replace(/^ATA\s*/i, '').replace(/^./, (c) => c.toUpperCase()) : 'Abrir',
      tom: !aberto && fechado?.feito ? 'feito' : 'neutro', ir: () => irPara('ata'),
    });
  }
  if (passos.length < 2) return null;
  return (
    <nav className="roteiro-do-turno" aria-label="O roteiro do turno">
      {passos.map((p) => (
        <button key={p.cod} type="button" className={`roteiro-passo roteiro-${p.tom}${p.tom === 'espera' ? ' c-warn' : ''}`} onClick={p.ir}>
          <span className="roteiro-icone"><Icone nome={p.tom === 'feito' ? 'conferido' : p.icone} tamanho={18} /></span>
          <span className="roteiro-texto">
            <b>{p.nome}</b>
            <small>{p.situacao}</small>
          </span>
        </button>
      ))}
    </nav>
  );
}

function FoiAAula({ houseId }: { houseId: string }) {
  const [dados, setDados] = useState<{ dia: string; marca: boolean; vinculos: VinculoDoDia[] } | null>(null);
  const [folha, setFolha] = useState<{ v: VinculoDoDia; situacao: 'ausente' | 'sem_aula' } | null>(null);
  const [recado, setRecado] = useState('');
  const [erro, setErro] = useState('');
  /* Recolhido até alguém abrir (fase 315, decisão de 12/11): aberto, o cartão empurrava
     a linha do dia uma tela para baixo. O que falta verificar continua dito na pílula. */
  const [aberto, setAberto] = useState(false);
  const carregar = useCallback(async () => {
    try { setDados(await api(`/nursing/education-attendance?houseId=${houseId}`)); }
    catch { setDados(null); }
  }, [houseId]);
  useEffect(() => { void carregar(); }, [carregar]);
  if (!dados || dados.vinculos.length === 0) return null;
  const faltam = dados.vinculos.filter((v) => v.situacao === 'nao_verificado').length;

  return (
    <section className="card foi-a-aula" aria-labelledby="t-foi-a-aula">
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <h2 id="t-foi-a-aula" className="grow" style={{ margin: 0, fontSize: 17 }}>Foi à aula hoje?</h2>
        {faltam > 0
          ? <span className="pill c-warn">{quantos(faltam, 'a verificar', 'a verificar')}</span>
          : <span className="pill c-ok"><Icone nome="conferido" tamanho={14} /> Todos verificados</span>}
        {/* O nome curto cabe na linha do título no celular (fase 316); o nome inteiro vai
            para quem ouve a tela. */}
        <button type="button" className="btn sm sec" aria-expanded={aberto} aria-controls="foi-a-aula-lista"
                aria-label={aberto ? 'Fechar a frequência' : faltam > 0 && dados.marca ? 'Marcar a frequência' : 'Ver a frequência'}
                onClick={() => setAberto((a) => !a)}>
          {aberto ? 'Fechar' : faltam > 0 && dados.marca ? 'Marcar' : 'Ver'}
        </button>
      </div>
      {recado && <div className="notice c-ok" role="status">{recado}</div>}
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {aberto && <ul className="foi-a-aula-lista" id="foi-a-aula-lista">
        {dados.vinculos.map((v) => (
          <li key={v.id}>
            <div className="row">
              <span className="grow"><b>{v.nome}</b>
                <span className="mutetxt"> · {v.tipoRotulo}, {v.instituicao}{v.turnoRotulo ? `, ${v.turnoRotulo.toLowerCase()}` : ''}</span>
              </span>
              <span className={`pill ${COR_DA_FREQUENCIA[v.situacao] ?? 'c-mute'}`}>{v.rotulo}</span>
            </div>
            {v.situacao !== 'nao_verificado' && (
              <div className="mutetxt">
                {v.motivo ? `${v.motivo}. ` : ''}Marcado por {v.por ?? '—'}{v.em ? ` às ${horaDoInstante(v.em)}` : ''}.
              </div>
            )}
            {v.situacao === 'nao_verificado' && dados.marca && (
              <div className="row foi-a-aula-botoes">
                <button type="button" className="btn sm" onClick={async () => {
                  setErro(''); setRecado('');
                  try {
                    const r = await api<{ aviso: string }>(`/nursing/education-links/${v.id}/attendance`,
                      { method: 'POST', body: JSON.stringify({ dia: dados.dia, situacao: 'presente' }) });
                    setRecado(`${v.nome}: ${r?.aviso ?? 'marcado.'}`); await carregar();
                  } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível marcar.'); }
                }}>Foi</button>
                <button type="button" className="btn sm sec" onClick={() => setFolha({ v, situacao: 'ausente' })}>Não foi</button>
                <button type="button" className="btn sm ghost" onClick={() => setFolha({ v, situacao: 'sem_aula' })}>Não teve aula</button>
              </div>
            )}
          </li>
        ))}
      </ul>}
      {folha && (
        <FolhaFrequencia titulo={`${folha.v.nome}: ${folha.situacao === 'ausente' ? 'não foi à aula' : 'não teve aula'}`}
          situacaoFixa={folha.situacao} corrige={false} onFechar={() => setFolha(null)}
          onSalvar={async (corpo) => {
            const r = await api<{ aviso: string }>(`/nursing/education-links/${folha.v.id}/attendance`,
              { method: 'POST', body: JSON.stringify({ dia: dados.dia, ...corpo }) });
            setRecado(`${folha.v.nome}: ${r?.aviso ?? 'marcado.'}`); setFolha(null); await carregar();
          }} />
      )}
    </section>
  );
}

/**
 * A folha da frequência: o motivo, o comprovante e, para quem corrige, a situação e
 * o motivo da correção. Usada pelo Dia da Casa e pelo perfil.
 */
export function FolhaFrequencia({ titulo, situacaoFixa, corrige, onFechar, onSalvar }: {
  titulo: string; situacaoFixa?: 'presente' | 'ausente' | 'sem_aula'; corrige: boolean;
  onFechar: () => void; onSalvar: (c: Record<string, unknown>) => Promise<void>;
}) {
  const [situacao, setSituacao] = useState<string>(situacaoFixa ?? '');
  const [motivo, setMotivo] = useState('');
  const [correcao, setCorrecao] = useState('');
  const [comprovante, setComprovante] = useState<Escolhido | null>(null);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const pode = !salvando && situacao !== '' && (situacao === 'presente' || motivo.trim().length >= 3)
    && (!corrige || correcao.trim().length >= 5);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-freq"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-freq">{titulo}</h3>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {!situacaoFixa && (
          <>
            <label className="f">Como foi</label>
            <div className="opts">
              {([['presente', 'Foi'], ['ausente', 'Não foi'], ['sem_aula', 'Não teve aula']] as const).map(([cod, rot]) => (
                <button type="button" key={cod} className="opt c-med" aria-pressed={situacao === cod}
                        onClick={() => setSituacao(cod)}>{rot}</button>
              ))}
            </div>
          </>
        )}
        {situacao !== 'presente' && situacao !== '' && (
          <>
            <label className="f" htmlFor="freq-mot">
              {situacao === 'ausente' ? 'Motivo informado' : 'Por que não teve aula'}
            </label>
            <textarea id="freq-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                      placeholder={situacao === 'ausente' ? 'Ex.: febre de manhã; consulta marcada; a escola pediu para ficar em casa.'
                        : 'Ex.: feriado; recesso; aula suspensa pela escola.'} />
          </>
        )}
        <EscolherAnexo id="freq-comp" arquivo={comprovante} onEscolher={setComprovante}
          pergunta="Comprovante, se houver: o bilhete, o atestado ou o aviso da escola." />
        {corrige && (
          <>
            <label className="f" htmlFor="freq-corr">Motivo da correção</label>
            <textarea id="freq-corr" value={correcao} onChange={(e) => setCorrecao(e.target.value)}
                      placeholder="Ex.: a escola mandou o retorno do mês." />
          </>
        )}
        <OQueFalta itens={[
          !situacao && 'escolher como foi',
          situacao !== '' && situacao !== 'presente' && motivo.trim().length < 3
            && (situacao === 'ausente' ? 'escrever o motivo informado' : 'escrever por que não teve aula'),
          corrige && correcao.trim().length < 5 && 'escrever o motivo da correção, com pelo menos 5 letras',
        ]} />
        <div className="row rodape">
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!pode} onClick={async () => {
            setSalvando(true); setErro('');
            try {
              await onSalvar({ situacao, motivo: motivo.trim() || null,
                ...(corrige ? { correcao: correcao.trim() } : {}),
                ...(comprovante ? { comprovante: base64De(comprovante.dataUrl) } : {}) });
            } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível registrar.'); }
            finally { setSalvando(false); }
          }}>{salvando ? 'Registrando…' : 'Registrar com o meu nome'}</button>
        </div>
      </div>
    </div>
  );
}
