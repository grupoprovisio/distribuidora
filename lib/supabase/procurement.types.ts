export type ProcurementUnit = "un" | "kg" | "l";
export type ProcurementProduct = {
  id: string; name: string; brand: string; gtin: string | null; base_unit: ProcurementUnit;
  image_path: string | null; created_by: string; created_at: string;
};
export type ProcurementQuote = {
  id: string; product_id: string; supplier_org_id: string; supplier_sku: string; pack_milli: number;
  price_minor: number; min_packs: number; min_order_minor: number | null; lead_days: number | null;
  postal_code: string; quoted_on: string; valid_until: string | null; reference: string; notes: string;
  withdrawn: boolean; created_by: string; created_at: string;
};
export type ProcurementListItem = {
  product_id: string; quote_id: string; needed_milli: number; sale_unit_minor: number | null;
  other_minor: number | null; updated_by: string; updated_at: string;
};
export type ProcurementFreight = {
  supplier_org_id: string; postal_code: string; freight_minor: number; basket_key: string; updated_by: string; updated_at: string;
};
type Table<Row, Insert, Update> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };
export type ProcurementTables = {
  procurement_products: Table<ProcurementProduct, Pick<ProcurementProduct,"name"|"base_unit"|"brand"|"gtin">,
    Partial<Pick<ProcurementProduct,"name"|"brand"|"gtin"|"image_path">>>;
  procurement_quotes: Table<ProcurementQuote, Omit<ProcurementQuote,"id"|"withdrawn"|"created_by"|"created_at">, { withdrawn?: boolean }>;
  procurement_list_items: Table<ProcurementListItem, ProcurementListItem, Partial<ProcurementListItem>>;
  procurement_list_freight: Table<ProcurementFreight, ProcurementFreight, Partial<ProcurementFreight>>;
};
