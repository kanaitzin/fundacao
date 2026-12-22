/**
 * A ENTRADA COM SINAL FRACO, MEDIDA (fase 395).
 *
 * Abre a tela construída num celular simulado com a rede lenta e diz quando a entrada
 * aparece, quando a primeira tela do cargo aparece e quantos KB desceram até lá; depois prova o
 * que a descida por partes não pode quebrar: com tudo guardado no aparelho, sem internet, a
 * página abre de novo; com a página aberta e as peças já descidas, toda tela abre sem servidor; e a
 * peça que não chega diz por quê e abre no Tentar de novo.
 *
 * Precisa do servidor no ar (banco com a semente) e da tela construída.
 *   node ensaio-entrada.mjs            ENSAIO_DIST=dist  ENSAIO_API=http://127.0.0.1:3000
 *   ENSAIO_SEM_MEDIR=1                 só as provas, sem os tempos
 *   ENSAIO_SO_MEDIR=1                  só os tempos (serve para uma tela construída antes)
 */
import http from 'node:http';
import { gzipSync } from 'node:zlib';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const AQUI = dirname(fileURLToPath(import.meta.url));
const DIST = resolve(AQUI, process.env.ENSAIO_DIST ?? 'dist');
const API = new URL(process.env.ENSAIO_API ?? 'http://127.0.0.1:3000');
const CONTA = ['educador.ai3@paodospobres.dev', process.env.ENSAIO_SENHA ?? 'senha-dev-123'];
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
/** As redes: o que desce por segundo e a demora de cada pedido. */
const REDES = { 'sinal fraco': { kbps: 400, ms: 400 }, '3G comum': { kbps: 1600, ms: 150 } };

let desceu = 0;
let semServidor = false;
let sumiu = null;   // a peça que o servidor "não tem"
const servidor = http.createServer((req, res) => {
  if (semServidor) { req.socket.destroy(); return; }
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    const ida = http.request({ host: API.hostname, port: API.port, path: req.url, method: req.method,
      headers: { ...req.headers, host: API.host } }, (v) => { res.writeHead(v.statusCode ?? 502, v.headers); v.pipe(res); });
    ida.on('error', () => { res.writeHead(502); res.end(); });
    req.pipe(ida);
    return;
  }
  if (sumiu && sumiu.test(u.pathname)) { res.writeHead(404); res.end(); return; }
  let arq = join(DIST, decodeURIComponent(u.pathname));
  if (!arq.startsWith(DIST) || !existsSync(arq) || statSync(arq).isDirectory()) arq = join(DIST, 'index.html');
  const texto = /\.(html|js|css|webmanifest)$/.test(arq);
  const corpo = texto ? gzipSync(readFileSync(arq)) : readFileSync(arq);
  desceu += corpo.length;
  res.writeHead(200, { 'Content-Type': TIPOS[extname(arq)] ?? 'application/octet-stream', 'Content-Length': corpo.length,
    ...(texto ? { 'Content-Encoding': 'gzip' } : {}),
    'Cache-Control': u.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
  res.end(corpo);
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
const BASE = `http://127.0.0.1:${servidor.address().port}`;
const navegador = await chromium.launch({ executablePath: process.env.ENSAIO_CHROMIUM || undefined, args: ['--no-sandbox'] });
const CELULAR = { viewport: { width: 390, height: 844 } };
let reprovou = 0;
const cobrar = (nome, ok, extra = '') => { if (!ok) reprovou++; console.log(`${ok ? '✓' : '✗'} ${nome}${ok || !extra ? '' : ` (${extra})`}`); };

async function entrar(page) {
  await page.getByLabel(/e-mail/i).first().fill(CONTA[0]);
  await page.locator('input[type=password]').first().fill(CONTA[1]);
  await page.getByRole('button', { name: /^Entrar/ }).first().click();
}

for (const [nome, rede] of Object.entries(process.env.ENSAIO_SEM_MEDIR ? {} : REDES)) {
  const ctx = await navegador.newContext({ ...CELULAR, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: rede.ms,
    downloadThroughput: rede.kbps * 125, uploadThroughput: rede.kbps * 125 });
  desceu = 0;
  const t0 = Date.now();
  await page.goto(BASE, { waitUntil: 'commit' });
  await page.locator('input[type=password]').first().waitFor({ timeout: 60_000 });
  const entrada = Date.now() - t0;
  const pintou = await page.evaluate(() => performance.getEntriesByType('paint').at(-1)?.startTime ?? 0);
  /* A pessoa mais rápida que existe: a senha guardada no aparelho, e o toque em Entrar. */
  await entrar(page);
  const t1 = Date.now();
  await page.locator('main .timeline, main .dia-principal, main .linha-do-dia').first().waitFor({ timeout: 60_000 });
  console.log(`${nome}: a entrada aparece em ${(entrada / 1000).toFixed(1)} s (pintura ${(pintou / 1000).toFixed(1)} s), `
    + `e o Dia ${((Date.now() - t1) / 1000).toFixed(1)} s depois do Entrar`);
  await ctx.close();
}

if (!process.env.ENSAIO_SO_MEDIR) {
  /* A peça que não chega: a pessoa lê por quê, e o Tentar de novo abre. */
  {
    const ctx = await navegador.newContext({ ...CELULAR, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    sumiu = /\/assets\/(Dia|Agenda)-/;
    await page.goto(BASE);
    await entrar(page);
    const aviso = page.getByText('Esta tela ainda não desceu para o aparelho');
    cobrar('a tela que não desceu diz por quê', await aviso.waitFor({ timeout: 15_000 }).then(() => true, () => false));
    cobrar('o menu continua de pé', await page.locator('.navegacao, nav').first().isVisible());
    sumiu = null;
    await page.getByRole('button', { name: 'Tentar de novo' }).click();
    cobrar('Tentar de novo abre a tela', await page.locator('main .dia-principal').first().waitFor({ timeout: 15_000 }).then(() => true, () => false));
    await ctx.close();
  }
  /* Guardada no aparelho: a página abre sem servidor nenhum. */
  {
    const ctx = await navegador.newContext(CELULAR);
    const page = await ctx.newPage();
    const erros = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.goto(BASE);
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated', null, { timeout: 60_000 });
    const guardados = await page.evaluate(async () => {
      let n = 0;
      for (const nome of await caches.keys()) n += (await (await caches.open(nome)).keys()).length;
      return n;
    });
    cobrar(`o sistema inteiro fica guardado no aparelho (${guardados} arquivos)`, guardados > 60);
    semServidor = true;
    await page.reload();
    cobrar('sem internet, a página guardada abre na entrada',
      await page.locator('input[type=password]').first().waitFor({ timeout: 15_000 }).then(() => true, () => false));
    semServidor = false;
    /* Entra com sinal e perde o sinal: cada tela do cargo, nunca aberta, ainda se desenha. */
    await entrar(page);
    await page.locator('main .dia-principal').first().waitFor({ timeout: 15_000 });
    semServidor = true;
    const abertas = [];
    const barra = page.locator('nav.tabbar button');
    const n = await barra.count();
    for (let i = 0; i < n; i++) {
      const rotulo = (await barra.nth(i).innerText()).trim();
      if (/^Mais/.test(rotulo)) continue;
      await barra.nth(i).click();
      await page.waitForTimeout(150);
      abertas.push([rotulo, await page.getByText('ainda não desceu').count(), await page.getByText('Esta tela não abriu').count()]);
    }
    await barra.filter({ hasText: 'Mais' }).click();
    const portas = await page.locator('.mais-grade b.ff').allInnerTexts();
    for (const porta of portas) {
      if (!await page.locator('.mais-grade').isVisible()) await barra.filter({ hasText: 'Mais' }).click();
      await page.locator('.mais-grade b.ff').filter({ hasText: new RegExp(`^${porta.replace(/[+.()]/g, '\\$&')}$`) }).first().click();
      await page.waitForTimeout(150);
      abertas.push([porta, await page.getByText('ainda não desceu').count(), await page.getByText('Esta tela não abriu').count()]);
    }
    const ruins = abertas.filter((a) => a[1] || a[2]).map((a) => a[0]);
    cobrar(`sem servidor, ${abertas.length} telas nunca abertas se desenham`, abertas.length > 8 && !ruins.length, ruins.join(', '));
    cobrar('nenhum erro de página', !erros.length, erros.join(' | '));
    await ctx.close();
  }
}
await navegador.close();
servidor.close();
console.log(reprovou ? `${reprovou} reprovação(ões)` : 'Tudo certo.');
process.exit(reprovou ? 1 : 0);
