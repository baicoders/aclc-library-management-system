'use client';
import { useParams } from 'next/navigation';
import { MemberProfile } from '@/components/MemberProfile';
import { Loader, useLoad, useTitle } from '@/components/ui';
import { api, fullName, type Row } from '@/lib/util';

export default function Member() {
  const id = useParams<{ id: string }>()?.id ?? '';
  const load = useLoad(() => api<Row>('/members/' + id), id);
  useTitle(load.data ? fullName(load.data) : 'Member');
  return <Loader load={load}>{(m) => <MemberProfile m={m} reload={load.reload} />}</Loader>;
}
