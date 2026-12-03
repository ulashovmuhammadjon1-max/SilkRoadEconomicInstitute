"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { enterCompetitionCode } from "@/app/competition/actions";

/** "Enter Competition" button + access-code dialog. Validation happens on the server. */
export function AccessCode({ open: openInitially = false }: { open?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [pending, start] = useTransition();
  useEffect(() => {
    if (openInitially) ref.current?.showModal();
  }, [openInitially]);
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className="pop-btn pop-btn-orange text-base">
        Enter Competition <span aria-hidden="true">→</span>
      </button>
      <dialog ref={ref} aria-labelledby="code-title" className="m-auto w-[min(92vw,460px)] rounded-[32px] bg-pop-ink p-0 text-white backdrop:bg-pop-night/70 backdrop:backdrop-blur-sm">
        <form
          className="p-8"
          onSubmit={(e) => {
            e.preventDefault();
            setMsg(null);
            start(async () => {
              const r = await enterCompetitionCode(code);
              if (r.ok) {
                setOk(true);
                setTimeout(() => {
                  ref.current?.close();
                  router.refresh();
                }, 900);
              } else setMsg(r.message ?? "That didn't work.");
            });
          }}
        >
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-pop-yellow">Competition access</p>
          <h2 id="code-title" className="mt-2 text-3xl font-black">Enter the code</h2>
          <p className="mt-2 text-white/75">The organizers will announce it when the competition begins.</p>
          <label htmlFor="comp-code" className="sr-only">
            Competition code
          </label>
          <input
            id="comp-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={40}
            placeholder="ECON2026"
            aria-invalid={Boolean(msg) || undefined}
            aria-describedby={msg ? "code-msg" : undefined}
            className="mt-6 block w-full rounded-2xl border-2 border-white/20 bg-white/5 px-5 py-4 text-center font-mono text-3xl font-bold tracking-[0.2em] text-white outline-none placeholder:text-white/20 focus:border-pop-orange"
          />
          <p id="code-msg" role={msg ? "alert" : "status"} className={`mt-3 min-h-6 text-center font-semibold ${ok ? "text-pop-teal" : "text-pop-coral"}`}>
            {ok ? "You're in! Opening the competition…" : msg}
          </p>
          <div className="mt-4 flex gap-3">
            <button type="submit" disabled={pending || code.trim().length < 3 || ok} className="pop-btn pop-btn-orange flex-1 justify-center">
              {pending ? "Checking…" : "Unlock"}
            </button>
            <button type="button" onClick={() => ref.current?.close()} className="pop-btn border-2 border-white/25 text-white">
              Cancel
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
