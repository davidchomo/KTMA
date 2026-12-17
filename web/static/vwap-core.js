// VWAP alarm of the main chart (the VWAP Lab page was removed in v108): settings + a live feed that knows the session VWAP,
// how long price has not touched it and who is trading (buyers hitting the ask / sellers hitting the bid).
const VW = (() => {
  const KEY = 'nx-vwaplab', DEF = { on: false, min: 60, sound: true, notify: true, mark: true, tf: '1m' };
  const cfg = () => { try { return { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { return { ...DEF }; } };
  const set = o => { const c = { ...cfg(), ...o }; try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} return c; };   // other windows get a 'storage' event
  const fresh = () => { try { return !localStorage.getItem(KEY); } catch (e) { return false; } };
  const dur = m => (m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h${Math.round(m) % 60 ? ' ' + Math.round(m) % 60 + ' min' : ''}`);
  const text = x => `Cena sa dotkla VWAP po ${dur(x.age)} · prišla ${x.side > 0 ? 'zhora' : 'zdola'}${x.buy == null ? '' : ` · kupujúci ${Math.round(x.buy * 100)} %`}`;
  const claim = t => { try { if (Math.abs(+(localStorage.getItem(KEY + ':last') || 0) - t) < 30) return false; localStorage.setItem(KEY + ':last', String(t)); } catch (e) {} return true; };
  const ny = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', hourCycle: 'h23' });
  const nyDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
  const hourMemo = new Map();
  const byHour = t => { const h = Math.floor(t / 3600); let v = hourMemo.get(h);   // market open? which gold session (from 18:00 New York)
    if (!v) { const p = Object.fromEntries(ny.formatToParts(new Date(h * 3600000)).map(x => [x.type, x.value])), wd = p.weekday, k = +p.hour;
      v = { open: !(wd === 'Sat' || (wd === 'Sun' && k < 18) || (wd === 'Fri' && k >= 17) || (['Mon', 'Tue', 'Wed', 'Thu'].includes(wd) && k === 17)), s: nyDay.format(new Date((h + 6) * 3600000)) }; hourMemo.set(h, v); }
    return v; };

  // state rules = web/vwaplab.py: level = VWAP of the last closed minute, a touch = price reaches or crosses it, the first hour of a session does not count
  function build(bars) {
    const st = { vw: [], full: false, sess: null, s0: 0, pv: 0, v: 0, lv: NaN, last: 0, atr: 0, prev: NaN, f: null, touches: [] };
    for (const b of bars) addBar(st, b, true);
    return st;
  }
  function addBar(st, b, checkTouch) {
    const s = byHour(b.t).s;
    if (s !== st.sess) { st.full = st.sess !== null; st.sess = s; st.s0 = st.last = b.t; st.pv = st.v = 0; }
    if (b.t - st.s0 < 3600) st.last = b.t;
    else if (checkTouch && Math.min(b.l, st.prev) <= st.lv && Math.max(b.h, st.prev) >= st.lv) {
      const age = (b.t - st.last) / 60; if (age >= 30 && st.full) st.touches.push({ t: b.t, age: Math.round(age), side: st.prev > st.lv ? 1 : -1 });
      st.last = b.t;
    }
    const tr = Number.isFinite(st.prev) ? Math.max(b.h - b.l, Math.abs(b.h - st.prev), Math.abs(b.l - st.prev)) : b.h - b.l;
    st.atr = st.atr ? st.atr + (tr - st.atr) / 60 : tr;
    st.pv += (b.h + b.l + b.c) / 3 * b.v; st.v += b.v; st.lv = st.v ? st.pv / st.v : b.c; st.prev = b.c;
    if (st.full) st.vw.push([b.t, st.lv]);          // the first, cut-off session has no correct VWAP
  }
  // price = raw Binance price; off = what to add to get the spot price the charts show
  function feed({ sym, onTouch, onTrade, onLoad, onStatus }) {
    let ws = null, dead = false, wsT = null, reT = null, st = null, off = 0, px = NaN, buf = [], since = 0, tok = 0;
    const say = s => onStatus && onStatus(s);
    async function load() {
      const my = ++tok;
      const r = await fetch(`api/candles?symbol=${sym.id}&tf=1m&limit=1500`); if (!r.ok) throw new Error(r.status);
      const j = await r.json(); if (dead || my !== tok) return;
      const bars = j.bars.map(b => ({ t: b[0], o: b[1] - j.offset, h: b[2] - j.offset, l: b[3] - j.offset, c: b[4] - j.offset, v: b[5] }));
      const now = Math.floor(Date.now() / 60000) * 60, f = bars.length && bars[bars.length - 1].t >= now ? bars.pop() : null;
      const old = st; off = j.offset; st = build(bars); st.f = f;
      if (f) { if (f.t - st.s0 < 3600 && byHour(f.t).s === st.sess) st.last = f.t; else if (Math.min(f.l, st.prev) <= st.lv && Math.max(f.h, st.prev) >= st.lv) st.last = f.t; px = f.c; } else px = st.prev;
      if (old && old.sess === st.sess) st.last = Math.max(st.last, old.last);       // seconds precision of a touch seen live
      onLoad && onLoad(api);
    }
    function trade(m) {
      const T = m.T / 1000, p = +m.p, q = +m.q, buy = !m.m;
      if (sym.hours === 'gold' && !byHour(T).open) return;
      buf.push([m.T, q, buy]); if (!since) since = m.T;
      if (buf.length > 400 && buf[0][0] < m.T - 200000) buf = buf.filter(x => x[0] >= m.T - 185000);
      if (!st) return;
      const t = Math.floor(T / 60) * 60;
      if (st.f && t > st.f.t) { const f = st.f; st.f = null; addBar(st, f, false); }
      if (!st.f) st.f = { t, o: p, h: p, l: p, c: p, v: 0 };
      const f = st.f; f.h = Math.max(f.h, p); f.l = Math.min(f.l, p); f.c = p; f.v += q;
      const was = px; px = p;
      if (byHour(t).s === st.sess && T - st.s0 >= 3600 && Number.isFinite(was) && Number.isFinite(st.lv) && Math.min(was, p) <= st.lv && Math.max(was, p) >= st.lv) {
        const age = (T - st.last) / 60, x = { t: Math.floor(T), age: Math.round(age), side: was > st.lv ? 1 : -1, lv: st.lv + off, price: p + off, buy: api.pressure(180).share };
        st.last = T; if (age >= 1 && onTouch) onTouch(x);
      }
      onTrade && onTrade(T, p + off, q, buy);
    }
    function connect() {
      if (dead) return; clearTimeout(wsT);
      const base = sym.market === 'spot' ? 'wss://stream.binance.com:9443/ws/' : 'wss://fstream.binance.com/market/ws/';
      ws = new WebSocket(base + sym.ticker.toLowerCase() + '@aggTrade');
      ws.onopen = () => { say('live'); load().catch(() => {}); };                    // after every (re)connection: fill what was missed
      ws.onclose = () => { say('off'); if (!dead) wsT = setTimeout(connect, 3000); };
      ws.onmessage = e => { const m = JSON.parse(e.data); if (m.e === 'aggTrade') trade(m); };
    }
    const api = {
      get state() { if (!st) return null; const now = Date.now() / 1000, open = sym.hours !== 'gold' || byHour(now).open;
        return { price: px + off, lv: st.lv + off, dist: px - st.lv, atr: st.atr, age: (now - st.last) / 60, early: now - st.s0 < 3600, open, off, vw: st.vw, touches: st.touches }; },
      // share of buyers (0–1) in the last `sec` seconds; have = seconds really collected since the page opened
      pressure(sec) { const from = Date.now() - sec * 1000; let b = 0, a = 0; for (let i = buf.length - 1; i >= 0 && buf[i][0] >= from; i--) { a += buf[i][1]; if (buf[i][2]) b += buf[i][1]; }
        return { share: a ? b / a : null, vol: a, have: since ? Math.min(sec, (Date.now() - since) / 1000) : 0 }; },
      stop() { dead = true; tok++; clearTimeout(wsT); clearInterval(reT); if (ws) { ws.onclose = null; ws.close(); } },
      _trade: trade,
    };
    reT = setInterval(() => load().catch(() => {}), 600000);
    connect();
    return api;
  }
  return { KEY, cfg, set, fresh, dur, text, claim, feed, build, byHour };
})();
