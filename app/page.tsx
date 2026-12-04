'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useMe } from '@/components/feedback';
import { Icon } from '@/components/icons';
import { Loader, PageHead, Table, TX_COLS, useLoad, useTitle } from '@/components/ui';
import { api, type Page, type Row } from '@/lib/util';

// Librarians land on the dashboard; everyone else on the catalog.
export default function Home() {
  const me = useMe(), router = useRouter();
  useEffect(() => { if (me?.role !== 'librarian') router.replace('/books'); }, [me, router]);
  return me?.role === 'librarian' ? <Dashboard /> : null;
}

function Dashboard() {
  useTitle('Dashboard');
  const load = useLoad(() => Promise.all([api<Row>('/stats'), api<Page>('/transactions?size=8')]), 'dashboard');
  return (
    <Loader load={load}>{([s, t]) => (
      <>
        <PageHead title="Dashboard" sub={new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} />
        <div className="stats">
          <div className="stat"><b>{s.books}</b><span>Book titles</span></div><div className="stat"><b>{s.copies}</b><span>Copies in library</span></div>
          <div className="stat"><b>{s.borrowed}</b><span>Currently borrowed</span></div><div className="stat"><b>{s.members}</b><span>Members</span></div>
          <div className="stat"><b>{s.today}</b><span>Transactions today</span></div>
        </div>
        <div className="quick">
          <Link href="/circulation"><span className="ic"><Icon name="swap" /></span><span>Borrow / Return<small>Scan a card and a book</small></span></Link>
          <Link href="/books/new"><span className="ic"><Icon name="plus" /></span><span>Add a book<small>Scan ISBN to auto-fill</small></span></Link>
          <Link href="/members/new"><span className="ic"><Icon name="users" /></span><span>Register member<small>Then print their card</small></span></Link>
          <Link href="/members?not_returned=1"><span className="ic"><Icon name="alert" /></span><span>Unreturned books<small>Members with open loans</small></span></Link>
        </div>
        <div className="section-title"><h2>Recent activity</h2><Link href="/transactions">View all →</Link></div>
        <Table cols={TX_COLS} rows={t.rows} title="Recent transactions" empty="No activity yet — transactions appear here as you work." />
      </>
    )}</Loader>
  );
}
