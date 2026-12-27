import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const url = new URL('../../site/index.html', import.meta.url).href;
const shots = fileURLToPath(new URL('../../docs/screenshots', import.meta.url));
fs.mkdirSync(shots, { recursive: true });

const checks = [];
function check(name, cond, detail) {
  checks.push({ name, ok: !!cond, detail: detail || '' });
  console.log((cond ? 'PASS' : 'FAIL') + '  ' + name + (cond ? '' : '  >> ' + (detail || '')));
}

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

const browser = await chromium.launch({ executablePath, headless: true, args: ['--allow-file-access-from-files'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

async function go(hash, wait = 650) {
  await page.evaluate((h) => { location.hash = h; }, hash);
  await page.waitForTimeout(wait);
}
async function title() { return (await page.textContent('.page-head h2')) || ''; }
async function scopeCount() { return await page.evaluate(() => window.__platform.getScope().length); }
async function clearFilters() {
  const btn = page.locator('[data-action="clear-filters"]').first();
  if (await btn.count()) { await btn.click(); await page.waitForTimeout(600); }
  else { await go('#/overview'); }
}
async function setYear(year) {
  await page.selectOption('#yearSelect', String(year));
  await page.waitForTimeout(650);
}
async function chartPoint(selector, value, category) {
  const loc = page.locator(selector);
  await loc.scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  return await page.evaluate(({ selector, value, category }) => {
    const el = document.querySelector(selector);
    const inst = echarts.getInstanceByDom(el);
    const px = inst.convertToPixel({ seriesIndex: 0 }, [value, category]);
    const rect = el.getBoundingClientRect();
    return { x: rect.left + px[0], y: rect.top + px[1] };
  }, { selector, value, category });
}

try {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1000);

  // ---------- 首页 ----------
  check('default landing is home', (await page.evaluate(() => location.hash)) === '#/home' && (await title()).includes('首页'), await page.evaluate(() => location.hash));
  check('home lists four analysis modules', (await page.locator('.home-module').count()) === 4, String(await page.locator('.home-module').count()));
  check('home hides analysis filter bar', await page.locator('.filterwrap').evaluate((el) => getComputedStyle(el).display === 'none'));
  const homeText = (await page.textContent('#view')) || '';
  check('home introduces 2019—2025, 154 cells and AI counts', homeText.includes('2019—2025') && homeText.includes('154 格') && homeText.includes('31 格 AI 估算'), homeText.slice(0, 180));
  check('home preview uses 6 comparable museums / 2025', homeText.includes('6 家可比馆 2025 单位拨款') && homeText.includes('6 家可比馆 2025 财政') && homeText.includes('65,211'), '');
  await page.click('.home-hero .home-cta [data-nav="overview"]');
  await page.waitForTimeout(800);
  check('home CTA enters overview', (await page.evaluate(() => location.hash)) === '#/overview');

  // ---------- 总览：2025 默认年 ----------
  check('default year is 2025', await page.evaluate(() => window.__platform.state.year === 2025 && window.__platform.META.defaultYear === 2025));
  check('year selector and data nature controls exist', (await page.locator('#yearSelect').count()) === 1 && (await page.locator('.filterbar [data-action="nature"]').count()) === 3 && (await page.locator('.filterbar [data-action="category"]').count()) === 4);
  const hero = await page.textContent('.hero-ask');
  check('overview hero contains 2025 totals and 15.5x range', hero.includes('282,268') && hero.includes('15.5'), hero.replace(/\s+/g, ' ').slice(0, 180));
  const scatterInfo = await page.evaluate(() => {
    const el = document.querySelector('#body_ov_scatter .chart');
    const opt = echarts.getInstanceByDom(el).getOption();
    return { points: opt.series[0].data.length, xMax: opt.xAxis[0].max, yMax: opt.yAxis[0].max };
  });
  check('scatter has 11 museums', scatterInfo.points === 11, JSON.stringify(scatterInfo));
  const kpiOverview = await page.textContent('.kpi-grid');
  check('overview KPI values', kpiOverview.includes('282,268') && kpiOverview.includes('3,814.1') && kpiOverview.includes('74.01'), kpiOverview.replace(/\s+/g, ' ').slice(0, 180));
  check('overview has 11 small-multiple cards', (await page.locator('.sm-cell .sm-toggle').count()) === 11, String(await page.locator('.sm-cell .sm-toggle').count()));
  check('overview has comparable6 trend card', (await page.locator('#body_ov_comparable').count()) === 1);
  const warning = (await page.textContent('.insight.warn')) || '';
  check('overview warning lists AI and one-time', warning.includes('AI 估算 4 馆年') && warning.includes('一次性资金 3 馆'), warning.replace(/\s+/g, ' ').slice(0, 180));

  // ---------- 年份切换 ----------
  await setYear(2024);
  const hash2024 = await page.evaluate(() => location.hash);
  check('year change writes URL and keeps 11 museums', hash2024.includes('year=2024') && (await scopeCount()) === 11, hash2024);
  const hero2024 = await page.textContent('.hero-ask');
  check('2024 hero uses 130,343 and 3,627.3', hero2024.includes('130,343') && (await page.textContent('.kpi-grid')).includes('3,627.3'), hero2024.replace(/\s+/g, ' ').slice(0, 180));
  check('overview title shows 2024 year context', (await page.textContent('.eyebrow')).includes('2024'), await page.textContent('.eyebrow'));
  check('2024 warning has AI 3 and no one-time', ((await page.textContent('.insight.warn')) || '').includes('AI 估算 3 馆年') && !((await page.textContent('.insight.warn')) || '').includes('一次性资金'), '');
  await setYear(2025);
  check('year changes back to 2025', await page.evaluate(() => location.hash) === '#/overview' && (await scopeCount()) === 11);

  // ---------- 数据性质筛选 ----------
  await page.click('[data-action="nature"][data-value="nonAI"]');
  await page.waitForTimeout(650);
  check('nonAI filter reduces 2025 scope to 7', (await page.evaluate(() => location.hash)).includes('nature=nonAI') && (await scopeCount()) === 7, await page.evaluate(() => location.hash));
  await page.click('[data-action="nature"][data-value="ai"]');
  await page.waitForTimeout(650);
  check('AI-only filter reduces 2025 scope to 4', (await page.evaluate(() => location.hash)).includes('nature=ai') && (await scopeCount()) === 4, await page.evaluate(() => location.hash));
  await page.click('[data-action="nature"][data-value="all"]');
  await page.waitForTimeout(650);
  check('nature all restores 11', (await scopeCount()) === 11);

  // ---------- 馆类 6 家可比馆 ----------
  await page.click('[data-action="category"][data-value="comparable6"]');
  await page.waitForTimeout(700);
  check('comparable6 category reduces scope to 6', (await page.evaluate(() => location.hash)).includes('category=comparable6') && (await scopeCount()) === 6, await page.evaluate(() => location.hash));
  const heroComp = await page.textContent('.hero-ask');
  check('comparable6 hero uses 65,211 and 2.4x', heroComp.includes('65,211') && heroComp.includes('2.4'), heroComp.replace(/\s+/g, ' ').slice(0, 180));
  await clearFilters();
  check('clear filters restores all 2025 museums', (await page.evaluate(() => location.hash)) === '#/overview' && (await scopeCount()) === 11, await page.evaluate(() => location.hash));

  // ---------- 剔除一次性资金 ----------
  const excludeBtn = page.locator('[data-action="exclude-onetime"]').first();
  check('exclude-one-time action exists', (await excludeBtn.count()) === 1);
  await excludeBtn.click();
  await page.waitForTimeout(700);
  const exclHash = await page.evaluate(() => location.hash);
  check('exclude one-time leaves 8 museums', (await scopeCount()) === 8 && exclHash.includes('museums=') && !exclHash.includes('henan') && !exclHash.includes('gansu') && !exclHash.includes('neimenggu'), exclHash);
  await clearFilters();
  check('clear restores 11 after excluding one-time', (await scopeCount()) === 11, await page.evaluate(() => location.hash));

  // ---------- 图表单击联动 / 双击详情 ----------
  const pt = await chartPoint('#body_ov_rank .chart', 15, '陕西');
  await page.mouse.move(pt.x, pt.y);
  await page.waitForTimeout(150);
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(700);
  check('chart single click filters to Shaanxi', (await page.evaluate(() => location.hash)).includes('museums=shaanxi'), await page.evaluate(() => location.hash));
  check('scope becomes 1 after chart click', (await scopeCount()) === 1, String(await scopeCount()));
  check('active chip shown', (await page.locator('.active-row .chip').count()) === 1, String(await page.locator('.active-row .chip').count()));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1200);
  check('Esc clears linkage', (await page.evaluate(() => location.hash)) === '#/overview' && (await scopeCount()) === 11, await page.evaluate(() => location.hash));

  const pt2 = await chartPoint('#body_ov_rank .chart', 15, '陕西');
  await page.mouse.move(pt2.x - 100, pt2.y - 40);
  await page.waitForTimeout(150);
  await page.mouse.move(pt2.x, pt2.y);
  await page.waitForTimeout(250);
  await page.mouse.dblclick(pt2.x, pt2.y);
  await page.waitForTimeout(900);
  check('chart double click opens museum detail', (await page.evaluate(() => location.hash)).includes('#/detail') && (await title()).includes('陕西历史博物馆'), await page.evaluate(() => location.hash));

  // ---------- 馆详情 ----------
  const detail = await page.evaluate(() => ({
    cards: document.querySelectorAll('#view .card').length,
    historyRows: document.querySelectorAll('#body_dt_history tbody tr').length,
    qualityRows: document.querySelectorAll('#body_dt_quality tbody tr').length,
    kpi: (document.querySelector('.kpi-grid') || {}).innerText || '',
    text: (document.querySelector('#view') || {}).innerText || ''
  }));
  check('detail has six cards', detail.cards === 6, String(detail.cards));
  check('detail history table has 7 years', detail.historyRows === 7, String(detail.historyRows));
  check('detail quality table includes Shaanxi original estimate', detail.qualityRows === 1, String(detail.qualityRows));
  check('detail KPI shows 2025 values and nature', detail.kpi.includes('2025 观众量') && detail.kpi.includes('521.0') && detail.kpi.includes('17,699'), detail.kpi.replace(/\s+/g, ' ').slice(0, 200));
  check('detail source card carries AI/one-time boundaries', detail.text.includes('AI 估算 31 格') && detail.text.includes('河南、甘肃、内蒙古'), '');
  await setYear(2024);
  const detail2024 = await page.textContent('.kpi-grid');
  check('detail respects year selector (2024)', detail2024.includes('2024 观众量') && detail2024.includes('495.3'), detail2024.replace(/\s+/g, ' ').slice(0, 200));
  await setYear(2025);

  // ---------- M3 年度变化 ----------
  await go('#/m3');
  const m3Text = (await page.textContent('#view')) || '';
  check('M3 has 6-comparable reference card and clean conclusion', (await page.locator('#body_m3_comparable').count()) === 1 && (await page.locator('.conclusion-card').count()) === 1, '');
  check('M3 current scope table has 11 rows', (await page.locator('#body_m3_table tbody tr').count()) === 11, String(await page.locator('#body_m3_table tbody tr').count()));
  check('M3 KPI shows 2025 and 2024→2025 delta', ((await page.textContent('.kpi-grid')) || '').includes('282,268') && ((await page.textContent('.kpi-grid')) || '').includes('151,924.8'), '');
  check('M3 warning is fiscal-only AI + one-time', ((await page.textContent('.insight.warn')) || '').includes('财政 AI 估算 1 馆') && ((await page.textContent('.insight.warn')) || '').includes('一次性资金 3 馆'), '');
  await page.click('.insight [data-action="category"][data-value="comparable6"]');
  await page.waitForTimeout(700);
  check('M3 switches to 6 comparable and hides duplicate card', (await page.evaluate(() => location.hash)).includes('category=comparable6') && (await scopeCount()) === 6 && (await page.locator('#body_m3_comparable').count()) === 0, await page.evaluate(() => location.hash));
  check('M3 comparable KPI uses 65,211 and 3,230.4', ((await page.textContent('.kpi-grid')) || '').includes('65,211') && ((await page.textContent('.kpi-grid')) || '').includes('3,230.4'), '');
  await clearFilters();
  await page.click('[data-action="nature"][data-value="ai"]');
  await page.waitForTimeout(650);
  check('M3 fiscal-only AI filter leaves Inner Mongolia', (await scopeCount()) === 1 && ((await page.textContent('.insight.warn')) || '').includes('财政 AI 估算 1 馆'), String(await scopeCount()));
  await page.click('[data-action="nature"][data-value="nonAI"]');
  await page.waitForTimeout(650);
  check('M3 nonAI fiscal filter leaves 10', (await scopeCount()) === 10 && !((await page.textContent('.insight.warn')) || '').includes('财政 AI 估算'), String(await scopeCount()));
  await clearFilters();
  await go('#/m3');
  await setYear(2024);
  check('M3 2024 uses 130,343 and 11 rows', ((await page.textContent('.kpi-grid')) || '').includes('130,343') && (await page.locator('#body_m3_table tbody tr').count()) === 11, '');
  await setYear(2025);

  // ---------- M4 重分配模拟 ----------
  await go('#/m4');
  check('M4 defaults to w = 1.00', ((await page.textContent('#wReadout')) || '').includes('1.00'));
  check('M4 footnote uses 2025 current scope', ((await page.textContent('#view')) || '').includes('2025 年当前范围 11 馆') && ((await page.textContent('#view')) || '').includes('秦陵') && ((await page.textContent('#view')) || '').includes('河南'), '');
  await page.click('[data-action="w-preset"][data-w="0.5"]');
  await page.waitForTimeout(700);
  check('M4 w preset writes URL and updates readout', (await page.evaluate(() => location.hash)).includes('w=0.50') && ((await page.textContent('#wReadout')) || '').includes('0.50'), await page.evaluate(() => location.hash));
  await page.click('[data-action="w-preset"][data-w="1"]');
  await page.waitForTimeout(700);

  // ---------- 数据说明 ----------
  await go('#/data', 1200);
  const dataText = (await page.textContent('#view')) || '';
  check('data page shows coverage matrices and AI/original/one-time lists', dataText.includes('财政拨款数据性质矩阵') && dataText.includes('观众量数据性质矩阵') && dataText.includes('AI 估算清单（31 格）') && dataText.includes('原有推算清单（6 格）') && dataText.includes('2025 年一次性资金清单（3 馆）'));
  check('data page states 154/154 cells', dataText.includes('154 / 154') && dataText.includes('实测 117') && dataText.includes('AI 估算 31'));
  const dataTables = await page.evaluate(() => Array.from(document.querySelectorAll('#view table')).map((t) => ({
    head: (t.querySelector('thead') || {}).textContent || '',
    rows: t.querySelectorAll('tbody tr').length
  })));
  const aiTable = dataTables.find((t) => t.head.includes('估算方法/依据') && t.rows === 31);
  const originalTable = dataTables.find((t) => t.head.includes('估算方法/依据') && t.rows === 6);
  const oneTimeTable = dataTables.find((t) => t.head.includes('说明') && t.rows === 3);
  const compTable = dataTables.find((t) => t.head.includes('6 家可比馆财政合计(万)') && t.rows === 4);
  check('data page AI/original/one-time/comparable tables have expected rows', !!aiTable && !!originalTable && !!oneTimeTable && !!compTable, JSON.stringify({ aiTable, originalTable, oneTimeTable, compTable }));

  // ---------- 导入对比 ----------
  await go('#/import');
  check('import page hides filter bar and shows 11-museum 2025 baseline', await page.locator('.filterwrap').evaluate((el) => getComputedStyle(el).display === 'none') && ((await page.textContent('#view')) || '').includes('平台 11 馆') && ((await page.textContent('#view')) || '').includes('2025 年'));
  await page.click('[data-action="import-sample"]');
  await page.waitForTimeout(900);
  const imp = await page.evaluate(() => ({
    rows: window.__platform.importState.rows.length,
    platformRows: window.__platform.importState.rows.filter((r) => r.origin === 'platform').length,
    text: (document.querySelector('#view') || {}).innerText || '',
    tableRows: document.querySelectorAll('#body_imp_table tbody tr').length
  }));
  check('import sample parses 3 museums', imp.rows === 3 && imp.text.includes('已导入') && imp.text.includes('3 馆'), JSON.stringify({ rows: imp.rows, text: imp.text.slice(0, 120) }));
  check('import table has 11 platform + 3 imported rows', imp.tableRows === 14 && imp.text.includes('青瓷馆（示例）'), String(imp.tableRows));
  await page.click('[data-action="import-clear"]');
  await page.waitForTimeout(500);
  check('import clear removes imported rows', await page.evaluate(() => window.__platform.importState.rows.length === 0));

  // ---------- 完整报告导出 ----------
  await go('#/overview');
  await clearFilters();
  await page.waitForTimeout(800);
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 120000 }),
    page.click('.nav-export')
  ]);
  const reportPath = await download.path();
  const reportHTML = fs.readFileSync(reportPath, 'utf8');
  check('report cover says 2019—2025 and AI/one-time boundaries', reportHTML.includes('2019—2025') && reportHTML.includes('AI 估算') && reportHTML.includes('一次性资金'), '');
  check('report includes 6-comparable trend and 2025 totals', reportHTML.includes('6 家可比馆财政趋势') && reportHTML.includes('282,268') && reportHTML.includes('65,211'), '');
  check('report embeds charts', (reportHTML.match(/data:image\/(svg\+xml|png)/g) || []).length >= 8, String((reportHTML.match(/data:image\/(svg\+xml|png)/g) || []).length));
  check('report does not carry the old 8-museum fiscal scope', !reportHTML.includes('财政口径 8 馆') && !reportHTML.includes('2024 年财政口径 8'), '');
  fs.writeFileSync(`${shots}/report-latest.html`, reportHTML);

  // ---------- 移动端导航：导出按钮上移 + 菜单左右滚动 ----------
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const mobileErrors = [];
  mobile.on('console', (msg) => { if (msg.type() === 'error') mobileErrors.push('console: ' + msg.text()); });
  mobile.on('pageerror', (e) => mobileErrors.push('pageerror: ' + e.message));
  await mobile.goto(url + '#/home', { waitUntil: 'load' });
  await mobile.waitForTimeout(900);
  const navLayout = await mobile.evaluate(() => {
    const tabs = document.querySelector('.tabs');
    const exp = document.querySelector('.nav-export');
    const prev = document.querySelector('.nav-scroll-prev');
    const next = document.querySelector('.nav-scroll-next');
    const tr = tabs.getBoundingClientRect();
    const er = exp.getBoundingClientRect();
    const overlap = !(er.right <= tr.left || er.left >= tr.right || er.bottom <= tr.top || er.top >= tr.bottom);
    const rows = new Set(Array.from(tabs.querySelectorAll('.tab')).map((t) => Math.round(t.getBoundingClientRect().top))).size;
    return {
      exportAbove: er.bottom <= tr.top + 1,
      overlap,
      rows,
      canScroll: document.querySelector('.navrow').classList.contains('can-scroll'),
      scrollable: tabs.scrollWidth > tabs.clientWidth + 2,
      prevShown: getComputedStyle(prev).display !== 'none',
      nextShown: getComputedStyle(next).display !== 'none',
      pageOverflow: document.documentElement.scrollWidth > window.innerWidth + 1
    };
  });
  check('mobile: export button is above menu and does not overlap tabs', navLayout.exportAbove && !navLayout.overlap, JSON.stringify(navLayout));
  check('mobile: menu stays single-row, scrollable, with left/right controls', navLayout.canScroll && navLayout.scrollable && navLayout.prevShown && navLayout.nextShown && navLayout.rows === 1, JSON.stringify(navLayout));
  const navBefore = await mobile.evaluate(() => Math.round(document.querySelector('.tabs').scrollLeft));
  await mobile.click('.nav-scroll-next');
  await mobile.waitForTimeout(550);
  const navAfterNext = await mobile.evaluate(() => ({ left: Math.round(document.querySelector('.tabs').scrollLeft), prevDisabled: document.querySelector('.nav-scroll-prev').disabled }));
  check('mobile: right arrow scrolls the menu to the right', navAfterNext.left > navBefore + 20 && !navAfterNext.prevDisabled, JSON.stringify({ navBefore, navAfterNext }));
  await mobile.click('.nav-scroll-prev');
  await mobile.waitForTimeout(550);
  const navAfterPrev = await mobile.evaluate(() => Math.round(document.querySelector('.tabs').scrollLeft));
  check('mobile: left arrow scrolls the menu back', navAfterPrev < navAfterNext.left - 20 || navAfterPrev === 0, JSON.stringify({ navAfterNext, navAfterPrev }));
  await mobile.click('.tab[data-nav="data"]');
  await mobile.waitForTimeout(900);
  const navAfterData = await mobile.evaluate(() => {
    const tabs = document.querySelector('.tabs');
    const active = document.querySelector('.tab.active');
    const tr = tabs.getBoundingClientRect();
    const ar = active.getBoundingClientRect();
    return {
      hash: location.hash,
      active: active.textContent.trim(),
      activeVisible: ar.left >= tr.left - 1 && ar.right <= tr.right + 1,
      exportVisible: !!document.querySelector('.nav-export'),
      pageOverflow: document.documentElement.scrollWidth > window.innerWidth + 1
    };
  });
  check('mobile: active menu item remains visible after navigation', navAfterData.hash === '#/data' && navAfterData.activeVisible && navAfterData.exportVisible, JSON.stringify(navAfterData));
  check('mobile: no page horizontal overflow after menu scrolling', !navLayout.pageOverflow && !navAfterData.pageOverflow, JSON.stringify({ navLayout: navLayout.pageOverflow, navAfterData: navAfterData.pageOverflow }));
  await mobile.close();
  for (const err of mobileErrors) errors.push('mobile ' + err);

  check('no console errors', errors.length === 0, errors.join(' | '));
} catch (e) {
  check('TEST SCRIPT ABORTED', false, String(e && e.stack || e).slice(0, 900));
  try { await page.screenshot({ path: `${shots}/failure.png`, fullPage: true }); } catch (e2) { /* noop */ }
}

const failed = checks.filter((c) => !c.ok);
console.log('\n===== SUMMARY =====');
console.log('checks:', checks.length, 'passed:', checks.length - failed.length, 'failed:', failed.length);
if (failed.length) console.log(failed.map((f) => ' - ' + f.name + ' :: ' + f.detail).join('\n'));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
process.exit(failed.length ? 1 : 0);
