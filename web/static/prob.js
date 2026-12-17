// Long / short probability of a chart, counted in a Web Worker so the charts stay smooth (asked from app.js, probTick).
// The maths is the Lab's (lab-core.js): the 25 past moves most similar in all indicators vote with the way price went first (±1 ATR).
// The same vote is repeated for past candles of the chart, each time only with moves that had already finished by then –
// that is the honest track record shown next to the number.
importScripts(...['studies', 'autotl', 'struct', 'lab-core'].map(f => `${f}.js${self.location.search}`));

const K = 25, START = 400, fin = Number.isFinite;
const cols = b => ({ t: b.map(x => x[0]), o: b.map(x => x[1]), h: b.map(x => x[2]), l: b.map(x => x[3]), c: b.map(x => x[4]), v: b.map(x => x[5]), bv: b.map(x => x[6] ?? NaN) });
const getJson = async u => { const r = await fetch('../' + u); if (!r.ok) throw new Error(r.status); return r.json(); };
const recKey = r => `${r.kind}|${r.symbol}|${r.t0}|${r.dir}`;
const usable = r => r.outcome && (r.kind === 'case' || (r.outcome.done && r.outcome.hit));

// moves to learn from, per timeframe: what the Lab stored; the newest candles of all markets are scanned
// here as well (only in memory; the Lab page that used to store them is gone since v105). With START stored ones that happens
// afterwards and counts from the next candle on
let pending = 0, metaP = null; const pools = {};
function pool(tf0, sec) {
  const small = sec < 60, tf = small ? '1m' : tf0;          // seconds: nothing is stored and their history is costly to load → the 1m moves + the chart's own
  const p = pools[tf]; if (p && Date.now() - p.at < 3600e3) return p.recs;
  const recs = (async () => {
    metaP = metaP || getJson('api/meta'); const meta = await metaP; if (meta.structure) TL.configure(meta.structure);
    const [a, b] = await Promise.all([getJson(`api/lab?tf=${tf}`), getJson('api/lab?kind=case')]), m = new Map();
    for (const r of [...a, ...b]) m.set(recKey(r), r);
    const have = a.filter(usable).length, scan = async later => { for (const s of meta.symbols) try { while (later && pending) await new Promise(z => setTimeout(z, 1500)); const D = cols((await getJson(`api/candles?symbol=${s.id}&tf=${tf}&limit=3000&hours=true`)).bars); if (D.t.length < 300) continue;
        for (const r of LAB.analyse(D, { symbol: s.id, tf }, { closed: D.t.length - 1, tfSec: small ? 60 : sec }).recs) m.set(recKey(r), r); } catch (e) {} };
    if (have < START) await scan();
    else setTimeout(() => scan(true).then(() => { if (pools[tf]) pools[tf].recs = Promise.resolve([...m.values()]); }), 20000);      // never in the way of a chart that waits for its number
    return [...m.values()];
  })();
  pools[tf] = { at: Date.now(), recs }; recs.catch(() => { delete pools[tf]; metaP = null; });
  return recs;
}

// the moves as flat numbers, sorted by the time their result was known
function matrix(recs, meta) {
  const R = recs.filter(usable).sort((a, b) => a.t1 - b.t1), keys = [...new Set(R.flatMap(r => Object.keys(r.features)))].filter(k => k !== 'hour'), n = keys.length;
  const sc = keys.map(k => (meta[k] && meta[k].scale) || (k.endsWith('%') ? 100 : k.endsWith('~') ? 8 : 100)), M = new Float32Array(R.length * n);
  R.forEach((r, i) => { for (let q = 0; q < n; q++) { const v = r.features[keys[q]]; M[i * n + q] = fin(v) ? v / sc[q] : NaN; } });
  return { R, keys, sc, M, n };
}
function vote(X, f, t) {
  const x = X.keys.map((k, q) => (fin(f[k]) ? f[k] / X.sc[q] : NaN)), ds = [];
  for (let i = 0; i < X.R.length && X.R[i].t1 < t; i++) {
    let s = 0, c = 0; for (let q = 0, o = i * X.n; q < X.n; q++) { const e = x[q] - X.M[o + q]; if (e === e) { s += e * e; c++; } }
    if (c >= 10) ds.push([Math.sqrt(s / c), i]);
  }
  if (ds.length < 200) return null;                          // too little history behind that moment
  const near = ds.sort((a, b) => a[0] - b[0]).slice(0, K); let up = 0, all = 0; const mfe = [];
  for (const [, i] of near) { const r = X.R[i], w = r.kind === 'case' ? 3 : 1; all += w; if ((r.kind === 'case' ? r.dir : r.dir * r.outcome.hit) > 0) up += w; mfe.push(r.outcome.mfe || 1); }
  mfe.sort((a, b) => a - b);
  return { p: up / all, n: near.length, sim: LAB.simPct(near.reduce((s, x) => s + x[0], 0) / near.length), tp: Math.max(1, Math.min(3, mfe[mfe.length >> 1])), near };
}

const last = {};                                             // per chart market + timeframe: the moves used for the live candle
async function run(q) {
  let D = q.D; const P = await pool(q.tf, q.sec), at = q.symbol + '|' + q.tf;
  if (q.live) {                                              // the running candle only
    const X = last[at]; if (!X) return null;
    const F = LAB.build(D), v = vote(X, LAB.featuresAt(F, F.n - 1), D.t[F.n - 1]); return v && { live: v.p };
  }
  // q.after = how many of the last candles came after the clicked one (v104): they only tell how it ended, the number does not see them
  const all = D; if (q.after) D = Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.slice(0, v.length - q.after)]));
  const A = LAB.analyse(D, { symbol: q.symbol, tf: q.tf }, { closed: D.t.length, tfSec: q.sec }), end = A.end, m = new Map(P.map(r => [recKey(r), r]));
  for (const r of A.recs) { const o = m.get(recKey(r)); if (!o || (r.outcome.done && !(o.outcome || {}).done)) m.set(recKey(r), r); }
  const X = matrix([...m.values()], A.F.meta), i = end - 1, v = vote(X, LAB.featuresAt(A.F, i), D.t[i] + 1); if (q.after === undefined) last[at] = X;
  if (!v) return { few: X.R.length };
  if (q.after !== undefined) {
    const a = A.F.atr[i], c = D.c[i]; let w = 0, bars = 0;
    for (let k = i + 1; k < all.t.length && k <= i + LAB.H && !w; k++) { const u = all.h[k] >= c + a, d = all.l[k] <= c - a; w = u && d ? 9 : u ? 1 : d ? -1 : 0; bars = k - i; }
    return { p: v.p, n: v.n, sim: v.sim, atr: a, price: c, t: D.t[i], w, bars, done: !!w || q.after >= LAB.H };
  }
  const rec = [], from = 220, step = Math.max(1, Math.ceil((end - LAB.H - from) / 600));
  for (let j = end - LAB.H - 1; j >= from; j -= step) {
    const g = vote(X, LAB.featuresAt(A.F, j), D.t[j]), a = A.F.atr[j], c = D.c[j]; if (!g || !(a > 0)) continue;
    let w = 0; for (let k = j + 1; k <= j + LAB.H && !w; k++) { const u = D.h[k] >= c + a, d = D.l[k] <= c - a; w = u && d ? 9 : u ? 1 : d ? -1 : 0; }   // both in one candle: order unknown, left out
    if (w === 1 || w === -1) rec.push([Math.round(100 * g.p), w]);
  }
  return { p: v.p, n: v.n, sim: v.sim, tp: v.tp, atr: A.F.atr[i], price: D.c[i], t: D.t[i], pool: X.R.length, rec,
    near: v.near.slice(0, 6).map(([d, k]) => { const r = X.R[k]; return { symbol: r.symbol, t0: r.t0, up: (r.kind === 'case' ? r.dir : r.dir * r.outcome.hit) > 0, sim: LAB.simPct(d) }; }) };
}
let chain = Promise.resolve();
onmessage = e => { const { id, q } = e.data, over = m => { pending--; postMessage(m); }; pending++; chain = chain.then(() => run(q)).then(r => over({ id, r }), x => over({ id, err: String((x && x.message) || x) })); };
