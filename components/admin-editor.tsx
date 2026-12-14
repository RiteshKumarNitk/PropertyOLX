"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { Button } from "./ui/button";

export type Field={name:string;label:string;type?:"number"|"checkbox"|"textarea"|"url"|"image";options?:{value:string;label:string}[];optional?:boolean};
export function AdminEditor({path,method="POST",fields,initial={},label="Save",fixed={}}:{path:string;method?:string;fields:Field[];initial?:Record<string,string|number|boolean>;label?:string;fixed?:Record<string,string>}){
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const router=useRouter();
 return <form className="stack" method="post" onSubmit={async e=>{
   e.preventDefault();const form=e.currentTarget;const raw=new FormData(form);setBusy(true);setNotice("");
   try{
     const data:Record<string,unknown>={...fixed};
     for(const f of fields){
       const value=raw.get(f.name);
       if(f.type==="image"&&value instanceof File&&value.size){
         const upload=new FormData();upload.append("image",value);
         data[f.name]=(await api<{url:string}>("uploads","POST",upload)).url;
       }else if(f.type==="image")data[f.name]=initial[f.name]??"";
       else data[f.name]=f.type==="checkbox"?value==="on":value??"";
     }
     await api(path,method,data);setNotice("Saved.");if(method==="POST")form.reset();router.refresh();
   }catch(error){setNotice((error as Error).message);}finally{setBusy(false);}
 }}>
 <div className="form-grid">{fields.map(f=><label key={f.name} className={f.type==="textarea"?"wide":undefined}>{f.label}
 {f.options?<select name={f.name} required={!f.optional} defaultValue={String(initial[f.name]??"")}><option value="">Select</option>{f.options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>
 :f.type==="textarea"?<textarea name={f.name} required={!f.optional} defaultValue={String(initial[f.name]??"")}/>
 :f.type==="checkbox"?<input name={f.name} type="checkbox" defaultChecked={initial[f.name]===true}/>
 :f.type==="image"?<input name={f.name} type="file" accept="image/jpeg,image/png,image/webp" required={!initial[f.name]}/>
 :<input name={f.name} type={f.type||"text"} step={f.type==="number"?"any":undefined} required={!f.optional} defaultValue={String(initial[f.name]??"")}/>}</label>)}</div>
 <div><Button disabled={busy}>{label}</Button></div>{notice&&<p className="notice" role="status">{notice}</p>}</form>;
}
