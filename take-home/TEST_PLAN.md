# Actual Budget E2E Test Plan

## 1. Objective

Validate three high-value Actual Budget workflows through the browser using
Playwright:

1. A user can create an account and record a categorized expense.
2. A user-created category group and category persist after an application
   reload and remain available for transaction entry.
3. An invalid transaction import is rejected without changing financial data.

The tests focus on user-visible behavior and financial data integrity rather
than internal implementation details.

## 2. Scope

### In scope

- Local budget creation using the application's existing E2E test fixture.
- On-budget account creation with an opening balance.
- Expense transaction entry and balance verification.
- Category group and category creation.
- Persistence across a full browser-page reload.
- CSV transaction import validation.
- Verification that a failed import does not create transactions or alter the
  account balance.

### Out of scope

- Bank synchronization and third-party financial institutions.
- Multi-device synchronization and conflict resolution.
- Mobile layouts and non-Chromium browsers.
- Performance, accessibility, and visual-regression testing.
- Exhaustive CSV delimiter, encoding, and field-mapping combinations.

## 3. Test approach

- Automate the workflows as independent Playwright tests.
- Create a fresh local test budget for every test to prevent shared-state
  failures.
- Interact through accessible roles, labels, and existing page models where
  possible.
- Use Playwright's automatic waiting and observable UI states; do not use fixed
  sleeps.
- Assert both the immediate UI result and the resulting financial state.
- Use unique, deterministic names and amounts.

## 4. Environment and test data

| Item                   | Value                                               |
| ---------------------- | --------------------------------------------------- |
| Application            | Actual Budget, local checkout                       |
| Test runner            | Playwright                                          |
| Browser                | Chromium                                            |
| Budget                 | Fresh local deterministic demo/test budget per test |
| Locale/currency        | Default E2E configuration                           |
| Happy-path account     | `QE Checking`                                       |
| Opening balance        | `1000.00`                                           |
| Expense payee          | `Neighborhood Market`                               |
| Expense amount         | `125.50` outflow                                    |
| Category group         | `Quality of Life`                                   |
| Category               | `Learning`                                          |
| Invalid import account | `Invalid Import Account`, balance `0.00`            |

Invalid CSV data:

```csv
Date,Payee,Amount
not-a-date,Invalid Transaction,-25.00
```

## 5. Entry and exit criteria

### Entry criteria

- Project dependencies and Playwright's Chromium browser are installed.
- The local web application can be started by the Playwright configuration.
- A fresh test budget can be created successfully.

### Exit criteria

- All three automated workflows pass on a clean run.
- The tests also pass on a repeated run without cleanup or ordering
  dependencies.
- The relevant test file passes project formatting and lint checks.
- No test uses fixed delays or depends on another test's data.

## 6. Test cases

### TC-01: Create an account and record a categorized expense

**Priority:** P0  
**Type:** Positive, end-to-end happy path

**Risk covered:** A user could create an account or transaction but see an
incorrect balance, amount, payee, or category.

**Preconditions:** A fresh local test budget is open.

| Step | Action                                                                                             | Expected result                                                             |
| ---- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 1    | Create an on-budget account named `QE Checking` with an opening balance of `1000.00`.              | The account opens and shows a `Starting Balance` transaction for `1000.00`. |
| 2    | Add an expense transaction for payee `Neighborhood Market`, category `Food`, and outflow `125.50`. | The transaction is saved and appears in the account register.               |
| 3    | Inspect the saved row.                                                                             | Payee, category, and outflow match the entered values.                      |
| 4    | Inspect the account balance.                                                                       | The displayed balance is `874.50`.                                          |

### TC-02: Persist a new category group and category

**Priority:** P1  
**Type:** Positive, persistence

**Risk covered:** User-defined budget structure could appear saved in memory
but be lost after reload, or the saved category could be unavailable during
transaction entry.

**Preconditions:** A fresh local test budget is open.

| Step | Action                                                             | Expected result                                                              |
| ---- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| 1    | Add a category group named `Quality of Life`.                      | The new group appears in the budget table.                                   |
| 2    | Add a category named `Learning` to that group.                     | `Learning` appears under `Quality of Life`.                                  |
| 3    | Reload the browser page and wait for the budget to finish loading. | The application reopens the same budget without an error.                    |
| 4    | Inspect the budget table.                                          | `Quality of Life` and `Learning` are still visible in the correct hierarchy. |
| 5    | Open transaction entry and inspect the category selector.          | `Learning` is available as a selectable category under `Quality of Life`.    |

### TC-03: Reject a CSV transaction with an invalid date

**Priority:** P0  
**Type:** Negative, validation and data integrity

**Risk covered:** Malformed imported data could create a corrupt transaction,
partially modify the account, or fail without useful feedback.

**Preconditions:** A fresh local test budget contains an account named
`Invalid Import Account` with a `0.00` balance.

| Step | Action                                                      | Expected result                                                                           |
| ---- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1    | Record the account's transaction count and balance.         | The balance is `0.00`, with no user-created transactions.                                 |
| 2    | Open transaction import and select the invalid CSV fixture. | The import preview opens with one candidate transaction.                                  |
| 3    | Attempt to import the transaction.                          | Import remains open and reports `Unable to parse date not-a-date with given date format`. |
| 4    | Close the import dialog and inspect the account.            | No `Invalid Transaction` row exists.                                                      |
| 5    | Recheck the transaction count and balance.                  | Both are unchanged; the balance remains `0.00`.                                           |

## 7. Reliability considerations

- Each test owns its browser page and fresh budget.
- Locators should be scoped to the relevant dialog, table, or transaction row.
- Assertions should wait for meaningful UI states rather than network-idle or
  arbitrary timeouts.
- The invalid fixture is stored with the tests and does not depend on an
  external file or service.
- Exact financial assertions cover both displayed transaction values and the
  derived account balance.

## 8. Execution

The workflows are implemented in
`packages/desktop-client/e2e/qe-workflows.test.ts`. With the Docker Compose
service running on port 5006, run the tests from the repository root with:

```bash
E2E_START_URL=http://localhost:5006 \
mise exec node@22.18.0 -- node .yarn/releases/yarn-4.13.0.cjs \
  workspace @actual-app/web \
  run playwright test qe-workflows.test.ts --browser=chromium
```

Setting `E2E_START_URL` makes the existing Playwright configuration target the
Docker-hosted browser application and skip its local Vite web-server startup.
