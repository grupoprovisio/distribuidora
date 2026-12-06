import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('O link da Provisio anuncia a nova imagem em redes e mensageiros', async ({ page, request, baseURL }) => {
  await page.goto('/');
  const alt = 'Provisio Comércio e Distribuição. Logo dourada sobre fundo bordô. Abastecimento B2B.';
  const og = page.locator('meta[property="og:image"]');
  const twitter = page.locator('meta[name="twitter:image"]');
  await expect(og).toHaveCount(1);
  const image = new URL(await og.getAttribute('content'));
  expect(image.pathname).toBe('/opengraph-image.jpg');
  expect(image.search).not.toBe('?b947062d9b14f453');
  await expect(twitter).toHaveAttribute('content', image.href);
  expect((await page.locator('meta[property="og:image:alt"]').getAttribute('content'))?.trim()).toBe(alt);
  expect((await page.locator('meta[name="twitter:image:alt"]').getAttribute('content'))?.trim()).toBe(alt);
  await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
  await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');

  const response = await request.get(new URL(image.pathname + image.search, baseURL).href);
  expect(response.ok()).toBeTruthy();
  expect(response.headers()['content-type']).toContain('image/jpeg');
  const builtAsset = await readFile(new URL('../../app/opengraph-image.jpg', import.meta.url));
  expect((await response.body()).equals(builtAsset)).toBeTruthy();
});
