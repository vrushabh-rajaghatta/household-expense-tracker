import { useState, type FormEvent } from "react";
import "./CategoryList.css";
import type { ExpenseCategory } from "../Expense/AddExpenseForm";

type CategoryListProps = {
  categories: ExpenseCategory[];
  isAdmin: boolean;
  onRename: (categoryId: string, name: string) => Promise<void>;
  onArchive: (categoryId: string) => Promise<void>;
};

export default function CategoryList({
  categories,
  isAdmin,
  onRename,
  onArchive,
}: CategoryListProps) {
  const [editingId, setEditingId] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function startEditing(category: ExpenseCategory) {
    setEditingId(category.id);
    setName(category.name);
    setError("");
  }

  async function handleRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      await onRename(editingId, name);
      setEditingId("");
      setName("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not rename category.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleArchive(category: ExpenseCategory) {
    const confirmed = window.confirm(
      `Archive "${category.name}"? It will no longer be available for new expenses, but will remain in historical records.`,
    );

    if (!confirmed) return;

    setError("");
    setBusy(true);

    try {
      await onArchive(category.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not archive category.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (categories.length === 0) {
    return <p className="category-empty">No categories yet.</p>;
  }

  return (
    <>
      <ul className="category-list">
        {categories.map((category) => (
          <li className="category-item" key={category.id}>
            {editingId === category.id ? (
              <form className="category-rename-form" onSubmit={handleRename}>
                <input
                  aria-label="New category name"
                  maxLength={40}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                />
                <button
                  className="category-action"
                  type="submit"
                  disabled={busy}
                >
                  Save
                </button>
                <button
                  className="category-action"
                  type="button"
                  onClick={() => {
                    setEditingId("");
                    setError("");
                  }}
                  disabled={busy}
                >
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <span>{category.name}</span>
                <span
                  className={
                    category.isActive
                      ? "category-status"
                      : "category-status archived"
                  }
                >
                  {category.isActive ? "Active" : "Archived"}
                </span>

                {isAdmin && (
                  <div className="category-actions">
                    <button
                      className="category-action"
                      type="button"
                      onClick={() => startEditing(category)}
                      disabled={busy}
                    >
                      Rename
                    </button>
                    {category.isActive && (
                      <button
                        className="category-action"
                        type="button"
                        onClick={() => void handleArchive(category)}
                        disabled={busy}
                      >
                        Archive
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </li>
        ))}
      </ul>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
