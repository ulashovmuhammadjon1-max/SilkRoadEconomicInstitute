"use client";

import { deletePerson, savePerson } from "@/app/competition/organizer/actions";
import { Act } from "./Act";
import { Field, FormAct } from "./FormAct";

export type P = { id: string; kind: "founder" | "judge"; name: string; title: string; photo_id: string | null; signature_id: string | null };

export function PersonEditor({ p, kind }: { p?: P; kind: "founder" | "judge" }) {
  return (
    <div className="rounded-3xl bg-pop-cream p-5">
      <FormAct action={savePerson} submit={p ? "Save" : `Add ${kind}`} encType="multipart/form-data">
        <input type="hidden" name="id" value={p?.id ?? ""} />
        <input type="hidden" name="kind" value={kind} />
        <div className="flex gap-4">
          {p?.photo_id ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/competition/images/${p.photo_id}`} alt={`Photo of ${p.name}`} className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
          ) : (
            <span aria-hidden="true" className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-pop-line text-2xl font-black text-pop-muted">{p?.name?.[0] ?? "+"}</span>
          )}
          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            <Field label="Full name" name="name" defaultValue={p?.name} required maxLength={120} />
            <Field label="Role / title" name="title" defaultValue={p?.title} maxLength={120} />
          </div>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-bold" htmlFor={`photo-${p?.id ?? kind}`}>Photo (PNG/JPEG/WebP, max 1.5 MB)</label>
            <input id={`photo-${p?.id ?? kind}`} name="photo" type="file" accept="image/png,image/jpeg,image/webp" className="block w-full text-sm" />
          </div>
          {kind === "founder" && (
            <div>
              <label className="mb-1.5 block text-sm font-bold" htmlFor={`sig-${p?.id ?? kind}`}>
                Signature for certificates {p?.signature_id ? "✓ uploaded" : ""}
              </label>
              <input id={`sig-${p?.id ?? kind}`} name="signature" type="file" accept="image/png,image/jpeg" className="block w-full text-sm" />
              <p className="mt-1 text-xs text-pop-muted">Private: used only on certificates. PNG (transparent background looks best) or JPEG.</p>
            </div>
          )}
        </div>
      </FormAct>
      {p && (
        <div className="mt-3">
          <Act label="Remove" variant="ghost" size="sm" confirm={`Remove ${p.name}?`} run={() => deletePerson(p.id)} />
        </div>
      )}
    </div>
  );
}
