import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

async function startAtWords(page: Page) {
  await page.goto('/alexithymia-support');
  await page.getByRole('button', { name: 'Start check-in', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Continue to words', exact: true }).click();
  await page.getByRole('radio', { name: 'All words', exact: true }).click();
}

async function keepWord(page: Page, word: string, intensity?: number) {
  await page.getByRole('searchbox', { name: 'Search feelings and other emotion words' }).fill(word);
  if (intensity !== undefined) {
    await page.getByRole('slider', { name: `${word} intensity`, exact: true }).fill(String(intensity));
  } else {
    const toggle = page.getByRole('button', { name: new RegExp(`^${word}, Other emotion word`) });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(page.getByRole('dialog', { name: word, exact: true })).toHaveCount(0);
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 900 },
  { width: 320, height: 568, largeText: true },
]) {
  test(`Needs is a separate step with explicit choices and feeling recap magnets at ${viewport.width}px${viewport.largeText ? ' with doubled text' : ''}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startAtWords(page);
    if (viewport.largeText) await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await keepWord(page, 'Calm', 5);
    await keepWord(page, 'Tired', 8);
    await keepWord(page, 'Gratitude');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'What matters to you here?', exact: true })).toBeFocused();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '4');
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '5');
    await expect(page.getByRole('button', { name: 'Build sentence', exact: true })).toHaveCount(0);
    const suggestions = page.getByLabel('Possible Needs from your Feelings', { exact: true });
    await expect(suggestions.getByRole('button')).toHaveCount(8);
    const prompt = page.getByRole('heading', { name: 'Tap any needs you connect with.', exact: true });
    await expect(prompt).toBeInViewport();
    const count = page.locator('output[aria-live="polite"]').filter({ hasText: /^\d+ selected$/ });
    await expect(count).toHaveText('0 selected');
    await expect(count).toHaveAttribute('data-ui-role', 'readout');
    expect((await count.boundingBox())!.y).toBeLessThan((await suggestions.boundingBox())!.y);
    const rest = suggestions.getByRole('button', { name: 'Rest, possible Need, From Calm, Tired', exact: true });
    await expect(rest).toHaveAttribute('aria-pressed', 'false');
    const restToggle = suggestions.getByRole('button', { name: /^Rest, possible Need,/ });
    const box = restToggle.locator('[data-ui-owner="SelectionMark"]');
    await expect(box).toBeVisible();
    await expect(box).toHaveCSS('border-top-style', 'solid');
    await expect(box.locator('svg')).toHaveCount(0);
    const dimensions = () => restToggle.evaluate(el => [el.offsetWidth, el.offsetHeight]);
    const before = await dimensions();
    if (viewport.largeText) {
      const labelWidth = await restToggle.locator('[data-magnet-label]').evaluate(el => el.offsetWidth);
      expect(labelWidth).toBeGreaterThan(before[0]! * .6);
    }
    await rest.click();
    await expect(suggestions.getByRole('button', { name: 'Rest, possible Need, From Calm, Tired, selected', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(count).toHaveText('1 selected');
    await expect(box.locator('[data-glyph="check"]')).toBeVisible();
    expect(await dimensions()).toEqual(before);
    await box.click();
    await expect(rest).toHaveAttribute('aria-pressed', 'false');
    await expect(count).toHaveText('0 selected');
    await expect(box.locator('svg')).toHaveCount(0);
    await rest.press('Space');
    await expect(count).toHaveText('1 selected');
    await page.getByRole('button', { name: 'Add Needs', exact: true }).click();
    const picker = page.getByRole('dialog', { name: 'What matters to you here?', exact: true });
    await picker.getByRole('searchbox').fill('Understanding');
    await picker.getByRole('button', { name: 'Understanding', exact: true }).click();
    await picker.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(count).toHaveText('2 selected');
    await expect(page.getByText('Choose any Needs that fit. You can add others or skip this step.')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Skip', exact: true })).toHaveCount(0);
    const chosen = page.getByRole('region',{name:'Your Needs',exact:true});
    await expect(chosen.locator('[data-ui-owner="PrintedRow"]')).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Continue to your words', exact: true })).toBeInViewport();
    for (const name of ['Continue to your words']) {
      const bounds = await page.getByRole('button', { name, exact: true }).boundingBox();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
    await page.getByRole('article').evaluate((element) => { element.scrollTop = 0; window.scrollTo(0, 0); });
    await page.screenshot({ path: `test-results/needs-step-${viewport.width}${viewport.largeText ? '-large' : ''}.png` });
    await page.getByRole('button', { name: 'Continue to your words', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Your check-in', exact: true })).toBeFocused();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '5');
    const recap = page.getByRole('region', { name: 'Your feeling words', exact: true });
    const wordBoard = recap.getByLabel('Selected feeling words; show descriptions', { exact: true });
    await expect(wordBoard).toHaveAttribute('data-ready', 'true');
    await expect(wordBoard.getByRole('switch')).toBeChecked();
    await expect(wordBoard.getByRole('button')).toHaveCount(3);
    const calm = wordBoard.getByRole('button', { name: 'Calm, Feeling, Fits · Intensity 5/10, show description', exact: true });
    await expect(calm).toBeVisible();
    await expect(wordBoard.getByRole('button', { name: 'Tired, Feeling, Fits · Intensity 8/10, show description', exact: true })).toBeVisible();
    await expect(wordBoard.getByRole('button', { name: 'Gratitude, Other emotion word, Fits, show description', exact: true })).toBeVisible();
    await calm.focus();
    await page.keyboard.press('Enter');
    const preview = page.getByRole('dialog', { name: 'Calm', exact: true });
    await expect(preview).toBeVisible();
    await expect(preview.getByRole('group', { name: 'Does Calm fit?', exact: true })).toHaveCount(0);
    await expect(preview.getByRole('button', { name: 'Fits', exact: true })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(calm).toBeFocused();
    await expect(page.getByRole('button', { name: /^Move .* (earlier|later)$/ })).toHaveCount(0);
    await page.getByRole('article').evaluate((element) => { element.scrollTop = 0; window.scrollTo(0, 0); });
    await page.screenshot({ path: `test-results/check-in-recap-${viewport.width}${viewport.largeText ? '-large' : ''}.png` });
    await expect(page.getByRole('button', { name: 'Build sentence', exact: true })).toHaveCount(0);
    const statement = page.getByRole('textbox', { name: 'Your statement', exact: true });
    await expect(statement).toHaveValue('I feel calm, I feel tired, and I feel gratitude because I need rest and understanding.');
    await statement.fill('These are my own words.');
    await page.getByRole('button', { name: 'Edit Needs', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'What matters to you here?', exact: true })).toBeFocused();
    await page.getByRole('button', { name: 'Remove Understanding', exact: true }).click();
    await page.getByRole('button', { name: 'Continue to your words', exact: true }).click();
    await expect(statement).toHaveValue('These are my own words.');
    await expect(page.getByRole('button', { name: 'Rest, selected Need, open ways to support it', exact: true })).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'Continue previous check-in', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Your check-in', exact: true })).toBeVisible();
    await expect(statement).toHaveValue('These are my own words.');
    await expect(calm).toBeVisible();
  });
}

test('Needs can be skipped with no word, without inventing a Need or losing history navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startAtWords(page);
  await page.getByRole('button', { name: 'Continue without a word', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'What matters to you here?', exact: true })).toBeVisible();
  await expect(page.getByText('No Need suggestions from these choices.', { exact: false })).toBeVisible();
  await expect(page.getByText('Tap any needs you connect with.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Continue to your words', exact: true }).click();
  await page.getByRole('button', { name: 'Build sentence', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Your statement', exact: true })).toHaveValue('I’m not sure what I feel yet.');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'What matters to you here?', exact: true })).toBeFocused();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Possible words', exact: true })).toBeFocused();
  await page.goForward();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '4');
  await expect.poll(() => page.evaluate(() => {
    const draft = JSON.parse(localStorage.getItem('allneeds.v2.alexithymia.draft') ?? 'null')?.data;
    return draft ? { stage: draft.stage, selectedNeeds: draft.selectedNeeds } : null;
  })).toEqual({ stage: 4, selectedNeeds: [] });
});
