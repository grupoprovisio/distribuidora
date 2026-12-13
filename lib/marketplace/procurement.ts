import type { ProcurementQuote } from "@/lib/supabase/procurement.types";

export const PURCHASES = "/admin/marketplace/compras";
export const PHOTO_BUCKET = "provisio-compras-privadas";
export const HOME_POSTAL_CODE = "04792060";
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const money = (minor: number) => (minor / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const quantity = (milli: number) => (milli / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
export const dateLabel = (day: string) => day.split("-").reverse().join("/");
export function todaySP() {
  const p = new Intl.DateTimeFormat("en-CA", {timeZone:"America/Sao_Paulo", year:"numeric", month:"2-digit", day:"2-digit"}).formatToParts(new Date());
  return ["year","month","day"].map(key => p.find(part => part.type === key)?.value).join("-");
}
export function validDay(raw: string) {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(raw)) return false;
  const ms = Date.parse(raw + "T00:00:00Z");
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === raw;
}
// Sem agrupador de milhar na entrada; aceita vírgula decimal de teclado brasileiro.
export function fixed(raw: string, scale: number, max: number) {
  const m = /^(\d{1,10})(?:[.,](\d{1,3}))?$/.exec(raw.trim());
  if (!m || (m[2]?.length ?? 0) > scale) return null;
  const result = Number(m[1]) * 10 ** scale + Number((m[2] ?? "").padEnd(scale, "0"));
  return Number.isSafeInteger(result) && result <= max ? result : null;
}
export const moneyInput = (minor: number | null) => minor === null ? "" : (minor/100).toFixed(2).replace(".",",");
export const quantityInput = (milli: number) => String(milli/1000).replace(".",",");
export const postalLabel = (postal: string) => postal.slice(0,5) + "-" + postal.slice(5);
export const groupKey = (supplier: string, postal: string) => supplier + ":" + postal;
export function quoteState(quote: Pick<ProcurementQuote,"withdrawn"|"valid_until"|"quoted_on">, today: string) {
  if (quote.withdrawn) return "Arquivada";
  if (quote.quoted_on > today) return "Data futura";
  if (!quote.valid_until) return "Validade não informada";
  return quote.valid_until < today ? "Vencida" : "Vigente";
}
export function lineCost(needed: number, quote: Pick<ProcurementQuote,"pack_milli"|"price_minor"|"min_packs">) {
  if (!Number.isSafeInteger(needed) || needed <= 0 || quote.pack_milli <= 0 || quote.price_minor <= 0) return null;
  const packs = Math.max(quote.min_packs, Math.ceil(needed / quote.pack_milli));
  if (packs > 1_000_000) return null;
  const subtotal=packs * quote.price_minor;
  if (subtotal>1_000_000_000_000) return null;
  return { packs, received: packs * quote.pack_milli, subtotal };
}
export function saleValue(needed: number, unitPrice: number) {
  const value=(BigInt(needed)*BigInt(unitPrice)+BigInt(500))/BigInt(1000);
  return value<=BigInt(1_000_000_000_000) ? Number(value) : null;
}
export function margin(revenue: number, purchase: number, freight: number, other: number) {
  if (!Number.isFinite(revenue) || revenue <= 0) return null;
  const result = revenue - purchase - freight - other;
  return {result, percent: result * 100 / revenue};
}
