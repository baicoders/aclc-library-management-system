'use client';
// App frame: sidebar navigation per role, the signed-in user, and the global toast/modal/scanner hosts.
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { api, type Me } from '@/lib/util';
import { attempt, auth, handleError, ModalHost, nav, ScannerHost, setMe, toast, Toaster } from './feedback';
import { Icon, type IconName } from './icons';
import { Skeleton } from './ui';

const NAV: Record<'guest' | Me['role'], [string, string, IconName][]> = {
  guest: [['/books', 'Catalog', 'book'], ['/guide', 'Help & Guide', 'info'], ['/login', 'Log in', 'login']],
  member: [['/books', 'Catalog', 'book'], ['/profile', 'My Profile', 'user'], ['/guide', 'Help & Guide', 'info']],
  librarian: [['/', 'Dashboard', 'home'], ['/circulation', 'Borrow / Return', 'swap'], ['/books', 'Books', 'book'], ['/members', 'Members', 'users'],
    ['/transactions', 'Transactions', 'list'], ['/reports', 'Reports', 'chart'], ['/users', 'User Accounts', 'shield'], ['/profile', 'My Account', 'user'], ['/guide', 'Help & Guide', 'info']],
};

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter(), path = usePathname() ?? '/';
  const { me, ready } = useSyncExternalStore(auth.subscribe, auth.get, auth.get);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    nav.go = (p) => router.push(p);
    api<{ user: Me | null }>('/me').then((r) => setMe(r.user), (e) => { setMe(null); handleError(e); });
    const rejected = (e: PromiseRejectionEvent) => { e.preventDefault(); handleError(e.reason); };
    const offline = () => toast("You're offline. Changes won't be saved until you reconnect.", 'error');
    const online = () => toast('Back online.', 'info');
    const printed = () => document.body.classList.remove('printing');
    addEventListener('unhandledrejection', rejected); addEventListener('offline', offline); addEventListener('online', online); addEventListener('afterprint', printed);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}); // PWA: installable + offline shell
    return () => { removeEventListener('unhandledrejection', rejected); removeEventListener('offline', offline); removeEventListener('online', online); removeEventListener('afterprint', printed); };
  }, [router]);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => { document.body.classList.toggle('nav-open', open); }, [open]);

  const logout = attempt(async () => {
    await api('/logout', { body: {} });
    setMe(null);
    toast('You have been logged out.', 'info');
    router.push('/books');
  });
  const active = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="topbar no-print">
        <button className="icon-btn" id="menu" aria-label="Open menu" aria-controls="side" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="menu" /></button>
        <Link className="brand" href="/"><span className="logo" />ACLC Library</Link>
      </header>
      <div className="shell">
        <aside id="side" className="no-print">
          <Link className="brand" href="/"><span className="logo" /><span>ACLC Library<small>Library System</small></span></Link>
          <nav id="nav" aria-label="Main">
            {ready && NAV[me?.role || 'guest'].map(([href, label, ic]) => (
              <Link key={href} href={href} className={active(href) ? 'on' : ''} aria-current={active(href) ? 'page' : undefined}><Icon name={ic} />{label}</Link>
            ))}
          </nav>
          <div id="who">
            {ready && (me
              ? <><b>{me.username}</b><span>{me.role === 'librarian' ? 'Librarian' : 'Member'}</span><button className="btn" onClick={logout}><Icon name="logout" />Log out</button></>
              : <span>Browsing as guest</span>)}
          </div>
        </aside>
        <div className="scrim no-print" id="scrim" onClick={() => setOpen(false)} />
        <main id="main" tabIndex={-1}>
          {/* Pages read the user on first render, so wait for /me. */}
          {ready ? <Suspense fallback={<Skeleton />}>{children}</Suspense> : <Skeleton />}
        </main>
      </div>
      <div id="print" />
      <ScannerHost />
      <ModalHost />
      <Toaster />
    </>
  );
}
