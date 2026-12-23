#!/usr/bin/env node
/**
 * SIMULAÇÃO DE USO — cada cargo fazendo o que faz, e não só abrindo telas.
 *
 * Os outros ensaios cobrem coisas diferentes: `ensaio` abre cada tela e olha
 * o que ela escreveu; `ensaio:roteiro` cobra que cada tarefa tenha porta.
 * Nenhum dos dois APERTA os botões até o fim.
 *
 * Este aperta. Ele percorre o turno inteiro — marcar chamada, registrar
 * exceção com motivo, assinar passagem, confirmar dose, abrir o cofre, fechar
 * a ATA, internar uma criança — e cobra que a tela responda alguma coisa. É o
 * ensaio que pega o defeito que só aparece no terceiro clique: a folha que
 * abre e não fecha, o botão que salva e não recarrega, o formulário que aceita
 * vazio.
 *
 * Ele NÃO substitui aplicar o roteiro com uma pessoa: onde ela para continua
 * sendo a informação que nenhum robô produz.
 *
 * Uso: ENSAIO_CHROMIUM=/caminho/do/chrome npm run ensaio:uso
 */
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const ARQUIVO = process.env.ENSAIO_ARQUIVO
  ?? resolve(AQUI, '..', 'prototipo', 'rede-acolher-prototipo.html');
const EXECUTAVEL = process.env.ENSAIO_CHROMIUM;

if (!EXECUTAVEL || !existsSync(EXECUTAVEL)) {
  console.error('ENSAIO_CHROMIUM não aponta para um executável. Rode `bash scripts/preparar-ambiente.sh`.');
  process.exit(2);
}

const achados = [];
let cargoAtual = '';
const cobrar = (o_que, ok, detalhe) => {
  if (ok) console.log(`    ✓ ${o_que}`);
  else {
    console.log(`    ✗ ${o_que}${detalhe ? ` — ${detalhe}` : ''}`);
    achados.push(`[${cargoAtual}] ${o_que}${detalhe ? ` — ${detalhe}` : ''}`);
  }
};

const navegador = await chromium.launch({
  executablePath: EXECUTAVEL,
  /* A câmera falsa do Chromium (fase 194): imagem de verdade, sem pedir licença. */
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
});
/*
 * O QUE OS BOTÕES GRAVARAM (fase 265). O `botao-que-grava.ts` anota, em memória,
 * cada botão que disparou uma escrita e se ganhou a frase "Registrado às…". A
 * anotação morre com a página; por isso ela é colhida antes de cada página
 * fechar ou navegar, e o resumo sai no fim.
 */
const gravaram = [];
{
  const colher = async (p) => gravaram.push(
    ...await p.evaluate(() => globalThis.__botoesQueGravaram ?? []).catch(() => []));
  const novaPagina = navegador.newPage.bind(navegador);
  navegador.newPage = async (...a) => {
    const p = await novaPagina(...a);
    /* `ENSAIO_GUARDAR_ARQUIVOS=pasta` guarda todo arquivo que o percurso baixou, para abrir no
       LibreOffice e procurar o texto cortado (pedido de 03/12). */
    const pasta = process.env.ENSAIO_GUARDAR_ARQUIVOS;
    if (pasta) p.on('download', (d) => {
      const n = String(++globalThis.__arquivosGuardados || (globalThis.__arquivosGuardados = 1)).padStart(3, '0');
      d.saveAs(`${pasta}/${n}-${d.suggestedFilename()}`).catch(() => {});
    });
    for (const nome of ['close', 'goto', 'reload']) {
      const original = p[nome].bind(p);
      p[nome] = async (...b) => { await colher(p); return original(...b); };
    }
    return p;
  };
}

/* `ENSAIO_CELULAR=1` percorre o mesmo uso como um celular de verdade: 360 px,
 * toque, tela de densidade dupla e o navegador em português (fase 184). */
const comoCelular = process.env.ENSAIO_CELULAR === '1';
const pg = await navegador.newPage(comoCelular
  ? { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
      locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }
  : { viewport: { width: 420, height: 900 } });
const erros = [];
pg.on('pageerror', (e) => erros.push(e.message));
const colherPrincipal = async () => gravaram.push(
  ...await pg.evaluate(() => globalThis.__botoesQueGravaram ?? []).catch(() => []));
pg.on('console', (m) => {
  if (m.type() === 'error' && !/net::|Failed to load/.test(m.text())) erros.push(m.text());
});

const corpo = () => pg.locator('body').innerText();
/* No perfil em abas (fase 208), o conteúdo é o de todas as abas, como quem as
   percorre; a aba que estava aberta volta a ficar aberta. */
/* Os blocos que abrem (fase 285): o ensaio lê o que tem dentro, abrindo cada um como a pessoa abriria. */
const abrirBlocos = async (onde) => {
  const fechados = onde.locator('button.bloco-cabeca[aria-expanded="false"]');
  for (let k = await fechados.count(); k > 0; k--) { await fechados.first().click(); await onde.page().waitForTimeout(80); }
};
const conteudo = async () => {
  const abas = pg.locator('main.conteudo nav.abas-perfil [role=tab]');
  const n = await abas.count();
  /* Com uma folha aberta por cima, a pessoa não troca de aba: lê o que está ali. */
  if (!n || await pg.locator('.overlay').count()) return pg.locator('main.conteudo').innerText();
  let aberta = 0;
  for (let i = 0; i < n; i++) if ((await abas.nth(i).getAttribute('aria-selected')) === 'true') aberta = i;
  /* Primeiro a aba aberta, como está: trocar de aba desmonta o aviso que a
     ação acabou de mostrar. */
  await abrirBlocos(pg.locator('main.conteudo'));
  let t = await pg.locator('main.conteudo').innerText();
  for (let i = 0; i < n; i++) {
    if (i === aberta) continue;
    await abas.nth(i).click(); await pg.waitForTimeout(350);
    await abrirBlocos(pg.locator('main.conteudo'));
    t += '\n' + await pg.locator('main.conteudo').innerText();
  }
  await abas.nth(aberta).click(); await pg.waitForTimeout(250);
  return t;
};

async function trocar(cargo) {
  cargoAtual = cargo;
  await pg.locator('select.troca-cargo-sel').selectOption(cargo);
  await pg.waitForTimeout(900);
  const abas = pg.locator('nav.tabbar button');
  if (await abas.count()) { await abas.first().click(); await pg.waitForTimeout(600); }
  /* A barra da portaria está em ordem alfabética, e o primeiro botão é o dos Encontros
     (fase 322): a tela dela é o portão. */
  if (cargo === 'portaria') await aba('Portaria');
}

async function aba(nome) {
  const b = pg.locator('nav.tabbar button', { hasText: nome });
  if (!(await b.count())) return false;
  await b.first().click();
  await pg.waitForTimeout(900);
  return true;
}

async function doMais(nome) {
  const m = pg.locator('nav.tabbar button', { hasText: 'Mais' });
  if (!(await m.count())) {
    /* Quem tem poucas portas e nenhuma aba do turno (a cozinha) as recebe na
       própria barra, sem o Mais (fase 254). */
    const naBarra = pg.locator('nav.tabbar button', { hasText: nome }).filter({ visible: true });
    if (!(await naBarra.count())) return false;
    await naBarra.first().click();
    await pg.waitForTimeout(1100);
    return true;
  }
  await m.first().click();
  await pg.waitForTimeout(350);
  /* PELO NOME EXATO (fase 315): a folha Mais está em ordem alfabética, e o primeiro
     cartão que CONTÉM "Equipe" é o Combinados da equipe. O título do cartão decide;
     só sem título igual vale o cartão que contém o nome. */
  const cartoes = pg.locator('.overlay .sheet button.card.row');
  const exata = typeof nome === 'string'
    ? cartoes.filter({ has: pg.locator('b.ff', { hasText: new RegExp(`^\\s*${String(nome).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`) }) })
    : cartoes.filter({ hasText: nome });
  const porta = (await exata.count()) ? exata : cartoes.filter({ hasText: nome });
  if (!(await porta.count())) {
    await pg.locator('.overlay .sheet button', { hasText: /^Fechar$/ }).click();
    return false;
  }
  await porta.first().click();
  await pg.waitForTimeout(1100);
  return true;
}

/** Fecha o que tenha ficado por cima, para o passo seguinte começar limpo. */
/* A cor da tela mora no topo no monitor e na folha da conta no celular, onde o
 * topo é uma linha só (fase 184). */
async function abrirCor() {
  const conta = pg.getByRole('button', { name: /^Minha conta/ });
  if (await conta.isVisible()) { await conta.click(); await pg.waitForTimeout(300); }
  await pg.getByRole('button', { name: /^Escolher a cor da tela/ }).click();
}
async function fecharCor() {
  /* Abrir a cor fecha a folha da conta: fica uma folha só, com um Fechar só. */
  await pg.locator('.overlay .sheet button', { hasText: /^Fechar$/ }).click();
  await pg.waitForTimeout(200);
}

/* O aviso que abre (fase 377): nasce fechado; abre se ainda estiver fechado. */
async function abrirOAviso(chave) {
  const cab = pg.locator(`main [data-aviso="${chave}"] > .aviso-cabeca`).first();
  if (await cab.count() && (await cab.getAttribute('aria-expanded')) === 'false') {
    await cab.click(); await pg.waitForTimeout(250);
  }
}
async function fechar() {
  for (let i = 0; i < 3; i++) {
    /* A foto grande (fase 274) fecha pelo X, que tem o nome Fechar e não a palavra escrita. */
    const x = pg.locator('.overlay.foto-ampliada').getByRole('button', { name: 'Fechar', exact: true });
    if (await x.count()) { await x.first().click(); await pg.waitForTimeout(350); continue; }
    /* `.folha` e `.overlay` são as duas caixas do sistema: a folha que sobe de
     * baixo e o cartão que cobre a tela. Fechar só uma das duas deixava a
     * seguinte clicando por baixo de uma caixa aberta. */
    const b = pg.locator('.overlay button, .folha button')
      .filter({ hasText: /^(Fechar|Cancelar|Entendi)$/ });
    if (!(await b.count())) return;
    await b.first().click();
    await pg.waitForTimeout(350);
  }
}

/* O PERFIL EM ABAS (fase 208): o botão pode estar noutra aba do perfil. Sem
   achar na aba aberta, o ensaio passa pelas abas como a pessoa passaria. */
const abasDoPerfil = () => pg.locator('main.conteudo nav.abas-perfil [role=tab]');
const clicar = async (texto, onde = 'main.conteudo') => {
  const b = pg.locator(`${onde} button:not(.aba-perfil)`).filter({ hasText: texto });
  if (!(await b.count()) && onde === 'main.conteudo') {
    const n = await abasDoPerfil().count();
    for (let i = 0; i < n && !(await b.count()); i++) {
      await abasDoPerfil().nth(i).click();
      await pg.waitForTimeout(450);
    }
  }
  if (!(await b.count())) return false;
  await b.first().click();
  await pg.waitForTimeout(1000);
  return true;
};

await pg.goto(`file://${ARQUIVO}`);
await pg.waitForTimeout(900);
/* A entrada abre vazia (fase 188): o atalho do protótipo preenche o Marcelo. */
await pg.getByRole('button', { name: 'Marcelo Barbosa' }).click();
await pg.getByRole('button', { name: /Entrar no sistema/i }).click();
await pg.waitForTimeout(1200);

// ====================================================== 1. Educador social
console.log('\n🏫 Educador social — o turno inteiro');
await trocar('educador');
erros.length = 0;

await aba('Chamada');
cobrar('a chamada abre com as refeições do dia', /Janta|Almoço|Café/.test(await conteudo()));
await clicar(/Janta/);
const antesDeMarcar = await conteudo();
await clicar(/^Normal$/);
const depoisDeMarcar = await conteudo();
cobrar('marcar "Normal" muda a contagem da chamada',
  antesDeMarcar !== depoisDeMarcar, 'a tela ficou igual depois do clique');

/* A exceção é a pergunta mais importante do roteiro para este cargo: o campo
 * de observação vira obrigatório, e é aí que se vê se a pessoa escreve o fato
 * ou escreve um juízo. */
await clicar(/^Outro$/);
const folhaExcecao = await corpo();
cobrar('"Outro" abre a folha de exceção', /Motivo|exceção|observ/i.test(folhaExcecao));

/*
 * O QUARTO CLIQUE, na chamada: a exceção precisa FICAR escrita.
 *
 * Uma marcação de exceção que salva e não aparece na lista dos conferidos é
 * pior do que uma que falha: a educadora acha que registrou "recusou o
 * jantar", e a ATA da noite não tem nada.
 */
const opcoes = pg.locator('.overlay button, .overlay [role="radio"], .overlay label');
const excecaoEscolhida = pg.locator('.overlay').getByText(/Recusou|Não quis|Ausente|Fora da casa/).first();
if (await excecaoEscolhida.count()) await excecaoEscolhida.click();
const obs = pg.locator('.overlay textarea').first();
if (await obs.count()) {
  await obs.fill('Recusou o jantar; comeu a fruta depois.');
  const salvar = pg.locator('.overlay button').filter({ hasText: /Registrar|Salvar|Marcar/ });
  if (await salvar.count()) { await salvar.first().click(); await pg.waitForTimeout(1200); }
}
await fechar();
const chamadaDepois = await conteudo();
cobrar('a exceção escrita fica visível na chamada',
  /Recusou o jantar/.test(chamadaDepois) || /conferid/i.test(chamadaDepois),
  chamadaDepois.slice(0, 120));

/*
 * QUEM ABRIU E QUEM FECHOU (fase 113).
 *
 * `created_by` e `confirmed_by` eram gravados desde a migração 0120 e nunca
 * lidos: a tela dizia "Chamada confirmada" e mais nada. Confirmar é alguém
 * afirmando que olhou todas as crianças da casa — num sistema em que cada
 * marcação tem nome por regra, era a única assinatura sem dono.
 */
cobrar('a chamada aberta diz quem a abriu',
  /Aberta por/i.test(chamadaDepois), chamadaDepois.slice(0, 160));

await clicar(/← Chamadas/);
await clicar(/Café da manhã/);
const cafe = await conteudo();
cobrar('e a chamada confirmada diz quem a fechou, e a que horas',
  /Chamada confirmada por .+ às \d{2}:\d{2}/.test(cafe), cafe.slice(0, 200));
cobrar('o fecho não é a mesma pessoa que abriu — são dois atos',
  /Aberta por Joana Lima/.test(cafe) && /confirmada por Lúcia Amaral/.test(cafe),
  cafe.slice(0, 200));
await clicar(/← Chamadas/);
/* E a lista diz quem fez sem precisar abrir (fase 276, avaliação humana de 05/11). */
const listaDasChamadas = await conteudo();
cobrar('o cartão da chamada confirmada diz quem confirmou e a que horas, sem abrir',
  /Confirmada por Lúcia Amaral[^\n]* às \d{2}:\d{2}/.test(listaDasChamadas), listaDasChamadas.slice(0, 300));

await aba('Dia');
/*
 * AS AÇÕES QUE LEVAM A OUTRA TELA.
 *
 * A linha do tempo é montada por seis módulos, e quatro deles mandam ação de
 * navegação. Até 09/09/2026 a tela não sabia desenhar nenhuma delas: o evento
 * chegava com "Chamada aberta — 4/12 conferidos" e nada para tocar.
 */
/* O DIA DA CASA ABRE EM PENDENTES (fase 278, avaliação de 05/11): o que foi feito sai
   da lista ativa e continua em Toda a rotina, em verde; e Ver detalhes leva à origem. */
{
  const filtros = await pg.locator('nav[aria-label="Filtro do dia"] button').allInnerTexts();
  cobrar('o Dia da Casa abre em Pendentes, com Toda a rotina ao lado',
    filtros[0] === 'Pendentes' && filtros.includes('Toda a rotina')
    && await pg.locator('nav[aria-label="Filtro do dia"] button[aria-pressed="true"]').innerText() === 'Pendentes',
    JSON.stringify(filtros));
  cobrar('em Pendentes não aparece o que já foi feito',
    await pg.locator('ol.linha li.ev.feito').count() === 0);
  const pendentes = await pg.locator('ol.linha li.ev').count();
  await clicar(/^Toda a rotina$/);
  cobrar('Toda a rotina traz o feito em verde, e mais linhas que Pendentes',
    await pg.locator('ol.linha li.ev.feito-ok').count() > 0 && await pg.locator('ol.linha li.ev').count() > pendentes);
  await pg.getByRole('button', { name: 'Manhã', exact: true }).click(); await pg.waitForTimeout(400);
  const manha = await pg.locator('ol.linha li.ev').count();
  await pg.getByRole('button', { name: 'O dia inteiro', exact: true }).click(); await pg.waitForTimeout(400);
  cobrar('a manhã é parte do dia', manha > 0 && manha < await pg.locator('ol.linha li.ev').count());
  await pg.locator('ol.linha .ver-detalhes').first().click(); await pg.waitForTimeout(300);
  cobrar('Ver detalhes abre o resumo, com quem é responsável e a porta da origem',
    /Responsável/.test(await pg.locator('.detalhes-do-dia').first().innerText())
    && await pg.locator('.detalhes-do-dia .detalhes-origem button').count() > 0);
  await pg.locator('ol.linha .ver-detalhes').first().click(); await pg.waitForTimeout(200);
}
await clicar(/^Toda a rotina$/);
const linhaInteira = await conteudo();
cobrar('a linha do tempo traz a chamada aberta',
  /Chamada aberta/.test(linhaInteira), linhaInteira.slice(0, 120));
for (const [oQue, botao] of [['a chamada', /Abrir chamada/],
                             ['a passagem', /Assinar minha passagem/],
                             ['a ocorrência', /Abrir ocorrência/]]) {
  cobrar(`${oQue} tem botão na linha do tempo`,
    (await pg.locator('main.conteudo li.ev button').filter({ hasText: botao }).count()) > 0,
    'evento que o servidor manda com ação e a tela não desenha é botão que não existe');
}
/* E o botão precisa LEVAR: um que não navega é pior que nenhum. */
await clicar(/Abrir chamada/);
cobrar('e o botão leva mesmo à chamada, aberta, e não à lista (fase 320)',
  /← Chamadas/.test(await conteudo()) && /Faltam conferir|Já conferidos/i.test(await conteudo()),
  (await conteudo()).slice(0, 160));

/* A COR DA TELA (fase 182; o Rio Grande do Sul desde 11/10; sem o alto contraste desde 30/10): a folha mostra as sete, escolher troca a tela e
   fica lembrado no aparelho; volta-se ao claro para o resto do percurso. */
{
  await abrirCor();
  await pg.waitForTimeout(300);
  const folhaTema = await corpo();
  cobrar('a folha de cores traz as sete, sem o alto contraste', ['Claro', 'Escuro', 'Rosa', 'Azul claro',
    'Verde', 'Colorido', 'Rio Grande do Sul'].every((n) => folhaTema.includes(n)) && !folhaTema.includes('Alto contraste'));
  await pg.locator('.overlay .sheet button', { hasText: /^Rosa$/ }).click();
  await pg.waitForTimeout(200);
  cobrar('escolher Rosa pinta a tela e fica lembrado neste aparelho',
    (await pg.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'rosa'
    && (await pg.evaluate(() => localStorage.getItem('rede-acolher.tema'))) === 'rosa');
  await pg.locator('.overlay .sheet button', { hasText: /^Claro$/ }).click();
  /* O TAMANHO DA LETRA (fase 183): fica lembrado, e a tela não vaza para o lado. */
  await pg.locator('.prefs-linha button', { hasText: /^Maior$/ }).click();
  await fecharCor();
  await pg.waitForTimeout(400);
  const [sw, cw] = await pg.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  cobrar('a letra maior fica lembrada e a tela não vaza para o lado',
    (await pg.evaluate(() => localStorage.getItem('rede-acolher.letra'))) === 'maior' && sw <= cw, `${sw}/${cw}`);
  await abrirCor();
  await pg.locator('.prefs-linha button', { hasText: /^Normal$/ }).click();
  await fecharCor();
  await pg.waitForTimeout(300);
}
/* A BUSCA DE CRIANÇA (fase 183): pelo nome, sem acento, e leva ao perfil. */
{
  await pg.getByRole('button', { name: /^Buscar criança ou tela$/ }).click();
  await pg.waitForTimeout(500);
  await pg.locator('#busca-crianca').fill('bru');
  await pg.waitForTimeout(300);
  const achadas = await pg.locator('.overlay .lista li').allInnerTexts();
  cobrar('a busca acha a criança pelo começo do nome', achadas.some((t) => /Bruno/.test(t)), achadas.join(' | '));
  await pg.locator('.overlay .lista li button').first().click();
  await pg.waitForTimeout(1200);
  cobrar('e escolher abre o perfil dela', /Bruno/.test(await conteudo()) && /Acolhidos/.test(await conteudo()));
  /* A BUSCA TAMBÉM ACHA A TELA (fase 315): digitar o nome leva lá, sem passar pelo menu. */
  await pg.getByRole('button', { name: /^Buscar criança ou tela$/ }).click();
  await pg.waitForTimeout(400);
  await pg.locator('#busca-crianca').fill('ocorrencia');
  await pg.waitForTimeout(300);
  const telas315 = await pg.locator('.overlay .lista li button.busca-tela').allInnerTexts();
  cobrar('a busca acha a tela pelo nome, sem acento', telas315.some((t) => /Ocorrências/.test(t)), telas315.join(' | '));
  await pg.locator('.overlay .lista li button.busca-tela', { hasText: 'Ocorrências' }).first().click();
  await pg.waitForTimeout(900);
  cobrar('e escolher abre a tela', (await pg.locator('main.conteudo').getAttribute('data-tela')) === 'ocorrencias');
  /* E vale para UMA abertura: indo a outra aba e voltando, a casa vê a lista,
     e não a criança buscada de novo (o defeito que este ensaio achou). */
  await aba('Dia');
  await aba('Acolhidos');
  cobrar('voltando aos Acolhidos depois da busca, a lista aparece, e não a criança buscada',
    (await pg.locator('main.conteudo input[type="search"]').count()) > 0);
}
/* O ESCURO AUTOMÁTICO À NOITE (fase 183): numa página com o relógio às 22h,
   quem escolheu rosa e ligou o escuro vê a tela escura; às 10h, o rosa. */
for (const [hora, espera] of [[1, 'dark'], [13, 'rosa']]) {
  const pgN = await navegador.newPage({ viewport: { width: 420, height: 900 } });
  const quando = new Date(); quando.setUTCHours(hora, 0, 0, 0);
  await pgN.clock.install({ time: quando });
  await pgN.addInitScript(() => {
    localStorage.setItem('rede-acolher.tema', 'rosa');
    localStorage.setItem('rede-acolher.escuro-a-noite', '1');
  });
  await pgN.goto(`file://${ARQUIVO}`);
  await pgN.waitForTimeout(600);
  const vale = await pgN.evaluate(() => document.documentElement.getAttribute('data-theme'));
  cobrar(`com o escuro à noite ligado, às ${hora === 1 ? '22h' : '10h'} a tela fica ${espera === 'dark' ? 'escura' : 'na cor escolhida'}`,
    vale === espera, String(vale));
  await pgN.close();
}
await aba('Dia');
/* "CONCLUÍ TUDO ATÉ AGORA" (fase 181): as atividades do protótipo têm hora do
   dia, e o botão só aparece quando há coletiva vencida. Para o ensaio não
   depender da hora em que roda, a conferência abre OUTRA página com o relógio
   do navegador às 17h de Porto Alegre: a confirmação lista o que vai marcar,
   remédio nunca está nela, e marcar diz quantas, com o nome. */
{
  const pg17 = await navegador.newPage({ viewport: { width: 420, height: 900 } });
  const erros17 = [];
  pg17.on('pageerror', (e) => erros17.push(e.message));
  const as17 = new Date(); as17.setUTCHours(20, 0, 0, 0);
  await pg17.clock.install({ time: as17 });
  await pg17.goto(`file://${ARQUIVO}`);
  await pg17.waitForTimeout(900);
  /* A entrada abre vazia (fase 188): o atalho do protótipo preenche o Marcelo. */
  await pg17.getByRole('button', { name: 'Marcelo Barbosa' }).click();
  await pg17.getByRole('button', { name: /Entrar no sistema/i }).click();
  await pg17.waitForTimeout(1200);
  await pg17.locator('select.troca-cargo-sel').selectOption('educador');
  await pg17.waitForTimeout(900);
  await pg17.locator('nav.tabbar button', { hasText: 'Dia' }).first().click();
  await pg17.waitForTimeout(900);
  const botaoColetivas = pg17.getByRole('button', { name: /^Concluí as atividades coletivas até agora$/ });
  cobrar('às 17h, o Dia oferece concluir as atividades coletivas até agora', (await botaoColetivas.count()) > 0);
  if (await botaoColetivas.count()) {
    await botaoColetivas.click();
    await pg17.waitForTimeout(300);
    const confirma = await pg17.locator('main.conteudo').innerText();
    cobrar('a confirmação diz que remédio e saúde ficam de fora',
      /Remédio, saúde, atividade urgente e o que espera ciência/.test(confirma));
    const lista = await pg17.locator('[aria-label="Concluir as atividades coletivas"] li').allInnerTexts();
    cobrar('e a lista traz as coletivas vencidas, e remédio nenhum',
      lista.includes('Reforço escolar') && !lista.some((t) => /Colírio|Amoxicilina|Insulina|Janta/i.test(t)),
      lista.join(' | '));
    await pg17.getByRole('button', { name: /^Concluir estas$/ }).click();
    await pg17.waitForTimeout(800);
    cobrar('e marcar diz quantas, com o nome de quem marcou',
      /marcadas? como concluídas?, com o seu nome/.test(await pg17.locator('main.conteudo').innerText()));
    cobrar('e o botão some, porque não há mais coletiva vencida', (await botaoColetivas.count()) === 0);
  }
  cobrar('nenhuma exceção no concluí tudo', erros17.length === 0, erros17[0]);
  await pg17.close();
}
cobrar('o Dia tem os quatro filtros',
  /Pendentes/.test(await conteudo()) && /Toda a rotina/.test(await conteudo()) && /Por criança/.test(await conteudo()));
await clicar(/Por criança/);
cobrar('o filtro "Por criança" responde', /ordem alfabética|alfabétic/i.test(await conteudo()));

await clicar(/Não aconteceu/);
cobrar('"Não aconteceu" abre o registro de exceção', /Recusad|motivo|observ/i.test(await corpo()));
await fechar();

await aba('Passagem');
const passagem = await conteudo();
/*
 * Não basta a tela abrir: ela precisa dizer o que fazer. A primeira versão
 * cobrava só o tamanho do texto, e a tela passava com um cartão de estado e
 * nenhuma instrução — que é exatamente onde a educadora ia parar.
 */
cobrar('a passagem diz o que fazer, e não só o estado do plantão',
  /assinar a sua passagem/i.test(passagem), passagem.slice(0, 90));

/* E, aberto o plantão, a assinatura precisa FICAR — com o nome de quem
 * assinou. O sistema não assina por ninguém, e por isso a prova é o nome. */
await clicar(/Plantão diurno|Plantão noturno/);
const dentroDoPlantao = await conteudo();
cobrar('o plantão aberto oferece assinar a passagem',
  /Assinar|passagem/i.test(dentroDoPlantao), dentroDoPlantao.slice(0, 100));
/*
 * E O EDUCADOR FOLHEIA OS DIAS ANTERIORES (1510).
 *
 * A Fundação pediu em 22/09: *"cada educador pode ver uma ata unificada da
 * passagem dos dias anteriores para poder controlar e ajustar se necessário o
 * comportamento ou a dinâmica da casa"*. O turno anterior ele já lia; a janela de
 * vários dias — a que responde "desde quando?" — não era dele.
 *
 * E a outra metade, que é a que eu podia ter errado sem ninguém ver: a ATA Geral
 * Noturna continua FORA, porque a §10.2 é pergunta da Fundação. A tela tem de
 * DIZER isso, e não apenas omitir — quem não encontra a Geral e não lê a frase
 * conclui que o sistema não a tem.
 */
if ((await aba('ATA')) || (await doMais('ATA'))) {
  await pg.waitForTimeout(900);
  const temArquivo = await pg.locator('[role="tab"]', { hasText: /Atas do Mês/ }).count();
  cobrar('o educador tem a aba do Arquivo das ATAS', temArquivo > 0,
    'era a lista de cargos de app_consulta_arquivo_ata que o barrava');
  if (temArquivo) {
    await clicar(/Atas do Mês/);
    await pg.waitForTimeout(1200);
    const arq = await conteudo();
    cobrar('e a janela de vários dias abre para ele',
      /semana|mês|Arquivo/i.test(arq), arq.slice(0, 90));
    cobrar('a tela diz que a ATA Geral Noturna não é dele — e de quem é',
      /não aparece aqui/i.test(arq) || /coordenação, a equipe técnica e os líderes/i.test(arq),
      'omitir sem dizer faz o educador concluir que o sistema não tem a ATA Geral');
  }
  await clicar(/ATA Geral Noturna/);
  await pg.waitForTimeout(700);
  /*
   * ESTA COBRANÇA MUDOU DE LADO NA FASE 145, um dia depois de eu a escrever.
   *
   * Na 1510 a frase da aba mandava "use o Arquivo" e isso era uma MENTIRA para o
   * educador: o Arquivo não mostrava a Geral para ele. A 1540 fez a Geral aparecer
   * lá — *"todos leem a ata coletiva, seja manhã ou noite"* —, e a frase voltou a
   * ser verdadeira. É a lição transversal do repositório em dois dias seguidos:
   * quem muda a regra reescreve a frase, e a cobrança junto.
   */
  cobrar('a aba da Geral manda às Atas do Mês — e agora a Geral está lá para ele',
    /abra as Atas do Mês/i.test(await conteudo()),
    'a 1540 fez a linha desta casa na Geral aparecer no Arquivo para todo cargo da casa');
  await aba('Passagem');
}

cobrar('nenhuma exceção no turno do educador', erros.length === 0, erros[0]);

// ====================================================== 2. Líder Diurno
console.log('\n☀️ Líder Diurno');
await trocar('lider_diurno');
erros.length = 0;
cobrar('o Painel do Plantão está em "Mais"', await doMais('Painel do plantão'));
cobrar('o painel diz quem está em quê', (await conteudo()).length > 120);
/* O PEDIDO DE SUBSTITUIÇÃO SE DECIDE NO PAINEL (fase 248). Até 27/10 o painel, cujo
   título é "aguardando você", só oferecia recusar; passar a atividade a outra pessoa
   ficava no Dia. Hoje é a mesma folha do Dia, e o Gestor Geral não a vê. */
{
  const decidir = pg.locator('main.conteudo button', { hasText: /^Passar para outra pessoa ou recusar$/ });
  cobrar('o painel oferece passar a atividade a outra pessoa, e não só recusar', (await decidir.count()) > 0);
  if (await decidir.count()) {
    const titulo = (await decidir.first().locator('xpath=ancestor::li').locator('b.ff').first().innerText()).trim();
    await decidir.first().click();
    await pg.waitForTimeout(500);
    const quem = pg.locator('.overlay select#dec-quem');
    cobrar('a folha pede quem assume', (await quem.count()) > 0);
    const opcoes = await quem.locator('option').evaluateAll((os) => os.map((o) => o.value).filter(Boolean));
    if (opcoes.length) {
      await quem.selectOption(opcoes[0]);
      await pg.locator('.overlay button', { hasText: /^Passar para esta pessoa$/ }).click();
      await pg.waitForTimeout(900);
      const depois = await conteudo();
      cobrar('passado, o pedido sai da lista do que aguarda o líder',
        !depois.split(/em aberto agora/i)[0].includes(titulo),
        titulo);
    } else {
      cobrar('a folha lista a equipe para escolher', false);
      await fechar();
    }
  }
}
cobrar('a ATA está em "Mais"', await doMais('ATA'));
const ata = await conteudo();
cobrar('a ATA mostra o turno e as seções', /ATA|turno|seção|Seções/i.test(ata));
cobrar('nenhuma exceção no turno do líder', erros.length === 0, erros[0]);

// ====================================================== 3. Equipe técnica
console.log('\n🧠 Equipe técnica');
await trocar('equipe_tecnica');
erros.length = 0;
await aba('Acolhidos');
await clicar(/Alice/);
const perfil = await conteudo();
cobrar('o perfil traz a identificação nova', /RG|SUS|Filiação/.test(perfil));
/*
 * A ALERGIA LOGO DEPOIS DO NOME (fase 202).
 *
 * O comentário do perfil dizia "primeiro, e sem precisar rolar", e doze blocos
 * entraram antes dele ao longo das fases: a alergia da Alice estava a 5.185 px
 * do topo. Medido pela posição, porque o comentário não se move junto.
 */
{
  const pos = await pg.evaluate(() => {
    const y = (el) => (el ? el.getBoundingClientRect().top + window.scrollY : null);
    const alergia = [...document.querySelectorAll('main.conteudo .notice.c-crit')].find((e) => /Alergia/.test(e.innerText));
    /* Desde a fase 208 o resto do perfil mora nas abas: a alergia vem antes delas. */
    const contatos = document.querySelector('main.conteudo nav.abas-perfil');
    return { alergia: y(alergia), contatos: y(contatos), tela: window.innerHeight };
  });
  cobrar('a alergia aparece antes das abas do perfil, e na primeira tela',
    pos.alergia !== null && pos.contatos !== null && pos.alergia < pos.contatos && pos.alergia < pos.tela,
    JSON.stringify(pos));
}
/*
 * O QUE O CADASTRO PEDE CHEGA AO PERFIL (fase 116).
 *
 * Cinco campos — gênero, raça/cor autodeclarada, naturalidade, NIS e registro
 * civil — eram pedidos na tela de cadastro, gravados pelo banco, e lidos por
 * NENHUM `SELECT`. E a ficha de entrada (`admission_record`) tinha rota desde
 * a migração 0480 e nenhuma tela a chamava: quem trouxe a criança, de onde ela
 * veio, se tem irmãos acolhidos, como ela chegou — tudo isso só reaparecia
 * dentro de um relatório, se alguém o gerasse.
 */
cobrar('e a identificação complementar, que o cadastro pedia e ninguém lia',
  /natural de|NIS|Registro civil/i.test(perfil),
  'raça/cor autodeclarada e NIS são o que o relatório de política pública precisa');
/*
 * O QUE ACONTECEU COM ELA, E QUE NÃO CHEGAVA AQUI (fase 118).
 *
 * Três informações eram gravadas com o id dela e lidas só de fora: a
 * convivência familiar (aberta DAQUI desde a fase 89 e lida só na lista da
 * casa), a internação (lida pela casa) e o ofício a órgão externo, cujo
 * `person_id` existia desde a migração 0320 e que **nenhuma consulta lia**.
 */
cobrar('o perfil traz as idas para a família, e como ela voltou de cada uma',
  /Convivência familiar/i.test(perfil),
  'a convivência era aberta DAQUI e lida só na lista de quem está fora agora');
/*
 * O RELATO DA CONVIVÊNCIA (fase 122) — *"tudo ficando no perfil do jovem"*.
 *
 * A Fundação tirou o prazo de propósito: *"dessa forma não haverá uma pressão
 * para arrancar a informação da criança."* As cobranças abaixo são essa frase
 * na tela — a porta aberta, os dois relatos da MESMA ida, e nenhum contador.
 */
cobrar('o perfil traz os relatos da ida, e mais de um da mesma ida',
  /não queria falar agora/i.test(perfil) && /por conta própria/i.test(perfil),
  'o que ela contou na terça não substitui o que se observou no domingo: soma');
cobrar('a porta continua aberta numa ida de semanas atrás',
  /Registrar o que ela contou/i.test(perfil),
  'uma ida de setembro aceita um relato em março, e é esse o que mais importa');
cobrar('e NENHUM contador de relatos, nem "sem relato há tantos dias"',
  !/\b\d+\s*relatos?\b/i.test(perfil) && !/sem relato h[áa]/i.test(perfil),
  'um número aqui é a cobrança voltando pela porta dos fundos');
cobrar('o perfil traz as internações — inclusive as encerradas',
  /Internações hospitalares/i.test(perfil),
  'uma internação encerrada some da tela da casa e fica na vida da criança');
cobrar('e os ofícios a órgãos externos SOBRE ela',
  /Comunicações a órgãos externos/i.test(perfil),
  'um ofício ao Judiciário sobre a Alice não aparecia em lugar nenhum da vida da Alice');
cobrar('o perfil diz COMO ELA CHEGOU',
  /como ela chegou/i.test(perfil),
  'a ficha de entrada tinha rota desde a 0480 e nenhuma tela a chamava');
cobrar('e a ficha traz quem a trouxe e os irmãos acolhidos',
  /quem trouxe/i.test(perfil) && /irmãos/i.test(perfil),
  'a educadora do primeiro plantão precisa saber que ela tem uma irmã na Casa 01');
/* `text-transform: uppercase` no CSS: o texto que volta da tela é
 * "QUEM APARECE POR ALICE". Comparação sensível a maiúsculas reprova uma
 * tela certa — é a mesma armadilha anotada no `ensaio.mjs`. */
cobrar('o perfil traz os contatos de quem aparece', /quem aparece por/i.test(perfil));
/* A PRESENÇA, NA VIDA DELA (fase 110). O registro de cada criança ficava
   DENTRO da chamada; o provedor da linha do tempo dizia, num comentário, que
   "o registro dele está no perfil" — e não estava. A cobrança é pelo CONTEÚDO:
   a exceção com a frase escrita, e a correção com quem corrigiu. */
cobrar('o perfil traz a presença nas chamadas',
  /Presença nas chamadas/i.test(perfil),
  'era preciso abrir a chamada daquele almoço para saber se ela esteve');
cobrar('e a exceção vem com o FATO escrito, não só com o rótulo',
  /comeu a fruta depois|recusou o jantar/i.test(perfil),
  '"recusou" sozinho é um rótulo que atravessa meses (§8.14)');
cobrar('a correção de uma chamada aparece, com quem corrigiu',
  /Antes constava/i.test(perfil),
  'o histórico era guardado por gatilho desde a fase 67 e não era lido por nada');
/* O PRONTUÁRIO DE EDUCAÇÃO (fase 111): as tabelas existiam desde a 0530 e o
   relatório as lia — nenhuma rota as escrevia. */
cobrar('o perfil traz a educação',
  /Sala de recursos|Apoio educacional|Educação/i.test(perfil),
  'o relatório leria "não há" sobre escola e profissionalização para sempre');
cobrar('e a evolução educacional, com quem escreveu',
  /Evolução educacional/i.test(perfil) && /ciências|sala de recursos/i.test(perfil));
await pg.getByRole('tab', { name: 'Educação' }).click().catch(() => {});
await pg.waitForTimeout(400);
cobrar('há por onde escrever uma evolução — inclusive para o educador',
  (await pg.locator('main.conteudo button')
     .filter({ hasText: /Escrever uma evolução/ }).count()) > 0,
  'o único INSERT do repositório estava dentro de um teste');

/*
 * O CONCEITO DO BIMESTRE (fase 137) — decisão de 20 e 21/09.
 *
 * Este bloco roda como EQUIPE TÉCNICA, que é um dos três cargos que digitam. O
 * que ele cobra, além de a tela existir: que o conceito **nunca apareça sozinho**
 * (o motivo vem ao lado, sempre), e que a versão corrigida continue legível — as
 * duas coisas são o que separa "conceito do bimestre" de "nota colada no nome da
 * criança".
 */
cobrar('o perfil traz o conceito por bimestre',
  /Conceito por bimestre/i.test(perfil), perfil.slice(0, 300));
cobrar('e cada conceito vem COM o motivo ao lado',
  /ficou para trás em matemática|entregou os trabalhos/i.test(perfil),
  'conceito sozinho numa lista é a nota colada no nome da criança');
cobrar('a versão corrigida continua legível, dizendo que foi substituída',
  /substituído por um registro posterior/i.test(perfil)
    && /corrige um registro anterior/i.test(perfil),
  'nada se sobrescreve — e quem lê precisa ver que houve correção');
cobrar('há por onde registrar o conceito de um bimestre',
  await clicar(/Registrar o conceito de um bimestre/));
const folhaCnc = await corpo();
cobrar('a folha diz que o conceito fala do acompanhamento, e não da criança',
  /acompanhamento neste bimestre/i.test(folhaCnc), folhaCnc.slice(0, 300));
cobrar('a folha oferece os três conceitos que o servidor manda',
  /Está acompanhando o ano/i.test(folhaCnc)
    && /Acompanha, com apoio em curso/i.test(folhaCnc)
    && /pede providência/i.test(folhaCnc), folhaCnc.slice(0, 400));
const btCnc = pg.locator('.overlay .sheet button')
  .filter({ hasText: /Registrar com o meu nome/ }).first();
cobrar('sem escolher o conceito, não registra',
  await btCnc.isDisabled().catch(() => false));
await pg.locator('.overlay .sheet .opt').filter({ hasText: /Está acompanhando o ano/ })
  .first().click();
await pg.waitForTimeout(250);
cobrar('e com o conceito escolhido e SEM o porquê, ainda não registra',
  await btCnc.isDisabled().catch(() => false),
  'o porquê é o que impede o conceito de atravessar meses como rótulo');
await pg.locator('#cnc-mot').fill(
  'A escola devolveu o retorno do bimestre: entregou os trabalhos e melhorou em leitura.');
await pg.waitForTimeout(250);
cobrar('com o porquê escrito, o conceito pode ser registrado',
  !(await btCnc.isDisabled().catch(() => true)));
await btCnc.click();
await pg.waitForTimeout(1300);
const depoisCnc = await conteudo();
cobrar('e a tela diz que corrigir não apaga o anterior',
  /nada se apaga|não da criança/i.test(depoisCnc), depoisCnc.slice(0, 400));

/*
 * A LISTA DE SERVIÇOS VEM DO SERVIDOR (fase 130) — a tela não inventa a sua
 * lista (§12.2).
 *
 * Até a 130 os serviços estavam escritos no HTML, em `<option value="fono">`,
 * enquanto `GET /nursing/education/kinds` existia e ninguém a chamava. A guarda
 * de REGRESSÃO é o `rotas-sem-porta`: se a chamada sair, a rota volta a ser
 * órfã e a suíte fica vermelha. O que este percurso cobra é a outra metade —
 * que a lista CHEGUE, e que a tela diga quando ela não chega em vez de abrir um
 * campo vazio sem explicação.
 */
const folhaDoApoio = pg.locator('main.conteudo button')
  .filter({ hasText: /Registro Educacional/i });
if (!(await folhaDoApoio.count())) {
  cobrar('a folha do apoio educacional tem porta', false, 'não achei o botão');
} else {
  await folhaDoApoio.first().click();
  await pg.waitForTimeout(1000);
  const opcoes = await pg.locator('#edu-serv option').allInnerTexts();
  cobrar('a lista de serviços do prontuário chega do servidor',
    opcoes.length > 1, `veio ${JSON.stringify(opcoes)}`);
  cobrar('e ela não é a lista escrita à mão que existia antes',
    !(await corpo()).includes('não chegou do servidor'),
    'a tela avisa quando a lista não chega — e aqui ela deveria ter chegado');
  await fechar();
}
/* A AUDITORIA (fase 112) não aparece para a técnica: a §7 dá a leitura à
   coordenação e à gestão geral. Oferecer uma porta que o servidor vai recusar
   ensina a pessoa a não confiar na tela. */
cobrar('a auditoria NÃO aparece para a equipe técnica',
  !/Quem mexeu no registro/i.test(perfil),
  'a §7 dá a leitura da auditoria a dois cargos, e a tela não oferece o que o servidor recusa');
cobrar('há como acrescentar contato', await clicar(/Acrescentar contato/));
await fechar();
cobrar('os acompanhamentos abrem', await doMais('Acompanhamentos'));

/*
 * DE ONDE VEM A FONTE DO ACOMPANHAMENTO (fase 134) — resposta §10.7 de 20/09.
 *
 * O `POST /followups/:id/sources` existia desde a migração 0490 e NUNCA teve
 * quem o chamasse: ele pedia `entidade` e `entityId` digitados à mão. O que este
 * percurso cobra é a lista que faltava — uma só, com filtro por tipo — e, sobre
 * tudo, a regra que a folha impõe: **o conteúdo da ocorrência restrita não sai
 * por aqui**, só a referência.
 */
/* O acompanhamento do BRUNO, e não o primeiro da lista: é o que tem período com
   registro dentro dele. Clicar no primeiro abriria um acompanhamento sem fonte
   nenhuma e o percurso mediria uma lista vazia dizendo que a tela está errada. */
const cartaoBruno = pg.locator('main.conteudo .card').filter({ hasText: /Bruno/ }).first();
cobrar('a lista traz o acompanhamento do Bruno', (await cartaoBruno.count()) > 0,
  (await conteudo()).slice(0, 300));
if (await cartaoBruno.count()) {
  await cartaoBruno.locator('button').filter({ hasText: /^(Abrir|Preencher)$/ }).first().click();
  await pg.waitForTimeout(1100);
}
const folha134 = await corpo();
cobrar('a folha traz as fontes do período', /Fontes do período/i.test(folha134),
  folha134.slice(0, 400));
cobrar('e diz que guarda a REFERÊNCIA, não a cópia',
  /refer[êe]ncia/i.test(folha134) && /nunca a c[óo]pia/i.test(folha134));
cobrar('as três origens vêm na MESMA lista, com filtro por tipo',
  /Linha do tempo/i.test(folha134) && /Ocorrências/i.test(folha134)
    && /Evoluções de saúde/i.test(folha134), folha134.slice(0, 500));
/* A ocorrência restrita: aparece, marcada, e SEM o texto. */
cobrar('a ocorrência restrita aparece marcada',
  /Acesso restrito/i.test(folha134),
  'esconder que existe faria a técnica procurar noutro lugar');
cobrar('e o conteúdo dela NÃO está na folha',
  /fica na tela da ocorrência/i.test(folha134),
  'esta folha se imprime, se anexa e se esquece em cima de uma mesa');
cobrar('a fonte já escolhida vem marcada, e não oferece o botão de novo',
  /Já é fonte deste acompanhamento/i.test(folha134),
  'sem isso quem escreve não sabe o que já citou');
const btFonte = pg.locator('.overlay .sheet button').filter({ hasText: /^Usar como fonte$/ });
cobrar('e há por onde escolher uma fonte nova', (await btFonte.count()) > 0);
if (await btFonte.count()) {
  await btFonte.first().click();
  await pg.waitForTimeout(1100);
  const depois134 = await corpo();
  const antes = (folha134.match(/Já é fonte deste acompanhamento/gi) ?? []).length;
  const agora = (depois134.match(/Já é fonte deste acompanhamento/gi) ?? []).length;
  cobrar('escolher acrescenta a fonte, e ela passa a vir marcada', agora > antes,
    `antes ${antes}, agora ${agora}`);
}
await fechar();

cobrar('nenhuma exceção no turno da técnica', erros.length === 0, erros[0]);

/* A DEVOLUÇÃO DO ACOMPANHAMENTO (fase 181, decisão de 30/09): a coordenação
   devolve com motivo o que a técnica enviou, o cartão diz o motivo, e a versão
   devolvida fica legível dentro do acompanhamento. */
await trocar('coordenador');
erros.length = 0;
cobrar('a coordenação abre os acompanhamentos', await doMais('Acompanhamentos'));
const aguardando = pg.locator('main.conteudo .card').filter({ hasText: /Aguardando aprovação/ })
  .filter({ has: pg.getByRole('button', { name: /^Devolver para correção$/ }) }).first();
cobrar('o que aguarda aprovação tem a porta de devolver', (await aguardando.count()) > 0);
if (await aguardando.count()) {
  await aguardando.getByRole('button', { name: /^Devolver para correção$/ }).click();
  await pg.waitForTimeout(300);
  const botaoDev = aguardando.getByRole('button', { name: /^Devolver com este motivo$/ });
  await aguardando.locator('textarea').fill('curto');
  cobrar('sem motivo de verdade, não devolve', await botaoDev.isDisabled());
  await aguardando.locator('textarea').fill('Falta dizer como foi a visita da avó, com data e duração.');
  await botaoDev.click();
  await pg.waitForTimeout(900);
  const depoisDev = await conteudo();
  cobrar('o cartão volta a rascunho, com o motivo à vista',
    /Devolvido para revisão:.*visita da avó/.test(depoisDev), depoisDev.slice(0, 400));
  const devolvidoCard = pg.locator('main.conteudo .card').filter({ hasText: /Devolvido para revisão/ }).first();
  await devolvidoCard.getByRole('button', { name: /^Abrir$/ }).click();
  await pg.waitForTimeout(900);
  const resumo = pg.locator('.overlay summary').filter({ hasText: /Devolvido por/ }).first();
  cobrar('dentro dele, a devolução aparece com quem e o motivo', (await resumo.count()) > 0);
  if (await resumo.count()) { await resumo.click(); await pg.waitForTimeout(300); }
  const folhaDev = await corpo();
  cobrar('e, aberta, a versão devolvida se lê como estava',
    /Devolvido por .*visita da avó/.test(folhaDev) && /O texto como estava quando foi devolvido/.test(folhaDev),
    folhaDev.slice(0, 400));
  await fechar();
}
cobrar('nenhuma exceção na devolução', erros.length === 0, erros[0]);

// ====================================================== 4. Enfermagem
console.log('\n🩺 Enfermagem');
await trocar('enfermagem');
erros.length = 0;
cobrar('a Saúde abre', await doMais('Saúde'));
cobrar('a grade do dia tem doses', /Confirmar|Doses de hoje|aguardando/i.test(await conteudo()));
await clicar(/^Estoque$/);
const estoque = await conteudo();
cobrar('o armário tem as duas ações', /Chegou remédio/.test(estoque) && /Conferi o armário/.test(estoque));
/*
 * ------------------------------------------------------------------------
 * O QUARTO CLIQUE: o que ficou GRAVADO.
 *
 * Até aqui o ensaio apertava os botões e olhava se a tela respondeu alguma
 * coisa. Não é o bastante. O defeito que a fase 31 corrigiu — a entrada de
 * remédio que SUBSTITUÍA em vez de somar, deixando 30 frascos virarem 10 —
 * passaria por todas as cobranças acima: a folha abriu, o botão salvou, a
 * tela mudou. Só o NÚMERO estava errado.
 * ------------------------------------------------------------------------
 */
const quantidadeDe = async (medicamento) => {
  /* Dentro da LISTA do armário: desde a fase 161 o nome do remédio aparece
     antes, nos números do mês, e a primeira linha com ele não é a do saldo. */
  const linhas = (await conteudo()).split('\n');
  const inicio = linhas.findIndex((l) => /Armário de medicamentos da casa/i.test(l));
  const linha = linhas.findIndex((l, i) => i > inicio && l.includes(medicamento));
  const m = /(-?\d+)\s+(frasco|comprimido)/.exec(linhas[linha + 1] ?? '');
  return m ? Number(m[1]) : null;
};

const antesDaEntrada = await quantidadeDe('Amoxicilina');
await clicar(/Chegou remédio/);
await pg.locator('.overlay input').first().fill('10');
await clicar(/Registrar entrada/, '.overlay');
await pg.waitForTimeout(1200);
await fechar();
const depoisDaEntrada = await quantidadeDe('Amoxicilina');
cobrar('"Chegou remédio" SOMA ao que já estava no armário',
  antesDaEntrada !== null && depoisDaEntrada === antesDaEntrada + 10,
  `${antesDaEntrada} + 10 deveria dar ${(antesDaEntrada ?? 0) + 10}, deu ${depoisDaEntrada}`);

/* E a conferência SUBSTITUI, com motivo obrigatório — é o par da anterior, e
 * inverter os dois é o defeito mais fácil de cometer nesta tela. */
await clicar(/Conferi o armário/);
const folhaConferencia = await corpo();
cobrar('a conferência avisa que substitui, e não soma',
  /substitui|passa a ser|no lugar/i.test(folhaConferencia));
await pg.locator('.overlay input').first().fill('26');
const botaoConferir = pg.locator('.overlay button').filter({ hasText: /Registrar|Confirmar|Salvar/ });
cobrar('sem motivo escrito, a conferência não salva',
  await botaoConferir.first().isDisabled(),
  'o motivo é o que impede sumiço em silêncio');
const motivoConferencia = pg.locator('.overlay textarea').first();
if (await motivoConferencia.count()) {
  await motivoConferencia.fill('Contagem do plantão da manhã; sobraram 26.');
  await botaoConferir.first().click();
  await pg.waitForTimeout(1200);
  await fechar();
  cobrar('a conferência grava a quantidade contada',
    (await quantidadeDe('Amoxicilina')) === 26,
    `deveria ficar 26, ficou ${await quantidadeDe('Amoxicilina')}`);
}

await clicar(/^Triagem$/);
cobrar('a triagem lista o que espera assinatura', /Revisar|triagem/i.test(await conteudo()));
await clicar(/^Revisar$/);
cobrar('a revisão oferece devolver e assinar',
  /Devolver pedindo complemento/.test(await corpo()) && /Assinar como Enfermagem/.test(await corpo()));
await fechar();
cobrar('nenhuma exceção no turno da enfermagem', erros.length === 0, erros[0]);

// ====================================================== 5. Coordenação
console.log('\n👩‍💼 Coordenação');
await trocar('coordenador');
erros.length = 0;

/* O cofre é o caminho que mais custou: o protótipo abre sem senha e três
 * telas depois pede "sua senha". */
cobrar('o cofre abre em "Mais"', await doMais('Cofre'));
const antesDoCofre = await conteudo();
cobrar('a tela diz qual senha usar no protótipo',
  /senha-dev-123/.test(antesDoCofre), 'sem a dica, quem demonstra tenta e desiste');
await pg.locator('main.conteudo input').first().fill('senha-dev-123');
await clicar(/Entrar no cofre/);
await fechar();
const dentroDoCofre = await conteudo();
cobrar('o cofre abre com a senha do protótipo',
  /Acolhido|Acessos|Benefícios/.test(dentroDoCofre), dentroDoCofre.slice(0, 80));
cobrar('o cofre é de uma criança por vez', /uma criança por vez/i.test(dentroDoCofre));

cobrar('"O que cada setor enxerga" abre', await doMais('setor'));
cobrar('o painel das unidades abre', await doMais('Painel das unidades'));
cobrar('a sincronização abre', await doMais('Sincronização'));
cobrar('as transferências abrem', await doMais('Transferências'));
cobrar('a tela de transferência tem recusar com motivo',
  /Recusar com motivo/.test(await conteudo()));
cobrar('nenhuma exceção no turno da coordenação', erros.length === 0, erros[0]);

// ------------------------------------------- internação, ponta a ponta
console.log('\n🏥 Internação — o caminho inteiro');
erros.length = 0;
cobrar('a internação abre em "Mais"', await doMais('Internação'));
await clicar(/Registrar internação/);
/*
 * A CRIANÇA É ESCOLHIDA, e não deixada no primeiro nome da lista (fase 141).
 *
 * Tem de ser a Lara: ela é a única com item INDIVIDUAL na grade do dia do
 * protótipo — a Fonoaudiologia das 15h — e é esse item que a migração 1470 faz
 * sair da grade quando a criança não está na casa. Com qualquer outro nome, o
 * percurso registraria a internação e não exercitaria nada do que a fase
 * corrigiu.
 */
const quemInternar = await pg.locator('.overlay select#int-p')
  .evaluate((s) => Array.from(s.options).find((o) => /Lara/.test(o.textContent))?.value ?? '');
cobrar('a Lara está na lista de quem se pode internar', quemInternar !== '',
  'sem ela o percurso não exercita a grade do dia');
await pg.locator('.overlay select#int-p').selectOption(quemInternar);
await pg.locator('.overlay input#int-h').fill('Hospital Fictício');
await pg.locator('.overlay textarea').fill('Crise respiratória fictícia; internada para observação.');
await clicar(/^Registrar$/, '.overlay');
await pg.waitForTimeout(1200);
cobrar('a internação aparece na lista depois de registrada',
  /Internada/.test(await conteudo()), 'a lista não recarregou');
await clicar(/Hospital Fictício/);
const periodo = await conteudo();
cobrar('o período abre com os três blocos',
  /quem esteve com ela/i.test(periodo) && /aconteceu no hospital/i.test(periodo));
await clicar(/Escrever no diário/);
await pg.locator('.overlay textarea').first().fill('Visita da tarde: acordada, comeu bem.');
await clicar(/^Salvar$/, '.overlay');
await pg.waitForTimeout(1000);
cobrar('o relato entra no diário', /Visita da tarde/.test(await conteudo()));
/*
 * E a CONTAGEM precisa ter mudado. "0 dia(s) com relato" depois de escrever
 * um relato é o defeito clássico do quarto clique: salvou, apareceu, e o
 * resumo continuou contando o mundo de antes.
 */
await clicar(/← Internações/);
await pg.waitForTimeout(900);
cobrar('a lista passa a contar o dia com relato',
  /\b1 dia com relato/.test(await conteudo()),
  (await conteudo()).match(/\d+ dias? com relato/)?.[0] ?? 'sem a contagem');
await clicar(/Hospital Fictício/);
await clicar(/Medicação dada no hospital/);
await pg.locator('.overlay input#me-m').fill('Antibiótico fictício');
await clicar(/^Registrar$/, '.overlay');
await pg.waitForTimeout(1000);
cobrar('a medicação sai com a origem escrita',
  /Administrada pelo hospital/i.test(await conteudo()));

// e o efeito na casa
await trocar('educador');
await aba('Acolhidos');
cobrar('o educador vê que a criança está no hospital', /no hospital/.test(await conteudo()));
cobrar('e não vê a porta da internação', !(await doMais('Internação')));

/*
 * E A GRADE DO DIA PERDE O HORÁRIO INDIVIDUAL DELA (migração 1470).
 *
 * Era o defeito medido em 22/09: a criança internada continuava com o horário
 * pré-programado só dela pedindo "Estou ciente" ao plantão, e o aviso de "sem
 * confirmação" escalava aquilo para a coordenação de hora em hora. A cobrança é
 * nos DOIS sentidos, porque metade da correção é o que ela NÃO faz: o item
 * individual sai, e a refeição da casa fica — o almoço acontece com dezenove
 * crianças do mesmo jeito que com vinte.
 */
/*
 * A aba chama-se "Dia", e não "No dia" — eu escrevi o nome errado na primeira
 * versão desta cobrança, `aba()` devolveu `false` sem navegar, e a checagem da
 * Fonoaudiologia PASSOU pelo motivo errado: ela não estava na tela porque a tela
 * era a lista de acolhidos. Cobrança que passa sem ter olhado é pior do que
 * cobrança que falta, e por isso a navegação agora é cobrada também.
 */
cobrar('a aba do Dia abre para o educador', await aba('Dia'));
/*
 * O FILTRO PRECISA VOLTAR PARA "Tudo" ANTES DE COBRAR — e isto é um achado do
 * próprio percurso. O bloco do educador, muito acima, deixou a tela em "Por
 * criança", que **não é um filtro da linha do tempo**: é a Visão dos 20, outra
 * rota, que agrupa por criança e onde a ausência é INFORMAÇÃO ("no hospital") e
 * não pendência. Cobrar a linha do dia sem voltar o filtro media a tela errada.
 */
await clicar(/^Toda a rotina$/);
await pg.waitForTimeout(900);
const dia141 = await conteudo();
cobrar('a grade do dia perde o horário individual de quem está no hospital',
  !/Fonoaudiologia/.test(dia141),
  'a Fonoaudiologia da Lara continuou na linha do dia com ela internada');
cobrar('e a refeição da casa fica — internação não apaga a rotina de todos',
  /Almoço|Janta|Café da manhã/.test(dia141),
  'a linha do dia perdeu a atividade coletiva junto');
await fechar();
cobrar('nenhuma exceção no caminho da internação', erros.length === 0, erros[0]);

// ====================================================== 6. Líder Noturno
console.log('\n🌙 Líder Noturno Geral');
await trocar('lider_noturno_geral');
erros.length = 0;
cobrar('a ATA Geral abre', await doMais('ATA'));
cobrar('a ATA da noite fala das casas', /casa|noite|noturna/i.test(await conteudo()));
cobrar('nenhuma exceção no turno da noite', erros.length === 0, erros[0]);

/* ======================================================================== */
/* A LINHA DA CASA SE CORRIGE, COM REGISTRO (fase 138) — decisão de 21/09.   */
/*                                                                          */
/* Este bloco roda como COORDENAÇÃO, que é um dos três cargos que corrigem.  */
/* O que ele cobra, além de a porta existir: que o Líder Noturno Geral — que  */
/* PREENCHE a folha — não veja a porta de corrigir o que já assinou, e que o  */
/* "antes constava" apareça na folha com o nome de quem corrigiu.            */
/* ======================================================================== */
console.log('\n📝 A linha da casa na ATA Geral se corrige (fase 138)');
await fechar();
const abaGeral = pg.locator('main.conteudo [role="tab"]')
  .filter({ hasText: /^ATA Geral Noturna$/ });
if (await abaGeral.count()) {
  await abaGeral.first().click();
  await pg.waitForTimeout(1200);
}
const folhaOito = await conteudo();
/* A folha das OITO é dele: a cobrança é pelos códigos das casas, e não pelo
   título — o título aparece também na linha desta casa, no Arquivo. */
cobrar('a folha das oito casas abre para quem preenche',
  (folhaOito.match(/\b(AI[1-4]|ARM[1-4])\b/g) ?? []).length >= 6,
  folhaOito.slice(0, 300));
cobrar('e ela mostra as correções que alguém fez, com o motivo',
  /Correções desta folha/i.test(folhaOito) && /Antes constava/i.test(folhaOito),
  'registrar e não mostrar cria a impressão de rastro onde ninguém vê rastro');

/*
 * AGORA A COORDENAÇÃO, QUE É QUEM CORRIGE — e ela corrige no ARQUIVO.
 *
 * Isto apareceu ao escrever o percurso, e é achado de desenho: a folha das oito
 * casas **não é da coordenação** — a tela diz, com estas palavras, que ela "fica
 * com quem responde pela instituição". O lugar onde a coordenação olha a linha da
 * casa dela é o Arquivo, e é lá que a porta de corrigir tem de estar. Botão no
 * lugar onde a pessoa não passa é botão que não existe.
 */
await fechar();
await trocar('coordenador');
erros.length = 0;
cobrar('a coordenação alcança a ATA', await doMais('ATA'));
const abaArquivo = pg.locator('main.conteudo [role="tab"]').filter({ hasText: /Atas do Mês/ });
cobrar('e alcança o Arquivo, onde a linha desta casa fica',
  (await abaArquivo.count()) > 0);
if (await abaArquivo.count()) {
  await abaArquivo.first().click();
  await pg.waitForTimeout(1400);
}
const arquivoTxt = await conteudo();
cobrar('o Arquivo mostra a linha desta casa na ATA Geral',
  /ATA Geral Noturna/i.test(arquivoTxt), arquivoTxt.slice(0, 300));
cobrar('e mostra o que constava ANTES, com quem corrigiu e o motivo',
  /Antes constava/i.test(arquivoTxt) && /registro da portaria/i.test(arquivoTxt),
  'registrar e não mostrar cria a impressão de rastro onde ninguém vê rastro');
cobrar('há a porta de corrigir esta linha',
  (await pg.locator('main.conteudo button').filter({ hasText: /Corrigir esta linha/ })
     .count()) > 0,
  'a decisão de 21/09 pôs a coordenação a corrigir; sem porta, a decisão não existe');
cobrar('e a tela diz, antes de abrir, que o anterior não se apaga',
  /não se apaga/i.test(arquivoTxt));

if (await clicar(/Corrigir esta linha/)) {
  const folhaCor = await corpo();
  cobrar('a folha abre com o que está escrito hoje, e não em branco',
    /Motivo do chamado/i.test(folhaCor) && /Por que está sendo corrigido/i.test(folhaCor),
    folhaCor.slice(0, 300));
  const btCor = pg.locator('.overlay .sheet button')
    .filter({ hasText: /Corrigir com o meu nome/ }).first();
  cobrar('sem dizer por quê, não corrige', await btCor.isDisabled().catch(() => false));
  await pg.locator('#cor-porque').fill(
    'A ação registrada estava incompleta: faltou dizer que conferi o registro da dose.');
  await pg.waitForTimeout(250);
  cobrar('com o porquê escrito, a correção libera',
    !(await btCor.isDisabled().catch(() => true)));
  await pg.locator('#cor-acao').fill(
    'Fui à casa, acompanhei a medicação e conferi o registro da dose com a Enfermagem.');
  await btCor.click();
  await pg.waitForTimeout(1600);
  const corrigida = await conteudo();
  cobrar('a correção entra na folha, com o motivo escrito',
    /conferi o registro da dose/i.test(corrigida), corrigida.slice(0, 600));
}

cobrar('nenhuma exceção ao corrigir a linha', erros.length === 0, erros[0]);

// ====================================================== 7. Cozinha
/*
 * QUEM PEDE O LANCHE É QUEM ESTÁ NO TURNO.
 *
 * Este bloco era do cargo `cozinha`, e o cargo saiu do seletor na fase 83 — a
 * Fundação decidiu que a cozinha não entra no sistema. O ensaio continuou
 * pedindo `selectOption('cozinha')` e passou a MORRER aqui, no bloco 7 de 13:
 * as 59 cobranças seguintes — o Gestor Geral, a exceção por medicamento, a
 * escala, a passagem que lê as doses, a ATA da próxima equipe — deixaram de
 * rodar, e as fases 84, 85 e 86 foram construídas com este ensaio vermelho.
 * Ele estourou com exceção do Node em vez de acusar achado, e é por isso que
 * ninguém viu: quem quebra alto não é ouvido do mesmo jeito que quem reclama.
 *
 * Agora é o EDUCADOR, que é quem percebe que falta lanche para a saída de
 * sábado. E, por ser este o ensaio que aperta os botões até o fim, ele pede de
 * verdade e LÊ DE VOLTA o que ficou gravado — inclusive a distinção que a casa
 * perde se o sistema a confundir: vinte lanches para a saída do grupo é UM
 * pedido e VINTE porções.
 */
console.log('\n🍽️ A cozinha, pedida por quem está no turno (fase 82)');
await trocar('educador');
erros.length = 0;
cobrar('a Cozinha abre em "Mais"', await doMais('Cozinha'));

const antes = await conteudo();
const numeroDe = (texto, rotulo) => {
  const m = new RegExp(`(\\d+)\\s+${rotulo}`).exec(texto);
  return m ? Number(m[1]) : null;
};
const porcoesAntes = numeroDe(antes, 'porções de lanche');
const pedidosAntes = numeroDe(antes, 'pedidos de lanche');

cobrar('a aba dos pedidos abre primeiro, e diz que a folha vai em papel',
  /recebe estes pedidos em papel/i.test(antes));
cobrar('o educador tem os dois botões de pedir',
  /Pedir lanche/i.test(antes) && /Pedir cesta básica/i.test(antes));
cobrar('a contabilização separa porções de pedidos',
  porcoesAntes !== null && pedidosAntes !== null,
  'somar os dois faria a casa parecer que pede pouco');
/* Somar por pessoa é medir gente (regra 3): conta-se quantas PESSOAS pediram. */
cobrar('e conta pessoas distintas, não pedidos por educador',
  /Pedidos por \d+ pessoas? da equipe/i.test(antes));

cobrar('"Pedir lanche" abre a folha do pedido', await clicar(/Pedir lanche/i));
const folhaPedido = pg.locator('.overlay .sheet');
const botaoRegistrar = folhaPedido.locator('button', { hasText: /^Registrar pedido$/ });

/* A finalidade é obrigatória porque "1 lanche" sozinho obriga a cozinha a
 * adivinhar. O botão nasce barrado, e é isso que se cobra aqui. */
cobrar('sem finalidade escrita, não há como registrar',
  await botaoRegistrar.isDisabled());
await folhaPedido.locator('#pd-fin').fill('saída ao parque no sábado à tarde');
await folhaPedido.locator('#pd-qtd').fill('20');
await pg.waitForTimeout(300);
cobrar('com a finalidade escrita, o pedido pode ser registrado',
  await botaoRegistrar.isEnabled());
await botaoRegistrar.click();
await pg.waitForTimeout(1300);

/* A LEITURA DE VOLTA — o que separa este ensaio dos outros cinco. */
const depois = await conteudo();
cobrar('o pedido registrado aparece na lista',
  /saída ao parque no sábado à tarde/i.test(depois));
cobrar('e com o nome de quem pediu', /Pedido por /i.test(depois),
  'o controle aqui é de autoria, não de acesso');
cobrar('vinte lanches contam como UM pedido',
  numeroDe(depois, 'pedidos de lanche') === (pedidosAntes ?? 0) + 1,
  `era ${pedidosAntes}, ficou ${numeroDe(depois, 'pedidos de lanche')}`);
cobrar('e como VINTE porções',
  numeroDe(depois, 'porções de lanche') === (porcoesAntes ?? 0) + 20,
  `era ${porcoesAntes}, ficou ${numeroDe(depois, 'porções de lanche')}`);

cobrar('as três folhas para a cozinha têm porta',
  /Solicitação de lanche/i.test(depois)
  && /Solicitação de cesta básica/i.test(depois)
  && /Restrições alimentares/i.test(depois));

/* A outra aba: a restrição sem a razão dela. */
cobrar('a aba das restrições abre',
  await clicar(/^Restrições$/, 'main.conteudo .filtros'));
const restricoes = await conteudo();
cobrar('a lista mostra o que não pode ser servido', /Não servir|restri/i.test(restricoes));
cobrar('e diz por que não traz o motivo da restrição',
  /restrição<?\/?b?>?, não a razão|não a razão dela/i.test(restricoes)
  || /não a razão/i.test(restricoes));
cobrar('nenhuma exceção na cozinha', erros.length === 0, erros[0]);
await fechar();

// ====================================================== 8. Gestor Geral
console.log('\n🏛️ Gestor Geral');
await trocar('gestor_geral');
erros.length = 0;
cobrar('o painel das unidades abre', await doMais('Painel das unidades'));
cobrar('o painel mostra as oito casas', (await conteudo()).length > 200);
/* O QUADRO DO PAINEL (fase 359): o número grande, as fichas, a ocupação em barras na
   ordem do código, a tabela com os mesmos números, e os seis meses da casa aberta em
   colunas, sem a curva das ocorrências. */
{
  const heroi = pg.locator('main.conteudo .quadro-heroi');
  cobrar('o painel abre com o número grande dos acolhidos agora',
    (await heroi.count()) === 1 && /Acolhidos agora/.test(await heroi.innerText()) && /vagas livres/.test(await heroi.innerText()));
  const nomes = await pg.locator('main.conteudo .barra-nome').allInnerTexts();
  const naOrdem = [...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
  cobrar('a ocupação vem em barras, uma por casa, na ordem do código',
    nomes.length === 8 && nomes.join() === naOrdem.join(), nomes.join(' '));
  const graf = pg.locator('main.conteudo .quadro-grafico').first();
  await graf.getByRole('button', { name: 'Ver em tabela' }).click(); await pg.waitForTimeout(200);
  cobrar('as barras têm a tabela com os mesmos números', (await graf.locator('table tbody tr').count()) === 8);
  await graf.getByRole('button', { name: 'Ver as barras' }).click(); await pg.waitForTimeout(200);
  await pg.locator('main.conteudo .barra-linha').first().click(); await pg.waitForTimeout(1500);
  const seis = pg.locator('main.conteudo .quadro-grafico', { hasText: 'Os seis meses' });
  await seis.waitFor({ timeout: 5000 }).catch(() => {});
  const titulos = (await seis.locator('.quadro-colunas figcaption .quadro-rotulo').allInnerTexts()).join(' ');
  cobrar('tocar na barra abre a casa, com os seis meses em colunas',
    (await seis.locator('.quadro-colunas svg').count()) === 3 && /Entradas/.test(titulos) && /ATAs fechadas/.test(titulos), titulos);
  cobrar('e as ocorrências não viram curva por casa', !/Ocorr/.test(titulos));
}

/*
 * A OUTRA LEITURA DAS OITO CASAS.
 *
 * A chave no alto é troca de modo — e o teste que importa aqui não é que a
 * tela abre: é que ela NÃO ordena por resultado. Ordenar por conquistas parece
 * mais útil e é um ranking com outro nome.
 *
 * ELA É ACHADA PELO NOME ACESSÍVEL, e não pelo desenho (corrigido na fase 150).
 * Este percurso procurava o emoji 🌱 dentro do botão, e quando a moldura trocou
 * os emoji por desenhos ele deixou de achar a chave: **as três cobranças
 * seguintes passaram a reprovar sem que nada estivesse errado com elas** — a
 * tela nunca chegava a abrir. Prender um ensaio ao DESENHO de um botão é prendê-lo
 * à decisão mais volátil que existe numa tela; o nome acessível é o contrato de
 * verdade, é o que muda quando a função muda, e é o que a pessoa com leitor de
 * tela ouve.
 */
const chave = pg.getByRole('button', { name: /trabalho social das oito casas/i });
cobrar('o gestor tem a chave do trabalho social no alto', await chave.count() > 0);
if (await chave.count()) {
  await chave.first().click();
  await pg.waitForTimeout(1500);
}
const impacto = await conteudo();
cobrar('a tela mostra o que o acolhimento produziu',
  /conquistas registradas/.test(impacto) && /acolhidos agora/.test(impacto));
cobrar('as casas saem na ordem do cadastro',
  (() => {
    const codigos = [...impacto.matchAll(/\b(AI[1-4]|ARM[1-4]) —/g)].map((m) => m[1]);
    return codigos.length >= 8
      && JSON.stringify(codigos) === JSON.stringify([...codigos].sort());
  })(),
  'ordenar por resultado seria um ranking com outro nome');
cobrar('a tela diz em voz alta que não compara casas',
  /não compara casas/.test(impacto));
cobrar('a lista de quem conquistou é por data, e não por quem tem mais',
  /por data, e não por criança/i.test(impacto));
/* ======================================================================== */
/* O GESTOR ABRE O QUE QUISER (fase 136) — decisão de 21/09.                 */
/*                                                                          */
/* Com só a contagem ele não tinha por onde escolher. Agora há uma porta por */
/* relato, opaca, e ele abre a que quiser — uma por vez, cada uma com a sua  */
/* finalidade escrita. O que este percurso cobra é justamente o que NÃO se   */
/* pode ver antes de abrir.                                                 */
/* ======================================================================== */
await fechar();
/* Volta ao modo normal: a chave do trabalho social ficou ligada acima. O nome
   acessível dela MUDA com o modo, e é por isso que ele serve de contrato. */
const chaveVolta = pg.getByRole('button', { name: /Voltar para a operação/i });
if (await chaveVolta.count()) {
  await chaveVolta.first().click();
  await pg.waitForTimeout(1200);
}
if (await aba('Acolhidos')) {
  const cartaoKaua = pg.locator('main.conteudo button').filter({ hasText: /Kauã/ }).first();
  cobrar('o gestor alcança o perfil do Kauã', (await cartaoKaua.count()) > 0);
  if (await cartaoKaua.count()) {
    await cartaoKaua.click();
    await pg.waitForTimeout(1400);
    const perfilG = await conteudo();
    cobrar('o perfil diz que existem relatos em área restrita',
      /área restrita/i.test(perfilG), perfilG.slice(0, 300));
    cobrar('e há uma porta POR RELATO, numerada',
      /Relato 1 de \d+/i.test(perfilG), perfilG.slice(0, 400));
    cobrar('a porta não traz data, autor nem trecho',
      !/Escrito por/i.test(perfilG.split(/Relato 1 de/)[1] ?? ''),
      'a porta é opaca de propósito: o que ela diz é que existe');
    cobrar('a tela diz que não há como abrir todos de uma vez',
      /pare quando encontrar/i.test(perfilG),
      'é a decisão de 21/09 escrita onde quem abre lê');

    cobrar('há por onde abrir com finalidade escrita',
      await clicar(/Abrir com finalidade escrita/));
    const folhaFin = await corpo();
    cobrar('a folha diz que ele ainda não sabe de que trata',
      /não sabe ainda de que ela trata/i.test(folhaFin), folhaFin.slice(0, 300));
    const btAbrir = pg.locator('.overlay .sheet button')
      .filter({ hasText: /Registrar a finalidade e abrir/ }).first();
    cobrar('sem finalidade, não abre', await btAbrir.isDisabled().catch(() => false));
    await pg.locator('#fin').fill('para ver');
    cobrar('e uma finalidade curta também não abre',
      await btAbrir.isDisabled().catch(() => false),
      'o piso de quinze caracteres é o do servidor');
    await pg.locator('#fin').fill(
      'Preparar a resposta ao ofício fictício do MP sobre a situação familiar.');
    cobrar('com a finalidade escrita, o botão libera',
      !(await btAbrir.isDisabled().catch(() => true)));
    await btAbrir.click();
    await pg.waitForTimeout(1300);
    const depoisAbrir = await conteudo();
    cobrar('o relato aparece, com a finalidade declarada ao lado',
      /Aberto por você agora, com a finalidade/i.test(depoisAbrir),
      depoisAbrir.slice(0, 400));
    cobrar('e as outras portas continuam fechadas',
      /Abrir com finalidade escrita/i.test(depoisAbrir),
      'abrir uma não é uma chave que destranca a criança');
  }
}

cobrar('nenhuma exceção no gestor', erros.length === 0, erros[0]);

/* A caixa, seja qual for: a folha que sobe de baixo ou o cartão que cobre. */
const CAIXA = ':is(.folha,.overlay)';

// ============================================ 9. O remédio que só a Enfermagem dá
console.log('\n💊 A exceção do medicamento (fase 72)');
await trocar('enfermagem');
erros.length = 0;
await doMais('Saúde');
cobrar('a Enfermagem tem a aba dos esquemas', await clicar(/^Esquemas$/));
const esquemas = await conteudo();
/* `text-transform: uppercase` de novo: na tela sai "SÓ A ENFERMAGEM
 * ADMINISTRA". Comparar sensível a maiúsculas reprova a tela certa. */
cobrar('a exceção que já existe aparece escrita, com o motivo',
  /Só a Enfermagem administra/i.test(esquemas), esquemas.slice(0, 140));

const marcar = pg.locator('main.conteudo button').filter({ hasText: /^Só a Enfermagem pode dar$/ });
cobrar('há como marcar um esquema como exclusivo', (await marcar.count()) > 0);
if (await marcar.count()) {
  await marcar.first().click();
  await pg.waitForTimeout(800);
  const folha = await corpo();
  cobrar('a folha diz o que a marcação causa às 22h',
    /NÃO poderá confirmar/i.test(folha), folha.slice(0, 120));
  const botaoMarcar = pg.locator(`${CAIXA} button`).filter({ hasText: /^Marcar$/ }).first();
  const motivo = pg.locator(`${CAIXA} textarea`).first();
  await motivo.fill('curto');
  cobrar('motivo curto não marca — quem lê a frase é quem for barrado',
    await botaoMarcar.isDisabled());
  await motivo.fill('Injetável, aplicação subcutânea conforme a consulta de 04/09.');
  await botaoMarcar.click();
  await pg.waitForTimeout(1400);
  await fechar();
  const depoisDeMarcar = await conteudo();
  cobrar('o esquema marcado passa a exibir a exceção na lista',
    (depoisDeMarcar.match(/Só a Enfermagem administra/gi) ?? []).length >= 2,
    'marcou e a lista não mudou');
}

/*
 * E o outro lado, que é o que importa: o EDUCADOR precisa saber disso ANTES da
 * hora. A grade do dia é a única tela de medicação que ele abre — a aba dos
 * esquemas não existe para o cargo dele.
 */
await trocar('educador');
await aba('Dia');
await clicar(/^Toda a rotina$/);
const linhaDoEducador = await conteudo();
cobrar('a dose chega à linha do tempo do educador',
  /Insulina/i.test(linhaDoEducador), linhaDoEducador.slice(0, 160));
cobrar('e ela diz, ali mesmo, que não é com ele',
  /Só a Enfermagem administra/i.test(linhaDoEducador),
  'a dose exclusiva aparecia muda, e a recusa só chegava depois do clique');

/*
 * O CARTÃO DA DOSE, um a um. "Confirmar dose" existir na tela não basta: o que
 * não pode existir é o botão EM CIMA da dose que a pessoa não pode dar.
 *
 * `li.ev` é o cartão da linha do tempo, e é preciso ser exato: um seletor
 * frouxo casa com o `<li>` de fora e pergunta ao pai o que era para se
 * perguntar ao filho — a resposta vem certa por acidente.
 */
const cartao = (texto) => pg.locator('main.conteudo li.ev').filter({ hasText: texto }).first();
const botaoDose = (texto) =>
  cartao(texto).locator('button').filter({ hasText: /Confirmar dose/ }).count();

cobrar('a dose exclusiva não oferece botão a quem não pode dá-la',
  (await botaoDose(/Insulina/)) === 0,
  'botão que o servidor recusa ensina a equipe a duvidar da tela');
cobrar('e o cartão dela diz por quê, ali mesmo',
  /Só a Enfermagem administra/i.test(await cartao(/Insulina/).innerText()));

/*
 * E o EFEITO DA MARCAÇÃO feita há dois passos: o colírio da Lara acabou de
 * virar exclusivo pelas mãos da Enfermagem, e o educador tem de perder o botão
 * dele NESTE turno — sem recarregar nada, sem esperar o dia seguinte.
 */
cobrar('a dose recém-marcada perde o botão para o educador',
  (await botaoDose(/Colírio/)) === 0,
  'a exceção marcada agora só valeria amanhã');

/* E a dose comum continua confirmável — senão o conserto teria calado todas. */
cobrar('a dose comum continua com "Confirmar dose" para o educador',
  (await botaoDose(/Amoxicilina/)) > 0,
  'a linha do tempo é a única tela em que o educador confirma dose');

/* E o quarto clique: a folha da dose abre com o medicamento e a via certos. */
if (await botaoDose(/Amoxicilina/)) {
  await cartao(/Amoxicilina/).locator('button')
    .filter({ hasText: /Confirmar dose/ }).first().click();
  await pg.waitForTimeout(1200);
  const folhaDaDose = await corpo();
  cobrar('a folha da dose abre com o medicamento, a via e o horário',
    /Confirmar dose/.test(folhaDaDose) && /oral/i.test(folhaDaDose),
    folhaDaDose.slice(0, 140));
  cobrar('a folha diz que só confirma quem administrou',
    /só confirma quem administrou/i.test(folhaDaDose));
  await fechar();
}
cobrar('nenhuma exceção no caminho do medicamento', erros.length === 0, erros[0]);

// ====================================================== 10. A escala de plantão
console.log('\n🗓️ A escala de plantão (fase 73)');
await trocar('coordenador');
erros.length = 0;
cobrar('a escala abre em "Mais"', await doMais('escala de plantão'));
const escala = await conteudo();
/* De novo o `text-transform: uppercase`: na tela sai "ESCALA DE PLANTÃO",
 * "DIURNO 08:00–20:00". Toda cobrança desta tela é insensível a maiúsculas.
 * O horário é o da decisão de 25/09 (fase 157), que substituiu o 7h–19h. */
cobrar('a escala abre nos próximos trinta dias', /Escala de plantão/i.test(escala));
cobrar('a escala diz em voz alta o turno que está sem ninguém',
  /sem ninguém|sem escala|ninguém escalado/i.test(escala), escala.slice(0, 160));
cobrar('os dois turnos aparecem com o horário',
  /08:00–20:00/.test(escala) && /20:01–07:59/.test(escala));

/* A ESCALA EM CALENDÁRIO (fase 279, avaliação de 05/11): o período em grade, um dia
   aberto por vez, com o líder do turno; e o toque num dia abre aquele dia. */
cobrar('a escala vem em grade, um dia aberto por vez',
  await pg.locator('.escala-dia').count() >= 28 && await pg.locator('#escala-dia-aberto').count() === 1);
{
  const antes = await pg.locator('#escala-dia-aberto b.ff').first().innerText();
  await pg.locator('.escala-dia').nth(5).click(); await pg.waitForTimeout(400);
  const depois = await pg.locator('#escala-dia-aberto b.ff').first().innerText();
  cobrar('tocar num dia da grade abre aquele dia', antes !== depois, `${antes} e ${depois}`);
  await pg.locator('.escala-dia.hoje').click(); await pg.waitForTimeout(300);
}
/* O HORÁRIO DOS TURNOS DA CASA (fase 159): a coordenação muda, e vale amanhã.
 * Entra pelo nome acessível do botão e dos campos — nunca pelo desenho. */
cobrar('o horário dos turnos da casa aparece na escala', /Horário dos turnos/i.test(escala));
const mudar = pg.getByRole('button', { name: /Mudar o horário dos turnos/i });
cobrar('a coordenação pode mudar o horário dos turnos', (await mudar.count()) > 0);
if (await mudar.count()) {
  await mudar.click();
  await pg.getByLabel('O diurno começa às').fill('07:00');
  await pg.getByLabel('e termina às').fill('19:00');
  const previa = await conteudo();
  cobrar('a tela mostra como o noturno fica ANTES de gravar',
    /noturno fica das 19:01 às 06:59/i.test(previa), previa.slice(0, 200));
  await pg.getByRole('button', { name: /Gravar — vale a partir de amanhã/i }).click();
  await pg.waitForTimeout(400);
  const depois = await conteudo();
  cobrar('a mudança vale a partir de amanhã, e a tela diz isso',
    /A partir de \d{2}\/\d{2}\/\d{4}: diurno das 07:00 às 19:00/i.test(depois), depois.slice(0, 240));
  cobrar('o horário de HOJE não mudou',
    /08:00–20:00/.test(depois) && /20:01–07:59/.test(depois));
}

/* Desde a fase 279 só o dia escolhido fica aberto: quem conta o período inteiro é a
   grade, que diz em cada dia quantas pessoas há de dia e de noite. */
const linhasEscaladas = async () => (await pg.locator('.escala-dia').evaluateAll((els) =>
  els.map((e) => (e.getAttribute('aria-label') ?? '').match(/(\d+) de dia, (\d+) de noite/))
    .reduce((t, m) => t + (m ? Number(m[1]) + Number(m[2]) : 0), 0)));
const escalados = await linhasEscaladas();
const escalarAlguem = pg.locator('main.conteudo button').filter({ hasText: /^Escalar alguém$/ });
cobrar('a coordenação pode escalar', (await escalarAlguem.count()) > 0);
if (await escalarAlguem.count()) {
  await escalarAlguem.first().click();
  await pg.waitForTimeout(800);
  const selecao = pg.locator(`${CAIXA} select#esc-quem`);
  const quantos = await selecao.locator('option').count();
  cobrar('a folha traz a equipe da casa para escolher', quantos > 1,
    'lista vazia é o defeito que não quebra nada — e deixa a escala impossível');
  const botaoEscalar = pg.locator(`${CAIXA} button`).filter({ hasText: /^Escalar$/ }).first();
  cobrar('sem escolher ninguém, não escala', await botaoEscalar.isDisabled());
  if (quantos > 1) {
    const valor = await selecao.locator('option').nth(1).getAttribute('value');
    await selecao.selectOption(valor);
    /* 12x36: é o desenho real da casa, e o que torna a tela usável. */
    await pg.locator(`${CAIXA} input[type="checkbox"]`).first().check();
    await pg.waitForTimeout(300);
    await pg.locator(`${CAIXA} select#esc-passo`).selectOption('2');
    await botaoEscalar.click();
    await pg.waitForTimeout(1600);
    await fechar();
    const depois = await linhasEscaladas();
    /* O quarto clique: não basta a folha fechar. A cada 2 dias, em trinta
     * dias, tem de aparecer mais de uma linha nova — senão a repetição
     * escreveu só o primeiro dia e a coordenação monta o mês na mão. */
    cobrar('quem foi escalado aparece no dia', depois > escalados,
      `${escalados} linha(s) antes, ${depois} depois — escalou e a lista não mudou`);
    cobrar('a repetição alcança os dias seguintes', depois >= escalados + 2,
      `a cada 2 dias deveria acrescentar vários dias; acrescentou ${depois - escalados}`);
  }
}

const retirar = pg.locator('main.conteudo button').filter({ hasText: /^Retirar$/ });
if (await retirar.count()) {
  await retirar.first().click();
  await pg.waitForTimeout(800);
  cobrar('retirar diz que a linha não é apagada',
    /não é apagada|fica registrada como retirada/i.test(await corpo()));
  /*
   * O MOTIVO É OBRIGATÓRIO SEMPRE (fase 144, decisão da Fundação de 22/09).
   *
   * Até aqui só o plantão JÁ PASSADO exigia, e o ensaio clicava "Retirar" sem
   * escrever nada — agora o botão nasce desabilitado, e a frase diz para quem a
   * explicação serve: a pessoa que foi tirada vai perguntar.
   */
  const botaoRet = pg.locator(`${CAIXA} button`).filter({ hasText: /^Retirar$/ }).first();
  cobrar('e sem motivo escrito o botão de retirar nasce desabilitado',
    await botaoRet.isDisabled(),
    'a decisão de 22/09 foi "sempre exigir motivo", e não só no plantão que já passou');
  cobrar('a folha diz para quem a frase serve',
    /vai perguntar/i.test(await corpo()),
    'quem foi tirado do plantão de sábado pergunta na segunda');
  await pg.locator(`${CAIXA} input#ret-motivo`)
    .fill('Trocou o plantão com a Tainá, a pedido dela.');
  cobrar('com o motivo escrito, retirar libera', !(await botaoRet.isDisabled()));
  await botaoRet.click();
  await pg.waitForTimeout(1400);
  await fechar();
}

/*
 * OS TRÊS AJUSTES DA FASE 123 — *"cada um com a sua cor diferente"*,
 * *"substituir ou deixar a menos"*, e os dois cargos que passaram a montar.
 */
/* A COR na linha, e o nome ao lado dela sempre. */
const linhaComCor = pg.locator('main.conteudo li.linha-ata').first();
cobrar('a linha de cada pessoa na escala carrega a cor dela',
  (await linhaComCor.count()) > 0,
  'a cor existe desde a 0990 e era usada só na ATA');
if (await linhaComCor.count()) {
  cobrar('e o nome continua escrito ao lado da cor',
    (await linhaComCor.innerText()).trim().length > 3,
    'a folha da parede sai em preto e branco — a cor é apoio, nunca a informação');
}

/* SUBSTITUIR num gesto, com "Retirar" continuando ao lado. */
const substituir = pg.locator('main.conteudo button').filter({ hasText: /^Substituir$/ });
cobrar('a escala tem o botão de substituir num gesto',
  (await substituir.count()) > 0,
  'eram dois atos, e entre um e outro o turno ficava vazio na tela');
cobrar('e "Retirar" continua ao lado — *"substituir ou deixar a menos"*',
  (await pg.locator('main.conteudo button').filter({ hasText: /^Retirar$/ }).count()) > 0,
  'uma casa pode passar o turno com uma pessoa a menos, e o sistema não cobra substituto');
if (await substituir.count()) {
  await substituir.first().click();
  await pg.waitForTimeout(800);
  const folhaSub = await corpo();
  cobrar('a folha de substituir diz que a linha de quem sai continua registrada',
    /continua registrada/i.test(folhaSub), folhaSub.slice(0, 200));
  const quemEntra = pg.locator(`${CAIXA} select#sub-quem`);
  cobrar('e traz a equipe para escolher quem entra',
    (await quemEntra.locator('option').count()) > 1);
  const botaoSub = pg.locator(`${CAIXA} button`).filter({ hasText: /^Substituir$/ }).first();
  cobrar('sem escolher quem entra, não substitui', await botaoSub.isDisabled());
  /* E a substituição pede motivo desde a 144, pelo mesmo motivo da retirada:
     "a Joana entrou no lugar" não explica por que a Marta saiu. */
  cobrar('a folha de substituir também pede por que a troca acontece',
    /por que esta troca acontece|escreva por quê/i.test(folhaSub),
    'deixar só a substituição sem a frase faria quem não quer escrever substituir em vez de retirar');
  await pg.locator(`${CAIXA} textarea#sub-motivo`)
    .fill('Consulta médica marcada no mesmo horário; troca combinada com a equipe.');
  const quantasOpcoes = await quemEntra.locator('option').count();
  if (quantasOpcoes > 1) {
    /*
     * A ÚLTIMA opção, e não a primeira — e o motivo é uma recusa legítima.
     *
     * Escolhendo `nth(1)` o ensaio caiu num 409: a primeira pessoa da lista já
     * estava escalada naquele mesmo turno, e o sistema recusou com a frase
     * certa ("esta pessoa já está escalada neste turno"). O defeito era do
     * ensaio, não da tela. A última da lista é a coordenação, que a semeadura
     * nunca põe em plantão nenhum — é a única escolha que não depende do que
     * os blocos anteriores deixaram montado.
     */
    await quemEntra.selectOption(
      await quemEntra.locator('option').nth(quantasOpcoes - 1).getAttribute('value'));
    await botaoSub.click();
    await pg.waitForTimeout(1500);
    const depoisDoClique = await corpo();
    await fechar();
    cobrar('quem entrou aparece com o lugar de quem saiu',
      /entrou no lugar de/i.test(await conteudo()),
      depoisDoClique.replace(/\s+/g, ' ').slice(0, 400));
  }
}

await clicar(/Mês passado/);
const mesPassado = await conteudo();
cobrar('o mês passado abre — é o recorte de quem investiga um evento',
  /Escala de plantão/i.test(mesPassado) && mesPassado.length > 200);
cobrar('o que saiu da escala continua legível no passado',
  /Retirados da escala/i.test(mesPassado) || /ninguém escalado/i.test(mesPassado)
  || await pg.locator('.escala-dia').count() >= 28,
  mesPassado.slice(0, 140));

await clicar(/Folha para a parede/);
const folhaDaParede = await corpo();
cobrar('a folha da parede sai com o cabeçalho da casa',
  /Escala|plantão/i.test(folhaDaParede) && folhaDaParede.length > 200);
await fechar();

/* E o educador vê a escala, mas não a monta: ler quem entra amanhã é de todos;
 * decidir quem entra é da coordenação. */
await trocar('educador');
const escalaDoEducador = (await doMais('escala de plantão')) ? await conteudo() : '';
cobrar('o educador também lê a escala', /Escala de plantão/i.test(escalaDoEducador));
cobrar('mas não tem como escalar ninguém',
  !/Escalar alguém/.test(escalaDoEducador),
  'montar a escala é da coordenação, da técnica ou do Líder Diurno');

/*
 * E OS DOIS CARGOS QUE PASSARAM A MONTAR (fase 123).
 *
 * *"Pela equipe técnica, o coordenador ou o educador líder."* O Líder Diurno é
 * quem descobre às 6h50 que alguém não veio; a técnica é quem remaneja quando
 * a coordenação está em audiência. Sem esta cobrança, a decisão da Fundação
 * viveria só no comentário da migração.
 */
for (const cargo of ['lider_diurno', 'equipe_tecnica']) {
  await trocar(cargo);
  const daEquipe = (await doMais('escala de plantão')) ? await conteudo() : '';
  cobrar(`${cargo} monta a escala, como a Fundação decidiu em 15/09`,
    /Escalar alguém/i.test(daEquipe),
    'os dois leem a escala desde a 0950; montar é o que a fase 123 abriu');
}
cobrar('nenhuma exceção na escala', erros.length === 0, erros[0]);

// ====================================================== 11. A passagem com remédio
console.log('\n🌗 A passagem que lê as doses (fase 72)');
await trocar('educador');
erros.length = 0;
await aba('Passagem');
/*
 * O plantão ABERTO, e não o primeiro da lista.
 *
 * O primeiro cartão é o noturno, já fechado e já com a frase escrita por
 * quem assinou antes — nele a cobrança da frase não aparece, e o ensaio
 * passava sem exercitar nada. A regra que interessa mora no turno de agora.
 */
const cartaoAberto = pg.locator('main.conteudo button.chamadacard')
  .filter({ hasText: 'Aberto' }).first();
cobrar('há um plantão aberto para assinar', (await cartaoAberto.count()) > 0);
await cartaoAberto.click();
await pg.waitForTimeout(1200);
const comRemedios = await conteudo();
cobrar('a passagem lista as doses do turno',
  /Os remédios deste turno/i.test(comRemedios), comRemedios.slice(0, 160));
cobrar('a passagem não oferece marcar tudo de uma vez',
  !/marcar todas|confirmar todas/i.test(comRemedios),
  'dose é confirmada por quem a deu, uma a uma');
const exigeFrase = /ficou sem resposta|ficaram sem resposta/.test(comRemedios);
const assinar = pg.locator('main.conteudo button').filter({ hasText: /Assinar/ }).first();
if (exigeFrase && (await assinar.count())) {
  /* A passagem tem DUAS travas, e é preciso soltar a primeira para ver a
     segunda: sem nenhum dos três campos escritos, o botão já estaria travado
     por outro motivo, e o ensaio provaria a trava errada. */
  await pg.locator('main.conteudo textarea#contrib')
    .fill('Turno tranquilo; acompanhei o almoço e a saída para a escola.');
  await pg.waitForTimeout(400);
  cobrar('sem a frase sobre as doses, a passagem não assina',
    await assinar.isDisabled(),
    'a frase é a única coisa que falta, e a tela precisa dizer isso');
  cobrar('e a tela diz que é a frase que falta, e não outra coisa',
    /é a única coisa que falta/i.test(await conteudo()));
  const campo = pg.locator('main.conteudo textarea#medic');
  if (await campo.count()) {
    await campo.fill('A dose das 22h da Alice foi dada pela Joana, que ficou sem confirmar.');
    await pg.waitForTimeout(400);
    cobrar('escrita a frase, a passagem libera a assinatura',
      !(await assinar.isDisabled()));
    /* E ela precisa FICAR: assinar e a frase não aparecer é o quarto clique. */
    await assinar.click();
    await pg.waitForTimeout(1500);
    cobrar('a frase sobre os remédios fica escrita na passagem assinada',
      /dada pela Joana/.test(await conteudo()),
      'assinou e o que ela escreveu sobre as doses não voltou');
  }
  cobrar('a tela diz que escrever ali não confirma dose nenhuma',
    /não confirma dose nenhuma/i.test(comRemedios));
}
cobrar('nenhuma exceção na passagem', erros.length === 0, erros[0]);

// ====================================================== 12. A ATA da próxima equipe
console.log('\n📓 A ATA que a próxima equipe lê (fase 74)');
await trocar('educador');
erros.length = 0;
cobrar('o educador chega à ATA', await doMais('ATA'));
const ataDoEducador = await conteudo();
cobrar('a ATA oferece o turno anterior',
  /Turno anterior/.test(ataDoEducador), ataDoEducador.slice(0, 140));
await clicar(/Turno anterior/);
const anterior = await conteudo();
cobrar('o turno anterior traz o que foi escrito lá',
  anterior.length > 200 && /Turno anterior/.test(anterior), anterior.slice(0, 140));
cobrar('cada linha da ATA sai com o nome de quem escreveu',
  (await pg.locator('main.conteudo article.linha-ata').count()) > 0,
  'ata sem autor é ata de ninguém');
cobrar('o educador NÃO lê a linha restrita',
  !/só coordenação, técnica e líder/i.test(anterior),
  'a linha restrita apareceu inteira para quem não deve lê-la');
const contagem = /Há \d+ observaç(ão|ões) restrita/i.test(anterior);
cobrar('e o educador sabe que existe algo que não é para ele', contagem,
  'esconder sem dizer que escondeu é o que faz a equipe desconfiar do sistema');

/* O líder lê a mesma ATA — e a linha restrita aparece para ele. */
await trocar('lider_diurno');
await doMais('ATA');
await clicar(/Turno anterior/);
const paraOLider = await conteudo();
cobrar('o líder lê a linha restrita que o educador não vê',
  /só coordenação, técnica e líder/i.test(paraOLider)
    && !/Há \d+ observaç(ão|ões) restrita/i.test(paraOLider),
  'o líder precisa ver o conteúdo, e não a contagem');
cobrar('nenhuma exceção na ATA', erros.length === 0, erros[0]);

// ============================ 13. O retorno da família na passagemNaFase88 e na ATA
/*
 * O CAMINHO INTEIRO, DE PONTA A PONTA (1060/1070).
 *
 * A técnica registra a saída, o educador recebe a criança escrevendo o que ela
 * trouxe, e a passagemNaFase88 e a ATA passam a mostrar isso — que era o pedido do
 * Marcelo: "ecoar, para a equipe seguinte ler sem procurar".
 *
 * Este bloco é o que prova o eco, e é para ele que este ensaio existe: o
 * `tsc` diz que compila, o `ensaio` diz que a tela renderiza, e nenhum dos
 * dois diz que o que foi gravado às 18h aparece na tela que a equipe das 19h
 * abre. No protótipo a lista de convivências começa VAZIA de propósito — quem
 * abre registra a primeira saída —, então o percurso tem de criar o fato antes
 * de poder lê-lo.
 */
console.log('\n🏠 O retorno da família, da chegada até a passagem (fase 88)');
await trocar('equipe_tecnica');
erros.length = 0;

cobrar('a técnica abre o perfil de uma criança', await aba('Acolhidos'));
cobrar('e chega ao perfil', await clicar(/Alice/));
const perfilNaFase88 = await conteudo();
cobrar('o perfil tem o contato de quem aparece pela criança',
  /Vai passar dias com/i.test(perfilNaFase88),
  'a saída nasce no CONTATO: digitar o nome à mão permitiria escrever qualquer um');

cobrar('"Vai passar dias com" abre a folha da saída', await clicar(/Vai passar dias com/i));
const folhaSaidaFase88 = pg.locator('.overlay .sheet');
const registrarSaida = folhaSaidaFase88.locator('button', { hasText: /^Registrar saída$/ });
cobrar('a folha da saída pede quando ela volta', await registrarSaida.count() > 0);
if (await registrarSaida.count()) {
  /* Uma saída que já terminou: o retorno vem logo depois, no mesmo turno, que
     é o caso do fim de semana. As horas são as de Porto Alegre, como a caixa lê (fase 339):
     este código roda no Node, e não no navegador, e o fuso do Node é o da máquina. */
  const agora = new Date();
  const local = (d) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(d).replace(' ', 'T');
  /* Pelos ids, e não por posição: `input[type="text"]` não casa com um input
     SEM atributo type — o campo da finalidade nunca era preenchido, e o ensaio
     não reclamava porque ele é opcional. Posição em formulário é a mesma
     armadilha do `.last()` no menu "Mais". */
  await folhaSaidaFase88.locator('#fs-ini')
    .fill(local(new Date(agora.getTime() - 3 * 3600_000)));
  await folhaSaidaFase88.locator('#fs-ret')
    .fill(local(new Date(agora.getTime() + 3600_000)));
  await folhaSaidaFase88.locator('#fs-fin').fill('Fim de semana com a mãe.');
  await pg.waitForTimeout(300);
  await registrarSaida.click();
  await pg.waitForTimeout(1400);
}
await fechar();

/*
 * O REMÉDIO QUE VAI COM ELA, NA FOLHA DELA (fase 228). A folha para levar dizia
 * sempre "Ana Paula" com "Rosângela", fosse qual fosse a saída, e com outro
 * título que o do sistema de verdade; nenhum ensaio abria esta folha.
 */
cobrar('a técnica volta à lista da casa', await aba('Acolhidos'));
await pg.waitForTimeout(600);
/* O aviso Com a família nasce fechado (fase 377): um toque abre com quem está, o Relato e os Remédios. */
await abrirOAviso('com-a-familia');
/* O Felipe abre o protótipo na casa da mãe, a Gessi: a folha tem de dizer os dois. */
const remediosDoFelipe = pg.locator('main .aviso-que-abre .row').filter({ hasText: /Felipe/ })
  .filter({ hasText: /Gessi/ }).locator('button', { hasText: /Remédios/ }).first();
cobrar('a linha de quem está com a família tem os remédios para levar', (await remediosDoFelipe.count()) > 0);
if (await remediosDoFelipe.count()) {
  await remediosDoFelipe.click();
  await pg.waitForTimeout(900);
  await pg.locator('.overlay button', { hasText: /Folha para levar/ }).first().click();
  await pg.waitForTimeout(900);
  const folhaParaLevar = await pg.locator('.overlay').last().innerText();
  cobrar('a folha para levar diz a criança da saída e quem a recebe',
    /Felipe/.test(folhaParaLevar) && /Gessi/.test(folhaParaLevar)
      && /Responsável no período/i.test(folhaParaLevar) && !/Ana Paula/.test(folhaParaLevar),
    folhaParaLevar.slice(0, 240));
  cobrar('e tem o título da folha do sistema de verdade',
    /Medicação para o período em convivência familiar/i.test(folhaParaLevar));
  /* O Felipe não tem receita em uso: a lista vem das receitas dele, e não de um remédio fixo. */
  cobrar('e os remédios vêm das receitas dele: sem receita, a folha diz que não há',
    /Não há medicação em uso prescrita/i.test(folhaParaLevar) && !/Risperidona/i.test(folhaParaLevar),
    folhaParaLevar.slice(0, 400));
  await fechar();
}

/* Quem recebe é quem está na porta: o educador de plantão. */
await trocar('educador');
/* `trocar` volta para a primeira aba — a lista da casa é outra. */
cobrar('o educador abre a lista da casa', await aba('Acolhidos'));
/*
 * A LINHA DA ALICE, e não "alguém com a família".
 *
 * Desde a fase 89 o protótipo abre com o Felipe fora de casa, para a tarefa de
 * registrar a chegada existir sozinha no roteiro. Cobrar só "Com a família"
 * passaria mesmo que a saída da Alice não tivesse sido gravada — e clicar no
 * PRIMEIRO "Chegou" podia registrar a chegada do Felipe, com o resto do bloco
 * verde lendo o retorno errado.
 */
await abrirOAviso('com-a-familia');
const linhaDaAlice = pg.locator('main .aviso-que-abre .row').filter({ hasText: /Alice/ })
  .filter({ has: pg.locator('button', { hasText: /^Chegou$/ }) }).first();
cobrar('o educador vê a Alice entre quem está com a família',
  /Com a família/i.test(await conteudo()) && (await linhaDaAlice.count()) > 0,
  'ele precisa saber por que a cadeira vai ficar vazia no jantar');
/*
 * O RELATO ABRE NA SAÍDA, e não no retorno (fase 122).
 *
 * *"Quando o jovem sair para a visita em casa, se abre essa pergunta para ser
 * respondida depois."* O botão existe enquanto ela ainda está com a família —
 * é o que permite registrar o telefonema de sábado.
 */
if (await linhaDaAlice.count()) {
  await linhaDaAlice.locator('button', { hasText: /Relato/ }).first().click();
  await pg.waitForTimeout(800);
  const folhaDoRelato = await pg.locator('.overlay .sheet').innerText();
  cobrar('o relato abre enquanto ela ainda está com a família',
    /A volta de Alice/i.test(folhaDoRelato), folhaDoRelato.slice(0, 160));
  cobrar('e a tela diz, antes do campo, que NÃO há prazo nem cobrança',
    /não há prazo e não há cobrança/i.test(folhaDoRelato),
    'era isto que a Fundação corrigiu: um campo que cobra faz perguntar de novo para a criança');
  cobrar('e ensina a escrever o FATO, não o rótulo',
    /voltou agressiva/i.test(folhaDoRelato),
    '§8.14 — o fato pode mudar amanhã, o rótulo atravessa anos de prontuário');
  cobrar('"houve alteração" é opcional, e sai DESMARCADO',
    !(await pg.locator('.overlay .sheet input[type=checkbox]').first().isChecked()),
    'se todo relato avisasse, a equipe aprenderia a ignorar o sino');
  await fechar();
}

let chegouDaAlice = false;
if (await linhaDaAlice.count()) {
  await linhaDaAlice.locator('button', { hasText: /^Chegou$/ }).first().click();
  await pg.waitForTimeout(700);
  chegouDaAlice = true;
}
cobrar('e tem o botão de registrar a chegada DELA', chegouDaAlice);

const folhaChegadaFase88 = pg.locator('.overlay .sheet');
cobrar('a folha da chegada pergunta COMO ela chegou',
  /Como ela chegou/i.test(await folhaChegadaFase88.innerText()));
/* O pedido do Marcelo, em campo próprio: é fato logístico do turno seguinte. */
cobrar('e pergunta o que ela trouxe de casa',
  /Trouxe algo de casa/i.test(await folhaChegadaFase88.innerText()));
await folhaChegadaFase88.locator('#nota-ret').fill('Chegou no horário e foi direto para o quarto.');
await folhaChegadaFase88.locator('#trouxe-ret').fill('Mochila com roupa suja e um frasco de xarope.');
await pg.waitForTimeout(300);
await folhaChegadaFase88.locator('button', { hasText: /^Registrar chegada$/ }).click();
await pg.waitForTimeout(1500);
await fechar();

/* A LEITURA DE VOLTA, que é a fase inteira. */
/*
 * O PLANTÃO DO TURNO DE AGORA — e não o que está "Aberto".
 *
 * A chegada é registrada com a hora do relógio, e o turno dela sai do FUSO DA
 * INSTITUIÇÃO: às 19h38 de Porto Alegre a criança volta no plantão NOTURNO, e
 * o cartão aberto do protótipo é o diurno. A primeira versão deste bloco
 * cobrava o cartão "Aberto" e falhava a partir das 19h — e falhava dizendo
 * "a criança não voltou", que é a acusação errada.
 *
 * É a armadilha 2 dos ensaios em Playwright, escrita no §6: roteiro preso a
 * horário fixo falha em certas horas do dia, e isso NÃO é defeito do sistema.
 * O ensaio calcula o turno como o sistema calcula, e abre o cartão certo.
 */
/* A regra de 25/09 (fase 157): diurno das 08:00 às 20:00, que é o horário da casa
 * do protótipo. Esta cópia ficou em 7h–19h até a fase 173, e só errava entre
 * 07h e 08h e entre 19h e 20h: foi a rodada das 07h37 que a achou. */
const turnoDeAgora = (() => {
  const [h, m] = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date()).split(':').map(Number);
  const minutos = h * 60 + m;
  return minutos >= 8 * 60 && minutos <= 20 * 60 ? 'diurno' : 'noturno';
})();

cobrar('a lista de plantões abre', await aba('Passagem'));
/* O bloco vive DENTRO do plantão: a aba mostra os cartões. */
const cartaoDaFase88 = pg.locator('main.conteudo button.chamadacard')
  .filter({ hasText: new RegExp(`Plantão ${turnoDeAgora}`, 'i') }).first();
cobrar(`há o plantão ${turnoDeAgora}, que é o turno de agora em Porto Alegre`,
  (await cartaoDaFase88.count()) > 0);
await cartaoDaFase88.click();
await pg.waitForTimeout(1300);
const passagemNaFase88 = await conteudo();
cobrar('a passagem mostra quem esteve com a família neste turno',
  /com a família neste turno/i.test(passagemNaFase88), passagemNaFase88.slice(0, 200));
cobrar('e diz que a criança voltou', /voltou neste turno/i.test(passagemNaFase88));
cobrar('com o que ela trouxe de casa escrito',
  /frasco de xarope/i.test(passagemNaFase88),
  'é o que muda o que a casa faz nas próximas duas horas');
cobrar('e com o nome de quem recebeu', /recebida por/i.test(passagemNaFase88));

cobrar('a ATA abre', await doMais('ATA'));
/*
 * A ATA TROCA DE TURNO POR ABA, não por cartão — e abre no diurno.
 *
 * O ensaio cobrava um `button.chamadacard` aqui, como na Passagem, e não achava
 * nada: ficava no turno diurno, onde a criança SAIU, e reclamava que o retorno
 * não aparecia. O bloco estava lá o tempo todo, no turno certo.
 */
cobrar(`a ATA oferece o turno ${turnoDeAgora}`,
  await clicar(new RegExp(`Turno ${turnoDeAgora}`, 'i')));
const ataNaFase88 = await conteudo();
cobrar('a ATA mostra o MESMO retorno, da mesma fonte',
  /Acolhido em experiência familiar/i.test(ataNaFase88) && /frasco de xarope/i.test(ataNaFase88),
  'duas consultas quase iguais divergiriam no primeiro ajuste');
/* E o turno em que ela SAIU diz "saiu", não "voltou": é o mesmo componente
   contando duas metades da mesma história, uma em cada turno. */
const outroTurno = turnoDeAgora === 'diurno' ? 'noturno' : 'diurno';
if (await clicar(new RegExp(`Turno ${outroTurno}`, 'i'))) {
  const naOutra = await conteudo();
  cobrar('e o turno em que ela saiu conta a outra metade',
    !/experiência familiar/i.test(naOutra) || /saiu neste turno|está com a família/i.test(naOutra),
    'o mesmo bloco não pode dizer "voltou" no turno em que ela ainda estava fora');
}
cobrar('nenhuma exceção no caminho do retorno', erros.length === 0, erros[0]);

// ====================================== 14. A prévia dos anexos (fase 107)
/*
 * O BOTÃO DE OLHO PRECISA ABRIR UMA IMAGEM, E NÃO UM NOME DE ARQUIVO.
 *
 * Este bloco existe por causa da §6.19: a fase 107 pôs prévia em quatro
 * lugares, e três deles só aparecem depois de um clique, dentro de uma folha.
 * O `ensaio` percorre telas e o `ensaio:acessibilidade` mede cor — nenhum dos
 * dois abriria estas caixas, e a entrega poderia nascer quebrada com tudo
 * verde ao lado, que foi o que aconteceu nas fases 87, 89 e 92.
 *
 * A cobrança é pelo CONTEÚDO: procura a `img` da prévia, e não o botão. Botão
 * que abre uma caixa vazia passaria numa cobrança de porta.
 */
console.log('\n👁 A prévia dos anexos');
await trocar('equipe_tecnica');
erros.length = 0;
await aba('Acolhidos');
await clicar(/Alice/);

cobrar('a foto de identificação tem botão de olho', await clicar(/Ver a foto/));
cobrar('e o olho abre a IMAGEM, não o nome do arquivo',
  (await pg.locator('.overlay img.previa-img, .overlay.foto-ampliada img').count()) > 0,
  'um retângulo cinza escrito "foto.png" não deixa ninguém conferir se é a criança certa');
await fechar();

/* O contato PELO NOME, e não o primeiro da lista: dois contatos oferecem o
 * mesmo botão, e só a madrinha tem foto guardada — a genitora existe
 * justamente para a folha da guarita mostrar os espaços em branco. Um ensaio
 * que clica no `.first()` mede outra coisa e reprova uma tela certa. */
await pg.getByRole('tab', { name: 'Família e visitas' }).click().catch(() => {});
await pg.waitForTimeout(500);
const cartaoDaMadrinha = pg.locator('main.conteudo .card').filter({ hasText: /Simoni/ });
const portaria = cartaoDaMadrinha.locator('button').filter({ hasText: /Portaria/ });
const achouPortaria = (await portaria.count()) > 0;
cobrar('o contato com foto abre a folha da portaria', achouPortaria);
if (achouPortaria) {
  await portaria.first().click();
  await pg.waitForTimeout(900);
  const olho = pg.locator('.overlay button.olho');
  const temOlho = (await olho.count()) > 0;
  cobrar('a foto 3×4 já guardada tem botão de olho', temOlho,
    'até a fase 107 o protótipo dizia "já tem foto cadastrada" e não deixava ver qual');
  if (temOlho) {
    await olho.first().click();
    await pg.waitForTimeout(900);
    cobrar('e ela abre — o servidor de mentira guarda a foto, como o de verdade',
      (await pg.locator('.overlay img.previa-img').count()) > 0,
      'servidor de mentira que responde PIOR que o servidor esconde um sistema que existe (§6.14)');
    await fechar();
    await portaria.first().click();
    await pg.waitForTimeout(700);
  }

  /*
   * O DIA E A HORA DA VISITA (1500).
   *
   * A folha da guarita dizia QUEM podia entrar e não dizia QUANDO — e assim ela
   * transferia para o porteiro uma decisão que é da casa. Aqui se cobra a porta e
   * os DOIS sentidos da recusa: autorizar sem horário é barrado, e retirar sem
   * motivo também. As duas recusas existem para quem está no portão.
   */
  const folhaVisita = await corpo();
  cobrar('a folha de autorizar tem os dias da semana',
    /Quando pode vir/.test(folhaVisita) && /sáb/.test(folhaVisita));
  cobrar('e a faixa de horário', /Das/.test(folhaVisita));
  cobrar('a madrinha já tem o horário combinado, e ele vem preenchido',
    (await pg.locator('.overlay input#vis-de').inputValue()) !== '',
    'reautorizar alguém não pode pedir à técnica que digite de novo o que ela já combinou');
}
await fechar();

/*
 * E A RETIRADA PEDE MOTIVO — no contato que TEM autorização para perder.
 */
const cartaoDaGenitora = pg.locator('main.conteudo .card').filter({ hasText: /Rosângela/ });
const portariaDela = cartaoDaGenitora.locator('button').filter({ hasText: /Portaria/ });
if (await portariaDela.count()) {
  await portariaDela.first().click();
  await pg.waitForTimeout(800);
  cobrar('o cartão mostra quando a genitora pode vir',
    /dom/.test(await conteudo()) || /09:00/.test(await corpo()));
  /*
   * O HISTÓRICO DA FOLHA, e ele é cobrado AQUI e não no cartão da madrinha.
   *
   * Eu cobrei primeiro na madrinha, e o ensaio reprovou com razão: o histórico
   * dela está vazio. O semeado é o da genitora — autorizada, suspensa pela Vara,
   * liberada de novo —, e é aqui que a propriedade que importa se vê: a linha da
   * suspensão continua lá depois da liberação.
   */
  const folhaDela = await corpo();
  cobrar('o histórico da folha aparece sem precisar de botão',
    /O que já aconteceu com esta autorização/.test(folhaDela));
  cobrar('e a retirada antiga continua lá depois de a visita ser liberada de novo',
    /Saiu da folha/.test(folhaDela) && /Vara suspendeu/.test(folhaDela),
    'nada se sobrescreve: a linha da suspensão é a que explica a história');
  /* Desmarca "Autorizado a visitar": o campo do motivo tem de aparecer. */
  const marca = pg.locator('.overlay input[type="checkbox"]').first();
  await marca.uncheck();
  await pg.waitForTimeout(400);
  cobrar('desmarcar a autorização abre o campo do motivo',
    /sai da folha da portaria/.test(await corpo()),
    'sem ele a família ouve "não está na folha" e ninguém sabe por quê');
  await clicar(/^Salvar$/, '.overlay');
  await pg.waitForTimeout(900);
  cobrar('e salvar sem motivo é recusado, com a frase do portão',
    /por que este contato sai da folha/i.test(await corpo()));
  await pg.locator('.overlay textarea#vis-motivo')
    .fill('A Vara suspendeu as visitas até a próxima audiência.');
  await clicar(/^Salvar$/, '.overlay');
  await pg.waitForTimeout(1100);
  cobrar('com o motivo escrito, a retirada é registrada',
    /motivo registrado/i.test(await corpo()) || !/sai da folha da portaria/.test(await corpo()));
}
await fechar();
/*
 * E OS TRÊS QUE ERAM SÓ REFERÊNCIA (fase 108).
 *
 * A cobrança aqui é dupla: que a tela diga QUAL DAS DUAS formas é antes do
 * clique — a pílula "no sistema" / "no Drive" —, e que o olho abra mesmo uma
 * imagem quando o papel está guardado. O servidor de mentira traz um de cada,
 * nas duas formas, porque bloco que só existe com dado nasce invisível (§6.19).
 */
await fechar();
if (await doMais('Ocorrências')) {
  const cartaoComAnexo = pg.locator('main.conteudo .card')
    .filter({ hasText: /\banexos?\b/i }).first();
  if (await cartaoComAnexo.count()) {
    await cartaoComAnexo.locator('button').filter({ hasText: /Abrir detalhes/ }).first().click();
    await pg.waitForTimeout(900);
    const texto = await conteudo();
    cobrar('a lista de anexos diz onde o documento está, antes do clique',
      /no sistema/i.test(texto) && /no Drive/i.test(texto),
      'as duas formas convivem, e a pílula é o que separa uma da outra');
    const olho = pg.locator('main.conteudo button.olho').filter({ hasText: /Abrir/ }).first();
    if (await olho.count()) {
      await olho.click();
      await pg.waitForTimeout(900);
      cobrar('o anexo guardado no sistema ABRE — não devolve um caminho de pasta',
        (await pg.locator('.overlay img.previa-img, .overlay .pdf-paginas, .overlay iframe.previa-quadro').count()) > 0,
        'era isto que a tela dizia não fazer: "o sistema não abre o arquivo"');
      await fechar();
    }
  }
}

/*
 * QUEM LÊ A FALA ESPONTÂNEA DA CRIANÇA (fase 144, decisão da Fundação de 22/09).
 *
 * A conferência de 22/09 levou à Fundação uma assimetria real: o RELATO restrito
 * inclui o Líder Diurno desde a 0730, e o BLOCO PROTEGIDO da ocorrência não
 * incluía. Ela respondeu: incluir. Aqui se cobram os DOIS lados — porque uma
 * regra de acesso só está certa quando o que ela fecha também está fechado.
 *
 * *E o protótipo não tinha o que mostrar: as duas ocorrências semeadas nasciam
 * sem bloco protegido, então a regra mais cuidadosa do sistema não aparecia no
 * único arquivo que o Marcelo abre (§6.19).*
 */
await fechar();
await trocar('lider_diurno');
erros.length = 0;
if (await doMais('Ocorrências')) {
  const restrita = pg.locator('main.conteudo .card')
    .filter({ hasText: /Violência ou suspeita/i }).first();
  cobrar('a ocorrência com bloco protegido aparece na lista',
    (await restrita.count()) > 0,
    'sem ela semeada, a regra de quem lê a fala da criança não se demonstra');
  if (await restrita.count()) {
    await restrita.locator('button').filter({ hasText: /Abrir detalhes/ }).first().click();
    await pg.waitForTimeout(900);
    cobrar('o Líder Diurno lê a fala espontânea — entrou em 22/09',
      /não quero ir pra casa da tia/i.test(await conteudo()),
      'a regra do relato restrito já o incluía; a da ocorrência protegida, não');
  }
}
cobrar('nenhuma exceção na leitura do Líder Diurno', erros.length === 0, erros[0]);

await fechar();
await trocar('educador');
erros.length = 0;
if (await doMais('Ocorrências')) {
  const restrita = pg.locator('main.conteudo .card')
    .filter({ hasText: /Violência ou suspeita/i }).first();
  if (await restrita.count()) {
    await restrita.locator('button').filter({ hasText: /Abrir detalhes/ }).first().click();
    await pg.waitForTimeout(900);
    const oQueEleVe = await conteudo();
    cobrar('o educador do plantão NÃO lê a fala espontânea',
      !/não quero ir pra casa da tia/i.test(oQueEleVe),
      'o educador ficou fora de propósito — a decisão de 22/09 nomeou três cargos');
    cobrar('e a tela diz a quem ele pode pedir, em vez de só omitir',
      /Líder Diurno/i.test(oQueEleVe),
      'a frase nomeava dois cargos e envelheceu na 144');
  }
}
cobrar('nenhuma exceção na leitura do educador', erros.length === 0, erros[0]);

/*
 * O PEDIDO PARA LER A OBSERVAÇÃO RESTRITA (1540, decisão da Fundação de 22/09).
 *
 * *"Todos leem a ata coletiva, seja manhã ou noite […] menos as restritas, que
 * são apenas para quem tem autorização. A pessoa pode solicitar ler alguma coisa,
 * e cabe à equipe deixar ou não."*
 *
 * O percurso cobra o caminho inteiro e nos DOIS sentidos, porque metade desta
 * regra é o que ela NÃO abre: o educador pede, a coordenação decide, e a porta de
 * pedir fica colada na frase que diz que existe algo que ele não lê.
 */
await fechar();
erros.length = 0;
if ((await aba('ATA')) || (await doMais('ATA'))) {
  await pg.waitForTimeout(900);
  /*
   * O TURNO NOTURNO, e não o que a tela escolhe sozinha.
   *
   * A linha restrita semeada é da ATA da NOITE — é onde ela faz sentido: a
   * observação que a coordenação guarda é sobre a visita remarcada pela Vara. A
   * tela abre no plantão aberto, que é o diurno, e ali não há linha restrita
   * nenhuma; cobrar sem trocar de turno mediria uma ATA sem o que a fase trata.
   */
  const noturno = pg.locator('main.conteudo [role="tab"]').filter({ hasText: /Turno noturno/ });
  if (await noturno.count()) { await noturno.first().click(); await pg.waitForTimeout(1100); }
  const ataDoEducador = await conteudo();
  cobrar('a ATA diz quantas observações restritas existem, sem o conteúdo',
    /observaç(ão|ões) restrita/i.test(ataDoEducador),
    'quem não lê o texto precisa saber que ele existe, senão conclui que não existe');
  const pedir = pg.locator('main.conteudo button').filter({ hasText: /Pedir para ler/ });
  cobrar('e traz a porta de pedir, colada nessa frase', (await pedir.count()) > 0,
    'botão longe do lugar onde a falta aparece é botão que não existe');
  if (await pedir.count()) {
    await pedir.first().click();
    await pg.waitForTimeout(700);
    const folha = await corpo();
    cobrar('a folha do pedido diz para que a frase serve',
      /quem decide lê esta frase/i.test(folha));
    const botaoPedir = pg.locator('.overlay button').filter({ hasText: /^Pedir$/ }).first();
    cobrar('e sem motivo o botão nasce desabilitado', await botaoPedir.isDisabled());
    await pg.locator('.overlay textarea#mot-txt')
      .fill('Preciso saber como a criança passou a noite antes do café.');
    cobrar('com o motivo escrito, pedir libera', !(await botaoPedir.isDisabled()));
    await botaoPedir.click();
    await pg.waitForTimeout(1200);
    cobrar('o pedido fica esperando resposta, e a tela diz isso',
      /esperando resposta/i.test(await conteudo()),
      'um pedido que some é um pedido que se refaz');
  }
}
cobrar('nenhuma exceção no pedido do educador', erros.length === 0, erros[0]);

/* E A COORDENAÇÃO DECIDE — é o outro lado, e é onde a fila tem de aparecer. */
await fechar();
await trocar('coordenador');
erros.length = 0;
if ((await aba('ATA')) || (await doMais('ATA'))) {
  await pg.waitForTimeout(900);
  const fila = await conteudo();
  cobrar('a fila de pedidos aparece para quem decide, no topo da aba da casa',
    /Pedidos para ler observação restrita/i.test(fila),
    'pedido esperando numa aba que ninguém visita é pedido que morre');
  cobrar('e ela mostra o motivo escrito por quem pediu',
    /passou a noite/i.test(fila) || /dose das 9h/i.test(fila));
  const liberar = pg.locator('main.conteudo button').filter({ hasText: /^Liberar$/ });
  cobrar('a fila oferece liberar e negar', (await liberar.count()) > 0
    && (await pg.locator('main.conteudo button').filter({ hasText: /^Negar$/ }).count()) > 0);
  if (await liberar.count()) {
    await liberar.first().click();
    await pg.waitForTimeout(700);
    cobrar('liberar pede motivo, e diz por quem a frase responde',
      /vai perguntar pela criança/i.test(await corpo()));
    await pg.locator('.overlay textarea#mot-txt')
      .fill('A observação é sobre o sono, e quem dá a dose precisa dela.');
    await pg.locator('.overlay button').filter({ hasText: /^Liberar$/ }).first().click();
    await pg.waitForTimeout(1200);
    cobrar('liberado, a tela diz que a liberação é DESTA ATA e é retirável',
      /desta ata/i.test(await conteudo()) || /retirar a liberação/i.test(await conteudo()));
    cobrar('e a liberação viva aparece para poder ser retirada',
      /Leituras liberadas agora/i.test(await conteudo()),
      'liberação que não se retira é ampliação permanente de acesso pela porta dos fundos');
  }
}
cobrar('nenhuma exceção na decisão da coordenação', erros.length === 0, erros[0]);
await fechar();
await fechar();

/* A NOTA FISCAL, na Enfermagem. Nada de `if` que pula em silêncio: uma
   cobrança que só roda quando encontra a porta é uma cobrança desligada que
   ninguém desligou (§6.19). Se a porta não estiver lá, isto REPROVA. */
await fechar();
await trocar('enfermagem');
erros.length = 0;
cobrar('a Saúde abre para a Enfermagem', await doMais('Saúde'));
cobrar('a aba Compras existe', await clicar(/^Compras$/));
const verNota = pg.locator('main.conteudo button.olho').filter({ hasText: /nota/i }).first();
cobrar('a compra com papel guardado tem botão de olho',
  (await verNota.count()) > 0,
  '"com nota" passou a querer dizer que HÁ nota, e não que alguém digitou algo no campo');
if (await verNota.count()) {
  await verNota.click();
  await pg.waitForTimeout(900);
  cobrar('e a nota fiscal abre na tela',
    (await pg.locator('.overlay img.previa-img, .overlay .pdf-paginas, .overlay iframe.previa-quadro').count()) > 0);
  await fechar();
}
/* O MOVIMENTO DO ARMÁRIO (fase 109) — a caixa que ninguém podia abrir.
   A cobrança é pelo CONTEÚDO: procura a conferência que não fechou, que é o
   caso que fez esta tela existir. */
await fechar();
cobrar('a aba Estoque existe', await clicar(/^Estoque$/));
const verMovimento = pg.locator('main.conteudo button.olho')
  .filter({ hasText: /movimento/i }).first();
cobrar('cada item do armário oferece o movimento', (await verMovimento.count()) > 0,
  'a tabela era escrita por três lugares e lida por nenhum desde a migração 0200');
if (await verMovimento.count()) {
  await verMovimento.click();
  await pg.waitForTimeout(900);
  const folha = await pg.locator('.overlay .sheet').innerText();
  cobrar('e o movimento conta a história: o que entrou, e o que saiu',
    /Chegou remédio/i.test(folha) && /Dose administrada/i.test(folha),
    'o histórico mostrava caixas chegando e nenhuma saindo — era esse o defeito');
  /* O nome de alguém da equipe (até a 277 se achava pela palavra fictícia). */
  cobrar('cada linha do movimento tem o nome de quem a fez',
    /Clara Bittencourt|Carla Menezes|Cátia Rezende|Tatiane Moraes|Sara Barcelos|Paula Antunes|Lúcia Amaral|Tainá Souza|Joana Lima|Mário Silva/.test(folha));
  await fechar();
}

/* E A AUDITORIA, na coordenação (fase 112). Ela era escrita por todo serviço
   e não tinha rota que a lesse — a maior das pontas soltas da varredura. */
await fechar();
await trocar('coordenador');
erros.length = 0;
await aba('Acolhidos');
await clicar(/Alice/);
const perfilCoord = await conteudo();
cobrar('a coordenação vê o rastro do registro da criança',
  /Quem mexeu no registro/i.test(perfilCoord),
  'a §7 promete "Auditoria (leitura)" à coordenação na própria casa');
cobrar('e o rastro abre', await clicar(/Ver o rastro/));
const rastro = await conteudo();
cobrar('com o nome de quem agiu e a FINALIDADE declarada',
  /Finalidade declarada/i.test(rastro) && /Clara Bittencourt|Carla Menezes|Cátia Rezende|Tatiane Moraes|Sara Barcelos|Paula Antunes|Lúcia Amaral|Tainá Souza|Joana Lima|Mário Silva/.test(rastro),
  'a finalidade é a razão de metade destas linhas existirem');
/*
 * O TRABALHO DA EQUIPE (fase 117).
 *
 * A Fundação pediu em 15/09; a fase 112 tinha recusado, e a recusa dizia que,
 * se ela pedisse, viraria outro caminho **com finalidade escrita e registro da
 * própria consulta**. As cobranças abaixo são as três condições, na tela.
 */
/* A folha do rastro ficou aberta no passo anterior; sem fechá-la, o clique em
 * "Mais" acontece por baixo dela e o percurso segue na tela errada. */
await fechar();
await doMais('trabalho da equipe');
await pg.waitForTimeout(700);
const trabalhoVazio = await conteudo();
cobrar('a coordenação alcança o trabalho da equipe',
  /trabalho da equipe/i.test(trabalhoVazio),
  'a §7 passou a prometer isto a três cargos');
cobrar('e a tela diz, antes de tudo, que não soma por pessoa',
  /sem somar por pessoa/i.test(trabalhoVazio),
  'um total ao lado de um nome é uma avaliação que ninguém assinou');
/* Abrir sem finalidade tem de ser recusado NA TELA, e não só no servidor: a
 * recusa que só aparece depois do clique ensina que o campo é decorativo. A
 * pessoa é escolhida ANTES, senão a recusa que volta é a outra. */
const alvo = pg.locator('#tr-alvo');
if (await alvo.count()) await alvo.selectOption({ index: 1 });
await clicar(/Abrir o período/);
const semFinalidade = await conteudo();
cobrar('abrir sem escrever a finalidade é recusado',
  /finalidade/i.test(semFinalidade), semFinalidade.slice(0, 200));
const motivo = pg.locator('#tr-fim');
if (await motivo.count()) await motivo.fill('Apuração do episódio da noite de ontem.');
await clicar(/Abrir o período/);
await pg.waitForTimeout(900);
const trabalho = await conteudo();
cobrar('com a finalidade escrita, o período abre e mostra o que foi feito',
  /Chamada aberta|ATA|Dose confirmada|Pedido à cozinha/i.test(trabalho),
  trabalho.slice(0, 200));
cobrar('cada linha tem o nome de quem fez, e a hora',
  /Clara Bittencourt|Carla Menezes|Cátia Rezende|Tatiane Moraes|Sara Barcelos|Paula Antunes|Lúcia Amaral|Tainá Souza|Joana Lima|Mário Silva/.test(trabalho) && /\d{2}:\d{2}/.test(trabalho),
  trabalho.slice(0, 200));
cobrar('e NENHUM total aparece — nem registros, nem plantões, nem média',
  !/\b\d+\s*(registros|plantões|a[çc][õo]es|doses no per[íi]odo)\b/i.test(trabalho),
  'a tela responde "o que foi feito", e não "quem fez mais"');
await aba('Acolhidos');
await clicar(/Alice/);
const perfilDeNovo = await conteudo();
cobrar('e a auditoria da CRIANÇA continua no lugar, sem filtro por pessoa da equipe',
  /Quem mexeu no registro/i.test(perfilDeNovo),
  'a recusa da fase 112 fica de pé: o outro caminho é outro, e não um filtro nesta tela');
await clicar(/Ver o rastro/);
const rastroDeNovo = await conteudo();
cobrar('e sem contar nada — nem acessos, nem aberturas por pessoa',
  !/\b\d+\s*(acessos|aberturas|vezes)\b/i.test(rastroDeNovo),
  'um total ao lado de um nome é uma avaliação que ninguém assinou');

/*
 * E EM PORTUGUÊS (fase 115).
 *
 * O mapa de rótulos da fase 112 cobria treze das 170 ações que o sistema
 * grava: o resto chegava aqui como o código cru, em inglês. A cobrança é pela
 * FORMA — se sobrar um `algo.algo_assim` na tela, é rótulo que faltou.
 */
cobrar('e em português: nenhuma linha mostra o código cru da ação',
  /* O nome de arquivo (cartao_sus.jpg) não é código de ação: desde a 305 a linha do perfil mostra os
     arquivos dos documentos, e eles saem antes da conferência. */
  !/\b[a-z][a-z_]{2,}\.[a-z_]{3,}\b/.test(rastroDeNovo.replace(/\S+@\S+/g, '')
    .replace(/\S+\.(jpe?g|png|pdf|heic|heif|docx?|webp)\b/gi, '')),
  rastroDeNovo.slice(0, 200));
cobrar('inclusive a leitura excepcional, que o BANCO escreve e não o serviço',
  /Leitura excepcional de relato/.test(rastroDeNovo),
  'as 25 ações mais sensíveis saem de dentro de funções SECURITY DEFINER');

/*
 * ====================================================== O PERÍODO DA CASA
 *
 * Fase 121, resposta da Fundação em 15/09: *"acompanhamento semanal é um bom
 * caminho: ver como foi a casa toda aquela semana, tipo uma ata geral de toda
 * semana"*, com o período livre — *"um dia, dois, três, uma semana, um mês,
 * seis meses"*.
 *
 * As cobranças são as decisões do relatório, na tela: o período é de fato
 * livre, a parte boa vem primeiro, a criança não é contada, e o texto de
 * acesso restrito não aparece.
 */
await fechar();
await doMais('período da casa');
await pg.waitForTimeout(900);
const oPeriodo = await conteudo();
cobrar('a coordenação alcança o período da casa',
  /per[íi]odo da casa/i.test(oPeriodo),
  'é o relatório que ele descreveu como "uma ata geral de toda semana"');
cobrar('e os atalhos de período estão lá — de um dia a seis meses',
  /Hoje/.test(oPeriodo) && /7 dias/.test(oPeriodo) && /6 meses/.test(oPeriodo),
  'o período livre foi o pedido, com estas palavras');

/* A PARTE BOA VEM PRIMEIRO. É a frase dele — *"as observações que os
 * educadores botam têm que ser ponderadas para ser trazido coisas boas e
 * negativas"* —, e a ordem da tela é o que a cumpre. */
const iConquistas = oPeriodo.toLowerCase().indexOf('conquistas');
const iOcorrencias = oPeriodo.toLowerCase().indexOf('ocorrências');
cobrar('as conquistas vêm ANTES das ocorrências',
  iConquistas >= 0 && iOcorrencias >= 0 && iConquistas < iOcorrencias,
  'um resumo que abre pela lista de falhas ensina a equipe a ler a semana assim');
cobrar('e as memórias da criança estão no relatório da casa',
  /Mem[óo]rias/i.test(oPeriodo),
  'a parte boa não é um apêndice: ela é metade do que ele pediu');

/* QUEM NÃO ESTÁ COMENDO O QUÊ — com a frase ao lado, e sem número nenhum. */
cobrar('"quem não está comendo o quê" aparece, com o que foi escrito ao lado',
  /Refei[çc][õo]es com exce[çc][ãa]o/i.test(oPeriodo) && /dor de barriga/i.test(oPeriodo),
  '"recusou" três vezes sem a frase viraria um traço da criança');
/* A cobrança é pela FORMA do que seria uma contagem, e não pela vizinhança
 * do nome: a primeira versão procurava "nome seguido de número" e acusava a
 * própria DATA que vem ao lado do nome em cada linha. Três linhas embaixo de
 * um nome são três fatos; "3 recusas" é uma ficha. */
cobrar('e nenhuma contagem por criança — nem "vezes", nem "recusas"',
  !/\b\d+\s*(vezes|recusas|exce[çc][õo]es de|faltas)\b/i.test(oPeriodo),
  'o que a seção mostra é o que foi escrito, e não quantas vezes aconteceu');

/* O QUE NÃO SAI. A ocorrência de acesso restrito entra como contagem, e a
 * ressalva manda o leitor à tela certa. */
cobrar('a ressalva diz o que NÃO está escrito aqui, e onde se lê',
  /aus[êe]ncia de registro n[ãa]o significa aus[êe]ncia/i.test(oPeriodo),
  'quem lê de fora conclui o contrário se ninguém escrever');
cobrar('o par de doses aparece com o período anterior, e não como porcentagem',
  /contra \d+ em \d{2}\/\d{2}/.test(oPeriodo),
  '"aumento de medicamentos" foi o pedido; a conta é de quem lê');

/* E a folha, que é o que sai da casa. */
await clicar(/Ver a folha antes de baixar/);
await pg.waitForTimeout(700);
const folhaDoPeriodo = await conteudo();
cobrar('a folha do período abre em pré-visualização',
  /Pr[ée]-visualiza[çc][ãa]o/i.test(folhaDoPeriodo),
  folhaDoPeriodo.slice(0, 200));
cobrar('e ela carrega a ressalva, e não só a tabela',
  /aus[êe]ncia de acontecimentos ou de trabalho|n[ãa]o s[ãa]o somados por acolhido/i.test(folhaDoPeriodo),
  'a folha circula sem ninguém por perto para explicar o contexto');
await fechar();


/*
 * ====================================================== A visão do Gestor Geral
 *
 * Decisão da Fundação em 15/09: *"o gestor vê tudo o que ele quiser, em uma
 * visão apenas contagens e métricas, na visão total ele vê tudo."* A fase 117
 * o tinha deixado de fora, e a ausência estava escrita como decisão minha.
 *
 * O que estas cobranças guardam não é que a tela existe — é o que ficou de
 * fora dela: a ordem por NOME e o aviso ANTES do número.
 */
console.log('\n🏛️ Gestor Geral — o painel e as contagens');
await trocar('gestor_geral');
erros.length = 0;

/*
 * O PAINEL DAS OITO CASAS (fase 120) — a tela INICIAL dele.
 *
 * Ele pediu isto com todas as letras: *"como o dia a dia é controlado pelos
 * coordenadores, ele não vai querer que a tela inicial dele seja essa de
 * controle total."* A primeira cobrança é justamente essa: o que aparece sem
 * ninguém tocar em nada.
 */
const inicial = await conteudo();
cobrar('o Gestor Geral ABRE no painel, e não na linha do dia',
  /oito casas, em números/i.test(inicial),
  inicial.slice(0, 160));
cobrar('e o painel abre pelo que a INSTITUIÇÃO fez, antes das casas',
  inicial.toLowerCase().indexOf('o que o pão dos pobres fez') >= 0
  && inicial.toLowerCase().indexOf('o que o pão dos pobres fez')
     < inicial.toLowerCase().indexOf('casa a casa'),
  'a pergunta é "o que o Pão dos Pobres fez", e comparar casas é o segundo olhar');
cobrar('o gasto vem com a ressalva colada, e não em nota de rodapé',
  /sem valor lançado/i.test(inicial) && /MAIOR do que este número/i.test(inicial),
  'um total incompleto num relatório de prestação de contas é pior que nenhum');
/*
 * A FRASE E AS CAIXAS DO CONCEITO (fase 139) — terceira versão desta cobrança.
 *
 * Ela já disse "não existe campo de nota, boletim ou conceito" (verdade até a
 * 137), depois "o conceito existe e o painel não o conta" (verdade até a 139).
 * Agora o painel conta. **Cobrança que não muda com o sistema guarda uma
 * mentira**, e é por isso que ela é reescrita junto.
 */
cobrar('a tela diz que o que ela conta é o CONCEITO do bimestre escrito pela equipe',
  /conta o conceito do bimestre/i.test(inicial),
  'estimar "boas notas" a partir de texto livre continuaria sendo inventar um número');
cobrar('o painel tem a caixa de quem está acompanhando o ano',
  /Acompanhando o ano/i.test(inicial),
  'é a caixa que ele pediu em 09/09, e ela passou a ter de onde sair');
cobrar('e a caixa de quem NÃO está — a que faz a casa agir',
  /pede providência/i.test(inicial),
  'painel que mostra só quem vai bem ensina a olhar para o lado bom');
cobrar('e diz que o conceito conta pelo BIMESTRE, não pela data de digitação',
  /bimestre a que se refere, mesmo lançado depois/i.test(inicial),
  'o retorno atrasado da escola é o caso comum, e ele não pode cair no bimestre errado');
cobrar('e diz que a ordem é o código da casa, nunca o resultado',
  /nunca por resultado/i.test(inicial),
  'ordenar por número é a classificação pronta');
/* O gráfico existe, e cada barra traz o NÚMERO por extenso: quem não enxerga a
 * barra lê a lista, e num celular não há "passar o mouse". */
const barras = await pg.locator('main.conteudo figure.gr svg rect.gr-barra').count();
cobrar('as oito casas viram barras, uma por casa', barras >= 8, `vieram ${barras}`);
cobrar('e a tabela inteira continua na tela, dobrada',
  await pg.locator('main.conteudo details.dobra').count() > 0,
  'o gráfico é o ponto; a tabela é o que se copia para o relatório');
cobrar('nenhuma exceção no painel', erros.length === 0, erros[0]);
erros.length = 0;
await doMais('trabalho da equipe');
await pg.waitForTimeout(700);
const gestorTrabalho = await conteudo();
cobrar('o Gestor Geral alcança o trabalho da equipe',
  /trabalho da equipe/i.test(gestorTrabalho),
  'a fase 117 o deixava de fora; a Fundação decidiu o contrário em 15/09');
cobrar('e tem a aba de CONTAGENS, que os outros cargos não têm',
  /Contagens/.test(gestorTrabalho), gestorTrabalho.slice(0, 200));
await clicar(/^Contagens$/);
const motivoG = pg.locator('#tr-fim');
if (await motivoG.count()) await motivoG.fill('Preparação da reunião mensal com a diretoria.');
await clicar(/Contar o período/);
await pg.waitForTimeout(900);
const contagens = await conteudo();
cobrar('as contagens abrem, por unidade, setor, pessoa e tipo de registro',
  /Por unidade/i.test(contagens) && /Por pessoa/i.test(contagens)
  && /Por tipo de registro/i.test(contagens), contagens.slice(0, 250));
/* Minúsculas dos dois lados: `text-transform: uppercase` no CSS faz o
 * `eyebrow` voltar como "POR UNIDADE", e comparar posição de texto sensível a
 * caixa reprova uma tela certa — é a armadilha anotada no `ensaio.mjs`. */
const min = contagens.toLowerCase();
cobrar('e o aviso vem ANTES do número, não em nota de rodapé',
  min.indexOf('contam registros') >= 0
  && min.indexOf('contam registros') < min.indexOf('por unidade'),
  'é a razão de a tela não existir antes da decisão, e ela não deixou de valer');
cobrar('a tela diz que nenhuma contagem é por criança',
  /Nenhuma contagem aqui é por criança/i.test(contagens),
  'a regra 3 protege quem é cuidado, e não foi o que a Fundação revisou');
/* A ordem é a regra: por NOME, nunca por total. Uma lista ordenada por número
 * JÁ É a classificação, e ela apareceria sem ninguém ter decidido fazê-la. */
/* As linhas que são só o nome de alguém (até a 277 se achavam pela marca fictícia). */
const CARGOS_NA_TELA = /^(Líder Diurno|Líder Noturno|Coordenação|Equipe técnica|Enfermagem|Educador social|Portaria|Gestor Geral|Subgerente)$/;
const nomesNaTela = [...contagens.matchAll(/^([A-ZÁÉÍÓÚÂÊÔ][a-zà-ú]+(?: (?:d[aeo]s? )?[A-ZÁÉÍÓÚÂÊÔ][a-zà-ú]+)+)$/gm)].map((x) => x[1]).filter((n) => !CARGOS_NA_TELA.test(n));
cobrar('e a ordem é por nome, nunca por total',
  nomesNaTela.length === 0
  || JSON.stringify(nomesNaTela) === JSON.stringify([...nomesNaTela].sort((a, b) => a.localeCompare(b))),
  `veio ${JSON.stringify(nomesNaTela)}`);
cobrar('nenhuma exceção na visão do Gestor Geral', erros.length === 0, erros[0]);


/*
 * ============ O QUE SE ESCREVEU SOBRE A CRIANÇA (fase 128) ============
 *
 * A decisão de 20/09 é de uma linha — **o Gestor Geral vê só a contagem** —, e o
 * percurso só prova isso se percorrer os DOIS lados: a técnica, que lê a
 * narrativa, e o gestor, que vê o número e não o texto. Um teste de servidor diz
 * que a rota recorta; isto diz que a TELA mostra o recorte.
 *
 * O Kauã é a criança de quem a ocorrência `o1` fala, e dela são os três relatos
 * do protótipo — dois abertos e um restrito, a narrativa em que a educadora diz
 * que ficou com medo de sair e deixar a casa.
 */
console.log('\n🗣️ O que se escreveu sobre a criança (fase 128)');

async function abrirOKaua() {
  await aba('Acolhidos');
  const cartao = pg.locator('main.conteudo button').filter({ hasText: /Kauã/ });
  if (!(await cartao.count())) return false;
  await cartao.first().click();
  await pg.waitForTimeout(1100);
  return true;
}

await trocar('equipe_tecnica');
erros.length = 0;
if (!(await abrirOKaua())) {
  cobrar('o perfil do Kauã abre para a equipe técnica', false, 'não achei o cartão dele');
} else {
  /* `.eyebrow` tem text-transform: uppercase, e o innerText devolve o texto
     TRANSFORMADO: comparar sensível a maiúsculas passa por engano. */
  const dela = (await conteudo()).toLowerCase();
  cobrar('o perfil traz o bloco do que se escreveu sobre ela',
    dela.includes('o que se escreveu sobre'), dela.slice(0, 200));
  cobrar('e a equipe técnica LÊ a narrativa restrita — é o acompanhamento dela',
    dela.includes('fiquei com medo'),
    'sem o texto, a técnica volta a abrir a ocorrência para ler o que já é dela');
  cobrar('a narrativa restrita chega marcada como restrita, e não solta',
    dela.includes('área restrita'),
    'sem a marca, quem lê não sabe que aquilo não circula pelo plantão');
  cobrar('e para ela não há contagem — ela alcança tudo o que existe',
    !/existe[m]? \d+ relatos? em área restrita/.test(dela),
    'a contagem é para quem NÃO alcança; para quem alcança, ela é ruído');
}

await trocar('gestor_geral');
if (!(await abrirOKaua())) {
  cobrar('o perfil do Kauã abre para o Gestor Geral', false, 'não achei o cartão dele');
} else {
  const dele = (await conteudo()).toLowerCase();
  cobrar('o Gestor Geral vê que EXISTE relato em área restrita',
    /existe[m]? \d+ relatos? em área restrita/.test(dele),
    'esconder que existem faria a equipe procurar noutro lugar');
  cobrar('e NÃO vê o texto da narrativa — é a decisão de 20/09',
    !dele.includes('fiquei com medo'),
    'a leitura é o comando do §26.2, com finalidade escrita e registro');
  cobrar('a frase da contagem está em português, e não "N relato(s)"',
    !dele.includes('relato(s)'),
    'quem lê isto às 23h merece a frase certa');
  cobrar('nenhuma exceção no bloco dos relatos', erros.length === 0, erros[0]);
}

/* Devolve o cargo que as seções de baixo esperam. O percurso é SEQUENCIAL: quem
   troca de cargo no meio e não devolve faz a próxima seção reprovar por um
   motivo que não é dela — e foi o que esta linha custou para eu aprender. */
await trocar('equipe_tecnica');


/*
 * ============ A ESCALA NÃO SE DEDUZ (fase 129) ============
 *
 * *"Não cabe a nós deduzir"* — decisão da Fundação, 20/09/2026. O turno NOTURNO
 * do protótipo é o que está sem escala lançada, e é ele que mostra as duas
 * metades: o sistema não diz quem devia estar, e diz quem esteve.
 *
 * O turno DIURNO tem escala, e o percurso confere que ele fica CALADO — aviso
 * que aparece em todo turno é aviso que a equipe aprende a não ler.
 */
console.log('\n📋 A escala não se deduz (fase 129)');
await trocar('lider_diurno');
erros.length = 0;

if (await aba('Passagem')) {
  const noturno = pg.locator('main.conteudo button').filter({ hasText: /Plantão noturno/ });
  if (!(await noturno.count())) {
    cobrar('a lista de plantões traz o turno noturno', false, (await conteudo()).slice(0, 200));
  } else {
    await noturno.first().click();
    await pg.waitForTimeout(1000);
    const semEscala = (await conteudo()).toLowerCase();
    cobrar('a passagem do turno sem escala diz que ninguém a lançou',
      semEscala.includes('ninguém lançou a escala'),
      'sem isto, a tela cala sobre o motivo de não haver a quem pedir a assinatura');
    cobrar('e diz que, sem escala, não há a quem pedir a assinatura',
      /a quem (mais )?pedir a assinatura/.test(semEscala),
      'é a decisão da Fundação, e a tela precisa dizê-la em voz alta');
    cobrar('e que quem esteve na casa assina do mesmo jeito',
      semEscala.includes('quem esteve na casa') || semEscala.includes('quem esteve'),
      'é isto que segura a educadora das 23h: a escala decide quem é COBRADO, nunca quem PODE');
    cobrar('e NÃO nomeia ninguém como faltando',
      !semEscala.includes('sem passagem até agora'),
      'nomear alguém sem escala lançada é o defeito que a 0420 existiu para corrigir');
    cobrar('a pílula do cargo não diz "você não estava na escala" onde escala não há',
      !semEscala.includes('você não estava na escala'),
      'sugeriria que havia uma escala e a pessoa ficou de fora');
  }
}

/* A ATA está na barra de alguns cargos e atrás do "Mais" noutros. */
if ((await aba('ATA')) || (await doMais('ATA'))) {
  const doDiurno = pg.locator('main.conteudo button').filter({ hasText: /^Turno diurno$/ });
  if (await doDiurno.count()) {
    await doDiurno.first().click();
    await pg.waitForTimeout(1000);
    const comEscala = (await conteudo()).toLowerCase();
    cobrar('a ATA do turno COM escala fica calada sobre a escala',
      !comEscala.includes('ninguém lançou a escala'),
      'aviso que aparece em todo turno é aviso que a equipe aprende a não ler');
    cobrar('e nomeia quem não passou o plantão, que é a cobrança com nome',
      comEscala.includes('não passou o plantão'),
      'com escala lançada, a pendência TEM nome — e é o que permite ir atrás da pessoa');
  }
  const doNoturno = pg.locator('main.conteudo button').filter({ hasText: /^Turno noturno$/ });
  if (await doNoturno.count()) {
    await doNoturno.first().click();
    await pg.waitForTimeout(1000);
    const semEscala = (await conteudo()).toLowerCase();
    cobrar('a ATA do turno SEM escala diz que ninguém a lançou',
      semEscala.includes('ninguém lançou a escala'),
      'é o líder que fecha a ATA, e é ele quem precisa saber por que não há nome');
  }
}
cobrar('nenhuma exceção nas telas da escala não lançada', erros.length === 0, erros[0]);


/*
 * ============ O COMPROMISSO OLHA A ESCALA LANÇADA (fase 131) ============
 *
 * `app_staff_for_commitment` lia a `work_schedule`, a escala SEMANAL do desenho
 * anterior à escala por data — e **nenhuma casa nunca a preencheu**. A tela
 * dizia *"(fora da escala deste horário)"* em TODO nome, para sempre; era a
 * mesma dedução que a fase 129 tirou da passagem, num lugar que ela não
 * alcançou.
 *
 * A cobrança que vale é a que prova que o sinal **DISTINGUE**: alguns nomes com
 * o aviso e outros sem. Só cobrar "há aviso" passaria com a função velha, que
 * o punha em todos — e foi assim que o defeito viveu da 0610 até aqui.
 */
console.log('\n📆 O compromisso olha a escala lançada (fase 131)');
await trocar('equipe_tecnica');
erros.length = 0;

if (!((await aba('Agenda')) || (await doMais('Agenda')))) {
  cobrar('a Agenda tem porta para a equipe técnica', false, 'não achei a aba nem o Mais');
} else {
  /* O COMPROMISSO INTEIRO E A GRADE (fase 280, avaliação de 05/11). */
  await pg.waitForTimeout(600);
  const dados = await pg.locator('.compromisso-dados').first().innerText().catch(() => '');
  cobrar('cada compromisso diz o tipo, o horário de início e fim, o responsável e a situação',
    /Tipo/.test(dados) && /das \d{2}:\d{2} às \d{2}:\d{2}|às \d{2}:\d{2}/.test(dados)
    && /Responsável/.test(dados) && /Situação/.test(dados), dados.replace(/\s+/g, ' ').slice(0, 200));
  cobrar('a agenda tem o período em grade, com os dias que têm compromisso',
    await pg.locator('.agenda-grade .agenda-dia').count() >= 14 && await pg.locator('button.agenda-dia').count() > 0);
  const marcar = pg.locator('main.conteudo button').filter({ hasText: /Marcar compromisso/i });
  if (!(await marcar.count())) {
    cobrar('a Agenda tem o botão de marcar compromisso', false, (await conteudo()).slice(0, 200));
  } else {
    await marcar.first().click();
    await pg.waitForTimeout(1200);
    /* A lista de pessoas só aparece ao escolher "um educador com nome". */
    const comNome = pg.locator('button, label').filter({ hasText: /educador com nome/i });
    if (await comNome.count()) { await comNome.first().click(); await pg.waitForTimeout(1200); }

    const folha = await corpo();
    const comAviso = (folha.match(/\(fora da escala deste horário\)/g) ?? []).length;
    /* Os nomes da lista: as linhas do select de responsável. */
    /* As pessoas da lista (até a 277 se achavam pela marca fictícia). */
    const nomes = (await pg.locator('select option').allInnerTexts())
      .filter((t) => /^[A-ZÁÉÍÓÚÂÊÔ][a-zà-ú]+ [A-ZÁÉÍÓÚÂÊÔ][a-zà-ú]+/.test(t));

    cobrar('a lista de responsáveis traz nomes', nomes.length > 1,
      `veio ${JSON.stringify(nomes)}`);
    cobrar('alguém aparece FORA da escala do horário', comAviso > 0,
      'sem isto o sinal não avisa nada');
    cobrar('e alguém aparece DENTRO dela — o sinal distingue pessoas',
      comAviso < nomes.length,
      'o aviso em TODO nome é o defeito que viveu da 0610 até a 131: a função lia a '
      + 'work_schedule, que nenhuma casa preencheu, e respondia o mesmo para todos');
    await fechar();
  }
}
cobrar('nenhuma exceção na tela de marcar compromisso', erros.length === 0, erros[0]);

/* Devolve o cargo: o percurso é sequencial. */
await trocar('equipe_tecnica');

/* Devolve o cargo, outra vez: o percurso é sequencial. */
await trocar('equipe_tecnica');


/*
 * ====================== O DOSSIÊ E O ÁLBUM (fase 124)
 *
 * Os dois pedidos que a equipe fez e a Fundação repassou em 15/09: *"ter foto
 * das crianças no perfil […] podendo previamente visualizar o que está sendo
 * hospedado e confirmar"* e *"poder visualizar a hora que eles quiserem e
 * baixar"*.
 *
 * O bloco abre a pasta da criança, e cobra as duas entregas onde elas moram.
 */
await fechar();
await aba('Acolhidos');
await clicar(/Alice/);
if (await clicar(/Dossiê: documentos e vivências/)) {
  await pg.waitForTimeout(900);

  /* O BAIXAR, na folha do documento já conferido.
   *
   * O botão da tela é "👁 Abrir", e não o título do documento: quem abre uma
   * pasta de papel clica no olho, não no nome. A primeira versão deste bloco
   * procurava por "Certidão" e não achava nada — e passava calada, porque o
   * `if` não entrava. Cobrança que vive dentro de um `if` que nunca é
   * verdadeiro é cobrança que não existe. */
  const conferido = pg.locator('main.conteudo button').filter({ hasText: /Abrir/ }).first();
  cobrar('o dossiê tem documento com arquivo para abrir', (await conferido.count()) > 0,
    'sem documento guardado, o botão de baixar não teria onde aparecer (§6.19)');
  if (await conferido.count()) {
    await conferido.click();
    await pg.waitForTimeout(900);
    const folhaDoc = await corpo();
    cobrar('o documento do dossiê tem o botão de baixar',
      /Baixar/i.test(folhaDoc),
      'o botão existe na biblioteca de anexos desde a fase 47, e faltava justamente aqui');
    await fechar();
  }

  /*
   * O QUE NASCEU EM OUTRA TELA E CHEGOU AQUI (fase 125).
   *
   * *"Se elas quiserem botar alguma bula, alguma receita, alguma coisa ali pela
   * enfermagem, que já caia direto no perfil da criança."* A receita vivia presa
   * à prescrição, na tela de Saúde, e o dossiê — que só lê `document` — não sabia
   * que ela existia.
   */
  const pastaDaAlice = await conteudo();
  cobrar('a receita anexada na tela de Saúde aparece no dossiê da criança',
  /Receita anexada à prescrição/i.test(pastaDaAlice), pastaDaAlice.slice(0, 250));
  cobrar('a bula também — e ela não existia em lugar nenhum',
  /Bula anexada à prescrição/i.test(pastaDaAlice),
  'ele pediu "alguma bula, alguma receita", e só a receita existia');
  cobrar('e o anexo do diário de internação, que sumia com a internação encerrada',
  /Anexo do diário de internação/i.test(pastaDaAlice),
  'é o laudo que o hospital entregou, e ele é da criança');

  /* AS VÁRIAS FOTOS, no álbum. */
  const abaAlbum = pg.locator('main.conteudo button').filter({ hasText: /Vivências/i });
  if (await abaAlbum.count()) {
    await abaAlbum.first().click();
    await pg.waitForTimeout(900);
  }
  const album = await conteudo();
  cobrar('o álbum abre com a vivência semeada',
    /Aniversário de 7 anos|bolo de chocolate/i.test(album), album.slice(0, 200));

  const verFoto = pg.locator('main.conteudo button').filter({ hasText: /Abrir|Ver/i });
  if (await verFoto.count()) {
    await verFoto.first().click();
    await pg.waitForTimeout(1000);
    const folhaFoto = await corpo();
    cobrar('uma vivência com VÁRIAS fotos diz quantas são',
      /Foto 1 de 3/i.test(folhaFoto), folhaFoto.slice(0, 300));
    cobrar('e dá para passar de uma para a outra',
      (await pg.locator('.overlay button').filter({ hasText: /Próxima/ }).count()) > 0,
      'a festa é UMA vivência, e antes virava três — três vezes a mesma data e a mesma descrição');
    const proxima = pg.locator('.overlay button').filter({ hasText: /Próxima/ }).first();
    if (await proxima.count()) {
      await proxima.click();
      await pg.waitForTimeout(900);
      const segunda = await corpo();
      cobrar('a segunda foto abre, e o aviso de autorização é DELA',
        /Foto 2 de 3/i.test(segunda) && /autorização de uso de imagem/i.test(segunda),
        'a autorização é por foto: a festa pode ter uma com uma criança de outra casa');
    }
    await fechar();
  }

  /* E o campo aceita VÁRIAS de uma vez, com prévia antes de confirmar. */
  if (await clicar(/Registrar uma vivência|Nova vivência/i)) {
    await pg.waitForTimeout(800);
    /* Desde a fase 194 o campo é o do EscolherAnexo: o de arquivo (e o da
       galeria, no celular) aceitam várias. */
    const campo = pg.locator('.overlay input#viv-foto-arquivo');
    cobrar('o campo de foto aceita várias de uma vez',
      (await campo.count()) > 0 && (await campo.getAttribute('multiple')) !== null,
      'o campo não tinha `multiple`, e a educadora registrava seis vivências');
    cobrar('e a folha diz que dá para escolher várias',
      /pode escolher várias/i.test(await corpo()),
      'quem não sabe que pode, manda uma de cada vez');
    await fechar();
  }
}
cobrar('nenhuma exceção no dossiê e no álbum', erros.length === 0, erros[0]);

/*
 * E NA TELA DE SAÚDE, O OUTRO LADO (fase 125).
 *
 * É a Enfermagem quem anexa o papel — e a aba de Esquemas, onde o botão vive,
 * só existe para quem cadastra esquema. A primeira versão deste bloco rodou
 * como Gestor Geral, não achou a porta, e passou calada: os dois `if` sem
 * `cobrar` nenhum fizeram a tela inteira sumir do ensaio sem uma linha de
 * saída. É a mesma lição da fase 124 — cobrança dentro de um `if` que nunca
 * entra é cobrança que não existe —, e por isso aqui cada passo cobra.
 */
await fechar();
await trocar('enfermagem');
cobrar('a Enfermagem alcança a tela de Saúde', await doMais('Saúde'),
  'é ela quem anexa a receita; sem a porta, o resto do bloco não teria onde acontecer');
const abaEsquemas = pg.locator('main.conteudo [role="tab"]').filter({ hasText: /^Esquemas$/ });
cobrar('e a aba dos esquemas, onde o papel do médico fica junto da prescrição',
  (await abaEsquemas.count()) > 0, await conteudo().catch(() => ''));
if (await abaEsquemas.count()) {
  await abaEsquemas.first().click();
  await pg.waitForTimeout(900);
}
const receitas = pg.locator('main.conteudo button').filter({ hasText: /Receitas/ }).first();
cobrar('o esquema tem a porta das receitas', (await receitas.count()) > 0,
  (await conteudo()).slice(0, 250));
if (await receitas.count()) {
  await receitas.click();
  await pg.waitForTimeout(1000);
  const folhaRec = await corpo();
  cobrar('a tela de Saúde separa a receita da bula',
    /bula/i.test(folhaRec) && /receita/i.test(folhaRec), folhaRec.slice(0, 250));
  cobrar('e diz que o papel também está no dossiê da criança',
    /dossiê da criança/i.test(folhaRec),
    'sem a frase, a Enfermagem fica na dúvida sobre se o papel "caiu no perfil"');
  await fechar();
}

/*
 * SÓ A ENFERMAGEM ATIVA O ESQUEMA (fase 245, decisão de 25/10). A coordenação
 * cadastra o rascunho da receita que chegou de noite, não vê o ativar e é
 * dita que a Enfermagem foi avisada; a Enfermagem encontra o aviso e ativa.
 */
console.log('\n💊 Só a Enfermagem ativa o esquema');
await fechar();
await trocar('coordenador');
erros.length = 0;
cobrar('a coordenação alcança a Saúde', (await aba('Saúde')) || (await doMais('Saúde')));
await pg.locator('main.conteudo [role="tab"]').filter({ hasText: /^Esquemas$/ }).first().click();
await pg.waitForTimeout(700);
const esquemasCoord = await conteudo();
cobrar('e a aba dos esquemas diz que quem ativa é a Enfermagem',
  /Enfermagem confere a receita e ativa/i.test(esquemasCoord), esquemasCoord.slice(0, 300));
cobrar('a coordenação não tem o botão de ativar nenhum rascunho',
  (await pg.locator('main.conteudo button').filter({ hasText: /^Conferir e (ativar|assinar)$/ }).count()) === 0);
await pg.locator('main.conteudo button', { hasText: 'Cadastrar esquema de medicamento' }).first().click();
await pg.waitForTimeout(500);
await pg.locator('#pr-pessoa').selectOption({ index: 1 });
await pg.locator('#pr-med').fill('Amoxicilina (do ensaio)');
await pg.locator('#pr-dose').fill('5 mL');
await pg.locator('button', { hasText: 'Salvar como rascunho' }).click();
await pg.waitForTimeout(900);
const depoisCoord = await conteudo();
cobrar('o rascunho da coordenação diz que a Enfermagem foi avisada',
  /A Enfermagem foi avisada/i.test(depoisCoord), depoisCoord.slice(0, 300));
cobrar('e oferece anexar a foto da receita, sem o ativar',
  (await pg.locator('main.conteudo button', { hasText: 'Anexar a foto da receita' }).count()) > 0
    && (await pg.locator('main.conteudo button').filter({ hasText: /^Conferir e (ativar|assinar)$/ }).count()) === 0);
cobrar('e diz o que fazer com a dose de hoje', /escreva na ATA/i.test(depoisCoord));
await trocar('enfermagem');
await pg.locator('button[title="Avisos"]').first().click();
await pg.waitForTimeout(800);
cobrar('a Enfermagem recebe o aviso do esquema para conferir',
  /Esquema de remédio de .+ para conferir/.test(await corpo()));
await fechar();
cobrar('a Enfermagem alcança a Saúde', (await aba('Saúde')) || (await doMais('Saúde')));
await pg.locator('main.conteudo [role="tab"]').filter({ hasText: /^Esquemas$/ }).first().click();
await pg.waitForTimeout(700);
const ativar = pg.locator('main.conteudo article', { hasText: 'Amoxicilina (do ensaio)' })
  .locator('button', { hasText: 'Conferir e ativar' });
cobrar('e ativa o rascunho que a coordenação deixou', (await ativar.count()) > 0,
  (await conteudo()).slice(0, 300));
if (await ativar.count()) {
  await ativar.first().click();
  await pg.waitForTimeout(900);
  cobrar('ativado, ele deixa de esperar',
    (await pg.locator('main.conteudo article', { hasText: 'Amoxicilina (do ensaio)' })
      .locator('button', { hasText: 'Conferir e ativar' }).count()) === 0);
}
cobrar('nenhuma exceção no esquema pela Enfermagem', erros.length === 0, erros[0]);

/*
 * O GESTOR GERAL LÊ A CASA (fase 246, decisão de 25/10). Ele abre a ATA, a escala,
 * a Cozinha, a rotina, a internação e os combinados da casa e não encontra botão de
 * registrar; os Combinados moram numa tela só, e não mais dentro dos Acompanhamentos.
 */
console.log('\n👁  O Gestor Geral lê a casa');
await fechar();
await trocar('gestor_geral');
erros.length = 0;
const semBotao = async (porta, rotulos) => {
  const abriu = (await aba(porta)) || (await doMais(porta));
  cobrar(`o gestor abre ${porta}`, abriu);
  if (!abriu) return;
  const achados = [];
  for (const r of rotulos) {
    if (await pg.locator('main.conteudo button', { hasText: r }).count()) achados.push(String(r));
  }
  cobrar(`e em ${porta} não há botão de registrar`, achados.length === 0, achados.join(', '));
};
await semBotao('ATA', [/^Registrar um episódio$/, /^Fechar a ATA/, /^Registrar ciência$/]);
await semBotao('A escala de plantão', [/^Escalar alguém$/, /^Repetir a escala/, /^Substituir$/]);
await semBotao('Cozinha', [/^Pedir lanche$/, /^Pedir cesta básica$/]);
await semBotao('A rotina da casa', [/^Escrever a primeira rotina$/, /^Abrir uma versão nova$/, /Acrescentar item/]);
await semBotao('Internação hospitalar', [/^Registrar internação$/]);
/* O Painel do plantão não é porta do gestor; se um dia for, ele lê sem decidir substituição. */
if (await doMais('Painel do plantão')) {
  cobrar('e no Painel do plantão o gestor não decide substituição',
    (await pg.locator('main.conteudo button', { hasText: /^Passar para outra pessoa ou recusar$/ }).count()) === 0);
}
await semBotao('Combinados da equipe', [/Registrar uma reunião/, /Registrar um combinado avulso/, /^Propor um assunto/]);
if ((await aba('Acompanhamentos')) || (await doMais('Acompanhamentos'))) {
  cobrar('os Acompanhamentos não repetem os Combinados numa aba',
    (await pg.locator('main.conteudo [role="tab"]', { hasText: /^Alinhamentos$/ }).count()) === 0);
}
cobrar('nenhuma exceção com o gestor lendo a casa', erros.length === 0, erros[0]);

/* ======================================================================== */
/* O REMÉDIO "SE NECESSÁRIO" — quem dá é o educador, e é no Dia (fase 132).  */
/*                                                                          */
/* Este percurso roda como EDUCADOR de propósito: o caso inteiro é a dose da */
/* madrugada, dada por quem não alcança a tela de Saúde (§7). Se o bloco     */
/* aparecesse só para a Enfermagem, o defeito que a 1390 corrigiu continuaria */
/* de pé com outra roupa.                                                    */
/* ======================================================================== */
console.log('\n💊 O remédio "se necessário" — o educador registra no Dia');
await fechar();
await trocar('educador');
erros.length = 0;
await aba('Dia');
const dia132 = await conteudo();
cobrar('o Dia traz o bloco "Se necessário"', /Se necessário/i.test(dia132),
  dia132.slice(0, 300));
cobrar('com a condição escrita pela Enfermagem na frente de quem decide',
  /Só se:/i.test(dia132) && /37,8/.test(dia132),
  'sem a condição, quem decide às 2h precisaria de outra tela');
cobrar('e com o que já foi dado hoje, com o motivo e o nome de quem deu',
  /Dadas hoje/i.test(dia132) && /Acordou às 2h/i.test(dia132)
    && /Tainá Souza/i.test(dia132), dia132.slice(0, 400));
cobrar('o desfecho é dito como sem prazo, em palavra e não em cor',
  /não há prazo/i.test(dia132) && /ninguém vai cobrar/i.test(dia132),
  'pendência com prazo sobre quem cuidou de madrugada tem uma só forma de ser baixada');

/* O registro em si: o motivo curto NÃO passa, e é essa recusa que faz a folha
 * valer. "Febre" sozinho não diz à Enfermagem se aquilo vira prescrição. */
cobrar('há por onde registrar que foi dado', await clicar(/Registrar que foi dado/),
  'sem o botão, o remédio da madrugada volta a não ficar em lugar nenhum');
const folha132 = await corpo();
cobrar('a folha repete a orientação da Enfermagem enquanto se escreve',
  /A orientação diz/i.test(folha132), folha132.slice(0, 300));
const btRegistrar = pg.locator('.overlay .sheet button')
  .filter({ hasText: /Registrar com o meu nome/ }).first();
cobrar('o botão nasce desabilitado, sem motivo escrito',
  await btRegistrar.isDisabled().catch(() => false));
await pg.locator('#prn-mot').fill('febre');
cobrar('e continua desabilitado com "febre" sozinho',
  await btRegistrar.isDisabled().catch(() => false),
  'o piso de dez caracteres é o mesmo do relato (0300)');
await pg.locator('#prn-mot').fill(
  'Acordou às 4h com 38,2 °C, dizendo que o corpo doía; ofereci água antes.');
cobrar('com o fato escrito, o registro libera',
  !(await btRegistrar.isDisabled().catch(() => true)));
await btRegistrar.click();
await pg.waitForTimeout(1100);
const depois132 = await conteudo();
cobrar('a dose registrada aparece na hora, com o nome de quem deu',
  /Acordou às 4h/i.test(depois132), depois132.slice(0, 400));
cobrar('e a contagem do dia diz quantas vezes já foi preciso',
  /dada 2× hoje/i.test(depois132), depois132.slice(0, 400));

/* O desfecho, escrito depois — e uma vez. */
cobrar('há por onde escrever o que aconteceu depois',
  await clicar(/Escrever o que aconteceu depois/));
const folhaDesf = await corpo();
cobrar('a folha do desfecho mostra por que a dose foi dada',
  /Foi dado porque/i.test(folhaDesf), folhaDesf.slice(0, 300));
cobrar('e avisa que se escreve uma vez e não se reescreve',
  /não se reescreve/i.test(folhaDesf), folhaDesf.slice(0, 300));
await pg.locator('#prn-desf').fill(
  'A febre cedeu em cerca de 40 minutos; dormiu até as 7h e não voltou.');
await pg.locator('.overlay .sheet button').filter({ hasText: /^Registrar$/ }).first().click();
await pg.waitForTimeout(1100);
const comDesfecho = await conteudo();
cobrar('o desfecho fica na dose, e o botão de escrever sai dela',
  /Depois:/i.test(comDesfecho) && /cedeu em cerca de 40 minutos/i.test(comDesfecho),
  comDesfecho.slice(0, 400));

/* ======================================================================== */
/* QUEM LEVOU A CRIANÇA NA CONSULTA (fase 133).                             */
/*                                                                          */
/* A pergunta é um BOTÃO e não um campo, e o percurso cobra as duas metades  */
/* disso: "Fui eu" não pede nome nenhum — senão a Enfermagem digitaria o     */
/* próprio nome vinte vezes por semana —, e "Outra pessoa" exige o nome.     */
/* ======================================================================== */
console.log('\n🚗 Quem levou a criança na consulta');
await fechar();
await trocar('educador');
erros.length = 0;
await aba('Acolhidos');
await clicar(/Alice/);
/*
 * A LISTA DE TIPOS VEM DO SERVIDOR (fase 140) — e o botão que dava 500 saiu.
 *
 * A folha tinha a lista escrita à mão, com um "Vacina" que o enum do banco não
 * tem: registrar vacina devolvia *Internal server error*. E o enum tinha
 * "Emergência" e "Terapia", que a tela nunca ofereceu. O percurso cobra as duas
 * pontas: o que saiu e o que entrou.
 */
cobrar('o perfil tem por onde registrar o atendimento de saúde',
  await clicar(/Registrar atendimento de saúde/),
  'quem acompanhou é quem escreve, e o educador tem de alcançar esta folha');
/* Só a folha: atrás dela está o perfil, com o histórico de saúde (fase 275). */
const folha133 = await pg.locator('.overlay .sheet').last().innerText().catch(() => corpo());
cobrar('a folha pergunta quem levou a criança', /Quem levou a criança/i.test(folha133),
  folha133.slice(0, 300));
cobrar('a lista de tipos NÃO oferece mais "Vacina"',
  !/\bVacina\b/i.test(folha133),
  'a tela oferecia um tipo que o enum não tem, e o servidor devolvia 500');
cobrar('e passou a oferecer Emergência e Terapia, que o banco aceita',
  /Emergência/i.test(folha133) && /Terapia/i.test(folha133),
  'dois tipos de atendimento existiam no banco e não tinham como ser registrados');
cobrar('a folha pergunta como ela estava ao CHEGAR e ao SAIR',
  /ao CHEGAR/i.test(folha133) && /ao SAIR/i.test(folha133),
  'as quatro opções são as do modelo de papel da Fundação (0530)');
cobrar('e diz, na tela, que isso não é avaliação da criança',
  /não é avaliação da criança/i.test(folha133),
  'quem preenche às 19h precisa saber para que serve — e para que NÃO serve');

/*
 * O TIPO PASSOU A SER ESCOLHIDO (fase 140), e não vem mais preenchido.
 *
 * Antes a folha nascia em "consulta", porque a lista era local. Agora ela nasce
 * VAZIA e espera o servidor — e enquanto ninguém escolhe, o envio fica barrado.
 * É de propósito: escolher por quem preenche era o que deixava a lista errada
 * passar sem ninguém olhar.
 */
const btEnviaEvo = pg.locator('.overlay .sheet button')
  .filter({ hasText: /Enviar para a Enfermagem/ }).first();
cobrar('sem escolher o tipo, não se envia',
  await btEnviaEvo.isDisabled().catch(() => false),
  'a folha nasce sem tipo porque a lista vem do servidor');
await pg.locator('.overlay .sheet .opt').filter({ hasText: /^Consulta$/ }).first().click();
await pg.waitForTimeout(250);
cobrar('e nasce em "Fui eu", sem pedir nome nenhum',
  (await pg.locator('.overlay .sheet #evo-quem').count()) === 0,
  'campo de nome sempre aberto é campo preenchido por obrigação');

/* "Outra pessoa": o nome passa a ser exigido, e é o caso do motorista. */
await pg.locator('.overlay .sheet button').filter({ hasText: /^Outra pessoa$/ }).first().click();
await pg.waitForTimeout(350);
cobrar('escolhendo "Outra pessoa", o nome é pedido',
  (await pg.locator('.overlay .sheet #evo-quem').count()) === 1);
await pg.locator('#evo-ret').fill(
  'Voltou tranquila, sem dor referida; comeu bem no jantar.');
const btEnviar = pg.locator('.overlay .sheet button')
  .filter({ hasText: /Enviar para a Enfermagem/ }).first();
cobrar('e sem o nome não se envia',
  await btEnviar.isDisabled().catch(() => false),
  'dizer "foi outra pessoa" e não dizer quem é pior do que não perguntar');
await pg.locator('#evo-quem').fill('Seu Jorge, motorista da Fundação (fictício)');
cobrar('com o nome escrito, o envio libera',
  !(await btEnviar.isDisabled().catch(() => true)));
await btEnviar.click();
await pg.waitForTimeout(1200);

/* A leitura, do outro lado: a Enfermagem que tria vê os DOIS nomes. */
await fechar();
await trocar('enfermagem');
cobrar('a Enfermagem alcança a tela de Saúde para triar', await doMais('Saúde'));
/* A tela de Saúde abre em "Doses do dia": a fila de triagem é outra aba, e sem
   este clique o percurso mediria a grade e diria que o campo não aparece. */
const abaTriagem = pg.locator('main.conteudo [role="tab"]').filter({ hasText: /^Triagem$/ });
cobrar('e a aba da triagem existe', (await abaTriagem.count()) > 0);
if (await abaTriagem.count()) {
  await abaTriagem.first().click();
  await pg.waitForTimeout(900);
}
const triagem133 = await conteudo();
cobrar('a fila de triagem diz quem LEVOU a criança',
  /levou: Seu Jorge/i.test(triagem133) || /levou: .*motorista/i.test(triagem133),
  triagem133.slice(0, 500));
cobrar('e diz também quem REGISTROU — ao lado, não no lugar',
  /registrou:/i.test(triagem133),
  'quem levou e quem responde pelo que está escrito são duas perguntas');

cobrar('nenhuma exceção ao abrir as prévias', erros.length === 0, erros[0]);

// ====================================================== O retorno marcado tem fim (fase 249)
/*
 * O retorno marcado ficava pendente para sempre: a consulta nova criava outro
 * atendimento, e passada a data a Saúde dizia "a data já passou" sobre o
 * retorno que tinha acontecido. A Helena tem um retorno de pediatria vencido
 * no protótipo; a educadora registra a consulta dizendo que é aquele retorno,
 * e a Enfermagem, no histórico, lê Retorno feito.
 */
console.log('\n🩺 O retorno marcado tem fim');
await fechar();
await trocar('educador');
erros.length = 0;
await aba('Acolhidos');
await clicar(/Helena/);
await clicar(/Registrar atendimento de saúde/);
await pg.waitForTimeout(600);
const folha249 = await corpo();
cobrar('a folha pergunta se a consulta é o retorno marcado', /É o retorno de uma consulta marcada\?/.test(folha249),
  folha249.slice(0, 400));
const opRetorno = pg.locator('.overlay .sheet .opt').filter({ hasText: /^Sim, o retorno de/ }).first();
cobrar('e oferece o retorno de pediatria da criança', (await opRetorno.count()) > 0 && /Pediatria/.test(await opRetorno.innerText().catch(() => '')));
await pg.locator('.overlay .sheet .opt').filter({ hasText: /^Retorno$/ }).first().click();
if (await opRetorno.count()) await opRetorno.click();
await pg.locator('#evo-ret').fill('Voltou bem; a pediatra viu o exame e está tudo certo.');
await pg.locator('.overlay .sheet button').filter({ hasText: /Enviar para a Enfermagem/ }).first().click();
await pg.waitForTimeout(1200);
await fechar();
await trocar('enfermagem');
await doMais('Saúde');
const abaResumo = pg.locator('main.conteudo [role="tab"]').filter({ hasText: /^Resumo de saúde$/ });
if (await abaResumo.count()) { await abaResumo.first().click(); await pg.waitForTimeout(900); }
await pg.locator('.resumo-cartao').filter({ hasText: 'Helena' }).first()
  .getByRole('button', { name: /^Histórico$/ }).click().catch(() => {});
await pg.waitForTimeout(900);
const hist249 = await pg.locator('.overlay').last().innerText().catch(() => '');
cobrar('o histórico diz Retorno feito no atendimento de antes', /Retorno feito/.test(hist249), hist249.slice(0, 500));
cobrar('e não conta mais o retorno como data passada', !/com a data já passada/.test(hist249), hist249.slice(0, 300));
cobrar('nenhuma exceção no retorno', erros.length === 0, erros[0]);
await fechar();

// ====================================================== Os combinados chegam ao Líder Noturno (fase 251)
/*
 * O combinado novo da reunião é avisado ao Líder Noturno Geral, e é ele quem
 * responde a pauta que o educador da noite propõe (fase 94). A tela dos
 * Combinados não estava no mapa dele: o aviso levava a uma porta que ele não abria.
 */
console.log('\n🌙 Os combinados chegam ao Líder Noturno');
await fechar();
await trocar('lider_noturno_geral');
erros.length = 0;
const abriuComb = await aba('Combinados') || await doMais('Combinados');
cobrar('o Líder Noturno Geral alcança os Combinados da equipe', abriuComb);
const comb251 = abriuComb ? await pg.locator('main.conteudo').innerText() : '';
cobrar('e lê os combinados da casa', /combinad/i.test(comb251), comb251.slice(0, 300));
cobrar('e não vê como registrar reunião, que é da técnica e da coordenação',
  !(await pg.locator('main.conteudo button', { hasText: /Registrar uma reunião/ }).count()));
cobrar('nenhuma exceção nos Combinados do noturno', erros.length === 0, erros[0]);
await fechar();

// ====================================================== O portão (fase 160)
/*
 * A PORTARIA ENTRA COM LOGIN MÍNIMO (decisão de 26/09). O que se cobra é o que
 * a decisão disse: uma tela só; a lista com o combinado de cada visitante; a
 * saída de quem está dentro; e, fora do combinado, a portaria vê o porquê e
 * NÃO tem o botão da exceção — quem tem é a coordenação, com motivo escrito.
 * E a contagem da criança aparece no perfil DELA, por nome, sem ranking.
 */
await fechar();
console.log('\n🚪 O portão — a portaria com login mínimo (fase 160)');
await trocar('portaria');
/* Desde a fase 184 a portaria não ganhava barra: era um "Mais" sozinho que abria uma
   folha com a tela onde ela já estava. Desde a 322 ela tem duas telas, o portão e os
   encontros de alinhamento, e as duas vão na própria barra, como a da cozinha; ela
   continua entrando pelo portão. */
await fechar();
{
  const naBarra = (await pg.locator('nav.tabbar button').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  cobrar('a barra da portaria tem só o portão e os encontros',
    naBarra.length === 0 || naBarra.every((t) => /Portaria|Encontros/.test(t)), naBarra.join(' · '));
}
/* O `trocar` toca no primeiro botão da barra, que em ordem alfabética é o dos Encontros:
   volta ao portão, que é a tela em que a portaria entra. */
await aba('Portaria');
erros.length = 0;
/* À noite ninguém está no combinado, e a lista nasce recolhida com uma linha só (fase 330):
   o ensaio abre a lista para conferir o resto, e cobra a linha quando ela aparece. */
const abrirAutorizados = async () => {
  const b = pg.getByRole('button', { name: /^Ver todos os autorizados$/ });
  if (await b.count()) {
    cobrar('à noite, a portaria diz numa linha que ninguém está combinado agora',
      /Nenhuma visita combinada para agora/.test(await conteudo()));
    await b.first().click(); await pg.waitForTimeout(200);
  }
};
await abrirAutorizados();
const portao = await conteudo();
cobrar('a portaria abre direto no portão', /Portaria/.test(portao) && /Visitantes/.test(portao) && /Quem chegou/.test(portao), portao.slice(0, 300));
cobrar('e não tem as abas do turno',
  (await pg.locator('nav.tabbar button', { hasText: /^(Dia|Chamada|Acolhidos|Passagem)$/ }).count()) === 0);
cobrar('a lista diz quem está na casa agora', /Na casa agora/i.test(portao));
cobrar('e diz por que alguém está fora do combinado',
  /não é dia de visita|horário de visita|autorização deste visitante/i.test(portao));
cobrar('a portaria não abre exceção',
  (await pg.getByRole('button', { name: /Entrada com exceção/ }).count()) === 0);
cobrar('a folha em papel não é dela', !/Ver a folha da portaria/.test(portao));
await pg.locator('#port-busca').fill('Simoni');
await pg.waitForTimeout(300);
cobrar('a busca pelo nome encurta a lista', /Simoni/.test(await conteudo()) && !/Rosângela/.test(await conteudo()));
await pg.locator('#port-busca').fill('');
cobrar('registra a saída de quem está dentro',
  await clicar(/^Registrar a saída de /));
await pg.waitForTimeout(400);
/* Desde a 354 a saída abre a folha com a observação, e a duração vem na resposta. */
cobrar('a saída pede a observação, opcional', (await pg.locator('#sai-nota').count()) === 1);
await pg.locator('#sai-nota').fill('Saiu contente, combinou de voltar no sábado.');
await pg.locator('.overlay .sheet').getByRole('button', { name: 'Registrar a saída', exact: true }).click();
await pg.waitForTimeout(700);
cobrar('e diz quanto tempo a visita durou', /A visita durou/.test(await conteudo()));

await trocar('coordenador');
cobrar('a coordenação abre o portão em "Mais"', await doMais('Portaria'));
await abrirAutorizados();
/* De quem é a exceção depende da hora (quem está no combinado agora) e do que o
   ensaio fez antes: a criança e o visitante saem da tela, e o perfil conferido
   mais abaixo é o DESSA criança, e não um nome fixo. */
const secaoDaExcecao = pg.locator('main.conteudo section.crianca-do-portao')
  .filter({ has: pg.getByRole('button', { name: /^Entrada com exceção$/ }) }).first();
const criancaDaExcecao = ((await secaoDaExcecao.getAttribute('aria-label').catch(() => null)) ?? '')
  .replace(/^Visitantes de /, '');
const cartaoDaExcecao = secaoDaExcecao.locator('li.visitante')
  .filter({ has: pg.getByRole('button', { name: /^Entrada com exceção$/ }) }).first();
const visitanteDaExcecao = criancaDaExcecao
  ? ((await cartaoDaExcecao.innerText()).split('\n').map((x) => x.trim())
      .find((x) => x && !/^(sem foto|Anexar foto|Trocar a foto|Ver a foto)/i.test(x)) ?? '')
  : '';
cobrar('e tem a entrada com exceção', !!criancaDaExcecao && !!visitanteDaExcecao
  && await cartaoDaExcecao.getByRole('button', { name: /^Entrada com exceção$/ }).click().then(() => true, () => false),
  `${criancaDaExcecao} | ${visitanteDaExcecao}`);
await pg.waitForTimeout(600);
const folhaEntrada = pg.locator('.overlay .sheet');
const botaoEntrada = folhaEntrada.getByRole('button', { name: /^Registrar entrada$/ });
await folhaEntrada.locator('#ent-doc').fill('RG');
cobrar('sem o motivo da exceção, não registra', await botaoEntrada.isDisabled());
await folhaEntrada.locator('#ent-exc').fill('Visita remarcada com a técnica por telefone.');
await botaoEntrada.click();
await pg.waitForTimeout(900);
cobrar('a entrada por exceção fica registrada', /registrada como EXCEÇÃO/.test(await conteudo()));
cobrar('e ainda gera a folha em papel', /Ver a folha da portaria/.test(await conteudo()));

/* A CORREÇÃO MOSTRA O QUE CORRIGIU (fase 179). A folha promete que "o horário
   anterior e o motivo ficam no histórico", e até a 179 o histórico não
   aparecia em lugar nenhum. Corrige aqui, e o perfil tem de mostrar. */
const cartaoDentro = pg.locator('main.conteudo li.visitante').filter({ hasText: visitanteDaExcecao })
  .filter({ has: pg.getByRole('button', { name: /^Corrigir o horário$/ }) }).first();
cobrar('a coordenação corrige o horário de quem está dentro',
  await cartaoDentro.getByRole('button', { name: /^Corrigir o horário$/ }).click().then(() => true, () => false));
await pg.waitForTimeout(500);
const folhaCorr = pg.locator('.overlay .sheet');
await folhaCorr.locator('#corr-mot').fill('A saída não foi registrada no portão; confirmado com a educadora.');
await folhaCorr.getByRole('button', { name: /^Corrigir$/ }).click();
await pg.waitForTimeout(700);
cobrar('e a correção diz que o anterior fica no histórico', /ficam no histórico/.test(await conteudo()));

/* A MEIA HORA ANTES DO FIM DO PLANTÃO (fase 180): o aviso ao líder, com os
   nomes, chega ao sino, e diz onde continua, pela palavra e não pela tabela. */
await pg.getByRole('button', { name: /^Avisos/ }).first().click();
await pg.waitForTimeout(800);
const sino = await conteudo();
cobrar('o sino traz as passagens não assinadas no fim do plantão, com os nomes',
  /Passagens ainda não assinadas/.test(sino) && /Ainda não assinaram a passagem: Mário/.test(sino), sino.slice(0, 400));
cobrar('e diz onde continua pela palavra, nunca pelo nome da tabela',
  /Continua em: Passagem de plantão/.test(sino) && !/Continua em: (shift|pia)\b/.test(sino));

cobrar('o perfil da criança abre', await aba('Acolhidos'));
await clicar(new RegExp(`^${criancaDaExcecao || 'Alice'}`));
await pg.waitForTimeout(900);
const perfilVisitas = await conteudo();
cobrar('o perfil tem as visitas dela', /visitas/i.test(perfilVisitas) && /visitas? no período/i.test(perfilVisitas),
  perfilVisitas.slice(0, 300));
cobrar('os visitantes vêm por nome, com o número ao lado', /Quem visitou, por nome/i.test(perfilVisitas));
cobrar('e a frase de que o número só conta, e quem avalia é a equipe técnica',
  /quantas visitas aconteceram/.test(perfilVisitas) && /equipe técnica conversa/.test(perfilVisitas));
cobrar('o histórico da correção aparece: o que constava, quem e por quê',
  /Corrigida em .* por .*Constava:/.test(perfilVisitas)
  && /Motivo: A saída não foi registrada no portão/.test(perfilVisitas),
  perfilVisitas.slice(Math.max(0, perfilVisitas.search(/visitas, da mais recente/i)), perfilVisitas.search(/visitas, da mais recente/i) + 900));
cobrar('nenhuma exceção no portão', erros.length === 0, erros[0]);

// ====================================================== O armário (fase 161)
/*
 * O SALDO CONTA A VERDADE, E A NOTA PRESTA CONTAS. O que se cobra: o item com
 * saldo negativo aparece com o aviso de conferir; descarte, perda e devolução
 * pedem motivo; os números do mês são da CASA, por remédio em ordem alfabética;
 * e a nota repetida é recusada dizendo quem já lançou.
 */
await fechar();
console.log('\n💊 O armário e a nota fiscal (fase 161)');
await trocar('enfermagem');
erros.length = 0;
cobrar('a Enfermagem abre a Saúde', await doMais('Saúde'));
await clicar(/^Estoque$/, 'main.conteudo [role="tablist"], main.conteudo');
const armario = await conteudo();
cobrar('o item com saldo negativo pede a contagem', /Saldo negativo — conferir/i.test(armario)
  && /Saiu mais do que havia registrado/.test(armario));
cobrar('os números do mês são da casa, e dizem que não são de criança',
  /O armário no mês/i.test(armario) && /nunca de uma criança/.test(armario));
cobrar('a saída que não é dose tem porta', await clicar(/^Descarte, perda ou devolução$/));
const folhaSaida = pg.locator('.overlay .sheet');
const botaoSaida = folhaSaida.getByRole('button', { name: /^Registrar a saída$/ });
await folhaSaida.locator('#ts-tipo').selectOption('perda');
await folhaSaida.locator('#ts-qtd').fill('1');
await folhaSaida.locator('#ts-mot').fill('caiu');
cobrar('sem motivo de verdade, não registra', await botaoSaida.isDisabled());
await folhaSaida.locator('#ts-mot').fill('A cartela caiu na pia e molhou.');
await botaoSaida.click();
await pg.waitForTimeout(900);
cobrar('a perda fica registrada', /Perda registrada/.test(await conteudo()));
await fechar();
await clicar(/^Compras$/, 'main.conteudo [role="tablist"], main.conteudo');
cobrar('as notas têm o relatório em Word', /Gerar as notas do mês em Word/.test(await conteudo()));
await clicar(/Registrar compra/);
const folhaNota = pg.locator('.overlay .sheet');
await folhaNota.getByRole('button', { name: 'Acrescentar item da nota' }).click();
await folhaNota.locator('#cpi-med-0').fill('Dipirona (fictícia)');
await folhaNota.locator('#cpi-val-0').fill('12,50');
await folhaNota.locator('#cp-cnpj').fill('11.222.333/0001-81');
await folhaNota.locator('#cp-nota').fill('00123');
/* O DINHEIRO LIDO COMO ESTÁ NA NOTA (fase 341): 45.90 virava R$ 4.590,00 e 2,5 tirava o item. */
{
  const registrar = folhaNota.getByRole('button', { name: /^Registrar$/ });
  await folhaNota.locator('#cp-valor').fill('45.90'); await pg.waitForTimeout(150);
  cobrar('o total escrito 45.90 vai como R$ 45,90, à vista (fase 341)',
    /Vai como R\$\s?45,90/.test(await folhaNota.innerText()));
  await folhaNota.locator('#cp-valor').fill('1.234'); await pg.waitForTimeout(150);
  cobrar('1.234 sem vírgula não é adivinhado: a folha pede a vírgula e o Registrar espera',
    /Escreva os centavos depois da vírgula/.test(await folhaNota.innerText())
      && /Falta corrigir o valor total/.test(await folhaNota.innerText()) && await registrar.isDisabled());
  await folhaNota.locator('#cpi-qtd-0').fill('2,5'); await pg.waitForTimeout(150);
  cobrar('a quantidade 2,5 fica no item, com o valor do item à vista',
    /R\$\s?31,25 no item/.test(await folhaNota.innerText()));
  await folhaNota.locator('#cp-cnpj').fill('12.ABC.345/01DE-35'); await pg.waitForTimeout(150);
  cobrar('o CNPJ com letras de julho de 2026 é aceito pela folha', !/não bate com os dígitos/.test(await folhaNota.innerText()));
  await folhaNota.locator('#cp-cnpj').fill('12.ABC.345/01DE-36'); await pg.waitForTimeout(150);
  cobrar('e o de dígito errado é apontado na hora', /não bate com os dígitos/.test(await folhaNota.innerText()));
  await folhaNota.locator('#cp-valor').fill('');
  await folhaNota.locator('#cpi-qtd-0').fill('1');
  await folhaNota.locator('#cp-cnpj').fill('11.222.333/0001-81');
  await pg.waitForTimeout(150);
}
await folhaNota.getByRole('button', { name: /^Registrar$/ }).click();
await pg.waitForTimeout(800);
cobrar('a nota repetida é recusada, dizendo quem já lançou',
  /Nota repetida: esta nota já foi lançada por /.test((await folhaNota.innerText())));
/* A recusa nasce no alto da folha, fora da vista de quem tocou em Registrar: ela
   aparece também logo acima do botão, e sai com o Entendi (fase 266). */
const recusaPerto = pg.locator('#recusa-perto-do-botao');
cobrar('e a recusa fora da vista aparece perto do botão tocado',
  /Nota repetida/.test(await recusaPerto.innerText({ timeout: 1500 }).catch(() => '')));
await recusaPerto.getByRole('button', { name: 'Entendi' }).click().catch(() => {});
await pg.waitForTimeout(300);
cobrar('e sai com o Entendi', (await recusaPerto.count()) === 0);
cobrar('nenhuma exceção no armário', erros.length === 0, erros[0]);

/* A NOTA QUE SE COMPLETA, SE CORRIGE E SE RETIRA, E OS PAPÉIS DELA (fase 342). */
{
  await fechar();
  console.log('\n🧾 A nota que se completa, se corrige e se retira (fase 342)');
  erros.length = 0;
  const pngNota = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/58BAwAI/AL+hc2rNAAAAABJRU5ErkJggg==', 'base64');
  const reais = (t) => Number((/R\$\s?([\d.]+,\d{2})/.exec(t)?.[1] ?? '0').replace(/\./g, '').replace(',', '.'));
  const gasto = async () => reais(await pg.locator('main.conteudo .tile.c-brand').first().innerText().catch(() => ''));
  const cartaoSoro = () => pg.locator('main.conteudo .cartao-nota').filter({ hasText: 'Soro fisiológico' }).first();
  cobrar('a nota com papel mostra a nota e o comprovante, cada um com o olho',
    /Nota fiscal/.test(await pg.locator('main.conteudo .cartao-nota').first().innerText())
      && /Comprovante de pagamento/.test(await pg.locator('main.conteudo .cartao-nota').first().innerText()));
  const antes = await gasto();
  /* Completar: o número que faltava, sem motivo. */
  await cartaoSoro().getByRole('button', { name: 'Completar ou corrigir' }).click(); await pg.waitForTimeout(400);
  const folhaC = pg.locator('.overlay .sheet');
  await folhaC.locator('#cn-nota').fill('4321'); await pg.waitForTimeout(150);
  cobrar('completar o que estava em branco não pede motivo', await folhaC.getByRole('button', { name: 'Completar a nota' }).isEnabled());
  await folhaC.getByRole('button', { name: 'Completar a nota' }).click(); await pg.waitForTimeout(900);
  cobrar('a nota completada diz o que mudou', /O que mudou na nota: 1 mudança/.test(await cartaoSoro().innerText()));
  /* Corrigir: o valor que tinha valor pede o motivo. */
  await cartaoSoro().getByRole('button', { name: 'Completar ou corrigir' }).click(); await pg.waitForTimeout(400);
  await folhaC.locator('#cn-valor').fill('25,00'); await pg.waitForTimeout(150);
  const corrigir = folhaC.getByRole('button', { name: 'Corrigir a nota' });
  cobrar('trocar o valor já lançado pede o motivo, e o botão espera dizendo por quê',
    await corrigir.isDisabled() && /escrever o motivo de trocar o valor total/.test(await folhaC.innerText()));
  await folhaC.locator('#cn-motivo').fill('Digitei 24,00 e a nota diz 25,00.'); await pg.waitForTimeout(150);
  await corrigir.click(); await pg.waitForTimeout(900);
  cobrar('a correção entra, e o gasto soma o valor certo', (await gasto()) === antes + 1,
    `antes ${antes}, depois ${await gasto()}`);
  await cartaoSoro().locator('summary').click(); await pg.waitForTimeout(200);
  cobrar('e a história guarda o valor de antes, com o motivo',
    /valor total: R\$\s?24,00 para R\$\s?25,00\. Motivo: Digitei 24,00/.test(await cartaoSoro().innerText()));
  /* Juntar papel: a nota e o comprovante, na mesma folha. */
  await cartaoSoro().getByRole('button', { name: /Juntar papel/ }).click(); await pg.waitForTimeout(400);
  const folhaJ = pg.locator('.overlay .sheet');
  await folhaJ.locator('#jp-arq-arquivo').setInputFiles([
    { name: 'nota-4321.png', mimeType: 'image/png', buffer: pngNota },
    { name: 'pix.png', mimeType: 'image/png', buffer: pngNota }]);
  await pg.waitForTimeout(1200);
  const tipos = folhaJ.locator('select[aria-label^="O que é o papel"]');
  cobrar('cada papel escolhido tem o seu tipo, a nota primeiro e o comprovante depois',
    (await tipos.count()) === 2 && (await tipos.nth(0).inputValue()) === 'nota' && (await tipos.nth(1).inputValue()) === 'comprovante');
  await folhaJ.getByRole('button', { name: /^Juntar$/ }).click(); await pg.waitForTimeout(1200);
  const soro = await cartaoSoro().innerText();
  cobrar('os dois papéis entram na nota, que passa a dizer com nota e sem o aviso do comprovante',
    /com nota/.test(soro) && /Comprovante de pagamento/.test(soro) && !/sem comprovante/.test(soro), soro.slice(0, 300));
  /* Retirar: sai do gasto e fica na lista. */
  const antesDeRetirar = await gasto();
  await cartaoSoro().getByRole('button', { name: 'Retirar a nota' }).click(); await pg.waitForTimeout(400);
  const folhaR = pg.locator('.overlay .sheet');
  cobrar('retirar sem motivo não grava', await folhaR.getByRole('button', { name: 'Retirar a nota' }).isDisabled());
  await folhaR.locator('textarea').fill('Lancei a mesma nota duas vezes.'); await pg.waitForTimeout(150);
  await folhaR.getByRole('button', { name: 'Retirar a nota' }).click(); await pg.waitForTimeout(900);
  cobrar('a nota retirada sai do gasto', (await gasto()) === antesDeRetirar - 25, `antes ${antesDeRetirar}, depois ${await gasto()}`);
  cobrar('e fica na lista, dizendo quem retirou e o motivo',
    /retirada/.test(await cartaoSoro().innerText()) && /Lancei a mesma nota duas vezes/.test(await cartaoSoro().innerText()));
  await cartaoSoro().getByRole('button', { name: 'Devolver à conta' }).click(); await pg.waitForTimeout(400);
  await pg.locator('.overlay .sheet textarea').fill('Retirei a nota errada.'); await pg.waitForTimeout(150);
  await pg.locator('.overlay .sheet').getByRole('button', { name: 'Devolver a nota' }).click(); await pg.waitForTimeout(900);
  cobrar('a devolvida volta a somar', (await gasto()) === antesDeRetirar);
  /* A chave do DANFE, conferida na folha. */
  await clicar(/Registrar compra/);
  const folhaK = pg.locator('.overlay .sheet');
  await folhaK.locator('#cp-chave').fill('5206 0433 0099 1100 2506 5501 2000 0007 8002 6730 1615'); await pg.waitForTimeout(150);
  cobrar('a chave do DANFE que confere diz o número da nota', /Chave conferida: nota número 780/.test(await folhaK.innerText()));
  await folhaK.locator('#cp-chave').fill('5206 0433 0099 1100 2506 5501 2000 0007 8002 6730 1614'); await pg.waitForTimeout(150);
  cobrar('e a que não confere é apontada, e o Registrar espera',
    /não confere/.test(await folhaK.innerText()) && await folhaK.getByRole('button', { name: /^Registrar$/ }).isDisabled());
  await fechar();
  cobrar('nenhuma exceção na nota que se corrige', erros.length === 0, erros[0]);
}

/* O FINANCEIRO DA CASA (fase 343): o gasto da casa por tipo, as notas de todo tipo, os tipos da
   casa e o fechamento no dia que a casa escolhe. */
{
  console.log('\n💰 O financeiro da casa (fase 343)');
  await trocar('coordenador');
  erros.length = 0;
  cobrar('o Financeiro abre para a coordenação, num menu próprio', await doMais('Financeiro'));
  await pg.waitForTimeout(800);
  const tela = async () => (await pg.locator('main.conteudo').innerText()).replace(/\s+/g, ' ');
  const total = async () => Number(((/R\$\s?([\d.]+,\d{2})/.exec(await pg.locator('.quadro-do-financeiro .quadro-numero').first().innerText()) ?? [])[1] ?? '0').replace(/\./g, '').replace(',', '.'));
  let t = await tela();
  cobrar('o gasto vem por tipo: remédio, material escolar e limpeza', /Medicamentos e farmácia/.test(t) && /Material escolar e pedagógico/.test(t) && /Limpeza e higiene/.test(t));
  /* A casa não compra comida (fase 346): o tipo saiu do gasto. */
  cobrar('sem o tipo Alimentação e despensa no gasto da casa', !/Alimentação e despensa/.test(t));
  cobrar('a nota sem valor não aparece como zero, e o Para conferir a diz', /sem valor lançado/.test(t) && /Para conferir/.test(t) && !/Reparos e manutenção R\$\s?0,00/.test(t));
  cobrar('nenhuma criança no financeiro', !/Alice|Bruno|Kauã|Lara/.test(t));
  /* O quadro do Financeiro (fase 361): o gasto em número grande, as fichas e os seis períodos. */
  {
    const q = pg.locator('.quadro-do-financeiro');
    const tq = (await q.innerText()).replace(/\s+/g, ' ');
    cobrar('o Financeiro abre com o gasto da casa em número grande', /Gasto da casa no período/.test(tq)
      && /R\$\s?[\d.]+,\d{2}/.test(await q.locator('.quadro-numero').innerText()), tq.slice(0, 160));
    cobrar('as fichas dizem o período anterior, o que está a conferir, o maior gasto e as retiradas',
      /O período anterior/.test(tq) && /A conferir/.test(tq) && /O maior gasto/.test(tq) && /Notas retiradas/.test(tq), tq);
    const ficha = q.locator('button.quadro-ficha-botao', { hasText: 'A conferir' });
    if (await ficha.count()) {
      await ficha.click(); await pg.waitForTimeout(700);
      const caixa = await pg.locator('.a-conferir').boundingBox();
      cobrar('tocar em A conferir leva ao que está a conferir', !!caixa && caixa.y < 600, JSON.stringify(caixa));
    }
    await pg.waitForSelector('#t-seis-periodos', { timeout: 6000 }).catch(() => {});
    const seis = pg.locator('section[aria-labelledby="t-seis-periodos"]');
    cobrar('os últimos períodos da casa em colunas, o gasto e as notas',
      (await seis.locator('figure.quadro-colunas').count()) === 2 && (await seis.locator('svg g.coluna').count()) === 12);
    await seis.getByRole('button', { name: 'Ver em tabela' }).click(); await pg.waitForTimeout(250);
    cobrar('e a mesma coisa em tabela, um período por linha', (await seis.locator('tbody tr').count()) === 6);
    await seis.getByRole('button', { name: 'Ver as colunas' }).click(); await pg.waitForTimeout(250);
    cobrar('o quadro do Financeiro não traz criança', !/Alice|Bruno|Kauã|Lara/.test(tq + await seis.innerText()));
    await pg.evaluate(() => window.scrollTo(0, 0));
  }
  /* Tocar no tipo filtra as notas. */
  await pg.locator('.gasto-por-tipo button', { hasText: 'Material escolar e pedagógico' }).click(); await pg.waitForTimeout(300);
  const cartoes = pg.locator('main.conteudo .cartao-nota');
  cobrar('tocar no tipo mostra só as notas dele', (await cartoes.count()) === 1 && /Cadernos/.test(await cartoes.first().innerText()));
  await pg.getByRole('button', { name: 'Ver todas' }).click(); await pg.waitForTimeout(300);
  /* Registrar uma nota de limpeza. */
  const antes = await total();
  await pg.getByRole('button', { name: /Registrar nota/ }).click(); await pg.waitForTimeout(400);
  const folha = pg.locator('.overlay .sheet');
  cobrar('a folha pede o tipo do gasto e espera até ele ser escolhido',
    /escolher o tipo do gasto/.test(await folha.innerText()) && await folha.getByRole('button', { name: /^Registrar$/ }).isDisabled());
  cobrar('a folha não oferece Alimentação e despensa', (await folha.locator('#cp-tipo option', { hasText: 'Alimentação' }).count()) === 0);
  await folha.locator('#cp-tipo').selectOption({ label: 'Limpeza e higiene' }); await pg.waitForTimeout(150);
  await folha.getByRole('button', { name: 'Acrescentar item da nota' }).click();
  cobrar('o item da nota de limpeza não se chama remédio', (await folha.locator('label[for="cpi-med-0"]').innerText()).trim() === 'Item');
  await folha.locator('#cpi-med-0').fill('Rodo e vassoura');
  await folha.locator('#cpi-val-0').fill('35,50');
  await folha.getByRole('button', { name: /^Registrar$/ }).click(); await pg.waitForTimeout(1000);
  cobrar('a nota de limpeza soma no gasto da casa', (await total()) === Math.round((antes + 35.5) * 100) / 100, `antes ${antes}, depois ${await total()}`);
  /* Um tipo da casa. */
  await pg.getByRole('button', { name: 'Tipos de gasto' }).click(); await pg.waitForTimeout(300);
  await pg.locator('#tg-nome').fill('Alimentação e despensa');
  await pg.locator('.overlay .sheet').getByRole('button', { name: 'Criar o tipo' }).click(); await pg.waitForTimeout(800);
  cobrar('o tipo da comida não volta como tipo da casa', /cozinhas/.test(await pg.locator('body').innerText()));
  await pg.locator('#tg-nome').fill('Gás de cozinha');
  await pg.locator('.overlay .sheet').getByRole('button', { name: 'Criar o tipo' }).click(); await pg.waitForTimeout(800);
  cobrar('o tipo novo da casa entra na lista da folha', /Gás de cozinha/.test(await pg.locator('main.conteudo').innerText().catch(() => ''))
    || await (async () => { await pg.getByRole('button', { name: /Registrar nota/ }).click(); await pg.waitForTimeout(300);
      const ok = (await pg.locator('#cp-tipo option', { hasText: 'Gás de cozinha' }).count()) > 0; await fechar(); return ok; })());
  /* O período anterior: terminado, a coordenação fecha; fechado, não entra nota; reabre com motivo. */
  await pg.getByRole('button', { name: 'Período anterior' }).click(); await pg.waitForTimeout(900);
  cobrar('o período anterior, terminado, pede o fechamento', /a fechar/.test(await tela()));
  await pg.getByRole('button', { name: 'Fechar o período' }).first().click(); await pg.waitForTimeout(400);
  await pg.locator('.overlay .sheet').getByRole('button', { name: 'Fechar o período' }).click(); await pg.waitForTimeout(1000);
  t = await tela();
  cobrar('fechado, a tela diz quem fechou e some o Registrar nota', /período fechado/.test(t) && /Fechado por/.test(t)
    && (await pg.getByRole('button', { name: /Registrar nota/ }).count()) === 0);
  await pg.getByRole('button', { name: 'Reabrir o período' }).click(); await pg.waitForTimeout(300);
  const reabrir = pg.locator('.overlay .sheet');
  cobrar('reabrir sem motivo não grava', await reabrir.getByRole('button', { name: /^Reabrir$/ }).isDisabled());
  await reabrir.locator('#rp-motivo').fill('Chegou o comprovante que faltava.');
  await reabrir.getByRole('button', { name: /^Reabrir$/ }).click(); await pg.waitForTimeout(900);
  cobrar('reaberto, o Registrar nota volta', (await pg.getByRole('button', { name: /Registrar nota/ }).count()) > 0);
  /* O dia do fechamento. */
  await pg.getByRole('button', { name: 'Dia do fechamento' }).click(); await pg.waitForTimeout(300);
  await pg.locator('#df-dia').selectOption('25');
  await pg.locator('.overlay .sheet').getByRole('button', { name: 'Gravar o dia' }).click(); await pg.waitForTimeout(900);
  cobrar('com o dia 25, o período vai do dia 26 ao dia 25', /26\/\d{2}\/\d{4} a 25\/\d{2}\/\d{4}/.test(await tela()));
  await pg.getByRole('button', { name: 'Dia do fechamento' }).click(); await pg.waitForTimeout(300);
  await pg.locator('#df-dia').selectOption('0');
  await pg.locator('.overlay .sheet').getByRole('button', { name: 'Gravar o dia' }).click(); await pg.waitForTimeout(900);
  /* A técnica lança e cria tipo, e não fecha nem escolhe o dia. */
  await trocar('equipe_tecnica');
  await doMais('Financeiro'); await pg.waitForTimeout(800);
  cobrar('a técnica lança a nota e não escolhe o dia nem fecha',
    (await pg.getByRole('button', { name: /Registrar nota/ }).count()) > 0
      && (await pg.getByRole('button', { name: 'Dia do fechamento' }).count()) === 0);
  /* A prestação do mês (fase 344): os três formatos saem, e o arquivo é o que diz ser. */
  for (const [nome, inicio, cobra] of [['PDF', '%PDF', 'Prestação de contas do mês'], ['Excel', 'PK', null], ['Word', 'PK', null]]) {
    await pg.getByRole('button', { name: /Baixar a prestação/ }).click(); await pg.waitForTimeout(300);
    const pc = pg.locator('.overlay .sheet');
    await pc.getByRole('button', { name: nome, exact: true }).click();
    const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 15000 }).catch(() => null),
      pc.getByRole('button', { name: `Baixar em ${nome}` }).click()]);
    const caminho = dl ? await dl.path() : null;
    const bytes = caminho ? (await import('node:fs')).readFileSync(caminho) : Buffer.alloc(0);
    const texto = bytes.toString('latin1');
    cobrar(`a prestação sai em ${nome}, e o arquivo é ${nome}`, bytes.length > 500 && texto.startsWith(inicio)
      && (!cobra || /Presta/.test(texto)), dl ? `${dl.suggestedFilename()} ${bytes.length} bytes` : 'nenhum arquivo baixado');
    await pg.waitForTimeout(600);
  }
  cobrar('baixar a prestação deixa o recado do registro', /Exportação registrada/.test(await tela()));
  cobrar('nenhuma exceção no financeiro', erros.length === 0, erros[0]);
}

// ====================================================== A cozinha recebe a lista (fase 162)
/*
 * "SELECIONAR TODOS" GRAVA UM PEDIDO POR CRIANÇA, e o pedido se edita até o dia
 * com o antes guardado. E as refeições da casa contam-se por refeição, nunca
 * por criança.
 */
await fechar();
console.log('\n🥪 A cozinha recebe a lista (fase 162)');
await trocar('educador');
erros.length = 0;
cobrar('a Cozinha abre em "Mais"', await doMais('Cozinha'));
/* O plano de hoje no alto da Cozinha, e os cartões por refeição (fase 286). */
{
  await pg.waitForTimeout(700);
  const plano = (await pg.locator('section.plano-do-dia').innerText().catch(() => '')).replace(/\s+/g, ' ');
  cobrar('o plano de hoje diz quantas crianças estão em casa e as refeições com a hora (fase 286)',
    /crianças? em casa/.test(plano) && /\d{2}:\d{2} Café da manhã/.test(plano), plano.slice(0, 300));
  cobrar('e o que não servir a quem está em casa, com a substituição',
    /NÃO SERVIR|Não servir/i.test(plano) && /Alice: Amendoim/.test(plano) && /no lugar,/.test(plano));
  cobrar('e nenhuma refeição diz chamada feita com zero', !/chamada feita: comeram 0\b/.test(plano));
  await pg.getByRole('tab', { name: 'Refeições' }).click(); await pg.waitForTimeout(900);
  const cartoes = pg.locator('li.refeicao-cartao');
  cobrar('na aba Refeições, um cartão por refeição com os números', (await cartoes.count()) > 0
    && /comeu\s*\d+/.test(await cartoes.first().innerText()));
  await pg.getByRole('tab', { name: 'Pedidos' }).click(); await pg.waitForTimeout(500);
}
cobrar('"Pedir lanche" abre a folha', await clicar(/Pedir lanche/i));
const folhaLote = pg.locator('.overlay .sheet');
await folhaLote.getByRole('button', { name: 'Crianças que eu marcar' }).click();
await folhaLote.getByRole('button', { name: 'Selecionar todos' }).click();
await folhaLote.locator('#pd-fin').fill('Passeio ao museu na quinta.');
const botaoLote = folhaLote.getByRole('button', { name: /^Registrar \d+ pedidos$/ });
cobrar('com todas marcadas, o botão diz quantos pedidos vão sair', (await botaoLote.count()) === 1);
await botaoLote.click();
await pg.waitForTimeout(900);
cobrar('um pedido por criança, e o aviso diz isso', /pedidos registrados, um por criança/.test(await conteudo()));
cobrar('o pedido editado mostra o histórico', await clicar(/^Ver o histórico deste pedido$/));
cobrar('e o histórico tem o antes, o depois e o motivo',
  /Antes:/.test(await folhaLote.innerText()) && /Motivo:/.test(await folhaLote.innerText()));
await fechar();
cobrar('o pedido de hoje em diante se edita', await clicar(/^Editar este pedido$/));
const botaoEditar = pg.locator('.overlay .sheet').getByRole('button', { name: 'Salvar a mudança' });
cobrar('sem motivo, não se edita', await botaoEditar.isDisabled());
await pg.locator('#ed-mot').fill('Mais um colega vai junto.');
await pg.locator('#ed-qtd').fill('2');
await botaoEditar.click();
await pg.waitForTimeout(800);
cobrar('a edição fica registrada', /Pedido editado/.test(await conteudo()));
cobrar('a aba das refeições abre', await clicar(/^Refeições$/, 'main.conteudo .filtros'));
const refeicoes = await conteudo();
cobrar('as refeições vêm por refeição, e dizem que não são de criança',
  /Por refeição/i.test(refeicoes) && /nunca de uma criança/.test(refeicoes));
cobrar('nenhuma exceção na cozinha nova', erros.length === 0, erros[0]);

// ====================================================== Temas e a foto do portão (27/09)
/*
 * O TEMA se escolhe na folha "Cor da tela" (era uma roda de três até a fase 182), e o aparelho lembra.
 * E a FOTO 3×4: a técnica anexa no próprio portão, e o cartão passa a mostrá-la.
 */
await fechar();
console.log('\n🎨 Os temas e a foto do portão (27/09)');
await trocar('equipe_tecnica');
erros.length = 0;
const temaAgora = () => pg.evaluate(() => document.documentElement.getAttribute('data-theme'));
const escolherTema = async (nome) => {
  await abrirCor();
  await pg.waitForTimeout(250);
  await pg.locator('.overlay .sheet button', { hasText: new RegExp(`^${nome}$`) }).click();
  await fecharCor();
  await pg.waitForTimeout(250);
};
await escolherTema('Escuro');
cobrar('o tema vai ao escuro', (await temaAgora()) === 'dark');
cobrar('e o aparelho lembra a escolha',
  (await pg.evaluate(() => localStorage.getItem('rede-acolher.tema'))) === 'dark');
await escolherTema('Colorido');
cobrar('e ao colorido, que também fica lembrado',
  (await temaAgora()) === 'colorido'
  && (await pg.evaluate(() => localStorage.getItem('rede-acolher.tema'))) === 'colorido');
await escolherTema('Rio Grande do Sul');
cobrar('e às cores do Rio Grande do Sul, com a faixa da bandeira embaixo do topo',
  (await temaAgora()) === 'rs'
  && /linear-gradient/.test(await pg.evaluate(() => getComputedStyle(document.querySelector('.appbar')).borderImageSource)));
await escolherTema('Claro');
cobrar('e volta ao claro', (await temaAgora()) === 'light');

cobrar('a técnica abre o portão', await doMais('Portaria'));
await abrirAutorizados();
const semFoto = await pg.getByRole('button', { name: 'Anexar foto 3×4' }).count();
cobrar('o visitante sem foto oferece anexar', semFoto > 0);
await pg.getByRole('button', { name: 'Anexar foto 3×4' }).first().click();
await pg.waitForTimeout(300);
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/58BAwAI/AL+hc2rNAAAAABJRU5ErkJggg==', 'base64');
await pg.locator('#foto-vis-arquivo').setInputFiles({ name: 'rosto.png', mimeType: 'image/png', buffer: png });
await pg.waitForTimeout(400);
await pg.getByRole('button', { name: 'Guardar a foto' }).click();
await pg.waitForTimeout(1200);
cobrar('a foto guardada aparece no cartão',
  (await pg.getByRole('button', { name: /Anexar foto 3×4/ }).count()) < semFoto
  && (await pg.getByRole('button', { name: /Ver a foto 3×4 de .* em tamanho grande/ }).count()) > 0);
await trocar('portaria');
await fechar();
await abrirAutorizados();
/* As fotos chegam uma a uma depois da lista: espera a primeira, até 5 s. */
await pg.getByRole('button', { name: /Ver a foto 3×4 de/ }).first().waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
cobrar('a portaria vê a foto, e não tem como anexar',
  (await pg.getByRole('button', { name: /Ver a foto 3×4 de/ }).count()) > 0
  && (await pg.getByRole('button', { name: /Anexar foto|Trocar a foto/ }).count()) === 0);
cobrar('nenhuma exceção nos temas e no portão', erros.length === 0, erros[0]);

/* O PORTÃO DAS OITO CASAS (fase 354): a portaria vê cada casa com a cor e o nome, abre o portão de
   outra casa, vê quem aguarda e as métricas por casa; a gestão, a Subgerência, a coordenação da casa e o líder da portaria definem o limite. */
console.log('\n🚪 O portão das oito casas (fase 354)');
cobrar('a portaria vê as oito casas no alto, cada uma com o nome', (await pg.locator('.casa-do-portao').count()) === 8
  && (await pg.locator('.casa-do-portao', { hasText: 'ARM4' }).count()) === 1);
cobrar('quem aguarda a casa aparece com a casa escrita', (await pg.locator('.espera .etiqueta-da-casa').count()) >= 1);
await pg.locator('.casa-do-portao', { hasText: 'ARM2' }).click(); await pg.waitForTimeout(900);
cobrar('um toque abre o portão de outra casa', /ARM2/.test(await pg.locator('.visitas-de-hoje .eyebrow').innerText().catch(() => '')));
await pg.getByRole('tab', { name: 'Métricas' }).click(); await pg.waitForTimeout(1500);
/* A portaria do protótipo é o Paulo, o líder da portaria: desde 06/12 (fase 355) ele também
   define o limite, nas oito casas. */
cobrar('as métricas mostram cada casa, e o líder da portaria define o limite',
  (await pg.locator('.cartao-da-casa').count()) === 8 && (await pg.locator('.limite-por-hora').count()) === 1);
cobrar('as métricas não falam de criança', !/acolhid|criança [A-Z]/.test(await pg.locator('.cartoes-das-casas').innerText()));
/* O quadro das métricas (fase 362): o número grande das visitas e as fichas, e as horas em tabela. */
{
  const q = (await pg.locator('.quadro-do-portao').innerText().catch(() => '')).replace(/\s+/g, ' ');
  cobrar('as métricas abrem com as visitas do período em número grande', /Visitas no período/.test(q)
    && /^\d+$/.test((await pg.locator('.quadro-do-portao .quadro-numero').innerText().catch(() => '')).trim()), q.slice(0, 160));
  cobrar('as fichas dizem o tempo médio, a hora de mais movimento, as esperas e a casa com mais visitas',
    /Tempo médio de visita/.test(q) && /Hora de mais movimento/.test(q) && /Esperas com a hora cheia/.test(q)
    && /A casa com mais visitas/.test(q), q);
  cobrar('o quadro das visitas não traz criança', !/acolhid|Alice|Bruno|Kauã|Lara/.test(q));
  const verTabela = pg.locator('.metricas-das-visitas').getByRole('button', { name: 'Ver em tabela' });
  if (await verTabela.count()) {
    await verTabela.click(); await pg.waitForTimeout(250);
    cobrar('as horas e os dias também em tabela', (await pg.locator('.tabela-do-portao').count()) === 2
      && (await pg.locator('.tabela-do-portao').nth(1).locator('tbody tr').count()) === 7);
    await pg.locator('.metricas-das-visitas').getByRole('button', { name: 'Esconder a tabela' }).click();
  } else cobrar('as horas e os dias também em tabela', false, 'sem o Ver em tabela');
}
await pg.getByRole('tab', { name: 'Visitantes' }).click(); await pg.waitForTimeout(500);
await pg.locator('.casa-do-portao', { hasText: 'AI3' }).click(); await pg.waitForTimeout(700);

/* QUEM NÃO ENTRA (fase 356): a técnica marca, no contato da criança, que a pessoa não pode entrar,
   com o motivo; a portaria vê só o nome, a foto e até quando, sem a criança e sem o motivo, e a
   pessoa sai da lista de quem pode entrar. No fim, a técnica encerra a marca, para o resto do
   percurso continuar com a madrinha autorizada. */
console.log('\n⛔ Quem não entra (fase 356)');
{
  await trocar('equipe_tecnica'); erros.length = 0;
  await aba('Acolhidos');
  await pg.locator('main.conteudo button', { hasText: 'Alice' }).first().click(); await pg.waitForTimeout(1300);
  await pg.getByRole('tab', { name: /Família e visitas/ }).click(); await pg.waitForTimeout(700);
  const cartao = pg.locator('main.conteudo .card').filter({ hasText: /Simoni/ }).first();
  const marcar = cartao.getByRole('button', { name: /^Marcar que .* não pode entrar$/ });
  cobrar('a técnica tem, no contato, o Não pode entrar', (await marcar.count()) === 1
    && (await marcar.getAttribute('data-acolhe-abre')) !== null);
  await marcar.click(); await pg.waitForTimeout(400);
  const folha = pg.locator('.overlay .sheet').filter({ hasText: /não pode entrar/ });
  cobrar('a folha diz o que falta antes do motivo',
    (await folha.getByRole('button', { name: 'Marcar que não pode entrar' }).isDisabled()));
  await folha.locator('#qne-motivo').fill('Medida protetiva de afastamento (fictícia).');
  await folha.getByRole('button', { name: 'Marcar que não pode entrar' }).click(); await pg.waitForTimeout(1200);
  const txt = await cartao.innerText();
  cobrar('o contato passa a dizer que não pode entrar, com o motivo para a técnica',
    /Não pode entrar na casa/.test(txt) && /Medida protetiva/.test(txt) && !/Autorizado a visitar/.test(txt), txt.slice(0, 200));
  await trocar('educador');
  await aba('Acolhidos');
  await pg.locator('main.conteudo button', { hasText: 'Alice' }).first().click(); await pg.waitForTimeout(1300);
  await pg.getByRole('tab', { name: /Família e visitas/ }).click(); await pg.waitForTimeout(700);
  const doEducador = await pg.locator('main.conteudo .card').filter({ hasText: /Simoni/ }).first().innerText();
  cobrar('o educador lê a marca e não o motivo', /Não pode entrar na casa/.test(doEducador) && !/Medida protetiva/.test(doEducador));
  await trocar('portaria'); await fechar();
  await pg.locator('.casa-do-portao', { hasText: 'AI3' }).click().catch(() => {}); await pg.waitForTimeout(900);
  const qne = pg.locator('.quem-nao-entra');
  cobrar('a lista de quem não entra nasce recolhida, sem os rostos à vista da fila',
    /Quem não entra nesta casa/i.test(await qne.innerText().catch(() => '')) && !/Simoni/.test(await qne.innerText().catch(() => '')));
  await qne.getByRole('button', { name: 'Ver quem não entra' }).click(); await pg.waitForTimeout(400);
  const tq = await qne.innerText().catch(() => '');
  cobrar('a portaria vê quem não entra, com o nome e sem a criança nem o motivo',
    /Quem não entra nesta casa/i.test(tq) && /Simoni/.test(tq) && !/Alice|protetiva/.test(tq), tq.slice(0, 200));
  await qne.getByRole('button', { name: 'Recolher' }).click(); await pg.waitForTimeout(300);
  await pg.locator('#port-busca').fill('Simoni'); await pg.waitForTimeout(400);
  cobrar('procurar pelo nome avisa que a pessoa não pode entrar, e ela não está entre os autorizados',
    (await qne.locator('[role=alert]').count()) === 1
    && (await pg.locator('.crianca-do-portao', { hasText: 'Simoni' }).count()) === 0);
  await pg.locator('#port-busca').fill('');
  await trocar('equipe_tecnica');
  await aba('Acolhidos');
  await pg.locator('main.conteudo button', { hasText: 'Alice' }).first().click(); await pg.waitForTimeout(1300);
  await pg.getByRole('tab', { name: /Família e visitas/ }).click(); await pg.waitForTimeout(700);
  await pg.locator('main.conteudo .card').filter({ hasText: /Simoni/ }).first()
    .getByRole('button', { name: /^Encerrar o impedimento de/ }).click(); await pg.waitForTimeout(400);
  const fim = pg.locator('.overlay .sheet').filter({ hasText: /volta a poder entrar/ });
  await fim.locator('#qne-motivo').fill('A medida foi revogada (fictício).');
  await fim.getByRole('button', { name: 'Encerrar o impedimento' }).click(); await pg.waitForTimeout(1200);
  cobrar('encerrar a marca devolve a autorização de visita ao contato',
    /Autorizado a visitar/.test(await pg.locator('main.conteudo .card').filter({ hasText: /Simoni/ }).first().innerText()));
  cobrar('nenhuma exceção em quem não entra', erros.length === 0, erros[0]);
  await trocar('portaria'); await fechar();
}

console.log('\n🌙 A folha da noite (fase 357)');
{
  await trocar('educador'); erros.length = 0;
  await aba('Dia');
  const card = pg.locator('main.conteudo .folha-da-noite');
  await card.waitFor({ timeout: 5000 }).catch(() => {});
  cobrar('o Dia da Casa tem a folha da noite', (await card.count()) === 1);
  cobrar('o educador lê e não escreve a folha',
    (await card.getByRole('button', { name: /folha da noite/ }).count()) === 0);
  const ver = card.getByRole('button', { name: 'Ver os telefones' });
  if (await ver.count()) { await ver.click(); await pg.waitForTimeout(300); }
  cobrar('os telefones se ligam com um toque', (await card.locator('a[href="tel:192"]').count()) === 1);
  await card.getByRole('button', { name: 'Ver e imprimir' }).click(); await pg.waitForTimeout(400);
  const papel = pg.locator('.overlay .folha-da-noite-papel');
  const tp = await papel.innerText().catch(() => '');
  cobrar('a folha inteira abre, com os telefones, o que fazer e quem escreveu',
    /SAMU/.test(tp) && /Faltou luz/.test(tp) && /Escrita por/.test(tp), tp.slice(0, 200));
  cobrar('a folha diz de qual casa é, para o papel na parede', /A folha da noite · \S/.test(tp));
  await pg.emulateMedia({ media: 'print' });
  cobrar('no papel sai a folha, sem os botões e sem a tela de baixo',
    (await papel.isVisible()) && !(await papel.locator('.rodape').isVisible())
    && !(await pg.locator('main.conteudo .roteiro-do-turno, main.conteudo nav.filtros').first().isVisible().catch(() => false)));
  cobrar('a marca d\'água vai ao papel também com a folha aberta',
    (await pg.locator('.marca-dagua').count()) === 0
    || await pg.locator('.marca-dagua').first().evaluate((e) => getComputedStyle(e).display !== 'none'));
  await pg.emulateMedia({ media: 'screen' });
  await papel.getByRole('button', { name: 'Fechar' }).click(); await pg.waitForTimeout(300);

  await trocar('equipe_tecnica');
  await aba('Dia');
  await card.waitFor({ timeout: 5000 }).catch(() => {});
  const mudar = card.getByRole('button', { name: 'Mudar a folha da noite' });
  cobrar('a técnica escreve a folha, por um botão que só abre',
    (await mudar.count()) === 1 && (await mudar.getAttribute('data-acolhe-abre')) !== null);
  await mudar.click(); await pg.waitForTimeout(400);
  const ed = pg.locator('.overlay .sheet').filter({ hasText: 'A folha da noite da casa' });
  cobrar('a folha de escrever avisa que vai para a parede, sem nome de criança',
    /vai para a parede/.test(await ed.innerText()) && /Não escreva nome de criança/.test(await ed.innerText()));
  await ed.getByRole('button', { name: 'Acrescentar telefone' }).click();
  const n = await ed.locator('input[id^="fn-nome-"]').count();
  await ed.locator(`#fn-nome-${n - 1}`).fill('Plantão da Defesa Civil');
  cobrar('a folha diz o que falta antes de gravar',
    (await ed.getByRole('button', { name: 'Gravar a folha da noite' }).isDisabled())
    && /Falta completar o nome e o número/.test(await ed.innerText()));
  await ed.locator(`#fn-numero-${n - 1}`).fill('199');
  await ed.getByRole('button', { name: 'Gravar a folha da noite' }).click(); await pg.waitForTimeout(1200);
  const v2 = card.getByRole('button', { name: 'Ver os telefones' });
  if (await v2.count()) { await v2.click(); await pg.waitForTimeout(300); }
  cobrar('o telefone novo aparece na folha', /Defesa Civil/.test(await card.innerText()));
  await card.getByRole('button', { name: 'Ver e imprimir' }).click(); await pg.waitForTimeout(400);
  cobrar('a versão nova diz quem escreveu', /Escrita por Tatiane/.test(await papel.innerText().catch(() => '')));
  await papel.getByRole('button', { name: 'Fechar' }).click(); await pg.waitForTimeout(300);
  cobrar('nenhuma exceção na folha da noite', erros.length === 0, erros[0]);
}

/*
 * O MÊS COMO RASCUNHO E O RELATÓRIO DA INTERNAÇÃO (fase 165).
 *
 * A escala do mês seguinte começa pela do mês anterior, como rascunho que só
 * quem monta vê; e a internação ganhou a escolha do anexo com prévia e
 * categoria, e o relatório completo em Word. Os botões são procurados pelo
 * NOME ACESSÍVEL (lição da 150).
 */
console.log('\n🗓️ O mês como rascunho e o relatório da internação (fase 165)');
await trocar('coordenador');
erros.length = 0;
cobrar('a escala abre', await doMais('escala de plantão'));
cobrar('quem monta a escala tem como repetir o mês anterior',
  (await pg.getByRole('button', { name: 'Repetir a escala do mês anterior' }).count()) > 0);
await pg.getByRole('button', { name: 'Repetir a escala do mês anterior' }).click();
await pg.waitForTimeout(900);
const rascunho = await conteudo();
cobrar('a cópia nasce como rascunho, e diz que ainda não vale',
  /ainda não publicado/.test(rascunho) && /A equipe não vê este rascunho/.test(rascunho),
  rascunho.slice(0, 200));
cobrar('cada linha do rascunho se retira sozinha',
  (await pg.getByRole('button', { name: /^Retirar .* do (diurno|noturno) de/ }).count()) > 0);
await pg.getByRole('button', { name: /^Publicar a escala de/ }).click();
await pg.waitForTimeout(900);
cobrar('publicar leva o rascunho para a escala, e diz quantos',
  /plant(ão|ões) publicados?/.test(await conteudo()));

await trocar('educador');
await doMais('escala de plantão');
cobrar('o educador não monta o mês', (await pg.getByRole('button', { name: 'Repetir a escala do mês anterior' }).count()) === 0);

await trocar('coordenador');
cobrar('a internação abre', await doMais('Internação hospitalar'));
await pg.getByRole('button', { name: /Registrar internação/ }).click();
await pg.waitForTimeout(400);
await pg.locator('#int-p').selectOption({ index: 1 });
await pg.locator('#int-h').fill('Hospital Fictício do Ensaio');
await pg.locator('#int-m').fill('Observação por febre persistente (fictícia).');
await pg.locator('.overlay button').last().click();
await pg.waitForTimeout(900);
await pg.locator('main.conteudo').getByText('Hospital Fictício do Ensaio').first().click();
await pg.waitForTimeout(900);
await pg.getByRole('button', { name: /Escrever no diário/ }).click();
await pg.waitForTimeout(400);
cobrar('o diário oferece selecionar arquivo',
  (await pg.getByRole('button', { name: 'Selecionar arquivo' }).count()) > 0);
await pg.locator('#dia-x').fill('Visita da manhã; dormiu bem e aceitou o café.');
await pg.locator('#dia-anexo-arquivo').setInputFiles({ name: 'receita.png', mimeType: 'image/png', buffer: png });
await pg.waitForTimeout(500);
cobrar('a foto aparece em miniatura antes de sair do aparelho, com Ver e Tirar',
  (await pg.locator('.overlay .anexo-cartao img').count()) === 1
  && (await pg.locator('.overlay .anexo-cartao').getByRole('button', { name: 'Ver' }).count()) === 1
  && (await pg.getByRole('button', { name: 'Tirar o anexo 1' }).count()) === 1);
cobrar('a imagem pequena vai como veio, sem ser reduzida',
  !/reduzida de/.test(await corpo()) && /receita\.png/.test(await corpo()));
/*
 * A FOTO GRANDE SAI REDUZIDA (decisão de 28/09, fase 175): uma foto de câmera de
 * 4000 por 3000 pixels, feita aqui mesmo no navegador, passa pela prévia já
 * reduzida, e diz de quanto era.
 */
await pg.getByRole('button', { name: 'Tirar o anexo 1' }).click();
await pg.waitForTimeout(300);
const fotoGrande = Buffer.from(await pg.evaluate(() => {
  const t = document.createElement('canvas'); t.width = 4000; t.height = 3000;
  const c = t.getContext('2d'); const d = c.createImageData(4000, 3000);
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i] = (i * 13) % 251; d.data[i + 1] = (i * 7) % 241; d.data[i + 2] = (i * 3) % 239; d.data[i + 3] = 255;
  }
  c.putImageData(d, 0, 0);
  return t.toDataURL('image/jpeg', 0.95).split(',')[1];
}), 'base64');
await pg.locator('#dia-anexo-arquivo').setInputFiles({ name: 'certidao-da-camera.jpg', mimeType: 'image/jpeg', buffer: fotoGrande });
await pg.waitForTimeout(1500);
const previaGrande = await corpo();
cobrar(`a foto de câmera (${(fotoGrande.length / 1048576).toFixed(1)} MB) sai reduzida, e a prévia diz de quanto era`,
  /certidao-da-camera\.jpg · [\d,.]+ (KB|MB) \(reduzida de [\d,.]+ MB para enviar\)/.test(previaGrande),
  previaGrande.match(/certidao-da-camera[^\n]{0,80}/)?.[0]);
await pg.getByRole('button', { name: 'Tirar o anexo 1' }).click();
await pg.waitForTimeout(300);
await pg.locator('#dia-anexo-arquivo').setInputFiles({ name: 'receita.png', mimeType: 'image/png', buffer: png });
await pg.waitForTimeout(500);
cobrar('sem dizer que documento é, não salva',
  await pg.locator('.overlay button', { hasText: /^Salvar$/ }).isDisabled());
await pg.locator('#dia-cat').selectOption('receita');
await pg.locator('.overlay button', { hasText: /^Salvar$/ }).click();
await pg.waitForTimeout(900);
cobrar('o registro diz que documento veio junto', /receita\.png \(receita\)/.test(await conteudo()));
await pg.getByRole('button', { name: /Relatório completo da internação/ }).click();
await pg.waitForTimeout(900);
const relatorio = await corpo();
cobrar('o relatório tem o motivo, os registros do dia e os anexos',
  /Relatório de internação hospitalar/i.test(relatorio) && /Motivo da internação/i.test(relatorio)
  && /Registros de/i.test(relatorio) && /Anexo 1\. Receita, receita\.png/.test(relatorio),
  relatorio.slice(0, 300));
cobrar('e baixa em Word, com finalidade', (await pg.getByRole('button', { name: 'Baixar em Word' }).count()) > 0);
await fechar();
/* A Enfermagem baixa o relatório também (decisão de 27/09, §10 item 12). */
await trocar('enfermagem');
await doMais('Internação hospitalar');
await pg.locator('main.conteudo').getByText('Hospital Fictício do Ensaio').first().click();
await pg.waitForTimeout(900);
cobrar('a Enfermagem tem o relatório completo da internação',
  (await pg.getByRole('button', { name: /Relatório completo da internação/ }).count()) > 0);
cobrar('nenhuma exceção no rascunho e na internação', erros.length === 0, erros[0]);

/*
 * A ALERGIA E A RESTRIÇÃO TÊM PORTA (fase 166). A simulação do ciclo achou que
 * não havia como cadastrar nenhuma das duas; a técnica registra e encerra no
 * perfil, e o educador lê sem os botões.
 */
console.log('\n🥛 A alergia e a restrição alimentar no perfil (fase 166)');
await trocar('equipe_tecnica');
erros.length = 0;
await aba('Acolhidos');
await clicar(/Alice/);
await pg.getByRole('tab', { name: 'Saúde' }).click().catch(() => {});
await pg.waitForTimeout(500);
cobrar('a técnica tem como registrar restrição alimentar',
  (await pg.getByRole('button', { name: /Registrar restrição alimentar/ }).count()) > 0);
await pg.getByRole('button', { name: /Registrar restrição alimentar/ }).click();
await pg.waitForTimeout(400);
await pg.locator('#sr-rest').fill('Amendoim do ensaio');
await pg.locator('#sr-subs').fill('Castanha de caju');
await pg.locator('.overlay button', { hasText: /^Registrar$/ }).click();
await pg.waitForTimeout(900);
cobrar('a restrição registrada aparece no perfil', /Amendoim do ensaio/.test(await conteudo()));
await pg.getByRole('button', { name: /Encerrar a restrição Amendoim do ensaio/ }).click();
await pg.waitForTimeout(400);
cobrar('encerrar pede o motivo antes', await pg.locator('.overlay button', { hasText: /^Encerrar$/ }).isDisabled());
await pg.locator('#sf-motivo').fill('Registrada só para o ensaio.');
await pg.locator('.overlay button', { hasText: /^Encerrar$/ }).click();
await pg.waitForTimeout(900);
cobrar('encerrada, sai do perfil', !/Amendoim do ensaio/.test(await conteudo()));
await trocar('educador');
await aba('Acolhidos');
await clicar(/Alice/);
await pg.getByRole('tab', { name: 'Saúde' }).click().catch(() => {});
await pg.waitForTimeout(500);
cobrar('o educador não tem os botões de registrar',
  (await pg.getByRole('button', { name: /Registrar alergia ou condição|Registrar restrição alimentar/ }).count()) === 0);
cobrar('nenhuma exceção na alergia e na restrição', erros.length === 0, erros[0]);

/*
 * O §39 NA TELA (fase 168): a sessão que termina com texto escrito, e o
 * botão voltar. Antes, o único caminho depois do 401 era Sair, que desmonta a
 * tela; e o voltar do celular saía da página, levando a sessão e o texto.
 */
console.log('\n⏳ A sessão que termina com a tela aberta, e o botão voltar (fase 168)');
const TEXTO_168 = 'Escrito antes de a sessão terminar';
await trocar('equipe_tecnica');
await aba('Acolhidos');
await clicar(/Alice/);
await pg.getByRole('tab', { name: 'Saúde' }).click();
await pg.waitForTimeout(400);
await pg.getByRole('button', { name: /Registrar restrição alimentar/ }).click();
await pg.waitForTimeout(400);
await pg.locator('#sr-rest').fill(TEXTO_168);
await pg.evaluate(() => history.back());
await pg.waitForTimeout(600);
cobrar('o voltar com uma folha aberta não fecha a folha nem perde o texto',
  (await pg.locator('#sr-rest').count()) > 0 && (await pg.locator('#sr-rest').inputValue()) === TEXTO_168);
await pg.evaluate(() => window.__ensaioVencerSessao());
await pg.locator('.overlay button', { hasText: /^Registrar$/ }).click();
await pg.waitForTimeout(900);
cobrar('a sessão que termina abre a entrada por cima da tela',
  (await pg.getByRole('heading', { name: /Sua sessão terminou/ }).count()) > 0);
cobrar('e o texto escrito continua na tela', (await pg.locator('#sr-rest').inputValue()) === TEXTO_168);
cobrar('entra-se de novo na MESMA conta',
  (await pg.locator('#sessao-email').inputValue()) === 'tecnica.ai3@paodospobres.dev',
  await pg.locator('#sessao-email').inputValue());
await pg.locator('#sessao-senha').fill('senha-dev-123');
await pg.getByRole('button', { name: /Entrar e continuar/ }).click();
await pg.waitForTimeout(900);
cobrar('depois de entrar, a folha de entrada sai',
  (await pg.getByRole('heading', { name: /Sua sessão terminou/ }).count()) === 0);
await pg.locator('.overlay button', { hasText: /^Registrar$/ }).click();
await pg.waitForTimeout(900);
cobrar('e o registro que tinha ficado para trás é salvo', new RegExp(TEXTO_168).test(await conteudo()));

await aba('Dia');
await aba('Acolhidos');
await pg.evaluate(() => history.back());
await pg.waitForTimeout(700);
cobrar('o voltar do navegador volta de tela, sem sair do sistema',
  /Dia/.test(await pg.locator('nav.tabbar button.on').first().innerText().catch(() => '')));
cobrar('nenhuma exceção na sessão e no voltar', erros.length === 0, erros[0]);

/*
 * AS DECISÕES DE 28/09 (fase 173): a ATA do fim de semana que o Líder Diurno
 * fecha na segunda, e a criança que chega de noite pelo plantão.
 */
console.log('\n🌙 A ATA do fim de semana e a chegada de noite (fase 173)');
await fechar();
await trocar('lider_diurno');
if (!(await aba('ATA'))) await doMais('ATA');
cobrar('o Líder Diurno vê as ATAs de dias anteriores ainda abertas',
  (await pg.getByRole('region', { name: /ATAs de dias anteriores ainda abertas/ }).count()) > 0);
await pg.getByRole('button', { name: /Abrir a ATA diurna de/ }).first().click();
await pg.waitForTimeout(900);
cobrar('e abre a de sábado, com o botão de fechar', /ATA diurna/.test(await conteudo())
  && (await pg.getByRole('button', { name: /Fechar a ATA da casa/ }).count()) > 0);
await trocar('educador');
if (!(await aba('ATA'))) await doMais('ATA');
cobrar('o educador não recebe a lista de fechar',
  (await pg.getByRole('region', { name: /ATAs de dias anteriores ainda abertas/ }).count()) === 0);
await aba('Acolhidos');
await pg.getByRole('button', { name: /Chegou uma criança agora/ }).click();
await pg.waitForTimeout(400);
await pg.getByRole('button', { name: /Registrar a chegada/ }).click();
await pg.waitForTimeout(500);
cobrar('sem o nome, a chegada diz o que falta', /nome como a criança se apresentou/.test(await corpo()));
await pg.locator('#chegada-nome').fill('Pedro da Noite (fictício)');
await pg.locator('#chegada-idade').fill('8');
await pg.locator('#chegada-quem').fill('Conselho Tutelar, plantão noturno');
await pg.getByRole('button', { name: /Registrar a chegada/ }).click();
await pg.waitForTimeout(900);
cobrar('a criança que chegou entra na lista da casa', /Pedro da Noite/.test(await conteudo()));
cobrar('nenhuma exceção na ATA do fim de semana e na chegada', erros.length === 0, erros[0]);

/*
 * AS ATAS DO DIA EM SEQUÊNCIA (pedido de 28/09, fase 174): no arquivo, o filtro
 * de turno e a leitura das folhas uma depois da outra, para coordenação,
 * técnica e líderes.
 */
console.log('\n📖 As ATAs do dia em sequência, com o filtro de turno (fase 174)');
await fechar();
await trocar('coordenador');
if (!(await aba('ATA'))) await doMais('ATA');
await pg.getByRole('tab', { name: /Atas do Mês/ }).click();
await pg.waitForTimeout(900);
/* Ontem, pela data, e não pela posição na lista: a semana de uma segunda-feira só tem hoje. */
cobrar('o arquivo abre nos últimos 30 dias (decisão de 28/09)',
  (await pg.getByRole('tab', { name: /^Últimos 30 dias$/ }).getAttribute('aria-selected')) === 'true');
const ONTEM_174 = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })
  .format(new Date(Date.now() - 86400000));
await pg.getByRole('tab', { name: /^Um dia$/ }).click();
await pg.waitForTimeout(500);
await pg.locator('#arq-data').fill(ONTEM_174);
await pg.waitForTimeout(1100);
await pg.getByRole('button', { name: /^Ler o dia em sequência$/ }).first().click();
await pg.waitForTimeout(1200);
const sequencia = await pg.locator('.overlay .sheet').innerText();
cobrar('a leitura abre o dia com a diurna e depois a noturna',
  sequencia.indexOf('ATA diurna de') >= 0 && sequencia.indexOf('ATA noturna de') > sequencia.indexOf('ATA diurna de'),
  sequencia.slice(0, 160));
/* O que a equipe escreveu muda conforme o dia (o livro fictício da 206 escolhe a nota pela
   data, e depois da meia-noite "ontem" é outro dia): a cobrança confere a seção dos registros
   com a hora e o nome de quem escreveu, e não uma frase. */
cobrar('e cada ATA vem como a folha, com o que a equipe escreveu',
  /REGISTROS DA EQUIPE NO TURNO\s+\d{2}:\d{2}\. .{12,}/.test(sequencia),
  sequencia.slice(0, 300));
await fechar();
await pg.getByRole('tab', { name: /^Só noturno$/ }).click();
await pg.waitForTimeout(400);
cobrar('só noturno: as capas diurnas saem do arquivo',
  (await pg.locator('main.conteudo .bloco', { hasText: 'Turno diurno' }).count()) === 0
  && (await pg.locator('main.conteudo .bloco', { hasText: 'Turno noturno' }).count()) > 0);
await pg.getByRole('button', { name: /Ler o dia em sequência, só o noturno/ }).click();
await pg.waitForTimeout(1200);
const soNoite = await pg.locator('.overlay .sheet').innerText();
cobrar('e a leitura traz só a noturna', /ATA noturna de/.test(soNoite) && !/ATA diurna de/.test(soNoite));
await fechar();
await trocar('educador');
if (!(await aba('ATA'))) await doMais('ATA');
await pg.getByRole('tab', { name: /Atas do Mês/ }).click();
await pg.waitForTimeout(900);
cobrar('o educador folheia o arquivo, sem a leitura em sequência',
  (await pg.getByRole('button', { name: /em sequência/ }).count()) === 0);
cobrar('nenhuma exceção na leitura em sequência', erros.length === 0, erros[0]);

console.log('\n🏛️ A Subgerência — as oito casas (fase 176)');
/* O gestor vê, na Equipe, quem é a Subgerência e o botão que a põe ou tira. */
await trocar('gestor_geral');
cargoAtual = 'gestor_geral';
if (!(await aba('Equipe'))) await doMais('Equipe');
const equipe176 = await conteudo();
cobrar('a Equipe do gestor mostra a Subgerência, com as oito casas',
  /Graça Vieira/.test(equipe176) && /Subgerente/.test(equipe176));
/* Desde a 388 o botão mora no Mais ações de cada cartão: abrem-se todos, e procura-se o botão. */
for (const sm of await pg.locator('li.membro details.mais-acoes > summary').all()) {
  await sm.click(); await pg.waitForTimeout(60);
}
cobrar('e oferece tornar Subgerência quem é da coordenação de uma casa',
  (await pg.getByRole('button', { name: /^Tornar Subgerente$/ }).count()) > 0);
cobrar('no cartão da Equipe, um botão à vista e o resto no Mais ações (fase 388)',
  await pg.locator('li.membro').evaluateAll((ls) => ls.every((l) => {
    const fora = [...l.querySelectorAll(':scope > .membro-acoes > button.btn')];
    return fora.length <= 1;
  })));
/* O Desativar abre a folha do motivo, com o campo à vista, e não a caixa do navegador (fase 389). */
{
  let caixa = false;
  const viu = () => { caixa = true; };
  pg.on('dialog', viu);
  await pg.getByRole('button', { name: /^Desativar$/ }).first().click();
  await pg.waitForTimeout(300);
  const folha = pg.locator('.sheet').filter({ has: pg.locator('#motivo-txt') });
  const abriu = await folha.isVisible();
  const falta = abriu ? await folha.locator('.o-que-falta').innerText().catch(() => '') : '';
  cobrar('o Desativar pede o motivo numa folha, com o que falta dito (fase 389)',
    abriu && !caixa && /motivo/.test(falta), falta || 'a folha não abriu');
  /* A recusa com a folha aberta (fase 394): a frase nasce na página de trás, coberta pela
     folha, e tem de aparecer perto do botão, com o que a pessoa escreveu ainda no campo. */
  if (abriu) {
    const sinal = pg.getByRole('button', { name: /simular sem sinal/i }).first();
    await folha.getByRole('button', { name: /^Cancelar$/ }).click();
    await sinal.click();
    await pg.getByRole('button', { name: /^Desativar$/ }).first().click();
    await folha.locator('#motivo-txt').fill('Encerrou o contrato (fictício).');
    await folha.getByRole('button', { name: /^Desativar$/ }).click();
    const perto = pg.locator('#recusa-perto-do-botao');
    const viuARecusa = await perto.waitFor({ timeout: 3000 }).then(() => true, () => false);
    cobrar('recusada com a folha aberta, a frase aparece perto do botão e o motivo continua escrito (fase 394)',
      viuARecusa && /NÃO foi salvo/.test(await perto.innerText())
        && (await folha.locator('#motivo-txt').inputValue()).startsWith('Encerrou'));
    if (viuARecusa) await perto.getByRole('button', { name: 'Entendi' }).click();
    await folha.getByRole('button', { name: /^Cancelar$/ }).click();
    await pg.getByRole('button', { name: /voltar|sem sinal/i }).and(pg.locator('.troca-cargo-sinal')).first().click();
  }
  pg.off('dialog', viu);
}
/* A própria Subgerência entra pela conta dela. Recarregar zera o
   servidor de mentira, e por isso este é o último passo. */
erros.length = 0;
await pg.goto(`file://${ARQUIVO}`);
await pg.waitForTimeout(900);
await pg.getByRole('button', { name: /^Subgerente$/ }).click();
await pg.getByRole('button', { name: /Entrar no sistema/i }).click();
await pg.waitForTimeout(1400);
cargoAtual = 'coordenacao_geral';
/* No celular o cargo está na folha da conta, aberta pelo círculo (fase 184). */
{
  const conta = pg.getByRole('button', { name: /^Minha conta/ });
  const naFolha = await conta.isVisible();
  if (naFolha) { await conta.click(); await pg.waitForTimeout(300); }
  cobrar('o topo diz Subgerente',
    /Subgerente/.test(await pg.locator(naFolha ? '.overlay .sheet' : 'header.appbar').innerText()));
  await fechar();
}
const unidades176 = await conteudo();
cobrar('ela abre nas unidades, para escolher a casa', /unidades no seu alcance/i.test(unidades176), unidades176.slice(0, 120));
cobrar('e alcança as oito', (await pg.locator('main.conteudo button.card.row').count()) === 8);
await pg.locator('main.conteudo button.card.row', { hasText: 'AI3' }).first().click();
await pg.waitForTimeout(1400);
cobrar('escolhida a Casa 03, o dia dela abre', /AI3/.test(await conteudo()));
cobrar('nenhuma exceção na Subgerência', erros.length === 0, erros[0]);

/*
 * O QUE MUDOU DESDE O MEU ÚLTIMO PLANTÃO (fase 186): um cartão no alto do Dia,
 * aberto na primeira vez de cada plantão, que vira uma linha depois de
 * "Entendi". O "já li" é por PESSOA: a colega que entra depois no mesmo
 * aparelho vê o cartão aberto. E a porta só aparece para quem abre a tela.
 */
console.log('\n🔁 O que mudou desde o meu último plantão (fase 186)');
await pg.evaluate(() => { try { Object.keys(localStorage).filter((k) => k.startsWith('rede-acolher.o-que-mudou.'))
  .forEach((k) => localStorage.removeItem(k)); } catch { /* sem armazenamento */ } });
await trocar('educador');
await aba('Dia');
const cartao186 = pg.locator('section.o-que-mudou');
cobrar('o educador encontra o cartão no alto do Dia', (await cartao186.count()) === 1);
/* O CARTÃO CURTO (fase 315): quem ainda não leu vê quantas coisas mudaram, o remédio que
   mudou e o recado do turno, sem o Entendi; a primeira tarefa da linha do dia fica a menos
   de duas telas do topo. O Ver o que mudou abre tudo, como era. */
const curto315 = (await cartao186.count()) ? await cartao186.innerText() : '';
cobrar('ele nasce curto: diz quantas coisas mudaram e o recado do turno, e não tem o Entendi',
  /ocorrência/.test(curto315) && /O que ficou para o próximo turno/.test(curto315)
  && (await cartao186.getByRole('button', { name: 'Entendi' }).count()) === 0, curto315.slice(0, 300));
const topoDaLinha315 = await pg.locator('ol.linha li.ev').first()
  .evaluate((e) => Math.round(e.getBoundingClientRect().top + window.scrollY)).catch(() => 99999);
cobrar('e a primeira tarefa da linha do dia fica a menos de 1.200 px do topo', topoDaLinha315 < 1200, `${topoDaLinha315} px`);
await cartao186.getByRole('button', { name: 'Ver o que mudou' }).click(); await pg.waitForTimeout(300);
/* O Fechar devolve ao cartão curto SEM marcar como lido: o `ensaio:cabe` achou o cartão
   aberto sem volta nenhuma, só com o Entendi. */
await cartao186.getByRole('button', { name: 'Fechar', exact: true }).click(); await pg.waitForTimeout(300);
cobrar('o Fechar do cartão aberto volta ao curto, sem marcar como lido',
  (await cartao186.getByRole('button', { name: 'Ver o que mudou' }).count()) === 1
  && (await cartao186.getByRole('button', { name: 'Entendi' }).count()) === 0);
await cartao186.getByRole('button', { name: 'Ver o que mudou' }).click(); await pg.waitForTimeout(300);
const texto186 = (await cartao186.count()) ? await cartao186.innerText() : '';
/* Desde a 310 o cartão sai do que a casa registrou: cada ocorrência dele está na lista das
   Ocorrências, com quem a registrou, e a ATA anterior traz as linhas de quem as escreveu. */
cobrar('ele diz as ocorrências com quem registrou, e a ATA anterior com quem escreveu',
  /registrada por/.test(texto186) && /O que ficou para o próximo turno/.test(texto186)
  && /linhas? da equipe/.test(texto186), texto186.slice(0, 300));
cobrar('e não oferece a Saúde a quem não a abre',
  (await cartao186.getByRole('button', { name: 'Abrir a Saúde' }).count()) === 0);
await cartao186.getByRole('button', { name: 'Entendi' }).click();
await pg.waitForTimeout(300);
cobrar('depois de Entendi, vira a linha que reabre',
  (await pg.locator('section.o-que-mudou').count()) === 0
  && (await pg.getByRole('button', { name: /^O que mudou desde o seu último plantão/ }).count()) === 1);
await trocar('enfermagem');
await aba('Dia');
await pg.locator('section.o-que-mudou').getByRole('button', { name: 'Ver o que mudou' }).click().catch(() => {});
await pg.waitForTimeout(300);
cobrar('a Enfermagem, no mesmo aparelho, encontra o cartão para ler, com a porta da Saúde',
  (await pg.locator('section.o-que-mudou').count()) === 1
  && (await pg.locator('section.o-que-mudou').getByRole('button', { name: 'Abrir a Saúde' }).count()) === 1);
await trocar('educador');
await aba('Dia');
cobrar('e o educador, de volta, continua com ele fechado', (await pg.locator('section.o-que-mudou').count()) === 0);
await trocar('gestor_geral');
await aba('Dia');
cobrar('o gestor não tem a folha do plantão',
  (await pg.getByRole('button', { name: /^O que mudou desde o seu último plantão/ }).count()) === 0
  && (await pg.locator('section.o-que-mudou').count()) === 0);
/* O que aparece no cartão alguém escreveu (fase 310): o educador registra a ocorrência pela
   folha, com a hora do fato e quem estava, e ela chega ao cartão e ao detalhe com o nome dele. */
await trocar('educador');
if (!(await aba('Ocorrências'))) await doMais('Ocorrências');
await pg.getByRole('button', { name: /Registrar ocorrência/ }).first().click(); await pg.waitForTimeout(600);
const fo = pg.locator('.overlay').last();
await fo.getByRole('button', { name: 'Conflito ou agressão' }).click();
await fo.locator('#oc-fato').fill('Discussão na sala por causa do controle da televisão; separados e acalmados (ensaio 310).');
await fo.locator('#oc-med').fill('Conversa com os dois, cada um num canto da sala.');
await fo.locator('#oc-presentes').fill('Joana e Mário, no plantão');
await fo.getByRole('button', { name: /Abrir ocorrência e avisar/ }).click(); await pg.waitForTimeout(1300);
const lista310 = await pg.locator('main').innerText();
cobrar('a ocorrência registrada pela folha entra na lista com quem abriu', /Conflito ou agressão/.test(lista310));
const cartaoOc = pg.locator('article, li, .card').filter({ hasText: 'Conflito ou agressão' }).first();
await cartaoOc.getByRole('button', { name: 'Abrir detalhes' }).click(); await pg.waitForTimeout(900);
const det310 = await pg.locator('main').innerText();
cobrar('o detalhe diz quando aconteceu e quem registrou, e quem estava presente',
  /Aconteceu em .* às \d\d:\d\d/.test(det310) && /registrado por/.test(det310) && /Joana e Mário, no plantão/.test(det310),
  det310.slice(det310.indexOf('Aconteceu'), det310.indexOf('Aconteceu') + 300));
await aba('Dia');
const linha310 = pg.getByRole('button', { name: /^O que mudou desde o seu último plantão/ });
if (await linha310.count()) { await linha310.click(); await pg.waitForTimeout(500); }
const doCartao = await pg.locator('main').innerText();
cobrar('e chega ao cartão do que mudou, com o nome de quem registrou',
  /Conflito ou agressão[\s\S]{0,120}registrada por/.test(doCartao), doCartao.slice(0, 400));
/* O bloco seguinte começa no cargo em que o anterior terminava (o gestor). */
await trocar('gestor_geral');
cobrar('nenhuma exceção na folha do plantão', erros.length === 0, erros[0]);

/*
 * A SAÚDE DA IMPLANTAÇÃO (fase 185): da Subgerência e do Gestor, e não
 * da coordenação de uma casa. A tela diz cada sinal com a frase do servidor, e
 * a restauração conferida há quarenta dias aparece como ATENÇÃO.
 */
console.log('\n🩺 A saúde da implantação (fase 185)');
cobrar('a Subgerência abre a saúde da implantação', await doMais('Saúde da implantação'));
const saude185 = await conteudo();
cobrar('ela diz o relógio, o backup, o e-mail e a fila do Drive',
  ['O relógio das 5h', 'O backup da madrugada', 'O e-mail', 'A fila do Drive', 'A restauração conferida']
    .every((t) => saude185.includes(t)), saude185.slice(0, 300));
cobrar('e a restauração de quarenta dias é atenção, com o que fazer',
  /Atenção/.test(saude185) && /uma vez por mês/.test(saude185));
cobrar('nenhuma exceção na saúde da implantação', erros.length === 0, erros[0]);
await pg.goto(`file://${ARQUIVO}`);
await pg.waitForTimeout(900);
/* A entrada abre vazia (fase 188): o atalho do protótipo preenche o Marcelo. */
await pg.getByRole('button', { name: 'Marcelo Barbosa' }).click();
await pg.getByRole('button', { name: /Entrar no sistema/i }).click();
await pg.waitForTimeout(1200);
await trocar('coordenador');
cobrar('a coordenação de uma casa não tem a porta', !(await doMais('Saúde da implantação')));
await trocar('gestor_geral');
cobrar('o Gestor Geral tem', await doMais('Saúde da implantação'));


/*
 * A ENTRADA E O ESQUECI MINHA SENHA (fase 188): a tela abre vazia, com e-mail
 * e senha juntos; o esqueci responde igual para qualquer e-mail, e o link
 * (no protótipo, o botão que mostra o link que iria por e-mail) leva a criar
 * uma senha nova; a senha nova entra e a antiga não.
 */
console.log('\n🔑 A entrada e o esqueci minha senha (fase 188)');
await pg.evaluate(() => { try { sessionStorage.clear(); } catch { /* sem armazenamento */ } });
await pg.goto(`file://${ARQUIVO}`);
await pg.waitForTimeout(900);
cobrar('a entrada abre com e-mail e senha juntos, em branco',
  (await pg.locator('#email').inputValue()) === '' && (await pg.locator('#senha').inputValue()) === '');
cobrar('e sem o código das duas etapas', !/autenticador/i.test(await corpo()));
await pg.getByRole('button', { name: 'Esqueci minha senha' }).click();
await pg.locator('#email-esqueci').fill('educador.ai3@paodospobres.dev');
await pg.getByRole('button', { name: 'Enviar o link para o meu e-mail' }).click();
await pg.waitForTimeout(500);
cobrar('o pedido diz que o link vale uma hora e serve uma vez', /vale uma hora e serve uma vez/.test(await corpo()));
await pg.getByRole('link', { name: /Abrir o link que iria por e-mail/ }).click();
await pg.waitForTimeout(1200);
cobrar('o link abre a tela de criar uma senha nova, da conta certa',
  /Criar uma senha nova/.test(await corpo()) && /educador\.ai3@paodospobres\.dev/.test(await corpo()));
await pg.locator('#senha').fill('Senha-nova-do-mario!');
await pg.locator('#repetida').fill('Senha-nova-do-mario!');
await pg.getByRole('button', { name: 'Criar senha e entrar' }).click();
await pg.waitForTimeout(1500);
cobrar('a senha nova entra direto', (await pg.locator('header.appbar').count()) === 1);
{
  const conta = pg.getByRole('button', { name: /^Minha conta/ });
  if (await conta.isVisible()) { await conta.click(); await pg.waitForTimeout(300); }
  await pg.getByRole('button', { name: 'Sair', exact: true }).first().click();
  await pg.waitForTimeout(800);
}
await pg.locator('#email').fill('educador.ai3@paodospobres.dev');
await pg.locator('#senha').fill('senha-dev-123');
await pg.getByRole('button', { name: /Entrar no sistema/i }).click();
await pg.waitForTimeout(800);
cobrar('a senha antiga não entra mais', /inválidos/.test(await corpo()));
await pg.locator('#senha').fill('Senha-nova-do-mario!');
await pg.getByRole('button', { name: /Entrar no sistema/i }).click();
await pg.waitForTimeout(1200);
cobrar('e a nova entra pela tela de sempre', (await pg.locator('header.appbar').count()) === 1);
cobrar('nenhuma exceção na entrada', erros.length === 0, erros[0]);

/*
 * O AVISO NO CELULAR (fase 189): na folha Minha conta, com o exemplo do que a
 * tela bloqueada mostra (a casa, e nada do aviso). No protótipo nenhum aviso
 * sai, e a folha diz isso em vez de oferecer um botão que não faria nada.
 */
console.log('\n📱 O aviso no celular (fase 189)');
{
  const conta = pg.getByRole('button', { name: /^Minha conta/ });
  const naFolha = await conta.isVisible();
  cobrar('no celular, a conta abre pelo círculo', naFolha);
  if (naFolha) { await conta.click(); await pg.waitForTimeout(400); }
  const folha189 = naFolha ? await pg.locator('.overlay .sheet').innerText() : '';
  cobrar('a folha tem o aviso no celular', /Aviso no celular/.test(folha189), folha189.slice(0, 200));
  cobrar('com o exemplo da tela bloqueada, só a casa',
    /Rede Acolher/.test(folha189) && /Há um aviso para você na Casa 03/.test(folha189));
  cobrar('e o protótipo diz que nenhum aviso sai daqui', /No protótipo nenhum aviso sai/.test(folha189));
  cobrar('sem botão de ligar que não faria nada',
    (await pg.getByRole('button', { name: 'Ligar o aviso neste aparelho' }).count()) === 0);
  await fechar();
}
cobrar('nenhuma exceção no aviso no celular', erros.length === 0, erros[0]);

/*
 * A ACOLHE+AI (fase 192): minimizada em todas as telas; no protótipo, sem
 * modelo, ela responde pelo guia e diz isso. Leva à tela pedida, só entre as
 * que o cargo alcança, e a sugestão de melhoria só é gravada quando a pessoa
 * confirma, com o nome dela. Quem lê as sugestões é a coordenação.
 */
console.log('\n💬 A Acolhe+AI (fase 192)');
{
  const abrir = pg.getByRole('button', { name: /^Abrir a Acolhe\+AI/ });
  cobrar('o botão da Acolhe+AI está na tela', await abrir.isVisible());
  await abrir.click();
  await pg.waitForTimeout(500);
  const painel = pg.locator('.acolhe-painel');
  const perguntar = async (t) => {
    await pg.locator('#acolhe-pergunta').fill(t);
    await painel.getByRole('button', { name: 'Enviar' }).click();
    await pg.waitForTimeout(700);
    return painel.locator('.acolhe-conversa').innerText();
  };
  const r1 = await perguntar('o que você faz?');
  /* Desde a fase 311 (pedido de 11/11), nada de aviso de modo guia: só a fala dela. */
  cobrar('sem o quadro do modo guia, e a resposta não fala em modo guia', !/modo guia/i.test(await painel.innerText()), r1.slice(0, 200));
  const r2 = await perguntar('onde vejo as ocorrências?');
  cobrar('ela explica a tela e oferece o link', (await painel.locator('.acolhe-link', { hasText: /Ocorr/ }).count()) > 0, r2.slice(-200));
  await perguntar('seria bom ter um lembrete de banho na chamada');
  const cartao = painel.locator('.acolhe-proposta').last();
  cobrar('a sugestão vira proposta, sem gravar sozinha', /Registrar esta sugestão/.test(await cartao.innerText())
    && (await cartao.getByRole('button', { name: 'Confirmar' }).count()) === 1);
  await cartao.getByRole('button', { name: 'Confirmar' }).click();
  await pg.waitForTimeout(500);
  cobrar('e, confirmada, sai em nome da pessoa', /Feito, em seu nome/.test(await cartao.innerText()));
  /* O relatório completo pedido pela voz (fase 311, pedido de 11/11): fica no chat, não abre perfil,
     e o relato seguinte, mesmo curto, vira o rascunho para conferir. */
  const antesDoRelatorio = await conteudo();
  const r3 = await perguntar('faz um relatório completo da Alice');
  cobrar('"faz um relatório completo da Alice" fica no chat e pede o relato', /Faço aqui no chat/.test(r3), r3.slice(-200));
  cobrar('e não abre o perfil da criança', (await conteudo()) === antesDoRelatorio);
  await perguntar('a Alice foi à escola, voltou bem e fez o tema');
  cobrar('o relato seguinte vira o rascunho', (await painel.locator('.acolhe-rascunho, [aria-label*="rascunho" i]').count()) > 0
    || /Montei o rascunho/.test(await painel.locator('.acolhe-conversa').innerText()));
  /* A folha Voz da leitura (fase 311): abre, mostra a velocidade e fecha. */
  await painel.getByRole('button', { name: 'Voz da leitura' }).click();
  await pg.waitForTimeout(300);
  const folhaVoz = painel.getByRole('group', { name: 'Voz da leitura' });
  cobrar('a folha Voz da leitura abre com a velocidade', (await folhaVoz.count()) === 1
    && (await folhaVoz.getByRole('button', { name: 'Normal' }).getAttribute('aria-pressed')) === 'true');
  await folhaVoz.getByRole('button', { name: 'Rápida' }).click();
  cobrar('e a velocidade escolhida fica marcada', (await folhaVoz.getByRole('button', { name: 'Rápida' }).getAttribute('aria-pressed')) === 'true');
  await folhaVoz.getByRole('button', { name: 'Calma' }).click();
  await folhaVoz.getByRole('button', { name: 'Normal' }).click();
  await folhaVoz.getByRole('button', { name: 'Fechar' }).click();
  cobrar('e fecha', (await painel.getByRole('group', { name: 'Voz da leitura' }).count()) === 0);
  /* AS RESPOSTAS QUE LEEM (fase 333): sem modelo, ela lê pelas rotas da tela, com o acesso do
     educador, e diz o que está registrado, com o nome da criança e o botão da tela. */
  const ultima = () => painel.locator('.acolhe-linha.acolhe').last().innerText();
  await perguntar('tem dose atrasada?');
  const rDose = await ultima();
  cobrar('"tem dose atrasada?" responde com o registro das doses', /sem confirmação|nenhuma dose passou/.test(rDose)
    && !/undefined|NaN|null/.test(rDose), rDose.slice(0, 200));
  cobrar('e o botão leva ao Dia, a tela da dose do educador', /Abrir O Dia da Casa/.test(rDose));
  await perguntar('quem está de plantão?');
  const rPlantao = await ultima();
  cobrar('"quem está de plantão?" lê a escala do turno', /No plantão (diurno|noturno) de agora|não tem ninguém lançado/.test(rPlantao), rPlantao.slice(0, 200));
  await perguntar('a Alice tem alergia?');
  const rAlergia = await ultima();
  cobrar('"a Alice tem alergia?" diz o que está no perfil dela', /perfil de Alice/.test(rAlergia) && /amendoim/i.test(rAlergia), rAlergia.slice(0, 200));
  await perguntar('cadastrar a alergia da Alice');
  /* O perfil abre primeiro, e o pedido de licença vem depois: espera a fala nova. */
  for (let i = 0; i < 30 && (await ultima()) === rAlergia; i++) await pg.waitForTimeout(200);
  const rCadastrar = await ultima();
  cobrar('e o pedido de cadastrar continua indo ao formulário, e não à resposta',
    rCadastrar !== rAlergia && !/No perfil de Alice está registrado/.test(rCadastrar), rCadastrar.slice(0, 160));
  const recusarMexer = painel.getByRole('button', { name: 'Prefiro eu fazer' });
  /* A licença chega depois do perfil aberto: espera por ela antes de seguir a conversa. */
  for (let i = 0; i < 40 && !(await recusarMexer.isVisible().catch(() => false)); i++) await pg.waitForTimeout(200);
  cobrar('e ela pede licença para abrir o formulário', await recusarMexer.isVisible().catch(() => false));
  await recusarMexer.click().catch(() => undefined);
  await pg.waitForTimeout(400);
  /* POR QUE NÃO CONSIGO, E O QUE ELA NÃO ENTENDEU (fase 334). */
  await perguntar('por que não consigo abrir o cofre?');
  const rPorque = await ultima();
  cobrar('"por que não consigo abrir o cofre?" diz os cargos que abrem, pela regra do alcance',
    /Cofre de acessos abre para estes cargos/.test(rPorque) && /Coordenação/.test(rPorque), rPorque.slice(0, 200));
  await perguntar('xyzzy plim plom da Alice');
  const cartaoNao = painel.locator('.acolhe-proposta').last();
  const txtNao = await cartaoNao.innerText();
  cobrar('o pedido que ela não entendeu vira sugestão para conferir, sem o nome da criança',
    /não entendeu este pedido/.test(txtNao) && !/Alice/.test(txtNao)
    && (await cartaoNao.getByRole('button', { name: 'Não fazer' }).count()) === 1, txtNao.slice(0, 200));
  await cartaoNao.getByRole('button', { name: 'Não fazer' }).click();
  await pg.waitForTimeout(300);
  await perguntar('me leva para a chamada');
  await painel.getByRole('button', { name: 'Minimizar a Acolhe+AI' }).click();
  await pg.waitForTimeout(500);
  cobrar('"me leva para a chamada" abre a chamada', /chamada/i.test(await conteudo()) && (await abrir.isVisible()));
}
cobrar('o educador não tem a porta das sugestões', !(await doMais('Sugestões de melhoria')));
await fechar();
await trocar('coordenador');
cobrar('a coordenação tem a porta das sugestões', await doMais('Sugestões de melhoria'));
{
  const lista = await conteudo();
  cobrar('e lê a sugestão, com o nome de quem sugeriu',
    /lembrete de banho na chamada/.test(lista) && /Mário Silva/.test(lista), lista.slice(0, 300));
}
cobrar('nenhuma exceção na Acolhe+AI', erros.length === 0, erros[0]);

/*
 * A ACOLHE+AI TRABALHANDO NA TELA (fase 193). Numa página à parte, o ensaio
 * põe o roteiro do que um modelo responderia (o `mock.ts` só o lê quando ele
 * existe) e percorre o laço inteiro no navegador: ir à Agenda, pedir licença,
 * abrir o formulário, ler a tela, escrever nos campos à vista, ser RECUSADA
 * ao tentar salvar, fazer a conta e montar a tabela. E o texto que volta
 * humanizado, sem travessão, lista nem negrito.
 */
console.log('\n🖐️ A Acolhe+AI mexendo na tela (fase 193)');
{
  const pgA = await navegador.newPage({ viewport: { width: 1280, height: 900 } });
  const errosA = [];
  pgA.on('pageerror', (e) => errosA.push(e.message));
  const uso = (id, name, input) => ({ type: 'tool_use', id, name, input });
  await pgA.addInitScript(() => {
    const uso = (id, name, input) => ({ type: 'tool_use', id, name, input });
    window.__ACOLHE_ROTEIRO__ = [
      [{ type: 'text', text: 'Claro! Vou abrir a agenda.' }, uso('t1', 'abrir_tela', { tela: 'agenda' })],
      [uso('t2', 'apertar_botao', { botao: 'Marcar compromisso' })],
      [uso('t3', 'ver_tela', {})],
      [uso('t4', 'preencher_campo', { campo: 'O que é', valor: 'Consulta no posto de saúde' }),
       uso('t5', 'preencher_campo', { campo: 'Hora', valor: '14:30' })],
      [uso('t6', 'apertar_botao', { botao: 'Marcar' })],
      [{ type: 'text', text: '## Pronto\n- Preenchi **o que é** e a hora — confira.\n- Quem salva é você.' }],
      [uso('t7', 'calcular', { conta: 'soma(12.5, 7.9, 30)', rotulo: 'Total da nota' }),
       uso('t8', 'montar_tabela', { titulo: 'Notas de outubro', colunas: ['Fornecedor', 'Valor'],
         linhas: [['Farmácia A', 12.5], ['Farmácia B', 37.9]], fonte: 'Notas de compra da Casa 03, 01 a 08/10' })],
      [{ type: 'text', text: 'O total das notas é 50,40.' }],
    ];
  });
  await pgA.goto(`file://${ARQUIVO}`);
  await pgA.waitForTimeout(800);
  await pgA.getByRole('button', { name: 'Marcelo Barbosa' }).click();
  await pgA.getByRole('button', { name: /Entrar no sistema/i }).click();
  await pgA.waitForTimeout(1200);
  await pgA.locator('select.troca-cargo-sel').selectOption('coordenador');
  await pgA.waitForTimeout(900);
  await pgA.getByRole('button', { name: /^Abrir a Acolhe\+AI/ }).click();
  await pgA.waitForTimeout(400);
  const painel = pgA.locator('.acolhe-painel');
  cobrar('com o modelo, o aviso do modo guia não aparece', !(await painel.innerText()).includes('Modo guia'));
  await pgA.locator('#acolhe-pergunta').fill('marca uma consulta no posto amanhã às 14h30');
  await painel.getByRole('button', { name: 'Enviar' }).click();
  await pgA.waitForTimeout(900);
  const licenca = painel.getByRole('group', { name: 'Posso mexer na tela com você?' });
  cobrar('antes de mexer na tela, ela pede licença', await licenca.isVisible());
  cobrar('e já levou à Agenda', /Agenda|Marcar compromisso/.test(await pgA.locator('main.conteudo').innerText()));
  await licenca.getByRole('button', { name: 'Pode mexer' }).click();
  await pgA.waitForTimeout(3500);
  const faixa = pgA.locator('.acolhe-faixa');
  cobrar('mexendo na tela, o painel vira uma faixa e a pessoa vê o trabalho', await faixa.isVisible());
  const folha = pgA.locator('[role="dialog"][aria-labelledby="t-marcar"]');
  cobrar('ela abriu o formulário de marcar compromisso', await folha.isVisible());
  const titulo = await folha.locator('#tit').inputValue().catch(() => '');
  const hora = await folha.locator('#hr').inputValue().catch(() => '');
  cobrar('e escreveu nos campos, à vista', titulo === 'Consulta no posto de saúde' && hora === '14:30', `${titulo} | ${hora}`);
  cobrar('o que ela escreveu fica marcado para a pessoa conferir',
    (await folha.locator('#tit.acolhe-preenchido').count()) === 1);
  const pedidos = await pgA.evaluate(() => window.__ACOLHE_PEDIDOS__ ?? []);
  const resultados = pedidos.flat().flatMap((m) => (Array.isArray(m.content) ? m.content : []))
    .filter((c) => c.type === 'tool_result');
  const daTela = resultados.find((r) => r.tool_use_id === 't3');
  cobrar('ver_tela devolve os campos com o nome que a pessoa lê', /"campo":"O que é"/.test(daTela?.content ?? '')
    && !/acolhe-pergunta|Sua pergunta para a Acolhe/.test(daTela?.content ?? ''), String(daTela?.content).slice(0, 200));
  const salvar = resultados.find((r) => r.tool_use_id === 't6');
  cobrar('o botão que grava é da pessoa: a assistente é recusada', salvar?.is_error === true && /é da pessoa/.test(salvar?.content ?? ''),
    JSON.stringify(salvar));
  cobrar('e nada foi salvo: o formulário continua aberto', await folha.isVisible());
  await faixa.getByRole('button', { name: 'Ver a conversa' }).click();
  await pgA.waitForTimeout(300);
  const conversa = await painel.locator('.acolhe-conversa').innerText();
  cobrar('o texto volta humanizado: sem travessão, título, lista nem negrito',
    /Preenchi o que é e a hora, confira\./.test(conversa) && !/[\u2014#*]|^- /m.test(conversa), conversa.slice(-300));
  await painel.getByRole('button', { name: 'Minimizar a Acolhe+AI' }).click();
  await folha.getByRole('button', { name: 'Cancelar' }).click();
  await pgA.waitForTimeout(300);
  await pgA.getByRole('button', { name: /^Abrir a Acolhe\+AI/ }).click();
  await pgA.locator('#acolhe-pergunta').fill('quanto deram as notas deste mês?');
  await painel.getByRole('button', { name: 'Enviar' }).click();
  await pgA.waitForTimeout(1200);
  const contaTxt = await painel.locator('.acolhe-conta').last().innerText().catch(() => '');
  cobrar('a conta é exata e aparece com o resultado em português', /Total da nota/.test(contaTxt) && /50,4/.test(contaTxt), contaTxt);
  const tabela = painel.locator('.acolhe-tabela');
  cobrar('a tabela aparece, com a fonte e o botão da planilha',
    (await tabela.locator('tbody tr').count()) === 2 && /Fonte: Notas de compra/.test(await tabela.innerText())
    && (await tabela.getByRole('button', { name: 'Baixar como planilha' }).count()) === 1);
  const [baixado] = await Promise.all([
    pgA.waitForEvent('download', { timeout: 5000 }).catch(() => null),
    tabela.getByRole('button', { name: 'Baixar como planilha' }).click(),
  ]);
  const nome = baixado?.suggestedFilename() ?? '';
  let csv = '';
  if (baixado) { const { readFileSync } = await import('node:fs'); csv = readFileSync(await baixado.path(), 'utf8'); }
  cobrar('a planilha baixa com vírgula decimal e ponto e vírgula, e o nome não diz nada da criança',
    /^tabela-acolhe-\d{4}-\d{2}-\d{2}\.csv$/.test(nome) && /Farmácia B;37,9/.test(csv), `${nome} ${csv.slice(0, 80)}`);
  /* A CONVERSA SÓ CRESCE (fase 223): o raciocínio do modelo fica preso à
     conversa exata em que nasceu, e mensagem anterior que muda o invalida.
     Cada pedido tem de repetir o anterior byte a byte (a última mensagem da
     pessoa pode só ganhar blocos, quando a volta parou num resultado), e cada
     pergunta da pessoa começa pela nota do momento, com a tela e a casa. */
  const todos = await pgA.evaluate(() => window.__ACOLHE_PEDIDOS__ ?? []);
  const quebra = todos.findIndex((m, i) => i > 0 && (m.length < todos[i - 1].length
    || JSON.stringify(m.slice(0, todos[i - 1].length - 1)) !== JSON.stringify(todos[i - 1].slice(0, -1))));
  cobrar('a conversa só cresce: nenhum pedido muda o que já foi mandado', todos.length >= 8 && quebra === -1,
    `${todos.length} pedidos, quebra no ${quebra}`);
  const perguntas = todos.at(-1).filter((m) => m.role === 'user' && Array.isArray(m.content)
    && m.content.some((c) => c.type === 'text'));
  const notas = perguntas.map((m) => m.content.find((c) => c.type === 'text').text);
  cobrar('cada pergunta começa pela nota do momento, com a hora, o turno, a tela e a casa',
    notas.length === 2 && notas.every((x) => /^\[Nota da tela, não da pessoa\. Agora: .+, \d\d:\d\d, turno d[oa] (dia|noite)\..*Casa aberta: .+ \(houseId .+\)\.\]/.test(x))
    && /Tela aberta: Agenda\./.test(notas[1]), notas.map((x) => x.slice(0, 160)).join(' | '));
  cobrar('nenhuma exceção com a Acolhe+AI mexendo na tela', errosA.length === 0, errosA[0]);
  void uso;
  await pgA.close();
}

/* No MODO GUIA (o protótipo de quem abre), ela faz a conta e abre o formulário,
   com a mesma licença. */
{
  const pgG = await navegador.newPage({ viewport: { width: 420, height: 900 } });
  await pgG.goto(`file://${ARQUIVO}`);
  await pgG.waitForTimeout(800);
  await pgG.getByRole('button', { name: 'Marcelo Barbosa' }).click();
  await pgG.getByRole('button', { name: /Entrar no sistema/i }).click();
  await pgG.waitForTimeout(1200);
  await pgG.locator('select.troca-cargo-sel').selectOption('coordenador');
  await pgG.waitForTimeout(900);
  await pgG.getByRole('button', { name: /^Abrir a Acolhe\+AI/ }).click();
  const painel = pgG.locator('.acolhe-painel');
  await pgG.locator('#acolhe-pergunta').fill('quanto é 12,50 + 7,90 x 3?');
  await painel.getByRole('button', { name: 'Enviar' }).click();
  await pgG.waitForTimeout(600);
  cobrar('no modo guia, a conta da equipe (vírgula e x) sai certa', /36,2/.test(await painel.locator('.acolhe-conta').innerText().catch(() => '')));
  await pgG.locator('#acolhe-pergunta').fill('quero marcar um compromisso na agenda');
  await painel.getByRole('button', { name: 'Enviar' }).click();
  await pgG.waitForTimeout(900);
  await painel.getByRole('button', { name: 'Pode mexer' }).click();
  await pgG.waitForTimeout(1200);
  cobrar('e, com licença, abre o formulário da Agenda', await pgG.locator('[role="dialog"][aria-labelledby="t-marcar"]').isVisible());
  /* Com dois formulários na tela (lanche e cesta), abre o que o pedido nomeou. */
  await pgG.locator('[role="dialog"][aria-labelledby="t-marcar"]').getByRole('button', { name: 'Cancelar' }).click();
  await pgG.locator('.acolhe-faixa').getByRole('button', { name: 'Ver a conversa' }).click();
  await pgG.locator('#acolhe-pergunta').fill('quero pedir uma cesta básica na cozinha');
  await painel.getByRole('button', { name: 'Enviar' }).click();
  await pgG.waitForTimeout(1500);
  const pedido = pgG.locator('[role="dialog"][aria-labelledby="t-ped"]');
  cobrar('"pedir uma cesta" abre a Cozinha e o formulário da cesta, e não o do lanche',
    (await pedido.isVisible()) && /Pedir cesta básica/.test(await pedido.locator('#t-ped').innerText().catch(() => '')));
  await pgG.close();
}

/*
 * A MÁQUINA DA ACOLHE+AI FORA DO AR (fase 240). Com o modelo ligado e a
 * máquina sem responder, a pergunta é atendida pelo guia, que mora na tela,
 * com o aviso; a Acolhe+AI continua ligada, e a pergunta seguinte, com a
 * máquina de volta, vai ao modelo de novo.
 */
console.log('\n🔌 A Acolhe+AI com a máquina fora do ar (fase 240)');
{
  const pgF = await navegador.newPage({ viewport: { width: 420, height: 900 } });
  const errosF = [];
  pgF.on('pageerror', (e) => errosF.push(e.message));
  await pgF.addInitScript(() => { window.__ACOLHE_ROTEIRO__ = []; window.__ACOLHE_FORA__ = true; });
  await pgF.goto(`file://${ARQUIVO}`);
  await pgF.waitForTimeout(800);
  await pgF.getByRole('button', { name: 'Marcelo Barbosa' }).click();
  await pgF.getByRole('button', { name: /Entrar no sistema/i }).click();
  await pgF.waitForTimeout(1200);
  await pgF.locator('select.troca-cargo-sel').selectOption('coordenador');
  await pgF.waitForTimeout(900);
  await pgF.getByRole('button', { name: /^Abrir a Acolhe\+AI/ }).click();
  await pgF.waitForTimeout(600); /* a tela pergunta ao servidor se ela está ligada */
  const painel = pgF.locator('.acolhe-painel');
  await pgF.locator('#acolhe-pergunta').fill('onde vejo as ocorrências?');
  await painel.getByRole('button', { name: 'Enviar' }).click();
  await pgF.waitForTimeout(900);
  const fala = await painel.locator('.acolhe-conversa').innerText();
  cobrar('com a máquina fora, ela avisa e responde pelo guia', /não está respondendo/.test(fala)
    && /respondo pelo guia/.test(fala) && (await painel.locator('.acolhe-link', { hasText: /Ocorr/ }).count()) > 0, fala.slice(-300));
  cobrar('e continua ligada: o aviso do modo guia não aparece', (await painel.locator('.acolhe-aviso', { hasText: 'Modo guia' }).count()) === 0);
  await pgF.evaluate(() => { window.__ACOLHE_FORA__ = false; window.__ACOLHE_ROTEIRO__ = [[{ type: 'text', text: 'Voltei, pode perguntar.' }]]; });
  await pgF.locator('#acolhe-pergunta').fill('e agora?');
  await painel.getByRole('button', { name: 'Enviar' }).click();
  await pgF.waitForTimeout(900);
  cobrar('com a máquina de volta, a pergunta seguinte vai ao modelo', /Voltei, pode perguntar/.test(await painel.locator('.acolhe-conversa').innerText()));
  cobrar('nenhuma exceção com a máquina fora do ar', errosF.length === 0, errosF[0]);
  await pgF.close();
}

/*
 * AS MÃOS OCUPADAS (fase 242). Com um microfone falso (cada vez que liga, fala
 * a próxima frase da fila) e uma leitura em voz alta falsa (anota o que leu e
 * termina em 200 ms): a pergunta vai sozinha depois do silêncio, a resposta é
 * lida, e o microfone só volta quando a leitura acabou, com a frase seguinte.
 */
console.log('\n🙌 A Acolhe+AI com as mãos ocupadas (fase 242)');
{
  const pgM = await navegador.newPage({ viewport: { width: 420, height: 900 } });
  const errosM = [];
  pgM.on('pageerror', (e) => errosM.push(e.message));
  await pgM.addInitScript(() => {
    localStorage.setItem('rede-acolher.acolhe.aviso-do-microfone', '1');
    window.__falas = ['me leva para a escala', 'onde vejo as ocorrências?'];
    window.__ligou = 0;
    class Falso {
      constructor() { this.onresult = null; this.onend = null; this.onerror = null; }
      start() {
        window.__ligou++;
        const fala = window.__falas.shift();
        if (!fala) return;
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: fala }], { isFinal: true })] }), 60);
      }
      stop() { setTimeout(() => this.onend?.(), 10); }
    }
    window.webkitSpeechRecognition = Falso;
    window.SpeechRecognition = Falso;
    window.__lidas = [];
    let lendo = false;
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      speak(u) { window.__lidas.push(u.text); lendo = true; setTimeout(() => { lendo = false; u.onend?.(); }, 200); },
      cancel() {}, getVoices: () => [],
      get speaking() { return lendo; }, get pending() { return false; },
    } });
  });
  await pgM.goto(`file://${ARQUIVO}`);
  await pgM.waitForTimeout(800);
  await pgM.getByRole('button', { name: 'Marcelo Barbosa' }).click();
  await pgM.getByRole('button', { name: /Entrar no sistema/i }).click();
  await pgM.waitForTimeout(1200);
  await pgM.locator('select.troca-cargo-sel').selectOption('coordenador');
  await pgM.waitForTimeout(900);
  await pgM.getByRole('button', { name: /^Abrir a Acolhe\+AI/ }).click();
  await pgM.waitForTimeout(600);
  const painel = pgM.locator('.acolhe-painel');
  /* Desde a fase 300, as mãos ocupadas são a Conversa por voz, com tela própria. */
  await painel.getByRole('button', { name: /^Conversa por voz/ }).click();
  cobrar('a conversa por voz abre a tela dela', await painel.locator('.acolhe-voz-modo').isVisible());
  await pgM.waitForTimeout(4500);
  const conversa1 = await painel.locator('.acolhe-conversa').innerText();
  cobrar('a primeira fala vai sozinha depois do silêncio, sem tocar em Enviar', /me leva para a escala/i.test(conversa1), conversa1.slice(0, 200));
  cobrar('e leva à Escala', (await pgM.locator('main.conteudo').getAttribute('data-tela')) === 'escala');
  const lidas1 = await pgM.evaluate(() => window.__lidas.length);
  cobrar('a resposta é lida em voz alta', lidas1 >= 1);
  await pgM.getByRole('button', { name: /^Abrir a Acolhe\+AI/ }).click().catch(() => {});
  await pgM.locator('.acolhe-faixa').getByRole('button', { name: 'Ver a conversa' }).click().catch(() => {});
  await pgM.waitForTimeout(5000);
  const conversa2 = await painel.locator('.acolhe-conversa').innerText().catch(() => '');
  cobrar('o microfone volta depois da leitura, e a segunda fala também vai', /onde vejo as ocorr/i.test(conversa2), conversa2.slice(-300));
  await painel.getByRole('button', { name: 'Encerrar a conversa por voz' }).click().catch(() => {});
  cobrar('encerrada, a tela da conversa por voz fecha', !(await painel.locator('.acolhe-voz-modo').isVisible().catch(() => false)));
  const ligou = await pgM.evaluate(() => window.__ligou);
  await pgM.waitForTimeout(3000);
  cobrar('desligadas as mãos ocupadas, o microfone não religa', (await pgM.evaluate(() => window.__ligou)) === ligou);
  cobrar('nenhuma exceção com as mãos ocupadas', errosM.length === 0, errosM[0]);
  await pgM.close();
}

/*
 * O CUIDADO COM AS PALAVRAS (fase 243). Na linha da ATA, a palavra que rotula
 * a criança faz aparecer, embaixo do campo, a sugestão de escrever o fato; o
 * Entendi fecha, e salvar continua livre.
 */
console.log('\n🫶 O cuidado com as palavras (fase 243)');
{
  const pgC = await navegador.newPage({ viewport: { width: 420, height: 900 } });
  const errosC = [];
  pgC.on('pageerror', (e) => errosC.push(e.message));
  await pgC.goto(`file://${ARQUIVO}`);
  await pgC.waitForTimeout(800);
  await pgC.getByRole('button', { name: 'Marcelo Barbosa' }).click();
  await pgC.getByRole('button', { name: /Entrar no sistema/i }).click();
  await pgC.waitForTimeout(1200);
  await pgC.locator('select.troca-cargo-sel').selectOption('educador');
  await pgC.waitForTimeout(900);
  /* A ATA pela barra do pé, ou pela folha Mais, como nos outros blocos. */
  const naBarra = pgC.locator('nav.tabbar button', { hasText: /^ATA$/ });
  if (await naBarra.count()) await naBarra.first().click();
  else {
    await pgC.locator('nav.tabbar button', { hasText: 'Mais' }).first().click();
    await pgC.waitForTimeout(350);
    await pgC.locator('.overlay .sheet button.card.row', { hasText: /^ATA/ }).first().click();
  }
  await pgC.waitForTimeout(1200);
  const campo = pgC.locator('#linha-ata');
  cobrar('a linha da ATA está à vista', await campo.isVisible().catch(() => false));
  await campo.click();
  await campo.fill('A noite foi agitada, o Theo foi agressivo com a colega no quarto.');
  await campo.dispatchEvent('input');
  await pgC.waitForTimeout(1000);
  const nota = pgC.locator('.cuidado-palavras');
  const texto = await nota.innerText().catch(() => '');
  cobrar('a palavra que rotula faz aparecer a sugestão de escrever o fato', /Em vez de agressivo, que tal escrever o fato\?/.test(texto), texto);
  await nota.getByRole('button', { name: 'Entendi' }).click();
  await pgC.waitForTimeout(400);
  cobrar('Entendi fecha a sugestão, e o texto continua como estava', (await nota.count()) === 0
    && /agressivo com a colega/.test(await campo.inputValue()));
  const botao = pgC.getByRole('button', { name: /Registrar linha/ });
  cobrar('e salvar continua livre', await botao.isEnabled().catch(() => false));
  cobrar('nenhuma exceção no cuidado com as palavras', errosC.length === 0, errosC[0]);
  await pgC.close();
}

/*
 * AS PALAVRAS QUE A EQUIPE ENSINA (fase 244). A educadora ensina "dar um bico";
 * enquanto a coordenação não aprova, a Acolhe+AI não entende; a coordenação
 * aprova na tela das Sugestões de melhoria, e ela passa a entender.
 */
console.log('\n📚 As palavras que a equipe ensina (fase 244)');
{
  const pgP = await navegador.newPage({ viewport: { width: 420, height: 900 } });
  const errosP = [];
  pgP.on('pageerror', (e) => errosP.push(e.message));
  await pgP.goto(`file://${ARQUIVO}`);
  await pgP.waitForTimeout(800);
  await pgP.getByRole('button', { name: 'Marcelo Barbosa' }).click();
  await pgP.getByRole('button', { name: /Entrar no sistema/i }).click();
  await pgP.waitForTimeout(1200);
  const abrirAcolhe = async () => {
    await pgP.getByRole('button', { name: /^Abrir a Acolhe\+AI/ }).click().catch(() => {});
    await pgP.locator('.acolhe-faixa').getByRole('button', { name: 'Ver a conversa' }).click().catch(() => {});
    await pgP.waitForTimeout(600);
  };
  const perguntar = async (t) => {
    await pgP.locator('#acolhe-pergunta').fill(t);
    await painel.getByRole('button', { name: 'Enviar' }).click();
    await pgP.waitForTimeout(900);
    return (await painel.locator('.acolhe-linha.acolhe').last().innerText().catch(() => ''));
  };
  const painel = pgP.locator('.acolhe-painel');
  await pgP.locator('select.troca-cargo-sel').selectOption('educador');
  await pgP.waitForTimeout(900);
  await abrirAcolhe();
  await painel.getByRole('button', { name: 'Ensinar uma palavra' }).click();
  await painel.getByLabel('A palavra ou o jeito de dizer').fill('dar um bico');
  await painel.getByLabel('O que quer dizer').fill('chutar, briga entre crianças, ocorrência');
  await painel.getByRole('button', { name: 'Mandar para a coordenação' }).click();
  await pgP.waitForTimeout(600);
  cobrar('a educadora ensina a palavra, e a Acolhe+AI diz que a coordenação confere',
    /para a coordenação conferir/.test(await painel.locator('.acolhe-conversa').innerText()));
  const antes = await perguntar('o guri foi dar um bico no colega');
  cobrar('antes da aprovação, a palavra ainda não vale', !/Ocorr/.test(antes), antes.slice(0, 200));
  await painel.getByRole('button', { name: 'Minimizar a Acolhe+AI' }).click();
  await pgP.locator('select.troca-cargo-sel').selectOption('coordenador');
  await pgP.waitForTimeout(900);
  const mais = pgP.locator('nav.tabbar button', { hasText: 'Mais' });
  if (await mais.count()) { await mais.first().click(); await pgP.waitForTimeout(350); }
  await pgP.locator('.overlay .sheet button.card.row', { hasText: 'Sugestões de melhoria' }).first().click();
  await pgP.waitForTimeout(1100);
  const cartao = pgP.locator('article.card', { hasText: 'dar um bico' }).first();
  cobrar('a coordenação vê a palavra para decidir, com quem ensinou', /Esperando a coordenação/.test(await cartao.innerText().catch(() => '')));
  await cartao.getByRole('button', { name: 'Aprovar' }).click();
  await pgP.waitForTimeout(700);
  cobrar('e aprova', /Aprovada/.test(await cartao.innerText().catch(() => '')));
  await pgP.locator('select.troca-cargo-sel').selectOption('educador');
  await pgP.waitForTimeout(900);
  await abrirAcolhe();
  const depois = await perguntar('o guri foi dar um bico no colega');
  cobrar('aprovada, a Acolhe+AI entende a palavra da equipe', /Ocorr/.test(depois), depois.slice(0, 200));
  cobrar('nenhuma exceção nas palavras ensinadas', errosP.length === 0, errosP[0]);
  await pgP.close();
}

/*
 * A CÂMERA DO SISTEMA (fase 194). Pelo botão de câmera da Acolhe+AI, que abre
 * já no modo documento: o visor ao vivo, o X que refaz, o certo que guarda a
 * página, a segunda página, e o PDF de duas páginas na prévia. Depois a foto
 * simples, a câmera nos formulários e a permissão na Minha conta.
 */
console.log('\n📷 A câmera do sistema e o documento digitalizado (fase 194)');
{
  const pgC = await navegador.newPage({ viewport: { width: 420, height: 900 } });
  const errosC = [];
  pgC.on('pageerror', (e) => errosC.push(e.message));
  await pgC.goto(`file://${ARQUIVO}`);
  await pgC.waitForTimeout(800);
  await pgC.getByRole('button', { name: 'Marcelo Barbosa' }).click();
  await pgC.getByRole('button', { name: /Entrar no sistema/i }).click();
  await pgC.waitForTimeout(1200);
  await pgC.locator('select.troca-cargo-sel').selectOption('coordenador');
  await pgC.waitForTimeout(900);
  await pgC.getByRole('button', { name: /^Abrir a Acolhe\+AI/ }).click();
  await pgC.waitForTimeout(300);
  await pgC.getByRole('button', { name: 'Fotografar ou digitalizar um documento' }).click();
  const cam = pgC.locator('.camera');
  await pgC.waitForTimeout(1500);
  cobrar('o botão de câmera da Acolhe+AI abre a câmera do sistema, no modo documento',
    (await cam.isVisible()) && /Digitalizar documento/.test(await cam.locator('#t-camera').innerText()));
  const disparo = cam.getByRole('button', { name: /^Fotografar a página 1$/ });
  cobrar('com o visor ao vivo e o disparo pronto', await disparo.isEnabled()
    && await pgC.evaluate(() => (document.querySelector('.camera-video')?.videoWidth ?? 0) > 0));
  await disparo.click();
  await pgC.waitForTimeout(600);
  cobrar('a foto aparece para conferir, com o X e o certo',
    (await cam.locator('.camera-revisao').isVisible())
    && (await cam.getByRole('button', { name: 'Refazer a foto' }).count()) === 1
    && (await cam.getByRole('button', { name: 'Guardar esta página' }).count()) === 1);
  await cam.getByRole('button', { name: 'Refazer a foto' }).click();
  await pgC.waitForTimeout(1200);
  cobrar('o X volta ao visor, sem guardar nada',
    (await cam.locator('.camera-video').isVisible()) && (await cam.locator('.camera-paginas li').count()) === 0);
  for (const n of [1, 2]) {
    await cam.getByRole('button', { name: `Fotografar a página ${n}` }).click();
    await pgC.waitForTimeout(600);
    await cam.getByRole('button', { name: 'Guardar esta página' }).click();
    await pgC.waitForTimeout(1200);
  }
  cobrar('cada página guardada volta ao visor, e a fila mostra as duas',
    (await cam.locator('.camera-paginas li').count()) === 2
    && (await cam.getByRole('button', { name: /^Concluir \(2 páginas\)$/ }).count()) === 1);
  await cam.getByRole('button', { name: /^Concluir/ }).click();
  await pgC.waitForTimeout(800);
  const cartao = pgC.locator('.acolhe-painel .anexo-cartao');
  cobrar('concluir monta UM PDF com as duas páginas, num cartão com a primeira página',
    !(await cam.count()) && (await cartao.count()) === 1 && (await cartao.locator('img').count()) === 1
    && /\.pdf · .* · PDF com 2 páginas/.test(await cartao.innerText()), (await cartao.innerText().catch(() => '')).slice(0, 160));
  await cartao.getByRole('button', { name: 'Ver' }).click();
  await pgC.waitForTimeout(300);
  cobrar('o Ver mostra as duas páginas antes de enviar',
    (await pgC.locator('.overlay .previa-paginas img').count()) === 2);
  await pgC.locator('.overlay').last().getByRole('button', { name: 'Fechar' }).click();
  /* As fotos em sequência, como no WhatsApp (fase 233): Tirar o documento, Tirar
     fotos, duas seguidas, e o Concluir entrega as duas. */
  await pgC.locator('.acolhe-painel').getByRole('button', { name: 'Tirar o anexo 1' }).click();
  await pgC.locator('.acolhe-painel').getByRole('button', { name: 'Tirar fotos' }).click();
  await pgC.waitForTimeout(1500);
  cobrar('o Tirar fotos abre a câmera no modo foto',
    (await cam.getByRole('button', { name: 'Foto', exact: true }).getAttribute('aria-pressed')) === 'true');
  for (const n of [1, 2]) {
    await cam.getByRole('button', { name: `Fotografar a foto ${n}` }).click();
    await pgC.waitForTimeout(600);
    await cam.getByRole('button', { name: 'Guardar esta foto' }).click();
    await pgC.waitForTimeout(1200);
  }
  cobrar('cada foto guardada volta ao visor, e a fila mostra as duas',
    (await cam.locator('.camera-paginas li').count()) === 2
    && (await cam.getByRole('button', { name: /^Concluir \(2 fotos\)$/ }).count()) === 1);
  await cam.getByRole('button', { name: /^Concluir \(2 fotos\)$/ }).click();
  await pgC.waitForTimeout(800);
  const nomes = await pgC.locator('.acolhe-painel .anexo-cartao .anexo-nome').allInnerTexts();
  cobrar('o Concluir entrega as duas fotos, cada uma com o seu nome',
    !(await cam.count()) && nomes.length === 2
    && /foto-\d{4}-\d{2}-\d{2}-\d{2}h\d{2}-1\.jpg/.test(nomes[0]) && /-2\.jpg/.test(nomes[1]), nomes.join(' | '));
  await pgC.getByRole('button', { name: 'Minimizar a Acolhe+AI' }).click();
  await pgC.getByRole('button', { name: /^Abrir a Acolhe\+AI/ }).click();
  await pgC.waitForTimeout(800);
  cobrar('abrir de novo a Acolhe+AI não reabre a câmera sozinha', (await pgC.locator('.camera').count()) === 0);
  await pgC.getByRole('button', { name: 'Minimizar a Acolhe+AI' }).click();
  /* A mesma câmera nos formulários: a nota de compra da Saúde. */
  const saude = pgC.locator('nav.tabbar button', { hasText: 'Mais' });
  if (await saude.count()) {
    await saude.first().click();
    await pgC.waitForTimeout(300);
    await pgC.locator('.overlay .sheet button.card.row', { hasText: 'Saúde' }).first().click();
    await pgC.waitForTimeout(1000);
  }
  const abaCompras = pgC.locator('main.conteudo [role="tab"]', { hasText: 'Compras' });
  if (await abaCompras.count()) { await abaCompras.first().click(); await pgC.waitForTimeout(800); }
  const compra = pgC.locator('main.conteudo button', { hasText: 'Registrar compra' });
  if (await compra.count()) {
    await compra.first().click();
    await pgC.waitForTimeout(600);
  }
  /* Desde a fase 342 a nota recebe quantos papéis forem: a câmera tira em sequência. */
  cobrar('o formulário da nota de compra tem a câmera e o Digitalizar documento',
    (await pgC.getByRole('button', { name: 'Tirar fotos' }).count()) > 0
    && (await pgC.getByRole('button', { name: 'Digitalizar documento' }).count()) > 0);
  cobrar('nenhuma exceção com a câmera do sistema', errosC.length === 0, errosC[0]);
  await pgC.close();
}

/*
 * DE UM SETOR AO OUTRO (fase 204; pedido de 12/10: "procure mais bugs testando
 * cada setor"). Três defeitos que só apareciam usando um setor e conferindo o
 * outro, no mesmo protótipo aberto:
 *  - a alergia que a técnica registrava não chegava ao alto do perfil, à dose
 *    na Saúde, ao resumo de saúde, à chamada do almoço nem à cozinha (o servidor
 *    de mentira lia só a alergia da semente);
 *  - ninguém conseguia escrever uma linha na ATA do turno (o servidor de mentira
 *    devolvia "aberta", e a tela só oferece a caixa no rascunho);
 *  - os plantões de demonstração eram fixos, com as horas de antes de 25/09: de
 *    noite, o turno em curso era o diurno, com passagem assinada no futuro.
 */
console.log('\n🔗 De um setor ao outro');
{
  const pgS = await navegador.newPage({ viewport: { width: 1366, height: 900 } });
  const errosS = [];
  pgS.on('pageerror', (e) => errosS.push(e.message));
  const esp = (ms = 800) => pgS.waitForTimeout(ms);
  const txt = () => pgS.locator('main.conteudo').innerText();
  const ver = async (c) => { await pgS.locator('select.troca-cargo-sel').selectOption(c); await esp(900); };
  const ir = async (nome) => {
    const b = pgS.getByRole('button', { name: new RegExp('^' + nome) }).filter({ visible: true }).first();
    if (!(await b.count())) return false;
    await b.click(); await esp(900); return true;
  };
  await pgS.goto(`file://${ARQUIVO}`); await esp(700);
  await pgS.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgS.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);

  cargoAtual = 'equipe_tecnica';
  await ver('equipe_tecnica');
  await ir('Acolhidos');
  await pgS.locator('.pessoa-cartao').filter({ hasText: 'Bruno' }).first().click(); await esp(1300);
  await pgS.getByRole('tab', { name: 'Saúde' }).click(); await esp(600);
  await pgS.getByRole('button', { name: /Registrar alergia ou condição/ }).click(); await esp(400);
  await pgS.locator('#sr-desc').fill('Leite de vaca (fictício)');
  const alerta = pgS.locator('#sr-alerta');
  if (await alerta.count() && !(await alerta.isChecked())) await alerta.check();
  await pgS.locator('.overlay').getByRole('button', { name: 'Registrar' }).click(); await esp(900);
  const noAlto = await pgS.evaluate(() => {
    const e = [...document.querySelectorAll('main.conteudo .notice.c-crit')].find((x) => /Leite de vaca/.test(x.innerText));
    return e ? e.getBoundingClientRect().top + window.scrollY : null;
  });
  cobrar('a alergia registrada pela técnica vai para o alto do perfil', noAlto !== null && noAlto < 900, String(noAlto));
  cargoAtual = 'enfermagem';
  await ver('enfermagem'); await ir('Saúde');
  cobrar('e chega ao lado da dose do Bruno na Saúde', /Alergia a Leite de vaca/.test(await txt()));
  await pgS.getByRole('tab', { name: 'Resumo de saúde' }).click().catch(() => {}); await esp(700);
  cobrar('e ao resumo de saúde', /Bruno[\s\S]{0,300}Leite de vaca/.test(await txt()));

  cargoAtual = 'educador';
  await ver('educador'); await ir('ATA');
  const caixa = pgS.locator('#linha-ata');
  cobrar('o educador tem onde escrever uma linha na ATA do turno', (await caixa.count()) === 1);
  if (await caixa.count()) {
    await caixa.fill('Kauã pediu para ligar para a avó amanhã cedo (fictício).');
    await pgS.locator('main.conteudo .card.stack').filter({ has: caixa }).locator('button.btn.block').first().click(); await esp(900);
    cargoAtual = 'lider_diurno';
    await ver('lider_diurno'); await ir('ATA');
    cobrar('e a líder lê a linha que ele escreveu', /ligar para a avó amanhã cedo/.test(await txt()));
  }

  /* O plantão em curso é o turno da hora de agora, e nenhuma passagem foi assinada depois de agora. */
  const agora = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  const turno = agora >= '08:00' && agora < '20:01' ? 'diurno' : 'noturno';
  cargoAtual = 'educador';
  await ver('educador'); await ir('ATA');
  const ata = (await txt()).replace(/\s+/g, ' ');
  cobrar(`às ${agora}, a ATA aberta é a do turno ${turno}`, new RegExp(`ATA ${turno === "diurno" ? "diurna" : "noturna"} · [\\d/]+ Aberta`).test(ata), ata.slice(0, 160));
  const abertoAs = ata.match(/Plantão aberto às (\d\d:\d\d)/)?.[1];
  cobrar('e abriu na hora da regra de 25/09', abertoAs === (turno === 'diurno' ? '08:00' : '20:01'), String(abertoAs));
  const assinaturas = [...ata.matchAll(/Assinada às (\d\d:\d\d)/g)].map((m) => m[1]);
  const futuras = assinaturas.filter((h) => (turno === 'diurno' || agora >= '20:01') ? h > agora : (h > agora && h < '20:00'));
  cobrar('e nenhuma passagem do turno foi assinada depois de agora', futuras.length === 0, futuras.join(', '));
  /* A dose dada baixa o armário, como o `app_confirm_dose` (fase 204). */
  cargoAtual = 'enfermagem';
  await ver('enfermagem'); await ir('Saúde');
  const saldo = async () => {
    await pgS.getByRole('tab', { name: 'Estoque' }).click(); await esp(800);
    const t = (await txt()).replace(/\s+/g, ' ');
    return Number(t.match(/ARMÁRIO DE MEDICAMENTOS DA CASA.*?Colírio lubrificante (-?\d+) frasco/i)?.[1] ?? NaN);
  };
  const antes = await saldo();
  const insulina = (await pgS.locator('main.conteudo .card').filter({ hasText: /Estoque nominal de/ }).filter({ hasText: /Insulina/ }).first().innerText()).replace(/\s+/g, ' ');
  cobrar('o remédio vencido diz que venceu, e não que está perto de vencer',
    /venceu há \d+ dias?/.test(insulina) && /Vencido/.test(insulina) && !/Validade próxima|dia\(s\)/.test(insulina),
    insulina.slice(0, 200));
  await pgS.getByRole('tab', { name: /Doses/ }).click(); await esp(800);
  const dose = pgS.locator('main.conteudo ul.doses > li').filter({ hasText: /Colírio/ }).filter({ has: pgS.getByRole('button', { name: 'Confirmar' }) }).first();
  if (await dose.count()) {
    await dose.getByRole('button', { name: 'Confirmar' }).click(); await esp(500);
    await pgS.locator('.overlay button').filter({ hasText: 'Administrada no horário' }).click();
    await pgS.locator('.overlay button').filter({ hasText: 'Confirmar dose' }).click(); await esp(900);
    const depois = await saldo();
    cobrar('a dose dada pela Enfermagem sai do armário', depois === antes - 1, `antes ${antes}, depois ${depois}`);
  } else cobrar('há uma dose do colírio para confirmar', false, (await txt()).slice(0, 200));

  /* Tocar de novo em Acolhidos, com um perfil aberto, volta à lista (fase 204). */
  cargoAtual = 'equipe_tecnica';
  await ver('equipe_tecnica'); await ir('Acolhidos');
  await pgS.locator('.pessoa-cartao').filter({ hasText: 'Bruno' }).first().click(); await esp(1000);
  await ir('Acolhidos'); await esp(600);
  cobrar('tocar em Acolhidos com um perfil aberto volta à lista',
    (await pgS.locator('.pessoa-cartao').count()) > 3, String(await pgS.locator('.pessoa-cartao').count()));

  cobrar('nenhuma exceção indo de um setor ao outro', errosS.length === 0, errosS[0]);
  await pgS.close();
}

console.log('\n📅 O calendário das ATAs e dos plantões (fase 206)');
{
  const pgC = await navegador.newPage({ viewport: { width: 1366, height: 900 } });
  const errosC = [];
  pgC.on('pageerror', (e) => errosC.push(e.message));
  const esp = (ms = 800) => pgC.waitForTimeout(ms);
  const txt = () => pgC.locator('main.conteudo').innerText();
  await pgC.goto(`file://${ARQUIVO}`); await esp(700);
  await pgC.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgC.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'coordenador';
  await pgC.locator('select.troca-cargo-sel').selectOption('coordenador'); await esp(900);

  /* Na Passagem: o mês em grade, embaixo da lista de hoje. */
  await pgC.getByRole('button', { name: /^Passagem/ }).filter({ visible: true }).first().click(); await esp(1000);
  const cal = pgC.locator('.calendario');
  cobrar('a Passagem mostra o calendário dos plantões do mês', await cal.count() === 1);
  await cal.getByRole('button', { name: 'Mês anterior' }).click(); await esp(800);
  const turnos = cal.locator('button.cal-turno');
  cobrar('o mês anterior tem a manhã e a noite de quase todos os dias', await turnos.count() >= 50,
    String(await turnos.count()));
  const nums = (await cal.locator('.cal-numeros').innerText()).replace(/\s+/g, ' ');
  cobrar('os números do mês são da casa: ATAs, pendência, episódios', /ATAs no mês/.test(nums)
    && /com pendência/.test(nums) && /episódios/.test(nums) && !/por pessoa|ranking/i.test(nums), nums);
  /* Fase 400: a barra das ATAs soma o que o número diz, e cada turno tem a situação também pelo desenho. */
  const partes = await cal.locator('.cal-partes > span > b').allInnerTexts();
  cobrar('a barra do mês soma o mesmo que o número grande',
    partes.reduce((t, x) => t + Number(x), 0) === Number(await cal.locator('.cal-total').innerText()), partes.join('+'));
  cobrar('cada turno mostra a situação pelo desenho, e não só pela cor',
    await cal.locator('button.cal-turno .cal-situacao').count() === await turnos.count());
  const rotulo = await turnos.nth(10).getAttribute('aria-label');
  cobrar('cada turno diz o dia, o turno e a situação em palavras', /\d+ de \w+, turno (diurno|noturno): (fechada|fechada com pendência|aberta|reaberta)/.test(rotulo ?? ''), rotulo);
  await turnos.nth(10).click(); await esp(1000);
  const plantao = await txt();
  cobrar('tocar no turno abre aquele plantão, com a data', /\d{2}\/\d{2}\/\d{4}/.test(plantao) && /Fechado/.test(plantao), plantao.slice(0, 200));
  cobrar('o plantão de outro dia não põe o formulário da passagem na frente',
    /Trabalhei neste plantão e quero assinar/.test(plantao) && !/Recebi este plantão/.test(plantao));
  await pgC.getByRole('button', { name: /A ATA deste plantão/ }).click(); await esp(900);
  cobrar('e a ATA dele abre em folha, para ler e baixar', await pgC.locator('.overlay').count() > 0
    && /Baixar|Word/i.test(await pgC.locator('.overlay').innerText()));
  await pgC.locator('.overlay').getByRole('button', { name: /^Fechar/ }).first().click().catch(() => {}); await esp(400);

  /* Na ATA, aba Arquivo: o mesmo calendário, e a ATA abre com o texto DELA. */
  await pgC.locator('nav.portas-lateral').getByRole('button', { name: 'ATA', exact: true }).click(); await esp(1000);
  const textoDeHoje = await txt();
  await pgC.getByRole('tab', { name: /Atas do Mês/ }).or(pgC.locator('main.conteudo button', { hasText: /^Atas do Mês$/ })).first().click(); await esp(1000);
  await pgC.locator('.calendario').getByRole('button', { name: 'Mês anterior' }).click(); await esp(800);
  await pgC.locator('.calendario button.cal-turno').nth(4).click(); await esp(1200);
  const ata = await txt();
  cobrar('o calendário do Arquivo abre a ATA daquele dia com o texto dela',
    /ACOLHIDOS ATIVOS E SITUAÇÃO/i.test(ata) && !/fechada sem texto nas seções/.test(ata), ata.slice(0, 300));
  cobrar('e oferece a volta ao calendário', await pgC.getByRole('button', { name: /Voltar ao calendário/ }).count() === 1);
  void textoDeHoje;
  cobrar('nenhuma exceção no calendário', errosC.length === 0, errosC[0]);
  await pgC.close();
}

console.log('\n🚪 A saída das crianças pelo portão (fase 207)');
{
  const pgP = await navegador.newPage({ viewport: { width: 1366, height: 900 } });
  const errosP = [];
  pgP.on('pageerror', (e) => errosP.push(e.message));
  const esp = (ms = 800) => pgP.waitForTimeout(ms);
  const txt = () => pgP.locator('main.conteudo').innerText();
  const ver = async (c) => { await pgP.locator('select.troca-cargo-sel').selectOption(c); await esp(900); };
  await pgP.goto(`file://${ARQUIVO}`); await esp(700);
  await pgP.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgP.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);

  /* O educador decide, no perfil (pedido de 12/10). */
  cargoAtual = 'educador';
  await ver('educador');
  await pgP.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgP.locator('.pessoa-cartao').filter({ hasText: 'Bruno' }).first().click(); await esp(1300);
  await pgP.getByRole('tab', { name: 'Família e visitas' }).click(); await esp(600);
  const perfil = await txt();
  cobrar('a frase de quem ainda não tem decisão é a nova', /Até alguém da equipe decidir, Bruno só sai\s+com acompanhante/.test(perfil)
    && !/faz o que sempre fez/.test(perfil));
  await pgP.getByRole('button', { name: /Mudar o que vale para sair/ }).click(); await esp(400);
  await pgP.locator('#ss-st').selectOption('liberada');
  await pgP.locator('#ss-mot').fill('Vai e volta da escola, combinado com a técnica (fictício).');
  await pgP.locator('#ss-onde').fill('Escola.');
  await pgP.getByRole('button', { name: 'Registrar', exact: true }).click(); await esp(900);
  cobrar('o educador registra que pode sair sem acompanhante', /pode sair sem acompanhante/.test(await txt()));

  /* A portaria vê o que vale e quem decidiu, sem o motivo, e registra saída e volta. */
  cargoAtual = 'portaria';
  await ver('portaria');
  await pgP.getByRole('tab', { name: 'Saídas das crianças' }).click(); await esp(900);
  const portao = await txt();
  const cartao = pgP.locator('.saidas-do-portao li').filter({ hasText: 'Bruno' }).first();
  const doBruno = await cartao.innerText();
  cobrar('a portaria vê o que vale para o Bruno e quem decidiu', /pode sair sem acompanhante/.test(doBruno) && /Mário/.test(doBruno), doBruno);
  cobrar('e não vê o motivo', !/combinado com a técnica/.test(portao) && !/Voltou duas horas/.test(portao));
  cobrar('quem está fora agora aparece em cima', /Fora da casa agora · [1-9]/i.test(portao), portao.slice(0, 300));
  await cartao.getByRole('button', { name: /Registrar a saída de Bruno/ }).click(); await esp(400);
  await pgP.locator('#sai-dest').fill('Escola');
  await pgP.locator('.overlay').getByRole('button', { name: 'Registrar saída' }).click(); await esp(900);
  cobrar('a saída do Bruno entra em Fora da casa agora', /Bruno: Saída registrada/.test(await txt()));
  const fora = pgP.locator('.saidas-do-portao li').filter({ hasText: 'Bruno' }).filter({ has: pgP.getByRole('button', { name: 'Voltou agora' }) }).first();
  await fora.getByRole('button', { name: 'Voltou agora' }).click(); await esp(900);
  cobrar('e a volta fecha a saída', /Bruno: Volta registrada/.test(await txt()));
  /* Quem não pode sair sem acompanhante nem tem a escolha. */
  const vit = pgP.locator('.saidas-do-portao li').filter({ hasText: 'Vitória' }).first();
  await vit.getByRole('button', { name: /Registrar a saída/ }).click(); await esp(400);
  const folha = await pgP.locator('.overlay').innerText();
  cobrar('quem não pode sair sem acompanhante sai só com o nome de quem vai junto',
    /só sai com acompanhante/.test(folha) && !(await pgP.locator('.overlay').getByRole('radio', { name: 'Sem acompanhante' }).count()));
  await pgP.locator('.overlay').getByRole('button', { name: 'Cancelar' }).click(); await esp(300);

  /* E o perfil mostra a saída, para a equipe. */
  cargoAtual = 'equipe_tecnica';
  await ver('equipe_tecnica');
  await pgP.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgP.locator('.pessoa-cartao').filter({ hasText: 'Bruno' }).first().click(); await esp(1300);
  await pgP.getByRole('tab', { name: 'Família e visitas' }).click(); await esp(600);
  cobrar('o perfil do Bruno lista a saída pelo portão', /Saídas pelo portão · [1-9]/i.test(await txt()));
  cobrar('nenhuma exceção na saída pelo portão', errosP.length === 0, errosP[0]);
  await pgP.close();
}

console.log('\n📷 Quem aparece na foto, e a foto pequena (fase 209)');
{
  const pgF = await navegador.newPage({ viewport: { width: 1366, height: 900 } });
  const errosF = [];
  pgF.on('pageerror', (e) => errosF.push(e.message));
  const esp = (ms = 800) => pgF.waitForTimeout(ms);
  await pgF.goto(`file://${ARQUIVO}`); await esp(700);
  await pgF.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgF.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'equipe_tecnica';
  await pgF.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await esp(900);
  await pgF.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgF.locator('.pessoa-cartao').filter({ hasText: 'Alice' }).first().click(); await esp(1200);
  /* Desde a 277 as fotos, as conquistas e as memórias moram na aba Vivências. */
  await pgF.getByRole('tab', { name: 'Vivências' }).click(); await esp(1000);
  cobrar('a aba Vivências mostra as fotos de outras vivências em que a Alice foi marcada',
    /Fotos em que Alice aparece · [1-9]/i.test(await pgF.locator('main.conteudo').innerText()));
  await pgF.getByRole('tab', { name: 'Documentos' }).click(); await esp(800);
  await pgF.getByRole('button', { name: /Dossiê: documentos e vivências/ }).click(); await esp(1200);
  await pgF.getByRole('tab', { name: /Vivências|Álbum/ }).first().click().catch(() => {}); await esp(900);
  cobrar('o álbum lista as miniaturas', await pgF.locator('.miniatura img').count() > 0);
  await pgF.getByRole('button', { name: /Ver a foto/ }).first().click(); await esp(900);
  const folha = pgF.locator('.overlay');
  cobrar('a foto aberta diz quem mais aparece nela', /Quem mais aparece nesta foto/i.test(await folha.innerText()));
  await folha.locator('#marcar-quem').selectOption({ label: 'Bruno' }); await esp(200);
  await folha.getByRole('button', { name: 'Marcar na foto' }).click(); await esp(900);
  cobrar('marcar o Bruno põe a foto no álbum dele', /Marcada/.test(await folha.innerText()));
  cobrar('nenhuma exceção nas fotos', errosF.length === 0, errosF[0]);
  await pgF.close();
}

console.log('\n🕒 O dia, em ordem, com legenda e mais curto (fase 210)');
{
  const pgD = await navegador.newPage({ viewport: { width: 1366, height: 900 } });
  const errosD = [];
  pgD.on('pageerror', (e) => errosD.push(e.message));
  const esp = (ms = 800) => pgD.waitForTimeout(ms);
  await pgD.goto(`file://${ARQUIVO}`); await esp(700);
  await pgD.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgD.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  /* Desde a 299 o Marcelo é a Subgerência: a coordenação da Casa 03 é a da casa. */
  await pgD.locator('select.troca-cargo-sel').selectOption('coordenador'); await esp(1000);
  cargoAtual = 'coordenador';
  await pgD.locator('nav.portas-lateral').getByRole('button', { name: 'O dia, em ordem' }).click(); await esp(1200);
  const t = await pgD.locator('main.conteudo').innerText();
  cobrar('a legenda diz as cores e o que é da casa toda e de uma criança',
    /da casa toda/.test(t) && /de uma criança/.test(t) && await pgD.locator('.legenda-dia .ponto').count() > 0);
  const antes = await pgD.locator('.dia-item').count();
  cobrar('cada evento é uma linha com a cor da categoria', antes > 0);
  await pgD.getByText('Só o que ainda precisa de alguém').click(); await esp(400);
  cobrar('e o filtro deixa só o que precisa de alguém', await pgD.locator('.dia-item').count() < antes);
  cobrar('nenhuma exceção no dia em ordem', errosD.length === 0, errosD[0]);
  await pgD.close();
}

console.log('\n🎨 As chamadas da casa, com horário, pessoas e cor (fase 211)');
{
  const pgC = await navegador.newPage({ viewport: { width: 1366, height: 900 } });
  const errosC = [];
  pgC.on('pageerror', (e) => errosC.push(e.message));
  const esp = (ms = 800) => pgC.waitForTimeout(ms);
  await pgC.goto(`file://${ARQUIVO}`); await esp(700);
  await pgC.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgC.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  /* A equipe técnica define as chamadas da casa, como a coordenação e o Líder Diurno. */
  cargoAtual = 'equipe_tecnica';
  await pgC.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await esp(900);
  await pgC.locator('nav.tabbar button', { hasText: 'Chamada' }).first().click(); await esp(1000);
  const main = () => pgC.locator('main.conteudo').innerText();
  let t = await main();
  cobrar('a Chamada mostra as chamadas da casa com o horário e as pessoas',
    /As chamadas da casa/.test(t) && /Ceia/.test(t) && /21:00 · a casa prevê 20 pessoas/.test(t), t.slice(0, 200));
  cobrar('cada chamada da casa tem a barra da cor dela', await pgC.locator('.chamada-da-casa').count() >= 5);
  await pgC.getByRole('button', { name: 'Nova chamada da casa' }).click(); await esp(500);
  const folha = pgC.locator('.overlay');
  await folha.getByRole('button', { name: 'Lazer ou atividade' }).click();
  await folha.locator('#mc-titulo').fill('Roda de leitura');
  await folha.locator('#mc-hora').fill('16:30');
  await folha.locator('#mc-pessoas').fill('12');
  cobrar('a paleta tem umas cinquenta cores, cada uma com o nome', await folha.locator('.amostra-da-casa').count() >= 45);
  await folha.getByRole('button', { name: 'Jade', exact: true }).click();
  cobrar('a cor escolhida aparece escrita', /Cor da chamada\s*:\s*Jade/.test(await folha.innerText()));
  await folha.getByRole('button', { name: 'Criar a chamada' }).click(); await esp(900);
  t = await main();
  cobrar('a chamada criada entra na lista da casa, na ordem do horário',
    /Roda de leitura/.test(t) && t.indexOf('Lanche da tarde') < t.indexOf('Roda de leitura')
      && t.indexOf('Roda de leitura') < t.indexOf('Janta'), t.slice(0, 300));
  await pgC.getByRole('button', { name: 'Mudar a chamada Roda de leitura' }).click(); await esp(500);
  await folha.locator('#mc-hora').fill('17:00');
  await folha.getByRole('button', { name: 'Guardar a mudança' }).click(); await esp(900);
  cobrar('mudar o horário muda a chamada na lista', /Roda de leitura[\s\S]{0,40}17:00 · a casa prevê 12 pessoas/.test(await main()));
  await pgC.getByRole('button', { name: 'Mudar a chamada Roda de leitura' }).click(); await esp(500);
  await folha.getByRole('button', { name: /Tirar esta chamada/ }).click();
  await folha.getByRole('button', { name: 'Tirar da lista' }).click(); await esp(900);
  t = await main();
  cobrar('tirar da lista tira, e diz que o que foi feito continua', !/Roda de leitura/.test(t) && /continuam no registro/.test(t));
  await pgC.locator('.chamada-da-casa button.chamadacard', { hasText: 'Ceia' }).click(); await esp(1000);
  cobrar('abrir a chamada da casa com um toque já mostra quem conferir', /Ceia/.test(await main()) && /Aberta por/.test(await main()));
  cobrar('nenhuma exceção nas chamadas da casa', errosC.length === 0, errosC[0]);
  await pgC.close();
}

console.log('\n👪 Corrigir um familiar, com o antes guardado (fase 215)');
{
  const pgK = await navegador.newPage({ viewport: { width: 1366, height: 900 } });
  const errosK = [];
  pgK.on('pageerror', (e) => errosK.push(e.message));
  const esp = (ms = 800) => pgK.waitForTimeout(ms);
  await pgK.goto(`file://${ARQUIVO}`); await esp(700);
  await pgK.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgK.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'coordenador';
  await pgK.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgK.locator('.pessoa-cartao').filter({ hasText: 'Alice' }).first().click(); await esp(1200);
  await pgK.getByRole('tab', { name: /Família/ }).click(); await esp(800);
  await pgK.getByRole('button', { name: /^Editar Rosângela/ }).click(); await esp(500);
  const folha = pgK.locator('.overlay');
  cobrar('a folha de corrigir vem preenchida com o que consta', (await folha.locator('#cc-tel').inputValue()).length > 5);
  await folha.locator('#cc-tel').fill('51 97777-1234');
  await folha.locator('#cc-motivo').fill('A mãe trocou de número.');
  await folha.getByRole('button', { name: 'Guardar', exact: true }).click(); await esp(900);
  cobrar('o telefone novo aparece no cartão', /51 97777-1234/.test(await pgK.locator('main.conteudo').innerText()));
  await pgK.getByRole('button', { name: /^Editar Rosângela/ }).click(); await esp(700);
  const t = await folha.innerText();
  cobrar('e a correção anterior aparece, com o que constava e o motivo',
    /Correções anteriores/i.test(t) && /trocou de número/.test(t));
  await folha.getByRole('button', { name: 'Cancelar' }).click();
  cobrar('nenhuma exceção ao corrigir o familiar', errosK.length === 0, errosK[0]);
  await pgK.close();
}

console.log('\n🕘 O perfil em ordem, com a hora e a busca dos atendimentos (fase 275)');
{
  const pgO = await navegador.newPage({ viewport: { width: 390, height: 844 } });
  const errosO = [];
  pgO.on('pageerror', (e) => errosO.push(e.message));
  const esp = (ms = 800) => pgO.waitForTimeout(ms);
  await pgO.goto(`file://${ARQUIVO}`); await esp(700);
  await pgO.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgO.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  await pgO.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await esp(900);
  cargoAtual = 'equipe_tecnica';
  const ac = pgO.getByRole('button', { name: 'Acolhidos', exact: true }).filter({ visible: true });
  if (await ac.count()) await ac.first().click();
  else { await pgO.getByRole('button', { name: 'Mais' }).first().click(); await esp(300);
         await pgO.getByRole('button', { name: /Acolhidos/ }).filter({ visible: true }).first().click(); }
  await esp(900);
  await pgO.locator('main').getByText(/Alice/).first().click(); await esp(1200);
  /* As datas de uma lista, na ordem em que aparecem. */
  const datas = async (sel) => (await pgO.locator(sel).allInnerTexts()).map((t) => {
    const m = /(\d{2})\/(\d{2})\/(\d{4})(?: às (\d{2}):(\d{2}))?/.exec(t);
    return m ? `${m[3]}${m[2]}${m[1]}${m[4] ?? '00'}${m[5] ?? '00'}` : null;
  }).filter(Boolean);
  const emOrdem = (l) => l.length > 1 && l.every((x, i) => i === 0 || l[i - 1] >= x);

  await pgO.getByRole('tab', { name: /Saúde/ }).click(); await esp(900);
  const saude = await datas('.historico-saude > li');
  cobrar('a Saúde do perfil tem o histórico de saúde, com a data e a hora', saude.length > 1);
  cobrar('e o histórico vem com o mais recente em cima', emOrdem(saude), saude.join(' '));

  await pgO.getByRole('tab', { name: /Atendimentos/ }).click(); await esp(900);
  const antes = await datas('ol.relatorio-tecnico > li');
  cobrar('os atendimentos vêm com o mais recente em cima', emOrdem(antes), antes.join(' '));
  cobrar('cada atendimento diz a hora em que aconteceu',
    (await pgO.locator('ol.relatorio-tecnico > li').allInnerTexts()).every((t) => / às \d{2}:\d{2}/.test(t)));
  cobrar('e quando foi registrado', /Registrado em \d{2}\/\d{2}\/\d{4} às/.test(await pgO.locator('main').innerText()));

  await pgO.getByRole('button', { name: /Registrar atendimento da equipe técnica/ }).click(); await esp(600);
  const f = pgO.locator('.overlay').last();
  cobrar('a folha do atendimento pede a hora, já com a hora de agora', /^\d{2}:\d{2}$/.test(await f.locator('#at-hora').inputValue()));
  await f.getByRole('button', { name: 'Assistência Social' }).click();
  /* Onde foi, o local e quem atendeu (fase 284). */
  await f.getByRole('button', { name: /^Externo/ }).click();
  await f.locator('#at-local').fill('Casa da madrinha, Restinga');
  await f.locator('#at-prof').fill('Sara Barcelos');
  await f.locator('#at-hora').fill('00:05');
  await f.locator('#at-relato').fill('Ligação para a madrinha sobre o passeio da escola (ensaio 275).');
  await f.getByRole('button', { name: /^Registrar/ }).last().click(); await esp(1300);
  const primeiro = await pgO.locator('ol.relatorio-tecnico > li.linha-atendimento').first().innerText();
  cobrar('o atendimento registrado aparece no alto, com a hora escrita', /às 00:05/.test(primeiro) && /madrinha/.test(primeiro), primeiro.slice(0, 120));
  cobrar('e diz Assistência Social, que foi fora da casa, onde e quem atendeu (fase 284)',
    /Assistência Social/.test(primeiro) && /Externo, fora da casa, Casa da madrinha/.test(primeiro)
      && /Atendimento por Sara Barcelos/.test(primeiro), primeiro.slice(0, 200));
  cobrar('quem registrou pode juntar arquivo ao atendimento',
    await pgO.locator('ol.relatorio-tecnico > li.linha-atendimento').first().getByRole('button', { name: 'Juntar arquivo' }).count() === 1);
  /* O PDF do atendimento se vê na tela (fase 304): o quadro do navegador ficava em branco no
     Android e parado na primeira página no iPhone. Agora o sistema desenha as páginas. */
  {
    const linha = (t) => `BT /F1 28 Tf 72 720 Td (${t}) Tj ET`;
    const paginas = ['Pagina um do oficio ficticio', 'Pagina dois do oficio ficticio'];
    const objs = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>`];
    for (const t of paginas) { const c = linha(t); objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${objs.length + 2} 0 R /Resources << /Font << /F1 7 0 R >> >> >>`); objs.push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`); }
    objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    let pdf = '%PDF-1.4\n'; const lug = objs.map((o, i) => { const at = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
    const xref = pdf.length; pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + lug.map((v) => `${String(v).padStart(10, '0')} 00000 n \n`).join('');
    pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    await pgO.locator('ol.relatorio-tecnico > li.linha-atendimento').first().getByRole('button', { name: 'Juntar arquivo' }).click(); await esp(600);
    await pgO.locator('#junta-arq-arquivo').setInputFiles({ name: 'oficio-304.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf, 'latin1') }); await esp(1200);
    await pgO.locator('.overlay').last().getByRole('button', { name: 'Juntar ao atendimento' }).click(); await esp(1500);
    await pgO.locator('ol.relatorio-tecnico > li.linha-atendimento').first().getByRole('button', { name: 'Abrir oficio-304.pdf' }).click(); await esp(4000);
    const desenhadas = await pgO.locator('.overlay .pdf-paginas img').count();
    cobrar('o PDF juntado ao atendimento abre com as duas páginas desenhadas na tela (fase 304)', desenhadas === 2, `${desenhadas} páginas`);
    cobrar('e, depois de ver, o arquivo do atendimento se baixa (fase 306)',
      await pgO.locator('.overlay').last().getByRole('button', { name: 'Baixar' }).count() === 1);
    await pgO.locator('.overlay').last().getByRole('button', { name: 'Fechar' }).click(); await esp(400);
  }
  /* A linha do perfil (fase 305, pedido de 10/11): a faixa com a área e a data, quem cadastrou,
     e os documentos do dossiê na mesma linha, abertos pelo olho. */
  {
    const cartao = await pgO.locator('ol.relatorio-tecnico > li.linha-atendimento').first().innerText();
    cobrar('o cartão do atendimento tem a faixa com a área e a data, e quem cadastrou (fase 305)',
      /Atendimento · Assistência Social/.test(cartao) && /registrado por/.test(cartao) && /Relato do atendimento/.test(cartao), cartao.slice(0, 160));
    const deQuem = await pgO.locator('ol.relatorio-tecnico > li.linha-atendimento').first().locator('.cartao-de-quem').innerText().catch(() => '');
    cobrar('e a linha em destaque diz de qual criança é e quem registrou, sem a função (fase 380)',
      /^\S.+ · registrado por \S/.test(deQuem) && !/\(|Psicólog|Assistente social|técnica/i.test(deQuem), deQuem);
    const docsNaLinha = pgO.locator('ol.relatorio-tecnico > li.linha-documento');
    cobrar('os documentos do dossiê entram na mesma linha dos atendimentos (fase 305)', await docsNaLinha.count() > 0);
    await docsNaLinha.first().getByRole('button', { name: /^Abrir / }).click(); await esp(3000);
    cobrar('e o documento abre pelo olho, com Baixar depois de ver',
      (await pgO.locator('.overlay img.previa-img, .overlay .pdf-paginas, .overlay iframe.previa-quadro').count()) > 0
        && (await pgO.locator('.overlay').last().getByRole('button', { name: 'Baixar' }).count()) === 1);
    await pgO.locator('.overlay').last().getByRole('button', { name: 'Fechar' }).click(); await esp(400);
  }
  cobrar('e a técnica tem o botão de baixar os atendimentos em Word',
    await pgO.getByRole('button', { name: /Baixar os atendimentos em Word/ }).count() === 1);

  await pgO.locator('#at-busca').fill('madrinha passeio'); await esp(400);
  const achados = await pgO.locator('ol.relatorio-tecnico > li').count();
  cobrar('a busca por palavra acha o atendimento', achados >= 1 && /encontrado/.test(await pgO.locator('main').innerText()));
  await pgO.locator('#at-busca').fill('palavra-que-nao-existe-em-lugar-nenhum'); await esp(400);
  cobrar('a busca sem achado diz que não achou', /Nenhum atendimento com essa busca/.test(await pgO.locator('main').innerText()));
  await pgO.getByRole('button', { name: 'Limpar a busca' }).click(); await esp(300);
  const todos = await pgO.locator('ol.relatorio-tecnico > li').count();
  const de = antes.at(-1) ? `${antes.at(-1).slice(0, 4)}-${antes.at(-1).slice(4, 6)}-${antes.at(-1).slice(6, 8)}` : '';
  if (de) {
    await pgO.locator('.busca-periodo input[type=date]').nth(1).fill(de); await esp(400);
    const noPeriodo = await pgO.locator('ol.relatorio-tecnico > li').count();
    cobrar('a busca por período deixa só o que está até a data', noPeriodo >= 1 && noPeriodo < todos, `${noPeriodo} de ${todos}`);
  }

  await pgO.getByRole('tab', { name: /Família/ }).click(); await esp(900);
  const visitas = await pgO.locator('.lista').filter({ hasText: /visit|Visit/ }).first().allInnerTexts();
  cobrar('nenhuma exceção no perfil em ordem', errosO.length === 0, errosO[0]);
  void visitas;
  await pgO.close();
}

console.log('\n🗂️ Os documentos na área restrita do Judiciário (fase 216)');
{
  const pgJ = await navegador.newPage({ viewport: { width: 1366, height: 900 } });
  const errosJ = [];
  pgJ.on('pageerror', (e) => errosJ.push(e.message));
  const esp = (ms = 800) => pgJ.waitForTimeout(ms);
  await pgJ.goto(`file://${ARQUIVO}`); await esp(700);
  await pgJ.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgJ.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'equipe_tecnica';
  await pgJ.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await esp(900);
  await pgJ.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgJ.locator('.pessoa-cartao').filter({ hasText: 'Alice' }).first().click(); await esp(1200);
  await pgJ.getByRole('tab', { name: /Judiciário/ }).click(); await esp(800);
  /* O Judiciário em blocos que se abrem (fase 285). */
  const chegada = pgJ.locator('section.bloco-que-abre[data-bloco=chegada]');
  const cabecaChegada = chegada.locator('button.bloco-cabeca');
  cobrar('o Judiciário abre em blocos fechados, com uma linha do que tem dentro (fase 285)',
    (await cabecaChegada.getAttribute('aria-expanded')) === 'false' && /Entrada em \d{2}\/\d{2}\/\d{4}/.test(await cabecaChegada.innerText())
      && !/quem trouxe/.test(await chegada.innerText()), await cabecaChegada.innerText());
  await cabecaChegada.click(); await esp(300);
  cobrar('e o toque no triângulo abre o bloco', /quem trouxe/.test(await chegada.innerText()));
  await cabecaChegada.click(); await esp(300);
  cobrar('e fecha de novo', (await cabecaChegada.getAttribute('aria-expanded')) === 'false');
  await pgJ.getByRole('button', { name: 'Abrir a área restrita' }).click(); await esp(1200);

  const bloco = pgJ.locator('section.documentos-da-categoria');
  cobrar('a área restrita aberta mostra os documentos, com o relatório de acolhimento',
    (await bloco.count()) > 0 && /Relatório de acolhimento/.test(await bloco.innerText()));
  await bloco.getByRole('button', { name: 'Anexar Relatório de acolhimento' }).click(); await esp(500);
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
  await pgJ.locator('#anx-arq-arquivo').setInputFiles({ name: 'relatorio.pdf', mimeType: 'application/pdf', buffer: pdf }); await esp(600);
  await pgJ.locator('.overlay').getByRole('button', { name: /anexar/i }).last().click(); await esp(1000);
  const depois = await bloco.innerText();
  cobrar('o relatório anexado aparece, ainda por conferir', /relatorio\.pdf/.test(depois) && /ainda não conferido/.test(depois), depois.slice(0, 300));
  await bloco.getByRole('button', { name: /^Abrir Relatório de acolhimento/ }).first().click(); await esp(900);
  cobrar('e abre para conferir', /Conferir|Documento/.test(await pgJ.locator('.overlay').innerText()));
  /* A Lara tem o motivo judicial cadastrado: os blocos de dentro da área restrita (fase 285). */
  for (let k = 0; k < 3 && await pgJ.locator('.overlay').count(); k++) {
    await pgJ.locator('.overlay').last().click({ position: { x: 4, y: 4 } }).catch(() => {}); await esp(400);
  }
  await pgJ.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgJ.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(700);
  await pgJ.locator('.pessoa-cartao').filter({ hasText: 'Lara' }).first().click(); await esp(1200);
  await pgJ.getByRole('tab', { name: /Judiciário/ }).click(); await esp(800);
  await pgJ.getByRole('button', { name: 'Abrir a área restrita' }).click(); await esp(1200);
  const sit = pgJ.locator('section.bloco-que-abre[data-bloco=situacao] button.bloco-cabeca');
  const proc = pgJ.locator('section.bloco-que-abre[data-bloco=processo] button.bloco-cabeca');
  cobrar('dentro da área restrita, a situação e o motivo abertos, e a medida e o processo num bloco com a linha do que tem',
    (await sit.getAttribute('aria-expanded')) === 'true' && (await proc.getAttribute('aria-expanded')) === 'false'
      && /Acolhimento institucional/.test(await proc.innerText()), await proc.innerText().catch(() => 'sem o bloco'));
  cobrar('nenhuma exceção nos documentos do Judiciário', errosJ.length === 0, errosJ[0]);
  await pgJ.close();
}

console.log('\n🩺 O laudo junto da alergia, e as receitas dos remédios no perfil (fase 217)');
{
  const pgS = await navegador.newPage({ viewport: { width: 1366, height: 900 } });
  const errosS = [];
  pgS.on('pageerror', (e) => errosS.push(e.message));
  const esp = (ms = 800) => pgS.waitForTimeout(ms);
  await pgS.goto(`file://${ARQUIVO}`); await esp(700);
  await pgS.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgS.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'enfermagem';
  await pgS.locator('select.troca-cargo-sel').selectOption('enfermagem'); await esp(900);
  await pgS.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgS.locator('.pessoa-cartao').filter({ hasText: 'Alice' }).first().click(); await esp(1200);
  await pgS.getByRole('tab', { name: /Saúde/ }).click(); await esp(800);
  const saude = pgS.locator('#perfil-saude');
  const antes = await saude.innerText();
  cobrar('a alergia da Alice traz o laudo junto', /Laudo médico/.test(antes), antes.slice(0, 300));
  await saude.getByRole('button', { name: /^Abrir Laudo médico de/ }).first().click(); await esp(900);
  cobrar('o laudo abre', /Laudo médico/.test(await pgS.locator('.overlay').innerText()));
  await pgS.locator('.overlay').getByRole('button', { name: /Fechar|Cancelar/ }).first().click(); await esp(500);
  await saude.getByRole('button', { name: /^Anexar laudo ou receita de Amendoim, pasta/ }).click(); await esp(600);
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
  await pgS.locator('#anx-arq-arquivo').setInputFiles({ name: 'receita.pdf', mimeType: 'application/pdf', buffer: pdf }); await esp(600);
  await pgS.locator('.overlay').getByRole('button', { name: /^Anexar$/ }).last().click(); await esp(1200);
  const linhaRest = saude.locator('li').filter({ hasText: 'Não servir: Amendoim' });
  cobrar('a receita anexada aparece junto da restrição, por conferir',
    /Receita médica/.test(await linhaRest.innerText()) && /ainda não conferido/.test(await linhaRest.innerText()),
    (await linhaRest.innerText()).slice(0, 200));
  const rem = pgS.locator('.remedios-e-receitas');
  cobrar('os remédios dela aparecem no perfil, com as receitas',
    (await rem.count()) > 0 && (await rem.getByRole('button', { name: /^Receitas de/ }).count()) > 0);
  await rem.getByRole('button', { name: /^Receitas de/ }).first().click(); await esp(900);
  cobrar('e as receitas do remédio abrem no perfil', /Receitas e bulas/.test(await pgS.locator('.overlay').innerText()));
  await pgS.locator('.overlay').getByRole('button', { name: 'Fechar' }).last().click(); await esp(400);

  // O educador vê o laudo junto da alergia, sem anexar nem ver as receitas.
  cargoAtual = 'educador';
  await pgS.locator('select.troca-cargo-sel').selectOption('educador'); await esp(900);
  await pgS.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgS.locator('.pessoa-cartao').filter({ hasText: 'Alice' }).first().click(); await esp(1200);
  await pgS.getByRole('tab', { name: /Saúde/ }).click(); await esp(800);
  const doEducador = pgS.locator('#perfil-saude');
  cobrar('o educador vê o laudo, sem o botão de anexar nem as receitas',
    /Laudo médico/.test(await doEducador.innerText())
      && (await doEducador.getByRole('button', { name: /^Anexar laudo/ }).count()) === 0
      && (await pgS.locator('.remedios-e-receitas').count()) === 0);
  cobrar('nenhuma exceção no laudo e nas receitas', errosS.length === 0, errosS[0]);
  await pgS.close();
}

console.log('\n🖍️ O atendimento da equipe técnica, com o desenho (fase 218)');
{
  const pgT = await navegador.newPage({ viewport: { width: 1366, height: 900 } });
  const errosT = [];
  pgT.on('pageerror', (e) => errosT.push(e.message));
  const esp = (ms = 800) => pgT.waitForTimeout(ms);
  await pgT.goto(`file://${ARQUIVO}`); await esp(700);
  await pgT.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgT.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'equipe_tecnica';
  await pgT.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await esp(900);
  await pgT.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgT.locator('.pessoa-cartao').filter({ hasText: 'Alice' }).first().click(); await esp(1200);
  await pgT.getByRole('tab', { name: /Atendimentos/ }).click(); await esp(900);
  const bloco = pgT.locator('section.atendimentos-tecnicos');
  /* Desde a 305 os arquivos ficam à vista no cartão, cada um com o olho. */
  cobrar('a aba Atendimentos traz os da equipe técnica, com o desenho',
    (await bloco.count()) > 0 && /Psicologia/.test(await bloco.innerText()) && /O desenho da sessão/.test(await bloco.innerText()));
  await bloco.getByRole('button', { name: 'Abrir O desenho da sessão' }).click(); await esp(900);
  cobrar('o desenho abre', (await pgT.locator('.overlay img').count()) > 0);
  await pgT.locator('.overlay').getByRole('button', { name: 'Fechar' }).click(); await esp(400);

  await bloco.getByRole('button', { name: 'Registrar atendimento da equipe técnica' }).click(); await esp(600);
  const folha = pgT.locator('.overlay');
  await folha.getByRole('button', { name: 'Psicopedagogia' }).click();
  await folha.getByRole('button', { name: /^Interno/ }).click();
  await folha.locator('#at-local').fill('Sala de estudos');
  await folha.locator('#at-relato').fill('Atividade de leitura com jogo de palavras; a folha da atividade vai anexada.');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await pgT.locator('#at-arq-arquivo').setInputFiles({ name: 'atividade.png', mimeType: 'image/png', buffer: png }); await esp(700);
  /* Desde a 233 o arquivo escolhido já entra na lista da mensagem, sem o Pôr no atendimento. */
  await folha.getByRole('textbox', { name: 'O que é atividade.png' }).fill('A folha da atividade');
  await folha.getByRole('button', { name: 'Registrar o atendimento' }).click(); await esp(1200);
  const depois = await bloco.innerText();
  cobrar('o atendimento novo aparece, com a folha da atividade',
    /Psicopedagogia/.test(depois) && /A folha da atividade/.test(depois) && /Atendimento registrado/.test(depois), depois.slice(0, 300));

  /* A barra de ações do perfil (fase 308) leva à folha do atendimento, e o atendimento
     coletivo (fase 309) vai ao perfil de cada criança marcada, com quem mais participou. */
  const barra = pgT.locator('.acoes-do-perfil');
  cobrar('a técnica vê a barra de ações no perfil', (await barra.count()) > 0
    && /Registrar atendimento/.test(await barra.innerText()) && /Anexar documento/.test(await barra.innerText()));
  await pgT.getByRole('tab', { name: /Geral/ }).click(); await esp(500);
  await barra.getByRole('button', { name: /^Registrar atendimento$/ }).click(); await esp(1200);
  const fg = pgT.locator('.overlay').last();
  cobrar('o botão da barra abre a folha do atendimento, na aba Atendimentos',
    (await fg.count()) > 0 && /Atendimento da equipe técnica/.test(await fg.locator('h3').innerText()));
  await fg.getByRole('button', { name: 'Psicologia' }).click();
  await fg.getByRole('button', { name: 'Coletivo' }).click(); await esp(600);
  await fg.locator('#at-local').fill('Sala de convivência');
  await fg.getByRole('button', { name: /^Interno/ }).click();
  await fg.locator('#at-relato').fill('Roda de conversa sobre os combinados do quarto (ensaio 309).');
  cobrar('o coletivo pede outra criança antes de registrar',
    await fg.getByRole('button', { name: 'Registrar o atendimento' }).isDisabled());
  const outra = fg.locator('label.participante').first();
  const nomeOutra = (await outra.innerText()).trim();
  await outra.locator('input').check(); await esp(300);
  await fg.getByRole('button', { name: 'Registrar o atendimento' }).click(); await esp(1300);
  const comGrupo = await bloco.innerText();
  cobrar('o atendimento coletivo aparece com a forma e quem mais participou',
    /Atendimento registrado no perfil de cada uma das 2 crianças/.test(comGrupo) && /Coletivo/.test(comGrupo)
    && comGrupo.includes(nomeOutra), comGrupo.slice(0, 300));

  // O educador não vê o bloco.
  cargoAtual = 'educador';
  await pgT.locator('select.troca-cargo-sel').selectOption('educador'); await esp(900);
  await pgT.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgT.locator('.pessoa-cartao').filter({ hasText: 'Alice' }).first().click(); await esp(1200);
  /* Desde a 221 a aba nem aparece para o educador: os Atendimentos são os da equipe técnica. */
  cobrar('o educador não vê os atendimentos da equipe técnica',
    (await pgT.getByRole('tab', { name: /Atendimentos/ }).count()) === 0
    && (await pgT.locator('section.atendimentos-tecnicos').count()) === 0);
  /* Mas registra o atendimento comportamental da casa, pela aba Geral (fase 307, decidido em 10/11). */
  await pgT.getByRole('button', { name: /Registrar atendimento comportamental/ }).click(); await esp(600);
  const fc = pgT.locator('.overlay').last();
  cobrar('o educador abre o atendimento comportamental, com a área já escolhida',
    /Atendimento comportamental da casa/.test(await fc.locator('h3').innerText()));
  await fc.getByRole('button', { name: /^Interno/ }).click();
  await fc.locator('#at-local').fill('Sala da casa');
  await fc.locator('#at-relato').fill('Conversa depois da briga no quarto; combinado de chamar a educadora antes (ensaio 307).');
  await fc.getByRole('button', { name: /^Registrar/ }).last().click(); await esp(1300);
  cobrar('e registra, sem passar a ler os atendimentos',
    /Atendimento registrado/.test(await pgT.locator('main').innerText())
    && (await pgT.getByRole('tab', { name: /Atendimentos/ }).count()) === 0);
  cobrar('nenhuma exceção no atendimento da equipe técnica', errosT.length === 0, errosT[0]);
  await pgT.close();
}

/*
 * O PERFIL COMO FERRAMENTA DE TRABALHO (fase 221, pedido de 14/10): abre na
 * Geral, com os dados dela; o dia de hoje não está no perfil; o Dia a dia é
 * para consultar; os Atendimentos são o relatório da equipe técnica, o mais
 * novo em cima; e cada aba tem os seus números.
 */
{
  console.log('\n🗂️  O perfil reorganizado — Geral, Dia a dia, Atendimentos e os números');
  const pgP = await navegador.newPage({ viewport: { width: 1280, height: 900 } });
  const errosP = []; pgP.on('pageerror', (e) => errosP.push(e.message));
  const esp = (ms) => pgP.waitForTimeout(ms);
  await pgP.goto(`file://${ARQUIVO}`); await esp(700);
  await pgP.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgP.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'equipe_tecnica';
  await pgP.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await esp(900);
  await pgP.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgP.locator('.pessoa-cartao').filter({ hasText: 'Alice' }).first().click(); await esp(1300);
  const aberta = await pgP.locator('main.conteudo nav.abas-perfil [aria-selected=true]').innerText();
  const geral = await pgP.locator('main.conteudo').innerText();
  cobrar('o perfil abre na Geral', /Geral/.test(aberta), aberta);
  /* Desde a 315, no monitor a ficha Quem é mora no cabeçalho do perfil, ao lado da foto, e
     vale para todas as abas; a página deste bloco tem 1280 px. */
  cobrar('o perfil traz idade, casa, tempo de acolhimento, escola e PIA, ao lado da foto',
    (await pgP.locator('.ficha-no-topo').isVisible())
    && /Idade/.test(geral) && /No acolhimento/.test(geral) && /há \d/.test(geral)
    && /Escola/.test(geral) && /PIA/.test(geral), geral.slice(0, 400));
  cobrar('a Geral traz a família dela', /A família · \d/i.test(geral) && /Genitora|Madrinha/.test(geral));
  cobrar('o perfil não tem mais a aba Hoje nem o remédio de hoje',
    (await pgP.getByRole('tab', { name: /^Hoje$/ }).count()) === 0 && !/Remédio de hoje/.test(geral));
  cobrar('a alergia continua no alto, antes das abas', /Alergia a Amendoim/.test(geral));

  await pgP.getByRole('tab', { name: /Dia a dia/ }).click(); await esp(900);
  const dd = await pgP.locator('main.conteudo').innerText();
  cobrar('o Dia a dia é para consultar o que a casa registrou, dia por dia',
    /O dia a dia de Alice/i.test(dd) && (await pgP.getByRole('textbox', { name: 'O dia' }).count() + await pgP.locator('input[type=date][aria-label="O dia"]').count()) > 0);
  cobrar('o Dia a dia traz as chamadas em números', /As chamadas de Alice nos últimos 30 dias/i.test(dd), dd.slice(0, 300));

  await pgP.getByRole('tab', { name: /Atendimentos/ }).click(); await esp(900);
  const at = await pgP.locator('section.atendimentos-tecnicos').innerText();
  cobrar('os Atendimentos são só os da equipe técnica, sem café nem almoço',
    !/Café da manhã|Almoço/.test(at) && /Psicologia/.test(at) && /Psicopedagogia/.test(at));
  /* A data inteira, com a hora quando há (fase 275); desde a 305 cada cartão da linha (.cartao-linha) abre com a faixa e a data. */
  const datas = await pgP.locator('.cartao-linha').allInnerTexts();
  const iso = datas.map((d) => { const m = /(\d{2})\/(\d{2})\/(\d{4})(?: às (\d{2}:\d{2}))?/.exec(d);
    return m ? `${m[3]}-${m[2]}-${m[1]} ${m[4] ?? ''}` : ''; });
  cobrar('o relatório vem do mais novo para o mais antigo',
    iso.length >= 3 && iso.every((d, i) => i === 0 || iso[i - 1] >= d), iso.join(' '));
  cobrar('os Atendimentos têm os números por área', /em números/i.test(at) && /psicopedagogia/.test(at));
  await pgP.getByRole('button', { name: /^Psicopedagogia · / }).click(); await esp(400);
  const soPsicoped = await pgP.locator('.cartao-linha').allInnerTexts();
  cobrar('o filtro por área mostra só a área escolhida',
    soPsicoped.length > 0 && soPsicoped.every((t) => /Psicopedagogia/.test(t)));

  await pgP.getByRole('tab', { name: /Saúde/ }).click(); await esp(900);
  cobrar('a Saúde traz os números dos últimos 30 dias',
    /A saúde de Alice em números/i.test(await pgP.locator('main.conteudo').innerText()));
  await pgP.getByRole('tab', { name: /Família e visitas/ }).click(); await esp(900);
  cobrar('a Família traz os números da convivência',
    /A convivência de Alice em números/i.test(await pgP.locator('main.conteudo').innerText()));
  await pgP.getByRole('tab', { name: /^Vivências/ }).click(); await esp(900);
  cobrar('a vida na casa tem a aba Vivências, com os números dela (pedidos de 20/10 e 05/11)',
    /A vida de Alice na casa em números/i.test(await pgP.locator('main.conteudo').innerText())
    && await pgP.getByRole('tab', { name: /Vida na casa/ }).count() === 0);
  await pgP.getByRole('tab', { name: /^Documentos/ }).click(); await esp(900);
  {
    /* A aba Documentos abre nos documentos: o dossiê e a lista vêm antes do histórico. */
    const dossie = await pgP.getByRole('button', { name: /Dossiê: documentos e vivências/ }).boundingBox();
    const lista = await pgP.locator('#perfil-documentos').boundingBox();
    const quem = await pgP.getByText(/Quem mexeu/i).first().boundingBox().catch(() => null);
    cobrar('a aba Documentos abre no dossiê e na lista dos documentos, antes de quem mexeu',
      !!dossie && !!lista && dossie.y < lista.y && (!quem || lista.y < quem.y),
      JSON.stringify({ dossie: dossie?.y, lista: lista?.y, quem: quem?.y }));
  }
  cobrar('nenhuma exceção no perfil reorganizado', errosP.length === 0, errosP[0]);
  await pgP.close();
}

console.log('\n📖 A explicação recolhida, com o Como funciona (fase 230)');
{
  const pgX = await navegador.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errosX = [];
  pgX.on('pageerror', (e) => errosX.push(e.message));
  const esp = (ms = 800) => pgX.waitForTimeout(ms);
  await pgX.goto(`file://${ARQUIVO}`); await esp(700);
  await pgX.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgX.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'coordenador';
  await pgX.locator('nav.tabbar button', { hasText: 'Mais' }).first().click(); await esp(350);
  await pgX.locator('.overlay .sheet button.card.row', { hasText: 'Ocorrências' }).first().click(); await esp(1200);
  const caixa = pgX.locator('[data-explica]', { hasText: 'Alguns fatos não cabem na passagem' });
  const fechada = await caixa.innerText();
  cobrar('a explicação mostra a primeira frase e esconde o resto',
    /abrem fluxo próprio/.test(fechada) && !/avisam o líder/.test(fechada), fechada);
  const botao = caixa.getByRole('button', { name: 'Como funciona' });
  const alvo = await botao.boundingBox();
  cobrar('o Como funciona se toca com o dedo', alvo && alvo.height >= 24, alvo && `${alvo.height}px`);
  await botao.click(); await esp(300);
  cobrar('um toque abre o texto inteiro, como era',
    /avisam o líder, a equipe técnica e a coordenação na hora/.test(await caixa.innerText())
    && await caixa.locator('button').getAttribute('aria-expanded') === 'true');
  await caixa.getByRole('button', { name: 'Mostrar menos' }).click(); await esp(300);
  cobrar('e o Mostrar menos recolhe de novo', !/avisam o líder/.test(await caixa.innerText()));
  cobrar('nenhum alerta da tela se recolhe',
    await pgX.locator('.c-crit [data-explica], [data-explica].c-crit, [data-explica].c-warn').count() === 0);
  cobrar('nenhuma exceção na explicação recolhida', errosX.length === 0, errosX[0]);
  await pgX.close();
}

console.log('\n🧭 O Guia do sistema (fase 231)');
{
  const pgG = await navegador.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errosG = [];
  pgG.on('pageerror', (e) => errosG.push(e.message));
  const esp = (ms = 800) => pgG.waitForTimeout(ms);
  await pgG.goto(`file://${ARQUIVO}`); await esp(700);
  await pgG.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgG.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'educador';
  await pgG.locator('select.troca-cargo-sel').selectOption('educador'); await esp(900);
  await pgG.locator('nav.tabbar button', { hasText: 'Mais' }).first().click(); await esp(400);
  cobrar('o Guia é a primeira porta do Mais',
    (await pgG.locator('.overlay .sheet button.card.row b.ff').first().innerText()).trim() === 'Guia do sistema');
  await pgG.locator('.overlay .sheet button.card.row').first().click(); await esp(900);
  const guia = await pgG.locator('main.conteudo').innerText();
  cobrar('o Guia diz o cargo e traz as novidades', /como Educador/i.test(guia) && /Novidades/.test(guia), guia.slice(0, 200));
  /* As Novidades citam telas de outros cargos pelo nome (a 360 fala do Painel das unidades):
     a conferência é da lista de telas, sem elas. */
  const semNovidades = guia.replace(await pgG.locator('#guia-novidades').innerText().catch(() => ''), '');
  cobrar('o educador vê no Guia só as telas dele',
    /Chamada/.test(semNovidades) && !/Painel das unidades/.test(semNovidades) && !/Cofre de acessos/.test(semNovidades));
  cobrar('a aba Atendimentos do perfil não aparece para o educador', !/Atendimentos\. O relatório/.test(guia));
  await pgG.locator('.guia-tela summary', { hasText: 'Agenda' }).click(); await esp(300);
  const aberta = await pgG.locator('.guia-tela[open]').innerText();
  cobrar('uma tela aberta diz o que o cargo faz e o que a Acolhe+AI faz',
    /O que você faz aqui/.test(aberta) && /Com a Acolhe\+AI/.test(aberta), aberta.slice(0, 200));
  await pgG.locator('.guia-tela[open] .guia-abrir').click(); await esp(900);
  cobrar('o botão da tela leva até ela', await pgG.locator('main.conteudo').getAttribute('data-tela') === 'agenda');
  await pgG.locator('nav.tabbar button', { hasText: 'Mais' }).first().click(); await esp(400);
  await pgG.locator('.overlay .sheet button.card.row').first().click(); await esp(900);
  await pgG.locator('#guia-busca').fill('passagem'); await esp(300);
  const achadas = await pgG.locator('.guia-tela[open] summary b').allInnerTexts();
  cobrar('a busca acha a tela e já a mostra aberta', achadas.includes('Passagem'), achadas.join(', '));
  cargoAtual = 'coordenador';
  await pgG.locator('select.troca-cargo-sel').selectOption('coordenador'); await esp(900);
  await pgG.locator('nav.tabbar button', { hasText: 'Mais' }).first().click(); await esp(400);
  await pgG.locator('.overlay .sheet button.card.row').first().click(); await esp(900);
  const daCoord = await pgG.locator('main.conteudo').innerText();
  cobrar('a coordenação vê no Guia a Equipe e a aba Atendimentos', /Equipe/.test(daCoord) && /Atendimentos\. O relatório/.test(daCoord));
  cargoAtual = 'portaria';
  await pgG.locator('select.troca-cargo-sel').selectOption('portaria'); await esp(900);
  /* Desde a 322 a portaria tem o portão e os encontros de alinhamento; entra no portão
     e continua sem o Guia (F21 da pauta). */
  cobrar('a portaria entra no portão, sem o Guia',
    await pgG.locator('main.conteudo').getAttribute('data-tela') === 'portaria'
    && (await pgG.locator('nav.tabbar button', { hasText: /Guia/ }).count()) === 0);
  cobrar('nenhuma exceção no Guia', errosG.length === 0, errosG[0]);
  await pgG.close();
}

console.log('\n📎 Até 10 anexos por mensagem (fase 233)');
{
  const pgM = await navegador.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errosM = [];
  pgM.on('pageerror', (e) => errosM.push(e.message));
  const esp = (ms = 800) => pgM.waitForTimeout(ms);
  /* Fotos de verdade, de cores diferentes: a soma repetida seria recusada. */
  const fotoDe = async (cor) => Buffer.from(await pgM.evaluate((c) => {
    const t = document.createElement('canvas'); t.width = 900; t.height = 700;
    const g = t.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 900, 700);
    g.fillStyle = '#fff'; g.font = '80px sans-serif'; g.fillText(c, 100, 350);
    return t.toDataURL('image/jpeg', 0.8).split(',')[1];
  }, cor), 'base64');
  await pgM.goto(`file://${ARQUIVO}`); await esp(700);
  await pgM.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgM.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'educador';
  await pgM.locator('select.troca-cargo-sel').selectOption('educador'); await esp(900);
  await pgM.locator('nav.tabbar button', { hasText: 'Mais' }).first().click(); await esp(400);
  await pgM.locator('.overlay .sheet button.card.row', { hasText: 'ATA' }).first().click(); await esp(1200);

  /* A linha da ATA com fotos: três entram, uma sai, o Ver abre, e a linha guarda duas. */
  await pgM.locator('#linha-ata').fill('Curativo do joelho trocado depois do futebol; fotos do antes e do depois.');
  const tres = [];
  for (const cor of ['#3a6', '#a36', '#36a']) tres.push({ name: `IMG_${cor.slice(1)}.jpg`, mimeType: 'image/jpeg', buffer: await fotoDe(cor) });
  await pgM.locator('#linha-anexos-arquivo').setInputFiles(tres); await esp(1500);
  cobrar('a galeria entrega as três fotos de uma vez, em miniatura, com a contagem',
    await pgM.locator('.anexos-grade .anexo-cartao').count() === 3
    && /^3 de 10/.test(await pgM.locator('.anexos-da-mensagem [role=status]').first().innerText()));
  await pgM.getByRole('button', { name: 'Tirar o anexo 2' }).click(); await esp(300);
  cobrar('o Tirar remove só aquele anexo, antes de enviar', await pgM.locator('.anexos-grade .anexo-cartao').count() === 2);
  await pgM.locator('.anexo-cartao').first().getByRole('button', { name: 'Ver' }).click(); await esp(300);
  cobrar('o Ver abre a foto inteira antes de enviar', await pgM.locator('.overlay img.previa-img').count() === 1);
  await pgM.locator('.overlay').getByRole('button', { name: 'Fechar' }).click(); await esp(200);
  await pgM.getByRole('button', { name: /Registrar linha com 2 anexos/ }).click(); await esp(1200);
  const naLinha = await pgM.locator('.anexos-da-linha button').allInnerTexts();
  cobrar('a linha guardada mostra os dois anexos, com o nome neutro',
    naLinha.length === 2 && naLinha.every((t) => /foto-\d\.jpg/.test(t)), naLinha.join(', '));
  await pgM.locator('.anexos-da-linha button').first().click(); await esp(800);
  cobrar('o anexo guardado abre na linha', await pgM.locator('.overlay img.previa-img').count() === 1);
  await pgM.locator('.overlay').getByRole('button', { name: 'Fechar' }).click(); await esp(200);

  /* Onze escolhidas de uma vez: entram dez, e a frase diz quantas ficaram de fora. */
  const onze = [];
  for (let k = 0; k < 11; k++) onze.push({ name: `F${k}.jpg`, mimeType: 'image/jpeg', buffer: await fotoDe(`#${(100 + k * 70).toString(16).padStart(3, '0').slice(-3)}`) });
  await pgM.locator('#linha-anexos-arquivo').setInputFiles(onze); await esp(3000);
  const aviso = await pgM.locator('.anexos-da-mensagem [role=alert]').allInnerTexts();
  cobrar('com onze escolhidas, entram dez e a tela diz que uma ficou de fora',
    await pgM.locator('.anexos-grade .anexo-cartao').count() === 10 && aviso.some((t) => /1 ficou de fora/.test(t)),
    aviso.join(' | '));
  cobrar('com dez, a tela diz que a mensagem está cheia', /já tem 10 anexos/.test(await pgM.locator('.anexos-da-mensagem').first().innerText()));

  /* A Acolhe+AI recebe várias de uma vez, e a conversa mostra os nomes. */
  await pgM.locator('.acolhe-botao').click(); await esp(600);
  await pgM.getByRole('button', { name: 'Anexar foto ou documento' }).click(); await esp(300);
  await pgM.locator('#acolhe-anexo-arquivo').setInputFiles(tres.slice(0, 2)); await esp(1200);
  await pgM.locator('#acolhe-pergunta').fill('o que é isto?');
  await pgM.locator('.acolhe-escrever button[type=submit]').click(); await esp(1500);
  const naConversa = await pgM.locator('.acolhe-anexo').last().innerText().catch(() => '');
  cobrar('a Acolhe+AI recebe as duas fotos na mesma pergunta', /IMG_3a6\.jpg, IMG_a36\.jpg/.test(naConversa), naConversa);
  cobrar('nenhuma exceção nos anexos da mensagem', errosM.length === 0, errosM[0]);
  await pgM.close();
}

/*
 * O TEXTO DO PAPEL (fase 234): a técnica anexa o bilhete da escola, a leitura no
 * aparelho devolve o texto, ela corrige e guarda o texto conferido, e a busca do
 * dossiê acha o bilhete pelo que está escrito nele. E no Ver do anexo da linha
 * da ATA, o educador lê e copia, sem guardar.
 */
console.log('\n🔎 O texto do papel, lido no aparelho (fase 234)');
{
  const pgO = await navegador.newPage({ viewport: { width: 1280, height: 900 } });
  const errosO = [];
  pgO.on('pageerror', (e) => errosO.push(e.message));
  const esp = (ms = 800) => pgO.waitForTimeout(ms);
  const bilhete = Buffer.from(await pgO.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 420;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 420);
    g.fillStyle = '#111'; g.font = '46px Arial';
    g.fillText('Escola Municipal Primavera', 60, 110);
    g.fillText('Reunião de pais na sexta-feira, às 14h.', 60, 210);
    g.fillText('Trazer o caderno de recados assinado.', 60, 310);
    return c.toDataURL('image/png').split(',')[1];
  }), 'base64');
  await pgO.goto(`file://${ARQUIVO}`); await esp(700);
  await pgO.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgO.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'equipe_tecnica';
  await pgO.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await esp(900);
  await pgO.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgO.locator('.pessoa-cartao').filter({ hasText: 'Alice' }).first().click(); await esp(1200);
  await pgO.getByRole('tab', { name: /Documentos/ }).click(); await esp(700);
  await pgO.getByRole('button', { name: /Dossiê: documentos e vivências/ }).click(); await esp(1200);
  await pgO.locator('main.conteudo button', { hasText: 'Anexar' }).first().click(); await esp(500);
  await pgO.locator('#anx-arq-arquivo').setInputFiles({ name: 'bilhete.png', mimeType: 'image/png', buffer: bilhete }); await esp(900);
  await pgO.locator('#anx-tit').fill('Bilhete da escola sobre a reunião');
  await pgO.locator('.overlay .rodape button').last().click(); await esp(1200);
  const botaoDoDoc = pgO.getByRole('button', { name: /Conferir agora|Abrir/ });
  await pgO.locator('main.conteudo div').filter({ hasText: 'bilhete.png', has: botaoDoDoc })
    .last().locator(botaoDoDoc).first().click(); await esp(900);
  await pgO.getByRole('button', { name: 'Ler o texto do papel' }).click();
  await pgO.locator('#ler-texto-caixa').waitFor({ timeout: 120000 }).catch(() => undefined);
  const lido = await pgO.locator('#ler-texto-caixa').inputValue().catch(() => '');
  cobrar('a leitura no aparelho devolve o texto do papel, com acento', /Primavera/.test(lido) && /Reunião/.test(lido) && /caderno de recados/.test(lido), lido);
  cobrar('e pede para conferir com o papel antes de usar', /Confira com o papel/.test(await pgO.locator('.ler-texto').innerText()));
  await pgO.locator('#ler-texto-caixa').fill(`${lido}\nConferido com o papel.`);
  await pgO.getByRole('button', { name: 'Guardar o texto conferido' }).click(); await esp(900);
  cobrar('o texto conferido fica guardado, com o nome de quem conferiu',
    /Texto conferido guardado/.test(await pgO.locator('.ler-texto').innerText()));
  await pgO.locator('.overlay').getByRole('button', { name: /Fechar|Ainda não/ }).last().click(); await esp(600);
  await pgO.locator('#dossie-procura').fill('caderno de recados'); await esp(400);
  const achadosNaBusca = await pgO.getByRole('list', { name: 'Documentos achados' }).innerText().catch(() => '');
  cobrar('a busca do dossiê acha o bilhete pelo que está escrito nele',
    /Bilhete da escola sobre a reunião/.test(achadosNaBusca) && /caderno de recados/.test(achadosNaBusca), achadosNaBusca);
  await pgO.locator('#dossie-procura').fill('palavra que não existe em papel nenhum'); await esp(300);
  cobrar('e diz quando não acha', /Nenhum documento/.test(await pgO.locator('main.conteudo').innerText()));

  /* O educador, no Ver do anexo da linha da ATA: lê e copia, sem guardar. */
  cargoAtual = 'educador';
  await pgO.locator('select.troca-cargo-sel').selectOption('educador'); await esp(900);
  await pgO.getByRole('button', { name: /^ATA/ }).filter({ visible: true }).first().click(); await esp(1200);
  await pgO.locator('#linha-anexos-arquivo').setInputFiles({ name: 'recado.png', mimeType: 'image/png', buffer: bilhete }); await esp(1200);
  await pgO.locator('.anexo-cartao').first().getByRole('button', { name: 'Ver' }).click(); await esp(400);
  await pgO.getByRole('button', { name: 'Ler o texto do papel' }).click();
  await pgO.locator('#ler-texto-caixa').waitFor({ timeout: 120000 }).catch(() => undefined);
  const daLinha = await pgO.locator('#ler-texto-caixa').inputValue().catch(() => '');
  cobrar('no Ver do anexo da mensagem, o educador lê o texto e copia, sem guardar',
    /Primavera/.test(daLinha) && await pgO.getByRole('button', { name: 'Copiar o texto' }).count() === 1
    && await pgO.getByRole('button', { name: /Guardar o texto/ }).count() === 0, daLinha);
  cobrar('nenhuma exceção na leitura do papel', errosO.length === 0, errosO[0]);
  await pgO.close();
}

/*
 * OS CAMPOS DO CADASTRO PELO PAPEL CONFERIDO (fase 235): a técnica anexa a
 * certidão, lê, confere e guarda o texto; na folha Corrigir o cadastro, o papel
 * sugere o nome, a data e a filiação com o trecho de onde saiu, e os marcados
 * vão para os campos. Quem corrige continua sendo ela, com o motivo.
 */
console.log('\n🪪 Os campos do cadastro pelo papel conferido (fase 235)');
{
  const pgC = await navegador.newPage({ viewport: { width: 1280, height: 900 } });
  const errosC = [];
  pgC.on('pageerror', (e) => errosC.push(e.message));
  const esp = (ms = 800) => pgC.waitForTimeout(ms);
  const certidao = Buffer.from(await pgC.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 760;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 760);
    g.fillStyle = '#111'; g.font = '44px Arial';
    ['CERTIDÃO DE NASCIMENTO', 'NOME', 'ALICE FICTÍCIA DOS SANTOS', 'DATA DE NASCIMENTO: 04/03/2016',
     'FILIAÇÃO', 'MARIA FICTÍCIA DOS SANTOS', 'JOÃO FICTÍCIO DA SILVA']
      .forEach((l, k) => g.fillText(l, 60, 90 + k * 95));
    return c.toDataURL('image/png').split(',')[1];
  }), 'base64');
  await pgC.goto(`file://${ARQUIVO}`); await esp(700);
  await pgC.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgC.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'equipe_tecnica';
  await pgC.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await esp(900);
  await pgC.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgC.locator('.pessoa-cartao').filter({ hasText: 'Alice' }).first().click(); await esp(1200);
  await pgC.getByRole('tab', { name: /Documentos/ }).click(); await esp(700);
  await pgC.getByRole('button', { name: /Dossiê: documentos e vivências/ }).click(); await esp(1200);
  await pgC.locator('main.conteudo button', { hasText: 'Anexar' }).first().click(); await esp(500);
  await pgC.locator('#anx-arq-arquivo').setInputFiles({ name: 'certidao-papel.png', mimeType: 'image/png', buffer: certidao }); await esp(900);
  await pgC.locator('#anx-tit').fill('Certidão de nascimento');
  await pgC.locator('.overlay .rodape button').last().click(); await esp(1200);
  const botaoDoDoc = pgC.getByRole('button', { name: /Conferir agora|Abrir/ });
  await pgC.locator('main.conteudo div').filter({ hasText: 'certidao-papel.png', has: botaoDoDoc })
    .last().locator(botaoDoDoc).first().click(); await esp(900);
  await pgC.getByRole('button', { name: 'Ler o texto do papel' }).click();
  await pgC.locator('#ler-texto-caixa').waitFor({ timeout: 120000 }).catch(() => undefined);
  await pgC.getByRole('button', { name: 'Guardar o texto conferido' }).click(); await esp(900);
  await pgC.locator('.overlay').getByRole('button', { name: /Fechar|Ainda não/ }).last().click(); await esp(600);
  await pgC.getByRole('button', { name: /Perfil/ }).first().click(); await esp(1000);
  await pgC.getByRole('tab', { name: /Documentos/ }).click(); await esp(600);
  await pgC.getByRole('button', { name: /Corrigir o cadastro/ }).click(); await esp(900);
  const opcoes = await pgC.locator('#cor-papel option').allInnerTexts();
  cobrar('a folha de corrigir oferece o papel com texto conferido', opcoes.some((o) => /Certidão de nascimento/.test(o)), opcoes.join(' | '));
  const valor = await pgC.locator('#cor-papel option', { hasText: 'Certidão de nascimento' }).first().getAttribute('value');
  await pgC.locator('#cor-papel').selectOption(valor ?? ''); await esp(400);
  const sugere = await pgC.getByRole('list', { name: 'O que o papel sugere' }).innerText().catch(() => '');
  cobrar('o papel sugere o nome, a data e a filiação, cada um com o trecho de onde saiu',
    /Alice Fictícia dos Santos/.test(sugere) && /04\/03\/2016/.test(sugere) && /Maria Fictícia dos Santos/.test(sugere) && /no papel:/.test(sugere), sugere);
  await pgC.getByRole('button', { name: 'Pôr os marcados nos campos' }).click(); await esp(300);
  const campos = {
    nome: await pgC.locator('#cor-nome').inputValue(), nasc: await pgC.locator('#cor-nasc').inputValue(),
    fil: await pgC.locator('#cor-fil').inputValue(), mot: await pgC.locator('#cor-mot').inputValue(),
  };
  cobrar('os marcados vão para os campos da folha, e o motivo cita o papel',
    campos.nome === 'Alice Fictícia dos Santos' && campos.nasc === '2016-03-04'
    && /Maria Fictícia dos Santos\nJoão Fictício da Silva/.test(campos.fil) && /Certidão de nascimento/.test(campos.mot), JSON.stringify(campos));
  cobrar('e nada é corrigido sem o botão de corrigir', await pgC.locator('.overlay h3', { hasText: 'Corrigir o cadastro' }).count() === 1);
  cobrar('nenhuma exceção nos campos pelo papel', errosC.length === 0, errosC[0]);
  await pgC.close();
}

/*
 * OS GRÁFICOS E A PLANILHA DO PERÍODO (fase 236): a folha do período mostra os
 * dois gráficos da casa, com o número ao lado; a planilha pede a finalidade e
 * sai em CSV do Excel; e o Word leva o gráfico como quadro pintado.
 */
console.log('\n📊 Os gráficos e a planilha do período da casa (fase 236)');
{
  const pgP = await navegador.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const errosP = [];
  pgP.on('pageerror', (e) => errosP.push(e.message));
  const esp = (ms = 800) => pgP.waitForTimeout(ms);
  await pgP.goto(`file://${ARQUIVO}`); await esp(700);
  await pgP.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgP.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'coordenador';
  await pgP.locator('select.troca-cargo-sel').selectOption('coordenador'); await esp(900);
  await pgP.getByRole('button', { name: /O período da casa/ }).filter({ visible: true }).first().click(); await esp(1500);
  await pgP.getByRole('button', { name: /Ver a folha antes de baixar/ }).click(); await esp(1200);
  const graficos = pgP.locator('.papel-grafico');
  const textoG = (await graficos.allInnerTexts()).join(' | ');
  cobrar('a folha do período traz os dois gráficos da casa, com o número de cada barra',
    await graficos.count() === 2 && /Conquistas/.test(textoG) && /\d/.test(textoG), textoG.slice(0, 200));
  cobrar('e as barras saem desenhadas', await pgP.locator('.papel-grafico .barra span').count() >= 2);
  await pgP.getByRole('button', { name: 'Baixar a planilha' }).click(); await esp(400);
  await pgP.locator('.overlay textarea').last().fill('Reunião de equipe para olhar o mês da casa');
  const [arquivo] = await Promise.all([
    pgP.waitForEvent('download', { timeout: 15000 }).catch(() => null),
    pgP.getByRole('button', { name: 'Gerar o documento' }).click(),
  ]);
  let csv = '';
  if (arquivo) { const caminho = await arquivo.path(); csv = caminho ? (await import('node:fs')).readFileSync(caminho, 'utf8') : ''; }
  cobrar('a planilha sai em CSV do Excel, com os quadros e os gráficos',
    !!arquivo && /\.csv$/.test(arquivo.suggestedFilename()) && csv.charCodeAt(0) === 0xFEFF
    && /Síntese do período/.test(csv) && /Registros da casa no período/.test(csv) && /Conquistas;\d+/.test(csv),
    `${arquivo?.suggestedFilename()} ${csv.slice(0, 120)}`);
  await esp(600);
  await pgP.getByRole('button', { name: 'Baixar em Word' }).click(); await esp(400);
  await pgP.locator('.overlay textarea').last().fill('Reunião de equipe para olhar o mês da casa');
  const [word] = await Promise.all([
    pgP.waitForEvent('download', { timeout: 15000 }).catch(() => null),
    pgP.getByRole('button', { name: 'Gerar o documento' }).click(),
  ]);
  let xml = '';
  if (word) {
    const caminho = await word.path();
    const { default: JSZip } = await import('jszip');
    xml = caminho ? await (await JSZip.loadAsync((await import('node:fs')).readFileSync(caminho))).file('word/document.xml').async('string') : '';
  }
  cobrar('o Word leva o gráfico como quadro pintado, com o número', /w:fill="1F3864"/.test(xml) && /Registros da casa no período/i.test(xml));
  cobrar('nenhuma exceção nos gráficos e na planilha', errosP.length === 0, errosP[0]);
  await pgP.close();
}

/* O RELATÓRIO DAS VIVÊNCIAS EM WORD (fase 237): o álbum da Alice vira folha e Word. */
console.log('\n📒 O relatório das vivências em Word (fase 237)');
{
  const pgV = await navegador.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const errosV = [];
  pgV.on('pageerror', (e) => errosV.push(e.message));
  const esp = (ms = 800) => pgV.waitForTimeout(ms);
  await pgV.goto(`file://${ARQUIVO}`); await esp(700);
  await pgV.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgV.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'coordenador';
  await pgV.locator('select.troca-cargo-sel').selectOption('coordenador'); await esp(900);
  await pgV.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await pgV.locator('.pessoa-cartao').filter({ hasText: 'Alice' }).first().click(); await esp(1200);
  await pgV.getByRole('tab', { name: /Documentos/ }).click(); await esp(700);
  await pgV.getByRole('button', { name: /Dossiê: documentos e vivências/ }).click(); await esp(1200);
  await pgV.getByRole('tab', { name: /Vivências/ }).click(); await esp(800);
  await pgV.getByRole('button', { name: /Relatório das vivências em Word/ }).click(); await esp(600);
  const lista = await pgV.getByRole('list', { name: 'Vivências do relatório' }).innerText().catch(() => '');
  cobrar('a folha das escolhas lista as vivências da criança', lista.trim().length > 0, lista.slice(0, 120));
  await pgV.getByRole('button', { name: 'Ver a folha' }).click(); await esp(900);
  const papel = await pgV.locator('.overlay').last().innerText().catch(() => '');
  cobrar('a folha do relatório abre com o título e a criança', /Relatório das vivências/i.test(papel) && /Alice/.test(papel), papel.slice(0, 160));
  await pgV.getByRole('button', { name: 'Baixar em Word' }).click(); await esp(400);
  await pgV.locator('.overlay textarea').last().fill('Reunião do PIA da criança com a equipe');
  const [arquivo] = await Promise.all([
    pgV.waitForEvent('download', { timeout: 15000 }).catch(() => null),
    pgV.getByRole('button', { name: 'Gerar o documento' }).click(),
  ]);
  cobrar('o Word do relatório das vivências é baixado', !!arquivo && /\.docx$/.test(arquivo.suggestedFilename()), arquivo?.suggestedFilename());
  cobrar('nenhuma exceção no relatório das vivências', errosV.length === 0, errosV[0]);
  await pgV.close();
}

/*
 * A CRIANÇA CADASTRADA PELA TELA, DE PONTA A PONTA (fase 253, pedido de 28/10:
 * "registrar o perfil e os docs tudo certinho"). Nenhum ensaio passava pelo
 * Cadastrar acolhido. A primeira rodada achou a ficha da chegada sumindo do
 * perfil, e a criança de minutos atrás com escola, PIA, família, seis meses de
 * visitas, memória e o dia de hoje que ninguém registrou.
 */
console.log('\n🧒 A criança cadastrada pela tela (fase 253)');
{
  const pgK = await navegador.newPage({ viewport: { width: 420, height: 900 } });
  const errosK = [];
  pgK.on('pageerror', (e) => errosK.push(e.message));
  const esp = (ms = 800) => pgK.waitForTimeout(ms);
  const mainK = () => pgK.locator('main.conteudo');
  const texto = async () => (await mainK().innerText().catch(() => '')).replace(/\s+/g, ' ');
  const abaK = async (n) => { await mainK().locator('nav.abas-perfil [role=tab]').filter({ hasText: n }).first().click(); await esp(600); await abrirBlocos(mainK()); return texto(); };
  await pgK.goto(`file://${ARQUIVO}`); await esp(700);
  await pgK.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgK.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'coordenador';
  await pgK.locator('select.troca-cargo-sel').selectOption('coordenador'); await esp(900);
  await pgK.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await mainK().getByRole('button', { name: /^Cadastrar acolhido/ }).click(); await esp(700);
  await pgK.locator('#cpf').fill('52998224725');
  await pgK.getByRole('button', { name: /^Conferir$/ }).click(); await esp(600);
  await pgK.locator('#nome').fill('Teodoro Fictício da Silva'); await pgK.locator('#social').fill('Teodoro');
  await pgK.locator('#nasc').fill('2016-03-14'); await pgK.locator('#nat').fill('Porto Alegre/RS');
  await pgK.getByRole('button', { name: /^Continuar$/ }).click(); await esp(400);
  await pgK.locator('#trz').fill('Conselho Tutelar da região leste (fictício)');
  await pgK.locator('#ref').fill('Avó materna, Dona Lurdes (fictícia), autorizada a visitar.');
  await pgK.locator('#cui').fill('Usa óculos para ler; dorme com a luz do corredor acesa.');
  await pgK.locator('#obs').fill('Chegou com uma mochila e o caderno da escola.');
  if (await pgK.locator('#mcap').count()) await pgK.locator('#mcap').fill('Irmão de acolhido já na casa; separar os dois seria pior.');
  await pgK.getByRole('button', { name: /^Continuar$/ }).click(); await esp(400);
  for (const id of ['mot', 'org']) {
    const v = await pgK.locator(`#${id} option`).evaluateAll((os) => os.map((o) => o.value).filter(Boolean));
    await pgK.locator(`#${id}`).selectOption(v[0]);
  }
  await pgK.getByRole('button', { name: /^Continuar$/ }).click(); await esp(400);
  cobrar('a conferência do cadastro mostra o nome, o nascimento e quem trouxe',
    /Teodoro/.test(await texto()) && /14\/03\/2016/.test(await texto()) && /Conselho Tutelar/.test(await texto()));
  await mainK().getByRole('button', { name: /^Cadastrar acolhido$/ }).click(); await esp(1500);
  cobrar('o cadastro grava e abre o perfil da criança', /Teodoro/.test(await texto()) &&
    !(await mainK().locator('.notice.c-crit[role=alert]').count()));
  const geral = await abaK('Geral');
  cobrar('a criança de agora está na casa e no acolhimento desde hoje', /há 0 dias/.test(geral) && !/há \d+ meses/.test(geral), geral.slice(0, 400));
  cobrar('sem escola, PIA ou equipe que ninguém informou', /Escola não informada/.test(geral) && /Sem PIA/.test(geral) && !/EMEF/.test(geral), geral.slice(0, 500));
  cobrar('os cuidados escritos no cadastro aparecem na Geral', /luz do corredor acesa/.test(geral));
  const vivencias = await abaK('Vivências');
  cobrar('e nenhuma memória de fábrica', /memórias guardadas 0/.test(vivencias), vivencias.slice(0, 600));
  const familia = await abaK('Família');
  cobrar('sem família nem visitas que ninguém registrou', /Nenhum contato cadastrado/.test(familia) && /desde o início: 0/.test(familia), familia.slice(0, 500));
  const dia = await abaK('Dia a dia');
  cobrar('o dia a dia dela é só o que alguém registrou', /Nada registrado sobre Teodoro neste dia/.test(dia), dia.slice(0, 300));
  const jud = await abaK('Judiciário');
  cobrar('a ficha da chegada vai para o perfil: quem trouxe, a referência e como chegou',
    /Conselho Tutelar da região leste/.test(jud) && /Dona Lurdes/.test(jud) && /mochila e o caderno/.test(jud), jud.slice(0, 500));
  await abaK('Documentos');
  await mainK().getByRole('button', { name: /Dossiê: documentos e vivências/ }).click(); await esp(1100);
  const certidao = mainK().locator('li').filter({ hasText: /Certidão de nascimento/ }).first();
  await certidao.getByRole('button', { name: /Anexar/ }).click(); await esp(500);
  await pgK.locator('#anx-arq-arquivo').setInputFiles({ name: 'certidao.pdf', mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF') }); await esp(500);
  await pgK.locator('#anx-tit').fill('Certidão de nascimento');
  await pgK.locator('.overlay .sheet .rodape button:not(.sec)').last().click(); await esp(900);
  cobrar('a certidão anexada aparece no item do dossiê', /certidao\.pdf/.test((await certidao.innerText()).replace(/\s+/g, ' ')));
  await pgK.getByRole('button', { name: /← Perfil/ }).first().click(); await esp(700);
  cobrar('e na lista da aba Documentos', /Certidão de nascimento/.test(await abaK('Documentos')));
  await pgK.locator('select.troca-cargo-sel').selectOption('educador'); await esp(900);
  await pgK.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  cobrar('o educador da casa encontra a criança nova na lista', /Teodoro/.test(await texto()));
  cobrar('nenhuma exceção no cadastro', errosK.length === 0, errosK[0]);
  await pgK.close();
}

/*
 * O CPF NO CADASTRO (fase 318, pedido de 13/11: "coloquei um número e não passei
 * pra outra tela"). No protótipo, todo CPF terminado em 0 fingia ser de uma
 * criança do acervo, e o cadastro travava sem botão; o número com um dígito a
 * mais mandava tocar num Conferir apagado; e a criança que entrava sem CPF não
 * tinha onde receber o CPF depois. Aqui, os três caminhos de ponta a ponta.
 */
console.log('\n🪪 O CPF no cadastro (fase 318)');
{
  const pgC = await navegador.newPage({ viewport: { width: 390, height: 844 } });
  const errosC = [];
  pgC.on('pageerror', (e) => errosC.push(e.message));
  const esp = (ms = 700) => pgC.waitForTimeout(ms);
  const mainC = () => pgC.locator('main.conteudo');
  const texto = async () => (await mainC().innerText().catch(() => '')).replace(/\s+/g, ' ');
  await pgC.goto(`file://${ARQUIVO}`); await esp();
  await pgC.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgC.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'equipe_tecnica';
  await pgC.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await esp(900);
  const abrirCadastro = async () => {
    await pgC.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
    const volta = mainC().getByRole('button', { name: /← Acolhidos/ });
    if (await volta.count()) { await volta.first().click(); await esp(); }
    await mainC().getByRole('button', { name: /^Cadastrar acolhido/ }).click(); await esp();
  };
  const ateCadastrar = async (nome) => {
    await pgC.locator('#nome').fill(nome); await pgC.locator('#nasc').fill('2015-08-20');
    await mainC().getByRole('button', { name: /^Continuar$/ }).click(); await esp(400);
    if (await pgC.locator('#mcap').count()) await pgC.locator('#mcap').fill('Irmão de acolhido já na casa; separar os dois seria pior.');
    await mainC().getByRole('button', { name: /^Continuar$/ }).click(); await esp(400);
    for (const id of ['mot', 'org']) {
      const v = await pgC.locator(`#${id} option`).evaluateAll((os) => os.map((o) => o.value).filter(Boolean));
      await pgC.locator(`#${id}`).selectOption(v[0]);
    }
    await mainC().getByRole('button', { name: /^Continuar$/ }).click(); await esp(400);
    await mainC().getByRole('button', { name: /^Cadastrar acolhido$/ }).click(); await esp(1500);
  };

  await abrirCadastro();
  await pgC.locator('#cpf').pressSequentially('123.456.789-00', { delay: 20 }); await esp();
  cobrar('o CPF inventado diz junto do campo que não confere, e oferece seguir sem CPF',
    /Este CPF não confere/.test(await texto())
      && await mainC().locator('.cpf-nao-confere').getByRole('button', { name: 'Seguir sem CPF por enquanto' }).isVisible());
  await pgC.locator('#cpf').fill('529.982.247-251'); await esp(400);
  {
    const t = await texto();
    cobrar('o número com um dígito a mais diz quantos números tem, e não manda tocar no Conferir apagado',
      /O CPF tem 11 números, e aqui há 12/.test(t) && !/Toque em Conferir/.test(t), t.slice(0, 600));
  }
  await pgC.locator('#cpf').fill('123.456.789-00'); await esp(400);
  await mainC().locator('.cpf-nao-confere').getByRole('button', { name: 'Seguir sem CPF por enquanto' }).click(); await esp(300);
  await mainC().getByRole('button', { name: 'Chegou sem documentos' }).click(); await esp(300);
  cobrar('tocar num motivo pronto preenche o motivo do cadastro sem CPF',
    (await pgC.locator('#msc').inputValue()) === 'Chegou sem documentos.');
  await ateCadastrar('Celina Ensaio da Rosa');
  cobrar('o cadastro sem CPF grava e o perfil diz que o CPF está pendente',
    /Celina/.test(await texto()) && /Cadastro sem CPF/.test(await texto()));
  await mainC().getByRole('button', { name: 'Pôr o CPF' }).click(); await esp(400);
  await pgC.locator('#cor-cpf').pressSequentially('318.777.318-46', { delay: 15 }); await esp(300);
  await pgC.locator('[role=dialog]').getByRole('button', { name: /Corrigir, com este motivo/ }).click(); await esp(900);
  cobrar('o CPF que chegou depois entra pelo perfil, e a pendência some', !/Cadastro sem CPF/.test(await texto()));

  await abrirCadastro();
  await pgC.locator('#cpf').pressSequentially('31877731846', { delay: 15 }); await esp(900);
  cobrar('o CPF de quem já está na casa diz isso', /Esta criança já está nesta casa/.test(await texto()));
  await mainC().getByRole('button', { name: 'Abrir o perfil dela' }).click(); await esp(900);
  cobrar('e o botão abre o perfil dela, sem uma segunda ficha', /Celina/.test(await texto()));

  await abrirCadastro();
  await pgC.locator('#cpf').pressSequentially('987.654.321-00', { delay: 15 }); await esp(900);
  cobrar('o CPF de quem está no acervo, mesmo terminado em 0, leva ao retorno dela',
    /está no acervo/.test(await texto()));
  await mainC().getByRole('button', { name: 'Registrar o retorno' }).click(); await esp(1200);
  cobrar('e a folha do retorno abre na criança certa',
    /Registrar o retorno de Marina/.test(await pgC.locator('[role=dialog]').innerText().catch(() => '')));
  cobrar('nenhuma exceção no CPF do cadastro', errosC.length === 0, errosC[0]);
  await pgC.close();
}

/*
 * O RESTO DO CADASTRO E O PERFIL (fase 319, pedido de 13/11: "revise o resto do
 * cadastro e do perfil"). O cadastro aceitava nascimento no futuro e acolhimento
 * antes do nascimento; e no perfil vinte folhas nasciam com o botão de
 * gravar apagado sem dizer por quê. Aqui, as datas e a frase do que falta.
 */
console.log('\n🗓️ O resto do cadastro e o perfil (fase 319)');
{
  const pgD = await navegador.newPage({ viewport: { width: 390, height: 844 } });
  const errosD = [];
  pgD.on('pageerror', (e) => errosD.push(e.message));
  const esp = (ms = 600) => pgD.waitForTimeout(ms);
  const mainD = () => pgD.locator('main.conteudo');
  const falta = async () => (await pgD.locator('.o-que-falta').allInnerTexts()).join(' | ');
  await pgD.goto(`file://${ARQUIVO}`); await esp();
  await pgD.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgD.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'equipe_tecnica';
  await pgD.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await esp(900);
  await pgD.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
  await mainD().getByRole('button', { name: /^Cadastrar acolhido/ }).click(); await esp();
  await pgD.locator('#cpf').fill('52998224725'); await esp(900);
  await pgD.locator('#nome').fill('Dora Datas Ensaio');
  await pgD.locator('#nasc').fill('2031-05-10'); await esp(300);
  cobrar('o nascimento no futuro trava o Continuar e diz por quê',
    await mainD().getByRole('button', { name: /^Continuar$/ }).isDisabled() && /nascimento está no futuro/.test(await falta()), await falta());
  await pgD.locator('#nasc').fill('2016-05-10'); await esp(300);
  await mainD().getByRole('button', { name: /^Continuar$/ }).click(); await esp(400);
  await pgD.locator('#dt').fill('2015-01-01'); await esp(300);
  cobrar('o acolhimento antes do nascimento trava e diz por quê', /anterior ao nascimento/.test(await falta()), await falta());
  cobrar('Voltar e Continuar ficam lado a lado no celular', await (async () => {
    const v = await mainD().getByRole('button', { name: /^Voltar$/ }).boundingBox();
    const c = await mainD().getByRole('button', { name: /^Continuar$/ }).boundingBox();
    return !!v && !!c && Math.abs(v.y - c.y) < 4;
  })());
  await mainD().getByRole('button', { name: /← Acolhidos/ }).first().click(); await esp(700);
  await mainD().locator('ol.pessoas li').filter({ hasText: 'Alice' }).first().locator('button, [role=button], a').first().click(); await esp(900);
  await mainD().getByRole('button', { name: /^Atendimento de saúde$/ }).first().click(); await esp(600);
  cobrar('a folha do atendimento de saúde diz o que falta antes de gravar',
    /Falta escolher o tipo de atendimento/.test(await falta()), await falta());
  await pgD.locator('[role=dialog]').getByRole('button', { name: /^Cancelar$/ }).first().click(); await esp(400);
  cobrar('nenhuma exceção no resto do cadastro e no perfil', errosD.length === 0, errosD[0]);
  await pgD.close();
}

/*
 * A CHAMADA E O DIA DA CASA (fase 320, pedido de 13/11: "revise agora a chamada e o
 * dia da casa também"): o Dia diz da chamada o que a Chamada diz, a marcação diz quem
 * marcou, as folhas dizem o que falta, e a chamada confirmada recebe o adendo da
 * técnica ao lado da marcação da hora, que não muda.
 */
console.log('\n📋 A Chamada e o Dia da Casa (fase 320)');
{
  const pgC = await navegador.newPage({ viewport: { width: 390, height: 844 } });
  const errosC = [];
  pgC.on('pageerror', (e) => errosC.push(e.message));
  const esp = (ms = 600) => pgC.waitForTimeout(ms);
  const mainC = () => pgC.locator('main.conteudo');
  const cargoC = async (c) => { cargoAtual = c; await pgC.locator('select.troca-cargo-sel').selectOption(c); await esp(1000); };
  await pgC.goto(`file://${ARQUIVO}`); await esp();
  await pgC.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgC.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  await cargoC('educador');
  await pgC.getByRole('button', { name: /Dia da Casa/ }).filter({ visible: true }).first().click(); await esp(900);
  await mainC().getByRole('button', { name: /^Toda a rotina$/ }).click(); await esp(500);
  const dia = await mainC().innerText();
  cobrar('o Dia diz do almoço o que a Chamada diz, sem número escrito à mão',
    /Chamada aberta, \d+ de \d+ conferidos/.test(dia) && !/4\/12/.test(dia), dia.slice(0, 200));
  await mainC().locator('li.ev').filter({ hasText: 'Almoço' }).getByRole('button', { name: 'Abrir chamada' }).click(); await esp(900);
  cobrar('o Abrir chamada do Dia abre aquela chamada, e não a lista',
    /← Chamadas/.test(await mainC().innerText()) && /Almoço/.test(await mainC().innerText()));
  await mainC().getByRole('button', { name: /^Outro$/ }).first().click(); await esp(400);
  cobrar('a folha da exceção diz o que falta antes de marcar',
    /Falta escolher o que aconteceu/.test(await pgC.locator('[role=dialog]').innerText()));
  await pgC.locator('[role=dialog]').getByRole('button', { name: /^Cancelar$/ }).click(); await esp(300);
  await mainC().locator('button.linhaconf').first().click(); await esp(300);
  cobrar('a marcação diz quem marcou, e não quem está olhando', /Por Joana Lima/.test(await mainC().innerText()));
  await cargoC('equipe_tecnica');
  await pgC.getByRole('button', { name: /^Chamada$/ }).filter({ visible: true }).first().click(); await esp(900);
  await mainC().locator('.chamada-da-casa button').filter({ hasText: 'Café da manhã' }).first().click(); await esp(900);
  await mainC().locator('button.linhaconf').filter({ hasText: 'Alice' }).click(); await esp(300);
  await mainC().getByRole('button', { name: 'Escrever um adendo' }).first().click(); await esp(400);
  const folha = pgC.locator('[role=dialog]');
  cobrar('a folha do adendo diz o que falta', /Falta escolher o que de fato aconteceu/.test(await folha.innerText()));
  await folha.getByRole('button', { name: 'Recusou', exact: true }).click();
  await folha.locator('textarea').fill('A cozinha avisou que ela não tomou o café; a marcação ficou como Normal.');
  await folha.getByRole('button', { name: 'Registrar o adendo' }).click(); await esp(900);
  const depois = await mainC().innerText();
  cobrar('o adendo fica ao lado da marcação da hora, com quem escreveu',
    /Adendo: Recusou\./.test(depois) && /Por Joana Lima/.test(depois) && /com adendo/.test(depois), depois.slice(0, 300));
  await cargoC('educador');
  await pgC.getByRole('button', { name: /^Chamada$/ }).filter({ visible: true }).first().click(); await esp(900);
  await mainC().locator('.chamada-da-casa button').filter({ hasText: 'Café da manhã' }).first().click(); await esp(900);
  await mainC().locator('button.linhaconf').filter({ hasText: 'Alice' }).click(); await esp(300);
  const ed = await mainC().innerText();
  cobrar('o educador lê o adendo e não escreve', /Adendo: Recusou/.test(ed) && !/Escrever um adendo/.test(ed));
  cobrar('nenhuma exceção na Chamada e no Dia', errosC.length === 0, errosC[0]);
  await pgC.close();
}

/*
 * OS ENCONTROS DE ALINHAMENTO (fase 322, decidido pelo dono em 14/11): a coordenação da
 * casa registra pela Equipe, o educador lê o seu e dá ciência com comentário, a
 * Subgerência vê a equipe e a Enfermagem, e o Gestor Geral não tem a tela.
 */
console.log('\n🤝 Os encontros de alinhamento (fase 322)');
{
  const pgE = await navegador.newPage({ viewport: { width: 390, height: 844 } });
  const errosE = [];
  pgE.on('pageerror', (e) => errosE.push(e.message));
  const esp = (ms = 700) => pgE.waitForTimeout(ms);
  const mainE = () => pgE.locator('main.conteudo');
  const cargoE = async (c) => { cargoAtual = c; await pgE.locator('select.troca-cargo-sel').selectOption(c); await esp(1000); };
  const portaE = async (titulo) => {
    await pgE.locator('nav.tabbar button', { hasText: 'Mais' }).first().click(); await esp(350);
    await pgE.locator('.overlay .sheet button.card.row')
      .filter({ has: pgE.locator('b.ff', { hasText: new RegExp(`^\\s*${titulo}\\s*$`) }) }).first().click();
    await esp(1000);
  };
  await pgE.goto(`file://${ARQUIVO}`); await esp();
  await pgE.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgE.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  await cargoE('coordenador');
  await portaE('Equipe');
  cobrar('a Equipe tem Alinhamentos no cartão de quem trabalha na casa, e não no da coordenação',
    (await pgE.getByRole('button', { name: /Encontros de alinhamento de Mário/ }).count()) === 1
    && (await pgE.getByRole('button', { name: /Encontros de alinhamento de Carla/ }).count()) === 0);
  await pgE.getByRole('button', { name: /Encontros de alinhamento de Mário/ }).click(); await esp(900);
  await mainE().getByRole('button', { name: 'Registrar um encontro' }).click(); await esp(400);
  const folhaE = pgE.locator('[role=dialog]');
  cobrar('a folha do encontro diz o que falta', /Falta escolher se o encontro/.test(await folhaE.innerText()));
  await folhaE.getByRole('button', { name: 'Semestral' }).click();
  await folhaE.locator('#enc-positivos').fill('Organizou a mudança de quarto das meninas com escuta e paciência.');
  await folhaE.getByRole('button', { name: 'Registrar o encontro' }).click(); await esp(900);
  cobrar('o encontro registrado aparece nos encontros do Mário, com a periodicidade',
    /mudança de quarto das meninas/.test(await mainE().innerText()) && /Semestral/.test(await mainE().innerText()));
  await mainE().getByRole('button', { name: /Ver o trabalho desta pessoa/ }).click(); await esp(900);
  cobrar('e de lá se vê o trabalho dele, com ele já escolhido',
    /O trabalho da equipe/.test(await mainE().innerText())
    && /pessoa:u1/.test(await mainE().locator('select').first().inputValue().catch(() => '')));
  await cargoE('educador');
  await portaE('Encontros de alinhamento');
  const meus = await mainE().innerText();
  cobrar('o educador lê o próprio encontro, sem a lista da equipe',
    /espera.* a sua ciência/.test(meus) && /mudança de quarto/.test(meus) && !/A equipe/.test(meus));
  await mainE().locator('textarea').first().fill('Combinado, conto com a equipe para a próxima mudança.');
  await mainE().getByRole('button', { name: 'Dar ciência e comentar' }).first().click(); await esp(900);
  cobrar('a ciência e o comentário ficam no encontro', /Ciência dada em/.test(await mainE().innerText())
    && /próxima mudança/.test(await mainE().innerText()));
  await cargoE('coordenacao_geral');
  await portaE('Encontros de alinhamento');
  const geral = await mainE().innerText();
  cobrar('a Subgerência vê a coordenação da casa e a Enfermagem na equipe',
    /Carla Menezes/.test(geral) && /Clara Bittencourt/.test(geral));
  await cargoE('gestor_geral');
  await pgE.locator('nav.tabbar button', { hasText: 'Mais' }).first().click(); await esp(350);
  cobrar('o Gestor Geral não tem a tela dos encontros',
    (await pgE.locator('.overlay .sheet b.ff', { hasText: /^\s*Encontros de alinhamento\s*$/ }).count()) === 0);
  cobrar('nenhuma exceção nos encontros', errosE.length === 0, errosE[0]);
  await pgE.close();
}

console.log('\n🏆 O ranking das casas e da equipe (fase 323)');
{
  const pgR = await navegador.newPage({ viewport: { width: 390, height: 844 } });
  const errosR = [];
  pgR.on('pageerror', (e) => errosR.push(e.message));
  const esp = (ms = 700) => pgR.waitForTimeout(ms);
  const mainR = () => pgR.locator('main.conteudo');
  const cargoR = async (c) => { cargoAtual = c; await pgR.locator('select.troca-cargo-sel').selectOption(c); await esp(1000); };
  const temPorta = async (titulo) => {
    await pgR.locator('nav.tabbar button', { hasText: 'Mais' }).first().click(); await esp(350);
    const n = await pgR.locator('.overlay .sheet b.ff', { hasText: new RegExp(`^\\s*${titulo}\\s*$`) }).count();
    return n;
  };
  await pgR.goto(`file://${ARQUIVO}`); await esp();
  await pgR.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgR.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  await cargoR('coordenacao_geral');
  cobrar('a Subgerência tem o Ranking das casas no Mais', (await temPorta('Ranking das casas')) === 1);
  await pgR.locator('.overlay .sheet button.card.row')
    .filter({ has: pgR.locator('b.ff', { hasText: /^\s*Ranking das casas\s*$/ }) }).first().click(); await esp(1200);
  const tela = await mainR().innerText();
  cobrar('o ranking abre com o aviso de que mede o registro, e não o cuidado',
    /mede o que foi registrado, e não o cuidado/.test(tela) && /Ranking das casas/.test(tela));
  cobrar('o ranking traz as oito casas em ordem, com a nota', (tela.match(/\dº/g) ?? []).length === 8 && /de 100/.test(tela));
  /* Fase 360: o quadro do alto, com a média das casas e uma ficha por grupo; tocar na ficha
     escolhe o recorte, como a aba. */
  { const q = mainR().locator('section.quadro').first();
    cobrar('o ranking abre com o quadro: a nota geral, a média das oito casas, em número grande',
      (await q.count()) === 1 && /Nota geral, a média das 8 casas/.test(await q.innerText())
      && (await q.locator('.quadro-numero').count()) === 1);
    await q.locator('button.quadro-ficha-botao', { hasText: 'Cuidado registrado' }).click(); await esp(300);
    cobrar('tocar na ficha do cuidado escolhe o recorte do cuidado',
      (await mainR().getByRole('tab', { name: 'Cuidado registrado' }).getAttribute('aria-selected')) === 'true'
      && (await q.locator('button.quadro-ficha-botao[aria-pressed="true"]').innerText()).includes('Cuidado registrado'));
    await mainR().getByRole('tab', { name: 'Geral' }).click(); await esp(300); }
  await mainR().getByRole('tab', { name: 'Gasto' }).click(); await esp(300);
  /* O gasto é da casa, sem dividir por criança (decidido pelo dono em 02/12, fase 343). */
  { const g = await mainR().innerText();
    cobrar('o Gasto diz o que cada casa gastou, sem dividir por acolhido', /Tudo o que a casa gastou/.test(g) && !/por acolhido/.test(g)); }
  await mainR().getByRole('tab', { name: 'Geral' }).click(); await esp(300);
  await mainR().getByRole('button', { name: 'Ver os números e a equipe' }).first().click(); await esp(400);
  await mainR().getByRole('button', { name: 'Abrir a equipe' }).first().click(); await esp(1200);
  const det = await mainR().locator('.ranking-detalhe').first().innerText();
  cobrar('a casa aberta mostra os indicadores e a equipe pelo que registrou',
    /Doses dadas no horário/.test(det) && /registros?\b/.test(det) && /Nenhum registro no período|Linhas da ATA|Atendimentos técnicos/.test(det));
  cobrar('nenhuma criança no ranking', !/Alice|Kauã|Lara/.test(await mainR().innerText()));
  await cargoR('coordenador');
  cobrar('a coordenação de uma casa não tem o ranking', (await temPorta('Ranking das casas')) === 0);
  await pgR.keyboard.press('Escape'); await esp(300);
  await cargoR('gestor_geral');
  cobrar('o Gestor Geral tem o ranking', (await temPorta('Ranking das casas')) === 1);
  await pgR.keyboard.press('Escape'); await esp(300);
  await cargoR('educador');
  cobrar('o educador não tem o ranking', (await temPorta('Ranking das casas')) === 0);
  cobrar('nenhuma exceção no ranking', errosR.length === 0, errosR[0]);
  await pgR.close();
}

console.log('\n🌟 O funcionário do mês (fase 324)');
{
  const pgM = await navegador.newPage({ viewport: { width: 390, height: 844 } });
  const errosM = [];
  pgM.on('pageerror', (e) => errosM.push(e.message));
  const esp = (ms = 700) => pgM.waitForTimeout(ms);
  const mainM = () => pgM.locator('main.conteudo');
  const cargoM = async (c) => { cargoAtual = c; await pgM.locator('select.troca-cargo-sel').selectOption(c); await esp(1000); };
  const portaM = async (titulo) => {
    await pgM.locator('nav.tabbar button', { hasText: 'Mais' }).first().click(); await esp(350);
    await pgM.locator('.overlay .sheet button.card.row')
      .filter({ has: pgM.locator('b.ff', { hasText: new RegExp(`^\\s*${titulo}\\s*$`) }) }).first().click();
    await esp(1000);
  };
  await pgM.goto(`file://${ARQUIVO}`); await esp();
  await pgM.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgM.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  await cargoM('coordenador');
  await portaM('Encontros de alinhamento');
  cobrar('os Encontros abrem com o funcionário do mês, ainda sem escolha',
    /Funcionário do mês/.test(await mainM().innerText()) && /Ainda sem escolha neste mês/.test(await mainM().innerText()));
  cobrar('a coordenação da casa escolhe o da casa, e não o da Fundação',
    (await mainM().getByRole('button', { name: 'Escolher o da casa' }).count()) === 1
    && (await mainM().getByRole('button', { name: 'Escolher o da Fundação' }).count()) === 0);
  await mainM().getByRole('button', { name: 'Escolher o da casa' }).click(); await esp(500);
  const folhaM = pgM.locator('[role=dialog]');
  cobrar('a folha diz o que falta', /Falta escolher a pessoa e escrever o porquê/.test(await folhaM.innerText()));
  await folhaM.locator('#do-mes-pessoa').selectOption({ label: 'Mário Silva' });
  await folhaM.locator('#do-mes-porque').fill('Organizou a mudança de quarto das meninas com escuta e paciência.');
  await folhaM.getByRole('button', { name: 'Registrar a escolha' }).click(); await esp(900);
  cobrar('a escolha da casa aparece com o porquê e quem escolheu',
    /Mário Silva/.test(await mainM().innerText()) && /mudança de quarto/.test(await mainM().innerText())
    && /Escolha de Carla Menezes/.test(await mainM().innerText()));
  await mainM().getByRole('button', { name: 'Escolher o da casa' }).click(); await esp(500);
  await folhaM.locator('#do-mes-pessoa').selectOption({ label: 'Joana Lima' });
  await folhaM.locator('#do-mes-porque').fill('Segurou sozinha uma noite difícil no plantão, com calma e com o registro completo na ATA.');
  cobrar('trocar a escolha do mês pede o motivo', /por que trocar/.test(await folhaM.innerText()));
  await folhaM.locator('#do-mes-motivo').fill('A equipe lembrou na reunião da noite difícil da Joana.');
  await folhaM.getByRole('button', { name: 'Registrar a escolha' }).click(); await esp(900);
  await mainM().getByRole('button', { name: 'Os meses anteriores' }).first().click().catch(() => {}); await esp(300);
  const depoisDaTroca = await mainM().innerText();
  cobrar('a troca vale, e a escolha de antes continua registrada',
    /Joana Lima/.test(depoisDaTroca) && /Mário Silva \(trocada depois\)/.test(depoisDaTroca));
  await cargoM('coordenacao_geral');
  await portaM('Encontros de alinhamento');
  await mainM().getByRole('button', { name: 'Escolher o da Fundação' }).click(); await esp(500);
  await folhaM.locator('#do-mes-pessoa').selectOption({ index: 1 });
  await folhaM.locator('#do-mes-porque').fill('Esteve nas oito casas no mês e ajudou a organizar as receitas de todas.');
  await folhaM.getByRole('button', { name: 'Registrar a escolha' }).click(); await esp(900);
  await cargoM('educador');
  await portaM('Encontros de alinhamento');
  const ed = await mainM().innerText();
  cobrar('o educador lê o da casa e o da Fundação, sem botão de escolher',
    /Joana Lima/.test(ed) && /oito casas no mês/.test(ed) && !/Escolher o da/.test(ed));
  cobrar('nenhuma exceção no funcionário do mês', errosM.length === 0, errosM[0]);
  await pgM.close();
}

console.log('\n🪪 O cadastro com os documentos, e o que falta para completar (fase 326)');
{
  const pgC = await navegador.newPage({ viewport: { width: 390, height: 844 } });
  const errosC = [];
  pgC.on('pageerror', (e) => errosC.push(e.message));
  const esp = (ms = 700) => pgC.waitForTimeout(ms);
  await pgC.goto(`file://${ARQUIVO}`); await esp();
  await pgC.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgC.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  cargoAtual = 'equipe_tecnica';
  await pgC.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await esp(1200);
  await pgC.locator('nav.tabbar button', { hasText: 'Acolhidos' }).first().click(); await esp(800);
  await pgC.getByRole('button', { name: /Cadastrar acolhido/ }).first().click(); await esp(800);
  await pgC.getByText(/Seguir sem CPF por enquanto/).first().click(); await esp(300);
  await pgC.getByRole('button', { name: 'Chegou sem documentos' }).click();
  await pgC.locator('#nome').fill('Rafaela do Ensaio');
  await pgC.locator('#nasc').fill('2016-04-10');
  cobrar('a raça/cor vem nas opções do IBGE', (await pgC.locator('#raca option').allInnerTexts()).includes('Parda'));
  await pgC.locator('#raca').selectOption('parda');
  await pgC.locator('#rg').fill('1122334455');
  await pgC.locator('#cns').fill('123'); await esp(300);
  cobrar('o cartão SUS curto diz que tem 15 números', /15 números/.test(await pgC.locator('.o-que-falta').innerText().catch(() => '')));
  await pgC.locator('#cns').fill('700 0000 0000 0001');
  await pgC.locator('#fil').fill('Joana do Ensaio');
  await pgC.getByRole('button', { name: 'Continuar' }).click(); await esp(500);
  /* O dia de Porto Alegre, e não o de Greenwich: depois das 21h o de Greenwich já é amanhã,
     e a tela recusa (com razão) o acolhimento no futuro (achado na 333). */
  await pgC.locator('#dt').fill(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()));
  await pgC.getByRole('button', { name: 'Continuar' }).click(); await esp(500);
  await pgC.locator('#mot').selectOption({ index: 1 }); await pgC.locator('#org').selectOption({ index: 1 });
  await pgC.getByRole('button', { name: 'Continuar' }).click(); await esp(500);
  const conferir = await pgC.locator('main.conteudo').innerText();
  cobrar('o Conferir mostra o RG, o cartão SUS, a filiação e a raça/cor',
    /1122334455/.test(conferir) && /700 0000 0000 0001/.test(conferir) && /Joana do Ensaio/.test(conferir) && /Parda/.test(conferir));
  await pgC.getByRole('button', { name: 'Cadastrar acolhido' }).click(); await esp(1800);
  const cartao = await pgC.locator('.completar-cadastro').innerText().catch(() => '');
  cobrar('o perfil novo diz o que falta para completar o cadastro, com os obrigatórios do dossiê',
    /Para completar o cadastro/i.test(cartao) && /O arquivo no dossiê, \d+ documentos obrigatórios/.test(cartao) && /Guia de acolhimento/.test(cartao));
  cobrar('e não pede o RG nem o cartão SUS, que já vieram no cadastro', !/O número do/.test(cartao));
  await pgC.locator('.completar-cadastro').getByRole('button', { name: 'Abrir o dossiê' }).click(); await esp(1000);
  cobrar('o botão do cartão abre o dossiê', /obrigatórios faltando|Dossiê/.test(await pgC.locator('main.conteudo').innerText()));
  cobrar('nenhuma exceção no cadastro novo', errosC.length === 0, errosC[0]);
  await pgC.close();
}

/*
 * O BOTÃO QUE GRAVA (fase 265). A educadora toca duas vezes em Registrar linha
 * com a rede lenta: a linha entra uma vez só, e o botão diz que gravou e a hora.
 * Antes, a mesma linha entrava duas vezes na ATA, e a linha da ATA não se apaga.
 */
console.log('\n🔒 A tela parada se trava, e o teclado pula para o conteúdo (fase 335)');
{
  /* No monitor: a ATA está na coluna (no celular ela fica no Mais). */
  const pgT = await navegador.newPage({ viewport: { width: 1366, height: 900 } });
  const errosT = [];
  pgT.on('pageerror', (e) => errosT.push(e.message));
  /* Sob o ensaio a trava fica desligada; aqui ela liga, com três segundos. */
  await pgT.addInitScript(() => localStorage.setItem('rede-acolher.trava-no-ensaio', '0.05'));
  await pgT.goto(`file://${ARQUIVO}`); await pgT.waitForTimeout(700);
  await pgT.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgT.getByRole('button', { name: /Entrar no sistema/i }).click(); await pgT.waitForTimeout(1200);
  await pgT.locator('select.troca-cargo-sel').selectOption('educador'); await pgT.waitForTimeout(1000);
  await pgT.keyboard.press('Tab');
  cobrar('o primeiro Tab é o Ir para o conteúdo',
    (await pgT.evaluate(() => document.activeElement?.textContent?.trim())) === 'Ir para o conteúdo');
  await pgT.keyboard.press('Enter'); await pgT.waitForTimeout(200);
  cobrar('e ele leva o foco ao conteúdo', (await pgT.evaluate(() => document.activeElement?.id)) === 'conteudo');
  await pgT.locator('nav.portas-lateral button', { hasText: 'ATA' }).first().click(); await pgT.waitForTimeout(800);
  const campoT = pgT.locator('main.conteudo textarea').first();
  await campoT.fill('o que a educadora escreveu antes de sair de perto');
  for (let i = 0; i < 60 && !(await pgT.locator('.trava-tempo').isVisible().catch(() => false)); i++) await pgT.waitForTimeout(250);
  cobrar('parada, a tela se cobre e pede a senha de quem está entrado',
    await pgT.locator('.trava-tempo').isVisible() && /Para continuar como/.test(await pgT.locator('.trava-tempo').innerText()));
  cobrar('e a tela travada mostra o símbolo do Pão, como a entrada (08/12)',
    await pgT.locator('.trava-tempo img[alt="Fundação O Pão dos Pobres"]').evaluate((e) => e.complete && e.naturalWidth > 0).catch(() => false));
  await pgT.locator('.trava-tempo input').fill('x');
  await pgT.locator('.trava-tempo').getByRole('button', { name: 'Continuar' }).click(); await pgT.waitForTimeout(600);
  cobrar('a senha errada não destrava', await pgT.locator('.trava-tempo').isVisible()
    && /não confere/.test(await pgT.locator('.trava-tempo').innerText()));
  await pgT.locator('.trava-tempo input').fill('senha-dev-123');
  await pgT.locator('.trava-tempo').getByRole('button', { name: 'Continuar' }).click(); await pgT.waitForTimeout(800);
  cobrar('a senha certa destrava, e o que estava escrito continua no campo',
    !(await pgT.locator('.trava-tempo').isVisible()) && (await campoT.inputValue()) === 'o que a educadora escreveu antes de sair de perto');
  for (let i = 0; i < 60 && !(await pgT.locator('.trava-tempo').isVisible().catch(() => false)); i++) await pgT.waitForTimeout(250);
  await pgT.locator('.trava-tempo').getByRole('button', { name: /^Não sou / }).click(); await pgT.waitForTimeout(1000);
  cobrar('quem não é a pessoa sai pelo Não sou, e volta à entrada',
    (await pgT.getByRole('button', { name: /Entrar no sistema/i }).count()) > 0);
  cobrar('nenhuma exceção na trava', errosT.length === 0, errosT[0]);
  await pgT.close();
}

console.log('\n🖨️  A tela no papel (fase 340)');
{
  /* O Ctrl+P do navegador: as cores do claro mesmo com o tema escuro, nada da moldura no
     papel, e a tela travada sai travada. O navegador avisa antes de imprimir (beforeprint);
     o ensaio faz o mesmo e liga a mídia de impressão. */
  const pgP = await navegador.newPage({ viewport: { width: 1366, height: 900 } });
  const errosP = [];
  pgP.on('pageerror', (e) => errosP.push(e.message));
  await pgP.addInitScript(() => {
    localStorage.setItem('rede-acolher.tema', 'dark');
    localStorage.setItem('rede-acolher.trava-no-ensaio', '0.05');
  });
  await pgP.goto(`file://${ARQUIVO}`); await pgP.waitForTimeout(700);
  await pgP.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgP.getByRole('button', { name: /Entrar no sistema/i }).click(); await pgP.waitForTimeout(1200);
  await pgP.locator('select.troca-cargo-sel').selectOption('educador'); await pgP.waitForTimeout(1000);
  await pgP.locator('nav.portas-lateral button', { hasText: 'ATA' }).first().click(); await pgP.waitForTimeout(800);
  await pgP.locator('main.conteudo textarea').first().fill('o que ficou escrito na tela');
  const noPapel = async () => {
    await pgP.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    await pgP.emulateMedia({ media: 'print' });
    const r = await pgP.evaluate(() => {
      const some = (q) => [...document.querySelectorAll(q)].every((e) => getComputedStyle(e).display === 'none');
      const main = document.querySelector('main.conteudo');
      return { tema: document.documentElement.getAttribute('data-theme'),
        moldura: some('.navegacao') && some('.acolhe-botao') && some('.troca-cargo'),
        conteudo: !!main && getComputedStyle(main).display !== 'none' && main.getBoundingClientRect().height > 0,
        trava: [...document.querySelectorAll('.trava-tempo')].some((e) => getComputedStyle(e).display !== 'none') };
    });
    await pgP.emulateMedia({ media: 'screen' });
    await pgP.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    return r;
  };
  const p1 = await noPapel();
  cobrar('com o tema escuro, o papel sai com as cores do claro', p1.tema === 'light', p1.tema);
  cobrar('e a tela volta ao escuro depois de imprimir',
    (await pgP.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark');
  cobrar('a barra das abas, a Acolhe+AI e o Ver como ficam fora do papel', p1.moldura);
  cobrar('e a tela sai inteira', p1.conteudo);
  for (let i = 0; i < 60 && !(await pgP.locator('.trava-tempo').isVisible().catch(() => false)); i++) await pgP.waitForTimeout(250);
  const p2 = await noPapel();
  cobrar('com a tela travada, sai só a trava: o que ela esconde não vai ao papel', p2.trava && !p2.conteudo, JSON.stringify(p2));
  cobrar('nenhuma exceção na impressão', errosP.length === 0, errosP[0]);
  await pgP.close();
}

console.log('\n👧 A criança citada no registro de outra (fase 336)');
{
  const pgC = await navegador.newPage({ viewport: { width: 390, height: 844 } });
  const errosC = [];
  pgC.on('pageerror', (e) => errosC.push(e.message));
  await pgC.goto(`file://${ARQUIVO}`); await pgC.waitForTimeout(700);
  await pgC.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgC.getByRole('button', { name: /Entrar no sistema/i }).click(); await pgC.waitForTimeout(1200);
  await pgC.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await pgC.waitForTimeout(1000);
  await pgC.locator('nav.tabbar button', { hasText: 'Acolhidos' }).first().click(); await pgC.waitForTimeout(800);
  await pgC.locator('main.conteudo').getByText('Alice', { exact: false }).first().click(); await pgC.waitForTimeout(1200);
  await pgC.locator('.acoes-do-perfil button', { hasText: 'Registrar atendimento' }).first().click(); await pgC.waitForTimeout(1000);
  const campoC = pgC.locator('textarea:visible').first();
  await campoC.click(); await campoC.fill('A Alice brigou com o Bruno no lanche.'); await pgC.waitForTimeout(1500);
  const avisoC = await pgC.locator('[data-crianca-citada]').innerText().catch(() => '');
  cobrar('no perfil da Alice, o texto que cita o Bruno ganha o aviso de escrever outro acolhido',
    /perfil de Alice e cita Bruno/.test(avisoC) && /outro acolhido/.test(avisoC), avisoC.slice(0, 160));
  await pgC.locator('[data-crianca-citada] button', { hasText: 'Entendi' }).click(); await pgC.waitForTimeout(300);
  cobrar('o Entendi fecha o aviso', (await pgC.locator('[data-crianca-citada]').count()) === 0);
  cobrar('e o texto continua como a pessoa escreveu', (await campoC.inputValue()) === 'A Alice brigou com o Bruno no lanche.');
  await campoC.fill('A Alice dormiu bem.'); await pgC.waitForTimeout(1200);
  cobrar('o texto que só fala da Alice não tem aviso', (await pgC.locator('[data-crianca-citada]').count()) === 0);
  cobrar('nenhuma exceção no aviso da criança citada', errosC.length === 0, errosC[0]);
  await pgC.close();
}

console.log('\n🧭 A Acolhe+AI mostra o caminho, e não aperta (fase 337)');
{
  const pgP = await navegador.newPage({ viewport: { width: 390, height: 844 } });
  const errosP = [];
  pgP.on('pageerror', (e) => errosP.push(e.message));
  await pgP.goto(`file://${ARQUIVO}`); await pgP.waitForTimeout(700);
  await pgP.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgP.getByRole('button', { name: /Entrar no sistema/i }).click(); await pgP.waitForTimeout(1200);
  await pgP.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await pgP.waitForTimeout(1000);
  const pedir = async (frase) => {
    const abrirA = pgP.getByRole('button', { name: /^Abrir a Acolhe\+AI/ });
    if (await abrirA.isVisible().catch(() => false)) { await abrirA.click(); await pgP.waitForTimeout(300); }
    const ver = pgP.locator('.acolhe-faixa').getByRole('button', { name: 'Ver a conversa' });
    if (await ver.isVisible().catch(() => false)) { await ver.click(); await pgP.waitForTimeout(200); }
    await pgP.locator('#acolhe-pergunta').fill(frase);
    await pgP.locator('.acolhe-painel').getByRole('button', { name: 'Enviar' }).click();
  };
  const aceso = async () => {
    for (let i = 0; i < 40; i++) { if (await pgP.locator('.acolhe-mostra').count()) break; await pgP.waitForTimeout(150); }
    return (await pgP.locator('.acolhe-mostra').count())
      ? (await pgP.locator('.acolhe-mostra').first().innerText()).trim().split('\n')[0] : '';
  };
  await pedir('me mostra como cadastrar uma alergia da Alice');
  const p1 = await aceso();
  cobrar('no perfil da Alice, ela acende a aba Saúde primeiro', p1 === 'Saúde', p1);
  cobrar('e a faixa diz o que tocar', /toque na aba Saúde/.test(await pgP.locator('.acolhe-faixa-texto').innerText()));
  await pgP.waitForTimeout(1500);
  cobrar('ela não aperta: depois de esperar, a aba continua sem escolher',
    (await pgP.locator('.acolhe-mostra').getAttribute('aria-selected')) !== 'true');
  await pgP.locator('.acolhe-mostra').first().click(); await pgP.waitForTimeout(700);
  const p2 = await aceso();
  cobrar('depois do toque, ela acende o botão do formulário', /Registrar alergia ou condição/.test(p2), p2);
  await pgP.locator('.acolhe-mostra').first().click(); await pgP.waitForTimeout(900);
  cobrar('o toque da pessoa abre o formulário', /Alergia ou condição/.test(await pgP.locator('.sheet').first().innerText().catch(() => '')));
  cobrar('e nada fica aceso', (await pgP.locator('.acolhe-mostra').count()) === 0);
  await pgP.locator('.sheet').getByRole('button', { name: /^(Cancelar|Fechar)$/ }).first().click({ force: true }); await pgP.waitForTimeout(400);
  await pedir('como faço para marcar um compromisso?');
  const p3 = await aceso();
  cobrar('na tela pedida, ela acende o botão de criar', /Marcar compromisso/.test(p3), p3);
  cobrar('nenhuma folha abre sem o toque', (await pgP.locator('.sheet').count()) === 0);
  await pgP.locator('.acolhe-faixa').getByRole('button', { name: 'Parar' }).click(); await pgP.waitForTimeout(600);
  cobrar('o Parar apaga o botão aceso', (await pgP.locator('.acolhe-mostra').count()) === 0);
  /* Depois do Parar, o pedido seguinte que mexe na tela vale: a marca de parar ficava de pé
     sem modelo e recusava a próxima ação (achado pelo ensaio contra o servidor, fase 337). */
  {
    const ver = pgP.locator('.acolhe-faixa').getByRole('button', { name: 'Ver a conversa' });
    if (await ver.isVisible().catch(() => false)) { await ver.click(); await pgP.waitForTimeout(200); }
    await pgP.locator('#acolhe-pergunta').fill('quero marcar um compromisso');
    await pgP.locator('.acolhe-painel').getByRole('button', { name: 'Enviar' }).click();
    await pgP.waitForTimeout(900);
    const pode = pgP.locator('.acolhe-painel').getByRole('button', { name: 'Pode mexer' });
    if (await pode.isVisible().catch(() => false)) { await pode.click(); await pgP.waitForTimeout(1500); }
    cobrar('depois do Parar, o pedido seguinte abre o formulário, sem a recusa de parar',
      /Marcar compromisso/.test(await pgP.locator('.sheet').first().innerText().catch(() => '')));
  }
  cobrar('nenhuma exceção no passo a passo', errosP.length === 0, errosP[0]);
  await pgP.close();
}

console.log('\n✔️  O botão que grava (fase 265)');
{
  const pgB = await navegador.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errosB = [];
  pgB.on('pageerror', (e) => errosB.push(e.message));
  await pgB.goto(`file://${ARQUIVO}`);
  await pgB.waitForTimeout(800);
  await pgB.getByRole('button', { name: 'Marcelo Barbosa' }).click();
  await pgB.getByRole('button', { name: /Entrar no sistema/i }).click();
  await pgB.waitForTimeout(1200);
  await pgB.locator('select.troca-cargo-sel').selectOption('educador');
  await pgB.waitForTimeout(900);
  const naBarra = pgB.locator('nav.tabbar button', { hasText: /^ATA$/ });
  if (await naBarra.count()) await naBarra.first().click();
  else {
    await pgB.locator('nav.tabbar button', { hasText: 'Mais' }).first().click();
    await pgB.waitForTimeout(350);
    await pgB.locator('.overlay .sheet button.card.row', { hasText: /^ATA/ }).first().click();
  }
  await pgB.waitForTimeout(1200);
  const frase = 'A Bia chegou da escola às 18h e jantou bem, conferindo o toque duplo.';
  await pgB.locator('#linha-ata').fill(frase);
  await pgB.locator('#linha-ata').dispatchEvent('input');
  await pgB.waitForTimeout(300);
  await pgB.evaluate(() => { globalThis.__pausaDoPrototipo = 1500; });
  const botao = pgB.getByRole('button', { name: /^Registrar linha/ });
  await botao.tap();
  await pgB.waitForTimeout(250);
  cobrar('enquanto grava, o botão fica pálido e não aceita outro toque',
    await botao.evaluate((b) => b.hasAttribute('data-gravando') && b.getAttribute('aria-busy') === 'true'));
  await botao.tap({ force: true }).catch(() => {});
  await pgB.waitForTimeout(1500);
  const feito = await botao.getAttribute('data-feito');
  cobrar('quando volta, o próprio botão diz que gravou e a hora', /^Registrado às \d\d:\d\d$/.test(feito ?? ''), feito);
  cobrar('e o leitor de tela ouve a mesma frase', (await pgB.locator('#anuncio-do-botao').textContent({ timeout: 1000 }).catch(() => null)) === feito);
  cobrar('sem mudar o nome do botão', /^Registrar linha$/.test((await botao.textContent()).trim()));
  await pgB.waitForTimeout(2500);
  await pgB.evaluate(() => { globalThis.__pausaDoPrototipo = 120; });
  /* A ATA relê a lista depois de gravar, consulta por consulta com a rede lenta:
     conta-se quando não há mais pedido no ar. */
  for (let i = 0; i < 80 && await pgB.evaluate(() => globalThis.__pedidosNoAr ?? 0); i++) await pgB.waitForTimeout(250);
  await pgB.waitForTimeout(300);
  const vezes = (await pgB.locator('main.conteudo').innerText()).split(frase).length - 1;
  cobrar('os dois toques gravaram a linha UMA vez só', vezes === 1, `${vezes} vezes`);
  cobrar('e depois de 1,6 s o botão volta a ser o de sempre', !(await botao.getAttribute('data-feito')));
  /* Sem sinal, a linha da ATA fica guardada no aparelho e sobe quando o sinal
     volta (fase 358); da 267 à 357 ela dizia que NÃO tinha sido salva. */
  const semSinal = 'A Bia dormiu cedo, sem sinal no corredor.';
  await pgB.locator('#linha-ata').fill(semSinal);
  await pgB.locator('#linha-ata').dispatchEvent('input');
  await pgB.getByRole('button', { name: 'Simular sem sinal' }).first().click();
  await pgB.waitForTimeout(300);
  await botao.tap();
  await pgB.waitForTimeout(1500);
  const semSinalTela = await pgB.locator('main.conteudo').innerText();
  cobrar('sem sinal, a linha da ATA fica guardada no aparelho, e a tela diz isso',
    /A linha ficou guardada neste aparelho/.test(semSinalTela), semSinalTela.slice(0, 200));
  cobrar('e não diz, perto do botão, que não foi salva',
    (await pgB.locator('#recusa-perto-do-botao').count()) === 0 && !/NÃO foi salvo/.test(await pgB.locator('body').innerText()));
  cobrar('a linha guardada aparece na ATA como guardada neste aparelho',
    (await pgB.locator('.linha-na-fila', { hasText: semSinal }).count()) === 1
    && /Guardada neste aparelho/.test(await pgB.locator('.linha-na-fila').first().innerText()));
  cobrar('e o campo fica livre para a próxima linha', (await pgB.locator('#linha-ata').inputValue()) === '');
  await pgB.getByRole('button', { name: 'Voltar a ter sinal' }).first().click();
  await pgB.evaluate(() => window.dispatchEvent(new Event('online')));
  for (let i = 0; i < 40 && await pgB.locator('.linha-na-fila').count(); i++) await pgB.waitForTimeout(250);
  await pgB.waitForTimeout(800);
  const depoisDoSinal = await pgB.locator('main.conteudo').innerText();
  cobrar('com o sinal de volta, a linha sobe e entra na ATA uma vez só',
    (await pgB.locator('.linha-na-fila').count()) === 0 && depoisDoSinal.split(semSinal).length - 1 === 1,
    `${depoisDoSinal.split(semSinal).length - 1} vezes`);
  /* O Concluí do Dia vai para a fila, e o botão fica na tela: ele não pode dizer
     que não foi salvo, porque foi guardado (a marca `vaiParaAFila`, fase 267). */
  await pgB.locator('#recusa-perto-do-botao').getByRole('button', { name: 'Entendi' }).click().catch(() => {});
  /* O Dia abre com sinal (sem ele a lista nem chega), e o sinal cai antes do toque. */
  await pgB.locator('nav.tabbar').getByRole('button', { name: 'O Dia da Casa', exact: true }).first().click();
  await pgB.waitForTimeout(1500);
  await pgB.getByRole('button', { name: 'Simular sem sinal' }).first().click();
  await pgB.waitForTimeout(300);
  const conclui = pgB.locator('main.conteudo').getByRole('button', { name: /^Concluí$/ }).first();
  if (await conclui.count()) {
    await conclui.tap();
    await pgB.waitForTimeout(1500);
    const dia = await pgB.locator('main.conteudo').innerText();
    cobrar('o Concluí sem sinal fica guardado, e a tela diz isso', /ficou guardado neste aparelho/.test(dia));
    cobrar('e não ganha, perto do botão, que não foi salvo',
      (await pgB.locator('#recusa-perto-do-botao').count()) === 0 && !/NÃO foi salvo/.test(dia));
  } else cobrar('o Dia do educador tem um Concluí para o ensaio', false);
  await pgB.getByRole('button', { name: 'Voltar a ter sinal' }).first().click();
  /* A OCORRÊNCIA SEM SINAL (fase 358): fica guardada, e a grave pede telefone. */
  await pgB.getByRole('button', { name: 'Voltar a ter sinal' }).first().click().catch(() => {});
  const ocoNaBarra = pgB.locator('nav.tabbar button', { hasText: /^Ocorrências$/ });
  if (await ocoNaBarra.count()) await ocoNaBarra.first().click();
  else {
    await pgB.locator('nav.tabbar button', { hasText: 'Mais' }).first().click();
    await pgB.waitForTimeout(350);
    await pgB.locator('.overlay .sheet button.card.row', { hasText: /^Ocorrências/ }).first().click();
  }
  await pgB.waitForTimeout(1500);
  /* O sinal cai com a tela já aberta, antes da folha: com ela aberta o botão do alto fica coberto. */
  await pgB.getByRole('button', { name: 'Simular sem sinal' }).first().click();
  await pgB.waitForTimeout(300);
  await pgB.locator('main.conteudo').getByRole('button', { name: /Registrar ocorrência/ }).first().click();
  await pgB.waitForTimeout(500);
  await pgB.locator('.sheet button.opt', { hasText: /^Emergência de saúde$/ }).click();
  await pgB.locator('#oc-fato').fill('Febre de 39 graus às 2h; dei o antitérmico da receita e fiquei junto.');
  await pgB.locator('.sheet').getByRole('button', { name: /Abrir ocorrência e avisar/ }).click();
  await pgB.waitForTimeout(1500);
  const ocoTela = await pgB.locator('main.conteudo').innerText();
  cobrar('sem sinal, a ocorrência fica guardada no aparelho, e a tela diz que a equipe só é avisada depois',
    /A ocorrência ficou guardada neste aparelho/.test(ocoTela) && /só é avisada quando o sinal voltar/.test(ocoTela),
    ocoTela.slice(0, 200));
  cobrar('e, por ser grave, pede para ligar agora', /ligue agora/.test(ocoTela));
  cobrar('e ela está na fila do aparelho', await pgB.evaluate(() => new Promise((ok) => {
    const r = indexedDB.open('rede-acolher-fila');
    r.onsuccess = () => {
      const t = r.result.transaction('operacoes', 'readonly').objectStore('operacoes').getAll();
      t.onsuccess = () => ok(t.result.some((o) => o.kind === 'incident.open'));
      t.onerror = () => ok(false);
    };
    r.onerror = () => ok(false);
  })));
  await pgB.getByRole('button', { name: 'Voltar a ter sinal' }).first().click();
  await pgB.evaluate(() => window.dispatchEvent(new Event('online')));
  await pgB.waitForTimeout(2500);
  cobrar('nenhuma exceção no botão que grava', errosB.length === 0, errosB[0]);
  await pgB.close();
}

console.log('\n🔒 O registro de saúde sigiloso (fase 287)');
{
  const pgS = await navegador.newPage({ viewport: { width: 390, height: 900 } });
  const errosS = [];
  pgS.on('pageerror', (e) => errosS.push(e.message));
  const esp = (ms = 800) => pgS.waitForTimeout(ms);
  const saudeDaAlice = async (cargo) => {
    await pgS.goto(`file://${ARQUIVO}`); await esp(700);
    await pgS.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
    await pgS.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
    cargoAtual = cargo;
    await pgS.locator('select.troca-cargo-sel').selectOption(cargo); await esp(900);
    await pgS.getByRole('button', { name: /^Acolhidos/ }).filter({ visible: true }).first().click(); await esp(900);
    await pgS.locator('.pessoa-cartao').filter({ hasText: 'Alice' }).first().click(); await esp(1200);
    await pgS.getByRole('tab', { name: /Saúde/ }).click(); await esp(1000);
    return pgS.locator('#perfil-historico-saude li[data-sigiloso]');
  };
  let sig = await saudeDaAlice('educador');
  const doEducador = (await sig.first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  cobrar('o educador vê que existe um registro sigiloso, o dia e quem registrou, sem o conteúdo',
    /Registro de saúde sigiloso/.test(doEducador) && /Registrou:/.test(doEducador) && !/Psiquiatria/.test(doEducador), doEducador);
  sig = await saudeDaAlice('equipe_tecnica');
  const daTecnica = (await sig.first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  cobrar('a técnica lê o conteúdo, com quem marcou o sigilo', /Psiquiatria/.test(daTecnica) && /Marcado como sigiloso por/.test(daTecnica), daTecnica);
  await sig.first().getByRole('button', { name: 'Tirar o sigilo' }).click(); await esp(400);
  cobrar('tirar o sigilo pede o motivo', await pgS.locator('.overlay .rodape button').last().isDisabled());
  await pgS.fill('#sig-mot', 'A família já sabe e a equipe acompanha.');
  await pgS.locator('.overlay .rodape button').last().click(); await esp(1000);
  cobrar('e o sigilo sai, dito na tela', /O sigilo saiu deste registro/.test(await pgS.locator('#perfil-historico-saude').innerText()));
  cobrar('nenhuma exceção no registro sigiloso', errosS.length === 0, errosS[0]);
  await pgS.close();
}

/*
 * A COLUNA CURTA, OS ATALHOS E A BARREIRA DE ERRO (fase 315, pedido de 12/11: "temos
 * muitos menus na lateral"). Este bloco abre a coluna como a pessoa a vê: sob o
 * ensaio o padrão é a lista inteira, e aqui a página pede a curta antes de abrir.
 * Cada família tem de abrir cada irmã pela faixa do alto, e o atalho fixado tem de
 * ser da pessoa, e não do aparelho.
 */
console.log('\n🧭 A coluna curta, os atalhos e a barreira de erro (fase 315)');
{
  const ctxM = await navegador.newContext({ viewport: { width: 1366, height: 900 } });
  await ctxM.addInitScript(() => { try { if (!localStorage.getItem('rede-acolher.menu')) localStorage.setItem('rede-acolher.menu', 'curto'); } catch { /* sem armazenamento */ } });
  const pgM = await ctxM.newPage();
  const errosM = [];
  pgM.on('pageerror', (e) => errosM.push(e.message));
  const esp = (ms = 600) => pgM.waitForTimeout(ms);
  await pgM.goto(`file://${ARQUIVO}`); await esp(700);
  await pgM.getByRole('button', { name: 'Marcelo Barbosa', exact: true }).click();
  await pgM.getByRole('button', { name: /Entrar no sistema/i }).click(); await esp(1200);
  const naColuna = () => pgM.locator('.navegacao nav button .rotulo').filter({ visible: true }).allInnerTexts();
  let soma = 0; const semIrma = [];
  for (const cargo of ['coordenador', 'equipe_tecnica', 'educador', 'lider_diurno', 'lider_noturno_geral', 'enfermagem', 'gestor_geral']) {
    await pgM.locator('select.troca-cargo-sel').selectOption(cargo); await esp(1100);
    cargoAtual = cargo;
    const entradas = await naColuna();
    if (cargo === 'coordenador') {
      cobrar('a coordenação vê menos de vinte entradas na coluna, e não trinta', entradas.length < 20 && entradas.length > 10, `${entradas.length}: ${entradas.join(' · ')}`);
      cobrar('o topo diz a casa de trabalho dela, e não Escopo institucional',
        /AI3/.test(await pgM.locator('.appbar .quem .sub').innerText()) && (await pgM.locator('.casa-aberta').count()) === 0);
    }
    const familias = await pgM.locator('.portas-lateral button.familia').count();
    for (let i = 0; i < familias; i++) {
      const familia = pgM.locator('.portas-lateral button.familia').nth(i);
      const nome = (await familia.locator('.rotulo').innerText()).trim();
      await familia.click(); await esp(450);
      const irmas = await pgM.locator('.irmas-lista button').allInnerTexts();
      if (irmas.length < 2) semIrma.push(`${cargo}: ${nome} abriu sem a faixa das irmãs`);
      for (const irma of irmas) {
        await pgM.locator('.irmas-lista button').filter({ hasText: new RegExp(`^${irma.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).click();
        await esp(400);
        const aberta = await pgM.locator('.irmas-lista button.on').innerText().catch(() => '');
        if (aberta !== irma || (await pgM.locator('.barreira-de-erro').count())) semIrma.push(`${cargo}: ${nome} > ${irma} não abriu`);
        soma++;
      }
    }
  }
  cobrar('toda família abre cada irmã pela faixa do alto, nos sete cargos', semIrma.length === 0 && soma > 40, semIrma.join(' | ') || `${soma} irmãs`);

  /* OS FAVORITOS (fase 390, no lugar dos atalhos da 315): pôr a escala nos favoritos
     pela faixa das irmãs, e eles são da pessoa, guardados no servidor. */
  await pgM.locator('select.troca-cargo-sel').selectOption('coordenador'); await esp(1100);
  cargoAtual = 'coordenador';
  const noAlto = async () => (await pgM.locator('nav.tabbar button .rotulo').allInnerTexts()).map((t) => t.trim()).filter((t) => t && t !== 'Mais');
  const antesDosFavoritos = await noAlto();
  await pgM.locator('.portas-lateral button.familia', { hasText: 'Plantão' }).click(); await esp(500);
  await pgM.locator('.irmas-lista button', { hasText: 'A escala de plantão' }).click(); await esp(500);
  await pgM.locator('.irmas-fixar').click(); await esp(700);
  const comAEscala = await noAlto();
  /* No computador o alto da coluna leva o título inteiro (fase 392); o nome curto é da barra do celular. */
  cobrar('pôr nos favoritos leva a tela ao alto da coluna, com o título inteiro, e mantém as de antes (fase 390)',
    comAEscala.join('|') === [...antesDosFavoritos, 'A escala de plantão'].join('|'), comAEscala.join(' · '));
  await pgM.locator('nav.tabbar button', { hasText: 'Chamada' }).click(); await esp(500);
  await pgM.locator('nav.tabbar button', { hasText: 'Escala de plantão' }).click(); await esp(600);
  cobrar('e o favorito leva à tela com um toque', (await pgM.locator('main.conteudo').getAttribute('data-tela')) === 'escala');
  await pgM.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await esp(1100);
  cobrar('a colega que entra no mesmo aparelho não herda os favoritos',
    !(await noAlto()).includes('A escala de plantão'));
  await pgM.locator('select.troca-cargo-sel').selectOption('coordenador'); await esp(1100);
  cobrar('e quem escolheu continua com eles', (await noAlto()).includes('A escala de plantão'));
  /* A folha da escolha: volta ao padrão do cargo. */
  await pgM.getByRole('button', { name: 'Escolher os favoritos' }).click(); await esp(400);
  cobrar('a folha dos favoritos diz quantas estão escolhidas, de cinco',
    /de 5 escolhidas/.test(await pgM.locator('.favoritos-conta').innerText()));
  await pgM.getByRole('button', { name: 'Voltar ao padrão do cargo' }).click(); await esp(700);
  cobrar('voltar ao padrão devolve a coluna de antes', (await noAlto()).join('|') === antesDosFavoritos.join('|'));

  /* NO CELULAR: segurar o dedo na barra abre a escolha, e a barra muda. */
  {
    await pgM.setViewportSize({ width: 390, height: 820 }); await esp(600);
    /* Sem o hífen invisível do nome curto (fase 392), que diz onde a palavra pode partir. */
    const visiveis = async () => (await pgM.locator('nav.tabbar button:visible .rotulo').allInnerTexts()).map((t) => t.replace(/\u00AD/g, ''));
    const antes = await visiveis();
    const caixa = await pgM.locator('nav.tabbar button:visible').nth(1).boundingBox();
    await pgM.mouse.move(caixa.x + 10, caixa.y + 10); await pgM.mouse.down(); await esp(800); await pgM.mouse.up(); await esp(400);
    const abriu = await pgM.locator('.favoritos-folha').isVisible();
    cobrar('segurar o dedo na barra de baixo abre a escolha dos favoritos, sem abrir a tela tocada', abriu
      && (await pgM.locator('main.conteudo').getAttribute('data-tela')) !== 'chamada');
    if (abriu) {
      await pgM.locator('.favoritos-folha button.favorito-opcao').filter({ has: pgM.locator('span.grow', { hasText: /^Passagem$/ }) }).click();
      await pgM.locator('.favoritos-folha button.favorito-opcao', { hasText: 'Ocorrências' }).first().click();
      await pgM.getByRole('button', { name: 'Gravar os favoritos' }).click(); await esp(800);
      const depois = await visiveis();
      cobrar('a barra de baixo passa a ter os escolhidos, e o Mais traz o que saiu',
        depois.includes('Ocorrências') && !depois.includes('Passagem') && depois.includes('Mais'), `${antes.join('·')} → ${depois.join('·')}`);
      await pgM.locator('nav.tabbar button:visible', { hasText: 'Mais' }).click(); await esp(400);
      cobrar('e a Passagem continua no Mais', (await pgM.locator('.mais-grade b.ff', { hasText: /^Passagem$/ }).count()) === 1);
      await pgM.getByRole('button', { name: 'Escolher a barra de baixo' }).click(); await esp(400);
      await pgM.getByRole('button', { name: 'Voltar ao padrão do cargo' }).click(); await esp(700);
      cobrar('e o padrão volta pela folha', (await visiveis()).join('|') === antes.join('|'));
    }
    await pgM.setViewportSize({ width: 1366, height: 900 }); await esp(600);
  }

  /* A lista inteira continua a um toque, e o aparelho lembra. */
  const curtas = (await naColuna()).length;
  await pgM.locator('.menu-modo-botao').click(); await esp(500);
  const inteiras = (await naColuna()).length;
  cobrar('o Mostrar todas as telas devolve a lista inteira', inteiras > curtas + 8, `${curtas} → ${inteiras}`);
  await pgM.locator('.menu-modo-botao').click(); await esp(400);

  /* A BARREIRA DE ERRO: a tela que não consegue se desenhar para nela, com o menu de pé.
     O ensaio troca o componente da tela por um que lança, que é o que um defeito faria. */
  await pgM.locator('nav.tabbar button', { hasText: 'Chamada' }).click(); await esp(800);
  const trocado = await pgM.evaluate(() => {
    const no = document.querySelector('main.conteudo > :not(nav):not(.notice)');
    const chave = no && Object.keys(no).find((k) => k.startsWith('__reactFiber$'));
    let f = chave ? no[chave] : null; let daTela = null; let deFora = null;
    while (f && !(f.stateNode && typeof f.stateNode.componentDidCatch === 'function')) {
      /* O mais de fora é o invólucro que traz a peça (fase 395); a tela é o seguinte. */
      if (typeof f.type === 'function') { daTela = deFora; deFora = f; }
      f = f.return;
    }
    if (!daTela || !f) return false;
    const lanca = () => { throw new Error('quebra de ensaio'); };
    daTela.type = lanca; daTela.elementType = lanca;
    if (daTela.alternate) { daTela.alternate.type = lanca; daTela.alternate.elementType = lanca; }
    return true;
  });
  await pgM.locator('main.conteudo button').filter({ visible: true }).first().click().catch(() => {});
  await esp(900);
  cobrar('a tela quebrada de propósito para na barreira, com o menu e o topo de pé',
    trocado && (await pgM.locator('.barreira-de-erro').count()) === 1
    && (await pgM.locator('nav.tabbar button').count()) > 2 && (await pgM.locator('.appbar').count()) === 1);
  await pgM.locator('nav.tabbar button', { hasText: 'Acolhidos' }).click(); await esp(800);
  cobrar('e ir a outra tela pelo menu desfaz a barreira',
    (await pgM.locator('.barreira-de-erro').count()) === 0 && (await pgM.locator('main.conteudo').getAttribute('data-tela')) === 'acolhidos');
  cobrar('nenhuma exceção fora a provocada', errosM.filter((e) => !/quebra de ensaio/.test(e)).length === 0, errosM.find((e) => !/quebra de ensaio/.test(e)));

  /* O PERFIL NO MONITOR: a ficha ao lado da foto, e Trocar e Tirar dentro do Ver a foto. */
  await pgM.locator('select.troca-cargo-sel').selectOption('equipe_tecnica'); await esp(1100);
  cargoAtual = 'equipe_tecnica';
  await pgM.locator('nav.tabbar button', { hasText: 'Acolhidos' }).click(); await esp(800);
  await pgM.locator('main.conteudo button', { hasText: 'Alice' }).first().click(); await esp(1500);
  cobrar('no monitor a ficha fica ao lado da foto, e não repetida na Geral',
    (await pgM.locator('.ficha-no-topo').isVisible()) && !(await pgM.locator('.ficha-na-geral').isVisible())
    && /Idade[\s\S]*Casa[\s\S]*Escola/.test(await pgM.locator('.ficha-no-topo').innerText()));
  cobrar('Trocar e Tirar foto saíram de baixo do retrato',
    (await pgM.locator('.perfil-topo').getByRole('button', { name: /^(Trocar foto|Tirar foto)$/ }).count()) === 0);
  await pgM.getByRole('button', { name: 'Ver a foto', exact: true }).click(); await esp(500);
  cobrar('e moram dentro do Ver a foto, para quem pode mexer',
    (await pgM.locator('.foto-ampliada-acoes button').allInnerTexts()).join('|') === 'Trocar foto|Tirar foto');
  await pgM.locator('.foto-ampliada-acoes button', { hasText: 'Tirar foto' }).click(); await esp(500);
  cobrar('o Tirar foto abre a folha que pede o motivo', (await pgM.locator('.overlay .sheet').filter({ hasText: /Tirar a foto/ }).count()) === 1);
  await pgM.locator('.overlay').getByRole('button', { name: 'Cancelar' }).click(); await esp(300);
  await ctxM.close();
}

// ====================================================== A história em ordem de data (fase 369)
console.log('\n📜 A história da criança em ordem de data');
{
  await trocar('equipe_tecnica');
  erros.length = 0;
  await aba('Acolhidos');
  await clicar(/Alice/);
  await pg.locator('[role=tab]', { hasText: 'Documentos' }).first().click(); await pg.waitForTimeout(700);
  const abre = pg.getByRole('button', { name: /Relatório da história em ordem de data/ });
  cobrar('a aba Documentos tem o relatório da história', (await abre.count()) === 1);
  await abre.click(); await pg.waitForTimeout(1500);
  const conta = async () => pg.locator('.historia-conta').innerText().catch(() => '');
  const n = (t) => Number(/Vão entrar (\d+)/.exec(t)?.[1] ?? 0);
  const antes = n(await conta());
  cobrar('a prévia diz quantos registros vão entrar', antes > 5, await conta());
  cobrar('e começa no acolhimento', (await pg.locator('#hist-de').inputValue()) < (await pg.locator('#hist-ate').inputValue()));
  const ano = pg.locator('details.historia-ano').first();
  await ano.locator('summary').click(); await pg.waitForTimeout(300);
  const datas = await ano.locator('li b').allInnerTexts();
  const iso = datas.map((d) => d.slice(6, 10) + d.slice(3, 5) + d.slice(0, 2) + (d.slice(10, 17).match(/\d\d:\d\d/)?.[0] ?? '12:00'));
  cobrar('do mais antigo ao mais recente', iso.join() === [...iso].sort().join(), datas.slice(0, 4).join(' | '));
  await ano.locator('li input[type=checkbox]').first().uncheck(); await pg.waitForTimeout(300);
  cobrar('tirar um registro desconta e diz que foi tirado', n(await conta()) === antes - 1 && /tirou 1 registro/.test(await conta()));
  await pg.locator('fieldset.partes-do-relatorio label', { hasText: 'Atendimentos da equipe técnica' }).locator('input').uncheck();
  await pg.waitForTimeout(300);
  cobrar('desmarcar um tipo tira os registros dele', n(await conta()) < antes - 1);
  await pg.fill('#hist-fin', 'Ensaio da história em ordem de data (fictício)');
  const [baixado] = await Promise.all([
    pg.waitForEvent('download', { timeout: 15000 }).catch(() => null),
    pg.getByRole('button', { name: /Gerar e baixar em Word/ }).click(),
  ]);
  cobrar('gera e baixa o Word', !!baixado && /historia/.test(baixado.suggestedFilename()), baixado?.suggestedFilename());
  cobrar('nenhuma exceção na história', erros.length === 0, erros[0]);
  await pg.getByRole('button', { name: 'Fechar', exact: true }).last().click(); await pg.waitForTimeout(400);
}

// ====================================================== Registrar de fora do perfil (fase 374)
console.log('\n✍️ Registrar sem abrir o perfil');
{
  await trocar('equipe_tecnica');
  erros.length = 0;
  if (!(await aba('Saúde'))) await doMais('Saúde');
  const porta = pg.getByRole('button', { name: 'Registrar saúde de uma criança' });
  cobrar('a Saúde tem Registrar saúde de uma criança', (await porta.count()) === 1);
  await porta.click(); await pg.waitForTimeout(400);
  const opcoes = await pg.locator('.overlay .opts .opt').allInnerTexts();
  cobrar('com o atendimento, o medicamento, a alergia e a restrição',
    ['Atendimento de saúde', 'Medicamento', 'Alergia ou condição', 'Restrição alimentar'].every((o) => opcoes.some((t) => t.includes(o))), opcoes.join(' | '));
  await pg.locator('.overlay .opts .opt', { hasText: 'Alergia ou condição' }).click(); await pg.waitForTimeout(300);
  await pg.locator('ul.registrar-criancas button', { hasText: 'Bruno' }).first().click(); await pg.waitForTimeout(600);
  cobrar('a folha diz para quem é', /Para\s+Bruno/.test(await pg.locator('.registrar-para').innerText().catch(() => '')));
  await pg.fill('#sr-desc', 'Alergia a camarão (ensaio da fase 374)');
  await pg.locator('.sheet').last().locator('.rodape button').last().click(); await pg.waitForTimeout(1200);
  const recado = (await pg.locator('[role=status]').allInnerTexts()).join(' / ');
  cobrar('o recado diz que fica no perfil', /perfil de Bruno/.test(recado), recado);
  if (!(await aba('Acolhidos'))) await doMais('Acolhidos');
  await clicar(/Bruno/);
  cobrar('a alergia aparece no perfil do Bruno', /camarão/.test(await conteudo()));
  await trocar('educador');
  if (!(await aba('Acolhidos'))) await doMais('Acolhidos');
  const topo = pg.getByRole('button', { name: 'Registrar para uma criança' });
  cobrar('o botão de escrever está no alto para o educador', (await topo.count()) >= 1);
  await topo.first().click(); await pg.waitForTimeout(400);
  const doEducador = await pg.locator('.overlay .opts .opt').allInnerTexts();
  cobrar('o educador vê só o que ele registra (sem medicamento nem alergia)',
    doEducador.some((t) => /Atendimento de saúde/.test(t)) && !doEducador.some((t) => /Medicamento|Alergia/.test(t)), doEducador.join(' | '));
  await pg.locator('.overlay button', { hasText: /^\s*Cancelar\s*$/ }).last().click(); await pg.waitForTimeout(300);
  cobrar('Cancelar fecha a folha', (await pg.locator('.overlay .opts').count()) === 0);
  cobrar('nenhuma exceção no registrar de fora', erros.length === 0, erros[0]);
}

// ====================================================== Esperando por você (fase 385)
/*
 * A coordenação, a técnica e (desde a 391) os dois líderes encontram nos Avisos
 * o que espera a decisão delas,
 * cada uma só o que a regra dela deixa decidir, com quem pediu e a casa, e o
 * Abrir leva à tela onde se decide. O educador não tem a aba. Quando alguém
 * decide, o item sai.
 */
console.log('\n⏳ Esperando por você');
{
  const abrirEspera = async () => {
    await pg.getByRole('button', { name: /^Avisos/ }).first().click(); await pg.waitForTimeout(800);
    const t = pg.getByRole('tab', { name: /Esperando por você/ });
    if (!(await t.count())) return null;
    await t.click(); await pg.waitForTimeout(700);
    return pg.locator('main.conteudo .card.stack', { hasText: 'Espera a sua decisão' });
  };
  await trocar('coordenador');
  erros.length = 0;
  let itens = await abrirEspera();
  cobrar('a coordenação tem a aba Esperando por você', itens !== null);
  const daCoord = itens ? await itens.allInnerTexts() : [];
  cobrar('com o pedido de substituição, a leitura da ATA, o acompanhamento e o relatório para aprovar',
    ['Pedido de substituição', 'Pedido para ler a linha restrita da ATA', 'Acompanhamento para aprovar',
     'Relatório para aprovar'].every((n) => daCoord.some((t) => t.includes(n))), daCoord.join(' || ').slice(0, 600));
  cobrar('cada item diz quem pediu, a casa e onde se decide',
    daCoord.length > 0 && daCoord.every((t) => /Por .+ · AI3\. Decida /.test(t)), daCoord[0]);
  cobrar('e não leva o motivo do pedido',
    !daCoord.some((t) => /Preciso saber como a Alice passou a noite|Preciso sair às 16h/.test(t)));
  await itens.filter({ hasText: 'Pedido de substituição' }).first().getByRole('button', { name: 'Abrir' }).click();
  await pg.waitForTimeout(800);
  cobrar('o Abrir do pedido de substituição leva ao Painel do plantão', /Painel do plantão|Pedidos de substituição/i.test(await conteudo()));
  await trocar('equipe_tecnica');
  itens = await abrirEspera();
  const daTecnica = itens ? await itens.allInnerTexts() : [];
  cobrar('a técnica tem a aba, sem o que só a coordenação aprova',
    daTecnica.some((t) => t.includes('Pedido de substituição'))
    && !daTecnica.some((t) => /Acompanhamento para aprovar|Relatório para aprovar/.test(t)), daTecnica.join(' || ').slice(0, 400));
  /* Desde a fase 391, os dois líderes: cada um com o que a regra dele deixa decidir. */
  await trocar('lider_diurno');
  itens = await abrirEspera();
  const doLiderDia = itens ? await itens.allInnerTexts() : [];
  cobrar('o Líder Diurno tem a aba, com a substituição e a leitura da linha restrita',
    doLiderDia.some((t) => t.includes('Pedido de substituição'))
    && doLiderDia.some((t) => t.includes('Pedido para ler a linha restrita da ATA')), doLiderDia.join(' || ').slice(0, 400));
  cobrar('e sem o que só a coordenação aprova',
    !doLiderDia.some((t) => /Acompanhamento para aprovar|Relatório para aprovar|Comunicação externa/.test(t)));
  await trocar('lider_noturno_geral');
  itens = await abrirEspera();
  const doLiderNoite = itens ? await itens.allInnerTexts() : [];
  cobrar('o Líder Noturno Geral tem a aba, com a substituição e sem a leitura da linha restrita',
    doLiderNoite.some((t) => t.includes('Pedido de substituição'))
    && !doLiderNoite.some((t) => t.includes('Pedido para ler a linha restrita da ATA')), doLiderNoite.join(' || ').slice(0, 400));
  if (itens) {
    await itens.filter({ hasText: 'Pedido de substituição' }).first().getByRole('button', { name: 'Abrir' }).click();
    await pg.waitForTimeout(800);
    cobrar('o Abrir do Líder Noturno Geral leva ao Painel do plantão', /Painel do plantão|Pedidos de substituição/i.test(await conteudo()));
  }
  await trocar('educador');
  await pg.getByRole('button', { name: /^Avisos/ }).first().click(); await pg.waitForTimeout(800);
  cobrar('o educador não tem a aba', (await pg.getByRole('tab', { name: /Esperando por você/ }).count()) === 0);
  cobrar('nenhuma exceção no Esperando por você', erros.length === 0, erros[0]);
}

// ====================================================== Quem pede não decide, e o combinado uma vez só (fase 397)
/*
 * Decidido pelo dono em 22/12: o pedido de substituição é decidido sempre por outra
 * pessoa. A coordenação pede, lê que outra pessoa decide e não encontra o Decidir; a
 * técnica encontra. E nos Combinados o mais recente aparece uma vez só, em cima.
 */
console.log('\n🤝 Quem pede a substituição não decide');
{
  await trocar('coordenador');
  erros.length = 0;
  await aba('Dia da Casa');
  const peco = pg.getByRole('button', { name: 'Não vou conseguir' });
  if (!(await peco.count())) {
    const mais = pg.getByRole('button', { name: /^Mais ações (do líder )?para esta atividade$/ });
    if (await mais.count()) { await mais.first().click(); await pg.waitForTimeout(300); }
  }
  cobrar('a coordenação encontra uma atividade para pedir substituição', (await peco.count()) > 0);
  if (await peco.count()) {
    await peco.first().click(); await pg.waitForTimeout(400);
    await pg.locator('.overlay textarea').first().fill('Preciso sair mais cedo hoje (ensaio 397).');
    await pg.locator('.overlay button', { hasText: /^Pedir substituição$/ }).click(); await pg.waitForTimeout(900);
    const pedidos = async () => {
      const cabeca = pg.locator('button.aviso-cabeca', { hasText: 'Pedidos de substituição' });
      if ((await cabeca.getAttribute('aria-expanded')) === 'false') { await cabeca.click(); await pg.waitForTimeout(300); }
      return pg.locator('main.conteudo div:has(> .row)', { hasText: 'ensaio 397' }).last();
    };
    let meu = await pedidos();
    cobrar('o próprio pedido diz que outra pessoa decide', /Você pediu, outra pessoa decide/.test(await meu.innerText()));
    cobrar('e não tem o Decidir', (await meu.getByRole('button', { name: 'Decidir' }).count()) === 0);
    await trocar('equipe_tecnica'); await aba('Dia da Casa');
    meu = await pedidos();
    cobrar('a técnica encontra o Decidir no pedido da coordenação', (await meu.getByRole('button', { name: 'Decidir' }).count()) === 1);
  }
  if (!(await aba('Combinados da equipe'))) await doMais('Combinados da equipe');
  const comb = await conteudo();
  cobrar('nos Combinados, o mais recente vem uma vez, marcado', (comb.match(/O mais recente/gi) ?? []).length === 1
    && !/O último combinado/i.test(comb), comb.slice(0, 300));
  const textos = await pg.locator('main.conteudo .card.stack p').allInnerTexts();
  const longos = textos.map((x) => x.trim()).filter((x) => x.length > 40);
  cobrar('e nenhum combinado se repete na tela', new Set(longos).size === longos.length,
    longos.find((x, i) => longos.indexOf(x) !== i));
  cobrar('nenhuma exceção nas duas telas', erros.length === 0, erros[0]);
}

/*
 * A SAÍDA PERGUNTA DOS COMPROMISSOS, E A ROTINA DA CASA DE ANTES (fases 401 e 402). Por último,
 * porque a saída leva a criança para o acervo, e nenhum bloco depois dela pode contar com ela.
 */
console.log('\n🚪 A saída e a rotina da casa de antes');
{
  await trocar('educador');
  erros.length = 0;
  if (!(await aba('A rotina da casa'))) await doMais('A rotina da casa');
  cobrar('o educador lê o que era só do Felipe na casa de antes',
    /O que Felipe tinha na casa de antes/.test(await conteudo()) && /Leitura antes de dormir/.test(await conteudo()));
  cobrar('e não decide', (await pg.getByRole('button', { name: 'Não precisa aqui' }).count()) === 0
    && /Quem decide é a equipe técnica ou a coordenação/.test(await conteudo()));
  await trocar('equipe_tecnica');
  if (!(await aba('A rotina da casa'))) await doMais('A rotina da casa');
  await pg.getByRole('button', { name: 'Trazer para a rotina', exact: true }).last().click(); await pg.waitForTimeout(400);
  const doItem = pg.locator('.overlay .sheet');
  cobrar('a folha abre já preenchida', (await doItem.locator('#it-titulo').inputValue()) === 'Leitura antes de dormir'
    && (await doItem.locator('#it-inicio').inputValue()) === '20:30');
  await doItem.locator('#it-inicio').fill('20:15');
  await doItem.getByRole('button', { name: 'Acrescentar', exact: true }).click(); await pg.waitForTimeout(700);
  cobrar('e o item entra na rotina, no horário desta casa',
    /Leitura antes de dormir/.test(await pg.locator('main.conteudo ul.linha').innerText())
    && /20:15/.test(await pg.locator('main.conteudo ul.linha').innerText()));
  await pg.getByRole('button', { name: 'Não precisa aqui' }).first().click(); await pg.waitForTimeout(600);
  cobrar('o decidido sai da pergunta e continua escrito, com quem decidiu',
    (await pg.getByRole('button', { name: 'Não precisa aqui' }).count()) === 0
    && /O que já foi decidido da casa de antes · 2 itens/.test(await conteudo()));

  await aba('Acolhidos');
  await pg.locator('main.conteudo').getByText('Alice', { exact: true }).first().click(); await pg.waitForTimeout(800);
  await pg.getByRole('button', { name: /Ver a foto/ }).first().click(); await pg.waitForTimeout(400);
  cobrar('a foto grande cobre a tela inteira, a barra do pé também (fase 403)', await pg.evaluate(() => {
    const barra = document.querySelector('nav.tabbar').getBoundingClientRect();
    return !!document.elementFromPoint(barra.x + barra.width / 2, barra.y + barra.height / 2)?.closest('.foto-ampliada');
  }));
  await pg.locator('.foto-ampliada-x').click(); await pg.waitForTimeout(200);
  await aba('Acolhidos');
  await pg.locator('main.conteudo').getByText('Bruno', { exact: true }).first().click(); await pg.waitForTimeout(800);
  const abasDoPerfil = pg.locator('main.conteudo nav.abas-perfil [role=tab]');
  const sair = pg.getByRole('button', { name: /^Registrar saída de Bruno$/ });
  for (let i = 0; i < await abasDoPerfil.count() && !(await sair.count()); i++) {
    await abasDoPerfil.nth(i).click(); await pg.waitForTimeout(250);
  }
  await sair.click(); await pg.waitForTimeout(700);
  const saida = pg.locator('.overlay .sheet');
  const registrar = saida.getByRole('button', { name: 'Registrar a saída', exact: true });
  await saida.locator('#saida-motivo').fill('Reintegração familiar (ensaio 401).');
  cobrar('a folha da saída mostra o compromisso marcado', /Visita da avó materna/.test(await saida.innerText()),
    (await saida.innerText()).slice(0, 400));
  cobrar('sem resposta para ele, a saída não se registra, e a folha diz por quê',
    await registrar.isDisabled() && /dizer o que fazer com \d+ compromisso/.test(await saida.innerText()));
  for (const b of await saida.getByRole('button', { name: 'Encerrar', exact: true }).all()) await b.click();
  await registrar.click(); await pg.waitForTimeout(900);
  cobrar('com a resposta, a criança sai da lista', (await pg.locator('.overlay').count()) === 0
    && !(await pg.locator('main.conteudo').getByText('Bruno', { exact: true }).count()));
  if (!(await aba('Agenda'))) await doMais('Agenda');
  cobrar('e o compromisso encerrado sai da Agenda', !/Visita da avó materna/.test(await conteudo()));
  cobrar('nenhuma exceção na saída nem na rotina', erros.length === 0, erros[0]);
}

await colherPrincipal();
const semFrase = gravaram.filter((g) => g.fora === 'outro-verbo');
console.log(`\n${gravaram.length} escritas por botão no percurso; `
  + `${gravaram.filter((g) => g.frase && !g.fora).length} com a frase no botão.`);
const porMotivo = {};
for (const g of gravaram) if (g.fora) (porMotivo[g.fora] ??= new Set()).add(g.rotulo);
/* A recusa perto do dedo (fase 266): onde estava a frase quando a recusa chegou. */
for (const lugar of ['a-vista', 'perto-do-botao']) {
  const r = gravaram.filter((g) => g.recusa === lugar).map((g) => `${g.rotulo} (${g.caminho})`);
  if (r.length) console.log(`  recusa ${lugar === 'a-vista' ? 'já à vista' : 'levada para perto do botão'}: ${[...new Set(r)].join(' · ')}`);
}
for (const [m, r] of Object.entries(porMotivo)) console.log(`  sem a frase (${m}): ${[...r].join(' · ')}`);
if (process.env.ENSAIO_VER_BOTOES) console.log(JSON.stringify(semFrase, null, 1));

await navegador.close();
console.log(achados.length
  ? `\n${achados.length} ACHADO(S):\n  ${achados.join('\n  ')}`
  : '\nTodos os cargos completaram o percurso.');
process.exit(achados.length ? 1 : 0);
