import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { logNfcListen } from "../../services/supabase";
import { useRecords } from "../../hooks/useRecords";
import { slugify } from "../../utils/slugify";

export function ListenRedirect() {
  const { uid } = useParams();
  const navigate = useNavigate();
  const { records, isLoading: isLoadingRecords } = useRecords();
  const [releaseId, setReleaseId] = useState<number | null>(null);
  const [error, setError] = useState("");

  // Log the listen once per uid; the server resolves the tag.
  useEffect(() => {
    if (!uid) return;
    logNfcListen(uid)
      .then((id) => (id === null ? setError("Unknown NFC tag.") : setReleaseId(id)))
      .catch((err) => {
        console.error(err);
        setError("Couldn't log this listen.");
      });
  }, [uid]);

  useEffect(() => {
    if (releaseId === null || isLoadingRecords) return;
    const record = records.find((r) => r.id === releaseId);
    if (record) {
      navigate(`/${slugify(record.artist)}/${slugify(record.title)}`, { replace: true });
    } else {
      setError("Record not found.");
    }
  }, [releaseId, records, isLoadingRecords, navigate]);

  if (error) {
    return <div style={{ padding: "2rem", textAlign: "center" }}>{error}</div>;
  }

  return <div style={{ padding: "2rem", textAlign: "center" }}>Logging listen...</div>;
}
