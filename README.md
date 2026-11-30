# vodor-admin

Staff admin for the Vodor shop. Next.js 16 (App Router), Tailwind CSS 4, TanStack Query, TanStack Table, Zustand, pnpm.
It will talk to the Go API in `../vodor-backend`.

```
pnpm install
pnpm dev     # http://localhost:3001 (the shop uses 3000)
pnpm check   # lint, typecheck, build, Playwright e2e
```

- `src/app/providers.tsx` holds the TanStack Query client.
- `e2e/` holds the Playwright tests; they run against `next start` on port 3001.
