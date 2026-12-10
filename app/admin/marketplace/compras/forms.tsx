"use client";

import { useActionState, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { optimizeProductImage } from "@/lib/marketplace/optimize-product-image";
import { fixed, HOME_POSTAL_CODE, lineCost, money, moneyInput, PHOTO_BUCKET, postalLabel, PURCHASES, quantity, quantityInput } from "@/lib/marketplace/procurement";
import type { ProcurementListItem, ProcurementProduct, ProcurementQuote, ProcurementUnit } from "@/lib/supabase/procurement.types";
import { archiveQuote, removeListItem, saveFreight, saveListItem, saveProduct, saveQuote } from "./actions";

type Product = Pick<ProcurementProduct,"id"|"name"|"brand"|"gtin"|"base_unit">;
type Feedback = Awaited<ReturnType<typeof saveProduct>>;
type Action = (previous:Feedback, data:FormData)=>Promise<Feedback>;
type FieldProps = React.ComponentPropsWithoutRef<"input">;
type QuoteOption = Pick<ProcurementQuote,"id"|"pack_milli"|"price_minor"|"min_packs"|"postal_code"|"supplier_sku"> & {supplier:string};
const initial:Feedback={kind:"idle",message:""};
const field = "min-h-11 w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm text-forest-deep";
const grid = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3";
function Submit({children}:{children:ReactNode}) {
  const {pending} = useFormStatus();
  return <button className="min-h-11 rounded-full bg-forest px-5 py-2 text-sm font-bold text-white disabled:opacity-50" disabled={pending}>{pending?"Salvando…":children}</button>;
}
function FeedbackLine({state}: {state: Feedback}) {
  return state.kind === "idle" ? null :
    <p role={state.kind==="error"?"alert":"status"} className={"rounded-lg p-3 text-sm font-semibold "+(state.kind==="error"?"bg-red-50 text-red-900":"bg-lime-soft text-forest-deep")}>{state.message}</p>;
}
function ActionForm({action,children,submit}: {action:Action;children:ReactNode;submit:string}) {
  const [state,dispatch]=useActionState(action,initial);
  return <form action={dispatch} className="space-y-3">{children}<Submit>{submit}</Submit><FeedbackLine state={state}/></form>;
}
function Field({label,...props}:FieldProps & {label:string}) {
  return <label className="grid gap-1 text-sm font-bold">{label}<input className={field} {...props}/></label>;
}
function Currency({label,name,required,defaultValue,placeholder}: {label:string;name:string;required?:boolean;defaultValue?:string;placeholder?:string}) {
  return <Field label={label} name={name} required={required} inputMode="decimal" maxLength={14} defaultValue={defaultValue} placeholder={placeholder??"Ex.: 125,50"}/>;
}
function SkuSelect({suppliers}: {suppliers:{id:string;name:string}[]}) {
  return <label className="grid gap-1 text-sm font-bold">Fornecedor<select name="supplier_org_id" className={field} required defaultValue="">
    <option value="" disabled>Selecione uma empresa</option>
    {suppliers.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
  </select></label>;
}

export function ProductForm({product}: {product?:Product}) {
  const [state,dispatch]=useActionState(saveProduct,initial);
  const router = useRouter();
  return <form action={dispatch} className="space-y-3">
    {product && <input type="hidden" name="product_id" value={product.id}/>}
    <div className={grid}>
      <Field label="Nome do produto" name="name" defaultValue={product?.name} required minLength={2} maxLength={140} placeholder="Ex.: Guardanapo folha dupla 28 × 36 cm"/>
      <Field label="Marca (opcional)" name="brand" defaultValue={product?.brand} maxLength={100}/>
      <Field label="Código de barras (opcional)" name="gtin" defaultValue={product?.gtin??""} maxLength={14} inputMode="numeric"/>
      {!product && <label className="grid gap-1 text-sm font-bold">Como comparar
        <select className={field} name="unit" defaultValue="un" required>
          <option value="un">Unidade (un)</option><option value="kg">Quilo (kg)</option><option value="l">Litro (l)</option>
        </select></label>}
    </div>
    <p className="text-sm text-muted">{product?"A unidade de comparação não muda para preservar o histórico.":"Cadastre o mesmo produto uma vez. Depois adicione as cotações de cada fornecedor."}</p>
    <Submit>{product?"Salvar alterações":"Cadastrar produto"}</Submit>
    <FeedbackLine state={state}/>
    {!product && state.id && <button type="button" className="ml-2 min-h-11 text-sm font-bold underline" onClick={()=>router.push(PURCHASES+"?produto="+state.id+"#produto")}>Adicionar foto e cotações</button>}
  </form>;
}

export function PhotoForm({productId,current}: {productId:string;current:string|null}) {
  const [busy,setBusy]=useState(false);
  const [feedback,setFeedback]=useState<Feedback>(initial);
  const router=useRouter();
  async function upload(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=event.currentTarget;
    const photo=new FormData(form).get("photo");
    if (!(photo instanceof File) || !photo.size) {setFeedback({kind:"error",message:"Selecione uma foto."});return;}
    setBusy(true);
    setFeedback(initial);
    try {
      const optimized=await optimizeProductImage(photo);
      const filePath=productId+"/"+crypto.randomUUID()+".webp";
      const db=createClient();
      const bucket=db.storage.from(PHOTO_BUCKET);
      const stored=await bucket.upload(filePath,optimized,{contentType:"image/webp",upsert:false,cacheControl:"0"});
      if (stored.error) throw new Error("Não consegui enviar a foto. Confira seu acesso e tente novamente.");
      const query=db.from("procurement_products").update({image_path:filePath}).eq("id",productId);
      const updated=await (current?query.eq("image_path",current):query.is("image_path",null)).select("id").maybeSingle();
      if (updated.error) throw new Error("Não consegui vincular a foto. Atualize a página e confira o produto.");
      if (!updated.data) {
        await bucket.remove([filePath]);
        throw new Error("A foto mudou em outra sessão. Reabra o produto antes de tentar novamente.");
      }
      if (current && current !== filePath) await bucket.remove([current]);
      form.reset();
      setFeedback({kind:"ok",message:"Foto salva. Ela só aparece no painel interno."});
      router.refresh();
    } catch (error) {
      setFeedback({kind:"error",message:error instanceof Error?error.message:"Não consegui salvar a foto."});
    } finally {setBusy(false);}
  }
  return <form onSubmit={upload} className="space-y-3">
    <Field label="Foto do produto (JPG, PNG ou WebP)" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required/>
    <button className="min-h-11 rounded-full bg-forest px-5 text-sm font-bold text-white disabled:opacity-50" disabled={busy}>{busy?"Enviando…":current?"Trocar foto":"Salvar foto"}</button>
    <FeedbackLine state={feedback}/>
  </form>;
}

export function QuoteForm({product,suppliers,today}: {product:Product;suppliers:{id:string;name:string}[];today:string}) {
  return <ActionForm action={saveQuote} submit="Salvar cotação interna">
    <input type="hidden" name="product_id" value={product.id}/>
    <div className={grid}>
      <SkuSelect suppliers={suppliers}/>
      <Field label="Código do produto no fornecedor" name="supplier_sku" required maxLength={100}/>
      <Field label={`Conteúdo por embalagem (${product.base_unit})`} name="pack" required inputMode="decimal" placeholder="Ex.: 24"/>
      <Currency label="Preço por embalagem (R$)" name="price" required/>
      <Field label="Mínimo em embalagens" name="min_packs" type="number" required min={1} max={1000000} defaultValue={1}/>
      <Currency label="Pedido mínimo total (R$, opcional)" name="min_order" placeholder="0 se confirmado sem mínimo"/>
      <Field label="CEP de entrega" name="postal_code" required defaultValue={postalLabel(HOME_POSTAL_CODE)} inputMode="numeric" maxLength={9}/>
      <Field label="Prazo em dias úteis (opcional)" name="lead_days" type="number" min={0} max={365}/>
      <Field label="Data da cotação" name="quoted_on" type="date" required defaultValue={today} max={today}/>
      <Field label="Válida até (se confirmada)" name="valid_until" type="date"/>
      <Field label="Fonte da cotação" name="reference" required minLength={3} maxLength={320} placeholder="Ex.: tabela comercial recebida em 10/12"/>
      <Field label="Condições, impostos ou observações" name="notes" maxLength={900} placeholder="Ex.: Pix à vista; confirme se o IPI está incluso"/>
    </div>
    <p className="text-sm text-muted">Se o fornecedor não confirmou a validade ou o pedido mínimo, deixe o respectivo campo em branco. Não invente estoque, prazo ou frete.</p>
  </ActionForm>;
}

export function QuoteArchive({id}: {id:string}) {
  return <ActionForm action={archiveQuote} submit="Arquivar cotação">
    <input type="hidden" name="quote_id" value={id}/>
    <p className="text-sm text-muted">Sai da comparação, mas continua no histórico.</p>
  </ActionForm>;
}

export function CompareAndPick({productId,unit,options,existing}: {productId:string;unit:ProcurementUnit;options:QuoteOption[];existing:ProcurementListItem|null}) {
  const [qty,setQty]=useState(existing?quantityInput(existing.needed_milli):"1");
  const [postal,setPostal]=useState(options.find(q=>q.id===existing?.quote_id)?.postal_code ??
    (options.some(q=>q.postal_code===HOME_POSTAL_CODE)?HOME_POSTAL_CODE:options[0]?.postal_code??""));
  const [selection,select]=useState(existing?.quote_id??"");
  const needed=fixed(qty,3,1_000_000_000);
  const valid=needed && (unit!=="un" || needed%1000===0);
  const compare=options.filter(q=>q.postal_code===postal).map(q=>({...q,cost:valid?lineCost(needed,q):null}))
    .sort((a,b)=>(a.cost?.subtotal??Number.MAX_SAFE_INTEGER)-(b.cost?.subtotal??Number.MAX_SAFE_INTEGER));
  const selected=compare.some(q=>q.id===selection && q.cost)?selection:"";
  return <ActionForm action={saveListItem} submit={existing?"Atualizar item da lista":"Adicionar à lista de compras"}>
    <input type="hidden" name="product_id" value={productId}/>
    <input type="hidden" name="quote_id" value={selected}/>
    <div className={grid}>
      <Field label={`Quantidade necessária (${unit})`} name="needed" required inputMode="decimal" maxLength={14} value={qty} onChange={e=>setQty(e.target.value)}/>
      <label className="grid gap-1 text-sm font-bold">Mesmo CEP para comparar
        <select value={postal} onChange={e=>{setPostal(e.target.value);select("");}} className={field}>
          {[...new Set(options.map(q=>q.postal_code))].map(cep=><option key={cep} value={cep}>{postalLabel(cep)}</option>)}
        </select></label>
      <Currency label={`Revenda por ${unit} (R$, opcional)`} name="sale" defaultValue={moneyInput(existing?.sale_unit_minor??null)}/>
      <Currency label="Outros custos da linha (R$, opcional)" name="other" defaultValue={moneyInput(existing?.other_minor??null)} placeholder="0 se não houver outros custos"/>
    </div>
    <p className="text-sm text-muted">Ordenado pelo total da mercadoria, respeitando embalagens inteiras e mínimo por item. Frete e mínimo por fornecedor são conferidos na lista.</p>
    <fieldset className="space-y-2">
      <legend className="text-sm font-extrabold">Escolha a cotação</legend>
      {compare.map(q=><label key={q.id} className="flex cursor-pointer gap-3 rounded-xl border border-line bg-paper p-3 text-sm">
        <input name="option" type="radio" value={q.id} disabled={!q.cost} checked={selected===q.id} onChange={()=>select(q.id)} required/>
        <span><strong>{q.supplier}</strong> · cód. {q.supplier_sku}
          <span className="mt-1 block">{money(q.price_minor)} / embalagem de {quantity(q.pack_milli)} {unit}{q.cost? ` · ${q.cost.packs} embalagem(ns): ${money(q.cost.subtotal)} para ${quantity(q.cost.received)} ${unit}`:""}</span>
        </span>
      </label>)}
    </fieldset>
    {(!valid || !compare.some(q=>q.cost)) && <p className="text-sm font-bold text-terra">Informe uma quantidade válida para comparar.</p>}
  </ActionForm>;
}

export function RemoveItem({id}: {id:string}) {
  return <ActionForm action={removeListItem} submit="Remover da lista"><input type="hidden" name="product_id" value={id}/></ActionForm>;
}
export function FreightForm({supplier,postal,value}:{supplier:string;postal:string;value:number|null}) {
  return <ActionForm action={saveFreight} submit="Atualizar frete">
    <input type="hidden" name="supplier_org_id" value={supplier}/>
    <input type="hidden" name="postal_code" value={postal}/>
    <Currency name="freight" label="Frete total deste grupo (R$)" defaultValue={moneyInput(value)} placeholder="0 só se frete grátis confirmado"/>
    <p className="text-sm text-muted">Deixe vazio para voltar a “a confirmar”. Ajuste o valor se mudar o volume do grupo.</p>
  </ActionForm>;
}
