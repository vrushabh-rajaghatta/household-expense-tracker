# Household Expense Tracker — MVP Requirements

## Goal

Build a mobile-friendly web app for a household to record shared expenses. The first household is for the user and their wife, with a data model that can support additional households later.

## Technical direction

- Frontend: React + Vite + TypeScript, built as a static single-page web app.
- Hosting: Firebase Hosting on the Spark plan, using the provided `web.app` subdomain.
- Login: Firebase Authentication with separate email/password accounts.
- Database: Cloud Firestore through the Firebase web SDK.
- Authorization and validation: Firestore Security Rules enforce household membership, expense ownership, and valid data.
- No custom server or Cloud Functions in the MVP. Reports are calculated in the app from the household's expenses. Join-code creation and redemption use Firestore client operations protected by Security Rules.
- Do not enable features that require linking a billing account; the MVP must remain within free-plan quotas.

## Implementation order

1. [x] Create the Firebase project and register its web app.
2. [x] Enable email/password Authentication.
3. [x] Create the Firestore database on the no-cost plan.
4. Define the household data structure and publish deny-by-default Security Rules, then add scoped rules before connecting the app.
5. Create the local React app and connect it to Firebase using the web SDK.
6. Verify the app with a separate test household before entering the real household's expenses.

## Product decisions

- Track expenses only for the MVP. Defer income, savings, account balances, transfers, budgets, and offline support.
- Use separate logins for household members and cloud storage.
- Keep hosting, database, and authentication on free tiers; avoid features that require paid plans.
- Use Indian rupees (INR, ₹) as the initial currency.
- Household creator is the household admin.
- Admin can create a household and manage its members. Email invitations are deferred from the MVP.
- A new member signs up/signs in with their own Firebase Authentication account, then joins using a one-time household code shared manually by the admin.
- Join codes expire after 24 hours if unused and become invalid immediately after one successful use.
- Each account belongs to one household in the MVP. Supporting multiple household memberships is deferred.
- All household members can view household expenses. Each member can edit or delete only expenses they entered.
- Admin can remove a household member. Removed members lose access, while their past expenses remain in household history and reports.
- Deleting an expense permanently removes it after a confirmation prompt; recovery is out of scope for the MVP.

## Expense fields

- Description / “what for” (e.g. “Milk and curd”)
- Amount
- Date
- Category
- Payer (defaults to signed-in user, but can be changed)
- Record the user who entered the expense, separately from the payer, to enforce edit/delete permissions.
- Description and category are required; amount must be greater than zero and may include paise; date defaults to today.

## Categories

- Initial categories: Groceries, Bills, Transport, Dining, Household.
- Categories are shared within a household.
- Any household member can add a category.
- Admin can rename or archive categories. Archiving preserves the category on historical expenses and reports.

## Reports

- Monthly household total
- Amount paid by each household member
- Expense breakdown by category

## Firestore data layout

- `users/{uid}` stores the user's display name and their single `householdId`.
- `households/{householdId}` stores the household name and admin UID.
- `households/{householdId}/members/{uid}` stores each member's role and join time.
- `households/{householdId}/expenses/{expenseId}` stores description, amount in integer paise, local expense date, category ID, payer UID, entered-by UID, and timestamps.
- `households/{householdId}/categories/{categoryId}` stores the shared category name, active/archive state, and creator UID.
- `joinCodes/{codeHash}` stores the target household, creator, expiry, and redemption state. Keeping this collection at the top level lets a joining user look up a code without already knowing the household ID.
- Monthly reports are calculated in the client from the household's expenses; no server-side aggregation is required for the MVP.

## Main screens / flow

1. Sign up / sign in.
2. Create a household or enter a one-time join code to join one.
3. Monthly summary home screen with month selection, total spend, totals by payer, category breakdown, recent expenses, and a prominent Add Expense action.
4. Expense list with month/category/payer filters. Members can edit or delete their own records only.
5. Add / edit expense form with the agreed expense fields.
6. Categories screen for browsing and adding shared categories; admin can rename/archive.
7. Household settings for member list and account settings; admin-only controls as appropriate.

## Phone-first navigation proposal

Use a compact bottom navigation with three destinations:

- **Summary** — current-month overview, month selector, total, totals by payer, category breakdown, recent expenses, and Add Expense button.
- **Expenses** — full shared expense list, newest first, with month/category/payer filters. Selecting a row opens details; the owner of the entry can edit or delete it.
- **Household** — member list and join-code controls for the admin, category management, and sign-out/account settings.

The Add Expense action should be prominent on Summary and available from Expenses. On a phone it opens a focused form; after saving, return to the previous screen and show the new expense immediately.

### Key user paths

- **First use:** Sign up/sign in → create a household or enter a one-time join code → land on Summary.
- **Add expense:** Add Expense → enter description, amount, date, category, and payer → save → return to Summary or Expenses with the new item visible.
- **Review spending:** Summary → choose month → review total, payer totals, and category breakdown → open Expenses for filtered records.
- **Manage categories:** Household → Categories → add (any member), or rename/archive (admin).
- **Join household:** Admin generates a one-time join code and shares it manually. Invitee uses their own account and enters the code to join. Email sending is out of scope.

Expense details should be visible to all household members. Edit and delete controls should appear only for the member who entered that expense.

## Open decisions for later

- Final category list labels and whether categories can be restored after archiving.
- Final screen layout and visual design.

