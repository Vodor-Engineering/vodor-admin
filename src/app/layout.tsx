import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Providers from "./providers";
import "./globals.css";

// Inter, as in the vent-sports admin this theme comes from.
const inter = Inter({ subsets: ["latin"], variable: "--ff-inter" });

export const metadata: Metadata = {
  title: { default: "Vodor Admin", template: "%s · Vodor Admin" },
  // Staff-only app: keep it out of search engines.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      {/* Browser extensions add attributes to <body>; don't report those as hydration errors. */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
