import { useContext, type ReactNode } from "react";
import { ArticleTracksContext } from "./articleTracks";
import styles from "./ArticleComponents.module.css";

/** A photo with an optional caption. `<Photo src="/michael.jpg" alt="…" caption="…" />` */
export function Photo({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  return (
    <figure className={styles.photo}>
      <img src={src} alt={alt} loading="lazy" />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/** A line pulled out large. `<PullQuote>Music has the power…</PullQuote>` */
export function PullQuote({ children }: { children: ReactNode }) {
  return <blockquote className={styles.pullQuote}>{children}</blockquote>;
}

/**
 * A track by its number in the tracklist above, linked to its row.
 * `<Track n={3} />` renders “Giorgio By Moroder”; `<Track n={3}>Giorgio</Track>` keeps your words.
 */
export function Track({ n, children }: { n: number; children?: ReactNode }) {
  const tracks = useContext(ArticleTracksContext).filter((t) => t.type_ !== "heading");
  const track = tracks[n - 1];
  return (
    <a href={`#track-${n}`} className={styles.track}>
      {children ?? `“${track?.title ?? `Track ${n}`}”`}
    </a>
  );
}
