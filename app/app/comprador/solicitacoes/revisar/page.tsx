import type { Metadata } from "next";
import { AppHeader } from "@/components/app-header";
import { BuyerBasketCheckout } from "@/components/buyer-basket-checkout";
import { SiteFooter } from "@/components/site-footer";
import { requireMarketplacePortal } from "@/lib/marketplace/session";
import { myMarketplaceOrganizations } from "@/lib/marketplace/my-organizations";
import { transactionAccessMode } from "@/lib/marketplace/qa-transaction-gate";
import { WRAP } from "@/lib/ui";

export const metadata:Metadata={title:"Revisar solicitação de cotação · Provisio",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";

export default async function BuyerQuoteReviewPage({searchParams}:{
  searchParams:Promise<{regiao?:string|string[];recebimento?:string|string[]}>
}){
  const params=await searchParams;
  const access=await requireMarketplacePortal("comprador");
  const enabled=transactionAccessMode(access)==="qa";
  const summary=enabled?await myMarketplaceOrganizations("comprador",access):null;
  const orgId=summary?.organizations[0]?.id;
  const raw=typeof params.regiao==="string"?params.regiao.trim().toUpperCase():"BR-SP";
  const region=/^BR-[A-Z]{2}$/.test(raw)?raw:/^[A-Z]{2}$/.test(raw)?"BR-"+raw:"BR-SP";
  const back="/app/comprador/cesta?regiao="+encodeURIComponent(region);
  return <div className="min-h-dvh bg-canvas">
    <AppHeader theme="forest" title="Revisar solicitação" backHref={back} showListButton={false}/>
    <main className={WRAP+" animate-page-in py-8 sm:py-12"}>
      <h1 className="mb-2 text-3xl font-black text-forest-deep sm:text-4xl">Revisar solicitação de cotação</h1>
      <p className="mb-6 text-sm text-muted">Confira os itens e a forma de recebimento antes de solicitar. Não há cobrança nesta etapa.</p>
      {enabled&&orgId&&!summary?.error?
        <BuyerBasketCheckout userId={access.userId} buyerOrgId={orgId} region={region} mode="quote"
          initialMethod={params.recebimento==="retirada"?"pickup":"delivery"}/>:
        <p role="status" className="rounded-2xl bg-paper p-5 text-sm text-muted">
          A revisão sem cobrança não está disponível para esta conta.
        </p>}
    </main>
    <SiteFooter/>
  </div>;
}
