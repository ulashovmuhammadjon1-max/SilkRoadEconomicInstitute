import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EditionForm } from "@/components/forum/admin/EditionForm";
import { requireAdmin } from "@/lib/server/admin-auth";
import { getEditionById } from "@/lib/server/forum";

export const metadata: Metadata = { title: "Edit edition · Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function EditEditionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const edition = await getEditionById(id);
  if (!edition) notFound();
  const saved = (await searchParams).saved;
  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/admin/forum" className="link text-sm">
        ← Research Forum
      </Link>
      <h1 className="font-serif text-h2 text-navy">{edition.name}</h1>
      {saved && <p role="status" className="border-l-4 border-turquoise px-3 py-2 text-sm text-navy">Edition created.</p>}
      <EditionForm edition={edition} />
    </div>
  );
}
