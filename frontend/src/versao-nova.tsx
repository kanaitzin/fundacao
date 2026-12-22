/**
 * SAIU UMA VERSÃO NOVA (fase 393, achado da avaliação geral de 22/12).
 *
 * O tablet da casa fica aberto por dias. O aparelho guarda a tela no próprio navegador, e só
 * procurava versão nova quando alguém recarregava a página: depois de uma atualização do
 * servidor, a casa seguia com a tela antiga conversando com o servidor novo, sem ninguém
 * saber. E o que a tela traz só quando precisa (abrir um PDF, ler o texto de um papel) podia
 * já não existir no servidor com o nome antigo.
 *
 *  - A tela pergunta por versão nova de meia em meia hora e ao voltar para a frente.
 *  - Com gente dentro, NUNCA recarrega sozinha: avisa, e a pessoa atualiza quando terminar o
 *    que está escrevendo. *Depois* cala o aviso por meia hora.
 *  - Na tela de entrada, com os campos vazios, não há o que perder: ela se atualiza sozinha.
 *
 * No protótipo, que é um arquivo só, não há versão para procurar.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Icone } from './icones';

const DE_QUANTO_EM_QUANTO_MS = 30 * 60_000;
/** Voltar para a tela várias vezes seguidas não vira uma pergunta por vez. */
const MINIMO_ENTRE_PERGUNTAS_MS = 5 * 60_000;

let haNova = false;
const quemOuve = new Set<() => void>();

/** Liga a procura, uma vez, quando o aplicativo abre (`main.tsx`). */
export function procurarVersaoNova() {
  if (import.meta.env.VITE_PROTOTIPO === '1' || !('serviceWorker' in navigator)) return;
  /* Na primeira visita o trabalhador assume a página pela primeira vez, e isso não é versão nova. */
  let jaTinha = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!jaTinha) { jaTinha = true; return; }
    haNova = true;
    quemOuve.forEach((f) => f());
  });
  let ultima = Date.now();
  const perguntar = async (minimo: number) => {
    if (haNova || Date.now() - ultima < minimo) return;
    ultima = Date.now();
    try { await (await navigator.serviceWorker.getRegistration())?.update(); }
    catch { /* sem sinal: pergunta na próxima */ }
  };
  setInterval(() => { void perguntar(0); }, DE_QUANTO_EM_QUANTO_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void perguntar(MINIMO_ENTRE_PERGUNTAS_MS);
  });
}

/**
 * GUARDA O SISTEMA NO APARELHO, para abrir sem internet (fase 395). O trabalhador baixa todos os
 * arquivos de uma vez, e na primeira visita isso disputava o sinal com a entrada e as telas: só
 * começa depois que elas desceram (`App.tsx`). Quem já o tem o recebe de volta na hora.
 */
export function guardarNoAparelho() {
  if (!import.meta.env.PROD || import.meta.env.VITE_PROTOTIPO === '1' || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => { /* a tela segue sem ele */ });
}

const useHaNova = () => useSyncExternalStore(
  (f) => { quemOuve.add(f); return () => { quemOuve.delete(f); }; }, () => haNova);

/** O aviso para quem está dentro do sistema. */
export function AvisoDeVersaoNova() {
  const nova = useHaNova();
  const [calado, setCalado] = useState(false);
  useEffect(() => {
    if (!calado) return undefined;
    const t = setTimeout(() => setCalado(false), DE_QUANTO_EM_QUANTO_MS);
    return () => clearTimeout(t);
  }, [calado]);
  if (!nova || calado) return null;
  return (
    <div className="notice c-info versao-nova" role="status">
      <p>
        <b>Saiu uma versão nova do Rede Acolher.</b> Termine o que está escrevendo e atualize.
        Ao atualizar, o sistema pede a sua senha de novo.
      </p>
      <div className="acoes">
        <button type="button" className="btn sm" onClick={() => window.location.reload()}>
          <Icone nome="sincronizacao" tamanho={16} /> Atualizar agora
        </button>
        <button type="button" className="btn sm sec" onClick={() => setCalado(true)}>Depois</button>
      </div>
    </div>
  );
}

/** Na entrada, com nada escrito, atualiza sozinha. */
export function useAtualizarNaEntrada(vazia: boolean) {
  const nova = useHaNova();
  useEffect(() => { if (nova && vazia) window.location.reload(); }, [nova, vazia]);
}
