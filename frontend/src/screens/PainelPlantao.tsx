import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Cargo } from '../cargos';
import { Explica } from '../explica';
import { DECIDE_SUB, FolhaDecidirSub } from './Dia';

/**
 * PAINEL DO PLANTÃO — quem está em quê agora.
 *
 * Nasceu de uma pergunta concreta do turno: às 22h o líder precisa saber quem
 * já saiu com uma criança antes de mandar alguém resolver outra coisa. E o
 * educador tem o mesmo direito de saber — por isso a tela é de todo o plantão,
 * não só da chefia.
 *
 * O QUE ESTA TELA NÃO É, e o cuidado é deliberado:
 *
 *  * não é medição. Não há contagem por pessoa, não há "quem fez mais", não há
 *    ordenação por desempenho. A ordem é a do relógio, como o turno acontece;
 *  * não é rastreamento. O sistema não sabe onde ninguém está — sabe o que foi
 *    COMBINADO (§3.3, sem GPS). "Fora da casa" não existe como informação;
 *  * não é histórico. A tela mostra o dia escolhido e nada acumula sobre a
 *    pessoa. Um painel que guardasse o rastro de cada educador viraria, em
 *    três meses, ferramenta de cobrança — e equipe cobrada registra menos.
 *
 * A nota do rodapé vem do servidor de propósito: quem for mexer nesta tela
 * daqui a um ano lê a regra junto com o dado.
 */

interface Pedido {
  id: string;
  podeDecidir?: boolean;
  atividade: string;
  motivo: string | null;
  status: string;
  pedidoPor: string;
  /* O cargo de quem pediu, para o círculo (fase 172). */
  pedidoPorCargo?: string | null;
  solicitadoEm: string;
  semEfeito: boolean;
  aviso: string | null;
}

interface Linha {
  atividadeId: string;
  titulo: string;
  horario: string;
  estado: string;
  rotulo: string;
  responsavel: string;
  /* O cargo do responsável, para o círculo (fase 172). Nulo quando a
     atividade é da equipe do plantão, sem pessoa designada. */
  responsavelCargo?: string | null;
  acolhido: string | null;
}

const FINAIS = new Set([
  'concluida_no_horario', 'concluida_com_atraso', 'reagendada',
  'cancelada_externamente', 'recusada_pelo_acolhido', 'nao_aplicavel',
  'nao_realizada_saude', 'nao_realizada_ausencia_profissional',
  'nao_realizada_transporte', 'nao_realizada_decisao_institucional',
]);

function hhmm(iso: string) {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
}


export function PainelPlantao({ houseId, casaLabel, papel }: {
  houseId: string; casaLabel: string; papel: string;
}) {
  /* A lista de quem decide é a do Dia, uma só: a cópia daqui ficou com o Gestor
     Geral depois da fase 246, e o botão aparecia para quem o servidor recusa. */
  const decide = DECIDE_SUB.includes(papel);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [nota, setNota] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [decidindo, setDecidindo] = useState<Pedido | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const r = await api<{ linhas: Linha[]; nota: string }>(
        `/activities/shift-board?houseId=${houseId}`);
      setLinhas(r.linhas ?? []);
      setNota(r.nota ?? '');
      setErro('');
      if (decide) {
        // Falhar aqui não pode derrubar o painel: quem abriu a tela veio ver o
        // turno, e o turno continua valendo sem a lista de pedidos.
        try {
          const p = await api<Pedido[]>(`/activities/substitutions?houseId=${houseId}`);
          /* Só o que espera ESTA pessoa: o líder decide a atividade do turno dele (fase 392). */
          setPedidos((p ?? []).filter((x) => x.status === 'solicitada' && x.podeDecidir !== false));
        } catch { setPedidos([]); }
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar o painel.');
    } finally {
      setCarregando(false);
    }
  }, [houseId, decide]);

  useEffect(() => { void carregar(); }, [carregar]);

  // Quem está ocupado agora fica em cima; o resto do dia continua abaixo, na
  // ordem do relógio. Nada some — o que já passou é o que explica o turno.
  const emAberto = linhas.filter((l) => !FINAIS.has(l.estado));
  const encerradas = linhas.filter((l) => FINAIS.has(l.estado));

  return (
    <>
      <div className="diahead">
        <div>
          <div className="eyebrow" style={{ margin: 0 }}>{casaLabel}</div>
          <h2 style={{ margin: 0 }}>Painel do plantão</h2>
        </div>
        <button className="btn sm ghost" onClick={() => void carregar()} disabled={carregando}>
          {carregando ? 'Atualizando…' : 'Atualizar'}
        </button>
      </div>

      {erro && <div className="notice c-crit" role="alert">{erro}</div>}

      {pedidos.length > 0 && (
        <>
          <div className="eyebrow">Pedidos de substituição aguardando você</div>
          <ol className="stack" style={{ listStyle: 'none', padding: 0 }}>
            {pedidos.map((p) => (
              <li key={p.id} className="card">
                <b className="ff">{p.atividade}</b>
                <div className="mutetxt com-cargo">
                  {p.pedidoPorCargo && <Cargo nome={p.pedidoPor} cargo={p.pedidoPorCargo} tamanho="sm" />}
                  {p.pedidoPor}{p.motivo ? ` · ${p.motivo}` : ''}
                </div>
                {/*
                  * O pedido que perdeu o sentido enquanto esperava aparece
                  * explicado, não apenas quebrado no clique. O sistema não
                  * fecha o pedido sozinho — recusar continua sendo decisão de
                  * quem lidera, com motivo.
                  */}
                {p.semEfeito && p.aviso && (
                  <div className="notice c-warn" role="status" style={{ marginTop: 8 }}>
                    {p.aviso}
                  </div>
                )}
                <div className="row" style={{ gap: 8, marginTop: 8 }}>
                  {/* A mesma folha do Dia: passar para outra pessoa ou recusar.
                      Até 27/10 daqui só se recusava, e o pedido que esperava
                      um substituto tinha de ser procurado no Dia. */}
                  <button type="button" className="btn sm sec"
                          onClick={() => setDecidindo(p)}>
                    Passar para outra pessoa ou recusar
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}

      {decidindo && (
        <FolhaDecidirSub
          pedido={decidindo} houseId={houseId}
          onFechar={() => setDecidindo(null)}
          onAssumir={async (substitutoId, nota) => {
            const p = decidindo;
            try {
              await api(`/activities/substitutions/${p.id}/assign`, {
                method: 'POST', body: JSON.stringify({ substitutoId, nota }),
              });
              setDecidindo(null);
              await carregar();
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível passar a atividade.');
            }
          }}
          onRecusar={async (motivo) => {
            const p = decidindo;
            try {
              await api(`/activities/substitutions/${p.id}/decline`, {
                method: 'POST', body: JSON.stringify({ motivo }),
              });
              setDecidindo(null);
              await carregar();
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível recusar o pedido.');
            }
          }}
        />
      )}

      {!carregando && linhas.length === 0 && !erro && (
        <div className="card">
          <p className="mutetxt" style={{ margin: 0 }}>
            Nada no painel para hoje. O dia ainda não foi gerado, ou não há atividade nesta unidade.
          </p>
        </div>
      )}

      {emAberto.length > 0 && (
        <>
          <div className="eyebrow">Em aberto agora</div>
          <ol className="stack" style={{ listStyle: 'none', padding: 0 }}>
            {emAberto.map((l) => (
              <li key={l.atividadeId} className="card">
                <div className="row" style={{ gap: 8, alignItems: 'baseline' }}>
                  <b className="ff">{hhmm(l.horario)}</b>
                  <div className="grow">
                    <b className="ff">{l.titulo}</b>
                    {l.acolhido && <div className="mutetxt">{l.acolhido}</div>}
                  </div>
                </div>
                <div className="row" style={{ gap: 8, marginTop: 6 }}>
                  <span className="estado">{l.rotulo}</span>
                  <span className="grow" />
                  {/* O círculo do cargo ao lado do nome (fase 172): "de que setor",
                      que é a pergunta do líder às 22h. O nome continua escrito. */}
                  {l.responsavelCargo && <Cargo nome={l.responsavel} cargo={l.responsavelCargo} tamanho="sm" />}
                  <span className="mutetxt">{l.responsavel}</span>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}

      {encerradas.length > 0 && (
        <>
          <div className="eyebrow">Já registradas hoje</div>
          <ol className="stack" style={{ listStyle: 'none', padding: 0 }}>
            {encerradas.map((l) => (
              <li key={l.atividadeId} className="card">
                <div className="row" style={{ gap: 8, alignItems: 'baseline' }}>
                  <span className="mutetxt">{hhmm(l.horario)}</span>
                  <div className="grow">
                    {l.titulo}
                    {l.acolhido && <div className="mutetxt">{l.acolhido}</div>}
                  </div>
                </div>
                <div className="row" style={{ gap: 8, marginTop: 6 }}>
                  <span className="estado">{l.rotulo}</span>
                  <span className="grow" />
                  {/* O círculo do cargo ao lado do nome (fase 172): "de que setor",
                      que é a pergunta do líder às 22h. O nome continua escrito. */}
                  {l.responsavelCargo && <Cargo nome={l.responsavel} cargo={l.responsavelCargo} tamanho="sm" />}
                  <span className="mutetxt">{l.responsavel}</span>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}

      {nota && (
        <Explica style={{ marginTop: 16 }}>{nota}</Explica>
      )}
    </>
  );
}
