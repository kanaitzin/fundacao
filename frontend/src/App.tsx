import { marcarChegada } from './chegou-aqui';
import { useEffect, useState } from 'react';
import {
  aplicarTema, nomeDoTema, temaAtual, temaGuardado, TEMAS, type Tema,
  LETRAS, letraGuardada, aplicarLetra, type Letra, escuroANoiteLigado, ligarEscuroANoite,
} from './tema';
import { Icone } from './icones';
import { Cargo, EtiquetaDoCargo } from './cargos';
import { PORTAS, GRUPOS, colunaCurta, irmasDe, irmaQueAbre, porOrdemAlfabetica } from './portas';
import { BarreiraDeErro } from './barreira-de-erro';
import { AvisoNoCelular, desligarAoSair } from './aviso-no-celular';
import { CameraNesteAparelho } from './camera';
import { DitadoNosCampos } from './ditado';
import { CuidadoComAsPalavras } from './cuidado-com-as-palavras';
import { TravaPorTempoParado } from './tempo-parado';
import { AvisoDeVersaoNova, guardarNoAparelho } from './versao-nova';
import { MarcaDagua } from './marca-dagua';
import { FolhaDosFavoritos, useFavoritos, useNoMonitor, useToqueLongo, type TelaEscolhivel } from './favoritos';
import { MAXIMO_DE_FAVORITOS } from '../../backend/src/modules/identity/favoritos.regra';
import { sobDemanda, trazerAsTelas } from './tela-sob-demanda';
import { Registrar } from './registrar';
import { api, setToken, ligarFilaAoServidor, quandoASessaoTerminar, casaAbertaNaTela } from './api';
import { definirAutor } from './fila-offline';
import logo from './assets/logo.png';
import logoClara from './assets/logo-clara.svg';
import { definirQuemAssina } from './quem-assina';
import { Login } from './screens/Login';
import { PrimeiroAcesso } from './screens/PrimeiroAcesso';
import { SenhaPessoal } from './screens/SenhaPessoal';
import { ALCANCE_POR_CARGO } from '../../backend/src/modules/identity/alcance';
import { SeloDaFila } from './screens/SeloDaFila';

/* AS TELAS, UMA PEÇA CADA (fase 395): a entrada desce primeiro e estas vêm atrás, nesta ordem.
   A ordem é a da descida: as quatro abas do turno na frente. */
const Dia = sobDemanda(() => import('./screens/Dia').then((m) => m.Dia));
const AcolheAI = sobDemanda(() => import('./acolhe').then((m) => m.AcolheAI), { discreta: true });
const Chamada = sobDemanda(() => import('./screens/Chamada').then((m) => m.Chamada));
const Acolhidos = sobDemanda(() => import('./screens/Acolhidos').then((m) => m.Acolhidos));
const Passagem = sobDemanda(() => import('./screens/Passagem').then((m) => m.Passagem));
const Ata = sobDemanda(() => import('./screens/Ata').then((m) => m.Ata));
const Avisos = sobDemanda(() => import('./screens/Avisos').then((m) => m.Avisos));
const Saude = sobDemanda(() => import('./screens/Saude').then((m) => m.Saude));
const Ocorrencias = sobDemanda(() => import('./screens/Ocorrencias').then((m) => m.Ocorrencias));
const Acompanhamentos = sobDemanda(() => import('./screens/Acompanhamentos').then((m) => m.Acompanhamentos));
const Agenda = sobDemanda(() => import('./screens/Agenda').then((m) => m.Agenda));
const Alinhamentos = sobDemanda(() => import('./screens/Alinhamentos').then((m) => m.Alinhamentos));
const Arquivo = sobDemanda(() => import('./screens/Arquivo').then((m) => m.Arquivo));
const CamposDoPerfil = sobDemanda(() => import('./screens/CamposDoPerfil').then((m) => m.CamposDoPerfil));
const Cofre = sobDemanda(() => import('./screens/Cofre').then((m) => m.Cofre));
const Cozinha = sobDemanda(() => import('./screens/Cozinha').then((m) => m.Cozinha));
const DiaDasUnidades = sobDemanda(() => import('./screens/DiaDasUnidades').then((m) => m.DiaDasUnidades));
const Encontros = sobDemanda(() => import('./screens/Encontros').then((m) => m.Encontros));
const Equipe = sobDemanda(() => import('./screens/Equipe').then((m) => m.Equipe));
const Escala = sobDemanda(() => import('./screens/Escala').then((m) => m.Escala));
const Financeiro = sobDemanda(() => import('./screens/Financeiro').then((m) => m.Financeiro));
const Guia = sobDemanda(() => import('./screens/Guia').then((m) => m.Guia));
const Implantacao = sobDemanda(() => import('./screens/Implantacao').then((m) => m.Implantacao));
const Internacao = sobDemanda(() => import('./screens/Internacao').then((m) => m.Internacao));
const Metricas = sobDemanda(() => import('./screens/Metricas').then((m) => m.Metricas));
const Painel = sobDemanda(() => import('./screens/Painel').then((m) => m.Painel));
const PainelPlantao = sobDemanda(() => import('./screens/PainelPlantao').then((m) => m.PainelPlantao));
const Periodo = sobDemanda(() => import('./screens/Periodo').then((m) => m.Periodo));
const Portaria = sobDemanda(() => import('./screens/Portaria').then((m) => m.Portaria));
const Ranking = sobDemanda(() => import('./screens/Ranking').then((m) => m.Ranking));
const Rotina = sobDemanda(() => import('./screens/Rotina').then((m) => m.Rotina));
const Setores = sobDemanda(() => import('./screens/Setores').then((m) => m.Setores));
const Sincronizacao = sobDemanda(() => import('./screens/Sincronizacao').then((m) => m.Sincronizacao));
const Sugestoes = sobDemanda(() => import('./screens/Sugestoes').then((m) => m.Sugestoes));
const Trabalho = sobDemanda(() => import('./screens/Trabalho').then((m) => m.Trabalho));
const TrabalhoSocial = sobDemanda(() => import('./screens/TrabalhoSocial').then((m) => m.TrabalhoSocial));
const Transferencias = sobDemanda(() => import('./screens/Transferencias').then((m) => m.Transferencias));

interface Me {
  id: string; email: string; fullName: string; role: string;
  mustChangePassword: boolean;
  /** A conta ainda não tem senha nenhuma: o primeiro acesso é criá-la. */
  semSenha?: boolean;
  assignments: { code: string; name: string; role: string }[];
  /** A Subgerência (fase 176): coordenação que alcança as oito casas. */
  todasAsCasas?: boolean;
  /** A profissão de quem é da equipe técnica (identity/1722): Assistente social, Psicóloga. */
  profissao?: string | null;
  /** O líder da portaria (fase 353): cadastra os porteiros das casas. */
  liderDaPortaria?: boolean;
}
interface House { id: string; code: string; name: string; kind: string; address?: string | null }

/** Cor por tipo de unidade — categoria, nunca ranking entre casas. */
const KIND_TONE: Record<string, string> = { casa_lar: 'c-move', abrigo_institucional: 'c-brand' };

/** As telas que não são do turno; a aba "Mais" fica acesa quando uma delas está aberta.
    Desde a fase 379 também toda porta da folha Mais (a Cozinha, a Portaria, os Encontros
    e o Financeiro ficavam fora desta lista, e a barra do pé não acendia nada). */
const OUTRAS = new Set(['agenda', 'equipe', 'casas', 'saude', 'internacao', 'impacto', 'ocorrencias', 'ata',
  'cofre', 'transferencias', 'acompanhamentos', 'arquivo', 'setores', 'unidades', 'plantao', 'trabalho', 'periodo', 'metricas',
  'rotina', 'escala', 'alinhamentos', 'painel', 'sincronizacao', 'implantacao', 'sugestoes', 'guia', 'ranking']);
/* O sino é de todo mundo: não há cargo que não receba escalonamento. */


/**
 * O MENU VEM DO ALCANCE PUBLICADO — não de listas paralelas.
 *
 * Até 31/08 as abas de baixo (Dia, Chamada, Acolhidos, Passagem) e metade do
 * "Mais" não tinham guarda NENHUMA: eram iguais para os nove cargos. A COZINHA
 * — que por regra vê uma tela só — enxergava o dia, a chamada, o perfil dos
 * acolhidos, a passagem, as ocorrências e a ATA. Para saber que a Alice não
 * come amendoim, ela passava pelo caso de cada criança.
 *
 * Havia constantes (VE_SAUDE, VE_COFRE…) para as outras telas, e elas eram uma
 * segunda fonte de verdade ao lado de `alcance.ts`. Agora é uma só: o menu
 * pergunta ao mesmo mapa que a página "O que cada setor enxerga" mostra. Se as
 * duas divergirem, é porque alguém mudou o mapa — e aí mudam as duas juntas.
 *
 * Continua valendo: esconder o botão é gentileza com quem usa. A proteção mora
 * no banco, e o servidor recusa de novo por baixo.
 */
const ALCANCE = new Map(ALCANCE_POR_CARGO.map(
  (a) => [a.cargo, new Set(a.areas.map((x) => x.area))] as const));
const alcanca = (papel: string, area: string) => ALCANCE.get(papel)?.has(area) ?? false;


/**
 * Seletor de cargo — só aparece no protótipo.
 * Permite alternar entre funções sem sair do sistema, para avaliação do design.
 */
/** O que cada aba do turno faz, dito à Acolhe+AI como as portas já dizem (fase 195). */
const FRASE_DAS_ABAS: Record<string, string> = {
  metricas: 'Os números das casas, sem ranking.',
  dia: 'A linha do dia da casa: atividades, doses, compromissos e o que espera alguém.',
  chamada: 'Quem está na casa em cada turno, quem está fora e por quê.',
  acolhidos: 'O perfil de cada criança, com saúde, escola, família, visitas e o dossiê.',
  passagem: 'A passagem do plantão, assinada por cada um, e o calendário dos plantões do mês.',
};

const CARGOS_DEMO = [
  /* O MARCELO É A SUBGERÊNCIA (plano de 06/11): o atalho dele entra nas oito casas, com a
     setinha da casa no alto. A coordenação de uma casa é a da Casa 03. */
  { value: 'coordenacao_geral',   label: 'Subgerente' },
  { value: 'coordenador',         label: 'Coordenação da casa' },
  { value: 'equipe_tecnica',      label: 'Equipe técnica' },
  { value: 'educador',            label: 'Educador social' },
  { value: 'lider_diurno',        label: 'Líder Diurno' },
  { value: 'lider_noturno_geral', label: 'Líder Noturno' },
  { value: 'enfermagem',          label: 'Enfermagem' },
  { value: 'gestor_geral',        label: 'Gestor Geral' },
  /* A PORTARIA ENTROU em 26/09 (fase 160), com login mínimo: uma tela só, o
     portão. É o caminho inverso do da cozinha, abaixo — e pela mesma razão
     está aqui: quem decide precisa ver com os olhos de quem vai usar. */
  { value: 'portaria',            label: 'Portaria' },
  /*
   * A COZINHA SAIU DAQUI em 09/09/2026, por decisão da Fundação: ela não entra
   * no sistema por enquanto. O cargo continua existindo no banco — ocultar é
   * reversível numa linha, apagar exigiria migração destrutiva —, mas não se
   * oferece para ninguém escolher.
   *
   * A tela não sumiu: virou "Cozinha — pedidos e restrições", e agora pertence
   * a quem trabalha na casa, que é quem pede o lanche e gera as folhas.
   */
];

/*
 * A COR DA TELA (fase 182). Eram três temas numa roda; com sete, rodar um por
 * um pediria seis toques para voltar ao claro. O botão abre uma folha com
 * todos lado a lado, e a amostra de cada um.
 */
/** O nome da cor escolhida neste aparelho, para o rótulo do botão que abre a folha. */
const rotuloDoTema = () =>
  `Escolher a cor da tela e o tamanho da letra (agora: ${nomeDoTema(temaGuardado() ?? temaAtual())})`;

/*
 * A FOLHA DA COR E DA LETRA. Mora no App, e não dentro do botão: no celular o
 * botão está na folha da conta (fase 184), e uma folha aberta por cima da
 * outra deixava dois "Fechar" na tela. Quem abre esta fecha a da conta antes.
 */
/*
 * A FOLHA DAS DUAS VISÕES (fase 299, plano de 06/11 e a decisão de 15/09 do §10 item 1).
 * Quem responde por mais de uma casa escolhe aqui como quer olhar: as oito juntas
 * (os números, ou o dia das unidades, conforme o cargo) ou uma casa por inteiro.
 * As casas vão na ordem do código, sem número ao lado: comparar casas não é a pergunta.
 */
function FolhaDaCasa({ casas, aberta, minha, todas, onEscolher, onTodas, onFechar }: {
  casas: House[]; aberta: string | null; minha: string | null;
  todas: { titulo: string; texto: string } | null;
  onEscolher: (h: House) => void; onTodas: () => void; onFechar: () => void;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-casa"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-casa">O que você quer ver?</h3>
        {todas && (
          <button className="visao-todas" aria-current={aberta === null ? 'true' : undefined}
                  onClick={onTodas}>
            <span className="visao-icone" aria-hidden="true"><Icone nome="unidades" tamanho={26} /></span>
            <span className="visao-texto">
              <b>{todas.titulo}</b>
              <span>{todas.texto}</span>
            </span>
            {aberta === null && <span className="pill c-info">aberta agora</span>}
          </button>
        )}
        <div className="eyebrow">Uma casa por inteiro</div>
        <div className="casas-lista">
          {casas.map((h) => (
            <button key={h.id} aria-current={h.id === aberta ? 'true' : undefined}
                    onClick={() => onEscolher(h)}>
              <span className="casa-codigo">{h.code}</span>
              <span className="casa-nome">{h.name}</span>
              <span className="casa-marcas">
                {h.kind === 'casa_lar' ? 'Casa-lar' : 'Abrigo institucional'}
                {h.code === minha && ' · sua casa'}
                {h.id === aberta && ' · aberta agora'}
              </span>
            </button>
          ))}
        </div>
        <button className="btn sec block" onClick={onFechar}>Fechar</button>
      </div>
    </div>
  );
}

function FolhaTema({ onFechar }: { onFechar: () => void }) {
  /* A folha marca a cor ESCOLHIDA, e não a que está na tela: à noite, com o
     escuro automático, a tela está escura e a escolha continua sendo o rosa. */
  const [tema, setTema] = useState<Tema>(() => temaGuardado() ?? temaAtual());
  const [letra, setLetra] = useState<Letra>(() => letraGuardada());
  const [noite, setNoite] = useState(() => escuroANoiteLigado());
  return (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-tema"
             onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
          <div className="sheet">
            <h3 id="t-tema">Cor e letra da tela</h3>
            <p className="mutetxt">
              Vale só neste aparelho. As cores que avisam alguma coisa (o que está pendente,
              quem escreveu, o cargo de cada um) são as mesmas em todas.
            </p>
            <div className="temas-lista">
              {TEMAS.map((t) => (
                <button key={t.cod} aria-pressed={tema === t.cod}
                        onClick={() => { aplicarTema(t.cod); setTema(t.cod); }}>
                  <span className="amostra" style={{ background: t.amostra }} aria-hidden="true" />
                  {t.nome}
                </button>
              ))}
            </div>
            {/* A noite e a letra (fase 183): as duas preferências que a equipe
                mais muda no turno, ao lado da cor. */}
            <label className="prefs-noite">
              <input type="checkbox" checked={noite}
                     onChange={(e) => { ligarEscuroANoite(e.target.checked); setNoite(e.target.checked); }} />
              <span>Escuro automático das 20h às 8h. De manhã, a tela volta à cor escolhida.</span>
            </label>
            <div className="eyebrow" id="t-letra">Tamanho da letra</div>
            <div className="prefs-linha" role="group" aria-labelledby="t-letra">
              {LETRAS.map((l) => (
                <button key={l.cod} aria-pressed={letra === l.cod}
                        onClick={() => { aplicarLetra(l.cod); setLetra(l.cod); }}>
                  {l.nome}
                </button>
              ))}
            </div>
            <button className="btn sec block" onClick={onFechar}>Fechar</button>
          </div>
        </div>
  );
}

/*
 * A BUSCA DE CRIANÇA (fase 183): pelo nome ou pelo nome social, de qualquer
 * tela, só na casa aberta e só para quem vê os acolhidos. Escolher leva ao
 * perfil dela. É a lista que a casa já lê, filtrada aqui: não há busca por
 * pessoa da equipe, nem entre casas.
 */
/**
 * A DATA E A HORA NO ALTO (fase 276, avaliação humana de 05/11): o plantão
 * pergunta "que dia é hoje" a toda hora, e o "hoje" das telas vira data aqui.
 * Sempre no fuso de Porto Alegre, que é o da casa, e não o do aparelho. Anda de
 * meio em meio minuto; não diz "conectado": quem diz a falta de sinal é o selo
 * da fila, que pergunta ao servidor.
 */
function RelogioDoTopo() {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  const fuso = 'America/Sao_Paulo';
  const semana = agora.toLocaleDateString('pt-BR', { weekday: 'short', timeZone: fuso }).replace('.', '');
  const dia = agora.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: fuso });
  const hora = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: fuso });
  const extenso = agora.toLocaleString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long',
    hour: '2-digit', minute: '2-digit', timeZone: fuso });
  return (
    <time className="relogio-topo" dateTime={agora.toISOString()} aria-label={`Agora: ${extenso}`}>
      <span className="relogio-semana">{semana}, </span><span className="relogio-dia">{dia}<span className="relogio-ponto"> · </span></span><b>{hora}</b>
    </time>
  );
}

/*
 * A BUSCA DO TOPO acha a criança e, desde a fase 315, também a TELA: com a coluna
 * curta, quem não lembra em que família está a escala digita "escala" e vai. O
 * atalho do teclado é Ctrl+K (ou a barra, fora de um campo), como nos programas
 * que a coordenação já usa no computador.
 */
function BuscaCrianca({ houseId, onAbrir, telas, onTela }: {
  houseId: string; onAbrir: (id: string) => void;
  /** As telas que este cargo alcança, com o nome que o menu mostra. */
  telas: { aba: string; titulo: string; descricao: string }[];
  onTela: (aba: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [termo, setTermo] = useState('');
  const [lista, setLista] = useState<{ id: string; nome: string; idade: number }[] | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    if (!aberto) return;
    setErro('');
    api<{ id: string; nome: string; idade: number }[]>(`/people?houseId=${houseId}`)
      .then(setLista).catch((e) => setErro(e instanceof Error ? e.message : 'Não foi possível buscar.'));
  }, [aberto, houseId]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const emCampo = e.target instanceof HTMLElement
        && (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName));
      const atalho = ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !emCampo);
      if (!atalho || document.querySelector('.overlay')) return;
      e.preventDefault();
      setTermo(''); setAberto(true);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  const sem = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const achadas = (lista ?? []).filter((p) => termo.trim() && sem(p.nome).includes(sem(termo.trim())));
  const telasAchadas = termo.trim().length >= 2
    ? telas.filter((t) => sem(`${t.titulo} ${t.descricao}`).includes(sem(termo.trim()))).slice(0, 6) : [];
  return (
    <>
      <button className="iconbtn com-rotulo" title="Buscar criança ou tela (Ctrl+K)" aria-label="Buscar criança ou tela"
              onClick={() => { setTermo(''); setAberto(true); }}>
        <Icone nome="busca" /><span className="rotulo-topo" aria-hidden="true">Buscar</span>
      </button>
      {aberto && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-busca"
             onClick={(e) => { if (e.target === e.currentTarget) setAberto(false); }}>
          <div className="sheet">
            <h3 id="t-busca">Buscar</h3>
            <label className="f" htmlFor="busca-crianca">Nome da criança ou da tela</label>
            <input id="busca-crianca" className="field" type="search" autoFocus value={termo}
                   onChange={(e) => setTermo(e.target.value)} placeholder="Comece a digitar" />
            {erro && <div className="notice c-crit" role="alert">{erro}</div>}
            <div aria-live="polite">
              {achadas.length > 0 && <div className="eyebrow" style={{ margin: '10px 0 4px' }}>Crianças</div>}
              <ul className="lista">
                {achadas.map((p) => (
                  <li key={p.id}>
                    <button className="btn ghost block" onClick={() => { setAberto(false); onAbrir(p.id); }}>
                      {p.nome} <span className="mutetxt">· {p.idade} anos</span>
                    </button>
                  </li>
                ))}
              </ul>
              {telasAchadas.length > 0 && <div className="eyebrow" style={{ margin: '10px 0 4px' }}>Telas</div>}
              <ul className="lista">
                {telasAchadas.map((t) => (
                  <li key={t.aba}>
                    <button className="btn ghost block busca-tela" title={t.descricao}
                            onClick={() => { setAberto(false); onTela(t.aba); }}>
                      {t.titulo}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            {termo.trim() && lista && !achadas.length && !telasAchadas.length && (
              <p className="mutetxt">Nenhuma criança desta casa e nenhuma tela com esse nome.</p>
            )}
            <button className="btn sec block" onClick={() => setAberto(false)}>Fechar</button>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * AS TELAS QUE NÃO DIZEM O PRÓPRIO NOME (fase 316). Medido abrindo cada tela de cada
 * cargo no celular: estas não têm título no alto. Tela nova que nasça sem título entra
 * aqui; a que ganhar título próprio sai, para o nome não aparecer duas vezes.
 */
export const TELAS_SEM_TITULO_PROPRIO = new Set([
  'acompanhamentos', 'alinhamentos', 'arquivo', 'ata', 'casas', 'cofre', 'cozinha', 'equipe',
  'escala', 'ocorrencias', 'saude', 'setores', 'transferencias',
]);

function TrocaCargo({ cargoAtual, onChange }: { cargoAtual: string; onChange: (role: string) => void }) {
  if (import.meta.env.VITE_PROTOTIPO !== '1') return null;
  return (
    <div className="troca-cargo">
      <span className="troca-cargo-label"><Icone nome="olhar" tamanho={16} /> Ver como:</span>
      <select
        value={cargoAtual}
        onChange={(e) => onChange(e.target.value)}
        className="troca-cargo-sel"
        aria-label="Trocar cargo para visualização"
      >
        {CARGOS_DEMO.map((c) => (
          <option key={c.value} value={c.value}>{c.label}</option>
        ))}
      </select>
      {/* O teste do sem sinal mora aqui (fase 379), na barra que só o protótipo tem: no
          alto, o desenho sozinho empurrava o Avisos para uma segunda linha no celular. */}
      <BotaoSemSinal />
    </div>
  );
}

/**
 * Botão "sem sinal" — só no protótipo.
 *
 * Existe para a fila local poder ser VISTA antes do piloto: o arquivo do
 * protótipo não tem rede, e sem este botão a única parte do sistema que muda
 * o comportamento fora da tela seria também a única que ninguém consegue
 * experimentar. Desligado, tudo funciona como antes.
 */
function BotaoSemSinal() {
  const [sem, setSem] = useState(false);
  /* O desenho é a ferramenta, e não o sinal (fase 276): na avaliação de 05/11, o
     desenho do sinal no alto parecia dizer "conectado" sem olhar a conexão. Quem
     diz a conexão de verdade é o selo da fila, que aparece sem internet. */
  return (
    <button className="btn sm ghost troca-cargo-sinal" title={sem ? 'Teste do protótipo: voltar a ter sinal' : 'Teste do protótipo: simular sem sinal'}
            aria-pressed={sem}
            aria-label={sem ? 'Voltar a ter sinal' : 'Simular sem sinal'}
            onClick={async () => {
              const { simularSemSinal } = await import('./mock');
              simularSemSinal(!sem);
              setSem(!sem);
            }}>
      <Icone nome="ferramenta" tamanho={16} /> <span aria-hidden="true">{sem ? 'Sem sinal' : <><span className="sinal-longo">Testar sem sinal</span><span className="sinal-curto">Sem sinal</span></>}</span>
    </button>
  );
}

/*
 * O CONVITE DA URL, lido UMA vez, quando o arquivo carrega (fase 190). Lia-se
 * no inicializador do `useState`, que apagava o token da barra de endereço: no
 * desenvolvimento, o `StrictMode` do React roda o inicializador DUAS vezes, a
 * segunda achava a barra limpa, e o link do e-mail abria a tela de entrada.
 * O ensaio contra o servidor de verdade é que viu. Efeito colateral não mora em
 * inicializador.
 */
const CONVITE_DA_URL = (() => {
  if (typeof window === 'undefined') return '';
  const t = new URLSearchParams(window.location.search).get('convite') ?? '';
  if (t) window.history.replaceState({}, '', window.location.pathname);
  return t;
})();

/** As telas que juntam as casas: com elas abertas, o botão do alto diz *Todas as casas*. */
const VISAO_DAS_OITO = new Set(['metricas', 'unidades', 'casas', 'impacto', 'ranking']);
/* Na coordenação, só a Subgerência alcança estas: a saúde da implantação (decisão de
   05/10) e o ranking das casas (decisão do dono em 14/11, fase 323). O mapa é por cargo, e
   estas são as que dependem da marca. */
const SO_DA_COORDENACAO_GERAL = new Set(['implantacao', 'ranking']);

/** As telas que mostram UMA casa: quem não tem casa de trabalho precisa ver qual (fase 213). */
const TELAS_DA_CASA = new Set(['dia', 'chamada', 'acolhidos', 'passagem', 'agenda', 'plantao',
  'rotina', 'cozinha', 'portaria', 'campos_do_perfil', 'escala', 'internacao', 'saude',
  'ocorrencias', 'ata', 'alinhamentos', 'painel', 'acompanhamentos', 'cofre', 'periodo']);

/*
 * A TECLA ESC FECHA A FOLHA DE CIMA (fase 254): a do Mais, a da cor, a da
 * conta, a que só mostra. Folha com algo escrito NÃO fecha: é a mesma escolha
 * do voltar (27/09), para ninguém perder um relato por uma tecla. Quem fecha
 * é o próprio botão Fechar, Cancelar ou Voltar da folha, com o que ele já faz.
 */
const SEM_TEXTO = new Set(['checkbox', 'radio', 'hidden', 'file', 'button', 'submit', 'range', 'color']);
function fecharAFolhaDeCima(e: KeyboardEvent) {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  const folhas = document.querySelectorAll<HTMLElement>('.overlay');
  const folha = folhas[folhas.length - 1];
  if (!folha) return;
  const escrito = [...folha.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')]
    .some((c) => !SEM_TEXTO.has(c.type) && !c.readOnly && !c.disabled && c.value.trim() !== '');
  if (escrito) return;
  const fechar = [...folha.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    /^(Fechar|Cancelar|Voltar)$/i.test((b.getAttribute('aria-label') ?? b.textContent ?? '').trim()));
  if (!fechar) return;
  e.preventDefault();
  fechar.click();
}

export function App() {
  useEffect(() => {
    window.addEventListener('keydown', fecharAFolhaDeCima);
    return () => window.removeEventListener('keydown', fecharAFolhaDeCima);
  }, []);
  const [me, setMe] = useState<Me | null>(null);
  const [houses, setHouses] = useState<House[]>([]);
  const [erro, setErro] = useState('');
  /* A entrada já está na tela: agora as outras descem atrás, e de novo quando o sinal volta. */
  useEffect(() => {
    if (navigator.serviceWorker?.controller) guardarNoAparelho();
    const trazer = () => { void trazerAsTelas().then(guardarNoAparelho); };
    trazer();
    window.addEventListener('online', trazer);
    return () => window.removeEventListener('online', trazer);
  }, []);
  const [ocupado, setOcupado] = useState(false);
  /* A criança escolhida na busca do topo (fase 183): a tela de Acolhidos abre
     com o perfil dela. */
  const [abrirCrianca, setAbrirCrianca] = useState<{ id: string } | null>(null);
  /*
   * TOCAR DE NOVO EM ACOLHIDOS VOLTA À LISTA (fase 204). Com um perfil aberto, o
   * toque no menu não fazia nada, e no plantão isso parece sistema travado. Só
   * nos Acolhidos: noutras telas o começo pode ter um texto sendo escrito.
   */
  const [paraALista, setParaALista] = useState(0);
  const tocarAba = (destino: string) => {
    if (destino === 'acolhidos' && abaEfetiva === 'acolhidos') setParaALista((n) => n + 1);
    setAba(destino as typeof aba);
  };
  const [aba, setAba] = useState<
    'dia' | 'chamada' | 'passagem' | 'acolhidos' | 'agenda' | 'casas' | 'equipe'
    | 'saude' | 'internacao' | 'impacto' | 'ocorrencias' | 'ata' | 'cofre' | 'transferencias'
    | 'acompanhamentos' | 'arquivo' | 'plantao' | 'unidades' | 'setores' | 'cozinha' | 'portaria' | 'campos_do_perfil'
    | 'trabalho' | 'encontros' | 'periodo' | 'metricas' | 'ranking' | 'financeiro'
    | 'alinhamentos' | 'painel' | 'sincronizacao' | 'implantacao' | 'sugestoes'
    | 'rotina' | 'escala' | 'avisos' | 'guia' | null>(null);
  /* Vale para UMA abertura: saindo dos Acolhidos, a escolha some. Sem isto,
     voltar à aba reabria a criança buscada antes, em vez da lista. */
  useEffect(() => { if (aba !== 'acolhidos') setAbrirCrianca(null); }, [aba]);
  const [sugerirSenha, setSugerirSenha] = useState(false);
  const [sessaoTerminou, setSessaoTerminou] = useState(false);

  /* Fase 168: o 401 de quem tinha sessão abre a entrada por cima da tela. */
  useEffect(() => {
    quandoASessaoTerminar(() => setSessaoTerminou(true));
    return () => quandoASessaoTerminar(null);
  }, []);

  /*
   * O BOTÃO VOLTAR (fase 168).
   *
   * O aplicativo não registrava nada no histórico do navegador: o voltar do
   * celular saía da página, a sessão (que mora só na memória) acabava, e o
   * que estivesse aberto ia junto. Agora cada troca de tela entra no
   * histórico, e o voltar volta de tela. Com uma folha aberta ele não faz
   * nada: a folha é onde está o texto que a pessoa escreveu, e ela se fecha
   * pelo botão dela. Sair da página com a sessão aberta pede confirmação.
   */
  useEffect(() => {
    if (!me) return;
    if ((window.history.state as { aba?: unknown } | null)?.aba !== aba) {
      window.history.pushState({ aba }, '');
    }
  }, [me, aba]);
  useEffect(() => {
    if (!me) return;
    const voltar = (e: PopStateEvent) => {
      if (document.querySelector('.overlay[role="dialog"]')) {
        window.history.pushState({ aba }, '');
        return;
      }
      setAba(((e.state as { aba?: typeof aba } | null)?.aba ?? null) as typeof aba);
    };
    const sair = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('popstate', voltar);
    window.addEventListener('beforeunload', sair);
    return () => {
      window.removeEventListener('popstate', voltar);
      window.removeEventListener('beforeunload', sair);
    };
  }, [me, aba]);
  const [trocarSenha, setTrocarSenha] = useState(false);
  /* A folha da conta, que no celular guarda o que saiu do topo (fase 184). */
  const [conta, setConta] = useState(false);
  const [folhaTema, setFolhaTema] = useState(false);
  /* A setinha da casa (pedido de 06/11): a folha das casas que a pessoa alcança. */
  const [folhaCasa, setFolhaCasa] = useState(false);
  const [mais, setMais] = useState(false);
  /* A busca da folha Mais e os grupos recolhidos da coluna (fase 314). Os grupos
     ficam lembrados neste aparelho, como a cor da tela; a busca recomeça vazia. */
  const [buscaMais, setBuscaMais] = useState('');
  useEffect(() => { if (!mais) setBuscaMais(''); }, [mais]);
  const [gruposFechados, setGruposFechados] = useState<string[]>(() => {
    try {
      const lido: unknown = JSON.parse(localStorage.getItem('rede-acolher.grupos-fechados') ?? '[]');
      return Array.isArray(lido) ? lido.filter((g): g is string => typeof g === 'string') : [];
    } catch { return []; }
  });
  /*
   * A COLUNA CURTA E OS ATALHOS (fase 315, pedido de 12/11: "temos muitos menus na
   * lateral"). A coluna do monitor nasce curta: as telas irmãs viram uma entrada só
   * (`FAMILIAS`, em `portas.ts`) e quem entra troca de irmã pela faixa do alto da tela.
   * Quem prefere a lista inteira, como era, liga "Mostrar todas as telas", e o aparelho
   * lembra.
   *
   * SOB O ENSAIO (`navigator.webdriver`) O PADRÃO É A LISTA INTEIRA: oito ensaios
   * percorrem o sistema pelos botões da coluna, e a coluna curta os deixaria sem ver
   * as irmãs. A coluna curta tem medição própria: o ensaio que quer medi-la grava
   * `rede-acolher.menu = curto` antes de abrir a página (`ENSAIO_MENU=curto`).
   */
  const [menuCompleto, setMenuCompleto] = useState<boolean>(() => {
    try {
      const guardado = localStorage.getItem('rede-acolher.menu');
      if (guardado === 'completo') return true;
      if (guardado === 'curto') return false;
    } catch { /* segue o padrão */ }
    return typeof navigator !== 'undefined' && navigator.webdriver === true;
  });
  const guardarMenu = (completo: boolean) => {
    setMenuCompleto(completo);
    try { localStorage.setItem('rede-acolher.menu', completo ? 'completo' : 'curto'); } catch { /* vale até fechar */ }
  };
  /* OS FAVORITOS (fase 390): da pessoa, no servidor, iguais em todo aparelho. No lugar
     dos atalhos da fase 315, que moravam só neste aparelho. */
  const { favoritos, gravarFavoritos } = useFavoritos(me?.id ?? null);
  const [escolhendoFavoritos, setEscolhendoFavoritos] = useState(false);
  const toqueLongo = useToqueLongo(() => setEscolhendoFavoritos(true));
  /* O nome curto é da barra de baixo do celular; no computador, o alto da coluna leva o
     título inteiro, com favoritos ou sem (fase 392). */
  const noMonitor = useNoMonitor();
  /* A irmã em que a pessoa esteve por último em cada família, nesta sessão: tocar na
     família de novo volta para ela, e não para a primeira da lista. */
  const [ultimaDaFamilia, setUltimaDaFamilia] = useState<Record<string, string>>({});
  useEffect(() => {
    const familia = PORTAS.find((porta) => porta.aba === aba)?.familia;
    if (familia && aba) setUltimaDaFamilia((antes) => (antes[familia] === aba ? antes : { ...antes, [familia]: aba }));
  }, [aba]);
  const guardarGrupo = (cod: string, aberto: boolean) => {
    setGruposFechados((antes) => {
      const depois = aberto ? antes.filter((g) => g !== cod) : antes.includes(cod) ? antes : [...antes, cod];
      if (depois.length === antes.length) return antes;
      try { localStorage.setItem('rede-acolher.grupos-fechados', JSON.stringify(depois)); } catch { /* vale até fechar */ }
      return depois;
    });
  };
  const [escolhida, setEscolhida] = useState<string | null>(null);
  /*
   * Quantos avisos esperam a pessoa. O sino fica na barra de cima, ao lado do
   * nome: o escalonamento existe desde a fase 3 e não tinha onde chegar.
   */
  const [naoLidos, setNaoLidos] = useState(0);
  /*
   * O convite chega pela URL, no link do e-mail. Lido UMA vez, na montagem, e
   * apagado da barra de endereço logo em seguida: token em URL fica no
   * histórico do navegador, e o aparelho da casa é compartilhado entre turnos.
   */
  /** Recontagem dos avisos: ao entrar, ao trocar de tela e a cada dois minutos. */
  useEffect(() => {
    if (!me || (me.mustChangePassword && !me.semSenha)) return;   // antes da troca, só a troca (291)
    let vivo = true;
    const contar = async () => {
      try {
        const r = await api<{ naoLidas: number }>('/notifications/count');
        if (vivo) setNaoLidos(r.naoLidas);
      } catch { /* sem rede: o sino apenas não atualiza */ }
    };
    contar();
    const t = setInterval(contar, 120_000);
    return () => { vivo = false; clearInterval(t); };
  }, [me, aba]);

  const [convite, setConvite] = useState(CONVITE_DA_URL);

  async function entrar(email: string, password: string) {
    setErro(''); setOcupado(true);
    try {
      const res = await api<{ token: string }>('/auth/login', {
        method: 'POST', body: JSON.stringify({ email, password }),
      });
      setToken(res.token);
      const eu = await api<Me>('/users/me');
      setMe(eu);
      definirQuemAssina(eu.fullName, eu.role);
      definirAutor(eu.id);
      /* A SENHA INICIAL SÓ ABRE A TROCA (fase 291): o servidor recusa o resto até a pessoa
         criar a senha dela, e a tela não pede nada antes disso. O resto carrega no
         `depoisDaTroca`, quando a folha obrigatória termina. */
      if (eu.mustChangePassword && !eu.semSenha) return;
      setHouses(await api<House[]>('/houses'));
      /* A fila local começa a trabalhar assim que há sessão: ela envia o que
       * ficou do turno anterior antes de a pessoa tocar em qualquer coisa
       * (§17.1). Sem sessão não há para quem enviar. */
      void ligarFilaAoServidor();
      /*
       * ABRE NA PRIMEIRA TELA DO CARGO — e não em "Dia" por padrão (fase 120).
       *
       * Quem trabalha no plantão continua abrindo no DIA, porque é a primeira
       * aba dele; quem não alcança o Dia — a cozinha — abre na tela que tem; e
       * o Gestor Geral passa a abrir no PAINEL, que ele pediu com todas as
       * letras: *"como o dia a dia é controlado pelos coordenadores, ele não
       * vai querer que a tela inicial dele seja essa de controle total."*
       *
       * Deixar `null` faz a tela cair na primeira aba do cargo. Era uma
       * decisão escrita em DOIS lugares — aqui e no `abaEfetiva` —, e agora é
       * um só: duas cópias da mesma regra divergem no primeiro ajuste.
       */
      setAba(null);
      if (eu.semSenha) setSugerirSenha(true);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível entrar. Tente novamente.');
    } finally {
      setOcupado(false);
    }
  }

  /** Depois da troca obrigatória da senha inicial (fase 291): carrega o que a entrada adiou. */
  async function depoisDaTroca() {
    if (!me) return;
    setMe({ ...me, mustChangePassword: false, semSenha: false });
    try {
      setHouses(await api<House[]>('/houses'));
      void ligarFilaAoServidor();
      setAba(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Senha criada, mas não foi possível abrir o sistema. Entre de novo.');
    }
  }

  /** Sessão já criada pelo convite: só falta carregar quem é e abrir o DIA. */
  async function entrarComToken(t: string) {
    setErro(''); setOcupado(true);
    try {
      setToken(t);
      const eu = await api<Me>('/users/me');
      setMe(eu);
      definirQuemAssina(eu.fullName, eu.role);
      definirAutor(eu.id);
      setHouses(await api<House[]>('/houses'));
      void ligarFilaAoServidor();
      setAba(null);           // a primeira tela do cargo, como no login
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Senha criada, mas não foi possível entrar. Tente pela tela de entrada.');
    } finally {
      setOcupado(false);
    }
  }

  async function sair() {
    setSessaoTerminou(false);
    await desligarAoSair();
    try { await api('/auth/logout', { method: 'POST' }); } catch { /* sessão pode já ter expirado */ }
    setToken(null); setMe(null); setHouses([]); setAba(null); setSugerirSenha(false);
    /* As folhas da conta fecham junto: saindo pela folha Minha conta, ela
       reabria por cima da tela de quem entrasse a seguir no mesmo aparelho. */
    setConta(false); setFolhaTema(false); setTrocarSenha(false);
    definirAutor(null);
  }

  if (!me && convite) {
    return (
      <>
        <PrimeiroAcesso convite={convite} onEntrou={(t) => { setConvite(''); entrarComToken(t); }} />
      </>
    );
  }

  /* A troca obrigatória vem antes de qualquer tela (fase 291). */
  if (me && me.mustChangePassword && !me.semSenha) {
    return (
      <>
        <SenhaPessoal email={me.email} primeiroAcesso
                      onPronto={() => { void depoisDaTroca(); }} onAdiar={() => { void sair(); }} />
      </>
    );
  }

  if (!me) {
    return (
      <>
        <Login onSubmit={entrar} erro={erro} ocupado={ocupado} />
      </>
    );
  }

  const casa = me.assignments[0];
  /*
   * A CASA QUE SE ESTÁ OLHANDO (fase 98, pedido do Marcelo).
   *
   * Antes, quem tem alcance em várias — o Gestor Geral, a Enfermagem — ficava
   * preso à PRIMEIRA da lista, sem nenhum jeito de dizer "quero olhar a Casa
   * 05": a tela de unidades mostrava os nomes e os cartões não clicavam. Ele
   * pediu uma coisa simples, e era isso: poder olhar as casas pelo nome.
   *
   * Nulo significa "a minha" — o vínculo, ou a primeira do alcance. Quem tem
   * uma casa só nunca vê nada disto.
   */
  /* A saúde da implantação é do servidor das oito: na coordenação, só a
     Subgerência a alcança (decisão de 05/10). O mapa é por cargo, e esta
     é a única área que depende da marca. */
  const ve = (area: string) => (SO_DA_COORDENACAO_GERAL.has(area) && me.role === 'coordenador'
    ? !!me.todasAsCasas : alcanca(me.role, area));
  /* A folha Mais, filtrada pelo que a pessoa escreveu. A ORDEM é a alfabética
     (pedido de 12/11), com o Guia na frente, que é o Comece aqui. Os ensaios entram
     pelo cartão com o nome EXATO, e não mais pelo primeiro que contém o nome. */
  const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const portasDoMais = [
    ...PORTAS.filter((porta) => porta.grupo === 'comeco'),
    ...porOrdemAlfabetica(PORTAS.filter((porta) => porta.grupo !== 'comeco'), (porta) => porta.titulo),
  ].filter((porta) => ve(porta.aba))
    .filter((porta) => !buscaMais.trim()
      || semAcento(`${porta.titulo} ${porta.descricao}`).includes(semAcento(buscaMais.trim())));
  const administra = ve('equipe');
  const veSaude = ve('saude');
  const veCofre = ve('cofre');
  const veAcompanhamentos = ve('acompanhamentos');
  const vePainel = ve('painel');
  const veSync = ve('sincronizacao');
  const veTransferencias = ve('transferencias');
  const veArquivo = ve('arquivo');
  const veRotina = ve('rotina');

  /** As abas do turno que este cargo alcança, na ordem de quem trabalha na casa. */
  const abasDoTurno = [
    /*
     * O PAINEL VEM PRIMEIRO — e só para quem o alcança (fase 120).
     *
     * Ele pediu isto com todas as letras: *"como o dia a dia é controlado
     * pelos coordenadores, ele não vai querer que a tela inicial dele seja
     * essa de controle total."* Estar em primeiro nesta lista é o que faz o
     * painel ser a tela inicial do Gestor Geral, porque `abaEfetiva` cai na
     * primeira aba do cargo. O acesso total continua inteiro, uma aba adiante.
     */
    { aba: 'metricas', icone: 'painel_numeros', label: 'Painel' },
    /* O nome da equipe (decisão de 05/11). Na barra do celular vai a forma curta:
       a 390 px, "O Dia da Casa" saía cortado em todas as telas (ensaio:celular). */
    { aba: 'dia', icone: 'dia', label: 'O Dia da Casa', curto: 'Dia da Casa' },
    /* A ENFERMAGEM CUIDA DO REMÉDIO (fase 377, pedido de 13/12): a Saúde na barra dela, ao
       lado do Dia, e não escondida no Mais. Os outros cargos continuam com ela nas portas. */
    ...(me.role === 'enfermagem' ? [{ aba: 'saude', icone: 'saude', label: 'Saúde' }] : []),
    { aba: 'chamada', icone: 'chamada', label: 'Chamada' },
    { aba: 'acolhidos', icone: 'acolhidos', label: 'Acolhidos' },
    { aba: 'passagem', icone: 'passagem', label: 'Passagem' },
  ].filter((t) => ve(t.aba));
  /*
   * AS PORTAS QUE ESTE CARGO ALCANÇA — da tabela, e não de uma lista à parte.
   *
   * Esta linha era um vetor de vinte e três chaves escrito aqui, ao lado de
   * uma folha com vinte e cinco botões: a rotina da casa e a escala de plantão
   * estavam na folha e fora da contagem. Ninguém percebia porque o efeito era
   * só no `temMais`, que outra porta já deixava verdadeiro — até o dia em que
   * fosse a única do cargo, e aí a pessoa ficaria sem o botão que abre a tela.
   */
  const doMais = PORTAS.map((porta) => porta.aba).filter((a) => ve(a));
  /*
   * QUEM NÃO TEM ABA DO TURNO E TEM POUCAS PORTAS (a cozinha: o Guia e a
   * Cozinha) recebe as portas na própria barra do pé. Antes a barra tinha um
   * "Mais" sozinho, da largura da tela, que abria uma folha com dois botões.
   * No monitor elas já estão na coluna, e por isso são só do celular.
   */
  /* Os encontros de alinhamento vão por último (fase 377): na barra da portaria, o
     primeiro botão é o portão, que é o trabalho dela. */
  const portasNaBarra = abasDoTurno.length === 0 && doMais.length <= 4
    ? PORTAS.filter((porta) => ve(porta.aba))
        .sort((a, b) => Number(a.aba === 'encontros') - Number(b.aba === 'encontros')) : [];
  /*
   * OS FAVORITOS NA BARRA (fase 390). Sem escolha, a barra é a de sempre (o padrão do
   * cargo). Com escolha, a barra mostra as telas escolhidas, na ordem em que a pessoa
   * as escolheu; as abas do turno que ficaram de fora vão para o Mais e para o alto da
   * coluna, porque nada some.
   */
  const telasEscolhiveis: TelaEscolhivel[] = [
    ...abasDoTurno,
    ...PORTAS.filter((porta) => ve(porta.aba) && !abasDoTurno.some((t) => t.aba === porta.aba))
      .map((porta) => ({ aba: porta.aba, icone: porta.icone, label: porta.titulo,
        /* Na barra do celular vai o nome curto da porta (fase 392: o título inteiro saía
           cortado com reticências), ou o título sem o artigo do começo. */
        curto: porta.curto ?? (/^(A|O|As|Os) /.test(porta.titulo)
          ? porta.titulo.replace(/^(A|O|As|Os) (.)/, (_, _a, c: string) => c.toUpperCase()) : undefined) })),
  ];
  const padraoDaBarra = (abasDoTurno.length ? abasDoTurno.map((t) => t.aba) : portasNaBarra.map((porta) => porta.aba))
    .slice(0, MAXIMO_DE_FAVORITOS);
  const favoritosQueValem = (favoritos ?? []).filter((a) => telasEscolhiveis.some((t) => t.aba === a));
  const comFavoritos = favoritosQueValem.length > 0;
  const naBarra: TelaEscolhivel[] = comFavoritos
    ? favoritosQueValem.map((a) => telasEscolhiveis.find((t) => t.aba === a)!) : abasDoTurno;
  const turnoDeFora = comFavoritos ? abasDoTurno.filter((t) => !favoritosQueValem.includes(t.aba)) : [];
  const meusFavoritos = comFavoritos ? favoritosQueValem : padraoDaBarra;
  const porNosFavoritos = (destino: string, por: boolean) => {
    const depois = por ? [...meusFavoritos.filter((a) => a !== destino), destino] : meusFavoritos.filter((a) => a !== destino);
    if (por && depois.length > MAXIMO_DE_FAVORITOS) { setEscolhendoFavoritos(true); return; }
    gravarFavoritos(depois.length ? depois : null).catch(() => setEscolhendoFavoritos(true));
  };
  const temMais = comFavoritos ? telasEscolhiveis.length > naBarra.length : doMais.length > 0 && !portasNaBarra.length;

  /*
   * A aba EFETIVA, e não a guardada.
   *
   * Trocar de cargo no protótipo deixava a pessoa numa aba que o novo cargo
   * não alcança, e a tela ficava em branco — sem erro, sem explicação. No
   * sistema real o mesmo acontece quando alguém muda de função no meio do
   * expediente. Em vez de renderizar nada, cai na primeira tela que o cargo
   * tem: para a cozinha, as restrições; para o Gestor Geral, o dia das
   * unidades.
   */
  /*
   * E a aba começa VAZIA, e não em "Dia" (fase 120).
   *
   * Antes ela nascia `'dia'`, que todo cargo alcança — e por isso o Gestor
   * Geral abria o sistema na linha do tempo de uma casa. Ele pediu o
   * contrário, com todas as letras: *"como o dia a dia é controlado pelos
   * coordenadores, ele não vai querer que a tela inicial dele seja essa de
   * controle total."*
   *
   * Começando vazia, a primeira tela é a PRIMEIRA ABA DO CARGO — o que para
   * todo mundo continua sendo "Dia", porque é o primeiro item da lista, e para
   * quem tem o painel passa a ser o painel. Uma regra a menos, e não uma a
   * mais.
   */
  /* A Subgerência não tem casa de trabalho: abre nas Unidades, para
     escolher em qual entra, em vez de cair na primeira da lista (fase 176). */
  /* Os encontros de alinhamento (fase 322) estão em quase todo cargo, e nunca são a tela
     em que se entra: a portaria, que não tem aba do turno, abre no portão. */
  const primeira = me.todasAsCasas && !escolhida && ve('casas')
    ? 'casas' : (abasDoTurno[0]?.aba ?? doMais.find((a) => a !== 'encontros') ?? doMais[0] ?? 'casas');
  const abaEfetiva = ((aba && (aba === 'avisos' || ve(aba)))
    ? aba : primeira) as Exclude<typeof aba, null>;
  // A casa de trabalho: o vínculo do usuário quando existe; senão, a primeira
  // do alcance — que é o caso das funções transversais (§5.13).
  const casaAtual = (escolhida ? houses.find((h) => h.id === escolhida) : undefined)
    ?? houses.find((h) => h.code === casa?.code) ?? houses[0] ?? null;
  const olhandoOutra = !!casaAtual && !!casa && casaAtual.code !== casa.code;
  /* As duas visões (fase 299): a das oito leva à tela que junta as casas para este
     cargo (o Painel do Gestor Geral, o dia das unidades dos outros); fora dela, uma casa. */
  const telaDasOito = ve('metricas')
    ? { aba: 'metricas', titulo: 'Todas as casas juntas', texto: 'Os números e os gráficos das oito, no período que você escolher.' }
    : ve('unidades')
      ? { aba: 'unidades', titulo: 'Todas as casas juntas', texto: 'O dia das oito casas numa tela só, em ordem.' }
      : null;
  const naVisaoDasOito = VISAO_DAS_OITO.has(String(abaEfetiva));
  const primeiraDaCasa = [...TELAS_DA_CASA].find((a) => ve(a)) ?? 'casas';
  /* O protótipo tem uma cópia do servidor por casa (fase 225): ele precisa
     saber qual casa a tela abriu. No sistema de verdade não faz nada. */
  casaAbertaNaTela(casaAtual?.id ?? null);

  return (
    <div className={`app${abasDoTurno.length + doMais.length > 1 ? ' com-barra' : ''}`}>
      {/* IR PARA O CONTEÚDO (fase 335): o primeiro Tab da tela, para quem usa o teclado não
          passar por cinquenta botões do menu antes da tela (WCAG 2.4.1). Só aparece com o foco. */}
      <a className="pular-para-o-conteudo" href="#conteudo"
        onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus(); }}>Ir para o conteúdo</a>
      <header className="appbar">
        <div className="top">
          <span className="logochip"><img src={logo} alt="Fundação O Pão dos Pobres" /></span>
          <span className="wordmark">Rede Acolher</span>
          {/* Quem está usando o sistema, com o círculo do cargo (fase 151). O
              nome do cargo continua escrito ao lado: o círculo é apoio. */}
          <span className="so-no-monitor quem-circulo"><Cargo nome={me.fullName} cargo={me.role} tamanho="sm" /></span>
          {/* NO CELULAR, O TOPO É UMA LINHA (fase 184, escolha da Fundação em
              05/10): o círculo da pessoa vira o botão da conta, e o nome, a
              casa, a cor da tela, a senha e o Sair moram na folha dele. */}
          <button className="conta-celular" aria-label={`Minha conta: ${me.fullName}`}
                  onClick={() => setConta(true)}>
            <Cargo nome={me.fullName} cargo={me.role} tamanho="sm" profissao={me.profissao} />
          </button>
          <span className="rolechip etiqueta-no-topo so-no-monitor">
            <EtiquetaDoCargo cargo={me.role} profissao={me.profissao} todasAsCasas={me.todasAsCasas} />
          </span>
          {/* O BOTÃO DAS DUAS VISÕES (plano de 06/11): quem alcança mais de uma casa vê
              no alto o que está olhando, as oito juntas ou uma casa, e troca com um toque. */}
          {casaAtual && houses.length > 1 && (
            <button className={`troca-casa${naVisaoDasOito ? ' todas' : ''}`} aria-haspopup="dialog"
                    aria-label={naVisaoDasOito
                      ? 'Vendo todas as casas. Trocar para uma casa'
                      : `Vendo ${casaAtual.code} · ${casaAtual.name}. Trocar de casa ou ver todas`}
                    onClick={() => setFolhaCasa(true)}>
              <Icone nome={naVisaoDasOito ? 'unidades' : 'casas'} tamanho={18} />
              <span className="troca-casa-texto">
                <small className="so-no-monitor">Vendo</small>
                <b>{naVisaoDasOito ? 'Todas as casas' : casaAtual.code}</b>
                {!naVisaoDasOito && <span className="so-no-monitor">{casaAtual.name}</span>}
              </span>
              <svg className="troca-casa-seta" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none"
                   stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
          )}
          <span className="grow" />
          {/* OS CONTROLES DO TOPO, JUNTOS (fase 314): no monitor eles formam um bloco só,
              à direita, e quando a linha não cabe (a Subgerência, com o botão das
              duas visões) descem inteiros, e não um a um. No celular o bloco não existe
              para o desenho (`display:contents`): a linha continua a da fase 184. */}
          <div className="topo-controles">
          <RelogioDoTopo />
          {/* A BUSCA DE CRIANÇA (fase 183): só para quem vê os acolhidos, e só na
              casa aberta. */}
          {casaAtual && ve('acolhidos') && (
            <BuscaCrianca houseId={casaAtual.id}
                          telas={[...abasDoTurno.map((t) => ({ aba: t.aba, titulo: t.label, descricao: '' })),
                                  ...PORTAS.filter((porta) => ve(porta.aba))]}
                          onTela={(destino) => { tocarAba(destino); setMais(false); marcarChegada(); }}
                          onAbrir={(id) => { setAbrirCrianca({ id }); setAba('acolhidos'); setMais(false); marcarChegada(); }} />
          )}
          {/* REGISTRAR (fase 374): os registros da criança de qualquer tela, sem passar pelo
              perfil; o registro fica no perfil dela. Só na casa aberta. */}
          {casaAtual && !naVisaoDasOito && <Registrar houseId={casaAtual.id} papel={me.role} compacto />}
          {/* A COR E A LETRA DA TELA (27/09 e fase 183), lembradas neste aparelho. */}
          <button className="iconbtn so-no-monitor" title={`Cor da tela: ${nomeDoTema(temaGuardado() ?? temaAtual())}`}
                  aria-label={rotuloDoTema()} onClick={() => setFolhaTema(true)}>
            <Icone nome="tema" />
          </button>
          {/*
            * A CHAVE DO GESTOR — operação ou trabalho social.
            *
            * Ele responde pelas oito casas e não vai abrir a grade de
            * medicação de nenhuma. As duas leituras são legítimas e não cabem
            * na mesma tela: uma é o turno de hoje, a outra é o que o
            * acolhimento produziu no ano. A chave fica no alto, junto do tema,
            * porque é troca de MODO e não uma tela a mais no menu.
            *
            * Só aparece para quem tem as oito casas. A coordenação de uma casa
            * tem o painel dela, e ver as outras não é função de quem responde
            * por uma.
            */}
          {['gestor_geral', 'admin_tecnico'].includes(me.role) && (
            <button className="iconbtn"
                    title={aba === 'impacto' ? 'Voltar para a operação' : 'Ver o trabalho social'}
                    aria-label={aba === 'impacto'
                      ? 'Voltar para a operação das casas'
                      : 'Ver o trabalho social das oito casas'}
                    onClick={() => setAba(aba === 'impacto' ? 'casas' : 'impacto')}>
              <Icone nome={aba === 'impacto' ? 'casas' : 'impacto'} />
            </button>
          )}
          <SeloDaFila />
          <button className="iconbtn com-rotulo" title="Avisos"
                  aria-label={naoLidos ? `Avisos: ${naoLidos} não lidos` : 'Avisos'}
                  onClick={() => setAba('avisos')}>
            <Icone nome="sino" /><span className="rotulo-topo" aria-hidden="true">Avisos</span>
            {naoLidos > 0 && <span key={naoLidos} className="badge mudou">{naoLidos > 9 ? '9+' : naoLidos}</span>}
          </button>
          <button className="iconbtn so-no-monitor" title="Trocar minha senha" aria-label="Trocar minha senha"
                  onClick={() => setTrocarSenha(true)}><Icone nome="chave" /></button>
          <button className="btn sm ghost so-no-monitor" onClick={sair}>Sair</button>
          </div>
        </div>
        {/*
          * QUEM ESTÁ USANDO, numa linha só (fase 172). O nome ocupava um título
          * grande, e ele já está no círculo do cargo acima; a casa se repete no
          * rótulo de cada tela. O título continua sendo o principal da página
          * (é `h1`, para quem navega por títulos), só que do tamanho do que ele
          * é: a confirmação de qual conta está aberta neste aparelho.
          */}
        <div className="quem">
          <h1>{me.fullName}</h1>
          {/* A casa e o e-mail em duas peças (fase 314): quando a linha do topo não tem
              lugar para as duas, o e-mail desce inteiro e some, e nada fica cortado no
              meio. Ele continua na página para o leitor de tela. */}
          <span className="sub">
            <span className="sub-casa">{casa ? `${casa.code} — ${casa.name}` : 'Escopo institucional'}</span>
            <span className="sub-email"> · {me.email}</span>
          </span>
        </div>
      </header>

      {folhaTema && <FolhaTema onFechar={() => setFolhaTema(false)} />}
      {folhaCasa && casaAtual && (
        <FolhaDaCasa casas={houses} aberta={naVisaoDasOito ? null : casaAtual.id} minha={casa?.code ?? null}
                     todas={telaDasOito}
                     onTodas={() => {
                       if (telaDasOito) setAba(telaDasOito.aba as typeof aba);
                       setFolhaCasa(false);
                       window.scrollTo(0, 0);
                       marcarChegada();
                     }}
                     onEscolher={(h) => {
                       /* A própria casa de trabalho volta a ser a de sempre, sem marca de "olhando outra". */
                       setEscolhida(casa && h.code === casa.code ? null : h.id);
                       /* Quem estava nas oito entra pelo dia da casa escolhida. */
                       if (naVisaoDasOito) setAba((ve('dia') ? 'dia' : primeiraDaCasa) as typeof aba);
                       setFolhaCasa(false);
                       window.scrollTo(0, 0);
                       marcarChegada();
                     }}
                     onFechar={() => setFolhaCasa(false)} />
      )}
      {conta && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-conta"
             onClick={(e) => { if (e.target === e.currentTarget) setConta(false); }}>
          <div className="sheet">
            <div className="row" style={{ gap: 12, alignItems: 'center' }}>
              <Cargo nome={me.fullName} cargo={me.role} />
              <div>
                <h3 id="t-conta" style={{ margin: 0 }}>{me.fullName}</h3>
                <div style={{ marginTop: 4 }}>
                  <EtiquetaDoCargo cargo={me.role} profissao={me.profissao} todasAsCasas={me.todasAsCasas} />
                </div>
              </div>
            </div>
            <p className="mutetxt" style={{ marginTop: 12 }}>
              {casa ? `${casa.code} — ${casa.name}` : 'Escopo institucional'}<br />{me.email}
            </p>
            <div className="conta-acoes">
              <button className="btn sec" aria-label={rotuloDoTema()}
                      onClick={() => { setConta(false); setFolhaTema(true); }}>
                <Icone nome="tema" /> Cor e letra da tela
              </button>
              <button className="btn sec" onClick={() => { setConta(false); setTrocarSenha(true); }}>
                <Icone nome="chave" /> Trocar minha senha
              </button>
              <button className="btn ghost" onClick={sair}>Sair</button>
              <button className="btn ghost" onClick={() => setConta(false)}>Fechar</button>
            </div>
            <RecomecarADemonstracao />
            <AvisoNoCelular casa={casa?.name ?? null} />
            <CameraNesteAparelho />
          </div>
        </div>
      )}

      {/*
        A barra carrega o TURNO: as quatro telas que a pessoa de plantão abre
        dezenas de vezes. O resto — unidades, equipe, e o que a coordenação vai
        ganhar — mora em "Mais".

        Foi a tela de verdade que decidiu isso: com cinco abas, "Unidades" já
        saía pela borda do celular, e a sexta chegaria com a coordenação. Aba
        que não cabe é aba que ninguém acha.
      */}
      <TrocaCargo cargoAtual={me.todasAsCasas && me.role === 'coordenador' ? 'coordenacao_geral' : me.role}
                  onChange={async (escolha) => {
        /* A Subgerência é o cargo coordenador com a marca das oito casas (1634). */
        const role = escolha === 'coordenacao_geral' ? 'coordenador' : escolha;
        /*
         * TROCAR DE CARGO TROCA DE PESSOA — e o nome no alto tem de dizer isso.
         *
         * O servidor de mentira devolve quem passou a ser (a coordenação
         * continua sendo o Marcelo; ver PESSOA_DO_CARGO no `mock.ts`). Sem
         * aplicar o nome aqui, a tela mostrava "Marcelo Barbosa" enquanto o
         * servidor de mentira já respondia como Mário Silva — e o documento
         * saía assinado por um e registrado pelo outro.
         *
         * Fora do protótipo o seletor não existe, e este bloco não roda: a
         * pessoa é a da sessão, e cargo não se escolhe.
         */
        setMe({ ...me, role, todasAsCasas: escolha === 'coordenacao_geral' });
        definirQuemAssina(me.fullName, role);
        if (import.meta.env.VITE_PROTOTIPO === '1') {
          try {
            const quem = await api<{ fullName?: string; id?: string; email?: string; todasAsCasas?: boolean }>(
              '/prototipo/cargo', { method: 'POST', body: JSON.stringify({ role: escolha }) });
            if (quem?.fullName) {
              /* A CASA DE TRABALHO TROCA JUNTO (fase 315). O seletor trocava a pessoa e
                 deixava o vínculo de casa de quem entrou (o Marcelo, que não tem casa):
                 a educadora da Casa 03 aparecia como "Escopo institucional", com o aviso
                 "Você está na AI3" em toda tela, que é de quem atende várias casas. */
              let vinculos = me.assignments;
              try { vinculos = (await api<Me>('/users/me')).assignments ?? vinculos; } catch { /* fica o de antes */ }
              setMe({ ...me, role, fullName: quem.fullName, id: quem.id ?? me.id, assignments: vinculos,
                      email: quem.email ?? me.email, todasAsCasas: !!quem.todasAsCasas });
              definirQuemAssina(quem.fullName, role);
              definirAutor(quem.id ?? me.id);
            }
          } catch { /* o seletor é de demonstração; falhar aqui não trava a tela */ }
          /*
           * E RECARREGA AS CASAS: o alcance muda com o cargo — o Gestor Geral
           * enxerga as oito, o educador só a dele. Sem isto, quem trocasse
           * para gestor continuava com a lista de uma casa só, e o seletor de
           * casas nascia com um cartão (fase 98).
           */
          try { setHouses(await api<House[]>('/houses')); } catch { /* idem */ }
          setEscolhida(null);
        }
      }} />

      {/*
        * A barra carrega o TURNO, e só o que o cargo alcança. Quem tem uma
        * tela só não recebe barra nenhuma: cinco botões para uma tela é ruído.
        */}
      {/*
        * A NAVEGAÇÃO TEM DUAS FORMAS, e é a MESMA navegação (fase 150).
        *
        * No celular ela é a barra de abas de sempre, com o "Mais" abrindo a
        * folha — é o que cabe no polegar de quem está no corredor às 23h, e
        * mudar isso seria trocar o que funciona por um menu bonito.
        *
        * No monitor ela vira COLUNA À ESQUERDA, com as portas todas abertas e
        * agrupadas: quem usa a coordenação passa o dia numa tela grande, e
        * esconder vinte e cinco telas atrás de um "Mais" ali é desperdiçar
        * metade do monitor para depois pedir dois cliques.
        *
        * O `nav.tabbar` continua existindo nos dois — ele só muda de eixo. Foi
        * decisão consciente: os seis ensaios de navegador entram por ele, e
        * trocar o elemento por outro deixaria a navegação sem conferência
        * exatamente na fase que a reescreve.
        */}
      {/* Quem tem uma tela só (a portaria) não ganha barra com um "Mais" que
          abre uma folha com a tela onde ela já está (fase 184). */}
      {abasDoTurno.length + doMais.length > 1 && (
        <div className="navegacao">
        <div className="marca-lateral" aria-hidden="true">
          <span className="logochip"><img src={logo} alt="" /></span>
          {/* A marca em branco, direto no painel da coluna (fase 399). */}
          <img className="logo-clara" src={logoClara} alt="" />
          <div>
            <b>Rede Acolher</b>
            <small>{casa ? `${casa.code} · ${casa.name}` : 'Escopo institucional'}</small>
          </div>
        </div>
        {/* O Guia vem primeiro, antes das abas do turno (fase 231). No celular
            ele é a primeira porta da folha Mais. */}
        {PORTAS.some((porta) => porta.grupo === 'comeco' && ve(porta.aba)) && (
          <nav className="portas-lateral portas-comeco" aria-label="Comece aqui">
            {PORTAS.filter((porta) => porta.grupo === 'comeco' && ve(porta.aba)).map((porta) => (
              <button key={porta.aba} className={aba === porta.aba ? 'on' : ''}
                      title={porta.descricao}
                      onClick={() => tocarAba(porta.aba)}>
                <Icone nome={porta.icone} /> <span className="rotulo">{porta.titulo}</span>
              </button>
            ))}
          </nav>
        )}
        <nav className={`tabbar${comFavoritos ? ' com-favoritos' : ''}`} aria-label="Seções" {...toqueLongo}>
          {naBarra.map((t) => (
            <button key={t.aba} className={abaEfetiva === t.aba ? 'on' : ''}
                    aria-label={'curto' in t && t.curto ? t.label : undefined}
                    onClick={() => tocarAba(t.aba)}>
              <Icone nome={t.icone} /> <span className="rotulo">{'curto' in t && t.curto && !noMonitor ? t.curto : t.label}</span>
            </button>
          ))}
          {!comFavoritos && portasNaBarra.map((porta) => (
            <button key={porta.aba} className={`so-no-celular ${abaEfetiva === porta.aba ? 'on' : ''}`}
                    onClick={() => tocarAba(porta.aba)}>
              <Icone nome={porta.icone} /> <span className="rotulo">{porta.titulo}</span>
            </button>
          ))}
          {temMais && (
            <button className={`so-no-celular ${(comFavoritos || OUTRAS.has(abaEfetiva) || PORTAS.some((p) => p.aba === abaEfetiva)) && !naBarra.some((t) => t.aba === abaEfetiva) ? 'on' : ''}`}
                    onClick={() => setMais(true)}>
              <Icone nome="mais" /> <span className="rotulo">Mais</span>
            </button>
          )}
        </nav>
        {/*
          * As portas, agrupadas — só no monitor. No celular este bloco não é
          * desenhado (o CSS o esconde) e quem procura usa a folha "Mais", que
          * lê a MESMA tabela. Uma lista, duas formas.
          */}
        <nav className={`portas-lateral${menuCompleto ? '' : ' coluna-curta'}`} aria-label="Todas as telas">
          {/* As abas do turno que ficaram fora dos favoritos (fase 390): no alto da
              coluna, para nada sumir do computador. */}
          {turnoDeFora.length > 0 && (
            <div className="grupo do-turno">
              <h2 className="grupo-titulo">Do turno</h2>
              {turnoDeFora.map((t) => (
                <button key={t.aba} className={abaEfetiva === t.aba ? 'on' : ''} onClick={() => tocarAba(t.aba)}>
                  <Icone nome={t.icone} /> <span className="rotulo">{t.label}</span>
                </button>
              ))}
            </div>
          )}
          {!menuCompleto && GRUPOS.map((grupo) => {
            if (grupo.cod === 'comeco') return null;
            const dele = porOrdemAlfabetica(colunaCurta(ve).filter((entrada) => entrada.grupo === grupo.cod
              && !(entrada.tipo === 'porta' && entrada.porta.grupo === 'comeco')),
              (entrada) => (entrada.tipo === 'porta' ? entrada.porta.titulo : entrada.familia.titulo));
            if (!dele.length) return null;
            const temAAberta = dele.some((entrada) => entrada.tipo === 'porta'
              ? entrada.porta.aba === aba : entrada.irmas.some((irma) => irma.aba === aba));
            const aberto = !gruposFechados.includes(grupo.cod) || temAAberta;
            return (
              <details key={grupo.cod} className="grupo" open={aberto}
                       onToggle={(e) => guardarGrupo(grupo.cod, (e.currentTarget as HTMLDetailsElement).open)}>
                <summary><h2>{grupo.titulo}</h2></summary>
                {dele.map((entrada) => entrada.tipo === 'porta' ? (
                  <button key={entrada.porta.aba} className={aba === entrada.porta.aba ? 'on' : ''}
                          title={entrada.porta.descricao}
                          onClick={() => tocarAba(entrada.porta.aba)}>
                    <Icone nome={entrada.porta.icone} /> <span className="rotulo">{entrada.porta.titulo}</span>
                  </button>
                ) : (
                  <button key={entrada.familia.cod}
                          className={`familia${entrada.irmas.some((irma) => irma.aba === aba) ? ' on' : ''}`}
                          title={entrada.irmas.map((irma) => irma.titulo).join(' · ')}
                          aria-label={`${entrada.familia.titulo}: ${entrada.irmas.length} telas`}
                          onClick={() => {
                            tocarAba(irmaQueAbre(entrada.familia, entrada.irmas, ultimaDaFamilia[entrada.familia.cod]).aba);
                          }}>
                    <Icone nome={entrada.familia.icone} /> <span className="rotulo">{entrada.familia.titulo}</span>
                    <span className="familia-conta" aria-hidden="true">{entrada.irmas.length}</span>
                  </button>
                ))}
              </details>
            );
          })}
          {menuCompleto && GRUPOS.map((grupo) => {
            if (grupo.cod === 'comeco') return null;
            const dele = porOrdemAlfabetica(PORTAS.filter((porta) => porta.grupo === grupo.cod && ve(porta.aba)), (porta) => porta.titulo);
            if (!dele.length) return null;
            /* O GRUPO SE RECOLHE (fase 314): quem tem vinte e tantas telas na coluna
               fecha os grupos que não usa no turno, e o aparelho lembra. O grupo da
               tela aberta nunca fica fechado, para o item marcado não sumir. */
            const aberto = !gruposFechados.includes(grupo.cod) || dele.some((porta) => porta.aba === aba);
            return (
              <details key={grupo.cod} className="grupo" open={aberto}
                       onToggle={(e) => guardarGrupo(grupo.cod, (e.currentTarget as HTMLDetailsElement).open)}>
                <summary><h2>{grupo.titulo}</h2></summary>
                {dele.map((porta) => (
                  <button key={porta.aba} className={aba === porta.aba ? 'on' : ''}
                          title={porta.descricao}
                          onClick={() => tocarAba(porta.aba)}>
                    <Icone nome={porta.icone} /> <span className="rotulo">{porta.titulo}</span>
                  </button>
                ))}
              </details>
            );
          })}
        </nav>
        {/* Fora da `nav` das portas, de propósito: os ensaios apertam cada botão da
            coluna, e este troca a forma dela. */}
        <div className="menu-modo favoritos-modo">
          <button className="favoritos-botao" onClick={() => setEscolhendoFavoritos(true)}>
            <Icone nome="favorito" tamanho={16} /> <span>Escolher os favoritos</span>
          </button>
        </div>
        {PORTAS.filter((porta) => ve(porta.aba)).length > colunaCurta(ve).length && (
          <div className="menu-modo">
            <button className="menu-modo-botao" aria-pressed={menuCompleto}
                    onClick={() => guardarMenu(!menuCompleto)}>
              <Icone nome={menuCompleto ? 'conferido' : 'mais'} tamanho={16} />
              <span>{menuCompleto ? 'Mostrando todas as telas' : 'Mostrar todas as telas'}</span>
            </button>
          </div>
        )}
        </div>
      )}

      {/*
        * A `key` remonta TODO o conteúdo quando muda o cargo ou a casa — e não
        * é detalhe de React. Sem ela, o que uma tela buscou sob um cargo
        * continuava na memória dela depois da troca: no ensaio, a equipe
        * técnica abriu uma ocorrência, o cargo virou educador, e a narrativa
        * pessoal de uma colega — que o educador não alcança — seguiu na tela,
        * com o texto "todos os relatos deste fato" por cima. O servidor tinha
        * recusado; a tela é que ainda mostrava a resposta antiga.
        *
        * No sistema de verdade ninguém troca de cargo no meio da sessão, mas
        * o cargo MUDA (a coordenação altera) e a casa muda o tempo todo — e a
        * regra que vale é a mesma: resposta buscada sob um alcance não
        * sobrevive à mudança de alcance.
        */}
      <main id="conteudo" tabIndex={-1} className="conteudo" data-tela={String(abaEfetiva)} key={`${me.role}:${casaAtual?.id ?? 'sem-casa'}`}>
        {/* A BARREIRA DE ERRO (fase 315): a tela que não consegue se desenhar para
            aqui, com o menu e o topo de pé. A `key` a refaz a cada troca de tela,
            para o erro de uma não ficar preso na seguinte. */}
        {/*
          * A FAIXA DAS TELAS IRMÃS (fase 315). A tela aberta diz a que família
          * pertence e oferece as irmãs que este cargo alcança, no monitor e no
          * celular. É ela que deixa a coluna ter uma entrada só por família sem
          * ninguém perder o caminho. Fica FORA da barreira de erro: se a tela
          * quebrar, a troca para a irmã continua à mão.
          */}
        {(() => {
          const daFamilia = irmasDe(String(abaEfetiva), ve);
          if (!daFamilia) return null;
          const fixada = meusFavoritos.includes(String(abaEfetiva));
          return (
            <nav className="irmas" aria-label={`Telas de ${daFamilia.familia.titulo}`}>
              <span className="irmas-titulo">
                <Icone nome={daFamilia.familia.icone} tamanho={16} /> {daFamilia.familia.titulo}
              </span>
              {/* A tela aberta entra na vista da faixa no celular, uma vez por tela, só de lado. */}
              <span className="irmas-lista" ref={(el) => {
                if (!el || el.dataset.aba === String(abaEfetiva)) return;
                el.dataset.aba = String(abaEfetiva);
                const b = el.querySelector<HTMLElement>('button.on');
                if (b) el.scrollLeft = Math.max(0, b.offsetLeft - el.offsetLeft - 12);
              }}>
                {porOrdemAlfabetica(daFamilia.irmas, (irma) => irma.titulo).map((irma) => (
                  <button key={irma.aba} className={abaEfetiva === irma.aba ? 'on' : ''}
                          aria-current={abaEfetiva === irma.aba ? 'page' : undefined}
                          title={irma.descricao}
                          onClick={() => tocarAba(irma.aba)}>
                    {irma.titulo}
                  </button>
                ))}
              </span>
              <button className="irmas-fixar" aria-pressed={fixada}
                      title={fixada ? 'Tirar esta tela dos seus favoritos' : 'Pôr esta tela nos seus favoritos, na barra de baixo e no alto da coluna'}
                      onClick={() => porNosFavoritos(String(abaEfetiva), !fixada)}>
                <Icone nome={fixada ? 'conferido' : 'favorito'} tamanho={16} /> <span>{fixada ? 'Nos favoritos' : 'Pôr nos favoritos'}</span>
              </button>
            </nav>
          );
        })()}
        {/* O TÍTULO EM TODA TELA (fase 316, decisão de 12/11). Treze telas abriam sem dizer o
            nome: quem chegava pelo Mais no celular via só "Mais" aceso embaixo. As que já
            têm título próprio ficam como estão; estas ganham o nome da porta, igual em todas. */}
        <AvisoDeVersaoNova />
        {TELAS_SEM_TITULO_PROPRIO.has(String(abaEfetiva)) && (
          <h2 className="titulo-da-tela">
            {PORTAS.find((porta) => porta.aba === abaEfetiva)?.titulo}
          </h2>
        )}
        <BarreiraDeErro key={String(abaEfetiva)} alcance="tela" aoIrParaOInicio={() => setAba(null)}>
        {/*
          * Olhando uma casa que não é a sua: a faixa diz qual, e devolve. Sem
          * ela, quem trocou de casa lê a tela inteira achando que é a dele — e
          * um turno de outra casa é exatamente o tipo de coisa que se confunde.
          */}
        {/*
          * QUEM NÃO TEM CASA DE TRABALHO (Líder Noturno Geral, Enfermagem, Gestor
          * Geral, Subgerência) abre a primeira casa da lista, ou a que
          * escolheu, e a tela não dizia qual: a Passagem falava "nesta casa" sem
          * nome. A simulação contra o servidor viu o noturno olhando a AI1 achando
          * que olhava a dele (fase 213). O nome da casa vai no alto, com a troca.
          */}
        {/* Desde a fase 379 (decidido pelo dono em 14/12) o cartão só aparece para quem não tem
            o botão do alto: com mais de uma casa, o alto já diz Vendo AI3 com a troca, e o cartão
            se repetia em quase toda tela. */}
        {!casa && casaAtual && houses.length <= 1 && TELAS_DA_CASA.has(String(abaEfetiva)) && (
          <div className="notice c-info casa-aberta" role="status">
            <span>Você está na <b>{casaAtual.code} · {casaAtual.name}</b>.</span>{' '}
            {houses.length > 1 && (
              <button className="btn sm ghost" onClick={() => setFolhaCasa(true)}>Trocar de casa</button>
            )}
          </div>
        )}
        {olhandoOutra && casaAtual && (
          <div className="notice c-info" role="status">
            <b>Você está olhando {casaAtual.code} · {casaAtual.name}.</b>{' '}
            Não é a sua casa de trabalho.{' '}
            <button className="btn sm ghost" onClick={() => setEscolhida(null)}>
              Voltar para a minha
            </button>
          </div>
        )}

        {abaEfetiva === 'dia' && ve('dia') && (
          casaAtual
            ? <Dia houseId={casaAtual.id} casaLabel={`${casaAtual.code} · ${casaAtual.name}`}
                   papel={me.role}
                   /* A linha do tempo aponta para outras telas: "chamada
                      aberta", "passagem por assinar", "ocorrência em
                      acompanhamento". Sem esta função, o evento chegava com
                      a ação escrita pelo servidor e sem botão nenhum. */
                   irPara={(destino) => { setAba(destino as typeof aba); setMais(false); marcarChegada(); }}
                   alcanca={ve} pessoa={me.id} meuNome={me.fullName} />
            : (
              <div className="card">
                <p className="mutetxt" style={{ margin: 0 }}>
                  Você não tem uma unidade no seu alcance hoje. Se isso parece errado,
                  fale com a coordenação.
                </p>
              </div>
            )
        )}

        {abaEfetiva === 'avisos' && (
          <Avisos alcanca={ve} papel={me.role} irPara={(destino) => { setAba(destino as typeof aba); setMais(false); marcarChegada(); }}
                  onMudou={() => {
            api<{ naoLidas: number }>('/notifications/count')
              .then((r) => setNaoLidos(r.naoLidas)).catch(() => {});
          }} />
        )}

        {abaEfetiva === 'campos_do_perfil' && casaAtual && ve('campos_do_perfil') && (
          <CamposDoPerfil houseId={casaAtual.id} casaLabel={`${casaAtual.code} · ${casaAtual.name}`} />
        )}

        {abaEfetiva === 'portaria' && casaAtual && ve('portaria') && (
          <Portaria houseId={casaAtual.id} casaLabel={`${casaAtual.code} · ${casaAtual.name}`} liderDaPortaria={!!me.liderDaPortaria} />
        )}

        {abaEfetiva === 'cozinha' && casaAtual && (
          <Cozinha houseId={casaAtual.id} casaLabel={`${casaAtual.code} · ${casaAtual.name}`}
                   papel={me.role} />
        )}

        {abaEfetiva === 'chamada' && ve('chamada') && casaAtual && <Chamada houseId={casaAtual.id} />}

        {abaEfetiva === 'acolhidos' && ve('acolhidos') && casaAtual && (
          <Acolhidos houseId={casaAtual.id} casaLabel={`${casaAtual.code} · ${casaAtual.name}`}
                     papel={me.role} abrir={abrirCrianca} paraALista={paraALista} />
        )}

        {abaEfetiva === 'passagem' && ve('passagem') && casaAtual && (
          <Passagem houseId={casaAtual.id} />
        )}

        {abaEfetiva === 'agenda' && ve('agenda') && casaAtual && <Agenda houseId={casaAtual.id} papel={me.role} />}

        {abaEfetiva === 'unidades' && ve('unidades') && <DiaDasUnidades papel={me.role} />}

        {abaEfetiva === 'plantao' && ve('plantao') && casaAtual && (
          <PainelPlantao houseId={casaAtual.id}
                         casaLabel={`${casaAtual.code} · ${casaAtual.name}`}
                         papel={me.role} />
        )}

        {abaEfetiva === 'equipe' && administra && (
          <Equipe papel={me.role} todasAsCasas={!!me.todasAsCasas}
                  irPara={(destino) => { setAba(destino as typeof aba); setMais(false); window.scrollTo(0, 0); marcarChegada(); }} />
        )}
        {abaEfetiva === 'encontros' && ve('encontros') && (
          <Encontros meuId={me.id} ve={ve} casaId={casaAtual?.id ?? null}
                     irPara={(destino) => { setAba(destino as typeof aba); setMais(false); window.scrollTo(0, 0); marcarChegada(); }} />
        )}

        {abaEfetiva === 'metricas' && ve('metricas') && <Metricas />}
        {abaEfetiva === 'ranking' && ve('ranking') && <Ranking />}
        {abaEfetiva === 'financeiro' && ve('financeiro') && casaAtual && (
          <Financeiro houseId={casaAtual.id} casaLabel={`${casaAtual.code} · ${casaAtual.name}`} papel={me.role} />
        )}
        {abaEfetiva === 'trabalho' && ve('trabalho') && <Trabalho />}
        {abaEfetiva === 'periodo' && ve('periodo') && (
          <Periodo casaId={casaAtual?.id ?? null} />
        )}
        {abaEfetiva === 'setores' && administra && <Setores papel={me.role} />}

        {abaEfetiva === 'rotina' && veRotina && casaAtual && (
          <Rotina houseId={casaAtual.id} papel={me.role} />
        )}

        {abaEfetiva === 'escala' && ve('escala') && casaAtual && (
          <Escala houseId={casaAtual.id} papel={me.role}
                  casaLabel={`${casaAtual.code} — ${casaAtual.name}`} />
        )}

        {abaEfetiva === 'impacto' && ve('impacto') && (
          <TrabalhoSocial papel={me.role} houseId={casaAtual?.id ?? null} />
        )}
        {abaEfetiva === 'internacao' && ve('internacao') && casaAtual && (
          <Internacao houseId={casaAtual.id} casaLabel={`${casaAtual.code} — ${casaAtual.name}`}
                      papel={me.role} />
        )}
        {abaEfetiva === 'saude' && veSaude && casaAtual && (
          <Saude houseId={casaAtual.id} casaLabel={`${casaAtual.code} · ${casaAtual.name}`}
                 papel={me.role} />
        )}

        {/* Ocorrência e ATA são de todo mundo do plantão: quem viu o fato é
            quem registra, e quem conduz o turno é quem fecha. */}
        {abaEfetiva === 'ocorrencias' && ve('ocorrencias') && casaAtual && <Ocorrencias houseId={casaAtual.id} papel={me.role} />}

        {abaEfetiva === 'ata' && ve('ata') && casaAtual && (
          <Ata houseId={casaAtual.id} papel={me.role}
               casaLabel={`${casaAtual.code} — ${casaAtual.name}`} />
        )}

        {abaEfetiva === 'cofre' && veCofre && casaAtual && (
          <Cofre houseId={casaAtual.id} papel={me.role} />
        )}

        {abaEfetiva === 'transferencias' && veTransferencias && casaAtual && (
          <Transferencias houseId={casaAtual.id} />
        )}

        {abaEfetiva === 'alinhamentos' && ve('alinhamentos') && casaAtual && (
          <Alinhamentos houseId={casaAtual.id}
                        casaLabel={`${casaAtual.code} — ${casaAtual.name}`} />
        )}

        {abaEfetiva === 'acompanhamentos' && veAcompanhamentos && casaAtual && (
          <Acompanhamentos houseId={casaAtual.id}
                           casaLabel={`${casaAtual.code} — ${casaAtual.name}`}
                           papel={me.role} />
        )}

        {abaEfetiva === 'painel' && vePainel && casaAtual && (
          <Painel houseId={casaAtual.id}
                  casaLabel={`${casaAtual.code} — ${casaAtual.name}`}
                  papel={me.role} />
        )}

        {abaEfetiva === 'sincronizacao' && veSync && casaAtual && (
          <Sincronizacao houseId={casaAtual.id}
                         casaLabel={`${casaAtual.code} — ${casaAtual.name}`}
                         papel={me.role} />
        )}

        {abaEfetiva === 'implantacao' && ve('implantacao') && <Implantacao />}
        {abaEfetiva === 'guia' && ve('guia') && (
          <Guia papel={me.role} todasAsCasas={!!me.todasAsCasas} doTurno={abasDoTurno} ve={ve}
                variasCasas={houses.length > 1} trocarDeCasa={() => setFolhaCasa(true)}
                irPara={(destino) => { setAba(destino as typeof aba); setMais(false); window.scrollTo(0, 0); marcarChegada(); }} />
        )}
        {abaEfetiva === 'sugestoes' && ve('sugestoes') && (
          <Sugestoes houseId={casaAtual?.id ?? null} casaLabel={casaAtual ? `${casaAtual.code} · ${casaAtual.name}` : ''}
                     todas={me.role !== 'coordenador' || !!me.todasAsCasas} />
        )}

        {abaEfetiva === 'arquivo' && veArquivo && casaAtual && (
          <Arquivo houseId={casaAtual.id} papel={me.role} />
        )}

        {abaEfetiva === 'casas' && ve('casas') && (
          <>
            <div className="eyebrow">Unidades no seu alcance</div>
            <div className="stack">
              {houses.map((h) => (
                <button className="card row" key={h.id}
                        aria-current={casaAtual?.id === h.id ? 'true' : undefined}
                        onClick={() => { setEscolhida(h.id); setAba('dia'); }}>
                  <div className="grow" style={{ textAlign: 'left' }}>
                    <b className="ff">{h.code}</b>
                    <div className="mutetxt">{h.name}</div>
                    {h.address && <div className="mutetxt">{h.address}</div>}
                  </div>
                  {casaAtual?.id === h.id && <span className="pill c-ok">olhando</span>}
                  <span className={`pill ${KIND_TONE[h.kind] ?? 'c-mute'}`}>
                    {h.kind === 'casa_lar' ? 'Casa-lar' : 'Abrigo institucional'}
                  </span>
                </button>
              ))}
              {houses.length === 0 && (
                <div className="card">
                  <p className="mutetxt" style={{ margin: 0 }}>
                    Nenhuma unidade no seu alcance. Se isso parece errado, fale com a coordenação.
                  </p>
                </div>
              )}
            </div>
            <p className="mutetxt" style={{ marginTop: 12 }}>
              Aqui estão as unidades em que você trabalha.
            </p>
          </>
        )}
        </BarreiraDeErro>
      </main>

      {/* A ACOLHE+AI (fase 192): minimizada em todas as telas. Ela oferece só as
          telas que este cargo alcança, e lê o sistema por esta tela, com esta sessão. */}
      <AcolheAI
        nome={me.fullName}
        papel={me.todasAsCasas && me.role === 'coordenador' ? 'coordenacao_geral' : me.role}
        casa={casaAtual ? { id: casaAtual.id, nome: casaAtual.name } : null}
        telaAtual={[...abasDoTurno.map((t) => ({ aba: t.aba, titulo: t.label })), ...PORTAS]
          .find((t) => t.aba === abaEfetiva)?.titulo ?? (abaEfetiva === 'avisos' ? 'Avisos' : String(abaEfetiva))}
        telas={[
          ...abasDoTurno.map((t) => ({ chave: t.aba, titulo: t.label, frase: FRASE_DAS_ABAS[t.aba] })),
          ...PORTAS.filter((p) => ve(p.aba)).map((p) => ({ chave: p.aba, titulo: p.titulo, frase: p.descricao })),
          { chave: 'avisos', titulo: 'Avisos', frase: 'O sino: o que precisa de alguém.' },
        ]}
        navegar={(tela) => { setAba(tela as typeof aba); setMais(false); }}
        abrirCrianca={(id) => { setAbrirCrianca({ id }); setAba('acolhidos'); setMais(false); marcarChegada(); }}
      />

      {/* O DITADO (fase 195): o microfone junto de todo campo de texto longo. */}
      <DitadoNosCampos />
      <CuidadoComAsPalavras />
      {/* A TELA SE TRAVA QUANDO FICA PARADA (fase 335): o tablet é da casa. */}
      <TravaPorTempoParado nome={me.fullName} aoSair={() => void sair()} />
      {/* A MARCA D'ÁGUA (fase 345): o print que circular diz de quem saiu. */}
      <MarcaDagua nome={me.fullName} cargo={me.role} profissao={me.profissao} />

      {sessaoTerminou && (
        <FolhaSessaoTerminou email={me.email} onEntrou={() => setSessaoTerminou(false)}
                             onOutraConta={() => void sair()} />
      )}

      {mais && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-mais"
             onClick={(e) => { if (e.target === e.currentTarget) setMais(false); }}>
          <div className="sheet">
            <h3 id="t-mais">Mais</h3>
            {/*
              * A FOLHA LÊ A TABELA DE PORTAS (fase 150), e antes eram vinte e
              * cinco blocos escritos um a um aqui dentro. Lista escrita à mão ao
              * lado de outra lista com as mesmas chaves é como uma tela nasce
              * sem porta: quem acrescenta a tela mexe numa e esquece a outra.
              *
              * No celular ela continua CORRIDA, sem os grupos da barra lateral:
              * rolar o polegar é mais barato do que decidir em qual seção olhar,
              * e quem abre o "Mais" às 23h já sabe o nome do que procura.
              */}
            {/* A BUSCA (fase 314) e A GRADE (fase 316, decisão de 12/11): as telas ficam em duas
                colunas, com o desenho e o nome, de A a Z. Em cartões altos com a descrição, o
                educador rolava nove cartões para chegar às Ocorrências; na grade, todas cabem em
                pouco mais de uma tela. Quem procura pelo campo vê os achados com a descrição,
                que são poucos. A descrição de cada tela continua no Guia do sistema. */}
            <label className="f" htmlFor="busca-mais" style={{ marginTop: 6 }}>Procurar uma tela</label>
            <input id="busca-mais" type="search" value={buscaMais} autoComplete="off"
                   placeholder="Por exemplo: escala, saúde, cozinha"
                   onChange={(e) => setBuscaMais(e.target.value)} />
            {!portasDoMais.length && <p className="mutetxt" role="status">Nenhuma tela com esse nome.</p>}
            <div className={`mais-grade${buscaMais.trim() ? ' com-busca' : ''}`} style={{ marginTop: 12 }}>
              {turnoDeFora.filter((t) => !buscaMais.trim() || semAcento(t.label).includes(semAcento(buscaMais.trim())))
                .map((t) => (
                <button key={t.aba} className="card row" onClick={() => { tocarAba(t.aba); setMais(false); }}>
                  <span className="porta-icone"><Icone nome={t.icone} /></span>
                  <div className="grow" style={{ textAlign: 'left' }}>
                    <b className="ff">{t.label}</b>
                  </div>
                </button>
              ))}
              {portasDoMais.map((porta) => (
                <button key={porta.aba} className="card row" title={porta.descricao}
                        onClick={() => { setAba(porta.aba as typeof aba); setMais(false); }}>
                  <span className="porta-icone"><Icone nome={porta.icone} /></span>
                  <div className="grow" style={{ textAlign: 'left' }}>
                    <b className="ff">{porta.titulo}</b>
                    <div className="mutetxt">{porta.descricao}</div>
                  </div>
                </button>
              ))}
            </div>
            <button className="btn sec block" style={{ marginTop: 16 }}
                    onClick={() => { setMais(false); setEscolhendoFavoritos(true); }}>
              Escolher a barra de baixo
            </button>
            <p className="mutetxt" style={{ marginTop: 6 }}>Ou segure o dedo na barra de baixo.</p>
            <button className="btn sec block" style={{ marginTop: 10 }} onClick={() => setMais(false)}>
              Fechar
            </button>
          </div>
        </div>
      )}

      {escolhendoFavoritos && (
        <FolhaDosFavoritos telas={telasEscolhiveis} escolhidas={meusFavoritos} comPadrao={comFavoritos}
                           onFechar={() => setEscolhendoFavoritos(false)} onGravar={gravarFavoritos} />
      )}

      {(sugerirSenha || trocarSenha) && (
        <SenhaPessoal
          email={me.email}
          casa={casa?.name ?? null}
          primeiroAcesso={sugerirSenha}
          semSenhaAinda={!!me.semSenha && sugerirSenha}
          onPronto={() => {
            setSugerirSenha(false); setTrocarSenha(false);
            setMe({ ...me, mustChangePassword: false, semSenha: false });
          }}
          onAdiar={() => { setSugerirSenha(false); setTrocarSenha(false); }}
        />
      )}
    </div>
  );
}

/**
 * ENTRAR DE NOVO SEM PERDER A TELA (fase 168).
 *
 * Na MESMA conta: o e-mail vem da sessão que terminou e não se troca aqui.
 * Outra pessoa assumindo a tela de quem saiu escreveria em nome de quem
 * estava; para trocar de pessoa, o caminho é sair, que desmonta a tela de
 * propósito.
 */
function FolhaSessaoTerminou({ email, onEntrou, onOutraConta }: {
  email: string; onEntrou: () => void; onOutraConta: () => void;
}) {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(''); setOcupado(true);
    try {
      const r = await api<{ token: string }>('/auth/login', {
        method: 'POST', body: JSON.stringify({ email, password: senha }),
      });
      setToken(r.token);
      onEntrou();
    } catch (x) {
      setErro(x instanceof Error ? x.message : 'Não foi possível entrar. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-sessao">
      <form className="sheet" onSubmit={entrar}>
        <h3 id="t-sessao">Sua sessão terminou</h3>
        <p>
          O que você escreveu continua nesta tela. Entre de novo e toque em salvar outra vez.
        </p>
        <label className="f" htmlFor="sessao-email">E-mail</label>
        <input id="sessao-email" className="field" value={email} readOnly />
        <label className="f" htmlFor="sessao-senha">Senha</label>
        <input id="sessao-senha" className="field" type="password" autoComplete="current-password"
               value={senha} onChange={(e) => setSenha(e.target.value)} autoFocus />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <div className="acoes" style={{ marginTop: 16 }}>
          <button className="btn" type="submit" disabled={ocupado}>
            {ocupado ? 'Entrando…' : 'Entrar e continuar'}
          </button>
          <button className="btn sec" type="button" onClick={onOutraConta}>
            Sair e entrar com outra conta
          </button>
        </div>
      </form>
    </div>
  );
}


/**
 * Recomeçar a demonstração (fase 312): o protótipo guarda neste aparelho o que a pessoa
 * registra (`prototipo-guardado.ts`), e aqui se apaga tudo e se volta ao começo. Só no
 * protótipo; no sistema de verdade nada se apaga.
 */
function RecomecarADemonstracao() {
  const [certeza, setCerteza] = useState(false);
  if (import.meta.env.VITE_PROTOTIPO !== '1') return null;
  const recomecar = async () => {
    const { apagarODiario } = await import('./prototipo-guardado');
    await apagarODiario();
    window.location.reload();
  };
  return (
    <div className="recomecar">
      {!certeza ? (
        <button type="button" className="btn ghost sm" onClick={() => setCerteza(true)}>Recomeçar a demonstração</button>
      ) : (
        <div className="stack" role="group" aria-label="Recomeçar a demonstração">
          <p className="mutetxt" style={{ margin: 0 }}>O que você registrou neste aparelho sai, e a demonstração volta ao começo.</p>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn sm" onClick={() => void recomecar()}>Recomeçar</button>
            <button type="button" className="btn sm sec" onClick={() => setCerteza(false)}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}
