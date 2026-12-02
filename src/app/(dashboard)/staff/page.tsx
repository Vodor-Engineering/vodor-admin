import type { Metadata } from "next";
import { Suspense } from "react";
import StaffManager from "./staff-manager";

export const metadata: Metadata = { title: "Staff" };

export default function StaffPage() {
  return (
    <Suspense>
      <StaffManager />
    </Suspense>
  );
}
