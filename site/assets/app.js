/* 实验四 · 黄河九省省级馆免费开放补助分析平台
 * 纯静态、无外部依赖（ECharts 5.5.1 本地文件），file:// 可直接打开。
 * 页面：总览 / M1 单位补助排名 / M2 份额偏离 / M3 分担结构 / M4 重分配模拟 / 馆详情 / 数据说明
 */
(function () {
  'use strict';

  var D = window.__MUSEUM_DATA__;
  var root = document.getElementById('app');
  var overlayRoot = document.getElementById('overlay-root');
  if (!D || !window.echarts) {
    if (root) {
      root.innerHTML = '<div class="fatal"><h1>平台资源不完整</h1><p>缺少 data.js 或本地 ECharts 文件，请确认 site/assets 与 site/data 目录完整。</p></div>';
    }
    return;
  }

  var M = D.museums;
  var META = D.meta;
  var SOURCES = D.sources || [];
  var byId = {};
  M.forEach(function (m) { byId[m.id] = m; });

  var FONT = "'Microsoft YaHei','PingFang SC','Noto Sans SC','Segoe UI',sans-serif";
  var BUILD_LABEL = '构建 2026-12-24 · Excel 0.20.3';
  var REGION_META = {
    west: { label: '西部', color: '#2563eb', ink: '#1d4ed8', soft: '#eff6ff' },
    central: { label: '中部', color: '#14b8a6', ink: '#0f766e', soft: '#f0fdfa' },
    east: { label: '东部', color: '#f59e0b', ink: '#b45309', soft: '#fffbeb' }
  };
  var CHART_PALETTE = ['#2563eb', '#0d9488', '#f59e0b', '#ef4444', '#7c3aed', '#db2777', '#0891b2', '#84cc16', '#f97316', '#6366f1'];
  var REF_COLOR = '#e11d48';
  var REF_TEXT = '#be123c';
  var IMPORT_COLOR = '#7c3aed';
  var IMPORT_TEXT = '#6d28d9';
  var TIER_OPTIONS = [
    { key: 'all', label: '全部', title: '全部分担档次' },
    { key: 'west80', label: '80% · 20%', title: '西部 80/20（中央 400 万 · 地方 100 万）' },
    { key: 'central60', label: '60% · 40%', title: '中部 60/40（中央 300 万 · 地方 200 万）' },
    { key: 'east50', label: '50% · 50%', title: '东部 50/50（中央 250 万 · 地方 250 万）' }
  ];
  var MUSEUM_COLORS = {
    qinghai: '#2563eb', ningxia: '#0891b2', sichuan: '#7c3aed', neimenggu: '#0d9488',
    gansu: '#65a30d', shandong: '#f59e0b', henan: '#ea580c', shanxi: '#db2777', shaanxi: '#e11d48'
  };
  var MUSEUM_LABEL_COLORS = {
    qinghai: '#fff', ningxia: '#fff', sichuan: '#fff', neimenggu: '#fff', gansu: '#1a2e05',
    shandong: '#422006', henan: '#431407', shanxi: '#fff', shaanxi: '#fff'
  };
  var DEV_COLORS = { flat: '#64748b', need: '#7c3aed', 'need-sig': '#6d28d9', rich: '#0891b2', 'rich-sig': '#0e7490' };
  var DEV_BAR_COLORS = { flat: '#cbd5e1', need: '#a78bfa', 'need-sig': '#7c3aed', rich: '#67e8f9', 'rich-sig': '#06b6d4' };
  var SIM_COLORS = { gain: '#15803d', loss: '#be123c', flat: '#64748b' };
  var SIM_BAR_COLORS = { gain: '#22c55e', loss: '#fb7185', flat: '#cbd5e1' };
  var PAGES = ['home', 'overview', 'm1', 'm2', 'm3', 'm4', 'import', 'detail', 'data'];

  var ICON = {
    zoom: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    data: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    download: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    insight: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.4 1 2.5h6c0-1.1.3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg>',
    filter: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16l-6 7v5l-4 2v-7L4 6z"/></svg>',
    river: '<svg viewBox="0 0 32 32" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 10c4-3 8-3 12 0s8 3 12 0"/><path d="M4 16c4-3 8-3 12 0s8 3 12 0"/><path d="M4 22c4-3 8-3 12 0s8 3 12 0"/></svg>',
    info: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/></svg>',
    palette: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 0 18h1.4a1.8 1.8 0 0 0 1.4-2.9 1.8 1.8 0 0 1 1.4-2.9H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3z"/><circle cx="7.5" cy="11" r=".8"/><circle cx="10.5" cy="7.5" r=".8"/><circle cx="14.5" cy="7.5" r=".8"/><circle cx="16.5" cy="11" r=".8"/></svg>',
    report: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/></svg>'
  };

  // ---------- 基础工具 ----------
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function fmt(v, d) {
    if (v == null || !isFinite(v)) return '—';
    var s = Number(v).toFixed(d);
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var out = parts.join('.');
    return (neg ? '−' : '') + out;
  }
  function f0(v) { return fmt(v, 0); }
  function f1(v) { return fmt(v, 1); }
  function f2(v) { return fmt(v, 2); }
  function signedMg(v, d) {
    var a = fmt(Math.abs(v), d);
    if (Math.abs(v) < Math.pow(10, -d) / 2) return (0).toFixed(d);
    return (v > 0 ? '+' : '−') + a;
  }
  function signedPct(v, d) {
    if (Math.abs(v) < Math.pow(10, -d) / 2) return (0).toFixed(d) + '%';
    return (v > 0 ? '+' : '−') + fmt(Math.abs(v), d) + '%';
  }
  function pp(v, d) {
    d = (d == null) ? 1 : d;
    if (Math.abs(v) < Math.pow(10, -d) / 2) return (0).toFixed(d) + 'pp';
    return (v > 0 ? '+' : '−') + fmt(Math.abs(v), d) + 'pp';
  }
  function round(v, d) { return Number(Number(v).toFixed(d == null ? 2 : d)); }
  function sum(arr, fn) { return arr.reduce(function (s, x) { return s + (fn ? fn(x) : x); }, 0); }
  function sortedRows(rows, key, dir) {
    return rows.slice().sort(function (a, b) {
      var va = a[key], vb = b[key];
      var c = (typeof va === 'string') ? String(va).localeCompare(String(vb), 'zh-CN') : (va - vb);
      return dir === 'asc' ? c : -c;
    });
  }
  function debounce(fn, ms) {
    var t = null;
    return function () {
      var args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(null, args); }, ms);
    };
  }

  // ---------- 状态 / URL ----------
  var state = { page: 'home', museums: [], region: 'all', tier: 'all', w: 1, drill: null, m: null };
  var ui = { msOpen: false, msSearch: '', msFocus: false, sorts: {}, detailBackHash: null, smCollapsedIds: {}, importText: '', importFileName: '' };
  var importState = { rows: [], errors: [], warnings: [], fileName: '', hasData: false };
  var DEFAULT_LINE_STYLE = { colorMode: 'region', color: '#7c3aed', type: 'solid', width: 2.2, smooth: true, symbol: 'circle' };
  var LINE_COLOR_PRESETS = ['#7c3aed', '#2563eb', '#0d9488', '#f59e0b', '#ef4444', '#db2777', '#0891b2', '#84cc16', '#f97316', '#3c3c3c'];
  var lineStyle = { colorMode: 'region', color: '#7c3aed', type: 'solid', width: 2.2, smooth: true, symbol: 'circle' };
  var LINE_STYLE_KEY = 'exp4_line_style_v1';
  function loadLineStyle() {
    try {
      var saved = JSON.parse(localStorage.getItem(LINE_STYLE_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        if (saved.colorMode === 'region' || saved.colorMode === 'custom') lineStyle.colorMode = saved.colorMode;
        if (/^#[0-9a-fA-F]{6}$/.test(saved.color || '')) lineStyle.color = saved.color;
        if (['solid', 'dashed', 'dotted'].indexOf(saved.type) >= 0) lineStyle.type = saved.type;
        if (isFinite(saved.width)) lineStyle.width = Math.min(6, Math.max(1, Number(saved.width)));
        if (typeof saved.smooth === 'boolean') lineStyle.smooth = saved.smooth;
        if (['circle', 'diamond', 'triangle', 'none'].indexOf(saved.symbol) >= 0) lineStyle.symbol = saved.symbol;
      }
    } catch (e) { /* localStorage unavailable or invalid data: keep defaults */ }
  }
  function saveLineStyle() {
    try { localStorage.setItem(LINE_STYLE_KEY, JSON.stringify(lineStyle)); } catch (e) { /* noop */ }
  }
  function resetLineStyle() {
    lineStyle.colorMode = DEFAULT_LINE_STYLE.colorMode;
    lineStyle.color = DEFAULT_LINE_STYLE.color;
    lineStyle.type = DEFAULT_LINE_STYLE.type;
    lineStyle.width = DEFAULT_LINE_STYLE.width;
    lineStyle.smooth = DEFAULT_LINE_STYLE.smooth;
    lineStyle.symbol = DEFAULT_LINE_STYLE.symbol;
    saveLineStyle();
  }
  var charts = [];
  var modalCharts = [];
  var CARDS = {};
  var shellBuilt = false;
  var lastRenderedPage = null;

  function baseMuseums() {
    return M.filter(function (m) {
      return (state.region === 'all' || m.regionKey === state.region) && (state.tier === 'all' || m.tierKey === state.tier);
    });
  }
  function pruneMuseums() {
    state.museums = state.museums.filter(function (id) {
      var m = byId[id];
      return m && (state.region === 'all' || m.regionKey === state.region) && (state.tier === 'all' || m.tierKey === state.tier);
    });
  }
  function getScope() {
    return baseMuseums().filter(function (m) { return !state.museums.length || state.museums.indexOf(m.id) >= 0; });
  }
  function defaultDetailId() {
    var s = getScope();
    if (byId.shaanxi && (!s.length || s.some(function (m) { return m.id === 'shaanxi'; }))) return 'shaanxi';
    return s.length ? s[0].id : 'shaanxi';
  }
  function parseHash() {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    var idx = raw.indexOf('?');
    var path = idx >= 0 ? raw.slice(0, idx) : raw;
    var qs = idx >= 0 ? raw.slice(idx + 1) : '';
    var p = new URLSearchParams(qs);
    var page = PAGES.indexOf(path) >= 0 ? path : 'home';
    state.page = page;
    var ids = (p.get('museums') || '').split(',').filter(function (id) { return !!byId[id]; });
    state.museums = ids;
    var region = p.get('region') || 'all';
    state.region = ['all', 'west', 'central', 'east'].indexOf(region) >= 0 ? region : 'all';
    var tier = p.get('tier') || 'all';
    state.tier = ['all', 'west80', 'central60', 'east50'].indexOf(tier) >= 0 ? tier : 'all';
    pruneMuseums();
    var w = parseFloat(p.get('w'));
    state.w = isFinite(w) ? Math.min(1, Math.max(0, Math.round(w * 100) / 100)) : 1;
    var drill = p.get('drill');
    state.drill = ['west', 'central', 'east'].indexOf(drill) >= 0 ? drill : null;
    var mid = p.get('m');
    if (page === 'detail') {
      state.m = byId[mid] ? mid : defaultDetailId();
    } else {
      state.m = null;
    }
  }
  function buildHash() {
    var p = new URLSearchParams();
    if (state.museums.length) p.set('museums', state.museums.join(','));
    if (state.region !== 'all') p.set('region', state.region);
    if (state.tier !== 'all') p.set('tier', state.tier);
    if (state.page === 'm4' && Math.abs(state.w - 1) > 1e-9) p.set('w', state.w.toFixed(2));
    if (state.page === 'overview' && state.drill) p.set('drill', state.drill);
    if (state.page === 'detail' && state.m) p.set('m', state.m);
    var q = p.toString();
    return '#/' + state.page + (q ? '?' + q : '');
  }
  function commit() {
    var h = buildHash();
    if (location.hash !== h) {
      // 直接渲染，不依赖 hashchange 事件（个别内嵌浏览器/WebView 不会派发）
      try {
        history.pushState(null, '', h);
      } catch (err) {
        location.hash = h;
      }
    }
    parseHash();
    renderAll();
  }
  function commitReplace() {
    var h = buildHash();
    if (location.hash !== h) history.replaceState(null, '', h);
    renderAll();
  }

  // ---------- 范围派生计算 ----------
  function computeScope(list, w) {
    var n = list.length;
    if (!n) return null;
    w = (w == null) ? 1 : Math.min(1, Math.max(0, w));
    var totalV = sum(list, function (m) { return m.visitors; });
    var totalSub = sum(list, function (m) { return m.subsidyWan; });
    var baseShare = 100 / n;
    var flatPp = baseShare * 0.02;
    var sigPp = baseShare * 0.5;
    var rows = list.map(function (m) {
      var vShare = m.visitors / totalV * 100;
      var sShare = m.subsidyWan / totalSub * 100;
      var dev = vShare - sShare;
      var newSub = m.subsidyWan * (1 - w) + totalSub * w * (m.visitors / totalV);
      var delta = newSub - m.subsidyWan;
      var row = {};
      Object.keys(m).forEach(function (k) { row[k] = m[k]; });
      row.m = m;
      row.vShare = vShare;
      row.sShare = sShare;
      row.dev = dev;
      row.newSub = newSub;
      row.delta = delta;
      row.deltaPct = m.subsidyWan ? delta / m.subsidyWan * 100 : 0;
      return row;
    });
    function assignRank(key, outKey) {
      var ordered = rows.slice().sort(function (a, b) { return (b[key] - a[key]) || String(a.m.id).localeCompare(String(b.m.id)); });
      ordered.forEach(function (r, i) { r[outKey] = i + 1; });
    }
    assignRank('visitors', 'rankV');
    assignRank('unitSubsidy', 'rankU');
    assignRank('dev', 'rankDev');
    assignRank('newSub', 'rankNew');
    assignRank('delta', 'rankDelta');
    var need = rows.filter(function (r) { return r.dev > flatPp; });
    var rich = rows.filter(function (r) { return r.dev < -flatPp; });
    var flat = rows.filter(function (r) { return Math.abs(r.dev) <= flatPp + 1e-12; });
    var sig = rows.filter(function (r) { return Math.abs(r.dev) >= sigPp - 1e-12; });
    var flatWan = META.flatThresholdWan;
    var gain = rows.filter(function (r) { return r.delta > 0 && Math.abs(r.delta) >= flatWan; });
    var loss = rows.filter(function (r) { return r.delta < 0 && Math.abs(r.delta) >= flatWan; });
    var simFlat = rows.filter(function (r) { return Math.abs(r.delta) < flatWan; });
    var absDevSum = sum(rows, function (r) { return Math.abs(r.dev); });
    var ordByUnit = sortedRows(rows, 'unitSubsidy', 'desc');
    return {
      n: n, rows: rows, totalV: totalV, totalSub: totalSub, baseShare: baseShare,
      flatPp: flatPp, sigPp: sigPp, flatWan: flatWan, meanUnit: totalSub / totalV,
      absDevSum: absDevSum, needCount: need.length, richCount: rich.length,
      flatCount: flat.length, sigCount: sig.length,
      gainCount: gain.length, lossCount: loss.length, simFlatCount: simFlat.length,
      maxUnitRow: ordByUnit[0], minUnitRow: ordByUnit[ordByUnit.length - 1],
      unitRange: ordByUnit[0].unitSubsidy / ordByUnit[ordByUnit.length - 1].unitSubsidy,
      centralTotal: sum(rows, function (r) { return r.centralWan; }),
      localTotal: sum(rows, function (r) { return r.localWan; })
    };
  }
  function devKind(dev, S) {
    if (Math.abs(dev) <= S.flatPp + 1e-12) return 'flat';
    if (Math.abs(dev) >= S.sigPp - 1e-12) return dev > 0 ? 'need-sig' : 'rich-sig';
    return dev > 0 ? 'need' : 'rich';
  }
  function devLabel(dev, S) {
    var k = devKind(dev, S);
    return { flat: '基本持平', need: '一般偏离 · 偏不足', 'need-sig': '显著偏离 · 应增补', rich: '一般偏离 · 偏富余', 'rich-sig': '显著偏离 · 可核减' }[k];
  }
  function devBadge(dev, S) {
    return '<span class="tag ' + devKind(dev, S) + '">' + devLabel(dev, S) + '</span>';
  }
  function simKind(delta) {
    if (Math.abs(delta) < META.flatThresholdWan) return 'flat';
    return delta > 0 ? 'gain' : 'loss';
  }
  function simLabel(delta) {
    return { flat: '基本持平', gain: '增补', loss: '核减' }[simKind(delta)];
  }
  function simBadge(delta) {
    return '<span class="tag ' + simKind(delta) + '">' + simLabel(delta) + '</span>';
  }
  function sigThreshold(S) {
    return Math.floor(S.sigPp * 10 + 1e-9) / 10;
  }

  // ---------- 图表基础设施 ----------
  var TT = {
    backgroundColor: 'rgba(20,20,20,.96)', borderWidth: 0, padding: [10, 12],
    textStyle: { color: '#f5f5f5', fontSize: 12.5 }, confine: true, enterable: true,
    extraCssText: 'border-radius:10px;box-shadow:0 10px 28px rgba(0,0,0,.28);max-width:340px;white-space:normal;'
  };
  function tt(extra) {
    var o = {};
    Object.keys(TT).forEach(function (k) { o[k] = TT[k]; });
    Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }
  function tooltipRow(label, value) {
    return '<div style="display:flex;justify-content:space-between;gap:18px;line-height:1.85"><span style="color:#bdbdbd">' + label + '</span><b style="font-weight:600;white-space:nowrap">' + value + '</b></div>';
  }
  function ttTitle(m) {
    return '<div style="font-weight:600;margin-bottom:4px;font-size:13px">' + esc(m.museum) + '<span style="color:#9a9a9a;font-weight:400"> · ' + esc(m.province) + '</span></div>';
  }
  function ttLink(id) {
    return '<a href="#/detail?m=' + id + '" data-detail-link="' + id + '" style="display:inline-block;margin-top:7px;color:#d4d4d4;font-size:12px;text-decoration:none;border-bottom:1px dashed rgba(255,255,255,.35)">查看馆详情 →</a>';
  }
  function valAxis(opts) {
    return Object.assign({
      type: 'value', axisLine: { show: false }, axisTick: { show: false },
      splitLine: { lineStyle: { color: '#f0f0f0' } },
      axisLabel: { color: '#707070', fontSize: 11.5 }
    }, opts || {});
  }
  function catAxis(data, opts) {
    return Object.assign({
      type: 'category', data: data, axisTick: { show: false },
      axisLine: { lineStyle: { color: '#d4d4d4' } },
      axisLabel: { color: '#3a3a3a', fontSize: 12 }
    }, opts || {});
  }
  function initOn(el, option, onClick, onDblClick) {
    var chart = echarts.init(el, 'dsh');
    chart.setOption(option, { notMerge: true });
    if (onClick) chart.on('click', onClick);
    if (onDblClick) chart.on('dblclick', onDblClick);
    (el.closest && el.closest('.overlay') ? modalCharts : charts).push(chart);
    return chart;
  }
  function chartBox(host, option, height, onClick, onDblClick, extraHTML) {
    var inModal = !!(host.closest && host.closest('.overlay'));
    var h = inModal ? Math.max(height + 70, 420) : height;
    host.innerHTML = '<div class="chart"></div>' + (extraHTML || '');
    var el = host.querySelector('.chart');
    el.style.height = h + 'px';
    return initOn(el, option, onClick, onDblClick);
  }
  function disposeCharts() {
    charts.forEach(function (c) { try { c.dispose(); } catch (e) { /* noop */ } });
    charts = [];
  }
  function closeOverlay() {
    if (overlayRoot) overlayRoot.innerHTML = '';
    modalCharts.forEach(function (c) { try { c.dispose(); } catch (e) { /* noop */ } });
    modalCharts = [];
  }
  function paletteLegend(rows) {
    return '<div class="pal-legend">' + rows.map(function (r) {
      return '<span class="pal-item"><i style="background:' + (MUSEUM_COLORS[r.m.id] || '#9a9a9a') + '"></i>' + esc(r.m.shortName) + '</span>';
    }).join('') + '</div>';
  }

  // ---------- 图表点击 ----------
  var clickTimer = null;
  function chartMuseumId(p) {
    if (p && p.data && p.data.mid) return p.data.mid;
    if (p && p.seriesName) {
      var found = M.filter(function (m) { return m.museum === p.seriesName; })[0];
      if (found) return found.id;
    }
    return null;
  }
  function chartClick(p) {
    clearTimeout(clickTimer);
    var id = chartMuseumId(p);
    if (!id) return;
    clickTimer = setTimeout(function () { toggleMuseum(id); }, 260);
  }
  function chartDblClick(p) {
    clearTimeout(clickTimer);
    var id = chartMuseumId(p);
    if (id) gotoDetail(id);
  }
  function toggleMuseum(id) {
    clearTimeout(clickTimer);
    var i = state.museums.indexOf(id);
    if (i >= 0) state.museums.splice(i, 1);
    else {
      // 当前为空 = 全部；从“全部”点选一馆时，需要先展开成显式集合再应用
      state.museums.push(id);
    }
    if (state.museums.length === baseMuseums().length) state.museums = [];
    commit();
  }
  function gotoDetail(id) {
    if (!byId[id]) return;
    clearTimeout(clickTimer);
    if (state.page !== 'detail') ui.detailBackHash = buildHash();
    state.page = 'detail';
    state.m = id;
    commit();
  }
  function navigate(page) {
    clearTimeout(clickTimer);
    if (page === 'detail') {
      if (state.page !== 'detail') ui.detailBackHash = buildHash();
      state.page = 'detail';
      if (!state.m || !byId[state.m]) state.m = defaultDetailId();
    } else {
      state.page = page;
    }
    commit();
  }

  // ---------- 卡片 / 表格 / 遮罩 ----------
  function metaHTML(meta) {
    if (!meta) return '';
    var parts = [];
    if (meta.unit) parts.push('<span><b>单位</b> ' + meta.unit + '</span>');
    if (meta.source) parts.push('<span><b>来源</b> ' + meta.source + '</span>');
    if (meta.caliber) parts.push('<span><b>口径</b> ' + meta.caliber + '</span>');
    if (meta.missing) parts.push('<span><b>缺失率</b> ' + meta.missing + '</span>');
    return '<footer class="card-meta-footer">' + parts.join('') + '</footer>';
  }
  function card(def) {
    CARDS[def.id] = def;
    var toolButtons = '';
    if (def.tools !== false) {
      toolButtons += '<button class="tool" type="button" data-tool="zoom" data-card="' + def.id + '" title="放大" aria-label="放大图表">' + ICON.zoom + '</button>' +
        '<button class="tool" type="button" data-tool="data" data-card="' + def.id + '" title="查看数据" aria-label="查看数据">' + ICON.data + '</button>' +
        '<button class="tool" type="button" data-tool="export" data-card="' + def.id + '" title="导出 CSV" aria-label="导出 CSV">' + ICON.download + '</button>';
    }
    if (def.styleTool) {
      toolButtons += '<button class="tool" type="button" data-tool="lineStyle" data-card="' + def.id + '" title="折线颜色 / 样式" aria-label="折线颜色与样式">' + ICON.palette + '</button>';
    }
    var tools = toolButtons ? '<div class="card-tools">' + toolButtons + '</div>' : '';
    return '<section class="card ' + (def.span || 'span-12') + '" data-card="' + def.id + '">' +
      '<header class="card-head"><div class="card-head-text"><h3 class="card-title">' + esc(def.title) + '</h3>' + (def.subtitle ? '<p class="card-sub">' + def.subtitle + '</p>' : '') + '</div>' + tools + '</header>' +
      '<div class="card-body ' + (def.bodyClass || '') + '" id="body_' + def.id + '"></div>' +
      metaHTML(def.meta) + '</section>';
  }
  function mountCards() {
    Object.keys(CARDS).forEach(function (id) {
      var def = CARDS[id];
      var el = document.getElementById('body_' + def.id);
      if (el && typeof def.draw === 'function') def.draw(el, {});
    });
  }
  function sortDirFor(key, tableId) {
    var cur = ui.sorts[tableId];
    if (cur && cur.key === key) return cur.dir === 'asc' ? 'desc' : 'asc';
    var strKeys = ['museum', 'region', 'name', 'province', 'tier', 'verdict', 'year', 'label', 'segment', 'sourceId', 'kind', 'source', 'origin'];
    return strKeys.indexOf(key) >= 0 ? 'asc' : 'desc';
  }
  function renderTable(tableId, columns, rows, opts) {
    opts = opts || {};
    var sortState = ui.sorts[tableId] || { key: opts.defaultKey || columns[0].key, dir: opts.defaultDir || 'desc' };
    var activeCol = columns.filter(function (c) { return c.key === sortState.key; })[0] || columns[0];
    var getVal = function (r) { return activeCol.sort ? activeCol.sort(r) : r[activeCol.key]; };
    var sorted = rows.slice().sort(function (a, b) {
      var va = getVal(a), vb = getVal(b);
      if (typeof va === 'string' || typeof vb === 'string') {
        var c = String(va).localeCompare(String(vb), 'zh-CN');
        return sortState.dir === 'asc' ? c : -c;
      }
      var d = (va == null ? 0 : va) - (vb == null ? 0 : vb);
      return sortState.dir === 'asc' ? d : -d;
    });
    var head = columns.map(function (c) {
      var active = c.key === sortState.key;
      var arrow = active ? (sortState.dir === 'asc' ? '▲' : '▼') : '';
      return '<th class="' + (c.align === 'right' ? 'num' : '') + '"><button type="button" class="th-sort ' + (c.align === 'right' ? 'right' : '') + '" data-action="sort" data-table="' + tableId + '" data-key="' + c.key + '" title="点击排序">' + esc(c.label) + '<span class="sort-arrow">' + arrow + '</span></button></th>';
    }).join('');
    var body = sorted.map(function (r) {
      return '<tr>' + columns.map(function (c) {
        var content = c.render ? c.render(r) : esc(r[c.key]);
        return '<td class="' + (c.align === 'right' ? 'num' : '') + ' ' + (c.cls || '') + '">' + content + '</td>';
      }).join('') + '</tr>';
    }).join('');
    if (!body) body = '<tr><td colspan="' + columns.length + '"><div class="empty-state small">当前范围没有数据</div></td></tr>';
    return '<div class="table-wrap"><table class="data-table"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody>' + (opts.totalHTML ? '<tfoot>' + opts.totalHTML + '</tfoot>' : '') + '</table></div>';
  }
  function simpleTable(rows) {
    if (!rows || !rows.length) return '<div class="empty-state small">当前范围没有数据</div>';
    var keys = Object.keys(rows[0]);
    var head = keys.map(function (k) {
      var numeric = rows.every(function (r) { return typeof r[k] === 'number'; });
      return '<th class="' + (numeric ? 'num' : '') + '">' + esc(k) + '</th>';
    }).join('');
    var body = rows.map(function (r) {
      return '<tr>' + keys.map(function (k) {
        var v = r[k];
        var cls = typeof v === 'number' ? 'num' : '';
        return '<td class="' + cls + '">' + esc(v) + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<div class="table-wrap"><table class="data-table drawer-table"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  function exportRows(cardId) {
    var def = CARDS[cardId];
    if (!def || typeof def.rows !== 'function') return;
    var rows = def.rows();
    if (!rows || !rows.length) return;
    var keys = Object.keys(rows[0]);
    var q = function (v) {
      var s = v == null ? '' : String(v);
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    var csv = '\ufeff' + keys.map(q).join(',') + '\r\n' + rows.map(function (r) { return keys.map(function (k) { return q(r[k]); }).join(','); }).join('\r\n') + '\r\n';
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '实验四_' + cardId + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
  }
  function openZoom(def) {
    overlayRoot.innerHTML = '<div class="overlay" role="dialog" aria-modal="true" aria-label="' + esc(def.title) + '">' +
      '<div class="overlay-backdrop" data-action="close-overlay"></div>' +
      '<div class="modal"><div class="modal-head"><div><h3>' + esc(def.title) + '</h3>' + (def.subtitle ? '<p>' + def.subtitle + '</p>' : '') + '</div><button class="tool" type="button" data-action="close-overlay" aria-label="关闭放大">' + ICON.close + '</button></div>' +
      '<div class="modal-body"><div id="zoomBody"></div></div></div></div>';
    def.draw(document.getElementById('zoomBody'), { zoom: true });
  }
  function openDrawer(def) {
    var rows = def.rows ? def.rows() : [];
    overlayRoot.innerHTML = '<div class="overlay" role="dialog" aria-modal="true" aria-label="查看数据">' +
      '<div class="overlay-backdrop" data-action="close-overlay"></div>' +
      '<aside class="drawer"><div class="drawer-head"><div><h3>' + esc(def.title) + '</h3><p>共 ' + rows.length + ' 行 · 当前筛选范围</p></div><button class="tool" type="button" data-action="close-overlay" aria-label="关闭数据抽屉">' + ICON.close + '</button></div>' +
      '<div class="drawer-body" id="drawerBody">' + simpleTable(rows) + '</div>' +
      '<div class="drawer-foot"><button class="btn primary" type="button" data-action="drawer-export" data-card="' + def.id + '">导出 CSV</button><button class="btn ghost" type="button" data-action="close-overlay">关闭</button></div></aside></div>';
  }
  function openTool(kind, id) {
    var def = CARDS[id];
    if (!def) return;
    if (kind === 'zoom') openZoom(def);
    else if (kind === 'data') openDrawer(def);
    else if (kind === 'export') exportRows(id);
    else if (kind === 'lineStyle') openLineStyleDrawer(def);
  }

  // ---------- 折线样式自定义 ----------
  function lineStylePreviewOption() {
    var years = ['2019', '2020', '2021', '2022', '2023', '2024'];
    var lines;
    if (lineStyle.colorMode === 'custom') {
      lines = [{ name: '自定义折线', color: lineStyle.color, data: [128, 136, 142, 150, 148, 162] }];
    } else {
      lines = [
        { name: '西部', color: REGION_META.west.color, data: [132, 124, 128, 121, 126, 134] },
        { name: '中部', color: REGION_META.central.color, data: [96, 88, 83, 80, 84, 91] },
        { name: '东部', color: REGION_META.east.color, data: [86, 80, 83, 87, 85, 93] }
      ];
    }
    return {
      animationDuration: 300,
      grid: { left: 4, right: 16, top: 30, bottom: 4, containLabel: true },
      legend: { top: 2, left: 0, itemWidth: 12, itemHeight: 8, itemGap: 12, textStyle: { color: '#5a5a5a', fontSize: 10.5 }, data: lines.map(function (l) { return l.name; }) },
      tooltip: { show: false },
      xAxis: catAxis(years, { boundaryGap: false, axisLabel: { color: '#8a8a8a', fontSize: 10 } }),
      yAxis: valAxis({ min: 0, axisLabel: { color: '#8a8a8a', fontSize: 10 }, splitLine: { lineStyle: { color: '#eeeeee' } } }),
      series: lines.map(function (l, idx) {
        return {
          type: 'line', name: l.name, data: l.data,
          smooth: lineStyle.smooth ? 0.25 : 0,
          symbol: lineStyle.symbol === 'none' ? 'none' : lineStyle.symbol,
          symbolSize: 6,
          lineStyle: { color: l.color, width: lineStyle.width, type: lineStyle.type },
          itemStyle: { color: l.color, borderColor: '#fff', borderWidth: 1.2 },
          areaStyle: idx === 0 ? { color: l.color, opacity: 0.07 } : undefined
        };
      })
    };
  }
  function openLineStyleDrawer(def) {
    var swatches = LINE_COLOR_PRESETS.map(function (c) {
      return '<button type="button" class="style-swatch' + (c.toLowerCase() === lineStyle.color.toLowerCase() ? ' active' : '') + '" data-style-color="' + c + '" style="background:' + c + '" title="' + c + '" aria-label="选择颜色 ' + c + '"></button>';
    }).join('');
    var typeOptions = [['solid', '实线'], ['dashed', '虚线'], ['dotted', '点线']].map(function (o) {
      return '<option value="' + o[0] + '"' + (lineStyle.type === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
    }).join('');
    var symbolOptions = [['circle', '圆形'], ['diamond', '菱形'], ['triangle', '三角形'], ['none', '不显示']].map(function (o) {
      return '<option value="' + o[0] + '"' + (lineStyle.symbol === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
    }).join('');
    overlayRoot.innerHTML = '<div class="overlay" role="dialog" aria-modal="true" aria-label="折线图样式">' +
      '<div class="overlay-backdrop" data-action="close-overlay"></div>' +
      '<aside class="drawer style-drawer"><div class="drawer-head"><div><h3>折线图样式</h3><p>自由选择颜色与线条样式；修改立即生效，作用于 9 馆小倍数与馆详情趋势。</p></div><button class="tool" type="button" data-action="close-overlay" aria-label="关闭样式面板">' + ICON.close + '</button></div>' +
      '<div class="drawer-body">' +
        '<div class="style-preview" id="stylePreview"></div>' +
        '<div class="style-preview-note">示意数据，仅用于预览颜色与线条样式</div>' +
        '<div class="style-group"><div class="style-label">颜色模式</div><div class="seg style-seg">' +
          '<button type="button" class="seg-btn' + (lineStyle.colorMode === 'region' ? ' active' : '') + '" data-style-mode="region">按区域配色</button>' +
          '<button type="button" class="seg-btn' + (lineStyle.colorMode === 'custom' ? ' active' : '') + '" data-style-mode="custom">自定义颜色</button>' +
        '</div><p class="style-hint">“按区域配色”保留西部（蓝）/ 中部（青绿）/ 东部（琥珀）的默认彩色区分；“自定义颜色”会把所有显示中的折线统一为所选颜色。</p></div>' +
        '<div class="style-group"><div class="style-label">折线颜色</div><div class="style-colors">' +
          '<input type="color" id="styleColor" value="' + esc(lineStyle.color) + '" aria-label="折线颜色">' +
          '<div class="style-swatches">' + swatches + '</div>' +
        '</div><p class="style-hint">点击色块或使用取色器可任选颜色；选择颜色会自动切换到“自定义颜色”。</p></div>' +
        '<div class="style-row"><div class="style-group"><label class="style-label" for="styleType">线条样式</label><select id="styleType" class="style-select">' + typeOptions + '</select></div>' +
          '<div class="style-group"><label class="style-label" for="styleWidth">线宽</label><div class="style-range"><input type="range" id="styleWidth" min="1" max="6" step="0.5" value="' + lineStyle.width + '"><output id="styleWidthOut">' + Number(lineStyle.width).toFixed(1) + ' px</output></div></div></div>' +
        '<div class="style-row"><div class="style-group"><label class="style-label" for="styleSymbol">数据点形状</label><select id="styleSymbol" class="style-select">' + symbolOptions + '</select></div>' +
          '<div class="style-group"><div class="style-label">曲线</div><label class="style-check"><input type="checkbox" id="styleSmooth"' + (lineStyle.smooth ? ' checked' : '') + '> 平滑曲线</label></div></div>' +
        '<div class="style-actions"><button type="button" class="btn ghost" id="styleReset">恢复默认</button><button type="button" class="btn primary" data-action="close-overlay">完成</button></div>' +
        '<p class="style-foot">设置会保存到本机浏览器（localStorage），刷新后仍生效；仅影响折线图，不影响柱状图、散点图与平台数据。点击“恢复默认”回到彩色区域配色。</p>' +
      '</div></aside></div>';
    var previewChart = initOn(document.getElementById('stylePreview'), lineStylePreviewOption());
    function commit() {
      saveLineStyle();
      renderView();
      if (previewChart) {
        try { previewChart.setOption(lineStylePreviewOption(), { notMerge: true }); } catch (e) { /* noop */ }
      }
      syncControls();
    }
    function syncControls() {
      Array.prototype.forEach.call(overlayRoot.querySelectorAll('[data-style-mode]'), function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-style-mode') === lineStyle.colorMode);
      });
      Array.prototype.forEach.call(overlayRoot.querySelectorAll('[data-style-color]'), function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-style-color').toLowerCase() === lineStyle.color.toLowerCase());
      });
      var ci = document.getElementById('styleColor');
      if (ci && ci.value.toLowerCase() !== lineStyle.color.toLowerCase()) ci.value = lineStyle.color;
    }
    Array.prototype.forEach.call(overlayRoot.querySelectorAll('[data-style-mode]'), function (btn) {
      btn.addEventListener('click', function () { lineStyle.colorMode = btn.getAttribute('data-style-mode'); commit(); });
    });
    Array.prototype.forEach.call(overlayRoot.querySelectorAll('[data-style-color]'), function (btn) {
      btn.addEventListener('click', function () { lineStyle.color = btn.getAttribute('data-style-color'); lineStyle.colorMode = 'custom'; commit(); });
    });
    document.getElementById('styleColor').addEventListener('input', function (e) {
      lineStyle.color = e.target.value; lineStyle.colorMode = 'custom'; commit();
    });
    document.getElementById('styleType').addEventListener('change', function (e) { lineStyle.type = e.target.value; commit(); });
    var widthEl = document.getElementById('styleWidth');
    widthEl.addEventListener('input', function () {
      lineStyle.width = Number(widthEl.value);
      document.getElementById('styleWidthOut').textContent = Number(widthEl.value).toFixed(1) + ' px';
      commit();
    });
    document.getElementById('styleSmooth').addEventListener('change', function (e) { lineStyle.smooth = !!e.target.checked; commit(); });
    document.getElementById('styleSymbol').addEventListener('change', function (e) { lineStyle.symbol = e.target.value; commit(); });
    document.getElementById('styleReset').addEventListener('click', function () {
      resetLineStyle();
      closeOverlay();
      renderView();
      openLineStyleDrawer(def);
    });
  }

  // ---------- 图表 option ----------
  function optRank(rows, S) {
    var data = rows.map(function (r) {
      return {
        value: round(r.unitSubsidy, 4), mid: r.m.id, name: r.m.shortName,
        itemStyle: { color: REGION_META[r.m.regionKey].color, borderRadius: [0, 5, 5, 0] },
        label: { show: true, position: 'right', formatter: f2(r.unitSubsidy), color: '#3a3a3a', fontSize: 11.5, fontWeight: 600 }
      };
    });
    return {
      grid: { left: 8, right: 54, top: 26, bottom: 6, containLabel: true },
      tooltip: tt({
        trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: function (ps) {
          var p = ps[0]; var r = rows.filter(function (x) { return x.m.id === p.data.mid; })[0];
          return ttTitle(r.m) + tooltipRow('2024 观众量', f1(r.visitors) + ' 万人次') + tooltipRow('单位补助', f2(r.unitSubsidy) + ' 元/人') + tooltipRow('单位补助排名', '第 ' + r.rankU + ' / ' + S.n + ' 名') + tooltipRow('补助金额', f0(r.subsidyWan) + ' 万元') + ttLink(r.m.id);
        }
      }),
      xAxis: valAxis({ name: '元/人', nameTextStyle: { color: '#9a9a9a', fontSize: 11 }, max: Math.ceil(S.maxUnitRow.unitSubsidy * 1.18) }),
      yAxis: catAxis(rows.map(function (r) { return r.m.shortName; }), { inverse: true, axisLabel: { color: '#3a3a3a', fontSize: 12 } }),
      series: [{
        name: '单位补助', type: 'bar', barWidth: 18, data: data,
        markLine: {
          symbol: 'none', silent: true,
          lineStyle: { type: 'dashed', color: REF_COLOR, width: 1.5 },
          label: { show: false },
          data: [{ xAxis: round(S.meanUnit, 4) }]
        }
      }]
    };
  }

  function optScatter(rows, S) {
    var ordered = rows.slice().sort(function (a, b) { return a.visitors - b.visitors; });
    var data = ordered.map(function (r, i) {
      return {
        value: [r.visitors, round(r.unitSubsidy, 4)], mid: r.m.id, name: r.m.shortName,
        symbolSize: 14,
        itemStyle: { color: REGION_META[r.m.regionKey].color, borderColor: '#fff', borderWidth: 1.5 },
        label: { show: true, position: i % 2 === 0 ? 'top' : 'bottom', formatter: r.m.shortName, color: '#4a4a4a', fontSize: 11.5, distance: 6 }
      };
    });
    return {
      grid: { left: 12, right: 26, top: 30, bottom: 42, containLabel: true },
      tooltip: tt({
        trigger: 'item',
        formatter: function (p) {
          var r = rows.filter(function (x) { return x.m.id === p.data.mid; })[0];
          return ttTitle(r.m) + tooltipRow('2024 观众量', f1(r.visitors) + ' 万人次') + tooltipRow('单位补助', f2(r.unitSubsidy) + ' 元/人') + tooltipRow('观众量排名', '第 ' + r.rankV + ' / ' + S.n + ' 名') + ttLink(r.m.id);
        }
      }),
      xAxis: valAxis({ name: '2024 观众量（万人次）', nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: '#9a9a9a', fontSize: 11 }, min: 0, max: Math.ceil(Math.max.apply(null, rows.map(function (r) { return r.visitors; })) * 1.1 / 50) * 50 }),
      yAxis: valAxis({ name: '单位补助（元/人）', nameTextStyle: { color: '#9a9a9a', fontSize: 11 }, min: 0, max: Math.ceil(S.maxUnitRow.unitSubsidy * 1.16) }),
      series: [{
        type: 'scatter', data: data, symbol: 'circle', emphasis: { scale: 1.3 }, labelLayout: { hideOverlap: true },
        markLine: {
          symbol: 'none', silent: true, lineStyle: { type: 'dashed', color: REF_COLOR },
          label: { formatter: '均值 ' + f2(S.meanUnit), position: 'insideStartTop', color: REF_TEXT, fontSize: 10.5, distance: 4 },
          data: [{ yAxis: round(S.meanUnit, 4) }]
        }
      }]
    };
  }

  function optRankCompare(rows, S) {
    var ordered = rows.slice().sort(function (a, b) { return a.rankV - b.rankV; });
    var viewerColor = '#2563eb';
    var subsidyColor = '#7c3aed';
    var viewerData = ordered.map(function (r, i) {
      return {
        value: [r.rankV, i], mid: r.m.id, name: r.m.shortName,
        symbol: 'circle', symbolSize: 13,
        itemStyle: { color: viewerColor, borderColor: '#fff', borderWidth: 2 },
        label: { show: true, position: 'top', distance: 5, formatter: '第' + r.rankV + '名', color: '#1d4ed8', fontSize: 10.5, fontWeight: 700 }
      };
    });
    var subsidyData = ordered.map(function (r, i) {
      return {
        value: [r.rankU, i], mid: r.m.id, name: r.m.shortName,
        symbol: 'diamond', symbolSize: 14,
        itemStyle: { color: subsidyColor, borderColor: '#fff', borderWidth: 2 },
        label: { show: true, position: 'bottom', distance: 5, formatter: '第' + r.rankU + '名', color: '#6d28d9', fontSize: 10.5, fontWeight: 700 }
      };
    });
    return {
      grid: { left: 8, right: 22, top: 48, bottom: 34, containLabel: true },
      legend: { top: 6, left: 0, itemWidth: 12, itemHeight: 10, itemGap: 16, textStyle: { color: '#525252', fontSize: 11.5 }, data: ['观众量排名', '单位补助排名'] },
      tooltip: tt({
        trigger: 'item', confine: true,
        formatter: function (p) {
          var r = rows.filter(function (x) { return x.m.id === p.data.mid; })[0];
          if (!r) return '';
          return ttTitle(r.m) + tooltipRow('观众量排名', '第 ' + r.rankV + ' / ' + S.n + ' 名') + tooltipRow('单位补助排名', '第 ' + r.rankU + ' / ' + S.n + ' 名') + tooltipRow('名次差（单位补助 − 观众量）', signedMg(r.rankU - r.rankV, 0)) + tooltipRow('2024 观众量', f1(r.visitors) + ' 万人次') + tooltipRow('单位补助', f2(r.unitSubsidy) + ' 元/人') + ttLink(r.m.id);
        }
      }),
      xAxis: valAxis({
        name: '名次（1 = 第 1 名，越靠左越高）', nameLocation: 'middle', nameGap: 23, nameTextStyle: { color: '#94a3b8', fontSize: 11 },
        min: 0, max: S.n + 1, interval: 1,
        axisLabel: { color: '#707070', fontSize: 11.5, formatter: function (v) { return (v >= 1 && v <= S.n) ? String(v) : ''; } },
        splitLine: { lineStyle: { color: '#eef2f7' } }
      }),
      yAxis: catAxis(ordered.map(function (r) { return r.m.shortName; }), { inverse: true, axisLabel: { color: '#3a3a3a', fontSize: 12 } }),
      series: [
        {
          type: 'custom', name: '连接线', silent: true, z: 1, animation: false,
          encode: { x: [1, 2], y: 0 },
          data: ordered.map(function (r, i) { return [i, r.rankV, r.rankU]; }),
          renderItem: function (params, api) {
            var c = api.value(0);
            var p1 = api.coord([api.value(1), c]);
            var p2 = api.coord([api.value(2), c]);
            return { type: 'line', shape: { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1] }, style: { stroke: '#cbd5e1', lineWidth: 3, lineCap: 'round' }, silent: true };
          }
        },
        { type: 'scatter', name: '观众量排名', z: 4, symbol: 'circle', symbolSize: 13, itemStyle: { color: viewerColor }, data: viewerData },
        { type: 'scatter', name: '单位补助排名', z: 5, symbol: 'diamond', symbolSize: 14, itemStyle: { color: subsidyColor }, data: subsidyData }
      ]
    };
  }

  function optDumbbell(rows, S) {
    var maxShare = 0;
    rows.forEach(function (r) { maxShare = Math.max(maxShare, r.vShare, r.sShare); });
    var xMax = Math.min(100, Math.max(25, Math.ceil((maxShare + 2.5) / 5) * 5));
    var names = rows.map(function (r) { return r.m.shortName; });
    return {
      grid: { left: 8, right: 34, top: 44, bottom: 10, containLabel: true },
      legend: { top: 6, right: 6, itemWidth: 10, itemHeight: 10, itemGap: 14, textStyle: { color: '#707070', fontSize: 11.5 }, data: ['补助份额（均等）', '观众量份额'] },
      tooltip: tt({
        trigger: 'item',
        formatter: function (p) {
          var r = rows.filter(function (x) { return x.m.id === p.data.mid; })[0];
          if (!r) return '';
          return ttTitle(r.m) + tooltipRow('补助份额', f1(r.sShare) + '%') + tooltipRow('观众量份额', f1(r.vShare) + '%') + tooltipRow('份额偏离', pp(r.dev)) + tooltipRow('判定', devLabel(r.dev, S)) + tooltipRow('2024 观众量', f1(r.visitors) + ' 万人次') + tooltipRow('单位补助', f2(r.unitSubsidy) + ' 元/人') + ttLink(r.m.id);
        }
      }),
      xAxis: valAxis({ min: 0, max: xMax, axisLabel: { color: '#707070', fontSize: 11.5, formatter: '{value}%' }, splitLine: { lineStyle: { color: '#f4f4f4' } } }),
      yAxis: catAxis(names, { inverse: true, axisLabel: { color: '#3a3a3a', fontSize: 12 } }),
      series: [
        {
          type: 'custom', name: '连接线', silent: true, z: 1, animation: false,
          encode: { x: [1, 2], y: 0 },
          data: rows.map(function (r, i) { return [i, round(r.sShare, 3), round(r.vShare, 3)]; }),
          renderItem: function (params, api) {
            var c = api.value(0);
            var p1 = api.coord([api.value(1), c]);
            var p2 = api.coord([api.value(2), c]);
            return { type: 'line', shape: { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1] }, style: { stroke: '#cbd5e1', lineWidth: 3, lineCap: 'round' }, silent: true };
          }
        },
        {
          type: 'scatter', name: '补助份额（均等）', z: 2, symbolSize: 14, itemStyle: { color: '#64748b' },
          data: rows.map(function (r, i) { return { value: [round(r.sShare, 3), i], mid: r.m.id, itemStyle: { color: '#64748b', borderColor: '#fff', borderWidth: 1.5 } }; })
        },
        {
          type: 'scatter', name: '观众量份额', z: 3, symbolSize: 14, itemStyle: { color: '#6e6e6e' },
          data: rows.map(function (r, i) { return { value: [round(r.vShare, 3), i], mid: r.m.id, itemStyle: { color: REGION_META[r.m.regionKey].color, borderColor: '#fff', borderWidth: 1.5 } }; })
        },
        {
          type: 'scatter', name: '偏离标注', silent: true, z: 4, symbolSize: 1,
          data: rows.map(function (r, i) {
            return {
              value: [Math.min(xMax, Math.max(r.sShare, r.vShare) + xMax * 0.02), i],
              label: { show: true, position: 'right', formatter: pp(r.dev), color: DEV_COLORS[devKind(r.dev, S)], fontSize: 11.5, fontWeight: 600, distance: 4 },
              itemStyle: { color: 'transparent' }
            };
          })
        }
      ]
    };
  }

  function optStackedShare(rows, S) {
    var series = rows.map(function (r) {
      return {
        id: r.m.id, name: r.m.museum, type: 'bar', stack: 'share', barWidth: 28, z: 2,
        itemStyle: { color: MUSEUM_COLORS[r.m.id] || '#94a3b8', borderColor: '#fff', borderWidth: 1 },
        label: { show: true, position: 'inside', color: MUSEUM_LABEL_COLORS[r.m.id] || '#fff', fontSize: 10.5, fontWeight: 600, formatter: function (p) { return p.value >= 4.5 ? f1(p.value) + '%' : ''; } },
        emphasis: { focus: 'series' },
        data: [round(r.sShare, 3), round(r.vShare, 3)]
      };
    });
    return {
      grid: { left: 8, right: 26, top: 10, bottom: 8, containLabel: true },
      tooltip: tt({
        trigger: 'item',
        formatter: function (p) {
          var r = rows.filter(function (x) { return x.m.id === p.seriesId; })[0] || rows.filter(function (x) { return x.m.museum === p.seriesName; })[0];
          var label = p.dataIndex === 1 ? '观众量份额' : '补助份额';
          return ttTitle(r.m) + tooltipRow(label, f1(p.value) + '%') + tooltipRow('偏离', pp(r.dev)) + tooltipRow('观众量', f1(r.visitors) + ' 万') + ttLink(r.m.id);
        }
      }),
      xAxis: valAxis({ min: 0, max: 100, axisLabel: { color: '#707070', fontSize: 11.5, formatter: '{value}%' } }),
      yAxis: catAxis(['补助份额', '观众量份额'], { inverse: true, axisLabel: { color: '#3a3a3a', fontSize: 12 } }),
      series: series
    };
  }

  function optDevBars(rows, S) {
    var maxAbs = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.dev); }).concat([0.1]));
    var bound = Math.min(100, Math.max(5, Math.ceil((maxAbs * 1.15 + 2) / 5) * 5));
    return {
      grid: { left: 8, right: 46, top: 28, bottom: 8, containLabel: true },
      tooltip: tt({
        trigger: 'item',
        formatter: function (p) {
          var r = rows.filter(function (x) { return x.m.id === p.data.mid; })[0];
          return ttTitle(r.m) + tooltipRow('观众量份额', f1(r.vShare) + '%') + tooltipRow('补助份额', f1(r.sShare) + '%') + tooltipRow('偏离', pp(r.dev)) + tooltipRow('判定', devLabel(r.dev, S)) + ttLink(r.m.id);
        }
      }),
      xAxis: valAxis({ min: -bound, max: bound, axisLabel: { color: '#707070', fontSize: 11, formatter: '{value}pp' } }),
      yAxis: catAxis(rows.map(function (r) { return r.m.shortName; }), { inverse: true, axisLabel: { color: '#3a3a3a', fontSize: 12 } }),
      series: [{
        type: 'bar', barWidth: 16,
        data: rows.map(function (r) {
          var k = devKind(r.dev, S);
          return {
            value: round(r.dev, 3), mid: r.m.id, name: r.m.shortName,
            itemStyle: { color: DEV_BAR_COLORS[k], borderRadius: r.dev >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4] },
            label: { show: true, position: r.dev >= 0 ? 'right' : 'left', formatter: pp(r.dev), color: DEV_COLORS[k], fontSize: 11, fontWeight: 600 }
          };
        }),
        markLine: {
          symbol: 'none', silent: true,
          lineStyle: { type: 'dashed', color: '#64748b', width: 1.2, opacity: 0.8 },
          data: [
            { xAxis: round(S.sigPp, 3), label: { show: true, position: 'insideEndTop', rotate: 0, formatter: '+' + f1(sigThreshold(S)) + 'pp', color: '#475569', fontSize: 10 } },
            { xAxis: -round(S.sigPp, 3), label: { show: true, position: 'insideEndTop', rotate: 0, formatter: '−' + f1(sigThreshold(S)) + 'pp', color: '#475569', fontSize: 10 } },
            { xAxis: 0, lineStyle: { type: 'solid', color: '#64748b', width: 1, opacity: 0.6 }, label: { show: false } }
          ]
        }
      }]
    };
  }

  function optM3Stack(rows) {
    var ordered = sortedRows(rows, 'centralUnitCost', 'desc');
    return {
      grid: { left: 8, right: 26, top: 36, bottom: 8, containLabel: true },
      legend: { top: 4, left: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: '#707070', fontSize: 11.5 }, data: ['中央资金', '地方资金'] },
      tooltip: tt({
        trigger: 'item',
        formatter: function (p) {
          var r = ordered.filter(function (x) { return x.m.id === p.data.mid; })[0];
          if (!r) return '';
          return ttTitle(r.m) + tooltipRow('分担档次', esc(r.m.tierLabel)) + tooltipRow('中央资金', f0(r.m.centralWan) + ' 万元') + tooltipRow('地方资金', f0(r.m.localWan) + ' 万元') + tooltipRow('合计', f0(r.m.subsidyWan) + ' 万元') + tooltipRow('中央资金单位成本', f2(r.m.centralUnitCost) + ' 元/人') + ttLink(r.m.id);
        }
      }),
      xAxis: valAxis({ min: 0, max: 520, axisLabel: { color: '#707070', fontSize: 11.5 } }),
      yAxis: catAxis(ordered.map(function (r) { return r.m.shortName; }), { inverse: true }),
      series: [
        { name: '中央资金', type: 'bar', stack: 'fund', barWidth: 20, itemStyle: { color: '#2563eb' }, label: { show: true, position: 'inside', color: '#fff', fontSize: 10.5, formatter: function (p) { return f0(p.value); } }, data: ordered.map(function (r) { return { value: r.m.centralWan, mid: r.m.id }; }) },
        { name: '地方资金', type: 'bar', stack: 'fund', barWidth: 20, itemStyle: { color: '#f59e0b' }, label: { show: true, position: 'inside', color: '#78350f', fontSize: 10.5, formatter: function (p) { return f0(p.value); } }, data: ordered.map(function (r) { return { value: r.m.localWan, mid: r.m.id }; }) }
      ]
    };
  }

  function optLollipop(rows) {
    var ordered = sortedRows(rows, 'centralUnitCost', 'desc');
    var maxV = Math.max.apply(null, ordered.map(function (r) { return r.m.centralUnitCost; }));
    return {
      grid: { left: 8, right: 46, top: 14, bottom: 8, containLabel: true },
      tooltip: tt({
        trigger: 'item',
        formatter: function (p) {
          var r = ordered.filter(function (x) { return x.m.id === p.data.mid; })[0];
          if (!r) return '';
          return ttTitle(r.m) + tooltipRow('中央资金', f0(r.m.centralWan) + ' 万元') + tooltipRow('2024 观众量', f1(r.visitors) + ' 万人次') + tooltipRow('中央资金单位成本', f2(r.m.centralUnitCost) + ' 元/人') + tooltipRow('单位补助', f2(r.unitSubsidy) + ' 元/人') + ttLink(r.m.id);
        }
      }),
      xAxis: valAxis({ min: 0, max: Math.ceil(maxV * 1.2 * 2) / 2, axisLabel: { color: '#707070', fontSize: 11.5 } }),
      yAxis: catAxis(ordered.map(function (r) { return r.m.shortName; }), { inverse: true }),
      series: [
        { type: 'bar', barWidth: 4, silent: true, z: 1, itemStyle: { color: '#cbd5e1', borderRadius: 2 }, data: ordered.map(function (r) { return round(r.m.centralUnitCost, 2); }) },
        {
          type: 'scatter', z: 3, symbolSize: 13,
          data: ordered.map(function (r) {
            return { value: [round(r.m.centralUnitCost, 2), r.m.shortName], mid: r.m.id, itemStyle: { color: REGION_META[r.m.regionKey].color, borderColor: '#fff', borderWidth: 1.5 }, label: { show: true, position: 'right', formatter: f2(r.m.centralUnitCost), color: '#3a3a3a', fontSize: 11, fontWeight: 600, distance: 6 } };
          })
        }
      ]
    };
  }

  function optDelta(rows, S) {
    var ordered = sortedRows(rows, 'delta', 'desc');
    var maxPos = Math.max.apply(null, ordered.map(function (r) { return r.delta; }).concat([1]));
    var maxNeg = Math.max.apply(null, ordered.map(function (r) { return -r.delta; }).concat([1]));
    var xMax = Math.ceil(maxPos * 1.18 / 50) * 50;
    var xMin = -Math.ceil(maxNeg * 1.38 / 50) * 50;
    return {
      grid: { left: 8, right: 64, top: 16, bottom: 8, containLabel: true },
      tooltip: tt({
        trigger: 'item',
        formatter: function (p) {
          var r = ordered.filter(function (x) { return x.m.id === p.data.mid; })[0];
          return ttTitle(r.m) + tooltipRow('观众量份额', f1(r.vShare) + '%') + tooltipRow('原补助', f0(r.subsidyWan) + ' 万元') + tooltipRow('模拟补助', f1(r.newSub) + ' 万元') + tooltipRow('增减', signedMg(r.delta, 1) + ' 万元') + tooltipRow('增减率', signedPct(r.deltaPct, 1)) + tooltipRow('判定', simLabel(r.delta)) + ttLink(r.m.id);
        }
      }),
      xAxis: valAxis({ min: xMin, max: xMax, axisLabel: { color: '#707070', fontSize: 11.5, formatter: '{value}' } }),
      yAxis: catAxis(ordered.map(function (r) { return r.m.shortName; }), { inverse: true }),
      series: [{
        type: 'bar', barWidth: 16,
        data: ordered.map(function (r) {
          var k = simKind(r.delta);
          return {
            value: round(r.delta, 2), mid: r.m.id, name: r.m.shortName,
            itemStyle: { color: SIM_BAR_COLORS[k], borderRadius: r.delta >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4] },
            label: { show: true, position: r.delta >= 0 ? 'right' : 'left', formatter: signedMg(r.delta, 1), color: SIM_COLORS[k], fontSize: 11, fontWeight: 600 }
          };
        }),
        markLine: { symbol: 'none', silent: true, lineStyle: { color: '#64748b', width: 1, type: 'solid', opacity: 0.6 }, label: { show: false }, data: [{ xAxis: 0 }] }
      }]
    };
  }

  function optSimRank(rows, S) {
    var ordered = sortedRows(rows, 'newSub', 'desc');
    return {
      grid: { left: 8, right: 66, top: 26, bottom: 8, containLabel: true },
      tooltip: tt({
        trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: function (ps) {
          var p = ps[0]; var r = ordered.filter(function (x) { return x.m.id === p.data.mid; })[0];
          return ttTitle(r.m) + tooltipRow('模拟补助', f1(r.newSub) + ' 万元') + tooltipRow('原补助', f0(r.subsidyWan) + ' 万元') + tooltipRow('增减', signedMg(r.delta, 1) + ' 万元') + tooltipRow('模拟后排名', '第 ' + r.rankNew + ' / ' + S.n + ' 名') + ttLink(r.m.id);
        }
      }),
      xAxis: valAxis({ name: '模拟补助（万元）', nameTextStyle: { color: '#9a9a9a', fontSize: 11 }, min: 0, max: Math.ceil(Math.max.apply(null, ordered.map(function (r) { return r.newSub; })) * 1.16 / 100) * 100 }),
      yAxis: catAxis(ordered.map(function (r) { return r.m.shortName; }), { inverse: true }),
      series: [{
        type: 'bar', barWidth: 18,
        data: ordered.map(function (r) {
          return {
            value: round(r.newSub, 2), mid: r.m.id, name: r.m.shortName,
            itemStyle: { color: REGION_META[r.m.regionKey].color, borderRadius: [0, 5, 5, 0] },
            label: { show: true, position: 'right', formatter: f1(r.newSub), color: '#3a3a3a', fontSize: 11.5, fontWeight: 600 }
          };
        }),
        markLine: {
          symbol: 'none', silent: true, lineStyle: { type: 'dashed', color: REF_COLOR, width: 1.5 },
          label: { show: false },
          data: [{ xAxis: 500 }]
        }
      }]
    };
  }

  function optTrend(m) {
    var regionColor = REGION_META[m.regionKey].color;
    var custom = lineStyle.colorMode === 'custom';
    var color = custom ? lineStyle.color : regionColor;
    var labelColor = custom ? lineStyle.color : (REGION_META[m.regionKey].ink || regionColor);
    var symbol = lineStyle.symbol === 'none' ? 'none' : lineStyle.symbol;
    var smooth = lineStyle.smooth ? 0.25 : 0;
    return {
      grid: { left: 12, right: 26, top: 30, bottom: 8, containLabel: true },
      tooltip: tt({
        trigger: 'axis',
        formatter: function (ps) {
          var p = ps[0]; var h = m.history[p.dataIndex];
          return ttTitle(m) + tooltipRow('年份', h.year) + tooltipRow('观众量', f1(h.visitors) + ' 万人次') + tooltipRow('口径', h.segment === '基准年' ? '2024 基准年（海报）' : '历史参考（仅趋势）') + tooltipRow('来源', h.sourceId) + (h.year === 2024 ? '<div style="margin-top:6px;color:#d0d0d0;font-size:11.5px;line-height:1.6">2024 仅参与错配计算；2019—2023 不参与。</div>' : '');
        }
      }),
      xAxis: catAxis(m.history.map(function (h) { return String(h.year); }), { boundaryGap: false, axisLabel: { color: '#707070', fontSize: 11.5 } }),
      yAxis: valAxis({ name: '万人次', nameTextStyle: { color: '#9a9a9a', fontSize: 11 }, min: 0, max: Math.ceil(Math.max.apply(null, m.history.map(function (h) { return h.visitors; })) * 1.15 / 50) * 50 }),
      series: [{
        type: 'line', smooth: smooth, symbol: symbol,
        data: m.history.map(function (h, i) {
          return { value: h.visitors, symbolSize: i === 5 ? 11 : 6, itemStyle: { color: i === 5 ? color : '#fff', borderColor: color, borderWidth: i === 5 ? 2 : 1.5 }, label: { show: i === 5, position: 'top', formatter: f1(h.visitors), color: labelColor, fontSize: 11.5, fontWeight: 600 } };
        }),
        lineStyle: { color: color, width: lineStyle.width, type: lineStyle.type },
        areaStyle: { color: color, opacity: 0.08 },
        markArea: {
          silent: true, itemStyle: { color: 'rgba(100, 116, 139, .09)' },
          label: { show: true, position: 'insideTop', formatter: '历史参考 · 仅趋势', color: '#64748b', fontSize: 10.5, distance: 6 },
          data: [[{ xAxis: '2019' }, { xAxis: '2023' }]]
        }
      }]
    };
  }

  function optSplit(m) {
    return {
      tooltip: tt({
        trigger: 'item',
        formatter: function (p) {
          return tooltipRow(p.name, f0(p.value) + ' 万元（' + f1(p.percent) + '%）') + '<div style="margin-top:6px;color:#d0d0d0;font-size:11.5px;line-height:1.6">每馆到馆额恒为 500 万元；分档只改变中央/地方出资结构。</div>';
        }
      }),
      legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: '#707070', fontSize: 11.5 } },
      title: { text: f0(m.subsidyWan), subtext: '万元 / 馆', left: 'center', top: '31%', textStyle: { fontSize: 26, color: '#1a1a1a', fontWeight: 700 }, subtextStyle: { fontSize: 11, color: '#707070' } },
      series: [{
        type: 'pie', radius: ['54%', '74%'], center: ['50%', '44%'], avoidLabelOverlap: true,
        itemStyle: { borderColor: '#fff', borderWidth: 2 },
        label: { show: true, formatter: '{b}\n{c} 万', color: '#4a4a4a', fontSize: 11, lineHeight: 16 },
        labelLine: { length: 10, length2: 8 },
        data: [
          { name: '中央资金', value: m.centralWan, itemStyle: { color: '#2563eb' } },
          { name: '地方资金', value: m.localWan, itemStyle: { color: '#f59e0b' } }
        ]
      }]
    };
  }

  function detailCompareRows(m) {
    var all = M;
    var totalV = sum(all, function (x) { return x.visitors; });
    var totalSub = sum(all, function (x) { return x.subsidyWan; });
    var centralTotal = sum(all, function (x) { return x.centralWan; });
    var same = all.filter(function (x) { return x.tierKey === m.tierKey; });
    var sameV = sum(same, function (x) { return x.visitors; });
    var sameSub = sum(same, function (x) { return x.subsidyWan; });
    var sameCentral = sum(same, function (x) { return x.centralWan; });
    return [
      { label: '本馆', unit: m.unitSubsidy, central: m.centralUnitCost },
      { label: '九馆均值', unit: totalSub / totalV, central: centralTotal / totalV },
      { label: '同档均值', unit: sameSub / sameV, central: sameCentral / sameV }
    ];
  }
  function optCompare(m) {
    var rows = detailCompareRows(m);
    var cats = rows.map(function (r) { return r.label; });
    return {
      grid: { left: 12, right: 20, top: 38, bottom: 8, containLabel: true },
      legend: { top: 4, left: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: '#707070', fontSize: 11.5 }, data: ['单位补助', '中央资金单位成本'] },
      tooltip: tt({
        trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: function (ps) {
          return '<b>' + esc(ps[0].name) + '</b>' + ps.map(function (p) { return tooltipRow(p.seriesName, f2(p.value) + ' 元/人'); }).join('');
        }
      }),
      xAxis: catAxis(cats, { axisLabel: { color: '#4a4a4a', fontSize: 11.5 } }),
      yAxis: valAxis({ name: '元/人', nameTextStyle: { color: '#9a9a9a', fontSize: 11 }, min: 0 }),
      series: [
        { name: '单位补助', type: 'bar', barWidth: 20, itemStyle: { color: '#7c3aed', borderRadius: [4, 4, 0, 0] }, label: { show: true, position: 'top', color: '#3a3a3a', fontSize: 11, formatter: function (p) { return f2(p.value); } }, data: rows.map(function (r) { return round(r.unit, 4); }) },
        { name: '中央资金单位成本', type: 'bar', barWidth: 20, itemStyle: { color: '#0891b2', borderRadius: [4, 4, 0, 0] }, label: { show: true, position: 'top', color: '#3a3a3a', fontSize: 11, formatter: function (p) { return f2(p.value); } }, data: rows.map(function (r) { return round(r.central, 4); }) }
      ]
    };
  }

  // ---------- 页面 ----------
  function pageHead(eyebrow, title, desc, extra) {
    return '<div class="page-head"><div class="page-head-text">' + (eyebrow ? '<div class="eyebrow">' + eyebrow + '</div>' : '') + '<h2>' + title + '</h2>' + (desc ? '<p class="page-desc">' + desc + '</p>' : '') + '</div>' + (extra ? '<div class="head-actions">' + extra + '</div>' : '') + '</div>';
  }
  function scopePill(scopeCount) {
    return '<span class="scope-pill">当前范围 <b>' + scopeCount + '</b> / 9 馆</span>';
  }
  function kpiCard(item) {
    return '<div class="kpi"><div class="kpi-label">' + item.label + '</div><div class="kpi-value">' + item.value + '</div><div class="kpi-sub">' + (item.sub || '') + '</div></div>';
  }
  function kpiGrid(items, cls) {
    return '<div class="kpi-grid ' + (cls || '') + '">' + items.map(kpiCard).join('') + '</div>';
  }
  function emptyState(msg) {
    return '<div class="empty-state"><div class="empty-icon">' + ICON.filter + '</div><p>' + (msg || '当前筛选没有匹配的博物馆。') + '</p><button class="btn primary" type="button" data-action="clear-filters">清除筛选，恢复 9 馆</button></div>';
  }
  function insightBar(html, tone) {
    return '<div class="insight ' + (tone || '') + '"><span class="insight-mark">' + ICON.insight + '</span><div>' + html + '</div></div>';
  }
  function historyRowsAll() {
    var rows = [];
    M.forEach(function (m) {
      m.history.forEach(function (h) {
        rows.push({ '博物馆': m.museum, '年份': h.year, '观众量(万)': h.visitors, '段': h.segment, '来源': h.sourceId });
      });
    });
    return rows;
  }

  // ---------- 总览 ----------
  function regionRows(scope) {
    if (state.drill) {
      return scope.filter(function (m) { return m.regionKey === state.drill; }).map(function (m) {
        return { '区域': REGION_META[m.regionKey].label + ' · ' + m.museum, '2024观众量(万)': m.visitors, '单位补助(元/人)': round(m.unitSubsidy, 4), '分担档次': m.tierLabel };
      });
    }
    var keys = ['west', 'central', 'east'];
    return keys.map(function (key) {
      var list = scope.filter(function (m) { return m.regionKey === key; });
      if (!list.length) return null;
      var v = sum(list, function (m) { return m.visitors; });
      var sub = sum(list, function (m) { return m.subsidyWan; });
      return { '区域': REGION_META[key].label, '馆数': list.length, '观众量合计(万)': round(v, 2), '补助合计(万)': sub, '单位补助(元/人)': round(sub / v, 4) };
    }).filter(Boolean);
  }
  function drawRegionChart(el, scope) {
    if (state.drill) {
      var list = scope.filter(function (m) { return m.regionKey === state.drill; }).sort(function (a, b) { return b.visitors - a.visitors; });
      el.innerHTML = '<div class="drill-bar"><button type="button" class="btn ghost small" data-action="drill-up">' + ICON.back + ' 全部区域</button><span class="drill-crumb">区域：<b>' + REGION_META[state.drill].label + '</b> › 馆（' + list.length + '）</span><span class="drill-hint">单击馆筛选 · 双击进馆详情</span></div><div id="regionChart"></div>';
      if (!list.length) {
        document.getElementById('regionChart').innerHTML = '<div class="empty-state small">该区域在当前筛选下没有博物馆。</div>';
        return;
      }
      var data = list.map(function (m) {
        return {
          value: m.visitors, mid: m.id, name: m.shortName,
          itemStyle: { color: REGION_META[m.regionKey].color, borderRadius: [0, 5, 5, 0] },
          label: { show: true, position: 'right', formatter: f1(m.visitors) + ' 万 · ' + f2(m.unitSubsidy) + ' 元/人', color: '#3a3a3a', fontSize: 11.5, fontWeight: 600 }
        };
      });
      var host = document.getElementById('regionChart');
      host.className = 'chart';
      host.style.height = Math.max(220, list.length * 37) + 'px';
      initOn(host, {
        grid: { left: 8, right: 150, top: 8, bottom: 8, containLabel: true },
        tooltip: tt({
          trigger: 'axis', axisPointer: { type: 'shadow' },
          formatter: function (ps) {
            var p = ps[0]; var r = list.filter(function (x) { return x.id === p.data.mid; })[0];
            return ttTitle(r) + tooltipRow('2024 观众量', f1(r.visitors) + ' 万人次') + tooltipRow('单位补助', f2(r.unitSubsidy) + ' 元/人') + tooltipRow('观众量份额', f1(r.visitorShare) + '%') + tooltipRow('分担档次', esc(r.tierLabel)) + ttLink(r.id);
          }
        }),
        xAxis: valAxis({ name: '万人次', nameTextStyle: { color: '#9a9a9a', fontSize: 11 }, max: Math.ceil(Math.max.apply(null, list.map(function (m) { return m.visitors; })) * 1.15 / 50) * 50 }),
        yAxis: catAxis(list.map(function (m) { return m.shortName; }), { inverse: true }),
        series: [{ type: 'bar', barWidth: 18, data: data }]
      }, chartClick, chartDblClick);
      return;
    }
    var keys = ['west', 'central', 'east'];
    var agg = keys.map(function (key) {
      var list = scope.filter(function (m) { return m.regionKey === key; });
      if (!list.length) return null;
      var v = sum(list, function (m) { return m.visitors; });
      var sub = sum(list, function (m) { return m.subsidyWan; });
      return { key: key, label: REGION_META[key].label, count: list.length, visitors: v, subsidy: sub, unit: sub / v };
    }).filter(Boolean);
    el.innerHTML = '<div class="drill-bar"><span class="drill-crumb">区域合计（' + agg.length + ' 个区域）</span><span class="drill-hint">单击区域下钻到馆 · 面包屑返回</span></div><div id="regionChart"></div>';
    if (!agg.length) {
      document.getElementById('regionChart').innerHTML = '<div class="empty-state small">当前范围没有区域数据。</div>';
      return;
    }
    var host = document.getElementById('regionChart');
    host.className = 'chart';
    host.style.height = Math.max(210, agg.length * 48 + 30) + 'px';
    initOn(host, {
      grid: { left: 8, right: 150, top: 8, bottom: 8, containLabel: true },
      tooltip: tt({
        trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: function (ps) {
          var p = ps[0]; var a = agg.filter(function (x) { return x.key === p.data.drillKey; })[0];
          return '<div style="font-weight:600;margin-bottom:4px">' + a.label + '梯队</div>' + tooltipRow('馆数', a.count + ' 馆') + tooltipRow('观众量合计', f1(a.visitors) + ' 万人次') + tooltipRow('补助合计', f0(a.subsidy) + ' 万元') + tooltipRow('单位补助', f2(a.unit) + ' 元/人') + '<div style="margin-top:6px;color:#d0d0d0;font-size:12px">单击下钻到馆 →</div>';
        }
      }),
      xAxis: valAxis({ name: '万人次', nameTextStyle: { color: '#9a9a9a', fontSize: 11 }, max: Math.ceil(Math.max.apply(null, agg.map(function (a) { return a.visitors; })) * 1.17 / 50) * 50 }),
      yAxis: catAxis(agg.map(function (a) { return a.label + '梯队'; }), { inverse: true, axisLabel: { color: '#3a3a3a', fontSize: 12.5 } }),
      series: [{
        type: 'bar', barWidth: 22,
        data: agg.map(function (a) {
          return {
            value: a.visitors, drillKey: a.key, name: a.label,
            itemStyle: { color: REGION_META[a.key].color, borderRadius: [0, 5, 5, 0] },
            label: { show: true, position: 'right', formatter: f1(a.visitors) + ' 万 · ' + a.count + ' 馆 · ' + f2(a.unit) + ' 元/人', color: '#3a3a3a', fontSize: 11.5, fontWeight: 600 }
          };
        })
      }]
    }, function (p) {
      if (p && p.data && p.data.drillKey) {
        state.drill = p.data.drillKey;
        commit();
      }
    });
  }

  function miniOption(m, color, active) {
    var hist = m.history;
    var custom = active && lineStyle.colorMode === 'custom';
    var lineColor = custom ? lineStyle.color : color;
    var labelColor = active ? (custom ? lineStyle.color : (REGION_META[m.regionKey].ink || color)) : '#94a3b8';
    var smooth = active ? (lineStyle.smooth ? 0.25 : 0) : 0.25;
    var symbol = active ? (lineStyle.symbol === 'none' ? 'none' : lineStyle.symbol) : 'circle';
    var lineType = active ? lineStyle.type : 'dashed';
    var lineWidth = active ? lineStyle.width : 1.4;
    return {
      animationDuration: 450,
      grid: { left: 2, right: 24, top: 18, bottom: 2, containLabel: true },
      tooltip: tt({
        trigger: 'axis',
        formatter: function (ps) {
          var p = ps[0]; var h = hist[p.dataIndex];
          return ttTitle(m) + tooltipRow('年份', h.year) + tooltipRow('观众量', f1(h.visitors) + ' 万人次') + tooltipRow('口径', h.segment === '基准年' ? '2024 基准年' : '历史参考（仅趋势）') + tooltipRow('来源', h.sourceId) + ttLink(m.id);
        }
      }),
      xAxis: {
        type: 'category', data: hist.map(function (h) { return String(h.year); }), boundaryGap: false,
        axisTick: { show: false }, axisLine: { lineStyle: { color: '#d4d4d4' } },
        axisLabel: { color: '#9a9a9a', fontSize: 9.5, interval: 0, formatter: function (v) { return v.slice(2); } }
      },
      yAxis: {
        type: 'value', min: 0, max: 550, interval: 275,
        axisLabel: { color: '#9a9a9a', fontSize: 9.5 }, splitLine: { lineStyle: { color: '#f0f0f0' } }, axisLine: { show: false }, axisTick: { show: false }
      },
      series: [{
        name: m.shortName, type: 'line', smooth: smooth,
        data: hist.map(function (h, i) {
          return {
            value: h.visitors, mid: m.id, symbol: symbol,
            symbolSize: i === 5 ? 9 : 4,
            itemStyle: { color: i === 5 ? lineColor : '#fff', borderColor: lineColor, borderWidth: i === 5 ? 0 : 1.6 },
            label: { show: i === 5, position: 'top', formatter: f1(h.visitors), color: labelColor, fontSize: 10, fontWeight: 600, distance: 2 }
          };
        }),
        lineStyle: { color: lineColor, width: lineWidth, type: lineType },
        areaStyle: { color: lineColor, opacity: active ? 0.09 : 0.03 }
      }]
    };
  }
  function smColumnCount() {
    return window.innerWidth <= 640 ? 1 : (window.innerWidth <= 900 ? 2 : 3);
  }
  function layoutSmallMultiples(container) {
    if (!container) return;
    var grid = container.querySelector ? container.querySelector('.sm-grid') : null;
    if (!grid) return;
    var cols = smColumnCount();
    if (grid.dataset.cols === String(cols) && grid.querySelector('.sm-col')) return;
    var cells = Array.prototype.slice.call(grid.querySelectorAll('.sm-cell'));
    var order = {};
    M.forEach(function (m, i) { order[m.id] = i; });
    cells.sort(function (a, b) { return order[a.dataset.mid] - order[b.dataset.mid]; });
    var colEls = [];
    for (var i = 0; i < cols; i++) {
      var col = document.createElement('div');
      col.className = 'sm-col';
      colEls.push(col);
    }
    cells.forEach(function (cell, i) { colEls[i % cols].appendChild(cell); });
    grid.innerHTML = '';
    colEls.forEach(function (col) { grid.appendChild(col); });
    grid.dataset.cols = String(cols);
  }
  function drawSmallMultiples(el, scope) {
    var activeIds = {};
    scope.forEach(function (m) { activeIds[m.id] = true; });
    var customLine = lineStyle.colorMode === 'custom';
    var dotColor = function (regionKey) { return customLine ? lineStyle.color : REGION_META[regionKey].color; };
    el.innerHTML = '<div class="sm-top"><div class="region-legend">' +
      (customLine
        ? '<span class="region-item"><i style="background:' + lineStyle.color + '"></i>自定义折线颜色</span>'
        : ['west', 'central', 'east'].map(function (k) { return '<span class="region-item"><i style="background:' + REGION_META[k].color + '"></i>' + REGION_META[k].label + '</span>'; }).join('')) +
      '</div><span class="sm-top-note">九格纵轴同为 0—550 万人次 · 末端大点 = 2024</span></div>' +
      '<div class="sm-grid">' + M.map(function (m) {
        var on = !!activeIds[m.id];
        var collapsed = !!ui.smCollapsedIds[m.id];
        return '<div class="sm-cell ' + (on ? '' : 'muted') + (collapsed ? ' collapsed' : '') + '" data-mid="' + m.id + '">' +
          '<div class="sm-head"><span class="sm-name"><i style="background:' + dotColor(m.regionKey) + '"></i>' + esc(m.shortName) + '<small>' + esc(m.province) + '</small></span>' +
          '<span class="sm-head-side"><span class="sm-val">' + f1(m.visitors) + '<small>万</small></span>' +
          '<button class="sm-toggle" type="button" data-action="toggle-sm-item" data-id="' + m.id + '" aria-expanded="' + (!collapsed) + '" aria-controls="smc_' + m.id + '" title="' + (collapsed ? '展开' : '收起') + esc(m.shortName) + '图表">' + (collapsed ? '展开' : '收起') + ICON.chevron + '</button></span></div>' +
          '<div class="sm-chart" id="smc_' + m.id + '"></div></div>';
      }).join('') + '</div>';
    layoutSmallMultiples(el);
    M.forEach(function (m) {
      if (ui.smCollapsedIds[m.id]) return;
      var target = document.getElementById('smc_' + m.id);
      if (!target) return;
      var on = !!activeIds[m.id];
      var color = on ? REGION_META[m.regionKey].color : '#cbd5e1';
      initOn(target, miniOption(m, color, on), on ? chartClick : null, on ? chartDblClick : null);
    });
  }

  // ---------- 用户导入数据 ----------
  var IMPORT_SAMPLE_CSV = [
    '博物馆名称,省份,年份,区域,观众量(万人次),补助金额(万元),单位补助(元/人),备注',
    '青瓷馆（示例）,浙江,2024,东部,120.0,500,,示例数据，仅演示导入格式',
    '山水馆（示例）,云南,2024,西部,90.5,,5.00,示例：由单位补助反算补助',
    '古城馆（示例）,江苏,2024,东部,210.0,,,示例数据，非真实统计；补助按 500 万元估算'
  ].join('\n');
  var IMPORT_MAX_ROWS = 60;

  function parseImportDelimited(text, delim) {
    var rows = [], row = [], field = '', inQuotes = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (inQuotes) {
        if (ch === '"') {
          if (text.charAt(i + 1) === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else field += ch;
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delim) {
        row.push(field); field = '';
      } else if (ch === '\n') {
        row.push(field); rows.push(row); row = []; field = '';
      } else if (ch !== '\r') {
        field += ch;
      }
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) {
      return r.some(function (c) { return String(c).trim() !== ''; });
    });
  }
  function normImportHeader(h) {
    return String(h == null ? '' : h).replace(/^\uFEFF/, '').trim().toLowerCase().replace(/\s+/g, '').replace(/（/g, '(').replace(/）/g, ')');
  }
  function parseImportNumber(v) {
    if (v == null) return NaN;
    var s = String(v).trim().replace(/[,，\s]/g, '').replace(/[^0-9.\-]/g, '');
    if (!s) return NaN;
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }
  function importCell(row, idx) {
    return (idx >= 0 && row && row[idx] != null) ? String(row[idx]).trim() : '';
  }
  function parseImportCSV(text, fileName) {
    text = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    var first = '';
    var probe = text.split(/\r?\n/);
    for (var li = 0; li < probe.length; li++) { if (probe[li].trim() !== '') { first = probe[li]; break; } }
    var errors = [], warnings = [];
    if (!first) return { rows: [], errors: ['没有可解析的内容，请粘贴 CSV 或选择文件。'], warnings: [], fileName: fileName || '' };
    var delim = (first.indexOf('\t') >= 0 && first.split('\t').length > first.split(',').length) ? '\t' : ',';
    var matrix = parseImportDelimited(text, delim);
    if (!matrix.length) return { rows: [], errors: ['没有可解析的内容。'], warnings: [], fileName: fileName || '' };
    var header = matrix[0].map(normImportHeader);
    function findCol(pred) { for (var i = 0; i < header.length; i++) { if (pred(header[i])) return i; } return -1; }
    var cols = {
      museum: findCol(function (h) { return ['博物馆名称', '博物馆', '馆名', 'museum', 'museumname', 'name', '机构名称'].indexOf(h) >= 0; }),
      visitors: findCol(function (h) { return (h.indexOf('观众') >= 0 || h.indexOf('参观') >= 0 || h.indexOf('visitor') >= 0) && h.indexOf('单位') < 0 && h.indexOf('排名') < 0 && h.indexOf('份额') < 0 && h.indexOf('占比') < 0; }),
      subsidy: findCol(function (h) { return (h.indexOf('补助') >= 0 || h.indexOf('subsidy') >= 0) && h.indexOf('单位') < 0 && h.indexOf('unit') < 0 && h.indexOf('中央') < 0 && h.indexOf('地方') < 0 && h.indexOf('分担') < 0 && h.indexOf('比例') < 0 && h.indexOf('份额') < 0 && h.indexOf('率') < 0; }),
      unit: findCol(function (h) { return h.indexOf('单位补助') >= 0 || h.indexOf('单位成本') >= 0 || h.indexOf('unit_subsidy') >= 0 || h.indexOf('unitsubsidy') >= 0 || h.indexOf('unitcost') >= 0; }),
      province: findCol(function (h) { return ['省份', '省', 'province', '所在省份', '所在地'].indexOf(h) >= 0; }),
      region: findCol(function (h) { return ['区域', '地区', 'region', 'regionkey', '片区'].indexOf(h) >= 0; }),
      year: findCol(function (h) { return h === '年份' || h === '年度' || h === 'year' || h === '年' || h.indexOf('年份') >= 0 || h.indexOf('年度') >= 0; }),
      note: findCol(function (h) { return h.indexOf('备注') >= 0 || h.indexOf('说明') >= 0 || h.indexOf('note') >= 0 || h.indexOf('来源') >= 0 || h.indexOf('source') >= 0; })
    };
    if (cols.museum < 0) errors.push('缺少必需列：博物馆名称（或馆名 / museum）。');
    if (cols.visitors < 0) errors.push('缺少必需列：观众量（万人次）或年参观量。');
    if (errors.length) return { rows: [], errors: errors, warnings: warnings, fileName: fileName || '' };
    if (matrix.length - 1 > IMPORT_MAX_ROWS) {
      return { rows: [], errors: ['一次最多导入 ' + IMPORT_MAX_ROWS + ' 家博物馆，请拆分文件后重试。'], warnings: warnings, fileName: fileName || '' };
    }
    var visitorsHeader = header[cols.visitors];
    var visitorsIsPersonCount = visitorsHeader.indexOf('万') < 0 && (visitorsHeader.indexOf('人次') >= 0 || visitorsHeader.indexOf('人数') >= 0);
    var subsidyHeader = cols.subsidy >= 0 ? header[cols.subsidy] : '';
    var subsidyFactor = 1;
    if (subsidyHeader.indexOf('亿元') >= 0) subsidyFactor = 10000;
    else if (subsidyHeader.indexOf('万') >= 0) subsidyFactor = 1;
    else if (subsidyHeader.indexOf('元') >= 0) subsidyFactor = 0.0001;
    var rows = [], estimatedCount = 0, derivedCount = 0;
    for (var r = 1; r < matrix.length; r++) {
      var row = matrix[r];
      var rowLabel = '第 ' + (r + 1) + ' 行';
      var name = importCell(row, cols.museum);
      if (!name) { errors.push(rowLabel + '：博物馆名称为空，已跳过。'); continue; }
      rowLabel += '（' + name + '）';
      var visitors = parseImportNumber(importCell(row, cols.visitors));
      if (!isFinite(visitors) || visitors <= 0) { errors.push(rowLabel + '：观众量无效，已跳过。'); continue; }
      if (visitorsIsPersonCount) visitors = visitors / 10000;
      var subsidyRaw = importCell(row, cols.subsidy);
      var unitRaw = importCell(row, cols.unit);
      var subsidy = null, unit = null, origin = '';
      if (subsidyRaw !== '') {
        subsidy = parseImportNumber(subsidyRaw) * subsidyFactor;
        if (!isFinite(subsidy) || subsidy <= 0) { errors.push(rowLabel + '：补助金额无效，已跳过。'); continue; }
        unit = subsidy / visitors;
        origin = 'user';
      } else if (unitRaw !== '') {
        unit = parseImportNumber(unitRaw);
        if (!isFinite(unit) || unit <= 0) { errors.push(rowLabel + '：单位补助无效，已跳过。'); continue; }
        subsidy = unit * visitors;
        origin = 'unit';
        derivedCount++;
      } else {
        subsidy = 500;
        unit = subsidy / visitors;
        origin = 'estimate';
        estimatedCount++;
      }
      var yearRaw = importCell(row, cols.year);
      var year = 2024;
      if (yearRaw !== '') {
        var yn = parseImportNumber(yearRaw);
        if (isFinite(yn) && yn > 0) year = Math.round(yn);
        else warnings.push(rowLabel + '：年份无效，已按 2024 处理。');
      }
      if (year !== 2024) warnings.push(rowLabel + '：年份 ' + year + ' 非平台基准年 2024，比较时请注意口径。');
      rows.push({
        source: 'import',
        name: name,
        province: importCell(row, cols.province) || '—',
        region: importCell(row, cols.region) || '—',
        year: year,
        visitors: visitors,
        subsidy: subsidy,
        unitSubsidy: unit,
        origin: origin,
        estimated: origin === 'estimate',
        note: importCell(row, cols.note)
      });
    }
    if (estimatedCount) warnings.push('有 ' + estimatedCount + ' 馆未提供补助金额或单位补助，已按平台口径 500 万元/馆估算。');
    if (derivedCount) warnings.push('有 ' + derivedCount + ' 馆只提供了单位补助，补助金额由“单位补助 × 观众量”反算。');
    if (!rows.length) errors.push('没有可用的数据行，请检查表头与数值后重试。');
    return { rows: rows, errors: errors, warnings: warnings, fileName: fileName || '' };
  }
  function runImport(text, fileName) {
    var result = parseImportCSV(text, fileName);
    importState.rows = result.rows;
    importState.errors = result.errors;
    importState.warnings = result.warnings;
    importState.fileName = fileName || (result.rows.length ? '粘贴文本' : '');
    importState.hasData = result.rows.length > 0;
    ui.importText = String(text == null ? '' : text);
    renderView();
  }
  function clearImport() {
    importState.rows = []; importState.errors = []; importState.warnings = []; importState.fileName = ''; importState.hasData = false;
    ui.importText = ''; ui.importFileName = '';
    renderView();
  }
  function decodeImportBuffer(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch (e) {
      try { return new TextDecoder('gb18030').decode(buf); }
      catch (e2) { return new TextDecoder('utf-8').decode(buf); }
    }
  }
  function importMatrixToCSV(matrix) {
    return matrix.map(function (row) {
      return row.map(function (cell) {
        var s = (cell == null) ? '' : String(cell);
        return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\r\n');
  }
  function setImportFileError(message) {
    importState.rows = []; importState.warnings = []; importState.hasData = false;
    importState.errors = [message];
    importState.fileName = '';
    renderView();
  }
  function readImportFile(file) {
    if (!file) return;
    var isExcel = /\.(xlsx|xls|xlsm)$/i.test(file.name);
    var isText = /\.(csv|txt|tsv)$/i.test(file.name);
    if (!isExcel && !isText) {
      setImportFileError('仅支持 CSV / TXT / Excel（.xlsx / .xls / .xlsm）文件，当前文件：' + file.name);
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      if (isExcel) {
        if (!window.XLSX) {
          setImportFileError('Excel 解析库未加载，请确认 assets/xlsx.full.min.js 存在。');
          return;
        }
        try {
          var wb = XLSX.read(new Uint8Array(reader.result), { type: 'array' });
          var matrix = null;
          for (var i = 0; i < wb.SheetNames.length; i++) {
            var ws = wb.Sheets[wb.SheetNames[i]];
            var rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
            var hasValue = rows.some(function (row) {
              return row && row.some(function (cell) { return cell !== '' && cell != null; });
            });
            if (hasValue) { matrix = rows; break; }
          }
          if (!matrix) {
            setImportFileError('Excel 文件中没有可读取的数据，请检查工作表内容。');
            return;
          }
          ui.importFileName = file.name;
          runImport(importMatrixToCSV(matrix), file.name);
        } catch (err) {
          setImportFileError('Excel 文件解析失败：' + ((err && err.message) ? err.message : '文件格式不支持'));
        }
        return;
      }
      var text = decodeImportBuffer(reader.result);
      ui.importFileName = file.name;
      runImport(text, file.name);
    };
    reader.onerror = function () { setImportFileError('读取文件失败，请重试。'); };
    reader.readAsArrayBuffer(file);
  }
  function downloadFile(filename, content, mime) {
    var blob = new Blob([content], { type: mime || 'application/octet-stream' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
  }
  function downloadTextFile(filename, text, mime, withBOM) {
    downloadFile(filename, (withBOM === false ? '' : '\ufeff') + text, mime || 'text/csv;charset=utf-8');
  }
  function showToast(message, kind, duration) {
    var t = document.getElementById('appToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'appToast';
      t.className = 'app-toast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    t.className = 'app-toast' + (kind ? ' ' + kind : '');
    t.textContent = message;
    clearTimeout(t._timer);
    // 强制重排，使连续调用时仍能触发显示过渡
    void t.offsetWidth;
    t.classList.add('show');
    if (duration !== 0) {
      t._timer = setTimeout(function () { t.classList.remove('show'); }, duration || 4200);
    }
  }
  function downloadImportTemplate() {
    downloadTextFile('实验四_导入示例.csv', IMPORT_SAMPLE_CSV + '\r\n');
  }
  function importOriginLabel(origin) {
    return { platform: '平台基准', user: '用户提供', unit: '由单位补助反算', estimate: '按 500 万元估算' }[origin] || '—';
  }
  function truncateImportName(name, max) {
    name = String(name || '');
    return name.length > max ? name.slice(0, max - 1) + '…' : name;
  }
  function importCombinedRows() {
    var out = M.map(function (m) {
      return {
        rowKey: 'p:' + m.id, source: 'platform', name: m.museum, shortName: m.shortName,
        province: m.province, region: m.region, regionKey: m.regionKey, year: 2024,
        visitors: m.visitors, subsidy: m.subsidyWan, unitSubsidy: m.unitSubsidy,
        origin: 'platform', note: m.note, mid: m.id
      };
    });
    importState.rows.forEach(function (r, i) {
      out.push({
        rowKey: 'i:' + i, source: 'import', name: r.name, province: r.province, region: r.region,
        year: r.year, visitors: r.visitors, subsidy: r.subsidy, unitSubsidy: r.unitSubsidy,
        origin: r.origin, estimated: r.estimated, note: r.note
      });
    });
    return out;
  }
  function importTableRows(rows) {
    return rows.map(function (r) {
      return {
        '来源': r.source === 'platform' ? '平台' : '导入',
        '博物馆': r.name,
        '省份': r.province,
        '区域': r.region,
        '年份': r.year,
        '观众量(万)': round(r.visitors, 1),
        '补助(万)': round(r.subsidy, 1),
        '单位补助(元/人)': round(r.unitSubsidy, 4),
        '较平台均值(%)': round((r.unitSubsidy / META.meanUnitSubsidy - 1) * 100, 1),
        '补助依据': importOriginLabel(r.origin)
      };
    });
  }

  function pageHome() {
    var rowsByUnit = sortedRows(M, 'unitSubsidy', 'desc');
    var maxUnit = rowsByUnit[0].unitSubsidy;
    var previewIds = [rowsByUnit[0], rowsByUnit[1], rowsByUnit[2], rowsByUnit[3], rowsByUnit[rowsByUnit.length - 1]];
    var bars = previewIds.map(function (m) {
      var width = Math.max(9, m.unitSubsidy / maxUnit * 100);
      return '<div class="hp-bar-row"><span class="hp-bar-name">' + esc(m.shortName) + '</span><div class="hp-bar-track"><i style="width:' + f1(width) + '%;background:' + (MUSEUM_COLORS[m.id] || REGION_META[m.regionKey].color) + '"></i></div><b>' + f2(m.unitSubsidy) + '</b></div>';
    }).join('');
    var mods = [
      { key: 'm1', num: 'M1', title: '单位补助排名', desc: '每馆 500 万元 ÷ 观众量，谁的单位补助最高、谁最低。', cta: '查看 M1' },
      { key: 'm2', num: 'M2', title: '份额偏离', desc: '每馆 11.1% 的补助份额，与观众量份额相差多少个百分点。', cta: '查看 M2' },
      { key: 'm3', num: 'M3', title: '分担结构', desc: '中央与地方怎样分担？分档会不会改变总额与错配。', cta: '查看 M3' },
      { key: 'm4', num: 'M4', title: '重分配模拟', desc: '拖动 w：从维持 500 万元定额，到完全按观众量分配。', cta: '查看 M4' }
    ];
    var modHTML = mods.map(function (x) {
      return '<a class="home-module" href="#/' + x.key + '" data-nav="' + x.key + '"><span class="home-module-num">' + x.num + '</span><h4>' + x.title + '</h4><p>' + x.desc + '</p><span class="home-module-cta">' + x.cta + ' →</span></a>';
    }).join('');
    var features = ['筛选即时重算', '单击图表联动', '双击进入馆详情', '区域下钻', '组件放大 / 查看数据', '导出 CSV', '一键导出完整报告', 'w 滑杆模拟', '导入其他博物馆对比', '折线颜色 / 样式自定义'];
    var chips = features.map(function (f) { return '<span class="home-chip">' + f + '</span>'; }).join('');
    var hero = '<section class="home-hero"><div class="home-hero-deco" aria-hidden="true">' + ICON.river + '</div>' +
      '<div class="home-hero-copy"><div class="home-eyebrow"><b>实验四</b> · 数据可视化工具说明</div>' +
      '<h2>把“补助与观众量”的错配<br><em>变成一张会回答问题的图</em></h2>' +
      '<p>这是一个纯静态、可离线打开的数据可视化工具：把 9 家省级博物馆的补助、观众量、分担结构与重分配规则放在同一个仪表板里。你可以从总览看差距，用筛选器缩小范围，再进入 M1—M4 查看规则计算与模拟结果。</p>' +
      '<div class="home-cta"><a class="btn primary" href="#/overview" data-nav="overview">进入总览 →</a><a class="btn ghost" href="#/m4" data-nav="m4">直接看重分配模拟</a></div>' +
      '<div class="home-meta"><span>2024 基准年</span><span>9 家省级馆</span><span>4,500 万元补助</span><span>可交互 · 离线运行</span></div></div>' +
      '<div class="home-preview"><div class="hp-card"><div class="hp-head"><div><div class="hp-kicker">PREVIEW</div><h3>单位补助排名</h3></div><span class="hp-unit">2024 · 元/人</span></div>' +
      '<div class="hp-bars">' + bars + '</div>' +
      '<div class="hp-foot"><span>最高 <b>' + esc(rowsByUnit[0].shortName) + ' ' + f2(rowsByUnit[0].unitSubsidy) + '</b></span><span>最低 <b>' + esc(rowsByUnit[rowsByUnit.length - 1].shortName) + ' ' + f2(rowsByUnit[rowsByUnit.length - 1].unitSubsidy) + '</b></span><span class="hp-ratio">' + f1(META.unitRatio) + ' 倍</span></div>' +
      '<div class="hp-note">每馆 500 万元 ÷ 观众量 = 单位补助；观众量越高，单位补助越低。预览只列出最高四馆与最低一馆。</div></div></div></section>';
    var stats = '<div class="home-stats">' +
      '<div class="home-stat"><div class="home-stat-label">补助总额</div><div class="home-stat-value">' + f0(META.totalSubsidyWan) + ' <small>万元</small></div><div class="home-stat-sub">' + META.n + ' 馆 × 500 万元/馆</div></div>' +
      '<div class="home-stat"><div class="home-stat-label">观众量合计</div><div class="home-stat-value">' + f1(META.totalVisitorsWan) + ' <small>万人次</small></div><div class="home-stat-sub">2024 基准年 · 9 馆合计</div></div>' +
      '<div class="home-stat"><div class="home-stat-label">单位补助均值</div><div class="home-stat-value">' + f2(META.meanUnitSubsidy) + ' <small>元/人</small></div><div class="home-stat-sub">补助总额 ÷ 观众量合计</div></div>' +
      '<div class="home-stat"><div class="home-stat-label">单位补助极差</div><div class="home-stat-value">' + f1(META.unitRatio) + ' <small>倍</small></div><div class="home-stat-sub">最高 ' + f2(META.maxUnitSubsidy) + ' · 最低 ' + f2(META.minUnitSubsidy) + '</div></div></div>';
    var modules = '<section class="home-section"><div class="home-section-head"><div><div class="home-kicker">MODULES</div><h3>四个分析模块，回答四类问题</h3><p>每个模块都把“规则怎么算”和“图上怎么看”放在一起；点击卡片即可进入。</p></div></div><div class="home-modules">' + modHTML + '</div></section>';
    var steps = '<section class="home-section"><div class="home-section-head"><div><div class="home-kicker">HOW TO USE</div><h3>三步开始使用</h3><p>从总览看全局，用筛选缩小范围，再进入模块找答案。</p></div></div><div class="home-steps">' +
      '<div class="home-step"><span class="home-step-num">01</span><h4>先看总览</h4><p>4 个 KPI、单位补助排名、观众量 × 单位补助散点与 9 馆小倍数，快速感受“每馆 500 万元定额”带来的差距。</p></div>' +
      '<div class="home-step"><span class="home-step-num">02</span><h4>用筛选器缩小范围</h4><p>在顶部选择博物馆、区域或分担档次；所有图表与指标会按当前范围真实重算，筛选状态还会写入 URL。</p></div>' +
      '<div class="home-step"><span class="home-step-num">03</span><h4>点图深入</h4><p>单击图表筛选联动，双击或点 tooltip 进入馆详情；每张普通图表卡片右上角还可放大、查看数据和导出 CSV。</p></div>' +
      '</div><div class="home-chips">' + chips + '</div></section>';
    var boundary = '<section class="home-section"><div class="home-section-head"><div><div class="home-kicker">READ CAREFULLY</div><h3>工具能回答什么，不能回答什么</h3><p>把“规则计算”和“因果结论”分开，是读懂这张仪表板的前提。</p></div></div><div class="home-boundary">' +
      '<div class="home-bound can"><h4><i class="home-dot" style="background:#2563eb"></i>可以回答</h4><ul><li>现行 500 万元定额下，各馆单位补助是多少、差距有多大。</li><li>每馆 11.1% 的补助份额与观众量份额相差多少个百分点。</li><li>中央与地方如何分担，分档是否改变总额或错配。</li><li>若把补助按观众量重新分配，各馆增减多少（规则模拟）。</li></ul></div>' +
      '<div class="home-bound cannot"><h4><i class="home-dot" style="background:#94a3b8"></i>不能回答</h4><ul><li>观众量为什么变化：数据只描述结果，不提供原因识别。</li><li>补助是否会改变观众量：n=9、单年基准，无对照与外生冲击。</li><li>把模拟结果当成政策预测：它只是按公式重算的推演。</li><li>与其他年份或其他馆比较：当前只有 2024 年的完整补助口径。</li></ul></div>' +
      '</div></section>';
    var importBand = '<section class="home-import"><div><div class="home-kicker">IMPORT &amp; COMPARE</div><h3>想拿其他博物馆来比一比？</h3><p>上传 CSV 或 Excel，导入其他博物馆的观众量与补助数据，与平台 9 家省级馆同屏比较单位补助、观众量和相对均值。</p></div><a class="btn primary" href="#/import" data-nav="import">导入对比 →</a></section>';
    var data = '<section class="home-data"><div><div class="home-kicker">DATA &amp; SOURCE</div><h3>数据口径：2024 基准年 · 9 家省级馆</h3><p>2024 年补助、分担比例与单位补助基线来自平台定位海报；2024 观众量为海报单位补助反推值；2019—2023 观众量来自实验三清洗件，仅作趋势参考，不参与补助、份额与重分配。n=9，只做规则计算与相关描述，不做因果推断。</p></div><div class="home-data-actions"><a class="btn ghost" href="#/data" data-nav="data">查看数据说明</a><a class="btn primary" href="#/overview" data-nav="overview">进入总览</a></div></section>';
    var finalCta = '<section class="home-final"><h3>准备好从“差距”走到“模拟”了吗？</h3><p>建议路径：总览 → M1 排名 → M2 份额 → M3 分担 → M4 重分配模拟。</p><div class="home-cta home-cta-center"><a class="btn primary" href="#/overview" data-nav="overview">进入总览 →</a><a class="btn ghost" href="#/m4" data-nav="m4">直接看重分配模拟</a></div></section>';
    return pageHead('HOME · DATA VISUALIZATION', '首页', '了解这个可视化工具能做什么、怎么用，以及它的数据边界；准备好后直接进入总览或任一分析模块。', '<span class="scope-pill">实验四 · 可视化工具说明</span>') +
      '<div class="home">' + hero + stats + modules + steps + boundary + importBand + data + finalCta + '</div>';
  }

  function pageOverview(scope) {
    var S = computeScope(scope, 1);
    if (!S) return pageHead('OVERVIEW · 2024 基准年', '总览', '', scopePill(0)) + emptyState();
    var maxR = S.maxUnitRow, minR = S.minUnitRow;
    var hero = '<section class="hero-ask"><div class="hero-deco" aria-hidden="true">' + ICON.river + '</div>' +
      '<div class="hero-kicker">核心问题</div>' +
      '<h2>每馆每年 <em>500 万元</em> 定额拨付，' + (S.n === 9 ? '九馆' : S.n + ' 馆') + '单位观众补助相差 <em>' + f1(S.unitRange) + ' 倍</em>。</h2>' +
      '<p>' + esc(maxR.m.shortName) + ' ' + f2(maxR.unitSubsidy) + ' 元/人、' + esc(minR.m.shortName) + ' ' + f2(minR.unitSubsidy) + ' 元/人，均值 ' + f2(S.meanUnit) + ' 元/人。若 ' + f0(S.totalSub) + ' 万元按观众量重新分配，各馆应增减多少？</p>' +
      '<div class="hero-badges"><span>2024 基准年</span><span>' + S.n + ' 家省级馆</span><span>4 个分析模块</span><span>可复现 · 离线</span></div></section>';
    var kpis = kpiGrid([
      { label: '补助总额', value: f0(S.totalSub) + ' <small>万元</small>', sub: S.n + ' 馆 × 500 万元/馆 · 当前筛选范围' },
      { label: '观众量合计', value: f1(S.totalV) + ' <small>万人次</small>', sub: '2024 年 · 海报单位补助反推口径' },
      { label: '单位补助均值', value: f2(S.meanUnit) + ' <small>元/人</small>', sub: '补助总额 ÷ 观众量合计' },
      { label: '单位补助极差', value: f1(S.unitRange) + ' <small>倍</small>', sub: '最高 ' + esc(maxR.m.shortName) + ' ' + f2(maxR.unitSubsidy) + ' · 最低 ' + esc(minR.m.shortName) + ' ' + f2(minR.unitSubsidy) }
    ]);
    var cards = [
      card({
        id: 'ov_rank', title: '单位补助排名', subtitle: '每馆 500 万元定额 ÷ 2024 年观众量；虚线为均值 ' + f2(S.meanUnit) + ' 元/人；单击联动筛选，双击进馆详情', span: 'span-7', meta: { unit: '元/人', source: 'S01 海报 / S02 实验三', caliber: '500 万 ÷ 2024 观众量', missing: '0%' },
        rows: function () { return sortedRows(S.rows, 'unitSubsidy', 'desc').map(function (r) { return { '博物馆': r.museum, '省份': r.province, '区域': r.region, '2024观众量(万)': r.visitors, '单位补助(元/人)': round(r.unitSubsidy, 4), '排名': r.rankU }; }); },
        draw: function (el) { chartBox(el, optRank(sortedRows(S.rows, 'unitSubsidy', 'desc'), S), 360, chartClick, chartDblClick); }
      }),
      card({
        id: 'ov_scatter', title: '观众量 × 单位补助', subtitle: '观众量越大，单位补助越低——定额拨付下的反比例关系', span: 'span-5', meta: { unit: '万人次 / 元·人⁻¹', source: 'S01 海报 / S02 实验三', caliber: '2024 基准年', missing: '0%' },
        rows: function () { return sortedRows(S.rows, 'visitors', 'desc').map(function (r) { return { '博物馆': r.museum, '2024观众量(万)': r.visitors, '单位补助(元/人)': round(r.unitSubsidy, 4) }; }); },
        draw: function (el) { chartBox(el, optScatter(S.rows, S), 360, chartClick, chartDblClick); }
      }),
      card({
        id: 'ov_region', title: '区域梯队', subtitle: state.drill ? '已下钻：' + REGION_META[state.drill].label + ' · 单击馆筛选，双击进馆详情' : '区域合计 · 单击区域下钻到馆，面包屑上钻', span: 'span-12', meta: { unit: '万人次', source: 'S01 海报 / S02 实验三', caliber: '当前范围按区域汇总', missing: '0%' },
        rows: function () { return regionRows(getScope()); },
        draw: function (el) { drawRegionChart(el, getScope()); }
      }),
      card({
        id: 'ov_sm', title: '9 馆观众量小倍数（2019—2024）', subtitle: '折线按区域着色（右上角样式按钮可自定义颜色与线条），九格同刻度；灰色表示当前筛选外；每馆卡片可单独收起', span: 'span-12', tools: false, styleTool: true, meta: { unit: '万人次', source: 'S02 实验三 / S01 海报', caliber: '2019—2023 历史参考；2024 基准年', missing: '0%' },
        rows: function () { return historyRowsAll(); },
        draw: function (el) { drawSmallMultiples(el, getScope()); }
      })
    ].join('');
    return pageHead('OVERVIEW · 2024 基准年', '总览', '先看差距，再看结构：9 家省级馆每馆 500 万元定额下，单位观众补助与观众量之间的错配。', scopePill(scope.length)) + hero + kpis + '<div class="grid">' + cards + '</div>';
  }

  // ---------- M1 ----------
  function m1Columns(S) {
    return [
      { key: 'museum', label: '博物馆', sort: function (r) { return r.museum; }, render: function (r) { return '<button type="button" class="museum-link" data-action="detail" data-id="' + r.m.id + '">' + esc(r.museum) + '</button>'; } },
      { key: 'region', label: '区域', sort: function (r) { return r.region; }, render: function (r) { return '<span class="tag region-' + r.m.regionKey + '">' + r.region + '</span>'; } },
      { key: 'visitors', label: '2024 观众量（万）', align: 'right', sort: function (r) { return r.visitors; }, render: function (r) { return f1(r.visitors); } },
      { key: 'rankV', label: '观众量排名', align: 'right', sort: function (r) { return r.rankV; }, render: function (r) { return '第 ' + r.rankV + ' 名'; } },
      { key: 'unitSubsidy', label: '单位补助（元/人）', align: 'right', sort: function (r) { return r.unitSubsidy; }, render: function (r) { return '<b>' + f2(r.unitSubsidy) + '</b>'; } },
      { key: 'rankU', label: '单位补助排名', align: 'right', sort: function (r) { return r.rankU; }, render: function (r) { return '第 ' + r.rankU + ' 名'; } },
      { key: 'vsMean', label: '较当前均值', align: 'right', sort: function (r) { return r.unitSubsidy / S.meanUnit - 1; }, render: function (r) { return signedPct((r.unitSubsidy / S.meanUnit - 1) * 100, 1); } },
      { key: 'vShare', label: '观众量占比', align: 'right', sort: function (r) { return r.vShare; }, render: function (r) { return f1(r.vShare) + '%'; } },
      { key: 'subsidyWan', label: '补助（万元）', align: 'right', sort: function (r) { return r.subsidyWan; }, render: function (r) { return f0(r.subsidyWan); } }
    ];
  }
  function pageM1(scope) {
    var S = computeScope(scope, 1);
    if (!S) return pageHead('M1 · 单位补助排名', '单位补助排名', '', scopePill(0)) + emptyState();
    var rowsByUnit = sortedRows(S.rows, 'unitSubsidy', 'desc');
    var maxR = rowsByUnit[0], minR = rowsByUnit[rowsByUnit.length - 1];
    var cards = [
      card({
        id: 'm1_rank', title: '单位补助排名', subtitle: '500 万元 ÷ 2024 观众量；虚线为均值 ' + f2(S.meanUnit) + ' 元/人；单击联动筛选，双击进馆详情', span: 'span-6', meta: { unit: '元/人', source: 'S01 海报 / S02 实验三', caliber: '2024 基准年 · 当前筛选范围', missing: '0%' },
        rows: function () { return rowsByUnit.map(function (r) { return { '博物馆': r.museum, '省份': r.province, '区域': r.region, '2024观众量(万)': r.visitors, '单位补助(元/人)': round(r.unitSubsidy, 4), '排名': r.rankU }; }); },
        draw: function (el) { chartBox(el, optRank(rowsByUnit, S), 360, chartClick, chartDblClick); }
      }),
      card({
        id: 'm1_rankcmp', title: '观众量排名 — 单位补助排名', subtitle: '名次对比图（哑铃图）：圆点 = 观众量排名，菱形 = 单位补助排名；横轴 1—9，越靠左名次越高；连线越长，名次倒挂越明显', span: 'span-6', meta: { unit: '名次', source: 'S01 海报', caliber: '1 = 最高 / 最多', missing: '0%' },
        rows: function () { return rowsByUnit.slice().sort(function (a, b) { return a.rankV - b.rankV; }).map(function (r) { return { '博物馆': r.museum, '2024观众量(万)': r.visitors, '观众量排名': r.rankV, '单位补助(元/人)': round(r.unitSubsidy, 4), '单位补助排名': r.rankU, '名次差': r.rankU - r.rankV }; }); },
        draw: function (el) { chartBox(el, optRankCompare(S.rows, S), 420, chartClick, chartDblClick); }
      }),
      card({
        id: 'm1_table', title: '9 馆明细（点击表头排序）', subtitle: '单位：观众量 万人次 / 单位补助 元·人⁻¹ / 补助 万元；点击馆名进入详情', span: 'span-12', bodyClass: 'is-table', meta: { unit: '万人 / 元·人⁻¹ / 万元', source: 'S01 海报 / S02 实验三', caliber: '2024 基准年 · 当前筛选范围', missing: '0%' },
        rows: function () { return S.rows.map(function (r) { return { '博物馆': r.museum, '区域': r.region, '2024观众量(万)': r.visitors, '观众量排名': r.rankV, '单位补助(元/人)': round(r.unitSubsidy, 4), '单位补助排名': r.rankU, '较均值(%)': round((r.unitSubsidy / S.meanUnit - 1) * 100, 2), '观众量占比(%)': round(r.vShare, 2), '补助(万元)': r.subsidyWan, '观众量排名与补助排名是否反向': r.rankU + r.rankV === S.n + 1 ? '反向' : '不反向' }; }); },
        draw: function (el) { el.innerHTML = renderTable('m1_table', m1Columns(S), S.rows, { defaultKey: 'rankU', defaultDir: 'asc' }); }
      })
    ].join('');
    var maxVisitors = Math.max.apply(null, S.rows.map(function (r) { return r.visitors; }));
    var minVisitors = Math.min.apply(null, S.rows.map(function (r) { return r.visitors; }));
    var insight = insightBar('<b>' + f1(S.unitRange) + ' 倍差距</b>：' + esc(maxR.m.shortName) + ' <b>' + f2(maxR.unitSubsidy) + '</b> 元/人，' + esc(minR.m.shortName) + ' <b>' + f2(minR.unitSubsidy) + '</b> 元/人；均值 ' + f2(S.meanUnit) + ' 元/人。补助按馆均分，观众量却最多差 ' + f1(maxVisitors / minVisitors) + ' 倍。');
    return pageHead('M1 · 单位补助排名', '单位补助排名', '谁的单位补助最高、谁最低？排名与观众量排名完全相反，是“每馆 500 万定额”的算术结果。', scopePill(scope.length)) + insight + '<div class="grid">' + cards + '</div>';
  }

  // ---------- M2 ----------
  function m2Columns(S) {
    return [
      { key: 'museum', label: '博物馆', sort: function (r) { return r.museum; }, render: function (r) { return '<button type="button" class="museum-link" data-action="detail" data-id="' + r.m.id + '">' + esc(r.m.museum) + '</button>'; } },
      { key: 'sShare', label: '补助份额', align: 'right', sort: function (r) { return r.sShare; }, render: function (r) { return f1(r.sShare) + '%'; } },
      { key: 'vShare', label: '观众量份额', align: 'right', sort: function (r) { return r.vShare; }, render: function (r) { return f1(r.vShare) + '%'; } },
      { key: 'dev', label: '份额偏离（pp）', align: 'right', sort: function (r) { return r.dev; }, render: function (r) { return '<span class="dev-num" style="color:' + DEV_COLORS[devKind(r.dev, S)] + '">' + pp(r.dev) + '</span>'; } },
      { key: 'verdict', label: '判定', sort: function (r) { return devLabel(r.dev, S); }, render: function (r) { return devBadge(r.dev, S); } },
      { key: 'unitSubsidy', label: '单位补助（元/人）', align: 'right', sort: function (r) { return r.unitSubsidy; }, render: function (r) { return f2(r.unitSubsidy); } },
      { key: 'visitors', label: '2024 观众量（万）', align: 'right', sort: function (r) { return r.visitors; }, render: function (r) { return f1(r.visitors); } }
    ];
  }
  function pageM2(scope) {
    var S = computeScope(scope, 1);
    if (!S) return pageHead('M2 · 份额偏离', '份额偏离', '', scopePill(0)) + emptyState();
    var rowsByDev = sortedRows(S.rows, 'dev', 'desc');
    var maxDev = rowsByDev[0], minDev = rowsByDev[rowsByDev.length - 1];
    var kpis = kpiGrid([
      { label: '份额偏离格局', value: S.needCount + ' 正 · ' + S.richCount + ' 负 · ' + S.flatCount + ' 平', sub: '偏离 = 观众量份额 − 补助份额；基准份额 ' + f1(S.baseShare) + '%' },
      { label: '偏离绝对值合计', value: f1(S.absDevSum) + ' <small>pp</small>', sub: '各馆偏离取绝对值后求和' },
      { label: '最大正偏离', value: esc(maxDev.m.shortName) + ' ' + pp(maxDev.dev), sub: '观众量份额高于补助份额 → 相对补助不足' },
      { label: '最大负偏离', value: esc(minDev.m.shortName) + ' ' + pp(minDev.dev), sub: '观众量份额低于补助份额 → 相对补助富余' }
    ]);
    var cards = [
      card({
        id: 'm2_dumbbell', title: '补助份额 11.1% ↔ 观众量份额', subtitle: '灰点 = 每馆均等的补助份额；彩点 = 观众量份额；标签为偏离（pp）；' + (S.n === 9 ? '横轴 0—25%' : '横轴随当前范围自适应'), span: 'span-12', meta: { unit: '% / pp', source: 'S01 海报 / S02 实验三', caliber: '偏离 = 观众量份额 − 补助份额', missing: '0%' },
        rows: function () { return rowsByDev.map(function (r) { return { '博物馆': r.museum, '补助份额(%)': round(r.sShare, 3), '观众量份额(%)': round(r.vShare, 3), '偏离(pp)': round(r.dev, 3), '判定': devLabel(r.dev, S), '单位补助(元/人)': round(r.unitSubsidy, 4), '观众量(万)': r.visitors }; }); },
        draw: function (el) { chartBox(el, optDumbbell(rowsByDev, S), 420, chartClick, chartDblClick); }
      }),
      card({
        id: 'm2_stack', title: '100% 堆叠对比', subtitle: '补助份额每馆均等，观众量份额高度不均；色块 = 博物馆', span: 'span-6', meta: { unit: '%', source: 'S01 海报 / S02 实验三', caliber: '当前筛选范围内份额', missing: '0%' },
        rows: function () { return rowsByDev.map(function (r) { return { '博物馆': r.museum, '补助份额(%)': round(r.sShare, 3), '观众量份额(%)': round(r.vShare, 3), '偏离(pp)': round(r.dev, 3) }; }); },
        draw: function (el) { chartBox(el, optStackedShare(rowsByDev, S), 300, chartClick, chartDblClick, paletteLegend(rowsByDev)); }
      }),
      card({
        id: 'm2_dev', title: '份额偏离（pp）', subtitle: '正 = 应增补，负 = 可核减；虚线为 ±显著阈值', span: 'span-6', meta: { unit: 'pp', source: 'S01 海报 / S02 实验三', caliber: '阈值 = 基准份额的一半；全量 5.5pp', missing: '0%' },
        rows: function () { return rowsByDev.map(function (r) { return { '博物馆': r.museum, '偏离(pp)': round(r.dev, 3), '判定': devLabel(r.dev, S) }; }); },
        draw: function (el) { chartBox(el, optDevBars(rowsByDev, S), 300, chartClick, chartDblClick); }
      }),
      card({
        id: 'm2_table', title: '份额偏离明细（点击表头排序）', subtitle: '补助份额按当前范围均分；判定阈值：显著 = 基准份额的一半，持平 = 基准份额的 2%', span: 'span-12', bodyClass: 'is-table', meta: { unit: '% / pp / 元·人⁻¹', source: 'S01 海报 / S02 实验三', caliber: '2024 基准年 · 当前筛选范围', missing: '0%' },
        rows: function () { return rowsByDev.map(function (r) { return { '博物馆': r.museum, '补助份额(%)': round(r.sShare, 3), '观众量份额(%)': round(r.vShare, 3), '偏离(pp)': round(r.dev, 3), '判定': devLabel(r.dev, S), '单位补助(元/人)': round(r.unitSubsidy, 4), '观众量(万)': r.visitors }; }); },
        draw: function (el) { el.innerHTML = renderTable('m2_table', m2Columns(S), S.rows, { defaultKey: 'dev', defaultDir: 'desc' }); }
      })
    ].join('');
    var insight = insightBar('每馆补助份额恒为 <b>' + f1(S.baseShare) + '%</b>，但观众量份额从 <b>' + f1(S.rows.reduce(function (a, r) { return Math.min(a, r.vShare); }, 100)) + '%</b> 到 <b>' + f1(S.rows.reduce(function (a, r) { return Math.max(a, r.vShare); }, 0)) + '%</b> 不等；偏离绝对值合计 <b>' + f1(S.absDevSum) + 'pp</b>。|偏离| ≥ ' + f1(sigThreshold(S)) + 'pp 的显著偏离共 <b>' + S.sigCount + ' 馆</b>。');
    return pageHead('M2 · 份额偏离', '份额偏离', '每馆补助份额均为 1/9，观众量份额却从 3.6% 到 21.8%。偏离 = 观众量份额 − 补助份额，正 = 相对补助不足，负 = 相对补助富余。', scopePill(scope.length)) + kpis + insight + '<div class="grid">' + cards + '</div>';
  }

  // ---------- M3 ----------
  function m3Columns() {
    return [
      { key: 'museum', label: '博物馆', sort: function (r) { return r.museum; }, render: function (r) { return '<button type="button" class="museum-link" data-action="detail" data-id="' + r.m.id + '">' + esc(r.m.museum) + '</button>'; } },
      { key: 'region', label: '区域', sort: function (r) { return r.region; }, render: function (r) { return '<span class="tag region-' + r.m.regionKey + '">' + r.region + '</span>'; } },
      { key: 'tierLabel', label: '分担档次', sort: function (r) { return r.tierLabel; }, render: function (r) { return esc(r.tierLabel); } },
      { key: 'centralWan', label: '中央（万元）', align: 'right', sort: function (r) { return r.centralWan; }, render: function (r) { return f0(r.centralWan); } },
      { key: 'localWan', label: '地方（万元）', align: 'right', sort: function (r) { return r.localWan; }, render: function (r) { return f0(r.localWan); } },
      { key: 'subsidyWan', label: '合计（万元）', align: 'right', sort: function (r) { return r.subsidyWan; }, render: function (r) { return f0(r.subsidyWan); } },
      { key: 'centralShare', label: '中央占比', align: 'right', sort: function (r) { return r.centralWan / r.subsidyWan; }, render: function (r) { return f0(r.centralWan / r.subsidyWan * 100) + '%'; } },
      { key: 'centralUnitCost', label: '中央单位成本（元/人）', align: 'right', sort: function (r) { return r.centralUnitCost; }, render: function (r) { return '<b>' + f2(r.centralUnitCost) + '</b>'; } },
      { key: 'visitors', label: '观众量（万）', align: 'right', sort: function (r) { return r.visitors; }, render: function (r) { return f1(r.visitors); } }
    ];
  }
  function pageM3(scope) {
    var S = computeScope(scope, 1);
    if (!S) return pageHead('M3 · 分担结构', '分担结构', '', scopePill(0)) + emptyState();
    var cards = [
      card({
        id: 'm3_stack', title: '中央 + 地方：每馆 500 万元', subtitle: '分档只改变中央/地方出资比例，每馆到馆额恒为 500 万元', span: 'span-6', meta: { unit: '万元', source: 'S01 海报', caliber: '西部 400/100 · 中部 300/200 · 东部 250/250', missing: '0%' },
        rows: function () { return sortedRows(S.rows, 'centralUnitCost', 'desc').map(function (r) { return { '博物馆': r.museum, '区域': r.region, '分担档次': r.tierLabel, '中央(万)': r.centralWan, '地方(万)': r.localWan, '合计(万)': r.subsidyWan }; }); },
        draw: function (el) { chartBox(el, optM3Stack(S.rows), 360, chartClick, chartDblClick); }
      }),
      card({
        id: 'm3_lollipop', title: '中央资金单位观众成本', subtitle: '中央资金 ÷ 2024 观众量；全量区间 0.81—4.91 元/人', span: 'span-6', meta: { unit: '元/人', source: 'S01 海报 / S02 实验三', caliber: '中央资金 ÷ 2024 观众量', missing: '0%' },
        rows: function () { return sortedRows(S.rows, 'centralUnitCost', 'desc').map(function (r) { return { '博物馆': r.museum, '中央资金(万)': r.centralWan, '观众量(万)': r.visitors, '中央单位成本(元/人)': round(r.centralUnitCost, 4) }; }); },
        draw: function (el) { chartBox(el, optLollipop(S.rows), 360, chartClick, chartDblClick); }
      }),
      '<section class="card span-12 conclusion-card"><div class="card-body"><div class="conclusion-head"><span class="h2-badge">H2</span><div><h3>分档分担不改变 500 万元总额，因此不缓解错配</h3><p>西部 400+100、中部 300+200、东部 250+250：无论中央与地方怎么分，每馆到馆额都是 500 万元。观众量错配由“按馆均分”的定额规则造成，不是由中央/地方分担比例造成。</p></div></div>' +
        '<div class="tier-strip">' + ['west80', 'central60', 'east50'].map(function (key) {
          var tierList = M.filter(function (m) { return m.tierKey === key; });
          var regionKey = tierList[0].regionKey;
          var c = sum(tierList, function (m) { return m.centralWan; });
          var l = sum(tierList, function (m) { return m.localWan; });
          var v = sum(tierList, function (m) { return m.visitors; });
          return '<div class="tier-box" style="border-left-color:' + REGION_META[regionKey].color + '"><div class="tier-name">' + REGION_META[regionKey].label + ' · ' + (key === 'west80' ? '80% / 20%' : key === 'central60' ? '60% / 40%' : '50% / 50%') + '</div><div class="tier-nums"><span>中央 <b>' + f0(c) + '</b> 万</span><span>地方 <b>' + f0(l) + '</b> 万</span></div><div class="tier-sub">' + tierList.length + ' 馆 · 观众量 ' + f1(v) + ' 万 · 中央单位成本 ' + f2(c / v) + ' 元/人</div></div>';
        }).join('') + '</div>' +
        '<div class="conclusion-note">全量 9 馆中央资金合计 <b>' + f0(sum(M, function (m) { return m.centralWan; })) + ' 万元</b>（占 ' + f1(META.centralSharePct) + '%），地方资金合计 <b>' + f0(sum(M, function (m) { return m.localWan; })) + ' 万元</b>。分档结果只影响出资结构，不改变每馆 500 万元的到馆额；以分档替代按观众量分配，无法缩小单位补助差距。</div></div></section>',
      card({
        id: 'm3_table', title: '分担结构明细（点击表头排序）', subtitle: '每馆合计恒为 500 万元；中央占比：西部 80% · 中部 60% · 东部 50%', span: 'span-12', bodyClass: 'is-table', meta: { unit: '万元 / 元·人⁻¹', source: 'S01 海报', caliber: '2024 基准年 · 当前筛选范围', missing: '0%' },
        rows: function () { return sortedRows(S.rows, 'centralUnitCost', 'desc').map(function (r) { return { '博物馆': r.museum, '区域': r.region, '分担档次': r.tierLabel, '中央(万)': r.centralWan, '地方(万)': r.localWan, '合计(万)': r.subsidyWan, '中央占比(%)': round(r.centralWan / r.subsidyWan * 100, 1), '中央单位成本(元/人)': round(r.centralUnitCost, 4), '观众量(万)': r.visitors }; }); },
        draw: function (el) { el.innerHTML = renderTable('m3_table', m3Columns(), S.rows, { defaultKey: 'centralUnitCost', defaultDir: 'desc' }); }
      })
    ].join('');
    var insight = insightBar('每馆 500 万元总额不变；分档只改变<b>中央与地方的出资结构</b>，不会改变由定额拨付造成的单位观众补助错配。当前范围中央资金 ' + f0(S.centralTotal) + ' 万元（' + f1(S.centralTotal / S.totalSub * 100) + '%），地方资金 ' + f0(S.localTotal) + ' 万元。');
    return pageHead('M3 · 分担结构', '分担结构', '中央与地方怎么分？分档是否缓解错配？答案是否定的：分档不改变每馆 500 万元总额。', scopePill(scope.length)) + insight + '<div class="grid">' + cards + '</div>';
  }

  // ---------- M4 ----------
  function emptySim(msg, hint) {
    return '<div class="empty-state small"><div class="empty-icon">' + ICON.filter + '</div><p>' + (msg || 'w = 0：维持现行 500 万元定额，各馆增减均为 0。') + '</p><span class="empty-hint">' + (hint || '拖动上方滑杆，模拟按观众量重分配。') + '</span></div>';
  }
  function m4Columns() {
    return [
      { key: 'museum', label: '博物馆', sort: function (r) { return r.museum; }, render: function (r) { return '<button type="button" class="museum-link" data-action="detail" data-id="' + r.m.id + '">' + esc(r.museum) + '</button>'; } },
      { key: 'vShare', label: '观众量份额', align: 'right', sort: function (r) { return r.vShare; }, render: function (r) { return f1(r.vShare) + '%'; } },
      { key: 'subsidyWan', label: '原补助（万元）', align: 'right', sort: function (r) { return r.subsidyWan; }, render: function (r) { return f0(r.subsidyWan); } },
      { key: 'newSub', label: '模拟补助（万元）', align: 'right', sort: function (r) { return r.newSub; }, render: function (r) { return f1(r.newSub); } },
      { key: 'delta', label: '增减（万元）', align: 'right', sort: function (r) { return r.delta; }, render: function (r) { return '<span class="delta-num" style="color:' + SIM_COLORS[simKind(r.delta)] + '">' + signedMg(r.delta, 1) + '</span>'; } },
      { key: 'deltaPct', label: '增减率', align: 'right', sort: function (r) { return r.deltaPct; }, render: function (r) { return signedPct(r.deltaPct, 1); } },
      { key: 'kind', label: '判定', sort: function (r) { return simLabel(r.delta); }, render: function (r) { return simBadge(r.delta); } }
    ];
  }
  function renderSimKpis(scope) {
    var host = document.getElementById('simKpis');
    if (!host) return;
    var S = computeScope(scope, state.w);
    if (!S) { host.innerHTML = ''; return; }
    var maxGain = S.rows.reduce(function (a, b) { return b.delta > a.delta ? b : a; });
    var maxLoss = S.rows.reduce(function (a, b) { return b.delta < a.delta ? b : a; });
    var gainShow = maxGain.delta > 0.05, lossShow = maxLoss.delta < -0.05;
    host.innerHTML = kpiGrid([
      { label: '模拟补助总额', value: f0(S.totalSub) + ' <small>万元</small>', sub: '恒等于现行总额，仅为馆间再分配 · w = ' + state.w.toFixed(2) },
      { label: '最大增补', value: gainShow ? esc(maxGain.m.shortName) + ' ' + signedMg(maxGain.delta, 1) + ' <small>万元</small>' : '—', sub: gainShow ? signedPct(maxGain.deltaPct, 1) + ' · 观众量份额 ' + f1(maxGain.vShare) + '%' : 'w = 0：维持 500 万元定额' },
      { label: '最大核减', value: lossShow ? esc(maxLoss.m.shortName) + ' ' + signedMg(maxLoss.delta, 1) + ' <small>万元</small>' : '—', sub: lossShow ? signedPct(maxLoss.deltaPct, 1) + ' · 观众量份额 ' + f1(maxLoss.vShare) + '%' : 'w = 0：维持 500 万元定额' },
      { label: '格局', value: S.gainCount + ' 增 · ' + S.lossCount + ' 减 · ' + S.simFlatCount + ' 平', sub: '|Δ| < 10 万元记为基本持平；各馆增减合计恒为 0' }
    ]);
  }
  function updatePresetActive() {
    var btns = document.querySelectorAll('.sim-presets [data-action="w-preset"]');
    btns.forEach(function (b) {
      b.classList.toggle('active', Math.abs(parseFloat(b.dataset.w) - state.w) < 0.005);
    });
  }
  function refreshSimPage() {
    disposeCharts();
    renderSimKpis(getScope());
    Object.keys(CARDS).forEach(function (id) {
      var def = CARDS[id];
      var el = document.getElementById('body_' + def.id);
      if (el && typeof def.draw === 'function') def.draw(el, {});
    });
    updatePresetActive();
  }
  function pageM4(scope) {
    var S0 = computeScope(scope, state.w);
    if (!S0) return pageHead('M4 · 重分配模拟', '重分配模拟', '', scopePill(0)) + emptyState();
    var simPanel = '<section class="card sim-panel span-12"><div class="sim-head"><div><h3>重分配强度 w</h3><p>新补助<sub>i</sub>(w) = 500 万 × (1 − w) + 补助总额 × w × 观众量份额<sub>i</sub></p></div><div class="sim-value"><span id="wReadout">' + state.w.toFixed(2) + '</span><small>w</small></div></div>' +
      '<div class="sim-controls"><span class="sim-end">0 · 维持 500 万元定额</span><input type="range" id="wSlider" min="0" max="1" step="0.01" value="' + state.w + '" aria-label="重分配强度 w"><span class="sim-end">1 · 完全按观众量</span></div>' +
      '<div class="sim-presets"><button type="button" class="chip-btn" data-action="w-preset" data-w="0">w = 0 · 维持现状</button><button type="button" class="chip-btn" data-action="w-preset" data-w="0.5">w = 0.5</button><button type="button" class="chip-btn" data-action="w-preset" data-w="1">w = 1 · 完全重分配</button><span class="sim-note">滑杆与 w 写入 URL，刷新可复现</span></div>' +
      '<div class="sim-footnote">全量 9 馆口径下，w = 1：陕西 +480.3 万（+96.1%）、青海 −338.8 万（−67.8%），4 增 4 减 1 平。当前筛选范围 ' + S0.n + ' 馆，补助总额 ' + f0(S0.totalSub) + ' 万元。</div></section>';
    var cards = [
      card({
        id: 'm4_delta', title: '模拟增减（万元）', subtitle: '正值 = 模拟后多得，负值 = 模拟后少得；各馆增减合计恒为 0', span: 'span-6', meta: { unit: '万元', source: 'S01 基准 + 规则模拟', caliber: '新补助 = 500×(1−w) + 补助总额×w×观众份额', missing: '0%' },
        rows: function () { var S = computeScope(getScope(), state.w); return sortedRows(S.rows, 'delta', 'desc').map(function (r) { return { '博物馆': r.museum, '原补助(万)': r.subsidyWan, '模拟补助(万)': round(r.newSub, 2), '增减(万)': round(r.delta, 2), '增减率(%)': round(r.deltaPct, 2), '判定': simLabel(r.delta) }; }); },
        draw: function (el) { if (state.w <= 0.0001) { el.innerHTML = emptySim(); return; } var S = computeScope(getScope(), state.w); chartBox(el, optDelta(S.rows, S), 360, chartClick, chartDblClick); }
      }),
      card({
        id: 'm4_rank', title: '模拟后补助排名', subtitle: '每馆模拟补助；虚线为现行 500 万元/馆；单击联动，双击进馆详情', span: 'span-6', meta: { unit: '万元', source: 'S01 基准 + 规则模拟', caliber: '按 w 重算补助并按模拟补助排序', missing: '0%' },
        rows: function () { var S = computeScope(getScope(), state.w); return sortedRows(S.rows, 'newSub', 'desc').map(function (r) { return { '博物馆': r.museum, '模拟补助(万)': round(r.newSub, 2), '原补助(万)': r.subsidyWan, '增减(万)': round(r.delta, 2), '模拟排名': r.rankNew }; }); },
        draw: function (el) { if (state.w <= 0.0001) { el.innerHTML = emptySim('w = 0 时模拟补助 = 现行 500 万元/馆。', '拖动滑杆或点击上方预设值开始模拟。'); return; } var S = computeScope(getScope(), state.w); chartBox(el, optSimRank(S.rows, S), 360, chartClick, chartDblClick); }
      }),
      card({
        id: 'm4_table', title: '重分配明细（点击表头排序）', subtitle: '原补助每馆 500 万元；模拟补助合计恒等于补助总额；点击馆名进详情', span: 'span-12', bodyClass: 'is-table', meta: { unit: '万元 / % / 万分比', source: 'S01 基准 + 规则模拟', caliber: 'w 滑杆值入 URL；合计恒为补助总额', missing: '0%' },
        rows: function () { var S = computeScope(getScope(), state.w); return sortedRows(S.rows, 'delta', 'desc').map(function (r) { return { '博物馆': r.museum, '观众量份额(%)': round(r.vShare, 3), '原补助(万)': r.subsidyWan, '模拟补助(万)': round(r.newSub, 2), '增减(万)': round(r.delta, 2), '增减率(%)': round(r.deltaPct, 2), '判定': simLabel(r.delta) }; }); },
        draw: function (el) {
          var S = computeScope(getScope(), state.w);
          var total = '<tr class="total-row"><td>合计</td><td class="num">100.0%</td><td class="num">' + f0(S.totalSub) + '</td><td class="num">' + f0(S.totalSub) + '</td><td class="num">0.0</td><td class="num">0.0%</td><td>—</td></tr>';
          el.innerHTML = renderTable('m4_table', m4Columns(), S.rows, { defaultKey: 'delta', defaultDir: 'desc', totalHTML: total });
        }
      })
    ].join('');
    return pageHead('M4 · 重分配模拟', '重分配模拟', '拖动 w，从 0（维持 500 万元定额）到 1（完全按观众量）连续模拟，观察各馆增减与排名。', scopePill(scope.length)) + simPanel + '<div id="simKpis"></div><div class="grid">' + cards + '</div>';
  }
  function bindWSlider() {
    var slider = document.getElementById('wSlider');
    if (!slider) return;
    slider.addEventListener('input', function () {
      state.w = Math.round(parseFloat(slider.value) * 100) / 100;
      var readout = document.getElementById('wReadout');
      if (readout) readout.textContent = state.w.toFixed(2);
      history.replaceState(null, '', buildHash());
      refreshSimPage();
    });
  }

  // ---------- 导入对比 ----------
  function importLegendHTML() {
    function item(label, bg, border) {
      return '<span class="pal-item"><i style="background:' + bg + (border ? ';border:1px solid ' + border : '') + '"></i>' + label + '</span>';
    }
    return '<div class="pal-legend import-legend">' +
      item('平台·西部', '#2563eb') + item('平台·中部', '#14b8a6') + item('平台·东部', '#f59e0b') +
      item('导入·提供补助', IMPORT_COLOR) + item('导入·按500万估算', '#fff', IMPORT_COLOR) +
      '</div>';
  }
  function importTooltipHTML(r) {
    if (!r) return '';
    var html = '<div style="font-weight:600;margin-bottom:4px;font-size:13px">' + esc(r.name) + '<span style="color:#9a9a9a;font-weight:400"> · ' + esc(r.province) + '</span></div>';
    html += tooltipRow('来源', r.source === 'platform' ? '平台 9 馆' : '用户导入');
    html += tooltipRow('年份', r.year);
    html += tooltipRow('观众量', f1(r.visitors) + ' 万人次');
    html += tooltipRow('补助金额', f1(r.subsidy) + ' 万元');
    html += tooltipRow('单位补助', f2(r.unitSubsidy) + ' 元/人');
    html += tooltipRow('较平台均值', signedPct((r.unitSubsidy / META.meanUnitSubsidy - 1) * 100, 1));
    html += tooltipRow('补助依据', importOriginLabel(r.origin));
    if (r.source === 'platform' && r.mid) html += ttLink(r.mid);
    return html;
  }
  function optImportScatter(allRows) {
    var rowMap = {};
    allRows.forEach(function (r) { rowMap[r.rowKey] = r; });
    var platformRows = allRows.filter(function (r) { return r.source === 'platform'; });
    var givenRows = allRows.filter(function (r) { return r.source === 'import' && r.origin !== 'estimate'; });
    var estRows = allRows.filter(function (r) { return r.source === 'import' && r.origin === 'estimate'; });
    var maxV = Math.max.apply(null, allRows.map(function (r) { return r.visitors; }).concat([1]));
    var maxU = Math.max.apply(null, allRows.map(function (r) { return r.unitSubsidy; }).concat([1]));
    var series = [];
    series.push({
      type: 'scatter', name: '平台 9 馆', z: 3, symbol: 'circle', symbolSize: 13, itemStyle: { color: '#64748b' },
      labelLayout: { hideOverlap: true },
      data: platformRows.map(function (r, i) {
        return {
          value: [r.visitors, round(r.unitSubsidy, 4)], rowId: r.rowKey, mid: r.mid, name: r.shortName,
          itemStyle: { color: REGION_META[r.regionKey].color, borderColor: '#fff', borderWidth: 1.5 },
          label: { show: true, position: i % 2 === 0 ? 'top' : 'bottom', formatter: r.shortName, color: '#4a4a4a', fontSize: 11, distance: 6 }
        };
      }),
      markLine: {
        symbol: 'none', silent: true, lineStyle: { type: 'dashed', color: REF_COLOR },
        label: { formatter: '平台均值 ' + f2(META.meanUnitSubsidy), position: 'insideStartTop', color: REF_TEXT, fontSize: 10.5, distance: 4 },
        data: [{ yAxis: round(META.meanUnitSubsidy, 4) }]
      }
    });
    if (givenRows.length) {
      series.push({
        type: 'scatter', name: '导入·提供补助', z: 4, symbol: 'diamond', symbolSize: 16,
        itemStyle: { color: IMPORT_COLOR, borderColor: '#fff', borderWidth: 1.5 },
        labelLayout: { hideOverlap: true },
        data: givenRows.map(function (r, i) {
          return {
            value: [r.visitors, round(r.unitSubsidy, 4)], rowId: r.rowKey, name: r.name,
            itemStyle: { color: IMPORT_COLOR, borderColor: '#fff', borderWidth: 1.5 },
            label: { show: true, position: i % 2 === 0 ? 'top' : 'bottom', formatter: truncateImportName(r.name, 8), color: IMPORT_TEXT, fontSize: 11, fontWeight: 700, distance: 7 }
          };
        })
      });
    }
    if (estRows.length) {
      series.push({
        type: 'scatter', name: '导入·按500万估算', z: 4, symbol: 'diamond', symbolSize: 16,
        itemStyle: { color: '#fff', borderColor: IMPORT_COLOR, borderWidth: 1.5 },
        labelLayout: { hideOverlap: true },
        data: estRows.map(function (r, i) {
          return {
            value: [r.visitors, round(r.unitSubsidy, 4)], rowId: r.rowKey, name: r.name,
            itemStyle: { color: '#fff', borderColor: IMPORT_COLOR, borderWidth: 1.5 },
            label: { show: true, position: i % 2 === 0 ? 'top' : 'bottom', formatter: truncateImportName(r.name, 8), color: IMPORT_TEXT, fontSize: 11, fontWeight: 700, distance: 7 }
          };
        })
      });
    }
    return {
      grid: { left: 12, right: 28, top: 46, bottom: 42, containLabel: true },
      legend: { top: 4, left: 0, itemWidth: 12, itemHeight: 10, itemGap: 14, textStyle: { color: '#525252', fontSize: 11.5 }, data: series.map(function (s) { return s.name; }) },
      tooltip: tt({ trigger: 'item', formatter: function (p) { return importTooltipHTML(rowMap[p.data.rowId]); } }),
      xAxis: valAxis({ name: '观众量（万人次）', nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: '#8a8a8a', fontSize: 11 }, min: 0, max: Math.ceil(maxV * 1.1 / 50) * 50 }),
      yAxis: valAxis({ name: '单位补助（元/人）', nameTextStyle: { color: '#8a8a8a', fontSize: 11 }, min: 0, max: Math.ceil(maxU * 1.16) }),
      series: series
    };
  }
  function optImportRank(allRows) {
    var rowMap = {};
    allRows.forEach(function (r) { rowMap[r.rowKey] = r; });
    var ordered = sortedRows(allRows, 'unitSubsidy', 'desc').slice(0, 24);
    var maxU = Math.max.apply(null, ordered.map(function (r) { return r.unitSubsidy; }).concat([1]));
    return {
      grid: { left: 8, right: 62, top: 14, bottom: 8, containLabel: true },
      tooltip: tt({
        trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: function (ps) { return importTooltipHTML(rowMap[ps[0].data.rowId]); }
      }),
      xAxis: valAxis({ name: '元/人', nameTextStyle: { color: '#8a8a8a', fontSize: 11 }, max: Math.ceil(maxU * 1.18) }),
      yAxis: catAxis(ordered.map(function (r) { return r.source === 'platform' ? r.shortName : '◆ ' + truncateImportName(r.name, 8); }), { inverse: true, axisLabel: { color: '#3a3a3a', fontSize: 11 } }),
      series: [{
        type: 'bar', barWidth: 16,
        data: ordered.map(function (r) {
          var isImp = r.source === 'import';
          var fill = isImp ? (r.origin === 'estimate' ? '#ffffff' : IMPORT_COLOR) : REGION_META[r.regionKey].color;
          return {
            value: round(r.unitSubsidy, 4), rowId: r.rowKey, mid: r.mid, name: r.name,
            itemStyle: { color: fill, borderColor: isImp && r.origin === 'estimate' ? IMPORT_COLOR : (isImp ? '#ffffff' : 'transparent'), borderWidth: isImp ? 1.2 : 0, borderRadius: [0, 5, 5, 0] },
            label: { show: true, position: 'right', formatter: f2(r.unitSubsidy), color: '#2f2f2f', fontSize: 11, fontWeight: 600 }
          };
        }),
        markLine: {
          symbol: 'none', silent: true, lineStyle: { type: 'dashed', color: REF_COLOR, width: 1.5 },
          label: { show: false }, data: [{ xAxis: round(META.meanUnitSubsidy, 4) }]
        }
      }]
    };
  }
  function importTableColumns() {
    return [
      { key: 'source', label: '来源', sort: function (r) { return r.source; }, render: function (r) { return '<span class="tag ' + (r.source === 'platform' ? 'platform' : 'imported') + '">' + (r.source === 'platform' ? '平台' : '导入') + '</span>'; } },
      { key: 'name', label: '博物馆', sort: function (r) { return r.name; }, render: function (r) { return r.source === 'platform' ? '<button type="button" class="museum-link" data-action="detail" data-id="' + r.mid + '">' + esc(r.name) + '</button>' : '<span class="imp-name">' + esc(r.name) + '</span>'; } },
      { key: 'province', label: '省份', sort: function (r) { return r.province; }, render: function (r) { return esc(r.province); } },
      { key: 'region', label: '区域', sort: function (r) { return r.region; }, render: function (r) { return esc(r.region); } },
      { key: 'year', label: '年份', align: 'right', sort: function (r) { return r.year; }, render: function (r) { return String(r.year); } },
      { key: 'visitors', label: '观众量（万）', align: 'right', sort: function (r) { return r.visitors; }, render: function (r) { return f1(r.visitors); } },
      { key: 'subsidy', label: '补助（万）', align: 'right', sort: function (r) { return r.subsidy; }, render: function (r) { return f1(r.subsidy); } },
      { key: 'unitSubsidy', label: '单位补助（元/人）', align: 'right', sort: function (r) { return r.unitSubsidy; }, render: function (r) { return '<b>' + f2(r.unitSubsidy) + '</b>'; } },
      { key: 'vsMean', label: '较平台均值', align: 'right', sort: function (r) { return r.unitSubsidy - META.meanUnitSubsidy; }, render: function (r) { return signedPct((r.unitSubsidy / META.meanUnitSubsidy - 1) * 100, 1); } },
      { key: 'origin', label: '补助依据', sort: function (r) { return importOriginLabel(r.origin); }, render: function (r) { return '<span class="imp-origin">' + importOriginLabel(r.origin) + '</span>'; } }
    ];
  }
  function pageImport() {
    var imported = importState.rows;
    var hasData = importState.hasData && imported.length > 0;
    var allRows = hasData ? importCombinedRows() : [];
    var feedback = '';
    if (importState.errors.length) {
      feedback += '<div class="import-feedback error"><span class="import-feedback-title">解析问题（' + importState.errors.length + '）</span><ul>' + importState.errors.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    }
    if (importState.warnings.length) {
      feedback += '<div class="import-feedback warn"><span class="import-feedback-title">提示（' + importState.warnings.length + '）</span><ul>' + importState.warnings.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    }
    if (hasData) {
      feedback += '<div class="import-feedback ok">已导入 <b>' + imported.length + '</b> 馆' + (importState.fileName ? ' · ' + esc(importState.fileName) : '') + (importState.errors.length ? ' · 跳过 ' + importState.errors.length + ' 行' : '') + '</div>';
    }
    var panel = '<div class="import-layout">' +
      '<section class="card import-box"><header class="card-head"><div class="card-head-text"><h3 class="card-title">上传 / 粘贴其他博物馆数据</h3><p class="card-sub">CSV / Excel 首行必须为表头；CSV 支持逗号或制表符分隔、UTF-8 / GBK 自动识别；Excel 支持 .xlsx / .xls / .xlsm，默认读取第一个非空工作表；数据只在本地解析，不会上传。</p></div></header><div class="card-body">' +
      '<div class="import-drop" id="importDrop"><div class="import-drop-inner"><div class="import-drop-icon">' + ICON.data + '</div><div><b>拖拽 CSV / Excel 文件到这里</b>，或 <label class="btn primary small import-file-btn">选择文件<input type="file" id="importFile" accept=".csv,.txt,.tsv,.xlsx,.xls,.xlsm,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" class="import-file-input"></label><span class="import-file-name">' + (ui.importFileName ? esc(ui.importFileName) : '未选择文件') + '</span></div></div></div>' +
      '<div class="import-paste-label">或直接粘贴 CSV 文本（第一行为表头）</div>' +
      '<textarea id="importText" class="import-textarea" rows="7" spellcheck="false" placeholder="博物馆名称,省份,年份,区域,观众量(万人次),补助金额(万元),单位补助(元/人),备注...">' + esc(ui.importText || '') + '</textarea>' +
      '<div class="import-actions"><button type="button" class="btn primary" data-action="import-parse">解析并对比</button><button type="button" class="btn ghost" data-action="import-sample">填入示例并对比</button><button type="button" class="btn ghost" data-action="import-template">下载示例 CSV</button>' + (hasData ? '<button type="button" class="btn ghost import-clear" data-action="import-clear">清除导入数据</button>' : '') + '</div>' +
      feedback + '</div></section>' +
      '<section class="card import-guide"><header class="card-head"><div class="card-head-text"><h3 class="card-title">导入格式与对比口径</h3><p class="card-sub">最少只需填“博物馆名称”和“观众量”；其余列可选。</p></div></header><div class="card-body import-guide-body">' +
      '<div class="import-format"><span>必需列</span><code>博物馆名称</code><code>观众量</code>（万人次）</div>' +
      '<div class="import-format"><span>可选列</span><code>省份</code><code>年份</code><code>区域</code><code>补助金额</code>（万元）<code>单位补助</code>（元/人）<code>备注</code></div>' +
      '<ul class="import-rules">' +
      '<li><b>补助怎么取：</b>优先使用“补助金额”，其次使用“单位补助”，两者都为空时按平台口径 <b>500 万元/馆</b>估算并在结果中标注。</li>' +
      '<li><b>单位：</b>观众量默认按“万人次”；若表头写的是“人次 / 人数”且不含“万”，会自动换算为万人次。补助默认按“万元”，也支持“元 / 亿元”表头。</li>' +
      '<li><b>Excel：</b>支持 .xlsx / .xls / .xlsm；第一行必须是表头，默认读取第一个非空工作表；请避免在表头之前放标题行，合并单元格或双重表头可能导致解析异常。</li>' +
      '<li><b>别名：</b>支持“博物馆 / 馆名 / museum”“年参观量”“补助 / subsidy”等常见写法；表头不区分大小写。</li>' +
      '<li><b>限制：</b>一次最多导入 ' + IMPORT_MAX_ROWS + ' 馆；空行自动忽略，格式错误的行会跳过并列出原因。</li>' +
      '<li><b>隔离性：</b>导入数据独立于平台 9 馆数据，不会写回 CSV 或 data.js，也不会改变平台原有页面。</li>' +
      '<li><b>保存范围：</b>只保存在当前页面会话中，刷新后清空；如需长期保存请保留原 CSV / Excel 文件。</li>' +
      '</ul><div class="import-platform-ref"><div><span>平台基准</span><b>' + META.n + ' 馆 · ' + f1(META.totalVisitorsWan) + ' 万人次</b></div><div><span>单位补助均值</span><b>' + f2(META.meanUnitSubsidy) + ' 元/人</b></div><div><span>平台区间</span><b>' + f2(META.minUnitSubsidy) + '—' + f2(META.maxUnitSubsidy) + ' 元/人</b></div></div>' +
      '</div></section></div>';
    var head = pageHead('IMPORT & COMPARE', '导入对比', '上传或粘贴其他博物馆的观众量与补助数据，与平台 9 家省级馆同屏比较观众量、单位补助和相对均值。', '<span class="scope-pill">平台 9 馆' + (hasData ? ' + 导入 ' + imported.length + ' 馆' : ' · 等待导入') + '</span>');
    if (!hasData) {
      return head + panel + '<section class="card import-empty"><div class="card-body"><div class="empty-state small"><div class="empty-icon">' + ICON.filter + '</div><p>还没有导入数据。可以点击“填入示例并对比”立即查看效果，或按上方格式上传 CSV / Excel 或粘贴 CSV 文本。</p><span class="empty-hint">导入数据只保存在当前页面会话中，刷新后清空。</span></div></div></section>';
    }
    var impTotalV = sum(imported, function (r) { return r.visitors; });
    var impTotalSub = sum(imported, function (r) { return r.subsidy; });
    var impMean = impTotalV > 0 ? impTotalSub / impTotalV : 0;
    var meanDiff = (impMean / META.meanUnitSubsidy - 1) * 100;
    var above = imported.filter(function (r) { return r.unitSubsidy > META.meanUnitSubsidy; }).length;
    var estimatedCount = imported.filter(function (r) { return r.origin === 'estimate'; }).length;
    var kpis = kpiGrid([
      { label: '导入馆数', value: imported.length + ' <small>馆</small>', sub: '平台基准 ' + META.n + ' 馆 · 跳过 ' + importState.errors.length + ' 行' },
      { label: '导入观众量合计', value: f1(impTotalV) + ' <small>万人次</small>', sub: '平台 9 馆 ' + f1(META.totalVisitorsWan) + ' 万人次' },
      { label: '导入单位补助均值', value: f2(impMean) + ' <small>元/人</small>', sub: '平台均值 ' + f2(META.meanUnitSubsidy) + ' 元/人 · ' + (meanDiff >= 0 ? '高 ' : '低 ') + f1(Math.abs(meanDiff)) + '%' },
      { label: '高于平台均值', value: above + ' <small>/ ' + imported.length + ' 馆</small>', sub: '单位补助 > ' + f2(META.meanUnitSubsidy) + ' 元/人' + (estimatedCount ? '；估算补助 ' + estimatedCount + ' 馆' : '') }
    ]);
    var rankSorted = sortedRows(allRows, 'unitSubsidy', 'desc');
    var rankSubtitle = '按单位补助从高到低排序' + (rankSorted.length > 24 ? '；图中显示前 24 馆，完整数据见明细表' : '') + '；虚线为平台均值 ' + f2(META.meanUnitSubsidy) + ' 元/人';
    var cards = [
      card({
        id: 'imp_scatter', title: '观众量 × 单位补助：平台 vs 导入', subtitle: '圆点 = 平台 9 馆；菱形 = 导入馆（白底菱形表示补助按 500 万元估算）；虚线为平台均值', span: 'span-7', meta: { unit: '万人次 / 元·人⁻¹', source: '平台 S01/S02 + 用户导入', caliber: '单位补助 = 补助金额 ÷ 观众量；平台均值 ' + f2(META.meanUnitSubsidy) + ' 元/人', missing: '—' },
        rows: function () { return importTableRows(allRows); },
        draw: function (el) { chartBox(el, optImportScatter(allRows), 430, null, chartDblClick); }
      }),
      card({
        id: 'imp_rank', title: '单位补助排名：平台 + 导入', subtitle: rankSubtitle, span: 'span-5', meta: { unit: '元/人', source: '平台 S01/S02 + 用户导入', caliber: '平台馆按 500 万元/馆；导入馆按用户数据或估算', missing: '—' },
        rows: function () { return importTableRows(allRows); },
        draw: function (el) { var sorted = sortedRows(allRows, 'unitSubsidy', 'desc'); var shown = sorted.slice(0, 24); var h = Math.min(900, Math.max(360, shown.length * 28 + 56)); chartBox(el, optImportRank(allRows), h, null, chartDblClick, importLegendHTML()); }
      }),
      card({
        id: 'imp_table', title: '平台 × 导入 明细（点击表头排序）', subtitle: '完整列出平台 9 馆与全部导入馆；平台馆名可点击进入馆详情', span: 'span-12', bodyClass: 'is-table', meta: { unit: '万人次 / 万元 / 元·人⁻¹', source: '平台 S01/S02 + 用户导入', caliber: '导入数据的补助依据见末列；未提供补助时按 500 万元/馆估算', missing: '—' },
        rows: function () { return importTableRows(allRows); },
        draw: function (el) { el.innerHTML = renderTable('imp_table', importTableColumns(), allRows, { defaultKey: 'unitSubsidy', defaultDir: 'desc' }); }
      })
    ].join('');
    return head + panel + kpis + '<div class="grid">' + cards + '</div>';
  }

  // ---------- 馆详情 ----------
  function detailHistoryRows(m) {
    return m.history.map(function (h, i) {
      var prev = i > 0 ? m.history[i - 1].visitors : null;
      return {
        year: h.year, visitors: h.visitors,
        yoy: prev ? (h.visitors / prev - 1) * 100 : null,
        segment: h.segment, sourceId: h.sourceId,
        used: h.year === 2024 ? '是（基准年）' : '否（仅趋势参考）', note: h.note
      };
    });
  }
  function pageDetail(scope) {
    var m = byId[state.m] || byId.shaanxi;
    if (!m) return pageHead('馆详情', '馆详情', '', '') + emptyState();
    var vsMean = (m.unitSubsidy / META.meanUnitSubsidy - 1) * 100;
    var centralUnits = M.map(function (x) { return x.centralUnitCost; });
    var detailTop = '<div class="detail-top"><div class="detail-nav"><button type="button" class="btn ghost small" data-action="detail-step" data-step="-1">‹ 上一馆</button><select id="detailSelect" class="detail-select" aria-label="选择博物馆">' +
      M.map(function (x) { return '<option value="' + x.id + '" ' + (x.id === m.id ? 'selected' : '') + '>' + esc(x.museum) + '</option>'; }).join('') +
      '</select><button type="button" class="btn ghost small" data-action="detail-step" data-step="1">下一馆 ›</button></div><span class="detail-scope">筛选条件保留 · 当前范围 ' + scope.length + ' / 9 馆</span></div>';
    var kpis = kpiGrid([
      { label: '2024 观众量', value: f1(m.visitors) + ' <small>万人次</small>', sub: '9 馆中第 ' + m.rankVisitors + ' 名 · 占 ' + f1(m.visitorShare) + '%' },
      { label: '单位补助', value: f2(m.unitSubsidy) + ' <small>元/人</small>', sub: '九馆均值 ' + f2(META.meanUnitSubsidy) + ' · ' + (vsMean >= 0 ? '高 ' : '低 ') + f1(Math.abs(vsMean)) + '%' },
      { label: '补助与分担', value: f0(m.subsidyWan) + ' <small>万元</small>', sub: '中央 ' + f0(m.centralWan) + ' · 地方 ' + f0(m.localWan) + '（' + esc(m.tierLabel) + '）' },
      { label: '中央资金单位成本', value: f2(m.centralUnitCost) + ' <small>元/人</small>', sub: '九馆区间 ' + f2(Math.min.apply(null, centralUnits)) + '—' + f2(Math.max.apply(null, centralUnits)) + ' 元/人' }
    ]);
    var cards = [
      card({
        id: 'dt_trend', title: '观众量趋势（2019—2024）', subtitle: '2019—2023 为历史参考；2024 为海报基准年；大点为 2024', span: 'span-7', styleTool: true, meta: { unit: '万人次', source: 'S02 实验三 / S01 海报', caliber: '2019—2023 仅趋势参考；2024 基准年', missing: '0%' },
        rows: function () { return detailHistoryRows(m).map(function (r) { return { '年份': r.year, '观众量(万)': r.visitors, '同比(%)': r.yoy == null ? null : round(r.yoy, 2), '口径': r.segment, '来源': r.sourceId }; }); },
        draw: function (el) { chartBox(el, optTrend(m), 340, function (p) { if (p && p.data && p.data.mid) gotoDetail(p.data.mid); }); }
      }),
      card({
        id: 'dt_split', title: '500 万元分担结构', subtitle: '中央 ' + f0(m.centralWan) + ' 万元 + 地方 ' + f0(m.localWan) + ' 万元（' + esc(m.tierLabel) + '）；分档不改变总额', span: 'span-5', meta: { unit: '万元', source: 'S01 海报', caliber: '每馆 500 万元定额；分档比例', missing: '0%' },
        rows: function () { return [{ '资金来源': '中央资金', '金额(万元)': m.centralWan, '占比(%)': round(m.centralWan / m.subsidyWan * 100, 1), '分担档次': m.tierLabel }, { '资金来源': '地方资金', '金额(万元)': m.localWan, '占比(%)': round(m.localWan / m.subsidyWan * 100, 1), '分担档次': m.tierLabel }]; },
        draw: function (el) { chartBox(el, optSplit(m), 340); }
      }),
      card({
        id: 'dt_compare', title: '与九馆均值 / 同档均值对比', subtitle: '单位补助与中央资金单位观众成本；同档均值按相同分担档次加权', span: 'span-7', meta: { unit: '元/人', source: 'S01 海报 / S02 实验三', caliber: '均值 = 资金合计 ÷ 观众量合计；同档加权', missing: '0%' },
        rows: function () { return detailCompareRows(m).map(function (r) { return { '对标': r.label, '单位补助(元/人)': round(r.unit, 4), '中央资金单位成本(元/人)': round(r.central, 4) }; }); },
        draw: function (el) { chartBox(el, optCompare(m), 330); }
      }),
      '<section class="card span-5"><header class="card-head"><div class="card-head-text"><h3 class="card-title">来源与口径</h3><p class="card-sub">本馆数据来源、反推口径与待校核事项</p></div></header><div class="card-body caliber-body"><ul class="caliber-list">' +
        '<li><b>2024 观众量</b>：' + esc(m.note) + '</li>' +
        '<li><b>历史观众量</b>：2019—2023 取实验三清洗件（S02），仅作趋势参考，不参与补助、份额与重分配。</li>' +
        '<li><b>补助与分担</b>：每馆 500 万元；' + esc(m.tierLabel) + '（中央 ' + f0(m.centralWan) + ' 万元、地方 ' + f0(m.localWan) + ' 万元）；来源 S01。</li>' +
        '<li><b>单位补助</b>：500 ÷ ' + f1(m.visitors) + ' = ' + f2(m.unitSubsidy) + ' 元/人；海报标注 ' + f2(m.unitSubsidyPoster) + ' 元/人，自洽。</li>' +
        '<li><b>中央单位成本</b>：' + f0(m.centralWan) + ' ÷ ' + f1(m.visitors) + ' = ' + f2(m.centralUnitCost) + ' 元/人。</li>' +
        '</ul><p class="caliber-foot">风险提示：观众量为反推值；宁夏观众量口径（119.9 vs 130.6 万）、陕西 w=1 显示值（+480.3 vs +481 万）待确认。n=9，仅做规则计算与相关描述，不做因果推断。</p></div></section>',
      card({
        id: 'dt_history', title: '逐年观众量与口径（点击表头排序）', subtitle: '2019—2023 仅作趋势参考；2024 为基准年，参与全部错配计算', span: 'span-12', bodyClass: 'is-table', meta: { unit: '万人次 / %', source: 'S02 实验三 / S01 海报', caliber: '2024 基准年 + 2019—2023 历史参考', missing: '0%' },
        rows: function () { return detailHistoryRows(m).map(function (r) { return { '年份': r.year, '观众量(万)': r.visitors, '同比(%)': r.yoy == null ? null : round(r.yoy, 2), '口径': r.segment, '来源': r.sourceId, '是否参与错配计算': r.used }; }); },
        draw: function (el) {
          var cols = [
            { key: 'year', label: '年份', sort: function (r) { return r.year; }, render: function (r) { return String(r.year); } },
            { key: 'visitors', label: '观众量（万）', align: 'right', sort: function (r) { return r.visitors; }, render: function (r) { return f1(r.visitors); } },
            { key: 'yoy', label: '同比', align: 'right', sort: function (r) { return r.yoy == null ? -999 : r.yoy; }, render: function (r) { return r.yoy == null ? '—' : signedPct(r.yoy, 1); } },
            { key: 'segment', label: '口径', sort: function (r) { return r.segment; }, render: function (r) { return r.segment === '基准年' ? '<span class="tag base">基准年</span>' : '<span class="tag hist">历史参考</span>'; } },
            { key: 'sourceId', label: '来源', sort: function (r) { return r.sourceId; }, render: function (r) { return r.sourceId; } },
            { key: 'used', label: '是否参与错配计算', sort: function (r) { return r.used; }, render: function (r) { return r.used; } }
          ];
          el.innerHTML = renderTable('dt_history', cols, detailHistoryRows(m), { defaultKey: 'year', defaultDir: 'asc' });
        }
      })
    ].join('');
    return pageHead('MUSEUM DETAIL · 2024 基准年', esc(m.museum), esc(m.province) + ' · ' + REGION_META[m.regionKey].label + ' · 分担档次 ' + esc(m.tierLabel), '<button type="button" class="btn ghost" data-action="back">' + ICON.back + ' 返回</button>') + detailTop + kpis + '<div class="grid">' + cards + '</div>';
  }

  // ---------- 数据说明 ----------
  function pageData(scope) {
    var full = META;
    var shaanxi = byId.shaanxi, qinghai = byId.qinghai;
    var dataDict = [
      ['id', '文本', '馆代码，与历史观众量表关联', '—', '实验三整理'],
      ['province', '文本', '省份', '—', '实验三 / 民政区划'],
      ['museum', '文本', '馆名（官方名称）', '—', '海报 / 实验三'],
      ['region / tier_label', '文本', '区域与分担档次（西部 80/20、中部 60/40、东部 50/50）', '—', 'S01 海报'],
      ['central_wan', '数值', '中央资金', '万元', 'S01 海报'],
      ['local_wan', '数值', '地方资金', '万元', 'S01 海报'],
      ['subsidy_wan', '数值', '每馆补助总额', '万元', 'S01 海报（每馆 500）'],
      ['visitors_2024_wan', '数值', '2024 年观众量', '万人次', '海报单位补助反推'],
      ['unit_subsidy_poster', '数值', '海报标注的单位补助', '元/人', 'S01 海报'],
      ['unitSubsidy', '派生', '单位补助 = 补助 ÷ 观众量', '元/人', '页面计算'],
      ['visitorShare', '派生', '观众量份额 = 本馆 ÷ 九馆合计', '%', '页面计算'],
      ['subsidyShare', '派生', '补助份额 = 本馆 ÷ 九馆合计（全量每馆 11.1%）', '%', '页面计算'],
      ['deviationPp', '派生', '份额偏离 = 观众量份额 − 补助份额', 'pp', '页面计算'],
      ['centralUnitCost', '派生', '中央资金单位成本 = 中央资金 ÷ 观众量', '元/人', '页面计算'],
      ['history', '派生', '2019—2023 历史观众量 + 2024 基准值', '万人次', 'S02 / S01']
    ];
    var dictRows = dataDict.map(function (r) { return '<tr><td><code>' + esc(r[0]) + '</code></td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td>' + esc(r[3]) + '</td><td>' + esc(r[4]) + '</td></tr>'; }).join('');
    var sourceRows = SOURCES.map(function (s) { return '<tr><td><b>' + esc(s.id) + '</b></td><td>' + esc(s.title) + '<div class="muted-line">' + esc(s.location) + '</div></td><td>' + esc(s.type) + '</td><td>' + esc(s.usage) + '</td><td>' + esc(s.accessed) + '</td><td>' + esc(s.note) + '</td></tr>'; }).join('');
    var tierRows = [
      ['现行定额造成单位补助差距', '规则可复算：9 馆补助均 500 万元，观众量 81.4—495.1 万；均值 1.98 元/人，极差 6.1 倍', '<span class="tag gain">可直接引用</span>', '作为问题事实与平台出发点；引用时注明 2024 基准年'],
      ['按观众量重分配可缩小单位补助差距', '规则模拟：w=0→1 时模拟补助向观众量份额收敛；假设观众量为真、补助总额 4,500 万元不变、无行为反应', '<span class="tag need">可直接模拟</span>', '只陈述规则计算结果，不做因果或政策效果判断'],
      ['宁夏 119.9 万 vs 130.6 万；陕西 +480.3 vs +481 万', '两类数值均见于海报或对话记录，目前无法判定哪套为准', '<span class="tag rich">需先校核</span>', '正式版前由数据提供方确认口径'],
      ['观众量变化原因、补助的激励效果', 'n=9、单年基准、无对照/外生冲击；2019—2023 仅有趋势参考数据', '<span class="tag flat">不宜据此判断</span>', '需要多年面板与识别策略；当前平台不做推断']
    ];
    var tierHTML = tierRows.map(function (r) { return '<tr><td><b>' + r[0] + '</b></td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td></tr>'; }).join('');
    var linkRows = [
      ['任意图表数据项', '单击', '联动筛选', '同页其他组件（真实筛选重算）', 'museums=…'],
      ['任意图表数据项', '双击 / tooltip「查看馆详情」', '跳转', '馆详情', 'm=…；筛选保留'],
      ['表格馆名', '单击', '跳转', '馆详情', 'm=…；筛选保留'],
      ['总览 · 区域梯队', '单击区域', '下钻', '区域梯队自身（区域 → 馆）', 'drill=west/central/east'],
      ['总览 · 区域梯队', '面包屑「全部区域」', '上钻', '恢复区域合计视图', '清除 drill'],
      ['M4 · w 滑杆', 'input', '重算', '本页增减条、模拟排名与明细表', 'w=0.00—1.00'],
      ['总览 · 小倍数 / 馆详情 · 趋势', '调色板图标', '打开样式面板', '折线颜色、线型、线宽、数据点、平滑（实时预览）', '无；保存到 localStorage'],
      ['任意卡片', '放大', '弹层', '同组件放大视图', '无（关闭后恢复）'],
      ['任意卡片', '查看数据', '右侧抽屉', '物理明细 + 导出 CSV', '无'],
      ['任意卡片', '导出', '下载 CSV', '本地文件（含 BOM，可 Excel 打开）', '无'],
      ['全局', 'Esc', '关闭浮层；无浮层时清除联动', '联动筛选 / 区域下钻', '清除 museums、drill']
    ];
    var linkHTML = linkRows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td><td><code>' + esc(r[4]) + '</code></td></tr>'; }).join('');
    var docs = '';
    docs += '<section class="doc-card"><h3 id="doc-1">1 · 数据字典</h3><p>原始字段只读入 CSV；页面计算字段由 <code>tools/gen_data.py</code> 生成到 <code>site/data/data.js</code>。页面显示做四舍五入，data.js 保留计算精度。</p><div class="table-wrap"><table class="data-table"><thead><tr><th>字段</th><th>类型</th><th>定义 / 公式</th><th>单位</th><th>来源</th></tr></thead><tbody>' + dictRows + '</tbody></table></div></section>';
    docs += '<section class="doc-card"><h3 id="doc-2">2 · 来源表</h3><p>全部数据来自本地文件，不依赖网络；来源编号与 S01—S04 对应。</p><div class="table-wrap"><table class="data-table"><thead><tr><th>编号</th><th>来源</th><th>类型</th><th>用途</th><th>访问 / 核对日期</th><th>备注</th></tr></thead><tbody>' + sourceRows + '</tbody></table></div></section>';
    docs += '<section class="doc-card"><h3 id="doc-3">3 · 公式与复算示例</h3><div class="formula-grid">' +
      '<div class="formula"><div class="formula-title">单位补助</div><code>单位补助 = 补助总额 ÷ 观众量</code><p>陕西：500 ÷ ' + f1(shaanxi.visitors) + ' = <b>' + f2(shaanxi.unitSubsidy) + '</b> 元/人；青海：500 ÷ ' + f1(qinghai.visitors) + ' = <b>' + f2(qinghai.unitSubsidy) + '</b> 元/人</p></div>' +
      '<div class="formula"><div class="formula-title">补助份额</div><code>补助份额 = 本馆补助 ÷ 4,500 万元</code><p>500 ÷ 4,500 = <b>' + f1(full.shareEachPct) + '%</b>（每馆均等）</p></div>' +
      '<div class="formula"><div class="formula-title">份额偏离</div><code>偏离(pp) = 观众量份额 − 补助份额</code><p>陕西：21.8% − 11.1% = <b>+10.7pp</b>；青海：3.6% − 11.1% = <b>−7.5pp</b></p></div>' +
      '<div class="formula"><div class="formula-title">平均单位补助</div><code>均值 = 补助总额 ÷ 观众量合计</code><p>4,500 ÷ 2,272.7 = <b>' + f2(full.meanUnitSubsidy) + '</b> 元/人</p></div>' +
      '<div class="formula"><div class="formula-title">中央资金单位成本</div><code>中央成本 = 中央资金 ÷ 观众量</code><p>青海：400 ÷ 81.4 = <b>' + f2(qinghai.centralUnitCost) + '</b>；陕西：400 ÷ 495.1 = <b>' + f2(shaanxi.centralUnitCost) + '</b> 元/人</p></div>' +
      '<div class="formula"><div class="formula-title">重分配模拟</div><code>新补助(w) = 500×(1−w) + 4,500×w×观众量份额</code><p>w=1 时陕西：4,500 × ' + f1(shaanxi.visitorShare) + '% = ' + f1(shaanxi.visitors * 4500 / 2272.7) + ' 万元 → <b>+480.3 万元（+96.1%）</b></p></div>' +
      '</div></section>';
    docs += '<section class="doc-card"><h3 id="doc-4">4 · 清洗记录与口径处理</h3><ul class="doc-list">' +
      '<li><b>2026-12-16 范围确认</b>：只做 9 家省级馆、2024 基准年；45 馆全景与地图不在本平台范围。</li>' +
      '<li><b>2024 观众量</b>：由海报单位补助反推（500 万 ÷ 元/人），保留 1 位小数；陕西取 495.1 万，使 9 馆合计闭合 2,272.7 万。</li>' +
      '<li><b>宁夏口径</b>：海报提示 130.6 万（2025 年度答卷反算），但 4.17 元/人对应 119.9 万；试用版沿用 119.9 万，与海报图表自洽，待确认。</li>' +
      '<li><b>历史观众量</b>：2019—2023 复用实验三清洗件（S02；本机取自《45家博物馆数据》九家省级馆逐年值），仅用于小倍数与馆详情趋势，不参与补助、份额与模拟。</li>' +
      '<li><b>补助与分担</b>：每馆 500 万元；中央/地方 = 400/100（西部）、300/200（中部）、250/250（东部）。</li>' +
      '<li><b>分类阈值</b>：显著偏离 = 基准份额 × 50%（全量 5.55pp，页面显示 5.5pp）；基本持平 = 基准份额 × 2%（全量 0.22pp，M2 中甘肃判平）；模拟增减 |Δ| &lt; 10 万元记基本持平（M4 中甘肃 −5.0 万判平）。</li>' +
      '<li><b>2023→2024 涨跌</b>：两段观众量口径可能不一致，只作趋势参考，不据此推断政策效果。</li>' +
      '<li><b>取整</b>：页面展示做四舍五入，合计值由未取整数计算后再展示；个别分项相加与合计可能有 0.1 的显示尾差。</li>' +
      '</ul></section>';
    docs += '<section class="doc-card"><h3 id="doc-5">5 · 实施判断三档表</h3><p>把“事实、模拟、待校核、不可判定”分开，避免把规则模拟读成因果结论。</p><div class="table-wrap"><table class="data-table"><thead><tr><th>判断</th><th>证据 / 依据</th><th>档位</th><th>使用建议</th></tr></thead><tbody>' + tierHTML + '</tbody></table></div></section>';
    docs += '<section class="doc-card"><h3 id="doc-6">6 · 联动配置表（FineBI 式交互）</h3><div class="table-wrap"><table class="data-table"><thead><tr><th>来源组件</th><th>事件</th><th>动作</th><th>目标</th><th>状态 / URL</th></tr></thead><tbody>' + linkHTML + '</tbody></table></div></section>';
    docs += '<section class="doc-card"><h3 id="doc-7">7 · 已知偏差与风险</h3><ul class="doc-list">' +
      '<li><b>样本范围</b>：平台只做 9 家省级馆，与实验文档“45 家、≥10 家馆藏”不符；以海报“样本选择”说明理由（9 家省级馆是免费开放补助政策的核心对象，45 馆可作后续扩展）。</li>' +
      '<li><b>观众量为反推值</b>：除宁夏外由海报单位补助反推，反推值的舍入误差会影响单位补助与排名，正式版应替换为馆级明细数据。</li>' +
      '<li><b>宁夏</b>：119.9 万与海报提示的 130.6 万存在口径差异，当前沿用 119.9 万。</li>' +
      '<li><b>陕西 w=1</b>：精确份额计算为 +480.3 万，海报按 21.8% 份额记 +481 万；页面显示 +480.3 万，正式版可改。</li>' +
      '<li><b>年份覆盖</b>：补助、份额与模拟为单年 2024；2019—2023 只作趋势参考；2024 观众量来自海报，不等同于馆方年终统计口径。</li>' +
      '<li><b>未做地图</b>：海报平台形态未列地图，9 馆每省 1 家，信息与排名条重复。</li>' +
      '<li><b>不做因果推断</b>：n=9、单年基准，无对照与外生冲击；只报规则计算与相关关系。</li>' +
      '</ul></section>';
    docs += '<section class="doc-card"><h3 id="doc-8">8 · 可复现性与文件清单</h3><p>纯静态离线页面：双击 <code>site/index.html</code> 即可打开，无需服务器或网络。数据链：CSV → <code>tools/gen_data.py</code> → <code>site/data/data.js</code>；独立校验：<code>tools/validate.py</code>。</p>' +
      '<pre class="code-block">python tools/gen_data.py\npython tools/validate.py</pre>' +
      '<p>校验结果：<b>48 项全部 PASS</b>（详见 <code>VERIFY.md</code>）；结构完整性另行检查。当前数据生成日期：' + esc(full.generatedAt) + '；平台版本：' + esc(full.version) + '。</p>' +
      '<ul class="doc-list"><li><code>site/index.html</code> — 平台入口（标题栏、过滤组件行、7 页渲染）</li><li><code>site/assets/app.js</code> — 路由、状态、7 页渲染、联动 / 跳转 / 钻取 / 组件工具</li><li><code>site/assets/styles.css</code> — 现代浅色数据看板样式与响应式</li><li><code>site/assets/echarts.min.js</code> — 本地 ECharts 5.5.1（约 1.0 MB）</li><li><code>site/data/*.csv</code>、<code>data.js</code> — 清洗数据、历史观众量、来源表、页面内嵌数据</li><li><code>tools/gen_data.py</code>、<code>tools/validate.py</code> — 数据构建与 48 项独立复算</li><li><code>README.md</code>、<code>VERIFY.md</code> — 运行说明与校验输出</li></ul></section>';
    docs += '<section class="doc-card subtle"><h3>待确认事项（正式版定稿前）</h3><ol class="doc-list"><li>9 馆明细数据文件（2024 观众量、补助标准与中央/地方分担逐馆值、来源 URL 与访问日期；有 2022—2025、开放天数、临展、馆舍、馆藏更好）。</li><li>宁夏观众量口径：119.9 万还是 130.6 万。</li><li>陕西 w=1 显示值：+480.3 万（精确）还是 +481 万（对齐海报）。</li><li>6 馆实际到馆额是否在馆详情作校核字段展示。</li><li>数据年份覆盖（单年 2024 还是 2022—2025 多年）。</li><li>是否需要在线发布链接（默认仅离线版本）。</li><li>确认 “fin bi” 即帆软 FineBI 6.x。</li></ol></section>';
    return pageHead('DATA & METHOD', '数据说明', '数据字典、来源、公式复算、清洗记录、实施判断三档表与联动配置。', '<span class="scope-pill">数据基准 2024 · 9 馆</span>') +
      '<div class="doc-stack">' + docs + '</div>';
  }

  // ---------- 完整报告导出 ----------
  var REPORT_STYLE = [
    ':root { --ink: #0f172a; --muted: #64748b; --line: #e2e8f0; --blue: #2563eb; --violet: #7c3aed; --teal: #0f766e; --amber: #b45309; --rose: #be123c; }',
    '* { box-sizing: border-box; }',
    'html, body { margin: 0; padding: 0; }',
    'body { background: #eef2f7; color: var(--ink); font-family: "Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Segoe UI", sans-serif; font-size: 13px; line-height: 1.7; -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
    '.report-tools { position: sticky; top: 0; z-index: 20; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 20px; background: rgba(255, 255, 255, .94); border-bottom: 1px solid var(--line); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }',
    '.report-tools .note { font-size: 11.5px; color: #64748b; line-height: 1.5; }',
    '.report-tools button { border: 0; cursor: pointer; border-radius: 9px; padding: 8px 16px; background: #2563eb; color: #fff; font-weight: 700; font-size: 12.5px; box-shadow: 0 4px 12px rgba(37, 99, 235, .22); }',
    '.report-tools button:hover { background: #1d4ed8; }',
    '.report { width: 1040px; max-width: calc(100% - 32px); margin: 26px auto 34px; background: #fff; border-radius: 18px; box-shadow: 0 20px 60px rgba(15, 23, 42, .12); overflow: hidden; }',
    '.report-inner { padding: 38px 46px 32px; }',
    '.r-cover { padding: 2px 0 26px; border-bottom: 2px solid #0f172a; }',
    '.r-cover::before { content: ""; display: block; height: 6px; width: 126px; border-radius: 999px; background: linear-gradient(90deg, #2563eb, #14b8a6, #f59e0b, #e11d48); margin-bottom: 22px; }',
    '.r-topline { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 22px; }',
    '.r-brand { display: flex; align-items: center; gap: 10px; font-size: 12px; color: #475569; font-weight: 600; letter-spacing: .2px; }',
    '.r-logo { width: 28px; height: 28px; border-radius: 8px; background: #0f172a; color: #fff; display: inline-flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; flex: 0 0 auto; }',
    '.r-badge { display: inline-flex; align-items: center; padding: 3px 10px; border-radius: 999px; background: #eff6ff; color: #1d4ed8; font-size: 11px; font-weight: 700; border: 1px solid #bfdbfe; white-space: nowrap; }',
    '.r-eyebrow { font-size: 11px; letter-spacing: 2px; color: #2563eb; font-weight: 700; margin-bottom: 8px; }',
    '.r-cover h1 { margin: 0; font-size: 34px; line-height: 1.32; letter-spacing: .2px; color: #0f172a; font-weight: 800; }',
    '.r-subtitle { margin: 12px 0 0; max-width: 760px; color: #475569; font-size: 13.5px; line-height: 1.85; }',
    '.r-meta-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-top: 22px; }',
    '.r-meta-box { background: #f8fafc; border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; min-width: 0; }',
    '.r-meta-box span { display: block; font-size: 10.5px; color: #64748b; margin-bottom: 2px; }',
    '.r-meta-box b { font-size: 12px; color: #0f172a; font-weight: 700; line-height: 1.6; word-break: break-word; }',
    '.r-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }',
    '.r-chip { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: #475569; background: #f1f5f9; border: 1px solid var(--line); border-radius: 999px; padding: 2px 9px; }',
    '.r-chip b { color: #0f172a; }',
    '.r-toc { display: flex; flex-wrap: wrap; gap: 7px 16px; margin: 18px 0 2px; padding: 11px 14px; background: #f8fafc; border: 1px solid var(--line); border-radius: 10px; font-size: 11.5px; }',
    '.r-toc a { color: #334155; text-decoration: none; white-space: nowrap; }',
    '.r-toc a:hover { color: #2563eb; text-decoration: underline; }',
    '.r-section { margin-top: 34px; }',
    '.r-sec-head { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 14px; }',
    '.r-sec-num { flex: 0 0 auto; width: 38px; height: 38px; border-radius: 10px; background: #eff6ff; border: 1px solid #bfdbfe; color: #1d4ed8; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800; letter-spacing: .5px; margin-top: 2px; }',
    '.r-sec-head h2 { margin: 0; font-size: 21px; line-height: 1.35; font-weight: 800; color: #0f172a; }',
    '.r-sec-head p { margin: 4px 0 0; color: #64748b; font-size: 12px; line-height: 1.7; }',
    '.r-lead { background: #f8fafc; border-left: 3px solid #2563eb; border-radius: 0 9px 9px 0; padding: 10px 14px; margin: 10px 0 14px; color: #334155; font-size: 12.5px; line-height: 1.8; }',
    '.r-subhead { font-size: 14px; margin: 18px 0 6px; color: #0f172a; font-weight: 800; }',
    '.r-callout { background: #fff7ed; border: 1px solid #fed7aa; border-left: 4px solid #d97706; border-radius: 10px; padding: 12px 15px; margin: 12px 0; font-size: 12.5px; line-height: 1.8; color: #7c2d12; }',
    '.r-callout.blue { background: #eff6ff; border-color: #bfdbfe; border-left-color: #2563eb; color: #1e3a8a; }',
    '.r-callout.purple { background: #f5f3ff; border-color: #ddd6fe; border-left-color: #7c3aed; color: #4c1d95; }',
    '.r-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin: 14px 0 8px; }',
    '.r-kpi { background: #f8fafc; border: 1px solid var(--line); border-radius: 11px; padding: 12px 13px; }',
    '.r-kpi .l { font-size: 10.5px; color: #64748b; }',
    '.r-kpi .v { font-size: 21px; line-height: 1.35; font-weight: 800; color: #0f172a; margin-top: 2px; }',
    '.r-kpi .v small { font-size: 11px; font-weight: 600; color: #64748b; margin-left: 2px; }',
    '.r-kpi .s { font-size: 10.5px; color: #64748b; margin-top: 2px; line-height: 1.5; }',
    '.r-findings { display: grid; grid-template-columns: 1fr; gap: 8px; margin: 14px 0 6px; padding: 0; list-style: none; }',
    '.r-findings li { display: flex; gap: 10px; align-items: flex-start; background: #fff; border: 1px solid var(--line); border-radius: 10px; padding: 10px 13px; font-size: 12.5px; line-height: 1.8; color: #334155; }',
    '.r-findings .n { flex: 0 0 auto; width: 22px; height: 22px; border-radius: 50%; background: #0f172a; color: #fff; display: inline-flex; align-items: center; justify-content: center; font-size: 10.5px; font-weight: 700; margin-top: 2px; }',
    '.r-figure { margin: 12px 0 16px; padding: 0; break-inside: avoid; }',
    '.r-figure img { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 10px; background: #fff; }',
    '.r-figure figcaption { margin-top: 7px; color: #64748b; font-size: 11.5px; line-height: 1.7; }',
    '.r-figure figcaption b { color: #334155; font-weight: 700; }',
    '.r-table-wrap { overflow-x: auto; margin: 10px 0 14px; border: 1px solid var(--line); border-radius: 10px; }',
    '.r-table { width: 100%; border-collapse: collapse; font-size: 11.5px; line-height: 1.55; }',
    '.r-table th { background: #f1f5f9; color: #334155; font-weight: 700; text-align: left; padding: 8px 9px; border-bottom: 1px solid #cbd5e1; white-space: nowrap; }',
    '.r-table td { padding: 7px 9px; border-bottom: 1px solid #eef2f7; color: #1e293b; vertical-align: middle; }',
    '.r-table tr:last-child td { border-bottom: 0; }',
    '.r-table td.num, .r-table th.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }',
    '.r-table tr.r-total td { background: #f8fafc; font-weight: 700; border-top: 1px solid #cbd5e1; }',
    '.r-table-note { font-size: 11px; color: #64748b; margin: 2px 0 14px; line-height: 1.7; }',
    '.r-tag { display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 999px; font-size: 10px; font-weight: 700; line-height: 1.6; white-space: nowrap; }',
    '.r-tag.west { background: #dbeafe; color: #1d4ed8; }',
    '.r-tag.central { background: #ccfbf1; color: #0f766e; }',
    '.r-tag.east { background: #fef3c7; color: #b45309; }',
    '.r-tag.need { background: #f5f3ff; color: #6d28d9; }',
    '.r-tag.need-sig { background: #ede9fe; color: #5b21b6; }',
    '.r-tag.rich { background: #ecfeff; color: #0e7490; }',
    '.r-tag.rich-sig { background: #cffafe; color: #0e7490; }',
    '.r-tag.gain { background: #dcfce7; color: #166534; }',
    '.r-tag.loss { background: #ffe4e6; color: #be123c; }',
    '.r-tag.flat { background: #f1f5f9; color: #64748b; }',
    '.r-tag.imported { background: #ede9fe; color: #6d28d9; }',
    '.r-tag.platform { background: #f1f5f9; color: #475569; }',
    '.r-sm-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 10px 0 8px; }',
    '.r-sm-card { border: 1px solid var(--line); border-radius: 10px; background: #fafafa; padding: 7px 8px 4px; break-inside: avoid; }',
    '.r-sm-head { display: flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 700; color: #334155; margin-bottom: 2px; }',
    '.r-sm-head i { width: 7px; height: 7px; border-radius: 50%; display: inline-block; flex: 0 0 auto; }',
    '.r-sm-head span { margin-left: auto; font-size: 10px; color: #64748b; font-weight: 600; }',
    '.r-sm-card img { display: block; width: 100%; height: auto; }',
    '.r-notes { margin: 8px 0 0; padding-left: 18px; color: #334155; font-size: 12px; line-height: 1.85; }',
    '.r-notes li { margin: 3px 0; }',
    '.r-notes b { color: #0f172a; }',
    '.r-source-table { font-size: 11px; }',
    '.r-foot { margin-top: 30px; padding-top: 14px; border-top: 1px solid var(--line); display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; color: #64748b; font-size: 11px; line-height: 1.7; }',
    '.r-foot b { color: #334155; }',
    '@media print {',
    '  @page { size: A4; margin: 12mm 11mm; }',
    '  html, body { background: #fff; }',
    '  .no-print { display: none !important; }',
    '  .report { width: auto; max-width: none; margin: 0; border-radius: 0; box-shadow: none; overflow: visible; }',
    '  .report-inner { padding: 0; }',
    '  .r-section { margin-top: 24px; }',
    '  .r-cover h1 { font-size: 28px; }',
    '  .r-figure, .r-sm-card, .r-kpis, .r-meta-grid, .r-findings li, .r-callout { break-inside: avoid; }',
    '  .r-table tr { break-inside: avoid; }',
    '  .r-table thead { display: table-header-group; }',
    '  .r-table-wrap { overflow: visible; }',
    '  .r-sm-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }',
    '  .r-toc { display: flex; }',
    '  .r-toc a { color: inherit; text-decoration: none; }',
    '}'
  ].join('\n');

  function reportPad(n) { return n < 10 ? '0' + n : String(n); }
  function reportNow() {
    var d = new Date();
    var y = d.getFullYear(), m = reportPad(d.getMonth() + 1), day = reportPad(d.getDate());
    var hh = reportPad(d.getHours()), mm = reportPad(d.getMinutes());
    return { date: y + '-' + m + '-' + day, time: hh + ':' + mm, stamp: y + m + day + '_' + hh + mm, full: y + '-' + m + '-' + day + ' ' + hh + ':' + mm };
  }
  function reportTag(label, cls) {
    return '<span class="r-tag ' + cls + '">' + esc(label) + '</span>';
  }
  function reportTable(headers, numericCols, rows, foot) {
    var th = headers.map(function (h, i) { return '<th' + (numericCols.indexOf(i) >= 0 ? ' class="num"' : '') + '>' + h + '</th>'; }).join('');
    var body = rows.map(function (r) {
      return '<tr>' + r.map(function (c, i) { return '<td' + (numericCols.indexOf(i) >= 0 ? ' class="num"' : '') + '>' + c + '</td>'; }).join('') + '</tr>';
    }).join('');
    if (foot) body += '<tr class="r-total">' + foot.map(function (c, i) { return '<td' + (numericCols.indexOf(i) >= 0 ? ' class="num"' : '') + '>' + c + '</td>'; }).join('') + '</tr>';
    return '<div class="r-table-wrap"><table class="r-table"><thead><tr>' + th + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  function renderReportChart(option, width, height) {
    width = width || 900; height = height || 360;
    var host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-12000px;top:0;width:' + width + 'px;height:' + height + 'px;background:#ffffff;';
    document.body.appendChild(host);
    var inst = null;
    try {
      inst = echarts.init(host, 'dsh', { renderer: 'svg', width: width, height: height });
      option.animation = false;
      if (option.animationDuration != null) option.animationDuration = 0;
      inst.setOption(option, { notMerge: true });
      var url = inst.getDataURL({ type: 'svg', backgroundColor: '#ffffff' });
      if (!url || url.indexOf('data:image') !== 0) url = inst.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' });
      return url;
    } finally {
      if (inst) { try { inst.dispose(); } catch (e) { /* noop */ } }
      if (host.parentNode) host.parentNode.removeChild(host);
    }
  }
  function reportScopeChips(scope) {
    var chips = ['<span class="r-chip">当前范围：<b>' + scope.length + ' / 9 馆</b></span>'];
    if (state.region !== 'all') chips.push('<span class="r-chip">区域：<b>' + esc(REGION_META[state.region].label) + '</b></span>');
    if (state.tier !== 'all') {
      var t = TIER_OPTIONS.filter(function (x) { return x.key === state.tier; })[0];
      chips.push('<span class="r-chip">分担档次：<b>' + esc(t ? t.label : state.tier) + '</b></span>');
    }
    if (state.museums.length) {
      var names = state.museums.map(function (id) { return byId[id] ? byId[id].museum : id; });
      var label = names.length <= 3 ? names.join('、') : names.slice(0, 3).join('、') + ' 等 ' + names.length + ' 馆';
      chips.push('<span class="r-chip">博物馆：<b>' + esc(label) + '</b></span>');
    }
    return chips.join('');
  }
  function buildReportHTML(scope) {
    var S = computeScope(scope, 1);
    if (!S) return '';
    var w = Math.min(1, Math.max(0, Number(state.w) || 0));
    var Ssim = computeScope(scope, w);
    var rowsByUnit = sortedRows(S.rows, 'unitSubsidy', 'desc');
    var rowsByDev = sortedRows(S.rows, 'dev', 'desc');
    var maxR = rowsByUnit[0], minR = rowsByUnit[rowsByUnit.length - 1];
    var maxDev = rowsByDev[0], minDev = rowsByDev[rowsByDev.length - 1];
    var maxGain = Ssim.rows.reduce(function (a, b) { return b.delta > a.delta ? b : a; });
    var maxLoss = Ssim.rows.reduce(function (a, b) { return b.delta < a.delta ? b : a; });
    var gainShow = maxGain.delta > 0.05, lossShow = maxLoss.delta < -0.05;
    var hasImp = importState.hasData && importState.rows.length > 0;
    var importRows = hasImp ? sortedRows(importState.rows.slice(), 'unitSubsidy', 'desc') : [];
    var impTotalV = hasImp ? sum(importRows, function (r) { return r.visitors; }) : 0;
    var impTotalS = hasImp ? sum(importRows, function (r) { return r.subsidy; }) : 0;
    var impMean = impTotalV ? impTotalS / impTotalV : 0;
    var impDiff = META.meanUnitSubsidy ? (impMean / META.meanUnitSubsidy - 1) * 100 : 0;
    var impAbove = hasImp ? importRows.filter(function (r) { return r.unitSubsidy > META.meanUnitSubsidy; }).length : 0;
    var impEst = hasImp ? importRows.filter(function (r) { return r.origin === 'estimate'; }).length : 0;
    var now = reportNow();
    var figNo = 0;
    function fig(option, height, caption, note) {
      figNo++;
      var url = renderReportChart(option, 900, height || 360);
      return '<figure class="r-figure"><img src="' + esc(url) + '" alt="' + esc(caption) + '"><figcaption><b>图 ' + figNo + '　' + esc(caption) + '</b>' + (note ? '　' + esc(note) : '') + '</figcaption></figure>';
    }
    function sec(id, num, title, lead, body) {
      return '<section class="r-section" id="' + id + '"><div class="r-sec-head"><div class="r-sec-num">' + num + '</div><div><h2>' + title + '</h2>' + (lead ? '<p>' + lead + '</p>' : '') + '</div></div>' + body + '</section>';
    }
    var regionAgg = ['west', 'central', 'east'].map(function (key) {
      var list = scope.filter(function (m) { return m.regionKey === key; });
      if (!list.length) return null;
      var v = sum(list, function (m) { return m.visitors; });
      var sub = sum(list, function (m) { return m.subsidyWan; });
      return { key: key, label: REGION_META[key].label, count: list.length, visitors: v, subsidy: sub, unit: sub / v };
    }).filter(Boolean);

    var findings = [];
    findings.push('现行 <b>500 万元/馆</b>定额下，' + (S.n === 9 ? '9 家省级馆' : '当前范围 ' + S.n + ' 馆') + '单位补助均值 <b>' + f2(S.meanUnit) + '</b> 元/人：最高 <b>' + esc(maxR.m.shortName) + ' ' + f2(maxR.unitSubsidy) + '</b>，最低 <b>' + esc(minR.m.shortName) + ' ' + f2(minR.unitSubsidy) + '</b>，极差 <b>' + f1(S.unitRange) + ' 倍</b>。');
    findings.push('份额错配：<b>' + S.needCount + ' 馆偏不足</b>（观众量份额高于补助份额）、<b>' + S.richCount + ' 馆偏富余</b>、<b>' + S.flatCount + ' 馆基本持平</b>；偏离绝对值合计 <b>' + f1(S.absDevSum) + 'pp</b>，最大正偏离为 <b>' + esc(maxDev.m.shortName) + ' ' + pp(maxDev.dev) + '</b>，最大负偏离为 <b>' + esc(minDev.m.shortName) + ' ' + pp(minDev.dev) + '</b>。');
    findings.push('分档分担不改变每馆 500 万元总额：当前范围中央资金 <b>' + f0(S.centralTotal) + ' 万元</b>（占 ' + f1(S.centralTotal / S.totalSub * 100) + '%）、地方资金 <b>' + f0(S.localTotal) + ' 万元</b>；分档只改变出资结构，不缓解错配。');
    findings.push('重分配模拟 <b>w = ' + w.toFixed(2) + '</b>：补助总额维持 <b>' + f0(Ssim.totalSub) + ' 万元</b>；<b>' + Ssim.gainCount + ' 增 · ' + Ssim.lossCount + ' 减 · ' + Ssim.simFlatCount + ' 平</b>' + (gainShow ? '；最大增补 ' + esc(maxGain.m.shortName) + ' ' + signedMg(maxGain.delta, 1) + ' 万元' : '') + (lossShow ? '，最大核减 ' + esc(maxLoss.m.shortName) + ' ' + signedMg(maxLoss.delta, 1) + ' 万元' : '') + '。');
    if (hasImp) findings.push('导入对比：本次导入 <b>' + importRows.length + '</b> 家外部馆，单位补助均值 <b>' + f2(impMean) + '</b> 元/人，较平台均值 ' + (impDiff >= 0 ? '高 ' : '低 ') + f1(Math.abs(impDiff)) + '%；<b>' + impAbove + ' / ' + importRows.length + '</b> 家高于平台均值' + (impEst ? '；其中 ' + impEst + ' 家补助为按 500 万元估算' : '') + '。');

    var kpis = '<div class="r-kpis">' +
      '<div class="r-kpi"><div class="l">补助总额</div><div class="v">' + f0(S.totalSub) + ' <small>万元</small></div><div class="s">' + S.n + ' 馆 · 每馆 500 万元定额</div></div>' +
      '<div class="r-kpi"><div class="l">2024 观众量合计</div><div class="v">' + f1(S.totalV) + ' <small>万人次</small></div><div class="s">当前范围 ' + S.n + ' 馆合计</div></div>' +
      '<div class="r-kpi"><div class="l">单位补助均值</div><div class="v">' + f2(S.meanUnit) + ' <small>元/人</small></div><div class="s">补助总额 ÷ 观众量合计</div></div>' +
      '<div class="r-kpi"><div class="l">单位补助极差</div><div class="v">' + f1(S.unitRange) + ' <small>倍</small></div><div class="s">最高 ' + f2(maxR.unitSubsidy) + ' · 最低 ' + f2(minR.unitSubsidy) + '</div></div>' +
      '</div>';
    var findingsHTML = '<ol class="r-findings">' + findings.map(function (x, i) { return '<li><span class="n">' + (i + 1) + '</span><div>' + x + '</div></li>'; }).join('') + '</ol>';

    var regionRows = regionAgg.map(function (a) { return [reportTag(a.label, a.key), String(a.count), f1(a.visitors), f0(a.subsidy), f2(a.unit)]; });
    var regionTable = reportTable(['区域', '馆数', '观众量（万）', '补助（万）', '单位补助（元/人）'], [1, 2, 3, 4], regionRows);
    var smMuseums = M.filter(function (m) { return scope.indexOf(m) >= 0; });
    var smHTML = '<div class="r-sm-grid">' + smMuseums.map(function (m) {
      var url = renderReportChart(miniOption(m, REGION_META[m.regionKey].color, true), 330, 165);
      return '<div class="r-sm-card"><div class="r-sm-head"><i style="background:' + REGION_META[m.regionKey].color + '"></i>' + esc(m.shortName) + '<span>2024：' + f1(m.visitors) + ' 万</span></div><img src="' + esc(url) + '" alt="' + esc(m.museum) + '观众量趋势"></div>';
    }).join('') + '</div>';
    figNo++;
    var smFigure = '<figure class="r-figure">' + smHTML + '<figcaption><b>图 ' + figNo + '　当前范围 ' + smMuseums.length + ' 馆观众量小倍数（2019—2024）</b>　每馆一条折线；2024 为海报基准年，2019—2023 仅历史参考。</figcaption></figure>';

    var sec01 = sec('sec-01', '01', '总体格局：差距与错配', '先看总体：每馆 500 万元定额下，单位补助与观众量呈反向关系；并观察 9 馆观众量的年度走势。',
      kpis + '<h3 class="r-subhead">核心发现</h3>' + findingsHTML +
      '<h3 class="r-subhead">单位补助与观众量</h3>' +
      fig(optRank(rowsByUnit, S), 350, '单位补助排名（2024 基准年）', '虚线为当前范围均值 ' + f2(S.meanUnit) + ' 元/人；最高 ' + maxR.m.shortName + ' ' + f2(maxR.unitSubsidy) + '，最低 ' + minR.m.shortName + ' ' + f2(minR.unitSubsidy) + '。') +
      fig(optScatter(S.rows, S), 350, '观众量 × 单位补助', '圆点按区域着色；虚线为均值 ' + f2(S.meanUnit) + ' 元/人；单位补助 = 500 万元 ÷ 观众量。') +
      '<h3 class="r-subhead">区域梯队</h3>' + regionTable +
      '<h3 class="r-subhead">观众量趋势（2019—2024）</h3>' + smFigure);

    var m1Rows = rowsByUnit.map(function (r) {
      return [esc(r.museum), reportTag(r.region, r.m.regionKey), f1(r.visitors), '第 ' + r.rankV + ' 名', f2(r.unitSubsidy), '第 ' + r.rankU + ' 名', signedMg(r.rankU - r.rankV, 0), signedPct((r.unitSubsidy / S.meanUnit - 1) * 100, 1)];
    });
    var m1Table = reportTable(['博物馆', '区域', '2024 观众量（万）', '观众量排名', '单位补助（元/人）', '单位补助排名', '名次差', '较均值'], [2, 3, 4, 5, 6, 7], m1Rows);
    var sec02 = sec('sec-02', '02', '排名与名次倒挂', '在每馆补助相同的情况下，观众量越高的馆单位补助越低，两个排名的名次一一反向。',
      fig(optRankCompare(S.rows, S), 440, '观众量排名 — 单位补助排名（名次对比图）', '蓝色圆点 = 观众量排名，紫色菱形 = 单位补助排名；横轴 1—9，越靠左名次越高；连线越长，名次倒挂越明显。') +
      '<h3 class="r-subhead">单位补助与名次明细</h3>' + m1Table +
      '<p class="r-table-note">名次差 = 单位补助排名 − 观众量排名；正值表示单位补助排名相对靠后（即观众量排名更靠前）。</p>');

    var m2Rows = rowsByDev.map(function (r) {
      var k = devKind(r.dev, S);
      return [esc(r.museum), f1(r.sShare) + '%', f1(r.vShare) + '%', '<span style="color:' + DEV_COLORS[k] + ';font-weight:700">' + pp(r.dev) + '</span>', reportTag(devLabel(r.dev, S), k), f2(r.unitSubsidy), f1(r.visitors)];
    });
    var m2Table = reportTable(['博物馆', '补助份额', '观众量份额', '偏离（pp）', '判定', '单位补助（元/人）', '2024 观众量（万）'], [1, 2, 3, 5, 6], m2Rows);
    var sec03 = sec('sec-03', '03', '份额偏离：谁应增补、谁可核减', '补助份额按馆均分，观众量份额则高度不均；偏离 = 观众量份额 − 补助份额，正为相对补助不足、负为相对补助富余。',
      fig(optDumbbell(rowsByDev, S), 430, '补助份额 ↔ 观众量份额', '灰色圆点 = 每馆均等的补助份额，彩色圆点 = 观众量份额；标签为偏离（pp）；偏离越大说明份额错配越明显。') +
      fig(optStackedShare(rowsByDev, S), 310, '100% 堆叠对比', '上条为补助份额（每馆均等），下条为观众量份额；色块 = 博物馆。') +
      fig(optDevBars(rowsByDev, S), 310, '份额偏离（pp）', '正值 = 相对补助不足、建议增补；负值 = 相对补助富余、可核减；虚线为 ±显著阈值。') +
      '<h3 class="r-subhead">份额偏离明细</h3>' + m2Table +
      '<p class="r-table-note">判定规则：显著偏离 = 基准份额的 50%；基本持平 = 基准份额的 2%；该规则为经验阈值，并非统计显著性检验。</p>');

    var m3Rows = sortedRows(S.rows, 'centralUnitCost', 'desc').map(function (r) {
      return [esc(r.museum), reportTag(r.region, r.m.regionKey), esc(r.tierLabel), f0(r.centralWan), f0(r.localWan), f0(r.subsidyWan), f0(r.centralWan / r.subsidyWan * 100) + '%', f2(r.centralUnitCost), f1(r.visitors)];
    });
    var m3Table = reportTable(['博物馆', '区域', '分担档次', '中央（万）', '地方（万）', '合计（万）', '中央占比', '中央单位成本（元/人）', '观众量（万）'], [3, 4, 5, 6, 7, 8], m3Rows);
    var sec04 = sec('sec-04', '04', '分担结构：分档不改变总额', '中央与地方的分担比例因区域而异，但每馆到馆额均为 500 万元；分档只改变出资结构，不改变单位补助错配。',
      fig(optM3Stack(S.rows), 370, '中央 + 地方：每馆补助构成（万元）', '西部 400/100、中部 300/200、东部 250/250；每馆合计恒为 500 万元。') +
      fig(optLollipop(S.rows), 370, '中央资金单位观众成本（元/人）', '中央资金 ÷ 2024 观众量；用于观察中央资金的使用效率，不改变补助总额。') +
      '<div class="r-callout blue"><b>H2 · 分档分担不改变 500 万元总额，因此不缓解错配。</b><br>当前范围中央资金合计 <b>' + f0(S.centralTotal) + ' 万元</b>（占 ' + f1(S.centralTotal / S.totalSub * 100) + '%），地方资金合计 <b>' + f0(S.localTotal) + ' 万元</b>；无论中央与地方如何分摊，每馆到馆额始终为 500 万元，观众量错配由“按馆均分”的定额规则造成。</div>' +
      '<h3 class="r-subhead">分担结构明细</h3>' + m3Table);

    var m4Rows = sortedRows(Ssim.rows, 'delta', 'desc').map(function (r) {
      var k = simKind(r.delta);
      return [esc(r.museum), f1(r.vShare) + '%', f0(r.subsidyWan), f1(r.newSub), '<span style="color:' + SIM_COLORS[k] + ';font-weight:700">' + signedMg(r.delta, 1) + '</span>', signedPct(r.deltaPct, 1), reportTag(simLabel(r.delta), k)];
    });
    var m4Table = reportTable(['博物馆', '观众量份额', '原补助（万）', '模拟补助（万）', '增减（万）', '增减率', '判定'], [1, 2, 3, 4, 5], m4Rows,
      ['合计', '100.0%', f0(Ssim.totalSub), f0(Ssim.totalSub), '0.0', '0.0%', '—']);
    var m4Kpis = '<div class="r-kpis">' +
      '<div class="r-kpi"><div class="l">模拟补助总额</div><div class="v">' + f0(Ssim.totalSub) + ' <small>万元</small></div><div class="s">恒等于现行总额；w = ' + w.toFixed(2) + '</div></div>' +
      '<div class="r-kpi"><div class="l">最大增补</div><div class="v">' + (gainShow ? esc(maxGain.m.shortName) + ' ' + signedMg(maxGain.delta, 1) : '—') + (gainShow ? ' <small>万元</small>' : '') + '</div><div class="s">' + (gainShow ? signedPct(maxGain.deltaPct, 1) + ' · 观众量份额 ' + f1(maxGain.vShare) + '%' : 'w = 0：维持现行') + '</div></div>' +
      '<div class="r-kpi"><div class="l">最大核减</div><div class="v">' + (lossShow ? esc(maxLoss.m.shortName) + ' ' + signedMg(maxLoss.delta, 1) : '—') + (lossShow ? ' <small>万元</small>' : '') + '</div><div class="s">' + (lossShow ? signedPct(maxLoss.deltaPct, 1) + ' · 观众量份额 ' + f1(maxLoss.vShare) + '%' : 'w = 0：维持现行') + '</div></div>' +
      '<div class="r-kpi"><div class="l">模拟格局</div><div class="v">' + Ssim.gainCount + ' <small>增</small> · ' + Ssim.lossCount + ' <small>减</small> · ' + Ssim.simFlatCount + ' <small>平</small></div><div class="s">|Δ| &lt; 10 万元记为基本持平</div></div>' +
      '</div>';
    var m4Charts = w > 0.0001
      ? fig(optDelta(Ssim.rows, Ssim), 360, '模拟增减（万元）', '正值 = 模拟后多得，负值 = 模拟后少得；各馆增减合计恒为 0；w = ' + w.toFixed(2) + '。') + fig(optSimRank(Ssim.rows, Ssim), 360, '模拟后补助排名（万元）', '每馆模拟补助；虚线为现行 500 万元/馆；w = ' + w.toFixed(2) + '。')
      : '<div class="r-callout"><b>w = 0：维持现行 500 万元/馆定额。</b><br>各馆模拟补助与现行补助相同，增减均为 0；本报告未绘制增减图与模拟排名图。可在平台 M4 页面调整 w 后重新导出。</div>';
    var sec05 = sec('sec-05', '05', '重分配模拟（w = ' + w.toFixed(2) + '）', '按公式 新补助(w) = 500×(1−w) + 补助总额×w×观众量份额 连续模拟；w 从 0（维持现状）到 1（完全按观众量分配）。',
      m4Kpis + m4Charts +
      '<div class="r-callout"><b>读图提示：</b>该模拟为规则推演，不是政策效果预测；假设观众量给定、补助总额 4,500 万元不变、无行为反应。模拟结果仅体现“按公式重新分配”的算术结果。</div>' +
      '<h3 class="r-subhead">重分配明细</h3>' + m4Table +
      '<p class="r-table-note">合计行由未取整数计算后展示，个别分项相加可能与合计存在 0.1 尾差；模拟补助合计恒等于原补助总额。</p>');

    var sec06 = '';
    if (hasImp) {
      var combined = importCombinedRows();
      var impTableRows = importRows.map(function (r) {
        var diff = (r.unitSubsidy / META.meanUnitSubsidy - 1) * 100;
        return [esc(r.name), esc(r.province), String(r.year), esc(r.region), f1(r.visitors), f1(r.subsidy), f2(r.unitSubsidy), signedPct(diff, 1), reportTag(importOriginLabel(r.origin), r.origin === 'estimate' ? 'flat' : 'imported')];
      });
      var impTable = reportTable(['博物馆', '省份', '年份', '区域', '观众量（万）', '补助（万）', '单位补助（元/人）', '较平台均值', '补助依据'], [2, 4, 5, 6, 7], impTableRows);
      var impKpis = '<div class="r-kpis">' +
        '<div class="r-kpi"><div class="l">导入馆数</div><div class="v">' + importRows.length + ' <small>馆</small></div><div class="s">平台基准 9 馆 · 顶部导入字段自动识别</div></div>' +
        '<div class="r-kpi"><div class="l">导入观众量合计</div><div class="v">' + f1(impTotalV) + ' <small>万人次</small></div><div class="s">平台 9 馆 ' + f1(META.totalVisitorsWan) + ' 万人次</div></div>' +
        '<div class="r-kpi"><div class="l">导入单位补助均值</div><div class="v">' + f2(impMean) + ' <small>元/人</small></div><div class="s">平台均值 ' + f2(META.meanUnitSubsidy) + ' 元/人 · ' + (impDiff >= 0 ? '高 ' : '低 ') + f1(Math.abs(impDiff)) + '%</div></div>' +
        '<div class="r-kpi"><div class="l">高于平台均值</div><div class="v">' + impAbove + ' <small>/ ' + importRows.length + ' 馆</small></div><div class="s">' + (impEst ? '估算补助 ' + impEst + ' 馆' : '全部为提供值') + '</div></div>' +
        '</div>';
      sec06 = sec('sec-06', '06', '附：用户导入数据对比', '本报告包含导出时的用户导入数据快照；导入数据独立于平台 9 馆数据，不写回原始数据，仅用于本次对比。',
        impKpis +
        fig(optImportScatter(combined), 440, '平台 9 馆 × 导入馆：观众量 × 单位补助', '圆点 = 平台 9 馆（按区域着色），菱形 = 导入馆（紫色 = 提供补助，白底紫框 = 按 500 万元估算）；虚线为平台均值 ' + f2(META.meanUnitSubsidy) + ' 元/人。') +
        fig(optImportRank(combined), Math.min(760, Math.max(380, Math.min(24, combined.length) * 28 + 56)), '单位补助排名：平台 + 导入（前 24 馆）', '按单位补助从高到低排序；图中最多显示前 24 馆，完整导入数据见下表。') +
        '<h3 class="r-subhead">导入数据明细</h3>' + impTable +
        '<p class="r-table-note">补助取值顺序：用户提供补助金额 → 单位补助 × 观众量反算 → 按 500 万元/馆估算（“补助依据”列已标注）。导入数据为导出时浏览器会话的临时数据，不会随平台持久保存。</p>');
    }

    var sourceRows = SOURCES.map(function (s) { return [esc(s.id), esc(s.title), esc(s.type), esc(s.usage)]; });
    var sourceTable = reportTable(['编号', '来源', '类型', '用途'], [], sourceRows);
    var dataNotes = '<ol class="r-notes">' +
      '<li><b>数据基准：</b>2024 年；9 家省级馆；每馆补助 500 万元；分担档次为西部 80/20、中部 60/40、东部 50/50。</li>' +
      '<li><b>2024 观众量：</b>由海报单位补助反推（500 万 ÷ 元/人），保留 1 位小数；2024 补助、分担与单位补助基线来自平台定位海报（S01）。</li>' +
      '<li><b>历史观众量：</b>2019—2023 复用实验三清洗件（S02），仅用于小倍数与趋势参考，不参与补助、份额与重分配。</li>' +
      '<li><b>待确认口径：</b>宁夏 119.9 万 vs 130.6 万；陕西 w=1 的精确值 +480.3 万 vs 海报 +481 万；正式引用前需由数据提供方确认。</li>' +
      '<li><b>规则阈值：</b>M2 显著偏离 = 基准份额的 50%，基本持平 = 基准份额的 2%；M4 模拟增减 |Δ| &lt; 10 万元记基本持平；均为规则阈值，非统计显著性检验。</li>' +
      '<li><b>重分配公式：</b>新补助(w) = 500 × (1 − w) + 补助总额 × w × 观众量份额；假设观众量为真、补助总额不变、无行为反应；只做规则计算，不做因果或政策效果推断。</li>' +
      '<li><b>样本边界：</b>n = ' + S.n + '（当前范围；全量 9 馆），单年 2024；2019—2023 仅趋势参考；不进行因果推断，也不将模拟结果当作政策预测。</li>' +
      (hasImp ? '<li><b>导入数据：</b>用户主动导入，字段映射、单位换算与补助估算均由平台按约定规则处理；不代表官方馆情统计，导出后仅作为本报告快照。</li>' : '') +
      '<li><b>取整说明：</b>页面与报告展示值做四舍五入；合计由未取整数计算后展示，个别分项相加与合计可能存在 0.1 的显示尾差。</li>' +
      '<li><b>可复现性：</b>平台数据经 <code>tools/validate.py</code> 48 项复算；交互与导出流程经 169 项无头浏览器检查；Excel 解析采用本地 SheetJS CE 0.20.3（Apache-2.0，已修复旧版依赖漏洞）；原始来源见上表与平台「数据说明」页。</li>' +
      '</ol>';
    var sec07 = sec('sec-07', '07', '数据口径、来源与使用边界', '本报告为规则计算与描述性比较，不构成因果结论或政策建议；数据来源与待确认事项如下。',
      '<h3 class="r-subhead">数据来源</h3>' + sourceTable + dataNotes);

    var tocItems = [['#sec-01', '01 总体格局'], ['#sec-02', '02 排名与名次倒挂'], ['#sec-03', '03 份额偏离'], ['#sec-04', '04 分担结构'], ['#sec-05', '05 重分配模拟']];
    if (hasImp) tocItems.push(['#sec-06', '06 导入对比']);
    tocItems.push(['#sec-07', '07 数据口径与边界']);
    var toc = '<nav class="r-toc" aria-label="报告目录">' + tocItems.map(function (t) { return '<a href="' + t[0] + '">' + t[1] + '</a>'; }).join('') + '</nav>';

    var cover = '<header class="r-cover">' +
      '<div class="r-topline"><div class="r-brand"><span class="r-logo">河</span>黄河九省省级馆免费开放补助分析平台</div><span class="r-badge">完整分析报告 · HTML</span></div>' +
      '<div class="r-eyebrow">ANALYTICS REPORT · 2024 BASE YEAR · 规则复算与描述性分析</div>' +
      '<h1>黄河九省省级馆<br>免费开放补助与观众量错配<br>分析报告</h1>' +
      '<p class="r-subtitle">基于 9 家省级馆的补助、观众量与分担结构，呈现单位补助差距、份额偏离与“按观众量重分配”的规则模拟，并标明数据来源、口径边界与待确认事项。</p>' +
      '<div class="r-meta-grid">' +
        '<div class="r-meta-box"><span>报告生成时间</span><b>' + now.full + '</b></div>' +
        '<div class="r-meta-box"><span>数据基准 / 范围</span><b>2024 年 · ' + scope.length + ' / 9 馆</b></div>' +
        '<div class="r-meta-box"><span>重分配参数</span><b>w = ' + w.toFixed(2) + (w <= 0.0001 ? '（维持现行）' : w >= 0.9999 ? '（完全按观众量）' : '') + '</b></div>' +
        '<div class="r-meta-box"><span>平台版本 / 构建</span><b>试用版 v0.2 · ' + esc(BUILD_LABEL) + '</b></div>' +
      '</div>' +
      '<div class="r-chips">' + reportScopeChips(scope) + '</div>' +
      toc +
      '</header>';

    var html = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>黄河九省省级馆免费开放补助与观众量错配分析报告 · ' + now.date + '</title><style>' + REPORT_STYLE + '</style></head><body>' +
      '<div class="report-tools no-print"><span class="note">本报告为离线 HTML 快照，生成于 ' + now.full + '；可点击右侧按钮打印或另存为 PDF。</span><button type="button" onclick="window.print()">打印 / 另存为 PDF</button></div>' +
      '<article class="report"><div class="report-inner">' +
      cover +
      sec01 + sec02 + sec03 + sec04 + sec05 + sec06 + sec07 +
      '<footer class="r-foot"><div><b>报告说明：</b>本报告由平台在当前筛选范围（' + scope.length + ' / 9 馆）与重分配参数 w = ' + w.toFixed(2) + ' 下自动生成；是导出时的静态快照，不会随平台数据更新自动变化。</div><div><b>生成时间：</b>' + now.full + '　·　<b>版本：</b>试用版 v0.2 · ' + esc(BUILD_LABEL) + '</div></footer>' +
      '</div></article></body></html>';
    return html;
  }
  function exportFullReport() {
    var scope = getScope();
    if (!scope.length) { showToast('当前筛选范围为空，无法导出报告；请先调整筛选。', 'error'); return; }
    var btn = document.querySelector('[data-action="export-report"]');
    var original = '';
    if (btn) {
      original = btn.innerHTML;
      btn.disabled = true;
      btn.classList.add('is-busy');
      btn.innerHTML = '生成中…';
    }
    showToast('正在生成完整报告，请稍候…', 'info', 0);
    setTimeout(function () {
      try {
        var html = buildReportHTML(scope);
        if (!html) throw new Error('当前范围没有可导出的内容');
        var now = reportNow();
        var filename = '实验四_完整分析报告_' + now.stamp + '.html';
        downloadTextFile(filename, html, 'text/html;charset=utf-8', false);
        showToast('完整报告已下载（' + filename + '）；打开后点击右上角可打印 / 另存为 PDF。', 'success', 5200);
      } catch (err) {
        console.error(err);
        showToast('报告生成失败：' + (err && err.message ? err.message : '未知错误'), 'error', 5000);
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.classList.remove('is-busy');
          btn.innerHTML = original;
        }
      }
    }, 80);
  }

  // ---------- 壳层 / 导航 / 过滤条 ----------
  function topbarHTML() {
    return '<header class="topbar"><div class="shell topbar-inner">' +
      '<a class="brand brand-link" href="#/home" data-nav="home" title="回到首页"><div class="brand-mark" aria-hidden="true">' + ICON.river + '</div><div class="brand-text"><h1>' + esc(META.title) + '</h1><p>黄河九省 9 家省级馆 · 2024 年免费开放补助与观众量错配 · 现代浅色数据看板</p></div></a>' +
      '<div class="top-meta"><span class="ver">试用版 v0.2</span><span class="pill">离线可用</span><span class="pill">基准年 2024</span><span class="pill" title="界面版本标识">' + esc(BUILD_LABEL) + '</span></div></div></header>';
  }
  function navHTML() {
    var items = [
      ['home', '', '首页'], ['overview', '', '总览'], ['m1', 'M1', '单位补助排名'], ['m2', 'M2', '份额偏离'], ['m3', 'M3', '分担结构'],
      ['m4', 'M4', '重分配模拟'], ['import', '', '导入对比'], ['detail', '', '馆详情'], ['data', '', '数据说明']
    ];
    return '<div class="shell navwrap"><div class="navrow"><nav class="tabs" aria-label="页面导航">' + items.map(function (it) {
      return '<button type="button" class="tab" data-nav="' + it[0] + '">' + (it[1] ? '<span class="tab-code">' + it[1] + '</span>' : '') + it[2] + '</button>';
    }).join('') + '</nav><button type="button" class="btn primary small nav-export" data-action="export-report" title="一键导出完整分析报告（HTML，可打开后打印 / 另存为 PDF）">' + ICON.report + '导出报告</button></div></div>';
  }
  function buildShell() {
    root.innerHTML = topbarHTML() +
      '<div class="sticky-zone">' + navHTML() + '<div class="filterwrap"><div class="shell filterbar" id="filterbar"></div></div></div>' +
      '<main class="shell" id="view"></main>' +
      '<footer class="site-foot">数据基准 2024 年 · 仅 9 家省级馆 · n=9 只做规则计算与相关描述，不做因果推断 · 纯静态离线页面 · <span class="foot-ver">v0.2</span></footer>';
    shellBuilt = true;
  }
  function syncNav() {
    document.querySelectorAll('.tab').forEach(function (t) {
      var active = t.dataset.nav === state.page;
      t.classList.toggle('active', active);
      if (active) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
  }
  function positionMuseumMenu() {
    if (!ui.msOpen) return;
    var btn = document.querySelector('.ms-btn');
    var menu = document.querySelector('.ms-menu');
    if (!btn || !menu) return;
    var margin = 12;
    var rect = btn.getBoundingClientRect();
    var width = menu.getBoundingClientRect().width || 310;
    var vw = window.innerWidth || document.documentElement.clientWidth;
    var left = rect.left;
    if (left + width > vw - margin) left = vw - margin - width;
    if (left < margin) left = margin;
    menu.style.left = (left - rect.left) + 'px';
  }
  function renderFilterbar() {
    var host = document.getElementById('filterbar');
    if (!host) return;
    var wrap = host.parentElement;
    if (state.page === 'home' || state.page === 'import') {
      if (wrap) wrap.style.display = 'none';
      ui.msOpen = false;
      return;
    }
    if (wrap) wrap.style.display = '';
    var regionOpts = [{ key: 'all', label: '全部' }, { key: 'west', label: '西部' }, { key: 'central', label: '中部' }, { key: 'east', label: '东部' }];
    var base = baseMuseums();
    var selectedSet = state.museums.length ? state.museums.slice() : base.map(function (m) { return m.id; });
    var q = ui.msSearch.trim().toLowerCase();
    var scope = getScope();
    var subTotal = sum(scope, function (m) { return m.subsidyWan; });
    var filtersActive = state.museums.length > 0 || state.region !== 'all' || state.tier !== 'all' || !!state.drill;
    var optHTML = base.map(function (m) {
      var key = (m.province + ' ' + m.museum + ' ' + m.shortName).toLowerCase();
      var hide = q && key.indexOf(q) < 0;
      return '<label class="ms-opt" data-key="' + esc(key) + '"' + (hide ? ' style="display:none"' : '') + '><input type="checkbox" data-ms-option value="' + m.id + '"' + (selectedSet.indexOf(m.id) >= 0 ? ' checked' : '') + '><i class="ms-dot" style="background:' + REGION_META[m.regionKey].color + '"></i><span class="ms-name">' + esc(m.museum) + '</span><small>' + esc(m.province) + '</small></label>';
    }).join('');
    host.innerHTML = '<div class="filter-row">' +
      '<div class="filter-item"><span class="filter-label">年份</span><div class="seg"><button type="button" class="seg-btn active" title="试用版仅 2024 年补助口径；历史年份仅在折线中作为趋势参考">2024 <small>基准年</small></button></div></div>' +
      '<div class="filter-item"><span class="filter-label">博物馆</span><div class="ms"><button type="button" class="ms-btn" data-action="toggle-ms" aria-expanded="' + ui.msOpen + '"><span>' + (state.museums.length ? '已选 ' + state.museums.length + ' 馆' : '全部（' + base.length + ' 馆）') + '</span>' + ICON.chevron + '</button>' +
      (ui.msOpen ? '<div class="ms-menu" role="dialog" aria-label="选择博物馆"><input type="search" id="msSearch" class="ms-search" placeholder="搜索省份或馆名…" value="' + esc(ui.msSearch) + '" autocomplete="off"><div class="ms-list">' + (base.length ? optHTML : '<div class="ms-empty">当前区域 / 档次下无博物馆</div>') + '</div><div class="ms-footer"><span>' + (state.museums.length ? '仅显示勾选馆' : '当前为全部；取消勾选可只看部分馆') + '</span><span class="ms-footer-btns"><button type="button" class="btn ghost small" data-action="ms-reset">重置为全部</button><button type="button" class="btn primary small" data-action="ms-done">完成</button></span></div></div>' : '') +
      '</div></div>' +
      '<div class="filter-item"><span class="filter-label">区域</span><div class="seg">' + regionOpts.map(function (o) { return '<button type="button" class="seg-btn ' + (state.region === o.key ? 'active' : '') + '" data-action="region" data-value="' + o.key + '">' + o.label + '</button>'; }).join('') + '</div></div>' +
      '<div class="filter-item"><span class="filter-label">分担档次</span><div class="seg">' + TIER_OPTIONS.map(function (o) { return '<button type="button" class="seg-btn ' + (state.tier === o.key ? 'active' : '') + '" data-action="tier" data-value="' + o.key + '" title="' + o.title + '">' + o.label + '</button>'; }).join('') + '</div></div>' +
      '<div class="filter-spacer"></div>' +
      '<span class="scope-summary">当前范围 <b>' + scope.length + '</b> 馆 · 补助 <b>' + f0(subTotal) + '</b> 万元</span>' +
      (filtersActive ? '<button type="button" class="btn ghost small" data-action="clear-filters">清除筛选</button>' : '') +
      '</div>' +
      ((state.museums.length || state.drill) ? '<div class="active-row"><span class="active-label">联动</span>' +
        state.museums.map(function (id) { var m = byId[id]; return '<span class="chip">' + esc(m.shortName) + '<button type="button" data-action="toggle-museum" data-id="' + id + '" aria-label="移除 ' + esc(m.shortName) + '">' + ICON.x + '</button></span>'; }).join('') +
        (state.drill ? '<span class="chip">区域：' + REGION_META[state.drill].label + '<button type="button" data-action="drill-up" aria-label="取消区域下钻">' + ICON.x + '</button></span>' : '') +
        '<button type="button" class="linkbtn" data-action="clear-link">清除联动</button></div>' : '') +
      '</div>';
    var search = document.getElementById('msSearch');
    if (search) {
      search.addEventListener('input', function () {
        ui.msSearch = search.value;
        var term = ui.msSearch.trim().toLowerCase();
        host.querySelectorAll('.ms-opt').forEach(function (opt) {
          opt.style.display = (!term || opt.dataset.key.indexOf(term) >= 0) ? '' : 'none';
        });
      });
      positionMuseumMenu();
      if (ui.msOpen && ui.msFocus) { ui.msFocus = false; search.focus(); }
    }
    positionMuseumMenu();
  }

  // ---------- 事件 ----------
  function onMuseumOption(cb) {
    var base = baseMuseums();
    var sel = state.museums.length ? state.museums.slice() : base.map(function (m) { return m.id; });
    if (cb.checked) { if (sel.indexOf(cb.value) < 0) sel.push(cb.value); }
    else { sel = sel.filter(function (id) { return id !== cb.value; }); }
    if (!sel.length || sel.length === base.length) state.museums = [];
    else state.museums = base.filter(function (m) { return sel.indexOf(m.id) >= 0; }).map(function (m) { return m.id; });
    commit();
  }
  function handleAction(el, e) {
    clearTimeout(clickTimer);
    var action = el.dataset.action;
    if (action === 'toggle-museum') { toggleMuseum(el.dataset.id); return; }
    if (action === 'detail') { gotoDetail(el.dataset.id); return; }
    if (action === 'detail-step') { stepDetail(parseInt(el.dataset.step, 10)); return; }
    if (action === 'back') { backDetail(); return; }
    if (action === 'region') { state.region = el.dataset.value; pruneMuseums(); commit(); return; }
    if (action === 'tier') { state.tier = el.dataset.value; pruneMuseums(); commit(); return; }
    if (action === 'clear-filters') { state.museums = []; state.region = 'all'; state.tier = 'all'; state.drill = null; commit(); return; }
    if (action === 'clear-link') { state.museums = []; state.drill = null; commit(); return; }
    if (action === 'drill') { state.drill = el.dataset.value; commit(); return; }
    if (action === 'drill-up') { state.drill = null; commit(); return; }
    if (action === 'w-preset') { state.w = parseFloat(el.dataset.w); commit(); return; }
    if (action === 'toggle-ms') { ui.msOpen = !ui.msOpen; ui.msFocus = true; renderFilterbar(); return; }
    if (action === 'ms-reset') { state.museums = []; ui.msOpen = true; commit(); return; }
    if (action === 'ms-done') { ui.msOpen = false; renderFilterbar(); return; }
    if (action === 'toggle-sm-item') {
      var smId = el.dataset.id;
      if (ui.smCollapsedIds[smId]) delete ui.smCollapsedIds[smId];
      else ui.smCollapsedIds[smId] = true;
      renderView();
      return;
    }
    if (action === 'import-parse') { runImport(ui.importText, ui.importFileName || '粘贴文本'); return; }
    if (action === 'import-sample') { ui.importFileName = '示例数据.csv'; runImport(IMPORT_SAMPLE_CSV, '示例数据.csv'); return; }
    if (action === 'import-clear') { clearImport(); return; }
    if (action === 'import-template') { downloadImportTemplate(); return; }
    if (action === 'export-report') { exportFullReport(); return; }
    if (action === 'sort') {
      var tableId = el.dataset.table, key = el.dataset.key;
      ui.sorts[tableId] = { key: key, dir: sortDirFor(key, tableId) };
      renderView();
      return;
    }
  }
  function stepDetail(step) {
    var cur = byId[state.m] || M[0];
    var idx = M.indexOf(cur);
    var next = M[(idx + step + M.length) % M.length];
    state.page = 'detail';
    state.m = next.id;
    commit();
  }
  function backDetail() {
    if (ui.detailBackHash && ui.detailBackHash !== '#/detail' && ui.detailBackHash.indexOf('#/detail') !== 0) { location.hash = ui.detailBackHash; }
    else navigate('overview');
  }
  function onHashChange() {
    closeOverlay();
    parseHash();
    var norm = buildHash();
    if (location.hash !== norm) history.replaceState(null, '', norm);
    renderAll();
  }
  function renderAll() {
    disposeCharts();
    renderFilterbar();
    renderView();
    syncNav();
    if (lastRenderedPage !== state.page) {
      lastRenderedPage = state.page;
      window.scrollTo(0, 0);
    }
  }
  function renderView() {
    disposeCharts();
    CARDS = {};
    var view = document.getElementById('view');
    if (!view) return;
    var scope = getScope();
    var html = '';
    if (state.page === 'home') html = pageHome();
    else if (state.page === 'overview') html = pageOverview(scope);
    else if (state.page === 'm1') html = pageM1(scope);
    else if (state.page === 'm2') html = pageM2(scope);
    else if (state.page === 'm3') html = pageM3(scope);
    else if (state.page === 'm4') html = pageM4(scope);
    else if (state.page === 'import') html = pageImport();
    else if (state.page === 'detail') html = pageDetail(scope);
    else if (state.page === 'data') html = pageData(scope);
    else html = pageHome();
    view.innerHTML = html;
    mountCards();
    if (state.page === 'm4' && document.getElementById('wSlider')) {
      renderSimKpis(scope);
      bindWSlider();
      updatePresetActive();
    }
    if (state.page === 'detail') {
      var sel = document.getElementById('detailSelect');
      if (sel) sel.addEventListener('change', function () { gotoDetail(sel.value); });
    }
  }

  // ---------- 事件绑定 ----------
  function onDocClick(e) {
    var link = e.target.closest && e.target.closest('[data-detail-link]');
    if (link) {
      e.preventDefault();
      gotoDetail(link.getAttribute('data-detail-link'));
      return;
    }
    if (ui.msOpen && !(e.target.closest && e.target.closest('.ms'))) {
      ui.msOpen = false;
      renderFilterbar();
    }
  }
  function onKeyDown(e) {
    if (e.key !== 'Escape') return;
    if (overlayRoot && overlayRoot.querySelector('.overlay')) { closeOverlay(); return; }
    if (ui.msOpen) { ui.msOpen = false; renderFilterbar(); return; }
    if (state.museums.length || state.drill) {
      state.museums = [];
      state.drill = null;
      commit();
    }
  }

  function init() {
    echarts.registerTheme('dsh', {
      textStyle: { fontFamily: FONT },
      color: CHART_PALETTE
    });
    loadLineStyle();
    parseHash();
    if (location.hash !== buildHash()) history.replaceState(null, '', buildHash());
    buildShell();
    renderAll();
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('resize', debounce(function () {
      layoutSmallMultiples(document.getElementById('body_ov_sm'));
      charts.forEach(function (c) { try { c.resize(); } catch (e) { /* noop */ } });
      modalCharts.forEach(function (c) { try { c.resize(); } catch (e) { /* noop */ } });
      positionMuseumMenu();
    }, 120));
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    root.addEventListener('click', function (e) {
      var navEl = e.target.closest && e.target.closest('[data-nav]');
      if (navEl) { e.preventDefault(); navigate(navEl.dataset.nav); return; }
      var toolEl = e.target.closest && e.target.closest('[data-tool]');
      if (toolEl) { e.preventDefault(); openTool(toolEl.dataset.tool, toolEl.dataset.card); return; }
      var actEl = e.target.closest && e.target.closest('[data-action]');
      if (actEl) { handleAction(actEl, e); return; }
    });
    root.addEventListener('change', function (e) {
      var cb = e.target.closest && e.target.closest('[data-ms-option]');
      if (cb) { onMuseumOption(cb); }
      if (e.target && e.target.id === 'importFile') {
        var f = e.target.files && e.target.files[0];
        if (f) { readImportFile(f); e.target.value = ''; }
      }
    });
    root.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'importText') ui.importText = e.target.value;
    });
    root.addEventListener('dragover', function (e) {
      var dz = e.target.closest && e.target.closest('#importDrop');
      if (dz) { e.preventDefault(); dz.classList.add('dragover'); }
    });
    root.addEventListener('dragleave', function (e) {
      var dz = e.target.closest && e.target.closest('#importDrop');
      if (dz) dz.classList.remove('dragover');
    });
    root.addEventListener('drop', function (e) {
      var dz = e.target.closest && e.target.closest('#importDrop');
      if (!dz) return;
      e.preventDefault();
      dz.classList.remove('dragover');
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) readImportFile(f);
    });
    overlayRoot.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('[data-action]');
      if (!btn) return;
      var action = btn.dataset.action;
      if (action === 'close-overlay') closeOverlay();
      else if (action === 'drawer-export') exportRows(btn.dataset.card);
    });
    // 调试句柄：本地离线检查与自动化验收使用
    window.__platform = {
      state: state, META: META, getScope: getScope, computeScope: computeScope,
      importState: importState, lineStyle: lineStyle, version: 'v0.2', cards: function () { return CARDS; }
    };
  }

  init();
})();
