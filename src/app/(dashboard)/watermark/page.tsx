import type { Metadata } from "next";
import WatermarkView from "./watermark-view";

export const metadata: Metadata = { title: "Watermark" };

export default function WatermarkPage() {
  return <WatermarkView />;
}
