import {
  addDoc,
  collection,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";

const defaultCategories = [
  { id: "groceries", name: "Groceries" },
  { id: "bills", name: "Bills" },
  { id: "transport", name: "Transport" },
  { id: "dining", name: "Dining" },
  { id: "household", name: "Household" },
  { id: "misc", name: "Miscellaneous"}
];

export async function addMissingDefaultCategories(
  householdId: string,
  userId: string,
): Promise<number> {
  const categoriesRef = collection(
    db,
    "households",
    householdId,
    "categories",
  );
  const existingSnapshot = await getDocs(categoriesRef);
  const existingIds = new Set(existingSnapshot.docs.map((category) => category.id));
  const missingCategories = defaultCategories.filter(
    (category) => !existingIds.has(category.id),
  );

  if (missingCategories.length === 0) {
    return 0;
  }

  const batch = writeBatch(db);

  for (const category of missingCategories) {
    batch.set(doc(categoriesRef, category.id), {
      name: category.name,
      isActive: true,
      createdByUid: userId,
      createdAt: serverTimestamp(),
    });
  }

  await batch.commit();
  return missingCategories.length;
}

export async function addCustomCategory(
  householdId: string,
  userId: string,
  rawName: string,
): Promise<void> {
  const name = rawName.trim();

  if (!name || name.length > 40) {
    throw new Error("Category names must be between 1 and 40 characters.");
  }

  const categoriesRef = collection(
    db,
    "households",
    householdId,
    "categories",
  );
  const existingSnapshot = await getDocs(categoriesRef);
  const alreadyExists = existingSnapshot.docs.some(
    (categoryDoc) =>
      String(categoryDoc.data().name).toLowerCase() === name.toLowerCase() &&
      categoryDoc.data().isActive === true,
  );

  if (alreadyExists) {
    throw new Error("An active category with that name already exists.");
  }

  await addDoc(categoriesRef, {
    name,
    isActive: true,
    createdByUid: userId,
    createdAt: serverTimestamp(),
  });
}

export async function renameCategory(
  householdId: string,
  categoryId: string,
  rawName: string,
): Promise<void> {
  const name = rawName.trim();

  if (!name || name.length > 40) {
    throw new Error("Category names must be between 1 and 40 characters.");
  }

  const categoriesRef = collection(
    db,
    "households",
    householdId,
    "categories",
  );
  const existingSnapshot = await getDocs(categoriesRef);
  const duplicate = existingSnapshot.docs.some(
    (categoryDoc) =>
      categoryDoc.id !== categoryId &&
      categoryDoc.data().isActive === true &&
      String(categoryDoc.data().name).toLowerCase() === name.toLowerCase(),
  );

  if (duplicate) {
    throw new Error("An active category with that name already exists.");
  }

  await updateDoc(
    doc(db, "households", householdId, "categories", categoryId),
    { name },
  );
}

export async function archiveCategory(
  householdId: string,
  categoryId: string,
): Promise<void> {
  await updateDoc(
    doc(db, "households", householdId, "categories", categoryId),
    { isActive: false },
  );
}