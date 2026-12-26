import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const url = new URL('../../site/index.html', import.meta.url).href;
const shots = fileURLToPath(new URL('../../docs/screenshots', import.meta.url));
fs.mkdirSync(shots, { recursive: true });

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
];
const executablePath = chromeCandidates.find((p) => p && fs.existsSync(p));
if (!executablePath) {
  console.error('未找到 Chrome/Edge，请设置环境变量 CHROME_PATH 指向浏览器可执行文件');
  process.exit(2);
}

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--allow-file-access-from-files', '--hide-scrollbars']
});

const pages = [
  ['home', '首页'],
  ['overview', '总览'],
  ['m1', 'M1 单位拨款排名'],
  ['m2', 'M2 份额偏离'],
  ['m3', 'M3 年度变化'],
  ['m4', 'M4 重分配模拟'],
  ['import', '导入对比'],
  ['detail', '馆详情'],
  ['data', '数据说明']
];
let totalErrors = 0;
let overflow = 0;

for (const width of [1440, 390]) {
  const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 1000 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  console.log('TITLE', await page.title());
  console.log('H2', await page.textContent('.page-head h2'));
  console.log('nav active', await page.textContent('.tab.active'));

  for (const [key, label] of pages) {
    await page.click('.tab[data-nav="' + key + '"]');
    await page.waitForTimeout(key === 'overview' || key === 'data' ? 1200 : 700);
    const info = await page.evaluate(() => {
      const view = document.querySelector('#view');
      const title = view ? view.querySelector('.page-head h2') : null;
      return {
        hash: location.hash,
        title: title ? title.textContent : null,
        canvases: document.querySelectorAll('#view canvas').length,
        cards: document.querySelectorAll('#view .card').length,
        tables: document.querySelectorAll('#view table').length,
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        scrollH: document.documentElement.scrollHeight
      };
    });
    const bad = info.scrollW > info.innerW + 1;
    if (bad) overflow++;
    console.log('PAGE', key, width, JSON.stringify(info), bad ? 'OVERFLOW' : '');
    await page.screenshot({ path: `${shots}/${key}_${width}.png`, fullPage: true });
  }

  console.log('ERRORS', width, errors.length ? errors.join('\n') : 'none');
  totalErrors += errors.length;
  await page.close();
}

console.log('SUMMARY errors=' + totalErrors + ' overflow=' + overflow);
await browser.close();
