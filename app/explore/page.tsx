import Link from "next/link";
import { X } from "lucide-react";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { CardGrid } from "@/components/cards";
import { search, searchInput } from "@/lib/properties";
import { masters } from "@/lib/admin";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { SearchFilters } from "@/components/search-filters";
import { ResultSort } from "@/components/result-sort";
import { SaveSearch } from "@/components/save-search";
import { human, rupees } from "@/lib/presentation";

type Params = Record<string,string|string[]|undefined>;
const clean = (params: Params) => Object.fromEntries(Object.entries(params).filter((entry):entry is [string,string]=>typeof entry[1]==="string" && entry[1]!==""));

async function heading(query: Record<string,string>) {
  const category = query.category ? (await db.propertyCategory.findUnique({where:{id:query.category},select:{name:true}}))?.name : undefined;
  const what = category ? category.replace("Flat / Apartment","Flats").replace(/^(Independent House|Villa|Residential Plot|Office Space|Shop \/ Showroom|Warehouse|Studio Apartment)$/,m=>m+"s")
    : query.segment==="COMMERCIAL" ? "Commercial properties" : query.bhk ? query.bhk+" BHK homes" : "Properties";
  const purpose = query.purpose==="BUY" ? " for sale" : query.purpose==="RENT" ? " for rent" : "";
  const where = query.locality ? " in "+query.locality+(query.city?", "+query.city:"") : query.city ? " in "+query.city : "";
  return what+purpose+where;
}

export async function generateMetadata({searchParams}:{searchParams:Promise<Params>}):Promise<Metadata>{
  const query=clean(await searchParams);
  const title=await heading(query);
  const canonical="/explore"+(()=>{const p=new URLSearchParams(Object.entries(query).filter(([k])=>["purpose","city","locality","category","segment"].includes(k)));return p.size?"?"+p:"";})();
  const filtered=Object.keys(query).some(k=>!["purpose","city","locality","category","segment","page"].includes(k));
  return {title,description:title+" on Nivara. Compare prices, photos and amenities and contact owners and brokers directly.",alternates:{canonical},robots:filtered?{index:false,follow:true}:undefined};
}

export default async function Explore({searchParams}:{searchParams:Promise<Params>}){
  const query=clean(await searchParams);
  const valid=searchInput.safeParse(query);
  const [master,result,user,title]=await Promise.all([masters(),valid.success?search(query):null,currentUser(await headers()),heading(query)]);
  const saved=user?await db.favourite.findMany({where:{userId:user.id},select:{propertyId:true}}):[];
  const pageLink=(page:number)=>"/explore?"+new URLSearchParams({...query,page:String(page)});
  const activeFields: Record<string,string> = {
    q: query.q ? "“"+query.q+"”" : "", locality: query.locality, purpose: query.purpose==="BUY"?"For sale":query.purpose==="RENT"?"For rent":"",
    segment: human(query.segment ?? ""), category: master.categories.find(c=>c.id===query.category)?.name ?? "",
    minPrice: query.minPrice ? "Min "+rupees(query.minPrice) : "", maxPrice: query.maxPrice ? "Max "+rupees(query.maxPrice) : "",
    bhk: query.bhk ? query.bhk+" BHK" : "", minArea: query.minArea ? query.minArea+"+ sq ft" : "",
    maxArea: query.maxArea ? "Up to "+query.maxArea+" sq ft" : "", furnishing: master.furnishings.find(f=>f.id===query.furnishing)?.name ?? "",
    construction: query.construction==="READY"?"Ready to move":query.construction?"Under construction":"", listedBy: query.listedBy?"By "+human(query.listedBy).toLowerCase():"", featured: query.featured==="true"?"Featured":"",
    age: query.age ? "Up to "+query.age+" years old" : "", availability: query.availability==="NOW"?"Available now":query.availability==="FUTURE"?"Available later":"",
  };
  const chips = Object.entries(activeFields).filter(([,label])=>label);
  const without = (key:string) => {
    const next = new URLSearchParams(query);
    next.delete(key); next.delete("page");
    return next.size ? "/explore?"+next : "/explore";
  };
  const pages = result ? Math.max(1,Math.ceil(result.total/result.size)) : 1;
  const cityNames = new Map(master.cities.map(c=>[c.id,c.name]));
  return <div className="explore-page container">
    <div className="explore-heading">
      <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span>{query.city?<Link href={"/explore?city="+encodeURIComponent(query.city)}>{query.city}</Link>:<span>All cities</span>}{query.locality&&<><span>/</span><span>{query.locality}</span></>}</nav>
      <h1>{title}</h1>
    </div>
    <div className="workspace-grid">
      <SearchFilters query={query} total={result?.total??0} cities={master.cities.map(c=>c.name)} localities={master.localities.map(l=>({name:l.name,city:cityNames.get(l.cityId)??""}))} categories={master.categories} furnishings={master.furnishings}/>
      <section aria-label="Search results">
        <div className="result-bar"><p><strong>{result?.total??0}</strong> {result?.total===1?"result":"results"}{result && result.total > result.size && <span className="muted"> · showing {(result.page-1)*result.size+1}–{Math.min(result.page*result.size,result.total)}</span>}</p><div className="result-tools"><SaveSearch query={query} signedIn={Boolean(user)}/><ResultSort query={query}/></div></div>
        {chips.length>0&&<nav className="active-filters" aria-label="Active filters">{chips.map(([key,label])=><Link key={key} href={without(key)} aria-label={"Remove filter "+label}>{label}<X size={12}/></Link>)}<Link className="clear-filters" href={query.city?"/explore?city="+encodeURIComponent(query.city):"/explore"}>Clear all</Link></nav>}
        {!valid.success?<div className="notice" role="alert">{valid.error.issues[0].message}</div>:<CardGrid layout="list" items={result?.items??[]} saved={saved.map(x=>x.propertyId)} emptyText="No listings match every filter. Remove a filter above or widen your budget."/>}
        {result&&pages>1&&<nav aria-label="Search pages" className="pagination">
          {result.page>1&&<Link className="btn btn-outline btn-sm" href={pageLink(result.page-1)} rel="prev">Previous</Link>}
          {Array.from({length:pages},(_,i)=>i+1).filter(n=>n===1||n===pages||Math.abs(n-result.page)<=1).map((n,i,all)=><span key={n} className="page-group">{i>0&&n-all[i-1]>1&&<span className="muted">…</span>}{n===result.page?<span className="page-current" aria-current="page">{n}</span>:<Link href={pageLink(n)}>{n}</Link>}</span>)}
          {result.page<pages&&<Link className="btn btn-outline btn-sm" href={pageLink(result.page+1)} rel="next">Next</Link>}</nav>}
      </section>
    </div>
  </div>;
}
