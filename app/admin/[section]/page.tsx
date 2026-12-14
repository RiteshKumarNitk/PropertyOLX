import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { masters,masterKeys,settingKeys } from "@/lib/admin";
import { Action,LeadStatus } from "@/components/actions";
import { AdminEditor,type Field } from "@/components/admin-editor";
import { human,rupees } from "@/lib/presentation";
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
     const p=await db.property.findFirst({where:{id:q.id,deletedAt:null},include:{images:{orderBy:{position:"asc"}},amenities:{include:{amenity:true}},owner:{select:{name:true,email:true}},category:true,locality:{include:{city:true}},furnishing:true,facing:true,areaUnit:true,history:{orderBy:{createdAt:"desc"},take:20}}});
     if(!p)notFound();
     const {images,amenities,owner,category,locality,furnishing,facing,areaUnit,history,...fields}=p;
     return <div className="stack"><Link className="text-link" href="/admin/properties">Back to properties</Link><h2>{p.title||"Untitled draft"}</h2><p>{human(p.status)} · {rupees(p.price)} · {category?.name} · {locality?.name}, {locality?.city.name}</p><div className="button-row"><Link className="btn btn-outline" href={"/post?id="+p.id}>Edit property</Link><Moderation p={p}/></div>
     {images.length>0&&<div className="card-grid">{images.map(i=><img key={i.id} src={i.url} alt={p.title||"Property photo"}/>)}</div>}
     <section className="panel stack"><h3>Listing details</h3><dl className="detail-facts">{Object.entries({...fields,owner:owner.name,ownerEmail:owner.email,furnishing:furnishing?.name,facing:facing?.name,areaUnit:areaUnit?.name}).filter(([key,value])=>value!=null&&!["id","ownerId","areaUnitId","categoryId","localityId","furnishingId","facingId","description"].includes(key)).map(([key,value])=><div key={key}><dt>{human(key.replace(/([A-Z])/g,"_$1"))}</dt><dd className="prose-copy">{String(value)}</dd></div>)}</dl><p className="prose-copy">{p.description}</p><div className="tags">{amenities.map(a=><span key={a.amenityId}>{a.amenity.name}</span>)}</div></section>
     <section className="panel stack"><h3>Approval history</h3>{history.map(ev=><p key={ev.id}>{ev.createdAt.toISOString().slice(0,10)} · {human(ev.status)} {ev.reason}</p>)}{!history.length&&<p className="muted">No moderation events.</p>}</section></div>;
   }
   const rows=await db.property.findMany({where:{deletedAt:null,status:statuses.find(s=>s===q.status),title:q.q?.length?{contains:q.q.slice(0,120),mode:"insensitive"}:undefined},include:{locality:true},orderBy:[{updatedAt:"desc"},{id:"desc"}],skip:(page-1)*20,take:21});
   return <div className="stack"><h2>Properties</h2><form className="button-row"><input name="q" placeholder="Search listing titles" aria-label="Search listing titles" defaultValue={q.q}/><select name="status" aria-label="Listing status" defaultValue={q.status||""}><option value="">All statuses</option>{statuses.map(s=><option key={s} value={s}>{human(s)}</option>)}</select><button className="btn btn-primary">Filter</button></form>
   {rows.slice(0,20).map(p=><article className="panel record" key={p.id}><div><h3><Link href={"/admin/properties?id="+p.id}>{p.title||"Untitled draft"}</Link></h3><p className="muted">{human(p.status)} · {p.locality?.name||"No locality"} · {rupees(p.price)}</p></div><div className="button-row"><Link className="btn btn-ghost" href={"/admin/properties?id="+p.id}>Preview</Link><Moderation p={p}/></div></article>)}{!rows.length&&<p className="empty">No properties match these filters.</p>}{pager(rows.length)}</div>;
 }
 if(section==="users"){
   if(q.id){
     const u=await db.user.findUnique({where:{id:q.id},select:{name:true,email:true,role:true,suspended:true,createdAt:true,profile:true,properties:{where:{deletedAt:null},select:{id:true,title:true,status:true},take:50},_count:{select:{enquiries:true,sessions:true,favourites:true}}}});
     if(!u)notFound();
     return <section className="panel stack"><Link href="/admin/users" className="text-link">Back to users</Link><h2>{u.name}</h2><p>{u.email} · {u.role} · {u.suspended?"Suspended":"Active"}</p><p>Joined {u.createdAt.toISOString().slice(0,10)} · {u.profile?.accountType||"No advertiser profile"}</p><p>{u._count.sessions} sessions · {u._count.enquiries} enquiries · {u._count.favourites} favourites</p><h3>Listings</h3>{u.properties.map(p=><Link key={p.id} href={"/admin/properties?id="+p.id}>{p.title||"Untitled draft"} · {human(p.status)}</Link>)}</section>;
   }
   const users=await db.user.findMany({where:{profile:q.type?{accountType:q.type}:undefined},select:{id:true,name:true,email:true,role:true,suspended:true,profile:true},orderBy:{createdAt:"desc"},skip:(page-1)*20,take:21});
   return <div className="stack"><h2>Users</h2><form className="button-row"><select name="type" aria-label="Account type" defaultValue={q.type||""}><option value="">All types</option>{["OWNER","BROKER","BUILDER"].map(s=><option key={s} value={s}>{human(s)}</option>)}</select><button className="btn btn-primary">Filter</button></form>
   {users.slice(0,20).map(u=><article className="panel record" key={u.id}><div><h3><Link href={"/admin/users?id="+u.id}>{u.name}</Link></h3><p>{u.email} · {u.profile?.accountType||u.role} · {u.suspended?"Suspended":"Active"}</p></div>{u.role!=="ADMIN"&&<Action path={"admin/users/"+u.id} data={{suspended:!u.suspended}} label={u.suspended?"Activate":"Suspend"} confirmText={u.suspended?undefined:"Suspend this account and revoke its sessions?"}/>}</article>)}{!users.length&&<p className="empty">No matching users.</p>}{pager(users.length)}</div>;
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
   return <div className="stack"><h2>Master data</h2><nav className="tabs">{masterKeys.map(m=><Link className={m===key?"active":""} key={m} href={"/admin/masters?table="+m}>{m==="areaUnits"?"Area units":human(m)}</Link>)}</nav>
   <section className="panel stack"><h3>Add a record</h3><AdminEditor key={key} path={"admin/masters/"+key} fields={fields} label="Add record"/></section>
   {master[key].map(r=><details className="panel" key={r.id}><summary>{r.name}</summary><div className="stack" style={{marginTop:12}}><AdminEditor path={"admin/masters/"+key+"/"+r.id} method="PATCH" fields={fields} initial={values(r)}/><div><Action path={"admin/masters/"+key+"/"+r.id} method="DELETE" label="Delete" confirmText="Delete this master record?"/></div></div></details>)}</div>;
 }
 if(section==="banners"){
   const rows=await db.banner.findMany({orderBy:{position:"asc"}});
   const fields:Field[]=[{name:"title",label:"Title"},{name:"imageUrl",label:"Banner image",type:"image"},{name:"href",label:"Link"},{name:"position",label:"Display order",type:"number"},{name:"active",label:"Active",type:"checkbox"}];
   return <div className="stack"><h2>Banners</h2><div className="panel"><AdminEditor path="admin/banners" fields={fields} initial={{position:0,active:true}} label="Add banner"/></div>{rows.map(row=><details className="panel" key={row.id}><summary>{row.title} · {row.active?"Active":"Inactive"}</summary><div className="stack"><img width="220" src={row.imageUrl} alt={row.title}/><AdminEditor path={"admin/banners/"+row.id} method="PATCH" fields={fields} initial={values(row)}/><div><Action path={"admin/banners/"+row.id} method="DELETE" label="Delete banner" confirmText="Delete this banner?"/></div></div></details>)}</div>;
 }
 if(section==="enquiries"){
   const filters={status:leads.find(s=>s===q.status),propertyId:q.property||undefined,createdAt:{gte:date(q.since),lt:date(q.until)?new Date(date(q.until)!.getTime()+86400000):undefined}};
   const [rows,properties]=await Promise.all([db.enquiry.findMany({where:filters,include:{property:{select:{title:true}}},orderBy:{createdAt:"desc"},skip:(page-1)*20,take:21}),db.property.findMany({where:{enquiries:{some:{}}},select:{id:true,title:true},orderBy:{title:"asc"},take:500})]);
   const filterQuery=new URLSearchParams(Object.fromEntries(["property","status","since","until"].flatMap(k=>q[k]?[[k,q[k]!]]:[])));
   return <div className="stack"><h2>Enquiries</h2><form className="button-row"><label>Property<select name="property" defaultValue={q.property||""}><option value="">All properties</option>{properties.map(p=><option value={p.id} key={p.id}>{p.title}</option>)}</select></label><label>Status<select name="status" defaultValue={q.status||""}><option value="">All statuses</option>{leads.map(s=><option value={s} key={s}>{human(s)}</option>)}</select></label><label>From<input name="since" type="date" defaultValue={q.since}/></label><label>To<input name="until" type="date" defaultValue={q.until}/></label><button className="btn btn-primary">Filter</button><a className="btn btn-outline" href={"/api/v1/enquiries/export?"+filterQuery}>Export CSV</a></form>
   {rows.slice(0,20).map(e=><article className="panel record" key={e.id}><div><h3>{e.name}</h3><p>{e.property.title} · {e.createdAt.toISOString().slice(0,10)} · {e.source}</p><a className="text-link" href={"tel:"+e.phone}>{e.phone}</a><p className="prose-copy">{e.message}</p></div><LeadStatus id={e.id} current={e.status}/></article>)}{!rows.length&&<p className="empty">No matching enquiries.</p>}{pager(rows.length)}</div>;
 }
 if(section==="reports"){
   const reports=await db.propertyReport.findMany({include:{property:{select:{title:true}},user:{select:{name:true}}},orderBy:[{resolved:"asc"},{createdAt:"desc"}],skip:(page-1)*20,take:21});
   return <div className="stack"><h2>Property reports</h2>{reports.slice(0,20).map(r=><article className="panel record" key={r.id}><div><h3><Link href={"/admin/properties?id="+r.propertyId}>{r.property.title}</Link></h3><p className="muted">{r.user.name} · {r.resolved?"Resolved":"Open"}</p><p className="prose-copy">{r.reason}</p></div><Action path={"admin/reports/"+r.id} label={r.resolved?"Reopen":"Resolve"} data={{resolved:!r.resolved}}/></article>)}{!reports.length&&<p className="empty">No property reports.</p>}{pager(reports.length)}</div>;
 }
 if(section==="settings"){
   const saved=Object.fromEntries((await db.appSetting.findMany()).map(s=>[s.key,s.value]));
   const labels={name:"Application name",logo:"Logo URL",email:"Contact email",phone:"Contact phone",support:"Support information",instagram:"Instagram URL",facebook:"Facebook URL",privacy:"Privacy policy",terms:"Terms and conditions"};
   return <div className="stack"><h2>Application settings</h2>{settingKeys.map(key=><div className="panel" key={key}><AdminEditor path="admin/settings" method="PUT" fixed={{key}} fields={[{name:"value",label:labels[key],optional:true,type:["privacy","terms","support"].includes(key)?"textarea":undefined}]} initial={{value:saved[key]||""}}/></div>)}</div>;
 }
 notFound();
}
function Moderation({p}:{p:{id:string;status:string;featured:boolean}}){
 const path="listings/"+p.id+"/status";
 return <>{p.status==="PENDING"&&<><Action path={path} data={{status:"APPROVED"}} label="Approve"/><Action path={path} data={{status:"REJECTED"}} label="Reject" promptLabel="Why is this listing being rejected?"/></>}
 {p.status==="UNPUBLISHED"&&<Action path={path} data={{status:"APPROVED"}} label="Restore"/>}
 {p.status==="APPROVED"&&<><Action path={path} data={{featured:!p.featured}} label={p.featured?"Remove feature":"Feature"}/><Action path={path} data={{status:"UNPUBLISHED"}} label="Unpublish"/></>}</>;
}
