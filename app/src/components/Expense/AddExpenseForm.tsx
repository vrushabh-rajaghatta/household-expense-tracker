import { useState, type FormEvent } from "react";
import "./AddExpenseForm.css";
import type { NewExpense } from "../../services/expenses";

export type ExpenseCategory = {
  id: string;
  name: string;
  isActive: boolean;
};

export type ExpenseMember = {
  uid: string;
  displayName: string;
  email: string;
  active: boolean;
  role: "admin" | "member";
};

type AddExpenseFormProps = {
  categories: ExpenseCategory[];
  members: ExpenseMember[];
  currentUserUid: string;
  initialExpense?: NewExpense;
  onSubmit: (expense: NewExpense) => Promise<void>;
  onCancel: () => void;
};

function todayAsLocalDate(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function AddExpenseForm({
  categories,
  members,
  currentUserUid,
  initialExpense,
  onSubmit,
  onCancel,
}: AddExpenseFormProps) {
  const availableCategories = categories.filter(
    (category) =>
      category.isActive || category.id === initialExpense?.categoryId,
  );
  const availableMembers = members.filter(
    (member) => member.active || member.uid === initialExpense?.payerUid,
  );

  const [description, setDescription] = useState(
    initialExpense?.description ?? "",
  );
  const [amount, setAmount] = useState(
    initialExpense ? (initialExpense.amountPaise / 100).toFixed(2) : "",
  );
  const [expenseDate, setExpenseDate] = useState(
    initialExpense?.expenseDate ?? todayAsLocalDate(),
  );
  const [categoryId, setCategoryId] = useState(
    initialExpense?.categoryId ?? availableCategories[0]?.id ?? "",
  );
  const [payerUid, setPayerUid] = useState(
    initialExpense?.payerUid ?? currentUserUid,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const trimmedDescription = description.trim();
    const amountInRupees = Number(amount);
    const amountPaise = Math.round(amountInRupees * 100);

    if (!trimmedDescription || trimmedDescription.length > 200) {
      setError("Enter a description with 1 to 200 characters.");
      return;
    }

    if (!Number.isFinite(amountInRupees) || amountInRupees <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }

    if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      setError("Enter an amount with up to two decimal places.");
      return;
    }

    setBusy(true);

    try {
      await onSubmit({
        description: trimmedDescription,
        amountPaise,
        expenseDate,
        categoryId,
        payerUid,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save the expense.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="expense-form-panel">
      <div className="expense-form-heading">
        <div>
          <p className="eyebrow">
            {initialExpense ? "EDIT RECORD" : "NEW RECORD"}
          </p>
          <h2>{initialExpense ? "Edit expense" : "Add an expense"}</h2>
        </div>
        <button className="text-button" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>

      <form className="expense-form" onSubmit={handleSubmit}>
        <label>
          What was it for?
          <input
            autoFocus
            maxLength={200}
            placeholder="For example, Milk and curd"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            required
          />
        </label>

        <label>
          Amount
          <span className="amount-input-wrap">
            <span aria-hidden="true">₹</span>
            <input
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
          </span>
        </label>

        <label>
          Date
          <input
            type="date"
            value={expenseDate}
            onChange={(event) => setExpenseDate(event.target.value)}
            required
          />
        </label>

        <label>
          Category
          <select
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            required
          >
            {availableCategories.map((category) => (
              <option value={category.id} key={category.id}>
                {category.name}
                {category.isActive ? "" : " (archived)"}
              </option>
            ))}
          </select>
        </label>

        <label>
          Paid by
          <select
            value={payerUid}
            onChange={(event) => setPayerUid(event.target.value)}
            required
          >
            {availableMembers.map((member) => (
              <option value={member.uid} key={member.uid}>
                {member.displayName}
                {member.uid === currentUserUid ? " (you)" : ""}
                {!member.active ? " (inactive)" : ""}
              </option>
            ))}
          </select>
        </label>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <button className="primary-button" type="submit" disabled={busy}>
          {busy
            ? "Saving expense…"
            : initialExpense
              ? "Save changes"
              : "Save expense"}
        </button>
      </form>
    </section>
  );
}
