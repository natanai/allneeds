import type { Page } from '@playwright/test';

import { openInventoryOptions, expect, test, openCheckInReview } from './fixtures';

function collectRuntimeProblems(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      problems.push(`${message.type()}: ${message.text()}`);
    }
  });
  return problems;
}

test('an Observation draft survives routes and reload, then copies safely into direct writing', async ({ page }) => {
  const runtimeProblems = collectRuntimeProblems(page);
  const observation = 'Tuesday at 3 p.m. in the kitchen, I heard “Please wait” twice.';
  await page.goto('/observations');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const editor = page.getByLabel('What did you notice?');
  await editor.fill(observation);
  const loadMatches = page.getByRole('button', { name: 'Explore possible feelings and needs' });
  await expect(loadMatches).toBeEnabled();
  await loadMatches.click();
  await page.getByRole('radio', { name: 'Met', exact: true }).click();

  const nav = page.getByLabel('Primary navigation magnets');
  await nav.getByRole('link', { name: 'Needs', exact: true }).click();
  await nav.getByRole('link', { name: 'Observations', exact: true }).click();
  await expect(editor).toHaveText(observation);
  await expect(page.getByRole('radio', { name: 'Met', exact: true })).toBeChecked();
  await expect(page.getByRole('heading', { name: 'Feelings and Needs to explore' })).toBeVisible();

  await page.reload();
  await expect(editor).toHaveText(observation);
  await expect(page.getByRole('radio', { name: 'Met', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Write directly in Journal', exact: true }).click();

  const journalDialog = page.getByRole('dialog', { name: 'Journal' });
  await expect(journalDialog).toBeVisible();
  await expect(journalDialog.getByLabel('Reflection')).toHaveValue(observation);
  await journalDialog.getByRole('button', { name: 'Clear', exact: true }).click();
  await journalDialog.getByRole('button', { name: 'Close full screen journal' }).click();
  await nav.getByRole('link', { name: 'Observations', exact: true }).click();
  await expect(editor).toHaveText(observation);
  expect(runtimeProblems).toEqual([]);
});

test('Journal drafts survive close/reload and successful save or clear removes them', async ({ page }) => {
  const runtimeProblems = collectRuntimeProblems(page);
  await page.goto('/inventory/journal?compose=new');
  let dialog = page.getByRole('dialog', { name: 'Journal' });
  await dialog.getByLabel('Reflection').fill('I noticed relief after asking for help.');
  await dialog.getByRole('button', { name: 'Feeling', exact: true }).click();
  let feelingPicker = page.getByRole('dialog', { name: 'Feelings' });
  const relieved = feelingPicker.getByRole('slider', { name: 'Relieved intensity; zero means not selected', exact: true });
  await relieved.press('End');
  await relieved.press('ArrowLeft');
  await relieved.press('ArrowLeft');
  await expect(relieved).toHaveValue('8');
  await feelingPicker.getByRole('button', { name: 'Done', exact: true }).click();
  await dialog.getByRole('button', { name: 'Needs', exact: true }).click();
  const needsPicker = page.getByRole('dialog', { name: 'Needs' });
  await needsPicker.getByRole('option', { name: 'Support', exact: true }).click();
  await needsPicker.getByRole('button', { name: 'Done', exact: true }).click();
  await dialog.getByLabel('Tags', { exact: true }).fill('work, support');
  await page.waitForTimeout(250);
  await dialog.getByRole('button', { name: 'Close full screen journal' }).click();

  await page.reload();
  dialog = page.getByRole('dialog', { name: 'Journal' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Reflection')).toHaveValue('I noticed relief after asking for help.');
  await expect(dialog.getByRole('button', { name: 'Feeling', exact: true })).toContainText('Relieved');
  await expect(dialog.getByRole('button', { name: 'Needs', exact: true })).toContainText('Support');
  await expect(dialog.getByLabel('Tags', { exact: true })).toHaveValue('work, support');
  await dialog.getByRole('button', { name: 'Feeling', exact: true }).click();
  feelingPicker = page.getByRole('dialog', { name: 'Feelings' });
  await expect(feelingPicker.getByRole('slider', { name: 'Relieved intensity; zero means not selected', exact: true })).toHaveValue('8');
  await feelingPicker.getByRole('button', { name: 'Done', exact: true }).click();

  await dialog.getByRole('button', { name: 'Clear', exact: true }).click();
  await dialog.getByRole('button', { name: 'Close full screen journal' }).click();
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Journal' })).toHaveCount(0);

  await page.getByRole('button', { name: 'New entry', exact: true }).click();
  await page.getByRole('dialog', { name: 'New entry', exact: true }).getByRole('button', { name: 'Write directly in Journal', exact: true }).click();
  dialog = page.getByRole('dialog', { name: 'Journal' });
  await dialog.getByLabel('Reflection').fill('Saved journal continuity check.');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'History settings', exact: true }).click();
  await page.getByText('Journal entries', { exact: true }).click();
  await expect(page.getByText('Saved journal continuity check.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Journal' })).toHaveCount(0);
  await page.getByRole('button', { name: 'History settings', exact: true }).click();
  await page.getByText('Journal entries', { exact: true }).click();
  await expect(page.getByText('Saved journal continuity check.', { exact: true })).toBeVisible();
  expect(runtimeProblems).toEqual([]);
});

test('Body Cue values restore after reload and Reset remains permanent', async ({ page }) => {
  const runtimeProblems = collectRuntimeProblems(page);
  await page.goto('/feelings/body-cues');
  const cue = page.getByRole('slider', { name: 'Tight or constricted intensity', exact: true });
  await cue.fill('6.5');
  await expect(cue).toHaveValue('6.5');
  await expect(page.getByText('1 cue selected', { exact: true })).toBeVisible();

  await page.reload();
  await expect(cue).toHaveValue('6.5');
  await expect(page.getByText('1 cue selected', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reset all cues' }).click();
  await expect(cue).toHaveValue('0');
  await page.reload();
  await expect(cue).toHaveValue('0');
  await expect(page.getByText('0 cues selected', { exact: true })).toBeVisible();
  expect(runtimeProblems).toEqual([]);
});

test('Inventory and per-Need strategy drafts restore independently and clear after saving', async ({ page }) => {
  const runtimeProblems = collectRuntimeProblems(page);
  await page.goto('/inventory');
  const paper = page.getByRole('button', { name: 'Add strategy', exact: true });
  await paper.click();
  const inventoryForm = page.locator('#inventory-form');
  await inventoryForm.getByLabel('Strategy name').fill('Ask for a quiet hour');
  await inventoryForm.getByLabel('How do you put it into practice?').fill('Put one protected hour on the calendar.');
  await inventoryForm.getByRole('button', { name: 'Needs', exact: true }).click();
  const needPicker = inventoryForm.getByRole('dialog', { name: 'Choose one or more needs' });
  await needPicker.getByRole('option', { name: 'Peace', exact: true }).click();
  await needPicker.getByRole('button', { name: 'Done', exact: true }).click();
  await inventoryForm.getByLabel('First name (optional)').fill('Local tester');
  await page.getByRole('button', { name: 'Close editor', exact: true }).click();
  await expect(inventoryForm).toBeHidden();
  await openInventoryOptions(page);
  await page.getByRole('radio', { name: 'Empty folders', exact: true }).click();

  const nav = page.getByLabel('Primary navigation magnets');
  await page.getByRole('button', { name: 'Close strategy inventory' }).click();
  await nav.getByRole('link', { name: 'Needs', exact: true }).click();
  await nav.getByRole('link', { name: /Inventory/ }).click();
  await paper.click();
  await expect(inventoryForm.getByLabel('Strategy name')).toHaveValue('Ask for a quiet hour');
  await expect(inventoryForm.getByLabel('How do you put it into practice?')).toHaveValue('Put one protected hour on the calendar.');
  await expect(inventoryForm.getByRole('button', { name: 'Needs', exact: true })).toContainText('Peace');
  await page.getByRole('button', { name: 'Close editor', exact: true }).click();
  await openInventoryOptions(page);
  await expect(page.getByRole('radio', { name: 'Empty folders', exact: true })).toBeChecked();

  await page.reload();
  await paper.click();
  await expect(inventoryForm.getByLabel('Strategy name')).toHaveValue('Ask for a quiet hour');
  await inventoryForm.getByRole('button', { name: 'Add to bag', exact: true }).click();
  await page.reload();
  await paper.click();
  await expect(inventoryForm.getByLabel('Strategy name')).toHaveValue('');
  await expect(inventoryForm.getByLabel('How do you put it into practice?')).toHaveValue('');
  // A folder opened after saving can preselect its need; the old draft is cleared.

  await page.goto('/needs/love-caring');
  let needForm = page.locator('#suggestion-form');
  await needForm.getByLabel('Strategy name').fill('Send a caring message');
  await needForm.getByLabel('How do you put it into practice?').fill('Choose one person and send a specific appreciation.');
  await page.goto('/needs/support');
  needForm = page.locator('#suggestion-form');
  await expect(needForm.getByLabel('Strategy name')).toHaveValue('');
  await page.goBack();
  needForm = page.locator('#suggestion-form');
  await expect(needForm.getByLabel('Strategy name')).toHaveValue('Send a caring message');
  await expect(needForm.getByLabel('How do you put it into practice?')).toHaveValue('Choose one person and send a specific appreciation.');
  await needForm.getByRole('button', { name: 'Add to bag', exact: true }).click();
  await page.reload();
  await expect(needForm.getByLabel('Strategy name')).toHaveValue('');
  await expect(needForm.getByRole('button', { name: 'Needs', exact: true })).toContainText('Love/Caring');
  expect(runtimeProblems).toEqual([]);
});

test('a downloaded device backup restores removed Inventory data through the visible import flow', async ({ page }, testInfo) => {
  const runtimeProblems = collectRuntimeProblems(page);
  await page.goto('/inventory');
  await page.getByRole('button', { name: 'Add strategy', exact: true }).click();
  const inventoryForm = page.locator('#inventory-form');
  await inventoryForm.getByLabel('Strategy name').fill('Backup restoration walk');
  await inventoryForm.getByLabel('How do you put it into practice?').fill('Take a quiet ten-minute walk after lunch.');
  await inventoryForm.getByRole('button', { name: 'Needs', exact: true }).click();
  const needPicker = inventoryForm.getByRole('dialog', { name: 'Choose one or more needs' });
  await needPicker.getByRole('option', { name: 'Peace', exact: true }).click();
  await needPicker.getByRole('button', { name: 'Done', exact: true }).click();
  await inventoryForm.getByRole('button', { name: 'Add to bag', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Backup restoration walk' })).toBeVisible();

  // Saving opens the selected folder. Return to the folder list before backing up that view.
  await page.getByRole('button', { name: 'Close Peace strategies', exact: true }).click();
  await page.getByRole('button', { name: 'Close strategy inventory' }).click();
  await page.getByRole('button', { name: 'Open menu' }).click();
  let menu = page.getByRole('dialog', { name: 'allneeds.app menu' });
  await menu.getByRole('button', { name: /Account & data/ }).click();
  const downloadPromise = page.waitForEvent('download');
  await menu.getByRole('button', { name: 'Download backup', exact: true }).click();
  const download = await downloadPromise;
  const backupPath = testInfo.outputPath('allneeds-local-backup.json');
  await download.saveAs(backupPath);
  await menu.getByRole('button', { name: 'Close menu' }).click();

  await page.getByRole('link', { name: /^Inventory,/ }).click();
  await openInventoryOptions(page);
  await page.getByRole('radio', { name: 'All strategies', exact: true }).click();
  const savedCard = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Backup restoration walk' }) });
  await savedCard.locator('summary[aria-label="More actions for Backup restoration walk"]').click();
  page.once('dialog', (dialog) => dialog.accept());
  await savedCard.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('heading', { name: 'Backup restoration walk' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Close strategy inventory' }).click();
  await page.getByRole('button', { name: 'Open menu' }).click();
  menu = page.getByRole('dialog', { name: 'allneeds.app menu' });
  await menu.getByRole('button', { name: /Account & data/ }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await menu.locator('input[type="file"][accept*="json"]').setInputFiles(backupPath);
  await page.waitForLoadState('domcontentloaded');
  await page.getByRole('link', { name: /^Inventory,/ }).click();
  await openInventoryOptions(page);
  await page.getByRole('radio', { name: 'All strategies', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Backup restoration walk' })).toBeVisible();
  expect(runtimeProblems).toEqual([]);
});

test('Alexithymia stage, clues, decisions, and words restore until Start over', async ({ page }) => {
  const runtimeProblems = collectRuntimeProblems(page);
  await page.goto('/alexithymia-support');
  await page.getByRole('button', { name: 'Start check-in' }).click();
  await page.getByRole('textbox', { name: 'What happened?', exact: true }).fill('We stopped talking after dinner.');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: /^Body clues/ }).click();
  const bodySheet = page.getByRole('dialog', { name: 'Body clues' });
  await bodySheet.getByLabel('Tight or constricted intensity').fill('7');
  await bodySheet.getByRole('button', { name: 'Done', exact: true }).click();
  await page.getByRole('button', { name: 'Continue to words' }).click();
  await page.getByRole('button', { name: /^Anxiety, Feeling/ }).click();
  const candidateSheet = page.getByRole('dialog', { name: 'Anxiety' });
  await candidateSheet.getByRole('slider', { name: 'Anxiety intensity' }).fill('5');
  await candidateSheet.getByRole('button', { name: 'Close Anxiety', exact: true }).click();
  await expect(candidateSheet).toHaveCount(0);
  await page.waitForTimeout(250);

  await page.reload();
  await page.getByRole('button', { name: 'Continue previous check-in' }).click();
  await expect(page.getByRole('heading', { name: 'Possible words' })).toBeVisible();
  await expect(page.getByText('Anxiety').first()).toBeVisible();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await openCheckInReview(page);
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Start check-in' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Possible words' })).toHaveCount(0);
  expect(runtimeProblems).toEqual([]);
});

test('Alexithymia can start fresh without accidentally losing a saved check-in', async ({ page }) => {
  const runtimeProblems = collectRuntimeProblems(page);
  await page.goto('/alexithymia-support');
  await page.getByRole('button', { name: 'Start check-in' }).click();
  const observation = page.getByRole('textbox', { name: 'What happened?', exact: true });
  await observation.fill('I waited outside the door.');
  await page.reload();

  await expect(page.getByRole('button', { name: 'Start new check-in' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue previous check-in' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue previous check-in' }).click();
  await expect(observation).toHaveValue('I waited outside the door.');
  await page.reload();

  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'Start new check-in' }).click();
  await expect(page.getByRole('button', { name: 'Continue previous check-in' })).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Start new check-in' }).click();
  await expect(observation).toHaveValue('');
  await page.reload();
  await page.getByRole('button', { name: 'Continue previous check-in' }).click();
  await expect(observation).toHaveValue('');
  expect(runtimeProblems).toEqual([]);
});

test('A Journal save completes the matching Alexithymia check-in, not the unfinished Journal draft', async ({ page }) => {
  const runtimeProblems = collectRuntimeProblems(page);
  await page.goto('/alexithymia-support');
  await page.getByRole('button', { name: 'Start check-in' }).click();
  await page.getByRole('textbox', { name: 'What happened?', exact: true }).fill('I heard the meeting move to tomorrow.');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Continue to words' }).click();
  await page.getByRole('button', { name: 'Continue without a word', exact: true }).click();
  await openCheckInReview(page);
  await expect(page.getByRole('button', { name: 'Build sentence', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Continue in Journal' }).click();
  const journalDialog = page.getByRole('dialog', { name: 'Journal' });
  await expect(journalDialog.getByLabel('Reflection')).toHaveValue(/I heard the meeting move to tomorrow/);

  // An unsaved Journal handoff must still be resumable.
  await journalDialog.getByRole('button', { name: 'Close full screen journal' }).click();
  await page.goto('/alexithymia-support');
  await expect(page.getByRole('button', { name: 'Continue previous check-in' })).toBeVisible();

  await page.goto('/inventory/journal?compose=new');
  await page.getByRole('dialog', { name: 'Journal' }).getByRole('button', { name: 'Save', exact: true }).click();
  await page.goto('/alexithymia-support');
  await expect(page.getByRole('button', { name: 'Start check-in', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue previous check-in' })).toHaveCount(0);
  expect(runtimeProblems).toEqual([]);
});
