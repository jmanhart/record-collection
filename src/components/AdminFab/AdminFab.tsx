import { useMemo, useState } from "react";
import { Plus, ArrowLeft, Check } from "lucide-react";
import { Button, Drawer, List, ListRow, Pill, SearchBar } from "manhart-ui";
import { useRecords } from "../../hooks/useRecords";
import { useNfcTags } from "../../hooks/useNfcTags";
import { useAdminAuth } from "../../hooks/useAdminAuth";
import { NfcLinkPanel } from "../NfcPairingDialog/NfcLinkPanel";
import { LogListenDialog } from "../LogListenDialog/LogListenDialog";
import { TIMEZONE } from "../../utils/timezone";
import type { Record } from "../../types/Record";
import styles from "./AdminFab.module.css";

/** Search results cap: this sheet is for finding one record, not browsing. */
const MAX_RESULTS = 25;

const syncedFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: TIMEZONE,
});

// created_at is when the Discogs sync first inserted the row: newest sync first.
const byNewestSync = (a: Record, b: Record) =>
  (b.created_at ?? "").localeCompare(a.created_at ?? "");

export function AdminFab() {
  const { isAdmin } = useAdminAuth();
  const { records } = useRecords();
  const { hasNfcTag, getNfcTag } = useNfcTags();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const query = search.trim().toLowerCase();

  // No query: the records that still need a tag, newest Discogs additions first.
  const unlinked = useMemo(
    () => records.filter((r) => !hasNfcTag(r.id)).sort(byNewestSync),
    [records, hasNfcTag]
  );

  // Query: every match, unlinked ones first, then newest.
  const results = useMemo(() => {
    if (!query) return [];
    return records
      .filter(
        (r) => r.artist.toLowerCase().includes(query) || r.title.toLowerCase().includes(query)
      )
      .sort((a, b) => Number(hasNfcTag(a.id)) - Number(hasNfcTag(b.id)) || byNewestSync(a, b))
      .slice(0, MAX_RESULTS);
  }, [records, query, hasNfcTag]);

  const selected: Record | null = records.find((r) => r.id === selectedId) ?? null;

  const close = () => {
    setOpen(false);
    setSearch("");
    setSelectedId(null);
  };

  if (!isAdmin) return null;

  const renderRow = (record: Record) => {
    const linked = hasNfcTag(record.id);
    // created_at is a UTC timestamp without zone; mark it UTC before parsing.
    const synced = record.created_at ? Date.parse(`${record.created_at}Z`) : NaN;
    return (
      <ListRow
        key={record.id}
        variant="dense"
        className={linked ? styles.row : `${styles.row} ${styles.rowUnlinked}`}
        start={
          record.supabase_image_url ? (
            <img className={styles.cover} src={record.supabase_image_url} alt="" loading="lazy" />
          ) : (
            <span className={styles.cover} aria-hidden />
          )
        }
        title={
          // Stretched over the whole row (see .rowButton) so the row is one tap target
          // with real button semantics.
          <button className={styles.rowButton} onClick={() => setSelectedId(record.id)}>
            {record.title}
          </button>
        }
        description={
          Number.isNaN(synced)
            ? record.artist
            : `${record.artist} · synced ${syncedFormat.format(synced)}`
        }
        end={
          linked ? (
            <Check size={16} className={styles.linkedIcon} aria-label="NFC linked" />
          ) : (
            <Pill size="small" tone="warning" interactive={false}>
              No NFC
            </Pill>
          )
        }
      />
    );
  };

  return (
    <>
      {!open && (
        <button className={styles.fab} aria-label="Quick add" onClick={() => setOpen(true)}>
          <Plus size={24} />
        </button>
      )}

      <Drawer
        open={open}
        onClose={close}
        side="bottom"
        size="lg"
        title={
          selected ? (
            <Button
              variant="tertiary"
              size="small"
              className={styles.backButton}
              iconLeft={<ArrowLeft size={20} />}
              onClick={() => setSelectedId(null)}
              aria-label="Back to search"
            />
          ) : (
            "Quick add"
          )
        }
      >
        {selected ? (
          <div className={styles.detail}>
            <div className={styles.detailHeader}>
              {selected.supabase_image_url ? (
                <img className={styles.detailCover} src={selected.supabase_image_url} alt="" />
              ) : (
                <span className={styles.detailCover} aria-hidden />
              )}
              <div>
                <p className={styles.detailTitle}>{selected.title}</p>
                <p className={styles.detailArtist}>{selected.artist}</p>
              </div>
            </div>
            {/* Inline, not a dialog: paste UID → Link → copy the listen URL,
                all on this screen. Keyed so switching records resets it. */}
            <NfcLinkPanel
              key={selected.id}
              releaseId={selected.id}
              existingTag={getNfcTag(selected.id)}
            />
            <div className={styles.listenRow}>
              <LogListenDialog
                releaseId={selected.id}
                title={selected.title}
                artist={selected.artist}
              />
            </div>
          </div>
        ) : (
          <div className={styles.searchView}>
            <SearchBar
              size="compact"
              value={search}
              onValueChange={setSearch}
              placeholder="Search artist or title"
              aria-label="Search records"
              data-autofocus
            />

            {query ? (
              <section aria-label="Search results">
                <p className={styles.sectionLabel}>
                  {results.length === 0
                    ? `No records match "${search.trim()}"`
                    : `${results.length}${results.length === MAX_RESULTS ? "+" : ""} matches`}
                </p>
                {results.length > 0 && <List>{results.map(renderRow)}</List>}
              </section>
            ) : (
              <section aria-label="Records without NFC">
                <p className={styles.sectionLabel}>
                  {unlinked.length === 0
                    ? "Every record has an NFC tag."
                    : `Needs NFC · ${unlinked.length}, newest first`}
                </p>
                {unlinked.length > 0 && <List>{unlinked.map(renderRow)}</List>}
              </section>
            )}
          </div>
        )}
      </Drawer>
    </>
  );
}
