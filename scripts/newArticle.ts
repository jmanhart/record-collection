// pnpm run article:new <discogs release id | words from the artist or title>
// Creates src/content/articles/<artist>-<album>.mdx as a draft and prints where to see it.
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readArticles, slugify } from "./articles.ts";

const ARTICLES_DIR = join(import.meta.dirname, "../src/content/articles");

const query = process.argv.slice(2).join(" ").trim();
if (!query) {
  console.error("Usage: pnpm run article:new <release id | artist or title words>");
  process.exit(1);
}

try {
  process.loadEnvFile(join(import.meta.dirname, "../.env"));
} catch {
  // Real env vars (CI) are fine too.
}
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = process.env;
if (!url || !key) {
  console.error("Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (.env)");
  process.exit(1);
}

const res = await fetch(`${url}/rest/v1/records?select=release_id,artist,title`, { headers: { apikey: key } });
if (!res.ok) {
  console.error(`Supabase ${res.status} looking up the collection`);
  process.exit(1);
}
const records: { release_id: number; artist: string; title: string }[] = await res.json();

const words = query.toLowerCase().split(/\s+/);
const matches = /^\d+$/.test(query)
  ? records.filter((r) => r.release_id === Number(query))
  : records.filter((r) => words.every((w) => `${r.artist} ${r.title}`.toLowerCase().includes(w)));

if (matches.length === 0) {
  console.error(`No record in the collection matches "${query}".`);
  process.exit(1);
}
if (matches.length > 1) {
  console.error(`"${query}" matches ${matches.length} records. Run it again with the release ID:`);
  for (const r of matches) console.error(`  ${r.release_id}  ${r.artist} — ${r.title}`);
  process.exit(1);
}

const record = matches[0];
const recordPath = `/${slugify(record.artist)}/${slugify(record.title)}`;
const existing = readArticles(ARTICLES_DIR).find((a) => a.releaseId === record.release_id);
if (existing) {
  console.log(`${record.artist} — ${record.title} already has an article${existing.draft ? " (draft)" : ""}:`);
  console.log(`  file:   src/content/articles/${existing.slug}.mdx`);
  console.log(`  page:   ${recordPath}`);
  process.exit(0);
}

const slug = `${slugify(record.artist)}-${slugify(record.title)}`;
const file = join(ARTICLES_DIR, `${slug}.mdx`);
if (existsSync(file)) {
  console.error(`src/content/articles/${slug}.mdx exists but has a different releaseId. Fix that file first.`);
  process.exit(1);
}

const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
writeFileSync(
  file,
  `---
releaseId: ${record.release_id}
title: ""
description: ""
pubDate: "${today}"
location: "Seattle"
weather: ""
draft: true
crosspost: false
---

{/* Start with the moment. Components: <Photo />, <PullQuote>, <Track n={1} />. See README.md in this folder. */}
`,
  "utf8"
);

console.log(`Started a draft for ${record.artist} — ${record.title}`);
console.log(`  file:   src/content/articles/${slug}.mdx`);
console.log(`  page:   ${recordPath}  (drafts show on the dev server only)`);
