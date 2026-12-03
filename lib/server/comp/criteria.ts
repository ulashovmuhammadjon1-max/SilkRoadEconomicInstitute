import "server-only";
import { CRITERIA, type CriterionKey } from "@/lib/comp/ui";
import { query } from "../db";

export type Criterion = { key: CriterionKey; label: string; max: number };

/**
 * Scoring categories and their maximum points (the weights), set by the organizer.
 * Always the five fixed keys, in a fixed order; max 0 means the category isn't used.
 */
export async function getCriteria(): Promise<Criterion[]> {
  let stored: { key?: string; label?: string; max?: number }[] = [];
  try {
    const r = await query<{ criteria: unknown }>("select criteria from comp_settings where id = 1");
    if (Array.isArray(r[0]?.criteria)) stored = r[0].criteria as typeof stored;
  } catch {
    /* column missing before migration 0005: use defaults */
  }
  return CRITERIA.map((d) => {
    const s = stored.find((x) => x && x.key === d.key);
    const max = Number.isInteger(Number(s?.max)) ? Math.min(100, Math.max(0, Number(s?.max))) : d.max;
    return { key: d.key, label: (s?.label ?? "").trim() || d.label, max };
  });
}

export const activeCriteria = (c: Criterion[]) => c.filter((x) => x.max > 0);
export const totalMax = (c: Criterion[]) => c.reduce((s, x) => s + x.max, 0);
