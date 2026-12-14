import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
const pages={
 about:{title:"About Nivara",body:"Nivara is a marketplace for residential and commercial property. Search by locality and budget, compare listings and contact advertisers directly. Owners, brokers and builders can submit listings for review from the same account."},
 contact:{title:"Contact and support",body:"For a particular property, use the enquiry or report options on its listing page. For help using Nivara, see the marketplace support details below."},
 privacy:{title:"Privacy policy",body:"Nivara uses account information to provide sign-in, saved listings and enquiry features. We share enquiry details with the listing advertiser. Direct contact access is recorded when a signed-in user requests it. You can delete your account from your profile."},
 terms:{title:"Terms and conditions",body:"Advertisers are responsible for the accuracy of their listing and their authority to advertise it. Review the property and independently verify the details before entering an agreement. Nivara may remove listings that violate platform rules."},
};
export async function generateMetadata({params}:{params:Promise<{info:string}>}){
 const key=(await params).info as keyof typeof pages;
 return Object.hasOwn(pages,key)?{title:pages[key].title,alternates:{canonical:"/"+key}}:{};
}
export default async function Info({params}:{params:Promise<{info:string}>}){
 const key=(await params).info as keyof typeof pages;
 if(!Object.hasOwn(pages,key))notFound();
 const settings=Object.fromEntries((await db.appSetting.findMany()).map(s=>[s.key,s.value]));
 return <article className="container page"><div className="form-wrap stack"><h1>{pages[key].title}</h1><p className="prose-copy">{settings[key]||pages[key].body}</p>
 {key==="contact"&&<div className="panel stack">{settings.support&&<p>{settings.support}</p>}{settings.email&&<a className="text-link" href={"mailto:"+settings.email}>{settings.email}</a>}{settings.phone&&<a className="text-link" href={"tel:"+settings.phone}>{settings.phone}</a>}{!settings.support&&!settings.email&&!settings.phone&&<Link className="text-link" href="/explore">Find a listing to contact its advertiser</Link>}</div>}</div></article>;
}
