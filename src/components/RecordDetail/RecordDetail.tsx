import { useEffect } from "react";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, PenLine, Star } from "lucide-react";
import { ContentLayout } from "manhart-ui";
import { useRecords } from "../../hooks/useRecords";
import { useArticle } from "../../hooks/useArticle";
import { useNfcTags } from "../../hooks/useNfcTags";
import { useAdminAuth } from "../../hooks/useAdminAuth";
import { getListenCount } from "../../services/supabase";
import { hasArticle } from "../../content/articles/articleIds";
import { slugify } from "../../utils/slugify";
import { formatClock } from "../../utils/formatDuration";
import { NfcPairingDialog } from "../NfcPairingDialog/NfcPairingDialog";
import { LogListenDialog } from "../LogListenDialog/LogListenDialog";
import { TrackList } from "../TrackList/TrackList";
import { Button } from "../Button/Button";
import { ArticleTracksContext } from "../ArticleComponents/articleTracks";
import { articleComponents } from "../ArticleComponents/mdxComponents";
import type { ArticleMeta } from "../../content/articles/types";
import styles from "./RecordDetail.module.css";

/** "January 2, 2026 · Seattle 🌧️", skipping whatever the frontmatter leaves empty. */
function articleByline({ pubDate, location, weather }: ArticleMeta): string {
  const date = pubDate
    ? new Date(`${pubDate}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
    : "";
  return [date, [location, weather].filter(Boolean).join(" ")].filter(Boolean).join(" · ");
}

export function RecordDetail() {
  const { artist, album } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { records } = useRecords();
  const record = records?.find(
    (r) => slugify(r.artist) === artist && slugify(r.title) === album
  );

  const { article, isLoading: isLoadingArticle } = useArticle(record?.id);

  // Same title the static share page (vite.config.ts) starts with; reset on the way out so it doesn't stick.
  const articleTitle = article?.meta.title;
  useEffect(() => {
    if (!articleTitle || !record) return;
    document.title = `${articleTitle} · ${record.title} by ${record.artist}`;
    return () => {
      document.title = "Record Collection";
    };
  }, [articleTitle, record]);
  const { isAdmin } = useAdminAuth();
  const { getNfcTag } = useNfcTags();

  const { data: listenCount } = useQuery({
    queryKey: ["listen-count", record?.id],
    queryFn: () => getListenCount(record!.id),
    enabled: !!record,
  });

  if (!record) {
    return (
      <div className={styles.container}>
        <p>Record not found</p>
        <Link to="/" className={styles.backLink}>
          ← Back to collection
        </Link>
      </div>
    );
  }

  const handleBack = () => {
    // Go back within the app if there's history, otherwise fall back to the collection
    if (location.key !== "default") {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  // Known synchronously from the manifest, so the page picks its layout before the MDX loads.
  const withArticle = hasArticle(record.id);
  const trackCount = record.tracklist?.filter((t) => t.type_ !== "heading").length ?? 0;
  const runtime = formatClock(record.duration_seconds ?? 0);

  const albumInfo = (
    <div className={withArticle ? styles.rail : styles.header}>
      <img
        src={record.supabase_image_url || record.coverImage}
        alt={`${record.title} cover`}
        className={styles.cover}
      />
      <div className={styles.info}>
        <h1>{record.title}</h1>
        <h2>{record.artist}</h2>
        {withArticle && trackCount > 0 && (
          <a href="#tracklist" className={styles.trackCount}>
            {trackCount} {trackCount === 1 ? "track" : "tracks"}
            {runtime && ` · ${runtime}`}
          </a>
        )}
        {(listenCount ?? 0) > 0 && (
          <p className={styles.listenCount}>
            {listenCount} {listenCount === 1 ? "listen" : "listens"}
          </p>
        )}
        {record.purchase_location && (
          <p className={styles.purchaseLocation}>
            Bought at {record.purchase_location}
          </p>
        )}
        {record.is_favorite && (
          <p className={styles.favoriteLabel}>
            <Star size={16} fill="currentColor" />
            Favorite
          </p>
        )}
        {withArticle && isAdmin && (
          <div className={styles.railAdmin}>
            <NfcPairingDialog releaseId={record.id} existingTag={getNfcTag(record.id)} trigger="badge" />
            <LogListenDialog
              releaseId={record.id}
              title={record.title}
              artist={record.artist}
              triggerClassName={styles.railLogListen}
            />
          </div>
        )}
      </div>
    </div>
  );

  const trackList = record.tracklist && record.tracklist.length > 0 && (
    <section id="tracklist" className={styles.tracklistSection}>
      {withArticle && <h3 className={styles.tracklistHeading}>Tracklist</h3>}
      <TrackList tracks={record.tracklist} totalSeconds={record.duration_seconds} />
    </section>
  );

  const articleBlock = (isLoadingArticle || article) && (
    <article className={styles.article}>
      {isLoadingArticle ? (
        <div className={styles.loading}>Loading...</div>
      ) : (
        article && (
          <>
            <header className={styles.articleHeader}>
              {article.meta.draft && <span className={styles.draftBadge}>Draft</span>}
              {article.meta.title && <h2 className={styles.articleTitle}>{article.meta.title}</h2>}
              {articleByline(article.meta) && <p className={styles.articleByline}>{articleByline(article.meta)}</p>}
            </header>
            <div className={styles.markdown}>
              <ArticleTracksContext.Provider value={record.tracklist ?? []}>
                <article.Content components={articleComponents} />
              </ArticleTracksContext.Provider>
            </div>
          </>
        )
      )}
    </article>
  );

  const devHint =
    import.meta.env.DEV && !isLoadingArticle && article ? (
      <div className={styles.editHint}>
        <code>src/content/articles/{article.meta.slug}.mdx</code>
      </div>
    ) : import.meta.env.DEV && !isLoadingArticle && !withArticle ? (
      <div className={styles.writePrompt}>
        <PenLine size={20} className={styles.writePromptIcon} />
        <p className={styles.writePromptText}>Got a story about this record?</p>
        <code className={styles.writePromptCommand}>pnpm run article:new {record.id}</code>
      </div>
    ) : null;

  return (
    <div className={withArticle ? `${styles.container} ${styles.containerWide}` : styles.container}>
      <div className={styles.topBar}>
        <Button variant="ghost" icon aria-label="Back" onClick={handleBack}>
          <ArrowLeft size={18} />
        </Button>
        <div className={styles.topBarActions}>
          {isAdmin && !withArticle && (
            <>
              <NfcPairingDialog releaseId={record.id} existingTag={getNfcTag(record.id)} />
              <LogListenDialog releaseId={record.id} title={record.title} artist={record.artist} />
            </>
          )}
        </div>
      </div>

      {withArticle ? (
        <ContentLayout variant="split" stickyLeft sidebar={albumInfo} className={styles.split}>
          {articleBlock}
          {trackList}
          {devHint}
        </ContentLayout>
      ) : (
        <>
          {albumInfo}
          {trackList}
          {devHint}
        </>
      )}
    </div>
  );
}
