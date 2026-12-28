---
name: write-record-article
description: Use when John says he's writing (or wants to write, publish, or cross-post) an article about a record in this collection — "I'm writing an article about Odelay", "publish my Daft Punk piece", "put it on manhart.io". Stands up the draft, its own branch and PR, the dev preview, and later publishes and (only on request) cross-posts.
---

# Write a record article

The system is documented in `CLAUDE.md` (Writing) and `src/content/articles/README.md`.
This is the procedure. John writes the words; you set everything up, keep the
process clean, and never rewrite his prose (fix typos or wording only when he asks).

## 1. Stand it up ("I'm writing an article about …")

1. Start clean from main: `git switch main && git pull --ff-only`. If the tree has
   unrelated changes, leave them alone (don't stash or commit them).
2. `pnpm run article:new <what he said>` (words from the artist/title, or a release ID).
   - Several matches: show him the list and ask which one. Don't guess.
   - Already has an article: tell him the file and ask whether he's continuing it
     (then branch as below and keep going) or meant a different record.
3. Branch: `git switch -c article/<slug>` (slug = the file name without `.mdx`).
4. Commit only the new file: `Start <Artist> — <Album> article (draft)`, push, and open a
   draft PR: `gh pr create --draft --base main --title "Article: <Artist> — <Album>"`.
5. Preview: run `portless list`. If records is running, use https://records.localhost.
   If not, ask John to start it with `portless` (don't start it yourself).
6. Hand off, short: the file path, the preview URL (`/<artist>/<album>`), the draft PR,
   and that `title` / `description` are empty for him to fill. Mention the components
   (`<Photo>`, `<PullQuote>`, `<Track n={…} />`) in one line.

## 2. While he writes

- Commit and push when he asks ("save it", "commit"), small commits on the same branch.
- Photos go in `public/` (check the file is there and referenced as `/name.jpg`).
- Voice reference: `daft-punk-random-access-memories.mdx`. Suggest, don't impose.

## 3. Publish ("ship it", "publish", "post it")

1. `title`, `description`, `pubDate` must be filled. If title or description is empty,
   ask him for them (you may offer options built from his own sentences). Don't invent.
2. Set `draft: false`, commit `Publish <Artist> — <Album> article`, push.
3. `gh pr ready`, wait for the Vercel check (`gh pr checks --watch`), then
   `gh pr merge --rebase --delete-branch`. Never squash.
4. Verify production once Vercel shows the new deploy Ready:
   - the record page shows the article and its title,
   - `curl -s https://records.manhart.io/articles.json` lists it,
   - `curl -s https://records.manhart.io/<artist>/<album>` has `og:title` = the title.
   If the production deploy didn't start (same commit already built as a preview), run
   `vercel --prod --yes` from main.

Publishing never touches manhart.io.

## 4. Cross-post to manhart.io (only when he explicitly asks)

1. Branch `article/<slug>-crosspost` from main, `pnpm run article:crosspost <slug>`
   (sets `crosspost: true`), commit, PR, rebase-merge, wait for the deploy.
2. Check `articles.json` shows `"crosspost": true` for it, then run
   `pnpm run article:crosspost <slug>` again: it redeploys manhart.io's production build.
3. When that deploy is Ready, confirm https://www.manhart.io/writing lists it (Record note
   chip) and the row links to the record page.

## Never

- Set `crosspost` or redeploy manhart.io without being asked.
- Squash-merge, or batch two articles into one branch.
- Edit his words beyond what he asked for.
