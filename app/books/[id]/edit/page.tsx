'use client';
import { useParams } from 'next/navigation';
import BookForm from '@/components/BookForm';

export default function EditBook() {
  const id = useParams<{ id: string }>()?.id ?? '';
  return <BookForm key={id} id={id} />;
}
