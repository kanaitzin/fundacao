/**
 * O PASSO A PASSO NA TELA (fase 337; o último passo do caminho da 332, pauta F54e).
 *
 * *"Me mostra como registrar uma visita"*, *"como faço para marcar um compromisso?"*: a
 * Acolhe+AI leva à tela e ACENDE o botão do caminho, um de cada vez, e espera a pessoa tocar.
 * Não aperta nenhum: quem aprende é quem toca. O botão aceso é o mesmo que ela apertaria no
 * *"quero marcar um compromisso"* (as marcas `data-acolhe-abre`, `data-acolhe-entra` e as abas).
 *
 * Este arquivo não mexe na tela nem chama a rede: reconhece o pedido, tira dele o jeito de
 * pedir (para o guia achar a tela pelo que se quer fazer) e escreve as frases de cada passo.
 */

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** O verbo de fazer alguma coisa na tela, depois do "como". */
const FAZER = '(registr\\w*|cadastr\\w*|marc\\w*|lanc\\w*|abr\\w*|anex\\w*|escrev\\w*|faco|faz|fazer|faz\\w*|cri\\w*|ponh\\w*|por|coloc\\w*|pe[cç]\\w*|ped\\w*|mand\\w*|acrescent\\w*|anot\\w*)';

/** Quem pede para ver o caminho, e não para a Acolhe+AI fazer. */
const MOSTRA = new RegExp(
  '\\b(me |pode me |voce me )?(mostra|mostre|mostrar|ensina|ensine|ensinar)\\b.{0,20}\\b(como|onde|o caminho|a fazer|a registrar|a cadastrar|a marcar|a abrir|a anexar)\\b'
  + `|\\bcomo (e que )?(eu |a gente |se )?(faco para |faz para |faco pra |faz pra |consigo |posso |devo )?${FAZER}\\b`
  + `|\\bonde (e que )?(eu |a gente |se )?${FAZER}\\b`
  + '|\\bpasso a passo\\b|\\bonde (fica|esta|ta) o botao\\b');

/** O pedido é de ver o caminho? */
export function pedeOPassoAPasso(texto: string): boolean {
  return MOSTRA.test(sem(texto));
}

/**
 * O pedido sem o jeito de pedir: *"me mostra como registrar uma visita"* vira *"registrar uma
 * visita"*, que é o que o guia e a procura dos botões entendem.
 */
export function oQueSeQuerFazer(texto: string): string {
  return texto
    .replace(/\?+\s*$/, '')
    .replace(/\b(passo a passo|onde (fica|está|esta|tá|ta) o botão( de| para| pra)?)\b/gi, '')
    .replace(/\b(você |voce )?(pode )?(me )?(mostra|mostre|mostrar|ensina|ensine|ensinar)\b( para mim| pra mim)?( o caminho)?( de| para| pra)?/gi, '')
    .replace(/\b(como|onde)( é que| e que)?( eu| a gente| se)?( faço| faco| faz| consigo| posso| devo)?( para| pra)?\b/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.:;]+|[\s,.:;]+$/g, '')
    .replace(/^(a|para|pra)\s+/i, '')
    /* "como registro" diz o verbo na primeira pessoa; a procura dos botões conhece o infinitivo. */
    .replace(/^(\S+)/, (v) => PRIMEIRA_PESSOA[sem(v)] ?? v)
    .trim();
}

const PRIMEIRA_PESSOA: Record<string, string> = {
  registro: 'registrar', cadastro: 'cadastrar', marco: 'marcar', lanco: 'lançar', anoto: 'anotar',
  escrevo: 'escrever', abro: 'abrir', anexo: 'anexar', coloco: 'colocar', ponho: 'pôr', peco: 'pedir',
  mando: 'mandar', crio: 'criar', acrescento: 'acrescentar', registra: 'registrar', cadastra: 'cadastrar',
  marca: 'marcar', anexa: 'anexar', abre: 'abrir', escreve: 'escrever', pede: 'pedir',
};

/**
 * O nome que o botão usa para o que a pessoa disse com outra palavra: a visita que chega se
 * registra na *entrada*. Só para o passo a passo achar o botão; nada aqui escolhe a tela.
 */
const NOME_NO_BOTAO: [RegExp, string][] = [
  [/\bvisita\w*/, 'entrada'],
];

/** As palavras que o botão do caminho costuma ter, além das do pedido. */
export function palavrasDoBotao(texto: string): string[] {
  const t = sem(texto);
  return NOME_NO_BOTAO.filter(([re]) => re.test(t)).map(([, w]) => w);
}

/** O nome do botão aceso, como ele aparece na tela (a primeira linha). */
export function nomeDoBotao(texto: string): string {
  return (texto || '').trim().split('\n')[0].replace(/\s+/g, ' ').slice(0, 80);
}

export type Passo = {
  nome: string; numero: number; ehOFim: boolean; ehAba: boolean;
  /** O botão não tem a marca de só abrir formulário: pode gravar na hora. */
  semMarca?: boolean;
  /** O mesmo botão em cada cartão da lista (o "Registrar entrada" de cada visitante). */
  repetido?: boolean;
  /** É um campo de escrever, e não um botão. */
  ehCampo?: boolean;
};

/** A frase da faixa em cada passo: o que tocar, e que ela não toca. */
export function fraseDoPasso({ nome, numero, ehOFim, ehAba, semMarca, repetido, ehCampo }: Passo): string {
  if (ehCampo) return `${numero === 1 ? 'Toque' : 'Agora toque'} no campo ${nome}, que eu acendi, e escreva ali.`;
  const onde = ehAba ? `na aba ${nome}` : `em ${nome}`;
  if (semMarca) {
    const qual = repetido ? ', no item certo da lista; acendi o primeiro que achei' : ', que eu acendi';
    return `${numero === 1 ? 'Toque' : 'Agora toque'} ${onde}${qual}. Confira antes: este botão pode gravar na hora, e eu não aperto.`;
  }
  if (ehOFim) {
    return numero === 1
      ? `Toque ${onde}, que eu acendi. É ele que abre o formulário; eu não aperto.`
      : `Agora toque ${onde}. É ele que abre o formulário.`;
  }
  return numero === 1 ? `Primeiro, toque ${onde}, que eu acendi.` : `Agora toque ${onde}.`;
}

/** O que ela diz quando o caminho termina, ou para no meio. */
export const FIM_DO_PASSO = {
  abriu: 'Pronto, você chegou ao formulário. Preencha e salve quando estiver certo; da próxima vez o caminho é o mesmo.',
  tocouSemMarca: 'Pronto, este é o caminho. Se abriu um formulário, preencha e salve quando estiver certo.',
  noCampo: 'É aqui que se escreve. Quando terminar, o botão de gravar fica logo abaixo do campo.',
  esperou: 'Deixei o caminho por aqui. Quando quiser, peça de novo que eu acendo os botões.',
  saiu: 'A tela mudou antes do próximo passo. Se quiser, peça de novo que eu mostro de onde você está.',
  semProximo: 'Daqui não achei o próximo botão para acender. Pode ser que esse registro seja feito por outro cargo, e aí a coordenação da casa diz quem faz; ou que o botão fique dentro de um registro da lista: toque no registro e procure ali.',
  semCaminho: 'Nesta tela não achei um botão com esse nome para acender. Diga com outras palavras o que você quer registrar, ou peça que eu abra a tela.',
  parou: 'Parei, como você pediu.',
};

/** O verbo de criar, no pedido e no nome do botão. */
const VERBO = /^(registr|cadastr|marc|lanc|anot|escrev|acrescent|ped|abr|anex|inclu|cri|coloc|por$|mand)/;
const VERBO_NO_BOTAO = /\b(registr|cadastr|marc|lanc|anot|escrev|acrescent|ped|abr|anex|inclu|cri|nov[ao]?|coloc|por|mand)\w*/;
const VAZIAS = new Set(['quero', 'preciso', 'gostaria', 'para', 'sobre', 'crianca', 'dela', 'dele', 'fazer', 'pode',
  'aqui', 'essa', 'esse', 'isso', 'hoje', 'agora', 'tela', 'como', 'onde']);

/**
 * Quanto um botão SEM a marca de formulário serve ao pedido, no passo a passo (0 = não serve).
 * Ela só acende, e quem toca é a pessoa; ainda assim, acender o botão errado ensina errado.
 * Por isso: se o pedido tem verbo de criar, o botão também tem; e o botão tem de dizer o
 * assunto do pedido (o que não está já no nome da tela), ou o nome que o botão usa para ele
 * (*entrada*, para a visita). *"Registrar uma visita"* na Portaria acende *Registrar entrada*,
 * e nunca *Registrar a saída* nem *Ver as visitas*.
 */
export function botaoServeAoPedido(pedido: string, botao: string, tituloDaTela = '', ignorar: string[] = [], linha = ''): number {
  const daTela = sem(tituloDaTela).split(/[^a-z]+/).filter((w) => w.length > 3).map((w) => w.slice(0, 5));
  const palavras = sem(pedido).split(/[^a-z]+/).filter((w) => w.length > 3 && !ignorar.includes(w) && !VAZIAS.has(w));
  const verbos = palavras.filter((w) => VERBO.test(w));
  const assunto = palavras.filter((w) => !VERBO.test(w) && !daTela.includes(w.slice(0, 5)));
  const doBotao = palavrasDoBotao(pedido);
  const nome = sem(botao);
  const temVerbo = VERBO_NO_BOTAO.test(nome);
  /* O mesmo verbo do pedido pesa mais ("Anexar", e não "Abrir", para anexar a receita). */
  const mesmoVerbo = verbos.some((v) => nome.includes(v.slice(0, 4))) ? 2 : 0;
  /* O botão repetido em cada item ("Anexar", no dossiê) diz o assunto pela linha dele. */
  const comALinha = `${nome} ${sem(linha)}`;
  const doAssunto = assunto.filter((w) => comALinha.includes(w.slice(0, 5))).length;
  /* O nome do botão para o assunto vale sem o verbo: de madrugada, a visita fora do combinado
     entra por *Entrada com exceção*. */
  const peloNome = 2 * doBotao.filter((w) => nome.includes(w)).length;
  if (peloNome) return peloNome + doAssunto + (temVerbo ? 1 : 0) + mesmoVerbo;
  if (verbos.length && !temVerbo) return 0;
  if (doAssunto) return doAssunto + (temVerbo ? 1 : 0) + mesmoVerbo;
  /* O pedido não diz nada além da tela e do verbo ("como registro na cozinha"): o verbo basta. */
  return !assunto.length && !doBotao.length && verbos.length && temVerbo ? 1 : 0;
}
