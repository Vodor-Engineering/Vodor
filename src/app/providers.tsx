"use client";

import { environmentManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";
import { ApiError } from "@/lib/api";
import { CART_KEY, useCart } from "@/lib/cart-store";

// Products and categories load in the browser from the API (lib/api.ts).
function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Keep what was loaded for a minute while the buyer moves between pages.
        staleTime: 60 * 1000,
        // A 4xx (a product that's gone) won't change on a retry; a network error or 5xx might.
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
  useEffect(() => {
    useCart.persist.rehydrate();
    // Keep the cart in step with other tabs.
    const onStorage = (e: StorageEvent) => e.key === CART_KEY && useCart.persist.rehydrate();
    addEventListener("storage", onStorage);
    return () => removeEventListener("storage", onStorage);
  }, []);

  return <QueryClientProvider client={getQueryClient()}>{children}</QueryClientProvider>;
}
