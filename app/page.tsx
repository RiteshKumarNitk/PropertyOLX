import Link from "next/link";
import { headers, cookies } from "next/headers";
import { ArrowRight, ArrowUpRight, Building2, House, LandPlot, KeyRound, Store, MapPin } from "lucide-react";
import { CardGrid } from "@/components/cards";
import { SearchBox } from "@/components/search-box";
import { db } from "@/lib/db";
import { cardSelect, publicWhere, search } from "@/lib/properties";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
const icons = {apartment:Building2,house:House,villa:KeyRound,plot:LandPlot,office:Building2,shop:Store};
export default async function Home(){
  const jar = await cookies();
  const [cities,categories,localities,banners,featured,recent,viewer] = await Promise.all([
    db.city.findMany({orderBy:{name:"asc"},select:{name:true}}),
    db.propertyCategory.findMany({orderBy:{name:"asc"}}),
    db.locality.findMany({where:{properties:{some:publicWhere}},include:{city:true,_count:{select:{properties:{where:publicWhere}}}},take:8}),
    db.banner.findMany({where:{active:true},orderBy:{position:"asc"},take:3}),
    search({featured:"true",size:"3"}),search({size:"3"}),
    jar.getAll().some(c=>c.name.includes("session_token")) ? currentUser(await headers()) : null,
  ]);
  const [saved,views] = viewer ? await Promise.all([
    db.favourite.findMany({where:{userId:viewer.id},select:{propertyId:true}}),
    db.recentlyViewed.findMany({where:{userId:viewer.id,property:publicWhere},select:{property:{select:cardSelect}},orderBy:{updatedAt:"desc"},take:3}),
  ]) : [[],[]];
  const savedIds=saved.map(s=>s.propertyId);
  const ordered=[...categories].sort((a,b)=>{
    const rank=(id:string)=>Object.keys(icons).includes(id)?Object.keys(icons).indexOf(id):99;
    return rank(a.id)-rank(b.id);
  });
  const homeCity = cities.find(c=>c.name==="Jaipur")?.name || cities[0]?.name || "Jaipur";
  return <>
    <section className="hero"><div className="hero-shade"/><div className="container hero-content">
      <div className="hero-location"><MapPin size={15}/> REAL ESTATE IN {homeCity.toUpperCase()}</div>
      <h1>Find your<br/>kind of home.</h1>
      <p>Buy, rent or sell property with a clearer view of the market.</p>
      <SearchBox cities={cities.map(c=>c.name)} city={homeCity}/>
      <div className="quick-search"><span>Popular searches</span>{["Jagatpura","Mansarovar","Vaishali Nagar"].filter(name=>localities.some(l=>l.name===name)).map(name=><Link key={name} href={"/explore?city="+encodeURIComponent(homeCity)+"&locality="+encodeURIComponent(name)}>{name} <ArrowUpRight size={12}/></Link>)}</div>
    </div></section>
    <div className="container home-content">
      <section className="section category-section"><div className="section-head"><div><h2>Explore by property type</h2><p>Find a space that fits the way you live or work.</p></div><Link className="text-link" href="/explore">Browse all <ArrowRight size={17}/></Link></div>
      {ordered.length>0&&<div className="category-grid">{ordered.slice(0,6).map(c=>{const Icon=icons[c.id as keyof typeof icons] || Building2;return <Link key={c.id} href={"/explore?category="+c.id}><span><Icon size={23}/></span><strong>{c.name}</strong><ArrowUpRight size={14} className="category-arrow"/></Link>;})}</div>}</section>
      <section className="section"><div className="section-head"><div><h2>Featured properties</h2><p>A closer look at standout listings in {homeCity}.</p></div><Link className="text-link" href="/explore?featured=true">View featured <ArrowRight size={17}/></Link></div><CardGrid items={featured.items} saved={savedIds}/></section>
      <section className="section budgets"><div className="section-head"><div><h2>Find homes within your budget</h2><p>Explore purchase prices that work for you.</p></div></div><div className="budget-grid">{[["Under ₹50 Lac","0","5000000"],["₹50 Lac – ₹1 Cr","5000000","10000000"],["₹1 Cr – ₹2 Cr","10000000","20000000"],["₹2 Cr and above","20000000",""]].map(([label,min,max])=><Link href={"/explore?purpose=BUY&minPrice="+min+"&maxPrice="+max} key={label}>{label}<ArrowUpRight size={17}/></Link>)}</div></section>
      {localities.length>0&&<section className="section"><div className="section-head"><div><h2>Popular localities</h2><p>Get to know the neighbourhoods shaping your search.</p></div></div><div className="locality-grid">{localities.sort((a,b)=>b._count.properties-a._count.properties).map(l=><Link key={l.id} href={"/explore?"+new URLSearchParams({locality:l.name,city:l.city.name})}><MapPin size={19}/><span><strong>{l.name}</strong><small>{l._count.properties} {l._count.properties===1?"listing":"listings"}</small></span><ArrowUpRight size={17}/></Link>)}</div></section>}
      <section className="section"><div className="section-head"><div><h2>Recently added</h2><p>See what just came on the market.</p></div><Link className="text-link" href="/explore">Explore listings <ArrowRight size={17}/></Link></div><CardGrid items={recent.items} saved={savedIds}/></section>
      <section className="post-banner"><div><h2>Have a property to list?</h2><p>Reach buyers and tenants looking in your neighbourhood.</p></div><Link className="btn" href="/post">Post property for free <ArrowRight size={17}/></Link></section>
      {banners.map(b=><Link className="campaign" key={b.id} href={b.href}><img src={b.imageUrl} alt=""/><strong>{b.title}</strong><ArrowUpRight/></Link>)}
      {views.length>0&&<><section className="section"><div className="section-head"><h2>Recently viewed</h2></div><CardGrid items={views.map(v=>v.property)} saved={savedIds}/></section>{views[0].property.locality&&<Recommendations locality={views[0].property.locality.name} excluded={views.map(v=>v.property.id)} saved={savedIds}/>}</>}
    </div>
  </>;
}
async function Recommendations({locality,excluded,saved}:{locality:string;excluded:string[];saved:string[]}){
  const {items}=await search({locality,size:"8"});
  const recommendations=items.filter(i=>!excluded.includes(i.id)).slice(0,3);
  return recommendations.length>0&&<section className="section"><div className="section-head"><h2>More near {locality}</h2></div><CardGrid items={recommendations} saved={saved}/></section>;
}
