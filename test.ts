// End-to-end API check against an in-process Postgres (PGlite) — no Supabase needed: `npm test`
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import type { AddressInfo } from 'node:net';
import { app, useDb, setup } from './server/app';

const lite = new PGlite({ parsers: { 20: Number, 1114: (s) => s, 1082: (s) => s } });
const q = (text: string, params?: unknown[]): Promise<any> => (params ? lite.query(text, params).then((r: any) => ({ rows: r.rows, rowCount: r.affectedRows })) : lite.exec(text).then((r: any) => r.at(-1)));
useDb({ query: q, connect: async () => ({ query: q, release() {} }) }); // tests run sequentially, so one connection is enough
process.env.ADMIN_PASSWORD = 'admin123';
assert.equal(await setup(), 'admin123', 'seeds admin on first setup');
assert.equal(await setup(), null, 'setup is re-runnable');

const server = app.listen(0);
const base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
const jar = { cookie: '' };
const call = async (path: string, body?: unknown, method?: string | null, c: { cookie?: string } = jar): Promise<any> => {
  const r = await fetch(base + path, { method: method || (body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', cookie: c.cookie ?? '' }, body: body ? JSON.stringify(body) : undefined });
  c.cookie = r.headers.get('set-cookie')?.split(';')[0] ?? c.cookie;
  const data = await r.json();
  return Array.isArray(data) ? data : { status: r.status, ...data };
};
const login = (username: string, password: string, c: { cookie?: string } = jar) => call('/login', { username, password }, null, c);
let checks = 0;
const t = async (_name: string, fn: () => Promise<void>) => { await fn(); checks++; };

try {
  await t('guest access', async () => {
    assert.equal((await call('/members')).status, 401);
    assert.equal((await call('/me')).user, null);
    assert.equal((await call('/books')).status, 200, 'guests browse the catalog');
    assert.equal((await login('admin', 'wrong')).status, 401);
    assert.equal((await login('admin', 'admin123')).role, 'librarian');
  });

  let id: number;
  await t('add & search books', async () => {
    ({ id } = await call('/books', { isbn: '978-0-13-235088-4', title: 'Clean Code', year: '2008', edition: '1st', publisher: 'Prentice Hall', category: 'Educational',
      authors: ['Robert Martin', 'Dean Wampler'], tags: ['Educational', 'programming', 'PROGRAMMING'], copies: 2 }));
    await call('/books', { title: 'The Hobbit', year: 1937, category: 'Entertainment', authors: 'J. R. R. Tolkien', tags: 'fantasy; novel', copies: 1 });
    await call('/books', { title: 'Untitled Draft' }); // no ISBN, no copies
    assert.equal((await call('/books', { title: '  ' })).status, 400, 'title required');
    assert.equal((await call('/books', { isbn: '9780132350884', title: 'dup' })).status, 409);
    assert.equal((await call('/books', { title: 'x', copies: -1 })).status, 400);
    const b = await call(`/books/${id}`);
    assert.equal(b.tags, 'educational; programming', 'tags lower-cased and de-duplicated');
    assert.equal(b.isbn, '9780132350884', 'ISBN normalised');
    assert.equal(b.copies.length, 2);
    assert.equal((await call('/books?author=WAMPLER')).total, 1, 'author search is case-insensitive');
    assert.equal((await call('/books?q=clean')).total, 1);
    assert.equal((await call('/books?q=978-0132350884')).total, 1, 'q matches hyphenated ISBN');
    assert.equal((await call('/books?tag=Fantasy')).total, 1);
    assert.equal((await call('/books?category=educational')).total, 1);
    assert.equal((await call('/books?year=1937')).total, 1);
    assert.equal((await call('/books?edition=1st')).total, 1);
    assert.equal((await call('/books?publisher=prentice')).total, 1);
    assert.equal((await call('/books?available=0')).total, 1, 'Untitled Draft has no copies');
    assert.deepEqual((await call('/books?sort=year')).rows.map((r: any) => r.year), [2008, 1937, null], 'nulls last');
    const pg2 = await call('/books?size=2&page=2');
    assert.deepEqual([pg2.total, pg2.rows.length, pg2.page], [3, 1, 2]);
    assert.equal((await call('/books/abc')).status, 400);
    assert.equal((await call('/isbn/123')).status, 400, 'ISBN lookup validates length');
    assert.equal((await call('/books/99999')).status, 404);
    const f = await call('/facets');
    assert.ok(f.tags.some((x: any) => x.name === 'programming') && f.categories.length === 2);
  });

  await t('edit book & copies', async () => {
    assert.equal((await call(`/books/${id}`, { copies: 3, description: 'Agile craftsmanship' }, 'PUT')).id, id);
    const b = await call(`/books/${id}`);
    assert.deepEqual([b.total_copies, b.description, b.title], [3, 'Agile craftsmanship', 'Clean Code'], 'partial update keeps other fields');
    assert.deepEqual(b.copies.map((c: any) => c.code), ['B00001-1', 'B00001-2', 'B00001-3']);
    await call(`/books/${id}`, { copies: 1 }, 'PUT');
    await call(`/books/${id}`, { copies: 2 }, 'PUT');
    const codes = (await call(`/books/${id}`)).copies.map((c: any) => `${c.code}:${c.status}`);
    assert.deepEqual(codes, ['B00001-1:available', 'B00001-2:archived', 'B00001-3:archived', 'B00001-4:available'], 'retired codes are never reused');
    assert.equal((await call(`/books/${id}`, { title: '' }, 'PUT')).status, 400);
  });

  await t('batch import', async () => {
    const r = await call('/books/batch', { offset: 100, rows: [
      { isbn: 9780132350884, copies: 4 },
      { ISBN: '9780596517748', Title: 'JavaScript: The Good Parts', Author: 'Douglas Crockford', 'No. Copies': 1, 'Year Published': 2008 },
      { isbn: '1' },
    ] });
    assert.deepEqual([r.added, r.updated], [1, 1], JSON.stringify(r));
    assert.deepEqual(r.errors, ['Row 104: Title is required'], 'row numbers include the chunk offset');
    assert.equal((await call(`/books/${id}`)).total_copies, 4);
    assert.equal((await call('/books?isbn=9780596517748')).rows[0].authors, 'Douglas Crockford');
    assert.equal((await call('/books/batch', { rows: [] })).status, 400);
  });

  let m: any;
  await t('members', async () => {
    m = await call('/members', { id_number: '2024-001', first_name: ' Ana ', middle_name: 'Reyes', last_name: 'Cruz', type: 'student' });
    await call('/members', { id_number: 'T-01', first_name: 'Ben', last_name: 'Santos', type: 'teacher' });
    assert.equal((await call('/members', { id_number: '2024-001', first_name: 'X', last_name: 'Y' })).status, 409);
    assert.equal((await call('/members', { id_number: '9', first_name: 'X', last_name: 'Y', type: 'alien' })).status, 400);
    assert.equal((await call('/members', { id_number: '9', first_name: 'X' })).status, 400);
    assert.equal((await call('/members?q=ana reyes')).total, 1, 'full-name search incl. middle name');
    assert.equal((await call('/members?q=ana cruz')).total, 1);
    assert.equal((await call('/members?last_name=SANTOS')).total, 1);
    assert.equal((await call('/members?type=teacher')).total, 1);
    assert.equal((await call('/members?id_number=T-01')).total, 1);
    const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
    assert.equal((await call(`/members?from=${day}&to=${day}`)).total, 2, 'registration date filter uses Manila time');
    assert.equal((await call('/members?from=garbage')).status, 400);
    assert.equal((await call(`/members/${m.id}`)).first_name, 'Ana', 'names trimmed');
    assert.equal((await call('/members/by-number/nope')).status, 404);
  });

  let loan: any;
  await t('borrow & return', async () => {
    loan = await call('/borrow', { id_number: '2024-001', code: '9780132350884' }); // ISBN picks a free copy
    assert.equal(loan.code, 'B00001-1');
    assert.equal((await call('/borrow', { id_number: '2024-001', code: 'b00001-1' })).status, 400, 'copy codes are case-insensitive; already borrowed');
    assert.equal((await call('/borrow', { id_number: 'nobody', code: 'B00001-4' })).status, 404);
    assert.equal((await call('/borrow', { id_number: '2024-001', code: 'ZZZ' })).status, 404);
    assert.equal((await call(`/books/${id}`, { copies: 0 }, 'PUT')).status, 400, 'cannot retire a borrowed copy');
    assert.equal((await call('/books/' + id, null, 'DELETE')).status, 400, 'cannot archive while borrowed');
    assert.equal((await call(`/members/${m.id}`, null, 'DELETE')).status, 400, 'cannot delete member with open loan');
    const p = await call(`/members/${m.id}`);
    assert.deepEqual([p.not_returned, p.total_borrowed, p.preferred_tags.length, p.most_read[0].title], [1, 1, 2, 'Clean Code']);
    assert.equal((await call('/members?not_returned=1')).total, 1);
    assert.equal((await call(`/books/${id}`)).copies.find((c: any) => c.code === loan.code).member, 'Ana Cruz');
    assert.equal((await call('/stats')).borrowed, 1);
    assert.equal((await call('/return', { code: loan.code.toLowerCase() })).title, 'Clean Code');
    assert.equal((await call('/return', { loan_id: loan.loan })).status, 404, 'double return rejected');
    assert.equal((await call('/return', { code: 'NOPE' })).status, 404);
    const after = await call(`/members/${m.id}`);
    assert.equal(after.not_returned, 0);
    assert.ok(after.loans[0].returned_at, 'return date recorded');
    const hobbit = (await call('/books?q=hobbit')).rows[0];
    await call('/borrow', { id_number: 'T-01', code: (await call(`/books/${hobbit.id}`)).copies[0].code });
    assert.equal((await call('/borrow', { id_number: '2024-001', book_id: hobbit.id })).status, 404, 'no free copy left');
  });

  await t('archive & restore', async () => {
    const js = (await call('/books?isbn=9780596517748')).rows[0];
    const copiesBefore = (await call('/stats')).copies;
    await call('/books/' + js.id, null, 'DELETE');
    assert.equal((await call('/stats')).copies, copiesBefore - 1, 'archived copies leave the totals');
    assert.equal((await call('/books?isbn=9780596517748')).total, 0, 'archived books leave the catalog');
    assert.equal((await call('/books?archived=1')).total, 1);
    assert.equal((await call('/borrow', { id_number: '2024-001', code: '9780596517748' })).status, 404, 'archived books cannot be borrowed');
    await call(`/books/${js.id}/restore`, {});
    assert.equal((await call('/books?isbn=9780596517748')).rows[0].available, 1, 'restore brings the copies back');
    assert.equal((await call(`/books/${js.id}/restore`, {})).status, 404);
  });

  await t('transactions & reports', async () => {
    const tx = await call('/transactions?member=Ana');
    assert.deepEqual(tx.rows.map((r: any) => r.type), ['Return', 'Borrow', 'Add Member']);
    assert.equal((await call('/transactions?member=2024-001')).total, 3, 'search member by ID number');
    assert.equal((await call('/transactions?id=TX-000001')).rows[0].type, 'Add Book');
    assert.equal((await call('/transactions?book=B00001-1')).total, 2);
    assert.equal((await call('/transactions?book=clean code&type=Borrow')).total, 1);
    assert.equal((await call(`/transactions?member_id=${m.id}`)).total, 3);
    assert.equal((await call('/transactions?from=2000-01-01&to=2000-01-02')).total, 0);
    assert.equal((await call('/transactions?from=not-a-date')).status, 400, 'bad input is a 400, not a crash');
    assert.equal((await call('/transactions?id=abc')).total, 0);
    const total = (await call('/transactions')).total;
    for (const period of ['day', 'week', 'month', 'year']) assert.equal((await call(`/reports/transactions?period=${period}`))[0].total, total, period);
    assert.match((await call('/reports/transactions?period=week'))[0].period, /^\d{4}-W\d{2}$/);
    const byTag = await call('/reports/books?by=tag');
    assert.ok(byTag.groups.some((g: any) => g.name === 'educational' && g.copies === 4 && g.borrowed === 0));
    assert.equal(byTag.totals.titles, 4);
    assert.ok((await call('/reports/books?by=year')).groups.some((g: any) => g.name === 2008 && g.titles === 2));
    assert.ok((await call('/reports/books?by=publisher')).groups.some((g: any) => g.name === null));
    assert.equal((await call('/reports/books')).groups.length, 3, 'category default: Educational, Entertainment, none');
  });

  await t('users & sessions', async () => {
    assert.equal((await call('/users', { username: 'ana', password: '123', role: 'member', id_number: '2024-001' })).status, 400, 'short password');
    assert.equal((await call('/users', { username: 'ana', password: 'secret1', role: 'member', id_number: 'nope' })).status, 400);
    assert.equal((await call('/users', { username: 'ana', password: 'secret1', role: 'boss' })).status, 400);
    await call('/users', { username: 'ana', password: 'secret1', role: 'member', id_number: '2024-001' });
    assert.equal((await call('/users', { username: 'ana', password: 'secret1', role: 'librarian' })).status, 409);
    const users = await call('/users');
    assert.equal(users.length, 2);
    const adminId = users.find((u: any) => u.username === 'admin').id, anaId = users.find((u: any) => u.username === 'ana').id;
    assert.equal((await call(`/users/${adminId}`, null, 'DELETE')).status, 400, 'cannot delete yourself');

    const phone = { cookie: '' }, laptop = { cookie: '' };
    await login('ana', 'secret1', phone);
    await login('ana', 'secret1', laptop);
    assert.equal((await call('/me', null, null, phone)).user.member_id, m.id);
    assert.equal((await call('/borrow', { book_id: id }, null, phone)).member, 'Ana Reyes Cruz', 'members borrow for themselves');
    assert.equal((await call('/borrow', { book_id: id, id_number: 'T-01' }, null, phone)).member, 'Ana Reyes Cruz', 'members cannot borrow for others');
    assert.equal((await call('/transactions', null, null, phone)).status, 403);
    assert.equal((await call('/return', { code: 'B00001-4' }, null, phone)).status, 403);
    assert.equal((await call('/books', { title: 'hack' }, null, phone)).status, 403);
    assert.equal((await call(`/members/${m.id + 1}`, null, null, phone)).status, 403);
    assert.equal((await call(`/members/${m.id}`, null, null, phone)).not_returned, 2);
    assert.equal((await call('/books/' + id, null, null, phone)).copies, undefined, 'members do not see borrower details');
    assert.equal((await call(`/users/${adminId}/password`, { password: 'hacked1' }, 'PUT', phone)).status, 403);

    await call(`/users/${anaId}/password`, { password: 'newpass1' }, 'PUT', phone);
    assert.ok((await call('/me', null, null, phone)).user, 'current device stays signed in');
    assert.equal((await call('/me', null, null, laptop)).user, null, 'other devices signed out');
    assert.equal((await login('ana', 'secret1', laptop)).status, 401);
    assert.equal((await login('ana', 'newpass1', laptop)).username, 'ana');
    await call('/logout', {}, null, phone);
    assert.equal((await call('/me', null, null, phone)).user, null, 'logout ends the session');
    assert.equal((await call(`/users/${anaId}`, null, 'DELETE')).ok, true);
    assert.equal((await call('/me', null, null, laptop)).user, null, 'deleting a user ends their sessions');
    assert.equal((await call('/nope')).status, 404);
  });

  await t('security', async () => {
    const r = await fetch(base + '/books?archived=1');
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
    assert.ok((await r.json()).rows.every((b: any) => !b.archived), 'guests cannot list archived books');
    const lr = await fetch(base + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"username":"admin","password":"admin123"}' });
    assert.ok(!/Secure/.test(lr.headers.get("set-cookie") ?? ""), 'no Secure flag over plain http');
    assert.equal((await call('/books/1', { copies: 100000 }, 'PUT')).status, 400, 'copies capped');
    for (let i = 0; i < 10; i++) assert.equal((await login('admin', 'bad' + i, {})).status, 401);
    assert.equal((await login('admin', 'admin123', {})).status, 429, 'login rate limited after 10 failures');
  });

  console.log(`All ${checks} test groups passed`);
} finally {
  server.close();
}
