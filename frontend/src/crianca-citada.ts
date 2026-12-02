/**
 * A CRIANÇA CITADA NO REGISTRO DE OUTRA (fase 336; o caminho da 332, pauta F54c).
 *
 * O que se escreve no perfil de uma criança é dela, e quem lê o perfil dela (a técnica, o
 * Judiciário, a família um dia, no relatório) não deve saber da outra. Quando o texto que a
 * pessoa escreve no perfil de uma criança cita o nome de outra criança da casa, aparece um
 * aviso junto do campo, com a sugestão de escrever *outro acolhido* e de registrar o que é da
 * outra criança no perfil dela. Só aviso: nunca bloqueia, nunca troca o texto sozinho, e nada
 * fica guardado.
 *
 * Só conta o nome escrito com a primeira letra maiúscula, como nome: *vitória* no meio da frase
 * não é a Vitória. Este arquivo não importa nada: a tela e a suíte leem a mesma regra.
 */
const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export interface CriancaCitavel { id: string; nome: string }

/** As outras crianças da casa que o texto cita pelo nome, na ordem em que aparecem. */
export function outrasCriancasCitadas(texto: string, aberta: CriancaCitavel, lista: CriancaCitavel[]): CriancaCitavel[] {
  const daAberta = new Set(sem(aberta.nome).split(/[^a-z0-9]+/).filter(Boolean));
  const palavras = [...texto.matchAll(/[\p{Lu}][\p{L}]+/gu)].map((m) => sem(m[0]));
  const achadas: CriancaCitavel[] = [];
  for (const w of palavras) {
    if (w.length < 3 || daAberta.has(w)) continue;
    const c = lista.find((x) => x.id !== aberta.id && sem(x.nome).split(/[^a-z0-9]+/)[0] === w);
    if (c && !achadas.includes(c)) achadas.push(c);
  }
  return achadas;
}

/** A frase do aviso, como colega. */
export function avisoDaCriancaCitada(aberta: CriancaCitavel, citadas: CriancaCitavel[]): string {
  const primeiro = (n: string) => n.split(' ')[0];
  const nomes = citadas.map((c) => primeiro(c.nome));
  const quem = nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
  return `Este registro é do perfil de ${primeiro(aberta.nome)} e cita ${quem}. `
    + `Se puder, escreva outro acolhido no lugar do nome, e registre o que é de ${nomes.length === 1 ? quem : 'cada um'} no perfil ${nomes.length === 1 ? 'dele ou dela' : 'de cada um'}.`;
}
