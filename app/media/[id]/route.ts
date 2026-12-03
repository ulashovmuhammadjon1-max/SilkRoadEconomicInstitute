import { getMedia } from "@/lib/server/media";
import { getUser } from "@/lib/server/session";
import { adminOrNull } from "@/lib/server/admin-auth";

/** Serves uploads. Public images to everyone; private files only to their owner or an administrator. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const m = await getMedia((await params).id);
  if (!m) return new Response("Not found", { status: 404 });
  if (!m.is_public) {
    const user = await getUser();
    const allowed = (user && user.id === m.owner_user_id) || (await adminOrNull());
    if (!allowed) return new Response("Not found", { status: 404 });
  }
  const download = !m.mime.startsWith("image/");
  return new Response(new Uint8Array(m.data), {
    headers: {
      "Content-Type": m.mime,
      "Content-Length": String(m.data.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": m.is_public ? "public, max-age=31536000, immutable" : "private, no-store",
      ...(download ? { "Content-Disposition": `attachment; filename="${m.filename.replace(/"/g, "")}"` } : {}),
    },
  });
}
