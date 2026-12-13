/**
 * A ACOLHE+AI MOSTRA O CAMINHO, E NÃO APERTA (fase 337; o último passo do caminho da 332,
 * pauta F54e).
 *
 * *"Me mostra como registrar uma visita"*: ela leva à tela e acende o botão do caminho, um de
 * cada vez, e espera a pessoa tocar. O que se cobra aqui:
 *  - que o pedido de ver o caminho se reconhece, e o de fazer, a pergunta e o relato não;
 *  - que o pedido vira o que se quer fazer, no infinitivo, que é o que os botões dizem;
 *  - que o botão sem a marca de formulário só se acende quando diz o assunto e o verbo do pedido
 *    (*Registrar a saída* e *Ver as visitas* nunca ensinam a registrar uma visita), e que a frase
 *    avisa que ele pode gravar;
 *  - que no passo a passo ela não aperta: a tela só observa o toque;
 *  - que a frase é de colega: sem travessão nem lista.
 *
 * O percurso no navegador (o botão aceso, o toque da pessoa, o formulário aberto) está no
 * `ensaio:uso`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  FIM_DO_PASSO, botaoServeAoPedido, fraseDoPasso, oQueSeQuerFazer, palavrasDoBotao, pedeOPassoAPasso,
} from '../../frontend/src/acolhe-passo-a-passo';

const FRONT = join(__dirname, '..', '..', 'frontend', 'src');

describe('A Acolhe+AI mostra o caminho, e não aperta', () => {
  it('reconhece o pedido de ver o caminho, e deixa o resto seguir o caminho de sempre', () => {
    for (const f of ['me mostra como registrar uma visita', 'Como registro uma visita?', 'como faço para marcar um compromisso?',
      'me ensina a abrir uma chamada', 'onde registro a ocorrência?', 'pode me mostrar onde anexa a receita',
      'como faço pra pedir lanche na cozinha', 'passo a passo para lançar a dose', 'como eu escrevo na ata?']) {
      expect([f, pedeOPassoAPasso(f)]).toEqual([f, true]);
    }
    for (const f of ['quero registrar uma visita', 'como funciona a chamada?', 'como está a Alice?', 'como a Alice dormiu',
      'onde está o Kauã?', 'me mostra a escala', 'por que não consigo abrir o cofre?', 'tem dose atrasada?']) {
      expect([f, pedeOPassoAPasso(f)]).toEqual([f, false]);
    }
  });

  it('tira o jeito de pedir e deixa o que se quer fazer, no infinitivo', () => {
    expect(oQueSeQuerFazer('me mostra como registrar uma visita')).toBe('registrar uma visita');
    expect(oQueSeQuerFazer('Como registro uma visita?')).toBe('registrar uma visita');
    expect(oQueSeQuerFazer('como faço para marcar um compromisso?')).toBe('marcar um compromisso');
    expect(oQueSeQuerFazer('me ensina a abrir uma chamada')).toBe('abrir uma chamada');
    expect(oQueSeQuerFazer('como eu escrevo na ata?')).toBe('escrever na ata');
    expect(oQueSeQuerFazer('como cadastro uma alergia da Alice?')).toBe('cadastrar uma alergia da Alice');
  });

  it('o botão sem marca só se acende quando diz o assunto e o verbo do pedido', () => {
    const portaria = 'Portaria: quem pode visitar';
    expect(palavrasDoBotao('registrar uma visita')).toEqual(['entrada']);
    expect(botaoServeAoPedido('registrar uma visita', 'Registrar entrada', portaria)).toBeGreaterThan(0);
    /* De madrugada, fora do combinado: a entrada com exceção é o caminho. */
    expect(botaoServeAoPedido('registrar uma visita', 'Entrada com exceção', portaria)).toBeGreaterThan(0);
    expect(botaoServeAoPedido('registrar uma visita', 'Registrar a saída de Madrinha Simoni', portaria)).toBe(0);
    expect(botaoServeAoPedido('registrar uma visita da Alice', 'Ver as 49 visitas do período', '', ['alice'])).toBe(0);
    expect(botaoServeAoPedido('escrever na ata', 'ATA', 'ATA')).toBe(0);
    /* O botão repetido em cada item diz o assunto pela linha, e o mesmo verbo pesa mais. */
    const anexar = botaoServeAoPedido('anexar a receita da Alice dossie', 'Anexar', '', ['alice'], 'Receita médica Validade');
    const abrir = botaoServeAoPedido('anexar a receita da Alice dossie', 'Abrir', '', ['alice'], 'Receita médica Validade');
    expect(anexar).toBeGreaterThan(abrir);
    /* Sem assunto além da tela, o verbo basta. */
    expect(botaoServeAoPedido('registrar na cozinha', 'Registrar refeição', 'Cozinha')).toBeGreaterThan(0);
  });

  it('a frase de cada passo diz o que tocar, que ela não aperta, e avisa o botão que pode gravar', () => {
    const frases = [
      fraseDoPasso({ nome: 'Marcar compromisso', numero: 1, ehOFim: true, ehAba: false }),
      fraseDoPasso({ nome: 'Saúde', numero: 1, ehOFim: false, ehAba: true }),
      fraseDoPasso({ nome: 'Registrar alergia ou condição', numero: 2, ehOFim: true, ehAba: false }),
      fraseDoPasso({ nome: 'Registrar entrada', numero: 2, ehOFim: true, ehAba: false, semMarca: true, repetido: true }),
      fraseDoPasso({ nome: 'Escrever uma linha', numero: 2, ehOFim: true, ehAba: false, ehCampo: true }),
      ...Object.values(FIM_DO_PASSO),
    ];
    expect(frases[0]).toMatch(/eu não aperto/);
    expect(frases[1]).toBe('Primeiro, toque na aba Saúde, que eu acendi.');
    expect(frases[3]).toMatch(/pode gravar na hora, e eu não aperto/);
    for (const f of frases) {
      expect(f).not.toMatch(/ — | – |\n\s*[-*•] |undefined/);
    }
  });

  it('no passo a passo a tela só observa o toque: acende, espera, e nunca aperta', () => {
    const fonte = readFileSync(join(FRONT, 'acolhe.tsx'), 'utf8');
    const ini = fonte.indexOf('function mostrarEEsperar(');
    const corpo = fonte.slice(ini, fonte.indexOf('\n  }\n', ini));
    expect(corpo).toMatch(/classList\.add\('acolhe-mostra'\)/);
    expect(corpo).toMatch(/addEventListener\('click', tocou, true\)/);
    expect(corpo).not.toMatch(/\.click\(\)|apertarEste|apertarAqui/);
    /* O pedido chega ao passo a passo depois do cuidado, e só com o pedido de ver o caminho. */
    expect(fonte).toMatch(/!r\.cuidado && pedeOPassoAPasso\(t\) && \(await mostrarOCaminho\(t\)\)/);
    /* Na procura do passo a passo, nada de olhar aba por aba nem entrar nos registros. */
    expect(fonte).toMatch(/!mostrar && !alvo && !\(form && pfAssunto >= 1\)/);
    expect(fonte).toMatch(/!mostrar && !alvo && nivel === 0 && chave/);
    expect(readFileSync(join(FRONT, 'styles.css'), 'utf8')).toMatch(/\.acolhe-mostra\{/);
  });

  it('o Parar vale para a resposta em que foi apertado: pedido novo e o Levar para a tela começam sem ele', () => {
    /* Sem modelo, a marca ficava de pé depois do Parar do passo a passo, e a próxima ação na
       tela era recusada como se a pessoa tivesse pedido para parar (achado pelo ensaio contra o
       servidor de verdade, fase 337). */
    const fonte = readFileSync(join(FRONT, 'acolhe.tsx'), 'utf8');
    expect(fonte).toMatch(/parar\.current = false;\s*\n\s*if \(!ligada\)/);
    const levar = fonte.slice(fonte.indexOf('async function levar('), fonte.indexOf('async function levar(') + 400);
    expect(levar).toMatch(/parar\.current = false;/);
  });
});
