'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { PageHead, useTitle } from '@/components/ui';

const Ext = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener">{children}</a>;

const GUIDE: [string, string, ReactNode][] = [
  ['start', 'Getting started', <>
    <p>The ACLC Library System keeps track of books, each physical copy, members, and every borrow/return. Three kinds of people use it:</p>
    <div className="tbl"><table><thead><tr><th>Role</th><th>Can do</th><th>How they get in</th></tr></thead><tbody>
      <tr><td><span className="badge info">Librarian</span></td><td>Everything: books, inventory, borrow/return, members, transactions, reports, user accounts</td><td>Account created by another librarian (first one: <code>admin</code>)</td></tr>
      <tr><td><span className="badge">Member</span></td><td>Browse the catalog, borrow available books, see their own profile and history</td><td>Librarian creates a login linked to their member ID</td></tr>
      <tr><td><span className="badge">Guest</span></td><td>Browse and search the catalog, see which books are available</td><td>No login needed</td></tr></tbody></table></div>
    <p>The app can be <b>installed like a regular app</b> (PWA): open it over <code>https://</code> or on <code>localhost</code> and click the browser&apos;s <i>Install</i> button in the address bar or menu.</p>
  </>],
  ['setup', 'Setup & deployment (one time)', <>
    <p>Pick one way to run it: <b>Docker</b> (a school PC or server, works offline), <b>Vercel + Supabase</b> (free hosting on the internet), or <b>your own computer</b> for development. Each way creates the librarian account <code>admin</code> with a <b>random password that is printed once</b> — copy it. To choose it yourself, set <code>ADMIN_PASSWORD</code> before the first setup.</p>
    <h3>Option A: Docker</h3>
    <ol className="steps">
      <li><b>Install</b> <Ext href="https://www.docker.com/products/docker-desktop/">Docker Desktop</Ext> (or Docker Engine with Compose).</li>
      <li><b>Start it.</b> In the project folder run:
        <pre>docker compose up -d --build</pre></li>
      <li><b>Get the admin password</b> from the logs, then open <code>http://localhost:3000</code>:
        <pre>docker compose logs app</pre></li>
      <li><b>Optional settings</b> go in a <code>.env</code> file next to <code>docker-compose.yml</code>: <code>POSTGRES_PASSWORD</code> (set before the first start), <code>APP_PORT</code> and <code>GOOGLE_BOOKS_API_KEY</code>.</li>
    </ol>
    <div className="notice"><b>Docker backups:</b> the data lives in the <code>pgdata</code> volume. Back up and restore with:
      <pre>{`docker compose exec db pg_dump -U postgres aclc > backup.sql
docker compose exec -T db psql -U postgres aclc < backup.sql`}</pre>
      <code>docker compose down</code> stops the app and keeps the data; <code>docker compose down -v</code> <b>deletes all library data</b>.</div>
    <h3>Option B: Vercel + Supabase</h3>
    <p>The website + API run on <b>Vercel</b> with a <b>Supabase</b> Postgres database. Both have free tiers. You need <Ext href="https://nodejs.org">Node.js 22.9+</Ext> on your computer for step 3.</p>
    <ol className="steps">
      <li><b>Create the database.</b> Sign in at <Ext href="https://supabase.com">supabase.com</Ext> → <i>New project</i>. Pick the region <i>Southeast Asia (Singapore)</i> and write down the database password.</li>
      <li><b>Copy the connection string.</b> In the project, click <i>Connect</i> → <i>Transaction pooler</i> (port <code>6543</code>). Copy the URI and replace <code>[YOUR-PASSWORD]</code> with your database password.</li>
      <li><b>Create the tables and first account.</b> In the project folder, copy <code>.env.example</code> to <code>.env</code> and paste the URI as <code>DATABASE_URL</code>. Then run:
        <pre>{`npm install
npm run setup`}</pre>This creates the tables and the librarian account <code>admin</code>, and <b>prints its password once</b> — copy it. It is safe to run again.</li>
      <li><b>Deploy to Vercel.</b> Push the project to GitHub. At <Ext href="https://vercel.com/new">vercel.com/new</Ext>, import the repository (the <i>Framework Preset</i> is detected as <i>Next.js</i>), add the environment variable <code>DATABASE_URL</code> (same value as in <code>.env</code>), and click <i>Deploy</i>.</li>
      <li><b>Recommended — ISBN auto-fill key.</b> Google&apos;s free keyless quota is shared worldwide and often runs out. In <Ext href="https://console.cloud.google.com/apis/library/books.googleapis.com">Google Cloud Console</Ext> enable the <i>Books API</i>, create an API key, and add it in Vercel as <code>GOOGLE_BOOKS_API_KEY</code> (and in <code>.env</code> locally). Without it, auto-fill falls back to Open Library only.</li>
      <li><b>First login.</b> Open your Vercel URL, log in as <code>admin</code> with the password from step 3, then go to <Link href="/profile">My Account</Link> and <b>change the password immediately</b>.</li>
    </ol>
    <div className="notice"><b>Region:</b> <code>vercel.json</code> already runs the app in <i>Singapore (sin1)</i>, next to the Supabase database — nothing to set.</div>
    <h3>Option C: your own computer</h3>
    <div className="notice">With Node.js 22.9+ and <code>.env</code> in place (any Postgres works), run <code>npm install</code>, <code>npm run setup</code>, then <code>npm run dev</code> and open <code>http://localhost:3000</code>. Run <code>npm test</code> to check that everything works (no database needed for tests).</div>
    <div className="notice" style={{ marginTop: '.75rem' }}><b>Backups:</b> Supabase backs up the database daily on paid plans. On the free plan, export regularly from <Link href="/reports">Reports</Link> or use <i>Database → Backups</i> in Supabase. For Docker, see the <code>pg_dump</code> command above.</div>
  </>],
  ['books', 'Adding & managing books', <>
    <ol className="steps">
      <li>Go to <Link href="/books">Books</Link> → <Link href="/books/new">Add book</Link>.</li>
      <li><b>Scan the ISBN barcode</b> (camera button or USB scanner) or type it. Title, authors, publisher, year, description, tags and cover fill in automatically from Google Books / Open Library. If the ISBN already exists, its record opens for editing instead — so scanning is also the quickest way to <b>update</b> a book.</li>
      <li>Check the details, set the <b>Category</b> (e.g. <i>Educational</i>, <i>Entertainment</i>) and add <b>Tags</b> — press Enter after each. Add every author so the book can be found by any of them.</li>
      <li>Set <b>No. of copies</b>. Every copy gets its own ID like <code>B00012-3</code>. Lowering the number retires available copies; borrowed copies can&apos;t be removed.</li>
      <li>Save, then open the book and click <i>Copy labels</i> to print a QR sticker for each copy.</li>
    </ol>
    <p><b>Searching:</b> the search box looks at title, author, ISBN, tag and publisher. <i>More filters</i> narrows by ISBN, author, tag, category, publisher, edition, year and stock. Click any tag to see all books with it.</p>
    <p><b>Archiving:</b> <i>Archive</i> hides a book (all copies must be returned first). Find it again with <i>More filters → Status: Archived</i> and click <i>Restore</i>.</p>
  </>],
  ['batch', 'Batch add & inventory updates', <>
    <ol className="steps">
      <li>Go to <Link href="/books">Books</Link> → <Link href="/books/import">Batch add / update</Link> and click <i>Download template</i>.</li>
      <li>Fill one book per row in Excel. Separate multiple authors or tags with <code>;</code>.</li>
      <li>Upload the file, check the preview, and click <i>Import</i>.</li>
    </ol>
    <p>Rows with an ISBN that&apos;s <b>already in the library are updated</b> — only the cells you filled in change. To update inventory counts, a sheet with just <code>isbn</code> and <code>copies</code> columns is enough. Rows with problems are listed after the import; the others are still saved.</p>
  </>],
  ['members', 'Members & membership cards', <>
    <ol className="steps">
      <li><Link href="/members">Members</Link> → <Link href="/members/new">Add member</Link>: enter the ID number, names and type (student, teacher or outsider).</li>
      <li>After saving, the membership card opens. Click <i>Print card</i> — it is ID-card size (CR80). The QR code holds the member&apos;s ID number.</li>
      <li>To let a member log in, go to <Link href="/users">User Accounts</Link>, choose role <i>Member</i>, and enter their ID number.</li>
    </ol>
    <p>Open a member to see their profile: books borrowed, books not returned, most-read books and preferred tags. Search members by name, ID, type or registration date.</p>
  </>],
  ['circulation', 'Borrowing & returning', <>
    <p>Use <Link href="/circulation">Borrow / Return</Link> at the front desk.</p>
    <ol className="steps">
      <li><b>Borrow:</b> scan the member&apos;s card — their name and any unreturned books appear. Then scan the book&apos;s copy label (or its ISBN barcode — the first available copy is used). The book is lent immediately.</li>
      <li><b>Return:</b> scan the copy label in the Return box, or click <i>Return</i> next to a book in the member&apos;s list.</li>
    </ol>
    <p>Members who are logged in can also click <i>Borrow</i> on an available book; they then pick it up at the desk. Every borrow and return is recorded with its date.</p>
  </>],
  ['records', 'Transactions & reports', <>
    <p><Link href="/transactions"><b>Transactions</b></Link> lists every action (borrow, return, add/update/archive book, add/update/delete member) with an ID like <code>TX-000123</code>. Search by ID, date range, member, book or type.</p>
    <p><Link href="/reports"><b>Reports</b></Link> shows totals, books grouped by category, tag, year or publisher, and transactions per day, week, month or year for any date range.</p>
    <p><b>Exporting:</b> every table has <i>Excel</i> and <i>PDF</i> buttons. Excel downloads an .xlsx file with all matching rows. PDF opens the print window — choose <i>Save as PDF</i> as the printer.</p>
  </>],
  ['hardware', 'Scanners & printing', <>
    <ul>
      <li><b>USB barcode scanners</b> work everywhere: click a field and scan — the scanner types the code and presses Enter.</li>
      <li><b>Phone or laptop camera</b> scanning needs the site to be opened over <code>https://</code> (Vercel does this) or on <code>localhost</code>. Allow camera access when the browser asks.</li>
      <li><b>Cards and labels</b> print from the browser. In the print window set margins to <i>None</i> and scale to 100%.</li>
    </ul>
  </>],
  ['faq', 'Troubleshooting', <>
    <dl className="facts">
      <dt>&quot;DATABASE_URL is not set&quot;</dt><dd>Add the variable in Vercel → Settings → Environment Variables (or in <code>.env</code> locally), then redeploy.</dd>
      <dt>Login works locally but not on Vercel</dt><dd>Check that you ran <code>npm run setup</code> against the same Supabase database that Vercel uses.</dd>
      <dt>&quot;Your session has expired&quot;</dt><dd>Sessions last 30 days, and changing a password signs out other devices. Log in again.</dd>
      <dt>Camera doesn&apos;t open</dt><dd>Use the https:// address and allow camera permission, or use a USB scanner / type the code.</dd>
      <dt>ISBN details not found or wrong</dt><dd>Add <code>GOOGLE_BOOKS_API_KEY</code> (see <a href="#g-setup">Setup</a>). Some local or older books aren&apos;t in online catalogs, and community data can be wrong — always review auto-filled details before saving.</dd>
      <dt>&quot;Can&apos;t reach the server&quot;</dt><dd>Check the internet connection. Nothing was saved; try again once you&apos;re back online.</dd>
      <dt>Forgot the admin password</dt><dd>Another librarian can reset it under <Link href="/users">User Accounts</Link>. If no librarian can log in, delete the rows in the <code>users</code> table (Supabase, or <code>docker compose exec db psql -U postgres aclc</code>) and run <code>npm run setup</code> again — or restart the Docker app — to recreate <code>admin</code> with a new printed password.</dd>
    </dl>
  </>],
];

export default function Guide() {
  useTitle('Help & Guide');
  return (
    <>
      <PageHead title="Help & Guide" sub="How to set up the system and how to use it day to day." />
      <div className="guide">
        {/* plain in-page anchors: the browser jumps to the section, no router state needed */}
        <nav className="card toc" aria-label="Guide sections"><b>On this page</b>{GUIDE.map(([id, t]) => <a key={id} href={`#g-${id}`}>{t}</a>)}</nav>
        <div>{GUIDE.map(([id, t, body]) => <section key={id} className="card" id={`g-${id}`}><h2>{t}</h2>{body}</section>)}</div>
      </div>
    </>
  );
}
