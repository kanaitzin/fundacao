import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Cadastro } from './Cadastro';
import { VINCULO, FolhaDoRelato } from '../convivencias';
import { dia } from '../rotulos';
import { rotuloDoVinculo } from '../../../backend/src/modules/people/vinculo.regra';
import { Icone } from '../icones';
import { Avatar } from '../avatar';
import { Explica } from '../explica';
import { quantos } from '../../../backend/src/kernel/common/quantos';
import { AvisoQueAbre } from '../aviso-que-abre';
import { QUEM_CADASTRA, REGISTRA_SAIDA, SAIDA_ROTULO, horaCurta } from './perfil/comum';
import type { Resumo, NoAcervo, Acervo } from './perfil/comum';
import { Perfil, FolhaRetorno } from './perfil/perfil';
import { FolhaRemedios } from './perfil/familia';

/**
 * OS ACOLHIDOS DA CASA e o PERFIL (§6, §13).
 *
 * O educador abre esta tela no meio do turno, por um motivo concreto: vai dar
 * o almoço e não lembra se a criança tem restrição; vai levar à escola e
 * precisa da série; a criança se queixa de dor e ele quer saber o que a
 * Enfermagem já sabe. A tela é feita para essas perguntas, nessa ordem.
 *
 * O que a ordem diz, e por quê:
 *
 *  * **alerta essencial e restrição alimentar primeiro, sempre.** Antes do
 *    nome da escola, antes de qualquer dado estrutural. São os dois campos em
 *    que errar machuca no mesmo dia;
 *  * **o perfil é dela, e não do plantão** (fase 221). Abre na Geral, com
 *    quem ela é, a casa, o tempo de acolhimento, a escola e a família; o dia
 *    de hoje (o remédio das 20h, o almoço) se cuida no Dia e na ATA, e no
 *    perfil se consulta pelo Dia a dia;
 *  * **o motivo judicial não abre junto com o perfil.** Fica atrás de um
 *    toque, para a equipe técnica e a coordenação, e cada abertura é
 *    registrada. Ninguém precisa do processo para dar o jantar (§13.1);
 *  * **o que este papel não pode ver aparece como CONTAGEM, não some.** "3
 *    documentos em área restrita" é honesto; esconder que existem faria a
 *    equipe procurar noutro lugar.
 *
 * (fase 381) O perfil mora em ./perfil, um arquivo por aba: perfil.tsx (a tela e as abas), geral,
 * familia, saude, educacao, vivencias, dia-a-dia, judiciario, documentos, atendimentos, ficha
 * (o cadastro e a foto), evolucao e comum. Aqui fica a lista dos acolhidos e a chegada.
 */
/*
 * alcance:acolhidos — quem registra SAÍDA e RETORNO, e quem abre o acervo.
 * Conferido contra `PeopleService.discharge/readmit/acervo`. Um líder ou um
 * educador não desliga ninguém: a saída encerra episódio, cancela
 * transferências pendentes e move o perfil para o acervo.
 */
/* Quem registra a chegada de noite, pelo plantão (decisão de 28/09). A técnica,
   a coordenação e o gestor usam o cadastro completo. A mesma lista está no banco,
   em `app_chegada_provisoria` (1633). */
const REGISTRA_CHEGADA = ['educador', 'lider_diurno', 'lider_noturno_geral'];
/**
 * Uma data para ler.
 *
 * O servidor devolve umas como dia puro ("2018-05-27") e outras já com hora
 * ("2018-05-27T00:00:00.000Z"), conforme a coluna. Concatenar a hora na
 * segunda dava "Invalid Date" — e a tela mostrava isso ao lado da idade de
 * uma criança. Corta em dez caracteres e monta ao meio-dia, que é o que
 * impede o fuso de recuar um dia.
 */

interface SaidaSozinho {
  personId: string; quem: string; status: string; motivo: string;
  ate: string | null; aRevisar: boolean;
  /** Desde quando vale, quem decidiu e para onde (fase 276, avaliação de 05/11). */
  desde?: string | null; decididoPor?: string | null; onde?: string | null;
}

interface Convivencia {
  id: string; personId: string; quem: string; comQuem: string; vinculo: string;
  saiuEm: string; retornoPrevisto: string;
  avisar: boolean; atrasado: boolean; finalidade: string | null;
}

/** Quem trata do remédio que vai com a criança. */
const VE_REMEDIO = ['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'];

export function Acolhidos({ houseId, casaLabel, papel, abrir, paraALista }: {
  houseId: string; casaLabel: string; papel: string;
  /** A criança escolhida na busca do topo (fase 183). Um objeto novo a cada
      busca, para a mesma criança abrir de novo depois de fechada. */
  /** Muda quando a pessoa toca de novo em Acolhidos no menu: volta à lista (fase 204). */
  paraALista?: number;
  abrir?: { id: string } | null;
}) {
  const [lista, setLista] = useState<Resumo[]>([]);
  /* Chegou a lista (fase 260): antes disso, a tela não diz que não há acolhido. */
  const [carregou, setCarregou] = useState(false);
  const [abertoId, setAbertoId] = useState<string | null>(abrir?.id ?? null);
  useEffect(() => { if (abrir) setAbertoId(abrir.id); }, [abrir]);
  useEffect(() => { if (paraALista) { setAbertoId(null); setVendoAcervo(false); } }, [paraALista]);
  const [erro, setErro] = useState('');
  const [busca, setBusca] = useState('');
  /* Os dois cartões do alto nascem curtos (fase 316). */
  const [cadastrando, setCadastrando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [acervo, setAcervo] = useState<Acervo | null>(null);
  const [vendoAcervo, setVendoAcervo] = useState(false);
  const [retornando, setRetornando] = useState<NoAcervo | null>(null);
  /* O cadastro que achou a criança no acervo pelo CPF (fase 318) leva direto ao
     retorno dela: o acervo abre, e a folha do retorno abre sozinha nela. */
  const [retornoDe, setRetornoDe] = useState<string | null>(null);
  /* Quem está com a família (1010), e quem já devia ter voltado. */
  const [fora, setFora] = useState<Convivencia[]>([]);
  const [recebendo, setRecebendo] = useState<Convivencia | null>(null);
  const [chegando, setChegando] = useState(false);
  const [remedios, setRemedios] = useState<Convivencia | null>(null);
  /* A porta que não fecha (1300): o relato da convivência, sem prazo. */
  const [relatando, setRelatando] = useState<Convivencia | null>(null);
  /* Quem sai acompanhado ou não sai. Quem está liberado NÃO vem: a lista
     inteira todo dia vira paisagem. */
  const [observar, setObservar] = useState<SaidaSozinho[]>([]);
  const [notaRetorno, setNotaRetorno] = useState('');
  /** O que ela trouxe de casa na volta (1060). */
  const [trouxeRetorno, setTrouxeRetorno] = useState('');

  const carregar = useCallback(async () => {
    setErro('');
    try {
      setLista(await api<Resumo[]>(`/people?houseId=${houseId}`));
      /* Falhar aqui não trava a lista: os acolhidos continuam servindo. */
      setFora(await api<Convivencia[]>(`/people/family-stays?houseId=${houseId}`).catch(() => []));
      setObservar(await api<SaidaSozinho[]>(
        `/people/outing-permissions?houseId=${houseId}`).catch(() => []));
    }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível carregar os acolhidos.'); }
    finally { setCarregou(true); }
  }, [houseId]);

  useEffect(() => { carregar(); }, [carregar]);

  const carregarAcervo = useCallback(async () => {
    setErro('');
    try { setAcervo(await api<Acervo>(`/people/archive?houseId=${houseId}`)); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível abrir o acervo.'); }
  }, [houseId]);
  /* Entrar no acervo só muda o estado; a leitura vem daqui (fase 196: o botão de
     entrar tem a marca de entrada da Acolhe+AI, e o clique dele só pode mudar estado). */
  useEffect(() => { if (vendoAcervo) void carregarAcervo(); }, [vendoAcervo, carregarAcervo]);
  useEffect(() => {
    if (!retornoDe || !acervo) return;
    const quem = acervo.pessoas.find((x) => x.id === retornoDe);
    if (quem) setRetornando(quem);
    setRetornoDe(null);
  }, [retornoDe, acervo]);

  /**
   * Registrar o retorno.
   *
   * Quem recebe a criança na porta às 18h de domingo é o educador de plantão —
   * e é ele quem registra. Exigir a técnica aqui deixaria a criança marcada
   * como fora da casa a noite inteira.
   */
  async function receber(c: Convivencia) {
    setErro('');
    try {
      await api(`/people/family-stays/${c.id}/return`, {
        method: 'POST',
        body: JSON.stringify({ quando: new Date().toISOString(),
                               nota: notaRetorno.trim(), trouxe: trouxeRetorno.trim() }),
      });
      setRecebendo(null); setNotaRetorno(''); setTrouxeRetorno('');
      setAviso(`Retorno de ${c.quem} registrado.`);
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível registrar o retorno.');
    }
  }

  if (cadastrando) {
    return (
      <>
        <button className="btn sm ghost" onClick={() => setCadastrando(false)}>← Acolhidos</button>
        <Cadastro houseId={houseId} casaLabel={casaLabel}
                  onAbrirPerfil={(personId) => { setCadastrando(false); setAbertoId(personId); }}
                  onRegistrarRetorno={REGISTRA_SAIDA.includes(papel)
                    ? (personId) => { setCadastrando(false); setRetornoDe(personId); setVendoAcervo(true); }
                    : undefined}
                  onPronto={async (personId, msg) => {
                    setCadastrando(false); setAviso(msg);
                    await carregar();
                    // Abre o perfil recém-criado: é onde a equipe técnica
                    // continua o trabalho — saúde, escola, documentos.
                    setAbertoId(personId);
                  }} />
      </>
    );
  }

  if (abertoId) {
    /* A chave é a criança (fase 205): sem ela, abrir outra criança pela busca ou pela
       Acolhe+AI com o dossiê da primeira aberto mostrava direto o dossiê da segunda. */
    return <Perfil key={abertoId} personId={abertoId} houseId={houseId} papel={papel}
                   onVoltar={() => { setAbertoId(null); carregar(); }} />;
  }

  /*
   * O ACERVO HISTÓRICO (§15.2).
   *
   * Ele fica numa tela à parte, e não misturado à lista da casa, porque as
   * duas respondem perguntas diferentes: "quem está aqui agora" é a pergunta
   * do plantão, feita dezenas de vezes por dia; "quem já esteve" é a pergunta
   * de quem vai registrar um retorno. Misturar as duas põe na lista da manhã
   * nomes de crianças que já foram embora.
   */
  if (vendoAcervo) {
    return (
      <>
        <button className="btn sm ghost" onClick={() => { setVendoAcervo(false); carregar(); }}>
          ← Acolhidos
        </button>

        <div className="diahead">
          <div><h2>Acervo histórico</h2>
            <div className="mutetxt">Quem já esteve nesta casa e não está mais.</div></div>
          <div className="resumo">
            <span className="pill c-mute">{acervo?.pessoas.length ?? 0} no acervo</span>
          </div>
        </div>

        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {aviso && <div className="notice c-ok" role="status">{aviso}</div>}
        {acervo && <Explica className="notice c-info">{acervo.aviso}</Explica>}

        <ol className="pessoas">
          {(acervo?.pessoas ?? []).map((p) => (
            <li key={p.id}>
              <div className="card stack">
                <div className="row">
                  <div className="grow">
                    <b className="ff">{p.nome}</b>
                    <div className="mutetxt">
                      {p.idade} anos
                      {p.saiuEm && ` · saiu em ${dia(p.saiuEm)}`}
                      {p.episodios > 1 && ` · ${p.episodios} acolhimentos`}
                    </div>
                  </div>
                  <button data-acolhe-abre="" className="btn sm sec" onClick={() => setRetornando(p)}>
                    Registrar retorno
                  </button>
                </div>
                {p.motivoDaSaida && (
                  <div className="bloco"><small>Motivo da saída</small>{p.motivoDaSaida}</div>
                )}
              </div>
            </li>
          ))}
        </ol>

        {acervo && acervo.pessoas.length === 0 && (
          <div className="card"><p className="mutetxt" style={{ margin: 0 }}>
            Ninguém saiu desta casa até agora.</p></div>
        )}

        {retornando && (
          <FolhaRetorno
            pessoa={retornando}
            onFechar={() => setRetornando(null)}
            onConfirmar={async () => {
              setErro(''); setAviso('');
              try {
                const r = await api<{ aviso?: string; episodio?: number }>(
                  `/people/${retornando.id}/readmit`,
                  { method: 'POST', body: JSON.stringify({ houseId }) });
                setRetornando(null);
                setAviso(`${retornando.nome} voltou para a casa — episódio `
                  + `${r.episodio ?? 'novo'}. ${r.aviso ?? ''}`);
                await carregarAcervo(); await carregar();
              } catch (e) {
                setErro(e instanceof Error ? e.message : 'Não foi possível registrar o retorno.');
              }
            }} />
        )}
      </>
    );
  }

  const filtrada = busca.trim()
    ? lista.filter((p) => p.nome.toLowerCase().includes(busca.trim().toLowerCase()))
    : lista;

  return (
    <>
      <div className="diahead">
        <div><h2>Os acolhidos da casa</h2></div>
        <div className="resumo"><span className="pill c-info">{lista.length} na casa</span></div>
      </div>

      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {aviso && <div className="notice c-ok" role="status">{aviso}</div>}

      {/*
        * SAÍDA SOZINHO (1020) — o que a casa precisa saber de manhã.
        *
        * O estado vem com o MOTIVO ao lado, sempre. "Vai acompanhado hoje" sem
        * o porquê é uma ordem sem explicação, e quem conversa com o
        * adolescente na porta é o educador.
        *
        * Não há pontuação, nem contagem, nem comparação entre crianças: um
        * número seria comparado mesmo sem tela de ranking, e sobreviveria ao
        * motivo que o gerou.
        */}
      {observar.length > 0 && (
        /* O AVISO QUE ABRE (fase 377, pedido de 13/12): nasce fechado numa linha, com quantas
           saídas pedem atenção; um toque abre o nome, a situação, o motivo e quem decidiu. */
        <AvisoQueAbre chave="saidas-de-hoje" desenho="saida" quantos={observar.length}
          titulo={<>Saídas de hoje, {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' })}: atenção</>}>
          {observar.map((o) => (
            <div key={o.personId}>
              <div className="row">
                <b className="ff grow">{o.quem}</b>
                <span className={`pill ${SAIDA_ROTULO[o.status]?.tom ?? 'c-mute'}`}>
                  {SAIDA_ROTULO[o.status]?.txt ?? o.status}
                </span>
              </div>
              <div className="mutetxt">{o.motivo}</div>
              {(o.desde || o.decididoPor) && (
                <div className="mutetxt">
                  {o.desde ? `Vale desde ${dia(o.desde)}` : 'Vale'}
                  {o.decididoPor ? `, decidido por ${o.decididoPor}` : ''}
                  {o.onde ? `. Para: ${o.onde}` : ''}.
                </div>
              )}
              {o.aRevisar && (
                <div className="mutetxt">
                  <b>Combinado revisar até {dia(o.ate!)}.</b>{' '}
                  Continua valendo até alguém decidir outra coisa.
                </div>
              )}
            </div>
          ))}
        </AvisoQueAbre>
      )}

      {/*
        * COM A FAMÍLIA — acolhido em experiência familiar (1010).
        *
        * Antes da lista, e não dentro dela: quem abre esta tela às 17h de
        * domingo precisa ver quem está para chegar antes de qualquer outra
        * coisa. Quem está fora continua contando na casa e na vaga.
        */}
      {fora.length > 0 && (
        /* O AVISO QUE ABRE (fase 377): fechado numa linha com quantos estão fora; o retorno
           ainda não registrado fica à vista mesmo fechado, com o nome. Um toque abre cada
           criança com a hora da volta, com quem está, o Relato, os Remédios e o Chegou. */
        <AvisoQueAbre chave="com-a-familia" desenho="casas" quantos={fora.length} titulo="Com a família"
          destaque={fora.some((c) => c.atrasado) ? (
            <span className="pill c-crit">
              {fora.filter((c) => c.atrasado).map((c) => c.quem.split(' ')[0]).join(', ')}: retorno ainda não registrado
            </span>
          ) : undefined}>
          {fora.map((c) => (
            <div key={c.id} className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
              <div className="grow">
                <b className="ff">{c.quem}</b>
                <div className="mutetxt">
                  com {c.comQuem} ({VINCULO[c.vinculo] ?? rotuloDoVinculo(c.vinculo).toLowerCase()})
                  {c.finalidade ? ` · ${c.finalidade}` : ''}
                </div>
                <div className="estado">
                  {/*
                    * Duas frases, nenhuma acusação. "Não voltou às 18h" e "evadiu" são
                    * coisas diferentes até alguém apurar, e quem apura é gente.
                    */}
                  {c.atrasado ? (
                    <span className="pill c-crit">
                      previsto {horaCurta(c.retornoPrevisto)} · retorno ainda não registrado
                    </span>
                  ) : c.avisar ? (
                    <span className="pill c-warn">
                      chega às {horaCurta(c.retornoPrevisto)}, fiquem de olho
                    </span>
                  ) : (
                    <span className="pill c-move">volta {horaCurta(c.retornoPrevisto)}</span>
                  )}
                </div>
              </div>
              <div className="acoes">
                {/* O remédio que vai junto (1050) e o relato desde a saída (fase 122). */}
                {VE_REMEDIO.includes(papel) && (
                  <button className="btn sec sm" onClick={() => setRemedios(c)}>
                    <Icone nome="medicamento" /> Remédios
                  </button>
                )}
                <button className="btn sec sm" onClick={() => setRelatando(c)}>
                  <Icone nome="escrever" /> Relato
                </button>
                <button className="btn sec sm"
                        onClick={() => { setRecebendo(c); setNotaRetorno(''); setTrouxeRetorno(''); }}>
                  Chegou
                </button>
              </div>
            </div>
          ))}
        </AvisoQueAbre>
      )}

      {/* A LISTA PRIMEIRO (fase 316, decisão de 12/11): a busca e as crianças vêm logo depois
          dos dois cartões curtos. No celular do educador a primeira criança aparecia a 863 px,
          na segunda tela. Cadastrar, registrar chegada e o acervo ficam depois da lista. */}
      {/* Vinte nomes cabem na tela; a busca é para a casa que crescer, e para
          quem está com pressa e sabe o nome. */}
      {lista.length > 8 && (
        <input className="field" type="search" value={busca} placeholder="Buscar pelo nome"
               aria-label="Buscar pelo nome" onChange={(e) => setBusca(e.target.value)} />
      )}

      <ol className="pessoas">
        {filtrada.map((p) => (
          <li key={p.id}>
            <button className="card row pessoa-cartao" onClick={() => setAbertoId(p.id)}>
              <Avatar nome={p.nome} de={{ acolhido: p.id }} temFoto={p.temFoto} tamanho={52} />
              <div className="grow" style={{ textAlign: 'left' }}>
                <b className="ff">{p.nome}</b>
                <div className="mutetxt">
                  {p.idade} anos
                  {/*
                    * ONDE ELA ESTÁ, quando não está na casa.
                    *
                    * O educador não lê a internação — o motivo, o diário e a
                    * medicação do hospital estão atrás do alcance dela. Mas ele
                    * precisa saber que a criança está no hospital, porque ela
                    * SUMIU da chamada dele: sem esta linha, ele conta dezenove
                    * onde havia vinte e liga para a coordenação às onze da
                    * noite para perguntar o que aconteceu.
                    */}
                  {p.noHospital && <> · no hospital</>}
                </div>
              </div>
              {p.noHospital && (
                <span className="pill c-info" title={`No ${p.noHospital}`}><Icone nome="internacao" tamanho={14} /></span>
              )}
              {p.alertasEssenciais > 0 && (
                <span className="pill c-crit" title="Alertas essenciais">
                  <Icone nome="alerta" /> {quantos(p.alertasEssenciais, 'alerta', 'alertas')}
                </span>
              )}
              {p.restricoesAlimentares > 0 && (
                <span className="pill c-warn" title="Restrições alimentares">
                  <Icone nome="refeicao" /> {quantos(p.restricoesAlimentares, 'restrição', 'restrições')}
                </span>
              )}
            </button>
          </li>
        ))}
      </ol>

      {remedios && (
        <FolhaRemedios convivencia={remedios} houseId={houseId}
                       onFechar={() => setRemedios(null)} />
      )}

      {relatando && (
        <FolhaDoRelato saidaId={relatando.id} quem={relatando.quem}
                       onFechar={() => setRelatando(null)}
                       onGravou={(msg) => setAviso(msg)} />
      )}

      {recebendo && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-receber"
             onClick={(e) => { if (e.target === e.currentTarget) setRecebendo(null); }}>
          <div className="sheet">
            <h3 id="t-receber">{recebendo.quem} chegou</h3>
            <p className="mutetxt">
              De volta de {recebendo.comQuem}. A partir de agora ela volta à chamada,
              à rotina e à grade de medicamentos.
            </p>
            <label className="f" htmlFor="nota-ret">Como ela chegou (opcional)</label>
            {/* A ajuda pede FATO, não rótulo: "voltou agressiva" gruda, "chegou
                sem falar e foi para o quarto" pode mudar (§8.14).

                O Marcelo pediu "se houve alteração". Não existe campo com esse
                nome, e é decisão consciente: um "alteração: sim" atravessa seis
                meses e um relatório judicial muito depois de o detalhe ao lado
                ter sido esquecido. A pergunta dele é respondida aqui, em fato
                observado — e o que ela trouxe ganhou campo próprio abaixo. */}
            <textarea id="nota-ret" rows={3} value={notaRetorno}
                      onChange={(e) => setNotaRetorno(e.target.value)}
                      placeholder="O que você observou. Ex.: chegou no horário, ficou quieta e foi direto para o quarto." />

            {/*
              * O QUE ELA TROUXE DE CASA (1060) — pedido do Marcelo.
              *
              * Campo próprio, e não uma frase dentro da observação: isto é fato
              * LOGÍSTICO do turno seguinte, e é o que muda o que a casa faz nas
              * próximas duas horas. Veio remédio que não é o da grade? Roupa
              * para lavar antes da escola de segunda? O documento que a técnica
              * esperava? Misturado à observação, viraria detalhe de um texto
              * sobre a criança — e é a única das duas coisas que alguém tem de
              * FAZER algo a respeito.
              *
              * Sem lista de opções: a quinta opção sempre existe, e "Outro com
              * nota" é o que a casa acabaria usando em metade dos retornos.
              */}
            <label className="f" htmlFor="trouxe-ret">
              Trouxe algo de casa? <small>— opcional</small>
            </label>
            <input id="trouxe-ret" maxLength={200} value={trouxeRetorno}
                   onChange={(e) => setTrouxeRetorno(e.target.value)}
                   placeholder="Ex.: mochila com roupa suja, um frasco de xarope e a carteira de vacina." />
            <div className="mutetxt">
              Aparece na passagem e na ATA deste turno, para a equipe seguinte ler sem
              procurar. Se veio medicamento, avise a Enfermagem: ele não entra na grade
              sozinho.
            </div>

            <div className="row" style={{ gap: 8, marginTop: 16 }}>
              <button type="button" className="btn sec grow"
                      onClick={() => setRecebendo(null)}>Cancelar</button>
              <button type="button" className="btn grow"
                      onClick={() => receber(recebendo)}>Registrar chegada</button>
            </div>
          </div>
        </div>
      )}

      {QUEM_CADASTRA.includes(papel) && (
        <button data-acolhe-abre="" className="btn block" onClick={() => setCadastrando(true)}>
          Cadastrar acolhido
        </button>
      )}
      {REGISTRA_CHEGADA.includes(papel) && (
        <button data-acolhe-abre="" className="btn block sec" onClick={() => setChegando(true)}>
          Chegou uma criança agora
        </button>
      )}
      {chegando && (
        <FolhaChegada houseId={houseId} onFechar={() => setChegando(false)}
                      onRegistrou={(msg) => { setChegando(false); setAviso(msg); void carregar(); }} />
      )}
      {REGISTRA_SAIDA.includes(papel) && (
        <button data-acolhe-entra="" className="btn block sec" style={{ marginTop: 8 }}
                onClick={() => setVendoAcervo(true)}>
          <Icone nome="arquivo" /> Acervo histórico: quem saiu, e registrar retorno
        </button>
      )}


      {lista.length > 0 && filtrada.length === 0 && (
        <div className="card"><p className="mutetxt" style={{ margin: 0 }}>Nenhum nome com "{busca}".</p></div>
      )}
      {carregou && lista.length === 0 && !erro && (
        <div className="card">
          <p className="mutetxt" style={{ margin: 0 }}>
            Nenhum acolhido ativo nesta casa.
          </p>
        </div>
      )}
    </>
  );
}

/**
 * A CHEGADA DE NOITE (decisão de 28/09).
 *
 * O Conselho Tutelar chega às 23h40 com uma criança, e a técnica só vem de
 * manhã. O plantão escreve o mínimo, e a criança entra na chamada, na janta e
 * na ATA agora; a técnica é avisada e completa o cadastro. Quatro campos, porque
 * quem preenche está com uma criança assustada ao lado.
 */
function FolhaChegada({ houseId, onFechar, onRegistrou }: {
  houseId: string; onFechar: () => void; onRegistrou: (aviso: string) => void;
}) {
  const [nome, setNome] = useState('');
  const [idade, setIdade] = useState('');
  const [trazidaPor, setTrazidaPor] = useState('');
  const [comoChegou, setComoChegou] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function registrar() {
    setErro(''); setOcupado(true);
    try {
      const r = await api<{ aviso: string }>('/people/chegada', {
        method: 'POST',
        body: JSON.stringify({ houseId, nome, idadeAproximada: idade === '' ? null : Number(idade),
                               trazidaPor, chegada: comoChegou }),
      });
      onRegistrou(r.aviso);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível registrar a chegada.');
    } finally { setOcupado(false); }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-chegada"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-chegada">Chegou uma criança agora</h3>
        <p className="mutetxt">
          Escreva só o que você sabe agora. Ela entra na chamada e na ATA deste turno, e a
          equipe técnica completa o cadastro de manhã.
        </p>
        <label className="f" htmlFor="chegada-nome">Nome, como ela se apresentou</label>
        <input id="chegada-nome" className="field" value={nome} maxLength={120}
               onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Pedro, disse que o sobrenome é Silva" />
        <label className="f" htmlFor="chegada-idade">Idade aproximada, em anos</label>
        <input id="chegada-idade" className="field" type="number" inputMode="numeric" min={0} max={21}
               value={idade} onChange={(e) => setIdade(e.target.value)} placeholder="Pode ser um palpite" />
        <label className="f" htmlFor="chegada-quem">Quem trouxe</label>
        <input id="chegada-quem" className="field" value={trazidaPor} maxLength={200}
               onChange={(e) => setTrazidaPor(e.target.value)}
               placeholder="Ex.: Conselho Tutelar, conselheira Márcia, plantão da zona norte" />
        <label className="f" htmlFor="chegada-como">Como chegou <small>(opcional)</small></label>
        <textarea id="chegada-como" rows={3} value={comoChegou}
                  onChange={(e) => setComoChegou(e.target.value)}
                  placeholder="O que você observou. Ex.: chegou com a roupa do corpo, com fome, e dormiu logo." />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <div className="row" style={{ gap: 8, marginTop: 16 }}>
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={ocupado} onClick={registrar}>
            {ocupado ? 'Registrando…' : 'Registrar a chegada'}
          </button>
        </div>
      </div>
    </div>
  );
}

// O perfil mora em ./perfil, um arquivo por aba (fase 381); quem importava daqui continua importando.
export { QUEM_CADASTRA, CADASTRA_ESQUEMA, REGISTRA_EVOLUCAO } from './perfil/comum';
export { FolhaEvolucao } from './perfil/evolucao';
export { FolhaContato, FolhaEncontro } from './perfil/familia';
export { FolhaConquistaDoPerfil } from './perfil/vivencias';
export { type VinculoEducacional, FolhaVinculo, ESCREVEM_EDUCACAO, FolhaEvolucaoEducacional, FolhaConceito } from './perfil/educacao';
export { ESCREVE_SAUDE, FolhaRegistroDeSaude } from './perfil/saude';
export { FolhaAtendimentoTecnico } from './perfil/atendimentos';

