/**
 * O FINANCEIRO DA CASA (fase 343; decidido pelo dono em 02/12).
 *
 * *O gasto não é por criança: é a soma de todo o coletivo da casa, remédios, compras, reparos,
 * despensa e tudo mais; queremos é saber o valor de cada casa.* A tela mostra o período de
 * prestação da casa (o mês, fechado no dia que a casa escolhe), o gasto por tipo, o que está a
 * conferir e as notas, em ordem; lança, completa, corrige e retira a nota pelo mesmo cartão da
 * Saúde (`notas-da-casa.tsx`); e a coordenação fecha e reabre o período, com o motivo.
 *
 * Lançam a técnica, o Líder Diurno e a coordenação (a nota de remédio, também a Enfermagem, pela
 * Saúde). Nenhuma criança aparece aqui, e nada se divide por criança.
 */
import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { dia } from '../rotulos';
import { Icone } from '../icones';
import { OQueFalta } from '../o-que-falta';
import { quantos } from '../../../backend/src/kernel/common/quantos';
import { hojeNaInstituicao } from '../../../backend/src/kernel/common/tempo';
import {
  CartaoDaNota, FolhaCompra, reaisDe, type Compras, type TipoDeGasto,
} from '../notas-da-casa';
import { FolhaDocumentoGuardado } from './Saude';
import { baixarArquivo } from '../documentos';
import { Colunas, Ficha, type PontoDaSerie } from '../quadro';

interface Fechamento {
  id: string; de: string; ate: string; em: string; por: string | null;
  resumo: { gastoCentavos?: number; notas?: number } | null;
  reaberto: { em: string; por: string | null; motivo: string } | null;
}
interface Periodo { de: string; ate: string; diaDoFechamento: number; fechamento: Fechamento | null; fechamentos: Fechamento[] }
interface Resumo {
  de: string; ate: string; gastoCentavos: number; notas: number;
  porTipo: { tipoId: string; tipo: string; daFundacao: boolean; notas: number; totalCentavos: number; semValor: number }[];
  aConferir: { semValor: number; semNota: number; semComprovante: number; somaDiferente: number; retiradas: number };
}
type Conferir = 'semValor' | 'semNota' | 'semComprovante' | 'somaDiferente' | 'retiradas';
interface PeriodoComResumo { de: string; ate: string; resumo: Resumo | null }

/** Quem lança nota de todo tipo; a Enfermagem e o Gestor Geral lançam a de remédio, pela Saúde. */
const LANCA_TODAS = ['equipe_tecnica', 'lider_diurno', 'coordenador'];
const CRIA_TIPO = ['equipe_tecnica', 'coordenador'];

/** Um dia antes e um depois, pela data escrita (meio-dia de Greenwich não muda o dia). */
const somaDias = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaDoInstante = (i: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(i));
const nomeDoDia = (n: number) => (n === 0 ? 'no último dia do mês' : `no dia ${n}`);

const FRASE_DO_CONFERIR: Record<Conferir, (n: number) => string> = {
  semValor: (n) => `${quantos(n, 'nota', 'notas')} sem valor lançado: o gasto acima fica menor do que o de verdade`,
  semNota: (n) => `${quantos(n, 'nota', 'notas')} sem a nota ou o DANFE`,
  semComprovante: (n) => `${quantos(n, 'nota', 'notas')} sem o comprovante de pagamento`,
  somaDiferente: (n) => `${quantos(n, 'nota', 'notas')} com a soma dos itens diferente do total`,
  retiradas: (n) => `${quantos(n, 'nota retirada', 'notas retiradas')}, fora do gasto`,
};

export function Financeiro({ houseId, casaLabel, papel }: { houseId: string; casaLabel: string; papel: string }) {
  const [dia_, setDia] = useState(hojeNaInstituicao());
  const [periodo, setPeriodo] = useState<Periodo | null>(null);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [notas, setNotas] = useState<Compras | null>(null);
  const [tipos, setTipos] = useState<TipoDeGasto[]>([]);
  const [filtroTipo, setFiltroTipo] = useState<string | null>(null);
  const [filtroConferir, setFiltroConferir] = useState<Conferir | null>(null);
  const [folha, setFolha] = useState<null | 'nota' | 'tipos' | 'dia' | 'fechar' | 'reabrir' | 'prestacao'>(null);
  const [vendo, setVendo] = useState<{ rota: string; nome: string } | null>(null);
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');

  /* Cada leitura tem o seu número (fase 363): trocar de período depressa, ou registrar uma nota
     enquanto a leitura de antes ainda vinha, deixava a resposta mais VELHA chegar por último e
     pôr na tela o período de antes com as notas de outro. Só a leitura mais nova escreve. */
  const leitura = useRef(0);
  async function carregar() {
    const esta = ++leitura.current;
    const ainda = () => esta === leitura.current;
    setErro('');
    try {
      const p = await api<Periodo>(`/medications/financeiro/periodo?houseId=${houseId}&dia=${dia_}`);
      if (!ainda()) return;
      const [r, l, t] = await Promise.all([
        api<Resumo>(`/medications/financeiro/resumo?houseId=${houseId}&de=${p.de}&ate=${p.ate}`),
        api<Compras>(`/medications/purchases?houseId=${houseId}&de=${p.de}&ate=${p.ate}`),
        api<TipoDeGasto[]>(`/medications/financeiro/tipos?houseId=${houseId}`),
      ]);
      if (!ainda()) return;
      setPeriodo(p); setResumo(r); setNotas(l); setTipos(t);
    } catch (e) {
      if (ainda()) setErro(e instanceof Error ? e.message : 'Não foi possível ler o financeiro da casa.');
    }
  }
  useEffect(() => { void carregar(); }, [houseId, dia_]);

  /* Os cinco períodos antes deste (fase 361), um por um pela mesma rota: o dia do fechamento pode
     ter mudado no caminho. O período aberto na tela vem do resumo de cima, que se relê a cada nota. */
  const [anteriores, setAnteriores] = useState<PeriodoComResumo[] | null>(null);
  useEffect(() => {
    if (!periodo) return;
    let vivo = true;
    setAnteriores(null);
    (async () => {
      const lista: { de: string; ate: string }[] = [];
      let antesDe = periodo.de;
      for (let i = 0; i < 5; i++) {
        try {
          const p = await api<Periodo>(`/medications/financeiro/periodo?houseId=${houseId}&dia=${somaDias(antesDe, -1)}`);
          lista.unshift({ de: p.de, ate: p.ate }); antesDe = p.de;
        } catch { break; }
      }
      const resumos = await Promise.all(lista.map((p) =>
        api<Resumo>(`/medications/financeiro/resumo?houseId=${houseId}&de=${p.de}&ate=${p.ate}`).catch(() => null)));
      if (vivo) setAnteriores(lista.map((p, i) => ({ ...p, resumo: resumos[i] })));
    })();
    return () => { vivo = false; };
  }, [houseId, periodo?.de, periodo?.ate]);

  const hoje = hojeNaInstituicao();
  const fechado = !!periodo?.fechamento;
  const podeLancar = LANCA_TODAS.includes(papel) && !fechado;
  const coordena = papel === 'coordenador';
  const maior = Math.max(1, ...(resumo?.porTipo ?? []).map((x) => x.totalCentavos));
  const conferir = resumo?.aConferir;
  const passa = (c: Compras['linhas'][number]) => {
    if (filtroTipo && c.tipoId !== filtroTipo) return false;
    if (!filtroConferir) return true;
    if (filtroConferir === 'retiradas') return !!c.retirada;
    if (c.retirada) return false;
    if (filtroConferir === 'semValor') return c.totalCentavos == null;
    if (filtroConferir === 'semNota') return !c.temAnexo;
    if (filtroConferir === 'semComprovante') return !c.temComprovante;
    return !!c.somaDiferenteDoTotal;
  };
  const linhas = (notas?.linhas ?? []).filter(passa);
  /* Cada nota conta uma vez, mesmo sem o papel e sem o comprovante (a soma das linhas do Para
     conferir contaria a mesma nota duas vezes). */
  const notasAConferir = notas ? notas.linhas.filter((c) => !c.retirada && (c.totalCentavos == null
    || !c.temAnexo || !c.temComprovante || !!c.somaDiferenteDoTotal)).length : null;
  const pronto = (msg?: string | null) => { setFolha(null); setAviso(msg ?? ''); void carregar(); };

  return (
    <div className="stack financeiro">
      <div className="capa em-coluna">
        <h2 style={{ margin: 0 }}>Financeiro</h2>
        <div className="mutetxt">{casaLabel}. O que a casa gastou no período, por tipo, com as notas e os comprovantes.</div>
      </div>
      {/* O período sem a moldura do título (fase 393): o título fica no alto, como nas outras telas. */}
      <div className="card stack">
        {periodo && (
          <div className="row periodo-do-financeiro" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn sm ghost" aria-label="Período anterior"
                    onClick={() => setDia(somaDias(periodo.de, -1))}>‹</button>
            <b className="grow" style={{ textAlign: 'center' }}>{dia(periodo.de)} a {dia(periodo.ate)}</b>
            <button type="button" className="btn sm ghost" aria-label="Período seguinte" disabled={periodo.ate >= hoje}
                    onClick={() => setDia(somaDias(periodo.ate, 1))}>›</button>
          </div>
        )}
        {periodo && (
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className={`pill ${fechado ? 'c-ok' : periodo.ate < hoje ? 'c-warn' : 'c-mute'}`}>
              {fechado ? 'período fechado' : periodo.ate < hoje ? 'período terminado, a fechar' : 'período aberto'}
            </span>
            <span className="mutetxt grow">
              {fechado
                ? `Fechado por ${periodo.fechamento!.por ?? 'alguém da coordenação'} em ${dia(diaDoInstante(periodo.fechamento!.em))}.`
                : `A casa fecha o mês ${nomeDoDia(periodo.diaDoFechamento)}.`}
            </span>
            {coordena && !fechado && periodo.ate <= hoje && (
              <button type="button" className="btn sm" onClick={() => setFolha('fechar')}>Fechar o período</button>
            )}
            {coordena && fechado && (
              <button type="button" className="btn sm ghost" onClick={() => setFolha('reabrir')}>Reabrir o período</button>
            )}
            {coordena && (
              <button type="button" className="btn sm ghost" onClick={() => setFolha('dia')}>Dia do fechamento</button>
            )}
          </div>
        )}
      </div>

      {aviso && <div className="notice c-ok recado-da-vez" role="status">{aviso}</div>}
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}

      {resumo && periodo && (
        <QuadroDoPeriodo periodo={periodo} resumo={resumo} aConferir={notasAConferir}
                         anterior={anteriores ? anteriores[anteriores.length - 1] ?? null : undefined}
                         aoConferir={() => document.querySelector('.a-conferir')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
      )}

      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {podeLancar && (
          <button data-acolhe-abre="" type="button" className="btn grow" onClick={() => setFolha('nota')}>
            <Icone nome="nota" /> Registrar nota
          </button>
        )}
        {CRIA_TIPO.includes(papel) && (
          <button data-acolhe-abre="" type="button" className="btn sec" onClick={() => setFolha('tipos')}>Tipos de gasto</button>
        )}
        {periodo && (
          <button data-acolhe-abre="" type="button" className="btn sec" onClick={() => setFolha('prestacao')}>
            <Icone nome="baixar" /> Baixar a prestação
          </button>
        )}
      </div>
      {fechado && LANCA_TODAS.includes(papel) && (
        <div className="mutetxt">Com o período fechado, as notas dele não mudam. Para mudar, a coordenação reabre, com o motivo.</div>
      )}

      {resumo && (
        <div className="card stack">
          <h3 style={{ fontSize: 16, margin: 0 }}>O gasto por tipo</h3>
          <ul className="lista gasto-por-tipo" aria-label="O gasto por tipo">
            {[...resumo.porTipo].filter((x) => x.notas > 0)
              /* O maior gasto em cima (fase 400), como a ficha do maior gasto já diz. */
              .sort((a, b) => b.totalCentavos - a.totalCentavos).map((x) => (
              <li key={x.tipoId}>
                <button type="button" className={`linha-do-tipo${filtroTipo === x.tipoId ? ' escolhida' : ''}`}
                        aria-pressed={filtroTipo === x.tipoId}
                        onClick={() => setFiltroTipo(filtroTipo === x.tipoId ? null : x.tipoId)}>
                  <span className="row" style={{ gap: 8 }}>
                    <span className="grow">{x.tipo}</span>
                    <b>{x.totalCentavos === 0 && x.semValor > 0 ? 'sem valor lançado' : reaisDe(x.totalCentavos)}</b>
                  </span>
                  <span className="ranking-barra" aria-hidden="true">
                    <span style={{ width: `${Math.round((x.totalCentavos / maior) * 100)}%` }} />
                  </span>
                  <small className="mutetxt">
                    {quantos(x.notas, 'nota', 'notas')}{x.semValor ? `, ${quantos(x.semValor, 'sem valor', 'sem valor')}` : ''}
                  </small>
                </button>
              </li>
            ))}
            {resumo.porTipo.every((x) => x.notas === 0) && (
              <li className="mutetxt">Nenhuma nota lançada no período.</li>
            )}
          </ul>
        </div>
      )}

      {conferir && Object.values(conferir).some((n) => n > 0) && (
        <div className="card stack a-conferir">
          <h3 style={{ fontSize: 16, margin: 0 }}>Para conferir</h3>
          {(Object.keys(FRASE_DO_CONFERIR) as Conferir[]).filter((k) => conferir[k] > 0).map((k) => (
            <button key={k} type="button" aria-pressed={filtroConferir === k}
                    className={`btn sm ${filtroConferir === k ? '' : 'ghost'} linha-a-conferir`}
                    onClick={() => setFiltroConferir(filtroConferir === k ? null : k)}>
              {FRASE_DO_CONFERIR[k](conferir[k])}
            </button>
          ))}
        </div>
      )}

      {periodo && resumo && (
        <OsSeisPeriodos lista={anteriores && [...anteriores, { de: periodo.de, ate: periodo.ate, resumo }]} />
      )}

      <div className="eyebrow">
        As notas do período{notas ? ` · ${linhas.length}` : ''}
        {(filtroTipo || filtroConferir) && (
          <button type="button" className="btn sm ghost" style={{ marginLeft: 8 }}
                  onClick={() => { setFiltroTipo(null); setFiltroConferir(null); }}>Ver todas</button>
        )}
      </div>
      <div className="stack">
        {notas && linhas.length === 0 && (
          <p className="mutetxt">{filtroTipo || filtroConferir ? 'Nenhuma nota com este filtro.' : 'Nenhuma nota lançada no período.'}</p>
        )}
        {linhas.map((c) => (
          <CartaoDaNota key={c.id} c={c} tipos={tipos} podeMexer={podeLancar}
                        onVer={(rota, nome) => setVendo({ rota, nome })}
                        onMudou={(msg) => { setAviso(msg); void carregar(); }} />
        ))}
      </div>

      {vendo && (
        <FolhaDocumentoGuardado titulo={vendo.nome}
          legenda="Documento financeiro. A abertura fica registrada com o seu nome."
          carregar={() => api(vendo.rota)} onFechar={() => setVendo(null)} />
      )}
      {folha === 'nota' && (
        <FolhaCompra houseId={houseId} tipos={tipos} tipoInicial={filtroTipo}
                     onFechar={() => setFolha(null)} onPronto={pronto} />
      )}
      {folha === 'tipos' && <FolhaDosTipos houseId={houseId} tipos={tipos} onFechar={() => setFolha(null)} onMudou={pronto} />}
      {folha === 'dia' && periodo && (
        <FolhaDoDia houseId={houseId} atual={periodo.diaDoFechamento} onFechar={() => setFolha(null)} onPronto={pronto} />
      )}
      {folha === 'fechar' && periodo && resumo && (
        <FolhaFechar houseId={houseId} periodo={periodo} resumo={resumo} onFechar={() => setFolha(null)} onPronto={pronto} />
      )}
      {folha === 'prestacao' && periodo && (
        <FolhaPrestacao houseId={houseId} periodo={periodo} conferir={conferir ?? null}
                        onFechar={() => setFolha(null)} onPronto={(msg) => { setFolha(null); setAviso(msg); }} />
      )}
      {folha === 'reabrir' && periodo?.fechamento && (
        <FolhaReabrir fechamento={periodo.fechamento} onFechar={() => setFolha(null)} onPronto={pronto} />
      )}
    </div>
  );
}

/**
 * O QUADRO DO PERÍODO (fase 361, o desenho do Painel e do Ranking): o gasto da casa em número
 * grande e as fichas do que importa no mês. Lê o período e o resumo que a tela já leu; nada aqui
 * se divide por criança, e o período anterior aparece só como número, sem juízo de mais ou menos.
 */
function QuadroDoPeriodo({ periodo, resumo, aConferir: contadas, anterior, aoConferir }: {
  periodo: Periodo; resumo: Resumo; aConferir: number | null;
  /** `undefined` enquanto chega; `null` quando não há período antes. */
  anterior: PeriodoComResumo | null | undefined; aoConferir: () => void;
}) {
  const c = resumo.aConferir;
  /* Sem a lista das notas, o maior número de uma linha só: nunca mais do que as notas que há. */
  const aConferir = contadas ?? Math.max(c.semValor, c.semNota, c.semComprovante, c.somaDiferente);
  const maior = [...resumo.porTipo].filter((x) => x.totalCentavos > 0)
    .sort((a, b) => b.totalCentavos - a.totalCentavos)[0];
  return (
    <section className="quadro quadro-do-financeiro" aria-label="O gasto da casa no período">
      <div className="quadro-heroi">
        <span className="quadro-rotulo">Gasto da casa no período</span>
        <span className="quadro-numero dinheiro">{reaisDe(resumo.gastoCentavos)}</span>
        <span className="quadro-detalhe">
          {quantos(resumo.notas, 'nota', 'notas')} · {dia(periodo.de)} a {dia(periodo.ate)}
        </span>
        {c.semValor > 0 && (
          <span className="quadro-detalhe">{quantos(c.semValor, 'nota', 'notas')} sem valor lançado, fora da soma</span>
        )}
      </div>
      <div className="quadro-fichas">
        <Ficha icone="periodo" rotulo="O período anterior"
               valor={anterior === undefined ? '…' : anterior?.resumo ? reaisDe(anterior.resumo.gastoCentavos) : '—'}
               detalhe={anterior === undefined ? 'abrindo' : anterior
                 ? `${dia(anterior.de)} a ${dia(anterior.ate)}` : 'nenhum período antes deste'} />
        <Ficha icone="olho" rotulo="A conferir" valor={aConferir === 0 ? 'Nada' : quantos(aConferir, 'nota', 'notas')}
               estado={aConferir > 0 ? 'atencao' : undefined}
               detalhe={aConferir > 0 ? 'sem valor, sem papel ou com a soma diferente' : 'todas com valor e papéis'}
               aoTocar={aConferir > 0 ? aoConferir : undefined} />
        <Ficha icone="nota" rotulo="O maior gasto" valor={maior ? maior.tipo : '—'}
               detalhe={maior ? reaisDe(maior.totalCentavos) : 'nenhuma nota com valor'} />
        <Ficha icone="arquivo" rotulo="Notas retiradas" valor={c.retiradas === 0 ? 'Nenhuma' : quantos(c.retiradas, 'nota', 'notas')}
               detalhe="ficam na lista, fora do gasto" />
      </div>
    </section>
  );
}

/**
 * OS ÚLTIMOS PERÍODOS DA CASA (fase 361): o gasto e as notas de até seis períodos de prestação, do
 * mais antigo ao de agora, em colunas pequenas, com a tabela.
 */
function OsSeisPeriodos({ lista }: { lista: PeriodoComResumo[] | null }) {
  const [tabela, setTabela] = useState(false);
  if (!lista) return <p className="mutetxt">Abrindo os períodos anteriores da casa…</p>;
  if (lista.every((p) => p.resumo === null)) return null;
  const ponto = (p: { de: string; ate: string }, valor: number | null): PontoDaSerie => ({
    chave: p.de, curto: MES_CURTO[Number(p.ate.slice(5, 7)) - 1], longo: `${dia(p.de)} a ${dia(p.ate)}`, valor,
  });
  const gasto = lista.map((p) => ponto(p, p.resumo ? p.resumo.gastoCentavos : null));
  const notas = lista.map((p) => ponto(p, p.resumo ? p.resumo.notas : null));
  return (
    <section className="card stack quadro-grafico" aria-labelledby="t-seis-periodos">
      <div className="row" style={{ alignItems: 'center' }}>
        <h3 id="t-seis-periodos" className="grow" style={{ margin: 0 }}>Os últimos períodos da casa</h3>
        <button type="button" className="btn sm ghost" aria-pressed={tabela} onClick={() => setTabela(!tabela)}>
          {tabela ? 'Ver as colunas' : 'Ver em tabela'}
        </button>
      </div>
      {tabela ? (
        <div className="tabela-que-rola" tabIndex={0} role="region" aria-labelledby="t-seis-periodos">
          <table className="quadro-tabela">
          <thead><tr><th scope="col">Período</th><th scope="col">Gasto</th><th scope="col">Notas</th></tr></thead>
          <tbody>
            {lista.map((p) => (
              <tr key={p.de}><th scope="row">{dia(p.de)} a {dia(p.ate)}</th>
                <td>{p.resumo ? reaisDe(p.resumo.gastoCentavos) : '—'}</td>
                <td>{p.resumo ? p.resumo.notas : '—'}</td></tr>
            ))}
          </tbody>
        </table>
        </div>
      ) : (
        <div className="quadro-multiplos">
          <Colunas titulo="Gasto" serie={gasto} formatar={reaisDe} />
          <Colunas titulo="Notas" serie={notas} />
        </div>
      )}
      <div className="mutetxt">O gasto de cada período, pelas notas que valem. A coluna leva o mês em que o período termina.</div>
    </section>
  );
}

const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Os tipos de gasto: os oito da Fundação e os da casa, criados pela técnica e pela coordenação. */
function FolhaDosTipos({ houseId, tipos, onFechar, onMudou }: {
  houseId: string; tipos: TipoDeGasto[]; onFechar: () => void; onMudou: (msg: string) => void;
}) {
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');
  const curto = nome.trim().length < 3;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-tipos"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-tipos">Tipos de gasto</h3>
        <p className="mutetxt">Os oito da Fundação valem para todas as casas. Os desta casa, quem cria é a técnica e a coordenação.</p>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <ul className="lista">
          {tipos.map((t) => (
            <li key={t.id} className="row" style={{ gap: 8, alignItems: 'center' }}>
              <span className="grow">{t.nome}</span>
              {t.daFundacao
                ? <small className="mutetxt">da Fundação</small>
                : <button type="button" className="btn sm ghost" onClick={async () => {
                    setErro('');
                    try { await api(`/medications/financeiro/tipos/${t.id}/arquivar`, { method: 'POST' }); onMudou(`O tipo ${t.nome} saiu da lista. As notas dele continuam nele.`); }
                    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível arquivar.'); }
                  }}>Arquivar</button>}
            </li>
          ))}
        </ul>
        <label className="f" htmlFor="tg-nome">Tipo novo desta casa</label>
        <input id="tg-nome" value={nome} maxLength={60} placeholder="Ex.: Gás de cozinha" onChange={(e) => setNome(e.target.value)} />
        <OQueFalta itens={[curto && 'escrever o nome do tipo, com pelo menos 3 letras']} />
        <div className="row rodape" style={{ gap: 8, marginTop: 16 }}>
          <button type="button" className="btn sec grow" onClick={onFechar}>Fechar</button>
          <button type="button" className="btn grow" disabled={curto} onClick={async () => {
            setErro('');
            try { await api('/medications/financeiro/tipos', { method: 'POST', body: JSON.stringify({ houseId, nome: nome.trim() }) }); onMudou(`Tipo ${nome.trim()} criado.`); }
            catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível criar o tipo.'); }
          }}>Criar o tipo</button>
        </div>
      </div>
    </div>
  );
}

/** O dia em que a casa fecha o mês: de 1 a 28, ou o último dia do mês. */
function FolhaDoDia({ houseId, atual, onFechar, onPronto }: {
  houseId: string; atual: number; onFechar: () => void; onPronto: (msg: string) => void;
}) {
  const [escolha, setEscolha] = useState(atual);
  const [erro, setErro] = useState('');
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-dia-fech"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-dia-fech">Dia do fechamento</h3>
        <p className="mutetxt">O dia em que a casa fecha o mês. Com o dia 25, por exemplo, o período vai do dia 26 de um mês ao dia 25 do seguinte. Os períodos já fechados ficam como estão.</p>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <label className="f" htmlFor="df-dia">A casa fecha o mês</label>
        <select id="df-dia" value={escolha} onChange={(e) => setEscolha(Number(e.target.value))}>
          <option value={0}>no último dia do mês</option>
          {Array.from({ length: 28 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>no dia {n}</option>)}
        </select>
        <div className="row rodape" style={{ gap: 8, marginTop: 16 }}>
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={escolha === atual} onClick={async () => {
            setErro('');
            try { await api('/medications/financeiro/dia-do-fechamento', { method: 'POST', body: JSON.stringify({ houseId, diaDoMes: escolha }) }); onPronto(`A casa passa a fechar o mês ${nomeDoDia(escolha)}.`); }
            catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível gravar o dia.'); }
          }}>Gravar o dia</button>
        </div>
        <OQueFalta itens={[escolha === atual && 'escolher um dia diferente do de agora']} />
      </div>
    </div>
  );
}

/** FECHAR o período: a coordenação vê o que está a conferir antes, e o resumo fica guardado. */
function FolhaFechar({ houseId, periodo, resumo, onFechar, onPronto }: {
  houseId: string; periodo: Periodo; resumo: Resumo; onFechar: () => void; onPronto: (msg: string) => void;
}) {
  const [erro, setErro] = useState('');
  const pendente = (Object.keys(FRASE_DO_CONFERIR) as Conferir[])
    .filter((k) => k !== 'retiradas' && resumo.aConferir[k] > 0);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-fechar"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-fechar">Fechar o período</h3>
        <p className="mutetxt">De {dia(periodo.de)} a {dia(periodo.ate)}: {reaisDe(resumo.gastoCentavos)} em {quantos(resumo.notas, 'nota', 'notas')}. Fechado, o período não recebe nota nova, correção, retirada nem papel; para mudar, a coordenação reabre com o motivo.</p>
        {pendente.length > 0 && (
          <div className="notice c-warn stack" role="status">
            <b>Ainda está a conferir:</b>
            {pendente.map((k) => <span key={k}>{FRASE_DO_CONFERIR[k](resumo.aConferir[k])}.</span>)}
            <span>Pode fechar assim mesmo: isto vai junto no resumo do fechamento.</span>
          </div>
        )}
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <div className="row rodape" style={{ gap: 8, marginTop: 16 }}>
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" onClick={async () => {
            setErro('');
            try { await api('/medications/financeiro/fechar', { method: 'POST', body: JSON.stringify({ houseId, dia: periodo.ate }) }); onPronto(`Período de ${dia(periodo.de)} a ${dia(periodo.ate)} fechado.`); }
            catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível fechar.'); }
          }}>Fechar o período</button>
        </div>
      </div>
    </div>
  );
}

function FolhaReabrir({ fechamento, onFechar, onPronto }: { fechamento: Fechamento; onFechar: () => void; onPronto: (msg: string) => void }) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const curto = motivo.trim().length < 5;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-reabrir"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-reabrir">Reabrir o período</h3>
        <p className="mutetxt">De {dia(fechamento.de)} a {dia(fechamento.ate)}. O fechamento de antes fica guardado, com o seu nome e o motivo de reabrir.</p>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <label className="f" htmlFor="rp-motivo">Motivo</label>
        <textarea id="rp-motivo" rows={2} value={motivo} placeholder="Ex.: chegou o comprovante que faltava." onChange={(e) => setMotivo(e.target.value)} />
        <OQueFalta itens={[curto && 'escrever o motivo, com pelo menos 5 letras']} />
        <div className="row rodape" style={{ gap: 8, marginTop: 16 }}>
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={curto} onClick={async () => {
            setErro('');
            try { await api(`/medications/financeiro/fechamentos/${fechamento.id}/reabrir`, { method: 'POST', body: JSON.stringify({ motivo: motivo.trim() }) }); onPronto('Período reaberto.'); }
            catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível reabrir.'); }
          }}>Reabrir</button>
        </div>
      </div>
    </div>
  );
}

const FORMATOS: { cod: 'pdf' | 'docx' | 'xlsx'; nome: string; diz: string }[] = [
  { cod: 'pdf', nome: 'PDF', diz: 'para enviar e imprimir, com as fotos dos papéis' },
  { cod: 'docx', nome: 'Word', diz: 'para completar antes de enviar, com as fotos dos papéis' },
  { cod: 'xlsx', nome: 'Excel', diz: 'para conferir as contas, com a lista dos papéis sem as fotos' },
];

/**
 * A PRESTAÇÃO DO MÊS (fase 344; pedido do dono em 02/12: *baixar em Excel, em PDF ou Word, tudo
 * timbrado como Pão, em ordem linear e com os números corretos, confira e sinalize se algo estiver
 * irregular*). O período é o da tela; o arquivo sai do servidor com a finalidade registrada.
 */
function FolhaPrestacao({ houseId, periodo, conferir, onFechar, onPronto }: {
  houseId: string; periodo: Periodo; conferir: Resumo['aConferir'] | null;
  onFechar: () => void; onPronto: (msg: string) => void;
}) {
  const [formato, setFormato] = useState<'pdf' | 'docx' | 'xlsx'>('pdf');
  const [finalidade, setFinalidade] = useState('Prestação de contas do mês à Fundação.');
  const [erro, setErro] = useState('');
  const [gerando, setGerando] = useState(false);
  const curta = finalidade.trim().length < 10;
  const aConferir = conferir ? conferir.semValor + conferir.semNota + conferir.semComprovante + conferir.somaDiferente : 0;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-prestacao"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-prestacao">Baixar a prestação</h3>
        <p className="mutetxt">
          De {dia(periodo.de)} a {dia(periodo.ate)}: o gasto por tipo, o que está a conferir, as notas numeradas em
          ordem de data, os itens, as correções e as retiradas, e os papéis de cada nota na mesma ordem.
        </p>
        {!periodo.fechamento && (
          <div className="notice c-info" role="status">O período ainda não está fechado: o papel sai dizendo que os valores podem mudar até o fechamento.</div>
        )}
        {aConferir > 0 && (
          <div className="notice c-warn" role="status">Há notas a conferir neste período. Elas saem no papel, nota por nota, com o que falta.</div>
        )}
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <label className="f">Formato</label>
        <div className="opts">
          {FORMATOS.map((f) => (
            <button key={f.cod} type="button" className="opt c-info" aria-pressed={formato === f.cod}
                    onClick={() => setFormato(f.cod)}>{f.nome}</button>
          ))}
        </div>
        <p className="mutetxt" style={{ marginTop: 4 }}>{FORMATOS.find((f) => f.cod === formato)!.nome}: {FORMATOS.find((f) => f.cod === formato)!.diz}.</p>
        <label className="f" htmlFor="pc-finalidade">Finalidade</label>
        <textarea id="pc-finalidade" rows={2} value={finalidade} onChange={(e) => setFinalidade(e.target.value)} />
        <OQueFalta itens={[curta && 'escrever a finalidade, com pelo menos 10 letras']} />
        <div className="row rodape" style={{ gap: 8, marginTop: 16 }}>
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={curta || gerando} onClick={async () => {
            setErro(''); setGerando(true);
            try {
              const r = await api<{ nomeArquivo: string; conteudoBase64: string; tipo: string; aviso: string }>(
                '/medications/financeiro/prestacao',
                { method: 'POST', body: JSON.stringify({ houseId, dia: periodo.de, formato, finalidade: finalidade.trim() }) });
              baixarArquivo(r.nomeArquivo, r.tipo, r.conteudoBase64);
              onPronto(r.aviso);
            } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível gerar a prestação.'); }
            finally { setGerando(false); }
          }}>{gerando ? 'Gerando…' : `Baixar em ${FORMATOS.find((f) => f.cod === formato)!.nome}`}</button>
        </div>
      </div>
    </div>
  );
}
