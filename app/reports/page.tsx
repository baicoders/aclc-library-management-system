'use client';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { Loader, Options, PageHead, Table, useFilterSubmit, useLoad, useQuery, useTitle, type Col } from '@/components/ui';
import { api, plural, qs, type Row } from '@/lib/util';

const BY_LABEL: Record<string, string> = { category: 'Category', tag: 'Tag', year: 'Year published', publisher: 'Publisher' };
const PERIOD_LABEL: Record<string, string> = { day: 'Day', week: 'Week', month: 'Month', year: 'Year' };

export default function Reports() {
  useTitle('Reports');
  const p = useQuery(), key = qs(p);
  const by = p.by || 'category', period = p.period || 'day';
  const load = useLoad(async () => {
    if (p.from && p.to && p.from > p.to) throw Object.assign(new Error('"From" date must be before the "To" date.'), { status: 400 });
    return Promise.all([api<Row>('/stats'), api<Row>('/reports/books?by=' + by), api<Row[]>('/reports/transactions?' + qs({ period, from: p.from, to: p.to }))]);
  }, key);
  const filter = useFilterSubmit('/reports');
  const byLabel = BY_LABEL[by] ?? by;
  return (
    <Loader load={load}>{([s, b, t]) => {
      const max = Math.max(1, ...b.groups.map((g: Row) => g.titles));
      const tmax = Math.max(1, ...t.map((r) => r.total));
      const bookCols: Col[] = [
        { h: byLabel, v: (g) => g.name ?? '(none)', render: (g) => g.name == null ? <span className="muted">(none)</span> : <Link href={`/books?${by}=${encodeURIComponent(g.name)}`}>{g.name}</Link> },
        { h: 'Titles', v: (g) => g.titles, cls: 'num' },
        { h: '', render: (g) => <div className="bar"><span style={{ width: `${(g.titles / max) * 100}%` }} /></div> },
        { h: 'Copies', v: (g) => g.copies, cls: 'num' }, { h: 'Borrowed', v: (g) => g.borrowed, cls: 'num' },
      ];
      const txCols: Col[] = [
        { h: PERIOD_LABEL[period] ?? period, v: (r) => r.period, cls: 'num' }, { h: 'Total', v: (r) => r.total, cls: 'num' },
        { h: '', render: (r) => <div className="bar"><span style={{ width: `${(r.total / tmax) * 100}%` }} /></div> },
        { h: 'Borrows', v: (r) => r.borrows, cls: 'num' }, { h: 'Returns', v: (r) => r.returns, cls: 'num' }, { h: 'Other', v: (r) => r.others, cls: 'num' },
      ];
      return (
        <>
          <PageHead title="Reports" sub="Every table can be exported to Excel or PDF." />
          <div className="stats">
            <div className="stat"><b>{s.books}</b><span>Titles</span></div><div className="stat"><b>{s.copies}</b><span>Copies</span></div>
            <div className="stat"><b>{s.borrowed}</b><span>Borrowed now</span></div><div className="stat"><b>{s.members}</b><span>Members</span></div>
            <div className="stat"><b>{s.today}</b><span>Transactions today</span></div>
          </div>
          <div className="card">
            <div className="section-title" style={{ marginTop: 0 }}><h2>Books by {byLabel.toLowerCase()}</h2>
              <form key={key} className="row" onSubmit={filter}>
                <input type="hidden" name="period" value={period} /><input type="hidden" name="from" value={p.from ?? ''} /><input type="hidden" name="to" value={p.to ?? ''} />
                <select name="by" aria-label="Group books by" defaultValue={by} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
                  <Options list={[['category', 'By category'], ['tag', 'By tag'], ['year', 'By year published'], ['publisher', 'By publisher']]} />
                </select>
              </form>
            </div>
            <p className="muted" style={{ marginTop: 0 }}>Totals: {plural(b.totals.titles, 'title')} · {b.totals.copies} {b.totals.copies === 1 ? 'copy' : 'copies'} · {b.totals.borrowed} borrowed. Click a group to see its books.</p>
            <Table cols={bookCols} rows={b.groups} title={`Books by ${byLabel}`} empty="No books yet." />
          </div>
          <div className="card">
            <div className="section-title" style={{ marginTop: 0 }}><h2>Transactions</h2><Link href={`/transactions?${qs({ from: p.from, to: p.to })}`}>View detailed list →</Link></div>
            <form key={key} className="row" onSubmit={filter}>
              <input type="hidden" name="by" value={by} />
              <label>Group per<select name="period" defaultValue={period}><Options list={[['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']]} /></select></label>
              <label>From<input type="date" name="from" defaultValue={p.from} /></label><label>To<input type="date" name="to" defaultValue={p.to} /></label>
              <button className="btn primary">Show</button>
              {(p.from || p.to) && <Link className="btn ghost" href={`/reports?${qs({ by, period })}`}>Clear dates</Link>}
            </form>
            <div style={{ marginTop: '.5rem' }}><Table cols={txCols} rows={t} title={`Transactions per ${period}`} empty="No transactions in this range." /></div>
          </div>
          <div className="quick">
            <Link href="/books"><span className="ic"><Icon name="book" /></span><span>Full book list<small>Filter, then export</small></span></Link>
            <Link href="/members"><span className="ic"><Icon name="users" /></span><span>All members<small>Open one for full history</small></span></Link>
            <Link href="/members?not_returned=1"><span className="ic"><Icon name="alert" /></span><span>Unreturned books<small>Members with open loans</small></span></Link>
          </div>
        </>
      );
    }}</Loader>
  );
}
