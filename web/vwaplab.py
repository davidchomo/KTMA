"""VWAP Lab: logs every touch of a session VWAP that price had left alone for a while, and what price did next.

Same VWAP as on the chart: hlc3 × volume from 18:00 New York (gold session), off-hours bars dropped. A background thread
fills the last 90 days once and then follows the market. Prices are raw Binance futures prices (the page adds the spot
offset). Second bars (b2 records 24 h of them) give what happened in the first seconds after a live touch.
"""

from __future__ import annotations

import json
import threading
import time
from pathlib import Path

import pandas as pd

SYMS = {"XAUUSD": {"r": 2.0, "cost": 0.25}}   # r = target and stop in dollars ("20 pips" on gold), cost = spread
DAYS = 90
MIN_AGE = 30          # minutes untouched: shorter ones are only counted as "choppy"
SKIP = 60             # the first hour of a session: VWAP still sits on the price
AHEAD = 15            # minutes after the touch that are measured
HOLD = 240            # minutes to wait for +r or -r
MIN = 60_000


def sessions(ms: list[int]) -> list[int]:
    """Day number of the gold session (starts 18:00 New York)."""
    ny = pd.to_datetime(pd.Series(ms), unit="ms", utc=True).dt.tz_convert("America/New_York").dt.tz_localize(None)
    return ((ny + pd.Timedelta(hours=6)).astype("datetime64[s]").astype("int64") // 86400).tolist()


def first_hit(rows: list, start: int, entry: float, r: float, until_ms: int):
    """1 = +r came first, 0 = -r came first, 0.5 = both in one bar, None = neither yet; and the bar's time."""
    for b in rows[start:]:
        if b[0] > until_ms:
            break
        up, dn = b[2] >= entry + r, b[3] <= entry - r
        if up or dn:
            return (0.5 if up and dn else 1 if up else 0), b[0]
    return None, None


def analyse(rows: list[list], r: float, norm: dict | None = None) -> dict:
    """rows = closed 1m bars [ms, o, h, l, c, volume, buy volume] without off-hours, oldest first, starting at a session start."""
    n, sess = len(rows), sessions([b[0] for b in rows])
    vw, atr, a = [0.0] * n, [0.0] * n, None
    pv = v = 0.0
    for i, (t, o, h, l, c, q, *_rest) in enumerate(rows):
        if i == 0 or sess[i] != sess[i - 1]:
            pv = v = 0.0
        pv += (h + l + c) / 3 * q
        v += q
        vw[i] = pv / v if v else c
        tr = h - l if i == 0 else max(h - l, abs(h - rows[i - 1][4]), abs(l - rows[i - 1][4]))
        a = tr if a is None else a + (tr - a) / 60
        atr[i] = a or 1e-9

    def move(i: int) -> float:
        w = rows[i + 1:i + 1 + AHEAD]
        return (max(b[2] for b in w) - min(b[3] for b in w)) / atr[i]

    if norm is None:                                   # the normal 15-minute range for every hour of the day
        by: dict = {}
        for i in range(200, n - AHEAD - 1, 3):
            by.setdefault(str(rows[i][0] // 3_600_000 % 24), []).append(move(i))
        norm = {h: sum(x) / len(x) for h, x in by.items()}
    events, choppy = [], []
    s0 = last = rows[0][0] if rows else 0
    ext = 0.0
    for i in range(1, n):
        t = rows[i][0]
        if sess[i] != sess[i - 1]:
            s0 = last = t
            ext = 0.0
        if t - s0 < SKIP * MIN:
            last, ext = t, 0.0
            continue
        lv, prev = vw[i - 1], rows[i - 1][4]
        lo, hi = min(rows[i][3], prev), max(rows[i][2], prev)
        if not lo <= lv <= hi:
            ext = max(ext, abs(rows[i][4] - lv) / atr[i])
            continue
        age, far = (t - last) // MIN, ext
        last, ext = t, 0.0
        nm, done = norm.get(str(t // 3_600_000 % 24)), i + AHEAD < n
        if age < 15:
            if age > 1 and done and nm:
                choppy.append(move(i) / nm)
            continue
        if age < MIN_AGE:
            continue
        w = rows[max(0, i - 2):i + 1]
        vol = sum(b[5] for b in w)
        e = {"t": t // 1000, "age": age, "far": round(far, 1), "side": 1 if prev > lv else -1, "lv": round(lv, 3), "atr": round(atr[i - 1], 3),
             "buy": round(sum(b[6] for b in w) / vol, 3) if vol else None,
             "tr": (lambda d: 1 if d > 0 else -1 if d < 0 else 0)(rows[i][4] - rows[max(0, i - 60)][4])}
        if done and nm:
            e["rel"] = round(move(i) / nm, 2)
        if i + 1 < n:
            up, at = first_hit(rows, i + 1, rows[i + 1][1], r, rows[i + 1][0] + HOLD * MIN)
            if up is not None:
                e["up"], e["min"] = up, (at - t) // MIN
            elif rows[-1][0] > rows[i + 1][0] + HOLD * MIN:
                e["up"] = -1                                  # neither side within the time
        events.append(e)
    return {"events": events, "norm": norm, "choppy": {"n": len(choppy), "rel": round(sum(choppy) / len(choppy), 3) if choppy else None}}


def seconds_after(sec: list[list], e: dict, r: float) -> dict | None:
    """From 1s bars: the second of the touch, the move after 5 / 15 / 60 / 300 s and which of +r / -r came first."""
    t0, lv, prev = e["t"] * 1000, e["lv"], None
    for k, b in enumerate(sec):
        if b[0] >= t0 + MIN:
            return None
        if b[0] >= t0 and min(b[3], b[3] if prev is None else prev) <= lv <= max(b[2], b[2] if prev is None else prev):
            at, px, mv = b[0], b[4], {}
            rest = sec[k + 1:]
            if not rest or rest[-1][0] < at + 300_000:
                return None
            for s in (5, 15, 60, 300):
                c = px
                for x in rest:
                    if x[0] > at + s * 1000:
                        break
                    c = x[4]
                mv[str(s)] = round(c - px, 3)
            up, hit = first_hit(rest, 0, px, r, at + AHEAD * MIN)
            return {"at": at // 1000, "mv": mv, "up": up, "sec": (hit - at) // 1000 if hit else None}
        prev = b[4]
    return None


class VwapLog:
    """One thread per symbol. klines(symbol, end_ms, limit) → closed and forming 1m bars in market hours; seconds(symbol, end_ms, limit) → 1s bars."""

    def __init__(self, folder: Path, klines, seconds):
        self.folder, self.klines, self.seconds = folder, klines, seconds
        self.data: dict = {}
        self.lock = threading.Lock()

    def start(self) -> None:
        for s in SYMS:
            threading.Thread(target=self._loop, args=(s,), daemon=True).start()

    def get(self, symbol: str) -> dict:
        with self.lock:
            d = self.data.get(symbol)
            return {**SYMS[symbol], "ready": bool(d), **(json.loads(json.dumps(d)) if d else {"events": []})}

    def _file(self, s: str) -> Path:
        return self.folder / f"web_vwap_{s}.json"

    def _save(self, s: str) -> None:
        with self.lock:
            text = json.dumps(self.data[s], separators=(",", ":"))
        tmp = self._file(s).with_suffix(".tmp")
        tmp.write_text(text, encoding="utf-8")
        tmp.replace(self._file(s))

    def _history(self, s: str, days: int) -> list[list]:
        start, end, out = int(time.time() * 1000) - days * 86_400_000, None, []
        while True:
            page = self.klines(s, end, 1500)
            if not page["raw"]:
                break
            out = page["rows"] + out
            end = page["raw"] - 1
            if end < start:
                break
            time.sleep(1.2)                                    # 10 weight a page: far below Binance's limit
        return self._whole(self._closed(out))

    @staticmethod
    def _closed(rows: list[list]) -> list[list]:
        now = time.time() * 1000
        return [b for b in rows if b[0] + MIN <= now]

    @staticmethod
    def _whole(rows: list[list]) -> list[list]:
        """Cut the first, incomplete session."""
        if not rows:
            return rows
        ss = sessions([b[0] for b in rows])
        return next((rows[i:] for i in range(1, len(rows)) if ss[i] != ss[0]), [])

    def _merge(self, s: str, res: dict) -> bool:
        """New touches are added; a known one keeps what was measured first and only gets the missing results."""
        changed = False
        with self.lock:
            d = self.data[s]
            known = {e["t"]: e for e in d["events"]}
            for e in res["events"]:
                k = known.get(e["t"])
                if k is None:
                    d["events"].append(e)
                    changed = True
                    continue
                for f, v in e.items():
                    if f not in k:
                        k[f] = v
                        changed = True
            d["events"].sort(key=lambda e: e["t"])
        return changed

    def _loop(self, s: str) -> None:
        r, rows = SYMS[s]["r"], []
        while True:
            try:
                if s not in self.data and self._file(s).exists():
                    self.data[s] = json.loads(self._file(s).read_text(encoding="utf-8"))
                d = self.data.get(s)
                if d is None or (not rows and time.time() - d["to"] > 2 * 86400):
                    hist = self._history(s, DAYS)
                    res = analyse(hist, r)
                    if d is None:
                        with self.lock:
                            self.data[s] = {**res, "from": hist[0][0] // 1000, "live": int(time.time()), "to": hist[-1][0] // 1000}
                    else:
                        self._merge(s, res)
                    rows = hist[-4000:]
                if not rows:
                    rows = self._history(s, 4)
                new = self._closed(self.klines(s, None, 1500 if time.time() * 1000 - rows[-1][0] > 90 * MIN else 100)["rows"])
                new = [b for b in new if b[0] > rows[-1][0]]
                if new:
                    rows = self._whole(rows + new) if len(rows) > 6000 else rows + new
                    if len(rows) > 6000:
                        rows = self._whole(rows[-5000:])
                    res = analyse(rows, r, self.data[s]["norm"])
                    changed = self._merge(s, res)
                    with self.lock:
                        self.data[s]["to"] = rows[-1][0] // 1000
                    changed |= self._seconds(s, r)
                    if changed or time.time() % 600 < 25:
                        self._save(s)
                time.sleep(20)
            except Exception as e:
                print(f"vwap log {s}: {type(e).__name__}: {e}", flush=True)
                time.sleep(120)

    def _seconds(self, s: str, r: float) -> bool:
        changed, now = False, time.time()
        with self.lock:
            todo = [e for e in self.data[s]["events"][-30:] if "s" not in e and (AHEAD + 2) * 60 < now - e["t"] < 20 * 3600]
        for e in todo:
            got = seconds_after(self.seconds(s, (e["t"] + (AHEAD + 1) * 60) * 1000, (AHEAD + 1) * 60 + 30), e, r)
            with self.lock:
                e["s"] = got
            changed = True
        return changed
