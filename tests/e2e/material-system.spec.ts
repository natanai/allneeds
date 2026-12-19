import { test, expect, routeReviewedSharedStrategies } from './fixtures';
import { themeRoleMetadata } from '../../src/features/customizer/customizerSettings';

test('shared material recipe reaches paper, cards, controls and display without replacing navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await routeReviewedSharedStrategies(page);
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
  const materials = panel.getByLabel('Edit appearance', { exact: true });
  await expect(materials).toHaveAttribute('data-ui-owner','SelectField');
  await materials.selectOption('Materials');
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
  for (const preset of ['Classic','Win95']) {
    await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
    await expect(page.locator('html')).toHaveAttribute('data-theme-surfaces','panels');
  }
  await panel.getByLabel('Preset',{exact:true}).selectOption('Classic');
  await panel.locator('summary:text-is("Advanced")').click();
  await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Layout');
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

test('one display color reaches the home device, feed fields and journal graph across reload', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByLabel('Primary navigation magnets');
  await nav.getByRole('button', {name:'Customizer', exact:true}).click();
  const panel = page.getByRole('dialog', {name:'Customizer'});
  await panel.locator('summary:text-is("Advanced")').click();
  await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Materials');
  await panel.getByLabel('Display and field color source').selectOption('custom');
  const hex = panel.getByLabel('Display and field color hex');
  await hex.fill('#20252B');
  await hex.press('Enter');
  await panel.getByRole('button',{name:'Close customizer'}).click();
  await expect(page.locator('main [data-shortcut-art]').first()).toHaveCSS('background-color','rgb(32, 37, 43)');
  await page.goto('/feed');
  await expect(page.locator('main select[data-material-role="field"]').first()).toHaveCSS('background-color','rgb(32, 37, 43)');
  await page.goto('/inventory/journal');
  await expect(page.locator('[data-material="e-ink"] [data-material-role="readout"]').first()).toHaveCSS('background-color','rgb(32, 37, 43)');
  await expect(page.locator('html')).toHaveCSS('--shortcut-insert','#20252B');
});

for(const width of [390,1280])test('wheel icon and categorical plot share actual palette and readable ink at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.goto('/feelings');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const trigger=page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Customizer',exact:true});
  await trigger.focus();await trigger.press('Enter');
  const panel=page.getByRole('dialog',{name:'Customizer'});
  await panel.getByLabel('Preset',{exact:true}).selectOption('Default');
  // Use the actual palette inputs, not DOM overrides. Strong dark and light
  // pigments require different contrasting label ink.
  const positive=panel.getByLabel(themeRoleMetadata.positive.ariaLabel, {exact:true});
  const read=async(hex:string)=>{
    await positive.fill(hex);await expect(positive).toHaveValue(hex);await positive.press('Enter');
    await panel.getByRole('button',{name:'Close customizer'}).click();
    const mark=page.getByRole('link',{name:'Open interactive emotions wheel',exact:true});
    await expect(mark.locator('[data-ui-owner="PlotSector"]')).toHaveCount(5);
    const icon=await mark.locator('[data-ui-owner="PlotSector"][data-plot-category="positive"]').evaluate(el=>getComputedStyle(el).fill);
    await mark.click();
    const wheel=page.getByRole('img',{name:'Interactive emotion and feeling wheel'});
    const sectors=wheel.locator('[data-ui-owner="PlotSector"][data-plot-category="positive"]');
    const labels=wheel.locator('[data-ui-owner="PlotCategoryLabel"][data-plot-category="positive"]');
    await expect(sectors).toHaveCount(13);await expect(labels).toHaveCount(13);
    for(const sector of await sectors.all())await expect(sector).toHaveCSS('fill',icon);
    const inks=await labels.evaluateAll(els=>els.map(el=>getComputedStyle(el).fill));
    expect(new Set(inks).size).toBe(1);
    const rgb='rgb('+[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(', ')+')';
    expect(icon).toBe(rgb);
    const result={icon,ink:inks[0]};
    await page.goto('/feelings');
    await trigger.focus();await trigger.press('Enter');
    return result;
  };
  const dark=await read('#121212');
  const light=await read('#EEEEEE');
  expect(light.icon).not.toBe(dark.icon);
  expect(light.ink).not.toBe(dark.ink);
  await panel.getByRole('button',{name:'Close customizer'}).click();
});
