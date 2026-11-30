import type { Metadata } from "next";
import { QueueView } from "@/components/state/QueueView";

export const metadata: Metadata = { title: "Eingangskorb – Behördenportal · Pflichtbericht" };

export default function BehoerdePage() {
  return <QueueView />;
}
