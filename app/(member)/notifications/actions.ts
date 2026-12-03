"use server";

import { revalidatePath } from "next/cache";
import { markRead } from "@/lib/server/member";
import { getUser } from "@/lib/server/session";

export async function markAllRead() {
  const user = await getUser();
  if (!user) return;
  await markRead(user.id, "all");
  revalidatePath("/notifications");
}

export async function markOneRead(formData: FormData) {
  const user = await getUser();
  const id = Number(formData.get("id"));
  if (!user || !Number.isInteger(id) || id <= 0) return;
  await markRead(user.id, id);
  revalidatePath("/notifications");
}
