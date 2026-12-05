import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonPlayer } from "@/components/learn/lesson-player";
import { WarmUp } from "@/components/warm-up";
import { categoryFromSlug } from "@/lib/material-catalog";

type Params = { params: Promise<{ kategoria: string; lekcja: string }> };

export const metadata: Metadata = { title: "Lekcja — Platforma Nauki Prawa Jazdy" };

export default async function LessonPage({ params }: Params) {
  const { kategoria, lekcja } = await params;
  const category = categoryFromSlug(kategoria);
  if (!category || !/^[a-z0-9-]{1,80}$/.test(lekcja)) notFound();
  return (
    <main className="min-h-screen overflow-x-clip bg-white">
      <WarmUp />
      <LessonPlayer category={category} lessonId={lekcja} />
    </main>
  );
}
