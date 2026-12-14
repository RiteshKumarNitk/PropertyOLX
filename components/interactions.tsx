"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Heart, Phone, MessageCircle, Flag, Share2, X, ChevronLeft, ChevronRight, Images, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/client";
import { Button } from "./ui/button";

const errorText = (e: unknown) => e instanceof Error ? e.message : "Something went wrong.";
const signIn = (router: ReturnType<typeof useRouter>, hash = "") => router.push("/login?next=" + encodeURIComponent(location.pathname + location.search + hash));

export function SaveButton({id,initial=false,label=false}:{id:string;initial?:boolean;label?:boolean}) {
  const [saved,setSaved] = useState(initial);
  const [pending,setPending] = useState(false);
  const [error,setError] = useState("");
  const router = useRouter();
  async function toggle() {
    setPending(true);setError("");
    try { await api("favourites/"+id,saved?"DELETE":"PUT");setSaved(!saved);router.refresh(); }
    catch(e) { if (errorText(e).startsWith("Sign in")) signIn(router); else setError(errorText(e)); }
    finally { setPending(false); }
  }
  return <><button type="button" className={(label?"btn btn-outline btn-sm save-labelled ":"save-button ")+(saved?"saved":"")} aria-label={saved?"Remove from saved":"Save property"} aria-pressed={saved} disabled={pending} onClick={toggle}><Heart size={label?15:17} fill={saved?"currentColor":"none"}/>{label&&(saved?"Saved":"Save")}</button>{error&&<small role="alert" className="save-error">{error}</small>}</>;
}

const local = (src: string) => /^\/(photos|api\/v1\/media)\//.test(src) || src.startsWith("https://res.cloudinary.com/");
function Img({src,alt,sizes,priority=false,contain=false}:{src:string;alt:string;sizes:string;priority?:boolean;contain?:boolean}){
  const style={objectFit:contain?"contain":"cover"} as const;
  // eslint-disable-next-line @next/next/no-img-element
  return local(src)?<Image src={src} alt={alt} fill sizes={sizes} priority={priority} style={style}/>:<img src={src} alt={alt} style={{...style,position:"absolute",inset:0,width:"100%",height:"100%"}}/>;
}

export function Gallery({images,title}:{images:string[];title:string}) {
  const [index,setIndex] = useState(0);
  const [open,setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const photos=images.length?images:["/photos/hero.jpg"];
  const move=useCallback((step:number)=>setIndex(i=>(i+step+photos.length)%photos.length),[photos.length]);
  useEffect(()=>{
    const d=dialog.current; if(!d) return;
    if(open&&!d.open) d.showModal(); if(!open&&d.open) d.close();
  },[open]);
  const show=(i:number)=>{setIndex(i);setOpen(true);};
  const touch=useRef(0);
  return <><div className={"gallery gallery-"+Math.min(photos.length,3)}>
    <button type="button" className="gallery-main" onClick={()=>show(0)} aria-label={"Open photo 1 of "+photos.length}><Img src={photos[0]} alt={title} sizes="(max-width: 720px) 100vw, 800px" priority/></button>
    {photos.slice(1,3).map((url,i)=><button type="button" key={url} onClick={()=>show(i+1)} aria-label={"Open photo "+(i+2)+" of "+photos.length}><Img src={url} alt={title+", photo "+(i+2)} sizes="(max-width: 720px) 50vw, 400px"/>{i===1&&photos.length>3&&<span className="more-photos">+{photos.length-3} more</span>}</button>)}
    <button type="button" className="gallery-count" onClick={()=>show(0)}><Images size={15}/> View all {photos.length} photos</button>
  </div>
  <dialog ref={dialog} className="lightbox" aria-label={title+" photos"} onClose={()=>setOpen(false)} onKeyDown={e=>{if(e.key==="ArrowRight")move(1);if(e.key==="ArrowLeft")move(-1);}}>
    {open&&<>
      <div className="lightbox-bar"><span>{index+1} / {photos.length}</span><strong>{title}</strong><button type="button" autoFocus aria-label="Close gallery" onClick={()=>setOpen(false)}><X/></button></div>
      <div className="lightbox-stage" onTouchStart={e=>{touch.current=e.touches[0].clientX;}} onTouchEnd={e=>{const d=e.changedTouches[0].clientX-touch.current;if(Math.abs(d)>40)move(d<0?1:-1);}}>
        <button type="button" className="lightbox-nav prev" aria-label="Previous photo" onClick={()=>move(-1)}><ChevronLeft/></button>
        <div className="lightbox-image"><Img src={photos[index]} alt={title+", photo "+(index+1)} sizes="100vw" contain/></div>
        <button type="button" className="lightbox-nav next" aria-label="Next photo" onClick={()=>move(1)}><ChevronRight/></button>
      </div>
      <div className="lightbox-thumbs">{photos.map((url,i)=><button type="button" key={url} aria-label={"Show photo "+(i+1)} aria-current={i===index} onClick={()=>setIndex(i)}><Img src={url} alt="" sizes="96px"/></button>)}</div>
    </>}
  </dialog></>;
}

type Contact = { name?: string; phone?: string | null; signedIn: boolean };
export function PropertyActions({id,demo,title,contact}:{id:string;demo:boolean;title:string;contact:Contact}) {
  const [mode,setMode] = useState<"enquiry"|"report">("enquiry");
  const [message,setMessage] = useState<{text:string;ok:boolean}|null>(null);
  const [sent,setSent] = useState(false);
  const [busy,setBusy] = useState(false);
  const router = useRouter();
  useEffect(()=>{if(contact.signedIn)void api("properties/"+id+"/view","POST").catch(()=>null);},[id,contact.signedIn]);
  async function request(action:string,body:unknown) {
    if(busy)return;
    setMessage(null);setBusy(true);
    try {
      const result=await api<{href?:string;demo?:boolean;message?:string}>("properties/"+id+"/"+action,"POST",body);
      if(result.href) location.href=result.href;
      else if(result.demo) setMessage({text:result.message ?? "Demo listing: contact details are hidden.",ok:true});
      else if(action==="report"){setMode("enquiry");setMessage({text:"Thanks. Our team will review this listing.",ok:true});}
      else {setSent(true);setMessage({text:"Enquiry sent. The advertiser will contact you on the number you shared.",ok:true});}
    } catch(e) {
      if(errorText(e).startsWith("Sign in")) signIn(router,"#contact-advertiser");
      else setMessage({text:errorText(e),ok:false});
    } finally {setBusy(false);}
  }
  const submit=(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();if(!contact.signedIn){signIn(router,"#contact-advertiser");return;}void request(mode==="enquiry"?"enquiries":"report",{...Object.fromEntries(new FormData(e.currentTarget)),source:"WEB"});};
  return <div className="stack contact-actions">
    <div className="button-row contact-buttons">
      <Button disabled={busy} onClick={()=>contact.signedIn?void request("contact",{channel:"CALL"}):signIn(router,"#contact-advertiser")}><Phone size={15}/> View phone</Button>
      <Button variant="outline" disabled={busy} onClick={()=>contact.signedIn?void request("contact",{channel:"WHATSAPP"}):signIn(router,"#contact-advertiser")}><MessageCircle size={15}/> WhatsApp</Button>
    </div>
    {demo&&<p className="demo-note">Demo listing: phone numbers are hidden. Enquiries are delivered to the demo advertiser’s dashboard.</p>}
    {sent&&mode==="enquiry"?<div className="sent-state"><CheckCircle2 size={20}/><div><strong>Enquiry sent</strong><p>Track it under Account → Sent enquiries.</p></div></div>:
    <form className="stack enquiry-form" method="post" onSubmit={submit} aria-label={mode==="enquiry"?"Send an enquiry":"Report this listing"}>
      <h3>{mode==="enquiry"?"Send an enquiry":"Report this listing"}</h3>
      {mode==="enquiry"&&<><label>Your name<input name="name" required minLength={2} maxLength={100} defaultValue={contact.name} autoComplete="name"/></label>
        <label>Mobile number<input name="phone" type="tel" required pattern="\+?[0-9]{10,15}" title="10 to 15 digits, optionally starting with +" defaultValue={contact.phone ?? ""} autoComplete="tel" inputMode="tel"/></label></>}
      <label>{mode==="enquiry"?"Message":"What is wrong with this listing?"}<textarea name={mode==="enquiry"?"message":"reason"} minLength={5} maxLength={1000} required defaultValue={mode==="enquiry"?"I am interested in "+title+". Please share more details and a suitable time to visit.":""}/></label>
      {/* Signed-out visitors go straight to sign-in; required-field validation must not block them. */}
      {contact.signedIn?<Button disabled={busy}>{busy?"Sending…":mode==="enquiry"?"Send enquiry":"Submit report"}</Button>
        :<Button type="button" onClick={()=>signIn(router,"#contact-advertiser")}>{mode==="enquiry"?"Sign in to send enquiry":"Sign in to report"}</Button>}
      {mode==="report"&&<button type="button" className="text-link" onClick={()=>setMode("enquiry")}>Back to enquiry</button>}
    </form>}
    {message&&<div role="status" className={"notice "+(message.ok?"notice-ok":"notice-error")}>{message.text}</div>}
    <div className="button-row subtle-actions"><button type="button" className="text-link" onClick={async()=>{const url=location.href.split("#")[0];try{if(navigator.share)await navigator.share({title,url});else{await navigator.clipboard.writeText(url);setMessage({text:"Link copied.",ok:true});}}catch{/* share cancelled */}}}><Share2 size={14}/> Share</button>
      <button type="button" className="text-link" onClick={()=>{setSent(false);setMode("report");}}><Flag size={14}/> Report listing</button></div>
  </div>;
}
