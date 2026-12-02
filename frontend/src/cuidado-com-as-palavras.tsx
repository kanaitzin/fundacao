import { useEffect, useRef, useState } from 'react';
import { palavrasQueRotulam, sugestaoDoFato } from '../../backend/src/modules/assistente/palavras-que-rotulam';
import { api, casaDaTela } from './api';
import { avisoDaCriancaCitada, outrasCriancasCitadas } from './crianca-citada';
import type { CriancaCitavel } from './crianca-citada';

/** As crianças da casa aberta, lidas uma vez por casa (a mesma lista da busca do topo). */
const criancasPorCasa = new Map<string, Promise<CriancaCitavel[]>>();
function criancasDaCasa(): Promise<CriancaCitavel[]> {
  const casa = casaDaTela();
  if (!casa) return Promise.resolve([]);
  if (!criancasPorCasa.has(casa)) {
    criancasPorCasa.set(casa, api<CriancaCitavel[]>(`/people?houseId=${casa}`)
      .then((l) => (Array.isArray(l) ? l.map((c) => ({ id: c.id, nome: c.nome })) : []))
      .catch(() => { criancasPorCasa.delete(casa); return []; }));
  }
  return criancasPorCasa.get(casa)!;
}

/** O perfil aberto na tela, quando há (a marca fica no topo do perfil, fase 336). */
function criancaAberta(): CriancaCitavel | null {
  const el = document.querySelector<HTMLElement>('main.conteudo [data-crianca-aberta]');
  const id = el?.dataset.criancaAberta; const nome = el?.dataset.criancaNome;
  return id && nome ? { id, nome } : null;
}

/**
 * O CUIDADO COM AS PALAVRAS (fase 243). Mora uma vez só no `App.tsx`, como o
 * microfone, e acompanha o campo de texto longo que tem o foco. Quando a pessoa
 * escreve uma palavra que rotula a criança, aparece embaixo do campo a sugestão
 * de escrever o fato. Só sugere: não impede de salvar, e nada é guardado nem
 * contado. "Entendi" fecha a sugestão daquela palavra naquele campo.
 *
 * E A CRIANÇA CITADA NO REGISTRO DE OUTRA (fase 336, pauta F54c): com o perfil de uma
 * criança aberto, o texto que cita o nome de outra criança da casa ganha o aviso de escrever
 * outro acolhido. A regra mora em `crianca-citada.ts`. Também só aviso, com o mesmo Entendi.
 */
export function CuidadoComAsPalavras() {
  const [campo, setCampo] = useState<HTMLTextAreaElement | null>(null);
  const [palavra, setPalavra] = useState<string | null>(null);
  const [citadas, setCitadas] = useState<CriancaCitavel[]>([]);
  const [aberta, setAberta] = useState<CriancaCitavel | null>(null);
  const citadasFora = useRef(new WeakMap<HTMLTextAreaElement, Set<string>>());
  const [pos, setPos] = useState<{ top: number; left: number; largura: number } | null>(null);
  const dispensadas = useRef(new WeakMap<HTMLTextAreaElement, Set<string>>());

  useEffect(() => {
    const aoFocar = (e: FocusEvent) => {
      const el = e.target as HTMLElement;
      if (el instanceof HTMLTextAreaElement && !el.closest('.acolhe-painel, [data-sem-cuidado]')) setCampo(el);
      else if (!(el as HTMLElement)?.closest?.('.cuidado-palavras, .ditado')) setCampo(null);
    };
    document.addEventListener('focusin', aoFocar);
    return () => document.removeEventListener('focusin', aoFocar);
  }, []);

  /* Lê o campo enquanto a pessoa escreve (ou dita), com um pequeno atraso. */
  useEffect(() => {
    if (!campo) { setPalavra(null); setCitadas([]); return undefined; }
    let espera: ReturnType<typeof setTimeout> | null = null;
    const daCrianca = criancaAberta();
    setAberta(daCrianca);
    let lista: CriancaCitavel[] = [];
    if (daCrianca) void criancasDaCasa().then((l) => { lista = l; ler(); });
    const ler = () => {
      const fora = dispensadas.current.get(campo) ?? new Set<string>();
      setPalavra(palavrasQueRotulam(campo.value).find((p) => !fora.has(p)) ?? null);
      const jaVistas = citadasFora.current.get(campo) ?? new Set<string>();
      setCitadas(daCrianca ? outrasCriancasCitadas(campo.value, daCrianca, lista).filter((c) => !jaVistas.has(c.id)) : []);
    };
    const aoEscrever = () => { if (espera) clearTimeout(espera); espera = setTimeout(ler, 600); };
    ler();
    campo.addEventListener('input', aoEscrever);
    return () => { campo.removeEventListener('input', aoEscrever); if (espera) clearTimeout(espera); };
  }, [campo]);

  /* Acompanha o campo quando a folha rola ou a tela muda de tamanho. */
  useEffect(() => {
    if (!campo || (!palavra && !citadas.length)) { setPos(null); return undefined; }
    let quadro = 0;
    const medir = () => {
      if (!campo.isConnected) { setCampo(null); return; }
      const r = campo.getBoundingClientRect();
      setPos({ top: r.bottom + 4, left: Math.max(4, r.left), largura: Math.max(200, r.width) });
      quadro = requestAnimationFrame(medir);
    };
    medir();
    return () => cancelAnimationFrame(quadro);
  }, [campo, palavra, citadas.length]);

  if (!campo || !pos) return null;
  if (!palavra && citadas.length && aberta) {
    return (
      <div className="cuidado-palavras" role="note" data-crianca-citada style={{ top: pos.top, left: pos.left, maxWidth: pos.largura }}>
        <span>{avisoDaCriancaCitada(aberta, citadas)}</span>
        <button type="button" className="btn sm ghost"
                onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  const fora = citadasFora.current.get(campo) ?? new Set<string>();
                  for (const c of citadas) fora.add(c.id);
                  citadasFora.current.set(campo, fora);
                  setCitadas([]);
                }}>
          Entendi
        </button>
      </div>
    );
  }
  if (!palavra) return null;
  return (
    <div className="cuidado-palavras" role="note" style={{ top: pos.top, left: pos.left, maxWidth: pos.largura }}>
      <span>{sugestaoDoFato(palavra)}</span>
      <button type="button" className="btn sm ghost"
              onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const fora = dispensadas.current.get(campo) ?? new Set<string>();
                fora.add(palavra);
                dispensadas.current.set(campo, fora);
                setPalavra(palavrasQueRotulam(campo.value).find((p) => !fora.has(p)) ?? null);
              }}>
        Entendi
      </button>
    </div>
  );
}
