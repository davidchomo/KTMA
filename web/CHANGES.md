# Chamel – what changed (plain language, newest first)

One entry per version; keep it short and non-technical. The version's commit is the way back ("go back to version N").

## Version 109 – 17 December 2026
- Price scale: the numbers are in the middle and the scale takes less room, most of all with „Iba celé čísla“.
- Drag the edge of the price scale to make it wider or narrower; double click = automatic width. Numbers that do not fit are squeezed.
- Right click on the price scale: new „Veľkosť čísel“ and „Šírka mierky“. 🔁 copies them to all charts. (The line beside the scale could already be hidden there: „Čiara vedľa mierky“.)
- A hidden line (beside the price scale, or on top of the MACD) stays invisible, but you can still grab it and drag.
- Fixed: 🔁 in the price scale, time and live price menus copied the look but did not say so.

## Version 108 – 17 December 2026 (commit c774c90)
- 🧲 VWAP Lab page is removed. The gold VWAP alarm stays: 🧩 Algoritmy → VWAP alarm. An old link opens the main chart.
- ◆ menu (📱 Mobil view): the mouse wheel over the icons makes them bigger or smaller (50–250 %), and they line up again by themselves. Right click on an icon → original size.
- 🎲 Click on a candle: the percentage stays only when one side is above 70 %. Otherwise it disappears by itself after 5 seconds.

## Version 107 – 17 December 2026 (commit 75b4daf)
- New in 🧩 Algoritmy: 🕯 Sviečkové signály. It finds 22 candle types (hammer, engulfing, morning star…) on closed candles and marks them B (buy, green, under the candle) or S (sell, red, above it). A click on the mark says what it is, whether it is a buy or a sell, what happened after it and how often this type worked on this chart. Types, strength, trend filter, names and size are in its settings.

## Version 106 – 17 December 2026 (commit 6604762)
- MACD (and every indicator placed inside the chart): settings → Štýl → „Čiara na hornom okraji“ removes the thin line along its top edge. The height is then changed with the slider above it (now 10–90 % in steps of 1).

## Version 105 – 17 December 2026 (commit b2b124d)
- 🌱 NOL (Overgrown Lab) is removed: the page with all timeframes of one market, trend table, list of moves and scalp plan. An old link opens the main chart.
- 🎲 With several charts open the numbers come about twice as fast, and when the server does not answer, the box tries again by itself.
- 🧪 Chamel Lab is removed: the page and every button to it. An old link to it opens the main chart. Its stored moves stay on the server, because 🎲 long / short and Electricals use them.
- 🎲 Long / short now looks at the newest candles of all markets by itself, so it keeps learning without the Lab.
- Electricals: opening an old move shows it in the main chart.

## Version 104 – 17 December 2026 (commit ee5ebef)
- 🎲 Long / short on a past candle: with the box on, a left click on a candle shows the percentage of that moment (only from what was known when the candle closed) and where the price really went first. From 63 % also ✓ / ✗. Click the candle or its label again to remove it; all at once: right click on the box → 🧹.

## Version 103 – 17 December 2026 (commit 70983b1)
- 🎲 Long / short box: from 63 % the direction is highlighted, green for up and red for down. Below 63 % both numbers stay plain.
- Fixed: after changing the market and the timeframe quickly, the chart could show candles of the wrong timeframe (and the long / short box did not appear).

## Version 102 – 17 December 2026 (commit 2677ed4)
- 🎲 Long / short box is simple now: only ▲ and ▼ with their percentages. No „bez výhody“, no colours, no bar. Entry, stop, target and the success rate are in the details (click the box).

## Version 101 – 17 December 2026 (commit e5b4316)
- 🎛 Prehľad funkcií has a second switch for each function: „Všetky grafy“. One click turns it on or off in every chart of the open workspace; the number (e.g. 2/4) says in how many charts it is on. Only on / off changes, each chart keeps its own settings. Indicators that are only in another chart are listed too.

## Version 100 – 17 December 2026 (commit e9ed2ad)
- 🎲 Long / short probability is back on every chart (🧩 Algoritmy). Fixed: on candles under 1 minute (1s, 5s, 15s, 30s) it only said „od timeframu 1m“. Now it counts there too, every 15 seconds.
- With a direction, the box also shows entry, stop and target like the Lab.

## Version 99 – 17 December 2026 (commit d35facd, taken back in 100)
- 🎲 Long / short probability is gone from the normal charts and stays only in the Chamel Lab: the panel on the right as before, and the small box can be switched on in the Lab chart (🧩 Algoritmy). The Lab keeps its chart settings.

## Version 98 – 17 December 2026 (commit 2243d8c)
- New algorithm 🎲 Long / short pravdepodobnosť (🧩 Algoritmy, every chart on its own, off by default). A small box on the chart shows how many of the 25 most similar past moves went up and down. New number with every closed candle, the running candle every 15 seconds. It counts in the background, so the charts stay smooth.
- The box also shows how often it was right on that chart. Click = details (entry, stop, target), drag = move it, right click = settings (from which % a direction is shown, size…).
- Tested on past data of 6 markets: under 70 % it was right only about half of the time, from 70 % about 56 %. So a direction is shown from 70 %, also in the Lab (was 62 %).

## Version 97 – 17 December 2026 (commit ed58094)
- Chat / News / Board window: A− / A+ now also changes the tabs, the cross and the size buttons, and goes up to 300 % (was 180 %). The same for the other floating windows (idea, volume tape, algo).
- Chamel Lab: the chart is now the same one as the main charts – same settings, right-click menus, indicators, algorithms, drawings, tools and live candles. The Lab's own things stay on top of it: long / short probability, volume moves, touches, ranges, saved moves and similar moves. Colours are shared with the main charts, the rest of the settings is the Lab's own (it starts as a copy of the main chart).
- The Lab counts again by itself when a candle closes (at most once a minute). Button „⚙ Nastavenia grafu“ in its bar.

## Version 96 – 17 December 2026 (commit 5cceb13)
- The „Dáta“ tab is gone from the chart settings. Gold, silver and forex prices stay adjusted to the normal market price (like TradingView) and the weekend gaps of gold and silver stay left out, always as before. Number of candles: its own menu; your name: Chamel → Účet.

## Version 95 – 17 December 2026 (commit 550c911)
- Gone from the right-click menu of the chart: „Plátno a mriežka“ and „Legenda (čo sa zobrazí vľavo hore)“. Canvas and grid are still in the chart settings.
- The „Legenda“ tab is gone from the chart settings. „Symbol“ and „Zoznam indikátorov“ moved to the workspace menu (▦) → „Zobraziť pri grafoch“ and apply to all charts of the open workspace. The other legend options (timeframe, kind of chart, prices, change, indicator values) have no switch now and stay as they were set.
- The switch of the trade markers moved to the chart settings → Sviečky (bottom).

## Version 94 – 17 December 2026 (commit 51e64f6)
- Shorter right-click menu of the chart. Gone from it: add indicator, auto lines on/off, draw trend line, technicals of this symbol, show/hide tools panel, show/hide trade markers. The functions themselves stay in the toolbar and on their keys (Alt+A auto lines, Alt+T trend line, Alt+P tools panel).
- Trade markers (BUY / SELL / ✕) are now switched in the chart settings → Legenda.

## Version 93 – 17 December 2026 (commit bb48169)
- The „Panel“ tab (toolbar options) is gone from the chart settings. The options are in the right-click menu of the toolbar itself, now on small charts too.

## Version 92 – 17 December 2026 (commit 2653a16)
- All candle width changes of versions 88–91 taken back (wide slider, held price scale, locked width, body over 100 %). Charts with a locked width go back to the normal one. The timeframe label settings of version 88 stay.

## Version 91 – 17 December 2026 (commit a20cea7, taken back in 92)
- 🔒 Locked candle width (per chart): once you set „Šírka sviečky“, zooming no longer changes it. The mouse wheel zooms only the prices, Shift + wheel or dragging moves through time. Switch „Zamknúť šírku“ in the candle settings and in the candle menu; off = the wheel works as before.

## Version 90 – 17 December 2026 (commit 6bdcf8e)
- Candle width: the newest candle stays where it is on the screen. Before, the empty space on the right grew with the width and pushed the candles out of small charts.

## Version 89 – 17 December 2026 (commit 8e7140e)
- „Šírka sviečky“ (up to 300 px): wider candles, fewer of them on the screen, and the price scale on the right keeps its range (before it rescaled). Also ➖ / ➕ and the presets in the candle menu, and after a reload. When the price runs out of view the scale moves but does not zoom. Automatic again: double click on the price scale.
- „Telo“ goes up to 300 % (over 100 % the candles overlap, wicks stay on top).

## Version 88 – 17 December 2026 (commit 0d6e724)
- Timeframe + countdown label: right click = settings (visibility, size, text and background colour, frame, only timeframe / only countdown, orange last seconds, corner, hide, default, same on all charts). A picked corner is remembered; a dragged label still goes back after a reload.
- Candle width slider goes to 300 (was 200; the number box up to 600).

## Version 87 – 17 December 2026 (commit 2bad454)
- New algorithm 🔥 Heatmapa (Algoritmy). Two kinds: traded volume per price (works on old candles too) and orders waiting on the Binance exchange (gold only, recorded by our server from this version on, 30 days kept).
- Settings: how many candles, fineness, three colour sets, visibility, hide weak places, prices of the three strongest places, presets, to all charts.

## Version 86 – 17 December 2026 (commit 3065c4b)
- Order blocks: the upper, middle and lower line can each be switched off (right click on a block → Vzhľad).

## Version 85 – 17 December 2026 (commit 10c5495)
- Settings, menus and the colour picker of a small chart can be moved over the whole screen (before they were closed inside that chart). The settings window says in its title which chart it belongs to.
- Menus of charts in the lower row open upwards instead of being squeezed.

## Version 84 – 17 December 2026 (commit fb3052d)
- ⟳ Refresh button next to the tools, also for full screen (after the reload the first click brings the full screen back). A green dot on it = a newer version is ready.
- 💾 Save button next to it: save all settings under your own name (colours, background, charts, workspaces, presets, indicators, algorithms, drawings). Click a save: load all, load only colours and look, overwrite, rename, download as a file, delete. Load from a file too.
- Automatic backups (⏱): at the first start of each new version and before a save is loaded; the newest three are kept.
- Right click on the price scale: numbers, kind of scale, colour, visibility, line, hide, default, to all charts – same as the time.
- Fixed: „Predvolené“ could do nothing until the page was reloaded. Loading a save could keep old settings of the small charts.

## Version 83 – 17 December 2026 (commit 743204b)
- Right click works on every indicator: on its line, on its columns, and on the empty space of its strip (MACD, RSI… also laid over the chart), and on order blocks, ranges and pitchforks → Nastavenia. „Menu grafu…“ in that menu opens the chart menu.
- Fixed: menus opened near the bottom of the screen were squeezed to one line. Right click in the indicator list could open another indicator when some were hidden.
- Settings → Veľkosť textu: bigger text in all menus and setting windows (90–175 %), the charts stay the same.
- Price scale (right click on it, or Settings → Mierka): all numbers, only whole, only even, or only round (10, 50, 100… by the zoom). The live price keeps decimals.
- Time under the chart: the line above it is gone (can be switched on). Click or right click on the time: colour, visibility, hide, time zone in its own window.
- Settings: the time zone moved to Jazyk / Language; the Renko tab is removed.

## Version 82 – 17 December 2026 (commit ee04b72)
- Presets of workspaces: ★ in the panel with the workspaces (or right click on a workspace → Uložiť ako preset). A preset keeps the layout, symbol and timeframe of every chart, indicators, algorithms and look. Click = use on the open workspace (can be taken back), right click = small picture of the layout with timeframes, plus open as new, overwrite, rename, delete. Drawings are never stored or changed.
- The top panel can be made bigger / smaller: drag its lower edge, double click = 100 %. Also in its right-click menu.
- Fixed: opening a workspace with another symbol could leave its synced small charts on the old symbol.

## Version 81 – 17 December 2026 (commit 6c17a55)
- The symbol name in the chart (with the ◢ grip) has one size for all charts of the open workspace: drag it on any chart and the others follow live. Each workspace keeps its own size.
- Click the symbol name in a chart to change its symbol (the toolbar button stays).

## Version 80 – 17 December 2026 (commit da7c189)
- After 1 min 33 s without touching a chart, the open indicator list folds and a forgotten menu closes too (before only the tools hid and the chart went back to now). A panel you moved aside stays open.
- Algoritmy: right click (or click) on any algorithm opens its settings. Auto lines, order blocks, range and pitchfork have a button for all charts, defaults and your own presets. The VWAP alarm has its settings there too, shared by all charts.
- Order blocks: two new settings – only strong volume peaks, and hide a block after a number of tests.

## Version 79 – 17 December 2026 (commit 8f83d57)
- New button „Algoritmy“ in the tools of every chart: auto trend lines, order blocks, range and BOS, pitchfork and the VWAP alarm, each with an on / off switch; click on a row = its settings.
- New: order blocks (method of the LuxAlgo Order Block Detector, our own code): zones at volume peaks, blue ▲ in an uptrend, red ▼ in a downtrend, they disappear when price breaks them.

## Version 78 – 17 December 2026 (commit aa3792c)
- New VWAP Lab in the diamond menu (gold): live chart from 1 s to 5 m with VWAP, how long price has not touched it, buying / selling pressure for 10 s / 1 min / 3 min.
- VWAP alarm: sound, Windows notification and a mark on the charts when price touches VWAP after a long break (30 min – 3 h, you choose). It rings while you are on the normal charts too. It turns on at the first visit to the Lab.
- Log of every touch, day and night, filled with the last 90 days, with statistics of what price did next.

## Version 77 – 17 December 2026 (commit 1eda4d7)
- Diamond menu: removing an icon leaves no gap, the others close up under each other.
- Diamond menu: an icon dropped in open space stays exactly there for good; dropped back in the column it rejoins it. Dragging inside the column changes the order.

## Version 76 – 17 December 2026 (commit 2dcfa9a)
- Panels opened from the top tools can be dragged anywhere, stay open while you work, and reopen in the same spot (✕ / Esc closes, ↺ puts back).
- Workspaces can have a soft highlight colour: right click on a workspace → Zvýraznenie plochy.
- NOL and Chamel Lab open only from the diamond menu.

## Version 75 – 15 December 2026 (commit 563697e)
- State before this list was started. Older versions: see the v-numbers in CONTEXT.md.
