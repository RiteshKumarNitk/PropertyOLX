"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";

type Option = { id: string; name: string; segment?: string };
type Values = Record<string, string>;
const buyBudgets: [string, string][] = [["", "No limit"], ["2500000", "₹25 Lac"], ["5000000", "₹50 Lac"], ["7500000", "₹75 Lac"], ["10000000", "₹1 Cr"], ["15000000", "₹1.5 Cr"], ["20000000", "₹2 Cr"], ["30000000", "₹3 Cr"], ["50000000", "₹5 Cr"]];
const rentBudgets: [string, string][] = [["", "No limit"], ["10000", "₹10,000"], ["20000", "₹20,000"], ["30000", "₹30,000"], ["50000", "₹50,000"], ["75000", "₹75,000"], ["100000", "₹1 Lac"], ["200000", "₹2 Lac"]];
const filterKeys = ["purpose", "segment", "category", "locality", "minPrice", "maxPrice", "bhk", "furnishing", "listedBy", "construction", "minArea", "maxArea", "age", "availability", "featured", "q"];

export function activeFilterCount(query: Values) {
  return filterKeys.filter(k => query[k]).length;
}

export function SearchFilters({ query, cities, localities, categories, furnishings, total }: {
  query: Values; cities: string[]; localities: { name: string; city: string }[]; categories: Option[]; furnishings: Option[]; total: number;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Values>(query);
  const [open, setOpen] = useState(false);
  const signature = JSON.stringify(query);
  useEffect(() => { setValues(JSON.parse(signature)); }, [signature]);
  useEffect(() => {
    document.body.classList.toggle("sheet-open", open);
    return () => document.body.classList.remove("sheet-open");
  }, [open]);

  const desktop = () => typeof window !== "undefined" && window.matchMedia("(min-width: 900px)").matches;
  const push = (next: Values) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v && k !== "page") params.set(k, v);
    router.push(params.size ? "/explore?" + params : "/explore", { scroll: false });
  };
  // Desktop applies each change immediately; the mobile sheet waits for "Show results".
  const update = (patch: Values, immediate = true) => {
    const next = { ...values, ...patch };
    if (patch.purpose !== undefined && patch.purpose !== values.purpose) { next.minPrice = ""; next.maxPrice = ""; }
    if (patch.segment !== undefined) { next.category = ""; if (patch.segment === "COMMERCIAL") next.bhk = ""; }
    if (patch.city !== undefined) next.locality = "";
    setValues(next);
    if (immediate && desktop()) push(next);
  };
  const chips = (key: string, items: [string, string][], label: string) => <fieldset className="filter-group"><legend>{label}</legend><div className="chip-row">
    {items.map(([value, text]) => <button type="button" key={value} className="chip" aria-pressed={values[key] === value} onClick={() => update({ [key]: values[key] === value ? "" : value })}>{text}</button>)}
  </div></fieldset>;
  const budgets = values.purpose === "RENT" ? rentBudgets : buyBudgets;
  const segment = values.segment || categories.find(c => c.id === values.category)?.segment || "";
  const types = categories.filter(c => !segment || c.segment === segment);
  const cityLocalities = localities.filter(l => !values.city || l.city === values.city);
  const count = activeFilterCount(query);

  return <>
    <div className="filter-trigger">
      <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="search-filters"><SlidersHorizontal size={15}/> Filters{count > 0 && <span className="count">{count}</span>}</button>
    </div>
    {open && <div className="sheet-backdrop" onClick={() => setOpen(false)} aria-hidden/>}
    <aside id="search-filters" className={"filters" + (open ? " open" : "")} aria-label="Search filters">
      <form onSubmit={e => { e.preventDefault(); push(values); setOpen(false); }}>
        <div className="filter-heading"><h2>Filters</h2><button type="button" className="text-link" onClick={() => { const next = { city: values.city ?? "", sort: values.sort ?? "" }; setValues(next); if (desktop()) push(next); }}>Clear all</button>
          <button type="button" className="sheet-close" aria-label="Close filters" onClick={() => setOpen(false)}><X size={20}/></button></div>
        <div className="segmented" role="group" aria-label="Purpose">
          {[["", "All"], ["BUY", "Buy"], ["RENT", "Rent"]].map(([v, t]) => <button type="button" key={v} aria-pressed={(values.purpose ?? "") === v} onClick={() => update({ purpose: v })}>{t}</button>)}
        </div>
        <label className="filter-group">Keyword<input name="q" value={values.q ?? ""} maxLength={120} placeholder="Project, landmark or title" onChange={e => setValues({ ...values, q: e.target.value })} onBlur={() => { if (desktop() && (values.q ?? "") !== (query.q ?? "")) push(values); }}/></label>
        <div className="filter-pair">
          <label>City<select value={values.city ?? ""} onChange={e => update({ city: e.target.value })}><option value="">All cities</option>{cities.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Locality<select value={values.locality ?? ""} onChange={e => update({ locality: e.target.value })}><option value="">All localities</option>{cityLocalities.map(l => <option key={l.city + l.name} value={l.name}>{l.name}</option>)}</select></label>
        </div>
        {chips("segment", [["RESIDENTIAL", "Residential"], ["COMMERCIAL", "Commercial"]], "Segment")}
        {chips("category", types.map(c => [c.id, c.name]), "Property type")}
        <fieldset className="filter-group"><legend>Budget {values.purpose === "RENT" ? "(per month)" : ""}</legend><div className="filter-pair">
          <select aria-label="Minimum budget" value={values.minPrice ?? ""} onChange={e => update({ minPrice: e.target.value })}>{budgets.map(([v, t]) => <option key={v} value={v}>{v ? "Min " + t : "No min"}</option>)}</select>
          <select aria-label="Maximum budget" value={values.maxPrice ?? ""} onChange={e => update({ maxPrice: e.target.value })}>{budgets.map(([v, t]) => <option key={v} value={v}>{v ? "Max " + t : t}</option>)}</select>
        </div></fieldset>
        {segment !== "COMMERCIAL" && chips("bhk", [["1", "1 BHK"], ["2", "2 BHK"], ["3", "3 BHK"], ["4", "4 BHK"], ["5", "5 BHK"]], "Bedrooms")}
        {chips("furnishing", furnishings.map(f => [f.id, f.name]), "Furnishing")}
        {chips("listedBy", [["OWNER", "Owner"], ["BROKER", "Broker"], ["BUILDER", "Builder"]], "Posted by")}
        {chips("construction", [["READY", "Ready to move"], ["UNDER_CONSTRUCTION", "Under construction"]], "Construction status")}
        <details className="more-filters" open={["minArea", "maxArea", "age", "availability", "featured"].some(k => !!query[k])}><summary>More filters</summary><div className="stack">
          <div className="filter-pair">
            <label>Min area (sq ft)<input type="number" min={0} inputMode="numeric" value={values.minArea ?? ""} onChange={e => setValues({ ...values, minArea: e.target.value })} onBlur={() => desktop() && push(values)}/></label>
            <label>Max area (sq ft)<input type="number" min={0} inputMode="numeric" value={values.maxArea ?? ""} onChange={e => setValues({ ...values, maxArea: e.target.value })} onBlur={() => desktop() && push(values)}/></label>
          </div>
          <label>Property age<select value={values.age ?? ""} onChange={e => update({ age: e.target.value })}><option value="">Any age</option><option value="1">Up to 1 year</option><option value="5">Up to 5 years</option><option value="10">Up to 10 years</option></select></label>
          {chips("availability", [["NOW", "Available now"], ["FUTURE", "Available later"]], "Availability")}
          <label className="check"><input type="checkbox" checked={values.featured === "true"} onChange={e => update({ featured: e.target.checked ? "true" : "" })}/>Featured listings only</label>
        </div></details>
        <div className="sheet-actions"><button type="button" className="btn btn-outline" onClick={() => { setValues({ city: values.city ?? "" }); }}>Reset</button><button className="btn btn-primary">Show results</button></div>
        <button className="btn btn-primary desktop-apply">Apply</button>
        <p className="filter-total" aria-live="polite">{total} {total === 1 ? "property" : "properties"} match</p>
      </form>
    </aside>
  </>;
}
