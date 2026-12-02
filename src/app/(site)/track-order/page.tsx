import type { Metadata } from "next";
import TrackView from "@/components/TrackView";
import { BRAND } from "@/lib/shop";

export const metadata: Metadata = { title: `TRACK ORDER — ${BRAND}` };

export default function TrackOrder() {
  return <TrackView />;
}
