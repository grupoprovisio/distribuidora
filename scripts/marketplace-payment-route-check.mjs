import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';

const buyer='10000000-0000-4000-8000-000000000001';
const seller='10000000-0000-4000-8000-000000000002';
const offerA='10000000-0000-4000-8000-000000000003';
const offerB='10000000-0000-4000-8000-000000000004';
const basket='10000000-0000-4000-8000-000000000005';
const key='10000000-0000-4000-8000-000000000006';
const url='https://checkout-fixture.invalid';
const access={allowed:['comprador'],organizationIds:{comprador:[buyer],admin:[],fornecedor:[]},userId:'fixture-user'};
const source=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const canStrip=p=>source(p).replace(/^import .*;\n/gm,'');
const compile=p=>stripTypeScriptTypes(canStrip(p).replace(/^export /gm,''));
const load=(n,expose)=>new Function(compile('../lib/marketplace/'+n+'.ts')+'\nreturn '+expose+';')();
const {validateBasketInput,validateBuyerBasket}=load('basket-validation','{validateBasketInput,validateBuyerBasket}');
const isSameOriginRequest=load('request-origin','isSameOriginRequest');
const transactionAccessMode=load('qa-transaction-gate','transactionAccessMode');
const code=compile('../app/api/marketplace/payment/route.ts')+'\nreturn POST;';
const select=(records)=>{let filtered=records;const q={select:()=>q,eq:(k,v)=>{filtered=filtered.filter(o=>o[k]===v);return q;},in:(k,v)=>{filtered=filtered.filter(o=>v.includes(o[k]));return q;},limit:()=>q,order:()=>q,maybeSingle:async()=>({data:filtered[0]??null,error:null}),then:f=>Promise.resolve({data:filtered,error:null}).then(f)}; return q;};
function fixture({pickup=true,stock=12,stripeOk=true,enabled=true,transport=null,expected=4800,amount=4800,currency='brl'}={}){
  const base={supplier_org_id:seller};
  const records={
    organizations:[{id:buyer,kind:'BUYER',status:'approved',qa_only:true},{id:seller,kind:'SUPPLIER',status:'approved',qa_only:true,trade_name:'Fornecedor teste'}],
    buyer_delivery_regions:[{buyer_org_id:buyer,region_code:'BR-SP'}],
    offers:[{id:offerA,supplier_product_id:'sku1',base_price_minor:1500,...base},{id:offerB,supplier_product_id:'sku2',base_price_minor:2300,...base}].map(o=>({...o,status:'approved',min_quantity:1,valid_from:'2020-01-01',source_type:'MANUAL_AUTHORIZED'})),
    supplier_products:['sku1','sku2'].map((id,i)=>({id,...base,product_id:'p'+i,status:'approved',pack_quantity:1,pack_unit:'UN'})),
    inventory_positions:['sku1','sku2'].map(id=>({supplier_product_id:id,...base,available_quantity:stock,reserved_quantity:0})),
    offer_regions:[offerA,offerB].map(id=>({offer_id:id,region_code:'BR-SP'})),
    offer_price_tiers:[{offer_id:offerA,min_quantity:2,unit_price_minor:1250}],
    organization_capabilities:[{organization_id:seller,capability:'SUPPLIER',status:'approved'}],
    products:[{id:'p0',name:'Produto QA A',status:'active'},{id:'p1',name:'Produto QA B',status:'active'}],
    product_images:[],
    provisio_shipping_origin:[{id:1,active:true,pickup_enabled:pickup}],
  };
  const calls={rpc:[],stripe:[]};
  const db={from(name){assert.ok(name in records,name);return select(records[name]);},async rpc(...args){calls.rpc.push(args);return {data:basket,error:null};}};
  const stubFetch=async(u,opts)=>{assert.equal(u,'https://api.stripe.com/v1/checkout/sessions');calls.stripe.push(opts);if(transport&&calls.stripe.length===1)return transport(opts);return Response.json(stripeOk?{url:'https://fixture.invalid/checkout',amount_total:amount,currency}:{error:{message:'synthetic decline'}},{status:stripeOk?200:400});};
  const POST=new Function('createClient','getMarketplaceAccess','NextResponse','fetch','process','console','validateBasketInput','validateBuyerBasket','isSameOriginRequest','transactionAccessMode',code)(
    async()=>db,async()=>access,{json:(data,init)=>Response.json(data,init)},stubFetch,
    {env:{MARKETPLACE_TRANSACTIONS_ENABLED:'true',STRIPE_CHECKOUT_ENABLED:String(enabled),STRIPE_SECRET_KEY:'synthetic-credential',NEXT_PUBLIC_SITE_URL:url}},
    {error(){}},validateBasketInput,validateBuyerBasket,isSameOriginRequest,access=>transactionAccessMode(access,{MARKETPLACE_TRANSACTIONS_ENABLED:'true'}),
  );
  const lines=[{offerId:offerA,quantity:2},{offerId:offerB,quantity:1}];
  return {calls,lines,async req(method='pickup'){
    const r=await POST(new Request(url+'/api/marketplace/payment',{method:'POST',headers:{origin:url,'content-type':'application/json'},body:JSON.stringify({buyerOrgId:buyer,region:'BR-SP',method,requestKey:key,lines,expectedTotalMinor:expected})}));
    return [r.status,await r.json()];
  }};
}
test('retirada: duas ofertas, preço por faixa e total BRL de R$ 48,00',async()=>{
 const f=fixture();
 assert.deepEqual(await f.req(),[200,{ok:true,url:'https://fixture.invalid/checkout',basketId:basket}]);
 assert.deepEqual(f.calls.rpc,[['marketplace_create_payment_basket',{p_buyer:buyer,p_region:'BR-SP',p_method:'pickup',p_lines:f.lines,p_key:key}]]);
 const req=f.calls.stripe[0], p=req.body;
 assert.equal(req.headers['Idempotency-Key'],'provisio-checkout-'+basket);
 assert.equal(p.get('client_reference_id'),basket);
 assert.equal(p.get('metadata[basket_id]'),basket);
 assert.equal(p.get('metadata[checkout_flow]'),'buyer_basket_v2');
 assert.equal(p.get('metadata[buyer_org_id]'),buyer);
 assert.equal(p.get('metadata[region]'),'BR-SP');
 assert.equal(p.get('payment_method_types[0]'),null);
 const pairs=[0,1].map(i=>[
  p.get('line_items['+i+'][price_data][currency]'),
  +p.get('line_items['+i+'][price_data][unit_amount]'),
  +p.get('line_items['+i+'][quantity]'),
 ]);
 assert.deepEqual(pairs,[['brl',1250,2],['brl',2300,1]]);
 assert.equal(pairs.reduce((s,[,a,q])=>s+a*q,0),4800);
 assert.equal(p.get('line_items[2][quantity]'),null);
 assert.equal(p.get('line_items[0][price]'),null);
 assert.equal(p.get('allow_promotion_codes'),null);
});
for(const [name,options,method,status,reason] of [
 ['entrega fica bloqueada antes do cesto e do Stripe',{},'delivery',503,'delivery_checkout_pending_freight_verification'],
 ['retirada desabilitada não gera cobrança',{pickup:false},'pickup',503,'pickup_unavailable'],
 ['estoque insuficiente não gera cobrança',{stock:1},'pickup',409,'basket_changed'],
 ['pagamento desabilitado não gera cobrança',{enabled:false},'pickup',503,'checkout_not_configured'],
]){
 test(name,async()=>{const f=fixture(options);assert.deepEqual(await f.req(method),[status,{ok:false,reason}]);assert.deepEqual(f.calls,{rpc:[],stripe:[]});});
}
test('retorno de erro Stripe traduzido sem confirmação de pagamento',async()=>{
 const f=fixture({stripeOk:false});assert.deepEqual(await f.req(),[502,{ok:false,reason:'stripe_error'}]);
 assert.equal(f.calls.rpc.length,1);assert.equal(f.calls.stripe.length,1);
});
test('reenvio da mesma cesta preserva chave e valores para idempotência do provedor',async()=>{
 const f=fixture();await f.req(); await f.req();
 const [a,b]=f.calls.stripe;assert.equal(a.headers['Idempotency-Key'],b.headers['Idempotency-Key']);
 assert.equal(String(a.body),String(b.body));
});

for (const [name,transport] of [
  ['falha de rede',()=>{throw new TypeError('synthetic unreachable');}],
  ['tempo limite',()=>{throw new DOMException('synthetic timeout','TimeoutError');}],
  ['resposta não JSON',()=>new Response('<html>bad gateway</html>',{status:200})],
  ['resposta nula',()=>Response.json(null)],
]) {
  test(name+': retorna erro controlado e permite repetir a mesma cesta',async()=>{
    const f=fixture({transport});
    assert.deepEqual(await f.req(),[502,{ok:false,reason:'stripe_error'}]);
    assert.deepEqual(await f.req(),[200,{ok:true,url:'https://fixture.invalid/checkout',basketId:basket}]);
    const [a,b]=f.calls.stripe;
    assert.ok(a.signal instanceof AbortSignal);
    assert.equal(a.headers['Idempotency-Key'],b.headers['Idempotency-Key']);
    assert.equal(String(a.body),String(b.body));
  });
}

test("preço da cesta mudou: rejeita antes de criar pedido ou sessão",async()=>{
 const f=fixture({expected:4620});
 assert.deepEqual(await f.req(),[409,{ok:false,reason:"basket_changed"}]);
 assert.deepEqual(f.calls,{rpc:[],stripe:[]});
});
for (const [name,overrides] of [
 ["valor divergente",{amount:4620}], ["moeda divergente",{currency:"usd"}],
]) {
 test("Stripe: "+name+" não retorna link de pagamento ao comprador",async()=>{
  const f=fixture(overrides);
  assert.deepEqual(await f.req(),[502,{ok:false,reason:"stripe_error"}]);
  assert.equal(f.calls.stripe.length,1);
 });
}
