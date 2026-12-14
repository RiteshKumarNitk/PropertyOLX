"use client";
import { useState,useRef } from "react";
import { Check, ImagePlus, Star, ArrowUp, Trash2, Home, KeyRound } from "lucide-react";
import { api } from "@/lib/client";
import { Button } from "./ui/button";

type Option={id:string;name:string;stateId?:string;cityId?:string;segment?:string;hasRooms?:boolean};
type Master=Record<string,Option[]>;
type Data=Record<string,string|number|boolean|string[]>;
type Existing=Record<string,unknown>&{id:string;status?:string;rejectionReason?:string|null;images:{url:string}[];amenities:{amenityId:string}[]};
const steps=["Purpose","Property type","Location","Details","Price","Description","Photos","Contact","Review"];
const duplicateKeys=["id","slug","ownerId","status","squareFeet","featured","moderationHold","demo","rejectionReason","publishedAt","deletedAt","createdAt","updatedAt","images","amenities","category","locality","_count"];
const clearable=new Set("furnishingId facingId project latitude longitude bhk bedrooms bathrooms balconies floor totalFloors parking age builtUpArea deposit maintenance availableAt whatsapp contactEmail".split(" "));
const inr=(v:unknown)=>v===""||v==null||!Number.isFinite(Number(v))?"":"₹"+new Intl.NumberFormat("en-IN").format(Number(v));

export function ListingWizard({master,existing,contact}:{master:Master;existing:Existing|null;contact:{name:string;email:string;phone?:string|null}}){
 const initial=Object.fromEntries(Object.entries(existing||{}).filter(([key,value])=>!duplicateKeys.includes(key)&&value!=null).map(([key,value])=>[key,key==="availableAt"?String(value).slice(0,10):value])) as Data;
 const [data,setData]=useState<Data>({purpose:"BUY",listedBy:"OWNER",construction:"READY",contactName:contact.name.replace(/\s*\(Demo[^)]*\)/,""),contactEmail:contact.email,...(contact.phone?{phone:contact.phone}:{}),areaUnitId:master.areaUnits.find(u=>u.id==="sqft")?.id||master.areaUnits[0]?.id||"",...initial,imageUrls:existing?.images.map(i=>i.url)||[],amenityIds:existing?.amenities.map(a=>a.amenityId)||[]});
 const [id,setId]=useState(existing?.id);
 const [step,setStep]=useState(0);
 const [reached,setReached]=useState(existing?steps.length-1:0);
 const [segment,setSegment]=useState(master.categories.find(c=>c.id===initial.categoryId)?.segment||"RESIDENTIAL");
 const [city,setCity]=useState(master.localities.find(c=>c.id===initial.localityId)?.cityId||master.cities[0]?.id||"");
 const [state,setState]=useState(master.cities.find(c=>c.id===city)?.stateId||master.states[0]?.id||"");
 const [notice,setNotice]=useState<{text:string;ok:boolean}|null>(null);
 const [savedAt,setSavedAt]=useState<string>("");
 const [busy,setBusy]=useState(false);
 const [dragging,setDragging]=useState(false);
 const form=useRef<HTMLFormElement>(null);
 const photos=data.imageUrls as string[];
 const amenities=data.amenityIds as string[];
 const category=master.categories.find(c=>c.id===data.categoryId);
 const set=(key:string,value:Data[string])=>setData(d=>({...d,[key]:value}));
 const name=(list:string,value:unknown)=>master[list]?.find(o=>o.id===value)?.name;
 const text=(key:string,label:string,type="text",required=false,hint?:string)=><label>{label}{required&&<span className="req" aria-hidden> *</span>}<input name={key} type={type} value={String(data[key]??"")} required={required} inputMode={type==="number"?"decimal":undefined} min={type==="number"&&!["latitude","longitude"].includes(key)?0:undefined} step={type==="number"?"any":undefined} onChange={e=>set(key,e.target.value)}/>{hint&&<small>{hint}</small>}</label>;
 const choose=(key:string,label:string,options:Option[],required=false)=><label>{label}{required&&<span className="req" aria-hidden> *</span>}<select required={required} value={String(data[key]??"")} onChange={e=>set(key,e.target.value)}><option value="">Select</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>;
 const chips=(key:string,label:string,options:[string,string][],required=false)=><fieldset className="wide"><legend>{label}{required&&<span className="req" aria-hidden> *</span>}</legend><div className="chip-row">{options.map(([value,text])=><button type="button" key={value} className="chip" aria-pressed={String(data[key]??"")===value} onClick={()=>set(key,value)}>{text}</button>)}</div>
   {required&&<input className="sr-only" tabIndex={-1} aria-hidden required value={String(data[key]??"")} onChange={()=>null}/>}</fieldset>;
 function reorder(from:number,to:number){const result=[...photos];const [photo]=result.splice(from,1);result.splice(to,0,photo);set("imageUrls",result);}
 async function save(submit:boolean){
   setBusy(true);setNotice(null);
   try{
     const body: Record<string, Data[string] | null> = { submit };
     for (const [key,value] of Object.entries(data)) {
       if (value !== "") body[key] = value;
       else if (clearable.has(key)) body[key] = null;
     }
     const result=await api<{id:string;status:string}>("listings"+(id?"/"+id:""),id?"PATCH":"POST",body);
     setId(result.id);
     if(!id) history.replaceState(null,"","/post?id="+result.id);
     if(submit)location.assign("/dashboard?tab=listings&submitted=1");
     else {setSavedAt(new Intl.DateTimeFormat("en-IN",{hour:"numeric",minute:"2-digit"}).format(new Date()));setNotice({text:result.status==="PENDING"?"Changes saved and sent for review.":"Draft saved. You can resume it any time from your account.",ok:true});}
   }catch(e){setNotice({text:(e as Error).message,ok:false});}finally{setBusy(false);}
 }
 async function upload(files:FileList|File[]|null){
   if(!files?.length)return;
   setBusy(true);setNotice(null);
   const next=[...photos];
   try{
     for(const file of Array.from(files)){
       if(next.length>=12)throw Error("You can add up to 12 photos.");
       if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw Error(file.name+" is not a JPEG, PNG or WebP image.");
       let selected:Blob=file;
       if(file.size>1_000_000){
         const bitmap=await createImageBitmap(file);
         const ratio=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
         const canvas=document.createElement("canvas");canvas.width=Math.round(bitmap.width*ratio);canvas.height=Math.round(bitmap.height*ratio);
         canvas.getContext("2d")?.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
         selected=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error("Could not compress image.")),"image/webp",.85));
       }
       if(selected.size>4_194_304)throw Error("Each photo must be under 4 MB.");
       const payload=new FormData();payload.append("image",selected,"property-photo");
       next.push((await api<{url:string}>("uploads","POST",payload)).url);
     }
   }catch(e){setNotice({text:(e as Error).message,ok:false});}finally{set("imageUrls",next);setBusy(false);}
 }
 const go=(n:number)=>{setStep(n);setReached(r=>Math.max(r,n));setNotice(null);window.scrollTo({top:0,behavior:"smooth"});};
 const review:[string,[number,string,unknown][]][]=[
   ["Basics",[[0,"Purpose",data.purpose==="RENT"?"Rent out":"Sell"],[1,"Property type",category?.name],[1,"Listed by",data.listedBy&&String(data.listedBy).charAt(0)+String(data.listedBy).slice(1).toLowerCase()],[1,"Title",data.title],[1,"Project",data.project]]],
   ["Location",[[2,"Locality",name("localities",data.localityId)],[2,"Address",data.address],[2,"PIN code",data.pin]]],
   ["Details",[[3,"BHK",data.bhk],[3,"Bedrooms / bathrooms",data.bedrooms!=null&&data.bedrooms!==""?data.bedrooms+" / "+(data.bathrooms||"—"):""],[3,"Carpet area",data.area?data.area+" "+(name("areaUnits",data.areaUnitId)??""):""],[3,"Floor",data.floor!==undefined&&data.floor!==""?data.floor+" of "+(data.totalFloors||"—"):""],[3,"Furnishing",name("furnishings",data.furnishingId)],[3,"Facing",name("facings",data.facingId)],[3,"Construction",data.construction==="UNDER_CONSTRUCTION"?"Under construction":"Ready to move"]]],
   ["Price",[[4,data.purpose==="RENT"?"Monthly rent":"Expected price",inr(data.price)],[4,"Security deposit",inr(data.deposit)],[4,"Maintenance",inr(data.maintenance)],[4,"Negotiable",data.negotiable?"Yes":"No"],[4,"Available from",data.availableAt]]],
   ["Contact",[[7,"Name",data.contactName],[7,"Mobile",data.phone],[7,"WhatsApp",data.whatsapp],[7,"Email",data.contactEmail]]],
 ];
 return <div className="wizard">
  <ol className="stepper" aria-label="Listing steps">{steps.map((label,i)=><li key={label} aria-current={i===step?"step":undefined} className={i<step||i<=reached&&i!==step?"done":""}>
    <button type="button" disabled={i>reached||busy} onClick={()=>go(i)}><span className="step-index">{i<step?<Check size={12}/>:i+1}</span><span className="step-label">{label}</span></button></li>)}</ol>
  <div className="panel wizard-panel">
  <div className="wizard-progress"><span style={{width:Math.round((step+1)/steps.length*100)+"%"}}/></div>
  <div className="wizard-head"><div><small>Step {step+1} of {steps.length}</small><h2>{["Are you selling or renting out?","What kind of property is it?","Where is the property?","Tell buyers about the space","Set your price","Describe the property","Add photos","How should people contact you?","Review your listing"][step]}</h2></div>{savedAt&&<span className="saved-at"><Check size={13}/> Draft saved {savedAt}</span>}</div>
  {existing?.status==="REJECTED"&&existing.rejectionReason&&<p className="callout callout-danger"><strong>Changes requested:</strong> {existing.rejectionReason}</p>}
  <form ref={form} className="form-grid" onSubmit={e=>{e.preventDefault();if(step===8)void save(true);else go(step+1);}}>
  {step===0&&<div className="wide choice-cards" role="radiogroup" aria-label="Listing purpose">{[["BUY","Sell","Find a buyer for your property",Home],["RENT","Rent out","Find a tenant",KeyRound]].map(([v,t,d,Icon])=>{const I=Icon as typeof Home;return <button type="button" role="radio" aria-checked={data.purpose===v} key={v as string} onClick={()=>set("purpose",v as string)}><I size={22}/><strong>{t as string}</strong><small>{d as string}</small></button>;})}</div>}
  {step===1&&<><fieldset className="wide"><legend>Segment</legend><div className="segmented">{[["RESIDENTIAL","Residential"],["COMMERCIAL","Commercial"]].map(([v,t])=><button type="button" key={v} aria-pressed={segment===v} onClick={()=>{setSegment(v);set("categoryId","");}}>{t}</button>)}</div></fieldset>
    {chips("categoryId","Property type",master.categories.filter(c=>c.segment===segment).map(c=>[c.id,c.name]),true)}
    {chips("listedBy","You are the",[["OWNER","Owner"],["BROKER","Broker / agent"],["BUILDER","Builder"]],true)}
    <div className="wide">{text("title","Listing title","text",true,"For example: 3 BHK apartment with park view in Jagatpura")}</div>{text("project","Project or society name")}</>}
  {step===2&&<><label>State<select value={state} onChange={e=>{setState(e.target.value);setCity("");set("localityId","");}}><option value="">Select</option>{master.states.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label><label>City<span className="req" aria-hidden> *</span><select required value={city} onChange={e=>{setCity(e.target.value);set("localityId","");}}><option value="">Select</option>{master.cities.filter(c=>c.stateId===state).map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>{choose("localityId","Locality",master.localities.filter(l=>l.cityId===city),true)}{text("pin","PIN code","text",true)}<div className="wide">{text("address","Street address","text",true,"Shown only as locality and PIN on the public page")}</div>{text("latitude","Latitude (optional)","number")}{text("longitude","Longitude (optional)","number")}</>}
  {step===3&&<>{category?.hasRooms&&<>{chips("bhk","Configuration",[["1","1 BHK"],["2","2 BHK"],["3","3 BHK"],["4","4 BHK"],["5","5 BHK"],["6","6+ BHK"]])}{text("bedrooms","Bedrooms","number",true)}{text("bathrooms","Bathrooms","number",true)}{text("balconies","Balconies","number")}</>}{text("area",category?.name==="Residential Plot"?"Plot area":"Carpet area","number",true)}{choose("areaUnitId","Area unit",master.areaUnits,true)}{category?.name!=="Residential Plot"&&<>{text("builtUpArea","Built-up area","number")}{text("floor","Floor (0 for ground)","number")}{text("totalFloors","Total floors","number")}{text("parking","Covered parking","number")}</>}{choose("facingId","Facing",master.facings)}{category?.name!=="Residential Plot"&&choose("furnishingId","Furnishing",master.furnishings)}{chips("construction","Construction status",[["READY","Ready to move"],["UNDER_CONSTRUCTION","Under construction"]],true)}{data.construction==="READY"&&category?.name!=="Residential Plot"&&text("age","Property age (years)","number")}</>}
  {step===4&&<>{text("price",data.purpose==="RENT"?"Monthly rent (₹)":"Expected price (₹)","number",true,inr(data.price)?"= "+inr(data.price):undefined)}{data.purpose==="RENT"&&text("deposit","Security deposit (₹)","number")}{text("maintenance","Maintenance per month (₹)","number")}{text("availableAt","Available from","date")}<label className="check wide"><input type="checkbox" checked={!!data.negotiable} onChange={e=>set("negotiable",e.target.checked)}/>Price is negotiable</label></>}
  {step===5&&<><label className="wide">Description<span className="req" aria-hidden> *</span><textarea rows={7} required minLength={20} maxLength={6000} value={String(data.description||"")} placeholder="Highlight the layout, light, condition, nearby schools, transport and markets." onChange={e=>set("description",e.target.value)}/><small>{String(data.description||"").length} / 6000 characters · at least 20</small></label><fieldset className="wide"><legend>Amenities</legend><div className="chip-row">{master.amenities.map(a=><button type="button" key={a.id} className="chip" aria-pressed={amenities.includes(a.id)} onClick={()=>set("amenityIds",amenities.includes(a.id)?amenities.filter(x=>x!==a.id):[...amenities,a.id])}>{a.name}</button>)}</div></fieldset></>}
  {step===6&&<div className="wide stack"><label className={"dropzone"+(dragging?" dragging":"")} onDragOver={e=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);void upload(Array.from(e.dataTransfer.files));}}>
      <ImagePlus size={26}/><strong>{busy?"Uploading…":"Drag photos here or browse"}</strong><small>JPEG, PNG or WebP · up to 12 photos · large photos are compressed automatically</small>
      <input className="sr-only" disabled={busy} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>{void upload(e.target.files);e.target.value="";}}/></label>
    {photos.length>0&&<div className="photo-grid">{photos.map((url,index)=><figure className="editor-photo" key={url}><img src={url} alt={"Property photo "+(index+1)}/>{index===0&&<span className="cover-badge"><Star size={11}/> Cover</span>}
      <figcaption className="button-row">{index>0&&<button type="button" className="icon-btn" title="Make cover photo" aria-label={"Make photo "+(index+1)+" the cover"} onClick={()=>reorder(index,0)}><Star size={14}/></button>}{index>0&&<button type="button" className="icon-btn" title="Move earlier" aria-label={"Move photo "+(index+1)+" earlier"} onClick={()=>reorder(index,index-1)}><ArrowUp size={14}/></button>}<button type="button" className="icon-btn" title="Remove photo" aria-label={"Remove photo "+(index+1)} onClick={()=>set("imageUrls",photos.filter(v=>v!==url))}><Trash2 size={14}/></button></figcaption></figure>)}</div>}
    {!photos.length&&<p className="muted">At least one photo is required before you can submit. Listings with 5 or more photos get more enquiries.</p>}</div>}
  {step===7&&<>{text("contactName","Contact name","text",true)}{text("phone","Mobile number","tel",true,"Shown only to signed-in users who request it")}{text("whatsapp","WhatsApp number","tel")}{text("contactEmail","Email","email")}</>}
  {step===8&&<div className="wide stack review">{photos.length>0&&<div className="review-photos">{photos.slice(0,5).map((url,i)=><img key={url} src={url} alt={"Photo "+(i+1)}/>)}{photos.length>5&&<span>+{photos.length-5}</span>}</div>}
    {review.map(([title,rows])=><section key={title}><div className="panel-head"><h3>{title}</h3><button type="button" className="text-link" onClick={()=>go(rows[0][0])}>Edit</button></div><dl className="detail-facts">{rows.filter(([,,v])=>v!==undefined&&v!==null&&v!=="").map(([,k,v])=><div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl></section>)}
    <section><div className="panel-head"><h3>Description</h3><button type="button" className="text-link" onClick={()=>go(5)}>Edit</button></div><p className="prose-copy">{String(data.description||"—")}</p></section>
    <p className="muted">By submitting you confirm you are authorised to advertise this property. Our team reviews every listing before it goes live, usually within one working day.</p></div>}
  <div className="wide wizard-actions">{step>0&&<Button type="button" variant="outline" disabled={busy} onClick={()=>go(step-1)}>Back</Button>}<span className="spacer"/><Button type="button" variant="ghost" disabled={busy} onClick={()=>void save(false)}>Save draft</Button><Button type="submit" disabled={busy}>{step===8?"Submit for review":"Continue"}</Button></div></form>
  {notice&&<p className={"notice "+(notice.ok?"notice-ok":"notice-error")} role="status">{notice.text}</p>}</div></div>;
}
