import type { User } from "firebase/auth";
import {
  collection,
  doc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";

export async function createHousehold(
  user: User,
  householdName: string,
): Promise<{ id: string; name: string }> {
  const name = householdName.trim();

  if (!user.email) {
    throw new Error("Your account needs an email address.");
  }

  if (!name || name.length > 80) {
    throw new Error("Enter a household name with 1 to 80 characters.");
  }

  const householdRef = doc(collection(db, "households"));
  const memberRef = doc(
    collection(householdRef, "members"),
    user.uid,
  );
  const profileRef = doc(db, "users", user.uid);
  const displayName =
    user.displayName?.trim() || user.email.split("@")[0];

  const batch = writeBatch(db);

  batch.set(householdRef, {
    name,
    adminUid: user.uid,
    createdAt: serverTimestamp(),
  });

  batch.set(memberRef, {
    role: "admin",
    email: user.email,
    displayName,
    active: true,
    joinedAt: serverTimestamp(),
    joinCodeHash: "",
  });

  batch.set(profileRef, {
    displayName,
    email: user.email,
    householdId: householdRef.id,
    createdAt: serverTimestamp(),
  });

  await batch.commit();

  return { id: householdRef.id, name };
}
