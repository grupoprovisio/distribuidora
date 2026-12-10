-- Catálogo de compras interno. Não toca em vitrine, ofertas de venda, estoque ou pedidos.
begin;

create table public.procurement_products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 2 and 140),
  brand text not null default '' check (char_length(brand) <= 100),
  gtin text check (gtin ~ '^[0-9]{8,14}$'),
  base_unit text not null check (base_unit in ('un', 'kg', 'l')),
  image_path text check (image_path is null or image_path ~ ('^' || id::text || '/[0-9a-f-]{36}[.]webp$')),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create unique index procurement_product_identity on public.procurement_products(lower(name), lower(brand), base_unit);
create unique index procurement_product_gtin on public.procurement_products(gtin) where gtin is not null;

create table public.procurement_quotes (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.procurement_products(id),
  supplier_org_id uuid not null references public.organizations(id),
  supplier_sku text not null check (char_length(btrim(supplier_sku)) between 1 and 100),
  pack_milli integer not null check (pack_milli between 1 and 1000000000),
  price_minor integer not null check (price_minor between 1 and 100000000),
  min_packs integer not null check (min_packs between 1 and 1000000),
  min_order_minor integer check (min_order_minor between 0 and 100000000),
  lead_days integer check (lead_days between 0 and 365),
  postal_code text not null check (postal_code ~ '^[0-9]{8}$' and postal_code <> '00000000'),
  quoted_on date not null,
  valid_until date check (valid_until >= quoted_on),
  reference text not null check (char_length(btrim(reference)) between 3 and 320),
  notes text not null default '' check (char_length(notes) <= 900),
  withdrawn boolean not null default false,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (product_id, id)
);
create index procurement_quote_recent on public.procurement_quotes(product_id, quoted_on desc, created_at desc);
create index procurement_quote_supplier on public.procurement_quotes(supplier_org_id);

create table public.procurement_list_items (
  product_id uuid primary key references public.procurement_products(id),
  quote_id uuid not null,
  needed_milli integer not null check (needed_milli between 1 and 1000000000),
  sale_unit_minor integer check (sale_unit_minor between 1 and 100000000),
  other_minor integer check (other_minor between 0 and 100000000),
  updated_by uuid not null,
  updated_at timestamptz not null default now(),
  foreign key (product_id, quote_id) references public.procurement_quotes(product_id, id)
);
create index procurement_list_quote on public.procurement_list_items(quote_id);

create table public.procurement_list_freight (
  supplier_org_id uuid not null references public.organizations(id),
  postal_code text not null check (postal_code ~ '^[0-9]{8}$' and postal_code <> '00000000'),
  freight_minor integer not null check (freight_minor between 0 and 100000000),
  basket_key text not null check (basket_key ~ '^[a-f0-9]{64}$'),
  updated_by uuid not null,
  updated_at timestamptz not null default now(),
  primary key (supplier_org_id, postal_code)
);

alter table public.procurement_products enable row level security;
alter table public.procurement_quotes enable row level security;
alter table public.procurement_list_items enable row level security;
alter table public.procurement_list_freight enable row level security;

revoke all on public.procurement_products, public.procurement_quotes, public.procurement_list_items,
  public.procurement_list_freight from public, anon, authenticated;
grant select on public.procurement_products, public.procurement_quotes, public.procurement_list_items,
  public.procurement_list_freight to authenticated;
grant insert(name, brand, gtin, base_unit), update(name, brand, gtin, image_path)
  on public.procurement_products to authenticated;
grant insert(product_id,supplier_org_id,supplier_sku,pack_milli,price_minor,min_packs,min_order_minor,
  lead_days,postal_code,quoted_on,valid_until,reference,notes), update(withdrawn)
  on public.procurement_quotes to authenticated;
grant insert,update,delete on public.procurement_list_items, public.procurement_list_freight to authenticated;

create policy procurement_product_read on public.procurement_products for select to authenticated
  using ((select marketplace_private.is_verified_platform_admin()));
create policy procurement_product_add on public.procurement_products for insert to authenticated
  with check ((select marketplace_private.is_verified_platform_admin()) and created_by = (select auth.uid()));
create policy procurement_product_edit on public.procurement_products for update to authenticated
  using ((select marketplace_private.is_verified_platform_admin()))
  with check ((select marketplace_private.is_verified_platform_admin()));

create policy procurement_quote_read on public.procurement_quotes for select to authenticated
  using ((select marketplace_private.is_verified_platform_admin()));
create policy procurement_quote_add on public.procurement_quotes for insert to authenticated
  with check ((select marketplace_private.is_verified_platform_admin()) and created_by = (select auth.uid())
    and exists (select 1 from public.organizations o where o.id = supplier_org_id and o.kind = 'SUPPLIER'
      and o.status in ('pending', 'approved') and not o.qa_only and not o.is_platform_owned)
    and exists (select 1 from public.procurement_products p where p.id = product_id
      and (p.base_unit <> 'un' or pack_milli % 1000 = 0)));
create policy procurement_quote_archive on public.procurement_quotes for update to authenticated
  using ((select marketplace_private.is_verified_platform_admin()) and not withdrawn)
  with check ((select marketplace_private.is_verified_platform_admin()) and withdrawn);

create policy procurement_list_admin on public.procurement_list_items for all to authenticated
  using ((select marketplace_private.is_verified_platform_admin()))
  with check ((select marketplace_private.is_verified_platform_admin()) and updated_by = (select auth.uid())
    and exists (select 1 from public.procurement_products p where p.id = product_id
      and (p.base_unit <> 'un' or needed_milli % 1000 = 0)));
create policy procurement_freight_admin on public.procurement_list_freight for all to authenticated
  using ((select marketplace_private.is_verified_platform_admin()))
  with check ((select marketplace_private.is_verified_platform_admin()) and updated_by = (select auth.uid()));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('provisio-compras-privadas', 'provisio-compras-privadas', false, 5242880, array['image/webp']);

create policy procurement_photo_read on storage.objects for select to authenticated
  using (bucket_id = 'provisio-compras-privadas' and (select marketplace_private.is_verified_platform_admin()));
create policy procurement_photo_add on storage.objects for insert to authenticated
  with check (bucket_id = 'provisio-compras-privadas' and (select marketplace_private.is_verified_platform_admin())
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]webp$'
    and exists (select 1 from public.procurement_products p where p.id::text = split_part(objects.name, '/', 1)));
create policy procurement_photo_remove on storage.objects for delete to authenticated
  using (bucket_id = 'provisio-compras-privadas' and (select marketplace_private.is_verified_platform_admin())
    and not exists (select 1 from public.procurement_products p where p.image_path = objects.name));

commit;
