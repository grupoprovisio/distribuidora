import { expect, test } from '@playwright/test';

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 1000 }]) {
  test(`Paleta Provisio e caminhos públicos em ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => sessionStorage.setItem('abp:welcome:v1', '1'));

    await page.goto('/');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#440f12');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(247, 240, 230)');
    await expect(page.getByRole('banner').first()).toHaveCSS('background-color', 'rgb(68, 15, 18)');

    const hero = page.getByRole('region', { name: 'Tudo para o seu negócio continuar vendendo.' });
    const catalog = hero.getByRole('link', { name: 'Explorar catálogo' });
    await expect(catalog).toHaveCSS('background-color', 'rgb(206, 162, 114)');
    await expect(catalog).toHaveCSS('color', 'rgb(56, 9, 11)');
    await expect(hero.getByRole('link', { name: 'Falar com o comercial' })).toHaveAttribute('href', '/contato');
    await expect(hero.getByRole('link', { name: 'Sou comprador' })).toHaveAttribute('href', '/compradores');
    await expect(hero.getByRole('link', { name: 'Sou fornecedor' })).toHaveAttribute('href', '/fornecedores');
    await expect(page.getByRole('searchbox')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width + 1);

    await catalog.click();
    await expect(page).toHaveURL(/\/produtos$/);
    await expect(page.locator('#products-heading')).toBeVisible();
    for (const path of ['/compradores', '/fornecedores', '/contato', '/entrar']) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#440f12');
    }
  });
}
