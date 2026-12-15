/* O que é do módulo do `mock-casa.ts` e as rotas de cada assunto também usam (fase 384). */
import { senhaInicialSorteada } from '../../../backend/src/kernel/common/senha.regra';
import { sorteioDoPrototipo } from '../prototipo-guardado';

/** A senha inicial do protótipo, sorteada como no servidor (fase 291). */
export function senhaInicialDoPrototipo(): string {
  /* Dentro de um pedido, o sorteio se repete igual quando o diário volta (fase 312);
     fora dele, vem do crypto.getRandomValues, nunca do Math.random. */
  return senhaInicialSorteada((n) => Math.floor(sorteioDoPrototipo(
    () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) * n) % n);
}

/**
 * UMA CASA DO PROTÓTIPO (fase 225). Tudo o que está abaixo é o servidor de
 * mentira de UMA casa, com o estado dela; o `mock.ts` cria uma por casa, na
 * primeira vez que alguém entra nela, e escolhe a casa de cada pedido. A
 * Casa 03 é a casa-modelo: as outras nascem dela, com os nomes trocados
 * (`casas-ficticias.ts`).
 */
/**
 * AS NOTAS DE TODAS AS CASAS (fase 342): a mesma nota noutra casa avisa, como no servidor. As
 * cópias das casas moram neste módulo, e cada nota nova entra aqui com a casa dela.
 */
export const NOTAS_DAS_CASAS: { casa: string; nota: { cnpj?: string | null; nota: string | null; chave?: string | null; retirada?: unknown } }[] = [];
