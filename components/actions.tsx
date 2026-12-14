"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { Button } from "./ui/button";
export function Action({path,method="PATCH",data,label,confirmText,promptLabel}:{path:string;method?:string;data?:Record<string,unknown>;label:string;confirmText?:string;promptLabel?:string}){
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const router=useRouter();
 return <span><Button variant="outline" disabled={busy} onClick={async()=>{
   if(confirmText&&!confirm(confirmText))return;
   const reason=promptLabel?prompt(promptLabel):undefined;
   if(promptLabel&&!reason?.trim())return;
   setBusy(true);setError("");
   try{await api(path,method,promptLabel?{...data,reason}:data);router.refresh();}
   catch(e){setError((e as Error).message);}
   finally{setBusy(false);}
 }}>{label}</Button>{error&&<small role="alert">{error}</small>}</span>;
}
export function LeadStatus({id,current}:{id:string;current:string}){
 const [status,setStatus]=useState(current);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 return <label>Status<select value={status} disabled={busy} onChange={async e=>{
   const next=e.target.value;setBusy(true);setError("");
   try{await api("enquiries/"+id,"PATCH",{status:next});setStatus(next);}
   catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }}>{["NEW","CONTACTED","INTERESTED","CLOSED"].map(s=><option key={s} value={s}>{s[0]+s.slice(1).toLowerCase()}</option>)}</select>{error&&<small role="alert">{error}</small>}</label>;
}
