import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/lib/supabase/database.types";
import { publicSupabaseConfig, supabaseAuthEnabled } from "@/lib/supabase/config";

export async function updateSession(request: NextRequest) {
  if (!supabaseAuthEnabled()) return NextResponse.next({ request });
  const { url, key } = publicSupabaseConfig();
  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() { return request.cookies.getAll(); },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [header, value] of Object.entries(headers || {})) {
          response.headers.set(header, value);
        }
      },
    },
  });
  // Claims sao verificados criptograficamente; nenhuma autorizacao baseada em getSession().
  const { data, error } = await supabase.auth.getClaims();
  // Preserve only the public product intent when there is no session.
  // The buyer layout still checks every authenticated request and all permissions.
  const products = request.nextUrl.searchParams.getAll("produto");
  const slug = products.length === 1 ? products[0] : "";
  if (!data && !error && request.method === "GET" &&
      request.nextUrl.pathname === "/app/comprador/catalogo" &&
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 160) {
    const target = request.nextUrl.clone();
    target.pathname = "/entrar";
    target.search = "";
    target.searchParams.set("produto", slug);
    const login = NextResponse.redirect(target);
    for (const cookie of response.cookies.getAll()) login.cookies.set(cookie);
    response = login;
  }
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Vary", "Cookie");
  return response;
}
