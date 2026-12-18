import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

async function openWordStep(page: Page) {
  await page.goto('/alexithymia-support');
  await page.getByRole('button', { name: 'Start check-in' }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Continue to words' }).click();
}

async function expectWordControlsInsideMainPane(page: Page) {
  const filters = page.getByRole('radiogroup', { name: 'Word view' });
  const sidebar = page.locator('aside[aria-label="Your word choices"]');

  await expect(filters).toBeVisible();
  await expect(sidebar).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Matches' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'All words' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'My words' })).toBeVisible();

  await expect.poll(async () => {
    const [filterBox, sidebarBox] = await Promise.all([
      filters.boundingBox(),
      sidebar.boundingBox(),
    ]);
    if (!filterBox || !sidebarBox) return false;
    return filterBox.x + filterBox.width <= sidebarBox.x + 1;
  }).toBe(true);
}

test('desktop word filters never run underneath the Your words sidebar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openWordStep(page);
  const choices = page.getByRole('complementary', { name: 'Your word choices' });
  await expect(choices).toBeHidden();
  await page.getByRole('searchbox', { name: 'Search feelings and other emotion words' }).fill('Fear');
  await page.getByRole('button', { name: /^Fear, Feeling/ }).click();
  const detail = page.getByRole('dialog', { name: 'Fear', exact: true });
  await detail.getByRole('slider', { name: 'Fear intensity' }).fill('7');
  await detail.getByRole('button', { name: 'Close Fear', exact: true }).click();
  await expect(choices).toContainText('Fear');
  await expectWordControlsInsideMainPane(page);

  await page.setViewportSize({ width: 1024, height: 900 });
  await expectWordControlsInsideMainPane(page);
});
