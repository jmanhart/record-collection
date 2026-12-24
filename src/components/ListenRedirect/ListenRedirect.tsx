import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { logNfcListen } from "../../services/supabase";
import type { LoggedListenState } from "../ListenLoggedModal/ListenLoggedModal";

export function ListenRedirect() {
  const { uid } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  // StrictMode re-runs effects in dev; a ref survives that, so one tap logs one listen.
  const loggedUid = useRef<string | null>(null);

  // Log the listen once per uid (the server resolves the tag), then land on the
  // timeline, which shows the "Listen logged" modal from the router state.
  useEffect(() => {
    if (!uid || loggedUid.current === uid) return;
    loggedUid.current = uid;
    const loggedAt = new Date().toISOString();
    logNfcListen(uid)
      .then(async (releaseId) => {
        if (releaseId === null) {
          setError("Unknown NFC tag.");
          return;
        }
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["listens"] }),
          queryClient.invalidateQueries({ queryKey: ["listen-count", releaseId] }),
        ]);
        const state: LoggedListenState = { loggedListen: { releaseId, loggedAt } };
        navigate("/?view=timeline", { replace: true, state });
      })
      .catch((err) => {
        console.error(err);
        setError("Couldn't log this listen.");
      });
  }, [uid, navigate, queryClient]);

  if (error) {
    return <div style={{ padding: "2rem", textAlign: "center" }}>{error}</div>;
  }

  return <div style={{ padding: "2rem", textAlign: "center" }}>Logging listen...</div>;
}
