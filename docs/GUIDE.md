# ACLC Library System: User Guide

How to use the system day to day. For installation, see the [README](../README.md). The same guide is in the app at **Help & Guide** (`/guide`).

- [Getting started](#getting-started)
- [Adding & managing books](#adding--managing-books)
- [Batch add & inventory updates](#batch-add--inventory-updates)
- [Members & membership cards](#members--membership-cards)
- [Borrowing & returning](#borrowing--returning)
- [Transactions & reports](#transactions--reports)
- [Scanners & printing](#scanners--printing)
- [Troubleshooting](#troubleshooting)

## Getting started

The system keeps track of books, each physical copy, members, and every borrow and return. Three kinds of people use it:

| Role | Can do | How they get in |
|---|---|---|
| **Librarian** | Everything: books, inventory, borrow/return, members, transactions, reports, user accounts | Account created by another librarian (the first one is `admin`) |
| **Member** | Browse the catalog, borrow available books, see their own profile and history | A librarian creates a login linked to their member ID |
| **Guest** | Browse and search the catalog, see which books are available | No login needed |

The first librarian account, `admin`, gets a random password that is printed once during setup. Log in and change it under **My Account** right away.

The app can be **installed like a regular app** (PWA). Open it over `https://` or on `localhost` and click the browser's **Install** button in the address bar or menu.

## Adding & managing books

1. Go to **Books → Add book**.
2. **Scan the ISBN barcode** with the camera button or a USB scanner, or type it in. Title, authors, publisher, year, description, tags and cover fill in automatically from Google Books or Open Library.
   - If the ISBN already exists, its record opens for editing instead. Scanning is also the quickest way to **update** a book.
3. Check the details and set the **Category** (for example *Educational* or *Entertainment*).
   - Add **Tags**, pressing Enter after each one.
   - Add every author, so the book can be found under any of them.
4. Set **No. of copies**. Every copy gets its own ID, such as `B00012-3`.
   - Lowering the number retires available copies. Borrowed copies can't be removed.
5. Save. Then open the book and click **Copy labels** to print a QR sticker for each copy.

**Searching:** the search box looks at title, author, ISBN, tag and publisher. **More filters** narrows the list by ISBN, author, tag, category, publisher, edition, year and stock. Click any tag to see all books that have it.

**Archiving:** **Archive** hides a book. All its copies must be returned first. To find it again, use **More filters → Status: Archived**, then click **Restore**.

## Batch add & inventory updates

1. Go to **Books → Batch add / update** and click **Download template**.
2. Fill in one book per row in Excel. Separate multiple authors or tags with `;`.
3. Upload the file, check the preview, and click **Import**.

Rows whose ISBN is **already in the library are updated**, and only the cells you filled in change. To update inventory counts, a sheet with just the `isbn` and `copies` columns is enough.

Rows with problems are listed after the import. The other rows are still saved.

## Members & membership cards

1. Go to **Members → Add member**. Enter the ID number, names and type (student, teacher or outsider).
2. After you save, the membership card opens. Click **Print card**.
   - The card is ID-card size (CR80).
   - Its QR code holds the member's ID number.
3. To let a member log in, go to **User Accounts**, choose the role **Member**, and enter their ID number.

Open a member to see their profile: books borrowed, books not returned, most-read books and preferred tags. You can search members by name, ID, type or registration date.

## Borrowing & returning

Use **Borrow / Return** at the front desk.

1. **Borrow:**
   - Scan the member's card. Their name and any unreturned books appear.
   - Scan the book's copy label, or its ISBN barcode. With the ISBN, the first available copy is used.
   - The book is lent immediately.
2. **Return:** scan the copy label in the **Return** box, or click **Return** next to a book in the member's list.

Members who are logged in can also click **Borrow** on an available book, then pick it up at the desk. Every borrow and return is recorded with its date.

## Transactions & reports

**Transactions** lists every action with an ID like `TX-000123`. Actions include:

- borrow and return
- adding, updating and archiving books
- adding, updating and deleting members

Search transactions by ID, date range, member, book or type.

**Reports** shows totals and books grouped by category, tag, year or publisher. It also shows transactions per day, week, month or year for any date range.

**Exporting:** every table has **Excel** and **PDF** buttons.

- **Excel** downloads an .xlsx file with all matching rows.
- **PDF** opens the print window. Choose **Save as PDF** as the printer.

## Scanners & printing

- **USB barcode scanners** work in any field. Click the field and scan; the scanner types the code and presses Enter.
- **Phone or laptop camera** scanning needs the site to be open over `https://` (Vercel does this) or on `localhost`. Allow camera access when the browser asks.
- **Cards and labels** print from the browser. In the print window, set margins to **None** and scale to 100%.

## Troubleshooting

**"DATABASE_URL is not set"**
Add the variable in Vercel under **Settings → Environment Variables**, or in `.env` locally, then redeploy.

**Login works locally but not on Vercel**
Check that you ran `npm run setup` against the same Supabase database that Vercel uses.

**"Your session has expired"**
Sessions last 30 days, and changing a password signs out other devices. Log in again.

**Camera doesn't open**
Use the `https://` address and allow camera permission. Otherwise, use a USB scanner or type the code.

**ISBN details not found or wrong**
Add `GOOGLE_BOOKS_API_KEY` (see the [README](../README.md#environment-variables)). Some local or older books aren't in online catalogs, and community data can be wrong. Always review auto-filled details before saving.

**"Can't reach the server"**
Check the internet connection. Nothing was saved, so try again once you're back online.

**Forgot the admin password**
Another librarian can reset it under **User Accounts**. If no librarian can log in:

1. Delete the rows in the `users` table. Use Supabase, or run `docker compose exec db psql -U postgres aclc` for Docker.
2. Run `npm run setup` again, or restart the Docker app.

This recreates `admin` with a new password, printed once.

**Backups**
- **Supabase:** daily backups are included on paid plans. On the free plan, export regularly from **Reports** or use **Database → Backups** in Supabase.
- **Docker:** see the `pg_dump` command in the [README](../README.md#option-a-docker).
