import { useEffect, useState } from "react";
import { Check, Scan } from "lucide-react";
import { Button, FormGroup, Input, Label, Modal, Tabs } from "manhart-ui";
import { useNfcTags } from "../../hooks/useNfcTags";
import { normalizeNfcUid, isValidNfcUid, isWebNfcSupported, buildListenUrl } from "../../utils/nfc";
import type { NfcTag } from "../../services/supabase";
import styles from "./NfcPairingDialog.module.css";

interface NfcLinkPanelProps {
  releaseId: number;
  existingTag?: NfcTag;
  /**
   * Render the UID field as `<form id={linkFormId}>` with no inline Link button,
   * so a host (the Quick add sheet footer) can place `<button form={linkFormId}>`.
   */
  linkFormId?: string;
  /** Reports whether there's a UID to submit and whether a link is in flight. */
  onLinkStateChange?: (state: { canLink: boolean; linking: boolean }) => void;
}

/**
 * Link / inspect a record's NFC tag. Unlinked: paste a UID (or scan, where Web
 * NFC exists). Linked: tag UID, the listen URL to copy into the tag writer, and
 * Unlink. Rendered inline by the Quick add sheet and inside NfcPairingDialog.
 */
type Tab = "manual" | "scan";

/** Supabase errors are plain `{ code, message }` objects, not `Error`s; 23505 is
 *  Postgres's unique violation (nfc_uid is unique). */
function tagErrorMessage(e: unknown): string {
  const err = e as { code?: string; message?: string } | null;
  if (err?.code === "23505") return "That tag is already linked to another record.";
  return err?.message ?? String(e);
}

export function NfcLinkPanel({
  releaseId,
  existingTag,
  linkFormId,
  onLinkStateChange,
}: NfcLinkPanelProps) {
  const { pairTag, unpairTag, updateTagUid, isPairing, isUnpairing, isUpdating } = useNfcTags();
  const [activeTab, setActiveTab] = useState<Tab>("manual");
  const [manualUid, setManualUid] = useState("");
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);
  const [writeWarning, setWriteWarning] = useState("");
  // Linked tags are read-only until Edit; every change then goes through a confirm.
  const [editing, setEditing] = useState(false);
  const [editUid, setEditUid] = useState("");
  const [confirm, setConfirm] = useState<"replace" | "unlink" | null>(null);
  const [copied, setCopied] = useState(false);

  const canLink = !existingTag && manualUid.trim() !== "";
  useEffect(() => {
    onLinkStateChange?.({ canLink, linking: isPairing });
  }, [canLink, isPairing, onLinkStateChange]);

  const isPaired = !!existingTag;
  const listenUrl = existingTag ? buildListenUrl(existingTag.nfc_uid) : "";
  const webNfcAvailable = isWebNfcSupported();

  const handleManualPair = async () => {
    setError("");
    const normalized = normalizeNfcUid(manualUid);
    if (!isValidNfcUid(normalized)) {
      setError("Invalid UID. Must be 8, 14, or 20 hex characters.");
      return;
    }
    try {
      await pairTag({ nfcUid: normalized, releaseId });
      setManualUid("");
    } catch (e: unknown) {
      setError(tagErrorMessage(e));
    }
  };

  const handleScan = async () => {
    setError("");
    setScanning(true);
    setWriteWarning("");
    try {
      const reader = new NDEFReader();
      const controller = new AbortController();

      reader.addEventListener("reading", async (event: NDEFReadingEvent) => {
        controller.abort();
        setScanning(false);
        const uid = normalizeNfcUid(event.serialNumber);

        if (!isValidNfcUid(uid)) {
          setError("Could not read a valid UID from this tag.");
          return;
        }

        try {
          await pairTag({ nfcUid: uid, releaseId });
        } catch (e: unknown) {
          setError(tagErrorMessage(e));
          return;
        }

        // Try to write URL to the tag
        try {
          const writeReader = new NDEFReader();
          await writeReader.write({
            records: [{ recordType: "url", data: buildListenUrl(uid) }],
          });
        } catch {
          setWriteWarning("Paired, but could not write URL to tag. Copy it manually below.");
        }
      });

      await reader.scan({ signal: controller.signal });

      // Timeout after 30 seconds
      setTimeout(() => {
        controller.abort();
        setScanning(false);
      }, 30000);
    } catch {
      setScanning(false);
      setError("Could not start NFC scan. Make sure NFC is enabled.");
    }
  };

  const handleUnpair = async () => {
    if (!existingTag) return;
    try {
      await unpairTag(existingTag.id);
      setConfirm(null);
    } catch (e: unknown) {
      setConfirm(null);
      setError(tagErrorMessage(e));
    }
  };

  const normalizedEdit = normalizeNfcUid(editUid);
  const editChanged = !!existingTag && normalizedEdit !== existingTag.nfc_uid;

  const handleSaveClick = () => {
    if (!isValidNfcUid(normalizedEdit)) {
      setError("Invalid UID. Must be 8, 14, or 20 hex characters.");
      return;
    }
    setConfirm("replace");
  };

  const handleReplace = async () => {
    if (!existingTag) return;
    try {
      await updateTagUid({ id: existingTag.id, nfcUid: normalizedEdit });
      setConfirm(null);
      setEditing(false);
    } catch (e: unknown) {
      setConfirm(null);
      setError(tagErrorMessage(e));
    }
  };

  if (isPaired) {
    return (
      <div className={styles.section}>
        <p className={styles.linkedStatus}>
          <Check size={16} aria-hidden /> NFC linked
        </p>

        {editing ? (
          <>
            <FormGroup
              hint="Only change this if the record is moving to a different physical tag."
              error={error || undefined}
            >
              <Label htmlFor={`nfc-edit-uid-${releaseId}`}>Tag UID</Label>
              <Input
                id={`nfc-edit-uid-${releaseId}`}
                value={editUid}
                onChange={(e) => {
                  setEditUid(e.target.value);
                  setError("");
                }}
                maxLength={23}
                invalid={!!error}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                autoFocus
              />
            </FormGroup>
            <div className={styles.editActions}>
              <Button
                variant="secondary"
                size="small"
                onClick={() => {
                  setEditing(false);
                  setError("");
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="small"
                onClick={handleSaveClick}
                disabled={!editChanged}
              >
                Save
              </Button>
              <Button
                variant="tertiary"
                size="small"
                className={styles.unlinkButton}
                onClick={() => setConfirm("unlink")}
              >
                Unlink tag
              </Button>
            </div>
          </>
        ) : (
          <>
            <FormGroup>
              <Label>Tag UID</Label>
              <div className={styles.valueRow}>
                <span className={styles.tagUid}>{existingTag.nfc_uid}</span>
                <Button
                  variant="tertiary"
                  size="small"
                  onClick={() => {
                    setEditUid(existingTag.nfc_uid);
                    setError("");
                    setEditing(true);
                  }}
                  aria-label="Edit tag UID"
                >
                  Edit
                </Button>
              </div>
            </FormGroup>
            <FormGroup hint="Copy this into your tag writer." error={error || undefined}>
              <Label>Listen URL</Label>
              <div className={styles.valueRow}>
                <span className={styles.tagUid}>{listenUrl}</span>
                <Button
                  variant="tertiary"
                  size="small"
                  onClick={async () => {
                    await navigator.clipboard.writeText(listenUrl);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  aria-label="Copy listen URL"
                >
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </FormGroup>
          </>
        )}

        <Modal
          open={confirm === "replace"}
          onClose={() => setConfirm(null)}
          title="Replace this tag?"
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirm(null)}>
                Keep current tag
              </Button>
              <Button variant="primary" onClick={handleReplace} loading={isUpdating}>
                Replace tag
              </Button>
            </>
          }
        >
          <p className={styles.confirmText}>
            The old tag stops logging listens as soon as you save. Its listen URL changes too, so
            this record won't log anything until you write the new URL to the new tag.
          </p>
        </Modal>

        <Modal
          open={confirm === "unlink"}
          onClose={() => setConfirm(null)}
          title="Unlink this tag?"
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirm(null)}>
                Keep tag
              </Button>
              <Button variant="primary" onClick={handleUnpair} loading={isUnpairing}>
                Unlink tag
              </Button>
            </>
          }
        >
          <p className={styles.confirmText}>
            Tapping this tag will stop logging listens, and the record goes back on your Needs NFC
            list. Listens you've already logged stay put.
          </p>
        </Modal>
      </div>
    );
  }

  return (
    <div className={styles.section}>
      {webNfcAvailable && (
        <Tabs
          value={activeTab}
          onChange={(value) => setActiveTab(value as Tab)}
          tabs={[
            { value: "manual", label: "Enter manually" },
            { value: "scan", label: "Scan with phone" },
          ]}
        />
      )}

      {activeTab === "manual" && (
        <FormGroup
          hint="Paste the serial number from your NFC tag (hex, with or without colons)."
          error={error || undefined}
        >
          <Label htmlFor={`nfc-uid-${releaseId}`}>Tag UID</Label>
          <form
            id={linkFormId}
            className={styles.inputGroup}
            onSubmit={(e) => {
              e.preventDefault();
              if (manualUid.trim()) handleManualPair();
            }}
          >
            <Input
              id={`nfc-uid-${releaseId}`}
              value={manualUid}
              onChange={(e) => {
                setManualUid(e.target.value);
                setError("");
              }}
              placeholder="04:01:DA:AE:47:02:89"
              maxLength={23}
              invalid={!!error}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              data-autofocus
            />
            {!linkFormId && (
              <Button
                type="submit"
                variant="primary"
                disabled={!manualUid.trim()}
                loading={isPairing}
              >
                Link
              </Button>
            )}
          </form>
        </FormGroup>
      )}

      {activeTab === "scan" && (
        <FormGroup error={error || writeWarning || undefined}>
          <p className={styles.instructions}>
            Hold an NFC tag against the back of your phone. The tag UID will be read and the
            listen URL will be written to the tag.
          </p>
          <Button
            variant="primary"
            iconLeft={<Scan size={16} />}
            onClick={handleScan}
            disabled={isPairing}
            loading={scanning}
          >
            {scanning ? "Scanning…" : "Start scan"}
          </Button>
        </FormGroup>
      )}
    </div>
  );
}
