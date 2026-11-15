import { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { db } from "../../firebase";
import "./MonthlySummary.css";
import type { ExpenseCategory, ExpenseMember } from "../Expense/AddExpenseForm";

type MonthlySummaryProps = {
  householdId: string;
  categories: ExpenseCategory[];
  members: ExpenseMember[];
};

type BreakdownRow = {
  id: string;
  amountPaise: number;
};

function currentMonth(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
}

function formatRupees(amountPaise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(amountPaise / 100);
}

export default function MonthlySummary({
  householdId,
  categories,
  members,
}: MonthlySummaryProps) {
  const [month, setMonth] = useState(currentMonth);
  const [totalPaise, setTotalPaise] = useState(0);
  const [expenseCount, setExpenseCount] = useState(0);
  const [payerTotals, setPayerTotals] = useState<BreakdownRow[]>([]);
  const [categoryTotals, setCategoryTotals] = useState<BreakdownRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const [year, monthNumber] = month.split("-").map(Number);
    const startDate = `${month}-01`;
    const nextMonth = new Date(year, monthNumber, 1);
    const endDate = `${nextMonth.getFullYear()}-${String(
      nextMonth.getMonth() + 1,
    ).padStart(2, "0")}-01`;

    const expensesQuery = query(
      collection(db, "households", householdId, "expenses"),
      where("expenseDate", ">=", startDate),
      where("expenseDate", "<", endDate),
      orderBy("expenseDate", "desc"),
    );

    setLoading(true);
    setError("");

    return onSnapshot(
      expensesQuery,
      (snapshot) => {
        const payers = new Map<string, number>();
        const categoriesById = new Map<string, number>();
        let total = 0;

        for (const expenseDoc of snapshot.docs) {
          const expense = expenseDoc.data();
          const amountPaise = Number(expense.amountPaise);
          const payerUid = String(expense.payerUid);
          const categoryId = String(expense.categoryId);

          total += amountPaise;
          payers.set(payerUid, (payers.get(payerUid) ?? 0) + amountPaise);
          categoriesById.set(
            categoryId,
            (categoriesById.get(categoryId) ?? 0) + amountPaise,
          );
        }

        setTotalPaise(total);
        setExpenseCount(snapshot.size);
        setPayerTotals(
          Array.from(payers, ([id, amountPaise]) => ({ id, amountPaise })).sort(
            (a, b) => b.amountPaise - a.amountPaise,
          ),
        );
        setCategoryTotals(
          Array.from(categoriesById, ([id, amountPaise]) => ({
            id,
            amountPaise,
          })).sort((a, b) => b.amountPaise - a.amountPaise),
        );
        setLoading(false);
      },
      (snapshotError) => {
        setError(snapshotError.message);
        setLoading(false);
      },
    );
  }, [householdId, month]);

  function memberName(uid: string): string {
    return (
      members.find((member) => member.uid === uid)?.displayName ?? "Member"
    );
  }

  function categoryName(categoryId: string): string {
    return (
      categories.find((category) => category.id === categoryId)?.name ??
      "Category"
    );
  }

  return (
    <section className="monthly-summary">
      <div className="summary-heading">
        <div>
          <p className="eyebrow">REPORT</p>
          <h2>Monthly summary</h2>
        </div>
        <label className="summary-month">
          Month
          <input
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          />
        </label>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p className="summary-empty">Loading this month’s expenses…</p>
      ) : (
        <>
          <div className="summary-total">
            <span>Total spending</span>
            <strong>{formatRupees(totalPaise)}</strong>
            <span className="summary-count">
              {expenseCount} {expenseCount === 1 ? "expense" : "expenses"}
            </span>
          </div>

          {expenseCount === 0 ? (
            <p className="summary-empty">
              No expenses recorded for this month.
            </p>
          ) : (
            <div className="summary-breakdowns">
              <div>
                <h3>Paid by</h3>
                <ul>
                  {payerTotals.map((row) => (
                    <li key={row.id}>
                      <span>{memberName(row.id)}</span>
                      <strong>{formatRupees(row.amountPaise)}</strong>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3>By category</h3>
                <ul>
                  {categoryTotals.map((row) => (
                    <li key={row.id}>
                      <span>{categoryName(row.id)}</span>
                      <strong>{formatRupees(row.amountPaise)}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
