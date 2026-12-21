import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { Plus, ArrowLeft } from "lucide-react";
import { Button, Drawer, SearchBar } from "manhart-ui";
import { useRecords } from "../../hooks/useRecords";
import { useNfcTags } from "../../hooks/useNfcTags";
import { useAdminAuth } from "../../hooks/useAdminAuth";
import { NfcPairingDialog } from "../NfcPairingDialog/NfcPairingDialog";
import { LogListenDialog } from "../LogListenDialog/LogListenDialog";
import type { Record } from "../../types/Record";
import styles from "./AdminFab.module.css";

export function AdminFab() {
  const { isAdmin } = useAdminAuth();
  const { pathname } = useLocation();
  const { records } = useRecords();
  const { getNfcTag } = useNfcTags();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return records;
    return records.filter(
      (r) =>
        r.artist.toLowerCase().includes(query) ||
        r.title.toLowerCase().includes(query)
    );
  }, [records, search]);

  const selected: Record | null = records.find((r) => r.id === selectedId) ?? null;

  const close = () => {
    setOpen(false);
    setSearch("");
    setSelectedId(null);
  };

  // /admin has the full table + record drawer; the FAB would only cover it.
  if (!isAdmin || pathname === "/admin") return null;

  return (
    <>
      {!open && (
        <button className={styles.fab} aria-label="Quick add" onClick={() => setOpen(true)}>
          <Plus size={24} />
        </button>
      )}

      <Drawer open={open} onClose={close} side="bottom" size="lg" title="Quick add">
        {selected ? (
          <div className={styles.detail}>
            <Button
              variant="tertiary"
              size="small"
              iconLeft={<ArrowLeft size={16} />}
              onClick={() => setSelectedId(null)}
            >
              Back to search
            </Button>
            <p className={styles.detailTitle}>
              {selected.artist} — {selected.title}
            </p>
            <div className={styles.actions}>
              <NfcPairingDialog releaseId={selected.id} existingTag={getNfcTag(selected.id)} />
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
            />
            <div className={styles.results}>
              {filtered.map((record) => (
                <button
                  key={record.id}
                  className={styles.resultRow}
                  onClick={() => setSelectedId(record.id)}
                >
                  <span className={styles.resultArtist}>{record.artist}</span>
                  <span className={styles.resultTitle}>{record.title}</span>
                </button>
              ))}
              {filtered.length === 0 && (
                <p className={styles.empty}>No records match "{search}"</p>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </>
  );
}
