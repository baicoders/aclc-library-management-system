'use client';
// App-wide feedback that any code can call (toast, modal, scan, handleError), backed by tiny stores
// so callers don't need React context. The matching hosts are mounted once by <Shell>.
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type SyntheticEvent } from 'react';
import type { ApiError, Me } from '@/lib/util';
import { Icon } from './icons';

function store<T>(value: T) {
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set: (v: T) => { value = v; subs.forEach((f) => f()); },
    subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  };
}
const useStore = <T,>(s: ReturnType<typeof store<T>>) => useSyncExternalStore(s.subscribe, s.get, s.get);

// ---------- signed-in user ----------
export const auth = store<{ me: Me | null; ready: boolean }>({ me: null, ready: false });
export const useMe = () => useStore(auth).me;
export const setMe = (me: Me | null) => auth.set({ me, ready: true });
// Set by <Shell> so non-React code can navigate.
export const nav = { go: (path: string) => { location.href = path; } };

// ---------- toasts ----------
type Toast = { id: number; msg: string; type: 'success' | 'error' | 'info'; out?: boolean };
const toasts = store<Toast[]>([]);
let toastSeq = 0;
export function toast(msg: string, type: Toast['type'] = 'success') {
  const id = ++toastSeq;
  toasts.set([...toasts.get(), { id, msg, type }].slice(-4));
  setTimeout(() => closeToast(id), type === 'error' ? 7000 : 4000);
}
function closeToast(id: number) {
  toasts.set(toasts.get().map((t) => (t.id === id ? { ...t, out: true } : t)));
  setTimeout(() => toasts.set(toasts.get().filter((t) => t.id !== id)), 200);
}
export function Toaster() {
  const list = useStore(toasts);
  return (
    <div id="toasts" aria-live="polite" aria-atomic="false">
      {list.map((t) => (
        <div key={t.id} className={`toast ${t.type}${t.out ? ' out' : ''}`} role={t.type === 'error' ? 'alert' : 'status'}>
          <Icon name={({ success: 'check', error: 'alert', info: 'info' } as const)[t.type]} />
          <p>{t.msg}</p>
          <button aria-label="Dismiss" onClick={() => closeToast(t.id)}><Icon name="x" /></button>
        </div>
      ))}
    </div>
  );
}

// ---------- modal: promise-based confirm()/prompt() ----------
type ModalOpts = { title: string; message?: string; input?: { label?: string; type?: string; minlength?: number }; ok?: string; danger?: boolean };
type ModalReq = ModalOpts & { resolve: (v: any) => void };
const modals = store<ModalReq | null>(null);
// Resolves true (or the typed value when `input` is set), or null when cancelled.
export function modal(o: ModalOpts & { input: NonNullable<ModalOpts['input']> }): Promise<string | null>;
export function modal(o: ModalOpts): Promise<true | null>;
export function modal(o: ModalOpts) {
  return new Promise((resolve) => modals.set({ ...o, resolve }));
}
export function ModalHost() {
  const m = useStore(modals);
  const ref = useRef<HTMLDialogElement>(null);
  const [err, setErr] = useState('');
  useEffect(() => { if (m && !ref.current?.open) { setErr(''); ref.current?.showModal(); } }, [m]);
  if (!m) return null;
  const done = (v: unknown) => { ref.current?.close(); modals.set(null); m.resolve(v); };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const ok = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'ok';
    const val = (e.currentTarget.elements.namedItem('v') as HTMLInputElement | null)?.value ?? '';
    const min = m.input?.minlength || 1;
    if (ok && m.input && val.length < min) return setErr(`Please enter at least ${min} characters.`);
    done(ok ? (m.input ? val : true) : null);
  };
  return (
    <dialog ref={ref} className="modal" onCancel={(e) => { e.preventDefault(); done(null); }}>
      <form onSubmit={submit}>
        <h3>{m.title}</h3>
        {m.message && <p>{m.message}</p>}
        {m.input && (
          <label>{m.input.label}
            <input name="v" type={m.input.type || 'text'} autoComplete="off" autoFocus aria-invalid={!!err} onInput={() => setErr('')} />
            {err && <span className="hint" style={{ color: 'var(--bad)' }}>{err}</span>}
          </label>
        )}
        <div className="modal-actions">
          <button className="btn" value="cancel">Cancel</button>
          <button className={`btn ${m.danger ? 'solid-danger' : 'primary'}`} value="ok" autoFocus={!m.input}>{m.ok || 'OK'}</button>
        </div>
      </form>
    </dialog>
  );
}

// ---------- errors and busy buttons ----------
export function handleError(err: unknown) {
  const e = err as ApiError;
  if (e?.status === 401 && auth.get().me) {
    setMe(null);
    toast('Your session has expired. Please log in again.', 'error');
    nav.go('/login');
    return;
  }
  toast(e?.message || 'Something went wrong.', 'error');
}

export function setBusy(btn: HTMLButtonElement | null | undefined, on: boolean) {
  if (!btn) return;
  btn.disabled = on;
  btn.classList.toggle('loading', on);
  btn.setAttribute('aria-busy', String(on));
}

// Wraps an event handler: spinner on the button that triggered it, errors become toasts.
// Form submits get preventDefault() automatically.
export const attempt = <E extends SyntheticEvent>(fn: (e: E) => unknown) => async (e: E) => {
  if (e.type === 'submit') e.preventDefault();
  const native = e.nativeEvent as SubmitEvent;
  const btn = (native.submitter ?? (e.type === 'click' ? (e.target as Element).closest?.('button') : null)) as HTMLButtonElement | null;
  if (btn?.disabled) return;
  setBusy(btn, true);
  try { await fn(e); } catch (err) { handleError(err); } finally { setBusy(btn, false); }
};

// ---------- printing ----------
// The print area is filled with an HTML string; escape every value with esc().
export function printHtml(html: string) {
  document.getElementById('print')!.innerHTML = html;
  document.body.classList.add('printing');
  setTimeout(() => window.print(), 300); // let images render first
}

// ---------- barcode / QR scanner ----------
const scanReq = store<((v: string | null) => void) | null>(null);
export const scan = () => new Promise<string | null>((resolve) => scanReq.set(resolve));
export function ScannerHost() {
  const resolve = useStore(scanReq);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!resolve) return;
    let done = false, reader: { stop(): Promise<void>; clear(): void } | null = null;
    const stop = async (val: string | null) => {
      if (done) return;
      done = true;
      try { await reader?.stop(); reader?.clear(); } catch {}
      if (ref.current?.open) ref.current.close();
      scanReq.set(null);
      resolve(val);
    };
    ref.current?.showModal();
    ref.current!.oncancel = (e) => { e.preventDefault(); stop(null); };
    (document.getElementById('scan-close') as HTMLButtonElement).onclick = () => stop(null);
    import('html5-qrcode').then(({ Html5Qrcode }) => {
      if (done) return;
      const r = new Html5Qrcode('reader');
      reader = r;
      return r.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 260, height: 160 } }, (text) => stop(text.trim()), () => {});
    }).catch(() => {
      toast(location.protocol === 'https:' || location.hostname === 'localhost'
        ? 'Camera unavailable — allow camera access in your browser, or type the code instead.'
        : 'Camera scanning needs HTTPS. Type the code or use a USB scanner instead.', 'error');
      stop(null);
    });
  }, [resolve]);
  return (
    <dialog ref={ref} id="scanner" className="modal">
      <h3>Scan barcode or QR code</h3>
      <p className="muted">Point the camera at the code. A USB barcode scanner can type straight into any field instead.</p>
      <div id="reader" />
      <div className="modal-actions"><button type="button" className="btn" id="scan-close">Cancel</button></div>
    </dialog>
  );
}
