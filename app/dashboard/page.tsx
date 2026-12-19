import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, MessageSquare, Phone, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { pageUser } from "@/lib/page-auth";
import { human, rupees, shortDate, statusLabel, statusTone, timeAgo } from "@/lib/presentation";
import { Action,LeadStatus } from "@/components/actions";
import { ProfileForm } from "@/components/account";
import { Photo } from "@/components/photo";

export const metadata={title:"Your account",robots:{index:false}};
const tabs={listings:"My properties",enquiries:"Enquiries received",sent:"Sent enquiries",notifications:"Notifications",profile:"Profile"};
const statuses=["DRAFT","PENDING","APPROVED","REJECTED","UNPUBLISHED","SOLD","RENTED"] as const;
const Pill=({status}:{status:string})=><span className={"pill pill-"+(statusTone[status]??"neutral")}>{statusLabel(status)}</span>;

export default async function Dashboard({searchParams}:{searchParams:Promise<{tab?:string;status?:string;page?:string;submitted?:string}>}){
 const params=await searchParams;
 const user=await pageUser("/dashboard"+(params.tab?"?tab="+encodeURIComponent(params.tab):""));
 const [listingCounts,received,newLeads,sent,unread,saved]=await Promise.all([
   db.property.groupBy({by:["status"],where:{ownerId:user.id,deletedAt:null},_count:{_all:true}}),
   db.enquiry.count({where:{property:{ownerId:user.id}}}),
   db.enquiry.count({where:{property:{ownerId:user.id},status:"NEW"}}),
   db.enquiry.count({where:{userId:user.id}}),
   db.notification.count({where:{userId:user.id,read:false}}),
   db.favourite.count({where:{userId:user.id}}),
 ]);
 const owned=listingCounts.reduce((n,c)=>n+c._count._all,0);
 const count=(s:string)=>listingCounts.find(c=>c.status===s)?._count._all??0;
 const fallback=owned||received?"listings":"sent";
 const tab=params.tab&&Object.hasOwn(tabs,params.tab)?params.tab:fallback;
 const status=statuses.find(s=>s===params.status);
 const page=Math.max(1,Math.min(500,Math.floor(Number(params.page)||1)));
 const badge:{[k:string]:number}={enquiries:newLeads,notifications:unread,listings:owned,sent};
 return <div className="container page account-page">
 <div className="page-head"><div><h1>Hello, {user.name.replace(/\s*\(Demo[^)]*\)/,"").split(" ")[0]}</h1><p className="muted">{user.email}{user.role==="ADMIN"&&<> · <Link className="text-link" href="/admin">Open admin console</Link></>}</p></div><Link className="btn btn-primary" href="/post"><Plus size={16}/> Post property</Link></div>
 {params.submitted&&<div className="notice notice-ok" role="status"><CheckCircle2 size={16}/> Your listing was submitted for review. You will be notified once it is approved.</div>}
 <div className="kpi-row">
   {owned||received?<>
   <Link href="/dashboard?tab=listings"><strong>{count("APPROVED")}</strong><span>Live listings</span></Link>
   <Link href="/dashboard?tab=listings&status=PENDING"><strong>{count("PENDING")}</strong><span>Awaiting review</span></Link>
   <Link href="/dashboard?tab=enquiries"><strong>{received}</strong><span>Enquiries received{newLeads?` · ${newLeads} new`:""}</span></Link>
   </>:<>
   <Link href="/dashboard?tab=sent"><strong>{sent}</strong><span>Enquiries sent</span></Link>
   <Link href="/dashboard?tab=notifications"><strong>{unread}</strong><span>Unread notifications</span></Link>
   <Link href="/post"><strong>Free</strong><span>Post your first property</span></Link>
   </>}
   <Link href="/saved"><strong>{saved}</strong><span>Saved properties</span></Link>
 </div>
 <nav className="tabs" aria-label="Account sections">{Object.entries(tabs).map(([id,name])=><Link aria-current={tab===id?"page":undefined} key={id} href={"/dashboard?tab="+id}>{name}{badge[id]?<span className="count">{badge[id]}</span>:null}</Link>)}<Link href="/saved">Saved</Link></nav>
 {tab==="profile"&&<ProfileForm name={user.name} email={user.email} profile={await db.userProfile.findUnique({where:{userId:user.id}})} hasPassword={(await db.account.count({where:{userId:user.id,providerId:"credential"}}))>0}/>}
 {tab==="listings"&&<><nav className="filter-tabs" aria-label="Listing status"><Link href="/dashboard?tab=listings" aria-current={!status?"page":undefined}>All <span>{owned}</span></Link>{statuses.filter(s=>count(s)>0||s===status).map(s=><Link aria-current={status===s?"page":undefined} key={s} href={"/dashboard?tab=listings&status="+s}>{statusLabel(s)} <span>{count(s)}</span></Link>)}</nav>
 <Listings userId={user.id} status={status} page={page}/></>}
 {tab==="enquiries"&&<Leads userId={user.id} page={page}/>}
 {tab==="sent"&&<Sent userId={user.id} page={page}/>}
 {tab==="notifications"&&<Notifications userId={user.id} unread={unread}/>}</div>;
}
function Pager({base,count,page}:{base:string;count:number;page:number}){
 return (page>1||count>20)&&<nav className="pagination">{page>1&&<Link className="btn btn-outline btn-sm" href={base+"&page="+(page-1)}>Previous</Link>}<span>Page {page}</span>{count>20&&<Link className="btn btn-outline btn-sm" href={base+"&page="+(page+1)}>Next</Link>}</nav>;
}
async function Listings({userId,status,page}:{userId:string;status?:typeof statuses[number];page:number}){
 const rows=await db.property.findMany({where:{ownerId:userId,deletedAt:null,status},include:{_count:{select:{enquiries:true,contacts:true,favourites:true}},images:{take:1,orderBy:{position:"asc"}},locality:{select:{name:true}}},orderBy:{updatedAt:"desc"},skip:(page-1)*20,take:21});
 if(!rows.length&&page===1)return <div className="empty"><strong>{status?"No "+statusLabel(status).toLowerCase()+" listings":"You haven’t posted a property yet"}</strong><p>Listings you post appear here with their review status and enquiries.</p><Link className="btn btn-primary btn-sm" href="/post">Post a property</Link></div>;
 return <div className="records">{rows.slice(0,20).map(p=><article className="record listing-record" key={p.id}>
   <div className="record-thumb">{p.images[0]?<Photo src={p.images[0].url} alt="" sizes="120px"/>:<span>No photo</span>}</div>
   <div className="record-main"><div className="record-title"><h3>{p.title||"Untitled draft"}</h3><Pill status={p.status}/>{p.featured&&<span className="pill pill-featured">Featured</span>}</div>
     <p className="muted">{[p.price?rupees(p.price)+(p.purpose==="RENT"?" / month":""):null,p.locality?.name,"Updated "+timeAgo(p.updatedAt).toLowerCase()].filter(Boolean).join(" · ")}</p>
     <p className="record-stats"><span><MessageSquare size={13}/>{p._count.enquiries} enquiries</span><span><Eye size={13}/>{p.viewCount} views</span><span>♡ {p._count.favourites} saves</span><span><Phone size={13}/>{p._count.contacts} contact views</span></p>
     {p.status==="REJECTED"&&p.rejectionReason&&<p className="callout callout-danger"><AlertCircle size={15}/><span><strong>Changes requested:</strong> {p.rejectionReason}</span></p>}
     {p.status==="PENDING"&&<p className="callout"><AlertCircle size={15}/>Our team is reviewing this listing. It will go live once approved.</p>}
     {p.status==="UNPUBLISHED"&&p.moderationHold&&<p className="callout callout-danger"><AlertCircle size={15}/>Unpublished by an administrator. Edit and resubmit to restore it.</p>}
   </div>
   <div className="button-row record-actions">
   <Link className="btn btn-outline btn-sm" href={"/post?id="+p.id}>{p.status==="DRAFT"?"Continue draft":p.status==="REJECTED"?"Edit and resubmit":"Edit"}</Link>
   {p.status==="APPROVED"&&<><Link className="btn btn-ghost btn-sm" href={"/property/"+p.slug}>View</Link><Action path={"listings/"+p.id+"/status"} data={{status:p.purpose==="RENT"?"RENTED":"SOLD"}} label={p.purpose==="RENT"?"Mark rented":"Mark sold"} confirmText={p.purpose==="RENT"?"Mark this property as rented? It will be removed from search.":"Mark this property as sold? It will be removed from search."}/><Action path={"listings/"+p.id+"/status"} data={{status:"UNPUBLISHED"}} label="Unpublish"/></>}
   {p.status==="UNPUBLISHED"&&!p.moderationHold&&<Action path={"listings/"+p.id+"/status"} data={{status:"APPROVED"}} label="Publish again"/>}
   <Action path={"listings/"+p.id} method="DELETE" label="Delete" variant="ghost" confirmText="Delete this listing permanently?"/></div></article>)}<Pager base={"/dashboard?tab=listings&status="+(status||"")} count={rows.length} page={page}/></div>;
}
async function Leads({userId,page}:{userId:string;page:number}){
 const rows=await db.enquiry.findMany({where:{property:{ownerId:userId}},include:{property:{select:{title:true,slug:true,status:true}}},orderBy:{createdAt:"desc"},skip:(page-1)*20,take:21});
 if(!rows.length&&page===1)return <div className="empty"><strong>No enquiries yet</strong><p>When someone contacts you about a listing, their details appear here.</p></div>;
 return <div className="records">{rows.slice(0,20).map(e=><article className="record lead-record" key={e.id}><div className="record-main">
   <div className="record-title"><h3>{e.name}</h3><span className={"pill pill-"+statusTone[e.status]}>{human(e.status)}</span></div>
   <p className="muted">{e.property.status==="APPROVED"?<Link className="text-link" href={"/property/"+e.property.slug}>{e.property.title}</Link>:e.property.title} · {shortDate(e.createdAt)} · via {e.source==="MOBILE"?"app":"website"}</p>
   <p className="lead-message">“{e.message}”</p>
   <p className="button-row">{e.phone&&e.phone!=="0000000000"?<><a className="btn btn-outline btn-sm" href={"tel:"+e.phone}>Call {e.phone}</a><a className="btn btn-ghost btn-sm" href={"https://wa.me/"+(e.phone.length===10?"91"+e.phone:e.phone)} rel="noopener noreferrer">WhatsApp</a></>:<span className="muted">Demo enquiry · phone hidden</span>}</p>
 </div><LeadStatus id={e.id} current={e.status}/></article>)}<Pager base="/dashboard?tab=enquiries" count={rows.length} page={page}/></div>;
}
async function Sent({userId,page}:{userId:string;page:number}){
 const rows=await db.enquiry.findMany({where:{userId},include:{property:{select:{title:true,slug:true,status:true,deletedAt:true,images:{take:1,orderBy:{position:"asc"}}}}},orderBy:{createdAt:"desc"},skip:(page-1)*20,take:21});
 if(!rows.length&&page===1)return <div className="empty"><strong>No enquiries sent yet</strong><p>Send an enquiry from any property page and track it here.</p><Link className="btn btn-primary btn-sm" href="/explore">Find properties</Link></div>;
 return <div className="records">{rows.slice(0,20).map(e=><article className="record listing-record" key={e.id}>
   <div className="record-thumb">{e.property.images[0]?<Photo src={e.property.images[0].url} alt="" sizes="120px"/>:<span>No photo</span>}</div>
   <div className="record-main"><div className="record-title"><h3>{e.property.status==="APPROVED"&&!e.property.deletedAt?<Link href={"/property/"+e.property.slug}>{e.property.title}</Link>:e.property.title}</h3><span className={"pill pill-"+statusTone[e.status]}>{e.status==="NEW"?"Delivered":human(e.status)}</span></div>
   <p className="muted">Sent {shortDate(e.createdAt)}{e.property.status!=="APPROVED"||e.property.deletedAt?" · no longer listed":""}</p><p className="lead-message">“{e.message}”</p></div></article>)}<Pager base="/dashboard?tab=sent" count={rows.length} page={page}/></div>;
}
async function Notifications({userId,unread}:{userId:string;unread:number}){
 const rows=await db.notification.findMany({where:{userId},orderBy:{createdAt:"desc"},take:100});
 if(!rows.length)return <div className="empty"><strong>You’re all caught up</strong><p>Listing approvals and new enquiries will appear here.</p></div>;
 return <div className="records">{unread>0&&<div className="button-row"><Action path="notifications" label="Mark all as read" variant="ghost"/></div>}{rows.map(n=><article className={"record notification"+(n.read?"":" unread")} key={n.id}><div className="record-main"><h3>{n.title}</h3><p>{n.body}</p><small>{timeAgo(n.createdAt)}</small></div>{!n.read&&<Action path={"notifications/"+n.id} label="Mark read" variant="ghost"/>}</article>)}</div>;
}
