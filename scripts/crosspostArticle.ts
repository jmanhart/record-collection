// pnpm run article:crosspost <article file name | release id> [--dry-run]
//
// The only way an article gets onto manhart.io. Two steps, because manhart.io
// reads https://records.manhart.io/articles.json when it builds:
//   1. First run: sets `crosspost: true` in the article. Commit, merge, deploy.
//   2. Run again once that's live: rebuilds manhart.io so its Words list picks it up.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readArticles, setFrontmatterField } from "./articles.ts";

const ARTICLES_DIR = join(import.meta.dirname, "../src/content/articles");
const FEED_URL = "https://records.manhart.io/articles.json";
const MANHART_IO = { project: "manhart-site", scope: "jmanharts-projects" };

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const target = args.find((a) => a !== "--dry-run")?.replace(/\.mdx$/, "");
if (!target) {
  console.error("Usage: pnpm run article:crosspost <article file name | release id> [--dry-run]");
  process.exit(1);
}

const article = readArticles(ARTICLES_DIR).find((a) => a.slug === target || String(a.releaseId) === target);
if (!article) {
  console.error(`No article "${target}" in src/content/articles.`);
  process.exit(1);
}
if (article.draft) {
  console.error(`${article.slug}.mdx is still a draft. Publish it (draft: false) on records.manhart.io first.`);
  process.exit(1);
}

if (!article.crosspost) {
  const file = join(ARTICLES_DIR, `${article.slug}.mdx`);
  if (!dryRun) writeFileSync(file, setFrontmatterField(readFileSync(file, "utf8"), "crosspost", true), "utf8");
  console.log(`${dryRun ? "[dry run] Would set" : "Set"} crosspost: true in src/content/articles/${article.slug}.mdx`);
  console.log("Next: commit, merge and let records.manhart.io deploy, then run this again to rebuild manhart.io.");
  process.exit(0);
}

const feed: { releaseId: number; crosspost: boolean }[] = await (await fetch(FEED_URL)).json();
if (!feed.some((f) => f.releaseId === article.releaseId && f.crosspost)) {
  console.error(`crosspost is set locally, but ${FEED_URL} doesn't list it yet. Merge and wait for the deploy, then run this again.`);
  process.exit(1);
}

// Rebuild the current production deployment of manhart.io; its build reads the feed again.
const deployments = execFileSync("vercel", ["ls", MANHART_IO.project, "--prod", "--scope", MANHART_IO.scope], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "pipe"],
});
const current = deployments.match(/https:\/\/manhart-site-[\w-]+\.vercel\.app/)?.[0];
if (!current) {
  console.error("Couldn't find manhart.io's current production deployment (is the Vercel CLI logged in?).");
  process.exit(1);
}
const command = ["redeploy", current, "--target", "production", "--scope", MANHART_IO.scope];
if (dryRun) {
  console.log(`[dry run] Would run: vercel ${command.join(" ")}`);
  process.exit(0);
}
execFileSync("vercel", command, { stdio: "inherit" });
console.log(`Rebuilt manhart.io. "${article.title}" will show up in its Words list once that deploy is Ready.`);
