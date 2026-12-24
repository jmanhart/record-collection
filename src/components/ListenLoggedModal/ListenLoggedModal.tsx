import { useState, type CSSProperties } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button, Modal } from "manhart-ui";
import { useRecords } from "../../hooks/useRecords";
import { getListenCount } from "../../services/supabase";
import styles from "./ListenLoggedModal.module.css";

/** Router state ListenRedirect hands over after an NFC tap logs a listen. */
export interface LoggedListenState {
  loggedListen: { releaseId: number; loggedAt: string };
}

function isLoggedListenState(state: unknown): state is LoggedListenState {
  return typeof state === "object" && state !== null && "loggedListen" in state;
}

const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/**
 * "Listen logged" celebration shown on the timeline after an NFC tap. Driven by
 * router state so it shows once: dismissing clears the state, so back/forward
 * and reloads don't bring it back.
 */
export function ListenLoggedModal() {
  const location = useLocation();
  const navigate = useNavigate();
  const logged = isLoggedListenState(location.state) ? location.state.loggedListen : null;

  const { records } = useRecords();
  const record = logged ? records.find((r) => r.id === logged.releaseId) : undefined;
  const { data: listenCount } = useQuery({
    queryKey: ["listen-count", logged?.releaseId],
    queryFn: () => getListenCount(logged!.releaseId),
    enabled: logged !== null,
  });
  const [imageFailed, setImageFailed] = useState(false);

  const dismiss = () =>
    navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null });

  // Wait for the record so the modal opens complete instead of popping in empty.
  const open = logged !== null && record !== undefined;
  const glow = record?.dominant_color
    ? ({ "--glow": record.dominant_color } as CSSProperties)
    : undefined;

  return (
    <Modal
      open={open}
      onClose={dismiss}
      title="Listen logged"
      size="sm"
      footer={
        <Button variant="primary" className={styles.awesome} onClick={dismiss}>
          Awesome
        </Button>
      }
    >
      {record && logged && (
        <div className={styles.body} style={glow}>
          <div className={styles.cover}>
            {record.supabase_image_url && !imageFailed ? (
              <img
                src={record.supabase_image_url}
                alt=""
                className={styles.image}
                onError={() => setImageFailed(true)}
              />
            ) : (
              <div className={styles.placeholder} aria-hidden="true" />
            )}
          </div>
          <div className={styles.title}>{record.title}</div>
          <div className={styles.artist}>{record.artist}</div>
          <dl className={styles.facts}>
            <div>
              <dt>Listens</dt>
              <dd>{listenCount ?? "—"}</dd>
            </div>
            <div>
              <dt>Started</dt>
              <dd>{timeFormat.format(new Date(logged.loggedAt))}</dd>
            </div>
          </dl>
        </div>
      )}
    </Modal>
  );
}
