import { expect, test } from '@playwright/test';

for (const viewport of [{ width: 320, height: 700 }, { width: 390, height: 844 }, { width: 1440, height: 1000 }]) {
  test(`Home mostra a marca à esquerda da busca em ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => sessionStorage.setItem('abp:welcome:v1', '1'));
    await page.goto('/');

    const header = page.getByRole('banner').first();
    const logo = header.getByRole('img', { name: 'Provisio Comércio e Distribuição' });
    await expect(logo).toBeVisible();
    await expect(logo).toHaveJSProperty('naturalWidth', 512);
    await expect(header.getByRole('link', { name: 'Provisio Comércio e Distribuição' })).toHaveAttribute('href', '/');

    const form = header.getByRole('search');
    const field = form.getByRole('searchbox');
    const submit = form.getByRole('button', { name: 'Buscar' });
    const cart = header.getByRole('link', { name: 'Pedido' });
    for (const locator of [field, submit, cart]) await expect(locator).toBeVisible();
    const [l, f, c] = await Promise.all([logo.boundingBox(), form.boundingBox(), cart.boundingBox()]);
    expect(l.x + l.width).toBeLessThan(f.x);
    expect(f.x + f.width).toBeLessThan(c.x);
    expect(Math.abs(l.y + l.height / 2 - (f.y + f.height / 2))).toBeLessThan(2);
    expect(c.x + c.width).toBeLessThanOrEqual(viewport.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width + 1);

    await field.fill('papel');
    const sent = page.waitForRequest(req => {
      const url = new URL(req.url());
      return req.method() === 'GET' && url.pathname === '/buscar' && url.searchParams.get('q') === 'papel';
    });
    await submit.click();
    await sent;
    await expect(page).toHaveURL(/\/produtos$/);
  });
}
