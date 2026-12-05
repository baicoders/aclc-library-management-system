'use client';
// Shared page building blocks: data loading, page states, tables with export, pager, badges, inputs.
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { esc, fd, plural, qs, split, today, txId, type ApiError, type Row } from '@/lib/util';
import { auth, handleError, nav, printHtml, scan, setBusy, toast } from './feedback';
import { Icon, type IconName } from './icons';

// ---------- page plumbing ----------
export const useTitle = (label: string) => useEffect(() => { document.title = `${label} · ACLC Library`; }, [label]);

// Current URL query as a plain object (filters, paging).
export function useQuery() {
  const sp = useSearchParams();
  return Object.fromEntries(sp?.entries() ?? []) as Record<string, string>;
}

// Filter forms: submitting puts the non-empty fields into the URL.
export function useFilterSubmit(path: string) {
  const router = useRouter();
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    router.push(`${path}?${qs(fd(e.currentTarget))}`);
  };
}

type Load<T> = { data?: T; error?: ApiError; reload: () => void };
// Loads data whenever `key` changes; reload() refetches while keeping the current data on screen.
export function useLoad<T>(fn: () => Promise<T>, key: string): Load<T> {
  const [s, set] = useState<{ data?: T; error?: ApiError; key?: string }>({});
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    fn().then((data) => live && set({ data, key }), (error) => live && set({ error, key }));
    return () => { live = false; };
  }, [key, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = s.key === key ? s : {}; // never show the previous page's data under a new key
  return { ...fresh, reload: () => setN((x) => x + 1) };
}

// Renders skeleton while loading, an error state with Retry on failure, else children(data).
export function Loader<T>({ load, children }: { load: Load<T>; children: (d: T) => ReactNode }) {
  const e = load.error;
  useEffect(() => {
    if (e?.status === 401) { if (auth.get().me) handleError(e); else nav.go('/login'); }
  }, [e]);
  if (e) {
    if (e.status === 401) return <Skeleton />;
    return (
      <State icon={e.offline ? 'wifi' : 'alert'} cls="err" title={e.status === 404 ? 'Not found' : e.status === 403 ? 'No access' : "Couldn't load this page"} msg={e.message}>
        <button className="btn primary" onClick={load.reload}>Try again</button> <Link className="btn" href="/">Go home</Link>
      </State>
    );
  }
  return load.data === undefined ? <Skeleton /> : <>{children(load.data)}</>;
}

export const Skeleton = () => (
  <><div className="skel" style={{ height: 34, width: 240, marginBottom: '1.25rem' }} /><div className="skel" style={{ height: 90, marginBottom: '1rem' }} /><div className="skel" style={{ height: 320 }} /></>
);

export const PageHead = ({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) => (
  <div className="page-head">
    <div><h1>{title}</h1>{sub && <p className="muted">{sub}</p>}</div>
    {actions && <div className="actions">{actions}</div>}
  </div>
);

export const State = ({ icon, title, msg, children, cls = '' }: { icon: IconName; title: string; msg: string; children?: ReactNode; cls?: string }) => (
  <div className={`state ${cls}`}><div className="ic"><Icon name={icon} /></div><h2>{title}</h2><p>{msg}</p>{children}</div>
);

export const Options = ({ list }: { list: [string | number, string][] }) => <>{list.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</>;

// ---------- badges, covers ----------
export function Cover({ b, cls = '' }: { b: Row; cls?: string }) {
  const [broken, setBroken] = useState(false);
  return b.cover && !broken
    ? <img className={`cover ${cls}`} src={b.cover} alt="" loading="lazy" onError={() => setBroken(true)} />
    : <div className={`cover ${cls}`}><Icon name="book" /></div>;
}
export const Pills = ({ s, k }: { s?: string | null; k: string }) => (
  <>{split(s).map((t) => <Link key={t} className="pill" href={`/books?${k}=${encodeURIComponent(t)}`}>{t}</Link>)}</>
);
export const Stock = ({ b }: { b: Row }) => b.available
  ? <span className="badge ok">{b.available} of {b.total_copies} available</span>
  : <span className="badge bad">{b.total_copies ? 'All borrowed' : 'No copies'}</span>;
export const StatusBadge = ({ s }: { s: string }) => <span className={`badge ${s === 'available' ? 'ok' : s === 'borrowed' ? 'bad' : ''}`}>{s}</span>;
export const Returned = ({ l }: { l: Row }) => (l.returned_at ? <>{l.returned_at}</> : <span className="badge bad">Not returned</span>);
export const TxBadge = ({ t }: { t: string }) => (
  <span className={`badge ${t === 'Borrow' ? 'info' : t === 'Return' ? 'ok' : /Archive|Delete/.test(t) ? 'bad' : ''}`}>{t}</span>
);

// ---------- tables with Excel / PDF export ----------
// v: export value (omit for display-only columns), render: cell content (defaults to v), hide: export-only.
export type Col<T = Row> = { h: string; v?: (r: T) => unknown; render?: (r: T) => ReactNode; hide?: boolean; cls?: string };

export const TX_COLS: Col[] = [
  { h: 'Transaction ID', v: (t) => txId(t.id), cls: 'num' },
  { h: 'Date', v: (t) => t.date, cls: 'num' },
  { h: 'Type', v: (t) => t.type, render: (t) => <TxBadge t={t.type} /> },
  { h: 'Description', v: (t) => t.description },
  { h: 'Member', v: (t) => t.member, render: (t) => (t.member_id && t.member ? <Link href={`/members/${t.member_id}`}>{t.member}</Link> : null) },
  { h: 'Book', v: (t) => t.title, render: (t) => (t.book_id && t.title ? <Link href={`/books/${t.book_id}`}>{t.title}</Link> : null) },
  { h: 'Copy ID', v: (t) => t.code, cls: 'num' },
  { h: 'By', v: (t) => t.username },
];

// `all` fetches every matching row for export (when the table shows only one page).
export function Table<T extends Row>({ cols, rows, title, all, empty = 'No records found.' }:
  { cols: Col<T>[]; rows: T[]; title: string; all?: () => Promise<T[]>; empty?: string }) {
  const shown = cols.filter((c) => !c.hide);
  const exp = async (e: React.MouseEvent<HTMLButtonElement>, kind: 'xls' | 'pdf') => {
    const btn = e.currentTarget;
    setBusy(btn, true);
    try {
      const data = all ? await all() : rows;
      const ec = cols.filter((c) => c.v);
      const aoa = [ec.map((c) => c.h), ...data.map((r) => ec.map((c) => c.v!(r) ?? ''))];
      if (kind === 'xls') {
        const X = await import('xlsx');
        const wb = X.utils.book_new();
        X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(aoa), 'Report');
        X.writeFile(wb, `${title} ${today()}.xlsx`);
        toast(`Exported ${plural(data.length, 'row')} to Excel.`);
      } else {
        printHtml(`<h2>ACLC Library — ${esc(title)}</h2><p class="muted">Generated ${new Date().toLocaleString()} · ${plural(data.length, 'record')}</p>
          <table><thead><tr>${aoa[0].map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${aoa.slice(1).map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      }
    } catch (err) { handleError(err); } finally { setBusy(btn, false); }
  };
  return (
    <>
      <div className="tools"><span className="muted" />
        <span className="actions">
          <button className="btn sm" disabled={!rows.length} onClick={(e) => exp(e, 'xls')}><Icon name="download" />Excel</button>
          <button className="btn sm" disabled={!rows.length} onClick={(e) => exp(e, 'pdf')}><Icon name="printer" />PDF</button>
        </span>
      </div>
      <div className="tbl"><table>
        <thead><tr>{shown.map((c, i) => <th key={i}>{c.h}</th>)}</tr></thead>
        <tbody>
          {rows.length ? rows.map((r, i) => (
            <tr key={r.id ?? i}>{shown.map((c, j) => <td key={j} className={c.cls}>{c.render ? c.render(r) : String(c.v?.(r) ?? '')}</td>)}</tr>
          )) : <tr><td className="empty" colSpan={shown.length}>{empty}</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}

export function Pager({ d }: { d: { total: number; page: number; size: number } }) {
  const path = usePathname() ?? '/', params = useQuery(), router = useRouter();
  const pages = Math.max(1, Math.ceil(d.total / d.size));
  const go = (p: number) => `${path}?${qs({ ...params, page: p })}`;
  const nums = [...new Set([1, d.page - 1, d.page, d.page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const from = d.total ? (d.page - 1) * d.size + 1 : 0, to = Math.min(d.page * d.size, d.total);
  return (
    <nav className="pager" aria-label="Pagination">
      <span className="muted">Showing {from}–{to} of {d.total}</span>
      <span className="pgs">
        <Link className={`pg ${d.page > 1 ? '' : 'off'}`} href={go(d.page - 1)} aria-label="Previous page">‹</Link>
        {nums.map((n, i) => (
          <span key={n} style={{ display: 'contents' }}>
            {i > 0 && n - nums[i - 1] > 1 && <span className="muted">…</span>}
            {n === d.page ? <span className="pg on" aria-current="page">{n}</span> : <Link className="pg" href={go(n)}>{n}</Link>}
          </span>
        ))}
        <Link className={`pg ${d.page < pages ? '' : 'off'}`} href={go(d.page + 1)} aria-label="Next page">›</Link>
      </span>
      <select aria-label="Rows per page" value={d.size} onChange={(e) => router.push(`${path}?${qs({ ...params, size: e.target.value, page: 1 })}`)}>
        <Options list={[10, 20, 50, 100].map((n) => [n, `${n} per page`])} />
      </select>
    </nav>
  );
}

// ---------- inputs ----------
// Multi-value input (authors, tags): Enter or ";" adds a chip, Backspace on empty removes the last,
// leaving the field adds whatever was typed.
export function Chips({ value, onChange, label, listId }: { value: string[]; onChange: (v: string[]) => void; label: string; listId?: string }) {
  const [text, setText] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const add = (v: string) => { v = v.trim(); if (v && !value.includes(v)) onChange([...value, v]); setText(''); };
  return (
    <div className="chips" onClick={(e) => e.target === e.currentTarget && ref.current?.focus()}>
      {value.map((v, i) => (
        <span className="pill" key={v}>{v}<button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>×</button></span>
      ))}
      <input ref={ref} list={listId} value={text} aria-label={label} placeholder={value.length ? 'Add another…' : 'Type, then press Enter'}
        onChange={(e) => setText(e.target.value)} onBlur={() => text.trim() && add(text)}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ';') && text.trim()) { e.preventDefault(); add(text); }
          else if (e.key === 'Enter') e.preventDefault();
          else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
        }} />
    </div>
  );
}

// Opens the camera scanner and fills `field` of the button's form; `submit` then submits the form.
export function ScanButton({ field, submit, label = 'Scan', onScan }: { field?: string; submit?: boolean; label?: string; onScan?: (v: string) => void }) {
  return (
    <button type="button" className="btn" onClick={async (e) => {
      const form = e.currentTarget.form;
      const v = await scan();
      if (!v) return;
      if (field && form) {
        const input = form.elements.namedItem(field) as HTMLInputElement;
        input.value = v;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
      onScan?.(v);
      if (submit) form?.requestSubmit();
    }}><Icon name="scan" />{label}</button>
  );
}

// QR code image (membership cards, copy labels).
export const qrDataUrl = (text: string, size = 128) => import('qrcode').then((Q) => Q.toDataURL(text, { width: size, margin: 1 }));
export function QR({ text, size = 128 }: { text: string; size?: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => { qrDataUrl(text, size).then(setSrc, handleError); }, [text, size]);
  return src ? <img src={src} width={size} height={size} alt={`QR code ${text}`} /> : <div style={{ width: size, height: size }} />;
}
