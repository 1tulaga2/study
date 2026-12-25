import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('response', (r) => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url()); });
const resp = await page.goto('https://1tulaga2.github.io/study/', { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(1800);
const home = await page.evaluate(() => ({
  href: location.href,
  title: document.title,
  h2: document.querySelector('.page-head h2') && document.querySelector('.page-head h2').textContent,
  tabs: Array.from(document.querySelectorAll('.tab')).map((t) => t.textContent.trim()),
  exportBtn: !!document.querySelector('[data-action="export-report"]'),
  xlsx: window.XLSX && window.XLSX.version,
  build: Array.from(document.querySelectorAll('.top-meta .pill')).map((el) => el.textContent),
  bodyBg: getComputedStyle(document.body).backgroundImage.slice(0, 120),
  errors: []
}));
console.log('home', JSON.stringify(home, null, 1));
await page.evaluate(() => { location.hash = '#/overview'; });
await page.waitForTimeout(1200);
const overview = await page.evaluate(() => ({ href: location.href, h2: document.querySelector('.page-head h2') && document.querySelector('.page-head h2').textContent, canvases: document.querySelectorAll('#view canvas').length, cards: document.querySelectorAll('#view .card').length }));
console.log('overview', JSON.stringify(overview, null, 1));
await page.goto('https://1tulaga2.github.io/study/site/index.html#/import', { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(1500);
const imp = await page.evaluate(() => ({ href: location.href, h2: document.querySelector('.page-head h2') && document.querySelector('.page-head h2').textContent, hasDrop: !!document.querySelector('#importDrop') }));
console.log('import', JSON.stringify(imp, null, 1));
console.log('consoleErrors', errors.length ? errors.join(' | ') : 'none');
await browser.close();
