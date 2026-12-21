import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, FormGroup, Input, Label, Modal } from "manhart-ui";
import { logListen } from "../../services/supabase";
import styles from "./LogListenDialog.module.css";

interface LogListenDialogProps {
  releaseId: number;
  title: string;
  artist: string;
  /** Extra class for the trigger button (e.g. full width in a footer). */
  triggerClassName?: string;
}

// datetime-local wants "YYYY-MM-DDTHH:MM" in local time; minute precision
function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function LogListenDialog({ releaseId, title, artist, triggerClassName }: LogListenDialogProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [logging, setLogging] = useState(false);
  const [when, setWhen] = useState("");

  const whenIsValid = when !== "" && !Number.isNaN(new Date(when).getTime());

  const handleOpen = () => {
    // Prefill with the moment the dialog opens, fresh on every open
    setWhen(toDateTimeLocalValue(new Date()));
    setOpen(true);
  };

  const handleConfirm = async () => {
    if (!whenIsValid) return;
    setLogging(true);
    try {
      await logListen(releaseId, "manual", new Date(when).toISOString());
      await queryClient.invalidateQueries({ queryKey: ["listen-count", releaseId] });
      await queryClient.invalidateQueries({ queryKey: ["listens"] });
      setOpen(false);
    } catch (e) {
      console.error("Failed to log listen:", e);
    } finally {
      setLogging(false);
    }
  };

  return (
    <>
      <Button variant="secondary" onClick={handleOpen} className={triggerClassName}>
        Log listen
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Log a listen"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleConfirm}
              disabled={!whenIsValid}
              loading={logging}
            >
              Confirm
            </Button>
          </>
        }
      >
        <p className={styles.description}>
          Log a listen for <strong>{title}</strong> by <strong>{artist}</strong>
        </p>
        <FormGroup>
          <Label htmlFor="log-listen-when">When</Label>
          <Input
            id="log-listen-when"
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            data-autofocus
          />
        </FormGroup>
      </Modal>
    </>
  );
}
