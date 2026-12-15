import Link from "next/link";
import { stats } from "@/lib/admin";
import { db } from "@/lib/db";
import { human, rupees, shortDate, statusTone, timeAgo } from "@/lib/presentation";
import { pageUser } from "@/lib/page-auth";
import { Action, RejectAction } from "@/components/actions";
import { Photo } from "@/components/photo";

const activityLabel=(action:string)=>({"listing.APPROVED":"Approved a listing","listing.REJECTED":"Rejected a listing","listing.UNPUBLISHED":"Unpublished a listing","listing.feature":"Changed featured status","listing.edit":"Edited a listing","user.suspend":"Suspended a user","user.activate":"Reactivated a user","report.review":"Reviewed a report","settings.update":"Updated settings"} as Record<string,string>)[action]??human(action.replaceAll(".","_"));

export default async function Admin(){
 await pageUser("/admin",true);
 const [s,pending,leads,openReports]=await Promise.all([
   stats(),
   db.property.findMany({where:{status:"PENDING",deletedAt:null},include:{images:{take:1,orderBy:{position:"asc"}},locality:true,owner:{select:{name:true}},category:true},orderBy:{updatedAt:"asc"},take:6}),
   db.enquiry.findMany({include:{property:{select:{title:true}}},orderBy:{createdAt:"desc"},take:5}),
   db.propertyReport.count({where:{resolved:false}}),
 ]);
 const subjects=new Map((await db.property.findMany({where:{id:{in:s.activity.map(a=>a.subject)}},select:{id:true,title:true}})).map(p=>[p.id,p.title]));
 const now=new Date();
 const months=Array.from({length:6},(_,i)=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-5+i,1)).toISOString().slice(0,7));
 const data=months.map(month=>({month,label:new Intl.DateTimeFormat("en-IN",{month:"short",timeZone:"UTC"}).format(new Date(month+"-01T00:00:00Z")),total:s.monthly.find(m=>m.month===month)?.total??0}));
 const peak=Math.max(1,...data.map(d=>d.total));
 const kpis:[string,number,string,string?][]=[["Live listings",s.active,"/admin/properties?status=APPROVED"],["Awaiting review",s.counts.PENDING??0,"/admin/properties?status=PENDING",(s.counts.PENDING??0)>0?"warning":undefined],["Enquiries",s.enquiries,"/admin/enquiries"],["Registered users",s.users,"/admin/users"],["Open reports",openReports,"/admin/reports",openReports>0?"danger":undefined],["Sold / rented",(s.counts.SOLD??0)+(s.counts.RENTED??0),"/admin/properties?status=SOLD"]];
 return <div className="admin-dashboard">
  <div className="kpi-row kpi-6">{kpis.map(([label,value,href,tone])=><Link key={label} href={href} className={tone?"kpi-"+tone:undefined}><strong>{value}</strong><span>{label}</span></Link>)}</div>
  <div className="admin-columns">
   <section className="panel"><div className="panel-head"><h2>Review queue</h2><Link className="text-link" href="/admin/properties?status=PENDING">View all</Link></div>
    {pending.length===0?<p className="muted">No listings are waiting for review.</p>:<div className="queue">{pending.map(p=><article key={p.id} className="queue-item">
      <div className="record-thumb">{p.images[0]?<Photo src={p.images[0].url} alt="" sizes="96px"/>:<span>No photo</span>}</div>
      <div className="record-main"><Link href={"/admin/properties?id="+p.id}><strong>{p.title||"Untitled"}</strong></Link><p className="muted">{[p.category?.name,p.locality?.name,rupees(p.price)].filter(Boolean).join(" · ")}</p><small>By {p.owner.name} · submitted {timeAgo(p.updatedAt).toLowerCase()}</small></div>
      <div className="button-row"><Link className="btn btn-ghost btn-sm" href={"/admin/properties?id="+p.id}>Preview</Link><Action path={"listings/"+p.id+"/status"} data={{status:"APPROVED"}} label="Approve" variant="default"/><RejectAction path={"listings/"+p.id+"/status"}/></div>
    </article>)}</div>}
   </section>
   <section className="panel"><h2>New listings per month</h2><div className="bar-chart" role="img" aria-label={"Listings created per month: "+data.map(d=>d.label+" "+d.total).join(", ")}>{data.map(m=><div key={m.month} className="bar"><div className="bar-track"><span className="bar-value">{m.total}</span><span className="bar-fill" style={{height:Math.max(2,Math.round(m.total/peak*82))+"%"}}/></div><span className="bar-label">{m.label}</span></div>)}</div>
    <dl className="status-breakdown">{Object.entries(s.counts).sort().map(([k,v])=><div key={k}><dt><span className={"dot-"+(statusTone[k]??"neutral")}/>{human(k)}</dt><dd>{v}</dd></div>)}</dl></section>
  </div>
  <div className="admin-columns">
   <section className="panel"><div className="panel-head"><h2>Latest enquiries</h2><Link className="text-link" href="/admin/enquiries">All enquiries</Link></div>
    {leads.length===0?<p className="muted">No enquiries yet.</p>:<div className="table-scroll"><table className="data-table"><thead><tr><th>Lead</th><th>Property</th><th>Status</th><th>Date</th></tr></thead><tbody>{leads.map(e=><tr key={e.id}><td>{e.name}</td><td>{e.property.title}</td><td><span className={"pill pill-"+statusTone[e.status]}>{human(e.status)}</span></td><td>{shortDate(e.createdAt)}</td></tr>)}</tbody></table></div>}
   </section>
   <section className="panel"><h2>Recent admin activity</h2>{s.activity.length===0?<p className="muted">Moderation and settings changes will appear here.</p>:<ul className="activity">{s.activity.map(a=><li key={a.id}><span>{activityLabel(a.action)}{subjects.get(a.subject)&&<>: <Link className="text-link" href={"/admin/properties?id="+a.subject}>{subjects.get(a.subject)}</Link></>}</span><small>{timeAgo(a.createdAt)}</small></li>)}</ul>}</section>
  </div>
 </div>;
}
