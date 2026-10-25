import { doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

export async function deactivateHouseholdMember(
  householdId: string,
  memberUid: string,
): Promise<void> {
  await updateDoc(
    doc(db, "households", householdId, "members", memberUid),
    { active: false },
  );
}