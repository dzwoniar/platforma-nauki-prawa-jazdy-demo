import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Dashboard } from "@/components/learn/dashboard";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { WarmUp } from "@/components/warm-up";
import { categoryFromSlug } from "@/lib/material-catalog";
import { categoryParams } from "@/lib/static-params";

export const generateStaticParams = categoryParams;

type Params = { params: Promise<{ kategoria: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const category = categoryFromSlug((await params).kategoria);
  return { title: category ? `Kategoria ${category} — Platforma Nauki Prawa Jazdy` : "Nie znaleziono" };
}

export default async function CategoryPage({ params }: Params) {
  const category = categoryFromSlug((await params).kategoria);
  if (!category) notFound();
  return (
    <main className="min-h-screen overflow-x-clip">
      <WarmUp />
      <SiteHeader />
      <Dashboard category={category} />
      <SiteFooter />
    </main>
  );
}
