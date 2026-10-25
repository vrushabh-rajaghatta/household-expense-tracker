import { useState, type FormEvent } from "react";
import "./AddCategoryForm.css";

type AddCategoryFormProps = {
  onAdd: (name: string) => Promise<void>;
};

export default function AddCategoryForm({ onAdd }: AddCategoryFormProps) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);

    try {
      await onAdd(name);
      setName("");
      setNotice("Category added.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not add the category.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="add-category-form" onSubmit={handleSubmit}>
      <label>
        Add a category
        <input
          maxLength={40}
          placeholder="For example, Medical"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
      </label>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="category-notice" role="status">
          {notice}
        </p>
      )}

      <button className="secondary-button" type="submit" disabled={busy}>
        {busy ? "Adding…" : "Add category"}
      </button>
    </form>
  );
}
