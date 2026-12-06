import { useState } from "react";
import { useExpensesInRange } from "../../hooks/useExpensesInRange";
import { summarizeExpenses } from "../../services/expenseAnalytics";
import "./Reports.css";
import type { ExpenseCategory, ExpenseMember } from "../Expense/AddExpenseForm";

type ReportsProps = {
  householdId: string;
  categories: ExpenseCategory[];
  members: ExpenseMember[];
};

type RangeOption = "today" | "week" | "month" | "custom";

type TrendBucket = { id: string; label: string; amountPaise: number };

const chartColors = [
  "#214d3b",
  "#56836a",
  "#91ad76",
  "#d5a54a",
  "#c8795d",
  "#7786a4",
  "#a987b5",
  "#63a4a0",
];

const rangeOptions: { id: RangeOption; label: string }[] = [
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

function formatMonth(dateString: string): string {
  const [year, month] = dateString.slice(0, 7).split("-").map(Number);
  return new Date(year, month - 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

function formatRupees(amountPaise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(amountPaise / 100);
}

function bucketKey(dateString: string, daily: boolean): string {
  if (daily) return dateString;
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return localDateString(date);
}

function bucketLabel(key: string): string {
  const date = new Date(`${key}T00:00:00`);
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function monthBounds(dateString: string) {
  const [year, month] = dateString.slice(0, 7).split("-").map(Number);
  const previous = new Date(year, month - 2, 1);
  return {
    previousStart: localDateString(previous),
    currentEnd: localDateString(new Date(year, month, 1)),
    previousEnd: localDateString(
      new Date(
        year,
        month - 2,
        Math.min(
          new Date(year, month, 0).getDate(),
          Number(dateString.slice(8, 10)),
        ),
      ),
    ),
  };
}

export default function Reports({
  householdId,
  categories,
  members,
}: ReportsProps) {
  const today = localDateString(new Date());
  const [range, setRange] = useState<RangeOption>("month");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [customStart, setCustomStart] = useState(today);
  const [customEnd, setCustomEnd] = useState(today);
  const [topSpendCount, setTopSpendCount] = useState(5);

  const todayDate = new Date();
  const monday = new Date(
    todayDate.getFullYear(),
    todayDate.getMonth(),
    todayDate.getDate(),
  );
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));

  const [selectedYear, selectedMonth] = month.split("-").map(Number);
  const monthEnd = localDateString(new Date(selectedYear, selectedMonth, 0));
  const selectedMonthEnd = month === today.slice(0, 7) ? today : monthEnd;
  const startDate =
    range === "month"
      ? `${month}-01`
      : range === "today"
        ? today
        : range === "week"
          ? localDateString(monday)
          : customStart;

  const endDate =
    range === "month"
      ? selectedMonthEnd
      : range === "custom"
        ? customEnd
        : today;
  const validDateRange =
    startDate !== "" && endDate !== "" && startDate <= endDate;

  const comparisonBounds = range === "month" ? monthBounds(endDate) : null;
  const currentQueryEnd =
    range === "month" && comparisonBounds
      ? comparisonBounds.currentEnd
      : addOneDay(endDate);
  const currentQuery = useExpensesInRange(
    householdId,
    startDate,
    currentQueryEnd,
    validDateRange,
  );
  const previousQuery = useExpensesInRange(
    householdId,
    comparisonBounds?.previousStart ?? "",
    comparisonBounds ? addOneDay(comparisonBounds.previousEnd) : "",
    validDateRange && comparisonBounds !== null,
  );
  const currentExpenses = currentQuery.expenses.filter(
    (expense) =>
      expense.expenseDate >= startDate && expense.expenseDate <= endDate,
  );
  const previousExpenses = comparisonBounds
    ? previousQuery.expenses.filter(
        (expense) => expense.expenseDate <= comparisonBounds.previousEnd,
      )
    : [];
  const { totalPaise, expenseCount, payerTotals, categoryTotals } =
    summarizeExpenses(currentExpenses);
  const previousMonthTotal = comparisonBounds
    ? summarizeExpenses(previousExpenses).totalPaise
    : null;
  const loading =
    currentQuery.loading ||
    (comparisonBounds !== null && previousQuery.loading);
  const error = currentQuery.error || previousQuery.error;
  const topSpends = [...currentExpenses].sort(
    (first, second) => second.amountPaise - first.amountPaise,
  );
  const durationDays =
    Math.ceil(
      (new Date(`${endDate}T00:00:00`).getTime() -
        new Date(`${startDate}T00:00:00`).getTime()) /
        86400000,
    ) + 1;
  const dailyBuckets = durationDays <= 14;
  const trend = new Map<string, number>();
  for (const expense of currentExpenses) {
    const key = bucketKey(expense.expenseDate, dailyBuckets);
    trend.set(key, (trend.get(key) ?? 0) + expense.amountPaise);
  }
  const trendBuckets: TrendBucket[] = [...trend.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([id, amountPaise]) => ({ id, label: bucketLabel(id), amountPaise }));
  const reportError = validDateRange
    ? error
    : "The start date must be on or before the end date.";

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
  const pieTotal = categoryTotals.reduce(
    (sum, row) => sum + row.amountPaise,
    0,
  );
  let pieCursor = 0;
  const pieGradient = categoryTotals
    .map((row, index) => {
      const from = pieCursor;
      pieCursor += pieTotal ? (row.amountPaise / pieTotal) * 100 : 0;
      return `${chartColors[index % chartColors.length]} ${from}% ${pieCursor}%`;
    })
    .join(", ");
  const currentMonthRows = trendBuckets;
  const currentMonthTotal = totalPaise;
  const monthChange =
    previousMonthTotal === null ? null : currentMonthTotal - previousMonthTotal;
  const monthChangePercent = previousMonthTotal
    ? (monthChange! / previousMonthTotal) * 100
    : null;

  return (
    <section className="reports-panel">
      <div className="reports-heading">
        <div>
          <p className="eyebrow">HOUSEHOLD SPENDING</p>
          <h2>Reports</h2>
        </div>
      </div>

      <div className="report-range-options" aria-label="Choose report period">
        <label className="report-month-filter">
          <input
            className={
              range === "month"
                ? "report-range-option selected"
                : "report-range-option"
            }
            type="month"
            value={month}
            aria-label="Month"
            onFocus={() => setRange("month")}
            onChange={(event) => {
              if (event.target.value) {
                setMonth(event.target.value);
                setRange("month");
              }
            }}
            required
          />
        </label>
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

      {reportError && (
        <p className="error" role="alert">
          {reportError}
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

          {range === "month" && previousMonthTotal !== null && (
            <section
              className="report-comparison"
              aria-label="Month over month comparison"
            >
              <h3>Compared with the same period in the previous month</h3>
              <div className="report-comparison-values">
                <span>
                  {formatMonth(startDate)}{" "}
                  <strong>{formatRupees(currentMonthTotal)}</strong>
                </span>
                <span>
                  {comparisonBounds
                    ? formatMonth(comparisonBounds.previousStart)
                    : "Previous month"}{" "}
                  <strong>{formatRupees(previousMonthTotal)}</strong>
                </span>
                <span
                  className={
                    monthChange !== null && monthChange > 0
                      ? "report-change increase"
                      : "report-change"
                  }
                >
                  {monthChange === 0
                    ? "No change"
                    : `${monthChange! > 0 ? "+" : "−"}${formatRupees(Math.abs(monthChange!))}`}
                  {monthChangePercent !== null &&
                    ` (${monthChangePercent > 0 ? "+" : ""}${monthChangePercent.toFixed(1)}%)`}
                </span>
              </div>
              {previousMonthTotal === 0 && (
                <p>No spending was recorded in the previous month.</p>
              )}
            </section>
          )}

          {expenseCount === 0 ? (
            <p className="summary-empty">
              No expenses recorded for this period.
            </p>
          ) : (
            <>
              <section
                className="report-visualization"
                aria-label="Spending over time"
              >
                <h3>Spending over time</h3>
                <p className="report-chart-note">
                  {range === "month" || durationDays > 14
                    ? "Grouped by week"
                    : "Grouped by day"}
                </p>
                <div className="report-trend-list">
                  {currentMonthRows.map((bucket) => (
                    <div className="report-trend-row" key={bucket.id}>
                      <span>{bucket.label}</span>
                      <div className="report-trend-track">
                        <span
                          style={{
                            width: `${Math.max(2, (bucket.amountPaise / Math.max(...trendBuckets.map((item) => item.amountPaise))) * 100)}%`,
                          }}
                        />
                      </div>
                      <strong>{formatRupees(bucket.amountPaise)}</strong>
                    </div>
                  ))}
                </div>
              </section>
              <section
                className="report-visualization"
                aria-label="Category share"
              >
                <h3>Category shares</h3>
                <div className="report-pie-layout">
                  <div
                    className="report-pie"
                    role="img"
                    aria-label={`Category spending breakdown: ${categoryTotals.map((row) => `${categoryName(row.id)} ${Math.round((row.amountPaise / pieTotal) * 100)} percent`).join(", ")}`}
                    style={{ background: `conic-gradient(${pieGradient})` }}
                  />
                  <ul className="report-pie-legend">
                    {categoryTotals.map((row, index) => (
                      <li key={row.id}>
                        <span
                          className="report-pie-swatch"
                          style={{
                            backgroundColor:
                              chartColors[index % chartColors.length],
                          }}
                        />
                        <span>
                          {categoryName(row.id)}{" "}
                          <small>
                            {Math.round((row.amountPaise / pieTotal) * 100)}%
                          </small>
                        </span>
                        <strong>{formatRupees(row.amountPaise)}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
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
                  <h3>Top spends (of total: {expenseCount})</h3>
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
                      {expenseCount > 20 && (
                        <option value={expenseCount}>All</option>
                      )}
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
