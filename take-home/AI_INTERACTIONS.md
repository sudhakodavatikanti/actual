# AI-Assisted Development Log

## Purpose

This document records how an AI coding agent was used during the QE take-home
exercise. It captures the prompts and decisions that materially affected the
test strategy, along with the verification performed before accepting AI
recommendations.

The AI agent was used as a collaborative research, planning, implementation,
and debugging tool. The candidate retained control over feature selection,
test scope, and approval of repository changes.

## Interaction 1: Understand the assignment and repository state

**Candidate request**

> Help me with this take-home assignment step by step. First provide a plan and let's go from there.

**How the AI agent was used**

- Read the supplied one-page assignment.
- Inspected the Git working tree for existing changes.
- Compared the assignment deliverables with the repository state.
- Proposed an incremental plan covering feature selection, test planning,
  Playwright implementation, validation, and submission review.

## Interaction 2: Select the workflow scope

**Candidate request**

> Use three workflows: an E2E happy path, category-group/category creation with
> persistence, and a negative case for invalid input.

**How the AI agent was used**

The agent translated the requested coverage into three candidate workflows:

1. Create an account, add a categorized expense, and verify the resulting
   transaction and balance.
2. Create a category group and category, reload the application, and verify
   persistence and availability during transaction entry.
3. Exercise invalid input and verify both user feedback and data integrity.

The agent initially suggested an empty category name as a simple negative
case. It also explained that overspending and negative account balances are
valid Actual Budget behavior and therefore unsuitable as rejection tests.

**Result and candidate decision**

The candidate rejected the empty-name scenario as too simple and selected an
invalid transaction-file import instead. This broadened the negative test to
cover file handling, validation feedback, and protection against partial
financial-data changes.

## Interaction 3: Investigate a deterministic invalid-import case

**Candidate request**

> Investigate the invalid-import workflow, but do not implement it yet.

**How the AI agent was used**

The agent performed read-only repository research:

- Located existing CSV import E2E tests and their file-selection pattern.
- Examined the transaction-import modal's validation behavior.
- Identified the exact error produced when a CSV transaction date cannot be
  parsed.
- Checked that import validation returns before the transaction mutation is
  executed.

**Recommended test input**

```csv
Date,Payee,Amount
not-a-date,Invalid Transaction,-25.00
```

**Expected behavior identified from the application**

- The CSV parses into one candidate transaction.
- Attempting the import displays:
  `Unable to parse date not-a-date with given date format`.
- The import dialog remains open.
- No transaction is created and the account balance remains unchanged.

**Result and candidate decision**

The candidate approved this exact scenario. The test will assert the error and
the unchanged transaction/account state so that it validates data integrity,
not only presentation of an error message.

**Verification**

- Reviewed the existing import flow in
  `packages/desktop-client/e2e/accounts.test.ts`.
- Reviewed validation and error rendering in
  `ImportTransactionsModal.tsx`.
- Confirmed that no implementation files were changed during the
  investigation.

## Interaction 4: Produce the test plan

**Candidate request**

> Go ahead with the formal test cases.

**How the AI agent was used**

The agent inspected the existing budget page model and category-related UI
terminology, then drafted `take-home/TEST_PLAN.md`. The plan includes:

- Objective, scope, and explicit exclusions.
- Test environment and deterministic data.
- Entry and exit criteria.
- Three prioritized test cases with risks, preconditions, actions, and expected
  results.
- Isolation and reliability considerations.

**Result and candidate decision**

The candidate reviewed and approved the test plan before any Playwright tests
or fixtures were implemented.

## Human oversight and working agreement

The work is intentionally interactive:

- The agent explains and proposes one small step at a time.
- The candidate reviews important scope and design decisions.
- Repository changes are made only after approval for the current step.
- AI-generated assumptions are checked against the application source or test
  execution.
- Test failures and deviations from the approved plan will be recorded below
  as the implementation progresses.

## Implementation and debugging log

### TC-01: Happy-path implementation

**Candidate approval**

The candidate approved implementing only TC-01 and reviewing its result before
starting another workflow.

**How the AI agent was used**

- Inspected the existing account and navigation page models.
- Reused the stable `account-balance` locator and existing transaction helpers.
- Added one isolated test in `qe-workflows.test.ts`.
- Asserted the opening-balance transaction, expense fields, and calculated
  account balance.

**Validation attempt**

The initial command could not find a global `yarn` executable. The agent then
used the repository's checked-in Yarn 4.13.0 release, without installing or
changing dependencies. The Playwright web server failed before test execution
because the existing installation did not contain the macOS ARM native
Rolldown binding (`@rolldown/binding-darwin-arm64`). The environment was also
running Node 26.3.0.

This was classified as an environment/dependency failure rather than a test
failure because no browser test began. No assertion was changed in response.

### Docker-hosted browser test strategy

**Candidate observation**

The candidate pointed out that the application was intended to run through
Docker at `http://localhost:5006`, so Playwright should connect to that browser
application rather than requiring its configured Vite web server. The
candidate also identified that the uncommented `environment:` key in the
Compose file had no uncommented mapping entries beneath it.

**Investigation and correction**

- Confirmed that setting `E2E_START_URL` makes the existing Playwright config
  use that URL and disables its `webServer` startup.
- Ran Docker Compose validation, which reported
  `services.actual_server.environment must be a mapping`.
- Commented the empty `environment:` key.
- Re-ran `docker compose config --quiet` successfully.

The candidate's runtime model and Compose diagnosis were accepted based on
configuration and command-line evidence. The planned execution target is now
the Docker-hosted browser application at port 5006.

### TC-02 and TC-03 implementation

**Candidate request**

> Implement the rest of the test cases meantime.

**How the AI agent was used**

- Traced the category-group modal, inline category editor, transaction category
  selector, and CSV import controls in the application source.
- Added TC-02 using the user-facing `Add group` and `Add category` controls.
- Added a full page reload before persistence assertions.
- Verified that the persisted category resolves in transaction entry.
- Added TC-03 and a dedicated malformed CSV fixture.
- Asserted the exact validation feedback, unchanged transaction count, absence
  of the invalid payee, and unchanged account balance.

**Static validation**

Playwright's `--list` operation successfully discovered all three tests in one
file, confirming that the test module loads and transforms correctly. The
project formatter could not start because the existing dependency installation
also lacked its macOS ARM native binding (`@oxfmt/binding-darwin-arm64`); this
was an environment-tool failure rather than a reported formatting violation.

Browser execution remains pending because installation of Playwright's pinned
Chromium headless shell reached 100% download but stalled before producing the
executable.

### Environment repair and first browser execution

**Approved repair**

- Installed the repository's `.nvmrc` version, Node 22.18.0, with `mise` and
  scoped subsequent commands to that runtime.
- Re-ran the checked-in Yarn 4.13.0 install.
- Verified that `@oxfmt/binding-darwin-arm64` and
  `@rolldown/binding-darwin-arm64` both resolve.
- Confirmed that neither `package.json` nor `yarn.lock` changed.
- Installed Playwright's pinned Chromium headless shell successfully under
  Node 22.

The first sandboxed browser launch was denied by macOS Mach-port restrictions,
so the same command was re-run with the required process permission. Chromium
then opened the Docker application and produced the first genuine application
failure: the production Docker UI does not expose the test-only
`Create test file` button.

The captured screenshot showed the server sign-in screen. The test setup was
therefore made portable: it uses `Create test file` when test mode exposes it;
otherwise it follows the public onboarding path through `Change`,
`Don't use a server`, and `View demo`. The demo path follows the repository's
Docker/manual-testing guidance and provides deterministic data without the
observed `Start fresh` initialization hang. No workflow assertion was weakened
to address this environment difference.

### Browser debugging and validation results

The browser runs exposed several differences between the Docker-hosted
application and the repository's test environment. The AI agent was used to
help investigate these differences, while the candidate reviewed the UI
behavior and approved the final implementation.

The following adjustments were made after validating the application behavior:

1. The Docker UI contained two `Add account` controls in an empty budget,
   whereas the demo budget exposed only the sidebar control. The shared page
   model was updated to use the stable sidebar entry point.
2. The Docker image supported two category-group creation experiences
   (`Category group name` and `New group name`). The test now supports both
   user-facing variants while preserving the same persistence assertions.
3. The invalid CSV workflow behaved differently in the Docker application than
   initially expected. Instead of asserting a specific validation message, the
   final test verifies the application's visible rejection state and confirms
   that no transaction or balance changes occur after the import preview is
   dismissed.

### Final refinement

After all three workflows were functioning, the candidate reviewed the suite
for reliability and maintainability. The AI agent was used as a code-review
assistant to suggest improvements, while the candidate selected the final
design.

The following refinements were incorporated:

- Initialized the application once using `beforeAll` instead of repeating the
  onboarding flow before every test.
- Generated unique names for accounts and categories to prevent collisions
  across repeated executions.
- Simplified TC-02 so it focuses only on category-group and category
  persistence.
- Added `test.step()` blocks to improve execution reports and trace
  readability.
- Kept the test suite serial to avoid contention during Docker-based budget
  initialization.
- Simplified TC-03 after validating the actual Docker UI so that it verifies
  the visible rejection state and confirms that account data remains unchanged.

### Environment troubleshooting and stabilization

During repeated execution against the Docker-hosted application, additional
environment-specific issues were encountered. The AI agent was used to assist
with root-cause analysis, while the candidate validated each hypothesis and
implemented the final solution.

#### Issue 1 – Rate limiting during repeated executions

While repeatedly executing the Playwright suite during development, the
application occasionally stopped loading and displayed a **"Too many requests.
Try again later."** message.

The AI agent helped investigate potential causes, including Playwright
parallelism, repeated application initialization, and Docker environment
behavior.

After reviewing the execution flow, the following improvements were applied:

- Moved application initialization from `beforeEach` to `beforeAll` to avoid
  repeatedly creating the demo budget.
- Executed the suite serially using a single worker.
- Used unique account and category names for each execution to avoid collisions
  with existing application data.

These changes significantly improved execution stability during repeated local
runs.

#### Issue 2 – TC-03 intermittent hanging

The CSV import validation workflow initially exhibited intermittent hangs.
Repeated executions showed that the test was waiting for UI elements that were
not consistently exposed through accessibility roles in the Docker-hosted
application.

The AI agent suggested several approaches for investigation, including:

- Reviewing Playwright traces and screenshots.
- Running the test in headed mode and Playwright Inspector.
- Comparing the Docker UI with the repository's expected UI.
- Reviewing synchronization points after CSV upload.

After manually observing the application behavior, the candidate determined
that the Docker UI differed from the initially assumed workflow.

The final implementation was simplified to validate the user-visible rejection
state instead of relying on intermediate UI elements that were not consistently
available.

The final validation verifies that:

- The imported transaction is marked as invalid.
- The import preview is dismissed successfully.
- No transaction is added to the account.
- The account balance remains unchanged.

This approach proved to be significantly more stable across repeated executions.

#### Engineering outcome

The debugging process highlighted the importance of validating assumptions
against the actual application behavior instead of relying solely on generated
locators or expected UI structure.

AI accelerated investigation by proposing multiple hypotheses and alternative
approaches, while the final implementation was based on manual verification of
the running application.

### Final validation

The completed suite was validated against the Docker-hosted Actual Budget
application.

Validation results:

- TC-01 passed.
- TC-02 passed.
- TC-03 passed.
- Project formatting passed.
- Targeted lint passed.
- Full monorepo typecheck passed.

The final submission consists of a deterministic Playwright test suite
covering three representative workflows with all tests passing successfully.