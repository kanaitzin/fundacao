import { useEffect, useState } from 'react';
import { rotuloDoCargo } from './rotulos';
import { linhasDaMarca, temMarcaDagua } from './marca-dagua.regra';

/* O caractere de controle no nome deixava o SVG inválido, e a marca sumia sem aviso (fase 347). */
const esc = (t: string) => t.replace(/[\u0000-\u001f\u007f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * A marca d'água por cima de toda a tela (fase 345). É uma imagem de fundo, e não texto: não recebe
 * toque, o leitor de tela não a lê, a busca da página não a acha e os ensaios que medem texto por
 * cima de texto não a contam. Vai também ao papel (`print-color-adjust`), porque a impressão da tela
 * é outro jeito de copiar. A hora anda de minuto em minuto.
 */
export function MarcaDagua({ nome, cargo, profissao }: { nome: string; cargo: string; profissao?: string | null }) {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setAgora(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  if (!temMarcaDagua(cargo)) return null;
  const [quem, quando] = linhasDaMarca(nome, rotuloDoCargo(cargo, profissao ?? undefined), agora);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="340" height="200">'
    + '<g transform="rotate(-24 170 100)" font-family="Arial, Helvetica, sans-serif" font-size="13" '
    + 'fill="rgb(120,120,120)" fill-opacity="0.16" text-anchor="middle">'
    + `<text x="170" y="96">${esc(quem)}</text><text x="170" y="114">${esc(quando)}</text></g></svg>`;
  return (
    <div className="marca-dagua" aria-hidden="true" data-marca-dagua=""
         style={{ backgroundImage: `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")` }} />
  );
}
