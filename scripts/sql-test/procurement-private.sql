-- Apenas no PostgreSQL descartável, depois das migrations. Nenhum dado real.
begin;
insert into auth.users(id) values
 ('44440000-0000-4000-8000-000000000001'), ('44440000-0000-4000-8000-000000000002'),
 ('44440000-0000-4000-8000-000000000003');
update public.profiles set status='active' where id::text like '44440000-0000-4000-8000-00000000000%';
insert into auth.sessions(id,user_id,aal) values
 ('44441111-0000-4000-8000-000000000001','44440000-0000-4000-8000-000000000001','aal2'),
 ('44441111-0000-4000-8000-000000000002','44440000-0000-4000-8000-000000000002','aal2'),
 ('44441111-0000-4000-8000-000000000003','44440000-0000-4000-8000-000000000003','aal2');
-- Reutiliza organização de operação criada pelos testes de catálogo ou cria fixture própria.
insert into public.organizations(id,legal_name,kind,status,is_platform_owned)
select '44442222-0000-4000-8000-000000000001','Operadora teste compras','PLATFORM_OPERATOR','approved',true
where not exists (select 1 from public.organizations where is_platform_owned and kind='PLATFORM_OPERATOR');
insert into public.organization_capabilities(organization_id, capability, status)
select id,'PLATFORM_OPERATOR','approved' from public.organizations where is_platform_owned and kind='PLATFORM_OPERATOR'
on conflict (organization_id,capability) do nothing;
insert into public.organizations(id,legal_name,kind,status,is_platform_owned) values
  ('44442222-0000-4000-8000-000000000002','Fornecedor interno teste pendente','SUPPLIER','pending',false),
  ('44442222-0000-4000-8000-000000000003','Fornecedor teste ativo','SUPPLIER','approved',false),
  ('44442222-0000-4000-8000-000000000004','Comprador teste','BUYER','approved',false);
insert into public.organization_capabilities(organization_id,capability,status) values
  ('44442222-0000-4000-8000-000000000003','SUPPLIER','approved'),
  ('44442222-0000-4000-8000-000000000004','BUYER','approved');
insert into public.organization_members(organization_id,user_id,role,status)
select id,'44440000-0000-4000-8000-000000000001','PLATFORM_ADMIN','active' from public.organizations
where is_platform_owned and kind='PLATFORM_OPERATOR';
insert into public.organization_members(organization_id,user_id,role,status) values
  ('44442222-0000-4000-8000-000000000003','44440000-0000-4000-8000-000000000002','SUPPLIER_ADMIN','active'),
  ('44442222-0000-4000-8000-000000000004','44440000-0000-4000-8000-000000000003','BUYER','active');

set local role authenticated;
select set_config('request.jwt.claim.sub','44440000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"44441111-0000-4000-8000-000000000001"}',true);
do $$
declare item uuid; quote_a uuid;
  photo text;
  uid uuid:='44440000-0000-4000-8000-000000000001';
  market_before bigint;
begin
  select count(*) into market_before from public.offers;
  insert into public.procurement_products(name, brand, gtin, base_unit)
    values ('QA interno Guardanapo','Marca fictícia','2222000011118','un') returning id into item;
  insert into public.procurement_quotes(product_id,supplier_org_id,supplier_sku,pack_milli,price_minor,min_packs,min_order_minor,
    lead_days,postal_code,quoted_on,valid_until,reference)
    values (item,'44442222-0000-4000-8000-000000000002','A-100',24000,1200,1,0,3,'04792060',current_date,current_date+7,'QA tabela A')
    returning id into quote_a;
  insert into public.procurement_quotes(product_id,supplier_org_id,supplier_sku,pack_milli,price_minor,min_packs,min_order_minor,
    lead_days,postal_code,quoted_on,valid_until,reference)
    values (item,'44442222-0000-4000-8000-000000000003','B-100',48000,2000,1,0,5,'04792060',current_date,current_date+2,'QA tabela B');
  insert into public.procurement_list_items(product_id,quote_id,needed_milli,sale_unit_minor,other_minor,updated_by)
    values (item,quote_a,48000,100,200,uid);
  insert into public.procurement_list_freight(supplier_org_id,postal_code,freight_minor,basket_key,updated_by)
    values ('44442222-0000-4000-8000-000000000002','04792060',500,repeat('a',64),uid);
  photo:=item::text||'/44443333-0000-4000-8000-000000000001.webp';
  insert into storage.objects(bucket_id,name) values ('provisio-compras-privadas',photo);
  update public.procurement_products set image_path=photo where id=item;
  if (select count(*) from public.procurement_quotes where product_id=item)<>2 or
     not exists(select 1 from storage.objects where bucket_id='provisio-compras-privadas' and name=photo) or
     not exists(select 1 from public.procurement_list_items where product_id=item and quote_id=quote_a) or
     not exists(select 1 from public.procurement_list_freight where postal_code='04792060' and freight_minor=500)
    then raise exception 'admin could not retrieve internal catalog rows'; end if;
  if (select count(*) from public.offers)<>market_before or
     exists(select 1 from public.products where name='QA interno Guardanapo') or
     exists(select 1 from public.public_catalog_listings where product_id=item)
    then raise exception 'procurement must not create anything in the public or sales catalog'; end if;
  begin
    insert into public.procurement_products(name, brand, gtin, base_unit)
      values ('Mesmo GTIN','Outra marca','2222000011118','un');
    raise exception 'duplicate GTIN accepted';
  exception when unique_violation then null; end;
  begin
    insert into public.procurement_quotes(product_id,supplier_org_id,supplier_sku,pack_milli,price_minor,min_packs,
      postal_code,quoted_on,reference)
      values (item,'44442222-0000-4000-8000-000000000003','B-FRAC',1500,100,1,'04792060',current_date,'QA fração de unidade');
    raise exception 'fraction of a unit accepted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.procurement_quotes(product_id,supplier_org_id,supplier_sku,pack_milli,price_minor,min_packs,
      postal_code,quoted_on,reference)
      values (item,'44442222-0000-4000-8000-000000000004','NÃO-FORNECEDOR',1000,100,1,'04792060',current_date,'QA empresa compradora');
    raise exception 'non-supplier quote accepted';
  exception when insufficient_privilege then null; end;
  delete from storage.objects where bucket_id='provisio-compras-privadas' and name=photo;
  if not exists(select 1 from storage.objects where name=photo) then raise exception 'referenced photo deleted'; end if;
  update public.procurement_quotes set withdrawn=true where id=quote_a;
  if not exists(select 1 from public.procurement_quotes where id=quote_a and withdrawn) then raise exception 'quote archive did not persist';end if;
  raise notice 'PASS 8: produtos, preços 2 fornecedores, foto, lista e frete privados; duplicidade, unidade, fornecedor e preservação do histórico';
end $$;

do $$
declare who uuid; claims text;
begin
  foreach who in array array['44440000-0000-4000-8000-000000000002'::uuid,'44440000-0000-4000-8000-000000000003'::uuid,'44440000-0000-4000-8000-000000000001'::uuid] loop
    claims:=case who::text when '44440000-0000-4000-8000-000000000002' then '{"aal":"aal2","session_id":"44441111-0000-4000-8000-000000000002"}'
      when '44440000-0000-4000-8000-000000000003' then '{"aal":"aal2","session_id":"44441111-0000-4000-8000-000000000003"}'
      else '{"aal":"aal1","session_id":"44441111-0000-4000-8000-000000000001"}' end;
    perform set_config('request.jwt.claim.sub',who::text,true);
    perform set_config('request.jwt.claims',claims,true);
    if exists (select 1 from public.procurement_products) or exists (select 1 from public.procurement_quotes)
       or exists (select 1 from public.procurement_list_items) or exists (select 1 from public.procurement_list_freight)
       or exists(select 1 from storage.objects where bucket_id='provisio-compras-privadas')
       then raise exception 'non-admin saw restricted rows'; end if;
    begin
      insert into public.procurement_products(name,brand,base_unit) values ('Não autorizado','','un');
      raise exception 'non-admin could add product';
    exception when insufficient_privilege then null; end;
    raise notice 'PASS: leitura e gravação restritas para papel sem autorização completa';
  end loop;
end $$;

set local role anon;
do $$
begin
  begin
    perform 1 from public.procurement_products;
    raise exception 'anon has grants on internal catalog';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS: público sem acesso ao catálogo interno';
end $$;
reset role;
do $$
begin
  if (select public from storage.buckets where id='provisio-compras-privadas') is distinct from false
    then raise exception 'procurement photos are not private';end if;
end $$;
rollback;
