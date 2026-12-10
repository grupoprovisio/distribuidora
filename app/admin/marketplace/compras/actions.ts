"use server";

import { revalidatePath } from "next/cache";
import { requireMarketplacePortal } from "@/lib/marketplace/session";
import { createClient } from "@/lib/supabase/server";
import { fixed, lineCost, PURCHASES, quoteState, saleValue, todaySP, UUID, validDay } from "@/lib/marketplace/procurement";
import { basketKey, MAX_LIST } from "./list-data";
import type { ProcurementUnit } from "@/lib/supabase/procurement.types";

type Feedback = { kind: "idle" | "ok" | "error"; message: string; id?: string };
const report = (kind: "ok" | "error", message: string, id?: string): Feedback => ({kind,message,id});
const input = (data: FormData, key: string) => {
  const value = data.get(key);
  return typeof value === "string" ? value.trim() : "";
};
const optional = (raw: string, decimals: number, max: number) => raw === "" ? null : fixed(raw, decimals, max) ?? undefined;
const units = new Set<ProcurementUnit>(["un", "kg", "l"]);
function refreshed() {
  revalidatePath(PURCHASES);
  revalidatePath(PURCHASES + "/lista");
}

export async function saveProduct(_: Feedback, data: FormData): Promise<Feedback> {
  await requireMarketplacePortal("admin");
  const id = input(data, "product_id");
  const name = input(data, "name").replace(/\s+/g, " ");
  const brand = input(data, "brand").replace(/\s+/g, " ");
  const gtin = input(data, "gtin");
  const baseUnit = input(data, "unit") as ProcurementUnit;
  if ((id && !UUID.test(id)) || name.length < 2 || name.length > 140 || brand.length > 100 ||
      (gtin && !/^\d{8,14}$/.test(gtin)) || (!id && !units.has(baseUnit)))
    return report("error", "Confira nome, unidade e código de barras (se informado).");
  const db = await createClient();
  const fields = {name,brand,gtin:gtin||null};
  const result = await (id ? db.from("procurement_products").update(fields).eq("id",id) :
    db.from("procurement_products").insert({...fields,base_unit:baseUnit})).select("id").maybeSingle();
  if (result.error?.code === "23505") return report("error","Este produto ou código de barras já está cadastrado. Abra o registro existente.");
  if (result.error || !result.data) return report("error","Não foi possível salvar o produto. Confira seu acesso e tente novamente.");
  refreshed();
  return report("ok",id ? "Produto atualizado." : "Produto salvo no catálogo interno.",result.data.id);
}

export async function saveQuote(_: Feedback, data: FormData): Promise<Feedback> {
  await requireMarketplacePortal("admin");
  const product = input(data,"product_id"), supplier = input(data,"supplier_org_id");
  const sku = input(data,"supplier_sku"), reference = input(data,"reference"), notes = input(data,"notes");
  const pack = fixed(input(data,"pack"),3,1_000_000_000), price = fixed(input(data,"price"),2,100_000_000);
  const minimum = fixed(input(data,"min_packs"),0,1_000_000);
  const orderMinimum = optional(input(data,"min_order"),2,100_000_000);
  const days = optional(input(data,"lead_days"),0,365);
  const postal = input(data,"postal_code").replace(/-/g,"");
  const date = input(data,"quoted_on"), until = input(data,"valid_until");
  if (!UUID.test(product) || !UUID.test(supplier) || sku.length < 1 || sku.length > 100 ||
      reference.length < 3 || reference.length > 320 || notes.length > 900 || !pack || !price || !minimum ||
      orderMinimum === undefined || days === undefined || !/^\d{8}$/.test(postal) || postal === "00000000" ||
      !validDay(date) || date > todaySP() || (until && (!validDay(until) || until < date)))
    return report("error","Confira embalagem, preço, quantidade mínima, CEP, datas e fonte da cotação.");
  const db = await createClient();
  const [item,org] = await Promise.all([
    db.from("procurement_products").select("base_unit").eq("id",product).maybeSingle(),
    db.from("organizations").select("id").eq("id",supplier).eq("kind","SUPPLIER")
      .in("status",["approved","pending"]).eq("qa_only",false).eq("is_platform_owned",false).maybeSingle(),
  ]);
  if (!item.data || !org.data) return report("error","Selecione um produto interno e um fornecedor cadastrado.");
  if (item.data.base_unit === "un" && pack % 1000 !== 0) return report("error","Para produtos em unidades, informe uma quantidade inteira por embalagem.");
  const result = await db.from("procurement_quotes").insert({product_id:product,supplier_org_id:supplier,
    supplier_sku:sku,pack_milli:pack,price_minor:price,min_packs:minimum,min_order_minor:orderMinimum,
    lead_days:days,postal_code:postal,quoted_on:date,valid_until:until||null,reference,notes}).select("id").maybeSingle();
  if (result.error || !result.data) return report("error","A cotação não foi gravada. Confira os dados e o acesso.");
  refreshed();
  return report("ok","Cotação salva só no painel.");
}

export async function archiveQuote(_: Feedback, data: FormData): Promise<Feedback> {
  await requireMarketplacePortal("admin");
  const id = input(data,"quote_id");
  if (!UUID.test(id)) return report("error","Cotação inválida.");
  const db = await createClient();
  const result = await db.from("procurement_quotes").update({withdrawn:true}).eq("id",id).eq("withdrawn",false).select("id").maybeSingle();
  if (result.error || !result.data) return report("error","Não consegui arquivar a cotação.");
  refreshed();
  return report("ok","Cotação arquivada. O histórico foi mantido.");
}

export async function saveListItem(_: Feedback, data: FormData): Promise<Feedback> {
  const {userId} = await requireMarketplacePortal("admin");
  const id = input(data,"product_id"), quoteId = input(data,"quote_id");
  const needed = fixed(input(data,"needed"),3,1_000_000_000);
  const sale = optional(input(data,"sale"),2,100_000_000), other = optional(input(data,"other"),2,100_000_000);
  if (!UUID.test(id) || !UUID.test(quoteId) || !needed || sale === undefined || sale === 0 || other === undefined)
    return report("error","Confira a quantidade e os valores da simulação.");
  const db = await createClient();
  const [product, quote] = await Promise.all([
    db.from("procurement_products").select("base_unit").eq("id",id).maybeSingle(),
    db.from("procurement_quotes").select("*").eq("id",quoteId).eq("product_id",id).maybeSingle(),
  ]);
  if (!product.data || !quote.data) return report("error","Esta cotação não está associada ao produto.");
  if (product.data.base_unit === "un" && needed % 1000 !== 0) return report("error","Para produtos em unidades, use uma quantidade inteira.");
  if (sale!==null && saleValue(needed,sale)===null) return report("error","Divida o valor de revenda em uma simulação menor.");
  if (quoteState(quote.data,todaySP()) !== "Vigente") return report("error","Use uma cotação vigente, com validade confirmada.");
  if (!lineCost(needed,quote.data)) return report("error","Divida essa quantidade em uma simulação menor.");
  const items = await db.from("procurement_list_items").select("product_id").limit(MAX_LIST + 1);
  if (items.error || (!items.data.some(item=>item.product_id===id) && items.data.length>=MAX_LIST))
    return report("error","Lista cheia ou indisponível. Remova um item antes de adicionar outro.");
  const result = await db.from("procurement_list_items").upsert({product_id:id,quote_id:quoteId,
    needed_milli:needed,sale_unit_minor:sale,other_minor:other,updated_by:userId,updated_at:new Date().toISOString()},
    {onConflict:"product_id"}).select("product_id").maybeSingle();
  if (result.error || !result.data) return report("error","Não consegui salvar a linha da lista.");
  refreshed();
  return report("ok","Lista de compras atualizada. Nenhum pedido foi enviado.");
}

export async function removeListItem(_: Feedback, data: FormData): Promise<Feedback> {
  await requireMarketplacePortal("admin");
  const id = input(data,"product_id");
  if (!UUID.test(id)) return report("error","Produto inválido.");
  const db = await createClient();
  const result = await db.from("procurement_list_items").delete().eq("product_id",id).select("product_id").maybeSingle();
  if (result.error || !result.data) return report("error","Não consegui remover o item da lista.");
  refreshed();
  return report("ok","Item removido da lista. O catálogo foi mantido.");
}

export async function saveFreight(_: Feedback, data: FormData): Promise<Feedback> {
  const {userId} = await requireMarketplacePortal("admin");
  const supplier = input(data,"supplier_org_id"), postal = input(data,"postal_code");
  const raw = input(data,"freight");
  const freight = fixed(raw,2,100_000_000);
  if (!UUID.test(supplier) || !/^\d{8}$/.test(postal) || postal === "00000000" || (raw && freight === null))
    return report("error","Informe o valor em reais. Use 0 só quando o frete grátis estiver confirmado.");
  const db = await createClient();
  let signature = "";
  if (freight !== null) {
    const items = await db.from("procurement_list_items").select("*").limit(MAX_LIST + 1);
    if (items.error || !items.data.length || items.data.length>MAX_LIST) return report("error","Este grupo de compras não está disponível.");
    const quotes = await db.from("procurement_quotes").select("id").eq("supplier_org_id",supplier).eq("postal_code",postal)
      .in("id",items.data.map(line=>line.quote_id));
    if (quotes.error || !quotes.data.length) return report("error","Este grupo não está mais na lista.");
    const matching = new Set(quotes.data.map(quote=>quote.id));
    signature = basketKey(items.data.filter(line=>matching.has(line.quote_id)));
  }
  const result = freight === null ?
    await db.from("procurement_list_freight").delete().eq("supplier_org_id",supplier).eq("postal_code",postal) :
    await db.from("procurement_list_freight").upsert({supplier_org_id:supplier,postal_code:postal,basket_key:signature,
      freight_minor:freight,updated_by:userId,updated_at:new Date().toISOString()},{onConflict:"supplier_org_id,postal_code"});
  if (result.error) return report("error","Não consegui salvar o frete agora.");
  refreshed();
  return report("ok",freight === null ? "Frete voltou a ficar a confirmar." : "Frete da simulação atualizado.");
}
