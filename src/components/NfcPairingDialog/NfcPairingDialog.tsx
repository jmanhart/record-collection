import { useState } from "react";
import { Check } from "lucide-react";
import { Button, Modal, Pill } from "manhart-ui";
import type { NfcTag } from "../../services/supabase";
import { NfcLinkPanel } from "./NfcLinkPanel";

interface NfcPairingDialogProps {
  releaseId: number;
  existingTag?: NfcTag;
  /** "badge": a status Pill (as on mobile Quick add) instead of a button; still opens the modal. */
  trigger?: "button" | "badge";
}

/** Button + Modal around NfcLinkPanel (admin drawer, record page). The Modal
 *  unmounts its body when closed, so each open starts with a fresh panel. */
export function NfcPairingDialog({ releaseId, existingTag, trigger = "button" }: NfcPairingDialogProps) {
  const [open, setOpen] = useState(false);
  const isPaired = !!existingTag;

  return (
    <>
      {trigger === "badge" ? (
        <Pill
          as="button"
          size="small"
          tone={isPaired ? "success" : "warning"}
          icon={isPaired ? <Check size={12} aria-hidden /> : undefined}
          onClick={() => setOpen(true)}
        >
          {isPaired ? "NFC linked" : "No NFC"}
        </Pill>
      ) : (
        <Button
          variant="secondary"
          iconLeft={isPaired ? <Check size={16} /> : undefined}
          onClick={() => setOpen(true)}
        >
          {isPaired ? "NFC linked" : "Link NFC"}
        </Button>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={isPaired ? "NFC tag linked" : "Link NFC tag"}
        size="md"
      >
        <NfcLinkPanel releaseId={releaseId} existingTag={existingTag} />
      </Modal>
    </>
  );
}
