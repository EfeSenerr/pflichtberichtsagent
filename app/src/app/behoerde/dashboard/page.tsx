import type { Metadata } from "next";
import { DashboardView } from "@/components/state/DashboardView";

export const metadata: Metadata = { title: "Deregulierungs-Dashboard – Behördenportal · Pflichtbericht" };

export default function DashboardPage() {
  return <DashboardView />;
}
