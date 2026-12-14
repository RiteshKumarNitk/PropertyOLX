import Link from "next/link";
import { ArrowUpRight, BedDouble, MapPin, Scan } from "lucide-react";
import { type CardProperty } from "@/lib/properties";
import { human, rupees } from "@/lib/presentation";
import { SaveButton } from "./interactions";
import { CompareToggle } from "./compare";

export function PropertyCard({p,saved=false}:{p:CardProperty;saved?:boolean}) {
  return <article className="property-card">
    <div className="card-photo">
      <Link href={"/property/"+p.slug} aria-label={p.title||"View property"}><img src={p.images[0]?.url || "/photos/house.jpg"} alt={p.title || "Property"} loading="lazy"/></Link>
      <div className="card-badges">{p.featured&&<span className="featured">Featured</span>}{p.demo&&<span>Demo</span>}</div>
      <SaveButton id={p.id} initial={saved}/>
    </div>
    <div className="card-body">
      <div className="card-price">{rupees(p.price)}{p.purpose==="RENT"&&<small> / month</small>}<span>{p.listedBy?human(p.listedBy):""}</span></div>
      <Link className="card-title" href={"/property/"+p.slug}>{p.title}</Link>
      <div className="muted line"><MapPin size={15}/>{p.locality?.name}, {p.locality?.city.name}</div>
      <div className="card-facts">{p.bhk?<span><BedDouble size={16}/>{p.bhk} BHK</span>:null}<span><Scan size={15}/>{p.area?.toString()} {p.areaUnit?.name}</span><span>{p.furnishing?.name||p.category?.name}</span></div>
      <div className="card-footer"><CompareToggle slug={p.slug} title={p.title || "Property"}/><Link href={"/property/"+p.slug}>View details <ArrowUpRight size={15}/></Link></div>
    </div>
  </article>;
}
export function CardGrid({items,saved=[]}:{items:CardProperty[];saved?:string[]}) {
  if (!items.length) return <div className="empty"><strong>No properties found</strong><p>Try another locality or change the filters.</p><Link href="/explore">Browse all properties</Link></div>;
  return <div className="card-grid">{items.map(p=><PropertyCard key={p.id} p={p} saved={saved.includes(p.id)}/>)}</div>;
}
