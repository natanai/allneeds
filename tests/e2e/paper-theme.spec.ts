import { classicTheme, defaultTheme } from '../../src/features/customizer/customizerSettings';
import { expect, test } from './fixtures';

for (const width of [320, 390, 1280]) {
  test(`molded shortcuts share a baseline, captions and native destinations at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
    const main = page.locator('main');
    await expect(page.locator('html')).toHaveAttribute('data-theme-canvas', 'solid');
    const menu = page.getByLabel('Primary navigation magnets');
    await expect(menu).toHaveAttribute('data-ready', 'true');
    const panel = (await main.boundingBox())!;
    const nav = (await menu.boundingBox())!;
    expect(panel.y - nav.y - nav.height).toBeGreaterThanOrEqual(16);
    await expect(main).toHaveCSS('background-image', /linear-gradient/);
    await expect(menu).toHaveCSS('background-image', /linear-gradient/);

    let baseline: number | undefined;
    for (const path of ['observations', 'feelings', 'needs']) {
      const link = main.locator(`[data-magnet-id="home-device-${path}"]`);
      const art = link.locator('[data-shortcut-face]');
      const caption = main.locator(`[data-magnet-id="home-caption-${path}"] [data-shortcut-caption]`);
      await expect(art).toBeVisible();
      const face = (await art.boundingBox())!;
      const label = (await caption.boundingBox())!;
      if (baseline === undefined) baseline = face.y + face.height;
      expect(Math.abs(face.y + face.height - baseline)).toBeLessThan(1);
      expect(label.y - face.y - face.height).toBeGreaterThan(0);
      expect(label.y - face.y - face.height).toBeLessThan(24);
      await expect(caption).toHaveCSS('text-decoration-line', 'none');
      await expect(art.locator('[data-shortcut-key]')).toHaveText('START');
      await link.focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp(`/${path}$`));
      await page.goBack();
    }
    const support = main.getByRole('link', { name: /alexithymia support/i });
    await expect(support).toHaveCSS('text-decoration-line', 'underline');
    const metrics = await support.evaluate(link => ({
      size: parseFloat(getComputedStyle(link).fontSize), height: link.getBoundingClientRect().height,
    }));
    // The caption must fit a narrow housing; never make a readable support
    // link microscopic merely to keep it smaller than a responsive caption.
    expect(metrics.size).toBeGreaterThanOrEqual(12);
    expect(metrics.size).toBeLessThanOrEqual(18);
    expect(metrics.height).toBeGreaterThanOrEqual(44);
  });
}

test('first paint and live selection agree for an existing Classic profile and a new paper edit', async ({ page }) => {
  await page.addInitScript((values) => {
    if (!localStorage.getItem('nvcApp.theme')) {
      localStorage.setItem('nvcApp.theme', JSON.stringify({ preset: 'Default', values, roundness: 100, updatedAt: 8 }));
    }
  }, classicTheme);
  const root = page.locator('html');
  await page.route('**/assets/index-*.js', route => route.abort());
  await page.goto('/');
  await expect(root).toHaveAttribute('data-theme-canvas', 'wash');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#FFFFFF');
  await page.unroute('**/assets/index-*.js');
  await page.reload();
  await page.getByLabel('Primary navigation magnets').getByRole('button', { name: 'Customizer' }).click();
  const dialog = page.getByRole('dialog', { name: 'Customizer' });
  await expect(dialog.getByLabel('Preset', { exact: true })).toHaveValue('Classic');
  await dialog.getByLabel('Preset', { exact: true }).selectOption('Default');
  await expect(root).toHaveAttribute('data-theme-canvas', 'solid');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', defaultTheme.quiet);
  const swatch = dialog.getByRole('textbox', { name: 'Quiet emphasis', exact: true });
  await swatch.fill('#E8DFCE');
  await swatch.press('Enter');
  await page.route('**/assets/index-*.js', route => route.abort());
  await page.reload();
  await expect(root).toHaveAttribute('data-theme-canvas', 'solid');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#E8DFCE');
});

test('switching materials remeasures resting magnets and preserves usable placements', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/needs');
  const nav = page.getByLabel('Primary navigation magnets');
  const boards = [nav, page.getByLabel('Needs magnet board', { exact: true })];
  for (const board of boards) {
    await board.getByRole('switch', { name: 'Disable magnet physics' }).locator('..').click();
    await expect(board.getByRole('switch')).not.toBeChecked();
  }
  await nav.getByRole('button', { name: 'Customizer' }).click();
  const preset = page.getByRole('dialog', { name: 'Customizer' }).getByLabel('Preset', { exact: true });
  for (const name of ['Classic', 'Default', 'Win95']) {
    await preset.selectOption(name);
    for (const target of boards) await expect.poll(() => target.evaluate(board => {
      const items = [...board.querySelectorAll<HTMLElement>('[data-magnet-id]')].map(el => ({
        x: parseFloat(el.style.getPropertyValue('--magnet-x')), y: parseFloat(el.style.getPropertyValue('--magnet-y')),
        width: el.offsetWidth, height: el.offsetHeight,
      }));
      return items.some((a, index) => items.slice(index + 1).some(b =>
        a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 &&
        a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1));
    })).toBe(false);
  }
  expect(errors).toEqual([]);
});

test('the whole shortcut and caption activate the same key and independent material edits survive prepaint', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const main = page.getByRole('main');
  const link = main.getByRole('link', { name: 'Feelings', exact: true });
  const face = link.locator('[data-shortcut-face]');
  const key = link.locator('[data-shortcut-key]');
  const normal = await key.evaluate(el => getComputedStyle(el).transform);
  const box = (await face.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 8);
  await page.mouse.down();
  await expect.poll(() => key.evaluate(el => getComputedStyle(el).transform)).not.toBe(normal);
  await page.mouse.up();
  await expect(page).toHaveURL(/\/feelings$/);
  await page.goBack();
  await main.getByRole('link', { name: 'Feelings word magnet', exact: true }).click();
  await expect(page).toHaveURL(/\/feelings$/);
  await page.goBack();
  await page.getByLabel('Primary navigation magnets').getByRole('button', { name: 'Customizer' }).click();
  const panel = page.getByRole('dialog', { name: 'Customizer' });
  await panel.locator('summary:text-is("Advanced")').click();
  await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Doorways');
  await panel.getByLabel('Shortcut silhouette').selectOption('paper');
  await expect(panel.getByRole('button', { name: 'Preview Feelings shortcut press' })).toBeVisible();
  expect(await panel.locator('select').evaluateAll(selects => selects.every(select => select.options.length >= 4))).toBe(true);
  await panel.getByLabel('Feelings housing source').selectOption('custom');
  await panel.getByLabel('Feelings housing hex').fill('#3155AA');
  await panel.getByLabel('Feelings housing hex').press('Enter');
  await panel.getByRole('group', { name: 'Edit shortcut' }).getByRole('radio', { name: 'Artwork' }).check();
  await panel.getByRole('group', { name: 'Recessed artwork' }).getByRole('radio', { name: 'Hide' }).check();
  await panel.getByRole('group', { name: 'Edit shortcut' }).getByRole('radio', { name: 'Key' }).check();
  await panel.getByRole('group', { name: 'Physical START key' }).getByRole('radio', { name: 'Hide' }).check();
  await expect(page.locator('html')).toHaveCSS('--shortcut-feelings', '#3155AA');
  await panel.getByRole('button', { name: 'Close customizer' }).click();
  await expect(key).not.toBeVisible();
  await expect(face).toHaveCSS('background-color', 'rgb(49, 85, 170)');
  await page.route('**/assets/index-*.js', route => route.abort());
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme-doors', 'paper');
  await expect(page.locator('html')).toHaveAttribute('data-theme-doorscreen', 'off');
  await expect(page.locator('html')).toHaveAttribute('data-theme-doorkey', 'off');
  await expect(page.locator('html')).toHaveCSS('--shortcut-feelings', '#3155AA');
  await page.unroute('**/assets/index-*.js');
});

test('shortcut holds a single press through release and cancels an abandoned pointer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const link = page.getByRole('main').getByRole('link', { name: 'Feelings', exact: true });
  const face = link.locator('[data-shortcut-face]');
  const key = link.locator('[data-shortcut-key]');
  const bounds = (await face.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 8);
  await page.mouse.down();
  await expect(link).toHaveAttribute('data-pressed', 'true');
  await page.mouse.move(1, 1);
  await expect(link).toHaveAttribute('data-pressed', 'false');
  await page.mouse.up();
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await expect(face).toBeVisible();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 8);
  await page.mouse.down();
  await expect(link).toHaveAttribute('data-pressed', 'true');
  await expect.poll(() => key.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42)).toBe(1);
  const heldBounds = (await face.boundingBox())!;
  expect(heldBounds).toEqual(bounds);
  await page.mouse.up();
  await expect(page).toHaveURL(/\/feelings$/);
});

test('Customizer sample uses the same press lifecycle and reduced motion navigates directly', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Primary navigation magnets').getByRole('button', { name: 'Customizer' }).click();
  const panel = page.getByRole('dialog', { name: 'Customizer' });
  await panel.locator('summary:text-is("Advanced")').click();
  await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Doorways');
  const sample = panel.getByRole('button', { name: 'Preview Feelings shortcut press' });
  await sample.focus();
  await page.keyboard.press('Space');
  await expect(sample).toHaveAttribute('data-pressed', 'false');
  await expect(page).toHaveURL(/\/$/);
  await panel.getByRole('button', { name: 'Close customizer' }).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('main').getByRole('link', { name: 'Feelings', exact: true }).click();
  await expect(page).toHaveURL(/\/feelings$/);
});

test('non-default presets share independent home magnets and the editable instrument face at phone and desktop widths', async ({ page }) => {
  test.setTimeout(180000);
  await page.goto('/');
  const panel = page.getByRole('dialog', { name: 'Customizer' });
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const name of ['Classic', 'Win95']) {
      await page.getByLabel('Primary navigation magnets').getByRole('button', { name: 'Customizer' }).click();
      await panel.getByLabel('Preset', { exact: true }).selectOption(name);
      await panel.getByRole('button', { name: 'Close customizer' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme-doorcomposition', 'preserved');
      const main = page.getByRole('main');
      await expect(main.getByText('Start anywhere.', { exact: true })).toBeVisible();
      const board=main.getByLabel('Home shortcuts',{exact:true});
      await expect(board).toHaveAttribute('data-ready','true');
      await expect(board.locator('[data-home-part="device"]')).toHaveCount(3);
      await expect(board.locator('[data-home-part="caption"]')).toHaveCount(3);
      await expect(board.getByRole('switch')).toHaveCount(0);
      const link = board.getByRole('link', { name: 'Feelings', exact: true });
      const face = link.locator('[data-shortcut-face]');
      await expect(face).toBeVisible();
      await expect(face).toHaveAttribute('data-ui-owner','DeviceFace');
      await expect(board.getByRole('link',{name:'Feelings word magnet',exact:true}).locator('[data-shortcut-caption]')).toHaveAttribute('data-ui-owner','DeviceCaption');
      await expect(link.locator('[data-shortcut-key]')).toBeHidden();
      const metrics = await face.evaluate(el => ({ ratio: getComputedStyle(el).aspectRatio, width: el.getBoundingClientRect().width, recipe: getComputedStyle(el).getPropertyValue('--shortcut-aspect').trim() }));
      expect(metrics.ratio).toBe(metrics.recipe);
      if (name === 'Win95') {
        expect(metrics.width).toBeLessThan(45);
        const word=board.getByRole('link',{name:'Observations word magnet',exact:true}).locator('[data-ui-owner="DeviceCaption"]');
        const textFits=await word.evaluate(el=>{const css=getComputedStyle(el);return el.getBoundingClientRect().height<=parseFloat(css.lineHeight)+parseFloat(css.paddingTop)+parseFloat(css.paddingBottom)+1;});
        expect(textFits,'small desktop shortcut retains a single-line word magnet').toBe(true);
        await expect(page.getByRole('navigation', { name: 'Taskbar' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Customize appearance' })).toHaveCount(0);
        await expect(page.getByLabel('Primary navigation magnets').getByRole('button', { name: 'Customizer' })).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      const paint = (node:Element) => {
        const css=getComputedStyle(node);
        return {color:css.backgroundColor,shadow:css.boxShadow,shape:css.borderRadius,ratio:css.aspectRatio};
      };
      const livePaint=await face.evaluate(paint);
      const trigger=page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Customizer',exact:true});
      await trigger.focus();await trigger.press('Enter');
      const advanced=panel.locator('summary:text-is("Advanced")');
      if(await advanced.evaluate(el=>!el.parentElement?.hasAttribute('open')))await advanced.click();
      await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Doorways');
      const sample=panel.getByRole('button',{name:'Preview Feelings shortcut press',exact:true});
      await expect(sample).toHaveAttribute('data-ui-owner','ShortcutSample');
      const previewFace=sample.locator('[data-ui-owner="DeviceFace"]');
      await expect(previewFace).toBeVisible();
      expect(await previewFace.evaluate(paint)).toEqual(livePaint);
      await panel.getByRole('button',{name:'Close customizer'}).click();
    }
  }
  await page.getByLabel('Primary navigation magnets').getByRole('button', { name: 'Customizer' }).click();
  await panel.getByLabel('Preset', { exact: true }).selectOption('Default');
  await panel.getByRole('button', { name: 'Close customizer' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme-doorcomposition', 'modular');
  await expect(page.getByRole('main').locator('[data-shortcut-key]')).toHaveCount(3);
});

test('spaced columns retain the same independent movement, destination and reset lifecycle', async ({page})=>{
  await page.setViewportSize({width:1280,height:900});
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const trigger=page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Customizer',exact:true});
  await trigger.focus();await trigger.press('Enter');
  const panel=page.getByRole('dialog',{name:'Customizer'});
  await panel.getByLabel('Preset',{exact:true}).selectOption('Win95');
  await panel.getByRole('button',{name:'Close customizer'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme-doorcomposition','preserved');
  const board=page.getByLabel('Home shortcuts',{exact:true});
  await expect(board).toHaveAttribute('data-ready','true');
  const caption=board.getByRole('link',{name:'Feelings word magnet',exact:true});
  const read=()=>caption.evaluate(el=>({x:(el as HTMLElement).style.getPropertyValue('--magnet-x'),y:(el as HTMLElement).style.getPropertyValue('--magnet-y')}));
  const initial=await read();
  const bounds=(await caption.boundingBox())!;
  await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await page.mouse.down();
  await page.mouse.move(bounds.x+bounds.width/2+35,bounds.y+bounds.height/2+12,{steps:8});
  await expect(caption).toHaveAttribute('data-dragging','true');
  expect(await read()).not.toEqual(initial);
  await page.mouse.up();
  await expect(page).toHaveURL(/\/$/);
  await board.getByRole('link',{name:'Needs',exact:true}).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/needs$/);
  await page.goBack();
  await expect(board).toHaveAttribute('data-ready','true');
  expect(await read()).toEqual(initial);
});

test('home objects are independent, never activate on drag and reset on return', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const board = page.getByLabel('Home shortcuts', { exact: true });
  await expect(board).toHaveAttribute('data-ready', 'true');
  await expect(board.locator('[data-magnet-id]')).toHaveCount(6);
  await expect(board.getByRole('switch')).toHaveCount(0);
  const position = (id: string) => board.locator(`[data-magnet-id="${id}"]`).evaluate(el => ({
    x: parseFloat((el as HTMLElement).style.getPropertyValue('--magnet-x')),
    y: parseFloat((el as HTMLElement).style.getPropertyValue('--magnet-y')),
  }));
  const initial = await position('home-caption-feelings');
  const caption = board.getByRole('link', { name: 'Feelings word magnet', exact: true });
  const bounds = (await caption.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 35, bounds.y + bounds.height / 2 + 12, { steps: 8 });
  await expect(caption).toHaveAttribute('data-dragging', 'true');
  expect(await position('home-caption-feelings')).not.toEqual(initial);
  await page.mouse.up();
  await expect(page).toHaveURL(/\/$/);
  await board.getByRole('link', { name: 'Needs', exact: true }).click();
  await expect(page).toHaveURL(/\/needs$/);
  await page.goBack();
  await expect(board).toHaveAttribute('data-ready', 'true');
  expect(await position('home-caption-feelings')).toEqual(initial);
});

test('empty home surface can push a word magnet with the shared solver', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const board = page.getByLabel('Home shortcuts', { exact: true });
  await expect(board).toHaveAttribute('data-ready', 'true');
  const caption = board.locator('[data-magnet-id="home-caption-feelings"]');
  await caption.scrollIntoViewIfNeeded();
  const target = (await caption.boundingBox())!;
  const y = () => caption.evaluate(el => Number.parseFloat((el as HTMLElement).style.getPropertyValue('--magnet-y')));
  const initial = await y();
  const x = target.x + target.width / 2;
  await page.mouse.move(x, target.y + target.height + 22);
  await page.mouse.down();
  await expect(board).toHaveAttribute('data-pushing', 'true');
  await page.mouse.move(x, target.y + target.height + 3, { steps: 10 });
  await expect.poll(async () => Math.abs(await y() - initial)).toBeGreaterThan(1);
  await page.mouse.up();
  await expect(page).toHaveURL(/\/$/);
});

test('home magnets slide over the printed prompt and support link to all panel edges', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const panel = page.getByRole('main');
  const board = page.getByLabel('Home shortcuts', { exact: true });
  await expect(board).toHaveAttribute('data-ready', 'true');
  const p = (await panel.boundingBox())!;
  const b = (await board.boundingBox())!;
  expect(Math.abs(p.x - b.x)).toBeLessThan(4);
  expect(Math.abs(p.y - b.y)).toBeLessThan(4);
  expect(Math.abs(p.width - b.width)).toBeLessThan(8);
  expect(Math.abs(p.height - b.height)).toBeLessThan(8);
  const object = board.getByRole('link', { name: 'Feelings', exact: true });
  const start = (await object.boundingBox())!;
  const center = { x: start.x + start.width / 2, y: start.y + start.height / 2 };
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x, b.y + 1, { steps: 16 });
  await expect(object).toHaveAttribute('data-dragging', 'true');
  const top = (await object.boundingBox())!;
  expect(Math.abs(top.x - start.x)).toBeLessThan(2);
  expect(Math.abs(top.y - b.y)).toBeLessThan(2);
  const prompt = (await board.locator('[data-home-print="top"]').boundingBox())!;
  expect(top.y).toBeLessThan(prompt.y + prompt.height);
  await page.mouse.move(center.x, b.y + b.height - 1, { steps: 24 });
  const bottom = (await object.boundingBox())!;
  expect(Math.abs(bottom.x - start.x)).toBeLessThan(2);
  expect(Math.abs(bottom.y + bottom.height - b.y - b.height)).toBeLessThan(2);
  const printing = (await board.locator('[data-home-print="bottom"]').boundingBox())!;
  expect(bottom.y + bottom.height).toBeGreaterThan(printing.y);
  expect(bottom.width).toBeCloseTo(start.width, 1);
  expect(bottom.height).toBeCloseTo(start.height, 1);
  await page.mouse.up();
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await expect(board).toHaveAttribute('data-ready', 'true');
  await board.getByRole('link', { name: /alexithymia support/i }).click();
  await expect(page).toHaveURL(/\/alexithymia-support$/);
});

test('home devices bump and push a chain without overlapping during a fast drag or release', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const board = page.getByLabel('Home shortcuts', { exact: true });
  await expect(board).toHaveAttribute('data-ready', 'true');
  const read = () => board.locator('[data-home-part="device"]').evaluateAll(els => els.map(el => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  }));
  const check = (boxes: Awaited<ReturnType<typeof read>>) => {
    for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i]!, b = boxes[j]!;
      expect(Math.min(a.x + a.width,b.x+b.width)-Math.max(a.x,b.x) > 0.5 &&
        Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y) > 0.5).toBe(false);
    }
  };
  const original = await read();
  const left = original[0]!;
  const right = original[2]!;
  await page.mouse.move(left.x + left.width / 2, left.y + left.height / 2);
  await page.mouse.down();
  // Deliberately skip the intermediate pointer coordinates to test tunneling.
  await page.mouse.move(right.x + right.width / 2, left.y + left.height / 2);
  await expect(board.locator('[data-magnet-id="home-device-observations"]')).toHaveAttribute('data-dragging','true');
  const held = await read();
  check(held);
  expect(held[1]!.x).toBeGreaterThan(original[1]!.x + 1);
  expect(held[0]!.x).toBeLessThan(held[1]!.x);
  expect(held[1]!.x).toBeLessThan(held[2]!.x);
  await page.mouse.up();
  for (let i = 0; i < 8; i += 1) {
    check(await read());
    await page.waitForTimeout(40);
  }
  await expect(page).toHaveURL(/\/$/);
});

test('home device grips the board after a quick unobstructed release', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const board = page.getByLabel('Home shortcuts', { exact: true });
  await expect(board).toHaveAttribute('data-ready', 'true');
  const device = board.locator('[data-magnet-id="home-device-observations"]');
  const position = () => device.evaluate(el => {
    const style = (el as HTMLElement).style;
    return { x: parseFloat(style.getPropertyValue('--magnet-x')), y: parseFloat(style.getPropertyValue('--magnet-y')) };
  });
  const initial = await position();
  const rect = (await device.boundingBox())!;
  const distance = Math.min(initial.y - 2, 28);
  expect(distance).toBeGreaterThan(12);
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2 - distance);
  await expect(device).toHaveAttribute('data-dragging', 'true');
  const held = await position();
  expect(held.y).toBeCloseTo(initial.y - distance, 0);
  await page.mouse.up();
  await page.waitForTimeout(300);
  const settled = await position();
  expect(Math.hypot(settled.x - held.x, settled.y - held.y)).toBeLessThan(13);
  await page.waitForTimeout(350);
  const later = await position();
  expect(Math.hypot(later.x - settled.x, later.y - settled.y)).toBeLessThan(0.5);
  await expect(page).toHaveURL(/\/$/);
});

// Route navigation can return to the same mounted shortcut instance before
// an interrupted transition unmounts it. Every completed press must rearm.
test('homepage shortcut re-arms on repeated immediate browser Back',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  const main=page.getByRole('main');
  const device=main.getByRole('link',{name:'Feelings',exact:true});
  const caption=main.getByRole('link',{name:'Feelings word magnet',exact:true});
  for(let i=0;i<5;i++){
    await (i%2===0?device:caption).click();
    await expect(page).toHaveURL(/\/feelings$/);
    await page.goBack();
    await expect(caption).toBeVisible();
    await expect(device).toHaveAttribute('data-pressed','false');
    await expect(caption).not.toHaveAttribute('data-pressed','true');
  }
  await caption.click();
  await expect(page).toHaveURL(/\/feelings$/);
});

test('a separated home caption can retreat without displacing its stationary device',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const board=page.getByLabel('Home shortcuts',{exact:true});
  await expect(board).toHaveAttribute('data-ready','true');
  const caption=board.getByRole('link',{name:'Feelings word magnet',exact:true});
  const device=board.getByRole('link',{name:'Feelings',exact:true});
  const position=()=>device.evaluate(el=>({x:(el as HTMLElement).style.getPropertyValue('--magnet-x'),y:(el as HTMLElement).style.getPropertyValue('--magnet-y')}));
  const initial=await position();
  const bounds=(await caption.boundingBox())!;
  await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await page.mouse.down();
  try {
    await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2+22,{steps:8});
    await expect(caption).toHaveAttribute('data-dragging','true');
    await expect(device).toHaveAttribute('data-pressed','false');
    expect(await position()).toEqual(initial);
  }finally{await page.mouse.up();}
  await expect(page).toHaveURL(/\/$/);
});

test('immediate Back restores every moved home object even when the outgoing route is deferred',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const board=page.getByLabel('Home shortcuts',{exact:true});
  await expect(board).toHaveAttribute('data-ready','true');
  const positions=()=>board.locator('[data-home-part]').evaluateAll(els=>els.map(el=>({id:el.getAttribute('data-magnet-id'),x:(el as HTMLElement).style.getPropertyValue('--magnet-x'),y:(el as HTMLElement).style.getPropertyValue('--magnet-y')})));
  const initial=await positions();
  const caption=board.getByRole('link',{name:'Feelings word magnet',exact:true});
  const box=(await caption.boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2+22,{steps:8});
  await expect(caption).toHaveAttribute('data-dragging','true');
  await page.mouse.up();
  expect(await positions()).not.toEqual(initial);
  // Do not wait for the destination view to mount. This is precisely the
  // history boundary that could retain the old Home component.
  await board.getByRole('link',{name:'Needs',exact:true}).press('Enter');
  await expect(page).toHaveURL(/\/needs$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(board).toHaveAttribute('data-ready','true');
  await expect.poll(positions).toEqual(initial);
});
