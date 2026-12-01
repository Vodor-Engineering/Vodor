"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { ApiError, productQuery } from "@/lib/api";
import { BRAND, setTitle } from "@/lib/shop";
import { LoadError, NotFound } from "./Message";
import ProductDetail from "./ProductDetail";

/** A product page (?slug=<slug>), loaded live so new products show without a rebuild. */
export default function ProductPage() {
  const slug = useSearchParams().get("slug") ?? "";
  const product = useQuery({ ...productQuery(slug), enabled: !!slug });
  const title = product.data?.title;

  useEffect(() => {
    if (title) setTitle(`${title} — ${BRAND}`);
  }, [title]);

  if (!slug || (product.error instanceof ApiError && product.error.status === 404)) return <NotFound title="This piece isn't in the shop" />;
  if (product.isError) {
    return (
      <section className="msg">
        <LoadError retry={product.refetch} />
      </section>
    );
  }
  // The key starts a fresh page (no picked options) when another product opens.
  return product.data ? <ProductDetail key={product.data.id} p={product.data} /> : <section className="pd" aria-busy="true" />;
}
