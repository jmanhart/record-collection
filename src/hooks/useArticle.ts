import { useQuery } from "@tanstack/react-query";
import type { ComponentType } from "react";
import type { MDXComponents } from "mdx/types";
import { articles } from "../content/articles";
import type { ArticleMeta } from "../content/articles/types";

type ArticleContent = ComponentType<{ components?: MDXComponents }>;

interface Article {
  meta: ArticleMeta;
  Content: ArticleContent;
}

export function useArticle(recordId: number | undefined) {
  const entry = recordId == null ? undefined : articles[String(recordId)];

  // Only the MDX body is cached; meta comes straight from the manifest so frontmatter edits show up live.
  const { data: Content, isLoading } = useQuery<ArticleContent>({
    queryKey: ["article", recordId],
    enabled: entry != null,
    queryFn: async () => (await entry!.load()).default,
  });

  const article: Article | null = entry && Content ? { meta: entry.meta, Content } : null;
  return { article, isLoading: entry != null && isLoading };
}
