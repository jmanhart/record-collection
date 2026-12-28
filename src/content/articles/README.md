# Record articles

Stories about records in the collection. Each one shows on its record's page on
records.manhart.io, under the tracklist. `daft-punk-random-access-memories.mdx`
is the reference: a moment, told in first person, no review template.

## Start one

```bash
pnpm run article:new daft punk random     # words from the artist or title
pnpm run article:new 9216088              # or the Discogs release ID
```

This creates `<artist>-<album>.mdx` as a draft and prints its page. Drafts
render only on the dev server (with a Draft badge) and never ship.

## Frontmatter

```yaml
---
releaseId: 9216088        # Discogs release ID; ties the article to the record
title: "The night I learned Daft Punk was a band"
description: "May 2013, an old church pew, a hookah, and my friend Michael."
pubDate: "2026-01-02"     # YYYY-MM-DD
location: "Seattle"       # optional
weather: "🌧️"             # optional
draft: true               # false publishes it on records.manhart.io
crosspost: false          # set only by `pnpm run article:crosspost`
---
```

A published article (`draft: false`) needs `title`, `description` and
`pubDate`, or the production build fails and tells you which is missing.

## Components

No imports needed.

```mdx
<Photo src="/michael-beer.jpg" alt="Michael, mid-sip" caption="The Albatross, 2013" />

<PullQuote>Music has the power to act as a wormhole through the soul.</PullQuote>

I still smile at <Track n={3} /> every time.        {/* → “Giorgio By Moroder”, linked to its row */}
<Track n={3}>the Giorgio one</Track>                {/* your words, same link */}
```

Photos go in `public/` and are referenced from the root (`/name.jpg`).

## Publish

Set `draft: false` and merge. The record page shows it, `/articles.json` lists
it, and the page gets its own share preview (title, description, cover).

## manhart.io

Never automatic. To list an article on manhart.io:

```bash
pnpm run article:crosspost daft-punk-random-access-memories   # sets crosspost: true
# commit, merge, let records.manhart.io deploy, then:
pnpm run article:crosspost daft-punk-random-access-memories   # rebuilds manhart.io
```

Add `--dry-run` to see what it would do. manhart.io lists it as a row in its
Words list (Record note chip, Record notes filter) that links here; the full
text stays on records.manhart.io.
