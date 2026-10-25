import type { User } from "firebase/auth";
import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "../firebase";

function makeRawCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashCode(code: string): Promise<string> {
  const normalizedCode = code.trim().toLowerCase();
  const input = new TextEncoder().encode(normalizedCode);
  const digest = await crypto.subtle.digest("SHA-256", input);

  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function createJoinCode(
  householdId: string,
  adminUid: string,
): Promise<{ code: string; expiresAt: Date }> {
  const code = makeRawCode();
  const codeHash = await hashCode(code);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await setDoc(doc(db, "joinCodes", codeHash), {
    householdId,
    createdByUid: adminUid,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromDate(expiresAt),
    redeemedByUid: null,
    redeemedAt: null,
  });

  return { code, expiresAt };
}

export async function joinHouseholdWithCode(
  user: User,
  rawCode: string,
): Promise<string> {
  if (!user.email) {
    throw new Error("Your account needs an email address.");
  }

  if (!/^[a-f0-9]{24}$/i.test(rawCode.trim())) {
    throw new Error("Enter the 24-character invite code.");
  }

  const codeHash = await hashCode(rawCode);
  const codeRef = doc(db, "joinCodes", codeHash);
  const userRef = doc(db, "users", user.uid);
  const memberName =
    user.displayName?.trim() || user.email.split("@")[0];

  return runTransaction(db, async (transaction) => {
    const [codeSnapshot, profileSnapshot] = await Promise.all([
      transaction.get(codeRef),
      transaction.get(userRef),
    ]);

    if (!codeSnapshot.exists()) {
      throw new Error("That invite code is invalid, expired, or already used.");
    }

    if (profileSnapshot.exists()) {
      throw new Error("This account is already connected to a household.");
    }

    const codeData = codeSnapshot.data();
    const householdId = codeData.householdId;

    if (
      typeof householdId !== "string" ||
      codeData.redeemedByUid !== null ||
      !(codeData.expiresAt instanceof Timestamp) ||
      codeData.expiresAt.toMillis() <= Date.now()
    ) {
      throw new Error("That invite code is invalid, expired, or already used.");
    }

    const memberRef = doc(
      collection(db, "households", householdId, "members"),
      user.uid,
    );

    transaction.update(codeRef, {
      redeemedByUid: user.uid,
      redeemedAt: serverTimestamp(),
    });

    transaction.set(memberRef, {
      role: "member",
      email: user.email,
      displayName: memberName,
      active: true,
      joinedAt: serverTimestamp(),
      joinCodeHash: codeHash,
    });

    transaction.set(userRef, {
      displayName: memberName,
      email: user.email,
      householdId,
      createdAt: serverTimestamp(),
    });

    return householdId;
  });
}
