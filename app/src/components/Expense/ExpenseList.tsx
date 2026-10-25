import { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { db } from "../../firebase";
import type { ExpenseRecord } from "../../services/expenses";
import type { ExpenseCategory, ExpenseMember } from "./AddExpenseForm";
import "./ExpenseList.css";

type ExpenseListProps = {
  householdId: string;
  currentUserUid: string;
  categories: ExpenseCategory[];
  members: ExpenseMember[];
  onEdit: (expense: ExpenseRecord) => void;
  onDelete: (expenseId: string) => Promise<void>;
};

function currentMonth(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
}

function formatDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function formatAmount(amountPaise: number): string {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountPaise / 100);
}

export default function ExpenseList({
  householdId,
  currentUserUid,
  categories,
  members,
  onEdit,
  onDelete,
}: ExpenseListProps) {
  const [month, setMonth] = useState(currentMonth);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [payerFilter, setPayerFilter] = useState("all");
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const [year, monthNumber] = month.split("-").map(Number);
    const startDate = `${month}-01`;
    const nextMonth = new Date(year, monthNumber, 1);
    const endDate = `${nextMonth.getFullYear()}-${String(
      nextMonth.getMonth() + 1,
    ).padStart(2, "0")}-01`;

    setLoading(true);
    setError("");

    const expensesQuery = query(
      collection(db, "households", householdId, "expenses"),
      where("expenseDate", ">=", startDate),
      where("expenseDate", "<", endDate),
      orderBy("expenseDate", "desc"),
    );

    return onSnapshot(
      expensesQuery,
      (snapshot) => {
        setExpenses(
          snapshot.docs.map((expenseDoc) => {
            const data = expenseDoc.data();
            return {
              id: expenseDoc.id,
              description: String(data.description ?? ""),
              amountPaise: Number(data.amountPaise ?? 0),
              expenseDate: String(data.expenseDate ?? ""),
              categoryId: String(data.categoryId ?? ""),
              payerUid: String(data.payerUid ?? ""),
              createdByUid: String(data.createdByUid ?? ""),
            };
          }),
        );
        setLoading(false);
      },
      (listenError) => {
        setError(listenError.message);
        setLoading(false);
      },
    );
  }, [householdId, month]);

  const visibleExpenses = expenses.filter(
    (expense) =>
      (categoryFilter === "all" || expense.categoryId === categoryFilter) &&
      (payerFilter === "all" || expense.payerUid === payerFilter),
  );

  async function handleDelete(expense: ExpenseRecord) {
    const confirmed = window.confirm(
      `Permanently delete “${expense.description}”?`,
    );
    if (!confirmed) return;

    setError("");
    setDeletingId(expense.id);

    try {
      await onDelete(expense.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete the expense.",
      );
    } finally {
      setDeletingId("");
    }
  }

  return (
    <section className="expenses-section">
      <div className="expenses-heading">
        <h2>Expenses</h2>
        {!loading && <span>{visibleExpenses.length} shown</span>}
      </div>

      <div className="expense-filters">
        <label className="expense-filter">
          Month
          <input
            type="month"
            value={month}
            onChange={(event) => {
              if (event.target.value) setMonth(event.target.value);
            }}
            required
          />
        </label>

        <label className="expense-filter">
          Category
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="all">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
                {category.isActive ? "" : " (archived)"}
              </option>
            ))}
          </select>
        </label>

        <label className="expense-filter">
          Paid by
          <select
            value={payerFilter}
            onChange={(event) => setPayerFilter(event.target.value)}
          >
            <option value="all">Everyone</option>
            {members.map((member) => (
              <option key={member.uid} value={member.uid}>
                {member.displayName}
                {member.active ? "" : " (inactive)"}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading && <p className="category-empty">Loading expenses…</p>}

      {!loading && expenses.length === 0 && (
        <p className="category-empty">No expenses recorded for this month.</p>
      )}

      {!loading && expenses.length > 0 && visibleExpenses.length === 0 && (
        <p className="category-empty">No expenses match these filters.</p>
      )}

      {!loading && visibleExpenses.length > 0 && (
        <ul className="expense-list">
          {visibleExpenses.map((expense) => {
            const category =
              categories.find((item) => item.id === expense.categoryId)?.name ??
              "Category unavailable";
            const payer =
              members.find((item) => item.uid === expense.payerUid)
                ?.displayName ?? "Former member";
            const canManage = expense.createdByUid === currentUserUid;

            return (
              <li className="expense-row" key={expense.id}>
                <div className="expense-topline">
                  <div className="expense-description">
                    {expense.description}
                  </div>
                  <div className="expense-amount">
                    ₹{formatAmount(expense.amountPaise)}
                  </div>
                </div>

                <div className="expense-details">
                  {category} · {formatDate(expense.expenseDate)} · Paid by{" "}
                  {payer}
                </div>

                {canManage && (
                  <div className="expense-actions">
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => onEdit(expense)}
                    >
                      Edit
                    </button>
                    <button
                      className="text-button delete-button"
                      type="button"
                      disabled={deletingId === expense.id}
                      onClick={() => void handleDelete(expense)}
                    >
                      {deletingId === expense.id ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
