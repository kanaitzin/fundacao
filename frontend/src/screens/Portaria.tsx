import { useEffect, useState } from 'react';
import { api } from '../api';
import { EscolherAnexo, Escolhido } from '../anexos';
import { Icone } from '../icones';
import { FolhaDocumento, ArquivoGerado } from '../documentos';
import type { DocumentoWord } from '../docx';
import { Avatar, FotoAmpliada } from '../avatar';
import { Explica } from '../explica';
import { Porteiros } from '../porteiros';
import { campoDoInstante, isoDoCampo } from '../../../backend/src/kernel/common/tempo';
import {
  AguardandoACasa, FaixaDasCasas, FolhaSaida, MetricasDasVisitas, VisitasDeHoje, eHoraCheia,
  type Espera, type PortaoDasCasas,
} from '../portao-das-casas';

/**
 * PORTARIA — quem pode visitar, e quem visitou.
 *
 * Nasceu na fase 92 como a FOLHA em papel para a guarita (pedido do Marcelo em
 * 09/09). Na fase 160, pela decisão de 26/09, a portaria passou a ENTRAR no
 * sistema com login mínimo, e esta tela virou o PORTÃO:
 *
 *  * a lista de quem pode vir, por criança, com o combinado — dia, hora,
 *    validade — e a frase que diz, AGORA, se a pessoa está dentro dele;
 *  * a entrada, com o documento conferido; a saída, com a duração;
 *  * fora do combinado, a portaria vê o porquê e NÃO abre exceção: a exceção é
 *    da coordenação, da técnica ou do líder, com motivo escrito;
 *  * a visita esquecida aberta se CORRIGE, com motivo — nunca se apaga.
 *
 * A folha em papel continua, para quem responde pelo cadastro: é o que o
 * servidor diz em `podeGerarFolha`, e a tela não guarda cópia da lista de
 * cargos (lição da 145).
 *
 * A cor aqui é ESTADO: "dentro do combinado", "fora do combinado", "na casa
 * agora". Nunca diz nada sobre a família.
 */
interface Visitante {
  contatoId: string; nome: string; nomeSocial: string | null; vinculoRotulo: string;
  cpf: string | null; rg: string | null; temFoto: boolean; acolhido: string;
  dias: string | null; de: string | null; ate: string | null;
  validoDe: string | null; validoAte: string | null; observacao: string | null;
  foraDoCombinado: string | null;
  visitaAberta: { id: string; entrouEm: string } | null;
}
interface Portao {
  podeAbrirExcecao: boolean; podeGerarFolha: boolean; podeAnexarFoto?: boolean;
  /** Fase 277: quem pode tocar em Ver o CPF (portaria, técnica e coordenação). */
  podeVerCpfInteiro?: boolean; visitantes: Visitante[];
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', {
  timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
const dataBR = (d: string) => d.split('-').reverse().join('/');
/** O instante como o campo `datetime-local` escreve, no relógio da instituição. */
const paraCampo = (iso: string) => campoDoInstante(iso);
/** E de volta: o que a pessoa digitou é a hora de Porto Alegre, não a do aparelho. */
const doCampo = (v: string) => (v ? isoDoCampo(v) : '');
const erroDe = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao);
/** O CPF com os pontos e o traço, como no documento que a pessoa mostra. */
const comPontos = (cpf: string) => {
  const d = cpf.replace(/\D/g, '');
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : cpf;
};

export function Portaria({ houseId: casaDeTrabalho, casaLabel: rotuloDeTrabalho, liderDaPortaria }: { houseId: string; casaLabel: string; liderDaPortaria?: boolean }) {
  /* O PORTÃO DAS OITO CASAS (fase 354): a portaria é uma só para todas as casas. A faixa no alto
     mostra cada casa com a cor e o nome, e o toque escolhe de qual casa é o portão aberto. */
  const [casas, setCasas] = useState<PortaoDasCasas | null>(null);
  const [esperas, setEsperas] = useState<Espera[]>([]);
  const [escolhida, setEscolhida] = useState(casaDeTrabalho);
  const casaAtiva = casas?.casas.find((c) => c.id === escolhida) ?? casas?.casas.find((c) => c.id === casaDeTrabalho) ?? null;
  const houseId = casaAtiva?.id ?? casaDeTrabalho;
  const casaLabel = casaAtiva ? `${casaAtiva.codigo} · ${casaAtiva.nome}` : rotuloDeTrabalho;
  const [saindo, setSaindo] = useState<Visitante | null>(null);
  const [portao, setPortao] = useState<Portao | null>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [entrando, setEntrando] = useState<Visitante | null>(null);
  const [corrigindo, setCorrigindo] = useState<Visitante | null>(null);
  const [foto, setFoto] = useState<{ nome: string; src: string } | null>(null);
  const [anexando, setAnexando] = useState<Visitante | null>(null);
  /* As fotos que já vieram, por contato: carregadas uma vez e reusadas no
     cartão e na foto grande. */
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [volta, setVolta] = useState(0);
  /* A BUSCA: vinte crianças com dois ou três visitantes cada são uma lista de
     dez telas. Quem chega diz um nome — o dele ou o da criança. */
  const [busca, setBusca] = useState('');
  const [verTodos, setVerTodos] = useState(false);
  /* Os visitantes e, desde a fase 207, as saídas das crianças. */
  const [aba, setAba] = useState<'visitantes' | 'acolhidos' | 'porteiros' | 'metricas'>('visitantes');

  /* As casas do portão e quem aguarda: relidos a cada registro e a cada meio minuto, porque a
     resposta da casa chega de outro aparelho. */
  useEffect(() => {
    let vivo = true;
    const ler = () => {
      api<PortaoDasCasas>('/people/portaria/casas').then((r) => { if (vivo) setCasas(r); }).catch(() => undefined);
      api<Espera[]>('/people/portaria/esperas').then((r) => { if (vivo) setEsperas(r); }).catch(() => undefined);
    };
    ler();
    const t = window.setInterval(ler, 30000);
    return () => { vivo = false; window.clearInterval(t); };
  }, [volta]);

  useEffect(() => {
    setErro('');
    api<Portao>(`/people/portaria/hoje?houseId=${houseId}`)
      .then(setPortao)
      .catch((e) => setErro(erroDe(e, 'Não foi possível abrir a lista do portão.')));
  }, [houseId, volta]);

  const recarregar = (msg: string) => { setAviso(msg); setVolta((n) => n + 1); };

  /* A saída, com a observação (fase 354): a duração vem do servidor. */
  async function sair(v: Visitante, nota: string) {
    setErro(''); setAviso('');
    const r = await api<{ aviso: string }>(`/people/portaria/visitas/${v.visitaAberta!.id}/saida`, {
      method: 'POST', body: JSON.stringify({ nota: nota || undefined }) });
    setSaindo(null);
    recarregar(`${v.nomeSocial || v.nome}: ${r.aviso}`);
  }

  /* A foto 3×4 vem sozinha para cada cartão: conferir o rosto com o documento
     é o trabalho do portão, e um botão para ver a foto seria um toque a mais
     com a pessoa parada na frente. */
  useEffect(() => {
    let vivo = true;
    (async () => {
      for (const v of portao?.visitantes ?? []) {
        if (!v.temFoto || fotos[v.contatoId]) continue;
        try {
          const f = await api<{ tipo: string; conteudo: string }>(
            `/people/portaria/visitante/${v.contatoId}/foto`);
          if (!vivo) return;
          setFotos((x) => ({ ...x, [v.contatoId]: `data:${f.tipo};base64,${f.conteudo}` }));
        } catch { /* sem a foto, o cartão pede documento com foto */ }
      }
    })();
    return () => { vivo = false; };
  }, [portao]);

  function verFoto(v: Visitante) {
    const src = fotos[v.contatoId];
    if (src) setFoto({ nome: v.nomeSocial || v.nome, src });
  }

  const lista = portao?.visitantes ?? [];
  const dentro = lista.filter((v) => v.visitaAberta);
  /* Por criança: é o nome que quem chega diz no portão. */
  const sem = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const termo = sem(busca.trim());
  const achados = termo
    ? lista.filter((v) => [v.nome, v.nomeSocial ?? '', v.acolhido].some((t) => sem(t).includes(termo)))
    : lista;
  const porCrianca = new Map<string, Visitante[]>();
  for (const v of achados) porCrianca.set(v.acolhido, [...(porCrianca.get(v.acolhido) ?? []), v]);
  /* Ninguém combinado para agora (fase 330, revisão de cuidado de 01/12): à noite a lista era
     uma parede de *fora do combinado*. Diz isso numa linha, deixa a busca, e a lista abre a pedido. */
  const ninguemAgora = !termo && lista.length > 0 && lista.every((v) => v.foraDoCombinado || v.visitaAberta);
  const recolhida = ninguemAgora && !verTodos;

  return (
    /* A tela inteira num invólucro que nasce com ela (fase 354): filho direto do conteúdo entra
       esmaecendo (mov-aparece), e a faixa das casas, a espera e a lista, que chegam com a resposta
       de oito casas, esmaeciam DEPOIS, com a letra clara no meio do caminho (o ensaio de
       acessibilidade mediu o AI1 a 1,28:1). Esmaece uma vez, ao abrir. */
    <div className="tela-da-portaria">
      <div className="capa"><h2 className="ff">Portaria</h2></div>
      {casas && casas.casas.length > 1 && (
        <FaixaDasCasas casas={casas.casas} ativa={houseId} onEscolher={(id) => { setEscolhida(id); setBusca(''); }} />
      )}
      <div className="filtros" role="tablist" aria-label="O que o portão olha">
        <button role="tab" aria-selected={aba === 'visitantes'} className={aba === 'visitantes' ? 'on' : ''}
                onClick={() => setAba('visitantes')}>Visitantes</button>
        <button role="tab" aria-selected={aba === 'acolhidos'} className={aba === 'acolhidos' ? 'on' : ''}
                onClick={() => setAba('acolhidos')}>Saídas das crianças</button>
        {/* O líder da portaria (fase 353): os porteiros das casas. */}
        {liderDaPortaria && (
          <button role="tab" aria-selected={aba === 'porteiros'} className={aba === 'porteiros' ? 'on' : ''}
                  onClick={() => setAba('porteiros')}>Porteiros</button>
        )}
        {casas?.podeVerMetricas && (
          <button role="tab" aria-selected={aba === 'metricas'} className={aba === 'metricas' ? 'on' : ''}
                  onClick={() => setAba('metricas')}>Métricas</button>
        )}
      </div>

      {aba === 'metricas' && casas?.podeVerMetricas && (
        <MetricasDasVisitas portao={casas} onLimite={() => setVolta((n) => n + 1)} />
      )}

      {aba === 'porteiros' && liderDaPortaria && <Porteiros />}

      {aba === 'acolhidos' && <AcolhidosNoPortao houseId={houseId} />}

      {aba === 'visitantes' && (
      <Explica resumo={<>{casaLabel}. Confira quem chega pela foto e pelo documento. <b>Quem não está aqui não entra sem falar com a casa.</b></>}>
        {casaLabel}. Confira quem chega pela foto e pelo documento, e registre a entrada e a
        saída. Só está na lista quem a equipe técnica ou a coordenação autorizou, no contato da
        criança. <b>Quem não está aqui não entra sem falar com a casa.</b>
      </Explica>
      )}

      {aba === 'visitantes' && erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {aba === 'visitantes' && aviso && <div className="notice c-ok" role="status">{aviso}</div>}

      {aba === 'visitantes' && casas && (
        <AguardandoACasa esperas={esperas} casas={casas.casas} podeDecidir={casas.podeDecidirEspera}
          podeRegistrar={!!casas.podeRegistrarDesfecho}
                         onFeito={(msg) => recarregar(msg)} />
      )}

      {aba === 'visitantes' && portao && (
        <>
          <label className="f" htmlFor="port-busca">
            Quem chegou? <small>Procure pelo nome da pessoa ou da criança</small>
          </label>
          <input id="port-busca" type="search" className="busca-grande" value={busca}
                 onChange={(e) => setBusca(e.target.value)} placeholder="Ex.: Simoni, ou Alice" />

          <QuemNaoEntra houseId={houseId} busca={termo} sem={sem} />

          <div className="eyebrow">Na casa agora · {dentro.length}</div>
          {dentro.length === 0
            ? <p className="mutetxt">Nenhum visitante dentro da casa agora.</p>
            : (
              <ul className="visitantes">
                {dentro.map((v) => (
                  <CartaoDoVisitante key={v.contatoId} v={v} foto={fotos[v.contatoId]}
                    podeVerCpf={!!portao.podeVerCpfInteiro} onVerFoto={() => verFoto(v)}>
                    <button data-acolhe-abre="" className="btn block" onClick={() => setSaindo(v)}>
                      Registrar a saída de {v.nomeSocial || v.nome}
                    </button>
                    {portao.podeAbrirExcecao && (
                      <button className="btn sec block" onClick={() => setCorrigindo(v)}>
                        Corrigir o horário
                      </button>
                    )}
                  </CartaoDoVisitante>
                ))}
              </ul>
            )}

          <div className="eyebrow">Quem pode visitar, por criança</div>
          {/* A orientação vale para todo cartão fora do combinado e aparece uma vez,
              aqui. Até a fase 248 ela se repetia em cada cartão, e a tela do portão
              chegava a 22 telas de rolagem no celular. */}
          {!portao.podeAbrirExcecao && lista.some((v) => v.foraDoCombinado && !v.visitaAberta) && (
            <p className="mutetxt">
              Para entrar fora do combinado, ligue para a casa: a exceção é da coordenação, da
              equipe técnica ou do líder.
            </p>
          )}
          {ninguemAgora && (
            <div className="notice c-info row" role="status">
              <span className="grow">Nenhuma visita combinada para agora. Quem chegar, procure pelo nome acima.</span>
              <button type="button" className="btn sm ghost" aria-expanded={verTodos} onClick={() => setVerTodos((x) => !x)}>
                {verTodos ? 'Recolher a lista' : 'Ver todos os autorizados'}
              </button>
            </div>
          )}
          {termo && achados.length === 0 && lista.length > 0 && (
            <div className="notice c-warn">
              Ninguém com esse nome na lista. <b>Quem não está aqui não entra sem falar com a casa.</b>
            </div>
          )}
          {lista.length === 0 && (
            <p className="mutetxt">Nenhum visitante autorizado nesta casa. Quem chegar, a portaria
              liga para a casa.</p>
          )}
          {!recolhida && [...porCrianca.entries()].map(([crianca, vs]) => (
            <section key={crianca} className="crianca-do-portao" aria-label={`Visitantes de ${crianca}`}>
              <h3 className="ff">{crianca} <span className="mutetxt">· {vs.length} autorizado{vs.length === 1 ? '' : 's'}</span></h3>
              <ul className="visitantes">
                {vs.map((v) => (
                  <CartaoDoVisitante key={v.contatoId} v={v} foto={fotos[v.contatoId]}
                    podeVerCpf={!!portao.podeVerCpfInteiro} onVerFoto={() => verFoto(v)}
                    onAnexar={portao.podeAnexarFoto ? () => setAnexando(v) : undefined}>
                    {!v.visitaAberta && (!v.foraDoCombinado || portao.podeAbrirExcecao) && (
                      <button className={`btn block${v.foraDoCombinado ? ' sec' : ''}`} onClick={() => setEntrando(v)}>
                        {v.foraDoCombinado ? 'Entrada com exceção' : 'Registrar entrada'}
                      </button>
                    )}
                  </CartaoDoVisitante>
                ))}
              </ul>
            </section>
          ))}

          {casaAtiva && <VisitasDeHoje casa={casaAtiva} volta={volta} />}

          {portao.podeGerarFolha && <FolhaEmPapel houseId={houseId} />}
        </>
      )}

      {saindo?.visitaAberta && (
        <FolhaSaida nome={saindo.nomeSocial || saindo.nome} entrouEm={saindo.visitaAberta.entrouEm}
                    onFechar={() => setSaindo(null)} onEnviar={(nota) => sair(saindo, nota)} />
      )}
      {entrando && (
        <Entrada v={entrando} onFechar={() => setEntrando(null)}
                 onFeito={(msg) => { setEntrando(null); recarregar(msg); }} />
      )}
      {corrigindo && (
        <Correcao v={corrigindo} onFechar={() => setCorrigindo(null)}
                  onFeito={(msg) => { setCorrigindo(null); recarregar(msg); }} />
      )}
      {anexando && (
        <FolhaFotoDoVisitante v={anexando} onFechar={() => setAnexando(null)}
          onFeito={(msg) => {
            setFotos((x) => { const y = { ...x }; delete y[anexando.contatoId]; return y; });
            setAnexando(null); recarregar(msg);
          }} />
      )}
      {/* A foto grande, com o X (fase 274): o mesmo visor do perfil. */}
      {foto && (
        <FotoAmpliada src={foto.src} nome={foto.nome}
                      legenda="Confira o rosto com o documento que a pessoa mostrou."
                      onFechar={() => setFoto(null)} />
      )}
    </div>
  );
}

/** A entrada: o documento que foi conferido, e — fora do combinado — o motivo. */
function Entrada({ v, onFechar, onFeito }: {
  v: Visitante; onFechar: () => void; onFeito: (msg: string) => void;
}) {
  const [documento, setDocumento] = useState('');
  const [nota, setNota] = useState('');
  const [excecao, setExcecao] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  /* A hora da casa cheia (fase 354): a entrada é recusada, e a pessoa aguarda a casa. */
  const [cheia, setCheia] = useState('');
  const nome = v.nomeSocial || v.nome;
  const pode = documento.trim().length >= 2 && (!v.foraDoCombinado || excecao.trim().length >= 10);

  async function enviar() {
    setErro(''); setCheia(''); setOcupado(true);
    try {
      const r = await api<{ aviso: string }>('/people/portaria/visitas', {
        method: 'POST',
        body: JSON.stringify({ contatoId: v.contatoId, documento: documento.trim(),
          nota: nota.trim() || undefined, excecao: v.foraDoCombinado ? excecao.trim() : undefined }),
      });
      onFeito(`${nome}: ${r.aviso}`);
    } catch (e) {
      if (eHoraCheia(e)) setCheia((e as Error).message);
      else setErro(erroDe(e, 'Não foi possível registrar a entrada.'));
    }
    finally { setOcupado(false); }
  }

  async function aguardar() {
    setErro(''); setOcupado(true);
    try {
      const r = await api<{ aviso: string }>('/people/portaria/esperas', {
        method: 'POST',
        body: JSON.stringify({ contatoId: v.contatoId, documento: documento.trim(), nota: nota.trim() || undefined }),
      });
      onFeito(`${nome}: ${r.aviso}`);
    } catch (e) { setErro(erroDe(e, 'Não foi possível registrar a espera.')); }
    finally { setOcupado(false); }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-entrada"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-entrada">Entrada de {nome}</h3>
        <p className="mutetxt">Visita a {v.acolhido}. A hora é a de agora.</p>
        {v.foraDoCombinado && (
          <div className="notice c-warn"><b>Fora do combinado:</b> {v.foraDoCombinado}</div>
        )}

        <label className="f" htmlFor="ent-doc">Documento conferido <small>— qual você olhou</small></label>
        <input id="ent-doc" maxLength={60} value={documento} onChange={(e) => setDocumento(e.target.value)}
               placeholder="Ex.: RG, CPF, CNH" />
        <div className="row">
          {['RG', 'CPF', 'CNH'].map((d) => (
            <button key={d} className="btn sm sec" onClick={() => setDocumento(d)}>{d}</button>
          ))}
        </div>

        <label className="f" htmlFor="ent-nota">Observação <small>— opcional</small></label>
        <input id="ent-nota" maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)}
               placeholder="Ex.: trouxe um livro para a criança" />

        {v.foraDoCombinado && (
          <>
            <label className="f" htmlFor="ent-exc">
              Por que entra fora do combinado <small>— fica registrado com o seu nome</small>
            </label>
            <textarea id="ent-exc" value={excecao} onChange={(e) => setExcecao(e.target.value)}
                      placeholder="Ex.: visita remarcada por telefone com a equipe técnica." />
          </>
        )}

        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {cheia && (
          <div className="notice c-warn" role="alert">
            <b>A hora está cheia.</b> {cheia}
          </div>
        )}
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          {cheia
            ? <button className="btn grow" disabled={!pode || ocupado} onClick={aguardar}>A pessoa aguarda a casa</button>
            : <button className="btn grow" disabled={!pode || ocupado} onClick={enviar}>Registrar entrada</button>}
        </div>
      </div>
    </div>
  );
}

/** A correção: o horário certo e o motivo. O horário anterior fica guardado no servidor. */
function Correcao({ v, onFechar, onFeito }: {
  v: Visitante; onFechar: () => void; onFeito: (msg: string) => void;
}) {
  const [entrada, setEntrada] = useState(paraCampo(v.visitaAberta!.entrouEm));
  const [saida, setSaida] = useState(paraCampo(new Date().toISOString()));
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const nome = v.nomeSocial || v.nome;

  async function enviar() {
    setErro('');
    try {
      const r = await api<{ aviso: string }>(`/people/portaria/visitas/${v.visitaAberta!.id}/correcao`, {
        method: 'POST',
        body: JSON.stringify({ entrada: doCampo(entrada), saida: doCampo(saida), motivo: motivo.trim() }),
      });
      onFeito(`${nome}: ${r.aviso}`);
    } catch (e) { setErro(erroDe(e, 'Não foi possível corrigir a visita.')); }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-corr"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-corr">Corrigir a visita de {nome}</h3>
        <p className="mutetxt">Para a visita que ficou aberta por engano, ou com a hora errada. O
          horário anterior e o motivo ficam no histórico — nada se apaga.</p>
        <label className="f" htmlFor="corr-ent">Entrou</label>
        <input id="corr-ent" type="datetime-local" value={entrada} onChange={(e) => setEntrada(e.target.value)} />
        <label className="f" htmlFor="corr-sai">Saiu</label>
        <input id="corr-sai" type="datetime-local" value={saida} onChange={(e) => setSaida(e.target.value)} />
        <label className="f" htmlFor="corr-mot">Motivo da correção</label>
        <textarea id="corr-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: a saída não foi registrada no portão; confirmado com a educadora." />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={motivo.trim().length < 10} onClick={enviar}>
            Corrigir
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * A FOLHA EM PAPEL (fase 92) — de quem responde pelo cadastro. Continua valendo
 * para o dia sem sinal: a guarita com a folha impressa não depende da rede.
 */
function FolhaEmPapel({ houseId }: { houseId: string }) {
  const [folha, setFolha] = useState<DocumentoWord | null>(null);
  const [aberta, setAberta] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    setErro('');
    api<DocumentoWord>(`/people/portaria/folha?houseId=${houseId}`)
      .then(setFolha)
      .catch((e) => setErro(erroDe(e, 'Não foi possível montar a folha.')));
  }, [houseId]);

  const exportar = (finalidade: string): Promise<ArquivoGerado> =>
    api<ArquivoGerado>('/people/portaria/export', {
      method: 'POST', body: JSON.stringify({ houseId, finalidade }),
    });

  const linhas = folha?.secoes[0]?.tabela?.linhas ?? [];
  /* Agrupa de volta por criança: a folha repete a criança só na primeira linha. */
  const grupos: { crianca: string; visitantes: string[][] }[] = [];
  for (const l of linhas) {
    if (l[1]) grupos.push({ crianca: l[1], visitantes: [] });
    if (grupos.length && l[3] !== 'Nenhum visitante autorizado') grupos[grupos.length - 1].visitantes.push(l);
  }
  const semNinguem = grupos.filter((g) => !g.visitantes.length);

  return (
    <>
      <div className="eyebrow">A folha em papel, para o dia sem sinal</div>
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {folha && (
        <>
          <div className="stack">
            {folha.identificacao.map((i) => (
              <div key={i.rotulo} className="row">
                <span className="grow">{i.rotulo}</span><b>{i.valor}</b>
              </div>
            ))}
          </div>

          {semNinguem.length > 0 && (
            <div className="notice c-warn">
              <b>Sem ninguém autorizado a visitar:</b>{' '}
              {semNinguem.map((g) => g.crianca).join(', ')}. Na folha elas aparecem dizendo isso —
              quem chegar por elas, a portaria liga para a casa.
            </div>
          )}

          <button className="btn block" onClick={() => setAberta(true)}>
            Ver a folha da portaria e gerar em Word
          </button>
          {aberta && (
            <FolhaDocumento doc={folha} onFechar={() => setAberta(false)} exportar={exportar} />
          )}
        </>
      )}
    </>
  );
}

/**
 * O CARTÃO DE UM VISITANTE (27/09): a foto 3×4 à esquerda, porque é ela que o
 * portão confere primeiro; o nome grande; os dados em linhas com rótulo — antes
 * eram três frases emendadas, e a Fundação disse que estava apertado; e as
 * ações embaixo, na largura toda, que é o alvo que o polegar acerta.
 */
/**
 * QUEM NÃO ENTRA NESTA CASA (fase 356): a equipe técnica ou a coordenação marcou, no contato da
 * criança, que a pessoa não pode entrar. A portaria vê só o nome, a foto e até quando; nem a
 * criança nem o motivo. O sistema recusa a entrada e a espera dela. Não vai à folha em papel.
 */
type PessoaQueNaoEntra = { contatoId: string; nome: string; nomeSocial: string | null; temFoto: boolean; ate: string | null };

function QuemNaoEntra({ houseId, busca, sem }: { houseId: string; busca: string; sem: (t: string) => string }) {
  const [pessoas, setPessoas] = useState<PessoaQueNaoEntra[] | null>(null);
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [grande, setGrande] = useState<{ nome: string; src: string } | null>(null);
  /* Recolhida (revisão de segurança da 356): quem está na fila do portão não vê os rostos. Abre
     num toque, ou sozinha quando a busca acha o nome. */
  const [aberta, setAberta] = useState(false);
  useEffect(() => {
    let vivo = true;
    setPessoas(null); setAberta(false);
    api<{ pessoas: PessoaQueNaoEntra[] }>(`/people/portaria/quem-nao-entra?houseId=${houseId}`)
      .then(async (r) => {
        if (!vivo) return;
        setPessoas(r.pessoas);
        for (const p of r.pessoas) {
          if (!p.temFoto) continue;
          try {
            const f = await api<{ tipo: string; conteudo: string }>(`/people/portaria/visitante/${p.contatoId}/foto`);
            if (!vivo) return;
            setFotos((x) => ({ ...x, [p.contatoId]: `data:${f.tipo};base64,${f.conteudo}` }));
          } catch { /* sem a foto, fica o nome */ }
        }
      })
      .catch(() => { if (vivo) setPessoas([]); });
    return () => { vivo = false; };
  }, [houseId]);
  if (!pessoas || pessoas.length === 0) return null;
  const achou = busca ? pessoas.filter((p) => [p.nome, p.nomeSocial ?? ''].some((t) => sem(t).includes(busca))) : [];
  const ate = (d: string | null) => d ? `até ${d.split('-').reverse().join('/')}` : 'sem data para terminar';
  return (
    <section className="quem-nao-entra" aria-label="Quem não entra nesta casa">
      {achou.length > 0 && (
        <div className="notice c-crit" role="alert">
          <b>{achou.map((p) => p.nomeSocial || p.nome).join(', ')} não pode entrar nesta casa.</b>{' '}
          Não registre a entrada e chame a equipe da casa.
        </div>
      )}
      <div className="row">
        <div className="eyebrow grow">Quem não entra nesta casa · {pessoas.length}</div>
        <button type="button" className="btn sm ghost" aria-expanded={aberta || achou.length > 0}
                onClick={() => setAberta((x) => !x)}>
          {aberta || achou.length > 0 ? 'Recolher' : 'Ver quem não entra'}
        </button>
      </div>
      <p className="mutetxt">Se uma destas pessoas chegar, não registre a entrada e chame a equipe da casa.</p>
      {(aberta || achou.length > 0) && <ul className="visitantes">
        {(aberta ? pessoas : achou).map((p) => {
          const nome = p.nomeSocial || p.nome;
          const foto = fotos[p.contatoId];
          return (
            <li key={p.contatoId} className="visitante">
              <div className="visitante-foto">
                {foto
                  ? (
                    <button type="button" className="foto34" onClick={() => setGrande({ nome, src: foto })}
                            aria-label={`Ver a foto de ${nome} em tamanho grande`}>
                      <img src={foto} alt="" />
                    </button>
                  )
                  : (
                    <div className="foto34 vazia" role="img"
                         aria-label={p.temFoto ? `Carregando a foto de ${nome}` : `${nome} não tem foto`}>
                      <Icone nome="acolhidos" tamanho={26} />
                      <small>{p.temFoto ? 'carregando' : 'sem foto'}</small>
                    </div>
                  )}
              </div>
              <div className="visitante-corpo">
                <div className="visitante-topo">
                  <b className="visitante-nome">{nome}</b>
                  <span className="pill c-crit">Não entra</span>
                </div>
                {p.nomeSocial && <div className="mutetxt">Nome no documento: {p.nome}</div>}
                <div className="mutetxt">{ate(p.ate)}</div>
              </div>
            </li>
          );
        })}
      </ul>}
      {grande && <FotoAmpliada nome={grande.nome} src={grande.src} onFechar={() => setGrande(null)} />}
    </section>
  );
}

function CartaoDoVisitante({ v, foto, podeVerCpf, onVerFoto, onAnexar, children }: {
  v: Visitante; foto?: string; podeVerCpf: boolean; onVerFoto: () => void; onAnexar?: () => void;
  children?: React.ReactNode;
}) {
  const nome = v.nomeSocial || v.nome;
  /* O DOCUMENTO INTEIRO AO TOCAR (fase 277, decisão de 05/11): a lista chega com o
     CPF e o RG escondidos para todos; quem confere no portão toca e vê, e o servidor anota
     quem abriu. Fica só na memória da tela: ao sair, volta escondido. */
  const [inteiro, setInteiro] = useState<{ cpf: string; rg: string } | null>(null);
  const [erroCpf, setErroCpf] = useState('');
  const verCpf = async () => {
    setErroCpf('');
    try {
      const r = await api<{ cpf: string | null; rg: string | null }>(`/people/portaria/visitante/${v.contatoId}/cpf`, { method: 'POST', body: '{}' });
      setInteiro({ cpf: r.cpf ? comPontos(r.cpf) : '', rg: r.rg ?? '' });
    } catch (e) { setErroCpf(erroDe(e, 'Não consegui abrir o CPF. Tente de novo.')); }
  };
  // Esconder de novo não apaga a abertura, que já está na auditoria.
  const esconderCpf = () => { setInteiro(null); setErroCpf(''); };
  return (
    <li className="visitante">
      <div className="visitante-foto">
        {foto
          ? (
            <button type="button" className="foto34" onClick={onVerFoto}
                    aria-label={`Ver a foto 3×4 de ${nome} em tamanho grande`}>
              <img src={foto} alt="" />
            </button>
          )
          : (
            <div className="foto34 vazia" role="img"
                 aria-label={v.temFoto ? `Carregando a foto de ${nome}` : `${nome} ainda não tem foto 3×4`}>
              <Icone nome="acolhidos" tamanho={26} />
              <small>{v.temFoto ? 'carregando' : 'sem foto'}</small>
            </div>
          )}
        {onAnexar && (
          <button type="button" className="btn sm ghost" onClick={onAnexar}>
            {v.temFoto ? 'Trocar a foto' : 'Anexar foto 3×4'}
          </button>
        )}
      </div>
      <div className="visitante-corpo">
        <div className="visitante-topo">
          <b className="visitante-nome">{nome}</b>
          {/* Ainda dentro e já fora do combinado (revisão de 01/12): a pílula azul de quem está
              no horário escondia a visita das 23h que ninguém fechou, ou a saída não registrada. */}
          {v.visitaAberta && v.foraDoCombinado
            ? <span className="pill c-warn">na casa desde {hora(v.visitaAberta.entrouEm)}, fora do combinado agora</span>
            : v.visitaAberta
            ? <span className="pill c-info">na casa desde {hora(v.visitaAberta.entrouEm)}</span>
            : v.foraDoCombinado
              ? <span className="pill c-warn">fora do combinado</span>
              : <span className="pill c-ok">pode entrar agora</span>}
        </div>
        <dl className="visitante-dados">
          <dt>Vínculo</dt><dd>{v.vinculoRotulo} de {v.acolhido}</dd>
          {v.nomeSocial && <><dt>No documento</dt><dd>{v.nome}</dd></>}
          <dt>Documento</dt>
          <dd>
            {inteiro?.cpf ? `CPF ${inteiro.cpf}` : v.cpf ? `CPF ${v.cpf}` : 'CPF não cadastrado'}
            {inteiro?.rg ? ` · RG ${inteiro.rg}` : v.rg ? ` · RG ${v.rg}` : ''}
            {podeVerCpf && (v.cpf || v.rg) && !inteiro && (
              <button type="button" className="btn sm ghost ver-cpf" onClick={verCpf}
                      aria-label={`Ver o documento inteiro de ${nome}`}>
                Ver o documento
              </button>
            )}
            {inteiro && (
              <button type="button" className="btn sm ghost ver-cpf" onClick={esconderCpf}
                      aria-label={`Fechar o documento de ${nome}`}>
                Fechar o documento
              </button>
            )}
            {inteiro && <small className="mutetxt ver-cpf-nota">A abertura ficou registrada com o seu nome.</small>}
            {erroCpf && <small className="ver-cpf-nota erro" role="alert">{erroCpf}</small>}
          </dd>
          <dt>Quando pode vir</dt>
          <dd>
            {v.dias ? `${v.dias}, das ${v.de} às ${v.ate}` : 'Sem dia combinado'}
            {v.validoAte ? ` · até ${dataBR(v.validoAte)}` : ''}
          </dd>
          {v.observacao && <><dt>Atenção</dt><dd>{v.observacao}</dd></>}
        </dl>
        {v.foraDoCombinado && !v.visitaAberta && (
          <div className="notice c-warn visitante-aviso">{v.foraDoCombinado}</div>
        )}
        {!v.temFoto && !foto && (
          <div className="mutetxt">Sem foto: peça um documento COM FOTO antes de deixar entrar.</div>
        )}
        <div className="visitante-acoes">{children}</div>
      </div>
    </li>
  );
}

/**
 * ANEXAR A FOTO 3×4 — da técnica e da coordenação (decisão de 27/09). A câmera
 * do celular abre direto (`capture`), e a foto passa pela prévia antes de sair
 * do aparelho: a foto errada aqui é a pessoa errada entrando.
 */
function FolhaFotoDoVisitante({ v, onFechar, onFeito }: {
  v: Visitante; onFechar: () => void; onFeito: (msg: string) => void;
}) {
  const [arquivo, setArquivo] = useState<Escolhido | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const nome = v.nomeSocial || v.nome;
  async function enviar() {
    if (!arquivo) return;
    setErro(''); setOcupado(true);
    try {
      const r = await api<{ aviso?: string }>(`/people/contacts/${v.contatoId}/photo`, {
        method: 'POST', body: JSON.stringify({ conteudo: arquivo.dataUrl }) });
      onFeito(`${nome}: ${r?.aviso ?? 'Foto guardada.'}`);
    } catch (e) { setErro(erroDe(e, 'Não foi possível guardar a foto.')); }
    finally { setOcupado(false); }
  }
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-foto-anexar"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-foto-anexar">Foto 3×4 de {nome}</h3>
        <p className="mutetxt">Rosto de frente, sem boné nem óculos escuros. É esta foto que o portão
          confere com o documento, e ela sai na folha impressa da guarita.</p>
        {/* Câmera, galeria ou arquivo (fase 165): o pedido de 25/09 quer a foto da
            galeria do celular, e o `capture` sozinho abria só a câmera. */}
        <EscolherAnexo id="foto-vis" arquivo={arquivo} onEscolher={setArquivo}
          aceita="image/jpeg,image/png" maximoMb={4}
          pergunta={<>É {nome}? A foto fica guardada com o seu nome e a hora.</>} />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!arquivo || ocupado} onClick={enviar}>Guardar a foto</button>
        </div>
      </div>
    </div>
  );
}

/**
 * OS ACOLHIDOS NO PORTÃO (fase 207, pedido de 12/10).
 *
 * A portaria vê as crianças da casa, o que vale para cada uma (sai sem
 * acompanhante, só com acompanhante, não pode sair sem acompanhante), quem
 * decidiu e desde quando. O motivo não chega aqui: é da equipe. E registra a
 * saída e a volta. Sem acompanhante, o servidor só aceita quem a equipe
 * autorizou; para os outros, o botão nem aparece.
 */
interface AcolhidoNoPortao {
  personId: string; nome: string; situacao: string | null; rotulo: string;
  podeSairSozinho: boolean; onde: string | null; desde: string | null;
  quemDecidiu: string | null; foraDaCasa: boolean;
  saida: { id: string; saiuEm: string; sozinho: boolean; comQuem: string | null;
           destino: string | null; voltaPrevista: string | null; passouDaHora: boolean } | null;
}
const TOM_DA_SAIDA: Record<string, string> = { liberada: 'c-ok', acompanhada: 'c-info', suspensa: 'c-warn' };

function AcolhidosNoPortao({ houseId }: { houseId: string }) {
  const [lista, setLista] = useState<AcolhidoNoPortao[] | null>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [busca, setBusca] = useState('');
  const [saindo, setSaindo] = useState<AcolhidoNoPortao | null>(null);
  const [voltando, setVoltando] = useState<AcolhidoNoPortao | null>(null);
  const [volta, setVolta] = useState(0);

  useEffect(() => {
    setErro('');
    api<AcolhidoNoPortao[]>(`/people/portaria/acolhidos?houseId=${houseId}`)
      .then(setLista)
      .catch((e) => setErro(erroDe(e, 'Não foi possível abrir a lista das crianças.')));
  }, [houseId, volta]);
  const recarregar = (msg: string) => { setAviso(msg); setVolta((n) => n + 1); };

  async function voltouAgora(a: AcolhidoNoPortao) {
    setErro(''); setAviso('');
    try {
      const r = await api<{ aviso: string }>(`/people/portaria/saidas/${a.saida!.id}/volta`, {
        method: 'POST', body: JSON.stringify({}) });
      recarregar(`${a.nome}: ${r.aviso}`);
    } catch (e) { setErro(erroDe(e, 'Não foi possível registrar a volta.')); }
  }

  const sem = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const todos = lista ?? [];
  const fora = todos.filter((a) => a.saida);
  const achados = busca.trim() ? todos.filter((a) => sem(a.nome).includes(sem(busca.trim()))) : todos;

  return (
    <>
      <p className="mutetxt">
        O que vale para cada criança sair, e quem decidiu. Registre a saída e a volta. Quem não
        pode sair sem acompanhante, ou ainda não tem decisão da equipe, só sai com alguém da equipe
        ou com quem a equipe indicou.
      </p>
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {aviso && <div className="notice c-ok" role="status">{aviso}</div>}

      <div className="eyebrow">Fora da casa agora{lista ? ` · ${fora.length}` : ''}</div>
      {lista && fora.length === 0 && <p className="mutetxt">Nenhuma criança fora pelo portão agora.</p>}
      <ul className="saidas-do-portao">
        {fora.map((a) => (
          <li key={a.personId} className="card stack">
            <div className="row">
              <Avatar nome={a.nome} temFoto={false} tamanho={40} />
              <b className="ff grow">{a.nome}</b>
              {a.saida!.passouDaHora && <span className="pill c-warn">passou da hora combinada</span>}
            </div>
            <div className="mutetxt">
              Saiu às {hora(a.saida!.saiuEm)}
              {a.saida!.sozinho ? ' sem acompanhante' : a.saida!.comQuem ? `, com ${a.saida!.comQuem}` : ''}
              {a.saida!.destino ? `, para ${a.saida!.destino}` : ''}
              {a.saida!.voltaPrevista ? `. Combinou voltar às ${hora(a.saida!.voltaPrevista)}` : ''}.
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn grow" onClick={() => voltouAgora(a)}>Voltou agora</button>
              <button className="btn sec grow" onClick={() => setVoltando(a)}>Voltou mais cedo</button>
            </div>
          </li>
        ))}
      </ul>

      <label className="f" htmlFor="port-acolhido">
        Quem está saindo? <small>— procure pelo nome</small>
      </label>
      <input id="port-acolhido" type="search" className="busca-grande" value={busca}
             onChange={(e) => setBusca(e.target.value)} placeholder="Ex.: Kauã" />

      <div className="eyebrow">As crianças da casa{lista ? ` · ${todos.length}` : ''}</div>
      <ul className="saidas-do-portao">
        {achados.map((a) => (
          <li key={a.personId} className="card stack">
            <div className="row">
              <Avatar nome={a.nome} temFoto={false} tamanho={40} />
              <b className="ff grow">{a.nome}</b>
              <span className={`pill ${a.situacao ? TOM_DA_SAIDA[a.situacao] ?? 'c-mute' : 'c-mute'}`}>{a.rotulo}</span>
            </div>
            {a.situacao && (
              <div className="mutetxt">
                Desde {a.desde ? new Date(a.desde).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : 'hoje'}
                {a.quemDecidiu ? `, decidido por ${a.quemDecidiu}` : ''}.
                {a.onde ? ` Pode ir a: ${a.onde.replace(/\.$/, '')}.` : ''}
              </div>
            )}
            {a.foraDaCasa && <div className="mutetxt">Hoje não está na casa.</div>}
            {!a.saida && !a.foraDaCasa && (
              <button className="btn sec block" onClick={() => setSaindo(a)}>
                Registrar a saída de {a.nome}
              </button>
            )}
          </li>
        ))}
      </ul>

      {saindo && (
        <FolhaDaSaida a={saindo} onFechar={() => setSaindo(null)}
                      onFeito={(msg) => { setSaindo(null); recarregar(msg); }} />
      )}
      {voltando && (
        <FolhaDaVolta a={voltando} onFechar={() => setVoltando(null)}
                      onFeito={(msg) => { setVoltando(null); recarregar(msg); }} />
      )}
    </>
  );
}

function FolhaDaSaida({ a, onFechar, onFeito }: {
  a: AcolhidoNoPortao; onFechar: () => void; onFeito: (msg: string) => void;
}) {
  const [sozinho, setSozinho] = useState(a.podeSairSozinho);
  const [comQuem, setComQuem] = useState('');
  const [destino, setDestino] = useState('');
  const [voltaAs, setVoltaAs] = useState('');
  const [nota, setNota] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const pode = sozinho || comQuem.trim().length >= 3;

  async function enviar() {
    setErro(''); setOcupado(true);
    try {
      const r = await api<{ aviso: string }>('/people/portaria/saidas', {
        method: 'POST',
        body: JSON.stringify({ personId: a.personId, sozinho, comQuem: sozinho ? undefined : comQuem.trim(),
          destino: destino.trim() || undefined, volta: voltaAs || undefined, nota: nota.trim() || undefined }),
      });
      onFeito(`${a.nome}: ${r.aviso}`);
    } catch (e) { setErro(erroDe(e, 'Não foi possível registrar a saída.')); }
    finally { setOcupado(false); }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-saida-ac"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-saida-ac">Saída de {a.nome}</h3>
        <p className="mutetxt">A hora é a de agora. {a.rotulo[0].toUpperCase() + a.rotulo.slice(1)}.</p>
        {a.podeSairSozinho ? (
          <div className="filtros" role="radiogroup" aria-label="Como sai">
            <button role="radio" aria-checked={sozinho} className={sozinho ? 'on' : ''}
                    onClick={() => setSozinho(true)}>Sem acompanhante</button>
            <button role="radio" aria-checked={!sozinho} className={!sozinho ? 'on' : ''}
                    onClick={() => setSozinho(false)}>Com acompanhante</button>
          </div>
        ) : (
          <div className="notice c-info">
            {a.nome} só sai com acompanhante. Se for preciso sair sem, chame o líder do plantão.
          </div>
        )}
        {!sozinho && (
          <>
            <label className="f" htmlFor="sai-com">Com quem vai</label>
            <input id="sai-com" value={comQuem} onChange={(e) => setComQuem(e.target.value)}
                   placeholder="Ex.: educadora Tainá" />
          </>
        )}
        <label className="f" htmlFor="sai-dest">Para onde <small>— opcional</small></label>
        <input id="sai-dest" value={destino} onChange={(e) => setDestino(e.target.value)}
               placeholder="Ex.: escola, curso, consulta" />
        <label className="f" htmlFor="sai-volta">Volta combinada <small>— opcional</small></label>
        <input id="sai-volta" type="time" value={voltaAs} onChange={(e) => setVoltaAs(e.target.value)} />
        <label className="f" htmlFor="sai-nota">Observação <small>— opcional</small></label>
        <input id="sai-nota" value={nota} onChange={(e) => setNota(e.target.value)} />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode || ocupado} onClick={enviar}>Registrar saída</button>
        </div>
      </div>
    </div>
  );
}

function FolhaDaVolta({ a, onFechar, onFeito }: {
  a: AcolhidoNoPortao; onFechar: () => void; onFeito: (msg: string) => void;
}) {
  const [quando, setQuando] = useState(paraCampo(new Date().toISOString()));
  const [nota, setNota] = useState('');
  const [erro, setErro] = useState('');

  async function enviar() {
    setErro('');
    try {
      const r = await api<{ aviso: string }>(`/people/portaria/saidas/${a.saida!.id}/volta`, {
        method: 'POST', body: JSON.stringify({ voltouEm: doCampo(quando), nota: nota.trim() || undefined }),
      });
      onFeito(`${a.nome}: ${r.aviso}`);
    } catch (e) { setErro(erroDe(e, 'Não foi possível registrar a volta.')); }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-volta-ac"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-volta-ac">A volta de {a.nome}</h3>
        <p className="mutetxt">Saiu às {hora(a.saida!.saiuEm)}. Diga a hora em que voltou; se foi há mais de
          quinze minutos, escreva o que houve.</p>
        <label className="f" htmlFor="volta-qd">Voltou</label>
        <input id="volta-qd" type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)} />
        <label className="f" htmlFor="volta-nota">O que houve</label>
        <textarea id="volta-nota" rows={2} value={nota} onChange={(e) => setNota(e.target.value)}
                  placeholder="Ex.: voltou às 15h com a líder; registrei agora." />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" onClick={enviar}>Registrar a volta</button>
        </div>
      </div>
    </div>
  );
}
