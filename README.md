# ACLC Library System

A library web app for books, copies, members, borrowing and reports, built with **Next.js + TypeScript** on **PostgreSQL**. It can be installed as an app (PWA) from the browser when served over HTTPS.

Pick one way to run it:

| Option | Database | Best for |
|---|---|---|
| [Docker](#option-a-docker) | Postgres in a container | Running on a school PC or server, offline use |
| [Vercel + Supabase](#option-b-vercel--supabase) | Supabase (hosted) | Free hosting on the internet |
| [Local Node](#option-c-local-node) | Any Postgres | Development |

The first start (Docker) or `npm run setup` creates the librarian account **`admin`** with a **random password that is printed once**. Log in and change it under **My Account**. To choose it yourself, set `ADMIN_PASSWORD` before the first setup.
**[User Guide](docs/GUIDE.md)** explains every feature. The same guide is in the app at **Help & Guide** (`/guide`, no login needed).

---

## Option A: Docker

Needs [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine with Compose).

```
docker compose up -d --build
```

Get the admin password from the logs, then open http://localhost:3000:

```
docker compose logs app | grep password
```

Useful commands:

```
docker compose logs -f app      # view logs
docker compose down             # stop (data is kept)
docker compose down -v          # stop AND delete all library data
docker compose up -d --build    # update after pulling new code
```

Optional settings: create a `.env` file next to `docker-compose.yml`:

```
POSTGRES_PASSWORD=choose-a-strong-password   # set before the first start; changing it later needs `down -v`
APP_PORT=8080                                # serve on another port
GOOGLE_BOOKS_API_KEY=                        # recommended, makes ISBN auto-fill reliable
```

**Backup / restore** (the data lives in the `pgdata` Docker volume):

```
docker compose exec db pg_dump -U postgres aclc > backup.sql
docker compose exec -T db psql -U postgres aclc < backup.sql
```

**Use Supabase instead of the bundled Postgres:** run only the app image and pass your Supabase URL:

```
docker build -t aclc-library .
docker run -d -p 3000:3000 -e DATABASE_URL="postgresql://...pooler.supabase.com:6543/postgres" aclc-library
```

---

## Option B: Vercel + Supabase

1. **Supabase:** create a project (region: Singapore). Go to **Connect → Transaction pooler** and copy the URI (port 6543). Replace `[YOUR-PASSWORD]` with your database password.
2. **Create the tables** from your computer (needs Node 22.9+):
   ```
   cp .env.example .env      # paste the URI into DATABASE_URL
   npm install
   npm run setup             # creates tables + admin, prints its password
   ```
3. **Vercel:** push the repo to GitHub, then import it at [vercel.com/new](https://vercel.com/new).
   - Framework preset: **Next.js** (detected automatically).
   - Environment variables: `DATABASE_URL` (same URI) and optionally `GOOGLE_BOOKS_API_KEY`.
   - The function region is already set to Singapore (`sin1`) in `vercel.json`, next to the database.
4. Open the Vercel URL and log in.

---

## Option C: Local Node

Needs Node 22.9+ and a Postgres database (local, Docker, or Supabase).

```
cp .env.example .env         # set DATABASE_URL, e.g. postgresql://postgres:postgres@localhost:5432/aclc
npm install
npm run setup
npm run dev                  # http://localhost:3000 (or: npm run build && npm start)
```

Quick local database: `docker compose up -d db` starts only the bundled Postgres; add `ports: ["5432:5432"]` under `db` in `docker-compose.yml` to reach it from your machine.

---

## Environment variables

| Name | Required | Description |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string. Add `?sslmode=disable` for a Postgres without SSL (non-localhost). |
| `GOOGLE_BOOKS_API_KEY` | no | Free key: Google Cloud Console → enable **Books API** → Credentials → API key. Without it, ISBN lookup often hits Google's shared quota and falls back to Open Library. |
| `ADMIN_PASSWORD` | no | Password for the first `admin` account. Only used when no users exist yet. Default: random, printed once. |
| `PORT` | no | Port for `npm start` / Docker (default 3000). |

Next.js reads `.env` automatically for `npm run dev` and `npm start`.

## Development

- `npm run dev`: dev server with hot reload. `npm run typecheck`: TypeScript check.
- `npm test`: API tests against an in-process Postgres (PGlite). No database needed.
- `server/app.ts`: the Express API, served by Next under `/api` through `pages/api/[[...path]].ts`.
- `app/`: the pages (Next.js App Router). `components/`: shared UI (tables, toasts, dialogs, scanner, forms). `lib/util.ts`: API client and helpers.
- `public/`: icons, PWA manifest and service worker.
- `supabase/schema.sql`: the schema, safe to re-run. It enables RLS so Supabase's public REST API can't read these tables.
- `Dockerfile` / `docker-compose.yml`: the container setup. The container runs `scripts/setup.ts` on every start (idempotent) before the app.
