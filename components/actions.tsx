"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { Button } from "./ui/button";

export function Action({path,method="PATCH",data,label,confirmText,variant="outline"}:{path:string;method?:string;data?:Record<string,unknown>;label:string;confirmText?:string;variant?:"outline"|"ghost"|"default"}){
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const router=useRouter();
 return <span className="action"><Button variant={variant} className="btn-sm" disabled={busy} onClick={async()=>{
   if(confirmText&&!confirm(confirmText))return;
   setBusy(true);setError("");
   try{await api(path,method,data);router.refresh();}
   catch(e){setError((e as Error).message);}
   finally{setBusy(false);}
 }}>{busy?"Working…":label}</Button>{error&&<small role="alert" className="field-error">{error}</small>}</span>;
}

/** Reject with an inline, required reason instead of a browser prompt. */
export function RejectAction({path}:{path:string}){
 const [open,setOpen]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const router=useRouter();
 if(!open)return <Button variant="outline" className="btn-sm btn-danger-outline" onClick={()=>setOpen(true)}>Reject</Button>;
 return <form className="reject-form" onSubmit={async e=>{
   e.preventDefault();const reason=String(new FormData(e.currentTarget).get("reason")||"").trim();
   setBusy(true);setError("");
   try{await api(path,"PATCH",{status:"REJECTED",reason});router.refresh();setOpen(false);}
   catch(err){setError((err as Error).message);}finally{setBusy(false);}
 }}>
   <label>Reason shown to the advertiser<textarea name="reason" required minLength={3} maxLength={1000} autoFocus placeholder="For example: add exterior photographs and confirm the plot dimensions."/></label>
   <div className="button-row"><Button className="btn-sm" disabled={busy}>Reject listing</Button><Button type="button" variant="ghost" className="btn-sm" onClick={()=>setOpen(false)}>Cancel</Button></div>
   {error&&<small role="alert" className="field-error">{error}</small>}
 </form>;
}

export function LeadStatus({id,current}:{id:string;current:string}){
 const [status,setStatus]=useState(current);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 return <label className="lead-status">Lead status<select value={status} disabled={busy} onChange={async e=>{
   const next=e.target.value;setBusy(true);setError("");
   try{await api("enquiries/"+id,"PATCH",{status:next});setStatus(next);}
   catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }}>{["NEW","CONTACTED","INTERESTED","CLOSED"].map(s=><option key={s} value={s}>{s[0]+s.slice(1).toLowerCase()}</option>)}</select>{error&&<small role="alert" className="field-error">{error}</small>}</label>;
}
