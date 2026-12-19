import { expect, test } from './fixtures';

for (const width of [320, 390, 768, 1024, 1280]) {
  test(`observation text notes stay within the writing column at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/observations');
    await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
    const editor = page.locator('#observation-text');
    await editor.fill('Today');
    const toggle = page.getByRole('button', { name: /notes \(1\)/i });
    await toggle.click();
    const notes = page.getByRole('complementary', { name: 'Observation text notes' });
    await expect(notes).toBeVisible();
    await expect(notes.getByRole('heading', { name: 'Text notes' })).toBeVisible();
    const phrase = notes.getByRole('button', { name: '“Today”' });
    await expect(phrase).toBeVisible();
    const bounds = await notes.evaluate(el => {
      const panel = el.getBoundingClientRect();
      const column = el.closest('[data-observation-editor]')!.getBoundingClientRect();
      const heading = el.querySelector('h3')!.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el.querySelector('h3')!);
      const text = range.getBoundingClientRect();
      const clip = el.closest('[data-testid="observation-workspace-main"]')!.getBoundingClientRect();
      return { panelLeft: panel.left, panelRight: panel.right, columnLeft: column.left,
        columnRight: column.right, headingLeft: heading.left, textLeft: text.left,
        clipLeft: clip.left, clientWidth: el.clientWidth, scrollWidth: el.scrollWidth };
    });
    expect(bounds.panelLeft).toBeGreaterThanOrEqual(bounds.columnLeft - 1);
    expect(bounds.panelRight).toBeLessThanOrEqual(bounds.columnRight + 1);
    expect(bounds.headingLeft).toBeGreaterThanOrEqual(bounds.clipLeft - 1);
    expect(bounds.textLeft).toBeGreaterThanOrEqual(bounds.panelLeft);
    expect(bounds.scrollWidth).toBeLessThanOrEqual(bounds.clientWidth + 1);
    await phrase.click();
    await expect(page.getByLabel('About “Today”')).toBeVisible();
    await notes.getByRole('button', { name: 'Close text notes' }).click();
    await expect(notes).toHaveCount(0);
    await expect(editor).toHaveText('Today');
  });
}
