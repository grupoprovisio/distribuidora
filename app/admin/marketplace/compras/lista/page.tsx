import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { groupKey, lineCost, margin, money, postalLabel, PURCHASES, quantity, quoteState, saleValue, todaySP } from "@/lib/marketplace/procurement";
import type { ProcurementListItem, ProcurementProduct, ProcurementQuote } from "@/lib/supabase/procurement.types";
import { FreightForm, RemoveItem } from "../forms";
import { basketKey, MAX_LIST } from "../list-data";
import { card, link, privateMeta, PurchasesPanel, quietLink, title, Unavailable } from "../panel";

export const metadata: Metadata = {title:"Lista de compras interna · Provisio",...privateMeta};
type Line = {row:ProcurementListItem; quote:ProcurementQuote; product:Pick<ProcurementProduct,"id"|"name"|"base_unit">};
type Group = {supplier:string;postal:string;lines:Line[]};

export default async function PurchaseListPage() {
  const db=await createClient();
  const items=await db.from("procurement_list_items").select("*").order("updated_at",{ascending:false}).limit(MAX_LIST+1);
  const panel=(children:React.ReactNode)=><PurchasesPanel heading="Lista de compras" description="Rascunho compartilhado da administração. Planeje a compra por fornecedor e destino. Nada é pedido, pago ou enviado.">{children}</PurchasesPanel>;
  if (items.error||items.data.length>MAX_LIST) return panel(<Unavailable/>);
  if (!items.data.length) return panel(<section className={card+" space-y-3"}>
    <h2 className={title}>Sua lista está vazia</h2>
    <p className="text-sm text-muted">Abra um produto, escolha uma cotação vigente e informe a quantidade para incluí-lo aqui.</p>
    <Link href={PURCHASES} className={link}>Ver catálogo interno</Link>
  </section>);
  const [products,quotes] = await Promise.all([
    db.from("procurement_products").select("id,name,base_unit").in("id",items.data.map(x=>x.product_id)),
    db.from("procurement_quotes").select("*").in("id",items.data.map(x=>x.quote_id)),
  ]);
  if (products.error||quotes.error) return panel(<Unavailable/>);
  const suppliers=[...new Set(quotes.data.map(x=>x.supplier_org_id))];
  if (!suppliers.length) return panel(<Unavailable/>);
  const [orgs,freightData]=await Promise.all([
    db.from("organizations").select("id,legal_name,trade_name,status,qa_only,is_platform_owned")
      .in("id",suppliers).eq("kind","SUPPLIER"),
    db.from("procurement_list_freight").select("supplier_org_id,postal_code,freight_minor,basket_key")
      .in("supplier_org_id",suppliers).limit(1000),
  ]);
  if (orgs.error||freightData.error) return panel(<Unavailable/>);
  const freights=new Map(freightData.data.map(x=>[groupKey(x.supplier_org_id,x.postal_code),x]));
  const names=new Map(orgs.data.map(x=>[x.id,x]));
  const byProduct=new Map(products.data.map(x=>[x.id,x]));
  const byQuote=new Map(quotes.data.map(x=>[x.id,x]));
  const groups=new Map<string,Group>();
  const missing:ProcurementListItem[]=[];
  for (const row of items.data) {
    const product=byProduct.get(row.product_id), quote=byQuote.get(row.quote_id);
    if (!product||!quote) {missing.push(row);continue;}
    const key = groupKey(quote.supplier_org_id,quote.postal_code);
    const group=groups.get(key)??{supplier:quote.supplier_org_id,postal:quote.postal_code,lines:[]};
    group.lines.push({row,product,quote});
    groups.set(key,group);
  }
  const today=todaySP();
  let total=0;
  let allChecked=missing.length===0;
  const cards=[...groups.entries()].map(([key,group])=>{
    const supplier=names.get(group.supplier);
    const freightRecord=freights.get(key);
    const freight=freightRecord?.basket_key===basketKey(group.lines.map(line=>line.row))?freightRecord.freight_minor:null;
    const supplierOk=!!supplier&&!supplier.qa_only&&!supplier.is_platform_owned&&["pending","approved"].includes(supplier.status);
    const lines=group.lines.map(line=>({...line,cost:lineCost(line.row.needed_milli,line.quote),state:quoteState(line.quote,today)}));
    const subtotal=lines.reduce((acc,line)=>acc+(line.cost?.subtotal??0),0);
    const minima=lines.map(line=>line.quote.min_order_minor);
    const minimum=Math.max(0,...minima.map(x=>x??0));
    const minimumUnknown=minima.some(x=>x===null);
    const minConflict=new Set(minima.filter(x=>x!==null)).size>1;
    const orderOK=!minimumUnknown&&!minConflict&&subtotal>=minimum;
    const allCurrent=supplierOk&&lines.every(line=>line.state==="Vigente"&&line.cost);
    const groupReady=allCurrent&&orderOK&&freight!==null;
    if (groupReady) total+=subtotal+freight; else allChecked=false;
    const saleAmounts=lines.map(line=>line.row.sale_unit_minor===null?null:saleValue(line.row.needed_milli,line.row.sale_unit_minor));
    const haveSaleData=saleAmounts.every(value=>value!==null)&&lines.every(line=>line.row.other_minor!==null);
    const sales=saleAmounts.reduce<number>((sum,value)=>sum+(value??0),0);
    const other=lines.reduce((acc,line)=>acc+(line.row.other_minor??0),0);
    const contribution=groupReady&&haveSaleData?margin(sales,subtotal,freight,other):null;
    return <section key={key} className={card+" space-y-4"}>
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className={title}>{supplier?.trade_name||supplier?.legal_name||"Fornecedor não disponível"}</h2>
        <span className="rounded-full bg-sand px-3 py-1 text-sm font-bold">Entrega: {postalLabel(group.postal)}</span>
      </div>
      <ul className="space-y-3">{lines.map(line=><li key={line.product.id} className="grid min-w-0 gap-2 rounded-xl border border-line p-3 text-sm md:grid-cols-[1fr_auto]">
        <div className="min-w-0 break-words">
          <strong>{line.product.name}</strong> · cód. {line.quote.supplier_sku}
          {line.cost&&<p>Precisa de {quantity(line.row.needed_milli)} {line.product.base_unit}; compra {line.cost.packs} embalagem(ns)
          ({quantity(line.cost.received)} {line.product.base_unit}) por <strong>{money(line.cost.subtotal)}</strong>.</p>}
          <p>Prazo: {line.quote.lead_days===null?"a confirmar":line.quote.lead_days+" dia(s) úteis"}</p>
          {line.state!=="Vigente"&&<p className="font-bold text-red-900">{line.state}. Troque ou confirme a cotação antes de comprar.</p>}
          <Link className={quietLink+" print:hidden"} href={PURCHASES+"?produto="+line.product.id+"#produto"}>Rever quantidade ou trocar fornecedor</Link>
        </div>
        <div className="print:hidden"><RemoveItem id={line.product.id}/></div>
      </li>)}</ul>
      <dl className="grid gap-2 rounded-xl bg-sand/50 p-4 text-sm sm:grid-cols-2">
        <div><dt>Subtotal de mercadorias</dt><dd className="font-bold">{money(subtotal)}</dd></div>
        <div><dt>Frete deste grupo</dt><dd className="font-bold">{freight===null?"A confirmar":money(freight)}</dd></div>
        <div><dt>Mínimo total</dt><dd className="font-bold">{minimumUnknown?"A confirmar":money(minimum)}{minConflict?" · valores divergentes":""}</dd></div>
        <div><dt>Total estimado</dt><dd className="font-bold">{groupReady?money(subtotal+freight):"Pendência de confirmação"}</dd></div>
        {!supplierOk&&<div className="font-bold text-red-900">Fornecedor indisponível. Revise o grupo.</div>}
        {!minimumUnknown&&subtotal<minimum&&<div className="font-bold text-red-900">Faltam {money(minimum-subtotal)} para atingir o mínimo.</div>}
        {contribution&&<div className="sm:col-span-2"><dt>Margem estimada de revenda</dt>
          <dd className="font-bold">{money(contribution.result)} ({contribution.percent.toLocaleString("pt-BR",{maximumFractionDigits:1})}%)</dd>
          <dd className="mt-1 text-muted">Receita {money(sales)} sobre as quantidades necessárias, menos embalagens compradas, frete e outros custos informados. Não é lucro líquido.</dd></div>}
        {!contribution&&<div className="sm:col-span-2 text-muted">Para calcular margem, confirme as condições do grupo e preencha o preço de revenda e os outros custos de todas as linhas (0 se não houver).</div>}
      </dl>
      {freightRecord&&freight===null&&<p className="text-sm font-bold text-terra">A composição da compra mudou. Confirme o frete de novo.</p>}
      {supplierOk&&<div className="max-w-md print:hidden"><FreightForm key={key} supplier={group.supplier} postal={group.postal} value={freight}/></div>}
    </section>;
  });
  return panel(<>
    <section className={card+" space-y-2"}>
      <h2 className={title}>{items.data.length} item(ns) em {groups.size} grupo(s) de compra</h2>
      <p className="font-bold">{allChecked?`Total estimado da lista: ${money(total)}`:"Ainda falta confirmar condições para fechar o total da lista."}</p>
      <p className="text-sm text-muted">É possível escolher outro fornecedor no item e voltar aqui para comparar o total com o novo frete.</p>
    </section>
    <section aria-labelledby="confirmacao-cotacao" className={card+" space-y-2"}>
      <h2 id="confirmacao-cotacao" className={title}>Antes de enviar a cotação</h2>
      <p className="text-sm text-muted">O total desta lista é uma estimativa interna. Ele não confirma que a cotação está pronta para o cliente.</p>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        <li><strong>Preço:</strong> confirme o valor, o mínimo da compra e até quando o preço vale.</li>
        <li><strong>Estoque:</strong> confirme a disponibilidade na quantidade e embalagem escolhidas.</li>
        <li><strong>Prazo:</strong> confirme quando o fornecedor consegue entregar.</li>
        <li><strong>Frete:</strong> confirme o valor para os itens, as quantidades e o CEP atuais.</li>
      </ul>
      <p className="text-sm font-bold text-forest-deep">Se o pedido mudar, reconfirme as condições afetadas. Não envie esta lista interna ao cliente.</p>
    </section>
    {missing.map(line=><section key={line.product_id} className={card}><p role="alert">Não foi possível recuperar este item da lista.</p><RemoveItem id={line.product_id}/></section>)}
    {cards}
  </>);
}
