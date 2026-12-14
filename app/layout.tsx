import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { headers, cookies } from "next/headers";
import { Bell, Building2, MapPin, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { CompareTray } from "@/components/compare";
import { BottomNav, PrimaryNav } from "@/components/site-nav";
import "./globals.css";

export const dynamic = "force-dynamic";
const site = process.env.BETTER_AUTH_URL || "http://localhost:3000";
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default:"Nivara | Property for sale and rent in Jaipur", template:"%s | Nivara" },
  description:"Search flats, houses, villas, plots and commercial property for sale or rent in Jaipur. Compare listings, contact advertisers and post your property for free on Nivara.",
  openGraph: { type:"website", siteName:"Nivara", locale:"en_IN", images:[{ url:"/photos/hero.jpg", width:1700, height:1128, alt:"Nivara property marketplace" }] },
  twitter: { card:"summary_large_image" },
  // Local and preview environments must never be indexed.
  robots: process.env.NIVARA_ENV === "demo" ? { index:false, follow:false } : undefined,
};
export const viewport: Viewport = { themeColor: "#153d60", width: "device-width", initialScale: 1 };

function Brand({name,logo}:{name?:string;logo?:string}){return <Link className="brand" href="/" aria-label={(name||"Nivara")+" home"}>{logo?<img className="brand-logo" src={logo} alt=""/>:<span><Building2 size={19}/></span>}{name||"nivara"}{!name&&<span className="brand-dot">.</span>}</Link>;}

async function Account(){
  const jar=await cookies();
  const user=jar.getAll().some(c=>c.name.includes("session_token"))?await currentUser(await headers()):null;
  if(!user)return <><Link className="header-signin" href="/login">Sign in</Link></>;
  const unread=await db.notification.count({where:{userId:user.id,read:false}});
  return <>
    <Link className="icon-link" href="/dashboard?tab=notifications" aria-label={unread?unread+" unread notifications":"Notifications"}><Bell size={19}/>{unread>0&&<span className="dot">{unread>9?"9+":unread}</span>}</Link>
    <Link className="avatar" href={user.role==="ADMIN"?"/admin":"/dashboard"} title={user.name}>{user.name.trim().charAt(0).toUpperCase()}</Link>
  </>;
}

export default async function Layout({children}:{children:React.ReactNode}){
  const settings=Object.fromEntries((await db.appSetting.findMany({where:{key:{in:["name","logo","instagram","facebook"]}}})).map(row=>[row.key,row.value]));
  return <html lang="en-IN"><body>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header"><div className="container header-inner"><Brand name={settings.name} logo={settings.logo}/><Link className="header-city" href="/explore?city=Jaipur"><MapPin size={14}/> Jaipur</Link>
      <Suspense fallback={<nav className="primary-nav"/>}><PrimaryNav/></Suspense>
      <div className="header-actions"><Account/><Link href="/post" className="btn btn-primary btn-sm header-post"><Plus size={15}/> Post property <span className="free-tag">Free</span></Link></div></div></header>
    <main id="main">{children}</main>
    <CompareTray />
    <footer className="site-footer"><div className="container footer-grid">
      <div><Brand name={settings.name} logo={settings.logo}/><p>Homes, rentals and commercial space in Jaipur.</p></div>
      <nav aria-label="Properties"><strong>Properties</strong><Link href="/explore?purpose=BUY">For sale</Link><Link href="/explore?purpose=RENT">For rent</Link><Link href="/explore?segment=COMMERCIAL">Commercial</Link><Link href="/post">Post property</Link></nav>
      <nav aria-label="Popular localities"><strong>Localities</strong>{["Jagatpura","Mansarovar","Vaishali Nagar","Malviya Nagar"].map(l=><Link key={l} href={"/explore?city=Jaipur&locality="+encodeURIComponent(l)}>{l}</Link>)}</nav>
      <nav aria-label="Company"><strong>Nivara</strong><Link href="/about">About</Link><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link>{settings.instagram&&<a href={settings.instagram} rel="noopener noreferrer">Instagram</a>}{settings.facebook&&<a href={settings.facebook} rel="noopener noreferrer">Facebook</a>}</nav>
    </div><div className="container footer-base">© {new Date().getUTCFullYear()} {settings.name||"Nivara"}. Listings are published by advertisers; verify details before you transact.</div></footer>
    <Suspense><BottomNav/></Suspense>
  </body></html>;
}
