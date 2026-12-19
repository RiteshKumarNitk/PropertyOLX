import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { infoKey, infoPage, infoPages } from "@/lib/legal";
import { shortDate } from "@/lib/presentation";

const links = [["about", "About"], ["contact", "Help and support"], ["privacy", "Privacy policy"], ["terms", "Terms and conditions"]] as const;

export async function generateMetadata({params}:{params:Promise<{info:string}>}){
 const key=infoKey((await params).info);
 return key&&key===(await params).info?{title:infoPages[key].title,description:infoPages[key].summary,alternates:{canonical:"/"+key}}:{};
}
export default async function Info({params}:{params:Promise<{info:string}>}){
 const raw=(await params).info, key=infoKey(raw);
 if(!key||key!==raw)notFound();
 const settings=Object.fromEntries((await db.appSetting.findMany()).map(s=>[s.key,s.value]));
 const page=infoPage(key,settings);
 return <div className="container page info-layout">
  <nav className="info-nav" aria-label="Help and policies">{links.map(([href,label])=><Link key={href} href={"/"+href} aria-current={href===key?"page":undefined}>{label}</Link>)}</nav>
  <article className="info-article">
   <header><h1>{page.title}</h1><p className="muted">{page.summary}</p><p className="small-print muted">Last updated {shortDate(new Date(page.updated))}</p></header>
   {page.sections.map(s=><section key={s.heading}><h2>{s.heading}</h2>{s.body.map((p,i)=><p key={i} className="prose-copy">{p}</p>)}</section>)}
   {key==="contact"&&<section className="panel stack"><h2>Contact the Nivara team</h2>{settings.support&&<p>{settings.support}</p>}{settings.email&&<a className="text-link" href={"mailto:"+settings.email}>{settings.email}</a>}{settings.phone&&<a className="text-link" href={"tel:"+settings.phone}>{settings.phone}</a>}{!settings.support&&!settings.email&&!settings.phone&&<p className="muted">For a particular property, open the listing and use Send enquiry or Report. <Link className="text-link" href="/explore">Browse listings</Link></p>}</section>}
  </article></div>;
}
