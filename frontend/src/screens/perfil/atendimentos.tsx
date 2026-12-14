/** A aba Atendimentos do perfil: os atendimentos da equipe técnica, em linha, com os documentos do dossiê. */
import { useCallback, useEffect, useState } from 'react';
import { baixarArquivo, entregarArquivo } from '../../documentos';
import {
AREAS_DO_ATENDIMENTO,MAXIMO_DE_ANEXOS_DO_ATENDIMENTO,QUEM_REGISTRA_ATENDIMENTO,
ONDE_FOI_O_ATENDIMENTO,QUEM_BAIXA_ATENDIMENTOS,FORMAS_DO_ATENDIMENTO,MAXIMO_DE_PARTICIPANTES
} from '../../../../backend/src/modules/people/atendimento-tecnico.regra';
import { OQueFalta } from '../../o-que-falta';
import { api } from '../../api';
import {
AnexosDaMensagem,Escolhido,FolhaArquivo,base64De
} from '../../anexos';
import { recusaDosAnexos } from '../../../../backend/src/kernel/arquivos/anexos-da-mensagem.regra';
import { dia, diaEHora } from '../../rotulos';
import { Icone } from '../../icones';
import { quantos } from '../../../../backend/src/kernel/common/quantos';
import { useAosPoucos } from '../../aos-poucos';
import { dataNaInstituicao } from '../../../../backend/src/kernel/common/tempo';
import { CATEGORIA, hojeISO } from './comum';
import type { Resumo } from './comum';
import { duracao, Contas } from './geral';

/**
 * OS ATENDIMENTOS DA EQUIPE TÉCNICA (fase 218, pedido de 14/10).
 *
 * A psicóloga, a psicopedagoga, a assistente social registram o atendimento da
 * criança: a área, o dia, o que foi trabalhado, e os arquivos (o desenho
 * fotografado, a folha da atividade, o relatório digitalizado). Fica no perfil,
 * para a equipe técnica e a coordenação, e entra como fonte do acompanhamento.
 */
interface AtendimentoTecnico {
  id: string; area: string; areaRotulo: string; dia: string; relato: string; por: string;
  /** A hora em que aconteceu (fase 275); nula nos de antes. E quando foi registrado. */
  hora?: string | null; registradoEm?: string;
  anexos: { id: string; nome: string; tipo: string; tamanho: number; legenda: string | null }[];
  /** Fase 284: onde foi, interno ou externo, e quem atendeu quando não foi quem registrou. */
  local?: string | null; ondeFoi?: string | null; ondeFoiRotulo?: string | null;
  profissional?: string | null; podeAnexar?: boolean;
  /** Fase 309: a forma e quem mais participou do mesmo atendimento. */
  forma?: string | null; formaRotulo?: string | null; participantes?: string[]; participantesFora?: number;
}
/** O documento do dossiê como chega da rota (fase 305: só o que a linha usa). */
interface DocumentoDoDossieNaLinha {
  id: string; titulo: string; anexadoEm: string; anexadoPor: string; categoria?: string | null;
  emitidoEm: string | null; validoAte: string | null; arquivo: { nome: string } | null;
}
interface DocumentoNaLinha {
  id: string; titulo: string; categoria: string; restrita: boolean; dia: string; em: string; por: string;
  arquivo: string; emitidoEm: string | null; validoAte: string | null;
}
type ItemDaLinha =
  | { tipo: 'atendimento'; id: string; dia: string; chave: string; a: AtendimentoTecnico }
  | { tipo: 'documento'; id: string; dia: string; chave: string; d: DocumentoNaLinha };
/** A hora do instante no fuso de quem olha, para a ordem da linha. */
const horaLocal = (instante: string) => {
  const d = new Date(instante);
  return Number.isNaN(d.getTime()) ? '00:00' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export function AtendimentosDaEquipeTecnica({ personId, nome, papel, houseId }: { personId: string; nome: string; papel: string; houseId?: string }) {
  const [lista, setLista] = useState<AtendimentoTecnico[] | null>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [registrando, setRegistrando] = useState(false);
  const [vendo, setVendo] = useState<{ id: string; nome: string } | null>(null);
  /* Fase 305: os documentos do dossiê na mesma linha, e o que está aberto deles. */
  const [docs, setDocs] = useState<DocumentoNaLinha[]>([]);
  const [vendoDoc, setVendoDoc] = useState<{ id: string; nome: string } | null>(null);
  const [juntandoEm, setJuntandoEm] = useState<AtendimentoTecnico | null>(null);
  const [baixando, setBaixando] = useState(false);
  /** O filtro por área: a psicopedagoga lê os dela sem perder os outros de vista. */
  const [area, setArea] = useState('');
  /* A BUSCA (fase 275, pedido de 05/11): por palavra (o que foi trabalhado, a área,
     quem atendeu, o nome do arquivo) e por período. Tudo aqui na tela, sobre os
     atendimentos desta criança, que já chegaram inteiros. */
  const [busca, setBusca] = useState('');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const carregar = useCallback(async () => {
    try { setLista(await api<AtendimentoTecnico[]>(`/people/${personId}/technical-sessions`)); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível abrir os atendimentos.'); }
  }, [personId]);
  useEffect(() => { void carregar(); }, [carregar]);
  /* O dossiê devolve só o que quem pergunta pode ver: a área restrita não chega a quem não a lê. */
  useEffect(() => {
    api<{ categorias: { label: string; restrita: boolean; itens: { documentos: DocumentoDoDossieNaLinha[] }[] }[];
          avulsos: DocumentoDoDossieNaLinha[] }>(`/people/${personId}/dossie`)
      .then((d) => {
        const vistos = new Set<string>();
        const lista: DocumentoNaLinha[] = [];
        const por = (x: DocumentoDoDossieNaLinha, categoria: string, restrita: boolean) => {
          if (!x.arquivo || vistos.has(x.id)) return;
          vistos.add(x.id);
          lista.push({ id: x.id, titulo: x.titulo, categoria, restrita, dia: dataNaInstituicao(new Date(x.anexadoEm)), em: x.anexadoEm,
            por: x.anexadoPor, arquivo: x.arquivo.nome, emitidoEm: x.emitidoEm, validoAte: x.validoAte });
        };
        for (const c of d.categorias) for (const it of c.itens) for (const x of it.documentos) por(x, c.label, c.restrita);
        /* O avulso tem a categoria dele (fase 368: saía "Outros documentos" para a certidão). */
        for (const x of d.avulsos) por(x, CATEGORIA[x.categoria ?? ''] ?? 'Outros documentos', false);
        setDocs(lista);
      })
      .catch(() => setDocs([]));
  }, [personId]);

  /* O relatório é LINEAR: o mais novo em cima, e quem lê desce no tempo. O
     servidor já devolve nesta ordem; a tela garante, porque é o contrato. No
     mesmo dia, a hora decide (fase 275); sem hora, o registro mais novo. */
  const todos = [...(lista ?? [])].sort((a, b) =>
    b.dia.localeCompare(a.dia) || (b.hora ?? '').localeCompare(a.hora ?? '')
    || String(b.registradoEm ?? '').localeCompare(String(a.registradoEm ?? '')));
  const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
  const buscando = palavras.length > 0 || !!de || !!ate;
  const mostrados = todos
    .filter((a) => !area || a.area === area)
    .filter((a) => (!de || a.dia >= de) && (!ate || a.dia <= ate))
    .filter((a) => {
      if (!palavras.length) return true;
      const texto = semAcento([a.relato, a.areaRotulo, a.por, a.local ?? '', a.profissional ?? '', ...a.anexos.map((x) => `${x.nome} ${x.legenda ?? ''}`)].join(' '));
      return palavras.every((p) => texto.includes(p));
    });
  /* A linha inteira (fase 305): os atendimentos filtrados e os documentos, pela data e pela hora. O filtro
     por área esconde os documentos, que não são de área; o de Documentos mostra só eles. */
  const docsMostrados = area && area !== 'documentos' ? [] : docs
    .filter((d) => (!de || d.dia >= de) && (!ate || d.dia <= ate))
    .filter((d) => !palavras.length || palavras.every((p) => semAcento(`${d.titulo} ${d.categoria} ${d.por} ${d.arquivo}`).includes(p)));
  const linha: ItemDaLinha[] = [
    ...(area === 'documentos' ? [] : mostrados).map((a) => ({ tipo: 'atendimento' as const, id: a.id, dia: a.dia, chave: `${a.dia}T${a.hora ?? '00:00'}|${a.registradoEm ?? ''}`, a })),
    ...docsMostrados.map((d) => ({ tipo: 'documento' as const, id: d.id, dia: d.dia, chave: `${d.dia}T${horaLocal(d.em)}|${d.em}`, d })),
  ].sort((x, y) => y.chave.localeCompare(x.chave));
  /* Os mais recentes, e os antigos aos poucos (fase 368): cinco anos eram 82 mil pixels. */
  const aosPoucos = useAosPoucos(linha);
  const hoje = hojeISO();
  const ultimo = todos[0];
  const desdeUltimo = ultimo
    ? Math.round((Date.parse(`${hoje}T12:00:00Z`) - Date.parse(`${ultimo.dia}T12:00:00Z`)) / 86_400_000) : null;
  const porArea = AREAS_DO_ATENDIMENTO
    .map((a) => ({ ...a, n: todos.filter((x) => x.area === a.cod).length }))
    .filter((a) => a.n > 0);
  const noMes = todos.filter((a) => a.dia.slice(0, 7) === hoje.slice(0, 7)).length;
  const comArquivo = todos.reduce((t, a) => t + a.anexos.length, 0);
  /* Os meses em bloco: "outubro de 2026" separa o relatório como o caderno separava. */
  const mesDe = (d: string) => {
    const m = new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    return m.charAt(0).toUpperCase() + m.slice(1);
  };

  return (
    <section className="atendimentos-tecnicos" aria-label="Atendimentos da equipe técnica" id="perfil-atendimentos">
      {lista && lista.length > 0 && (
        <Contas titulo={`Os atendimentos de ${nome} em números`} itens={[
          { n: todos.length, rotulo: 'atendimentos registrados' },
          { n: noMes, rotulo: 'neste mês' },
          { n: desdeUltimo == null ? '' : desdeUltimo === 0 ? 'Hoje' : duracao(desdeUltimo), rotulo: 'desde o último atendimento' },
          { n: comArquivo, rotulo: 'arquivos anexados' },
          ...porArea.map((a) => ({ n: a.n, rotulo: a.label.toLowerCase() })),
        ]} />
      )}
      <div className="eyebrow">O relatório dos atendimentos, o mais recente em cima</div>
      <div className="card stack">
        <p className="mutetxt" style={{ margin: 0 }}>
          Psicologia, psicopedagogia, Assistência Social e pedagogia. Cada atendimento entra aqui com
          o dia, a área, onde foi, quem atendeu e o que foi trabalhado. Leem a equipe técnica, a coordenação e a gestão, e
          cada arquivo aberto fica registrado.
        </p>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {aviso && <div className="notice c-ok" role="status">{aviso}</div>}
        {QUEM_REGISTRA_ATENDIMENTO.includes(papel) && (
          <button data-acolhe-abre="" className="btn block" onClick={() => setRegistrando(true)}>
            <Icone nome="escrever" /> Registrar atendimento da equipe técnica
          </button>
        )}
        {lista && lista.length > 0 && (
          <div className="busca-atendimentos" role="search" aria-label="Buscar nos atendimentos">
            <label className="f" htmlFor="at-busca">Buscar nos atendimentos</label>
            <input id="at-busca" type="search" value={busca} data-sem-ditado=""
                   placeholder="Uma palavra: escola, visita, desenho, o nome de quem atendeu"
                   onChange={(e) => setBusca(e.target.value)} />
            <div className="busca-periodo">
              <label className="f">De
                <input type="date" value={de} max={ate || undefined} onChange={(e) => setDe(e.target.value)} />
              </label>
              <label className="f">Até
                <input type="date" value={ate} min={de || undefined} onChange={(e) => setAte(e.target.value)} />
              </label>
            </div>
            {buscando && (
              <div className="row">
                <span className="mutetxt grow" role="status">
                  {quantos(mostrados.length, 'atendimento encontrado', 'atendimentos encontrados')} de {todos.length}
                </span>
                <button type="button" className="btn sm ghost"
                        onClick={() => { setBusca(''); setDe(''); setAte(''); }}>Limpar a busca</button>
              </div>
            )}
          </div>
        )}
        {porArea.length + (docs.length ? 1 : 0) > 1 && (
          <div className="opts" role="group" aria-label="Mostrar os atendimentos de">
            <button type="button" className="opt c-other" aria-pressed={!area} onClick={() => setArea('')}>
              Todas as áreas
            </button>
            {porArea.map((a) => (
              <button key={a.cod} type="button" className="opt c-other" aria-pressed={area === a.cod}
                      onClick={() => setArea(area === a.cod ? '' : a.cod)}>
                {a.label} · {a.n}
              </button>
            ))}
            {docs.length > 0 && (
              <button type="button" className="opt c-other" aria-pressed={area === 'documentos'}
                      onClick={() => setArea(area === 'documentos' ? '' : 'documentos')}>
                Documentos · {docs.length}
              </button>
            )}
          </div>
        )}
        {lista && lista.length === 0 && (
          <p className="mutetxt" style={{ margin: 0 }}>Nenhum atendimento da equipe técnica registrado com {nome} ainda.</p>
        )}
        {lista && lista.length > 0 && linha.length === 0 && (
          <p className="mutetxt" style={{ margin: 0 }}>Nenhum atendimento com essa busca. Tente outra palavra ou outro período.</p>
        )}
        {/* A LINHA DO PERFIL (fase 305, pedido de 10/11): o atendimento e o documento posto no dossiê
            na mesma linha, o mais novo em cima, cada um num cartão com a faixa do que é e da data,
            quem cadastrou, os campos em grade, o relato e os arquivos à vista com o olho. */}
        <ol className="relatorio-tecnico linha-do-perfil">
          {aosPoucos.mostrados.map((item, i) => (
            <li key={`${item.tipo}-${item.id}`} className={item.tipo === 'atendimento' ? 'linha-atendimento' : 'linha-documento'}>
              {(i === 0 || mesDe(linha[i - 1].dia) !== mesDe(item.dia)) && (
                <div className="relatorio-mes">{mesDe(item.dia)}</div>
              )}
              <div className="linha-passo">
                <span className={`linha-ponto faixa-${item.tipo === 'atendimento' ? item.a.area : 'documento'}`} aria-hidden="true">
                  <Icone nome={item.tipo === 'atendimento' ? 'pessoa' : 'documento'} />
                </span>
                {item.tipo === 'atendimento' ? (() => { const a = item.a; return (
                  <article className="cartao-linha" aria-label={`Atendimento de ${a.areaRotulo}, ${dia(a.dia)}`}>
                    <header className="cartao-cabeca">
                      <span className={`cartao-faixa faixa-${a.area}`}>
                        <b>Atendimento · {a.areaRotulo}</b><span>{dia(a.dia)}</span>
                      </span>
                      <span className="cartao-restrito"><Icone nome="cadeado" /> Equipe técnica</span>
                    </header>
                    {/* De quem é e quem escreveu (fase 380, escolhido pelo dono em 14/12): uma linha em
                        destaque, centrada, com o nome da criança e só o nome de quem registrou, sem a
                        função. No atendimento em grupo, o mesmo relato aparece em vários perfis, e esta
                        linha diz de qual criança é o cartão aberto. */}
                    <p className="cartao-de-quem">
                      <b>{nome}</b> <span aria-hidden="true">·</span> registrado por <b>{a.por}</b>
                    </p>
                    <dl className="cartao-campos">
                      <div><dt>Área</dt><dd>{a.areaRotulo}</dd></div>
                      <div><dt>Data e hora</dt><dd>{dia(a.dia)}{a.hora ? ` às ${a.hora}` : ''}</dd></div>
                      <div><dt>Onde</dt><dd>{[a.ondeFoiRotulo, a.local].filter(Boolean).join(', ') || 'Não informado'}</dd></div>
                      <div><dt>Quem atendeu</dt><dd>{a.profissional ? `Atendimento por ${a.profissional}` : a.por}</dd></div>
                      {a.formaRotulo && <div><dt>Forma</dt><dd>{a.formaRotulo}</dd></div>}
                      {((a.participantes ?? []).length > 0 || (a.participantesFora ?? 0) > 0) && (
                        <div><dt>Participou também</dt><dd>{[
                          ...(a.participantes ?? []),
                          ...((a.participantesFora ?? 0) > 0
                            ? [quantos(a.participantesFora ?? 0, 'mais uma criança que hoje não está no seu alcance', 'mais crianças que hoje não estão no seu alcance')]
                            : []),
                        ].join(', ')}</dd></div>
                      )}
                    </dl>
                    <div className="cartao-relato">
                      <div className="cartao-rotulo">Relato do atendimento</div>
                      <div className="relatorio-texto">{a.relato}</div>
                    </div>
                    {a.registradoEm && <div className="mutetxt">Registrado em {diaEHora(a.registradoEm)}</div>}
                    <div className="cartao-arquivos">
                      <div className="row cartao-arquivos-cabeca">
                        <span className="cartao-rotulo grow">
                          <Icone nome="anexo" /> {a.anexos.length ? quantos(a.anexos.length, 'arquivo', 'arquivos') : 'Sem arquivo'}
                        </span>
                        {a.podeAnexar && (
                          <button type="button" className="btn sm ghost" onClick={() => setJuntandoEm(a)}>Juntar arquivo</button>
                        )}
                      </div>
                      {a.anexos.map((x) => (
                        <div key={x.id} className="row cartao-arquivo">
                          <span className="grow">{x.legenda || x.nome}</span>
                          <button className="btn sm sec olho" aria-label={`Abrir ${x.legenda || x.nome}`}
                                  onClick={() => setVendo({ id: x.id, nome: x.legenda || x.nome })}>
                            <Icone nome="olho" /> Ver
                          </button>
                        </div>
                      ))}
                    </div>
                  </article>
                ); })() : (() => { const d = item.d; return (
                  <article className="cartao-linha" aria-label={`Documento ${d.titulo}, ${dia(d.dia)}`}>
                    <header className="cartao-cabeca">
                      <span className="cartao-faixa faixa-documento">
                        <b>Documento · {d.categoria}</b><span>{dia(d.dia)}</span>
                      </span>
                      <span className="cartao-quem">Cadastrado por <b>{d.por}</b></span>
                      {d.restrita && <span className="cartao-restrito"><Icone nome="cadeado" /> Área restrita</span>}
                    </header>
                    <dl className="cartao-campos">
                      <div><dt>Nome</dt><dd>{d.titulo}</dd></div>
                      <div><dt>Inserido em</dt><dd>{diaEHora(d.em)}</dd></div>
                      {d.emitidoEm && <div><dt>Emitido em</dt><dd>{dia(d.emitidoEm)}</dd></div>}
                      {d.validoAte && <div><dt>Válido até</dt><dd>{dia(d.validoAte)}</dd></div>}
                    </dl>
                    <div className="cartao-arquivos">
                      <div className="row cartao-arquivo">
                        <span className="grow">{d.arquivo}</span>
                        <button className="btn sm sec olho" aria-label={`Abrir ${d.titulo}`}
                                onClick={() => setVendoDoc({ id: d.id, nome: d.titulo })}>
                          <Icone nome="olho" /> Ver
                        </button>
                      </div>
                    </div>
                  </article>
                ); })()}
              </div>
            </li>
          ))}
        </ol>
        {aosPoucos.botao}
        {QUEM_BAIXA_ATENDIMENTOS.includes(papel) && lista && lista.length > 0 && (
          <button type="button" className="btn sec block" onClick={() => setBaixando(true)}>
            Baixar os atendimentos em Word
          </button>
        )}
      </div>
      {baixando && (
        <FolhaBaixarAtendimentos personId={personId} nome={nome} onFechar={() => setBaixando(false)}
          onBaixado={(msg) => { setBaixando(false); setAviso(msg); }} />
      )}
      {juntandoEm && (
        <FolhaJuntarAoAtendimento atendimento={juntandoEm} onFechar={() => setJuntandoEm(null)}
          onJuntado={async (msg) => { setJuntandoEm(null); setAviso(msg); await carregar(); }} />
      )}
      {registrando && (
        <FolhaAtendimentoTecnico personId={personId} nome={nome} houseId={houseId} onFechar={() => setRegistrando(false)}
          onRegistrado={async (msg) => { setRegistrando(false); setAviso(msg); await carregar(); }} />
      )}
      {vendo && (
        <FolhaArquivo titulo={vendo.nome} legenda="A abertura fica registrada com o seu nome e o horário."
          carregar={() => api(`/people/technical-sessions/attachments/${vendo.id}/file`)}
          onBaixar={async () => {
            const a = await api<{ nome: string; tipo: string; conteudo: string }>(
              `/people/technical-sessions/attachments/${vendo.id}/download`, { method: 'POST' });
            baixarArquivo(a.nome, a.tipo, a.conteudo);
          }}
          onFechar={() => setVendo(null)} />
      )}
      {vendoDoc && (
        <FolhaArquivo titulo={vendoDoc.nome} legenda="A abertura fica registrada com o seu nome e o horário."
          carregar={() => api(`/people/${personId}/documents/${vendoDoc.id}/file`)}
          onBaixar={async () => {
            const a = await api<{ nome: string; tipo: string; conteudo: string }>(
              `/people/${personId}/documents/${vendoDoc.id}/download`, { method: 'POST' });
            baixarArquivo(a.nome, a.tipo, a.conteudo);
          }}
          onFechar={() => setVendoDoc(null)} />
      )}
    </section>
  );
}

/** Juntar o arquivo que faltou a um atendimento (fase 284): só quem o registrou. */
function FolhaJuntarAoAtendimento({ atendimento, onFechar, onJuntado }: {
  atendimento: AtendimentoTecnico; onFechar: () => void; onJuntado: (aviso: string) => void;
}) {
  const [arquivos, setArquivos] = useState<Escolhido[]>([]);
  const [legendas, setLegendas] = useState<string[]>([]);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const resta = MAXIMO_DE_ANEXOS_DO_ATENDIMENTO - atendimento.anexos.length;
  const pode = arquivos.length > 0 && !enviando && !recusaDosAnexos(arquivos.map((a) => a.tamanho));
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-junta"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-junta">Juntar arquivo ao atendimento</h3>
        <p className="mutetxt">{atendimento.areaRotulo}, {dia(atendimento.dia)}. O atendimento fica como está; o arquivo entra com a hora de agora.</p>
        <AnexosDaMensagem id="junta-arq" anexos={arquivos} maximo={Math.max(resta, 0)}
          aceita="application/pdf,image/jpeg,image/png,image/heic,image/heif"
          rotulo="Arquivos (o desenho, a folha da atividade, um relatório)"
          onMudar={(lista) => {
            setLegendas((ls) => lista.map((a) => { const k = arquivos.indexOf(a); return k >= 0 ? ls[k] ?? '' : ''; }));
            setArquivos(lista);
          }}
          extra={(a, i) => (
            <input aria-label={`O que é ${a.nome}`} placeholder="O que é (opcional)" value={legendas[i] ?? ''}
                   maxLength={80}
                   onChange={(e) => setLegendas((ls) => arquivos.map((_, j) => (j === i ? e.target.value : ls[j] ?? '')))} />
          )} />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[
          arquivos.length === 0 && 'escolher o arquivo',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode} onClick={async () => {
            setErro(''); setEnviando(true);
            try {
              const r = await api<{ aviso: string }>(`/people/technical-sessions/${atendimento.id}/attachments`, {
                method: 'POST', body: JSON.stringify({ anexos: arquivos.map((a, i) => ({
                  conteudo: base64De(a.dataUrl), nomeArquivo: a.nome, legenda: (legendas[i] ?? '').trim() || undefined })) }),
              });
              onJuntado(r.aviso);
            } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível juntar o arquivo.'); }
            finally { setEnviando(false); }
          }}>{enviando ? 'Juntando…' : 'Juntar ao atendimento'}</button>
        </div>
      </div>
    </div>
  );
}

/**
 * Baixar os atendimentos de um período em Word (fase 284): este mês, o mês passado,
 * todo o acolhimento ou as datas escolhidas, com a finalidade, que fica registrada.
 */
function FolhaBaixarAtendimentos({ personId, nome, onFechar, onBaixado }: {
  personId: string; nome: string; onFechar: () => void; onBaixado: (aviso: string) => void;
}) {
  const hoje = hojeISO();
  const inicioDoMes = `${hoje.slice(0, 7)}-01`;
  const passado = new Date(`${inicioDoMes}T12:00:00Z`); passado.setUTCMonth(passado.getUTCMonth() - 1);
  const inicioPassado = passado.toISOString().slice(0, 10);
  const fimPassado = new Date(Date.parse(`${inicioDoMes}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const [recorte, setRecorte] = useState<'mes' | 'passado' | 'todo' | 'datas'>('mes');
  const [de, setDe] = useState(inicioDoMes);
  const [ate, setAte] = useState(hoje);
  const [finalidade, setFinalidade] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const periodo = recorte === 'mes' ? { de: inicioDoMes, ate: hoje }
    : recorte === 'passado' ? { de: inicioPassado, ate: fimPassado }
    : recorte === 'todo' ? { de: null, ate: null } : { de, ate };
  const pode = !enviando && finalidade.trim().length >= 10 && (recorte !== 'datas' || (!!de && !!ate && de <= ate));
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-baixa-at"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-baixa-at">Baixar os atendimentos de {nome}</h3>
        <p className="mutetxt">
          Em Word, com o que foi trabalhado e a lista dos arquivos. É documento restrito: a finalidade fica
          registrada com o seu nome.
        </p>
        <label className="f">O período</label>
        <div className="opts" role="group" aria-label="O período">
          {([['mes', 'Este mês'], ['passado', 'Mês passado'], ['todo', 'Todo o acolhimento'], ['datas', 'Escolher as datas']] as const)
            .map(([cod, rot]) => (
              <button type="button" key={cod} className="opt c-other" aria-pressed={recorte === cod}
                      onClick={() => setRecorte(cod)}>{rot}</button>
            ))}
        </div>
        {recorte === 'datas' && (
          <div className="busca-periodo">
            <label className="f">De <input type="date" value={de} max={ate || undefined} onChange={(e) => setDe(e.target.value)} /></label>
            <label className="f">Até <input type="date" value={ate} min={de || undefined} onChange={(e) => setAte(e.target.value)} /></label>
          </div>
        )}
        <label className="f" htmlFor="baixa-at-fin">Para quê</label>
        <textarea id="baixa-at-fin" value={finalidade} onChange={(e) => setFinalidade(e.target.value)}
                  placeholder="Ex.: estudo de caso na reunião da equipe técnica; relatório ao Juízo." />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[
          finalidade.trim().length < 10 && 'escrever para que é o documento, com pelo menos 10 letras',
          recorte === 'datas' && (!de || !ate || de > ate) && 'escolher o período, com o começo antes do fim',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode} onClick={async () => {
            setErro(''); setEnviando(true);
            try {
              const r = await api<{ nomeArquivo: string; conteudoBase64: string; aviso: string }>(
                `/people/${personId}/technical-sessions/export`,
                { method: 'POST', body: JSON.stringify({ ...periodo, finalidade: finalidade.trim() }) });
              entregarArquivo(r.nomeArquivo, r.conteudoBase64);
              onBaixado(r.aviso);
            } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível gerar o documento.'); }
            finally { setEnviando(false); }
          }}>{enviando ? 'Gerando…' : 'Baixar em Word'}</button>
        </div>
      </div>
    </div>
  );
}

export function FolhaAtendimentoTecnico({ personId, nome, houseId, onFechar, onRegistrado, soComportamental = false }: {
  personId: string; nome: string; houseId?: string; onFechar: () => void; onRegistrado: (aviso: string) => void;
  /** Pelo plantão (fase 307): a área já vem escolhida, e é a única. */
  soComportamental?: boolean;
}) {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const [area, setArea] = useState(soComportamental ? 'comportamental' : '');
  const [areaOutra, setAreaOutra] = useState('');
  const [quando, setQuando] = useState(hoje);
  /* A hora do atendimento (fase 275): já vem com a hora de agora, para corrigir se foi antes. */
  const [hora, setHora] = useState(() => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()));
  const [relato, setRelato] = useState('');
  /* Fase 284: onde foi e quem atendeu. */
  const [ondeFoi, setOndeFoi] = useState('');
  const [local, setLocal] = useState('');
  const [profissional, setProfissional] = useState('');
  /* Fase 309: a forma, e as outras crianças da casa no mesmo atendimento. */
  const [forma, setForma] = useState('individual');
  const [juntas, setJuntas] = useState<string[]>([]);
  const [daCasa, setDaCasa] = useState<{ id: string; nome: string }[] | null>(null);
  const comOutras = forma === 'coletivo' || forma === 'familiar';
  useEffect(() => {
    if (!comOutras || daCasa || !houseId) return;
    void api<Resumo[]>(`/people?houseId=${houseId}`)
      .then((l) => setDaCasa(l.filter((k) => k.id !== personId).map((k) => ({ id: k.id, nome: k.nome }))))
      .catch(() => setDaCasa([]));
  }, [comOutras, daCasa, houseId, personId]);
  const [arquivos, setArquivos] = useState<Escolhido[]>([]);
  /* A legenda de cada arquivo, na mesma ordem (o desenho da família, a folha da leitura). */
  const [legendas, setLegendas] = useState<string[]>([]);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const pode = !!area && /^\d{2}:\d{2}$/.test(hora) && (area !== 'outra' || areaOutra.trim().length >= 3) && relato.trim().length >= 10 && !enviando
    && !!ondeFoi && local.trim().length >= 2
    && (forma !== 'coletivo' || juntas.length > 0)
    && !recusaDosAnexos(arquivos.map((a) => a.tamanho));

  async function guardar() {
    setErro(''); setEnviando(true);
    try {
      const r = await api<{ aviso: string }>(`/people/${personId}/technical-sessions`, {
        method: 'POST',
        body: JSON.stringify({
          area, areaOutra: area === 'outra' ? areaOutra.trim() : undefined, dia: quando, hora, relato: relato.trim(),
          ondeFoi, local: local.trim(), profissional: profissional.trim() || undefined,
          forma, participantes: comOutras ? juntas : [],
          anexos: arquivos.map((a, i) => ({ conteudo: base64De(a.dataUrl), nomeArquivo: a.nome,
                                            legenda: (legendas[i] ?? '').trim() || undefined })),
        }),
      });
      onRegistrado(r.aviso);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível registrar o atendimento.');
    } finally { setEnviando(false); }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-atend"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-atend">{soComportamental ? 'Atendimento comportamental da casa' : 'Atendimento da equipe técnica'} · {nome}</h3>
        {soComportamental ? (
          <p className="mutetxt">A conversa sobre o que aconteceu e o combinado dali para frente. Só os fatos e o combinado, sem julgar a criança.</p>
        ) : (
          <>
            <label className="f">A área</label>
            <div className="opts">
              {AREAS_DO_ATENDIMENTO.map((a) => (
                <button type="button" key={a.cod} className="opt c-other" aria-pressed={area === a.cod}
                        onClick={() => setArea(a.cod)}>{a.label}</button>
              ))}
            </div>
          </>
        )}
        {area === 'outra' && (
          <>
            <label className="f" htmlFor="at-outra">Qual área</label>
            <input id="at-outra" value={areaOutra} maxLength={60} onChange={(e) => setAreaOutra(e.target.value)} />
          </>
        )}
        <label className="f">A forma</label>
        <div className="opts">
          {FORMAS_DO_ATENDIMENTO.map((f) => (
            <button type="button" key={f.cod} className="opt c-other" aria-pressed={forma === f.cod}
                    onClick={() => setForma(f.cod)}>{f.label}</button>
          ))}
        </div>
        {comOutras && (
          <fieldset className="participantes">
            <legend className="f">{forma === 'coletivo' ? 'As outras crianças do atendimento' : 'Irmãos da casa no atendimento (se houver)'}</legend>
            {daCasa === null ? <p className="mutetxt">Carregando as crianças da casa…</p>
              : daCasa.length === 0 ? <p className="mutetxt">Não há outras crianças na casa.</p>
              : daCasa.map((k) => (
                <label key={k.id} className="participante">
                  <input type="checkbox" checked={juntas.includes(k.id)}
                         disabled={!juntas.includes(k.id) && juntas.length >= MAXIMO_DE_PARTICIPANTES}
                         onChange={(e) => setJuntas((js) => e.target.checked ? [...js, k.id] : js.filter((x) => x !== k.id))} />
                  {k.nome}
                </label>
              ))}
            {juntas.length > 0 && (
              <p className="mutetxt">O atendimento vai para o perfil de {nome} e de cada criança marcada, com os mesmos arquivos.</p>
            )}
          </fieldset>
        )}
        <div className="busca-periodo">
          <label className="f" htmlFor="at-dia">O dia
            <input id="at-dia" type="date" value={quando} max={hoje} onChange={(e) => setQuando(e.target.value)} />
          </label>
          <label className="f" htmlFor="at-hora">A hora
            <input id="at-hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </label>
        </div>
        <label className="f">Onde foi</label>
        <div className="opts">
          {ONDE_FOI_O_ATENDIMENTO.map((o) => (
            <button type="button" key={o.cod} className="opt c-other" aria-pressed={ondeFoi === o.cod}
                    onClick={() => setOndeFoi(o.cod)}>{o.label}</button>
          ))}
        </div>
        <label className="f" htmlFor="at-local">O local</label>
        <input id="at-local" value={local} maxLength={120} onChange={(e) => setLocal(e.target.value)}
               placeholder={ondeFoi === 'externo' ? 'Ex.: UBS do bairro; CAPSi; casa da avó' : 'Ex.: sala de atendimento; sala individual; sala de recursos'} />
        <label className="f" htmlFor="at-prof">Quem atendeu <small>se não foi você</small></label>
        <input id="at-prof" value={profissional} maxLength={120} onChange={(e) => setProfissional(e.target.value)}
               placeholder="Ex.: a fonoaudióloga da UBS; a assistente social do CREAS" />
        <label className="f" htmlFor="at-relato">O que foi trabalhado</label>
        <textarea id="at-relato" rows={5} value={relato} onChange={(e) => setRelato(e.target.value)}
                  placeholder="O que foi proposto, como a criança participou, o que fica para o próximo encontro." />

        {/* Até dez (fase 233): o desenho fotografado, a folha da atividade
            digitalizada, o relatório. Cada um com a legenda do que é. */}
        <AnexosDaMensagem id="at-arq" anexos={arquivos} maximo={MAXIMO_DE_ANEXOS_DO_ATENDIMENTO}
          aceita="application/pdf,image/jpeg,image/png,image/heic,image/heif"
          rotulo="Arquivos (o desenho, a folha da atividade, um relatório)"
          onMudar={(lista) => {
            setLegendas((ls) => lista.map((a) => { const k = arquivos.indexOf(a); return k >= 0 ? ls[k] ?? '' : ''; }));
            setArquivos(lista);
          }}
          extra={(a, i) => (
            <input aria-label={`O que é ${a.nome}`} placeholder="O que é (opcional)" value={legendas[i] ?? ''}
                   maxLength={80}
                   onChange={(e) => setLegendas((ls) => arquivos.map((_, j) => (j === i ? e.target.value : ls[j] ?? '')))} />
          )} />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[
          !area && 'escolher a área',
          area === 'outra' && areaOutra.trim().length < 3 && 'dizer qual é a área',
          !/^\d{2}:\d{2}$/.test(hora) && 'pôr a hora',
          !ondeFoi && 'dizer se foi na casa ou fora',
          local.trim().length < 2 && 'escrever o local',
          forma === 'coletivo' && juntas.length === 0 && 'marcar as outras crianças do grupo',
          relato.trim().length < 10 && 'escrever o que foi trabalhado, com pelo menos 10 letras',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode} onClick={() => void guardar()}>
            {enviando ? 'Guardando…' : 'Registrar o atendimento'}
          </button>
        </div>
      </div>
    </div>
  );
}
