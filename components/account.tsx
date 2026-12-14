"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Button } from "./ui/button";

const authError=(status:number,message?:string)=>status===429?"Too many attempts. Please wait a minute and try again.":
 message&&/invalid email or password/i.test(message)?"That email and password don’t match. Check them and try again.":
 message&&/already exists/i.test(message)?"An account with this email already exists. Sign in instead.":message||"We couldn’t sign you in. Please try again.";

export function AuthForm({initialRegister,next}:{initialRegister:boolean;next:string}){
 const [register,setRegister]=useState(initialRegister);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [ready,setReady]=useState(false);
 const [show,setShow]=useState(false);
 useEffect(()=>setReady(true),[]);
 async function submit(event:React.FormEvent<HTMLFormElement>){
   event.preventDefault();setBusy(true);setError("");
   try{
     const data=Object.fromEntries(new FormData(event.currentTarget));
     const response=await fetch("/api/auth/"+(register?"sign-up":"sign-in")+"/email",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...data,rememberMe:true})});
     const result=await response.json().catch(()=>({}));
     if(!response.ok)throw new Error(authError(response.status,result.message));
     location.assign(next);
   }catch(e){setError(e instanceof Error?e.message:"We couldn’t sign you in.");setBusy(false);}
 }
 return <div className="auth-wrap panel stack">
 <div className="segmented" role="tablist" aria-label="Account">{[[false,"Sign in"],[true,"Create account"]].map(([value,label])=><button key={String(value)} type="button" role="tab" aria-selected={register===value} aria-pressed={register===value} onClick={()=>{setRegister(value as boolean);setError("");}}>{label as string}</button>)}</div>
 <div><h1>{register?"Create your account":"Welcome back"}</h1><p className="muted">{register?"It’s free and takes less than a minute.":"Sign in to manage your saved properties, enquiries and listings."}</p></div>
 <form className="stack" method="post" onSubmit={submit}>
 {register&&<label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={100}/></label>}
 <label>Email<input name="email" autoComplete="email" type="email" required/></label>
 <label>Password<span className="password-field"><input name="password" type={show?"text":"password"} autoComplete={register?"new-password":"current-password"} required minLength={10} maxLength={128}/><button type="button" className="text-link" onClick={()=>setShow(!show)} aria-label={show?"Hide password":"Show password"}>{show?"Hide":"Show"}</button></span>{register&&<small>At least 10 characters.</small>}</label>
 {error&&<p className="notice notice-error" role="alert">{error}</p>}
 <Button disabled={!ready||busy}>{busy?"Please wait…":register?"Create account":"Sign in"}</Button></form>
 <p className="muted small-print">By continuing you agree to the <a className="text-link" href="/terms">terms</a> and <a className="text-link" href="/privacy">privacy policy</a>.</p></div>;
}

export function ProfileForm({name,email,profile}:{name:string;email:string;profile:{phone:string|null;accountType:string}|null}){
 const [status,setStatus]=useState("");
 const [deleting,setDeleting]=useState(false);
 const [busy,setBusy]=useState(false);
 async function save(event:React.FormEvent<HTMLFormElement>){
   event.preventDefault();
   const data=Object.fromEntries(new FormData(event.currentTarget));
   setBusy(true);
   try{await api("profile","PATCH",{...data,phone:data.phone||null});setStatus("Profile updated.");}
   catch(e){setStatus((e as Error).message);}finally{setBusy(false);}
 }
 return <div className="panel stack profile-panel">
 <h2>Profile and settings</h2>
 <form className="stack" method="post" onSubmit={save}><label>Full name<input name="name" defaultValue={name} required minLength={2}/></label>
 <label>Email<input value={email} readOnly/></label><label>Mobile number<input type="tel" name="phone" defaultValue={profile?.phone||""}/></label>
 <label>Advertiser type<select name="accountType" defaultValue={profile?.accountType||"OWNER"}><option value="OWNER">Owner</option><option value="BROKER">Broker</option><option value="BUILDER">Builder</option></select></label><Button disabled={busy}>Save profile</Button></form>
 <div className="button-row"><Button variant="outline" disabled={busy} onClick={async()=>{try{const response=await fetch("/api/auth/sign-out",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});if(!response.ok)throw new Error("Could not sign out.");location.assign("/");}catch(e){setStatus((e as Error).message);}}}>Sign out</Button><Button variant="ghost" onClick={()=>setDeleting(!deleting)}>Delete account</Button></div>
 {deleting&&<form className="stack" method="post" onSubmit={async e=>{e.preventDefault();const password=new FormData(e.currentTarget).get("password");if(!confirm("Permanently delete your account and listings?")) return;setBusy(true);try{await api("profile","DELETE",{password});location.assign("/");}catch(e){setStatus((e as Error).message);setBusy(false);}}}><label>Confirm your password<input name="password" type="password" required autoComplete="current-password"/></label><Button disabled={busy}>Permanently delete account</Button></form>}
 {status&&<p className="notice" role="status">{status}</p>}</div>;
}
