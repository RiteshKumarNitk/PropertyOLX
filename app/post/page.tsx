import Link from "next/link";
import { pageUser } from "@/lib/page-auth";
import { db } from "@/lib/db";
import { masters } from "@/lib/admin";
import { ownerInclude } from "@/lib/listing";
import { ListingWizard } from "@/components/listing-wizard";
export const metadata={title:"Post a property",robots:{index:false}};
export default async function Post({searchParams}:{searchParams:Promise<{id?:string}>}){
 const {id}=await searchParams;
 const user=await pageUser(id?"/post?id="+encodeURIComponent(id):"/post");
 const [master,existing,profile]=await Promise.all([masters(),id?db.property.findFirst({where:{id,deletedAt:null,...(user.role==="ADMIN"?{}:{ownerId:user.id})},include:ownerInclude}):null,db.userProfile.findUnique({where:{userId:user.id},select:{phone:true}})]);
 const phone=profile?.phone&&profile.phone!=="0000000000"?profile.phone:null;
 return <div className="container page"><div className="form-wrap wizard-wrap"><div className="page-head"><div><h1>{existing?(existing.status==="DRAFT"?"Continue your draft":"Edit property"):"Post your property"}</h1><p className="muted">Free to list. Save a draft at any step and every listing is reviewed before it goes live.</p></div>{existing&&<Link className="btn btn-ghost btn-sm" href="/dashboard?tab=listings">Back to my properties</Link>}</div>
 {id&&!existing?<div className="notice">Listing unavailable.</div>:<ListingWizard master={JSON.parse(JSON.stringify(master))} existing={JSON.parse(JSON.stringify(existing))} contact={{name:user.name,email:user.email,phone}}/>}</div></div>;
}
