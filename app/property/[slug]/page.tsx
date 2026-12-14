import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { headers } from "next/headers";
import { BedDouble, Building2, Check, MapPin, Scan, UserRound } from "lucide-react";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { publicDetail, search } from "@/lib/properties";
import { human,rupees } from "@/lib/presentation";
import { CardGrid } from "@/components/cards";
import { Gallery,PropertyActions,SaveButton } from "@/components/interactions";
import { CompareToggle } from "@/components/compare";

const detail=cache(publicDetail);
export async function generateMetadata({params}:{params:Promise<{slug:string}>}){
  const p=await detail((await params).slug);
  if(!p)return {title:"Property unavailable"};
  const canonical="/property/"+p.slug;
  return {title:p.title,description:p.description?.slice(0,155),alternates:{canonical},openGraph:{title:p.title??undefined,description:p.description?.slice(0,155),url:canonical,images:p.images.map(i=>i.url)}};
}
export default async function Property({params}:{params:Promise<{slug:string}>}){
 const p=await detail((await params).slug);
 if(!p)notFound();
 const user=await currentUser(await headers());
 const saved=user?await db.favourite.findMany({where:{userId:user.id},select:{propertyId:true}}):[];
 const related=await search({city:p.locality?.city.name,purpose:p.purpose??undefined,size:"4"});
 const facts=[
   ["Property type",p.category?.name],["Configuration",p.bhk?p.bhk+" BHK":null],["Carpet area",p.area?p.area.toString()+" "+p.areaUnit?.name:null],
   ["Built-up area",p.builtUpArea?p.builtUpArea.toString()+" "+p.areaUnit?.name:null],["Bedrooms",p.bedrooms],["Bathrooms",p.bathrooms],
   ["Balconies",p.balconies],["Floor",p.floor!=null?p.floor+" of "+(p.totalFloors??"—"):null],["Facing",p.facing?.name],["Furnishing",p.furnishing?.name],["Parking",p.parking],
   ["Construction",p.construction?human(p.construction):null],["Property age",p.age!=null?p.age+" years":null],["Maintenance",p.maintenance?rupees(p.maintenance):null],
   ["Deposit",p.deposit?rupees(p.deposit):null],["Availability",p.availableAt?.toISOString().slice(0,10)],["Listed on",p.publishedAt?.toISOString().slice(0,10)],
 ];
 const base=process.env.BETTER_AUTH_URL||"http://localhost:3000";
 const schema={"@context":"https://schema.org","@type":"RealEstateListing",name:p.title,description:p.description,url:new URL("/property/"+p.slug,base).href,
   image:p.images.map(i=>new URL(i.url,base).href),offers:{"@type":"Offer",price:p.price?.toString(),priceCurrency:"INR"},
   address:{"@type":"PostalAddress",streetAddress:p.address,addressLocality:p.locality?.name,addressRegion:p.locality?.city.name,postalCode:p.pin,addressCountry:"IN"}};
 return <div className="container page listing-page"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
 <nav className="breadcrumbs"><Link href="/">Home</Link> / <Link href="/explore">Explore</Link> / {p.locality?.name}</nav>
 <div className="detail-head"><div><div className="listing-purpose"><span>{p.purpose==="RENT"?"For rent":"For sale"}</span>{p.demo&&<small>Demonstration listing</small>}</div><h1>{p.title}</h1><p className="line muted"><MapPin size={16}/>{p.locality?.name}, {p.locality?.city.name}</p></div>
 <div className="listing-tools"><CompareToggle slug={p.slug} title={p.title || "Property"}/><SaveButton id={p.id} initial={saved.some(s=>s.propertyId===p.id)}/></div></div>
 <Gallery images={p.images.map(i=>i.url)} title={p.title??"Property"}/>
 <div className="details"><div className="stack">
 <div className="listing-highlights">{p.category&&<div><Building2/><span><small>Property type</small><strong>{p.category.name}</strong></span></div>}{p.bhk&&<div><BedDouble/><span><small>Configuration</small><strong>{p.bhk} BHK</strong></span></div>}{p.area&&<div><Scan/><span><small>Carpet area</small><strong>{String(p.area)} {p.areaUnit?.name}</strong></span></div>}</div>
 <nav className="listing-sections" aria-label="Listing sections"><a href="#overview">Overview</a><a href="#description">Description</a>{p.amenities.length>0&&<a href="#amenities">Amenities</a>}<a href="#contact-advertiser">Contact</a></nav>
 <section className="panel" id="overview"><h2>Property overview</h2><dl className="detail-facts">{facts.filter(([,value])=>value!=null).map(([label,value])=><div key={String(label)}><dt>{label}</dt><dd>{value?.toString()}</dd></div>)}</dl></section>
 <section className="panel" id="description"><h2>About this property</h2><p className="prose-copy">{p.description}</p><p className="muted line" style={{marginTop:12}}><MapPin size={16}/>{p.address}, {p.locality?.city.name} {p.pin}</p></section>
 {p.amenities.length>0&&<section className="panel" id="amenities"><h2>Amenities</h2><div className="listing-amenities">{p.amenities.map(a=><span key={a.amenity.name}><Check size={16}/>{a.amenity.name}</span>)}</div></section>}
 </div><aside className="panel stack advertiser-panel" id="contact-advertiser"><div><small>{p.purpose==="RENT"?"Monthly rent":"Asking price"}</small><div className="price">{rupees(p.price)}</div>{p.negotiable&&<small>Negotiable</small>}</div><div className="advertiser"><span><UserRound size={20}/></span><div><strong>{p.contactName}</strong><p className="muted">{p.listedBy?human(p.listedBy):"Advertiser"}</p></div></div><PropertyActions id={p.id} demo={p.demo}/></aside></div>
 {related.items.some(i=>i.id!==p.id)&&<section className="section"><div className="section-head"><h2>Similar properties</h2></div><CardGrid items={related.items.filter(x=>x.id!==p.id).slice(0,3)} saved={saved.map(s=>s.propertyId)}/></section>}</div>;
}
