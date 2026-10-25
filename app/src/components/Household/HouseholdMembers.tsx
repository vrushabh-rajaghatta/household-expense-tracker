import { useState } from "react";
import "./HouseholdMembers.css";
import type { ExpenseMember } from "../Expense/AddExpenseForm";

type HouseholdMembersProps = {
  members: ExpenseMember[];
  currentUserUid: string;
  isAdmin: boolean;
  onRemove: (memberUid: string) => Promise<void>;
};

export default function HouseholdMembers({
  members,
  currentUserUid,
  isAdmin,
  onRemove,
}: HouseholdMembersProps) {
  const [busyUid, setBusyUid] = useState("");
  const [error, setError] = useState("");

  async function handleRemove(member: ExpenseMember) {
    const confirmed = window.confirm(
      `Remove ${member.displayName} from this household? They will lose access, but their past expenses will remain in the records.`,
    );

    if (!confirmed) return;

    setError("");
    setBusyUid(member.uid);

    try {
      await onRemove(member.uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove member.");
    } finally {
      setBusyUid("");
    }
  }

  return (
    <section className="member-section">
      <h2>Household members</h2>

      {members.length === 0 ? (
        <p className="category-empty">No members found.</p>
      ) : (
        <ul className="member-list">
          {members.map((member) => (
            <li className="member-item" key={member.uid}>
              <div className="member-details">
                <strong>
                  {member.displayName}
                  {member.uid === currentUserUid ? " (you)" : ""}
                </strong>
                {member.email && <span>{member.email}</span>}
              </div>

              <div className="member-status">
                <span>
                  {member.role === "admin" ? "Admin" : "Member"}
                  {member.active ? "" : " · Inactive"}
                </span>

                {isAdmin &&
                  member.uid !== currentUserUid &&
                  member.role !== "admin" &&
                  member.active && (
                    <button
                      className="member-remove-button"
                      type="button"
                      onClick={() => void handleRemove(member)}
                      disabled={busyUid !== ""}
                    >
                      {busyUid === member.uid ? "Removing…" : "Remove"}
                    </button>
                  )}
              </div>
            </li>
          ))}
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
