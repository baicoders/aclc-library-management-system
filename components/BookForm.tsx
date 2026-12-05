'use client';
// Add / edit book form, shared by /books/new and /books/[id]/edit.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { attempt, handleError, setBusy, toast, useMe } from './feedback';
import { Icon } from './icons';
import { Chips, Loader, PageHead, ScanButton, useLoad, useTitle } from './ui';
import { api, fd, qs, split, type Page, type Row } from '@/lib/util';

export default function BookForm({ id }: { id?: string }) {
  const librarian = useMe()?.role === 'librarian';
  useTitle(id ? 'Edit book' : 'Add a book');
  const load = useLoad(async () => {
    if (!librarian) throw Object.assign(new Error('Only librarians can edit books.'), { status: 403 });
    return Promise.all([id ? api<Row>('/books/' + id) : ({} as Row), api<Row>('/facets')]);
  }, `${id}:${librarian}`);
  return <Loader load={load}>{([b, f]) => <Form id={id} b={b} f={f} />}</Loader>;
}

function Form({ id, b, f }: { id?: string; b: Row; f: Row }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null), lookupBtn = useRef<HTMLButtonElement>(null), file = useRef<HTMLInputElement>(null);
  const [cover, setCover] = useState<string>(b.cover || ''); // may be a data: URL from an upload, kept out of the URL field
  const [coverUrl, setCoverUrl] = useState<string>(b.cover?.startsWith('data:') ? '' : b.cover || '');
  const [authors, setAuthors] = useState(split(b.authors));
  const [tags, setTags] = useState(split(b.tags));
  const cats = [...new Set(['Educational', 'Entertainment', 'Reference', 'Fiction', 'Non-fiction', ...f.categories.map((c: Row) => c.name as string)])];
  const back = id ? `/books/${id}` : '/books';
  const field = (name: string) => form.current!.elements.namedItem(name) as HTMLInputElement;

  const lastLookup = useRef(''), inflight = useRef('');
  const lookup = async () => {
    const isbn = field('isbn').value.replace(/[^0-9Xx]/g, '');
    // Typing then clicking "Fetch details" fires both 'change' (blur) and click: run once.
    if (isbn && inflight.current === isbn) return;
    inflight.current = isbn;
    try {
      if (!isbn) throw new Error('Enter or scan an ISBN first.');
      if (![10, 13].includes(isbn.length)) throw new Error(`An ISBN has 10 or 13 digits — this one has ${isbn.length}.`);
      lastLookup.current = isbn;
      const existing = await api<Page>('/books?' + qs({ isbn }));
      if (existing.total && existing.rows[0].id !== Number(id)) {
        toast('This ISBN is already in the library — opening its record.', 'info');
        router.push(`/books/${existing.rows[0].id}/edit`);
        return;
      }
      setBusy(lookupBtn.current, true);
      try {
        const { sources, ...info } = await api<Row>('/isbn/' + isbn);
        if (!sources.length) return toast('No details found online for this ISBN — please fill them in manually.', 'info');
        for (const k of ['title', 'year', 'publisher', 'description']) if (info[k]) field(k).value = info[k];
        if (info.cover) { setCover(info.cover); setCoverUrl(info.cover); }
        if (info.authors) setAuthors(info.authors);
        if (info.tags) setTags((t) => [...new Set([...t, ...info.tags])]);
        toast(`Details filled in from ${sources.join(' and ')} — please review them before saving.`);
      } finally { setBusy(lookupBtn.current, false); }
    } catch (err) { handleError(err); } finally { inflight.current = ''; }
  };
  // Native 'change' (commit on blur / scanner fill), not React's per-keystroke onChange.
  const lookupRef = useRef(lookup);
  lookupRef.current = lookup;
  useEffect(() => {
    const input = field('isbn');
    const onChange = () => { if (input.value.replace(/[^0-9Xx]/g, '') !== lastLookup.current) lookupRef.current(); };
    input.addEventListener('change', onChange);
    return () => input.removeEventListener('change', onChange);
  }, []);

  const upload = attempt(async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) throw new Error('Please choose an image file.');
    const img = await createImageBitmap(f).catch(() => { throw new Error("That image couldn't be read. Try a JPG or PNG."); });
    const s = Math.min(1, 400 / img.height), c = document.createElement('canvas');
    c.width = img.width * s; c.height = img.height * s;
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    setCover(c.toDataURL('image/jpeg', 0.8));
    setCoverUrl('');
    toast('Cover image ready — save to keep it.', 'info');
  });

  const submit = attempt(async (e: FormEvent<HTMLFormElement>) => {
    const title = field('title'), copies = field('copies');
    if (!title.value.trim()) { title.focus(); throw new Error('Title is required.'); }
    if (copies.value !== '' && !(Number.isInteger(+copies.value) && +copies.value >= 0)) { copies.focus(); throw new Error('No. of copies must be a whole number (0 or more).'); }
    const r = await api<Row>('/books' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', body: { ...fd(e.currentTarget), cover, authors, tags } });
    toast(id ? 'Changes saved.' : 'Book added to the library.');
    router.push('/books/' + r.id);
  });

  return (
    <>
      <p style={{ margin: '0 0 1rem' }}><Link href={back}>← Back</Link></p>
      <PageHead title={id ? 'Edit book' : 'Add a book'} sub={id ? b.title : 'Scan or type the ISBN and the details fill in automatically.'} />
      <form ref={form} id="bf" className="stack" noValidate onSubmit={submit}>
        <div className="card"><h2>1. Find by ISBN</h2>
          <div className="row"><label className="grow">ISBN / Barcode<input name="isbn" defaultValue={b.isbn} inputMode="numeric" placeholder="e.g. 978-0-13-235088-4" autoFocus={!id}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); lookup(); } }} /></label>{/* USB scanners send Enter */}
            <ScanButton field="isbn" /><button type="button" className="btn" ref={lookupBtn} onClick={lookup}><Icon name="search" />Fetch details</button></div>
          <p className="muted" style={{ margin: '.6rem 0 0' }}>Details come from Google Books and Open Library. {id ? '' : 'If this ISBN is already in the library, its record opens instead.'}</p></div>
        <div className="card"><h2>2. Book details</h2><div className="grid">
          <label className="span-all">Title <span className="req">*</span><input name="title" required defaultValue={b.title} /></label>
          <label>Year published<input name="year" type="number" min="1000" max="2100" defaultValue={b.year} /></label>
          <label>Edition<input name="edition" defaultValue={b.edition} placeholder="e.g. 2nd" /></label>
          <label>Publisher<input name="publisher" list="dl-pub" defaultValue={b.publisher} /></label>
          <label>Category<input name="category" list="dl-cat" defaultValue={b.category} placeholder="e.g. Educational" /></label>
          <label>No. of copies<input name="copies" type="number" min="0" step="1" defaultValue={b.total_copies ?? 1} /><span className="hint">Each copy gets its own ID</span></label>
          <label className="span-all">Author(s)<Chips value={authors} onChange={setAuthors} label="Add author" /><span className="hint">Press Enter after each name</span></label>
          <label className="span-all">Tags<Chips value={tags} onChange={setTags} label="Add tag" listId="dl-tags" /><span className="hint">e.g. educational, entertainment, science — used for search and reports</span></label>
          <label className="span-all">Description / Abstract<textarea name="description" defaultValue={b.description} /></label>
        </div></div>
        <div className="card"><h2>3. Cover image</h2><div className="row" style={{ alignItems: 'center' }}>
          <img key={cover} id="cov" className="cover big" alt="Cover preview" src={cover || undefined} style={{ visibility: cover ? 'visible' : 'hidden' }}
            onError={(e) => { if (cover) toast("That cover image couldn't be loaded. Check the URL.", 'error'); e.currentTarget.style.visibility = 'hidden'; }} />
          <div className="stack grow">
            <label>Image URL<input name="cover" type="url" value={coverUrl} placeholder="https://…" onChange={(e) => { setCoverUrl(e.target.value); setCover(e.target.value.trim()); }} /></label>
            <label>…or upload a photo<input type="file" ref={file} accept="image/*" onChange={upload} /></label>
            <button type="button" className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={() => { setCover(''); setCoverUrl(''); file.current!.value = ''; }}>Remove cover</button>
          </div>
        </div></div>
        <datalist id="dl-pub">{f.publishers.map((t: Row) => <option key={t.name} value={t.name} />)}</datalist>
        <datalist id="dl-cat">{cats.map((c) => <option key={c} value={c} />)}</datalist>
        <datalist id="dl-tags">{f.tags.map((t: Row) => <option key={t.name} value={t.name} />)}</datalist>
        <div className="actions"><button className="btn primary"><Icon name="check" />{id ? 'Save changes' : 'Add book'}</button><Link className="btn ghost" href={back}>Cancel</Link></div>
      </form>
    </>
  );
}
