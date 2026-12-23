import type { ReactNode } from 'react';
import { Icone, type NomeDoIcone } from './icones';

/**
 * AS PEÇAS DO QUADRO (fases 359 e 360): o desenho de painel que o Painel das unidades
 * e o Ranking das casas usam. A ficha é um número com o rótulo em cima; o medidor é a
 * barra de 0 a 100 na cor do gráfico. A cor de ESTADO só entra pelo `estado`, com o
 * desenho e a palavra, nunca sozinha.
 */
export function Ficha({ rotulo, valor, detalhe, estado, medida, aoTocar, escolhida, icone }: {
  rotulo: string; valor: number | string; detalhe?: string; estado?: 'atencao';
  /** O desenho do assunto, ao lado do rótulo (fase 400). */
  icone?: NomeDoIcone;
  /** De 0 a 100, desenha o medidor embaixo do número. */
  medida?: number | null;
  /** Com ela, a ficha é um botão que escolhe (o recorte do Ranking). */
  aoTocar?: () => void; escolhida?: boolean;
}) {
  const miolo = (
    <>
      <span className="quadro-cabeca">
        <span className="quadro-rotulo">{rotulo}</span>
        {icone && <span className="quadro-icone" aria-hidden="true"><Icone nome={icone} tamanho={18} /></span>}
      </span>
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

/**
 * O ARCO DO NÚMERO GRANDE (fase 400): de 0 a 100, com o número no meio. É o mesmo dado do
 * medidor em barra, no desenho de painel; quem usa leitor de tela ouve só o número.
 */
export function Arco({ valor, children }: { valor: number; children: ReactNode }) {
  const v = Math.max(0, Math.min(100, Math.round(valor)));
  const d = 'M14 74 A56 56 0 0 1 126 74';
  return (
    <span className="arco">
      <svg viewBox="0 0 140 84" aria-hidden="true">
        <path d={d} className="arco-trilho" pathLength={100} />
        {v > 0 && <path d={d} className="arco-cheio" pathLength={100} strokeDasharray={`${v} 100`} />}
      </svg>
      <span className="arco-miolo">{children}</span>
    </span>
  );
}

/** O anel pequeno, com o código da casa no meio: a ocupação contra as vagas dela. */
export function Anel({ valor, acima, children }: { valor: number; acima?: boolean; children: ReactNode }) {
  const v = Math.max(0, Math.min(100, Math.round(valor)));
  return (
    <span className="anel" aria-hidden="true">
      <svg viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="27" className="arco-trilho" />
        {v > 0 && <circle cx="32" cy="32" r="27" pathLength={100} strokeDasharray={`${v} 100`}
          transform="rotate(-90 32 32)" className={`arco-cheio${acima ? ' acima' : ''}`} />}
      </svg>
      <span>{children}</span>
    </span>
  );
}

/** Um ponto de uma série de colunas: o mês, o período de prestação, o que for. */
export interface PontoDaSerie { chave: string; curto: string; longo: string; valor: number | null }

/**
 * COLUNAS PEQUENAS DE UMA SÉRIE SÓ (fase 359; aqui desde a 361, para o Financeiro): o último ponto
 * cheio, os de antes mais claros. O `formatar` diz como o número se lê (o dinheiro em reais).
 */
export function Colunas({ titulo, serie, formatar = String }: {
  titulo: string; serie: PontoDaSerie[]; formatar?: (n: number) => string;
}) {
  const validos = serie.filter((s) => s.valor !== null) as (PontoDaSerie & { valor: number })[];
  if (validos.length === 0) return null;
  const max = Math.max(1, ...validos.map((s) => s.valor));
  const W = 220; const H = 96; const base = H - 18; const passo = W / serie.length;
  const larg = Math.min(22, passo - 10);
  const ultimo = serie[serie.length - 1];
  const ler = (v: number | null) => (v === null ? 'sem número' : formatar(v));
  const descricao = `${titulo}: ` + serie.map((s) => `${s.curto} ${ler(s.valor)}`).join(', ');
  return (
    <figure className="quadro-colunas">
      <figcaption>
        <span className="quadro-rotulo">{titulo}</span>
        <span className="quadro-valor pequeno">{ultimo.valor === null ? '—' : formatar(ultimo.valor)}</span>
        <span className="quadro-detalhe">em {ultimo.longo}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={descricao} preserveAspectRatio="xMidYMid meet">
        <line x1="0" x2={W} y1={base + 0.5} y2={base + 0.5} className="colunas-base" />
        {serie.map((s, i) => {
          const v = s.valor ?? 0;
          const h = Math.max(v > 0 ? 3 : 0, Math.round((v / max) * (base - 14)));
          const x = i * passo + (passo - larg) / 2;
          const r = Math.min(6, h);
          const atual = i === serie.length - 1;
          const caminho = h === 0 ? '' : `M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} `
            + `H${x + larg - r} Q${x + larg},${base - h} ${x + larg},${base - h + r} V${base} Z`;
          return (
            <g key={s.chave} className="coluna">
              <title>{`${s.longo}: ${ler(s.valor)}`}</title>
              <rect x={i * passo} y="0" width={passo} height={H} className="coluna-alvo" />
              {caminho && <path d={caminho} className={atual ? 'coluna-atual' : 'coluna-antes'} />}
              {/* O número da coluna aparece ao passar o dedo ou o mouse; todos estão na tabela. */}
              {s.valor !== null && <text x={x + larg / 2} y={base - h - 4} textAnchor="middle" className="coluna-valor">{formatar(s.valor)}</text>}
              <text x={x + larg / 2} y={H - 4} textAnchor="middle" className="colunas-mes">{s.curto}</text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
