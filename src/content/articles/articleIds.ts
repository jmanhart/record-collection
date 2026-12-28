import { articles } from "./index";
import type { ArticleMeta } from "./types";

export function hasArticle(id: number | string): boolean {
  return String(id) in articles;
}

export function getArticleMeta(id: number | string): ArticleMeta | undefined {
  return articles[String(id)]?.meta;
}
