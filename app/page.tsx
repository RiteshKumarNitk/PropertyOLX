import Link from "next/link";
import { headers, cookies } from "next/headers";
import { ArrowRight, Building2, House, LandPlot, KeyRound, Store, MapPin, Warehouse, BedSingle, ChevronRight, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { CardGrid } from "@/components/cards";
import { SearchBox } from "@/components/search-box";
import { db } from "@/lib/db";
import { cardSelect, publicWhere, search } from "@/lib/properties";
import { currentUser } from "@/lib/auth";
import { rupees } from "@/lib/presentation";

export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/" } };
const icons: Record<string, typeof House> = {apartment:Building2,house:House,villa:KeyRound,plot:LandPlot,office:Building2,shop:Store,warehouse:Warehouse,studio:BedSingle};
const typeOrder = ["apartment","house","villa","plot","office","shop","warehouse","studio"];

export default async function Home(){
  const jar = await cookies();
  const [cities,categories,localities,localityCounts,localityPrices,categoryCounts,purposeCounts,banners,featured,rentals,recent,viewer] = await Promise.all([
    db.city.findMany({orderBy:{name:"asc"},select:{name:true}}),
    db.propertyCategory.findMany({orderBy:{name:"asc"}}),
    db.locality.findMany({include:{city:true}}),
    db.property.groupBy({by:["localityId"],where:publicWhere,_count:{_all:true}}),
    db.property.groupBy({by:["localityId"],where:{...publicWhere,purpose:"BUY"},_min:{price:true}}),
    db.property.groupBy({by:["categoryId"],where:publicWhere,_count:{_all:true}}),
    db.property.groupBy({by:["purpose","localityId"],where:publicWhere,_count:{_all:true}}),
    db.banner.findMany({where:{active:true},orderBy:{position:"asc"},take:3}),
    search({featured:"true",size:"4"}),search({purpose:"RENT",size:"4"}),search({size:"4",purpose:"BUY"}),
    jar.getAll().some(c=>c.name.includes("session_token")) ? currentUser(await headers()) : null,
  ]);
  const [saved,views] = viewer ? await Promise.all([
    db.favourite.findMany({where:{userId:viewer.id},select:{propertyId:true}}),
    db.recentlyViewed.findMany({where:{userId:viewer.id,property:publicWhere},select:{property:{select:cardSelect}},orderBy:{updatedAt:"desc"},take:4}),
  ]) : [[],[]];
  const savedIds=saved.map(s=>s.propertyId);
  const countOf=(id:string)=>categoryCounts.find(c=>c.categoryId===id)?._count._all ?? 0;
  const types=typeOrder.map(id=>categories.find(c=>c.id===id)).filter((c):c is NonNullable<typeof c>=>!!c);
  const homeCity = cities.find(c=>c.name==="Jaipur")?.name || cities[0]?.name || "Jaipur";
  const popular = localities.map(l=>({...l,count:localityCounts.find(c=>c.localityId===l.id)?._count._all ?? 0,from:localityPrices.find(c=>c.localityId===l.id)?._min.price}))
    .filter(l=>l.count>0).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name)).slice(0,8);
  const homeCityLocalities = localities.filter(l=>l.city.name===homeCity);
  const homeCityLocalityIds = new Set(homeCityLocalities.map(l=>l.id));
  const cityCounts = purposeCounts.reduce((counts, row) => {
    if (row.localityId && homeCityLocalityIds.has(row.localityId) && row.purpose) counts[row.purpose] += row._count._all;
    return counts;
  }, { BUY: 0, RENT: 0 });
  const site = process.env.BETTER_AUTH_URL || "http://localhost:3000";
  const jsonLd = {"@context":"https://schema.org","@type":"WebSite",name:"Nivara",url:site,potentialAction:{"@type":"SearchAction",target:site+"/explore?q={search_term_string}","query-input":"required name=search_term_string"}};
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(jsonLd).replace(/</g,"\\u003c")}}/>
    <section className="home-hero"><div className="container home-hero-layout"><div className="home-hero-copy">
      <div className="home-location"><MapPin size={15}/> {homeCity}</div>
      <h1>Find your place in <em>{homeCity}.</em></h1>
      <p>Explore homes for sale, rentals and commercial spaces. Compare your shortlist and contact advertisers directly.</p>
      <SearchBox cities={cities.map(c=>c.name)} city={homeCity} localities={homeCityLocalities.map(l=>l.name)}/>
      {popular.length>0&&<div className="quick-search"><span>Popular areas</span>{popular.slice(0,3).map(l=><Link key={l.id} href={"/explore?"+new URLSearchParams({city:l.city.name,locality:l.name})}>{l.name}</Link>)}</div>}
    </div><div className="home-hero-media">
      <Image src="/photos/hero.jpg" alt="Contemporary house with a pool" fill sizes="(max-width: 600px) 100vw, (max-width: 900px) 90vw, 45vw" preload />
      <nav className="hero-market-links" aria-label={homeCity+" listings"}>
        <Link href={"/explore?"+new URLSearchParams({purpose:"BUY",city:homeCity})}><span><strong>{cityCounts.BUY}</strong> for sale</span><ArrowUpRight size={16}/></Link>
        <Link href={"/explore?"+new URLSearchParams({purpose:"RENT",city:homeCity})}><span><strong>{cityCounts.RENT}</strong> for rent</span><ArrowUpRight size={16}/></Link>
      </nav>
    </div></div></section>
    <div className="container home-content">
      <section className="section"><div className="section-head"><div><h2>Browse by property type</h2></div><Link className="text-link" href="/explore">All properties <ArrowRight size={15}/></Link></div>
      <div className="category-grid">{types.map(c=>{const Icon=icons[c.id] || Building2;const n=countOf(c.id);return <Link key={c.id} href={"/explore?category="+c.id}><span className="category-icon"><Icon size={20}/></span><span><strong>{c.name}</strong><small>{n} {n===1?"listing":"listings"}</small></span></Link>;})}</div></section>
      <section className="section"><div className="section-head"><div><h2>Featured properties</h2><p>Hand-picked listings in {homeCity}</p></div><Link className="text-link" href="/explore?featured=true">View all <ArrowRight size={15}/></Link></div><CardGrid items={featured.items} saved={savedIds}/></section>
      <section className="section budgets"><div className="budget-columns">
        <div><h2>Buy within your budget</h2><div className="budget-grid">{[["Under ₹50 Lac","","5000000"],["₹50 Lac – 1 Cr","5000000","10000000"],["₹1 – 2 Cr","10000000","20000000"],["Above ₹2 Cr","20000000",""]].map(([label,min,max])=><Link href={"/explore?"+new URLSearchParams(Object.entries({purpose:"BUY",minPrice:min,maxPrice:max}).filter(([,v])=>v))} key={label}>{label}<ChevronRight size={15}/></Link>)}</div></div>
        <div><h2>Rent within your budget</h2><div className="budget-grid">{[["Under ₹20,000","","20000"],["₹20,000 – 40,000","20000","40000"],["₹40,000 – 1 Lac","40000","100000"],["Above ₹1 Lac","100000",""]].map(([label,min,max])=><Link href={"/explore?"+new URLSearchParams(Object.entries({purpose:"RENT",minPrice:min,maxPrice:max}).filter(([,v])=>v))} key={label}>{label}<ChevronRight size={15}/></Link>)}</div></div>
      </div></section>
      {popular.length>0&&<section className="section"><div className="section-head"><div><h2>Popular localities in {homeCity}</h2><p>Compare asking prices and see what’s available by area.</p></div></div><div className="locality-grid">{popular.map(l=><Link key={l.id} href={"/explore?"+new URLSearchParams({city:l.city.name,locality:l.name})}><MapPin size={17}/><span><strong>{l.name}</strong><small>{l.count} {l.count===1?"property":"properties"}{l.from?" · from "+rupees(l.from):""}</small></span><ChevronRight size={15}/></Link>)}</div></section>}
      <section className="section"><div className="section-head"><div><h2>Homes for rent</h2><p>Move-in ready flats, houses and offices</p></div><Link className="text-link" href="/explore?purpose=RENT">All rentals <ArrowRight size={15}/></Link></div><CardGrid items={rentals.items} saved={savedIds}/></section>
      <section className="section"><div className="section-head"><div><h2>Newly listed for sale</h2></div><Link className="text-link" href="/explore?purpose=BUY">All for sale <ArrowRight size={15}/></Link></div><CardGrid items={recent.items} saved={savedIds}/></section>
      {views.length>0&&<section className="section"><div className="section-head"><h2>Recently viewed</h2></div><CardGrid items={views.map(v=>v.property)} saved={savedIds}/></section>}
      <section className="post-banner"><div><h2>Selling or renting out a property?</h2><p>List it free in minutes. Our team reviews every listing so buyers and tenants can trust what they see.</p></div><div className="button-row"><Link className="btn btn-light" href="/post">Post property free <ArrowRight size={16}/></Link></div></section>
      {banners.map(b=><Link className="campaign" key={b.id} href={b.href}><img src={b.imageUrl} alt="" loading="lazy"/><strong>{b.title}</strong><ArrowRight size={16}/></Link>)}
    </div>
  </>;
}
