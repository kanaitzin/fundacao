/**
 * A REFEIÇÃO E A CHAMADA DELA NUMA LINHA SÓ (fase 379, decidido pelo dono em 14/12: *junta a
 * janta*).
 *
 * A rotina da casa manda a atividade "Janta" e a chamada da casa manda a chamada "Janta", e o
 * Dia mostrava duas linhas para a mesma refeição, com dois estados. Aqui a chamada vai para
 * dentro da atividade com o mesmo nome e até uma hora e meia de distância: a linha é a da
 * atividade, e a chamada aparece nela com a situação e o Abrir chamada. A chamada sem
 * atividade parecida continua sozinha. Nada se apaga: é só a forma de mostrar.
 */
export interface LinhaDoDia {
  id: string; at: string; kind: string; title: string; state: string; feito?: boolean;
  actions?: { command: string; label: string }[];
  /** A chamada da mesma refeição, quando o Dia juntou as duas. */
  chamada?: LinhaDoDia;
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const NOVENTA_MINUTOS = 90 * 60 * 1000;

export function juntarRefeicaoEChamada<T extends LinhaDoDia>(lista: T[]): T[] {
  const chamadas = lista.filter((e) => e.id.startsWith('check:') && e.kind === 'refeicao');
  if (!chamadas.length) return lista;
  const usadas = new Set<string>();
  const juntas = lista.map((e) => {
    if (!e.id.startsWith('activity:') || e.kind !== 'refeicao') return e;
    const t = new Date(e.at).getTime();
    const par = chamadas.find((c) => !usadas.has(c.id) && semAcento(c.title) === semAcento(e.title)
      && Math.abs(new Date(c.at).getTime() - t) <= NOVENTA_MINUTOS);
    if (!par) return e;
    usadas.add(par.id);
    return { ...e, chamada: par };
  });
  return juntas.filter((e) => !usadas.has(e.id));
}

/** Ainda espera alguém: a atividade ou a chamada dela. */
export const chamadaPendente = (e: LinhaDoDia) => !!e.chamada && !e.chamada.feito;
