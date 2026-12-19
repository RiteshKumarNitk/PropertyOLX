import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { BedDouble, Building2, Check, MapPin, Ruler, UserRound, Sofa, CalendarDays, Compass, BadgeCheck } from "lucide-react";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { publicDetail, search } from "@/lib/properties";
import { areaLabel, human, perSqft, rupees, shortDate, timeAgo } from "@/lib/presentation";
import { CardGrid } from "@/components/cards";
import { Gallery,PropertyActions,SaveButton } from "@/components/interactions";
import { CompareToggle } from "@/components/compare";

const detail=cache(publicDetail);
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
  const p=await detail((await params).slug);
  if(!p)return {title:"Property unavailable",robots:{index:false}};
  const canonical="/property/"+p.slug;
  const where=[p.locality?.name,p.locality?.city.name].filter(Boolean).join(", ");
  const title=`${p.title} – ${rupees(p.price)}${p.purpose==="RENT"?"/month":""}${where?", "+where:""}`;
  const description=((p.purpose==="RENT"?"For rent: ":"For sale: ")+[p.bhk?p.bhk+" BHK":p.category?.name,areaLabel(p.area,p.areaUnit?.name),where].filter(Boolean).join(" · ")+". "+(p.description??"").split(/\n\s*\n/)[0]).slice(0,158);
  return {title,description,alternates:{canonical},
    // Fictional demo listings are never indexed.
    robots:p.demo?{index:false,follow:false}:undefined,
    openGraph:{type:"article",title,description,url:canonical,images:p.images.slice(0,4).map(i=>({url:i.url,alt:p.title??"Property photo"}))}};
}
export default async function Property({params}:{params:Promise<{slug:string}>}){
 const p=await detail((await params).slug);
 if(!p)notFound();
 const user=await currentUser(await headers());
 // Count the view with raw SQL so the listing's updatedAt is unchanged.
 const [saved,profile,related]=await Promise.all([
   user?db.favourite.findMany({where:{userId:user.id},select:{propertyId:true}}):[],
   user?db.userProfile.findUnique({where:{userId:user.id},select:{phone:true}}):null,
   search({city:p.locality?.city.name,purpose:p.purpose??undefined,size:"12"}),
   db.$executeRaw`UPDATE "Property" SET "viewCount" = "viewCount" + 1 WHERE "id" = ${p.id}`,
 ]);
 const score=(x:typeof related.items[number])=>(x.locality?.name===p.locality?.name?2:0)+(x.category?.name===p.category?.name?1:0);
 const similar=related.items.filter(x=>x.id!==p.id).sort((a,b)=>score(b)-score(a)).slice(0,4);
 const rate=p.purpose==="BUY"?perSqft(p.price,p.squareFeet):null;
 const plot=p.category?.name==="Residential Plot";
 const facts:[string,unknown][]=[
   ["Property type",p.category?.name],["Configuration",p.bhk?p.bhk+" BHK":null],[plot?"Plot area":"Carpet area",areaLabel(p.area,p.areaUnit?.name)],
   ["Built-up area",areaLabel(p.builtUpArea,p.areaUnit?.name)],["Bedrooms",p.bedrooms],["Bathrooms",p.bathrooms],
   ["Balconies",p.balconies],["Floor",p.floor!=null?(p.floor===0?"Ground":p.floor)+" of "+(p.totalFloors??"—"):null],["Facing",p.facing?.name],["Furnishing",p.furnishing?.name],["Covered parking",p.parking],
   ["Construction",p.construction?(p.construction==="READY"?"Ready to move":human(p.construction)):null],["Property age",p.age!=null?(p.age===0?"New":p.age+(p.age===1?" year":" years")):null],["Maintenance",p.maintenance?rupees(p.maintenance)+" / month":null],
   ["Security deposit",p.deposit?rupees(p.deposit):null],["Available from",p.availableAt?shortDate(p.availableAt):p.construction==="READY"?"Immediately":null],["Posted",p.publishedAt?shortDate(p.publishedAt):null],
 ];
 const base=process.env.BETTER_AUTH_URL||"http://localhost:3000";
 const schema={"@context":"https://schema.org","@type":"RealEstateListing",name:p.title,description:p.description,url:new URL("/property/"+p.slug,base).href,datePosted:p.publishedAt?.toISOString(),
   image:p.images.map(i=>new URL(i.url,base).href),offers:{"@type":"Offer",price:p.price?.toString(),priceCurrency:"INR",businessFunction:p.purpose==="RENT"?"http://purl.org/goodrelations/v1#LeaseOut":"http://purl.org/goodrelations/v1#Sell"},
   address:{"@type":"PostalAddress",addressLocality:p.locality?.name,addressRegion:p.locality?.city.name,postalCode:p.pin,addressCountry:"IN"},
   ...(p.squareFeet?{floorSize:{"@type":"QuantitativeValue",value:Number(p.squareFeet),unitCode:"FTK"}}:{}),...(p.bedrooms?{numberOfRooms:p.bedrooms}:{})};
 const [summary,...rest]=(p.description??"").split(/\n\s*\n/);
 return <div className="container page listing-page"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
 <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href={"/explore?city="+encodeURIComponent(p.locality?.city.name??"")}>{p.locality?.city.name}</Link><span>/</span><Link href={"/explore?"+new URLSearchParams({city:p.locality?.city.name??"",locality:p.locality?.name??""})}>{p.locality?.name}</Link></nav>
 <div className="detail-head">
   <div className="detail-title"><div className="listing-purpose"><span className="pill pill-info">{p.purpose==="RENT"?"For rent":"For sale"}</span>{p.construction==="READY"&&!plot&&<span className="pill pill-success">Ready to move</span>}{p.demo&&<span className="pill pill-demo">Demo listing · fictional</span>}</div>
     <h1>{p.title}</h1><p className="detail-place"><MapPin size={15}/>{p.project&&p.project!==p.title?p.project+", ":""}{p.locality?.name}, {p.locality?.city.name}</p></div>
   <div className="detail-price"><strong>{rupees(p.price)}{p.purpose==="RENT"&&<small> / month</small>}</strong><span>{rate}{p.negotiable&&<em> · Negotiable</em>}</span>
     <div className="listing-tools"><CompareToggle slug={p.slug} title={p.title || "Property"}/><SaveButton id={p.id} label initial={saved.some(s=>s.propertyId===p.id)}/></div></div>
 </div>
 <Gallery images={p.images.map(i=>i.url)} title={p.title??"Property"}/>
 <div className="details"><div className="stack detail-main">
 <div className="listing-highlights">
   {p.bhk?<div><BedDouble size={20}/><span><small>Configuration</small><strong>{p.bhk} BHK</strong></span></div>:<div><Building2 size={20}/><span><small>Property type</small><strong>{p.category?.name}</strong></span></div>}
   <div><Ruler size={20}/><span><small>{plot?"Plot area":"Carpet area"}</small><strong>{areaLabel(p.area,p.areaUnit?.name)}</strong></span></div>
   {p.furnishing&&<div><Sofa size={20}/><span><small>Furnishing</small><strong>{p.furnishing.name}</strong></span></div>}
   {p.facing&&<div><Compass size={20}/><span><small>Facing</small><strong>{p.facing.name}</strong></span></div>}
   <div><CalendarDays size={20}/><span><small>Posted</small><strong>{timeAgo(p.publishedAt)}</strong></span></div>
 </div>
 <nav className="listing-sections" aria-label="Listing sections"><a href="#overview">Overview</a><a href="#description">Description</a>{p.amenities.length>0&&<a href="#amenities">Amenities</a>}<a href="#contact-advertiser">Contact</a></nav>
 <section className="panel" id="overview"><h2>Property overview</h2><dl className="detail-facts">{facts.filter(([,value])=>value!=null&&value!=="").map(([label,value])=><div key={label}><dt>{label}</dt><dd>{String(value)}</dd></div>)}</dl></section>
 <section className="panel" id="description"><h2>About this property</h2><p className="prose-copy">{summary}</p>{rest.length>0&&<p className={"prose-copy "+(p.demo?"demo-note":"")}>{rest.join("\n\n")}</p>}<p className="muted line address-line"><MapPin size={15}/>{p.locality?.name}, {p.locality?.city.name} {p.pin}</p></section>
 {p.amenities.length>0&&<section className="panel" id="amenities"><h2>Amenities</h2><div className="listing-amenities">{p.amenities.map(a=><span key={a.amenity.name}><Check size={15}/>{a.amenity.name}</span>)}</div></section>}
 </div><aside className="panel advertiser-panel" id="contact-advertiser" aria-label="Contact advertiser">
   <div className="advertiser"><span><UserRound size={19}/></span><div><strong>{p.contactName}</strong><p className="muted">{p.listedBy?human(p.listedBy):"Advertiser"}{!p.demo&&<> · <BadgeCheck size={13}/> Reviewed listing</>}</p></div></div>
   <PropertyActions id={p.id} demo={p.demo} title={p.title??"this property"} contact={{signedIn:!!user,name:user?.name.replace(/\s*\(Demo[^)]*\)/,""),phone:profile?.phone&&profile.phone!=="0000000000"?profile.phone:null}}/></aside></div>
 {similar.length>0&&<section className="section"><div className="section-head"><h2>Similar properties</h2><Link className="text-link" href={"/explore?"+new URLSearchParams({city:p.locality?.city.name??"",purpose:p.purpose??""})}>See more</Link></div><CardGrid items={similar} saved={saved.map(s=>s.propertyId)}/></section>}</div>;
}
