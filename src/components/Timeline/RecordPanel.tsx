import { useRef } from "react";
import { Card, Drawer, Table, TableBody, TableCell, TableRow } from "manhart-ui";
import type { ActivityEvent } from "../../hooks/useActivity";
import { formatClock, formatRuntimeCompact } from "../../utils/formatDuration";
import styles from "./RecordPanel.module.css";

interface RecordPanelProps {
  /** The selected spin; null closes the drawer. */
  event: ActivityEvent | null;
  plays: number;
  /** Pre-formatted so the panel stays presentational. */
  dayLabel: string;
  timeRange: string;
  onClose: () => void;
}

/** Right-side drawer showing the album's contents for a selected spin.
 *  Non-modal, so the timeline stays scrollable and another spin can be picked
 *  while it's open. */
export function RecordPanel({ event, plays, dayLabel, timeRange, onClose }: RecordPanelProps) {
  // The Drawer plays an exit slide after `open` goes false; keep the last
  // spin's content during it instead of an empty panel.
  const last = useRef<RecordPanelProps | null>(null);
  if (event?.record) last.current = { event, plays, dayLabel, timeRange, onClose };
  const shown = last.current;
  const record = shown?.event?.record;

  return (
    <Drawer
      open={Boolean(event?.record)}
      onClose={onClose}
      side="right"
      size="md"
      modal={false}
      className={styles.drawer}
      title={record ? <PanelTitle title={record.title} artist={record.artist} /> : undefined}
      aria-label={record ? undefined : "Record details"}
    >
      {shown && record && <PanelBody {...shown} />}
    </Drawer>
  );
}

function PanelTitle({ title, artist }: { title: string; artist: string }) {
  return (
    <span className={styles.heading}>
      <span className={styles.title}>{title}</span>
      <span className={styles.artist}>{artist}</span>
    </span>
  );
}

function PanelBody({ event, plays, dayLabel, timeRange }: RecordPanelProps) {
  const record = event!.record!;
  const cover = record.supabase_image_url || record.coverImage;
  const tracks = record.tracklist ?? [];
  const trackCount = tracks.filter((t) => t.type_ !== "heading").length;
  const meta = [
    record.year,
    record.format_descriptions?.length
      ? record.format_descriptions.join(", ")
      : record.format_name,
    record.genres?.length ? record.genres.join(", ") : null,
  ].filter(Boolean);

  let trackNumber = 0;

  return (
    <div className={styles.body}>
      {cover ? (
        <img src={cover} alt="" className={styles.cover} />
      ) : (
        <div className={styles.cover} aria-hidden="true" />
      )}

      {meta.length > 0 && <span className={styles.meta}>{meta.join(" · ")}</span>}

      <div className={styles.stats}>
        <Card className={styles.statWide}>
          <span className={styles.statLabel}>{event!.type === "purchase" ? "Added" : "Played"}</span>
          <span className={styles.statValue}>{event!.type === "purchase" ? dayLabel : timeRange}</span>
          {event!.type !== "purchase" && <span className={styles.statSub}>{dayLabel}</span>}
        </Card>
        <Card>
          <span className={styles.statLabel}>Plays</span>
          <span className={styles.statValue}>{plays}</span>
          <span className={styles.statSub}>all time</span>
        </Card>
        <Card>
          <span className={styles.statLabel}>Tracks</span>
          <span className={styles.statValue}>{trackCount}</span>
          {record.duration_seconds ? (
            <span className={styles.statSub}>{formatRuntimeCompact(record.duration_seconds)} total</span>
          ) : null}
        </Card>
      </div>

      {tracks.length > 0 && (
        <Table size="small" aria-label="Tracklist" className={styles.tracks}>
          <TableBody>
            {tracks.map((track, index) => {
              if (track.type_ === "heading") {
                return (
                  <TableRow key={index}>
                    <TableCell colSpan={3} className={styles.side}>
                      {track.title}
                    </TableCell>
                  </TableRow>
                );
              }
              trackNumber += 1;
              return (
                <TableRow key={index}>
                  <TableCell tone="muted" mono className={styles.position}>
                    {trackNumber}
                  </TableCell>
                  <TableCell>{track.title}</TableCell>
                  <TableCell align="end" tone="muted" mono>
                    {track.duration}
                  </TableCell>
                </TableRow>
              );
            })}
            {record.duration_seconds ? (
              <TableRow className={styles.total}>
                <TableCell />
                <TableCell tone="muted">Total time</TableCell>
                <TableCell align="end" mono>
                  {formatClock(record.duration_seconds)}
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
