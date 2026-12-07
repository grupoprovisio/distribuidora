"use client";

import { useId, useRef, useState } from "react";
import { Mail } from "lucide-react";
import { COMMERCIAL_EMAIL, type CommercialDraft } from "@/lib/commercial-contact";

export function CommercialEmailDraft({ draft, onOpen }: { draft: CommercialDraft; onOpen?: () => void }) {
  const id = useId();
  const subject = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLTextAreaElement>(null);
  const [feedback, setFeedback] = useState("");
  async function copy(field: "subject" | "body") {
    const input = field === "subject" ? subject.current : body.current;
    if (!input) return;
    try {
      await navigator.clipboard.writeText(input.value);
      setFeedback(field === "subject" ? "Assunto copiado." : "Mensagem copiada.");
    } catch {
      if (!input.isConnected) return;
      input.focus();
      input.select();
      setFeedback("Não foi possível copiar automaticamente. Copie o texto selecionado.");
    }
  }
  const field = "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-ink focus-visible:ring-2 focus-visible:ring-forest/60";
  const button = "inline-flex min-h-11 items-center text-left font-extrabold underline underline-offset-4";
  return (
    <section aria-label="Rascunho de e-mail" className="mt-5 rounded-2xl bg-lime-soft p-4 text-sm text-forest-deep">
      <p role="status">Rascunho pronto. Nada foi enviado.</p>
      <a href={draft.href} onClick={onOpen} className={`mt-2 gap-2 ${button}`}>
        <Mail size={16} aria-hidden /> Abrir no aplicativo de e-mail
      </a>
      <p className="mt-2">Se você usa e-mail no navegador, abra uma nova mensagem e copie os dados abaixo.</p>
      <p className="mt-3 break-all"><strong>Para:</strong> {COMMERCIAL_EMAIL}</p>
      <div className="mt-3">
        <label className="block font-extrabold" htmlFor={id + "-subject"}>Assunto do e-mail</label>
        <input ref={subject} id={id + "-subject"} className={field} readOnly value={draft.subject} />
        <button type="button" className={button} onClick={() => void copy("subject")}>Copiar assunto</button>
      </div>
      <div>
        <label className="block font-extrabold" htmlFor={id + "-body"}>Texto do e-mail</label>
        <textarea ref={body} id={id + "-body"} className={field} readOnly rows={5} value={draft.body} />
        <button type="button" className={button} onClick={() => void copy("body")}>Copiar mensagem</button>
      </div>
      <p role="status" className="font-semibold">{feedback}</p>
    </section>
  );
}
