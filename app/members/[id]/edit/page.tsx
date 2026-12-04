'use client';
import { useParams } from 'next/navigation';
import { MemberForm } from '@/components/MemberForm';

export default function EditMember() {
  const id = useParams<{ id: string }>()?.id;
  return id ? <MemberForm key={id} id={id} /> : null;
}
