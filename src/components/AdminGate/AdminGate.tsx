import { useState, type FormEvent, type ReactNode } from "react";
import { useAdminAuth } from "../../hooks/useAdminAuth";
import { Button, Card, FormGroup, Input, Label } from "manhart-ui";
import styles from "./AdminGate.module.css";

interface AdminGateProps {
  children: ReactNode;
}

export function AdminGate({ children }: AdminGateProps) {
  const { isAdmin, isLoading, sendMagicLink } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);

  if (isLoading) return null;

  if (isAdmin) {
    return <>{children}</>;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSending(true);
    setError("");
    try {
      await sendMagicLink(email);
      setSent(true);
    } catch {
      setError("Couldn't send a sign-in link to that email");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className={styles.container}>
      <Card className={styles.box}>
        <h2>Admin access</h2>
        {sent ? (
          <p className={styles.subtitle}>Check {email} for a sign-in link.</p>
        ) : (
          <>
            <p className={styles.subtitle}>We'll email you a sign-in link</p>
            <form onSubmit={handleSubmit} className={styles.form}>
              <FormGroup error={error || undefined}>
                <Label htmlFor="admin-email">Email</Label>
                <Input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  invalid={!!error}
                  required
                  autoFocus
                />
              </FormGroup>
              <Button type="submit" variant="primary" loading={isSending}>
                Send link
              </Button>
            </form>
          </>
        )}
      </Card>
    </div>
  );
}
