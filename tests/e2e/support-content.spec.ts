import { expect, routeReviewedSharedStrategies, test } from './fixtures';

test.describe('Support reviewed content', () => {
  test.beforeEach(async ({ page }) => {
    await routeReviewedSharedStrategies(page);
    await page.goto('/needs/support');
  });

  test('shows the approved evolutionary-therapeutic copy and eight direct citations', async ({ page }) => {
    await expect(page.getByText('Across human evolutionary history, survival often depended on sharing food, care, information, labor, and risk rather than meeting every demand alone.')).toBeVisible();

    const evidence = page.locator('section[aria-labelledby="need-evidence-heading"]');
    await evidence.locator('details').first().locator('summary').click();
    const detailParagraphs = evidence.locator('details').first().locator('p');
    await expect(detailParagraphs).toHaveCount(6);
    await expect(detailParagraphs.first()).toContainText('central role in shaping evolved human life history');
    await expect(detailParagraphs.last()).toContainText('part of human cooperation rather than simply as a failure of self-sufficiency');

    await evidence.getByText('Citations', { exact: true }).click();
    const citationList = evidence.locator('ol');
    const citationLinks = citationList.locator('a');
    await expect(citationLinks).toHaveCount(8);
    await expect(citationLinks.nth(0)).toHaveAttribute('href', 'https://pubmed.ncbi.nlm.nih.gov/23943272/');
    await expect(citationLinks.nth(7)).toHaveAttribute('href', 'https://pubmed.ncbi.nlm.nih.gov/41100292/');
    await expect(citationList).not.toContainText('Use for:');
    await expect(citationList).not.toContainText('Limitation:');
  });

  test('shows only shared Support strategies with contributor attribution', async ({ page }) => {
    const deck = page.locator('[data-strategy-deck]');
    await expect(deck.locator('article')).toHaveCount(2);
    await page.getByRole('button', { name: 'View all' }).click();

    for (const title of [
      'Call a friend',
      'Call a parent',
    ]) {
      await expect(deck.getByRole('heading', { name: title })).toHaveCount(1);
    }

    const friendCard = deck.locator('article').filter({ has: page.getByRole('heading', { name: 'Call a friend' }) });
    await expect(friendCard).toContainText('Nat');
    await expect(friendCard.getByText('Supporting source ↗')).toHaveCount(0);
  });
});
