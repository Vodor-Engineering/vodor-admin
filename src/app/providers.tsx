"use client";

import { environmentManager, MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ApiError, isUnauthenticated } from "@/lib/api";

// Any 401 means the session ended (it expired, was logged out elsewhere, the password changed or the
// account was disabled), so start again at login. A full load drops this session's cached data.
const onError = (error: Error) => {
  if (isUnauthenticated(error) && window.location.pathname !== "/login") window.location.replace("/login");
};

function makeQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        // A 4xx (no access, bad input) won't change on retry: show it at once.
        retry: (failures, error) => !(error instanceof ApiError && error.status < 500) && failures < 3,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;
function getQueryClient() {
  if (environmentManager.isServer()) return makeQueryClient();
  // Reuse one client in the browser, so a suspended first render doesn't throw it away.
  return (browserQueryClient ??= makeQueryClient());
}

export default function Providers({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={getQueryClient()}>{children}</QueryClientProvider>;
}
