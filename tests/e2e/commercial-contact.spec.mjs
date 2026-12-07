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
    await expect(page.getByLabel("Texto do e-mail")).toHaveValue(/Cotação de café/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
  });
}

for (const width of [390, 1440]) {
  for (const [route, label, subject] of [
    ['/contato', 'Formulário de contato', 'Contato Provisio: Compras e catálogo'],
    ['/compradores', 'Formulário de interesse', 'Interesse B2B — Sou comprador'],
    ['/fornecedores', 'Interesse de fornecedores', 'Parceria B2B — Sou fornecedor'],
  ]) {
    test(`${route} mantém o rascunho copiável e não envia dados em ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(() => {
        document.addEventListener('click', event => {
          if (event.target instanceof Element && event.target.closest('a[href^="mailto:"]')) event.preventDefault();
        }, true);
        window.copied = [];
        Object.defineProperty(navigator, 'clipboard', { value: {
          writeText: async text => {
            if (window.denyCopy) throw new DOMException('Denied', 'NotAllowedError');
            window.copied.push(text);
          },
        } });
      });
      const writes = [];
      page.on('request', r => { if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(r.method())) writes.push(r.method()); });
      await page.goto(route);
      const form = page.getByRole('region', { name: label, exact: true });
      await form.getByLabel('Nome', { exact: true }).fill('Pessoa QA');
      const general = route === '/contato';
      await form.getByLabel(general ? 'Contato' : 'E-mail', { exact: true }).fill('qa@example.invalid');
      if (!general) await form.getByLabel('Empresa', { exact: true }).fill('Operação QA');
      const original = form.getByLabel(general ? 'Mensagem' : 'O que você precisa?', { exact: true });
      const message = 'Cotação de café & açúcar?\nEntrega amanhã.';
      await original.fill(message);
      await form.getByRole('button', { name: 'Preparar e-mail' }).click();
      const draft = form.getByRole('region', { name: 'Rascunho de e-mail' });
      await expect(draft.getByText('Rascunho pronto. Nada foi enviado.')).toBeVisible();
      await expect(draft.getByLabel('Assunto do e-mail')).toHaveValue(subject);
      const body = draft.getByLabel('Texto do e-mail');
      const link = draft.getByRole('link', { name: 'Abrir no aplicativo de e-mail' });
      const mail = new URL(await link.getAttribute('href'));
      expect(mail.pathname).toBe('contato@grupoprovisio.com');
      expect(mail.searchParams.get('subject')).toBe(subject);
      const expectedBody = mail.searchParams.get('body').replace(/\r\n/g, '\n');
      expect(expectedBody).toContain(message);
      await expect(body).toHaveValue(expectedBody);
      await link.click();
      await draft.getByRole('button', { name: 'Copiar assunto' }).click();
      await expect(draft.getByText('Assunto copiado.')).toBeVisible();
      await draft.getByRole('button', { name: 'Copiar mensagem' }).click();
      await expect(draft.getByText('Mensagem copiada.')).toBeVisible();
      expect(await page.evaluate(() => window.copied)).toEqual([subject, expectedBody]);
      await page.evaluate(() => { window.denyCopy = true; });
      await draft.getByRole('button', { name: 'Copiar mensagem' }).click();
      await expect(body).toBeFocused();
      expect(await body.evaluate(el => el.value.slice(el.selectionStart, el.selectionEnd))).toBe(expectedBody);
      await expect(original).toHaveValue(message);
      await original.fill('Nova mensagem');
      await expect(draft).toHaveCount(0);
      await expect(form.getByLabel('Nome', { exact: true })).toHaveValue('Pessoa QA');
      await form.getByRole('button', { name: 'Preparar e-mail' }).click();
      await expect(draft.getByLabel('Texto do e-mail')).toHaveValue(/Nova mensagem/);
      expect(writes).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    });
  }
}
