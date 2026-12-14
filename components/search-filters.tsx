"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect,useRef } from "react";
const choices=(values:string[])=>values.map(value=>({value,label:value.replaceAll("_"," ").toLowerCase().replace(/^./,s=>s.toUpperCase())}));
export function SearchFilters({query,cities,categories,furnishings}:{query:Record<string,string>;cities:string[];categories:{id:string;name:string}[];furnishings:{id:string;name:string}[]}){
 const router=useRouter();
 const form=useRef<HTMLFormElement>(null);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 const submit=()=>{
   if(timer.current)clearTimeout(timer.current);
   if(!form.current?.reportValidity())return;
   const params=new URLSearchParams();
   new FormData(form.current).forEach((value,key)=>{if(typeof value==="string"&&value.trim())params.set(key,value.trim());});
   router.push("/explore?"+params,{scroll:false});
 };
 const select=(label:string,name:string,items:{value:string;label:string}[],empty="Any")=><label>{label}<select name={name} defaultValue={query[name]||""}><option value="">{empty}</option>{items.map(i=><option key={i.value} value={i.value}>{i.label}</option>)}</select></label>;
 const input=(label:string,name:string,type="text")=><label>{label}<input name={name} type={type} defaultValue={query[name]||""} min={type==="number"?0:undefined} step={type==="number"?"any":undefined}/></label>;
 return <form ref={form} className="panel filters" action="/explore" onSubmit={e=>{e.preventDefault();submit();}}>
 <div className="filter-heading"><h3>Filters</h3><Link href="/explore">Reset</Link></div><label>Search<input name="q" defaultValue={query.q||""} maxLength={120} placeholder="Project, locality or title" onChange={()=>{if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(submit,450);}}/></label>
 <input type="hidden" name="sort" value={query.sort||""}/>
 {select("City","city",cities.map(value=>({value,label:value})))}{input("Locality","locality")}{select("Purpose","purpose",choices(["BUY","RENT"]))}
 {select("Segment","segment",choices(["RESIDENTIAL","COMMERCIAL"]))}{select("Category","category",categories.map(c=>({value:c.id,label:c.name})))}
 <div className="filter-pair">{input("Min budget (₹)","minPrice","number")}{input("Max budget (₹)","maxPrice","number")}</div>
 <details className="more-filters" open={["bhk","minArea","maxArea","furnishing","construction","listedBy","age","availability","featured"].some(key=>!!query[key])}><summary>More filters</summary><div className="stack">
 {input("BHK","bhk","number")}
 {input("Minimum area (sq ft)","minArea","number")}{input("Maximum area (sq ft)","maxArea","number")}
 {select("Furnishing","furnishing",furnishings.map(c=>({value:c.id,label:c.name})))}{select("Construction","construction",choices(["READY","UNDER_CONSTRUCTION"]))}
 {select("Listed by","listedBy",choices(["OWNER","BROKER","BUILDER"]))}{input("Maximum age (years)","age","number")}{select("Availability","availability",choices(["NOW","FUTURE"]))}
 <label><input type="checkbox" name="featured" value="true" defaultChecked={query.featured==="true"}/>Featured only</label>
 </div></details>
 <button className="btn btn-primary">Apply filters</button>
 </form>;
}
