'use client';
import Link from 'next/link';
import { useState } from 'react';
import { attempt, modal, toast, useMe } from '@/components/feedback';
import { Icon } from '@/components/icons';
import { Loader, Options, PageHead, Table, useLoad, useTitle, type Col } from '@/components/ui';
import { api, fd, type Row } from '@/lib/util';

export default function Users() {
  useTitle('User accounts');
  const me = useMe()!;
  const [role, setRole] = useState('member');
  const load = useLoad(async () => {
    if (me.role !== 'librarian') throw Object.assign(new Error('Only librarians can manage accounts.'), { status: 403 });
    return api<Row[]>('/users');
  }, 'users');

  const create = attempt(async (e: React.FormEvent<HTMLFormElement>) => {
    const d = fd(e.currentTarget);
    if (!d.username.trim()) throw new Error('Username is required.');
    if (d.password.length < 6) throw new Error('Password must be at least 6 characters.');
    if (d.role === 'member' && !d.id_number.trim()) throw new Error('Enter the member ID number to link this account to.');
    await api('/users', { body: d });
    toast(`Account "${d.username}" created.`);
    load.reload();
  });
  const resetPw = (u: Row) => attempt(async () => {
    const pw = await modal({ title: `Reset password for ${u.username}`, message: 'They will be signed out of other devices.', input: { label: 'New password (6+ characters)', type: 'password', minlength: 6 }, ok: 'Reset password' });
    if (!pw) return;
    await api(`/users/${u.id}/password`, { method: 'PUT', body: { password: pw } });
    toast(`Password reset for ${u.username}.`);
  });
  const del = (u: Row) => attempt(async () => {
    if (!(await modal({ title: `Delete account "${u.username}"?`, message: 'They will no longer be able to log in. Member records are not affected.', ok: 'Delete', danger: true }))) return;
    await api('/users/' + u.id, { method: 'DELETE' });
    toast(`Deleted account "${u.username}".`);
    load.reload();
  });

  const cols: Col[] = [
    { h: 'Username', v: (u) => u.username, render: (u) => <><b>{u.username}</b>{u.id === me.id && <> <span className="badge info">you</span></>}</> },
    { h: 'Role', v: (u) => u.role, render: (u) => <span className={`badge ${u.role === 'librarian' ? 'info' : ''}`}>{u.role}</span> },
    { h: 'Member', v: (u) => u.member, render: (u) => u.member_id ? <><Link href={`/members/${u.member_id}`}>{u.member}</Link> <span className="sub">{u.id_number}</span></> : <span className="muted">—</span> },
    { h: '', render: (u) => (
      <span className="actions" style={{ flexWrap: 'nowrap' }}>
        <button className="btn sm" onClick={resetPw(u)}>Reset password</button>
        {u.id !== me.id && <button className="btn sm danger" onClick={del(u)}>Delete</button>}
      </span>
    ) },
  ];
  return (
    <Loader load={load}>{(users) => (
      <>
        <PageHead title="User accounts" sub="Librarians manage everything. Members can browse, borrow and see their own profile." />
        <form className="card" onSubmit={create}>
          <h2>Create an account</h2>
          <div className="grid">
            <label>Username <span className="req">*</span><input name="username" required autoComplete="off" /></label>
            <label>Password <span className="req">*</span><input name="password" type="password" required minLength={6} autoComplete="new-password" /><span className="hint">At least 6 characters</span></label>
            <label>Role<select name="role" value={role} onChange={(e) => setRole(e.target.value)}><Options list={[['member', 'Member'], ['librarian', 'Librarian']]} /></select></label>
            {role === 'member' && <label>Member ID number <span className="req">*</span><input name="id_number" placeholder="Must be a registered member" /></label>}
          </div>
          <button className="btn primary" style={{ marginTop: '1rem' }}><Icon name="plus" />Create account</button>
        </form>
        <Table cols={cols} rows={users} title="Users" />
      </>
    )}</Loader>
  );
}
