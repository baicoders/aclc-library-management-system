'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { attempt, setMe, toast, useMe } from '@/components/feedback';
import { Icon } from '@/components/icons';
import { useTitle } from '@/components/ui';
import { api, fd, type Me } from '@/lib/util';

export default function Login() {
  useTitle('Log in');
  const me = useMe(), router = useRouter();
  useEffect(() => { if (me) router.replace('/'); }, [me, router]);
  const submit = attempt(async (e: React.FormEvent<HTMLFormElement>) => {
    const user = await api<Me>('/login', { body: fd(e.currentTarget) });
    setMe(user);
    toast(`Welcome, ${user.username}!`);
    router.push(user.role === 'librarian' ? '/' : '/books');
  });
  return (
    <div className="login">
      <div className="brand"><span className="logo" />ACLC Library</div>
      <div className="card">
        <h1 style={{ marginBottom: '.25rem' }}>Welcome back</h1>
        <p className="muted" style={{ marginTop: 0 }}>Log in to manage or borrow books.</p>
        <form className="stack" onSubmit={submit}>
          <label>Username<input name="username" required autoFocus autoComplete="username" /></label>
          <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
          <button className="btn primary" style={{ width: '100%' }}><Icon name="login" />Log in</button>
        </form>
      </div>
      <p className="muted" style={{ textAlign: 'center' }}>Just looking? <Link href="/books">Browse the catalog as a guest</Link> · <Link href="/guide">Help &amp; setup guide</Link></p>
    </div>
  );
}
