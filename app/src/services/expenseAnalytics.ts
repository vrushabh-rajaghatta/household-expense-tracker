import type { ExpenseRecord } from "./expenses";

export type ExpenseBreakdown = {
  id: string;
  amountPaise: number;
};

export type ExpenseSummary = {
  totalPaise: number;
  expenseCount: number;
  payerTotals: ExpenseBreakdown[];
  categoryTotals: ExpenseBreakdown[];
};

export function summarizeExpenses(expenses: ExpenseRecord[]): ExpenseSummary {
  const payers = new Map<string, number>();
  const categories = new Map<string, number>();
  let totalPaise = 0;

  for (const expense of expenses) {
    totalPaise += expense.amountPaise;
    payers.set(
      expense.payerUid,
      (payers.get(expense.payerUid) ?? 0) + expense.amountPaise,
    );
    categories.set(
      expense.categoryId,
      (categories.get(expense.categoryId) ?? 0) + expense.amountPaise,
    );
  }

  const sortByAmount = (first: ExpenseBreakdown, second: ExpenseBreakdown) =>
    second.amountPaise - first.amountPaise;

  return {
    totalPaise,
    expenseCount: expenses.length,
    payerTotals: Array.from(payers, ([id, amountPaise]) => ({
      id,
      amountPaise,
    })).sort(sortByAmount),
    categoryTotals: Array.from(categories, ([id, amountPaise]) => ({
      id,
      amountPaise,
    })).sort(sortByAmount),
  };
}
