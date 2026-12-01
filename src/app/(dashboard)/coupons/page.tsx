import type { Metadata } from "next";
import { Suspense } from "react";
import CouponsView from "./coupons-view";

export const metadata: Metadata = { title: "Coupons" };

export default function CouponsPage() {
  return (
    <Suspense>
      <CouponsView />
    </Suspense>
  );
}
