import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { masters,masterKeys,settingKeys } from "@/lib/admin";
import { Action,LeadStatus,RejectAction } from "@/components/actions";
import { Photo } from "@/components/photo";
import { AdminEditor,type Field } from "@/components/admin-editor";
import { human,rupees,shortDate,statusLabel,statusTone,timeAgo } from "@/lib/presentation";
import { pageUser } from "@/lib/page-auth";

const statuses=["DRAFT","PENDING","APPROVED","REJECTED","UNPUBLISHED","SOLD","RENTED"] as const;
const leads=["NEW","CONTACTED","INTERESTED","CLOSED"] as const;
type Query=Record<string,string|undefined>;
const date=(value?:string)=>value&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))?new Date(value):undefined;
const values=(input:object)=>JSON.parse(JSON.stringify(input));
export default async function Section({params,searchParams}:{params:Promise<{section:string}>;searchParams:Promise<Query>}){
 const {section}=await params;
 await pageUser("/admin/"+section,true);
 const q=await searchParams;
 const page=Math.max(1,Math.min(500,Math.floor(Number(q.page)||1)));
 const pager=(count:number)=>count>20||page>1?<div className="pagination">{page>1&&<Link className="btn btn-outline" href={link(page-1)}>Previous</Link>}<span>Page {page}</span>{count>20&&<Link className="btn btn-outline" href={link(page+1)}>Next</Link>}</div>:null;
 const link=(next:number)=>"/admin/"+section+"?"+new URLSearchParams({...Object.fromEntries(Object.entries(q).filter(([,v])=>typeof v==="string")) as Record<string,string>,page:String(next)});
 if(section==="properties"){
   if(q.id){
     const p=await db.property.findFirst({where:{id:q.id,deletedAt:null},include:{images:{orderBy:{position:"asc"}},amenities:{include:{amenity:true}},owner:{select:{name:true,email:true,profile:true}},category:true,locality:{include:{city:true}},furnishing:true,facing:true,areaUnit:true,history:{orderBy:{createdAt:"desc"},take:20},_count:{select:{enquiries:true,reports:true}}}});
     if(!p)notFound();
     const facts:[string,unknown][]=[["Purpose",p.purpose&&(p.purpose==="BUY"?"Sale":"Rent")],["Price",p.price!=null?rupees(p.price)+(p.purpose==="RENT"?" / month":""):null],["Category",p.category?.name],["Locality",p.locality&&p.locality.name+", "+p.locality.city.name],["Address",p.address],["PIN",p.pin],["Configuration",p.bhk?p.bhk+" BHK":null],["Bedrooms / bathrooms",p.bedrooms!=null?p.bedrooms+" / "+(p.bathrooms??"—"):null],["Area",p.area!=null?String(p.area)+" "+(p.areaUnit?.name??""):null],["Floor",p.floor!=null?p.floor+" of "+(p.totalFloors??"—"):null],["Furnishing",p.furnishing?.name],["Facing",p.facing?.name],["Construction",p.construction&&human(p.construction)],["Deposit",p.deposit!=null?rupees(p.deposit):null],["Maintenance",p.maintenance!=null?rupees(p.maintenance):null],["Listed by",p.listedBy&&human(p.listedBy)],["Contact",[p.contactName,p.phone,p.whatsapp&&"WhatsApp "+p.whatsapp,p.contactEmail].filter(Boolean).join(" · ")],["Advertiser account",p.owner.name+" · "+p.owner.email+(p.owner.profile?" · "+human(p.owner.profile.accountType):"")],["Enquiries / reports",p._count.enquiries+" / "+p._count.reports],["Demo data",p.demo?"Yes – fictional listing":"No"]];
     return <div className="stack"><Link className="text-link" href="/admin/properties">← Back to listings</Link>
     <div className="page-head"><div><div className="record-title"><h2>{p.title||"Untitled draft"}</h2><span className={"pill pill-"+(statusTone[p.status]??"neutral")}>{statusLabel(p.status)}</span>{p.featured&&<span className="pill pill-featured">Featured</span>}</div><p className="muted">Last updated {shortDate(p.updatedAt)}{p.status==="APPROVED"&&<> · <Link className="text-link" href={"/property/"+p.slug}>Open public page</Link></>}</p></div>
     <div className="button-row"><Link className="btn btn-outline btn-sm" href={"/post?id="+p.id}>Edit listing</Link><Moderation p={p}/></div></div>
     {p.rejectionReason&&<p className="callout callout-danger">Rejection reason shown to the advertiser: {p.rejectionReason}</p>}
     {p.images.length>0?<div className="admin-photos">{p.images.map((i,n)=><div key={i.id} className="record-thumb"><Photo src={i.url} alt={(p.title||"Property")+" photo "+(n+1)} sizes="240px"/></div>)}</div>:<p className="callout callout-danger">This listing has no photographs.</p>}
     <div className="admin-columns"><section className="panel"><h3>Listing details</h3><dl className="detail-facts">{facts.filter(([,v])=>v!=null&&v!=="").map(([k,v])=><div key={k}><dt>{k}</dt><dd className="prose-copy">{String(v)}</dd></div>)}</dl><h3 style={{marginTop:16}}>Description</h3><p className="prose-copy">{p.description||"—"}</p>{p.amenities.length>0&&<div className="tags" style={{marginTop:12}}>{p.amenities.map(a=><span key={a.amenityId}>{a.amenity.name}</span>)}</div>}</section>
     <section className="panel"><h3>Moderation history</h3>{p.history.length?<ul className="activity">{p.history.map(ev=><li key={ev.id}><span><span className={"pill pill-"+(statusTone[ev.status]??"neutral")}>{statusLabel(ev.status)}</span> {ev.reason}</span><small>{shortDate(ev.createdAt)}</small></li>)}</ul>:<p className="muted">No moderation events.</p>}</section></div></div>;
   }
   const status=statuses.find(s=>s===q.status);
   const [rows,counts]=await Promise.all([db.property.findMany({where:{deletedAt:null,status,OR:q.q?.length?[{title:{contains:q.q.slice(0,120),mode:"insensitive"}},{owner:{email:{contains:q.q.slice(0,120),mode:"insensitive"}}}]:undefined},include:{locality:true,images:{take:1,orderBy:{position:"asc"}},owner:{select:{name:true}},_count:{select:{enquiries:true}}},orderBy:[{updatedAt:"desc"},{id:"desc"}],skip:(page-1)*20,take:21}),
     db.property.groupBy({by:["status"],where:{deletedAt:null},_count:{_all:true}})]);
   const total=counts.reduce((n,c)=>n+c._count._all,0);
   return <div className="stack"><nav className="filter-tabs" aria-label="Listing status"><Link href="/admin/properties" aria-current={!status?"page":undefined}>All <span>{total}</span></Link>{statuses.map(s=>{const n=counts.find(c=>c.status===s)?._count._all??0;return <Link key={s} href={"/admin/properties?status="+s} aria-current={status===s?"page":undefined}>{statusLabel(s)} <span>{n}</span></Link>;})}</nav>
   <form className="toolbar">{status&&<input type="hidden" name="status" value={status}/>}<input name="q" placeholder="Search by title or advertiser email" aria-label="Search listings" defaultValue={q.q}/><button className="btn btn-primary btn-sm">Search</button></form>
   <div className="records">{rows.slice(0,20).map(p=><article className="record listing-record" key={p.id}><div className="record-thumb">{p.images[0]?<Photo src={p.images[0].url} alt="" sizes="120px"/>:<span>No photo</span>}</div><div className="record-main"><div className="record-title"><h3><Link href={"/admin/properties?id="+p.id}>{p.title||"Untitled draft"}</Link></h3><span className={"pill pill-"+(statusTone[p.status]??"neutral")}>{statusLabel(p.status)}</span>{p.featured&&<span className="pill pill-featured">Featured</span>}{p.demo&&<span className="pill pill-demo">Demo</span>}</div><p className="muted">{[rupees(p.price),p.locality?.name||"No locality","by "+p.owner.name,p._count.enquiries+" enquiries","updated "+timeAgo(p.updatedAt).toLowerCase()].join(" · ")}</p></div><div className="button-row record-actions"><Link className="btn btn-ghost btn-sm" href={"/admin/properties?id="+p.id}>Preview</Link><Moderation p={p}/></div></article>)}</div>{!rows.length&&<p className="empty">No listings match these filters.</p>}{pager(rows.length)}</div>;
 }
 if(section==="users"){
   if(q.id){
     const u=await db.user.findUnique({where:{id:q.id},select:{name:true,email:true,role:true,suspended:true,createdAt:true,profile:true,properties:{where:{deletedAt:null},select:{id:true,title:true,status:true},take:50},_count:{select:{enquiries:true,sessions:true,favourites:true}}}});
     if(!u)notFound();
     return <section className="panel stack"><Link href="/admin/users" className="text-link">← Back to users</Link><div className="record-title"><h2>{u.name}</h2><span className={"pill pill-"+(u.suspended?"danger":"success")}>{u.suspended?"Suspended":"Active"}</span></div>
     <dl className="detail-facts"><div><dt>Email</dt><dd>{u.email}</dd></div><div><dt>Role</dt><dd>{u.role==="ADMIN"?"Administrator":"Member"}</dd></div><div><dt>Advertiser type</dt><dd>{u.profile?human(u.profile.accountType):"—"}</dd></div><div><dt>Phone</dt><dd>{u.profile?.phone||"—"}</dd></div><div><dt>Joined</dt><dd>{shortDate(u.createdAt)}</dd></div><div><dt>Activity</dt><dd>{u._count.enquiries} enquiries · {u._count.favourites} saved · {u._count.sessions} sessions</dd></div></dl>
     <h3>Listings ({u.properties.length})</h3>{u.properties.length?<ul className="activity">{u.properties.map(p=><li key={p.id}><Link className="text-link" href={"/admin/properties?id="+p.id}>{p.title||"Untitled draft"}</Link><span className={"pill pill-"+(statusTone[p.status]??"neutral")}>{statusLabel(p.status)}</span></li>)}</ul>:<p className="muted">No listings.</p>}</section>;
   }
   const users=await db.user.findMany({where:{profile:q.type?{accountType:q.type}:undefined,OR:q.q?[{name:{contains:q.q.slice(0,120),mode:"insensitive"}},{email:{contains:q.q.slice(0,120),mode:"insensitive"}}]:undefined},select:{id:true,name:true,email:true,role:true,suspended:true,createdAt:true,profile:true,_count:{select:{properties:true,enquiries:true}}},orderBy:{createdAt:"desc"},skip:(page-1)*20,take:21});
   return <div className="stack"><form className="toolbar"><input name="q" placeholder="Search name or email" aria-label="Search users" defaultValue={q.q}/><select name="type" aria-label="Account type" defaultValue={q.type||""}><option value="">All advertiser types</option>{["OWNER","BROKER","BUILDER"].map(s=><option key={s} value={s}>{human(s)}</option>)}</select><button className="btn btn-primary btn-sm">Filter</button></form>
   <div className="table-scroll"><table className="data-table"><thead><tr><th>Name</th><th>Email</th><th>Type</th><th>Listings</th><th>Enquiries sent</th><th>Joined</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
   {users.slice(0,20).map(u=><tr key={u.id}><td><Link className="text-link" href={"/admin/users?id="+u.id}>{u.name}</Link></td><td>{u.email}</td><td>{u.role==="ADMIN"?"Administrator":u.profile?human(u.profile.accountType):"Buyer"}</td><td>{u._count.properties}</td><td>{u._count.enquiries}</td><td>{shortDate(u.createdAt)}</td><td><span className={"pill pill-"+(u.suspended?"danger":"success")}>{u.suspended?"Suspended":"Active"}</span></td>
   <td>{u.role!=="ADMIN"&&<Action path={"admin/users/"+u.id} data={{suspended:!u.suspended}} label={u.suspended?"Activate":"Suspend"} variant="ghost" confirmText={u.suspended?undefined:"Suspend this account and sign it out everywhere?"}/>}</td></tr>)}
   </tbody></table></div>{!users.length&&<p className="empty">No matching users.</p>}{pager(users.length)}</div>;
 }
 if(section==="masters"){
   const master=await masters();
   const key=masterKeys.find(m=>m===q.table)??"states";
   const options=(rows:{id:string;name:string}[])=>rows.map(r=>({value:r.id,label:r.name}));
   const extra:Partial<Record<typeof key,Field[]>>={
     cities:[{name:"stateId",label:"State",options:options(master.states)}],localities:[{name:"cityId",label:"City",options:options(master.cities)}],
     categories:[{name:"segment",label:"Segment",options:[{value:"RESIDENTIAL",label:"Residential"},{value:"COMMERCIAL",label:"Commercial"}]},{name:"hasRooms",label:"Has bedroom and bathroom fields",type:"checkbox"}],
     areaUnits:[{name:"sqftFactor",label:"Square feet per unit",type:"number"}],
   };
   const fields:Field[]=[{name:"name",label:"Name"},...(extra[key]||[])];
   return <div className="stack"><nav className="tabs">{masterKeys.map(m=><Link className={m===key?"active":""} key={m} href={"/admin/masters?table="+m}>{m==="areaUnits"?"Area units":human(m)}</Link>)}</nav>
   <section className="panel stack"><h3>Add a record</h3><AdminEditor key={key} path={"admin/masters/"+key} fields={fields} label="Add record"/></section>
   {master[key].map(r=><details className="panel" key={r.id}><summary>{r.name}</summary><div className="stack" style={{marginTop:12}}><AdminEditor path={"admin/masters/"+key+"/"+r.id} method="PATCH" fields={fields} initial={values(r)}/><div><Action path={"admin/masters/"+key+"/"+r.id} method="DELETE" label="Delete" confirmText="Delete this master record?"/></div></div></details>)}</div>;
 }
 if(section==="banners"){
   const rows=await db.banner.findMany({orderBy:{position:"asc"}});
   const fields:Field[]=[{name:"title",label:"Title"},{name:"imageUrl",label:"Banner image",type:"image"},{name:"href",label:"Link"},{name:"position",label:"Display order",type:"number"},{name:"active",label:"Active",type:"checkbox"}];
   return <div className="stack"><div className="panel"><AdminEditor path="admin/banners" fields={fields} initial={{position:0,active:true}} label="Add banner"/></div>{rows.map(row=><details className="panel" key={row.id}><summary>{row.title} · {row.active?"Active":"Inactive"}</summary><div className="stack"><img width="220" src={row.imageUrl} alt={row.title}/><AdminEditor path={"admin/banners/"+row.id} method="PATCH" fields={fields} initial={values(row)}/><div><Action path={"admin/banners/"+row.id} method="DELETE" label="Delete banner" confirmText="Delete this banner?"/></div></div></details>)}</div>;
 }
 if(section==="enquiries"){
   const filters={status:leads.find(s=>s===q.status),propertyId:q.property||undefined,createdAt:{gte:date(q.since),lt:date(q.until)?new Date(date(q.until)!.getTime()+86400000):undefined}};
   const [rows,properties]=await Promise.all([db.enquiry.findMany({where:filters,include:{property:{select:{title:true}}},orderBy:{createdAt:"desc"},skip:(page-1)*20,take:21}),db.property.findMany({where:{enquiries:{some:{}}},select:{id:true,title:true},orderBy:{title:"asc"},take:500})]);
   const filterQuery=new URLSearchParams(Object.fromEntries(["property","status","since","until"].flatMap(k=>q[k]?[[k,q[k]!]]:[])));
   return <div className="stack"><form className="toolbar"><label>Property<select name="property" defaultValue={q.property||""}><option value="">All properties</option>{properties.map(p=><option value={p.id} key={p.id}>{p.title}</option>)}</select></label><label>Status<select name="status" defaultValue={q.status||""}><option value="">All statuses</option>{leads.map(s=><option value={s} key={s}>{human(s)}</option>)}</select></label><label>From<input name="since" type="date" defaultValue={q.since}/></label><label>To<input name="until" type="date" defaultValue={q.until}/></label><button className="btn btn-primary btn-sm">Filter</button><a className="btn btn-outline btn-sm" href={"/api/v1/enquiries/export?"+filterQuery} download>Export CSV</a></form>
   <div className="table-scroll"><table className="data-table"><thead><tr><th>Date</th><th>Lead</th><th>Phone</th><th>Property</th><th>Message</th><th>Source</th><th>Status</th></tr></thead><tbody>
   {rows.slice(0,20).map(e=><tr key={e.id}><td>{shortDate(e.createdAt)}</td><td>{e.name}</td><td>{e.phone&&e.phone!=="0000000000"?<a className="text-link" href={"tel:"+e.phone}>{e.phone}</a>:"—"}</td><td>{e.property.title}</td><td className="cell-message">{e.message}</td><td>{e.source==="MOBILE"?"App":"Web"}</td><td><LeadStatus id={e.id} current={e.status}/></td></tr>)}
   </tbody></table></div>{!rows.length&&<p className="empty">No matching enquiries.</p>}{pager(rows.length)}</div>;
 }
 if(section==="reports"){
   const reports=await db.propertyReport.findMany({include:{property:{select:{title:true}},user:{select:{name:true}}},orderBy:[{resolved:"asc"},{createdAt:"desc"}],skip:(page-1)*20,take:21});
   return <div className="stack">{reports.slice(0,20).map(r=><article className="panel record" key={r.id}><div><h3><Link href={"/admin/properties?id="+r.propertyId}>{r.property.title}</Link></h3><p className="muted">{r.user.name} · {r.resolved?"Resolved":"Open"}</p><p className="prose-copy">{r.reason}</p></div><Action path={"admin/reports/"+r.id} label={r.resolved?"Reopen":"Resolve"} data={{resolved:!r.resolved}}/></article>)}{!reports.length&&<p className="empty">No property reports.</p>}{pager(reports.length)}</div>;
 }
 if(section==="settings"){
   const saved=Object.fromEntries((await db.appSetting.findMany()).map(s=>[s.key,s.value]));
   const labels={name:"Application name",logo:"Logo URL",email:"Contact email",phone:"Contact phone",support:"Support information",instagram:"Instagram URL",facebook:"Facebook URL",privacy:"Privacy policy",terms:"Terms and conditions"};
   return <div className="stack">{settingKeys.map(key=><div className="panel" key={key}><AdminEditor path="admin/settings" method="PUT" fixed={{key}} fields={[{name:"value",label:labels[key],optional:true,type:["privacy","terms","support"].includes(key)?"textarea":undefined}]} initial={{value:saved[key]||""}}/></div>)}</div>;
 }
 notFound();
}
function Moderation({p}:{p:{id:string;status:string;featured:boolean}}){
 const path="listings/"+p.id+"/status";
 return <>{p.status==="PENDING"&&<><Action path={path} data={{status:"APPROVED"}} label="Approve" variant="default"/><RejectAction path={path}/></>}
 {p.status==="UNPUBLISHED"&&<Action path={path} data={{status:"APPROVED"}} label="Restore"/>}
 {p.status==="APPROVED"&&<><Action path={path} data={{featured:!p.featured}} label={p.featured?"Unfeature":"Feature"}/><Action path={path} data={{status:"UNPUBLISHED"}} label="Unpublish" confirmText="Unpublish this listing? The advertiser must resubmit it for review."/></>}</>;
}
