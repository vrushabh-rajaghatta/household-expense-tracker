import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import type { ExpenseCategory, ExpenseMember } from "../Expense/AddExpenseForm";
import "./HouseholdHome.css";
import {
  addExpense,
  deleteExpense,
  updateExpense,
  type ExpenseRecord,
  type NewExpense,
} from "../../services/expenses";
import {
  addCustomCategory,
  addMissingDefaultCategories,
  archiveCategory,
  renameCategory,
} from "../../services/categories";
import { deactivateHouseholdMember } from "../../services/members";
import Reports from "../ReportsAndSummary/Reports";
import AddExpenseForm from "../Expense/AddExpenseForm";
import MonthlySummary from "../ReportsAndSummary/MonthlySummary";
import ExpenseList from "../Expense/ExpenseList";
import CategoryList from "../Category/CategoryList";
import AddCategoryForm from "../Category/AddCategoryForm";
import HouseholdMembers from "./HouseholdMembers";
import InviteCodePanel from "../Invitations/InviteCodePanel";
import { db } from "../../firebase";

type HouseholdHomeProps = {
  householdId: string;
  householdName: string;
  userId: string;
  onSignOut: () => void;
};

type HouseholdTab = "summary" | "reports" | "expenses" | "household";

const defaultCategoryIds = [
  "groceries",
  "bills",
  "transport",
  "dining",
  "household",
];

export default function HouseholdHome({
  householdId,
  householdName,
  userId,
  onSignOut,
}: HouseholdHomeProps) {
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [members, setMembers] = useState<ExpenseMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(
    null,
  );
  const [activeTab, setActiveTab] = useState<HouseholdTab>("summary");

  useEffect(() => {
    let ignoreResult = false;

    async function loadHouseholdData() {
      setLoading(true);
      setError("");

      try {
        const [categorySnapshot, memberSnapshot] = await Promise.all([
          getDocs(collection(db, "households", householdId, "categories")),
          getDocs(collection(db, "households", householdId, "members")),
        ]);

        if (ignoreResult) return;

        setCategories(
          categorySnapshot.docs
            .map((categoryDoc) => ({
              id: categoryDoc.id,
              name: String(categoryDoc.data().name),
              isActive: categoryDoc.data().isActive === true,
            }))
            .sort((first, second) => first.name.localeCompare(second.name)),
        );

        setMembers(
          memberSnapshot.docs
            .map((memberDoc) => ({
              uid: memberDoc.id,
              displayName: String(
                memberDoc.data().displayName ||
                  memberDoc.data().email ||
                  "Member",
              ),
              email: String(memberDoc.data().email || ""),
              active: memberDoc.data().active === true,
              role:
                memberDoc.data().role === "admin"
                  ? ("admin" as const)
                  : ("member" as const),
            }))
            .sort((first, second) =>
              first.displayName.localeCompare(second.displayName),
            ),
        );
      } catch (err) {
        if (ignoreResult) return;
        setError(
          err instanceof Error
            ? err.message
            : "Could not load household information.",
        );
      } finally {
        if (!ignoreResult) setLoading(false);
      }
    }

    void loadHouseholdData();

    return () => {
      ignoreResult = true;
    };
  }, [householdId, refreshCount]);

  async function handleAddDefaults() {
    setError("");
    setNotice("");
    setBusy(true);

    try {
      const addedCount = await addMissingDefaultCategories(householdId, userId);
      setNotice(
        addedCount > 0
          ? `Added ${addedCount} starter categories.`
          : "The starter categories are already set up.",
      );
      setRefreshCount((count) => count + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not add starter categories.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleAddCategory(name: string) {
    await addCustomCategory(householdId, userId, name);
    setRefreshCount((count) => count + 1);
  }

  async function handleRenameCategory(categoryId: string, name: string) {
    await renameCategory(householdId, categoryId, name);
    setNotice("Category renamed.");
    setRefreshCount((count) => count + 1);
  }

  async function handleArchiveCategory(categoryId: string) {
    await archiveCategory(householdId, categoryId);
    setNotice("Category archived.");
    setRefreshCount((count) => count + 1);
  }

  async function handleSaveExpense(expense: NewExpense) {
    if (editingExpense) {
      await updateExpense(householdId, editingExpense.id, expense);
      setNotice("Expense updated.");
    } else {
      await addExpense(householdId, userId, expense);
      setNotice("Expense saved.");
    }

    setShowExpenseForm(false);
    setEditingExpense(null);
  }

  async function handleDeleteExpense(expenseId: string) {
    await deleteExpense(householdId, expenseId);
    setNotice("Expense permanently deleted.");
  }

  async function handleRemoveMember(memberUid: string) {
    await deactivateHouseholdMember(householdId, memberUid);
    setNotice("Member removed from the household.");
    setRefreshCount((count) => count + 1);
  }

  function startEditing(expense: ExpenseRecord) {
    setActiveTab("expenses");
    setNotice("");
    setEditingExpense(expense);
    setShowExpenseForm(true);
  }

  function startAdding() {
    setNotice("");
    setEditingExpense(null);
    setShowExpenseForm(true);
  }

  function cancelExpenseForm() {
    setShowExpenseForm(false);
    setEditingExpense(null);
  }

  const missingDefaults = defaultCategoryIds.some(
    (id) => !categories.some((category) => category.id === id),
  );
  const hasActiveCategory = categories.some((category) => category.isActive);
  const hasActiveMember = members.some(
    (member) => member.uid === userId && member.active,
  );

  const currentMember = members.find((member) => member.uid === userId);
  const isAdmin = currentMember?.role === "admin";

  return (
    <main className="screen household-screen">
      <section className="card household-card">
        <div className="brand-mark">₹</div>
        <p className="eyebrow">HOUSEHOLD EXPENSES</p>
        <h1>{householdName}</h1>
        <p className="intro">Track your shared household spending.</p>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="expense-notice" role="status">
            {notice}
          </p>
        )}

        {activeTab === "reports" &&
          (loading ? (
            <p className="category-empty">Loading report data…</p>
          ) : (
            <Reports
              householdId={householdId}
              categories={categories}
              members={members}
            />
          ))}

        {showExpenseForm ? (
          <AddExpenseForm
            key={editingExpense?.id ?? "new-expense"}
            categories={categories}
            members={members}
            currentUserUid={userId}
            initialExpense={editingExpense ?? undefined}
            onSubmit={handleSaveExpense}
            onCancel={cancelExpenseForm}
          />
        ) : (
          <>
            {activeTab === "summary" && (
              <>
                {loading ? (
                  <p className="category-empty">Loading household summary…</p>
                ) : (
                  <MonthlySummary
                    householdId={householdId}
                    categories={categories}
                    members={members}
                  />
                )}

                {!loading && hasActiveCategory && hasActiveMember && (
                  <button
                    className="primary-button expense-launcher"
                    type="button"
                    onClick={startAdding}
                  >
                    Add expense
                  </button>
                )}

                <button
                  className="secondary-button summary-expenses-link"
                  type="button"
                  onClick={() => setActiveTab("expenses")}
                >
                  View expenses
                </button>
              </>
            )}

            {activeTab === "expenses" && (
              <>
                {!loading && hasActiveCategory && hasActiveMember && (
                  <button
                    className="primary-button expense-launcher"
                    type="button"
                    onClick={startAdding}
                  >
                    Add expense
                  </button>
                )}

                {!loading ? (
                  <ExpenseList
                    householdId={householdId}
                    currentUserUid={userId}
                    categories={categories}
                    members={members}
                    onEdit={startEditing}
                    onDelete={handleDeleteExpense}
                  />
                ) : (
                  <p className="category-empty">Loading expenses…</p>
                )}
              </>
            )}

            {activeTab === "household" && (
              <>
                <div className="category-section">
                  <h2>Categories</h2>

                  {loading ? (
                    <p className="category-empty">Loading categories…</p>
                  ) : categories.length === 0 ? (
                    <p className="category-empty">
                      Add the starter categories before recording expenses.
                    </p>
                  ) : (
                    <CategoryList
                      categories={categories}
                      isAdmin={isAdmin}
                      onRename={handleRenameCategory}
                      onArchive={handleArchiveCategory}
                    />
                  )}

                  {missingDefaults && !loading && (
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() => void handleAddDefaults()}
                      disabled={busy}
                    >
                      {busy ? "Adding categories…" : "Add starter categories"}
                    </button>
                  )}

                  <AddCategoryForm onAdd={handleAddCategory} />
                </div>

                {!loading && (
                  <HouseholdMembers
                    members={members}
                    currentUserUid={userId}
                    isAdmin={isAdmin}
                    onRemove={handleRemoveMember}
                  />
                )}

                {!loading && isAdmin && (
                  <InviteCodePanel
                    householdId={householdId}
                    adminUid={userId}
                  />
                )}

                <button
                  className="secondary-button home-signout"
                  type="button"
                  onClick={onSignOut}
                >
                  Sign out
                </button>
              </>
            )}
          </>
        )}
      </section>

      <nav className="household-nav" aria-label="Main navigation">
        <button
          className={activeTab === "summary" ? "nav-item active" : "nav-item"}
          type="button"
          aria-current={activeTab === "summary" ? "page" : undefined}
          onClick={() => setActiveTab("summary")}
        >
          Summary
        </button>
        <button
          className={activeTab === "reports" ? "nav-item active" : "nav-item"}
          type="button"
          aria-current={activeTab === "reports" ? "page" : undefined}
          onClick={() => setActiveTab("reports")}
        >
          Reports
        </button>
        <button
          className={activeTab === "expenses" ? "nav-item active" : "nav-item"}
          type="button"
          aria-current={activeTab === "expenses" ? "page" : undefined}
          onClick={() => setActiveTab("expenses")}
        >
          Expenses
        </button>
        <button
          className={activeTab === "household" ? "nav-item active" : "nav-item"}
          type="button"
          aria-current={activeTab === "household" ? "page" : undefined}
          onClick={() => setActiveTab("household")}
        >
          Household
        </button>
      </nav>
    </main>
  );
}
