import type { Metadata } from "next";
import { Suspense } from "react";
import InvoiceView from "./invoice-view";

export const metadata: Metadata = { title: "Invoice" };

// Outside the dashboard layout, so the sidebar never prints.
export default function InvoicePage() {
  return (
    <Suspense>
      <InvoiceView />
    </Suspense>
  );
}
