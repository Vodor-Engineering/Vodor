import type { Metadata } from "next";
import { Suspense } from "react";
import ProductPage from "@/components/ProductPage";
import { BRAND } from "@/lib/shop";

export const metadata: Metadata = { title: BRAND };

// Suspense: the product comes from the query string (?slug=), which only the browser knows.
export default function Product() {
  return (
    <Suspense>
      <ProductPage />
    </Suspense>
  );
}
