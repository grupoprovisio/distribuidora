import { requireMarketplacePortal } from "@/lib/marketplace/session";
import { createClient } from "@/lib/supabase/server";
import { PHOTO_BUCKET, UUID } from "@/lib/marketplace/procurement";

const headers = {"Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff", "X-Robots-Tag":"noindex"};
export async function GET(_request: Request, {params}: {params: Promise<{id:string}>}) {
  await requireMarketplacePortal("admin");
  const {id} = await params;
  if (!UUID.test(id)) return new Response(null,{status:404,headers});
  const db = await createClient();
  const {data} = await db.from("procurement_products").select("image_path").eq("id",id).maybeSingle();
  if (!data?.image_path?.startsWith(id + "/")) return new Response(null,{status:404,headers});
  const photo = await db.storage.from(PHOTO_BUCKET).download(data.image_path);
  if (photo.error || !photo.data) return new Response(null,{status:404,headers});
  return new Response(photo.data,{headers:{...headers,"Content-Type":"image/webp"}});
}
