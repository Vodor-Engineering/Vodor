import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CartProduct } from "./shop";

// The store saves to window.localStorage, and Node has no window: lend it an in-memory one first.
const saved = new Map<string, string>();
vi.stubGlobal("window", {
  localStorage: { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v), removeItem: (k: string) => saved.delete(k) },
});
const { CART_KEY, cartCount, useCart } = await import("./cart-store");

const shirt: CartProduct = {
  title: "Rive Linen Shirt",
  price: 8000,
  img: "",
  href: "",
  order: ["Size"],
  variants: [
    { id: "s", attrs: { Size: "Small" }, stock: 0 },
    { id: "m", attrs: { Size: "Medium" }, stock: 3 },
  ],
};
const cart = () => useCart.getState();

beforeEach(() => {
  saved.clear();
  useCart.setState({ lines: [] });
});

describe("cart store", () => {
  it("adds to the same line for the same options, up to the stock", () => {
    expect(cart().add("rive", shirt, { Size: "Medium" }, 2)).toEqual({ Size: "Medium" });
    expect(cart().add("rive", shirt, { Size: "Medium" }, 1)).not.toBeNull();
    expect(cart().add("rive", shirt, { Size: "Medium" }, 1)).toBeNull(); // 4 > 3 in stock
    expect(cart().add("rive", shirt, { Size: "Small" }, 1)).toBeNull(); // sold out
    expect(cart().lines).toEqual([{ s: "rive", a: { Size: "Medium" }, q: 3 }]);
    expect(cartCount(cart().lines)).toBe(3);
  });

  it("saves the lines to localStorage", () => {
    cart().add("rive", shirt, { Size: "Medium" }, 1);
    expect(JSON.parse(saved.get(CART_KEY)!).state).toEqual({ lines: [{ s: "rive", a: { Size: "Medium" }, q: 1 }] });
  });

  it("clears every line once the order is placed", () => {
    cart().add("rive", shirt, { Size: "Medium" }, 1);
    cart().clear();
    expect(cart().lines).toEqual([]);
    expect(JSON.parse(saved.get(CART_KEY)!).state.lines).toEqual([]);
  });

  it("drops lines whose product or options are gone", () => {
    useCart.setState({
      lines: [
        { s: "rive", a: { Size: "Medium" }, q: 1 },
        { s: "rive", a: { Size: "Huge" }, q: 1 },
        { s: "gone", a: {}, q: 1 },
      ],
    });
    cart().prune({ rive: shirt });
    expect(cart().lines).toEqual([{ s: "rive", a: { Size: "Medium" }, q: 1 }]);
  });

  it("keeps only well-formed lines from storage", async () => {
    const good = { s: "rive", a: { Size: "Medium" }, q: 2 };
    saved.set(CART_KEY, JSON.stringify({ state: { lines: [good, { s: "x", a: {}, q: 0 }, { s: 1 }, null, { s: "y", a: { Size: 5 }, q: 1 }] }, version: 0 }));
    await useCart.persist.rehydrate();
    expect(cart().lines).toEqual([good]);
    expect(cart().hydrated).toBe(true);
  });
});
