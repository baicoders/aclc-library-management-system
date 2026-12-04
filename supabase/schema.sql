-- ACLC Library schema. Safe to re-run. Apply with `npm run setup` or paste into the Supabase SQL editor.
-- Times are stored as Philippine local time so "today", day/week/month reports line up with the library's day.
CREATE TABLE IF NOT EXISTS books(
  id SERIAL PRIMARY KEY, isbn TEXT UNIQUE, title TEXT NOT NULL, year INTEGER, edition TEXT,
  publisher TEXT, description TEXT, category TEXT, cover TEXT, archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP(0) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Manila'));
CREATE TABLE IF NOT EXISTS book_authors(book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS book_tags(book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE, tag TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS copies(
  id SERIAL PRIMARY KEY, book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  code TEXT UNIQUE NOT NULL, status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available','borrowed','archived')));
CREATE TABLE IF NOT EXISTS members(
  id SERIAL PRIMARY KEY, id_number TEXT UNIQUE NOT NULL, first_name TEXT NOT NULL, middle_name TEXT,
  last_name TEXT NOT NULL, type TEXT CHECK (type IN ('teacher','student','outsider')),
  created_at TIMESTAMP(0) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Manila'));
CREATE TABLE IF NOT EXISTS loans(
  id SERIAL PRIMARY KEY, copy_id INTEGER NOT NULL REFERENCES copies(id), member_id INTEGER NOT NULL,
  borrowed_at TIMESTAMP(0) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Manila'), returned_at TIMESTAMP(0));
CREATE TABLE IF NOT EXISTS transactions(
  id SERIAL PRIMARY KEY, type TEXT NOT NULL, description TEXT, member_id INTEGER, book_id INTEGER, copy_id INTEGER,
  user_id INTEGER, date TIMESTAMP(0) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Manila'));
CREATE TABLE IF NOT EXISTS users(
  id SERIAL PRIMARY KEY, username TEXT UNIQUE NOT NULL, pass TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('librarian','member')), member_id INTEGER REFERENCES members(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS sessions(
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());

CREATE INDEX IF NOT EXISTS ix_authors ON book_authors(book_id);
CREATE INDEX IF NOT EXISTS ix_tags ON book_tags(book_id);
CREATE INDEX IF NOT EXISTS ix_copies ON copies(book_id);
CREATE INDEX IF NOT EXISTS ix_loans_member ON loans(member_id);
CREATE INDEX IF NOT EXISTS ix_loans_copy ON loans(copy_id);
CREATE INDEX IF NOT EXISTS ix_tx_date ON transactions(date);

-- The app talks to Postgres directly from the server. RLS with no policies blocks Supabase's public
-- REST API (anon key) from reading these tables, e.g. password hashes in `users`.
ALTER TABLE books ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE copies ENABLE ROW LEVEL SECURITY;
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
