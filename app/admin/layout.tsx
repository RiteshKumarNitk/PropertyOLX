import Link from "next/link";
import { pageUser } from "@/lib/page-auth";
export const metadata={title:{default:"Administration",template:"%s | Nivara Admin"},robots:{index:false,follow:false}};
export default async function AdminLayout({children}:{children:React.ReactNode}){
 await pageUser("/admin",true);
 return <div className="container page"><h1>Administration</h1><p className="page-intro">Manage the Nivara marketplace.</p>
 <nav className="tabs" aria-label="Administration">{Object.entries({dashboard:"Dashboard",properties:"Properties",users:"Users",masters:"Master data",banners:"Banners",enquiries:"Enquiries",reports:"Reports",settings:"Settings"}).map(([key,name])=><Link key={key} href={key==="dashboard"?"/admin":"/admin/"+key}>{name}</Link>)}</nav>{children}</div>;
}
