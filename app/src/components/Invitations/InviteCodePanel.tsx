import { useState } from "react";
import { createJoinCode } from "../../services/invitations";
import "./InviteCodePanel.css";

type InviteCodePanelProps = {
  householdId: string;
  adminUid: string;
};

export default function InviteCodePanel({
  householdId,
  adminUid,
}: InviteCodePanelProps) {
  const [code, setCode] = useState("");
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function handleGenerateCode() {
    setError("");
    setCopied(false);
    setBusy(true);

    try {
      const invite = await createJoinCode(householdId, adminUid);
      setCode(invite.code.toUpperCase());
      setExpiresAt(invite.expiresAt);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create an invite code.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setError("");
    } catch {
      setError(
        "Could not copy automatically. Select and copy the code instead.",
      );
    }
  }

  return (
    <section className="invite-panel">
      <div className="invite-heading">
        <div>
          <p className="eyebrow">HOUSEHOLD</p>
          <h2>Invite a member</h2>
        </div>
      </div>

      <p className="invite-description">
        Generate a one-time code and share it with your wife. She’ll sign in
        with her own account and enter the code to join.
      </p>

      {!code && (
        <button
          className="primary-button"
          type="button"
          onClick={() => void handleGenerateCode()}
          disabled={busy}
        >
          {busy ? "Generating code…" : "Generate join code"}
        </button>
      )}

      {code && (
        <div className="invite-code-box">
          <span className="invite-code-label">One-time join code</span>
          <code className="invite-code">{code}</code>
          <button
            className="secondary-button"
            type="button"
            onClick={() => void handleCopyCode()}
          >
            {copied ? "Copied" : "Copy code"}
          </button>
          {expiresAt && (
            <p className="invite-expiry">
              Expires {expiresAt.toLocaleString()}
            </p>
          )}
        </div>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
