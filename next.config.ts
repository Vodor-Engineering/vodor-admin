import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Every admin page waits for the login check in the browser (the cookie belongs to the API),
    // so Next can't prerender past it and flags each page as a "dropped segment". Only check
    // pages that export `instant` themselves.
    instantInsights: { validationLevel: "manual-warning" },
  },
  // Bottom-left (the default) covers the sidebar's Log out button.
  devIndicators: { position: "bottom-right" },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
