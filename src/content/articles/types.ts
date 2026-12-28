import type { ComponentType } from "react";
import type { MDXComponents } from "mdx/types";

/** One row of the generated manifest (index.ts), keyed by release ID. */
export interface ArticleEntry {
  meta: ArticleMeta;
  load: () => Promise<{ default: ComponentType<{ components?: MDXComponents }> }>;
}

/** Frontmatter of one article, plus its file name (without .mdx) as `slug`. */
export interface ArticleMeta {
  slug: string;
  /** Discogs release ID of the record this article is about. */
  releaseId: number;
  title: string;
  description: string;
  /** YYYY-MM-DD */
  pubDate: string;
  location: string;
  weather: string;
  /** Drafts render only in dev and never ship in a production build. */
  draft: boolean;
  /** Listed on manhart.io. Only set by `pnpm run article:crosspost`, never by hand or by default. */
  crosspost: boolean;
}
