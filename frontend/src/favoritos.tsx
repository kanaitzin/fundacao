import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { Icone } from './icones';
import { OQueFalta } from './o-que-falta';
import { MAXIMO_DE_FAVORITOS } from '../../backend/src/modules/identity/favoritos.regra';

/*
 * OS FAVORITOS DE CADA PESSOA (fase 390, pedido de 18/12: "tanto no computador quanto
 * no celular fiquem os mesmos menus escolhidos como principal; pressionando nos botões
 * dos menus no celular, abre todos e tu seleciona quais ficam").
 *
 * Até cinco telas, guardadas no servidor com a pessoa: valem no celular dela, no
 * tablet da casa e no computador. No celular são a barra de baixo; no computador, o
 * alto da coluna. `null` é o padrão do cargo, que é a barra de sempre. Nada some:
 * o que não está nos favoritos continua no Mais e na coluna.
 */

export interface TelaEscolhivel { aba: string; icone: string; label: string; curto?: string }

export function useFavoritos(pessoa: string | null) {
  const [favoritos, setFavoritos] = useState<string[] | null>(null);
  useEffect(() => {
    setFavoritos(null);
    if (!pessoa) return;
    let vale = true;
    api<{ telas: string[] | null }>('/users/me/favoritos')
      .then((r) => { if (vale) setFavoritos(Array.isArray(r?.telas) ? r.telas : null); })
      .catch(() => { /* sem resposta, fica o padrão do cargo */ });
    return () => { vale = false; };
  }, [pessoa]);
  const gravarFavoritos = async (telas: string[] | null) => {
    const r = await api<{ telas: string[] | null }>('/users/me/favoritos', { method: 'POST', body: JSON.stringify({ telas }) });
    setFavoritos(Array.isArray(r?.telas) ? r.telas : null);
  };
  return { favoritos, gravarFavoritos };
}

/** A partir de 1080 px a barra de baixo vira o alto da coluna (a mesma regra do `styles.css`). */
export function useNoMonitor() {
  const consulta = '(min-width:1080px)';
  const [sim, setSim] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(consulta).matches);
  useEffect(() => {
    const m = window.matchMedia?.(consulta);
    if (!m) return;
    const mudou = () => setSim(m.matches);
    mudou();
    m.addEventListener?.('change', mudou);
    return () => m.removeEventListener?.('change', mudou);
  }, []);
  return sim;
}

/** O toque longo na barra (600 ms) e o botão direito abrem a escolha. */
export function useToqueLongo(abrir: () => void) {
  const timer = useRef<number | null>(null);
  const segurou = useRef(false);
  const parar = () => { if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null; } };
  return {
    onPointerDown: () => {
      parar();
      segurou.current = false;
      timer.current = window.setTimeout(() => { segurou.current = true; timer.current = null; abrir(); }, 600);
    },
    onPointerUp: parar, onPointerLeave: parar, onPointerCancel: parar,
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); parar(); abrir(); },
    /* O toque que abriu a escolha não abre também a tela em que o dedo estava. */
    onClickCapture: (e: React.MouseEvent) => {
      if (segurou.current) { segurou.current = false; e.preventDefault(); e.stopPropagation(); }
    },
  };
}

export function FolhaDosFavoritos({ telas, escolhidas, comPadrao, onFechar, onGravar }: {
  telas: TelaEscolhivel[]; escolhidas: string[]; comPadrao: boolean;
  onFechar: () => void; onGravar: (telas: string[] | null) => Promise<void>;
}) {
  const [sel, setSel] = useState<string[]>(escolhidas.filter((a) => telas.some((t) => t.aba === a)).slice(0, MAXIMO_DE_FAVORITOS));
  const [erro, setErro] = useState('');
  const cheio = sel.length >= MAXIMO_DE_FAVORITOS;
  const tocar = (aba: string) => {
    setErro('');
    setSel((antes) => antes.includes(aba) ? antes.filter((a) => a !== aba)
      : antes.length >= MAXIMO_DE_FAVORITOS ? antes : [...antes, aba]);
  };
  const gravar = async (lista: string[] | null) => {
    try { await onGravar(lista); onFechar(); } catch (e) { setErro((e as Error).message || 'Não foi possível gravar.'); }
  };
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-favoritos"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet favoritos-folha">
        <h3 id="t-favoritos">Os seus favoritos</h3>
        <p className="mutetxt">
          Escolha até {MAXIMO_DE_FAVORITOS} telas. No celular elas ficam na barra de baixo, no computador no alto
          da coluna, e valem em qualquer aparelho em que você entrar. As outras continuam no Mais.
        </p>
        <p className="favoritos-conta" role="status">{sel.length} de {MAXIMO_DE_FAVORITOS} escolhidas</p>
        <div className="favoritos-grade">
          {telas.map((t) => {
            const pos = sel.indexOf(t.aba);
            const marcada = pos >= 0;
            return (
              <button key={t.aba} type="button" className={`favorito-opcao${marcada ? ' on' : ''}`}
                      aria-pressed={marcada} disabled={!marcada && cheio}
                      onClick={() => tocar(t.aba)}>
                <Icone nome={t.icone} /> <span className="grow">{t.label}</span>
                {marcada && <span className="favorito-ordem" aria-hidden="true">{pos + 1}</span>}
              </button>
            );
          })}
        </div>
        {cheio && <p className="mutetxt">Para pôr outra, tire uma das escolhidas.</p>}
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[!sel.length && 'escolher pelo menos uma tela']} />
        <div className="row rodape">
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!sel.length} onClick={() => gravar(sel)}>
            Gravar os favoritos
          </button>
        </div>
        {comPadrao && (
          <button type="button" className="btn sec block" style={{ marginTop: 10 }} onClick={() => gravar(null)}>
            Voltar ao padrão do cargo
          </button>
        )}
      </div>
    </div>
  );
}
