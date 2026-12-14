/** A aba Família e visitas do perfil: os familiares, as visitas, os encontros, a convivência e a saída pelo portão. */
import { useCallback, useEffect, useState } from 'react';
import { FolhaDocumento, entregarArquivo } from '../../documentos';
import { OQueFalta } from '../../o-que-falta';
import { api } from '../../api';
import { FolhaDoRelato, RelatoDaConvivencia } from '../../convivencias';
import { BotaoOlho, EscolherAnexo, Escolhido, FolhaArquivo, base64De } from '../../anexos';
import { dia, diaEHora, horaSemSegundos, maisNovoEmCima } from '../../rotulos';
import { rotuloDoVinculo } from '../../../../backend/src/modules/people/vinculo.regra';
import { Icone } from '../../icones';
import { Avatar, AvatarQueAbre, esquecerFoto } from '../../avatar';
import { QUEM_POE_FOTO } from '../../../../backend/src/modules/people/foto.regra';
import { Explica } from '../../explica';
import { useAosPoucos } from '../../aos-poucos';
import { campoDoInstante, dataNaInstituicao, hojeNaInstituicao, isoDoCampo } from '../../../../backend/src/kernel/common/tempo';
import { TIPOS_DE_ENCONTRO, rotuloDoLocal } from '../../../../backend/src/modules/people/encontros-e-visitas.regra';
import { QUEM_CADASTRA, SAIDA_ROTULO, Secao } from './comum';
import type { Contato, PerfilDaCrianca } from './comum';
import { FolhaTirarFoto } from './ficha';

/**
 * QUEM APARECE POR ESTA CRIANÇA.
 *
 * Veio da lista que a equipe técnica mantinha à mão, onde genitora, padrinho,
 * tia e vínculo comunitário dividiam a mesma célula. É assim que a casa pensa:
 * o que importa é quem atende quando a criança precisa.
 *
 * O educador LÊ (decisão da coordenação, 03/09/2026) e não escreve. E o
 * contato com aproximação restrita aparece PRIMEIRO, com o motivo à vista —
 * quem descobre isso às onze da noite descobre tarde.
 */

/**
 * A saída para convivência familiar.
 *
 * Duas datas com hora: quando sai e quando é para voltar. A segunda não é
 * enfeite — é ela que o aviso lê, e sem hora o sistema não teria como dizer
 * "chega às 18h, fiquem de olho".
 */
function FolhaSaidaFamiliar({ pessoa, contato, onFechar, onRegistrar }: {
  pessoa: string; contato: Contato;
  onFechar: () => void;
  onRegistrar: (inicio: string, retorno: string, finalidade: string) => void;
}) {
  /* A volta prevista, daqui a dois dias às 18h de Porto Alegre. */
  const emDias = (d: number) => `${dataNaInstituicao(new Date(Date.now() + d * 86400_000))}T18:00`;

  const [inicio, setInicio] = useState(() => campoDoInstante());
  const [retorno, setRetorno] = useState(() => emDias(2));
  const [finalidade, setFinalidade] = useState('');
  const ordemErrada = retorno <= inicio;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-saida"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-saida">{pessoa} com {contato.nome}</h3>
        <p className="mutetxt">
          Enquanto estiver fora, {pessoa} sai da chamada, da rotina e da grade de
          medicamentos — e <b>continua ocupando a vaga na casa</b>. Volta sozinha
          quando alguém registrar a chegada.
        </p>

        <label className="f" htmlFor="fs-ini">Sai em</label>
        <input id="fs-ini" type="datetime-local" value={inicio}
               onChange={(e) => setInicio(e.target.value)} />

        <label className="f" htmlFor="fs-ret">É para voltar em</label>
        <input id="fs-ret" type="datetime-local" value={retorno}
               onChange={(e) => setRetorno(e.target.value)} />
        <div className="mutetxt">
          A casa recebe um lembrete uma hora antes, e vê na tela se a hora passar
          sem a chegada registrada.
        </div>

        <label className="f" htmlFor="fs-fin">Para quê (opcional)</label>
        <input id="fs-fin" value={finalidade} maxLength={120}
               onChange={(e) => setFinalidade(e.target.value)}
               placeholder="Ex.: fim de semana em casa; aniversário do irmão." />

        {ordemErrada && (
          <div className="notice c-warn" role="status">
            A volta tem de ser depois da saída.
          </div>
        )}

        <div className="row" style={{ gap: 8, marginTop: 16 }}>
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={ordemErrada}
                  onClick={() => onRegistrar(isoDoCampo(inicio),
                                             isoDoCampo(retorno), finalidade.trim())}>
            Registrar saída
          </button>
        </div>
      </div>
    </div>
  );
}


/**
 * SAIR SEM ACOMPANHANTE — a decisão, o motivo, o prazo e as saídas pelo portão.
 *
 * Fica no perfil, junto dos contatos. Desde o pedido de 12/10 quem decide é a
 * equipe da casa: educador, líder, equipe técnica e coordenação (antes, só a
 * técnica e a coordenação). A portaria vê o que vale e quem decidiu, e nunca o
 * motivo, que é desta tela.
 */
interface SaidaPeloPortao {
  id: string; saiuEm: string; sozinho: boolean; comQuem: string | null; destino: string | null;
  voltaPrevista: string | null; voltouEm: string | null; quemSaida: string | null;
  quemVolta: string | null; notaSaida: string | null; notaVolta: string | null;
}
const DECIDE_SAIDA = ['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador'];
const hhmmDe = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR',
  { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const diaDe = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

export function SairSozinho({ perfil, papel, onMudou }: {
  perfil: PerfilDaCrianca; papel: string; onMudou: () => void;
}) {
  const [dados, setDados] = useState<{ vigente: any; historico: any[] } | null>(null);
  const [saidas, setSaidas] = useState<SaidaPeloPortao[]>([]);
  const [decidindo, setDecidindo] = useState(false);
  const [status, setStatus] = useState('liberada');
  const [motivo, setMotivo] = useState('');
  const [ate, setAte] = useState('');
  const [onde, setOnde] = useState('');
  const [erro, setErro] = useState('');
  const podeDecidir = DECIDE_SAIDA.includes(papel);

  const carregar = useCallback(async () => {
    try { setDados(await api(`/people/${perfil.id}/outing-permission`)); }
    catch { setDados(null); }
    try { setSaidas(await api<SaidaPeloPortao[]>(`/people/${perfil.id}/saidas`)); }
    catch { setSaidas([]); }
  }, [perfil.id]);
  useEffect(() => { carregar(); }, [carregar]);

  async function salvar() {
    setErro('');
    try {
      await api(`/people/${perfil.id}/outing-permission`, {
        method: 'POST',
        body: JSON.stringify({ status, motivo: motivo.trim(), ate: ate || null, onde: onde.trim() }),
      });
      setDecidindo(false); setMotivo(''); setAte(''); setOnde('');
      await carregar(); onMudou();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível registrar.');
    }
  }

  const v = dados?.vigente;
  const fora = saidas.find((x) => !x.voltouEm);
  return (
    <>
      <div className="eyebrow">Sair sem acompanhante</div>
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}

      {!v && (
        <p className="mutetxt">
          Ainda não há decisão registrada. Até alguém da equipe decidir, {perfil.nome} só sai
          com acompanhante.
        </p>
      )}

      {v && (
        <div className="card stack">
          <div className="row">
            <b className="ff grow">{SAIDA_ROTULO[v.status]?.txt ?? v.status}</b>
            <span className={`pill ${SAIDA_ROTULO[v.status]?.tom ?? 'c-mute'}`}>
              desde {diaDe(v.desde)}
            </span>
          </div>
          <div>{v.motivo}</div>
          {v.onde && <div className="mutetxt">Pode ir a: {v.onde.replace(/\.$/, '')}.</div>}
          <div className="mutetxt">Decidido por {v.quem}. A portaria vê o que vale e quem decidiu, sem o motivo.</div>
          {v.ate && (
            <div className={v.aRevisar ? 'notice c-warn' : 'mutetxt'} role="status">
              {v.status === 'suspensa' ? 'Vale até' : 'Revisar em'} {dia(v.ate)}.
              {v.aRevisar && ' O prazo chegou: continua valendo até alguém da equipe decidir de novo.'}
            </div>
          )}
        </div>
      )}

      {fora && (
        <div className="notice c-info" role="status">
          Saiu às {hhmmDe(fora.saiuEm)}{fora.sozinho ? ' sem acompanhante' : fora.comQuem ? `, com ${fora.comQuem}` : ''}
          {fora.destino ? `, para ${fora.destino}` : ''}
          {fora.voltaPrevista ? `. Combinou voltar às ${hhmmDe(fora.voltaPrevista)}` : ''}.
        </div>
      )}

      {podeDecidir && !decidindo && (
        <button className="btn sec block" style={{ marginBottom: 12 }}
                onClick={() => { setStatus(v?.status === 'liberada' ? 'suspensa' : 'liberada'); setDecidindo(true); }}>
          <Icone nome="portaria" /> Mudar o que vale para sair
        </button>
      )}

      {decidindo && (
        <div className="card stack">
          <label className="f" htmlFor="ss-st">O que vale a partir de agora</label>
          <select id="ss-st" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="liberada">Pode sair sem acompanhante</option>
            <option value="acompanhada">Só sai com acompanhante</option>
            <option value="suspensa">Não pode sair sem acompanhante, por um tempo</option>
          </select>

          <label className="f" htmlFor="ss-mot">Por quê</label>
          <textarea id="ss-mot" rows={2} value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    placeholder={status === 'liberada'
                      ? 'Ex.: vai e volta da escola desde março, sem intercorrência.'
                      : 'Ex.: combinado com ele depois da conversa de hoje.'} />
          <div className="mutetxt">O motivo fica com a equipe. A portaria não vê.</div>

          {status !== 'liberada' && (
            <>
              <label className="f" htmlFor="ss-ate">
                {status === 'suspensa' ? 'Até quando' : 'Revisar em (opcional)'}
              </label>
              <input id="ss-ate" type="date" value={ate}
                     onChange={(e) => setAte(e.target.value)} />
              {status === 'suspensa' && (
                <div className="mutetxt">
                  No dia marcado a equipe revisa e decide de novo. A autorização não volta sozinha.
                </div>
              )}
            </>
          )}

          {status === 'liberada' && (
            <>
              <label className="f" htmlFor="ss-onde">Aonde pode ir (opcional)</label>
              <input id="ss-onde" value={onde} maxLength={120}
                     onChange={(e) => setOnde(e.target.value)}
                     placeholder="Ex.: escola e curso." />
            </>
          )}

          <OQueFalta itens={[
            motivo.trim().length < 10 && 'escrever o motivo da decisão, com pelo menos 10 letras',
            status === 'suspensa' && !ate && 'pôr até quando vale a suspensão',
          ]} />
          <div className="row" style={{ gap: 8 }}>
            <button className="btn sec grow" onClick={() => { setDecidindo(false); setErro(''); }}>
              Cancelar
            </button>
            <button className="btn grow"
                    disabled={motivo.trim().length < 10 || (status === 'suspensa' && !ate)}
                    onClick={salvar}>
              Registrar
            </button>
          </div>
        </div>
      )}

      {(dados?.historico ?? []).length > 1 && (
        <details style={{ marginBottom: 12 }}>
          <summary className="mutetxt">Decisões anteriores</summary>
          <ul className="lista-seca">
            {dados!.historico.slice(1).map((h, i) => (
              <li key={i}>
                <span className={`pill ${SAIDA_ROTULO[h.status]?.tom ?? 'c-mute'}`}>
                  {SAIDA_ROTULO[h.status]?.txt ?? h.status}
                </span>{' '}
                {diaDe(h.de)}
                {h.ateQuando ? ` a ${diaDe(h.ateQuando)}` : ''}
                {'. '}{h.motivo} <span className="mutetxt">({h.quem})</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {saidas.length > 0 && (
        <details style={{ marginBottom: 12 }}>
          <summary className="mutetxt">Saídas pelo portão · {saidas.length}</summary>
          <ul className="lista-seca">
            {maisNovoEmCima(saidas, (x) => x.saiuEm).map((x) => (
              <li key={x.id}>
                <b>{diaDe(x.saiuEm)}</b>, saiu às {hhmmDe(x.saiuEm)}
                {x.sozinho ? ' sem acompanhante' : x.comQuem ? ` com ${x.comQuem}` : ''}
                {x.destino ? `, para ${x.destino}` : ''}
                {x.voltouEm ? `, voltou às ${hhmmDe(x.voltouEm)}` : ', ainda fora'}.
                <span className="mutetxt"> Registrou {x.quemSaida ?? 'a portaria'}
                  {x.quemVolta ? `; a volta, ${x.quemVolta}` : ''}.</span>
                {x.notaVolta && <div className="mutetxt">{x.notaVolta}</div>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

export function Contatos({ perfil, papel, onMudou }: {
  perfil: PerfilDaCrianca; papel: string; onMudou: () => void;
}) {
  const [novo, setNovo] = useState(false);
  const [encerrando, setEncerrando] = useState<Contato | null>(null);
  /* Corrigir o contato, com o antes guardado (fase 215). */
  const [corrigindo, setCorrigindo] = useState<Contato | null>(null);
  const [saindoCom, setSaindoCom] = useState<Contato | null>(null);
  const [erroSaida, setErroSaida] = useState('');
  const [portariaDe, setPortariaDe] = useState<Contato | null>(null);
  /* A foto do familiar (fase 274): pôr, trocar e tirar, só técnica e coordenação. */
  const [fotoDe, setFotoDe] = useState<Contato | null>(null);
  const [tirandoFotoDe, setTirandoFotoDe] = useState<Contato | null>(null);
  /* Quem não pode entrar (fase 356): marcar e encerrar, só técnica e coordenação. */
  const [impedindo, setImpedindo] = useState<Contato | null>(null);
  const [liberando, setLiberando] = useState<Contato | null>(null);
  const podeEscrever = QUEM_CADASTRA.includes(papel);
  const podePorFoto = QUEM_POE_FOTO.includes(papel);
  const ativos = (perfil.contatos ?? []).filter((c) => c.ativo);

  return (
    <>
      <div className="eyebrow">Quem aparece por {perfil.nome} · {ativos.length}</div>
      {!ativos.length && (
        <p className="mutetxt">
          Nenhum contato cadastrado. Enquanto isso, o telefone da mãe e o da madrinha
          continuam numa lista fora do sistema.
        </p>
      )}
      <div className="stack">
        {ativos.map((c) => (
          <div key={c.id} className="card contato-cartao">
            <div className="row contato-cabeca">
              <AvatarQueAbre nome={c.nome} de={{ contato: c.id }} temFoto={c.temFoto} tamanho={48}
                             legenda={c.vinculoRotulo} />
              <div className="grow">
                <b className="ff">{c.nome}</b>
                {c.telefone && <div className="mutetxt">{c.telefone}</div>}
              </div>
              <span className="pill c-info">{c.vinculoRotulo}</span>
            </div>
            {c.cpf && <div className="mutetxt">CPF {c.cpf}</div>}
            {c.observacao && <div className="mutetxt">{c.observacao}</div>}
            {c.autorizadoAVisitar && !c.naoPodeEntrar && (
              <>
                <div className="row">
                  <span className="pill c-ok">Autorizado a visitar</span>
                  {!c.temFoto && <span className="pill c-warn">sem foto 3×4</span>}
                  {/* Sem dia combinado é estado OPERACIONAL, e não juízo sobre a
                      pessoa: é a casa que ainda não combinou, e é a casa que
                      resolve. Sem este aviso, a falha só aparece na guarita. */}
                  {!c.visita?.combinado && <span className="pill c-warn">sem dia e hora</span>}
                </div>
                {c.visita?.combinado && (
                  <div className="mutetxt">
                    Visita: {c.visita.diasEscritos}, das {horaSemSegundos(c.visita.de)} às {horaSemSegundos(c.visita.ate)}
                    {c.visita.observacao ? ` · ${c.visita.observacao}` : ''}
                  </div>
                )}
              </>
            )}
            {c.restrito && (
              <div className="notice c-crit" role="alert">
                <b>Aproximação restrita.</b> {c.motivoDaRestricao}
              </div>
            )}
            {c.naoPodeEntrar && (
              <div className="notice c-crit">
                <b>Não pode entrar na casa{c.naoPodeEntrar.ate ? ` até ${dia(c.naoPodeEntrar.ate)}` : ''}.</b>{' '}
                A portaria vê o nome e a foto, sem o motivo.
                {/* O motivo não vai à Acolhe+AI (revisão de segurança da 356). */}
                {c.naoPodeEntrar.motivo && <div data-acolhe-nao-le="">Motivo: {c.naoPodeEntrar.motivo}</div>}
                {c.naoPodeEntrar.por && (
                  <div className="mutetxt">Marcado por {c.naoPodeEntrar.por} em {dia(c.naoPodeEntrar.desde)}</div>
                )}
              </div>
            )}
            {c.podeMarcarQueNaoEntra && (
              <div className="acoes">
                {c.naoPodeEntrar ? (
                  <button className="btn sm ghost" onClick={() => setLiberando(c)}
                          aria-label={`Encerrar o impedimento de ${c.nome}`}>
                    Encerrar o impedimento
                  </button>
                ) : (
                  <button data-acolhe-abre="" className="btn sm ghost" aria-label={`Marcar que ${c.nome} não pode entrar`}
                          onClick={() => setImpedindo(c)}>
                    Não pode entrar
                  </button>
                )}
              </div>
            )}
            {podePorFoto && (
              <div className="acoes">
                <button className="btn sm ghost" onClick={() => setFotoDe(c)}
                        aria-label={`${c.temFoto ? 'Trocar a foto' : 'Pôr foto'} de ${c.nome}`}>
                  {c.temFoto ? 'Trocar foto' : 'Pôr foto'}
                </button>
                {c.temFoto && (
                  <button className="btn sm ghost" onClick={() => setTirandoFotoDe(c)}
                          aria-label={`Tirar a foto de ${c.nome}`}>
                    Tirar foto
                  </button>
                )}
              </div>
            )}
            {podeEscrever && (
              <div className="acoes">
                {/*
                  * SAIR PARA CONVIVÊNCIA FAMILIAR (1010).
                  *
                  * O botão nasce no CONTATO, não numa tela solta: a saída
                  * aponta para quem já está cadastrado, e digitar o nome à mão
                  * permitiria escrever qualquer um.
                  *
                  * No contato com aproximação restrita ele não aparece — e o
                  * servidor recusa de qualquer jeito. A tela não oferece o que
                  * o servidor vai recusar.
                  */}
                {!c.restrito && (
                  <button className="btn sm ghost" onClick={() => setSaindoCom(c)}>
                    Vai passar dias com {c.nome.split(' ')[0]}
                  </button>
                )}
                {/*
                  * A PORTARIA (fase 92). A marca de visita nasce no contato, pelo
                  * mesmo motivo da saída: é aqui que se sabe quem a pessoa é. No
                  * contato restrito o botão não aparece — e o banco recusa.
                  */}
                {!c.restrito && (
                  <button className="btn sm ghost" onClick={() => setPortariaDe(c)}>
                    {c.autorizadoAVisitar ? 'Portaria: CPF, foto ou retirar' : 'Autorizar a visitar'}
                  </button>
                )}
                <button className="btn sm ghost" onClick={() => setCorrigindo(c)}
                        aria-label={`Editar ${c.nome}`}>
                  Editar
                </button>
                {/* Retirar o familiar (pedido de 05/11, era "Este contato não vale mais"):
                    sai da lista do plantão e fica no cadastro, com o motivo. */}
                <button className="btn sm ghost" onClick={() => setEncerrando(c)}
                        aria-label={`Retirar ${c.nome}`}>
                  Retirar este familiar
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      {podeEscrever && (
        <button data-acolhe-abre="" className="btn sec block" style={{ marginBottom: 12 }} onClick={() => setNovo(true)}>
          <Icone nome="telefone" /> Acrescentar contato
        </button>
      )}

      {erroSaida && <div className="notice c-crit" role="alert">{erroSaida}</div>}

      {fotoDe && (
        <FolhaFotoDoFamiliar contato={fotoDe} onFechar={() => setFotoDe(null)}
          onGuardou={() => { esquecerFoto({ contato: fotoDe.id }); setFotoDe(null); onMudou(); }} />
      )}
      {tirandoFotoDe && (
        <FolhaTirarFoto nome={tirandoFotoDe.nome} oQue="a foto"
          de={{ contato: tirandoFotoDe.id }}
          onFechar={() => setTirandoFotoDe(null)}
          onTirou={() => { esquecerFoto({ contato: tirandoFotoDe.id }); setTirandoFotoDe(null); onMudou(); }} />
      )}

      {saindoCom && (
        <FolhaSaidaFamiliar
          pessoa={perfil.nome} contato={saindoCom}
          onFechar={() => { setSaindoCom(null); setErroSaida(''); }}
          onRegistrar={async (inicio, retorno, finalidade) => {
            setErroSaida('');
            try {
              await api('/people/family-stays', {
                method: 'POST',
                body: JSON.stringify({
                  personId: perfil.id, contatoId: saindoCom.id,
                  inicio, retornoPrevisto: retorno, finalidade,
                }),
              });
              setSaindoCom(null); onMudou();
            } catch (e) {
              setErroSaida(e instanceof Error ? e.message : 'Não foi possível registrar a saída.');
            }
          }} />
      )}

      {portariaDe && (
        <FolhaVisita contato={portariaDe} crianca={perfil.nome}
                     onFechar={() => setPortariaDe(null)}
                     onSalvou={() => { setPortariaDe(null); onMudou(); }} />
      )}

      {novo && (
        <FolhaContato
          nome={perfil.nome} podePorFoto={podePorFoto}
          onFechar={() => setNovo(false)}
          onSalvar={async (d, foto) => {
            const c = await api<{ id: string }>(`/people/${perfil.id}/contacts`, {
              method: 'POST', body: JSON.stringify(d),
            });
            if (foto && c?.id) {
              await api(`/people/contacts/${c.id}/photo`, {
                method: 'POST', body: JSON.stringify({ conteudo: base64De(foto.dataUrl), nomeArquivo: foto.nome }),
              });
            }
            setNovo(false); onMudou();
          }} />
      )}

      {corrigindo && (
        <FolhaCorrigirContato
          contato={corrigindo}
          onFechar={() => setCorrigindo(null)}
          onSalvar={async (d) => {
            await api(`/people/contacts/${corrigindo.id}/corrigir`, {
              method: 'POST', body: JSON.stringify(d),
            });
            setCorrigindo(null); onMudou();
          }} />
      )}

      {impedindo && (
        <FolhaQuemNaoEntra contato={impedindo} onFechar={() => setImpedindo(null)}
          onGravar={async (motivo, ate) => {
            await api(`/people/contacts/${impedindo.id}/impedir`, {
              method: 'POST', body: JSON.stringify({ motivo, ate: ate || null }),
            });
            setImpedindo(null); onMudou();
          }} />
      )}
      {liberando && (
        <FolhaQuemNaoEntra contato={liberando} encerrar onFechar={() => setLiberando(null)}
          onGravar={async (motivo) => {
            await api(`/people/contacts/${liberando.id}/impedimento/encerrar`, {
              method: 'POST', body: JSON.stringify({ motivo }),
            });
            setLiberando(null); onMudou();
          }} />
      )}
      {encerrando && (
        <FolhaEncerrarContato
          contato={encerrando}
          onFechar={() => setEncerrando(null)}
          onEncerrar={async (motivo) => {
            await api(`/people/contacts/${encerrando.id}/end`, {
              method: 'POST', body: JSON.stringify({ motivo }),
            });
            setEncerrando(null); onMudou();
          }} />
      )}
    </>
  );
}

/**
 * QUEM PODE VISITAR — a marca que põe o contato na folha da portaria (fase 92).
 *
 * CPF e foto 3×4 são opcionais: a folha sai sem eles, com o espaço marcado
 * para a portaria pedir documento com foto. Travar a autorização neles
 * deixaria o visitante de verdade do lado de fora.
 */
function FolhaVisita({ contato, crianca, onFechar, onSalvou }: {
  contato: Contato; crianca: string; onFechar: () => void; onSalvou: () => void;
}) {
  const [autorizado, setAutorizado] = useState(!!contato.autorizadoAVisitar);
  const [cpf, setCpf] = useState(/\*/.test(contato.cpf ?? '') ? '' : (contato.cpf ?? ''));
  /* O QUANDO (1500). Nasce com o que já está combinado — reautorizar alguém não
     pode pedir à técnica que digite de novo o horário que ela já combinou. */
  const [dias, setDias] = useState<number[]>(contato.visita?.dias ?? []);
  const [de, setDe] = useState(horaSemSegundos(contato.visita?.de));
  const [ate, setAte] = useState(horaSemSegundos(contato.visita?.ate));
  const [obsVisita, setObsVisita] = useState(contato.visita?.observacao ?? '');
  /* Fase 160: com que nome a pessoa é chamada, o RG, e até quando vale. */
  const [nomeSocial, setNomeSocial] = useState(contato.nomeSocial ?? '');
  const [rg, setRg] = useState(/•/.test(contato.rg ?? '') ? '' : (contato.rg ?? ''));
  const [validoDe, setValidoDe] = useState(contato.visita?.validoDe ?? '');
  const [validoAte, setValidoAte] = useState(contato.visita?.validoAte ?? '');
  const [motivo, setMotivo] = useState('');
  /*
   * OS DIAS VÊM DO SERVIDOR (§12.2), e não de uma lista escrita aqui.
   *
   * Não é cerimônia: a numeração da semana tem de ser a MESMA do banco — 0 é
   * domingo, como no `dow` do Postgres e no `weekdays` da rotina da casa. Uma
   * lista local que começasse na segunda faria a folha impressa trocar terça por
   * quarta, e ninguém descobriria isso numa tela.
   */
  const [vocabVisita, setVocabVisita] =
    useState<{ n: number; curto: string; label: string }[] | null>(null);
  const [notaVisita, setNotaVisita] = useState('');
  const [foto, setFoto] = useState<Escolhido | null>(null);
  const [vendoFoto, setVendoFoto] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);

  /*
   * O HISTÓRICO DA FOLHA (1500) — quem entrou, quem saiu e por quê.
   *
   * Carregado junto, e não num botão: a técnica que abre esta folha para retirar
   * alguém precisa ver se ele já saiu antes e por quê. Botão que ninguém aperta é
   * informação que não existe. Para o educador a rota devolve lista vazia, e o
   * bloco simplesmente não aparece.
   */
  const [passado, setPassado] = useState<
    { id: string; autorizado: boolean; motivo: string | null; por: string; em: string }[]>([]);

  useEffect(() => {
    api<{ dias: { n: number; curto: string; label: string }[]; notaDaVisita: string }>(
      '/people/contacts/kinds')
      .then((v) => { setVocabVisita(v.dias ?? null); setNotaVisita(v.notaDaVisita ?? ''); })
      .catch(() => setVocabVisita(null));
    api<typeof passado>(`/people/contacts/${contato.id}/visit-history`)
      .then(setPassado).catch(() => setPassado([]));
  }, [contato.id]);

  async function salvar() {
    setErro(''); setSalvando(true);
    try {
      const r = await api<{ aviso: string }>(`/people/contacts/${contato.id}/visit`, {
        method: 'POST',
        body: JSON.stringify({ autorizado, cpf, dias, de, ate, observacao: obsVisita, motivo,
                               rg, nomeSocial, validoDe, validoAte }),
      });
      if (foto) {
        await api(`/people/contacts/${contato.id}/photo`, {
          method: 'POST', body: JSON.stringify({ conteudo: foto.dataUrl }),
        });
        esquecerFoto({ contato: contato.id });
      }
      setAviso(r.aviso);
      setTimeout(onSalvou, 900);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.');
    } finally {
      setSalvando(false);
    }
  }

  /*
   * A FOTO ABRE NO LUGAR DA FOLHA, E NÃO POR CIMA DELA.
   *
   * Duas caixas empilhadas é o que a tela de Saúde já tinha aprendido a evitar:
   * no celular a segunda cobre a primeira pela metade, e quem fecha uma fecha
   * a errada. Aqui a folha some enquanto a foto está aberta e volta inteira
   * depois — o que já foi digitado vive no estado deste componente, e não na
   * tela.
   */
  if (vendoFoto) {
    return (
      <FolhaArquivo
        titulo={`Foto 3×4 · ${contato.nome}`}
        legenda="É esta a foto que a portaria vai receber na próxima folha."
        carregar={() => api<{ nome: string; tipo: string; conteudo: string }>(
          `/people/contacts/${contato.id}/photo`)}
        onFechar={() => setVendoFoto(false)} />
    );
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-visita"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-visita">{contato.nome} pode visitar {crianca}?</h3>
        <p className="mutetxt">
          Só quem está marcado aqui entra na folha da portaria. A marca registra o seu nome:
          é você quem responde por quem entra.
        </p>

        <label className="f">
          <input type="checkbox" checked={autorizado} onChange={(e) => setAutorizado(e.target.checked)} />
          {' '}Autorizado a visitar
        </label>

        {/*
          * QUANDO ELE PODE VIR (1500), e por que este bloco existe.
          *
          * A folha da guarita dizia QUEM podia entrar e não dizia QUANDO — e
          * assim ela transferia para o porteiro uma decisão que é da casa: às 21h
          * de uma terça ele só tinha duas saídas, barrar um familiar autorizado
          * ou deixar entrar fora da hora, e nenhuma das duas é dele.
          *
          * O dia e a hora são deste visitante, e não da casa: a avó que vem de
          * ônibus de outra cidade vem no sábado de manhã; o padrinho que trabalha
          * vem à noite. Uma regra única seria mais simples e estaria errada.
          *
          * Os campos aparecem MESMO SEM a autorização marcada, porque a técnica
          * combina o horário antes de autorizar — e se eles só aparecessem depois,
          * ela teria de autorizar primeiro para poder combinar.
          */}
        <label className="f">
          Quando pode vir <small>— sai impresso na folha da guarita</small>
        </label>
        {/* O MESMO desenho da rotina da casa (`Rotina.tsx`): `opts` com `opt` e
            `aria-pressed`. Não é economia de CSS — é a mesma pergunta ("em que
            dias?") feita do mesmo jeito em duas telas, e a educadora que aprendeu
            numa não reaprende na outra. */}
        <div className="opts">
          {(vocabVisita ?? []).map((d) => (
            <button type="button" key={d.n} className="opt c-move"
                    aria-pressed={dias.includes(d.n)}
                    onClick={() => setDias(dias.includes(d.n)
                      ? dias.filter((x) => x !== d.n)
                      : [...dias, d.n].sort((a, b) => a - b))}>
              {d.curto}
            </button>
          ))}
        </div>
        <div className="row">
          <label className="f" htmlFor="vis-de">Das</label>
          <input id="vis-de" type="time" className="field" value={de}
                 onChange={(e) => setDe(e.target.value)} />
          <label className="f" htmlFor="vis-ate">às</label>
          <input id="vis-ate" type="time" className="field" value={ate}
                 onChange={(e) => setAte(e.target.value)} />
        </div>

        <label className="f" htmlFor="vis-obs">
          O que a guarita precisa saber <small>— opcional</small>
        </label>
        <input id="vis-obs" value={obsVisita} maxLength={120}
               placeholder="Sempre acompanhada pela técnica"
               onChange={(e) => setObsVisita(e.target.value)} />
        {notaVisita && <p className="mutetxt">{notaVisita}</p>}

        {/*
          * O MOTIVO DA RETIRADA (1500) — só quando ela está sendo retirada.
          *
          * A autorização já é o ato, e não precisa de justificativa. A retirada é
          * o que alguém vai perguntar depois: a família chega ao portão, ouve
          * "não está na folha", e se ninguém escreveu o porquê não há quem
          * responda. Fica registrado para a equipe técnica e a coordenação, e
          * NÃO vai para o log — a frase conta algo sobre uma família.
          */}
        {contato.autorizadoAVisitar && !autorizado && (
          <>
            <label className="f" htmlFor="vis-motivo">
              Por que {contato.nome.split(' ')[0]} sai da folha da portaria
            </label>
            <textarea id="vis-motivo" rows={3} value={motivo} maxLength={500}
                      placeholder="A Vara suspendeu as visitas até a próxima audiência."
                      onChange={(e) => setMotivo(e.target.value)} />
            <p className="mutetxt">
              Quem chegar ao portão daqui a seis meses vai ouvir “não está na folha”. É esta
              frase que responde — e ela fica com a equipe técnica e a coordenação, não no
              plantão inteiro.
            </p>
          </>
        )}

        <label className="f" htmlFor="vis-cpf">
          CPF <small>— sai impresso na folha da guarita</small>
        </label>
        <input id="vis-cpf" inputMode="numeric" value={cpf} maxLength={14}
               placeholder="000.000.000-00" onChange={(e) => setCpf(e.target.value)} />

        <label className="f" htmlFor="vis-rg">RG <small>— opcional</small></label>
        <input id="vis-rg" value={rg} maxLength={20} onChange={(e) => setRg(e.target.value)} />

        <label className="f" htmlFor="vis-social">
          Nome social <small>— como a pessoa é chamada; a portaria vê este primeiro</small>
        </label>
        <input id="vis-social" value={nomeSocial} maxLength={120}
               onChange={(e) => setNomeSocial(e.target.value)} />

        {/* A VALIDADE (fase 160): a autorização provisória, a que vale até a
            próxima audiência. Fora dela, o portão recusa — e a exceção é da
            coordenação, da técnica ou do líder. Em branco, vale sem prazo. */}
        <div className="row">
          <span className="grow">
            <label className="f" htmlFor="vis-valde">Autorização vale de <small>— opcional</small></label>
            <input id="vis-valde" type="date" value={validoDe} onChange={(e) => setValidoDe(e.target.value)} />
          </span>
          <span className="grow">
            <label className="f" htmlFor="vis-valate">até</label>
            <input id="vis-valate" type="date" value={validoAte} onChange={(e) => setValidoAte(e.target.value)} />
          </span>
        </div>

        <label className="f" htmlFor="vis-foto-arquivo">
          Foto 3×4 <small>— opcional; sem ela a portaria pede documento com foto</small>
        </label>
        {/* A prévia, pelo mesmo motivo da foto da criança: esta imagem vai
            IMPRESSA na folha da guarita, ao lado do nome de um familiar. A
            foto errada aqui é a pessoa errada entrando — ou a certa ficando
            do lado de fora. A câmera do sistema tira na hora (fase 194). */}
        <EscolherAnexo id="vis-foto" arquivo={foto} onEscolher={setFoto} aceita="image/jpeg,image/png" maximoMb={4}
          pergunta={<>Esta foto sai impressa na <b>folha da portaria</b>, ao lado do nome de{' '}
            {contato.nome}. É esta pessoa?</>} />

        {contato.temFoto && !foto && (
          <p className="mutetxt">
            Já tem foto cadastrada.{' '}
            <BotaoOlho rotulo="Ver a foto de agora" onClick={() => setVendoFoto(true)} />
          </p>
        )}

        {passado.length > 0 && (
          <div className="bloco">
            <h4>O que já aconteceu com esta autorização</h4>
            <div className="stack">
              {maisNovoEmCima(passado, (h) => h.em).map((h) => (
                <div key={h.id} className="card">
                  <div className="row">
                    <span className={`pill ${h.autorizado ? 'c-ok' : 'c-warn'}`}>
                      {h.autorizado ? 'Entrou na folha' : 'Saiu da folha'}
                    </span>
                    <span className="mutetxt grow">{h.por} · {diaEHora(h.em)}</span>
                  </div>
                  {h.motivo && <div>{h.motivo}</div>}
                </div>
              ))}
            </div>
            <p className="mutetxt">
              Nada aqui se apaga: a retirada de hoje não substitui a de antes.
            </p>
          </div>
        )}

        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {aviso && <div className="notice c-ok" role="status">{aviso}</div>}

        <div className="acoes">
          <button className="btn ghost" onClick={onFechar}>Cancelar</button>
          <button className="btn" disabled={salvando} onClick={salvar}>Salvar</button>
        </div>
      </div>
    </div>
  );
}

/**
 * PÔR OU TROCAR A FOTO DO FAMILIAR (fase 274; pedido de 05/11).
 *
 * Até aqui a foto do familiar só entrava pela folha da portaria, e só de quem
 * podia visitar. Agora entra pelo próprio cartão, de qualquer familiar. Trocar
 * guarda a de antes no histórico.
 */
function FolhaFotoDoFamiliar({ contato, onFechar, onGuardou }: {
  contato: Contato; onFechar: () => void; onGuardou: () => void;
}) {
  const [arquivo, setArquivo] = useState<Escolhido | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  async function guardar() {
    if (!arquivo) return;
    setErro(''); setOcupado(true);
    try {
      await api(`/people/contacts/${contato.id}/photo`, {
        method: 'POST', body: JSON.stringify({ conteudo: base64De(arquivo.dataUrl), nomeArquivo: arquivo.nome }),
      });
      onGuardou();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível guardar a foto.');
    } finally { setOcupado(false); }
  }
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-foto-fam"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal" style={{ textAlign: 'left' }}>
        <h3 id="t-foto-fam">A foto de {contato.nome}</h3>
        {contato.temFoto && (
          <p className="mutetxt">A foto de hoje fica guardada no histórico, com quem a pôs.</p>
        )}
        <EscolherAnexo id="foto-fam" arquivo={arquivo} onEscolher={setArquivo}
          aceita="image/jpeg,image/png" maximoMb={4}
          pergunta={<>É {contato.nome}? Rosto de frente, sem boné nem óculos escuros. Esta foto aparece
            no perfil e na portaria.</>} />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[
          !arquivo && 'escolher a foto ou tirar uma agora',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={ocupado || !arquivo} onClick={() => void guardar()}>
            {ocupado ? 'Enviando…' : <><Icone nome="conferido" /> É esta foto</>}
          </button>
        </div>
      </div>
    </div>
  );
}

export function FolhaContato({ nome, podePorFoto, onFechar, onSalvar }: {
  nome: string; podePorFoto?: boolean; onFechar: () => void;
  onSalvar: (d: Record<string, unknown>, foto: Escolhido | null) => Promise<void>;
}) {
  /* A foto já no cadastro (fase 274), para quem pode pôr: a técnica que
     cadastra a mãe com ela na frente não precisa voltar depois. */
  const [foto, setFoto] = useState<Escolhido | null>(null);
  const [vocab, setVocab] = useState<{ vinculos: { code: string; label: string }[]; nota: string } | null>(null);
  const [dados, setDados] = useState({
    nome: '', vinculo: 'madrinha', vinculoOutro: '', telefone: '', observacao: '',
  });
  const [restrito, setRestrito] = useState(false);
  const [motivoRestricao, setMotivoRestricao] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => {
    api<{ vinculos: { code: string; label: string }[]; nota: string }>('/people/contacts/kinds')
      .then(setVocab).catch(() => setVocab(null));
  }, []);

  const pode = dados.nome.trim().length >= 2
    && (dados.vinculo !== 'outro' || dados.vinculoOutro.trim().length >= 2)
    && (!restrito || motivoRestricao.trim().length >= 10);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-cont"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-cont">Quem aparece por {nome}</h3>
        {vocab && <Explica>{vocab.nota}</Explica>}

        <label className="f" htmlFor="ct-nome">Nome</label>
        <input id="ct-nome" value={dados.nome}
               onChange={(e) => setDados({ ...dados, nome: e.target.value })} />

        <label className="f" htmlFor="ct-vinc">Vínculo</label>
        <select id="ct-vinc" value={dados.vinculo}
                onChange={(e) => setDados({ ...dados, vinculo: e.target.value })}>
          {(vocab?.vinculos ?? [{ code: 'madrinha', label: 'Madrinha' }])
            .map((v) => <option key={v.code} value={v.code}>{v.label}</option>)}
        </select>
        {dados.vinculo === 'outro' && (
          <>
            <label className="f" htmlFor="ct-outro">Qual é o vínculo</label>
            <input id="ct-outro" value={dados.vinculoOutro}
                   onChange={(e) => setDados({ ...dados, vinculoOutro: e.target.value })} />
          </>
        )}

        <label className="f" htmlFor="ct-tel">Telefone</label>
        <input id="ct-tel" value={dados.telefone}
               onChange={(e) => setDados({ ...dados, telefone: e.target.value })} />

        <label className="f" htmlFor="ct-obs">
          Observação <small>— o que a equipe precisa saber antes de ligar</small>
        </label>
        <textarea id="ct-obs" value={dados.observacao}
                  onChange={(e) => setDados({ ...dados, observacao: e.target.value })}
                  placeholder="Ex.: busca na escola às sextas; só atende de manhã." />

        <label className="f">
          <input type="checkbox" checked={restrito}
                 onChange={(e) => setRestrito(e.target.checked)} />
          {' '}Aproximação restrita
        </label>
        {restrito && (
          <>
            <label className="f" htmlFor="ct-mot">
              Por quê <small>— quem lê às 23h precisa saber se ainda vale</small>
            </label>
            <textarea id="ct-mot" value={motivoRestricao}
                      onChange={(e) => setMotivoRestricao(e.target.value)} />
          </>
        )}

        {podePorFoto && (
          <>
            <label className="f">Foto <small>(se tiver agora; dá para pôr depois)</small></label>
            <EscolherAnexo id="ct-foto" arquivo={foto} onEscolher={setFoto}
              aceita="image/jpeg,image/png" maximoMb={4}
              pergunta={<>É {dados.nome.trim() || 'esta pessoa'}? Rosto de frente, sem boné nem óculos escuros.</>} />
          </>
        )}

        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[
          dados.nome.trim().length < 2 && 'escrever o nome',
          dados.vinculo === 'outro' && dados.vinculoOutro.trim().length < 2 && 'dizer qual é o vínculo',
          restrito && motivoRestricao.trim().length < 10 && 'escrever o motivo da restrição, com pelo menos 10 letras',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode} onClick={async () => {
            try {
              await onSalvar({
                ...dados, nome: dados.nome.trim(),
                restrito, motivoDaRestricao: restrito ? motivoRestricao.trim() : undefined,
              }, foto);
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível salvar.');
            }
          }}>Salvar contato</button>
        </div>
      </div>
    </div>
  );
}

/**
 * CORRIGIR UM CONTATO (fase 215, pedido de 14/10).
 *
 * O telefone que mudou, o vínculo escrito errado, o CPF que chegou depois. A
 * folha vem preenchida com o que consta, pede o motivo e mostra, embaixo, o
 * que já foi corrigido antes. A aproximação restrita não se corrige aqui.
 */
function FolhaCorrigirContato({ contato, onFechar, onSalvar }: {
  contato: Contato; onFechar: () => void;
  onSalvar: (d: Record<string, unknown>) => Promise<void>;
}) {
  const [vocab, setVocab] = useState<{ vinculos: { code: string; label: string }[] } | null>(null);
  const [dados, setDados] = useState({
    nome: contato.nome, vinculo: contato.vinculo,
    vinculoOutro: contato.vinculo === 'outro' ? contato.vinculoRotulo : '',
    telefone: contato.telefone ?? '', observacao: contato.observacao ?? '',
    cpf: contato.cpf && !contato.cpf.includes('*') ? contato.cpf : '',
  });
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [historico, setHistorico] = useState<{ antes: Record<string, unknown>; depois: Record<string, unknown>;
    motivo: string; em: string; por: string | null }[]>([]);

  useEffect(() => {
    api<{ vinculos: { code: string; label: string }[] }>('/people/contacts/kinds')
      .then(setVocab).catch(() => setVocab(null));
    api<typeof historico>(`/people/contacts/${contato.id}/correcoes`).then(setHistorico).catch(() => setHistorico([]));
  }, [contato.id]);

  const ROTULO: Record<string, string> = { name: 'nome', bond: 'vínculo', bond_other: 'vínculo escrito',
    phone: 'telefone', note: 'observação', cpf: 'CPF' };
  const pode = dados.nome.trim().length >= 2 && motivo.trim().length >= 5
    && (dados.vinculo !== 'outro' || dados.vinculoOutro.trim().length >= 2) && !ocupado;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-corr-cont"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-corr-cont">Editar {contato.nome}</h3>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <label className="f" htmlFor="cc-nome">Nome</label>
        <input id="cc-nome" className="field" value={dados.nome}
               onChange={(e) => setDados({ ...dados, nome: e.target.value })} />
        <label className="f" htmlFor="cc-vinc">Vínculo</label>
        <select id="cc-vinc" className="field" value={dados.vinculo}
                onChange={(e) => setDados({ ...dados, vinculo: e.target.value })}>
          {(vocab?.vinculos ?? [{ code: contato.vinculo, label: contato.vinculoRotulo }])
            .map((v) => <option key={v.code} value={v.code}>{v.label}</option>)}
        </select>
        {dados.vinculo === 'outro' && (
          <>
            <label className="f" htmlFor="cc-outro">Qual é o vínculo</label>
            <input id="cc-outro" className="field" value={dados.vinculoOutro}
                   onChange={(e) => setDados({ ...dados, vinculoOutro: e.target.value })} />
          </>
        )}
        <label className="f" htmlFor="cc-tel">Telefone</label>
        <input id="cc-tel" className="field" inputMode="tel" value={dados.telefone}
               onChange={(e) => setDados({ ...dados, telefone: e.target.value })} />
        <label className="f" htmlFor="cc-cpf">CPF</label>
        <input id="cc-cpf" className="field" inputMode="numeric" value={dados.cpf} placeholder="Opcional"
               onChange={(e) => setDados({ ...dados, cpf: e.target.value })} />
        <label className="f" htmlFor="cc-obs">Observação</label>
        <textarea id="cc-obs" rows={2} value={dados.observacao}
                  onChange={(e) => setDados({ ...dados, observacao: e.target.value })} />
        <label className="f" htmlFor="cc-motivo">Por que está editando</label>
        <input id="cc-motivo" className="field" value={motivo} placeholder="Ex.: a mãe trocou de número"
               onChange={(e) => setMotivo(e.target.value)} />
        <p className="mutetxt">O que constava antes fica guardado, com o seu nome e o motivo.</p>
        <OQueFalta itens={[
          dados.nome.trim().length < 2 && 'escrever o nome',
          dados.vinculo === 'outro' && dados.vinculoOutro.trim().length < 2 && 'dizer qual é o vínculo',
          motivo.trim().length < 5 && 'escrever o motivo da correção',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode} onClick={async () => {
            setErro(''); setOcupado(true);
            try {
              await onSalvar({ nome: dados.nome, vinculo: dados.vinculo, vinculoOutro: dados.vinculoOutro,
                telefone: dados.telefone, observacao: dados.observacao,
                ...(dados.cpf.trim() || !contato.cpf ? { cpf: dados.cpf } : {}), motivo });
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível corrigir o contato.');
            } finally { setOcupado(false); }
          }}>Guardar</button>
        </div>
        {historico.length > 0 && (
          <>
            <div className="eyebrow" style={{ marginTop: 14 }}>Correções anteriores</div>
            <ul className="lista">
              {maisNovoEmCima(historico, (h) => h.em).map((h, i) => (
                <li key={i}>
                  <div>
                    {Object.keys(h.depois).map((k) => (
                      <span key={k}>{ROTULO[k] ?? k}: <s>{String(h.antes[k] ?? 'vazio')}</s> → {String(h.depois[k] ?? 'vazio')}. </span>
                    ))}
                  </div>
                  <div className="mutetxt">{h.motivo} · {h.por ?? 'equipe'} · {diaEHora(h.em)}</div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * QUEM NÃO ENTRA (fase 356): marcar que a pessoa não pode entrar na casa, com o motivo e, se
 * houver, até quando; ou encerrar a marca, com o motivo. O motivo fica com a técnica, a
 * coordenação e a gestão; a portaria vê só o nome, a foto e até quando.
 */
function FolhaQuemNaoEntra({ contato, encerrar, onFechar, onGravar }: {
  contato: Contato; encerrar?: boolean; onFechar: () => void;
  onGravar: (motivo: string, ate: string) => Promise<void>;
}) {
  const [motivo, setMotivo] = useState('');
  const [ate, setAte] = useState('');
  const [erro, setErro] = useState('');
  const hoje = hojeNaInstituicao();
  const falta = [
    motivo.trim().length < 10 && 'escrever o motivo, com pelo menos 10 letras',
    !encerrar && ate && ate < hoje && 'escolher uma data de hoje em diante, ou deixar sem data',
  ];
  return (
    <div className="overlay" role="dialog" aria-modal="true"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3>{encerrar ? `${contato.nome} volta a poder entrar` : `${contato.nome} não pode entrar`}</h3>
        <p className="mutetxt">
          {encerrar
            ? 'A marca termina hoje e fica no cadastro, com quem encerrou e o motivo.'
            : 'O sistema recusa a entrada e a espera desta pessoa no portão, também pela exceção. '
              + 'A portaria vê o nome, a foto e até quando, sem a criança e sem o motivo.'}
        </p>
        <label className="f" htmlFor="qne-motivo">Por quê (só a equipe técnica, a coordenação e a gestão leem)</label>
        <textarea id="qne-motivo" value={motivo} maxLength={500} onChange={(e) => setMotivo(e.target.value)}
                  placeholder={encerrar ? 'Ex.: a medida protetiva foi revogada.' : 'Ex.: medida protetiva de afastamento.'} />
        {!encerrar && (
          <>
            <label className="f" htmlFor="qne-ate">Até quando (deixe vazio se não houver data)</label>
            <input id="qne-ate" type="date" min={hoje} value={ate} onChange={(e) => setAte(e.target.value)} />
          </>
        )}
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={falta} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={falta.some(Boolean)}
                  onClick={async () => {
                    try { await onGravar(motivo.trim(), ate); }
                    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível.'); }
                  }}>{encerrar ? 'Encerrar o impedimento' : 'Marcar que não pode entrar'}</button>
        </div>
      </div>
    </div>
  );
}

function FolhaEncerrarContato({ contato, onFechar, onEncerrar }: {
  contato: Contato; onFechar: () => void; onEncerrar: (motivo: string) => Promise<void>;
}) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  return (
    <div className="overlay" role="dialog" aria-modal="true"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3>Retirar {contato.nome}</h3>
        <p className="mutetxt">
          <b>{contato.nome}</b> sai da lista do plantão e continua no cadastro, com o motivo.
          O telefone que deixou de valer é informação: alguém tentou por ele e não conseguiu.
        </p>
        <label className="f" htmlFor="ct-fim">Por quê</label>
        <textarea id="ct-fim" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: telefone mudou; a madrinha informou o novo." />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[
          motivo.trim().length < 5 && 'escrever o motivo, com pelo menos 5 letras',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={motivo.trim().length < 5}
                  onClick={async () => {
                    try { await onEncerrar(motivo.trim()); }
                    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível.'); }
                  }}>Retirar este familiar</button>
        </div>
      </div>
    </div>
  );
}

/**
 * O remédio que vai com a criança no período com a família.
 *
 * Duas ações separadas de propósito: **ver a folha** pode ser feito quantas
 * vezes for preciso — o papel amassou, a mãe pediu outra via — e não muda nada.
 * **Registrar a saída** é um ato, tira os comprimidos do armário e acontece uma
 * vez só. Se fossem a mesma coisa, imprimir de novo daria baixa duas vezes.
 */
export function FolhaRemedios({ convivencia, houseId, onFechar }: {
  convivencia: { id: string; quem: string; comQuem: string };
  houseId: string; onFechar: () => void;
}) {
  const [dados, setDados] = useState<any | null>(null);
  const [folha, setFolha] = useState<any | null>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  const carregar = useCallback(async () => {
    try { setDados(await api(`/medications/family-stays/${convivencia.id}/to-take`)); }
    catch (e) { setErro(e instanceof Error ? e.message : ''); }
  }, [convivencia.id]);
  useEffect(() => { carregar(); }, [carregar]);

  async function registrar() {
    setErro(''); setAviso('');
    try {
      await api(`/medications/family-stays/${convivencia.id}/to-take/register`,
        { method: 'POST', body: JSON.stringify({}) });
      setAviso('Saída registrada. Os comprimidos saíram do armário.');
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível registrar.');
    }
  }

  if (folha) {
    return (
      <FolhaDocumento
        doc={folha} onFechar={() => setFolha(null)}
        exportar={(finalidade: string) =>
          api(`/medications/family-stays/${convivencia.id}/to-take/export`, {
            method: 'POST', body: JSON.stringify({ houseId, finalidade }),
          })} />
    );
  }

  const itens = dados?.itens ?? [];
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-rem"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-rem">Remédios de {convivencia.quem}</h3>
        <p className="mutetxt">
          Para o período com {convivencia.comQuem}. Enquanto estiver fora, a casa não é
          lembrada destas doses — quem dá é a família.
        </p>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {aviso && <div className="notice c-ok" role="status">{aviso}</div>}

        {itens.length === 0 && (
          <p className="mutetxt">
            Nenhum medicamento em uso registrado para o período. A lista vazia significa
            que não há esquema ativo — não que a conferência foi dispensada.
          </p>
        )}
        <div className="stack">
          {itens.map((i: any) => (
            <div className="card" key={i.prescriptionId}>
              <div className="row">
                <b className="ff grow">{i.medicamento}</b>
                <span className="pill c-med">{i.doses} doses</span>
              </div>
              <div className="mutetxt">{i.dose} · {i.horarios}</div>
              {/* A restrição da casa NÃO viaja com a criança: quem recebe
                  precisa saber que tem de falar com a casa antes. */}
              {i.soEnfermagem && (
                <div className="notice c-warn" role="status">
                  Na casa, só a Enfermagem administra este. Converse com ela antes da saída.
                </div>
              )}
              {i.emEstoque != null && i.emEstoque < i.doses && (
                <div className="notice c-crit" role="status">
                  O armário tem {i.emEstoque} — menos que as {i.doses} do período.
                </div>
              )}
            </div>
          ))}
        </div>

        {dados?.jaRegistrada && (
          <div className="notice c-ok" role="status">
            Saída já registrada por {dados.jaRegistrada.registradoPor}. A folha pode ser
            gerada de novo sem dar baixa outra vez.
          </div>
        )}

        <div className="stack" style={{ marginTop: 12 }}>
          <button className="btn sec block" onClick={async () => {
            try {
              setFolha(await api(`/medications/family-stays/${convivencia.id}/to-take/folha`));
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível montar a folha.');
            }
          }}>
            <Icone nome="documento" /> Folha para levar
          </button>
          {!dados?.jaRegistrada && itens.length > 0 && (
            <button className="btn block" onClick={registrar}>
              Registrar saída do armário
            </button>
          )}
          <button className="btn sec block" onClick={onFechar}>Fechar</button>
        </div>
      </div>
    </div>
  );
}

/**
 * O QUE FOI REGISTRADO DESTA CRIANÇA NAS CHAMADAS.
 *
 * Duas semanas, em ordem, com o que ficou escrito. **Sem contar nada**: nem
 * faltas, nem recusas, nem percentual de presença. Um número desses na tela de
 * uma criança de doze anos é o começo de uma ficha de comportamento (regra 3),
 * e o motivo continua sendo o do §8.7.2 — o número viaja, e a frase que o
 * explicava fica para trás.
 *
 * A EXCEÇÃO VEM COM O QUE FOI ESCRITO, e a correção também: `recusou` sozinho
 * é um rótulo; "recusou o jantar, comeu a fruta depois" é um fato. E quem
 * corrigiu um registro aparece, porque o histórico da chamada era guardado por
 * gatilho desde a fase 67 e nunca tinha sido lido por nada.
 */

/**
 * AS IDAS PARA A FAMÍLIA, NA VIDA DELA (fase 118).
 *
 * A convivência familiar é ABERTA de dentro do perfil desde a fase 89, e lida
 * só na lista da casa — que mostra quem está fora AGORA. Quem abrisse o perfil
 * da Alice em outubro não via que ela passou quatro fins de semana com a avó
 * em setembro, nem como voltou de cada um.
 *
 * **Sem contar as idas.** Um "4 saídas em setembro" no alto do perfil de uma
 * criança é a primeira linha de um julgamento sobre a família dela — e o
 * número atravessaria meses sem o motivo ao lado (§8.14).
 */
export function ConvivenciaFamiliar({ personId, quem }: { personId: string; quem: string }) {
  const [linhas, setLinhas] = useState<{
    id: string; comQuem: string; vinculo: string | null; finalidade: string | null;
    saiuEm: string; retornoPrevisto: string; voltouEm: string | null; status: string;
    comoChegou: string | null; trouxeDeCasa: string | null;
    liberou: string | null; recebeu: string | null;
    relatos: RelatoDaConvivencia[];
  }[] | null>(null);
  /* A porta que não fecha (fase 122) — aqui ela é a mesma de meses atrás. */
  const [relatando, setRelatando] = useState<string | null>(null);

  const carregar = useCallback(() => {
    api<any[]>(`/people/${personId}/family-stays`)
      .then(setLinhas)
      .catch(() => setLinhas([]));
  }, [personId]);

  useEffect(() => { carregar(); }, [carregar]);
  /* As mais recentes, e as antigas aos poucos (fase 368). */
  const idas = useAosPoucos(maisNovoEmCima(linhas ?? [], (f) => f.saiuEm), 10, 10);

  if (!linhas || linhas.length === 0) return null;
  return (
    <Secao titulo="Convivência familiar">
      <div className="stack">
        {idas.mostrados.map((f) => (
          <div className="card" key={f.id}>
            <div className="row">
              <span className={`pill ${f.status === 'em_andamento' ? 'c-warn' : 'c-ok'}`}>
                {f.status === 'em_andamento' ? 'Está fora' : 'Voltou'}
              </span>
              <b className="ff grow">{f.comQuem}{f.vinculo ? ` · ${rotuloDoVinculo(f.vinculo)}` : ''}</b>
            </div>
            <div className="mutetxt">
              Saiu {diaEHora(f.saiuEm)}
              {f.voltouEm ? ` · voltou ${diaEHora(f.voltouEm)}` : ''}
              {f.liberou ? ` · liberou: ${f.liberou}` : ''}
              {f.recebeu ? ` · recebeu: ${f.recebeu}` : ''}
            </div>
            {f.finalidade && <div>{f.finalidade}</div>}
            {/* Como ela chegou, COMO FOI ESCRITO. Sem rótulo e sem resumo: é o
                campo em que "voltou agressiva" e "chegou sem falar e foi para
                o quarto" são coisas diferentes, e só a segunda é um fato. */}
            {f.comoChegou && (
              <p className="bloco" style={{ marginBottom: 0 }}>
                <small>Como chegou</small>{f.comoChegou}
              </p>
            )}
            {f.trouxeDeCasa && (
              <p className="bloco" style={{ marginBottom: 0 }}>
                <small>Trouxe de casa</small>{f.trouxeDeCasa}
              </p>
            )}

            {/*
              * OS RELATOS DESTA IDA (fase 122).
              *
              * *"Pode ser registrado quantas vezes for necessário, por
              * qualquer educador, tudo ficando no perfil do jovem."* Aqui é o
              * "tudo ficando no perfil": o que ela contou no domingo, e o que
              * ela contou na terça, um debaixo do outro, com quem ouviu.
              *
              * Nenhuma contagem — nem "3 relatos", nem "sem relato há 12
              * dias". A ausência de um número é o que impede esta seção de
              * virar uma cobrança sobre o educador, que foi a correção que a
              * Fundação fez ao pedido original.
              */}
            {f.relatos?.length > 0 && (
              <>
              {/* Um rótulo, porque "como chegou" e "o que foi registrado
                  depois" são coisas diferentes: o primeiro é da chegada, estes
                  podem ser de meses depois. Sem a linha, a terceira caixa
                  cinza parecia mais um campo da volta. */}
              <div className="mutetxt" style={{ marginTop: 8 }}>
                O que foi sendo registrado depois
              </div>
              <ul className="lista">
                {maisNovoEmCima(f.relatos, (n) => n.quando).map((n) => (
                  <li key={n.id}>
                    {n.houveAlteracao && (
                      <span className="pill c-warn">alteração observada</span>
                    )}
                    <div className="bloco" style={{ marginBottom: 0 }}>{n.relato}</div>
                    <div className="mutetxt">
                      {n.por ?? '—'} · {diaEHora(n.quando)}
                    </div>
                  </li>
                ))}
              </ul>
              </>
            )}

            {/* Aberto para sempre: a ida de setembro aceita um relato em
                março, e é justamente esse o que mais importa. */}
            <button data-acolhe-abre="" className="btn sec sm" onClick={() => setRelatando(f.id)}>
              <Icone nome="escrever" /> Registrar o que ela contou
            </button>
          </div>
        ))}
      </div>
      {idas.botao}

      {relatando && (
        <FolhaDoRelato saidaId={relatando} quem={quem}
                       onFechar={() => setRelatando(null)}
                       onGravou={() => carregar()} />
      )}
    </Secao>
  );
}

/**
 * AS INTERNAÇÕES, NA VIDA DELA (fase 118).
 *
 * A internação era lida pela CASA — quem está no hospital agora. O perfil não
 * dizia que ela esteve quinze dias internada em agosto: para saber, alguém
 * tinha de abrir a tela de internação e pedir também as encerradas.
 */
/**
 * AS VISITAS DELA (fase 160) — no perfil, e SÓ no perfil.
 *
 * Decisão de 26/09: a contagem de uma criança mora aqui e em nenhum outro lugar
 * — nunca ao lado da de outra criança. Os visitantes saem por NOME, com o
 * número ao lado, em ordem alfabética: mostra quem vem sem montar um ranking da
 * família. E a frase de baixo não é enfeite: quantidade de visitas não é
 * avaliação de ninguém.
 */
/**
 * OS ENCONTROS E AS VISITAS (fase 352, pedido do dono em 05/12): o encontro com a família,
 * a visita familiar e a visita institucional, com onde foi, quem esteve e o relato. O portão
 * diz quem entrou e saiu; aqui fica o que aconteceu. Nada se apaga.
 */
interface EncontroOuVisita {
  id: string; tipo: string; tipoRotulo: string; local: string; localRotulo: string;
  orgao: string | null; quem: string; dia: string; relato: string; por: string; em: string;
}
export function EncontrosEVisitas({ personId }: { personId: string }) {
  const [dados, setDados] = useState<{ podeRegistrar: boolean; itens: EncontroOuVisita[] } | null>(null);
  const [carregou, setCarregou] = useState(false);
  const [abrindo, setAbrindo] = useState(false);
  const [aviso, setAviso] = useState('');
  const carregar = useCallback(async () => {
    try { setDados(await api(`/people/${personId}/encontros-e-visitas`)); }
    catch { setDados(null); }
    setCarregou(true);
  }, [personId]);
  useEffect(() => { carregar(); }, [carregar]);
  /* Os mais recentes, e os antigos aos poucos (fase 368): cinco anos de encontros eram 28 mil pixels. */
  const encontros = useAosPoucos(dados?.itens);
  if (!carregou || !dados) return null;
  return (
    <Secao titulo="Encontros e visitas" id="perfil-encontros">
      {aviso && <div className="notice c-ok" role="status">{aviso}</div>}
      {dados.podeRegistrar && (
        <button data-acolhe-abre="" className="btn sec block" onClick={() => { setAviso(''); setAbrindo(true); }}>
          <Icone nome="escrever" /> Registrar encontro ou visita
        </button>
      )}
      {dados.itens.length === 0 ? (
        <p className="mutetxt">Nenhum encontro nem visita registrado ainda.</p>
      ) : (
        <ul className="lista">
          {encontros.mostrados.map((e) => (
            <li key={e.id}>
              <b className="ff">{e.tipoRotulo}</b> · {dia(e.dia)}
              <div className="mutetxt linhadois">
                {e.localRotulo}{e.orgao ? ` · ${e.orgao}` : ''} · {e.quem}
              </div>
              <p style={{ whiteSpace: 'pre-wrap' }}>{e.relato}</p>
              <div className="mutetxt">Registrado por {e.por}, em {diaEHora(e.em)}</div>
            </li>
          ))}
        </ul>
      )}
      {encontros.botao}
      {abrindo && (
        <FolhaEncontro
          onFechar={() => setAbrindo(false)}
          onGravar={async (corpo) => {
            const r = await api<{ aviso: string }>(`/people/${personId}/encontros-e-visitas`, {
              method: 'POST', body: JSON.stringify(corpo) });
            setAbrindo(false); setAviso(r.aviso); await carregar();
          }} />
      )}
    </Secao>
  );
}

export function FolhaEncontro({ onFechar, onGravar }: {
  onFechar: () => void; onGravar: (corpo: Record<string, string>) => Promise<void>;
}) {
  const [tipo, setTipo] = useState('');
  const [local, setLocal] = useState('');
  const [orgao, setOrgao] = useState('');
  const [quem, setQuem] = useState('');
  const [quando, setQuando] = useState(hojeNaInstituicao());
  const [relato, setRelato] = useState('');
  const [erro, setErro] = useState('');
  const institucional = tipo === 'visita_institucional';
  const hoje = hojeNaInstituicao();
  const falta = [
    !tipo && 'escolher o tipo',
    !local && 'dizer onde foi',
    institucional && orgao.trim().length < 2 && 'dizer qual órgão',
    quem.trim().length < 2 && 'dizer quem esteve',
    !quando && 'o dia',
    quando > hoje && 'um dia que já passou',
    relato.trim().length < 10 && 'contar como foi, com pelo menos 10 letras',
  ];
  const pode = !falta.some(Boolean);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-encontro"
         onClick={(ev) => { if (ev.target === ev.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-encontro">Registrar encontro ou visita</h3>
        <label className="f">O que foi</label>
        <div className="opts">
          {Object.entries(TIPOS_DE_ENCONTRO).map(([cod, rotulo]) => (
            <button key={cod} type="button" className="opt c-med" aria-pressed={tipo === cod}
                    onClick={() => setTipo(cod)}>{rotulo}</button>
          ))}
        </div>
        {tipo && (
          <>
            <label className="f">Onde foi</label>
            <div className="opts">
              {(['na_casa', 'fora'] as const).map((l) => (
                <button key={l} type="button" className="opt c-med" aria-pressed={local === l}
                        onClick={() => setLocal(l)}>{rotuloDoLocal(tipo, l)}</button>
              ))}
            </div>
          </>
        )}
        {institucional && (
          <>
            <label className="f" htmlFor="ev-orgao">Qual órgão</label>
            <input id="ev-orgao" value={orgao} maxLength={200} onChange={(ev) => setOrgao(ev.target.value)}
                   placeholder="Conselho Tutelar, CREAS, Fórum, Ministério Público" />
          </>
        )}
        <label className="f" htmlFor="ev-quem">{institucional ? 'Quem representou o órgão, e quem foi junto' : 'Quem esteve'}</label>
        <input id="ev-quem" value={quem} maxLength={300} onChange={(ev) => setQuem(ev.target.value)}
               placeholder={institucional ? 'A conselheira e a técnica da casa' : 'A mãe e a avó'} />
        <label className="f" htmlFor="ev-dia">Dia</label>
        <input id="ev-dia" type="date" value={quando} max={hoje} onChange={(ev) => setQuando(ev.target.value)} />
        <label className="f" htmlFor="ev-relato">Como foi</label>
        <textarea id="ev-relato" rows={5} value={relato} maxLength={4000} onChange={(ev) => setRelato(ev.target.value)} />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={falta} />
        <div className="acoes">
          <button type="button" className="btn sec" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn" disabled={!pode}
                  onClick={async () => {
                    setErro('');
                    try {
                      await onGravar({ tipo, local, orgao: institucional ? orgao : '', quem, dia: quando, relato });
                    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível registrar.'); }
                  }}>Registrar</button>
        </div>
      </div>
    </div>
  );
}

export function VisitasDoAcolhido({ personId }: { personId: string }) {
  const [dados, setDados] = useState<{
    periodo: { de: string; ate: string };
    contagem: { noPeriodo: number; noMes: number; noSemestre: number; noAno: number; total: number };
    visitantes: { nome: string; vinculo: string; visitas: number; minutos: number; contatoId?: string; temFoto?: boolean }[];
    visitas: { id: string; visitante: string; vinculoRotulo: string; entrouEm: string;
               saiuEm: string | null; minutos: number | null; entradaPor: string | null;
               excecao: string | null; corrigida: boolean; aberta: boolean;
               correcoes?: { antes: { entrouEm: string; saiuEm: string | null };
                             depois: { entrouEm: string; saiuEm: string | null };
                             motivo: string; por: string | null; em: string }[] }[];
    aviso: string;
    /** Há quanto tempo a família não visita (fase 271): só para a técnica, a coordenação e a gestão. */
    ultimoContato?: { frases: string[] };
  } | null>(null);
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [todas, setTodas] = useState(false);
  const [finalidade, setFinalidade] = useState('');
  const [exportando, setExportando] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let vivo = true;
    const q = [de && `de=${de}`, ate && `ate=${ate}`].filter(Boolean).join('&');
    api<NonNullable<typeof dados>>(`/people/${personId}/visitas${q ? `?${q}` : ''}`)
      .then((d) => { if (vivo) setDados(d); })
      .catch(() => { if (vivo) setDados(null); });
    return () => { vivo = false; };
  }, [personId, de, ate]);

  if (!dados) return null;
  const tempo = (min: number) => {
    if (!min) return '0 min';
    const h = Math.floor(min / 60); const m = min % 60;
    return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
  };
  const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  /* Da mais recente (fase 275): a tela ordena, e não confia na ordem que chegou. */
  const emOrdem = maisNovoEmCima(dados.visitas, (v) => v.entrouEm);
  const mostradas = todas ? emOrdem : emOrdem.slice(0, 5);

  async function exportar() {
    setMsg(''); setExportando(true);
    try {
      const r = await api<{ nomeArquivo: string; conteudoBase64: string; aviso: string }>(
        `/people/${personId}/visitas/export`, {
          method: 'POST',
          body: JSON.stringify({ de: dados!.periodo.de, ate: dados!.periodo.ate, finalidade: finalidade.trim() }),
        });
      entregarArquivo(r.nomeArquivo, r.conteudoBase64);
      setMsg(r.aviso); setFinalidade('');
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Não foi possível gerar o relatório.'); }
    finally { setExportando(false); }
  }

  return (
    <Secao titulo="Visitas">
      {/* HÁ QUANTO TEMPO A FAMÍLIA NÃO VISITA (fase 271): só no perfil desta criança, sem
          cor e sem limite, para a equipe técnica procurar a família a tempo. */}
      {dados.ultimoContato && (
        <div className="bloco" data-ultimo-contato style={{ marginTop: 0, marginBottom: 12 }}>
          <small>Último contato com a família</small>
          {dados.ultimoContato.frases.map((f) => <div key={f}>{f}</div>)}
          <div className="mutetxt" style={{ marginTop: 4 }}>
            Para a equipe técnica procurar a família quando o tempo ficar longo.
          </div>
        </div>
      )}
      <div className="row">
        <span className="grow">
          <label className="f" htmlFor="visp-de">De</label>
          <input id="visp-de" type="date" value={de || dados.periodo.de} onChange={(e) => setDe(e.target.value)} />
        </span>
        <span className="grow">
          <label className="f" htmlFor="visp-ate">Até</label>
          <input id="visp-ate" type="date" value={ate || dados.periodo.ate} onChange={(e) => setAte(e.target.value)} />
        </span>
      </div>
      <p>
        <b>{dados.contagem.noPeriodo}</b> {dados.contagem.noPeriodo === 1 ? 'visita' : 'visitas'} no período
        <span className="mutetxt"> · no mês: {dados.contagem.noMes} · no semestre: {dados.contagem.noSemestre}
          {' '}· no ano: {dados.contagem.noAno} · desde o início: {dados.contagem.total}</span>
      </p>
      {dados.visitantes.length > 0 && (
        <>
          <div className="eyebrow">Quem visitou, por nome</div>
          <ul className="lista visitantes">
            {dados.visitantes.map((v) => (
              <li key={`${v.nome}|${v.vinculo}`}>
                {v.contatoId
                  ? <AvatarQueAbre nome={v.nome} de={{ contato: v.contatoId }} temFoto={v.temFoto} tamanho={38}
                                   legenda={v.vinculo} />
                  : <Avatar nome={v.nome} temFoto={false} tamanho={38} />}
                <span className="grow">{v.nome} <span className="mutetxt">({v.vinculo})</span></span>
                <span className="mutetxt">{v.visitas} {v.visitas === 1 ? 'visita' : 'visitas'} · {tempo(v.minutos)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {mostradas.length > 0 && (
        <>
          <div className="eyebrow">As visitas, da mais recente</div>
          <ul className="lista">
            {mostradas.map((v) => (
              <li key={v.id}>
                <div className="grow">
                  <b>{v.visitante}</b> <span className="mutetxt">({v.vinculoRotulo})</span>
                  <div className="mutetxt linhadois">
                    {quando(v.entrouEm)}
                    {v.aberta ? ' — na casa agora' : ` — ${v.saiuEm ? quando(v.saiuEm) : ''} (${tempo(v.minutos ?? 0)})`}
                    {v.entradaPor ? ` · registrou: ${v.entradaPor}` : ''}
                    {v.corrigida ? ' · horário corrigido, com motivo' : ''}
                  </div>
                  {v.excecao && <div className="mutetxt">Entrada por exceção: {v.excecao}</div>}
                  {/* O histórico da correção (fase 179): o que constava antes, quem
                      corrigiu, quando e por quê. A tela prometia e não mostrava. */}
                  {maisNovoEmCima(v.correcoes, (k) => k.em).map((k, i) => (
                    <div key={i} className="mutetxt">
                      Corrigida em {quando(k.em)}{k.por ? ` por ${k.por}` : ''}. Constava:{' '}
                      {quando(k.antes.entrouEm)}{k.antes.saiuEm ? ` — ${quando(k.antes.saiuEm)}` : ', sem saída'}.
                      Motivo: {k.motivo}
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          {/* Aberta a lista inteira, ela também se recolhe (fase 255): sem isto o
              botão sumia e quem abriu 44 visitas não tinha como voltar às cinco. */}
          {dados.visitas.length > 5 && (
            <button className="btn sm ghost" aria-expanded={todas} onClick={() => setTodas(!todas)}>
              {todas ? 'Mostrar só as cinco mais recentes' : `Ver as ${dados.visitas.length} visitas do período`}
            </button>
          )}
        </>
      )}
      <Explica>{dados.aviso}</Explica>
      <label className="f" htmlFor="visp-fin">
        Relatório de visitas em Word <small>(para quê; fica registrado)</small>
      </label>
      <input id="visp-fin" value={finalidade} onChange={(e) => setFinalidade(e.target.value)}
             placeholder="Ex.: relatório para a audiência concentrada" />
      <button className="btn sec block" disabled={finalidade.trim().length < 10 || exportando}
              onClick={exportar}>
        Gerar o relatório de visitas do período
      </button>
      {msg && <div className="mutetxt" role="status">{msg}</div>}
    </Secao>
  );
}
