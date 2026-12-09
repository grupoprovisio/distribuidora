import { expect, test } from '@playwright/test';

const unmatchedTerm = 'Sem correspondência e2e d47c23';

for (const width of [390, 1440]) {
  test(`Busca sem resultado oferece cotação assistida em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/produtos');
    await expect(page.getByRole('link', { name: 'Pedir cotação', exact: true })).toHaveCount(0);
    await page.getByRole('searchbox', { name: 'Buscar produto' }).fill(unmatchedTerm);
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();

    await expect(page).toHaveURL(url => url.searchParams.get('busca') === unmatchedTerm);
    await expect(page.getByRole('heading', { name: 'Nenhum produto encontrado' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Limpar busca' })).toBeVisible();
    const quote = page.getByRole('link', { name: 'Pedir cotação', exact: true });
    await expect(quote).toHaveAttribute('href', '/compradores#interesse');
    await expect(quote).toHaveAttribute('referrerpolicy', 'no-referrer');
    await expect(quote).toBeVisible();
    expect((await quote.boundingBox()).height).toBeGreaterThanOrEqual(44);

    const navigation = page.waitForRequest(req => req.isNavigationRequest() && new URL(req.url()).pathname === '/compradores');
    await quote.click();
    expect(await (await navigation).headerValue('referer')).toBeNull();
    await expect(page).toHaveURL(url => url.pathname === '/compradores' && !url.search && url.hash === '#interesse');
    await expect(page.getByRole('region', { name: 'Formulário de interesse' })).toBeVisible();
  });
}

test('Busca sem resultado na segunda página conserva a navegação', async ({ page }) => {
  await page.goto('/produtos?' + new URLSearchParams({ busca: unmatchedTerm, pagina: '2' }));
  await expect(page.getByRole('heading', { name: 'Nenhum produto encontrado' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Pedir cotação', exact: true })).toHaveCount(0);
  const navigation = page.getByRole('navigation', { name: 'Páginas do catálogo' });
  await expect(navigation.getByText('Página 2')).toBeVisible();
  await navigation.getByRole('link', { name: 'Anterior' }).click();
  await expect(page.getByRole('link', { name: 'Pedir cotação', exact: true })).toBeVisible();
});

test('Link antigo de busca mantém palavras e acentos no catálogo atual', async ({ page }) => {
  const term = 'Sabão em pó e2e d47c23';
  await page.goto('/buscar?' + new URLSearchParams({ q: term }));
  await expect(page).toHaveURL(url =>
    url.pathname === '/produtos' && url.searchParams.get('busca') === term
  );
  await expect(page.getByRole('searchbox', { name: 'Buscar produto' })).toHaveValue(term);
  await expect(page.getByRole('link', { name: 'Pedir cotação', exact: true })).toBeVisible();
});

test('Endereço antigo sem pesquisa abre o catálogo sem filtro', async ({ page }) => {
  await page.goto('/buscar');
  await expect(page).toHaveURL(url => url.pathname === '/produtos' && !url.search);
  await expect(page.getByRole('searchbox', { name: 'Buscar produto' })).toHaveValue('');
  await expect(page.getByRole('link', { name: 'Pedir cotação', exact: true })).toHaveCount(0);
});
