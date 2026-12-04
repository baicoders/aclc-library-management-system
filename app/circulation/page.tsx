'use client';
import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { attempt, toast, useMe } from '@/components/feedback';
import { Icon } from '@/components/icons';
import { Loader, PageHead, ScanButton, State, Table, TX_COLS, useLoad, useTitle } from '@/components/ui';
import { api, fd, fullName, plural, qs, today, type Page, type Row } from '@/lib/util';

type Mem = { loading: true } | { m: Row } | { err: string } | null;

export default function Circulation() {
  useTitle('Borrow / Return');
  const me = useMe();
  return me?.role === 'librarian' ? <Desk /> : <State icon="alert" cls="err" title="No access" msg="Only librarians can use the circulation desk." />;
}

function Desk() {
  const bor = useRef<HTMLFormElement>(null);
  const shown = useRef('');
  const [mem, setMem] = useState<Mem>(null);
  const day = today();
  const todayLoad = useLoad(() => api<Page>('/transactions?' + qs({ from: day, size: 50 })), 'today-' + day);
  const field = (n: string) => bor.current!.elements.namedItem(n) as HTMLInputElement;

  const showMember = async (force = false) => {
    const num = field('id_number').value.trim();
    if (!num) { setMem(null); shown.current = ''; return; }
    if (num === shown.current && !force) return;
    shown.current = num;
    setMem({ loading: true });
    try { setMem({ m: await api<Row>('/members/by-number/' + encodeURIComponent(num)) }); }
    catch (e) { setMem({ err: (e as Error).message }); }
  };
  const refresh = () => { todayLoad.reload(); return showMember(true); };

  const returnLoan = (id: number) => attempt(async () => {
    const r = await api<Row>('/return', { body: { loan_id: id } });
    toast(`Returned "${r.title}" (${r.code}).`);
    await refresh();
  });

  const borrow = attempt(async () => {
    if (!field('id_number').value.trim()) { field('id_number').focus(); throw new Error('Scan or type the member ID first.'); }
    if (!field('code').value.trim()) { field('code').focus(); throw new Error('Scan or type the book copy ID or ISBN.'); }
    const r = await api<Row>('/borrow', { body: fd(bor.current!) });
    toast(`${r.member} borrowed "${r.title}" (${r.code}).`);
    field('code').value = '';
    field('code').focus();
    await refresh();
  });

  const ret = attempt(async (e: FormEvent<HTMLFormElement>) => {
    const f = e.currentTarget; // React clears currentTarget after the await
    const r = await api<Row>('/return', { body: fd(f) });
    toast(`${r.member || 'Member'} returned "${r.title}" (${r.code}).`);
    f.reset();
    (f.elements.namedItem('code') as HTMLInputElement).focus();
    await refresh();
  });

  const open = mem && 'm' in mem ? (mem.m.loans as Row[]).filter((l) => !l.returned_at) : [];
  return (
    <>
      <PageHead title="Borrow / Return" sub="Scan with a camera or USB scanner, or type the codes." />
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(340px,1fr))', alignItems: 'start' }}>
        <form ref={bor} className="card stack" onSubmit={borrow}><h2><Icon name="swap" /> Borrow</h2>
          <div className="row">
            <label className="grow">1. Member ID number
              <input name="id_number" required autoFocus placeholder="Scan membership card" onBlur={() => showMember()}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); showMember(); field('code').focus(); } }} />
            </label>
            <ScanButton field="id_number" label="Scan card" onScan={() => showMember()} />
          </div>
          <div>
            {mem && 'loading' in mem && <div className="skel" style={{ height: 56 }} />}
            {mem && 'err' in mem && <div className="notice bad">{mem.err}</div>}
            {mem && 'm' in mem && (
              <div className="member-box">
                <div className="actions" style={{ justifyContent: 'space-between' }}>
                  <Link href={`/members/${mem.m.id}`}><b>{fullName(mem.m)}</b></Link><span className="badge info">{mem.m.type || 'member'}</span>
                </div>
                {open.length ? <>
                  <div className="muted" style={{ marginTop: '.4rem' }}>{plural(open.length, 'book')} not yet returned:</div>
                  {open.map((l) => (
                    <div className="loan" key={l.id}>
                      <span>{l.title}<div className="sub muted">{l.code} · since {l.borrowed_at}</div></span>
                      <button type="button" className="btn sm" onClick={returnLoan(l.id)}>Return</button>
                    </div>
                  ))}
                </> : <div className="muted" style={{ marginTop: '.25rem' }}>No unreturned books.</div>}
              </div>
            )}
          </div>
          <div className="row">
            <label className="grow">2. Copy ID or ISBN<input name="code" required placeholder="Scan book label or barcode" /></label>
            <ScanButton field="code" submit />
          </div>
          <button className="btn primary">Borrow book</button>
        </form>
        <form className="card stack" onSubmit={ret}><h2><Icon name="check" /> Return</h2>
          <div className="row">
            <label className="grow">Copy ID<input name="code" required placeholder="Scan book label" /></label>
            <ScanButton field="code" submit />
          </div>
          <button className="btn primary">Return book</button>
          <p className="muted" style={{ margin: 0 }}>Tip: scan a member&apos;s card on the left to see and return all their books.</p>
        </form>
      </div>
      <div className="section-title"><h2>Today&apos;s activity</h2><Link href={`/transactions?from=${day}`}>View all →</Link></div>
      <Loader load={todayLoad}>{(d) => <Table cols={TX_COLS} rows={d.rows} title={`Transactions ${day}`} empty="No transactions yet today." />}</Loader>
    </>
  );
}
