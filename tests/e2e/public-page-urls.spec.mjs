import { expect, test } from '@playwright/test';

const publicPaths = [
  '/', '/compradores', '/fornecedores', '/produtos', '/como-funciona',
  '/contato', '/termos-marketplace', '/privacidade', '/termos',
];

// Use initial HTML as seen by a share crawler, rather than waiting for client rendering.
const scraperHeaders = { 'user-agent': 'WhatsApp/2.24' };

async function readPage(request, route) {
  const response = await request.get(route, { headers: scraperHeaders, maxRedirects: 0 });
  expect(response.status(), route).toBe(200);
  const html = await response.text();
  const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1];
  expect(head, route).toBeTruthy();
  return head;
}

function assertPageLinks(head, canonical) {
  expect([...head.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(([, url]) => new URL(url).href)).toEqual([new URL(canonical).href]);
  expect([...head.matchAll(/<meta property="og:url" content="([^"]+)"/g)].map(([, url]) => new URL(url).href)).toEqual([new URL(canonical).href]);
  const image = head.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
  expect(new URL(image).pathname).toBe('/opengraph-image.jpg');
  expect(head).toContain('name="twitter:image" content="' + image + '"');
  expect(head).toContain('property="og:locale" content="pt_BR"');
}

test('Cada página pública declara o mesmo endereço do mapa do site', async ({ request }) => {
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBeTruthy();
  const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
  expect(new Set(urls.map(url => new URL(url).pathname))).toEqual(new Set(publicPaths));
  for (const url of urls) {
    const path = new URL(url).pathname;
    assertPageLinks(await readPage(request, path), url);
  }
});

test('Busca aponta para o catálogo, paginação continua distinta e login não é indexável', async ({ request }) => {
  const catalog = await readPage(request, '/produtos');
  const canonical = catalog.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  expect(canonical).toBeTruthy();
  assertPageLinks(await readPage(request, '/produtos?busca=papel&pagina=2'), canonical);
  assertPageLinks(await readPage(request, '/produtos?pagina=2'), canonical + '?pagina=2');

  const login = await readPage(request, '/entrar');
  expect(login).toContain('<meta name="robots" content="noindex, nofollow"');
  expect(login).not.toContain('rel="canonical"');
  expect(login).not.toContain('property="og:url"');
});
