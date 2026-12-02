import { expect, test, type Page } from "@playwright/test";

const ROUTES = [
  ["/", "Vodor — Premium Linen Menswear"],
  ["/the-signature-collection", "The Signature Collection – Linen & Tailored Menswear | Vodor — Vodor"],
  ["/the-signature-collection?category=accessories", "Accessories — The Signature Collection – Linen & Tailored Menswear | Vodor — Vodor"],
  ["/the-signature-collection/p?slug=clair-linen-trousers", "Clair Linen Trousers — Vodor"],
  ["/our-policy", "OUR POLICY — Vodor"],
  ["/cart", "Vodor"],
  ["/track-order", "TRACK ORDER — Vodor"],
] as const;

// Fails the test on any page error or console error (hydration mismatches show up here).
const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !m.text().includes("youtube") && errors.push(m.text()));
  return errors;
};

const isPhone = (page: Page) => page.viewportSize()!.width < 768;

for (const [path, title] of ROUTES) {
  test(`${path} renders without errors`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.locator("footer.ftr")).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });
}

test("adds a product with options and shows it in the cart", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/the-signature-collection/p?slug=clair-linen-trousers");
  const add = page.getByRole("button", { name: "Add To Cart" });

  await add.click();
  await expect(page.getByRole("alertdialog")).toContainText("Please select the Color and Size options.");
  await page.getByRole("button", { name: "Okay" }).click();
  await expect(page.getByRole("alertdialog")).toBeHidden();

  await page.locator("label", { hasText: "Clair" }).first().click();
  await page.locator("label", { hasText: "Medium" }).click();
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await add.click();

  const panel = page.getByRole("dialog", { name: "Added to cart!" });
  await expect(panel).toContainText("Clair Linen Trousers");
  await expect(panel).toContainText("৳24,000");
  await expect(panel).toContainText("Clair Medium · 2x"); // in the order staff listed the options
  await expect(page.locator(".hdr .cart")).toHaveAccessibleName("Cart, 2 items");

  await panel.getByRole("link", { name: "View Cart (2)" }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.locator(".crow")).toHaveCount(1);
  await expect(page.locator(".crow")).toContainText("Size: Medium");
  await expect(page.locator(".crow")).toContainText("Color: Clair");
  await expect(page.locator(".csub b")).toHaveText("৳24,000");

  // The cart survives a reload.
  await page.reload();
  await expect(page.locator(".csub b")).toHaveText("৳24,000");
  expect(errors).toEqual([]);
});

test("respects the stock limit on one-of-a-kind items", async ({ page }) => {
  await page.goto("/the-signature-collection/p?slug=clair-suede-belt");
  const add = page.getByRole("button", { name: "Add To Cart" });
  await expect(page.locator(".qty")).toHaveCount(0);
  await add.click();
  await page.getByRole("dialog", { name: "Added to cart!" }).getByRole("button", { name: "Close" }).click();
  await expect(add).toHaveText("Add To Cart");
  await add.click();
  await expect(page.getByRole("alertdialog")).toContainText("Sorry, we only have 1 of that item available.");
});

test("won't add a sold-out size", async ({ page }) => {
  await page.goto("/the-signature-collection/p?slug=rive-linen-shirt");
  await page.locator("label", { hasText: "Small" }).click();
  await page.getByRole("button", { name: "Add To Cart" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Sorry, that item is sold out.");
  await expect(page.locator(".hdr .cart")).toHaveAccessibleName("Cart, 0 items");
});

test("changes quantities and empties the cart", async ({ page }) => {
  await page.goto("/the-signature-collection/p?slug=rive-linen-shirt");
  await page.locator("label", { hasText: "Large" }).click();
  await page.getByRole("button", { name: "Add To Cart" }).click();
  await expect(page.getByRole("dialog", { name: "Added to cart!" })).toBeVisible();

  await page.goto("/cart");
  const row = page.locator(".crow");
  await row.getByRole("button", { name: "Increase quantity" }).click();
  await expect(row.locator("input")).toHaveValue("2");
  await expect(page.locator(".csub b")).toHaveText("৳16,000");
  await row.getByRole("button", { name: "Decrease quantity" }).click();
  await expect(row.getByRole("button", { name: "Decrease quantity" })).toBeDisabled();
  await row.getByRole("button", { name: "Remove Rive Linen Shirt" }).click();
  await expect(page.getByText("You have nothing in your shopping cart.")).toBeVisible();
  await expect(page.locator(".hdr .cart")).toHaveAccessibleName("Cart, 0 items");
});

test("drops cart lines that can't be bought any more", async ({ page }) => {
  await page.goto("/");
  // As a cart saved before staff took a product off sale and removed a size.
  const lines = [
    { s: "rive-linen-shirt", a: { Size: "Medium" }, q: 1 },
    { s: "retired-piece", a: {}, q: 2 },
    { s: "rive-linen-shirt", a: { Size: "XXL" }, q: 1 },
  ];
  await page.evaluate((l) => localStorage.setItem("vodor-cart", JSON.stringify({ state: { lines: l }, version: 0 })), lines);
  await page.goto("/cart");
  await expect(page.locator(".crow")).toHaveCount(1);
  await expect(page.locator(".crow")).toContainText("Size: Medium");
  await expect(page.locator(".hdr .cart")).toHaveAccessibleName("Cart, 1 item");
  await page.reload();
  await expect(page.locator(".hdr .cart")).toHaveAccessibleName("Cart, 1 item");
});

test("checkout places a cash-on-delivery order, and the buyer can track it", async ({ page, playwright }) => {
  await page.goto("/checkout");
  await expect(page).toHaveURL(/\/cart$/); // empty cart goes back

  await page.goto("/the-signature-collection/p?slug=brun-leather-card-holder");
  await page.getByRole("button", { name: "Add To Cart" }).click();
  await page.getByRole("dialog", { name: "Added to cart!" }).getByRole("link", { name: "Checkout" }).click();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page).toHaveTitle("Vodor | Secure Checkout");
  await expect(page.locator(".ckitems")).toContainText("Brun Leather Card Holder");
  await expect(page.locator(".cksum .cktot")).toHaveText("৳5,000");
  await expect(page.getByText("Checkout is closed")).toHaveCount(0); // the store takes orders
  await page.getByRole("button", { name: "Remove Brun Leather Card Holder" }).click();
  await expect(page).toHaveURL(/\/cart$/);

  // Nobody else's test buys this colour and size.
  await page.goto("/the-signature-collection/p?slug=clair-linen-trousers");
  await page.locator("label", { hasText: "Gris Olive" }).click();
  await page.locator("label", { hasText: "Large" }).click();
  await page.getByRole("button", { name: "Add To Cart" }).click();
  await page.getByRole("dialog", { name: "Added to cart!" }).getByRole("link", { name: "Checkout" }).click();
  await expect(page.locator(".cksum .cktot")).toHaveText("৳12,000");

  const phone = page.getByLabel("Phone", { exact: true });
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#ck-err")).toHaveText("Enter your phone number.");
  await phone.fill("12345");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#ck-err")).toHaveText("Enter a valid Bangladeshi mobile number, like 01712345678.");
  await phone.fill("01712 345678");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator(".ckemv").first()).toHaveText("01712 345678");
  await expect(page.getByLabel("First Name")).toBeFocused();

  // The API checks the code and prices the discount.
  await page.getByRole("button", { name: "Discount or gift card" }).click();
  const code = page.getByPlaceholder("Gift or Discount Code");
  await code.fill("SAVE10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator(".ckdmsg")).toHaveText("This discount code isn't valid.");
  await code.fill("welcome10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator(".cksum")).toContainText("Discount (WELCOME10)");
  await expect(page.locator(".cksum .cktot")).toHaveText("৳10,800");

  const delivery = page.locator("#ck-del");
  await delivery.getByRole("button", { name: "Continue" }).click();
  await expect(delivery.getByRole("alert")).toHaveText("Enter your first name.");
  await page.getByLabel("First Name").fill("Rahim");
  await page.getByLabel("Address").fill("House 1, Road 2, Dhanmondi");
  await delivery.getByRole("button", { name: "Continue" }).click();
  await expect(delivery.getByRole("alert")).toHaveText("Choose a delivery area.");
  await page.getByRole("radio", { name: /Inside Dhaka/ }).check();
  await expect(page.locator(".cksum .cktot")).toHaveText("৳10,860"); // 12,000 − 1,200 + 60
  await delivery.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Cash on delivery: pay when your order arrives.")).toBeVisible();

  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "Thank you for your order" })).toBeFocused();
  await expect(page.locator(".ckemv")).toContainText(/Order #\d+ is placed\. We'll call 01712 345678 to confirm it, and you pay ৳10,860/);
  const number = (await page.locator(".ckemv").textContent())!.match(/Order #(\d+)/)![1];
  await expect(page.getByRole("link", { name: "Track this order" })).toHaveAttribute(
    "href",
    `/track-order#number=${number}&phone=01712%20345678`,
  );
  await page.getByRole("link", { name: "Continue shopping" }).click();
  await expect(page.locator(".hdr .cart")).toHaveAccessibleName("Cart, 0 items");

  // From the footer, by number and phone.
  await page.getByRole("link", { name: "TRACK ORDER" }).click();
  await expect(page).toHaveURL(/\/track-order$/);
  await page.getByLabel("Order number").fill(`#${number}`);
  await page.getByLabel("Phone").fill("01712345678");
  await page.getByRole("button", { name: "Track Order" }).click();
  await expect(page.getByRole("heading", { name: `Order #${number}: Placed` })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`#number=${number}&phone=01712345678$`)); // a bookmark, not sent to the server
  await expect(page.locator(".tord .crow")).toContainText("Clair Linen Trousers");
  await expect(page.locator(".ttot")).toContainText("৳10,860");

  // Staff confirm it: the page says so (it asks again every 20 s; a reload is quicker here).
  const admin = await playwright.request.newContext({
    baseURL: "http://127.0.0.1:8080",
    extraHTTPHeaders: { Origin: "http://localhost:3001" },
  });
  expect((await admin.post("/v1/admin/auth/login", { data: { email: "owner@e2e.test", password: "e2e-password-123" } })).ok()).toBe(true);
  const { orders } = (await (await admin.get(`/v1/admin/orders?q=%23${number}`)).json()).data;
  expect((await admin.put(`/v1/admin/orders/${orders[0].id}/status`, { data: { status: "processing" } })).ok()).toBe(true);
  await admin.dispose();
  await page.reload();
  await expect(page.getByRole("heading", { name: `Order #${number}: Confirmed` })).toBeVisible();
  await expect(page.locator(".tsteps li")).toHaveCount(2);

  await page.getByLabel("Phone").fill("01812345678");
  await page.getByRole("button", { name: "Track Order" }).click();
  await expect(page.locator(".trk").getByRole("alert")).toHaveText("No order matches that number and phone.");

  await page.locator(".trk").getByRole("link", { name: "Close" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("FAQ answers open and close", async ({ page }) => {
  await page.goto("/the-signature-collection");
  const q = page.getByRole("button", { name: "What materials does Vodor use?" });
  await q.click();
  await expect(q).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("full-grain leather")).toBeVisible();
  await q.click();
  await expect(q).toHaveAttribute("aria-expanded", "false");
});

test("phone menu and category picker navigate", async ({ page }) => {
  test.skip(!isPhone(page), "phone layout only");
  await page.goto("/");
  await page.getByRole("button", { name: "Open Menu" }).click();
  await expect(page.locator("body")).toHaveClass(/menu-open/);
  await page.locator(".menu").getByRole("link", { name: "THE SIGNATURE COLLECTION" }).click();
  await expect(page).toHaveURL(/\/the-signature-collection$/);
  await expect(page.locator("body")).not.toHaveClass(/menu-open/);

  await page.getByLabel("Categories").selectOption({ label: "Accessories" });
  await expect(page).toHaveURL(/\/the-signature-collection\?category=accessories$/);
  await expect(page.locator(".grid .card")).toHaveCount(2);
});

test("lists the API's products, newest first, by category", async ({ page }) => {
  test.skip(isPhone(page), "the category list is the desktop layout");
  await page.goto("/the-signature-collection");
  const cards = page.locator(".grid .card");
  await expect(cards).toHaveCount(4);
  await expect(cards.first()).toContainText("Brun Leather Card Holder৳5,000");
  await page.locator(".cats").getByRole("link", { name: "Tailored Minimal" }).click();
  await expect(page).toHaveURL(/\?category=tailored-minimal$/);
  await expect(cards).toHaveCount(1);
  await expect(page.locator(".ptitle")).toHaveText("Tailored Minimal");
  await cards.click();
  await expect(page).toHaveURL(/\/p\?slug=clair-linen-trousers$/);
  await expect(page.locator(".pp")).toHaveText("৳12,000");
  await expect(page.locator(".pdesc")).toHaveText("Clair Linen Trousers, in our own words.");
});

test("says so when a product or category isn't in the shop", async ({ page }) => {
  await page.goto("/the-signature-collection/p?slug=no-such-piece");
  await expect(page.getByRole("heading", { name: "This piece isn't in the shop" })).toBeVisible();
  await page.goto("/the-signature-collection?category=no-such-category");
  await expect(page.getByRole("heading", { name: "This category isn't in the shop" })).toBeVisible();
});

test("offers a retry when the API can't be reached", async ({ page }) => {
  await page.route("**/v1/products**", (r) => r.abort());
  await page.goto("/the-signature-collection");
  // Network errors are retried a few times first.
  await expect(page.locator(".plist").getByRole("alert")).toContainText("We couldn't load this.", { timeout: 15_000 });
  await page.unroute("**/v1/products**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".grid .card")).toHaveCount(4);
});
