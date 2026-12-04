'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { attempt, toast, useMe } from './feedback';
import { Icon } from './icons';
import { Loader, Options, PageHead, State, useLoad, useTitle } from './ui';
import { api, fd, fullName, MEMBER_TYPES, type Row } from '@/lib/util';

// Add (no id) or edit a member. Librarians only.
export function MemberForm({ id }: { id?: string }) {
  useTitle(id ? 'Edit member' : 'Register a member');
  const me = useMe();
  const load = useLoad<Row>(() => (id ? api<Row>('/members/' + id) : Promise.resolve({})), id ?? 'new');
  if (me?.role !== 'librarian') return <State icon="alert" cls="err" title="No access" msg="Only librarians can edit members." />;
  return <Loader load={load}>{(m) => <Form id={id} m={m} />}</Loader>;
}

function Form({ id, m }: { id?: string; m: Row }) {
  const router = useRouter();
  const back = id ? `/members/${id}` : '/members';
  const submit = attempt(async (e: React.FormEvent<HTMLFormElement>) => {
    const form = e.currentTarget;
    const missing = [...form.querySelectorAll<HTMLInputElement>('[required]')].find((i) => !i.value.trim());
    if (missing) { missing.focus(); throw new Error('Please fill in the required fields.'); }
    const r = await api<Row>('/members' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', body: fd(form) });
    toast(id ? 'Member updated.' : 'Member registered.');
    router.push(id ? `/members/${id}` : `/members/${r.id}/card`);
  });
  return (
    <>
      <p style={{ margin: '0 0 1rem' }}><Link href={back}>← Back</Link></p>
      <PageHead title={id ? 'Edit member' : 'Register a member'} sub={id ? fullName(m) : 'After saving you can print their QR membership card.'} />
      <form className="card" style={{ maxWidth: 760 }} onSubmit={submit}>
        <div className="grid">
          <label>ID number <span className="req">*</span><input name="id_number" required defaultValue={m.id_number} autoFocus={!id} /></label>
          <label>Type<select name="type" defaultValue={m.type ?? ''}><Options list={[['', '—'], ...MEMBER_TYPES.slice(1)]} /></select></label>
          <label>First name <span className="req">*</span><input name="first_name" required defaultValue={m.first_name} autoComplete="off" /></label>
          <label>Middle name<input name="middle_name" defaultValue={m.middle_name ?? ''} autoComplete="off" /></label>
          <label>Last name <span className="req">*</span><input name="last_name" required defaultValue={m.last_name} autoComplete="off" /></label>
        </div>
        <div className="actions" style={{ marginTop: '1.25rem' }}>
          <button className="btn primary"><Icon name="check" />{id ? 'Save changes' : 'Register member'}</button>
          <Link className="btn ghost" href={back}>Cancel</Link>
        </div>
      </form>
    </>
  );
}
