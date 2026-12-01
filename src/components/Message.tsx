import Link from "next/link";

/** A page for something that isn't (or is no longer) in the shop. */
export function NotFound({ title }: { title: string }) {
  return (
    <section className="msg">
      <h1>{title}</h1>
      <p>It may have sold out or moved.</p>
      <Link className="pill dark" href="/the-signature-collection">
        See the collection
      </Link>
    </section>
  );
}

/** Shown where data didn't load: the API is out of reach or failed. */
export function LoadError({ retry }: { retry: () => void }) {
  return (
    <div className="lerr" role="alert">
      <p>We couldn&apos;t load this. Check your connection and try again.</p>
      <button type="button" className="pill dark" onClick={() => retry()}>
        Try again
      </button>
    </div>
  );
}
