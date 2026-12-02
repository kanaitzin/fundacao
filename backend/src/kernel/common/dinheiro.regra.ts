/**
 * O DINHEIRO DIGITADO (fase 341). A tela, o protótipo e a suíte leem a MESMA regra.
 *
 * A folha da nota lia o valor tirando todo ponto e trocando a vírgula por ponto: *45,90* e
 * *1.234,56* davam certo, mas *45.90* (o teclado de muitos celulares mostra o ponto) virava
 * R$ 4.590,00, cem vezes o valor; *R$ 45,90* virava nota sem valor, calada; e a quantidade
 * *2,5* fazia o item sumir da nota. Na prestação de contas da casa isso não pode acontecer.
 *
 * Aqui o valor é lido como está escrito na nota, e o que não dá para ler com certeza volta
 * como frase, nunca como um número adivinhado: *1.234* sem vírgula pode ser mil duzentos e
 * trinta e quatro reais ou um real e vinte e três, e a folha pede para escrever com a vírgula.
 * O valor lido aparece ao lado do campo, para quem lança conferir com o papel.
 *
 * Não importa nada.
 */

/** O maior valor que cabe na coluna (inteiro de 32 bits, em centavos). */
export const MAIOR_VALOR_EM_CENTAVOS = 2_147_483_647;

export type ValorLido = { centavos: number } | { erro: string };

const PEDE_VIRGULA = 'Escreva os centavos depois da vírgula, como na nota: 1.234,00 ou 1,23.';
const NAO_ENTENDI = 'Não entendi este valor. Escreva como está na nota, por exemplo 45,90 ou 1.234,56.';

/**
 * O valor em reais digitado, em centavos. Vazio volta `null` (o campo é opcional). Aceita
 * *45,90*, *45.90*, *1.234,56*, *1234*, *R$ 45,90* e *45*; recusa, com a frase, o que é
 * ambíguo (*1.234*) ou não é valor.
 */
export function lerValor(texto: string | null | undefined): ValorLido | null {
  const t = String(texto ?? '').replace(/R\$/gi, '').replace(/\s+/g, '').trim();
  if (!t) return null;
  if (/[^0-9.,]/.test(t)) return { erro: NAO_ENTENDI };
  let inteiro: string;
  let centavos = '';
  const virgulas = (t.match(/,/g) ?? []).length;
  if (virgulas > 1) return { erro: NAO_ENTENDI };
  if (virgulas === 1) {
    const [a, b] = t.split(',');
    if (!/^\d{1,2}$/.test(b)) return { erro: NAO_ENTENDI };
    if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(a)) return { erro: NAO_ENTENDI };
    inteiro = a.replace(/\./g, '');
    centavos = b;
  } else {
    const pontos = (t.match(/\./g) ?? []).length;
    if (pontos === 0) {
      inteiro = t;
    } else if (pontos === 1 && /^\d+\.\d{1,2}$/.test(t)) {
      /* Um ponto só, com um ou dois números depois: é a vírgula do teclado do celular. */
      [inteiro, centavos] = t.split('.');
    } else {
      /* *1.234* ou *1.234.567*: separador de milhar ou de centavos? Não se adivinha dinheiro. */
      return { erro: PEDE_VIRGULA };
    }
  }
  if (!/^\d+$/.test(inteiro)) return { erro: NAO_ENTENDI };
  const total = Number(inteiro) * 100 + Number(centavos.padEnd(2, '0') || '0');
  if (!Number.isSafeInteger(total) || total > MAIOR_VALOR_EM_CENTAVOS) {
    return { erro: 'Este valor passa do que uma nota da casa comporta. Confira os números.' };
  }
  return { centavos: total };
}

/** A quantidade digitada: *2*, *2,5* ou *2.5*. Vazio ou inválido volta `null`. */
export function lerQuantidade(texto: string | number | null | undefined): number | null {
  if (typeof texto === 'number') return Number.isFinite(texto) && texto > 0 ? texto : null;
  const t = String(texto ?? '').replace(/\s+/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

/** O valor de um item da nota: a quantidade vezes o valor unitário, arredondado ao centavo. */
export function valorDoItem(quantidade: number, unitarioCentavos: number): number {
  return Math.round(quantidade * unitarioCentavos);
}

/** Centavos em reais, como se escreve no Brasil: R$ 1.234,56. */
export function reais(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
