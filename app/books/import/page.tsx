'use client';
import Link from 'next/link';
import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { attempt, toast, useMe } from '@/components/feedback';
import { Icon } from '@/components/icons';
import { PageHead, State, useTitle } from '@/components/ui';
import { api, plural } from '@/lib/util';

const IMPORT_COLS = ['isbn', 'title', 'authors', 'year', 'edition', 'publisher', 'category', 'tags', 'copies', 'description', 'cover'];
type Result = { added: number; updated: number; errors: string[] };

export default function Import() {
  useTitle('Batch add / update books');
  const me = useMe();
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [out, setOut] = useState<ReactNode>(null);
  const file = useRef<HTMLInputElement>(null);
  if (me?.role !== 'librarian') return <State icon="alert" cls="err" title="No access" msg="Only librarians can import books." />;

  const template = attempt(async () => {
    const X = await import('xlsx'), wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([IMPORT_COLS,
      ['9780132350884', 'Clean Code', 'Robert C. Martin', 2008, '1st', 'Prentice Hall', 'Educational', 'programming; software', 3, 'A handbook of agile software craftsmanship', '']]), 'Books');
    X.writeFile(wb, 'book-import-template.xlsx');
  });

  const choose = attempt(async (e: ChangeEvent<HTMLInputElement>) => {
    setRows([]);
    setOut(null);
    const f = e.target.files?.[0];
    if (!f) return;
    const X = await import('xlsx');
    let wb;
    try { wb = X.read(await f.arrayBuffer()); } catch { throw new Error("That file couldn't be read. Save it as .xlsx or .csv and try again."); }
    const r = X.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '' }); // raw numbers keep 13-digit ISBNs intact
    if (!r.length) throw new Error('The first sheet has no rows below the header.');
    const keys = Object.keys(r[0]).map((k) => k.trim().toLowerCase());
    if (!keys.includes('isbn') && !keys.includes('title')) throw new Error('The file needs at least an "isbn" or "title" column. Download the template to see the format.');
    const show = Object.keys(r[0]).slice(0, 6);
    setOut(<>
      <div className="notice">{plural(r.length, 'row')} ready to import. Preview of the first rows:</div>
      <div className="tbl" style={{ marginTop: '.75rem' }}><table>
        <thead><tr>{show.map((k) => <th key={k}>{k}</th>)}</tr></thead>
        <tbody>{r.slice(0, 5).map((row, i) => <tr key={i}>{show.map((k) => <td key={k}>{String(row[k]).slice(0, 40)}</td>)}</tr>)}</tbody>
      </table></div>
    </>);
    setRows(r);
  });

  const run = attempt(async () => {
    if (!rows.length) throw new Error('Choose a file to import first.');
    const total: Result = { added: 0, updated: 0, errors: [] }, CHUNK = 100; // keeps each request under Vercel's body/time limits
    for (let i = 0; i < rows.length; i += CHUNK) {
      setOut(<div className="notice">Importing… {Math.min(i + CHUNK, rows.length)} of {rows.length}</div>);
      const r = await api<Result>('/books/batch', { body: { rows: rows.slice(i, i + CHUNK), offset: i } });
      total.added += r.added; total.updated += r.updated; total.errors.push(...r.errors);
    }
    const n = total.errors.length;
    setOut(<>
      <div className={`notice ${n ? 'bad' : 'ok'}`}><b>Added {total.added}, updated {total.updated}.</b>{' '}
        {n > 0 && <>{plural(n, 'row')} had problems:<ul>{total.errors.map((x, i) => <li key={i}>{x}</li>)}</ul></>}</div>
      <p><Link href="/books?sort=newest">View books →</Link></p>
    </>);
    toast(`Import finished: ${total.added} added, ${total.updated} updated${n ? `, ${n} failed` : ''}.`, n ? 'error' : 'success');
    setRows([]);
    if (file.current) file.current.value = '';
  });

  return (
    <>
      <p style={{ margin: '0 0 1rem' }}><Link href="/books">← Back to books</Link></p>
      <PageHead title="Batch add / update books" sub="Import many books at once from Excel or CSV." />
      <div className="card"><h2>How it works</h2>
        <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
          <li>Columns: {IMPORT_COLS.map((c, i) => <span key={c}>{i > 0 && ', '}<code>{c}</code></span>)} — only <code>title</code> is required for new books.</li>
          <li>Rows whose <b>ISBN already exists are updated</b>; only the filled-in columns change. A sheet with just <code>isbn</code> and <code>copies</code> updates inventory.</li>
          <li>Other rows are <b>added</b> as new books. Separate multiple authors or tags with <code>;</code></li>
        </ul>
        <div className="actions" style={{ marginTop: '1rem' }}><button className="btn" onClick={template}><Icon name="download" />Download template</button></div>
      </div>
      <div className="card"><h2>Upload file</h2>
        <div className="row">
          <label className="grow">Excel or CSV file<input type="file" ref={file} accept=".xlsx,.xls,.csv" onChange={choose} /></label>
          <button className="btn primary" disabled={!rows.length} onClick={run}><Icon name="upload" />Import</button>
        </div>
        <div style={{ marginTop: '1rem' }}>{out}</div>
      </div>
    </>
  );
}
