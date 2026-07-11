import { join } from 'node:path';

import type { BrowserContext, Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { Navigation } from './page-models/navigation';

test.describe('QE take-home workflows', () => {
  test.describe.configure({
    mode: 'serial',
    timeout: 120_000,
    retries: 0,
  });

  let context: BrowserContext;
  let page: Page;
  let navigation: Navigation;
  let configurationPage: ConfigurationPage;

  const runId = Date.now();

  const testData = {
    checkingAccount: `QE Checking ${runId}`,
    categoryGroup: `Quality of Life ${runId}`,
    category: `Learning ${runId}`,
    invalidImportAccount: `Invalid Import Account ${runId}`,
  };

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext();
    page = await context.newPage();

    navigation = new Navigation(page);
    configurationPage = new ConfigurationPage(page);

    await test.step('Initialize the Actual test budget', async () => {
      await page.goto('/');

      const createTestFileButton = page.getByRole('button', {
        name: 'Create test file',
        exact: true,
      });

      const changeServerLink = page.getByRole('link', {
        name: 'Change',
        exact: true,
      });

      await expect(
        createTestFileButton.or(changeServerLink),
      ).toBeVisible({
        timeout: 30_000,
      });

      if (await createTestFileButton.isVisible()) {
        await configurationPage.createTestFile();
      } else {
        await changeServerLink.click();
        await configurationPage.clickOnNoServer();
        await configurationPage.createDemoFile();
      }
    });
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test(
    'TC-01 creates an account and records a categorized expense',
    async () => {
      const accountPage = await test.step(
        'Create an on-budget checking account',
        async () => {
          await navigation.goToAccountPage('All accounts');

          return navigation.createAccount({
            name: testData.checkingAccount,
            offBudget: false,
            balance: 1000,
          });
        },
      );

      await test.step(
        'Verify the starting balance transaction',
        async () => {
          await expect(accountPage.accountName).toHaveText(
            testData.checkingAccount,
          );

          const startingBalance =
            accountPage.getNthTransaction(0);

          await expect(startingBalance.payee).toHaveText(
            'Starting Balance',
          );

          await expect(startingBalance.category).toHaveText(
            'Starting Balances',
          );

          await expect(startingBalance.credit).toHaveText(
            '1,000.00',
          );

          await expect(startingBalance.debit).toHaveText('');

          await expect(accountPage.accountBalance).toHaveText(
            '1,000.00',
          );
        },
      );

      await test.step('Record a categorized expense', async () => {
        await accountPage.createSingleTransaction({
          payee: 'Neighborhood Market',
          category: 'Food',
          debit: '125.50',
        });
      });

      await test.step(
        'Verify the expense and updated account balance',
        async () => {
          const expense = accountPage.getNthTransaction(0);

          await expect(expense.payee).toHaveText(
            'Neighborhood Market',
          );

          await expect(expense.category).toHaveText('Food');
          await expect(expense.debit).toHaveText('125.50');
          await expect(expense.credit).toHaveText('');

          await expect(accountPage.accountBalance).toHaveText(
            '874.50',
          );
        },
      );
    },
  );

  test(
    'TC-02 persists a new category group and category after reload',
    async () => {
      const budgetPage = await test.step(
        'Open the budget page',
        async () => navigation.goToBudgetPage(),
      );

      await test.step('Create a category group', async () => {
        await page
          .getByRole('button', {
            name: 'Add group',
          })
          .click();

        const groupNameInput = page.getByPlaceholder(
          /^(Category group name|New group name)$/,
        );

        await expect(groupNameInput).toBeVisible();
        await groupNameInput.fill(testData.categoryGroup);

        const placeholder =
          await groupNameInput.getAttribute('placeholder');

        if (placeholder === 'New group name') {
          await groupNameInput.press('Enter');
        } else {
          await page
            .getByRole('button', {
              name: 'Add',
              exact: true,
            })
            .click();
        }

        await expect(
          budgetPage.budgetTable.getByText(
            testData.categoryGroup,
            {
              exact: true,
            },
          ),
        ).toBeVisible();
      });

      await test.step(
        'Create a category inside the new group',
        async () => {
          const categoryGroup =
            budgetPage.budgetTable.getByText(
              testData.categoryGroup,
              {
                exact: true,
              },
            );

          await categoryGroup.hover();

          await page
            .getByRole('button', {
              name: 'Add category',
            })
            .click();

          const categoryNameInput =
            page.getByPlaceholder('New category name');

          await expect(categoryNameInput).toBeVisible();
          await categoryNameInput.fill(testData.category);
          await categoryNameInput.press('Enter');

          await expect(
            budgetPage.budgetTable
              .getByTestId('category-name')
              .filter({
                hasText: testData.category,
              }),
          ).toBeVisible();
        },
      );

      await test.step(
        'Reload and verify the group and category persist',
        async () => {
          await page.reload();
          await budgetPage.waitFor();

          await expect(
            budgetPage.budgetTable.getByText(
              testData.categoryGroup,
              {
                exact: true,
              },
            ),
          ).toBeVisible();

          await expect(
            budgetPage.budgetTable
              .getByTestId('category-name')
              .filter({
                hasText: testData.category,
              }),
          ).toBeVisible();
        },
      );
    },
  );

  test(
    'TC-03 rejects a CSV transaction with an invalid date',
    async () => {
      const accountPage = await test.step(
        'Create an empty account for CSV import',
        async () => {
          await navigation.goToAccountPage('All accounts');

          return navigation.createAccount({
            name: testData.invalidImportAccount,
            offBudget: false,
            balance: 0,
          });
        },
      );

      await test.step(
        'Verify the account has no transactions',
        async () => {
          await expect(accountPage.accountName).toHaveText(
            testData.invalidImportAccount,
          );

          await expect(
            accountPage.transactionTableRow,
          ).toHaveCount(0);

          await expect(accountPage.accountBalance).toHaveText(
            '0.00',
          );
        },
      );

      await test.step(
        'Select a CSV containing an invalid date',
        async () => {
          const [fileChooser] = await Promise.all([
            page.waitForEvent('filechooser'),
            page
              .getByRole('button', {
                name: 'Import',
                exact: true,
              })
              .click(),
          ]);

          await fileChooser.setFiles(
            join(__dirname, 'data/invalid-date.csv'),
          );
        },
      );

      await test.step(
        'Verify the invalid transaction is rejected in the CSV preview',
        async () => {

          const invalidStatus = page.getByText('Invalid', {
            exact: true,
          });

          await expect(invalidStatus).toBeVisible();

          await page.keyboard.press('Escape');
        },
      );

      await test.step(
        'Verify account data remains unchanged',
        async () => {
          await expect(
            accountPage.transactionTable.getByText(
              'Invalid Transaction',
              {
                exact: true,
              },
            ),
          ).toHaveCount(0);

          await expect(
            accountPage.transactionTableRow,
          ).toHaveCount(0);

          await expect(accountPage.accountBalance).toHaveText(
            '0.00',
          );
        },
      );
    },
  );
});