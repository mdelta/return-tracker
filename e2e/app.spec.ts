import { expect, test } from '@playwright/test';

test('renders the Return Tracker shell page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Return Tracker')).toBeVisible();
  await expect(page.getByText('No returns yet')).toBeVisible();
});
