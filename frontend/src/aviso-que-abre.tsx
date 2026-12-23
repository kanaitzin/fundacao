/**
 * O AVISO QUE ABRE (fase 377, pedido de 13/12: "aqueles avisos lá em cima como alerta...
 * vir com ele minimizado, tu clica e abre aquilo, e uma linha dividindo cada um deles").
 *
 * No celular, os avisos do alto do Dia e dos Acolhidos vinham abertos, um embaixo do outro,
 * e empurravam a primeira tarefa para a segunda tela. Aqui o aviso nasce FECHADO numa linha:
 * o título, quantos são e, quando há, o que não pode esperar um toque (o `destaque`, como o
 * retorno ainda não registrado). Um toque abre a lista, com uma linha separando cada item.
 *
 * O aviso em si nunca some nem se recolhe para dentro de outra caixa: a cor dele continua à
 * vista (a regra da fase 230). O que se recolhe é só a lista.
 */
import { useState, type ReactNode } from 'react';
import { Icone } from './icones';

/** O desenho de cada tom (fase 399), no lugar do triângulo: diz do que o aviso trata antes da palavra. */
const DESENHO: Record<string, string> = { 'c-crit': 'alerta', 'c-warn': 'alerta', 'c-info': 'sino', 'c-brand': 'conquista' };

export function AvisoQueAbre({ titulo, quantos, tom, destaque, chave, desenho, aberto: inicial = false, children }: {
  titulo: ReactNode;
  /** Quantos itens a lista tem: vai na pílula ao lado do título. */
  quantos: number;
  /** A cor de estado do aviso (c-crit, c-warn, c-info), ou nada para o cartão neutro. */
  tom?: 'c-crit' | 'c-warn' | 'c-info' | 'c-brand';
  /** O que fica à vista mesmo fechado: o que não pode esperar um toque. */
  destaque?: ReactNode;
  /** Nome curto e único na tela, para o aria-controls e para os ensaios. */
  chave: string;
  /** O desenho do azulejo, quando o do tom não serve. */
  desenho?: string;
  aberto?: boolean;
  children: ReactNode;
}) {
  const [aberto, setAberto] = useState(inicial);
  return (
    <section className={`aviso-que-abre ${tom ? `notice ${tom}` : 'card'}`} data-aviso={chave}>
      <button type="button" className="aviso-cabeca" aria-expanded={aberto}
              aria-controls={`aviso-${chave}`} onClick={() => setAberto(!aberto)}>
        <span className="aviso-desenho" aria-hidden="true"><Icone nome={desenho ?? DESENHO[tom ?? ''] ?? 'acolhidos'} tamanho={19} /></span>
        <b className="aviso-titulo">{titulo}</b>
        <span className="pill aviso-quantos">{quantos}</span>
        <span className="aviso-acao">{aberto ? 'Fechar' : 'Abrir'}</span>
      </button>
      {destaque && <div className="aviso-destaque">{destaque}</div>}
      {aberto && <div className="aviso-itens" id={`aviso-${chave}`}>{children}</div>}
    </section>
  );
}
