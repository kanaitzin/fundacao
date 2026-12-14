/** A aba Dia a dia do perfil: o dia em ordem, a presença e os relatos. */
import { useEffect, useState } from 'react';
import { api } from '../../api';
import { dia, diaEHora, maisNovoEmCima } from '../../rotulos';
import { Icone } from '../../icones';
import { hhmm, FolhaFinalidade } from './comum';
import { Contas } from './geral';

/*
 * O DIA A DIA (fase 208 com o nome de Atendimentos; aba própria desde a 221).
 *
 * Tudo o que a casa registrou sobre esta criança num dia: a refeição, o
 * remédio, a chamada, a saída, a ocorrência. É a linha do tempo do dia no modo
 * de um acolhido, a mesma que o servidor já monta com o alcance de quem
 * pergunta, para CONSULTAR como na ATA. O dia de hoje se cuida no Dia e na
 * ATA; aqui se volta a ele e aos anteriores, para entender a semana dela.
 */
const TIPO_NO_DIA: Record<string, { rotulo: string; icone: string }> = {
  rotina: { rotulo: 'Rotina', icone: 'rotina' }, refeicao: { rotulo: 'Refeição', icone: 'refeicao' },
  atividade: { rotulo: 'Atividade', icone: 'atividade' }, saida: { rotulo: 'Saída', icone: 'saida' },
  medicamento: { rotulo: 'Remédio', icone: 'medicamento' }, chamada: { rotulo: 'Chamada', icone: 'chamada' },
  plantao: { rotulo: 'Plantão', icone: 'passagem' }, ocorrencia: { rotulo: 'Ocorrência', icone: 'ocorrencias' },
  saude: { rotulo: 'Saúde', icone: 'saude_ic' },
};
const TOM_DA_SEVERIDADE: Record<string, string> = { normal: 'c-mute', atencao: 'c-warn', critico: 'c-crit' };
export function DiaADia({ houseId, personId, nome }: { houseId: string; personId: string; nome: string }) {
  const [data, setData] = useState('');
  const [hoje, setHoje] = useState('');
  const [dados, setDados] = useState<{ data: string; eventos: { id: string; at: string; kind: string; title: string;
    state: string; severity: string; responsible?: string | null }[] } | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    let vivo = true;
    setErro('');
    api<NonNullable<typeof dados>>(`/timeline?houseId=${houseId}&date=${data}&mode=individual&personId=${personId}`)
      .then((r) => { if (!vivo) return; setDados(r); if (!data) setHoje(r.data); })
      .catch((e) => { if (vivo) setErro(e instanceof Error ? e.message : 'Não foi possível abrir o dia.'); });
    return () => { vivo = false; };
  }, [houseId, personId, data]);
  const atual = data || dados?.data || '';
  const andar = (n: number) => {
    if (!atual) return;
    const d = new Date(`${atual}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
    setData(d.toISOString().slice(0, 10));
  };
  /* O mais novo em cima, como o resto do perfil (fase 275). */
  const eventos = maisNovoEmCima(dados?.eventos, (e) => e.at);
  return (
    <section className="passagem" id="perfil-dia-a-dia">
      <div className="eyebrow">O dia a dia de {nome}, como ficou registrado</div>
      <div className="card stack">
        <p className="mutetxt" style={{ margin: 0 }}>
          A refeição, o remédio, a chamada, as saídas e as ocorrências de um dia. Escolha o dia
          para ver o que a equipe registrou.
        </p>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn sm ghost" aria-label="Dia anterior" onClick={() => andar(-1)}>
            <Icone nome="voltar" tamanho={16} />
          </button>
          <input type="date" className="grow" aria-label="O dia" value={atual} max={hoje || undefined}
                 style={{ textAlign: 'center' }} onChange={(e) => e.target.value && setData(e.target.value)} />
          <button type="button" className="btn sm ghost" aria-label="Dia seguinte"
                  disabled={!!hoje && atual >= hoje} onClick={() => andar(1)}>
            <Icone nome="avancar" tamanho={16} />
          </button>
        </div>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {dados && eventos.length === 0 && (
          <p className="mutetxt" style={{ margin: 0 }}>Nada registrado sobre {nome} neste dia.</p>
        )}
        <ol className="atendimentos">
          {eventos.map((e) => (
            <li key={e.id}>
              <span className="hora">{hhmm(e.at)}</span>
              <span className={`atend-tipo atend-${e.kind}`} aria-hidden="true">
                <Icone nome={TIPO_NO_DIA[e.kind]?.icone ?? 'ponto'} tamanho={16} />
              </span>
              <div className="grow">
                <b className="ff">{e.title}</b>
                <div className="mutetxt">
                  {TIPO_NO_DIA[e.kind]?.rotulo ?? e.kind}{e.responsible ? ` · ${e.responsible}` : ''}
                </div>
              </div>
              <span className={`pill ${TOM_DA_SEVERIDADE[e.severity] ?? 'c-mute'}`}>{e.state}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Presenca({ personId, nome }: { personId: string; nome: string }) {
  const [dados, setDados] = useState<{
    dias: number;
    linhas: { id: string; tipo: string; titulo: string; quando: string;
              resultado: string; excecao: boolean; justificativa: string | null;
              por: string; offline: boolean;
              correcoes: { antes: string; justificativaAntes: string | null;
                           eraDe: string; corrigidoPor: string; em: string }[];
              adendos?: { resultado: string; nota: string; por: string | null; em: string }[] }[];
  } | null>(null);
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let vivo = true;
    api<typeof dados>(`/checks/person/${personId}?dias=30`)
      .then((d) => { if (vivo) setDados(d); })
      .catch((e) => { if (vivo) setErro(e instanceof Error ? e.message : ''); });
    return () => { vivo = false; };
  }, [personId]);

  if (erro) return null;
  const linhas = dados?.linhas ?? [];

  return (
    <>
      {/* As chamadas em números (fase 221): a refeição, a escola, o banho e o resto
          que a chamada da casa registra, só desta criança e só dela. */}
      {dados && linhas.length > 0 && (
        <Contas titulo={`As chamadas de ${nome} nos últimos ${dados.dias} dias`} itens={[
          { n: linhas.length, rotulo: 'registros nas chamadas' },
          { n: linhas.filter((l) => l.excecao).length, rotulo: 'com exceção, com o motivo escrito' },
          { n: linhas.filter((l) => l.tipo === 'alimentacao' && l.excecao).length, rotulo: 'refeições com exceção' },
          { n: linhas.filter((l) => l.correcoes.length || l.adendos?.length).length, rotulo: 'corrigidos depois' },
        ]} />
      )}
      <div className="eyebrow">Presença nas chamadas · últimos {dados?.dias ?? 30} dias</div>
      {dados && linhas.length === 0 && (
        <p className="mutetxt">
          Nada registrado para {nome} nas chamadas deste período. A lista vazia quer dizer que
          ninguém registrou — não que ela não esteve.
        </p>
      )}
      {!dados && <p className="mutetxt">Abrindo…</p>}

      {/* Só as exceções por padrão: a lista inteira, com quatro refeições por
          dia, vira paisagem — e é o mesmo motivo pelo qual a lista de quem sai
          sozinho mostra só quem NÃO está simplesmente liberado (§8.7.2). */}
      <div className="stack">
        {maisNovoEmCima(linhas, (l) => l.quando).filter((l) => aberto || l.excecao || l.correcoes.length || l.adendos?.length).map((l) => (
          <div className="card" key={l.id}>
            <div className="row">
              <span className={`pill ${l.excecao ? 'c-warn' : 'c-ok'}`}>{l.resultado}</span>
              <b className="ff grow">{l.titulo}</b>
              <span className="mutetxt">{diaEHora(l.quando)}</span>
            </div>
            {l.justificativa && <div>{l.justificativa}</div>}
            <div className="mutetxt">
              Registrado por {l.por}{l.offline ? ' · registrado sem sinal' : ''}
            </div>
            {maisNovoEmCima(l.correcoes, (c) => c.em).map((c, n) => (
              <div className="notice c-info" key={n}>
                Antes constava <b>{c.antes}</b>
                {c.justificativaAntes ? ` — "${c.justificativaAntes}"` : ''}, de {c.eraDe}.
                Corrigido por {c.corrigidoPor} em {diaEHora(c.em)}.
              </div>
            ))}
            {/* O adendo da chamada confirmada (fase 320): a marcação acima ficou como foi. */}
            {maisNovoEmCima(l.adendos ?? [], (a) => a.em).map((a, n) => (
              <div className="notice c-info" key={`ad${n}`}>
                <b>Adendo: {a.resultado}.</b> {a.nota} Escrito por {a.por ?? 'alguém da equipe'} em {diaEHora(a.em)}.
              </div>
            ))}
          </div>
        ))}
      </div>

      {linhas.length > 0 && (
        <button className="btn sec block" style={{ marginBottom: 12 }}
                onClick={() => setAberto(!aberto)}>
          {aberto
            ? 'Mostrar só o que teve exceção'
            : `Ver tudo o que foi registrado (${linhas.length})`}
        </button>
      )}
    </>
  );
}

/**
 * O QUE SE ESCREVEU SOBRE ESTA CRIANÇA (fase 128, migração 1360).
 *
 * A decisão de 20/09 desenha esta tela inteira, e ela é de uma linha: **o
 * Gestor Geral vê só a contagem.** Nem data, nem autor, nem trecho.
 *
 * Três cuidados que não são de tela, e é aqui que eles aparecem:
 *
 *  * **o que este papel não pode ver aparece como CONTAGEM, não some.** É o
 *    mesmo que o dossiê faz com o documento restrito: esconder que existem
 *    faria a equipe procurar noutro lugar;
 *  * **a contagem é uma frase, não um número num selo.** "Existem 2 relatos em
 *    área restrita" é informação; um `2` vermelho ao lado do nome de uma
 *    criança de doze anos começa a parecer nota de comportamento (regra 3);
 *  * **o botão de abrir existe, e é UM POR RELATO** (fase 136). A pergunta que
 *    ficou aberta em 20/09 era COMO ele escolhe o que abrir, e a Fundação
 *    respondeu em 21/09: *"gestor abrir o que quiser"*. Então não há um botão
 *    que abra os N de uma vez — há N portas opacas, e ele abre uma, lê, e para
 *    quando achar o que procurava. **Cada abertura leva a sua própria
 *    finalidade escrita e o seu próprio registro**, e quem ler a auditoria
 *    depois sabe de qual narrativa ele precisava; uma finalidade valendo por
 *    três relatos não diria isso. As portas não trazem data, autor nem trecho —
 *    nem a ordem diz algo, porque ela sai do identificador, que é aleatório.
 */
export function Relatos({ personId, nome }: { personId: string; nome: string }) {
  const [dados, setDados] = useState<{
    relatos: { id: string; contexto: string; autor: string; meu: boolean;
               testemunho: string; relato: string; restrito: boolean; quando: string }[];
    restritos: number;
    nota: string;
    /** As portas opacas, para quem pode abrir (fase 136). */
    paraAbrir: { ordem: number; id: string }[];
  } | null>(null);
  const [erro, setErro] = useState('');
  /** Qual porta está com a folha da finalidade aberta — uma por vez. */
  const [abrindo, setAbrindo] = useState<{ ordem: number; id: string } | null>(null);
  /** O que já foi aberto NESTA visita, com a finalidade que foi escrita. */
  const [abertos, setAbertos] = useState<Record<string, { relato: string; finalidade: string }>>({});
  const [erroAbrir, setErroAbrir] = useState('');

  useEffect(() => {
    let vivo = true;
    api<typeof dados>(`/statements/person/${personId}`)
      .then((d) => { if (vivo) setDados(d); })
      .catch((e) => { if (vivo) setErro(e instanceof Error ? e.message : ''); });
    return () => { vivo = false; };
  }, [personId]);

  /* Quem não alcança a criança não vê o bloco — oferecer uma seção que o
     servidor vai recusar ensina a não confiar na tela (fase 112). */
  if (erro) return null;
  const relatos = dados?.relatos ?? [];

  /* Nada escrito e nada restrito: o bloco não aparece. Uma seção vazia no
     perfil de uma criança se lê como ausência de trabalho (§8.12). */
  if (dados && !relatos.length && !dados.restritos) return null;

  return (
    <>
      <div className="eyebrow">O que se escreveu sobre {nome}</div>
      {!dados && <p className="mutetxt">Abrindo…</p>}

      {/*
        * A CONTAGEM VEM PRIMEIRO, e em frase.
        *
        * Quem chega aqui sem alcançar o restrito precisa saber que ele existe
        * ANTES de ler a lista curta — senão a lista curta parece ser tudo, e é
        * assim que alguém conclui que não há nada escrito sobre a criança.
        */}
      {!!dados?.restritos && (
        <div className="notice c-info">
          {dados.nota}
        </div>
      )}

      <div className="stack">
        {relatos.map((r) => (
          <div className="card" key={r.id}>
            <div className="row">
              <span className={`pill ${r.restrito ? 'c-warn' : 'c-ok'}`}>
                {r.restrito ? 'área restrita' : 'aberto à equipe'}
              </span>
              <b className="ff grow">{r.testemunho}</b>
              <span className="mutetxt">{dia(r.quando)}</span>
            </div>
            <div>{r.relato}</div>
            {/* O nome de quem escreveu aparece na linha, como em toda tela
                deste sistema — e nunca é o filtro (fase 112). */}
            <div className="mutetxt">
              {r.meu ? 'Escrito por você' : `Escrito por ${r.autor}`} · {r.contexto}
            </div>
          </div>
        ))}
      </div>

      {dados && !relatos.length && !!dados.restritos && !dados.paraAbrir?.length && (
        <p className="mutetxt">
          Você não alcança nenhum destes relatos. A contagem acima existe para você saber que
          eles existem, e não para saber o que dizem.
        </p>
      )}

      {/*
        * AS PORTAS OPACAS (fase 136) — *"gestor abrir o que quiser"*.
        *
        * Uma por relato, sem data, sem autor e sem trecho. O que já foi aberto
        * nesta visita fica na tela COM a finalidade escrita ao lado: quem abriu
        * precisa ver, na mesma tela, o que declarou — é a única forma de a
        * declaração não virar formalidade.
        */}
      {!!dados?.paraAbrir?.length && (
        <>
          <p className="mutetxt">
            Abrir é um ato: cada um destes exige uma finalidade escrita, e o acesso fica
            registrado com o seu nome e a finalidade. <b>Abra o que precisar, e pare quando
            encontrar</b> — não há como abrir todos de uma vez, de propósito.
          </p>
          {erroAbrir && <div className="notice c-crit" role="alert">{erroAbrir}</div>}
          <div className="stack">
            {dados.paraAbrir.map((porta) => {
              const aberto = abertos[porta.id];
              return (
                <div className="card" key={porta.id}>
                  <div className="row">
                    <span className="pill c-warn">área restrita</span>
                    <b className="ff grow">
                      Relato {porta.ordem} de {dados.paraAbrir.length}
                    </b>
                  </div>
                  {aberto ? (
                    <>
                      <div>{aberto.relato}</div>
                      <div className="mutetxt">
                        Aberto por você agora, com a finalidade: “{aberto.finalidade}”.
                        O acesso está registrado.
                      </div>
                    </>
                  ) : (
                    <div className="row">
                      <button type="button" className="btn sm sec"
                              onClick={() => { setErroAbrir(''); setAbrindo(porta); }}>
                        Abrir com finalidade escrita
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {abrindo && (
        <FolhaFinalidade
          ordem={abrindo.ordem} total={dados?.paraAbrir?.length ?? 0} nome={nome}
          onFechar={() => setAbrindo(null)}
          onAbrir={async (finalidade) => {
            setErroAbrir('');
            try {
              const r = await api<{ relato: string }>(
                `/statements/${abrindo.id}/exceptional-read`,
                { method: 'POST', body: JSON.stringify({ finalidade }) });
              setAbertos((a) => ({ ...a, [abrindo.id]: { relato: r.relato, finalidade } }));
              setAbrindo(null);
            } catch (e) {
              setErroAbrir(e instanceof Error ? e.message : 'Não foi possível abrir.');
            }
          }} />
      )}
    </>
  );
}
