import { expect, test } from '@playwright/test';

test('manual return lifecycle: create, list, filter, status, archive, unarchive, edit, delete', async ({ page }) => {
  const listPage = page.locator('app-return-list');
  const editPage = page.locator('app-return-edit');
  const detailPage = page.locator('app-return-detail');

  await page.goto('/');
  await expect(listPage.getByText('No active returns')).toBeVisible();

  // Create a return
  await listPage.getByLabel('Add return').click();
  await expect(editPage.getByText('Add return')).toBeVisible();

  await editPage.locator('ion-input[formcontrolname="shopName"] input').fill('Zalando');
  await editPage.locator('ion-input[formcontrolname="trackingCode"] input').fill('00340434161094042557');
  await expect(editPage.getByText('Auto-detected: DHL Paket / Retoure')).toBeVisible();
  await editPage.locator('ion-textarea[formcontrolname="description"] textarea').fill('Winter boots');
  await editPage.locator('ion-input[formcontrolname="refundAmount"] input').fill('89.50');
  await editPage.locator('ion-input[formcontrolname="returnDeadline"] input').fill('2026-12-31');
  await editPage.locator('ion-select[formcontrolname="barcodeType"]').click();
  await page.getByRole('radio', { name: 'QR Code' }).click();
  await expect(page.locator('ion-popover')).toBeHidden();

  await editPage.getByRole('button', { name: 'Save' }).first().click();

  // Detail page shows created return with drop-off barcode preview, auto-detected carrier, copy code, and open tracking
  await expect(detailPage.getByText('00340434161094042557')).toBeVisible();
  await expect(detailPage.getByLabel('Present drop-off barcode')).toBeVisible();
  await detailPage.getByLabel('Present drop-off barcode').click();
  await expect(page.locator('ion-modal .presentation-image')).toBeVisible();
  await page.locator('ion-modal').getByLabel('Close').click();
  await expect(page.locator('ion-modal')).toBeHidden();
  await expect(detailPage.getByText('DHL Paket / Retoure')).toBeVisible();
  await expect(detailPage.getByText('Winter boots')).toBeVisible();
  await expect(detailPage.getByText('89.50 EUR')).toBeVisible();
  await expect(detailPage.getByLabel('Copy tracking code')).toBeVisible();
  await expect(detailPage.getByLabel('Refresh status')).toBeVisible();
  await expect(detailPage.getByRole('button', { name: 'Open tracking page' })).toBeVisible();

  // Change status on detail page
  await detailPage.locator('ion-select').click();
  await page.getByRole('radio', { name: 'Dropped off' }).click();
  await expect(detailPage.locator('ion-select')).toContainText('Dropped off');

  // Edit return (including barcode type and verifying top-bar delete button)
  await detailPage.getByLabel('Edit').click();
  await expect(editPage.getByText('Edit return')).toBeVisible();
  await expect(editPage.locator('ion-header').getByLabel('Delete')).toBeVisible();
  await editPage.locator('ion-input[formcontrolname="shopName"] input').fill('Zalando DE');
  await editPage.locator('ion-select[formcontrolname="barcodeType"]').click();
  await page.getByRole('radio', { name: 'Code 128' }).click();
  await expect(page.locator('ion-popover')).toBeHidden();
  await editPage.getByRole('button', { name: 'Save' }).first().click();
  await expect(detailPage.getByText('Zalando DE')).toBeVisible();
  await expect(detailPage.getByLabel('Present drop-off barcode')).toBeVisible();

  // Navigate back to list and verify carrier ribbon, search, status filter, and one-tap tracking button
  await page.goto('/');
  await expect(listPage.getByText('Zalando DE')).toBeVisible();
  const dhlRow = listPage.locator('ion-list ion-item.has-carrier-ribbon', { hasText: 'Zalando DE' });
  await expect(dhlRow).toHaveCSS('border-left-color', 'rgb(255, 204, 0)');
  await expect(listPage.locator('ion-badge', { hasText: 'Dropped off' })).toBeVisible();
  await expect(listPage.getByLabel('Open tracking')).toBeVisible();

  // Switch theme in Settings, then navigate to Settings → Carriers to customize DHL ribbon and API key
  await listPage.getByLabel('Settings').click();
  const settingsPage = page.locator('app-settings');
  await expect(settingsPage.getByText('Appearance')).toBeVisible();
  await settingsPage.locator('ion-select').click();
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.locator('ion-popover')).toBeHidden();
  await expect(page.locator('html')).toHaveClass(/ion-palette-dark/);
  await settingsPage.locator('ion-select').click();
  await page.getByRole('radio', { name: 'Light' }).click();
  await expect(page.locator('ion-popover')).toBeHidden();
  await expect(page.locator('html')).not.toHaveClass(/ion-palette-dark/);

  await settingsPage.locator('ion-item', { hasText: 'Carriers' }).click();
  const carrierSettingsPage = page.locator('app-carrier-settings');
  await expect(carrierSettingsPage.getByText('Carrier ribbons & images')).toBeVisible();
  await carrierSettingsPage.locator('ion-item[button]', { hasText: 'DHL Paket / Retoure' }).click();
  const appearanceModal = page.locator('app-carrier-appearance-modal');
  await expect(appearanceModal).toBeVisible();
  await appearanceModal.getByRole('button', { name: '#DC0032' }).click();
  await appearanceModal.getByLabel('Close').click();
  await expect(appearanceModal).toBeHidden();

  await carrierSettingsPage.locator('ion-input input').fill('test-dhl-key');
  await carrierSettingsPage.getByRole('button', { name: 'Save' }).click();
  await expect(carrierSettingsPage.getByText('Configured locally')).toBeVisible();
  await carrierSettingsPage.getByRole('button', { name: 'Clear' }).click();
  await expect(carrierSettingsPage.getByText('Not configured')).toBeVisible();

  await carrierSettingsPage.locator('ion-back-button').click();
  await expect(settingsPage.getByText('Appearance')).toBeVisible();
  await settingsPage.locator('ion-back-button').click();
  await expect(dhlRow).toHaveCSS('border-left-color', 'rgb(220, 0, 50)');

  await listPage.locator('ion-searchbar input').fill('boots');
  await expect(listPage.getByText('Zalando DE')).toBeVisible();

  await listPage.locator('ion-searchbar input').fill('nonexistent');
  await expect(listPage.getByText('No matching returns')).toBeVisible();

  await listPage.locator('ion-searchbar input').fill('');
  await expect(listPage.getByText('Zalando DE')).toBeVisible();

  // Status filter
  await listPage.locator('ion-select').click();
  await page.getByRole('radio', { name: 'Refunded' }).click();
  await expect(page.locator('ion-popover')).toBeHidden();
  await expect(listPage.getByText('No matching returns')).toBeVisible();

  await listPage.locator('ion-select').click();
  await page.getByRole('radio', { name: 'Dropped off' }).click();
  await expect(page.locator('ion-popover')).toBeHidden();
  await expect(listPage.getByText('Zalando DE')).toBeVisible();

  // Archive and verify in Archived segment
  await listPage.getByText('Zalando DE').click();
  await detailPage.getByRole('button', { name: 'Archive' }).click();
  await expect(detailPage.getByRole('button', { name: 'Unarchive' })).toBeVisible();

  await page.goto('/');
  await expect(listPage.getByText('No active returns')).toBeVisible();

  await listPage.locator('ion-segment-button[value="archived"]').click();
  await expect(listPage.getByText('Zalando DE')).toBeVisible();

  // Unarchive, then delete
  await listPage.getByText('Zalando DE').click();
  await detailPage.getByRole('button', { name: 'Unarchive' }).click();
  await expect(detailPage.getByRole('button', { name: 'Archive' })).toBeVisible();

  await expect(detailPage.locator('.actions').getByRole('button', { name: 'Delete' })).toHaveCount(0);
  await detailPage.locator('ion-header').getByLabel('Delete').click();
  await page.locator('ion-alert button', { hasText: 'Delete' }).click();

  await expect(listPage.getByText('No archived returns')).toBeVisible();
  await listPage.locator('ion-segment-button[value="active"]').click();
  await expect(listPage.getByText('No active returns')).toBeVisible();
});
