import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Building2, Compass, Heart, House, MapPin, Plus, UserRound } from "lucide-react";
import { db } from "@/lib/db";
import { CompareTray } from "@/components/compare";
import "./globals.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL || "http://localhost:3000"),
  title: { default:"Nivara | Find your place", template:"%s | Nivara" },
  description:"Discover homes, rentals and commercial properties in Jaipur. Search or list your property with Nivara.",
};
function Brand({name,logo}:{name?:string;logo?:string}){return <Link className="brand" href="/" aria-label={(name||"Nivara")+" home"}>{logo?<img className="brand-logo" src={logo} alt=""/>:<span><Building2 size={22}/></span>}{name||"nivara"}{!name&&<span className="brand-dot">.</span>}</Link>;}
export default async function Layout({children}:{children:React.ReactNode}){
  const settings=Object.fromEntries((await db.appSetting.findMany({where:{key:{in:["name","logo","instagram","facebook"]}}})).map(row=>[row.key,row.value]));
  return <html lang="en-IN"><body>
    <header className="site-header"><div className="container header-inner"><Brand name={settings.name} logo={settings.logo}/><Link className="header-city" href="/explore"><MapPin size={15}/> Explore cities</Link>
      <nav aria-label="Primary"><Link href="/explore?purpose=BUY">Buy</Link><Link href="/explore?purpose=RENT">Rent</Link><Link href="/explore">Explore</Link></nav>
      <div className="header-actions"><Link className="icon-link" href="/dashboard?tab=notifications" aria-label="Notifications"><Bell size={20}/></Link><Link className="icon-link" href="/dashboard" aria-label="Profile"><UserRound size={20}/></Link><Link href="/post" className="btn btn-primary"><Plus size={16}/> Post property</Link></div></div></header>
    <main>{children}</main>
    <CompareTray />
    <footer className="site-footer"><div className="container footer-inner"><Brand name={settings.name} logo={settings.logo}/><nav><Link href="/about">About</Link><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link>{settings.instagram&&<a href={settings.instagram}>Instagram</a>}{settings.facebook&&<a href={settings.facebook}>Facebook</a>}</nav><span>© {new Date().getUTCFullYear()} {settings.name||"Nivara"}</span></div></footer>
    <nav className="bottom-nav" aria-label="Mobile navigation"><Link href="/"><House/>Home</Link><Link href="/explore"><Compass/>Explore</Link><Link className="nav-post" href="/post"><Plus/>Post property</Link><Link href="/saved"><Heart/>Saved</Link><Link href="/dashboard"><UserRound/>Profile</Link></nav>
  </body></html>;
}
