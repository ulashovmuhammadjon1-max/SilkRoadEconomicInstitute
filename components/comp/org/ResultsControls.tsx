"use client";

import { useState } from "react";
import { issueCertificates, setResults } from "@/app/competition/organizer/actions";
import { Act } from "./Act";

export function ResultsControls({ finalized, published }: { finalized: boolean; published: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {!finalized ? (
        <Act label="Finalize results" variant="orange" confirm="Finalize? Judges will no longer be able to change scores." run={() => setResults(true, false)} />
      ) : (
        <Act label="Reopen scoring" variant="ghost" confirm="Reopen scoring? Results will be hidden from the public again." run={() => setResults(false, false)} />
      )}
      {finalized && !published && <Act label="Publish results" variant="ink" confirm="Publish the leaderboard to everyone?" run={() => setResults(true, true)} />}
      {published && <Act label="Unpublish" variant="ghost" run={() => setResults(true, false)} />}
    </div>
  );
}

export function CertificateControls({ disabled }: { disabled: boolean }) {
  const [participation, setParticipation] = useState(true);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="inline-flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={participation} onChange={(e) => setParticipation(e.target.checked)} className="h-5 w-5 accent-pop-orange" />
        Include participation certificates
      </label>
      <Act label="Issue certificates" variant="orange" disabled={disabled} run={() => issueCertificates(participation)} />
    </div>
  );
}
