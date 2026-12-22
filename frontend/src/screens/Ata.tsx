import { useCallback, useEffect, useRef, useState } from 'react';
import { dia } from '../rotulos';
import { EtiquetaDoCargo } from '../cargos';
import { ConvivenciasDoTurno, ConvivenciaDoTurno } from '../convivencias';
import { api, apiOuFila, SemConexao } from '../api';
import { observarFila, filaAtual, chaveDaGravacao, gravacaoConcluida } from '../fila-offline';
import type { OperacaoLocal } from '../fila-offline';
import { tomDoAutor } from '../rotulos';
import { FolhaDocumento, PapelDoDocumento } from '../documentos';
import type { ArquivoGerado } from '../documentos';
import type { DocumentoWord } from '../docx';
import { quemAssina } from '../quem-assina';
import { Icone } from '../icones';
import { CalendarioDosTurnos } from '../calendario-turnos';
import { Explica } from '../explica';
import { AnexosDaMensagem, Escolhido, FolhaArquivo, paraEnviar } from '../anexos';
import { recusaDosAnexos } from '../../../backend/src/kernel/arquivos/anexos-da-mensagem.regra';
import { quantos } from '../../../backend/src/kernel/common/quantos';
import { isoDoCampo } from '../../../backend/src/kernel/common/tempo';

/**
 * ATAS — a da casa e a Geral Noturna.
 *
 * O ponto inteiro desta tela é uma recusa: o sistema não assina no lugar de
 * ninguém. Quando falta a passagem de alguém, a ATA não "fecha assim mesmo"
 * nem inventa uma assinatura — ela fecha COM PENDÊNCIA, dizendo o nome de
 * quem faltou e o motivo, com a assinatura de quem fechou.
 *
 * Na ATA Geral, casa sem chamado também aparece: a ausência de demanda é
 * registrada, não omitida. Silêncio no papel é sempre ambíguo.
 *
 * ROTAS — 31/08/2026. A tela chamava `/minutes`, `/minutes/house/close` e
 * `/minutes/general/close`. Não existe módulo `minutes`: a ATA da casa VIVE
 * DENTRO DO PLANTÃO (`/shifts?houseId=` lista o dia, `/shifts/:id` abre o
 * plantão com a ATA, as passagens e quem falta assinar; fechar é
 * `/shifts/ata/:ataId/close`), e a Geral tem rotas próprias em
 * `/shifts/general-ata/*`.
 *
 * A diferença não é de nome. A ATA da casa não é um documento à parte que
 * alguém preenche: ela é o que o plantão consolidou, e por isso o dia pode ter
 * duas — a diurna e a noturna —, cada uma com as suas assinaturas. A tela
 * antiga mostrava uma só, sem dizer de qual turno.
 */

interface PlantaoDoDia {
  id: string; turno: 'diurno' | 'noturno'; status: string;
  abertoEm: string; fechadoEm: string | null;
  ataId: string | null; ataStatus: string | null;
  assinaturasFaltantes: number; passagensAssinadas: number; recebimentos: number;
}
/**
 * EPISÓDIO (§12.5): "um acolhido apresentou problema no turno".
 *
 * O relato é IMUTÁVEL — o banco tem gatilho que recusa UPDATE e DELETE. Quem
 * assume o turno seguinte não corrige o que o colega escreveu: registra
 * CIÊNCIA, com comentário próprio se quiser. As duas coisas ficam lado a lado,
 * cada uma com o seu nome, e é assim que se lê um ano depois.
 *
 * A classificação descreve o FATO ("briga ou conflito"), nunca a pessoa. Não
 * existe classificação da criança, nem gravidade, nem nota (§2).
 */
interface CienciaDoEpisodio {
  id: string; quem: string; comentario: string | null; quando: string;
}
interface Episodio {
  id: string; acolhidoId: string; acolhido: string;
  classificacao: string; relato: string; quando: string;
  ocorrenciaId: string | null; registradoPor: string;
  ciencias: number; cienciaPropria: boolean;
  quemDeuCiencia: CienciaDoEpisodio[];
}
interface Plantao {
  id: string; casaId: string; data: string; turno: string; status: string;
  abertoEm: string; fechadoEm: string | null;
  ata: { id: string; status: string; versao: number; conteudo: Record<string, string> | null;
         pendencias: string | null; assinaturasFaltantes: number;
         fechadaEm: string | null } | null;
  passagens: { id: string; quem: string; cargo: string; profissao?: string | null; assinadaEm: string | null;
               propria: boolean }[];
  assinaturasPendentes: { quem: string; cargo: string }[];
  /** A escala deste turno foi lançada? (1370) */
  escalaLancada?: boolean;
  nenhumaPassagemAssinada?: boolean;
  episodios: Episodio[];
  /** As convivências familiares do turno (1070) — a mesma fonte da passagem. */
  convivencias?: ConvivenciaDoTurno[];
  /** As linhas escritas na ATA, com autor (0970). */
  linhas?: {
    notas: LinhaDaAta[];
    restritas: number;
    restritasOcultas: number;
    podeEscreverRestrita: boolean;
  };
}
/**
 * A LINHA DA ATA — o que a próxima equipe lê, com o nome de quem escreveu.
 *
 * A cor por autor é apoio, e o nome vem sempre escrito: cor não sobrevive à
 * impressão em preto e branco, ao daltonismo nem à luz do corredor (regra 7).
 */
interface LinhaDaAta {
  id: string; autorId: string; quem: string; cargo: string | null; profissao?: string | null; corAutor?: string | null;
  texto: string; restrita: boolean;
  quando: string; escritaEm: string; propria: boolean;
  /** Escrita sem sinal e subida pela fila (fase 358). */
  semSinal?: boolean;
  /** As fotos e documentos da linha (fase 233). */
  anexos?: { id: string; nome: string; tipo: string; tamanho: number }[];
}
/** O acolhido, como a lista da casa o devolve — só o que o episódio precisa. */
interface AcolhidoDaCasa { id: string; nome: string; }
/**
 * A estrutura vem do SERVIDOR, com a forma real do LIVRO ATA da Casa 03.
 *
 * A tela declarava `{ cod, label }` e o servidor devolve
 * `{ chave, titulo, tipo, ajuda, obrigatoria }`: as etiquetas saíam vazias e a
 * `key` do React era `undefined` em todas. E o `mock.ts` tinha inventado nove
 * seções com outros nomes — a demonstração mostrava um formulário que a casa
 * não usa, para quem entregou o livro de papel.
 */
interface SecaoAta {
  chave: string; titulo: string; ajuda: string; obrigatoria: boolean;
  tipo: 'texto' | 'lista' | 'sim_nao_detalhe' | 'checklist_ambientes';
}
interface Secoes {
  secoes: SecaoAta[];
  ambientes: { chave: string; label: string }[];
  classificacoesEpisodio: { code: string; label: string }[];
  aviso?: string;
}
/**
 * Um adendo: o antes e o depois que o §26.2 #20 exige poder ver.
 *
 * O estado vem EMBRULHADO — `{status, versao, conteudo}` na reabertura e
 * `{conteudo}` na correção. A tela presumia o texto cru e listava "sem
 * mudança de texto" em toda correção que houvesse acontecido.
 */
interface EstadoDoAdendo {
  status?: string; versao?: number; conteudo?: Record<string, string> | null;
}
interface Adendo {
  id: string; tipo: string; motivo: string; autor: string; quando: string;
  antes: EstadoDoAdendo | null; depois: EstadoDoAdendo | null;
}
/** Uma ATA como ela aparece no arquivo: a capa, sem o conteúdo. */
interface AtaNoArquivo {
  ataId: string; plantaoId: string; status: string; pendencias: string | null;
  assinaturasFaltantes: number; fechadaEm: string | null; fechadaPor: string | null;
  aditamentos: number; episodios: number; passagens: number;
}
interface DiaDoArquivo {
  data: string;
  diurno: AtaNoArquivo | null;
  noturno: AtaNoArquivo | null;
  /** A LINHA desta casa na ATA Geral Noturna — nunca a folha das oito. */
  geral: { id: string | null; status: string; houveContato: boolean;
           categoria: string | null; motivo: string | null; acao: string | null;
           pendencias: string | null; chegada: string | null; saida: string | null;
           /* Fase 138: **o id da folha das oito não vem para quem só corrige a
              linha desta casa** — com ele, a linha das outras sete estaria a uma
              chamada de distância. A correção vai pela DATA. */
           podeCorrigir?: boolean;
           correcoes?: CorrecaoDaLinha[] } | null;
}
interface Arquivo { de: string; ate: string; escala: string; dias: DiaDoArquivo[]; notaAtaGeral: string }
/** O que constava ANTES numa linha da ATA Geral, e quem corrigiu (fase 138). */
interface CorrecaoDaLinha {
  por: string | null; em: string; motivo: string | null;
  antes: { motivo: string | null; acao: string | null; pendencias: string | null;
           chegada: string | null; saida: string | null; houveContato: boolean | null };
}
interface CasaGeral {
  casaId: string; codigo: string; nome: string;
  /** De que DIA esta linha é, quando ela vem do Arquivo (fase 138). */
  naData?: string;
  houveContato: boolean; motivo: string | null; acao: string | null;
  pendencias: string | null; ataNoturnaConfirmada: boolean;
  chegada?: string | null; saida?: string | null;
  /** O que constava ANTES, se alguém corrigiu depois da assinatura (fase 138). */
  correcoes?: CorrecaoDaLinha[];
}
interface AtaGeral {
  id: string; data: string; status: string;
  pendencias: string | null; assinadaEm: string | null;
  casas: CasaGeral[];
}

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR',
  { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

/** Quem fecha a ATA da casa (§12.4) — o mesmo alcance do servidor. */
interface AtaAberta {
  plantaoId: string; ataId: string; data: string; turno: string;
  situacao: string; podeFechar: boolean;
}
const diaDaSemana = (iso: string) => ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).getUTCDay()];

/* Quem lê as ATAs em sequência (pedido de 28/09): coordenação, equipe técnica e líderes.
   O arquivo continua aberto a toda a casa; a sequência é a leitura de quem acompanha. */
const LE_EM_SEQUENCIA = ['coordenador', 'equipe_tecnica', 'lider_diurno', 'lider_noturno_geral'];

/**
 * AS ATAS UMA DEPOIS DA OUTRA (fase 174).
 *
 * Quem acompanha a casa lê o dia inteiro: o diurno e, em seguida, a noite que
 * veio depois dele, como no livro. Cada ATA aparece como a folha que sai no
 * Word, pela mesma rota, e por isso com as mesmas regras: a linha restrita não
 * sai, sai a contagem.
 */
function LeituraEmSequencia({ titulo, atas, onFechar }: {
  titulo: string; atas: { plantaoId: string; rotulo: string }[]; onFechar: () => void;
}) {
  const [folhas, setFolhas] = useState<({ rotulo: string; doc?: DocumentoWord; erro?: string })[] | null>(null);
  useEffect(() => {
    let vivo = true;
    Promise.all(atas.map(async (a) => {
      try { return { rotulo: a.rotulo, doc: await api<DocumentoWord>(`/shifts/${a.plantaoId}/folha`) }; }
      catch (e) { return { rotulo: a.rotulo, erro: e instanceof Error ? e.message : 'Não foi possível abrir esta ATA.' }; }
    })).then((r) => { if (vivo) setFolhas(r); });
    return () => { vivo = false; };
  }, [atas]);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-sequencia"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-sequencia">{titulo}</h3>
        <p className="mutetxt" style={{ marginTop: 0 }}>
          {atas.length === 1 ? 'Uma ATA' : `${atas.length} ATAs`}, na ordem em que os turnos aconteceram.
        </p>
        {!folhas && <p className="mutetxt">Abrindo as ATAs…</p>}
        {(folhas ?? []).map((f, i) => (
          <section key={i} aria-label={f.rotulo} style={{ marginBottom: 16 }}>
            <h4 style={{ margin: '12px 0 6px' }}>{f.rotulo}</h4>
            {f.doc ? <PapelDoDocumento doc={f.doc} />
                   : <div className="notice c-warn">{f.erro}</div>}
          </section>
        ))}
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Fechar</button>
        </div>
      </div>
    </div>
  );
}

/* O Gestor Geral lê a ATA da casa e não escreve nela (fase 246, decisão de 25/10). */
const SO_LE_A_ATA = 'gestor_geral';
const FECHA_ATA = ['lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador'];

/**
 * Quem CORRIGE a linha de uma casa na ATA Geral depois de assinada (fase 138).
 *
 * Decisão da Fundação em 21/09/2026, por extenso: *"quem corrige a ata é o
 * educador líder, equipe técnica ou coordenador, tudo ficando registrado para
 * esses 3"*. O Líder Noturno Geral preenche a folha; **corrigir o que já foi
 * assinado é dos três que respondem pela casa.**
 */
const CORRIGEM_GERAL = ['lider_diurno', 'equipe_tecnica', 'coordenador'];

/**
 * Quem dá CIÊNCIA de um episódio (§12.5).
 *
 * O servidor não restringe o cargo: qualquer conta com alcance na casa pode
 * registrar que leu. A tela oferece o botão a quem assume o turno e a quem
 * responde pela casa, porque é deles que a ciência é cobrada — o educador que
 * quiser registrar a sua continua podendo pela sua própria passagem.
 */
const DA_CIENCIA = ['lider_diurno', 'lider_noturno_geral', 'equipe_tecnica',
                    'coordenador'];

/** Quem REABRE e CORRIGE ATA fechada (§12.7) — o mesmo alcance do servidor. */
const CORRIGE_ATA = ['equipe_tecnica', 'coordenador'];

const TIPO_ADENDO: Record<string, string> = {
  reabertura: 'Reabertura', correcao: 'Correção', complemento_tardio: 'Complemento tardio',
};

/* alcance:ata — quem folheia o arquivo. Conferido contra app_consulta_arquivo_ata(). */
/**
 * QUEM FOLHEIA O LIVRO PARA TRÁS (1510).
 *
 * O EDUCADOR ENTROU EM 22/09, e a Fundação deu a razão junto: *"cada educador
 * pode ver uma ata unificada da passagem dos dias anteriores para poder controlar
 * e ajustar se necessário o comportamento ou a dinâmica da casa"*. O turno
 * anterior responde "o que houve ontem à noite"; a pergunta dela é outra — "esta
 * criança está comendo mal desde quando?" —, e quem passa doze horas com a casa é
 * quem primeiro percebe o padrão.
 *
 * A confidencialidade não depende desta lista: a linha restrita é filtrada pela
 * política `note_select` no banco, para todo cargo, e sempre foi.
 */
const CONSULTA_ARQUIVO = ['coordenador', 'equipe_tecnica', 'lider_diurno',
  'lider_noturno_geral', 'gestor_geral', 'educador'];

/** Quem lê a ATA Geral Noturna — a mesma lista de `app_le_ata_geral` no banco. */
const LE_ATA_GERAL = ['lider_noturno_geral', 'equipe_tecnica', 'coordenador',
  'gestor_geral', 'admin_tecnico', 'lider_diurno',
  /* 1540 — *"todos leem a ata coletiva, seja manhã ou noite"*. Aqui é só a LINHA
     DESTA CASA; a folha completa das oito é outra rota e continua com quem
     responde pela instituição. */
  'educador', 'enfermagem'];

/** Rótulo do que o Líder Noturno Geral registrou sobre a casa. */
const CATEGORIA_GERAL: Record<string, string> = {
  ocorrencia: 'Ocorrência', saude: 'Saúde', medicamento: 'Medicamento',
  saida_nao_autorizada: 'Saída não autorizada', falta_de_pessoal: 'Falta de pessoal',
  outro_apoio: 'Outro apoio',
};
const SITUACAO: Record<string, { rotulo: string; tom: string }> = {
  rascunho: { rotulo: 'Aberta', tom: 'c-info' },
  reaberta: { rotulo: 'Reaberta', tom: 'c-warn' },
  fechada: { rotulo: 'Fechada', tom: 'c-ok' },
  fechada_com_pendencia: { rotulo: 'Fechada com pendência', tom: 'c-warn' },
};

/**
 * O PEDIDO DE LEITURA (1540). `situacao` tem QUATRO valores e não um booleano:
 * "esperando" não é "negado", e a tela precisa dizer as duas — quem pediu ontem e
 * ainda não teve resposta não pode ler "negado".
 */
interface PedidoDeLeitura {
  id: string; ataId: string; meu: boolean;
  quem: string; cargo: string;
  data: string; turno: string;
  motivo: string; em: string;
  situacao: 'esperando' | 'liberado' | 'negado' | 'retirada';
  decididoPor: string | null; decididoEm: string | null; motivoDaDecisao: string | null;
  retiradoPor: string | null; retiradoEm: string | null; motivoDaRetirada: string | null;
}
interface Leituras { podeDecidir: boolean; pedidos: PedidoDeLeitura[] }

/** A ATA é feminina: *ATA diurna*, e não o código do turno (fase 393). */
const ataDoTurno = (turno: string) => (turno === 'diurno' ? 'diurna' : turno === 'noturno' ? 'noturna' : turno);

export function Ata({ houseId, papel, casaLabel = 'Casa 03 (piloto)' }: {
  houseId: string; papel: string; casaLabel?: string;
}) {
  const [aba, setAba] = useState<'casa' | 'geral' | 'arquivo'>('casa');
  const [doDia, setDoDia] = useState<PlantaoDoDia[]>([]);
  /* Chegaram os plantões do dia (fase 260): antes disso, a tela não diz que não há. */
  const [chegouODia, setChegouODia] = useState(false);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [plantao, setPlantao] = useState<Plantao | null>(null);
  const [secoes, setSecoes] = useState<Secoes | null>(null);
  const [geral, setGeral] = useState<AtaGeral | null>(null);
  const [semGeral, setSemGeral] = useState('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [fechando, setFechando] = useState<'casa' | 'geral' | null>(null);
  /**
   * Qual LINHA DA ATA GERAL está com a folha de correção aberta (fase 138).
   *
   * Nome próprio de propósito: esta tela já tem um `corrigindo`, que é a correção
   * da ATA DA CASA — outra coisa, outro alcance, outro registro.
   */
  const [corrigindoLinha, setCorrigindoLinha] = useState<CasaGeral | null>(null);
  /*
   * O PEDIDO DE LEITURA DA OBSERVAÇÃO RESTRITA (1540) — *"a pessoa pode
   * solicitar ler alguma coisa, e cabe à equipe deixar ou não"* (22/09).
   *
   * A lista serve os DOIS lados com a mesma consulta, e é a RLS do banco que
   * decide o que cada um vê: quem pediu vê os seus, quem decide vê a fila da
   * casa. Duas consultas seriam duas chances de uma delas esquecer um filtro.
   */
  const [pedindo, setPedindo] = useState<string | null>(null);
  const [decidindo, setDecidindo] = useState<{ p: PedidoDeLeitura; liberar: boolean } | null>(null);
  const [retirando, setRetirando] = useState<PedidoDeLeitura | null>(null);
  const [leituras, setLeituras] = useState<Leituras | null>(null);

  const meuPedido = (ataId: string) =>
    leituras?.pedidos.find((x) => x.meu && x.ataId === ataId && x.situacao !== 'negado');

  async function agir(fn: () => Promise<any>) {
    setErro(''); setAviso('');
    try {
      const r = await fn();
      if (r?.aviso) setAviso(r.aviso);
      /* `carregar` já recarrega as leituras — e recarregar a ATA importa porque a
         liberação faz a linha restrita APARECER. */
      await carregar();
      return true;
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível concluir.');
      return false;
    }
  }
  /*
   * Abre nos ÚLTIMOS 30 DIAS (decisão de 28/09, §10 item 4). Abria no mês, que
   * já era melhor que a semana (a semana de calendário começa vazia toda
   * segunda-feira), mas o mês de calendário começa vazio todo dia 1º: quem
   * abrisse o arquivo na manhã do dia 1º veria só a noite anterior, com o
   * livro cheio logo atrás. Os últimos 30 dias sempre têm o que mostrar, como
   * já foi decidido para as visitas, e estreitar é um toque.
   */
  const [escala, setEscala] = useState<'30dias' | 'dia' | 'semana' | 'mes'>('30dias');
  /* O turno no arquivo, e a leitura em sequência (pedido de 28/09, fase 174). */
  const [turnoDoArquivo, setTurnoDoArquivo] = useState<'ambos' | 'diurno' | 'noturno'>('ambos');
  const [lendo, setLendo] = useState<{ titulo: string; atas: { plantaoId: string; rotulo: string }[] } | null>(null);
  const [quando, setQuando] = useState('');
  const [arquivo, setArquivo] = useState<Arquivo | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [conteudo, setConteudo] = useState<Record<string, string>>({});
  /** A ATA do turno anterior — o que a equipe que ENTRA abre para ler (0970). */
  const [lendoAnterior, setLendoAnterior] = useState(false);
  /* As ATAs de dias anteriores que ninguém fechou (decisão de 28/09). */
  const [abertas, setAbertas] = useState<AtaAberta[]>([]);
  const [semAnterior, setSemAnterior] = useState('');
  const [linha, setLinha] = useState('');
  const [linhaRestrita, setLinhaRestrita] = useState(false);
  const [anexosDaLinha, setAnexosDaLinha] = useState<Escolhido[]>([]);
  /* As linhas guardadas neste aparelho, sem sinal, que ainda não subiram (fase 358). */
  const [naFila, setNaFila] = useState<OperacaoLocal[]>([]);
  useEffect(() => observarFila(() => setNaFila(filaAtual().filter((o) => o.kind === 'ata.note'))), []);
  /* A linha que subiu sai da fila: a ATA se relê para mostrá-la no lugar dela. */
  const antesNaFila = useRef(0);
  useEffect(() => {
    if (naFila.length < antesNaFila.current) void carregar();
    antesNaFila.current = naFila.length;
  }, [naFila.length]);
  const [abrindoAnexo, setAbrindoAnexo] = useState<{ id: string; nome: string } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [adendos, setAdendos] = useState<Adendo[]>([]);
  /* A ATA em folha: ver antes de baixar, e baixar o que se viu. */
  const [documento, setDocumento] = useState<DocumentoWord | null>(null);
  const [reabrindo, setReabrindo] = useState(false);
  const [corrigindo, setCorrigindo] = useState(false);
  const [acolhidos, setAcolhidos] = useState<AcolhidoDaCasa[]>([]);
  const [registrandoEpisodio, setRegistrandoEpisodio] = useState(false);
  const [dandoCiencia, setDandoCiencia] = useState<Episodio | null>(null);

  async function carregarLeituras() {
    /* Falha silenciosa é de propósito: se esta consulta cair, a ATA continua
       abrindo. O pedido de leitura é um caminho lateral, e derrubar a tela do
       plantão por causa dele seria trocar o essencial pelo acessório. */
    setLeituras(await api<Leituras>(`/shifts/ata-read-requests?houseId=${houseId}`)
      .catch(() => null));
  }

  async function carregar() {
    setErro('');
    void carregarLeituras();
    if (FECHA_ATA.includes(papel)) {
      setAbertas(await api<AtaAberta[]>(`/shifts/abertas?houseId=${houseId}`).catch(() => []));
    }
    try {
      // A lista da casa é do módulo `people` e chega junto: o episódio é de UM
      // acolhido, e escolher pelo nome é o que evita o registro no perfil
      // errado às 3h da manhã. Quem não alcança a lista fica sem o botão de
      // registrar — e continua lendo os episódios normalmente.
      const [lista, s, gente] = await Promise.all([
        api<PlantaoDoDia[]>(`/shifts?houseId=${houseId}`),
        api<Secoes>('/shifts/ata-sections'),
        api<AcolhidoDaCasa[]>(`/people?houseId=${houseId}`).catch(() => [] as AcolhidoDaCasa[]),
      ]);
      setDoDia(lista); setSecoes(s); setAcolhidos(gente); setChegouODia(true);
      // Abre no plantão que ainda está aberto; se todos fecharam, no último.
      const alvo = escolhido && lista.some((p) => p.id === escolhido)
        ? escolhido
        : (lista.find((p) => p.status !== 'fechado') ?? lista[lista.length - 1])?.id ?? null;
      setEscolhido(alvo);
      const p = alvo ? await api<Plantao>(`/shifts/${alvo}`) : null;
      setPlantao(p);
      // O rascunho da tela parte SEMPRE do que o servidor tem: quem digitou
      // aqui e recarregou não pode ver o próprio texto sobreviver a um
      // salvamento que não aconteceu.
      setConteudo((p?.ata?.conteudo ?? {}) as Record<string, string>);
      setAdendos(p?.ata ? await api<Adendo[]>(`/shifts/ata/${p.ata.id}/addenda`).catch(() => []) : []);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar as ATAs.');
    }
  }
  useEffect(() => { carregar(); }, [houseId]);

  /**
   * A ATA Geral do dia só se alcança abrindo-a, e abrir é do Líder Noturno
   * Geral. Não existe rota que a encontre pela data para os outros cargos —
   * está anotado como lacuna; a tela diz a verdade em vez de fingir vazio.
   */
  async function carregarGeral() {
    setErro(''); setSemGeral('');
    if (papel !== 'lider_noturno_geral') {
      /*
       * ESTA FRASE MENTIU POR MEIA FASE, e a correção é da 1510.
       *
       * Ela mandava "use o Arquivo" para todo cargo que não é o Líder Noturno
       * Geral. Até a 1510 o educador não tinha Arquivo, então a frase apontava
       * para uma porta que ele não via; depois da 1510 ele TEM o Arquivo, e a
       * Geral continua fora dele de propósito — então a frase passou a apontar
       * para uma porta que existe e não responde, que é pior. É a lição
       * transversal do repositório: frase de tela que envelhece é frase que
       * mente, e quem muda a regra reescreve a frase junto.
       */
      setSemGeral(LE_ATA_GERAL.includes(papel)
        ? 'A ATA Geral Noturna do dia é aberta pelo Líder Noturno Geral. Para consultar '
          + 'o que ele registrou sobre ESTA casa, em qualquer data, abra as Atas do Mês. A folha '
          + 'completa das oito casas fica com quem responde pela instituição.'
        : 'A ATA Geral Noturna é o que a instituição registra sobre as oito casas à noite, e '
          + 'quem a lê é a coordenação, a equipe técnica e os líderes. O que houve NESTA casa, '
          + 'dia a dia, você folheia nas Atas do Mês.');
      return;
    }
    try {
      const aberta = await api<{ id: string }>('/shifts/general-ata', {
        method: 'POST', body: '{}' });
      setGeral(await api<AtaGeral>(`/shifts/general-ata/${aberta.id}`));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível abrir a ATA Geral.');
    }
  }
  useEffect(() => { if (aba === 'geral' && !geral) carregarGeral(); }, [aba]);

  /**
   * O ARQUIVO — folhear o livro para trás.
   *
   * A data vai VAZIA por padrão e o servidor entende como hoje. Preencher com
   * `new Date()` aqui na tela parece inofensivo e não é: o navegador do
   * celular pode estar em outro fuso, e o dia da instituição é decidido num
   * lugar só (§23).
   */
  /*
   * ABRIR UMA ATA DO ARQUIVO OU DO CALENDÁRIO (fase 206).
   *
   * Abria trocando só o plantão: o texto das seções ficava o da ATA que estava
   * aberta antes, e a ATA de outro dia aparecia com o texto de hoje embaixo da
   * data dela. O texto e os adendos vêm junto, sempre do servidor.
   */
  const [doArquivo, setDoArquivo] = useState<string | null>(null);
  /* A ATA Geral de um dia passado, aberta pelo Arquivo (fase 255): ganha o caminho
     de volta, e a aba da ATA Geral volta à de hoje em vez de continuar nela. */
  const [geralDoArquivo, setGeralDoArquivo] = useState(false);
  async function abrirDoArquivo(plantaoId: string) {
    setErro('');
    try {
      const p = await api<Plantao>(`/shifts/${plantaoId}`);
      setAba('casa'); setEscolhido(plantaoId); setPlantao(p); setDoArquivo(plantaoId);
      setLendoAnterior(false); setSemAnterior('');
      setConteudo((p.ata?.conteudo ?? {}) as Record<string, string>);
      setAdendos(p.ata ? await api<Adendo[]>(`/shifts/ata/${p.ata.id}/addenda`).catch(() => []) : []);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível abrir esta ATA.');
    }
  }

  async function consultar(nova = escala, data = quando) {
    setErro(''); setBuscando(true);
    try {
      // Escrita por extenso, e não montada: é assim que o teste de contrato
      // consegue conferir que a rota existe do outro lado.
      setArquivo(await api<Arquivo>(
        `/shifts/ata-archive?houseId=${houseId}&escala=${nova}&data=${data}`));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível abrir o arquivo.');
    } finally { setBuscando(false); }
  }

  async function acao(fn: () => Promise<any>) {
    setErro(''); setAviso('');
    try {
      const r = await fn();
      if (r?.aviso) setAviso(r.aviso);
      await carregar();
      if (aba === 'geral') await carregarGeral();
      return true;
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível concluir.'); return false;
    }
  }

  /**
   * Salva o corpo da ATA. Só enquanto ela está aberta ou reaberta — o servidor
   * recusa o resto, e a recusa dele é a frase que a tela mostra.
   */
  async function salvarConteudo() {
    if (!plantao?.ata || fechada) return;
    setSalvando(true); setErro('');
    try {
      await api(`/shifts/ata/${plantao.ata.id}`, {
        method: 'PATCH', body: JSON.stringify({ conteudo }) });
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar a ATA.');
    } finally { setSalvando(false); }
  }

  const ata = plantao?.ata ?? null;
  /*
   * FECHADA é fechada COM ou SEM pendência.
   *
   * A tela comparava só com `'fechada'`, e por isso uma ATA fechada com
   * pendência — que é o caminho normal quando falta assinatura — voltava com
   * os campos editáveis e o botão de fechar de novo. Quem escrevesse ali
   * levava a recusa do servidor no `onBlur`, depois de ter digitado.
   */
  const fechada = ata?.status === 'fechada' || ata?.status === 'fechada_com_pendencia';
  const podeFechar = FECHA_ATA.includes(papel);
  /* As ATAs do recorte, na ordem do livro: o dia, e dentro dele o diurno e o noturno. */
  const atasDoArquivo = (dias: { data: string; diurno: any; noturno: any }[]) =>
    [...dias].sort((x, y) => x.data.localeCompare(y.data)).flatMap((d) =>
      ([['diurno', d.diurno], ['noturno', d.noturno]] as const)
        .filter(([cod, a]) => a && (turnoDoArquivo === 'ambos' || turnoDoArquivo === cod))
        .map(([cod, a]) => ({ plantaoId: a.plantaoId as string,
                              rotulo: `ATA ${ataDoTurno(cod)} de ${diaDaSemana(d.data)}, ${dia(d.data)}` })));
  const faltam = ata?.assinaturasFaltantes ?? plantao?.assinaturasPendentes.length ?? 0;
  const casasAguardando = geral ? geral.casas.filter((c) => !c.ataNoturnaConfirmada).length : 0;
  /*
   * As seções obrigatórias ainda em branco. A tela AVISA e não impede: fechar
   * com pendência é o caminho previsto, e uma ATA que se recusa a fechar às
   * 23h empurra a casa de volta para o papel.
   */
  const faltamObrigatorias = (secoes?.secoes ?? [])
    .filter((sec) => sec.obrigatoria && !(conteudo[sec.chave] ?? '').trim())
    .map((sec) => sec.titulo);

  return (
    <>
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {aviso && (
        <div className="notice c-ok" role="status">
          {aviso}
          <button className="btn sm ghost" style={{ marginTop: 8 }} onClick={() => setAviso('')}>
            Entendi
          </button>
        </div>
      )}

      <div className="filtros" role="tablist" aria-label="Qual ATA">
        <button role="tab" aria-selected={aba === 'casa'} className={aba === 'casa' ? 'on' : ''}
                onClick={() => setAba('casa')}>ATA da casa</button>
        <button role="tab" aria-selected={aba === 'geral'} className={aba === 'geral' ? 'on' : ''}
                onClick={() => {
                  if (geralDoArquivo) { setGeralDoArquivo(false); setGeral(null); }
                  setAba('geral');
                }}>ATA Geral Noturna</button>
        {CONSULTA_ARQUIVO.includes(papel) && (
          <button role="tab" aria-selected={aba === 'arquivo'} className={aba === 'arquivo' ? 'on' : ''}
                  onClick={() => { setAba('arquivo'); if (!arquivo) consultar(); }}>
            <Icone nome="livros" /> Atas do Mês
          </button>
        )}
      </div>

      {aba === 'casa' && (
        <>
          {/*
            * A FILA DE QUEM DECIDE (1540). Fica no TOPO da aba da casa, e não
            * numa aba própria: quem decide abre esta tela todo dia por outro
            * motivo, e um pedido esperando numa aba que ninguém visita é um
            * pedido que morre — e aí a pessoa vai à coordenação pelo corredor,
            * que é o caminho que este sistema existe para aposentar.
            */}
          {leituras?.podeDecidir
            && leituras.pedidos.some((x) => x.situacao === 'esperando') && (
            <div className="card stack">
              <b className="ff">Pedidos para ler observação restrita</b>
              {leituras.pedidos.filter((x) => x.situacao === 'esperando').map((x) => (
                <div key={x.id} className="card">
                  <div className="row">
                    <b className="ff grow">{x.quem}</b>
                    <EtiquetaDoCargo cargo={x.cargo} />
                  </div>
                  <div className="mutetxt">ATA {ataDoTurno(x.turno)} de {dia(x.data)}</div>
                  <div>{x.motivo}</div>
                  <div className="acoes">
                    <button className="btn sm" onClick={() => setDecidindo({ p: x, liberar: true })}>
                      Liberar
                    </button>
                    <button className="btn sm ghost"
                            onClick={() => setDecidindo({ p: x, liberar: false })}>
                      Negar
                    </button>
                  </div>
                </div>
              ))}
              <Explica>
                As duas respostas pedem motivo. Negar é o que a pessoa vai perguntar; liberar é
                o que alguém vai perguntar pela criança.
              </Explica>
            </div>
          )}

          {/* E AS LIBERAÇÕES VIVAS, para quem decide poder retirá-las. Liberação
              que não se retira é ampliação permanente de acesso pela porta dos
              fundos — seis meses depois aquela pessoa continua lendo, e ninguém
              decidiu isso. */}
          {leituras?.podeDecidir
            && leituras.pedidos.some((x) => x.situacao === 'liberado') && (
            <div className="card stack">
              <b className="ff">Leituras liberadas agora</b>
              {leituras.pedidos.filter((x) => x.situacao === 'liberado').map((x) => (
                <div key={x.id} className="row">
                  <span className="grow">
                    <b>{x.quem}</b>, ATA {ataDoTurno(x.turno)} de {dia(x.data)}
                    <span className="mutetxt">{' '}· liberado por {x.decididoPor}</span>
                  </span>
                  <button className="btn sm ghost" onClick={() => setRetirando(x)}>Retirar</button>
                </div>
              ))}
            </div>
          )}

          {/*
            * O TURNO ANTERIOR fica ao lado dos turnos de hoje, e não numa tela
            * à parte: quem chega às 19h abre a ATA para saber o que houve, e a
            * pergunta "o que aconteceu antes de mim" é da mesma tela.
            */}
          {/*
            * AS ATAS QUE FICARAM ABERTAS (decisão de 28/09). Quem fecha a diurna
            * não trabalha no fim de semana; na segunda, o Líder Diurno encontra
            * aqui as de sábado e domingo, abre e fecha como sempre.
            */}
          {abertas.filter((a) => a.podeFechar).length > 0 && (
            <div className="card stack" role="region" aria-label="ATAs de dias anteriores ainda abertas">
              <h3 style={{ fontSize: 16, margin: 0 }}>ATAs de dias anteriores ainda abertas</h3>
              <p className="mutetxt" style={{ margin: 0 }}>
                O turno já terminou e ninguém fechou. Abra, confira as passagens e feche; o que
                faltar assinar fica registrado como pendência.
              </p>
              {abertas.filter((a) => a.podeFechar).map((a) => (
                <div key={a.ataId} className="row">
                  <span className="grow">
                    ATA {ataDoTurno(a.turno)} · <b>{diaDaSemana(a.data)}, {dia(a.data)}</b>
                  </span>
                  <button className="btn sm ghost" onClick={async () => {
                    setEscolhido(a.plantaoId); setLendoAnterior(false); setSemAnterior('');
                    const novo = await api<Plantao>(`/shifts/${a.plantaoId}`);
                    setPlantao(novo);
                    setConteudo((novo.ata?.conteudo ?? {}) as Record<string, string>);
                    setAdendos(novo.ata
                      ? await api<Adendo[]>(`/shifts/ata/${novo.ata.id}/addenda`).catch(() => [])
                      : []);
                  }}>
                    Abrir a ATA {ataDoTurno(a.turno)} de {dia(a.data)}
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="filtros" role="tablist" aria-label="Turno">
            {doDia.map((p) => (
                <button key={p.id} role="tab" aria-selected={escolhido === p.id}
                        className={escolhido === p.id ? 'on' : ''}
                        onClick={async () => {
                          setEscolhido(p.id); setLendoAnterior(false); setSemAnterior('');
                          const novo = await api<Plantao>(`/shifts/${p.id}`);
                          setPlantao(novo);
                          setConteudo((novo.ata?.conteudo ?? {}) as Record<string, string>);
                          setAdendos(novo.ata
                            ? await api<Adendo[]>(`/shifts/ata/${novo.ata.id}/addenda`).catch(() => [])
                            : []);
                        }}>
                {p.turno === 'diurno' ? 'Turno diurno' : 'Turno noturno'}
              </button>
            ))}
            <button role="tab" aria-selected={lendoAnterior}
                    className={lendoAnterior ? 'on' : ''}
                    onClick={async () => {
                      setErro(''); setSemAnterior('');
                      try {
                        const r = await api<Plantao & { existe: boolean; aviso?: string }>(
                          `/shifts/anterior?houseId=${houseId}`);
                        if (!r.existe) { setSemAnterior(r.aviso ?? ''); return; }
                        setLendoAnterior(true);
                        setEscolhido(r.id);
                        setPlantao(r);
                        setConteudo((r.ata?.conteudo ?? {}) as Record<string, string>);
                        setAdendos(r.ata
                          ? await api<Adendo[]>(`/shifts/ata/${r.ata.id}/addenda`).catch(() => [])
                          : []);
                      } catch (e) {
                        setErro(e instanceof Error ? e.message : 'Não foi possível abrir a ATA anterior.');
                      }
                    }}>
              Turno anterior
            </button>
          </div>
          {semAnterior && <div className="notice c-info">{semAnterior}</div>}
          {lendoAnterior && plantao && (
            <div className="notice c-info">
              Você está lendo a ATA do <b>turno anterior</b>
              {plantao.ata?.status === 'rascunho' ? ' — ela ainda está aberta.' : '.'}{' '}
              Para voltar ao turno de agora, toque no turno acima.
            </div>
          )}

          {chegouODia && doDia.length === 0 && (
            <div className="card"><p className="mutetxt" style={{ margin: 0 }}>
              Nenhum plantão aberto hoje nesta casa. A ATA nasce com o plantão — não é um
              documento à parte. Quem chega abre o plantão na tela Passagem, no botão Abrir o
              plantão; a linha da ATA aparece aqui em seguida.</p></div>
          )}

          {plantao && (
            <>
              {doArquivo === plantao.id && (
                <button className="btn sm ghost" style={{ alignSelf: 'flex-start', marginBottom: 8 }}
                        onClick={() => { setDoArquivo(null); setAba('arquivo'); }}>
                  ← Voltar ao calendário
                </button>
              )}
              <div className="card raise stack">
                <div className="row">
                  <h3 className="grow" style={{ fontSize: 17, margin: 0 }}>
                    ATA {ataDoTurno(plantao.turno)} · {dia(plantao.data)}
                  </h3>
                  <span className={`pill ${fechada
                    ? (ata?.pendencias ? 'c-warn' : 'c-ok') : 'c-info'}`}>
                    {fechada ? (ata?.pendencias ? 'Fechada com pendência' : 'Fechada') : 'Aberta'}
                  </span>
                </div>
                <div className="mutetxt">
                  Plantão aberto às {hhmm(plantao.abertoEm)}
                  {plantao.fechadoEm ? ` · fechado às ${hhmm(plantao.fechadoEm)}` : ''}
                  {ata ? ` · versão ${ata.versao}` : ''}
                </div>
                {/* O ATALHO PARA ESCREVER (fase 316). A caixa da linha fica depois das passagens
                    e do livro: no celular do educador, a mais de uma tela do alto, e escrever
                    uma linha é o que ele veio fazer. O botão leva até ela e põe o cursor lá;
                    nada muda de lugar. Só aparece para quem tem a caixa. Leva a marca de só levar
                    (fase 337): no passo a passo, a Acolhe+AI o acende como um passo do caminho. */}
                {papel !== SO_LE_A_ATA && !lendoAnterior && plantao.ata && ['rascunho', 'reaberta'].includes(plantao.ata.status) && (
                  <button type="button" data-acolhe-leva="" className="btn sm atalho-da-linha"
                          onClick={() => {
                            const caixa = document.getElementById('linha-ata');
                            const alvo = caixa ?? document.getElementById('escrever-na-ata');
                            if (!alvo) return;
                            alvo.scrollIntoView({ block: caixa ? 'center' : 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
                            caixa?.focus({ preventScroll: true });
                          }}>
                    <Icone nome="escrever" tamanho={16} /> Escrever na ATA
                  </button>
                )}

                <div className="eyebrow">Passagens do plantão</div>
                <ul className="lista">
                  {plantao.passagens.map((p) => (
                    <li key={p.id} className="row">
                      {/* Nome numa linha, cargo embaixo: junto, o separador
                          caía no fim da linha e o cargo ficava solto. */}
                      <span className="grow">
                        {p.quem}{p.propria ? ' (sua)' : ''}
                        <span className="linhadois"><EtiquetaDoCargo cargo={p.cargo} profissao={p.profissao} /></span>
                      </span>
                      <span className={`pill ${p.assinadaEm ? 'c-ok' : 'c-warn'}`}>
                        {p.assinadaEm ? `Assinada às ${hhmm(p.assinadaEm)}` : 'Pendente'}
                      </span>
                    </li>
                  ))}
                  {plantao.assinaturasPendentes.map((f) => (
                    <li key={f.quem} className="row">
                      <span className="grow">{f.quem}
                        <span className="linhadois"><EtiquetaDoCargo cargo={f.cargo} /></span></span>
                      <span className="pill c-warn">Não passou o plantão</span>
                    </li>
                  ))}
                  {/*
                    * SEM ESCALA LANÇADA, A LISTA NÃO TEM NOME NENHUM (1370).
                    *
                    * A linha que ficava aqui dizia "Ninguém escalado para este
                    * turno" e só aparecia quando NÃO havia passagem nenhuma —
                    * então no turno em que alguém assinou sem escala lançada, o
                    * líder que vai fechar a ATA não era avisado de nada.
                    *
                    * As duas frases são diferentes de propósito: "a escala não
                    * foi lançada" é pendência da CASA; "ninguém assinou" é o
                    * turno sem registro. As duas juntas é o que faz a ATA
                    * fechar com pendência sem nome.
                    */}
                  {/* Sem escala lançada, quem avisa é a caixa logo abaixo, uma vez só
                      (fase 248): a lista repetia a mesma frase. */}
                  {plantao.passagens.length === 0 && plantao.assinaturasPendentes.length === 0
                    && plantao.escalaLancada !== false && (
                    <li className="mutetxt">Ninguém escalado para este turno.</li>
                  )}
                </ul>

                {plantao.escalaLancada === false && (
                  <div className="notice c-crit" role="status">
                    <b>Ninguém lançou a escala deste turno.</b>
                    <div className="mutetxt" style={{ marginTop: 4 }}>
                      {plantao.passagens.length === 0
                        ? 'E nenhuma passagem foi assinada. Fechar assim registra a ATA com '
                          + 'pendência: não há a quem pedir a assinatura, e o turno fica sem registro.'
                        : 'Quem esteve na casa assinou, e a ATA leva essas passagens. Sem escala, não há '
                          + 'a quem mais pedir a assinatura.'}
                    </div>
                  </div>
                )}

                {/*
                  * O CORPO DA ATA — as dezesseis seções do LIVRO ATA da Casa 03.
                  *
                  * Até 31/08/2026 a tela só listava os NOMES das seções como
                  * etiquetas, e o campo `content` da ATA nunca recebia nada:
                  * fechava-se, todo dia, uma ATA vazia. `PATCH /shifts/ata/:id`
                  * existia desde a fase 5 e não tinha por onde ser chamado.
                  *
                  * Enquanto a ATA está aberta (ou reaberta), escreve-se aqui.
                  * Fechada, o texto fica — e corrigir é reabrir e registrar a
                  * correção, que nasce ao lado com antes e depois (§12.7).
                  */}
                {secoes && (
                  <>
                    <div className="eyebrow">O livro ATA da casa</div>
                    {secoes.aviso && <Explica style={{ margin: 0 }}>{secoes.aviso}</Explica>}

                    {secoes.secoes.map((sec) => {
                      const valor = conteudo[sec.chave] ?? '';
                      const editavel = !fechada && podeFechar;
                      if (!editavel && !valor) return null;
                      return (
                        <div key={sec.chave} className={valor ? 'bloco' : 'bloco'}>
                          <small>
                            {sec.titulo}
                            {sec.obrigatoria && !valor ? ' · obrigatória' : ''}
                          </small>
                          {editavel ? (
                            <>
                              <textarea
                                aria-label={sec.titulo}
                                value={valor}
                                placeholder={sec.ajuda}
                                onChange={(e) => setConteudo(
                                  (m) => ({ ...m, [sec.chave]: e.target.value }))}
                                onBlur={() => salvarConteudo()} />
                              {sec.tipo === 'checklist_ambientes' && secoes.ambientes.length > 0 && (
                                <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                                  {/*
                                    * "Todos organizados" ESCREVE a linha de cada
                                    * ambiente, uma por uma, em vez de uma frase
                                    * só: o campo continua sendo texto de quem
                                    * assina, e a pessoa apaga ou corrige a
                                    * linha do ambiente que não estava assim.
                                    * Uma frase única ("tudo ok") não deixaria
                                    * onde escrever que o banheiro alagou.
                                    */}
                                  <button type="button" className="btn sm sec"
                                          onClick={() => setConteudo((m) => ({
                                            ...m,
                                            [sec.chave]: secoes.ambientes
                                              .map((a) => `${a.label}: organizado`).join('\n'),
                                          }))}>
                                    <Icone nome="conferido" /> Todos organizados
                                  </button>
                                  {/* Os ambientes do formulário de papel, como
                                      atalho de escrita. O registro é do
                                      AMBIENTE, nunca de quem arrumou (§3.3). */}
                                  {secoes.ambientes.map((amb) => (
                                    <button type="button" key={amb.chave} className="btn sm ghost"
                                            onClick={() => setConteudo((m) => ({
                                              ...m,
                                              [sec.chave]: `${(m[sec.chave] ?? '').trimEnd()}${
                                                m[sec.chave] ? '\n' : ''}${amb.label}: `,
                                            }))}>
                                      + {amb.label}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </>
                          ) : valor}
                        </div>
                      );
                    })}

                    {!fechada && podeFechar && (
                      <div className="mutetxt">
                        {salvando ? 'Salvando…' : 'O texto é salvo ao sair de cada campo.'}
                        {faltamObrigatorias.length > 0 && (
                          <> · Ainda em branco: <b>{faltamObrigatorias.join(', ')}</b>.</>
                        )}
                      </div>
                    )}
                    {fechada && Object.keys(conteudo).length === 0 && (
                      <p className="mutetxt" style={{ margin: 0 }}>
                        Esta ATA foi fechada sem texto nas seções.
                      </p>
                    )}
                  </>
                )}

                {/*
                  * EPISÓDIOS DO TURNO (§12.5).
                  *
                  * As duas rotas existiam desde a fase 5 e nunca tiveram porta:
                  * o que acontecia de madrugada — a briga, a saída não
                  * autorizada, a crise — ou virava texto solto numa seção da
                  * ATA, ou não era registrado. Registrado UMA vez, aparece no
                  * perfil do acolhido, na linha do tempo e nesta ATA.
                  *
                  * Fica DEPOIS do corpo da ATA de propósito: o corpo descreve o
                  * turno, o episódio descreve uma pessoa naquele turno — e
                  * misturar os dois foi o que fez o livro de papel virar um
                  * bloco de texto que ninguém encontra.
                  */}
                {/*
                  * O QUE FICOU ESCRITO NESTE TURNO (0970).
                  *
                  * É a parte que a próxima equipe lê — "a Maria não dormiu bem,
                  * fez xixi à noite" —, e cada linha tem dono: quem lê de manhã
                  * precisa saber a quem perguntar. A cor é do autor e vive na
                  * borda; o nome vem escrito, sempre.
                  */}
                <div className="eyebrow">O que ficou escrito neste turno</div>
                <Explica style={{ margin: 0 }}>
                  Cada linha fica com o nome de quem escreveu. Para corrigir, escreva outra
                  linha. É o que a equipe que entra lê antes de começar o turno.
                </Explica>

                {(plantao.linhas?.notas.length ?? 0) === 0 && (
                  <p className="mutetxt">Nada escrito neste turno ainda.</p>
                )}
                {naFila.filter((o) => o.payload.ataId === plantao.ata?.id).map((o) => (
                  <article className="card linha-ata linha-na-fila" key={o.clientOpId}>
                    <div className="row">
                      <span className="pill c-warn">
                        {o.status === 'pendente' ? 'Guardada neste aparelho' : 'Não entrou na ATA'}
                      </span>
                      <span className="mutetxt grow">{hhmm(o.happenedAt)}</span>
                    </div>
                    <p style={{ marginBottom: 0 }}>{String(o.payload.texto ?? '')}</p>
                    <p className="mutetxt" style={{ margin: 0 }}>
                      {o.status === 'pendente'
                        ? 'Sobe sozinha quando o sinal voltar, com a hora em que você escreveu.'
                        : (o.motivo ?? 'A coordenação foi avisada e decide.')}
                    </p>
                  </article>
                ))}
                <div className="stack">
                  {plantao.linhas?.notas.map((n) => (
                    <article className={`card linha-ata ${tomDoAutor(n.autorId, n.corAutor)}${n.restrita ? ' restrita' : ''}`}
                             key={n.id}>
                      <div className="row">
                        <span className={`pill ${tomDoAutor(n.autorId, n.corAutor)}`}>{n.quem}</span>
                        <EtiquetaDoCargo cargo={n.cargo} profissao={n.profissao} />
                        <span className="mutetxt grow">
                          {hhmm(n.quando)}
                          {/* A linha que chegou depois diz as duas horas (fase 358): a do
                              fato, pela qual a ATA se ordena, e a da chegada. */}
                          {n.semSinal && new Date(n.escritaEm).getTime() - new Date(n.quando).getTime() > 10 * 60_000
                            && ` · escrita sem internet, chegou às ${hhmm(n.escritaEm)}`}
                        </span>
                        {n.restrita && (
                          <span className="pill c-crit">só coordenação, técnica e líder</span>
                        )}
                      </div>
                      <p style={{ marginBottom: 0 }}>{n.texto}</p>
                      {!!n.anexos?.length && (
                        <div className="acoes anexos-da-linha" role="group" aria-label={`Anexos da linha de ${n.quem}`}>
                          {n.anexos.map((x) => (
                            <button key={x.id} type="button" className="btn sm ghost"
                                    onClick={() => setAbrindoAnexo({ id: x.id, nome: x.nome })}>
                              <Icone nome={x.tipo === 'application/pdf' ? 'documento' : 'foto'} /> {x.nome}
                            </button>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}
                </div>

                {/*
                  * A CONTAGEM do que esta pessoa não lê.
                  *
                  * Sumir por completo criaria a impressão de que não existe — e
                  * quem precisa saber que existe é justamente quem vai perguntar
                  * sobre isso. É o precedente do §13.7 com os documentos: o
                  * número, e nada além dele.
                  */}
                {(plantao.linhas?.restritasOcultas ?? 0) > 0 && (
                  <div className="notice c-mute">
                    {plantao.linhas!.restritasOcultas === 1
                      ? 'Há 1 observação restrita à coordenação, à equipe técnica e aos líderes.'
                      : `Há ${plantao.linhas!.restritasOcultas} observações restritas à coordenação, à equipe técnica e aos líderes.`}
                    {' '}O conteúdo delas não aparece aqui.
                    {/*
                      * E A PORTA DE PEDIR (1540) — *"a pessoa pode solicitar ler
                      * alguma coisa, e cabe à equipe deixar ou não"* (22/09).
                      *
                      * Ela fica AQUI, colada na frase que diz que existe algo que
                      * não se lê, e não numa aba à parte: é neste instante que a
                      * pessoa sente falta do conteúdo. Botão longe do lugar onde
                      * a falta aparece é botão que não existe.
                      *
                      * O pedido é pela ATA e não pela linha, e não é economia: quem
                      * não alcança a linha não sabe qual é, e uma lista de linhas
                      * restritas para escolher seria o vazamento que a restrição
                      * existe para impedir.
                      */}
                    {plantao.ata && (
                      <div style={{ marginTop: 8 }}>
                        {meuPedido(plantao.ata.id) ? (
                          <SituacaoDoPedido pedido={meuPedido(plantao.ata.id)!} />
                        ) : (
                          <button className="btn sm ghost" onClick={() => setPedindo(plantao.ata!.id)}>
                            Pedir para ler
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {papel !== SO_LE_A_ATA && !lendoAnterior && plantao.ata && ['rascunho', 'reaberta'].includes(plantao.ata.status) && (
                  <QuemEscreveNaAta ataId={plantao.ata.id}>
                  <div className="card stack">
                    <label className="f" htmlFor="linha-ata">
                      Escrever uma linha <small>(fica com o seu nome)</small>
                    </label>
                    <textarea id="linha-ata" rows={2} value={linha}
                              onChange={(e) => setLinha(e.target.value)}
                              placeholder="Ex.: a Maria não dormiu bem e fez xixi à noite; trocamos a roupa de cama às 4h." />
                    {plantao.linhas?.podeEscreverRestrita && (
                      <label className="row" style={{ gap: 8, alignItems: 'center' }}>
                        <input type="checkbox" checked={linhaRestrita}
                               onChange={(e) => setLinhaRestrita(e.target.checked)} />
                        <span>
                          Só para a coordenação, a equipe técnica e os líderes
                          <small className="mutetxt"> (os outros cargos veem que existe, mas não o que diz)</small>
                        </span>
                      </label>
                    )}
                    {/* Até dez fotos ou documentos na linha (fase 233): a foto do
                        curativo, o bilhete da escola, o recado da família. */}
                    <AnexosDaMensagem id="linha-anexos" anexos={anexosDaLinha} onMudar={setAnexosDaLinha}
                                      rotulo="Fotos e documentos da linha" />
                    <button className="btn block"
                            disabled={linha.trim().length < 3 || !!recusaDosAnexos(anexosDaLinha.map((a) => a.tamanho))}
                            onClick={async () => {
                              const ataId = plantao.ata!.id;
                              const limpar = () => { setLinha(''); setLinhaRestrita(false); setAnexosDaLinha([]); };
                              if (anexosDaLinha.length) {
                                /* A foto não se guarda no aparelho: sem sinal, a linha com
                                   anexo diz que não foi salva, e como salvar o texto. */
                                /* A chave da gravação também na linha com foto (363): o segundo
                                   toque depois de uma resposta perdida não grava outra linha. */
                                const anexos = paraEnviar(anexosDaLinha);
                                const conteudo = JSON.stringify(['ata.note', ataId, linha.trim(), linhaRestrita,
                                  anexos.map((a) => [a.nomeArquivo, a.conteudo.length])]);
                                const clientOpId = chaveDaGravacao(conteudo);
                                const ok = await acao(() => api(`/shifts/ata/${ataId}/notes`,
                                  { method: 'POST',
                                    body: JSON.stringify({ texto: linha.trim(), restrita: linhaRestrita, anexos, clientOpId }) })
                                  .catch((e) => {
                                    if (e instanceof SemConexao) {
                                      throw new Error(`${e.message} Sem internet, a linha só fica guardada no aparelho sem as fotos: tire os anexos e registre de novo, e junte as fotos depois numa linha nova.`);
                                    }
                                    throw e;
                                  }));
                                if (ok) { gravacaoConcluida(conteudo); limpar(); }
                                return;
                              }
                              /* A LINHA SEM SINAL (fase 358): fica guardada aqui com a hora
                                 em que foi escrita e sobe quando a internet volta. */
                              setErro(''); setAviso('');
                              try {
                                const texto = linha.trim();
                                /* O mesmo identificador no pedido e na fila: se a resposta
                                   não chegou mas a linha gravou, o reenvio não grava outra; e
                                   o segundo toque na mesma linha usa a mesma chave (363). */
                                const conteudo = JSON.stringify(['ata.note', ataId, texto, linhaRestrita]);
                                const clientOpId = chaveDaGravacao(conteudo);
                                const r = await apiOuFila<{ aviso?: string }>(`/shifts/ata/${ataId}/notes`,
                                  { method: 'POST', body: JSON.stringify({ texto, restrita: linhaRestrita, clientOpId }) },
                                  { kind: 'ata.note', houseId, clientOpId, payload: { ataId, texto, restrita: linhaRestrita } });
                                if (r.recusa) { setErro(r.recusa); return; }
                                gravacaoConcluida(conteudo);
                                limpar();
                                if (r.enfileirada) {
                                  setAviso('Sem internet. A linha ficou guardada neste aparelho, com a hora em que você escreveu, e sobe quando o sinal voltar.');
                                  return;
                                }
                                setAviso(r.resposta?.aviso ?? 'Linha registrada.');
                                await carregar();
                              } catch (e) {
                                setErro(e instanceof Error ? e.message : 'Não foi possível registrar a linha.');
                              }
                            }}>
                      {anexosDaLinha.length
                        ? `Registrar linha com ${anexosDaLinha.length} ${anexosDaLinha.length === 1 ? 'anexo' : 'anexos'}`
                        : 'Registrar linha'}
                    </button>
                  </div>
                  </QuemEscreveNaAta>
                )}

                {/*
                  * O RETORNO DA EXPERIÊNCIA FAMILIAR (1070).
                  *
                  * O MESMO componente da passagem, com o MESMO dado, servido
                  * pela mesma função. Ele vem antes dos episódios porque não é
                  * episódio: a criança ter ido passar dias com a mãe não é um
                  * fato a classificar, é o estado da casa no turno.
                  *
                  * A seção "Acolhido em experiência familiar" do livro de papel
                  * continua ali no formulário, de texto livre, e continua sendo
                  * de quem fecha a ATA — este bloco não a preenche nem a
                  * substitui. Ele mostra o que o SISTEMA já sabe, para quem
                  * escreve não precisar procurar em vinte perfis.
                  */}
                {abrindoAnexo && (
                  <FolhaArquivo titulo={abrindoAnexo.nome} legenda="Anexo da linha da ATA. A abertura fica registrada."
                    carregar={() => api(`/shifts/ata-notes/attachments/${abrindoAnexo.id}/file`)}
                    onFechar={() => setAbrindoAnexo(null)} />
                )}

                <ConvivenciasDoTurno lista={plantao.convivencias ?? []}
                                     titulo="Acolhido em experiência familiar" />

                <div className="eyebrow">Episódios do turno</div>
                <Explica style={{ margin: 0 }} resumo={<>O que aconteceu com um acolhido neste turno, descrito pelo fato.</>}>
                  O que aconteceu com um acolhido neste turno, descrito pelo fato. O tipo
                  escolhido diz o que aconteceu, e não quem a criança é. O relato não pode ser alterado depois: quem assume
                  o turno registra <b>ciência</b>, e o comentário dele nasce ao lado.
                </Explica>

                {plantao.episodios.length === 0 && (
                  <p className="mutetxt">Nenhum episódio registrado neste turno.</p>
                )}
                <div className="stack">
                  {plantao.episodios.map((ep) => (
                    <article className="card" key={ep.id}>
                      <div className="row">
                        <div className="grow">
                          <b className="ff">{ep.acolhido}</b>
                          <div className="mutetxt linhadois">
                            {hhmm(ep.quando)} · registrado por {ep.registradoPor}
                          </div>
                        </div>
                        <span className="pill c-other">
                          {secoes?.classificacoesEpisodio.find((c) => c.code === ep.classificacao)
                            ?.label ?? ep.classificacao}
                        </span>
                      </div>
                      <p style={{ margin: '8px 0 0' }}>{ep.relato}</p>

                      {ep.quemDeuCiencia.length > 0 && (
                        <ul className="lista" style={{ marginTop: 10 }}>
                          {ep.quemDeuCiencia.map((k) => (
                            <li key={k.id}>
                              <span className="pill c-ok">Ciência</span>{' '}
                              {k.quem} · {hhmm(k.quando)}
                              {k.comentario && (
                                <div className="mutetxt linhadois">{k.comentario}</div>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}

                      {DA_CIENCIA.includes(papel) && !ep.cienciaPropria && (
                        <button className="btn sec sm" onClick={() => setDandoCiencia(ep)}>
                          Registrar ciência
                        </button>
                      )}
                      {ep.cienciaPropria && (
                        <p className="mutetxt" style={{ marginBottom: 0 }}>
                          Você já registrou ciência deste episódio.
                        </p>
                      )}
                    </article>
                  ))}
                </div>

                {/* Registrar exige a ATA ABERTA: episódio é do turno que está
                    acontecendo, e o servidor recusa em ATA fechada. */}
                {papel !== SO_LE_A_ATA && !fechada && acolhidos.length > 0 && (
                  <button data-acolhe-abre="" className="btn sec block" style={{ marginTop: 12 }}
                          onClick={() => setRegistrandoEpisodio(true)}>
                    Registrar um episódio
                  </button>
                )}
                {fechada && (
                  <p className="mutetxt">
                    A ATA está fechada: episódio novo entra no plantão aberto, não neste.
                  </p>
                )}

                {/*
                  * A ATA EM FOLHA.
                  *
                  * A equipe técnica leva a ATA para a reunião, e a coordenação
                  * a leva para a Fundação. Até aqui, isso significava copiar da
                  * tela para o Word à mão — e o que chega à reunião passa a ser
                  * a memória de quem copiou.
                  */}
                {ata && (
                  /*
                   * A FOLHA VEM DO SERVIDOR.
                   *
                   * Ela era montada aqui, a partir do que a tela já tinha em
                   * mãos. Parecia economia de uma ida ao servidor, e era: o
                   * documento saía do sistema sem que o sistema soubesse.
                   */
                  <button className="btn sec sm"
                          onClick={async () => {
                            try {
                              setDocumento(await api<DocumentoWord>(`/shifts/${plantao.id}/folha`));
                            } catch (e) {
                              setErro(e instanceof Error ? e.message
                                : 'Não foi possível montar a folha da ATA.');
                            }
                          }}>
                    <Icone nome="documento" /> Ver em folha / baixar em Word
                  </button>
                )}

                {/*
                  * CORRIGIR DEPOIS DE FECHADA (§12.7).
                  *
                  * Nunca por cima: reabrir grava o estado anterior no adendo,
                  * e a correção grava o antes e o depois. Duas etapas porque
                  * são dois atos — e porque quem lê a ATA daqui a um ano
                  * precisa ver que houve correção, quando e por quê.
                  */}
                {fechada && CORRIGE_ATA.includes(papel) && (
                  <button className="btn sec sm" onClick={() => setReabrindo(true)}>
                    <Icone nome="escrever" /> Reabrir para corrigir
                  </button>
                )}
                {ata?.status === 'reaberta' && CORRIGE_ATA.includes(papel) && (
                  <>
                    <div className="notice c-warn">
                      ATA <b>reaberta</b>. O estado anterior já foi gravado no adendo. Escreva a
                      correção nas seções acima e registre — o que estava antes continua
                      consultável.
                    </div>
                    <button className="btn sm" onClick={() => setCorrigindo(true)}>
                      Registrar a correção
                    </button>
                  </>
                )}

                {adendos.length > 0 && (
                  <>
                    <div className="eyebrow">Correções desta ATA</div>
                    {adendos.map((d) => (
                      <div className="bloco compl" key={d.id}>
                        <small>
                          {TIPO_ADENDO[d.tipo] ?? d.tipo} · {d.autor} · {hhmm(d.quando)}
                        </small>
                        {d.motivo}
                        {d.antes?.conteudo && d.depois?.conteudo && (
                          <div className="mutetxt" style={{ marginTop: 6 }}>
                            {/* Quais SEÇÕES mudaram. O texto de antes não é
                                repetido aqui: quem precisa compará-lo abre o
                                registro, e a lista serve para saber ONDE
                                olhar. */}
                            Seções alteradas: {Object.keys({ ...d.antes.conteudo, ...d.depois.conteudo })
                              .filter((k) => (d.antes?.conteudo?.[k] ?? '')
                                          !== (d.depois?.conteudo?.[k] ?? ''))
                              .map((k) => secoes?.secoes.find((x) => x.chave === k)?.titulo ?? k)
                              .join(' · ') || 'nenhuma — só a situação da ATA mudou.'}
                          </div>
                        )}
                      </div>
                    ))}
                  </>
                )}

                {fechada ? (
                  <div className={`notice ${ata?.pendencias ? 'c-warn' : 'c-ok'}`}>
                    Fechada{ata?.fechadaEm ? ` às ${hhmm(ata.fechadaEm)}` : ''}.
                    {ata?.pendencias && (
                      <> Pendência registrada: {ata.pendencias} Nenhuma assinatura foi criada em
                        nome de terceiros; equipe técnica e coordenação foram avisadas.</>
                    )}
                    {' '}A cópia documental entrou na fila do arquivo.
                  </div>
                ) : podeFechar && ata ? (
                  <>
                    {faltam > 0 && (
                      <div className="notice c-warn">
                        {faltam === 1 ? 'Falta 1 passagem' : `Faltam ${faltam} passagens`}. Peça a
                        quem falta para assinar, ou feche a ATA <b>com pendência</b>, escrevendo o
                        que faltou.
                      </div>
                    )}
                    <button className="btn block" onClick={() => setFechando('casa')}>
                      Fechar a ATA da casa
                    </button>
                  </>
                ) : (
                  <Explica style={{ margin: 0 }}>
                    Quem fecha esta ATA é o Líder Diurno, o Líder Noturno Geral, a equipe
                    técnica ou a coordenação. Você lê, e o que escreveu na sua passagem já
                    está aqui.
                  </Explica>
                )}
              </div>

              <p className="mutetxt" style={{ marginTop: 12 }}>
                ATA fechada não é reescrita. Correção entra como adendo, ao lado, com autor e
                horário reais.
              </p>
            </>
          )}
        </>
      )}

      {aba === 'geral' && (
        <>
          {geralDoArquivo && (
            <button className="btn sm ghost" style={{ alignSelf: 'flex-start', marginBottom: 8 }}
                    onClick={() => { setGeralDoArquivo(false); setGeral(null); setAba('arquivo'); }}>
              ← Voltar às Atas do Mês
            </button>
          )}
          {semGeral && <div className="notice c-info">{semGeral}</div>}
          {geral && (
            <div className="card raise stack">
              <div className="row">
                <h3 className="grow" style={{ fontSize: 17, margin: 0 }}>
                  ATA Geral Noturna · {dia(geral.data)}
                </h3>
                <span className={`pill ${geral.status === 'fechada'
                  ? (geral.pendencias ? 'c-warn' : 'c-ok') : 'c-info'}`}>
                  {geral.status === 'fechada'
                    ? (geral.pendencias ? 'Fechada com pendência' : 'Fechada') : 'Aberta'}
                </span>
              </div>
              <p className="mutetxt" style={{ margin: 0 }}>
                Casa sem chamado também é indicada: a ausência de demanda é
                <b> registrada, não omitida</b>.
              </p>

              <ul className="lista">
                {geral.casas.map((c) => (
                  <li key={c.casaId} className="row">
                    <b className="ff code">{c.codigo}</b>
                    <span className="grow">
                      {c.houveContato
                        ? (c.motivo ?? 'Contato registrado.')
                        : <span className="mutetxt">Sem chamado ou visita.</span>}
                      {c.pendencias && <div className="mutetxt">Pendência: {c.pendencias}</div>}
                    </span>
                    <span className={`pill ${c.ataNoturnaConfirmada ? 'c-ok' : 'c-warn'}`}>
                      ATA da casa {c.ataNoturnaConfirmada ? 'confirmada' : 'aguardando'}
                    </span>
                  </li>
                ))}
              </ul>

              {/*
                * O QUE CONSTAVA ANTES (fase 138).
                *
                * Fica na folha, e não noutra tela: quem lê a ATA Geral precisa ver
                * a correção ao lado do que foi corrigido. **Registrar e não
                * mostrar seria pior do que não registrar** — criaria a impressão
                * de rastro onde ninguém vê rastro nenhum.
                */}
              {geral.casas.some((c) => (c.correcoes?.length ?? 0) > 0) && (
                <>
                  <div className="eyebrow">Correções desta folha</div>
                  <div className="stack">
                    {geral.casas.flatMap((c) => (c.correcoes ?? []).map((k, i) => (
                      <div className="card" key={`${c.casaId}-${i}`}>
                        <div className="row">
                          <b className="ff code">{c.codigo}</b>
                          <span className="mutetxt grow">
                            corrigido por {k.por ?? '—'} às {hhmm(k.em)}
                          </span>
                        </div>
                        <div><b>Por que:</b> {k.motivo ?? '—'}</div>
                        <div className="mutetxt">
                          <b>Antes constava:</b>{' '}
                          {[k.antes.motivo && `motivo — ${k.antes.motivo}`,
                            k.antes.acao && `o que foi feito — ${k.antes.acao}`,
                            k.antes.pendencias && `pendência — ${k.antes.pendencias}`,
                            k.antes.chegada && `chegada às ${hhmm(k.antes.chegada)}`,
                            k.antes.saida && `saída às ${hhmm(k.antes.saida)}`,
                          ].filter(Boolean).join(' · ') || 'nada preenchido nestes campos'}
                        </div>
                      </div>
                    )))}
                  </div>
                </>
              )}

              {geral.status === 'fechada' ? (
                <>
                  <div className={`notice ${geral.pendencias ? 'c-warn' : 'c-ok'}`}>
                    Assinada e fechada{geral.assinadaEm ? ` às ${hhmm(geral.assinadaEm)}` : ''}.
                    {geral.pendencias && <> Pendência: {geral.pendencias}</>}
                    {' '}Cada educador assinou apenas a própria passagem.
                  </div>
                  {/*
                    * A CORREÇÃO DEPOIS DA ASSINATURA (fase 138) — decisão de
                    * 21/09: *"quem corrige a ata é o educador líder, equipe
                    * técnica ou coordenador, tudo ficando registrado"*.
                    *
                    * Antes disto, um horário digitado errado às 3h da manhã ficava
                    * errado para sempre. O botão só aparece para os três, porque
                    * oferecer uma porta que o servidor recusa ensina a pessoa a
                    * não confiar na tela (fase 112).
                    */}
                  {CORRIGEM_GERAL.includes(papel) && (
                    <>
                      <button className="btn sec block" onClick={() => setCorrigindoLinha(geral.casas[0] ?? null)}>
                        Corrigir a linha de uma casa
                      </button>
                      <p className="mutetxt" style={{ margin: 0 }}>
                        O que constava antes <b>não se apaga</b>: fica na folha, com o seu nome e o
                        motivo ao lado.
                      </p>
                    </>
                  )}
                </>
              ) : (
                <>
                  {casasAguardando > 0 && (
                    <div className="notice c-warn">
                      {casasAguardando} casa{casasAguardando === 1 ? '' : 's'} ainda não
                      confirmou a ATA noturna. Feche <b>com pendência</b>, dizendo o que faltou.
                    </div>
                  )}
                  <button className="btn block" onClick={() => setFechando('geral')}>
                    <Icone nome="escrever" /> Assinar e fechar a ATA Geral
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}

      {corrigindoLinha && (
        <FolhaCorrigirLinha
          /* Na folha das oito, dá para trocar de casa; no Arquivo, a linha é a
             desta casa e a escolha não existe — é o que a pessoa alcança. */
          casas={corrigindoLinha.naData ? [corrigindoLinha] : (geral?.casas ?? [corrigindoLinha])}
          inicial={corrigindoLinha}
          onFechar={() => setCorrigindoLinha(null)}
          onCorrigir={async (casaId, corpo) => {
            /* Do Arquivo, pela DATA — o id da folha das oito não chega a esta
               tela. Da folha das oito, pelo id, que quem a abriu já tem. */
            if (corrigindoLinha.naData) {
              await api(`/shifts/general-night-line/${corrigindoLinha.naData}/house/${casaId}`,
                { method: 'PATCH', body: JSON.stringify(corpo) });
              setCorrigindoLinha(null);
              await consultar();
            } else {
              await api(`/shifts/general-ata/${geral?.id}/house/${casaId}`,
                { method: 'PATCH', body: JSON.stringify(corpo) });
              setCorrigindoLinha(null);
              if (geral) setGeral(await api<AtaGeral>(`/shifts/general-ata/${geral.id}`));
            }
          }} />
      )}

      {aba === 'arquivo' && (
        <>
          {/* O CALENDÁRIO (fase 206): o mês inteiro de uma vez, a manhã e a noite
              pintadas pela situação; tocar no turno abre a ATA, para ler e baixar. */}
          <CalendarioDosTurnos houseId={houseId}
            onAbrir={(plantaoId) => abrirDoArquivo(plantaoId)} />
          <div style={{ height: 12 }} />
          {/*
            * O ARQUIVO DAS ATAS.
            *
            * Duas decisões que esta aba carrega:
            *
            *  * o recorte é de CALENDÁRIO. "A semana do dia 12" é segunda a
            *    domingo e "março" é o mês inteiro, porque é assim que o pedido
            *    chega — ninguém pede "a ATA dos últimos sete dias";
            *  * o arquivo mostra a CAPA de cada ATA, não o conteúdo. Quem
            *    precisa do que foi escrito abre a ATA, e a permissão é
            *    conferida de novo lá dentro. Uma lista que já traz tudo é uma
            *    lista que vaza tudo quando alguém tira um print.
            */}
          <div className="card raise stack">
            <h3 style={{ fontSize: 17, margin: 0 }}>Atas do Mês</h3>
            <div className="mutetxt">
              O livro folheado para trás: os últimos 30 dias, um dia, uma semana ou um mês desta casa.
            </div>

            <div className="filtros" role="tablist" aria-label="Recorte">
              {([['30dias', 'Últimos 30 dias'], ['dia', 'Um dia'], ['semana', 'A semana'], ['mes', 'O mês']] as const).map(
                ([cod, label]) => (
                  <button key={cod} role="tab" aria-selected={escala === cod}
                          className={escala === cod ? 'on' : ''}
                          onClick={() => { setEscala(cod); consultar(cod, quando); }}>
                    {label}
                  </button>
                ))}
            </div>

            <div className="filtros" role="tablist" aria-label="Turno do arquivo">
              {([['ambos', 'Os dois turnos'], ['diurno', 'Só diurno'], ['noturno', 'Só noturno']] as const).map(
                ([cod, label]) => (
                  <button key={cod} role="tab" aria-selected={turnoDoArquivo === cod}
                          className={turnoDoArquivo === cod ? 'on' : ''}
                          onClick={() => setTurnoDoArquivo(cod)}>
                    {label}
                  </button>
                ))}
            </div>

            <label className="f" htmlFor="arq-data">
              Data <small>— os 30 dias, a semana e o mês são os DESTA data</small>
            </label>
            <div className="row">
              <input id="arq-data" type="date" className="grow" value={quando}
                     onChange={(e) => { setQuando(e.target.value); consultar(escala, e.target.value); }} />
              <button className="btn sm sec" onClick={() => { setQuando(''); consultar(escala, ''); }}>
                Hoje
              </button>
            </div>
          </div>

          {arquivo && (
            <>
              <p className="mutetxt" style={{ marginTop: 12 }}>
                De {dia(arquivo.de)} a {dia(arquivo.ate)} · {quantos(arquivo.dias.length, 'dia', 'dias')} com ATA.
              </p>
              <div className="notice c-info">{arquivo.notaAtaGeral}</div>
              {LE_EM_SEQUENCIA.includes(papel) && (escala === 'dia' || escala === 'semana') && atasDoArquivo(arquivo.dias).length > 0 && (
                <button className="btn block sec" style={{ marginTop: 8 }}
                        onClick={() => setLendo({
                          titulo: escala === 'dia' ? `ATAs de ${dia(arquivo.de)}` : `ATAs de ${dia(arquivo.de)} a ${dia(arquivo.ate)}`,
                          atas: atasDoArquivo(arquivo.dias),
                        })}>
                  Ler {escala === 'dia' ? 'o dia' : 'a semana'} em sequência
                  {turnoDoArquivo === 'diurno' ? ', só o diurno' : turnoDoArquivo === 'noturno' ? ', só o noturno' : ''}
                </button>
              )}
            </>
          )}

          {buscando && <div className="card"><p className="mutetxt" style={{ margin: 0 }}>Buscando…</p></div>}

          <div className="stack" style={{ marginTop: 12 }}>
            {(arquivo?.dias ?? []).filter((d) => turnoDoArquivo === 'ambos' || d[turnoDoArquivo]).map((d) => (
              <div className="card stack" key={d.data}>
                <div className="row">
                  <b className="ff grow">{dia(d.data)}</b>
                  {LE_EM_SEQUENCIA.includes(papel) && atasDoArquivo([d]).length > 0 && (
                    <button className="btn sm ghost"
                            onClick={() => setLendo({ titulo: `ATAs de ${dia(d.data)}`, atas: atasDoArquivo([d]) })}>
                      Ler o dia em sequência
                    </button>
                  )}
                </div>

                {([['diurno', 'Turno diurno', d.diurno], ['noturno', 'Turno noturno', d.noturno]] as const)
                  .filter(([cod]) => turnoDoArquivo === 'ambos' || turnoDoArquivo === cod)
                  .map(([cod, rotulo, a]) => a && (
                    <div className="bloco" key={cod}>
                      <div className="row">
                        <b className="grow">{rotulo}</b>
                        <span className={`pill ${SITUACAO[a.status]?.tom ?? 'c-mute'}`}>
                          {SITUACAO[a.status]?.rotulo ?? a.status}
                        </span>
                      </div>
                      <div className="mutetxt">
                        {quantos(a.passagens, 'passagem assinada', 'passagens assinadas')}
                        {a.assinaturasFaltantes > 0 && ` · ${a.assinaturasFaltantes} faltando`}
                        {a.episodios > 0 && ` · ${quantos(a.episodios, 'episódio', 'episódios')}`}
                        {/* Aditamento aparece na CAPA: uma ATA corrigida depois
                            precisa se anunciar antes de ser lida. */}
                        {a.aditamentos > 0 && ` · ${quantos(a.aditamentos, 'aditamento', 'aditamentos')}`}
                        {a.fechadaEm && ` · fechada às ${hhmm(a.fechadaEm)}`}
                        {a.fechadaPor && ` por ${a.fechadaPor}`}
                      </div>
                      {a.pendencias && (
                        <div className="notice c-warn" style={{ marginTop: 8 }}>
                          <b>Pendência registrada:</b> {a.pendencias}
                        </div>
                      )}
                      <button className="btn sm sec" style={{ marginTop: 8 }}
                              onClick={() => abrirDoArquivo(a.plantaoId)}>
                        Abrir esta ATA
                      </button>
                    </div>
                  ))}

                {d.geral && (
                  <div className="bloco destaque">
                    <small>ATA Geral Noturna — o que foi registrado sobre esta casa</small>
                    {d.geral.houveContato ? (
                      <>
                        {d.geral.categoria && (
                          <div className="mutetxt">
                            {CATEGORIA_GERAL[d.geral.categoria] ?? d.geral.categoria}
                            {d.geral.chegada && ` · chegou às ${hhmm(d.geral.chegada)}`}
                            {d.geral.saida && ` · saiu às ${hhmm(d.geral.saida)}`}
                          </div>
                        )}
                        {d.geral.motivo && <div>{d.geral.motivo}</div>}
                        {d.geral.acao && <div className="mutetxt">O que foi feito: {d.geral.acao}</div>}
                        {d.geral.pendencias && (
                          <div className="notice c-warn" style={{ marginTop: 8 }}>
                            <b>Ficou pendente:</b> {d.geral.pendencias}
                          </div>
                        )}
                      </>
                    ) : (
                      /* Casa sem chamado é REGISTRO, não silêncio (§12.6). */
                      <div className="mutetxt">
                        Sem chamado nesta noite. A ausência de demanda fica registrada.
                      </div>
                    )}
                    {/*
                      * O QUE CONSTAVA ANTES, NA LINHA DESTA CASA (fase 138).
                      *
                      * Aqui, e não só na folha das oito: **o Arquivo é onde a
                      * coordenação e a equipe técnica olham a linha da casa
                      * delas** — a folha completa é de quem responde pela
                      * instituição. Corrigir sem ver o que se corrigiu não é
                      * corrigir.
                      */}
                    {(d.geral.correcoes ?? []).map((k, i) => (
                      <div className="notice c-info" style={{ marginTop: 8 }} key={i}>
                        <b>Corrigido por {k.por ?? '—'}</b> às {hhmm(k.em)} — {k.motivo ?? '—'}
                        <div className="mutetxt">
                          Antes constava:{' '}
                          {[k.antes.motivo && `motivo — ${k.antes.motivo}`,
                            k.antes.acao && `o que foi feito — ${k.antes.acao}`,
                            k.antes.pendencias && `pendência — ${k.antes.pendencias}`,
                            k.antes.chegada && `chegada às ${hhmm(k.antes.chegada)}`,
                            k.antes.saida && `saída às ${hhmm(k.antes.saida)}`,
                          ].filter(Boolean).join(' · ') || 'nada preenchido nestes campos'}
                        </div>
                      </div>
                    ))}

                    {/*
                      * A PORTA DE CORRIGIR (fase 138) — decisão de 21/09:
                      * *"quem corrige a ata é o educador líder, equipe técnica ou
                      * coordenador, tudo ficando registrado para esses 3"*. Só
                      * aparece quando a folha já foi FECHADA: antes disso, quem
                      * escreve é o Líder Noturno Geral, montando a dele.
                      */}
                    {d.geral.podeCorrigir && d.geral.status === 'fechada' && (
                      <>
                        <button className="btn sm sec" style={{ marginTop: 8 }}
                                onClick={() => setCorrigindoLinha({
                                  casaId: houseId, codigo: casaLabel, nome: casaLabel,
                                  houveContato: d.geral!.houveContato,
                                  motivo: d.geral!.motivo, acao: d.geral!.acao,
                                  pendencias: d.geral!.pendencias,
                                  ataNoturnaConfirmada: false,
                                  /* A DATA, e não o id: é por ela que o servidor
                                     acha a ATA, e assim o id nunca chega aqui. */
                                  naData: d.data,
                                })}>
                          Corrigir esta linha
                        </button>
                        <p className="mutetxt" style={{ margin: '4px 0 0' }}>
                          O que constava antes <b>não se apaga</b>: fica aqui, com o seu nome e o
                          motivo ao lado.
                        </p>
                      </>
                    )}

                    {d.geral.id && (
                      <button className="btn sm ghost" style={{ marginTop: 8 }}
                              onClick={async () => {
                                setAba('geral');
                                setGeralDoArquivo(true);
                                setGeral(await api<AtaGeral>(`/shifts/general-ata/${d.geral!.id}`));
                                setSemGeral('');
                              }}>
                        Ver a folha completa das oito casas
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}

            {arquivo && arquivo.dias.length === 0 && !buscando && (
              <div className="card"><p className="mutetxt" style={{ margin: 0 }}>
                Nenhuma ATA neste período. A ATA nasce com o plantão: dia sem plantão aberto
                é dia sem ATA — e isso também é informação. Se procurava algo mais antigo,
                abra <b>O mês</b> ou escolha outra data.</p></div>
            )}
          </div>

          <p className="mutetxt" style={{ marginTop: 12 }}>
            <b>Consultar deixa rastro.</b> Fica registrado quem abriu o arquivo, de que casa e
            de que período — nunca o que estava escrito nas ATAS.
          </p>
        </>
      )}

      {reabrindo && ata && (
        <FolhaMotivo
          titulo="Reabrir a ATA para corrigir"
          explicacao={'Reabrir NÃO apaga nada. O estado atual da ATA é gravado no adendo antes '
            + 'de qualquer alteração, e o motivo que você escrever fica junto — é ele que '
            + 'explica, daqui a um ano, por que este documento foi mexido.'}
          rotulo="Por que precisa ser corrigida"
          botao="Reabrir"
          onFechar={() => setReabrindo(false)}
          onEnviar={async (motivo) => {
            const ok = await acao(() => api(`/shifts/ata/${ata.id}/reopen`, {
              method: 'POST', body: JSON.stringify({ motivo }) }));
            if (ok) setReabrindo(false);
          }} />
      )}

      {corrigindo && ata && (
        <FolhaMotivo
          titulo="Registrar a correção"
          explicacao={'A correção grava o ANTES e o DEPOIS. A versão anterior continua '
            + 'consultável; ninguém, em nenhum cargo, reescreve o que já foi assinado.'}
          rotulo="O que está sendo corrigido, e por quê"
          botao="Registrar a correção"
          onFechar={() => setCorrigindo(false)}
          onEnviar={async (motivo) => {
            const ok = await acao(() => api(`/shifts/ata/${ata.id}/amend`, {
              method: 'POST', body: JSON.stringify({ motivo, conteudo }) }));
            if (ok) setCorrigindo(false);
          }} />
      )}

      {registrandoEpisodio && ata && secoes && (
        <FolhaEpisodio
          acolhidos={acolhidos}
          classificacoes={secoes.classificacoesEpisodio}
          onFechar={() => setRegistrandoEpisodio(false)}
          onEnviar={async (dados) => {
            const ok = await acao(() => api(`/shifts/ata/${ata.id}/episodes`, {
              method: 'POST', body: JSON.stringify(dados) }));
            if (ok) setRegistrandoEpisodio(false);
          }} />
      )}

      {dandoCiencia && (
        <FolhaCiencia
          episodio={dandoCiencia}
          onFechar={() => setDandoCiencia(null)}
          onEnviar={async (comentario) => {
            const ok = await acao(() => api(`/shifts/episodes/${dandoCiencia.id}/ack`, {
              method: 'POST', body: JSON.stringify({ comentario }) }));
            if (ok) setDandoCiencia(null);
          }} />
      )}

      {/*
        * AS TRÊS FOLHAS DO PEDIDO DE LEITURA (1540). Uma folha só, com três
        * textos: pedir, decidir e retirar são atos diferentes e o gesto é o
        * mesmo — escrever por quê. Três componentes iguais divergiriam na
        * primeira correção.
        */}
      {pedindo && (
        <FolhaMotivo
          titulo="Pedir para ler as observações restritas"
          explicacao={'Escreva o que você precisa saber. Quem decide lê esta frase, e é por ela '
            + 'que decide. O pedido é desta ATA — e de mais nenhuma.'}
          exemplo="Ex.: preciso saber como a Maria passou a noite antes de dar a dose das 9h."
          minimo={10} rotulo="O que você precisa saber" botao="Pedir"
          onFechar={() => setPedindo(null)}
          onEnviar={async (motivo) => {
            if (await agir(() => api(`/shifts/ata/${pedindo}/read-request`, {
              method: 'POST', body: JSON.stringify({ motivo }),
            }))) setPedindo(null);
          }} />
      )}
      {decidindo && (
        <FolhaMotivo
          titulo={decidindo.liberar
            ? `Liberar a leitura para ${decidindo.p.quem}`
            : `Negar o pedido de ${decidindo.p.quem}`}
          explicacao={decidindo.liberar
            ? 'Escreva por que você libera. Alguém vai perguntar pela criança — quem abriu o '
              + 'registro dela, e por quê. A liberação vale para esta ATA, e você pode '
              + 'retirá-la depois.'
            : 'Escreva por que você nega. Quem pediu lê esta frase.'}
          exemplo={decidindo.liberar
            ? 'Ex.: a observação é sobre o sono, e a Enfermagem precisa dela para a dose.'
            : 'Ex.: a observação é da conversa com a Vara; a técnica fala com você hoje.'}
          minimo={10} rotulo="Motivo" botao={decidindo.liberar ? 'Liberar' : 'Negar'}
          onFechar={() => setDecidindo(null)}
          onEnviar={async (motivo) => {
            if (await agir(() => api(`/shifts/ata-read-requests/${decidindo.p.id}/decide`, {
              method: 'POST',
              body: JSON.stringify({ liberar: decidindo.liberar, motivo }),
            }))) setDecidindo(null);
          }} />
      )}
      {retirando && (
        <FolhaMotivo
          titulo={`Retirar a liberação de ${retirando.quem}`}
          explicacao={'Escreva por que a liberação sai. Quem foi liberado vai perguntar — e o '
            + 'pedido, a liberação e a retirada continuam todos registrados.'}
          exemplo="Ex.: a dúvida foi resolvida na reunião de equipe de hoje."
          minimo={10} rotulo="Motivo" botao="Retirar"
          onFechar={() => setRetirando(null)}
          onEnviar={async (motivo) => {
            if (await agir(() => api(`/shifts/ata-read-requests/${retirando.id}/revoke`, {
              method: 'POST', body: JSON.stringify({ motivo }),
            }))) setRetirando(null);
          }} />
      )}

      {lendo && <LeituraEmSequencia titulo={lendo.titulo} atas={lendo.atas} onFechar={() => setLendo(null)} />}

      {fechando && (
        <FolhaFechar
          qual={fechando}
          faltam={fechando === 'casa' ? faltam : casasAguardando}
          onFechar={() => setFechando(null)}
          onConfirmar={async (comPendencia, motivoPendencia) => {
            // Uma chave só, e ela é a pendência: fechar "consolidada" é fechar
            // sem pendência. O servidor não tem um booleano à parte, porque a
            // frase escrita É o registro.
            const corpo = JSON.stringify({ pendencias: comPendencia ? motivoPendencia : null });
            // Escritas por extenso, e não escolhidas numa variável: a rota
            // montada some do teste de contrato, e fechar a ATA da casa e
            // assinar a Geral Noturna são atos distintos, com destinatários
            // distintos. Se uma delas mudar de nome no servidor, é aqui que
            // precisa quebrar.
            const ok = await acao(() => fechando === 'casa'
              ? api(`/shifts/ata/${ata?.id}/close`, { method: 'POST', body: corpo })
              : api(`/shifts/general-ata/${geral?.id}/sign`, { method: 'POST', body: corpo }));
            if (ok) setFechando(null);
          }} />
      )}

      {documento && (
        <FolhaDocumento doc={documento} onFechar={() => setDocumento(null)}
                        exportar={(finalidade) => api<ArquivoGerado>(
                          `/shifts/${plantao!.id}/export`,
                          { method: 'POST', body: JSON.stringify({ finalidade }) })} />
      )}
    </>
  );
}

/**
 * A FOLHA DO MOTIVO — reabertura e correção.
 *
 * O mínimo de quinze caracteres não é capricho: "erro" e "ajuste" não
 * explicam nada a quem ler a ATA no ano que vem, e é justamente essa pessoa
 * que o adendo existe para servir. O servidor recusa abaixo disso; a tela
 * segura o botão antes, para a recusa não chegar depois de escrever.
 */
function FolhaMotivo({ titulo, explicacao, rotulo, botao, minimo = 15, exemplo,
                      onFechar, onEnviar }: {
  titulo: string; explicacao: string; rotulo: string; botao: string;
  /*
   * O PISO E O EXEMPLO VIRARAM PARÂMETRO na fase 145, e não por gosto de
   * generalizar: o pedido de leitura da observação restrita (1540) usa esta mesma
   * folha e o piso dele é DEZ — o do relato, do "se necessário" e da retirada da
   * portaria —, enquanto a reabertura da ATA pede QUINZE. Escrever um segundo
   * componente igual seria o mapa `VINCULO` outra vez: dois lugares com a mesma
   * verdade divergem na primeira correção. Os padrões são os da reabertura, que
   * é quem já usava a folha.
   */
  minimo?: number; exemplo?: string;
  onFechar: () => void; onEnviar: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState('');
  const pode = motivo.trim().length >= minimo;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-mot"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-mot">{titulo}</h3>
        <div className="notice c-info">{explicacao}</div>
        <label className="f" htmlFor="mot-txt">
          {rotulo} <small>— pelo menos {minimo} caracteres</small>
        </label>
        <textarea id="mot-txt" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder={exemplo
                    ?? 'Ex.: o horário do acionamento da Enfermagem foi anotado como 21h e o correto é 23h10.'} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode} onClick={() => onEnviar(motivo.trim())}>
            {botao}
          </button>
        </div>
      </div>
    </div>
  );
}

function FolhaFechar({ qual, faltam, onFechar, onConfirmar }: {
  qual: 'casa' | 'geral'; faltam: number; onFechar: () => void;
  onConfirmar: (comPendencia: boolean, motivo: string) => void;
}) {
  const [comPendencia, setComPendencia] = useState(faltam > 0);
  const [motivo, setMotivo] = useState('');
  const pode = !comPendencia || motivo.trim().length >= 10;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-ata"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-ata">
          Fechar a {qual === 'casa' ? 'ATA da casa' : 'ATA Geral Noturna'}
        </h3>
        <div className="notice c-info">
          O fechamento leva o <b>seu nome</b> e o horário de agora. Ele não cria assinatura
          de mais ninguém.
        </div>

        <label className="f">Como fechar</label>
        <div className="opts">
          <button type="button" className="opt c-ok" aria-pressed={!comPendencia}
                  disabled={faltam > 0} onClick={() => setComPendencia(false)}>
            Tudo assinado — fechar consolidada
          </button>
          <button type="button" className="opt c-warn" aria-pressed={comPendencia}
                  onClick={() => setComPendencia(true)}>
            Fechar com pendência
          </button>
        </div>
        {faltam > 0 && (
          <p className="mutetxt">
            Ainda falta{faltam === 1 ? '' : 'm'} {faltam} assinatura{faltam === 1 ? '' : 's'}.
            Fechar como consolidada afirmaria algo que não aconteceu.
          </p>
        )}

        {comPendencia && (
          <>
            <label className="f" htmlFor="mot-ata">
              Qual é a pendência <small>— quem faltou e por quê, até onde você sabe</small>
            </label>
            <textarea id="mot-ata" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                      placeholder="Ex.: passagem de Joana Lima ausente; saiu antes do fim do turno para atendimento." />
          </>
        )}

        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode}
                  onClick={() => onConfirmar(comPendencia, motivo)}>
            Confirmar fechamento
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * A FOLHA DO EPISÓDIO (§12.5).
 *
 * Três coisas que ela faz de propósito:
 *
 *  * **o acolhido é escolhido pelo nome, numa lista da casa.** Digitar o nome
 *    às 3h da manhã acerta o perfil errado, e o registro é imutável — não há
 *    como corrigir depois de gravado;
 *  * **a classificação vem do servidor**, e descreve o FATO. A tela não inventa
 *    opção nenhuma, e não existe campo de gravidade: classificar a criança é
 *    proibido (§2);
 *  * **o horário é editável.** O episódio de 2h20 costuma ser escrito às 6h, na
 *    troca do turno, e gravá-lo com a hora do formulário é perder o único dado
 *    que a próxima leitura vai querer.
 */
function FolhaEpisodio({ acolhidos, classificacoes, onFechar, onEnviar }: {
  acolhidos: AcolhidoDaCasa[];
  classificacoes: { code: string; label: string }[];
  onFechar: () => void;
  onEnviar: (dados: { acolhidoId: string; classificacao: string;
                      relato: string; happenedAt?: string }) => void;
}) {
  const [acolhidoId, setAcolhidoId] = useState('');
  const [classificacao, setClassificacao] = useState('');
  const [relato, setRelato] = useState('');
  const [quando, setQuando] = useState('');
  const pode = acolhidoId !== '' && classificacao !== '' && relato.trim().length >= 10;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-epi"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-epi">Registrar um episódio</h3>
        <div className="notice c-info">
          Registrado <b>uma única vez</b>: aparece no perfil do acolhido, na linha do tempo e
          nesta ATA. O relato <b>não pode ser alterado depois</b> — quem discordar ou tiver algo
          a acrescentar registra ciência com comentário próprio, ao lado.
        </div>

        <label className="f" htmlFor="epi-quem">Acolhido</label>
        <select id="epi-quem" value={acolhidoId} onChange={(e) => setAcolhidoId(e.target.value)}>
          <option value="">Escolha…</option>
          {acolhidos.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
        </select>

        <label className="f">O que foi <small>— a classificação é do fato</small></label>
        <div className="opts">
          {classificacoes.map((c) => (
            <button type="button" key={c.code} className="opt c-other"
                    aria-pressed={classificacao === c.code}
                    onClick={() => setClassificacao(c.code)}>
              {c.label}
            </button>
          ))}
        </div>

        <label className="f" htmlFor="epi-relato">
          O que aconteceu <small>— fato, hora e o que foi feito</small>
        </label>
        <textarea id="epi-relato" value={relato} onChange={(e) => setRelato(e.target.value)}
                  placeholder="Ex.: por volta das 2h20 acordou chorando e não quis voltar para o quarto; ficou na sala com a educadora até as 3h e dormiu em seguida." />

        <label className="f" htmlFor="epi-quando">
          Quando aconteceu <small>— em branco, vale a hora de agora</small>
        </label>
        <input id="epi-quando" type="datetime-local" value={quando}
               onChange={(e) => setQuando(e.target.value)} />

        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode} onClick={() => onEnviar({
            acolhidoId, classificacao, relato: relato.trim(),
            happenedAt: quando ? isoDoCampo(quando) : undefined,
          })}>
            Registrar episódio
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * A FOLHA DA CIÊNCIA (§12.5).
 *
 * O comentário é OPCIONAL, e a folha diz isso com todas as letras: obrigar a
 * escrever para poder registrar que leu produz "ciente" repetido vinte vezes,
 * que é o mesmo que não ter registro nenhum. O relato do colega aparece inteiro
 * acima do campo — dar ciência do que não se leu não é ciência.
 */
function FolhaCiencia({ episodio, onFechar, onEnviar }: {
  episodio: Episodio; onFechar: () => void; onEnviar: (comentario?: string) => void;
}) {
  const [comentario, setComentario] = useState('');

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-cie"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-cie">Ciência do episódio · {episodio.acolhido}</h3>
        <div className="bloco">
          <small>O que foi registrado</small>
          {episodio.relato}
        </div>
        <p className="mutetxt">
          Registrar ciência não altera nada do que está acima e não é concordância: é o registro
          de que você leu. Se tiver algo a acrescentar, escreva — o seu texto nasce ao lado, com
          o seu nome, e o relato original continua como foi escrito.
        </p>

        <label className="f" htmlFor="cie-txt">
          Comentário <small>— opcional</small>
        </label>
        <textarea id="cie-txt" value={comentario} onChange={(e) => setComentario(e.target.value)}
                  placeholder="Ex.: acompanhei pela manhã; ela acordou bem e foi para a escola no horário." />

        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow"
                  onClick={() => onEnviar(comentario.trim() || undefined)}>
            Registrar ciência
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * CORRIGIR A LINHA DE UMA CASA NA ATA GERAL (fase 138).
 *
 * A folha abre com o que está escrito hoje, e não em branco: corrigir é mexer no
 * que existe, e um formulário vazio faria a pessoa apagar sem querer o que
 * estava certo — os campos em branco chegam como `null` e o servidor mantém o
 * valor anterior, mas quem digita não sabe disso, e tela que depende de o usuário
 * saber de uma regra invisível é tela que erra às 3h da manhã.
 *
 * O MOTIVO É OBRIGATÓRIO, e a folha diz por quê: a linha já foi lida por alguém.
 * Mudá-la sem dizer por quê deixa o leitor de amanhã com duas versões e nenhuma
 * explicação.
 */
function FolhaCorrigirLinha({ casas, inicial, onFechar, onCorrigir }: {
  casas: CasaGeral[];
  inicial: CasaGeral;
  onFechar: () => void;
  onCorrigir: (casaId: string, corpo: Record<string, unknown>) => Promise<void>;
}) {
  const [casaId, setCasaId] = useState(inicial.casaId);
  const casa = casas.find((c) => c.casaId === casaId) ?? inicial;
  const [motivo, setMotivo] = useState(casa.motivo ?? '');
  const [acao, setAcao] = useState(casa.acao ?? '');
  const [pendencias, setPendencias] = useState(casa.pendencias ?? '');
  const [porQue, setPorQue] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const pode = porQue.trim().length >= 10 && !salvando;

  /* Trocar de casa recarrega os campos com o que ESTÁ escrito nela. */
  function trocarCasa(id: string) {
    const nova = casas.find((c) => c.casaId === id);
    setCasaId(id);
    setMotivo(nova?.motivo ?? '');
    setAcao(nova?.acao ?? '');
    setPendencias(nova?.pendencias ?? '');
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-cor"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-cor">Corrigir a linha de uma casa</h3>
        <div className="notice c-info">
          Esta ATA Geral já foi assinada. <b>O que constava antes não se apaga</b>: fica na folha,
          com o seu nome e o motivo ao lado.
        </div>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}

        <label className="f" htmlFor="cor-casa">Casa</label>
        <select id="cor-casa" value={casaId} onChange={(e) => trocarCasa(e.target.value)}>
          {casas.map((c) => (
            <option key={c.casaId} value={c.casaId}>{c.codigo} — {c.nome}</option>
          ))}
        </select>

        <label className="f" htmlFor="cor-mot">Motivo do chamado</label>
        <textarea id="cor-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)} />

        <label className="f" htmlFor="cor-acao">O que foi feito</label>
        <textarea id="cor-acao" value={acao} onChange={(e) => setAcao(e.target.value)} />

        <label className="f" htmlFor="cor-pend">Ficou pendente</label>
        <textarea id="cor-pend" value={pendencias}
                  onChange={(e) => setPendencias(e.target.value)} />

        <label className="f" htmlFor="cor-porque">
          Por que está sendo corrigido <small>— obrigatório, e fica na folha</small>
        </label>
        <textarea id="cor-porque" value={porQue} onChange={(e) => setPorQue(e.target.value)}
                  placeholder="Ex.: o horário de chegada estava 03:40; o registro da portaria mostra 03:10." />

        <div className="row rodape">
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!pode}
                  onClick={async () => {
                    setSalvando(true); setErro('');
                    try {
                      await onCorrigir(casaId, {
                        motivo: motivo.trim() || null,
                        acao: acao.trim() || null,
                        pendencias: pendencias.trim() || null,
                        motivoDaCorrecao: porQue.trim(),
                      });
                    } catch (e) {
                      setErro(e instanceof Error ? e.message : 'Não foi possível corrigir.');
                    } finally {
                      setSalvando(false);
                    }
                  }}>
            {salvando ? 'Corrigindo…' : 'Corrigir com o meu nome'}
          </button>
        </div>
        {!pode && !salvando && (
          <p className="mutetxt" style={{ marginBottom: 0 }}>
            Escreva por que a linha está sendo corrigida. É o que explica as duas versões a quem
            ler esta folha depois.
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * A SITUAÇÃO DO MEU PEDIDO (1540).
 *
 * Quatro situações e não um booleano: *esperando* não é *negado*, e quem pediu
 * ontem e ainda não teve resposta não pode ler "negado". A cor é de ESTADO
 * OPERACIONAL — o que exige ação, o que está resolvido —, nunca juízo sobre
 * quem pediu ou sobre quem decidiu.
 */
function SituacaoDoPedido({ pedido }: { pedido: PedidoDeLeitura }) {
  if (pedido.situacao === 'esperando') {
    return (
      <div className="notice c-info" role="status">
        O seu pedido está esperando resposta, com o motivo que você escreveu.
      </div>
    );
  }
  if (pedido.situacao === 'liberado') {
    return (
      <div className="notice c-ok" role="status">
        <b>Liberado</b> por {pedido.decididoPor}: {pedido.motivoDaDecisao}
        {' '}As observações restritas desta ATA aparecem acima.
      </div>
    );
  }
  return (
    <div className="notice c-warn" role="status">
      A liberação foi retirada por {pedido.retiradoPor}: {pedido.motivoDaRetirada}
    </div>
  );
}

/**
 * QUEM ESCREVE NA ATA DE OUTRO TURNO (fase 281, decisão de 06/11).
 *
 * Quem está na escala do turno (e a técnica, a coordenação, a Enfermagem e o líder
 * do turno) vê a caixa da linha. Quem não está vê o pedido: escreve o motivo, e o
 * líder do turno ou a coordenação autoriza ou recusa, com o nome e a hora. Quem
 * decide vê os pedidos desta ATA logo acima da caixa.
 */
interface PedidoDeEscrita {
  id: string; quem: string; motivo: string; pedidoEm: string;
  situacao: 'esperando' | 'autorizado' | 'recusado';
  decidiu: string | null; decididoEm: string | null; motivoDaDecisao: string | null;
}
function QuemEscreveNaAta({ ataId, children }: { ataId: string; children: React.ReactNode }) {
  const [estado, setEstado] = useState<{ podeEscrever: boolean; decide: boolean; pedidos: PedidoDeEscrita[] } | null>(null);
  const [motivo, setMotivo] = useState('');
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');
  const carregar = useCallback(async () => {
    try { setEstado(await api(`/shifts/ata/${ataId}/write-requests`)); }
    catch { setEstado({ podeEscrever: true, decide: false, pedidos: [] }); }
  }, [ataId]);
  useEffect(() => { void carregar(); }, [carregar]);
  const hora = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  if (!estado) return null;
  const esperando = estado.pedidos.filter((x) => x.situacao === 'esperando');
  const decidir = async (id: string, autoriza: boolean) => {
    setErro(''); setAviso('');
    try {
      const r = await api<{ aviso: string }>(`/shifts/ata-write-requests/${id}/decide`, { method: 'POST', body: JSON.stringify({ autoriza }) });
      setAviso(r.aviso); await carregar();
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível responder.'); }
  };
  return (
    <>
      {/* A âncora do atalho Escrever na ATA (fase 316): vale para quem escreve e para
          quem precisa pedir, que chega aqui e lê o que fazer. */}
      <span id="escrever-na-ata" />
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {aviso && <div className="notice c-ok" role="status">{aviso}</div>}
      {estado.decide && esperando.length > 0 && (
        <div className="card stack">
          <b className="ff">Pedidos para escrever nesta ATA</b>
          {esperando.map((x) => (
            <div key={x.id} className="bloco">
              <div><b>{x.quem}</b> <span className="mutetxt">· {hora(x.pedidoEm)}</span></div>
              <div className="mutetxt">{x.motivo}</div>
              <div className="row" style={{ gap: 8, marginTop: 6 }}>
                <button className="btn sm" onClick={() => decidir(x.id, true)}>Autorizar</button>
                <button className="btn sm sec" onClick={() => decidir(x.id, false)}>Recusar</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {estado.podeEscrever ? children : (
        <div className="card stack">
          <b className="ff">Você não está na escala deste turno</b>
          <p className="mutetxt" style={{ margin: 0 }}>
            Para escrever nesta ATA, peça ao líder do turno ou à coordenação. O pedido e a resposta ficam registrados.
          </p>
          {estado.pedidos.map((x) => (
            <div key={x.id} className={`notice ${x.situacao === 'autorizado' ? 'c-ok' : x.situacao === 'recusado' ? 'c-warn' : 'c-info'}`}>
              Pedido de {hora(x.pedidoEm)}: {x.situacao === 'esperando' ? 'esperando resposta.'
                : `${x.situacao} por ${x.decidiu} em ${hora(x.decididoEm)}${x.motivoDaDecisao ? `. ${x.motivoDaDecisao}` : '.'}`}
            </div>
          ))}
          {!estado.pedidos.some((x) => x.situacao === 'esperando') && (
            <>
              <label className="f" htmlFor="pedido-escrita">Por que você precisa escrever neste turno?</label>
              <textarea id="pedido-escrita" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)}
                        placeholder="Ex.: fiquei até as 21h e acompanhei a volta do Bruno da visita." />
              <button className="btn block" disabled={motivo.trim().length < 5} onClick={async () => {
                setErro(''); setAviso('');
                try {
                  const r = await api<{ aviso: string }>(`/shifts/ata/${ataId}/write-request`, { method: 'POST', body: JSON.stringify({ motivo: motivo.trim() }) });
                  setAviso(r.aviso); setMotivo(''); await carregar();
                } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível pedir.'); }
              }}>Pedir para escrever neste turno</button>
            </>
          )}
        </div>
      )}
    </>
  );
}
