'use client';
import Link from 'next/link';
import { attempt, modal, toast, useMe } from '@/components/feedback';
import { Icon } from '@/components/icons';
import { Cover, Loader, Options, PageHead, Pager, Pills, ScanButton, State, Stock, Table, useFilterSubmit, useLoad, useQuery, useTitle, type Col } from '@/components/ui';
import { api, plural, qs, type Page, type Row } from '@/lib/util';

const FILTERS = ['isbn', 'author', 'tag', 'category', 'publisher', 'edition', 'year', 'available', 'archived'];

export default function Books() {
  const me = useMe(), librarian = me?.role === 'librarian';
  useTitle(librarian ? 'Books' : 'Library Catalog');
  const p = useQuery(), key = qs(p);
  const load = useLoad(() => Promise.all([api<Page>('/books?' + qs({ size: 20, ...p })), api<Row>('/facets')]), key);
  const onFilter = useFilterSubmit('/books');
  const filters = FILTERS.filter((k) => p[k]);
  const searching = !!(p.q || filters.length);

  const archive = (b: Row) => attempt(async () => {
    if (!(await modal({ title: 'Archive this book?', message: `"${b.title}" will be hidden from the catalog. You can restore it later from the Archived filter.`, ok: 'Archive', danger: true }))) return;
    await api('/books/' + b.id, { method: 'DELETE' });
    toast(`Archived "${b.title}".`);
    load.reload();
  });
  const restore = (b: Row) => attempt(async () => {
    await api(`/books/${b.id}/restore`, { body: {} });
    toast('Book restored to the catalog.');
    load.reload();
  });
  const borrow = (b: Row) => attempt(async () => {
    if (!(await modal({ title: 'Borrow this book?', message: `"${b.title}" will be reserved under your name. Pick it up at the library front desk.`, ok: 'Borrow' }))) return;
    const r = await api<Row>('/borrow', { body: { book_id: b.id } });
    toast(`Borrowed copy ${r.code}. Pick it up at the front desk.`);
    load.reload();
  });

  const cols: Col[] = [
    { h: 'Cover', render: (b) => <Link href={`/books/${b.id}`} tabIndex={-1}><Cover b={b} /></Link> },
    { h: 'Title', v: (b) => b.title, render: (b) => <><Link href={`/books/${b.id}`}><b>{b.title}</b></Link><div className="sub">{b.authors || 'Unknown author'}</div></> },
    { h: 'Authors', v: (b) => b.authors, hide: true },
    { h: 'ISBN', v: (b) => b.isbn, cls: 'num' },
    { h: 'Year', v: (b) => b.year, cls: 'num' },
    { h: 'Edition', v: (b) => b.edition },
    { h: 'Publisher', v: (b) => b.publisher },
    { h: 'Category', v: (b) => b.category },
    { h: 'Tags', v: (b) => b.tags, render: (b) => <Pills s={b.tags} k="tag" /> },
    { h: 'Available', v: (b) => b.available, render: (b) => <Stock b={b} /> },
    { h: 'Total copies', v: (b) => b.total_copies, hide: true },
    { h: '', render: (b) => b.archived
      ? <button className="btn sm" onClick={restore(b)}>Restore</button>
      : <span className="actions" style={{ flexWrap: 'nowrap' }}><Link className="btn sm" href={`/books/${b.id}/edit`}><Icon name="edit" />Edit</Link><button className="btn sm danger" onClick={archive(b)}>Archive</button></span> },
  ];

  return (
    <Loader load={load}>{([d, f]) => (
      <>
        <PageHead title={librarian ? 'Books' : 'Library Catalog'}
          sub={`${plural(d.total, 'title')}${searching ? (d.total === 1 ? ' matches' : ' match') + ' your search' : ' in the collection'}`}
          actions={librarian && <><Link className="btn" href="/books/import"><Icon name="upload" />Batch add / update</Link><Link className="btn primary" href="/books/new"><Icon name="plus" />Add book</Link></>} />
        <form key={key} id="filter" className="card" onSubmit={onFilter}>
          <div className="row"><label className="grow">Search<input name="q" type="search" defaultValue={p.q} placeholder="Title, author, ISBN, tag or publisher" /></label>
            <ScanButton field="isbn" submit label="Scan ISBN" /><button className="btn primary"><Icon name="search" />Search</button></div>
          <details open={!!(filters.length || p.sort)} style={{ marginTop: '.75rem' }}>
            <summary className="muted" style={{ cursor: 'pointer' }}>More filters{filters.length ? ` (${filters.length} active)` : ''}</summary>
            <div className="grid" style={{ marginTop: '.75rem' }}>
              <label>ISBN<input name="isbn" defaultValue={p.isbn} /></label>
              <label>Author<input name="author" defaultValue={p.author} /></label>
              <label>Tag<input name="tag" list="dl-tags" defaultValue={p.tag} /></label>
              <label>Category<select name="category" defaultValue={p.category ?? ''}><Options list={[['', 'Any category'], ...f.categories.map((c: Row) => [c.name, `${c.name} (${c.n})`] as [string, string])]} /></select></label>
              <label>Publisher<input name="publisher" list="dl-pub" defaultValue={p.publisher} /></label>
              <label>Edition<input name="edition" defaultValue={p.edition} /></label>
              <label>Year published<input name="year" type="number" min="1000" max="2100" defaultValue={p.year} /></label>
              <label>Stock<select name="available" defaultValue={p.available ?? ''}><Options list={[['', 'Any'], ['1', 'Available now'], ['0', 'All copies out']]} /></select></label>
              {librarian && <label>Status<select name="archived" defaultValue={p.archived ?? ''}><Options list={[['', 'Active'], ['1', 'Archived']]} /></select></label>}
              <label>Sort by<select name="sort" defaultValue={p.sort ?? 'title'}><Options list={[['title', 'Title (A–Z)'], ['year', 'Year (newest first)'], ['newest', 'Recently added']]} /></select></label>
            </div>
            <div className="row" style={{ marginTop: '.75rem' }}><button className="btn primary">Apply filters</button><Link className="btn ghost" href="/books">Clear all</Link></div>
          </details>
          <datalist id="dl-tags">{f.tags.map((t: Row) => <option key={t.name} value={t.name} />)}</datalist>
          <datalist id="dl-pub">{f.publishers.map((t: Row) => <option key={t.name} value={t.name} />)}</datalist>
          {f.tags.length > 0 && (
            <div className="tag-cloud"><span className="muted">Browse by tag: </span>
              {f.tags.slice(0, 30).map((t: Row) => <Link key={t.name} className="pill" href={`/books?tag=${encodeURIComponent(t.name)}`}>{t.name} · {t.n}</Link>)}
            </div>
          )}
        </form>
        {librarian
          ? <Table cols={cols} rows={d.rows} title="Book list" all={() => api<Page>('/books?' + qs({ ...p, page: 1, size: 5000 })).then((r) => r.rows)} empty="No books match your search." />
          : d.rows.length
            ? <div className="book-grid">{d.rows.map((b) => (
                <article key={b.id} className="book-card">
                  <Link href={`/books/${b.id}`} tabIndex={-1}><Cover b={b} /></Link>
                  <div className="body"><Link className="t" href={`/books/${b.id}`}>{b.title}</Link><span className="muted">{b.authors || 'Unknown author'}{b.year ? ' · ' + b.year : ''}</span>
                    <div><Stock b={b} /></div>
                    {me?.role === 'member' && b.available ? <button className="btn sm primary" onClick={borrow(b)}>Borrow</button> : null}
                  </div>
                </article>
              ))}</div>
            : <State icon="search" title="No books found" msg={searching ? 'Try a different search or clear the filters.' : 'The catalog is empty.'}>
                {searching && <Link className="btn" href="/books">Clear search</Link>}
              </State>}
        {d.total > 0 && <Pager d={d} />}
      </>
    )}</Loader>
  );
}
