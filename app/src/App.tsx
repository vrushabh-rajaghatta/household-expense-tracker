import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import "./App.css";
import AuthScreen from "./components/Auth/AuthScreen";
import HouseholdSetup from "./components/Household/HouseholdSetup";
import HouseholdHome from "./components/Household/HouseholdHome";

type SetupState = "loading" | "needs-household" | "ready" | "error";

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [setupState, setSetupState] = useState<SetupState>("loading");
  const [setupError, setSetupError] = useState("");
  const [householdId, setHouseholdId] = useState("");
  const [householdName, setHouseholdName] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    if (!user) return;

    const signedInUser = user;
    let ignoreResult = false;

    async function loadHousehold() {
      setSetupState("loading");
      setSetupError("");

      try {
        const profileSnapshot = await getDoc(
          doc(db, "users", signedInUser.uid),
        );
        if (ignoreResult) return;

        if (!profileSnapshot.exists()) {
          setSetupState("needs-household");
          return;
        }

        const id = profileSnapshot.data().householdId;
        if (typeof id !== "string") {
          throw new Error("Your profile is missing its household.");
        }

        const householdSnapshot = await getDoc(doc(db, "households", id));
        if (ignoreResult) return;

        if (!householdSnapshot.exists()) {
          throw new Error("Your household could not be found.");
        }

        setHouseholdId(id);
        setHouseholdName(String(householdSnapshot.data().name));
        setSetupState("ready");
      } catch (err) {
        if (ignoreResult) return;
        setSetupError(
          err instanceof Error ? err.message : "Could not load your household.",
        );
        setSetupState("error");
      }
    }

    void loadHousehold();

    return () => {
      ignoreResult = true;
    };
  }, [user, retryCount]);

  if (!authReady) {
    return (
      <main className="screen">
        <p>Connecting to your account…</p>
      </main>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (setupState === "loading") {
    return (
      <main className="screen">
        <p>Loading your household…</p>
      </main>
    );
  }

  if (setupState === "needs-household") {
    return (
      <HouseholdSetup
        user={user}
        onCreated={() => setRetryCount((count) => count + 1)}
        onSignOut={() => void signOut(auth)}
      />
    );
  }

  if (setupState === "error") {
    return (
      <main className="screen">
        <section className="card">
          <p className="eyebrow">HOUSEHOLD EXPENSES</p>
          <h1>Could not load your household</h1>
          <p className="error" role="alert">
            {setupError}
          </p>
          <button
            className="primary-button"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>
          <button
            className="secondary-button"
            onClick={() => void signOut(auth)}
          >
            Sign out
          </button>
        </section>
      </main>
    );
  }

  return (
    <HouseholdHome
      householdId={householdId}
      householdName={householdName}
      userId={user.uid}
      onSignOut={() => void signOut(auth)}
    />
  );
}

export default App;
