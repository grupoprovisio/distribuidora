import { expect, test } from '@playwright/test';

const viewports = [{ width: 320, height: 700 }, { width: 390, height: 844 }, { width: 767, height: 1024 }, { width: 768, height: 1024 }, { width: 1440, height: 1000 }];
for (const viewport of viewports) {
  test(`Home posiciona marca e busca em ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => sessionStorage.setItem('abp:welcome:v1', '1'));
    await page.goto('/');

    const header = page.getByRole('banner').first();
    const logo = header.getByRole('img', { name: 'Provisio Comércio e Distribuição' });
    await expect(logo).toBeVisible();
    await expect(logo).toHaveJSProperty('naturalWidth', 512);
    await expect(header.getByRole('link', { name: 'Provisio Comércio e Distribuição' })).toHaveAttribute('href', '/');

    const hero = header.getByRole('region', { name: 'Tudo para o seu negócio continuar vendendo.' });
    await expect(hero.getByRole('search')).toHaveCount(0);
    const contact = hero.getByRole('link', { name: 'Falar com o comercial' });
    await expect(contact).toHaveAttribute('href', '/contato');
    await expect(page.getByRole('search')).toHaveCount(1);
    const form = header.getByRole('search');
    const field = form.getByRole('searchbox');
    const submit = form.getByRole('button', { name: 'Buscar' });
    const cart = header.getByRole('link', { name: 'Pedido' });
    for (const locator of [field, submit, cart]) await expect(locator).toBeVisible();
    const [l, f, c, link] = await Promise.all([logo.boundingBox(), form.boundingBox(), cart.boundingBox(), contact.boundingBox()]);
    expect(l.x + l.width).toBeLessThan(c.x);

    if (viewport.width < 768) {
      const frame = await hero.boundingBox();
      const spacing = f.y - (frame.y + frame.height);
      expect(spacing).toBeGreaterThanOrEqual(12);
      expect(spacing).toBeLessThanOrEqual(20);
      expect(f.y).toBeGreaterThan(link.y + link.height);
      expect(f.width).toBeGreaterThanOrEqual(240);
    } else {
      expect(l.x + l.width).toBeLessThan(f.x);
      expect(f.x + f.width).toBeLessThan(c.x);
      expect(Math.abs(l.y + l.height / 2 - (f.y + f.height / 2))).toBeLessThan(2);
      expect(f.y + f.height).toBeLessThan(link.y);
    }
    expect(c.x + c.width).toBeLessThanOrEqual(viewport.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width + 1);

    await field.fill('papel');
    const sent = page.waitForRequest(req => {
      const url = new URL(req.url());
      return req.method() === 'GET' && url.pathname === '/produtos' && url.searchParams.get('busca') === 'papel';
    });
    await submit.click();
    await sent;
    await expect(page).toHaveURL(url => url.pathname === '/produtos' && url.searchParams.get('busca') === 'papel');
    await expect(page.getByRole('searchbox', { name: 'Buscar produto' })).toHaveValue('papel');
  });
}

test('Busca pública mantém espaços e acentos e permite limpar o filtro', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('abp:welcome:v1', '1'));
  await page.goto('/');
  const term = 'Sabão teste sem correspondência 9d38';
  const field = page.getByRole('searchbox', { name: 'Buscar por nome do produto' });
  await field.fill(term);
  await field.press('Enter');
  await expect(page).toHaveURL(url => url.pathname === '/produtos' && url.searchParams.get('busca') === term);
  await expect(page.getByRole('searchbox', { name: 'Buscar produto' })).toHaveValue(term);
  await expect(page.getByRole('heading', { name: 'Nenhum produto encontrado' })).toBeVisible();
  await page.getByRole('link', { name: 'Limpar busca' }).click();
  await expect(page).toHaveURL(url => url.pathname === '/produtos' && !url.searchParams.has('busca'));
  await expect(page.getByRole('searchbox', { name: 'Buscar produto' })).toHaveValue('');
});
