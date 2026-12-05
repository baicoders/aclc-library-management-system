# ACLC Library System: User Guide

How to use the system day to day, with screenshots of the actual app. For installation, see the [README](../README.md). The same guide is also in the app under **Help & Guide** (`/guide`).

- [Getting started](#getting-started)
- [Logging in](#logging-in)
- [Dashboard](#dashboard)
- [Books: browsing & searching](#books-browsing--searching)
- [Adding & editing books](#adding--editing-books)
- [Book details, copies & labels](#book-details-copies--labels)
- [Batch add & inventory updates](#batch-add--inventory-updates)
- [Members](#members)
- [Membership cards](#membership-cards)
- [Borrowing & returning](#borrowing--returning)
- [Transactions](#transactions)
- [Reports](#reports)
- [User accounts](#user-accounts)
- [My Account](#my-account)
- [What members see](#what-members-see)
- [Using it on a phone](#using-it-on-a-phone)
- [Scanners & printing](#scanners--printing)
- [Troubleshooting](#troubleshooting)

> The screenshots use sample data.

## Getting started

The system keeps track of books, each physical copy, members, and every borrow and return. Three kinds of people use it:

| Role | Can do | How they get in |
|---|---|---|
| **Librarian** | Everything: books, inventory, borrow/return, members, transactions, reports, user accounts | Account created by another librarian (the first one is `admin`) |
| **Member** | Browse the catalog, borrow available books, see their own profile and history | A librarian creates a login linked to their member ID |
| **Guest** | Browse and search the catalog, see which books are available | No login needed |

Anyone can open the catalog without logging in:

![Catalog as a guest](screenshots/guest-catalog.png)

The app can be **installed like a regular app** (PWA). Open it over `https://` or on `localhost` and click the browser's **Install** button in the address bar or menu.

## Logging in

Click **Log in** in the sidebar and enter your username and password.

The first librarian account is `admin`. Its password is random and printed once during setup. Change it under **My Account** right after your first login.

![Login page](screenshots/login.png)

## Dashboard

Librarians land on the dashboard. It shows:

- **Totals:** titles, copies, books currently borrowed, members, and today's transactions.
- **Shortcuts** to the most common tasks.
- **Recent activity**.

![Dashboard](screenshots/dashboard.png)

## Books: browsing & searching

**Books** lists every title, with how many copies are available.

- **Search** looks at title, author, ISBN, tag and publisher.
- **Scan ISBN** opens the camera to search by barcode.
- **Browse by tag:** click a tag to see every book that has it.
- **Excel** and **PDF** export the list.

![Books list](screenshots/books.png)

**More filters** narrows the list by ISBN, author, tag, category, publisher, edition, year, stock and status, and sets the sort order.

![More filters](screenshots/books-filters.png)

## Adding & editing books

1. Go to **Books → Add book**.
2. **Scan the ISBN barcode** with the **Scan** button or a USB scanner, or type it and click **Fetch details**.
   - Title, authors, publisher, year, tags and cover fill in automatically from Google Books or Open Library.
   - If the ISBN is already in the library, its record opens for editing instead. Scanning is also the quickest way to **update** a book.
3. **Review** the details. Online data is sometimes wrong or has too many tags.
   - Remove a tag with **×**.
   - Set the **Category**, for example *Educational* or *Entertainment*.
4. Set **No. of copies**. Each copy gets its own ID, such as `B00012-3`.
5. Optionally change the cover: paste an image URL or upload a photo.
6. Click **Add book**.

![Adding a book after scanning its ISBN](screenshots/book-add.png)

To change a book later, click **Edit** on the book or in the list. Lowering **No. of copies** retires available copies. Borrowed copies can't be removed.

## Book details, copies & labels

Click a book's title to open it. The page shows:

- all details and every copy with its status (available, borrowed, or archived)
- who borrowed the book
- the book's transactions

The buttons at the top of the page:

- **Copy labels:** prints a QR sticker for each copy, to stick inside the book.
- **Edit:** changes the details.
- **Transactions:** opens the full log for this book.

![Book details](screenshots/book-detail.png)

**Archiving:** **Archive** in the books list hides a book. All its copies must be returned first. To find it again, use **More filters → Status: Archived**, then click **Restore**.

## Batch add & inventory updates

1. Go to **Books → Batch add / update** and click **Download template**.
2. Fill in one book per row in Excel. Separate multiple authors or tags with `;`.
3. Choose the file. You'll see a preview of the rows.
4. Click **Import**.

![Batch import with a preview](screenshots/batch-import.png)

- Rows whose ISBN is **already in the library are updated**, and only the cells you filled in change. In the example above, the second row only changes the copy count of an existing book.
- To update inventory counts, a sheet with just the `isbn` and `copies` columns is enough.
- Rows with problems are listed after the import. The other rows are still saved.

## Members

**Members** lists everyone registered, with how many books each has borrowed and not returned. Search by name, ID number, type or registration date.

![Members list](screenshots/members.png)

To register someone, click **Add member** and enter:

- the ID number (student number or employee number)
- their names
- their type: student, teacher or outsider

![Register a member](screenshots/member-add.png)

Click a member's name to open their profile. It shows their totals, preferred tags, books not returned, most-read books and full borrowing history.

![Member profile](screenshots/member-profile.png)

## Membership cards

After you register a member, their card opens. You can also open it later with **Membership card** on their profile.

- Click **Print card**. It prints at ID-card size (CR80).
- Its QR code holds the member's ID number. Scanning it at the desk fills in the member.

![Membership card](screenshots/member-card.png)

## Borrowing & returning

Use **Borrow / Return** at the front desk.

**Borrow**

1. Scan the member's card, or type their ID number. Their name and any unreturned books appear.
2. Scan the book's copy label, or its ISBN barcode. With the ISBN, the first available copy is used.
3. Click **Borrow book**. A USB scanner submits on its own.

**Return**

Scan the copy label in the **Return** box, or click **Return** next to a book in the member's list.

![Borrow / Return desk with a member loaded](screenshots/circulation.png)

Every borrow and return is recorded with its date. **Today's activity** at the bottom shows what happened today.

## Transactions

**Transactions** lists every action with an ID like `TX-000123`. Actions include:

- borrow and return
- adding, updating and archiving books
- adding, updating and deleting members

Filter by transaction ID, type, date range, member or book, then export with **Excel** or **PDF**.

![Transactions](screenshots/transactions.png)

## Reports

**Reports** shows:

- **Totals** for the whole library.
- **Books grouped by category, tag, year or publisher.** Click a group to see its books.
- **Transactions per day, week, month or year** for any date range, split into borrows, returns and other actions.

Each table has **Excel** and **PDF** buttons.

![Reports](screenshots/reports.png)

## User accounts

Only librarians see **User Accounts**. Here you can:

- **Create an account:**
  - A **Librarian** account has full access.
  - A **Member** account must be linked to a registered member's ID number.
- **Reset password:** sets a new password for someone who forgot theirs.
- **Delete** an account. You can't delete your own.

![User accounts](screenshots/users.png)

## My Account

Change your own password here. Changing it signs you out on your other devices.

![My Account](screenshots/my-account.png)

## What members see

Members who log in see the catalog with a **Borrow** button on each available book. After borrowing, they pick the book up at the desk.

![Catalog for a logged-in member](screenshots/member-catalog.png)

**My Profile** shows their own borrowing history, unreturned books, favorite tags and membership card. They can also change their password there.

![A member's own profile](screenshots/member-own-profile.png)

## Using it on a phone

Every page works on a phone. Open the menu with the **☰** button at the top left.

On a phone, the **Scan** buttons use the phone's camera. This needs `https://` (Vercel provides it).

| Borrow / Return on a phone | Menu |
|---|---|
| ![Phone: Borrow / Return](screenshots/mobile-circulation.png) | ![Phone: menu](screenshots/mobile-menu.png) |

## Scanners & printing

- **USB barcode scanners** work in any field. Click the field and scan; the scanner types the code and presses Enter.
- **Phone or laptop camera** scanning needs the site to be open over `https://` or on `localhost`. Allow camera access when the browser asks.
- **Cards, labels and PDF exports** print from the browser. In the print window:
  - Set margins to **None** and scale to 100%.
  - To get a PDF, choose **Save as PDF** as the printer.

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
