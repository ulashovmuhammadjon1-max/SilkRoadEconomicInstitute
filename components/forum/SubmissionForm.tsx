"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveSubmission, type SubmitState } from "@/app/(site)/forum/actions";
import { Field, inputCls } from "@/components/account/Field";

type Initial = {
  title: string;
  abstract: string;
  category: string;
  author_name: string;
  co_authors: string;
  institution: string;
  extra: string;
  fileName: string | null;
  fileId: string | null;
  status: string;
};

const MAX_BYTES = 4_000_000;

export function SubmissionForm({ categories, initial }: { categories: string[]; initial: Initial }) {
  const [state, action, pending] = useActionState<SubmitState, FormData>(saveSubmission, {});
  const [abstract, setAbstract] = useState(initial.abstract);
  const [fileError, setFileError] = useState("");
  const words = abstract.split(/\s+/).filter(Boolean).length;
  const err = (k: string) => state.errors?.[k];

  if (state.submitted) {
    return (
      <div role="status" className="border-t-2 border-turquoise-ink pt-6">
        <p className="dateline text-turquoise-ink">Submission received</p>
        <h2 className="mt-2 font-serif text-h2 text-navy">Thank you. Your research has been submitted.</h2>
        <p className="mt-3 max-w-measure text-ink-soft">{state.message}</p>
        <div className="mt-6 flex flex-wrap gap-4">
          <Link href="/forum/my" className="btn btn-primary">
            Go to My Research Forum
          </Link>
          <Link href="/dashboard" className="btn btn-ghost">
            Back to my dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-6" noValidate>
      {state.message && (
        <p role={state.ok ? "status" : "alert"} className={`border-l-4 px-4 py-3 text-sm ${state.ok ? "border-turquoise bg-paper text-navy" : "border-rust bg-paper text-rust"}`}>
          {state.message}
        </p>
      )}
      <Field id="title" label="Title of your research" error={err("title")}>
        <input id="title" name="title" defaultValue={initial.title} maxLength={220} className={inputCls} aria-invalid={Boolean(err("title"))} />
      </Field>
      <Field id="abstract" label="Abstract" hint={`At most 300 words: your research question, data and method. ${words}/300 words.`} error={err("abstract")}>
        <textarea
          id="abstract"
          name="abstract"
          rows={9}
          value={abstract}
          onChange={(e) => setAbstract(e.target.value)}
          className={`${inputCls} py-3`}
          aria-invalid={Boolean(err("abstract")) || words > 300}
          aria-describedby="abstract-hint"
        />
      </Field>
      {categories.length > 0 && (
        <Field id="category" label="Category" error={err("category")}>
          <select id="category" name="category" defaultValue={initial.category} className={inputCls} aria-invalid={Boolean(err("category"))}>
            <option value="">Choose a category</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="grid gap-6 sm:grid-cols-2">
        <Field id="author_name" label="Author" error={err("author_name")}>
          <input id="author_name" name="author_name" defaultValue={initial.author_name} maxLength={120} className={inputCls} aria-invalid={Boolean(err("author_name"))} />
        </Field>
        <Field id="institution" label="School or university" error={err("institution")}>
          <input id="institution" name="institution" defaultValue={initial.institution} maxLength={160} className={inputCls} aria-invalid={Boolean(err("institution"))} />
        </Field>
      </div>
      <Field id="co_authors" label="Co-authors" hint="Names, separated by commas." optional error={err("co_authors")}>
        <input id="co_authors" name="co_authors" defaultValue={initial.co_authors} maxLength={500} className={inputCls} />
      </Field>
      <Field id="paper" label="Paper file" hint="PDF or Word (.docx), up to 4 MB. Optional until the organizers ask for a full paper." optional error={err("paper") || fileError}>
        <input
          id="paper"
          name="paper"
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="block w-full text-sm text-ink file:mr-4 file:min-h-11 file:border file:border-navy file:bg-cream file:px-4 file:text-navy"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f && f.size > MAX_BYTES) {
              setFileError("The file is too large. The limit is 4 MB.");
              e.target.value = "";
            } else setFileError("");
          }}
        />
      </Field>
      {initial.fileId && (
        <p className="text-sm text-ink-soft">
          Current file:{" "}
          <a href={`/media/${initial.fileId}`} className="link">
            {initial.fileName}
          </a>
          . Choosing a new file replaces it.
        </p>
      )}
      <Field id="extra" label="Anything else the organizers should know" optional error={err("extra")}>
        <textarea id="extra" name="extra" rows={3} defaultValue={initial.extra} maxLength={2000} className={`${inputCls} py-3`} />
      </Field>
      <div className="flex flex-wrap gap-4 border-t border-cream-300 pt-6">
        <button type="submit" name="intent" value="submit" disabled={pending} className="btn btn-primary">
          {pending ? "Saving…" : initial.status === "draft" ? "Submit my research" : "Send updated submission"}
        </button>
        <button type="submit" name="intent" value="draft" disabled={pending} className="btn btn-ghost">
          Save draft
        </button>
      </div>
    </form>
  );
}
