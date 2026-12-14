import Link from "next/link";
import { BedDouble, Camera, MapPin, Ruler, Sofa, Building2, ChevronRight } from "lucide-react";
import { type CardProperty } from "@/lib/properties";
import { areaLabel, human, perSqft, rupees, timeAgo } from "@/lib/presentation";
import { SaveButton } from "./interactions";
import { CompareToggle } from "./compare";
import { Photo } from "./photo";

const place = (p: CardProperty) => [p.locality?.name, p.locality?.city.name].filter(Boolean).join(", ");
const href = (p: CardProperty) => "/property/" + p.slug;

function Badges({ p }: { p: CardProperty }) {
  return <div className="card-badges">
    {p.featured && <span className="badge-featured">Featured</span>}
    {p.demo && <span className="badge-demo" title="Fictional listing for demonstration">Demo</span>}
  </div>;
}

/** Compact grid card used on the home page, saved properties and similar listings. */
export function PropertyCard({ p, saved = false, priority = false }: { p: CardProperty; saved?: boolean; priority?: boolean }) {
  const rate = p.purpose === "BUY" ? perSqft(p.price, p.squareFeet) : null;
  return <article className="property-card">
    <div className="card-photo">
      <Link href={href(p)} aria-label={p.title || "View property"} tabIndex={-1}>
        <Photo src={p.images[0]?.url || "/photos/house.jpg"} alt={p.title || "Property"} sizes="(max-width: 720px) 100vw, (max-width: 1100px) 50vw, 380px" priority={priority}/>
      </Link>
      <Badges p={p}/>
      <SaveButton id={p.id} initial={saved}/>
      {p.images.length > 1 && <span className="photo-count"><Camera size={12}/>{p.images.length}</span>}
    </div>
    <div className="card-body">
      <div className="card-price"><strong>{rupees(p.price)}</strong>{p.purpose === "RENT" ? <small>/ month</small> : rate && <small>{rate}</small>}</div>
      <Link className="card-title" href={href(p)}>{p.title}</Link>
      <div className="card-place"><MapPin size={13}/>{place(p)}</div>
      <div className="card-facts">
        {p.bhk ? <span><BedDouble size={14}/>{p.bhk} BHK</span> : <span><Building2 size={14}/>{p.category?.name}</span>}
        <span><Ruler size={14}/>{areaLabel(p.area, p.areaUnit?.name)}</span>
        {p.furnishing && <span><Sofa size={14}/>{p.furnishing.name}</span>}
      </div>
    </div>
    <div className="card-footer">
      <span>{p.listedBy ? human(p.listedBy) : "Advertiser"} · {timeAgo(p.publishedAt)}</span>
      <CompareToggle slug={p.slug} title={p.title || "Property"}/>
    </div>
  </article>;
}

/** Horizontal result row used on the search page. */
export function PropertyRow({ p, saved = false, priority = false }: { p: CardProperty; saved?: boolean; priority?: boolean }) {
  const rate = p.purpose === "BUY" ? perSqft(p.price, p.squareFeet) : null;
  const facts: [string, string | null | undefined][] = [
    [p.category?.segment === "COMMERCIAL" || !p.bhk ? "Type" : "Configuration", p.bhk ? p.bhk + " BHK " + (p.category?.name === "Flat / Apartment" ? "Flat" : p.category?.name ?? "") : p.category?.name],
    [p.category?.name === "Residential Plot" ? "Plot area" : "Carpet area", areaLabel(p.area, p.areaUnit?.name)],
    ["Furnishing", p.furnishing?.name],
    ["Status", p.construction === "UNDER_CONSTRUCTION" ? "Under construction" : p.category?.name === "Residential Plot" ? null : "Ready to move"],
  ];
  return <article className="property-row">
    <div className="row-photo">
      <Link href={href(p)} aria-label={p.title || "View property"} tabIndex={-1}>
        <Photo src={p.images[0]?.url || "/photos/house.jpg"} alt={p.title || "Property"} sizes="(max-width: 720px) 100vw, 300px" priority={priority}/>
      </Link>
      <Badges p={p}/>
      <SaveButton id={p.id} initial={saved}/>
      {p.images.length > 1 && <span className="photo-count"><Camera size={12}/>{p.images.length} photos</span>}
    </div>
    <div className="row-body">
      <div className="row-head">
        <div>
          <Link className="row-title" href={href(p)}>{p.title}</Link>
          <div className="card-place"><MapPin size={13}/>{p.project && p.project !== p.title ? p.project + " · " : ""}{place(p)}</div>
        </div>
        <div className="row-price"><strong>{rupees(p.price)}</strong><small>{p.purpose === "RENT" ? "per month" : rate}</small></div>
      </div>
      <dl className="row-facts">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {p.excerpt && <p className="row-excerpt">{p.excerpt}</p>}
      <div className="row-foot">
        <span className="row-meta">{p.listedBy ? human(p.listedBy) : "Advertiser"} · Posted {timeAgo(p.publishedAt).toLowerCase()}</span>
        <div className="row-actions"><CompareToggle slug={p.slug} title={p.title || "Property"}/><Link className="btn btn-primary btn-sm" href={href(p) + "#contact-advertiser"}>Contact <ChevronRight size={14}/></Link></div>
      </div>
    </div>
  </article>;
}

export function CardGrid({ items, saved = [], layout = "grid", emptyText }: { items: CardProperty[]; saved?: string[]; layout?: "grid" | "list"; emptyText?: string }) {
  if (!items.length) return <div className="empty"><strong>No properties found</strong><p>{emptyText ?? "Try another locality or remove a filter."}</p><Link className="btn btn-outline btn-sm" href="/explore">Browse all properties</Link></div>;
  if (layout === "list") return <div className="result-list">{items.map((p, i) => <PropertyRow key={p.id} p={p} saved={saved.includes(p.id)} priority={i < 2}/>)}</div>;
  return <div className="card-grid">{items.map((p, i) => <PropertyCard key={p.id} p={p} saved={saved.includes(p.id)} priority={i < 1}/>)}</div>;
}
