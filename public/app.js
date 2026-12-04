// ACLC Library — single-page frontend (no build step). Routes live in `routes`, keyed by the first hash segment.
const $ = (s, el = document) => el.querySelector(s);
const main = $('#main');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null)).toString();
const fd = (f) => Object.fromEntries(new FormData(f));
const txId = (id) => 'TX-' + String(id).padStart(6, '0');
const fullName = (m) => [m.first_name, m.middle_name, m.last_name].filter(Boolean).join(' ');
const opts = (list, sel) => list.map(([v, t]) => `<option value="${esc(v)}" ${String(sel ?? '') === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('');
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
const isLib = () => me?.role === 'librarian';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let me = null;

// ---------- icons (Lucide-style strokes) ----------
const ICONS = {
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  swap: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  wifi: '<path d="M12 20h.01M2 8.82a15 15 0 0 1 20 0M5 12.86a10 10 0 0 1 14 0M8.5 16.43a5 5 0 0 1 7 0"/>',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

// ---------- feedback: toasts, modals, busy buttons ----------
function toast(msg, type = 'success') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.setAttribute('role', type === 'error' ? 'alert' : 'status');
  t.innerHTML = `${icon({ success: 'check', error: 'alert', info: 'info' }[type])}<p>${esc(msg)}</p><button aria-label="Dismiss">${icon('x')}</button>`;
  const close = () => { t.classList.add('out'); setTimeout(() => t.remove(), 200); };
  t.querySelector('button').onclick = close;
  $('#toasts').append(t);
  while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
  setTimeout(close, type === 'error' ? 7000 : 4000);
}

// Promise-based replacement for confirm()/prompt(). Resolves true / input value, or null when cancelled.
function modal({ title, message = '', input, ok = 'OK', danger = false }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'modal';
    d.innerHTML = `<form method="dialog"><h3>${esc(title)}</h3>${message ? `<p>${esc(message)}</p>` : ''}
      ${input ? `<label>${esc(input.label || '')}<input name="v" type="${input.type || 'text'}" required ${input.minlength ? `minlength="${input.minlength}"` : ''} autocomplete="off"></label>` : ''}
      <div class="modal-actions"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn ${danger ? 'solid-danger' : 'primary'}" value="ok">${esc(ok)}</button></div></form>`;
    document.body.append(d);
    // submit/cancel fire synchronously; the dialog 'close' event is not reliable in every browser.
    const done = (v) => { resolve(v); if (d.open) d.close(); d.remove(); };
    $('form', d).addEventListener('submit', (e) => {
      e.preventDefault();
      const field = input && $('input', d);
      if (e.submitter?.value === 'ok' && field && field.value.length < (input.minlength || 1)) {
        field.setCustomValidity(`Please enter at least ${input.minlength || 1} characters.`);
        field.reportValidity();
        field.oninput = () => field.setCustomValidity('');
        return;
      }
      done(e.submitter?.value === 'ok' ? (input ? $('input', d).value : true) : null); });
    d.addEventListener('cancel', (e) => { e.preventDefault(); done(null); });
    d.showModal();
    $(input ? 'input' : 'button[value=ok]', d).focus();
  });
}

function setBusy(btn, on) {
  if (!btn) return;
  btn.disabled = on;
  btn.classList.toggle('loading', on);
  btn.setAttribute('aria-busy', on);
}

function handleError(err) {
  if (err?.status === 401 && me) {
    me = null;
    toast('Your session has expired. Please log in again.', 'error');
    location.hash = '#/login';
    return;
  }
  toast(err?.message || 'Something went wrong.', 'error');
}

// Wraps an event handler: shows a spinner on the button that triggered it and turns any error into a toast.
const attempt = (fn) => async (e, ...rest) => {
  const btn = e?.submitter || (e?.type === 'click' ? e.target.closest?.('button') : null);
  if (btn?.disabled) return;
  setBusy(btn, true);
  try { await fn(e, ...rest); } catch (err) { handleError(err); } finally { setBusy(btn, false); }
};

async function api(path, { method, body } = {}) {
  let res;
  try {
    res = await fetch('/api' + path, {
      method: method || (body ? 'POST' : 'GET'),
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body && JSON.stringify(body),
    });
  } catch {
    throw Object.assign(new Error("Can't reach the server. Check your internet connection and try again."), { offline: true });
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const fallback = res.status === 413 ? 'That upload is too large.' : res.status >= 500 ? 'The server had a problem. Please try again in a moment.' : `Request failed (${res.status}).`;
    throw Object.assign(new Error(data?.error || fallback), { status: res.status });
  }
  return data;
}

const lib = (name) => {
  if (!window[name]) throw new Error('A required component did not load. Check your internet connection and reload the page.');
  return window[name];
};

window.addEventListener('unhandledrejection', (e) => { e.preventDefault(); handleError(e.reason); });
window.addEventListener('offline', () => toast("You're offline. Changes won't be saved until you reconnect.", 'error'));
window.addEventListener('online', () => toast('Back online.', 'info'));

// ---------- tables, paging, export ----------
// col: { h: header, v: row => export value (omit for display-only), html: row => cell html, hide: export-only, cls }
const exportsMap = {};
function table(cols, rows, title, all, empty = 'No records found.') {
  const id = 't' + Math.random().toString(36).slice(2);
  exportsMap[id] = { cols: cols.filter((c) => c.v), rows, title, all };
  const shown = cols.filter((c) => !c.hide);
  return `<div class="tools"><span class="muted">${rows.length ? '' : ''}</span>
    <span class="actions"><button class="btn sm" data-xls="${id}" ${rows.length ? '' : 'disabled'}>${icon('download')}Excel</button>
    <button class="btn sm" data-pdf="${id}" ${rows.length ? '' : 'disabled'}>${icon('printer')}PDF</button></span></div>
    <div class="tbl"><table><thead><tr>${shown.map((c) => `<th>${esc(c.h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.length ? rows.map((r) => `<tr>${shown.map((c) => `<td class="${c.cls || ''}">${c.html ? c.html(r) : esc(c.v(r))}</td>`).join('')}</tr>`).join('')
      : `<tr><td class="empty" colspan="${shown.length}">${esc(empty)}</td></tr>`}</tbody></table></div>`;
}

function pager(d, params, route) {
  const pages = Math.max(1, Math.ceil(d.total / d.size));
  const go = (p) => `#/${route}?${qs({ ...params, page: p })}`;
  const nums = [...new Set([1, d.page - 1, d.page, d.page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  let links = '', prev = 0;
  for (const n of nums) {
    if (n - prev > 1) links += '<span class="muted">…</span>';
    links += n === d.page ? `<span class="pg on" aria-current="page">${n}</span>` : `<a class="pg" href="${go(n)}">${n}</a>`;
    prev = n;
  }
  const from = d.total ? (d.page - 1) * d.size + 1 : 0, to = Math.min(d.page * d.size, d.total);
  return `<nav class="pager" aria-label="Pagination"><span class="muted">Showing ${from}–${to} of ${d.total}</span>
    <span class="pgs"><a class="pg ${d.page > 1 ? '' : 'off'}" href="${go(d.page - 1)}" aria-label="Previous page">‹</a>${links}
    <a class="pg ${d.page < pages ? '' : 'off'}" href="${go(d.page + 1)}" aria-label="Next page">›</a></span>
    <select data-size aria-label="Rows per page">${opts([10, 20, 50, 100].map((n) => [n, `${n} per page`]), d.size)}</select></nav>`;
}

function printHtml(html, after) {
  $('#print').innerHTML = html;
  after?.();
  document.body.classList.add('printing');
  setTimeout(() => window.print(), 300); // let QR images render first
}
window.addEventListener('afterprint', () => document.body.classList.remove('printing'));

document.addEventListener('change', (e) => {
  if (!e.target.matches('[data-size]')) return;
  const [path, query] = location.hash.split('?');
  const p = new URLSearchParams(query);
  p.set('size', e.target.value); p.set('page', 1);
  location.hash = `${path}?${p}`;
});

document.addEventListener('click', async (e) => {
  const x = e.target.closest('[data-xls],[data-pdf]');
  if (x) {
    setBusy(x, true);
    try {
      const t = exportsMap[x.dataset.xls || x.dataset.pdf];
      const rows = t.all ? await t.all() : t.rows;
      const aoa = [t.cols.map((c) => c.h), ...rows.map((r) => t.cols.map((c) => c.v(r) ?? ''))];
      if (x.dataset.xls) {
        const X = lib('XLSX'), wb = X.utils.book_new();
        X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(aoa), 'Report');
        X.writeFile(wb, `${t.title} ${today()}.xlsx`);
        toast(`Exported ${plural(rows.length, 'row')} to Excel.`);
      } else {
        printHtml(`<h2>ACLC Library — ${esc(t.title)}</h2><p class="muted">Generated ${new Date().toLocaleString()} · ${plural(rows.length, 'record')}</p>
          <table><thead><tr>${aoa[0].map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${aoa.slice(1).map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      }
    } catch (err) { handleError(err); } finally { setBusy(x, false); }
  }
  // Scan buttons: <button data-scan="fieldName" [data-submit]> fills that field of the same form.
  const s = e.target.closest('[data-scan]');
  if (s) {
    const v = await scan();
    if (!v) return;
    const input = s.form.elements[s.dataset.scan];
    input.value = v;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    if ('submit' in s.dataset) s.form.requestSubmit();
  }
});

function scan() {
  const dlg = $('#scanner');
  let reader;
  try { reader = new (lib('Html5Qrcode'))('reader'); } catch (err) { handleError(err); return Promise.resolve(null); }
  dlg.showModal();
  return new Promise((resolve) => {
    let done = false;
    const stop = async (val) => {
      if (done) return;
      done = true;
      try { await reader.stop(); reader.clear(); } catch {}
      if (dlg.open) dlg.close();
      resolve(val);
    };
    $('#scan-close').onclick = () => stop(null);
    dlg.oncancel = (e) => { e.preventDefault(); stop(null); };
    dlg.onclose = () => stop(null);
    reader.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 260, height: 160 } }, (text) => stop(text.trim()))
      .catch(() => {
        toast(location.protocol === 'https:' || location.hostname === 'localhost'
          ? 'Camera unavailable — allow camera access in your browser, or type the code instead.'
          : 'Camera scanning needs HTTPS. Type the code or use a USB scanner instead.', 'error');
        stop(null);
      });
  });
}

// Multi-value input (authors, tags): Enter or ";" adds a chip, Backspace on empty removes the last.
function chips(el, values, listId) {
  let vals = [...values];
  const draw = () => {
    el.innerHTML = vals.map((v, i) => `<span class="pill">${esc(v)}<button type="button" data-i="${i}" aria-label="Remove ${esc(v)}">×</button></span>`).join('')
      + `<input ${listId ? `list="${listId}"` : ''} placeholder="${vals.length ? 'Add another…' : 'Type, then press Enter'}" aria-label="${esc(el.dataset.label || 'Add')}">`;
    const inp = $('input', el);
    inp.onkeydown = (e) => {
      if ((e.key === 'Enter' || e.key === ';') && inp.value.trim()) { e.preventDefault(); add(inp.value); }
      else if (e.key === 'Enter') e.preventDefault();
      else if (e.key === 'Backspace' && !inp.value && vals.length) { vals.pop(); draw(); $('input', el).focus(); }
    };
  };
  const add = (v) => { v = v.trim(); if (v && !vals.includes(v)) vals.push(v); draw(); $('input', el).focus(); };
  el.onclick = (e) => { if (e.target.dataset.i) { vals.splice(+e.target.dataset.i, 1); draw(); } else if (e.target === el) $('input', el).focus(); };
  draw();
  return { get: () => [...vals, $('input', el).value.trim()].filter(Boolean), set: (v) => { vals = [...new Set(v)]; draw(); } };
}

const coverImg = (b, cls = '') => b.cover
  ? `<img class="cover ${cls}" src="${esc(b.cover)}" alt="" loading="lazy" onerror="this.outerHTML='<div class=&quot;cover ${cls}&quot;>${icon('book').replace(/"/g, '&quot;')}</div>'">`
  : `<div class="cover ${cls}">${icon('book')}</div>`;
const pills = (s, key) => (s || '').split('; ').filter(Boolean).map((t) => `<a class="pill" href="#/books?${key}=${encodeURIComponent(t)}">${esc(t)}</a>`).join('');
const stock = (b) => b.available ? `<span class="badge ok">${b.available} of ${b.total_copies} available</span>`
  : `<span class="badge bad">${b.total_copies ? 'All borrowed' : 'No copies'}</span>`;
const statusBadge = (s) => `<span class="badge ${s === 'available' ? 'ok' : s === 'borrowed' ? 'bad' : ''}">${esc(s)}</span>`;
const returnedCell = (l) => l.returned_at ? esc(l.returned_at) : '<span class="badge bad">Not returned</span>';
const head = (title, sub = '', actions = '') => `<div class="page-head"><div><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</div>`;
const state = (ic, title, msg, extra = '', cls = '') => `<div class="state ${cls}"><div class="ic">${icon(ic)}</div><h2>${esc(title)}</h2><p>${esc(msg)}</p>${extra}</div>`;

const TX_TYPES = ['Borrow', 'Return', 'Add Book', 'Update Book', 'Archive Book', 'Add Member', 'Update Member', 'Delete Member'];
const txBadge = (t) => `<span class="badge ${t === 'Borrow' ? 'info' : t === 'Return' ? 'ok' : /Archive|Delete/.test(t) ? 'bad' : ''}">${esc(t)}</span>`;
const TX_COLS = [
  { h: 'Transaction ID', v: (t) => txId(t.id), cls: 'num' },
  { h: 'Date', v: (t) => t.date, cls: 'num' },
  { h: 'Type', v: (t) => t.type, html: (t) => txBadge(t.type) },
  { h: 'Description', v: (t) => t.description },
  { h: 'Member', v: (t) => t.member, html: (t) => t.member_id && t.member ? `<a href="#/member/${t.member_id}">${esc(t.member)}</a>` : '' },
  { h: 'Book', v: (t) => t.title, html: (t) => t.book_id && t.title ? `<a href="#/book/${t.book_id}">${esc(t.title)}</a>` : '' },
  { h: 'Copy ID', v: (t) => t.code },
  { h: 'By', v: (t) => t.username },
];

// ---------- routing ----------
const NAV = {
  guest: [['books', 'Catalog', 'book'], ['guide', 'Help & Guide', 'info'], ['login', 'Log in', 'login']],
  member: [['books', 'Catalog', 'book'], ['profile', 'My Profile', 'user'], ['guide', 'Help & Guide', 'info']],
  librarian: [['dashboard', 'Dashboard', 'home'], ['circulation', 'Borrow / Return', 'swap'], ['books', 'Books', 'book'], ['members', 'Members', 'users'],
    ['transactions', 'Transactions', 'list'], ['reports', 'Reports', 'chart'], ['users', 'User Accounts', 'shield'], ['profile', 'My Account', 'user'], ['guide', 'Help & Guide', 'info']],
};
const TITLES = { 'book-edit': 'Edit book', import: 'Batch import', 'member-edit': 'Edit member', member: 'Member', book: 'Book', card: 'Membership card' };
const routes = {};
const home = () => (isLib() ? 'dashboard' : 'books');

function drawNav(name) {
  $('#nav').innerHTML = NAV[me?.role || 'guest'].map(([r, t, ic]) => `<a href="#/${r}" class="${r === name ? 'on' : ''}" ${r === name ? 'aria-current="page"' : ''}>${icon(ic)}${t}</a>`).join('');
  $('#who').innerHTML = me ? `<b>${esc(me.username)}</b><span>${me.role === 'librarian' ? 'Librarian' : 'Member'}</span>
    <button class="btn" id="logout">${icon('logout')}Log out</button>` : '<span>Browsing as guest</span>';
  if (me) $('#logout').onclick = attempt(async () => {
    await api('/logout', { body: {} });
    me = null;
    toast('You have been logged out.', 'info');
    location.hash = '#/books';
  });
}

let renderSeq = 0;
async function render() {
  const seq = ++renderSeq;
  const [path, query] = location.hash.slice(2).split('?');
  const [rawName, arg] = path.split('/');
  const name = routes[rawName] ? rawName : home();
  drawNav(name);
  document.body.classList.remove('nav-open');
  const label = NAV[me?.role || 'guest'].find(([r]) => r === name)?.[1] || TITLES[name] || 'Library';
  document.title = `${label} · ACLC Library`;
  main.onclick = null;
  main.innerHTML = `<div class="skel" style="height:34px;width:240px;margin-bottom:1.25rem"></div><div class="skel" style="height:90px;margin-bottom:1rem"></div><div class="skel" style="height:320px"></div>`;
  try {
    await routes[name](arg, Object.fromEntries(new URLSearchParams(query || '')));
  } catch (e) {
    if (seq !== renderSeq) return; // user already navigated elsewhere
    if (e.status === 401) { if (me) handleError(e); else location.hash = '#/login'; return; }
    main.innerHTML = state(e.offline ? 'wifi' : 'alert', e.status === 404 ? 'Not found' : e.status === 403 ? 'No access' : "Couldn't load this page",
      e.message, `<button class="btn primary" id="retry">Try again</button> <a class="btn" href="#/">Go home</a>`, 'err');
    $('#retry').onclick = render;
  }
}

function bindFilter(form, route) {
  form.onsubmit = (e) => {
    e.preventDefault();
    location.hash = `#/${route}?${qs(fd(form))}`;
  };
}

// ---------- views ----------
routes.login = () => {
  if (me) { location.hash = '#/'; return; }
  main.innerHTML = `<div class="login"><div class="brand"><span class="logo"></span>ACLC Library</div>
    <div class="card"><h1 style="margin-bottom:.25rem">Welcome back</h1><p class="muted" style="margin-top:0">Log in to manage or borrow books.</p>
    <form id="f" class="stack">
      <label>Username<input name="username" required autofocus autocomplete="username"></label>
      <label>Password<input name="password" type="password" required autocomplete="current-password"></label>
      <button class="btn primary" style="width:100%">${icon('login')}Log in</button></form></div>
    <p class="muted" style="text-align:center">Just looking? <a href="#/books">Browse the catalog as a guest</a> · <a href="#/guide">Help &amp; setup guide</a></p></div>`;
  $('#f').onsubmit = attempt(async (e) => {
    e.preventDefault();
    me = await api('/login', { body: fd(e.target) });
    toast(`Welcome, ${me.username}!`);
    location.hash = '#/' + home();
  });
};

routes.dashboard = async () => {
  if (!isLib()) { location.hash = '#/books'; return; }
  const [s, t] = await Promise.all([api('/stats'), api('/transactions?size=8')]);
  main.innerHTML = head('Dashboard', new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })) + `
    <div class="stats">
      <div class="stat"><b>${s.books}</b><span>Book titles</span></div><div class="stat"><b>${s.copies}</b><span>Copies in library</span></div>
      <div class="stat"><b>${s.borrowed}</b><span>Currently borrowed</span></div><div class="stat"><b>${s.members}</b><span>Members</span></div>
      <div class="stat"><b>${s.today}</b><span>Transactions today</span></div></div>
    <div class="quick">
      <a href="#/circulation"><span class="ic">${icon('swap')}</span><span>Borrow / Return<small>Scan a card and a book</small></span></a>
      <a href="#/book-edit"><span class="ic">${icon('plus')}</span><span>Add a book<small>Scan ISBN to auto-fill</small></span></a>
      <a href="#/member-edit"><span class="ic">${icon('users')}</span><span>Register member<small>Then print their card</small></span></a>
      <a href="#/members?not_returned=1"><span class="ic">${icon('alert')}</span><span>Unreturned books<small>Members with open loans</small></span></a>
    </div>
    <div class="section-title"><h2>Recent activity</h2><a href="#/transactions">View all →</a></div>
    ${table(TX_COLS, t.rows, 'Recent transactions', null, 'No activity yet — transactions appear here as you work.')}`;
};

routes.books = async (_, p) => {
  const librarian = isLib();
  const [d, f] = await Promise.all([api('/books?' + qs({ size: 20, ...p })), api('/facets')]);
  const filters = ['isbn', 'author', 'tag', 'category', 'publisher', 'edition', 'year', 'available', 'archived'].filter((k) => p[k]);
  const cols = [
    { h: 'Cover', html: (b) => `<a href="#/book/${b.id}" tabindex="-1">${coverImg(b)}</a>` },
    { h: 'Title', v: (b) => b.title, html: (b) => `<a href="#/book/${b.id}"><b>${esc(b.title)}</b></a><div class="sub">${esc(b.authors || 'Unknown author')}</div>` },
    { h: 'Authors', v: (b) => b.authors, hide: true },
    { h: 'ISBN', v: (b) => b.isbn, cls: 'num' },
    { h: 'Year', v: (b) => b.year, cls: 'num' },
    { h: 'Edition', v: (b) => b.edition },
    { h: 'Publisher', v: (b) => b.publisher },
    { h: 'Category', v: (b) => b.category },
    { h: 'Tags', v: (b) => b.tags, html: (b) => pills(b.tags, 'tag') },
    { h: 'Available', v: (b) => b.available, html: stock },
    { h: 'Total copies', v: (b) => b.total_copies, hide: true },
    { h: '', html: (b) => b.archived ? `<button class="btn sm" data-act="restore" data-id="${b.id}">Restore</button>`
      : `<span class="actions" style="flex-wrap:nowrap"><a class="btn sm" href="#/book-edit/${b.id}">${icon('edit')}Edit</a><button class="btn sm danger" data-act="archive" data-id="${b.id}" data-title="${esc(b.title)}">Archive</button></span>` },
  ];
  const grid = d.rows.length ? `<div class="book-grid">${d.rows.map((b) => `<article class="book-card">
      <a href="#/book/${b.id}" tabindex="-1">${coverImg(b)}</a>
      <div class="body"><a class="t" href="#/book/${b.id}">${esc(b.title)}</a><span class="muted">${esc(b.authors || 'Unknown author')}${b.year ? ' · ' + b.year : ''}</span>
      <div>${stock(b)}</div>
      ${me?.role === 'member' && b.available ? `<button class="btn sm primary" data-act="borrow" data-id="${b.id}" data-title="${esc(b.title)}">Borrow</button>` : ''}</div></article>`).join('')}</div>`
    : state('search', 'No books found', p.q || filters.length ? 'Try a different search or clear the filters.' : 'The catalog is empty.', p.q || filters.length ? '<a class="btn" href="#/books">Clear search</a>' : '');
  main.innerHTML = head(librarian ? 'Books' : 'Library Catalog', `${plural(d.total, 'title')}${p.q || filters.length ? (d.total === 1 ? ' matches' : ' match') + ' your search' : ' in the collection'}`,
    librarian ? `<a class="btn" href="#/import">${icon('upload')}Batch add / update</a><a class="btn primary" href="#/book-edit">${icon('plus')}Add book</a>` : '') + `
    <form id="filter" class="card">
      <div class="row"><label class="grow">Search<input name="q" type="search" value="${esc(p.q)}" placeholder="Title, author, ISBN, tag or publisher"></label>
        <button type="button" class="btn" data-scan="isbn" data-submit>${icon('scan')}Scan ISBN</button><button class="btn primary">${icon('search')}Search</button></div>
      <details ${filters.length || p.sort ? 'open' : ''} style="margin-top:.75rem"><summary class="muted" style="cursor:pointer">More filters${filters.length ? ` (${filters.length} active)` : ''}</summary><div class="grid" style="margin-top:.75rem">
        <label>ISBN<input name="isbn" value="${esc(p.isbn)}"></label>
        <label>Author<input name="author" value="${esc(p.author)}"></label>
        <label>Tag<input name="tag" list="dl-tags" value="${esc(p.tag)}"></label>
        <label>Category<select name="category">${opts([['', 'Any category'], ...f.categories.map((c) => [c.name, `${c.name} (${c.n})`])], p.category)}</select></label>
        <label>Publisher<input name="publisher" list="dl-pub" value="${esc(p.publisher)}"></label>
        <label>Edition<input name="edition" value="${esc(p.edition)}"></label>
        <label>Year published<input name="year" type="number" min="1000" max="2100" value="${esc(p.year)}"></label>
        <label>Stock<select name="available">${opts([['', 'Any'], ['1', 'Available now'], ['0', 'All copies out']], p.available)}</select></label>
        ${librarian ? `<label>Status<select name="archived">${opts([['', 'Active'], ['1', 'Archived']], p.archived)}</select></label>` : ''}
        <label>Sort by<select name="sort">${opts([['title', 'Title (A–Z)'], ['year', 'Year (newest first)'], ['newest', 'Recently added']], p.sort)}</select></label>
      </div><div class="row" style="margin-top:.75rem"><button class="btn primary">Apply filters</button><a class="btn ghost" href="#/books">Clear all</a></div></details>
      <datalist id="dl-tags">${f.tags.map((t) => `<option value="${esc(t.name)}">`).join('')}</datalist>
      <datalist id="dl-pub">${f.publishers.map((t) => `<option value="${esc(t.name)}">`).join('')}</datalist>
      ${f.tags.length ? `<div class="tag-cloud"><span class="muted">Browse by tag: </span>${f.tags.slice(0, 30).map((t) => `<a class="pill" href="#/books?tag=${encodeURIComponent(t.name)}">${esc(t.name)} · ${t.n}</a>`).join('')}</div>` : ''}
    </form>
    ${librarian ? table(cols, d.rows, 'Book list', () => api('/books?' + qs({ ...p, page: 1, size: 5000 })).then((r) => r.rows), 'No books match your search.') : grid}
    ${d.total ? pager(d, p, 'books') : ''}`;
  bindFilter($('#filter'), 'books');
  main.onclick = attempt(async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const { act, id, title } = b.dataset;
    if (act === 'archive') {
      if (!(await modal({ title: 'Archive this book?', message: `"${title}" will be hidden from the catalog. You can restore it later from the Archived filter.`, ok: 'Archive', danger: true }))) return;
      await api('/books/' + id, { method: 'DELETE' });
      toast(`Archived "${title}".`);
    } else if (act === 'restore') {
      await api(`/books/${id}/restore`, { body: {} });
      toast('Book restored to the catalog.');
    } else if (act === 'borrow') {
      if (!(await modal({ title: 'Borrow this book?', message: `"${title}" will be reserved under your name. Pick it up at the library front desk.`, ok: 'Borrow' }))) return;
      const r = await api('/borrow', { body: { book_id: +id } });
      toast(`Borrowed copy ${r.code}. Pick it up at the front desk.`);
    } else return;
    render();
  });
};

routes.book = async (id) => {
  const b = await api('/books/' + id);
  const librarian = isLib();
  main.innerHTML = `<p style="margin:0 0 1rem"><a href="#/books">← Back to books</a></p><div class="card"><div class="detail">${coverImg(b, 'big')}
    <div class="info"><div class="actions" style="justify-content:space-between;align-items:flex-start">
      <div><h1>${esc(b.title)}</h1><p class="muted" style="margin:.3rem 0 0">${esc(b.authors || 'Unknown author')}</p></div>
      <div class="actions no-print">
        ${librarian ? `<a class="btn" href="#/transactions?book_id=${b.id}">${icon('list')}Transactions</a><button class="btn" id="labels">${icon('printer')}Copy labels</button><a class="btn primary" href="#/book-edit/${b.id}">${icon('edit')}Edit</a>` : ''}
        ${me?.role === 'member' && b.available ? `<button id="borrow" class="btn primary">Borrow</button>` : ''}
      </div></div>
      <div style="margin-top:.75rem">${stock(b)} ${b.archived ? '<span class="badge bad">Archived</span>' : ''}</div>
      <dl class="facts">
        <dt>ISBN</dt><dd class="num">${esc(b.isbn) || '—'}</dd>
        <dt>Author(s)</dt><dd>${pills(b.authors, 'author') || '—'}</dd>
        <dt>Year published</dt><dd>${esc(b.year) || '—'}</dd>
        <dt>Edition</dt><dd>${esc(b.edition) || '—'}</dd>
        <dt>Publisher</dt><dd>${esc(b.publisher) || '—'}</dd>
        <dt>Category</dt><dd>${b.category ? `<a href="#/books?category=${encodeURIComponent(b.category)}">${esc(b.category)}</a>` : '—'}</dd>
        <dt>Tags</dt><dd>${pills(b.tags, 'tag') || '—'}</dd>
        <dt>Copies</dt><dd>${b.available} available · ${b.total_copies - b.available} borrowed · ${b.total_copies} total</dd>
      </dl>
      ${b.description ? `<h3 style="margin-top:1.25rem">Description</h3><p style="white-space:pre-wrap;margin:0">${esc(b.description)}</p>` : ''}
    </div></div></div>
    ${librarian ? `
      <div class="section-title"><h2>Copies</h2></div>${table([
        { h: 'Copy ID', v: (c) => c.code, cls: 'num' },
        { h: 'Status', v: (c) => c.status, html: (c) => statusBadge(c.status) },
        { h: 'Borrowed by', v: (c) => c.member, html: (c) => c.member_id ? `<a href="#/member/${c.member_id}">${esc(c.member)}</a>` : '' },
        { h: 'Since', v: (c) => c.borrowed_at },
      ], b.copies, `Copies - ${b.title}`, null, 'No copies yet — edit the book to set the number of copies.')}
      <div class="section-title"><h2>Members who borrowed this book</h2></div>${table([
        { h: 'Member', v: (l) => l.member, html: (l) => l.member ? `<a href="#/member/${l.member_id}">${esc(l.member)}</a>` : '<span class="muted">(deleted member)</span>' },
        { h: 'ID number', v: (l) => l.id_number },
        { h: 'Copy ID', v: (l) => l.code },
        { h: 'Borrowed', v: (l) => l.borrowed_at },
        { h: 'Returned', v: (l) => l.returned_at || 'Not returned', html: returnedCell },
      ], b.loans, `Borrowers - ${b.title}`, null, 'Nobody has borrowed this book yet.')}
      <div class="section-title"><h2>Transactions</h2></div>${table(TX_COLS, b.transactions, `Transactions - ${b.title}`)}` : ''}`;
  if ($('#labels')) $('#labels').onclick = () => {
    const active = b.copies.filter((c) => c.status !== 'archived');
    if (!active.length) return toast('This book has no copies to label.', 'error');
    try { lib('QRCode'); } catch (err) { return handleError(err); }
    printHtml(`<div class="labels">${active.map((c) => `<div><div data-qr="${esc(c.code)}"></div><b>${esc(c.code)}</b><br>${esc(b.title.slice(0, 40))}</div>`).join('')}</div>`,
      () => document.querySelectorAll('#print [data-qr]').forEach((el) => new QRCode(el, { text: el.dataset.qr, width: 96, height: 96 })));
  };
  if ($('#borrow')) $('#borrow').onclick = attempt(async () => {
    if (!(await modal({ title: 'Borrow this book?', message: 'A copy will be reserved under your name. Pick it up at the library front desk.', ok: 'Borrow' }))) return;
    const r = await api('/borrow', { body: { book_id: b.id } });
    toast(`Borrowed copy ${r.code}. Pick it up at the front desk.`);
    render();
  });
};

routes['book-edit'] = async (id) => {
  if (!isLib()) throw Object.assign(new Error('Only librarians can edit books.'), { status: 403 });
  const [b, f] = await Promise.all([id ? api('/books/' + id) : {}, api('/facets')]);
  const cats = [...new Set(['Educational', 'Entertainment', 'Reference', 'Fiction', 'Non-fiction', ...f.categories.map((c) => c.name)])];
  main.innerHTML = `<p style="margin:0 0 1rem"><a href="${id ? '#/book/' + id : '#/books'}">← Back</a></p>` + head(id ? 'Edit book' : 'Add a book', id ? esc(b.title) : 'Scan or type the ISBN and the details fill in automatically.') + `
    <form id="bf" class="stack" novalidate>
    <div class="card"><h2>1. Find by ISBN</h2>
      <div class="row"><label class="grow">ISBN / Barcode<input name="isbn" value="${esc(b.isbn)}" inputmode="numeric" placeholder="e.g. 978-0-13-235088-4" ${id ? '' : 'autofocus'}></label>
        <button type="button" class="btn" data-scan="isbn">${icon('scan')}Scan</button><button type="button" class="btn" id="lookup">${icon('search')}Fetch details</button></div>
      <p class="muted" style="margin:.6rem 0 0">Details come from Google Books and Open Library. ${id ? '' : 'If this ISBN is already in the library, its record opens instead.'}</p></div>
    <div class="card"><h2>2. Book details</h2><div class="grid">
      <label class="span-all">Title <span class="req">*</span><input name="title" required value="${esc(b.title)}"></label>
      <label>Year published<input name="year" type="number" min="1000" max="2100" value="${esc(b.year)}"></label>
      <label>Edition<input name="edition" value="${esc(b.edition)}" placeholder="e.g. 2nd"></label>
      <label>Publisher<input name="publisher" list="dl-pub" value="${esc(b.publisher)}"></label>
      <label>Category<input name="category" list="dl-cat" value="${esc(b.category)}" placeholder="e.g. Educational"></label>
      <label>No. of copies<input name="copies" type="number" min="0" step="1" value="${esc(b.total_copies ?? 1)}"><span class="hint">Each copy gets its own ID</span></label>
      <label class="span-all">Author(s)<div class="chips" id="authors" data-label="Add author"></div><span class="hint">Press Enter after each name</span></label>
      <label class="span-all">Tags<div class="chips" id="tags" data-label="Add tag"></div><span class="hint">e.g. educational, entertainment, science — used for search and reports</span></label>
      <label class="span-all">Description / Abstract<textarea name="description">${esc(b.description)}</textarea></label>
    </div></div>
    <div class="card"><h2>3. Cover image</h2><div class="row" style="align-items:center"><img id="cov" class="cover big" alt="Cover preview">
      <div class="stack grow"><label>Image URL<input name="cover" type="url" value="${esc(b.cover?.startsWith('data:') ? '' : b.cover)}" placeholder="https://…"></label>
      <label>…or upload a photo<input type="file" id="covfile" accept="image/*"></label>
      <button type="button" class="btn ghost" id="nocov" style="align-self:flex-start">Remove cover</button></div></div></div>
    <datalist id="dl-pub">${f.publishers.map((t) => `<option value="${esc(t.name)}">`).join('')}</datalist>
    <datalist id="dl-cat">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
    <datalist id="dl-tags">${f.tags.map((t) => `<option value="${esc(t.name)}">`).join('')}</datalist>
    <div class="actions"><button class="btn primary">${icon('check')}${id ? 'Save changes' : 'Add book'}</button><a class="btn ghost" href="${id ? '#/book/' + id : '#/books'}">Cancel</a></div>
  </form>`;
  const form = $('#bf');
  let cover = b.cover || ''; // may be a data: URL from an upload, kept out of the URL field
  const split = (s) => (s || '').split('; ').filter(Boolean);
  const authors = chips($('#authors'), split(b.authors));
  const tags = chips($('#tags'), split(b.tags), 'dl-tags');
  const preview = () => { $('#cov').src = cover || ''; $('#cov').style.visibility = cover ? 'visible' : 'hidden'; };
  preview();
  $('#cov').onerror = () => { if (cover) toast("That cover image couldn't be loaded. Check the URL.", 'error'); $('#cov').style.visibility = 'hidden'; };
  form.elements.cover.oninput = () => { cover = form.elements.cover.value.trim(); preview(); };
  $('#nocov').onclick = () => { cover = ''; form.elements.cover.value = ''; $('#covfile').value = ''; preview(); };
  $('#covfile').onchange = attempt(async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
    const img = await createImageBitmap(file).catch(() => { throw new Error("That image couldn't be read. Try a JPG or PNG."); });
    const s = Math.min(1, 400 / img.height), c = document.createElement('canvas');
    c.width = img.width * s; c.height = img.height * s;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    cover = c.toDataURL('image/jpeg', 0.8);
    form.elements.cover.value = '';
    preview();
    toast('Cover image ready — save to keep it.', 'info');
  });
  let lastLookup = '';
  const lookup = attempt(async () => {
    const isbn = form.elements.isbn.value.replace(/[^0-9Xx]/g, '');
    if (!isbn) throw new Error('Enter or scan an ISBN first.');
    if (![10, 13].includes(isbn.length)) throw new Error(`An ISBN has 10 or 13 digits — this one has ${isbn.length}.`);
    lastLookup = isbn;
    const existing = await api('/books?' + qs({ isbn }));
    if (existing.total && existing.rows[0].id !== +id) {
      toast('This ISBN is already in the library — opening its record.', 'info');
      location.hash = '#/book-edit/' + existing.rows[0].id;
      return;
    }
    setBusy($('#lookup'), true);
    try {
      const { sources, ...info } = await api('/isbn/' + isbn);
      if (!sources.length) return toast('No details found online for this ISBN — please fill them in manually.', 'info');
      for (const k of ['title', 'year', 'publisher', 'description']) if (info[k]) form.elements[k].value = info[k];
      if (info.cover) { cover = info.cover; form.elements.cover.value = info.cover; preview(); }
      if (info.authors) authors.set(info.authors);
      if (info.tags) tags.set([...tags.get(), ...info.tags]);
      toast(`Details filled in from ${sources.join(' and ')} — please review them before saving.`);
    } finally { setBusy($('#lookup'), false); }
  });
  $('#lookup').onclick = lookup;
  form.elements.isbn.onchange = () => { if (form.elements.isbn.value.replace(/[^0-9Xx]/g, '') !== lastLookup) lookup(); };
  form.elements.isbn.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); lookup(); } }; // USB scanners send Enter
  form.onsubmit = attempt(async (e) => {
    e.preventDefault();
    if (!form.elements.title.value.trim()) { form.elements.title.focus(); throw new Error('Title is required.'); }
    const copies = form.elements.copies.value;
    if (copies !== '' && !(Number.isInteger(+copies) && +copies >= 0)) { form.elements.copies.focus(); throw new Error('No. of copies must be a whole number (0 or more).'); }
    const r = await api('/books' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', body: { ...fd(form), cover, authors: authors.get(), tags: tags.get() } });
    toast(id ? 'Changes saved.' : 'Book added to the library.');
    location.hash = '#/book/' + r.id;
  });
};

const IMPORT_COLS = ['isbn', 'title', 'authors', 'year', 'edition', 'publisher', 'category', 'tags', 'copies', 'description', 'cover'];
routes.import = () => {
  if (!isLib()) throw Object.assign(new Error('Only librarians can import books.'), { status: 403 });
  main.innerHTML = `<p style="margin:0 0 1rem"><a href="#/books">← Back to books</a></p>` + head('Batch add / update books', 'Import many books at once from Excel or CSV.') + `
    <div class="card"><h2>How it works</h2><ul style="margin:0;padding-left:1.2rem">
      <li>Columns: <code>${IMPORT_COLS.join('</code>, <code>')}</code> — only <code>title</code> is required for new books.</li>
      <li>Rows whose <b>ISBN already exists are updated</b>; only the filled-in columns change. A sheet with just <code>isbn</code> and <code>copies</code> updates inventory.</li>
      <li>Other rows are <b>added</b> as new books. Separate multiple authors or tags with <code>;</code></li></ul>
      <div class="actions" style="margin-top:1rem"><button class="btn" id="tpl">${icon('download')}Download template</button></div></div>
    <div class="card"><h2>Upload file</h2><div class="row"><label class="grow">Excel or CSV file<input type="file" id="file" accept=".xlsx,.xls,.csv"></label>
      <button id="go" class="btn primary" disabled>${icon('upload')}Import</button></div><div id="out" style="margin-top:1rem"></div></div>`;
  let rows = [];
  $('#tpl').onclick = attempt(() => {
    const X = lib('XLSX'), wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([IMPORT_COLS,
      ['9780132350884', 'Clean Code', 'Robert C. Martin', 2008, '1st', 'Prentice Hall', 'Educational', 'programming; software', 3, 'A handbook of agile software craftsmanship', '']]), 'Books');
    X.writeFile(wb, 'book-import-template.xlsx');
  });
  $('#file').onchange = attempt(async (e) => {
    rows = [];
    $('#go').disabled = true;
    $('#out').innerHTML = '';
    const file = e.target.files[0];
    if (!file) return;
    const X = lib('XLSX');
    let wb;
    try { wb = X.read(await file.arrayBuffer()); } catch { throw new Error("That file couldn't be read. Save it as .xlsx or .csv and try again."); }
    rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' }); // raw numbers keep 13-digit ISBNs intact
    if (!rows.length) throw new Error('The first sheet has no rows below the header.');
    const keys = Object.keys(rows[0]).map((k) => k.trim().toLowerCase());
    if (!keys.includes('isbn') && !keys.includes('title')) throw new Error('The file needs at least an "isbn" or "title" column. Download the template to see the format.');
    const show = Object.keys(rows[0]).slice(0, 6);
    $('#out').innerHTML = `<div class="notice">${plural(rows.length, 'row')} ready to import. Preview of the first rows:</div>
      <div class="tbl" style="margin-top:.75rem"><table><thead><tr>${show.map((k) => `<th>${esc(k)}</th>`).join('')}</tr></thead>
      <tbody>${rows.slice(0, 5).map((r) => `<tr>${show.map((k) => `<td>${esc(String(r[k]).slice(0, 40))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    $('#go').disabled = false;
  });
  $('#go').onclick = attempt(async () => {
    if (!rows.length) throw new Error('Choose a file to import first.');
    const total = { added: 0, updated: 0, errors: [] }, CHUNK = 100; // keeps each request under Vercel's body/time limits
    for (let i = 0; i < rows.length; i += CHUNK) {
      $('#out').innerHTML = `<div class="notice">Importing… ${Math.min(i + CHUNK, rows.length)} of ${rows.length}</div>`;
      const r = await api('/books/batch', { body: { rows: rows.slice(i, i + CHUNK), offset: i } });
      total.added += r.added; total.updated += r.updated; total.errors.push(...r.errors);
    }
    $('#out').innerHTML = `<div class="notice ${total.errors.length ? 'bad' : 'ok'}"><b>Added ${total.added}, updated ${total.updated}.</b>
      ${total.errors.length ? `${plural(total.errors.length, 'row')} had problems:<ul>${total.errors.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>
      <p><a href="#/books?sort=newest">View books →</a></p>`;
    toast(`Import finished: ${total.added} added, ${total.updated} updated${total.errors.length ? `, ${total.errors.length} failed` : ''}.`, total.errors.length ? 'error' : 'success');
    rows = [];
    $('#file').value = '';
    $('#go').disabled = true;
  });
};

routes.circulation = async () => {
  if (!isLib()) throw Object.assign(new Error('Only librarians can use the circulation desk.'), { status: 403 });
  main.innerHTML = head('Borrow / Return', 'Scan with a camera or USB scanner, or type the codes.') + `
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(340px,1fr));align-items:start">
      <form id="bor" class="card stack"><h2>${icon('swap')} Borrow</h2>
        <div class="row"><label class="grow">1. Member ID number<input name="id_number" required autofocus placeholder="Scan membership card"></label><button type="button" class="btn" data-scan="id_number">${icon('scan')}Scan card</button></div>
        <div id="mem"></div>
        <div class="row"><label class="grow">2. Copy ID or ISBN<input name="code" required placeholder="Scan book label or barcode"></label><button type="button" class="btn" data-scan="code" data-submit>${icon('scan')}Scan</button></div>
        <button class="btn primary">Borrow book</button></form>
      <form id="ret" class="card stack"><h2>${icon('check')} Return</h2>
        <div class="row"><label class="grow">Copy ID<input name="code" required placeholder="Scan book label"></label><button type="button" class="btn" data-scan="code" data-submit>${icon('scan')}Scan</button></div>
        <button class="btn primary">Return book</button>
        <p class="muted" style="margin:0">Tip: scan a member's card on the left to see and return all their books.</p></form>
    </div><div class="section-title"><h2>Today's activity</h2><a href="#/transactions?from=${today()}">View all →</a></div><div id="today"></div>`;
  const bor = $('#bor');
  const loadToday = async () => { $('#today').innerHTML = table(TX_COLS, (await api('/transactions?' + qs({ from: today(), size: 50 }))).rows, `Transactions ${today()}`, null, 'No transactions yet today.'); };
  let shown = '';
  const showMember = async (force) => {
    const num = bor.elements.id_number.value.trim();
    if (!num) { $('#mem').innerHTML = ''; shown = ''; return; }
    if (num === shown && !force) return;
    shown = num;
    $('#mem').innerHTML = '<div class="skel" style="height:56px"></div>';
    try {
      const m = await api('/members/by-number/' + encodeURIComponent(num));
      const open = m.loans.filter((l) => !l.returned_at);
      $('#mem').innerHTML = `<div class="member-box"><div class="actions" style="justify-content:space-between"><a href="#/member/${m.id}"><b>${esc(fullName(m))}</b></a><span class="badge info">${esc(m.type || 'member')}</span></div>
        ${open.length ? `<div class="muted" style="margin-top:.4rem">${plural(open.length, 'book')} not yet returned:</div>${open.map((l) => `<div class="loan"><span>${esc(l.title)}<div class="sub muted">${esc(l.code)} · since ${esc(l.borrowed_at)}</div></span>
          <button type="button" class="btn sm" data-loan="${l.id}">Return</button></div>`).join('')}` : '<div class="muted" style="margin-top:.25rem">No unreturned books.</div>'}</div>`;
    } catch (e) {
      $('#mem').innerHTML = `<div class="notice bad">${esc(e.message)}</div>`;
    }
  };
  bor.elements.id_number.onchange = () => showMember();
  bor.elements.id_number.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); showMember(); bor.elements.code.focus(); } };
  $('#mem').onclick = attempt(async (e) => {
    const btn = e.target.closest('[data-loan]');
    if (!btn) return;
    const r = await api('/return', { body: { loan_id: +btn.dataset.loan } });
    toast(`Returned "${r.title}" (${r.code}).`);
    await Promise.all([showMember(true), loadToday()]);
  });
  bor.onsubmit = attempt(async (e) => {
    e.preventDefault();
    if (!bor.elements.id_number.value.trim()) { bor.elements.id_number.focus(); throw new Error('Scan or type the member ID first.'); }
    if (!bor.elements.code.value.trim()) { bor.elements.code.focus(); throw new Error('Scan or type the book copy ID or ISBN.'); }
    const r = await api('/borrow', { body: fd(bor) });
    toast(`${r.member} borrowed "${r.title}" (${r.code}).`);
    bor.elements.code.value = '';
    bor.elements.code.focus();
    await Promise.all([showMember(true), loadToday()]);
  });
  $('#ret').onsubmit = attempt(async (e) => {
    e.preventDefault();
    const r = await api('/return', { body: fd(e.target) });
    toast(`${r.member || 'Member'} returned "${r.title}" (${r.code}).`);
    e.target.reset();
    e.target.elements.code.focus();
    await Promise.all([showMember(true), loadToday()]);
  });
  await loadToday();
};

const MEMBER_TYPES = [['', 'Any type'], ['student', 'Student'], ['teacher', 'Teacher'], ['outsider', 'Outsider']];
routes.members = async (_, p) => {
  const d = await api('/members?' + qs(p));
  const active = ['first_name', 'middle_name', 'last_name', 'id_number', 'type', 'from', 'to', 'not_returned'].filter((k) => p[k]);
  main.innerHTML = head('Members', `${plural(d.total, 'member')}${p.q || active.length ? (d.total === 1 ? ' matches' : ' match') + ' your search' : ' registered'}`,
    `<a class="btn primary" href="#/member-edit">${icon('plus')}Add member</a>`) + `
    <form id="filter" class="card">
      <div class="row"><label class="grow">Search<input name="q" type="search" value="${esc(p.q)}" placeholder="Name or ID number"></label>
        <label>Type<select name="type">${opts(MEMBER_TYPES, p.type)}</select></label><button class="btn primary">${icon('search')}Search</button></div>
      <details ${active.filter((k) => k !== 'type').length ? 'open' : ''} style="margin-top:.75rem"><summary class="muted" style="cursor:pointer">More filters</summary><div class="grid" style="margin-top:.75rem">
        <label>First name<input name="first_name" value="${esc(p.first_name)}"></label>
        <label>Middle name<input name="middle_name" value="${esc(p.middle_name)}"></label>
        <label>Last name<input name="last_name" value="${esc(p.last_name)}"></label>
        <label>ID number (exact)<input name="id_number" value="${esc(p.id_number)}"></label>
        <label>Registered from<input type="date" name="from" value="${esc(p.from)}"></label>
        <label>Registered to<input type="date" name="to" value="${esc(p.to)}"></label>
        <label class="check"><input type="checkbox" name="not_returned" value="1" ${p.not_returned ? 'checked' : ''}> Has unreturned books</label>
      </div><div class="row" style="margin-top:.75rem"><button class="btn primary">Apply filters</button><a class="btn ghost" href="#/members">Clear all</a></div></details></form>
    ${table([
      { h: 'ID number', v: (m) => m.id_number, html: (m) => `<a href="#/member/${m.id}" class="num">${esc(m.id_number)}</a>` },
      { h: 'Name', v: (m) => `${m.last_name}, ${m.first_name}${m.middle_name ? ' ' + m.middle_name : ''}`, html: (m) => `<a href="#/member/${m.id}"><b>${esc(m.last_name)}, ${esc(m.first_name)}</b></a>${m.middle_name ? ` <span class="sub">${esc(m.middle_name)}</span>` : ''}` },
      { h: 'Last name', v: (m) => m.last_name, hide: true }, { h: 'First name', v: (m) => m.first_name, hide: true }, { h: 'Middle name', v: (m) => m.middle_name, hide: true },
      { h: 'Type', v: (m) => m.type, html: (m) => m.type ? `<span class="badge">${esc(m.type)}</span>` : '—' },
      { h: 'Registered', v: (m) => m.created_at, cls: 'num' },
      { h: 'Borrowed', v: (m) => m.total_borrowed, cls: 'num' },
      { h: 'Not returned', v: (m) => m.not_returned, html: (m) => m.not_returned ? `<span class="badge bad">${m.not_returned}</span>` : '<span class="muted">0</span>' },
      { h: '', html: (m) => `<span class="actions" style="flex-wrap:nowrap"><a class="btn sm" href="#/card/${m.id}">${icon('card')}Card</a><a class="btn sm" href="#/member-edit/${m.id}">${icon('edit')}Edit</a>
        <button class="btn sm danger" data-del="${m.id}" data-name="${esc(fullName(m))}">Delete</button></span>` },
    ], d.rows, 'Member list', () => api('/members?' + qs({ ...p, page: 1, size: 5000 })).then((r) => r.rows), p.q || active.length ? 'No members match your search.' : 'No members yet — add your first member.')}
    ${d.total ? pager(d, p, 'members') : ''}`;
  bindFilter($('#filter'), 'members');
  main.onclick = attempt(async (e) => {
    const b = e.target.closest('[data-del]');
    if (!b) return;
    if (!(await modal({ title: 'Delete this member?', message: `${b.dataset.name} will be removed. Their past transactions stay in the records.`, ok: 'Delete', danger: true }))) return;
    await api('/members/' + b.dataset.del, { method: 'DELETE' });
    toast(`Deleted ${b.dataset.name}.`);
    render();
  });
};

routes['member-edit'] = async (id) => {
  if (!isLib()) throw Object.assign(new Error('Only librarians can edit members.'), { status: 403 });
  const m = id ? await api('/members/' + id) : {};
  main.innerHTML = `<p style="margin:0 0 1rem"><a href="${id ? '#/member/' + id : '#/members'}">← Back</a></p>` + head(id ? 'Edit member' : 'Register a member', id ? esc(fullName(m)) : 'After saving you can print their QR membership card.') + `
    <form id="mf" class="card" style="max-width:760px"><div class="grid">
      <label>ID number <span class="req">*</span><input name="id_number" required value="${esc(m.id_number)}" ${id ? '' : 'autofocus'}></label>
      <label>Type<select name="type">${opts([['', '—'], ...MEMBER_TYPES.slice(1)], m.type)}</select></label>
      <label>First name <span class="req">*</span><input name="first_name" required value="${esc(m.first_name)}" autocomplete="off"></label>
      <label>Middle name<input name="middle_name" value="${esc(m.middle_name)}" autocomplete="off"></label>
      <label>Last name <span class="req">*</span><input name="last_name" required value="${esc(m.last_name)}" autocomplete="off"></label>
    </div><div class="actions" style="margin-top:1.25rem"><button class="btn primary">${icon('check')}${id ? 'Save changes' : 'Register member'}</button><a class="btn ghost" href="${id ? '#/member/' + id : '#/members'}">Cancel</a></div></form>`;
  $('#mf').onsubmit = attempt(async (e) => {
    e.preventDefault();
    const missing = [...e.target.querySelectorAll('[required]')].find((i) => !i.value.trim());
    if (missing) { missing.focus(); throw new Error('Please fill in the required fields.'); }
    const r = await api('/members' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', body: fd(e.target) });
    toast(id ? 'Member updated.' : 'Member registered.');
    location.hash = id ? '#/member/' + id : '#/card/' + r.id;
  });
};

routes.member = async (id) => {
  const m = await api('/members/' + id);
  const open = m.loans.filter((l) => !l.returned_at);
  const loanCols = [
    { h: 'Book', v: (l) => l.title, html: (l) => `<a href="#/book/${l.book_id}">${esc(l.title)}</a>` },
    { h: 'Copy ID', v: (l) => l.code, cls: 'num' },
    { h: 'Borrowed', v: (l) => l.borrowed_at, cls: 'num' },
    { h: 'Returned', v: (l) => l.returned_at || 'Not returned', html: returnedCell },
  ];
  const mine = me?.member_id === m.id;
  main.innerHTML = (isLib() ? `<p style="margin:0 0 1rem"><a href="#/members">← Back to members</a></p>` : '') + `<div class="card"><div class="page-head" style="margin:0">
      <div><h1>${esc(fullName(m))}</h1><p class="muted">${esc(m.id_number)} · ${m.type ? `<span class="badge">${esc(m.type)}</span>` : 'member'} · registered ${esc(m.created_at.slice(0, 10))}</p></div>
      <div class="actions no-print"><a class="btn" href="#/card/${m.id}">${icon('card')}Membership card</a>${isLib() ? `<a class="btn" href="#/transactions?member_id=${m.id}">${icon('list')}Transactions</a><a class="btn primary" href="#/member-edit/${m.id}">${icon('edit')}Edit</a>` : ''}</div></div></div>
    <div class="stats">
      <div class="stat"><b>${m.total_borrowed}</b><span>Books borrowed</span></div>
      <div class="stat"><b style="${m.not_returned ? 'color:var(--bad)' : ''}">${m.not_returned}</b><span>Not returned</span></div>
      <div class="stat"><b>${m.most_read.length}</b><span>Different titles read</span></div></div>
    <div class="card"><h2>${mine ? 'Your favorite' : 'Preferred'} tags</h2>${m.preferred_tags.map((t) => `<a class="pill" href="#/books?tag=${encodeURIComponent(t.tag)}">${esc(t.tag)} · ${t.times}</a>`).join('') || '<span class="muted">Appears after borrowing tagged books.</span>'}</div>
    <div class="section-title"><h2>Books not returned</h2></div>${table(loanCols, open, `Not returned - ${fullName(m)}`, null, 'All books are returned. 🎉')}
    <div class="section-title"><h2>Most read books</h2></div>${table([
      { h: 'Book', v: (b) => b.title, html: (b) => `<a href="#/book/${b.id}">${esc(b.title)}</a>` }, { h: 'Times borrowed', v: (b) => b.times, cls: 'num' },
    ], m.most_read, `Most read - ${fullName(m)}`, null, 'No books borrowed yet.')}
    <div class="section-title"><h2>Borrowing history</h2></div>${table(loanCols, m.loans, `Borrowing history - ${fullName(m)}`, null, 'No borrowing history yet.')}`;
};

routes.card = async (id) => {
  const m = await api('/members/' + id);
  main.innerHTML = `<p class="no-print" style="margin:0 0 1rem"><a href="#/member/${m.id}">← Back to profile</a></p>`
    + `<div class="no-print">${head('Membership card', 'Print this card and give it to the member. Scanning its QR code fills in their ID at the desk.', `<button class="btn primary" id="print-card">${icon('printer')}Print card</button>`)}</div>
    <div class="member-card"><div class="top"><span>ACLC LIBRARY</span><span>MEMBER</span></div><div class="body"><div id="qr"></div>
      <div><div class="name">${esc(fullName(m))}</div><div class="num">${esc(m.id_number)}</div><div class="muted" style="text-transform:capitalize">${esc(m.type || 'member')}</div>
      <div class="muted" style="font-size:.7rem">Member since ${esc(m.created_at.slice(0, 10))}</div></div></div><div class="stripe"></div></div>`;
  $('#print-card').onclick = () => window.print();
  new (lib('QRCode'))($('#qr'), { text: m.id_number, width: 100, height: 100 });
};

routes.transactions = async (_, p) => {
  const d = await api('/transactions?' + qs(p));
  main.innerHTML = head('Transactions', `${plural(d.total, 'transaction')}${Object.keys(p).some((k) => !['page', 'size'].includes(k)) ? (d.total === 1 ? ' matches' : ' match') + ' your filters' : ' recorded'}`) + `
    <form id="filter" class="card"><div class="grid">
      <label>Transaction ID<input name="id" value="${esc(p.id)}" placeholder="TX-000123"></label>
      <label>Type<select name="type">${opts([['', 'Any type'], ...TX_TYPES.map((t) => [t, t])], p.type)}</select></label>
      <label>From<input type="date" name="from" value="${esc(p.from)}"></label>
      <label>To<input type="date" name="to" value="${esc(p.to)}"></label>
      <label>Member<input name="member" value="${esc(p.member)}" placeholder="Name or ID number"></label>
      <label>Book<input name="book" value="${esc(p.book)}" placeholder="Title, ISBN or copy ID"></label>
      ${p.member_id ? `<input type="hidden" name="member_id" value="${esc(p.member_id)}">` : ''}${p.book_id ? `<input type="hidden" name="book_id" value="${esc(p.book_id)}">` : ''}
    </div>${p.member_id || p.book_id ? '<p class="notice" style="margin:.9rem 0 0">Showing transactions for one ' + (p.member_id ? 'member' : 'book') + '. <a href="#/transactions">Show all</a></p>' : ''}
    <div class="row" style="margin-top:.9rem"><button class="btn primary">${icon('search')}Search</button><a class="btn ghost" href="#/transactions">Clear</a></div></form>
    ${table(TX_COLS, d.rows, 'Transactions', () => api('/transactions?' + qs({ ...p, page: 1, size: 5000 })).then((r) => r.rows), 'No transactions match your filters.')}
    ${d.total ? pager(d, p, 'transactions') : ''}`;
  bindFilter($('#filter'), 'transactions');
  $('#filter').addEventListener('submit', (e) => {
    const { from, to } = fd(e.target);
    if (from && to && from > to) { e.preventDefault(); e.stopImmediatePropagation(); toast('"From" date must be before the "To" date.', 'error'); }
  }, { capture: true });
};

routes.reports = async (_, p) => {
  const by = p.by || 'category', period = p.period || 'day';
  if (p.from && p.to && p.from > p.to) throw Object.assign(new Error('"From" date must be before the "To" date.'), { status: 400 });
  const [s, b, t] = await Promise.all([api('/stats'), api('/reports/books?by=' + by), api('/reports/transactions?' + qs({ period, from: p.from, to: p.to }))]);
  const byLabel = { category: 'Category', tag: 'Tag', year: 'Year published', publisher: 'Publisher' }[by];
  const max = Math.max(1, ...b.groups.map((g) => g.titles));
  const tmax = Math.max(1, ...t.map((r) => r.total));
  main.innerHTML = head('Reports', 'Every table can be exported to Excel or PDF.') + `
    <div class="stats"><div class="stat"><b>${s.books}</b><span>Titles</span></div><div class="stat"><b>${s.copies}</b><span>Copies</span></div>
      <div class="stat"><b>${s.borrowed}</b><span>Borrowed now</span></div><div class="stat"><b>${s.members}</b><span>Members</span></div>
      <div class="stat"><b>${s.today}</b><span>Transactions today</span></div></div>
    <div class="card"><div class="section-title" style="margin-top:0"><h2>Books by ${byLabel.toLowerCase()}</h2>
      <form id="bf" class="row"><input type="hidden" name="period" value="${esc(period)}"><input type="hidden" name="from" value="${esc(p.from)}"><input type="hidden" name="to" value="${esc(p.to)}">
        <select name="by" aria-label="Group books by" onchange="this.form.requestSubmit()">${opts([['category', 'By category'], ['tag', 'By tag'], ['year', 'By year published'], ['publisher', 'By publisher']], by)}</select></form></div>
      <p class="muted" style="margin-top:0">Totals: ${plural(b.totals.titles, 'title')} · ${plural(b.totals.copies, 'copy').replace('copys', 'copies')} · ${b.totals.borrowed} borrowed. Click a group to see its books.</p>
      ${table([
        { h: byLabel, v: (g) => g.name ?? '(none)', html: (g) => g.name == null ? '<span class="muted">(none)</span>' : `<a href="#/books?${by}=${encodeURIComponent(g.name)}">${esc(g.name)}</a>` },
        { h: 'Titles', v: (g) => g.titles, cls: 'num' }, { h: '', html: (g) => `<div class="bar"><span style="width:${(g.titles / max) * 100}%"></span></div>` },
        { h: 'Copies', v: (g) => g.copies, cls: 'num' }, { h: 'Borrowed', v: (g) => g.borrowed, cls: 'num' },
      ], b.groups, `Books by ${byLabel}`, null, 'No books yet.')}</div>
    <div class="card"><div class="section-title" style="margin-top:0"><h2>Transactions</h2><a href="#/transactions?${qs({ from: p.from, to: p.to })}">View detailed list →</a></div>
      <form id="tf" class="row"><input type="hidden" name="by" value="${esc(by)}">
        <label>Group per<select name="period">${opts([['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']], period)}</select></label>
        <label>From<input type="date" name="from" value="${esc(p.from)}"></label><label>To<input type="date" name="to" value="${esc(p.to)}"></label>
        <button class="btn primary">Show</button>${p.from || p.to ? `<a class="btn ghost" href="#/reports?${qs({ by, period })}">Clear dates</a>` : ''}</form>
      <div style="margin-top:.5rem">${table([
        { h: { day: 'Day', week: 'Week', month: 'Month', year: 'Year' }[period], v: (r) => r.period, cls: 'num' }, { h: 'Total', v: (r) => r.total, cls: 'num' },
        { h: '', html: (r) => `<div class="bar"><span style="width:${(r.total / tmax) * 100}%"></span></div>` },
        { h: 'Borrows', v: (r) => r.borrows, cls: 'num' }, { h: 'Returns', v: (r) => r.returns, cls: 'num' }, { h: 'Other', v: (r) => r.others, cls: 'num' },
      ], t, `Transactions per ${period}`, null, 'No transactions in this range.')}</div></div>
    <div class="quick">
      <a href="#/books"><span class="ic">${icon('book')}</span><span>Full book list<small>Filter, then export</small></span></a>
      <a href="#/members"><span class="ic">${icon('users')}</span><span>All members<small>Open one for full history</small></span></a>
      <a href="#/members?not_returned=1"><span class="ic">${icon('alert')}</span><span>Unreturned books<small>Members with open loans</small></span></a></div>`;
  bindFilter($('#bf'), 'reports');
  bindFilter($('#tf'), 'reports');
};

routes.users = async () => {
  if (!isLib()) throw Object.assign(new Error('Only librarians can manage accounts.'), { status: 403 });
  const users = await api('/users');
  main.innerHTML = head('User accounts', 'Librarians manage everything. Members can browse, borrow and see their own profile.') + `
    <form id="uf" class="card"><h2>Create an account</h2><div class="grid">
      <label>Username <span class="req">*</span><input name="username" required autocomplete="off"></label>
      <label>Password <span class="req">*</span><input name="password" type="password" required minlength="6" autocomplete="new-password"><span class="hint">At least 6 characters</span></label>
      <label>Role<select name="role" id="role">${opts([['member', 'Member'], ['librarian', 'Librarian']])}</select></label>
      <label id="idn">Member ID number <span class="req">*</span><input name="id_number" placeholder="Must be a registered member"></label>
    </div><button class="btn primary" style="margin-top:1rem">${icon('plus')}Create account</button></form>
    ${table([
      { h: 'Username', v: (u) => u.username, html: (u) => `<b>${esc(u.username)}</b>${u.id === me.id ? ' <span class="badge info">you</span>' : ''}` },
      { h: 'Role', v: (u) => u.role, html: (u) => `<span class="badge ${u.role === 'librarian' ? 'info' : ''}">${esc(u.role)}</span>` },
      { h: 'Member', v: (u) => u.member, html: (u) => u.member_id ? `<a href="#/member/${u.member_id}">${esc(u.member)}</a> <span class="sub">${esc(u.id_number)}</span>` : '<span class="muted">—</span>' },
      { h: '', html: (u) => `<span class="actions" style="flex-wrap:nowrap"><button class="btn sm" data-pw="${u.id}" data-name="${esc(u.username)}">Reset password</button>
        ${u.id === me.id ? '' : `<button class="btn sm danger" data-del="${u.id}" data-name="${esc(u.username)}">Delete</button>`}</span>` },
    ], users, 'Users')}`;
  const syncRole = () => { $('#idn').style.display = $('#role').value === 'member' ? '' : 'none'; };
  $('#role').onchange = syncRole;
  syncRole();
  $('#uf').onsubmit = attempt(async (e) => {
    e.preventDefault();
    const d = fd(e.target);
    if (!d.username.trim()) throw new Error('Username is required.');
    if (d.password.length < 6) throw new Error('Password must be at least 6 characters.');
    if (d.role === 'member' && !d.id_number.trim()) throw new Error('Enter the member ID number to link this account to.');
    await api('/users', { body: d });
    toast(`Account "${d.username}" created.`);
    render();
  });
  main.onclick = attempt(async (e) => {
    const b = e.target.closest('[data-pw],[data-del]');
    if (!b) return;
    if (b.dataset.pw) {
      const pw = await modal({ title: `Reset password for ${b.dataset.name}`, message: 'They will be signed out of other devices.', input: { label: 'New password (6+ characters)', type: 'password', minlength: 6 }, ok: 'Reset password' });
      if (!pw) return;
      await api(`/users/${b.dataset.pw}/password`, { method: 'PUT', body: { password: pw } });
      toast(`Password reset for ${b.dataset.name}.`);
    } else {
      if (!(await modal({ title: `Delete account "${b.dataset.name}"?`, message: 'They will no longer be able to log in. Member records are not affected.', ok: 'Delete', danger: true }))) return;
      await api('/users/' + b.dataset.del, { method: 'DELETE' });
      toast(`Deleted account "${b.dataset.name}".`);
      render();
    }
  });
};

routes.profile = async () => {
  if (!me) throw Object.assign(new Error('Please log in first.'), { status: 401 });
  if (me.member_id) await routes.member(me.member_id);
  else main.innerHTML = head('My account', `Logged in as <b>${esc(me.username)}</b> (librarian).`);
  main.insertAdjacentHTML('beforeend', `<form id="pw" class="card no-print" style="max-width:460px;margin-top:1.25rem"><h2>Change password</h2><div class="stack">
    <label>New password<input type="password" name="password" required minlength="6" autocomplete="new-password"><span class="hint">At least 6 characters</span></label>
    <label>Confirm new password<input type="password" name="confirm" required autocomplete="new-password"></label>
    <button class="btn primary">Change password</button></div></form>`);
  $('#pw').onsubmit = attempt(async (e) => {
    e.preventDefault();
    const { password, confirm } = fd(e.target);
    if (password.length < 6) throw new Error('Password must be at least 6 characters.');
    if (password !== confirm) throw new Error("The two passwords don't match.");
    await api(`/users/${me.id}/password`, { method: 'PUT', body: { password } });
    e.target.reset();
    toast('Password changed. Other devices have been signed out.');
  });
};

// ---------- help & setup guide ----------
const GUIDE = [
  ['start', 'Getting started', `
    <p>The ACLC Library System keeps track of books, each physical copy, members, and every borrow/return. Three kinds of people use it:</p>
    <div class="tbl"><table><thead><tr><th>Role</th><th>Can do</th><th>How they get in</th></tr></thead><tbody>
      <tr><td><span class="badge info">Librarian</span></td><td>Everything: books, inventory, borrow/return, members, transactions, reports, user accounts</td><td>Account created by another librarian (first one: <code>admin</code>)</td></tr>
      <tr><td><span class="badge">Member</span></td><td>Browse the catalog, borrow available books, see their own profile and history</td><td>Librarian creates a login linked to their member ID</td></tr>
      <tr><td><span class="badge">Guest</span></td><td>Browse and search the catalog, see which books are available</td><td>No login needed</td></tr></tbody></table></div>`],
  ['setup', 'Setup & deployment (one time)', `
    <p>The app runs on <b>Vercel</b> (website + API) with a <b>Supabase</b> Postgres database. Both have free tiers. You need <a href="https://nodejs.org" target="_blank" rel="noopener">Node.js 22.9+</a> on your computer for step 3.</p>
    <ol class="steps">
      <li><b>Create the database.</b> Sign in at <a href="https://supabase.com" target="_blank" rel="noopener">supabase.com</a> → <i>New project</i>. Pick the region <i>Southeast Asia (Singapore)</i> and write down the database password.</li>
      <li><b>Copy the connection string.</b> In the project, click <i>Connect</i> → <i>Transaction pooler</i> (port <code>6543</code>). Copy the URI and replace <code>[YOUR-PASSWORD]</code> with your database password.</li>
      <li><b>Create the tables and first account.</b> In the project folder, copy <code>.env.example</code> to <code>.env</code> and paste the URI as <code>DATABASE_URL</code>. Then run:
        <pre>npm install
npm run setup</pre>This creates the tables and the librarian account <code>admin</code>, and <b>prints its password once</b> — copy it. It is safe to run again. (To choose the password yourself, set <code>ADMIN_PASSWORD</code> in <code>.env</code> first.)</li>
      <li><b>Deploy to Vercel.</b> Push the project to GitHub. At <a href="https://vercel.com/new" target="_blank" rel="noopener">vercel.com/new</a>, import the repository, keep <i>Framework Preset: Other</i>, add the environment variable <code>DATABASE_URL</code> (same value as in <code>.env</code>), and click <i>Deploy</i>.</li>
      <li><b>Recommended — ISBN auto-fill key.</b> Google's free keyless quota is shared worldwide and often runs out. In <a href="https://console.cloud.google.com/apis/library/books.googleapis.com" target="_blank" rel="noopener">Google Cloud Console</a> enable the <i>Books API</i>, create an API key, and add it in Vercel as <code>GOOGLE_BOOKS_API_KEY</code> (and in <code>.env</code> locally). Without it, auto-fill falls back to Open Library only.</li>
      <li><b>Match the regions.</b> In Vercel → <i>Project Settings</i> → <i>Functions</i>, set the region to <i>Singapore (sin1)</i> so the app sits next to the database. Redeploy.</li>
      <li><b>First login.</b> Open your Vercel URL, log in as <code>admin</code> with the password from step 3, then go to <i>My Account</i> and <b>change the password immediately</b>.</li>
    </ol>
    <div class="notice"><b>Running it on your own computer:</b> with <code>.env</code> in place, run <code>npm start</code> and open <code>http://localhost:3000</code>. Run <code>npm test</code> to check that everything works (no database needed for tests).</div>
    <div class="notice" style="margin-top:.75rem"><b>Backups:</b> Supabase backs up the database daily on paid plans. On the free plan, export regularly from <i>Reports</i> or use <i>Database → Backups</i> in Supabase.</div>`],
  ['books', 'Adding & managing books', `
    <ol class="steps">
      <li>Go to <i>Books</i> → <i>Add book</i>.</li>
      <li><b>Scan the ISBN barcode</b> (camera button or USB scanner) or type it. Title, authors, publisher, year, description, tags and cover fill in automatically from Google Books / Open Library. If the ISBN already exists, its record opens for editing instead — so scanning is also the quickest way to <b>update</b> a book.</li>
      <li>Check the details, set the <b>Category</b> (e.g. <i>Educational</i>, <i>Entertainment</i>) and add <b>Tags</b> — press Enter after each. Add every author so the book can be found by any of them.</li>
      <li>Set <b>No. of copies</b>. Every copy gets its own ID like <code>B00012-3</code>. Lowering the number retires available copies; borrowed copies can't be removed.</li>
      <li>Save, then open the book and click <i>Copy labels</i> to print a QR sticker for each copy.</li>
    </ol>
    <p><b>Searching:</b> the search box looks at title, author, ISBN, tag and publisher. <i>More filters</i> narrows by ISBN, author, tag, category, publisher, edition, year and stock. Click any tag to see all books with it.</p>
    <p><b>Archiving:</b> <i>Archive</i> hides a book (all copies must be returned first). Find it again with <i>More filters → Status: Archived</i> and click <i>Restore</i>.</p>`],
  ['batch', 'Batch add & inventory updates', `
    <ol class="steps">
      <li>Go to <i>Books</i> → <i>Batch add / update</i> and click <i>Download template</i>.</li>
      <li>Fill one book per row in Excel. Separate multiple authors or tags with <code>;</code>.</li>
      <li>Upload the file, check the preview, and click <i>Import</i>.</li>
    </ol>
    <p>Rows with an ISBN that's <b>already in the library are updated</b> — only the cells you filled in change. To update inventory counts, a sheet with just <code>isbn</code> and <code>copies</code> columns is enough. Rows with problems are listed after the import; the others are still saved.</p>`],
  ['members', 'Members & membership cards', `
    <ol class="steps">
      <li><i>Members</i> → <i>Add member</i>: enter the ID number, names and type (student, teacher or outsider).</li>
      <li>After saving, the membership card opens. Click <i>Print card</i> — it is ID-card size (CR80). The QR code holds the member's ID number.</li>
      <li>To let a member log in, go to <i>User Accounts</i>, choose role <i>Member</i>, and enter their ID number.</li>
    </ol>
    <p>Open a member to see their profile: books borrowed, books not returned, most-read books and preferred tags. Search members by name, ID, type or registration date.</p>`],
  ['circulation', 'Borrowing & returning', `
    <p>Use <i>Borrow / Return</i> at the front desk.</p>
    <ol class="steps">
      <li><b>Borrow:</b> scan the member's card — their name and any unreturned books appear. Then scan the book's copy label (or its ISBN barcode — the first available copy is used). The book is lent immediately.</li>
      <li><b>Return:</b> scan the copy label in the Return box, or click <i>Return</i> next to a book in the member's list.</li>
    </ol>
    <p>Members who are logged in can also click <i>Borrow</i> on an available book; they then pick it up at the desk. Every borrow and return is recorded with its date.</p>`],
  ['records', 'Transactions & reports', `
    <p><b>Transactions</b> lists every action (borrow, return, add/update/archive book, add/update/delete member) with an ID like <code>TX-000123</code>. Search by ID, date range, member, book or type.</p>
    <p><b>Reports</b> shows totals, books grouped by category, tag, year or publisher, and transactions per day, week, month or year for any date range.</p>
    <p><b>Exporting:</b> every table has <i>Excel</i> and <i>PDF</i> buttons. Excel downloads an .xlsx file with all matching rows. PDF opens the print window — choose <i>Save as PDF</i> as the printer.</p>`],
  ['hardware', 'Scanners & printing', `
    <ul>
      <li><b>USB barcode scanners</b> work everywhere: click a field and scan — the scanner types the code and presses Enter.</li>
      <li><b>Phone or laptop camera</b> scanning needs the site to be opened over <code>https://</code> (Vercel does this) or on <code>localhost</code>. Allow camera access when the browser asks.</li>
      <li><b>Cards and labels</b> print from the browser. In the print window set margins to <i>None</i> and scale to 100%.</li>
    </ul>`],
  ['faq', 'Troubleshooting', `
    <dl class="facts">
      <dt>"DATABASE_URL is not set"</dt><dd>Add the variable in Vercel → Settings → Environment Variables (or in <code>.env</code> locally), then redeploy.</dd>
      <dt>Login works locally but not on Vercel</dt><dd>Check that you ran <code>npm run setup</code> against the same Supabase database that Vercel uses.</dd>
      <dt>"Your session has expired"</dt><dd>Sessions last 30 days, and changing a password signs out other devices. Log in again.</dd>
      <dt>Camera doesn't open</dt><dd>Use the https:// address and allow camera permission, or use a USB scanner / type the code.</dd>
      <dt>ISBN details not found or wrong</dt><dd>Add <code>GOOGLE_BOOKS_API_KEY</code> (see Setup). Some local or older books aren't in online catalogs, and community data can be wrong — always review auto-filled details before saving.</dd>
      <dt>"Can't reach the server"</dt><dd>Check the internet connection. Nothing was saved; try again once you're back online.</dd>
      <dt>Forgot the admin password</dt><dd>Another librarian can reset it under <i>User Accounts</i>. If no librarian can log in, delete the rows in the <code>users</code> table in Supabase and run <code>npm run setup</code> again to recreate <code>admin</code>.</dd>
    </dl>`],
];

routes.guide = (_, p) => {
  main.innerHTML = head('Help & Guide', 'How to set up the system and how to use it day to day.') + `
    <div class="guide"><nav class="card toc" aria-label="Guide sections"><b>On this page</b>${GUIDE.map(([id, t]) => `<a href="#/guide?s=${id}">${t}</a>`).join('')}</nav>
    <div>${GUIDE.map(([id, t, body]) => `<section class="card" id="g-${id}"><h2>${t}</h2>${body}</section>`).join('')}</div></div>`;
  if (p.s) document.getElementById('g-' + p.s)?.scrollIntoView();
};

// ---------- boot ----------
$('#menu').innerHTML = icon('menu');
$('#menu').onclick = () => { const open = document.body.classList.toggle('nav-open'); $('#menu').setAttribute('aria-expanded', open); };
$('#scrim').onclick = () => document.body.classList.remove('nav-open');
(async () => {
  try { me = (await api('/me')).user || null; } catch (e) { handleError(e); }
  window.onhashchange = render;
  render();
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}); // PWA: installable + offline shell
