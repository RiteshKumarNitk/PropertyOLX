import { pageUser } from "@/lib/page-auth";
import { db } from "@/lib/db";
import { masters } from "@/lib/admin";
import { ownerInclude } from "@/lib/listing";
import { ListingWizard } from "@/components/listing-wizard";
export const metadata={title:"Post a property",robots:{index:false}};
export default async function Post({searchParams}:{searchParams:Promise<{id?:string}>}){
 const {id}=await searchParams;
 const user=await pageUser(id?"/post?id="+encodeURIComponent(id):"/post");
 const [master,existing]=await Promise.all([masters(),id?db.property.findFirst({where:{id,deletedAt:null,...(user.role==="ADMIN"?{}:{ownerId:user.id})},include:ownerInclude}):null]);
 return <div className="container page"><div className="form-wrap"><h1>{existing?"Edit property":"Post a property"}</h1><p className="page-intro">Save a draft at any step. Submitted listings are reviewed before publication.</p>
 {id&&!existing?<div className="notice">Listing unavailable.</div>:<ListingWizard master={JSON.parse(JSON.stringify(master))} existing={JSON.parse(JSON.stringify(existing))} contact={{name:user.name,email:user.email}}/>}</div></div>;
}
