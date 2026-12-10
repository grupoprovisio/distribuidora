import type { ReactNode } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { AdminNav } from "@/components/admin-nav";
import { SiteFooter } from "@/components/site-footer";
import { WRAP } from "@/lib/ui";
import { PURCHASES } from "@/lib/marketplace/procurement";

export const card = "rounded-2xl bg-paper p-4 ring-1 ring-line sm:p-6";
export const title = "text-xl font-black text-forest-deep";
export const link = "inline-flex min-h-11 items-center rounded-full bg-forest px-5 py-2 text-sm font-bold text-white";
export const quietLink = "inline-flex min-h-11 items-center px-2 text-sm font-bold text-forest-deep underline";
export const privateMeta = {robots:{index:false,follow:false}};
export function PurchasesPanel({heading,description,children}: {heading:string;description:string;children:ReactNode}) {
  return <div className="min-h-dvh bg-canvas">
    <AppHeader theme="wine" title={heading} backHref="/admin/marketplace" showListButton={false}/>
    <main className={WRAP+" space-y-5 py-7 sm:py-11"}>
      <AdminNav/>
      <header className="rounded-3xl bg-forest-deep p-5 text-white sm:p-8">
        <p className="text-xs font-extrabold uppercase tracking-widest text-lime-soft">Administração · Uso interno</p>
        <h1 className="mt-2 text-3xl font-black sm:text-5xl">{heading}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/85">{description}</p>
        <nav aria-label="Compras" className="mt-5 flex flex-wrap gap-3 print:hidden">
          <Link className="inline-flex min-h-11 items-center rounded-full bg-paper px-4 text-sm font-bold text-forest-deep" href={PURCHASES}>Catálogo interno</Link>
          <Link className="inline-flex min-h-11 items-center rounded-full bg-paper px-4 text-sm font-bold text-forest-deep" href={PURCHASES+"/lista"}>Lista de compras</Link>
        </nav>
      </header>
      {children}
    </main>
    <SiteFooter/>
  </div>;
}

export function Unavailable() {
  return <section role="alert" className={card}>
    <h2 className={title}>Compras indisponível agora</h2>
    <p className="mt-2 text-sm text-muted">Não consegui confirmar o acesso aos dados internos. Atualize a página ou entre novamente com o segundo fator.</p>
  </section>;
}
