import type { Metadata } from "next";
import { adminState } from "@/lib/server/comp/admin";
import { LiveControl } from "@/components/comp/org/LiveControl";
import { query } from "@/lib/server/db";

export const metadata: Metadata = { title: "Organizer · Live control", robots: { index: false } };

export default async function LivePage() {
  const titles = Object.fromEntries((await query<{ round_number: number; title: string }>("select round_number, title from comp_cases")).map((c) => [c.round_number, c.title]));
  return <LiveControl initial={await adminState()} titles={titles} />;
}
