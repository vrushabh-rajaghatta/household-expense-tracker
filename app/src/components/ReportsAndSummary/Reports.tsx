import { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { db } from "../../firebase";
import "./Reports.css";
import type { ExpenseCategory, ExpenseMember } from "../Expense/AddExpenseForm";

type ReportsProps = {
  householdId: string;
  categories: ExpenseCategory[];
  members: ExpenseMember[];
};

type RangeOption = "today" | "week" | "month" | "custom";

type BreakdownRow = {
  id: string;
  amountPaise: number;
};

type TopSpend = {
  id: string;
  description: string;
  amountPaise: number;
  expenseDate: string;
  categoryId: string;
  payerUid: string;
};

const rangeOptions: { id: RangeOption; label: string }[] = [
  { id: "month", label: "This month" },
  { id: "week", label: "This week" },
  { id: "today", label: "Today" },
  { id: "custom", label: "Custom dates" },
];

function localDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addOneDay(dateString: string): string {
  const [year, month, day] = dateString.split("-").map(Number);
  const nextDay = new Date(year, month - 1, day + 1);
  return localDateString(nextDay);
}

function formatDate(dateString: string): string {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatRupees(amountPaise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(amountPaise / 100);
}

export default function Reports({
  householdId,
  categories,
  members,
}: ReportsProps) {
  const today = localDateString(new Date());
  const [range, setRange] = useState<RangeOption>("month");
  const [customStart, setCustomStart] = useState(today);
  const [customEnd, setCustomEnd] = useState(today);
  const [totalPaise, setTotalPaise] = useState(0);
  const [expenseCount, setExpenseCount] = useState(0);
  const [payerTotals, setPayerTotals] = useState<BreakdownRow[]>([]);
  const [categoryTotals, setCategoryTotals] = useState<BreakdownRow[]>([]);
  const [topSpends, setTopSpends] = useState<TopSpend[]>([]);
  const [topSpendCount, setTopSpendCount] = useState(5);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const todayDate = new Date();
  const monday = new Date(
    todayDate.getFullYear(),
    todayDate.getMonth(),
    todayDate.getDate(),
  );
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));

  const startDate =
    range === "today"
      ? today
      : range === "week"
        ? localDateString(monday)
        : range === "month"
          ? `${today.slice(0, 7)}-01`
          : customStart;

  const endDate = range === "custom" ? customEnd : today;
  const validDateRange =
    startDate !== "" && endDate !== "" && startDate <= endDate;

  useEffect(() => {
    if (!validDateRange) {
      setTotalPaise(0);
      setExpenseCount(0);
      setPayerTotals([]);
      setCategoryTotals([]);
      setTopSpends([]);
      setError("The start date must be on or before the end date.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const expensesQuery = query(
      collection(db, "households", householdId, "expenses"),
      where("expenseDate", ">=", startDate),
      where("expenseDate", "<", addOneDay(endDate)),
      orderBy("expenseDate", "desc"),
    );

    return onSnapshot(
      expensesQuery,
      (snapshot) => {
        const payers = new Map<string, number>();
        const categoriesById = new Map<string, number>();
        let total = 0;

        const expenseRows: TopSpend[] = snapshot.docs.map((expenseDoc) => {
          const expense = expenseDoc.data();

          return {
            id: expenseDoc.id,
            description: String(expense.description ?? ""),
            amountPaise: Number(expense.amountPaise ?? 0),
            expenseDate: String(expense.expenseDate ?? ""),
            categoryId: String(expense.categoryId ?? ""),
            payerUid: String(expense.payerUid ?? ""),
          };
        });

        for (const expense of expenseRows) {
          total += expense.amountPaise;
          payers.set(
            expense.payerUid,
            (payers.get(expense.payerUid) ?? 0) + expense.amountPaise,
          );
          categoriesById.set(
            expense.categoryId,
            (categoriesById.get(expense.categoryId) ?? 0) + expense.amountPaise,
          );
        }

        setTopSpends(
          [...expenseRows].sort((a, b) => b.amountPaise - a.amountPaise),
        );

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
  }, [householdId, startDate, endDate, validDateRange]);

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

  const periodLabel =
    range === "today"
      ? `Today · ${formatDate(today)}`
      : `${formatDate(startDate)} – ${formatDate(endDate)}`;

  return (
    <section className="reports-panel">
      <div className="reports-heading">
        <div>
          <p className="eyebrow">HOUSEHOLD SPENDING</p>
          <h2>Reports</h2>
        </div>
      </div>

      <div className="report-range-options" aria-label="Choose report period">
        {rangeOptions.map((option) => (
          <button
            className={
              range === option.id
                ? "report-range-option selected"
                : "report-range-option"
            }
            type="button"
            key={option.id}
            aria-pressed={range === option.id}
            onClick={() => setRange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {range === "custom" && (
        <div className="report-custom-dates">
          <label>
            From
            <input
              type="date"
              value={customStart}
              onChange={(event) => setCustomStart(event.target.value)}
              required
            />
          </label>
          <label>
            To
            <input
              type="date"
              value={customEnd}
              onChange={(event) => setCustomEnd(event.target.value)}
              required
            />
          </label>
        </div>
      )}

      <p className="report-period-label">{periodLabel}</p>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="summary-empty">Loading report…</p>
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
              No expenses recorded for this period.
            </p>
          ) : (
            <>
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
              <section className="report-top-spends">
                <div className="report-top-spends-heading">
                  <h3>Top spends</h3>
                  <label className="report-top-spend-count">
                    Show
                    <select
                      value={topSpendCount}
                      onChange={(event) =>
                        setTopSpendCount(Number(event.target.value))
                      }
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                    </select>
                  </label>
                </div>
                <ol className="report-top-spend-list">
                  {topSpends.slice(0, topSpendCount).map((spend) => (
                    <li key={spend.id}>
                      <div className="report-top-spend-main">
                        <strong>{spend.description}</strong>
                        <strong>{formatRupees(spend.amountPaise)}</strong>
                      </div>
                      <p>
                        {formatDate(spend.expenseDate)} ·{" "}
                        {categoryName(spend.categoryId)} · Paid by{" "}
                        {memberName(spend.payerUid)}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}
        </>
      )}
    </section>
  );
}
