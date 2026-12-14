"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Button } from "./ui/button";

export function AuthForm({initialRegister,next}:{initialRegister:boolean;next:string}){
 const [register,setRegister]=useState(initialRegister);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [ready,setReady]=useState(false);
 useEffect(()=>setReady(true),[]);
 async function submit(event:React.FormEvent<HTMLFormElement>){
   event.preventDefault();setBusy(true);setError("");
   try{
     const data=Object.fromEntries(new FormData(event.currentTarget));
     const response=await fetch("/api/auth/"+(register?"sign-up":"sign-in")+"/email",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
     const result=await response.json();
     if(!response.ok)throw new Error(result.message||"Unable to sign in.");
     location.assign(next);
   }catch(e){setError(e instanceof Error?e.message:"Unable to sign in.");}
   finally{setBusy(false);}
 }
 return <div className="auth-wrap panel stack"><h1>{register?"Create your account":"Welcome back"}</h1><p className="muted">{register?"Save properties, contact advertisers and post your own listings.":"Sign in to manage your Nivara account."}</p>
 <form className="stack" method="post" onSubmit={submit}>
 {register&&<label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={100}/></label>}
 <label>Email<input name="email" autoComplete="email" type="email" required/></label>
 <label>Password<input name="password" type="password" autoComplete={register?"new-password":"current-password"} required minLength={10} maxLength={128}/></label>
 <Button disabled={!ready||busy}>{register?"Create account":"Sign in"}</Button></form>
 {error&&<p className="notice" role="alert">{error}</p>}
 <Button variant="ghost" onClick={()=>{setRegister(!register);setError("");}}>{register?"Already registered? Sign in":"New to Nivara? Create an account"}</Button></div>;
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
 return <div className="panel stack">
 <h2>Profile and settings</h2>
 <form className="stack" method="post" onSubmit={save}><label>Full name<input name="name" defaultValue={name} required minLength={2}/></label>
 <label>Email<input value={email} readOnly/></label><label>Mobile number<input type="tel" name="phone" defaultValue={profile?.phone||""}/></label>
 <label>Advertiser type<select name="accountType" defaultValue={profile?.accountType||"OWNER"}><option value="OWNER">Owner</option><option value="BROKER">Broker</option><option value="BUILDER">Builder</option></select></label><Button disabled={busy}>Save profile</Button></form>
 <div className="button-row"><Button variant="outline" disabled={busy} onClick={async()=>{try{const response=await fetch("/api/auth/sign-out",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});if(!response.ok)throw new Error("Could not sign out.");location.assign("/");}catch(e){setStatus((e as Error).message);}}}>Sign out</Button><Button variant="ghost" onClick={()=>setDeleting(!deleting)}>Delete account</Button></div>
 {deleting&&<form className="stack" method="post" onSubmit={async e=>{e.preventDefault();const password=new FormData(e.currentTarget).get("password");if(!confirm("Permanently delete your account and listings?")) return;setBusy(true);try{await api("profile","DELETE",{password});location.assign("/");}catch(e){setStatus((e as Error).message);setBusy(false);}}}><label>Confirm your password<input name="password" type="password" required autoComplete="current-password"/></label><Button disabled={busy}>Permanently delete account</Button></form>}
 {status&&<p className="notice" role="status">{status}</p>}</div>;
}
