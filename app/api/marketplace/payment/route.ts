import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMarketplaceAccess } from "@/lib/marketplace/session";
import { isSameOriginRequest } from "@/lib/marketplace/request-origin";
import { transactionAccessMode } from "@/lib/marketplace/qa-transaction-gate";
import { validateBasketInput, validateBuyerBasket } from "@/lib/marketplace/basket-validation";

export const dynamic="force-dynamic";
const siteUrl=(process.env.NEXT_PUBLIC_SITE_URL??"https://grupoprovisio.com").replace(/\/+$/,"");
type Body={buyerOrgId?:unknown;region?:unknown;method?:unknown;requestKey?:unknown;lines?:unknown;expectedTotalMinor?:unknown};

export async function POST(request:Request){
  if(!isSameOriginRequest(request))return NextResponse.json({ok:false,reason:"invalid_origin"},{status:403});
  const access=await getMarketplaceAccess();
  if(!access||!access.allowed.includes("comprador"))
    return NextResponse.json({ok:false,reason:"buyer_not_authorized"},{status:403});
  const body=await request.json().catch(()=>null) as Body|null;
  if(!body||typeof body.buyerOrgId!=="string"||typeof body.region!=="string"
    ||!/^BR-[A-Z]{2}$/.test(body.region)||!validateBasketInput(body.lines)
    ||(body.method!=="delivery"&&body.method!=="pickup")
    ||typeof body.expectedTotalMinor!=="number"||!Number.isSafeInteger(body.expectedTotalMinor)||body.expectedTotalMinor<=0
    ||typeof body.requestKey!=="string"
    ||!/^[0-9a-f-]{36}$/i.test(body.requestKey)
    ||!access.organizationIds.comprador.includes(body.buyerOrgId))
    return NextResponse.json({ok:false,reason:"invalid_payment_basket"},{status:400});
  if(transactionAccessMode(access)==="disabled")
    return NextResponse.json({ok:false,reason:"checkout_not_enabled"},{status:503});
  const secret=process.env.STRIPE_SECRET_KEY;
  if(!secret||process.env.STRIPE_CHECKOUT_ENABLED!=="true")
    return NextResponse.json({ok:false,reason:"checkout_not_configured"},{status:503});
  // The delivery total does not yet have an authoritative Stripe counterpart.
  if(body.method==="delivery")
    return NextResponse.json({ok:false,reason:"delivery_checkout_pending_freight_verification"},{status:503});
  const db=await createClient();
  const verified=await validateBuyerBasket(db,access,body.buyerOrgId,body.region,body.lines);
  if(!verified.ok||!verified.ready||!Number.isSafeInteger(verified.totalMinor)
    ||verified.totalMinor!==body.expectedTotalMinor)
    return NextResponse.json({ok:false,reason:"basket_changed"},{status:409});
  const pickup=await db.from("provisio_shipping_origin")
    .select("pickup_enabled").eq("id",1).eq("active",true).maybeSingle();
  if(pickup.error||!pickup.data?.pickup_enabled)
    return NextResponse.json({ok:false,reason:"pickup_unavailable"},{status:503});
  const basket=await db.rpc("marketplace_create_payment_basket",{
    p_buyer:body.buyerOrgId,p_region:body.region,p_method:body.method,
    p_lines:body.lines,p_key:body.requestKey,
  });
  if(basket.error||typeof basket.data!=="string")
    return NextResponse.json({ok:false,reason:"basket_unavailable"},{status:422});
  const params=new URLSearchParams();
  params.set("mode","payment");
  // Payment methods are managed dynamically by the Stripe Dashboard. This
  // allows Pix, cards and other eligible methods without using the deprecated
  // payment_method_types parameter.
  params.set("client_reference_id",basket.data);
  verified.lines.forEach((line,index)=>{
    const item=`line_items[${index}]`;
    params.set(`${item}[price_data][currency]`,"brl");
    params.set(`${item}[price_data][product_data][name]`,line.productName.slice(0,120));
    params.set(`${item}[price_data][unit_amount]`,String(line.unitPriceMinor));
    params.set(`${item}[quantity]`,String(line.quantity));
  });
  params.set("success_url",siteUrl+"/checkout/sucesso?session_id={CHECKOUT_SESSION_ID}");
  params.set("cancel_url",siteUrl+"/checkout/cancelado");
  params.set("metadata[basket_id]",basket.data);
  params.set("metadata[buyer_org_id]",body.buyerOrgId);
  params.set("metadata[created_by]",access.userId);
  params.set("metadata[region]",body.region);
  params.set("metadata[checkout_flow]","buyer_basket_v2");
  try{
    const response=await fetch("https://api.stripe.com/v1/checkout/sessions",{
      method:"POST",headers:{Authorization:"Bearer "+secret,"Content-Type":"application/x-www-form-urlencoded",
        "Idempotency-Key":"provisio-checkout-"+basket.data},
      body:params,cache:"no-store",signal:AbortSignal.timeout(10000),
    });
    const session=await response.json() as {url?:unknown;amount_total?:unknown;currency?:unknown}|null;
    if(!response.ok || typeof session?.url!=="string" || !session.url.startsWith("https://")
      ||session.currency!=="brl" || session.amount_total!==verified.totalMinor){
      return NextResponse.json({ok:false,reason:"stripe_error"},{status:502});
    }
    return NextResponse.json({ok:true,url:session.url,basketId:basket.data});
  }catch{
    return NextResponse.json({ok:false,reason:"stripe_error"},{status:502});
  }
}
