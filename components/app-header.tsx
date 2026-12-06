import Image from "next/image";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ListButton } from "@/components/list-button";
import { SearchForm } from "@/components/search-form";
import { WRAP } from "@/lib/ui";

const THEME = {
  forest: "bg-forest",
  terra: "bg-wine",
  plum: "bg-plum",
  wine: "bg-wine",
} as const;

export type HeaderTheme = keyof typeof THEME;

type Props = {
  /** Variação do cabeçalho dentro da paleta institucional. */
  theme?: HeaderTheme;
  title?: string;
  /** Mostra o botão voltar apontando para esta rota. */
  backHref?: string;
  /** Troca o título pela barra de busca. */
  search?: boolean;
  /** Exibe a assinatura Provisio à esquerda da busca na home. */
  showBrand?: boolean;
  /** A busca da home tem outra posição em telas abaixo de md. */
  desktopSearchOnly?: boolean;
  /** Hide legacy shopping-list shortcut on the new marketplace public pages. */
  showListButton?: boolean;
  query?: string;
  children?: React.ReactNode;
};

/** Cabeçalho colorido com base curva, estilo do app de referência. Conteúdo extra entra abaixo da barra. */
export function AppHeader({ theme = "forest", title, backHref, search, showBrand = false, desktopSearchOnly = false, query, children, showListButton = true }: Props) {
  return (
    <header className={`${THEME[theme]} relative overflow-hidden text-white`}>
      <div className={`${WRAP} pt-[calc(env(safe-area-inset-top)+0.9rem)]`}>
        <div className={`flex items-center ${showBrand ? "gap-2 max-[359px]:gap-1.5 sm:gap-5 lg:gap-8" : "gap-3"}${desktopSearchOnly ? " max-md:justify-between" : ""}`}>
          {backHref ? (
            <Link
              href={backHref}
              aria-label="Voltar"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-white/15 transition-colors hover:bg-white/25"
            >
              <ChevronLeft size={22} aria-hidden />
            </Link>
          ) : !search ? (
            <span aria-hidden className="size-11 shrink-0" />
          ) : null}

          {search && showBrand ? (
            <Link href="/" className="grid min-h-11 w-[clamp(5.5rem,27vw,7.5rem)] shrink-0 place-items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne max-[359px]:w-[4.75rem] sm:w-40 lg:w-48">
              <Image
                src="/images/provisio/marca-dourada.webp"
                alt="Provisio Comércio e Distribuição"
                width={512}
                height={192}
                loading="eager"
                unoptimized
                className="h-auto w-full"
              />
            </Link>
          ) : null}

          {search ? (
            <SearchForm
              defaultValue={query}
              className={`${showBrand ? "min-w-0 flex-1 lg:mr-auto lg:max-w-2xl" : "flex-1 lg:mx-auto lg:max-w-2xl"}${desktopSearchOnly ? " hidden md:flex" : ""}`}
            />
          ) : (
            <h1 className="flex-1 truncate text-center text-lg font-extrabold tracking-tight">{title}</h1>
          )}

          {showListButton ? <ListButton /> : <span aria-hidden className="size-11 shrink-0" />}
        </div>
        {children}
      </div>
      {/* Base curva: elipse da cor do fundo sobre a faixa colorida. */}
      <div
        aria-hidden
        className="mt-5 h-6 bg-canvas sm:h-8"
        style={{ borderRadius: "50% 50% 0 0 / 100% 100% 0 0", marginInline: "-6%" }}
      />
    </header>
  );
}
