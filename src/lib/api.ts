// The shop's data, loaded live from vodor-backend's public /v1 API in the browser.
import { queryOptions, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { useCart } from "./cart-store";
import { toCartProduct, type Catalog } from "./shop";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(API + path);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body?.error?.message ?? "Something went wrong.");
  return body.data;
}

export type Variant = { id: string; attrs: Record<string, string>; stock: number };
export type Product = {
  id: string;
  slug: string;
  title: string;
  /** HTML from the admin editor, sanitized by the API. */
  description: string;
  price: number; // whole taka
  options: { name: string; values: string[] }[];
  /** Full photo URLs; the first is the cover. */
  images: string[];
  variants: Variant[];
};
export type Category = { id: string; slug: string; name: string };

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  queryFn: () => get<{ categories: Category[] }>("/v1/categories").then((d) => d.categories),
});

/** The active products, newest first: all of them, or one category's. */
export const productsQuery = (category = "") =>
  queryOptions({
    queryKey: ["products", category],
    queryFn: () => get<{ products: Product[] }>(`/v1/products${category ? `?category=${encodeURIComponent(category)}` : ""}`).then((d) => d.products),
  });

export const productQuery = (slug: string) =>
  queryOptions({
    queryKey: ["product", slug],
    queryFn: () => get<{ product: Product }>(`/v1/products/${encodeURIComponent(slug)}`).then((d) => d.product),
  });

/** What the cart and checkout show for each product still on sale; undefined while it loads. */
export function useCatalog() {
  const q = useQuery(productsQuery());
  const catalog = useMemo<Catalog | undefined>(() => q.data && Object.fromEntries(q.data.map((p) => [p.slug, toCartProduct(p)])), [q.data]);
  // Once both the saved cart and the products are in, forget what can't be bought, so the header's
  // count agrees with the cart.
  const hydrated = useCart((s) => s.hydrated);
  useEffect(() => {
    if (catalog && hydrated) useCart.getState().prune(catalog);
  }, [catalog, hydrated]);
  return { catalog, failed: q.isError, retry: q.refetch };
}
