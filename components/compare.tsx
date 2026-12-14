"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Columns2, X } from "lucide-react";
import { api } from "@/lib/client";
import { areaLabel, human, perSqft, rupees } from "@/lib/presentation";

type Pick = { slug: string; title: string };
const key = "nivara-compare";
const event = "nivara-compare-updated";
function subscribe(callback: () => void) {
  window.addEventListener(event, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(event, callback);
    window.removeEventListener("storage", callback);
  };
}
function snapshot() {
  try { return localStorage.getItem(key) ?? "[]"; }
  catch { return "[]"; }
}
function useShortlist(): Pick[] {
  const value = useSyncExternalStore(subscribe, snapshot, () => "[]");
  try {
    const entries: unknown = JSON.parse(value);
    return Array.isArray(entries) ? entries.filter((entry): entry is Pick =>
      typeof entry?.slug === "string" && typeof entry?.title === "string").slice(0, 3) : [];
  } catch { return []; }
}
function persist(list: Pick[]) {
  localStorage.setItem(key, JSON.stringify(list));
  window.dispatchEvent(new Event(event));
}
export function CompareToggle({ slug, title }: Pick) {
  const list = useShortlist();
  const selected = list.some(p => p.slug === slug);
  const [error, setError] = useState("");
  return <div className="compare-toggle"><button type="button" aria-pressed={selected}
    onClick={() => {
      setError("");
      if (!selected && list.length >= 3) { setError("Remove one property to add another."); return; }
      try { persist(selected ? list.filter(p => p.slug !== slug) : [...list, { slug, title }]); }
      catch { setError("Your browser could not save this selection."); }
    }}><Columns2 size={15}/>{selected ? "Selected" : "Compare"}</button>{error && <span role="status">{error}</span>}</div>;
}

export function CompareTray() {
  const picks = useShortlist();
  const path = usePathname();
  if (!picks.length || path === "/compare" || path.startsWith("/admin") || path === "/post") return null;
  return <aside className="compare-tray" aria-label="Selected properties">
    <div className="compare-tray-summary"><Columns2 size={21}/><div><strong>{picks.length} of 3 selected</strong><small>{picks.length === 1 ? "Add one more to compare" : "Compare your shortlist"}</small></div></div>
    <div className="compare-picks">{picks.map(p => <span key={p.slug}>{p.title}
      <button type="button" aria-label={"Remove " + p.title + " from comparison"} onClick={() => persist(picks.filter(x => x.slug !== p.slug))}><X size={14}/></button></span>)}</div>
    {picks.length >= 2 && <Link href="/compare" className="btn btn-primary">Compare <ArrowRight size={16}/></Link>}
  </aside>;
}

type Detail = {
  slug: string; title: string; price: string | null; purpose: string; bhk: number | null; area: string | null;
  areaUnit: { name: string } | null; category: { name: string } | null; locality: { name: string; city: { name: string } } | null;
  furnishing: { name: string } | null; construction: string | null; listedBy: string | null; maintenance: string | null;
  parking: number | null; images: {url:string}[]; amenities: { amenity: {name:string} }[];
  squareFeet: string | null; bathrooms: number | null; facing: { name: string } | null; demo: boolean;
};
// Rows where a single value is clearly "best" get highlighted: lowest price and rate, largest area.
const best: Record<string, (p: Detail) => number | null> = {
  "Asking price": p => p.price ? -Number(p.price) : null,
  "Price per sq ft": p => p.price && p.squareFeet && p.purpose === "BUY" ? -Number(p.price) / Number(p.squareFeet) : null,
  "Carpet area": p => p.squareFeet ? Number(p.squareFeet) : null,
};
const rows: [string, (p: Detail) => string | number | null | undefined][] = [
  ["Asking price", p => p.price ? rupees(p.price) + (p.purpose === "RENT" ? " / month" : "") : null],
  ["Location", p => p.locality && p.locality.name + ", " + p.locality.city.name],
  ["Property type", p => p.category?.name],
  ["Configuration", p => p.bhk ? p.bhk + " BHK" : null],
  ["Price per sq ft", p => p.purpose === "BUY" ? perSqft(p.price, p.squareFeet) : null],
  ["Carpet area", p => areaLabel(p.area, p.areaUnit?.name)],
  ["Bathrooms", p => p.bathrooms],
  ["Facing", p => p.facing?.name],
  ["Furnishing", p => p.furnishing?.name],
  ["Construction", p => p.construction && human(p.construction)],
  ["Listed by", p => p.listedBy && human(p.listedBy)],
  ["Maintenance", p => p.maintenance !== null ? rupees(p.maintenance) : null],
  ["Parking spaces", p => p.parking],
  ["Amenities", p => p.amenities.map(a => a.amenity.name).join(", ") || null],
];

export function Comparison() {
  const picks = useShortlist();
  const signature = picks.map(p => p.slug).join("|");
  const [state, setState] = useState<{ key: string; items: Record<string, Detail | null> }>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!signature) return;
    let active = true;
    const slugs = signature.split("|");
    void Promise.all(slugs.map(async slug => {
      const property = await api<Detail>("properties/" + encodeURIComponent(slug)).catch(() => null);
      return [slug, property] as const;
    })).then(entries => { if (active) setState({key: signature, items: Object.fromEntries(entries)}); });
    return () => { active = false; };
  }, [signature, attempt]);
  if (!picks.length) return <div className="empty"><h2>Start your shortlist</h2><p>Select Compare on up to three listings to see their details side by side.</p><Link href="/explore" className="btn btn-primary">Explore properties</Link></div>;
  if (state?.key !== signature) return <div className="notice" role="status">Loading property details…</div>;
  return <>
    {picks.some(p => !state.items[p.slug]) && <p className="notice">Some property details are unavailable. <button className="text-link" onClick={() => { setState(undefined); retry(value => value + 1); }}>Retry</button></p>}
    <div className="comparison-scroll" tabIndex={0} role="region" aria-label="Property comparison table">
      <table className="comparison-table"><thead><tr><th scope="col">Property details</th>{picks.map(p => {
        const item = state.items[p.slug];
        return <th scope="col" key={p.slug}>
          {item?.images[0] && <img src={item.images[0].url} alt="" />}
          <div><Link href={"/property/" + encodeURIComponent(p.slug)}>{p.title}</Link><button type="button" aria-label={"Remove " + p.title} onClick={() => persist(picks.filter(x => x.slug !== p.slug))}><X size={16}/></button></div>
        </th>;
      })}</tr></thead><tbody>
        {rows.map(([label, value]) => {
          const scores = picks.map(p => { const item = state.items[p.slug]; return item && best[label] ? best[label](item) : null; });
          const valid = scores.filter((v): v is number => v != null);
          const top = valid.length > 1 && new Set(valid).size > 1 ? Math.max(...valid) : null;
          return <tr key={label}><th scope="row">{label}</th>{picks.map((p, i) => {
            const item = state.items[p.slug];
            const winner = top != null && scores[i] === top;
            return <td key={p.slug} className={winner ? "best" : undefined}>{item ? value(item) ?? "—" : "—"}{winner && <span className="best-tag">{label === "Carpet area" ? "Largest" : "Lowest"}</span>}</td>;
          })}</tr>;
        })}
      </tbody></table>
    </div>
    {picks.length < 3 && <Link className="btn btn-outline compare-add" href="/explore">Add another property <ArrowRight size={16}/></Link>}
  </>;
}
