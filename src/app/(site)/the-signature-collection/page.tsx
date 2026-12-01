import type { Metadata } from "next";
import { Suspense } from "react";
import Collection from "@/components/Collection";
import { BRAND, collectionTitle } from "@/lib/shop";

export const metadata: Metadata = {
  title: collectionTitle(),
  description: `Discover ${BRAND}’s Signature Collection — refined linen trousers, tailored pieces, and leather accessories designed for modern, effortless dressing.`,
};

// Suspense: the category comes from the query string, which only the browser knows.
export default function CollectionPage() {
  return (
    <Suspense>
      <Collection />
    </Suspense>
  );
}
