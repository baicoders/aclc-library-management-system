'use client';
import Link from 'next/link';
import { toast } from '@/components/feedback';
import { Icon } from '@/components/icons';
import { Loader, Options, PageHead, Pager, Table, TX_COLS, useFilterSubmit, useLoad, useQuery, useTitle } from '@/components/ui';
import { api, fd, plural, qs, TX_TYPES, type Page } from '@/lib/util';

export default function Transactions() {
  useTitle('Transactions');
  const p = useQuery(), key = qs(p);
  const load = useLoad(() => api<Page>('/transactions?' + key), key);
  const filter = useFilterSubmit('/transactions');
  const filtered = Object.keys(p).some((k) => !['page', 'size'].includes(k));
  return (
    <Loader load={load}>{(d) => (
      <>
        <PageHead title="Transactions" sub={`${plural(d.total, 'transaction')}${filtered ? (d.total === 1 ? ' matches' : ' match') + ' your filters' : ' recorded'}`} />
        <form key={key} className="card" onSubmit={(e) => {
          const { from, to } = fd(e.currentTarget);
          if (from && to && from > to) { e.preventDefault(); return toast('"From" date must be before the "To" date.', 'error'); }
          filter(e);
        }}>
          <div className="grid">
            <label>Transaction ID<input name="id" defaultValue={p.id} placeholder="TX-000123" /></label>
            <label>Type<select name="type" defaultValue={p.type ?? ''}><Options list={[['', 'Any type'], ...TX_TYPES.map((t): [string, string] => [t, t])]} /></select></label>
            <label>From<input type="date" name="from" defaultValue={p.from} /></label>
            <label>To<input type="date" name="to" defaultValue={p.to} /></label>
            <label>Member<input name="member" defaultValue={p.member} placeholder="Name or ID number" /></label>
            <label>Book<input name="book" defaultValue={p.book} placeholder="Title, ISBN or copy ID" /></label>
            {p.member_id && <input type="hidden" name="member_id" value={p.member_id} />}
            {p.book_id && <input type="hidden" name="book_id" value={p.book_id} />}
          </div>
          {(p.member_id || p.book_id) && (
            <p className="notice" style={{ margin: '.9rem 0 0' }}>Showing transactions for one {p.member_id ? 'member' : 'book'}. <Link href="/transactions">Show all</Link></p>
          )}
          <div className="row" style={{ marginTop: '.9rem' }}>
            <button className="btn primary"><Icon name="search" />Search</button><Link className="btn ghost" href="/transactions">Clear</Link>
          </div>
        </form>
        <Table cols={TX_COLS} rows={d.rows} title="Transactions" empty="No transactions match your filters."
          all={() => api<Page>('/transactions?' + qs({ ...p, page: 1, size: 5000 })).then((r) => r.rows)} />
        {d.total ? <Pager d={d} /> : null}
      </>
    )}</Loader>
  );
}
