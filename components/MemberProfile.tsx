'use client';
import Link from 'next/link';
import { useMe } from './feedback';
import { Icon } from './icons';
import { Returned, Table, type Col } from './ui';
import { fullName, type Row } from '@/lib/util';

const LOAN_COLS: Col[] = [
  { h: 'Book', v: (l) => l.title, render: (l) => <Link href={`/books/${l.book_id}`}>{l.title}</Link> },
  { h: 'Copy ID', v: (l) => l.code, cls: 'num' },
  { h: 'Borrowed', v: (l) => l.borrowed_at, cls: 'num' },
  { h: 'Returned', v: (l) => l.returned_at || 'Not returned', render: (l) => <Returned l={l} /> },
];
const READ_COLS: Col[] = [
  { h: 'Book', v: (b) => b.title, render: (b) => <Link href={`/books/${b.id}`}>{b.title}</Link> },
  { h: 'Times borrowed', v: (b) => b.times, cls: 'num' },
];

// Member profile body (GET /members/:id). Used by /members/[id] and /profile.
// `reload` is accepted for callers that mutate around it; the profile itself has no actions that need it.
export function MemberProfile({ m }: { m: Row; reload?: () => void }) {
  const me = useMe();
  const lib = me?.role === 'librarian', mine = me?.member_id === m.id, name = fullName(m);
  const open = (m.loans as Row[]).filter((l) => !l.returned_at);
  return (
    <>
      {lib && <p style={{ margin: '0 0 1rem' }}><Link href="/members">← Back to members</Link></p>}
      <div className="card"><div className="page-head" style={{ margin: 0 }}>
        <div><h1>{name}</h1><p className="muted">{m.id_number} · {m.type ? <span className="badge">{m.type}</span> : 'member'} · registered {String(m.created_at).slice(0, 10)}</p></div>
        <div className="actions no-print">
          <Link className="btn" href={`/members/${m.id}/card`}><Icon name="card" />Membership card</Link>
          {lib && <>
            <Link className="btn" href={`/transactions?member_id=${m.id}`}><Icon name="list" />Transactions</Link>
            <Link className="btn primary" href={`/members/${m.id}/edit`}><Icon name="edit" />Edit</Link>
          </>}
        </div>
      </div></div>
      <div className="stats">
        <div className="stat"><b>{m.total_borrowed}</b><span>Books borrowed</span></div>
        <div className="stat"><b style={m.not_returned ? { color: 'var(--bad)' } : undefined}>{m.not_returned}</b><span>Not returned</span></div>
        <div className="stat"><b>{m.most_read.length}</b><span>Different titles read</span></div>
      </div>
      <div className="card"><h2>{mine ? 'Your favorite' : 'Preferred'} tags</h2>
        {m.preferred_tags.length
          ? (m.preferred_tags as Row[]).map((t) => <Link key={t.tag} className="pill" href={`/books?tag=${encodeURIComponent(t.tag)}`}>{t.tag} · {t.times}</Link>)
          : <span className="muted">Appears after borrowing tagged books.</span>}
      </div>
      <div className="section-title"><h2>Books not returned</h2></div>
      <Table cols={LOAN_COLS} rows={open} title={`Not returned - ${name}`} empty="All books are returned. 🎉" />
      <div className="section-title"><h2>Most read books</h2></div>
      <Table cols={READ_COLS} rows={m.most_read} title={`Most read - ${name}`} empty="No books borrowed yet." />
      <div className="section-title"><h2>Borrowing history</h2></div>
      <Table cols={LOAN_COLS} rows={m.loans} title={`Borrowing history - ${name}`} empty="No borrowing history yet." />
    </>
  );
}
export default MemberProfile;
