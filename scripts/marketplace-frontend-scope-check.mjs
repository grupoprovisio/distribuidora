import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const file = (name) => readFileSync(path.join(root,name), "utf8");
const protectedSources = [
  "app/(tabs)/page.tsx",
  "components/floating-nav.tsx",
  "components/site-footer.tsx",
  "lib/nav.ts",
  "lib/site.ts",
  "app/sitemap.ts",
  "app/como-funciona/page.tsx",
  "app/entrar/page.tsx",
  "app/app/page.tsx",
  "components/marketplace-role-landing.tsx",
  "components/marketplace-portal.tsx",
  "app/admin/marketplace/page.tsx",
  "lib/marketplace/session.ts",
];

test("Nenhuma interface ou rota de vendedor publico permanece ativa", () => {
  for (const f of protectedSources) {
    const source=file(f);
    assert.doesNotMatch(source,/\/vendedores\b|\/app\/vendedor\b|Sou vendedor|representantes comerciais|carteiras comerciais/i,`Referencia obsoleta: ${f}`);
  }
  for (const f of ["app/vendedores","app/app/vendedor"]) {
    assert.equal(existsSync(path.join(root,f)),false,`Rota nao pode existir: ${f}`);
  }
});

test("A homepage e a navegacao contêm apenas comprador e fornecedor", () => {
  const home=file("app/(tabs)/page.tsx"),nav=file("lib/nav.ts");
  assert.match(home,/href(?::\s*|=)"\/compradores"/);
  assert.match(home,/href(?::\s*|=)"\/fornecedores"/);
  assert.match(nav,/href: "\/compradores"/);
  assert.match(nav,/href: "\/fornecedores"/);
});

test("Nao ha confirmacao enganosa de formulario publico", () => {
  const lead=file("components/marketplace-lead-form.tsx");
  assert.match(lead,/mailto:/);
  assert.match(lead,/nenhum dado|nada foi enviado automaticamente/i);
  assert.doesNotMatch(lead,/fetch\s*\(|setSent\(/);
});

test("Portais mantêm autorizacao do servidor e isolamento em consultas", () => {
  const buyer=file("app/app/comprador/layout.tsx");
  const supplier=file("app/app/fornecedor/layout.tsx");
  assert.match(buyer,/requireMarketplacePortal\("comprador"\)/);
  assert.match(supplier,/requireMarketplacePortal\("fornecedor"\)/);
  const catalog=file("app/app/fornecedor/catalogo/page.tsx");
  assert.match(catalog,/createClient\(\)/);
  assert.doesNotMatch(catalog,/service_role|sb_secret_/);
  assert.match(file("lib/marketplace/my-organizations.ts"),/requireMarketplacePortal\(portal\)/);
});

test("Portais privados refletem permissao QA sem habilitar compras comerciais", () => {
  const portal=file("components/marketplace-portal.tsx");
  for(const profile of ["comprador","fornecedor"]){
    const source=file("app/app/"+profile+"/page.tsx");
    if (profile === "comprador") {
      assert.match(source,/const access = await getMarketplaceAccess\(\)/);
      assert.match(source,/myMarketplaceOrganizations\("comprador", access\)/);
      assert.match(source,/const mode = transactionAccessMode\(access\)/);
    } else {
      assert.match(source,/const mode = transactionAccessMode\(await getMarketplaceAccess\(\)\)/);
    }
    assert.match(source,/transactionMode=\{mode\}/);
  }
  assert.doesNotMatch(portal,/Homologação QA habilitada|Teste QA autorizado/);
  assert.match(portal,/Minha cesta/);
  assert.match(portal,/Minhas solicitações/);
  assert.match(file("lib/marketplace/qa-transaction-gate.ts"),/MARKETPLACE_TRANSACTIONS_ENABLED/);
});

test("Catálogo privado tem duas colunas em celular; cesta mantém RLS e separa cotação QA de cobrança", () => {
  const card=file("components/buyer-catalog-browser.tsx");
  const cart=file("components/buyer-basket-checkout.tsx");
  const api=file("app/api/marketplace/baskets/route.ts");
  const migration=file("db/migrations/0029_marketplace_quote_baskets_payment_gate.sql");
  const validation=file("lib/marketplace/basket-validation.ts");
  assert.match(card,/className="grid grid-cols-2 [^"]*sm:grid-cols-3/);
  assert.match(card,/Minha cesta/);
  assert.match(cart,/if\(scopedQuote\?mode!=="checkout":method!=="pickup"\)return/);
  assert.match(cart,/fetch\(scopedQuote\?URL:"\/api\/marketplace\/payment"/);
  assert.match(cart,/\{scopedQuote\?\(submitting\?"Enviando solicitação\.\.\.":"Solicitar cotação"\):\(submitting\?"Abrindo pagamento\.\.\.":"Efetuar pagamento"\)\}/);
  assert.match(cart,/buyerOrgId/);
  assert.match(api,/validateBuyerBasket/);
  assert.match(api,/marketplace_submit_quote_basket/);
  assert.match(api,/transactionAccessMode\(access\)!=="qa"/);
  assert.match(validation,/inventory_positions/);
  assert.match(validation,/offer_price_tiers/);
  assert.match(migration,/create table public.quote_baskets/);
  assert.match(migration,/create function marketplace_private.create_quote_basket/);
  assert.match(migration,/basket_confirm_requires_payment/);
  assert.match(migration,/payment_status/);
  assert.doesNotMatch(migration,/grant (insert|update|delete) on public.quote_baskets/i);
  for (const slug of ["cesta","checkout","solicitacoes"]) {
    assert.ok(existsSync(path.join(root,"app/app/comprador/"+slug+"/page.tsx")));
  }
});

test("Carrinho exibe itens indisponíveis e preços parciais sem liberar transações",()=>{
  const api=file("app/api/marketplace/baskets/route.ts");
  const cart=file("components/buyer-basket-checkout.tsx");
  const store=file("lib/marketplace/buyer-basket-store.ts");
  const catalog=file("lib/marketplace/buyer-catalog.ts");
  const pricing=file("lib/marketplace/basket-validation.ts");
  assert.match(api,/if\(body\.action==="submit"\)/);
  assert.match(api,/if\(body\.action==="validate"\)/);
  assert.match(api,/quoteEnabled/);
  assert.match(pricing,/sameRealm/);
  assert.match(pricing,/Produto indisponível/);
  assert.match(store,/productName/);
  assert.doesNotMatch(store,/unitPriceMinor|subtotalMinor/);
  assert.match(cart,/visibleLines/);
  assert.match(cart,/Remover itens indisponíveis/);
  assert.match(cart,/Preço Total/);
  assert.match(cart,/productsTotal!==null&&shippingMinor!==null/);
  assert.match(cart,/Produtos sem preço confirmado não entram no total/);
  assert.doesNotMatch(cart,/Produtos diferentes/);
  assert.match(cart,/lines:selected/);
  assert.match(catalog,/qa_only/);
});

test("Cesta reutiliza autorização e consulta preços em paralelo sem ignorar RLS",()=>{
  const cartPage=file("app/app/comprador/cesta/page.tsx");
  const checkoutPage=file("app/app/comprador/checkout/page.tsx");
  const orgs=file("lib/marketplace/my-organizations.ts");
  const access=file("lib/marketplace/session.ts");
  const validation=file("lib/marketplace/basket-validation.ts");
  assert.match(cartPage,/myMarketplaceOrganizations\("comprador",access\)/);
  assert.match(checkoutPage,/myMarketplaceOrganizations\("comprador",access\)/);
  assert.match(orgs,/authorizedIds = access\.organizationIds\[portal\]/);
  assert.match(orgs,/\.in\("id",authorizedIds\)/);
  assert.match(access,/\[profileResult, membersResult\] = await Promise\.all/);
  assert.match(validation,/\[buyer,allowed,offers\]=await Promise\.all/);
  assert.match(validation,/\[products,images\]=await Promise\.all/);
  assert.match(validation,/sameRealm/);
});

test("Governanca exibe nomes e status em portugues e permite manutencao auditada",()=>{
  const page=file("app/admin/acessos/page.tsx");
  const actions=file("app/admin/acessos/actions.ts");
  const migration=file("db/migrations/0032_admin_profile_display_name.sql");
  assert.match(page,/friendlyUser/);
  assert.match(page,/orgNames.get\(m.organization_id\)/);
  assert.match(page,/statusLabels\[v\]\?\?v/);
  assert.match(page,/setMembershipRole/);
  assert.match(page,/setProfileName/);
  assert.match(actions,/authorizedClient\(\)/);
  assert.match(actions,/PLATFORM_ADMIN/);
  assert.match(migration,/grant update \(display_name\)/);
});

test("Vitrine publica exige publicacao explicita e assina somente foto selecionada",()=>{
  const page=file("app/produtos/page.tsx");
  const db=file("db/migrations/0034_public_catalog_product_photos.sql");
  const action=file("app/admin/marketplace/cadastro/actions.ts");
  const ui=file("components/product-edit-and-image.tsx");
  assert.match(page,/createSignedUrl\(product\.image_storage_path,5\*60\)/);
  assert.match(page,/product\.imageUrl\?<Image/);
  assert.match(db,/create table public\.public_catalog_listings/);
  assert.match(db,/supplier\.qa_only=false/);
  assert.match(db,/listing\.image_storage_path=storage\.objects\.name/);
  assert.match(db,/from public\.public_catalog_listings listing/);
  assert.match(db,/where p\.slug='papel-higienico-folha-dupla-24-unidades'/);
  const privileges=file("db/migrations/0035_harden_storefront_listing_grants.sql");
  assert.match(privileges,/revoke all on public\.public_catalog_listings from anon,authenticated/);
  assert.doesNotMatch(db,/alter bucket|update storage\.buckets set public=true|service_role/);
  assert.match(action,/requireMarketplacePortal\("admin"\)/);
  assert.match(action,/public_catalog_listings/);
  assert.match(action,/Produto de teste\/não comercial não pode ser publicado/);
  assert.match(ui,/Publicar produto e foto/);
  assert.match(ui,/Retirar da vitrine/);
});
test("Vitrine publica apresenta somente produtos comerciais homologados, sem preco ou Storage privado",()=>{
  const catalog=file("app/produtos/page.tsx");
  const db=file("db/migrations/0033_public_catalog_showcase.sql");
  assert.match(catalog,/provisio_public_product_showcase/);
  assert.match(catalog,/product\.product_name/);
  assert.match(catalog,/Consultar preço/);
  assert.doesNotMatch(catalog,/Catálogo em preparação|Nenhuma oferta foi publicada nesta demonstração/);
  assert.match(db,/supplier\.qa_only=false/);
  assert.match(db,/offer\.status='approved'/);
  assert.match(db,/p\.status='active'/);
  assert.match(db,/stock\.available_quantity-stock\.reserved_quantity>=offer\.min_quantity/);
  assert.match(db,/grant execute on function public\.provisio_public_product_showcase/);
  assert.doesNotMatch(db,/base_price_minor|storage_path|service_role/);
});
test("Edicao de empresas fornecedoras exige ADM com MFA e altera somente nomes",()=>{
  const supplier=file("app/app/fornecedor/homologacao/page.tsx");
  const action=file("app/app/fornecedor/homologacao/actions.ts");
  const editor=file("components/supplier-company-editor.tsx");
  const admin=file("app/admin/acessos/page.tsx");
  assert.match(supplier,/requireMarketplacePortal\("fornecedor"\)/);
  assert.match(supplier,/getAuthenticatorAssuranceLevel/);
  assert.match(supplier,/currentLevel==="aal2"/);
  assert.match(supplier,/canEdit&&<SupplierCompanyEditor/);
  assert.match(admin,/supplierIds.has\(org.id\)&&<SupplierCompanyEditor/);
  assert.match(action,/access\?\.allowed\.includes\("admin"\)/);
  assert.match(action,/currentLevel!=="aal2"/);
  assert.match(action,/\.eq\("capability","SUPPLIER"\)/);
  assert.match(action,/\.update\(\{legal_name:legalName,trade_name:tradeName\|\|null\}\)/);
  assert.doesNotMatch(action,/service_role|sb_secret_|update\(\{status|update\(\{tax_id|update\(\{qa_only/);
  assert.match(editor,/Editar dados cadastrais/);
  assert.match(editor,/Salvar dados cadastrais/);
});

test("Frete automático SP respeita ADM, CEP específico e escolha de retirada",()=>{
  const migration=file("db/migrations/0031_provisio_shipping_state_rates.sql");
  const api=file("app/api/marketplace/frete/route.ts");
  const admin=file("app/api/marketplace/admin-frete/route.ts");
  const adminUI=file("components/admin-freight-settings.tsx");
  const calc=file("components/buyer-freight-calculator.tsx");
  const cart=file("components/buyer-basket-checkout.tsx");
  assert.match(migration,/create table public.provisio_shipping_state_rates/);
  assert.match(migration,/enable row level security/);
  assert.match(migration,/is_verified_platform_admin/);
  assert.match(migration,/state_default/);
  assert.match(migration,/freight_source/);
  assert.doesNotMatch(migration,/insert into public.provisio_shipping_state_rates/i);
  assert.match(api,/state_default/);
  assert.match(api,/viacep.com.br/);
  assert.match(admin,/state_rate/);
  assert.match(adminUI,/Frete automático/);
  assert.match(calc,/basket-delivery-method/);
  assert.match(calc,/Calcular frete/);
  assert.match(calc,/Retirar no local/);
  assert.match(cart,/recebimento/);
  assert.match(cart,/method==="pickup"/);
});

test("Painel QA em hospedagem não confunde Free, SQL persistido e HTTP", () => {
  const source=file("app/admin/marketplace/progresso/page.tsx");
  const migration=file("db/migrations/0028_admin_qa_readonly_mfa_evidence.sql");
  assert.match(source,/readHostedQaTransactions/);
  assert.match(source,/readQaTransactionScope\(process\.env\)/);
  assert.match(source,/Supabase Free/);
  assert.match(source,/não comprova cotação/);
  assert.match(source,/item\.error|item\.count===null/);
  assert.match(migration,/is_verified_platform_admin/);
  assert.match(migration,/qa_only=true/);
  assert.doesNotMatch(migration,/grant (insert|update|delete)/i);
});

test("Ofertas de terceiros nao sao convertidas em catalogo comercial", () => {
  const catalog=file("lib/marketplace/catalog.ts");
  assert.match(catalog,/AUTHORIZED_SOURCES/);
  assert.match(catalog,/ATACADAO_EXTERNAL/);
  const sources=catalog.match(/const AUTHORIZED_SOURCES = new Set<OfferSourceType>\(\[([^\]]+)\]/);
  assert.ok(sources);
  assert.doesNotMatch(sources[1],/ATACADAO_EXTERNAL|VTEX_SCRAPE|UNVERIFIED_EXTERNAL/);
});

test("O roadmap prioriza os dois perfis", () => {
  const plan=file("PLANO_CODEX_DISTRIBUIDORA_MARKETPLACE_HIBRIDO.md");
  assert.match(plan,/ATUALIZAÇÃO DE ESCOPO/);
  assert.match(plan,/Sou comprador/);
  assert.match(plan,/Sou fornecedor/);
});

test("Rotas de comparacao externa nao executam as integracoes legadas", () => {
  for (const pathname of [
    "app/(tabs)/buscar/page.tsx", "app/(tabs)/categorias/page.tsx",
    "app/(tabs)/ofertas/page.tsx", "app/(tabs)/promocoes/page.tsx",
    "app/(tabs)/lista/page.tsx", "app/produto/[id]/page.tsx",
    "app/scan/page.tsx"
  ]) {
    assert.ok(file(pathname).includes('redirect("/produtos")'), pathname);
  }
  const handlers = [
    "app/api/catalog/route.ts", "app/api/catalog/prices/route.ts",
    "app/api/promos/route.ts", "app/api/lookup/route.ts",
    "app/api/list/compare/route.ts", "app/api/suggest/route.ts",
    "app/api/filiais/nearest/route.ts", "app/api/receipt/route.ts",
    "app/api/auth/send/route.ts", "app/api/auth/verify/route.ts"
  ];
  for (const pathname of handlers) {
    assert.ok(file(pathname).includes("legacyComparatorIsDisabled()"),pathname);
    assert.ok(file(pathname).includes("legacyComparatorBlockedResponse()"),pathname);
  }
  assert.ok(file("lib/marketplace/legacy-block.ts").includes("status: 410"));
});

test("Checkout antigo é desativado e redireciona somente para a cesta autorizada", () => {
  const archived = file("app/checkout/page.tsx");
  assert.match(archived,/redirect\("\/app\/comprador\/cesta"\)/);
  assert.doesNotMatch(archived,/fetch\(|stripe|api\/checkout/i);
  const basket = file("app/app/comprador/cesta/page.tsx");
  assert.match(basket,/await requireMarketplacePortal\("comprador"\)/);
  assert.match(basket,/myMarketplaceOrganizations\("comprador",access\)/);
  const oldApi = file("app/api/checkout/route.ts");
  assert.match(oldApi,/reason:"legacy_checkout_disabled"/);
  assert.match(oldApi,/status:410,headers:\{"Cache-Control":"no-store"\}/);
  assert.doesNotMatch(oldApi,/fetch\(|https?:|StripeCheckoutSession/);
});

test("Páginas premium preservam textos, imagens e cards principais sem consulta a preços de terceiros", () => {
  const home = file("app/(tabs)/page.tsx");
  const buyer = file("app/compradores/page.tsx");
  const supplier = file("app/fornecedores/page.tsx");
  const showcase = file("components/home-marketplace-showcase.tsx");
  assert.match(home, /Tudo para o seu negócio continuar vendendo/);
  assert.match(showcase, /Uma rotina de compras mais simples para o seu negócio/);
  assert.match(buyer, /Sua cozinha merece uma compra/);
  assert.match(supplier, /Seu produto merece chegar a/);
  assert.match(home, /<HomeMarketplaceShowcase\s*\/>/);
  assert.match(buyer, /<MarketplaceLeadForm role="comprador"/);
  assert.match(supplier, /<MarketplaceLeadForm role="fornecedor"/);
  assert.doesNotMatch(home + showcase, /useCatalog\(|getDepartments\(|CatalogSection|PromoStrip/);
  for (const asset of ["public/images/fornecedores/chef-hero.png", "public/images/fornecedores/parceria-cozinha.png", "public/images/provisio/chef-retrato.png"]) {
    assert.ok(existsSync(path.join(root,asset)), `Imagem ausente: ${asset}`);
  }
});


/**
 * Contratos visuais aprovados: versão anterior (17/10/2026) e paleta bordô (#78, 06/12/2026).
 * Atualizar estas impressões digitais SOMENTE quando o proprietário aprovar
 * uma alteração visual explícita nas landings públicas ou suas fotografias.
 * O hash é o SHA1 de blob Git, calculado sobre os bytes exatos do arquivo.
 */
test("Home, Sou comprador, Sou fornecedor, cards e fotos mantêm a identidade visual aprovada", () => {
  const common = {
    "components/home-benefits.tsx": "b48c2e151075af25abea17fd570333bc6f826824",
    "components/home-marketplace-showcase.tsx": "fbdd63872fe17991822ebe927d0130582683f343",
    "components/marketplace-lead-form.tsx": "31699aad3b6b693c16342599a9a3e642f29aa0ea",
    "public/images/fornecedores/chef-hero.png": "b62de160e5692338b4ad3b860cb373daf41e2c8f",
    "public/images/fornecedores/operacao-abastecimento.png": "295704f2704cd1cbf85dea349db92cee84497ade",
    "public/images/fornecedores/parceria-cozinha.png": "66bdcaf522eedd5737b1ec15120faea0b9011006",
    "public/images/provisio/chef-retrato.png": "d31bdad0dc6dcd0f59ece340f6e52342f1867ef7",
  };
  const legacy = {
    "app/(tabs)/page.tsx": "7eb4cfbedff14c823789902f8dd86e4cd1a5fb43",
    "app/compradores/page.tsx": "edbb5b6e225d8fbb3d47c6506cb8f9e2321a36b7",
    "app/fornecedores/page.tsx": "345cf55361d222d3a8842f769665373c00dde019",
    "app/globals.css": "8e6c886df29770c4409b67a09710f34e6ee61442",
    "app/icon.svg": "6631655f847bcfaf46e58aa62cad9455ea18abf7",
    "app/layout.tsx": "8f082de12b66508d91f8e49fc00cb3e687cb08d5",
    "app/manifest.ts": "af0f3cb442589eefa7c77552ef2fe513e519b76d",
    "components/app-header.tsx": "ec479ddf58e39663859d8f19e7eb50e567365d61",
    "components/search-form.tsx": "8bfc8d85369ce8263227dcda659473bac44fff08",
  };
  const burgundy = {
    "app/(tabs)/page.tsx": "c288f5a633ad962ec84b2a825ab86774415f6655",
    "app/compradores/page.tsx": "2ba0454f8833ac7798306a18f96ad60b9b00c405",
    "app/fornecedores/page.tsx": "478f2534824305b67f719b02743aee1bc54f42fb",
    "app/globals.css": "fb9e0ecbf9ac9eefff75419925fdecf17296f625",
    "app/icon.svg": "3feb61eabd6cf46ce7cd400d809a3641626dc513",
    "app/layout.tsx": "acdc0ddd47d4676921f0eee58d95a59749ad2f0d",
    "app/manifest.ts": "4c93a0134d58fa6b3c1166565af8a70c43b6120f",
    "components/app-header.tsx": "93f33b001dd4b0163fabe75e338950415377d7e1",
    "components/search-form.tsx": "8ad42d87a1f50ff023b276beaa069076c7701bc0",
  };
  const sha = (filename) => {
    const bytes = readFileSync(path.join(root,filename));
    return createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
  };
  const theme = sha("app/globals.css");
  const approved = theme === legacy["app/globals.css"] ? legacy : burgundy;
  for (const [filename,expectedSha] of Object.entries({...common,...approved})) {
    assert.equal(sha(filename),expectedSha,"A identidade aprovada mudou sem autorização: "+filename);
  }
});


test("Catálogo privado filtra a UF antes da paginação e detecta a próxima página", () => {
  const source=file("lib/marketplace/buyer-catalog.ts");
  assert.match(source,/offer_regions!inner\(region_code\)/);
  assert.match(source,/\.in\("offer_regions\.region_code",regionCodes\)/);
  assert.match(source,/\.range\(offset,offset\+PAGE_SIZE\)/);
  assert.match(source,/const hasMore=\(query\.data\?\.length\?\?0\)>PAGE_SIZE/);
  assert.doesNotMatch(source,/hasMore:offers\.length>PAGE_SIZE/);
  assert.match(source,/page<1000/);
  assert.match(source,/buyer_delivery_regions/);
  assert.doesNotMatch(source,/SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY|sb_secret_[A-Za-z0-9]/);
});

test("Menu lateral exibe Login e ADM sem aviso demonstrativo no rodape", () => {
  const nav = file("components/floating-nav.tsx");
  assert.match(nav, /\["\/entrar", "Login"\]/);
  assert.match(nav, /\["\/admin\/marketplace", "ADM"\]/);
  assert.doesNotMatch(nav, /Plataforma comercial em desenvolvimento\. Nenhuma transa[cç][aã]o real est[aá] habilitada\./);
});

test("Formularios de interesse preservados sem CTA duplicado de login e sem aviso adicional", () => {
  for (const [pathname, role] of [["app/compradores/page.tsx", "comprador"], ["app/fornecedores/page.tsx", "fornecedor"]]) {
    const page = file(pathname);
    assert.match(page, new RegExp('<MarketplaceLeadForm role="' + role + '"'));
    assert.doesNotMatch(page, /Ja possui uma conta Provisio\?|Já possui uma conta Provisio\?|Entrar na minha conta/);
    assert.doesNotMatch(page, /Esta etapa é uma demonstração local\. O formulário não envia dados nem habilita cadastros ou vendas reais\.|Esta é uma demonstração\. O formulário não envia dados; pedidos e cobranças reais ainda não estão habilitados\./);
  }
});
