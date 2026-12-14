import Link from "next/link";
import { MapPin, X } from "lucide-react";
import { headers } from "next/headers";
import { CardGrid } from "@/components/cards";
import { search, searchInput } from "@/lib/properties";
import { masters } from "@/lib/admin";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { SearchFilters } from "@/components/search-filters";
import { ResultSort } from "@/components/result-sort";
import { human, rupees } from "@/lib/presentation";

export const metadata={title:"Explore properties",alternates:{canonical:"/explore"}};
export default async function Explore({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const params=await searchParams;
  const query=Object.fromEntries(Object.entries(params).filter((entry):entry is [string,string]=>typeof entry[1]==="string" && entry[1]!==""));
  const valid=searchInput.safeParse(query);
  const [master,result,user]=await Promise.all([masters(),valid.success?search(query):null,currentUser(await headers())]);
  const saved=user?await db.favourite.findMany({where:{userId:user.id},select:{propertyId:true}}):[];
  const pageLink=(page:number)=>"/explore?"+new URLSearchParams({...query,page:String(page)});
  const activeFields: Record<string,string> = {
    q: query.q, city: query.city, locality: query.locality, purpose: query.purpose==="BUY"?"For sale":query.purpose==="RENT"?"For rent":"",
    segment: human(query.segment ?? ""), category: master.categories.find(c=>c.id===query.category)?.name ?? "",
    minPrice: query.minPrice ? "From "+rupees(query.minPrice) : "", maxPrice: query.maxPrice ? "Up to "+rupees(query.maxPrice) : "",
    bhk: query.bhk ? query.bhk+" BHK" : "", minArea: query.minArea ? query.minArea+"+ sq ft" : "",
    maxArea: query.maxArea ? "Up to "+query.maxArea+" sq ft" : "", furnishing: master.furnishings.find(f=>f.id===query.furnishing)?.name ?? "",
    construction: human(query.construction ?? ""), listedBy: human(query.listedBy ?? ""), featured: query.featured==="true"?"Featured":"",
    age: query.age ? "Up to "+query.age+" years old" : "", availability: query.availability==="NOW"?"Available now":query.availability==="FUTURE"?"Available later":"",
  };
  const chips = Object.entries(activeFields).filter(([,label])=>label);
  const without = (key:string) => {
    const next = new URLSearchParams(query);
    next.delete(key); next.delete("page");
    return next.size ? "/explore?"+next : "/explore";
  };
  return <div className="explore-page">
    <div className="explore-heading"><div className="container">
      <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / Explore</nav>
      <h1>{query.purpose==="BUY"?"Properties for sale":query.purpose==="RENT"?"Properties for rent":"Explore properties"}{query.city?" in "+query.city:""}</h1>
      <p><MapPin size={16}/>{query.locality || query.city || "All cities"}{query.locality && query.city ? ", "+query.city : ""}</p>
    </div></div>
    <div className="container page explore-results">
    <div className="workspace-grid">
      <SearchFilters key={JSON.stringify(query)} query={query} cities={master.cities.map(c=>c.name)} categories={master.categories} furnishings={master.furnishings}/>
      <div><div className="result-bar"><div><strong>{result?.total??0} {result?.total===1?"property":"properties"}</strong>{result && result.total > 0 && <small>Showing {(result.page-1)*result.size+1}–{Math.min(result.page*result.size,result.total)}</small>}</div><ResultSort query={query}/></div>
      {chips.length>0&&<nav className="active-filters" aria-label="Active filters">{chips.map(([key,label])=><Link key={key} href={without(key)} aria-label={"Remove filter "+label}>{label}<X size={13}/></Link>)}<Link className="clear-filters" href="/explore">Clear all</Link></nav>}
      {!valid.success?<div className="notice" role="alert">{valid.error.issues[0].message}</div>:<CardGrid items={result?.items??[]} saved={saved.map(x=>x.propertyId)}/>}
      {result&&(result.page>1||result.total>result.size)&&<nav aria-label="Search pages" className="pagination">
      {result.page>1&&<Link className="btn btn-outline" href={pageLink(result.page-1)}>Previous</Link>}<span>Page {result.page} of {Math.max(1,Math.ceil(result.total/result.size))}</span>{result.page*result.size<result.total&&<Link className="btn btn-outline" href={pageLink(result.page+1)}>Next</Link>}</nav>}</div>
    </div></div></div>;
}
