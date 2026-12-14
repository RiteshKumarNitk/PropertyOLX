"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, MapPin, Search, ArrowUpRight } from "lucide-react";
import { api } from "@/lib/client";

export function SearchBox({cities,city="Jaipur"}:{cities:string[];city?:string}) {
  const [purpose,setPurpose] = useState("BUY");
  const [selected,setSelected] = useState(city);
  const [query,setQuery] = useState("");
  const [focused,setFocused] = useState(false);
  const [suggestions,setSuggestions] = useState<string[]>([]);
  const router = useRouter();
  useEffect(()=>{
    if (query.trim().length < 2 || !focused) return;
    let active = true;
    const timer = setTimeout(async ()=>{
      try {
        const data = await api<{items:{project:string|null;locality:{name:string}|null}[]}>("properties?"+new URLSearchParams({q:query,city:selected,size:"5",purpose}));
        if (active) setSuggestions([...new Set(data.items.flatMap(p=>[p.locality?.name,p.project]).filter((s):s is string=>!!s))].slice(0,6));
      } catch { if (active) setSuggestions([]); }
    },260);
    return ()=>{active=false;clearTimeout(timer);};
  },[query,selected,focused,purpose]);
  const go = (value=query) => router.push("/explore?"+new URLSearchParams({q:value,city:selected,purpose}));
  return <div className="hero-search">
    <div className="search-tabs" aria-label="Listing purpose">
      <button type="button" className={purpose==="BUY"?"current":""} onClick={()=>setPurpose("BUY")}>Buy</button>
      <button type="button" className={purpose==="RENT"?"current":""} onClick={()=>setPurpose("RENT")}>Rent</button>
      <button type="button" onClick={()=>router.push("/post")}>Sell <ArrowUpRight size={13}/></button>
    </div>
    <form className="search-form" onSubmit={e=>{e.preventDefault();go();}}>
      <label className="city-field"><MapPin size={17}/><select aria-label="City" value={selected} onChange={e=>{setSelected(e.target.value);setSuggestions([]);}}>{[...new Set([selected,...cities])].map(c=><option key={c}>{c}</option>)}</select><ChevronDown size={13}/></label>
      <div className="query-field"><Search size={18}/><input aria-label="Locality, project or property" placeholder="Search locality, project or property" value={query} onFocus={()=>setFocused(true)} onBlur={()=>setTimeout(()=>setFocused(false),160)} onChange={e=>{setSuggestions([]);setQuery(e.target.value);}}/>
      {focused&&suggestions.length>0&&<div className="suggestions">{suggestions.map(s=><button type="button" key={s} onClick={()=>go(s)}><MapPin size={15}/>{s}</button>)}</div>}</div>
      <button className="btn btn-primary search-submit" type="submit"><Search size={18}/> <span>Search</span></button>
    </form>
  </div>;
}
