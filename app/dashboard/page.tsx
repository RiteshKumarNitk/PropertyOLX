import Link from "next/link";
import { db } from "@/lib/db";
import { pageUser } from "@/lib/page-auth";
import { human } from "@/lib/presentation";
import { Action,LeadStatus } from "@/components/actions";
import { ProfileForm } from "@/components/account";

export const metadata={title:"Your account",robots:{index:false}};
const tabs={listings:"My properties",enquiries:"Enquiries",notifications:"Notifications",profile:"Profile"};
const statuses=["DRAFT","PENDING","APPROVED","REJECTED","UNPUBLISHED","SOLD","RENTED"] as const;
export default async function Dashboard({searchParams}:{searchParams:Promise<{tab?:string;status?:string;page?:string}>}){
 const params=await searchParams;
 const user=await pageUser("/dashboard"+(params.tab?"?tab="+encodeURIComponent(params.tab):""));
 const tab=params.tab&&Object.hasOwn(tabs,params.tab)?params.tab:"listings";
 const status=statuses.find(s=>s===params.status);
 const page=Math.max(1,Math.min(500,Math.floor(Number(params.page)||1)));
 return <div className="container page"><div className="section-head"><div><h1>Your account</h1><p className="muted">{user.name}</p></div><Link className="btn btn-primary" href="/post">Post property</Link></div>
 <nav className="tabs">{Object.entries(tabs).map(([id,name])=><Link className={tab===id?"active":""} key={id} href={"/dashboard?tab="+id}>{name}</Link>)}<Link href="/saved">Saved</Link>{user.role==="ADMIN"&&<Link href="/admin">Admin console</Link>}</nav>
 {tab==="profile"&&<ProfileForm name={user.name} email={user.email} profile={await db.userProfile.findUnique({where:{userId:user.id}})}/>}
 {tab==="listings"&&<><nav className="tabs"><Link href="/dashboard" className={!status?"active":""}>All</Link>{statuses.map(s=><Link className={status===s?"active":""} key={s} href={"/dashboard?status="+s}>{human(s)}</Link>)}</nav>
 <Listings userId={user.id} status={status} page={page}/></>}
 {tab==="enquiries"&&<Leads userId={user.id} page={page}/>}
 {tab==="notifications"&&<Notifications userId={user.id}/>}</div>;
}
function Pager({base,count,page}:{base:string;count:number;page:number}){
 return (page>1||count>20)&&<nav className="pagination">{page>1&&<Link className="btn btn-outline" href={base+"&page="+(page-1)}>Previous</Link>}<span>Page {page}</span>{count>20&&<Link className="btn btn-outline" href={base+"&page="+(page+1)}>Next</Link>}</nav>;
}
async function Listings({userId,status,page}:{userId:string;status?:typeof statuses[number];page:number}){
 const rows=await db.property.findMany({where:{ownerId:userId,deletedAt:null,status},include:{_count:{select:{enquiries:true}}},orderBy:{updatedAt:"desc"},skip:(page-1)*20,take:21});
 if(!rows.length&&page===1)return <div className="empty"><strong>No listings here yet</strong><p>Track drafts and submissions as soon as you post a property.</p><Link href="/post">Start a listing</Link></div>;
 return <div className="records">{rows.slice(0,20).map(p=><article className="panel record" key={p.id}><div><h3>{p.title||"Untitled draft"}</h3><p className="muted">{human(p.status)} · {p._count.enquiries} enquiries</p>{p.rejectionReason&&<p>{p.rejectionReason}</p>}</div><div className="button-row">
 <Link className="btn btn-outline" href={"/post?id="+p.id}>{p.status==="REJECTED"?"Edit and resubmit":"Edit"}</Link>
 {p.status==="APPROVED"&&<><Link className="btn btn-ghost" href={"/property/"+p.slug}>View</Link><Action path={"listings/"+p.id+"/status"} data={{status:"UNPUBLISHED"}} label="Unpublish"/><Action path={"listings/"+p.id+"/status"} data={{status:p.purpose==="RENT"?"RENTED":"SOLD"}} label={p.purpose==="RENT"?"Mark rented":"Mark sold"}/></>}
 {p.status==="UNPUBLISHED"&&(p.moderationHold?<span className="muted">Administrator review required</span>:<Action path={"listings/"+p.id+"/status"} data={{status:"APPROVED"}} label="Publish again"/>)}
 <Action path={"listings/"+p.id} method="DELETE" label="Delete" confirmText="Delete this listing?"/></div></article>)}<Pager base={"/dashboard?status="+(status||"")} count={rows.length} page={page}/></div>;
}
async function Leads({userId,page}:{userId:string;page:number}){
 const rows=await db.enquiry.findMany({where:{property:{ownerId:userId}},include:{property:{select:{title:true}}},orderBy:{createdAt:"desc"},skip:(page-1)*20,take:21});
 return <div className="records">{rows.length===0&&<p className="empty">Enquiries will appear when someone contacts you about a listing.</p>}{rows.slice(0,20).map(e=><article className="panel record" key={e.id}><div><h3>{e.name}</h3><p>{e.property.title} · {e.createdAt.toISOString().slice(0,10)}</p><p><a className="text-link" href={"tel:"+e.phone}>{e.phone}</a></p><p className="prose-copy">{e.message}</p></div><LeadStatus id={e.id} current={e.status}/></article>)}<Pager base="/dashboard?tab=enquiries" count={rows.length} page={page}/></div>;
}
async function Notifications({userId}:{userId:string}){
 const rows=await db.notification.findMany({where:{userId},orderBy:{createdAt:"desc"},take:100});
 return <div className="records">{rows.length===0&&<p className="empty">You’re all caught up.</p>}{rows.map(n=><article className="panel record" key={n.id}><div><h3>{n.title}</h3><p>{n.body}</p><small>{n.createdAt.toISOString().slice(0,10)}</small></div>{!n.read&&<Action path={"notifications/"+n.id} label="Mark read"/>}</article>)}</div>;
}
