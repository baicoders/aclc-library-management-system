'use client';
import Link from 'next/link';
import { attempt, modal, toast } from '@/components/feedback';
import { Icon } from '@/components/icons';
import { Loader, Options, PageHead, Pager, Table, useFilterSubmit, useLoad, useQuery, useTitle, type Col } from '@/components/ui';
import { api, fullName, MEMBER_TYPES, plural, qs, type Page, type Row } from '@/lib/util';

const FILTERS = ['first_name', 'middle_name', 'last_name', 'id_number', 'type', 'from', 'to', 'not_returned'];

export default function Members() {
  useTitle('Members');
  const p = useQuery(), key = qs(p);
  const load = useLoad(() => api<Page>('/members?' + key), key);
  const submit = useFilterSubmit('/members');
  const active = FILTERS.filter((k) => p[k]);
  const searching = !!p.q || active.length > 0;

  const del = (m: Row) => attempt(async () => {
    const name = fullName(m);
    if (!(await modal({ title: 'Delete this member?', message: `${name} will be removed. Their past transactions stay in the records.`, ok: 'Delete', danger: true }))) return;
    await api('/members/' + m.id, { method: 'DELETE' });
    toast(`Deleted ${name}.`);
    load.reload();
  });

  const cols: Col[] = [
    { h: 'ID number', v: (m) => m.id_number, render: (m) => <Link href={`/members/${m.id}`} className="num">{m.id_number}</Link> },
    {
      h: 'Name', v: (m) => `${m.last_name}, ${m.first_name}${m.middle_name ? ' ' + m.middle_name : ''}`,
      render: (m) => <><Link href={`/members/${m.id}`}><b>{m.last_name}, {m.first_name}</b></Link>{m.middle_name && <> <span className="sub">{m.middle_name}</span></>}</>,
    },
    { h: 'Last name', v: (m) => m.last_name, hide: true }, { h: 'First name', v: (m) => m.first_name, hide: true }, { h: 'Middle name', v: (m) => m.middle_name, hide: true },
    { h: 'Type', v: (m) => m.type, render: (m) => (m.type ? <span className="badge">{m.type}</span> : '—') },
    { h: 'Registered', v: (m) => m.created_at, cls: 'num' },
    { h: 'Borrowed', v: (m) => m.total_borrowed, cls: 'num' },
    { h: 'Not returned', v: (m) => m.not_returned, render: (m) => (m.not_returned ? <span className="badge bad">{m.not_returned}</span> : <span className="muted">0</span>) },
    {
      h: '', render: (m) => (
        <span className="actions" style={{ flexWrap: 'nowrap' }}>
          <Link className="btn sm" href={`/members/${m.id}/card`}><Icon name="card" />Card</Link>
          <Link className="btn sm" href={`/members/${m.id}/edit`}><Icon name="edit" />Edit</Link>
          <button className="btn sm danger" onClick={del(m)}>Delete</button>
        </span>
      ),
    },
  ];

  return (
    <Loader load={load}>{(d) => (
      <>
        <PageHead title="Members" sub={`${plural(d.total, 'member')}${searching ? (d.total === 1 ? ' matches' : ' match') + ' your search' : ' registered'}`}
          actions={<Link className="btn primary" href="/members/new"><Icon name="plus" />Add member</Link>} />
        <form key={key} className="card" onSubmit={submit}>
          <div className="row">
            <label className="grow">Search<input name="q" type="search" defaultValue={p.q} placeholder="Name or ID number" /></label>
            <label>Type<select name="type" defaultValue={p.type ?? ''}><Options list={MEMBER_TYPES} /></select></label>
            <button className="btn primary"><Icon name="search" />Search</button>
          </div>
          <details open={active.some((k) => k !== 'type')} style={{ marginTop: '.75rem' }}>
            <summary className="muted" style={{ cursor: 'pointer' }}>More filters</summary>
            <div className="grid" style={{ marginTop: '.75rem' }}>
              <label>First name<input name="first_name" defaultValue={p.first_name} /></label>
              <label>Middle name<input name="middle_name" defaultValue={p.middle_name} /></label>
              <label>Last name<input name="last_name" defaultValue={p.last_name} /></label>
              <label>ID number (exact)<input name="id_number" defaultValue={p.id_number} /></label>
              <label>Registered from<input type="date" name="from" defaultValue={p.from} /></label>
              <label>Registered to<input type="date" name="to" defaultValue={p.to} /></label>
              <label className="check"><input type="checkbox" name="not_returned" value="1" defaultChecked={!!p.not_returned} /> Has unreturned books</label>
            </div>
            <div className="row" style={{ marginTop: '.75rem' }}><button className="btn primary">Apply filters</button><Link className="btn ghost" href="/members">Clear all</Link></div>
          </details>
        </form>
        <Table cols={cols} rows={d.rows} title="Member list"
          all={() => api<Page>('/members?' + qs({ ...p, page: 1, size: 5000 })).then((r) => r.rows)}
          empty={searching ? 'No members match your search.' : 'No members yet — add your first member.'} />
        {d.total > 0 && <Pager d={d} />}
      </>
    )}</Loader>
  );
}
