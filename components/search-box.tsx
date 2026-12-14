"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Building, ChevronDown, MapPin, Search } from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/client";

type Suggestion = { label: string; kind: "Locality" | "Project"; params: Record<string, string> };
const tabs = [["BUY", "Buy"], ["RENT", "Rent"], ["COMMERCIAL", "Commercial"]] as const;

export function SearchBox({ cities, city = "Jaipur", localities = [] }: { cities: string[]; city?: string; localities?: string[] }) {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("BUY");
  const [selected, setSelected] = useState(city);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [remote, setRemote] = useState<Suggestion[]>([]);
  const [known, setKnown] = useState<string[]>(localities);
  const router = useRouter();
  const scope = (extra: Record<string, string>) => ({ city: selected, ...(tab === "COMMERCIAL" ? { segment: "COMMERCIAL" } : { purpose: tab }), ...extra });

  useEffect(() => {
    if (localities.length) return;
    let live = true;
    api<{ localities: { name: string }[] }>("masters").then(m => { if (live) setKnown(m.localities.map(l => l.name)); }).catch(() => null);
    return () => { live = false; };
  }, [localities.length]);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const data = await api<{ items: { project: string | null; title: string | null }[] }>("properties?" + new URLSearchParams({ q: term, city: selected, size: "6" }));
        if (live) setRemote([...new Set(data.items.map(p => p.project).filter((s): s is string => !!s))].slice(0, 4).map(label => ({ label, kind: "Project" as const, params: { q: label } })));
      } catch { if (live) setRemote([]); }
    }, 220);
    return () => { live = false; clearTimeout(timer); };
  }, [query, selected]);

  const suggestions = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (term.length < 2) return [];
    const places: Suggestion[] = known.filter(l => l.toLowerCase().includes(term)).slice(0, 5).map(label => ({ label, kind: "Locality", params: { locality: label } }));
    return [...places, ...remote.filter(r => !places.some(p => p.label === r.label))].slice(0, 7);
  }, [query, known, remote]);

  const go = (extra: Record<string, string> = query.trim() ? { q: query.trim() } : {}) => router.push("/explore?" + new URLSearchParams(scope(extra)));
  return <div className="hero-search">
    <div className="search-tabs" role="tablist" aria-label="What are you looking for?">
      {tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "current" : ""} onClick={() => setTab(id)}>{label}</button>)}
      <Link href="/post" className="search-tab-link">Sell / Rent out <span>Free</span></Link>
    </div>
    <form className="search-form" role="search" onSubmit={e => { e.preventDefault(); const s = suggestions[active]; if (open && s) go(s.params); else go(); }}>
      <label className="city-field"><MapPin size={16}/><select aria-label="City" value={selected} onChange={e => setSelected(e.target.value)}>{[...new Set([selected, ...cities])].map(c => <option key={c}>{c}</option>)}</select><ChevronDown size={13}/></label>
      <div className="query-field"><Search size={17}/>
        <input aria-label="Search locality, project or property" placeholder="Search locality, project or landmark" value={query} autoComplete="off"
          role="combobox" aria-expanded={open && suggestions.length > 0} aria-controls="search-suggestions" aria-activedescendant={active >= 0 ? "suggestion-" + active : undefined}
          onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={e => {
            if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive(i => Math.min(suggestions.length - 1, i + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive(i => Math.max(-1, i - 1)); }
            if (e.key === "Escape") setOpen(false);
          }}
          onChange={e => { setQuery(e.target.value); setActive(-1); setOpen(true); if (e.target.value.trim().length < 2) setRemote([]); }}/>
        {open && suggestions.length > 0 && <div className="suggestions" id="search-suggestions" role="listbox">{suggestions.map((s, i) =>
          <button type="button" role="option" id={"suggestion-" + i} aria-selected={i === active} key={s.kind + s.label} onMouseDown={e => e.preventDefault()} onClick={() => go(s.params)}>
            {s.kind === "Locality" ? <MapPin size={15}/> : <Building size={15}/>}<span>{s.label}</span><small>{s.kind}</small></button>)}</div>}
      </div>
      <button className="btn btn-primary search-submit" type="submit"><Search size={17}/><span>Search</span></button>
    </form>
  </div>;
}
