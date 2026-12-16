export const COMMERCIAL_EMAIL = "contato@grupoprovisio.com";

export const CONTACT_TOPICS = [
  ["compras", "Compras e catálogo"],
  ["financeiro", "Financeiro"],
  ["entrega", "Entrega"],
  ["fornecedor", "Fornecedor"],
] as const;

export type CommercialDraft = { subject: string; body: string; href: string };

function emailDraft(subject: string, body: string): CommercialDraft {
  const mailBody = body.replace(/\r?\n/g, "\r\n");
  return { subject, body, href: `mailto:${COMMERCIAL_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailBody)}` };
}

export function prepareContactEmail(fields: FormData) {
  const read = (key: string) => String(fields.get(key) ?? "").trim();
  const name = read("name");
  const contact = read("contact");
  const message = read("message");
  const topic = CONTACT_TOPICS.find(([key]) => key === read("topic"));
  if (!topic || !name || !contact || !message) return null;

  const subject = `Contato Provisio: ${topic[1]}`;
  const body = [`Nome: ${name}`, `Contato: ${contact}`, "", message].join("\n");
  return { ...emailDraft(subject, body), category: topic[0] };
}

export function prepareMarketplaceEmail(fields: FormData, role: "comprador" | "fornecedor", selectedProduct?: string) {
  const read = (key: string) => String(fields.get(key) ?? "").trim();
  const name = read("name"), email = read("email"), company = read("company"), message = read("message");
  if (!name || !email || !company || !message) return null;
  const subject = role === "comprador" ? "Interesse B2B — Sou comprador" : "Parceria B2B — Sou fornecedor";
  const item = role === "comprador" && selectedProduct ? [`Produto: ${selectedProduct}`] : [];
  return emailDraft(subject, [`Nome: ${name}`, `E-mail: ${email}`, `Empresa: ${company}`, ...item, "", message].join("\n"));
}
