"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { Product } from "@/lib/api";
import { useCart } from "@/lib/cart-store";
import { money, productHref, stockOf, toCartProduct, type Options } from "@/lib/shop";
import { useImageLoaded } from "@/lib/use-image-loaded";
import { AddButton, useMiniCart, type Added } from "./AddToCart";
import { Add, Minus } from "./icons";
import { stockMessage, useNotice } from "./Notice";

const toQty = (v: string | number) => String(Math.max(1, Math.floor(+v) || 1));

export default function ProductDetail({ p }: { p: Product }) {
  const { slug, title, price, images, options } = p;
  const product = toCartProduct(p);
  // One-of-a-kind pieces get no quantity picker, like the original's.
  const pickQty = p.variants.some((v) => v.stock > 1);
  const n = images.length;
  const slides = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);
  const [ready, firstSlide] = useImageLoaded();
  const [picked, setPicked] = useState<Options>({});
  const [qty, setQty] = useState("1");
  const [notice, notify] = useNotice();
  const [panel, openPanel] = useMiniCart();

  const current = () => (slides.current ? Math.round(slides.current.scrollLeft / slides.current.clientWidth) : 0);
  // The original swaps photos instantly on desktop and slides them on phones.
  const go = (i: number) => {
    const s = slides.current;
    s?.scrollTo({ left: ((i + n) % n) * s.clientWidth, behavior: matchMedia("(max-width:767px)").matches ? "smooth" : "auto" });
  };

  // Adds to the cart, or explains why it can't. Returns what was added.
  const addMain = (): Added | null => {
    const missing = options.filter((o) => !picked[o.name]).map((o) => o.name);
    if (missing.length) {
      notify("Unable to Add Item", `Please select the ${missing.join(" and ")} option${missing.length > 1 ? "s" : ""}.`);
      return null;
    }
    const q = pickQty ? +toQty(qty) : 1;
    const line = useCart.getState().add(slug, product, picked, q);
    if (!line) {
      notify("Unable to Add Item", stockMessage(stockOf(product, picked)));
      return null;
    }
    return { product, attrs: line, qty: q };
  };

  return (
    <section className={ready || !n ? "pd ready" : "pd"}>
      <nav className="pcrumb" aria-label="Breadcrumb">
        <Link href="/the-signature-collection">THE SIGNATURE COLLECTION</Link>
        <span aria-hidden="true">›</span>
        <Link href={productHref(slug)} aria-current="page">
          {title}
        </Link>
      </nav>
      <div className="pdw">
        <div className="gal">
          <div className="thumbs">
            {images.map((f, i) => (
              <Thumb key={f} src={f} label={`Show image ${i + 1} of ${n}`} onClick={() => go(i)} />
            ))}
          </div>
          <div className="sw">
            <div className="slides" ref={slides} onScroll={() => setShown(current())}>
              {images.map((f, i) => (
                // eslint-disable-next-line @next/next/no-img-element -- static export: no image optimizer
                <img key={f} ref={i === 0 ? firstSlide : undefined} src={f} alt={title} loading={i ? "lazy" : undefined} fetchPriority={i ? undefined : "high"} />
              ))}
            </div>
            {n > 0 && (
              <span className="ind" aria-hidden="true">
                {shown + 1} / {n}
              </span>
            )}
            {n > 1 && (
              <>
                <button type="button" className="arr prev" aria-label="Previous image" onClick={() => go(current() - 1)} />
                <button type="button" className="arr next" aria-label="Next image" onClick={() => go(current() + 1)} />
              </>
            )}
          </div>
        </div>
        <div className="pmeta">
          <h1 className="pt">{title}</h1>
          <div className="pp">{money(price)}</div>
          {/* Sanitized by the API when staff save it. */}
          <div className="pdesc" dangerouslySetInnerHTML={{ __html: p.description }} />
          {options.length > 0 && (
            <div className="pvars">
              {options.map((o) => (
                <fieldset key={o.name} className="vopt">
                  <legend className="vt">{o.name}:</legend>
                  <div className="vbtns">
                    {o.values.map((v) => (
                      <label key={v}>
                        <input type="radio" name={`opt-${o.name}`} value={v} checked={picked[o.name] === v} onChange={() => setPicked({ ...picked, [o.name]: v })} />
                        <span>{v}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          )}
          <div className="patc">
            {pickQty && (
              <div className="qty">
                <button type="button" className="qm" aria-label="Decrease quantity" disabled={+qty <= 1} onClick={() => setQty(toQty(+qty - 1))}>
                  <Minus />
                </button>
                <input type="number" value={qty} min={1} inputMode="numeric" aria-label="Quantity" onChange={(e) => setQty(e.target.value)} onBlur={() => setQty(toQty(qty))} />
                <button type="button" className="qp" aria-label="Increase quantity" onClick={() => setQty(toQty(+qty + 1))}>
                  <Add />
                </button>
              </div>
            )}
            <AddButton className="atc" add={addMain} onAdded={openPanel}>
              Add To Cart
            </AddButton>
          </div>
        </div>
      </div>
      {notice}
      {panel}
    </section>
  );
}

// Thumbnails fade in once their photo loads.
function Thumb({ src, label, onClick }: { src: string; label: string; onClick: () => void }) {
  const [loaded, ref] = useImageLoaded();
  return (
    <button type="button" className={loaded ? "ld" : undefined} aria-label={label} onClick={onClick}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static export: no image optimizer */}
      <img ref={ref} src={src} alt="" loading="lazy" />
    </button>
  );
}
