import type { Locator } from '@playwright/test';
import { appearanceChoices, appearanceColors, appearanceRanges, controlGroups, isColor, isRange, letteringTargets, shortcutTargets, type AppearanceKey, type AppearanceOptions } from '../../src/features/customizer/appearanceOptions';
import { themeRoleMetadata, type ThemeValues } from '../../src/features/customizer/customizerSettings';
import { themePresets } from '../../src/features/customizer/themePresets';
import { openInventoryOptions, expect, test, routeReviewedSharedStrategies } from './fixtures';

test('navigation stays below presets and a hand-built preset survives reload before React mounts', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/feelings');
  const nav = page.getByLabel('Primary navigation magnets');
  await nav.getByRole('button', { name: 'Customizer' }).click();
  const panel = page.getByRole('dialog', { name: 'Customizer' });
  const preset = panel.getByLabel('Preset', { exact: true });
  await expect(preset).toHaveAttribute('data-ui-owner', 'SelectField');
  await expect(panel.getByRole('textbox', { name: 'Primary emphasis', exact: true })).toHaveAttribute('data-ui-owner', 'Field');
  expect(await preset.evaluate(el => el.closest('section')?.nextElementSibling?.getAttribute('aria-labelledby'))).toBe('navigation-title');
  const journal = panel.getByRole('switch', { name: 'Journal', exact: true });
  await expect(journal).toHaveAttribute('data-ui-owner', 'SwitchControl');
  await journal.locator('..').click();
  await expect(journal).toBeChecked();
  await preset.selectOption('Classic');
  await expect(journal).toBeChecked();
  const advanced = panel.locator('details').filter({ has: page.locator('summary:text-is("Advanced")') }).first();
  await expect(advanced).not.toHaveAttribute('open', '');
  await panel.locator('summary:text-is("Advanced")').click();
  await panel.getByRole('slider', { name: 'Board sheen' }).press('End');
  const gloss = panel.getByLabel('Enamel gloss', { exact: true });
  await expect(gloss).toHaveAttribute('data-ui-owner', 'IntensitySlider');
  await gloss.fill('0');
  const sample = panel.getByRole('img', { name: 'Board finish preview' });
  await expect(sample).toHaveCSS('--enamel-opacity', '0');
  await gloss.fill('67');
  const coating = await sample.evaluate(async el => {
    const light = getComputedStyle(el, '::before');
    const photo = new Image();
    photo.src = light.backgroundImage.slice(5, -2);
    await photo.decode();
    return { width: photo.naturalWidth, repeat: light.backgroundRepeat, opacity: Number(light.opacity), hit: light.pointerEvents };
  });
  expect(coating.width).toBeGreaterThan(0);
  expect(coating.repeat).toBe('no-repeat');
  expect(coating.opacity).toBeGreaterThan(0);
  expect(coating.hit).toBe('none');
  await panel.getByLabel('Board color source').selectOption('custom');
  const customColor = panel.getByLabel('Board color hex');
  await customColor.fill('#325A53');
  await customColor.press('Enter');
  await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Magnets');
  await panel.getByRole('group', { name: 'Magnet shape', exact: true }).getByRole('radio', { name: 'Thin word strips' }).check();
  await panel.getByRole('group', { name: 'Feeling artwork', exact: true }).getByRole('radio', { name: 'Symbol beside word' }).check();
  await panel.getByLabel('Preset name', { exact: true }).fill('My printed symbols');
  await panel.getByRole('button', { name: 'Save preset', exact: true }).click();
  await expect(preset).toHaveValue('My printed symbols');
  await preset.selectOption('Default');
  await preset.selectOption('My printed symbols');
  await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Board');
  await expect(panel.getByLabel('Board color picker')).toHaveValue('#325a53');
  await expect(panel.getByLabel('Board sheen', { exact: true })).toHaveValue('14');
  await expect(journal).toBeChecked();
  await panel.getByRole('button', { name: 'Close customizer' }).click();
  const face = page.locator('main [data-magnet-id="feelings-hurt"]');
  await expect(face).toBeVisible();
  expect(await face.evaluate(el => getComputedStyle(el, '::after').backgroundSize)).toBe('contain');
  await page.route('**/assets/index-*.js', route => route.abort());
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme-artwork', 'stamp');
  await expect(page.locator('html')).toHaveAttribute('data-theme-shape', 'strip');
  await expect(page.locator('html')).toHaveCSS('--board-base', '#325A53');
  await expect(page.locator('html')).toHaveCSS('--enamel-relief', '67%');
  await expect(page.locator('html')).toHaveCSS('--enamel-sheen', '14%');
  await page.unroute('**/assets/index-*.js');
  await page.reload();
  await nav.getByRole('button', { name: 'Customizer' }).click();
  await expect(preset).toHaveValue('My printed symbols');
  await expect(journal).toBeChecked();
});

test('both corner endpoints work across all presets on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto('/needs');
  const nav = page.getByLabel('Primary navigation magnets');
  const panel = page.getByRole('dialog', { name: 'Customizer' });
  const board = page.getByLabel('Needs magnet board', { exact: true });
  for (const { name } of themePresets) {
    await nav.getByRole('button', { name: 'Customizer' }).click();
    await panel.getByLabel('Preset', { exact: true }).selectOption(name);
    for (const key of ['Home', 'End']) {
      await panel.getByLabel(/Corner roundness/).press(key);
      await panel.getByRole('button', { name: 'Close customizer' }).click();
      const state = await nav.evaluate(el => {
        const toggle = el.querySelector('input[role=switch]')!.parentElement!;
        const r = toggle.getBoundingClientRect();
        return { radius: parseFloat(getComputedStyle(el).borderTopLeftRadius), inside: toggle.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth) };
      });
      expect(state, name).toEqual({ radius: key === 'Home' ? 0 : 27, inside: true, overflow: 0 });
      expect(await board.locator('[data-need-slug="connection"]').evaluate(el => getComputedStyle(el, '::after').maskImage)).toContain('connection-constellation');
      await nav.getByRole('button', { name: 'Customizer' }).click();
    }
    await panel.getByRole('button', { name: 'Close customizer' }).click();
  }
});


async function setControl(panel: Locator, key: AppearanceKey, settings: AppearanceOptions) {
  if (isRange(key)) {
    await panel.getByRole('slider', { name: appearanceRanges[key][0], exact: true }).fill(String(settings[key]));
  } else if (isColor(key)) {
    const label = appearanceColors[key][0];
    const value = settings[key];
    await panel.getByLabel(`${label} source`, { exact: true }).selectOption(value.startsWith('#') ? 'custom' : value);
    if (value.startsWith('#')) {
      const hex = panel.getByLabel(`${label} hex`, { exact: true });
      await hex.fill(value);
      await hex.press('Enter');
    }
  } else {
    const [label, choices] = appearanceChoices[key];
    if (Object.keys(choices).length < 4) {
      const text = (choices as Record<string, string>)[settings[key]]!;
      await panel.getByRole('group', { name: label, exact: true }).getByRole('radio', { name: text, exact: true }).check();
    } else await panel.getByRole('combobox', { name: label, exact: true }).selectOption(settings[key]);
  }
}

test('every built-in preset can be reconstructed through the same visible controls', async ({ page }) => {
  test.setTimeout(420_000);
  await page.goto('/');
  await page.getByLabel('Primary navigation magnets').getByRole('button', { name: 'Customizer' }).click();
  const panel = page.getByRole('dialog', { name: 'Customizer' });
  const picker = panel.getByRole('combobox', { name: 'Preset', exact: true });
  await panel.locator('summary:text-is("Advanced")').click();
  const appearance = () => page.locator('html').evaluate(el => ({
    choices: Object.entries(el.dataset).filter(([name]) => name.startsWith('theme')),
    properties: el.style.cssText,
  }));
  for (const target of themePresets) {
    await picker.selectOption(target.name);
    const expected = await appearance();
    await picker.selectOption(target.name === 'Default' ? 'Classic' : 'Default');
    // Arrangement determines which historic controls are still independent.
    await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Layout');
    await setControl(panel, 'surfaces', target.options);
    for (const [section, keys] of Object.entries(controlGroups)) {
      await panel.getByLabel('Edit appearance', { exact: true }).selectOption(section);
      if (section === 'Lettering') {
        for (const [name, letters] of Object.entries(letteringTargets)) {
          await panel.getByRole('radio', { name, exact: true }).check();
          for (const key of letters) await setControl(panel, key, target.options);
        }
      } else if (section === 'Doorways') {
        for (const [name, properties] of Object.entries(shortcutTargets)) {
          await panel.getByRole('group', { name: 'Edit shortcut', exact: true }).getByRole('radio', { name, exact: true }).check();
          for (const key of properties) await setControl(panel, key, target.options);
        }
      } else {
        if (section === 'Magnets') await panel.getByRole('radio', { name: 'Feelings', exact: true }).check();
        for (const key of keys) {
          if (key === 'depth' && target.options.surfaces !== 'panels') continue;
          if (key === 'needInk') await panel.getByRole('radio', { name: 'Needs', exact: true }).check();
          await setControl(panel, key, target.options);
        }
      }
    }
    for (const role of Object.keys(target.values) as (keyof ThemeValues)[]) {
      const hex = panel.getByRole('textbox', { name: themeRoleMetadata[role].ariaLabel, exact: true });
      await hex.fill(target.values[role]);
      await hex.press('Enter');
    }
    await panel.getByLabel(/Corner roundness/).fill(String(target.roundness));
    await expect(picker).toHaveValue(target.name);
    expect(await appearance()).toEqual(expected);
  }
});

test.describe('phone magnet activation', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('a touch opens the Customizer and a Feeling while the board surface stays still', async ({ page }) => {
    await page.goto('/feelings');
    const nav = page.getByLabel('Primary navigation magnets');
    await nav.getByRole('button', { name: 'Customizer' }).tap();
    const panel = page.getByRole('dialog', { name: 'Customizer' });
    await expect(panel.getByRole('switch', { name: 'Check-In', exact: true })).toBeVisible();
    await panel.getByRole('button', { name: 'Close customizer' }).tap();
    const board = page.getByLabel('Feelings magnet board');
    await expect(board.getByRole('switch')).toBeChecked();
    expect(await board.evaluate(el => [el, ...el.querySelectorAll(':scope > [aria-hidden=true]')].every(layer =>
      getComputedStyle(layer).animationName === 'none' && getComputedStyle(layer, '::before').animationName === 'none'))).toBe(true);
    await board.getByRole('link', { name: 'Hurt', exact: true }).tap();
    await expect(page).toHaveURL(/\/feelings\/hurt$/);
  });
});

test('desktop shortcuts, Start and the editable taskbar use the existing pages and controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const nav = page.getByLabel('Primary navigation magnets');
  await nav.getByRole('button', { name: 'Customizer' }).click();
  const panel = page.getByRole('dialog', { name: 'Customizer' });
  const preset = panel.getByLabel('Preset', { exact: true });
  await preset.selectOption('Win95');
  await panel.getByRole('button', { name: 'Close customizer' }).click();
  const dock = page.getByRole('navigation', { name: 'Taskbar' });
  const start = dock.getByRole('button', { name: 'Start' });
  const root = page.locator('html');
  await expect(root).toHaveCSS('--canvas-color', '#008080');
  await expect(root).toHaveCSS('--caption-color', '#000080');
  await expect(page.getByRole('main')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.getByRole('main').getByRole('link', { name: 'Observations', exact: true }).click();
  await expect(page).toHaveURL(/\/observations$/);
  const editor = page.locator('[contenteditable="true"]');
  await expect(editor).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(editor.locator('..')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await start.click();
  const menu = page.getByRole('dialog', { name: 'allneeds.app menu' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Close menu' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('link', { name: 'Home', exact: true })).toBeFocused();
  await expect(menu.getByRole('link', { name: 'Home', exact: true })).toHaveAttribute('data-ui-role', 'command');
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('link', { name: 'Observations', exact: true })).toBeFocused();
  await page.keyboard.press('End');
  await expect(menu.getByRole('button', { name: 'Customize…', exact: false })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(menu.getByRole('link', { name: 'Home', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(menu.getByRole('button', { name: 'Customize…', exact: false })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(start).toBeFocused();
  await start.click();
  await menu.getByRole('link', { name: 'Needs', exact: true }).click();
  const field = page.getByPlaceholder('Search needs');
  await field.fill('connection');
  await expect(page.getByLabel('Needs magnet board').getByRole('link', { name: 'Connection', exact: true })).toBeVisible();
  await dock.getByRole('button', { name: 'Focus Needs' }).click();
  await expect(page.getByRole('main')).toBeFocused();

  await expect(dock.getByRole('button', { name: 'Customize appearance' })).toHaveCount(0);
  await nav.getByRole('button', { name: 'Customizer', exact: true }).click();
  await panel.locator('summary:text-is("Advanced")').click();
  await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Windows');
  await panel.getByLabel('Title bar color source').selectOption('action');
  await panel.getByLabel('Field color source').selectOption('custom');
  const hex = panel.getByLabel('Field color hex');
  await hex.fill('#FFF9D0');
  await hex.press('Enter');
  await panel.getByRole('slider', { name: 'Bevel strength' }).fill('38');
  await panel.getByRole('group', { name: 'Keyboard focus', exact: true }).getByRole('radio', { name: 'Solid outline' }).check();
  await panel.getByRole('group', { name: 'Taskbar', exact: true }).getByRole('radio', { name: 'Top of screen' }).check();
  await panel.getByRole('button', { name: 'Close customizer' }).click();
  await page.reload();
  await expect(field).toHaveCSS('background-color', 'rgb(255, 249, 208)');
  await expect(dock).toHaveCSS('top', '0px');
  await expect(root).toHaveCSS('--caption-color', '#D4D0C8');
  await expect(root).toHaveAttribute('data-theme-focus', 'solid');
  expect(await root.evaluate(el => el.style.getPropertyValue('--bevel-raised'))).toContain('38%');
  await expect(dock.getByRole('button', { name: 'Customize appearance' })).toHaveCount(0);
  await nav.getByRole('button', { name: 'Customizer', exact: true }).click();
  await preset.selectOption('Default');
  await panel.getByRole('button', { name: 'Close customizer' }).click();
  await expect(dock).toHaveCount(0);
  await expect(root).toHaveAttribute('data-theme-caption', 'off');
  await expect(root).toHaveAttribute('data-theme-doors', 'rect');
});

test('physics switch paints only its track, not the touch target', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/needs');
  const board = page.getByLabel('Primary navigation magnets');
  const panel = page.getByRole('dialog', { name: 'Customizer' });
  for (const { name } of themePresets) {
    await board.getByRole('button', { name: 'Customizer' }).click();
    await panel.getByLabel('Preset', { exact: true }).selectOption(name);
    await panel.getByRole('button', { name: 'Close customizer' }).click();
    const control = board.getByRole('switch');
    const label = control.locator('..');
    const paint = await label.evaluate(el => {
      const style = getComputedStyle(el);
      const track = el.querySelector('span[aria-hidden="true"]')!;
      return { background: style.backgroundColor, shadow: style.boxShadow,
        blur: style.backdropFilter, trackShadow: getComputedStyle(track).boxShadow };
    });
    expect(paint.background, name).toBe('rgba(0, 0, 0, 0)');
    expect(paint.shadow, name).toBe('none');
    expect(paint.blur, name).toBe('none');
    expect(paint.trackShadow, name).not.toBe('none');
    const checked = await control.isChecked();
    await label.click();
    if (checked) await expect(control).not.toBeChecked();
    else await expect(control).toBeChecked();
    await label.click();
  }
});

test.describe('mobile Customizer field sizing', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 393, height: 852 } });
  test('keeps all seven hex characters and built-in preset names visible without focus zoom', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Primary navigation magnets').getByRole('button', { name: 'Customizer' }).click();
    const panel = page.getByRole('dialog', { name: 'Customizer' });
    const picker = panel.getByRole('combobox', { name: 'Preset', exact: true });
    for (const width of [320, 375, 393, 430]) {
      await page.setViewportSize({ width, height: 852 });
      for (const { name } of themePresets) {
        await picker.selectOption(name);
        const fields = await panel.locator('section[aria-labelledby="colors-title"] input[type="text"][maxlength="7"], select[aria-label="Preset"]').evaluateAll(elements => {
          const ctx = document.createElement('canvas').getContext('2d')!;
          return elements.map(node => {
            const el = node as HTMLInputElement | HTMLSelectElement;
            const css = getComputedStyle(el);
            const size = parseFloat(css.fontSize);
            ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
            const value = el instanceof HTMLSelectElement ? el.selectedOptions[0]!.text : el.value;
            const available = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)
              - (el instanceof HTMLSelectElement ? 24 : 0);
            return { value, size, available, measured: ctx.measureText(value).width };
          });
        });
        expect(fields).toHaveLength(10);
        for (const f of fields) {
          expect(f.size, `${width}px ${name} ${f.value}`).toBeGreaterThanOrEqual(16);
          expect(f.available + 1, `${width}px ${name} ${f.value}`).toBeGreaterThanOrEqual(f.measured);
        }
        expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      }
    }
    const hex = panel.getByRole('textbox', { name: 'Primary emphasis', exact: true });
    await hex.fill('#123ABC');
    await hex.press('Enter');
    await expect(hex).toHaveValue('#123ABC');
  });
});

test('phone boards use the device width and Classic doorway captions fit their columns', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const route of ['/needs', '/feelings']) {
      await page.goto(route);
      const board = page.locator('main [data-enamel-surface="board"]');
      const shell = await page.locator("main").boundingBox();
      expect((await board.boundingBox())!.width).toBeGreaterThan(shell!.width * .9);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
  await page.goto('/');
  await page.getByLabel('Primary navigation magnets').getByRole('button', { name: 'Customizer' }).click();
  const panel = page.getByRole('dialog', { name: 'Customizer' });
  await panel.getByLabel('Preset', { exact: true }).selectOption('Classic');
  await panel.getByRole('button', { name: 'Close customizer' }).click();
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const caption = page.locator('main [data-shortcut-caption]').filter({ hasText: 'Observations' });
    await expect.poll(() => caption.evaluate(element => {
      const text = document.createRange();
      text.selectNodeContents(element);
      return text.getClientRects().length;
    })).toBe(1);
  }
});

test('global case controls reproduce the Inventory material on another page and after reload', async ({ page }) => {
  await page.goto('/feelings');
  await page.getByLabel('Primary navigation magnets').getByRole('button', { name:'Customizer' }).click();
  const panel = page.getByRole('dialog', { name:'Customizer' });
  await panel.locator('summary:text-is("Advanced")').click();
  await panel.getByLabel('Edit appearance', { exact:true }).selectOption('Storage');
  const sample = panel.locator('[data-case-sample]');
  await expect(sample.locator('[data-material-role="pocket"]')).toBeVisible();
  await panel.getByRole('radio', { name:'Parts tray' }).check();
  const dye = panel.getByLabel('Case color hex');
  await dye.fill('#385944');
  await dye.press('Enter');
  await panel.getByLabel('Lining color source').selectOption('white');
  await panel.getByLabel('Folder paper source').selectOption('custom');
  const paper = panel.getByLabel('Folder paper hex');
  await paper.fill('#684B74');
  await paper.press('Enter');
  await expect(sample).toHaveCSS('--folder-paper', '#684B74');
  await panel.getByRole('slider', { name:'Surface texture' }).fill('24');
  await expect(sample).toHaveCSS('--case-color', '#385944');
  await expect(sample).toHaveCSS('--lining', '#FFFFFF');
  await expect(sample).toHaveCSS('--case-texture', '0.24');
  await panel.getByRole('button', { name:'Close customizer' }).click();
  await page.goto('/inventory');
  const bag = page.getByRole('dialog', { name: 'Strategy inventory' });
  await expect(page.locator('html')).toHaveAttribute('data-theme-storage', 'tray');
  await expect(bag).toHaveCSS('--case-color', '#385944');
  await expect(bag).toHaveCSS('--lining', '#FFFFFF');
  await expect(bag).toHaveCSS('--case-texture', '0.24');
  await expect(bag).toHaveCSS('--folder-paper', '#684B74');
  const folder = bag.getByRole('button', { name: /^Acceptance, no saved/ });
  await folder.click();
  const jacket = bag.getByRole('region', { name: 'Acceptance strategies' });
  await expect(jacket.locator('[data-open-folder-body]')).toHaveCSS('background-color', 'rgb(104, 75, 116)');
  await jacket.getByRole('button', { name: 'Close Acceptance strategies' }).click();
  await openInventoryOptions(page);
  await bag.getByRole('button', { name: 'Open customizer' }).click();
  await expect(panel).toHaveAttribute('aria-modal', 'true');
  await panel.getByText('Advanced', { exact: true }).click();
  await panel.getByLabel('Edit appearance').selectOption('Storage');
  await expect(panel.getByRole('slider', { name: 'Flap fold time' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(bag).toBeVisible();
  await expect(bag.getByRole('button', { name: 'Open customizer' })).toBeFocused();
});

test('inventory artwork follows the material across presets, custom edits and Journal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await routeReviewedSharedStrategies(page);
  await page.goto('/needs/connection');
  const card = page.locator('[data-strategy-card][data-position="active"]').first();
  await card.getByRole('button', { name: 'Add to bag' }).click();
  const nav = page.getByLabel('Primary navigation magnets');
  const mark = nav.locator('[data-satchel-mark]');
  await expect(mark).toHaveAttribute('data-satchel-deposit', 'idle');
  const size = () => mark.evaluate(el => [el.clientWidth, el.clientHeight]);
  const initial = await size();
  await nav.getByRole('button', { name: 'Customizer' }).click();
  const panel = page.getByRole('dialog', { name: 'Customizer' });
  await panel.locator('summary:text-is("Advanced")').click();
  await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Storage');
  const sample = panel.locator('[data-case-sample] [data-satchel-mark]');
  for (const [name, material] of [['Classic', 'paper'], ['Win95', 'tray'], ['Default', 'leather']] as const) {
    await panel.getByLabel('Preset', { exact: true }).selectOption(name);
    for (const icon of [mark, sample]) {
      await expect(icon).toHaveAttribute('data-satchel-material', material);
      await expect(icon.locator('[data-satchel-cover]')).toHaveCount(material === 'leather' ? 1 : 0);
      const label = icon.locator('[data-satchel-pins]');
      if (material === 'leather') {
        await expect(label.locator('g:has(> text)')).toHaveAttribute('transform', /rotate\(/);
        await expect(label.locator('text')).toBeVisible();
      } else {
        await expect(label.locator('rect').first()).toHaveAttribute('rx', material === 'tray' ? '0' : '10');
      }
    }
    await expect(mark.locator('[data-satchel-pins]')).toHaveText('1');
    expect(await size()).toEqual(initial);
  }
  await panel.getByRole('radio', { name: 'Card file' }).check();
  await expect(sample).toHaveAttribute('data-satchel-material', 'paper');
  await panel.getByRole('button', { name: 'Close customizer' }).click();
  await nav.getByRole('link', { name: 'Inventory, 1 strategy' }).press('Enter');
  await expect(mark).toHaveAttribute('data-satchel-frame', '3');
  await page.getByRole('button', { name: 'Close strategy inventory' }).click();
  await expect(mark).toHaveAttribute('data-satchel-frame', '0');
  await page.goto('/inventory/journal?compose=new');
  const journal = page.getByRole('dialog', { name: 'Journal', exact: true });
  await expect(journal.locator('[data-satchel-mark]')).toHaveAttribute('data-satchel-material', 'paper');
  await expect(journal.locator('[data-satchel-pins]')).toHaveText('1');
});
