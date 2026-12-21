import { useState } from "react";
import { Check } from "lucide-react";
import { Button, Modal } from "manhart-ui";
import type { NfcTag } from "../../services/supabase";
import { NfcLinkPanel } from "./NfcLinkPanel";

interface NfcPairingDialogProps {
  releaseId: number;
  existingTag?: NfcTag;
}

/** Button + Modal around NfcLinkPanel (admin drawer, record page). The Modal
 *  unmounts its body when closed, so each open starts with a fresh panel. */
export function NfcPairingDialog({ releaseId, existingTag }: NfcPairingDialogProps) {
  const [open, setOpen] = useState(false);
  const isPaired = !!existingTag;

  return (
    <>
      <Button
        variant="secondary"
        iconLeft={isPaired ? <Check size={16} /> : undefined}
        onClick={() => setOpen(true)}
      >
        {isPaired ? "NFC linked" : "Link NFC"}
      </Button>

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
