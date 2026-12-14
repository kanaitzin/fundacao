/** A aba Judiciário do perfil: a folha do judicial e os ofícios. */
import { useEffect, useState } from 'react';
import { api } from '../../api';
import { dia, maisNovoEmCima } from '../../rotulos';
import { quantos } from '../../../../backend/src/kernel/common/quantos';
import { BlocoQueAbre } from './comum';
import type { Judicial } from './comum';

/**
 * A FOLHA DA SITUAÇÃO JUDICIAL.
 *
 * Só o que MUDA com o tempo: vara, processo, guia, situação e observações. O
 * MOTIVO do acolhimento e a MEDIDA não se editam por aqui — eles pertencem ao
 * episódio, e mudá-los seria reescrever por que a criança foi acolhida.
 *
 * O servidor grava no episódio ATIVO. Um acolhimento anterior, encerrado,
 * continua contando o que de fato houve naquela época.
 */
export function FolhaJudicial({ judicial, onFechar, onSalvar }: {
  judicial: Judicial; onFechar: () => void;
  onSalvar: (campos: Record<string, string | null>) => void;
}) {
  const [vara, setVara] = useState(judicial.vara ?? '');
  const [processo, setProcesso] = useState(judicial.processo ?? '');
  const [guia, setGuia] = useState(judicial.guia ?? '');
  const [situacao, setSituacao] = useState(judicial.situacao ?? '');
  const [obs, setObs] = useState(judicial.observacoes ?? '');

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-jud"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-jud">Atualizar a situação judicial</h3>
        <div className="notice c-med">
          Área restrita. A atualização vale para o <b>acolhimento em curso</b>: um acolhimento
          anterior continua contando o que houve naquela época. O <b>motivo</b> e a <b>medida</b>
          não se editam aqui — eles são do episódio.
        </div>

        <label className="f" htmlFor="jud-sit">
          Situação <small>— o que está valendo agora</small>
        </label>
        <textarea id="jud-sit" value={situacao} onChange={(e) => setSituacao(e.target.value)}
                  placeholder="Ex.: audiência concentrada realizada em 12/08; manutenção do acolhimento e reavaliação em 90 dias." />

        <label className="f" htmlFor="jud-vara">Vara</label>
        <input id="jud-vara" value={vara} onChange={(e) => setVara(e.target.value)} />

        <label className="f" htmlFor="jud-proc">Processo</label>
        <input id="jud-proc" className="mono" value={processo}
               onChange={(e) => setProcesso(e.target.value)} />

        <label className="f" htmlFor="jud-guia">Guia</label>
        <input id="jud-guia" className="mono" value={guia} onChange={(e) => setGuia(e.target.value)} />

        <label className="f" htmlFor="jud-obs">Observações</label>
        <textarea id="jud-obs" value={obs} onChange={(e) => setObs(e.target.value)} />

        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" onClick={() => onSalvar({
            vara: vara.trim() || null, processo: processo.trim() || null,
            guia: guia.trim() || null, situacao: situacao.trim() || null,
            observacoes: obs.trim() || null,
          })}>
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * OS OFÍCIOS SOBRE ELA (fase 118).
 *
 * `external_communication.person_id` era gravado desde a migração 0320 e
 * **nenhuma consulta o lia** — nem o detalhe da ocorrência, nem a lista da
 * casa. Um ofício ao Judiciário, ao Conselho Tutelar ou ao Ministério Público
 * SOBRE a Alice não aparecia em lugar nenhum da vida da Alice. É o tipo de
 * documento que a audiência pergunta se existe.
 *
 * O alcance é o da `ec_select`, e o educador de plantão continua sem ler
 * ofício: quando não há nada a mostrar, o bloco não existe.
 */
export function OficiosDoAcolhido({ personId }: { personId: string }) {
  const [linhas, setLinhas] = useState<{
    id: string; orgao: string; destinatarioFuncional: string | null;
    canal: string | null; status: string; resumo: string | null;
    quando: string | null; entregueEm: string | null; responsavel: string | null;
  }[] | null>(null);

  useEffect(() => {
    let vivo = true;
    api<any[]>(`/incidents/communications/person/${personId}`)
      .then((d) => { if (vivo) setLinhas(d); })
      .catch(() => { if (vivo) setLinhas([]); });
    return () => { vivo = false; };
  }, [personId]);

  if (!linhas || linhas.length === 0) return null;
  return (
    <BlocoQueAbre chave="oficios" titulo="Comunicações a órgãos externos"
      resumo={(() => {
        const ultimo = maisNovoEmCima(linhas, (o) => o.quando)[0];
        const pendentes = linhas.filter((o) => o.status !== 'entregue_manualmente').length;
        return [quantos(linhas.length, 'ofício', 'ofícios'),
                ultimo?.quando ? `o último em ${dia(String(ultimo.quando).slice(0, 10))}` : null,
                pendentes ? `${quantos(pendentes, 'ainda não entregue', 'ainda não entregues')}` : null]
          .filter(Boolean).join(', ');
      })()}>
      <p className="mutetxt" style={{ marginTop: 0 }}>
        Ofícios redigidos sobre esta criança. A entrega é feita pelo canal de costume da
        instituição, e fica registrada aqui com o nome de quem entregou.
      </p>
      <ul className="lista">
        {maisNovoEmCima(linhas, (o) => o.quando).map((o) => (
          <li key={o.id}>
            <div className="grow">
              <b className="ff">{o.orgao}</b>
              {o.destinatarioFuncional ? <> · {o.destinatarioFuncional}</> : null}
              <div className="mutetxt linhadois">
                {o.quando ? dia(String(o.quando).slice(0, 10)) : '—'}
                {o.entregueEm ? ` · entregue ${dia(String(o.entregueEm).slice(0, 10))}` : ''}
                {o.responsavel ? ` · responsável: ${o.responsavel}` : ''}
              </div>
              {o.resumo && <div>{o.resumo}</div>}
            </div>
            <span className={`pill ${o.status === 'entregue_manualmente' ? 'c-ok' : 'c-warn'}`}>
              {o.status === 'entregue_manualmente' ? 'entregue'
                : o.status === 'aprovado' ? 'aprovado'
                : o.status === 'em_revisao' ? 'em revisão' : 'rascunho'}
            </span>
          </li>
        ))}
      </ul>
    </BlocoQueAbre>
  );
}
