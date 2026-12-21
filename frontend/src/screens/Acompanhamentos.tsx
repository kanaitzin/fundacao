import { Registrar } from '../registrar-de-fora';
import { EscolhaDaHistoria, type EscolhaFeita } from '../historia-da-crianca';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { BotaoOlho } from '../anexos';
import { FolhaDocumento } from '../documentos';
import type { DocumentoWord } from '../docx';
import { dia, diaEHora } from '../rotulos';
import { Icone } from '../icones';
import { Explica } from '../explica';
import { quantos } from '../../../backend/src/kernel/common/quantos';
import { OQueFalta } from '../o-que-falta';
import { FolhaDoMotivo } from '../folha-do-motivo';

/**
 * ACOMPANHAMENTOS E RELATÓRIOS.
 *
 * Três regras que a tela precisa fazer visíveis:
 *
 *  * a automação cria a PENDÊNCIA e nunca escreve a avaliação. Os eixos
 *    nascem vazios: o texto é de quem acompanha o caso;
 *  * os eixos são obrigatórios no envio. O que não foi observado se escreve
 *    como não observado — deixar em branco vira, mais tarde, a impressão de
 *    que não havia nada a dizer;
 *  * quem redigiu não aprova o próprio texto, e aprovado não se edita:
 *    corrigir cria a versão seguinte, e a anterior continua legível.
 *
 * Nada aqui pontua, ordena ou compara crianças.
 */

interface Eixo { cod: string; label: string }
interface Acompanhamento {
  id: string; acolhido: string; tipo: 'semanal' | 'mensal';
  /** Frase no protótipo, `{ de, ate }` no servidor: `periodoDe` lê os dois. */
  periodo: string | { de: string; ate: string };
  situacao: 'pendente' | 'rascunho' | 'em_aprovacao' | 'aprovado';
  versao: number; redator: string | null; aprovador: string | null;
  eixos: Record<string, string>; devolucao: string | null;
  proprio: boolean; podeAprovar: boolean;
  historico: { id: string; quem: string; acao: string; em: string; nota: string | null }[];
}
/**
 * Um relatório, no formato que o SERVIDOR devolve.
 *
 * Esta interface já foi escrita olhando o `mock.ts`, e o preço apareceu de uma
 * vez: `periodo` era uma string aqui e um objeto lá, e `entregas` simplesmente
 * não vinha — `r.entregas.map(...)` derrubava a aba inteira contra o servidor
 * de verdade, enquanto o protótipo mostrava tudo funcionando.
 */
interface Relatorio {
  id: string; tipo: string; tipoCod: string;
  acolhido: string | null; unidade: string | null;
  periodo: { de: string; ate: string };
  situacao: 'rascunho' | 'em_aprovacao' | 'aprovado';
  finalidade: string; autor: string | null; em: string;
  exigeAprovacao: boolean; podeAprovar: boolean;
  entregas: { id: string; destino: string; meio: string; em: string;
              protocolo: string | null; por: string }[];
}

const SITUACAO: Record<string, { label: string; tom: string }> = {
  pendente: { label: 'Pendente', tom: 'c-warn' },
  rascunho: { label: 'Rascunho', tom: 'c-info' },
  em_aprovacao: { label: 'Aguardando aprovação', tom: 'c-med' },
  aprovado: { label: 'Aprovado', tom: 'c-ok' },
};

const MEIOS = ['Protocolo presencial', 'E-mail institucional', 'Entrega em mãos',
  'Sistema do Judiciário'];

interface TipoRelatorio {
  cod: string; label: string; escopo: 'casa' | 'pessoa';
  exigeAprovacao?: boolean;
  /** O que quem gera pode escolher (fase 368, só o Individual completo). */
  partes?: string[];
}

/** Data de hoje na instituição, não do aparelho de quem abriu a tela. */
const diaLocal = (offset = 0) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date(Date.now() + offset * 86400_000));

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR',
  { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
    timeZone: 'America/Sao_Paulo' });

/** Uma data sozinha, sem hora. Corta em dez porque umas vêm com hora e outras não. */
const soDia = (d: string) => {
  const data = new Date(`${String(d).slice(0, 10)}T12:00:00`);
  return Number.isNaN(data.getTime()) ? '—'
    : data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};
/** O período do relatório. Ele vem do servidor como objeto, não como frase. */
const periodo = (p: { de: string; ate: string } | null | undefined) =>
  p ? `${soDia(p.de)} a ${soDia(p.ate)}` : '—';
const periodoDe = (p: Acompanhamento['periodo']) => (typeof p === 'string' ? p : periodo(p));

export function Acompanhamentos({ houseId, casaLabel, papel }: {
  houseId: string; casaLabel: string; papel: string;
}) {
  const [aba, setAba] = useState<'acomp' | 'relat'>('acomp');
  const [eixos, setEixos] = useState<Eixo[]>([]);
  const [lista, setLista] = useState<Acompanhamento[]>([]);
  /* Chegou a lista (fase 260): antes disso, a conta não diz zero. */
  const [carregou, setCarregou] = useState(false);
  const [relatorios, setRelatorios] = useState<Relatorio[]>([]);
  const [baixando, setBaixando] = useState('');
  /** O relatório que espera a finalidade antes de baixar (fase 389). */
  const [pedindoFinalidade, setPedindoFinalidade] = useState<Relatorio | null>(null);
  /* A folha antes de baixar: conferir sem sair da tela. */
  const [previa, setPrevia] = useState<{ doc: DocumentoWord; r: Relatorio } | null>(null);
  const [gerando, setGerando] = useState(false);
  const [tipos, setTipos] = useState<TipoRelatorio[]>([]);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [editando, setEditando] = useState<Acompanhamento | null>(null);
  /* A devolução com motivo (fase 181): qual cartão está com o campo aberto. */
  const [devolvendo, setDevolvendo] = useState<{ id: string; motivo: string } | null>(null);
  const [corrigindo, setCorrigindo] = useState<{ id: string; motivo: string } | null>(null);
  const [entregando, setEntregando] = useState<Relatorio | null>(null);
  const [rastro, setRastro] = useState<Relatorio | null>(null);

  async function carregar() {
    setErro('');
    try {
      const [e, f, r, t] = await Promise.all([
        api<Eixo[]>('/followups/axes'),
        api<Acompanhamento[]>(`/followups?houseId=${houseId}`),
        api<Relatorio[]>('/reports'),
        // Os tipos vêm do servidor, e já chegam filtrados pelo cargo: quem não
        // pode ver dado bancário não recebe o tipo de benefícios na lista.
        api<TipoRelatorio[]>('/reports/kinds').catch(() => [] as TipoRelatorio[]),
      ]);
      setEixos(e); setLista(f); setRelatorios(r); setTipos(t); setCarregou(true);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar os acompanhamentos.');
    }
  }
  useEffect(() => { carregar(); }, []);

  /**
   * Baixa o relatório em Word.
   *
   * Word, e não PDF, porque quem assina precisa poder mexer: a técnica escreve
   * a avaliação, a coordenação acrescenta uma linha antes da audiência, alguém
   * corrige um nome. A conversão para PDF fica com a pessoa, na hora de
   * enviar, quando o texto já está fechado.
   *
   * A finalidade é pedida ANTES de baixar, e não é burocracia: toda exportação
   * fica registrada com o nome de quem baixou, o horário e para quê. É o que
   * permite responder, meses depois, quem tirou aquele documento do sistema.
   */
  /** A folha na tela. Baixar continua sendo outro ato, com finalidade. */
  async function prever(r: Relatorio) {
    setErro('');
    try {
      const doc = await api<DocumentoWord>(`/reports/${r.id}/preview`,
                                           { method: 'POST', body: '{}' });
      setPrevia({ doc, r });
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível abrir a folha.');
    }
  }

  function baixar(r: Relatorio) { setPedindoFinalidade(r); }

  /* Devolve se baixou: a folha da finalidade só fecha quando deu certo (fase 392). */
  async function baixarCom(r: Relatorio, finalidade: string): Promise<boolean> {
    setBaixando(r.id);
    try {
      const res = await api<{ nomeArquivo: string; conteudoBase64: string; aviso: string }>(
        `/reports/${r.id}/export`,
        { method: 'POST', body: JSON.stringify({ formato: 'documento', finalidade: finalidade.trim() }) });

      const bytes = Uint8Array.from(atob(res.conteudoBase64), (ch) => ch.charCodeAt(0));
      const blob = new Blob([bytes], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.nomeArquivo;
      a.click();
      URL.revokeObjectURL(url);
      setAviso(res.aviso);
      return true;
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível gerar o documento.');
      return false;
    } finally {
      setBaixando('');
    }
  }

  async function acao(fn: () => Promise<any>) {
    setErro(''); setAviso('');
    try { const r = await fn(); if (r?.aviso) setAviso(r.aviso); await carregar(); return true; }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível concluir.'); return false; }
  }

  const abertos = lista.filter((f) => f.situacao !== 'aprovado');
  const aprovados = lista.filter((f) => f.situacao === 'aprovado');

  const cartao = (f: Acompanhamento) => {
    const s = SITUACAO[f.situacao];
    return (
      <div className="card stack" key={f.id}>
        {/* O nome numa linha e o tipo embaixo: juntos, "Alice · acompanhamento
            mensal" quebrava no meio do separador e o cartão ficava torto. */}
        <div className="row">
          <div className="grow">
            <b className="ff">{f.acolhido}</b>
            <div className="mutetxt">acompanhamento {f.tipo}</div>
          </div>
          <span className={`pill ${s.tom}`}>{s.label}</span>
        </div>
        <div className="mutetxt">
          Período: {periodoDe(f.periodo)} · versão {f.versao}
          {f.redator ? ` · redigido por ${f.redator}` : ''}
          {f.aprovador ? ` · aprovado por ${f.aprovador}` : ''}
        </div>
        {f.devolucao && (
          <div className="notice c-warn">
            <b>Devolvido para revisão:</b> {f.devolucao}
          </div>
        )}
        <div className="row">
          <button className="btn sm ghost" onClick={() => setEditando(f)}>
            {f.situacao === 'pendente' ? 'Preencher' : 'Abrir'}
          </button>
          {f.situacao === 'em_aprovacao' && f.podeAprovar && !f.proprio && (
            <>
              {/* Revisar é ler antes (fase 331): o botão aprovava num toque, sem mostrar o
                  texto, e o aprovado não volta atrás. Abre a folha, e o Aprovar fica no pé dela. */}
              <button className="btn sm" onClick={() => setEditando(f)}>
                Revisar e aprovar
              </button>
              {/* A DEVOLUÇÃO (fase 181, decisão de 30/09): com motivo, que é o
                  que quem redigiu vai ler. A versão devolvida fica guardada. */}
              <button className="btn sm sec" onClick={() => setDevolvendo({ id: f.id, motivo: '' })}>
                Devolver para correção
              </button>
            </>
          )}
          {f.situacao === 'em_aprovacao' && f.proprio && (
            <span className="mutetxt">
              Você redigiu este texto. A aprovação é da coordenação.
            </span>
          )}
          {f.situacao === 'aprovado' && (
            <button className="btn sm ghost" onClick={() => setCorrigindo({ id: f.id, motivo: '' })}>
              Corrigir (nova versão)</button>
          )}
        </div>
        {/* O motivo da correção num campo à vista, com o que falta dito (fase 331): a caixa do
            navegador ficava muda abaixo de 10 letras. */}
        {corrigindo?.id === f.id && (
          <div className="stack">
            <label className="f" htmlFor={`cor-${f.id}`}>O que está sendo corrigido, e por quê</label>
            <textarea id={`cor-${f.id}`} value={corrigindo.motivo}
                      onChange={(e) => setCorrigindo({ id: f.id, motivo: e.target.value })} />
            <OQueFalta itens={[corrigindo.motivo.trim().length < 10 && 'escrever o motivo, com pelo menos 10 letras']} />
            <div className="row">
              <button className="btn sm sec" onClick={() => setCorrigindo(null)}>Cancelar</button>
              <button className="btn sm" disabled={corrigindo.motivo.trim().length < 10}
                      onClick={async () => {
                        const ok = await acao(() => api(`/followups/${f.id}/amend`, {
                          method: 'POST', body: JSON.stringify({ motivo: corrigindo.motivo.trim() }) }));
                        if (ok) setCorrigindo(null);
                      }}>
                Abrir a nova versão
              </button>
            </div>
          </div>
        )}
        {devolvendo?.id === f.id && (
          <div className="stack">
            <label className="f" htmlFor={`dev-${f.id}`}>O que precisa ser corrigido</label>
            <textarea id={`dev-${f.id}`} value={devolvendo.motivo}
                      onChange={(e) => setDevolvendo({ id: f.id, motivo: e.target.value })}
                      placeholder="Ex.: faltam os eixos de convivência e família; o que não foi observado se escreve assim." />
            <div className="row">
              <button className="btn sm sec" onClick={() => setDevolvendo(null)}>Cancelar</button>
              <button className="btn sm" disabled={devolvendo.motivo.trim().length < 15}
                      onClick={async () => {
                        const ok = await acao(() => api(`/followups/${f.id}/return`, {
                          method: 'POST', body: JSON.stringify({ motivo: devolvendo.motivo.trim() }) }));
                        if (ok) setDevolvendo(null);
                      }}>
                Devolver com este motivo
              </button>
            </div>
          </div>
        )}
        {(f.historico ?? []).length > 0 && (
          <div className="mutetxt">
            {f.historico.map((h) => (
              <div key={h.id}>{h.quem} · {h.acao} · {quando(h.em)}{h.nota ? ` — ${h.nota}` : ''}</div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {/* Registrar daqui (fase 374): o atendimento da equipe técnica ou o comportamental, sem abrir o perfil. */}
      <Registrar houseId={houseId} papel={papel} grupos={['atendimentos']} rotulo="Registrar atendimento de uma criança" />
      {aviso && (
        <div className="notice c-ok" role="status">
          {aviso}
          <button className="btn sm ghost" style={{ marginTop: 8 }} onClick={() => setAviso('')}>
            Entendi
          </button>
        </div>
      )}

      <div className="filtros" role="tablist" aria-label="Seções">
        <button role="tab" aria-selected={aba === 'acomp'} className={aba === 'acomp' ? 'on' : ''}
                onClick={() => setAba('acomp')}>Acompanhamentos</button>
        <button role="tab" aria-selected={aba === 'relat'} className={aba === 'relat' ? 'on' : ''}
                onClick={() => setAba('relat')}>Relatórios</button>
        {/* Os combinados da equipe moram só na tela Combinados da equipe: aqui eles
            eram uma segunda porta para a mesma coisa (fase 246, decisão de 25/10). */}
      </div>

      {aba === 'acomp' && (
        <>
          <div className="card raise stack">
            <div className="row">
              <div className="grow">
                <h3 style={{ fontSize: 17, margin: 0 }}>Acompanhamentos</h3>
                <div className="mutetxt">Semanal e mensal · eixos obrigatórios</div>
              </div>
              <button className="btn sm" onClick={() => acao(() =>
                api('/followups/generate', { method: 'POST', body: JSON.stringify({ houseId }) }))}>
                Gerar pendências
              </button>
            </div>
            <Explica className="notice c-info" resumo={<>A automação cria a pendência e <b>nunca escreve a avaliação</b>.</>}>
              A automação cria a pendência e <b>nunca escreve a avaliação</b>. Os eixos
              nascem vazios; o texto é de quem acompanha o caso.
            </Explica>
          </div>

          <div className="eyebrow">Abertos{carregou ? ` · ${abertos.length}` : ''}</div>
          <div className="stack">{abertos.map(cartao)}</div>

          <div className="eyebrow">Aprovados — retrato daquele momento</div>
          <div className="stack">{aprovados.map(cartao)}</div>

          <Explica style={{ marginTop: 12 }}>
            Para corrigir um aprovado, crie a versão seguinte, que passa por nova aprovação.
            A anterior continua legível como estava.
          </Explica>
        </>
      )}

      {aba === 'relat' && (
        <>
          <div className="card raise stack">
            <h3 style={{ fontSize: 17, margin: 0 }}>Relatórios</h3>
            <div className="mutetxt">Toda geração pede finalidade.</div>
            <div className="notice c-med">
              O sistema <b>gera e não envia</b>. A entrega ao Judiciário, ao Conselho
              Tutelar ou ao Ministério Público é feita por uma pessoa e registrada aqui,
              com destinatário, meio, data e protocolo.
            </div>
            <button data-acolhe-abre="" className="btn" onClick={() => setGerando(true)}>
              Gerar relatório
            </button>
          </div>

          <div className="stack">
            {relatorios.map((r) => {
              const s = SITUACAO[r.situacao];
              return (
                <div className="card stack" key={r.id}>
                  <div className="row">
                    <b className="ff grow">{r.tipo}{r.acolhido ? ` · ${r.acolhido}` : ''}</b>
                    <span className={`pill ${s?.tom ?? 'c-info'}`}>{s?.label ?? r.situacao}</span>
                  </div>
                  <div className="mutetxt">
                    {periodo(r.periodo)}{r.unidade ? ` · ${r.unidade}` : ''}
                    {r.autor ? ` · ${r.autor}` : ''}
                  </div>
                  <div className="bloco"><small>Finalidade</small>{r.finalidade}</div>
                  {/*
                    * POR ONDE ESTA CÓPIA SAIU (fase 112).
                    *
                    * A segunda entrada da auditoria, e a razão de ela existir:
                    * relatório circula — vai por e-mail, é impresso, fica em
                    * cima de uma mesa (§8.13). A pergunta é sobre o DOCUMENTO,
                    * e não sobre quem estava de plantão.
                    */}
                  {LEEM_AUDITORIA.includes(papel) && (
                    <BotaoOlho rotulo="Quem exportou este relatório"
                               onClick={() => setRastro(r)} />
                  )}
                  {(r.entregas ?? []).map((e) => (
                    <div className="mutetxt" key={e.id}>
                      <Icone nome="anexo" /> Entregue a {e.destino} · {e.meio} · {quando(e.em)} · por {e.por}
                      {e.protocolo ? ` · protocolo ${e.protocolo}` : ''}
                    </div>
                  ))}

                  {/*
                    * O RASCUNHO PRECISA DE UM PASSO A MAIS, e ele não existia.
                    *
                    * `POST /reports` cria em rascunho, e o banco só aprova o
                    * que está `em_aprovacao`. Sem este botão, o que a equipe
                    * gerava ficava rascunho para sempre — com o "Aprovar"
                    * escondido e nenhuma explicação na tela.
                    */}
                  {r.situacao === 'rascunho' && r.exigeAprovacao && (
                    <div className="notice c-warn">
                      Este relatório <b>ainda não vale</b>: é rascunho, e o tipo dele exige
                      aprovação de outra pessoa antes de sair da instituição.
                    </div>
                  )}
                  <div className="row">
                    {r.situacao === 'rascunho' && (
                      <button className="btn sm" onClick={() => acao(() =>
                        api(`/reports/${r.id}/submit`, { method: 'POST', body: '{}' }))}>
                        Enviar para aprovação
                      </button>
                    )}
                    {r.situacao === 'em_aprovacao' && r.podeAprovar && (
                      <button className="btn sm" onClick={() => acao(() =>
                        api(`/reports/${r.id}/approve`, { method: 'POST', body: '{}' }))}>
                        Aprovar
                      </button>
                    )}
                    {r.situacao === 'em_aprovacao' && !r.podeAprovar && (
                      <span className="mutetxt">
                        Aguardando a coordenação — quem redigiu não aprova o próprio texto.
                      </span>
                    )}
                    {/* Ver vem antes de baixar: quem confere na tela confere;
                        quem precisa baixar para conferir, não confere. */}
                    <button className="btn sm ghost" onClick={() => void prever(r)}>
                      Ver em folha
                    </button>
                    <button className="btn sm ghost" disabled={baixando === r.id}
                            onClick={() => baixar(r)}>
                      {baixando === r.id ? 'Preparando…' : 'Baixar em Word'}
                    </button>
                    {r.situacao === 'aprovado' && (
                      <button data-acolhe-abre="" className="btn sm ghost" onClick={() => setEntregando(r)}>
                        Registrar entrega feita
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {editando && (
        <FolhaEixos acompanhamento={editando} eixos={eixos}
                    onFechar={() => setEditando(null)}
                    revisa={editando.situacao === 'em_aprovacao' && !!editando.podeAprovar && !editando.proprio}
                    onAprovar={async () => {
                      const ok = await acao(() => api(`/followups/${editando.id}/approve`, { method: 'POST', body: '{}' }));
                      if (ok) setEditando(null);
                    }}
                    onDevolver={() => { const id = editando.id; setEditando(null); setDevolvendo({ id, motivo: '' }); }}
                    onSalvar={async (valores, enviar) => {
                      // Duas rotas, como no servidor: o rascunho é `draft` e
                      // recebe os eixos DIRETO no corpo; enviar para aprovação
                      // é outro ato, em `submit`. A tela mandava tudo junto
                      // para /save, que não existe.
                      const ok = await acao(async () => {
                        const r = await api(`/followups/${editando.id}/draft`, {
                          method: 'POST', body: JSON.stringify(valores) });
                        if (!enviar) return r;
                        return api(`/followups/${editando.id}/submit`, {
                          method: 'POST', body: '{}' });
                      });
                      if (ok) setEditando(null);
                    }} />
      )}

      {gerando && (
        <FolhaGerar
          tipos={tipos} houseId={houseId}
          onFechar={() => setGerando(false)}
          onGerar={async (dados) => {
            const ok = await acao(() => api('/reports', {
              method: 'POST', body: JSON.stringify(dados) }));
            if (ok) setGerando(false);
          }} />
      )}

      {entregando && (
        <FolhaEntrega relatorio={entregando} onFechar={() => setEntregando(null)}
                      onRegistrar={async (corpo) => {
                        const ok = await acao(() => api(`/reports/${entregando.id}/delivery`, {
                          method: 'POST', body: JSON.stringify(corpo) }));
                        if (ok) setEntregando(null);
                      }} />
      )}

      {rastro && (
        <FolhaRastroDoRegistro
          titulo={`${rastro.tipo}${rastro.acolhido ? ` · ${rastro.acolhido}` : ''}`}
          carregar={() => api<{ linhas: LinhaDeRastro[] }>(
            `/audit/report/${rastro.id}`)}
          onFechar={() => setRastro(null)} />
      )}

      {pedindoFinalidade && (
        <FolhaDoMotivo
          titulo="Baixar o documento"
          explicacao={'A finalidade fica registrada junto com o seu nome, como em toda '
            + 'saída de documento.'}
          rotulo="Para que este documento vai ser usado"
          exemplo="Ex.: relatório pedido pela Vara da Infância para a audiência de 20/12."
          botao="Baixar" minimo={10} oQue="a finalidade"
          inicial={pedindoFinalidade.finalidade ?? ''}
          onFechar={() => setPedindoFinalidade(null)}
          onEnviar={async (finalidade) => {
            const r = pedindoFinalidade;
            if (await baixarCom(r, finalidade)) setPedindoFinalidade(null);
          }}
        />
      )}

      {previa && (
        <FolhaDocumento
          doc={previa.doc} onFechar={() => setPrevia(null)}
          /* O download passa pelo servidor porque exportar é ato auditado. */
          onBaixar={() => { const r = previa.r; setPrevia(null); baixar(r); }} />
      )}
    </>
  );
}

function FolhaEixos({ acompanhamento, eixos, onFechar, onSalvar, revisa, onAprovar, onDevolver }: {
  acompanhamento: Acompanhamento; eixos: Eixo[]; onFechar: () => void;
  onSalvar: (valores: Record<string, string>, enviar: boolean) => void;
  revisa?: boolean; onAprovar?: () => void; onDevolver?: () => void;
}) {
  const [valores, setValores] = useState<Record<string, string>>(
    () => ({ ...(acompanhamento.eixos ?? {}) }));
  /* O que espera aprovação também não se edita (fase 331): o servidor recusava com 409, e a
     folha mostrava Salvar e Enviar. Quem aprova lê aqui e decide no pé. */
  const aguarda = acompanhamento.situacao === 'em_aprovacao';
  const bloqueado = acompanhamento.situacao === 'aprovado' || aguarda;
  const faltam = eixos.filter((e) => !String(valores[e.cod] ?? '').trim()).length;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-fu"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-fu">
          {acompanhamento.acolhido} · acompanhamento {acompanhamento.tipo}
        </h3>
        <p className="mutetxt">
          {periodoDe(acompanhamento.periodo)} · versão {acompanhamento.versao}
        </p>

        {aguarda ? (
          <div className="notice c-info">
            Este texto espera aprovação, e não se edita enquanto isso. Quem aprova lê aqui e
            aprova, ou devolve com o que precisa ser corrigido.
          </div>
        ) : bloqueado ? (
          <div className="notice c-ok">
            Esta versão foi aprovada: ela é o retrato daquele momento e não se edita.
            Correção cria a versão seguinte, ao lado desta.
          </div>
        ) : (
          <div className="notice c-info">
            Os quatro eixos são obrigatórios no envio. O que não foi observado se escreve
            como <b>não observado</b> — em branco, mais tarde, vira “não havia nada a dizer”.
          </div>
        )}

        <VersoesDevolvidas id={acompanhamento.id} eixos={eixos} />

        {eixos.map((e) => (
          <div key={e.cod}>
            <label className="f" htmlFor={`eixo-${e.cod}`}>{e.label}</label>
            <textarea id={`eixo-${e.cod}`} disabled={bloqueado}
                      value={valores[e.cod] ?? ''}
                      onChange={(ev) => setValores({ ...valores, [e.cod]: ev.target.value })}
                      placeholder="Fato e contexto, sem rótulo." />
          </div>
        ))}

        {/*
          * AS FONTES (§14.4, resposta de 20/09).
          *
          * Ficam DEPOIS dos eixos e não antes: quem escreve começa escrevendo, e
          * a fonte é o que ele referencia enquanto escreve. Antes dos eixos, a
          * folha abriria numa lista para ler em vez de num campo para escrever.
          */}
        {/* Fonte nova só não entra no aprovado: o servidor a aceita enquanto espera aprovação. */}
        <FontesDoAcompanhamento id={acompanhamento.id} bloqueado={acompanhamento.situacao === 'aprovado'} />

        {!bloqueado && (
          <div className="row rodape">
            {/* Sem Fechar, a folha só saía gravando ou tocando fora dela, e no
                celular não há fora (fase 255). Fechar não grava nada. */}
            <button className="btn ghost" onClick={onFechar}>Fechar</button>
            <button className="btn sec grow" onClick={() => onSalvar(valores, false)}>
              Salvar rascunho
            </button>
            <button className="btn grow" onClick={() => onSalvar(valores, true)}>
              Enviar para aprovação{faltam ? ` (${quantos(faltam, 'eixo', 'eixos')} em branco)` : ''}
            </button>
          </div>
        )}
        {bloqueado && revisa && (
          <div className="row rodape">
            <button className="btn ghost" onClick={onFechar}>Fechar</button>
            <button className="btn sec grow" onClick={onDevolver}>Devolver para correção</button>
            <button className="btn grow" onClick={onAprovar}>Aprovar</button>
          </div>
        )}
        {bloqueado && !revisa && (
          <button className="btn sec block" style={{ marginTop: 16 }} onClick={onFechar}>
            Fechar
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * AS VERSÕES DEVOLVIDAS (fase 181). Quem aprova devolve com motivo, e o texto
 * como estava fica guardado: aqui ele se lê, fechado, ao lado do que está sendo
 * corrigido. Nada se sobrescreve sem rastro.
 */
function VersoesDevolvidas({ id, eixos }: { id: string; eixos: Eixo[] }) {
  const [devolucoes, setDevolucoes] = useState<{ id: string; quem: string | null; em: string;
    motivo: string; eixos: Record<string, string | null> }[]>([]);
  useEffect(() => {
    api<{ devolucoes?: typeof devolucoes }>(`/followups/${id}`)
      .then((r) => setDevolucoes(r.devolucoes ?? [])).catch(() => setDevolucoes([]));
  }, [id]);
  if (!devolucoes.length) return null;
  return (
    <div className="stack">
      {devolucoes.map((d) => (
        <details key={d.id} className="card">
          <summary>
            Devolvido por {d.quem ?? 'quem aprova'} em {new Date(d.em).toLocaleString('pt-BR', {
              day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
              timeZone: 'America/Sao_Paulo' })}: {d.motivo}
          </summary>
          <div className="mutetxt">O texto como estava quando foi devolvido:</div>
          {eixos.map((e) => (
            <p key={e.cod}><b>{e.label}:</b> {d.eixos[e.cod] || 'em branco'}</p>
          ))}
        </details>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* AS FONTES DO ACOMPANHAMENTO (fase 134).                                     */
/* -------------------------------------------------------------------------- */

/* A data em português, no fuso da instituição — `slice` daria o dia em UTC, e
   depois das 21h a fonte de ontem apareceria com a data de hoje.
   *Nota: esta função está escrita em oito telas; ver o achado da fase 134.* */

interface Candidato {
  entidade: string; id: string; tipo: string; origem: string;
  titulo: string; quando: string; autor: string | null;
  classificacao: 'operacional' | 'restrito';
  resumo: string | null; jaEscolhida: boolean;
}

/**
 * O QUE PODE VIRAR FONTE — as três numa lista só.
 *
 * A pergunta §10.7 era de onde a técnica escolhe, e a resposta de 20/09 foi
 * **uma lista só**, com filtro por tipo. Três listas separadas obrigariam quem
 * escreve a lembrar de visitar as três; uma lista ordenada por data é a semana
 * da criança na ordem em que ela aconteceu.
 *
 * O `POST /followups/:id/sources` existia desde a migração 0490 e **nunca teve
 * quem o chamasse** — ele pedia `entidade` e `entityId` digitados à mão, que
 * ninguém tem.
 *
 * O conteúdo de ocorrência restrita NÃO aparece aqui, só a referência: este
 * documento vira folha, e folha se imprime, se anexa e se esquece em cima de uma
 * mesa (é o precedente da fase 121). Quem precisa do texto o lê na tela da
 * ocorrência, onde cada abertura fica registrada — e vê aqui que ela existe, que
 * é o bastante para decidir referenciá-la. Esconder que existe faria a técnica
 * procurar noutro lugar.
 */
function FontesDoAcompanhamento({ id, bloqueado }: { id: string; bloqueado: boolean }) {
  const [dados, setDados] = useState<{
    periodo: { de: string; ate: string };
    tipos: { cod: string; label: string }[];
    candidatos: Candidato[]; aviso: string;
  } | null>(null);
  const [filtro, setFiltro] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState('');

  const carregar = useCallback(async () => {
    try {
      setDados(await api(`/followups/${id}/sources`));
    } catch (e) {
      /* Sem as fontes, o texto continua sendo escrito: a folha não trava. */
      setErro(e instanceof Error ? e.message : 'Não foi possível listar as fontes.');
    }
  }, [id]);
  useEffect(() => { carregar(); }, [carregar]);

  if (!dados) {
    return erro
      ? <p className="mutetxt">{erro}</p>
      : <p className="mutetxt">Carregando o que pode virar fonte…</p>;
  }

  const lista = dados.candidatos.filter((c) => !filtro || c.tipo === filtro);
  const escolhidas = dados.candidatos.filter((c) => c.jaEscolhida);

  async function escolher(c: Candidato) {
    setOcupado(c.id); setErro('');
    try {
      await api(`/followups/${id}/sources`, {
        method: 'POST',
        body: JSON.stringify({
          entidade: c.entidade, entityId: c.id, origem: c.origem,
          autor: c.autor, registradoEm: c.quando, classificacao: c.classificacao,
        }),
      });
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível guardar a fonte.');
    } finally {
      setOcupado('');
    }
  }

  return (
    <>
      <div className="eyebrow">
        Fontes do período · {quantos(escolhidas.length, 'escolhida', 'escolhidas')}
      </div>
      <Explica>{dados.aviso}</Explica>
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}

      <div className="opts">
        <button type="button" className="opt c-med" aria-pressed={filtro === ''}
                onClick={() => setFiltro('')}>
          Tudo
        </button>
        {dados.tipos.map((t) => (
          <button type="button" key={t.cod} className="opt c-med"
                  aria-pressed={filtro === t.cod} onClick={() => setFiltro(t.cod)}>
            {t.label}
          </button>
        ))}
      </div>

      {!lista.length && (
        <p className="mutetxt">
          Nada registrado neste recorte. <b>Sem registro é sem registro</b> — não é
          período ruim, e o texto não deve dizer que foi.
        </p>
      )}

      <div className="stack">
        {lista.map((c) => (
          <article className="card" key={`${c.entidade}:${c.id}`}>
            <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
              <div className="grow">
                <b className="ff">{c.titulo}</b>
                <div className="mutetxt">
                  {c.origem} · {diaEHora(String(c.quando))}
                  {c.autor ? ` · ${c.autor}` : ''}
                </div>
              </div>
              {c.classificacao === 'restrito' && (
                <span className="pill c-warn">Acesso restrito</span>
              )}
            </div>
            {c.resumo && <p style={{ margin: '8px 0 0' }}>{c.resumo}</p>}
            {c.classificacao === 'restrito' && (
              <p className="mutetxt" style={{ margin: '8px 0 0' }}>
                O conteúdo fica na tela da ocorrência, onde cada abertura é registrada.
                Aqui entra a referência.
              </p>
            )}
            <div className="row" style={{ marginTop: 12 }}>
              {c.jaEscolhida ? (
                <span className="pill c-ok">Já é fonte deste acompanhamento</span>
              ) : (
                <button type="button" className="btn sm sec" disabled={bloqueado || ocupado === c.id}
                        onClick={() => escolher(c)}>
                  {ocupado === c.id ? 'Guardando…' : 'Usar como fonte'}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

/**
 * Escolher o tipo e o período.
 *
 * O período abre em "últimos 30 dias" porque é o recorte que a equipe pede em
 * quase todo relatório, e porque tela que abre vazia é tela em que alguém
 * digita a data errada às 23h. A finalidade é obrigatória, e não é
 * formalidade: ela vai impressa no documento e fica registrada com o nome de
 * quem gerou.
 */
/* A história em ordem de data (fase 369): a escolha e a prévia moram num componente só,
   usado aqui e no perfil. */
function FolhaGerar({ tipos, houseId, onFechar, onGerar }: {
  tipos: TipoRelatorio[]; houseId: string;
  onFechar: () => void;
  onGerar: (dados: Record<string, unknown>) => void;
}) {
  const [kind, setKind] = useState('');
  const [de, setDe] = useState(diaLocal(-30));
  const [ate, setAte] = useState(diaLocal());
  const [finalidade, setFinalidade] = useState('');
  const [pessoas, setPessoas] = useState<{ id: string; nome: string }[]>([]);
  const [personId, setPersonId] = useState('');
  /* As partes do Individual completo (fase 368, escolhido pelo dono em 09/12): todas
     marcadas, e quem gera tira o que não quer. */
  const [desmarcadas, setDesmarcadas] = useState<string[]>([]);
  const [escolha, setEscolha] = useState<EscolhaFeita | null>(null);
  const historia = kind === 'historia';

  const tipo = tipos.find((t) => t.cod === kind);
  const precisaPessoa = tipo?.escopo === 'pessoa';
  const partesDoTipo = tipo?.partes ?? null;
  const partes = partesDoTipo ? partesDoTipo.filter((x) => !desmarcadas.includes(x)) : null;
  const pode = historia
    ? !!personId && !!escolha?.carregou && escolha.entram > 0 && !!escolha.de && !!escolha.ate
      && escolha.de <= escolha.ate && finalidade.trim().length >= 10
    : !!kind && !!de && !!ate && de <= ate
      && finalidade.trim().length >= 10 && (!precisaPessoa || !!personId)
      && (!partes || partes.length > 0);

  /* A lista é a da casa, e o relatório leva a casa (fase 331): sem ela, o servidor recusava a
     lista e o relatório da casa, e o botão nunca acendia. */
  useEffect(() => {
    if (!precisaPessoa || pessoas.length) return;
    api<any>(`/people?houseId=${houseId}`)
      .then((r) => setPessoas(Array.isArray(r) ? r : (r?.pessoas ?? [])))
      .catch(() => setPessoas([]));
  }, [precisaPessoa, pessoas.length, houseId]);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-ger"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-ger">Gerar relatório</h3>

        <label className="f" htmlFor="kind">Tipo</label>
        <select id="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">Escolha…</option>
          {tipos.map((t) => (
            <option key={t.cod} value={t.cod}>
              {t.label}{t.exigeAprovacao ? ' (exige aprovação)' : ''}
            </option>
          ))}
        </select>

        {precisaPessoa && (
          <>
            <label className="f" htmlFor="pessoa">Acolhido</label>
            <select id="pessoa" value={personId} onChange={(e) => setPersonId(e.target.value)}>
              <option value="">Escolha…</option>
              {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </>
        )}

        {historia && personId && (
          <EscolhaDaHistoria key={personId} personId={personId} onMudou={setEscolha} />
        )}
        {!historia && (<>
        <div className="row" style={{ gap: 8 }}>
          <div className="grow">
            <label className="f" htmlFor="de">De</label>
            <input id="de" type="date" value={de} onChange={(e) => setDe(e.target.value)} />
          </div>
          <div className="grow">
            <label className="f" htmlFor="ate">Até</label>
            <input id="ate" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
          </div>
        </div>
        {de > ate && <div className="notice c-crit">A data inicial vem depois da final.</div>}
        </>)}

        {partesDoTipo && (
          <fieldset className="partes-do-relatorio">
            <legend className="f">O que entra</legend>
            {partesDoTipo.map((x) => (
              <label key={x} className="check">
                <input type="checkbox" checked={!desmarcadas.includes(x)}
                       onChange={(e) => setDesmarcadas(e.target.checked
                         ? desmarcadas.filter((y) => y !== x) : [...desmarcadas, x])} />
                {x}
              </label>
            ))}
            <p className="mutetxt" style={{ marginBottom: 0 }}>
              A identificação vem sempre, e a avaliação e os encaminhamentos ficam para você escrever.
            </p>
          </fieldset>
        )}
        {partes && partes.length === 0 && (
          <div className="notice c-warn" role="status">Marque ao menos uma parte do relatório.</div>
        )}

        <label className="f" htmlFor="fin">
          Finalidade <small>— vai impressa no documento e fica registrada</small>
        </label>
        <textarea id="fin" value={finalidade} onChange={(e) => setFinalidade(e.target.value)}
                  placeholder="Ex.: instruir audiência concentrada de setembro." />

        <div className="notice c-info" role="status">
          O sistema escreve a parte factual do período com o que a equipe registrou.
          Os campos de avaliação e encaminhamento
          ficam em branco para você escrever, e aparecem marcados no documento.
        </div>

        <div className="row" style={{ gap: 8, marginTop: 16 }}>
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!pode}
                  onClick={() => onGerar(historia && escolha ? {
                    kind, de: escolha.de, ate: escolha.ate, finalidade: finalidade.trim(), houseId, personId,
                    ...(escolha.partes ? { partes: escolha.partes } : {}),
                    ...(escolha.retirados.length ? { retirados: escolha.retirados } : {}),
                  } : {
                    kind, de, ate, finalidade: finalidade.trim(), houseId,
                    ...(precisaPessoa ? { personId } : {}),
                    ...(partes && desmarcadas.length ? { partes } : {}),
                  })}>
            Gerar
          </button>
        </div>
      </div>
    </div>
  );
}

function FolhaEntrega({ relatorio, onFechar, onRegistrar }: {
  relatorio: Relatorio; onFechar: () => void;
  onRegistrar: (corpo: Record<string, unknown>) => void;
}) {
  const [destino, setDestino] = useState('');
  const [meio, setMeio] = useState(MEIOS[0]);
  const [protocolo, setProtocolo] = useState('');

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-ent"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-ent">Registrar entrega · {relatorio.tipo}</h3>
        <div className="notice c-med">
          O sistema não envia nada para fora. Aqui se registra que <b>uma pessoa</b>
          entregou — com nome, destinatário, meio e horário.
        </div>

        <label className="f" htmlFor="ent-dest">Destinatário</label>
        <input id="ent-dest" value={destino} onChange={(e) => setDestino(e.target.value)}
               placeholder="Ex.: 1ª Vara da Infância e Juventude" />

        <label className="f" htmlFor="ent-meio">Meio</label>
        <select id="ent-meio" value={meio} onChange={(e) => setMeio(e.target.value)}>
          {MEIOS.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>

        <label className="f" htmlFor="ent-prot">Protocolo <small>— opcional</small></label>
        <input id="ent-prot" value={protocolo} onChange={(e) => setProtocolo(e.target.value)} />

        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!destino.trim()}
                  onClick={() => onRegistrar({ destino, meio, protocolo })}>
            Registrar entrega
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * O RASTRO DE UM REGISTRO — a segunda entrada da auditoria (fase 112).
 *
 * Entra-se pelo DOCUMENTO, e não por quem agiu. A finalidade é o que essa tela
 * existe para mostrar: exportar um relatório exige dizer para quê, e é isso
 * que alguém vai querer ler quando a cópia aparecer onde não devia.
 *
 * Lista vazia não é erro, e a frase diz isso: pode não ter saído nenhuma cópia.
 */
const LEEM_AUDITORIA = ['coordenador', 'gestor_geral', 'admin_tecnico'];

interface LinhaDeRastro {
  id: string; acao: string; codigo: string; quando: string; por: string;
  finalidade: string | null;
}

function FolhaRastroDoRegistro({ titulo, carregar, onFechar }: {
  titulo: string; carregar: () => Promise<{ linhas: LinhaDeRastro[] }>; onFechar: () => void;
}) {
  const [linhas, setLinhas] = useState<LinhaDeRastro[] | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    let vivo = true;
    carregar()
      .then((d) => { if (vivo) setLinhas(d.linhas); })
      .catch((e) => { if (vivo) setErro(e instanceof Error ? e.message : 'Não foi possível abrir.'); });
    return () => { vivo = false; };
  }, []);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-rastro"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-rastro">Quem mexeu · {titulo}</h3>
        <p className="mutetxt">
          O rastro é do documento. <b>Não existe busca por pessoa</b> — a mesma tabela que
          responde "por onde esta cópia saiu" responderia "tudo o que fulano fez ontem".
        </p>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {!linhas && !erro && <p className="mutetxt">Abrindo…</p>}
        {linhas && linhas.length === 0 && (
          <p className="mutetxt">
            Nenhuma cópia saiu, e nada foi aberto. A lista vazia é informação — não é erro.
          </p>
        )}
        <div className="stack">
          {(linhas ?? []).map((l) => (
            <div className="card" key={l.id}>
              <div className="row">
                <span className={`pill ${l.finalidade ? 'c-med' : 'c-info'}`}>{l.acao}</span>
                <span className="mutetxt grow">{l.por}</span>
                <span className="mutetxt">{quando(l.quando)}</span>
              </div>
              {l.finalidade && (
                <div className="bloco"><small>Finalidade declarada</small>{l.finalidade}</div>
              )}
            </div>
          ))}
        </div>
        <div className="row rodape">
          <button className="btn grow" onClick={onFechar}>Fechar</button>
        </div>
      </div>
    </div>
  );
}
