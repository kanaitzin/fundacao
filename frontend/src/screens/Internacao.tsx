import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { baixarArquivo } from '../documentos';
import { AnexosDaMensagem, BotaoOlho, Escolhido, FolhaArquivo, base64De } from '../anexos';
import { recusaDosAnexos } from '../../../backend/src/kernel/arquivos/anexos-da-mensagem.regra';
import { FolhaDocumento } from '../documentos';
import type { DocumentoWord } from '../docx';
import { dia } from '../rotulos';
import { Icone } from '../icones';
import { Explica } from '../explica';
import { quantos } from '../../../backend/src/kernel/common/quantos';
import { acompanhaCrianca } from '../../../backend/src/modules/identity/quem-acompanha.regra';
import { OQueFalta } from '../o-que-falta';
import { campoDoInstante, isoDoCampo } from '../../../backend/src/kernel/common/tempo';

/** O agora no formato do campo de dia e hora, no fuso da instituição. */
function agoraNoCampo(): string {
  return campoDoInstante();
}
/** O dia e a hora do campo como instante, no fuso da instituição. */
function instanteDoCampo(v: string): string {
  return new Date(isoDoCampo(v)).toISOString();
}

/**
 * INTERNAÇÃO HOSPITALAR.
 *
 * A criança internada continua da casa — continua na contagem e na vaga — e
 * sai da linha do dia: some da chamada e da grade de medicação, e volta
 * sozinha na alta. Aqui fica o período inteiro no hospital: o diário, a
 * medicação que o HOSPITAL administrou, e quem da equipe esteve lá em cada
 * dia.
 *
 * Três coisas que esta tela faz de propósito:
 *
 *  * **conta os dias COM relato, e nunca os que faltam.** A coordenação
 *    decidiu que o relato diário não é obrigatório. Uma tela que dissesse
 *    "3 dias sem registro" transformaria numa cobrança o que foi combinado
 *    como um lugar para escrever;
 *  * **a medicação do hospital aparece separada, com a origem escrita.** Na
 *    grade da casa ela faria a equipe parecer estar administrando o que não
 *    administrou;
 *  * **encerrar pede o desfecho**, e um dos três é óbito. Ele está na lista
 *    porque acontece, e um sistema que só tem "alta" obriga alguém a mentir no
 *    pior dia possível.
 */
interface Internacao {
  id: string; acolhidoId: string; acolhido: string;
  hospital: string; motivo: string;
  desde: string; ate: string | null;
  status: string; desfecho: string | null;
  abertaPor: string; acompanhante: string | null;
  diasComRelato: number; registros: number; diasInternada: number;
}

interface Nota {
  id: string; dia: string; tipo: string; tipoRotulo: string; texto: string;
  temAnexo: boolean; nomeDoArquivo: string | null; por: string; em: string;
  categoriaRotulo?: string | null;
  /** Os anexos do registro (fase 233): a receita, o exame e o atestado da mesma visita. */
  anexos?: { id: string; nome: string; tipo: string | null; categoriaRotulo: string | null }[];
}

interface Periodo extends Internacao {
  observacaoDoDesfecho: string | null;
  encerradaPor: string | null;
  diario: Nota[];
  /** Falso para o educador que não acompanha nem foi autorizado (fases 369 e 372). */
  leODiario?: boolean;
  /** Quem grava no diário (fase 375): o acompanhante só no período dele. */
  podeEscrever?: boolean;
  /** Os educadores autorizados a ler o diário desta internação (fase 372). */
  leitoresDoDiario?: {
    id: string; userId: string; quem: string; autorizou: string | null; em: string;
    tirouPor: string | null; tirouEm: string | null; motivo: string | null;
  }[];
  medicacaoNoHospital: {
    id: string; quando: string; medicamento: string; dose: string | null;
    via: string | null; observacao: string | null; origem: string; registradoPor: string;
  }[];
  acompanhantes: {
    id: string; quem: string; de: string; ate: string | null;
    observacao: string | null; designadoPor: string;
  }[];
}

interface Vocabulario {
  tiposDeNota: { cod: string; label: string }[];
  desfechos: { cod: string; label: string }[];
  categoriasDoAnexo?: { cod: string; label: string }[];
  nota: string;
}

/* O Gestor Geral lê a internação e baixa o relatório; não registra nela (fase 246, decisão de 25/10). */
const QUEM_ABRE = ['equipe_tecnica', 'coordenador'];
/** Quem baixa o relatório completo (fase 165): a lista do pedido de 25/09. */
/* Espelha QUEM_BAIXA do servidor e QUEM_BAIXA_INT do protótipo (Enfermagem desde 27/09). */
const QUEM_BAIXA = ['equipe_tecnica', 'coordenador', 'lider_diurno', 'lider_noturno_geral', 'gestor_geral',
                    'enfermagem'];

const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR',
    { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

export function Internacao({ houseId, casaLabel, papel }: {
  houseId: string; casaLabel: string; papel: string;
}) {
  const [lista, setLista] = useState<Internacao[] | null>(null);
  const [encerradas, setEncerradas] = useState(false);
  const [abertaId, setAbertaId] = useState<string | null>(null);
  const [abrindoNova, setAbrindoNova] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const podeAbrir = QUEM_ABRE.includes(papel);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      setLista(await api<Internacao[]>(
        `/nursing/hospitalizations?houseId=${houseId}${encerradas ? '&encerradas=1' : ''}`));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar as internações.');
    }
  }, [houseId, encerradas]);

  useEffect(() => { void carregar(); }, [carregar]);

  if (abertaId) {
    return <PeriodoNoHospital id={abertaId} papel={papel}
                              onVoltar={() => { setAbertaId(null); void carregar(); }} />;
  }

  return (
    <>
      <div className="capa em-coluna">
        <div className="eyebrow" style={{ margin: 0 }}>{casaLabel} · internação hospitalar</div>
        <h2>No hospital</h2>
      </div>
      <Explica resumo={<>A criança internada <b>continua da casa</b>: continua na contagem e na vaga.</>}>
        A criança internada <b>continua da casa</b>: continua na contagem e na vaga. Ela sai da
        chamada e da grade de medicação enquanto estiver internada, e volta sozinha na alta.
      </Explica>

      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {aviso && <div className="notice c-ok" role="status">{aviso}</div>}

      {podeAbrir && (
        <button data-acolhe-abre="" className="btn block" onClick={() => setAbrindoNova(true)}>
          <Icone nome="internacao" /> Registrar internação
        </button>
      )}

      <nav className="filtros" aria-label="O que mostrar">
        <button className={!encerradas ? 'on' : ''} aria-pressed={!encerradas} onClick={() => setEncerradas(false)}>
          Em andamento
        </button>
        <button className={encerradas ? 'on' : ''} aria-pressed={encerradas} onClick={() => setEncerradas(true)}>
          Todas
        </button>
      </nav>

      {lista && !lista.length && (
        <p className="mutetxt">
          {encerradas
            ? 'Nenhuma internação registrada nesta casa.'
            : 'Nenhuma criança desta casa está internada agora.'}
        </p>
      )}

      <div className="stack">
        {(lista ?? []).map((i) => (
          <button data-acolhe-entra="" key={i.id} className="card row" onClick={() => setAbertaId(i.id)}>
            <div className="grow" style={{ textAlign: 'left' }}>
              <div className="row">
                <b className="ff grow">{i.acolhido}</b>
                <span className={`pill ${i.status === 'em_andamento' ? 'c-warn' : 'c-info'}`}>
                  {i.status === 'em_andamento' ? 'Internada' : 'Encerrada'}
                </span>
              </div>
              <div className="mutetxt">
                {i.hospital} · desde {dia(i.desde)}
                {i.ate ? ` até ${dia(i.ate)}` : ''} · {quantos(i.diasInternada, 'dia', 'dias')}
              </div>
              {/* Dias COM relato: contagem, e não cobrança. */}
              <div className="mutetxt">
                {quantos(i.diasComRelato, 'dia', 'dias')} com relato
                {i.acompanhante ? ` · acompanha: ${i.acompanhante}` : ' · sem acompanhante designado'}
              </div>
            </div>
          </button>
        ))}
      </div>

      {abrindoNova && (
        <FolhaAbrir
          houseId={houseId}
          onFechar={() => setAbrindoNova(false)}
          onAbriu={(msg) => { setAbrindoNova(false); setAviso(msg); void carregar(); }} />
      )}
    </>
  );
}

function FolhaAbrir({ houseId, onFechar, onAbriu }: {
  houseId: string; onFechar: () => void; onAbriu: (aviso: string) => void;
}) {
  const [pessoas, setPessoas] = useState<{ id: string; nome: string }[]>([]);
  const [personId, setPersonId] = useState('');
  const [hospital, setHospital] = useState('');
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    api<{ id: string; nome: string }[]>(`/people?houseId=${houseId}`)
      /* Ninguém escolhido de partida (fase 331): a primeira criança da lista não é escolha, e
         internação registrada na criança errada tira da chamada quem está em casa. */
      .then((r) => setPessoas(r))
      .catch(() => setPessoas([]));
  }, [houseId]);
  /* Desde quando (fase 331): quem foi ao hospital às 23h e foi registrado às 9h ficava na
     chamada e na grade de remédio a noite toda. Começa com o agora. */
  const [desde, setDesde] = useState(agoraNoCampo());
  const desdeNoFuturo = !!desde && desde > agoraNoCampo();

  const pode = personId && hospital.trim().length >= 2 && motivo.trim().length >= 10 && !!desde && !desdeNoFuturo;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-int"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-int">Registrar internação</h3>
        <p className="mutetxt">
          Ela sai da chamada e da grade de medicação da casa enquanto estiver internada, e
          continua ocupando a vaga. As doses previstas não são apagadas nem marcadas como não
          administradas — o sistema não conclui o que não viu.
        </p>

        <label className="f" htmlFor="int-p">Quem</label>
        <select id="int-p" value={personId} onChange={(e) => setPersonId(e.target.value)}>
          <option value="">Escolha…</option>
          {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>

        <label className="f" htmlFor="int-desde">Desde quando está no hospital</label>
        <input id="int-desde" type="datetime-local" value={desde} max={agoraNoCampo()}
               onChange={(e) => setDesde(e.target.value)} />

        <label className="f" htmlFor="int-h">Hospital</label>
        <input id="int-h" value={hospital} onChange={(e) => setHospital(e.target.value)} />

        <label className="f" htmlFor="int-m">
          Por que foi internada <small>— pelo menos 10 caracteres</small>
        </label>
        <textarea id="int-m" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Quem ler daqui a um ano precisa saber o que aconteceu." />

        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[!personId && 'escolher a criança',
          hospital.trim().length < 2 && 'escrever o hospital',
          motivo.trim().length < 10 && 'escrever por que, com pelo menos 10 letras',
          !desde && 'dizer desde quando', desdeNoFuturo && 'corrigir o dia e a hora, que ainda não chegaram']} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode || ocupado} onClick={async () => {
            setOcupado(true); setErro('');
            try {
              const r = await api<{ aviso: string }>('/nursing/hospitalizations', {
                method: 'POST',
                body: JSON.stringify({ personId, houseId, hospital: hospital.trim(),
                                       motivo: motivo.trim(), desde: instanteDoCampo(desde) }),
              });
              onAbriu(r.aviso);
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível registrar.');
            } finally {
              setOcupado(false);
            }
          }}>{ocupado ? 'Registrando…' : 'Registrar'}</button>
        </div>
      </div>
    </div>
  );
}

/** O período no hospital: aberto pela tela da internação e, desde a fase 372, pelo perfil. */
export function PeriodoNoHospital({ id, papel, onVoltar }: {
  id: string; papel: string; onVoltar: () => void;
}) {
  const [p, setP] = useState<Periodo | null>(null);
  const [vocab, setVocab] = useState<Vocabulario | null>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [escrevendo, setEscrevendo] = useState(false);
  const [medicando, setMedicando] = useState(false);
  const [encerrando, setEncerrando] = useState(false);
  const [designando, setDesignando] = useState(false);
  const [autorizando, setAutorizando] = useState(false);
  const [tirando, setTirando] = useState<{ id: string; quem: string } | null>(null);
  /** O anexo que está aberto na tela — nunca mais o download às cegas. */
  const [vendoAnexo, setVendoAnexo] = useState<{ notaId: string; anexoId: string; nome: string } | null>(null);
  const [relatorio, setRelatorio] = useState<DocumentoWord | null>(null);
  /* O botão só pede o relatório, e o efeito busca (fase 243): a Acolhe+AI pode abri-lo a pedido. */
  const [pedirRelatorio, setPedirRelatorio] = useState(false);
  useEffect(() => {
    if (!pedirRelatorio) return;
    setPedirRelatorio(false);
    api<DocumentoWord>(`/nursing/hospitalizations/${id}/folha`).then(setRelatorio)
      .catch((e) => setErro(e instanceof Error ? e.message : 'Não foi possível montar o relatório.'));
  }, [pedirRelatorio]);
  const podeEncerrar = QUEM_ABRE.includes(papel);
  const podeBaixar = QUEM_BAIXA.includes(papel);

  const carregar = useCallback(async () => {
    try {
      setP(await api<Periodo>(`/nursing/hospitalizations/${id}`));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível abrir a internação.');
    }
  }, [id]);

  useEffect(() => { void carregar(); }, [carregar]);
  useEffect(() => {
    api<Vocabulario>('/nursing/hospitalizations/kinds').then(setVocab).catch(() => setVocab(null));
  }, []);

  if (erro) return (<><button className="btn sm ghost" onClick={onVoltar}>← Internações</button>
    <div className="notice c-crit" role="alert">{erro}</div></>);
  if (!p) return <p className="mutetxt">Carregando…</p>;

  if (relatorio) {
    return (
      <FolhaDocumento doc={relatorio} onFechar={() => setRelatorio(null)}
        exportar={(finalidade: string) =>
          api(`/nursing/hospitalizations/${id}/export`, {
            method: 'POST', body: JSON.stringify({ finalidade }),
          })} />
    );
  }

  return (
    <>
      <button className="btn sm ghost" onClick={onVoltar}>← Internações</button>
      <h2>{p.acolhido}</h2>
      <div className="mutetxt">
        {p.hospital} · desde {dia(p.desde)}{p.ate ? ` até ${dia(p.ate)}` : ''}
        {' · '}{quantos(p.diasInternada, 'dia', 'dias')} · aberta por {p.abertaPor}
      </div>
      <div className="card" style={{ marginTop: 8 }}>
        <b className="ff">Por que foi internada</b>
        <div>{p.motivo}</div>
      </div>

      {p.status === 'encerrada' && (
        <div className="notice c-info" role="status">
          <b>Internação encerrada</b> em {dia(p.ate!)} — {p.desfecho === 'alta' ? 'alta'
            : p.desfecho === 'obito' ? 'óbito' : 'transferência hospitalar'}
          {p.encerradaPor ? `, por ${p.encerradaPor}` : ''}.
          {p.observacaoDoDesfecho ? ` ${p.observacaoDoDesfecho}` : ''}
        </div>
      )}
      {aviso && <div className="notice c-ok" role="status">{aviso}</div>}

      {/* O RELATÓRIO COMPLETO (fase 165): capa, os dias em ordem e os anexos
          dentro do Word, inclusive as páginas dos PDFs do hospital. */}
      {podeBaixar && (
        <button data-acolhe-abre="" className="btn sec block" onClick={() => setPedirRelatorio(true)}>
          <Icone nome="documento" /> Relatório completo da internação
        </button>
      )}

      {/* ------------------------------------------------------ acompanhantes */}
      <div className="eyebrow">Quem esteve com ela</div>
      {/*
        * DESIGNAR O ACOMPANHANTE.
        *
        * A rota existia desde a fase 53 e não tinha botão em lugar nenhum — o
        * conferidor de rotas sem porta a encontrou. E é a função que a
        * coordenação mais vai usar aqui: a criança fica três semanas, e quem
        * vai ao hospital muda a cada plantão.
        */}
      {p.status === 'em_andamento' && podeEncerrar && (
        <button className="btn sec block" onClick={() => setDesignando(true)}>
          <Icone nome="pessoa" /> Designar quem acompanha
        </button>
      )}
      {!p.acompanhantes.length && (
        <p className="mutetxt">Ninguém designado ainda.</p>
      )}
      <div className="stack">
        {p.acompanhantes.map((a) => (
          <div key={a.id} className="card">
            <div className="row">
              <b className="ff grow">{a.quem}</b>
              <span className="pill c-info">
                {a.ate ? `${dia(a.de)} a ${dia(a.ate)}` : `desde ${dia(a.de)}`}
              </span>
            </div>
            {a.observacao && <div className="mutetxt">{a.observacao}</div>}
            <div className="mutetxt">designado por {a.designadoPor}</div>
          </div>
        ))}
      </div>

      {/* ---------------------------------------------- quem lê o diário (372) */}
      {podeEncerrar && (
        <>
          <div className="eyebrow" style={{ marginTop: 16 }}>Educadores que leem o diário</div>
          <Explica>
            O educador lê a internação das crianças da casa, sem o diário. A técnica ou a
            coordenação autorizam quem também lê o diário desta internação; a autorização vale só
            para ler, e tirar pede o motivo.
          </Explica>
          <button data-acolhe-abre="" className="btn sec block" onClick={() => setAutorizando(true)}>
            <Icone nome="pessoa" /> Autorizar educador a ler o diário
          </button>
          {!(p.leitoresDoDiario ?? []).some((l) => !l.tirouEm) && (
            <p className="mutetxt">Nenhum educador autorizado nesta internação.</p>
          )}
          <div className="stack">
            {(p.leitoresDoDiario ?? []).map((l) => (
              <div key={l.id} className="card">
                <div className="row">
                  <b className="ff grow">{l.quem}</b>
                  <span className={`pill ${l.tirouEm ? 'c-mute' : 'c-info'}`}>
                    {l.tirouEm ? 'autorização tirada' : 'lê o diário'}
                  </span>
                </div>
                <div className="mutetxt">
                  autorizado por {l.autorizou ?? 'alguém da equipe'} em {dia(l.em)}
                  {l.tirouEm && `; tirado por ${l.tirouPor ?? 'alguém da equipe'} em ${dia(l.tirouEm)}: ${l.motivo ?? ''}`}
                </div>
                {!l.tirouEm && (
                  <div className="acoes">
                    <button className="btn sm sec" onClick={() => setTirando({ id: l.id, quem: l.quem })}>
                      Tirar a autorização
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* ------------------------------------------------------------ diário */}
      <div className="eyebrow" style={{ marginTop: 16 }}>
        O que aconteceu no hospital · {quantos(p.diasComRelato, 'dia', 'dias')} com relato
      </div>
      {vocab && <Explica>{vocab.nota}</Explica>}
      {p.status === 'em_andamento' && papel !== 'gestor_geral' && p.podeEscrever === false
        && p.leODiario !== false && (
        <p className="mutetxt">Você lê o diário desta internação. Registram quem acompanha a
          criança no hospital, no período de acompanhamento, a Enfermagem, a equipe técnica, os
          líderes e a coordenação.</p>
      )}
      {p.status === 'em_andamento' && papel !== 'gestor_geral' && p.podeEscrever !== false && (
        <div className="acoes">
          <button data-acolhe-abre="" className="btn sm" onClick={() => setEscrevendo(true)}><Icone nome="escrever" /> Escrever no diário</button>
          <button className="btn sm sec" onClick={() => setMedicando(true)}>
            <Icone nome="medicamento" /> Medicação dada no hospital
          </button>
        </div>
      )}

      <div className="stack">
        {p.leODiario === false
          ? <p className="mutetxt">O diário fica com a Enfermagem, a equipe técnica, a coordenação,
              os líderes e quem acompanha a criança no hospital. Para ler, peça à técnica ou à
              coordenação a autorização desta internação.</p>
          : !p.diario.length && <p className="mutetxt">Nada registrado ainda.</p>}
        {p.diario.map((n) => (
          <div key={n.id} className="card">
            <div className="row">
              <b className="ff grow">{n.tipoRotulo}</b>
              <span className="pill c-info">{dia(n.dia)}</span>
            </div>
            <div>{n.texto}</div>
            {n.temAnexo && (
              /*
                * O ANEXO PRECISA SAIR — e sair é ABRIR, não baixar.
                *
                * Ele era guardado e nunca mais lido: a rota de leitura nem
                * existia. A equipe digitalizaria o exame, devolveria o papel ao
                * hospital, e no dia em que ele fosse pedido não haveria nada.
                * Depois disso a rota passou a existir e o botão BAIXAVA direto:
                * para saber se era o documento certo, a pessoa tinha de tirar
                * uma cópia do sistema — e é assim que documento de criança vai
                * parar na pasta de downloads de alguém (fase 106, §9). Agora
                * abre na tela, e baixar é o segundo gesto, de quem já olhou.
                */
              <div className="acoes" role="group" aria-label="Anexos do registro">
                {(n.anexos ?? [{ id: n.id, nome: n.nomeDoArquivo ?? 'documento do hospital', tipo: null,
                                 categoriaRotulo: n.categoriaRotulo ?? null }]).map((a) => (
                  <BotaoOlho key={a.id}
                             rotulo={`${a.nome}${a.categoriaRotulo ? ` (${a.categoriaRotulo.toLowerCase()})` : ''}`}
                             onClick={() => setVendoAnexo({ notaId: n.id, anexoId: a.id, nome: a.nome })} />
                ))}
              </div>
            )}
            <div className="mutetxt">{n.por} · {hhmm(n.em)}</div>
          </div>
        ))}
      </div>

      {/* --------------------------------------------------- medicação lá */}
      <div className="eyebrow" style={{ marginTop: 16 }}>
        Medicação administrada pelo hospital · {p.medicacaoNoHospital.length}
      </div>
      <p className="mutetxt">
        Estas doses <b>não</b> entram na grade da casa: quem administrou foi o hospital. Elas
        ficam no histórico de saúde da criança com essa origem.
      </p>
      <div className="stack">
        {p.medicacaoNoHospital.map((m) => (
          <div key={m.id} className="card">
            <div className="row">
              <b className="ff grow">{m.medicamento} {m.dose ?? ''}</b>
              <span className="pill c-info">{dia(m.quando)} {hhmm(m.quando)}</span>
            </div>
            {m.via && <div className="mutetxt">via {m.via}</div>}
            {m.observacao && <div>{m.observacao}</div>}
            <div className="estado"><span className="pill c-warn">{m.origem}</span></div>
            <div className="mutetxt">registrado por {m.registradoPor}</div>
          </div>
        ))}
      </div>

      {p.status === 'em_andamento' && podeEncerrar && (
        <button className="btn sec block" style={{ marginTop: 16 }}
                onClick={() => setEncerrando(true)}>
          Encerrar internação
        </button>
      )}

      {escrevendo && vocab && (
        <FolhaDiario tipos={vocab.tiposDeNota} categorias={vocab.categoriasDoAnexo ?? []}
          onFechar={() => setEscrevendo(false)}
          onSalvar={async (d) => {
            await api(`/nursing/hospitalizations/${id}/notes`, {
              method: 'POST', body: JSON.stringify(d),
            });
            setEscrevendo(false); void carregar();
          }} />
      )}

      {medicando && (
        <FolhaMedicacao onFechar={() => setMedicando(false)}
          onSalvar={async (d) => {
            const r = await api<{ aviso: string }>(`/nursing/hospitalizations/${id}/medications`, {
              method: 'POST', body: JSON.stringify(d),
            });
            setMedicando(false); setAviso(r.aviso); void carregar();
          }} />
      )}

      {autorizando && (
        <FolhaLeitorDoDiario
          jaAutorizados={(p.leitoresDoDiario ?? []).filter((l) => !l.tirouEm).map((l) => l.userId)}
          onFechar={() => setAutorizando(false)}
          onAutorizar={async (userId) => {
            await api(`/nursing/hospitalizations/${id}/leitores`, {
              method: 'POST', body: JSON.stringify({ userId }),
            });
            setAutorizando(false); void carregar();
          }} />
      )}
      {tirando && (
        <FolhaTirarLeitura quem={tirando.quem}
          onFechar={() => setTirando(null)}
          onTirar={async (motivo) => {
            await api(`/nursing/hospitalizations/leitores/${tirando.id}/tirar`, {
              method: 'POST', body: JSON.stringify({ motivo }),
            });
            setTirando(null); void carregar();
          }} />
      )}

      {designando && (
        <FolhaAcompanhante
          onFechar={() => setDesignando(false)}
          onDesignar={async (d) => {
            await api(`/nursing/hospitalizations/${id}/companion`, {
              method: 'POST', body: JSON.stringify(d),
            });
            setDesignando(false); void carregar();
          }} />
      )}

      {encerrando && vocab && (
        <FolhaEncerrar desfechos={vocab.desfechos} nome={p.acolhido}
          onFechar={() => setEncerrando(false)}
          onEncerrar={async (d) => {
            const r = await api<{ aviso: string }>(`/nursing/hospitalizations/${id}/close`, {
              method: 'POST', body: JSON.stringify(d),
            });
            setEncerrando(false); setAviso(r.aviso); void carregar();
          }} />
      )}

      {vendoAnexo && (
        <FolhaArquivo
          titulo={vendoAnexo.nome || 'Documento do hospital'}
          legenda="Do período de internação. Baixar é o segundo gesto, de quem já olhou."
          carregar={() => api<{ nome: string; tipo: string; conteudo: string }>(
            /* O anexo de antes da fase 233 é o do próprio registro, pela rota de um só. */
            vendoAnexo.anexoId === vendoAnexo.notaId
              ? `/nursing/hospitalizations/${id}/notes/${vendoAnexo.notaId}/anexo`
              : `/nursing/hospitalizations/${id}/notes/${vendoAnexo.notaId}/anexos/${vendoAnexo.anexoId}`)}
          onFechar={() => setVendoAnexo(null)}
          onBaixar={(a) => baixarArquivo(a.nome, a.tipo, a.conteudo)} />
      )}
    </>
  );
}

function FolhaDiario({ tipos, categorias, onFechar, onSalvar }: {
  tipos: { cod: string; label: string }[]; categorias: { cod: string; label: string }[];
  onFechar: () => void;
  onSalvar: (d: Record<string, unknown>) => Promise<void>;
}) {
  const [tipo, setTipo] = useState('relato');
  const [texto, setTexto] = useState('');
  const [anexos, setAnexos] = useState<Escolhido[]>([]);
  /* A categoria de cada anexo, na mesma ordem: a receita e o exame da mesma visita
     são papéis diferentes, e o relatório diz qual é qual. */
  const [categorias_, setCategorias] = useState<string[]>([]);
  const [erro, setErro] = useState('');
  const mudarAnexos = (lista: Escolhido[]) => {
    setCategorias((cs) => lista.map((a) => cs[anexos.indexOf(a)] ?? cs[anexos.length - 1] ?? ''));
    setAnexos(lista);
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3>Escrever no diário</h3>
        <label className="f" htmlFor="dia-t">O que é</label>
        <select id="dia-t" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {tipos.map((t) => <option key={t.cod} value={t.cod}>{t.label}</option>)}
        </select>

        <label className="f" htmlFor="dia-x">O que aconteceu</label>
        <textarea id="dia-x" value={texto} onChange={(e) => setTexto(e.target.value)}
                  placeholder="Ex.: visita da tarde; acordada, comeu bem, pediu o urso." />

        {/* A prévia de cada papel ANTES de ele subir (fase 233: até dez). A
            equipe digitaliza e devolve o papel ao hospital: se saiu a página
            errada ou ilegível, este é o único momento em que ainda dá para refazer. */}
        <AnexosDaMensagem id="dia-anexo" anexos={anexos} onMudar={mudarAnexos}
          rotulo="Documentos do hospital (opcional, PDF, JPG ou PNG)"
          extra={(_, i) => (
            <>
              <label className="f" htmlFor={i === 0 ? 'dia-cat' : `dia-cat-${i + 1}`}>Que documento é</label>
              <select id={i === 0 ? 'dia-cat' : `dia-cat-${i + 1}`} value={categorias_[i] ?? ''}
                      onChange={(e) => setCategorias((cs) => anexos.map((_, j) => (j === i ? e.target.value : cs[j] ?? '')))}>
                <option value="">Escolha…</option>
                {categorias.map((c) => <option key={c.cod} value={c.cod}>{c.label}</option>)}
              </select>
            </>
          )} />
        {anexos.length > 0 && (
          <p className="mutetxt" style={{ margin: 0 }}>
            O papel costuma voltar para o hospital: <b>esta cópia é a que fica</b>. Confira se está legível.
          </p>
        )}
        {/*
          * O anexo NÃO substitui o texto: o servidor recusa relato só com
          * arquivo. Um PDF de exame, daqui a um ano, não conta o que foi feito
          * naquele dia — e é isso que a audiência pergunta.
          */}

        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow"
                  disabled={texto.trim().length < 3 || anexos.some((_, i) => !categorias_[i])
                    || !!recusaDosAnexos(anexos.map((a) => a.tamanho))}
                  onClick={async () => {
            try {
              await onSalvar({
                tipo, texto: texto.trim(),
                anexos: anexos.map((a, i) => ({ conteudo: base64De(a.dataUrl), nomeArquivo: a.nome, categoria: categorias_[i] })),
              });
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível salvar.');
            }
          }}>Salvar</button>
        </div>
      </div>
    </div>
  );
}

function FolhaMedicacao({ onFechar, onSalvar }: {
  onFechar: () => void; onSalvar: (d: Record<string, unknown>) => Promise<void>;
}) {
  const [d, setD] = useState({ medicamento: '', dose: '', via: '', observacao: '' });
  const [erro, setErro] = useState('');
  return (
    <div className="overlay" role="dialog" aria-modal="true"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3>Medicação dada no hospital</h3>
        <p className="mutetxt">
          Quem administrou foi o hospital. O registro entra no histórico de saúde da criança
          com essa origem, e <b>não</b> na grade da casa.
        </p>
        <label className="f" htmlFor="me-m">Medicamento</label>
        <input id="me-m" value={d.medicamento}
               onChange={(e) => setD({ ...d, medicamento: e.target.value })} />
        <label className="f" htmlFor="me-d">Dose</label>
        <input id="me-d" value={d.dose} onChange={(e) => setD({ ...d, dose: e.target.value })} />
        <label className="f" htmlFor="me-v">Via</label>
        <input id="me-v" value={d.via} onChange={(e) => setD({ ...d, via: e.target.value })}
               placeholder="oral, endovenosa…" />
        <label className="f" htmlFor="me-o">Observação</label>
        <textarea id="me-o" value={d.observacao}
                  onChange={(e) => setD({ ...d, observacao: e.target.value })} />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={d.medicamento.trim().length < 2}
                  onClick={async () => {
                    try { await onSalvar(d); }
                    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível.'); }
                  }}>Registrar</button>
        </div>
      </div>
    </div>
  );
}

function FolhaEncerrar({ desfechos, nome, onFechar, onEncerrar }: {
  desfechos: { cod: string; label: string }[]; nome: string;
  onFechar: () => void; onEncerrar: (d: Record<string, unknown>) => Promise<void>;
}) {
  const [desfecho, setDesfecho] = useState('alta');
  const [ate, setAte] = useState(agoraNoCampo());
  const [observacao, setObservacao] = useState('');
  const [erro, setErro] = useState('');
  return (
    <div className="overlay" role="dialog" aria-modal="true"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3>Encerrar a internação de {nome}</h3>
        <label className="f" htmlFor="en-d">Como terminou</label>
        <select id="en-d" value={desfecho} onChange={(e) => setDesfecho(e.target.value)}>
          {desfechos.map((x) => <option key={x.cod} value={x.cod}>{x.label}</option>)}
        </select>
        <label className="f" htmlFor="en-o">Observação</label>
        <textarea id="en-o" value={observacao} onChange={(e) => setObservacao(e.target.value)}
                  placeholder="Ex.: alta com receita de antibiótico por 7 dias." />
        {desfecho === 'alta' && (
          <p className="mutetxt">
            Ela volta à chamada, à grade e à rotina da casa a partir de hoje. Confira com a
            Enfermagem se a medicação mudou no hospital.
          </p>
        )}
        {/* Quando terminou (fase 331): a alta registrada no dia seguinte saía com a data do registro. */}
        <label className="f" htmlFor="en-ate">Quando terminou</label>
        <input id="en-ate" type="datetime-local" value={ate} max={agoraNoCampo()}
               onChange={(e) => setAte(e.target.value)} />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[!ate && 'dizer quando terminou', ate > agoraNoCampo() && 'corrigir o dia e a hora, que ainda não chegaram']} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!ate || ate > agoraNoCampo()} onClick={async () => {
            try { await onEncerrar({ desfecho, observacao: observacao.trim(), ate: instanteDoCampo(ate) }); }
            catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível encerrar.'); }
          }}>Encerrar</button>
        </div>
      </div>
    </div>
  );
}


/**
 * QUEM VAI ACOMPANHAR.
 *
 * A lista é da equipe da casa. Designar encerra o período de quem estava
 * antes — sem isso, a resposta para "quem estava com ela no dia 12?" seria
 * "três pessoas ao mesmo tempo", que não ajuda ninguém.
 */
function FolhaAcompanhante({ onFechar, onDesignar }: {
  onFechar: () => void; onDesignar: (d: Record<string, unknown>) => Promise<void>;
}) {
  const [equipe, setEquipe] = useState<{ id: string; nome: string; papel?: string }[]>([]);
  const [userId, setUserId] = useState('');
  const [observacao, setObservacao] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => {
    api<any[]>('/staff')
      .then((r) => {
        /* A cozinha e a portaria não acompanham criança (1724). */
        const lista = r.filter((m) => m.ativo !== false && acompanhaCrianca(m.cargo))
          .map((m) => ({ id: m.id, nome: m.nome ?? m.fullName, papel: m.papel }));
        setEquipe(lista);
      })
      .catch(() => setEquipe([]));
  }, []);

  return (
    <div className="overlay" role="dialog" aria-modal="true"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3>Quem vai acompanhar</h3>
        <p className="mutetxt">
          Quem for designado passa a ver esta internação e a escrever no diário — e só
          nesta. O período de quem estava antes é encerrado hoje.
        </p>
        <label className="f" htmlFor="ac-q">Quem</label>
        <select id="ac-q" value={userId} onChange={(e) => setUserId(e.target.value)}>
          <option value="">Escolha…</option>
          {equipe.map((m) => (
            <option key={m.id} value={m.id}>{m.nome}{m.papel ? ` · ${m.papel}` : ''}</option>
          ))}
        </select>
        <label className="f" htmlFor="ac-o">Observação</label>
        <textarea id="ac-o" value={observacao} onChange={(e) => setObservacao(e.target.value)}
                  placeholder="Ex.: visitas da tarde nesta semana." />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[!userId && 'escolher quem vai acompanhar']} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!userId} onClick={async () => {
            try { await onDesignar({ userId, observacao: observacao.trim() }); }
            catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível designar.'); }
          }}>Designar</button>
        </div>
      </div>
    </div>
  );
}

/**
 * AUTORIZAR UM EDUCADOR A LER O DIÁRIO (fase 372, decidido pelo dono em 11/12): por
 * internação, pela técnica ou pela coordenação. A lista é dos educadores ativos da equipe.
 */
function FolhaLeitorDoDiario({ jaAutorizados, onFechar, onAutorizar }: {
  jaAutorizados: string[]; onFechar: () => void; onAutorizar: (userId: string) => Promise<void>;
}) {
  const [educadores, setEducadores] = useState<{ id: string; nome: string }[]>([]);
  const [carregou, setCarregou] = useState(false);
  const [userId, setUserId] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => {
    api<any[]>('/staff')
      .then((r) => setEducadores(r
        .filter((m) => m.ativo !== false && (m.cargo ?? m.role) === 'educador' && !jaAutorizados.includes(m.id))
        .map((m) => ({ id: m.id, nome: m.nome ?? m.fullName }))))
      .catch(() => setEducadores([]))
      .finally(() => setCarregou(true));
  }, [jaAutorizados]);

  return (
    <div className="overlay" role="dialog" aria-modal="true"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3>Quem pode ler o diário</h3>
        <p className="mutetxt">
          O educador autorizado lê o diário, a medicação do hospital e os anexos desta internação.
          Escrever no diário continua com quem acompanha a criança.
        </p>
        <label className="f" htmlFor="ld-q">Educador</label>
        <select id="ld-q" value={userId} onChange={(e) => setUserId(e.target.value)}>
          <option value="">Escolha…</option>
          {educadores.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
        {carregou && !educadores.length && (
          <p className="mutetxt">Nenhum educador para autorizar: todos já leem, ou a equipe não tem educador ativo.</p>
        )}
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[!userId && 'escolher o educador']} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!userId} onClick={async () => {
            try { await onAutorizar(userId); }
            catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível autorizar.'); }
          }}>Autorizar</button>
        </div>
      </div>
    </div>
  );
}

/** Tirar a autorização: pede o motivo, e a linha continua com quem autorizou e quem tirou. */
function FolhaTirarLeitura({ quem, onFechar, onTirar }: {
  quem: string; onFechar: () => void; onTirar: (motivo: string) => Promise<void>;
}) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const curto = motivo.trim().length < 5;
  return (
    <div className="overlay" role="dialog" aria-modal="true"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3>Tirar a autorização de {quem}</h3>
        <label className="f" htmlFor="ld-m">Motivo</label>
        <textarea id="ld-m" value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: a criança voltou do hospital e o plantão já sabe o que precisa." />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[curto && 'escrever o motivo, com pelo menos 5 letras']} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={curto} onClick={async () => {
            try { await onTirar(motivo.trim()); }
            catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível tirar.'); }
          }}>Tirar a autorização</button>
        </div>
      </div>
    </div>
  );
}
