import type { Metadata } from "next";
import { Suspense } from "react";
import PagesView from "./pages-view";

export const metadata: Metadata = { title: "Pages" };

export default function PagesPage() {
  return (
    <Suspense>
      <PagesView />
    </Suspense>
  );
}
