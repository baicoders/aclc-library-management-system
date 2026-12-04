'use client';
import { attempt, toast, useMe } from '@/components/feedback';
import { MemberProfile } from '@/components/MemberProfile';
import { Loader, PageHead, useLoad, useTitle } from '@/components/ui';
import { api, fd, type Me, type Row } from '@/lib/util';

export default function Profile() {
  const me = useMe()!;
  useTitle(me.member_id ? 'My profile' : 'My account');
  return (
    <>
      {me.member_id ? <MyMember id={me.member_id} /> : <PageHead title="My account" sub={<>Logged in as <b>{me.username}</b> (librarian).</>} />}
      <ChangePassword me={me} />
    </>
  );
}

function MyMember({ id }: { id: number }) {
  const load = useLoad(() => api<Row>('/members/' + id), String(id));
  return <Loader load={load}>{(m) => <MemberProfile m={m} reload={load.reload} />}</Loader>;
}

function ChangePassword({ me }: { me: Me }) {
  const submit = attempt(async (e: React.FormEvent<HTMLFormElement>) => {
    const form = e.currentTarget;
    const { password, confirm } = fd(form);
    if (password.length < 6) throw new Error('Password must be at least 6 characters.');
    if (password !== confirm) throw new Error("The two passwords don't match.");
    await api(`/users/${me.id}/password`, { method: 'PUT', body: { password } });
    form.reset();
    toast('Password changed. Other devices have been signed out.');
  });
  return (
    <form className="card no-print" style={{ maxWidth: 460, marginTop: '1.25rem' }} onSubmit={submit}>
      <h2>Change password</h2>
      <div className="stack">
        <label>New password<input type="password" name="password" required minLength={6} autoComplete="new-password" /><span className="hint">At least 6 characters</span></label>
        <label>Confirm new password<input type="password" name="confirm" required autoComplete="new-password" /></label>
        <button className="btn primary">Change password</button>
      </div>
    </form>
  );
}
