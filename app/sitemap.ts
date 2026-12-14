import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { publicWhere } from "@/lib/properties";
export const dynamic="force-dynamic";
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const base=process.env.BETTER_AUTH_URL||"http://localhost:3000";
 // The demo environment is not indexed at all, and demo listings (noindex) never belong in a sitemap.
 if (process.env.NIVARA_ENV==="demo") return [];
 const records=await db.property.findMany({where:{...publicWhere,demo:false},select:{slug:true,updatedAt:true}});
 return ["/","/explore","/about","/contact","/privacy","/terms"].map(path=>({url:new URL(path,base).href})).concat(records.map(r=>({url:new URL("/property/"+r.slug,base).href,lastModified:r.updatedAt})));
}
