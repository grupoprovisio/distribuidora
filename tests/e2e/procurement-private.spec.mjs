import { test, expect } from "@playwright/test";
import { resetAndSeed, BASE_URL, LOCAL_PASSWORD, ORGS, rows } from "./local-env.mjs";
import { totp } from "./totp.mjs";

const path="/admin/marketplace/compras";
const name="QA interno • Guardanapo 28 × 36 cm";
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGN4tMHlPwAHJALWH1gyzQAAAABJRU5ErkJggg==","base64");
const dateAt = days => new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"})
  .format(new Date(Date.now()+days*86400000));

async function signIn(page,email) {
  await page.goto("/entrar");
  await expect(async()=>{
    await page.getByRole("button",{name:"Link por e-mail",exact:true}).click();
    await expect(page.getByLabel("Senha",{exact:true})).toHaveCount(0,{timeout:1000});
  }).toPass({timeout:15000});
  await page.getByRole("button",{name:"E-mail e senha",exact:true}).click();
  await page.getByLabel("E-mail empresarial").fill(email);
  await page.getByLabel("Senha",{exact:true}).fill(LOCAL_PASSWORD);
  await page.getByRole("button",{name:"Entrar com segurança",exact:true}).click();
  await page.waitForURL(url=>!["/entrar","/app"].includes(url.pathname));
}
async function verifyAdmin(page) {
  await page.goto(path);
  await expect(page).toHaveURL(/seguranca\/mfa/);
  await page.getByRole("button",{name:"Configurar aplicativo autenticador",exact:true}).click();
  await expect(page.locator("code")).toHaveText(/^[A-Z2-7]+$/);
  await page.getByLabel("Código do autenticador").fill(totp(await page.locator("code").textContent()));
  await page.getByRole("button",{name:"Confirmar verificação",exact:true}).click();
  await expect(page).toHaveURL(/\/admin\/marketplace/);
  await page.goto(path);
}
async function quote(page,supplier,sku,pack,price) {
  const form=page.locator("form").filter({has:page.getByRole("button",{name:"Salvar cotação interna",exact:true})});
  await form.locator('[name="supplier_org_id"]').selectOption(supplier);
  await form.getByLabel("Código do produto no fornecedor").fill(sku);
  await form.getByLabel("Conteúdo por embalagem (un)").fill(pack);
  await form.getByLabel("Preço por embalagem (R$)").fill(price);
  await form.getByLabel("Pedido mínimo total (R$, opcional)").fill("0");
  await form.getByLabel("Prazo em dias úteis (opcional)").fill("3");
  await form.getByLabel("Data da cotação").fill(dateAt(0));
  await form.getByLabel("Válida até (se confirmada)").fill(dateAt(7));
  await form.getByLabel("Fonte da cotação").fill("QA tabela comercial fictícia");
  await form.getByRole("button",{name:"Salvar cotação interna"}).click();
  await expect(form.getByRole("status")).toHaveText("Cotação salva só no painel.");
  await expect(page.getByText("· "+sku,{exact:false}).first()).toBeVisible();
}
async function choose(page,sku,qty) {
  const form=page.locator("form").filter({has:page.getByRole("button",{name:/Adicionar à lista de compras|Atualizar item da lista/})});
  await form.getByLabel("Quantidade necessária (un)").fill(qty);
  await form.getByLabel("Revenda por un (R$, opcional)").fill("1,00");
  await form.getByLabel("Outros custos da linha (R$, opcional)").fill("2,00");
  await form.getByRole("radio",{name:new RegExp(sku)}).check();
  await form.getByRole("button",{name:/Adicionar à lista de compras|Atualizar item da lista/}).click();
  await expect(form.getByRole("status")).toContainText("Lista de compras atualizada");
}

async function checkQuoteGuidance(page) {
  const guidance=page.getByRole("region",{name:"Antes de enviar a cotação"});
  await expect(guidance.getByText(/estimativa interna/)).toBeVisible();
  await expect(guidance.getByRole("listitem")).toHaveText([
    /^Preço:/,
    /^Estoque:/,
    /^Prazo:/,
    /^Frete:/,
  ]);
  await expect(guidance.getByText(/Não envie esta lista interna ao cliente/)).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}

test("Compras internas: cadastro, foto, dois fornecedores, frete revisado, margem e acesso protegido",async({browser})=>{
  test.setTimeout(360000);
  const cfg=await resetAndSeed();
  const contexts=[];
  async function ownPage(width) {
    const ctx=await browser.newContext({baseURL:BASE_URL,viewport:{width,height:900},locale:"pt-BR",reducedMotion:"reduce"});
    contexts.push(ctx);
    ctx.setDefaultTimeout(12000);
    await ctx.route("**/*",route=>new URL(route.request().url()).hostname==="127.0.0.1"?route.continue():route.abort());
    return ctx.newPage();
  }
  try {
    const page=await ownPage(390);
    const outsider=await ownPage(390);
    await outsider.goto(path);
    await expect(outsider).toHaveURL(/\/entrar/);
    await signIn(page,cfg.users.admin.email);
    await verifyAdmin(page);
    await page.getByLabel("Nome do produto",{exact:true}).fill(name);
    await page.getByLabel("Marca (opcional)").fill("Marca fictícia");
    await page.getByRole("button",{name:"Cadastrar produto",exact:true}).click();
    await expect(page.getByText("Produto salvo no catálogo interno.")).toBeVisible();
    await page.getByRole("button",{name:"Adicionar foto e cotações"}).click();
    await expect(page.getByRole("heading",{name,exact:true})).toBeVisible();
    const itemUrl=page.url();
    const id=new URL(itemUrl).searchParams.get("produto");
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    await page.getByLabel("Foto do produto (JPG, PNG ou WebP)",{exact:true}).setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:png});
    await page.getByRole("button",{name:"Salvar foto",exact:true}).click();
    await expect(page.getByText("Foto salva. Ela só aparece no painel interno.")).toBeVisible();
    const image=page.getByRole("img",{name:"Foto de "+name});
    await expect.poll(()=>image.evaluate(x=>x.complete&&x.naturalWidth===1)).toBe(true);
    const imageRoute=await image.getAttribute("src");
    const imageResult=await page.request.get(imageRoute);
    expect(imageResult.headers()["content-type"]).toBe("image/webp");
    expect(imageResult.headers()["cache-control"]).toContain("no-store");
    const noImage=await outsider.request.get(imageRoute,{maxRedirects:0});
    expect(noImage.status()).toBe(307);
    await quote(page,ORGS.supplierA,"PROC-A","24","12,00");
    await quote(page,ORGS.supplierB,"PROC-B","48","20,00");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await choose(page,"PROC-B","48");
    await page.getByRole("link",{name:"Abrir lista de compras"}).click();
    await expect(page.getByText("48 un; compra", {exact:false})).toBeVisible();
    await expect(page.getByText("Ainda falta confirmar condições",{exact:false})).toBeVisible();
    await page.getByLabel("Frete total deste grupo (R$)").fill("5,00");
    await page.getByRole("button",{name:"Atualizar frete",exact:true}).click();
    await expect(page.getByText(/Total estimado da lista: R\$\s*25,00/)).toBeVisible();
    await checkQuoteGuidance(page);
    await expect(page.getByText(/R\$\s*21,00 \(43,8%\)/)).toBeVisible();
    await page.setViewportSize({width:1440,height:900});
    await page.reload();
    await expect(page.getByText(/Total estimado da lista: R\$\s*25,00/)).toBeVisible();
    await checkQuoteGuidance(page);
    await page.getByRole("link",{name:"Rever quantidade ou trocar fornecedor"}).click();
    await choose(page,"PROC-B","49");
    await page.getByRole("link",{name:"Abrir lista de compras"}).click();
    await expect(page.getByText("A composição da compra mudou. Confirme o frete de novo.")).toBeVisible();
    await page.goto(itemUrl);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await signIn(outsider,cfg.users.supplierA.email);
    await outsider.goto(itemUrl);
    await expect(outsider).toHaveURL(/acesso-restrito/);
    expect((await outsider.request.get(imageRoute,{maxRedirects:0})).status()).toBe(307);
    await outsider.goto("/produtos");
    await expect(outsider.getByText(name,{exact:true})).toHaveCount(0);
    expect(rows(`select count(*)::int as n from public.public_catalog_listings where product_id='${id}'`)[0].n).toBe(0);
  } finally {await Promise.allSettled(contexts.map(c=>c.close()));}
});
