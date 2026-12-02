/**
 * A CHAVE DE ACESSO DO DANFE (fase 342; decidido pelo dono em 02/12: incluir, opcional).
 *
 * Toda nota eletrônica traz no DANFE uma chave de 44 caracteres, impressa em blocos de quatro
 * acima do código de barras. Ela diz o estado (2), o ano e o mês da emissão (4), o CNPJ do
 * emitente (14), o modelo (2: 55 é a NF-e, 65 a NFC-e do cupom), a série (3), o número (9), a
 * forma de emissão (1), um código (8) e o dígito verificador (1), que é o módulo 11 com pesos de
 * 2 a 9 da direita para a esquerda (resto 0 ou 1 dá dígito 0). Com o CNPJ com letras de julho de
 * 2026, as posições do CNPJ podem ter letras, e cada caractere vale o código dele menos 48, como
 * no CNPJ (`cnpj.ts`).
 *
 * Com a chave, o servidor confere sozinho que o CNPJ e o número digitados são os da nota, e a
 * mesma nota é reconhecida sem depender de como o número foi escrito. Cupom sem chave e recibo
 * continuam entrando sem ela.
 *
 * Não importa nada: o servidor, a tela, o protótipo e a suíte leem a mesma conta.
 */

export const FORMA_DA_CHAVE = /^[0-9]{6}[0-9A-Z]{12}[0-9]{26}$/;

/** A chave como foi digitada ou lida, só com as letras e os números, em maiúsculas. */
export function normalizarChave(entrada: string | null | undefined): string {
  return String(entrada ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
}

/** O dígito verificador dos 43 primeiros caracteres. */
export function digitoDaChave(c43: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = c43.length - 1; i >= 0; i--) {
    soma += (c43.charCodeAt(i) - 48) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function chaveConfere(entrada: string): boolean {
  const c = normalizarChave(entrada);
  return FORMA_DA_CHAVE.test(c) && digitoDaChave(c.slice(0, 43)) === Number(c[43]);
}

export type PartesDaChave = {
  uf: string; ano: number; mes: number; cnpj: string; modelo: string; serie: string; numero: string;
};

/** O que a chave diz. O número volta sem os zeros da frente, como se escreve. */
export function partesDaChave(entrada: string): PartesDaChave | null {
  const c = normalizarChave(entrada);
  if (!chaveConfere(c)) return null;
  return {
    uf: c.slice(0, 2), ano: 2000 + Number(c.slice(2, 4)), mes: Number(c.slice(4, 6)),
    cnpj: c.slice(6, 20), modelo: c.slice(20, 22), serie: c.slice(22, 25).replace(/^0+(?=\d)/, ''),
    numero: c.slice(25, 34).replace(/^0+(?=\d)/, ''),
  };
}

/** A chave em blocos de quatro, como está no DANFE. */
export function formatarChave(entrada: string): string {
  return normalizarChave(entrada).replace(/(.{4})/g, '$1 ').trim();
}

/** Monta uma chave com o dígito certo: para os testes e para o protótipo, nunca para a tela. */
export function montarChave(p: { uf?: string; aamm: string; cnpj: string; modelo?: string; serie?: string;
                                  numero: string; forma?: string; codigo?: string }): string {
  const c43 = `${p.uf ?? '43'}${p.aamm}${p.cnpj}${p.modelo ?? '55'}${(p.serie ?? '1').padStart(3, '0')}`
    + `${p.numero.padStart(9, '0')}${p.forma ?? '1'}${(p.codigo ?? '12345678').padStart(8, '0')}`;
  return c43 + String(digitoDaChave(c43));
}

/**
 * O número da nota como o banco o compara (`app_numero_da_nota`, fase 341): só letras e números,
 * sem o *Nº*, o *NF* ou o *NFC-e* da frente e sem os zeros à esquerda. A suíte confere que as
 * duas contas dão o mesmo.
 */
export function numeroDaNota(n: string | null | undefined): string | null {
  const limpo = String(n ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '')
    .replace(/^(NFCE|NFE|NF|NUMERO|NRO|NO|N)(?=[0-9])/, '').replace(/^0+/, '');
  return limpo === '' ? null : limpo;
}
