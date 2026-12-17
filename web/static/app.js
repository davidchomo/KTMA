// Chamel chart: minimal full-screen chart. Toolbar (symbol, chart type, timeframe, drawings, indicators,
// trading idea, settings, panel position, fullscreen), live Binance data, and a floating "trading idea"
// window for labelling the scanner's alerts (entry / SL / TP, long / short) for model training.

(() => {
  const { $, $$, esc, LS, openMenu, closeMenu, openDialog, closeDialog, cancelDialog, dialogOpen, colorPopover, closePop, swatch, opts, toast, rgba } = UI;
  const LW = LightweightCharts;
  const MILLIS = { '100ms': 0.1, '250ms': 0.25, '500ms': 0.5 };   // bar time = whole ms / 1000 (a fraction of a second)
  const SECONDS = { ...MILLIS, '1s': 1, '5s': 5, '15s': 15, '30s': 30 };
  const TF_SEC = { ...SECONDS, '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '6h': 21600,
                   '8h': 28800, '12h': 43200, '1d': 86400, '3d': 259200, '1w': 604800, '1M': 2592000 };
  const TF_GROUPS = [['Milisekundy', ['100ms', '250ms', '500ms']], ['Sekundy', ['1s', '5s', '15s', '30s']], ['Minúty', ['1m', '3m', '5m', '15m', '30m']], ['Hodiny', ['1h', '2h', '4h', '6h', '8h', '12h']],
                     ['Dni a viac', ['1d', '3d', '1w', '1M']]];
  const TYPES = [['candles', 'Sviečky', '🕯'], ['hollow', 'Duté sviečky', '▯'], ['ha', 'Heikin Ashi', '🕯'], ['bars', 'OHLC bary', '┤'],
                 ['hlc', 'HLC bary', '╡'], ['cbar_hlc', 'Farebné HLC bary', '╡'], ['cbar_ohlc', 'Farebné OHLC bary', '┤'], ['line', 'Čiara', '╱'],
                 ['linedot', 'Čiara s bodmi', '⋰'], ['step', 'Schodová čiara', '⌐'], ['dot', 'Bodový graf', '⋯'], ['area', 'Plocha', '◭'],
                 ['baseline', 'Základná línia', '⫠'], ['forest', 'Bar Forest (stĺpce)', '▮'], ['renko', 'Renko', '▦']];
  const FONTS = [['Systémové', 'system'], ['Segoe UI', '"Segoe UI"'], ['Arial', 'Arial'], ['Verdana', 'Verdana'], ['Tahoma', 'Tahoma'], ['Trebuchet MS', '"Trebuchet MS"'],
                 ['Georgia', 'Georgia'], ['Consolas', 'Consolas'], ['Courier New', '"Courier New"'], ['Monospace', 'monospace']];
  const fontCss = f => (f === 'system' ? '-apple-system, system-ui, "Segoe UI", sans-serif' : f + ', sans-serif');
  const ZONES = ['UTC', 'Europe/Bratislava', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'Asia/Tokyo', 'Asia/Hong_Kong',
                 'Asia/Singapore', 'Asia/Dubai', 'Australia/Sydney'];

  // ---- state (this browser; also synced to the server under your name) ---------------------------
  const DEF = {
    symbol: 'XAUUSD', tf: '5m', type: 'candles', toolbar: 'top', tz: 'Europe/Bratislava', lang: 'sk', hours: true, spot: true, bars: 1000, tradeMarks: false, tfBadge: { on: true, x: null, y: null, size: 100 },
    look: { up: '#089981', down: '#f23645', borderUp: '#089981', borderDown: '#f23645', wickUp: '#089981', wickDown: '#f23645',
            body: true, borders: true, wicks: true, line: '#2962ff', lineWidth: 2, bg: '#161a25', text: '#d1d4dc', grid: true, gridColor: '#1f2433',
            scaleColor: '', scaleOp: 100, scaleEdge: true, scaleFs: 0, scaleW: 0, timeColor: '', timeOp: 100, timeLine: false, scale: 0, scaleNum: '', invert: false, lastLine: true, liveW: 2, liveStyle: 0, rightOffset: 8,
            bgType: 'solid', bg2: '#0f121a', gridV: { on: true, color: '#1f2433', opacity: 100, style: 0 }, gridH: { on: true, color: '#1f2433', opacity: 100, style: 0 },
            sepColor: '#2a2e39', scaleLine: '#2a2e39', fontSize: 11, font: 'system', marginTop: 8, marginBottom: 8,
            candle: { preset: 'std', body: 80, wick: 1, radius: 0, spacing: 6 }, bright: 100 },
    bubbles: { on: false, group: 0, minPct: 70, scale: 100, opacity: 70, style: 'pie', labels: true },
    wsPresets: [],
    panel: { topZ: 100, w: 118, h: 30, fs: 13, font: 'system', bg: '#1e222d', text: '#d1d4dc', accent: '#2962ff', show: 'both', opacity: 100 },
    bgImg: { id: 'none', auto: false, autoKind: 'photo', dim: 55, blur: 0, url: '', anim: 'none', animSpeed: 100, animOpacity: 70 },
    auto: { on: false, maxLines: 3, maxLevels: 8, reach: 1, major: false, lines: true, channels: false, levels: true, pivots: false, ended: false, touches: true, labels: true, k: 0, ext: 30,
            sup: { color: '#26a69a', opacity: 90, width: 2, style: 0 }, res: { color: '#ef5350', opacity: 90, width: 2, style: 0 },
            lvl: { color: '#ffb74d', opacity: 75, width: 1, style: 2 } },
    ideas: { on: true, markers: true, history: true, notify: true, sound: false, minTouches: 0, minLevel: 0, rr: 2, minScore: 1, strat: {} },
    tint: { on: false, opacity: 18, label: true },
    range: { on: false, solid: true, minLen: 15, maxAtr: 3.5, minTests: 2, count: 6, bos: true, mid: true, fill: 10, ext: 40, width: 1.5, color: '#5b9cf6', up: '#00c853', down: '#ff1744' },
    prob: { on: false, th: 70, live: true, size: 100, x: null, y: null },
    pat: { on: false, rel: 2, trend: true, buy: true, sell: true, neutral: false, names: false, size: 100, off: {} },
    heat: { on: false, src: 'vol', win: 100, rows: 100, min: 20, opacity: 65, pal: 'heat', labels: true },
    ob: { on: false, len: 5, vol: 0, tests: 0, bull: 3, bear: 3, mit: 'wick', top: true, bot: true, avg: true, labels: true, old: false, fill: 18, up: '#2962ff', down: '#f23645' },
    fork: { on: false, type: 'andrews', k: 0, count: 1, half: false, fill: 6, ext: 80, width: 1.5, up: '#26a69a', down: '#ef5350' },
    scan: { symbols: ['XAUUSD', 'XAGUSD', 'BTCUSD'], tfs: ['1m', '5m', '15m', '1h', '4h'], fresh: 3, near: true, minScore: 0, every: 0 },
    chat: { open: false, x: null, y: null, kind: 'msg', filter: 'all', attach: false },
    replaySpeed: 2,
    legend: { symbol: true, name: 'short', tf: false, type: false, ohlc: false, change: false, studies: true, values: true },
    news: { open: false, x: null, y: null, topic: '', impact: 'med', cur: 'USD', links: [] },
    crosshair: { mode: 0, color: '#9598a1', opacity: 100, width: 1, style: 2, labels: true, labelBg: '#363c4e' },
    renko: { method: 'atr', atr: 14, box: 1, pct: 0.1, wicks: true },
    studies: null, templates: {}, favorites: ['ema', 'sma', 'vwap', 'bb', 'rsi', 'macd', 'volume'],
    magnet: 'off', drawings: {}, toolDefaults: {}, legendOpen: false, labeler: '',
    idea: { open: false, x: null, y: null, tab: 'alerts', blind: false, tfs: ['1m', '5m', '15m'], notified: true, unlabeled: true, order: 'new' },
    flow: { open: false, x: null, y: null }, folders: [],
    layout: { n: 1, two: 'h', sync: true, panes: [{ tf: '15m' }, { tf: '1h' }, { tf: '4h' }] },
    nexus: { hudX: null, hudY: null, avatar: '', quote: 0 },
    account: { start: 10000, positions: [], history: [] }, accounts: [], accountId: 'main', board: { notes: [] },
    robot: { on: false, symbols: ['XAUUSD'], tfs: ['1m', '5m', '15m', '1h'], period: 10, sharpBars: 3, sharpAtr: 2, onSharp: 'both', paper: true, lots: 0.1, state: {}, log: [] },
    alerts: [], scripts: [], addons: { follow: false, always: false, float: false, floatBg: 35, scroll: false, scrollH: 75, scrollCols: 1 },
    savedAt: 0,
  };
  // the defaults are copied, never shared: otherwise a changed setting would change its own default (and „Predvolené“ did nothing)
  const own1 = v => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);
  const merge = (a, b) => { const o = {}; for (const k in a || {}) o[k] = own1(a[k]); for (const k in b || {}) o[k] = a && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) && b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(a[k], b[k]) : b[k]; return o; };
  // ?embed=2..4 = one of the extra charts of the multi-chart layout: its own settings key, no chat / robot / server sync
  // prod (/), /v2/ and /v3/ share one browser storage (same site) – each version keeps its settings under its own name,
  // otherwise opening an older version brings its old save back here. First start: take over the old shared one once.
  const NSK = /^v[0-9]+$/.test((location.pathname.split('/')[1] || '')) ? 'nx2' + (location.pathname.split('/')[1] || '') : 'nx2';
  if (NSK !== 'nx2' && localStorage.getItem(NSK) === null) {
    try { for (const k of Object.keys(localStorage)) if (k === 'nx2' || k.startsWith('nx2:pane')) localStorage.setItem(NSK + k.slice(3), localStorage.getItem(k)); } catch (e) {}
  }
  const QS = new URLSearchParams(location.search), EMBED = QS.get('embed'), KEY = EMBED ? NSK + ':pane' + EMBED : NSK;
  let S = merge(DEF, LS.get(KEY, null) || LS.get(NSK, {}));
  // less clutter (v47): every chart starts with the indicator list folded and its tool panel hidden (☰ opens it)
  // every start of the app: the tool panel of every chart is hidden (☰ Panel nástrojov / Alt+P opens it); off in the panel's right-click menu
  // every start of the app, on every chart: tool panel hidden (unless switched off in its right-click menu) and the
  // indicator list under the symbol folded – shown only after a click on ▸ indikátory / ☰ Panel nástrojov
  function startRules() {
    if (S.tint) S.tint.on = false;   // Technicals tint removed (v65)
    if (!(S.mig || {}).wick68) {   // v68: wicks back on (on, visible colour) on every chart and every workspace's own set
      S.mig = { ...(S.mig || {}), wick68: true };
      const fix = L => { if (!L) return; L.wicks = true; ['wickUp', 'wickDown'].forEach(k => { if ((L['_o' + k] ?? 100) < 40) L['_o' + k] = 100; if (/^rgba\(.*,\s*0(\.0*)?\)$/.test(L[k] || '')) L[k] = k === 'wickUp' ? L.up : L.down; });
        if (L.candle && !(L.candle.wick >= 1)) L.candle.wick = 1; };
      fix(S.look); (S.workspaces || []).forEach(w => fix(w.own && w.own.look));
      setTimeout(save, 0);
    }
    if (!EMBED) { if ((S.panel || {}).startHidden !== false) S.cbar = false; if (S.toolbar === 'hidden') S.toolbar = S.lastToolbar && S.lastToolbar !== 'hidden' ? S.lastToolbar : 'top'; }
    else if (((EMBED ? (LS.get(NSK, {}) || {}).panel : S.panel) || {}).startHidden !== false && S.toolbar !== 'hidden') { S.lastToolbar = S.toolbar; S.toolbar = 'hidden'; }
    // v92: the candle width experiments of v89–v91 are gone – what they left in saved charts is cleaned (a locked width goes back to the normal one)
    const tidy = o => { const c = o && o.look && o.look.candle; if (!c) return; if (c.lock) { c.spacing = 6; if (o.zoom) o.zoom = { ...o.zoom, bs: 6 }; } delete c.lock; if (c.body > 100) c.body = 100; if (o.zoom) delete o.zoom.side; };
    tidy(S); (S.workspaces || []).forEach(w => tidy(w.own));
    S.legendOpen = false;
    if (S.tfBadge && !S.tfBadge.pin) S.tfBadge.x = S.tfBadge.y = null;     // a dragged timeframe + countdown label goes back to the bottom right corner; a corner picked in its settings stays
  }
  startRules();
  if (EMBED) {
    S.wsPresets = [];                                   // belong to the main page only
    if (QS.get('symbol')) S.symbol = QS.get('symbol');
    if (QS.get('tf')) S.tf = QS.get('tf');
    if (QS.get('bar') === '0' || S.toolbar !== 'top') S.toolbar = 'hidden'; S.chat.open = S.news.open = S.idea.open = S.flow.open = false; S.robot = { ...S.robot, on: false };
    document.body.classList.add('embed');
  }
  if (!Array.isArray(S.studies)) S.studies = [{ type: 'volume' }];
  let studies = S.studies.map(KS.normalize).filter(Boolean);
  let syncT = null;
  let hist = [], hpos = -1, histT = null, restoring = false;
  // colours (candle colours, brightness, background, grid, crosshair, live price) are the same on every chart of a workspace
  const LOOK_OWN = ['candle', 'hideScale', 'hideTime', 'hideLegend', 'rightOffset', 'scale', 'invert', 'marginTop', 'marginBottom'];
  function colorsOf(st) { const l = {}; for (const k in st.look || {}) if (!LOOK_OWN.includes(k)) l[k] = st.look[k]; return JSON.parse(JSON.stringify({ look: l, bgImg: st.bgImg || null, crosshair: st.crosshair || null })); }
  let colorsSent = '', colorsT = null;
  function takeColors(c) {
    S.look = { ...S.look, ...c.look }; if (c.bgImg) S.bgImg = c.bgImg; if (c.crosshair) S.crosshair = c.crosshair;
    colorsSent = JSON.stringify(colorsOf(S));
  }
  window.NX_getColors = () => colorsOf(S);
  window.NX_colors = (c, src) => {
    takeColors(JSON.parse(JSON.stringify(c))); save();
    clearTimeout(colorsT); colorsT = setTimeout(() => { applyBg(); applyBright(); buildChart(); }, 120);
    if (!EMBED) { eachPane(w => { if (w !== src && w.NX_colors) w.NX_colors(c); }); }
  };
  function pushColors() {
    const j = JSON.stringify(colorsOf(S)); if (j === colorsSent) return;
    const first = !colorsSent; colorsSent = j; if (first) return;
    const c = JSON.parse(j);
    if (EMBED) { try { parent.NX_colors(c, window); } catch (e) {} return; }
    eachPane(w => w.NX_colors && w.NX_colors(c));
  }
  if (EMBED) { try { const c = parent.NX_getColors && parent.NX_getColors(); if (c) takeColors(c); } catch (e) {} }
  function save() {
    try { pushColors(); } catch (e) {}
    S.studies = studies.filter(s => !s.temp).map(({ temp, ...s }) => s);
    S.savedAt = Date.now();
    LS.set(KEY, persisted());
    record();
    if (S.labeler && !EMBED) { clearTimeout(syncT); syncT = setTimeout(() => fetch(`api/prefs/${encodeURIComponent(S.labeler)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(persisted()) }).catch(() => {}), 1500); }
  }
  async function pullPrefs(name) {
    if (EMBED) return false;
    try {
      const r = await (await fetch(`api/prefs/${encodeURIComponent(name)}`)).json();
      if (r && r.savedAt && r.savedAt > S.savedAt) { S = merge(DEF, { ...r, labeler: name }); studies = S.studies.map(KS.normalize).filter(Boolean); LS.set(NSK, S); return true; }
    } catch (e) {}
    return false;
  }

  // ---- mirror: a member of a shared account sees the owner's chart (symbol, timeframe, indicators, drawings, notes) --
  // The owner's prefs are pulled every 5 s; my own values of these keys are kept aside and are what save() stores.
  const MIRROR_KEYS = ['symbol', 'tf', 'type', 'studies', 'drawings', 'board', 'look', 'auto', 'ideas', 'bubbles', 'tint', 'legend', 'renko', 'hours'];
  let mirror = null;
  const persisted = () => (mirror ? { ...S, ...mirror.own } : S);
  async function mirrorPull() {
    if (!mirror) return;
    let r; try { r = await (await fetch(`api/prefs/${encodeURIComponent(mirror.owner)}`)).json(); } catch (e) { return; }
    if (!mirror || !r || !r.savedAt || r.savedAt === mirror.at) return;
    mirror.at = r.savedAt;
    const reload = r.symbol !== S.symbol || r.tf !== S.tf || r.hours !== S.hours;
    for (const k of MIRROR_KEYS) if (k in r) S[k] = DEF[k] && typeof DEF[k] === 'object' && !Array.isArray(DEF[k]) ? merge(DEF[k], r[k]) : r[k];
    studies = (S.studies || []).map(KS.normalize).filter(Boolean);
    if (reload) { applyToolbar(); await load(); } else { applyBg(); buildChart(); }
    if (window.NEXUS && NEXUS.refresh) NEXUS.refresh();
    if (S.chat.tab === 'board') NEXUS.renderBoard(socBoard);
    paintMirror();
  }
  function paintMirror() {
    let b = $('#mirrorBar');
    if (!mirror) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'mirrorBar'; document.body.append(b); }
    b.innerHTML = `👁 Vidíš graf používateľa <b>${esc(mirror.owner)}</b> – jeho indikátory, kresby a poznámky (naživo) <button class="btn sm" id="mirrorStop">⏹ Späť na môj graf</button>`;
    $('#mirrorStop', b).onclick = () => setMirror(null);
  }
  function setMirror(owner) {
    if (EMBED) return;
    if (mirror) {                               // back to my own chart
      clearInterval(mirror.t);
      Object.assign(S, mirror.own); studies = (S.studies || []).map(KS.normalize).filter(Boolean);
      mirror = null; S.mirrorOf = ''; save(); paintMirror(); applyToolbar(); load();
      if (S.chat.tab === 'board') NEXUS.renderBoard(socBoard);
    }
    if (!owner || owner === S.labeler) return;
    const own = {}; save(); for (const k of MIRROR_KEYS) own[k] = JSON.parse(JSON.stringify(S[k] ?? null));
    mirror = { owner, own, at: 0, t: setInterval(mirrorPull, 5000) };
    S.mirrorOf = owner; save(); paintMirror(); mirrorPull();
    toast(`Sleduješ graf: ${owner}`);
  }

  // ---- data ------------------------------------------------------------------------------------
  let META = { symbols: [] }, SYM = {};
  let raw = [], disp = [], D = null, view = { mode: 'live' }, olderDone = false, loadingOlder = false;
  window.NX_spotOff = id => (SYM[id] && SYM[id].off) || 0;
  const sym = () => SYM[S.symbol] || { digits: 2, hours: null, market: 'futures', ticker: 'XAUUSDT', name: S.symbol };
  const fmt = p => (p === undefined || p === null || Number.isNaN(p) ? '–' : (+p).toFixed(sym().digits ?? 2));
  async function fetchBars(symbol, tf, end, limit) {
    const q = new URLSearchParams({ symbol, tf, limit: String(limit || S.bars), hours: String(!!S.hours), spot: String(S.spot !== false) });
    if (end) q.set('end', String(Math.round(end)));
    const r = await fetch(`api/candles?${q}`);
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || r.status);
    const j = await r.json(); if (SYM[symbol]) SYM[symbol].off = j.offset || 0;     // spot correction the server applied (see /api/spot)
    return j.bars.map(b => ({ time: b[0], open: b[1], high: b[2], low: b[3], close: b[4], volume: b[5], buy: b[6] ?? NaN }));
  }
  // Gold/silver trade Sun 18:00 – Fri 17:00 New York, with a 17:00–18:00 daily break (like the scanner).
  const nyFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', hourCycle: 'h23' });
  function goldOpen(t) {
    const parts = Object.fromEntries(nyFmt.formatToParts(new Date(t * 1000)).map(p => [p.type, p.value]));
    const wd = parts.weekday, h = +parts.hour;
    return !(wd === 'Sat' || (wd === 'Sun' && h < 18) || (wd === 'Fri' && h >= 17) || (['Mon', 'Tue', 'Wed', 'Thu'].includes(wd) && h === 17));
  }
  // VWAP sessions: CME day (17:00 Chicago) for metals, the UTC day for the rest.
  const chiFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' });
  const sessCache = new Map();
  function sessionId(t) {
    if (sym().hours !== 'gold') return Math.floor(t / 86400);
    const hb = Math.floor(t / 3600);
    if (!sessCache.has(hb)) sessCache.set(hb, +chiFmt.format(new Date((hb * 3600 + 7 * 3600) * 1000)).replace(/-/g, ''));
    return sessCache.get(hb);
  }

  // ---- chart types (Heikin Ashi and Renko change the bars themselves) -----------------------------
  function transform(bars) {
    if (S.type === 'ha') {
      const out = []; let po, pc;
      for (const b of bars) {
        const c = (b.open + b.high + b.low + b.close) / 4, o = po === undefined ? (b.open + b.close) / 2 : (po + pc) / 2;
        out.push({ time: b.time, open: o, high: Math.max(b.high, o, c), low: Math.min(b.low, o, c), close: c, volume: b.volume, buy: b.buy });
        po = o; pc = c;
      }
      return out;
    }
    if (S.type === 'renko') return renko(bars);
    return bars;
  }
  function renko(bars) {
    if (bars.length < 2) return bars;
    const R = S.renko;
    let box = R.box;
    if (R.method === 'atr') {
      const a = KS.atr({ h: bars.map(b => b.high), l: bars.map(b => b.low), c: bars.map(b => b.close) }, R.atr);
      box = a[a.length - 1] || bars[bars.length - 1].close * 0.001;
    } else if (R.method === 'pct') box = bars[bars.length - 1].close * R.pct / 100;
    if (!(box > 0)) return bars;
    const out = [];
    let top = Math.floor(bars[0].close / box) * box + box, bot = top - box, lastT = -Infinity, hi = -Infinity, lo = Infinity, vol = 0, buy = 0;
    const push = (o, c, t) => {
      const time = Math.max(t, lastT + 1); lastT = time;
      out.push({ time, open: o, close: c, high: R.wicks ? Math.max(hi, o, c) : Math.max(o, c), low: R.wicks ? Math.min(lo, o, c) : Math.min(o, c), volume: vol, buy });
      hi = -Infinity; lo = Infinity; vol = 0; buy = 0;
    };
    for (const b of bars) {
      hi = Math.max(hi, b.high); lo = Math.min(lo, b.low); vol += b.volume || 0; buy += b.buy || 0;
      while (b.close >= top + box) { push(top, top + box, b.time); bot = top; top += box; }
      while (b.close <= bot - box) { push(bot, bot - box, b.time); top = bot; bot -= box; }
    }
    return out.length ? out : bars;
  }
  function toD(bars) {
    return { t: bars.map(b => b.time), o: bars.map(b => b.open), h: bars.map(b => b.high), l: bars.map(b => b.low), c: bars.map(b => b.close),
             v: bars.map(b => b.volume || 0), bv: bars.map(b => b.buy ?? NaN), s: bars.map(b => sessionId(b.time)) };
  }
  // colour of the live price line + its label on the scale: '' = by direction (solid green / red), else a fixed colour
  const LIVE_DEF = '#5b8def';
  const LIVE_COLORS = [['', 'Predvolená (jemná modrá)'], ['dir', 'Podľa smeru (zelená / červená)'], ['#9aa4b5', 'Sivá'], ['#ffd600', 'Žltá'], ['#2979ff', 'Modrá'], ['#ffffff', 'Biela'], ['#00e5ff', 'Tyrkysová'], ['#ff9100', 'Oranžová'], ['#d500f9', 'Fialová']];
  let liveLc = '', livePL = null;
  function paintLivePL() {
    if (!main) return;
    const L = S.look, b = disp && disp.length ? disp[disp.length - 1] : null; if (!b) return;
    const c = liveCol(), o = { price: b.close, color: rgba(c, L.liveLineOp ?? 70), lineWidth: L.liveW || 2, lineStyle: L.liveStyle ?? 0, lineVisible: L.lastLine !== false,
      axisLabelVisible: false, title: '' };
    try { if (!livePL) livePL = main.createPriceLine(o); else livePL.applyOptions(o); } catch (e) { livePL = null; }
    liveNow = { price: b.close, c }; paintLiveLbl();
  }
  let liveNow = null, liveEl = null, lblN = 0;
  function paintLiveLbl() {
    const L = S.look;
    if (!liveEl || !liveEl.isConnected) { liveEl = document.createElement('div'); liveEl.className = 'live-lbl'; el.appendChild(liveEl); }
    let y = null, W = 0, sw = 0;
    try { if (chart && main && liveNow && L.liveLbl !== false) { y = main.priceToCoordinate(liveNow.price); W = chart.paneSize(mainIdx).width; sw = chart.priceScale('right').width(); } } catch (e) { y = null; }
    placeGrip();
    if (y === null || y < 0 || !sw) { liveEl.style.display = 'none'; return; }
    const H = chart.paneSize(mainIdx).height; if (y > H) { liveEl.style.display = 'none'; return; }
    const txt = main.priceFormatter().format(liveNow.price);
    if (liveEl.textContent !== txt) liveEl.textContent = txt;
    const fs0 = L.scaleFs || 12; lblCtx.font = `${fs0}px ${fontCss(L.font)}`; const fs = Math.max(6, Math.min(fs0, fs0 * (sw - 5) / lblCtx.measureText(txt).width)), hh = Math.max(18, Math.round(fs + 6));
    Object.assign(liveEl.style, { fontFamily: fontCss(L.font), fontSize: fs.toFixed(1) + 'px', height: hh + 'px', lineHeight: hh + 'px', marginTop: -hh / 2 + 'px' });
    Object.assign(liveEl.style, { display: '', left: W + 1 + 'px', width: sw - 1 + 'px', top: Math.round(mainTop() + y) + 'px',
      background: rgba(liveNow.c, L.liveLblOp ?? 35), color: L.liveTx || '#ffffff' });
  }
  // v109: the edge of the price scale can be dragged (L.scaleW px, 0 = as wide as the numbers need); double click = automatic
  const lblCtx = document.createElement('canvas').getContext('2d'); let gripEl = null, gripD = null;
  const setScaleW = w => { S.look.scaleW = w ? Math.round(clampN(24, w, 200)) : 0; if (chart) chart.applyOptions({ rightPriceScale: { nxWidth: S.look.scaleW } }); };
  function placeGrip() {
    if (!gripEl || !gripEl.isConnected) {
      gripEl = document.createElement('div'); gripEl.className = 'ps-grip no-chart'; gripEl.title = 'Potiahni = šírka mierky · dvojklik = automatická'; el.appendChild(gripEl);
      gripEl.addEventListener('pointerdown', e => { if (e.button !== 0) return; e.stopPropagation(); e.preventDefault(); gripEl.setPointerCapture(e.pointerId); gripD = { x: e.clientX, w: chart.priceScale('right').width(), m: false }; gripEl.classList.add('on'); });
      gripEl.addEventListener('pointermove', e => { if (!gripD) return; const dx = gripD.x - e.clientX; if (!gripD.m && Math.abs(dx) < 3) return; gripD.m = true; setScaleW(gripD.w + dx); });
      const end = () => { if (!gripD) return; const m = gripD.m; gripD = null; gripEl.classList.remove('on'); if (m) save(); };
      gripEl.addEventListener('pointerup', end); gripEl.addEventListener('pointercancel', end);
      ['mousedown', 'click'].forEach(t => gripEl.addEventListener(t, e => e.stopPropagation()));
      gripEl.addEventListener('dblclick', e => { e.stopPropagation(); setScaleW(0); save(); });
    }
    let w = 0, h = 0; try { if (chart && !S.look.hideScale) { w = chart.priceScale('right').width(); h = el.clientHeight - chart.timeScale().height(); } } catch (e) { w = 0; }
    gripEl.classList.toggle('ghost', S.look.scaleEdge === false);
    const st = w && h > 0 ? [`${el.clientWidth - w - 3}px`, `${h}px`, ''] : ['0', '0', 'none'];
    if (gripEl.style.left !== st[0]) gripEl.style.left = st[0]; if (gripEl.style.height !== st[1]) gripEl.style.height = st[1]; if (gripEl.style.display !== st[2]) gripEl.style.display = st[2];
  }
  (function lblLoop() { if (++lblN % 2 === 0) paintLiveLbl(); requestAnimationFrame(lblLoop); })();
  function liveCol() {
    const L = S.look; if (L.liveColor !== 'dir') return L.liveColor || LIVE_DEF;
    const b = disp && disp.length ? disp[disp.length - 1] : null;
    return b && b.close < b.open ? (L.liveDown || '#ff3b4e') : (L.liveUp || '#00c896');
  }
  const cOp = c => { const o = S.look.cop ?? 100; return o >= 100 || !c || c.startsWith('rgba') ? c : rgba(c, o); };
  // v83: numbers on the price scale – '' = all, int = whole, even, round = 10 / 50 / 100… (the step follows the zoom). Only the
  // scale: the live price and the crosshair keep decimals. Too few such numbers in view (EUR/USD) = the normal scale
  const SCALE_NUM = [['', 'Všetky (aj desatinné)'], ['int', 'Iba celé čísla'], ['even', 'Iba párne čísla'], ['round', 'Iba okrúhle (10, 50, 100…)']];
  function scaleTicks(ps) {
    const mode = S.look.scaleNum, pick = s => ps.map(p => { const q = p / s; return Math.abs(q - Math.round(q)) < 1e-6; }), cnt = a => a.filter(Boolean).length;
    let ok = null;
    if (mode === 'int' || mode === 'even') ok = pick(mode === 'int' ? 1 : 2);
    else if (mode === 'round') for (const need of [4, 3, 2]) { for (const s of [10000, 5000, 1000, 500, 100, 50, 20, 10, 5]) { const a = pick(s); if (cnt(a) >= need) { ok = a; break; } } if (ok) break; }
    return !ok || cnt(ok) < 2 ? ps.map(fmt) : ps.map((p, i) => (ok[i] ? String(Math.round(p)) : ''));
  }
  function mainSeries(chart) {
    const L = S.look, t = S.type;
    const mv = 1 / 10 ** (sym().digits ?? 2), fmtP = { priceFormat: L.scaleNum ? { type: 'custom', minMove: mv, formatter: p => fmt(p), tickmarksFormatter: scaleTicks } : { type: 'price', precision: sym().digits ?? 2, minMove: mv }, priceLineVisible: false, lastValueVisible: false };   // the live price is our own line (paintLivePL): fixed colour, softer label
    if (['candles', 'ha', 'renko', 'hollow'].includes(t)) {
      const C = L.candle;
      return chart.addCustomSeries(new CandleView(), { ...fmtP, body: C.body, wick: C.wick, radius: C.radius, fill: L.body, borders: L.borders, wicks: L.wicks,
        up: cOp(L.up), down: cOp(L.down), borderUp: cOp(L.borderUp), borderDown: cOp(L.borderDown), wickUp: cOp(L.wickUp), wickDown: cOp(L.wickDown) });
    }
    if (['bars', 'hlc', 'cbar_hlc', 'cbar_ohlc'].includes(t)) return chart.addSeries(LW.BarSeries, { ...fmtP, upColor: cOp(L.up), downColor: cOp(L.down), openVisible: !t.includes('hlc'), thinBars: false });
    if (t === 'area') return chart.addSeries(LW.AreaSeries, { ...fmtP, lineColor: L.line, lineWidth: L.lineWidth, topColor: rgba(L.line, 35), bottomColor: rgba(L.line, 0) });
    if (t === 'baseline') return chart.addSeries(LW.BaselineSeries, { ...fmtP, baseValue: { type: 'price', price: disp.length ? disp[0].close : 0 }, lineWidth: L.lineWidth,
      topLineColor: L.up, topFillColor1: rgba(L.up, 28), topFillColor2: rgba(L.up, 5), bottomLineColor: L.down, bottomFillColor1: rgba(L.down, 5), bottomFillColor2: rgba(L.down, 28) });
    if (t === 'forest') return chart.addSeries(LW.HistogramSeries, { ...fmtP, base: Math.min(...disp.map(b => b.low)) });
    return chart.addSeries(LW.LineSeries, { ...fmtP, color: L.line, lineWidth: L.lineWidth, lineType: t === 'step' ? 1 : 0, lineVisible: t !== 'dot',
      pointMarkersVisible: t === 'linedot' || t === 'dot', pointMarkersRadius: t === 'dot' ? 2.5 : 2 });
  }
  function pointOf(b, i) {
    const L = S.look, t = S.type, dn = i > 0 && b.close < disp[i - 1].close;
    if (['candles', 'ha', 'renko', 'bars', 'hlc'].includes(t)) return { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close };
    if (t === 'hollow') { const c = cOp(dn ? L.down : L.up);   // hollow = rising candle, colour = close vs previous close
      return { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close, color: b.close >= b.open ? 'rgba(0,0,0,0)' : c, borderColor: c, wickColor: c }; }
    if (t.startsWith('cbar')) return { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close, color: cOp(dn ? L.down : L.up) };
    if (t === 'forest') return { time: b.time, value: b.close, color: rgba(dn ? L.down : L.up, 0.8 * (L.cop ?? 100)) };
    return { time: b.time, value: b.close };
  }
  const mainData = () => disp.map(pointOf);

  // ---- filled areas between two lines (no band fill in Lightweight Charts) -------------------------
  class BandFill {
    constructor() { this.bands = []; this.p = null; }
    attached(p) { this.p = p; } detached() { this.p = null; }
    update() { if (this.p) this.p.requestUpdate(); }
    updateAllViews() {}
    paneViews() { return [{ zOrder: () => 'bottom', renderer: () => ({ draw: target => this.draw(target) }) }]; }
    draw(target) {
      if (!this.p) return;
      const ts = this.p.chart.timeScale(), series = this.p.series, T = D.t, S2 = D.s;
      target.useMediaCoordinateSpace(({ context: ctx }) => {
        for (const b of this.bands) {
          let seg = [], sign = 0;
          const flush = () => {
            if (seg.length > 1) {
              ctx.fillStyle = sign >= 0 || !b.color2 ? b.color : b.color2;
              ctx.beginPath(); seg.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
              for (let i = seg.length - 1; i >= 0; i--) ctx.lineTo(seg[i][0], seg[i][2]);
              ctx.closePath(); ctx.fill();
            }
            seg = [];
          };
          for (let i = 0; i < T.length; i++) {
            if (b.breaks && i && (b.breaks === 'day' ? Math.floor(T[i] / 86400) !== Math.floor(T[i - 1] / 86400) : S2[i] !== S2[i - 1])) flush();
            const top = b.top[i], bot = b.bot[i];
            if (!Number.isFinite(top) || !Number.isFinite(bot)) { flush(); continue; }
            const sg = top >= bot ? 1 : -1;
            if (b.color2 && seg.length && sg !== sign) { const last = seg[seg.length - 1]; flush(); seg.push(last); }
            sign = sg;
            const x = ts.timeToCoordinate(T[i]), y1 = series.priceToCoordinate(top), y2 = series.priceToCoordinate(bot);
            if (x === null || y1 === null || y2 === null) { flush(); continue; }
            seg.push([x, y1, y2]);
          }
          flush();
        }
      });
    }
  }

  // ---- candles drawn by us: body width, wick width, rounded corners (presets slim, chunky, expanded…) ------
  // limits of the size settings: spacing = the width of one candle slot in px (the main thickness), body = % of it
  const CS_LIM = { spacing: [1, 600], body: [5, 100], wick: [1, 60], radius: [0, 50] };
  function candleSize(k, v) {
    const CS = S.look.candle, [lo, hi] = CS_LIM[k]; if (!Number.isFinite(v)) return;
    CS[k] = Math.round(Math.max(lo, Math.min(hi, v)) * 10) / 10; CS.preset = '';
    if (k === 'spacing') { if (chart) chart.timeScale().applyOptions({ barSpacing: CS.spacing }); } else if (main) main.applyOptions({ [k]: CS[k] });
    save();
  }
  const CANDLE_PRESETS = {
    std: ['Štandard', { body: 80, wick: 1, radius: 0, spacing: 6 }], slim: ['Tenké', { body: 35, wick: 1, radius: 0, spacing: 6 }],
    chunky: ['Hrubé', { body: 94, wick: 2, radius: 2, spacing: 12 }], wide: ['Rozťahané', { body: 55, wick: 1, radius: 1, spacing: 18 }],
    compact: ['Husté', { body: 75, wick: 1, radius: 0, spacing: 3 }], pill: ['Zaoblené', { body: 70, wick: 1, radius: 50, spacing: 10 }],
    needle: ['Ihly', { body: 18, wick: 1, radius: 0, spacing: 8 }], xl: ['Extra hrubé', { body: 96, wick: 3, radius: 2, spacing: 30 }],
    block: ['Bloky', { body: 100, wick: 4, radius: 0, spacing: 60 }],
  };
  const UP0 = '#089981', DN0 = '#f23645';
  class CandleView {
    constructor() { this.d = null; this.o = null; }
    renderer() { return { draw: (target, toY) => this.draw(target, toY) }; }
    update(d, o) { this.d = d; this.o = o; }
    priceValueBuilder(p) { return [p.high, p.low, p.close]; }
    isWhitespace(p) { return p.close === undefined; }
    defaultOptions() { return { ...LW.customSeriesDefaultOptions, body: 80, wick: 1, radius: 0, up: UP0, down: DN0, borderUp: UP0, borderDown: DN0, wickUp: UP0, wickDown: DN0, fill: true, borders: true, wicks: true }; }
    draw(target, toY) {
      const d = this.d, o = this.o;
      if (!d || !d.visibleRange) return;
      target.useBitmapCoordinateSpace(({ context: ctx, horizontalPixelRatio: hr, verticalPixelRatio: vr }) => {
        const bw = Math.max(1, Math.floor(d.barSpacing * hr * o.body / 100)), ww = Math.max(1, Math.round(o.wick * hr));
        for (let i = d.visibleRange.from; i < d.visibleRange.to; i++) {
          const b = d.bars[i], p = b.originalData;
          if (!p || p.close === undefined) continue;
          const up = p.close >= p.open, yo = toY(p.open), yc = toY(p.close), yh = toY(p.high), yl = toY(p.low);
          if (yo === null || yc === null || yh === null || yl === null) continue;
          const x = Math.round(b.x * hr), top = Math.round(Math.min(yo, yc) * vr), h = Math.max(1, Math.round(Math.abs(yo - yc) * vr)), left = x - Math.floor(bw / 2);
          // wick above and below the body only, so it never shows through a see-through (dimmed / hollow) body
          if (o.wicks) {
            ctx.fillStyle = p.wickColor || (up ? o.wickUp : o.wickDown);
            const wx = x - Math.floor(ww / 2), hi = Math.round(yh * vr), lo = Math.round(yl * vr);
            if (top > hi) ctx.fillRect(wx, hi, ww, top - hi);
            if (lo > top + h) ctx.fillRect(wx, top + h, ww, lo - top - h);
          }
          const r = Math.min(bw / 2, h / 2, o.radius >= 50 ? bw : o.radius * hr);
          ctx.beginPath();
          if (r > 0.5 && ctx.roundRect) ctx.roundRect(left, top, bw, h, r); else ctx.rect(left, top, bw, h);
          const fill = p.color || (up ? o.up : o.down);
          if (o.fill && fill !== 'rgba(0,0,0,0)') { ctx.fillStyle = fill; ctx.fill(); }
          if (o.borders && bw > 2) { ctx.strokeStyle = p.borderColor || (up ? o.borderUp : o.borderDown); ctx.lineWidth = Math.max(1, hr); ctx.stroke(); }
          else if (!o.fill || fill === 'rgba(0,0,0,0)') { ctx.strokeStyle = p.borderColor || (up ? o.borderUp : o.borderDown); ctx.lineWidth = Math.max(1, hr); ctx.stroke(); }
        }
      });
    }
  }

  // ---- volume bubbles: one circle per bar or per higher-timeframe block, size = volume, pie = buyers vs sellers ----
  class Bubbles {
    constructor() { this.p = null; }
    attached(p) { this.p = p; } detached() { this.p = null; }
    update() { if (this.p) this.p.requestUpdate(); }
    updateAllViews() {}
    paneViews() { return [{ zOrder: () => 'top', renderer: () => ({ draw: target => this.draw(target) }) }]; }
    groups() {
      const B = S.bubbles, n = D.t.length, step = +B.group || 0, out = [];
      let g = null;
      for (let i = 0; i < n; i++) {
        const key = step ? Math.floor(D.t[i] / step) : i;
        if (!g || g.key !== key) { g = { key, i0: i, i1: i, v: 0, bv: 0, pv: 0, hasBuy: false }; out.push(g); }
        g.i1 = i; g.v += D.v[i]; g.pv += (D.h[i] + D.l[i] + D.c[i]) / 3 * D.v[i];
        if (Number.isFinite(D.bv[i])) { g.bv += D.bv[i]; g.hasBuy = true; }
      }
      return out;
    }
    draw(target) {
      if (!this.p || !S.bubbles.on || !D || !D.t.length) return;
      const ts = this.p.chart.timeScale(), series = this.p.series, B = S.bubbles, vr = ts.getVisibleLogicalRange();
      if (!vr) return;
      const all = this.groups().filter(g => g.i1 >= vr.from - 1 && g.i0 <= vr.to + 1 && g.v > 0);
      if (!all.length) return;
      const sorted = all.map(g => g.v).sort((a, b) => a - b), cut = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * B.minPct / 100))], max = sorted[sorted.length - 1];
      const maxR = Math.max(6, Math.min(70, ts.options().barSpacing * ((all[0].i1 - all[0].i0) + 1) * 0.9)) * B.scale / 100;
      target.useMediaCoordinateSpace(({ context: ctx }) => {
        for (const g of all) {
          if (g.v < cut) continue;
          const x1 = ts.logicalToCoordinate(g.i0), x2 = ts.logicalToCoordinate(g.i1), y = series.priceToCoordinate(g.pv / g.v);
          if (x1 === null || x2 === null || y === null) continue;
          const x = (x1 + x2) / 2, r = Math.max(3, maxR * Math.sqrt(g.v / max)), buy = g.hasBuy ? g.bv / g.v : 0.5;
          ctx.globalAlpha = B.opacity / 100;
          if (!g.hasBuy || B.style === 'delta') {
            ctx.fillStyle = buy >= 0.5 ? S.look.up : S.look.down;
            ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
          } else {
            const a0 = -Math.PI / 2, a1 = a0 + buy * 2 * Math.PI;
            ctx.fillStyle = S.look.up; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a0, a1); ctx.closePath(); ctx.fill();
            ctx.fillStyle = S.look.down; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a1, a0 + 2 * Math.PI); ctx.closePath(); ctx.fill();
          }
          ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.stroke();
          if (B.labels && r >= 13 && g.hasBuy) {
            const dl = 2 * g.bv - g.v;
            ctx.font = `600 ${Math.min(13, Math.max(9, r / 2.6))}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 3;
            ctx.fillText((dl >= 0 ? '+' : '−') + fmtVol(Math.abs(dl)), x, y); ctx.shadowBlur = 0;
          }
        }
      });
    }
  }
  const fmtVol = v => (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e4 ? (v / 1e3).toFixed(0) + 'k' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'k' : v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2));

  // ---- chart --------------------------------------------------------------------------------------
  let bubbles = null;
  let chart = null, main = null, units = [], markersApi = null, alertMark = null;
  const el = $('#chart');
  const tzFmt = {};
  const tzf = (o) => { const k = S.tz + JSON.stringify(o); return tzFmt[k] || (tzFmt[k] = new Intl.DateTimeFormat('sk-SK', { timeZone: S.tz, ...o })); };
  const fmtTime = t => tzf({ day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', ...(TF_SEC[S.tf] < 60 ? { second: '2-digit' } : {}), ...(MILLIS[S.tf] ? { fractionalSecondDigits: 3 } : {}) }).format(new Date(t * 1000));
  function chartOptions() {
    const L = S.look, C = S.crosshair, ch = { color: rgba(C.color, C.opacity), width: C.width, style: C.style, labelVisible: C.labels, labelBackgroundColor: C.labelBg };
    const G = g => ({ color: rgba(g.color, g.opacity), visible: g.on, style: g.style });
    const bg = hasBg() ? { type: 'solid', color: 'rgba(0,0,0,0)' } : L.bgType === 'gradient' ? { type: 'gradient', topColor: L.bg, bottomColor: L.bg2 } : { type: 'solid', color: L.bg };
    return {
      autoSize: true,
      layout: { background: bg, textColor: rgba(L.timeColor || L.text, L.timeOp ?? 100), fontSize: L.fontSize, nxScaleFont: L.scaleFs || 0, fontFamily: fontCss(L.font), attributionLogo: false, panes: { separatorColor: L.sepColor, enableResize: true } },
      grid: { vertLines: G(L.gridV), horzLines: G(L.gridH) },
      crosshair: { mode: C.mode === 2 ? LW.CrosshairMode.Hidden : C.mode === 1 ? LW.CrosshairMode.Magnet : C.mode === 3 ? (LW.CrosshairMode.MagnetOHLC ?? 1) : LW.CrosshairMode.Normal, vertLine: ch, horzLine: ch },
      rightPriceScale: { textColor: rgba(L.scaleColor || L.text, L.scaleOp ?? 100), borderVisible: L.scaleEdge !== false, nxWidth: L.scaleW || 0, nxSqueeze: L.scaleNum ? 0.8 : 1, visible: !L.hideScale, borderColor: L.scaleLine, mode: L.scale, invertScale: L.invert, scaleMargins: { top: L.marginTop / 100, bottom: L.marginBottom / 100 } },
      timeScale: { maxBarSpacing: CS_LIM.spacing[1], visible: !L.hideTime, borderVisible: !!L.timeLine, borderColor: L.scaleLine, timeVisible: true, secondsVisible: TF_SEC[S.tf] < 60, rightOffset: L.rightOffset,
                   tickMarkFormatter: (t, type) => tzf([{ year: 'numeric' }, { month: 'short' }, { day: 'numeric', month: 'short' }, { hour: '2-digit', minute: '2-digit' },
                                                       { hour: '2-digit', minute: '2-digit', second: '2-digit', ...(MILLIS[S.tf] ? { fractionalSecondDigits: 1 } : {}) }][type] || { hour: '2-digit', minute: '2-digit' }).format(new Date(t * 1000)) },
      localization: { timeFormatter: fmtTime, locale: 'sk-SK' },
      handleScale: { axisPressedMouseMove: { time: true, price: true }, mouseWheel: !pageScroll(), pinch: true, axisDoubleClickReset: { time: true, price: true } },
      handleScroll: { mouseWheel: false, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
    };
  }
  const shown = s => s.visible && s.tfs[S.tf] !== false;

  // ---- trades on the chart: SL / TP / partial TP lines you drag with the mouse, entry → exit connectors -------
  // The data comes from NEXUS (in a small chart of the 4-chart layout: from the main window's NEXUS).
  const NX = () => (EMBED ? (parent.NEXUS || null) : window.NEXUS);
  function logicalOf(t) {
    const T = D ? D.t : [], n = T.length, bs = TF_SEC[S.tf];
    if (!n) return 0;
    if (t <= T[0]) return (t - T[0]) / bs;
    if (t >= T[n - 1]) return n - 1 + (t - T[n - 1]) / bs;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
    return lo + (t - T[lo]) / (T[hi] - T[lo]);
  }
  class TradeLines {
    constructor() { this.p = null; this.hits = []; this.hover = null; this.drag = null; }
    attached(p) { this.p = p; } detached() { this.p = null; }
    update() { if (this.p) this.p.requestUpdate(); }
    updateAllViews() {}
    paneViews() { return [{ zOrder: () => 'top', renderer: () => ({ draw: target => this.draw(target) }) }]; }
    draw(target) {
      const nx = NX();
      this.hits = [];
      if (!this.p || !nx || !nx.chartLines || !D) return;
      const series = this.p.series, ts = this.p.chart.timeScale(), lines = nx.chartLines(S.symbol), segs = nx.chartTrades(S.symbol);
      target.useMediaCoordinateSpace(({ context: ctx, mediaSize: { width: W } }) => {
        // closed trades: a dotted connector from the entry to the exit, green = profit, red = loss
        for (const s of segs) {
          const x1 = ts.logicalToCoordinate(logicalOf(s.t1)), x2 = ts.logicalToCoordinate(logicalOf(s.t2)), y1 = series.priceToCoordinate(s.p1), y2 = series.priceToCoordinate(s.p2);
          if ([x1, x2, y1, y2].some(v => v === null)) continue;
          ctx.strokeStyle = s.win ? S.look.up : S.look.down; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
          for (const [x, y] of [[x1, y1], [x2, y2]]) { ctx.beginPath(); ctx.arc(x, y, 3, 0, 2 * Math.PI); ctx.fillStyle = ctx.strokeStyle; ctx.fill(); }
        }
        ctx.font = '600 11px system-ui'; ctx.textBaseline = 'middle';
        for (const l of lines) {
          const y = series.priceToCoordinate(l.price);
          if (y === null) continue;
          const key = lineKey(l), hot = this.hover === key || (this.drag && this.drag.key === key);
          ctx.strokeStyle = l.color; ctx.lineWidth = hot ? 2 : 1; ctx.setLineDash(l.solid ? [] : [6, 4]); ctx.globalAlpha = l.plan ? 0.85 : 1;
          ctx.beginPath(); ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(W, Math.round(y) + 0.5); ctx.stroke(); ctx.setLineDash([]);
          // the label with the money result, a grip to drag and ✕ to remove
          const text = (l.drag ? '⇕ ' : '') + l.text, tw = ctx.measureText(text).width, bw = tw + 14 + (l.del || l.plan ? 18 : 0), bx = W - bw - 70, by = Math.round(y) - 9;
          ctx.fillStyle = l.color; ctx.globalAlpha = hot ? 1 : 0.92;
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, bw, 18, 4) : ctx.rect(bx, by, bw, 18); ctx.fill(); ctx.globalAlpha = 1;
          ctx.fillStyle = '#fff'; ctx.fillText(text, bx + 7, by + 9.5);
          if (l.del || l.plan) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(bx + bw - 18, by, 18, 18); ctx.fillStyle = '#fff'; ctx.fillText('✕', bx + bw - 13, by + 9.5); }
          this.hits.push({ l, y, x0: bx + bw - 18, x1: bx + bw, del: !!(l.del || l.plan) });
          let bx2 = bx;
          for (const [id, t] of [...(l.btns || [])].reverse()) {
            const w = ctx.measureText(t).width + 12; bx2 -= w + 3;
            ctx.fillStyle = this.hoverBtn === key + '|' + id ? l.color : 'rgba(18,21,30,.9)';
            ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx2, by, w, 18, 4) : ctx.rect(bx2, by, w, 18); ctx.fill();
            ctx.strokeStyle = l.color; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(t, bx2 + 6, by + 9.5);
            this.hits.push({ l, y, x0: bx2, x1: bx2 + w, btn: id });
          }
        }
      });
    }
    lineAt(x, y) {
      let best = null;
      for (const h of this.hits) if (h.l.drag && Math.abs(h.y - y) <= 6 && (!best || Math.abs(h.y - y) < Math.abs(best.y - y))) best = h;
      return best;
    }
  }
  let tradeLines = null;
  const lineKey = l => `${l.pid}|${l.kind}|${l.idx ?? ''}`;
  function refreshTrades(markers) {
    if (tradeLines) tradeLines.update();
    if (markers) updateMarkers();
  }
  window.NX_refreshTrades = refreshTrades;
  // drag a level: capture on the wrapper, before the drawing tools and the chart's own panning
  $('#chartWrap').addEventListener('pointerdown', e => {
    const nx = NX();
    if (!tradeLines || !nx || !chart || e.button !== 0 || e.target.closest('.no-chart')) return;
    const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top - mainTop();
    if (x > chart.paneSize(mainIdx).width || y < 0) return;
    const hb = tradeLines.hits.find(q => q.btn && Math.abs(q.y - y) <= 9 && x >= q.x0 && x <= q.x1);
    if (hb) { e.stopPropagation(); e.preventDefault(); if (nx.lineAction) nx.lineAction(hb.l.pid, hb.btn, hb.l.kind, hb.l.idx); refreshTrades(true); return; }
    const h = tradeLines.lineAt(x, y) || tradeLines.hits.find(q => q.del && Math.abs(q.y - y) <= 9 && x >= q.x0 && x <= q.x1);
    if (!h) return;
    e.stopPropagation(); e.preventDefault();
    if (h.del && x >= h.x0 && x <= h.x1) { nx.removeLine(h.l.pid, h.l.kind, h.l.idx); refreshTrades(true); return; }
    tradeLines.drag = { key: lineKey(h.l), l: h.l };
    chart.applyOptions({ handleScroll: false, handleScale: false });
    const move = ev => {
      const yy = ev.clientY - el.getBoundingClientRect().top - mainTop(), price = main.coordinateToPrice(yy);
      if (price === null) return;
      nx.moveLine(h.l.pid, h.l.kind, h.l.idx, price, false); tradeLines.update();
    };
    const up = ev => {
      window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true);
      const yy = ev.clientY - el.getBoundingClientRect().top - mainTop(), price = main.coordinateToPrice(yy);
      if (price !== null) nx.moveLine(h.l.pid, h.l.kind, h.l.idx, price, true);
      tradeLines.drag = null; el.style.cursor = '';
      const o = chartOptions(); chart.applyOptions({ handleScroll: o.handleScroll, handleScale: o.handleScale });
      refreshTrades(false);
    };
    window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', up, true);
  }, true);
  $('#chartWrap').addEventListener('pointermove', e => {
    if (!tradeLines || !chart || tradeLines.drag) return;
    const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top - mainTop();
    const hb = tradeLines.hits.find(q => q.btn && Math.abs(q.y - y) <= 9 && x >= q.x0 && x <= q.x1), hk = hb ? lineKey(hb.l) + '|' + hb.btn : null;
    const h = hb ? null : tradeLines.lineAt(x, y), key = h ? lineKey(h.l) : null;
    if (key !== tradeLines.hover || hk !== tradeLines.hoverBtn) { tradeLines.hover = key; tradeLines.hoverBtn = hk; el.style.cursor = hb ? 'pointer' : h ? 'ns-resize' : ''; tradeLines.update(); }
  });

  // ---- pick a price / a bar with the mouse (trade panel levels 🎯, learning areas ✂) ------------------------------
  // The click is caught before the drawing tools and the chart's own panning; Esc cancels. A price snaps to the bar's
  // high / low / open / close when the mouse is within 8 px of it.
  let pickReq = null;
  function pickChart(text, o = {}) {
    if (pickReq) pickReq.done(null);
    return new Promise(res => {
      const h = $('#hint'); h.textContent = text + ' · Esc = zrušiť'; h.style.display = '';
      el.classList.add('picking');
      pickReq = { o, done: v => { pickReq = null; h.style.display = 'none'; el.classList.remove('picking'); pickBand(); pickLine(); res(v); } };
    });
  }
  function pickAt(e) {
    if (!chart || !disp.length) return null;
    const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top - mainTop(), ps = chart.paneSize(mainIdx);
    if (x < 0 || x > ps.width || y < 0 || y > ps.height) return null;
    const lg = chart.timeScale().coordinateToLogical(x), i = lg === null ? null : Math.max(0, Math.min(disp.length - 1, Math.round(lg)));
    let price = main.coordinateToPrice(y);
    if (i !== null && price !== null) { const b = disp[i]; let best = 8; for (const v of [b.high, b.low, b.open, b.close]) { const yy = main.priceToCoordinate(v); if (yy !== null && Math.abs(yy - y) < best) { best = Math.abs(yy - y); price = v; } } }
    return { x, i, price, time: i === null ? null : disp[i].time };
  }
  function pickBand(x0, x1) {
    let b = $('#pickBand');
    if (x0 === undefined) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'pickBand'; $('#chartWrap').appendChild(b); }
    const wr = $('#chartWrap').getBoundingClientRect(), r = el.getBoundingClientRect();
    Object.assign(b.style, { left: r.left - wr.left + x0 + 'px', width: Math.max(2, x1 - x0) + 'px', top: r.top - wr.top + mainTop() + 'px', height: chart.paneSize(mainIdx).height + 'px' });
  }
  window.addEventListener('pointerdown', e => {
    if (!pickReq || e.button !== 0 || !e.target.closest('#chartWrap') || e.target.closest('.no-chart')) return;
    const p = pickAt(e); if (!p) return;
    e.stopImmediatePropagation(); e.preventDefault();
    pickReq.done(p);
  }, true);
  function pickLine(p) {
    let b = $('#pickLine');
    if (!p || p.price == null) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'pickLine'; b.innerHTML = '<span></span>'; $('#chartWrap').appendChild(b); }
    const wr = $('#chartWrap').getBoundingClientRect(), r = el.getBoundingClientRect(), y = main.priceToCoordinate(p.price);
    Object.assign(b.style, { top: r.top - wr.top + mainTop() + y + 'px', left: r.left - wr.left + 'px', width: chart.paneSize(mainIdx).width + 'px' });
    b.firstChild.textContent = `${pickReq.o.label ? pickReq.o.label(p.price) + ' · ' : ''}${fmt(p.price)}`;
  }
  window.addEventListener('pointermove', e => {
    if (!pickReq) return;
    if (pickReq.o.from == null) { if (!pickReq.o.bar) { const p = pickAt(e); pickLine(p); } return; }
    const p = pickAt(e); if (!p) return;
    const ts = chart.timeScale(), x0 = ts.logicalToCoordinate(pickReq.o.from), hb = ts.options().barSpacing / 2; if (x0 === null) return;
    pickBand(Math.min(x0, p.x) - hb, Math.max(x0, p.x) + hb);
  });

  // ---- ✂ learning areas: mark bars that already happened (e.g. 20 × 5 min) – statistics and every indicator in numbers ------
  // are stored on the server as a saved move (kind 'case'): 🎲 long / short learns from them and Claude sees them in the summary.
  const AREA_TYPES = [['brk_vol', '⚡ Prudký prieraz s veľkým objemom'], ['brk_low', '💨 Prudký prieraz bez veľkého objemu'], ['tl_wait', '📐 Čakanie na prieraz trendovej čiary'],
    ['after_vol', '🌊 Po pohybe s veľkým objemom (retracement)'], ['retest', '🎯 Pomalý retracement s malým objemom k presnej úrovni'], ['range', '▭ Konsolidácia / range'], ['other', '✎ Iné']];
  const AREA_KEYS = [['rsi.rsi', 'RSI'], ['rsi.slope', 'RSI zmena za 3 sv.'], ['macd.state', 'MACD histogram (stav −2…2)'], ['macd.cross', 'MACD nad / pod signálom'], ['stoch.k', 'Stochastic %K'],
    ['adx.adx', 'ADX'], ['cci.cci', 'CCI'], ['mfi.mfi', 'MFI'], ['bbpct.pb', 'Bollinger %B'], ['vol.x', 'Objem × priemer 20'], ['vol.buy', 'Nákupy % z objemu'], ['bar.body', 'Telo sviečky (ATR)'],
    ['ret.20', 'Pohyb za 20 sv. (ATR)'], ['atr.pct', 'Volatilita ATR (percentil)']];
  const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN), r2 = x => (Number.isFinite(x) ? Math.round(x * 100) / 100 : null);
  function areaStats(X, i0, i1) {
    const F = LAB.build(X), A = F.atr, { o, h, l, c, v, bv } = X, a = A[i0] > 0 ? A[i0] : A[i1], n = i1 - i0 + 1, seg = arr => arr.slice(i0, i1 + 1);
    const dir = Math.sign(c[i1] - o[i0]) || 1, hi = Math.max(...seg(h)), lo = Math.min(...seg(l));
    const prevVol = avg(v.slice(Math.max(0, i0 - 20), i0).filter(x => x > 0)) || avg(seg(v)) || 1;
    let jv = i0, jb = i0, jx = i0;
    for (let j = i0; j <= i1; j++) { if (v[j] > v[jv]) jv = j; if (Math.abs(c[j] - o[j]) > Math.abs(c[jb] - o[jb])) jb = j; if (dir > 0 ? h[j] > h[jx] : l[j] < l[jx]) jx = j; }
    // impulse up to the extreme in the direction of the move, retracement after it
    const ext = dir > 0 ? h[jx] : l[jx], imp = (ext - o[i0]) * dir;
    let jr = jx; for (let j = jx + 1; j <= i1; j++) if (dir > 0 ? l[j] < l[jr] : h[j] > h[jr]) jr = j;
    const pr = jr > jx ? (dir > 0 ? l[jr] : h[jr]) : ext, back = (ext - pr) * dir;
    const volImp = avg(v.slice(i0, jx + 1)), volBack = jx < i1 ? avg(v.slice(jx + 1, i1 + 1)) : NaN;
    let sharp = 0, js = i0; for (let j = i0; j + 2 <= i1; j++) { const m = Math.abs(c[j + 2] - o[j]) / (A[j] || a); if (m > sharp) { sharp = m; js = j; } }
    let bs = 0, bt = 0; for (let j = i0; j <= i1; j++) if (Number.isFinite(bv[j]) && v[j] > 0) { bs += bv[j]; bt += v[j]; }
    // auto trendlines and levels known up to the end of the area: what happened at them inside it
    let evs = [], lines = 0, near = null;
    try {
      const R = TL.run(sliceD(X, i1 + 1), { k: S.auto.k || TL.zigK(S.tf, TF_SEC[S.tf]) });
      evs = R.events.filter(e => e.i >= i0 && e.i <= i1).map(e => ({ i: e.i, sig: e.signal, dir: e.dir, what: e.what }));
      const live = x => x.created <= i1 && (x.ended == null || x.ended >= i0);
      lines = R.lines.filter(x => live(x) && x.touches >= 3).length;
      if (back > 0) {        // where the retracement stopped: the nearest level or line, in ATR
        for (const lv of R.levels.filter(x => live(x) && x.touches >= 2 && x.created <= jr)) { const d = Math.abs(lv.price - pr) / a; if (!near || d < near.dist) near = { what: `úroveň (${lv.touches}× dotyk)`, dist: r2(d), price: lv.price }; }
        for (const ln of R.lines.filter(x => live(x) && x.created <= jr)) { const lp = R.value(ln, jr), d = Math.abs(lp - pr) / a; if (Number.isFinite(d) && (!near || d < near.dist)) near = { what: `trendová čiara (${ln.touches}× dotyk)`, dist: r2(d), price: lp }; }
      }
    } catch (e) {}
    const st = { n, dir, move: r2((c[i1] - o[i0]) / a), pct: r2(100 * (c[i1] - o[i0]) / o[i0]), range: r2((hi - lo) / a), hi, lo, atr: a,
      volX: r2(avg(seg(v)) / prevVol), maxVolX: r2(v[jv] / prevVol), jv: jv - i0, buy: bt ? Math.round(100 * bs / bt) : null,
      body: r2(Math.abs(c[jb] - o[jb]) / (A[jb] || a)), bodyVolX: r2(v[jb] / prevVol), jb: jb - i0, sharp: r2(sharp), js: js - i0,
      imp: r2(imp / a), impBars: jx - i0 + 1, impVolX: r2(volImp / prevVol), back: imp > 0 ? Math.round(100 * back / imp) : 0, backVol: Number.isFinite(volBack) && volImp > 0 ? r2(volBack / volImp) : null,
      lines, brk: evs.filter(e => /BREAK/.test(e.sig)).length, touch: evs.filter(e => /TOUCH|BOUNCE/.test(e.sig)).length, near };
    st.type = st.back >= 30 && st.impVolX >= 1.5 && st.backVol !== null && st.backVol < 0.8 ? (near && near.dist <= 0.25 ? 'retest' : 'after_vol')
      : st.sharp >= 2 || st.body >= 1.2 ? (st.maxVolX >= 2 ? 'brk_vol' : 'brk_low') : st.range <= 2.5 ? (lines ? 'tl_wait' : 'range') : 'other';
    return { F, st, evs };
  }
  // your entry inside the area: which came first after it, the stop or the target (on the bars we have)
  function entryResult(X, j, dir, price, sl, tp) {
    for (let k = j + 1; k < X.c.length; k++) {
      if (sl && (dir > 0 ? X.l[k] <= sl : X.h[k] >= sl)) return { hit: -1, bars: k - j, pnl: r2((sl - price) * dir) };
      if (tp && (dir > 0 ? X.h[k] >= tp : X.l[k] <= tp)) return { hit: 1, bars: k - j, pnl: r2((tp - price) * dir) };
    }
    const k = X.c.length - 1; return { hit: 0, bars: k - j, pnl: r2((X.c[k] - price) * dir) };
  }
  async function areaLearn() {
    if (EMBED || !chart) return;
    const a = await pickChart('✂ Oblasť na učenie: klikni na PRVÚ sviečku', { bar: true }); if (!a || a.i == null) return;
    const b = await pickChart('✂ Teraz klikni na POSLEDNÚ sviečku oblasti', { from: a.i }); if (!b || b.i == null) return;
    // Heikin Ashi / Renko change the bars: the statistics use the real candles of that time
    const R = src(), t0 = disp[Math.min(a.i, b.i)].time, t1 = disp[Math.max(a.i, b.i)].time;
    const i0 = Math.max(0, R.findIndex(x => x.time >= t0)), ix = R.findIndex(x => x.time > t1), i1 = (ix < 0 ? R.length : ix) - 1;
    if (i1 - i0 < 2) { toast('Oblasť musí mať aspoň 3 sviečky'); return; }
    if (i1 - i0 > 400) { toast('Oblasť je príliš dlhá (najviac 400 sviečok)'); return; }
    if (i0 < 30) toast('Pozor: pred oblasťou je málo sviečok – niektoré indikátory ešte nemajú hodnotu');
    areaDialog(toD(R), i0, i1);
  }
  function areaDialog(X, i0, i1) {
    const { F, st, evs } = areaStats(X, i0, i1), m = KS.macd(X.c, 12, 26, 9), rs = KS.rsi(X.c, 14), dg = sym().digits ?? 2;
    const when = t => tzf({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(t * 1000));
    const num = x => (Number.isFinite(x) ? (Math.abs(x) >= 1000 ? fmt(x) : x.toFixed(Math.abs(x) >= 100 ? 1 : 2)) : '–');
    const sgn = x => (x > 0 ? '+' : '') + num(x), fA = LAB.featuresAt(F, i0), fC = LAB.featuresAt(F, i1);
    const E = { j: i0 + st.jb, dir: st.dir };
    const setE = () => { E.price = X.c[E.j]; E.sl = E.dir > 0 ? Math.min(...X.l.slice(i0, E.j + 1)) : Math.max(...X.h.slice(i0, E.j + 1)); E.tp = E.price + 2 * (E.price - E.sl); };
    setE();
    const card = (k, v, s) => `<div><small>${k}</small><b>${v}</b>${s ? `<span>${s}</span>` : ''}</div>`;
    const d = openDialog(`<div class="dlg-h"><span>✂ Oblasť na učenie · ${esc(sym().name)} ${S.tf} · ${st.n} sviečok · ${when(X.t[i0])} – ${when(X.t[i1])}</span><button class="ib" data-x>✕</button></div>
      <div class="dlg-b ar-dlg">
        <div class="ar-sum">
          ${card('Pohyb', `<span class="${st.dir > 0 ? 'up' : 'dn'}">${sgn(st.move)} ATR</span>`, `${sgn(st.pct)} % · rozsah ${num(st.range)} ATR`)}
          ${card('Objem v oblasti', `${num(st.volX)}×`, `oproti 20 sviečkam pred ňou${st.buy !== null ? ` · nákupy ${st.buy} %` : ''}`)}
          ${card('Najväčší objem', `${num(st.maxVolX)}×`, `sviečka ${st.jv + 1}`)}
          ${card('Najprudší pohyb', `${num(st.sharp)} ATR`, `za 3 sviečky od ${st.js + 1}. · najväčšie telo ${num(st.body)} ATR pri objeme ${num(st.bodyVolX)}×`)}
          ${card('Impulz', `${num(st.imp)} ATR`, `${st.impBars} sviečok · objem ${num(st.impVolX)}×`)}
          ${card('Retracement', `${st.back} %`, st.backVol !== null ? `objem ${num(st.backVol)}× impulzu${st.backVol < 0.8 ? ' (pomalý, slabý)' : ''}` : 'žiadny')}
          ${card('Čiary a úrovne', `${st.lines} čiar 3+`, `${st.touch} dotykov · ${st.brk} prierazov`)}
          ${card('Retracement skončil pri', st.near ? `${num(st.near.dist)} ATR` : '–', st.near ? `${esc(st.near.what)} ${st.near.price.toFixed(dg)}` : 'žiadna blízka úroveň')}
        </div>
        <div class="fld"><span>Typ situácie</span><select data-ty>${AREA_TYPES.map(([k, n]) => `<option value="${k}" ${k === st.type ? 'selected' : ''}>${n}</option>`).join('')}</select><small class="muted">predvolený = odhad z čísel</small></div>
        <div class="sec2">Tvoj vstup</div>
        <div class="fld ar-e"><span>Sviečka a smer</span><select data-ej>${Array.from({ length: st.n }, (_, k) => `<option value="${i0 + k}" ${i0 + k === E.j ? 'selected' : ''}>${k + 1}. · ${when(X.t[i0 + k])} · ${X.c[i0 + k].toFixed(dg)}</option>`).join('')}</select>
          <select data-ed><option value="1" ${E.dir > 0 ? 'selected' : ''}>▲ Long</option><option value="-1" ${E.dir < 0 ? 'selected' : ''}>▼ Short</option></select></div>
        <div class="fld ar-e"><span>Vstup · SL · TP</span><input data-ev="price" type="number" step="any"><input data-ev="sl" type="number" step="any" placeholder="SL"><input data-ev="tp" type="number" step="any" placeholder="TP"></div>
        <div class="ar-res"></div>
        <div class="sec2">Indikátory v číslach</div>
        <div class="ar-tw"><table class="ar-t"></table></div>
        ${evs.length ? `<div class="sec2">Udalosti v oblasti</div><div class="ar-ev">${evs.map(e => `<span class="${e.dir > 0 ? 'up' : 'dn'}">${e.i - i0 + 1}. ${esc((TL.NAMES || {})[e.sig] || e.sig)}</span>`).join('')}</div>` : ''}
        <div class="fld"><span>Poznámka</span><textarea data-note rows="2" placeholder="Čo si tu videl, prečo vstup, čo by si nabudúce urobil inak…"></textarea></div>
      </div>
      <div class="dlg-f"><span class="grow"></span><button class="btn" data-x>Zrušiť</button><button class="btn pri" data-save>💾 Uložiť do učenia</button></div>`, null, 'ar-wide');
    const paint = () => {
      const fB = LAB.featuresAt(F, E.j), rows = [['MACD', m.macd], ['MACD signál', m.signal], ['MACD histogram', m.hist]].map(([n, arr]) => [n, arr[i0], arr[E.j], arr[i1]])
        .concat(AREA_KEYS.map(([k, n]) => [n, fA[k], fB[k], fC[k]]));
      $('.ar-t', d).innerHTML = `<tr><th></th><th>Začiatok<small>${when(X.t[i0])}</small></th><th>Tvoj vstup<small>${when(X.t[E.j])}</small></th><th>Koniec<small>${when(X.t[i1])}</small></th></tr>` +
        rows.map(([n, a, b, c]) => `<tr><td>${n}</td><td>${num(a)}</td><td><b>${num(b)}</b></td><td>${num(c)}</td></tr>`).join('');
      for (const k of ['price', 'sl', 'tp']) { const x = $(`[data-ev="${k}"]`, d); if (document.activeElement !== x) x.value = Number.isFinite(E[k]) ? E[k].toFixed(dg) : ''; }
      const r = entryResult(X, E.j, E.dir, E.price, E.sl, E.tp), risk = Math.abs(E.price - E.sl);
      E.res = { ...r, rr: risk && E.tp ? r2(Math.abs(E.tp - E.price) / risk) : null, r: risk ? r2(r.pnl / risk) : null };
      $('.ar-res', d).innerHTML = `${r.hit > 0 ? '<b class="up">✓ TP prišiel prvý</b>' : r.hit < 0 ? '<b class="dn">✗ SL prišiel prvý</b>' : '<b>… ešte ani SL, ani TP</b>'} za ${r.bars} sviečok · ${sgn(r.pnl)} b${E.res.r !== null ? ` · ${sgn(E.res.r)} R` : ''}${E.res.rr ? ` · plán R:R 1:${E.res.rr}` : ''}`;
    };
    paint();
    $('[data-ej]', d).onchange = e => { E.j = +e.target.value; setE(); paint(); };
    $('[data-ed]', d).onchange = e => { E.dir = +e.target.value; setE(); paint(); };
    $$('[data-ev]', d).forEach(x => x.onchange = () => { E[x.dataset.ev] = x.value === '' ? null : +x.value; paint(); });
    $$('[data-x]', d).forEach(x => x.onclick = closeDialog);
    $('[data-save]', d).onclick = async () => {
      const ty = $('[data-ty]', d).value, note = $('[data-note]', d).value.trim(), pick = f => Object.fromEntries(AREA_KEYS.map(([k]) => [k, f[k]]).filter(([, x]) => Number.isFinite(x)));
      const rec = LAB.caseRecord(F, { symbol: S.symbol, tf: S.tf }, i0, i1, S.labeler || '', `[${AREA_TYPES.find(t => t[0] === ty)[1]}] ${note}`.trim());
      rec.outcome = { ...rec.outcome, setup: ty, area: st, fEnd: pick(fC),
        entry: { t: X.t[E.j], bar: E.j - i0 + 1, dir: E.dir, price: E.price, sl: E.sl, tp: E.tp, res: E.res, rsi: r2(rs[E.j]), macd: r2(m.macd[E.j]), signal: r2(m.signal[E.j]), hist: r2(m.hist[E.j]), f: pick(LAB.featuresAt(F, E.j)) } };
      try { await LAB.api.save([rec]); } catch (e) { toast('⚠ Uloženie zlyhalo: ' + e.message); return; }
      if (LAB.forget) LAB.forget('case');
      closeDialog(); toast(`✂ Uložené do učenia: ${AREA_TYPES.find(t => t[0] === ty)[1]} · ${st.n} sviečok${S.labeler ? '' : ' (bez mena – nastav ho v Chamel → Účet)'}`);
    };
  }

  // ---- 🪟 floating indicators: MACD, RSI… (and volume if you want) in their own box over the chart -----------------------
  // The box has its own small chart and price scale, follows the main chart's time range and crosshair, and never takes
  // height from the candles. Drag it by its title, resize it by the corner, drag its price axis to scale it.
  // s.float: true / false per indicator, undefined = the Add-ons switch (S.addons.float); s.box = {x, y, w, h} in % of the chart.
  function isFloat(s, def = KS.STUDIES[s.type]) {
    return false; // floating windows removed (v60) – indicators always in panels
    if (!def || def.custom || def.pattern || s.overlay) return false;
    if (def.pane === true) return s.float ?? !!S.addons.float;
    return s.type === 'volume' && s.float === true;
  }
  const clampN = (a, v, b) => Math.max(a, Math.min(b, v));
  function placeFloat(u) { const b = u.s.box; Object.assign(u.fel.style, { left: b.x + '%', top: b.y + '%', width: b.w + '%', height: b.h + '%' }); }
  function makeFloat(u, k) {
    const s = u.s, wrap = $('#chartWrap');
    if (!s.box || s.box.x === undefined) s.box = { x: 1 + (k % 2) * 45, y: clampN(4, 70 - Math.floor(k / 2) * 27, 90), w: 43, h: 25 };
    const el = u.fel = document.createElement('div'); el.className = 'fl-box no-chart';
    el.innerHTML = `<div class="fl-h"><span class="fl-n">${esc(u.def.label(s))}</span><span class="fl-v"></span><span class="grow"></span>
      <button data-fa="cfg" title="Nastavenia indikátora">⚙</button><button data-fa="dock" title="Späť do panela pod grafom">⇲</button><button data-fa="hide" title="Skryť">✕</button></div>
      <div class="fl-c"></div><span class="fl-rz" title="Ťahaj = veľkosť okna"></span>`;
    wrap.appendChild(el); placeFloat(u);
    const L = S.look;
    u.fc = LW.createChart($('.fl-c', el), { autoSize: true,
      layout: { background: { type: 'solid', color: 'rgba(0,0,0,0)' }, textColor: L.text, fontSize: Math.max(9, L.fontSize - 1), fontFamily: fontCss(L.font), attributionLogo: false },
      grid: { vertLines: { visible: false }, horzLines: { color: rgba(L.gridH.color, 45), visible: L.gridH.on } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.12, bottom: 0.08 } }, timeScale: { visible: false, borderVisible: false },
      crosshair: { mode: 0, vertLine: { labelVisible: false, color: rgba(S.crosshair.color, 60) }, horzLine: { color: rgba(S.crosshair.color, 60) } },
      handleScroll: false, handleScale: { axisPressedMouseMove: { time: false, price: true }, axisDoubleClickReset: { price: true, time: false }, mouseWheel: false, pinch: false } });
    // move by the title, resize by the corner (in % of the chart, so it fits any window size)
    const drag = (handle, fn) => {
      let d = null;
      handle.addEventListener('pointerdown', e => { if (e.button !== 0 || e.target.closest('button')) return; d = { x: e.clientX, y: e.clientY, b: { ...s.box }, W: wrap.getBoundingClientRect() }; handle.setPointerCapture(e.pointerId); e.preventDefault(); e.stopPropagation(); el.classList.add('drag'); });
      handle.addEventListener('pointermove', e => { if (!d) return; fn(d, 100 * (e.clientX - d.x) / d.W.width, 100 * (e.clientY - d.y) / d.W.height); placeFloat(u); });
      handle.addEventListener('pointerup', () => { if (d) { d = null; el.classList.remove('drag'); save(); } });
    };
    drag($('.fl-h', el), (d, dx, dy) => { s.box.x = clampN(0, d.b.x + dx, 100 - s.box.w); s.box.y = clampN(0, d.b.y + dy, 100 - 5); });
    drag($('.fl-rz', el), (d, dx, dy) => { s.box.w = clampN(12, d.b.w + dx, 100 - s.box.x); s.box.h = clampN(8, d.b.h + dy, 100 - s.box.y); });
    el.addEventListener('click', e => { const a = e.target.closest('[data-fa]'); if (!a) return;
      if (a.dataset.fa === 'cfg') studySettings(s); else if (a.dataset.fa === 'dock') { s.float = false; studiesChanged(); toast(`${u.def.name}: späť v paneli pod grafom (🧩 Add-ons ho vráti do okna)`); } else { s.visible = false; studiesChanged(); } });
    el.addEventListener('dblclick', e => { if (e.target.closest('.fl-h')) studySettings(s); });
  }
  function destroyFloats() { for (const u of units || []) if (u.fc) { try { u.fc.remove(); } catch (e) {} u.fel.remove(); u.fc = null; } $$('#chartWrap .fl-box').forEach(x => x.remove()); }
  function syncFloats(r) { if (!r) return; for (const u of units) if (u.fc) u.fc.timeScale().setVisibleLogicalRange(r); }
  // the crosshair and the values of the bar under the mouse (the last bar otherwise)
  function floatCross(p) {
    const n = D ? D.t.length : 0;
    for (const u of units) {
      if (!u.fc) continue;
      const i = p && p.logical !== undefined && p.time !== undefined ? clampN(0, Math.round(p.logical), n - 1) : n - 1;
      const keys = Object.keys(u.values).filter(k => u.values[k] && (!u.s.plots[k] || u.s.plots[k].visible !== false));
      $('.fl-v', u.fel).innerHTML = keys.slice(0, 4).map(k => { const v = u.values[k][i], st = u.s.plots[k] || u.s.plots.h1 || {};
        return `<b style="color:${st.color || 'inherit'}">${Number.isFinite(v) ? (Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(1) + 'K' : v.toFixed(Math.abs(v) >= 100 ? 1 : 2)) : '–'}</b>`; }).join(' ');
      if (p && p.time !== undefined && u.host) { const v = keys.map(k => u.values[k][i]).find(Number.isFinite); if (Number.isFinite(v)) u.fc.setCrosshairPosition(v, p.time, u.host); }
      else u.fc.clearCrosshairPosition();
    }
  }

  // pane index of the price chart (indicator panels can sit above it) and its top edge inside #chart
  let mainIdx = 0;
  const mainTop = () => { if (!chart || !mainIdx) return 0; const P = chart.panes(); let t = 0; for (let i = 0; i < mainIdx; i++) t += P[i].getHeight() + 1; return t; };
  function buildChart(keepRange) {
    const tB = performance.now();
    // undefined = keep the current zoom; null = new data, start fresh (alert focus or the newest bars)
    const range = keepRange === undefined ? (chart ? chart.timeScale().getVisibleLogicalRange() : null) : keepRange;
    destroyFloats();
    if (chart) { chart.remove(); chart = null; }
    document.body.style.setProperty('--bg', S.look.bg);
    disp = transform(src()); D = toD(disp);
    chart = LW.createChart(el, chartOptions());
    main = mainSeries(chart); livePL = null;
    main.setData(mainData()); paintLivePL();
    markersApi = LW.createSeriesMarkers(main, []);
    units = []; mainIdx = 0;
    let pane = 1;
    for (const s of studies) {
      if (!shown(s) || hideL.studies || S.hideStudies) continue;
      const def = KS.STUDIES[s.type];
      const ov = def.pane === true && s.overlay, fl = isFloat(s, def), u = { s, def, ov: ov ? 'ov' + units.length : null, pane: def.pane === true && !ov && !fl ? pane++ : 0, lines: {}, hists: {}, values: {}, fill: null, levels: false, host: null, marks: [] };
      if (fl) makeFloat(u, units.filter(x => x.fc).length);
      units.push(u);
      { const t1 = performance.now(); refreshUnit(u); u.ms = performance.now() - t1; }
    }
    // indicator panels marked "above" go over the price chart, the rest under it; u.pane then holds the real index
    const pu = units.filter(u => u.pane > 0), above = pu.filter(u => u.s.above);
    if (above.length) {
      const P = chart.panes(), order = [...above.map(u => u.pane), 0, ...pu.filter(u => !u.s.above).map(u => u.pane)], at = {};
      order.forEach((old, i) => { P[old].moveTo(i); at[old] = i; });
      mainIdx = above.length;
      for (const u of units) u.pane = at[u.pane];
    }
    const panes = chart.panes();
    if (panes.length > 1) panes.forEach((p, i) => p.setStretchFactor(i === mainIdx ? Math.max(2, 6 - panes.length) : 1));
    if (!units.some(u => u.def.custom === 'obheat')) bookClose();
    autoLayer = new AutoLayer(); main.attachPrimitive(autoLayer);
    structLayer = new StructLayer(); main.attachPrimitive(structLayer); stKey = ''; computeStruct(); probTick();
    bubbles = new Bubbles(); main.attachPrimitive(bubbles);
    probLayer = new ProbLayer(); main.attachPrimitive(probLayer);
    patLayer = new PatLayer(); main.attachPrimitive(patLayer); patRun();
    tradeLines = new TradeLines(); main.attachPrimitive(tradeLines);
    computeTL(); checkNewIdeas();
    updateMarkers();
    draw.attach(main);
    draw.hidden = !!hideL.draw;
    draw.setList(currentDrawings());
    if (view.position) draw.add(view.position);
    if (ideaPos) draw.add(ideaPos);
    legendRows();
    showOHLC(); if (mainIdx) requestAnimationFrame(() => showOHLC());
    chart.subscribeCrosshairMove(p => { lastCross = p; crossTime = p && p.time !== undefined ? p.time : null; showOHLC(crossTime); floatCross(p); });
    paintTfBadge(); requestAnimationFrame(paintOvGrips);
    if (!S.addons.fl2) { S.addons.fl2 = 1; delete S.addons.fl0; S.addons.floatBg = 35; if (S.addons.float || studies.some(x => x.float)) { S.addons.float = false; studies.forEach(x => { delete x.float; }); save(); return buildChart(keepRange); } } // indicators back in panels under the chart (v34)
    $('#chartWrap').style.setProperty('--fl-bg', ((S.addons.floatBg ?? 35) / 100).toFixed(2));
    const ts = chart.timeScale();
    if (range) ts.setVisibleLogicalRange(range);
    else if (view.focus !== undefined) focusOn(view.focus);
    else { const z = S.zoom; ts.applyOptions({ barSpacing: (z && z.bs) || S.look.candle.spacing }); ts.scrollToRealTime(); } // zoom kept, position back to the present
    ts.subscribeVisibleLogicalRangeChange(r => { if (r && r.from < 30) loadOlder(); syncFloats(r); zoomSave(); });
    if (units.some(u => u.fc)) requestAnimationFrame(() => { if (chart) { syncFloats(chart.timeScale().getVisibleLogicalRange()); floatCross(null); } });
    if (S.addons.follow && !range) followTick(true);
    paintAddonsBtn();
    perf.build = performance.now() - tB;
  }
  function focusOn(time) {
    const i = disp.findIndex(b => b.time >= time);
    if (i < 0) return;
    chart.timeScale().setVisibleLogicalRange({ from: i - 90, to: i + 50 });
  }
  // zoom (candle spacing) and how far back the chart is scrolled – saved per chart, back after reload / workspace switch
  let zoomT = null;
  function zoomNow() {
    clearTimeout(zoomT); zoomT = null;
    if (!chart || view.replay || view.focus !== undefined) return;
    const ts = chart.timeScale(), z = { bs: Math.round(ts.options().barSpacing * 100) / 100, ro: Math.round(ts.scrollPosition() * 10) / 10 };
    if (S.zoom && S.zoom.bs === z.bs && S.zoom.ro === z.ro) return;
    S.zoom = z; LS.set(KEY, persisted());
  }
  function zoomSave() { clearTimeout(zoomT); zoomT = setTimeout(zoomNow, 400); }
  let heavyAt = 0, heavyT = null;
  function liveTick() {
    if (!chart) return;
    const n = raw.length;
    if (S.type !== 'ha' && S.type !== 'renko' && !view.replay && disp === raw && D && D.t.length === n && n) {
      const i = n - 1, b = raw[i];
      D.o[i] = b.open; D.h[i] = b.high; D.l[i] = b.low; D.c[i] = b.close; D.v[i] = b.volume || 0; D.bv[i] = b.buy ?? NaN;
      main.update(pointOf(b, i));
      paintLivePL();
      if (window.NEXUS && NEXUS.tick) NEXUS.tick();
      if (crossTime === null || crossTime === undefined) showOHLC();
      followTick();
      if (document.hidden) return;
      const gap = EMBED ? 2000 : 1000, wait = gap - (Date.now() - heavyAt);
      if (wait <= 0) refreshAll(); else if (!heavyT) heavyT = setTimeout(() => { heavyT = null; if (!document.hidden) refreshAll(); }, wait);
      return;
    }
    refreshAll();          // a new bar (or Heikin Ashi / Renko / replay): everything at once
  }
  // put new data into a series: when only the last point changed (a live tick) or one bar was added, update just that
  // point – a full setData of thousands of points every second on every chart and indicator was the main live load
  const samePt = (a, b) => { for (const k in b) if (a[k] !== b[k]) return false; return true; };
  function put(se, d) {
    const p = se._d, n = d.length;
    if (p && n && (p.length === n || p.length === n - 1)) {
      let ok = true; for (let i = 0; i < n - 1; i++) if (!samePt(p[i], d[i])) { ok = false; break; }
      if (ok) { if (p.length !== n || !samePt(p[n - 1], d[n - 1])) se.update(d[n - 1]); se._d = d; return; }
    }
    se.setData(d); se._d = d;
  }
  // Re-run the indicators and push new data into the existing series (new bars, older history, every second while live).
  function refreshAll() {
    if (!chart) return;
    heavyAt = Date.now(); clearTimeout(heavyT); heavyT = null;
    disp = transform(src()); D = toD(disp);
    put(main, mainData());
    const tT = performance.now();
    units.forEach(u => { const t1 = performance.now(); refreshUnit(u); u.ms = performance.now() - t1; });
    perf.tick = performance.now() - tT;
    if (computeTL()) { checkNewIdeas(); if (S.idea.open && S.idea.tab === 'live') renderIdea(); }
    autoLayer && autoLayer.update();
    computeStruct(); structLayer && structLayer.update(); probTick(); patRun();
    bubbles && bubbles.update();
    applyTint(); paintLivePL();
    if (window.NEXUS && NEXUS.tick) NEXUS.tick();
    updateMarkers();
    draw.redraw();
    showOHLC();
    if (crossTime === null || crossTime === undefined) floatCross(null);
    followTick();
  }
  function lineOptions(u, st) {
    const prec = u.s.out.precision === 'auto' ? null : +u.s.out.precision;
    return { priceLineVisible: false, crosshairMarkerVisible: false, lastValueVisible: u.s.out.priceLabels,
      color: rgba(st.color, st.opacity * (u.s.alpha ?? 100) / 100), lineWidth: st.width, lineStyle: st.style, visible: st.visible,
      lineType: st.type === 3 ? 0 : st.type, lineVisible: st.type !== 3, pointMarkersVisible: st.type === 3,
      ...(st.type === 3 ? { pointMarkersRadius: st.width + 1 } : {}),
      ...(prec === null ? {} : { priceFormat: { type: 'price', precision: prec, minMove: 1 / 10 ** prec } }),
      ...(u.pane === mainIdx && !u.ov && !u.fc && u.s.type !== 'volume' ? { autoscaleInfoProvider: () => null } : {}) };
  }
  // ---- custom volume layers: volume profile (VPVR), volume heatmap, live order book heatmap ----------------------
  // A bar's volume is spread evenly over its high–low range (the exchange gives no volume per price for candles).
  const HEAT = [[0, [20, 40, 120, 0]], [0.25, [30, 90, 200, 0.55]], [0.5, [0, 200, 200, 0.75]], [0.75, [255, 214, 0, 0.88]], [1, [255, 60, 30, 0.95]]];
  const heatColor = (v, op) => {
    v = Math.max(0, Math.min(1, v));
    for (let k = 1; k < HEAT.length; k++) if (v <= HEAT[k][0]) { const [a, ca] = HEAT[k - 1], [b, cb] = HEAT[k], f = (v - a) / (b - a); const c = ca.map((x, j) => x + (cb[j] - x) * f); return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${c[3] * op})`; }
    return `rgba(255,60,30,${op})`;
  };
  const book = { sym: null, ws: null, cols: new Map(), last: null };       // order book: bar time → Map(price bin → max qty)
  function bookConnect() {
    const sy = sym(), key = S.symbol + '|' + S.tf;
    if (book.sym === key && book.ws) return;
    if (book.ws) { book.ws.onclose = null; book.ws.close(); }
    book.sym = key; book.cols = new Map(); book.last = null;
    const url = sy.market === 'spot' ? `wss://stream.binance.com:9443/ws/${sy.ticker.toLowerCase()}@depth20@1000ms` : `wss://fstream.binance.com/public/ws/${sy.ticker.toLowerCase()}@depth20@500ms`;
    const ws = book.ws = new WebSocket(url);
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data), bids = m.b || m.bids || [], asks = m.a || m.asks || [];
      const off = sy.off || 0, levels = [...bids.map(([p, q]) => [+p + off, +q, 1]), ...asks.map(([p, q]) => [+p + off, +q, -1])];
      book.last = levels;
      const t = raw.length ? raw[raw.length - 1].time : 0;
      let col = book.cols.get(t); if (!col) { col = new Map(); book.cols.set(t, col); if (book.cols.size > 600) book.cols.delete(book.cols.keys().next().value); }
      for (const [p, q] of levels) col.set(p, Math.max(col.get(p) || 0, q));
      units.forEach(u => u.layer && u.def.custom === 'obheat' && u.layer.update());
    };
    ws.onclose = () => { book.ws = null; };
  }
  function bookClose() { if (book.ws) { book.ws.onclose = null; book.ws.close(); book.ws = null; } book.sym = null; }
  class VolLayer {
    constructor(u) { this.u = u; this.p = null; }
    attached(p) { this.p = p; } detached() { this.p = null; if (this.u.def.custom === 'obheat') bookClose(); }
    update() { if (this.p) this.p.requestUpdate(); }
    updateAllViews() {}
    paneViews() { return [{ zOrder: () => (this.u.def.custom === 'vprofile' ? 'top' : 'bottom'), renderer: () => ({ draw: t => this.draw(t) }) }]; }
    range() {
      const ts = this.p.chart.timeScale(), vr = ts.getVisibleLogicalRange(), n = D.t.length;
      const i0 = Math.max(0, Math.floor(vr ? vr.from : 0)), i1 = Math.min(n - 1, Math.ceil(vr ? vr.to : n - 1));
      let lo = Infinity, hi = -Infinity; for (let i = i0; i <= i1; i++) { lo = Math.min(lo, D.l[i]); hi = Math.max(hi, D.h[i]); }
      return { i0, i1, lo, hi };
    }
    draw(target) {
      if (!this.p || !D || D.t.length < 2 || !this.u.s.visible) return;
      const kind = this.u.def.custom, I = this.u.s.inputs, series = this.p.series, ts = this.p.chart.timeScale();
      const { i0, i1, lo, hi } = this.range(); if (!(hi > lo)) return;
      target.useMediaCoordinateSpace(({ context: ctx, mediaSize: { width: W } }) => {
        if (kind === 'vprofile') {
          const rows = I.rows, step = (hi - lo) / rows, buy = new Array(rows).fill(0), sell = new Array(rows).fill(0);
          for (let i = i0; i <= i1; i++) {
            const a = Math.max(0, Math.floor((D.l[i] - lo) / step)), b = Math.min(rows - 1, Math.floor((D.h[i] - lo) / step)), k = b - a + 1;
            const bv = Number.isFinite(D.bv[i]) ? D.bv[i] : D.v[i] / 2, sv = D.v[i] - bv;
            for (let r = a; r <= b; r++) { buy[r] += bv / k; sell[r] += sv / k; }
          }
          const tot = buy.map((v, r) => v + sell[r]), max = Math.max(...tot), poc = tot.indexOf(max), all = tot.reduce((x, y) => x + y, 0);
          // value area: grow around the POC until it holds va % of the volume
          let va0 = poc, va1 = poc, acc = tot[poc];
          while (acc < all * I.va / 100 && (va0 > 0 || va1 < rows - 1)) { const dn = va0 > 0 ? tot[va0 - 1] : -1, up = va1 < rows - 1 ? tot[va1 + 1] : -1; if (up >= dn) acc += tot[++va1]; else acc += tot[--va0]; }
          const PL = this.u.s.plots, maxW = W * I.width / 100, right = !I.side;
          for (let r = 0; r < rows; r++) {
            const y0 = series.priceToCoordinate(lo + (r + 1) * step), y1 = series.priceToCoordinate(lo + r * step); if (y0 === null || y1 === null) continue;
            const h = Math.max(1, y1 - y0 - 1), wb = maxW * buy[r] / max, ws = maxW * sell[r] / max, inVA = r >= va0 && r <= va1, dim = inVA ? 1 : 0.45;
            const x0 = right ? W - wb - ws : 0;
            ctx.fillStyle = rgba(PL.buy.color, PL.buy.opacity * dim); ctx.fillRect(x0, y0, wb, h);
            ctx.fillStyle = rgba(PL.sell.color, PL.sell.opacity * dim); ctx.fillRect(x0 + wb, y0, ws, h);
            if (inVA && (r === va0 || r === va1)) { ctx.fillStyle = rgba(PL.va.color, PL.va.opacity); ctx.fillRect(right ? W - maxW : 0, r === va1 ? y0 : y0 + h - 1, maxW, 1); }
          }
          const yp = series.priceToCoordinate(lo + (poc + 0.5) * step);
          if (yp !== null) { ctx.strokeStyle = rgba(PL.poc.color, PL.poc.opacity); ctx.lineWidth = PL.poc.width; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(0, yp); ctx.lineTo(W, yp); ctx.stroke(); ctx.setLineDash([]);
            ctx.fillStyle = rgba(PL.poc.color, 100); ctx.font = '600 10px system-ui'; ctx.textAlign = right ? 'right' : 'left'; ctx.fillText(`POC ${fmt(lo + (poc + 0.5) * step)}`, right ? W - maxW - 6 : maxW + 6, yp - 3); }
          return;
        }
        const rows = I.rows, step = (hi - lo) / rows, op = I.opacity / 100, bs = ts.options().barSpacing, cw = Math.max(1, bs);
        const yOf = r => [series.priceToCoordinate(lo + (r + 1) * step), series.priceToCoordinate(lo + r * step)];
        if (kind === 'vheat') {
          // rolling volume profile of the last `win` bars for every column: high-volume price zones show as bands over time
          const grid = [], win = I.win || 50, acc = new Array(rows).fill(0); let max = 0;
          const put = (i, sgn) => { if (i < 0) return; const a = Math.floor((D.l[i] - lo) / step), b = Math.floor((D.h[i] - lo) / step), k = b - a + 1;
            for (let r = Math.max(0, a); r <= Math.min(rows - 1, b); r++) acc[r] += sgn * D.v[i] / k; };
          for (let i = Math.max(0, i0 - win + 1); i < i0; i++) put(i, 1);
          for (let i = i0; i <= i1; i++) { put(i, 1); put(i - win, -1); const col = acc.map(v => Math.max(0, v)); grid.push(col); max = Math.max(max, ...col); }
          grid.forEach((col, j) => { const x = ts.logicalToCoordinate(i0 + j); if (x === null) return;
            col.forEach((v, r) => { if (!v) return; const [y0, y1] = yOf(r); if (y0 === null || y1 === null) return; ctx.fillStyle = heatColor(Math.sqrt(v / max), op); ctx.fillRect(x - cw / 2, y0, cw, y1 - y0); }); });
          return;
        }
        // order book heatmap: columns collected live (bar time → price → biggest resting size), plus the book right now on the right
        bookConnect();
        let max = 0; for (const col of book.cols.values()) for (const q of col.values()) max = Math.max(max, q);
        if (!max) { ctx.fillStyle = 'rgba(149,152,161,.8)'; ctx.font = '12px system-ui'; ctx.fillText('Heatmapa knihy príkazov: zbieram dáta z Binance…', 12, 40); return; }
        for (const [t, col] of book.cols) {
          const i = D.t.indexOf(t); if (i < 0) continue; const x = ts.logicalToCoordinate(i); if (x === null) continue;
          const bins = new Map(); for (const [p, q] of col) { if (p < lo || p > hi) continue; const r = Math.floor((p - lo) / step); bins.set(r, (bins.get(r) || 0) + q); }
          for (const [r, q] of bins) { const [y0, y1] = yOf(r); if (y0 === null || y1 === null) continue; ctx.fillStyle = heatColor(Math.sqrt(q / max), op); ctx.fillRect(x - cw / 2, y0, cw, Math.max(1, y1 - y0)); }
        }
        if (book.last) {
          const lmax = Math.max(...book.last.map(l => l[1]));
          for (const [p, q, side] of book.last) { const y = series.priceToCoordinate(p); if (y === null) continue; const w = 80 * q / lmax;
            ctx.fillStyle = side > 0 ? 'rgba(38,166,154,.55)' : 'rgba(239,83,80,.55)'; ctx.fillRect(W - w, y - 1, w, 2); }
        }
      });
    }
  }
  function customLayer(u) { if (!u.layer) { u.layer = new VolLayer(u); main.attachPrimitive(u.layer); } u.layer.update(); }
  function refreshUnit(u) {
    const { s, def } = u, n = D.t.length, al = (s.alpha ?? 100) / 100, rgba = (c, op) => UI.rgba(c, (op ?? 100) * al);   // the indicator's own transparency
    if (def.pattern) { u.marks = KS.patternMarks(D, s); return; }
    if (def.custom) { customLayer(u); return; }
    const r = def.calc(D, s);
    // an oscillator laid over the price chart gets its own hidden scale in the bottom part of the chart
    const mk = (type, o) => { const x = u.fc ? u.fc.addSeries(type, o, 0) : chart.addSeries(type, u.ov ? { ...o, priceScaleId: u.ov } : o, u.pane); if (u.ov) { (u.ovs = u.ovs || []).push(x); x.priceScale().applyOptions({ scaleMargins: { top: 1 - (s.ovH || 30) / 100, bottom: 0.02 } }); } return x; };
    const ser = (key, type, o) => (u.hists[key] = u.hists[key] || mk(type, o));
    if (s.type === 'volume') {
      const v = ser('vol', LW.HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: 'vol', priceLineVisible: false, lastValueVisible: s.out.priceLabels });
      v.priceScale().applyOptions({ scaleMargins: u.fc ? { top: 0.1, bottom: 0 } : { top: 0.82, bottom: 0 } });
      const up = rgba(s.plots.up.color, s.plots.up.opacity), dn = rgba(s.plots.down.color, s.plots.down.opacity);
      put(v, D.t.map((t, i) => ({ time: t, value: D.v[i], color: D.c[i] >= D.o[i] ? up : dn })));
      u.values.vol = D.v;
    }
    if (def.histogram4) {                     // MACD: 4 colours (growing / falling above and below zero)
      const h = r[def.histogram4], c = ['h1', 'h2', 'h3', 'h4'].map(k => rgba(s.plots[k].color, s.plots[k].opacity));
      put(ser('h4', LW.HistogramSeries, { priceLineVisible: false, lastValueVisible: s.out.priceLabels }),
        D.t.map((t, i) => [t, h[i], h[i - 1]]).filter(([, v]) => Number.isFinite(v))
          .map(([time, v, p]) => ({ time, value: v, color: v >= 0 ? (Number.isFinite(p) && v < p ? c[1] : c[0]) : (Number.isFinite(p) && v > p ? c[2] : c[3]) })));
      u.values.hist = h;
    }
    for (const p of def.plots) {
      const st = s.plots[p.k];
      if (p.kind === 'hist' && r[p.k]) {
        const h = r[p.k], c1 = rgba(st.color, st.opacity), c2 = rgba(st.color2 || st.color, st.opacity);
        const hs = ser(p.k, LW.HistogramSeries, { priceLineVisible: false, lastValueVisible: s.out.priceLabels, visible: st.visible });
        put(hs, D.t.map((t, i) => ({ time: t, value: h[i], color: h[i] >= 0 ? c1 : c2 })).filter(x => Number.isFinite(x.value)));
        u.values[p.k] = h; u.host = u.host || hs;
      }
      if (p.kind !== 'line' || !r[p.k]) continue;
      const vals = r[p.k];
      u.values[p.k] = vals;
      const dual = def.plots.find(x => x.kind === 'dual' && x.of === p.k), dir = dual && s.plots[dual.k].visible ? { ...s.plots[dual.k], trend: dual.trend } : null;
      const point = j => {
        const v = vals[j];
        if (!dir) return { time: D.t[j], value: v };
        const down = dir.trend ? r[dir.trend][j] < 0 : Number.isFinite(vals[j - 1]) && v < vals[j - 1];
        return { time: D.t[j], value: v, color: rgba(down ? dir.color2 : dir.color, dir.opacity) };
      };
      // VWAP / pivots restart every session: one series per session, so there is a gap instead of a jump.
      const groups = [];
      if (def.sessionBreaks) {
        const key = j => (def.sessionBreaks === 'day' ? Math.floor(D.t[j] / 86400) : D.s[j]);
        let cur = null;
        for (let j = 0; j < n; j++) { if (!Number.isFinite(vals[j])) continue; if (!cur || key(j) !== cur.k) groups.push(cur = { k: key(j), d: [] }); cur.d.push(point(j)); }
      } else {
        const d = []; for (let j = 0; j < n; j++) if (Number.isFinite(vals[j])) d.push(point(j));
        groups.push({ d });
      }
      const list = u.lines[p.k] = u.lines[p.k] || [];
      while (list.length > groups.length) (u.fc || chart).removeSeries(list.pop());
      groups.forEach((g, gi) => {
        if (!list[gi]) list[gi] = mk(LW.LineSeries, { ...lineOptions(u, st), lastValueVisible: s.out.priceLabels && gi === groups.length - 1 });
        put(list[gi], g.d);
      });
      u.host = u.host || list[0];
    }
    if (!u.host && u.hists.h4) u.host = u.hists.h4;
    if (!u.levels && u.host && s.plots.levels && s.plots.levels.visible) {
      const lv = s.plots.levels;
      for (const k of ['upper', 'lower', 'level']) if (k in s.inputs) u.host.createPriceLine({ price: s.inputs[k], color: rgba(lv.color, lv.opacity), lineWidth: lv.width, lineStyle: lv.style, axisLabelVisible: true, title: '' });
      u.levels = true;
    }
    const fills = def.plots.filter(p => p.kind === 'fill' && s.plots[p.k].visible && s.plots[p.k].opacity > 0);
    if (fills.length) {
      const target = u.pane === mainIdx && !u.ov && !u.fc ? main : u.host;
      if (target && !u.fill) { u.fill = new BandFill(); target.attachPrimitive(u.fill); }
      if (u.fill) {
        const val = name => (name[0] === '=' ? D.t.map(() => s.inputs[name.slice(1)]) : (r[name] || []));
        u.fill.bands = fills.map(p => ({ top: val(p.between[0]), bot: val(p.between[1]), color: rgba(s.plots[p.k].color, s.plots[p.k].opacity),
                                        color2: p.color2 ? rgba(s.plots[p.k].color2, s.plots[p.k].opacity) : null, breaks: def.sessionBreaks }));
        u.fill.update();
      }
    }
  }
  function updateMarkers() {
    const m = [];
    for (const u of units) {
      if (!u.def.pattern) continue;
      const c = rgba(u.s.plots.mark.color, u.s.plots.mark.opacity);
      for (const k of u.marks) m.push({ time: D.t[k.i], position: k.dir < 0 ? 'aboveBar' : 'belowBar', color: c, shape: k.dir > 0 ? 'arrowUp' : k.dir < 0 ? 'arrowDown' : 'circle', text: k.text, size: 0.8 });
    }
    if (S.ideas.on && S.ideas.markers && !hideL.ideas) {
      const list = S.ideas.history ? tlIdeas : tlIdeas.slice(-1);
      for (const x of list) m.push({ time: x.time, position: x.dir > 0 ? 'belowBar' : 'aboveBar', color: x.dir > 0 ? S.look.up : S.look.down,
        shape: x.dir > 0 ? 'arrowUp' : 'arrowDown', text: '⚡' + (x.result === null ? '' : x.result > 0 ? '✓' : '✗'), size: 1 });
    }
    // your paper trades: BUY / SELL with the lots at the entry, ✕ with the result at the exit
    const nx = NX();
    if (S.tradeMarks && nx && nx.chartMarkers && D && D.t.length) {
      const T = D.t, barAt = t => { if (t < T[0]) return null; let lo = 0, hi = T.length - 1; while (lo < hi) { const k = (lo + hi + 1) >> 1; if (T[k] <= t) lo = k; else hi = k - 1; } return T[lo]; };
      // several trades on one bar (more entries, partial closes) → one marker with the total, not a stack
      const grp = new Map();
      for (const x of nx.chartMarkers(S.symbol)) {
        const time = barAt(x.time); if (time === null) continue;
        const key = `${time}|${x.kind}|${x.kind === 'in' ? x.dir : ''}`, g = grp.get(key) || grp.set(key, { time, kind: x.kind, dir: x.dir, n: 0, lots: 0, pnl: 0, text: x.text, ids: new Set() }).get(key);
        if (x.kind === 'in' && x.id !== undefined) { if (g.ids.has(x.id)) continue; g.ids.add(x.id); }   // a partly closed trade shows its entry once
        g.n++; g.lots += x.lots || 0; g.pnl += x.pnl || 0;
      }
      const usd = v => `${v < 0 ? '−' : '+'}$${Math.abs(v).toFixed(2)}`;
      for (const g of grp.values()) {
        const many = g.n > 1 ? ` (${g.n}×)` : '';
        if (g.kind === 'in') m.push({ time: g.time, position: g.dir > 0 ? 'belowBar' : 'aboveBar', color: g.dir > 0 ? '#00c853' : '#ff1744', shape: g.dir > 0 ? 'arrowUp' : 'arrowDown', text: g.n > 1 ? `${g.dir > 0 ? 'BUY' : 'SELL'} ${+g.lots.toFixed(2)}${many}` : g.text, size: 1.6 });
        else m.push({ time: g.time, position: g.dir > 0 ? 'aboveBar' : 'belowBar', color: g.pnl > 0 ? '#00c853' : '#ff1744', shape: 'square', text: g.n > 1 ? `✕ ${usd(g.pnl)}${many}` : g.text, size: 1 });
      }
    }
    m.push(...algoMarks());
    if (D && D.t.length && TF_SEC[S.tf] <= 900) {   // 🧲 VWAP alarm: touches of an untouched VWAP
      let V = []; try { V = EMBED ? parent.NX_vwMarks(S.symbol) : window.NX_vwMarks(S.symbol); } catch (e) {}
      const T = D.t, end = T[T.length - 1] + TF_SEC[S.tf];
      for (const x of V) { if (x.t < T[0] || x.t >= end) continue; let lo = 0, hi = T.length - 1; while (lo < hi) { const k = (lo + hi + 1) >> 1; if (T[k] <= x.t) lo = k; else hi = k - 1; }
        m.push({ time: T[lo], position: x.side > 0 ? 'belowBar' : 'aboveBar', color: '#f5b942', shape: 'circle', text: 'VWAP ' + VW.dur(x.age), size: 1 }); }
    }
    if (alertMark) {
      const i = disp.findIndex(b => b.time >= alertMark.time);
      if (i >= 0) m.push({ time: disp[i].time, position: alertMark.bull ? 'belowBar' : 'aboveBar', color: alertMark.bull ? S.look.up : S.look.down, shape: alertMark.bull ? 'arrowUp' : 'arrowDown', text: alertMark.text, size: 2 });
    }
    m.sort((a, b) => a.time - b.time);
    markersApi && markersApi.setMarkers(m);
  }

  // ---- legend ------------------------------------------------------------------------------------
  function showOHLC(time) {
    if (!disp.length) return;
    const lg = $('#legend'), lt = mainIdx ? 6 + mainTop() + 'px' : ''; if (lg.style.top !== lt) lg.style.top = lt;   // sits on the price chart
    const i = time === null || time === undefined ? disp.length - 1 : disp.findIndex(b => b.time === time);
    const b = disp[i < 0 ? disp.length - 1 : i], prev = disp[(i < 0 ? disp.length - 1 : i) - 1];
    const c = b.close >= b.open ? S.look.up : S.look.down, ch = prev ? b.close - prev.close : 0, G = S.legend;
    const head = [G.symbol ? (G.name === 'name' ? sym().name : G.name === 'full' ? `${sym().name} · ${sym().desc || ''}` : S.symbol) : '', G.tf ? S.tf : '', G.type ? TYPES.find(t => t[0] === S.type)[1] : ''].filter(Boolean);
    const html = (head.length ? `<span class="sym" title="Klik = zmeniť symbol">${esc(head.join(' · '))}</span>` : '') +
      (G.ohlc ? `O <b style="color:${c}">${fmt(b.open)}</b>H <b style="color:${c}">${fmt(b.high)}</b>L <b style="color:${c}">${fmt(b.low)}</b>C <b style="color:${c}">${fmt(b.close)}</b>` : '') +
      (G.change ? `<b style="color:${ch >= 0 ? S.look.up : S.look.down}">${ch >= 0 ? '+' : ''}${fmt(ch)} (${prev ? (100 * ch / prev.close).toFixed(2) : '0.00'} %)</b>` : '');
    const o = $('#ohlc'); o.innerHTML = html; o.style.display = html ? '' : 'none';
    legendValues(i < 0 ? disp.length - 1 : i);
  }
  // legend rows: every indicator of this chart – shown ones with their values, hidden ones faded (👁 brings them back)
  let legRows = [];
  function legendRows() {
    const all = S.legend.studies && !S.hideStudies && !hideL.studies;
    legRows = all ? studies.filter(s => KS.STUDIES[s.type] && (!s.temp || units.some(u => u.s === s))).map(s => ({ s, def: KS.STUDIES[s.type], u: units.find(u => u.s === s) || null })) : [];
    const rows = legRows, nOff = rows.filter(r => !r.u).length;
    const toggle = rows.length ? `<div id="lgToggle" title="${S.legendOpen ? 'Zbaliť zoznam indikátorov' : 'Rozbaliť zoznam indikátorov'}"><b class="lg-arr">${S.legendOpen ? '▾' : '▸'}</b> ${S.legendOpen ? '' : `(${rows.length}${nOff ? `, ${nOff} skrytých` : ''})`}</div><span id="lgGrip" title="Potiahni = väčšia / menšia legenda · dvojklik = 100 %">◢</span>` : '';
    $('#studies').innerHTML = (S.legendOpen ? rows.map((r, n) => { const off = !r.u, why = off && r.s.visible !== false ? 'skrytý na tomto timeframe' : 'skrytý';
      return `<div class="lg-row${off ? ' off' : ''}" data-n="${n}"><span class="lg-name">${esc(r.def.label(r.s))}${off ? ` <small>(${why})</small>` : ''}</span><span class="vals"></span>` +
      (!off && r.def.pane === true ? `<button class="lg-btn" data-a="up" title="Panel vyššie – až nad graf">↑</button><button class="lg-btn" data-a="dn" title="Panel nižšie – pod graf">↓</button>` : '') +
      `<button class="lg-btn lg-eye" data-a="eye" title="${off ? 'Zobraziť' : 'Skryť'}">${off ? '◡' : '👁'}</button><button class="lg-btn" data-a="cfg" title="Nastavenia">⚙</button>` +
      `<button class="lg-btn" data-a="del" title="Odstrániť">✕</button></div>`; }).join('<br>') + '<br>' : '') + toggle;
    const t = $('#lgToggle'); if (t) t.onclick = () => { S.legendOpen = !S.legendOpen; save(); legendRows(); showOHLC(); };
    const g = $('#lgGrip'); if (g) bindLegendGrip(g);
    $$('#studies .lg-row').forEach(div => div.addEventListener('click', e => {
      const r = rows[+div.dataset.n], b = e.target.closest('button');
      if (!b) { if (e.detail === 2) studySettings(r.s); return; }
      if (b.dataset.a === 'up' || b.dataset.a === 'dn') movePanel(r.s, b.dataset.a === 'up' ? -1 : 1);
      else if (b.dataset.a === 'eye') { if (r.u) r.s.visible = false; else { r.s.visible = true; if (r.s.tfs && r.s.tfs[S.tf] === false) r.s.tfs[S.tf] = true; } studiesChanged(); }
      else if (b.dataset.a === 'cfg') studySettings(r.s);
      else { studies = studies.filter(x => x !== r.s); studiesChanged(); }
    }));
  }
  // legend size: drag the ◢ grip (right / down = bigger), double click = 100 %; very small collapses the list
  // v81: the size is one for all charts of the open workspace – the others follow live while dragging, saved at the end
  const applyLegendScale = v => { const z = v || S.legend.scale || 100; $('#legend').style.fontSize = (12 * z / 100).toFixed(1) + 'px'; };
  if (EMBED) { try { const z = parent.NX_lgScale(); if (z) S.legend.scale = z; } catch (e) {} } else window.NX_lgScale = () => S.legend.scale || 100;
  window.NX_lgPreview = z => { applyLegendScale(z); if (!EMBED) eachPane(w => w.NX_lgPreview && w.NX_lgPreview(z)); };
  const lgPreview = z => { try { (EMBED ? parent : window).NX_lgPreview(z); } catch (e) { applyLegendScale(z); } };
  function bindLegendGrip(g) {
    g.ondblclick = () => { S.legend.scale = 100; applyLegendScale(); save(); syncAll('legend.scale'); };
    g.onpointerdown = e => {
      e.preventDefault(); e.stopPropagation(); g.setPointerCapture(e.pointerId);
      const z0 = S.legend.scale || 100, x0 = e.clientX, y0 = e.clientY;
      g.onpointermove = ev => { S.legend.scale = Math.round(Math.max(50, Math.min(250, z0 + ((ev.clientX - x0) + (ev.clientY - y0)) / 2))); lgPreview(S.legend.scale); };
      g.onpointerup = g.onpointercancel = () => { g.onpointermove = g.onpointerup = g.onpointercancel = null; if (S.legend.scale <= 55 && S.legendOpen) { S.legend.scale = 100; S.legendOpen = false; applyLegendScale(); legendRows(); showOHLC(); toast('Zoznam indikátorov zbalený – ▸ ho otvorí'); } save(); if (S.legend.scale) syncAll('legend.scale'); };
    };
  }
  function legendValues(i) {
    $$('#studies .lg-row').forEach(div => {
      const u = (legRows[+div.dataset.n] || {}).u;
      if (!u || !u.s.out.legendValues || !S.legend.values || u.def.pattern) { if (u && div.querySelector('.vals')) div.querySelector('.vals').innerHTML = u && u.def.pattern ? `<span class="lg-val muted">${u.marks.length}×</span>` : ''; return; }
      const keys = u.def.legend || (u.s.type === 'volume' ? ['vol'] : Object.keys(u.values).filter(k => !u.s.plots[k] || u.s.plots[k].visible));
      div.querySelector('.vals').innerHTML = keys.filter(k => u.values[k]).slice(0, 7).map(k => {
        const st = u.s.plots[k] || u.s.plots.up || u.s.plots.h1 || {}, v = u.values[k][i];
        const txt = !Number.isFinite(v) ? '–' : u.s.type === 'volume' || k === 'obv' || k === 'ad' ? (Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : v.toFixed(0))
          : u.s.out.precision !== 'auto' ? v.toFixed(+u.s.out.precision) : Math.abs(v) >= 1000 ? fmt(v) : v.toFixed(Math.abs(v) >= 1 ? 2 : 4);
        return `<span class="lg-val" style="color:${st.color || 'inherit'}">${txt}</span>`;
      }).join('');
    });
  }
  function studiesChanged() { save(); buildChart(); }
  function paintOvGrips() {
    $$('.ov-grip', el).forEach(x => x.remove());
    if (!chart) return;
    const ovs = units.filter(u => u.ov && u.ovs && u.ovs.length); if (!ovs.length) return;
    let sz; try { sz = chart.paneSize(mainIdx); } catch (e) { return; }
    if (!sz || !sz.height) return;
    const top0 = mainTop();
    ovs.forEach(u => {
      const g = document.createElement('div'); g.className = 'ov-grip' + (u.s.topLine === false ? ' ghost' : ''); g.title = `${u.def.name} – potiahni = výška (hlavný graf sa nezmenší)`; g.innerHTML = `<span>${esc(u.def.name)}</span>`;
      const place = () => { g.style.top = Math.round(top0 + sz.height * (1 - (u.s.ovH || 30) / 100) - 4) + 'px'; g.style.width = sz.width + 'px'; };
      place(); el.appendChild(g);
      g.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); studyMenu(e, u.s); };
      g.addEventListener('pointerdown', e => {
        if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); g.setPointerCapture(e.pointerId); g.classList.add('drag');
        const mv = ev => { const r = el.getBoundingClientRect(), y = ev.clientY - r.top - top0; u.s.ovH = Math.round(clampN(10, (1 - y / sz.height) * 100, 90));
          u.ovs.forEach(x => x.priceScale().applyOptions({ scaleMargins: { top: 1 - u.s.ovH / 100, bottom: 0.02 } })); place(); };
        const up = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); g.classList.remove('drag'); save(); };
        g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
      });
    });
  }
  {
    let idleAt = Date.now();
    ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart'].forEach(t => [window, UI.layer].filter(Boolean).forEach(w => w.addEventListener(t, () => { idleAt = Date.now(); }, { capture: true, passive: true })));
    setInterval(() => {
      if (Date.now() - idleAt < 93000 || dialogOpen()) return;   // 1 min 33 s
      idleAt = Date.now();
      if (chart && main && !view.replay) { chart.timeScale().scrollToRealTime(); main.priceScale().applyOptions({ autoScale: true }); }
      if (!EMBED) { if (S.cbar) toggleBar(false); }
      else if (S.toolbar !== 'hidden') { S.lastToolbar = S.toolbar; S.toolbar = 'hidden'; save(); applyToolbar(); }
      if (S.legendOpen) { S.legendOpen = false; save(); legendRows(); showOHLC(); }                                // the open indicator list folds too
      const dd = UI.menu(); if (dd && (dd.classList.contains('ind') || !dd.classList.contains('moved'))) closeMenu();   // a menu the user moved aside stays, the indicator menu never
    }, 3000);
  }
  if (window.ResizeObserver) { let ovT = null; new ResizeObserver(() => { clearTimeout(ovT); ovT = setTimeout(paintOvGrips, 80); }).observe(el); }
  applyLegendScale();

  // ---- drawings ----------------------------------------------------------------------------------
  const currentDrawings = () => S.drawings[S.symbol] || [];
  const draw = DR.create({
    el, chart: () => chart, series: () => main, bars: () => disp, pane: () => mainIdx, top: mainTop,
    timeToLogical: t => { const T = D ? D.t : []; const n = T.length; if (!n) return 0; const bs = TF_SEC[S.tf];
      if (t <= T[0]) return (t - T[0]) / bs; if (t >= T[n - 1]) return n - 1 + (t - T[n - 1]) / bs;
      let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; } return lo + (t - T[lo]) / (T[hi] - T[lo]); },
    logicalToTime: l => { const T = D ? D.t : []; const n = T.length, bs = TF_SEC[S.tf]; if (!n) return 0;
      if (l <= 0) return T[0] + l * bs; if (l >= n - 1) return T[n - 1] + (l - (n - 1)) * bs; const i = Math.floor(l); return T[i] + (l - i) * (T[i + 1] - T[i]); },
    fmt, fmtTime, bg: () => S.look.bg, magnet: () => S.magnet, barSeconds: () => TF_SEC[S.tf],
    priceSpan: () => { const r = chart && chart.timeScale().getVisibleLogicalRange(); const b = disp.slice(Math.max(0, Math.floor(r ? r.from : 0)), Math.ceil(r ? r.to : disp.length));
      return b.length ? Math.max(...b.map(x => x.high)) - Math.min(...b.map(x => x.low)) : 0; },
    onChange: list => { S.drawings[S.symbol] = list; save(); },
    toolDefaults: id => S.toolDefaults[id], saveToolDefaults: (id, st) => { S.toolDefaults[id] = st; save(); },
    hint: text => { const h = $('#hint'); h.textContent = text; h.style.display = text ? 'block' : 'none'; },
    onMode: id => { $('#bDraw').classList.toggle('on', !!id); },
    bar: $('#drawbar'),
  });

  // ---- loading and live data ---------------------------------------------------------------------
  let ws = null, wsTimer = null, refreshTimer = null;
  function setStatus(kind, text) { const s = $('#status'); s.className = 'status ' + kind; $('#statusText').textContent = text; s.title = 'Stav dát: ' + text; }
  let loadedKey = '';      // market and timeframe of the candles on the chart (S changes before the new ones arrive)
  // v103: after a quick market + timeframe change the slower, older answer must not replace the newer one
  let loadNo = 0;
  async function load() {
    const key0 = `${S.symbol}|${S.tf}`, no = ++loadNo; let got = [];
    closeLive();
    olderDone = false;
    setStatus('', 'načítavam…');
    try {
      if (view.mode === 'alert') {
        const bs = TF_SEC[S.tf], end = (view.blind ? view.time + bs - 1 : view.time + 80 * bs) * 1000;
        got = await fetchBars(S.symbol, S.tf, Math.min(end, Date.now()), 600);
        if (no === loadNo) setStatus('hist', view.blind ? 'história · naslepo' : 'história');
      } else {
        got = await fetchBars(S.symbol, S.tf, null, S.bars);
      }
    } catch (e) { if (no !== loadNo) return; setStatus('err', 'chyba dát'); toast(`Dáta sa nepodarilo načítať: ${e.message}`, 4000); got = []; }
    if (no !== loadNo) return;
    raw = got; loadedKey = `${key0}`; buildChart(null);
    $('#histBar').classList.toggle('open', view.mode === 'alert');
    if (view.mode === 'alert') $('#histText').textContent = `Alert #${view.id} · ${fmtTime(view.time)}${view.blind ? ' · naslepo' : ''}`;
    else connectLive();
  }
  const OLDER_MAX = 20000;
  async function loadOlder() {
    if (loadingOlder || olderDone || !raw.length || view.mode !== 'live' || raw.length >= Math.max(OLDER_MAX, S.bars)) return;
    loadingOlder = true; const no = loadNo;
    try {
      const older = await fetchBars(S.symbol, S.tf, raw[0].time * 1000 - 1, 1000);
      if (no !== loadNo) { loadingOlder = false; return; }       // another market / timeframe meanwhile
      const fresh = older.filter(b => b.time < raw[0].time);
      if (!fresh.length) olderDone = true;
      else {
        const before = disp.length, r = chart.timeScale().getVisibleLogicalRange();
        raw = fresh.concat(raw);
        if (view.replay) view.replay.cut += fresh.length;
        refreshAll();
        const added = disp.length - before;
        if (r) chart.timeScale().setVisibleLogicalRange({ from: r.from + added, to: r.to + added });
      }
    } catch (e) { if (no === loadNo) olderDone = true; }
    loadingOlder = false;
  }
  function closeLive() { if (ws) { ws.onclose = null; ws.close(); ws = null; } clearTimeout(wsTimer); }
  function connectLive() {
    closeLive();
    const sy = sym(), tf = S.tf, sec = SECONDS[tf], t = sy.ticker.toLowerCase();
    const base = sy.market === 'spot' ? 'wss://stream.binance.com:9443/ws/' : 'wss://fstream.binance.com/market/ws/';
    ws = new WebSocket(base + (sec ? `${t}@aggTrade` : `${t}@kline_${tf}`));
    ws.onopen = () => setStatus('live', 'live');
    ws.onclose = () => { setStatus('err', 'odpojené · skúšam znova'); wsTimer = setTimeout(connectLive, 3000); };
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data), off = sy.off || 0;
      let bar;
      if (m.e === 'kline') { const k = m.k; bar = { time: Math.floor(k.t / 1000), open: +k.o + off, high: +k.h + off, low: +k.l + off, close: +k.c + off, volume: +k.v, buy: +k.V, replace: true }; }
      else if (m.e === 'aggTrade') { const p = +m.p + off; bar = { time: MILLIS[tf] ? Math.floor(m.T / (sec * 1000)) * Math.round(sec * 1000) / 1000 : Math.floor(m.T / 1000 / sec) * sec, open: p, high: p, low: p, close: p, volume: +m.q, buy: m.m ? 0 : +m.q }; }
      else return;
      if (S.hours && sy.hours === 'gold' && TF_SEC[tf] < 86400 && !goldOpen(bar.time)) return;
      const last = raw[raw.length - 1];
      if (last && last.time === bar.time) {
        if (bar.replace) Object.assign(last, { open: bar.open, high: bar.high, low: bar.low, close: bar.close, volume: bar.volume, buy: bar.buy });
        else { last.high = Math.max(last.high, bar.high); last.low = Math.min(last.low, bar.low); last.close = bar.close; last.volume += bar.volume; last.buy = (last.buy || 0) + bar.buy; }
      } else if (!last || bar.time > last.time) { delete bar.replace; raw.push(bar); }
      else return;
      if (!refreshTimer) refreshTimer = setTimeout(() => { refreshTimer = null; liveTick(); }, 250);
    };
  }

  // ---- toolbar ------------------------------------------------------------------------------------
  const side = () => (S.toolbar === 'left' ? 'right' : S.toolbar === 'right' ? 'left' : S.toolbar === 'bottom' ? 'up' : undefined);
  // Not enough room for every label: first tighten, then icons only on the right, then icons only everywhere.
  function fitToolbar() {
    const b = document.body;
    b.classList.remove('tb-fit1', 'tb-fit2', 'tb-fit3', 'cb-fit');
    const cb = $('#chartBar');   // chart 1's own tool bar shrinks on its own (labels → icons), the top panel keeps its labels
    if (cb && cb.offsetParent && $$('.tbtn .tx', cb).some(t => t.offsetParent && t.scrollWidth > t.clientWidth + 1)) b.classList.add('cb-fit');
    if (!['top', 'bottom'].includes(S.toolbar)) return;
    const over = () => $$('#toolbar .tbtn .tx').some(t => t.offsetParent && t.scrollWidth > t.clientWidth + 1);
    for (const c of ['tb-fit1', 'tb-fit2', 'tb-fit3']) { if (!over()) return; b.classList.add(c); }
  }
  window.addEventListener('resize', () => { clearTimeout(fitToolbar.t); fitToolbar.t = setTimeout(fitToolbar, 150); });
  // v62: chart 1 has its tools in its own bar right above the chart, like every other chart; the top panel keeps the
  // rest (from ▴ onwards: scan, replay, functions, algo, library, undo, layout, social, settings). ▴ / ☰ / Alt+P = S.cbar.
  if (!EMBED) {
    const wrap = $('#chartWrap'), cell = document.createElement('div'), bar = document.createElement('nav'), tb = $('#toolbar');
    cell.id = 'mainCell'; bar.id = 'chartBar';
    wrap.parentNode.insertBefore(cell, wrap); cell.appendChild(bar); cell.appendChild(wrap);
    bar.appendChild($('#tbLeft'));
    const div = $('.tb-div', tb); if (div) div.remove();
    const hb = document.createElement('button'); hb.className = 'tbtn sq'; hb.id = 'bHideBar2'; hb.innerHTML = '<span class="ic">☰</span>'; hb.title = 'Skryť horný panel (rovnaké tlačidlo ho vráti)';
    tb.insertBefore(hb, tb.firstChild); hb.onclick = () => { const r = hb.getBoundingClientRect(); S.topBtn = { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; S.topOff = true; save(); applyToolbar(); };
    const st = document.createElement('button'); st.id = 'showTop'; st.className = 'no-chart'; st.title = 'Zobraziť horný panel'; st.textContent = '☰';
    document.body.appendChild(st); st.onclick = () => { S.topOff = false; save(); applyToolbar(); };
    if (S.cbar === undefined) S.cbar = false;
  }
  function toggleBar(on) {
    S.cbar = on ?? !S.cbar; save(); applyToolbar();
    setTimeout(fitToolbar, 30);
  }
  // v82: the top panel is made bigger / smaller by its lower edge (like the side panel), double click = 100 %
  const topPanel = () => !EMBED && ['top', 'bottom'].includes(S.toolbar);
  const applyTopSize = () => { $('#toolbar').style.zoom = topPanel() && S.panel.topZ !== 100 ? S.panel.topZ / 100 : ''; };
  if (!EMBED) {
    const tb = $('#toolbar'), h = document.createElement('span'); h.id = 'tbRz'; h.title = 'Potiahni = väčší / menší panel · dvojklik = 100 %'; tb.appendChild(h);
    let g = null;
    h.onpointerdown = e => { if (e.button) return; e.preventDefault(); e.stopPropagation(); g = { y: e.clientY, h: tb.getBoundingClientRect().height, z: S.panel.topZ || 100 }; h.setPointerCapture(e.pointerId); h.classList.add('on'); };
    h.onpointermove = e => { if (!g) return; const d = (e.clientY - g.y) * (S.toolbar === 'bottom' ? -1 : 1); S.panel.topZ = Math.round(clampN(70, g.z * (g.h + d) / g.h, 220)); applyTopSize(); };
    h.onpointerup = h.onpointercancel = () => { if (!g) return; g = null; h.classList.remove('on'); save(); fitToolbar(); };
    h.ondblclick = () => { S.panel.topZ = 100; applyTopSize(); save(); fitToolbar(); };
  }
  function applyToolbar() {
    applyTopSize();
    if (!EMBED) { if (S.toolbar === 'hidden') S.toolbar = 'top'; document.body.classList.toggle('cb-off', !S.cbar); document.body.classList.toggle('top-off', !!S.topOff); const sT = $('#showTop'), B = S.topBtn || { x: 4, y: 3, w: 30, h: 30 }; if (sT) Object.assign(sT.style, { left: B.x + 'px', top: B.y + 'px', width: B.w + 'px', height: B.h + 'px' }); }
    document.body.classList.remove('tb-top', 'tb-bottom', 'tb-left', 'tb-right', 'tb-hidden'); document.body.classList.add(`tb-${S.toolbar}`); applySide();
    $('#bAuto').classList.toggle('on', S.auto.on);
    $('#symLabel').textContent = sym().name || S.symbol;
    $('#tfLabel').textContent = S.tf;
    fitToolbar();
  }
  // ---- undo / redo: drawings, indicators, symbol, timeframe, chart type, look… (not window positions) ----
  const HIST_SKIP = ['symbol', 'tf', 'zoom', 'tfBadge', 'addons', 'alerts', 'scripts', 'wsShared', 'wsDock', 'algo', 'board', 'accounts', 'accountId', 'workspaces', 'wsPresets', 'wsId', 'layout', 'savedAt', 'chat', 'news', 'idea', 'labeler', 'legendOpen', 'lastToolbar', 'flow', 'folders', 'nexus', 'account', 'robot'];
  // keys sorted: a restored state (built again by merge) must compare equal to the step it came from, otherwise the rebuild
  // after ↶ looked like a new change and threw the ↷ steps away
  const canon = o => JSON.stringify(o, (k, v) => (k[0] === '_' ? undefined : v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, x) => { a[x] = v[x]; return a; }, {}) : v));
  let histQuiet = 0;
  function snap() { const o = { ...S }; HIST_SKIP.forEach(k => delete o[k]); return canon(o); }
  function pushHist() {
    clearTimeout(histT); histT = null;
    const s = snap(); if (s === hist[hpos]) return;
    hist = hist.slice(0, hpos + 1); hist.push(s);
    if (hist.length > 150) hist.shift();
    hpos = hist.length - 1; paintHist();
  }
  function record() { if (restoring || hpos < 0 || Date.now() < histQuiet) return; clearTimeout(histT); histT = setTimeout(pushHist, 400); }
  function paintHist() { $('#bUndo').disabled = hpos <= 0; $('#bRedo').disabled = hpos >= hist.length - 1; }
  function stepHist(d) {
    if (histT) pushHist();
    const to = hpos + d; if (to < 0 || to >= hist.length) return;
    const before = S;
    restoring = true;
    S = merge(DEF, JSON.parse(hist[to]));
    HIST_SKIP.forEach(k => { if (k in before) S[k] = before[k]; });   // the same objects: the windows keep references to them
    studies = S.studies.map(KS.normalize).filter(Boolean);
    hpos = to; save();
    applyPanel(); applyBg(); applyBright(); applyToolbar();
    if (['symbol', 'tf', 'hours', 'spot', 'bars'].some(k => before[k] !== S[k])) { exitReplay(); view = { mode: 'live' }; alertMark = null; ideaPos = null; load(); }
    else { Object.keys(tzFmt).forEach(z => delete tzFmt[z]); buildChart((S.type === 'renko') !== (before.type === 'renko') ? null : undefined); }
    restoring = false; paintHist();
    histQuiet = Date.now() + 1500; clearTimeout(histT); histT = null;   // the chart rebuild saves again – not a new step
    const at = hpos; setTimeout(() => { if (hpos === at && hist[at] !== undefined) hist[at] = snap(); }, 1600);
    toast(d < 0 ? '↶ Späť o krok' : '↷ Znova (krok dopredu)', 900);
  }
  $('#bUndo').onclick = () => stepHist(-1);
  $('#bRedo').onclick = () => stepHist(1);

  function setAndReload(changes) { Object.assign(S, changes); save(); applyToolbar(); exitReplay(); view = { mode: 'live' }; alertMark = null; ideaPos = null; load(); FLOW.setSymbol({ id: S.symbol, ...sym() });
    if (EMBED) { if (parent.NX_paneChanged) parent.NX_paneChanged(+QS.get('i'), { symbol: S.symbol, tf: S.tf }); }
    else if (S.layout.sync && changes.symbol) $$('#paneGrid iframe.pane').forEach(f => { try { f.contentWindow.NX_setSymbol(S.symbol); } catch (e) {} });
  }
  window.NX_setSymbol = s => { if (s !== S.symbol) setAndReload({ symbol: s }); };
  window.NX_setTf = tf => { if (tf !== S.tf) setAndReload({ tf }); };
  // ⚡ Electricals → ↗: the main chart goes to that old move (candles are loaded back to it first)
  window.NX_showMove = async (symbol, tf, t) => {
      if (symbol !== S.symbol || tf !== S.tf) { setAndReload({ symbol, tf }); for (let k = 0; k < 100 && loadedKey !== `${symbol}|${tf}`; k++) await new Promise(r => setTimeout(r, 150)); }
      for (let k = 0; k < 60 && raw.length && raw[0].time > t && !olderDone; k++) { if (loadingOlder) await new Promise(r => setTimeout(r, 150)); else await loadOlder(); }
      const i = disp.findIndex(b => b.time >= t); if (i >= 0 && chart) chart.timeScale().setVisibleLogicalRange({ from: i - 80, to: i + 40 });
  };

  const symbolMenu = a => openMenu(a, META.symbols.map(s => `<div class="it ${s.id === S.symbol ? 'on' : ''}" data-s="${s.id}"><span class="ic">◆</span><span class="grow">${esc(s.name)}<br><small>${esc(s.desc)}</small></span></div>`).join(''),
    m => $$('[data-s]', m).forEach(x => x.onclick = () => { closeMenu(); setAndReload({ symbol: x.dataset.s }); }), { side: a.id === 'ohlc' ? 'top' : side() });
  $('#bSymbol').onclick = e => symbolMenu(e.currentTarget);
  // a click on the symbol name in the chart opens the same list; the name is redrawn with every tick, so the press decides
  {
    const o = $('#ohlc'); let on = false;
    o.addEventListener('pointerdown', e => { on = e.button === 0 && !draw.mode && !!e.target.closest('.sym'); });
    o.addEventListener('click', () => { if (on) { on = false; symbolMenu(o); } });
  }
  $('#bTf').onclick = e => openMenu(e.currentTarget, TF_GROUPS.map(([g, list]) => `<div class="sec">${g}</div><div class="tfgrid">${list.map(tf => `<div class="${tf === S.tf ? 'on' : ''}" data-tf="${tf}">${tf}</div>`).join('')}</div>`).join(''),
    m => $$('[data-tf]', m).forEach(x => x.onclick = () => { closeMenu(); setAndReload({ tf: x.dataset.tf }); }), { side: side(), cls: 'tfs' });
  $('#bDraw').onclick = e => {
    const magnets = [['off', 'Vyp'], ['weak', 'Slabý'], ['strong', 'OHLC'], ['close', 'Close'], ['hl', 'High/Low']];
    const html = `<div class="sec">Magnet (prichytenie k sviečke)</div><div class="row">${magnets.map(([k, n]) => `<button class="btn ${S.magnet === k ? 'pri' : ''}" data-mag="${k}">${n}</button>`).join('')}</div>
      <div class="row"><button class="btn ${draw.keep ? 'pri' : ''}" data-x="keep" title="Po nakreslení ostane nástroj zapnutý">🔁 Opakovane</button><button class="btn" data-x="hide">${draw.hidden ? '👁 Zobraziť' : '🙈 Skryť'} všetky</button></div>
      <div class="row"><button class="btn" data-x="lock">🔒 Zamknúť všetky</button><button class="btn" data-x="del">🗑 Zmazať všetky</button></div>
      ${DR.GROUPS.filter(([g]) => g !== 'text' && g !== 'content').map(([g, name]) => `<div class="sec">${name}</div>${Object.values(DR.TOOLS).filter(t => t.group === g).map(t => `<div class="it ${draw.mode === t.id ? 'on' : ''}" data-tool="${t.id}"><span class="ic">${t.icon}</span><span class="grow">${esc(t.name)}</span>${t.key ? `<span class="key">${t.key}</span>` : ''}</div>`).join('')}`).join('')}`;
    openMenu(e.currentTarget, html, m => {
      $$('[data-tool]', m).forEach(x => x.onclick = () => { closeMenu(); draw.start(x.dataset.tool); });
      $$('[data-mag]', m).forEach(x => x.onclick = () => { S.magnet = x.dataset.mag; save(); closeMenu(); toast(`Magnet: ${x.textContent}`); });
      $$('[data-x]', m).forEach(x => x.onclick = () => {
        const a = x.dataset.x;
        if (a === 'keep') draw.keep = !draw.keep; else if (a === 'hide') draw.hidden = !draw.hidden; else if (a === 'lock') draw.lockAll(true);
        else if (a === 'del') { if (!x.dataset.sure) { x.dataset.sure = 1; x.textContent = 'Naozaj?'; return; } draw.removeAll(); }
        closeMenu();
      });
    }, { side: side(), cls: 'draw' });
  };
  $('#bHideBar').onclick = () => { if (!EMBED) return toggleBar(); S.lastToolbar = S.toolbar; S.toolbar = 'hidden'; save(); applyToolbar(); };
  $('#showToolbar').onclick = () => { if (!EMBED) return toggleBar(true); S.toolbar = S.lastToolbar && S.lastToolbar !== 'hidden' ? S.lastToolbar : 'top'; save(); applyToolbar(); };
  $('#bFull').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
  document.addEventListener('fullscreenchange', () => { $('#fullIcon').textContent = document.fullscreenElement ? '🗗' : '⛶'; $('#bFull').title = document.fullscreenElement ? 'Ukončiť celú obrazovku' : 'Celá obrazovka (F11)'; });
  $('#backLive').onclick = () => { exitReplay(); view = { mode: 'live' }; alertMark = null; load(); };

  // ---- indicator menu (search, favourites, studies, patterns, templates, on chart) -------------------
  let indTab = 'all', indQuery = '';
  const CATS = [['ma', 'Kĺzavé priemery'], ['band', 'Pásma a kanály'], ['trend', 'Trend'], ['osc', 'Oscilátory'], ['vol', 'Objem']];
  function indMenu(anchor) {
    const m = openMenu(anchor, `<div class="ind-search"><input placeholder="Hľadať indikátor alebo vzor…" value="${esc(indQuery)}"></div>
      <div class="ind-tabs">${[['fav', '☆'], ['all', 'Indikátory'], ['pat', 'Vzory'], ['tpl', 'Šablóny'], ['on', `Na grafe (${studies.length})`]].map(([k, n]) => `<span data-tab="${k}" class="${indTab === k ? 'on' : ''}">${n}</span>`).join('')}</div>
      <div class="ind-list"></div>`, null, { side: side(), cls: 'ind' });
    if (!m) return;
    const list = $('.ind-list', m), input = $('input', m);
    const item = ([k, d]) => `<div class="it" data-add="${k}"><span class="star ${S.favorites.includes(k) ? 'on' : ''}" data-star="${k}">${S.favorites.includes(k) ? '★' : '☆'}</span>
      <span class="grow">${esc(d.name)} <small>${esc(d.title)}</small></span>${studies.some(s => s.type === k) ? '<span class="act">na grafe</span>' : ''}</div>`;
    const paint = () => {
      const q = indQuery.toLowerCase(), all = Object.entries(KS.STUDIES).filter(([k, d]) => !q || (d.name + ' ' + d.title + ' ' + k).toLowerCase().includes(q));
      if (indTab === 'on') {
        list.innerHTML = studies.length ? studies.map((s, n) => `<div class="it" data-n="${n}"><input type="checkbox" ${s.visible ? 'checked' : ''}><span class="grow">${esc(KS.STUDIES[s.type].label(s))}${s.tfs[S.tf] === false ? ` <small>(skryté na ${S.tf})</small>` : ''}</span>
          <button class="ib" data-act="up" title="Vyššie">↑</button><button class="ib" data-act="cfg" title="Nastavenia">⚙</button><button class="ib" data-act="del" title="Odstrániť">✕</button></div>`).join('')
          : '<div class="it muted">Na grafe nie sú žiadne indikátory.</div>';
        $$('[data-n]', list).forEach(div => {
          const s = studies[+div.dataset.n];
          $('input', div).onchange = e => { s.visible = e.target.checked; studiesChanged(); };
          $$('button', div).forEach(b => b.onclick = () => {
            const n = +div.dataset.n;
            if (b.dataset.act === 'cfg') { closeMenu(); studySettings(s); return; }
            if (b.dataset.act === 'del') studies.splice(n, 1);
            if (b.dataset.act === 'up' && n > 0) [studies[n - 1], studies[n]] = [studies[n], studies[n - 1]];
            studiesChanged(); paint();
          });
        });
        return;
      }
      if (indTab === 'tpl') {
        const names = Object.keys(S.templates);
        list.innerHTML = `<div class="it"><input class="idea-in" placeholder="Názov šablóny" id="tplName"><button class="btn sm" id="tplSave">Uložiť aktuálne</button></div>` +
          (names.length ? names.map(n => `<div class="it" data-tpl="${esc(n)}"><span class="grow">${esc(n)} <small>${S.templates[n].length} indikátorov</small></span><button class="ib" data-del="${esc(n)}">✕</button></div>`).join('')
            : '<div class="it muted">Ulož si sadu indikátorov ako šablónu a neskôr ju načítaj jedným klikom.</div>');
        $('#tplSave', list).onclick = () => { const n = $('#tplName', list).value.trim(); if (!n) return; S.templates[n] = studies.filter(s => !s.temp).map(({ temp, uid, ...s }) => s); save(); paint(); };
        $$('[data-tpl]', list).forEach(x => x.onclick = e => { if (e.target.closest('[data-del]')) return; studies = S.templates[x.dataset.tpl].map(KS.normalize).filter(Boolean); studiesChanged(); closeMenu(); toast(`Šablóna „${x.dataset.tpl}“ načítaná`); });
        $$('[data-del]', list).forEach(x => x.onclick = () => { delete S.templates[x.dataset.del]; save(); paint(); });
        return;
      }
      let rows = all.filter(([, d]) => (indTab === 'pat' ? d.cat === 'pattern' : indTab === 'fav' ? true : d.cat !== 'pattern'));
      if (indTab === 'fav') rows = rows.filter(([k]) => S.favorites.includes(k));
      list.innerHTML = indTab === 'all' && !q ? CATS.map(([c, n]) => `<div class="cat">${n}</div>` + rows.filter(([, d]) => d.cat === c).map(item).join('')).join('')
        : rows.map(item).join('') || '<div class="it muted">Nič sa nenašlo.</div>';
      $$('[data-star]', list).forEach(x => x.onclick = e => {
        e.stopPropagation(); const k = x.dataset.star;
        S.favorites = S.favorites.includes(k) ? S.favorites.filter(y => y !== k) : [...S.favorites, k]; save(); paint();
      });
      $$('[data-add]', list).forEach(x => x.onclick = () => {
        const tpl = (S.toolDefaults['study:' + x.dataset.add]) || {};
        studies.push(KS.normalize({ ...tpl, type: x.dataset.add, uid: undefined, visible: true })); studiesChanged();
        toast(`Pridané: ${KS.STUDIES[x.dataset.add].name}`); paint();
      });
    };
    $$('[data-tab]', m).forEach(t => t.onclick = () => { indTab = t.dataset.tab; $$('[data-tab]', m).forEach(x => x.classList.toggle('on', x === t)); paint(); });
    input.oninput = () => { indQuery = input.value; if (indQuery && (indTab === 'tpl' || indTab === 'on')) { indTab = 'all'; $$('[data-tab]', m).forEach(x => x.classList.toggle('on', x.dataset.tab === 'all')); } paint(); };
    input.focus();
    paint();
  }
  $('#bInd').onclick = e => indMenu(e.currentTarget);

  // ---- indicator settings (Vstupy / Štýl / Viditeľnosť) --------------------------------------------
  const GRID_STYLES = [['plná', 0], ['bodky', 1], ['čiarky', 2], ['veľké čiarky', 3], ['riedke bodky', 4]];
  const LINE_TYPES = [['∿ čiara', 0], ['⌐ schodová', 1], ['◠ krivka', 2], ['• body', 3]];
  const SOURCES = [['Close', 'close'], ['Open', 'open'], ['High', 'high'], ['Low', 'low'], ['(H+L)/2', 'hl2'], ['(H+L+C)/3', 'hlc3'], ['(O+H+L+C)/4', 'ohlc4']];
  // quick colour sets and sizes for any indicator (VWAP, MACD, RSI, volume, EMA ribbon…)
  // [name, line colours, up, down] – a histogram never gets random colours: up / down, and the weakening bars a lighter shade of the same
  const PALETTES = [['TradingView', ['#2962ff', '#ff6d00', '#00bcd4', '#9c27b0'], '#26a69a', '#ef5350'], ['Neón', ['#00e5ff', '#ff2bd6', '#ffd600', '#7c4dff'], '#00e676', '#ff1744'],
    ['Pastel', ['#90caf9', '#f48fb1', '#ffe082', '#ce93d8'], '#81c784', '#e57373'], ['Zlato', ['#ffca28', '#ff8f00', '#fff59d', '#bcaaa4'], '#ffb300', '#8d6e63'],
    ['Oceán', ['#26c6da', '#5c6bc0', '#80deea', '#3949ab'], '#26a69a', '#5c6bc0'], ['Oheň', ['#ff9100', '#ffea00', '#ff3d00', '#ffc400'], '#ffc400', '#d50000'],
    ['Čiernobiela', ['#ffffff', '#9e9e9e', '#bdbdbd', '#616161'], '#e0e0e0', '#757575'], ['Farboslepé', ['#0072b2', '#e69f00', '#56b4e9', '#f0e442'], '#009e73', '#d55e00'],
    ['Býk / medveď', ['#26a69a', '#ef5350', '#66bb6a', '#ff7043'], '#26a69a', '#ef5350']];
  const mixHex = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
  const weakOf = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), l = (0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2]) / 255; return l > 0.75 ? mixHex(c, '#000000', 0.4) : mixHex(c, '#ffffff', 0.55); };
  const isDown = c => /^#(ef5350|f23645|ff5252|e53935|ff1744|d50000)$/i.test(c || '');
  function studySettings(s) {
    const def = KS.STUDIES[s.type], before = JSON.stringify({ inputs: s.inputs, plots: s.plots, tfs: s.tfs, out: s.out, alpha: s.alpha, overlay: s.overlay, ovH: s.ovH, topLine: s.topLine, above: s.above });
    let tab = def.inputs.length ? 'in' : 'st', t = null;
    const live = () => { save(); clearTimeout(t); t = setTimeout(() => buildChart(), 60); };
    const cb = (attrs, on) => `<input type="checkbox" ${attrs} ${on ? 'checked' : ''}>`;
    const row = p => {
      const st = s.plots[p.k];
      if (p.kind === 'color') return `<div class="fld sub"><span>${esc(p.label)}</span>${swatch(p.k, st.color, st.opacity)}</div>`;
      if (p.kind === 'dual' || p.kind === 'hist' || (p.kind === 'fill' && p.color2)) return `<div class="fld"><label class="ctl">${cb(`data-pl="${p.k}"`, st.visible)} ${esc(p.label)}</label>
        <span class="ctl">${swatch(p.k, st.color, st.opacity)}${swatch(p.k + ':2', st.color2, st.opacity)}</span></div>`;
      return `<div class="fld"><label class="ctl">${cb(`data-pl="${p.k}"`, st.visible)} ${esc(p.label)}</label><span class="ctl">${swatch(p.k, st.color, st.opacity)}
        ${p.kind === 'line' ? `<select class="sm" data-type="${p.k}">${opts(LINE_TYPES, st.type)}</select>` : ''}</span></div>`;
    };
    const body = () => {
      if (tab === 'in') return def.inputs.map(i => `<div class="fld"><span>${esc(i.label)}</span>${i.type === 'source' ? `<select data-in="${i.k}">${opts(SOURCES, s.inputs[i.k])}</select>`
        : `<input type="number" data-in="${i.k}" value="${s.inputs[i.k]}" min="${i.min}" max="${i.max}" step="${i.step || 1}">`}</div>`).join('') || '<div class="muted">Bez vstupov.</div>';
      if (tab === 'vis') return `<div class="muted" style="margin:6px 0">Na ktorých časových rámcoch sa ${esc(def.name)} zobrazí:</div><div class="tfgrid">` +
        KS.TIMEFRAMES.map(tf => `<label class="ctl">${cb(`data-tf="${tf}"`, s.tfs[tf])} ${tf}</label>`).join('') + '</div>';
      const lines = def.plots.filter(p => p.kind !== 'fill'), fills = def.plots.filter(p => p.kind === 'fill');
      return `<div class="sec2">Rýchle predvoľby</div><div class="pre-row">${PALETTES.map(([n, c, up, dn], k) => `<button class="pre" data-pal="${k}" title="${n} · čiary ${c.slice(0, 2).join(', ')} · rast ${up} · pokles ${dn}"><span>${[c[0], c[1], up, dn].map(x => `<i style="background:${x}"></i>`).join('')}</span><small>${n}</small></button>`).join('')}</div>
        <div class="fld"><span>Hrúbka všetkých čiar</span><span class="ctl">${[1, 2, 3, 4, 6].map(w => `<button class="btn sm" data-allw="${w}">${w} px</button>`).join('')}</span></div>
        <div class="fld"><span>Krytie všetkého</span><span class="ctl">${[100, 80, 60, 40, 25].map(o => `<button class="btn sm" data-allo="${o}">${o} %</button>`).join('')}</span></div>
        <div class="fld"><span>Priehľadnosť celého indikátora</span><span class="op" style="width:250px"><input type="range" min="10" max="100" step="5" data-alpha value="${s.alpha ?? 100}"><b>${s.alpha ?? 100} %</b></span></div>
        <div class="sec2">Jednotlivo</div>` + lines.map(row).join('') + (fills.length ? '<div class="sec2">Výplne</div>' + fills.map(row).join('') : '') +
        (def.pane === true ? `<div class="fld"><label class="ctl">${cb('data-ov', s.overlay)} 🧩 Splynúť s grafom – hlavný graf sa nezmenší; výšku meníš potiahnutím čiary na hornom okraji (vypnuté = vlastný panel ako predtým)</label></div>
          ${s.overlay ? `<div class="fld"><span>Výška prekrytia</span><span class="op" style="width:250px"><input type="range" min="10" max="90" step="1" data-ovh value="${s.ovH || 30}"><b>${s.ovH || 30} %</b></span></div>
            <div class="fld"><label class="ctl">${cb('data-topl', s.topLine !== false)} Čiara na hornom okraji (vypnutá = nevidno ju, ale stále ju môžeš chytiť a potiahnuť)</label></div>`
            : `<div class="fld"><span>Umiestnenie panelu</span><select data-place>${opts([['⬇ Pod grafom', '0'], ['⬆ Nad grafom (hore)', '1']], s.above ? '1' : '0')}</select></div>`}` : '') +
        `<div class="sec2">Výstupné hodnoty</div><div class="fld"><span>Presnosť</span><select data-out="precision">${opts([['Predvolená', 'auto'], ['0', 0], ['1', 1], ['2', 2], ['3', 3], ['4', 4]], s.out.precision)}</select></div>
         <div class="fld"><label class="ctl">${cb('data-out="priceLabels"', s.out.priceLabels)} Hodnoty na cenovej osi</label></div>
         <div class="fld"><label class="ctl">${cb('data-out="legendValues"', s.out.legendValues)} Hodnoty v legende</label></div>`;
    };
    const cancel = () => { Object.assign(s, JSON.parse(before)); save(); buildChart(); closeDialog(); };
    const paint = () => {
      const d = openDialog(`<div class="dlg-h"><span>${esc(def.name)} <small class="muted" style="font-weight:400">${esc(def.title)}</small></span><button class="ib" data-cancel>✕</button></div>
        <div class="dlg-b"><div class="tabs">${def.inputs.length ? `<span class="tab ${tab === 'in' ? 'on' : ''}" data-tab="in">Vstupy</span>` : ''}<span class="tab ${tab === 'st' ? 'on' : ''}" data-tab="st">Štýl</span>
        <span class="tab ${tab === 'vis' ? 'on' : ''}" data-tab="vis">Viditeľnosť</span></div>${body()}</div>
        <div class="dlg-f"><button class="btn" data-defmenu>Predvolené ▾</button><button class="btn" data-sall title="Tieto nastavenia (farby, dĺžky, priehľadnosť…) dostane ${esc(def.name)} vo všetkých grafoch a plochách">🔁 Na všetky grafy</button><span class="grow"></span><button class="btn" data-cancel>Zrušiť</button><button class="btn pri" data-ok>OK</button></div>`, cancel);
      $$('[data-tab]', d).forEach(x => x.onclick = () => { tab = x.dataset.tab; paint(); });
      $$('[data-in]', d).forEach(x => x.onchange = () => { const i = def.inputs.find(y => y.k === x.dataset.in);
        if (i.type === 'source') s.inputs[i.k] = x.value; else { const v = Math.min(i.max, Math.max(i.min, +x.value)); if (Number.isFinite(v)) s.inputs[i.k] = v; x.value = s.inputs[i.k]; } live(); });
      $$('[data-pl]', d).forEach(x => x.onchange = () => { s.plots[x.dataset.pl].visible = x.checked; live(); });
      $$('[data-type]', d).forEach(x => x.onchange = () => { s.plots[x.dataset.type].type = +x.value; live(); });
      $$('[data-tf]', d).forEach(x => x.onchange = () => { s.tfs[x.dataset.tf] = x.checked; live(); });
      $$('[data-pal]', d).forEach(x => x.onclick = () => { const [, pal, up, dn] = PALETTES[+x.dataset.pal]; let j = 0;
        const H4 = { h1: up, h2: weakOf(up), h3: weakOf(dn), h4: dn };   // MACD: grows / fades above 0, fades / grows below 0
        for (const p of def.plots) { const st = s.plots[p.k]; if (!st || p.kind === 'level') continue;
          if (def.histogram4 && H4[p.k]) { st.color = H4[p.k]; continue; }
          if (p.kind === 'hist') { st.color = isDown(p.color) ? dn : up; if (st.color2 !== undefined || p.color2) st.color2 = isDown(p.color2 || '#ef5350') ? dn : up; continue; }
          if (p.kind === 'color' && (isDown(p.color) || /^#(26a69a|089981|00c896|4caf50)$/i.test(p.color))) { st.color = isDown(p.color) ? dn : up; continue; }
          st.color = pal[j % pal.length]; if (st.color2 !== undefined || p.color2) st.color2 = isDown(p.color2) ? dn : pal[(j + 1) % pal.length]; j++; }
        live(); paint(); });
      $$('[data-allw]', d).forEach(x => x.onclick = () => { for (const p of def.plots) if (p.kind === 'line' && s.plots[p.k]) s.plots[p.k].width = +x.dataset.allw; live(); });
      $$('[data-allo]', d).forEach(x => x.onclick = () => { for (const p of def.plots) if (s.plots[p.k] && p.kind !== 'fill') s.plots[p.k].opacity = +x.dataset.allo; live(); paint(); });
      $$('[data-out]', d).forEach(x => x.onchange = () => { s.out[x.dataset.out] = x.type === 'checkbox' ? x.checked : (x.value === 'auto' ? 'auto' : +x.value); live(); });
      const pl = $('[data-place]', d); if (pl) pl.onchange = () => { s.above = pl.value === '1'; live(); };
      const al = $('[data-alpha]', d); if (al) al.oninput = () => { s.alpha = +al.value; al.nextElementSibling.textContent = s.alpha + ' %'; live(); };
      const ov = $('[data-ov]', d); if (ov) ov.onchange = () => { s.overlay = ov.checked; live(); paint(); };
      const tl = $('[data-topl]', d); if (tl) tl.onchange = () => { s.topLine = tl.checked; live(); };
      const flt = $('[data-flt]', d); if (flt) flt.onchange = () => { s.float = flt.value === '' ? undefined : flt.value === '1'; live(); };
      const oh = $('[data-ovh]', d); if (oh) oh.oninput = () => { s.ovH = +oh.value; oh.nextElementSibling.textContent = s.ovH + ' %'; live(); };
      $('[data-sall]', d).onclick = () => { closeDialog(); applyStudyAll(s); };
      $$('[data-sw]', d).forEach(b => b.onclick = () => { const [k, two] = b.dataset.sw.split(':'), p = def.plots.find(x => x.k === k);
        const lineish = p.kind === 'line' || p.kind === 'level'; colorPopover(b, s.plots[k], { width: lineish, style: lineish }, live, two ? { color: 'color2' } : null); });
      $('[data-defmenu]', d).onclick = e => UI.presetPanel(e.currentTarget, 'study:' + s.type, { get: () => studyStyle(s).set, set: v => { Object.assign(s, v); live(); paint(); },
        reset: () => { const n = KS.normalize({ type: s.type }); Object.assign(s, { inputs: n.inputs, plots: n.plots, tfs: n.tfs, out: n.out }); live(); paint(); },
        saveDef: () => { S.toolDefaults['study:' + s.type] = clone({ inputs: s.inputs, plots: s.plots, tfs: s.tfs, out: s.out }); save(); } });
      $$('[data-cancel]', d).forEach(x => x.onclick = cancel);
      $('[data-ok]', d).onclick = closeDialog;
    };
    paint();
  }

  // ---- chart settings ---------------------------------------------------------------------------
  function settings(tab0) {
    let tab = typeof tab0 !== 'string' ? 'bars' : tab0 === 'time' ? 'lang' : tab0;
    const L = S.look, C = S.crosshair;
    const cb = (k, on, label) => `<label class="ctl"><input type="checkbox" data-k="${k}" ${on ? 'checked' : ''}> ${label}</label>`;
    const num = (k, v, min, max, step) => `<input type="number" data-k="${k}" value="${v}" min="${min}" max="${max}" step="${step || 1}">`;
    const body = () => ({
      bars: `<div class="fld">${cb('look.body', L.body, 'Telo sviečky')}<span class="ctl">${swatch('up', L.up)}${swatch('down', L.down)}</span></div>
        <div class="fld">${cb('look.borders', L.borders, 'Okraje')}<span class="ctl">${swatch('borderUp', L.borderUp)}${swatch('borderDown', L.borderDown)}</span></div>
        <div class="fld">${cb('look.wicks', L.wicks, 'Knôty')}<span class="ctl">${swatch('wickUp', L.wickUp)}${swatch('wickDown', L.wickDown)}</span></div>
        <div class="fld"><span>Čiara / plocha (čiarové typy)</span><span class="ctl">${swatch('line', L.line)}<select class="sm" data-k="look.lineWidth">${opts([1, 2, 3, 4].map(w => [w + ' px', w]), L.lineWidth)}</select></span></div>
        <div class="fld"><span>Rovnaké farby pre telo, okraj aj knôt</span><button class="btn sm" data-sync>Zjednotiť</button></div>
        <div class="sec2">Veľkosť a tvar sviečok</div>
        <div class="fld"><span class="ctl" style="flex-wrap:wrap">${Object.entries(CANDLE_PRESETS).map(([k, [n]]) => `<button class="btn sm ${L.candle.preset === k ? 'pri' : ''}" data-cp="${k}">${n}</button>`).join('')}</span></div>
        <div class="fld"><span>Šírka sviečky (rozostup, px) – hlavná hrúbka</span>${rng('spacing', 1, 200, 'px')}</div>
        <div class="fld"><span>Telo (% šírky sviečky, 100 = bez medzery)</span>${rng('body', 5, 100, '%')}</div>
        <div class="fld"><span>Hrúbka knôtu</span>${rng('wick', 1, 30, 'px')}</div>
        <div class="fld"><span>Zaoblenie rohov</span>${rng('radius', 0, 50, '')}</div>
        <div class="muted" style="font-size:11px">Do políčka môžeš napísať aj viac (šírka až ${CS_LIM.spacing[1]} px). Platí pre sviečky, duté sviečky, Heikin Ashi a Renko. Šírku mení aj koliesko myši a ➖ / ➕ v menu sviečok.</div>
        <div class="sec2">V grafe</div><div class="fld">${cb('tradeMarks', S.tradeMarks, 'Značky obchodov (BUY / SELL / ✕)')}</div>`,
      scale: `<div class="fld"><span>Mierka</span><select data-k="look.scale">${opts([['Normálna', 0], ['Logaritmická', 1], ['Percentá', 2], ['Indexovaná na 100', 3]], L.scale)}</select></div>
        <div class="fld"><span>Čísla na mierke</span><select data-k="look.scaleNum">${opts(SCALE_NUM.map(([v, n]) => [n, v]), L.scaleNum || '')}</select></div>
        <div class="fld">${cb('look.invert', L.invert, 'Obrátiť mierku')}</div><div class="fld">${cb('look.lastLine', L.lastLine, 'Živá cenová čiara (posledná cena)')}<span class="ctl"><select data-live="liveW">${[1, 2, 3, 4].map(w => `<option value="${w}" ${(L.liveW || 2) === w ? 'selected' : ''}>${w} px</option>`).join('')}</select><select data-live="liveStyle">${[['plná', 0], ['bodkovaná', 1], ['čiarkovaná', 2], ['dlhé čiarky', 3]].map(([n, v]) => `<option value="${v}" ${(L.liveStyle ?? 0) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></span></div>
        <div class="fld"><span>🎯 Farba aktuálnej ceny</span><span class="ctl"><select data-livec>${LIVE_COLORS.map(([v, n]) => `<option value="${v}" ${(L.liveColor || '') === v ? 'selected' : ''}>${n}</option>`).join('')}${L.liveColor && !LIVE_COLORS.some(x => x[0] === L.liveColor) ? `<option value="${L.liveColor}" selected>Vlastná</option>` : ''}</select><input type="color" data-livecc value="${/^#/.test(L.liveColor || '') ? L.liveColor : LIVE_DEF}" title="Vlastná farba"></span></div>
        <div class="fld"><span>Voľné miesto vpravo (sviečky)</span>${num('look.rightOffset', L.rightOffset, 0, 200)}</div>
        <div class="fld"><span>Okraj hore / dole (%)</span><span class="ctl">${num('look.marginTop', L.marginTop, 0, 40)}${num('look.marginBottom', L.marginBottom, 0, 40)}</span></div>`,
      canvas: `<div class="sec2">Jas celej stránky</div>
        <div class="fld"><span>Jas</span><span class="op" style="width:250px"><input type="range" min="40" max="160" data-bright value="${L.bright}"><b>${L.bright} %</b></span></div>
        <div class="sec2">Pozadie</div>
        <div class="fld"><select data-k="look.bgType">${opts([['Plná farba', 'solid'], ['Prechod (gradient)', 'gradient']], L.bgType)}</select><span class="ctl">${swatch('bg', L.bg)}${L.bgType === 'gradient' ? swatch('bg2', L.bg2) : ''}</span></div>
        <div class="muted" style="font-size:11px">Obrázok na pozadí (hory, ročné obdobia, vlastný) nastavíš v 🖼 Štýly.</div>
        <div class="sec2">Mriežka</div>
        <div class="fld">${cb('look.gridV.on', L.gridV.on, 'Zvislé čiary')}<span class="ctl"><select class="sm" data-k="look.gridV.style">${opts(GRID_STYLES, L.gridV.style)}</select>${swatch('gridV', L.gridV.color, L.gridV.opacity)}</span></div>
        <div class="fld">${cb('look.gridH.on', L.gridH.on, 'Vodorovné čiary')}<span class="ctl"><select class="sm" data-k="look.gridH.style">${opts(GRID_STYLES, L.gridH.style)}</select>${swatch('gridH', L.gridH.color, L.gridH.opacity)}</span></div>
        <div class="fld"><span>Rovnaké nastavenie pre obe</span><button class="btn sm" data-gsync>Zjednotiť podľa zvislých</button></div>
        <div class="fld"><span>Oddeľovače panelov (RSI, MACD…)</span>${swatch('sepColor', L.sepColor)}</div>
        <div class="sec2">Mierky</div>
        <div class="fld"><span>Text</span>${swatch('text', L.text)}</div><div class="fld"><span>Čiary mierok</span>${swatch('scaleLine', L.scaleLine)}</div>
        <div class="fld"><span>Veľkosť písma</span><select data-k="look.fontSize">${opts([9, 10, 11, 12, 13, 14, 16, 18].map(v => [v + ' px', v]), L.fontSize)}</select></div>
        <div class="fld"><span>Písmo</span><select data-k="look.font">${opts(FONTS, L.font)}</select></div>`,
      cross: `<div class="fld"><span>Režim</span><select data-k="crosshair.mode">${opts([['Normálny', 0], ['Magnet (close)', 1], ['Magnet (OHLC)', 3], ['Skrytý', 2]], C.mode)}</select></div>
        <div class="fld"><span>Čiary kurzora</span>${swatch('cross', C.color, C.opacity)}</div>
        <div class="fld">${cb('crosshair.labels', C.labels, 'Popisy na osiach')}${swatch('labelBg', C.labelBg)}</div>`,
      panel: (() => { const P = S.panel, rng = (k, min, max) => `<span class="op" style="width:250px"><input type="range" min="${min}" max="${max}" data-pl="${k}" value="${P[k]}"><b>${P[k]} px</b></span>`;
        return `<div class="sec2">Poloha panelu</div>
        <div class="fld"><span class="ctl" style="flex-wrap:wrap">${[['top', '⬆ Hore'], ['bottom', '⬇ Dole'], ['left', '⬅ Vľavo'], ['right', '➡ Vpravo'], ['hidden', '🙈 Skryť']].filter(([k]) => EMBED || k !== 'hidden').map(([k, n]) => `<button class="btn sm ${S.toolbar === k ? 'pri' : ''}" data-pos="${k}">${n}</button>`).join('')}</span></div>
        <div class="muted" style="font-size:11px">Skrytý panel vrátiš tlačidlom ☰ v rohu grafu alebo Alt+P.</div>
        <div class="sec2">Panel na boku (vľavo / vpravo)</div>
        <div class="fld"><span>Šírka bočného panela</span><span class="op" style="width:250px"><input type="range" min="20" max="64" data-pside="sideW" value="${P.sideW || 30}"><b>${P.sideW || 30} px</b></span></div>
        <div class="fld"><span>Krytie bočného panela</span><span class="op" style="width:250px"><input type="range" min="0" max="100" data-pside="sideOpacity" value="${P.sideOpacity ?? 100}"><b>${P.sideOpacity ?? 100} %</b></span></div>
        <div class="fld"><label class="ctl"><input type="checkbox" data-pfloat ${P.sideFloat ? 'checked' : ''}> Plávať nad grafom (graf sa nezúži; s nízkym krytím je panel priehľadný)</label></div>
        <div class="sec2">Vzhľad panelu</div>
        <div class="fld"><span>Šírka tlačidla</span>${rng('w', 40, 240)}</div><div class="fld"><span>Výška panelu</span>${rng('h', 22, 56)}</div>
        <div class="fld"><span>Veľkosť písma</span>${rng('fs', 9, 22)}</div>
        <div class="fld"><span>Písmo</span><select data-pl="font">${opts(FONTS, P.font)}</select></div>
        <div class="fld"><span>Zobraziť</span><select data-pl="show">${opts([['Ikona + text', 'both'], ['Iba ikony', 'icons'], ['Iba text', 'text']], P.show)}</select></div>
        <div class="fld"><span>Pozadie panelu</span>${swatch('pbg', P.bg, P.opacity)}</div><div class="fld"><span>Text</span>${swatch('ptext', P.text)}</div>
        <div class="fld"><span>Zvýraznenie (aktívne tlačidlá, výber)</span>${swatch('paccent', P.accent)}</div>
        <div class="fld"><span>Vzhľad panelu na predvolený</span><button class="btn sm" data-preset>Predvolené</button></div>`; })(),
      lang: `<div class="fld"><span>Jazyk aplikácie / App language</span><select data-k="lang">${opts([['Slovenčina', 'sk'], ['English', 'en']], S.lang)}</select></div>
        <div class="fld"><span>Časové pásmo / Time zone</span><select data-k="tz">${opts(ZONES.map(z => [z === 'UTC' ? 'UTC' : z.replace('_', ' '), z]), S.tz)}</select></div>
        <div class="muted" style="font-size:11px">English prekladá menu, tlačidlá, okná a nastavenia. Dlhšie texty (Knižnica, tipy, správy, chat) zostávajú po slovensky. / English covers menus, buttons, windows and settings; long texts (library, tips, news, chat) stay Slovak.</div>
        <div class="muted" style="margin-top:14px;font-size:11px">Grafy: <a href="https://www.tradingview.com/lightweight-charts/" target="_blank" rel="noopener" style="color:inherit">TradingView Lightweight Charts™</a> · Dáta: Binance</div>`,
      size: `<div class="sec2">Text v menu a v nastaveniach</div>
        <div class="fld"><span class="ctl" style="flex-wrap:wrap">${[90, 100, 115, 130, 150, 175].map(v => `<button class="btn sm ${UI.textZ() === v ? 'pri' : ''}" data-tz="${v}">${v} %</button>`).join('')}</span></div>
        <div class="muted" style="font-size:12px">Zväčší všetky menu a okná s nastaveniami, aj na ostatných grafoch. Samotné grafy a stránka ostanú rovnaké. Jedno okno zvlášť zmeníš tlačidlami A− / A+ v jeho záhlaví.</div>`,
    })[tab];
    const rng = (k, min, max, unit) => `<span class="op" style="width:300px"><input type="range" min="${min}" max="${max}" data-cs="${k}" value="${Math.min(max, L.candle[k])}"><input type="number" class="cs-n" min="${CS_LIM[k][0]}" max="${CS_LIM[k][1]}" data-csn="${k}" value="${L.candle[k]}"><b>${unit}</b></span>`;
    const set = (path, v) => { const ks = path.split('.'); let o = S; while (ks.length > 1) o = o[ks.shift()]; o[ks[0]] = v; };
    const paint = () => {
      const d = openDialog(`<div class="dlg-h"><span>${tab === 'panel' ? 'Panel nástrojov' : 'Nastavenia grafu'}</span><small class="dlg-of">${esc(sym().name || S.symbol)} · ${S.tf}</small><button class="ib" data-x>✕</button></div><div class="dlg-b">
        <div class="tabs" ${tab === 'panel' ? 'style="display:none"' : ''}>${[['bars', 'Sviečky'], ['canvas', 'Plátno'], ['scale', 'Mierka'], ['cross', 'Kurzor'], ['size', '🔎 Veľkosť textu'], ['styles', '🖼 Štýly a pozadia'], ['lang', '🌐 Jazyk / Language']].map(([k, n]) => `<span class="tab ${tab === k ? 'on' : ''}" data-tab="${k}">${n}</span>`).join('')}</div>${body()}</div>
        <div class="dlg-f"><button class="btn" data-defmenu ${tab === 'panel' ? 'style="display:none"' : ''}>Predvolené ▾</button><button class="btn" data-allc ${tab === 'panel' ? 'style="display:none"' : ''} title="Sviečky, farby, pozadie, mriežka, kurzor, legenda a typ grafu aj vo všetkých ostatných grafoch a plochách">🔁 Na všetky grafy</button><span class="grow"></span><button class="btn pri" data-x>Hotovo</button></div>`, null, 'wide');
      $$('[data-tab]', d).forEach(x => x.onclick = () => { if (x.dataset.tab === 'styles') { closeDialog(); stylesDialog(); return; } tab = x.dataset.tab; paint(); });
      $$('[data-live]', d).forEach(x => x.onchange = () => { L[x.dataset.live] = +x.value; save(); buildChart(); });
      const lcS = $('[data-livec]', d), lcC = $('[data-livecc]', d);
      if (lcS) lcS.onchange = () => { L.liveColor = lcS.value; liveLc = ''; save(); buildChart(); };
      if (lcC) lcC.onchange = () => { L.liveColor = lcC.value; liveLc = ''; save(); buildChart(); paint(); };
      const br = $('[data-bright]', d); if (br) br.oninput = () => { L.bright = +br.value; br.nextElementSibling.textContent = L.bright + ' %'; applyBright(); save(); };
      const CS = L.candle;
      $$('[data-cs]', d).forEach(x => x.oninput = () => { candleSize(x.dataset.cs, +x.value); x.nextElementSibling.value = CS[x.dataset.cs]; });
      $$('[data-csn]', d).forEach(x => x.onchange = () => { candleSize(x.dataset.csn, +x.value); x.value = CS[x.dataset.csn]; x.previousElementSibling.value = CS[x.dataset.csn]; });
      $$('[data-cp]', d).forEach(x => x.onclick = () => { Object.assign(CS, CANDLE_PRESETS[x.dataset.cp][1], { preset: x.dataset.cp }); save(); buildChart();
        chart.timeScale().applyOptions({ barSpacing: CS.spacing }); chart.timeScale().scrollToRealTime(); paint(); });
      const P = S.panel;
      $$('[data-pside]', d).forEach(x => x.oninput = () => { P[x.dataset.pside] = +x.value; x.nextElementSibling.textContent = x.value + (x.dataset.pside === 'sideW' ? ' px' : ' %'); save(); applySide(); });
      const pf = $('[data-pfloat]', d); if (pf) pf.onchange = () => { P.sideFloat = pf.checked; save(); applySide(); };
      $$('[data-pos]', d).forEach(x => x.onclick = () => { if (x.dataset.pos === 'hidden') S.lastToolbar = S.toolbar; S.toolbar = x.dataset.pos; save(); applyToolbar(); paint(); });
      $$('[data-pl]', d).forEach(x => x[x.type === 'range' ? 'oninput' : 'onchange'] = () => { const k = x.dataset.pl; P[k] = x.type === 'range' ? +x.value : x.value;
        if (x.type === 'range') x.nextElementSibling.textContent = `${P[k]} px`; save(); applyPanel(); });
      [['pbg', 'bg', 'opacity', {}], ['ptext', 'text', '_ot', { noOpacity: true }], ['paccent', 'accent', '_oa', { noOpacity: true }]].forEach(([id, color, opacity, o]) => {
        const b = $(`[data-sw=${id}]`, d); if (b) b.onclick = () => colorPopover(b, P, o, () => { save(); applyPanel(); }, { color, opacity }); });
      const pr = $('[data-preset]', d); if (pr) pr.onclick = () => { S.panel = { ...DEF.panel }; save(); applyPanel(); paint(); };
      $$('[data-k]', d).forEach(x => x.onchange = async () => {
        const k = x.dataset.k, v = x.type === 'checkbox' ? x.checked : x.type === 'number' || x.tagName === 'SELECT' && /^-?\d+(\.\d+)?$/.test(x.value) ? +x.value : x.value;
        set(k, v); save();
        if (k === 'lang') { I18N.set(v); return; }
        Object.keys(tzFmt).forEach(z => delete tzFmt[z]); applyBg(); buildChart(k.startsWith('renko.') ? null : undefined); if (k === 'look.bgType') paint();
      });
      const sw = (k, st, keys, o) => { const b = $(`[data-sw="${k}"]`, d); if (b) b.onclick = () => colorPopover(b, st, o || { noOpacity: true }, () => { save(); applyBg(); buildChart(); }, keys); };
      for (const k of ['up', 'down', 'borderUp', 'borderDown', 'wickUp', 'wickDown', 'line', 'bg', 'bg2', 'text', 'sepColor', 'scaleLine']) sw(k, L, { color: k, opacity: '_o' + k });
      sw('gridV', L.gridV, null, {}); sw('gridH', L.gridH, null, {});
      $$('[data-tz]', d).forEach(x => x.onclick = () => { UI.setTextZ(+x.dataset.tz); paint(); });
      const gs = $('[data-gsync]', d); if (gs) gs.onclick = () => { L.gridH = { ...L.gridV }; save(); buildChart(); paint(); };
      sw('cross', C, null, { width: true, style: true }); sw('labelBg', C, { color: 'labelBg', opacity: '_ol' });
      const sy = $('[data-sync]', d); if (sy) sy.onclick = () => { Object.assign(L, { borderUp: L.up, wickUp: L.up, borderDown: L.down, wickDown: L.down }); save(); buildChart(); paint(); };
      $('[data-defmenu]', d).onclick = e => UI.presetPanel(e.currentTarget, 'look', { get: lookNow, set: v => { lookPatch(v)(S); save(); applyBg(); applyBright(); applyToolbar(); applyView(); buildChart(); paint(); }, reset: () => resetLook() });
      const resetLook = () => { S.look = JSON.parse(JSON.stringify(DEF.look)); S.crosshair = { ...DEF.crosshair }; S.renko = { ...DEF.renko }; save(); applyBg(); buildChart(); paint(); };
      $$('[data-x]', d).forEach(x => x.onclick = closeDialog);
    };
    for (const k of ['up', 'down', 'borderUp', 'borderDown', 'wickUp', 'wickDown', 'line', 'bg', 'bg2', 'text', 'sepColor', 'scaleLine']) if (L['_o' + k] === undefined) L['_o' + k] = 100;
    if (C._ol === undefined) C._ol = 100;
    paint();
  }
  $('#bSettings').onclick = settings;
  // v84: ⟳ refresh the page, also in full screen (F11 is easy to miss there). A reload always ends the full screen started by the
  // button and the browser allows it again only after a click, so the first click / key after the reload brings it back.
  if (!EMBED) {
    const b = $('#bReload'), FS = 'nx-fs-back', ver = (($('script[src*="app.js"]') || {}).src || '').match(/v=(\d+)/);
    b.onclick = () => { save(); try { if (document.fullscreenElement) sessionStorage.setItem(FS, '1'); } catch (e) {} location.reload(); };
    let back = false; try { back = !!sessionStorage.getItem(FS); sessionStorage.removeItem(FS); } catch (e) {}
    if (back) {
      const go = () => { ['pointerup', 'keydown'].forEach(t => window.removeEventListener(t, go, true)); if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); };
      ['pointerup', 'keydown'].forEach(t => window.addEventListener(t, go, true));
      setTimeout(() => toast('⛶ Klikni kamkoľvek – vrátim celú obrazovku', 4000), 1200);
    }
    // a newer version on the server: the button gets a dot (it never reloads on its own)
    const check = async () => { if (document.hidden || !ver) return; try { const t = await (await fetch('./', { cache: 'no-store' })).text(), m = t.match(/app\.js\?v=(\d+)/); if (m && +m[1] > +ver[1]) { b.classList.add('fresh'); b.title = `Je tu nová verzia ${m[1]} – klikni a načíta sa (nastavenia ostanú)`; } } catch (e) {} };
    setInterval(check, 120000); document.addEventListener('visibilitychange', check); window.NX_verCheck = check;
  }

  // ---- trading idea window: the scanner's alerts, labelled for training ---------------------------
  const idea = $('#idea');
  let queue = [], qi = 0, current = null, form = null, mark = null;
  const placeIdea = () => placeWin(idea, S.idea);
  dragWin(idea, $('#ideaHead'), S.idea);
  function toggleIdea(open) {
    S.idea.open = open ?? !S.idea.open; save();
    idea.classList.toggle('open', S.idea.open); $('#bIdea').classList.toggle('on', S.idea.open);
    if (S.idea.open) { placeIdea(); renderIdea(); if (S.idea.tab === 'alerts' && !current) loadQueue(); }
  }
  $('#bIdea').onclick = () => toggleIdea();
  $('#ideaClose').onclick = () => toggleIdea(false);
  $('#ideaMin').onclick = () => idea.classList.toggle('min');
  $('#ideaPrev').onclick = () => { if (qi > 0) openAlert(qi - 1); };
  $('#ideaNext').onclick = () => openAlert(qi + 1);

  async function loadQueue() {
    const I = S.idea, q = new URLSearchParams({ labeler: S.labeler || '', unlabeled: I.unlabeled, notified: I.notified, order: I.order, tfs: I.tfs.join(','), symbol: 'XAUUSD' });
    try { queue = await (await fetch(`api/alerts?${q}`)).json(); } catch (e) { queue = []; }
    qi = 0;
    if (queue.length) openAlert(0); else { current = null; renderIdea(); }
  }
  async function openAlert(i) {
    if (i < 0 || i >= queue.length) { toast('Vo fronte už nič nie je'); return; }
    qi = i;
    try { current = await (await fetch(`api/alerts/${queue[i].id}?labeler=${encodeURIComponent(S.labeler || '')}`)).json(); } catch (e) { toast('Alert sa nepodarilo načítať'); return; }
    const a = current, plan = a.idea.plan || {}, lab = a.label || {};
    form = { label: lab.label || (a.direction === 'bullish' ? 'LONG' : 'SHORT'), entry: lab.entry ?? plan.entry ?? a.price, sl: lab.stop_loss ?? plan.sl ?? null, tp: lab.take_profit ?? plan.tp ?? null,
             be: lab.break_even ?? null, correct: lab.correct ?? null, confidence: lab.confidence ?? 2, lines: lab.lines_quality ?? null, note: lab.note || '' };
    S.symbol = a.symbol; S.tf = a.timeframe; applyToolbar();
    alertMark = { time: a.bar_time, bull: a.direction === 'bullish', text: a.direction === 'bullish' ? 'LONG?' : 'SHORT?' };
    view = { mode: 'alert', id: a.id, time: a.bar_time, focus: a.bar_time, blind: S.idea.blind };
    syncPosition();
    await load();
    renderIdea();
  }
  // The entry / SL / TP of the form are a long/short position on the chart; dragging it updates the form.
  function syncPosition() {
    const f = form, a = current;
    if (!a || !['LONG', 'SHORT'].includes(f.label) || !f.entry || !f.sl || !f.tp) { view.position = null; return; }
    const end = a.bar_time + 30 * TF_SEC[a.timeframe];
    const d = view.position || { ...DR.TOOLS.long.defaults, ...draw.styleOf('long'), id: 'form', temp: true, locked: false };
    d.type = f.label === 'LONG' ? 'long' : 'short';
    d.pts = [{ t: a.bar_time, p: +f.entry }, { t: end, p: +f.tp }, { t: end, p: +f.sl }];
    d.onMove = x => { form.entry = +x.pts[0].p.toFixed(sym().digits); form.tp = +x.pts[1].p.toFixed(sym().digits); form.sl = +x.pts[2].p.toFixed(sym().digits); renderForm(); };
    view.position = d;
  }
  function positionChanged() {
    const had = view.position;
    syncPosition();
    if (!chart) return;
    if (had && !view.position) { draw.setList(currentDrawings()); }
    else if (!had && view.position) draw.add(view.position);
    draw.redraw();
  }
  function rrText() {
    const f = form;
    if (!['LONG', 'SHORT'].includes(f.label) || !f.entry || !f.sl || !f.tp) return '';
    const side = f.label === 'LONG' ? 1 : -1, risk = side * (f.entry - f.sl), reward = side * (f.tp - f.entry), rr = risk > 0 ? reward / risk : NaN;
    const wrong = risk <= 0 || reward <= 0, col = wrong || rr < 1 ? 'var(--down)' : rr < 1.5 ? '#f9a825' : 'var(--up)';
    return `<div class="rr"><small>RISK : REWARD</small><b style="color:${col}">${wrong ? 'SL/TP na zlej strane' : `1 : ${rr.toFixed(2)}`}</b><small>riziko ${fmt(Math.abs(risk))} ${current && current.atr ? `· ${(Math.abs(risk) / current.atr).toFixed(1)} ATR` : ''}</small></div>`;
  }
  function renderIdea() {
    const I = S.idea, body = $('#ideaBody');
    const tabs = `<div class="segbtn" style="margin-bottom:10px"><button data-itab="alerts" class="${I.tab === 'alerts' ? 'on' : ''}">Alerty skenera</button><button data-itab="live" class="${I.tab === 'live' ? 'on' : ''}">⚡ Živé nápady</button><button data-itab="own" class="${I.tab === 'own' ? 'on' : ''}">Vlastný nápad</button></div>`;
    const who = `<label class="grid2" style="grid-template-columns:1fr"><label>Tvoje meno<input class="idea-in" id="iName" value="${esc(S.labeler)}" placeholder="napr. kamil"></label></label>`;
    if (I.tab === 'own') { $('#ideaTitle').textContent = '💡 Obchodný nápad'; body.innerHTML = tabs + who + ownForm(); bindIdea(); return; }
    if (I.tab === 'live') { $('#ideaTitle').textContent = '⚡ Živé nápady'; body.innerHTML = tabs + liveTab(); bindIdea(); bindLive(body); return; }
    const filt = `<details class="more"><summary>Filter a poradie · vo fronte ${queue.length}</summary>
      <div class="fld"><span>Timeframe</span><span class="ctl">${['1m', '5m', '15m'].map(tf => `<label class="ctl"><input type="checkbox" data-ftf="${tf}" ${I.tfs.includes(tf) ? 'checked' : ''}>${tf}</label>`).join('')}</span></div>
      <div class="fld"><label class="ctl"><input type="checkbox" data-f="notified" ${I.notified ? 'checked' : ''}> Iba alerty z Telegramu</label></div>
      <div class="fld"><label class="ctl"><input type="checkbox" data-f="unlabeled" ${I.unlabeled ? 'checked' : ''}> Iba neoznačené</label></div>
      <div class="fld"><span>Poradie</span><select data-f="order">${opts([['Najnovšie', 'new'], ['Najstaršie', 'old'], ['Náhodne', 'random']], I.order)}</select></div>
      <div class="fld"><label class="ctl"><input type="checkbox" data-f="blind" ${I.blind ? 'checked' : ''}> Naslepo (skryť, čo bolo po alerte)</label></div></details>`;
    if (!current) { body.innerHTML = tabs + who + filt + '<div class="muted" style="margin-top:10px">Žiadny alert podľa filtra. Zmeň filter alebo počkaj na skener.</div>'; bindIdea(); return; }
    const a = current, x = a.idea;
    $('#ideaTitle').textContent = `💡 Alert #${a.id}`;
    body.innerHTML = tabs + who + filt + `<div style="margin-top:10px"><div class="idea-t">${esc(x.direction)} · ${esc(x.title)}</div><div class="idea-why">${esc(x.why)}</div>
      <div class="muted" style="font-size:11px;margin-bottom:6px">${esc(x.symbol)} · sviečka ${a.timeframe} · ${esc(fmtTime(a.bar_time))}</div>
      <table class="facts">${x.facts.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td class="muted">${esc(r[2])}</td></tr>`).join('')}
      ${x.confluence ? `<tr><td>🧩 Súlad</td><td colspan="2">${esc(x.confluence)}</td></tr>` : ''}${x.setup ? `<tr><td>Setup</td><td colspan="2">${esc(x.setup)}</td></tr>` : ''}
      ${x.plan ? `<tr><td>Návrh</td><td>1:${(x.plan.rr ?? 0).toFixed(1)}</td><td class="muted">SL ${fmt(x.plan.sl)} · TP ${fmt(x.plan.tp)}</td></tr>` : ''}</table></div>
      <div id="formBox"></div>`;
    renderForm();
    bindIdea();
  }
  function renderForm() {
    const box = $('#formBox'); if (!box) return;
    const f = form, plan = (current && current.idea.plan) || null, trade = ['LONG', 'SHORT'].includes(f.label);
    const seg = (key, list) => `<div class="segbtn">${list.map(([v, n]) => `<button data-set="${key}" data-v="${v}" class="${String(f[key]) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    box.innerHTML = `<div class="step">1 · Rozhodnutie</div>${seg('label', [['LONG', '🟢 LONG'], ['SHORT', '🔴 SHORT'], ['SKIP', '⛔ Nevstupovať'], ['UNSURE', '❔ Neviem']])}
      ${trade ? `<div class="step">2 · Plán obchodu</div>${plan ? '<button class="btn" data-plan style="width:100%;margin-bottom:6px">🎯 Použiť návrh SL/TP</button>' : ''}
        <div class="grid3"><label>Vstup<input type="number" step="any" data-num="entry" value="${f.entry ?? ''}"></label><label>SL<input type="number" step="any" data-num="sl" value="${f.sl ?? ''}"></label>
        <label>TP<input type="number" step="any" data-num="tp" value="${f.tp ?? ''}"></label></div>${rrText()}
        <div class="muted" style="font-size:11px;margin-top:4px">Vstup, SL aj TP môžeš ťahať aj priamo v grafe.</div>` : ''}
      <div class="step">3 · Hodnotenie</div><div class="muted" style="font-size:11px;margin-bottom:3px">Bol signál správny?</div>${seg('correct', [[1, '✓ správny'], [0, '✗ nesprávny'], ['null', '? neviem']])}
      <div class="muted" style="font-size:11px;margin:6px 0 3px">Istota</div>${seg('confidence', [[1, '★'], [2, '★★'], [3, '★★★']])}
      <details class="more"><summary>Viac: BE, poznámka</summary>${trade ? `<label class="grid2" style="grid-template-columns:1fr;margin-top:6px"><label>BE – posun SL na vstup pri cene (prázdne = nie)<input type="number" step="any" data-num="be" value="${f.be ?? ''}"></label></label>` : ''}
        <label class="grid2" style="grid-template-columns:1fr;margin-top:6px"><label>Poznámka (prečo)<textarea class="ta" rows="3" data-note>${esc(f.note)}</textarea></label></label></details>
      <div class="save"><button class="btn pri" data-save title="Ctrl+Enter">💾 Uložiť a ďalší</button><button class="btn" data-skip title="Ctrl+Shift+Enter">⏭</button></div>
      <div class="prog" id="prog"></div>`;
    $$('[data-set]', box).forEach(b => b.onclick = () => { const k = b.dataset.set; f[k] = b.dataset.v === 'null' ? null : k === 'label' ? b.dataset.v : +b.dataset.v; renderForm(); if (k === 'label') positionChanged(); });
    $$('[data-num]', box).forEach(i => i.onchange = () => { f[i.dataset.num] = i.value === '' ? null : +i.value; renderForm(); positionChanged(); });
    const n = $('[data-note]', box); if (n) n.oninput = () => { f.note = n.value; };
    const p = $('[data-plan]', box); if (p) p.onclick = () => { f.entry = plan.entry; f.sl = plan.sl; f.tp = plan.tp; renderForm(); positionChanged(); };
    $('[data-save]', box).onclick = saveLabel;
    $('[data-skip]', box).onclick = () => openAlert(qi + 1);
    progress();
  }
  async function progress() {
    if (!S.labeler) { const p = $('#prog'); if (p) p.textContent = 'Vyplň meno, aby sa dali labely ukladať.'; return; }
    try { const r = await (await fetch(`api/progress?labeler=${encodeURIComponent(S.labeler)}`)).json(); const p = $('#prog'); if (p) p.textContent = `Vo fronte ${queue.length} · označené dnes ${r.today} · spolu ${r.total}`; } catch (e) {}
  }
  async function saveLabel() {
    if (!S.labeler) { toast('Najprv vyplň svoje meno'); $('#iName') && $('#iName').focus(); return; }
    if (!current) return;
    const f = form, trade = ['LONG', 'SHORT'].includes(f.label);
    const body = { alert_id: current.id, labeler: S.labeler, label: f.label, correct: f.correct, confidence: f.confidence,
                   entry: trade ? f.entry : null, stop_loss: trade ? f.sl : null, take_profit: trade ? f.tp : null, break_even: trade ? f.be : null,
                   lines_quality: f.lines, note: f.note || null, saw_future: view.blind ? 0 : 1 };
    const r = await fetch('api/labels', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) { toast('Uloženie zlyhalo'); return; }
    toast('Uložené ✅');
    if (S.idea.unlabeled) { queue.splice(qi, 1); if (qi >= queue.length) qi = queue.length - 1; if (queue.length) openAlert(Math.max(0, qi)); else { current = null; view.position = null; renderIdea(); } }
    else openAlert(qi + 1);
  }
  function ownForm() {
    mark = mark || { direction: 'bullish', entry: null, sl: null, tp: null, note: '', time: null };
    const m = mark, seg = (list) => `<div class="segbtn">${list.map(([v, n]) => `<button data-mdir="${v}" class="${m.direction === v ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    return `<div class="muted" style="margin:8px 0">Zaznač vlastný vstup na ľubovoľnej sviečke ${esc(sym().name)} ${S.tf}. Uloží sa ako manuálny nápad pre tréning.</div>
      ${seg([['bullish', '🟢 LONG'], ['bearish', '🔴 SHORT']])}
      <div class="fld"><span>Sviečka: ${m.time ? esc(fmtTime(m.time)) : '—'}</span><button class="btn sm" data-pick>${m.picking ? 'klikni na graf…' : 'Vybrať v grafe'}</button></div>
      <div class="grid3"><label>Vstup<input type="number" step="any" data-m="entry" value="${m.entry ?? ''}"></label><label>SL<input type="number" step="any" data-m="sl" value="${m.sl ?? ''}"></label><label>TP<input type="number" step="any" data-m="tp" value="${m.tp ?? ''}"></label></div>
      <label class="grid2" style="grid-template-columns:1fr;margin-top:6px"><label>Poznámka<textarea class="ta" rows="2" data-mnote>${esc(m.note)}</textarea></label></label>
      <div class="save"><button class="btn pri" data-msave>💾 Uložiť nápad</button></div>`;
  }
  function bindIdea() {
    const body = $('#ideaBody');
    $$('[data-itab]', body).forEach(b => b.onclick = () => { S.idea.tab = b.dataset.itab; save(); renderIdea(); if (S.idea.tab === 'alerts' && !current) loadQueue(); });
    const nm = $('#iName', body); if (nm) nm.onchange = async () => { S.labeler = nm.value.trim(); save(); if (S.labeler && await pullPrefs(S.labeler)) { applyToolbar(); } renderIdea(); if (S.idea.tab === 'alerts') loadQueue(); };
    $$('[data-ftf]', body).forEach(x => x.onchange = () => { const t = x.dataset.ftf; S.idea.tfs = x.checked ? [...new Set([...S.idea.tfs, t])] : S.idea.tfs.filter(y => y !== t); save(); loadQueue(); });
    $$('[data-f]', body).forEach(x => x.onchange = () => { S.idea[x.dataset.f] = x.type === 'checkbox' ? x.checked : x.value; save(); if (x.dataset.f === 'blind') { if (current) openAlert(qi); } else loadQueue(); });
    $$('[data-mdir]', body).forEach(b => b.onclick = () => { mark.direction = b.dataset.mdir; renderIdea(); });
    $$('[data-m]', body).forEach(i => i.onchange = () => { mark[i.dataset.m] = i.value === '' ? null : +i.value; });
    const mn = $('[data-mnote]', body); if (mn) mn.oninput = () => { mark.note = mn.value; };
    const pick = $('[data-pick]', body); if (pick) pick.onclick = () => { mark.picking = true; renderIdea(); toast('Klikni na sviečku v grafe'); };
    const ms = $('[data-msave]', body); if (ms) ms.onclick = async () => {
      if (!S.labeler) { toast('Najprv vyplň svoje meno'); return; }
      if (!mark.time || !mark.entry) { toast('Vyber sviečku a vyplň vstup'); return; }
      const r = await fetch('api/marks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: S.symbol, timeframe: S.tf, bar_time: mark.time * 1000,
        direction: mark.direction, entry: mark.entry, stop_loss: mark.sl, take_profit: mark.tp, labeler: S.labeler, note: mark.note || null }) });
      toast(r.ok ? 'Nápad uložený ✅' : 'Uloženie zlyhalo'); if (r.ok) { mark = null; renderIdea(); }
    };
  }
  el.addEventListener('click', e => {     // "Vybrať v grafe" for the own idea
    if (!mark || !mark.picking || !chart) return;
    const b = el.getBoundingClientRect(), l = chart.timeScale().coordinateToLogical(e.clientX - b.left);
    const bar = disp[Math.max(0, Math.min(disp.length - 1, Math.round(l)))];
    if (!bar) return;
    Object.assign(mark, { time: bar.time, entry: mark.entry ?? bar.close, picking: false });
    renderIdea();
  });

  // ---- replay: hide the future, stop the market, step through the bars -----------------------------
  // view.replay = {cut}: only raw[0 .. cut) is on the chart; live data keeps arriving behind the cut.
  const hideL = { studies: false, draw: false, auto: false, ideas: false };
  function src() { return view.replay ? raw.slice(0, view.replay.cut) : raw; }
  let replayTimer = null, replayPick = false;
  const rpBar = $('#replayBar');
  function startReplay(pick) {
    if (!raw.length) return;
    if (!view.replay) view.replay = { cut: raw.length };
    replayPick = !!pick;
    rpBar.classList.add('open'); $('#bReplay').classList.add('on');
    if (pick) { $('#hint').textContent = '✂ Klikni na sviečku – od nej ďalej sa trh skryje · Esc = zrušiť'; $('#hint').style.display = 'block'; el.classList.add('drawing'); }
    replayInfo(); refreshAll();
  }
  function stopPick() { replayPick = false; $('#hint').style.display = 'none'; el.classList.remove('drawing'); }
  function exitReplay() {
    stopPick(); playReplay(false);
    if (!view.replay) return;
    view.replay = null;
    rpBar.classList.remove('open'); $('#bReplay').classList.remove('on');
    refreshAll(); chart && chart.timeScale().scrollToRealTime();
  }
  function stepReplay(d) {
    const R = view.replay; if (!R) return;
    const next = Math.max(30, Math.min(raw.length, R.cut + d));
    if (next === R.cut) { if (d > 0 && replayTimer && view.mode !== 'live') playReplay(false); return; }
    const r = chart.timeScale().getVisibleLogicalRange(), before = disp.length, atEnd = r && r.to >= before - 3;
    R.cut = next; refreshAll();
    const added = disp.length - before;
    if (r && atEnd && added) chart.timeScale().setVisibleLogicalRange({ from: r.from + added, to: r.to + added });
    replayInfo();
  }
  function playReplay(on) {
    clearInterval(replayTimer); replayTimer = null;
    if (on && view.replay) replayTimer = setInterval(() => stepReplay(1), 1000 / S.replaySpeed);
    $('[data-r=play]', rpBar).textContent = replayTimer ? '⏸' : '▶';
  }
  function replayInfo() {
    const R = view.replay; if (!R) return;
    const hidden = raw.length - R.cut, b = raw[R.cut - 1];
    $('#rpInfo').textContent = `${b ? fmtTime(b.time) : ''} · skrytých ${hidden} ${hidden === 1 ? 'sviečka' : hidden < 5 && hidden ? 'sviečky' : 'sviečok'}`;
    $$('[data-h]', rpBar).forEach(x => x.classList.toggle('off', !!hideL[x.dataset.h]));
  }
  rpBar.innerHTML = `<button data-r="pick" title="Vybrať začiatok – klikni na sviečku">✂</button><button data-r="back" title="O sviečku späť (←)">⏮</button>
    <button data-r="play" title="Prehrať / pauza (medzerník)">▶</button><button data-r="fwd" title="O sviečku dopredu (→)">⏭</button>
    <select data-r="speed" title="Rýchlosť (sviečok za sekundu)">${opts([0.5, 1, 2, 3, 5, 10, 20].map(v => [v + '×/s', v]), S.replaySpeed)}</select><span class="rp-sep"></span>
    <button data-h="studies" title="Skryť / ukázať indikátory">ƒx</button><button data-h="draw" title="Skryť / ukázať kresby">✎</button>
    <button data-h="auto" title="Skryť / ukázať auto čiary">📐</button><button data-h="ideas" title="Skryť / ukázať nápady">⚡</button>
    <span class="rp-sep"></span><span id="rpInfo"></span><button data-r="exit" title="Ukončiť replay, späť na živý trh (Alt+R)">✕</button>`;
  rpBar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.r, h = b.dataset.h;
    if (a === 'pick') startReplay(true); else if (a === 'back') { playReplay(false); stepReplay(-1); } else if (a === 'fwd') { playReplay(false); stepReplay(1); }
    else if (a === 'play') playReplay(!replayTimer); else if (a === 'exit') exitReplay();
    if (h) { hideL[h] = !hideL[h]; if (h === 'draw') draw.hidden = hideL.draw; if (h === 'studies') buildChart(); else { autoLayer && autoLayer.update(); updateMarkers(); } replayInfo(); }
  });
  $('[data-r=speed]', rpBar).onchange = e => { S.replaySpeed = +e.target.value; save(); if (replayTimer) playReplay(true); };
  el.addEventListener('click', e => {
    if (!replayPick || !chart) return;
    e.stopPropagation();
    const b = el.getBoundingClientRect(), l = Math.round(chart.timeScale().coordinateToLogical(e.clientX - b.left));
    const bar = disp[Math.max(0, Math.min(disp.length - 1, l))];
    stopPick();
    if (!bar) return;
    const i = raw.findIndex(x => x.time > bar.time);
    view.replay.cut = Math.max(30, i < 0 ? raw.length : i);
    refreshAll(); replayInfo();
  }, true);
  $('#bReplay').onclick = e => openMenu(e.currentTarget, `<div class="it" data-rp="pick"><span class="ic">✂</span><span class="grow">Replay od vybranej sviečky<br><small>klikni na sviečku, budúcnosť sa skryje</small></span></div>
    <div class="it" data-rp="now"><span class="ic">⏸</span><span class="grow">Zastaviť trh teraz<br><small>nové sviečky čakajú, pustíš ich ⏭ alebo ▶</small></span></div>
    ${view.replay ? '<div class="it" data-rp="exit"><span class="ic">✕</span><span class="grow">Ukončiť replay</span><span class="key">Alt+R</span></div>' : ''}
    <div class="sec">Klávesy v replay</div><div class="it muted" style="cursor:default">← → sviečka · medzerník prehrať / pauza</div>`,
    m => $$('[data-rp]', m).forEach(x => x.onclick = () => { closeMenu(); const a = x.dataset.rp; if (a === 'exit') exitReplay(); else startReplay(a === 'pick'); }), { side: side() });

  // ---- auto trendlines and levels (only drawn when switched on) + live trade ideas ----------------
  let tlR = null, tlKey = '', tlIdeas = [], tlSnap = null, autoLayer = null, ideaCtx = '', ideaSeenT = 0, ideaPos = null;
  const closedCount = () => (view.mode === 'live' && !view.replay ? disp.length - 1 : disp.length);
  const ideaOpts = () => ({ minTouches: S.ideas.minTouches || (META.minTouches || {}).line || 3, minLevel: S.ideas.minLevel || (META.minTouches || {}).level || 2,
                            rr: S.ideas.rr, minScore: S.ideas.minScore, strat: S.ideas.strat || {} });
  // how many lines / levels the auto lines keep (the scanner keeps its own settings)
  // reach: how far back the lines may start (pivots to pair with, how long an untouched line lives, how far price may move away)
  const REACH = [[6, 600, 12], [12, 1500, 18], [25, 3000, 26], [50, 6000, 40]];
  const tlCfg = () => { const n = S.auto.maxLines || 3, [lb, age, dist] = REACH[S.auto.reach ?? 1] || REACH[1];
    return { maxLines: n, lvMax: S.auto.maxLevels || 8, lookback: Math.max(lb, Math.ceil(n * 1.5)), maxAge: Math.max(age, n > 6 ? 1200 : 600), maxDist: dist }; };
  let tlMajor = null;
  // major lines (big swings): own sensitivity, count, extra width and optionally own colours / style (S.auto.maj)
  const MJ = () => ({ k: 2.5, max: 0, add: 1, own: false, style: 0, supC: S.auto.sup.color, resC: S.auto.res.color, ...(S.auto.maj || {}) });
  // ---- short charts (under 5m): support / resistance from a longer, higher-timeframe history drawn on the chart ----
  // 1 s … 30 s → lines and levels of ~1500 1m bars (a day); 1m … 3m → of 15m bars (two weeks). A 1 s chart holds only
  // minutes of data, its own lines join swings a few candles apart – these come from the swings that really matter.
  let tlHtf = null, htfKey = '';
  const htfOf = tf => { const s = TF_SEC[tf]; return s < 60 ? '1m' : s < 300 ? '15m' : null; };
  async function loadHtfLines() {
    const htf = S.auto.on && S.auto.htf !== false ? htfOf(S.tf) : null, key = htf ? S.symbol + '|' + htf : '';
    if (!htf) { if (tlHtf) { tlHtf = null; autoLayer && autoLayer.update(); } htfKey = ''; return; }
    if (htfKey === key && (!tlHtf || tlHtf.key !== key || Date.now() - tlHtf.at < 60000)) return;   // loading, or fresh enough
    htfKey = key;
    try {
      const bars = await fetchBars(S.symbol, htf, null, 1500);
      if (htfKey !== key || bars.length < 80) return;
      const H = toD(bars.slice(0, -1));                                     // closed bars only
      const R = TL.run(H, { k: TL.zigK(htf, TF_SEC[htf]), cfg: { ...tlCfg(), lookback: 25, maxAge: 3000, maxDist: 30, lvAge: 3000, lvDist: 30 } });
      tlHtf = { at: Date.now(), key, tf: htf, sec: TF_SEC[htf], H, R };
      autoLayer && autoLayer.update();
    } catch (e) { htfKey = ''; }
  }
  // the higher-timeframe lines in this chart's bar positions (time → logical index; before the first bar: extrapolated)
  function htfShapes() {
    const n = disp.length; if (!tlHtf || !n || tlHtf.key !== S.symbol + '|' + htfOf(S.tf)) return null;
    const { H, R, sec: hs, tf } = tlHtf, ls = TF_SEC[S.tf], t0 = disp[0].time, tn = disp[n - 1].time;
    const idx = t => { if (t <= t0) return (t - t0) / ls; if (t >= tn) return n - 1 + (t - tn) / ls;
      let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (disp[m].time <= t) a = m; else b = m; } return a + Math.min(1, (t - disp[a].time) / ls); };
    const lines = R.lines.filter(x => x.ended === null).map(x => ({ kind: x.kind, htf: tf, touches: x.touches, i1: idx(H.t[x.i1]), p1: x.p1, slope: x.slope * ls / hs,
      touchIdx: x.touchIdx.map(i => idx(H.t[i])) }));
    const levels = R.levels.filter(x => x.ended === null && x.touchConf.length >= R.minLevel).map(x => ({ price: x.price, touches: x.touchConf.length, htf: tf, i0: idx(H.t[x.touchIdx[0]]) }));
    return { lines, levels };
  }
  const sliceD = (X, n) => Object.fromEntries(Object.entries(X).map(([k, v]) => [k, v.slice(0, n)]));
  function computeTL() {
    const n = closedCount();
    if (!(S.auto.on || S.ideas.on) || n < 60) { const had = !!tlR; tlR = null; tlMajor = null; tlIdeas = []; tlSnap = null; tlKey = ''; return had; }
    const k = S.auto.k || TL.zigK(S.tf, TF_SEC[S.tf]);
    const key = [S.symbol, S.tf, S.type, n, disp[0].time, disp[n - 1].time, k, JSON.stringify(ideaOpts()), JSON.stringify(tlCfg()), S.auto.major, JSON.stringify(S.auto.maj || {}), S.ideas.on].join('|'), changed = key !== tlKey;
    if (changed) {
      tlKey = key;
      const Dc = n === D.t.length ? D : sliceD(D, n);
      tlR = TL.run(Dc, { k, cfg: tlCfg() });
      tlIdeas = S.ideas.on ? TL.ideas(Dc, tlR, ideaOpts()) : [];
      // major lines: the same method on swings 2.5× bigger – long lines across days / weeks
      const mj = MJ(); tlMajor = S.auto.major ? TL.run(Dc, { k: k * mj.k, cfg: { ...tlCfg(), maxLines: mj.max || Math.max(2, Math.ceil((S.auto.maxLines || 3) / 2)), lookback: 40, maxAge: 8000, maxDist: 60 } }) : null;
      if (tlMajor) tlMajor.lines.forEach(x => { x.major = true; });
    }
    tlSnap = TL.snapshot(tlR, n - 1, disp[disp.length - 1].close);
    loadHtfLines();
    return changed;
  }
  function checkNewIdeas() {
    const ctx = `${S.symbol}|${S.tf}|${S.type}|${view.mode}|${view.id || ''}`, lastT = tlIdeas.length ? tlIdeas[tlIdeas.length - 1].time : 0;
    if (ideaCtx !== ctx) { ideaCtx = ctx; ideaSeenT = lastT; return; }
    if (lastT < ideaSeenT) { ideaSeenT = lastT; return; }       // replay stepped back
    const fresh = tlIdeas.filter(x => x.time > ideaSeenT);
    ideaSeenT = lastT;
    if (!fresh.length || !S.ideas.on || !S.ideas.notify) return;
    const x = fresh[fresh.length - 1];
    toast(`⚡ ${x.dir > 0 ? '🟢 LONG' : '🔴 SHORT'} ${sym().name} ${S.tf} · ${x.name} · ${'★'.repeat(x.score) || '☆'}`, 6000);
    if (S.ideas.sound) beep(x.dir);
  }
  let audio = null;
  function beep(dir) {
    try {
      audio = audio || new AudioContext();
      [0, 0.16].forEach((t, i) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = dir > 0 ? 660 + i * 220 : 880 - i * 220;
        g.gain.setValueAtTime(0.0001, audio.currentTime + t); g.gain.exponentialRampToValueAtTime(0.15, audio.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.14);
        o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.15); });
    } catch (e) {}
  }
  class AutoLayer {
    attached(p) { this.p = p; } detached() { this.p = null; }
    update() { if (this.p) this.p.requestUpdate(); }
    updateAllViews() {}
    paneViews() { return [{ zOrder: () => 'normal', renderer: () => ({ draw: t => this.draw(t) }) }]; }
    draw(target) {
      if (!this.p || !S.auto.on || !tlR || hideL.auto) return;
      const A = S.auto, ts = this.p.chart.timeScale(), se = this.p.series, n = closedCount(), last = disp.length - 1 + A.ext, val = tlR.value;
      const X = i => ts.logicalToCoordinate(i), Y = p => se.priceToCoordinate(p), vr = ts.getVisibleLogicalRange(), left = vr ? Math.floor(vr.from) - 2 : 0;
      // per line kind, like a drawn trendline: extend left to the edge, extend right (or stop at the last bar), labels
      const from = (st, i) => (st.extL && left < i ? left : i), till = st => (st.extR === false ? n - 1 : last);
      target.useMediaCoordinateSpace(({ context: ctx }) => {
        const pen = (st, fade, dash) => { ctx.strokeStyle = rgba(st.color, st.opacity * (fade ? 0.45 : 1)); ctx.lineWidth = st.width;
          ctx.setLineDash(dash || [[], [st.width, st.width * 2.5], [7, 5], [14, 6]][st.style] || []); };
        const seg = (i1, p1, i2, p2) => { const x1 = X(i1), y1 = Y(p1), x2 = X(i2), y2 = Y(p2); if ([x1, y1, x2, y2].some(v => v === null)) return null;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); return [x2, y2]; };
        const label = (txt, x, y, color, up, st) => { if (!A.labels || (st && st.labels === false) || x === null || y === null) return; ctx.font = '11px ' + fontCss(S.look.font); ctx.fillStyle = color; ctx.textAlign = 'right'; ctx.fillText(txt, x - 4, y + (up ? -5 : 13)); };
        if (A.lines) for (const ln of tlMajor ? [...tlR.lines, ...tlMajor.lines] : tlR.lines) {
          if (ln.created > n - 1) continue;
          const alive = ln.ended === null || ln.ended > n - 1;
          if (!alive && !(A.ended && ln.ended > n - 400)) continue;
          const mj = ln.major && MJ(), st0 = ln.kind === 'sup' ? A.sup : A.res, st = mj ? { ...st0, width: st0.width + mj.add, ...(mj.own ? { color: ln.kind === 'sup' ? mj.supC : mj.resC, style: mj.style } : {}) } : st0, to = alive ? till(st) : ln.ended, i0 = from(st, ln.i1);
          pen(st, !alive);
          const endPt = seg(i0, val(ln, i0), to, val(ln, to));
          if (A.channels && alive) { pen(st, true, [4, 4]); seg(ln.i1, ln.p1 + ln.offset, to, val(ln, to) + ln.offset); }
          if (A.touches && alive) { ctx.fillStyle = rgba(st.color, st.opacity); for (const ti of ln.touchIdx) { const x = X(ti), y = Y(val(ln, ti)); if (x !== null && y !== null) { ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill(); } } }
          if (alive && endPt) label(`${ln.major ? 'hlavná ' : ''}${ln.kind === 'sup' ? 'podpora' : 'rezistencia'} ${ln.touches}×`, endPt[0], endPt[1], rgba(st.color, st.opacity), ln.kind === 'res', st);
        }
        if (A.levels) for (const lv of tlR.levels) {
          if (lv.created > n - 1) continue;
          const alive = lv.ended === null || lv.ended > n - 1, touches = lv.touchConf.filter(c => c <= n - 1).length;
          if (touches < tlR.minLevel || (!alive && !(A.ended && lv.ended > n - 400))) continue;
          pen(A.lvl, !alive);
          const endPt = seg(from(A.lvl, lv.touchIdx[0]), lv.price, alive ? till(A.lvl) : lv.ended, lv.price);
          if (alive && endPt) label(`S/R ${touches}×`, endPt[0], endPt[1], rgba(A.lvl.color, A.lvl.opacity), true, A.lvl);
        }
        // lines / levels of the higher timeframe (short charts): thicker, labelled with their timeframe
        const HS = htfShapes();
        if (HS) {
          const hv = (ln, i) => ln.p1 + ln.slope * (i - ln.i1);
          if (A.lines) for (const ln of HS.lines) {
            const st = ln.kind === 'sup' ? A.sup : A.res, i0 = from(st, ln.i1), to = till(st);
            pen(st, false); ctx.lineWidth = st.width + 1;
            const endPt = seg(i0, hv(ln, i0), to, hv(ln, to));
            if (A.touches) { ctx.fillStyle = rgba(st.color, st.opacity); for (const ti of ln.touchIdx) { const x = X(ti), y = Y(hv(ln, ti)); if (x !== null && y !== null) { ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); } } }
            if (endPt) label(`${ln.htf} ${ln.kind === 'sup' ? 'podpora' : 'rezistencia'} ${ln.touches}×`, endPt[0], endPt[1], rgba(st.color, st.opacity), ln.kind === 'res', st);
          }
          if (A.levels) for (const lv of HS.levels) {
            pen(A.lvl, false); ctx.lineWidth = A.lvl.width + 1;
            const endPt = seg(from(A.lvl, lv.i0), lv.price, till(A.lvl), lv.price);
            if (endPt) label(`${lv.htf} S/R ${lv.touches}×`, endPt[0], endPt[1], rgba(A.lvl.color, A.lvl.opacity), true, A.lvl);
          }
        }
        if (A.pivots) for (const p of tlR.pivots) {
          if (p.conf > n - 1) continue;
          const x = X(p.idx), y = Y(p.price); if (x === null || y === null) continue;
          ctx.fillStyle = p.kind === 'H' ? rgba(A.res.color, 90) : rgba(A.sup.color, 90);
          ctx.beginPath(); const d = p.kind === 'H' ? -1 : 1; ctx.moveTo(x, y + d * 4); ctx.lineTo(x - 4, y + d * 10); ctx.lineTo(x + 4, y + d * 10); ctx.fill();
        }
      });
    }
  }
  function autoMenu(anchor) {
    const A = S.auto, I = S.ideas;
    const cb = (path, on, label) => `<label class="it"><input type="checkbox" data-a="${path}" ${on ? 'checked' : ''}><span class="grow">${label}</span></label>`;
    const html = `${algBack()}<div class="it ${A.on ? 'on' : ''}" data-a-toggle><span class="ic">📐</span><span class="grow"><b>${A.on ? 'Auto čiary zapnuté' : 'Zapnúť auto čiary'}</b><br><small>rovnaké čiary ako skener, nikdy sa neprekresľujú</small></span><span class="key">Alt+A</span></div>
      <div class="sec">Čo kresliť</div>${cb('auto.lines', A.lines, 'Trendové čiary (podpora / rezistencia)')}${cb('auto.channels', A.channels, 'Rovnobežné kanály')}${cb('auto.levels', A.levels, 'Horizontálne S/R úrovne')}
      ${cb('auto.touches', A.touches, 'Body dotykov')}${cb('auto.labels', A.labels, 'Popisy (počet dotykov)')}${cb('auto.pivots', A.pivots, 'Swingy (ZigZag pivoty)')}${cb('auto.ended', A.ended, 'Aj ukončené (prerazené) čiary')}
      <div class="it" style="cursor:default"><span class="grow">Max. trendových čiar na stranu</span><span class="op" style="width:150px"><input type="range" min="1" max="100" data-a="auto.maxLines" value="${A.maxLines || 3}"><b>${A.maxLines || 3}</b></span></div>
      <div class="it" style="cursor:default"><span class="grow">Max. horizontálnych úrovní</span><span class="op" style="width:150px"><input type="range" min="1" max="50" data-a="auto.maxLevels" value="${A.maxLevels || 8}"><b>${A.maxLevels || 8}</b></span></div>
      <div class="it" data-a-strat><span class="ic">⚡</span><span class="grow">Stratégie živých nápadov…</span></div>
      <div class="it" style="cursor:default"><span class="grow">Dosah dozadu</span><select data-a="auto.reach">${opts([['Krátky', 0], ['Stredný', 1], ['Ďaleký (napr. 2h → týždeň)', 2], ['Veľmi ďaleký', 3]], A.reach ?? 1)}</select></div>
      ${cb('auto.major', A.major, 'Aj hlavné čiary z veľkých swingov (dni – týždne)')}<div class="it" data-a-major><span class="ic">👑</span><span class="grow">Hlavné trendové čiary – nastavenia…<br><small class="muted">citlivosť, počet, hrúbka, vlastné farby</small></span></div>${cb('auto.htf', A.htf !== false, 'Na krátkych grafoch (1s – 3m) aj čiary z dlhšej histórie (1m / 15m)')}
      <div class="it" style="cursor:default"><span class="grow">Citlivosť ZigZag (× ATR)</span><select data-a="auto.k">${opts([['Ako skener', 0], ['1.0 · veľa čiar', 1], ['1.5', 1.5], ['2.0', 2], ['2.5', 2.5], ['3.0', 3], ['4.0 · málo čiar', 4]], A.k)}</select></div>
      <div class="it" data-a-style><span class="ic">🎨</span><span class="grow">Podpora a rezistencia – farby, hrúbka a štýl…</span></div>
      <div class="sep"></div><div class="sec">⚡ Živé nápady (aj na sekundových grafoch)</div>
      ${cb('ideas.on', I.on, 'Hľadať vstupy pri každej uzavretej sviečke')}${cb('ideas.markers', I.markers, 'Šípky ⚡ v grafe')}${cb('ideas.history', I.history, 'Aj staršie nápady (spätný test)')}
      ${cb('ideas.notify', I.notify, 'Upozornenie pri novom nápade')}${cb('ideas.sound', I.sound, 'Zvuk')}
      <div class="it" style="cursor:default"><span class="grow">R:R cieľ</span><select data-a="ideas.rr">${opts([1, 1.5, 2, 2.5, 3, 4].map(v => ['1 : ' + v, v]), I.rr)}</select></div>
      <div class="it" style="cursor:default"><span class="grow">Min. potvrdení (RSI, MACD, VWAP, objem…)</span><select data-a="ideas.minScore">${opts([0, 1, 2, 3, 4].map(v => [v ? v + '+' : 'žiadne', v]), I.minScore)}</select></div>
      <div class="it" data-a-feed><span class="ic">💡</span><span class="grow">Zoznam nápadov a úspešnosť…</span></div>${algFoot('auto')}`;
    openMenu(anchor, html, m => {
      $('[data-a-toggle]', m).onclick = () => { toggleAuto(); closeMenu(); };
      $('[data-a-style]', m).onclick = () => { closeMenu(); autoStyle(); };
      $('[data-a-major]', m).onclick = () => { closeMenu(); autoStyle('major'); };
      algBind(m, anchor, 'auto', () => { save(); tlKey = ''; computeTL(); autoLayer && autoLayer.update(); updateMarkers(); closeMenu(); autoMenu(anchor); });
      $('[data-a-feed]', m).onclick = () => { closeMenu(); S.idea.tab = 'live'; toggleIdea(true); };
      $('[data-a-strat]', m).onclick = () => { closeMenu(); strategiesDialog(); };
      $$('input[type=range][data-a]', m).forEach(x => x.oninput = () => { x.nextElementSibling.textContent = x.value; });
      $$('[data-a]', m).forEach(x => x.onchange = () => {
        const [o, k] = x.dataset.a.split('.'); S[o][k] = x.type === 'checkbox' ? x.checked : +x.value; save(); if (x.type === 'checkbox') syncAll(x.dataset.a);
        tlKey = ''; computeTL(); ideaSeenT = tlIdeas.length ? tlIdeas[tlIdeas.length - 1].time : 0; autoLayer && autoLayer.update(); updateMarkers();
        if (S.idea.open && S.idea.tab === 'live') renderIdea();
      });
    }, { side: side(), cls: 'auto' });
  }
  function toggleAuto(on) {
    S.auto.on = on ?? !S.auto.on; save(); $('#bAuto').classList.toggle('on', S.auto.on);
    tlKey = ''; computeTL(); autoLayer && autoLayer.update(); updateMarkers();
    toast(S.auto.on ? '📐 Auto čiary zapnuté (tento graf)' : 'Auto čiary vypnuté (tento graf)');
  }
  // the same controls as a trendline you draw yourself (drawings.js settings): colour, width, style, extend, labels
  function autoStyle(tab0) {
    const A = S.auto, before = JSON.stringify(A);
    let tab = tab0 === 'sup' || tab0 === 'res' || !tab0 ? 'sr' : tab0;
    const redraw = () => { save(); autoLayer && autoLayer.update(); };
    const recalc = () => { save(); tlKey = ''; computeTL(); autoLayer && autoLayer.update(); updateMarkers(); };
    const cb = (attr, on, label) => `<label class="ctl"><input type="checkbox" ${attr} ${on ? 'checked' : ''}> ${label}</label>`;
    const TABS = [['sr', 'Podpora a rezistencia'], ['lvl', 'S/R úrovne'], ['major', '👑 Hlavné čiary'], ['all', 'Spoločné']];
    const STYLES = [['━ plná', 0], ['┈ bodky', 1], ['╌ čiarky', 2], ['— dlhé', 3]];
    const block = (kind, title) => { const st = A[kind];
      return `${title ? `<div class="sec2">${title}</div>` : ''}<div class="fld"><span>Čiara</span><span class="ctl">${swatch('line', st.color, st.opacity).replace('data-sw="line"', `data-sw="line" data-kind="${kind}"`)}
          <select data-k="width" data-kind="${kind}" class="sm">${opts([1, 2, 3, 4, 6, 8, 12].map(v => [v + ' px', v]), st.width)}</select>
          <select data-k="style" data-kind="${kind}" class="sm">${opts(STYLES, st.style)}</select></span></div>
        <div class="fld">${cb(`data-kc="extL" data-kind="${kind}"`, !!st.extL, 'Predĺžiť doľava')} ${cb(`data-kc="extR" data-kind="${kind}"`, st.extR !== false, 'Predĺžiť doprava')} ${cb(`data-kc="labels" data-kind="${kind}"`, st.labels !== false, 'Popisy')}</div>
        <div class="fld"><span>Ako tvoja kreslená čiara</span><button class="btn sm" data-mine="${kind}">✎ Prevziať štýl mojej trendovej čiary</button></div>`; };
    const body = () => {
      if (tab === 'all') return `<div class="fld"><span>Predĺženie doprava (sviečok)</span><input type="number" data-ext value="${A.ext}" min="0" max="500" class="num"></div>
        <div class="fld">${cb('data-c="labels"', A.labels, 'Popisy (podpora 3×, S/R 2×…)')}</div><div class="fld">${cb('data-c="touches"', A.touches, 'Body dotykov na čiarach')}</div>
        <div class="fld">${cb('data-c="channels"', A.channels, 'Kanály (rovnobežka cez protiľahlý swing)')}</div><div class="fld">${cb('data-c="ended"', A.ended, 'Aj prerazené čiary (slabšie)')}</div>`;
      if (tab === 'sr') return block('sup', '▲ Podpora') + block('res', '▼ Rezistencia');
      if (tab === 'lvl') return block('lvl');
      const mj = MJ();
      return `<div class="fld">${cb('data-mjon', A.major, '<b>Zobraziť hlavné čiary</b> – z veľkých swingov (dni – týždne)')}</div>
        <div class="fld"><span>Veľkosť swingov (citlivosť)</span><select data-mj="k" class="sm">${opts([['2× · viac čiar', 2], ['2,5× (predvolené)', 2.5], ['3×', 3], ['4×', 4], ['5× · len najväčšie', 5]], mj.k)}</select></div>
        <div class="fld"><span>Max. hlavných čiar na stranu</span><select data-mj="max" class="sm">${opts([['automaticky', 0], ...[1, 2, 3, 4, 5, 6, 8, 10, 15, 20].map(v => [String(v), v])], mj.max)}</select></div>
        <div class="fld"><span>Hrúbka navyše oproti bežným</span><select data-mj="add" class="sm">${opts([0, 1, 2, 3, 4].map(v => ['+' + v + ' px', v]), mj.add)}</select></div>
        <div class="fld">${cb('data-mjown', mj.own, 'Vlastné farby a štýl hlavných čiar')}</div>
        <div class="fld ${mj.own ? '' : 'dis'}"><span>Farby</span><span class="ctl"><label>▲ podpora <input type="color" data-mjc="supC" value="${mj.supC}"></label> <label>▼ rezistencia <input type="color" data-mjc="resC" value="${mj.resC}"></label>
          <select data-mj="style" class="sm">${opts(STYLES, mj.style)}</select></span></div>`;
    };
    const cancel = () => { S.auto = JSON.parse(before); recalc(); closeDialog(); };
    const paint = () => {
      const d = openDialog(`<div class="dlg-h"><span>Auto trendové čiary · nastavenia</span><button class="ib" data-cancel>✕</button></div>
        <div class="dlg-b"><div class="tabs">${TABS.map(([k, n]) => `<span class="tab ${tab === k ? 'on' : ''}" data-tab="${k}">${n}</span>`).join('')}</div>${body()}</div>
        <div class="dlg-f"><button class="btn" data-defmenu>Predvolené ▾</button><button class="btn" data-aall title="Všetky nastavenia auto čiar (aj podpora, rezistencia, úrovne a hlavné čiary) na každý graf vo všetkých plochách">🔁 Na všetky grafy</button><span class="grow"></span><button class="btn" data-cancel>Zrušiť</button><button class="btn pri" data-ok>OK</button></div>`, cancel);
      const K = x => A[x.dataset.kind];
      $$('[data-tab]', d).forEach(x => x.onclick = () => { tab = x.dataset.tab; paint(); });
      $$('[data-k]', d).forEach(x => x.onchange = () => { K(x)[x.dataset.k] = +x.value; redraw(); });
      $$('[data-kc]', d).forEach(x => x.onchange = () => { K(x)[x.dataset.kc] = x.checked; redraw(); });
      $$('[data-c]', d).forEach(x => x.onchange = () => { A[x.dataset.c] = x.checked; redraw(); });
      const ex = $('[data-ext]', d); if (ex) ex.onchange = () => { A.ext = Math.max(0, Math.min(500, +ex.value || 0)); redraw(); };
      $$('[data-sw="line"]', d).forEach(sw => sw.onclick = e => colorPopover(e.currentTarget, K(sw), { width: true, style: true }, () => { redraw(); }));
      $$('[data-mine]', d).forEach(b => b.onclick = () => {
        const t = draw.styleOf('trend'), st = A[b.dataset.mine];
        Object.assign(st, { color: t.color, opacity: t.opacity ?? 100, width: t.width, style: t.style, extL: !!t.extL, extR: t.extR !== false, labels: t.labels !== false });
        redraw(); paint(); toast('Štýl prevzatý z tvojej trendovej čiary');
      });
      const mjSet = (k, v) => { A.maj = { ...MJ(), [k]: v }; recalc(); };
      const on = $('[data-mjon]', d); if (on) on.onchange = () => { A.major = on.checked; if (on.checked && !A.on) { A.on = true; const b = $('#bAuto'); if (b) b.classList.add('on'); } recalc(); };
      $$('[data-mj]', d).forEach(x => x.onchange = () => mjSet(x.dataset.mj, +x.value));
      const own = $('[data-mjown]', d); if (own) own.onchange = () => { mjSet('own', own.checked); paint(); };
      $$('[data-mjc]', d).forEach(x => x.oninput = () => mjSet(x.dataset.mjc, x.value));
      $('[data-defmenu]', d).onclick = e => UI.presetPanel(e.currentTarget, 'auto', { get: () => { const { on, ...r } = A; return r; }, set: v => { delete v.on; Object.assign(A, v); recalc(); paint(); },
        reset: () => { const D0 = S.toolDefaults.auto || DEF.auto; for (const k of ['sup', 'res', 'lvl']) A[k] = { ...D0[k] }; A.ext = D0.ext ?? DEF.auto.ext; if (D0.maj) A.maj = { ...D0.maj }; else delete A.maj; recalc(); paint(); },
        saveDef: () => { S.toolDefaults.auto = JSON.parse(JSON.stringify({ sup: A.sup, res: A.res, lvl: A.lvl, ext: A.ext, maj: A.maj || null })); save(); } });
      $('[data-aall]', d).onclick = () => { closeDialog(); applyAll('auto', S.auto); };
      $$('[data-cancel]', d).forEach(x => x.onclick = cancel);
      $('[data-ok]', d).onclick = closeDialog;
    };
    paint();
  }
  $('#bAuto').onclick = e => autoMenu(e.currentTarget);

  // An idea on the chart: a temporary long/short position (entry, SL, TP).
  function showIdea(x) {
    if (ideaPos) draw.setList(currentDrawings());
    ideaPos = { ...DR.TOOLS.long.defaults, ...draw.styleOf('long'), id: 'idea', temp: true, locked: true, type: x.dir > 0 ? 'long' : 'short',
                pts: [{ t: x.time, p: x.entry }, { t: x.time + 25 * TF_SEC[S.tf], p: x.tp }, { t: x.time + 25 * TF_SEC[S.tf], p: x.sl }] };
    draw.setList(currentDrawings()); if (view.position) draw.add(view.position); draw.add(ideaPos);
    focusOn(x.time);
  }
  function clearIdeaPos() { if (!ideaPos) return; ideaPos = null; draw.setList(currentDrawings()); if (view.position) draw.add(view.position); }
  async function saveIdeaMark(x) {
    if (!S.labeler) { toast('Najprv vyplň svoje meno'); return; }
    const r = await fetch('api/marks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: S.symbol, timeframe: S.tf, bar_time: x.time * 1000,
      direction: x.dir > 0 ? 'bullish' : 'bearish', entry: x.entry, stop_loss: +x.sl.toFixed(sym().digits), take_profit: +x.tp.toFixed(sym().digits), labeler: S.labeler,
      note: `AUTO ${x.signals.join('+')} · ${x.conf.join(', ') || 'bez potvrdení'}${x.result === null ? '' : ` · výsledok ${x.result > 0 ? '+' : ''}${x.result}R`}` }) });
    toast(r.ok ? 'Nápad uložený pre tréning ✅' : 'Uloženie zlyhalo');
  }
  function liveTab() {
    const st = TL.stats(tlIdeas), near = (tlSnap && tlSnap.near) || [], last = tlIdeas.slice(-80).reverse();
    const pct = v => (v === null ? '–' : (100 * v).toFixed(0) + ' %');
    const res = x => (x.result === null ? '<span class="pill">⏳ otvorený</span>' : x.result > 0 ? `<span class="pill win">✓ +${x.result}R</span>` : '<span class="pill loss">✗ −1R</span>');
    return `<div class="muted" style="font-size:11px;margin-bottom:6px">${esc(sym().name)} · ${S.tf}${view.replay ? ' · <b style="color:#ffb74d">replay</b>' : ''} · nápady z trendových čiar a S/R úrovní skenera, potvrdené RSI, MACD, VWAP a objemom. Vyhodnotenie: čo zasiahne skôr, SL alebo TP.</div>
      ${S.ideas.on ? '' : '<div class="fld"><span>Živé nápady sú vypnuté</span><button class="btn sm" data-lv="on">Zapnúť</button></div>'}
      <div class="stats"><div><b>${st.n}</b><small>nápadov</small></div><div><b>${pct(st.win)}</b><small>úspešnosť</small></div><div><b>${st.avgR === null ? '–' : (st.avgR >= 0 ? '+' : '') + st.avgR.toFixed(2) + 'R'}</b><small>priemer</small></div><div><b>${st.open}</b><small>otvorené</small></div></div>
      <div class="fld"><span>R:R</span><select class="sm" data-li="rr">${opts([1, 1.5, 2, 2.5, 3, 4].map(v => ['1:' + v, v]), S.ideas.rr)}</select><span>Potvrdení</span><select class="sm" data-li="minScore">${opts([0, 1, 2, 3, 4].map(v => [v + '+', v]), S.ideas.minScore)}</select></div>
      ${near.length ? `<div class="step">👀 Cena je práve pri čiare</div>${near.map(q => `<div class="idea-row"><span class="pill ${q.kind === 'sup' ? 'win' : 'loss'}">${q.kind === 'sup' ? 'podpora' : 'rezistencia'}</span> ${q.what === 'line' ? 'trendová čiara' : 'úroveň'} ${fmt(q.value)} · ${q.touches}× · ${Math.abs(q.dist).toFixed(2)} ATR</div>`).join('')}` : ''}
      <div class="step">⚡ Nápady (najnovšie hore)</div>
      ${last.length ? last.map((x, k) => `<div class="idea-row" data-li-n="${tlIdeas.length - 1 - k}"><div class="ir-top"><span class="pill ${x.dir > 0 ? 'win' : 'loss'}">${x.dir > 0 ? 'LONG' : 'SHORT'}</span>
        <b>${esc(x.name)}</b><span class="grow"></span>${res(x)}</div><div class="ir-sub">${esc(fmtTime(x.time))} · vstup ${fmt(x.entry)} · SL ${fmt(x.sl)} · TP ${fmt(x.tp)} · ${'★'.repeat(x.score) || '☆'}</div>
        <div class="ir-sub muted">${esc(x.conf.join(' · ') || 'bez potvrdení')}</div><div class="ir-btn"><button class="btn sm" data-li-show>🎯 Ukázať</button><button class="btn sm" data-li-save>💾 Uložiť pre tréning</button></div></div>`).join('')
        : `<div class="muted">${S.ideas.on ? 'Zatiaľ žiadny nápad. Skús menej potvrdení, citlivejší ZigZag (📐 Auto čiary) alebo viac sviečok.' : ''}</div>`}`;
  }
  function bindLive(body) {
    $$('[data-lv=on]', body).forEach(b => b.onclick = () => { S.ideas.on = true; save(); tlKey = ''; computeTL(); updateMarkers(); renderIdea(); });
    $$('[data-li]', body).forEach(x => x.onchange = () => { S.ideas[x.dataset.li] = +x.value; save(); tlKey = ''; computeTL(); ideaSeenT = tlIdeas.length ? tlIdeas[tlIdeas.length - 1].time : 0; updateMarkers(); renderIdea(); });
    $$('[data-li-n]', body).forEach(row => {
      const x = tlIdeas[+row.dataset.liN];
      $('[data-li-show]', row).onclick = () => showIdea(x);
      $('[data-li-save]', row).onclick = () => saveIdeaMark(x);
    });
  }

  // ---- market scan: fresh ideas and price at a line, over symbols and timeframes --------------------
  let scanRes = [], scanBusy = false, scanTimer = null, scanSeen = new Set();
  async function runScan(quiet) {
    if (scanBusy) return; scanBusy = true;
    const C = S.scan, jobs = [];
    for (const s of C.symbols) for (const tf of C.tfs) jobs.push([s, tf]);
    const out = [], total = jobs.length;
    let done = 0;
    const prog = () => { const p = $('#scanProg'); if (p) p.textContent = done < total ? `skenujem ${done}/${total}…` : `hotovo · ${total} grafov`; };
    prog();
    const worker = async () => {
      while (jobs.length) {
        const [s, tf] = jobs.shift();
        try {
          const bars = await fetchBars(s, tf, null, 1000), closed = bars.slice(0, -1);
          if (closed.length > 80) {
            const Dx = { t: closed.map(b => b.time), o: closed.map(b => b.open), h: closed.map(b => b.high), l: closed.map(b => b.low), c: closed.map(b => b.close), v: closed.map(b => b.volume || 0) };
            Dx.s = Dx.t.map(t => (SYM[s] && SYM[s].hours === 'gold' ? sessGold(t) : Math.floor(t / 86400)));
            const R = TL.run(Dx, { k: TL.zigK(tf, TF_SEC[tf]) }), ideas = TL.ideas(Dx, R, { ...ideaOpts(), minScore: C.minScore });
            const n = closed.length, live = bars[bars.length - 1];
            for (const x of ideas) if (x.i >= n - C.fresh) out.push({ kind: 'idea', symbol: s, tf, ...x, ago: n - 1 - x.i, now: live.close });
            if (C.near) for (const q of TL.snapshot(R, n - 1, live.close).near) out.push({ kind: 'near', symbol: s, tf, dir: q.kind === 'sup' ? 1 : -1, time: live.time, name: TL.NAMES[q.kind === 'sup' ? 'NEAR_SUP' : 'NEAR_RES'], ...q, entry: live.close, now: live.close, score: 0, conf: [] });
          }
        } catch (e) { out.push({ kind: 'err', symbol: s, tf, name: String(e.message || e) }); }
        done++; prog();
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    scanRes = out.sort((a, b) => (a.kind === 'idea') === (b.kind === 'idea') ? (b.score - a.score) || (a.ago ?? 0) - (b.ago ?? 0) : a.kind === 'idea' ? -1 : 1);
    scanBusy = false;
    const fresh = scanRes.filter(x => x.kind === 'idea' && !scanSeen.has(`${x.symbol}${x.tf}${x.time}${x.dir}`));
    scanRes.forEach(x => x.kind === 'idea' && scanSeen.add(`${x.symbol}${x.tf}${x.time}${x.dir}`));
    if (quiet && fresh.length) { toast(`🔍 Skener: ${fresh.length} nový${fresh.length > 1 ? 'ch' : ''} nápad${fresh.length > 1 ? 'ov' : ''} · ${fresh[0].symbol} ${fresh[0].tf} ${fresh[0].dir > 0 ? 'LONG' : 'SHORT'}`, 6000); if (S.ideas.sound) beep(fresh[0].dir); }
    $('#bScan').classList.toggle('badge-on', fresh.length > 0 && quiet);
    if (dialogOpen() && $('#scanBox')) paintScanResults();
  }
  // session id for VWAP of a symbol that is not the current one
  function sessGold(t) { const hb = Math.floor(t / 3600); return +chiFmt.format(new Date((hb * 3600 + 7 * 3600) * 1000)).replace(/-/g, ''); }
  function paintScanResults() {
    const box = $('#scanBox'); if (!box) return;
    const dg = s => (SYM[s] ? SYM[s].digits : 2), f2 = (v, s) => (Number.isFinite(v) ? (+v).toFixed(dg(s)) : '–');
    box.innerHTML = scanRes.length ? `<table class="scan"><tr><th>Symbol</th><th>TF</th><th>Smer</th><th>Signál</th><th>Vstup</th><th>SL</th><th>TP</th><th>Potvrdenia</th><th>Kedy</th></tr>
      ${scanRes.map((x, i) => x.kind === 'err' ? `<tr><td>${esc(x.symbol)}</td><td>${x.tf}</td><td colspan="7" class="muted">chyba: ${esc(x.name)}</td></tr>` :
        `<tr data-sr="${i}" class="${x.kind}"><td>${esc((SYM[x.symbol] || {}).name || x.symbol)}</td><td>${x.tf}</td><td><span class="pill ${x.dir > 0 ? 'win' : 'loss'}">${x.dir > 0 ? 'LONG' : 'SHORT'}</span></td>
        <td>${x.kind === 'near' ? '👀 ' : '⚡ '}${esc(x.name)}${x.touches ? ` <small class="muted">${x.touches}×</small>` : ''}</td><td>${f2(x.entry, x.symbol)}</td><td>${x.kind === 'idea' ? f2(x.sl, x.symbol) : '–'}</td><td>${x.kind === 'idea' ? f2(x.tp, x.symbol) : '–'}</td>
        <td title="${esc(x.conf.join(', '))}">${x.kind === 'idea' ? '★'.repeat(x.score) || '☆' : ''}</td><td>${x.kind === 'idea' ? (x.ago ? `pred ${x.ago} sv.` : 'teraz') : 'teraz'}</td></tr>`).join('')}</table>`
      : '<div class="muted" style="padding:10px 0">Nič čerstvé. Skús viac timeframov, dlhšie okno alebo menej potvrdení.</div>';
    $$('[data-sr]', box).forEach(tr => tr.onclick = () => { const x = scanRes[+tr.dataset.sr]; closeDialog(); jumpTo(x.symbol, x.tf, x.time, x.kind === 'idea' ? x : null); });
  }
  async function jumpTo(symbol, tf, time, idea) {
    Object.assign(S, { symbol, tf }); save(); applyToolbar(); exitReplay();
    view = { mode: 'live', focus: time }; alertMark = null; ideaPos = null;
    await load();
    if (idea) { const x = tlIdeas.find(y => y.time === idea.time && y.dir === idea.dir) || idea; showIdea(x); }
  }
  function scanDialog() {
    const C = S.scan;
    const d = openDialog(`<div class="dlg-h"><span>🔍 Skenovať trh</span><button class="ib" data-x>✕</button></div><div class="dlg-b">
      <div class="muted" style="margin-bottom:6px">Hľadá vstupy podľa auto trendových čiar a S/R úrovní (rovnaký algoritmus ako skener), potvrdené RSI, MACD, VWAP a objemom.</div>
      <div class="fld"><span>Symboly</span><span class="ctl">${META.symbols.map(x => `<label class="ctl"><input type="checkbox" data-ss="${x.id}" ${C.symbols.includes(x.id) ? 'checked' : ''}>${esc(x.name)}</label>`).join('')}</span></div>
      <div class="fld" style="align-items:flex-start"><span>Timeframy</span><span class="ctl" style="flex-wrap:wrap;justify-content:flex-end;max-width:420px">${KS.TIMEFRAMES.map(tf => `<label class="ctl"><input type="checkbox" data-st="${tf}" ${C.tfs.includes(tf) ? 'checked' : ''}>${tf}</label>`).join('')}</span></div>
      <div class="fld"><span>Čerstvé = signál v posledných</span><select data-sc="fresh">${opts([1, 2, 3, 5, 10, 20].map(v => [v + ' sviečkach', v]), C.fresh)}</select></div>
      <div class="fld"><span>Min. potvrdení</span><select data-sc="minScore">${opts([0, 1, 2, 3, 4].map(v => [v + '+', v]), C.minScore)}</select></div>
      <div class="fld"><label class="ctl"><input type="checkbox" data-sc="near" ${C.near ? 'checked' : ''}> Aj „cena je pri čiare“ (možný vstup, čakaj na reakciu)</label></div>
      <div class="fld"><span>Skenovať automaticky</span><select data-sc="every">${opts([['Nie', 0], ['každú minútu', 60], ['každých 5 min', 300], ['každých 15 min', 900]], C.every)}</select></div>
      <div class="fld"><button class="btn pri" data-run>🔍 Skenovať teraz</button><span id="scanProg" class="muted">${scanRes.length ? `${scanRes.filter(x => x.kind === 'idea').length} nápadov · ${scanRes.filter(x => x.kind === 'near').length} pri čiare` : ''}</span></div>
      <div id="scanBox"></div><div class="muted" style="font-size:11px;margin-top:6px">Klik na riadok otvorí symbol a timeframe so zakreslenou pozíciou. Sekundové timeframy sú pomalšie (stavajú sa z obchodov).</div></div>`, null, 'wide scan-dlg');
    $$('[data-ss]', d).forEach(x => x.onchange = () => { C.symbols = META.symbols.map(y => y.id).filter(id => (id === x.dataset.ss ? x.checked : C.symbols.includes(id))); save(); });
    $$('[data-st]', d).forEach(x => x.onchange = () => { C.tfs = KS.TIMEFRAMES.filter(tf => (tf === x.dataset.st ? x.checked : C.tfs.includes(tf))); save(); });
    $$('[data-sc]', d).forEach(x => x.onchange = () => { C[x.dataset.sc] = x.type === 'checkbox' ? x.checked : +x.value; save(); if (x.dataset.sc === 'every') scheduleScan(); });
    $('[data-run]', d).onclick = () => runScan(false);
    $$('[data-x]', d).forEach(x => x.onclick = closeDialog);
    $('#bScan').classList.remove('badge-on');
    paintScanResults();
    if (!scanRes.length && !scanBusy) runScan(false);
  }
  function scheduleScan() { clearInterval(scanTimer); scanTimer = S.scan.every ? setInterval(() => runScan(true), S.scan.every * 1000) : null; }
  $('#bScan').onclick = scanDialog;

  // ---- chat: notes for the developers and trading ideas -------------------------------------------
  const chatEl = $('#chatWin');
  const KINDS = { msg: ['💬', 'Správa', '#5b9cf6'], dev: ['🛠', 'Pre vývojárov', '#b388ff'], idea: ['💡', 'Obchodný nápad', '#ffca28'],
                  bug: ['🐞', 'Chyba', '#ff5252'], ai: ['🤖', 'Opýtať sa Clauda', '#26c6da'], signal: ['📡', 'Signál (algoritmy)', '#ff9100'] };
  const EMOJI = {
    '😀': '😀😃😄😁😆😅😂🤣😊🙂😉😍🥰😎🤓🤔🤨😐😶🙄😏😴😬😮😲😱🤯😤😡🤬😭😢🥲😇🥳🤩🤗🫡🤝',
    '👍': '👍👎👌✌️🤞🤟👏🙌👐💪🙏👀👋✋☝️👆👇👉👈🫵✍️',
    '📈': '📈📉📊💹💰💵💶💸🪙💎🏦🚀🌙🔥⚡🎯🐂🐻🦬⏰⌛⚠️🛑✅❌🔔🔕📌📎📝🧠💡🔍🛠🐞🧪🔒🔓',
    '❤️': '❤️🧡💛💚💙💜🖤🤍💔⭐🌟✨💯❗❓‼️⁉️🆗🆕🆒🔝➕➖✖️',
    '🏔': '☀️🌤⛅🌧⛈❄️☃️⛄🌨🏔⛰🌲🌳🍂🍁🌸🌷🌻🌊🌈🌙🌍',
  };
  let chatMsgs = [], chatLast = 0, chatPollT = null, emoTab = '😀', askBusy = false;
  const author = () => S.labeler || '';
  const hue = n => [...n].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  function chatHtml() {
    const F = S.chat.filter, fold = F.startsWith('f:') ? (S.folders || []).find(f => 'f:' + f.id === F) : null;
    const list = fold ? fold.items : chatMsgs.filter(m => F === 'all' || m.kind === F);
    const inFolders = m => (S.folders || []).filter(f => f.items.some(x => x.id === m.id));
    return list.length ? list.map(m => { const K = KINDS[m.kind] || KINDS.msg, fs2 = inFolders(m); return `<div class="msg ${m.author.toLowerCase() === author().toLowerCase() ? 'me' : ''} ${m.author === 'Claude' ? 'ai' : ''}" data-id="${m.id}" style="--kc:${K[2]}">
      <div class="mh"><b style="color:${m.author === 'Claude' ? K[2] : `hsl(${hue(m.author.toLowerCase())} 70% 65%)`}">${m.author === 'Claude' ? '🤖 ' : ''}${esc(m.author)}</b><span class="kchip">${K[0]} ${K[1]}</span>
      ${fs2.map(f => `<span class="fchip" style="--fc:${f.color}" title="V priečinku">📁 ${esc(f.name)}</span>`).join('')}<span class="grow"></span>
      <span class="muted">${esc(fmtChatTime(m.created_at))}</span><button class="ib" data-fold title="Uložiť do priečinka">📁</button>${fold ? '<button class="ib" data-unfold title="Odstrániť z tohto priečinka">✕</button>' : m.author.toLowerCase() === author().toLowerCase() ? '<button class="ib" data-del title="Zmazať">🗑</button>' : ''}</div>
      <div class="mt">${esc(m.text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\n/g, '<br>')}</div>
      ${m.symbol && m.author !== 'Claude' ? `<button class="att" data-att>📎 ${esc((SYM[m.symbol] || {}).name || m.symbol)} ${m.timeframe || ''}${m.bar_time ? ' · ' + esc(fmtTime(m.bar_time)) : ''}${m.price ? ' · ' + (+m.price).toFixed((SYM[m.symbol] || {}).digits ?? 2) : ''}</button>` : ''}</div>`; }).join('') + (askBusy ? '<div class="msg ai thinking" style="--kc:#26c6da"><div class="mt">🤖 Claude premýšľa…</div></div>' : '')
      : (fold ? '<div class="muted" style="padding:10px">Priečinok je prázdny. Správu doň pridáš tlačidlom 📁 pri správe.</div>' : '<div class="muted" style="padding:10px">Zatiaľ tu nič nie je. Napíš poznámku pre vývojárov, obchodný nápad alebo sa opýtaj Clauda (🤖).</div>');
  }
  const fmtChatTime = iso => { const t = Date.parse(iso); return Number.isFinite(t) ? tzf({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(t)) : ''; };
  function renderChat() {
    const C = S.chat;
    $('#chatBody').innerHTML = `<div id="chatList">${chatHtml()}</div>`;
    $('#chatFoot').innerHTML = `${author() ? '' : '<input class="idea-in" id="chatName" placeholder="Tvoje meno (zobrazí sa pri správach)" style="margin-bottom:6px">'}
      <div class="segbtn sm">${Object.entries(KINDS).map(([k, [ic, n]]) => `<button data-ck="${k}" class="${C.kind === k ? 'on' : ''}" title="${n}">${ic} ${n}</button>`).join('')}</div>
      <div class="chat-in"><textarea id="chatText" rows="2" placeholder="Správa… (Enter = odoslať, Shift+Enter = nový riadok)"></textarea>
      <div class="chat-btns"><button class="ib" id="emoBtn" title="Emoji">😊</button><button class="ib ${C.attach ? 'on' : ''}" id="attBtn" title="Priložiť aktuálny graf (symbol, TF, sviečka pod kurzorom)">📎</button>
      <button class="btn pri sm" id="chatSend">➤</button></div></div><div id="emoPanel"></div>`;
    renderChatFilter();
    const list = $('#chatList'); list.scrollTop = list.scrollHeight;
    $$('[data-ck]').forEach(b => b.onclick = () => { C.kind = b.dataset.ck; save(); $$('[data-ck]').forEach(x => x.classList.toggle('on', x === b)); });
    const ta = $('#chatText');
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); } };
    $('#chatSend').onclick = sendChat;
    $('#attBtn').onclick = e => { C.attach = !C.attach; save(); e.currentTarget.classList.toggle('on', C.attach); toast(C.attach ? '📎 Priloží sa ' + sym().name + ' ' + S.tf : 'Bez prílohy'); };
    $('#emoBtn').onclick = () => { const p = $('#emoPanel'); p.classList.toggle('open'); if (p.classList.contains('open')) paintEmoji(); };
    const nm = $('#chatName'); if (nm) nm.onchange = () => { S.labeler = nm.value.trim(); save(); renderChat(); };
    bindChatList();
  }
  function paintEmoji() {
    const p = $('#emoPanel');
    p.innerHTML = `<div class="emo-tabs">${Object.keys(EMOJI).map(k => `<span data-et="${k}" class="${k === emoTab ? 'on' : ''}">${k}</span>`).join('')}</div>
      <div class="emo-grid">${[...new Intl.Segmenter().segment(EMOJI[emoTab])].map(x => `<span data-e="${x.segment}">${x.segment}</span>`).join('')}</div>`;
    $$('[data-et]', p).forEach(x => x.onclick = () => { emoTab = x.dataset.et; paintEmoji(); });
    $$('[data-e]', p).forEach(x => x.onclick = () => {
      const ta = $('#chatText'), a = ta.selectionStart ?? ta.value.length, b = ta.selectionEnd ?? a;
      ta.value = ta.value.slice(0, a) + x.dataset.e + ta.value.slice(b); ta.focus(); ta.selectionStart = ta.selectionEnd = a + x.dataset.e.length;
    });
  }
  function bindChatList() {
    $$('#chatList .msg').forEach(div => {
      const F = S.chat.filter, fold = F.startsWith('f:') ? (S.folders || []).find(f => 'f:' + f.id === F) : null;
      const m = (fold ? fold.items : chatMsgs).find(x => x.id === +div.dataset.id); if (!m) return;
      const fb = $('[data-fold]', div); if (fb) fb.onclick = e => folderMenu(e.currentTarget, m);
      const uf = $('[data-unfold]', div); if (uf) uf.onclick = () => { fold.items = fold.items.filter(x => x.id !== m.id); save(); renderChatList(); };
      const del = $('[data-del]', div); if (del) del.onclick = async () => {
        const r = await fetch(`api/chat/${m.id}?author=${encodeURIComponent(author())}`, { method: 'DELETE' });
        if (r.ok) { chatMsgs = chatMsgs.filter(x => x !== m); renderChatList(); } else toast('Zmazať sa nepodarilo');
      };
      const att = $('[data-att]', div); if (att) att.onclick = () => jumpTo(m.symbol, m.timeframe || S.tf, m.bar_time, null);
    });
  }
  // ---- chat folders: copies of messages (they stay even if the message is deleted), synced with your settings ----
  const FOLDER_COLORS = ['#5b9cf6', '#ffca28', '#26c6da', '#b388ff', '#ff7043', '#66bb6a', '#f06292', '#bdbdbd'];
  function newFolder(name) {
    S.folders = S.folders || [];
    const f = { id: Date.now().toString(36), name: name.slice(0, 40), color: FOLDER_COLORS[S.folders.length % FOLDER_COLORS.length], items: [], created: Date.now() };
    S.folders.push(f); save(); return f;
  }
  function toggleInFolder(f, m) {
    if (f.items.some(x => x.id === m.id)) f.items = f.items.filter(x => x.id !== m.id);
    else f.items.push({ id: m.id, author: m.author, kind: m.kind, text: m.text, created_at: m.created_at, symbol: m.symbol, timeframe: m.timeframe, bar_time: m.bar_time, price: m.price });
    save();
  }
  function folderMenu(anchor, m) {
    const paint = menu => {
      menu.innerHTML = `<div class="sec">Uložiť do priečinka</div>${(S.folders || []).map(f => `<div class="it" data-f="${f.id}"><span class="ic" style="color:${f.color}">${f.items.some(x => x.id === m.id) ? '☑' : '☐'}</span><span class="grow">📁 ${esc(f.name)}</span><small>${f.items.length}</small></div>`).join('')}
        <div class="sep"></div><div class="row" style="display:flex;gap:4px;padding:4px 10px"><input class="idea-in" placeholder="Nový priečinok…" data-nf style="flex:1"><button class="btn sm pri" data-nfa>➕</button></div>`;
      $$('[data-f]', menu).forEach(x => x.onclick = () => { toggleInFolder(S.folders.find(f => f.id === x.dataset.f), m); paint(menu); renderChatList(); renderChatFilter(); });
      const add = () => { const v = $('[data-nf]', menu).value.trim(); if (!v) return; toggleInFolder(newFolder(v), m); paint(menu); renderChatList(); renderChatFilter(); };
      $('[data-nfa]', menu).onclick = add; $('[data-nf]', menu).onkeydown = e => { if (e.key === 'Enter') add(); };
    };
    const menu = openMenu(anchor, '', paint, { cls: 'fold-menu' });
    if (menu) UI.place(menu, anchor);
  }
  function renderChatFilter() {
    const sel = $('#chatFilter'); if (!sel) return;
    sel.innerHTML = `<option value="all">Všetko</option>${Object.entries(KINDS).map(([k, [ic, n]]) => `<option value="${k}">${ic} ${n}</option>`).join('')}
      ${(S.folders || []).length ? `<optgroup label="Priečinky">${S.folders.map(f => `<option value="f:${f.id}">📁 ${esc(f.name)} (${f.items.length})</option>`).join('')}</optgroup>` : ''}`;
    if (![...sel.options].some(o => o.value === S.chat.filter)) S.chat.filter = 'all';
    sel.value = S.chat.filter;
  }
  function renderChatList() { const l = $('#chatList'); if (!l) return; const atEnd = l.scrollHeight - l.scrollTop - l.clientHeight < 40; l.innerHTML = chatHtml(); if (atEnd) l.scrollTop = l.scrollHeight; bindChatList(); }
  let crossTime = null;
  async function sendChat() {
    const ta = $('#chatText'), text = ta.value.trim();
    if (!text) return;
    if (!author()) { toast('Najprv napíš svoje meno'); $('#chatName') && $('#chatName').focus(); return; }
    const C = S.chat, bar = disp.find(b => b.time === crossTime) || disp[disp.length - 1];
    if (C.kind === 'ai') return askClaude(text);
    const body = { author: author(), kind: C.kind, text, ...(C.attach && bar ? { symbol: S.symbol, timeframe: S.tf, bar_time: bar.time, price: bar.close } : {}) };
    const r = await fetch('api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) { toast('Odoslanie zlyhalo'); return; }
    ta.value = ''; $('#emoPanel').classList.remove('open');
    await pollChat();
  }
  // Questions for Claude: the server adds the last 80 candles of the open chart and answers as "Claude" in the chat.
  async function askClaude(text) {
    if (askBusy) { toast('Claude ešte odpovedá na predchádzajúcu otázku'); return; }
    const ta = $('#chatText'); ta.value = ''; $('#emoPanel').classList.remove('open');
    askBusy = true;
    chatMsgs.push({ id: -Date.now(), author: author(), kind: 'ai', text, created_at: new Date().toISOString() }); renderChatList();
    try {
      const r = await fetch('api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: author(), text, symbol: S.symbol, timeframe: S.tf }) });
      if (!r.ok) { const e = await r.json().catch(() => ({})); toast(`🤖 ${e.detail || 'Claude teraz neodpovedá'}`, 5000); ta.value = text; }
    } catch (e) { toast('🤖 Spojenie zlyhalo'); ta.value = text; }
    askBusy = false; chatMsgs = chatMsgs.filter(m => m.id > 0);
    await pollChat();
    renderChatList();
  }
  async function pollChat(full) {
    try {
      const r = await (await fetch(`api/chat?after=${full ? 0 : chatLast}`)).json();
      if (full) chatMsgs = r; else chatMsgs.push(...r);
      if (r.length) chatLast = r[r.length - 1].id;
      if (S.chat.open && (r.length || full)) renderChatList();
      if (r.length) NEXUS.refresh();
    } catch (e) {}
    const seen = LS.get('nx-chat-seen', 0), unread = S.chat.open ? 0 : chatMsgs.filter(m => m.id > seen && m.author.toLowerCase() !== author().toLowerCase()).length;
    if (S.chat.open && chatLast) LS.set('nx-chat-seen', chatLast);
    $('#chatBadge').textContent = unread ? (unread > 99 ? '99+' : unread) : '';
    clearTimeout(chatPollT); chatPollT = setTimeout(() => pollChat(), S.chat.open ? 3000 : 20000);
  }
  function toggleChat(open) {
    S.chat.open = open ?? !S.chat.open; save();
    chatEl.classList.toggle('open', S.chat.open); $('#bChat').classList.toggle('on', S.chat.open);
    if (S.chat.open) { placeWin(chatEl, S.chat); renderChat(); pollChat(true); }
  }
  $('#bChat').onclick = () => toggleChat();
  $('#chatClose').onclick = () => toggleChat(false);
  $('#chatMin').onclick = () => chatEl.classList.toggle('min');
  $('#chatFilter').onchange = e => { S.chat.filter = e.target.value; save(); renderChatList(); };
  // floating windows (idea, chat, news): drag by the header, resize from any edge or corner, A− / A+ text size,
  // maximise; position, size and zoom are remembered
  function placeWin(w, st) {
    w.classList.toggle('max', !!st.max);
    const zoom = st.zoom && st.zoom !== 100 ? st.zoom / 100 : '';
    [...w.children].forEach(c => { if (!c.classList.contains('rz')) c.style.zoom = zoom; });
    if (st.x !== null && st.x !== undefined) { w.style.left = Math.max(0, Math.min(innerWidth - 80, st.x)) + 'px'; w.style.top = Math.max(0, Math.min(innerHeight - 40, st.y)) + 'px'; w.style.right = 'auto'; w.style.bottom = 'auto'; }
    if (st.w) { w.style.width = Math.min(st.w, innerWidth) + 'px'; w.style.height = Math.min(st.h, innerHeight) + 'px'; w.style.maxHeight = 'none'; }
  }
  function dragWin(w, head, st) {
    let d = null;
    head.addEventListener('pointerdown', e => { if (e.target.closest('button, select, input') || st.max) return; const r = w.getBoundingClientRect(); d = { x: e.clientX - r.left, y: e.clientY - r.top }; e.preventDefault(); });
    window.addEventListener('pointermove', e => { if (!d) return; st.x = e.clientX - d.x; st.y = e.clientY - d.y; placeWin(w, st); });
    window.addEventListener('pointerup', () => { if (d) { d = null; save(); } });
    head.addEventListener('dblclick', e => { if (!e.target.closest('button, select, input')) { st.max = !st.max; placeWin(w, st); save(); } });
    UI.edges(w, r => { Object.assign(st, r); placeWin(w, st); }, save);
    const tools = document.createElement('span');
    tools.className = 'dlg-tools';
    tools.innerHTML = '<button class="ib" data-z="-" title="Zmenšiť písmo">A−</button><button class="ib" data-z="+" title="Zväčšiť písmo">A+</button><button class="ib" data-z="max" title="Maximalizovať / obnoviť (dvojklik na hlavičku)">⤢</button><button class="ib" data-z="reset" title="Pôvodná veľkosť a poloha">↺</button>';
    head.insertBefore(tools, head.querySelector('.grow') ? head.querySelector('.grow').nextSibling : null);
    tools.addEventListener('click', e => {
      const z = e.target.dataset.z; if (!z) return;
      if (z === '+' || z === '-') st.zoom = Math.max(70, Math.min(300, (st.zoom || 100) + (z === '+' ? 10 : -10)));
      else if (z === 'max') st.max = !st.max;
      else { st.x = st.y = st.w = st.h = null; st.zoom = 100; st.max = false; w.style.cssText = ''; }
      placeWin(w, st); save();
    });
  }
  dragWin(chatEl, $('#chatHead'), S.chat);

  // ---- volume: bubbles of buyers vs sellers, delta / CVD indicators, the live tape -----------------------
  const flowEl = $('#flowWin');
  dragWin(flowEl, $('#flowHead'), S.flow);
  FLOW.onToggle = on => { $('#bFlow').classList.toggle('on', on || S.bubbles.on); S.flow.open = on; save(); if (on) placeWin(flowEl, S.flow); };
  const BUBBLE_GROUPS = [['Každá sviečka', 0], ['1 min', 60], ['5 min', 300], ['15 min', 900], ['1 hodina', 3600], ['4 hodiny', 14400], ['1 deň', 86400]];
  function addStudy(type) {
    if (studies.some(s => s.type === type)) { toast(`${KS.STUDIES[type].name} už v grafe je`); return; }
    studies.push(KS.normalize({ type, visible: true })); studiesChanged(); toast(`Pridané: ${KS.STUDIES[type].name}`);
  }
  function flowMenu(anchor) {
    const B = S.bubbles, rng = (k, min, max, unit) => `<span class="op" style="padding:0 12px 6px"><input type="range" min="${min}" max="${max}" data-bb="${k}" value="${B[k]}"><b style="min-width:44px">${B[k]} ${unit}</b></span>`;
    const html = () => `<div class="sec">🫧 Objemové bubliny</div>
      <label class="it"><input type="checkbox" data-bon ${B.on ? 'checked' : ''}><span class="grow">Zobraziť bubliny v grafe<br><small>veľkosť = objem, zelená časť = kupujúci, červená = predávajúci</small></span></label>
      <div class="lbl" style="padding:0 12px">Jedna bublina za</div><div class="tchips" style="grid-template-columns:repeat(4,1fr)">${BUBBLE_GROUPS.filter(([, s]) => !s || s > TF_SEC[S.tf]).map(([n, s]) => `<span data-bg2="${s}" class="${+B.group === s ? 'on' : ''}">${n}</span>`).join('')}</div>
      <div class="lbl" style="padding:0 12px">Iba najväčšie (skryť menších ako percentil)</div>${rng('minPct', 0, 98, '%')}
      <div class="lbl" style="padding:0 12px">Veľkosť bublín</div>${rng('scale', 30, 300, '%')}
      <div class="lbl" style="padding:0 12px">Krytie</div>${rng('opacity', 15, 100, '%')}
      <div class="tchips" style="grid-template-columns:1fr 1fr"><span data-bst="pie" class="${B.style === 'pie' ? 'on' : ''}">◔ Koláč kupujúci/predávajúci</span><span data-bst="delta" class="${B.style === 'delta' ? 'on' : ''}">● Farba podľa delty</span></div>
      <label class="it"><input type="checkbox" data-blab ${B.labels ? 'checked' : ''}><span class="grow">Čísla delty vo veľkých bublinách</span></label>
      <div class="sep"></div><div class="sec">Indikátory a tok</div>
      <div class="it" data-fa="delta"><span class="ic">▮</span><span class="grow">Pridať Deltu (kupujúci − predávajúci)</span></div>
      <div class="it" data-fa="cvd"><span class="ic">〰</span><span class="grow">Pridať kumulatívnu deltu (CVD)</span></div>
      <div class="it" data-fa="tape"><span class="ic">🌊</span><span class="grow">${FLOW.isOpen() ? 'Zavrieť' : 'Otvoriť'} tok obchodov (páska, loty, veľké obchody)</span></div>
      <div class="it" data-fa="help"><span class="ic">❓</span><span class="grow">Čo je objem, delta a tok príkazov?</span></div>`;
    const bind = m => {
      const redraw = () => { save(); bubbles && bubbles.update(); $('#bFlow').classList.toggle('on', B.on || FLOW.isOpen()); };
      $('[data-bon]', m).onchange = e => { B.on = e.target.checked; redraw(); syncAll('bubbles.on'); };
      $('[data-blab]', m).onchange = e => { B.labels = e.target.checked; redraw(); };
      $$('[data-bb]', m).forEach(x => x.oninput = () => { B[x.dataset.bb] = +x.value; x.nextElementSibling.textContent = `${x.value} %`; redraw(); });
      $$('[data-bg2]', m).forEach(x => x.onclick = () => { B.group = +x.dataset.bg2; B.on = true; redraw(); m.innerHTML = html(); bind(m); });
      $$('[data-bst]', m).forEach(x => x.onclick = () => { B.style = x.dataset.bst; B.on = true; redraw(); m.innerHTML = html(); bind(m); });
      $$('[data-fa]', m).forEach(x => x.onclick = () => {
        closeMenu();
        const a = x.dataset.fa;
        if (a === 'tape') { if (FLOW.isOpen()) FLOW.close(); else FLOW.open({ id: S.symbol, ...sym() }); }
        else if (a === 'help') { LIB.open(); LIB.show('tips', 'orderflow'); }
        else addStudy(a);
      });
    };
    openMenu(anchor, html(), bind, { side: side(), cls: 'flow-menu' });
  }
  $('#bFlow').onclick = e => flowMenu(e.currentTarget);

  // v79: the toolbar button „Algoritmy“ (#bAlgos, every chart) – a switch per algorithm, click on the row = its settings
  // ---- 🧩 Funkcie: lines, volume, the strategies of the live ideas, technicals background – one button -----------
  function funcMenu(anchor) {
    const T = S.tint, onIdeas = TL.STRATS.filter(k => (S.ideas.strat[k] || {}).on !== false).length;
    const it = (k, ic, n, sub, on) => `<div class="it fn-it" data-fn2="${k}"><span class="ic">${ic}</span><span class="grow"><b>${n}</b><small>${sub}</small></span><label class="sw-t" title="Zapnúť / vypnúť v tomto grafe"><input type="checkbox" data-fnon="${k}" ${on ? 'checked' : ''}><i></i></label><span class="car-r" title="Nastavenia">›</span></div>`;
    const html = () => `<div class="sec">Algoritmy · klik alebo pravý klik = nastavenia</div>${it('lines', '📐', 'Auto trendové čiary', 'Podpora, rezistencia, úrovne a kanály', S.auto.on)}
      ${it('ob', '▦', 'Order bloky', 'Zóny pri vrcholoch objemu, kam sa cena môže vrátiť', S.ob.on)}
      ${it('heat', '🔥', 'Heatmapa', 'Kde sa najviac obchodovalo, alebo kde čakajú veľké príkazy', S.heat.on)}
      ${it('range', '▭', 'Range a BOS', 'Bočné pásmo – vrch, spodok a prerazenie štruktúry', S.range.on)}
      ${it('fork', '⋔', 'Vidly (pitchfork)', 'Automaticky hore v uptrende, dole v downtrende', S.fork.on)}
      ${it('prob', '🎲', 'Long / short pravdepodobnosť', 'Kam išla cena po 25 najpodobnejších pohyboch · živé', S.prob.on)}
      ${it('pat', '🕯', 'Sviečkové signály', 'Nájde typy sviečok (kladivo, pohltenie…) a označí BUY / SELL · klik na značku = čo to je', S.pat.on)}
      ${it('vwap', '🧲', 'VWAP alarm', 'Dotyk VWAP po dlhom čase (zlato) · spoločný pre všetky grafy', VW.cfg().on)}
      <div class="sep"></div><div class="it" data-fnall><span class="ic">🔁</span><span class="grow"><b>Tieto algoritmy na všetky grafy</b><br><small>čiary, order bloky, heatmapa, range, vidly, long / short a sviečkové signály – každý graf vo všetkých plochách</small></span></div>
`;
    const bind = m => {
      const fa = $('[data-fnall]', m); if (fa) fa.onclick = () => { closeMenu(); applyAll('func', { auto: S.auto, bubbles: S.bubbles, range: S.range, ob: S.ob, heat: S.heat, prob: S.prob, pat: S.pat, fork: S.fork, ideas: S.ideas, tint: S.tint }); };
      $$('[data-fnon]', m).forEach(x => x.onchange = () => {
        const k = x.dataset.fnon, v = x.checked;
        if (k === 'lines') toggleAuto(v);
        else if (k === 'vwap') { VW.set({ on: v }); if (!EMBED) vwapAlarm(); toast(v ? '🧲 VWAP alarm zapnutý' : 'VWAP alarm vypnutý'); }
        else if (k === 'prob') { S.prob.on = v; save(); probTick(); }
        else if (k === 'pat') { S.pat.on = v; save(); patRun(); }
        else { S[k].on = v; save(); stKey = ''; computeStruct(); structLayer && structLayer.update(); if (k === 'ob' && v && !obShown()) toast('▦ Na tomto grafe teraz nie je žiadny platný order blok'); }
      });
      $$('[data-fn2]', m).forEach(x => x.onclick = x.oncontextmenu = e => {       // click or right click = settings
        if (e.type === 'contextmenu') { e.preventDefault(); e.stopPropagation(); } else if (e.target.closest('.sw-t')) return;
        closeMenu();
        const k = x.dataset.fn2;
        if (k === 'lines') autoMenu(anchor); else if (k === 'volume') flowMenu(anchor); else if (k === 'range' || k === 'fork' || k === 'ob' || k === 'heat') structMenu(anchor, k); else if (k === 'vwap') vwapMenu(anchor); else if (k === 'prob') probMenu(anchor); else if (k === 'pat') patMenu(anchor); else strategiesDialog();
      });
      $$('[data-tn]', m).forEach(x => x[x.type === 'range' ? 'oninput' : 'onchange'] = () => {
        const k = x.dataset.tn; T[k] = x.type === 'checkbox' ? x.checked : +x.value;
        if (x.type === 'range') x.nextElementSibling.textContent = x.value + ' %';
        save(); if (k === 'on') buildChart(); applyTint(true); if (x.type === 'checkbox') syncAll('tint.' + k);
      });
    };
    openMenu(anchor, html(), bind, { side: side(), cls: 'func-menu' });
  }
  $('#bFunc').onclick = $('#bAlgos').onclick = e => funcMenu(e.currentTarget);
  { const kit = $('#bKit');
    if (kit) kit.onclick = () => openMenu(kit, `<div class="sec">Nástroje</div>
      <div class="it" data-kit="rp"><span class="ic">⏯</span><span class="grow"><b>Replay</b><br><small>zastaviť trh, skryť budúcnosť · Alt+R</small></span></div>
      <div class="it" data-kit="fn"><span class="ic">🧩</span><span class="grow"><b>Algoritmy</b><br><small>auto čiary, order bloky, range a BOS, vidly</small></span></div>
      <div class="it" data-kit="lib"><span class="ic">📚</span><span class="grow"><b>Knižnica</b><br><small>formácie, stratégie, tipy</small></span></div>`, m => {
        $$('[data-kit]', m).forEach(x => x.onclick = () => { const k = x.dataset.kit; closeMenu();
          setTimeout(() => { if (k === 'rp') $('#bReplay').onclick({ currentTarget: kit }); else if (k === 'fn') funcMenu(kit); else $('#bLib').onclick(); }, 0); });
      }); }

  // ---- 🎲 long / short probability (v98): counted in prob.js (one worker per page, small charts ask the main page) -------------
  // A new closed candle = new number + track record on this chart; the running candle is looked at every 15 s.
  const PB = window.NX_prob || (() => {
    let w = null, id = 0; const wait = new Map();
    return { ask(q, cb) {
      try { if (EMBED && parent.NX_prob) return parent.NX_prob.ask(q, cb); } catch (e) {}
      if (!w) {
        w = new Worker('static/prob.js' + ((($('script[src*="app.js"]') || {}).src || '').match(/\?v=\d+/) || [''])[0]);
        w.onmessage = e => { const f = wait.get(e.data.id); wait.delete(e.data.id); try { if (f) f(e.data.r, e.data.err); } catch (x) {} };
        w.onerror = () => { for (const f of wait.values()) try { f(null, 'worker'); } catch (x) {} wait.clear(); w = null; };
      }
      wait.set(++id, cb); w.postMessage({ id, q });
    } };
  })();
  if (!EMBED) window.NX_prob = PB;
  let pbR = null, pbKey = '', pbLive = null, pbAt = 0, pbBusy = false, pbNo = 0;
  const pbDir = p => { const th = S.prob.th; return p * 100 >= th ? 1 : (1 - p) * 100 >= th ? -1 : 0; };
  // how often it was right on this chart when it was at least this sure
  const pbRec = th => { const a = ((pbR || {}).rec || []).filter(([p]) => Math.max(p, 100 - p) >= th), ok = a.filter(([p, w]) => (p > 50) === (w > 0)).length; return { n: a.length, pct: a.length ? Math.round(100 * ok / a.length) : 0 }; };
  function probTick() {
    const P = S.prob;
    if (!P.on) { pbR = null; pbKey = ''; return paintProb(); }
    if (loadedKey !== `${S.symbol}|${S.tf}`) { pbR = null; return paintProb(); }      // still loading: no number of the previous chart
    const all = src(), n = view.mode === 'live' && !view.replay ? all.length - 1 : all.length;
    if (n < 300) { pbR = { none: 'málo sviečok' }; pbKey = ''; return paintProb(); }
    const fresh = !pbKey.startsWith(loadedKey + '|'), small = TF_SEC[S.tf] < 60, key = `${loadedKey}|${all[n - 1].time}`, chartKey = loadedKey;
    const pack = (to, len) => { const { t, o, h, l, c, v, bv } = toD(all.slice(Math.max(0, to - len), to)); return { t, o, h, l, c, v, bv }; };
    const q = { symbol: S.symbol, tf: S.tf, sec: TF_SEC[S.tf] };
    if (fresh || (key !== pbKey && !pbBusy && (!small || Date.now() - pbAt > 15000))) {      // candles under 1m: every 15 s, not with every candle
      if (fresh) pbR = null;
      const no = ++pbNo; pbKey = key; pbLive = null; pbAt = Date.now(); pbBusy = true; paintProb();
      PB.ask({ ...q, D: pack(n, small ? 3000 : 1200) }, (r, err) => { if (no !== pbNo) return; pbBusy = false; if (chartKey !== loadedKey) return; if (err) { console.warn('prob', chartKey, err); setTimeout(() => { if (pbKey === key) { pbKey = ''; probTick(); } }, 10000); }      // e.g. the server did not answer: try again
        pbR = err || !r ? { none: 'skúšam znova…' } : r.few !== undefined ? { none: 'málo uložených pohybov' } : r; paintProb(); });
    } else if (P.live && !small && pbR && pbR.rec && n < all.length && !pbBusy && Date.now() - pbAt > 15000) {
      const no = ++pbNo; pbAt = Date.now(); pbBusy = true;
      PB.ask({ ...q, live: true, D: pack(all.length, 600) }, r => { if (no !== pbNo) return; pbBusy = false; if (key === pbKey && r) { pbLive = r.live; paintProb(); } });
    }
  }
  // v103: from 63 % the side it points to is green (up) or red (down); below that both stay plain
  const PB_KEEP = 70;                                                                           // a clicked candle keeps its label only above this, the rest goes away after 5 s (v108)
  const PB_HI = 63, pbHtml = up => `<span class="${up >= PB_HI ? 'pb-up' : ''}">▲ ${up} %</span><span class="${100 - up >= PB_HI ? 'pb-dn' : ''}">▼ ${100 - up} %</span>`;
  function paintProb() {
    const P = S.prob; let b = $('#probBox');
    if (!P.on || hideL.auto) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('div'); b.id = 'probBox'; b.className = 'no-chart'; $('#chartWrap').appendChild(b);
      let d = null;
      b.onpointerdown = e => { if (e.button !== 0) return; const r = b.getBoundingClientRect(); d = { x: e.clientX, y: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, on: false }; b.setPointerCapture(e.pointerId); };
      b.onpointermove = e => {
        if (!d || (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5)) return; d.on = true;
        const W = $('#chartWrap').getBoundingClientRect(), r = b.getBoundingClientRect();
        S.prob.x = +(100 * clampN(0, e.clientX - d.ox - W.left, W.width - r.width) / W.width).toFixed(2); S.prob.y = +(100 * clampN(0, e.clientY - d.oy - W.top, W.height - r.height) / W.height).toFixed(2); placeProb();
      };
      b.onpointerup = e => { const q = d; d = null; if (!q) return; if (q.on) save(); else { const ev = { clientX: e.clientX, clientY: e.clientY }; setTimeout(() => probInfo(ev), 0); } };
      b.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); probMenu(ptAnchor(e)); };
    }
    const r = pbR;
    // v102: the user wants only the two percentages, no verdict and no colours; everything else is in the details (click)
    if (!r || !r.rec) b.innerHTML = r && r.none ? `<span class="pb-n">${esc(r.none)}</span>` : '<span>▲ …</span><span>▼ …</span>';
    else { const up = Math.round(100 * r.p); b.innerHTML = pbHtml(up); }
    b.title = 'Podiel podobných pohybov z minulosti, ktoré išli hore / dole. Klik = podrobnosti, ťahanie = presun, pravý klik = nastavenia';
    b.style.zoom = P.size === 100 ? '' : P.size / 100; placeProb();
  }
  function placeProb() { const b = $('#probBox'), P = S.prob, z = P.size / 100; if (!b) return; const W = $('#chartWrap').getBoundingClientRect(); if (P.x == null) { b.style.left = ''; b.style.top = ''; } else { b.style.left = P.x / 100 * W.width / z + 'px'; b.style.top = P.y / 100 * W.height / z + 'px'; } b.classList.toggle('pb-def', P.x == null); }
  window.addEventListener('resize', () => placeProb());
  // ---- 🎲 on a past candle (v104): a left click on a candle shows the percentage of that moment (counted only from what was
  // known when it closed) and which way the price really went first; a click on the same candle or on its label takes it away.
  let pbMarks = [], probLayer = null, pbRects = [];                                             // not saved; only for the open market + timeframe
  function probMark(i) {
    const all = src(), last = view.mode === 'live' && !view.replay ? all.length - 1 : all.length, t = all[i].time, key = loadedKey;
    const had = pbMarks.findIndex(m => m.key === key && m.t === t); if (had >= 0) { pbMarks.splice(had, 1); return probLayer && probLayer.update(); }
    if (i >= last) return toast('Táto sviečka ešte beží – jej číslo je v rámčeku');
    if (i < 250) return toast('Pred touto sviečkou je málo histórie – posuň graf viac dozadu, nech sa načíta');
    const m = { key, t, r: null }; pbMarks = pbMarks.filter(x => x.key === key).slice(-29); pbMarks.push(m); probLayer && probLayer.update();
    const end = Math.min(last, i + 1 + LAB_H), small = TF_SEC[S.tf] < 60, { t: T, o, h, l, c, v, bv } = toD(all.slice(Math.max(0, i + 1 - (small ? 3000 : 1200)), end));
    PB.ask({ symbol: S.symbol, tf: S.tf, sec: TF_SEC[S.tf], after: end - i - 1, D: { t: T, o, h, l, c, v, bv } }, (r, err) => { m.r = err || !r ? { none: 'nepodarilo sa vypočítať' } : r.few !== undefined ? { none: 'málo histórie' } : r; probLayer && probLayer.update();
      const up = m.r.none ? 50 : Math.round(100 * m.r.p); if (Math.max(up, 100 - up) <= PB_KEEP) setTimeout(() => { pbMarks = pbMarks.filter(x => x !== m); probLayer && probLayer.update(); }, 5000); });
  }
  window.NX_probMarks = () => pbMarks.filter(m => m.key === loadedKey).map(m => ({ t: m.t, r: m.r }));
  const LAB_H = 20;                                                                             // the same 20 candles as H in lab-core.js
  class ProbLayer {
    attached(p) { this.p = p; } detached() { this.p = null; }
    update() { if (this.p) this.p.requestUpdate(); }
    updateAllViews() {}
    paneViews() { return [{ zOrder: () => 'top', renderer: () => ({ draw: t => this.draw(t) }) }]; }
    draw(target) {
      pbRects = []; if (!this.p || !S.prob.on || hideL.auto) return;
      const list = pbMarks.filter(m => m.key === loadedKey), ts = this.p.chart.timeScale(), se = this.p.series; if (!list.length) return;
      target.useMediaCoordinateSpace(({ context: ctx, mediaSize: sz }) => {
        for (const m of list) {
          const i = disp.findIndex(b => b.time === m.t), x = i < 0 ? null : ts.logicalToCoordinate(i), yh = i < 0 ? null : se.priceToCoordinate(disp[i].high), yl = i < 0 ? null : se.priceToCoordinate(disp[i].low);
          if (x === null || yh === null || yl === null || x < -80 || x > sz.width + 80) continue;
          const r = m.r, up = r && !r.none ? Math.round(100 * r.p) : null, dir = up === null ? 0 : up >= PB_HI ? 1 : 100 - up >= PB_HI ? -1 : 0, font = fontCss(S.look.font);
          const a = r && r.none ? [[r.none, '#9598a1']] : up === null ? [['▲ …   ▼ …', '#d1d4dc']] : [[`▲ ${up} %`, dir > 0 ? '#22c55e' : '#d1d4dc'], [`▼ ${100 - up} %`, dir < 0 ? '#f23645' : '#d1d4dc']];
          const b = up === null ? '' : r.w === 1 || r.w === -1 ? `potom ${r.w > 0 ? 'hore' : 'dole'}${dir ? (dir === r.w ? ' ✓' : ' ✗') : ''}` : r.w === 9 ? 'potom oboje naraz' : r.done ? 'potom ani hore, ani dole' : 'ešte sa nerozhodlo';
          ctx.font = '700 12px ' + font; const ws = a.map(q => ctx.measureText(q[0]).width), w1 = ws.reduce((s, q) => s + q, 0) + 10 * (a.length - 1);
          ctx.font = '11px ' + font; const w = Math.max(w1, b ? ctx.measureText(b).width : 0) + 16, h = b ? 36 : 22;
          const above = yh - 26 - h > 0, y = above ? yh - 26 - h : Math.min(sz.height - h - 2, yl + 26), bx = Math.max(2, Math.min(sz.width - w - 2, x - w / 2));
          ctx.strokeStyle = 'rgba(209,212,220,.55)'; ctx.lineWidth = 1; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(x, above ? y + h : y); ctx.lineTo(x, above ? yh - 2 : yl + 2); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(18,21,30,.92)'; ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.roundRect(bx, y, w, h, 6); ctx.fill(); ctx.stroke();
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = '700 12px ' + font; let cx = bx + (w - w1) / 2; a.forEach((q, k) => { ctx.fillStyle = q[1]; ctx.fillText(q[0], cx, y + 11); cx += ws[k] + 10; });
          if (b) { ctx.font = '11px ' + font; ctx.fillStyle = b.endsWith('✓') ? '#22c55e' : b.endsWith('✗') ? '#f23645' : '#9598a1'; ctx.textAlign = 'center'; ctx.fillText(b, bx + w / 2, y + 26); }
          pbRects.push({ m, x: bx, y, w, h });
        }
      });
    }
  }
  {
    let p = null;                                                                               // a plain left click only: not a drag, drawing, replay start or closing a menu
    el.addEventListener('pointerdown', e => { p = e.button === 0 && (S.prob.on || S.pat.on) && chart && !draw.mode && !replayPick && !(mark && mark.picking) && !UI.menu() && !e.target.closest('.no-chart') ? [e.clientX, e.clientY] : null; }, true);
    el.addEventListener('click', e => {
      const q = p; p = null; if (!q || !chart || !main || Math.hypot(e.clientX - q[0], e.clientY - q[1]) > 4 || draw.mode || draw.selected) return;
      const b = el.getBoundingClientRect(), x = e.clientX - b.left, yAll = e.clientY - b.top; if (x > chart.paneSize(mainIdx).width) return;
      const pa = chart.panes(); let top = 0; for (let k = 0; k < mainIdx; k++) top += pa[k].getHeight() + 1; const y = yAll - top; if (y < 0 || y > pa[mainIdx].getHeight()) return;
      const pr = S.pat.on && patRects.find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h); if (pr) { const at = { clientX: e.clientX, clientY: e.clientY }; setTimeout(() => patInfo(at, pr.i), 0); return; }
      if (!S.prob.on) return;
      const hitR = pbRects.find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h); if (hitR) { pbMarks = pbMarks.filter(m => m !== hitR.m); return probLayer && probLayer.update(); }
      const bar = disp[Math.round(chart.timeScale().coordinateToLogical(x))]; if (!bar || loadedKey !== `${S.symbol}|${S.tf}`) return;
      const yh = main.priceToCoordinate(bar.high), yl = main.priceToCoordinate(bar.low); if (yh === null || yl === null || y < yh - 8 || y > yl + 8) return;      // on the candle itself
      const i = src().findIndex(c => c.time === bar.time); if (i >= 0) probMark(i);
    });
  }
  function probInfo(ev) {
    const r = pbR, P = S.prob; if (!r || !r.rec) return probMenu(ptAnchor(ev));
    const dir = pbDir(r.p), a = r.atr, t = pbRec(P.th), t0 = pbRec(50), up = Math.round(100 * r.p);
    ctxMenu(ev, `<div class="sec">🎲 Long / short · ${esc(sym().name || S.symbol)} ${S.tf}</div><div class="pb-info">
      <p><b>${up} %</b> z ${r.n} najpodobnejších pohybov v minulosti išlo najprv hore, <b>${100 - up} %</b> dole (o 1 ATR = ${fmt(a)}). Sviečka ${esc(fmtTime(r.t))}, podobnosť ${r.sim} %.${P.live && pbLive !== null ? ` Podľa bežiacej sviečky teraz ▲ ${Math.round(100 * pbLive)} %.` : ''}</p>
      ${dir ? `<p>${dir > 0 ? '▲ Long' : '▼ Short'}: vstup <b>${fmt(r.price)}</b> · SL <b>${fmt(r.price - dir * a)}</b> · TP <b>${fmt(r.price + dir * r.tp * a)}</b></p>` : `<p>Smer ukazujem až od ${P.th} %. Teraz nie je výhoda na žiadnu stranu.</p>`}
      <p><b>Ako sa to darilo na tomto grafe:</b><br>od ${P.th} %: ${t.n ? `trafené ${t.pct} % z ${t.n} prípadov` : 'žiadny prípad'}<br>všetky odhady: ${t0.n ? `${t0.pct} % z ${t0.n}` : '–'}</p>
      <p class="muted">50 % = hod mincou. V teste na 6 trhoch (5m až 4h) bolo od 70 % trafených asi 56 %, pod 70 % iba asi 50 %. Je to pomôcka, nie istota.${TF_SEC[S.tf] < 60 ? ' Sekundové sviečky v tom teste neboli: porovnávajú sa s pohybmi z 1m a s týmto grafom.' : ''}</p>
      <p class="muted">${r.near.map(x => `${x.up ? '▲' : '▼'} ${esc(x.symbol)} ${esc(fmtTime(x.t0))} · ${x.sim} %`).join('<br>')}</p></div>
      ${item('cfg', '⚙', 'Nastavenia…')}${item('off', '🙈', 'Vypnúť')}`, m => bindItems(m, { cfg: () => probMenu(ptAnchor(ev)), off: () => { S.prob.on = false; save(); probTick(); } }));
  }
  function probMenu(anchor) {
    const html = () => { const P = S.prob; return `${algBack()}<div class="sec">🎲 Long / short pravdepodobnosť</div>
      <label class="it"><input type="checkbox" data-pb="on" ${P.on ? 'checked' : ''}><span class="grow">Zobraziť v tomto grafe</span></label>
      <label class="it"><input type="checkbox" data-pb="live" ${P.live ? 'checked' : ''}><span class="grow">Aj bežiaca sviečka (v podrobnostiach)<br><small>každých 15 sekúnd; hlavné číslo je z poslednej uzavretej. Pri sekundových sviečkach sa celé číslo počíta každých 15 sekúnd.</small></span></label>
      <div class="it" style="cursor:default"><span class="grow">Ukázať smer od (v podrobnostiach)</span><select data-pb="th">${opts([60, 65, 70, 75, 80].map(v => [v + ' %', v]), P.th)}</select></div>
      <div class="it" style="cursor:default"><span class="grow">Veľkosť</span><span class="op" style="width:170px"><input type="range" min="70" max="250" step="10" data-pb="size" value="${P.size}"><b>${P.size} %</b></span></div>
      <div class="muted" style="font-size:11px;padding:4px 12px;max-width:330px">🖱 Ľavý klik na sviečku ukáže, aké percento bolo vtedy a kam cena naozaj išla. Druhý klik ho zmaže.</div>${item('clr', '🧹', 'Zmazať percentá zo sviečok')}${item('pos', '↺', 'Pôvodné miesto')}<div class="muted" style="font-size:11px;padding:4px 12px;max-width:330px">Porovná všetky indikátory s minulosťou a nájde 25 najpodobnejších pohybov. V teste mali zmysel až odhady od 70 %.</div>${algFoot('prob')}`; };
    const bind = m => {
      const after = () => { save(); probTick(); paintProb(); m.innerHTML = html(); bind(m); };
      algBind(m, anchor, 'prob', after);
      $$('[data-pb]', m).forEach(x => x[x.type === 'range' ? 'oninput' : 'onchange'] = () => { const k = x.dataset.pb; S.prob[k] = x.type === 'checkbox' ? x.checked : +x.value; if (k === 'size') x.nextElementSibling.textContent = x.value + ' %'; if (k === 'live') pbLive = null; save(); probTick(); paintProb(); });
      const clr = $('[data-c=clr]', m); if (clr) clr.onclick = () => { pbMarks = []; probLayer && probLayer.update(); closeMenu(); };
      $('[data-c=pos]', m).onclick = () => { S.prob.x = S.prob.y = null; save(); placeProb(); };
    };
    openMenu(anchor, html(), bind, { side: side(), cls: 'func-menu' });
  }

  // ---- 🕯 candle signals (v107): the candle types of studies.js (PATTERNS) with the words of the library, as B / S marks ----------
  // Only closed candles. One mark per candle: the type the library rates highest. The track record is the one of 🎲: from the close
  // of the signal, did price go 1 ATR its way first (within 20 candles)?
  const PAT_INFO = Object.fromEntries(LIB.CANDLES.filter(x => x.pat && KS.PATTERNS[x.pat]).map(x => [x.pat, x]));
  let patR = { key: '', hits: new Map(), stat: {}, res: [] }, patLayer = null, patRects = [];
  function patRun() {
    const P = S.pat, n = closedCount();
    if (!P.on || !D || n < 30) { patR = { key: '', hits: new Map(), stat: {}, res: [] }; return patLayer && patLayer.update(); }
    const key = [loadedKey, S.type, n, disp[0].time, disp[n - 1].time, P.rel, P.trend, P.buy, P.sell, P.neutral, JSON.stringify(P.off)].join('|');
    if (key === patR.key) return;
    const atr = new Float64Array(n), res = new Int8Array(n); let a = 0;
    for (let i = 0; i < n; i++) { const tr = i ? Math.max(D.h[i] - D.l[i], Math.abs(D.h[i] - D.c[i - 1]), Math.abs(D.l[i] - D.c[i - 1])) : D.h[i] - D.l[i]; a = i < 14 ? (a * i + tr) / (i + 1) : (a * 13 + tr) / 14; atr[i] = a; }
    // 1 / -1 = which side came first, 9 = both in one candle, 0 = neither yet
    for (let i = 14; i < n; i++) { let w = 0; for (let k = i + 1; k < n && k <= i + LAB_H && !w; k++) { const u = D.h[k] >= D.c[i] + atr[i], d = D.l[k] <= D.c[i] - atr[i]; w = u && d ? 9 : u ? 1 : d ? -1 : 0; } res[i] = w; }
    const hits = new Map(), stat = {};
    for (const [k, L] of Object.entries(PAT_INFO)) {
      const [, dir, fn] = KS.PATTERNS[k], st = stat[k] = { n: 0, ok: 0, all: 0 };
      for (let i = 14; i < n; i++) {
        if (!fn(D, i)) continue;
        const j = i - L.n; if (P.trend && L.ctx && !(j >= 5 && (L.ctx === 'down' ? D.c[j] < D.c[j - 5] : D.c[j] > D.c[j - 5]))) continue;
        st.all++; if (dir && Math.abs(res[i]) === 1) { st.n++; if (res[i] === dir) st.ok++; }
        if (P.off[k] || (dir ? L.rel < P.rel : !P.neutral) || (dir > 0 && !P.buy) || (dir < 0 && !P.sell)) continue;
        const h = hits.get(i); if (h) h.push(k); else hits.set(i, [k]);
      }
    }
    const w = k => (KS.PATTERNS[k][1] ? 10 : 0) + PAT_INFO[k].rel + PAT_INFO[k].n / 10;
    for (const l of hits.values()) l.sort((x, y) => w(y) - w(x));
    patR = { key, hits, stat, res }; patLayer && patLayer.update();
  }
  window.NX_patRects = () => { const b = el.getBoundingClientRect(), pa = chart.panes(); let top = 0; for (let k = 0; k < mainIdx; k++) top += pa[k].getHeight() + 1; return S.pat.on ? patRects.map(r => ({ x: b.left + r.x + r.w / 2, y: b.top + top + r.y + r.h / 2, d: KS.PATTERNS[patR.hits.get(r.i)[0]][1] })) : []; };
  class PatLayer {
    attached(p) { this.p = p; } detached() { this.p = null; }
    update() { if (this.p) this.p.requestUpdate(); }
    updateAllViews() {}
    paneViews() { return [{ zOrder: () => 'top', renderer: () => ({ draw: t => this.draw(t) }) }]; }
    draw(target) {
      patRects = []; const P = S.pat; if (!this.p || !P.on || hideL.auto || !patR.hits.size) return;
      const ts = this.p.chart.timeScale(), se = this.p.series, vr = ts.getVisibleLogicalRange(); if (!vr) return;
      const ideas = S.ideas.on && S.ideas.markers && !hideL.ideas ? new Set((S.ideas.history ? tlIdeas : tlIdeas.slice(-1)).map(x => x.time)) : new Set(), z = P.size / 100, r = 8 * z;
      target.useMediaCoordinateSpace(({ context: ctx }) => {
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; let lastB = Infinity, lastS = Infinity;      // newest first; marks that would cover each other are left out until you zoom in
        for (let i = Math.min(closedCount() - 1, Math.ceil(vr.to)); i >= Math.max(0, Math.floor(vr.from)); i--) {
          const l = patR.hits.get(i), b = disp[i]; if (!l || !b) continue;
          const dir = KS.PATTERNS[l[0]][1], x = ts.logicalToCoordinate(i), y0 = se.priceToCoordinate(dir > 0 ? b.low : b.high); if (x === null || y0 === null) continue;
          if (dir > 0 ? lastB - x < 2 * r + 1 : lastS - x < 2 * r + 1) continue; if (dir > 0) lastB = x; else lastS = x;
          const y = y0 + (dir > 0 ? 1 : -1) * (r + 6 + (ideas.has(b.time) ? 30 : 0));
          ctx.fillStyle = dir > 0 ? '#16a34a' : dir < 0 ? '#dc2626' : '#6b7280'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.round(10 * z)}px ${fontCss(S.look.font)}`; ctx.fillText(dir > 0 ? 'B' : dir < 0 ? 'S' : '•', x, y + 0.5);
          if (P.names) { ctx.font = `${Math.round(10 * z)}px ${fontCss(S.look.font)}`; ctx.fillStyle = dir > 0 ? '#22c55e' : dir < 0 ? '#f87171' : '#9598a1'; ctx.fillText(PAT_INFO[l[0]].name.split(' (')[0], x, y + (dir > 0 ? 1 : -1) * (r + 8 * z)); }
          patRects.push({ i, x: x - r - 2, y: y - r - 2, w: 2 * r + 4, h: 2 * r + 4 });
        }
      });
    }
  }
  const patPct = st => (st && st.n >= 10 ? `${Math.round(100 * st.ok / st.n)} % z ${st.n}` : `málo prípadov (${st ? st.n : 0})`);
  const patSide = dir => (dir > 0 ? '<b style="color:#22c55e">▲ BUY signál</b>' : dir < 0 ? '<b style="color:#f23645">▼ SELL signál</b>' : '<b>● bez smeru</b>');
  function patInfo(ev, i) {
    const l = patR.hits.get(i), b = disp[i]; if (!l || !b) return;
    const k = l[0], L = PAT_INFO[k], dir = KS.PATTERNS[k][1], w = patR.res[i];
    const then = w === 1 || w === -1 ? `potom išla cena najprv <b>${w > 0 ? 'hore' : 'dole'}</b>${dir ? (w === dir ? ' ✓' : ' ✗') : ''}` : w === 9 ? 'potom išla hore aj dole v jednej sviečke' : i + LAB_H >= closedCount() ? 'ešte sa nerozhodlo' : 'potom ani hore, ani dole';
    ctxMenu(ev, `<div class="sec">🕯 ${esc(L.name)} <small class="muted">${esc(L.en)}</small></div><div class="pb-info">
      <p>${patSide(dir)} · ${esc(fmtTime(b.time))}</p><p>${esc(L.desc)}</p>
      <p><b>Tu:</b> ${then}.${dir ? `<br><b>Tento typ na tomto grafe:</b> ${patR.stat[k].n >= 10 ? 'vyšiel ' : ''}${patPct(patR.stat[k])}.` : ''}</p>
      ${l.length > 1 ? `<p><b>Na tej istej sviečke aj:</b> ${l.slice(1).map(q => `${esc(PAT_INFO[q].name)} (${KS.PATTERNS[q][1] > 0 ? 'BUY' : KS.PATTERNS[q][1] < 0 ? 'SELL' : 'bez smeru'})`).join(', ')}</p>` : ''}
      <p class="muted">Vyšiel = cena prešla 1 ATR v smere signálu skôr ako 1 ATR proti nemu. 50 % = hod mincou; v teste na 6 trhoch to bolo pri všetkých typoch spolu asi 49 %. Samotná sviečka teda nie je dôvod na obchod.</p></div>
      ${item('lib', '📚', 'Viac v Knižnici')}${item('hide', '🙈', 'Tento typ neukazovať')}${item('cfg', '⚙', 'Nastavenia…')}`, m => bindItems(m, {
        lib: () => { LIB.open(); LIB.show('candles', L.id); }, hide: () => { S.pat.off[k] = true; save(); patRun(); toast(`🕯 ${L.name} – skryté, vrátiš v nastaveniach`); }, cfg: () => patMenu(ptAnchor(ev)) }));
  }
  function patMenu(anchor) {
    const cb = (k, t, sub) => `<label class="it"><input type="checkbox" data-pt="${k}" ${S.pat[k] ? 'checked' : ''}><span class="grow">${t}${sub ? `<br><small>${sub}</small>` : ''}</span></label>`;
    const html = () => { const P = S.pat; return `${algBack()}<div class="sec">🕯 Sviečkové signály</div>
      ${cb('on', 'Zobraziť v tomto grafe')}${cb('buy', '▲ BUY signály (B pod sviečkou)')}${cb('sell', '▼ SELL signály (S nad sviečkou)')}${cb('neutral', '● Aj sviečky bez smeru', 'doji, vlček')}
      ${cb('trend', 'Iba po správnom trende', 'napr. kladivo len po poklese')}${cb('names', 'Názov pri značke')}
      <div class="it" style="cursor:default"><span class="grow">Sila podľa učebnice</span><select data-pt="rel">${opts([['všetky', 1], ['stredné a silné', 2], ['iba silné', 3]], P.rel)}</select></div>
      <div class="it" style="cursor:default"><span class="grow">Veľkosť</span><span class="op" style="width:170px"><input type="range" min="60" max="200" step="10" data-pt="size" value="${P.size}"><b>${P.size} %</b></span></div>
      <div class="sec">Typy sviečok · ako vyšli na tomto grafe</div>${Object.entries(PAT_INFO).map(([k, L]) => { const dir = KS.PATTERNS[k][1]; return `<label class="it" title="${esc(L.desc)}"><input type="checkbox" data-ptk="${k}" ${P.off[k] ? '' : 'checked'}><span class="grow"><span style="color:${dir > 0 ? '#22c55e' : dir < 0 ? '#f23645' : '#9598a1'}">${dir > 0 ? '▲' : dir < 0 ? '▼' : '●'}</span> ${esc(L.name)}</span><small class="muted">${!P.on ? '' : dir ? patPct(patR.stat[k]) : (patR.stat[k] || { all: 0 }).all + '×'}</small></label>`; }).join('')}
      <div class="muted" style="font-size:11px;padding:4px 12px;max-width:330px">50 % = hod mincou. Klik na B / S v grafe ukáže, čo je to za sviečku a čo bolo potom.</div>${algFoot('pat')}`; };
    const bind = m => {
      const after = () => { save(); patRun(); patLayer && patLayer.update(); m.innerHTML = html(); bind(m); };
      algBind(m, anchor, 'pat', after);
      $$('[data-pt]', m).forEach(x => { if (x.type === 'range') x.oninput = () => { S.pat.size = +x.value; x.nextElementSibling.textContent = x.value + ' %'; save(); patLayer && patLayer.update(); }; else x.onchange = () => { S.pat[x.dataset.pt] = x.type === 'checkbox' ? x.checked : +x.value; const y = m.scrollTop; after(); m.scrollTop = y; }; });
      $$('[data-ptk]', m).forEach(x => x.onchange = () => { if (x.checked) delete S.pat.off[x.dataset.ptk]; else S.pat.off[x.dataset.ptk] = true; save(); patRun(); });
    };
    openMenu(anchor, html(), bind, { side: side(), cls: 'func-menu' });
  }

  // ---- structure: ranges with BOS and pitchforks (struct.js), one chart layer -----------------------------------
  let stR = null, stKey = '', structLayer = null;
  function computeStruct() {
    const R = S.range, F = S.fork, n = closedCount();
    if (!(R.on || F.on || S.ob.on) || !D || n < 40) { stR = null; stKey = ''; return; }
    const key = [S.symbol, S.tf, S.type, n, disp[0].time, disp[n - 1].time, JSON.stringify(R), JSON.stringify(F), S.ob.on && [S.ob.len, S.ob.mit, S.ob.vol]].join('|');
    if (key === stKey) return;
    stKey = key;
    const Dc = n === D.t.length ? D : sliceD(D, n);
    stR = { obs: S.ob.on ? ST.orderBlocks(Dc, { len: S.ob.len, mit: S.ob.mit, vol: S.ob.vol }) : [], ranges: R.on ? ST.ranges(Dc, { minLen: R.minLen, maxAtr: R.maxAtr, minTests: R.minTests }).filter(r => !R.solid || (r.testsTop >= 3 && r.testsBot >= 3 && r.i1 - r.i0 >= Math.max(25, R.minLen))).slice(-R.count) : [],
            forks: F.on ? ST.forks(Dc, { k: F.k || TL.zigK(S.tf, TF_SEC[S.tf]), count: F.count, type: F.type }) : [] };
  }
  const obLive = b => b.ended === null && !(S.ob.tests && b.tests >= S.ob.tests);
  // the newest blocks that still hold, per side; n = how many there are
  const obShown = () => { const O = S.ob, a = stR ? stR.obs.filter(obLive) : []; return [...a.filter(b => b.dir > 0).slice(-O.bull || a.length), ...a.filter(b => b.dir < 0).slice(-O.bear || a.length)].length; };
  class StructLayer {
    attached(p) { this.p = p; } detached() { this.p = null; }
    update() { if (this.p) this.p.requestUpdate(); }
    updateAllViews() {}
    paneViews() { return [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => drawHeat(t, this.p) }) }, { zOrder: () => 'top', renderer: () => ({ draw: t => heatLabels(t) }) }, { zOrder: () => 'normal', renderer: () => ({ draw: t => this.draw(t) }) }]; }
    draw(target) {
      const hits = this.hits = [];
      if (!this.p || !stR || hideL.auto) return;
      const ts = this.p.chart.timeScale(), se = this.p.series, X = i => ts.logicalToCoordinate(i), Y = p => se.priceToCoordinate(p), R = S.range, F = S.fork;
      target.useMediaCoordinateSpace(({ context: ctx }) => {
        ctx.font = '600 11px ' + fontCss(S.look.font);
        if (S.ob.on) {
          const O = S.ob, live = stR.obs.filter(obLive), pick = (d, k) => (k ? live.filter(b => b.dir === d).slice(-k) : []), gone = O.old ? stR.obs.filter(b => b.ended !== null).slice(-8) : [];
          for (const b of [...gone, ...pick(1, O.bull), ...pick(-1, O.bear)]) {
            const dead = b.ended !== null, x0 = X(b.i), x1 = dead ? X(b.ended) : this.p.chart.timeScale().width(), yt = Y(b.top), yb = Y(b.bot);
            if ([x0, x1, yt, yb].some(v => v === null) || x1 <= x0) continue;
            const col = b.dir > 0 ? O.up : O.down, k = dead ? 0.35 : 1, hh = Math.max(2, yb - yt);
            hits.push({ k: 'ob', x0, x1, y0: yt, y1: yt + hh });
            ctx.fillStyle = rgba(col, O.fill * k); ctx.fillRect(x0, yt, x1 - x0, hh);
            ctx.strokeStyle = rgba(col, 70 * k); ctx.lineWidth = 1; ctx.setLineDash([]);
            const edT = O.top !== false, edB = O.bot !== false;                        // upper / lower line on their own; the sides only with both
            if (edT && edB) ctx.strokeRect(x0 + 0.5, yt + 0.5, x1 - x0, hh);
            else if (edT || edB) { const ye = (edT ? yt : yt + hh) + 0.5; ctx.beginPath(); ctx.moveTo(x0, ye); ctx.lineTo(x1, ye); ctx.stroke(); }
            if (O.avg) { const ym = (yt + yb) / 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x0, ym); ctx.lineTo(x1, ym); ctx.stroke(); ctx.setLineDash([]); }
            if (O.labels && !dead) { ctx.textAlign = 'left'; ctx.fillStyle = rgba(col, 100); ctx.fillText(`OB ${b.dir > 0 ? '▲' : '▼'}${b.tests ? ` ${b.tests}× test` : ''}`, Math.max(4, x0 + 4), b.dir > 0 ? yt + hh + 12 : yt - 4); }
          }
        }
        for (const r of stR.ranges) {
          const to = r.live ? disp.length - 1 + R.ext : r.i1, x0 = X(r.i0), x1 = X(to), yt = Y(r.top), yb = Y(r.bot);
          if ([x0, x1, yt, yb].some(v => v === null)) continue;
          const col = r.brk > 0 ? R.up : r.brk < 0 ? R.down : R.color;
          hits.push({ k: 'range', x0, x1, y0: yt, y1: yb });
          ctx.fillStyle = rgba(col, R.fill); ctx.fillRect(x0, yt, x1 - x0, yb - yt);
          ctx.strokeStyle = rgba(col, 90); ctx.lineWidth = R.width; ctx.setLineDash(r.live ? [6, 4] : []);
          ctx.beginPath(); ctx.moveTo(x0, yt); ctx.lineTo(x1, yt); ctx.moveTo(x0, yb); ctx.lineTo(x1, yb); ctx.stroke();
          if (R.mid) { ctx.setLineDash([2, 4]); ctx.lineWidth = 1; const ym = Y((r.top + r.bot) / 2); ctx.beginPath(); ctx.moveTo(x0, ym); ctx.lineTo(x1, ym); ctx.stroke(); }
          ctx.setLineDash([]);
          ctx.fillStyle = rgba(col, 100); ctx.textAlign = 'left';
          ctx.fillText(`Range ${fmt(r.top)}`, x0 + 3, yt - 4); ctx.fillText(`${fmt(r.bot)}`, x0 + 3, yb + 12);
          if (r.brk && R.bos) {
            const xb = X(r.i1), yl = r.brk > 0 ? yt : yb;
            if (xb !== null) { ctx.textAlign = 'center'; ctx.fillStyle = r.brk > 0 ? rgba(R.up, 100) : rgba(R.down, 100);
              const lab = `BOS ${r.brk > 0 ? '▲' : '▼'}`, w = ctx.measureText(lab).width + 10, yy = yl + (r.brk > 0 ? -22 : 8);
              ctx.fillRect(xb - w / 2, yy, w, 15); ctx.fillStyle = '#fff'; ctx.fillText(lab, xb, yy + 11); }
          } else if (r.live) { ctx.textAlign = 'right'; ctx.fillStyle = rgba(col, 100); ctx.fillText(`čaká na BOS (${r.testsTop}× hore · ${r.testsBot}× dole)`, x1 - 4, yt - 4); }
        }
        for (const f of stR.forks) {
          const to = disp.length - 1 + F.ext, col = f.dir > 0 ? F.up : F.down;
          const line = (i0, p0, dash, w) => { const x0 = X(i0), y0 = Y(p0), x1 = X(to), y1 = Y(p0 + f.slope * (to - i0)); if ([x0, y0, x1, y1].some(v => v === null)) return null;
            ctx.setLineDash(dash); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); hits.push({ k: 'fork', seg: [x0, y0, x1, y1] }); return [x0, y0, x1, y1]; };
          // tines through P1 and P2, the median from the origin; light fill between the tines
          const a = [f.p1.idx, f.p1.price], b = [f.p2.idx, f.p2.price];
          const pa = [X(a[0]), Y(a[1]), X(to), Y(a[1] + f.slope * (to - a[0]))], pb = [X(b[0]), Y(b[1]), X(to), Y(b[1] + f.slope * (to - b[0]))];
          if (F.fill && ![...pa, ...pb].some(v => v === null)) { ctx.fillStyle = rgba(col, F.fill); ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pa[2], pa[3]); ctx.lineTo(pb[2], pb[3]); ctx.lineTo(pb[0], pb[1]); ctx.closePath(); ctx.fill(); }
          ctx.strokeStyle = rgba(col, 95);
          line(f.o.i, f.o.p, [], F.width + 0.5);
          line(a[0], a[1], [], F.width); line(b[0], b[1], [], F.width);
          if (F.half) { ctx.strokeStyle = rgba(col, 55); const m1 = [(a[0] + f.mid.i) / 2, (a[1] + f.mid.p) / 2], m2 = [(b[0] + f.mid.i) / 2, (b[1] + f.mid.p) / 2]; line(m1[0], m1[1], [4, 4], 1); line(m2[0], m2[1], [4, 4], 1); }
          // the three swings and the handle
          ctx.strokeStyle = rgba(col, 60); ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
          const xs = [f.p0, f.p1, f.p2].map(p => [X(p.idx), Y(p.price)]);
          if (!xs.flat().some(v => v === null)) { ctx.beginPath(); ctx.moveTo(...xs[1]); ctx.lineTo(...xs[2]); ctx.stroke(); ctx.setLineDash([]);
            ctx.fillStyle = rgba(col, 100); xs.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); });
            ctx.textAlign = 'left'; ctx.fillText(`Vidly ${f.dir > 0 ? '▲ uptrend' : '▼ downtrend'}`, xs[0][0] + 6, xs[0][1] + (f.dir > 0 ? 16 : -8)); }
          ctx.setLineDash([]);
        }
      });
    }
  }
  // ---- 🔥 heat map (v87): S.heat.src 'vol' = traded volume per price over the last `win` bars (a bar's volume is spread evenly over its
  // high–low), 'book' = orders waiting in the Binance book, recorded by the server (/api/book, gold only). One pixel per bar × price step.
  const HEAT_PAL = { heat: [[24, 60, 170], [0, 170, 200], [250, 210, 40], [255, 70, 30]], gold: [[70, 50, 10], [150, 105, 20], [230, 175, 50], [255, 240, 190]], blue: [[20, 40, 110], [30, 90, 210], [70, 170, 255], [225, 245, 255]] };
  const heatRGB = (p, v) => { const a = HEAT_PAL[p] || HEAT_PAL.heat, x = Math.max(0, Math.min(1, v)) * (a.length - 1), k = Math.min(a.length - 2, Math.floor(x)), f = x - k; return a[k].map((c, j) => c + (a[k + 1][j] - c) * f); };
  const heatStep = (want, book) => { if (book) return [0.25, 0.5, 1, 2, 5, 10, 25, 50, 100].find(x => x >= want) || 250; const e = Math.pow(10, Math.floor(Math.log10(want))); return [1, 2, 2.5, 5, 10].map(x => x * e).find(x => x >= want * 0.999); };
  const bookR = { key: '', at: 0, busy: false, d: null, err: '', t: null }, heatCv = document.createElement('canvas');
  const heatOn = () => S.heat.on && S.heat.src === 'book' && !!D;
  function bookLoad(t0, t1, sec, step) {
    const c = bookR.ask, inside = c && c.sym === S.symbol && c.sec === sec && c.step === step && t0 >= c.t0 && t1 <= c.t1;
    if (bookR.busy || (inside && Date.now() - bookR.at < 10000)) return;
    const pad = Math.max(3600, Math.round((t1 - t0) / 2)), q = inside ? c : { sym: S.symbol, sec, step, t0: Math.floor(t0 - pad), t1: Math.ceil(t1 + pad) };
    bookR.busy = true; bookR.at = Date.now();
    fetch(`api/book?symbol=${q.sym}&start=${q.t0}&end=${q.t1}&sec=${Math.ceil(sec)}&step=${step}`).then(async r => { if (!r.ok) throw new Error(r.status === 404 ? 'Čakajúce príkazy sa nahrávajú len pre zlato (XAU/USD).' : 'Knihu príkazov sa nepodarilo načítať.'); return r.json(); })
      .then(d => { bookR.d = { ...d, sym: q.sym }; bookR.ask = q; bookR.err = ''; }).catch(e => { bookR.err = e.message || 'chyba'; bookR.ask = q; bookR.d = null; })
      .finally(() => { bookR.busy = false; structLayer && structLayer.update(); const el = $('[data-heatst]'); if (el) el.textContent = heatStats(); });
  }
  setInterval(() => { if (heatOn() && !document.hidden && Date.now() - bookR.at >= 10000 && structLayer) structLayer.update(); }, 5000);
  function heatStats() {
    if (S.heat.src !== 'book') return 'Teplejšia farba = na tej cene sa za posledné sviečky zobchodovalo viac. Objem sviečky je rozložený rovnomerne medzi jej high a low, lebo burza ho po cenách nedáva. Farby sa počítajú podľa toho, čo je práve na obrazovke.';
    const d = bookR.d && bookR.d.sym === S.symbol ? bookR.d : null, f = d && d.first ? new Date(d.first * 1000).toLocaleString('sk-SK', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    return bookR.err || `Skutočné čakajúce príkazy z burzy Binance (zlato), asi 15 $ nad a pod cenou. ${f ? `Nahráva sa od ${f}, staršia história neexistuje.` : ''} Veľký príkaz môže jeho majiteľ kedykoľvek zrušiť.`;
  }
  let heatTop = [];                                    // labels of the strongest prices, drawn over the candles
  function heatLabels(target) {
    if (!heatTop.length) return;
    target.useBitmapCoordinateSpace(({ context: ctx, bitmapSize: { width: W }, horizontalPixelRatio: hr, verticalPixelRatio: vr }) => {
      ctx.font = `600 ${11 * vr}px ${fontCss(S.look.font)}`; ctx.textAlign = 'right';
      for (const [y, s] of heatTop) { const w = ctx.measureText(s).width; ctx.fillStyle = 'rgba(10,12,18,.78)'; ctx.fillRect(W - w - 14 * hr, y - 8 * vr, w + 10 * hr, 16 * vr); ctx.fillStyle = '#ffe082'; ctx.fillText(s, W - 9 * hr, y + 4 * vr); }
    });
  }
  function drawHeat(target, p) {
    heatTop = []; const H = S.heat; if (!p || !H.on || hideL.auto || !D || D.t.length < 2) return;
    const ts = p.chart.timeScale(), se = p.series, vr = ts.getVisibleLogicalRange(), n = D.t.length; if (!vr) return;
    const i0 = Math.max(0, Math.floor(vr.from)), i1 = Math.min(n - 1, Math.ceil(vr.to)), isBook = H.src === 'book'; if (i1 < i0) return;
    target.useBitmapCoordinateSpace(({ context: ctx, bitmapSize: { width: W, height: HH }, horizontalPixelRatio: hr, verticalPixelRatio: vr2 }) => {
      const pa = se.coordinateToPrice(0), pb = se.coordinateToPrice(HH / vr2); if (pa === null || pb === null) return;
      const lo = Math.min(pa, pb), hi = Math.max(pa, pb); if (!(hi > lo) || !Number.isFinite(hi - lo)) return;
      const step0 = heatStep((hi - lo) / H.rows, isBook), note = s => { ctx.fillStyle = rgba(S.look.text || '#b2b5be', 80); ctx.font = `${12 * vr2}px system-ui`; ctx.textAlign = 'left'; ctx.fillText(s, 12 * hr, HH - 14 * vr2); };
      const C = i1 - i0 + 1; let step = step0, off = 0, B = null;
      if (isBook) {
        const sec = TF_SEC[S.tf] || 60; bookLoad(D.t[i0], D.t[i1] + sec, Math.max(60, sec), step0);
        B = bookR.d && bookR.d.sym === S.symbol ? bookR.d : null;
        if (!B) return note('🔥 ' + (bookR.err || 'Heatmapa: načítavam čakajúce príkazy…'));
        step = B.step; off = B.offset || 0;
      }
      const r0 = Math.floor((lo - off) / step), R = Math.min(800, Math.floor((hi - off) / step) - r0 + 1), live = isBook && i1 === n - 1 && view.mode === 'live' && !view.replay;
      const g = new Float32Array((C + 1) * R);                                          // last column = the book right now
      if (isBook) {
        const put = (c, base, q) => { for (let j = 0; j < q.length; j++) { const r = base + j - r0; if (r >= 0 && r < R) g[c * R + r] = Math.max(g[c * R + r], q[j]); } };
        const cols = B.cols, sec = TF_SEC[S.tf] || 60; let j = 0;
        if (sec >= 60) { for (let i = i0; i <= i1; i++) { const a = D.t[i], b = i + 1 < n ? D.t[i + 1] : a + sec; while (j < cols.length && cols[j][0] < a) j++; for (; j < cols.length && cols[j][0] < Math.min(b, a + sec); j++) put(i - i0, cols[j][1], cols[j][2]); } }
        else for (let i = i0; i <= i1; i++) { while (j + 1 < cols.length && cols[j + 1][0] <= D.t[i]) j++; if (cols[j] && cols[j][0] <= D.t[i] && D.t[i] - cols[j][0] < 60) put(i - i0, cols[j][1], cols[j][2]); }
        if (live && B.now) put(C, B.now[0], B.now[1]);
      } else {
        const acc = new Float64Array(R), add = (i, s) => { const a = Math.floor(D.l[i] / step), b = Math.floor(D.h[i] / step), v = s * (D.v[i] || 0) / (b - a + 1); for (let r = Math.max(0, a - r0); r <= Math.min(R - 1, b - r0); r++) acc[r] += v; };
        for (let i = Math.max(0, i0 - H.win); i < i0; i++) add(i, 1);
        for (let i = i0; i <= i1; i++) { add(i, 1); if (i - H.win >= 0) add(i - H.win, -1); g.set(acc, (i - i0) * R); }
      }
      const pos = g.filter(v => v > 1e-6).sort(); if (!pos.length) { if (isBook) note('🔥 Tu ešte nie sú nahraté čakajúce príkazy – nahráva sa len odteraz.'); return; }
      const max = pos[Math.floor((pos.length - 1) * (isBook ? 0.985 : 0.995))], cut = H.min / 100, lut = Array.from({ length: 101 }, (_, k) => heatRGB(H.pal, k / 100));
      heatCv.width = C + 1; heatCv.height = R; const hx = heatCv.getContext('2d'), im = hx.createImageData(C + 1, R);
      for (let c = 0; c <= C; c++) for (let r = 0; r < R; r++) { const v = Math.min(1, g[c * R + r] / max); if (v <= cut || v <= 0) continue; const k = (v - cut) / (1 - cut || 1), q = lut[Math.round(k * 100)], o = ((R - 1 - r) * (C + 1) + c) * 4; im.data[o] = q[0]; im.data[o + 1] = q[1]; im.data[o + 2] = q[2]; im.data[o + 3] = 255 * H.opacity / 100 * (0.35 + 0.65 * k); }
      hx.putImageData(im, 0, 0);
      const bs = ts.options().barSpacing, xa = (ts.logicalToCoordinate(i0) - bs / 2) * hr, xw = C * bs * hr, yAt = r => Math.round(se.priceToCoordinate(r * step + off) * vr2);
      ctx.imageSmoothingEnabled = false;
      for (let r = 0; r < R; r++) { const y0 = yAt(r0 + r + 1), y1 = yAt(r0 + r); if (y1 <= y0) continue; ctx.drawImage(heatCv, 0, R - 1 - r, C, 1, xa, y0, xw, y1 - y0); if (live && xa + xw < W) ctx.drawImage(heatCv, C, R - 1 - r, 1, 1, xa + xw, y0, W - xa - xw, y1 - y0); }
      if (H.labels) {                                                                   // the three strongest prices of the newest column
        const c = live && B.now ? C : C - 1, top = [], at = r => (r >= 0 && r < R ? g[c * R + r] : 0);
        for (const [v, r] of Array.from({ length: R }, (_, r) => [g[c * R + r], r]).sort((a, b) => b[0] - a[0])) { if (top.length >= 3 || v <= 0) break; if (v >= at(r - 1) && v >= at(r + 1) && top.every(t => Math.abs(yAt(r0 + t[1]) - yAt(r0 + r)) > 16 * vr2)) top.push([v, r]); }
        heatTop = top.map(([v, r]) => [(yAt(r0 + r) + yAt(r0 + r + 1)) / 2, fmt((r0 + r + 0.5) * step + off) + (isBook ? ` · ${Math.round(v)} oz` : '')]);
      }
      heatCv.info = { src: H.src, C, R, step, filled: pos.length, live };
    });
  }
  window.NX_heat = () => heatCv.info;
  // what happened on this chart at the first return to a block (±1.5 ATR, whichever came first)
  const obStats = () => { if (!S.ob.on || !stR) return 'Zapni bloky a uvidíš, ako na tomto grafe držali.'; const r = stR.obs.filter(b => b.res !== null), w = r.filter(b => b.res > 0).length;
    return `Na tomto grafe: ${stR.obs.length} blokov, pri prvom návrate sa cena odrazila ${w} z ${r.length}${r.length ? ` (${Math.round(100 * w / r.length)} %)` : ''}. 50 % = náhoda. Blok sa ukáže až ${S.ob.len} sviečok po vrchole objemu.`; };
  // the same head and foot in the settings of every algorithm: back to the list · presets and defaults · this one on all charts
  const ALG = { auto: 'Auto trendové čiary', ob: 'Order bloky', heat: 'Heatmapa', range: 'Range a BOS', fork: 'Vidly', prob: 'Long / short pravdepodobnosť', pat: 'Sviečkové signály', tfBadge: 'Timeframe a odpočet' };
  const algBack = () => '<div class="it alg-back" data-algback><span class="ic">‹</span><span class="grow">Algoritmy</span></div>';
  const algFoot = k => `<div class="sep"></div><div class="it" data-algall><span class="ic">🔁</span><span class="grow"><b>${ALG[k]} – na všetky grafy</b><br><small>toto nastavenie (aj zapnuté / vypnuté) v každom grafe všetkých plôch</small></span></div>
    <div class="sec">Predvolené a presety</div>${UI.presetBlock(k === 'auto' ? 'auto' : 'alg:' + k, { reset: true })}`;
  function algBind(m, anchor, k, after) {
    $('[data-algback]', m).onclick = () => { closeMenu(); funcMenu(anchor); };
    $('[data-algall]', m).onclick = () => { closeMenu(); applyAll('func', { [k]: S[k] }); };
    UI.bindPresetBlock(m, k === 'auto' ? 'auto' : 'alg:' + k, { get: () => { const { on, ...r } = S[k]; return r; }, set: v => { const { on, ...r } = v; Object.assign(S[k], clone(r)); after(); },
      reset: () => { const { on, ...r } = DEF[k]; Object.assign(S[k], clone(r)); after(); } }, after);
  }
  function vwapMenu(anchor) {
    const html = () => { const c = VW.cfg(), cb = (k, l) => `<label class="it"><input type="checkbox" data-vk="${k}" ${c[k] ? 'checked' : ''}><span class="grow">${l}</span></label>`;
      return `${algBack()}${cb('on', '<b>VWAP alarm</b><br><small>zlato · upozorní, keď sa cena po dlhom čase dotkne VWAP</small>')}
        <div class="sec">Keď sa cena VWAP nedotkla aspoň</div><div class="ws-chips">${[30, 60, 90, 120, 180].map(x => `<span data-vmin="${x}" class="${c.min === x ? 'on' : ''}">${VW.dur(x)}</span>`).join('')}</div>
        <div class="sec">Ako upozorniť</div>${cb('sound', 'Zvuk')}${cb('notify', 'Oznámenie Windows')}${cb('mark', 'Značka v grafoch (do 15m)')}
        <div class="muted" style="font-size:11px;padding:4px 12px 8px">Toto nastavenie je spoločné – platí hneď pre všetky grafy.</div>`; };
    const bind = m => {
      const set = o => { VW.set(o); if (!EMBED) vwapAlarm(); m.innerHTML = html(); bind(m); };
      $('[data-algback]', m).onclick = () => { closeMenu(); funcMenu(anchor); };
      $$('[data-vk]', m).forEach(x => x.onchange = () => { if (x.dataset.vk === 'notify' && x.checked) askNotify(); set({ [x.dataset.vk]: x.checked }); });
      $$('[data-vmin]', m).forEach(x => x.onclick = () => set({ min: +x.dataset.vmin }));
    };
    openMenu(anchor, html(), bind, { side: side(), cls: 'func-menu' });
  }
  function structMenu(anchor, what) {
    const X = S[what], cb = (k, label) => `<label class="it"><input type="checkbox" data-sx="${k}" ${X[k] ? 'checked' : ''}><span class="grow">${label}</span></label>`;
    const rng = (k, min, max, step, label, unit = '') => `<div class="it" style="cursor:default"><span class="grow">${label}</span><span class="op" style="width:150px"><input type="range" min="${min}" max="${max}" step="${step}" data-sx="${k}" value="${X[k]}"><b>${X[k]}${unit}</b></span></div>`;
    const sw = (k, label) => `<div class="it" style="cursor:default"><span class="grow">${label}</span>${swatch(k, X[k])}</div>`;
    const body = () => what === 'range'
      ? `${cb('on', '<b>Range a BOS</b><br><small>zvýrazní pásmo bočného trhu (vrch a spodok) a označí prerazenie – BOS</small>')}
        <div class="sec">Ako hľadať range</div>${cb('solid', 'Len pevne usadené range (každá hrana 3+ dotyky, aspoň 25 sviečok)')}${rng('minLen', 8, 100, 1, 'Min. dĺžka (sviečok)')}${rng('maxAtr', 1.5, 8, 0.5, 'Max. výška (× ATR)')}${rng('minTests', 1, 5, 1, 'Min. dotykov každej hrany')}${rng('count', 1, 30, 1, 'Koľko posledných range ukázať')}
        <div class="sec">Vzhľad</div>${cb('bos', 'Značka BOS pri prerazení')}${cb('mid', 'Stredná čiara (polovica range)')}${rng('fill', 0, 40, 1, 'Výplň', ' %')}${rng('ext', 0, 200, 5, 'Predĺženie živého range doprava')}
        ${sw('color', 'Farba range')}${sw('up', 'BOS nahor')}${sw('down', 'BOS nadol')}`
      : what === 'ob' ? `${cb('on', '<b>Order bloky</b><br><small>sviečky s vrcholom objemu: ▲ v uptrende (možná podpora), ▼ v downtrende (možná rezistencia). Podľa metódy LuxAlgo Order Block Detector.</small>')}
        <div class="sec">Hľadanie</div>${rng('len', 2, 30, 1, 'Dĺžka vrcholu objemu (sviečok)')}
        <div class="it" style="cursor:default"><span class="grow">Blok zmizne, keď ho prerazí</span><select data-sx="mit">${opts([['knôt', 'wick'], ['zatvorenie sviečky', 'close']], X.mit)}</select></div>
        ${rng('vol', 0, 5, 0.5, 'Len silné: objem aspoň (× priemer, 0 = všetky)')}${rng('tests', 0, 10, 1, 'Skryť po počte testov (0 = nikdy)')}
        ${rng('bull', 0, 15, 1, 'Koľko ▲ blokov ukázať')}${rng('bear', 0, 15, 1, 'Koľko ▼ blokov ukázať')}
        <div class="sec">Vzhľad</div>${cb('top', 'Horná čiara')}${cb('avg', 'Stredná čiara')}${cb('bot', 'Spodná čiara')}${cb('labels', 'Popis (OB, počet testov)')}${cb('old', 'Ukázať aj prerazené (bledo)')}${rng('fill', 0, 50, 1, 'Výplň', ' %')}${sw('up', 'Farba ▲')}${sw('down', 'Farba ▼')}
        <div class="muted" data-obst style="font-size:11px;padding:6px 12px 8px;white-space:normal">${obStats()}</div>`
      : what === 'heat' ? `${cb('on', '<b>Heatmapa</b><br><small>čím teplejšia farba, tým viac objemu alebo čakajúcich príkazov na tej cene</small>')}
        <div class="it" style="cursor:default"><span class="grow">Čo ukázať</span><select data-sx="src">${opts([['Zobchodovaný objem', 'vol'], ['Čakajúce príkazy (zlato)', 'book']], X.src)}</select></div>
        ${X.src === 'vol' ? rng('win', 10, 500, 10, 'Z koľkých posledných sviečok') : ''}${rng('rows', 30, 250, 10, 'Jemnosť (riadkov na výšku)')}
        <div class="sec">Vzhľad</div><div class="it" style="cursor:default"><span class="grow">Farby</span><select data-sx="pal">${opts([['Modrá → červená', 'heat'], ['Zlatá', 'gold'], ['Modrá', 'blue']], X.pal)}</select></div>
        ${rng('opacity', 10, 100, 5, 'Viditeľnosť', ' %')}${rng('min', 0, 80, 5, 'Skryť slabé miesta', ' %')}${cb('labels', 'Ceny troch najsilnejších miest')}
        <div class="muted" data-heatst style="font-size:11px;padding:6px 12px 8px;white-space:normal">${heatStats()}</div>`
      : `${cb('on', '<b>Vidly (pitchfork)</b><br><small>z troch posledných swingov: v uptrende smerom hore, v downtrende dole</small>')}
        <div class="it" style="cursor:default"><span class="grow">Typ</span><select data-sx="type">${opts([['Andrews', 'andrews'], ['Schiff', 'schiff'], ['Upravený Schiff', 'mschiff']], X.type)}</select></div>
        <div class="it" style="cursor:default"><span class="grow">Swingy (ZigZag × ATR)</span><select data-sx="k">${opts([['Ako auto čiary', 0], ['1.5 · menšie', 1.5], ['2', 2], ['3', 3], ['4 · väčšie', 4], ['6 · hlavné', 6]], X.k)}</select></div>
        ${rng('count', 1, 5, 1, 'Počet vidiel')}${cb('half', 'Polovičné čiary (medzi stredom a krajmi)')}${rng('fill', 0, 30, 1, 'Výplň', ' %')}${rng('ext', 10, 300, 10, 'Dĺžka doprava (sviečok)')}
        ${sw('up', 'Farba – hore')}${sw('down', 'Farba – dole')}`;
    const apply = () => { save(); stKey = ''; computeStruct(); structLayer && structLayer.update(); const q = $('[data-obst]'); if (q) q.textContent = obStats(); };
    const html = () => algBack() + body() + algFoot(what), bind = m => {
      algBind(m, anchor, what, () => { apply(); m.innerHTML = html(); bind(m); });
      $$('[data-sx]', m).forEach(x => x[x.type === 'range' ? 'oninput' : 'onchange'] = () => {
        const k = x.dataset.sx; if (x.type === 'checkbox') setTimeout(() => syncAll(what + '.' + k)); X[k] = x.type === 'checkbox' ? x.checked : x.tagName === 'SELECT' && ['type', 'mit', 'src', 'pal'].includes(k) ? x.value : +x.value;
        if (x.type === 'range') x.nextElementSibling.textContent = x.value + (x.nextElementSibling.textContent.endsWith('%') ? ' %' : '');
        apply(); if (k === 'src') { m.innerHTML = html(); bind(m); }
      });
      $$('[data-sw]', m).forEach(b => b.onclick = e => { e.stopPropagation(); colorPopover(b, X, { noOpacity: true }, apply, { color: b.dataset.sw }); });
    };
    openMenu(anchor, html(), bind, { side: side(), cls: 'func-menu' });
  }

  // the strategies of the live ideas: on / off, own R:R, stop and confirmations, results on this chart
  function strategiesDialog() {
    const ST = S.ideas.strat, all = S.ideas.on ? tlIdeas : [];
    const row = k => {
      const c = ST[k] || {}, on = c.on !== false, mine = all.filter(x => x.signals.includes(k)), st = TL.stats(mine);
      return `<tr class="${on ? '' : 'off'}"><td><label class="sw-t"><input type="checkbox" data-sk="${k}" data-f="on" ${on ? 'checked' : ''}><i></i></label></td>
        <td><b>${/SUP|UP/.test(k) ? '<span class="up">▲</span>' : '<span class="dn">▼</span>'} ${esc(TL.NAMES[k])}</b><small class="muted">${/^TL/.test(k) ? 'trendová čiara' : 'horizontálna úroveň'} · ${/BREAK/.test(k) ? 'prerazenie' : 'odraz'}</small></td>
        <td><select data-sk="${k}" data-f="rr">${opts([['ako všetky', ''], ...[1, 1.5, 2, 2.5, 3, 4].map(v => ['1:' + v, v])], c.rr ?? '')}</select></td>
        <td><select data-sk="${k}" data-f="slAtr">${opts([['ako všetky', ''], ...[0.5, 0.75, 1, 1.5, 2].map(v => [v + '× ATR', v])], c.slAtr ?? '')}</select></td>
        <td><select data-sk="${k}" data-f="minScore">${opts([['ako všetky', ''], ...[0, 1, 2, 3, 4].map(v => [v ? v + '+' : 'žiadne', v])], c.minScore ?? '')}</select></td>
        <td>${mine.length}</td><td>${st.win === null ? '–' : (100 * st.win).toFixed(0) + ' %'}</td><td class="${st.avgR > 0 ? 'up' : st.avgR < 0 ? 'dn' : ''}">${st.avgR === null ? '–' : (st.avgR >= 0 ? '+' : '') + st.avgR.toFixed(2) + 'R'}</td></tr>`;
    };
    const d = openDialog(`<div class="dlg-h"><span>⚡ Stratégie živých nápadov</span><button class="ib" data-x>✕</button></div><div class="dlg-b">
      <div class="muted" style="font-size:12px;margin-bottom:8px">Živé nápady (⚡ v grafe, okno Nápad, skener) vznikajú z týchto 8 situácií na auto čiarach a úrovniach a potvrdzujú sa RSI, MACD, VWAP, objemom a štruktúrou swingov.
        Vypni tie, ktoré nechceš; každej môžeš dať vlastný R:R, stop a minimum potvrdení. Úspešnosť je spätný test na otvorenom grafe (${esc(sym().name || S.symbol)} ${S.tf}).</div>
      <div class="fld"><label class="ctl"><input type="checkbox" data-gon ${S.ideas.on ? 'checked' : ''}> <b>Živé nápady zapnuté</b></label><span class="ctl"><button class="btn sm" data-all="1">Zapnúť všetky</button><button class="btn sm" data-all="0">Vypnúť všetky</button><button class="btn sm" data-reset>Predvolené</button></span></div>
      <table class="tt st-t"><tr><th></th><th>Stratégia</th><th>R:R</th><th>Stop</th><th>Potvrdenia</th><th>Nápadov</th><th>Úspešnosť</th><th>Priem.</th></tr>${TL.STRATS.map(row).join('')}</table>
      <div class="muted" style="font-size:11px;margin-top:8px">Spoločné nastavenia (R:R ${S.ideas.rr}, potvrdenia ${S.ideas.minScore}+) sú vo Funkcie → Čiary. Overené stratégie z literatúry nájdeš v okne 🧠 Algo.</div></div>
      <div class="dlg-f"><span class="grow"></span><button class="btn pri" data-x>Hotovo</button></div>`, null, 'wide strat-dlg');
    const redo = () => { save(); tlKey = ''; computeTL(); ideaSeenT = tlIdeas.length ? tlIdeas[tlIdeas.length - 1].time : 0; autoLayer && autoLayer.update(); updateMarkers(); if (S.idea.open && S.idea.tab === 'live') renderIdea(); closeDialog(); strategiesDialog(); };
    $$('[data-sk]', d).forEach(x => x.onchange = () => { const c = ST[x.dataset.sk] = ST[x.dataset.sk] || {}, f = x.dataset.f;
      if (f === 'on') { c.on = x.checked; syncAll('ideas.strat'); } else if (x.value === '') delete c[f]; else c[f] = +x.value; redo(); });
    $('[data-gon]', d).onchange = e => { S.ideas.on = e.target.checked; syncAll('ideas.on'); redo(); };
    $$('[data-all]', d).forEach(x => x.onclick = () => { TL.STRATS.forEach(k => { (ST[k] = ST[k] || {}).on = x.dataset.all === '1'; }); syncAll('ideas.strat'); redo(); });
    $('[data-reset]', d).onclick = () => { S.ideas.strat = {}; redo(); };
    $$('[data-x]', d).forEach(x => x.onclick = closeDialog);
  }

  // technicals background: the summary rating of this timeframe tints the chart (-1 strong sell … +1 strong buy)
  let tintT = 0;
  const TINT = [[-1, [183, 28, 28]], [-0.5, [229, 57, 53]], [-0.1, [96, 125, 139]], [0.1, [96, 125, 139]], [0.5, [67, 160, 71]], [1, [0, 200, 83]]];
  function tintColor(r) {
    for (let k = 1; k < TINT.length; k++) if (r <= TINT[k][0]) { const [a, ca] = TINT[k - 1], [b, cb] = TINT[k], f = Math.max(0, Math.min(1, (r - a) / (b - a || 1))); return ca.map((v, j) => Math.round(v + (cb[j] - v) * f)); }
    return TINT[TINT.length - 1][1];
  }
  function applyTint(force) {
    let el = $('#taTint');
    const T = S.tint;
    if (el) el.remove(); return;   // v65: the Technicals background tint is gone – charts keep the colours you chose
    if (!el) { el = document.createElement('div'); el.id = 'taTint'; el.innerHTML = '<span></span>'; ($('#bgAnim') || $('#bgDim')).after(el); }
    if (!force && Date.now() - tintT < 3000) return;
    tintT = Date.now();
    if (!D || D.c.length < 210) return;
    let g;
    try { g = TA.compute(D).groups.sum; } catch (e) { return; }
    const [r0, g0, b0] = tintColor(g.r), a = (T.opacity / 100) * (0.55 + 0.45 * Math.min(1, Math.abs(g.r) * 2));
    el.style.display = '';
    el.style.background = `linear-gradient(180deg, rgba(${r0},${g0},${b0},${a}), rgba(${r0},${g0},${b0},${a * 0.55}))`;
    const sp = $('span', el); sp.style.display = T.label ? '' : 'none';
    sp.textContent = `Technicals ${S.tf}: ${TA.SK[g.label]} (${g.r >= 0 ? '+' : ''}${g.r.toFixed(2)})`; sp.style.color = `rgb(${r0},${g0},${b0})`;
  }

  // ---- 🧠 algorithmic trading: rank published systems on our data, show them on the chart, broadcast live signals ----
  const algoEl = $('#algoWin');
  const ALGO_DEF = { tab: 'rank', markets: ['XAUUSD', 'XAGUSD', 'BTCUSD', 'EURUSD'], tfs: ['15m', '1h', '4h'], bars: 2000, live: [], chat: true, telegram: false,
                     paper: false, lots: 0.1, show: null, log: [], seen: {}, sel: 'rsi2', x: null, y: null };
  const AG = () => { const a = S.algo = S.algo || {}; for (const k in ALGO_DEF) if (a[k] === undefined) a[k] = JSON.parse(JSON.stringify(ALGO_DEF[k])); return a; };
  let algoRes = [], algoBusy = false, algoTimer = null;
  const pct = v => (Number.isFinite(v) ? (v >= 0 ? '+' : '') + (100 * v).toFixed(1) + ' %' : '–');
  const dToD = bars => ({ t: bars.map(b => b.time), o: bars.map(b => b.open), h: bars.map(b => b.high), l: bars.map(b => b.low), c: bars.map(b => b.close), v: bars.map(b => b.volume || 0),
                          s: bars.map(b => (SYM[b.sym] && SYM[b.sym].hours === 'gold' ? sessGold(b.time) : Math.floor(b.time / 86400))) });
  async function algoRank() {
    const G = AG(); if (algoBusy) return;
    algoBusy = true; algoRes = []; paintAlgo();
    const jobs = G.markets.filter(s => SYM[s]).flatMap(s => G.tfs.map(tf => [s, tf]));
    let k = 0;
    for (const [s, tf] of jobs) {
      k++; const pr = $('#algoProg'); if (pr) pr.textContent = `Testujem ${SYM[s].name} ${tf} (${k}/${jobs.length})…`;
      try {
        const bars = (await fetchBars(s, tf, null, G.bars)).map(b => ({ ...b, sym: s })), D = dToD(bars);
        for (const id of Object.keys(ALGO.SYS)) {
          if (ALGO.SYS[id].intraday && TF_SEC[tf] > 3600) continue;
          const r = ALGO.run(id, D, { symbol: s });
          algoRes.push({ id, symbol: s, tf, stats: r.stats, half: r.half, open: r.open, from: D.t[0], to: D.t[D.t.length - 1], score: ALGO.score(r.stats, r.half) });
        }
      } catch (e) {}
      if (algoEl.classList.contains('open') && AG().tab === 'rank') paintAlgo();
    }
    algoBusy = false; paintAlgo();
  }
  const isLive = (id, s, tf) => AG().live.some(x => x.id === id && x.symbol === s && x.tf === tf);
  function curveSvg(c, w = 520, h = 90) {
    if (!c || c.length < 2) return '';
    const lo = Math.min(...c), hi = Math.max(...c), X = i => (i / (c.length - 1)) * w, Y = v => h - 4 - ((v - lo) / (hi - lo || 1)) * (h - 8), up = c[c.length - 1] >= 1;
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="al-curve"><line x1="0" x2="${w}" y1="${Y(1)}" y2="${Y(1)}" stroke="rgba(255,255,255,.2)" stroke-dasharray="4 4"/>
      <polyline points="${c.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${up ? '#10b981' : '#ef4444'}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function paintAlgo() {
    const G = AG(), body = $('#algoBody');
    $$('#algoTabs [data-at]').forEach(x => x.classList.toggle('on', x.dataset.at === G.tab));
    if (G.tab === 'rank') {
      const rows = [...algoRes].sort((a, b) => b.score - a.score);
      body.innerHTML = `<div class="al-cfg"><span class="nx-chips">${(META.symbols || []).map(s => `<span data-am="${s.id}" class="${G.markets.includes(s.id) ? 'on' : ''}">${esc(s.name)}</span>`).join('')}</span>
          <span class="nx-chips">${['5m', '15m', '1h', '4h', '1d'].map(tf => `<span data-atf="${tf}" class="${G.tfs.includes(tf) ? 'on' : ''}">${tf}</span>`).join('')}</span>
          <select data-abars>${[1000, 2000, 5000].map(v => `<option value="${v}" ${G.bars === v ? 'selected' : ''}>${v} sviečok</option>`).join('')}</select>
          ${G.show ? `<button class="btn sm" data-ahide>🙈 Skryť ${esc(ALGO.SYS[G.show.id].name)} z grafu</button>` : ''}<button class="btn sm pri" data-arun>${algoBusy ? '⏳ Testujem…' : '▶ Otestovať všetky algoritmy'}</button><span class="muted" id="algoProg"></span></div>
        <div class="muted al-note">Každý algoritmus sa otestuje na reálnych sviečkach s cenou spreadu: rozhoduje uzavretá sviečka, vstup na otvorení ďalšej, ak sviečka zasiahne stop aj cieľ, ráta sa stop.
          <b>Overenie</b> = posledných 30 % dát. Rebríček = profit faktor, priemerné R, menší prepad, aspoň 15 obchodov. Minulé výsledky nezaručujú budúce.</div>
        ${rows.length ? `<table class="tt al-t"><tr><th>#</th><th>Algoritmus</th><th>Trh</th><th>Obch.</th><th>Úspešnosť</th><th>PF</th><th>Výnos</th><th>Max DD</th><th>Priem. R</th><th>Overenie</th><th>Teraz</th><th></th></tr>
          ${rows.map((r, k) => { const A = ALGO.SYS[r.id], s = r.stats, h = r.half, good = s.pf > 1.2 && s.n >= 15;
            return `<tr class="${good ? 'good' : s.pf !== null && s.pf < 1 ? 'bad' : ''}"><td>${k + 1}</td><td><b>${A.icon} ${esc(A.name)}</b><small class="muted"> ${esc(A.family)}</small></td><td>${esc(SYM[r.symbol].name)} ${r.tf}</td>
              <td>${s.n}</td><td>${s.win === null ? '–' : (100 * s.win).toFixed(0) + ' %'}</td><td><b>${s.pf === null ? '–' : s.pf === Infinity ? '∞' : s.pf.toFixed(2)}</b></td><td class="${s.ret >= 0 ? 'up' : 'dn'}">${pct(s.ret)}</td><td>${(100 * s.dd).toFixed(1)} %</td>
              <td>${s.avgR === null ? '–' : s.avgR.toFixed(2)}</td><td class="muted">${h.n ? `${(100 * h.win).toFixed(0)} % · PF ${h.pf === null ? '–' : h.pf === Infinity ? '∞' : h.pf.toFixed(2)}` : '–'}</td>
              <td>${r.open ? `<span class="pill ${r.open.dir > 0 ? 'win' : 'loss'}">${r.open.dir > 0 ? 'LONG' : 'SHORT'}</span>` : '<span class="muted">–</span>'}</td>
              <td class="al-btns"><button class="btn sm" data-adet="${r.id}" title="Detail a zdroje">ⓘ</button><button class="btn sm" data-agraph="${r.id}|${r.symbol}|${r.tf}" title="Zobraziť obchody v grafe">📈</button>
                <label class="al-live" title="Živé signály pre tento trh a timeframe"><input type="checkbox" data-alive="${r.id}|${r.symbol}|${r.tf}" ${isLive(r.id, r.symbol, r.tf) ? 'checked' : ''}> 📡</label></td></tr>`; }).join('')}</table>
          <div style="margin-top:8px"><button class="btn sm" data-atop>📡 Zapnúť živé signály pre 5 najlepších</button></div>` : `<div class="muted" style="padding:16px">${algoBusy ? 'Počítam…' : 'Vyber trhy a timeframy a stlač ▶. Test 4 trhov × 3 timeframov trvá pár sekúnd.'}</div>`}`;
    } else if (G.tab === 'detail') {
      const A = ALGO.SYS[G.sel] || ALGO.SYS.rsi2, mine = algoRes.filter(r => r.id === G.sel).sort((a, b) => b.score - a.score);
      body.innerHTML = `<div class="al-pick">${Object.entries(ALGO.SYS).map(([k, x]) => `<span data-asel="${k}" class="${k === G.sel ? 'on' : ''}">${x.icon} ${esc(x.name)}</span>`).join('')}</div>
        <h3 class="al-h">${A.icon} ${esc(A.name)} <small class="muted">${esc(A.family)}</small></h3><p>${esc(A.desc)}</p>
        <div class="lib-sec"><h3>Pravidlá</h3><ul>${A.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>
        <div class="lib-sec"><h3>Čo hovorí výskum</h3><p>${esc(A.evidence)}</p><ul>${A.src.map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}</ul></div>
        <div class="lib-sec"><h3>Výsledky na našich dátach</h3>${mine.length ? mine.map(r => `<div class="al-res"><b>${esc(SYM[r.symbol].name)} ${r.tf}</b> · ${r.stats.n} obchodov · úspešnosť ${r.stats.win === null ? '–' : (100 * r.stats.win).toFixed(0) + ' %'} · PF ${r.stats.pf === null ? '–' : r.stats.pf === Infinity ? '∞' : r.stats.pf.toFixed(2)} · ${pct(r.stats.ret)}${curveSvg(r.stats.curve)}</div>`).join('') : '<div class="muted">Spusti test v záložke Rebríček.</div>'}</div>`;
    } else {
      body.innerHTML = `<div class="al-cfg"><label><input type="checkbox" data-aopt="chat" ${G.chat ? 'checked' : ''}> Vysielať do chatu (📡 Signál – vidia ho všetci)</label>
          <label><input type="checkbox" data-aopt="telegram" ${G.telegram ? 'checked' : ''}> Poslať aj na Telegram</label>
          <label><input type="checkbox" data-aopt="paper" ${G.paper ? 'checked' : ''}> Automaticky obchodovať na papierovom účte</label> <label>Loty <input type="number" step="0.01" min="0.01" value="${G.lots}" data-alots style="width:70px"></label></div>
        <div class="nx-sub">Sledované kombinácie (${G.live.length}) <span class="muted">· kontrola každých 30 s, signál = uzavretá sviečka s novým vstupom</span></div>
        ${G.live.length ? `<div class="al-live-list">${G.live.map((x, k) => `<span>${ALGO.SYS[x.id].icon} ${esc(ALGO.SYS[x.id].name)} · ${esc(SYM[x.symbol] ? SYM[x.symbol].name : x.symbol)} ${x.tf} <button class="ib" data-aoff="${k}">✕</button></span>`).join('')}</div>` : '<div class="muted">Zatiaľ nič – zapni 📡 pri riadkoch v Rebríčku.</div>'}
        <div class="nx-sub">Posledné signály <button class="btn sm" data-aclr>vymazať</button></div>
        <div class="nx-log">${G.log.slice(0, 60).map(l => `<div class="${l.dir > 0 ? 'buy' : 'sell'}"><span class="muted">${esc(new Date(l.t).toLocaleString('sk-SK'))}</span> <b>${esc(l.text)}</b></div>`).join('') || '<div class="muted">Zatiaľ žiadne signály.</div>'}</div>`;
    }
    bindAlgo(body);
  }
  function bindAlgo(b) {
    const G = AG(), tog = (arr, v) => (arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]);
    $$('[data-am]', b).forEach(x => x.onclick = () => { G.markets = tog(G.markets, x.dataset.am); save(); paintAlgo(); });
    $$('[data-atf]', b).forEach(x => x.onclick = () => { G.tfs = tog(G.tfs, x.dataset.atf); save(); paintAlgo(); });
    const ab = $('[data-abars]', b); if (ab) ab.onchange = () => { G.bars = +ab.value; save(); };
    const ar = $('[data-arun]', b); if (ar) ar.onclick = algoRank;
    const ah = $('[data-ahide]', b); if (ah) ah.onclick = () => { G.show = null; save(); updateMarkers(); paintAlgo(); };
    $$('[data-adet]', b).forEach(x => x.onclick = () => { G.sel = x.dataset.adet; G.tab = 'detail'; save(); paintAlgo(); });
    $$('[data-asel]', b).forEach(x => x.onclick = () => { G.sel = x.dataset.asel; save(); paintAlgo(); });
    $$('[data-agraph]', b).forEach(x => x.onclick = () => { const [id, s, tf] = x.dataset.agraph.split('|'); G.show = { id, symbol: s, tf }; save(); setAndReload({ symbol: s, tf }); toast(`🧠 ${ALGO.SYS[id].name}: obchody v grafe (▲▼ a ✕)`); });
    $$('[data-alive]', b).forEach(x => x.onchange = () => { const [id, symbol, tf] = x.dataset.alive.split('|'); G.live = x.checked ? [...G.live, { id, symbol, tf }] : G.live.filter(y => !(y.id === id && y.symbol === symbol && y.tf === tf)); save(); scheduleAlgo(); });
    const top = $('[data-atop]', b); if (top) top.onclick = () => { [...algoRes].sort((p, q) => q.score - p.score).slice(0, 5).forEach(r => { if (!isLive(r.id, r.symbol, r.tf)) G.live.push({ id: r.id, symbol: r.symbol, tf: r.tf }); }); save(); scheduleAlgo(); paintAlgo(); toast('📡 Živé signály zapnuté pre 5 najlepších'); };
    $$('[data-aopt]', b).forEach(x => x.onchange = () => { G[x.dataset.aopt] = x.checked; save(); });
    const al = $('[data-alots]', b); if (al) al.onchange = () => { G.lots = Math.max(0.01, +al.value || 0.1); save(); };
    $$('[data-aoff]', b).forEach(x => x.onclick = () => { G.live.splice(+x.dataset.aoff, 1); save(); paintAlgo(); });
    const cl = $('[data-aclr]', b); if (cl) cl.onclick = () => { G.log = []; save(); paintAlgo(); };
  }
  // live: every 30 s check the watched combinations; a new entry on the last closed candle = a signal
  async function algoTick() {
    const G = AG();
    for (const x of G.live) {
      if (!SYM[x.symbol] || !ALGO.SYS[x.id]) continue;
      try {
        const bars = (await fetchBars(x.symbol, x.tf, null, 600)).map(b => ({ ...b, sym: x.symbol })), D = dToD(bars), r = ALGO.run(x.id, D, { symbol: x.symbol });
        const o = r.open; if (!o || o.i0 !== D.t.length - 1) continue;
        const key = `${x.id}|${x.symbol}|${x.tf}|${o.sigT}`; if (G.seen[key]) continue;
        G.seen[key] = Date.now();
        const sy = SYM[x.symbol], f = v => (Number.isFinite(v) ? (+v).toFixed(sy.digits ?? 2) : '–'), A = ALGO.SYS[x.id];
        const text = `${o.dir > 0 ? '▲ BUY' : '▼ SELL'} ${sy.name} ${x.tf} · ${A.name} · vstup ~${f(D.c[D.c.length - 1])} · SL ${f(o.sl)}${o.tp ? ' · TP ' + f(o.tp) : ''}`;
        G.log.unshift({ t: Date.now(), dir: o.dir, text }); G.log.length = Math.min(G.log.length, 200);
        toast('📡 ' + text, 6000);
        if (G.chat && author()) fetch('api/signal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ author: author(), text, symbol: x.symbol, timeframe: x.tf, telegram: G.telegram }) }).then(() => pollChat()).catch(() => {});
        if (G.paper) NEXUS.algoTrade({ symbol: x.symbol, dir: o.dir, lots: G.lots, sl: o.sl, tp: o.tp, note: `${A.name} ${x.tf}` });
      } catch (e) {}
    }
    // forget old keys
    for (const k in G.seen) if (Date.now() - G.seen[k] > 7 * 86400e3) delete G.seen[k];
    save();
    if (algoEl.classList.contains('open') && G.tab === 'live') paintAlgo();
  }
  function scheduleAlgo() { clearInterval(algoTimer); algoTimer = AG().live.length && !EMBED ? setInterval(algoTick, 30000) : null; $('#bAlgo').classList.toggle('badge-on', AG().live.length > 0); }
  function toggleAlgo(open) {
    const G = AG(); G.open = open ?? !algoEl.classList.contains('open'); save();
    algoEl.classList.toggle('open', G.open); $('#bAlgo').classList.toggle('on', G.open);
    if (G.open) { placeWin(algoEl, G); paintAlgo(); if (!algoRes.length && G.tab === 'rank') algoRank(); }
  }
  $('#bAlgo').onclick = () => toggleAlgo();
  $('#algoClose').onclick = () => toggleAlgo(false);
  $('#algoMin').onclick = () => algoEl.classList.toggle('min');
  $$('#algoTabs [data-at]').forEach(x => x.onclick = () => { AG().tab = x.dataset.at; save(); paintAlgo(); });
  dragWin(algoEl, $('#algoHead'), AG());
  // the trades of the chosen algorithm as markers on the chart
  function algoMarks() {
    const G = AG(), sh = G.show;
    if (!sh || sh.symbol !== S.symbol || sh.tf !== S.tf || !ALGO.SYS[sh.id] || !D || D.t.length < 50) return [];
    const r = ALGO.run(sh.id, { ...D }, { symbol: S.symbol }), A = ALGO.SYS[sh.id], out = [];
    for (const t of r.trades.slice(-150)) {
      out.push({ time: t.t0, position: t.dir > 0 ? 'belowBar' : 'aboveBar', color: '#7c4dff', shape: t.dir > 0 ? 'arrowUp' : 'arrowDown', text: `🧠${t.dir > 0 ? '▲' : '▼'}`, size: 1.2 });
      out.push({ time: t.t1, position: t.dir > 0 ? 'aboveBar' : 'belowBar', color: t.ret > 0 ? '#00c853' : '#ff1744', shape: 'circle', text: `${t.ret > 0 ? '✓' : '✗'} ${(100 * t.ret).toFixed(2)}%`, size: 0.8 });
    }
    if (r.open) out.push({ time: r.open.t0, position: r.open.dir > 0 ? 'belowBar' : 'aboveBar', color: '#ffab00', shape: r.open.dir > 0 ? 'arrowUp' : 'arrowDown', text: `🧠 ${A.name} – otvorené`, size: 1.6 });
    return out;
  }

  // ---- workspaces with 1–10 charts each: the extra charts are small copies of this page (?embed=…) -----------
  // grid per chart count: columns, rows, and whether the main chart spans both rows on the left
  const GRIDS = { 1: ['1fr', '1fr'], '2h': ['1fr 1fr', '1fr'], '2v': ['1fr', '1fr 1fr'], 3: ['1.6fr 1fr', '1fr 1fr', 1], 4: ['1fr 1fr', '1fr 1fr'], 5: ['1.4fr 1fr 1fr', '1fr 1fr', 1],
                  6: ['1fr 1fr 1fr', '1fr 1fr'], 7: ['1.4fr 1fr 1fr 1fr', '1fr 1fr', 1], 8: ['repeat(4,1fr)', '1fr 1fr'], 9: ['repeat(3,1fr)', 'repeat(3,1fr)'], 10: ['repeat(5,1fr)', '1fr 1fr'] };
  const PANE_TFS = ['15m', '1h', '4h', '1d', '1m', '5m', '30m', '1w', '3m'];
  const layoutKey = L => (L.n === 2 ? '2' + L.two : String(L.n));
  function workspaces() {
    if (!Array.isArray(S.workspaces) || !S.workspaces.length) { S.workspaces = [{ id: 'w1', name: 'Plocha 1', layout: S.layout, main: { symbol: S.symbol, tf: S.tf } }]; S.wsId = 'w1'; }
    const ws = S.workspaces.find(w => w.id === S.wsId) || S.workspaces[0];
    S.wsId = ws.id; S.layout = ws.layout;
    return ws;
  }
  function paneDefaults(L) {
    const ids = (META.symbols || []).map(s => s.id);
    for (let i = 0; i < nTotal(L) - 1; i++) if (!L.panes[i]) L.panes[i] = { tf: PANE_TFS[i % PANE_TFS.length], symbol: ids[(i + 1) % Math.max(1, ids.length)] || S.symbol };
  }
  function applyLayout() {
    if (EMBED) return;
    const ws = workspaces(), L = S.layout, wrap = $('#mainCell') || $('#chartWrap');
    paneDefaults(L);
    let grid = $('#paneGrid');
    if (!grid) { grid = document.createElement('div'); grid.id = 'paneGrid'; wrap.parentNode.insertBefore(grid, wrap); grid.appendChild(wrap); }
    const [cols, rows, span] = GRIDS[layoutKey(L)] || GRIDS[1];
    const scroll = pageScroll(), A = SCR();
    grid.classList.toggle('scroll', scroll);
    if (scroll) { scrollRows(grid, L, cols, rows); wrap.style.gridRow = span ? 'span 2' : ''; }
    else { const g = gridSizes(L, cols, rows); grid.style.gridTemplateColumns = g.c.map(v => +v.toFixed(2) + 'fr').join(' '); grid.style.gridTemplateRows = g.r.map(v => +v.toFixed(2) + 'fr').join(' '); grid.style.gridAutoRows = ''; wrap.style.gridRow = span ? 'span 2' : ''; }
    if (chart) chart.applyOptions({ handleScale: { mouseWheel: !scroll } });
    eachPane(w => w.NX_pageScroll && w.NX_pageScroll(scroll));
    if (grid.dataset.ws !== ws.id) { $$('iframe.pane', grid).forEach(f => f.remove()); grid.dataset.ws = ws.id; }
    const want = Math.max(0, Math.min(15, nTotal(L) - 1)), frames = $$('iframe.pane', grid);
    frames.forEach((f, i) => { if (i >= want) f.remove(); });
    for (let i = frames.length; i < want; i++) {
      const p = L.panes[i], f = document.createElement('iframe');
      f.className = 'pane'; f.dataset.i = i; f.title = `Graf ${i + 2}`;
      f.src = `./?embed=${encodeURIComponent(ws.id)}-${i + 2}&i=${i}${L.hideBars ? '&bar=0' : ''}&symbol=${encodeURIComponent(L.sync ? S.symbol : p.symbol || S.symbol)}&tf=${encodeURIComponent(p.tf)}`;
      grid.appendChild(f);
    }
    $('#bLayout').classList.toggle('on', L.n > 1 || S.workspaces.length > 1);
    setTimeout(fitToolbar, 50);
    requestAnimationFrame(paintSplits);
    let ga = $('#gAdd');
    if (scroll && !ga) {
      ga = document.createElement('div'); ga.id = 'gAdd'; ga.className = 'no-chart'; document.body.appendChild(ga);
      ga.innerHTML = '<button data-g="+" title="Pridať ďalší graf pod">＋ graf pod</button><button data-g="-" title="Odobrať posledný graf pod">−</button>';
      ga.onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; const L = S.layout, add = b.dataset.g === '+';
        L.more = Math.max(1, Math.min(16 - L.n, (L.more ?? 2) + (add ? 1 : -1))); save(); applyLayout();
        if (add) setTimeout(() => { const g = $('#paneGrid'); if (g) g.scrollTo({ top: g.scrollHeight, behavior: 'smooth' }); }, 250); };
    } else if (!scroll && ga) ga.remove();
  }
  // scroll mode: the rows of the normal layout fill the screen exactly as without scrolling; S.layout.more charts follow below
  const nTotal = L => L.n + (SCR(L).on ? (L.more ?? 2) : 0);
  function scrollRows(grid, L, cols, rows) {
    const g = gridSizes(L, cols, rows), gap = parseFloat(getComputedStyle(grid).rowGap) || 3, R = g.r.length, sum = g.r.reduce((a, b) => a + b, 0) || 1, H = grid.clientHeight || innerHeight, avail = H - gap * (R - 1);
    grid.style.gridTemplateColumns = g.c.map(v => +v.toFixed(2) + 'fr').join(' ');
    grid.style.gridTemplateRows = g.r.map(v => Math.max(150, Math.floor(avail * v / sum)) + 'px').join(' ');
    grid.style.gridAutoRows = Math.max(200, Math.floor(avail / R)) + 'px';
  }
  const scrInfo = () => { try { return EMBED ? parent.NX_scrollInfo() : { on: !!SCR().on, more: S.layout.more ?? 2 }; } catch (e) { return { on: false, more: 2 }; } };
  window.NX_scrollInfo = () => ({ on: !!SCR().on, more: S.layout.more ?? 2 });
  window.NX_setScroll = (on, more) => { if (more !== undefined) S.layout.more = more; if (on !== undefined && on !== !!SCR().on) setPageScroll(on); else { save(); applyLayout(); } };
  const setScroll = (on, more) => { if (EMBED) { try { parent.NX_setScroll(on, more); } catch (e) {} } else window.NX_setScroll(on, more); };
  // v62: drag the border between two charts to make them wider / narrower (columns) or taller / shorter (rows);
  // saved per workspace layout in S.layout.sz {k: layout key, c: [], r: []}; double click on a border = even again
  const expandT = t => String(t).replace(/repeat\((\d+),\s*([^)]+)\)/g, (m, n, v) => Array(+n).fill(v.trim()).join(' ')).trim().split(/\s+/).map(v => parseFloat(v) || 1);
  function gridSizes(L, cols, rows) {
    const z = L.sz && L.sz.k === layoutKey(L) ? L.sz : null, c = expandT(cols), r = expandT(rows);
    return { c: z && Array.isArray(z.c) && z.c.length === c.length ? z.c : c, r: z && Array.isArray(z.r) && z.r.length === r.length ? z.r : r };
  }
  function paintSplits() {
    const grid = $('#paneGrid'); if (!grid || EMBED) return;
    $$('.gsplit', grid).forEach(x => x.remove());
    if (grid.classList.contains('scroll')) { const [cols, rows] = GRIDS[layoutKey(S.layout)] || GRIDS[1]; scrollRows(grid, S.layout, cols, rows); }
    setTimeout(fitToolbar, 60);
    if (grid.classList.contains('scroll') || S.layout.n < 2) return;
    const cs = getComputedStyle(grid), cw = cs.gridTemplateColumns.split(' ').map(parseFloat), rh = cs.gridTemplateRows.split(' ').map(parseFloat), gap = parseFloat(cs.columnGap) || 3;
    const span = (GRIDS[layoutKey(S.layout)] || [])[2];
    const mk = (kind, i, pos, from) => {
      const d = document.createElement('div'); d.className = 'gsplit no-chart ' + kind;
      d.title = kind === 'col' ? 'Ťahaj = širší / užší graf · dvojklik = rovnako' : 'Ťahaj = vyšší / nižší graf · dvojklik = rovnako';
      if (kind === 'col') d.style.left = pos + 'px'; else { d.style.top = pos + 'px'; d.style.left = from + 'px'; }
      d.onpointerdown = e => dragSplit(e, d, kind, i, kind === 'col' ? cw : rh, pos);
      d.ondblclick = () => { delete S.layout.sz; save(); applyLayout(); };
      grid.appendChild(d);
    };
    let x = 0; for (let i = 0; i < cw.length - 1; i++) { x += cw[i]; mk('col', i, x + gap * i + gap / 2); }
    let y = 0; for (let i = 0; i < rh.length - 1; i++) { y += rh[i]; mk('row', i, y + gap * i + gap / 2, span ? cw[0] + gap : 0); }
  }
  function dragSplit(e, el, kind, i, sizes, pos0) {
    if (e.button !== 0) return;
    e.preventDefault();
    const grid = $('#paneGrid'), s = sizes.slice(), a = s[i], b = s[i + 1], start = kind === 'col' ? e.clientX : e.clientY, MIN = 140;
    el.setPointerCapture(e.pointerId); el.classList.add('drag'); grid.classList.add('dragging');
    const put = () => { const t = s.map(v => Math.round(v) + 'fr').join(' '); if (kind === 'col') grid.style.gridTemplateColumns = t; else grid.style.gridTemplateRows = t; };
    el.onpointermove = ev => {
      const d = Math.max(Math.min(0, MIN - a), Math.min(Math.max(0, b - MIN), (kind === 'col' ? ev.clientX : ev.clientY) - start));
      s[i] = a + d; s[i + 1] = b - d; put(); el.style[kind === 'col' ? 'left' : 'top'] = (pos0 + d) + 'px';
    };
    el.onpointerup = el.onpointercancel = () => {
      el.onpointermove = el.onpointerup = el.onpointercancel = null; grid.classList.remove('dragging');
      const cs = getComputedStyle(grid), L = S.layout;
      L.sz = { k: layoutKey(L), c: cs.gridTemplateColumns.split(' ').map(v => Math.round(parseFloat(v))), r: cs.gridTemplateRows.split(' ').map(v => Math.round(parseFloat(v))) };
      save(); paintSplits();
    };
  }
  if (!EMBED && window.ResizeObserver) { let rt = null; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(paintSplits, 120); }).observe(document.body); }
  const panes = () => $$('#paneGrid iframe.pane');
  // close one extra chart: the charts after it move up and take their own settings (localStorage key per position) with them
  window.NX_closePane = i => {
    const ws = workspaces(), L = S.layout; if (EMBED || !(L.n > 1) || i < 0 || i >= L.n - 1) return;
    $$('#paneGrid iframe.pane').forEach(fr => fr.remove());
    const key = k => NSK + ':pane' + ws.id + '-' + (k + 2);
    for (let k = i; k < L.n - 2; k++) { const v = localStorage.getItem(key(k + 1)); if (v === null) localStorage.removeItem(key(k)); else localStorage.setItem(key(k), v); }
    localStorage.removeItem(key(L.n - 2));
    L.panes.splice(i, 1); L.n--; if (L.n === 2 && !L.two) L.two = 'h';
    save(); applyLayout(); paintDock();
    toast(`✕ Graf zavretý · ${L.n} ${L.n === 1 ? 'graf' : L.n < 5 ? 'grafy' : 'grafov'} na ploche`);
  };
  // in the page of charts the mouse wheel scrolls the page; Ctrl + wheel zooms the chart under the mouse
  // the page of charts: each chart of the workspace full width and SCR().h % of the window high, the wheel scrolls down to the next one
  const SCR = (L = S.layout) => { const A = S.addons; return { on: !!(L.scroll ?? A.scroll), h: L.scrollH ?? A.scrollH ?? 75, cols: L.scrollCols ?? A.scrollCols ?? 1 }; };
  function pageScroll() { if (EMBED) { try { return !!parent.NX_isPageScroll(); } catch (e) { return false; } } return !!(SCR().on && nTotal(S.layout) > 1); }
  window.NX_isPageScroll = () => pageScroll();
  window.NX_pageScroll = on => { if (chart) chart.applyOptions({ handleScale: { mouseWheel: !on } }); };
  $('#chartWrap').addEventListener('wheel', e => {
    if (!chart || !pageScroll()) return;
    if (!e.ctrlKey) { if (EMBED) { e.preventDefault(); try { parent.document.querySelector('#paneGrid').scrollBy({ top: e.deltaY, behavior: 'auto' }); } catch (x) {} } return; }   // a small chart passes the wheel to the page
    e.preventDefault(); const ts = chart.timeScale(); ts.applyOptions({ barSpacing: Math.max(1, Math.min(CS_LIM.spacing[1], ts.options().barSpacing * (e.deltaY < 0 ? 1.12 : 0.89))) });
  }, { passive: false, capture: true });
  function setPageScroll(on, L = S.layout) {
    L.scroll = on;
    if (on && L.more === undefined) L.more = 2;
    if (L !== S.layout) { save(); return; }
    save(); applyLayout(); paintAddonsBtn();
    toast(on ? `📜 Pod grafmi pribudlo ${S.layout.more} ďalších – roluj kolieskom nadol, Ctrl + koliesko = zoom` : 'Rolovanie vypnuté – len grafy na obrazovke');
  }
  const eachPane = fn => panes().forEach(f => { try { fn(f.contentWindow); } catch (e) {} });
  window.NX_paneChanged = (i, x) => {
    const p = S.layout.panes[i]; if (!p) return;
    if (x.symbol && x.symbol !== S.symbol && S.layout.sync) { S.layout.sync = false; toast('🔗 Synchronizácia symbolu vypnutá pre túto plochu – každý graf si drží svoj symbol'); }
    Object.assign(p, x); save();
  };
  // a workspace with `own` keeps its own indicators, functions and drawings (◻ Čistý graf starts with nothing on);
  // the other workspaces share one set, parked in S.wsShared while an own one is open
  const OWN_KEYS = ['studies', 'auto', 'range', 'ob', 'heat', 'fork', 'prob', 'pat', 'ideas', 'bubbles', 'tint', 'drawings', 'tradeMarks', 'look', 'bgImg', 'type', 'renko', 'crosshair', 'legend', 'hideStudies', 'zoom'];
  const snapOwn = () => JSON.parse(JSON.stringify(Object.fromEntries(OWN_KEYS.map(k => [k, k === 'studies' ? studies.filter(x => !x.temp) : S[k]]))));
  const cleanState = () => ({ studies: [], auto: { ...S.auto, on: false }, range: { ...S.range, on: false }, ob: { ...S.ob, on: false }, heat: { ...S.heat, on: false }, prob: { ...S.prob, on: false }, pat: { ...S.pat, on: false }, fork: { ...S.fork, on: false }, ideas: { ...S.ideas, on: false },
    bubbles: { ...S.bubbles, on: false }, tint: { ...S.tint, on: false }, drawings: {}, tradeMarks: false });
  function applyOwn(st) {
    if (!('ob' in st)) S.ob = clone(DEF.ob); if (!('heat' in st)) S.heat = clone(DEF.heat); if (!('prob' in st)) S.prob = clone(DEF.prob); if (!('pat' in st)) S.pat = clone(DEF.pat);          // workspaces saved before v79 must not take the order blocks of the previous one
    for (const k of OWN_KEYS) if (k in st) S[k] = DEF[k] && typeof DEF[k] === 'object' && !Array.isArray(DEF[k]) ? merge(DEF[k], st[k]) : st[k];
    studies = (S.studies || []).map(KS.normalize).filter(Boolean);
  }
  // v44: no more shared set – each workspace gets its own copy (old ◻ clean ones keep the ◻ mark)
  if (!EMBED && !S.wsOwnAll) {
    const curW = workspaces(), shared = S.wsShared || snapOwn();
    S.workspaces.forEach(w => { if (w.own) w.clean = true; else if (w !== curW) w.own = JSON.parse(JSON.stringify(shared)); });
    if (!curW.own) curW.own = snapOwn();
    delete S.wsShared; S.wsOwnAll = 1; LS.set(KEY, S);
  }
  function switchWorkspace(id) {
    const cur = workspaces();
    cur.main = { symbol: S.symbol, tf: S.tf };
    cur.own = snapOwn();
    loadWs(id);
  }
  function loadWs(id) {
    S.wsId = id;
    const ws = workspaces();
    if (!ws.own) ws.own = snapOwn();
    applyOwn(ws.own); colorsSent = JSON.stringify(colorsOf(S));   // the new workspace's colours are not pushed to the old one's charts
    const m = ws.main, go = m && (m.symbol !== S.symbol || m.tf !== S.tf);
    if (go) Object.assign(S, { symbol: m.symbol || S.symbol, tf: m.tf || S.tf });      // before the layout: synced charts open with this symbol
    save(); applyLayout();
    if (go) setAndReload({ symbol: S.symbol, tf: S.tf });
    else { applyToolbar(); tlKey = ''; buildChart(); }
    applyBg(); applyBright(); applyView(); applyLegendScale();
    paintDock();
    toast(`▦ ${ws.name} · ${S.layout.n} ${S.layout.n === 1 ? 'graf' : S.layout.n < 5 ? 'grafy' : 'grafov'}`);
  }
  // what is shown around every chart: price scale, time scale, legend, toolbar
  function applyView() {
    document.body.classList.toggle('no-legend', !!S.look.hideLegend);
    if (chart) chart.applyOptions({ rightPriceScale: { visible: !S.look.hideScale }, timeScale: { visible: !S.look.hideTime } });
  }
  function setView(o, all) {
    if ('scale' in o) S.look.hideScale = !o.scale;
    if ('time' in o) S.look.hideTime = !o.time;
    if ('legend' in o) S.look.hideLegend = !o.legend;
    if ('bar' in o && !EMBED && all === 'main') { S.cbar = !!o.bar; applyToolbar(); }
    else if ('bar' in o && EMBED) { if (o.bar) { if (S.toolbar === 'hidden') S.toolbar = S.lastToolbar && S.lastToolbar !== 'hidden' ? S.lastToolbar : 'top'; } else if (S.toolbar !== 'hidden') { S.lastToolbar = S.toolbar; S.toolbar = 'hidden'; } applyToolbar(); }
    if ('symbol' in o) S.legend.symbol = !!o.symbol;
    if ('studies' in o) S.legend.studies = !!o.studies;
    save(); applyView(); if ('symbol' in o || 'studies' in o) buildChart();
    if (all === true) eachPane(w => w.NX_view(o));
  }
  window.NX_view = o => setView(o);
  function layoutMenu(anchor) {
    const L = () => S.layout;
    const html = () => { const ws = workspaces(), cur = layoutKey(L());
      return `<div class="sec">Plochy <small class="muted">(Alt+1…9)</small></div>
      <div class="ws-list">${S.workspaces.map((w, k) => `<div class="ws-it ${w === ws ? 'on' : ''}" data-ws="${w.id}"><b${w.color ? ` style="color:${esc(w.color)}"` : ""}>${k + 1}</b><span class="grow">${w.clean ? '◻ ' : ''}${esc(w.name)}</span><small>${w.layout.n} ${w.layout.n === 1 ? 'graf' : 'gr.'}</small>
        <button class="ib" data-wsr="${w.id}" title="Premenovať">✎</button>${S.workspaces.length > 1 ? `<button class="ib" data-wsd="${w.id}" title="Zmazať plochu">🗑</button>` : ''}</div>`).join('')}
        <div class="ws-it add" data-wsnew>＋ Nová plocha</div>
        <div class="ws-it add" data-wssave>💾 Uložiť / načítať rozloženie… <small class="muted">Ctrl+S</small></div></div>
      <div class="sec">Počet grafov na tejto ploche</div>
      <label class="it"><input type="checkbox" data-lyscr ${SCR().on ? 'checked' : ''}><span class="grow">📜 Grafy pod sebou – rolovať nadol (veľké grafy)</span></label>
      <div class="lay-pick">${['1', '2h', '2v', '3', '4', '5', '6', '7', '8', '9', '10'].map(k => `<span data-ly="${k}" class="${cur === k ? 'on' : ''}">${k === '2h' ? '2 ⇆' : k === '2v' ? '2 ⇅' : k}</span>`).join('')}</div>
      <label class="it"><input type="checkbox" data-dock ${(S.wsDock || {}).on !== false ? 'checked' : ''}><span class="grow">Prepínač plôch priamo na obrazovke (dok)</span></label>
      <div class="it" data-dockcfg><span class="ic">⚙</span><span class="grow">Prepínač plôch: veľkosť, farby, karty hore / v bočnom paneli…</span></div>
      <div class="sec">Zobraziť pri grafoch</div>
      <div class="vw-grid">${[['scale', 'Cenová os', !S.look.hideScale], ['time', 'Čas a dátum', !S.look.hideTime], ['legend', 'Legenda', !S.look.hideLegend], ['bar', 'Panel malých grafov', !L().hideBars], ['symbol', 'Symbol', S.legend.symbol], ['studies', 'Zoznam indikátorov', S.legend.studies]].map(([k, n, on]) => `<label><input type="checkbox" data-vw="${k}" ${on ? 'checked' : ''}> ${n}</label>`).join('')}</div>
      <div class="muted" style="font-size:11px;padding:4px 12px 6px">Pravý klik do grafu = skryť / zobraziť osi a panel len v ňom. Obchody, SL / TP aj značky vidíš vo všetkých grafoch.</div>`; };
    const rerender = m => { m.innerHTML = html(); bind(m); };
    const bind = m => {
      $$('[data-ws]', m).forEach(x => x.onclick = e => { if (e.target.closest('button')) return; if (x.dataset.ws !== S.wsId) { switchWorkspace(x.dataset.ws); rerender(m); } });
      $$('[data-wsr]', m).forEach(x => x.onclick = () => { const w = S.workspaces.find(y => y.id === x.dataset.wsr), n = prompt('Názov plochy', w.name); if (n && n.trim()) { w.name = n.trim().slice(0, 30); save(); rerender(m); } });
      $$('[data-wsd]', m).forEach(x => x.onclick = () => { const w = S.workspaces.find(y => y.id === x.dataset.wsd); if (!confirm(`Zmazať plochu „${w.name}“?`)) return;
        S.workspaces = S.workspaces.filter(y => y !== w); if (S.wsId === w.id) switchWorkspace(S.workspaces[0].id); else save(); rerender(m); });
      $('[data-wsnew]', m).onclick = () => { newWorkspace(false); rerender(m); };
      $('[data-wssave]', m).onclick = () => { closeMenu(); NEXUS.openApp('saves'); };
      $('[data-dockcfg]', m).onclick = () => { const D = dockCfg(); D.on = true; save(); paintDock(); closeMenu(); dockMenu($('#bLayout')); };
      const ls = $('[data-lyscr]', m); if (ls) ls.onchange = () => { setPageScroll(ls.checked); rerender(m); };
      $$('[data-ly]', m).forEach(x => x.onclick = () => { const k = x.dataset.ly; L().n = k === '2h' || k === '2v' ? 2 : +k; L().two = k === '2v' ? 'v' : 'h'; save(); applyLayout(); rerender(m); });
      $$('[data-vw]', m).forEach(x => x.onchange = () => {
        if (x.dataset.vw === 'bar') { L().hideBars = !x.checked; save(); eachPane(w => w.NX_view({ bar: x.checked })); return; }
        setView({ [x.dataset.vw]: x.checked }, true);
      });
      const dk = $('[data-dock]', m); if (dk) dk.onchange = () => { S.wsDock = { ...(S.wsDock || {}), on: dk.checked }; save(); paintDock(); };
      const sy = $('[data-sync]', m); if (sy) sy.onchange = () => { L().sync = sy.checked; save(); if (L().sync) eachPane(w => w.NX_setSymbol(S.symbol)); rerender(m); };
      $$('[data-psym]', m).forEach(x => x.onchange = () => { const i = +x.dataset.psym; L().panes[i].symbol = x.value; save(); const f = panes()[i]; try { f.contentWindow.NX_setSymbol(x.value); } catch (e) {} });
      $$('[data-ptf]', m).forEach(x => x.onchange = () => { const i = +x.dataset.ptf; L().panes[i].tf = x.value; save(); const f = panes()[i]; try { f.contentWindow.NX_setTf(x.value); } catch (e) {} });
    };
    openMenu(anchor, html(), bind, { side: side(), cls: 'lay-menu' });
  }
  $('#bLayout').onclick = e => layoutMenu(e.currentTarget);
  window.NX_layoutMenu = () => { closeMenu(); layoutMenu($('#bLayout')); };
  // ---- 💾 saves: the whole chart setup (workspaces, charts, indicators, drawings, look) under a name and date/time ------
  // On the server per name (api/saves/{labeler}); without a name only in this browser (localStorage nxsaves).
  // Accounts, chat, board, robot and window positions are not part of a save and stay as they are when one is loaded.
  const SAVE_SKIP = ['wsPresets', 'alerts', 'scripts', 'accounts', 'accountId', 'account', 'chat', 'news', 'board', 'robot', 'labeler', 'savedAt', 'idea', 'folders', 'nexus', 'algo', 'mirrorOf', 'flow'];
  const saveName = () => `Uloženie ${new Date().toLocaleString('sk-SK', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
  function snapSave() {
    const cur = workspaces(); cur.main = { symbol: S.symbol, tf: S.tf }; cur.own = snapOwn();
    save();
    const state = JSON.parse(JSON.stringify(persisted(), (k, v) => (k[0] === '_' ? undefined : v))); SAVE_SKIP.forEach(k => delete state[k]);
    const ids = S.workspaces.map(w => `${NSK}:pane${w.id}-`), panes = {};    // the small charts of every workspace keep their own settings
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (ids.some(p => k.startsWith(p))) panes[k] = localStorage.getItem(k); }
    const info = { symbol: S.symbol, tf: S.tf, ws: S.workspaces.length, charts: S.workspaces.reduce((n, w) => n + (w.layout.n || 1), 0),
      studies: studies.filter(s => !s.temp).length, drawings: Object.values(S.drawings || {}).reduce((n, a) => n + (Array.isArray(a) ? a.length : 0), 0) };
    return { data: { v: 1, state, panes, presets: clone(S.wsPresets || []) }, info };
  }
  const SV = {
    remote: () => !!S.labeler,
    url: id => `api/saves/${encodeURIComponent(S.labeler)}${id ? '/' + id : ''}`,
    local: () => LS.get('nxsaves', []),
    async req(method, id, body) {
      const r = await fetch(SV.url(id), { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || r.status);
      return r.json();
    },
    async list() { return SV.remote() ? SV.req('GET') : SV.local().map(({ data, ...x }) => x); },
    async get(id) { return SV.remote() ? SV.req('GET', id) : SV.local().find(x => x.id === id); },
    async put(id, body) {      // id = null → a new save
      if (SV.remote()) return id ? SV.req('PUT', id, body) : SV.req('POST', null, body);
      const L = SV.local(), now = new Date().toISOString();
      let x = id && L.find(y => y.id === id);
      if (!x) { x = { id: Date.now().toString(36), created_at: now }; L.unshift(x); }
      Object.assign(x, body, { updated_at: now });
      try { localStorage.setItem('nxsaves', JSON.stringify(L)); } catch (e) { throw new Error('v prehliadači už nie je miesto – zadaj meno v Chamel → Účet, uloženia pôjdu na server'); }
      const { data, ...pub } = x; return pub;
    },
    async del(id) { if (SV.remote()) return SV.req('DELETE', id); LS.set('nxsaves', SV.local().filter(x => x.id !== id)); },
  };
  // ⏱ automatic backups: before a save is loaded and at the first start of a new version; only the newest three of these are kept
  const AUTO = '⏱ ';
  async function backup(name) {
    const x = await SV.put(null, { name: `${name} · ${new Date().toLocaleString('sk-SK', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}`, ...snapSave() });
    const old = (await SV.list()).filter(y => y.name.startsWith(AUTO) && y.id !== x.id).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(2);
    for (const y of old) await SV.del(y.id);
    return x;
  }
  if (!EMBED) setTimeout(() => {
    const v = ((($('script[src*="app.js"]') || {}).src || '').match(/v=(\d+)/) || [])[1], k = NSK + ':ver';
    if (v && LS.get(k, '') !== v) backup(`${AUTO}Verzia ${v}`).then(() => LS.set(k, v)).catch(() => {});
  }, 12000);
  const saves = {
    remote: SV.remote, list: SV.list, defaultName: saveName,
    async create(name) { const x = await SV.put(null, { name: (name || '').trim().slice(0, 60) || saveName(), ...snapSave() }); toast(`💾 Uložené: ${x.name}`); return x; },
    async overwrite(id) { const x = await SV.put(id, snapSave()); toast(`💾 Prepísané: ${x.name}`); return x; },
    rename: (id, name) => SV.put(id, { name: name.trim().slice(0, 60) }),
    del: SV.del,
    async load(id) {
      const x = await SV.get(id); if (!x || !x.data || !x.data.state) throw new Error('uloženie je prázdne');
      if (mirror) { clearInterval(mirror.t); Object.assign(S, mirror.own); mirror = null; }
      await backup('⏱ Pred načítaním').catch(() => {});                             // a wrong click can always be taken back
      $$('#paneGrid iframe.pane').forEach(f => f.remove());                          // closed first, so they cannot save over the loaded settings
      const keep = Object.fromEntries(SAVE_SKIP.filter(k => k in S).map(k => [k, S[k]]));
      keep.wsPresets = [...(S.wsPresets || []), ...(x.data.presets || []).filter(p => !(S.wsPresets || []).some(q => q.id === p.id))];   // presets are only added, never lost
      S = merge(DEF, { ...x.data.state, ...keep, mirrorOf: '', savedAt: Date.now() });
      studies = (S.studies || []).map(KS.normalize).filter(Boolean);
      Object.keys(localStorage).filter(k => k.startsWith(NSK + ':pane')).forEach(k => localStorage.removeItem(k));
      Object.entries(x.data.panes || {}).forEach(([k, v]) => { try { localStorage.setItem(k.replace(/^nx2(v[0-9]+)?:pane/, NSK + ':pane'), v); } catch (e) {} });
      LS.set(KEY, S);
      if (S.labeler) await fetch(`api/prefs/${encodeURIComponent(S.labeler)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S) }).catch(() => {});
      toast(`↺ Načítavam: ${x.name}…`); setTimeout(() => location.reload(), 300);
    },
  };
  // ---- 💾 in the top panel: name it and save; a save opens its own small window (load all / only the look, overwrite, rename, file, delete)
  const svWhen = x => { const d = new Date(x.updated_at || x.created_at); return isNaN(d) ? '' : d.toLocaleString('sk-SK', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const svFail = e => toast('⚠ ' + (e.message || e), 4000);
  function savesMenu(anchor) {
    let list = null;
    const html = () => `<div class="sec">Uložiť nastavenia stránky</div><div class="pz-new"><input data-svn maxlength="60" placeholder="Názov, napr. Tmavé zlato"><button class="btn sm pri" data-svs>Uložiť</button></div>
      <div class="muted pz-no">Farby, pozadie, grafy, plochy, presety, indikátory, algoritmy aj kresby. ${SV.remote() ? 'Uložené na serveri pod menom ' + esc(S.labeler) + '.' : 'Uložené v tomto prehliadači.'}</div>
      <div class="sec">Uložené</div>${list === null ? '<div class="muted pz-no">Načítavam…</div>' : list.map(x => `<div class="it" data-svi="${esc(x.id)}"><span class="grow">${esc(x.name)}</span><small>${svWhen(x)}</small><span class="car-r">›</span></div>`).join('') || '<div class="muted pz-no">Zatiaľ nič.</div>'}
      <div class="sep"></div><div class="it" data-svf><span class="ic">📂</span><span class="grow">Načítať zo súboru…</span></div>`;
    const bind = m => {
      const inp = $('[data-svn]', m), add = () => saves.create(inp.value).then(refresh).catch(svFail);
      $('[data-svs]', m).onclick = add; inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') add(); };
      $$('[data-svi]', m).forEach(x => x.onclick = x.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); const s = list.find(y => String(y.id) === x.dataset.svi); closeMenu(); if (s) saveDetail(anchor, s); });
      $('[data-svf]', m).onclick = () => { closeMenu(); saveFromFile(anchor); };
    };
    const m = openMenu(anchor, html(), bind, { cls: 'pz-menu sv-menu' });
    const refresh = async () => { list = await SV.list(); if (m && m.isConnected) { const v = $('[data-svn]', m), keep = list.length && v ? '' : v && v.value; m.innerHTML = html(); bind(m); if (keep) $('[data-svn]', m).value = keep; } };
    if (m) refresh().catch(e => { list = []; m.innerHTML = html(); bind(m); svFail(e); });
  }
  function saveDetail(anchor, s) {
    const i = s.info || {}, n = (v, a, b, c) => `${v} ${v === 1 ? a : v > 1 && v < 5 ? b : c}`;
    openMenu(anchor, `<div class="it alg-back" data-c="back"><span class="ic">‹</span><span class="grow">Uloženia</span></div><div class="pz-h"><b>${esc(s.name)}</b><small>${svWhen(s)}</small></div>
      <div class="muted pz-no">${n(i.ws || 1, 'plocha', 'plochy', 'plôch')} · ${grafov(i.charts || 1)} · ${n(i.studies || 0, 'indikátor', 'indikátory', 'indikátorov')} · ${n(i.drawings || 0, 'kresba', 'kresby', 'kresieb')}</div>
      ${item('load', '↺', 'Načítať všetko')}${item('look', '🎨', 'Načítať iba farby a vzhľad')}<div class="sep"></div>${item('over', '⟳', 'Prepísať terajším nastavením')}${item('ren', '✎', 'Premenovať')}${item('file', '⬇', 'Stiahnuť do súboru')}${item('del', '🗑', 'Zmazať')}`, m => bindItems(m, {
      back: () => savesMenu(anchor),
      load: () => { if (confirm(`Načítať „${s.name}“? Terajšie nastavenie sa najprv samo zálohuje.`)) saves.load(s.id).catch(svFail); },
      look: () => SV.get(s.id).then(x => { const st = x.data && x.data.state; if (!st) throw new Error('uloženie je prázdne'); lookPatch(merge(Object.fromEntries(LOOK_KEYS.map(k => [k, DEF[k]])), Object.fromEntries(LOOK_KEYS.filter(k => k in st).map(k => [k, st[k]]))))(S); save(); applyBg(); applyBright(); applyToolbar(); applyView(); applyLegendScale(); buildChart(); toast(`🎨 Vzhľad z „${s.name}“ · späť: ↶`); }).catch(svFail),
      over: () => { if (confirm(`Prepísať „${s.name}“ terajším nastavením?`)) saves.overwrite(s.id).then(() => savesMenu(anchor)).catch(svFail); },
      ren: () => { const v = prompt('Nový názov', s.name); if (v && v.trim()) SV.put(s.id, { name: v.trim().slice(0, 60) }).then(() => savesMenu(anchor)).catch(svFail); },
      file: () => SV.get(s.id).then(x => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ chamel: 1, name: x.name, info: x.info, data: x.data })], { type: 'application/json' })); a.download = `chamel-${x.name.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }).catch(svFail),
      del: () => { if (confirm(`Zmazať uloženie „${s.name}“?`)) SV.del(s.id).then(() => savesMenu(anchor)).catch(svFail); },
    }), { cls: 'pz-menu sv-menu' });
  }
  async function saveTextIn(text, anchor) {
    let j; try { j = JSON.parse(text); } catch (e) { throw new Error('toto nie je súbor s nastavením'); }
    if (!j || !j.data || !j.data.state || typeof j.data.state !== 'object') throw new Error('toto nie je súbor s nastavením');
    await SV.put(null, { name: String(j.name || 'Zo súboru').slice(0, 60), info: j.info || {}, data: j.data }); savesMenu(anchor); toast('📂 Pridané medzi uloženia – klikni naň a načítaj');
  }
  function saveFromFile(anchor) { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = () => { if (f.files[0]) f.files[0].text().then(t => saveTextIn(t, anchor)).catch(svFail); }; f.click(); }
  window.NX_saveText = t => saveTextIn(t, $('#bSave'));
  $('#bSave').onclick = e => savesMenu(e.currentTarget);

  // ---- Text: notes, pins, a table, callouts, pictures, posts and ideas on the chart ---------------------------
  $('#bText').onclick = e => {
    const sec = (g, name) => `<div class="sec">${name}</div>${Object.values(DR.TOOLS).filter(t => t.group === g).map(t => `<div class="it ${draw.mode === t.id ? 'on' : ''}" data-tool="${t.id}"><span class="ic tx-ic">${t.icon}</span><span class="grow">${esc(t.name)}</span></div>`).join('')}`;
    openMenu(e.currentTarget, sec('text', 'Text a poznámky') + sec('content', 'Obsah') +
      '<div class="muted" style="font-size:11px;padding:6px 12px 8px">Klikni do grafu, kam to patrí. Text upravíš dvojklikom na kresbu (alebo ⚙).</div>',
      m => $$('[data-tool]', m).forEach(x => x.onclick = () => { closeMenu(); draw.start(x.dataset.tool); }), { side: side(), cls: 'text-menu' });
  };

  // ---- 🧰 Tools: drawing, text and indicators in one menu, plus the learning area ✂ -------------------------------
  function toolsMenu(anchor) {
    const tile = (attr, ic, n, on, cls) => `<div class="tl-t ${on ? 'on' : ''} ${cls || ''}" ${attr} title="${esc(n)}"><span class="tl-ic">${ic}</span><small>${esc(n)}</small></div>`;
    const html = () => {
      const T = Object.values(DR.TOOLS), has = k => studies.some(s => s.type === k), fav = (S.favorites || []).filter(k => KS.STUDIES[k]);
      const extra = studies.map(s => s.type).filter((k, i, a) => a.indexOf(k) === i && !fav.includes(k) && KS.STUDIES[k]);
      return `<div class="tl-head"><b>🧰 Tools</b><span class="muted">kreslenie · text · indikátory</span></div>
        <div class="sec">✎ Kreslenie</div><div class="tl-grid">${T.filter(t => t.group !== 'text' && t.group !== 'content').map(t => tile(`data-tool="${t.id}"`, t.icon, t.name, draw.mode === t.id)).join('')}</div>
        <div class="sec">T Text a obsah</div><div class="tl-grid">${T.filter(t => t.group === 'text' || t.group === 'content').map(t => tile(`data-tool="${t.id}"`, t.icon, t.name, draw.mode === t.id, 'tx-ic')).join('')}</div>
        <div class="sec">ƒx Indikátory <small class="muted">klik = pridať / odobrať</small></div><div class="tl-grid">${[...fav, ...extra].map(k => tile(`data-st="${k}"`, has(k) ? '✓' : '＋', KS.STUDIES[k].name, has(k))).join('')}${tile('data-allind', 'ƒx', 'Všetky indikátory…')}</div>
        <div class="sec">🧠 Učenie, roboty, prehľad</div><div class="tl-grid">${tile('data-area', '✂', 'Uložiť oblasť do učenia')}${tile('data-feat', '🎛', 'Prehľad funkcií (on / off)')}${tile('data-alerts', '🔔', 'RSI upozornenia')}</div>`;
    };
    const bind = m => {
      $$('[data-tool]', m).forEach(x => x.onclick = () => { closeMenu(); draw.start(x.dataset.tool); });
      $$('[data-st]', m).forEach(x => x.onclick = () => { const k = x.dataset.st; if (studies.some(s => s.type === k)) { studies = studies.filter(s => s.type !== k); studiesChanged(); toast(`Odobrané: ${KS.STUDIES[k].name}`); } else addStudy(k); m.innerHTML = html(); bind(m); });
      $('[data-allind]', m).onclick = () => { closeMenu(); indMenu($('#bInd').style.display === 'none' ? anchor : $('#bInd')); };
      $('[data-area]', m).onclick = () => { closeMenu(); areaLearn(); };
      $('[data-feat]', m).onclick = () => { closeMenu(); featuresDialog(); };
      $('[data-alerts]', m).onclick = () => { closeMenu(); alertsDialog(); };
    };
    openMenu(anchor, html(), bind, { side: side(), cls: 'tools-menu' });
  }

  // ---- 🔁 the same look / candles / background / indicator style on every chart (every workspace, the small charts too) ----
  // The small charts keep their own copy of the settings (localStorage nx2:pane…); open ones reload it at once.
  const LOOK_KEYS = ['look', 'bgImg', 'type', 'renko', 'crosshair', 'legend', 'tint', 'addons'], VIEW_KEYS = ['hideScale', 'hideTime', 'hideLegend'];
  const clone = x => JSON.parse(JSON.stringify(x));
  const lookNow = () => Object.fromEntries(LOOK_KEYS.map(k => [k, S[k]]));
  const studyStyle = s => ({ type: s.type, set: clone({ inputs: s.inputs, plots: s.plots, tfs: s.tfs, out: s.out, alpha: s.alpha, overlay: s.overlay, ovH: s.ovH, topLine: s.topLine, float: s.float, box: s.box }) });
  const lookPatch = src => st => { const keep = Object.fromEntries(VIEW_KEYS.map(k => [k, (st.look || {})[k]])); for (const k of LOOK_KEYS) if (src[k] !== undefined) st[k] = clone(src[k]); st.look = { ...st.look, ...keep }; };
  const studyPatch = (style, add) => st => {
    const list = Array.isArray(st.studies) ? st.studies : (st.studies = []), same = list.filter(x => x && x.type === style.type);
    same.forEach(x => Object.assign(x, clone(style.set)));
    if (!same.length && add) list.push({ ...clone(style.set), type: style.type, visible: true });
  };
  function applyAll(what, src, add) {
    if (EMBED) { try { parent.NX_applyAll(what, clone(src), add); } catch (e) {} return; }
    const patch = what === 'func' ? (st => { for (const k in src) st[k] = clone(src[k]); }) : what === 'auto' ? (st => { st.auto = clone(src); }) : what === 'look' ? lookPatch(src) : what === 'live' ? (st => { st.look = { ...(st.look || {}), ...clone(src) }; }) : what === 'cop' ? (st => { st.look = { ...(st.look || {}), cop: src.cop }; }) : studyPatch(src, add);
    if (what === 'look' || what === 'cop' || what === 'live') { const keep = clone(S.look); patch(S); VIEW_KEYS.forEach(k => { S.look[k] = keep[k]; }); }
    else if (what === 'auto' || what === 'func') { patch(S); tlKey = ''; stKey = ''; const b = $('#bAuto'); if (b) b.classList.toggle('on', !!S.auto.on); }
    else {
      const me = { studies }; patch(me); studies = me.studies.map(KS.normalize).filter(Boolean);
    }
    // 🔁 = every chart of every workspace: the first chart of the other workspaces (their own set) and all extra charts
    const others = (S.workspaces || []).filter(w => w.id !== S.wsId && w.own); others.forEach(w => patch(w.own));
    save(); applyPanel(); applyBg(); applyBright(); applyToolbar(); applyView(); buildChart();
    const keys = Object.keys(localStorage).filter(k => k.startsWith(NSK + ':pane'));
    for (const k of keys) { const st = LS.get(k, null); if (st && typeof st === 'object') { patch(st); LS.set(k, st); } }
    eachPane(w => w.NX_reloadState && w.NX_reloadState());
    if (what === 'live') return;                                                                // its menus say it themselves
    toast(`🔁 ${what === 'func' ? '🧩 ' + (Object.keys(src).length === 1 ? ALG[Object.keys(src)[0]] : 'Algoritmy') : what === 'auto' ? '📐 Auto čiary' : what === 'look' ? 'Vzhľad, sviečky a pozadie' : what === 'cop' ? `🔆 Jas sviečok ${src.cop} %` : KS.STUDIES[src.type].name} – použité na všetky grafy vo všetkých plochách (${keys.length + others.length + 1})`);
  }
  window.NX_applyAll = applyAll;
  // on / off in 🧩 Funkcie and 🎛 goes to every chart of every workspace (open panes now, the others from their saved state)
  const getPath = (st, path) => path.split('.').reduce((o, k) => o && o[k], st);
  const setPath = (st, path, v) => { const ks = path.split('.'), last = ks.pop(); let o = st; for (const k of ks) o = o[k] && typeof o[k] === 'object' ? o[k] : (o[k] = {}); o[last] = clone(v); };
  function setPathLive(path, v) {
    if (JSON.stringify(getPath(S, path)) === JSON.stringify(v)) return;
    setPath(S, path, v); save(); tlKey = ''; stKey = '';
    if (path === 'bars') return load();
    if (path.startsWith('tfBadge')) return paintTfBadge();
    if (path === 'legend.scale') return applyLegendScale();
    if (path.startsWith('bgImg')) { applyBg(); applyAnim(); }
    buildChart(); applyTint(true); const b = $('#bAuto'); if (b) b.classList.toggle('on', !!S.auto.on);
  }
  window.NX_setPath = setPathLive;
  // saved settings of the extra charts of the open workspace (other workspaces are never touched)
  const wsPaneKeys = () => { const p = NSK + ':pane' + S.wsId + '-', a = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(p)) a.push(k); } return a; };
  function patchEvery(patch) {
    save();
    for (const k of wsPaneKeys()) { const st = LS.get(k, null); if (st && typeof st === 'object') { patch(st); LS.set(k, st); } }
  }
  // on / off of indicators and functions stays on the chart where it was changed; only the timeframe badge and the
  // "bars for all charts" choice go to the other charts – and only of this workspace
  const SYNC_WS = ['bars', 'tfBadge.on', 'legend.scale'];
  function syncAll(path, v) {
    if (!SYNC_WS.includes(path)) return;
    if (v === undefined) v = getPath(S, path);
    if (EMBED) { try { parent.NX_syncAll(path, clone(v)); } catch (e) {} return; }
    setPathLive(path, v); patchEvery(st => setPath(st, path, v));
    eachPane(w => w.NX_setPath && w.NX_setPath(path, clone(v)));
  }
  window.NX_syncAll = syncAll;
  // keys an extra chart re-reads from its saved state after 🔁 (NX_reloadState)
  const CH1_KEYS = ['studies', 'auto', 'range', 'ob', 'heat', 'fork', 'prob', 'pat', 'ideas', 'bubbles', 'tint', 'tradeMarks', 'look', 'bgImg', 'type', 'renko', 'crosshair', 'legend', 'hideStudies', 'addons'];
  window.NX_reloadState = () => { const st = LS.get(KEY, null); if (st) adoptState(st); };
  // two tabs of the app (or a tab left open) used to bring old settings back: each saves its own copy of the chart. Now a
  // tab takes what the other one saved, so its next save carries the newest settings.
  window.addEventListener('storage', e => {
    if (e.key !== KEY || !e.newValue) return;
    let st; try { st = JSON.parse(e.newValue); } catch (x) { return; }
    if (!EMBED && Array.isArray(st.workspaces)) for (const w of st.workspaces) { const m = (S.workspaces || []).find(x => x.id === w.id); if (m && w.id !== S.wsId && w.own) m.own = w.own; }
    if (!EMBED && Array.isArray(st.wsPresets)) S.wsPresets = st.wsPresets;
    if (!EMBED && st.wsId && st.wsId !== S.wsId) return;
    clearTimeout(adoptT); adoptT = setTimeout(() => adoptState(st), 200);
  });
  let adoptT = null;
  function adoptState(st) {
    for (const k of [...new Set([...LOOK_KEYS, ...CH1_KEYS])]) if (k in st) S[k] = DEF[k] && typeof DEF[k] === 'object' && !Array.isArray(DEF[k]) ? merge(DEF[k], st[k]) : st[k];
    studies = (S.studies || []).map(KS.normalize).filter(Boolean);
    if (st.tfBadge) S.tfBadge = clone(st.tfBadge);
    tlKey = ''; stKey = ''; const b = $('#bAuto'); if (b) b.classList.toggle('on', !!S.auto.on);
    applyPanel(); applyBg(); applyBright(); applyToolbar(); applyView(); applyLegendScale(); buildChart();
  }
  function applyStudyAll(s) {
    const add = confirm(`Nastavenia ${KS.STUDIES[s.type].name} použiť vo všetkých grafoch.\n\nOK = pridať ${KS.STUDIES[s.type].name} aj do grafov, kde ešte nie je\nZrušiť = iba tam, kde už je`);
    applyAll('study', studyStyle(s), add);
  }
  [document, UI.layer].filter(Boolean).forEach(t => t.addEventListener('click', e => { if (e.target.closest('[data-allc]') && (UI.layer || !e.target.closest('.pane-layer'))) applyAll('look', lookNow()); }));   // a small chart's window sends its own look

  // ---- ⏱ floating timeframe badge with the countdown to the bar close (each chart has its own; drag = move, click = timeframe menu)
  // look (v88): op = visibility of the whole badge, col = text ('' = default), bg / bgOp = background, line = frame, tf / cd = which part, soon = orange at the end
  const TFB_DEF = { on: true, x: null, y: null, size: 100, op: 100, tf: true, cd: true, col: '', bg: '', bgOp: 55, line: true, soon: true, pin: false };
  const tfB = () => { const B = S.tfBadge = S.tfBadge || {}; for (const k in TFB_DEF) if (B[k] === undefined) B[k] = TFB_DEF[k]; return B; };   // always the same object
  const fmtLeft = sec => { const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), x = sec % 60, p = v => String(v).padStart(2, '0');
    return d ? `${d}d ${p(h)}:${p(m)}` : h ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`; };
  function paintTfBadge() {
    const B = tfB(), wrap = $('#chartWrap'); let b = $('#tfBadge');
    if (!B.on) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('div'); b.id = 'tfBadge'; b.className = 'no-chart';
      b.innerHTML = '<b class="tfb-tf"></b><span class="tfb-cd"></span>';
      wrap.appendChild(b);
      b.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); tfbMenu({ clientX: e.clientX, clientY: e.clientY }); });
      let d = null;
      b.addEventListener('pointerdown', e => { if (e.button !== 0) return; const r = b.getBoundingClientRect(), W = wrap.getBoundingClientRect(); d = { x: e.clientX, y: e.clientY, ox: r.left - W.left, oy: r.top - W.top, W, moved: false }; b.setPointerCapture(e.pointerId); e.preventDefault(); e.stopPropagation(); });
      b.addEventListener('pointermove', e => { if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.moved && Math.hypot(dx, dy) < 4) return; d.moved = true;
        const B = tfB(); B.pin = false; B.x = clampN(0, 100 * (d.ox + dx) / d.W.width, 100 - 100 * b.offsetWidth / d.W.width); B.y = clampN(0, 100 * (d.oy + dy) / d.W.height, 100 - 100 * b.offsetHeight / d.W.height); placeTfBadge(); });
      b.addEventListener('pointerup', () => { if (!d) return; const moved = d.moved; d = null; if (moved) save(); else { const t = $('#bTf'); if (t) t.click(); } });
    }
    b.style.zoom = (B.size || 100) / 100; b.style.opacity = B.op / 100; if (B.col) b.style.setProperty('--tfb-c', B.col); else b.style.removeProperty('--tfb-c');
    b.style.background = B.bg || B.bgOp !== TFB_DEF.bgOp ? UI.rgba(B.bg || '#12151e', B.bgOp) : ''; b.style.borderColor = B.line ? '' : 'transparent';
    $('.tfb-tf', b).style.display = B.tf ? '' : 'none'; $('.tfb-cd', b).style.display = B.cd ? '' : 'none';
    placeTfBadge(); tickTfBadge(); requestAnimationFrame(() => placeTfBadge());
  }
  // default place: the bottom right corner of the chart (where the price scale meets the time axis); dragged = where you put it
  function placeTfBadge() { const b = $('#tfBadge'), B = tfB(); if (!b) return; if (B.x == null) { b.style.left = ''; b.style.top = ''; b.classList.add('tfb-def'); } else { b.classList.remove('tfb-def'); b.style.left = B.x + '%'; b.style.top = B.y + '%'; } }
  function tickTfBadge() {
    const b = $('#tfBadge'); if (!b || document.hidden) return;
    const sec = TF_SEC[S.tf], last = disp && disp.length ? disp[disp.length - 1].time : null;
    $('.tfb-tf', b).textContent = S.tf;
    let txt = '', cls = '';
    if (view.replay) txt = 'replay';
    else if (MILLIS[S.tf]) { txt = ''; cls = ''; }   // a ms bar has no countdown worth showing
    else if (last != null && sec) { const left = Math.round(last + sec - Date.now() / 1000); if (left < 0) { txt = left < -sec ? 'zatvorené' : '00:00'; cls = 'closed'; } else { txt = fmtLeft(left); cls = tfB().soon && left <= Math.min(10, sec / 6) ? 'soon' : ''; } }
    const cd = $('.tfb-cd', b); cd.textContent = txt; cd.className = 'tfb-cd ' + cls;
    b.title = `Timeframe ${S.tf}${txt && cls !== 'closed' ? ` · sviečka sa uzavrie o ${txt}` : ''} · potiahni = presunúť · klik = zmeniť timeframe · pravý klik = nastavenia`;
  }
  // the four corners of the chart; the bottom right one is the default place
  function tfbCorner(c) {
    const B = tfB(), b = $('#tfBadge'), W = $('#chartWrap').getBoundingClientRect(); B.pin = !!b && c !== 'br'; if (!B.pin) { B.x = B.y = null; return; }
    const r = b.getBoundingClientRect(), x = c[1] === 'l' ? 8 : W.width - r.width - chart.priceScale('right').width() - 8, y = c[0] === 't' ? (c[1] === 'l' ? 58 : 8) : W.height - r.height - chart.timeScale().height() - 6;   // top left: under the legend
    B.x = 100 * x / W.width; B.y = 100 * y / W.height;
  }
  function tfbMenu(ev) {
    const row = (n, x) => `<div class="it" style="cursor:default"><span class="grow">${n}</span>${x}</div>`;
    const html = () => { const B = tfB(), rng = (k, min, max, step) => `<span class="op" style="width:170px"><input type="range" min="${min}" max="${max}" step="${step}" data-tb="${k}" value="${B[k]}"><b>${B[k]} %</b></span>`, cb = (k, n) => `<label class="it"><input type="checkbox" data-tb="${k}" ${B[k] ? 'checked' : ''}><span class="grow">${n}</span></label>`;
      return `<div class="sec">Timeframe a odpočet</div>${item('tf', '⏱', 'Zmeniť timeframe…')}<div class="sep"></div>
      ${cb('tf', 'Ukázať timeframe')}${cb('cd', 'Ukázať odpočet do konca sviečky')}${cb('soon', 'Posledné sekundy oranžovo')}
      <div class="sec">Vzhľad</div>${row('Viditeľnosť', rng('op', 10, 100, 5))}${row('Veľkosť', rng('size', 60, 300, 10))}${row('Farba textu', swatch('tbcol', B.col || '#ffffff'))}${row('Farba pozadia', swatch('tbbg', B.bg || '#12151e'))}${row('Krytie pozadia', rng('bgOp', 0, 100, 5))}${cb('line', 'Rámik')}
      <div class="sec">Miesto (alebo potiahni myšou)</div><div class="ws-chips">${[['tl', '↖'], ['tr', '↗'], ['bl', '↙'], ['br', '↘']].map(([k, n]) => `<span data-tbp="${k}">${n}</span>`).join('')}</div>
      <div class="sep"></div>${item('hide', '🙈', 'Skryť')}${item('def', '↺', 'Predvolené')}${item('all', '🔁', 'Rovnako na všetky grafy')}`; };
    const bind = m => {
      const done = () => { save(); paintTfBadge(); }, re = () => { done(); m.innerHTML = html(); bind(m); };
      $$('[data-tb]', m).forEach(x => x[x.type === 'range' ? 'oninput' : 'onchange'] = () => { const B = tfB(), k = x.dataset.tb;
        if (x.type === 'range') { B[k] = +x.value; x.nextElementSibling.textContent = x.value + ' %'; return done(); }
        B[k] = x.checked; if (!B.tf && !B.cd) { B[k === 'tf' ? 'cd' : 'tf'] = true; return re(); } done(); });          // one part always stays
      const pick = (id, key, def) => { const s = $(`[data-sw=${id}]`, m); s.onclick = e => { e.stopPropagation(); const B = tfB(); if (!B[key]) B[key] = def; colorPopover(s, B, { noOpacity: true }, done, { color: key }); }; };
      pick('tbcol', 'col', '#ffffff'); pick('tbbg', 'bg', '#12151e');
      $$('[data-tbp]', m).forEach(x => x.onclick = () => { tfbCorner(x.dataset.tbp); done(); });
      bindItems(m, { tf: () => $('#bTf').onclick({ currentTarget: ptAnchor(ev) }), hide: () => { setTfBadge(false); toast('⏱ Skryté na tejto ploche · späť: 🧩 Add-ons', 4000); }, all: () => applyAll('func', { tfBadge: tfB() }) });
      $('[data-c=def]', m).onclick = () => { Object.assign(tfB(), TFB_DEF); re(); };
    };
    ctxMenu(ev, html(), bind);
  }
  function setTfBadge(on) { tfB().on = on; save(); paintTfBadge(); syncAll('tfBadge.on', on); if (!on) toast('⏱ Timeframe a odpočet skryté – zapneš v 🧩 Add-ons'); }
  setInterval(tickTfBadge, 1000);

  // ---- shortcut buttons next to 🧰 Tools: hide all indicators, candles, all functions, Buy / Sell scanner ---------------
  function setHideStudies(on) { S.hideStudies = on; save(); buildChart(); paintHideBtn(); }
  function paintHideBtn() { const b = $('#bHideInd'); if (!b) return; b.classList.toggle('on', !!S.hideStudies); $('.tx', b).textContent = S.hideStudies ? 'Zobraziť ind.' : 'Skryť ind.'; $('.ic', b).textContent = S.hideStudies ? '🙈' : '👁'; }
  $('#bHideInd').onclick = () => { setHideStudies(!S.hideStudies); toast(S.hideStudies ? '🙈 Indikátory skryté (tento graf) · Alt+H' : '👁 Indikátory znova zobrazené'); };
  $('#bAll2').onclick = e => $('#bAll').onclick({ currentTarget: e.currentTarget });
  const COP_PRE = [[100, 'Plné'], [85, 'Jemne tlmené'], [70, 'Tlmené'], [55, 'Matné'], [40, 'Jemné'], [25, 'Duch']];
  const copHtml = () => { const L = S.look, o = L.cop ?? 100;
    return `<div class="sec">🔆 Jas sviečok <small class="muted">všetky sviečky, všetky grafy</small></div><div class="tl-grid">${COP_PRE.map(([v, n]) => `<div class="tl-t ${o === v ? 'on' : ''}" data-copp="${v}"><span class="tl-ic"><i class="cc-sw" style="background:${L.up};opacity:${v / 100}"></i><i class="cc-sw" style="background:${L.down};opacity:${v / 100}"></i></span><small>${n} · ${v} %</small></div>`).join('')}</div>
      <div class="it fl-op"><span class="ic">◐</span><span class="grow">Vlastný jas</span><input type="range" min="10" max="100" step="5" data-cop value="${o}"><b>${o} %</b></div>`; };
  function bindCop(m, re) {
    $$('[data-copp]', m).forEach(x => x.onclick = () => { applyAll('cop', { cop: +x.dataset.copp }); re(m); });
    const r = $('[data-cop]', m); if (!r) return;
    r.oninput = () => { S.look.cop = +r.value; r.nextElementSibling.textContent = r.value + ' %'; clearTimeout(r.t); r.t = setTimeout(() => buildChart(), 60); };   // preview here
    r.onchange = () => { applyAll('cop', { cop: +r.value }); re(m); };                                                                                       // then every chart
  }
  const CANDLE_COLORS = [['TradingView', '#089981', '#f23645'], ['Klasika', '#26a69a', '#ef5350'], ['Neón', '#00e676', '#ff1744'], ['Modrá / oranžová', '#2962ff', '#ff6d00'],
    ['Čiernobiela', '#e0e3eb', '#5d606b'], ['Zlato', '#d4a017', '#8d6e63'], ['Fialová', '#7c4dff', '#ff4081'], ['Farboslepé', '#0072b2', '#e69f00']];
  const shapeSvg = p => `<svg viewBox="0 0 40 24" width="40" height="24">${[[4, 14, 4, 20], [7, 17, 3, 22], [10, 12, 2, 18]].map(([y, h, top, bot], i) => { const x = 6 + i * 12, w = Math.max(1.5, 9 * p.body / 100);
    return `<line x1="${x}" y1="${top}" x2="${x}" y2="${bot}" stroke="currentColor" stroke-width="${p.wick}"/><rect x="${x - w / 2}" y="${y}" width="${w}" height="${h - y + 2}" rx="${Math.min(w / 2, p.radius / 12)}" fill="${i === 1 ? 'var(--down)' : 'var(--up)'}"/>`; }).join('')}</svg>`;
  // how many candles to load: 50 – 10 000 (Binance gives ~15 000 per call, but every indicator and the auto lines run over all of them)
  const BARS_MAX = 10000, BARS_PRE = [50, 100, 200, 500, 1000, 2000, 3000, 5000, 7500, 10000];
  let barsAll = true;
  function setBars(v) {
    v = Math.round(clampN(50, v || 1000, BARS_MAX) / 50) * 50; if (v === S.bars) return;
    S.bars = v; save(); if (barsAll) syncAll('bars', v); load();
    toast(`📊 ${v.toLocaleString('sk')} sviečok${barsAll ? ' vo všetkých grafoch' : ''}${v > 5000 ? ' – ak graf zaostáva, zníž počet' : ''}`);
  }
  function candlesMenu(anchor) {
    const L = S.look, CS = L.candle; let SI = scrInfo();
    const html = () => `<div class="tl-head"><b>🕯 Sviečky</b><span class="muted">typ grafu, tvar, farby</span></div>
      <div class="sec">Typ grafu</div><div class="tl-grid">${TYPES.map(([k, n, ic]) => `<div class="tl-t ${k === S.type ? 'on' : ''}" data-ct="${k}"><span class="tl-ic">${ic}</span><small>${esc(n)}</small></div>`).join('')}</div>
      <div class="sec">Tvar sviečok</div><div class="tl-grid">${Object.entries(CANDLE_PRESETS).map(([k, [n, p]]) => `<div class="tl-t ${CS.preset === k ? 'on' : ''}" data-cpr="${k}"><span class="tl-ic">${shapeSvg(p)}</span><small>${esc(n)}</small></div>`).join('')}</div>
      <div class="sec">📊 Počet sviečok <small class="muted">koľko sa načíta · posun doľava dotiahne staršie (max ${OLDER_MAX.toLocaleString('sk')})</small></div>
      <div class="tl-grid">${BARS_PRE.map(v => `<div class="tl-t ${S.bars === v ? 'on' : ''}" data-bpre="${v}"><b>${v >= 1000 ? v / 1000 + 'k' : v}</b><small>${v > 5000 ? 'môže spomaliť' : v <= 200 ? 'najrýchlejšie' : 'sviečok'}</small></div>`).join('')}</div>
      <div class="cm-row"><label>Vlastný počet <input type="number" min="50" max="${BARS_MAX}" step="50" data-bnum value="${S.bars}" style="width:80px"></label>
        <label><input type="checkbox" data-ball ${barsAll ? 'checked' : ''}> vo všetkých grafoch</label></div>
      ${S.bars > 5000 ? '<div class="muted" style="padding:0 12px 6px;font-size:11px">⚠ Nad 5 000 sviečok sa indikátory a auto čiary počítajú dlhšie – pri viacerých grafoch môže graf zaostávať.</div>' : ''}
      <div class="sec">⭐ Predvolené a presety vzhľadu</div>${UI.presetBlock('look', { reset: true, defLabel: 'pôvodné sviečky, farby a pozadie' })}
      <div class="sec">⏱ Timeframe a odpočet do konca sviečky</div>
      <label class="it"><input type="checkbox" data-cadd="tfb" ${tfB().on ? 'checked' : ''}><span class="grow">Štítok s timeframe a odpočtom na grafe <small class="muted">(všetky grafy)</small></span></label>
      <div class="it ${tfB().on ? '' : 'dis'}" style="cursor:default"><span class="ic">⏱</span><span class="grow">Veľkosť štítka</span><select data-tfbs>${[80, 100, 125, 150, 200].map(v => `<option value="${v}" ${(tfB().size || 100) === v ? 'selected' : ''}>${v} %</option>`).join('')}</select><button class="btn sm" data-tfbr title="Späť do pravého dolného rohu">↺</button></div>
      <div class="sec">📡 Sledovať cenu</div>
      <label class="it"><input type="checkbox" data-cadd="follow" ${S.addons.follow ? 'checked' : ''}><span class="grow">Graf sa posúva so živou cenou <small class="muted">· Alt+F</small></span></label>
      <div class="sec">📜 Ďalšie grafy pod (rolovanie nadol)</div>
      <label class="it"><input type="checkbox" data-cadd="scroll" ${SI.on ? 'checked' : ''}><span class="grow">Rolovať nadol na ďalšie grafy<br><small class="muted">grafy na obrazovke ostanú rovnaké, pod nimi pribudnú ďalšie · koliesko = rolovať, Ctrl + koliesko = zoom</small></span></label>
      <div class="it ${SI.on ? '' : 'dis'}" style="cursor:default"><span class="ic">＋</span><span class="grow">Počet grafov pod nimi</span><select data-scrmore>${[1, 2, 3, 4, 5, 6, 8, 10, 12].map(v => `<option value="${v}" ${SI.more === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      ${copHtml()}
      <div class="sec">Farby</div><div class="tl-grid">${CANDLE_COLORS.map(([n, u, d], k) => `<div class="tl-t ${L.up === u && L.down === d ? 'on' : ''}" data-ccol="${k}"><span class="tl-ic"><i class="cc-sw" style="background:${u}"></i><i class="cc-sw" style="background:${d}"></i></span><small>${esc(n)}</small></div>`).join('')}</div>
      <div class="cm-row"><label>▲ rast <input type="color" data-cc="up" value="${L.up}"></label><label>▼ pokles <input type="color" data-cc="down" value="${L.down}"></label>
        ${[['body', 'Telo'], ['wicks', 'Knôty'], ['borders', 'Okraje']].map(([k, n]) => `<label><input type="checkbox" data-cb="${k}" ${L[k] ? 'checked' : ''}> ${n}</label>`).join('')}</div>
      <div class="sec">Hrúbka sviečok</div>
      <div class="cm-row cs-quick"><button class="btn sm" data-csz="0.8" title="Tenšie">➖</button><label>šírka <input type="number" min="${CS_LIM.spacing[0]}" max="${CS_LIM.spacing[1]}" data-csq="spacing" value="${CS.spacing}" style="width:62px"> px</label><button class="btn sm" data-csz="1.25" title="Hrubšie">➕</button>
        <label>telo <input type="number" min="5" max="100" data-csq="body" value="${CS.body}" style="width:52px"> %</label><label>knôt <input type="number" min="1" max="${CS_LIM.wick[1]}" data-csq="wick" value="${CS.wick}" style="width:46px"> px</label></div>
      <div class="it" data-cset><span class="ic">⚙</span><span class="grow">Všetky nastavenia sviečok (hrúbka, knôty, zaoblenie, rozostup)…</span></div>
      <div class="it" data-allc><span class="ic">🔁</span><span class="grow">Použiť sviečky, farby a pozadie na všetky grafy</span></div>`;
    const re = m => { SI = scrInfo(); m.innerHTML = html(); bind(m); };
    const bind = m => {
      $$('[data-ct]', m).forEach(x => x.onclick = () => { const k = x.dataset.ct, fresh = (k === 'renko') !== (S.type === 'renko'); S.type = k; save(); applyToolbar(); buildChart(fresh ? null : undefined); re(m); });
      $$('[data-cpr]', m).forEach(x => x.onclick = () => { Object.assign(CS, CANDLE_PRESETS[x.dataset.cpr][1], { preset: x.dataset.cpr }); save(); buildChart(); chart.timeScale().applyOptions({ barSpacing: CS.spacing }); re(m); });
      $$('[data-ccol]', m).forEach(x => x.onclick = () => { const [, u, d] = CANDLE_COLORS[+x.dataset.ccol]; Object.assign(L, { up: u, borderUp: u, wickUp: u, down: d, borderDown: d, wickDown: d }); save(); buildChart(); re(m); });
      $$('[data-cc]', m).forEach(x => x.onchange = () => { const k = x.dataset.cc, c = x.value; if (k === 'up') Object.assign(L, { up: c, borderUp: c, wickUp: c }); else Object.assign(L, { down: c, borderDown: c, wickDown: c }); save(); buildChart(); });
      $$('[data-cb]', m).forEach(x => x.onchange = () => { L[x.dataset.cb] = x.checked; save(); buildChart(); });
      $('[data-cset]', m).onclick = () => { closeMenu(); settings('bars'); };
      $$('[data-csz]', m).forEach(x => x.onclick = () => { const cur = chart ? chart.timeScale().options().barSpacing : CS.spacing; candleSize('spacing', Math.max(cur + (+x.dataset.csz > 1 ? 1 : -1), cur * +x.dataset.csz)); $('[data-csq="spacing"]', m).value = CS.spacing; });
      $$('[data-csq]', m).forEach(x => x.onchange = () => { candleSize(x.dataset.csq, +x.value); x.value = CS[x.dataset.csq]; });
      $$('[data-bpre]', m).forEach(x => x.onclick = () => { setBars(+x.dataset.bpre); re(m); });
      const bn = $('[data-bnum]', m); bn.onchange = () => { setBars(+bn.value); re(m); };
      $('[data-ball]', m).onchange = e => { barsAll = e.target.checked; if (barsAll) syncAll('bars'); };
      bindCop(m, re);
      UI.bindPresetBlock(m, 'look', { get: lookNow, set: v => { lookPatch(v)(S); save(); applyBg(); applyBright(); applyToolbar(); applyView(); buildChart(); re(m); },
        reset: () => { S.look = JSON.parse(JSON.stringify(DEF.look)); S.crosshair = { ...DEF.crosshair }; save(); applyBg(); applyBright(); buildChart(); re(m); } }, () => re(m));
      $$('[data-cadd]', m).forEach(x => x.onchange = () => { const k = x.dataset.cadd; if (k === 'tfb') setTfBadge(x.checked); else if (k === 'follow') setFollow(x.checked); else setScroll(x.checked); re(m); });
      const tbs = $('[data-tfbs]', m); if (tbs) tbs.onchange = () => { tfB().size = +tbs.value; save(); paintTfBadge(); };
      const tbr = $('[data-tfbr]', m); if (tbr) tbr.onclick = () => { const B = tfB(); B.x = B.y = null; save(); placeTfBadge(); };
      const smo = $('[data-scrmore]', m); if (smo) smo.onchange = () => { setScroll(undefined, +smo.value); re(m); };
      $('[data-allc]', m).addEventListener('click', () => closeMenu());
    };
    openMenu(anchor, html(), bind, { side: side(), cls: 'tools-menu' });
  }
  $('#bCandles').onclick = e => candlesMenu(e.currentTarget);

  // ---- buy / sell verdict per market and timeframe (MV.verdict) – used by Chamel ctx.signal (the 🎯 scanner window was removed in v60)
  const sigCache = {};
  const verdict = (Dx, tf) => MV.verdict(Dx, tf, { tfSec: TF_SEC[tf], ideas: ideaOpts() });
  $('#bFeat').onclick = () => featuresDialog();

  // ---- 🧩 Toolbar Add-ons: small extras of the chart, the first one follows the live price -------------------------------
  // Follow: the last candle stays at the right edge and the price in view. Scroll back and it pauses until you return to the end
  // (or, with "always", every tick brings the chart back).
  const idle = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 300 }) : setTimeout(r, 0)));
  let followPaused = false;
  function followTick(force) {
    if (!chart || !main || !S.addons.follow || view.replay || !disp.length) { if (followPaused) { followPaused = false; paintAddonsBtn(); } return; }
    const ts = chart.timeScale(), r = ts.getVisibleLogicalRange(), n = disp.length;
    const paused = !force && !S.addons.always && r && r.to < n - 2;
    if (paused !== followPaused) { followPaused = paused; paintAddonsBtn(); }
    if (paused) return;
    if (!r || r.to < n - 1 || force) ts.scrollToRealTime();
    const y = main.priceToCoordinate(disp[n - 1].close), h = chart.paneSize(mainIdx).height;
    if (y === null || y < 12 || y > h - 12) main.priceScale().applyOptions({ autoScale: true });
  }
  function setFollow(on) {
    S.addons.follow = on; save(); followPaused = false;
    if (on) followTick(true);
    paintAddonsBtn();
    toast(on ? '📡 Sledovať cenu: zapnuté – graf ide so živou cenou (Alt+F)' : '📡 Sledovať cenu: vypnuté');
  }
  function paintAddonsBtn() {
    const b = $('#bAddons'); if (!b) return;
    b.classList.toggle('on', !!S.addons.follow); b.classList.toggle('paused', !!(S.addons.follow && followPaused));
    b.title = S.addons.follow ? (followPaused ? '📡 Sledovanie pozastavené – odscrolloval si. Klik → Späť na cenu' : '📡 Graf sleduje živú cenu') : 'Toolbar Add-ons: sledovať cenu a ďalšie doplnky';
  }
  function addonsMenu(anchor) {
    const A = S.addons;
    const html = () => `<div class="tl-head"><b>🧩 Toolbar Add-ons</b><span class="muted">doplnky grafu</span></div>
      <label class="it"><input type="checkbox" data-ad="follow" ${A.follow ? 'checked' : ''}><span class="grow">📡 <b>Sledovať cenu</b> ${A.follow ? (followPaused ? '<small class="muted">⏸ pozastavené</small>' : '<small class="up">● zapnuté</small>') : ''}<br><small class="muted">graf sa posúva so živou cenou – posledná sviečka vpravo, cena vždy v obraze · Alt+F</small></span></label>
      <label class="it ${A.follow ? '' : 'dis'}"><input type="checkbox" data-ad="always" ${A.always ? 'checked' : ''} ${A.follow ? '' : 'disabled'}><span class="grow">Vrátiť sa na cenu aj keď odscrollujem<br><small class="muted">inak sa sledovanie pozastaví, kým sa nevrátiš na koniec grafu</small></span></label>
      <div class="it" data-adback><span class="ic">⏎</span><span class="grow">Späť na živú cenu teraz</span></div>
      <label class="it"><input type="checkbox" data-ad="tfb" ${tfB().on ? 'checked' : ''}><span class="grow">⏱ <b>Timeframe a odpočet do konca sviečky</b><br><small class="muted">plávajúci štítok na grafe (všetky grafy) · potiahni = presunúť · klik = zmeniť timeframe</small></span></label>
      <div class="it ${tfB().on ? '' : 'dis'}" style="cursor:default"><span class="ic">⏱</span><span class="grow">Veľkosť štítka</span><select data-tfbs>${[80, 100, 125, 150, 200].map(v => `<option value="${v}" ${(tfB().size || 100) === v ? 'selected' : ''}>${v} %</option>`).join('')}</select><button class="btn sm" data-tfbr title="Späť na pôvodné miesto">↺</button></div>
      ${copHtml()}
      <div class="sec">📜 Stránka grafov</div>
      <label class="it"><input type="checkbox" data-ad="scroll" ${SCR().on ? 'checked' : ''}><span class="grow"><b>Grafy pod sebou – rolovať ako na stránke</b><br><small class="muted">každý graf plochy má svoju výšku, kolieskom roluješ nadol na ďalšie · Ctrl + koliesko = zoom grafu</small></span></label>
      <div class="it sc-cfg ${SCR().on ? '' : 'dis'}"><span class="ic">↕</span><span class="grow">Výška grafu</span><select data-scrh>${[40, 50, 60, 75, 90, 100, 125, 150].map(v => `<option value="${v}" ${SCR().h === v ? 'selected' : ''}>${v} % okna</option>`).join('')}</select>
        <select data-scrc>${[1, 2, 3].map(v => `<option value="${v}" ${SCR().cols === v ? 'selected' : ''}>${v} ${v === 1 ? 'stĺpec' : 'stĺpce'}</option>`).join('')}</select>
        <select data-scrn>${[2, 3, 4, 5, 6, 7, 8, 9, 10].map(v => `<option value="${v}" ${S.layout.n === v ? 'selected' : ''}>${v} grafov</option>`).join('')}</select></div>
      <div class="sep"></div>
      <div class="it" data-adall><span class="ic">🔁</span><span class="grow">Tieto doplnky aj vo všetkých grafoch</span></div>
      <div class="it" data-adfeat><span class="ic">🎛</span><span class="grow">Všetky funkcie on / off…</span></div>`;
    const bind = m => {
      $$('[data-ad]', m).forEach(x => x.onchange = () => { const k = x.dataset.ad;
        if (k === 'follow') setFollow(x.checked); else if (k === 'tfb') setTfBadge(x.checked); else if (k === 'scroll') setPageScroll(x.checked);
        else { A.always = x.checked; save(); followTick(true); } m.innerHTML = html(); bind(m); });
      bindCop(m, mm => { mm.innerHTML = html(); bind(mm); });
      $('[data-tfbs]', m).onchange = e => { tfB().size = +e.target.value; save(); paintTfBadge(); };
      $('[data-tfbr]', m).onclick = () => { const B = tfB(); B.x = B.y = null; save(); placeTfBadge(); };
      const sh = $('[data-scrh]', m), sc = $('[data-scrc]', m), sn = $('[data-scrn]', m);
      sh.onchange = () => { S.layout.scrollH = +sh.value; save(); applyLayout(); };
      sc.onchange = () => { S.layout.scrollCols = +sc.value; save(); applyLayout(); };
      sn.onchange = () => { S.layout.n = +sn.value; save(); applyLayout(); };
      $('[data-adback]', m).onclick = () => { closeMenu(); followPaused = false; if (chart) { chart.timeScale().scrollToRealTime(); main.priceScale().applyOptions({ autoScale: true }); } paintAddonsBtn(); };
      $('[data-adall]', m).onclick = () => { closeMenu(); applyAll('look', { addons: S.addons }); };
      $('[data-adfeat]', m).onclick = () => { closeMenu(); featuresDialog(); };
    };
    openMenu(anchor, html(), bind, { side: side(), cls: 'tools-menu' });
  }
  $('#bAddons').onclick = e => addonsMenu(e.currentTarget);

  // ---- 🔔 alerts: RSI reaching its levels (e.g. 80 / 20 on 1 minute) – toast, sound and a system notification -------------
  const alertsOn = () => (S.alerts || []).filter(a => a.on).length;
  let alertT = null;
  function notifyOS(title, body) { try { if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body, tag: title + body }); } catch (e) {} }
  const askNotify = () => { try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {} };
  function scheduleAlerts() { clearInterval(alertT); alertT = !EMBED && alertsOn() ? setInterval(checkAlerts, 15000) : null; if (alertT) checkAlerts(); }
  async function checkAlerts() {
    for (const a of (S.alerts || []).filter(x => x.on)) {
      try {
        const bars = await fetchBars(a.symbol, a.tf, null, Math.max(80, a.len * 6)), r = KS.rsi(bars.map(b => b.close), a.len), v = r[r.length - 1];
        if (!Number.isFinite(v)) continue;
        a.last = v;
        const zone = v >= a.hi ? 'hi' : v <= a.lo ? 'lo' : 'mid';
        if (zone !== a.zone) {
          if (zone !== 'mid') {
            const n = `${(SYM[a.symbol] || {}).name || a.symbol} ${a.tf}`, t = `RSI ${a.len} = ${v.toFixed(1)} ${zone === 'hi' ? `≥ ${a.hi} – prekúpené` : `≤ ${a.lo} – prepredané`}`;
            toast(`🔔 ${n}: ${t}`, 9000); beep(zone === 'hi' ? -1 : 1); notifyOS(`🔔 ${n}`, t); a.hits = (a.hits || 0) + 1; a.lastHit = Date.now();
          }
          a.zone = zone; save();
        }
      } catch (e) {}
    }
    const d = $('.al-dlg'); if (d) paintAlerts(d);
  }
  function paintAlerts(d) {
    const L = S.alerts = S.alerts || [], tfs = ['1m', '3m', '5m', '15m', '30m', '1h', '4h', '1d'];
    $('.al-list', d).innerHTML = L.map((a, i) => `<div class="al-row ${a.on ? '' : 'off'}"><label class="ctl"><input type="checkbox" data-aon="${i}" ${a.on ? 'checked' : ''}></label>
      <select data-af="${i}|symbol">${(META.symbols || []).map(s => `<option value="${s.id}" ${s.id === a.symbol ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
      <select data-af="${i}|tf">${tfs.map(t => `<option ${t === a.tf ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <span>RSI</span><input type="number" min="2" max="100" data-af="${i}|len" value="${a.len}" title="Dĺžka RSI"><span>▲</span><input type="number" min="50" max="100" data-af="${i}|hi" value="${a.hi}" title="Horná úroveň">
      <span>▼</span><input type="number" min="0" max="50" data-af="${i}|lo" value="${a.lo}" title="Dolná úroveň">
      <span class="al-now ${a.zone === 'hi' ? 'dn' : a.zone === 'lo' ? 'up' : ''}">${Number.isFinite(a.last) ? 'teraz ' + a.last.toFixed(1) : '…'}${a.hits ? ` · ${a.hits}×` : ''}</span><button class="ib" data-adel="${i}" title="Zmazať">✕</button></div>`).join('')
      || '<div class="muted">Zatiaľ žiadne upozornenie. Pridaj si napr. RSI 80 / 20 na 1 minúte.</div>';
    $$('[data-aon]', d).forEach(x => x.onchange = () => { L[+x.dataset.aon].on = x.checked; if (x.checked) askNotify(); save(); scheduleAlerts(); paintAlerts(d); });
    $$('[data-af]', d).forEach(x => x.onchange = () => { const [i, k] = x.dataset.af.split('|'), a = L[+i]; a[k] = ['len', 'hi', 'lo'].includes(k) ? +x.value : x.value; a.zone = null; a.last = NaN; save(); scheduleAlerts(); });
    $$('[data-adel]', d).forEach(x => x.onclick = () => { L.splice(+x.dataset.adel, 1); save(); scheduleAlerts(); paintAlerts(d); });
  }
  function alertsDialog() {
    const d = openDialog(`<div class="dlg-h"><span>🔔 Upozornenia RSI</span><button class="ib" data-x>✕</button></div><div class="dlg-b al-dlg">
      <div class="al-add"><button class="btn sm pri" data-apre="1m|80|20">＋ RSI 80 / 20 na 1m</button><button class="btn sm" data-apre="5m|70|30">＋ RSI 70 / 30 na 5m</button><button class="btn sm" data-apre="15m|70|30">＋ 70 / 30 na 15m</button><button class="btn sm" data-apre="1h|80|20">＋ 80 / 20 na 1h</button></div>
      <div class="al-list"></div>
      <div class="muted" style="font-size:11px;margin-top:8px">Kontrola každých 15 s (aj keď je otvorený iný trh). Upozorní raz, keď RSI vojde nad hornú alebo pod dolnú úroveň – znova až keď z nej vyjde a vojde späť. Zvuk + správa v Chameli + systémová notifikácia (povoľ ju v prehliadači).</div></div>
      <div class="dlg-f"><span class="grow"></span><button class="btn pri" data-x>Hotovo</button></div>`, null, 'wide al-dlg');
    $$('[data-x]', d).forEach(x => x.onclick = closeDialog);
    $$('[data-apre]', d).forEach(b => b.onclick = () => { const [tf, hi, lo] = b.dataset.apre.split('|'); (S.alerts = S.alerts || []).push({ id: Date.now().toString(36), symbol: S.symbol, tf, len: 14, hi: +hi, lo: +lo, on: true }); askNotify(); save(); scheduleAlerts(); paintAlerts(d); });
    paintAlerts(d);
  }

  // ---- 🧲 VWAP alarm: runs here (main chart), settings are shared by every chart through VW.cfg() ----
  let vwFeed = null, vwLog = [], vwT = null;
  window.NX_vwMarks = s => { const c = VW.cfg(); return c.on && c.mark && s === 'XAUUSD' ? vwLog.filter(e => e.age >= c.min) : []; };
  window.NX_vwPaint = () => { if (markersApi) updateMarkers(); };
  async function vwapAlarm() {
    if (EMBED) return;
    const c = VW.cfg(), all = () => { NX_vwPaint(); eachPane(w => w.NX_vwPaint && w.NX_vwPaint()); };
    clearInterval(vwT); vwT = null;
    if (!c.on) { if (vwFeed) vwFeed.stop(); vwFeed = null; vwLog = []; all(); return; }
    const pull = async () => { try { const r = await (await fetch('api/vwap?symbol=XAUUSD')).json(), live = vwLog.filter(x => x.live && !r.events.some(e => Math.abs(e.t - x.t) < 90)); vwLog = r.events.concat(live); all(); } catch (e) {} };
    vwT = setInterval(pull, 300000); await pull();
    if (!vwFeed && VW.cfg().on && SYM.XAUUSD) vwFeed = VW.feed({ sym: SYM.XAUUSD, onTouch: x => {
      const k = VW.cfg(); if (x.age < k.min) return;
      vwLog.push({ ...x, live: true }); all();
      if (!VW.claim(x.t)) return;                               // another Chamel tab already rang
      const t = VW.text(x); toast('🧲 ' + t, 10000); if (k.sound) beep(1); if (k.notify) notifyOS('🧲 XAU/USD – dotyk VWAP', t);
    } });
  }
  window.addEventListener('storage', e => { if (e.key === VW.KEY) vwapAlarm(); });

  // ---- 🎛 overview of every function: on / off in one place, with how much each one costs the chart ------------------------
  // cost: 0 nothing … 3 heavy (fixed by what the function does) + what we measured (ms per redraw of each indicator)
  const perf = { build: 0, tick: 0 };
  const COST_TXT = ['žiadna', 'nízka', 'stredná', 'vysoká', 'veľmi vysoká'];
  // second switch of 🎛 (v101): the same function on / off on every chart of this workspace. Only the on / off changes, the
  // other settings of each chart stay. p = { path, inv | vals } | { bg } | { draw } | { study, label }
  const FEAT_P = { cop: { path: 'look.cop', vals: [100, 70] }, tfb: { path: 'tfBadge.on' }, follow: { path: 'addons.follow' }, live: { path: 'look.lastLine' }, legend: { path: 'look.hideLegend', inv: true },
    photo: { bg: 'id', none: 'none' }, video: { bg: 'video', none: '' }, anim: { bg: 'anim', none: 'none' }, allind: { path: 'hideStudies', inv: true }, draw: { draw: true },
    auto: { path: 'auto.on' }, major: { path: 'auto.major' }, ...Object.fromEntries(['range', 'ob', 'heat', 'prob', 'pat', 'fork', 'ideas', 'bubbles'].map(k => [k, { path: k + '.on' }])) };
  const stLabel = s => { try { return KS.STUDIES[s.type].label(s); } catch (e) { return s.type; } };
  const bgPrev = k => k === 'id' ? 'prevId' : 'prev_' + k;
  function featGet(st, p) {
    if (p.study) return !st.hideStudies && (st.studies || []).some(x => x && x.type === p.study.type && stLabel(x) === p.label && x.visible !== false);
    if (p.bg) { const v = (st.bgImg || {})[p.bg]; return !!v && v !== p.none; }
    const v = getPath(st, p.path); return p.vals ? (v ?? p.vals[0]) !== p.vals[0] : p.inv ? !v : !!v;
  }
  const featPatch = (p, v) => st => {
    if (featGet(st, p) === v) return;
    if (p.study) {
      const list = Array.isArray(st.studies) ? st.studies : (st.studies = []), same = list.filter(x => x && x.type === p.study.type && stLabel(x) === p.label);
      same.forEach(x => { x.visible = v; }); if (v) { st.hideStudies = false; if (!same.length) list.push({ ...clone(p.study.set), type: p.study.type, visible: true }); }
    } else if (p.bg) {
      const B = st.bgImg = st.bgImg || {}, was = bgPrev(p.bg);
      if (!v) { B[was] = B[p.bg]; B[p.bg] = p.none; if (p.bg === 'id') B.auto = false; } else if (B[was] && B[was] !== p.none) B[p.bg] = B[was]; else if (p.src) Object.assign(B, clone(p.src));
    } else setPath(st, p.path, p.vals ? p.vals[v ? 1 : 0] : p.inv ? !v : v);
  };
  window.NX_key = KEY;
  window.NX_featGet = p => p.draw ? !draw.hidden : featGet({ ...S, studies: studies.filter(s => !s.temp) }, p);
  window.NX_featPut = (p, v) => {
    if (window.NX_featGet(p) === v) return;
    if (p.draw) { draw.hidden = !v; draw.redraw(); return; }
    if (p.study) { const me = { studies, hideStudies: S.hideStudies }; featPatch(p, v)(me); studies = me.studies.map(KS.normalize).filter(Boolean); S.hideStudies = me.hideStudies; }
    else featPatch(p, v)(S);
    save(); tlKey = ''; stKey = ''; followPaused = false;
    if (p.bg) { applyBg(); applyVideo && applyVideo(); applyAnim(); }
    applyView(); buildChart(); paintTfBadge(); paintHideBtn(); paintAddonsBtn(); $('#bAuto').classList.toggle('on', !!S.auto.on);
  };
  // the open charts of this workspace: the main one and the small ones
  const featWins = () => { const a = [window]; eachPane(w => { if (w.NX_featGet) a.push(w); }); return a; };
  window.NX_featAll = ps => { const ws = featWins(); return { n: ws.length, on: ps.map(p => ws.filter(w => w.NX_featGet(p)).length) }; };
  window.NX_featStudies = () => { const m = new Map(); for (const w of featWins()) for (const s of w.NX_studyList()) if (!m.has(s.type + '|' + s.label)) m.set(s.type + '|' + s.label, s); return [...m.values()]; };
  window.NX_studyList = () => studies.filter(s => !s.temp).map(s => ({ label: stLabel(s), study: studyStyle(s), type: s.type }));
  window.NX_featAllPut = (p, v) => {
    const ws = featWins(), open = ws.map(w => w.NX_key);
    for (const k of wsPaneKeys()) if (!open.includes(k)) { const st = LS.get(k, null); if (st && typeof st === 'object' && !p.draw) { featPatch(p, v)(st); LS.set(k, st); } }      // charts not shown right now
    ws.forEach(w => { try { w.NX_featPut(clone(p), v); } catch (e) { console.error(e); } });
    return ws.length;
  };
  const featTop = () => { try { const w = EMBED ? parent : window; return w.NX_featAll ? w : null; } catch (e) { return null; } };      // null = the Lab: one chart only
  function featRows() {
    const nx = (NEXUS.flags && NEXUS.flags()) || {}, al = ((S.algo || {}).live || []).length, dn = currentDrawings().length;
    const R = (g, k, name, on, set, cost, info, cfg) => ({ g, k, name, on: !!on, set, cost, info: info || '', cfg });
    const unitOf = s => units.find(u => u.s === s), top = featTop(), mine = new Set(studies.filter(s => !s.temp).map(s => s.type + '|' + stLabel(s)));
    const rows = [
      R('Graf', 'cop', `🔆 Jas sviečok ${S.look.cop ?? 100} %`, (S.look.cop ?? 100) < 100, v => applyAll('cop', { cop: v ? 70 : 100 }), 0, 'vypnuté = plné farby; presety v 🕯 Sviečky / 🧩 Add-ons', () => candlesMenu($('#bCandles'))),
      R('Graf', 'scroll', '📜 Stránka grafov (rolovať nadol)', SCR().on, v => setPageScroll(v), 0, SCR().on ? `${S.layout.n} grafov · ${SCR().h} % výšky` : '', () => candlesMenu($('#bCandles'))),
      R('Graf', 'tfb', '⏱ Timeframe a odpočet sviečky', tfB().on, v => setTfBadge(v), 0, '', () => candlesMenu($('#bCandles'))),
      R('Graf', 'follow', '📡 Sledovať cenu (graf ide s cenou)', S.addons.follow, v => setFollow(v), 0, S.addons.follow ? (S.addons.always ? 'vráti sa aj po odscrollovaní' : 'pri odscrollovaní sa pozastaví') : '', () => candlesMenu($('#bCandles'))),
      R('Graf', 'live', 'Živá cenová čiara', S.look.lastLine, v => { S.look.lastLine = v; buildChart(); }, 0, `hrúbka ${S.look.liveW || 2} px`, () => settings('scale')),
      R('Graf', 'legend', 'Legenda (názvy a hodnoty)', !S.look.hideLegend, v => setView({ legend: v }), 0),
      R('Graf', 'photo', 'Pozadie – fotka / kreslená scéna', !!bgUrl(), v => { if (v) { if (S.bgImg.prevId) S.bgImg.id = S.bgImg.prevId; else return stylesDialog(); } else { S.bgImg.prevId = S.bgImg.id; S.bgImg.id = 'none'; S.bgImg.auto = false; } applyBg(); buildChart(); }, 1, S.bgImg.id !== 'none' ? S.bgImg.id : '', () => stylesDialog()),
      R('Graf', 'video', 'Video pozadie', !!S.bgImg.video, v => { if (v) return stylesDialog(); S.bgImg.video = ''; applyBg(); applyVideo && applyVideo(); buildChart(); }, 3, '', () => stylesDialog()),
      R('Graf', 'anim', 'Animácia pozadia', S.bgImg.anim && S.bgImg.anim !== 'none', v => { if (v) return stylesDialog(); S.bgImg.anim = 'none'; applyAnim(); }, 2, S.bgImg.anim && S.bgImg.anim !== 'none' ? S.bgImg.anim : '', () => stylesDialog()),
      R('Indikátory', 'allind', 'Všetky indikátory', !S.hideStudies, v => setHideStudies(!v), 0, `${studies.filter(s => !s.temp).length} v grafe`),
      ...studies.filter(s => !s.temp).map(s => { const u = unitOf(s), def = KS.STUDIES[s.type];
        return R('Indikátory', 'st:' + s.uid, def.label(s), s.visible !== false && !S.hideStudies, v => { s.visible = v; if (v && S.hideStudies) setHideStudies(false); studiesChanged(); },
          def.custom ? 3 : def.pattern ? 1 : 1 + (u && u.ms > 12 ? 2 : u && u.ms > 4 ? 1 : 0),
          `${u && Number.isFinite(u.ms) ? u.ms.toFixed(1) + ' ms' : 'vypnutý'}${(s.alpha ?? 100) < 100 ? ` · priehľadnosť ${s.alpha} %` : ''}${s.overlay ? ' · prekrýva graf' : def.pane === true ? ' · vlastný panel' : ' · v grafe'}`, () => studySettings(s)); }),
      ...(top ? top.NX_featStudies() : []).filter(x => !mine.has(x.type + '|' + x.label)).map(x => ({ ...R('Indikátory', 'xs:' + x.type + '|' + x.label, x.label, false, v => window.NX_featPut({ study: x.study, label: x.label }, v), 1, 'je len v inom grafe'), p: { study: x.study, label: x.label } })),
      R('Analýza', 'auto', 'Auto trendové čiary a úrovne', S.auto.on, v => toggleAuto(v), 2, S.auto.on && tlR ? `${(tlR.lines || []).filter(x => x.ended == null).length} čiar` : '', () => autoMenu($('#bAlgos'))),
      R('Analýza', 'major', 'Veľké (major) čiary', S.auto.major, v => { S.auto.major = v; tlKey = ''; computeTL(); autoLayer && autoLayer.update(); }, 2),
      R('Analýza', 'range', 'Range + BOS', S.range.on, v => { S.range.on = v; stKey = ''; computeStruct(); structLayer && structLayer.update(); }, 2, '', () => structMenu($('#bAlgos'), 'range')),
      R('Analýza', 'ob', 'Order bloky', S.ob.on, v => { S.ob.on = v; stKey = ''; computeStruct(); structLayer && structLayer.update(); }, 1, '', () => structMenu($('#bAlgos'), 'ob')),
      R('Analýza', 'heat', 'Heatmapa', S.heat.on, v => { S.heat.on = v; structLayer && structLayer.update(); }, 1, '', () => structMenu($('#bAlgos'), 'heat')),
      R('Analýza', 'prob', 'Long / short pravdepodobnosť', S.prob.on, v => { S.prob.on = v; probTick(); }, 1, '', () => probMenu($('#bAlgos'))),
      R('Analýza', 'pat', 'Sviečkové signály', S.pat.on, v => { S.pat.on = v; patRun(); }, 1, '', () => patMenu($('#bAlgos'))),
      R('Analýza', 'fork', 'Vidly (pitchfork)', S.fork.on, v => { S.fork.on = v; stKey = ''; computeStruct(); structLayer && structLayer.update(); }, 1, '', () => structMenu($('#bAlgos'), 'fork')),
      R('Analýza', 'ideas', 'Živé nápady (značky v grafe)', S.ideas.on, v => { S.ideas.on = v; tlKey = ''; buildChart(); }, 1, '', () => strategiesDialog()),
      R('Analýza', 'bubbles', 'Objemové bubliny', S.bubbles.on, v => { S.bubbles.on = v; save(); bubbles && bubbles.update(); }, 2, '', () => flowMenu($('#bAlgos'))),
      R('Analýza', 'draw', 'Kresby', !draw.hidden, v => { draw.hidden = !v; draw.redraw(); }, dn > 40 ? 2 : 1, `${dn} v tomto grafe`),
      R('Automatika', 'scan', 'Automatický skener', S.scan.every > 0, v => { S.scan.every = v ? 300 : 0; save(); scheduleScan(); }, 2, S.scan.every ? `každých ${Math.round(S.scan.every / 60)} min` : '', () => scanDialog()),
      R('Automatika', 'alerts', 'RSI upozornenia', alertsOn() > 0, v => { (S.alerts || []).forEach(a => { a.on = v; }); save(); scheduleAlerts(); if (v && !(S.alerts || []).length) alertsDialog(); }, alertsOn() > 3 ? 2 : 1, `${alertsOn()} aktívne`, () => alertsDialog()),
      R('Automatika', 'algo', '🧠 Algo živé signály', al > 0, null, al ? 2 : 0, `${al} systémov`, () => toggleAlgo(true)),
    ];
    for (const r of rows) { const s = r.k.startsWith('st:') && studies.find(x => 'st:' + x.uid === r.k); if (s) r.p = { study: studyStyle(s), label: stLabel(s) }; else if (FEAT_P[r.k]) r.p = { ...FEAT_P[r.k], ...(FEAT_P[r.k].bg && r.on ? { src: clone(S.bgImg) } : {}) }; }
    const ps = rows.filter(r => r.p), A = top && ps.length ? top.NX_featAll(ps.map(r => clone(r.p))) : null;
    if (A && A.n > 1) ps.forEach((r, i) => { r.all = [A.on[i], A.n]; });
    return rows;
  }
  function featuresDialog() {
    const d = openDialog(`<div class="dlg-h"><span>🎛 Prehľad funkcií – čo je zapnuté</span><button class="ib" data-x>✕</button></div><div class="dlg-b fm-dlg"><div class="fm-top"></div><div class="fm-body"></div></div>
      <div class="dlg-f"><button class="btn" data-fmoff title="Vypne všetko, čo graf zaťažuje (pozadie, animácie, analýzy, bubliny) – indikátory a obchody nechá">🪶 Odľahčiť graf</button><span class="grow"></span><button class="btn pri" data-x>Hotovo</button></div>`, null, 'wide fm-wide');
    $$('[data-x]', d).forEach(x => x.onclick = closeDialog);
    const paint = () => {
      const rows = featRows(), on = rows.filter(r => r.on), load = on.reduce((s, r) => s + r.cost, 0), lvl = load <= 4 ? 1 : load <= 9 ? 2 : load <= 15 ? 3 : 4;
      const series = units.reduce((n, u) => n + Object.keys(u.hists).length + Object.values(u.lines).reduce((m, l) => m + l.length, 0), 0);
      $('.fm-top', d).innerHTML = `<div class="fm-load c${lvl}"><b>Zaťaženie grafu: ${COST_TXT[lvl]}</b><span class="fm-bar"><i style="width:${Math.min(100, load * 5)}%"></i></span></div>
        <div class="muted">Zapnuté ${on.length} z ${rows.length} · prekreslenie grafu ${perf.build.toFixed(0)} ms · živý tik ${perf.tick.toFixed(1)} ms · ${series} čiar indikátorov · ${(disp || []).length} sviečok</div>`;
      const groups = [...new Set(rows.map(r => r.g))], many = rows.some(r => r.all);
      $('.fm-body', d).innerHTML = (many ? '<div class="fm-cols"><span>Tento graf</span><span>Všetky grafy</span></div>' : '') + groups.map(g => `<div class="sec2">${g}</div>` + rows.filter(r => r.g === g).map(r => `<div class="fm-row ${r.on ? 'on' : ''}"><label class="ctl"><input type="checkbox" data-fk="${esc(r.k)}" ${r.on ? 'checked' : ''} ${r.set ? '' : 'disabled'}></label>
        ${!many ? '' : r.all ? `<label class="ctl fm-all" title="Zapnúť / vypnúť vo všetkých grafoch tejto plochy"><input type="checkbox" data-fa="${esc(r.k)}" ${r.all[0] === r.all[1] ? 'checked' : ''}><small>${r.all[0]}/${r.all[1]}</small></label>` : '<span class="fm-all"></span>'}
        <span class="grow"><b>${esc(r.name)}</b>${r.info ? `<small>${esc(r.info)}</small>` : ''}</span><span class="fm-cost c${r.on ? Math.min(4, r.cost) : 0}" title="Zaťaženie: ${COST_TXT[Math.min(4, r.cost)]}">${'▮'.repeat(Math.max(1, Math.min(4, r.cost)))}</span>
        ${r.cfg ? `<button class="ib" data-fc="${esc(r.k)}" title="Nastavenia">⚙</button>` : '<span class="ib"></span>'}</div>`).join('')).join('');
      $$('[data-fk]', d).forEach(x => x.onchange = () => { const r = featRows().find(y => y.k === x.dataset.fk); if (r && r.set) { r.set(x.checked); save(); } setTimeout(paint, 250); });
      $$('[data-fa]', d).forEach(x => { const row = rows.find(y => y.k === x.dataset.fa); x.indeterminate = row.all[0] > 0 && row.all[0] < row.all[1];
        x.onchange = () => { const v = x.checked, top = featTop(); if (!top) return;
          if (v && row.p.bg && !row.on && !S.bgImg[bgPrev(row.p.bg)]) { paint(); return toast('Najprv vyber pozadie v tomto grafe (⚙), potom ho zapni na všetky'); }
          if (v && row.p.bg && !row.on) row.p.src = { ...clone(S.bgImg), [row.p.bg]: S.bgImg[bgPrev(row.p.bg)] };
          const n = top.NX_featAllPut(clone(row.p), v); toast(`${row.name}: ${v ? 'zapnuté' : 'vypnuté'} vo všetkých grafoch plochy (${n})`); setTimeout(paint, 250); }; });
      $$('[data-fc]', d).forEach(x => x.onclick = () => { const r = featRows().find(y => y.k === x.dataset.fc); if (r && r.cfg) { closeDialog(); r.cfg(); } });
    };
    $('[data-fmoff]', d).onclick = () => { for (const r of featRows()) if (r.on && r.set && ['photo', 'video', 'anim', 'tint', 'auto', 'major', 'range', 'fork', 'bubbles', 'scan'].includes(r.k)) r.set(false); save(); setTimeout(paint, 300); toast('🪶 Graf odľahčený'); };
    paint();
  }

  // ---- ⊞ every function in one place, by category; choose which buttons stay on the toolbar -------------------
  const FUNCS = [
    ['Graf', [['bSymbol', '◆', 'Symbol', 'Vyber trh'], ['bTf', '⏱', 'Timeframe', '1 s až 1 mesiac'], ['bLayout', '▦', 'Rozloženie a plochy', '1–10 grafov, prepínanie plôch'], ['saves', '💾', 'Uloženia', 'Ulož rozloženie pod názvom (s dátumom a časom), načítaj neskôr · Ctrl+S']]],
    ['Kreslenie a text', [['bHideInd', '👁', 'Skryť indikátory', 'Skryje / zobrazí indikátory v tomto grafe · Alt+H'], ['bCandles', '🕯', 'Sviečky', 'Typ grafu, tvar a farby sviečok'], ['bDraw', '✎', 'Kreslenie', 'Čiary, Fibonacci, vzory, tvary'], ['bText', 'T', 'Text', 'Poznámky, pin, tabuľka, obrázok, nápad']]],
    ['Analýza', [['bInd', 'ƒx', 'Indikátory', 'RSI, MACD, kĺzavé priemery, vzory'], ['bAlgos', '🧩', 'Algoritmy', 'Auto trendové čiary, order bloky, range a BOS, vidly, VWAP alarm'], ['lines', '📐', 'Čiary', 'Auto trendové čiary a úrovne'], ['volume', '🫧', 'Objem', 'Bubliny, delta, tok obchodov'], ['strats', '⚡', 'Stratégie nápadov', 'Zapnúť / vypnúť, R:R, stop'], ['bAlgo', '🧠', 'Algo', 'Overené stratégie, test, živé signály'], ['area', '✂', 'Oblasť do učenia', 'Označ sviečky, ktoré už prebehli: štatistika + indikátory v číslach, učí sa z nich 🎲 Long / short'],
      ['tech', '📊', 'Technicals', 'Súhrn pre všetky timeframy (v Knižnici)'], ['bScan', '🔍', 'Skenovať', 'Hľadá vstupy na trhoch'], ['bFeat', '🎛', 'Prehľad funkcií', 'Všetko, čo je zapnuté – vypni / zapni a pozri, ako zaťažuje graf'], ['alerts', '🔔', 'RSI upozornenia', 'Napr. RSI 80 / 20 na 1 minúte'], ['bReplay', '⏯', 'Replay', 'Tréning na histórii'], ['elec', '🔌', 'Electricals', 'Štatistiky: čo sa stalo pri akej hodnote indikátorov']]],
    ['Chamel', [['nexus', '◆', 'Chamel', 'Nástenka (poznámky, úlohy, nápady), uloženia, knižnica']]],
    ['Komunikácia', [['bChat', '💬', 'Chat', 'Tím, nápady, otázky pre Clauda'], ['news', '📰', 'Správy', 'Novinky, kalendár, odkazy (v okne chatu)']]],
    ['Vzhľad', [['bSettings', '⚙', 'Nastavenia', 'Graf, panel, jas'], ['styles', '🖼', 'Štýly', 'Fotky, videá, animácie, témy (aj v Nastaveniach)'], ['bFull', '⛶', 'Celá obrazovka', 'F11'], ['bUndo', '↶', 'Späť', 'Ctrl+Z'], ['bRedo', '↷', 'Znova', 'Ctrl+Y']]],
    ['Vzdelávanie', [['bLib', '📚', 'Knižnica', 'Formácie, stratégie, tipy']]],
  ];
  function applyHiddenButtons() { const H = S.panel.hide || []; $$('#toolbar .tbtn, #chartBar .tbtn').forEach(b => { if (!['bAll', 'bIdea', 'bAddons'].includes(b.id)) b.style.display = H.includes(b.id) ? 'none' : ''; }); fitToolbar(); }
  $('#bAll').onclick = e => {
    const html = () => `<div class="all-head"><b>Všetky funkcie</b><span class="muted">☆ = tlačidlo je v paneli</span></div>
      ${FUNCS.map(([cat, list]) => `<div class="sec">${cat}</div><div class="all-grid">${list.map(([id, ic, n, hint]) => { const onBar = id.startsWith('b') && !(S.panel.hide || []).includes(id);
        return `<div class="all-it" data-fn="${id}" title="${esc(hint)}"><span class="all-ic">${ic}</span><span class="grow"><b>${esc(n)}</b><small>${esc(hint)}</small></span>${id.startsWith('b') ? `<span class="all-pin ${onBar ? 'on' : ''}" data-pin="${id}" title="${onBar ? 'Skryť z panela' : 'Pridať do panela'}">${onBar ? '★' : '☆'}</span>` : ''}</div>`; }).join('')}</div>`).join('')}`;
    const bind = m => {
      $$('[data-pin]', m).forEach(x => x.onclick = ev => { ev.stopPropagation(); const id = x.dataset.pin, H = S.panel.hide = S.panel.hide || []; S.panel.hide = H.includes(id) ? H.filter(y => y !== id) : [...H, id]; save(); applyHiddenButtons(); m.innerHTML = html(); bind(m); });
      $$('[data-fn]', m).forEach(x => x.onclick = () => {
        const id = x.dataset.fn; closeMenu();
        if (id === 'nexus') return NEXUS.open();
        if (id === 'elec') return NEXUS.openApp('elec');
        if (id === 'saves') return NEXUS.openApp('saves');
        if (id === 'area') return areaLearn();
        if (id === 'alerts') return alertsDialog();
        if (id === 'script') return NEXUS.openApp('script');
        if (id === 'ticket') return NEXUS.toggleTicket();
        if (id === 'styles') return stylesDialog();
        if (id === 'lines') return autoMenu($('#bAlgos'));
        if (id === 'volume') return flowMenu($('#bAlgos'));
        if (id === 'strats') return strategiesDialog();
        if (id === 'tech') { LIB.close(); return openTech(); }
        if (id === 'news') return toggleNews(true);
        const b = $('#' + id); if (!b) return;
        // a hidden button still opens its menu: anchor it to ⊞
        if (b.style.display === 'none') { b.style.display = ''; b.click(); setTimeout(() => applyHiddenButtons(), 0); } else b.click();
      });
    };
    openMenu(e.currentTarget, html(), bind, { side: side(), cls: 'all-menu' });
  };

  // ---- the workspace dock: Plocha 1 / 2 / 3 … floating anywhere, as tabs above the chart or as a side panel of tabs ------
  // themes: background, accent, active tab, text
  const DOCK_THEMES = { blue: ['Modrá', 'rgba(20,23,32,.9)', '#2962ff', 'rgba(41,98,255,.3)', '#b2b5be'], gold: ['Zlatá', 'rgba(26,22,12,.93)', '#d4a017', 'rgba(212,160,23,.28)', '#e8d9a8'],
    green: ['Zelená', 'rgba(10,26,22,.92)', '#10b981', 'rgba(16,185,129,.28)', '#b8e0d2'], purple: ['Fialová', 'rgba(24,16,36,.92)', '#8b5cf6', 'rgba(139,92,246,.3)', '#d4c8f0'],
    neon: ['Neón', 'rgba(6,6,14,.94)', '#ff2bd6', 'rgba(0,229,255,.2)', '#9ef'], mono: ['Šedá', 'rgba(32,32,32,.92)', '#9e9e9e', 'rgba(255,255,255,.14)', '#ddd'],
    light: ['Svetlá', 'rgba(245,247,250,.96)', '#2962ff', 'rgba(41,98,255,.15)', '#333'] };
  const dockCfg = () => { const D = S.wsDock = S.wsDock || {}; for (const [k, v] of Object.entries({ on: true, x: null, y: null, vertical: false, min: false, mode: 'float', size: 100, theme: 'blue', names: true, sideW: null })) if (D[k] === undefined) D[k] = v; return D; };
  // names: true = always, false = only numbers, 'auto' = only numbers when the side panel is narrow
  const DOCK_NARROW = 110;
  const dockNames = D => D.names === 'auto' ? !(D.mode === 'side' && D.sideW && D.sideW < DOCK_NARROW) : !!D.names;
  function newWorkspace(clean) {
    const id = 'w' + Date.now().toString(36), n = S.workspaces.length + 1;
    S.workspaces.push({ id, name: clean ? `Čistý graf ${n}` : `Plocha ${n}`, layout: { n: 1, two: 'h', sync: true, panes: [] },
      main: { symbol: S.symbol, tf: S.tf }, own: clean ? cleanState() : snapOwn(), ...(clean ? { clean: true } : {}) });
    switchWorkspace(id);
    toast(clean ? '◻ Čistý graf: bez indikátorov, čiar a stratégií – čo tu zapneš, platí len pre túto plochu' : '▦ Nová plocha – začína s kópiou indikátorov, zmeny platia len pre ňu');
  }
  function paintDock() {
    if (EMBED) return;
    let d = $('#wsDock');
    const D = dockCfg();
    document.body.classList.remove('ws-top', 'ws-side');
    document.body.classList.toggle('dock-on', !!D.on);   // with the panel on, its ☰ hides / shows the top panel (the toolbar's own ☰ only without it)
    if (!D.on) { if (d) d.remove(); document.body.style.removeProperty('--ws-dock'); return; }
    if (!d) {
      d = document.createElement('div'); d.id = 'wsDock'; d.className = 'no-chart'; document.body.appendChild(d);
      let g = null;
      let wr = null;
      d.addEventListener('pointerdown', e => { if (!e.target.closest('[data-dwrz]')) return; wr = { x: e.clientX, w: d.getBoundingClientRect().width }; d.setPointerCapture(e.pointerId); e.preventDefault(); e.stopPropagation(); d.classList.add('rz'); }, true);
      d.addEventListener('pointermove', e => { if (!wr) return; const D = dockCfg(); D.sideW = Math.round(clampN(40, wr.w + e.clientX - wr.x, 420)); d.classList.toggle('nonames', !dockNames(D)); placeDock(); });
      d.addEventListener('pointerup', () => { if (wr) { wr = null; d.classList.remove('rz'); save(); paintDock(); } });
      d.addEventListener('dblclick', e => { if (e.target.closest('[data-dwrz]')) { dockCfg().sideW = null; save(); paintDock(); } });
      d.addEventListener('pointerdown', e => { if (!e.target.closest('[data-grip]') || S.wsDock.mode !== 'float') return; const r = d.getBoundingClientRect(); g = { x: e.clientX - r.left, y: e.clientY - r.top }; d.setPointerCapture(e.pointerId); e.preventDefault(); });
      d.addEventListener('pointermove', e => { if (!g) return; S.wsDock.x = e.clientX - g.x; S.wsDock.y = e.clientY - g.y; placeDock(); });
      d.addEventListener('pointerup', () => { if (g) { g = null; save(); } });
      d.addEventListener('click', e => {
        const D = dockCfg(), w = e.target.closest('[data-dws]'); if (w) { if (w.dataset.dws !== S.wsId) switchWorkspace(w.dataset.dws); paintDock(); return; }
        if (e.target.closest('[data-dadd]')) { newWorkspace(false); paintDock(); }
        if (e.target.closest('[data-dpz]')) presetsMenu(e.target.closest('[data-dpz]'));
        if (e.target.closest('[data-dcfg]')) dockMenu(e.target.closest('[data-dcfg]'));
        if (e.target.closest('[data-dtopbar]')) { S.topOff = !S.topOff; save(); applyToolbar(); paintDock(); }
        if (e.target.closest('[data-drot]')) { D.vertical = !D.vertical; save(); paintDock(); }
        if (e.target.closest('[data-dmin]')) { D.min = !D.min; save(); paintDock(); }
        if (e.target.closest('[data-dhide]')) { D.on = false; save(); paintDock(); toast('Prepínač plôch skrytý – zapneš ho v ▦ menu'); }
      });
      d.addEventListener('contextmenu', e => { e.preventDefault(); const w = e.target.closest('[data-dws]'); if (w) wsMenu(w, w.dataset.dws); else dockMenu(d); });
      // drag a workspace button to change the order (Alt+number follows the order)
      let dr = null, dropped = 0;
      const vertDock = () => { const D = dockCfg(); return D.mode === 'side' || (D.mode === 'float' && D.vertical); };
      d.addEventListener('pointerdown', e => { const b = e.target.closest('[data-dws]'); if (b && e.button === 0) dr = { id: b.dataset.dws, b, x: e.clientX, y: e.clientY, on: false, k: null }; });
      d.addEventListener('pointermove', e => {
        if (!dr) return;
        if (!dr.on) { if (Math.hypot(e.clientX - dr.x, e.clientY - dr.y) < 6) return; dr.on = true; d.setPointerCapture(e.pointerId); dr.b.classList.add('ws-dragging'); d.classList.add('ws-drag'); }
        const bs = $$('[data-dws]', d).filter(x => x !== dr.b), v = vertDock();
        let k = bs.length;
        for (let j = 0; j < bs.length; j++) { const q = bs[j].getBoundingClientRect(); if (v ? e.clientY < q.top + q.height / 2 : (e.clientY < q.bottom && e.clientX < q.left + q.width / 2) || e.clientY < q.top) { k = j; break; } }
        dr.k = k; bs.forEach((x, j) => { x.classList.toggle('ws-drop-b', j === k); x.classList.toggle('ws-drop-a', k === bs.length && j === bs.length - 1); });
      });
      const endDrag = () => {
        if (!dr) return; const x = dr; dr = null; if (!x.on) return;
        d.classList.remove('ws-drag'); dropped = Date.now();
        const w = S.workspaces.find(y => y.id === x.id), rest = S.workspaces.filter(y => y !== w);
        if (w && x.k !== null) { rest.splice(x.k, 0, w); const moved = rest.some((y, j) => y !== S.workspaces[j]); S.workspaces = rest; if (moved) { save(); toast(`↕ ${w.name} → miesto ${x.k + 1}`); } }
        paintDock();
      };
      d.addEventListener('pointerup', endDrag); d.addEventListener('pointercancel', endDrag);
      d.addEventListener('click', e => { if (Date.now() - dropped < 300) { e.stopImmediatePropagation(); dropped = 0; } }, true);
    }
    workspaces();
    const T = DOCK_THEMES[D.theme] || DOCK_THEMES.blue, docked = D.mode !== 'float';
    [['--wd-bg', 1], ['--wd-acc', 2], ['--wd-on', 3], ['--wd-tx', 4]].forEach(([v, i]) => d.style.setProperty(v, T[i]));
    document.body.style.setProperty('--dock-bg', T[1]); document.body.style.setProperty('--dock-tx', T[4]);   // the top panel's ☰ (when hidden) matches this panel
    d.style.zoom = D.size / 100;
    d.className = `no-chart dock-${D.mode}${!docked && D.vertical ? ' vert' : ''}${D.min ? ' mini' : ''}${dockNames(D) ? '' : ' nonames'}${D.theme === 'light' ? ' light' : ''}`;
    d.innerHTML = `${docked ? '' : '<span class="ws-grip" data-grip title="Potiahni a presuň · pravý klik = nastavenia">⋮⋮</span>'}${S.workspaces.map((w, i) => `<button data-dws="${w.id}" class="${w.id === S.wsId ? 'on' : ''}${w.color ? ' ws-col' : ''}"${w.color ? ` style="--wc:${esc(w.color)}"` : ''} title="${esc(w.name)} · Alt+${i + 1}${w.clean ? ' · čistý graf' : ''} · potiahni = zmeniť poradie · pravý klik = možnosti plochy"><b>${i + 1}</b><span>${w.clean ? '◻ ' : ''}${esc(w.name)}</span><small class="ws-n" title="Počet grafov">${w.layout.n}</small></button>`).join('')}
      <button data-dadd title="Nová plocha">＋</button><button data-dpz id="bWsPresets" title="Presety plôch: uložené rozloženia grafov s timeframami a nastaveniami">★</button>
      <button data-dcfg title="Veľkosť, farby, umiestnenie (karty hore / v bočnom paneli)">⚙</button><button data-dtopbar class="ws-topbar" title="${S.topOff ? 'Zobraziť' : 'Skryť'} horný panel">☰</button>${docked ? '' : `<button data-drot title="Otočiť (vodorovne / zvislo)">⤾</button><button data-dmin title="Zbaliť / rozbaliť">${D.min ? '▸' : '–'}</button>`}<button data-dhide title="Skryť prepínač plôch (vrátiš ho v ▦ menu)">✕</button>${D.mode === 'side' ? '<span class="ws-rz" data-dwrz title="Potiahni = šírka panela (text ostáva rovnaký) · dvojklik = automatická šírka"></span>' : ''}`;
    placeDock();
  }
  function placeDock() {
    const d = $('#wsDock'), D = S.wsDock; if (!d) return;
    const grid = $('#paneGrid') || $('#chartWrap'), z = (D.size || 100) / 100;
    if (D.mode === 'top' || D.mode === 'side') {
      // docked: the chart area makes room for the tabs (margin), the tabs sit in that room
      document.body.classList.add(D.mode === 'top' ? 'ws-top' : 'ws-side');
      d.style.width = D.mode === 'side' && D.sideW ? D.sideW / z + 'px' : ''; d.style.height = ''; if (D.mode === 'side' && D.sideW) d.style.maxWidth = 'none';
      const r0 = d.getBoundingClientRect();
      document.body.style.setProperty('--ws-dock', Math.ceil(D.mode === 'top' ? r0.height : r0.width) + 'px');
      const r = grid.getBoundingClientRect();
      if (D.mode === 'top') { d.style.left = r.left / z + 'px'; d.style.top = (r.top - r0.height) / z + 'px'; d.style.width = r.width / z + 'px'; }
      else { d.style.left = (r.left - r0.width) / z + 'px'; d.style.top = r.top / z + 'px'; d.style.height = r.height / z + 'px'; }
      if (D.mode === 'side') d.style.maxWidth = D.sideW ? 'none' : '';
      return;
    }
    d.style.width = d.style.height = '';
    const w = d.offsetWidth * z, h = d.offsetHeight * z, x = D.x ?? innerWidth / 2 + 60, y = D.y ?? innerHeight - h - 14;
    d.style.left = Math.max(0, Math.min(innerWidth - w, x)) / z + 'px'; d.style.top = Math.max(0, Math.min(innerHeight - h, y)) / z + 'px';
  }
  window.addEventListener('resize', () => placeDock());
  // right click on a workspace in the dock: rename, market, timeframe, chart count, duplicate, order, delete – for that one workspace
  const WS_TFS = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'];
  // soft highlight of one workspace in the dock (w.color); null = none
  const WS_COLORS = [['Modrá', '#5b8def'], ['Tyrkysová', '#3fb6b2'], ['Zelená', '#5fb174'], ['Žltá', '#d9b64a'], ['Oranžová', '#e0905a'], ['Červená', '#d96c6c'], ['Ružová', '#cf7bab'], ['Fialová', '#9a80d8']];
  const paneKey = (id, k) => NSK + ':pane' + id + '-' + k;            // settings of the extra chart k (2…10) of a workspace
  function wsMenu(anchor, id) {
    const W = () => S.workspaces.find(x => x.id === id), cur = () => S.wsId === id;
    const html = () => {
      const w = W(); if (!w) return '<div class="it muted">plocha neexistuje</div>';
      const i = S.workspaces.indexOf(w), n = w.layout.n || 1, main = cur() ? { symbol: S.symbol, tf: S.tf } : w.main || {};
      return `<div class="sec">${i + 1} · ${esc(w.name)} · ${n} ${n === 1 ? 'graf' : n < 5 ? 'grafy' : 'grafov'}${cur() ? ' · otvorená' : ''}</div>
        ${cur() ? '' : `<div class="it" data-wo><span class="ic">▶</span><span class="grow">Otvoriť plochu</span><small class="muted">Alt+${i + 1}</small></div>`}
        <div class="it" data-wr><span class="ic">✎</span><span class="grow">Premenovať</span></div>
        <div class="sec">Zvýraznenie plochy</div>
        <div class="ws-cols"><span data-wcol="" class="none ${w.color ? '' : 'on'}" title="Bez farby">✕</span>${WS_COLORS.map(([t, c]) => `<span data-wcol="${c}" class="${w.color === c ? 'on' : ''}" style="--wc:${c}" title="${t}"></span>`).join('')}</div>
        <div class="sec">Trh${n > 1 ? ' – všetky grafy plochy' : ''}</div>
        <div class="ws-chips">${(META.symbols || []).map(x => `<span data-wsym="${x.id}" class="${main.symbol === x.id ? 'on' : ''}">${esc(x.name)}</span>`).join('')}</div>
        <div class="sec">Timeframe hlavného grafu</div>
        <div class="ws-chips">${WS_TFS.map(t => `<span data-wtf="${t}" class="${main.tf === t ? 'on' : ''}">${t}</span>`).join('')}</div>
        <div class="sec">Počet grafov</div>
        <div class="ws-chips nums">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => `<span data-wn="${k}" class="${n === k ? 'on' : ''}">${k}</span>`).join('')}</div>
        ${n > 1 ? `<label class="it"><input type="checkbox" data-wsync ${w.layout.sync ? 'checked' : ''}><span class="grow">Rovnaký trh vo všetkých grafoch</span></label>` : ''}
        <label class="it"><input type="checkbox" data-wscr ${SCR(w.layout).on ? 'checked' : ''}><span class="grow">📜 Grafy pod sebou – rolovať nadol<br><small class="muted">veľké grafy, napr. 1m · 15m · 1h · 4h pod sebou na jednej ploche</small></span></label>
        ${SCR(w.layout).on ? `<div class="ws-chips">${[50, 75, 100, 125].map(v => `<span data-wsh="${v}" class="${SCR(w.layout).h === v ? 'on' : ''}">${v} %</span>`).join('')}<span class="muted" style="background:none;cursor:default">výška grafu</span></div>` : ''}
        <div class="sep"></div>
        <div class="it" data-wpz><span class="ic">★</span><span class="grow">Uložiť ako preset…</span></div>
        <div class="it" data-wdup><span class="ic">⧉</span><span class="grow">Duplikovať plochu</span></div>
        ${i > 0 ? '<div class="it" data-wmv="-1"><span class="ic">↑</span><span class="grow">Posunúť vyššie</span></div>' : ''}
        ${i < S.workspaces.length - 1 ? '<div class="it" data-wmv="1"><span class="ic">↓</span><span class="grow">Posunúť nižšie</span></div>' : ''}
        ${S.workspaces.length > 1 ? '<div class="it ws-del" data-wdel><span class="ic">🗑</span><span class="grow">Zmazať plochu</span></div>' : ''}`;
    };
    const redo = m => { paintDock(); m.innerHTML = html(); bind(m); };
    const bind = m => {
      const w = W(); if (!w) return;
      const on = (sel, fn) => $$(sel, m).forEach(x => x.onclick = () => fn(x));
      on('[data-wo]', () => { closeMenu(); if (!cur()) switchWorkspace(id); paintDock(); });
      on('[data-wr]', () => { const v = prompt('Názov plochy', w.name); if (v && v.trim()) { w.name = v.trim().slice(0, 30); save(); redo(m); } });
      on('[data-wcol]', x => { if (x.dataset.wcol) w.color = x.dataset.wcol; else delete w.color; save(); redo(m); });
      on('[data-wsym]', x => {
        const sy = x.dataset.wsym;
        (w.layout.panes || []).forEach(p => { p.symbol = sy; });
        if (cur()) { if (!w.layout.sync) eachPane(f => f.NX_setSymbol && f.NX_setSymbol(sy)); setAndReload({ symbol: sy }); }
        else { w.main = { ...(w.main || {}), symbol: sy }; save(); }
        toast(`⇄ ${w.name}: ${(SYM[sy] || {}).name || sy}`); redo(m);
      });
      on('[data-wtf]', x => { const tf = x.dataset.wtf; if (cur()) setAndReload({ tf }); else { w.main = { ...(w.main || {}), tf }; save(); } redo(m); });
      on('[data-wn]', x => { w.layout.n = +x.dataset.wn; if (w.layout.n === 2 && !w.layout.two) w.layout.two = 'h'; save(); if (cur()) applyLayout(); redo(m); });
      const sc = $('[data-wscr]', m); sc.onchange = () => { setPageScroll(sc.checked, w.layout); redo(m); };
      on('[data-wsh]', x => { w.layout.scrollH = +x.dataset.wsh; save(); if (cur()) applyLayout(); redo(m); });
      const sy = $('[data-wsync]', m); if (sy) sy.onchange = () => { w.layout.sync = sy.checked; save(); if (cur() && sy.checked) eachPane(f => f.NX_setSymbol && f.NX_setSymbol(S.symbol)); };
      on('[data-wpz]', () => { const v = prompt('Názov presetu', w.name); if (v && v.trim()) { savePreset(v, w); redo(m); } });
      on('[data-wdup]', () => {
        const nid = 'w' + Date.now().toString(36), c = JSON.parse(JSON.stringify(w));
        Object.assign(c, { id: nid, name: (w.name + ' (kópia)').slice(0, 30) });
        if (cur()) { c.main = { symbol: S.symbol, tf: S.tf }; c.own = snapOwn(); }
        for (let k = 2; k <= 10; k++) { const v = localStorage.getItem(paneKey(id, k)); if (v !== null) localStorage.setItem(paneKey(nid, k), v); }
        S.workspaces.splice(S.workspaces.indexOf(w) + 1, 0, c); save(); toast(`⧉ ${c.name}`); redo(m);
      });
      on('[data-wmv]', x => { const a = S.workspaces, i = a.indexOf(w), j = i + +x.dataset.wmv; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; save(); redo(m); });
      on('[data-wdel]', () => {
        if (S.workspaces.length < 2 || !confirm(`Zmazať plochu „${w.name}“ (${w.layout.n || 1} ${(w.layout.n || 1) === 1 ? 'graf' : 'grafy'})?`)) return;
        closeMenu();
        if (cur()) switchWorkspace(S.workspaces.find(x => x !== w).id);
        S.workspaces = S.workspaces.filter(x => x !== w);
        for (let k = 2; k <= 10; k++) localStorage.removeItem(paneKey(id, k));
        save(); paintDock(); toast(`🗑 Plocha „${w.name}“ zmazaná`);
      });
    };
    const D = dockCfg();
    openMenu(anchor, html(), bind, { cls: 'dock-menu ws-menu', side: D.mode === 'side' || (D.mode === 'float' && D.vertical) ? 'right' : D.mode === 'float' ? 'up' : undefined });
  }
  // ---- ★ presets of a workspace: layout, symbol and timeframe of every chart, indicators, algorithms and look. Drawings are never
  // stored or changed. Click = use it on the open workspace (can be taken back), right click = a small picture of it
  let pzUndo = null;
  const PZ_KEYS = OWN_KEYS.filter(k => k !== 'drawings' && k !== 'zoom');
  const pickKeys = st => clone(Object.fromEntries(PZ_KEYS.filter(k => st[k] !== undefined).map(k => [k, st[k]])));
  const grafov = n => `${n} ${n === 1 ? 'graf' : n < 5 ? 'grafy' : 'grafov'}`;
  function capturePreset(w) {
    const cur = w.id === S.wsId, layout = clone(w.layout), panes = {};
    layout.panes = (layout.panes || []).slice(0, Math.max(0, nTotal(layout) - 1));
    for (let k = 2; k <= nTotal(layout); k++) { const st = LS.get(paneKey(w.id, k), null); if (st) panes[k] = pickKeys(st); }
    return { layout, main: cur ? { symbol: S.symbol, tf: S.tf } : clone(w.main || { symbol: S.symbol, tf: S.tf }), own: pickKeys(cur || !w.own ? snapOwn() : w.own), panes };
  }
  function savePreset(name, w = workspaces(), old) {
    const p = { id: old ? old.id : 'p' + Date.now().toString(36), name: String(name).trim().slice(0, 30), ...capturePreset(w) }, L = S.wsPresets;
    if (old) L[L.indexOf(old)] = p; else L.push(p);
    save(); toast(`★ Preset „${p.name}“ uložený · ${grafov(nTotal(p.layout))}`);
    return p;
  }
  function writePanes(id, p) {
    let base = null;
    for (const k in p.panes) {
      const st = LS.get(paneKey(id, k), null) || (base = base || (() => { const b = clone(S); ['workspaces', 'wsPresets', 'drawings', 'nexus'].forEach(x => delete b[x]); return b; })());
      LS.set(paneKey(id, k), { ...st, ...clone(p.panes[k]) });
    }
  }
  function usePreset(p, undo) {
    const w = workspaces(), before = { ws: w.id, ...capturePreset(w) };
    $$('#paneGrid iframe.pane').forEach(f => f.remove());       // closed first, so they cannot save over the new settings
    writePanes(w.id, p);
    w.layout = clone(p.layout); w.main = clone(p.main); w.own = { ...snapOwn(), ...clone(p.own) };
    pzUndo = undo ? null : before;
    loadWs(w.id);
    toast(undo ? '↩ Plocha je späť ako pred presetom' : `★ ${p.name} · späť: ★ → Vrátiť`);
  }
  function presetAsNew(p) {
    const id = 'w' + Date.now().toString(36);
    writePanes(id, p);
    S.workspaces.push({ id, name: p.name, layout: clone(p.layout), main: clone(p.main), own: { ...snapOwn(), drawings: {}, ...clone(p.own) } });
    switchWorkspace(id);
  }
  // the charts as small boxes in the real proportions; full = with timeframe and symbol
  function presetPic(p, full) {
    const L = p.layout, [cols, rows, span] = GRIDS[layoutKey(L)] || GRIDS[1], g = gridSizes(L, cols, rows), n = nTotal(L), fr = a => a.map(v => `minmax(0,${+v.toFixed(2)}fr)`).join(' ');
    const extra = Math.max(0, Math.ceil((n - L.n) / g.c.length)), cell = i => (i ? (L.panes || [])[i - 1] || {} : p.main), sy = i => (i && L.sync ? p.main.symbol : cell(i).symbol);
    return `<div class="pz-pic${full ? ' full' : ''}" style="grid-template-columns:${fr(g.c)};grid-template-rows:${fr([...g.r, ...Array(extra).fill(1)])}">${Array.from({ length: n }, (_, i) => `<i${!i && span ? ' style="grid-row:span 2"' : ''}>${full ? `<b>${esc(cell(i).tf || '?')}</b><small>${esc((SYM[sy(i)] || {}).name || sy(i) || '')}</small>` : ''}</i>`).join('')}</div>`;
  }
  const pzSide = () => { const D = dockCfg(); return D.mode === 'side' || (D.mode === 'float' && D.vertical) ? 'right' : D.mode === 'float' ? 'up' : undefined; };
  function presetsMenu(anchor) {
    const html = () => `<div class="sec">★ Presety plôch</div>${S.wsPresets.map(p => `<div class="it" data-pz="${p.id}" title="Klik = použiť na otvorenú plochu · pravý klik = náhľad">${presetPic(p)}<span class="grow">${esc(p.name)}</span><small>${grafov(nTotal(p.layout))}</small></div>`).join('') || '<div class="muted pz-no">Zatiaľ žiadny. Nastav si plochu a ulož ju sem.</div>'}
      ${pzUndo && pzUndo.ws === S.wsId ? '<div class="it" data-pzundo><span class="ic">↩</span><span class="grow">Vrátiť plochu pred presetom</span></div>' : ''}
      <div class="sep"></div><div class="sec">Uložiť otvorenú plochu</div><div class="pz-new"><input data-pzn maxlength="30" placeholder="Názov presetu"><button class="btn sm" data-pzs>Uložiť</button></div>
      ${S.wsPresets.length ? '<div class="muted pz-no">Klik = použiť · pravý klik = náhľad a úpravy</div>' : ''}`;
    const bind = m => {
      const find = x => S.wsPresets.find(p => p.id === x.dataset.pz), inp = $('[data-pzn]', m);
      $$('[data-pz]', m).forEach(x => { x.onclick = () => { const p = find(x); closeMenu(); if (p) usePreset(p); }; x.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); const p = find(x); closeMenu(); if (p) presetPreview(anchor, p.id); }; });
      const u = $('[data-pzundo]', m); if (u) u.onclick = () => { const p = pzUndo; closeMenu(); usePreset(p, true); };
      const add = () => { const v = inp.value.trim(); if (!v) { inp.focus(); return toast('Napíš názov presetu'); } savePreset(v); m.innerHTML = html(); bind(m); };
      $('[data-pzs]', m).onclick = add; inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') add(); };
    };
    openMenu(anchor, html(), bind, { cls: 'dock-menu pz-menu', side: pzSide() });
  }
  function presetPreview(anchor, id) {
    const P = () => S.wsPresets.find(p => p.id === id);
    const html = () => { const p = P(); return `<div class="it alg-back" data-pzb><span class="ic">‹</span><span class="grow">Presety</span></div><div class="pz-h"><b>${esc(p.name)}</b><small>${grafov(nTotal(p.layout))}</small></div>${presetPic(p, true)}
      <div class="it" data-pa="use"><span class="ic">▶</span><span class="grow">Použiť na otvorenú plochu</span></div><div class="it" data-pa="new"><span class="ic">＋</span><span class="grow">Otvoriť ako novú plochu</span></div><div class="sep"></div>
      <div class="it" data-pa="upd"><span class="ic">⟳</span><span class="grow">Prepísať podľa otvorenej plochy</span></div><div class="it" data-pa="ren"><span class="ic">✎</span><span class="grow">Premenovať</span></div><div class="it ws-del" data-pa="del"><span class="ic">🗑</span><span class="grow">Zmazať preset</span></div>`; };
    const bind = m => {
      $('[data-pzb]', m).onclick = () => { closeMenu(); presetsMenu(anchor); };
      $$('[data-pa]', m).forEach(x => x.onclick = () => {
        const p = P(), k = x.dataset.pa; if (!p) return closeMenu();
        if (k === 'use') { closeMenu(); usePreset(p); } else if (k === 'new') { closeMenu(); presetAsNew(p); }
        else if (k === 'upd') { if (confirm(`Prepísať preset „${p.name}“ podľa otvorenej plochy?`)) { savePreset(p.name, undefined, p); m.innerHTML = html(); bind(m); } }
        else if (k === 'ren') { const v = prompt('Názov presetu', p.name); if (v && v.trim()) { p.name = v.trim().slice(0, 30); save(); m.innerHTML = html(); bind(m); } }
        else if (confirm(`Zmazať preset „${p.name}“? Plochy ostanú, ako sú.`)) { S.wsPresets = S.wsPresets.filter(y => y !== p); save(); closeMenu(); presetsMenu(anchor); }
      });
    };
    openMenu(anchor, html(), bind, { cls: 'dock-menu pz-menu', side: pzSide() });
  }
  function dockMenu(anchor) {
    const D = dockCfg();
    const html = () => `<div class="sec">Umiestnenie prepínača plôch</div>
      ${[['float', '🪟 Plávajúci (potiahni kamkoľvek)'], ['top', '▭ Karty hore nad grafom'], ['side', '▯ Karty v bočnom paneli vľavo']].map(([k, n]) => `<div class="it ${D.mode === k ? 'on' : ''}" data-dm="${k}"><span class="ic">${D.mode === k ? '✓' : ''}</span><span class="grow">${n}</span></div>`).join('')}
      <div class="sec">Veľkosť</div><div class="it" style="cursor:default"><span class="op" style="width:100%"><input type="range" min="70" max="170" step="5" data-dsz value="${D.size}"><b>${D.size} %</b></span></div>
      <div class="sec">Názvy plôch</div>${[[true, 'Zobraziť názvy'], ['auto', 'Automaticky – len čísla, keď je bočný panel úzky'], [false, 'Skryť názvy (len čísla)']].map(([v, n]) => `<div class="it ${D.names === v ? 'on' : ''}" data-dnm="${v}"><span class="ic">${D.names === v ? '✓' : ''}</span><span class="grow">${n}</span></div>`).join('')}
      ${D.mode === 'side' ? `<div class="sec">Šírka bočného panela</div><div class="it" style="cursor:default"><span class="op" style="width:100%"><input type="range" min="40" max="420" step="5" data-dsw value="${D.sideW || 140}"><b>${D.sideW ? D.sideW + ' px' : 'auto'}</b></span></div>
      <div class="it" data-dswa><span class="ic">↺</span><span class="grow">Automatická šírka <small class="muted">· alebo potiahni pravý okraj panela</small></span></div>` : ''}
      <div class="sec">Farebná téma</div><div class="dock-themes">${Object.entries(DOCK_THEMES).map(([k, t]) => `<span data-dt="${k}" class="${D.theme === k ? 'on' : ''}" style="background:${t[1]};border-color:${t[2]};color:${t[4]}" title="${t[0]}"><i style="background:${t[2]}"></i>${t[0]}</span>`).join('')}</div>
      <div class="sep"></div><div class="it" data-dnew><span class="ic">＋</span><span class="grow">Nová plocha</span></div><div class="it" data-dnclean><span class="ic">◻</span><span class="grow">Čistý graf (prázdne plátno, vlastné nastavenia)</span></div>`;
    const bind = m => {
      $$('[data-dm]', m).forEach(x => x.onclick = () => { D.mode = x.dataset.dm; save(); paintDock(); m.innerHTML = html(); bind(m); });
      const sz = $('[data-dsz]', m); sz.oninput = () => { D.size = +sz.value; sz.nextElementSibling.textContent = D.size + ' %'; paintDock(); clearTimeout(sz._t); sz._t = setTimeout(save, 300); };
      $$('[data-dnm]', m).forEach(x => x.onclick = () => { const v = x.dataset.dnm; D.names = v === 'auto' ? 'auto' : v === 'true'; save(); paintDock(); m.innerHTML = html(); bind(m); });
      const sw = $('[data-dsw]', m); if (sw) sw.oninput = () => { D.sideW = +sw.value; sw.nextElementSibling.textContent = D.sideW + ' px'; paintDock(); clearTimeout(sw._t); sw._t = setTimeout(save, 300); };
      const swa = $('[data-dswa]', m); if (swa) swa.onclick = () => { D.sideW = null; save(); paintDock(); m.innerHTML = html(); bind(m); };
      $$('[data-dt]', m).forEach(x => x.onclick = () => { D.theme = x.dataset.dt; save(); paintDock(); m.innerHTML = html(); bind(m); });
      $('[data-dnew]', m).onclick = () => { closeMenu(); newWorkspace(false); };
      $('[data-dnclean]', m).onclick = () => { closeMenu(); newWorkspace(true); };
    };
    openMenu(anchor, html(), bind, { cls: 'dock-menu' });
  }

  // right click on the toolbar (left / right / top / bottom): where it sits, how wide and how see-through it is
  $('#toolbar').addEventListener('contextmenu', e => {
    if (e.target.closest('input, textarea, select')) return;
    e.preventDefault();
    const P = S.panel, POS = [['top', '⬆ Hore'], ['left', '⬅ Vľavo'], ['right', '➡ Vpravo'], ['bottom', '⬇ Dole'], ...(EMBED ? [['hidden', '🙈 Skryť']] : [])];
    const html = () => `<div class="sec">Panel nástrojov – umiestnenie</div>
      ${POS.map(([k, n]) => `<div class="it ${S.toolbar === k ? 'on' : ''}" data-tbp="${k}"><span class="ic">${S.toolbar === k ? '✓' : ''}</span><span class="grow">${n}</span></div>`).join('')}
      ${['left', 'right'].includes(S.toolbar) ? `<div class="sec">Bočný panel</div>
      <div class="it" style="cursor:default"><span class="grow">Šírka</span><span class="op" style="width:150px"><input type="range" min="20" max="64" data-tbs="sideW" value="${P.sideW || 30}"><b>${P.sideW || 30} px</b></span></div>
      <div class="it" style="cursor:default"><span class="grow">Krytie</span><span class="op" style="width:150px"><input type="range" min="0" max="100" data-tbs="sideOpacity" value="${P.sideOpacity ?? 100}"><b>${P.sideOpacity ?? 100} %</b></span></div>
      <label class="it"><input type="checkbox" data-tbf ${P.sideFloat ? 'checked' : ''}><span class="grow">Plávať nad grafom (graf sa nezúži)</span></label>` : ''}
      ${topPanel() ? `<div class="it" style="cursor:default"><span class="grow">Veľkosť</span><span class="op" style="width:170px"><input type="range" min="70" max="220" step="5" data-tbs="topZ" value="${P.topZ || 100}"><b>${P.topZ || 100} %</b></span></div>` : ''}
      ${EMBED ? '' : `<label class="it"><input type="checkbox" data-tbstart ${P.startHidden !== false ? 'checked' : ''}><span class="grow">Pri štarte aplikácie panel skryť (všetky grafy)</span></label>`}
      <div class="sep"></div><div class="it" data-tbset><span class="ic">⚙</span><span class="grow">Ďalšie nastavenia panela…</span></div>
      ${EMBED || dockCfg().on ? '' : '<div class="it" data-tbdock><span class="ic">▦</span><span class="grow">Zobraziť prepínač plôch</span></div>'}`;
    const bind = m => {
      $$('[data-tbp]', m).forEach(x => x.onclick = () => { const k = x.dataset.tbp; if (k === 'hidden') { S.lastToolbar = S.toolbar; closeMenu(); } S.toolbar = k; save(); applyToolbar(); applySide(); if (k !== 'hidden') { m.innerHTML = html(); bind(m); } });
      $$('[data-tbs]', m).forEach(x => x.oninput = () => { P[x.dataset.tbs] = +x.value; x.nextElementSibling.textContent = x.value + (x.dataset.tbs === 'sideW' ? ' px' : ' %'); applySide(); applyTopSize(); clearTimeout(x._t); x._t = setTimeout(save, 300); });
      const st = $('[data-tbstart]', m); if (st) st.onchange = () => { P.startHidden = st.checked; save(); toast(st.checked ? 'Panel nástrojov bude pri štarte skrytý na všetkých grafoch' : 'Panel nástrojov zostane pri štarte tak, ako ho necháš'); };
      const fl = $('[data-tbf]', m); if (fl) fl.onchange = () => { P.sideFloat = fl.checked; save(); applySide(); };
      $('[data-tbset]', m).onclick = () => { closeMenu(); settings('panel'); };
      const dk = $('[data-tbdock]', m); if (dk) dk.onclick = () => { dockCfg().on = true; save(); paintDock(); closeMenu(); };
    };
    const a = document.createElement('div'); Object.assign(a.style, { position: 'fixed', left: e.clientX + 'px', top: e.clientY + 'px', width: '1px', height: '1px' }); document.body.appendChild(a);
    openMenu(a, html(), bind, { cls: 'tb-menu' }); setTimeout(() => a.remove(), 0);
  });

  // ---- side toolbar: thin by default, own width, see-through, floating over the chart -----------------------------
  function applySide() {
    const P = S.panel, r = document.documentElement.style;
    r.setProperty('--tb-sw', (P.sideW || 30) + 'px');
    r.setProperty('--tb-sbg', rgba(P.bg, P.sideOpacity ?? 100));
    document.body.classList.toggle('tb-float', !!P.sideFloat && ['left', 'right'].includes(S.toolbar));
  }


  // ---- styles: chart backgrounds (seasons) and colour themes ---------------------------------------
  const bgLayer = $('#bgLayer'), bgDim = $('#bgDim');
  const bgId = () => (S.bgImg.auto ? seasonId() : S.bgImg.id);
  function bgUrl() {
    const id = bgId();
    if (id === 'custom') return LS.get('nx-bg-custom', '') || S.bgImg.url || '';
    if (id.startsWith('photo:')) return photoUrl(id.slice(6));
    return id === 'none' ? '' : BG.url(id);
  }
  function hasBg() { return (S.tint && S.tint.on) || !!bgUrl() || (!EMBED && !!S.bgImg.video) || (!EMBED && !['none', 'kenburns', undefined].includes(S.bgImg.anim)); }
  // ---- animated backgrounds: CSS layers (cheap, GPU) or a small canvas at ≤ 30 fps that stops when the tab is hidden ----
  const ANIMS = {
    none: ['Bez animácie', 'linear-gradient(135deg,#161a25,#1e222d)', 'Základné'],
    aurora: ['Polárna žiara', 'linear-gradient(160deg,#04131f,#0b3b3a 45%,#3b1d5c)', 'Príroda'],
    fog: ['Hmla nad grafom', 'linear-gradient(180deg,#1b2433,#3a4658 55%,#1b2433)', 'Príroda'],
    waves: ['Oceán', 'linear-gradient(180deg,#06121f,#0b3556 60%,#0e4f78)', 'Príroda'],
    snow: ['Sneženie', 'linear-gradient(180deg,#0f1724,#233148)', 'Počasie'],
    rain: ['Dážď', 'linear-gradient(180deg,#0b0f17,#1c2533)', 'Počasie'],
    storm: ['Búrka s bleskami', 'linear-gradient(180deg,#07090e,#1a1f2b)', 'Počasie'],
    money: ['Tlač peňazí', 'linear-gradient(180deg,#0b1a12,#14402a)', 'Efekty'],
    fire: ['Oheň', 'linear-gradient(0deg,#3a0d02,#120604 70%)', 'Efekty'],
    spotlights: ['Reflektory (slávnostné)', 'linear-gradient(180deg,#0a0716,#1c1236)', 'Efekty'],
    fireworks: ['Ohňostroj', 'linear-gradient(180deg,#05060d,#141a33)', 'Efekty'],
    neon: ['Neónové farby', 'linear-gradient(135deg,#ff2bd6,#2962ff,#00e5ff)', 'Efekty'],
    bokeh: ['Bokeh svetlá', 'radial-gradient(circle at 30% 40%,#ffb30055,transparent 40%),radial-gradient(circle at 70% 60%,#00e5ff44,#0b0f17 60%)', 'Efekty'],
    matrix: ['Digitálny dážď čísel', 'linear-gradient(180deg,#020a04,#04150a)', 'Efekty'],
    nebula: ['Hmlovina', 'radial-gradient(circle at 30% 40%,#5b2a86,transparent 60%),radial-gradient(circle at 70% 60%,#1f5f9e,#03040a 70%)', 'Vesmír'],
    kenburns: ['Pomalý pohyb fotky', 'linear-gradient(135deg,#2b3a2f,#5c4a32)', 'Základné'],
  };
  const CSS_ANIMS = { aurora: 3, nebula: 3, fog: 3, waves: 3, spotlights: 4, neon: 2 };
  // canvas effects: init(w, h) → state, step(g, w, h, state, speed)
  const rnd = (a, b) => a + Math.random() * (b - a);
  const FX = {
    snow: { init: (w, h) => Array.from({ length: 110 }, () => ({ x: rnd(0, w), y: rnd(0, h), v: rnd(0.4, 1.4), r: rnd(1, 3.2), ph: rnd(0, 6.3) })),
      step: (g, w, h, P, sp) => { g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); for (const p of P) { p.ph += 0.02; p.x += Math.sin(p.ph) * 0.4; p.y += p.v * sp; if (p.y > h + 5) { p.y = -5; p.x = rnd(0, w); } g.moveTo(p.x + p.r, p.y); g.arc(p.x, p.y, p.r, 0, 6.28); } g.fill(); } },
    rain: { init: (w, h) => Array.from({ length: 150 }, () => ({ x: rnd(0, w), y: rnd(0, h), v: rnd(7, 13), l: rnd(10, 22) })),
      step: (g, w, h, P, sp, st) => {
        if (st && st.storm) { if (st.flash > 0) { g.fillStyle = `rgba(200,210,255,${st.flash * 0.25})`; g.fillRect(0, 0, w, h); st.flash -= 0.08; } else if (Math.random() < 0.004) st.flash = 1; }
        g.strokeStyle = 'rgba(180,200,230,.35)'; g.lineWidth = 1; g.beginPath();
        for (const p of P) { p.y += p.v * sp; p.x -= p.v * sp * 0.15; if (p.y > h + 20) { p.y = -20; p.x = rnd(0, w + 40); } g.moveTo(p.x, p.y); g.lineTo(p.x + p.l * 0.15, p.y - p.l); }
        g.stroke(); } },
    // banknotes come out of a press at the top and float down, turning
    money: { init: (w, h) => Array.from({ length: 34 }, () => ({ x: rnd(0, w), y: rnd(-h, h), v: rnd(0.6, 1.6), a: rnd(0, 6.3), va: rnd(-0.02, 0.02), s: rnd(0.7, 1.25), fl: rnd(0, 6.3) })),
      step: (g, w, h, P, sp) => {
        const press = 26;
        const grd = g.createLinearGradient(0, 0, 0, press); grd.addColorStop(0, '#2a2f38'); grd.addColorStop(1, '#14171d');
        g.fillStyle = grd; g.fillRect(0, 0, w, press); g.fillStyle = 'rgba(255,255,255,.08)'; for (let x = (Date.now() / 20) % 40; x < w; x += 40) g.fillRect(x, 6, 20, 3);
        for (const p of P) {
          p.y += p.v * sp; p.a += p.va * sp; p.fl += 0.05 * sp; p.x += Math.sin(p.fl) * 0.5;
          if (p.y > h + 40) { p.y = press - 10; p.x = rnd(0, w); }
          const bw = 64 * p.s, bh = 30 * p.s, sq = Math.abs(Math.cos(p.fl));
          g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, 0.35 + 0.65 * sq);
          g.fillStyle = '#2e7d4f'; g.fillRect(-bw / 2, -bh / 2, bw, bh); g.strokeStyle = '#a5d6a7'; g.lineWidth = 1.2; g.strokeRect(-bw / 2 + 3, -bh / 2 + 3, bw - 6, bh - 6);
          g.fillStyle = '#c8e6c9'; g.beginPath(); g.ellipse(0, 0, bh * 0.32, bh * 0.32, 0, 0, 6.28); g.fill();
          g.fillStyle = '#1b5e20'; g.font = `700 ${Math.round(12 * p.s)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, 1);
          g.fillStyle = '#c8e6c9'; g.font = `600 ${Math.round(7 * p.s)}px system-ui`; g.fillText('100', -bw / 2 + 10, -bh / 2 + 8); g.fillText('100', bw / 2 - 10, bh / 2 - 7);
          g.restore();
        }
      } },
    // flames from the bottom edge: additive glowing particles
    fire: { init: () => [],
      step: (g, w, h, P, sp) => {
        for (let i = 0; i < 9 * sp; i++) P.push({ x: rnd(0, w), y: h + 10, vx: rnd(-0.4, 0.4), vy: rnd(-2.6, -1.2), r: rnd(18, 46), life: 1 });
        g.globalCompositeOperation = 'lighter';
        for (const p of P) {
          p.x += p.vx * sp + Math.sin(p.y / 30) * 0.3; p.y += p.vy * sp; p.life -= 0.012 * sp; p.r *= 0.992;
          const k = Math.max(0, p.life), gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          gr.addColorStop(0, `rgba(255,${Math.round(200 * k)},${Math.round(60 * k)},${0.35 * k})`); gr.addColorStop(1, 'rgba(255,60,0,0)');
          g.fillStyle = gr; g.fillRect(p.x - p.r, p.y - p.r, 2 * p.r, 2 * p.r);
        }
        g.globalCompositeOperation = 'source-over';
        for (let i = P.length - 1; i >= 0; i--) if (P[i].life <= 0) P.splice(i, 1);
        if (P.length > 600) P.splice(0, P.length - 600);
      } },
    // rockets rise, burst into coloured sparks that fall and fade
    fireworks: { init: () => ({ r: [], s: [] }),
      step: (g, w, h, F, sp) => {
        if (Math.random() < 0.035 * sp) F.r.push({ x: rnd(w * 0.15, w * 0.85), y: h, vy: rnd(-8.5, -6.5), t: rnd(h * 0.15, h * 0.45), hue: Math.round(rnd(0, 360)) });
        g.globalCompositeOperation = 'lighter';
        for (const r of F.r) { r.y += r.vy * sp; g.fillStyle = `hsl(${r.hue},100%,75%)`; g.fillRect(r.x - 1, r.y, 2, 6); }
        for (let i = F.r.length - 1; i >= 0; i--) { const r = F.r[i]; if (r.y <= r.t) { const n = 70; for (let k = 0; k < n; k++) { const a = (k / n) * 6.28, v = rnd(1.5, 4.2); F.s.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, hue: r.hue + rnd(-20, 20) }); } F.r.splice(i, 1); } }
        for (const s of F.s) { s.x += s.vx * sp; s.y += s.vy * sp; s.vy += 0.05 * sp; s.vx *= 0.985; s.life -= 0.012 * sp; g.fillStyle = `hsla(${s.hue},100%,65%,${Math.max(0, s.life)})`; g.beginPath(); g.arc(s.x, s.y, 1.8, 0, 6.28); g.fill(); }
        g.globalCompositeOperation = 'source-over';
        F.s = F.s.filter(s => s.life > 0);
      } },
    bokeh: { init: (w, h) => Array.from({ length: 26 }, () => ({ x: rnd(0, w), y: rnd(0, h), r: rnd(20, 70), vx: rnd(-0.25, 0.25), vy: rnd(-0.2, 0.2), hue: [40, 190, 280, 330, 210][Math.floor(rnd(0, 5))], ph: rnd(0, 6.3) })),
      step: (g, w, h, P, sp) => {
        g.globalCompositeOperation = 'lighter';
        for (const p of P) {
          p.x += p.vx * sp; p.y += p.vy * sp; p.ph += 0.01 * sp;
          if (p.x < -80) p.x = w + 80; if (p.x > w + 80) p.x = -80; if (p.y < -80) p.y = h + 80; if (p.y > h + 80) p.y = -80;
          const a = 0.1 + 0.07 * Math.sin(p.ph), gr = g.createRadialGradient(p.x, p.y, p.r * 0.2, p.x, p.y, p.r);
          gr.addColorStop(0, `hsla(${p.hue},90%,65%,${a})`); gr.addColorStop(0.8, `hsla(${p.hue},90%,60%,${a * 0.7})`); gr.addColorStop(1, `hsla(${p.hue},90%,60%,0)`);
          g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.28); g.fill();
        }
        g.globalCompositeOperation = 'source-over';
      } },
    // columns of prices / digits falling like a terminal
    matrix: { init: (w, h) => Array.from({ length: Math.ceil(w / 18) }, (_, i) => ({ x: i * 18 + 6, y: rnd(-h, 0), v: rnd(2, 5) })),
      step: (g, w, h, P, sp, st) => {
        if (P.length < Math.ceil(w / 18)) for (let i = P.length; i < Math.ceil(w / 18); i++) P.push({ x: i * 18 + 6, y: rnd(-h, 0), v: rnd(2, 5) });
        g.font = '600 14px Consolas, monospace'; g.textAlign = 'center';
        for (const p of P) {
          p.y += p.v * sp * 3; if (p.y > h + 200) { p.y = rnd(-200, 0); p.v = rnd(2, 5); }
          for (let k = 0; k < 12; k++) { const y = p.y - k * 17; if (y < -20 || y > h + 20) continue; g.fillStyle = k ? `rgba(0,230,118,${0.55 - k * 0.045})` : 'rgba(200,255,220,.95)'; g.fillText('0123456789$.+−▲▼'[(Math.floor(p.y / 17) + k * 7 + Math.round(p.x)) % 17], p.x, y); }
        }
      } },
  };
  let animRaf = null;
  function applyAnim() {
    const B = S.bgImg, kind = EMBED ? 'none' : B.anim || 'none';
    let el = $('#bgAnim');
    if (!el) { el = document.createElement('div'); el.id = 'bgAnim'; $('#bgDim').after(el); }
    cancelAnimationFrame(animRaf); animRaf = null;
    el.className = 'anim-' + kind; el.innerHTML = '';
    el.style.setProperty('--as', 100 / (B.animSpeed || 100)); el.style.opacity = (B.animOpacity ?? 70) / 100;
    $('#bgLayer').classList.toggle('kenburns', kind === 'kenburns');
    if (CSS_ANIMS[kind]) el.innerHTML = '<i></i>'.repeat(CSS_ANIMS[kind]);
    const fx = FX[kind === 'storm' ? 'rain' : kind];
    if (!fx) return;
    const c = document.createElement('canvas'), g = c.getContext('2d');
    el.appendChild(c);
    let state = null, st = { storm: kind === 'storm', flash: 0 }, last = 0;
    const size = () => { c.width = el.clientWidth; c.height = el.clientHeight; state = fx.init(c.width, c.height); };
    size();
    const step = t => {
      animRaf = requestAnimationFrame(step);
      if (document.hidden || t - last < 33) return;                  // ≤ 30 fps
      last = t;
      if (c.width !== el.clientWidth || c.height !== el.clientHeight) size();
      g.clearRect(0, 0, c.width, c.height);
      fx.step(g, c.width, c.height, state, (B.animSpeed || 100) / 100, st);
    };
    animRaf = requestAnimationFrame(step);
  }

  // ---- video backgrounds (short loops from Wikimedia Commons, credited in the window) --------------------
  let VIDEOS = [];
  function applyVideo() {
    const B = S.bgImg, v = !EMBED && B.video ? VIDEOS.find(x => x.id === B.video) : null;
    let el = $('#bgVideo');
    if (!v) { if (el) { el.pause(); el.remove(); } return; }
    if (!el) { el = document.createElement('video'); el.id = 'bgVideo'; el.muted = true; el.loop = true; el.playsInline = true; el.autoplay = true; $('#bgLayer').after(el); }
    if (!el.src.endsWith(v.file)) { el.poster = v.poster ? 'static/' + v.poster : ''; el.src = 'static/' + v.file; }
    el.playbackRate = (B.videoSpeed || 100) / 100;
    el.style.filter = B.blur ? `blur(${B.blur}px)` : '';
    el.play().catch(() => {});
  }
  document.addEventListener('visibilitychange', () => { const v = $('#bgVideo'); if (v) { if (document.hidden) v.pause(); else v.play().catch(() => {}); } });

  function applyBright() { const b = S.look.bright || 100, f = b !== 100 ? `brightness(${b / 100})` : ''; document.documentElement.style.filter = ''; $('#chart').style.filter = f; $('#bgLayer').style.filter = f; }
  function applyBg() {
    const url = bgUrl(), B = S.bgImg;
    bgLayer.style.backgroundImage = url ? `url("${url.replace(/"/g, '%22')}")` : 'none';
    bgLayer.style.filter = B.blur ? `blur(${B.blur}px)` : '';
    bgLayer.style.inset = B.blur ? `-${B.blur * 2}px` : '0';
    applyVideo();
    bgDim.style.background = url || (B.video && !EMBED) ? rgba(S.look.bg, B.dim) : 'transparent';
  }
  // A picture from the device: scaled to max 2560 px and stored as JPEG in this browser.
  function loadImage(file, done) {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 2560 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      let data = c.toDataURL('image/jpeg', 0.85);
      try { localStorage.setItem('nx-bg-custom', JSON.stringify(data)); } catch (e) { data = c.toDataURL('image/jpeg', 0.6); try { localStorage.setItem('nx-bg-custom', JSON.stringify(data)); } catch (e2) { toast('Obrázok je príliš veľký'); return; } }
      done();
    };
    img.onerror = () => toast('Obrázok sa nepodarilo načítať');
    img.src = u;
  }

  // ---- toolbar look: size, font, colours -----------------------------------------------------------
  function applyPanel() {
    const P = S.panel, r = document.documentElement.style;
    r.setProperty('--tb-w', P.w + 'px'); r.setProperty('--tb-h', P.h + 'px'); r.setProperty('--tb-fs', P.fs + 'px'); r.setProperty('--tb-font', fontCss(P.font));
    r.setProperty('--tb-bg', rgba(P.bg, P.opacity)); r.setProperty('--tb-text', P.text); r.setProperty('--accent', P.accent);
    applySide();
    document.body.classList.toggle('tb-icons', P.show === 'icons'); document.body.classList.toggle('tb-text', P.show === 'text');
    fitToolbar();
  }

  // ---- styles window: photos, drawn scenes, candle colours, themes -----------------------------------
  // Real photos (Wikimedia Commons, free licences, credited in the window) live in static/photos/.
  let PHOTOS = [];
  const PHOTO_SEASON = { winter: 'alps-winter', spring: 'spring-blossom', summer: 'summer-lake', autumn: 'autumn-foliage' };
  const CANDLES = {
    tv: ['TradingView', '#089981', '#f23645'], classic: ['Klasická', '#26a69a', '#ef5350'], vivid: ['Sýta', '#00c853', '#ff1744'],
    blueRed: ['Modrá / červená', '#2962ff', '#f23645'], cb: ['Pre farboslepých', '#1e88e5', '#ff9800'], mono: ['Čiernobiela', '#e0e3eb', '#5d606b'],
    gold: ['Zlatá', '#ffca28', '#7e57c2'], neon: ['Neón', '#00e5ff', '#ff2bd6'], pastel: ['Pastelová', '#80cbc4', '#f48fb1'],
    ocean: ['Oceán', '#26c6da', '#5c6bc0'], fire: ['Oheň', '#ffca28', '#e53935'], forest: ['Les', '#9ccc65', '#8d6e63'],
    ice: ['Ľad', '#b3e5fc', '#546e7a'], sepia: ['Sépia', '#2e7d32', '#b23c17'],
    outline: ['Iba obrysy', '#089981', '#f23645', { body: false }], greyWicks: ['Sivé knôty', '#089981', '#f23645', { wick: '#787b86' }],
    hollowMono: ['Obrysy čiernobiele', '#e0e3eb', '#787b86', { body: false }],
  };
  function candlePreset(k) {
    const [, up, down, o = {}] = CANDLES[k];
    return { up, down, borderUp: up, borderDown: down, wickUp: o.wick || up, wickDown: o.wick || down, body: o.body !== false, borders: true, wicks: true };
  }
  function candleSvg(p) {
    const H = [[30, 14, 22, 8], [26, 10, 18, 4], [20, 6, 12, 2], [24, 12, 30, 8], [16, 8, 26, 4], [12, 4, 20, 2]];   // [open, high, close, low] in px from top-ish
    return `<svg viewBox="0 0 84 40" width="100%" height="40">${H.map(([o, hh, c, l], i) => {
      const x = 6 + i * 13, up = c < o, col = up ? p.up : p.down, wick = up ? p.wickUp : p.wickDown, top = Math.min(o, c), h = Math.max(2, Math.abs(o - c));
      return `<line x1="${x + 3}" x2="${x + 3}" y1="${hh}" y2="${Math.max(o, c) + 6}" stroke="${wick}"/><rect x="${x}" y="${top}" width="6" height="${h}" fill="${p.body ? col : 'none'}" stroke="${up ? p.borderUp : p.borderDown}"/>`;
    }).join('')}</svg>`;
  }
  const photoUrl = id => { const p = PHOTOS.find(x => x.id === id); return p ? 'static/' + p.file : ''; };
  function seasonId() { const k = BG.bySeason(); return S.bgImg.autoKind === 'drawn' ? k : 'photo:' + PHOTO_SEASON[k]; }
  let stTab = 'photos';
  function stylesDialog(tab0) {
    if (typeof tab0 === 'string') stTab = tab0;
    const B = S.bgImg;
    const cur = B.auto ? '' : B.id;
    const tile = (id, name, img, extra, title) => `<div class="tile ${cur === id ? 'on' : ''}" data-bg="${id}" title="${esc(title || name)}"><div class="thumb" style="${img}"></div><span>${esc(name)}</span>${extra || ''}</div>`;
    const q = u => String(u).replace(/"/g, '%22').replace(/'/g, '%27');
    const common = () => `<div class="fld"><label class="ctl"><input type="checkbox" data-b="auto" ${B.auto ? 'checked' : ''}> Automaticky podľa ročného obdobia</label>
        <select data-b="autoKind">${opts([['fotky', 'photo'], ['kreslené', 'drawn']], B.autoKind)}</select></div>
      <div class="fld"><span>Stmavenie (aby bol graf čitateľný)</span><span class="op" style="width:240px"><input type="range" min="0" max="95" data-b="dim" value="${B.dim}"><b>${B.dim} %</b></span></div>
      <div class="fld"><span>Rozmazanie</span><span class="op" style="width:240px"><input type="range" min="0" max="20" data-b="blur" value="${B.blur}"><b>${B.blur} px</b></span></div>`;
    const body = () => {
      if (stTab === 'photos') {
        const cust = LS.get('nx-bg-custom', '') || B.url, sel = PHOTOS.find(p => 'photo:' + p.id === (B.auto ? seasonId() : B.id));
        const groups = [...new Set(['Vesmír', 'Búrky', 'Lesy a kopce', 'Zima', 'Jar', 'Leto', 'Jeseň', 'Celý rok', ...PHOTOS.map(p => p.season)])].filter(g => PHOTOS.some(p => p.season === g));
        return `<div class="tiles">${tile('none', 'Bez obrázka', `background:${S.look.bg}`)}${tile('custom', 'Vlastný obrázok', cust ? `background-image:url('${q(cust)}')` : 'background:repeating-linear-gradient(45deg,#2a2e39 0 8px,#1e222d 8px 16px)')}</div>
          ${groups.map(g => `<div class="tgroup">${esc(g)}</div><div class="tiles">${PHOTOS.filter(p => p.season === g).map(p => tile('photo:' + p.id, p.name.replace(/^[^·]*·\s*/, ''), `background-image:url('${q('static/' + p.thumb)}')`, '', `${p.name} · foto: ${p.author} (${p.license})`)).join('')}</div>`).join('')}
          ${sel ? `<div class="muted credit">📷 ${esc(sel.name)} · foto: ${esc(sel.author)} · <a href="${esc(sel.licenseUrl || sel.source)}" target="_blank" rel="noopener">${esc(sel.license)}</a> · <a href="${esc(sel.source)}" target="_blank" rel="noopener">Wikimedia Commons</a></div>` : ''}
          ${common()}
          <div class="fld"><span>Vlastný obrázok zo zariadenia</span><label class="btn sm">📁 Vybrať súbor<input type="file" accept="image/*" data-file hidden></label></div>
          <div class="fld"><span>…alebo adresa obrázka z internetu (URL)</span><input type="text" data-b="url" value="${esc(B.url)}" placeholder="https://…jpg" style="width:260px"></div>`;
      }
      if (stTab === 'video') {
        const cur = VIDEOS.find(v => v.id === B.video), cats = [...new Set(VIDEOS.map(v => v.cat))];
        return `<div class="tiles"><div class="tile ${B.video ? '' : 'on'}" data-vid=""><div class="thumb" style="background:${S.look.bg}"></div><span>Bez videa</span></div></div>
          ${cats.map(c => `<div class="tgroup">${esc(c)}</div><div class="tiles">${VIDEOS.filter(v => v.cat === c).map(v => `<div class="tile ${B.video === v.id ? 'on' : ''}" data-vid="${v.id}" title="${esc(v.name)} · ${esc(v.author)} (${esc(v.license)})"><div class="thumb vthumb" style="background-image:url('static/${v.poster}')"><b>▶</b></div><span>${esc(v.name)}</span></div>`).join('')}</div>`).join('')}
          ${cur ? `<div class="muted credit">🎬 ${esc(cur.name)} · ${esc(cur.author)} · <a href="${esc(cur.licenseUrl || cur.source)}" target="_blank" rel="noopener">${esc(cur.license)}</a> · <a href="${esc(cur.source)}" target="_blank" rel="noopener">Wikimedia Commons</a></div>` : ''}
          <div class="fld"><span>Rýchlosť prehrávania</span><span class="op" style="width:240px"><input type="range" min="25" max="200" data-vs value="${B.videoSpeed || 100}"><b>${B.videoSpeed || 100} %</b></span></div>
          ${common()}<div class="muted" style="font-size:11px">Krátke slučky bez zvuku (480p, 1–4 MB). Video sa zastaví, keď okno nie je viditeľné; v malých grafoch sa nespúšťa.</div>`;
      }
      if (stTab === 'anim') return `${[...new Set(Object.values(ANIMS).map(a => a[2]))].map(c => `<div class="tgroup">${esc(c)}</div><div class="tiles">${Object.entries(ANIMS).filter(([, a]) => a[2] === c).map(([k, [n, bg]]) => `<div class="tile ${(B.anim || 'none') === k ? 'on' : ''}" data-an="${k}"><div class="thumb an-thumb an-${k}" style="background:${bg}"><i></i></div><span>${esc(n)}</span></div>`).join('')}</div>`).join('')}
          <div class="fld"><span>Rýchlosť</span><span class="op" style="width:240px"><input type="range" min="30" max="250" data-ab="animSpeed" value="${B.animSpeed || 100}"><b>${B.animSpeed || 100} %</b></span></div>
          <div class="fld"><span>Výraznosť</span><span class="op" style="width:240px"><input type="range" min="10" max="100" data-ab="animOpacity" value="${B.animOpacity ?? 70}"><b>${B.animOpacity ?? 70} %</b></span></div>
          <div class="muted" style="font-size:11px">Animácia ide nad pozadím (aj nad fotkou), pod sviečkami. Žiara, hmla, hmlovina, oceán, reflektory a neón sú čisté CSS animácie – takmer nezaťažia počítač.
          Ostatné (sneh, dážď, peniaze, oheň, ohňostroj, bokeh, čísla) kreslia max. 30 snímok za sekundu a zastavia sa, keď je okno skryté. V malých grafoch (rozloženie viac grafov) sa animácia nespúšťa.</div>`;
      if (stTab === 'drawn') return `<div class="tiles">${tile('none', 'Bez obrázka', `background:${S.look.bg}`)}${Object.entries(BG.SCENES).map(([k, x]) => tile(k, x.name, `background-image:url('${BG.url(k)}')`, `<small>${esc(x.season)}</small>`)).join('')}</div>${common()}`;
      if (stTab === 'candles') {
        const L = S.look, now = { up: L.up, down: L.down, borderUp: L.borderUp, borderDown: L.borderDown, wickUp: L.wickUp, wickDown: L.wickDown, body: L.body };
        const same = k => { const p = candlePreset(k); return ['up', 'down', 'wickUp', 'wickDown', 'body'].every(x => String(p[x]).toLowerCase() === String(now[x]).toLowerCase()); };
        return `<div class="muted" style="margin:4px 0 8px">Klik = použije farby na graf. Jemné doladenie (telo, okraje, knôty zvlášť) je v ⚙ Nastavenia → Sviečky, alebo pravý klik na sviečku.</div>
          <div class="tiles candles">${Object.keys(CANDLES).map(k => `<div class="tile ${same(k) ? 'on' : ''}" data-cd="${k}"><div class="thumb" style="background:${S.look.bg}">${candleSvg(candlePreset(k))}</div><span>${esc(CANDLES[k][0])}</span></div>`).join('')}</div>
          <div class="fld"><span>Teraz</span><span class="ctl">${swatch('up', L.up)}${swatch('down', L.down)}<button class="btn sm" data-cfull>Podrobné nastavenia…</button></span></div>`;
      }
      return `<div class="tiles themes">${Object.entries(BG.THEMES).map(([k, t]) => `<div class="tile" data-th="${k}"><div class="thumb" style="background:linear-gradient(135deg,${t.look.bg},${t.look.bg2})">
          <i style="background:${t.look.up}"></i><i style="background:${t.look.down}"></i><i style="background:${t.panel.accent}"></i></div><span>${esc(t.name)}</span></div>`).join('')}</div>
        <div class="muted">Téma zmení pozadie grafu, mriežku, text, farby sviečok aj panel. Obrázok na pozadí ostane.</div>`;
    };
    const paint = () => {
      const d = openDialog(`<div class="dlg-h"><span>🖼 Štýly a pozadia</span><button class="ib" data-x>✕</button></div><div class="dlg-b">
        <div class="tabs">${[['photos', '📷 Fotky'], ['drawn', '🏔 Kreslené'], ['anim', '✨ Animované'], ['video', '🎬 Videá'], ['candles', '🕯 Farby sviečok'], ['themes', '🎨 Témy']].map(([k, n]) => `<span class="tab ${stTab === k ? 'on' : ''}" data-tab="${k}">${n}</span>`).join('')}</div>
        ${body()}</div><div class="dlg-f"><button class="btn" data-allc title="Pozadie, farby a sviečky aj vo všetkých ostatných grafoch a plochách">🔁 Na všetky grafy</button><span class="grow"></span><button class="btn pri" data-x>Hotovo</button></div>`, null, 'wide styles-dlg');
      $$('[data-tab]', d).forEach(x => x.onclick = () => { stTab = x.dataset.tab; paint(); });
      $$('[data-vid]', d).forEach(x => x.onclick = () => { B.video = x.dataset.vid; save(); applyBg(); buildChart(); paint(); });
      const vs = $('[data-vs]', d); if (vs) vs.oninput = () => { B.videoSpeed = +vs.value; vs.nextElementSibling.textContent = vs.value + ' %'; save(); applyVideo(); };
      $$('[data-an]', d).forEach(x => x.onclick = () => { B.anim = x.dataset.an; save(); applyAnim(); buildChart(); paint(); });
      $$('[data-ab]', d).forEach(x => x.oninput = () => { B[x.dataset.ab] = +x.value; x.nextElementSibling.textContent = x.value + ' %'; save(); applyAnim(); });
      $$('[data-bg]', d).forEach(x => x.onclick = () => {
        if (x.dataset.bg === 'custom' && !(LS.get('nx-bg-custom', '') || B.url)) { $('[data-file]', d).click(); return; }
        B.id = x.dataset.bg; B.auto = false; save(); applyBg(); buildChart(); paint();
      });
      $$('[data-b]', d).forEach(x => x[x.type === 'range' ? 'oninput' : 'onchange'] = () => {
        const k = x.dataset.b; B[k] = x.type === 'checkbox' ? x.checked : x.type === 'range' ? +x.value : x.value.trim();
        if (k === 'url' && B.url) { LS.set('nx-bg-custom', ''); B.id = 'custom'; B.auto = false; }
        if (x.type === 'range') x.nextElementSibling.textContent = `${B[k]} ${k === 'dim' ? '%' : 'px'}`;
        save(); applyBg(); if (x.type !== 'range') { buildChart(); paint(); }
      });
      const file = $('[data-file]', d); if (file) file.onchange = e => { const f = e.target.files[0]; if (f) loadImage(f, () => { B.id = 'custom'; B.auto = false; B.url = ''; save(); applyBg(); buildChart(); paint(); }); };
      $$('[data-cd]', d).forEach(x => x.onclick = () => { Object.assign(S.look, candlePreset(x.dataset.cd)); save(); buildChart(); paint(); toast(`Sviečky: ${CANDLES[x.dataset.cd][0]}`); });
      ['up', 'down'].forEach(k => { const b = $(`[data-sw=${k}]`, d); if (b) b.onclick = () => colorPopover(b, S.look, { noOpacity: true }, () => { S.look[k === 'up' ? 'borderUp' : 'borderDown'] = S.look[k]; S.look[k === 'up' ? 'wickUp' : 'wickDown'] = S.look[k]; save(); buildChart(); }, { color: k, opacity: '_o' + k }); });
      const cf = $('[data-cfull]', d); if (cf) cf.onclick = () => settings('bars');
      $$('[data-th]', d).forEach(x => x.onclick = () => {
        const t = BG.THEMES[x.dataset.th];
        Object.assign(S.look, t.look, { borderUp: t.look.up, wickUp: t.look.up, borderDown: t.look.down, wickDown: t.look.down, body: true });
        S.look.gridV = { ...S.look.gridV, color: t.grid }; S.look.gridH = { ...S.look.gridH, color: t.grid };
        S.look.bgType = t.look.bg2 !== t.look.bg ? 'gradient' : 'solid';
        Object.assign(S.panel, t.panel); save(); applyPanel(); applyBg(); buildChart(); toast(`Téma: ${t.name}`);
      });
      $$('[data-x]', d).forEach(x => x.onclick = closeDialog);
    };
    paint();
  }

  // ---- right click: the settings of whatever is under the mouse ----------------------------------------
  let lastCross = null;
  function ctxMenu(ev, html, bind) {
    closeMenu();
    let a = $('#ctxAnchor');
    if (!a) { a = document.createElement('div'); a.id = 'ctxAnchor'; document.body.appendChild(a); }
    a.style.cssText = `position:fixed;left:${ev.clientX}px;top:${ev.clientY}px;width:1px;height:1px;pointer-events:none`;
    const m = openMenu(a, html, bind, { cls: 'ctx' });
    // always the full height: near the bottom edge the menu opens upwards
    if (m) { const z = UI.textZ() / 100; m.style.maxHeight = (UI.hostH() - 12) / z + 'px'; m.style.top = Math.max(6, Math.min(UI.hostPt(ev).y, UI.hostH() - m.getBoundingClientRect().height - 6)) / z + 'px'; }
  }
  const item = (k, ic, name, key) => `<div class="it" data-c="${k}"><span class="ic">${ic}</span><span class="grow">${name}</span>${key ? `<span class="key">${key}</span>` : ''}</div>`;
  const bindItems = (m, acts) => $$('[data-c]', m).forEach(x => x.onclick = () => { closeMenu(); const f = acts[x.dataset.c]; if (f) f(x); });
  function paneAt(y) {
    const panes = chart.panes(); let top = 0;
    for (let i = 0; i < panes.length; i++) { const h = panes[i].getHeight(); if (y >= top && y < top + h) return { i, top }; top += h + 1; }
    return null;
  }
  // The indicator whose line / histogram is within a few pixels of (x, y) in pane `pi`.
  function unitAt(pi, x, yIn) {
    const ts = chart.timeScale(), lx = ts.coordinateToLogical(x), l = Math.round(lx);
    if (!(l >= 0 && l < disp.length)) return null;
    let best = null;
    for (const u of units) {
      if (u.pane !== pi || u.def.pattern) continue;
      for (const [k, vals] of Object.entries(u.values)) {
        const st = u.s.plots[k]; if (st && !st.visible) continue;
        const ser = (u.lines[k] && u.lines[k][0]) || u.hists[k] || u.host; if (!ser) continue;
        const at = i => { if (!(i >= 0 && i < disp.length) || !Number.isFinite(vals[i])) return null; const yy = ser.priceToCoordinate(vals[i]); return yy === null ? null : [ts.logicalToCoordinate(i), yy]; };
        let d = Infinity; const p = at(l);
        if (p) d = Math.abs(p[1] - yIn);
        if (u.hists[k]) { const y0 = ser.priceToCoordinate(0); if (p && y0 !== null && yIn >= Math.min(y0, p[1]) - 2 && yIn <= Math.max(y0, p[1]) + 2) d = Math.min(d, 3); }       // anywhere on the column
        else for (let i = l - 2; i < l + 2; i++) { const a = at(i), b = at(i + 1); if (a && b) d = Math.min(d, segDist(x, yIn, a[0], a[1], b[0], b[1])); }         // steep parts of a line
        if (d < 8 && (!best || d < best.d)) best = { u, d };
      }
    }
    return best && best.u;
  }
  const segDist = (x, y, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, k = dx || dy ? clampN(0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy), 1) : 0; return Math.hypot(x - x0 - k * dx, y - y0 - k * dy); };
  // an indicator laid over the price chart owns the strip it is drawn in
  function overlayAt(y) {
    const H = chart.paneSize(mainIdx).height, c = units.filter(u => u.ov && u.pane === mainIdx && y >= H * (1 - (u.s.ovH || 30) / 100) - 4);
    return c.length ? c.sort((a, b) => (a.s.ovH || 30) - (b.s.ovH || 30))[0] : null;
  }
  // order block, range or pitchfork under the mouse (what StructLayer drew last)
  function structAt(x, y) {
    if (!stR || hideL.auto || !structLayer) return null;
    const h = (structLayer.hits || []).filter(q => S[q.k].on && (q.seg ? segDist(x, y, ...q.seg) < 7 : x >= q.x0 - 3 && x <= q.x1 + 3 && y >= q.y0 - 4 && y <= q.y1 + 4));
    return h.length ? (h.find(q => q.k === 'ob') || h.find(q => q.k === 'fork') || h[0]).k : null;
  }
  // a fixed point on the screen for settings opened from the chart (the toolbar button may be hidden)
  function ptAnchor(ev) { let a = $('.pt-anchor'); if (!a) { a = document.createElement('div'); a.className = 'pt-anchor'; document.body.appendChild(a); } a.style.cssText = `position:fixed;left:${ev.clientX}px;top:${Math.min(ev.clientY, innerHeight * 0.45)}px;width:1px;height:1px;pointer-events:none`; return a; }
  function algMenu(ev, k) {
    ctxMenu(ev, `<div class="sec">${ALG[k]}</div>${item('cfg', '⚙', 'Nastavenia…')}${item('all', '🔁', 'Toto nastavenie na všetky grafy')}${item('off', '🙈', 'Vypnúť')}<div class="sep"></div>${item('chart', '▦', 'Menu grafu…')}`, m => bindItems(m, {
      cfg: () => structMenu(ptAnchor(ev), k), all: () => applyAll('func', { [k]: S[k] }), chart: () => chartMenu(ev),
      off: () => { S[k].on = false; save(); stKey = ''; computeStruct(); structLayer && structLayer.update(); },
    }));
  }
  function autoLineAt(x, y) {
    if (!S.auto.on || !tlR || hideL.auto) return false;
    const ts = chart.timeScale(), l = ts.coordinateToLogical(x), n = closedCount(); if (l === null) return false;
    for (const ln of tlR.lines) {
      if (ln.created > n - 1 || !(ln.ended === null || ln.ended > n - 1) || l < ln.i1) continue;
      const yy = main.priceToCoordinate(tlR.value(ln, l)); if (yy !== null && Math.abs(yy - y) < 6) return true;
    }
    for (const lv of tlR.levels) {
      if (lv.created > n - 1 || !(lv.ended === null || lv.ended > n - 1) || l < lv.touchIdx[0]) continue;
      const yy = main.priceToCoordinate(lv.price); if (yy !== null && Math.abs(yy - y) < 5) return true;
    }
    return false;
  }
  // move an indicator panel one place up or down; past the price chart it switches between "above" and "below"
  function movePanel(s, dir) {
    const vis = units.filter(u => u.pane !== mainIdx), k = vis.findIndex(u => u.s === s); if (k < 0) return;
    const j = vis.findIndex(u => u.pane === vis[k].pane + dir);
    if (j < 0) {                                // crossing the price chart: it becomes the panel right next to it
      const cross = dir < 0 ? !s.above && vis[k].pane === mainIdx + 1 : s.above && vis[k].pane === mainIdx - 1; if (!cross) return;
      s.above = dir < 0; studies = studies.filter(x => x !== s); if (s.above) studies.push(s); else studies.unshift(s);
    } else { const o = vis[j].s, a = studies.indexOf(s), b = studies.indexOf(o); studies[a] = o; studies[b] = s; }
    studiesChanged();
  }
  function studyMenu(ev, s) {
    const def = KS.STUDIES[s.type];
    ctxMenu(ev, `<div class="sec">${esc(def.label(s))}</div>${item('cfg', '⚙', 'Nastavenia… (farby, dĺžka, štýl)')}${item('hide', '👁', 'Skryť')}${item('dup', '⧉', 'Duplikovať')}
      ${def.pane === true ? `<div class="sep"></div>${item('above', s.above ? '⬇' : '⬆', s.above ? 'Panel pod graf' : 'Panel nad graf')}${item('pup', '↑', 'Posunúť panel vyššie')}${item('pdn', '↓', 'Posunúť panel nižšie')}<div class="sep"></div>` : ''}
      ${def.pane === true ? item('ov', '◩', s.overlay ? 'Vlastný panel (neprekrývať graf)' : 'Prekryť graf priehľadne') : ''}${item('sall', '🔁', 'Tieto nastavenia na všetky grafy')}${item('def', '⭐', 'Uložiť ako predvolené')}${item('del', '🗑', 'Odstrániť')}<div class="sep"></div>${item('add', 'ƒx', 'Pridať ďalší indikátor…')}${item('chart', '▦', 'Menu grafu…')}`, m => bindItems(m, {
      chart: () => chartMenu(ev), cfg: () => studySettings(s), hide: () => { s.visible = false; studiesChanged(); },
      dup: () => { studies.push(KS.normalize({ ...JSON.parse(JSON.stringify(s)), uid: undefined })); studiesChanged(); },
      def: () => { S.toolDefaults['study:' + s.type] = { inputs: s.inputs, plots: s.plots, tfs: s.tfs, out: s.out }; save(); toast('Uložené ako predvolené'); },
      del: () => { studies = studies.filter(x => x !== s); studiesChanged(); }, add: () => $('#bInd').click(),
      ov: () => { s.overlay = !s.overlay; studiesChanged(); }, sall: () => applyStudyAll(s), fl: () => { s.float = !isFloat(s); studiesChanged(); },
      above: () => { s.above = !s.above; studiesChanged(); }, pup: () => movePanel(s, -1), pdn: () => movePanel(s, 1),
    }));
  }
  function candleMenu(ev, bar, price) {
    const L = S.look, chips = Object.keys(CANDLES).slice(0, 10).map(k => `<span class="cchip" data-cd="${k}" title="${esc(CANDLES[k][0])}"><i style="background:${CANDLES[k][1]}"></i><i style="background:${CANDLES[k][2]}"></i></span>`).join('');
    ctxMenu(ev, `<div class="sec">Sviečka ${esc(fmtTime(bar.time))}</div><div class="ctx-ohlc">O ${fmt(bar.open)} · H ${fmt(bar.high)} · L ${fmt(bar.low)} · C ${fmt(bar.close)}</div>
      <div class="sec">Farby sviečok</div><div class="cchips">${chips}</div>
      ${item('colors', '🎨', 'Farby a štýl sviečok… (telo, okraje, knôty)')}${item('more', '🕯', 'Ďalšie farebné témy sviečok…')}
      <div class="sec">Typ grafu</div><div class="tchips">${TYPES.map(([k, n, ic]) => `<span data-type="${k}" class="${S.type === k ? 'on' : ''}" title="${esc(n)}">${ic}</span>`).join('')}</div>
      <div class="sep"></div>${item('replay', '✂', 'Replay od tejto sviečky')}${item('idea', '💡', 'Vlastný nápad na tejto sviečke')}${item('chat', '💬', 'Poslať sviečku do chatu')}
      ${item('copy', '📋', `Kopírovať cenu ${fmt(price)}`)}`, m => {
      $$('[data-cd]', m).forEach(x => x.onclick = () => { Object.assign(S.look, candlePreset(x.dataset.cd)); save(); buildChart(); toast(`Sviečky: ${CANDLES[x.dataset.cd][0]}`); });
      $$('[data-type]', m).forEach(x => x.onclick = () => { closeMenu(); const fresh = (x.dataset.type === 'renko') !== (S.type === 'renko'); S.type = x.dataset.type; save(); applyToolbar(); buildChart(fresh ? null : undefined); });
      bindItems(m, {
        colors: () => settings('bars'), more: () => stylesDialog('candles'),
        replay: () => { startReplay(false); const i = raw.findIndex(x => x.time > bar.time); view.replay.cut = Math.max(30, i < 0 ? raw.length : i); refreshAll(); replayInfo(); },
        idea: () => { S.idea.tab = 'own'; mark = { direction: 'bullish', entry: bar.close, sl: null, tp: null, note: '', time: bar.time }; toggleIdea(true); renderIdea(); },
        chat: () => { crossTime = bar.time; S.chat.attach = true; toggleChat(true); setTimeout(() => $('#chatText') && $('#chatText').focus(), 50); },
        copy: () => { navigator.clipboard && navigator.clipboard.writeText(fmt(price)); toast('Skopírované ' + fmt(price)); },
      });
    });
  }
  function chartMenu(ev) {
    ctxMenu(ev, `${item('settings', '⚙', 'Nastavenia grafu…')}
      ${item('styles', '🖼', 'Štýly, pozadia a farby sviečok…')}<div class="sep"></div>
      ${item('reset', '⤢', 'Resetovať zobrazenie')}
      ${item('vscale', '↕', S.look.hideScale ? 'Zobraziť cenovú os' : 'Skryť cenovú os')}${item('vtime', '↔', S.look.hideTime ? 'Zobraziť čas a dátum' : 'Skryť čas a dátum')}${item('vleg', '🏷', S.look.hideLegend ? 'Zobraziť legendu' : 'Skryť legendu')}`, m => bindItems(m, {
      vscale: () => setView({ scale: !!S.look.hideScale }), vtime: () => setView({ time: !!S.look.hideTime }), vleg: () => setView({ legend: !!S.look.hideLegend }),
      settings: () => settings(), styles: () => stylesDialog(),
      reset: () => { chart.priceScale('right').applyOptions({ autoScale: true }); chart.timeScale().setVisibleLogicalRange({ from: disp.length - 150, to: disp.length + 5 }); },
    }));
  }
  // right click on the price scale: the same look settings as the time, plus the kind of scale and its numbers
  const PS_KEYS = ['scaleColor', 'scaleOp', 'scaleEdge', 'scaleNum', 'scaleFs', 'scaleW'];
  const paintScale = () => { save(); const c = chartOptions(), o = c.rightPriceScale; chart.applyOptions({ layout: { nxScaleFont: c.layout.nxScaleFont }, rightPriceScale: { textColor: o.textColor, borderVisible: o.borderVisible, nxWidth: o.nxWidth } }); };
  function scaleMenu(ev) {
    const L = S.look;
    const html = () => `<div class="sec">Cenová mierka</div>
      <div class="it" style="cursor:default"><span class="grow">Čísla</span><select data-psn>${opts(SCALE_NUM.map(([v, n]) => [n, v]), L.scaleNum || '')}</select></div>
      <div class="it" style="cursor:default"><span class="grow">Typ mierky</span><select data-psm>${opts([['Normálna', 0], ['Logaritmická', 1], ['Percentá', 2], ['Indexovaná na 100', 3]], L.scale)}</select></div>
      <div class="sep"></div>
      <div class="it" style="cursor:default"><span class="grow">Farba</span>${swatch('pscol', L.scaleColor || L.text, L.scaleOp ?? 100)}</div>
      <div class="it" style="cursor:default"><span class="grow">Viditeľnosť</span><span class="op" style="width:170px"><input type="range" min="10" max="100" step="5" data-psop value="${L.scaleOp ?? 100}"><b>${L.scaleOp ?? 100} %</b></span></div>
      <div class="it" style="cursor:default"><span class="grow">Veľkosť čísel</span><span class="op" style="width:170px"><input type="range" min="8" max="24" step="1" data-psfs value="${L.scaleFs || L.fontSize}"><b>${L.scaleFs || L.fontSize} px</b></span></div>
      <div class="it" style="cursor:default"><span class="grow">Šírka mierky<br><small>alebo potiahni jej okraj myšou</small></span><span class="op" style="width:170px"><input type="range" min="24" max="160" step="2" data-psw value="${L.scaleW || chart.priceScale('right').width()}"><b>${L.scaleW ? L.scaleW + ' px' : 'auto'}</b></span></div>
      ${L.scaleW ? item('wauto', '↔', 'Automatická šírka') : ''}
      <label class="it"><input type="checkbox" data-psline ${L.scaleEdge !== false ? 'checked' : ''}><span class="grow">Čiara vedľa mierky</span></label>
      <label class="it"><input type="checkbox" data-psinv ${L.invert ? 'checked' : ''}><span class="grow">Obrátiť mierku</span></label>
      ${item('hide', '🙈', 'Skryť cenovú mierku')}<div class="sep"></div>${item('live', '🎯', 'Aktuálna cena – farba, priehľadnosť…')}${item('auto', '⤢', 'Automaticky prispôsobiť')}${item('cfg', '⚙', 'Ďalšie nastavenia mierky…')}
      ${item('def', '↺', 'Predvolený vzhľad mierky')}${item('all', '🔁', 'Tento vzhľad mierky na všetky grafy')}`;
    const bind = m => {
      const op = $('[data-psop]', m), sw = $('[data-sw=pscol]', m);
      $('[data-psn]', m).onchange = e => { L.scaleNum = e.target.value; save(); buildChart(); };
      $('[data-psm]', m).onchange = e => { L.scale = +e.target.value; save(); buildChart(); };
      const fsI = $('[data-psfs]', m), wI = $('[data-psw]', m);
      fsI.oninput = () => { L.scaleFs = +fsI.value; fsI.nextElementSibling.textContent = fsI.value + ' px'; paintScale(); };
      wI.oninput = () => { setScaleW(+wI.value); wI.nextElementSibling.textContent = wI.value + ' px'; save(); }; wI.onchange = () => { m.innerHTML = html(); bind(m); };
      const wa = $('[data-c=wauto]', m); if (wa) wa.onclick = () => { setScaleW(0); save(); m.innerHTML = html(); bind(m); };
      $('[data-psline]', m).onchange = e => { L.scaleEdge = e.target.checked; paintScale(); };
      $('[data-psinv]', m).onchange = e => { L.invert = e.target.checked; save(); buildChart(); };
      op.oninput = () => { L.scaleOp = +op.value; op.nextElementSibling.textContent = op.value + ' %'; paintScale(); };
      sw.onclick = () => { if (!L.scaleColor) L.scaleColor = L.text; if (L.scaleOp === undefined) L.scaleOp = 100; colorPopover(sw, L, {}, () => { paintScale(); op.value = L.scaleOp; op.nextElementSibling.textContent = L.scaleOp + ' %'; }, { color: 'scaleColor', opacity: 'scaleOp' }); };
      bindItems(m, { hide: () => { setView({ scale: false }); toast('Mierka skrytá · späť: pravý klik do grafu → Zobraziť cenovú os', 4000); }, live: () => liveDialog(), cfg: () => settings('scale'),
        auto: () => chart.priceScale('right').applyOptions({ autoScale: true }),
        all: () => { applyAll('live', Object.fromEntries(PS_KEYS.map(k => [k, L[k] ?? DEF.look[k]]))); toast('🔁 Vzhľad mierky: rovnako na všetkých grafoch'); } });
      $('[data-c=def]', m).onclick = () => { PS_KEYS.forEach(k => { L[k] = DEF.look[k]; }); save(); buildChart(); m.innerHTML = html(); bind(m); };
    };
    ctxMenu(ev, html(), bind);
  }
  const LIVE_KEYS = ['liveColor', 'liveLblOp', 'liveLineOp', 'liveW', 'liveStyle', 'lastLine', 'liveLbl', 'liveTx'];
  function liveDialog() {
    const L = S.look, before = Object.fromEntries(LIVE_KEYS.map(k => [k, L[k]]));
    const sl = (k, def, n) => `<div class="fld"><span>${n}</span><span class="op" style="width:230px"><input type="range" min="0" max="100" step="5" data-lv="${k}" value="${L[k] ?? def}"><b>${L[k] ?? def} %</b></span></div>`;
    const body = () => `<div class="fld"><span>Farba</span><span class="ctl lv-cols">${LIVE_COLORS.map(([v, n]) => `<button class="lv-c ${(L.liveColor || '') === v ? 'on' : ''}" data-lc="${v}" title="${n}" style="background:${v === 'dir' ? 'linear-gradient(90deg,#00c896 50%,#ff3b4e 50%)' : v || LIVE_DEF}"></button>`).join('')}<input type="color" data-lcc value="${/^#/.test(L.liveColor || '') ? L.liveColor : LIVE_DEF}" title="Vlastná farba"></span></div>
      ${sl('liveLblOp', 35, 'Farba štítku ceny na mierke (0 % = bez farby)')}${sl('liveLineOp', 70, 'Čiara – sýtosť')}
      <div class="fld"><span>Hrúbka a štýl čiary</span><span class="ctl"><select data-ls="liveW">${[1, 2, 3, 4].map(w => `<option value="${w}" ${(L.liveW || 2) === w ? 'selected' : ''}>${w} px</option>`).join('')}</select><select data-ls="liveStyle">${[['plná', 0], ['bodkovaná', 1], ['čiarkovaná', 2], ['dlhé čiarky', 3]].map(([n, v]) => `<option value="${v}" ${(L.liveStyle ?? 0) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></span></div>
      <div class="fld"><span>Text na štítku</span><span class="ctl"><select data-ls="liveTx">${[['#ffffff', 'biely'], ['#d1d4dc', 'svetlosivý'], ['#131722', 'tmavý']].map(([v, n]) => `<option value="${v}" ${(L.liveTx || '#ffffff') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></span></div>
      <div class="fld"><label class="ctl"><input type="checkbox" data-lb="lastLine" ${L.lastLine !== false ? 'checked' : ''}> Čiara aktuálnej ceny</label><label class="ctl"><input type="checkbox" data-lb="liveLbl" ${L.liveLbl !== false ? 'checked' : ''}> Cena na mierke</label></div>`;
    const d = openDialog(`<div class="dlg-h"><span>🎯 Aktuálna cena</span><button class="ib" data-x>✕</button></div><div class="dlg-b lv-dlg"></div>
      <div class="dlg-f"><button class="btn" data-lreset title="Jemná modrá, štítok 35 %, čiara 70 %">Predvolené</button><button class="btn" data-lall title="Rovnaké nastavenie aktuálnej ceny dostanú všetky grafy">🔁 Na všetky grafy</button><span class="grow"></span><button class="btn" data-lcancel>Zrušiť</button><button class="btn pri" data-x>OK</button></div>`, () => { Object.assign(L, before); save(); paintLivePL(); }, 'lv-d');
    const b = $('.lv-dlg', d), ch = () => { save(); paintLivePL(); };
    const paint = () => {
      b.innerHTML = body();
      $$('[data-lc]', b).forEach(x => x.onclick = () => { L.liveColor = x.dataset.lc; ch(); paint(); });
      $('[data-lcc]', b).oninput = e => { L.liveColor = e.target.value; ch(); $$('[data-lc]', b).forEach(x => x.classList.remove('on')); };
      $$('[data-lv]', b).forEach(x => x.oninput = () => { L[x.dataset.lv] = +x.value; x.nextElementSibling.textContent = x.value + ' %'; ch(); });
      $$('[data-ls]', b).forEach(x => x.onchange = () => { const k = x.dataset.ls; L[k] = k === 'liveTx' ? x.value : +x.value; ch(); });
      $$('[data-lb]', b).forEach(x => x.onchange = () => { L[x.dataset.lb] = x.checked; ch(); });
    };
    paint();
    $$('[data-x]', d).forEach(x => x.onclick = () => closeDialog());
    $('[data-lcancel]', d).onclick = () => cancelDialog();
    $('[data-lreset]', d).onclick = () => { LIVE_KEYS.forEach(k => delete L[k]); Object.assign(L, { liveColor: '', liveW: 2, liveStyle: 0, lastLine: true }); ch(); paint(); };
    $('[data-lall]', d).onclick = () => { applyAll('live', Object.fromEntries(LIVE_KEYS.map(k => [k, L[k]]))); toast('🎯 Aktuálna cena: rovnako na všetkých grafoch'); };
  }
  // v83: click or right click on the time under the chart – its colour, opacity, line, hiding; time zones in their own window
  const TIME_KEYS = ['timeColor', 'timeOp', 'timeLine'];
  const paintTime = () => { save(); const o = chartOptions(); chart.applyOptions({ layout: { textColor: o.layout.textColor }, timeScale: { borderVisible: o.timeScale.borderVisible } }); };
  function timeMenu(ev) {
    const L = S.look;
    const html = () => `<div class="sec">Čas a dátum</div>
      <div class="it" data-c="tz"><span class="ic">🌐</span><span class="grow">Časové pásmo</span><small>${S.tz.replace('_', ' ')}</small><span class="car-r">›</span></div>
      <div class="it" style="cursor:default"><span class="grow">Farba</span>${swatch('tmcol', L.timeColor || L.text, L.timeOp ?? 100)}</div>
      <div class="it" style="cursor:default"><span class="grow">Viditeľnosť</span><span class="op" style="width:170px"><input type="range" min="10" max="100" step="5" data-tmop value="${L.timeOp ?? 100}"><b>${L.timeOp ?? 100} %</b></span></div>
      <label class="it"><input type="checkbox" data-tmline ${L.timeLine ? 'checked' : ''}><span class="grow">Čiara nad časom</span></label>
      ${item('hide', '🙈', 'Skryť čas a dátum')}<div class="sep"></div>${item('tf', '⏱', 'Zmeniť timeframe…')}${item('def', '↺', 'Predvolený vzhľad času')}${item('all', '🔁', 'Tento vzhľad času na všetky grafy')}`;
    const bind = m => {
      const op = $('[data-tmop]', m), sw = $('[data-sw=tmcol]', m), re = () => { paintTime(); m.innerHTML = html(); bind(m); };
      op.oninput = () => { L.timeOp = +op.value; op.nextElementSibling.textContent = op.value + ' %'; paintTime(); };
      sw.onclick = () => { if (!L.timeColor) L.timeColor = L.text; if (L.timeOp === undefined) L.timeOp = 100; colorPopover(sw, L, {}, () => { paintTime(); op.value = L.timeOp; op.nextElementSibling.textContent = L.timeOp + ' %'; }, { color: 'timeColor', opacity: 'timeOp' }); };
      $('[data-tmline]', m).onchange = e => { L.timeLine = e.target.checked; paintTime(); };
      bindItems(m, { tz: () => zoneMenu(ev), tf: () => $('#bTf').onclick({ currentTarget: ptAnchor(ev) }), hide: () => { setView({ time: false }); toast('Čas skrytý · späť: pravý klik do grafu → Zobraziť čas a dátum', 4000); },
        all: () => { applyAll('live', Object.fromEntries(TIME_KEYS.map(k => [k, L[k] ?? DEF.look[k]]))); toast('🔁 Vzhľad času: rovnako na všetkých grafoch'); } });
      $('[data-c=def]', m).onclick = () => { TIME_KEYS.forEach(k => { L[k] = DEF.look[k]; }); re(); };
    };
    ctxMenu(ev, html(), bind);
  }
  function zoneMenu(ev) {
    ctxMenu(ev, `<div class="it alg-back" data-c="back"><span class="ic">‹</span><span class="grow">Čas a dátum</span></div><div class="sec">Časové pásmo</div>${ZONES.map(z => `<div class="it ${S.tz === z ? 'on' : ''}" data-z="${z}"><span class="ic">${S.tz === z ? '✓' : ''}</span><span class="grow">${z.replace('_', ' ')}</span></div>`).join('')}`, m => {
      $$('[data-z]', m).forEach(x => x.onclick = () => { closeMenu(); S.tz = x.dataset.z; save(); Object.keys(tzFmt).forEach(z => delete tzFmt[z]); buildChart(); });
      bindItems(m, { back: () => timeMenu(ev) });
    });
  }
  {       // a plain click on the time (dragging it still stretches the chart)
    let p = null;
    el.addEventListener('pointerdown', e => { p = e.button === 0 && chart && !draw.mode && !UI.menu() && !paneAt(e.clientY - el.getBoundingClientRect().top) && e.clientX - el.getBoundingClientRect().left < chart.paneSize(mainIdx).width ? [e.clientX, e.clientY] : null; }, true);
    el.addEventListener('pointerup', e => { const q = p; p = null; if (q && Math.hypot(e.clientX - q[0], e.clientY - q[1]) < 4) { const ev = { clientX: e.clientX, clientY: e.clientY }; setTimeout(() => timeMenu(ev), 0); } }, true);
  }
  el.addEventListener('contextmenu', e => {
    if (!chart) return;
    e.preventDefault(); e.stopPropagation();
    const r = el.getBoundingClientRect(), x = e.clientX - r.left; let y = e.clientY - r.top;
    const W = chart.paneSize(mainIdx).width, pane = paneAt(y);
    if (!pane) return timeMenu(e);
    if (x > W) return scaleMenu(e);
    if (pane.i === mainIdx) {
      y -= pane.top;
      const h = draw.hitAt(x, y);
      if (h && !h.d.temp) return ctxMenu(e, `<div class="sec">${esc(DR.TOOLS[h.d.type].name)}</div>${item('cfg', '⚙', 'Nastavenia… (farba, štýl, text)')}${item('lock', '🔒', h.d.locked ? 'Odomknúť' : 'Zamknúť')}${item('del', '🗑', 'Zmazať')}`,
        m => bindItems(m, { cfg: () => draw.openSettings(h.d), lock: () => { h.d.locked = !h.d.locked; S.drawings[S.symbol] = draw.list().filter(d => !d.temp); save(); }, del: () => draw.remove(h.d) }));
      const u = unitAt(mainIdx, x, y);
      if (u) return studyMenu(e, u.s);
      if (autoLineAt(x, y)) return ctxMenu(e, `<div class="sec">Auto čiara</div>${item('style', '🎨', 'Farby, hrúbka a štýl auto čiar…')}${item('menu', '📐', 'Čo kresliť, citlivosť…')}${item('off', '🙈', 'Vypnúť auto čiary')}`,
        m => bindItems(m, { style: () => autoStyle(), menu: () => autoMenu(ptAnchor(e)), off: () => toggleAuto(false) }));
      const l = Math.round(chart.timeScale().coordinateToLogical(x)), bar = disp[l];
      if (bar) {
        const yh = main.priceToCoordinate(bar.high), yl = main.priceToCoordinate(bar.low), bx = chart.timeScale().logicalToCoordinate(l);
        const bw = Math.max(4, chart.timeScale().options().barSpacing * 0.5);
        if (yh !== null && yl !== null && y >= Math.min(yh, yl) - 4 && y <= Math.max(yh, yl) + 4 && Math.abs(x - bx) <= bw) return candleMenu(e, bar, main.coordinateToPrice(y));
      }
      const k = structAt(x, y); if (k) return algMenu(e, k);
      const o = overlayAt(y); if (o) return studyMenu(e, o.s);
      return chartMenu(e);
    }
    const u = unitAt(pane.i, x, y - pane.top) || units.find(v => v.pane === pane.i);
    if (u) return studyMenu(e, u.s);
    chartMenu(e);
  });
  $('#legend').addEventListener('contextmenu', e => {
    e.preventDefault();
    const row = e.target.closest('.lg-row');
    if (row) { const q = legRows[+row.dataset.n]; if (q) return studyMenu(e, q.s); }
    ctxMenu(e, `${item('legend', '🏷', 'Čo zobraziť v legende…')}${item('sym', S.legend.symbol ? '🙈' : '👁', S.legend.symbol ? 'Skryť symbol' : 'Zobraziť symbol')}`,
      m => bindItems(m, { legend: () => { closeMenu(); (EMBED ? parent : window).NX_layoutMenu(); }, sym: () => { S.legend.symbol = !S.legend.symbol; save(); showOHLC(); } }));
  });

  // ---- news, economic calendar and important links ------------------------------------------------------
  const newsEl = $('#newsWin');
  const TOPICS = [['gold', '🥇 Zlato'], ['silver', '🥈 Striebro'], ['btc', '₿ Bitcoin'], ['macro', '🏛 Makro / Fed'], ['cal', '📅 Kalendár'], ['links', '🔗 Odkazy']];
  const LINKS = [
    ['Zlato a striebro', [['Kitco – ceny a správy', 'https://www.kitco.com/'], ['World Gold Council – Goldhub', 'https://www.gold.org/goldhub'], ['CME – zlaté futures', 'https://www.cmegroup.com/markets/metals/precious/gold.html'],
      ['LBMA – ceny drahých kovov', 'https://www.lbma.org.uk/prices-and-data/precious-metal-prices'], ['Investing.com – správy o zlate', 'https://www.investing.com/commodities/gold-news'],
      ['TradingView – XAUUSD', 'https://www.tradingview.com/symbols/XAUUSD/'], ['The Silver Institute', 'https://www.silverinstitute.org/'], ['CFTC – Commitments of Traders', 'https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm']]],
    ['Makro a Fed', [['Forex Factory – kalendár', 'https://www.forexfactory.com/calendar'], ['CME FedWatch – očakávania sadzieb', 'https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool.html'],
      ['Federal Reserve – správy', 'https://www.federalreserve.gov/newsevents.htm'], ['FRED – makro dáta', 'https://fred.stlouisfed.org/'], ['US Treasury – výnosy', 'https://home.treasury.gov/resource-center/data-chart-center/interest-rates'],
      ['BLS – inflácia CPI', 'https://www.bls.gov/cpi/'], ['TradingView – index dolára DXY', 'https://www.tradingview.com/symbols/TVC-DXY/']]],
    ['Krypto', [['CoinDesk', 'https://www.coindesk.com/'], ['Binance – BTC/USDT', 'https://www.binance.com/en/trade/BTC_USDT'], ['CoinGlass – likvidácie, funding', 'https://www.coinglass.com/'],
      ['Crypto Fear & Greed Index', 'https://alternative.me/crypto/fear-and-greed-index/']]],
  ];
  const newsCache = {};
  const ago = t => { const s = Date.now() / 1000 - t; return s < 3600 ? `pred ${Math.max(1, Math.round(s / 60))} min` : s < 86400 ? `pred ${Math.round(s / 3600)} h` : `pred ${Math.round(s / 86400)} d`; };
  function newsTopic() { return S.news.topic || ({ XAUUSD: 'gold', XAGUSD: 'silver', BTCUSD: 'btc' }[S.symbol] || 'gold'); }
  async function renderNews() {
    const t = newsTopic(), body = $('#newsBody');
    $('#newsTabs').innerHTML = TOPICS.map(([k, n]) => `<span data-nt="${k}" class="${t === k ? 'on' : ''}">${n}</span>`).join('');
    $$('#newsTabs [data-nt]').forEach(x => x.onclick = () => { S.news.topic = x.dataset.nt; save(); renderNews(); });
    if (t === 'links') {
      body.innerHTML = LINKS.map(([g, list]) => `<div class="step">${esc(g)}</div>${list.map(([n, u]) => `<a class="nl" href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}<small>${esc(new URL(u).hostname.replace('www.', ''))}</small></a>`).join('')}`).join('') +
        `<div class="step">Moje odkazy</div>${(S.news.links || []).map((l, i) => `<div class="nl own"><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name || l.url)}</a><button class="ib" data-ld="${i}">✕</button></div>`).join('')}
        <div class="grid2" style="margin-top:6px"><input class="idea-in" id="lnName" placeholder="Názov"><input class="idea-in" id="lnUrl" placeholder="https://…"></div><button class="btn sm" id="lnAdd" style="margin-top:6px">➕ Pridať odkaz</button>`;
      $$('[data-ld]', body).forEach(b => b.onclick = () => { S.news.links.splice(+b.dataset.ld, 1); save(); renderNews(); });
      $('#lnAdd').onclick = () => { const url = $('#lnUrl').value.trim(); if (!/^https?:\/\//.test(url)) { toast('Zadaj adresu začínajúcu https://'); return; } S.news.links = [...(S.news.links || []), { name: $('#lnName').value.trim(), url }]; save(); renderNews(); };
      return;
    }
    body.innerHTML = '<div class="muted" style="padding:10px">Načítavam…</div>';
    try {
      if (t === 'cal') {
        const list = newsCache.cal && Date.now() - newsCache.cal.at < 600000 ? newsCache.cal.v : await (await fetch('api/calendar')).json();
        newsCache.cal = { at: Date.now(), v: list };
        const N = S.news, now = Date.now() / 1000;
        const show = list.filter(e => (N.impact === 'all' || (N.impact === 'high' ? e.impact === 'High' : ['High', 'Medium'].includes(e.impact))) && (N.cur === 'all' || e.country === N.cur));
        const next = show.find(e => e.time > now);
        let day = '';
        body.innerHTML = `<div class="fld"><select id="calImp">${opts([['Iba vysoký vplyv', 'high'], ['Vysoký + stredný', 'med'], ['Všetko', 'all']], N.impact)}</select><select id="calCur">${opts([['USD', 'USD'], ['EUR', 'EUR'], ['GBP', 'GBP'], ['JPY', 'JPY'], ['CNY', 'CNY'], ['Všetky meny', 'all']], N.cur)}</select></div>
          ${next ? `<div class="cal-next">⏰ Najbližšie: <b>${esc(next.title)}</b> (${esc(next.country)}) o ${esc(tzf({ weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(next.time * 1000)))} · ${Math.floor((next.time - now) / 3600)} h ${Math.round((next.time - now) % 3600 / 60)} min</div>` : ''}
          ${show.map(e => { const d = tzf({ weekday: 'long', day: 'numeric', month: 'numeric' }).format(new Date(e.time * 1000)), head = d !== day ? `<div class="step">${esc(d)}</div>` : ''; day = d;
            return `${head}<div class="cal ${e.time < now ? 'past' : ''}"><span class="ct">${esc(tzf({ hour: '2-digit', minute: '2-digit' }).format(new Date(e.time * 1000)))}</span><span class="imp ${esc((e.impact || '').toLowerCase())}" title="${esc(e.impact)}"></span>
              <span class="cc">${esc(e.country)}</span><span class="grow">${esc(e.title)}</span><small>${e.actual ? `<b>${esc(e.actual)}</b> · ` : ''}${e.forecast ? 'odh. ' + esc(e.forecast) : ''}${e.previous ? ' · pred. ' + esc(e.previous) : ''}</small></div>`; }).join('') || '<div class="muted">Tento týždeň nič podľa filtra.</div>'}
          <div class="muted" style="font-size:11px;margin-top:8px">Zdroj: Forex Factory (tento týždeň) · čas v pásme ${esc(S.tz)}</div>`;
        $('#calImp').onchange = e => { N.impact = e.target.value; save(); renderNews(); };
        $('#calCur').onchange = e => { N.cur = e.target.value; save(); renderNews(); };
        return;
      }
      const key = 'n:' + t, c = newsCache[key];
      const list = c && Date.now() - c.at < 300000 ? c.v : await (await fetch(`api/news?topic=${t}`)).json();
      newsCache[key] = { at: Date.now(), v: list };
      body.innerHTML = (Array.isArray(list) && list.length ? list.map(n => `<a class="news" href="${esc(n.link)}" target="_blank" rel="noopener"><span>${esc(n.title)}</span><small>${esc(n.source)} · ${n.time ? ago(n.time) : ''}</small></a>`).join('')
        : '<div class="muted">Žiadne správy.</div>') + '<div class="muted" style="font-size:11px;margin-top:8px">Zdroj: Google News (posledné 3 dni) · obnovuje sa každých 10 min</div>';
    } catch (e) { body.innerHTML = '<div class="muted" style="padding:10px">Zdroj správ teraz neodpovedá.</div>'; }
  }
  // news live in the chat window as a second tab (one window for chat and news)
  const socBoard = document.createElement('div'); socBoard.id = 'socBoard';
  chatEl.append($('#newsTabs'), $('#newsBody'), socBoard);
  function setCommTab(t) {
    S.chat.tab = t; save();
    chatEl.classList.toggle('news-tab', t === 'news'); chatEl.classList.toggle('board-tab', t === 'board');
    if (t === 'board') NEXUS.renderBoard(socBoard);
    $$('#chatHead [data-cw]').forEach(x => x.classList.toggle('on', x.dataset.cw === t));
    if (t === 'news') renderNews();
  }
  $$('#chatHead [data-cw]').forEach(x => x.onclick = () => setCommTab(x.dataset.cw));
  setCommTab(S.chat.tab || 'chat');
  function toggleNews(open) {
    S.news.open = false;
    if (open === false) { if (S.chat.tab === 'news') toggleChat(false); return; }
    if (!S.chat.open) toggleChat(true);
    setCommTab('news');
  }
  $('#newsReload').onclick = () => { for (const k in newsCache) delete newsCache[k]; renderNews(); };
  dragWin(newsEl, $('#newsHead'), S.news);

  // ---- technicals: ratings, pivots and trade ideas for every timeframe ----------------------------------
  const techEl = $('#techPage');
  const TECH_TFS = KS.TIMEFRAMES.filter(tf => !tf.endsWith('ms'));
  const techCache = {};
  let techSym = null, techTf = null, techTimer = null, techBusy = new Set();
  const RCOL = { 'Strong sell': '#f23645', Sell: '#f77c80', Neutral: '#9598a1', Buy: '#5b9cf6', 'Strong buy': '#2962ff' };
  function gauge(g, big) {
    const R = 70, cx = 90, cy = 86, seg = [['#f23645', 180, 144], ['#f77c80', 142, 108], ['#9598a1', 106, 74], ['#5b9cf6', 72, 38], ['#2962ff', 36, 0]];
    const pt = (a, r) => [cx + r * Math.cos(a * Math.PI / 180), cy - r * Math.sin(a * Math.PI / 180)];
    const arc = ([c, a1, a2]) => { const [x1, y1] = pt(a1, R), [x2, y2] = pt(a2, R); return `<path d="M${x1},${y1} A${R},${R} 0 0 1 ${x2},${y2}" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round" opacity="${c === RCOL[g.label] ? 1 : 0.45}"/>`; };
    const ang = 90 - g.r * 90, [nx, ny] = pt(ang, R - 16);
    return `<svg viewBox="0 0 180 100" class="gauge ${big ? 'big' : ''}">${seg.map(arc).join('')}<line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}" stroke="var(--text)" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="5" fill="var(--text)"/>
      <text x="12" y="98" font-size="9" fill="var(--muted)">Predaj</text><text x="168" y="98" font-size="9" fill="var(--muted)" text-anchor="end">Nákup</text></svg>`;
  }
  async function techData(symbol, tf, force) {
    const key = symbol + '|' + tf, c = techCache[key];
    if (c && !force && Date.now() - c.at < (TF_SEC[tf] < 60 ? 5000 : 20000)) return c;
    const bars = await fetchBars(symbol, tf, null, 1000);
    const Dx = { t: bars.map(b => b.time), o: bars.map(b => b.open), h: bars.map(b => b.high), l: bars.map(b => b.low), c: bars.map(b => b.close), v: bars.map(b => b.volume || 0) };
    Dx.s = Dx.t.map(t => (SYM[symbol] && SYM[symbol].hours === 'gold' ? sessGold(t) : Math.floor(t / 86400)));
    const ta = TA.compute(Dx);
    const n = bars.length - 1, Dc = sliceD(Dx, n), R = n > 80 ? TL.run(Dc, { k: TL.zigK(tf, TF_SEC[tf]) }) : null;
    const ideas = R ? TL.ideas(Dc, R, ideaOpts()) : [], near = R ? TL.snapshot(R, n - 1, bars[n].close).near : [];
    const per = TA.pivotPeriod(TF_SEC[tf]);
    let piv = techCache['piv|' + symbol + '|' + per];
    if (!piv || Date.now() - piv.at > 600000) {
      const pb = await fetchBars(symbol, per === '12M' ? '1M' : per, null, per === '12M' ? 40 : 12);
      let prev = pb[pb.length - 2];
      if (per === '12M') {
        const y = new Date(pb[pb.length - 1].time * 1000).getUTCFullYear() - 1, ys = pb.filter(b => new Date(b.time * 1000).getUTCFullYear() === y);
        prev = ys.length ? { open: ys[0].open, high: Math.max(...ys.map(b => b.high)), low: Math.min(...ys.map(b => b.low)), close: ys[ys.length - 1].close } : null;
      }
      piv = techCache['piv|' + symbol + '|' + per] = { at: Date.now(), v: prev ? TA.pivots({ o: prev.open, h: prev.high, l: prev.low, c: prev.close }) : null };
    }
    return (techCache[key] = { at: Date.now(), ta, ideas, near, piv: piv.v, per, price: bars[n].close, n: bars.length });
  }
  const tfName = tf => ({ s: 's', m: 'min', h: 'h', d: 'd', w: 'týž.', M: 'mes.' }[tf.slice(-1)] ? tf.replace(/(\d+)([smhdwM])$/, (_, n, u) => `${n} ${({ s: 's', m: 'min', h: 'h', d: 'd', w: 'týž.', M: 'mes.' })[u]}`) : tf);
  async function paintTech() {
    const sy = SYM[techSym] || {}, digits = sy.digits ?? 2, f = v => (Number.isFinite(v) ? (+v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '—');
    $('#techHead').innerHTML = `<span class="tt"><b>${esc(sy.name || techSym)}</b> · Technicals</span>
      <span class="tsyms">${META.symbols.map(s => `<span data-ts="${s.id}" class="${s.id === techSym ? 'on' : ''}">${esc(s.name)}</span>`).join('')}</span><span class="grow"></span>
      <button class="btn sm" id="techRefresh">↻ Obnoviť</button><button class="btn sm" id="techBack">📈 Späť na graf</button>`;
    $('#techTfs').innerHTML = TECH_TFS.map(tf => { const c = techCache[techSym + '|' + tf]; const lab = c ? c.ta.groups.sum.label : null;
      return `<span data-tt="${tf}" class="${tf === techTf ? 'on' : ''}"><b>${tfName(tf)}</b><i style="background:${lab ? RCOL[lab] : 'transparent'}" title="${lab ? TA.SK[lab] : 'ešte nevypočítané'}"></i></span>`; }).join('');
    $$('[data-ts]', techEl).forEach(x => x.onclick = () => { techSym = x.dataset.ts; paintTech(); overview(); });
    $$('[data-tt]', techEl).forEach(x => x.onclick = () => { techTf = x.dataset.tt; paintTech(); });
    $('#techBack').onclick = closeTech;
    $('#techRefresh').onclick = () => { delete techCache[techSym + '|' + techTf]; paintTech(); };
    const box = $('#techBody');
    let c = techCache[techSym + '|' + techTf];
    if (!c) {
      box.innerHTML = `<div class="muted" style="padding:30px;text-align:center">Počítam ${esc(sy.name || '')} ${techTf}…</div>`;
      try { c = await techData(techSym, techTf); } catch (e) { box.innerHTML = `<div class="muted" style="padding:30px">Dáta sa nepodarilo načítať: ${esc(e.message)}</div>`; return; }
      if (!techEl.classList.contains('open')) return;
      paintTech(); return;
    }
    const G = c.ta.groups, cnt = g => `<div class="tcnt"><div><small>Predaj</small><b>${g.sell}</b></div><div><small>Neutrálne</small><b>${g.neutral}</b></div><div><small>Nákup</small><b>${g.buy}</b></div></div>`;
    const act = a => `<td class="act ${a.toLowerCase()}">${({ Buy: 'Nákup', Sell: 'Predaj', Neutral: 'Neutrálne' })[a]}</td>`;
    const st = TL.stats(c.ideas), last = c.ideas.slice(-12).reverse();
    const pv = c.piv, PK = ['R3', 'R2', 'R1', 'P', 'S1', 'S2', 'S3'];
    box.innerHTML = `<div class="gauges"><div>${gauge(G.osc)}<div class="gl">Oscilátory</div><div class="gv" style="color:${RCOL[G.osc.label]}">${TA.SK[G.osc.label]}</div>${cnt(G.osc)}</div>
        <div>${gauge(G.sum, true)}<div class="gl">Súhrn</div><div class="gv big" style="color:${RCOL[G.sum.label]}">${TA.SK[G.sum.label]}</div>${cnt(G.sum)}</div>
        <div>${gauge(G.ma)}<div class="gl">Kĺzavé priemery</div><div class="gv" style="color:${RCOL[G.ma.label]}">${TA.SK[G.ma.label]}</div>${cnt(G.ma)}</div></div>
      <div class="tcols"><div><div class="th2">Oscilátory</div><table class="tt"><tr><th>Názov</th><th>Hodnota</th><th>Akcia</th></tr>${c.ta.osc.map(x => `<tr><td>${esc(x.name)}</td><td>${Number.isFinite(x.value) ? x.value.toFixed(3) : '—'}</td>${act(x.action)}</tr>`).join('')}</table></div>
        <div><div class="th2">Kĺzavé priemery</div><table class="tt"><tr><th>Názov</th><th>Hodnota</th><th>Akcia</th></tr>${c.ta.ma.map(x => `<tr><td>${esc(x.name)}</td><td>${f(x.value)}</td>${act(x.action)}</tr>`).join('')}</table></div></div>
      <div class="th2">Pivoty <small class="muted">(z predchádzajúceho obdobia: ${({ '1d': 'deň', '1w': 'týždeň', '1M': 'mesiac', '12M': 'rok' })[c.per]})</small></div>
      ${pv ? `<table class="tt piv"><tr><th>Pivot</th>${Object.keys(pv).map(k => `<th>${k}</th>`).join('')}</tr>${PK.map(k => `<tr><td>${k}</td>${Object.values(pv).map(p => `<td>${f(p[k])}</td>`).join('')}</tr>`).join('')}</table>` : '<div class="muted">Bez dát.</div>'}
      <div class="th2">⚡ Obchodné nápady na ${esc(techTf)} <small class="muted">(auto trendové čiary a S/R + potvrdenia, rovnako ako v grafe)</small></div>
      <div class="stats" style="max-width:520px"><div><b>${st.n}</b><small>nápadov</small></div><div><b>${st.win === null ? '–' : (100 * st.win).toFixed(0) + ' %'}</b><small>úspešnosť</small></div>
        <div><b>${st.avgR === null ? '–' : (st.avgR >= 0 ? '+' : '') + st.avgR.toFixed(2) + 'R'}</b><small>priemer</small></div><div><b>${st.open}</b><small>otvorené</small></div></div>
      ${c.near.length ? `<div class="tnear">👀 Cena je pri čiare: ${c.near.map(q => `<span class="pill ${q.kind === 'sup' ? 'win' : 'loss'}">${q.kind === 'sup' ? 'podpora' : 'rezistencia'} ${f(q.value)} · ${q.touches}×</span>`).join(' ')}</div>` : ''}
      <table class="tt ideas"><tr><th>Čas</th><th>Smer</th><th>Signál</th><th>Vstup</th><th>SL</th><th>TP</th><th>Potvrdenia</th><th>Výsledok</th><th></th></tr>
        ${last.map((x, k) => `<tr><td>${esc(fmtTime(x.time))}</td><td><span class="pill ${x.dir > 0 ? 'win' : 'loss'}">${x.dir > 0 ? 'LONG' : 'SHORT'}</span></td><td>${esc(x.name)}</td><td>${f(x.entry)}</td><td>${f(x.sl)}</td><td>${f(x.tp)}</td>
          <td title="${esc(x.conf.join(', '))}">${'★'.repeat(x.score) || '☆'}</td><td>${x.result === null ? '⏳ otvorený' : x.result > 0 ? `<b class="up">✓ +${x.result}R</b>` : '<b class="dn">✗ −1R</b>'}</td>
          <td><button class="btn sm" data-ti="${c.ideas.length - 1 - k}">📈 V grafe</button></td></tr>`).join('') || '<tr><td colspan="9" class="muted">Žiadne nápady.</td></tr>'}</table>
      <div class="th2">Prehľad všetkých timeframov</div><table class="tt ovw"><tr><th>TF</th><th>Súhrn</th><th>Oscilátory</th><th>Kĺzavé priemery</th><th>Posledný nápad</th><th>Úspešnosť</th><th>Pri čiare</th></tr>
        ${TECH_TFS.map(tf => { const o = techCache[techSym + '|' + tf]; if (!o) return `<tr data-ot="${tf}"><td><b>${tf}</b></td><td colspan="6" class="muted">${techBusy.has(techSym + '|' + tf) ? 'počítam…' : TF_SEC[tf] < 60 ? 'klikni pre výpočet' : 'čaká…'}</td></tr>`;
          const li = o.ideas[o.ideas.length - 1], s2 = TL.stats(o.ideas), g = o.ta.groups;
          return `<tr data-ot="${tf}" class="${tf === techTf ? 'on' : ''}"><td><b>${tf}</b></td><td style="color:${RCOL[g.sum.label]}">${TA.SK[g.sum.label]}</td><td style="color:${RCOL[g.osc.label]}">${TA.SK[g.osc.label]}</td><td style="color:${RCOL[g.ma.label]}">${TA.SK[g.ma.label]}</td>
            <td>${li ? `<span class="pill ${li.dir > 0 ? 'win' : 'loss'}">${li.dir > 0 ? 'LONG' : 'SHORT'}</span> ${esc(li.name)} <small class="muted">${esc(fmtTime(li.time))}</small>` : '<span class="muted">—</span>'}</td>
            <td>${s2.win === null ? '–' : (100 * s2.win).toFixed(0) + ' %'} <small class="muted">(${s2.done})</small></td><td>${o.near.length ? '👀 ' + o.near.length : ''}</td></tr>`; }).join('')}</table>`;
    $$('[data-ti]', box).forEach(b => b.onclick = () => { const x = c.ideas[+b.dataset.ti]; closeTech(); jumpTo(techSym, techTf, x.time, x); });
    $$('[data-ot]', box).forEach(r => r.onclick = async () => { techTf = r.dataset.ot; if (!techCache[techSym + '|' + techTf]) { techBusy.add(techSym + '|' + techTf); } paintTech(); });
  }
  async function overview() {
    const sy = techSym, list = TECH_TFS.filter(tf => TF_SEC[tf] >= 60 && !techCache[sy + '|' + tf]);
    const worker = async () => { while (list.length && techEl.classList.contains('open') && techSym === sy) { const tf = list.shift(); techBusy.add(sy + '|' + tf);
      try { await techData(sy, tf); } catch (e) {} techBusy.delete(sy + '|' + tf); if (techEl.classList.contains('open')) { const sc = $('#techBody').scrollTop; await paintTech(); $('#techBody').scrollTop = sc; } } };
    await Promise.all([worker(), worker()]);
  }
  function openTech() {
    techSym = S.symbol; techTf = S.tf;
    techEl.classList.add('open'); $('#bTech').classList.add('on');
    paintTech(); overview();
    clearInterval(techTimer);
    techTimer = setInterval(async () => { if (!techEl.classList.contains('open')) return; try { await techData(techSym, techTf, true); const sc = $('#techBody').scrollTop; await paintTech(); $('#techBody').scrollTop = sc; } catch (e) {} }, 15000);
  }
  function closeTech() { techEl.classList.remove('open'); $('#bTech').classList.remove('on'); clearInterval(techTimer); }
  $('#bTech').onclick = () => (techEl.classList.contains('open') ? closeTech() : (LIB.close(), openTech()));

  // ---- library: candlestick and chart patterns, strategies, tips ------------------------------------------
  LIB.init({
    onTech: () => openTech(),
    onPattern: key => {
      const type = 'pat_' + key;
      if (!studies.some(s => s.type === type)) { studies.push(KS.normalize({ type, visible: true })); studiesChanged(); }
      LIB.close(); toast(`📈 ${KS.STUDIES[type].name} – značky v grafe`, 2500);
    },
  });
  $('#bLib').onclick = () => { if (!LIB.isOpen()) closeTech(); LIB.toggle(); };

  // ---- keyboard ---------------------------------------------------------------------------------
  document.addEventListener('keydown', e => {
    const typing = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if (e.key === 'Escape' && pickReq) { pickReq.done(null); return; }
    if (e.key === 'Escape') { if ($('#pop').classList.contains('open')) { closePop(); return; } if (dialogOpen()) { cancelDialog(); return; } if (UI.menu()) { closeMenu(); return; } if (techEl.classList.contains('open')) { closeTech(); return; } closeMenu(); if (replayPick) { stopPick(); return; } }
    if (dialogOpen()) return;
    if ((e.ctrlKey || e.metaKey) && !typing && !e.altKey && (e.code === 'KeyZ' || e.code === 'KeyY')) { e.preventDefault(); stepHist(e.code === 'KeyY' || e.shiftKey ? 1 : -1); return; }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !EMBED && e.code === 'KeyS') { e.preventDefault(); NEXUS.openApp('saves'); setTimeout(() => { const i = $('#svName'); if (i) i.focus(); }, 50); return; }
    if (e.ctrlKey && e.key === 'Enter' && S.idea.open && current) { e.preventDefault(); if (e.shiftKey) openAlert(qi + 1); else saveLabel(); return; }
    if (e.altKey && !typing && e.code === 'KeyR' && !e.shiftKey) { e.preventDefault(); if (view.replay) exitReplay(); else startReplay(true); return; }
    if (e.altKey && !typing && e.code === 'KeyF' && !e.shiftKey) { e.preventDefault(); setFollow(!S.addons.follow); return; }
    if (e.altKey && !typing && e.code === 'KeyH' && !e.shiftKey && !EMBED) { e.preventDefault(); $('#bHideInd').click(); return; }
    if (e.altKey && !typing && e.code === 'KeyA' && !e.shiftKey) { e.preventDefault(); toggleAuto(); return; }
    if (view.replay && !typing && !e.altKey && !e.ctrlKey) {
      if (e.key === 'ArrowRight') { e.preventDefault(); playReplay(false); stepReplay(e.shiftKey ? 10 : 1); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); playReplay(false); stepReplay(e.shiftKey ? -10 : -1); return; }
      if (e.key === ' ') { e.preventDefault(); playReplay(!replayTimer); return; }
    }
    if (e.altKey && !EMBED && /^Digit[1-9]$/.test(e.code)) { const w = (S.workspaces || [])[+e.code.slice(5) - 1]; if (w) { e.preventDefault(); if (w.id !== S.wsId) switchWorkspace(w.id); return; } }
    if (e.altKey && e.code === 'KeyP') { e.preventDefault(); if (!EMBED) { toggleBar(); return; } if (S.toolbar === 'hidden') $('#showToolbar').click(); else { S.lastToolbar = S.toolbar; S.toolbar = 'hidden'; save(); applyToolbar(); } return; }
    if (draw.key(e)) e.preventDefault();
  });
  window.addEventListener('beforeunload', () => { try { zoomNow(); } catch (e) {} save(); });
  window.addEventListener('pagehide', () => { try { zoomNow(); } catch (e) {} save(); });

  // ---- start ------------------------------------------------------------------------------------
  (async () => {
    try { META = await (await fetch('api/meta')).json(); } catch (e) { toast('Server neodpovedá'); }
    SYM = Object.fromEntries((META.symbols || []).map(s => [s.id, s]));
    TL.configure(META.structure);
    try { PHOTOS = await (await fetch('static/photos/photos.json')).json(); } catch (e) { PHOTOS = []; }
    try { VIDEOS = await (await fetch('static/videos/videos.json')).json(); } catch (e) { VIDEOS = []; }
    if (!SYM[S.symbol]) S.symbol = 'XAUUSD';
    if (S.labeler && !S.savedAt) { await pullPrefs(S.labeler); startRules(); }   // only a fresh browser takes the server copy – your own last state always wins
    applyPanel(); applyBg(); applyBright(); applyToolbar(); applyView(); applyAnim();
    applyLayout(); paintDock(); applyHiddenButtons(); paintHideBtn(); scheduleAlerts(); vwapAlarm();
    { let lg = S.lang; if (EMBED) try { lg = JSON.parse(localStorage.getItem(NSK)).lang; } catch (e) {} if (lg === 'en') I18N.set('en'); }
    await load();
    if (EMBED) { hist = [snap()]; hpos = 0; paintHist(); return; }
    if (S.idea.open) toggleIdea(true);
    if (S.chat.open) toggleChat(true); else pollChat(true);
    if (S.news.open) toggleNews(true);
    if (S.flow.open) FLOW.open({ id: S.symbol, ...sym() });
    scheduleAlgo(); if ((S.algo || {}).open) toggleAlgo(true);
    $('#bFlow').classList.toggle('on', S.bubbles.on || FLOW.isOpen());
    scheduleScan();
    hist = [snap()]; hpos = 0; paintHist();
    NEXUS.init({
      mirror: owner => setMirror(owner), mirroring: () => mirror && mirror.owner,
      S: () => S, save, toast, fetchBars, symbols: () => META.symbols || [], chatMsgs: () => chatMsgs, kinds: () => KINDS,
      newFolder, folderColors: () => FOLDER_COLORS, saves,
      pickPrice: (text, label) => pickChart(text, { label }).then(p => (p && p.price != null ? p.price : null)),
      notify: (title, body) => notifyOS(title, body),
      signal: async (s, tf) => { const k = s + '|' + tf, c = sigCache[k]; if (c && Date.now() - c.at < (TF_SEC[tf] <= 300 ? 20000 : 60000)) return c.v;
        const bars = await fetchBars(s, tf, null, 600), Dx = toD(bars.slice(0, -1)); await idle(); Dx.s = Dx.t.map(t => (SYM[s] && SYM[s].hours === 'gold' ? sessGold(t) : Math.floor(t / 86400)));
        const v = { ...verdict(Dx, tf), price: bars[bars.length - 1].close }; sigCache[k] = { at: Date.now(), v }; return v; },
      moves: async (s, tf, o = {}) => { const bars = await fetchBars(s, tf, null, 800), Dx = toD(bars.slice(0, -1)); await idle();
        const r = MV.moves(Dx, { tf, tfSec: TF_SEC[tf], digits: (SYM[s] || {}).digits, ...o });
        return { moves: r.moves.slice(-40), starting: r.starting, trend: MV.trend(Dx, r.R), price: bars[bars.length - 1].close }; },
      openChat: filter => { if (filter) S.chat.filter = filter; toggleChat(true); renderChatFilter(); renderChatList(); },
      setName: name => { S.labeler = name; save(); if (S.chat.open) renderChat(); },
      liveIdeas: () => (scanRes || []).map((x, i) => ({ ...x, i })).filter(x => x.kind === 'idea'),
      jumpTo: x => jumpTo(x.symbol, x.tf, x.time, x),
      onRobot: () => {},
      chartSymbol: () => S.symbol,
      livePrice: id => (id === S.symbol && view.mode === 'live' && !view.replay && raw.length ? raw[raw.length - 1].close : NaN),
      onTrades: markers => { refreshTrades(markers); $$('#paneGrid iframe.pane').forEach(f => { try { f.contentWindow.NX_refreshTrades(markers); } catch (e) {} }); },
    });
    if (S.chat.tab === 'board') NEXUS.renderBoard(socBoard);
    if (S.mirrorOf) { S.mirrorOf = ''; save(); }   // watching someone's chart never comes back by itself after a restart
  })();
})();
