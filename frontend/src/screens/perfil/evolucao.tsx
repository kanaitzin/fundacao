/** A folha da evolução do dia, aberta pelo perfil e por outras telas. */
import { useEffect, useState } from 'react';
import { OQueFalta } from '../../o-que-falta';
import { api } from '../../api';
import { dia } from '../../rotulos';
import { Explica } from '../../explica';
import { campoDoInstante, isoDoCampo } from '../../../../backend/src/kernel/common/tempo';

/**
 * A FOLHA DO ATENDIMENTO — escrita por quem foi junto.
 *
 * Dois campos são obrigatórios, e os dois pelo mesmo motivo: o próximo plantão
 * precisa saber QUANDO aconteceu e COMO a criança voltou. O resto entra se
 * existir — o formulário aceita o mínimo, porque o educador escreve isso na
 * volta do posto, no corredor, com a criança do lado.
 *
 * A receita entra como TEXTO do que foi entregue. Ela não altera a grade de
 * medicamentos: a grade só muda depois que a Enfermagem tria e assina (§11.1).
 */
export function FolhaEvolucao({ nome, personId, onFechar, onEnviar }: {
  nome: string; personId: string; onFechar: () => void;
  onEnviar: (corpo: Record<string, unknown>) => void;
}) {
  const [tipo, setTipo] = useState('');
  const [quando, setQuando] = useState(() => campoDoInstante());
  const [local, setLocal] = useState('');
  const [especialidade, setEspecialidade] = useState('');
  const [estadoRetorno, setEstadoRetorno] = useState('');
  const [orientacoes, setOrientacoes] = useState('');
  const [receita, setReceita] = useState('');
  const [prazoRetorno, setPrazoRetorno] = useState('');
  /*
   * AS OPÇÕES VÊM DO SERVIDOR (fase 140), e não de uma lista escrita aqui.
   *
   * A lista à mão discordava do banco e devolvia 500 em "Vacina". Enquanto ela
   * não chega, a folha **não oferece tipo nenhum** em vez de adivinhar: oferecer
   * uma lista que pode estar diferente da do servidor é como o defeito nasceu.
   */
  const [opcoes, setOpcoes] = useState<{
    tipos: { cod: string; label: string }[];
    comportamentos: { cod: string; label: string }[];
    retornosMarcados?: { id: string; retornoEm: string; quando: string; rotulo: string }[];
    aviso?: string;
  } | null>(null);
  useEffect(() => {
    let vivo = true;
    api<typeof opcoes>(`/nursing/evolutions/options?personId=${encodeURIComponent(personId)}`)
      .then((o) => { if (vivo) setOpcoes(o); })
      .catch(() => { if (vivo) setOpcoes(null); });
    return () => { vivo = false; };
  }, [personId]);
  /*
   * O RETORNO QUE ESTA CONSULTA CUMPRE (1665).
   *
   * Sem esta pergunta o retorno marcado ficava pendente para sempre, e passada
   * a data a Saúde dizia *a reagendar* sobre a consulta que já tinha acontecido.
   * Nasce "não", que é o caso comum, e só aparece quando há retorno marcado.
   */
  const [retornoDe, setRetornoDe] = useState('');
  /* O registro sigiloso já no registro (fase 287): marca quem levou. */
  const [sigiloso, setSigiloso] = useState(false);
  /* Como a criança estava, na chegada e na saída (1460). */
  const [aoChegar, setAoChegar] = useState('');
  const [aoSair, setAoSair] = useState('');
  /*
   * QUEM LEVOU A CRIANÇA (1400).
   *
   * Nasce "fui eu", que é o caso comum — e por isso a pergunta é um botão e não
   * um campo: perguntar sempre o nome faria a Enfermagem digitar o próprio nome
   * vinte vezes por semana, e campo que se digita por obrigação vira campo
   * preenchido de qualquer jeito. O nome só aparece quando foi OUTRA pessoa, que
   * é justamente quando ele não tem outro lugar onde caber: o motorista da
   * Fundação, a tia autorizada, o educador de outra casa que estava com o carro.
   */
  const [foiOutro, setFoiOutro] = useState(false);
  const [quemLevou, setQuemLevou] = useState('');
  const pode = tipo !== '' && quando.length >= 16 && estadoRetorno.trim().length >= 5
    && (!foiOutro || quemLevou.trim().length >= 3);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-evo"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-evo">Atendimento de saúde · {nome}</h3>
        <div className="notice c-info">
          Quem acompanhou é quem escreve. A <b>Enfermagem tria, complementa e assina</b> —
          e é só depois disso que uma receita nova altera a grade de medicamentos.
        </div>

        <label className="f">Tipo de atendimento</label>
        {!opcoes && (
          <div className="notice c-warn">
            A lista de tipos não chegou do servidor. Tente de novo em instantes — a tela não
            inventa a própria lista, porque foi assim que ela passou a oferecer um tipo que o
            sistema não aceita.
          </div>
        )}
        <div className="opts">
          {(opcoes?.tipos ?? []).map((t) => (
            <button type="button" key={t.cod} className="opt c-med"
                    aria-pressed={tipo === t.cod} onClick={() => setTipo(t.cod)}>
              {t.label}
            </button>
          ))}
        </div>

        {!!opcoes?.retornosMarcados?.length && (
          <>
            <label className="f">É o retorno de uma consulta marcada?</label>
            <div className="opts">
              <button type="button" className="opt c-med" aria-pressed={retornoDe === ''}
                      onClick={() => setRetornoDe('')}>
                Não
              </button>
              {opcoes.retornosMarcados.map((r) => (
                <button type="button" key={r.id} className="opt c-med" aria-pressed={retornoDe === r.id}
                        onClick={() => setRetornoDe(r.id)}>
                  Sim, o retorno de {dia(r.quando)}, marcado para {dia(r.retornoEm)} ({r.rotulo})
                </button>
              ))}
            </div>
          </>
        )}

        <label className="f" htmlFor="evo-quando">
          Quando aconteceu <small>— o horário real, não o do registro</small>
        </label>
        <input id="evo-quando" type="datetime-local" value={quando}
               onChange={(e) => setQuando(e.target.value)} />

        <label className="f" htmlFor="evo-local">Onde</label>
        <input id="evo-local" value={local} onChange={(e) => setLocal(e.target.value)}
               placeholder="Ex.: UBS do bairro, hospital, clínica" />

        <label className="f" htmlFor="evo-esp">Especialidade</label>
        <input id="evo-esp" value={especialidade} onChange={(e) => setEspecialidade(e.target.value)}
               placeholder="Ex.: pediatria, odontologia" />

        <label className="f">Quem levou a criança</label>
        <div className="opts">
          <button type="button" className="opt c-med" aria-pressed={!foiOutro}
                  onClick={() => { setFoiOutro(false); setQuemLevou(''); }}>
            Fui eu
          </button>
          <button type="button" className="opt c-med" aria-pressed={foiOutro}
                  onClick={() => setFoiOutro(true)}>
            Outra pessoa
          </button>
        </div>
        {foiOutro && (
          <>
            <label className="f" htmlFor="evo-quem">
              Quem <small>— o nome, como se escreve no papel</small>
            </label>
            <input id="evo-quem" value={quemLevou} onChange={(e) => setQuemLevou(e.target.value)}
                   placeholder="Ex.: motorista da Fundação, Seu Jorge; a tia Cláudia (autorizada)" />
          </>
        )}

        <label className="f" htmlFor="evo-ret">
          Como a criança voltou <small>— obrigatório: é o que o próximo plantão mais precisa</small>
        </label>
        <textarea id="evo-ret" value={estadoRetorno} onChange={(e) => setEstadoRetorno(e.target.value)}
                  placeholder="Ex.: voltou tranquila, sem dor referida; comeu bem no jantar." />

        {/*
          * COMO ELA ESTAVA, NA CHEGADA E NA SAÍDA (fase 140, colunas da 0530).
          *
          * As quatro opções são as do modelo de papel da Fundação. **Não é
          * avaliação da criança**: é estado observado em dois momentos, e a
          * comparação entre eles é o que a Enfermagem lê — está escrito na tela,
          * porque quem preenche às 19h precisa saber para que serve.
          *
          * Opcional, os dois: o papel também deixa em branco quando ninguém
          * observou, e campo obrigatório que ninguém observou vira chute.
          */}
        {!!opcoes?.comportamentos?.length && (
          <>
            <label className="f">Como ela estava ao CHEGAR <small>— opcional</small></label>
            <div className="opts">
              {opcoes.comportamentos.map((c) => (
                <button type="button" key={`ch-${c.cod}`} className="opt c-med"
                        aria-pressed={aoChegar === c.cod}
                        onClick={() => setAoChegar(aoChegar === c.cod ? '' : c.cod)}>
                  {c.label}
                </button>
              ))}
            </div>
            <label className="f">E ao SAIR <small>— opcional</small></label>
            <div className="opts">
              {opcoes.comportamentos.map((c) => (
                <button type="button" key={`sa-${c.cod}`} className="opt c-med"
                        aria-pressed={aoSair === c.cod}
                        onClick={() => setAoSair(aoSair === c.cod ? '' : c.cod)}>
                  {c.label}
                </button>
              ))}
            </div>
            {opcoes.aviso && <Explica>{opcoes.aviso}</Explica>}
          </>
        )}

        <label className="f" htmlFor="evo-ori">Orientações recebidas</label>
        <textarea id="evo-ori" value={orientacoes} onChange={(e) => setOrientacoes(e.target.value)}
                  placeholder="Ex.: repouso hoje; retornar se a febre passar de 38°C." />

        <label className="f" htmlFor="evo-rec">
          Receita entregue <small>— o texto do que foi prescrito</small>
        </label>
        <textarea id="evo-rec" value={receita} onChange={(e) => setReceita(e.target.value)}
                  placeholder="Ex.: amoxicilina 500 mg, 8/8h por 7 dias." />

        <label className="f" htmlFor="evo-prazo">Retorno marcado para</label>
        <input id="evo-prazo" type="date" value={prazoRetorno}
               onChange={(e) => setPrazoRetorno(e.target.value)} />

        <label className="row" style={{ gap: 8, alignItems: 'flex-start', marginTop: 12 }}>
          <input type="checkbox" checked={sigiloso} onChange={(e) => setSigiloso(e.target.checked)} />
          <span>
            <b>Registro sigiloso</b>
            <span className="mutetxt" style={{ display: 'block' }}>
              O conteúdo fica só com a Enfermagem, a técnica e a coordenação. Os outros veem que existe, o dia e quem registrou.
            </span>
          </span>
        </label>

        <OQueFalta itens={[
          tipo === '' && 'escolher o tipo de atendimento',
          quando.length < 16 && 'pôr o dia e a hora',
          estadoRetorno.trim().length < 5 && 'escrever como a criança voltou',
          foiOutro && quemLevou.trim().length < 3 && 'escrever quem levou a criança',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode}
                  onClick={() => onEnviar({
                    tipo,
                    quandoAconteceu: isoDoCampo(quando),
                    local: local || undefined,
                    especialidade: especialidade || undefined,
                    estadoRetorno,
                    orientacoes: orientacoes || undefined,
                    receita: receita || undefined,
                    prazoRetorno: prazoRetorno || undefined,
                    acompanhanteNome: foiOutro ? quemLevou.trim() : undefined,
                    comportamentoAoChegar: aoChegar || undefined,
                    comportamentoAoSair: aoSair || undefined,
                    retornoDe: retornoDe || undefined,
                    sigiloso: sigiloso || undefined,
                  })}>
            Enviar para a Enfermagem
          </button>
        </div>
      </div>
    </div>
  );
}
