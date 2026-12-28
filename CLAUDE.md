# Record Collection - records.manhart.io

Personal vinyl record collection site built with React + TypeScript + Vite, backed by Supabase, with data sourced from Discogs.

## Tech Stack

- **Frontend**: React 18, TypeScript 5, Vite 5, React Router 6
- **Data**: Supabase (Postgres + Storage), TanStack React Query 5
- **Content**: MDX articles (personal write-ups about select albums)
- **Styling**: CSS Modules with CSS variables (light/dark theme)
- **UI**: Radix UI (dialog, dropdown), Lucide icons
- **Monitoring**: Sentry (errors, replay, tracing)
- **Deployment**: Vercel (SPA with rewrite rules)

## Project Structure

```
src/
  components/            # React components with co-located .module.css
    ArtistProgress/      # Discography progress tracker (list + detail views)
  data/                  # Static JSON data (discography-targets.json)
  hooks/                 # useRecords.ts, useArticle.ts, useDiscography.ts
  services/              # supabase.ts (client + CRUD)
  config/                # sentry.ts
  content/articles/      # Record articles: <artist>-<album>.mdx + README (see Writing)
  styles/                # global.css (theme variables)
  types/                 # Record.ts (TypeScript interfaces)
  utils/                 # slugify.ts
tools/sync/              # Workspace package: Discogs -> Supabase sync tool
  src/utils/             # fetchDiscogs, fetchDurations, syncDiscographyTargets, etc.
scripts/                 # articles.ts + newArticle.ts/crosspostArticle.ts (Writing), generateReadme.cjs
```

## Key Commands

```bash
pnpm run dev              # Copy articles + start Vite dev server
pnpm run build            # Production build (articles + Vite + Sentry sourcemaps)
pnpm run lint             # ESLint (strict, zero warnings)
pnpm run sync:discogs     # Fetch records from Discogs, sync to Supabase
pnpm run sync:discography # Sync discography targets (enriches JSON with Discogs metadata)
pnpm run sync:readme      # Generate README with album cover gallery
pnpm run sync:all         # Run discogs + readme syncs
```

## Architecture Notes

- **Article system**: see Writing below.
- **Images**: Album covers stored in Supabase Storage (`record-images/covers/`). Fallback placeholder on load failure. Images keyed by `{releaseId}.jpeg`.
- **Theming**: CSS variables on `:root` / `.dark-theme`. Preference persisted in localStorage, applied before render to prevent flash.
- **Data flow**: Supabase -> React Query (5min stale time, no refetch on focus) -> components.
- **Workspaces**: `tools/sync` is a separate npm workspace with its own deps for the Discogs sync pipeline.
- **Discography tracker**: Hand-curated `src/data/discography-targets.json` defines artists and Discogs release IDs to track. A sync step (`syncDiscographyTargets.ts`) enriches these from the Discogs API into a `discography_targets` Supabase table. Frontend merges this with owned records to show collection progress per artist.

## Writing

**"I'm writing an article about…" → follow `.claude/skills/write-record-article/SKILL.md`.** One branch and PR per article (`article/<slug>`), rebase-merged.

- **Home**: articles live and render only on records.manhart.io, under the record's tracklist, with a title/date header. `daft-punk-random-access-memories.mdx` is the reference for voice and layout: a personal story, no review template. Never rewrite John's prose; fix only what he asks for.
- **Files**: `src/content/articles/<artist>-<album>.mdx` (same slugs as the record URL), Discogs ID in frontmatter as `releaseId`. Authoring guide and components (`<Photo>`, `<PullQuote>`, `<Track n>`): `src/content/articles/README.md`.
- **Frontmatter**: `releaseId`, `title`, `description`, `pubDate` (YYYY-MM-DD), `location`, `weather`, `draft`, `crosspost`. Same field names as manhart.io blog posts. A published article missing title/description/pubDate fails the production build.
- **Drafts**: `draft: true` renders only on the dev server (Draft badge) and is left out of production builds entirely.
- **Pipeline**: the `articles` plugin in `vite.config.ts` writes the gitignored manifest `src/content/articles/index.ts`, and after a production build emits `/articles.json` (published only) and a static `/<artist>/<album>/index.html` per article with share-preview meta. Shared parsing lives in `scripts/articles.ts`.
- **manhart.io is opt-in, never automatic**: an article appears on manhart.io only when John asks and `pnpm run article:crosspost <slug>` is run (first run sets `crosspost: true`; after that merges and deploys, the second run rebuilds manhart.io). Never set `crosspost` or redeploy manhart.io without being asked.
- **What manhart.io shows**: a row in the Words list (www.manhart.io/writing) with a "Record note" chip and a "Record notes" filter, linking to the article on records.manhart.io (manhart-site `src/utils/recordNotes.ts` reads `articles.json` at build). The full text is not copied over.

## Discography Tracker

Tracks progress toward completing specific artists' discographies.

### Data flow
1. **Source of truth**: `src/data/discography-targets.json` — array of `{ artist, slug, releaseIds[] }` (Discogs release IDs)
2. **Sync**: `pnpm run sync:discography` fetches metadata (title, year, cover) from Discogs API for any missing IDs, uploads covers to Supabase Storage, upserts into `discography_targets` table
3. **Frontend**: `useArtistDiscography(slug)` merges JSON config + Supabase metadata + owned records (from `useRecords()`) to produce album list with ownership status

### Supabase table: `discography_targets`
| Column | Type | Notes |
|--------|------|-------|
| release_id | integer PK | Discogs release ID |
| artist | text | Denormalized artist name |
| title | text | Album title from Discogs |
| year | integer | Release year |
| supabase_image_url | text | Cover image in Supabase Storage |

Requires a public-read RLS policy (same as `records` and `wishlist` tables).

### Routes
- `/collecting` — artist list with progress bars
- `/collecting/:artistSlug` — album grid (owned = color, unowned = greyscale + dimmed)
- Navigation: "Collecting" tab in the Tabs component alongside Collection and Wishlist

### Adding a new artist
1. Add an entry to `src/data/discography-targets.json` with the artist name, URL slug, and array of Discogs release IDs
2. Run `pnpm run sync:discography` to fetch metadata and images
3. The artist will appear at `/collecting` automatically

## Environment Variables

Defined in `.env` (see `ENV_SETUP.md` for details):
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (browser-exposed)
- `SUPABASE_SERVICE_ROLE_KEY` (server-only, for sync tool)
- `DISCOGS_TOKEN` / `PUBLIC_DISCOGS_API_TOKEN` (for Discogs API)
- `SENTRY_AUTH_TOKEN`, `VITE_SENTRY_DSN`

## Conventions

- Components use functional style with hooks, TypeScript interfaces for props
- One component per directory with co-located CSS Module
- CSS uses theme variables (`var(--text-primary)`, `var(--divider)`, `var(--surface200)`, etc.)
- Articles are optional per-album content, ~4 articles exist currently
- Collection has 140+ records synced from Discogs
- Record detail links follow `/:artist/:album` using `slugify()` from `src/utils/slugify.ts`
- Sync tools use `node-fetch`, `supabaseAdmin` (service role key), and rate-limit at ~1 req/sec for Discogs API

## Dev server
- URL: https://records.localhost (via portless; name set in portless.json)
- Start: `portless` from the project root (runs the "dev" script)
- Before starting a server, run `portless list`. If records is already running, use it.
- If it isn't running, ask me to start it rather than starting it yourself,
  so the output stays in my terminal.
