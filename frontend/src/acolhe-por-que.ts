/**
 * POR QUE NÃO CONSIGO (fase 334; o segundo passo do caminho da 332, pauta F54e).
 *
 * *"Por que não consigo abrir a escala?"*, *"não aparece o cofre pra mim"*: a Acolhe+AI diz
 * quem abre aquela tela e o caminho que existe, lendo a MESMA regra que o servidor e o menu
 * leem (`identity/alcance.ts`). Ela não abre nada, não pede acesso por ninguém e não diz que o
 * cargo deveria ter; diz quem faz e a quem pedir.
 *
 * Este arquivo não chama a rede: recebe o texto, o cargo e as telas que a pessoa abre, e
 * devolve a frase, ou nada quando o pedido não é esse.
 */
import { ALCANCE_POR_CARGO, AREAS } from '../../backend/src/modules/identity/alcance';
import { ROTULO_CARGO } from './rotulos';

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** A pergunta de quem tentou e não conseguiu. */
const NAO_CONSIGO = /\b(por que|porque|pq|como assim)\b.{0,25}\bnao\b.{0,25}\b(consigo|posso|vejo|aparece|apareceu|tenho|acho|abre|abriu|deixa|deixou|entra|mostra)\b|\bnao (tenho|tem) (acesso|permissao)\b|\bsem (acesso|permissao)\b|\bnao me deixa\b|\bnao (aparece|apareceu|abre|mostra)\b.{0,30}\b(pra|para) mim\b/;

/** As áreas que, na coordenação, só a Coordenação Geral abre (as mesmas do `App.tsx`). */
const SO_DA_COORDENACAO_GERAL = new Set(['implantacao', 'ranking']);

/** Palavras que não dizem de que tela se fala. */
const VAZIAS = new Set(['da', 'de', 'do', 'das', 'dos', 'que', 'casa', 'equipe', 'cada', 'pedidos', 'quem', 'pode', 'numeros']);

/** Outros nomes com que a equipe chama a tela (o título é o primeiro). */
const OUTROS_NOMES: Record<string, string[]> = {
  ata: ['ata', 'atas', 'livro'],
  saude: ['remedio', 'remedios', 'dose', 'doses', 'medicacao'],
  escala: ['escala', 'plantoes'],
  cofre: ['cofre', 'senhas'],
  ocorrencias: ['ocorrencia', 'ocorrencias'],
  equipe: ['equipe', 'funcionarios', 'contas'],
  acolhidos: ['acolhidos', 'perfil', 'criancas'],
  chamada: ['chamada'],
  agenda: ['agenda', 'compromisso', 'compromissos'],
  internacao: ['internacao', 'hospital'],
  ranking: ['ranking'],
  cozinha: ['cozinha', 'lanche', 'cesta'],
  portaria: ['portaria', 'portao', 'visitante'],
  transferencias: ['transferencia', 'transferencias'],
  acompanhamentos: ['acompanhamento', 'acompanhamentos', 'relatorio'],
};

/** A tela de que o pedido fala, pelo título ou por outro nome dela. */
export function areaDoPedido(texto: string): string | null {
  const palavras = new Set(sem(texto).split(/[^a-z0-9]+/).filter(Boolean));
  let melhor: string | null = null; let pontos = 0;
  for (const [area, titulo] of Object.entries(AREAS)) {
    const doTitulo = sem(titulo).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !VAZIAS.has(w));
    const nomes = [...doTitulo, ...(OUTROS_NOMES[area] ?? [])];
    const p = nomes.filter((w) => palavras.has(w)).length;
    if (p > pontos) { melhor = area; pontos = p; }
  }
  return melhor;
}

/** Quem abre a área, pelo nome do cargo; a Coordenação Geral quando é só dela. */
export function quemAbre(area: string): string[] {
  const nomes: string[] = [];
  for (const a of ALCANCE_POR_CARGO) {
    if (a.oculto || !a.areas.some((x) => x.area === area)) continue;
    nomes.push(a.cargo === 'coordenador' && SO_DA_COORDENACAO_GERAL.has(area)
      ? 'Coordenação Geral' : ROTULO_CARGO[a.cargo] ?? a.cargo);
  }
  return nomes;
}

const juntar = (xs: string[]) => (xs.length <= 1 ? xs[0] ?? ''
  : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`);

/**
 * A resposta ao *por que não consigo*, ou nada quando o pedido não é esse.
 * `cargo` é o código do cargo (a Coordenação Geral chega como `coordenacao_geral`);
 * `telas` são as chaves que a pessoa abre no menu.
 */
export function porQueNaoConsigo(texto: string, cargo: string | undefined, telas: string[]): string | null {
  if (!NAO_CONSIGO.test(sem(texto))) return null;
  const area = areaDoPedido(texto);
  if (!area) {
    return 'Me diga o nome da tela ou o que você tentou fazer, que eu digo quem pode. '
      + 'Quando uma gravação é recusada, a frase que aparece perto do botão diz o que falta ou quem faz.';
  }
  const titulo = AREAS[area as keyof typeof AREAS];
  const codigo = cargo === 'coordenacao_geral' ? 'coordenador' : cargo;
  if (telas.includes(area)) {
    const regra = ALCANCE_POR_CARGO.find((a) => a.cargo === codigo)?.areas.find((x) => x.area === area)?.servidor;
    return `Você já abre esta tela: [${titulo}](tela:${area}). `
      + (regra ? `Dentro dela, ${regra.charAt(0).toLowerCase()}${regra.slice(1)} ` : '')
      + 'Se um botão foi recusado, a frase perto dele diz o que falta. Se ainda assim não der, a coordenação da casa vê com você.';
  }
  const quem = quemAbre(area);
  if (!quem.length) return `A tela ${titulo} não está aberta para nenhum cargo da casa. Quem cuida do sistema é a coordenação.`;
  const pedir = codigo === 'coordenador' && cargo !== 'coordenacao_geral' ? 'a Coordenação Geral' : 'a coordenação da casa';
  return `A tela ${titulo} abre para ${quem.length === 1 ? 'este cargo' : 'estes cargos'}: ${juntar(quem)}. O seu não está entre eles. `
    + `Se você precisa de algo de lá, peça a quem tem a tela; ${pedir} pode fazer ou dizer quem faz.`;
}

/**
 * O PEDIDO QUE ELA NÃO ENTENDEU, para virar sugestão (fase 334, pauta F54b). Antes de a pessoa
 * conferir, os nomes das crianças da casa saem do texto: a sugestão é lida pela coordenação, pela
 * Coordenação Geral, pelo Gestor e pela TI, e o que importa ali é o jeito de pedir.
 */
export function pedidoSemNomes(texto: string, criancas: { nome: string }[]): string {
  const nomes = new Set<string>();
  for (const c of criancas) for (const w of sem(c.nome).split(/[^a-z0-9]+/)) if (w.length >= 3) nomes.add(w);
  return texto.replace(/[\p{L}\p{N}]+/gu, (w) => (nomes.has(sem(w)) ? 'a criança' : w))
    .replace(/\b(a|o|da|do|de) a criança\b/gi, (m) => (/^d/i.test(m) ? 'da criança' : 'a criança'))
    .replace(/(a criança)( a criança)+/g, '$1')
    .trim();
}

/** A frase da sugestão que a pessoa confere antes de mandar. */
export function sugestaoDoNaoEntendido(texto: string, criancas: { nome: string }[], tela?: string): string {
  const pedido = pedidoSemNomes(texto, criancas).slice(0, 600);
  return `A Acolhe+AI não entendeu este pedido${tela ? `, na tela ${tela}` : ''}: ${pedido}`;
}
