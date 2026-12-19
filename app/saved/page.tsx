import { pageUser } from "@/lib/page-auth";
import { db } from "@/lib/db";
import { cardSelect,publicWhere } from "@/lib/properties";
import Link from "next/link";
import { CardGrid } from "@/components/cards";
import { Action } from "@/components/actions";
import { shortDate } from "@/lib/presentation";
export const metadata={title:"Saved properties",robots:{index:false}};
export default async function Saved(){
 const user=await pageUser("/saved");
 const rows=await db.favourite.findMany({where:{userId:user.id,property:publicWhere},select:{property:{select:cardSelect}},orderBy:{createdAt:"desc"},take:100});
 const items=rows.map(r=>r.property);
 const searches=await db.savedSearch.findMany({where:{userId:user.id},orderBy:{createdAt:"desc"}});
 return <div className="container page"><h1>Saved properties</h1><p className="page-intro">Keep track of the properties you want to revisit.</p><CardGrid items={items} saved={items.map(p=>p.id)}/>
  <section id="searches" className="saved-searches" aria-labelledby="saved-searches-title"><h2 id="saved-searches-title">Saved searches</h2>
   {searches.length===0?<p className="muted">Use <strong>Save search</strong> on any results page to get notified when a new listing matches your filters.</p>:
   <div className="records">{searches.map(s=><article className="record" key={s.id}><div className="record-main"><h3><Link className="text-link" href={"/explore?"+s.query}>{s.name}</Link></h3>
    <p className="muted">{s.alerts?"Alerts on":"Alerts off"} · Saved {shortDate(s.createdAt)}{s.lastAlertAt?" · Last match "+shortDate(s.lastAlertAt):""}</p></div>
    <div className="button-row record-actions"><Link className="btn btn-outline btn-sm" href={"/explore?"+s.query}>View results</Link><Action path={"saved-searches/"+s.id} data={{alerts:!s.alerts}} label={s.alerts?"Turn off alerts":"Turn on alerts"} variant="ghost"/><Action path={"saved-searches/"+s.id} method="DELETE" label="Delete" variant="ghost" confirmText="Delete this saved search?"/></div></article>)}</div>}
  </section></div>;
}
