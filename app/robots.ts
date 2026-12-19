import type {MetadataRoute} from "next";
export default function robots():MetadataRoute.Robots{
 const base=process.env.BETTER_AUTH_URL||"http://localhost:3000";
 // A local or hosted demo must never be crawled.
 if (process.env.NIVARA_ENV==="demo") return {rules:{userAgent:"*",disallow:"/"}};
 return {rules:{userAgent:"*",allow:"/",disallow:["/admin","/dashboard","/saved","/post","/compare","/login","/forgot-password","/reset-password","/api"]},sitemap:new URL("/sitemap.xml",base).href};
}
