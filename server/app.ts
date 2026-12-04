import express, { type Request, type Response, type NextFunction } from 'express';
import pg from 'pg';
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { AsyncLocalStorage } from 'node:async_hooks';
import path from 'node:path';

type Row = Record<string, any>; // DB rows: shapes are defined by the SQL in each query
type User = { id: number; username: string; role: 'librarian' | 'member'; member_id: number | null };
type HttpError = Error & { status?: number; code?: string; type?: string; expose?: boolean };
declare global { namespace Express { interface Request { user: User | null; token?: string } } }

// ---------- database ----------
// Keep timestamps/dates as the strings Postgres sends (already Manila local time); counts as numbers.
pg.types.setTypeParser(1114, (s) => s);
pg.types.setTypeParser(1082, (s) => s);
pg.types.setTypeParser(20, Number);

// Anything with pg's query/connect shape: a pg.Pool in production, a PGlite adapter in tests.
let pool: pg.Pool | undefined;
export const useDb = (p: unknown) => { pool = p as pg.Pool; };
const db = (): pg.Pool => {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) throw Object.assign(new Error('DATABASE_URL is not set'), { status: 500, expose: true });
  // Supabase requires TLS; its pooler cert isn't in Node's CA store.
  return (pool = new pg.Pool({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false }, max: 5 }));
};

const txClient = new AsyncLocalStorage<pg.PoolClient>();
const nil = (x: unknown) => (x === undefined || x === '' ? null : x);
const query = (sql: string, p: unknown[]) => {
  let i = 0;
  return (txClient.getStore() || db()).query(sql.replace(/\?/g, () => '$' + ++i), p.map(nil));
};
const all = async (sql: string, ...p: unknown[]): Promise<Row[]> => (await query(sql, p)).rows;
const get = async (sql: string, ...p: unknown[]): Promise<Row | undefined> => (await query(sql, p)).rows[0];
const one = async (sql: string, ...p: unknown[]): Promise<Row> => (await query(sql, p)).rows[0]; // counts, INSERT … RETURNING: always one row
const run = (sql: string, ...p: unknown[]) => query(sql, p);
const tx = async <T>(fn: () => Promise<T>): Promise<T> => {
  const c = await db().connect();
  try {
    await c.query('BEGIN');
    const r = await txClient.run(c, fn);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
};

const list = (x: unknown): string[] => (Array.isArray(x) ? x : String(x ?? '').split(/[;|]/)).map((s) => String(s).trim()).filter(Boolean);
export const normIsbn = (s: unknown): string | null => (s ? String(s).toUpperCase().replace(/[^0-9X]/g, '') || null : null);
const fail = (status: number, msg: string): HttpError => Object.assign(new Error(msg), { status });

const hash = (pw: string, salt = crypto.randomBytes(16).toString('hex')) => `${salt}:${crypto.scryptSync(pw, salt, 32).toString('hex')}`;
const verify = (pw: string, stored: string) => {
  const [salt, h] = stored.split(':');
  return crypto.timingSafeEqual(Buffer.from(h, 'hex'), crypto.scryptSync(pw, salt, 32));
};

// Creates tables and the first librarian account; returns its password when created, else null.
// A fixed default password would let anyone log in to a fresh public deploy.
export async function setup() {
  await db().query(await readFile(path.join(process.cwd(), 'supabase/schema.sql'), 'utf8'));
  if (await get('SELECT 1 FROM users LIMIT 1')) return null;
  const pw = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
  await run("INSERT INTO users(username, pass, role) VALUES('admin', ?, 'librarian')", hash(pw));
  return pw;
}

const log = (type: string, description: string, ids: { member_id?: number; book_id?: number; copy_id?: number }, user?: User | null) =>
  run('INSERT INTO transactions(type, description, member_id, book_id, copy_id, user_id) VALUES(?,?,?,?,?,?)',
    type, description, ids.member_id, ids.book_id, ids.copy_id, user?.id);

type Query = Record<string, any>; // req.query values: strings from the URL
const page = (q: Query) => {
  const size = Math.min(Math.max(+q.size || 20, 1), 5000);
  const p = Math.max(+q.page || 1, 1);
  return { size, p, limit: ` LIMIT ${size} OFFSET ${(p - 1) * size}` };
};
const NOW = "(now() AT TIME ZONE 'Asia/Manila')";

// ---------- books ----------
const BOOK_COLS = `b.*,
  (SELECT string_agg(name, '; ') FROM book_authors WHERE book_id=b.id) AS authors,
  (SELECT string_agg(tag, '; ') FROM book_tags WHERE book_id=b.id) AS tags,
  (SELECT count(*) FROM copies WHERE book_id=b.id AND status<>'archived') AS total_copies,
  (SELECT count(*) FROM copies WHERE book_id=b.id AND status='available') AS available`;

function bookWhere(q: Query) {
  const w = [q.archived === '1' ? 'b.archived' : 'NOT b.archived'], p: unknown[] = [];
  const like = (v: unknown) => `%${v}%`;
  if (q.q) {
    w.push(`(b.title ILIKE ? OR b.isbn ILIKE ? OR b.publisher ILIKE ? OR b.description ILIKE ?
      OR EXISTS(SELECT 1 FROM book_authors a WHERE a.book_id=b.id AND a.name ILIKE ?)
      OR EXISTS(SELECT 1 FROM book_tags t WHERE t.book_id=b.id AND t.tag ILIKE ?))`);
    p.push(like(q.q), like(/^[\d\s-]+[\dXx]?$/.test(q.q) ? normIsbn(q.q) : q.q), like(q.q), like(q.q), like(q.q), like(q.q));
  }
  if (q.isbn) { w.push('b.isbn = ?'); p.push(normIsbn(q.isbn)); }
  if (q.title) { w.push('b.title ILIKE ?'); p.push(like(q.title)); }
  if (q.author) { w.push('EXISTS(SELECT 1 FROM book_authors a WHERE a.book_id=b.id AND a.name ILIKE ?)'); p.push(like(q.author)); }
  if (q.tag) { w.push('EXISTS(SELECT 1 FROM book_tags t WHERE t.book_id=b.id AND t.tag = lower(?::text))'); p.push(q.tag); }
  if (q.category) { w.push('lower(b.category) = lower(?::text)'); p.push(q.category); }
  if (q.publisher) { w.push('b.publisher ILIKE ?'); p.push(like(q.publisher)); }
  if (q.edition) { w.push('b.edition ILIKE ?'); p.push(like(q.edition)); }
  if (q.year) { w.push('b.year = ?'); p.push(parseInt(q.year) || 0); }
  if (q.available === '1') w.push("EXISTS(SELECT 1 FROM copies c WHERE c.book_id=b.id AND c.status='available')");
  if (q.available === '0') w.push("NOT EXISTS(SELECT 1 FROM copies c WHERE c.book_id=b.id AND c.status='available')");
  return { where: ' WHERE ' + w.join(' AND '), p };
}

// Grows or shrinks the active copy count; only available copies can be retired.
async function setCopies(bookId: number, n: unknown) {
  if (n == null || n === '') return;
  const c = Number(n);
  if (!Number.isInteger(c) || c < 0 || c > 1000) throw fail(400, 'No. of copies must be a whole number from 0 to 1000');
  const active = (await one("SELECT count(*) AS c FROM copies WHERE book_id=? AND status<>'archived'", bookId)).c;
  if (c > active) {
    let seq = (await one('SELECT count(*) AS c FROM copies WHERE book_id=?', bookId)).c;
    for (let i = active; i < c; i++) await run('INSERT INTO copies(book_id, code) VALUES(?, ?)', bookId, `B${String(bookId).padStart(5, '0')}-${++seq}`);
  } else if (c < active) {
    const spare = await all("SELECT id FROM copies WHERE book_id=? AND status='available' ORDER BY id DESC LIMIT ?", bookId, active - c);
    if (spare.length < active - c) throw fail(400, `Cannot reduce to ${c} copies: too many are borrowed`);
    await run("UPDATE copies SET status='archived' WHERE id = ANY(?::int[])", spare.map((c) => c.id));
  }
}

const FIELDS = ['isbn', 'title', 'year', 'edition', 'publisher', 'description', 'category', 'cover'];

async function saveBook(data: Row, id: number | null | undefined, user: User | null): Promise<number> {
  const d = { ...data };
  if ('isbn' in d) d.isbn = normIsbn(d.isbn); // only touch ISBN when provided, so partial updates keep it
  if (d.year != null && d.year !== '') d.year = parseInt(d.year) || null;
  if ('title' in d && !String(d.title ?? '').trim()) throw fail(400, 'Title is required');
  if (!id) {
    if (!d.title) throw fail(400, 'Title is required');
    if (d.isbn && (await get('SELECT 1 FROM books WHERE isbn=?', d.isbn))) throw fail(409, `ISBN ${d.isbn} already exists`);
    id = (await one(`INSERT INTO books(${FIELDS}) VALUES(${FIELDS.map(() => '?')}) RETURNING id`, ...FIELDS.map((f) => d[f]))).id;
    await log('Add Book', `Added "${d.title}"`, { book_id: id! }, user);
  } else {
    const cur = await get('SELECT title FROM books WHERE id=?', id);
    if (!cur) throw fail(404, 'Book not found');
    const set = FIELDS.filter((f) => f in d); // partial update: only provided fields change
    if (set.length) await run(`UPDATE books SET ${set.map((f) => f + '=?')} WHERE id=?`, ...set.map((f) => d[f]), id);
    await log('Update Book', `Updated "${d.title || cur.title}"`, { book_id: id }, user);
  }
  if ('authors' in d) {
    await run('DELETE FROM book_authors WHERE book_id=?', id);
    for (const a of list(d.authors)) await run('INSERT INTO book_authors VALUES(?,?)', id, a);
  }
  if ('tags' in d) {
    await run('DELETE FROM book_tags WHERE book_id=?', id);
    for (const t of new Set(list(d.tags).map((t) => t.toLowerCase()))) await run('INSERT INTO book_tags VALUES(?,?)', id, t);
  }
  await setCopies(id!, d.copies);
  return id!;
}

// ---------- members ----------
const MEMBER_COLS = `m.*,
  (SELECT count(*) FROM loans WHERE member_id=m.id) AS total_borrowed,
  (SELECT count(*) FROM loans WHERE member_id=m.id AND returned_at IS NULL) AS not_returned`;

async function memberProfile(id: number) {
  const m = await get(`SELECT ${MEMBER_COLS} FROM members m WHERE id=?`, id);
  if (!m) throw fail(404, 'Member not found');
  [m.loans, m.most_read, m.preferred_tags] = await Promise.all([
    all(`SELECT l.*, c.code, b.id AS book_id, b.title FROM loans l JOIN copies c ON c.id=l.copy_id JOIN books b ON b.id=c.book_id
      WHERE l.member_id=? ORDER BY l.borrowed_at DESC, l.id DESC`, id),
    all(`SELECT b.id, b.title, count(*) AS times FROM loans l JOIN copies c ON c.id=l.copy_id JOIN books b ON b.id=c.book_id
      WHERE l.member_id=? GROUP BY b.id ORDER BY times DESC LIMIT 10`, id),
    all(`SELECT t.tag, count(*) AS times FROM loans l JOIN copies c ON c.id=l.copy_id JOIN book_tags t ON t.book_id=c.book_id
      WHERE l.member_id=? GROUP BY t.tag ORDER BY times DESC LIMIT 10`, id),
  ]);
  return m;
}

const memberName = (m: Row) => [m.first_name, m.middle_name, m.last_name].filter(Boolean).join(' ');
const intId = (v: unknown) => {
  if (!/^\d+$/.test(String(v))) throw fail(400, 'Invalid id');
  return Number(v);
};

// ---------- app ----------
export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', !!process.env.VERCEL); // Vercel sets X-Forwarded-For/Proto; elsewhere they could be spoofed
app.use((_req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' });
  next();
});
app.use(express.json({ limit: '4mb' })); // Vercel caps request bodies at 4.5 MB

const h = (fn: (req: Request, res: Response) => unknown) => async (req: Request, res: Response, next: NextFunction) => {
  try { res.json((await fn(req, res)) ?? { ok: true }); } catch (e) { next(e); }
};
app.use('/api', async (req, _res, next) => {
  try {
    req.token = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || '')?.[1];
    req.user = req.token ? await get(`SELECT u.id, u.username, u.role, u.member_id FROM sessions s JOIN users u ON u.id=s.user_id
      WHERE s.token=? AND s.created_at > now() - interval '30 days'`, req.token) as User | undefined ?? null : null;
    next();
  } catch (e) { next(e); }
});
const need = (...roles: User['role'][]) => (req: Request, _res: Response, next: NextFunction) => next(req.user && roles.includes(req.user!.role) ? undefined : fail(req.user ? 403 : 401, req.user ? 'You do not have access to this' : 'Please log in first'));
const LIB = need('librarian');

// auth
// shortcut: in-memory, so on Vercel each warm instance counts separately; move to a DB table if brute force becomes a real threat.
const failures = new Map();
const DUMMY = hash('x'); // verify against this when the user doesn't exist, so timing doesn't reveal usernames
// Secure only over HTTPS, so Docker on a LAN over plain http:// can still log in.
const cookie = (req: Request, v: string, age: number) => `sid=${v}; HttpOnly;${req.secure ? ' Secure;' : ''} SameSite=Lax; Path=/; Max-Age=${age}`;
app.post('/api/login', h(async (req, res) => {
  const ip = req.ip, f = failures.get(ip);
  if (f && f.n >= 10 && Date.now() - f.t < 15 * 60e3) throw fail(429, 'Too many failed logins. Try again in 15 minutes.');
  const u = await get('SELECT * FROM users WHERE username=?', String(req.body.username ?? '').trim());
  if (!verify(String(req.body.password ?? ''), u?.pass ?? DUMMY) || !u) {
    failures.set(ip, { n: (f && Date.now() - f.t < 15 * 60e3 ? f.n : 0) + 1, t: Date.now() });
    if (failures.size > 10000) failures.clear();
    throw fail(401, 'Wrong username or password');
  }
  failures.delete(ip);
  const token = crypto.randomBytes(32).toString('hex');
  await run("DELETE FROM sessions WHERE created_at < now() - interval '30 days'");
  await run('INSERT INTO sessions(token, user_id) VALUES(?,?)', token, u.id);
  res.setHeader('Set-Cookie', cookie(req, token, 2592000));
  return { id: u.id, username: u.username, role: u.role, member_id: u.member_id };
}));
app.post('/api/logout', h(async (req, res) => {
  if (req.token) await run('DELETE FROM sessions WHERE token=?', req.token);
  res.setHeader('Set-Cookie', cookie(req, '', 0));
}));
app.get('/api/me', h((req) => ({ user: req.user })));

// books (guests may browse)
app.get('/api/books', h(async (req) => {
  if (req.user?.role !== 'librarian') delete req.query.archived;
  const { where, p } = bookWhere(req.query), { size, p: pg, limit } = page(req.query);
  const sort = ({ title: 'b.title', year: 'b.year DESC NULLS LAST, b.title', newest: 'b.id DESC' } as Record<string, string>)[String(req.query.sort)] || 'b.title';
  const [rows, total] = await Promise.all([
    all(`SELECT ${BOOK_COLS} FROM books b${where} ORDER BY ${sort}${limit}`, ...p),
    one(`SELECT count(*) AS c FROM books b${where}`, ...p),
  ]);
  return { rows, total: total.c, page: pg, size };
}));
app.get('/api/facets', h(async () => {
  const [tags, categories, publishers] = await Promise.all([
    all('SELECT tag AS name, count(*) AS n FROM book_tags t JOIN books b ON b.id=t.book_id AND NOT b.archived GROUP BY tag ORDER BY n DESC, tag'),
    all('SELECT category AS name, count(*) AS n FROM books WHERE NOT archived AND category IS NOT NULL GROUP BY category ORDER BY category'),
    all('SELECT publisher AS name, count(*) AS n FROM books WHERE NOT archived AND publisher IS NOT NULL GROUP BY publisher ORDER BY publisher'),
  ]);
  return { tags, categories, publishers };
}));
app.get('/api/books/:id', h(async (req) => {
  const b = await get(`SELECT ${BOOK_COLS} FROM books b WHERE id=?`, intId(req.params.id));
  if (!b) throw fail(404, 'Book not found');
  if (req.user?.role === 'librarian') {
    [b.copies, b.loans, b.transactions] = await Promise.all([
      all(`SELECT c.*, l.borrowed_at, m.id AS member_id, m.first_name || ' ' || m.last_name AS member FROM copies c
        LEFT JOIN loans l ON l.copy_id=c.id AND l.returned_at IS NULL LEFT JOIN members m ON m.id=l.member_id WHERE c.book_id=? ORDER BY c.id`, b.id),
      all(`SELECT l.*, c.code, m.id_number, m.first_name || ' ' || m.last_name AS member FROM loans l JOIN copies c ON c.id=l.copy_id
        LEFT JOIN members m ON m.id=l.member_id WHERE c.book_id=? ORDER BY l.borrowed_at DESC, l.id DESC`, b.id),
      all(`SELECT t.*, u.username FROM transactions t LEFT JOIN users u ON u.id=t.user_id WHERE t.book_id=? ORDER BY t.id DESC`, b.id),
    ]);
  }
  return b;
}));
app.post('/api/books', LIB, h(async (req) => ({ id: await tx(() => saveBook(req.body, null, req.user)) })));
app.put('/api/books/:id', LIB, h(async (req) => ({ id: await tx(() => saveBook(req.body, intId(req.params.id), req.user)) })));
app.delete('/api/books/:id', LIB, h((req) => tx(async () => {
  const b = await get('SELECT * FROM books WHERE id=? FOR UPDATE', intId(req.params.id));
  if (!b) throw fail(404, 'Book not found');
  if (await get("SELECT 1 FROM copies WHERE book_id=? AND status='borrowed'", b.id)) throw fail(400, 'Some copies are still borrowed — return them first');
  await run('UPDATE books SET archived=true WHERE id=?', b.id); // copies keep their status so a restore brings them back
  await log('Archive Book', `Archived "${b.title}"`, { book_id: b.id }, req.user);
})));
app.post('/api/books/:id/restore', LIB, h((req) => tx(async () => {
  const b = await get('SELECT * FROM books WHERE id=? AND archived', intId(req.params.id));
  if (!b) throw fail(404, 'Archived book not found');
  await run('UPDATE books SET archived=false WHERE id=?', b.id);
  await log('Update Book', `Restored "${b.title}" from archive`, { book_id: b.id }, req.user);
})));
// Batch add/update: rows matched by ISBN are updated (only filled-in columns), others are added.
app.post('/api/books/batch', LIB, h(async (req) => {
  const rows = req.body.rows;
  if (!Array.isArray(rows) || !rows.length) throw fail(400, 'No rows to import');
  const out = { added: 0, updated: 0, errors: [] as string[] };
  const offset = +req.body.offset || 0; // the client sends large files in chunks
  for (const [j, row] of rows.entries()) {
    const i = j + offset;
    const d = Object.fromEntries(Object.entries(row).filter(([, v]) => v !== '' && v != null).map(([k, v]) => [k.trim().toLowerCase().replace(/[^a-z]/g, ''), v]));
    if (d.copies == null && d.nocopies != null) d.copies = d.nocopies;
    if (d.year == null && d.yearpublished != null) d.year = d.yearpublished;
    if (d.authors == null && d.author != null) d.authors = d.author;
    try {
      await tx(async () => {
        const existing = d.isbn ? await get('SELECT id FROM books WHERE isbn=?', normIsbn(d.isbn)) : undefined;
        await saveBook(d, existing ? existing.id : null, req.user);
        out[existing ? 'updated' : 'added']++;
      });
    } catch (e) { const err = e as HttpError; out.errors.push(`Row ${i + 2}: ${err.status ? err.message : 'could not be saved'}`); }
  }
  return out;
}));

// ISBN auto-fill: Google Books first (has descriptions), Open Library fills the gaps.
// Keyless Google Books shares one global quota that is often exhausted, so set GOOGLE_BOOKS_API_KEY.
app.get('/api/isbn/:isbn', LIB, h(async (req) => {
  const isbn = normIsbn(req.params.isbn);
  if (!isbn || ![10, 13].includes(isbn.length)) throw fail(400, 'An ISBN has 10 or 13 digits');
  const out: Row = {}, sources: string[] = [];
  const put = (o: Row) => { for (const [k, v] of Object.entries(o)) if (out[k] == null && v && (!Array.isArray(v) || v.length)) out[k] = v; };
  const getJson = (url: string): Promise<any> => fetch(url, { signal: AbortSignal.timeout(8000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const key = process.env.GOOGLE_BOOKS_API_KEY ? `&key=${encodeURIComponent(process.env.GOOGLE_BOOKS_API_KEY)}` : '';
  const [g, ol] = await Promise.all([
    getJson(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}${key}`),
    getJson(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`),
  ]);
  const v = g?.items?.find((i: any) => i.volumeInfo?.industryIdentifiers?.some((x: any) => normIsbn(x.identifier) === isbn))?.volumeInfo;
  if (v) {
    sources.push('Google Books');
    put({ title: v.title + (v.subtitle ? ': ' + v.subtitle : ''), authors: v.authors, publisher: v.publisher, year: parseInt(v.publishedDate) || null,
      description: v.description, tags: v.categories?.map((t: string) => t.toLowerCase()), cover: v.imageLinks?.thumbnail?.replace('http:', 'https:') });
  }
  const o = ol?.[`ISBN:${isbn}`];
  if (o) {
    sources.push('Open Library');
    put({ title: o.title, authors: o.authors?.map((a: any) => a.name), publisher: o.publishers?.[0]?.name, year: parseInt(o.publish_date?.match(/\d{4}/)?.[0]) || null,
      tags: o.subjects?.slice(0, 8).map((s: any) => s.name.toLowerCase()), cover: o.cover?.medium });
  }
  return { ...out, sources };
}));

// members
app.get('/api/members', LIB, h(async (req) => {
  const q = req.query, w = ['true'], p = [];
  if (q.q) { w.push("((m.first_name || ' ' || coalesce(m.middle_name || ' ', '') || m.last_name) ILIKE ? OR (m.first_name || ' ' || m.last_name) ILIKE ? OR m.id_number ILIKE ?)"); p.push(`%${q.q}%`, `%${q.q}%`, `%${q.q}%`); }
  for (const f of ['first_name', 'middle_name', 'last_name']) if (q[f]) { w.push(`m.${f} ILIKE ?`); p.push(`%${q[f]}%`); }
  if (q.id_number) { w.push('m.id_number = ?'); p.push(q.id_number); }
  if (q.type) { w.push('m.type = ?'); p.push(q.type); }
  if (q.from) { w.push('m.created_at::date >= ?::date'); p.push(q.from); }
  if (q.to) { w.push('m.created_at::date <= ?::date'); p.push(q.to); }
  if (q.not_returned === '1') w.push('EXISTS(SELECT 1 FROM loans WHERE member_id=m.id AND returned_at IS NULL)');
  const where = ' WHERE ' + w.join(' AND '), { size, p: pg, limit } = page(q);
  const [rows, total] = await Promise.all([
    all(`SELECT ${MEMBER_COLS} FROM members m${where} ORDER BY m.last_name, m.first_name${limit}`, ...p),
    one(`SELECT count(*) AS c FROM members m${where}`, ...p),
  ]);
  return { rows, total: total.c, page: pg, size };
}));
app.get('/api/members/by-number/:num', LIB, h(async (req) => {
  const m = await get('SELECT id FROM members WHERE id_number=?', req.params.num.trim());
  if (!m) throw fail(404, `No member with ID number "${req.params.num.trim()}"`);
  return memberProfile(m.id);
}));
app.get('/api/members/:id', need('librarian', 'member'), h((req) => {
  const id = intId(req.params.id);
  if (req.user!.role === 'member' && req.user!.member_id !== id) throw fail(403, 'You can only view your own profile');
  return memberProfile(id);
}));
const MF = ['id_number', 'first_name', 'middle_name', 'last_name', 'type'];
const cleanMember = (body: Row) => {
  const d = Object.fromEntries(MF.map((f) => [f, typeof body[f] === 'string' ? body[f].trim() : body[f]]));
  if (!d.id_number || !d.first_name || !d.last_name) throw fail(400, 'ID number, first name and last name are required');
  if (d.type && !['teacher', 'student', 'outsider'].includes(d.type)) throw fail(400, 'Type must be teacher, student or outsider');
  return d;
};
app.post('/api/members', LIB, h((req) => tx(async () => {
  const d = cleanMember(req.body);
  if (await get('SELECT 1 FROM members WHERE id_number=?', d.id_number)) throw fail(409, `ID number ${d.id_number} is already registered`);
  const { id } = await one(`INSERT INTO members(${MF}) VALUES(?,?,?,?,?) RETURNING id`, ...MF.map((f) => d[f]));
  await log('Add Member', `Registered ${memberName(d)}`, { member_id: id }, req.user);
  return { id };
})));
app.put('/api/members/:id', LIB, h((req) => tx(async () => {
  const d = cleanMember(req.body), id = intId(req.params.id);
  if (await get('SELECT 1 FROM members WHERE id_number=? AND id<>?', d.id_number, id)) throw fail(409, `ID number ${d.id_number} is already registered`);
  if (!(await run(`UPDATE members SET ${MF.map((f) => f + '=?')} WHERE id=?`, ...MF.map((f) => d[f]), id)).rowCount) throw fail(404, 'Member not found');
  await log('Update Member', `Updated ${memberName(d)}`, { member_id: id }, req.user);
})));
app.delete('/api/members/:id', LIB, h((req) => tx(async () => {
  const m = await get('SELECT * FROM members WHERE id=?', intId(req.params.id));
  if (!m) throw fail(404, 'Member not found');
  if (await get('SELECT 1 FROM loans WHERE member_id=? AND returned_at IS NULL', m.id)) throw fail(400, 'This member still has unreturned books');
  await run('DELETE FROM members WHERE id=?', m.id);
  await log('Delete Member', `Deleted ${memberName(m)} (${m.id_number})`, { member_id: m.id }, req.user);
})));

// borrow / return — rows are locked so two desks can't lend the same copy at once
app.post('/api/borrow', need('librarian', 'member'), h((req) => tx(async () => {
  const b = req.body;
  const member = req.user!.role === 'member' ? await get('SELECT * FROM members WHERE id=?', req.user!.member_id)
    : await get('SELECT * FROM members WHERE id_number=?', String(b.id_number ?? '').trim());
  if (!member) throw fail(404, b.id_number ? `No member with ID number "${b.id_number}"` : 'Member not found');
  const firstFree = (where: string, v: unknown) => get(`SELECT c.*, b.title FROM copies c JOIN books b ON b.id=c.book_id
    WHERE ${where} AND c.status='available' AND NOT b.archived ORDER BY c.id LIMIT 1 FOR UPDATE OF c SKIP LOCKED`, v);
  // A scanned code may be a copy label or a book ISBN (then the first free copy is used).
  const code = String(b.code ?? '').trim();
  const copy = code
    ? (await get('SELECT c.*, b.title FROM copies c JOIN books b ON b.id=c.book_id WHERE upper(c.code)=upper(?::text) FOR UPDATE OF c', code))
      || (await firstFree('b.isbn=?', normIsbn(code)))
    : await firstFree('c.book_id=?', intId(b.book_id));
  if (!copy) throw fail(404, code ? `No available copy matches "${code}"` : 'No copies of this book are available right now');
  if (copy.status !== 'available') throw fail(400, `Copy ${copy.code} is ${copy.status === 'borrowed' ? 'already borrowed' : 'archived'}`);
  await run("UPDATE copies SET status='borrowed' WHERE id=?", copy.id);
  const loan = await one('INSERT INTO loans(copy_id, member_id) VALUES(?,?) RETURNING id', copy.id, member.id);
  await log('Borrow', `${memberName(member)} borrowed "${copy.title}" (${copy.code})`, { member_id: member.id, book_id: copy.book_id, copy_id: copy.id }, req.user);
  return { loan: loan.id, code: copy.code, title: copy.title, member: memberName(member) };
})));
app.post('/api/return', LIB, h((req) => tx(async () => {
  const code = req.body.code ? String(req.body.code).trim() : null;
  const l = await get(`SELECT l.*, c.code, c.book_id, b.title, m.first_name, m.middle_name, m.last_name FROM loans l JOIN copies c ON c.id=l.copy_id
    JOIN books b ON b.id=c.book_id LEFT JOIN members m ON m.id=l.member_id
    WHERE l.returned_at IS NULL AND (l.id=?::int OR upper(c.code)=upper(?::text)) FOR UPDATE OF l`, req.body.loan_id ?? null, code);
  if (!l) throw fail(404, code ? `Copy "${code}" is not currently borrowed` : 'This loan is already returned');
  await run(`UPDATE loans SET returned_at=${NOW} WHERE id=?`, l.id);
  await run("UPDATE copies SET status='available' WHERE id=?", l.copy_id);
  await log('Return', `${memberName(l)} returned "${l.title}" (${l.code})`, { member_id: l.member_id, book_id: l.book_id, copy_id: l.copy_id }, req.user);
  return { code: l.code, title: l.title, member: memberName(l) };
})));

// transactions
app.get('/api/transactions', LIB, h(async (req) => {
  const q = req.query, w = ['true'], p = [];
  if (q.id) { w.push('t.id = ?'); p.push(+String(q.id).replace(/\D/g, '') || 0); }
  if (q.type) { w.push('t.type = ?'); p.push(q.type); }
  if (q.from) { w.push('t.date::date >= ?::date'); p.push(q.from); }
  if (q.to) { w.push('t.date::date <= ?::date'); p.push(q.to); }
  if (q.member_id) { w.push('t.member_id = ?'); p.push(intId(q.member_id)); }
  if (q.book_id) { w.push('t.book_id = ?'); p.push(intId(q.book_id)); }
  if (q.member) { w.push("((m.first_name || ' ' || m.last_name) ILIKE ? OR m.id_number = ?)"); p.push(`%${q.member}%`, q.member); }
  if (q.book) { w.push('(b.title ILIKE ? OR b.isbn = ? OR upper(c.code) = upper(?::text))'); p.push(`%${q.book}%`, normIsbn(q.book), q.book); }
  const from = ` FROM transactions t LEFT JOIN members m ON m.id=t.member_id LEFT JOIN books b ON b.id=t.book_id
    LEFT JOIN copies c ON c.id=t.copy_id LEFT JOIN users u ON u.id=t.user_id WHERE ${w.join(' AND ')}`;
  const { size, p: pg, limit } = page(q);
  const [rows, total] = await Promise.all([
    all(`SELECT t.*, m.id_number, m.first_name || ' ' || m.last_name AS member, b.title, c.code, u.username${from} ORDER BY t.id DESC${limit}`, ...p),
    one(`SELECT count(*) AS c${from}`, ...p),
  ]);
  return { rows, total: total.c, page: pg, size };
}));

// reports
app.get('/api/reports/books', LIB, h(async (req) => {
  const by = ({ tag: 't.tag', year: 'b.year', publisher: 'b.publisher', category: 'b.category' } as Record<string, string>)[String(req.query.by)] || 'b.category';
  const join = by === 't.tag' ? ' JOIN book_tags t ON t.book_id=b.id' : '';
  const [groups, totals] = await Promise.all([
    all(`SELECT ${by} AS name, count(DISTINCT b.id) AS titles, count(c.id) AS copies,
      count(c.id) FILTER (WHERE c.status='borrowed') AS borrowed FROM books b${join} LEFT JOIN copies c ON c.book_id=b.id AND c.status<>'archived'
      WHERE NOT b.archived GROUP BY ${by} ORDER BY ${by === 'b.year' ? 'name DESC NULLS LAST' : 'titles DESC, name'}`),
    get(`SELECT count(*) AS titles, (SELECT count(*) FROM copies c JOIN books b ON b.id=c.book_id WHERE NOT b.archived AND c.status<>'archived') AS copies,
      (SELECT count(*) FROM copies WHERE status='borrowed') AS borrowed FROM books WHERE NOT archived`),
  ]);
  return { groups, totals };
}));
app.get('/api/reports/transactions', LIB, h((req) => {
  const fmt = ({ day: 'YYYY-MM-DD', week: 'IYYY-"W"IW', month: 'YYYY-MM', year: 'YYYY' } as Record<string, string>)[String(req.query.period)] || 'YYYY-MM-DD';
  const w = ['true'], p = [];
  if (req.query.from) { w.push('date::date >= ?::date'); p.push(req.query.from); }
  if (req.query.to) { w.push('date::date <= ?::date'); p.push(req.query.to); }
  return all(`SELECT to_char(date, '${fmt}') AS period, count(*) AS total,
    count(*) FILTER (WHERE type='Borrow') AS borrows, count(*) FILTER (WHERE type='Return') AS returns,
    count(*) FILTER (WHERE type NOT IN ('Borrow','Return')) AS others
    FROM transactions WHERE ${w.join(' AND ')} GROUP BY 1 ORDER BY 1 DESC`, ...p);
}));
app.get('/api/stats', LIB, h(() => get(`SELECT (SELECT count(*) FROM books WHERE NOT archived) AS books,
  (SELECT count(*) FROM copies c JOIN books b ON b.id=c.book_id WHERE NOT b.archived AND c.status<>'archived') AS copies,
  (SELECT count(*) FROM copies WHERE status='borrowed') AS borrowed,
  (SELECT count(*) FROM members) AS members, (SELECT count(*) FROM transactions WHERE date::date=${NOW}::date) AS today`)));

// users
app.get('/api/users', LIB, h(() => all(`SELECT u.id, u.username, u.role, u.member_id, m.id_number, m.first_name || ' ' || m.last_name AS member
  FROM users u LEFT JOIN members m ON m.id=u.member_id ORDER BY u.role, u.username`)));
app.post('/api/users', LIB, h(async (req) => {
  const d = req.body, username = String(d.username ?? '').trim();
  if (!username || !d.password || String(d.password).length < 6) throw fail(400, 'Username and a password of 6+ characters are required');
  if (!['librarian', 'member'].includes(d.role)) throw fail(400, 'Role must be librarian or member');
  let memberId = null;
  if (d.role === 'member') {
    memberId = (await get('SELECT id FROM members WHERE id_number=?', String(d.id_number ?? '').trim()))?.id;
    if (!memberId) throw fail(400, 'Member accounts need the ID number of a registered member');
  }
  if (await get('SELECT 1 FROM users WHERE username=?', username)) throw fail(409, `Username "${username}" is taken`);
  await run('INSERT INTO users(username, pass, role, member_id) VALUES(?,?,?,?)', username, hash(String(d.password)), d.role, memberId);
}));
app.put('/api/users/:id/password', need('librarian', 'member'), h(async (req) => {
  const id = intId(req.params.id);
  if (req.user!.role !== 'librarian' && req.user!.id !== id) throw fail(403, 'You can only change your own password');
  if (!req.body.password || String(req.body.password).length < 6) throw fail(400, 'Password must be 6+ characters');
  if (!(await run('UPDATE users SET pass=? WHERE id=?', hash(String(req.body.password)), id)).rowCount) throw fail(404, 'User not found');
  await run('DELETE FROM sessions WHERE user_id=? AND token<>?', id, req.token); // sign out other devices
}));
app.delete('/api/users/:id', LIB, h(async (req) => {
  const id = intId(req.params.id);
  if (req.user!.id === id) throw fail(400, 'You cannot delete your own account');
  if (!(await run('DELETE FROM users WHERE id=?', id)).rowCount) throw fail(404, 'User not found');
}));

app.use('/api', (_req, _res, next) => next(fail(404, 'Not found')));
app.use((err: HttpError, _req: Request, res: Response, _next: NextFunction) => {
  // Map Postgres errors users can cause (bad dates/numbers, duplicates) to readable 4xx messages.
  let status = err.status, msg = err.message;
  if (!status && err.type === 'entity.too.large') [status, msg] = [413, 'Upload is too large — split the file or use a smaller cover image'];
  if (!status && err.type === 'entity.parse.failed') [status, msg] = [400, 'Invalid request data'];
  if (!status && err.code?.startsWith?.('22')) [status, msg] = [400, 'One of the values is invalid (check dates and numbers)'];
  if (!status && err.code === '23505') [status, msg] = [409, 'That record already exists'];
  if (!status) console.error(err);
  res.status(status || 500).json({ error: status ? msg : 'Something went wrong on the server. Please try again.' });
});

