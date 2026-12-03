import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/server/comp/core";
import { buildCertificates } from "@/lib/server/comp/certificate";

export const dynamic = "force-dynamic";

/** Certificate PDFs. Organizer only: ?all=1 for every certificate, ?id=<uuid> for one. */
export async function GET(req: NextRequest) {
  if ((await getSession())?.kind !== "organizer") return new NextResponse("Forbidden", { status: 403 });
  const id = req.nextUrl.searchParams.get("id");
  const all = req.nextUrl.searchParams.get("all") === "1";
  if (!all && !(id && /^[0-9a-f-]{36}$/.test(id))) return new NextResponse("Bad request", { status: 400 });
  const { bytes, count, first } = await buildCertificates(all ? "all" : [id!]);
  if (count === 0) return new NextResponse("No certificates", { status: 404 });
  const filename = all ? "srei-competition-certificates.pdf" : `certificate-${(first?.full_name ?? "participant").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.pdf`;
  return new NextResponse(Buffer.from(bytes), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" },
  });
}
