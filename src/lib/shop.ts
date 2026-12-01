// Types and helpers shared by pages and components.
import type { Product, Variant } from "./api";

export type Options = Record<string, string>;

/** What the cart, the "Added to cart!" panel and checkout need to show a product. */
export type CartProduct = {
  title: string;
  price: number; // whole taka
  img: string;
  href: string;
  /** Option names in the shop's own order, the order the cart lists them in. */
  order: string[];
  variants: Variant[];
};

export type Catalog = Record<string, CartProduct>;

export const BRAND = "Vodor";

// Query strings, not path segments: the site is a static export, and products added in the admin
// must work without a rebuild.
export const productHref = (slug: string) => `/the-signature-collection/p?slug=${encodeURIComponent(slug)}`;
export const categoryHref = (slug: string) => `/the-signature-collection${slug ? `?category=${encodeURIComponent(slug)}` : ""}`;

export const collectionTitle = (category = "") => `${category ? category + " — " : ""}The Signature Collection – Linen & Tailored Menswear | ${BRAND} — ${BRAND}`;

/** For pages whose title depends on data loaded in the browser (static metadata can't know it). */
export const setTitle = (title: string) => {
  document.title = title;
};

export const money = (taka: number) => `৳${taka.toLocaleString("en-US")}`;

export const toCartProduct = (p: Product): CartProduct => ({
  title: p.title,
  price: p.price,
  img: p.images[0] ?? "",
  href: productHref(p.slug),
  order: p.options.map((o) => o.name),
  variants: p.variants,
});

/** The variant for these option choices, if the product is sold that way. */
export const variantOf = (p: CartProduct, attrs: Options) => p.variants.find((v) => p.order.every((k) => v.attrs[k] === attrs[k]));

/** How many of these option choices are in stock; 0 when the combination isn't sold. */
export const stockOf = (p: CartProduct, attrs: Options) => variantOf(p, attrs)?.stock ?? 0;
