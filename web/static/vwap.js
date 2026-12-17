// VWAP Lab page: live chart with the session VWAP, how long it is untouched, buying / selling pressure, alarm settings and the log.
(() => {
  const { $, $$, toast } = UI, LW = LightweightCharts, SYMBOL = 'XAUUSD', TFS = { '1s': 1, '5s': 5, '15s': 15, '30s': 30, '1m': 60, '5m': 300 };
  const framed = window.top !== window, tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const fT = new Intl.DateTimeFormat('sk-SK', { timeZone: tz, day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }), fS = new Intl.DateTimeFormat('sk-SK', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const n2 = v => v.toLocaleString('sk-SK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), sg = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
  let sym = null, feed = null, log = null, bars = [], vw = [], tok = 0, dirty = false, hit = null, focusT = null;
  if (VW.fresh()) { VW.set({ on: true }); toast('🔔 Alarm je zapnutý – vypneš ho v paneli vpravo', 5000); }      // the first visit turns the alarm on

  // ---- chart ----
  const chart = LW.createChart($('#vwChart'), { autoSize: true, layout: { background: { color: 'transparent' }, textColor: '#b2b5be', fontSize: 11 }, grid: { vertLines: { color: 'rgba(255,255,255,.04)' }, horzLines: { color: 'rgba(255,255,255,.04)' } },
    crosshair: { mode: 0 }, rightPriceScale: { borderColor: '#3a3020' }, timeScale: { borderColor: '#3a3020', timeVisible: true, secondsVisible: true, rightOffset: 8, tickMarkFormatter: (t, k) => (k < 3 ? fT.format(t * 1000).split(/\s+(?=\d+:)/)[0] : (k === 4 ? fS.format(t * 1000) : fS.format(t * 1000).slice(0, -3))) },
    localization: { timeFormatter: t => fT.format(t * 1000) + ':' + String(Math.floor(t) % 60).padStart(2, '0') } });
  const cs = chart.addSeries(LW.CandlestickSeries, { upColor: '#089981', downColor: '#f23645', wickUpColor: '#089981', wickDownColor: '#f23645', borderVisible: false });
  const ln = chart.addSeries(LW.LineSeries, { color: '#f5b942', lineWidth: 2, title: 'VWAP', lastValueVisible: true, priceLineVisible: false, crosshairMarkerVisible: false });
  const marks = LW.createSeriesMarkers(cs, []);
  const tf = () => (TFS[VW.cfg().tf] ? VW.cfg().tf : '1m'), sec = () => TFS[tf()];
  // value of the 1-minute session VWAP at a bar of any timeframe
  function lineData() {
    const out = []; let k = 0, s = null;
    for (const b of bars) {
      const at = b.time + sec(); if (vw.length && b.time < vw[0][0]) continue; while (k + 1 < vw.length && vw[k + 1][0] + 60 <= at) k++;
      if (!vw.length || vw[k][0] > at) continue;
      const ses = VW.byHour(b.time).s; out.push({ time: b.time, value: vw[k][1], ...(s !== null && ses !== s ? { color: 'transparent' } : {}) }); s = ses;      // no line across the session restart
    }
    return out;
  }
  function paintMarks() {
    if (!bars.length || !log) return;
    const c = VW.cfg(), a = bars[0].time, z = bars[bars.length - 1].time + sec();
    marks.setMarkers(log.events.filter(e => e.age >= c.min && e.t >= a && e.t < z).map(e => { const t = (e.s && e.s.at) || e.t; let i = bars.findIndex(b => b.time > t); i = (i < 0 ? bars.length : i) - 1;
      return { time: bars[Math.max(0, i)].time, position: e.side > 0 ? 'belowBar' : 'aboveBar', color: '#f5b942', shape: 'circle', text: VW.dur(e.age) }; }).sort((x, y) => x.time - y.time));
  }
  async function loadBars(end) {
    const my = ++tok, q = new URLSearchParams({ symbol: SYMBOL, tf: tf(), limit: '1000' }); if (end) q.set('end', String(Math.floor(end * 1000)));
    const r = await fetch('api/candles?' + q); if (!r.ok) throw new Error('sviečky ' + r.status);
    const j = await r.json(); if (my !== tok) return;
    focusT = end || null;
    bars = j.bars.map(b => ({ time: b[0], open: b[1], high: b[2], low: b[3], close: b[4] }));
    if (end) {                                                        // an older touch: its own VWAP comes from the minutes around it
      const m = await (await fetch(`api/candles?symbol=${SYMBOL}&tf=1m&limit=3000&end=${Math.floor(end * 1000)}`)).json(); if (my !== tok) return;
      vw = VW.build(m.bars.map(b => ({ t: b[0], o: b[1], h: b[2], l: b[3], c: b[4], v: b[5] }))).vw;
    } else liveVw();
    cs.setData(bars); ln.setData(lineData()); paintMarks(); chart.timeScale().applyOptions({ secondsVisible: sec() < 60 });
    if (!end) { chart.timeScale().setVisibleLogicalRange({ from: bars.length - 180, to: bars.length + 8 }); }
  }
  function liveVw() { const st = feed && feed.state; if (st) vw = st.vw.map(([t, v]) => [t, v + st.off]); }
  function onTrade(T, p) {
    if (focusT || !bars.length) { dirty = true; return; }
    const t = Math.floor(T / sec()) * sec(), b = bars[bars.length - 1];
    if (t === b.time) { b.high = Math.max(b.high, p); b.low = Math.min(b.low, p); b.close = p; } else if (t > b.time) bars.push({ time: t, open: p, high: p, low: p, close: p }); else return;
    dirty = true;
  }

  // ---- cards ----
  function paintNow() {
    const st = feed && feed.state, c = VW.cfg(), el = $('#vwNow'); if (!st) { el.innerHTML = '<h4>🧲 VWAP</h4><span class="muted">načítavam…</span>'; return; }
    $('#vwPx').textContent = n2(st.price);
    const ready = !st.early && st.age >= c.min, near = ready && Math.abs(st.dist) < st.atr * 1.5, justHit = hit && Date.now() / 1000 - hit.t < 900;
    el.className = 'vw-card' + (st.open ? (justHit ? ' hit' : near ? ' near' : ready ? ' ready' : '') : '');
    const msg = !st.open ? 'Trh je zatvorený.' : justHit ? `<b>DOTYK o ${fS.format(hit.t * 1000)}</b> – ${VW.text(hit)}. Čakaj väčší pohyb, smer nie je istý.` : st.early ? 'Prvá hodina seansy – VWAP je ešte pri cene, alarm sa nepočíta.'
      : near ? '<b>Cena je tesne pri VWAP</b> – dotyk môže prísť každú chvíľu.' : ready ? 'Pripravené: ďalší dotyk spustí alarm.' : `Alarm bude pripravený o ${VW.dur(Math.max(1, Math.ceil(c.min - st.age)))}.`;
    el.innerHTML = `<h4>🧲 VWAP ${n2(st.lv)}</h4><div class="vw-big">${VW.dur(Math.max(0, st.age))} <small>bez dotyku</small></div><div class="vw-bar"><i style="width:${Math.min(100, 100 * st.age / c.min)}%"></i></div>
      <div>Cena je <b>$${n2(Math.abs(st.dist))}</b> ${st.dist >= 0 ? 'nad' : 'pod'} VWAP</div><div class="vw-verdict">${msg}</div>`;
  }
  function paintPress() {
    if (!feed) return;
    $('#vwPress').innerHTML = '<h4>⚖ Tlak <small>kto práve obchoduje agresívnejšie</small></h4>' + [[10, '10 s'], [60, '1 min'], [180, '3 min']].map(([s, n]) => {
      const p = feed.pressure(s), b = p.share === null ? null : Math.round(p.share * 100);
      return `<div class="vw-pr"><span class="muted">${n}</span><div title="${p.have < s * .95 ? `zatiaľ len ${Math.round(p.have)} s dát` : ''}">${b === null ? '<span class="muted" style="width:100%">žiadne obchody</span>' : `<span class="b" style="width:${b}%">${b > 14 ? b + ' %' : ''}</span><span class="s" style="width:${100 - b}%">${b < 86 ? 100 - b + ' %' : ''}</span>`}</div></div>`; }).join('') + '<small class="muted">zelená = kupujúci · červená = predávajúci</small>';
  }
  function paintAlarm() {
    const c = VW.cfg(), el = $('#vwAlarm'), perm = 'Notification' in window ? Notification.permission : 'denied';
    el.innerHTML = `<h4>🔔 Alarm <small>${framed ? 'zvoní aj keď si na grafoch' : 'zvoní, kým je Chamel alebo táto stránka otvorená'}</small></h4><label><input type="checkbox" data-k="on" ${c.on ? 'checked' : ''}> Zapnutý</label>
      <div class="muted">Keď sa cena VWAP nedotkla aspoň:</div><div class="vw-chips">${[30, 60, 90, 120, 180].map(m => `<span data-min="${m}" class="${c.min === m ? 'on' : ''}">${VW.dur(m)}</span>`).join('')}</div>
      <label><input type="checkbox" data-k="sound" ${c.sound ? 'checked' : ''}> Zvuk</label><label><input type="checkbox" data-k="notify" ${c.notify ? 'checked' : ''}> Oznámenie Windows${c.notify && perm === 'denied' ? ' <small class="muted">(v prehliadači zakázané)</small>' : ''}</label>
      <label><input type="checkbox" data-k="mark" ${c.mark ? 'checked' : ''}> Značka v grafoch (do 15m)</label><button class="btn sm" data-test style="margin-top:6px">▶ Vyskúšať alarm</button>`;
    $$('[data-k]', el).forEach(x => x.onchange = () => { VW.set({ [x.dataset.k]: x.checked }); if (x.dataset.k === 'notify' && x.checked) ask(); paintAlarm(); });
    $$('[data-min]', el).forEach(x => x.onclick = () => { VW.set({ min: +x.dataset.min }); paintAll(); });
    $('[data-test]', el).onclick = async () => { await ask(); ring({ t: 0, age: 135, side: 1, buy: .42 }, true); };
  }
  const ask = async () => { try { if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission(); } catch (e) {} };
  let audio = null;
  function ring(x, test) {
    const c = VW.cfg(), t = (test ? 'Skúška: ' : '') + VW.text(x); toast('🧲 ' + t, 8000);
    if (c.sound) try { audio = audio || new AudioContext(); audio.resume(); [0, .16].forEach((d, i) => { const o = audio.createOscillator(), g = audio.createGain(), n = audio.currentTime + d; o.frequency.value = 660 + i * 220; g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(.15, n + .02); g.gain.exponentialRampToValueAtTime(.0001, n + .14); o.connect(g).connect(audio.destination); o.start(n); o.stop(n + .15); }); } catch (e) {}
    if (c.notify) try { if (Notification.permission === 'granted') new Notification('🧲 XAU/USD – dotyk VWAP', { body: t }); } catch (e) {}
  }
  // ---- statistics: win rate of a rule with its 95 % margin, against what the spread needs ----
  const rate = list => { const n = list.length, p = n ? list.reduce((a, b) => a + b, 0) / n : 0; return { n, p: 100 * p, e: n ? 196 * Math.sqrt(.25 / n) : 0 }; };
  const rule = (E, dir) => rate(E.filter(e => e.up >= 0 && dir(e)).map(e => (e.up === .5 ? .5 : +((e.up === 1) === (dir(e) > 0)))));
  function paintStats() {
    const el = $('#vwStats'); if (!log || !log.ready) { el.innerHTML = '<h4>📊 Čo bolo potom</h4><span class="muted">Server prvýkrát počíta posledných 90 dní – asi 2 minúty.</span>'; return; }
    const c = VW.cfg(), E = log.events.filter(e => e.age >= c.min), rel = E.filter(e => e.rel).map(e => e.rel), m = rel.reduce((a, b) => a + b, 0) / (rel.length || 1), er = rel.length ? 1.96 * Math.sqrt(rel.reduce((a, b) => a + (b - m) ** 2, 0)) / rel.length : 0;
    const need = 100 * (log.r + log.cost) / (2 * log.r), L = E.filter(e => e.t >= log.live);
    const R = [['Odraz od VWAP', rule(E, e => e.side)], ['S tlakom (3 min)', rule(E, e => (e.buy === null ? 0 : e.buy - .5))], ['S trendom 1h', rule(E, e => e.tr)]], good = R.filter(([, x]) => x.n >= 30 && x.p - x.e > need);
    const move = m - er > 1 ? `pohyb je potom asi o <b>${Math.round(100 * (m - 1))} %</b> väčší ako bežne` : 'väčší pohyb sa zatiaľ <b>nepotvrdil</b>';
    el.innerHTML = `<h4>📊 Čo bolo potom <small>${E.length} dotykov po ${VW.dur(c.min)}+ od ${new Date(log.from * 1000).toLocaleDateString('sk-SK')}</small></h4>
      <table class="vw-t"><tr><th>Smer podľa</th><th title="koľkokrát prišlo $${log.r} v smere skôr ako $${log.r} proti">trafené</th><th>odchýlka</th></tr>${R.map(([n, x]) => `<tr><td>${n}</td><td>${x.n ? x.p.toFixed(0) + ' %' : '–'}</td><td class="muted">± ${x.e.toFixed(0)} %</td></tr>`).join('')}
      <tr><td class="muted">Treba na pokrytie spreadu</td><td><b>${need.toFixed(0)} %</b></td><td></td></tr><tr><td>Pohyb za 15 min</td><td>${rel.length ? m.toFixed(2) + '×' : '–'}</td><td class="muted">± ${er.toFixed(2)}</td></tr></table>
      <div class="vw-verdict">Po dotyku ${move}. ${good.length ? `Smer: <b>${good.map(x => x[0]).join(', ')}</b> je zatiaľ nad hranicou – over na živých dotykoch.` : 'Smer: <b>žiadne pravidlo zatiaľ spoľahlivo neprekonáva spread</b> – ber to ako upozornenie na pohyb, nie ako vstup.'}<br><small class="muted">Cieľ aj stop $${log.r}, spread $${log.cost}. Živo zapísaných: ${L.length}.</small></div>`;
  }
  function paintLog() {
    const el = $('#vwLog'), old = $('.vw-scroll', el), sc = old ? old.scrollTop : 0; if (!log) return;
    const E = log.events.filter(e => e.age >= VW.cfg().min).slice(-150).reverse();
    el.innerHTML = `<h4>📓 Denník dotykov <small>klik = ukázať v grafe</small></h4><div class="vw-scroll"><table class="vw-t"><tr><th>Čas</th><th>bez dotyku</th><th title="podiel kupujúcich 3 min pred dotykom">kupujúci</th><th title="zmena ceny 5 s / 60 s po dotyku (len živé dotyky)">5 s / 60 s</th><th title="pohyb za 15 minút oproti bežnému">pohyb</th><th title="kam prišlo $${log.r} skôr">$${log.r}</th></tr>
      ${E.map(e => `<tr data-t="${e.t}"><td>${e.t >= log.live ? '<b class="lv" title="zapísané naživo">●</b> ' : ''}${fT.format(((e.s && e.s.at) || e.t) * 1000)}</td><td>${VW.dur(e.age)}</td><td>${e.buy == null ? '–' : Math.round(e.buy * 100) + ' %'}</td><td>${e.s ? `${sg(e.s.mv['5'], 1)} / ${sg(e.s.mv['60'], 1)}` : '–'}</td><td>${e.rel ? e.rel.toFixed(1) + '×' : '…'}</td><td class="${e.up === 1 ? 'up' : e.up === 0 ? 'dn' : ''}">${e.up === 1 ? '▲' : e.up === 0 ? '▼' : e.up === undefined ? '…' : '–'}${e.up >= 0 && e.min != null ? ` ${e.min} min` : ''}</td></tr>`).join('')}</table>${E.length ? '' : '<div class="muted" style="padding:6px">Zatiaľ nič.</div>'}</div>`;
    const box = $('.vw-scroll', el); box.scrollTop = sc;
    $$('[data-t]', el).forEach(r => r.onclick = () => show(+r.dataset.t));
  }
  async function show(t) {
    try { const s = sec(), recent = s < 60 && Date.now() / 1000 - t > 20 * 3600; if (recent) { VW.set({ tf: '1m' }); paintTfs(); }      // second bars exist only for the last day
      await loadBars(t + sec() * 120); const i = bars.findIndex(b => b.time >= t); if (i >= 0) chart.timeScale().setVisibleLogicalRange({ from: i - 80, to: i + 60 }); paintTfs(); } catch (e) { toast('Graf sa nepodarilo načítať: ' + e.message); }
  }
  function paintTfs() {
    $('#vwTfs').innerHTML = Object.keys(TFS).map(k => `<span data-tf="${k}" class="${k === tf() ? 'on' : ''}">${k}</span>`).join('') + (focusT ? '<span data-now class="on">↩ Späť na teraz</span>' : '');
    $$('[data-tf]').forEach(x => x.onclick = () => { VW.set({ tf: x.dataset.tf }); reload(); }); const b = $('[data-now]'); if (b) b.onclick = () => reload();
  }
  const reload = () => loadBars().then(paintTfs).catch(e => toast('Graf sa nepodarilo načítať: ' + e.message));
  async function pullLog() { try { const r = await fetch('api/vwap?symbol=' + SYMBOL); if (r.ok) { log = await r.json(); paintStats(); paintLog(); paintMarks(); } } catch (e) {} }
  function paintAll() { paintAlarm(); paintNow(); paintStats(); paintLog(); paintMarks(); }

  // ---- running only while you look at it: hidden inside Chamel or in a background tab = no connection, no drawing (the alarm is in the main chart) ----
  const hidden = () => { try { const fe = window.frameElement; if (fe && (fe.hidden || (fe.parentElement && fe.parentElement.hidden))) return true; } catch (e) {} return document.hidden && (framed || !VW.cfg().on); };
  function start() {
    feed = VW.feed({ sym, onTrade, onStatus: s => { $('#vwStatus').textContent = s === 'live' ? 'naživo' : 'odpojené · skúšam znova'; $('#vwStatus').classList.toggle('live', s === 'live'); },
      onLoad: () => { if (!focusT) { liveVw(); if (bars.length) ln.setData(lineData()); } paintNow(); },
      onTouch: x => { const c = VW.cfg(); if (x.age < c.min) return; hit = x; paintNow(); if (!framed && c.on && VW.claim(x.t)) ring(x); setTimeout(pullLog, 90000); } });
    reload(); pullLog();
  }
  function stop() { if (feed) feed.stop(); feed = null; $('#vwStatus').textContent = 'spí'; $('#vwStatus').classList.remove('live'); }
  let tick = 0, lineMin = 0;
  setInterval(() => {
    if (!sym) return; const h = hidden();
    if (h && feed) return stop(); if (!h && !feed) return start(); if (h) return;
    if (dirty && !focusT && bars.length) {
      dirty = false; if (bars.length > 1) cs.update(bars[bars.length - 2], true); cs.update(bars[bars.length - 1]);
      const st = feed.state, m = Math.floor(Date.now() / 60000); if (st && m !== lineMin) { lineMin = m; liveVw(); ln.setData(lineData()); } else if (st) ln.update({ time: bars[bars.length - 1].time, value: st.lv });
    }
    if (++tick % 2 === 0) { paintNow(); paintPress(); } if (tick % (log && log.ready ? 240 : 40) === 0) pullLog();
  }, 250);
  window.addEventListener('storage', e => { if (e.key === VW.KEY) paintAll(); });
  if (framed) $('.vw-logo').addEventListener('click', e => { try { if (parent.NX_page) { e.preventDefault(); parent.NX_page(null); } } catch (er) {} });
  (async () => {
    paintTfs(); paintAll();
    try { const m = await (await fetch('api/meta')).json(); sym = m.symbols.find(s => s.id === SYMBOL); } catch (e) { $('#vwStatus').textContent = 'server neodpovedá'; }
  })();
})();
