import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
const ARQ = '/home/user/fundacao/prototipo/rede-acolher-prototipo.html';
const SAIDA = '/tmp/claude-0/s/197649455497/scratchpad/revisao';
const LARG = Number(process.env.LARG ?? 390);
const nav = await chromium.launch({ executablePath: process.env.ENSAIO_CHROMIUM, args: ['--no-sandbox'] });
const pg = await nav.newPage({ viewport: { width: LARG, height: LARG < 800 ? 844 : 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
const erros = []; pg.on('pageerror', (e) => erros.push(e.message));
await pg.goto(`file://${ARQ}`); await pg.waitForTimeout(900);
await pg.getByRole('button', { name: 'Marcelo Barbosa' }).click();
await pg.getByRole('button', { name: /Entrar no sistema/i }).click();
await pg.waitForTimeout(1500);
const sel = pg.locator('select.troca-cargo-sel'); await sel.waitFor({ state: 'attached', timeout: 30000 });
const cargos = await sel.locator('option').evaluateAll((os) => os.map((o) => o.value));
const rel = [];
const tocar = async (l) => l.click({ timeout: 4000 }).catch(() => l.evaluate((e) => e.click()));
async function medir(cargo, onde) {
  erros.length = 0;
  const m = await pg.evaluate(() => {
    const main = document.querySelector('main.conteudo') ?? document.body;
    const txt = main.innerText;
    const linhas = txt.split('\n').map((l) => l.trim()).filter(Boolean);
    const codigos = [...new Set((txt.match(/\b[a-z]+(?:_[a-z0-9]+)+\b/g) ?? []))].slice(0, 8);
    const ruins = [...new Set((txt.match(/undefined|null\b|NaN|Invalid Date|\[object|\b\d{4}-\d{2}-\d{2}\b|\b\d{2}:\d{2}:\d{2}\b/g) ?? []))];
    const ingles = [...new Set((txt.match(/\b(Loading|Error|Submit|Cancel|Save|Delete|Edit|Close|Search|Settings)\b/g) ?? []))];
    const semNome = [...document.querySelectorAll('button, a[href]')].filter((b) => {
      const r = b.getBoundingClientRect(); if (!r.width) return false;
      return !(b.innerText || '').trim() && !(b.getAttribute('aria-label') || b.title);
    }).length;
    const soDesenho = [...document.querySelectorAll('main button')].filter((b) => {
      const r = b.getBoundingClientRect(); if (!r.width) return false;
      return !(b.innerText || '').trim();
    }).map((b) => b.getAttribute('aria-label') || b.title || '?').slice(0, 6);
    const pilulas = main.querySelectorAll('.pill').length;
    const avisos = main.querySelectorAll('.notice').length;
    const botoes = main.querySelectorAll('button').length;
    const altura = Math.round(document.documentElement.scrollHeight);
    const titulo = (main.querySelector('h1,h2')?.innerText ?? '').slice(0, 60);
    const repetidas = Object.entries(linhas.reduce((a, l) => (l.length > 25 ? (a[l] = (a[l] ?? 0) + 1, a) : a), {}))
      .filter(([, n]) => n >= 3).map(([l, n]) => `${n}× ${l.slice(0, 60)}`).slice(0, 4);
    const longas = linhas.filter((l) => l.length > 220).length;
    return { codigos, ruins, ingles, semNome, soDesenho, pilulas, avisos, botoes, altura, titulo, repetidas, longas, palavras: txt.split(/\s+/).length };
  });
  rel.push({ cargo, onde, ...m, erros: [...erros] });
}
for (const c of cargos) {
  await sel.selectOption(c); await pg.waitForTimeout(900);
  const abas = (await pg.locator('nav.tabbar button').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  for (let i = 0; i < abas.length; i++) {
    if (/Mais$/.test(abas[i])) continue;
    await tocar(pg.locator('nav.tabbar button').nth(i)); await pg.waitForTimeout(800);
    await medir(c, abas[i]);
  }
  if (await pg.locator('nav.tabbar button', { hasText: 'Mais' }).count()) {
    await tocar(pg.locator('nav.tabbar button', { hasText: 'Mais' }).first()); await pg.waitForTimeout(350);
    const portas = await pg.locator('.overlay .sheet button.card.row b.ff').allInnerTexts();
    await tocar(pg.locator('.overlay .sheet button', { hasText: /^Fechar$/ }));
    for (let i = 0; i < portas.length; i++) {
      await tocar(pg.locator('nav.tabbar button', { hasText: 'Mais' }).first()); await pg.waitForTimeout(300);
      await tocar(pg.locator('.overlay .sheet button.card.row').nth(i)); await pg.waitForTimeout(900);
      await medir(c, portas[i].trim());
    }
  }
  console.log('✓', c);
}
writeFileSync(`${SAIDA}/medidas-${LARG}.json`, JSON.stringify(rel, null, 1));
await nav.close();
