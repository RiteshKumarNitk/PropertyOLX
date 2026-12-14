import { stats } from "@/lib/admin";
import { human } from "@/lib/presentation";
import { pageUser } from "@/lib/page-auth";
export default async function Admin(){
 await pageUser("/admin",true);
 const s=await stats();
 const now=new Date();
 const months=Array.from({length:6},(_,i)=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-5+i,1)).toISOString().slice(0,7));
 const data=months.map(month=>({month,total:s.monthly.find(m=>m.month===month)?.total??0}));
 return <div className="stack"><div className="stat-grid">{Object.entries({Users:s.users,"Total properties":s.total,Active:s.active,Pending:s.counts.PENDING??0,Approved:s.counts.APPROVED??0,Rejected:s.counts.REJECTED??0,Sold:s.counts.SOLD??0,Rented:s.counts.RENTED??0,Enquiries:s.enquiries}).map(([key,value])=><div className="panel" key={key}><span>{key}</span><strong>{value}</strong></div>)}</div>
 <section className="panel stack"><h2>Monthly listings</h2>{data.map(m=><div className="chart-row" key={m.month}><span>{m.month}</span><progress aria-label={"Listings in "+m.month} max={Math.max(1,...data.map(d=>d.total))} value={m.total}/><strong>{m.total}</strong></div>)}</section>
 <section className="panel stack"><h2>Recent activity</h2>{s.activity.length===0&&<p className="muted">Administrative changes will appear here.</p>}{s.activity.map(a=><div className="record" key={a.id}><span>{human(a.action.replaceAll(".","_"))} · {a.subject}</span><small>{a.createdAt.toISOString().slice(0,10)}</small></div>)}</section></div>;
}
