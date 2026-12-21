import { useState } from "react";
import { Check, Scan } from "lucide-react";
import { Button, CopyField, FormGroup, Input, Label, Modal, Tabs } from "manhart-ui";
import { useNfcTags } from "../../hooks/useNfcTags";
import { normalizeNfcUid, isValidNfcUid, isWebNfcSupported, buildListenUrl } from "../../utils/nfc";
import type { NfcTag } from "../../services/supabase";
import styles from "./NfcPairingDialog.module.css";

interface NfcPairingDialogProps {
  releaseId: number;
  existingTag?: NfcTag;
}

type Tab = "manual" | "scan";

export function NfcPairingDialog({ releaseId, existingTag }: NfcPairingDialogProps) {
  const { pairTag, unpairTag, isPairing, isUnpairing } = useNfcTags();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("manual");
  const [manualUid, setManualUid] = useState("");
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);
  const [writeWarning, setWriteWarning] = useState("");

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
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes("unique") || msg.includes("duplicate")) {
        setError("This tag is already linked to another record.");
      } else {
        setError(msg);
      }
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
          const msg = e instanceof Error ? e.message : String(e);
          if (msg.includes("unique") || msg.includes("duplicate")) {
            setError("This tag is already linked to another record.");
          } else {
            setError(msg);
          }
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
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const handleOpen = () => {
    setError("");
    setWriteWarning("");
    setManualUid("");
    setScanning(false);
    setActiveTab("manual");
    setOpen(true);
  };

  return (
    <>
      <Button
        variant="secondary"
        iconLeft={isPaired ? <Check size={16} /> : undefined}
        onClick={handleOpen}
      >
        {isPaired ? "NFC linked" : "Link NFC"}
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={isPaired ? "NFC tag linked" : "Link NFC tag"}
        size="md"
        footer={
          isPaired ? (
            <Button variant="secondary" onClick={handleUnpair} loading={isUnpairing}>
              Unlink tag
            </Button>
          ) : undefined
        }
      >
        {isPaired ? (
          <div className={styles.section}>
            <FormGroup>
              <Label>Tag UID</Label>
              <span className={styles.tagUid}>{existingTag.nfc_uid}</span>
            </FormGroup>
            <FormGroup error={error || undefined}>
              <Label htmlFor="nfc-listen-url">Listen URL</Label>
              <CopyField id="nfc-listen-url" value={listenUrl} mono />
            </FormGroup>
          </div>
        ) : (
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
                <Label htmlFor="nfc-uid">Tag UID</Label>
                <div className={styles.inputGroup}>
                  <Input
                    id="nfc-uid"
                    value={manualUid}
                    onChange={(e) => {
                      setManualUid(e.target.value);
                      setError("");
                    }}
                    placeholder="04:01:DA:AE:47:02:89"
                    maxLength={23}
                    invalid={!!error}
                    data-autofocus
                  />
                  <Button
                    variant="primary"
                    onClick={handleManualPair}
                    disabled={!manualUid.trim()}
                    loading={isPairing}
                  >
                    Link
                  </Button>
                </div>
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
        )}
      </Modal>
    </>
  );
}
