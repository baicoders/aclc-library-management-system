'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Icon } from '@/components/icons';
import { Loader, PageHead, QR, useLoad, useTitle } from '@/components/ui';
import { api, fullName, type Row } from '@/lib/util';

export default function MemberCard() {
  useTitle('Membership card');
  const id = useParams<{ id: string }>()?.id ?? '';
  const load = useLoad(() => api<Row>('/members/' + id), id);
  return (
    <Loader load={load}>{(m) => (
      <>
        <p className="no-print" style={{ margin: '0 0 1rem' }}><Link href={`/members/${m.id}`}>← Back to profile</Link></p>
        <div className="no-print">
          <PageHead title="Membership card" sub="Print this card and give it to the member. Scanning its QR code fills in their ID at the desk."
            actions={<button className="btn primary" onClick={() => window.print()}><Icon name="printer" />Print card</button>} />
        </div>
        <div className="member-card">
          <div className="top"><span>ACLC LIBRARY</span><span>MEMBER</span></div>
          <div className="body">
            <div id="qr"><QR text={m.id_number} size={100} /></div>
            <div>
              <div className="name">{fullName(m)}</div>
              <div className="num">{m.id_number}</div>
              <div className="muted" style={{ textTransform: 'capitalize' }}>{m.type || 'member'}</div>
              <div className="muted" style={{ fontSize: '.7rem' }}>Member since {String(m.created_at).slice(0, 10)}</div>
            </div>
          </div>
          <div className="stripe" />
        </div>
      </>
    )}</Loader>
  );
}
