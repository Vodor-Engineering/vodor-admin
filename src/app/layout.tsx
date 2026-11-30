import type { Metadata } from "next";
import { Dosis, Hanken_Grotesk, Italiana } from "next/font/google";
import Providers from "./providers";
import "./globals.css";

// The shop's fonts: Hanken Grotesk for text, Dosis for headings, Italiana for the wordmark.
const dosis = Dosis({ subsets: ["latin"], variable: "--ff-dosis" });
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--ff-hanken" });
const italiana = Italiana({ weight: "400", subsets: ["latin"], variable: "--ff-italiana" });

export const metadata: Metadata = {
  title: { default: "Vodor Admin", template: "%s · Vodor Admin" },
  // Staff-only app: keep it out of search engines.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${dosis.variable} ${hanken.variable} ${italiana.variable} h-full antialiased`}>
      {/* Browser extensions add attributes to <body>; don't report those as hydration errors. */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
