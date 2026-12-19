import { CheckCircle2 } from "lucide-react";
import { AuthForm } from "@/components/account";
import { authFeatures } from "@/lib/features";
export const metadata={title:"Sign in",robots:{index:false}};
export default async function Login({searchParams}:{searchParams:Promise<{next?:string;mode?:string;error?:string}>}){
 const {next,mode,error}=await searchParams;
 const features=authFeatures();
 return <div className="container page auth-page">
  <section className="auth-aside" aria-label="Why create an account"><h2>One account for buying, renting and selling</h2>
   <ul>{["Save properties and build a comparison shortlist","Send enquiries and track them in one place","Post your property free and follow its review","Get notified when advertisers respond"].map(t=><li key={t}><CheckCircle2 size={17}/>{t}</li>)}</ul></section>
  <AuthForm google={Boolean(features.googleClientId)} passwordReset={features.passwordReset} initialError={error?"Google sign-in didn’t complete. Please try again or use your email.":undefined} initialRegister={mode==="register"} next={next&&/^\/(?![\/\\])/.test(next)?next:"/dashboard"}/></div>;
}
