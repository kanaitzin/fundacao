import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { FolhaDocumento } from '../documentos';
import type { ArquivoGerado } from '../documentos';
import type { DocumentoWord } from '../docx';
import { Icone } from '../icones';
import { Explica } from '../explica';
import { quantos } from '../../../backend/src/kernel/common/quantos';

/**
 * O PAINEL DAS UNIDADES (§18.1–§18.3).
 *
 * Duas rotas existiam desde a fase 6 e nunca tiveram tela: `GET /reports/panel`
 * e `GET /reports/house-monthly`. A coordenação respondia "quantos estão na
 * casa?" e "quantas ATAs fecharam em agosto?" abrindo tela por tela, ou
 * perguntando a alguém.
 *
 * TRÊS COISAS QUE ESTA TELA FAZ DE PROPÓSITO:
 *
 *  * **não ordena por número, nunca.** Os cartões saem na ordem do código da
 *    casa, como o servidor os devolve. Uma lista ordenada por ocorrências vira,
 *    em três meses, cobrança sobre a equipe que REGISTRA mais — e o efeito
 *    disso é registrar menos. Isso é o §3.3, e é a razão de não haver aqui
 *    nenhum "maior", "menor" ou destaque de topo;
 *  * **número não vira cor de julgamento.** A única tarja de alerta é a
 *    ocupação acima do limite, que é um fato operacional com consequência
 *    imediata — falta cama. O resto é texto;
 *  * **ausência de registro não é fato.** Um mês sem ocorrência registrada não
 *    é um mês bom nem ruim; a folha escreve isso por extenso, para que ninguém
 *    leia o zero como elogio nem como suspeita.
 *
 * E nada aqui conta por pessoa: não existe "quantos registros a Fulana fez".
 */

interface Cartao {
  id: string; codigo: string; nome: string;
  ocupacao: { ativos: number; limite: number; acimaDoLimite: boolean };
  entradas30d: number;
  transferenciasAguardando: number | null;
  acompanhamentosAbertos: number | null;
  arquivoComFalha: number | null;
}

/**
 * Uma mudança do limite da unidade.
 *
 * `POST /houses/:id/capacity` e `GET /houses/:id/capacity-history` existiam
 * desde a fase 1 sem tela nenhuma: as oito casas nasceram com 20, que é o
 * número praticado, e não havia por onde mudar. A tarja "acima do limite" na
 * admissão apontava para um teto que ninguém conseguia corrigir quando a
 * unidade de fato passava a operar com outro.
 *
 * Mudar exige motivo escrito, e a mudança não some: um dia alguém vai precisar
 * explicar, numa inspeção ou numa audiência, por que aquela casa passou a
 * receber 22 — e a resposta não pode ser "não sei, já estava assim".
 */
interface MudancaDeLimite {
  de: number; para: number; motivo: string; autor: string; em: string;
}

interface Mensal {
  mes: string;
  ocupacao: { ativosHoje: number };
  fluxo: { entradas: number; saidas: number };
  'ocorrências': number | null;
  acompanhamentos: { aprovados: number | null; abertos: number | null };
  atasFechadas: number | null;
  documentosArquivados: number | null;
  /* O apoio alimentar do mês. PORÇÕES, não pedidos. */
  porcoesDeLanche: number | null;
  cestasBasicas: number | null;
  nota: string;
}

/** O mês corrente na instituição, não no relógio de quem abriu a tela. */
const mesDaInstituicao = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit',
}).format(new Date()).slice(0, 7);

/** Uma data com hora, para ler numa linha de histórico. */
const quandoDia = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('pt-BR',
    { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
      timeZone: 'America/Sao_Paulo' });
};

const mesPorExtenso = (mes: string) => {
  const d = new Date(`${mes}-01T12:00:00`);
  return Number.isNaN(d.getTime()) ? mes
    : d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
};

/** Um número que pode não existir. `null` = o módulo dono da conta saiu. */
function Conta({ rotulo, valor, ausente }: {
  rotulo: string; valor: number | null; ausente?: string;
}) {
  if (valor === null) {
    return (
      <li>
        <b className="ff">{rotulo}</b>
        <div className="mutetxt">{ausente ?? 'Este módulo não está instalado nesta versão.'}</div>
      </li>
    );
  }
  return (
    <li className={`row${valor === 0 ? ' zero' : ''}`}>
      <span className="grow">{rotulo}</span>
      <b className="ff">{valor}</b>
    </li>
  );
}

export function Painel({ houseId, casaLabel, papel }: {
  houseId: string; casaLabel: string; papel: string;
}) {
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  /* Chegaram as unidades (fase 260): antes disso, nem zero unidades nem nenhuma. */
  const [carregou, setCarregou] = useState(false);
  const [mes, setMes] = useState(mesDaInstituicao());
  const [aberta, setAberta] = useState<Cartao | null>(null);
  const [mensal, setMensal] = useState<Mensal | null>(null);
  const [erro, setErro] = useState('');
  const [erroMes, setErroMes] = useState('');
  const [aviso, setAviso] = useState('');
  /** Alterar o limite da unidade (§ capacidade) e o histórico das mudanças. */
  const [mudandoLimite, setMudandoLimite] = useState(false);
  const [limites, setLimites] = useState<MudancaDeLimite[]>([]);
  /** A folha do trabalho social desta casa, quando pedida. */
  const [documento, setDocumento] = useState<DocumentoWord | null>(null);

  /* Quem altera o limite da unidade — a mesma lista de `HousesService.
     setCapacity`. Esconder o botão é gentileza; o servidor recusa por baixo. */
  const alteraLimite = ['coordenador', 'gestor_geral'].includes(papel);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      const lista = await api<Cartao[]>('/reports/panel');
      setCartoes(lista); setCarregou(true);
      // Quem alcança uma casa só não deveria ter de escolher qual abrir.
      setAberta((atual) => {
        const alvo = atual
          ? lista.find((c) => c.id === atual.id) ?? null
          : lista.find((c) => c.id === houseId) ?? lista[0] ?? null;
        return alvo;
      });
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível abrir o painel.');
    }
  }, [houseId]);

  useEffect(() => { carregar(); }, [carregar]);

  useEffect(() => {
    if (!aberta) return;
    // O histórico do limite não trava o painel: falhar aqui só o esconde.
    api<MudancaDeLimite[]>(`/houses/${aberta.id}/capacity-history`)
      .then(setLimites).catch(() => setLimites([]));
  }, [aberta]);

  useEffect(() => {
    if (!aberta) return;
    (async () => {
      setErroMes(''); setMensal(null);
      try {
        setMensal(await api<Mensal>(
          `/reports/house-monthly?houseId=${aberta.id}&mes=${mes}`));
      } catch (e) {
        setErroMes(e instanceof Error ? e.message : 'Não foi possível abrir o quadro do mês.');
      }
    })();
  }, [aberta, mes]);

  if (erro) return <div className="notice c-crit" role="alert">{erro}</div>;

  return (
    <>
      <div className="diahead">
        <div>
          <h2>Painel das unidades</h2>
          <div className="mutetxt">{casaLabel}</div>
        </div>
      </div>

      <Explica className="notice c-info" resumo={<>As unidades aparecem <b>na ordem do código</b>, sempre.</>}>
        As unidades aparecem <b>na ordem do código</b>, sempre. Nenhuma lista aqui é ordenada
        por número.
      </Explica>

      {/*
        * O RELATÓRIO DO TRABALHO DESTA CASA.
        *
        * A coordenação responde por estas vinte crianças e é quem vai à reunião
        * de rede e à audiência concentrada — o documento sobre o trabalho que
        * ela mesma fez é dela. A visão das oito continua sendo do Gestor Geral,
        * e por isso o botão manda a casa atual, e só ela.
        */}
      <div className="acoes">
        <button className="btn sm sec" onClick={async () => {
          setErro('');
          try {
            setDocumento(await api<DocumentoWord>(`/impacto/folha?houseId=${houseId}`));
          } catch (e) {
            setErro(e instanceof Error ? e.message : 'Não foi possível montar o relatório.');
          }
        }}><Icone nome="impacto" /> Relatório do trabalho desta casa</button>
      </div>

      {aviso && <div className="notice c-ok" role="status">{aviso}</div>}

      {carregou && cartoes.length > 0 && <QuadroDeAgora cartoes={cartoes} />}
      {carregou && cartoes.length > 1 && (
        <OcupacaoDasUnidades cartoes={cartoes} aberta={aberta?.id ?? null}
                             onAbrir={(c) => setAberta(c)} />
      )}

      <div className="eyebrow">Agora{carregou ? ` · ${quantos(cartoes.length, 'unidade', 'unidades')} no seu alcance` : ''}</div>
      <div className="unidades-grade">
        {carregou && cartoes.length === 0 && (
          <p className="mutetxt">Nenhuma unidade no seu alcance.</p>
        )}
        {cartoes.map((c) => (
          <article className={`card stack unidade${aberta?.id === c.id ? ' raise aberta' : ''}`} key={c.id}>
            <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              {/* O selo com o código da casa (fase 200), na cor neutra da marca. */}
              <span className="casa-selo" aria-hidden="true">{c.codigo}</span>
              <div className="grow" style={{ minWidth: 0 }}>
                <b className="ff">{c.codigo} · {c.nome}</b>
                <div className="mutetxt">
                  {c.ocupacao.ativos} de {c.ocupacao.limite} acolhidos ·
                  {' '}{quantos(c.entradas30d, 'entrada', 'entradas')} em 30 dias
                </div>
              </div>
              {/* O mês já aberto fecha no mesmo botão (fase 276): o "Aberta" não fazia nada ao toque. */}
              <button className="btn sm ghost" aria-expanded={aberta?.id === c.id}
                      onClick={() => setAberta(aberta?.id === c.id ? null : c)}>
                {aberta?.id === c.id ? 'Fechar o mês' : 'Abrir o mês'}
              </button>
            </div>
            {/*
              * A OCUPAÇÃO CONTRA O PRÓPRIO LIMITE (fase 200). Cada barra mede a
              * casa contra as vagas DELA, e as casas seguem na ordem do código:
              * é a pergunta "ainda cabe alguém?", não uma comparação. A barra é
              * enfeite do número escrito na linha de cima.
              */}
            <div className="ocupacao" aria-hidden="true">
              <span style={{ width: `${Math.min(100, Math.round(
                (c.ocupacao.ativos / Math.max(1, c.ocupacao.limite)) * 100))}%` }} />
            </div>

            {/* A única tarja: falta cama hoje. É fato operacional, não juízo. */}
            {c.ocupacao.acimaDoLimite && (
              <div className="notice c-warn" role="status">
                Acima do limite da unidade. A admissão acima do teto é decisão registrada, com
                justificativa — e continua sendo um problema de vaga, não da equipe.
              </div>
            )}

            <ul className="lista contas">
              <Conta rotulo="Transferências aguardando decisão"
                     valor={c.transferenciasAguardando} />
              <Conta rotulo="Acompanhamentos em aberto" valor={c.acompanhamentosAbertos} />
              <Conta rotulo="Cópias que falharam no arquivo" valor={c.arquivoComFalha} />
            </ul>
          </article>
        ))}
      </div>

      {aberta && (
        <>
          {/*
            * O LIMITE DA UNIDADE.
            *
            * Fica aqui, colado na ocupação, porque é a mesma pergunta: "cabem
            * quantos, e por quê?". As oito casas nasceram com 20 e não havia
            * por onde mudar — a tarja "acima do limite" apontava para um teto
            * que ninguém conseguia corrigir quando a casa passava a operar
            * com outro.
            */}
          <div className="eyebrow" style={{ marginTop: 16 }}>
            O limite de {aberta.codigo}
          </div>
          <div className="card stack">
            <div className="row">
              <div className="grow">
                <b className="ff">{aberta.ocupacao.limite} vagas</b>
                <div className="mutetxt">
                  {quantos(aberta.ocupacao.ativos, 'acolhido', 'acolhidos')} hoje ·
                  {' '}{quantos(Math.max(0, aberta.ocupacao.limite - aberta.ocupacao.ativos), 'vaga', 'vagas')}
                </div>
              </div>
              {alteraLimite && (
                <button className="btn sec sm" onClick={() => setMudandoLimite(true)}>
                  Alterar o limite
                </button>
              )}
            </div>

            {limites.length > 0 && (
              <>
                <div className="eyebrow" style={{ marginTop: 4 }}>
                  Mudanças do limite · {limites.length}
                </div>
                <ul className="lista">
                  {limites.map((m, i) => (
                    <li key={i}>
                      <b className="ff">de {m.de} para {m.para}</b>
                      <div className="mutetxt">{m.motivo}</div>
                      <div className="mutetxt">{m.autor} · {quandoDia(m.em)}</div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="eyebrow" style={{ marginTop: 16 }}>
            O mês de {aberta.codigo}
          </div>
          <div className="card stack">
            <label className="f" htmlFor="painel-mes">Mês</label>
            <input id="painel-mes" type="month" value={mes}
                   onChange={(e) => setMes(e.target.value)} />

            {erroMes && <div className="notice c-crit" role="alert">{erroMes}</div>}

            {!mensal && !erroMes && <p className="mutetxt">Abrindo {mesPorExtenso(mes)}…</p>}

            {mensal && (
              <>
                <b className="ff">{mesPorExtenso(mensal.mes)}</b>
                <ul className="lista contas">
                  <li className="row">
                    <span className="grow">Acolhidos na casa hoje</span>
                    <b className="ff">{mensal.ocupacao.ativosHoje}</b>
                  </li>
                  <li className="row">
                    <span className="grow">Entradas no mês</span>
                    <b className="ff">{mensal.fluxo.entradas}</b>
                  </li>
                  <li className="row">
                    <span className="grow">Saídas no mês</span>
                    <b className="ff">{mensal.fluxo.saidas}</b>
                  </li>
                  <Conta rotulo="Ocorrências registradas" valor={mensal['ocorrências']} />
                  <Conta rotulo="Acompanhamentos aprovados"
                         valor={mensal.acompanhamentos.aprovados} />
                  <Conta rotulo="Acompanhamentos em aberto"
                         valor={mensal.acompanhamentos.abertos} />
                  <Conta rotulo="ATAs fechadas" valor={mensal.atasFechadas} />
                  <Conta rotulo="Documentos arquivados" valor={mensal.documentosArquivados} />
                  {/*
                    * O APOIO ALIMENTAR.
                    *
                    * "Porções de lanche" e não "pedidos": vinte lanches para a
                    * saída do grupo é UM pedido e VINTE porções, e a casa que
                    * leva as crianças ao parque pareceria pedir menos que a que
                    * pede um lanche por dia.
                    */}
                  <Conta rotulo="Porções de lanche" valor={mensal.porcoesDeLanche} />
                  <Conta rotulo="Cestas básicas" valor={mensal.cestasBasicas} />
                </ul>
                <Explica style={{ margin: 0 }}>{mensal.nota}</Explica>
              </>
            )}
          </div>
        </>
      )}

      {aberta && <SeisMeses casa={aberta} ate={mes} />}

      {mudandoLimite && aberta && (
        <FolhaLimite
          unidade={aberta}
          onFechar={() => setMudandoLimite(false)}
          onAlterar={async (capacidade, motivo) => {
            setErro(''); setAviso('');
            try {
              const r = await api<{ aviso?: string }>(`/houses/${aberta.id}/capacity`, {
                method: 'POST', body: JSON.stringify({ capacidade, motivo }) });
              setMudandoLimite(false);
              setAviso(r?.aviso ?? 'Limite alterado.');
              await carregar();
              setLimites(await api<MudancaDeLimite[]>(
                `/houses/${aberta.id}/capacity-history`).catch(() => limites));
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível alterar o limite.');
            }
          }} />
      )}
      {documento && (
        <FolhaDocumento doc={documento} onFechar={() => setDocumento(null)}
                        exportar={(finalidade) => api<ArquivoGerado>('/impacto/export', {
                          method: 'POST', body: JSON.stringify({ houseId, finalidade }),
                        })} />
      )}
    </>
  );
}

/**
 * A FOLHA DO LIMITE.
 *
 * O motivo é obrigatório, com mínimo, e a folha diz por quê: o limite da
 * unidade não é preferência de quem coordena — é o que a instituição pactuou,
 * e é a ele que a tarja "acima do limite" se refere na hora de admitir uma
 * criança às 23h. Mudá-lo sem uma linha escrita transformaria a próxima
 * pergunta ("por que esta casa recebe 22?") numa que ninguém sabe responder.
 *
 * A folha também mostra a ocupação de hoje ao lado do campo, porque baixar o
 * limite abaixo de quem já está na casa é o erro fácil daqui — e ele não
 * expulsa ninguém: só faz a unidade nascer, no dia seguinte, acima do teto.
 */
function FolhaLimite({ unidade, onFechar, onAlterar }: {
  unidade: Cartao; onFechar: () => void;
  onAlterar: (capacidade: number, motivo: string) => void;
}) {
  const [valor, setValor] = useState(String(unidade.ocupacao.limite));
  const [motivo, setMotivo] = useState('');
  const n = Number(valor);
  const valido = Number.isInteger(n) && n >= 1 && n <= 60;
  const mudou = valido && n !== unidade.ocupacao.limite;
  const abaixoDoQueTem = valido && n < unidade.ocupacao.ativos;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-lim"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-lim">Limite de {unidade.codigo}</h3>
        <div className="notice c-info">
          O limite é o que a instituição pactuou para esta unidade, e é a ele que a tarja
          <b> acima do limite</b> se refere quando alguém admite uma criança às 23h. A mudança
          fica registrada com o seu nome, a data e o motivo — e <b>não apaga</b> a anterior.
        </div>

        <label className="f" htmlFor="lim-n">
          Novo limite <small>— hoje são {unidade.ocupacao.limite}, com {quantos(unidade.ocupacao.ativos, 'acolhido', 'acolhidos')} na casa</small>
        </label>
        <input id="lim-n" type="number" min={1} max={60} value={valor}
               onChange={(e) => setValor(e.target.value)} />

        {!valido && valor !== '' && (
          <div className="notice c-warn" role="status">O limite precisa estar entre 1 e 60.</div>
        )}
        {abaixoDoQueTem && (
          <div className="notice c-warn" role="status">
            Este limite é menor do que o número de acolhidos que já estão na casa. Ninguém sai
            por causa disso — a unidade apenas passa a constar <b>acima do limite</b> até que
            alguém saia.
          </div>
        )}

        <label className="f" htmlFor="lim-mot">
          Por que o limite está mudando <small>— pelo menos 15 caracteres</small>
        </label>
        <textarea id="lim-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: reforma do segundo andar concluída em agosto; dois quartos voltaram a ser usados, conforme vistoria da Fundação." />

        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!mudou || motivo.trim().length < 15}
                  onClick={() => onAlterar(n, motivo.trim())}>
            Alterar, com este motivo
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  O QUADRO DO PAINEL (fase 359, pedido de 06/12: telas com cara de    */
/*  painel). Três peças, todas sobre os números que a tela já lia:      */
/*  o agora das unidades no alcance, a ocupação de cada uma contra o    */
/*  próprio limite e os seis meses da casa aberta. As regras de sempre  */
/*  continuam: nada por criança, as casas na ordem do código, e cor de  */
/*  estado só para o que precisa de alguém (falta cama, cópia falhou).  */
/* ------------------------------------------------------------------ */

const somaOuNada = (valores: (number | null)[]) =>
  valores.every((v) => v === null) ? null : valores.reduce<number>((n, v) => n + (v ?? 0), 0);

function Ficha({ rotulo, valor, detalhe, estado }: {
  rotulo: string; valor: number; detalhe?: string; estado?: 'atencao';
}) {
  return (
    <div className={`quadro-ficha${estado ? ' atencao' : ''}`}>
      <div className="quadro-rotulo">{rotulo}</div>
      <div className="quadro-valor">{valor}</div>
      {estado === 'atencao' && (
        <div className="quadro-estado"><Icone nome="alerta" /> Pede atenção</div>
      )}
      {detalhe && <div className="quadro-detalhe">{detalhe}</div>}
    </div>
  );
}

function QuadroDeAgora({ cartoes }: { cartoes: Cartao[] }) {
  const ativos = cartoes.reduce((n, c) => n + c.ocupacao.ativos, 0);
  const limite = cartoes.reduce((n, c) => n + c.ocupacao.limite, 0);
  const livres = cartoes.reduce((n, c) => n + Math.max(0, c.ocupacao.limite - c.ocupacao.ativos), 0);
  const entradas = cartoes.reduce((n, c) => n + c.entradas30d, 0);
  const transf = somaOuNada(cartoes.map((c) => c.transferenciasAguardando));
  const acomp = somaOuNada(cartoes.map((c) => c.acompanhamentosAbertos));
  const falhas = somaOuNada(cartoes.map((c) => c.arquivoComFalha));
  const acima = cartoes.filter((c) => c.ocupacao.acimaDoLimite).length;
  return (
    <section className="quadro" aria-label="As unidades agora">
      <div className="quadro-heroi">
        <div className="quadro-rotulo">
          Acolhidos agora{cartoes.length > 1 ? `, nas ${cartoes.length} unidades` : ''}
        </div>
        <div className="quadro-numero">{ativos}</div>
        <div className="quadro-detalhe">
          de {quantos(limite, 'vaga', 'vagas')} · {quantos(livres, 'vaga livre', 'vagas livres')}
        </div>
        <div className="medidor" aria-hidden="true">
          <span style={{ width: `${Math.min(100, Math.round((ativos / Math.max(1, limite)) * 100))}%` }} />
        </div>
        {acima > 0 && (
          <div className="quadro-estado"><Icone nome="alerta" /> {quantos(acima, 'unidade acima do limite', 'unidades acima do limite')}</div>
        )}
      </div>
      <div className="quadro-fichas">
        <Ficha rotulo="Entradas em 30 dias" valor={entradas} />
        {transf !== null && <Ficha rotulo="Transferências aguardando decisão" valor={transf} />}
        {acomp !== null && <Ficha rotulo="Acompanhamentos em aberto" valor={acomp} />}
        {falhas !== null && (
          <Ficha rotulo="Cópias que falharam no arquivo" valor={falhas}
                 estado={falhas > 0 ? 'atencao' : undefined} />
        )}
      </div>
    </section>
  );
}

/**
 * A OCUPAÇÃO DE CADA UNIDADE, em barras. Uma barra por casa, na ordem do código
 * (o servidor já devolve assim), cada uma medida contra as vagas DELA: a pergunta é
 * "ainda cabe alguém?", nunca qual casa tem mais. A tabela tem os mesmos números.
 */
function OcupacaoDasUnidades({ cartoes, aberta, onAbrir }: {
  cartoes: Cartao[]; aberta: string | null; onAbrir: (c: Cartao) => void;
}) {
  const [tabela, setTabela] = useState(false);
  return (
    <section className="card stack quadro-grafico" aria-labelledby="t-ocupacao">
      <div className="row" style={{ alignItems: 'center' }}>
        <h3 id="t-ocupacao" className="grow" style={{ margin: 0 }}>A ocupação de cada unidade</h3>
        <button className="btn sm ghost" aria-pressed={tabela} onClick={() => setTabela(!tabela)}>
          {tabela ? 'Ver as barras' : 'Ver em tabela'}
        </button>
      </div>
      <div className="mutetxt">Cada barra mede a casa contra as vagas dela. As casas seguem a ordem do código.</div>
      {tabela ? (
        <table className="quadro-tabela">
          <thead><tr><th scope="col">Unidade</th><th scope="col">Acolhidos</th><th scope="col">Vagas</th></tr></thead>
          <tbody>
            {cartoes.map((c) => (
              <tr key={c.id}><th scope="row">{c.codigo} · {c.nome}</th>
                <td>{c.ocupacao.ativos}</td><td>{c.ocupacao.limite}</td></tr>
            ))}
          </tbody>
        </table>
      ) : (
        <ul className="barras">
          {cartoes.map((c) => {
            const pct = Math.min(100, Math.round((c.ocupacao.ativos / Math.max(1, c.ocupacao.limite)) * 100));
            return (
              <li key={c.id}>
                <button className={`barra-linha${aberta === c.id ? ' aberta' : ''}`}
                        onClick={() => onAbrir(c)}
                        aria-label={`${c.codigo} · ${c.nome}: ${c.ocupacao.ativos} de ${c.ocupacao.limite} vagas${c.ocupacao.acimaDoLimite ? ', acima do limite' : ''}. Abrir o mês`}>
                  <span className="barra-nome">{c.codigo}</span>
                  <span className="barra-trilho">
                    <span className={`barra-cheia${c.ocupacao.acimaDoLimite ? ' acima' : ''}`} style={{ width: `${pct}%` }} />
                  </span>
                  <span className="barra-valor">{c.ocupacao.ativos} de {c.ocupacao.limite}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mesAntes = (mes: string, n: number) => {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 - n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

/** Colunas pequenas de uma série só: o mês escolhido cheio, os de antes mais claros. */
function Colunas({ titulo, serie }: { titulo: string; serie: { mes: string; valor: number | null }[] }) {
  const validos = serie.filter((s) => s.valor !== null) as { mes: string; valor: number }[];
  if (validos.length === 0) return null;
  const max = Math.max(1, ...validos.map((s) => s.valor));
  const W = 220; const H = 96; const base = H - 18; const passo = W / serie.length;
  const larg = Math.min(24, passo - 8);
  const ultimo = serie[serie.length - 1];
  const descricao = `${titulo}: ` + serie.map((s) =>
    `${MESES_CURTOS[Number(s.mes.slice(5, 7)) - 1]} ${s.valor ?? 'sem número'}`).join(', ');
  return (
    <figure className="quadro-colunas">
      <figcaption>
        <span className="quadro-rotulo">{titulo}</span>
        <span className="quadro-valor pequeno">{ultimo.valor ?? '—'}</span>
        <span className="quadro-detalhe">em {mesPorExtenso(ultimo.mes)}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={descricao} preserveAspectRatio="xMidYMid meet">
        <line x1="0" x2={W} y1={base + 0.5} y2={base + 0.5} className="colunas-base" />
        {serie.map((s, i) => {
          const v = s.valor ?? 0;
          const h = Math.max(v > 0 ? 3 : 0, Math.round((v / max) * (base - 14)));
          const x = i * passo + (passo - larg) / 2;
          const r = Math.min(4, h);
          const atual = i === serie.length - 1;
          const caminho = h === 0 ? '' : `M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} `
            + `H${x + larg - r} Q${x + larg},${base - h} ${x + larg},${base - h + r} V${base} Z`;
          return (
            <g key={s.mes} className="coluna">
              <title>{`${mesPorExtenso(s.mes)}: ${s.valor ?? 'sem número'}`}</title>
              <rect x={i * passo} y="0" width={passo} height={H} className="coluna-alvo" />
              {caminho && <path d={caminho} className={atual ? 'coluna-atual' : 'coluna-antes'} />}
              <text x={x + larg / 2} y={H - 4} textAnchor="middle" className="colunas-mes">
                {MESES_CURTOS[Number(s.mes.slice(5, 7)) - 1]}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/**
 * OS SEIS MESES DA CASA ABERTA: entradas, saídas e ATAs fechadas, pela mesma rota
 * do quadro do mês, um pedido por mês. A ocorrência fica fora do gráfico: uma curva
 * de ocorrências por casa vira, em três meses, cobrança sobre quem registra.
 */
function SeisMeses({ casa, ate }: { casa: Cartao; ate: string }) {
  const [meses, setMeses] = useState<(Mensal | null)[] | null>(null);
  const [tabela, setTabela] = useState(false);
  useEffect(() => {
    let vivo = true;
    setMeses(null);
    const lista = [5, 4, 3, 2, 1, 0].map((n) => mesAntes(ate, n));
    Promise.all(lista.map((m) => api<Mensal>(`/reports/house-monthly?houseId=${casa.id}&mes=${m}`)
      .catch(() => null)))
      .then((r) => { if (vivo) setMeses(r); });
    return () => { vivo = false; };
  }, [casa.id, ate]);
  const lista = [5, 4, 3, 2, 1, 0].map((n) => mesAntes(ate, n));
  if (!meses) return <p className="mutetxt">Abrindo os seis meses de {casa.codigo}…</p>;
  if (meses.every((m) => m === null)) return null;
  const serie = (f: (m: Mensal) => number | null) =>
    lista.map((mes, i) => ({ mes, valor: meses[i] ? f(meses[i]!) : null }));
  const series = [
    { titulo: 'Entradas', s: serie((m) => m.fluxo.entradas) },
    { titulo: 'Saídas', s: serie((m) => m.fluxo.saidas) },
    { titulo: 'ATAs fechadas', s: serie((m) => m.atasFechadas) },
  ];
  return (
    <section className="card stack quadro-grafico" aria-labelledby="t-seis-meses">
      <div className="row" style={{ alignItems: 'center' }}>
        <h3 id="t-seis-meses" className="grow" style={{ margin: 0 }}>Os seis meses de {casa.codigo}</h3>
        <button className="btn sm ghost" aria-pressed={tabela} onClick={() => setTabela(!tabela)}>
          {tabela ? 'Ver as colunas' : 'Ver em tabela'}
        </button>
      </div>
      {tabela ? (
        <table className="quadro-tabela">
          <thead><tr><th scope="col">Mês</th>{series.map((x) => <th scope="col" key={x.titulo}>{x.titulo}</th>)}</tr></thead>
          <tbody>
            {lista.map((mes, i) => (
              <tr key={mes}><th scope="row">{mesPorExtenso(mes)}</th>
                {series.map((x) => <td key={x.titulo}>{x.s[i].valor ?? '—'}</td>)}</tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="quadro-multiplos">
          {series.map((x) => <Colunas key={x.titulo} titulo={x.titulo} serie={x.s} />)}
        </div>
      )}
      <div className="mutetxt">Contagens de cada mês. Mês sem registro não é mês bom nem ruim.</div>
    </section>
  );
}
