import { useMemo, useState } from "react";
import { Plus, ArrowLeft, Check } from "lucide-react";
import { Button, DataTable, Drawer, Pill, SearchBar, type DataTableColumn } from "manhart-ui";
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

/** The NFC panel's UID form; the footer Link button submits it via `form=`. */
const LINK_FORM_ID = "quick-add-nfc-link";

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
  const [linkState, setLinkState] = useState({ canLink: false, linking: false });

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

  const columns: DataTableColumn<Record>[] = [
    {
      key: "record",
      header: "Record",
      cell: (record) => {
        // created_at is a UTC timestamp without zone; mark it UTC before parsing.
        const synced = record.created_at ? Date.parse(`${record.created_at}Z`) : NaN;
        return (
          <div>
            <div className={styles.recordTitle}>{record.title}</div>
            <div className={styles.recordMeta}>
              {Number.isNaN(synced)
                ? record.artist
                : `${record.artist} · synced ${syncedFormat.format(synced)}`}
            </div>
          </div>
        );
      },
    },
    {
      key: "nfc",
      header: "NFC",
      align: "end",
      width: 88,
      cell: (record) =>
        hasNfcTag(record.id) ? (
          <Check size={16} className={styles.linkedIcon} aria-label="NFC linked" />
        ) : (
          <Pill size="small" tone="warning" interactive={false}>
            No NFC
          </Pill>
        ),
    },
  ];

  const renderTable = (rows: Record[], label: string) => (
    <DataTable<Record>
      aria-label={label}
      size="small"
      columns={columns}
      rows={rows}
      rowKey="id"
      onRowClick={(record) => setSelectedId(record.id)}
    />
  );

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
            // Drawer renders the title in an <h2>: phrasing content only.
            <span className={styles.recordHeader}>
              <Button
                variant="tertiary"
                size="small"
                className={styles.backButton}
                iconLeft={<ArrowLeft size={20} />}
                onClick={() => setSelectedId(null)}
                aria-label="Back to search"
              />
              {selected.supabase_image_url ? (
                <img className={styles.headerCover} src={selected.supabase_image_url} alt="" />
              ) : (
                <span className={styles.headerCover} aria-hidden />
              )}
              <span className={styles.headerText}>
                <span className={styles.headerTitle}>{selected.title}</span>
                <span className={styles.headerArtist}>{selected.artist}</span>
              </span>
            </span>
          ) : (
            "Quick add"
          )
        }
        footer={
          selected ? (
            <span className={styles.footerActions}>
              <LogListenDialog
                releaseId={selected.id}
                title={selected.title}
                artist={selected.artist}
                triggerClassName={styles.footerButton}
              />
              {!hasNfcTag(selected.id) && (
                <Button
                  type="submit"
                  form={LINK_FORM_ID}
                  variant="primary"
                  className={styles.footerButton}
                  disabled={!linkState.canLink}
                  loading={linkState.linking}
                >
                  Link
                </Button>
              )}
            </span>
          ) : undefined
        }
      >
        {selected ? (
          // Inline, not a dialog: paste UID → Link (footer) → copy the listen URL.
          // Keyed so switching records resets it.
          <NfcLinkPanel
            key={selected.id}
            releaseId={selected.id}
            existingTag={getNfcTag(selected.id)}
            linkFormId={LINK_FORM_ID}
            onLinkStateChange={setLinkState}
          />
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
                {results.length > 0 && renderTable(results, "Search results")}
              </section>
            ) : (
              <section aria-label="Records without NFC">
                <p className={styles.sectionLabel}>
                  {unlinked.length === 0
                    ? "Every record has an NFC tag."
                    : `Needs NFC · ${unlinked.length}, newest first`}
                </p>
                {unlinked.length > 0 && renderTable(unlinked, "Records without NFC")}
              </section>
            )}
          </div>
        )}
      </Drawer>
    </>
  );
}
