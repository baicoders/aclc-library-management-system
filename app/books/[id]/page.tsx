'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { attempt, modal, printHtml, toast, useMe } from '@/components/feedback';
import { Icon } from '@/components/icons';
import { Cover, Loader, Pills, Returned, StatusBadge, Stock, Table, TX_COLS, qrDataUrl, useLoad, useTitle } from '@/components/ui';
import { api, esc, type Row } from '@/lib/util';

export default function Book() {
  const id = useParams<{ id: string }>()?.id ?? '';
  const load = useLoad(() => api<Row>('/books/' + id), id);
  useTitle(load.data?.title ?? 'Book');
  return <Loader load={load}>{(b) => <Detail b={b} reload={load.reload} />}</Loader>;
}

function Detail({ b, reload }: { b: Row; reload: () => void }) {
  const me = useMe(), librarian = me?.role === 'librarian';

  const labels = attempt(async () => {
    const active = (b.copies as Row[]).filter((c) => c.status !== 'archived');
    if (!active.length) return toast('This book has no copies to label.', 'error');
    const qrs = await Promise.all(active.map((c) => qrDataUrl(c.code, 96)));
    printHtml(`<div class="labels">${active.map((c, i) => `<div><img src="${qrs[i]}" width="96" height="96" alt=""><b>${esc(c.code)}</b><br>${esc(b.title.slice(0, 40))}</div>`).join('')}</div>`);
  });
  const borrow = attempt(async () => {
    if (!(await modal({ title: 'Borrow this book?', message: 'A copy will be reserved under your name. Pick it up at the library front desk.', ok: 'Borrow' }))) return;
    const r = await api<Row>('/borrow', { body: { book_id: b.id } });
    toast(`Borrowed copy ${r.code}. Pick it up at the front desk.`);
    reload();
  });

  return (
    <>
      <p style={{ margin: '0 0 1rem' }}><Link href="/books">← Back to books</Link></p>
      <div className="card"><div className="detail"><Cover b={b} cls="big" />
        <div className="info">
          <div className="actions" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div><h1>{b.title}</h1><p className="muted" style={{ margin: '.3rem 0 0' }}>{b.authors || 'Unknown author'}</p></div>
            <div className="actions no-print">
              {librarian && <>
                <Link className="btn" href={`/transactions?book_id=${b.id}`}><Icon name="list" />Transactions</Link>
                <button className="btn" onClick={labels}><Icon name="printer" />Copy labels</button>
                <Link className="btn primary" href={`/books/${b.id}/edit`}><Icon name="edit" />Edit</Link>
              </>}
              {me?.role === 'member' && b.available ? <button className="btn primary" onClick={borrow}>Borrow</button> : null}
            </div>
          </div>
          <div style={{ marginTop: '.75rem' }}><Stock b={b} /> {b.archived ? <span className="badge bad">Archived</span> : null}</div>
          <dl className="facts">
            <dt>ISBN</dt><dd className="num">{b.isbn || '—'}</dd>
            <dt>Author(s)</dt><dd>{b.authors ? <Pills s={b.authors} k="author" /> : '—'}</dd>
            <dt>Year published</dt><dd>{b.year || '—'}</dd>
            <dt>Edition</dt><dd>{b.edition || '—'}</dd>
            <dt>Publisher</dt><dd>{b.publisher || '—'}</dd>
            <dt>Category</dt><dd>{b.category ? <Link href={`/books?category=${encodeURIComponent(b.category)}`}>{b.category}</Link> : '—'}</dd>
            <dt>Tags</dt><dd>{b.tags ? <Pills s={b.tags} k="tag" /> : '—'}</dd>
            <dt>Copies</dt><dd>{b.available} available · {b.total_copies - b.available} borrowed · {b.total_copies} total</dd>
          </dl>
          {b.description && <><h3 style={{ marginTop: '1.25rem' }}>Description</h3><p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{b.description}</p></>}
        </div>
      </div></div>
      {librarian && <>
        <div className="section-title"><h2>Copies</h2></div>
        <Table cols={[
          { h: 'Copy ID', v: (c) => c.code, cls: 'num' },
          { h: 'Status', v: (c) => c.status, render: (c) => <StatusBadge s={c.status} /> },
          { h: 'Borrowed by', v: (c) => c.member, render: (c) => (c.member_id ? <Link href={`/members/${c.member_id}`}>{c.member}</Link> : null) },
          { h: 'Since', v: (c) => c.borrowed_at },
        ]} rows={b.copies} title={`Copies - ${b.title}`} empty="No copies yet — edit the book to set the number of copies." />
        <div className="section-title"><h2>Members who borrowed this book</h2></div>
        <Table cols={[
          { h: 'Member', v: (l) => l.member, render: (l) => (l.member ? <Link href={`/members/${l.member_id}`}>{l.member}</Link> : <span className="muted">(deleted member)</span>) },
          { h: 'ID number', v: (l) => l.id_number },
          { h: 'Copy ID', v: (l) => l.code },
          { h: 'Borrowed', v: (l) => l.borrowed_at },
          { h: 'Returned', v: (l) => l.returned_at || 'Not returned', render: (l) => <Returned l={l} /> },
        ]} rows={b.loans} title={`Borrowers - ${b.title}`} empty="Nobody has borrowed this book yet." />
        <div className="section-title"><h2>Transactions</h2></div>
        <Table cols={TX_COLS} rows={b.transactions} title={`Transactions - ${b.title}`} />
      </>}
    </>
  );
}
