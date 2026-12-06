import { expect, test } from '@playwright/test';

for (const width of [390, 1440]) {
  test(`Home Provisio prepara contato sem afirmar envio em ${width}px`, async ({ page }) => {
    test.setTimeout(65_000);
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      sessionStorage.setItem('abp:welcome:v1', '1');
      // Simulate a device without a mail handler. The application's click
      // handler still runs, but no external app opens and no message is sent.
      document.addEventListener('click', (event) => {
        if (event.target instanceof Element && event.target.closest('a[href^="mailto:"]')) {
          event.preventDefault();
        }
      }, true);
    });

    const watchedWrites = [];
    page.on('request', (request) => {
      if (request.method() === 'POST' && /\/(api|contato)(\/|$)/.test(new URL(request.url()).pathname)) {
        watchedWrites.push(new URL(request.url()).pathname);
      }
    });
    await page.goto('/');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#440f12');
    await page.getByRole('region', { name: 'Tudo para o seu negócio continuar vendendo.' })
      .getByRole('link', { name: 'Falar com o comercial' }).click();
    await expect(page).toHaveURL(/\/contato$/);
    const address = page.getByRole('link', { name: /E-mail comercial.*contato@grupoprovisio\.com/i });
    await expect(address).toHaveAttribute('href', 'mailto:contato@grupoprovisio.com');
    await page.getByLabel('Nome', { exact: true }).fill('Pessoa QA');
    await page.getByLabel('Contato', { exact: true }).fill('qa@example.invalid');
    await page.getByRole('combobox', { name: 'Assunto', exact: true }).selectOption('compras');
    await page.getByLabel('Mensagem', { exact: true }).fill('Cotação de café & açúcar?');
    await page.getByRole('button', { name: 'Preparar e-mail' }).click();
    await expect(page.getByText('Rascunho pronto. Nada foi enviado.')).toBeVisible();
    const draft = page.getByRole('link', { name: 'Abrir no aplicativo de e-mail' });
    const url = new URL(await draft.getAttribute('href'));
    expect(url.pathname).toBe('contato@grupoprovisio.com');
    expect(url.searchParams.get('subject')).toBe('Contato Provisio: Compras e catálogo');
    expect(url.searchParams.get('body')).toContain('Cotação de café & açúcar?');
    await draft.click();
    const events = await page.evaluate(() => (window.dataLayer ?? [])
      .filter(item => item.source === 'contact_form'));
    expect(events).toEqual([{ event: 'contact_email_click', source: 'contact_form', topic: 'compras' }]);
    expect(watchedWrites).toEqual([]);
    await expect(address).toBeVisible();
    await expect(page.getByText(/escreva pelo seu webmail/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
  });
}
