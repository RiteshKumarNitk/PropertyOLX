"use client";
import { useState,useRef } from "react";
import { api } from "@/lib/client";
import { Button } from "./ui/button";

type Option={id:string;name:string;stateId?:string;cityId?:string;segment?:string;hasRooms?:boolean};
type Master=Record<string,Option[]>;
type Data=Record<string,string|number|boolean|string[]>;
type Existing=Record<string,unknown>&{id:string;images:{url:string}[];amenities:{amenityId:string}[]};
const steps=["Listing purpose","Property information","Location","Configuration","Pricing","Amenities and description","Photographs","Contact information","Review and submit"];
const duplicateKeys=["id","slug","ownerId","status","squareFeet","featured","moderationHold","demo","rejectionReason","publishedAt","deletedAt","createdAt","updatedAt","images","amenities","category","locality","_count"];
const labels: Record<string,string>={categoryId:"Property category",localityId:"Locality",areaUnitId:"Area unit",facingId:"Facing",furnishingId:"Furnishing",listedBy:"Listed by",pin:"PIN code",area:"Carpet area",builtUpArea:"Built-up area",totalFloors:"Total floors",bhk:"BHK",age:"Property age",availableAt:"Available from",contactName:"Contact name",phone:"Mobile number",contactEmail:"Email"};
const clearable=new Set("furnishingId facingId project latitude longitude bhk bedrooms bathrooms balconies floor totalFloors parking age builtUpArea deposit maintenance availableAt whatsapp contactEmail".split(" "));
export function ListingWizard({master,existing,contact}:{master:Master;existing:Existing|null;contact:{name:string;email:string}}){
 const initial=Object.fromEntries(Object.entries(existing||{}).filter(([key,value])=>!duplicateKeys.includes(key)&&value!=null).map(([key,value])=>[key,key==="availableAt"?String(value).slice(0,10):value])) as Data;
 const [data,setData]=useState<Data>({purpose:"BUY",listedBy:"OWNER",contactName:contact.name,contactEmail:contact.email,areaUnitId:master.areaUnits[0]?.id||"",...initial,imageUrls:existing?.images.map(i=>i.url)||[],amenityIds:existing?.amenities.map(a=>a.amenityId)||[]});
 const [id,setId]=useState(existing?.id);
 const [step,setStep]=useState(0);
 const [segment,setSegment]=useState(master.categories.find(c=>c.id===initial.categoryId)?.segment||"RESIDENTIAL");
 const [city,setCity]=useState(master.localities.find(c=>c.id===initial.localityId)?.cityId||master.cities[0]?.id||"");
 const [state,setState]=useState(master.cities.find(c=>c.id===city)?.stateId||master.states[0]?.id||"");
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 const form=useRef<HTMLFormElement>(null);
 const photos=data.imageUrls as string[];
 const amenities=data.amenityIds as string[];
 const category=master.categories.find(c=>c.id===data.categoryId);
 const set=(key:string,value:Data[string])=>setData(d=>({...d,[key]:value}));
 const text=(name:string,label:string,type="text",required=false)=><label>{label}<input name={name} type={type} value={String(data[name]??"")} required={required} min={type==="number"&&!["latitude","longitude"].includes(name)?0:undefined} step={type==="number"?"any":undefined} onChange={e=>set(name,e.target.value)}/></label>;
 const choose=(name:string,label:string,options:Option[],required=false)=><label>{label}<select required={required} value={String(data[name]??"")} onChange={e=>set(name,e.target.value)}><option value="">Select</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>;
 const options=(values:Record<string,string>)=>Object.entries(values).map(([id,name])=>({id,name}));
 function reorder(from:number,to:number){const result=[...photos];const [photo]=result.splice(from,1);result.splice(to,0,photo);set("imageUrls",result);}
 async function save(submit:boolean){
   setBusy(true);setNotice("");
   try{
     const body: Record<string, Data[string] | null> = { submit };
     for (const [key,value] of Object.entries(data)) {
       if (value !== "") body[key] = value;
       else if (clearable.has(key)) body[key] = null;
     }
     const result=await api<{id:string;status:string}>("listings"+(id?"/"+id:""),id?"PATCH":"POST",body);
     setId(result.id);
     if(submit)location.assign("/dashboard");
     else setNotice(result.status==="PENDING"?"Changes saved and sent for review.":"Draft saved.");
   }catch(e){setNotice((e as Error).message);}finally{setBusy(false);}
 }
 async function upload(files:FileList|null){
   if(!files?.length)return;
   setBusy(true);setNotice("");
   const next=[...photos];
   try{
     for(const file of Array.from(files)){
       if(next.length>=12)throw Error("Up to 12 photographs can be uploaded.");
       if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw Error("Select a JPEG, PNG or WebP image.");
       let selected:Blob=file;
       if(file.size>1_000_000){
         const bitmap=await createImageBitmap(file);
         const ratio=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
         const canvas=document.createElement("canvas");canvas.width=Math.round(bitmap.width*ratio);canvas.height=Math.round(bitmap.height*ratio);
         canvas.getContext("2d")?.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
         selected=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error("Could not compress image.")),"image/webp",.85));
       }
       if(selected.size>4_194_304)throw Error("Photographs must be under 4 MB.");
       const payload=new FormData();payload.append("image",selected,"property-photo");
       next.push((await api<{url:string}>("uploads","POST",payload)).url);
     }
   }catch(e){setNotice((e as Error).message);}finally{set("imageUrls",next);setBusy(false);}
 }
 return <div className="panel stack"><div className="muted">Step {step+1} of {steps.length}</div><progress className="w-full" max={steps.length} value={step+1}/><h2>{steps[step]}</h2>
 <form ref={form} className="form-grid" onSubmit={e=>{e.preventDefault();if(step===8)void save(true);else setStep(step+1);}}>
 {step===0&&choose("purpose","Are you selling or renting?",options({BUY:"Sell",RENT:"Rent"}),true)}
 {step===1&&<><label>Segment<select value={segment} onChange={e=>{setSegment(e.target.value);set("categoryId","");}}><option value="RESIDENTIAL">Residential</option><option value="COMMERCIAL">Commercial</option></select></label>{choose("categoryId","Property category",master.categories.filter(c=>c.segment===segment),true)}{choose("listedBy","Listed by",options({OWNER:"Owner",BROKER:"Broker",BUILDER:"Builder"}),true)}{text("title","Property title","text",true)}{text("project","Project or society")}</>}
 {step===2&&<><label>State<select value={state} onChange={e=>{setState(e.target.value);setCity("");set("localityId","");}}><option value="">Select</option>{master.states.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label><label>City<select required value={city} onChange={e=>{setCity(e.target.value);set("localityId","");}}><option value="">Select</option>{master.cities.filter(c=>c.stateId===state).map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>{choose("localityId","Locality",master.localities.filter(l=>l.cityId===city),true)}{text("address","Street address","text",true)}{text("pin","PIN code","text",true)}{text("latitude","Latitude","number")}{text("longitude","Longitude","number")}</>}
 {step===3&&<>{category?.hasRooms&&<>{text("bhk","BHK","number")}{text("bedrooms","Bedrooms","number",true)}{text("bathrooms","Bathrooms","number",true)}{text("balconies","Balconies","number")}</>}{text("area","Carpet area","number",true)}{text("builtUpArea","Built-up area","number")}{choose("areaUnitId","Area unit",master.areaUnits,true)}{text("floor","Floor number","number")}{text("totalFloors","Total floors","number")}{choose("facingId","Facing",master.facings)}{choose("furnishingId","Furnishing",master.furnishings)}{text("parking","Parking spaces","number")}{choose("construction","Construction status",options({READY:"Ready to move",UNDER_CONSTRUCTION:"Under construction"}),true)}{text("age","Property age (years)","number")}</>}
 {step===4&&<>{text("price",data.purpose==="RENT"?"Monthly rent (₹)":"Expected price (₹)","number",true)}{data.purpose==="RENT"&&text("deposit","Security deposit (₹)","number")}{text("maintenance","Maintenance charges (₹)","number")}{text("availableAt","Availability date","date")}<label><input type="checkbox" checked={!!data.negotiable} onChange={e=>set("negotiable",e.target.checked)}/>Price is negotiable</label></>}
 {step===5&&<><fieldset className="wide"><legend>Amenities</legend><div className="tags">{master.amenities.map(a=><label key={a.id}><input type="checkbox" checked={amenities.includes(a.id)} onChange={e=>set("amenityIds",e.target.checked?[...amenities,a.id]:amenities.filter(x=>x!==a.id))}/>{a.name}</label>)}</div></fieldset><label className="wide">Property description<textarea required minLength={20} maxLength={6000} value={String(data.description||"")} onChange={e=>set("description",e.target.value)}/></label></>}
 {step===6&&<><label className="wide">Upload JPEG, PNG or WebP photographs<input disabled={busy} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>void upload(e.target.files)}/></label>
 {photos.map((url,index)=><div className="editor-photo" key={url}><img src={url} alt={"Property photo "+(index+1)}/><div className="button-row">{index===0?<strong>Cover</strong>:<Button type="button" variant="ghost" onClick={()=>reorder(index,0)}>Make cover</Button>}{index>0&&<Button type="button" variant="ghost" onClick={()=>reorder(index,index-1)}>Move up</Button>}<Button type="button" variant="ghost" onClick={()=>set("imageUrls",photos.filter(v=>v!==url))}>Remove</Button></div></div>)}</>}
 {step===7&&<>{text("contactName","Contact name","text",true)}{text("phone","Mobile number","tel",true)}{text("whatsapp","WhatsApp number","tel")}{text("contactEmail","Email","email")}</>}
 {step===8&&<div className="wide stack"><dl className="detail-facts">{Object.entries(data).filter(([key,val])=>!Array.isArray(val)&&val!=="").map(([key,val])=><div key={key}><dt>{labels[key]||key.replace(/([A-Z])/g," $1").replace(/^./,s=>s.toUpperCase())}</dt><dd>{Object.values(master).flat().find(o=>o.id===val)?.name??String(val)}</dd></div>)}</dl><div className="card-grid">{photos.map(url=><img key={url} src={url} alt="Listing preview"/>)}</div><p className="muted">Review your listing before submitting it for approval.</p></div>}
 <div className="wide button-row">{step>0&&<Button type="button" variant="outline" disabled={busy} onClick={()=>setStep(step-1)}>Back</Button>}<Button type="button" variant="ghost" disabled={busy} onClick={()=>void save(false)}>Save draft</Button><Button type="submit" disabled={busy}>{step===8?"Submit for approval":"Continue"}</Button></div></form>
 {notice&&<p className="notice" role="status">{notice}</p>}</div>;
}
