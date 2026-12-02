/**
 * O QUE VAI AO LOG QUANDO ALGO FALHA (fase 338; o item 3 do relato da 332).
 *
 * A regra do §5 é *log nunca copia conteúdo sensível, só ID e metadado*. O filtro das
 * falhas anota o caminho e o que o banco disse, e as duas coisas podem trazer o que a
 * pessoa escreveu: a consulta da URL (`?nome=…`) e a mensagem do banco, que repete o valor
 * recusado (*invalid input syntax for type uuid: "Joana"*) ou o que uma função escreveu na
 * recusa (`fora_do_combinado: …`).
 *
 * O que fica: o caminho sem os valores da consulta, o código do erro, o tipo, a regra, o
 * nome da restrição, da tabela e da coluna, e a etiqueta da recusa. O que sai: tudo o que
 * veio da pessoa. É o bastante para achar a falha sem ler o registro de ninguém.
 *
 * Não importa nada: o filtro, o barramento, o relógio e a suíte leem a mesma regra.
 */

/** As palavras depois das quais o que vem entre aspas é nome do banco, e não valor. */
const NOME_DO_BANCO = /\b(constraint|relation|table|column|type|function|index|trigger|schema|sequence|view|policy|operator|role|database|domain|extension)\s*$/i;

/** O CPF, com ou sem pontuação, e o número longo que pode ser um. */
const CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g;

/** O caminho com as chaves da consulta e sem os valores dela. */
export function caminhoParaOLog(req: { originalUrl?: string; url?: string; path?: string }): string {
  const cheio = String(req.originalUrl ?? req.url ?? req.path ?? '');
  const [caminho, consulta] = cheio.split('?', 2);
  /* O trecho do caminho que traz texto escrito (um identificador que não é identificador)
     sai: fica a palavra da rota, o identificador e o número. */
  const semCpf = caminho.split('/').map((t) => (/^[a-z0-9_.-]*$/.test(t) ? t : '…')).join('/').replace(CPF, '…');
  if (!consulta) return semCpf;
  const chaves = consulta.split('&').filter(Boolean).map((par) => `${decodeURIComponentSeguro(par.split('=')[0])}=…`);
  return `${semCpf}?${chaves.join('&')}`;
}

/**
 * A mensagem de um erro, sem o que veio da pessoa. Do banco (`code` de cinco letras), o que
 * está entre aspas fica só quando é nome do banco; a recusa escrita numa função (`P0001` e as
 * que levam etiqueta) guarda a etiqueta antes dos dois pontos. De qualquer erro, o CPF sai.
 */
export function mensagemParaOLog(erro: unknown): string {
  const e = erro as { code?: unknown; message?: unknown } | null | undefined;
  const bruta = String(e?.message ?? erro ?? '');
  const codigo = typeof e?.code === 'string' ? e.code : '';
  let m = bruta;
  if (/^[0-9A-Z]{5}$/.test(codigo)) {
    if (codigo === 'P0001' || codigo === 'P0002' || /^[a-z_0-9]+:/.test(bruta)) {
      /* A recusa escrita no banco: a etiqueta fica, o resto sai. */
      const dois = bruta.indexOf(':');
      m = dois > 0 ? `${bruta.slice(0, dois)}: …` : bruta;
    } else {
      m = bruta.replace(/"([^"]*)"/g, (tudo, _dentro, onde: number) => (NOME_DO_BANCO.test(bruta.slice(0, onde)) ? tudo : '"…"'));
      /* O que vem depois de dois pontos e não está entre aspas também pode ser valor. */
      m = m.replace(/:\s+(?!")([^"\n]+)$/, (tudo) => (/^:\s+"…"/.test(tudo) ? tudo : ': …'));
    }
  }
  return m.replace(CPF, '…');
}

function decodeURIComponentSeguro(s: string): string {
  try { return decodeURIComponent(s); } catch { return s; }
}
