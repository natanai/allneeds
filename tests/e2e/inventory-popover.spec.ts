import { openInventoryOptions, expect, test, routeReviewedSharedStrategies } from './fixtures';

const savedAt = '2026-08-24T10:00:00.000Z';

test('opening a counted folder reveals the shared deck and restores its browsing position', async ({ page }) => {
  await page.addInitScript(({ timestamp }) => {
    window.localStorage.setItem('allneeds.v2.inventory', JSON.stringify({
      schemaVersion: 1,
      savedAt: timestamp,
      data: {
        items: [
          {
            id: 'freedom-game',
            title: 'Play a video game',
            description: 'Take a short gaming break.',
            need: 'Freedom',
            needSlug: 'freedom',
            needSlugs: ['freedom', 'autonomy'],
            tags: ['freedom'],
            personal: true,
            sourceNeedPage: 'freedom',
            strategySlug: '',
            createdAt: timestamp,
            visibility: 'private',
          },
          {
            id: 'freedom-shake',
            title: 'Shake for 30 seconds',
            description: 'Move freely for half a minute.',
            need: 'Freedom',
            needSlug: 'freedom',
            needSlugs: ['freedom'],
            tags: ['freedom'],
            personal: true,
            sourceNeedPage: 'freedom',
            strategySlug: '',
            createdAt: timestamp,
            visibility: 'private',
          },
        ],
      },
    }));
  }, { timestamp: savedAt });

  await page.goto('/inventory');
  await page.waitForTimeout(220);

  const transformedAncestor = await page.getByRole('heading', { level: 1, name: 'Strategy inventory' }).evaluate((element) => {
    let ancestor = element.parentElement;
    while (ancestor) {
      const transform = getComputedStyle(ancestor).transform;
      if (transform && transform !== 'none') return transform;
      ancestor = ancestor.parentElement;
    }
    return null;
  });
  expect(transformedAncestor).toBeNull();

  const freedomButton = page.getByRole('button', { name: /^Freedom, 2 saved strategies/ });
  const freedomRow = freedomButton.locator('xpath=..');
  const quantity = '[data-ui-role="readout"]';
  await expect(freedomButton).toHaveAttribute('data-material-role', 'pocket');
  await expect(freedomButton.locator(quantity)).toHaveText('2');
  await expect(freedomButton.locator('[data-feature-mark]')).toBeVisible();
  const autonomy = page.getByRole('button', { name: /^Autonomy, 1 saved strategy/ });
  await expect(autonomy.locator(quantity)).toHaveText('1');
  await openInventoryOptions(page);
  await expect(page.getByRole('radio', { name: 'All strategies', exact: true })).toHaveAttribute('aria-description', '2');
  await page.keyboard.press('Escape');
  const missing = page.getByRole('button', { name: /^Rest, no saved strategies/ });
  await expect(missing.locator(quantity)).toHaveText('0');
  const before = await freedomRow.boundingBox();
  expect(before).not.toBeNull();

  await freedomButton.click();
  const popover = page.getByRole('region', { name: 'Freedom strategies' });
  await expect(popover).toBeVisible();
  await expect(popover).toHaveAttribute('data-material-role','paper');
  await expect(popover.getByRole('button',{name:'Close Freedom strategies'}).locator('[data-ui-owner="LineIcon"]')).toHaveAttribute('data-glyph','back');
  await expect(page.locator('#inventory-folder-deck')).toBeHidden();
  await expect(popover.locator('[data-ui-owner="StrategyDeck"]')).toBeVisible();
  await expect(popover.getByRole('button', { name: 'Open Play a video game in Strategies' })).toBeVisible();
  await expect(popover.locator('[data-position="active"] [data-deck-card-body]')).toHaveText('Take a short gaming break.');
  await expect(popover).toHaveAttribute('data-paper-stock', 'folder');
  await expect(popover.locator('[data-strategy-card]')).toHaveCount(2);
  const folderTab = popover.getByRole('button', { name: 'Close Freedom strategies' });
  await expect(folderTab).toHaveAttribute('data-folder-tab', '');
  await expect(folderTab.locator('[data-folder-label]')).toHaveText('Freedom');
  await expect(folderTab.locator(quantity)).toHaveCount(0);
  await expect(folderTab).toHaveAttribute('aria-description', '2 saved strategies');
  const detailsKey = popover.getByRole('link', { name: /Freedom/ });
  await expect(detailsKey).toHaveAttribute('href', '/needs/freedom');
  await expect(detailsKey).toHaveAttribute('data-ui-size', 'icon');
  await expect(popover.getByRole('button', { name:'View all', exact:true })).toHaveAttribute('data-ui-size', 'icon');
  const paperBody = popover.locator('[data-open-folder-body]');
  const [tabBounds, bodyBounds] = await Promise.all([folderTab.boundingBox(), paperBody.boundingBox()]);
  expect(Math.abs(tabBounds!.y + tabBounds!.height - bodyBounds!.y)).toBeLessThanOrEqual(2);
  expect(tabBounds!.width).toBeLessThan(bodyBounds!.width);
  // On a small screen the keys may move above the tab, but the tab must
  // stay physically joined to the sheet and keep a normal touch target.
  const originalViewport = page.viewportSize();
  await page.setViewportSize({width:390,height:844});
  const [mobileTab, mobileBody] = await Promise.all([folderTab.boundingBox(), paperBody.boundingBox()]);
  expect(Math.abs(mobileTab!.y + mobileTab!.height - mobileBody!.y)).toBeLessThanOrEqual(2);
  expect(mobileTab!.height).toBeGreaterThanOrEqual(40);
  expect(mobileBody!.x + mobileBody!.width).toBeLessThanOrEqual(391);
  if (originalViewport) await page.setViewportSize(originalViewport);
  await expect(popover.getByText('Open a strategy to see its full description and controls.', { exact: true })).toBeHidden();

  await popover.getByRole('button', { name: 'Next strategy' }).click();
  await expect(popover.locator('[data-position="active"]')).toContainText('Shake for 30 seconds');
  await popover.getByRole('button', { name: 'Previous strategy' }).click();
  const activeCard = popover.locator('[data-position="active"]');
  const bounds = (await activeCard.boundingBox())!;
  const x = bounds.x + bounds.width * .7;
  const y = bounds.y + 40;
  const gesture = { pointerId: 91, pointerType: 'touch', isPrimary: true, bubbles: true, button: 0 };
  await activeCard.dispatchEvent('pointerdown', { ...gesture, clientX:x, clientY:y, buttons:1 });
  await activeCard.dispatchEvent('pointermove', { ...gesture, clientX:x-90, clientY:y+4, buttons:1 });
  await activeCard.dispatchEvent('pointerup', { ...gesture, clientX:x-90, clientY:y+4, buttons:0 });
  await expect(activeCard).toContainText('Shake for 30 seconds');
  await expect(activeCard).not.toHaveAttribute('data-settling', 'true');
  // Exercise the touch-event path used by mobile browsers, not only the
  // pointer fallback. A swipe right should return to the previous card.
  await activeCard.evaluate((card) => {
    const rect = card.getBoundingClientRect();
    const touchAt = (x: number, y: number) => new Touch({ identifier: 21, target: card, clientX: x, clientY: y });
    const start = touchAt(rect.left + 45, rect.top + 45);
    const end = touchAt(rect.left + 140, rect.top + 49);
    for (const [type, point] of [['touchstart', start], ['touchmove', end], ['touchend', end]] as const) {
      card.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true,
        touches: type === 'touchend' ? [] : [point], changedTouches: [point] }));
    }
  });
  await expect(activeCard).toContainText('Play a video game');
  await popover.getByRole('button', { name: 'View all', exact: true }).click();
  await expect(popover.getByText('Move freely for half a minute.')).toBeVisible();
  await popover.getByRole('button', { name: 'View one at a time' }).click();

  // A downward gesture on the folder tab closes only that folder.
  const tab = popover.getByRole('button', { name: 'Close Freedom strategies' });
  await tab.dispatchEvent('pointerdown', { pointerId: 92, pointerType: 'touch', isPrimary: true, clientX: 100, clientY: 100, bubbles: true });
  await tab.dispatchEvent('pointerup', { pointerId: 92, pointerType: 'touch', isPrimary: true, clientX: 100, clientY: 200, bubbles: true });
  await expect(popover).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Strategy inventory' })).toBeVisible();
  await expect(freedomButton).toBeFocused();
  const after = await freedomRow.boundingBox();
  expect(Math.abs(after!.height - before!.height)).toBeLessThan(1);

  await freedomButton.click();
  await page.getByRole('button', { name: 'Open Play a video game in Strategies' }).click();

  await expect(page.getByRole('region', { name: 'Strategies', exact: true })).toBeVisible();
  await expect(page.getByText('Showing strategies for', { exact: false })).toContainText('Freedom');
  const strategyCard = page.locator('#inventory-strategy-freedom-game');
  await expect(strategyCard).toBeVisible();
  await expect(strategyCard).toBeFocused();
  await expect(strategyCard.getByRole('heading', { level: 3, name: 'Play a video game' })).toBeVisible();
  const pocketTag = strategyCard.getByRole('button', { name: 'Open Freedom folder' });
  await expect(pocketTag).toHaveAttribute('data-ui-role', 'wordMagnet');
  await expect(pocketTag).toHaveAttribute('data-need-slug', 'freedom');
  await expect(strategyCard.getByRole('button', { name: 'Open Autonomy folder' })).toBeVisible();
  await pocketTag.click();
  await expect(popover).toBeVisible();
  await expect(popover.getByRole('button', { name: 'Close Freedom strategies' })).toBeFocused();
  await expect(page.locator('#inventory-form-shell')).toBeHidden();
});

test('direct Edit links prefill the exact strategy search and use the strategy palette cleanly', async ({ page }) => {
  await page.addInitScript(({ timestamp }) => {
    window.localStorage.setItem('allneeds.v2.inventory', JSON.stringify({
      schemaVersion: 1,
      savedAt: timestamp,
      data: {
        items: [{
          id: 'call-parent',
          title: 'Call a parent',
          description: 'Call someone who helps you feel connected.',
          need: 'Connection',
          needSlug: 'connection',
          needSlugs: ['connection'],
          tags: ['connection'],
          personal: true,
          firstName: 'Nat',
          location: 'Missouri',
          sourceNeedPage: 'connection',
          strategySlug: '',
          createdAt: timestamp,
          visibility: 'public',
        }],
      },
    }));
  }, { timestamp: savedAt });

  await page.goto('/inventory?edit=call-parent');

  await expect(page.getByRole('region', { name: 'Strategies', exact: true })).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Search saved strategies' })).toHaveValue('Call a parent');
  await expect(page.getByRole('searchbox', { name: 'Search saved strategies' })).toHaveAttribute('data-ui-owner','Field');
  await expect(page.locator('#strategies-list > article')).toHaveCount(1);

  const card = page.locator('#inventory-strategy-call-parent');
  const description = card.getByRole('textbox', { name: 'Description' });
  await expect(description).toHaveValue('Call someone who helps you feel connected.');
  const styles = await description.evaluate((element) => {
    const wrapper = element.parentElement!;
    const cardElement = element.closest('article')!;
    const textareaRect = element.getBoundingClientRect();
    const wrapperRect = wrapper.getBoundingClientRect();
    return {
      bottomGap: Math.round(wrapperRect.bottom - textareaRect.bottom),
      cardBackground: getComputedStyle(cardElement).backgroundColor,
      strategyColor: getComputedStyle(document.documentElement).getPropertyValue('--positive').trim(),
      textareaOwner: element.getAttribute('data-ui-owner'),
      textareaEdges: [getComputedStyle(element).borderTopWidth, getComputedStyle(element).borderRightWidth, getComputedStyle(element).borderLeftWidth],
      textareaRule: getComputedStyle(element).borderBottomWidth,
      textareaDisplay: getComputedStyle(element).display,
    };
  });
  expect(styles.bottomGap).toBeLessThanOrEqual(1);
  const expectedRGB = styles.strategyColor.slice(1).match(/../g)!.map((channel) => parseInt(channel, 16));
  expect(styles.cardBackground).toBe(`rgb(${expectedRGB.join(', ')})`);
  expect(styles.textareaOwner).toBe('WritingField');
  expect(styles.textareaEdges).toEqual(['1px', '1px', '1px']);
  expect(styles.textareaRule).toBe('1px');
  expect(styles.textareaDisplay).toBe('block');
});

test('the vertical folder stack and open folder fit at 320 pixels', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto('/inventory');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const deck = page.getByRole('list', { name: 'Need folders' });
  expect(await deck.evaluate(node => node.scrollHeight > node.clientHeight)).toBe(true);
  expect(await deck.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  const layers = await deck.evaluate(node => {
    const [a, b] = [...node.children].map(row => row.getBoundingClientRect());
    return { overlap: a!.bottom - b!.top, direction: b!.top - a!.top };
  });
  expect(layers.overlap).toBeGreaterThan(0);
  expect(layers.direction).toBeGreaterThan(0);
  await page.getByRole('slider', { name: 'Rummage through folders' }).press('ArrowDown');
  await expect.poll(() => deck.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  for (const name of ['Acceptance', 'Accomplishment', 'Acknowledgement']) {
    const row = page.getByRole('button', { name: new RegExp('^' + name + ',') });
    const title = row.getByText(name, { exact: true });
    const lines = await title.evaluate(element => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getClientRects().length;
    });
    expect(lines, name).toBeGreaterThanOrEqual(1);
    await row.click();
    await expect(page.getByRole('button', {name:'Close editor', exact:true})).toBeVisible();
    const detail = page.getByRole('region', { name: name + ' strategies' });
    const bounds = await detail.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
    await detail.getByRole('button', { name: 'Close ' + name + ' strategies' }).click();
    await expect(row).toBeFocused();
  }
  await page.locator('#inventory-need-acceptance').click();
  await page.getByRole('link', { name: 'Close bag and open Acceptance need details' }).click();
  await expect(page).toHaveURL(/\/needs\/acceptance$/);
  await expect(page.getByRole('dialog', { name: 'Strategy inventory' })).toHaveCount(0);
});

test('search and the coverage filters lead directly to the selected need and its add form', async ({ page }) => {
  await page.goto('/inventory');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const search = page.getByRole('searchbox', { name: 'Find a need' });
  await search.fill('ACCEPTANCE');
  const pockets = page.getByRole('list', { name: 'Need folders' });
  await expect(pockets.getByRole('button')).toHaveCount(1);
  await openInventoryOptions(page);
  await page.getByRole('radio', { name: 'With strategies', exact: true }).click();
  await expect(pockets.getByRole('button')).toHaveCount(0);
  await expect(page.getByText('No needs match this search and filter.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Inventory options' })).toHaveAttribute('data-filter-active', 'true');
  await openInventoryOptions(page);
  await page.getByRole('radio', { name: 'Empty folders', exact: true }).click();
  await pockets.getByRole('button', { name: /^Acceptance, no saved/ }).click();
  const details = page.getByRole('region', { name: 'Acceptance strategies' });
  await expect(page.locator('#inventory-form-shell')).toBeVisible();
  const form = page.locator('#inventory-form-shell');
  await expect(form.getByRole('button', { name: 'Needs', exact: true })).toContainText('Acceptance');
  await form.getByLabel('Strategy name').fill('Call someone I trust');
  await form.getByLabel('How do you put it into practice?').fill('Ask if they have a few minutes to listen.');
  await form.getByRole('button', { name: 'Add to bag', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Acceptance strategies' }).getByRole('button', { name: 'Open Call someone I trust in Strategies' })).toBeVisible();
  await page.reload();
  await page.keyboard.press('Escape');
  await openInventoryOptions(page);
  await page.getByRole('radio', { name: 'By need', exact: true }).click();
  await openInventoryOptions(page);
  await page.getByRole('radio', { name: 'With strategies', exact: true }).click();
  const stocked = pockets.getByRole('button', { name: /^Acceptance, 1 saved strategy/ });
  await expect(stocked.locator('[data-ui-role="readout"]')).toHaveText('1');
  await stocked.click();
  await details.getByRole('button', { name: 'Open Call someone I trust in Strategies' }).click();
  await page.getByLabel('More actions for Call someone I trust').click();
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await openInventoryOptions(page);
  await page.getByRole('radio', { name: 'By need', exact: true }).click();
  await openInventoryOptions(page);
  await page.getByRole('radio', { name: 'All folders', exact: true }).click();
  await expect(pockets.getByRole('button', { name: /^Acceptance, no saved/ }).locator('[data-ui-role="readout"]')).toHaveText('0');
  await expect(page.getByRole('button', { name: 'Inventory options' })).not.toHaveAttribute('data-filter-active', 'true');
});

test('pick up the satchel above a filtered catalog and put it back in the same place', async ({ page }) => {
  await page.goto('/needs');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const search = page.getByRole('searchbox', { name: 'Search needs' });
  await search.fill('connection');
  await expect(page.getByLabel('Needs magnet board').locator('[data-magnet-id]')).toHaveCount(1);
  const trigger = page.getByRole('link', { name: /^Inventory,/ });
  const pin = trigger.locator('[data-satchel-pins]');
  await expect(pin).toHaveText('0');
  await expect(trigger).toBeVisible();
  await trigger.focus();
  await expect(trigger).toBeFocused();
  const scroll = await page.evaluate(() => scrollY);
  await trigger.press('Enter');
  const bag = page.getByRole('dialog', { name: 'Strategy inventory' });
  await expect(bag).toHaveAttribute('aria-modal', 'true');
  await expect(bag.getByRole('heading', { name: 'Strategy inventory' })).toBeFocused();
  await expect(page.getByRole('navigation', { name: 'Primary' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/needs$/);
  await expect(search).toHaveValue('connection');
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBeCloseTo(scroll, 0);
  await page.goForward();
  await expect(bag).toBeVisible();
  await page.goBack();
  await expect(search).toHaveValue('connection');
});

test('open the satchel while writing and close it back into the same journal draft', async ({ page }) => {
  await page.goto('/inventory/journal?compose=new');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const journal = page.getByRole('dialog', { name: 'Journal', exact: true });
  const reflection = journal.getByLabel('Reflection', { exact: true });
  await reflection.fill('A quiet morning.');
  const link = journal.getByRole('link', { name: /Open strategy inventory/ });
  await link.click();
  const bag = page.getByRole('dialog', { name: 'Strategy inventory' });
  await expect(bag).toBeVisible();
  await bag.getByRole('button', { name: 'Close strategy inventory' }).click();
  await expect(page).toHaveURL(/\/inventory\/journal\?compose=new$/);
  await expect(journal).toBeVisible();
  await expect(reflection).toHaveValue('A quiet morning.');
});

test('a direct satchel link closes to Home and respects reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/inventory/');
  await page.getByRole('button', { name: 'Close strategy inventory' }).click();
  await expect(page.getByRole('main', { name: 'Home' })).toBeVisible();
  await page.getByRole('link', { name: /^Inventory,/ }).click();
  await expect(page.getByRole('dialog', { name: 'Strategy inventory' })).toBeVisible();
  expect(await page.locator('[data-open-satchel]').evaluate(bag => bag.getAnimations().length)).toBe(0);
});

test('a card saved from a need is the same stock in the bag and removal updates the open need', async ({ page }) => {
  await routeReviewedSharedStrategies(page);
  await page.goto('/needs/connection');
  const original = page.locator('[data-strategy-card][data-position="active"]').first();
  const face = (element: Element) => {
    const css = getComputedStyle(element);
    return [css.backgroundColor, css.backgroundImage, css.borderTopColor, css.borderTopWidth, css.borderRadius];
  };
  const stock = await original.evaluate(face);
  const layout = (element: Element) => { const css = getComputedStyle(element); return [css.padding, css.display, css.flexDirection, css.gap]; };
  const originalLayout = await original.evaluate(layout);
  const title = await original.getByRole('heading').innerText();
  await original.getByRole('button', { name: 'Add to bag', exact: true }).click();
  await expect(original.getByRole('button', { name: 'Remove from bag' })).toBeEnabled();
  await page.getByRole('link', { name: 'Inventory, 1 strategy' }).click();
  await openInventoryOptions(page);
  await page.getByRole('radio', { name: 'All strategies', exact: true }).click();
  const kept = page.locator('#strategies-list [data-strategy-card]');
  await expect(kept.getByRole('heading')).toHaveText(title);
  expect(await kept.evaluate(face)).toEqual(stock);
  await kept.getByRole('button', { name: 'Open Connection folder' }).click();
  const pocket = page.getByRole('region', { name: 'Connection strategies' });
  await expect(pocket).toBeVisible();
  const filed = pocket.locator('[data-strategy-card][data-position="active"]');
  expect(await filed.evaluate(face)).toEqual(stock);
  expect(await filed.evaluate(layout)).toEqual(originalLayout);
  await expect(filed.getByRole('heading')).toHaveText(title);
  await expect(pocket.locator('[data-ui-owner="StrategyDeck"]')).toBeVisible();
  await expect(page).toHaveURL(/\/inventory$/);
  await expect(pocket.getByRole('link', { name: 'Close bag and open Connection need details' })).toHaveAttribute('href', '/needs/connection');
  await pocket.getByRole('button', { name: 'Close Connection strategies' }).click();
  await openInventoryOptions(page);
  await page.getByRole('radio', { name: 'All strategies', exact: true }).click();
  await kept.locator('summary').click();
  page.once('dialog', dialog => dialog.accept());
  await kept.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Close strategy inventory' }).click();
  await expect(page).toHaveURL(/\/needs\/connection$/);
  await expect(original.getByRole('button', { name: 'Add to bag', exact: true })).toBeEnabled();
  await expect(page.getByRole('link', { name: 'Inventory, 0 strategies' }).locator('[data-satchel-pins]')).toHaveText('0');
});

test('a phone opens directly to folders with search and add in reach', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/inventory');
  const options = page.getByRole('button', { name: 'Inventory options' });
  const first = page.getByRole('list', { name: 'Need folders' }).getByRole('button').first();
  await expect(first).toBeVisible();
  const top = (await first.boundingBox())!.y;
  expect(top).toBeLessThan(250);
  await expect(page.getByRole('button', { name: 'Add strategy', exact: true })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'View', exact: true })).toBeHidden();
  await expect(options.locator('svg')).toHaveAttribute('data-glyph', 'filter');
  await options.press('Enter');
  await expect(page.getByRole('radiogroup', { name: 'Show folders' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'All folders' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'With strategies' })).toHaveAttribute('aria-description', '0');
  await page.keyboard.press('Escape');
  await expect(options).toBeFocused();
  await expect(page.getByRole('radiogroup', { name: 'View', exact: true })).toBeHidden();
  await options.click();
  const outside = page.getByRole('list', { name: 'Need folders' }).getByRole('button').nth(18);
  await outside.click();
  await expect(page.getByRole('radiogroup', { name: 'View', exact: true })).toBeHidden();
  await expect(page.locator('#inventory-folder-deck')).toBeHidden();
  // Empty folders offer the paper automatically. Put it back before opening it by hand.
  await page.getByRole('button', { name: 'Close editor', exact: true }).click();
  await page.getByRole('button', { name: 'Add strategy', exact: true }).click();
  await expect(page.getByLabel('Strategy name')).toBeFocused();
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`the satchel entrance settles and history and reduced motion remain immediate (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto('/needs');
    const trigger = page.getByRole('link', { name: /^Inventory,/ });
    await expect(trigger).toBeVisible();
    await page.evaluate(() => {
      document.addEventListener('animationstart', event => {
        if (event.target instanceof HTMLElement && event.target.matches('[data-open-satchel]')) {
          const count = Number(sessionStorage.getItem('satchel-entrances') ?? '0');
          sessionStorage.setItem('satchel-entrances', String(count + 1));
          const pose = document.querySelector('[data-magnet-id="nav-inventory"] [data-satchel-mark]')?.getAttribute('data-satchel-pose');
          sessionStorage.setItem('satchel-entry-pose', pose ?? '');
        }
      });
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (frames, options) {
        if (this.closest('[data-open-satchel]')) sessionStorage.setItem('unexpected-satchel-animation', 'true');
        return animate.call(this, frames, options);
      };
    });
    const bag = page.getByRole('dialog', { name: 'Strategy inventory' });
    const assertOpen = async () => {
      await expect(bag.getByRole('list', { name: 'Need folders' })).toBeVisible();
      await expect(bag.locator('[data-case-fold]')).toHaveCount(0);
      await expect.poll(() => bag.evaluate(node => [node, node.querySelector('main')!].map(element => {
        const style = getComputedStyle(element);
        return [style.transform, style.opacity, element.getAnimations().length];
      }))).toEqual([['none', '1', 0], ['none', '1', 0]]);
    };
    const entrances = () => page.evaluate(() => Number(sessionStorage.getItem('satchel-entrances') ?? '0'));
    await trigger.click();
    await assertOpen();
    expect(await entrances()).toBe(reducedMotion === 'reduce' ? 0 : 1);
    if (reducedMotion !== 'reduce') {
      const pose = await page.evaluate(() => Number(sessionStorage.getItem('satchel-entry-pose')));
      expect(pose).toBeGreaterThan(0);
    }
    await page.goBack();
    await expect(bag).toHaveCount(0);
    await page.goForward();
    await assertOpen();
    expect(await entrances()).toBe(reducedMotion === 'reduce' ? 0 : 1);
    await bag.getByRole('button', { name: 'Close strategy inventory' }).click();
    await expect(page).toHaveURL(/\/needs$/);
    await expect(bag).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await trigger.click();
    await assertOpen();
    expect(await entrances()).toBe(reducedMotion === 'reduce' ? 0 : 2);
    await page.keyboard.press('Escape');
    await expect(bag).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => sessionStorage.getItem('unexpected-satchel-animation'))).toBeNull();
  });
}

test('satchel art uses its live count and fixed size in both Play states', async ({ page }) => {
  await page.goto('/needs');
  const board = page.getByLabel('Primary navigation magnets');
  await expect(board).toHaveAttribute('data-ready', 'true');
  const trigger = board.getByRole('link', { name: /^Inventory,/ });
  const mark = trigger.locator('[data-satchel-mark]');
  const size = await trigger.evaluate(node => [node.clientWidth, node.clientHeight]);
  await expect(mark).toHaveAttribute('data-satchel-frame', '0');
  await expect(mark.locator('[data-satchel-pins]')).toHaveText('0');
  const play = board.getByRole('switch');
  const track = board.locator('[data-ui-role="switchTrack"]');
  await track.click();
  await expect(play).not.toBeChecked();
  expect(await trigger.evaluate(node => [node.clientWidth, node.clientHeight])).toEqual(size);
  await track.click();
  await expect(play).toBeChecked();
  expect(await trigger.evaluate(node => [node.clientWidth, node.clientHeight])).toEqual(size);
});

for (const count of [1, 43, 143, 1243]) {
  test(`leather badge prints ${count} with a count-sized card and fixed magnet footprint`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await page.addInitScript(({ count, savedAt }) => {
      localStorage.setItem('allneeds.v2.inventory', JSON.stringify({
        schemaVersion: 1, savedAt, data: { items: Array.from({ length: count }, (_, i) => ({
          id: 'badge-' + i, title: 'Card ' + i, description: '', tags: [],
          needSlug: 'freedom', needSlugs: ['freedom'], createdAt: savedAt,
        })) },
      }));
    }, { count, savedAt });
    await page.goto('/needs');
    const trigger = page.getByRole('link', { name: `Inventory, ${count} ${count === 1 ? 'strategy' : 'strategies'}` });
    const mark = trigger.locator('[data-satchel-mark]');
    await expect(mark).toHaveAttribute('data-satchel-material', 'leather');
    await expect(mark).toHaveAttribute('viewBox', '0 0 84 72');
    const number = mark.locator('[data-satchel-pins] text');
    await expect(number).toHaveText(String(count));
    await page.evaluate(() => document.fonts.ready);
    const metrics = await number.evaluate(node => {
      const label = node as SVGTextElement;
      const style = getComputedStyle(label);
      return { width: label.getComputedTextLength(), weight: style.fontWeight,
        size: Number(label.getAttribute('font-size')), font: style.fontFamily };
    });
    expect(metrics.width).toBeLessThanOrEqual(6.1);
    expect(metrics.weight).toBe('700');
    expect(metrics.font).toContain('Arial');
    const length = String(count).length;
    const scale = length === 1 ? 1 : length === 2 ? 1.2 : 1.25;
    const badge = mark.locator('[data-satchel-pins]');
    await expect(badge).toHaveAttribute('data-satchel-badge-scale', String(scale));
    await expect(badge.locator('[data-satchel-enlarged-card] image')).toHaveCount(length === 1 ? 0 : 1);
    const transform = await badge.evaluate(node => {
      const matrix = (node as SVGGElement).transform.baseVal.consolidate()!.matrix;
      return { scale: matrix.a, anchorX: matrix.a === 1 ? 0 : matrix.e / (1 - matrix.a),
        anchorY: matrix.d === 1 ? 0 : matrix.f / (1 - matrix.d) };
    });
    expect(transform.scale).toBeCloseTo(scale);
    if (length > 1) {
      expect(transform.anchorX).toBeCloseTo(62.75);
      expect(transform.anchorY).toBeCloseTo(36);
      await expect(number).toHaveAttribute('textLength', '6');
    } else await expect(number).not.toHaveAttribute('textLength', /.+/);
    expect(metrics.size).toBeCloseTo(length === 1 ? 6.4 : length === 2 ? 6.6 : Math.max(3.6, 5.8 - (length - 3) * .8));
  });
}

test('only the inventory magnet changes frame, and closes back on its board', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/needs');
  const trigger = page.getByRole('link', { name: /^Inventory,/ });
  const mark = page.locator('[data-magnet-id="nav-inventory"] [data-satchel-mark]');
  await expect(trigger).toBeVisible();
  await page.evaluate(() => {
    const mark = document.querySelector('[data-magnet-id="nav-inventory"] [data-satchel-mark]')!;
    const poses = new Set<string>();
    const viewport = mark.querySelector<SVGSVGElement>('[data-satchel-viewport]')!;
    const geometry = () => [viewport.x.baseVal.value, viewport.y.baseVal.value,
      viewport.width.baseVal.value, viewport.height.baseVal.value,
      viewport.viewBox.baseVal.width, viewport.viewBox.baseVal.height];
    const initial = geometry();
    const observer = new MutationObserver(() => {
      if (geometry().some((value, i) => value !== initial[i])) {
        sessionStorage.setItem('satchel-body-moved', 'true');
      }
      const frame = mark.getAttribute('data-satchel-frame');
      if (frame !== '0' && frame !== '3') sessionStorage.setItem('satchel-intermediate-frame', 'true');
      const pose = mark.getAttribute('data-satchel-pose');
      if (pose && pose !== '0' && pose !== '15') {
        poses.add(pose);
        sessionStorage.setItem('satchel-distinct-poses', String(poses.size));
      }
    });
    observer.observe(mark, { attributes: true, attributeFilter: ['data-satchel-frame', 'data-satchel-pose'] });
  });
  await trigger.click();
  const bag = page.getByRole('dialog', { name: 'Strategy inventory' });
  await expect(bag).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('satchel-intermediate-frame'))).toBe('true');
  await expect(mark).toHaveAttribute('data-satchel-frame', '3');
  await expect(mark).toHaveAttribute('data-satchel-pose', '15');
  expect(await page.evaluate(() => Number(sessionStorage.getItem('satchel-distinct-poses')))).toBeGreaterThanOrEqual(5);
  await bag.getByRole('button', { name: 'Close strategy inventory' }).click();
  await expect(bag).toHaveCount(0);
  await expect(mark).toHaveAttribute('data-satchel-frame', '0');
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(() => sessionStorage.getItem('satchel-body-moved'))).toBeNull();
});

test('leather flap stays upright behind the same overlapping folders as the open inventory', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.addInitScript(savedAt => {
    localStorage.setItem('allneeds.v2.inventory', JSON.stringify({
      schemaVersion: 1, savedAt, data: { items: [
        { id: 'one', title: 'One card', description:'', tags:[], needSlug: 'freedom', needSlugs: ['freedom', 'autonomy'], createdAt: savedAt },
      ] },
    }));
  }, savedAt);
  await page.goto('/needs');
  const trigger = page.locator('[data-magnet-id="nav-inventory"]');
  const mark = trigger.locator('[data-satchel-mark]');
  const badge = mark.locator('[data-satchel-pins]');
  const cover = mark.locator('[data-satchel-cover]');
  const lining = mark.locator('[data-satchel-lining]');
  const folders = mark.locator('[data-satchel-folder]');
  const bag = page.locator('[data-open-satchel]');
  const size = () => mark.evaluate(el => [el.clientWidth, el.clientHeight]);
  await expect(trigger).toHaveAccessibleName('Inventory, 1 strategy');
  await expect(badge).toHaveText('1');
  await expect(cover).toBeVisible();
  const atlasDecode = async () => mark.locator('image').first().evaluate(async node => {
    const image = new Image();
    image.src = node.getAttribute('href') ?? '';
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  });
  expect(await atlasDecode()).toEqual([672, 2304]);
  const closed = await size();
  const viewport = mark.locator('[data-satchel-viewport]');
  await expect(viewport).toHaveAttribute('viewBox', '0 0 168 144');
  await expect(viewport).toHaveAttribute('overflow', 'hidden');
  await expect(badge).toBeVisible();
  await trigger.click();
  await expect(bag).toBeVisible();
  await expect(mark).toHaveAttribute('data-satchel-frame', '3');
  await expect(cover).toBeHidden();
  expect(await atlasDecode()).toEqual([672, 2304]);
  await expect(mark.locator('[data-satchel-body]')).toHaveAttribute('data-satchel-art-frame', '15');
  await expect(folders).toHaveCount(4);
  const slugs = () => folders.evaluateAll(tabs => tabs.map(tab => tab.getAttribute('data-satchel-folder')));
  const actual = await bag.locator('[data-folder-deck] button').evaluateAll(buttons =>
    buttons.slice(0, 4).map(button => button.id.replace('inventory-need-', '')));
  expect(actual.slice(0, 2)).toEqual(['autonomy', 'freedom']);
  expect(await slugs()).toEqual(actual);
  expect(await size()).toEqual(closed);
  await expect(lining).toBeVisible();
  const tabs = await folders.evaluateAll(els => els.map(el => el.getBoundingClientRect().top));
  for (let i = 1; i < tabs.length; i++) expect(tabs[i]).toBeGreaterThan(tabs[i - 1]!);

  await openInventoryOptions(page);
  await page.getByRole('radio', { name: 'With strategies', exact: true }).click();
  await bag.getByRole('button', { name: 'Close strategy inventory' }).click();
  await expect(mark).toHaveAttribute('data-satchel-frame', '0');
  await expect(folders).toHaveCount(0);
  await expect(lining).toBeHidden();
  await expect(cover).toBeVisible();
  await trigger.press('Enter');
  await expect(bag).toBeVisible();
  await expect(folders).toHaveCount(2);
  await expect(mark.locator('[data-satchel-body]')).toHaveAttribute('data-satchel-art-frame', '12');
  expect(await slugs()).toEqual(['autonomy', 'freedom']);
  await expect(bag.locator('[data-folder-deck] button')).toHaveCount(2);
});

test('the flap has a touch close gesture and the paper stays at the front of the bag', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/inventory');
  const bag = page.getByRole('dialog', { name: 'Strategy inventory' });
  const deck = bag.getByRole('list', { name: 'Need folders' });
  const paper = bag.getByRole('button', { name: 'Add strategy', exact: true });
  const before = await paper.boundingBox();
  await bag.getByRole('slider', { name: 'Rummage through folders' }).press('ArrowDown');
  await expect.poll(() => deck.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  expect(await paper.boundingBox()).toEqual(before);
  await paper.click();
  await expect(bag.getByLabel('Strategy name')).toBeFocused();
  const flap = bag.locator('[data-satchel-swipe-handle]');
  const drag = (type: string, clientY: number) => flap.dispatchEvent(type, {
    pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: 120, clientY, bubbles: true,
  });
  const dock = (await bag.boundingBox())!;
  const pocket = bag.locator('[data-case-front-pocket]');
  const pocketTop = (await pocket.boundingBox())!.y;
  await drag('pointerdown', 50);
  await drag('pointermove', 170);
  expect((await bag.boundingBox())!.y).toBeCloseTo(dock.y + 120);
  expect((await pocket.boundingBox())!.y).toBeCloseTo(pocketTop + 120);
  await drag('pointermove', 50);
  await drag('pointerup', 50);
  await flap.dispatchEvent('click', { detail: 1 });
  expect(await bag.boundingBox()).toEqual(dock);
  await expect(bag.getByLabel('Strategy name')).toBeVisible();
  await drag('pointerdown', 50);
  await drag('pointermove', 170);
  await drag('pointerup', 170);
  await expect(bag).toHaveCount(0);
});

test('filing wheel seeks to both absolute ends and follows vertical rummaging', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/inventory');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const bag = page.getByRole('dialog', { name: 'Strategy inventory' });
  const deck = bag.getByRole('list', { name: 'Need folders' });
  const wheel = bag.getByRole('slider', { name: 'Rummage through folders' });
  const paper = bag.getByRole('button', { name: 'Add strategy', exact: true });
  const paperBounds = await paper.boundingBox();
  const max = Number(await wheel.getAttribute('max'));
  expect(max).toBeGreaterThan(1);
  await expect(wheel).toHaveValue('0');
  const rail = await wheel.boundingBox();
  expect(rail).not.toBeNull();
  expect(rail!.height).toBeGreaterThan(rail!.width * 2);
  await page.mouse.move(rail!.x + rail!.width / 2, rail!.y + 13);
  await page.mouse.down();
  await page.mouse.move(rail!.x + rail!.width / 2, rail!.y + rail!.height - 1, { steps: 10 });
  await page.mouse.up();
  await expect(wheel).toHaveValue(String(max));
  await expect.poll(() => deck.evaluate(node => Math.abs(node.scrollHeight - node.clientHeight - node.scrollTop))).toBeLessThanOrEqual(1);
  await wheel.focus();
  await wheel.press('Home');
  await expect(wheel).toHaveValue('0');
  await wheel.press('End');
  await expect(wheel).toHaveValue(String(max));
  await expect.poll(() => deck.evaluate(node => Math.abs(node.scrollHeight - node.clientHeight - node.scrollTop))).toBeLessThanOrEqual(1);
  await wheel.press('Home');
  await expect(wheel).toHaveValue('0');
  await expect.poll(() => deck.evaluate(node => node.scrollTop)).toBe(0);
  await deck.evaluate(node => node.scrollTo({ top: node.scrollHeight, behavior: 'instant' }));
  await expect(wheel).toHaveValue(String(max));
  await wheel.press('ArrowUp');
  await expect.poll(async () => Number(await wheel.inputValue())).toBeLessThan(max);
  expect(await paper.boundingBox()).toEqual(paperBounds);
  await bag.getByRole('searchbox', { name: 'Find a need' }).fill('Acceptance');
  await expect(wheel).toHaveCount(0);
  await expect(deck.getByRole('button')).toHaveCount(1);
});

test('the phone bag fills the compartment and leaves a blurred strip of the previous page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/needs');
  await page.getByRole('link', { name: /^Inventory,/ }).click();
  const bag = page.getByRole('dialog', { name: 'Strategy inventory' });
  const deck = bag.getByRole('list', { name: 'Need folders' });
  const rail = bag.getByRole('slider', { name: 'Rummage through folders' });
  const flap = bag.getByRole('button', { name: 'Close strategy inventory' });
  await expect(bag).toBeVisible();
  await expect(bag.getByText('Swipe down to close', { exact: true })).toHaveCount(0);
  await expect.poll(() => bag.evaluate(node => getComputedStyle(node).transform)).toBe('none');
  const [b, d, r, f] = await Promise.all([bag.boundingBox(), deck.boundingBox(), rail.boundingBox(), flap.boundingBox()]);
  expect(b!.y).toBeGreaterThan(12);
  expect(d!.height).toBeGreaterThan(b!.height * .65);
  expect(r!.width).toBeLessThanOrEqual(30);
  expect(f!.height).toBeLessThan(60);
  const backdrop = () => bag.locator('xpath=..').evaluate(node => {
    const layer = getComputedStyle(node, '::before');
    return { filter: layer.backdropFilter, height: parseFloat(layer.height) };
  });
  const docked = await backdrop();
  expect(docked.filter).toContain('blur');
  await page.mouse.move(f!.x + f!.width / 2, f!.y + f!.height / 2);
  await page.mouse.down();
  await page.mouse.move(195, 300);
  const pulled = await backdrop();
  expect(pulled.filter).toBe(docked.filter);
  expect(pulled.height).toBeGreaterThanOrEqual((await bag.boundingBox())!.y);
  await page.mouse.move(195, f!.y + f!.height / 2);
  await page.mouse.up();
  await expect.poll(backdrop).toEqual(docked);
});

test('desktop shows compact folder columns and no filing wheel', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/inventory');
  const bag = page.getByRole('dialog', { name: 'Strategy inventory' });
  const deck = bag.getByRole('list', { name: 'Need folders' });
  await expect(bag.getByRole('slider', { name: 'Rummage through folders' })).toBeHidden();
  const rows = await deck.locator('li').evaluateAll(nodes => nodes.slice(0, 3).map(node => {
    const b = node.getBoundingClientRect(); return { x:b.x, y:b.y };
  }));
  expect(rows[1]!.x).toBeGreaterThan(rows[0]!.x);
  expect(rows[1]!.y).toBeCloseTo(rows[0]!.y, 0);
  await deck.getByRole('button', { name: /^Acceptance,/ }).click();
  await expect(bag.getByRole('region', { name: 'Acceptance strategies' })).toBeVisible();
  await expect(bag.getByText('Close bag', { exact:true })).toBeVisible();
});

test('filing wheel stays synchronized during rapid native scrolling without replacing folders', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/inventory');
  const bag = page.getByRole('dialog', { name: 'Strategy inventory' });
  const deck = bag.getByRole('list', { name: 'Need folders' });
  const wheel = bag.getByRole('slider', { name: 'Rummage through folders' });
  await expect(wheel).toBeVisible();
  const result = await deck.evaluate(async node => {
    const range = document.querySelector<HTMLInputElement>('[aria-controls="inventory-folder-deck"]')!;
    const first = node.firstElementChild;
    const max = node.scrollHeight - node.clientHeight;
    const settle = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    const observations: number[] = [];
    for (const fraction of [.1,.3,.7,.9,.4,0,1]) {
      node.scrollTop = max * fraction;
      await settle();
      observations.push(Math.abs(Number(range.value) - Math.round(node.scrollTop / max * 1000)));
    }
    // Feed a burst of range input before the next paint; only the latest
    // requested position should be applied, not a queue of stale seeks.
    for (const position of [100,800,350,625]) {
      range.value = String(position);
      range.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await settle();
    await settle();
    return { sameFolder: first === node.firstElementChild, observations, position: Number(range.value), actual: Math.round(node.scrollTop / max * 1000) };
  });
  expect(result.sameFolder).toBe(true);
  expect(Math.max(...result.observations)).toBeLessThanOrEqual(2);
  expect(Math.abs(result.position - 625)).toBeLessThanOrEqual(1);
  expect(Math.abs(result.actual - 625)).toBeLessThanOrEqual(1);
});

test('an open folder uses the entire bag compartment with the shared card stack', async ({ page }) => {
  await page.setViewportSize({ width:390,height:844 });
  await routeReviewedSharedStrategies(page);
  await page.goto('/needs/connection');
  await page.locator('[data-strategy-card][data-position="active"]').first().getByRole('button', { name:'Add to bag',exact:true }).click();
  await page.getByRole('link', { name:'Inventory, 1 strategy' }).click();
  const bag = page.getByRole('dialog', { name:'Strategy inventory' });
  const folders = bag.getByRole('list', { name:'Need folders' });
  const row = folders.getByRole('button', { name:/^Connection, 1 saved/ });
  const label = row.locator('[data-folder-label]');
  await expect(label.locator('[data-feature-mark]')).toBeVisible();
  await row.click();
  const folder = bag.getByRole('region', { name:'Connection strategies' });
  await expect(folder.locator('[data-ui-owner="StrategyDeck"]')).toBeVisible();
  await expect(bag.locator('#inventory-folder-deck')).toBeHidden();
  await expect(bag.getByRole('searchbox', { name:'Find a need' })).toBeHidden();
  const [bounds, lining] = await Promise.all([folder.boundingBox(), bag.locator('[data-case-lining]').boundingBox()]);
  expect(bounds!.height).toBeGreaterThan(lining!.height * .9);
  await folder.getByRole('button', { name:'Close Connection strategies' }).click();
  await expect(row).toBeFocused();
});

test('add to bag gives one local save and animates the existing navigation satchel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await routeReviewedSharedStrategies(page);
  await page.goto('/needs/connection');
  const card = page.locator('[data-strategy-card][data-position="active"]').first();
  const mark = page.locator('[data-magnet-id="nav-inventory"] [data-satchel-mark]');
  await expect(card.getByRole('button', { name:'Add to bag', exact:true })).toHaveCount(1);
  await expect(card.getByRole('button', { name:'Save to profile', exact:true })).toHaveCount(0);
  await mark.evaluate(node => {
    const observer = new MutationObserver(() => {
      if (node.querySelector('[data-satchel-deposit-paper]')) sessionStorage.setItem('deposit-paper-seen','yes');
    });
    observer.observe(node, { childList:true, subtree:true });
  });
  await card.getByRole('button', { name:'Add to bag',exact:true }).click();
  await expect(card.getByRole('button', { name:'Remove from bag',exact:true })).toBeEnabled();
  await expect(mark.locator('[data-satchel-pins]')).toHaveText('1');
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('deposit-paper-seen'))).toBe('yes');
  await expect(mark).toHaveAttribute('data-satchel-deposit','idle');
  await expect(page).toHaveURL(/\/needs\/connection$/);
  await page.getByRole('link', { name:'Inventory, 1 strategy' }).click();
  const bag = page.getByRole('dialog',{name:'Strategy inventory'});
  await expect(bag.getByText('Saved in this browser.',{exact:true})).toBeVisible();
  await bag.getByRole('button',{name:'Sign in to back up your bag'}).click();
  await expect(bag).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Account & data',exact:true})).toBeVisible();
});

test('reduced motion still files a card without the deposit animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion:'reduce' });
  await routeReviewedSharedStrategies(page);
  await page.goto('/needs/connection');
  const mark = page.locator('[data-magnet-id="nav-inventory"] [data-satchel-mark]');
  await page.locator('[data-strategy-card][data-position="active"]').first().getByRole('button',{name:'Add to bag',exact:true}).click();
  await expect(mark).toHaveAttribute('data-satchel-deposit','idle');
  await expect(mark).toHaveAttribute('data-satchel-frame','0');
  await expect(mark.locator('[data-satchel-pins]')).toHaveText('1');
});

test('paper toggle files and withdraws the same card without a duplicate', async ({ page }) => {
  await routeReviewedSharedStrategies(page);
  await page.goto('/needs/connection');
  const card = page.locator('[data-strategy-card][data-position="active"]').first();
  const button = card.locator('[data-save-target="bag"]');
  await expect(button).toHaveAttribute('data-paper-filed','false');
  await button.click();
  await expect(button).toHaveAttribute('data-paper-filed','true');
  await expect(button).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('link', { name:'Inventory, 1 strategy' })).toBeVisible();
  await button.click();
  await expect(button).toHaveAttribute('data-paper-filed','false');
  await expect(page.getByRole('link', { name:/^Inventory, 0 strateg/ })).toBeVisible();
  await button.click();
  await expect(page.getByRole('link', { name:'Inventory, 1 strategy' })).toBeVisible();
});

test('short phone folder shows full strategy text without an inner clipped reading area', async ({ page }) => {
  await page.setViewportSize({ width:390,height:640 });
  await routeReviewedSharedStrategies(page);
  await page.goto('/needs/connection');
  await page.locator('[data-strategy-card][data-position="active"]').first().getByRole('button',{name:'Add to bag',exact:true}).click();
  await page.getByRole('link',{name:'Inventory, 1 strategy'}).click();
  const bag = page.getByRole('dialog',{name:'Strategy inventory'});
  await bag.getByRole('button',{name:/^Connection, 1 saved/}).click();
  const folder = bag.getByRole('region',{name:'Connection strategies'});
  const body = folder.locator('[data-position="active"] [data-deck-card-body]');
  await expect(body).toBeVisible();
  expect(await body.evaluate(node => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
  await expect(folder.getByRole('button',{name:'Remove from bag'})).toBeEnabled();
  await folder.getByRole('button',{name:'Remove from bag'}).click();
  await expect(folder.locator('[data-strategy-card]')).toHaveCount(0);
  await expect(bag.getByRole('button', {name:'Add strategy', exact:true})).toBeVisible();
  await expect(bag.locator('#inventory-form-shell')).toBeHidden();
});

test('older saved catalog card is filed on both the live Need and feed without rewriting the profile', async ({page}) => {
  await routeReviewedSharedStrategies(page);
  await page.addInitScript(() => {
    if (localStorage.getItem('membership-fixture')) return;
    localStorage.setItem('membership-fixture','yes');
    const item = {id:'old-profile-card',title:'Call a parent',description:'Call a parent you trust and let yourself hear their care.',need:'Support',needSlug:'support',needSlugs:['support'],tags:['support'],personal:false,shareWithNat:false,sourceNeedPage:'support',strategySlug:'old-call-a-parent',createdAt:'2025-01-01T00:00:00Z',visibility:'private',contributor:{name:'Nat',location:'Missouri'}};
    const other = {...item,id:'personal-original',personal:true,strategySlug:'',description:'My own different strategy.'};
    localStorage.setItem('allneeds.v2.inventory',JSON.stringify({schemaVersion:1,savedAt:'2025-01-01T00:00:00Z',data:{items:[item,other]}}));
    localStorage.setItem('membership-fixture-original',localStorage.getItem('allneeds.v2.inventory')!);
  });
  await page.goto('/needs/support');
  await page.getByRole('button',{name:'View all',exact:true}).click();
  const card = page.locator('[data-strategy-slug="community-16"]');
  await expect(card.getByRole('button',{name:'Remove from bag'})).toBeVisible();
  await expect(card.locator('[data-save-target="bag"]')).toHaveAttribute('data-paper-filed','true');
  await page.goto('/feed');
  const saved = page.getByRole('button',{name:'Remove Call a parent from bag'});
  await expect(saved).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('allneeds.v2.inventory')===localStorage.getItem('membership-fixture-original'))).toBe(true);
  page.once('dialog',dialog=>dialog.dismiss());
  await saved.click();
  await expect(saved).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('allneeds.v2.inventory')===localStorage.getItem('membership-fixture-original'))).toBe(true);
  page.once('dialog',dialog=>dialog.accept());
  await saved.click();
  await expect(page.getByRole('button',{name:'Add Call a parent to bag'})).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('allneeds.v2.inventory')!).data.items.map((entry:{id:string})=>entry.id))).toEqual(['personal-original']);
});


test('folder paper keeps the same footprint as the Need page on desktop and mobile', async ({ page }) => {
  await page.setViewportSize({ width:1440, height:1000 });
  await routeReviewedSharedStrategies(page);
  await page.goto('/needs/connection');
  const original = page.locator('[data-strategy-deck] [data-position="active"]').first();
  const geometry = (card: typeof original) => card.evaluate(node => {
    const {width, height} = node.getBoundingClientRect();
    const {padding, fontSize} = getComputedStyle(node);
    return {width, height, padding, fontSize};
  });
  await expect(original).toBeVisible();
  const before = await geometry(original);
  const title = await original.getByRole('heading').innerText();
  await original.getByRole('button', {name:'Add to bag', exact:true}).click();
  await page.getByRole('link', {name:'Inventory, 1 strategy'}).click();
  const bag = page.getByRole('dialog', {name:'Strategy inventory'});
  await bag.getByRole('button', {name:/^Connection, 1 saved/}).click();
  const folder = bag.getByRole('region', {name:'Connection strategies'});
  const filed = folder.locator('[data-strategy-deck] [data-position="active"]');
  await expect(filed.getByRole('heading')).toHaveText(title);
  const after = await geometry(filed);
  expect(Math.abs(after.width-before.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(after.height-before.height)).toBeLessThanOrEqual(1);
  expect(after.padding).toBe(before.padding);
  expect(after.fontSize).toBe(before.fontSize);
  const body = filed.locator('[data-deck-card-body]');
  expect(await body.evaluate(node => node.scrollHeight-node.clientHeight)).toBeLessThanOrEqual(1);
  // The Need page stays mounted behind the open folder. Measure the same
  // card in both contexts, on either side of the wrapping folder tab.
  for (const viewport of [{width:393, height:793}, {width:390, height:844}, {width:320, height:568}]) {
    await page.setViewportSize(viewport);
    const [onPage, inFolder] = await Promise.all([geometry(original), geometry(filed)]);
    expect(Math.abs(inFolder.width - onPage.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(inFolder.height - onPage.height)).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({width:1440, height:1000});
  await bag.getByRole('button', {name:'Add strategy', exact:true}).click();
  const writing = bag.locator('#inventory-form');
  await expect(writing).toBeVisible();
  expect(Math.abs((await geometry(writing)).width-before.width)).toBeLessThanOrEqual(1);
});


test('empty folders offer the same writing paper once per visit without opening the keyboard', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/inventory');
  const bag = page.getByRole('dialog', {name:'Strategy inventory'});
  const shell = bag.locator('#inventory-form-shell');
  const paper = bag.locator('#inventory-form');
  const title = paper.getByLabel('Strategy name');
  const back = bag.getByRole('button', {name:'Close editor', exact:true});
  const add = bag.getByRole('button', {name:'Add strategy', exact:true});
  await bag.getByRole('button', {name:/^Acceptance, no saved/}).click();
  await expect(shell).toBeVisible();
  await expect(back).toBeFocused();
  await expect(title).not.toBeFocused();
  const openTab = bag.getByRole('button', {name:'Close Acceptance strategies'});
  await expect(openTab).toBeVisible();
  const [tabBox, paperBox] = await Promise.all([openTab.boundingBox(), paper.boundingBox()]);
  expect(tabBox!.y + tabBox!.height).toBeLessThanOrEqual(paperBox!.y + 1);
  await expect(paper.getByRole('button', {name:'Needs', exact:true})).toContainText('Acceptance');
  expect(await shell.locator('div').first().evaluate(node=>getComputedStyle(node).animationName)).toBe('none');
  await back.click();
  const folder = bag.getByRole('region', {name:'Acceptance strategies'});
  await expect(folder).toBeVisible();
  await expect(shell).toBeHidden();
  await expect(folder.locator('[data-strategy-card]')).toHaveCount(0);
  await expect(folder.locator('#inventory-form')).toBeHidden();
  await expect(add).toBeVisible();
  await folder.getByRole('button', {name:'Close Acceptance strategies'}).click();
  await bag.getByRole('button', {name:/^Accomplishment, no saved/}).click();
  await expect(paper.getByRole('button', {name:'Needs', exact:true})).toContainText('Accomplishment');
  await title.fill('Practice a small skill');
  await back.dispatchEvent('pointerdown',{pointerId:77,pointerType:'touch',isPrimary:true,clientX:100,clientY:500,bubbles:true});
  await back.dispatchEvent('pointerup',{pointerId:77,pointerType:'touch',isPrimary:true,clientX:100,clientY:600,bubbles:true});
  await expect(shell).toBeHidden();
  await expect(bag.getByRole('region',{name:'Accomplishment strategies'})).toBeVisible();
  await add.click();
  await expect(title).toHaveValue('Practice a small skill');
  await page.keyboard.press('Escape');
  await expect(shell).toBeHidden();
  await expect(add).toBeVisible();
});


test('the visible folder tab closes the writing editor and returns directly to the folders', async ({page}) => {
  await page.setViewportSize({width:390,height:640});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/inventory');
  const bag = page.getByRole('dialog', {name:'Strategy inventory'});
  const row = bag.getByRole('button', {name:/^Acceptance, no saved/});
  await row.click();
  const folder = bag.getByRole('region', {name:'Acceptance strategies'});
  const form = folder.locator('#inventory-form');
  await expect(form).toBeVisible();
  await expect(bag.locator('#inventory-form')).toHaveCount(1);
  await form.getByLabel('Strategy name').fill('Keep my unfinished paper');
  await form.getByLabel('How do you put it into practice?').fill('Write a few words when I have time.');
  const close = folder.getByRole('button', {name:'Close Acceptance strategies'});
  await expect(close).toBeInViewport();
  await close.click();
  await expect(folder).toHaveCount(0);
  await expect(bag.locator('#inventory-form-shell')).toBeHidden();
  await expect(row).toBeFocused();
  await row.click();
  await expect(folder.locator('#inventory-form').getByLabel('Strategy name')).toHaveValue('Keep my unfinished paper');
  await expect(folder.locator('#inventory-form').getByLabel('How do you put it into practice?')).toHaveValue('Write a few words when I have time.');
  await bag.getByRole('button',{name:'Close editor',exact:true}).click();
  await expect(folder).toBeVisible();
  await expect(bag.locator('#inventory-form-shell')).toBeHidden();
});

test('leather pocket exposes the same cardstock used by the strategy composer', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('/needs');
  await page.getByRole('link', { name: /^Inventory,/ }).click();
  const bag = page.getByRole('dialog', { name: 'Strategy inventory' });
  const tab = bag.getByRole('button', { name: 'Add strategy', exact: true });
  await expect(tab).toBeVisible();
  await expect(tab).toHaveAttribute('data-strategy-sheet-tab', '');
  const paint = (node: Element) => {
    const style = getComputedStyle(node);
    return [style.backgroundColor, style.backgroundImage, style.color];
  };
  const before = await tab.evaluate(paint);
  await tab.click();
  const form = bag.locator('form[data-material-role="cardstock"]');
  await expect(form).toBeVisible();
  expect(await form.evaluate(paint)).toEqual(before);
});
