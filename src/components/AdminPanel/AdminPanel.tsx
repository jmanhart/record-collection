import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Star } from "lucide-react";
import {
  Button,
  Card,
  DataTable,
  Drawer,
  Pagination,
  Progress,
  SearchBar,
  SegmentedControl,
  type DataTableColumn,
  type TableSort,
} from "manhart-ui";
import { useRecords } from "../../hooks/useRecords";
import { useNfcTags } from "../../hooks/useNfcTags";
import { useListens } from "../../hooks/useListens";
import { useAdminAuth } from "../../hooks/useAdminAuth";
import { NfcPairingDialog } from "../NfcPairingDialog/NfcPairingDialog";
import { LogListenDialog } from "../LogListenDialog/LogListenDialog";
import { RecordMetadataEditor } from "./RecordMetadataEditor";
import { formatDateOnly } from "../../utils/timezone";
import { formatRuntimeCompact } from "../../utils/formatDuration";
import type { Record } from "../../types/Record";
import styles from "./AdminPanel.module.css";

type SortKey = "title" | "artist" | "listens" | "nfc" | "favorite" | "location" | "acquired";
type Filter = "all" | "nfc-unlinked" | "missing-duration";

const DEFAULT_SORT: TableSort = { key: "artist", direction: "asc" };
const PAGE_SIZES = [25, 50, 100];

interface Row {
  record: Record;
  listens: number;
  nfc: boolean;
}

export function AdminPanel() {
  const { records, isLoading } = useRecords();
  const { hasNfcTag, getNfcTag } = useNfcTags();
  const { listens } = useListens();
  const { logout } = useAdminAuth();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<TableSort>(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const listenCountsByReleaseId = useMemo(() => {
    const map = new Map<number, number>();
    for (const listen of listens) {
      map.set(listen.release_id, (map.get(listen.release_id) ?? 0) + 1);
    }
    return map;
  }, [listens]);

  const stats = useMemo(() => {
    const total = records.length;
    const nfcLinked = records.filter((r) => hasNfcTag(r.id)).length;
    const totalSeconds = records.reduce((sum, r) => sum + (r.duration_seconds || 0), 0);
    const missingDuration = records.filter((r) => !r.duration_seconds).length;
    return {
      total,
      nfcLinked,
      nfcPercent: total > 0 ? Math.round((nfcLinked / total) * 100) : 0,
      totalSeconds,
      missingDuration,
    };
  }, [records, hasNfcTag]);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    const result: Row[] = [];
    for (const record of records) {
      const nfc = hasNfcTag(record.id);
      if (filter === "nfc-unlinked" && nfc) continue;
      if (filter === "missing-duration" && record.duration_seconds) continue;
      if (
        query &&
        !record.artist.toLowerCase().includes(query) &&
        !record.title.toLowerCase().includes(query)
      ) {
        continue;
      }
      result.push({ record, listens: listenCountsByReleaseId.get(record.id) ?? 0, nfc });
    }

    const key = sort.key as SortKey;
    const compare = (a: Row, b: Row): number => {
      switch (key) {
        case "title":
          return a.record.title.localeCompare(b.record.title);
        case "artist":
          return a.record.artist.localeCompare(b.record.artist);
        case "listens":
          return a.listens - b.listens;
        case "nfc":
          return Number(a.nfc) - Number(b.nfc);
        case "favorite":
          return Number(!!a.record.is_favorite) - Number(!!b.record.is_favorite);
        case "location":
          return (a.record.purchase_location ?? "").localeCompare(b.record.purchase_location ?? "");
        case "acquired":
          return (
            (a.record.acquired_at ? Date.parse(a.record.acquired_at) : 0) -
            (b.record.acquired_at ? Date.parse(b.record.acquired_at) : 0)
          );
      }
    };
    result.sort((a, b) => (sort.direction === "asc" ? compare(a, b) : -compare(a, b)));
    return result;
  }, [records, search, filter, sort, listenCountsByReleaseId, hasNfcTag]);

  // Any change to what's listed starts over at page 1.
  useEffect(() => setPage(1), [search, filter, sort, pageSize]);

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);
  const selected = records.find((r) => r.id === selectedId) ?? null;
  // The Drawer plays an exit slide after `open` goes false; keep showing the
  // last record during it instead of an empty panel.
  const lastSelected = useRef<Record | null>(null);
  if (selected) lastSelected.current = selected;
  const shown = selected ?? lastSelected.current;

  const columns: DataTableColumn<Row>[] = [
    {
      key: "favorite",
      header: <Star size={16} aria-label="Favorite" />,
      sortable: true,
      width: "1%",
      cell: ({ record }) =>
        record.is_favorite ? (
          <Star size={16} fill="currentColor" className={styles.favorite} aria-label="Favorite" />
        ) : null,
    },
    {
      key: "title",
      header: "Title",
      sortable: true,
      cell: ({ record }) => (
        <span className={styles.truncate} title={record.title}>
          {record.title}
        </span>
      ),
    },
    {
      key: "artist",
      header: "Artist",
      sortable: true,
      tone: "muted",
      cell: ({ record }) => (
        <span className={`${styles.truncate} ${styles.truncateArtist}`} title={record.artist}>
          {record.artist}
        </span>
      ),
    },
    {
      key: "location",
      header: "Location",
      sortable: true,
      tone: "muted",
      width: 180,
      cell: ({ record }) => record.purchase_location || "—",
    },
    {
      key: "acquired",
      header: "Acquired",
      sortable: true,
      tone: "muted",
      width: 140,
      cell: ({ record }) => (record.acquired_at ? formatDateOnly(record.acquired_at) : "—"),
    },
    { key: "listens", header: "Listens", sortable: true, align: "end", width: 96, mono: true },
    {
      key: "nfc",
      header: "NFC",
      sortable: true,
      align: "center",
      width: 80,
      cell: ({ nfc }) => (nfc ? <Check size={16} aria-label="Linked" /> : null),
    },
  ];

  const emptyText = search.trim()
    ? `No records match "${search.trim()}"`
    : "No records match the current filter";

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1>Admin</h1>
        <div className={styles.headerActions}>
          <Link to="/" className={styles.backLink}>
            ← Back to collection
          </Link>
          <Button variant="secondary" size="small" onClick={logout}>
            Log out
          </Button>
        </div>
      </header>

      <div className={styles.stats}>
        <Card>
          <p className={styles.statLabel}>NFC linked</p>
          <p className={styles.statValue}>{isLoading ? "—" : `${stats.nfcPercent}%`}</p>
          <Progress value={stats.nfcLinked} max={stats.total || 1} label="Records with an NFC tag" />
          <p className={styles.statSub}>
            {isLoading ? "—" : `${stats.nfcLinked} of ${stats.total} linked`}
          </p>
        </Card>
        <Card>
          <p className={styles.statLabel}>Collection</p>
          <p className={styles.statValue}>{isLoading ? "—" : stats.total}</p>
          <p className={styles.statSub}>records</p>
        </Card>
        <Card>
          <p className={styles.statLabel}>Total runtime</p>
          <p className={styles.statValue}>
            {isLoading ? "—" : formatRuntimeCompact(stats.totalSeconds)}
          </p>
          <p className={styles.statSub}>
            {stats.totalSeconds >= 86400
              ? `${(stats.totalSeconds / 86400).toFixed(1)} days of music`
              : "of music"}
          </p>
        </Card>
        <Card>
          <p className={styles.statLabel}>Missing track length</p>
          <p className={styles.statValue}>{isLoading ? "—" : stats.missingDuration}</p>
          <p className={styles.statSub}>need durations</p>
        </Card>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.search}>
          <SearchBar
            size="compact"
            value={search}
            onValueChange={setSearch}
            placeholder="Search artist or title"
            aria-label="Search records"
          />
        </div>
        <SegmentedControl<Filter>
          aria-label="Filter records"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "nfc-unlinked", label: `No NFC (${stats.total - stats.nfcLinked})` },
            { value: "missing-duration", label: `No length (${stats.missingDuration})` },
          ]}
        />
      </div>

      <DataTable<Row>
        className={styles.table}
        aria-label="Records"
        columns={columns}
        rows={pageRows}
        rowKey={(row) => row.record.id}
        sort={sort}
        onSortChange={(next) => setSort(next ?? DEFAULT_SORT)}
        onRowClick={(row) => setSelectedId(row.record.id)}
        isRowSelected={(row) => row.record.id === selectedId}
        loading={isLoading}
        loadingRows={8}
        empty={emptyText}
      />

      <Pagination
        className={styles.pagination}
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
        total={rows.length}
        pageSize={pageSize}
        pageSizeOptions={PAGE_SIZES}
        onPageSizeChange={setPageSize}
        size="small"
        aria-label="Records pages"
      />

      <Drawer
        open={selected !== null}
        onClose={() => setSelectedId(null)}
        side="right"
        size="md"
        modal={false}
        title={shown ? `${shown.artist} — ${shown.title}` : undefined}
        aria-label={shown ? undefined : "Record details"}
      >
        {shown && (
          <div className={styles.drawerBody}>
            <div className={styles.actions}>
              <NfcPairingDialog releaseId={shown.id} existingTag={getNfcTag(shown.id)} />
              <LogListenDialog releaseId={shown.id} title={shown.title} artist={shown.artist} />
            </div>
            <RecordMetadataEditor record={shown} />
          </div>
        )}
      </Drawer>
    </div>
  );
}
