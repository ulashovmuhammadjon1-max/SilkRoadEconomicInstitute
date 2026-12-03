"use client";

import { useEffect, useState } from "react";

export type AccountUser = { name: string; email: string } | null;

// One session request per page load, shared by every header component.
let pending: Promise<AccountUser> | null = null;
function load() {
  pending ??= fetch("/api/member-auth/get-session", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (d?.user ? { name: d.user.name as string, email: d.user.email as string } : null))
    .catch(() => null);
  return pending;
}

/** The signed-in SREI member (undefined while loading, null when signed out). */
export function useAccount() {
  const [user, setUser] = useState<AccountUser | undefined>(undefined);
  useEffect(() => {
    let live = true;
    load().then((u) => live && setUser(u));
    return () => {
      live = false;
    };
  }, []);
  return user;
}

// Whether to show the "Admin dashboard" link (display only; /admin checks on the server).
let adminPending: Promise<string | null> | null = null;
function loadAdmin() {
  adminPending ??= fetch("/api/me/admin", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (d?.admin ? String(d.href) : null))
    .catch(() => null);
  return adminPending;
}

/** The admin dashboard link for administrators, or null. Only asked once a member is signed in. */
export function useAdminLink(signedIn: boolean) {
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    loadAdmin().then((h) => live && setHref(h));
    return () => {
      live = false;
    };
  }, [signedIn]);
  return href;
}
