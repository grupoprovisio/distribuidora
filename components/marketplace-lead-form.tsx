"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { CommercialEmailDraft } from "@/components/commercial-email-draft";
import { prepareMarketplaceEmail } from "@/lib/commercial-contact";

type Props = { role: "comprador" | "fornecedor"; selectedProduct?: string };

const title = { comprador: "Conte sobre sua operação", fornecedor: "Apresente sua empresa" };
const field = "mt-1 w-full rounded-2xl border border-line bg-canvas px-4 outline-none focus-visible:ring-4 focus-visible:ring-lime/50";

export function MarketplaceLeadForm({ role, selectedProduct }: Props) {
  const [draft, setDraft] = useState<ReturnType<typeof prepareMarketplaceEmail>>(null);
  const [error, setError] = useState(false);
  return (
    <form method="post" onChange={() => { setDraft(null); setError(false); }} onSubmit={(event) => {
      event.preventDefault();
      const prepared = prepareMarketplaceEmail(new FormData(event.currentTarget), role, selectedProduct);
      setDraft(prepared);
      setError(!prepared);
    }} className="rounded-[2rem] bg-paper p-6 shadow-card ring-1 ring-line/70 sm:p-8">
      <p className="text-xs font-black uppercase tracking-[0.14em] text-terra">Próximo passo</p>
      <h2 className="mt-2 text-2xl font-black tracking-tight text-forest-deep">{title[role]}</h2>
      <p className="mt-2 text-sm font-medium text-muted">Prepare um e-mail para a equipe comercial. Nada é enviado pelo formulário.</p>
      {role === "comprador" && selectedProduct && (
        <p className="mt-4 rounded-2xl bg-canvas p-4 text-sm leading-relaxed text-forest-deep">
          <strong>Produto para cotar:</strong> {selectedProduct}. Inclua quantidade, CEP e data desejada na mensagem.
        </p>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-extrabold">Nome<input required name="name" autoComplete="name" maxLength={100} className={`h-11 ${field}`} /></label>
        <label className="text-sm font-extrabold">E-mail<input required type="email" name="email" autoComplete="email" maxLength={120} className={`h-11 ${field}`} /></label>
        <label className="text-sm font-extrabold sm:col-span-2">Empresa<input required name="company" autoComplete="organization" maxLength={120} className={`h-11 ${field}`} /></label>
        <label className="text-sm font-extrabold sm:col-span-2">O que você precisa?<textarea required name="message" rows={4} maxLength={600} className={`resize-none py-3 ${field}`} /></label>
      </div>
      <button type="submit" className="mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-forest px-6 text-sm font-extrabold text-white transition-colors hover:bg-forest-deep focus-visible:ring-4 focus-visible:ring-forest/30 active:scale-95">Preparar e-mail<ArrowRight size={16} aria-hidden /></button>
      {error && <p role="alert" className="mt-4 text-sm">Preencha seu nome, e-mail, empresa e mensagem para continuar.</p>}
      {draft && <CommercialEmailDraft draft={draft} />}
    </form>
  );
}
