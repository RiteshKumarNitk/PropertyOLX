"use client";
import { useState } from "react";
import { Bell, BellRing } from "lucide-react";
import { api } from "@/lib/client";

/** Saves the current filters so the user is alerted when a matching listing is published. */
export function SaveSearch({ query, signedIn }: { query: Record<string, string>; signedIn: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState("");
  const filters = new URLSearchParams(Object.entries(query).filter(([k]) => !["page", "size", "sort"].includes(k)));
  async function save() {
    if (!signedIn) { location.assign("/login?next=" + encodeURIComponent("/explore?" + new URLSearchParams(query))); return; }
    setState("busy"); setError("");
    try { await api("saved-searches", "POST", { query: filters.toString() }); setState("saved"); }
    catch (e) { setError((e as Error).message); setState("idle"); }
  }
  if (state === "saved") return <a className="btn btn-ghost btn-sm save-search" href="/saved#searches"><BellRing size={15} />Search saved · Manage</a>;
  return <span className="save-search-wrap">
    <button type="button" className="btn btn-outline btn-sm save-search" disabled={state === "busy"} onClick={save} title="Get notified when a new listing matches these filters"><Bell size={15} />{state === "busy" ? "Saving…" : "Save search"}</button>
    {error && <span className="field-error" role="alert">{error}</span>}
  </span>;
}
