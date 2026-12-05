/**
 * A COR DE CADA UNIDADE (fase 354, pedido de 05/12: "a portaria é uma só para todas as casas,
 * então pinta e coloca o nome de cada casa para eles saberem de qual é qual").
 *
 * É a quinta pergunta que uma cor responde no sistema (as outras quatro estão em `cargos.tsx` e
 * em `cores-da-casa.ts`): *de qual casa é isto?* Por isso a regra é a mesma das chamadas da casa:
 * a cor só pinta a borda, a barra e o ponto, **o nome da casa vem sempre escrito ao lado**, e
 * nenhuma delas é verde, vermelha ou amarela, que são as cores de ESTADO (*isto ainda precisa de
 * alguém?*). A cor da casa nunca diz se a casa vai bem ou mal.
 *
 * Os tons saem da paleta das chamadas (`CORES_DA_CASA`), todos com 3:1 contra o fundo claro.
 * Casa nova, que não está aqui, recebe uma cor da reserva pelo código, sempre a mesma.
 */
import { CORES_DA_CASA, type CorDaCasa } from './cores-da-casa';

const DA_UNIDADE: Record<string, string> = {
  AI1: 'mar',
  AI2: 'uva',
  AI3: 'petroleo',
  AI4: 'framboesa',
  ARM1: 'canela',
  ARM2: 'anil',
  ARM3: 'ameixa',
  ARM4: 'abobora',
};

const RESERVA = ['ceu', 'violeta', 'caramelo', 'ardosia', 'orquidea', 'piscina', 'tijolo', 'vinho'];

const pelo = (codigo: string) => CORES_DA_CASA.find((c) => c.codigo === codigo)!;

/** A cor de uma unidade pelo código dela (AI3, ARM1...). */
export function corDaUnidade(codigoDaCasa: string | null | undefined): CorDaCasa {
  const k = String(codigoDaCasa ?? '').toUpperCase();
  if (DA_UNIDADE[k]) return pelo(DA_UNIDADE[k]);
  let h = 0;
  for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return pelo(RESERVA[h % RESERVA.length]);
}

/** As cores fixas, para o teste conferir que nenhuma se repete nem é cor de estado. */
export const CORES_DAS_UNIDADES = DA_UNIDADE;
