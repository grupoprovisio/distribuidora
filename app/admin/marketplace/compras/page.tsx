import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { dateLabel, money, postalLabel, PURCHASES, quantity, quoteState, todaySP, UUID } from "@/lib/marketplace/procurement";
import type { ProcurementQuote } from "@/lib/supabase/procurement.types";
import { CompareAndPick, PhotoForm, ProductForm, QuoteArchive, QuoteForm } from "./forms";
import { card, link, privateMeta, PurchasesPanel, quietLink, title, Unavailable } from "./panel";

export const metadata: Metadata = {title:"Compras e cotações · Provisio",...privateMeta};
const PAGE_SIZE=20;
const MAX_QUOTES=200;
type Params = { busca?: string; pagina?: string; produto?:string };
const supplierName = (supplier:{trade_name:string|null;legal_name:string})=>supplier.trade_name||supplier.legal_name;

function latestBySupplierSku(quotes:ProcurementQuote[]) {
  const found = new Set<string>();
  return quotes.filter(quote=>{
    if (quote.withdrawn) return false;
    const key=quote.supplier_org_id+":"+quote.postal_code+":"+quote.supplier_sku.trim().toLowerCase();
    if (found.has(key)) return false;
    found.add(key); return true;
  });
}

export default async function PurchasesPage({searchParams}: {searchParams:Promise<Params>}) {
  const raw=await searchParams;
  const q=typeof raw.busca==="string" ? raw.busca.trim().slice(0,100).replace(/[%_\\]/g,"") : "";
  const detail=typeof raw.produto==="string"&&UUID.test(raw.produto)?raw.produto:"";
  const page=typeof raw.pagina==="string"&&/^\d{1,5}$/.test(raw.pagina)?Math.max(1,Number(raw.pagina)):1;
  const today=todaySP();
  const db=await createClient();
  const panel=(children:React.ReactNode)=><PurchasesPanel heading="Compras e Cotações"
    description="Seu catálogo de compras, com fotos e preços de fornecedor separados da vitrine e dos preços de venda.">{children}</PurchasesPanel>;
  if (!detail) {
    let products=db.from("procurement_products").select("id,name,brand,gtin,base_unit,image_path",{count:"exact"});
    if (q) products=products.ilike("name","%"+q+"%");
    const result=await products.order("name").order("id").range((page-1)*PAGE_SIZE,page*PAGE_SIZE-1);
    if (result.error) return panel(<Unavailable/>);
    const pageUrl=(p:number)=>PURCHASES+"?"+new URLSearchParams({busca:q,pagina:String(p)}).toString()+"#catalogo";
    return panel(<>
      <section className={card} aria-labelledby="cadastro-heading">
        <h2 className={title+" mb-3"} id="cadastro-heading">Cadastrar produto interno</h2>
        <ProductForm/>
      </section>
      <section className={card+" space-y-4"} id="catalogo" aria-labelledby="catalogo-heading">
        <h2 className={title} id="catalogo-heading">Catálogo interno · {result.count??0} resultado(s)</h2>
        <form className="flex flex-wrap items-end gap-2" action={PURCHASES}>
          <label className="grid flex-1 gap-1 text-sm font-bold">Buscar pelo nome
            <input name="busca" className="min-h-11 rounded-xl border border-line bg-white px-3" maxLength={100} defaultValue={q}/>
          </label>
          <button className={link}>Buscar</button>{q && <Link href={PURCHASES+"#catalogo"} className={quietLink}>Limpar</Link>}
        </form>
        {!result.data?.length?<p className="text-sm text-muted">Nenhum produto nesta página.</p>:
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {result.data.map(product=><li key={product.id} className="rounded-xl border border-line p-3">
            <Link href={PURCHASES+"?produto="+product.id+"#produto"} className="flex min-h-14 items-center gap-3 rounded-xl font-bold hover:underline">
              {product.image_path&&<Image src={PURCHASES+"/foto/"+product.id+"?v="+encodeURIComponent(product.image_path.split("/")[1])}
                alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-xl object-contain" unoptimized/>}
              <span className="min-w-0 break-words">{product.name}<span className="ml-0 block text-xs text-muted">{[product.brand,"Comparar por "+product.base_unit].filter(Boolean).join(" · ")}</span></span>
            </Link>
          </li>)}
        </ul>}
        <nav aria-label="Páginas do catálogo" className="flex flex-wrap gap-3">
          {page>1&&<Link className={quietLink} href={pageUrl(page-1)}>Anterior</Link>}
          {(result.count??0)>page*PAGE_SIZE&&<Link className={quietLink} href={pageUrl(page+1)}>Próxima</Link>}
        </nav>
      </section>
    </>);
  }

  const [res,orgs,quoted,listed]=await Promise.all([
    db.from("procurement_products").select("*").eq("id",detail).maybeSingle(),
    db.from("organizations").select("id,trade_name,legal_name,status,kind,qa_only,is_platform_owned").eq("kind","SUPPLIER").order("legal_name").limit(1000),
    db.from("procurement_quotes").select("*").eq("product_id",detail).order("quoted_on",{ascending:false}).order("created_at",{ascending:false}).order("id").limit(MAX_QUOTES+1),
    db.from("procurement_list_items").select("*").eq("product_id",detail).maybeSingle(),
  ]);
  if (res.error||orgs.error||quoted.error||listed.error) return panel(<Unavailable/>);
  if (!res.data) return panel(<section className={card}><p>Produto não encontrado.</p><Link className={quietLink} href={PURCHASES}>Voltar ao catálogo</Link></section>);
  const product=res.data;
  const eligible=orgs.data.filter(org=>!org.is_platform_owned&&!org.qa_only&&["pending","approved"].includes(org.status));
  const names=new Map(orgs.data.map(org=>[org.id,supplierName(org)]));
  const candidates=latestBySupplierSku(quoted.data).filter(quote=>quoteState(quote,today)==="Vigente"&&eligible.some(s=>s.id===quote.supplier_org_id));
  const tooMany=quoted.data.length>MAX_QUOTES;
  return panel(<>
    <Link className={quietLink} href={PURCHASES+"#catalogo"}>Voltar ao catálogo</Link>
    <section id="produto" className={card+" space-y-4"}>
      <h2 className={title+" break-words"}>{product.name}</h2>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="min-w-0 space-y-3">
          {product.image_path&&<Image src={PURCHASES+"/foto/"+product.id+"?v="+encodeURIComponent(product.image_path.split("/")[1])}
            alt={"Foto de "+product.name} width={260} height={180} className="h-40 w-auto max-w-full rounded-xl border border-line object-contain" unoptimized/>}
          <PhotoForm key={product.id} productId={product.id} current={product.image_path}/>
        </div>
        <details className="min-w-0 rounded-xl border border-line p-3">
          <summary className="mb-3 cursor-pointer text-sm font-extrabold">Editar nome, marca e código de barras</summary>
          <ProductForm key={product.id} product={product}/>
        </details>
      </div>
    </section>
    <section className={card+" space-y-3"}>
      <h2 className={title}>Registrar preço do fornecedor</h2>
      <p className="text-sm text-muted">O fornecedor pode estar pendente de homologação. Cadastrar a cotação não convida a empresa nem publica uma oferta.</p>
      <Link className={quietLink} href="/admin/acessos">Cadastrar ou conferir fornecedor em Acessos e empresas</Link>
      {eligible.length ? <QuoteForm key={product.id} product={product} suppliers={eligible.map(s=>({id:s.id,name:supplierName(s)}))} today={today}/>:
      <p className="text-sm font-bold">Cadastre a primeira empresa como fornecedora. Ela pode ficar pendente.</p>}
    </section>
    <section className={card+" space-y-3"}>
      <h2 className={title}>Comparar e montar a lista</h2>
      <p className="text-sm text-muted">Apenas o último preço de cada fornecedor, código e CEP entra na comparação, se estiver vigente.</p>
      {tooMany&&<p role="alert" className="text-sm font-bold text-terra">Não foi possível comparar com segurança: há mais de {MAX_QUOTES} cotações deste produto.</p>}
      {!tooMany&&(candidates.length?<CompareAndPick key={product.id} productId={product.id}
        unit={product.base_unit} existing={listed.data} options={candidates.map(quote=>({
          id:quote.id,supplier:names.get(quote.supplier_org_id)??"Fornecedor",supplier_sku:quote.supplier_sku,
          pack_milli:quote.pack_milli,price_minor:quote.price_minor,min_packs:quote.min_packs,postal_code:quote.postal_code,
        }))}/>:<p className="text-sm">Nenhuma cotação vigente com validade confirmada.</p>)}
      <Link className={quietLink} href={PURCHASES+"/lista"}>Abrir lista de compras</Link>
    </section>
    <section className={card+" space-y-3"}>
      <h2 className={title}>Histórico de cotações</h2>
      {tooMany&&<p className="text-sm text-muted">Exibindo as últimas {MAX_QUOTES} cotações.</p>}
      {!quoted.data.length&&<p className="text-sm text-muted">Nenhuma cotação salva.</p>}
      <ul className="space-y-3">{quoted.data.slice(0,MAX_QUOTES).map(quote=><li key={quote.id} className="min-w-0 break-words rounded-xl border border-line p-4 text-sm">
        <div className="flex flex-wrap justify-between gap-2">
          <strong>{names.get(quote.supplier_org_id)??"Fornecedor"} · {quote.supplier_sku}</strong>
          <span className="rounded-full bg-sand px-3 py-1 font-bold">{quoteState(quote,today)}</span>
        </div>
        <p className="mt-2 font-bold">{money(quote.price_minor)} por embalagem de {quantity(quote.pack_milli)} {product.base_unit}</p>
        <p>{money(quote.price_minor*1000/quote.pack_milli)} / {product.base_unit} sem frete · mínimo de {quote.min_packs} embalagem(ns)</p>
        <p>CEP {postalLabel(quote.postal_code)} · cotada em {dateLabel(quote.quoted_on)}{quote.valid_until?" · até "+dateLabel(quote.valid_until):""}</p>
        <p>Prazo: {quote.lead_days===null?"a confirmar":quote.lead_days+" dia(s) útil(eis)"} · mínimo total: {quote.min_order_minor===null?"a confirmar":money(quote.min_order_minor)}</p>
        <p>Fonte: {quote.reference}</p>{quote.notes&&<p>Condições: {quote.notes}</p>}
        {!quote.withdrawn&&<details className="mt-2"><summary className="min-h-8 cursor-pointer font-bold underline">Gerenciar cotação</summary><QuoteArchive id={quote.id}/></details>}
      </li>)}</ul>
    </section>
  </>);
}
