import { useState, type FormEvent } from "react";
import type { User } from "firebase/auth";
import { createHousehold } from "../../services/households";
import { joinHouseholdWithCode } from "../../services/invitations";
import "./HouseholdSetup.css";

type HouseholdSetupProps = {
  user: User;
  onCreated: (name: string) => void;
  onSignOut: () => void;
};

export default function HouseholdSetup({
  user,
  onCreated,
  onSignOut,
}: HouseholdSetupProps) {
  const [mode, setMode] = useState<"create" | "join">("create");
  const [householdName, setHouseholdName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const household = await createHousehold(user, householdName);
      onCreated(household.name);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create the household.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      await joinHouseholdWithCode(user, joinCode);
      onCreated("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not join the household.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="screen">
      <section className="card">
        <div className="brand-mark">₹</div>
        <p className="eyebrow">HOUSEHOLD SETUP</p>

        <div className="setup-mode-switch">
          <button
            className={
              mode === "create" ? "primary-button" : "secondary-button"
            }
            type="button"
            onClick={() => {
              setMode("create");
              setError("");
            }}
          >
            Create household
          </button>
          <button
            className={mode === "join" ? "primary-button" : "secondary-button"}
            type="button"
            onClick={() => {
              setMode("join");
              setError("");
            }}
          >
            Join with code
          </button>
        </div>

        {mode === "create" ? (
          <>
            <h1>Create your household</h1>
            <p className="intro">
              You’ll be its admin. You can invite household members after setup.
            </p>

            <form onSubmit={handleCreate}>
              <label>
                Household name
                <input
                  autoFocus
                  maxLength={80}
                  placeholder="For example, Our Home"
                  value={householdName}
                  onChange={(event) => setHouseholdName(event.target.value)}
                  required
                />
              </label>

              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}

              <button className="primary-button" type="submit" disabled={busy}>
                {busy ? "Creating household…" : "Create household"}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1>Join a household</h1>
            <p className="intro">
              Enter the one-time invite code shared by your household admin.
            </p>

            <form onSubmit={handleJoin}>
              <label>
                Invite code
                <input
                  autoCapitalize="characters"
                  autoFocus
                  maxLength={24}
                  placeholder="24-character code"
                  value={joinCode}
                  onChange={(event) => setJoinCode(event.target.value)}
                  required
                />
              </label>

              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}

              <button className="primary-button" type="submit" disabled={busy}>
                {busy ? "Joining household…" : "Join household"}
              </button>
            </form>
          </>
        )}

        <p className="setup-user-email">{user.email}</p>
        <button className="secondary-button" type="button" onClick={onSignOut}>
          Sign out
        </button>
      </section>
    </main>
  );
}
