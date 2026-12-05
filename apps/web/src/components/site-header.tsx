import Link from "next/link";
import { HeaderAccount } from "@/components/header-account";

/** Sticky header shared by every page: brand home link, optional extra content and the account entry. */
export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <div className="sticky top-0 z-40 border-b-2 border-slate-200/80 bg-white/90 backdrop-blur">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link className="flex items-center gap-2.5" href="/">
          <span className="brand-mark" aria-hidden="true">P</span>
          <span className="text-[17px] font-extrabold tracking-tight">
            <span className="hidden sm:inline">Platforma Nauki Prawa Jazdy</span>
            <span className="sm:hidden">Prawo jazdy</span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          {children}
          <HeaderAccount />
        </div>
      </header>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t-2 border-slate-200 px-4 py-6 text-center text-sm text-slate-600">
      © 2026 · Projekt w budowie · <Link className="font-semibold underline underline-offset-4 hover:text-slate-950" href="/dane">Jak przechowujemy dane</Link>
    </footer>
  );
}
