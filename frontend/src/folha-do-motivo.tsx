import { useState } from 'react';
import { OQueFalta } from './o-que-falta';

/**
 * A FOLHA DO MOTIVO (fase 389). Quando um botão precisa de um motivo ou de uma
 * finalidade antes de agir, ele abre esta folha, com o campo à vista, e não a
 * caixa do navegador (`prompt`): a caixa não diz o que falta, apaga o texto se
 * a pessoa tocar fora, e no celular cobre a tela inteira sem dizer de onde veio.
 * A regra é da fase 331; o Desativar da Equipe, o Reabrir das Ocorrências e o
 * Baixar dos Acompanhamentos ainda usavam a caixa.
 *
 * `minimo` é o mesmo número que o servidor confere; `oQue` é como a frase do
 * que falta chama o campo ("o motivo", "a finalidade").
 *
 * QUEM ABRE A FOLHA SÓ A FECHA DEPOIS QUE O PEDIDO VOLTOU (fase 392): fechada
 * antes, a recusa do servidor apagava o que a pessoa escreveu. O
 * `o-motivo-na-folha.spec.ts` reprova o `onEnviar` que fecha antes do `await`.
 */
export function FolhaDoMotivo({ titulo, explicacao, rotulo, exemplo, botao, minimo = 15,
  oQue = 'o motivo', inicial = '', onFechar, onEnviar }: {
  titulo: string; explicacao: string; rotulo: string; exemplo: string; botao: string;
  minimo?: number; oQue?: string; inicial?: string;
  onFechar: () => void; onEnviar: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState(inicial);
  const pode = motivo.trim().length >= minimo;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-motivo"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-motivo">{titulo}</h3>
        <div className="notice c-info">{explicacao}</div>
        <label className="f" htmlFor="motivo-txt">{rotulo}</label>
        <textarea id="motivo-txt" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder={exemplo} />
        <OQueFalta itens={[
          !pode && `escrever ${oQue}, com pelo menos ${minimo} letras`,
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode} onClick={() => onEnviar(motivo.trim())}>
            {botao}
          </button>
        </div>
      </div>
    </div>
  );
}
