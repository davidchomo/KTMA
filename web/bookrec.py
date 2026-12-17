"""Order book recorder for the heat map (v87). Binance gives only the book of this moment, no history, so a background thread
takes the 1000 nearest levels of each side every EVERY seconds (about ±15 $ for gold) and keeps, per minute, the average size waiting in
every STEP of price. Own small SQLite file (data/web_book.sqlite), KEEP days. NX_BOOK=0 turns the recorder off."""
from __future__ import annotations

import json
import math
import sqlite3
import threading
import time
from pathlib import Path

import requests

EVERY, STEP, KEEP = 10, 0.25, 30
MAX_ROWS = 4000          # minutes read per request; longer ranges take every k-th minute


def bins(book: dict, step: float = STEP) -> dict[int, float]:
    """{price bin: size} of one snapshot; the bin holds prices [bin * step, (bin + 1) * step)."""
    out: dict[int, float] = {}
    for p, q in [*book["bids"], *book["asks"]]:
        k = math.floor(float(p) / step + 1e-9)
        out[k] = out.get(k, 0.0) + float(q)
    return out


def pack(total: dict[int, float], n: int) -> tuple[int, list[float]]:
    lo, hi = min(total), max(total)
    return lo, [round(total.get(k, 0.0) / n, 1) for k in range(lo, hi + 1)]


class BookLog:
    def __init__(self, path: Path, tickers: list[str]):
        self.path, self.tickers, self.lock = Path(path), tickers, threading.Lock()
        self.cur: dict[str, dict] = {}       # ticker -> {"t": minute, "sum": {bin: size}, "n": snapshots, "last": (base, values)}

    def db(self) -> sqlite3.Connection:
        c = sqlite3.connect(self.path, timeout=20)
        c.execute("CREATE TABLE IF NOT EXISTS book (ticker TEXT, t INTEGER, base INTEGER, q TEXT, PRIMARY KEY (ticker, t)) WITHOUT ROWID")
        return c

    def add(self, ticker: str, now: float, snap: dict[int, float]) -> None:
        if not snap:
            return
        m = int(now) // 60 * 60
        with self.lock:
            c = self.cur.get(ticker)
            done = c if c and c["t"] != m else None
            if c is None or done:
                c = self.cur[ticker] = {"t": m, "sum": {}, "n": 0}
            for k, q in snap.items():
                c["sum"][k] = c["sum"].get(k, 0.0) + q
            c["n"] += 1
            c["last"] = pack(snap, 1)
        if done:
            base, q = pack(done["sum"], done["n"])
            db = self.db()
            with db:
                db.execute("INSERT OR REPLACE INTO book VALUES (?,?,?,?)", (ticker, done["t"], base, json.dumps(q, separators=(",", ":"))))
                if m % 3600 == 0:
                    db.execute("DELETE FROM book WHERE t < ?", (m - KEEP * 86400,))
            db.close()

    def loop(self) -> None:
        s = requests.Session()
        while True:
            t0 = time.time()
            for ticker in self.tickers:
                try:
                    r = s.get("https://fapi.binance.com/fapi/v1/depth", params={"symbol": ticker, "limit": 1000}, timeout=8)
                    if r.status_code in (418, 429):      # the exchange asks for a break
                        time.sleep(120)
                        continue
                    r.raise_for_status()
                    self.add(ticker, time.time(), bins(r.json()))
                except Exception:
                    time.sleep(20)
            time.sleep(max(1.0, EVERY - (time.time() - t0)))

    def start(self) -> None:
        threading.Thread(target=self.loop, daemon=True).start()

    def read(self, ticker: str, t0: int, t1: int, sec: int, step: float) -> dict:
        """Columns [time, first bin, sizes] of `sec` seconds; a bin is `step` of price, its size the biggest minute average."""
        f, sec = max(1, round(step / STEP)), max(60, sec)
        db = self.db()
        first = db.execute("SELECT MIN(t) FROM book WHERE ticker=?", (ticker,)).fetchone()[0]
        n = db.execute("SELECT COUNT(*) FROM book WHERE ticker=? AND t>=? AND t<=?", (ticker, t0, t1)).fetchone()[0]
        k = max(1, math.ceil(n / MAX_ROWS))
        rows = [(t, b, json.loads(q)) for t, b, q in
                db.execute("SELECT t, base, q FROM book WHERE ticker=? AND t>=? AND t<=? AND (t/60)%?=0 ORDER BY t", (ticker, t0, t1, k))]
        db.close()
        now = None
        with self.lock:
            c = self.cur.get(ticker)
            if c:
                first = first or c["t"]
                now = c["last"]
                if t0 <= c["t"] <= t1:
                    rows.append((c["t"], *pack(c["sum"], c["n"])))
        cols: dict[int, dict[int, float]] = {}
        for t, base, q in rows:
            col = cols.setdefault(t // sec * sec, {})
            for b, v in self._coarse(base, q, f).items():
                if v > col.get(b, -1):
                    col[b] = v
        return {"first": first, "step": f * STEP, "cols": [[t, *pack(c, 1)] for t, c in sorted(cols.items()) if c],
                "now": list(pack(self._coarse(*now, f), 1)) if now else None}

    @staticmethod
    def _coarse(base: int, q: list[float], f: int) -> dict[int, float]:
        out: dict[int, float] = {}
        for i, v in enumerate(q):
            b = (base + i) // f
            out[b] = out.get(b, 0.0) + v
        return out
