import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../firebase";

export type NewExpense = {
  description: string;
  amountPaise: number;
  expenseDate: string;
  categoryId: string;
  payerUid: string;
};

export type ExpenseRecord = NewExpense & {
  id: string;
  createdByUid: string;
};

function validateExpense(expense: NewExpense): void {
  const description = expense.description.trim();

  if (!description || description.length > 200) {
    throw new Error("Enter a description with 1 to 200 characters.");
  }

  if (!Number.isSafeInteger(expense.amountPaise) || expense.amountPaise <= 0) {
    throw new Error("Enter an amount greater than zero.");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(expense.expenseDate)) {
    throw new Error("Enter a valid expense date.");
  }

  if (!expense.categoryId || !expense.payerUid) {
    throw new Error("Choose a category and payer.");
  }
}

function expenseDocument(householdId: string, expenseId: string) {
  return doc(db, "households", householdId, "expenses", expenseId);
}

export async function addExpense(
  householdId: string,
  enteredByUid: string,
  expense: NewExpense,
): Promise<string> {
  validateExpense(expense);

  const expenseRef = doc(
    collection(db, "households", householdId, "expenses"),
  );

  await setDoc(expenseRef, {
    description: expense.description.trim(),
    amountPaise: expense.amountPaise,
    expenseDate: expense.expenseDate,
    categoryId: expense.categoryId,
    payerUid: expense.payerUid,
    createdByUid: enteredByUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return expenseRef.id;
}

export async function updateExpense(
  householdId: string,
  expenseId: string,
  expense: NewExpense,
): Promise<void> {
  validateExpense(expense);

  await updateDoc(expenseDocument(householdId, expenseId), {
    description: expense.description.trim(),
    amountPaise: expense.amountPaise,
    expenseDate: expense.expenseDate,
    categoryId: expense.categoryId,
    payerUid: expense.payerUid,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteExpense(
  householdId: string,
  expenseId: string,
): Promise<void> {
  await deleteDoc(expenseDocument(householdId, expenseId));
}
