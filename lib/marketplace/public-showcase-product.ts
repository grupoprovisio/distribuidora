import "server-only";
import { createClient } from "@/lib/supabase/server";

type PublicShowcaseClient = Awaited<ReturnType<typeof createClient>>;

export function isPublicShowcaseSlug(value: unknown): value is string {
  return typeof value === "string" && value.length <= 160 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export async function findPublicShowcaseProduct(db: PublicShowcaseClient, slug: string) {
  const search = slug.split("-").find(term => term.length > 2) ?? "";
  const { data, error } = await db.rpc("provisio_public_product_showcase", {
    p_search: search, p_limit: 50, p_offset: 0,
  });
  return error ? null : (data ?? []).find(row => row.slug === slug) ?? null;
}

export async function publicShowcaseProductName(value: unknown) {
  if (!isPublicShowcaseSlug(value)) return undefined;
  try {
    return (await findPublicShowcaseProduct(await createClient(), value))?.product_name;
  } catch {
    // A pessoa ainda pode escrever sua lista quando o catálogo não responder.
    return undefined;
  }
}
