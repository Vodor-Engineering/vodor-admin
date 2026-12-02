"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import LoadError from "@/components/load-error";
import { dashboardQuery, meQuery, type Dashboard, type Staff } from "@/lib/api";
import { dayOf, taka } from "@/lib/format";
import { eyebrow, pageTitle, sectionTitle } from "@/lib/styles";

export default function Home() {
  const { data: me } = useQuery(meQuery);
  if (!me) return null; // the layout shows loading / redirects

  return (
    <section className="flex flex-col gap-10">
      <header>
        <p className={eyebrow}>Dashboard</p>
        <h1 className={`${pageTitle} mt-2`}>Welcome, {me.name}</h1>
        <p className="mt-2 text-sm">
          {me.role === "owner" ? "Owner: full access, including staff." : "Staff"}
        </p>
      </header>

      {me.sections.includes("dashboard") ? (
        <Stats me={me} />
      ) : (
        <div className="rounded-xl border bg-card shadow-sm p-6 md:p-8">
          <h2 className={sectionTitle}>Your sections</h2>
          <ul className="mt-4 flex flex-wrap gap-2 text-sm">
            {me.sections.map((s) => (
              <li key={s} className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground capitalize">
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

type Card = { label: string; value: string; note: string; href?: string };

function Stats({ me }: { me: Staff }) {
  const res = useQuery(dashboardQuery);
  if (res.isPending) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (res.isError) return <LoadError error={res.error} retry={res.refetch} />;

  const d: Dashboard = res.data;
  // Only link to the pages this account can open.
  const link = (section: string, href: string) => (me.sections.includes(section) ? href : undefined);
  const today = dayOf(new Date()); // YYYY-MM-DD in Dhaka
  const groups: [string, Card[]][] = [
    [
      "To do",
      [
        { label: "Pending", value: `${d.orders.pending}`, note: "new orders to confirm", href: link("orders", "/orders?status=pending") },
        { label: "Processing", value: `${d.orders.processing}`, note: "confirmed, being packed", href: link("orders", "/orders?status=processing") },
        { label: "Shipped", value: `${d.orders.shipped}`, note: "with the courier, cash to collect", href: link("orders", "/orders?status=shipped") },
        { label: "Unread messages", value: `${d.unread_inquiries}`, note: "from the contact form", href: link("customers", "/messages?unread=true") },
      ],
    ],
    [
      "Sales",
      [
        { label: "Today", value: taka(d.today.sales), note: `${d.today.orders} orders, cancelled and returned left out`, href: link("reports", `/reports?from=${today}&to=${today}`) },
        { label: "This month", value: taka(d.month.sales), note: `${d.month.orders} orders, ${taka(d.month.revenue)} collected`, href: link("reports", `/reports?from=${today.slice(0, 8)}01&to=${today}`) },
      ],
    ],
    [
      "All time",
      [
        { label: "Sales", value: taka(d.orders.sales), note: `${d.orders.total - d.orders.cancelled - d.orders.returned} orders, cancelled and returned left out`, href: link("reports", "/reports") },
        { label: "Revenue", value: taka(d.orders.revenue), note: `cash collected from ${d.orders.completed} completed orders`, href: link("reports", "/reports") },
        { label: "Cancelled", value: `${d.orders.cancelled}`, note: `orders, and ${d.orders.returned} returned`, href: link("orders", "/orders?status=cancelled") },
      ],
    ],
    [
      "Catalog",
      [
        { label: "Products", value: `${d.products.active}`, note: `on the shop, of ${d.products.total}`, href: link("products", "/products") },
        { label: "Out of stock", value: `${d.stock.out}`, note: "variants", href: link("inventory", "/inventory?level=out") },
        { label: "Low stock", value: `${d.stock.low}`, note: "variants with 5 or fewer left", href: link("inventory", "/inventory?level=low") },
      ],
    ],
  ];

  return (
    <div className="flex flex-col gap-8">
      {groups.map(([title, cards]) => (
        <div key={title}>
          <h2 className={sectionTitle}>{title}</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
            {cards.map((c) => {
              const body = (
                <>
                  <span className="text-sm font-medium text-muted-foreground">{c.label}</span>
                  <span className="text-2xl font-bold text-foreground">{c.value}</span>
                  <span className="text-xs text-muted-foreground">{c.note}</span>
                </>
              );
              const box = "flex h-full flex-col gap-1 rounded-xl border bg-card shadow-sm p-5";
              return (
                <li key={c.label}>
                  {c.href ? (
                    <Link href={c.href} className={`${box} transition-colors hover:border-primary`}>
                      {body}
                    </Link>
                  ) : (
                    <div className={box}>{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
