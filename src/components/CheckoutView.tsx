"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { track } from "@/lib/analytics";
import { failMessage, placeOrder, quote, quoteQuery, siteQuery, useCatalog } from "@/lib/api";
import { useCart } from "@/lib/cart-store";
import { deliverySchema, firstError, phoneSchema } from "@/lib/checkout";
import { categoryHref, money, variantOf } from "@/lib/shop";
import { lineKey } from "./CartView";
import { ErrorIcon, ShieldIcon, Stroke } from "./icons";
import { LoadError } from "./Message";

// Cash on delivery, in the original checkout's look: phone, delivery, then place the order. The API
// prices it all (shipping fee, discount code, totals); the cart in this browser says what and how many.
export default function CheckoutView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { catalog: loaded, failed, retry } = useCatalog();
  const catalog = loaded ?? {};
  const site = useQuery(siteQuery);
  const closed = site.data?.checkout_open === false;
  // Ready once the saved cart has been read and the products have loaded.
  const ready = useCart((s) => s.hydrated) && !!loaded;
  const lines = useCart((s) => s.lines).filter((l) => catalog[l.s]);
  const [step, setStep] = useState(1); // 1 phone, 2 delivery, 3 payment and review
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [zone, setZone] = useState("");
  const [deliveryError, setDeliveryError] = useState("");
  const [coupon, setCoupon] = useState("");
  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountMsg, setDiscountMsg] = useState("");
  const [placed, setPlaced] = useState<{ number: number; total: number; phone: string } | null>(null);
  const phoneInput = useRef<HTMLInputElement>(null);
  const firstName = useRef<HTMLInputElement>(null);
  const delivery = useRef<HTMLFormElement>(null);
  const placeButton = useRef<HTMLButtonElement>(null);
  const code = useRef<HTMLInputElement>(null);
  const summaryTitle = useRef<HTMLParagraphElement>(null);
  const summary = useRef<HTMLDivElement>(null);
  const thanks = useRef<HTMLHeadingElement>(null);

  // Nothing to check out: back to the cart (but not once the order is placed and the cart emptied).
  const empty = ready && lines.length === 0 && !placed;
  useEffect(() => {
    if (empty) router.replace("/cart");
  }, [empty, router]);
  useEffect(() => {
    if (placed) thanks.current?.focus();
  }, [placed]);

  const items = lines.flatMap((l) => {
    const v = variantOf(catalog[l.s], l.a);
    return v ? [{ variant_id: v.id, quantity: l.q }] : [];
  });
  const priced = useQuery({
    ...quoteQuery({ items, zone, coupon_code: coupon }),
    enabled: items.length > 0 && !placed,
    placeholderData: keepPreviousData,
    retry: false,
  });
  const q = priced.data;
  const subtotal = lines.reduce((t, l) => t + catalog[l.s].price * l.q, 0);
  const total = ready ? money(q?.total ?? subtotal) : "";

  const apply = useMutation({
    mutationFn: (c: string) => quote({ items, zone, coupon_code: c }),
    onSuccess: (r) => {
      // This is the quote with the code on, so the summary needn't ask again.
      queryClient.setQueryData(quoteQuery({ items, zone, coupon_code: r.coupon_code }).queryKey, r);
      setCoupon(r.coupon_code);
      setDiscountOpen(false);
      setDiscountMsg("");
    },
    onError: (e) => setDiscountMsg(failMessage(e)),
  });

  const order = useMutation({
    mutationFn: placeOrder,
    onSuccess: (o, c) => {
      setPlaced({ number: o.number, total: o.total, phone: c.phone });
      track("order_placed", { number: o.number, total: o.total, zone: c.zone, items: c.items.length });
      useCart.getState().clear();
      // The order took stock, so product pages must reload it.
      for (const key of [["products"], ["product"]]) queryClient.invalidateQueries({ queryKey: key });
    },
  });

  const submitPhone = (e: FormEvent) => {
    e.preventDefault();
    const input = phoneInput.current!;
    const r = phoneSchema.safeParse(input.value);
    setPhoneError(firstError(r));
    if (!r.success) return input.focus();
    // Show the delivery step first so its field can take focus.
    flushSync(() => {
      setPhone(r.data);
      setStep(Math.max(step, 2));
    });
    firstName.current?.focus();
  };

  // The delivery details, or null after showing what's missing.
  const deliveryDetails = () => {
    const r = deliverySchema.safeParse({ ...Object.fromEntries(new FormData(delivery.current!)), zone });
    setDeliveryError(firstError(r));
    return r.success ? r.data : null;
  };

  const submitDelivery = (e: FormEvent) => {
    e.preventDefault();
    if (!deliveryDetails()) return;
    flushSync(() => setStep(3));
    placeButton.current?.focus();
  };

  const submitOrder = () => {
    const d = deliveryDetails();
    if (!d) return firstName.current?.focus();
    order.mutate({
      name: `${d.first} ${d.last}`.trim(),
      phone,
      address: d.address,
      zone: d.zone,
      note: d.note,
      coupon_code: coupon,
      items,
    });
  };

  const header = (
    <header className="ckh">
      {closed && (
        <p className="ckc">
          <b>Checkout is closed</b>
          <span>We aren&apos;t taking orders right now. Please try again later.</span>
        </p>
      )}
      <nav className="cknav" aria-label="Checkout">
        <Link className="cklogo" href="/" aria-label="Vodor" />
      </nav>
    </header>
  );

  if (placed) {
    return (
      <div className="ckb">
        {header}
        <main className="ck step2">
          <div className="ckl">
            <section className="cks" aria-labelledby="ck-done">
              <h1 id="ck-done" tabIndex={-1} ref={thanks}>
                Thank you for your order
              </h1>
              {/* ph-no-capture: recordings show a blank box instead of the buyer's phone */}
              <p className="ckemv ph-no-capture">
                Order #{placed.number} is placed. We&apos;ll call {placed.phone} to confirm it, and you pay{" "}
                {money(placed.total)} in cash when it arrives.{" "}
                <Link href={`/track-order#number=${placed.number}&phone=${encodeURIComponent(placed.phone)}`}>Track this order</Link>
              </p>
              <Link className="ckbtn" href={categoryHref("")}>
                Continue shopping
              </Link>
            </section>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="ckb">
      {header}
      <main className={step > 1 ? "ck step2" : "ck"}>
        <div className="ckl">
          <section className="cks" aria-labelledby="ck-e">
            <div className="ckt">
              <h1 id="ck-e">Your Phone</h1>
              <button
                type="button"
                className="ckedit"
                onClick={() => {
                  flushSync(() => setStep(1));
                  phoneInput.current?.focus();
                }}
              >
                Edit
              </button>
            </div>
            <p className="ckemv ph-no-capture">{phone}</p>
            <form className={phoneError ? "ckform bad" : "ckform"} noValidate onSubmit={submitPhone}>
              <label className="cklab" htmlFor="ck-ph">
                Phone
              </label>
              <div className="ckin">
                <input
                  ref={phoneInput}
                  id="ck-ph"
                  type="tel"
                  placeholder="01XXXXXXXXX"
                  autoComplete="tel"
                  aria-describedby="ck-help ck-err"
                  aria-invalid={!!phoneError}
                />
                <ErrorIcon />
              </div>
              <span className="ckhelp" id="ck-help">
                We&apos;ll call this number to confirm your order
              </span>
              <div className="ckerr" id="ck-err" role="alert" hidden={!phoneError}>
                <span>{phoneError}</span>
                <ErrorIcon />
              </div>
              <button className="ckbtn" type="submit">
                Continue
              </button>
            </form>
          </section>
          <section className={step > 1 ? "cks" : "cks off"} id="ck-del" aria-labelledby="ck-d">
            <h1 id="ck-d">Delivery</h1>
            <form className="ckdel" ref={delivery} noValidate onSubmit={submitDelivery}>
              <p className="ckship">Shipping Address</p>
              <div className="ckrow">
                <Field id="ck-fn" name="first" label="First Name" auto="given-name" inputRef={firstName} />
                <Field id="ck-ln" name="last" label="Last Name" auto="family-name" />
              </div>
              <Field id="ck-ad" name="address" label="Address" auto="street-address" />
              <fieldset className="ckopt">
                <legend>Delivery Options</legend>
                {site.isError ? (
                  <LoadError retry={site.refetch} />
                ) : (
                  site.data?.shipping_zones.map((z) => (
                    <label key={z.name}>
                      <input type="radio" name="zone" value={z.name} checked={zone === z.name} onChange={() => setZone(z.name)} />
                      <span>{z.name}</span>
                      <span>{money(z.fee)}</span>
                    </label>
                  ))
                )}
              </fieldset>
              <Field id="ck-nt" name="note" label="Delivery Note (optional)" auto="off" />
              <div className="ckerr" role="alert" hidden={!deliveryError}>
                <span>{deliveryError}</span>
                <ErrorIcon />
              </div>
              {step === 2 && (
                <button className="ckbtn" type="submit">
                  Continue
                </button>
              )}
            </form>
          </section>
          <section className={step > 2 ? "cks" : "cks off"} aria-labelledby="ck-p">
            <h1 id="ck-p">Payment</h1>
            {step > 2 && <p className="ckemv">Cash on delivery: pay when your order arrives.</p>}
          </section>
          <section className={step > 2 ? "cks" : "cks off"} aria-labelledby="ck-r">
            <h1 id="ck-r">Review &amp; Purchase</h1>
            {step > 2 && (
              <>
                <div className="ckerr" role="alert" hidden={!order.error}>
                  <span>{failMessage(order.error)}</span>
                  <ErrorIcon />
                </div>
                <button
                  ref={placeButton}
                  className="ckbtn"
                  type="button"
                  disabled={order.isPending || closed}
                  onClick={submitOrder}
                >
                  {order.isPending ? "Placing order…" : "Place order"}
                </button>
              </>
            )}
          </section>
        </div>
        <aside className="ckr" aria-label="Order summary">
          <div className="cksum" ref={summary}>
            <p className="ckst" tabIndex={-1} ref={summaryTitle}>
              Order summary
            </p>
            <div className="ckitems">
              {failed && <LoadError retry={retry} />}
              {ready &&
                lines.map((l) => {
                  const p = catalog[l.s];
                  return (
                    <div key={lineKey(l)} className="ckit">
                      <div className="ckth">
                        {/* eslint-disable-next-line @next/next/no-img-element -- static export: no image optimizer */}
                        <img src={p.img} alt="" />
                        <span aria-label={`Quantity ${l.q}`}>{l.q}</span>
                      </div>
                      <div className="ckd">
                        <p>{p.title}</p>
                        {Object.entries(l.a).map(([o, v]) => (
                          <p key={o} className="ckv">
                            {o}: {v}
                          </p>
                        ))}
                      </div>
                      <div className="ckp">
                        <span>{money(p.price * l.q)}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${p.title}`}
                          onClick={() => {
                            useCart.getState().remove(l);
                            summaryTitle.current?.focus();
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
            <div className={discountOpen ? "ckdisc open" : "ckdisc"}>
              <button
                type="button"
                className="ckdb"
                onClick={() => {
                  flushSync(() => setDiscountOpen(true));
                  code.current?.focus();
                }}
              >
                <svg viewBox="0 0 11 11" width="11" height="11" aria-hidden="true">
                  <path d="M5.5 0v11M0 5.5h11" stroke="currentColor" fill="none" />
                </svg>
                <span>Discount or gift card</span>
              </button>
              <form
                className="ckdf"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  const c = code.current?.value.trim() ?? "";
                  if (!c) return setDiscountMsg("Enter a code.");
                  apply.mutate(c);
                }}
              >
                <label className="cklab" htmlFor="ck-code">
                  Gift or Discount Code
                </label>
                <div className="ckrd">
                  <div className="ckin">
                    <input ref={code} id="ck-code" placeholder="Gift or Discount Code" />
                  </div>
                  <button className="ckapply" type="submit" disabled={apply.isPending}>
                    Apply
                  </button>
                </div>
                <p className="ckdmsg" role="alert">
                  {discountMsg}
                </p>
              </form>
            </div>
            <div className="cksr">
              <p>Subtotal</p>
              <span className="cksub">{ready ? money(q?.subtotal ?? subtotal) : ""}</span>
            </div>
            {coupon && q && (
              <div className="cksr">
                <p>
                  Discount ({q.coupon_code}){" "}
                  <button type="button" className="cklink" onClick={() => setCoupon("")}>
                    Remove
                  </button>
                </p>
                <span>−{money(q.discount)}</span>
              </div>
            )}
            <div className="cksr">
              <p>Shipping</p>
              <span>{zone && q ? money(q.shipping_fee) : "Choose an area"}</span>
            </div>
            <div className="cksr cktr">
              <p>Total</p>
              <span className="cktot">{total}</span>
            </div>
            {priced.isError && (
              <p className="ckdmsg" role="alert">
                {failMessage(priced.error)}
              </p>
            )}
            <div className="ckssl">
              <ShieldIcon />
              <span>Secure SSL Checkout</span>
            </div>
          </div>
        </aside>
      </main>
      <button type="button" className="ckfix" onClick={() => summary.current?.scrollIntoView({ behavior: "smooth" })}>
        <Stroke d="M5 8l6 6 6-6" />
        <span>Total</span>
        <b className="cktot">{total}</b>
      </button>
    </div>
  );
}

function Field({ id, name, label, auto, inputRef }: { id: string; name: string; label: string; auto: string; inputRef?: React.Ref<HTMLInputElement> }) {
  return (
    <div>
      <label className="cklab" htmlFor={id}>
        {label}
      </label>
      <div className="ckin">
        <input ref={inputRef} id={id} name={name} autoComplete={auto} />
      </div>
    </div>
  );
}
