"use client";

import { useQuery } from "@tanstack/react-query";
import { meQuery } from "@/lib/api";
import { eyebrow, pageTitle } from "@/lib/styles";

// Placeholder home: the section pages (and their nav) arrive in later steps.
export default function Home() {
  const { data: me } = useQuery(meQuery);
  if (!me) return null; // the layout shows loading / redirects

  return (
    <section className="flex max-w-4xl flex-col gap-10">
      <header>
        <p className={eyebrow}>Dashboard</p>
        <h1 className={`${pageTitle} mt-2`}>Welcome, {me.name}</h1>
        <p className="mt-2 text-sm">
          {me.role === "owner" ? "Owner: full access, including staff." : "Staff"}
        </p>
      </header>

      <div className="border border-line bg-surface p-6 md:p-8">
        <h2 className="font-dosis text-lg font-light tracking-[0.08em] uppercase">Your sections</h2>
        <ul className="mt-4 flex flex-wrap gap-2 text-sm">
          {me.sections.map((s) => (
            <li key={s} className="rounded-full bg-sand px-4 py-1.5 text-sand-ink capitalize">
              {s}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
