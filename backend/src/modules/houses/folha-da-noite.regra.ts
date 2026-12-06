/**
 * A folha da noite (fase 357, decidido pelo dono em 06/12).
 *
 * Cada casa escreve os telefones e o que fazer em cada situação, sem lista fixa do
 * sistema; quem escreve é a equipe técnica e a coordenação da casa, e a Subgerência
 * (coordenação com todas as casas). Toda a equipe que alcança a casa lê.
 * Não importa nada: o servidor, a tela e o protótipo leem a MESMA regra, e o banco
 * (`app_gravar_folha_da_noite`, identity/1763) confere de novo.
 */
export const ESCREVE_A_FOLHA_DA_NOITE = ['equipe_tecnica', 'coordenador'] as const;

export const LIMITES_DA_FOLHA_DA_NOITE = {
  telefones: 40,
  orientacoes: 20,
  nome: [2, 80],
  numero: [3, 40],
  nota: 200,
  titulo: [2, 80],
  texto: [2, 1500],
  /** O teto da folha inteira em bytes, o mesmo do banco: o acento ocupa dois. */
  bytes: 200000,
} as const;

export interface TelefoneDaNoite { nome: string; numero: string; nota?: string }
export interface OrientacaoDaNoite { titulo: string; texto: string }

export function podeEscreverAFolhaDaNoite(papel: string | null | undefined): boolean {
  return (ESCREVE_A_FOLHA_DA_NOITE as readonly string[]).includes(papel ?? '');
}

const tam = (s: unknown) => (typeof s === 'string' ? s.trim().length : -1);

/** O que falta ou sobra, numa frase; null quando a folha está em ordem. */
export function oQueFaltaNaFolhaDaNoite(telefones: unknown, orientacoes: unknown): string | null {
  const L = LIMITES_DA_FOLHA_DA_NOITE;
  if (!Array.isArray(telefones) || !Array.isArray(orientacoes)) return 'A folha veio sem os telefones ou sem as orientações.';
  if (telefones.length + orientacoes.length === 0) return 'Escreva ao menos um telefone ou uma orientação.';
  if (telefones.length > L.telefones) return `A folha leva até ${L.telefones} telefones.`;
  if (orientacoes.length > L.orientacoes) return `A folha leva até ${L.orientacoes} orientações.`;
  for (const [i, t] of telefones.entries()) {
    const n = i + 1;
    if (!t || typeof t !== 'object' || Array.isArray(t)) return `O telefone ${n} veio em branco.`;
    const o = t as Record<string, unknown>;
    if (Object.keys(o).some((k) => !['nome', 'numero', 'nota'].includes(k))) return `O telefone ${n} veio com um campo que a folha não tem.`;
    if (tam(o.nome) < L.nome[0] || tam(o.nome) > L.nome[1]) return `Escreva o nome do telefone ${n}, com até ${L.nome[1]} letras.`;
    if (tam(o.numero) < L.numero[0] || tam(o.numero) > L.numero[1]) return `Escreva o número do telefone ${n}, com até ${L.numero[1]} caracteres.`;
    if (o.nota != null && (typeof o.nota !== 'string' || o.nota.length > L.nota)) return `A observação do telefone ${n} passa de ${L.nota} letras.`;
  }
  for (const [i, g] of orientacoes.entries()) {
    const n = i + 1;
    if (!g || typeof g !== 'object' || Array.isArray(g)) return `A orientação ${n} veio em branco.`;
    const o = g as Record<string, unknown>;
    if (Object.keys(o).some((k) => !['titulo', 'texto'].includes(k))) return `A orientação ${n} veio com um campo que a folha não tem.`;
    if (tam(o.titulo) < L.titulo[0] || tam(o.titulo) > L.titulo[1]) return `Escreva a situação da orientação ${n}, com até ${L.titulo[1]} letras.`;
    if (tam(o.texto) < L.texto[0] || tam(o.texto) > L.texto[1]) return `Escreva o que fazer na orientação ${n}, com até ${L.texto[1]} letras.`;
  }
  const bytes = new TextEncoder().encode(JSON.stringify(telefones) + JSON.stringify(orientacoes)).length;
  if (bytes > L.bytes) return 'A folha ficou longa demais. Encurte as orientações.';
  return null;
}

/**
 * O número para o toque de ligar: só até o primeiro separador (ramal, barra, vírgula, ou),
 * e só quando sobram de 3 a 15 dígitos. Fora disso, a tela mostra o texto sem o toque,
 * para nunca ligar para um número colado de dois.
 */
export function numeroParaLigar(numero: string): string | null {
  const primeiro = numero.split(/\s*(?:\/|,|;|\bou\b|\bramal\b|\br\.|\bramais\b)\s*/i)[0] ?? '';
  const mais = primeiro.trim().startsWith('+') ? '+' : '';
  const digitos = primeiro.replace(/\D/g, '');
  return digitos.length >= 3 && digitos.length <= 15 ? mais + digitos : null;
}

/** Tira os espaços das pontas e a observação vazia, antes de gravar. */
export function folhaDaNoiteLimpa(telefones: TelefoneDaNoite[], orientacoes: OrientacaoDaNoite[]) {
  return {
    telefones: telefones.map((t) => {
      const nota = (t.nota ?? '').trim();
      return nota ? { nome: t.nome.trim(), numero: t.numero.trim(), nota } : { nome: t.nome.trim(), numero: t.numero.trim() };
    }),
    orientacoes: orientacoes.map((g) => ({ titulo: g.titulo.trim(), texto: g.texto.trim() })),
  };
}
