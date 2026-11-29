import { test, expect } from './fixtures';

test('shared material recipe reaches paper, cards, controls and display without replacing navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/needs/connection');
  const nav = page.getByLabel('Primary navigation magnets');
  await expect(nav).toBeVisible();
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme-surfaces','adaptive');
  const paper = page.locator('main [data-material-role="paper"]').first();
  await expect(paper).toBeVisible();
  const before = await paper.evaluate(el => getComputedStyle(el).boxShadow);
  await nav.getByRole('button',{name:'Customizer'}).click();
  const panel = page.getByRole('dialog',{name:'Customizer'});
  await panel.locator('summary:text-is("Advanced")').click();
  await panel.getByRole('radio',{name:'Materials',exact:true}).check();
  const strength = panel.getByRole('slider',{name:'Material shadow strength',exact:true});
  await strength.fill('0');
  await expect(paper).toHaveCSS('box-shadow','none');
  await expect(page.locator('[data-strategy-deck] [data-position="active"]')).toHaveCSS('box-shadow','none');
  await strength.fill('75');
  expect(await paper.evaluate(el => getComputedStyle(el).boxShadow)).not.toBe(before);
  await expect(page.locator('[data-strategy-deck] [data-position="active"]')).not.toHaveCSS('box-shadow','none');
  await panel.getByRole('button',{name:'Close customizer'}).click();
  await page.goto('/observations');
  await expect(nav).toBeVisible();
  await expect(root).toHaveAttribute('data-theme-surfaces','adaptive');
  await expect(page.locator('[data-material-role="writing-surface"]')).toBeVisible();
  await page.goto('/inventory/journal');
  await expect(nav).toBeVisible();
  await expect(page.locator('[data-material-role="readout"]').first()).toBeVisible();
  await expect(root).toHaveCSS('--material-card-shadow', /rgb/);
});

test('all previous presets use original panels and physical arrangement is editable', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByLabel('Primary navigation magnets');
  await nav.getByRole('button',{name:'Customizer'}).click();
  const panel = page.getByRole('dialog',{name:'Customizer'});
  for (const preset of ['Classic','Refrigerator','Pixel Art','Matrix','Blueprint','Win95']) {
    await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
    await expect(page.locator('html')).toHaveAttribute('data-theme-surfaces','panels');
  }
  await panel.getByLabel('Preset',{exact:true}).selectOption('Classic');
  await panel.locator('summary:text-is("Advanced")').click();
  await panel.getByRole('radio',{name:'Layout',exact:true}).check();
  await panel.getByLabel('Surface arrangement').selectOption('adaptive');
  await expect(page.locator('html')).toHaveAttribute('data-theme-surfaces','adaptive');
  await panel.getByRole('button',{name:'Close customizer'}).click();
  await page.goto('/needs');
  await expect(nav).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('data-page-surface','objects');
});

test('physical reference sheets have one material face and keep the original panel composition editable', async ({ page }) => {
  await page.goto('/needs/connection');
  const sheet = page.locator('[data-material-group="sheet"]');
  const evidence = sheet.locator('[data-material-part="body"]');
  await expect(sheet).toHaveCSS('display', 'grid');
  await expect(evidence).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(evidence).toHaveCSS('box-shadow', 'none');
  await evidence.getByText('Details', { exact: false }).first().click();
  await expect(evidence.locator('details').first()).toHaveAttribute('open', '');
  await page.getByLabel('Primary navigation magnets').getByRole('button', {name:'Customizer', exact:true}).click();
  const panel = page.getByRole('dialog', {name:'Customizer'});
  await panel.getByLabel('Preset', {exact:true}).selectOption('Classic');
  await panel.getByRole('button', {name:'Close customizer'}).click();
  await expect(sheet).toHaveCSS('display','contents');
  await expect(evidence).not.toHaveCSS('background-color','rgba(0, 0, 0, 0)');
});
