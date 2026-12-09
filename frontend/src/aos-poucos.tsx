import { useEffect, useState } from 'react';
import { quantos } from '../../backend/src/kernel/common/quantos';

/**
 * A LISTA QUE CRESCE AOS POUCOS (fase 368, pedido de 09/12: *se na página do perfil tem como
 * ter mais de uma página para a gente continuar acompanhando, ou se ele roda infinitamente*).
 *
 * Com cinco anos de uma criança, a aba Atendimentos desenhava os 240 atendimentos de uma vez
 * (82 mil pixels de rolagem) e a Família e visitas, 28 mil. Aqui a lista mostra os mais
 * recentes e o botão traz os mais antigos aos poucos; Recolher volta ao começo. A lista chega
 * inteira do servidor: nada some, só não é desenhado tudo de uma vez.
 *
 * Quando a lista muda de tamanho para menos (uma busca, um filtro), volta ao começo.
 */
export function useAosPoucos<T>(lista: readonly T[] | null | undefined, inicial = 20, passo = 20,
                                /* A lista em ordem de data, do mais antigo ao mais recente (fase 369),
                                   segue com os seguintes. */
                                rotulo = 'Ver mais antigos') {
  const [n, setN] = useState(inicial);
  const total = lista?.length ?? 0;
  useEffect(() => { if (total <= inicial) setN(inicial); }, [total, inicial]);
  const mostrados = (lista ?? []).slice(0, n);
  const restam = Math.max(0, total - n);
  const botao = total > inicial ? (
    <div className="row aos-poucos" style={{ gap: 8, marginTop: 6 }}>
      {restam > 0 && (
        <button type="button" className="btn sm ghost" onClick={() => setN(n + passo)}>
          {rotulo}, {Math.min(passo, restam)} de {quantos(restam, 'que falta', 'que faltam')}
        </button>
      )}
      {n > inicial && (
        <button type="button" className="btn sm ghost" onClick={() => setN(inicial)}>Recolher</button>
      )}
      <span className="mutetxt">{mostrados.length} de {total}</span>
    </div>
  ) : null;
  return { mostrados, botao };
}
