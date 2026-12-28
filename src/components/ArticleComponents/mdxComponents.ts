import type { MDXComponents } from "mdx/types";
import { Photo, PullQuote, Track } from "./ArticleComponents";

/** Available in every article without imports. Documented in src/content/articles/README.md. */
export const articleComponents: MDXComponents = { Photo, PullQuote, Track };
