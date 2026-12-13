"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";

export type BasketItem={
  offerId:string;quantity:number;productName?:string;supplier?:string;pack?:string
};
export type BasketDisplay={productName:string;supplier:string;pack:string};
const display=(v:unknown,max:number)=>typeof v==="string"?
 v.trim().slice(0,max):undefined;
const EVENT="provisio:basket-changed";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const parse=(value:string):BasketItem[]=>{
  try{
    const data:unknown=JSON.parse(value);
    if(!Array.isArray(data))return [];
    const seen=new Set<string>();
    const rows:BasketItem[]=[];
    for(const item of data){
      if(!item||typeof item!=="object")continue;
      const {offerId,quantity}=item as Partial<BasketItem>;
      if(typeof offerId!=="string"||!UUID.test(offerId)||seen.has(offerId)
        ||typeof quantity!=="number"||!Number.isSafeInteger(quantity)
        ||quantity<1||quantity>100000)continue;
      seen.add(offerId);
      const values=item as Partial<BasketItem>;
      rows.push({offerId,quantity,
        productName:display(values.productName,160),
        supplier:display(values.supplier,140),
        pack:display(values.pack,100)});
      if(rows.length===100)break;
    }
    return rows;
  }catch{return [];}
};
const keyFor=(userId:string,orgId:string,region:string)=>
  ["provisio-b2b-cesta-v2",userId,orgId,region].join(":");
function current(key:string){
  if(typeof window==="undefined")return "[]";
  try{return window.localStorage.getItem(key)??"[]";}catch{return "[]";}
}
function save(key:string,items:BasketItem[]){
  try{window.localStorage.setItem(key,JSON.stringify(items));}
  catch{return false;}
  window.dispatchEvent(new Event(EVENT));
  return true;
}
/** The browser keeps ids, quantities and display-only labels; prices are always server-verified. */
export function useBuyerBasket(userId:string,orgId:string,region:string){
  const key=keyFor(userId,orgId,region);
  const subscribe=useCallback((onChange:()=>void)=>{
    window.addEventListener("storage",onChange);
    window.addEventListener(EVENT,onChange);
    return ()=>{window.removeEventListener("storage",onChange);window.removeEventListener(EVENT,onChange);};
  },[]);
  const raw=useSyncExternalStore(subscribe,()=>current(key),()=>"[]");
  const items=useMemo(()=>parse(raw),[raw]);
  const setQuantity=useCallback((offerId:string,quantity:number,info?:BasketDisplay)=>{
    if(!UUID.test(offerId)||!Number.isSafeInteger(quantity)||quantity<0||quantity>100000)return false;
    const values=parse(current(key));
    const index=values.findIndex(row=>row.offerId===offerId);
    const cached=info?{
      productName:display(info.productName,160),
      supplier:display(info.supplier,140),pack:display(info.pack,100)
    }:{};
    if(index>=0){
      if(quantity===0)values.splice(index,1);
      else values[index]={...values[index],...cached,offerId,quantity};
    }else if(quantity>0){
      if(values.length>=100)return false;
      values.push({offerId,quantity,...cached});
    }
    return save(key,values);
  },[key]);
  const clear=useCallback(()=>save(key,[]),[key]);
  const clearIfUnchanged=useCallback((submitted:Pick<BasketItem,"offerId"|"quantity">[])=>{
    const now=parse(current(key));
    const expected=new Map(submitted.map(row=>[row.offerId,row.quantity]));
    if(now.length!==submitted.length||!now.every(row=>expected.get(row.offerId)===row.quantity))return false;
    return save(key,[]);
  },[key]);
  const count=items.reduce((n,item)=>n+item.quantity,0);
  return {items,count,distinctCount:items.length,setQuantity,clear,clearIfUnchanged,
    getQuantity:(id:string)=>items.find(item=>item.offerId===id)?.quantity??0};
}
