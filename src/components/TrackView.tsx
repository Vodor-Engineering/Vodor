"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { failMessage, trackQuery, type OrderStatus, type Tracked } from "@/lib/api";
import { firstError, trackSchema } from "@/lib/checkout";
import { money } from "@/lib/shop";

// What each status means to the buyer.
const said: Record<OrderStatus, [title: string, more: string]> = {
  pending: ["Placed", "We'll call you to confirm it."],
  processing: ["Confirmed", "We're getting it ready."],
  shipped: ["On its way", "It's with the courier. You pay in cash when it arrives."],
  completed: ["Delivered", "Thank you for shopping with us."],
  cancelled: ["Cancelled", "This order won't be delivered."],
  returned: ["Returned", "This order came back to us."],
};

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(
    new Date(iso),
  );

// The order looked up lives in the hash (#number=12&phone=017…), which never reaches a server, so the
// page can be bookmarked and the order-placed screen can link here without the phone landing in logs.
const onHash = (cb: () => void) => {
  addEventListener("hashchange", cb);
  return () => removeEventListener("hashchange", cb);
};
const toHash = (q: { number: number; phone: string }) => `#number=${q.number}&phone=${encodeURIComponent(q.phone)}`;

export default function TrackView() {
  const hash = useSyncExternalStore(onHash, () => location.hash, () => "");
  const query = useMemo(() => {
    const h = new URLSearchParams(hash.slice(1));
    const r = trackSchema.safeParse({ number: h.get("number") ?? "", phone: h.get("phone") ?? "" });
    return r.success ? r.data : null;
  }, [hash]);
  const [error, setError] = useState("");
  const order = useQuery({ ...trackQuery(query?.number ?? 0, query?.phone ?? ""), enabled: !!query });

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const r = trackSchema.safeParse({ number: f.get("number"), phone: f.get("phone") });
    setError(firstError(r));
    if (!r.success) return;
    if (toHash(r.data) === location.hash) order.refetch();
    else location.replace(toHash(r.data));
  };

  return (
    <section className="cartpg trk">
      <div className="thd">
        <h1>Track Your Order</h1>
        <Link href="/" className="tx" aria-label="Close">
          <svg viewBox="0 0 22 22" width="20" height="20" aria-hidden="true">
            <path d="M5 5l12 12M17 5 5 17" stroke="currentColor" strokeWidth="2" fill="none" />
          </svg>
        </Link>
      </div>
      <form onSubmit={submit} noValidate>
        <label>
          Order number
          <input key={`n${query?.number}`} name="number" inputMode="numeric" placeholder="12" defaultValue={query?.number ?? ""} />
        </label>
        <label>
          Phone
          <input key={`p${query?.phone}`} name="phone" type="tel" placeholder="01712345678" defaultValue={query?.phone ?? ""} />
        </label>
        <button className="pill dark" disabled={order.isFetching}>
          Track Order
        </button>
      </form>
      {(error || order.isError) && (
        <p className="terr" role="alert">
          {error || failMessage(order.error)}
        </p>
      )}
      {!error && order.data && <Order o={order.data} />}
    </section>
  );
}

function Order({ o }: { o: Tracked }) {
  const [title, more] = said[o.status];
  return (
    <div className="tord">
      <div aria-live="polite">
        <h2>
          Order #{o.number}: {title}
        </h2>
        <p>{more}</p>
      </div>
      <ol className="tsteps">
        <li>
          Placed <span>{when(o.created_at)}</span>
        </li>
        {o.history.map((s) => (
          <li key={s.at}>
            {said[s.status][0]} <span>{when(s.at)}</span>
          </li>
        ))}
      </ol>
      <div className="crows">
        {o.items.map((it) => (
          <div key={it.id} className="crow">
            {/* eslint-disable-next-line @next/next/no-img-element -- static export: no image optimizer */}
            {it.image ? <img className="ci" src={it.image} alt="" /> : <span className="ci" />}
            <div className="cd">
              <p className="ct">{it.title}</p>
              {Object.entries(it.attrs).map(([k, v]) => (
                <p key={k} className="cv">
                  {k}: {v}
                </p>
              ))}
              <p className="cv">Quantity: {it.quantity}</p>
            </div>
            <p className="cp">{money(it.price * it.quantity)}</p>
          </div>
        ))}
      </div>
      <dl className="ttot">
        <dt>Subtotal</dt>
        <dd>{money(o.subtotal)}</dd>
        {o.discount > 0 && (
          <>
            <dt>Discount</dt>
            <dd>−{money(o.discount)}</dd>
          </>
        )}
        <dt>Delivery, {o.zone}</dt>
        <dd>{money(o.shipping_fee)}</dd>
        <dt className="tt">Total, cash on delivery</dt>
        <dd className="tt">{money(o.total)}</dd>
      </dl>
    </div>
  );
}
