import test from "node:test";
import assert from "node:assert/strict";
import {fixed, lineCost, margin, quoteState, saleValue, validDay} from "../lib/marketplace/procurement.ts";
test("decimal brasileiro sem confundir centavos com reais", () => {
  assert.equal(fixed("47,10",2,100_000_000),4710);
  assert.equal(fixed("0",2,100_000_000),0);
  assert.equal(fixed("2,375",3,1_000_000),2375);
  for (const raw of ["", "1.000,50", "-1", "5,123", "1e3", "1000001"]) assert.equal(fixed(raw,2,100_000_000),null);
});
test("embalagens inteiras e mínimo de compra entram na comparação", () => {
  const a={pack_milli:24000,price_minor:1000,min_packs:2};
  const b={pack_milli:48000,price_minor:1700,min_packs:1};
  assert.deepEqual(lineCost(1000,a),{packs:2,received:48000,subtotal:2000});
  assert.deepEqual(lineCost(49000,a),{packs:3,received:72000,subtotal:3000});
  assert.equal(lineCost(49000,b)?.subtotal,3400);
  assert.equal(lineCost(48000,b)?.subtotal,1700);
  assert.equal(lineCost(1_000_000_000,{pack_milli:1,price_minor:100,min_packs:1}),null);
  assert.equal(lineCost(1_000_000,{pack_milli:1,price_minor:100_000_000,min_packs:1}),null);
});
test("validade inclusiva, sem adivinhar preço atual", () => {
  const base={withdrawn:false,quoted_on:"2026-12-10"};
  assert.equal(quoteState({...base,valid_until:"2026-12-10"},"2026-12-10"),"Vigente");
  assert.equal(quoteState({...base,valid_until:"2026-12-10"},"2026-12-11"),"Vencida");
  assert.equal(quoteState({...base,valid_until:null},"2026-12-10"),"Validade não informada");
  assert.equal(quoteState({...base,valid_until:null,withdrawn:true},"2026-12-10"),"Arquivada");
  assert.equal(validDay("2026-02-31"),false);
  assert.equal(validDay("2028-02-29"),true);
});
test("margem sobre receita após frete e outros custos, não markup", () => {
  assert.equal(saleValue(500,299),150);
  assert.equal(saleValue(1_000_000_000,100_000_000),null);
  assert.deepEqual(margin(3000,1700,500,200),{result:600,percent:20});
  assert.deepEqual(margin(1000,1100,0,0),{result:-100,percent:-10});
  assert.equal(margin(0,1700,500,200),null);
});
