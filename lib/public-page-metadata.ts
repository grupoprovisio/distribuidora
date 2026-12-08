import type { Metadata, ResolvingMetadata } from "next";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE } from "@/lib/site";

export const SITE_OPEN_GRAPH = {
  type: "website",
  locale: "pt_BR",
  siteName: SITE_NAME,
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
} as const;

// Resolve the inherited file-based share image before replacing the Open Graph object.
export async function publicPageLinks(path: `/${string}`, parent: ResolvingMetadata): Promise<Metadata> {
  const inherited = await parent;
  return {
    alternates: { canonical: path },
    openGraph: { ...SITE_OPEN_GRAPH, url: path, images: inherited.openGraph?.images },
  };
}

export function publicPageMetadata(path: `/${string}`, page: Pick<Metadata, "title" | "description"> = {}) {
  return async (_props: unknown, parent: ResolvingMetadata): Promise<Metadata> => ({
    ...page,
    ...await publicPageLinks(path, parent),
  });
}
