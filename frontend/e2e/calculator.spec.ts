import { expect, test } from '@playwright/test';

test('evaluates a keypad expression and records it in history', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: '6', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: '5', exact: true }).click();

  await expect(page.getByTestId('calculator-result')).toHaveText('= 11');
  await expect(page.getByRole('button', { name: /6\+5/ })).toBeVisible();
});

test('evaluates sine in degrees from the scientific keypad', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'Scientific', exact: true }).click();
  await page.getByRole('button', { name: 'Sine', exact: true }).click();
  await page.getByRole('button', { name: '3', exact: true }).click();
  await page.getByRole('button', { name: '0', exact: true }).click();
  await page.getByRole('button', { name: 'Right parenthesis' }).click();

  await expect(page.getByTestId('calculator-result')).toHaveText('= 0.5');
  await expect(page.getByTestId('angle-mode-indicator')).toHaveText('DEG');
});

test('shows the API error for division by zero', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: '5', exact: true }).click();
  await page.getByRole('button', { name: 'Divide' }).click();
  await page.getByRole('button', { name: '0', exact: true }).click();

  await expect(page.getByRole('alert')).toHaveText('Cannot divide by zero');
  await expect(page.getByLabel('Mathematical expression')).toHaveValue('5/0');
});

test('does not call the API for an unfinished expression', async ({ page }) => {
  let evaluateCalls = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/evaluate')) {
      evaluateCalls += 1;
    }
  });

  await page.goto('/');
  await page.getByRole('button', { name: '6', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();

  await expect(page.getByLabel('Mathematical expression')).toHaveValue('6+');
  await page.waitForTimeout(400);

  expect(evaluateCalls).toBe(0);
  await expect(page.getByTestId('calculator-result')).toHaveText('');
  await expect(page.getByText('No calculations yet')).toBeVisible();
});
