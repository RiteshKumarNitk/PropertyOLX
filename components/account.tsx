"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Button } from "./ui/button";

const authError=(status:number,message?:string)=>status===429?"Too many attempts. Please wait a minute and try again.":
 message&&/invalid email or password/i.test(message)?"That email and password don’t match. Check them and try again.":
 message&&/already exists/i.test(message)?"An account with this email already exists. Sign in instead.":message||"We couldn’t sign you in. Please try again.";

function GoogleMark(){return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>;}

export function AuthForm({initialRegister,next,google,passwordReset,initialError}:{initialRegister:boolean;next:string;google:boolean;passwordReset:boolean;initialError?:string}){
 const [register,setRegister]=useState(initialRegister);
 const [error,setError]=useState(initialError||"");
 const [busy,setBusy]=useState(false);
 const [ready,setReady]=useState(false);
 const [show,setShow]=useState(false);
 useEffect(()=>setReady(true),[]);
 async function withGoogle(){
   setBusy(true);setError("");
   try{
     const response=await fetch("/api/auth/sign-in/social",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({provider:"google",callbackURL:next,errorCallbackURL:"/login?error=google"})});
     const result=await response.json().catch(()=>({}));
     if(!response.ok||!result.url)throw new Error(authError(response.status,result.message));
     location.assign(result.url);
   }catch(e){setError(e instanceof Error?e.message:"We couldn’t start Google sign-in.");setBusy(false);}
 }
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
 {google&&<><button type="button" className="btn-google" disabled={!ready||busy} onClick={withGoogle}><GoogleMark/>Continue with Google</button><p className="auth-divider">or use your email</p></>}
 <form className="stack" method="post" onSubmit={submit}>
 {register&&<label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={100}/></label>}
 <label>Email<input name="email" autoComplete="email" type="email" required/></label>
 <label>Password<span className="password-field"><input name="password" type={show?"text":"password"} autoComplete={register?"new-password":"current-password"} required minLength={10} maxLength={128}/><button type="button" className="text-link" onClick={()=>setShow(!show)} aria-label={show?"Hide password":"Show password"}>{show?"Hide":"Show"}</button></span>{register&&<small>At least 10 characters.</small>}</label>
 {error&&<p className="notice notice-error" role="alert">{error}</p>}
 <Button disabled={!ready||busy}>{busy?"Please wait…":register?"Create account":"Sign in"}</Button></form>
 <div className="auth-links">{!register&&passwordReset?<a className="text-link" href="/forgot-password">Forgot password?</a>:<span/>}<a className="text-link" href="/explore">Browse without signing in</a></div>
 <p className="muted small-print">By continuing you agree to the <a className="text-link" href="/terms">terms</a> and <a className="text-link" href="/privacy">privacy policy</a>.</p></div>;
}

export function ProfileForm({name,email,profile,hasPassword}:{name:string;email:string;profile:{phone:string|null;accountType:string}|null;hasPassword:boolean}){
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
 {deleting&&<form className="stack" method="post" onSubmit={async e=>{e.preventDefault();const value=String(new FormData(e.currentTarget).get("confirmation")||"");if(!confirm("Permanently delete your account and listings?")) return;setBusy(true);try{await api("profile","DELETE",hasPassword?{password:value}:{confirm:value});location.assign("/");}catch(e){setStatus((e as Error).message);setBusy(false);}}}>{hasPassword?<label>Confirm your password<input name="confirmation" type="password" required autoComplete="current-password"/></label>:<label>Type DELETE to confirm<input name="confirmation" required pattern="DELETE" autoComplete="off"/></label>}<Button disabled={busy}>Permanently delete account</Button></form>}
 {status&&<p className="notice" role="status">{status}</p>}</div>;
}

export function ForgotPasswordForm(){
 const [sent,setSent]=useState(false);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 async function submit(event:React.FormEvent<HTMLFormElement>){
   event.preventDefault();setBusy(true);setError("");
   try{
     const email=String(new FormData(event.currentTarget).get("email")||"").trim();
     const response=await fetch("/api/auth/request-password-reset",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,redirectTo:location.origin+"/reset-password"})});
     if(!response.ok){const result=await response.json().catch(()=>({}));throw new Error(response.status===429?"Too many requests. Please wait a minute and try again.":result.message||"We couldn’t send the email. Please try again.");}
     setSent(true);
   }catch(e){setError(e instanceof Error?e.message:"We couldn’t send the email.");}finally{setBusy(false);}
 }
 if(sent)return <div className="auth-wrap panel stack"><h1>Check your email</h1><p className="muted">If an account exists for that address, we’ve sent a link to reset your password. It expires in one hour. Check your spam folder if it doesn’t arrive in a few minutes.</p><a className="text-link" href="/login">Back to sign in</a></div>;
 return <div className="auth-wrap panel stack"><div><h1>Forgot your password?</h1><p className="muted">Enter the email you use for Nivara and we’ll send you a link to choose a new password.</p></div>
 <form className="stack" method="post" onSubmit={submit}><label>Email<input name="email" type="email" autoComplete="email" required/></label>{error&&<p className="notice notice-error" role="alert">{error}</p>}<Button disabled={busy}>{busy?"Sending…":"Send reset link"}</Button></form>
 <a className="text-link" href="/login">Back to sign in</a></div>;
}

export function ResetPasswordForm({token,invalid}:{token?:string;invalid:boolean}){
 const [done,setDone]=useState(false);
 const [error,setError]=useState(invalid||!token?"This reset link is invalid or has expired. Request a new one.":"");
 const [busy,setBusy]=useState(false);
 async function submit(event:React.FormEvent<HTMLFormElement>){
   event.preventDefault();
   const data=new FormData(event.currentTarget), password=String(data.get("password")||"");
   if(password!==data.get("confirm")){setError("The two passwords don’t match.");return;}
   setBusy(true);setError("");
   try{
     const response=await fetch("/api/auth/reset-password",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({newPassword:password,token})});
     const result=await response.json().catch(()=>({}));
     if(!response.ok)throw new Error(/token/i.test(result.message||"")?"This reset link is invalid or has expired. Request a new one.":result.message||"We couldn’t update your password.");
     setDone(true);
   }catch(e){setError(e instanceof Error?e.message:"We couldn’t update your password.");}finally{setBusy(false);}
 }
 if(done)return <div className="auth-wrap panel stack"><h1>Password updated</h1><p className="muted">You can now sign in with your new password. For your security we signed you out on other devices.</p><a className="btn btn-primary" href="/login">Sign in</a></div>;
 return <div className="auth-wrap panel stack"><div><h1>Choose a new password</h1><p className="muted">Use at least 10 characters.</p></div>
 {token&&!invalid&&<form className="stack" method="post" onSubmit={submit}><label>New password<input name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128}/></label><label>Confirm new password<input name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128}/></label>{error&&<p className="notice notice-error" role="alert">{error}</p>}<Button disabled={busy}>{busy?"Saving…":"Save new password"}</Button></form>}
 {(!token||invalid)&&<><p className="notice notice-error" role="alert">{error}</p><a className="text-link" href="/forgot-password">Request a new link</a></>}</div>;
}
