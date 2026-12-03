"use client";

import { useActionState } from "react";
import { verifyAdmin, type VerifyState } from "@/app/admin/actions";

export function VerifyForm() {
  const [state, action, pending] = useActionState<VerifyState, FormData>(verifyAdmin, {});
  return (
    <form action={action} className="mt-8 space-y-4">
      <div>
        <label htmlFor="admin-password" className="mb-1 block text-sm font-medium text-navy">
          Admin password
        </label>
        <input
          id="admin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="w-full border border-cream-400 bg-white px-3 py-3 text-base focus:border-navy focus:outline-none focus:ring-2 focus:ring-turquoise/40"
        />
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-rust">
          {state.error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="btn btn-primary w-full justify-center disabled:opacity-60">
        {pending ? "Checking…" : "Continue to the dashboard"}
      </button>
    </form>
  );
}
