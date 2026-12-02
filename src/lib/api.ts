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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API + path, init);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body?.error?.message ?? "Something went wrong.");
  return body.data;
}
const get = <T>(path: string) => request<T>(path);
const post = <T>(path: string, data: unknown) =>
  request<T>(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });

/** What to show when a call fails: the API's own message, or that it couldn't be reached. */
export const failMessage = (e: unknown) =>
  e instanceof ApiError ? e.message : "We couldn't reach the shop. Check your connection and try again.";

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

export type Zone = { name: string; fee: number }; // fee in whole taka
export type Settings = { store_name: string; phone: string; checkout_open: boolean; shipping_zones: Zone[] };

/** The store's settings: whether it takes orders, and where it delivers for how much. */
export const siteQuery = queryOptions({
  queryKey: ["site"],
  queryFn: () => get<{ settings: Settings }>("/v1/site").then((d) => d.settings),
});

/** A cash-on-delivery order. The API prices it; the shop only says what and how many. */
export type Checkout = {
  name: string;
  phone: string;
  address: string;
  zone: string;
  note: string;
  coupon_code: string;
  items: { variant_id: string; quantity: number }[];
};
export type Quote = { subtotal: number; discount: number; shipping_fee: number; total: number; coupon_code: string };

/** Prices a cart without placing it: zone and coupon_code may be "". */
export const quote = (c: Pick<Checkout, "items" | "zone" | "coupon_code">) =>
  post<{ quote: Quote }>("/v1/orders/quote", c).then((d) => d.quote);

export const quoteQuery = (c: Pick<Checkout, "items" | "zone" | "coupon_code">) =>
  queryOptions({ queryKey: ["quote", c], queryFn: () => quote(c) });

export const placeOrder = (c: Checkout) =>
  post<{ order: { number: number; total: number } }>("/v1/orders", c).then((d) => d.order);

export type OrderStatus = "pending" | "processing" | "shipped" | "completed" | "cancelled" | "returned";
/** An order as its buyer sees it: no address, notes or staff names. */
export type Tracked = {
  number: number;
  status: OrderStatus;
  created_at: string;
  zone: string;
  items: { id: string; title: string; attrs: Record<string, string>; image: string; price: number; quantity: number }[];
  subtotal: number;
  discount: number;
  shipping_fee: number;
  total: number;
  history: { status: OrderStatus; at: string }[]; // oldest first
};
const final: OrderStatus[] = ["completed", "cancelled", "returned"];

/** Order number for the phone it was placed with; asks again every 20 s until the order is final. */
export const trackQuery = (number: number, phone: string) =>
  queryOptions({
    queryKey: ["track", number, phone],
    queryFn: () => post<{ order: Tracked }>("/v1/orders/track", { number, phone }).then((d) => d.order),
    refetchInterval: (q) => (q.state.data && final.includes(q.state.data.status) ? false : 20_000),
    retry: (n, e) => !(e instanceof ApiError && e.status < 500) && n < 2, // a miss is an answer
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
