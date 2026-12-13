import "server-only";
import { createHash } from "node:crypto";
import type { ProcurementListItem } from "@/lib/supabase/procurement.types";

export const MAX_LIST=200;
export function basketKey(lines: Pick<ProcurementListItem,"product_id"|"quote_id"|"needed_milli">[]) {
  const key=lines.map(line=>[line.product_id,line.quote_id,line.needed_milli].join(":")).sort().join("|");
  return createHash("sha256").update(key).digest("hex");
}
