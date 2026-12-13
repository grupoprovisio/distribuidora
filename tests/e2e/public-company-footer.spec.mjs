import { expect, test } from '@playwright/test';

for (const width of [390, 1440]) {
  test(`CNPJ da Provisio aparece no rodapé em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/produtos', '/contato']) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      const footer = page.locator('footer').filter({ hasText: 'Distribuidora e marketplace B2B' });
      const company = footer.getByText('CNPJ: 70.519.959/0001-13', { exact: true });
      await expect(company).toHaveCount(1);
      await company.scrollIntoViewIfNeeded();
      await expect(company).toBeVisible();
      await expect(footer.getByRole('link', { name: 'Privacidade' })).toHaveAttribute('href', '/privacidade');
      await expect(footer.getByRole('link', { name: 'Termos do marketplace' })).toHaveAttribute('href', '/termos-marketplace');
    }
  });
}
