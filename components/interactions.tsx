"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Phone, MessageCircle, Flag, Share2, X } from "lucide-react";
import { api } from "@/lib/client";
import { Button } from "./ui/button";

const errorText = (e: unknown) => e instanceof Error ? e.message : "Something went wrong.";
export function SaveButton({id,initial=false}:{id:string;initial?:boolean}) {
  const [saved,setSaved] = useState(initial);
  const [pending,setPending] = useState(false);
  const [error,setError] = useState("");
  const router = useRouter();
  async function toggle() {
    setPending(true);setError("");
    try { await api("favourites/"+id,saved?"DELETE":"PUT");setSaved(!saved);router.refresh(); }
    catch(e) { if (errorText(e).startsWith("Sign in")) router.push("/login?next="+encodeURIComponent(location.pathname+location.search)); else setError(errorText(e)); }
    finally { setPending(false); }
  }
  return <><button type="button" className={"save-button "+(saved?"saved":"")} aria-label={saved?"Remove from saved":"Save property"} aria-pressed={saved} disabled={pending} onClick={toggle}><Heart size={19} fill={saved?"currentColor":"none"}/></button>{error&&<small role="alert" className="save-error">{error}</small>}</>;
}
export function Gallery({images,title}:{images:string[];title:string}) {
  const [index,setIndex] = useState(0);
  const [open,setOpen] = useState(false);
  const photos=images.length?images:["/photos/hero.jpg"];
  return <><div className="gallery">
    <button className="gallery-main" onClick={()=>{setIndex(0);setOpen(true);}}><img src={photos[0]} alt={title}/><span>View all {photos.length} photos</span></button>
    {photos.slice(1,3).map((url,i)=><button key={url} onClick={()=>{setIndex(i+1);setOpen(true);}}><img src={url} alt={title+" · Photo "+(i+2)}/></button>)}
  </div>{open&&<dialog open className="lightbox" onKeyDown={e=>{if(e.key==="Escape")setOpen(false);}}><button autoFocus aria-label="Close gallery" onClick={()=>setOpen(false)}><X/></button><img src={photos[index]} alt={title+" · Photo "+(index+1)}/><div><button onClick={()=>setIndex((index+photos.length-1)%photos.length)}>Previous</button><span>{index+1} / {photos.length}</span><button onClick={()=>setIndex((index+1)%photos.length)}>Next</button></div></dialog>}</>;
}
export function PropertyActions({id,demo}:{id:string;demo:boolean}) {
  const [mode,setMode] = useState<""|"enquiry"|"report">("");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const router = useRouter();
  useEffect(()=>{void api("properties/"+id+"/view","POST").catch(()=>null);},[id]);
  async function request(action:string,body:unknown) {
    if(busy)return;
    setMessage("");setBusy(true);
    try {
      const result=await api<{href?:string}>("properties/"+id+"/"+action,"POST",body);
      if(result.href) location.href=result.href;
      else {setMode("");setMessage(action==="report"?"Report submitted.":"Enquiry sent.");}
    } catch(e) {
      if(errorText(e).startsWith("Sign in")) router.push("/login?next="+encodeURIComponent(location.pathname));
      else setMessage(errorText(e));
    } finally {setBusy(false);}
  }
  return <div className="stack">
    {demo?<p className="muted">Demonstration listing. Calling and WhatsApp are unavailable.</p>:<div className="button-row"><Button disabled={busy} onClick={()=>void request("contact",{channel:"CALL"})}><Phone size={16}/> Call advertiser</Button><Button variant="outline" disabled={busy} onClick={()=>void request("contact",{channel:"WHATSAPP"})}><MessageCircle size={16}/> WhatsApp</Button></div>}
    <Button variant={demo?"default":"outline"} onClick={()=>setMode(mode==="enquiry"?"":"enquiry")}>Send enquiry</Button>
    <div className="button-row"><Button variant="ghost" onClick={async()=>{try{await navigator.clipboard.writeText(location.href);setMessage("Link copied.");}catch{setMessage(location.href);}}}><Share2 size={15}/> Share</Button><Button variant="ghost" onClick={()=>setMode(mode==="report"?"":"report")}><Flag size={15}/> Report</Button></div>
    {mode&&<form className="stack" method="post" onSubmit={e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget));void request(mode==="enquiry"?"enquiries":"report",values);}}>
      {mode==="enquiry"&&<><label>Your name<input name="name" required minLength={2}/></label><label>Mobile number<input name="phone" type="tel" required pattern="[+0-9]{10,16}"/></label></>}
      <label>{mode==="enquiry"?"Message":"Reason"}<textarea name={mode==="enquiry"?"message":"reason"} minLength={5} maxLength={1000} required/></label><Button disabled={busy}>Submit {mode}</Button></form>}
    {message&&<div role="status" className="notice">{message}</div>}
  </div>;
}
