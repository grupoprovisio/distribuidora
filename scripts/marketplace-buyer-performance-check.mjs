import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { previewBasketLine } from "../lib/marketplace/basket-price-preview.ts";
const file=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const row={
  offerId:"a",productName:"Produto",supplier:"Fornecedor",sku:"SKU",pack:"1 kg",
  imageUrl:null,quantity:10,minQuantity:2,available:25,
  basePriceMinor:1200,unitPriceMinor:1000,subtotalMinor:10000,
  tiers:[{minQuantity:5,unitPriceMinor:1100},{minQuantity:10,unitPriceMinor:1000}],
  valid:true,reason:null,
};
test("quantity changes project price tiers, including decreasing below a tier",()=>{
  for(const [qty,unit] of [[2,1200],[5,1100],[9,1100],[10,1000],[11,1000]]){
    const preview=previewBasketLine(row,qty);
    assert.equal(preview?.estimated,true);
    assert.equal(preview?.unitPriceMinor,unit);
    assert.equal(preview?.subtotalMinor,qty*unit);
    assert.equal(preview?.quantity,qty);
  }
  assert.equal(row.quantity,10);
  assert.equal(row.subtotalMinor,10000);
});
test("unavailable, unsafe or unverified quantities never yield an estimate",()=>{
  for(const qty of [0,1,26,2.5,NaN,Infinity,100001]){
    assert.equal(previewBasketLine(row,qty),null);
  }
  assert.equal(previewBasketLine({...row,valid:false},10),null);
  assert.equal(previewBasketLine({...row,basePriceMinor:undefined},4),null);
  assert.equal(previewBasketLine({...row,basePriceMinor:Number.MAX_SAFE_INTEGER},4),null);
});
test("auth is request-local and private product signing is batched",()=>{
  const access=file("lib/marketplace/session.ts");
  assert.match(access,/getMarketplaceAccess = cache\(async function/);
  assert.match(access,/client\.auth\.getUser\(\)/);
  assert.match(access,/profile\?\.status !== "active"/);
  assert.match(access,/member\.status === "active"/);
  assert.match(access,/approvedOrgs\.has/);
  assert.match(access,/activeCaps\.has/);
  for(const path of ["lib/marketplace/basket-validation.ts","lib/marketplace/buyer-catalog.ts"]){
    const source=file(path);
    assert.equal((source.match(/\.createSignedUrls\(/g)??[]).length,1);
    assert.doesNotMatch(source,/\.createSignedUrl\(/);
    assert.match(source,/15\*60/);
  }
});
test("latest server validation, not an estimate, controls transactions",()=>{
  const cart=file("components/buyer-basket-checkout.tsx");
  assert.match(cart,/scope=JSON\.stringify\(\[userId,buyerOrgId,region\]\)/);
  assert.match(cart,/validationKey=JSON\.stringify\(\[scope,serialized,refresh\]\)/);
  assert.match(cart,/snapshot\?\.key===validationKey\?snapshot\.value:null/);
  assert.match(cart,/snapshot\?\.scope===scope/);
  assert.match(cart,/window\.setTimeout\(run,140\)/);
  assert.match(cart,/controller\.abort\(\)/);
  assert.match(cart,/loading\|\|!validation\?\.ready/);
  assert.match(cart,/Os valores exibidos são estimativas/);
  assert.match(cart,/body:JSON\.stringify\(\{action:"validate",buyerOrgId,region,lines:selected\}\)/);
  assert.match(file("app/api/marketplace/baskets/route.ts"),/validateBuyerBasket\(db,access,body\.buyerOrgId,body\.region,body\.lines\)/);
});
test("paid orders poll only when visible, cancel on exit and load related data in parallel",()=>{
  const page=file("components/buyer-payment-orders.tsx");
  const api=file("app/api/marketplace/payment-orders/route.ts");
  assert.match(page,/if\(pending\.current\)return/);
  assert.match(page,/document\.visibilityState==="visible"/);
  assert.match(page,/pending\.current\?\.abort\(\)/);
  assert.match(api,/\[baskets,fiscal\]=await Promise\.all/);
  assert.match(api,/\.in\("buyer_org_id",access\.organizationIds\.comprador\)/);
});
