"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, ChevronDown, Circle, FileText, PackageCheck, RefreshCw, ShieldCheck, Truck } from "lucide-react";

type Fiscal={status:string;access_key?:string|null;issued_at?:string|null;rejection_message?:string|null};
type Item={id:string;created_at:string;status:string;fulfillment_status:string;amount_total_minor:number;basket:{region_code:string;fulfillment_method:"delivery"|"pickup";freight_minor?:number|null}|null;fiscal?:Fiscal|null};
const delivery=["paid","processing","invoice_issued","ready_for_delivery","out_for_delivery","delivered"];
const pickup=["paid","processing","invoice_issued","ready_for_pickup","picked_up"];
const labels:Record<string,string>={paid:"Pagamento confirmado",processing:"Pedido em preparação",invoice_issued:"Nota fiscal autorizada",ready_for_delivery:"Pronto para envio",out_for_delivery:"Saiu para entrega",delivered:"Entregue",ready_for_pickup:"Pronto para retirada",picked_up:"Retirado",cancelled:"Cancelado"};
const money=(minor:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(minor||0)/100);
const date=(value:string)=>new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short"}).format(new Date(value));

export function BuyerPaymentOrders({fiscalOnly=false}:{fiscalOnly?:boolean}){
  const [items,setItems]=useState<Item[]>([]); const [loading,setLoading]=useState(true); const [error,setError]=useState(false); const [expanded,setExpanded]=useState<Record<string,boolean>>({});
  const pending=useRef<AbortController|null>(null);
  const load=useCallback(async()=>{
    // Manual refresh and polling share a single in-flight request.
    if(pending.current)return;
    const controller=new AbortController();
    pending.current=controller;
    try{
      const response=await fetch("/api/marketplace/payment-orders",{
        credentials:"same-origin",cache:"no-store",signal:controller.signal
      });
      const data=await response.json();
      if(!response.ok||!data.ok)throw new Error();
      if(!controller.signal.aborted){setItems(data.items??[]);setError(false);}
    }catch{
      if(!controller.signal.aborted)setError(true);
    }finally{
      if(pending.current===controller){pending.current=null;setLoading(false);}
    }
  },[]);
  useEffect(()=>{
    // Defer initial I/O to a browser task; avoid synchronous render cascades.
    const initial=window.setTimeout(()=>void load(),0);
    const refreshVisible=()=>{if(document.visibilityState==="visible")void load();};
    const timer=window.setInterval(refreshVisible,20000);
    document.addEventListener("visibilitychange",refreshVisible);
    return ()=>{
      window.clearTimeout(initial);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange",refreshVisible);
      pending.current?.abort();pending.current=null;
    };
  },[load]);
  const shown=fiscalOnly?items.filter(item=>item.fiscal||item.status==="paid"):items;
  return <section className="mb-8 rounded-[2rem] border border-line bg-paper p-5 shadow-card sm:p-8">
    <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-3"><PackageCheck className="text-forest" aria-hidden/><div><h2 className="text-xl font-black text-forest-deep">{fiscalOnly?"Notas fiscais":"Pedidos pagos"}</h2><p className="text-sm text-muted">{fiscalOnly?"A NF-e só é válida após autorização da SEFAZ.":"Acompanhe preparação, faturamento e entrega ou retirada."}</p></div></div><button onClick={()=>void load()} className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-xs font-bold text-forest ring-1 ring-line" type="button"><RefreshCw size={14} aria-hidden/> Atualizar</button></div>
    {loading?<div className="mt-6 space-y-3" aria-label="Carregando pedidos"><div className="h-20 animate-pulse rounded-2xl bg-canvas"/><div className="h-20 animate-pulse rounded-2xl bg-canvas"/></div>:error?<div role="alert" className="mt-5 rounded-2xl border border-line bg-canvas p-5 text-sm font-semibold text-wine">Não foi possível carregar seus pedidos. <button onClick={()=>void load()} className="underline" type="button">Tentar novamente</button></div>:!shown.length?<p className="mt-5 rounded-2xl bg-canvas p-5 text-sm text-muted">{fiscalOnly?"Nenhuma nota fiscal disponível ainda.":"Nenhum pagamento confirmado ainda."}</p>:<div className="mt-6 space-y-3">{shown.map(item=>{const method=item.basket?.fulfillment_method??"delivery";const steps=method==="pickup"?pickup:delivery;const current=item.fulfillment_status;const currentIndex=steps.indexOf(current);const fiscal=item.fiscal;const isOpen=!!expanded[item.id];return <article key={item.id} className="rounded-2xl border border-line bg-canvas p-4 sm:p-5"><button type="button" aria-expanded={isOpen} onClick={()=>setExpanded(value=>({...value,[item.id]:!isOpen}))} className="flex w-full items-center justify-between gap-3 text-left"><span className="min-w-0"><span className="block text-xs font-black uppercase tracking-[.14em] text-terra">Pedido #{item.id.slice(0,8).toUpperCase()}</span><span className="mt-1 block truncate text-xs text-muted">{date(item.created_at)} · {method==="pickup"?"Retirada no local":"Entrega"} · {item.basket?.region_code??"BR-SP"}</span><span className="mt-2 block text-base font-black text-forest-deep">{labels[current]??current} · {money(item.amount_total_minor)}</span></span><span className="flex shrink-0 items-center gap-2 rounded-full bg-lime-soft px-3 py-2 text-xs font-black text-forest"><span className="hidden sm:inline">{isOpen?"Recolher":"Ver detalhes"}</span><ChevronDown size={16} className={isOpen?"rotate-180 transition-transform":"transition-transform"} aria-hidden/></span></button>{isOpen&&<div className="mt-4 border-t border-line pt-4"><div className="grid gap-2 rounded-xl border border-line bg-paper p-3 text-xs text-muted sm:grid-cols-3"><span>Subtotal: {money(Math.max(0,(item.amount_total_minor??0)-(item.basket?.freight_minor??0)))}</span><span>Frete: {item.basket?.freight_minor?money(item.basket.freight_minor):"Grátis"}</span><span>Pagamento: confirmado</span></div><div className="mt-4 flex items-center gap-2 text-xs font-semibold text-forest"><ShieldCheck size={15} aria-hidden/> Pagamento protegido pela Stripe · comissão da plataforma não é imposto do comprador</div>{(fiscalOnly||fiscal)&&<div className="mt-4 rounded-xl border border-line bg-paper p-4"><div className="flex items-center gap-2 text-sm font-black text-forest-deep"><FileText size={16} aria-hidden/> {fiscal?.status==="authorized"?"Nota fiscal autorizada":fiscal?.status==="rejected"?"Nota fiscal rejeitada":"Nota fiscal em emissão"}</div><p className="mt-2 text-xs text-muted">{fiscal?.status==="authorized"?"A nota foi autorizada pela SEFAZ.":fiscal?.rejection_message??"A documentação fiscal será disponibilizada após conferência e autorização."}</p><div className="mt-3 flex flex-wrap gap-2"><button disabled className="rounded-full border border-line px-3 py-2 text-xs font-bold text-muted">XML após autorização</button><button disabled className="rounded-full border border-line px-3 py-2 text-xs font-bold text-muted">DANFE após autorização</button></div></div>}<ol className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{steps.map((step,index)=>{const done=current!=="cancelled"&&index<=currentIndex;return <li key={step} className="flex items-start gap-2 text-xs"><span className={"mt-0.5 grid size-5 shrink-0 place-items-center rounded-full "+(done?"bg-forest text-white":"border border-line text-muted")}>{done?<CheckCircle2 size={14} aria-hidden/>:<Circle size={12} aria-hidden/>}</span><span className={done?"font-bold text-forest-deep":"text-muted"}>{labels[step]}</span></li>})}</ol><p className="mt-4 flex items-center gap-2 text-xs text-muted">{method==="pickup"?<PackageCheck size={15} aria-hidden/>:<Truck size={15} aria-hidden/>}{method==="pickup"?"Retirada grátis · local informado no checkout":"Endereço e prazo serão atualizados pela equipe Provisio"}</p></div>}</article>})}</div>}
  </section>;
}
