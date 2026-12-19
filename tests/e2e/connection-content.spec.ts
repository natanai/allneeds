import { expect, routeReviewedSharedStrategies, test } from './fixtures';

test.describe('Connection reviewed content', () => {
  test.beforeEach(async ({ page }) => {
    await routeReviewedSharedStrategies(page);
    await page.goto('/needs/connection');
  });

  test('shows the approved evidence package and human-verifiable citations', async ({ page }) => {
    await expect(page.getByText('As a highly social species, humans appear to have evolved strong motivations to maintain connection with others.')).toBeVisible();

    const evidence = page.locator('section[aria-labelledby="need-evidence-heading"]');
    await evidence.locator('details').first().locator('summary').click();
    const detailParagraphs = evidence.locator('details').first().locator('p');
    await expect(detailParagraphs).toHaveCount(4);
    await expect(detailParagraphs.first()).toContainText('survived and prospered by banding together');

    await evidence.getByText('Citations', { exact: true }).click();
    const citationLinks = evidence.locator('ol a');
    await expect(citationLinks).toHaveCount(6);
    await expect(citationLinks.nth(0)).toHaveAttribute('href', 'https://psycnet.apa.org/record/1995-29052-001');
    await expect(citationLinks.nth(3)).toHaveAttribute('href', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3855545/');
  });

  test('shows only shared Connection strategies with contributor attribution', async ({ page }) => {
    const deck = page.locator('[data-strategy-deck]');
    await expect(deck.locator('article')).toHaveCount(3);
    await page.getByRole('button', { name: 'View all' }).click();

    const userCard = deck.locator('article').filter({ has: page.getByRole('heading', { name: 'Call a friend' }) });
    const contributor = userCard.locator('[aria-label="Strategy contributor"]');
    await expect(contributor).toHaveText('Nat • Missouri');
    await expect(userCard.locator('[aria-label="Strategy citation"]')).toHaveCount(0);
  });
});
