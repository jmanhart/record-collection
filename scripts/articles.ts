// Shared by vite.config.ts (manifest + build output) and the article:* CLI
// scripts. Node runs this file directly (native type stripping), so imports
// keep their .ts extension and only erasable TypeScript is allowed.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ArticleMeta } from "../src/content/articles/types.ts";

export { slugify } from "../src/utils/slugify.ts";
export type { ArticleMeta };

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n?/;

/** Flat `key: value` YAML only; that's all article frontmatter uses. */
export function parseFrontmatter(src: string): Record<string, string | number | boolean> {
  const block = FRONTMATTER.exec(src);
  if (!block) return {};
  const data: Record<string, string | number | boolean> = {};
  for (const line of block[1].split("\n")) {
    const m = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (!m) continue;
    const raw = m[2].trim();
    if (/^".*"$|^'.*'$/.test(raw)) data[m[1]] = raw.slice(1, -1);
    else if (raw === "true" || raw === "false") data[m[1]] = raw === "true";
    else if (/^-?\d+$/.test(raw)) data[m[1]] = Number(raw);
    else data[m[1]] = raw;
  }
  return data;
}

/** Rewrites one `key: value` line in the frontmatter, leaving everything else byte-for-byte. */
export function setFrontmatterField(src: string, key: string, value: boolean): string {
  const line = new RegExp(`^${key}:.*$`, "m");
  const block = FRONTMATTER.exec(src);
  if (!block || !line.test(block[1])) throw new Error(`No "${key}:" line in the frontmatter`);
  return src.replace(block[0], block[0].replace(line, `${key}: ${value}`));
}

const str = (v: unknown) => (v == null ? "" : String(v));

/** Every article in `dir`, newest first. Throws on a file without a numeric releaseId. */
export function readArticles(dir: string): ArticleMeta[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".mdx"))
    .map((file) => {
      const data = parseFrontmatter(readFileSync(join(dir, file), "utf8"));
      if (typeof data.releaseId !== "number") {
        throw new Error(`${file}: frontmatter needs a numeric releaseId (the Discogs release ID)`);
      }
      return {
        slug: file.replace(/\.mdx$/, ""),
        releaseId: data.releaseId,
        title: str(data.title),
        description: str(data.description),
        pubDate: str(data.pubDate),
        location: str(data.location),
        weather: str(data.weather),
        draft: data.draft === true,
        crosspost: data.crosspost === true,
      };
    })
    .sort((a, b) => b.pubDate.localeCompare(a.pubDate));
}

/**
 * Approximate prose words in an article file. Same rules as manhart.io's
 * countWords (src/utils/writingStats.ts there) so its Words stats line up.
 */
export function countWords(raw: string): number {
  let s = raw;
  s = s.replace(/^---[\s\S]*?\n---/, "");
  s = s.replace(/^\s*(import|export)\s.*$/gm, "");
  s = s.replace(/```[\s\S]*?```/g, " ");
  s = s.replace(/\{\/\*[\s\S]*?\*\/\}/g, " "); // MDX comments
  s = s.replace(/<[^>]+>/g, " ");
  s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, " ");
  s = s.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
  s = s.replace(/`[^`]*`/g, " ");
  s = s.replace(/[#>*_~|=-]/g, " ");
  return s.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

/** Published articles must say what they are; drafts can be half-filled. */
export function assertPublishable(a: ArticleMeta): void {
  const missing = (["title", "description", "pubDate"] as const).filter((k) => !a[k]);
  if (missing.length) throw new Error(`${a.slug}.mdx is published (draft: false) but has no ${missing.join(", ")}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.pubDate)) throw new Error(`${a.slug}.mdx: pubDate must be YYYY-MM-DD, got "${a.pubDate}"`);
}
