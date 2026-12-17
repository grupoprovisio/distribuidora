import type { ValidatedBasketLine } from "./basket-validation";

export type PreviewBasketLine=ValidatedBasketLine & {estimated:true};

/** Display-only projection of a recent server-verified line in this mounted basket.
 * It cannot authorize payment or replace the next server validation.
 */
export function previewBasketLine(
  verified:ValidatedBasketLine,quantity:number
):PreviewBasketLine|null{
  if(!verified.valid||!Number.isSafeInteger(quantity)||quantity<verified.minQuantity||
    quantity>verified.available||quantity>100000)return null;
  let unit=verified.basePriceMinor;
  // An unchanged line can always use the previously checked unit price.
  if(quantity===verified.quantity)unit=verified.unitPriceMinor;
  else {
    if(typeof unit!=="number"||!Number.isSafeInteger(unit)||unit<=0)return null;
    for(const tier of verified.tiers){
      if(tier.minQuantity<=quantity)unit=tier.unitPriceMinor;
    }
  }
  if(typeof unit!=="number"||!Number.isSafeInteger(unit)||unit<=0||
    !Number.isSafeInteger(unit*quantity))return null;
  return {...verified,quantity,unitPriceMinor:unit,subtotalMinor:unit*quantity,estimated:true};
}
