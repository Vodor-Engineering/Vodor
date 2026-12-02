import { expect, test as setup, type APIResponse } from "@playwright/test";

// The catalog the shop specs expect, added once per run through the admin API, the way staff add it.
// Photos are the shop's own files in public/img.
const photos = (slug: string, n: number) => Array.from({ length: n }, (_, i) => `/img/p/${slug}-${i}.webp`);
const each = (stock: number) => (attrs: Record<string, string>) => ({ attrs, stock });

setup("seed the catalog", async ({ playwright }) => {
  const api = await playwright.request.newContext({
    baseURL: "http://127.0.0.1:8080",
    extraHTTPHeaders: { Origin: "http://localhost:3001" },
  });
  const data = async (res: APIResponse) => {
    expect(res.ok(), await res.text()).toBe(true);
    return (await res.json()).data;
  };
  await data(await api.post("/v1/admin/auth/login", { data: { email: "owner@e2e.test", password: "e2e-password-123" } }));
  await data(
    await api.put("/v1/admin/settings", {
      data: {
        store_name: "Vodor",
        checkout_open: true,
        shipping_zones: [
          { name: "Inside Dhaka", fee: 60 },
          { name: "Outside Dhaka", fee: 120 },
        ],
      },
    }),
  );
  await data(
    await api.post("/v1/admin/coupons", {
      data: { code: "WELCOME10", kind: "percent", value: 10, active: true, max_uses: null, starts_at: null, ends_at: null },
    }),
  );

  const category = async (name: string, slug: string, position: number) =>
    (await data(await api.post("/v1/admin/categories", { data: { name, slug, position } }))).category.id;
  const linen = await category("Coastal Linen", "coastal-linen", 1);
  const tailored = await category("Tailored Minimal", "tailored-minimal", 2);
  const accessories = await category("Accessories", "accessories", 3);

  const sizes = ["Small", "Medium", "Large"];
  const products = [
    {
      category_id: tailored,
      title: "Clair Linen Trousers",
      slug: "clair-linen-trousers",
      price: 12000,
      options: [
        { name: "Color", values: ["Clair", "Gris Olive"] },
        { name: "Size", values: sizes },
      ],
      images: photos("clair-linen-trousers", 4),
      variants: ["Clair", "Gris Olive"].flatMap((Color) => sizes.map((Size) => ({ Color, Size }))).map(each(5)),
    },
    {
      category_id: linen,
      title: "Rive Linen Shirt",
      slug: "rive-linen-shirt",
      price: 8000,
      options: [{ name: "Size", values: sizes }],
      images: photos("rive-linen-shirt", 4),
      // Small is sold out.
      variants: sizes.map((Size) => ({ attrs: { Size }, stock: Size === "Small" ? 0 : 5 })),
    },
    {
      category_id: accessories,
      title: "Clair Suede Belt",
      slug: "clair-suede-belt",
      price: 7000,
      options: [],
      images: photos("clair-suede-belt", 3),
      variants: [{ attrs: {}, stock: 1 }],
    },
    {
      category_id: accessories,
      title: "Brun Leather Card Holder",
      slug: "brun-leather-card-holder",
      price: 5000,
      options: [],
      images: photos("brun-leather-card-holder", 4),
      variants: [{ attrs: {}, stock: 1 }],
    },
  ];
  for (const p of products) {
    await data(await api.post("/v1/admin/products", { data: { ...p, description: `<p><em>${p.title}</em>, in our own words.</p>`, active: true } }));
  }
  await api.dispose();
});
