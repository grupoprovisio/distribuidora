import { expect, test } from '@playwright/test';

for (const width of [390, 1440]) {
  test(`Cotação assistida é explicada em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/compradores');
    await page.getByRole('link', { name: 'Pedir cotação', exact: true }).first().click();
    await expect(page).toHaveURL(/#interesse$/);
    await expect(page.getByRole('region', { name: 'Formulário de interesse' })).toBeVisible();
    await expect(page.getByText(/quem emite a nota fiscal e quem entrega/)).toBeVisible();
    await expect(page.getByText(/Pedir cotação não gera cobrança/)).toBeVisible();
    await page.goto('/fornecedores');
    await page.getByRole('link', { name: 'Apresentar minha empresa', exact: true }).first().click();
    await expect(page).toHaveURL(/#interesse$/);
    await expect(page.getByRole('region', { name: 'Interesse de fornecedores' })).toBeVisible();
    await expect(page.getByText(/Este contato não cria conta nem publica produtos/)).toBeVisible();
  });

  test(`Catálogo privado retém a escolha ao pedir login em ${width}px`, async ({ page, request }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/app/comprador/catalogo?produto=papel-qa&regiao=SP');
    await expect(page).toHaveURL(/\/entrar\?produto=papel-qa$/);
    await expect(page.getByText(/produto que você escolheu/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Escolha seus produtos' })).toHaveCount(0);
    for (const suffix of ['', '?produto=Papel', '?produto=papel-qa&produto=outro']) {
      const result = await request.get('/app/comprador/catalogo' + suffix, { maxRedirects: 0 });
      expect(result.headers().location).toBe('/entrar');
    }
  });

  test(`Falha em link de login ou recuperação orienta o usuário em ${width}px`, async ({ page, request }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/entrar');
    await expect(page.getByRole('button', { name: 'E-mail e senha' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Link por e-mail' }).click();
    await expect(page.getByLabel('E-mail empresarial')).toHaveAccessibleDescription(/neste mesmo navegador e aparelho/);
    await page.goto('/auth/callback?flow=buyer-product&produto=papel-qa');
    await expect(page).toHaveURL(/\/entrar\?erro=confirmacao&produto=papel-qa$/);
    await expect(page.locator('main').getByRole('alert')).toHaveText(/Peça um novo link por e-mail/);
    await expect(page.locator('main').getByRole('alert')).toContainText(/no mesmo navegador e aparelho/);
    await expect(page.locator('main').getByRole('alert')).toContainText(/entre com e-mail e senha/);
    await expect(page.getByRole('button', { name: 'Link por e-mail' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(/produto que você escolheu/)).toBeVisible();
    await page.getByRole('button', { name: 'E-mail e senha' }).click();
    await expect(page.getByLabel('Senha', { exact: true })).toBeVisible();
    await expect(page.getByText(/produto que você escolheu/)).toBeVisible();
    await expect(page).toHaveURL(/produto=papel-qa$/);
    await expect(page.getByLabel('E-mail empresarial')).not.toHaveAttribute('aria-describedby');
    await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
    const malformed = await request.get('/auth/callback?flow=buyer-product&produto=proibido%2Ffora', { maxRedirects: 0 });
    expect(malformed.headers().location).toBe('/entrar?erro=confirmacao');
    await page.goto('/auth/callback?flow=recovery');
    await expect(page).toHaveURL(/\/recuperar-acesso\?erro=confirmacao$/);
    await expect(page.locator('main').getByRole('alert')).toHaveText(/Solicite um novo abaixo/);
    await page.goto('/entrar?erro=sem-significado');
    await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
  });
}

test('Produto não localizado mantém formulário de cotação sem atribuir um item', async ({ page }) => {
  await page.goto('/compradores?produto=item-ficticio-sem-vitrine-d47c23#interesse');
  const form = page.getByRole('region', { name: 'Formulário de interesse' });
  await expect(form).toBeVisible();
  await expect(form.getByText('Produto para cotar:')).toHaveCount(0);
  await expect(form.getByLabel('O que você precisa?')).toHaveValue('');
});
