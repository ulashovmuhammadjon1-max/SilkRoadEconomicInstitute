"use server";

import { revalidatePath } from "next/cache";
import { setSaved } from "@/lib/server/member";
import { getUser } from "@/lib/server/session";

export async function removeSaved(formData: FormData) {
  const user = await getUser();
  const kind = String(formData.get("kind"));
  const slug = String(formData.get("slug"));
  if (!user || !["article", "paper", "brief"].includes(kind) || !/^[a-z0-9][a-z0-9-]{1,120}$/.test(slug)) return;
  await setSaved(user.id, kind, slug, false);
  revalidatePath("/saved");
}
