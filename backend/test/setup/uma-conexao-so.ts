/**
 * NINGUÉM PEDE UMA SEGUNDA CONEXÃO SEGURANDO A PRIMEIRA (fase 404).
 *
 * Roda depois de cada suíte. São dez conexões com o banco para o sistema inteiro; quem abre
 * uma transação e pede outra conexão antes de soltá-la trava o sistema quando dez pessoas
 * fazem isso no mesmo instante. Nenhum teste via, porque teste grava um de cada vez: foi a
 * medida com vinte pessoas ao mesmo tempo que mostrou quinze segundos de sistema parado.
 */
import { conexoesSobrepostas } from '../../src/kernel/database/database.service';

afterAll(() => {
  const achadas = [...new Set(conexoesSobrepostas.splice(0))];
  if (achadas.length) {
    throw new Error(
      'Dentro de `asUser`, passe o `client` da transação (a auditoria aceita no segundo '
      + 'argumento). Estes pediram outra conexão:\n' + achadas.map((a) => `  · ${a}`).join('\n'));
  }
});
