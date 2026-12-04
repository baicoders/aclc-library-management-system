// Shared frontend helpers and the API client.
export type Row = Record<string, any>; // API rows: shapes are set by the SQL in server/app.ts
export type Me = { id: number; username: string; role: 'librarian' | 'member'; member_id: number | null };
export type ApiError = Error & { status?: number; offline?: boolean };
export type Page<T = Row> = { rows: T[]; total: number; page: number; size: number };

export const qs = (o: Record<string, unknown>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null).map(([k, v]) => [k, String(v)])).toString();
export const fd = (f: HTMLFormElement) => Object.fromEntries(new FormData(f)) as Record<string, string>;
export const txId = (id: number) => 'TX-' + String(id).padStart(6, '0');
export const fullName = (m: Row) => [m.first_name, m.middle_name, m.last_name].filter(Boolean).join(' ');
export const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const split = (s?: string | null) => (s || '').split('; ').filter(Boolean);
// Only for the print area, which is filled with an HTML string.
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const TX_TYPES = ['Borrow', 'Return', 'Add Book', 'Update Book', 'Archive Book', 'Add Member', 'Update Member', 'Delete Member'];
export const MEMBER_TYPES: [string, string][] = [['', 'Any type'], ['student', 'Student'], ['teacher', 'Teacher'], ['outsider', 'Outsider']];

export async function api<T = any>(path: string, { method, body }: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch('/api' + path, {
      method: method || (body ? 'POST' : 'GET'),
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error("Can't reach the server. Check your internet connection and try again."), { offline: true }) as ApiError;
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const fallback = res.status === 413 ? 'That upload is too large.' : res.status >= 500 ? 'The server had a problem. Please try again in a moment.' : `Request failed (${res.status}).`;
    throw Object.assign(new Error(data?.error || fallback), { status: res.status }) as ApiError;
  }
  return data;
}
