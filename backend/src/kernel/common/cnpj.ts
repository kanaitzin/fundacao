/**
 * CNPJ do fornecedor da nota fiscal (fase 161): normalização e dígitos
 * verificadores. Diferente do CPF, é dado de empresa — sai inteiro na nota e
 * no relatório de compras.
 *
 * O CNPJ COM LETRAS (fase 341): desde julho de 2026 a Receita Federal dá aos CNPJs novos
 * doze caracteres que podem ser letras maiúsculas ou números, e os dois dígitos verificadores
 * continuam números (IN RFB 2.229/2024). A conta é a mesma, com o valor de cada caractere
 * igual ao código dele menos 48 (o 0 vale 0, o 9 vale 9, o A vale 17). Até a 341 o sistema
 * tirava as letras e recusava todo fornecedor aberto depois de julho como *não confere*.
 * O exemplo da Receita, 12.ABC.345/01DE-35, confere. O CNPJ só de números continua igual.
 *
 * Não importa nada: o servidor, a tela e o protótipo leem a mesma conta.
 */
export function normalizarCnpj(entrada: string): string {
  return String(entrada ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
}

/** O CNPJ tem a forma certa: doze letras ou números e dois números. */
export const FORMA_DO_CNPJ = /^[0-9A-Z]{12}[0-9]{2}$/;

export function cnpjConfere(entrada: string): boolean {
  const c = normalizarCnpj(entrada);
  if (!FORMA_DO_CNPJ.test(c) || /^(.)\1{13}$/.test(c)) return false;
  const valor = (ch: string) => ch.charCodeAt(0) - 48;
  const digito = (ate: number) => {
    const pesos = ate === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = pesos.reduce((n, p, i) => n + p * valor(c[i]), 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return digito(12) === Number(c[12]) && digito(13) === Number(c[13]);
}

export function formatarCnpj(c: string): string {
  const d = normalizarCnpj(c);
  return d.length === 14
    ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : c;
}
