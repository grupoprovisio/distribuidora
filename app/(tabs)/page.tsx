import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Building2, ChefHat, LayoutGrid, ShoppingBag, Store } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { SearchForm } from "@/components/search-form";
import { HomeBenefits } from "@/components/home-benefits";
import { HomeMarketplaceShowcase } from "@/components/home-marketplace-showcase";
import { WelcomeDialog } from "@/components/welcome-dialog";
import { iconFor } from "@/lib/categories";
import { WRAP } from "@/lib/ui";
import { publicPageMetadata } from "@/lib/public-page-metadata";

export const generateMetadata = publicPageMetadata("/");

// Fotos históricas das peças institucionais; sem uso como ofertas ou preços.
const ARROZ_IMG = "https://atacadaobr.vteximg.com.br/arquivos/ids/1508408-300-auto/m.jpg.jpg";
const CERVEJA_IMG = "https://atacadaobr.vteximg.com.br/arquivos/ids/1522972-300-auto/p.jpg.jpg";
const DISTRIBUTION_CENTER_IMG = "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1800&q=85";

export default async function HomePage() {
  // Apenas links institucionais: sem busca ao catálogo VTEX ou leitura de preços externos.
  const departments = [{ name: "Frios", slug: "frios" }, { name: "Bebidas", slug: "bebidas" }, { name: "Higiene", slug: "higiene" }, { name: "Limpeza", slug: "limpeza" }, { name: "Utilidades", slug: "utilidades" }] as const;

  return (
    <>
      <WelcomeDialog />
      <AppHeader theme="forest" search showBrand desktopSearchOnly>
        <section className="mb-4 mt-6 sm:mt-8 md:mb-10" aria-labelledby="home-title">
          <nav aria-label="Escolha seu perfil" className="mx-auto mb-5 flex max-w-xl flex-wrap items-center justify-center gap-2 sm:mb-7 sm:gap-3">
            <Link href="/compradores" className="profile-link relative isolate inline-flex min-h-10 flex-1 items-center justify-center overflow-hidden rounded-full bg-lime-soft px-4 py-2 text-center text-xs font-extrabold text-forest-deep ring-1 ring-lime/50 hover:bg-lime focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime/60 sm:text-sm">
              <span className="relative z-[1]">Sou comprador</span>
            </Link>
            <Link href="/fornecedores" className="profile-link relative isolate inline-flex min-h-10 flex-1 items-center justify-center overflow-hidden rounded-full bg-lime-soft px-4 py-2 text-center text-xs font-extrabold text-forest-deep ring-1 ring-lime/50 hover:bg-lime focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime/60 sm:text-sm">
              <span className="relative z-[1]">Sou fornecedor</span>
            </Link>
          </nav>

          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-forest to-wine px-5 py-8 text-center text-paper shadow-float ring-1 ring-champagne/25 sm:rounded-[2.5rem] sm:px-10 sm:py-11 sm:text-left">
            <div className="relative z-10 max-w-2xl">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-lime">Abasteça melhor</p>
              <h2 id="home-title" className="mt-3 text-3xl font-black leading-[1.05] tracking-tight sm:text-5xl">Tudo para o seu negócio continuar vendendo.</h2>
              <p className="mx-auto mt-4 max-w-lg text-sm font-medium leading-relaxed text-champagne sm:mx-0 sm:text-base">Encontre produtos, compare volumes e monte seu pedido com a praticidade de comprar pelo celular.</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3 sm:justify-start">
                <Link href="/produtos" className="inline-flex h-11 items-center gap-2 rounded-full bg-lime px-5 text-sm font-extrabold text-forest-deep transition-colors hover:bg-champagne focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-paper active:scale-95">Explorar catálogo <ArrowRight size={16} aria-hidden /></Link>
                <Link href="/contato" className="inline-flex h-11 items-center gap-2 rounded-full bg-wine px-5 text-sm font-extrabold text-paper ring-1 ring-champagne/50 transition-colors hover:bg-forest-deep focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-paper">Falar com o comercial</Link>
              </div>
            </div>
            <div aria-hidden className="absolute -right-14 -top-20 size-64 rounded-full border-[3rem] border-lime/30 sm:size-80" />
            <div aria-hidden className="absolute -bottom-28 right-24 size-52 rounded-full border-[2rem] border-champagne/15" />
          </div>
        </section>
        <SearchForm className="mx-auto w-full max-w-md md:hidden [&_input]:text-base" />
        <ul className="no-scrollbar mx-auto mt-4 flex w-fit max-w-full gap-4 overflow-x-auto pb-1 sm:gap-8">
          {departments.map((d) => {
            const Icon = iconFor(d.name);
            return (
              <li key={d.slug} className="shrink-0">
                <Link href="/produtos" className="group flex w-16 flex-col items-center gap-1.5 rounded-2xl p-1 text-xs font-bold transition-transform hover:-translate-y-1 hover:text-lime focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime sm:w-20">
                  <span className="grid size-14 place-items-center rounded-full bg-paper text-forest shadow-sm transition-all duration-200 group-hover:scale-110 group-hover:shadow-float group-active:scale-90 sm:size-16">
                    <Icon size={24} aria-hidden />
                  </span>
                  <span className="max-w-full truncate">{d.name.split(/[\s,]/)[0]}</span>
                </Link>
              </li>
            );
          })}
          <li className="shrink-0">
            <Link href="/produtos" className="group flex w-16 flex-col items-center gap-1.5 rounded-2xl p-1 text-xs font-bold transition-transform hover:-translate-y-1 hover:text-lime focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime sm:w-20">
              <span className="grid size-14 place-items-center rounded-full bg-white/15 text-white shadow-sm transition-all duration-200 group-hover:scale-110 group-hover:bg-white/25 group-hover:shadow-float group-active:scale-90 sm:size-16">
                <LayoutGrid size={24} aria-hidden />
              </span>
              Todas
            </Link>
          </li>
        </ul>
      </AppHeader>

      <main className={`${WRAP} pt-2`}>
        <HomeMarketplaceShowcase />

        <section className="relative isolate mt-8 overflow-hidden rounded-[2rem] bg-forest px-4 py-6 text-white shadow-float sm:rounded-[2.5rem] sm:px-7 sm:py-8" aria-labelledby="business-title">
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-cover bg-center"
            style={{
              backgroundImage: `linear-gradient(115deg, rgb(56 9 11 / 88%), rgb(56 9 11 / 68%) 52%, rgb(56 9 11 / 78%)), url("${DISTRIBUTION_CENTER_IMG}")`,
            }}
          />
          <div className="relative">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.14em] text-lime">Compra do seu jeito</p>
                <h2 id="business-title" className="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">Para cada tipo de operação</h2>
              </div>
              <Link href="/produtos" className="hidden items-center gap-1 text-sm font-bold text-white sm:inline-flex">Ver categorias <ArrowRight size={14} aria-hidden /></Link>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { icon: Store, label: "Mercados e lojas", text: "Reposição diária" },
                { icon: ChefHat, label: "Restaurantes", text: "Volume e variedade" },
                { icon: Building2, label: "Empresas", text: "Compra recorrente" },
                { icon: ShoppingBag, label: "Revendedores", text: "Preço por volume" },
              ].map(({ icon: Icon, label, text }) => (
                <Link key={label} href="/produtos" className="group rounded-3xl bg-paper/95 p-4 text-ink shadow-card ring-1 ring-white/50 backdrop-blur-sm transition-transform active:scale-[0.98] sm:p-5">
                  <span className="grid size-10 place-items-center rounded-2xl bg-lime-soft text-forest transition-colors group-hover:bg-lime"><Icon size={20} aria-hidden /></span>
                  <p className="mt-4 text-sm font-extrabold leading-tight">{label}</p>
                  <p className="mt-1 text-xs font-semibold text-muted">{text}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-3 sm:mt-10 sm:grid-cols-2 sm:gap-4" aria-label="Destaques">
          <Link
            href="/app/comprador"
            className="group relative flex min-h-32 items-center overflow-hidden rounded-3xl bg-gradient-to-br from-sand to-[#efc98c] p-5 shadow-card"
          >
            <div className="relative z-10 max-w-[62%]">
              <p className="text-lg font-extrabold leading-tight text-[#5c3a06]">Monte seu pedido</p>
              <p className="mt-1 text-xs font-semibold text-[#5c3a06]/70">Encontre o mix certo para a sua reposição.</p>
              <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-paper px-3 py-1 text-xs font-extrabold text-forest">
                Começar compra <ArrowUpRight size={13} aria-hidden />
              </span>
            </div>
            <Image
              src={ARROZ_IMG}
              alt=""
              width={140}
              height={140}
              unoptimized
              className="absolute -bottom-3 -right-2 size-32 rotate-6 object-contain mix-blend-multiply transition-transform duration-500 ease-out group-hover:scale-110 sm:size-36"
            />
          </Link>

          <Link
            href="/produtos"
            className="group relative flex min-h-32 items-center overflow-hidden rounded-3xl bg-gradient-to-br from-blush to-[#f4a9b6] p-5 shadow-card"
          >
            <div className="relative z-10 max-w-[62%]">
              <p className="text-lg font-extrabold leading-tight text-[#6d1830]">Ofertas para abastecer</p>
              <p className="mt-1 text-xs font-semibold text-[#6d1830]/70">Mais volume, mais eficiência no seu pedido.</p>
              <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-paper px-3 py-1 text-xs font-extrabold text-[#a02a4a]">
                Ver ofertas <ArrowUpRight size={13} aria-hidden />
              </span>
            </div>
            <Image
              src={CERVEJA_IMG}
              alt=""
              width={140}
              height={140}
              unoptimized
              className="absolute -bottom-3 -right-2 size-32 -rotate-6 object-contain mix-blend-multiply transition-transform duration-500 ease-out group-hover:scale-110 sm:size-36"
            />
          </Link>
        </section>

        <HomeBenefits />

        <section className="mt-10" aria-label="Atendimento e confiança">
          <article className="group relative isolate min-h-[320px] overflow-hidden rounded-3xl bg-forest text-white shadow-card sm:min-h-[360px]">
            <Image
              src="/images/fornecedores/operacao-abastecimento.png"
              alt="Profissionais selecionando ingredientes frescos em uma cozinha de restaurante"
              fill
              sizes="(max-width: 639px) 100vw, 1200px"
              className="absolute inset-0 -z-20 object-cover object-center transition-transform duration-700 group-hover:scale-105"
            />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-forest-deep/90 via-forest-deep/65 to-forest-deep/20" />
            <div className="flex min-h-[320px] max-w-2xl flex-col justify-center p-6 sm:min-h-[360px] sm:p-10">
              <p className="text-xs font-black uppercase tracking-[0.14em] text-lime">Para quem compra</p>
              <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Mercados, restaurantes e empresas.</h2>
              <p className="mt-3 max-w-xl text-sm font-medium leading-relaxed text-white/80 sm:text-base">Organize a reposição de mercearia, bebidas, limpeza e utilidades em um só catálogo.</p>
              <Link href="/quem-somos" className="mt-5 inline-flex w-fit items-center gap-1 text-sm font-extrabold text-lime hover:text-white">Conheça a Distribuidora <ArrowRight size={14} aria-hidden /></Link>
            </div>
          </article>
        </section>

        <section className="group mt-10 flex flex-col justify-between gap-5 rounded-[2rem] bg-wine p-6 text-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-float focus-within:-translate-y-1 focus-within:shadow-float sm:flex-row sm:items-center sm:p-8" aria-label="Área para empresas">
          <div className="max-w-xl"><p className="text-xs font-black uppercase tracking-[0.14em] text-lime">Compra profissional</p><h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Você compra para um negócio?</h2><p className="mt-2 text-sm font-medium leading-relaxed text-white/70">Tenha acesso a atendimento comercial, preço por volume, pedidos recorrentes e entrega para sua região.</p></div>
          <Link href="/compradores" className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-lime px-6 text-sm font-extrabold text-forest-deep outline-none transition-all duration-200 hover:bg-white hover:shadow-card focus-visible:ring-4 focus-visible:ring-lime/50 active:scale-95">Conhecer área empresarial <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" aria-hidden /></Link>
        </section>
      </main>
    </>
  );
}
