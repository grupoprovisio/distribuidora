import { redirect } from "next/navigation";

/** Compatibilidade: a pesquisa antiga leva somente à vitrine comercial atual. */
export default async function RetiredComparatorPage({ searchParams }: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.trim().slice(0, 80) : "";
  if (!search) redirect("/produtos");
  redirect("/produtos?" + new URLSearchParams({ busca: search }).toString());
}
