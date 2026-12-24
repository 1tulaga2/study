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

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--allow-file-access-from-files']
});
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

async function go(hash, wait = 600) {
  await page.evaluate((h) => { location.hash = h; }, hash);
  await page.waitForTimeout(wait);
}
async function title() { return (await page.textContent('.page-head h2')) || ''; }
async function scopeCount() { return await page.evaluate(() => window.__platform.getScope().length); }
async function chartPoint(selector, value, category) {
  const loc = page.locator(selector);
  await loc.scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  return await page.evaluate(({ selector, value, category }) => {
    const el = document.querySelector(selector);
    const inst = echarts.getInstanceByDom(el);
    const px = inst.convertToPixel({ seriesIndex: 0 }, [value, category]);
    const rect = el.getBoundingClientRect();
    return { x: rect.left + px[0], y: rect.top + px[1], px, rect: { x: rect.left, y: rect.top, w: rect.width, h: rect.height } };
  }, { selector, value, category });
}

try {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1000);

  // ---------- 首页 ----------
  check('default landing is home', (await page.evaluate(() => location.hash)) === '#/home' && (await title()).includes('首页'), (await page.evaluate(() => location.hash)) + ' | ' + (await title()));
  check('home lists four analysis modules', (await page.locator('.home-module').count()) === 4, String(await page.locator('.home-module').count()));
  check('home hides analysis filter bar', await page.locator('.filterwrap').evaluate((el) => getComputedStyle(el).display === 'none'));
  await page.click('.home-hero .home-cta [data-nav="overview"]');
  await page.waitForTimeout(700);

  // ---------- 初始总览 ----------
  check('home CTA enters overview', (await page.evaluate(() => location.hash)) === '#/overview');
  check('overview hero contains 6.1', (await page.textContent('.hero-ask')).includes('6.1'));
  const scatterInfo = await page.evaluate(() => {
    const el = document.querySelector('#body_ov_scatter .chart');
    const inst = echarts.getInstanceByDom(el);
    const opt = inst.getOption();
    return { points: opt.series[0].data.length, xMax: opt.xAxis[0].max, yMax: opt.yAxis[0].max };
  });
  check('scatter has 9 points', scatterInfo.points === 9, JSON.stringify(scatterInfo));
  check('scatter x-axis covers 500', scatterInfo.xMax >= 500, JSON.stringify(scatterInfo));
  check('overview KPI values', (await page.textContent('.kpi-grid')).includes('4,500') && (await page.textContent('.kpi-grid')).includes('2,272.7') && (await page.textContent('.kpi-grid')).includes('1.98'));

  // ---------- 小倍数单馆折叠 ----------
  const smBtnCount = await page.locator('.sm-cell .sm-toggle').count();
  check('overview has 9 per-museum collapse buttons', smBtnCount === 9, String(smBtnCount));
  await page.click('.sm-cell[data-mid="qinghai"] .sm-toggle');
  await page.waitForTimeout(350);
  const smAfterOne = await page.evaluate(() => ({
    collapsed: [...document.querySelectorAll('#body_ov_sm .sm-cell.collapsed')].map((c) => c.dataset.mid),
    qhDisplay: getComputedStyle(document.querySelector('#smc_qinghai')).display,
    canvases: document.querySelectorAll('#view canvas').length,
    btn: document.querySelector('.sm-cell[data-mid="qinghai"] .sm-toggle').textContent.trim(),
    cardCollapsed: !!document.querySelector('#view .card.collapsed')
  }));
  check('single Qinghai card collapses independently', smAfterOne.collapsed.length === 1 && smAfterOne.collapsed[0] === 'qinghai' && smAfterOne.qhDisplay === 'none' && smAfterOne.canvases === 11 && smAfterOne.btn === '展开' && !smAfterOne.cardCollapsed, JSON.stringify(smAfterOne));
  await page.click('.sm-cell[data-mid="ningxia"] .sm-toggle');
  await page.waitForTimeout(350);
  const smAfterTwo = await page.evaluate(() => ({
    collapsed: [...document.querySelectorAll('#body_ov_sm .sm-cell.collapsed')].map((c) => c.dataset.mid),
    canvases: document.querySelectorAll('#view canvas').length
  }));
  check('Ningxia collapses while Qinghai stays collapsed', smAfterTwo.collapsed.length === 2 && smAfterTwo.collapsed.includes('qinghai') && smAfterTwo.collapsed.includes('ningxia') && smAfterTwo.canvases === 10, JSON.stringify(smAfterTwo));
  await page.click('.sm-cell[data-mid="qinghai"] .sm-toggle');
  await page.click('.sm-cell[data-mid="ningxia"] .sm-toggle');
  await page.waitForTimeout(450);
  const smRestored = await page.evaluate(() => ({
    collapsed: document.querySelectorAll('#body_ov_sm .sm-cell.collapsed').length,
    canvases: document.querySelectorAll('#view canvas').length,
    btn: document.querySelector('.sm-cell[data-mid="qinghai"] .sm-toggle').textContent.trim()
  }));
  check('per-museum cards expand again', smRestored.collapsed === 0 && smRestored.canvases === 12 && smRestored.btn === '收起', JSON.stringify(smRestored));

  // ---------- 图表单击联动（排名条 · 陕西）----------
  const pt = await chartPoint('#body_ov_rank .chart', 1.0099, '陕西');
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(500);
  check('chart single click filters to Shaanxi', (await page.evaluate(() => location.hash)).includes('museums=shaanxi'), await page.evaluate(() => location.hash));
  check('scope becomes 1 after chart click', (await scopeCount()) === 1, String(await scopeCount()));
  check('active chip shown', (await page.locator('.active-row .chip').count()) === 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
  check('Esc clears linkage', (await page.evaluate(() => location.hash)) === '#/overview' && (await scopeCount()) === 9, await page.evaluate(() => location.hash));

  // ---------- 图表双击进详情 ----------
  const pt2 = await chartPoint('#body_ov_rank .chart', 1.0099, '陕西');
  await page.mouse.move(pt2.x - 120, pt2.y - 60);
  await page.waitForTimeout(200);
  await page.mouse.move(pt2.x, pt2.y);
  await page.waitForTimeout(300);
  await page.mouse.dblclick(pt2.x, pt2.y);
  await page.waitForTimeout(900);
  check('double click chart opens detail', (await page.evaluate(() => location.hash)).startsWith('#/detail?m=shaanxi'), await page.evaluate(() => location.hash));
  check('detail title is Shaanxi museum', (await title()).includes('陕西历史博物馆'), await title());
  await page.click('[data-action="back"]');
  await page.waitForTimeout(600);
  check('back returns to overview', (await page.evaluate(() => location.hash)) === '#/overview', await page.evaluate(() => location.hash));

  // ---------- tooltip 内链接 ----------
  try {
    const pt3 = await chartPoint('#body_ov_rank .chart', 1.0099, '陕西');
    await page.mouse.move(pt3.x, pt3.y);
    await page.waitForTimeout(500);
    const tlink = page.locator('[data-detail-link]').first();
    const n = await tlink.count();
    check('tooltip renders detail link', n > 0, 'count=' + n);
    if (n > 0) {
      await tlink.click({ timeout: 2500 });
      await page.waitForTimeout(600);
      check('tooltip link opens detail with filters kept', (await page.evaluate(() => location.hash)).includes('m=shaanxi'), await page.evaluate(() => location.hash));
      await page.click('[data-action="back"]');
      await page.waitForTimeout(500);
    }
  } catch (e) {
    check('tooltip link test', false, String(e).slice(0, 200));
  }

  // ---------- 区域下钻 / 上钻 ----------
  await go('#/overview');
  const rp = await chartPoint('#body_ov_region .chart', 1338.2, '西部梯队');
  await page.mouse.click(rp.x, rp.y);
  await page.waitForTimeout(600);
  check('region click drills into west', (await page.evaluate(() => location.hash)).includes('drill=west'), await page.evaluate(() => location.hash));
  check('drill shows breadcrumb + 6 museums', (await page.locator('.drill-bar').count()) > 0 && (await page.evaluate(() => window.__platform.state.drill)) === 'west');
  const drillBars = await page.evaluate(() => {
    const el = document.querySelector('#regionChart');
    const inst = echarts.getInstanceByDom(el);
    return inst.getOption().series[0].data.length;
  });
  check('drill chart has 6 museum bars', drillBars === 6, String(drillBars));
  await page.click('[data-action="drill-up"]');
  await page.waitForTimeout(500);
  check('drill up restores regions', !(await page.evaluate(() => location.hash)).includes('drill=') && (await page.evaluate(() => window.__platform.state.drill)) === null);

  // ---------- 博物馆多选 / 搜索 ----------
  await page.click('.ms-btn');
  await page.waitForTimeout(200);
  check('museum menu opens', await page.locator('.ms-menu').isVisible());
  await page.locator('.ms-opt input[value="qinghai"]').uncheck();
  await page.waitForTimeout(500);
  check('unchecking Qinghai leaves 8 museums', (await scopeCount()) === 8, 'scope=' + (await scopeCount()));
  check('URL records museums', (await page.evaluate(() => location.hash)).includes('museums='), await page.evaluate(() => location.hash));
  await page.click('[data-action="ms-reset"]');
  await page.waitForTimeout(500);
  check('ms reset restores all 9', (await scopeCount()) === 9, 'scope=' + (await scopeCount()));
  await page.fill('#msSearch', '宁夏');
  await page.waitForTimeout(200);
  const visibleOpts = await page.locator('.ms-opt:visible').count();
  check('menu search filters to 1', visibleOpts === 1, String(visibleOpts));
  await page.fill('#msSearch', '');
  await page.click('[data-action="ms-done"]');
  await page.waitForTimeout(200);
  check('menu closes', (await page.locator('.ms-menu').count()) === 0);

  // ---------- 区域 / 档次筛选与清除 ----------
  await page.click('[data-action="region"][data-value="west"]');
  await page.waitForTimeout(450);
  check('region filter west = 6', (await scopeCount()) === 6, 'scope=' + (await scopeCount()));
  await page.click('[data-action="tier"][data-value="central60"]');
  await page.waitForTimeout(450);
  check('conflicting region+tier yields empty state', (await scopeCount()) === 0 && (await page.locator('.empty-state').count()) > 0, 'scope=' + (await scopeCount()) + ' h=' + (await page.evaluate(() => location.hash)));
  await page.locator('.empty-state [data-action="clear-filters"]').click();
  await page.waitForTimeout(500);
  check('clear filters from empty state restores 9', (await scopeCount()) === 9 && (await page.evaluate(() => location.hash)) === '#/overview', await page.evaluate(() => location.hash));
  await page.click('[data-action="tier"][data-value="central60"]');
  await page.waitForTimeout(450);
  check('tier filter central60 = 2', (await scopeCount()) === 2, 'scope=' + (await scopeCount()));
  const kpiT = await page.textContent('.kpi-grid');
  check('KPI recomputed for filtered scope', kpiT.includes('1,000') && kpiT.includes('633.3'), kpiT.slice(0, 120));
  await page.click('[data-action="clear-filters"]');
  await page.waitForTimeout(450);

  // ---------- 页面渲染（全部 7 页）----------
  const pages = [
    ['#/m1', '单位补助排名'], ['#/m2', '份额偏离'], ['#/m3', '分担结构'], ['#/m4', '重分配模拟'],
    ['#/import', '导入对比'], ['#/detail?m=shaanxi', '陕西历史博物馆'], ['#/data', '数据说明'], ['#/overview', '总览']
  ];
  for (const [h, t] of pages) {
    await go(h, 650);
    const info = await page.evaluate(() => ({
      canvases: document.querySelectorAll('#view canvas').length,
      scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth
    }));
    check('page ' + h + ' title', (await title()).includes(t), await title());
    check('page ' + h + ' renders', info.canvases > 0 || h === '#/data' || h === '#/import', JSON.stringify(info));
    check('page ' + h + ' no horizontal overflow', info.scrollW <= info.innerW + 1, JSON.stringify(info));
  }

  // ---------- M1 表格排序、导出、抽屉、放大 ----------
  await go('#/m1');
  const rankCmp = await page.evaluate(() => {
    const el = document.querySelector('#body_m1_rankcmp .chart');
    if (!el) return { missing: true };
    const opt = echarts.getInstanceByDom(el).getOption();
    const v = opt.series.find((s) => s.name === '观众量排名');
    const u = opt.series.find((s) => s.name === '单位补助排名');
    return {
      names: opt.series.map((s) => s.name),
      vType: v && v.type, uType: u && u.type,
      vCount: v && v.data.length, uCount: u && u.data.length,
      vFirst: v && v.data[0].value, uFirst: u && u.data[0].value,
      xMin: opt.xAxis[0].min, xMax: opt.xAxis[0].max,
      legend: opt.legend[0].data
    };
  });
  check('M1 rank comparison is a dumbbell chart', rankCmp.names.includes('连接线') && rankCmp.vType === 'scatter' && rankCmp.uType === 'scatter' && rankCmp.vCount === 9 && rankCmp.uCount === 9 && rankCmp.xMin === 0 && rankCmp.xMax === 10, JSON.stringify(rankCmp));
  check('M1 rank comparison plots reversed ranks', rankCmp.vFirst && rankCmp.vFirst[0] === 1 && rankCmp.uFirst && rankCmp.uFirst[0] === 9 && rankCmp.legend.join(',') === '观众量排名,单位补助排名', JSON.stringify(rankCmp));
  await page.click('[data-action="sort"][data-table="m1_table"][data-key="unitSubsidy"]');
  await page.waitForTimeout(300);
  check('sort unitSubsidy desc first row = Qinghai', (await page.textContent('#body_m1_table tbody tr:first-child .museum-link')) === '青海省博物馆');
  await page.click('[data-action="sort"][data-table="m1_table"][data-key="unitSubsidy"]');
  await page.waitForTimeout(300);
  check('sort unitSubsidy asc first row = Shaanxi', (await page.textContent('#body_m1_table tbody tr:first-child .museum-link')) === '陕西历史博物馆');

  // 查看数据抽屉
  await page.click('[data-tool="data"][data-card="m1_table"]');
  await page.waitForTimeout(300);
  check('data drawer opens', await page.locator('.drawer').isVisible());
  const drawerRows = await page.locator('#drawerBody tbody tr').count();
  check('drawer has 9 rows', drawerRows === 9, String(drawerRows));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('Esc closes drawer', (await page.locator('#overlay-root .overlay').count()) === 0);

  // 放大
  await page.click('[data-tool="zoom"][data-card="m1_rank"]');
  await page.waitForTimeout(500);
  check('zoom modal opens with chart', (await page.locator('.modal').isVisible()) && (await page.locator('.modal canvas').count()) >= 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('Esc closes modal', (await page.locator('#overlay-root .overlay').count()) === 0);

  // 导出
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 5000 }),
    page.click('[data-tool="export"][data-card="m1_table"]')
  ]);
  const dlPath = await download.path();
  const csvBuf = fs.readFileSync(dlPath);
  const csvText = csvBuf.toString('utf8');
  check('export filename m1_table.csv', download.suggestedFilename() === '实验四_m1_table.csv', download.suggestedFilename());
  check('export is UTF-8 BOM CSV with data', csvBuf[0] === 0xEF && csvBuf[1] === 0xBB && csvBuf[2] === 0xBF && csvText.includes('陕西历史博物馆') && csvText.includes('观众量排名'));

  // ---------- 表格跳转馆详情并返回 ----------
  await go('#/m1?region=west');
  check('M1 west scope 6', (await scopeCount()) === 6);
  const firstMuseum = await page.textContent('#body_m1_table tbody tr:first-child .museum-link');
  await page.click('#body_m1_table tbody tr:first-child .museum-link');
  await page.waitForTimeout(550);
  const detailHash = await page.evaluate(() => location.hash);
  check('table museum link opens detail', detailHash.startsWith('#/detail?') && detailHash.includes('m=') && detailHash.includes('region=west'), detailHash);
  check('detail opened correct museum', (await title()) === firstMuseum, (await title()) + ' vs ' + firstMuseum);
  await page.click('[data-action="back"]');
  await page.waitForTimeout(550);
  check('detail back keeps filters', (await page.evaluate(() => location.hash)) === '#/m1?region=west' && (await scopeCount()) === 6, await page.evaluate(() => location.hash));
  await page.click('[data-action="clear-filters"]');
  await page.waitForTimeout(400);

  // ---------- 馆详情：切换、上一馆 / 下一馆 ----------
  await go('#/detail?m=shaanxi');
  await page.selectOption('#detailSelect', 'qinghai');
  await page.waitForTimeout(500);
  check('detail select switches museum', (await title()).includes('青海省博物馆'), await title());
  const beforeStep = await title();
  await page.click('[data-action="detail-step"][data-step="1"]');
  await page.waitForTimeout(500);
  check('detail step changes museum', (await title()) !== beforeStep, await title());

  // ---------- M4 滑杆 / URL ----------
  await go('#/m4');
  check('M4 default w=1', (await page.inputValue('#wSlider')) === '1' && (await page.textContent('#wReadout')) === '1.00');
  const kpiM4 = await page.textContent('#simKpis');
  check('M4 w=1 key values', kpiM4.includes('+480.3') && kpiM4.includes('−338.8') && kpiM4.includes('4 增 · 4 减 · 1 平'), kpiM4.replace(/\s+/g, ' ').slice(0, 220));
  const tableM4 = await page.textContent('#body_m4_table');
  check('M4 table total row keeps 4,500', (await page.locator('#body_m4_table tfoot .total-row').count()) === 1 && tableM4.includes('4,500'));
  await page.evaluate(() => {
    const s = document.getElementById('wSlider');
    s.value = '0';
    s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(400);
  check('slider w=0 readout/URL', (await page.textContent('#wReadout')) === '0.00' && (await page.evaluate(() => location.hash)).includes('w=0.00'), await page.evaluate(() => location.hash));
  check('w=0 shows empty states', (await page.locator('#body_m4_delta .empty-state').count()) === 1 && (await page.locator('#body_m4_rank .empty-state').count()) === 1);
  check('w=0 KPI 9 flat', (await page.textContent('#simKpis')).includes('0 增 · 0 减 · 9 平'), (await page.textContent('#simKpis')).replace(/\s+/g, ' ').slice(0, 160));
  await page.evaluate(() => {
    const s = document.getElementById('wSlider');
    s.value = '0.5';
    s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(450);
  check('slider w=0.5 charts return', (await page.locator('#body_m4_delta canvas').count()) === 1 && (await page.locator('#body_m4_rank canvas').count()) === 1);
  check('slider w=0.5 URL', (await page.evaluate(() => location.hash)).includes('w=0.50'), await page.evaluate(() => location.hash));
  const delta05 = await page.evaluate(() => {
    const r = window.__platform.computeScope(window.__platform.getScope(), 0.5).rows.filter((x) => x.id === 'shaanxi')[0];
    return r.delta;
  });
  check('w=0.5 Shaanxi delta = +240.2', Math.abs(delta05 - 240.15485) < 0.02, String(delta05));
  await page.click('[data-action="w-preset"][data-w="1"]');
  await page.waitForTimeout(500);
  check('preset w=1 restores default', (await page.inputValue('#wSlider')) === '1' && (await page.textContent('#wReadout')) === '1.00' && (await page.evaluate(() => location.hash)) === '#/m4', await page.evaluate(() => location.hash));

  // ---------- URL 刷新/直达 ----------
  await go('#/m4?w=0.35');
  await page.waitForTimeout(300);
  check('direct URL w=0.35', (await page.inputValue('#wSlider')) === '0.35' && (await page.textContent('#wReadout')) === '0.35');
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  check('reload keeps w=0.35', (await page.inputValue('#wSlider')) === '0.35' && (await page.textContent('#wReadout')) === '0.35', await page.evaluate(() => location.hash));

  // ---------- 数据说明 ----------
  await go('#/data');
  const dataText = await page.textContent('#view');
  check('data page 48 PASS mention', dataText.includes('48 项全部 PASS'));
  check('data page 9 doc cards', (await page.locator('#view .doc-card').count()) === 9, String(await page.locator('#view .doc-card').count()));
  check('data page known risks', dataText.includes('已知偏差与风险') && dataText.includes('宁夏') && dataText.includes('陕西 w=1'));

  // ---------- 导入对比 ----------
  await go('#/import');
  check('import page opens', (await title()).includes('导入对比'), await title());
  check('import page hides filter bar', await page.locator('.filterwrap').evaluate((el) => getComputedStyle(el).display === 'none'));
  check('import page starts with empty state', (await page.locator('.import-empty').count()) === 1 && (await page.locator('#importDrop').count()) === 1);
  await page.click('[data-action="import-sample"]');
  await page.waitForTimeout(900);
  const imp1 = await page.evaluate(() => ({
    rows: window.__platform.importState.rows.map((r) => ({ name: r.name, origin: r.origin, unit: r.unitSubsidy, visitors: r.visitors, subsidy: r.subsidy })),
    hasData: window.__platform.importState.hasData,
    platformScope: window.__platform.getScope().length,
    canvases: document.querySelectorAll('#view canvas').length,
    tableRows: document.querySelectorAll('#body_imp_table tbody tr').length
  }));
  check('sample import parses 3 museums', imp1.rows.length === 3 && imp1.hasData, JSON.stringify(imp1.rows));
  check('sample import preserves subsidy origins', imp1.rows[0].origin === 'user' && imp1.rows[1].origin === 'unit' && imp1.rows[2].origin === 'estimate', JSON.stringify(imp1.rows));
  check('sample computed unit subsidies', Math.abs(imp1.rows[0].unit - 500 / 120) < 0.01 && Math.abs(imp1.rows[1].unit - 5) < 0.001 && Math.abs(imp1.rows[2].unit - 500 / 210) < 0.01, JSON.stringify(imp1.rows.map((r) => r.unit)));
  check('import comparison table has 12 rows', imp1.tableRows === 12, String(imp1.tableRows));
  check('import charts render', imp1.canvases >= 2, String(imp1.canvases));
  check('import does not change platform scope', imp1.platformScope === 9, String(imp1.platformScope));
  const scatterSeries = await page.evaluate(() => {
    const el = document.querySelector('#body_imp_scatter .chart');
    const inst = echarts.getInstanceByDom(el);
    const opt = inst.getOption();
    return { series: opt.series.length, counts: opt.series.map((s) => s.data.length), legend: opt.legend[0].data };
  });
  check('import scatter compares platform and imported', scatterSeries.series === 3 && scatterSeries.counts.join(',') === '9,2,1' && scatterSeries.legend.includes('导入·按500万估算'), JSON.stringify(scatterSeries));
  await page.screenshot({ path: `${shots}/import_sample_1440.png`, fullPage: true });
  await page.fill('#importText', '博物馆名称,省份,观众量(万人次),补助金额(万元)\n测试馆甲,测试省,100,300\n测试馆乙,测试省,50,\n');
  await page.click('[data-action="import-parse"]');
  await page.waitForTimeout(700);
  const imp2 = await page.evaluate(() => ({ rows: window.__platform.importState.rows.map((r) => ({ name: r.name, origin: r.origin, unit: r.unitSubsidy })), errors: window.__platform.importState.errors }));
  check('pasted CSV re-imports 2 museums', imp2.rows.length === 2 && imp2.rows[0].name === '测试馆甲' && imp2.rows[1].origin === 'estimate', JSON.stringify(imp2));
  check('pasted CSV computes unit subsidy and default 500', Math.abs(imp2.rows[0].unit - 3) < 0.001 && Math.abs(imp2.rows[1].unit - 10) < 0.001, JSON.stringify(imp2.rows.map((r) => r.unit)));
  await page.click('[data-action="import-clear"]');
  await page.waitForTimeout(500);
  check('clear import restores empty state', (await page.evaluate(() => window.__platform.importState.hasData)) === false && (await page.locator('.import-empty').count()) === 1);
  await page.setInputFiles('#importFile', { name: '导入测试.csv', mimeType: 'text/csv', buffer: Buffer.from('\ufeff博物馆名称,省份,观众量(万人次),补助金额(万元)\n文件导入馆,测试省,200,400\n', 'utf8') });
  await page.waitForTimeout(700);
  const imp3 = await page.evaluate(() => ({ rows: window.__platform.importState.rows.map((r) => ({ name: r.name, unit: r.unitSubsidy })), fileName: window.__platform.importState.fileName }));
  check('CSV file upload imports museum', imp3.rows.length === 1 && imp3.rows[0].name === '文件导入馆' && Math.abs(imp3.rows[0].unit - 2) < 0.001 && imp3.fileName === '导入测试.csv', JSON.stringify(imp3));
  await page.click('[data-action="import-clear"]');
  await page.waitForTimeout(400);
  check('SheetJS Excel parser upgraded to 0.20.3', await page.evaluate(() => !!(window.XLSX && window.XLSX.version === '0.20.3')));
  const xlsxPath = fileURLToPath(new URL('../../docs/导入测试数据_虚构博物馆.xlsx', import.meta.url));
  await page.setInputFiles('#importFile', xlsxPath);
  await page.waitForTimeout(1000);
  const imp4 = await page.evaluate(() => {
    const st = window.__platform.importState;
    const origins = {};
    st.rows.forEach((r) => { origins[r.origin] = (origins[r.origin] || 0) + 1; });
    return { rows: st.rows.length, errors: st.errors.length, warnings: st.warnings.length, origins, fileName: st.fileName, units: st.rows.map((r) => +r.unitSubsidy.toFixed(4)), tableRows: document.querySelectorAll('#body_imp_table tbody tr').length };
  });
  check('Excel upload parses 10 test museums', imp4.rows === 10 && imp4.errors === 0 && imp4.warnings === 3 && imp4.origins.user === 7 && imp4.origins.unit === 2 && imp4.origins.estimate === 1 && imp4.fileName.endsWith('.xlsx'), JSON.stringify(imp4));
  check('Excel upload matches CSV results', imp4.tableRows === 19 && imp4.units[0] === 8.3333 && imp4.units[5] === 1.5625, JSON.stringify(imp4));
  await page.click('[data-action="import-clear"]');
  await page.waitForTimeout(400);

  // ---------- 折线样式自定义 ----------
  await go('#/overview', 800);
  check('overview small multiples has style tool', (await page.locator('[data-tool="lineStyle"][data-card="ov_sm"]').count()) === 1);
  await page.click('[data-tool="lineStyle"][data-card="ov_sm"]');
  await page.waitForTimeout(500);
  const stylePanel = await page.evaluate(() => ({
    overlay: !!document.querySelector('.overlay'),
    preview: !!document.querySelector('#stylePreview canvas'),
    controls: ['styleColor', 'styleType', 'styleWidth', 'styleSmooth', 'styleSymbol', 'styleReset'].every((id) => !!document.getElementById(id)),
    mode: document.querySelector('[data-style-mode].active') && document.querySelector('[data-style-mode].active').getAttribute('data-style-mode')
  }));
  check('line style panel opens with live preview', stylePanel.overlay && stylePanel.preview && stylePanel.controls && stylePanel.mode === 'region', JSON.stringify(stylePanel));
  await page.click('[data-style-color="#7c3aed"]');
  await page.waitForTimeout(400);
  await page.selectOption('#styleType', 'dashed');
  await page.waitForTimeout(400);
  await page.evaluate(() => { const el = document.getElementById('styleWidth'); el.value = '3'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(400);
  await page.uncheck('#styleSmooth');
  await page.waitForTimeout(400);
  await page.selectOption('#styleSymbol', 'diamond');
  await page.waitForTimeout(600);
  const customLine = await page.evaluate(() => {
    const opt = echarts.getInstanceByDom(document.querySelector('#smc_qinghai')).getOption();
    const s = opt.series[0];
    return { style: Object.assign({}, window.__platform.lineStyle), color: s.lineStyle.color, type: s.lineStyle.type, width: s.lineStyle.width, smooth: s.smooth, symbol: s.data[0].symbol, saved: JSON.parse(localStorage.getItem('exp4_line_style_v1') || '{}') };
  });
  check('custom line color and style apply live', customLine.style.colorMode === 'custom' && customLine.style.color === '#7c3aed' && customLine.color === '#7c3aed' && customLine.type === 'dashed' && customLine.width === 3 && customLine.smooth === 0 && customLine.symbol === 'diamond', JSON.stringify(customLine));
  check('line style persisted to localStorage', customLine.saved.color === '#7c3aed' && customLine.saved.type === 'dashed' && customLine.saved.width === 3, JSON.stringify(customLine.saved));
  await page.screenshot({ path: `${shots}/line_style_drawer_1440.png`, fullPage: false });
  await page.click('.style-actions [data-action="close-overlay"]');
  await page.waitForTimeout(300);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1000);
  await go('#/overview', 800);
  const afterReload = await page.evaluate(() => {
    const opt = echarts.getInstanceByDom(document.querySelector('#smc_qinghai')).getOption();
    const s = opt.series[0];
    return { color: s.lineStyle.color, type: s.lineStyle.type, width: s.lineStyle.width };
  });
  check('line style persists after reload', afterReload.color === '#7c3aed' && afterReload.type === 'dashed' && afterReload.width === 3, JSON.stringify(afterReload));
  await page.screenshot({ path: `${shots}/line_style_custom_1440.png`, fullPage: true });
  await go('#/detail?m=qinghai', 800);
  check('detail trend has style tool', (await page.locator('[data-tool="lineStyle"][data-card="dt_trend"]').count()) === 1);
  const trendCustom = await page.evaluate(() => {
    const opt = echarts.getInstanceByDom(document.querySelector('#body_dt_trend .chart')).getOption();
    const s = opt.series[0];
    return { color: s.lineStyle.color, type: s.lineStyle.type, width: s.lineStyle.width, smooth: s.smooth, symbol: s.symbol };
  });
  check('detail trend uses custom style', trendCustom.color === '#7c3aed' && trendCustom.type === 'dashed' && trendCustom.width === 3 && trendCustom.smooth === 0 && trendCustom.symbol === 'diamond', JSON.stringify(trendCustom));
  await page.click('[data-tool="lineStyle"][data-card="dt_trend"]');
  await page.waitForTimeout(500);
  await page.click('#styleReset');
  await page.waitForTimeout(800);
  await page.click('.style-actions [data-action="close-overlay"]');
  await page.waitForTimeout(300);
  const trendReset = await page.evaluate(() => {
    const opt = echarts.getInstanceByDom(document.querySelector('#body_dt_trend .chart')).getOption();
    const s = opt.series[0];
    return { color: s.lineStyle.color, type: s.lineStyle.type, width: s.lineStyle.width, smooth: s.smooth };
  });
  check('reset restores default region style', trendReset.color === '#2563eb' && trendReset.type === 'solid' && trendReset.width === 2.2 && trendReset.smooth === 0.25, JSON.stringify(trendReset));

  // ---------- 一键导出完整报告 ----------
  async function downloadReport() {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 30000 }),
      page.click('[data-action="export-report"]')
    ]);
    const reportPath = await download.path();
    return { name: download.suggestedFilename(), html: fs.readFileSync(reportPath, 'utf8') };
  }
  await go('#/overview', 800);
  check('report export button exists', (await page.locator('[data-action="export-report"]').count()) === 1);
  const fullReport = await downloadReport();
  check('full report downloads as standalone HTML', /^实验四_完整分析报告_\d{8}_\d{4}\.html$/.test(fullReport.name) && fullReport.html.startsWith('<!doctype html>') && fullReport.html.length > 150000, JSON.stringify({ name: fullReport.name, bytes: fullReport.html.length }));
  const fullSvgCount = (fullReport.html.match(/data:image\/svg\+xml/g) || []).length;
  check('full report is self-contained with embedded charts', fullSvgCount >= 18 && !/<script[^>]+src=/.test(fullReport.html) && !/<link[^>]+href=/.test(fullReport.html) && /window\.print\(\)/.test(fullReport.html), JSON.stringify({ svg: fullSvgCount }));
  check('full report covers all analysis sections', ['sec-01', 'sec-02', 'sec-03', 'sec-04', 'sec-05', 'sec-07'].every((id) => fullReport.html.includes('id="' + id + '"')) && fullReport.html.includes('核心发现') && fullReport.html.includes('数据口径、来源与使用边界') && fullReport.html.includes('观众量排名 — 单位补助排名'), 'missing section');
  await go('#/m4?region=west&w=0.5', 900);
  const filteredReport = await downloadReport();
  check('report follows filter scope and w', filteredReport.html.includes('6 / 9 馆') && filteredReport.html.includes('区域：<b>西部</b>') && filteredReport.html.includes('重分配模拟（w = 0.50）') && filteredReport.html.includes('陕西历史博物馆') && !filteredReport.html.includes('山东博物院'), JSON.stringify({ name: filteredReport.name }));
  await go('#/import', 700);
  await page.click('[data-action="import-sample"]');
  await page.waitForTimeout(900);
  const importReport = await downloadReport();
  const importSvgCount = (importReport.html.match(/data:image\/svg\+xml/g) || []).length;
  check('report includes imported comparison when present', importReport.html.includes('id="sec-06"') && importReport.html.includes('导入数据对比') && importReport.html.includes('青瓷馆（示例）') && importSvgCount >= 20, JSON.stringify({ svg: importSvgCount }));
  await page.click('[data-action="import-clear"]');
  await page.waitForTimeout(500);

  // ---------- 响应式：每个页面每个宽度无横向溢出 ----------
  const widths = [1440, 1280, 1024, 768, 375];
  const routes = ['#/home', '#/overview', '#/m1', '#/m2', '#/m3', '#/m4', '#/import', '#/detail?m=shaanxi', '#/data'];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    for (const r of routes) {
      await go(r, 500);
      const info = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth, iw: window.innerWidth,
        sh: document.documentElement.scrollHeight,
        bodySw: document.body.scrollWidth
      }));
      check('no overflow @' + width + ' ' + r, info.sw <= info.iw + 1 && info.bodySw <= info.iw + 1, JSON.stringify(info));
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [name, r] of [['home', '#/home'], ['overview', '#/overview'], ['m4', '#/m4'], ['import', '#/import'], ['detail', '#/detail?m=shaanxi'], ['data', '#/data']]) {
    await go(r, 700);
    await page.screenshot({ path: `${shots}/${name}_390.png`, fullPage: true });
  }

  check('no console errors', errors.length === 0, errors.join(' | '));
} catch (e) {
  check('TEST SCRIPT ABORTED', false, String(e && e.stack || e).slice(0, 600));
  try { await page.screenshot({ path: `${shots}/failure.png`, fullPage: true }); } catch (e2) { /* noop */ }
}

const failed = checks.filter((c) => !c.ok);
console.log('\n===== SUMMARY =====');
console.log('checks:', checks.length, 'passed:', checks.length - failed.length, 'failed:', failed.length);
if (failed.length) console.log(failed.map((f) => ' - ' + f.name + ' :: ' + f.detail).join('\n'));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
process.exit(failed.length ? 1 : 0);
