import { expect, test } from '@playwright/test';
import { assertThisLab } from './identity';

const expected = [
  ['doi:10.1007/978-3-642-34961-4_36', 'https://doi.org/10.1007/978-3-642-34961-4_36'],
  ['doi:10.1007/978-3-662-48797-6_32', 'https://doi.org/10.1007/978-3-662-48797-6_32'],
  ['doi:10.48550/arxiv.2511.05111', 'https://doi.org/10.48550/arxiv.2511.05111'],
  ['Official source (no DOI)', 'https://eprint.iacr.org/2018/951'],
] as const;

test('Further reading is visible on initial load outside main in pinned order', async ({ page }) => {
  await assertThisLab(page, '.');
  const section = page.locator('#lecture-reading');
  await expect(section).toBeVisible();
  await expect(section.getByRole('heading', { name: 'Further reading' })).toBeVisible();
  await expect(page.locator('main #lecture-reading')).toHaveCount(0);
  const links = section.locator('a');
  await expect(links).toHaveCount(expected.length);
  for (let index = 0; index < expected.length; index += 1) {
    await expect(links.nth(index)).toHaveText(expected[index]![0]);
    await expect(links.nth(index)).toHaveAttribute('href', expected[index]![1]);
  }
});
