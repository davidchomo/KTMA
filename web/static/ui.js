// Small shared UI helpers: storage, escaping, dropdown menus, dialogs and the TradingView-like colour popover.

const UI = (() => {
  // v85: an extra chart is a small page inside the main one (?embed=…). Its menus, windows and the colour picker are put into a
  // layer of the MAIN page, so they can be moved over the whole screen; the code that drives them stays in the small page.
  // HW / HD = window and document where menus live, layer = that element (null on the main page), rectOf = a place in HW.
  let HW = window, HD = document, layer = null;
  const gone = new AbortController();
  try {
    if (window !== window.parent && new URLSearchParams(location.search).get('embed') && window.parent.document.body) {
      HW = window.parent; HD = HW.document;
      ['#modal', '#pop'].forEach(s => { const x = document.querySelector(s); if (x) x.remove(); });
      layer = HD.createElement('div'); layer.className = 'pane-layer no-chart'; layer.innerHTML = '<div id="pop"></div><div id="modal"></div>';
      HD.body.appendChild(layer);
      window.addEventListener('pagehide', () => { gone.abort(); layer.remove(); });
    }
  } catch (e) { HW = window; HD = document; layer = null; }
  const onHost = (t, fn, cap) => { document.addEventListener(t, fn, cap); if (layer) HD.addEventListener(t, fn, { capture: !!cap, signal: gone.signal }); };
  const hostPt = e => { if (!layer) return { x: e.clientX, y: e.clientY }; const f = window.frameElement.getBoundingClientRect(); return { x: e.clientX + f.left, y: e.clientY + f.top }; };
  const rectOf = el => { const r = el.getBoundingClientRect(); if (!layer || el.ownerDocument === HD) return r; const f = window.frameElement.getBoundingClientRect(); return new DOMRect(r.left + f.left, r.top + f.top, r.width, r.height); };
  const $ = (s, root) => (root || document).querySelector(s) || (!root && layer ? layer.querySelector(s) : null);
  const $$ = (s, root) => [...(root || document).querySelectorAll(s), ...(!root && layer ? layer.querySelectorAll(s) : [])];
  const esc = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LS = {
    get(k, d = null) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const PALETTE = [
    ['#ffffff', '#ebebeb', '#d6d6d6', '#bfbfbf', '#a8a8a8', '#8f8f8f', '#757575', '#5c5c5c', '#434343', '#000000'],
    ['#f23645', '#ff9800', '#ffeb3b', '#4caf50', '#089981', '#00bcd4', '#2962ff', '#673ab7', '#9c27b0', '#e91e63'],
    ['#fccbcd', '#ffe0b2', '#fff9c4', '#c8e6c9', '#ace5dc', '#b2ebf2', '#bbd9fb', '#d1c4e9', '#e1bee7', '#f8bbd0'],
    ['#faa1a4', '#ffcc80', '#fff59d', '#a5d6a7', '#70ccbd', '#80deea', '#90bff9', '#b39ddb', '#ce93d8', '#f48fb1'],
    ['#f77c80', '#ffb74d', '#fff176', '#81c784', '#42bda8', '#4dd0e1', '#5b9cf6', '#9575cd', '#ba68c8', '#f06292'],
    ['#f7525f', '#ffa726', '#ffee58', '#66bb6a', '#22ab94', '#26c6da', '#3179f5', '#7e57c2', '#ab47bc', '#ec407a'],
    ['#b22833', '#f57c00', '#fbc02d', '#388e3c', '#056656', '#0097a7', '#1848cc', '#512da8', '#7b1fa2', '#c2185b'],
    ['#801922', '#e65100', '#f57f17', '#1b5e20', '#00332a', '#006064', '#0c3299', '#311b92', '#4a148c', '#880e4f']];
  const rgba = (hex, op) => KS.rgba(hex, op);

  // ---- dropdown menu anchored to a toolbar button ----------------------------------------------
  // Every menu (except right-click ones, cls 'ctx') has a grip bar: drag = move it anywhere; a moved menu behaves like a small
  // window – it stays open while you work on the chart (✕ / Esc / its button closes it) and opens there next time. ↺ / double click = back under the button.
  // v83: one text size for all menus and setting windows (not the charts); kept in this browser, read by every chart
  const TZ_KEY = 'nx-textz', textZ = () => { const v = +LS.get(TZ_KEY, 100); return v >= 80 && v <= 200 ? v : 100; };
  const setTextZ = v => LS.set(TZ_KEY, v);
  const zoomEl = el => { const z = textZ() / 100; el.style.zoom = z === 1 ? '' : z; el.style.maxWidth = ''; if (z !== 1 && el.getBoundingClientRect().width > HW.innerWidth - 12) el.style.maxWidth = (HW.innerWidth - 12) / z + 'px'; return z; };
  let menuEl = null, menuAnchor = null, menuPin = false;
  const MENU_KEY = 'nx-menupos', menuMem = window === window.top ? LS.get(MENU_KEY, {}) : {};   // extra charts (iframes): only until reload
  function closeMenu() { menuPin = false; if (menuEl) { menuEl.remove(); menuEl = null; } if (menuAnchor) menuAnchor.classList.remove('open'); menuAnchor = null; }
  function openMenu(anchor, html, bind, opts = {}) {
    if (menuAnchor === anchor) { closeMenu(); return null; }
    closeMenu();
    menuEl = document.createElement('div');
    menuEl.className = 'dd ' + (opts.cls || '');
    menuEl.innerHTML = html;
    (layer || document.body).appendChild(menuEl);
    menuAnchor = anchor;
    anchor.classList.add('open');
    if (opts.cls !== 'ctx') movable(menuEl, anchor, opts);
    else place(menuEl, anchor, opts.side);
    if (bind) bind(menuEl);
    return menuEl;
  }
  function moveMenu(el, x, y) {
    const z = zoomEl(el), w = el.getBoundingClientRect().width;
    x = Math.max(60 - w, Math.min(HW.innerWidth - 60, x)); y = Math.max(0, Math.min(HW.innerHeight - 30, y));
    el.style.left = x / z + 'px'; el.style.top = y / z + 'px';
    el.style.maxHeight = Math.max(160, HW.innerHeight - y - 6) / z + 'px';
  }
  function movable(el, anchor, opts) {
    const key = anchor.id ? (opts.cls || '') + ':' + anchor.id : null;      // menus without a fixed button are not remembered
    const store = () => { if (window === window.top) LS.set(MENU_KEY, menuMem); };
    const grip = document.createElement('div');
    grip.className = 'dd-grip';
    grip.title = 'Potiahni = presunúť kamkoľvek · dvojklik = späť pod tlačidlo';
    grip.innerHTML = '<i>⠿</i><span class="dd-rst" title="Späť pod tlačidlo">↺</span><span class="dd-x" title="Zavrieť">✕</span>';
    const keep = () => { if (el.firstChild !== grip) el.prepend(grip); };
    keep();
    new MutationObserver(keep).observe(el, { childList: true });             // menus repaint themselves with innerHTML
    const pin = on => { menuPin = on; el.classList.toggle('moved', on); };
    const back = () => { pin(false); if (key) { delete menuMem[key]; store(); } if (anchor.isConnected) place(el, anchor, opts.side); };
    const p = key && menuMem[key];
    if (p) { pin(true); moveMenu(el, p.x, p.y); } else place(el, anchor, opts.side);
    let g = null;
    grip.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('span')) return;
      const r = el.getBoundingClientRect(); g = { x: e.clientX, y: e.clientY, l: r.left, t: r.top, on: false };
      grip.setPointerCapture(e.pointerId); e.preventDefault();
    });
    grip.addEventListener('pointermove', e => {
      if (!g) return;
      if (!g.on) { if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 4) return; g.on = true; pin(true); }
      moveMenu(el, g.l + e.clientX - g.x, g.t + e.clientY - g.y);
    });
    const end = () => { if (g && g.on && key) { const r = el.getBoundingClientRect(); menuMem[key] = { x: Math.round(r.left), y: Math.round(r.top) }; store(); } g = null; };
    grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
    grip.addEventListener('dblclick', e => { if (!e.target.closest('span')) back(); });
    grip.querySelector('.dd-rst').onclick = back;
    grip.querySelector('.dd-x').onclick = () => closeMenu();
  }
  HW.addEventListener('resize', () => { if (menuEl && menuPin) { const r = menuEl.getBoundingClientRect(); moveMenu(menuEl, r.left, r.top); } }, { signal: gone.signal });
  function place(el, anchor, side) {
    const a = rectOf(anchor), W = HW.innerWidth, Hh = HW.innerHeight, z = zoomEl(el);
    el.style.maxHeight = '';
    const w = () => el.getBoundingClientRect().width, h = () => el.getBoundingClientRect().height, px = v => v / z + 'px';
    if (side === 'right') {
      el.style.maxHeight = px(Hh - 12);
      el.style.left = px(Math.max(6, Math.min(a.right + 4, W - w() - 6)));
      el.style.top = px(Math.max(6, Math.min(a.top, Hh - h() - 6)));
    } else if (side === 'up') {
      el.style.left = px(Math.max(6, Math.min(a.left, W - w() - 6)));
      el.style.maxHeight = px(a.top - 12);
      el.style.top = px(Math.max(6, a.top - h() - 4));
    } else {
      el.style.left = px(Math.max(6, Math.min(a.left, W - w() - 6)));
      const low = Hh - a.bottom - 12 < 340 && h() > Hh - a.bottom - 12;      // a chart in the lower row: the menu moves up instead of being squeezed
      if (low) el.style.maxHeight = px(Hh - 12);
      el.style.top = px(low ? Math.max(6, Hh - h() - 6) : a.bottom + 4);
      if (!low) el.style.maxHeight = px(Hh - a.bottom - 12);
    }
  }
  onHost('mousedown', e => {
    if (menuEl && !menuPin && !menuEl.contains(e.target) && !(menuAnchor && menuAnchor.contains(e.target)) && !e.target.closest('#pop')) closeMenu();
  }, true);

  // ---- modal dialog ------------------------------------------------------------------------------
  let cancelFn = null;
  function openDialog(html, onCancel, cls) {
    closePop();
    const m = $('#modal');
    m.innerHTML = `<div class="dlg ${cls || ''}">${html}</div>`;
    m.classList.add('open');
    cancelFn = onCancel || null;
    const d = m.firstElementChild;
    sizable(d);
    return d;
  }
  // Every dialog: drag by the header, resize from the corner, A− / A+ zoom and maximise; remembered per dialog.
  function sizable(d) {
    const head = $('.dlg-h', d);
    if (!head) return;
    const key = 'nx-dlg:' + ((d.className.split(' ')[1] || '') + ':' + (head.firstElementChild ? head.firstElementChild.textContent : '')).trim().slice(0, 60);
    const st = LS.get(key, {}), zf = () => (st.zoom || 100) * textZ() / 10000;      // own A− / A+ of this window × the size for all
    const apply = () => {
      d.classList.toggle('max', !!st.max);
      d.style.zoom = zf() === 1 ? '' : zf(); d.style.maxWidth = zf() === 1 ? '' : HW.innerWidth * 0.98 / zf() + 'px'; d.style.maxHeight = zf() === 1 ? '' : HW.innerHeight * 0.92 / zf() + 'px';
      if (st.max) { d.style.left = d.style.top = d.style.width = d.style.height = ''; d.style.position = ''; return; }
      if (st.w) { d.style.width = st.w + 'px'; d.style.height = st.h + 'px'; d.style.maxHeight = 'none'; }
      if (st.x !== undefined) { d.style.position = 'fixed'; d.style.left = Math.max(0, Math.min(HW.innerWidth - 120, st.x)) + 'px'; d.style.top = Math.max(0, Math.min(HW.innerHeight - 40, st.y)) + 'px'; }
    };
    const store = () => LS.set(key, st);
    const close = head.querySelector('[data-x], [data-cancel]');
    const tools = document.createElement('span');
    tools.className = 'dlg-tools';
    tools.innerHTML = '<button class="ib" data-z="-" title="Zmenšiť písmo">A−</button><button class="ib" data-z="+" title="Zväčšiť písmo">A+</button><button class="ib" data-z="max" title="Maximalizovať / obnoviť">⤢</button><button class="ib" data-z="reset" title="Pôvodná veľkosť a poloha">↺</button>';
    head.insertBefore(tools, close || null);
    tools.addEventListener('click', e => {
      const z = e.target.dataset.z; if (!z) return;
      if (z === '+' || z === '-') st.zoom = Math.max(70, Math.min(180, (st.zoom || 100) + (z === '+' ? 10 : -10)));
      else if (z === 'max') st.max = !st.max;
      else { for (const k in st) delete st[k]; d.removeAttribute('style'); }
      store(); apply();
    });
    let drag = null;
    head.addEventListener('pointerdown', e => {
      if (e.target.closest('button, input, select') || st.max) return;
      const r = d.getBoundingClientRect(), zm = zf();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, zm }; head.setPointerCapture(e.pointerId); e.preventDefault();
    });
    head.addEventListener('pointermove', e => { if (!drag) return; st.x = (e.clientX - drag.dx) / drag.zm; st.y = (e.clientY - drag.dy) / drag.zm; apply(); });
    head.addEventListener('pointerup', () => { if (drag) { drag = null; store(); } });
    head.addEventListener('dblclick', e => { if (!e.target.closest('button')) { st.max = !st.max; store(); apply(); } });
    edges(d, r => { const zm = zf(); st.x = r.x / zm; st.y = r.y / zm; st.w = r.w / zm; st.h = r.h / zm; apply(); }, store);
    apply();
  }
  // ---- resize handles on every edge and corner (windows and dialogs) --------------------------------
  // onMove({x, y, w, h}) gets the new screen rectangle, onEnd() runs when the mouse is released.
  function edges(el, onMove, onEnd) {
    for (const dir of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
      const h = document.createElement('div');
      h.className = 'rz rz-' + dir;
      el.appendChild(h);
      h.addEventListener('pointerdown', e => {
        if (el.classList.contains('max') || el.classList.contains('min')) return;
        e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId);
        const r = el.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
        const move = ev => {
          const dx = ev.clientX - x0, dy = ev.clientY - y0;
          let x = r.left, y = r.top, w = r.width, hh = r.height;
          if (dir.includes('e')) w = Math.max(260, Math.min(HW.innerWidth - r.left, r.width + dx));
          if (dir.includes('s')) hh = Math.max(100, Math.min(HW.innerHeight - r.top, r.height + dy));
          if (dir.includes('w')) { w = Math.max(260, Math.min(r.right, r.width - dx)); x = r.right - w; }
          if (dir.includes('n')) { hh = Math.max(100, Math.min(r.bottom, r.height - dy)); y = r.bottom - hh; }
          onMove({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(hh) });
        };
        const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); if (onEnd) onEnd(); };
        h.addEventListener('pointermove', move); h.addEventListener('pointerup', up);
      });
    }
  }
  function closeDialog() { closePop(); const m = $('#modal'); m.classList.remove('open'); m.innerHTML = ''; cancelFn = null; }
  function cancelDialog() { if (cancelFn) cancelFn(); else closeDialog(); }
  const dialogOpen = () => $('#modal').classList.contains('open');

  // ---- colour popover: palette, own colours, opacity, thickness, line style -------------------
  let popClose = null, popAnchor = null;
  function closePop() { const p = $('#pop'); if (!p) return; p.classList.remove('open'); p.innerHTML = ''; popAnchor = null; if (popClose) { const f = popClose; popClose = null; f(); } }
  onHost('mousedown', e => {
    const p = $('#pop');
    if (p && p.classList.contains('open') && !p.contains(e.target) && !e.target.closest('.sw')) closePop();
  }, true);
  // `st` is edited in place ({color, opacity, width?, style?}); `keys` maps other field names (e.g. fill colours).
  function colorPopover(anchor, st, opt, onChange, keys) {
    const K = { color: 'color', opacity: 'opacity', ...(keys || {}) };
    if (popAnchor === anchor) { closePop(); return; }
    closePop();
    popAnchor = anchor;
    const pop = $('#pop');
    const own = LS.get('nx-own-colors', []);
    const fire = () => { onChange(); const b = anchor.querySelector('b'); if (b) b.style.background = rgba(st[K.color], st[K.opacity]); };
    const cell = c => `<div class="pc ${String(st[K.color]).toLowerCase() === c ? 'sel' : ''}" data-c="${c}" style="background:${c}" title="${c}"></div>`;
    const paint = () => {
      pop.innerHTML = `<div class="pal">${PALETTE[0].map(cell).join('')}</div><div class="pal gap">${PALETTE[1].map(cell).join('')}</div>
        <div class="pal gap">${PALETTE.slice(2).flat().map(cell).join('')}</div><div class="hr"></div>
        <div class="pal">${own.slice(0, 9).map(cell).join('')}<label class="pc plus" title="Vlastná farba">＋<input type="color" value="${String(st[K.color]).slice(0, 7)}"></label></div>
        ${opt.noOpacity ? '' : `<div class="lbl">Priehľadnosť (krytie)</div>
        <div class="op"><input type="range" min="0" max="100" value="${st[K.opacity] ?? 100}"><input type="number" min="0" max="100" value="${st[K.opacity] ?? 100}"><span>%</span></div>`}
        ${opt.width ? `<div class="lbl">Hrúbka</div><div class="seg" data-seg="width">${[1, 2, 3, 4].map(w => `<div class="${st.width === w ? 'on' : ''}" data-v="${w}"><hr style="border-top-width:${w}px"></div>`).join('')}</div>` : ''}
        ${opt.style ? `<div class="lbl">Štýl čiary</div><div class="seg" data-seg="style">${[0, 2, 1].map(v => `<div class="${st.style === v ? 'on' : ''}" data-v="${v}"><hr style="border-top-width:2px;border-top-style:${['solid', 'dotted', 'dashed'][v]}"></div>`).join('')}</div>` : ''}`;
      $$('[data-c]', pop).forEach(c => c.onclick = () => { st[K.color] = c.dataset.c; fire(); paint(); });
      const picker = $('input[type=color]', pop);
      picker.oninput = () => { st[K.color] = picker.value; fire(); };
      picker.onchange = () => { const list = [picker.value, ...own.filter(c => c !== picker.value)].slice(0, 9); LS.set('nx-own-colors', list); own.splice(0, own.length, ...list); paint(); };
      const [rng, numb] = $$('.op input', pop);
      const setOp = v => { st[K.opacity] = Math.max(0, Math.min(100, Math.round(+v || 0))); rng.value = numb.value = st[K.opacity]; fire(); };
      if (rng) { rng.oninput = () => setOp(rng.value); numb.onchange = () => setOp(numb.value); }
      $$('[data-seg] div', pop).forEach(d => d.onclick = () => { st[d.parentElement.dataset.seg] = +d.dataset.v; fire(); paint(); });
    };
    paint();
    pop.classList.add('open');
    const z = zoomEl(pop), a = rectOf(anchor), { width: w, height: h } = pop.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(a.left, HW.innerWidth - w - 8)) / z + 'px';
    pop.style.top = Math.max(8, a.bottom + 4 + h > HW.innerHeight - 8 ? a.top - h - 4 : a.bottom + 4) / z + 'px';
    popClose = () => { const b = anchor.querySelector('b'); if (b) b.style.background = rgba(st[K.color], st[K.opacity]); };
  }
  const swatch = (id, color, opacity) => `<button class="sw" data-sw="${id}" title="Farba a priehľadnosť"><i class="chk"><b style="background:${rgba(color, opacity ?? 100)}"></b></i></button>`;
  const opts = (list, cur) => list.map(([label, v]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`).join('');
  let toastT = null;
  function toast(text, ms = 1800) {
    const t = $('#toast');
    t.textContent = text; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
  }
  // ⭐ "Predvolené ▾" panel: default settings + my presets (named, saved, one click to use) – one list for every chart and workspace
  const PRE_KEY = (/^v[0-9]+$/.test(location.pathname.split('/')[1] || '') ? 'nx2' + location.pathname.split('/')[1] : 'nx2') + ':presets';
  const preAll = () => { try { return JSON.parse(localStorage.getItem(PRE_KEY)) || {}; } catch (e) { return {}; } };
  function presetBlock(sc, o = {}) {
    const l = preAll()[sc] || [];
    return `<div class="pp">${o.reset ? `<div class="pp-it pp-def" data-ppdef><span class="pp-ic">↺</span><span class="pp-n"><b>Predvolené</b><small>${esc(o.defLabel || 'pôvodné nastavenia')}</small></span></div>` : ''}
      ${o.saveDef ? '<div class="pp-it" data-ppsdef><span class="pp-ic">☆</span><span class="pp-n">Uložiť aktuálne ako predvolené pre nové</span></div>' : ''}
      <div class="pp-sec">Moje presety</div>
      ${l.length ? l.map((p, i) => `<div class="pp-it" data-pp="${i}" title="Použiť preset"><span class="pp-ic">⭐</span><span class="pp-n"><b>${esc(p.name)}</b></span><button class="pp-x" data-ppx="${i}" title="Zmazať preset">✕</button></div>`).join('')
        : '<div class="pp-none">Zatiaľ žiadne – pomenuj a ulož aktuálne nastavenia nižšie.</div>'}
      <div class="pp-save"><input type="text" data-ppname placeholder="Názov nového presetu" maxlength="40"><button class="btn sm pri" data-ppsave>💾 Uložiť</button></div></div>`;
  }
  function bindPresetBlock(root, sc, o, repaint) {
    const all = preAll(), l = all[sc] || (all[sc] = []), put = () => localStorage.setItem(PRE_KEY, JSON.stringify(all));
    const q = s => root.querySelector(s), qa = s => [...root.querySelectorAll(s)], done = () => { if (o.done) o.done(); };
    const d = q('[data-ppdef]'); if (d) d.onclick = () => { o.reset(); toast('↺ Predvolené nastavenia'); done(); };
    const sd = q('[data-ppsdef]'); if (sd) sd.onclick = () => { o.saveDef(); toast('☆ Uložené ako predvolené pre nové'); done(); };
    qa('[data-pp]').forEach(x => x.onclick = e => { if (e.target.closest('[data-ppx]')) return; const p = l[+x.dataset.pp]; if (!p) return; o.set(JSON.parse(JSON.stringify(p.data))); toast(`⭐ ${p.name}`); done(); });
    qa('[data-ppx]').forEach(x => x.onclick = e => { e.stopPropagation(); const i = +x.dataset.ppx, p = l[i]; if (!p || !confirm(`Zmazať preset „${p.name}“?`)) return; l.splice(i, 1); put(); if (repaint) repaint(); });
    const nm = q('[data-ppname]'), sv = q('[data-ppsave]');
    const doSave = () => {
      const name = nm.value.trim(); if (!name) { nm.focus(); toast('Najprv napíš názov presetu'); return; }
      const p = { name, data: JSON.parse(JSON.stringify(o.get())) }, i = l.findIndex(x => x.name === name);
      if (i >= 0) l[i] = p; else l.push(p); put(); toast(`⭐ Preset „${name}“ uložený`); if (repaint) repaint();
    };
    if (sv) sv.onclick = e => { e.stopPropagation(); doSave(); };
    if (nm) { nm.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') doSave(); }; nm.onclick = e => e.stopPropagation(); }
  }
  // the panel opened by a dialog's "Predvolené ▾" button (inside the dialog footer, above the buttons)
  function presetPanel(btn, sc, o) {
    const f = btn.parentElement, old = f.querySelector('.pp-menu'); if (old) { old.remove(); return; }
    const m = document.createElement('div'); m.className = 'menu pp-menu';
    const paint = () => { m.innerHTML = '<div class="pp-title">Predvolené a presety</div>' + presetBlock(sc, o); bindPresetBlock(m, sc, { ...o, done: () => m.remove() }, paint); };
    f.appendChild(m); paint();
    const nm = m.querySelector('[data-ppname]'); if (nm && !(preAll()[sc] || []).length) setTimeout(() => nm.focus(), 30);
  }
  // Esc pressed anywhere on the main page also closes what a small chart has open
  if (layer) HD.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if ($('#pop').classList.contains('open')) closePop(); else if (dialogOpen()) cancelDialog(); else if (menuEl) closeMenu(); else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, { capture: true, signal: gone.signal });
  return { layer, hostPt, hostH: () => HW.innerHeight, menu: () => menuEl, textZ, setTextZ, presetBlock, bindPresetBlock, presetPanel, $, $$, esc, LS, PALETTE, openMenu, closeMenu, place, openDialog, closeDialog, cancelDialog, dialogOpen, edges,
           colorPopover, closePop, swatch, opts, toast, rgba };
})();
