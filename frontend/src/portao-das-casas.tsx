import { useEffect, useMemo, useState } from 'react';
import { api, ErroApi } from './api';
import { corDaUnidade } from './cores-das-unidades';
import { Ficha } from './quadro';
import { quantos } from '../../backend/src/kernel/common/quantos';

/**
 * O PORTÃO DAS OITO CASAS (fase 354, pedido de 05/12).
 *
 * "A portaria é uma só para todas as casas, então pinta e coloca o nome de cada casa para eles
 * saberem de qual é qual; métricas de qual casa tem mais visita, com observações das visitas,
 * tempo de visita e controle da quantidade de visitas que pode por hora."
 *
 * Decidido pelo dono no mesmo dia: com a hora cheia, a portaria registra que a pessoa aguarda, a
 * casa é avisada e libera ou não, e a portaria registra se ela entrou ou foi embora; o limite por
 * hora é da gestão, da Subgerência, da coordenação da casa e do líder da portaria; as métricas são da portaria (as oito casas), da
 * coordenação (a sua) e da gestão (as oito), sempre por CASA, nunca por criança.
 *
 * A cor de cada casa vem de `cores-das-unidades.ts` e só pinta a borda e o ponto: o nome vem
 * sempre escrito. A cor de estado (a pílula) continua dizendo só *isto precisa de alguém?*.
 */

export interface CasaDoPortao {
  id: string; codigo: string; nome: string;
  limitePorHora: number | null; entradasNaHora: number; naCasaAgora: number;
  aguardando: number; visitasHoje: number; horaCheia: boolean;
  /** Quem pode mudar o limite desta casa (06/12: gestão, Subgerência, a coordenação dela, o líder da portaria). */
  podeDefinirLimite?: boolean;
}
export interface PortaoDasCasas {
  podeDefinirLimite: boolean; podeVerMetricas: boolean; podeDecidirEspera: boolean;
  /** Só a portaria registra se a pessoa entrou ou foi embora (decisão de 06/12). */
  podeRegistrarDesfecho?: boolean;
  casas: CasaDoPortao[];
}
export interface Espera {
  id: string; casaId: string; visitante: string; acolhido: string; chegouEm: string;
  nota: string | null; decisao: 'liberada' | 'nao_liberada' | null;
  decididoEm: string | null; decididoPor: string | null; notaDaCasa: string | null;
}
interface VisitaDoDia {
  id: string; visitante: string; acolhido: string | null; entrouEm: string; saiuEm: string | null;
  minutos: number; notaEntrada: string | null; notaSaida: string | null;
  excecao: boolean; pelaEspera: boolean;
  /* Para a portaria: a equipe da casa deixou observação, cujo texto é da casa (06/12). */
  notaEntradaDaCasa?: boolean; notaSaidaDaCasa?: boolean;
}
interface MetricaDaCasa {
  casaId: string; visitas: number; minutosMedio: number | null; minutosMaisLonga: number | null;
  comObservacao: number; excecoes: number; esperas: number; liberadas: number;
  naoLiberadas: number; foramEmbora: number; horaDePico: number | null; visitasNoPico: number;
}
interface Metricas {
  de: string; ate: string; casas: MetricaDaCasa[];
  porHora: { casaId: string; hora: number; visitas: number }[];
  porDiaDaSemana: { casaId: string; dia: number; visitas: number }[];
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', {
  timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
const erroDe = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao);
const dataBR = (d: string) => d.split('-').reverse().join('/');

/** A duração em palavras curtas: 45 min, 1 h, 1 h 20 min. */
export function duracao(min: number | null | undefined): string {
  if (min === null || min === undefined) return 'sem registro';
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60); const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}
/** O dia de um instante no fuso da instituição, para saber se a espera é de hoje. */
const diaDe = (iso: string | Date) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const haQuanto = (iso: string) => duracao((Date.now() - new Date(iso).getTime()) / 60000);
/**
 * As esperas em palavras (fase 362): a decisão da casa e o desfecho da portaria são coisas
 * diferentes, e quem foi liberado também pode ter ido embora; por isso as duas vão separadas, e a
 * soma da decisão fecha com o total (o que falta é a espera ainda sem resposta da casa).
 */
export function fraseDasEsperas(total: number, liberadas: number, naoLiberadas: number, foramEmbora: number): string {
  if (total === 0) return 'ninguém precisou aguardar';
  const partes = [
    liberadas ? quantos(liberadas, 'liberada', 'liberadas') : '',
    naoLiberadas ? quantos(naoLiberadas, 'não liberada', 'não liberadas') : '',
    total - liberadas - naoLiberadas > 0 ? `${total - liberadas - naoLiberadas} sem resposta da casa` : '',
  ].filter(Boolean);
  const decisao = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}` : partes[0];
  return foramEmbora ? `${decisao}; ${quantos(foramEmbora, 'pessoa foi embora', 'pessoas foram embora')} sem entrar` : decisao;
}

const visitasPor = (n: number) => `${n} ${n === 1 ? 'visita' : 'visitas'}`;

/** A recusa da entrada porque a hora da casa está cheia (o servidor diz o limite). */
export const eHoraCheia = (e: unknown) =>
  e instanceof ErroApi && e.status === 409 && /nesta hora, que é o limite/.test(e.message);

/** O nome da casa com o ponto da cor dela. A cor nunca vem sozinha. */
export function EtiquetaDaCasa({ codigo, nome, curta }: { codigo: string; nome?: string; curta?: boolean }) {
  const cor = corDaUnidade(codigo);
  return (
    <span className="etiqueta-da-casa" style={{ ['--cor-casa' as string]: cor.hex }}>
      <span className="ponto-da-casa" aria-hidden="true" />
      <b>{codigo}</b>{!curta && nome ? <span className="etiqueta-nome"> · {nome}</span> : null}
    </span>
  );
}

/** As casas do portão, uma ao lado da outra, com o resumo de agora. Um toque escolhe a casa. */
export function FaixaDasCasas({ casas, ativa, onEscolher }: {
  casas: CasaDoPortao[]; ativa: string; onEscolher: (id: string) => void;
}) {
  return (
    <div className="faixa-das-casas" role="group" aria-label="As casas do portão" ref={(el) => {
      /* No celular a faixa rola de lado: a casa escolhida entra na vista, uma vez por escolha. */
      if (!el || el.dataset.ativa === ativa) return;
      el.dataset.ativa = ativa;
      const b = el.querySelector<HTMLElement>('.casa-do-portao.on');
      if (b && el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, b.offsetLeft - el.offsetLeft - 12);
    }}>
      {casas.map((c) => {
        const cor = corDaUnidade(c.codigo);
        return (
          <button key={c.id} type="button" aria-pressed={c.id === ativa}
                  className={`casa-do-portao${c.id === ativa ? ' on' : ''}`}
                  title={c.nome}
                  style={{ ['--cor-casa' as string]: cor.hex }} onClick={() => onEscolher(c.id)}>
            <span className="casa-do-portao-nome">
              <span className="ponto-da-casa" aria-hidden="true" />
              <b>{c.codigo}</b> <span className="casa-do-portao-sub">{c.nome}</span>
            </span>
            <span className="casa-do-portao-numeros">
              <span><b>{c.naCasaAgora}</b> na casa</span>
              {c.aguardando > 0 && <span><b>{c.aguardando}</b> aguardando</span>}
              <span>{c.limitePorHora === null
                ? `${c.entradasNaHora} nesta hora`
                : `${c.entradasNaHora} de ${c.limitePorHora} nesta hora`}</span>
            </span>
            {c.horaCheia && <span className="pill c-warn">hora cheia</span>}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Quem aguarda a casa no portão. A equipe da casa libera ou não; a portaria diz se a pessoa
 * entrou ou foi embora. O que já terminou sai da lista (e fica nas visitas de hoje e nas métricas).
 */
export function AguardandoACasa({ esperas, casas, podeDecidir, podeRegistrar, onFeito }: {
  esperas: Espera[]; casas: CasaDoPortao[]; podeDecidir: boolean; podeRegistrar: boolean;
  onFeito: (msg: string) => void;
}) {
  const [negando, setNegando] = useState<Espera | null>(null);
  const [erro, setErro] = useState('');
  const casa = (id: string) => casas.find((c) => c.id === id);

  async function decidir(w: Espera, liberar: boolean, nota?: string) {
    setErro('');
    try {
      const r = await api<{ aviso: string }>(`/people/portaria/esperas/${w.id}/decisao`, {
        method: 'POST', body: JSON.stringify({ liberar, nota }) });
      setNegando(null); onFeito(`${w.visitante}: ${r.aviso}`);
    } catch (e) { setErro(erroDe(e, 'Não foi possível registrar a resposta da casa.')); }
  }
  async function desfecho(w: Espera, entrou: boolean) {
    setErro('');
    try {
      const r = await api<{ aviso: string }>(`/people/portaria/esperas/${w.id}/desfecho`, {
        method: 'POST', body: JSON.stringify({ entrou }) });
      onFeito(`${w.visitante}: ${r.aviso}`);
    } catch (e) { setErro(erroDe(e, 'Não foi possível registrar.')); }
  }

  if (esperas.length === 0) return null;
  return (
    <section className="aguardando-a-casa" aria-label="Aguardando a casa">
      <div className="eyebrow">Aguardando a casa · {esperas.length}</div>
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      <ul className="lista-espera">
        {esperas.map((w) => {
          const c = casa(w.casaId);
          /* A espera vale no dia em que a pessoa chegou (fase 355): a de outro dia só se encerra. */
          const deOutroDia = diaDe(w.chegouEm) !== diaDe(new Date());
          return (
            <li key={w.id} className="espera" style={{ ['--cor-casa' as string]: corDaUnidade(c?.codigo).hex }}>
              <div className="espera-topo">
                {c && <EtiquetaDaCasa codigo={c.codigo} nome={c.nome} />}
                {w.decisao === null && <span className="pill c-info">esperando a resposta da casa</span>}
                {w.decisao === 'liberada' && <span className="pill c-ok">a casa liberou</span>}
                {w.decisao === 'nao_liberada' && <span className="pill c-warn">a casa não liberou</span>}
              </div>
              <p className="espera-quem"><b>{w.visitante}</b> para ver {w.acolhido}</p>
              <p className="mutetxt">
                {deOutroDia
                  ? `Chegou em ${diaDe(w.chegouEm).slice(0, 5)} às ${hora(w.chegouEm)}. Esta espera é de outro dia e ficou aberta`
                  : `Chegou às ${hora(w.chegouEm)}, aguarda há ${haQuanto(w.chegouEm)}`}
                {w.nota ? `. ${w.nota}` : ''}</p>
              {w.decisao && (
                <p className="espera-resposta">
                  {w.decisao === 'liberada' ? 'Liberada' : 'Não liberada'} às {hora(w.decididoEm!)}
                  {w.decididoPor ? ` por ${w.decididoPor}` : ''}{w.notaDaCasa ? `: ${w.notaDaCasa}` : ''}
                </p>
              )}
              <div className="row espera-acoes">
                {deOutroDia && podeRegistrar && (
                  <button type="button" className="btn sm sec" onClick={() => desfecho(w, false)}>
                    Encerrar: a pessoa foi embora
                  </button>
                )}
                {!deOutroDia && w.decisao === null && podeDecidir && (
                  <>
                    <button type="button" className="btn sm" onClick={() => decidir(w, true)}>Liberar a visita</button>
                    <button data-acolhe-abre="" type="button" className="btn sm sec" onClick={() => setNegando(w)}>
                      Não liberar
                    </button>
                  </>
                )}
                {!deOutroDia && w.decisao === 'liberada' && podeRegistrar && (
                  <button type="button" className="btn sm" onClick={() => desfecho(w, true)}>Entrou</button>
                )}
                {!deOutroDia && w.decisao !== null && podeRegistrar && (
                  <button type="button" className="btn sm sec" onClick={() => desfecho(w, false)}>Foi embora</button>
                )}
                {!deOutroDia && w.decisao === null && podeRegistrar && (
                  <button type="button" className="btn sm ghost" onClick={() => desfecho(w, false)}>
                    Desistiu de esperar
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {negando && (
        <FolhaNaoLiberar w={negando} onFechar={() => setNegando(null)}
                         onEnviar={(nota) => decidir(negando, false, nota)} erro={erro} />
      )}
    </section>
  );
}

function FolhaNaoLiberar({ w, onFechar, onEnviar, erro }: {
  w: Espera; onFechar: () => void; onEnviar: (nota: string) => void; erro: string;
}) {
  const [nota, setNota] = useState('');
  const pode = nota.trim().length >= 5;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-nao-liberar"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-nao-liberar">Não liberar a visita de {w.visitante}</h3>
        <p className="mutetxt">A portaria lê o motivo e avisa a pessoa no portão.</p>
        <label className="f" htmlFor="nl-nota">Motivo</label>
        <textarea id="nl-nota" maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)}
                  placeholder="Ex.: a criança está dormindo, pode voltar amanhã à tarde." />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {!pode && <p className="mutetxt">Escreva o motivo para registrar.</p>}
        <div className="row rodape">
          <button type="button" className="btn sec" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn" disabled={!pode} onClick={() => onEnviar(nota.trim())}>
            Registrar que não liberou
          </button>
        </div>
      </div>
    </div>
  );
}

/** As visitas de hoje numa casa: quem, a hora de entrar e de sair, o tempo e as observações. */
export function VisitasDeHoje({ casa, volta }: { casa: CasaDoPortao; volta: number }) {
  const [lista, setLista] = useState<VisitaDoDia[]>([]);
  const [carregou, setCarregou] = useState(false);
  const [erro, setErro] = useState('');
  useEffect(() => {
    let vivo = true;
    setCarregou(false); setErro('');
    const ler = () => api<VisitaDoDia[]>(`/people/portaria/visitas-do-dia?houseId=${casa.id}`)
      .then((r) => { if (vivo) { setLista(r); setErro(''); setCarregou(true); } })
      .catch((e) => { if (vivo) { setErro(erroDe(e, 'Não foi possível abrir as visitas de hoje.')); setCarregou(true); } });
    ler();
    /* AO VIVO (fase 377, pedido de 13/12: "se as visitas ficam aparecendo em tempo correndo"):
       a lista se relê a cada 30 segundos com a tela à vista, como as casas e as esperas, e o
       "na casa há" anda junto. Com a tela escondida, não pergunta nada. */
    const relogio = window.setInterval(() => { if (document.visibilityState === 'visible') ler(); }, 30_000);
    return () => { vivo = false; window.clearInterval(relogio); };
  }, [casa.id, volta]);

  return (
    <section className="visitas-de-hoje" aria-label="Visitas de hoje"
             style={{ ['--cor-casa' as string]: corDaUnidade(casa.codigo).hex }}>
      <div className="eyebrow">Visitas de hoje · <EtiquetaDaCasa codigo={casa.codigo} curta />{carregou && !erro ? ` · ${lista.length}` : ''}</div>
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {carregou && !erro && lista.length === 0 && <p className="mutetxt">Nenhuma visita hoje nesta casa.</p>}
      {lista.length > 0 && (
        <ol className="linha-das-visitas">
          {lista.map((v) => (
            <li key={v.id}>
              <span className="lv-hora">{hora(v.entrouEm)}{v.saiuEm ? `–${hora(v.saiuEm)}` : ''}</span>
              <span className="lv-corpo">
                <b>{v.visitante}</b>{v.acolhido && <span className="mutetxt"> para {v.acolhido}</span>}
                <span className="lv-tags">
                  <span className={`pill ${v.saiuEm ? 'c-ok' : 'c-info'}`}>
                    {v.saiuEm ? duracao(v.minutos) : `na casa há ${duracao(v.minutos)}`}
                  </span>
                  {v.pelaEspera && <span className="pill">liberada pela casa</span>}
                  {v.excecao && <span className="pill">com exceção</span>}
                </span>
                {v.notaEntrada && <small className="lv-nota">Na entrada: {v.notaEntrada}</small>}
                {v.notaEntradaDaCasa && <small className="lv-nota">Na entrada, a casa deixou observação.</small>}
                {v.notaSaida && <small className="lv-nota">Na saída: {v.notaSaida}</small>}
                {v.notaSaidaDaCasa && <small className="lv-nota">Na saída, a casa deixou observação.</small>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** A folha da saída: a observação é opcional, e a duração vem da hora de agora. */
export function FolhaSaida({ nome, entrouEm, onFechar, onEnviar }: {
  nome: string; entrouEm: string; onFechar: () => void; onEnviar: (nota: string) => Promise<void>;
}) {
  const [nota, setNota] = useState('');
  const [erro, setErro] = useState('');
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-saida"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-saida">Saída de {nome}</h3>
        <p className="mutetxt">Entrou às {hora(entrouEm)}, está na casa há {haQuanto(entrouEm)}. A hora da saída é a de agora.</p>
        <label className="f" htmlFor="sai-nota">Observação <small>opcional</small></label>
        <textarea id="sai-nota" maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)}
                  placeholder="Ex.: saiu mais cedo, combinou de voltar no sábado." />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <div className="row rodape">
          <button type="button" className="btn sec" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn" onClick={async () => {
            setErro('');
            try { await onEnviar(nota.trim()); } catch (e) { setErro(erroDe(e, 'Não foi possível registrar a saída.')); }
          }}>Registrar a saída</button>
        </div>
      </div>
    </div>
  );
}

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** As métricas das visitas, por casa: quantas, quanto tempo, a hora de pico, as esperas. */
export function MetricasDasVisitas({ portao, onLimite }: { portao: PortaoDasCasas; onLimite: () => void }) {
  const [dias, setDias] = useState(30);
  const [m, setM] = useState<Metricas | null>(null);
  const [erro, setErro] = useState('');
  const [foco, setFoco] = useState<string>('todas');
  useEffect(() => {
    let vivo = true;
    setM(null); setErro('');
    const ate = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const d = new Date(`${ate}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - (dias - 1));
    api<Metricas>(`/people/portaria/metricas?de=${d.toISOString().slice(0, 10)}&ate=${ate}`)
      .then((r) => { if (vivo) setM(r); })
      .catch((e) => { if (vivo) setErro(erroDe(e, 'Não foi possível abrir as métricas.')); });
    return () => { vivo = false; };
  }, [dias]);

  const casas = portao.casas;
  const nomeDe = (id: string) => casas.find((c) => c.id === id);
  const linhas = useMemo(() => (m?.casas ?? [])
    .map((x) => ({ ...x, casa: nomeDe(x.casaId) }))
    .filter((x) => x.casa)
    .sort((a, b) => a.casa!.codigo.localeCompare(b.casa!.codigo)), [m, casas]);
  const total = linhas.reduce((s, x) => s + x.visitas, 0);
  const maior = Math.max(1, ...linhas.map((x) => x.visitas));
  const maisVisitada = linhas.length > 1 && total > 0
    ? linhas.reduce((a, b) => (b.visitas > a.visitas ? b : a)) : null;
  const somaMin = linhas.reduce((s, x) => s + (x.minutosMedio ?? 0) * x.visitas, 0);
  const medio = total ? somaMin / total : null;
  const esperas = linhas.reduce((s, x) => s + x.esperas, 0);
  const liberadas = linhas.reduce((s, x) => s + x.liberadas, 0);
  const naoLiberadas = linhas.reduce((s, x) => s + x.naoLiberadas, 0);
  const foramEmbora = linhas.reduce((s, x) => s + x.foramEmbora, 0);
  const comObservacao = linhas.reduce((s, x) => s + x.comObservacao, 0);
  const [tabela, setTabela] = useState(false);

  const doFoco = (k: string) => foco === 'todas' || k === foco;
  const porHora = Array.from({ length: 24 }, (_, h) => (m?.porHora ?? [])
    .filter((x) => x.hora === h && doFoco(x.casaId)).reduce((s, x) => s + x.visitas, 0));
  const primeiraHora = porHora.findIndex((n) => n > 0);
  const ultimaHora = 23 - [...porHora].reverse().findIndex((n) => n > 0);
  const horas = primeiraHora < 0 ? [] : Array.from({ length: ultimaHora - primeiraHora + 1 }, (_, i) => primeiraHora + i);
  const maxHora = Math.max(1, ...porHora);
  const porDia = DIAS.map((_, d) => (m?.porDiaDaSemana ?? [])
    .filter((x) => x.dia === d && doFoco(x.casaId)).reduce((s, x) => s + x.visitas, 0));
  const maxDia = Math.max(1, ...porDia);
  const corFoco = foco === 'todas' ? undefined : corDaUnidade(nomeDe(foco)?.codigo).hex;
  /* A hora de mais movimento de todas as casas juntas (ou da escolhida), pelas entradas. */
  const horaCheia = horas.length ? horas.reduce((a, h) => (porHora[h] > porHora[a] ? h : a), horas[0]) : null;

  return (
    <section className="metricas-das-visitas" aria-label="Métricas das visitas">
      <div className="row metricas-topo">
        <div className="filtros" role="group" aria-label="Período">
          {[7, 30, 90].map((n) => (
            <button key={n} type="button" aria-pressed={dias === n} className={dias === n ? 'on' : ''}
                    onClick={() => setDias(n)}>{n} dias</button>
          ))}
        </div>
        {m && <span className="mutetxt">de {dataBR(m.de)} a {dataBR(m.ate)}</span>}
      </div>
      <p className="mutetxt">Os números são de cada casa, nunca de uma criança nem de uma família. Quantidade de
        visitas não é avaliação de ninguém.</p>
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {!m && !erro && <p className="mutetxt" aria-busy="true">Abrindo as métricas…</p>}

      {m && (
        <>
          {/* O QUADRO (fase 362, o desenho do Painel, do Ranking e do Financeiro): o número grande e
              as fichas. Sempre por casa, nunca por criança nem por família. */}
          <section className="quadro quadro-do-portao" aria-label="As visitas no período">
            <div className="quadro-heroi">
              <span className="quadro-rotulo">Visitas no período</span>
              <span className="quadro-numero">{total}</span>
              <span className="quadro-detalhe">
                {linhas.length === 1 ? linhas[0].casa!.nome : `nas ${linhas.length} casas`}
              </span>
            </div>
            <div className="quadro-fichas">
              <Ficha icone="rotina" rotulo="Tempo médio de visita" valor={total ? duracao(medio) : '—'}
                     detalhe={total ? 'da entrada à saída' : 'nenhuma visita no período'} />
              <Ficha icone="pulso" rotulo="Hora de mais movimento"
                     valor={horaCheia === null ? '—' : `${horaCheia}h às ${horaCheia + 1}h`}
                     detalhe={horaCheia === null ? 'nenhuma visita no período'
                       : `${visitasPor(porHora[horaCheia])}${foco === 'todas' ? '' : `, na ${nomeDe(foco)?.codigo}`}`} />
              <Ficha icone="mao" rotulo="Esperas com a hora cheia" valor={esperas}
                     detalhe={fraseDasEsperas(esperas, liberadas, naoLiberadas, foramEmbora)} />
              {maisVisitada
                ? <Ficha icone="casas" rotulo="A casa com mais visitas" valor={maisVisitada.casa!.codigo}
                         detalhe={`${maisVisitada.casa!.nome}, ${visitasPor(maisVisitada.visitas)}`} />
                : <Ficha icone="escrever" rotulo="Com observação" valor={comObservacao}
                         detalhe="visitas com observação na entrada ou na saída" />}
            </div>
          </section>

          <h3 className="ff">Visitas por casa</h3>
          <ul className="barras-das-casas">
            {linhas.map((x) => (
              <li key={x.casaId} style={{ ['--cor-casa' as string]: corDaUnidade(x.casa!.codigo).hex }}>
                <span className="bc-nome"><EtiquetaDaCasa codigo={x.casa!.codigo} nome={x.casa!.nome} /></span>
                <span className="bc-trilho" aria-hidden="true">
                  <span className="bc-barra" style={{ width: `${(x.visitas / maior) * 100}%` }} />
                </span>
                <span className="bc-n">{visitasPor(x.visitas)}</span>
              </li>
            ))}
          </ul>

          <div className="cartoes-das-casas">
            {linhas.map((x) => (
              <article key={x.casaId} className="cartao-da-casa"
                       style={{ ['--cor-casa' as string]: corDaUnidade(x.casa!.codigo).hex }}>
                <header><EtiquetaDaCasa codigo={x.casa!.codigo} nome={x.casa!.nome} /></header>
                <dl>
                  <dt>Visitas</dt><dd>{x.visitas}</dd>
                  <dt>Tempo médio</dt><dd>{x.visitas ? duracao(x.minutosMedio) : 'sem visita'}</dd>
                  <dt>A mais longa</dt><dd>{x.visitas ? duracao(x.minutosMaisLonga) : 'sem visita'}</dd>
                  <dt>Hora de mais movimento</dt>
                  <dd>{x.horaDePico === null ? 'sem visita' : `das ${x.horaDePico}h às ${x.horaDePico + 1}h (${visitasPor(x.visitasNoPico)})`}</dd>
                  <dt>Com observação</dt><dd>{x.comObservacao}</dd>
                  <dt>Com exceção</dt><dd>{x.excecoes}</dd>
                  <dt>Esperas</dt>
                  <dd>{x.esperas === 0 ? 'nenhuma'
                    : `${x.esperas}: ${fraseDasEsperas(x.esperas, x.liberadas, x.naoLiberadas, x.foramEmbora)}`}</dd>
                  <dt>Limite por hora</dt>
                  <dd>{x.casa!.limitePorHora === null ? 'sem limite' : visitasPor(x.casa!.limitePorHora)}</dd>
                </dl>
              </article>
            ))}
          </div>

          <h3 className="ff">Quando as visitas chegam</h3>
          {casas.length > 1 && (
            <div className="filtros" role="group" aria-label="De qual casa">
              <button type="button" aria-pressed={foco === 'todas'} className={foco === 'todas' ? 'on' : ''}
                      onClick={() => setFoco('todas')}>Todas</button>
              {casas.map((c) => (
                <button key={c.id} type="button" aria-pressed={foco === c.id} className={foco === c.id ? 'on' : ''}
                        onClick={() => setFoco(c.id)}>{c.codigo}</button>
              ))}
            </div>
          )}
          {horas.length === 0
            ? <p className="mutetxt">Nenhuma visita no período.</p>
            : (
              <div className="grafico-colunas" role="img"
                   aria-label={`Entradas por hora: ${horas.map((h) => `${h}h ${porHora[h]}`).join(', ')}`}
                   style={corFoco ? { ['--cor-casa' as string]: corFoco } : undefined}>
                {horas.map((h) => (
                  <div key={h} className="gc-coluna">
                    <span className="gc-n">{porHora[h] || ''}</span>
                    <span className="gc-barra" style={{ height: `${(porHora[h] / maxHora) * 100}%` }} />
                    <span className="gc-rotulo">{h}h</span>
                  </div>
                ))}
              </div>
            )}
          <div className="grafico-colunas dias" role="img"
               aria-label={`Visitas por dia da semana: ${DIAS.map((d, i) => `${d} ${porDia[i]}`).join(', ')}`}
               style={corFoco ? { ['--cor-casa' as string]: corFoco } : undefined}>
            {DIAS.map((d, i) => (
              <div key={d} className="gc-coluna">
                <span className="gc-n">{porDia[i] || ''}</span>
                <span className="gc-barra" style={{ height: `${(porDia[i] / maxDia) * 100}%` }} />
                <span className="gc-rotulo">{d}</span>
              </div>
            ))}
          </div>

          {horas.length > 0 && (
            <button type="button" className="btn sm ghost" aria-pressed={tabela} onClick={() => setTabela(!tabela)}>
              {tabela ? 'Esconder a tabela' : 'Ver em tabela'}
            </button>
          )}
          {tabela && horas.length > 0 && (
            <div className="row" style={{ gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <table className="quadro-tabela tabela-do-portao">
                <thead><tr><th scope="col">Hora</th><th scope="col">Entradas</th></tr></thead>
                <tbody>{horas.map((h) => <tr key={h}><th scope="row">{h}h às {h + 1}h</th><td>{porHora[h]}</td></tr>)}</tbody>
              </table>
              <table className="quadro-tabela tabela-do-portao">
                <thead><tr><th scope="col">Dia</th><th scope="col">Visitas</th></tr></thead>
                <tbody>{DIAS.map((d, i) => <tr key={d}><th scope="row">{d}</th><td>{porDia[i]}</td></tr>)}</tbody>
              </table>
            </div>
          )}

          {portao.podeDefinirLimite && (
            <LimitePorHora casas={casas.filter((c) => c.podeDefinirLimite !== false)} onFeito={onLimite} />
          )}
        </>
      )}
    </section>
  );
}

/** O limite de visitas por hora, casa por casa: da gestão, da Subgerência, da coordenação da casa e do líder da portaria. */
function LimitePorHora({ casas, onFeito }: { casas: CasaDoPortao[]; onFeito: () => void }) {
  const [casaId, setCasaId] = useState(casas[0]?.id ?? '');
  const atual = casas.find((c) => c.id === casaId);
  const [valor, setValor] = useState('');
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  useEffect(() => { setValor(atual?.limitePorHora ? String(atual.limitePorHora) : ''); }, [casaId, atual?.limitePorHora]);
  const n = valor.trim() === '' ? null : Number(valor);
  const valido = n === null || (Number.isInteger(n) && n >= 1 && n <= 60);

  async function salvar() {
    setErro(''); setAviso('');
    try {
      const r = await api<{ aviso: string }>('/people/portaria/limite', {
        method: 'POST', body: JSON.stringify({ houseId: casaId, porHora: n, motivo: motivo.trim() || undefined }) });
      setAviso(r.aviso); setMotivo(''); onFeito();
    } catch (e) { setErro(erroDe(e, 'Não foi possível salvar o limite.')); }
  }

  return (
    <section className="limite-por-hora" aria-label="Limite de visitas por hora">
      <h3 className="ff">Limite de visitas por hora</h3>
      <p className="mutetxt">Quantas visitas cada casa recebe na mesma hora do relógio (das 14h às 15h, por
        exemplo). Com a hora cheia, a portaria registra que a pessoa aguarda e a casa decide. Vazio é sem limite.</p>
      <div className="limite-campos">
        <label className="f" htmlFor="lim-casa">Casa</label>
        <select id="lim-casa" value={casaId} onChange={(e) => setCasaId(e.target.value)}>
          {casas.map((c) => (
            <option key={c.id} value={c.id}>{c.codigo} · {c.nome} ({c.limitePorHora === null ? 'sem limite' : `${c.limitePorHora} por hora`})</option>
          ))}
        </select>
        <label className="f" htmlFor="lim-n">Visitas por hora <small>de 1 a 60, vazio é sem limite</small></label>
        <input id="lim-n" inputMode="numeric" value={valor} onChange={(e) => setValor(e.target.value.replace(/\D/g, ''))}
               placeholder="Sem limite" />
        <label className="f" htmlFor="lim-motivo">Por quê <small>opcional</small></label>
        <input id="lim-motivo" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)}
               placeholder="Ex.: a sala de visitas tem lugar para três famílias." />
      </div>
      {!valido && <p className="mutetxt">O limite vai de 1 a 60.</p>}
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {aviso && <div className="notice c-ok" role="status">{aviso}</div>}
      <button type="button" className="btn" disabled={!valido || !casaId} onClick={salvar}>Salvar o limite</button>
    </section>
  );
}
