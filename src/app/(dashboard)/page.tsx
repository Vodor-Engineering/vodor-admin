"use client";

import { useQuery } from "@tanstack/react-query";
import { meQuery } from "@/lib/api";

// Placeholder home: the section pages (and their nav) arrive in later steps.
export default function Home() {
  const { data: me } = useQuery(meQuery);
  if (!me) return null; // the layout shows loading / redirects

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Welcome, {me.name}</h1>
      <p className="text-sm text-neutral-500">
        {me.role === "owner" ? "Owner: full access, including staff." : "Staff"}
      </p>
      <div>
        <h2 className="mb-2 text-sm font-medium">Your sections</h2>
        <ul className="flex flex-wrap gap-2 text-sm">
          {me.sections.map((s) => (
            <li key={s} className="rounded-md border border-neutral-300 px-2 py-1 capitalize dark:border-neutral-700">
              {s}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
