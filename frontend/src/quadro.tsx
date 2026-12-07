import { Icone } from './icones';

/**
 * AS PEÇAS DO QUADRO (fases 359 e 360): o desenho de painel que o Painel das unidades
 * e o Ranking das casas usam. A ficha é um número com o rótulo em cima; o medidor é a
 * barra de 0 a 100 na cor do gráfico. A cor de ESTADO só entra pelo `estado`, com o
 * desenho e a palavra, nunca sozinha.
 */
export function Ficha({ rotulo, valor, detalhe, estado, medida, aoTocar, escolhida }: {
  rotulo: string; valor: number | string; detalhe?: string; estado?: 'atencao';
  /** De 0 a 100, desenha o medidor embaixo do número. */
  medida?: number | null;
  /** Com ela, a ficha é um botão que escolhe (o recorte do Ranking). */
  aoTocar?: () => void; escolhida?: boolean;
}) {
  const miolo = (
    <>
      <span className="quadro-rotulo">{rotulo}</span>
      <span className="quadro-valor">{valor}</span>
      {medida != null && <Medidor valor={medida} />}
      {estado === 'atencao' && (
        <span className="quadro-estado"><Icone nome="alerta" /> Pede atenção</span>
      )}
      {detalhe && <span className="quadro-detalhe">{detalhe}</span>}
    </>
  );
  const classe = `quadro-ficha${estado ? ' atencao' : ''}${escolhida ? ' escolhida' : ''}`;
  return aoTocar
    ? <button type="button" className={`${classe} quadro-ficha-botao`} aria-pressed={!!escolhida} onClick={aoTocar}>{miolo}</button>
    : <div className={classe}>{miolo}</div>;
}

export function Medidor({ valor }: { valor: number }) {
  return (
    <span className="medidor" aria-hidden="true">
      <span style={{ width: `${Math.max(0, Math.min(100, Math.round(valor)))}%` }} />
    </span>
  );
}
