import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import "../lib/load-local-env";
import { db } from "../lib/db";
import { isLocalDatabase } from "./env-file.mjs";

const base=process.env.BETTER_AUTH_URL || "http://localhost:3000";
const stamp=Date.now()+"-"+randomBytes(3).toString("hex");
const password=randomBytes(24).toString("hex");
// Each run uses its own documentation-range client address so auth rate limits do not collide with other suites.
const clientIp="198.51.100."+(10+Math.floor(Math.random()*200));
let ownerId:string|undefined,buyerId:string|undefined;
async function request(path:string,method="GET",token?:string,data?:unknown,expected=200,origin?:string){
 const requestOrigin=origin??(path.startsWith("/api/auth/")&&method!=="GET"?new URL(base).origin:undefined);
 const response=await fetch(base+path,{method,headers:{"X-Forwarded-For":clientIp,
   ...(token?{Authorization:"Bearer "+token}:{}),...(data===undefined?{}:{"Content-Type":"application/json"}),...(requestOrigin?{Origin:requestOrigin}:{}),
 },body:data===undefined?undefined:JSON.stringify(data)});
 const content=response.headers.get("content-type")||"";
 const body=content.includes("application/json")?await response.json():await response.text();
 assert.equal(response.status,expected,method+" "+path+" → "+JSON.stringify(body).slice(0,350));
 return {body,token:response.headers.get("set-auth-token"),cookie:response.headers.get("set-cookie")};
}
const api=(path:string,method?:string,token?:string,data?:unknown,expected?:number,origin?:string)=>request("/api/v1/"+path,method,token,data,expected,origin);
async function register(role:string){
 const result=await request("/api/auth/sign-up/email","POST",undefined,{name:"QA "+role,email:role+"-"+stamp+"@example.test",password});
 assert.ok(result.token);
 assert.ok(result.cookie);
 return {id:result.body.user.id as string,token:result.token};
}
async function main(){
 assert.ok(process.env.RUN_NIVARA_SMOKE==="true"||process.env.NIVARA_ENV==="demo","Enable smoke tests only against a disposable development database");
 assert.ok(isLocalDatabase(process.env.DATABASE_URL)||process.env.ALLOW_REMOTE_SMOKE==="true","Refusing to write test records to a non-local database");
 const adminEmail=process.env.ADMIN_EMAIL, adminPassword=process.env.ADMIN_PASSWORD;
 assert.ok(adminEmail&&adminPassword,"Admin credentials required");
 const owner=await register("owner");ownerId=owner.id;
 const buyer=await register("buyer");buyerId=buyer.id;
 const admin=await request("/api/auth/sign-in/email","POST",undefined,{email:adminEmail,password:adminPassword});
 assert.ok(admin.token);
 const {token:staff}=admin;
 const {body:profile}=await api("profile","GET",owner.token);
 assert.equal(profile.data.id,owner.id);
 const cookie=await request("/api/auth/sign-in/email","POST",undefined,{email:"owner-"+stamp+"@example.test",password},200,base);
 const cookieHeader=cookie.cookie?.split(";")[0];
 assert.ok(cookieHeader);
 const webSession=await fetch(base+"/api/v1/profile",{headers:{Cookie:cookieHeader,"X-Forwarded-For":clientIp}});
 assert.equal(webSession.status,200);
 await api("admin/dashboard","GET",buyer.token,undefined,403);
 await api("profile","GET",undefined,undefined,401);
 await api("profile","PATCH",owner.token,{name:"Blocked",phone:null,accountType:"OWNER"},403,"https://example.test");
 await api("profile","PATCH",owner.token,{name:"QA Owner",phone:"9876512345",accountType:"OWNER"});
 const {body:master}=await api("masters");
 const category=master.data.categories.find((x:{name:string})=>x.name==="Residential Plot");
 const locality=master.data.localities.find((x:{name:string})=>x.name==="Jagatpura");
 assert.ok(category&&locality);
 const {body:draft}=await api("listings","POST",owner.token,{purpose:"BUY",imageUrls:[],amenityIds:[]},201);
 const id=draft.data.id;
 let slug=draft.data.slug;
 assert.equal(draft.data.status,"DRAFT");
 await api("properties/"+slug,"GET",undefined,undefined,404);
 await api("listings/"+id,"PATCH",buyer.token,{title:"Wrong owner"},404);
 await api("listings/"+id,"PATCH",owner.token,{submit:true},422);
 const photo="/photos/plot.jpg";
 // Fixture represents an image already stored by the verified uploader. Cloudinary transport is tested separately.
 const url=base+photo+"?fixture="+stamp;
 await db.upload.create({data:{url,publicId:"qa-"+stamp,userId:owner.id}});
 const body={title:"QA Garden Plot "+stamp,categoryId:category.id,localityId:locality.id,areaUnitId:"sqft",listedBy:"OWNER",address:"Development-only test address",pin:"302017",area:1300,price:4200000,
  construction:"READY",description:"Synthetic listing for automated integration checks.",contactName:"QA Owner",phone:"9876512345",whatsapp:"9876512345",imageUrls:[url],submit:true};
 await api("listings/"+id,"PATCH",owner.token,{...body,imageUrls:[base+"/photos/hero.jpg"]},422);
 const submitted=await api("listings/"+id,"PATCH",owner.token,body);
 slug=submitted.body.data.slug;
 assert.match(slug,/^qa-garden-plot-/);
 assert.equal(submitted.body.data.status,"PENDING");
 await api("properties/"+slug,"GET",undefined,undefined,404);
 await api("listings/"+id+"/status","PATCH",owner.token,{status:"APPROVED"},409);
 const rejection=await api("listings/"+id+"/status","PATCH",staff,{status:"REJECTED",reason:"Confirm dimensions"});
 assert.equal(rejection.body.data.status,"REJECTED");
 await api("listings/"+id,"PATCH",owner.token,{submit:true});

 // Saved searches: a buyer saves matching filters before approval and is alerted once it goes live.
 const searchQuery="purpose=BUY&locality=Jagatpura&minPrice=4000000&maxPrice=4500000&page=3&sort=priceAsc";
 const {body:savedSearch}=await api("saved-searches","POST",buyer.token,{query:searchQuery},201);
 assert.equal(savedSearch.data.query,"locality=Jagatpura&purpose=BUY&minPrice=4000000&maxPrice=4500000");
 assert.match(savedSearch.data.name,/For sale · Jagatpura/);
 assert.equal((await api("saved-searches","POST",buyer.token,{query:searchQuery})).body.data.id,savedSearch.data.id,"Saving the same filters twice returns the existing search");
 const {body:ownSearch}=await api("saved-searches","POST",owner.token,{query:"locality=Jagatpura"},201);
 await api("saved-searches","POST",buyer.token,{query:"bhk=abc"},422);
 await api("saved-searches/"+savedSearch.data.id,"PATCH",owner.token,{alerts:false},404);
 await api("saved-searches/"+savedSearch.data.id,"DELETE",owner.token);
 assert.equal((await api("saved-searches","GET",buyer.token)).body.data.length,1,"Another user cannot delete a saved search");
 await api("saved-searches","GET",undefined,undefined,401);

 await api("listings/"+id+"/status","PATCH",staff,{status:"APPROVED"});
 const alerts=await db.notification.findMany({where:{userId:buyer.id,title:"New match for your saved search"}});
 assert.equal(alerts.length,1,"The buyer is alerted about the new matching listing");
 assert.equal(await db.notification.count({where:{userId:owner.id,title:"New match for your saved search"}}),0,"Owners are not alerted about their own listing");
 assert.ok((await db.savedSearch.findUniqueOrThrow({where:{id:savedSearch.data.id}})).lastAlertAt);
 await api("saved-searches/"+ownSearch.data.id,"DELETE",owner.token);

 // Views are counted (guests included) and owners see their listing statistics.
 const before=(await db.property.findUniqueOrThrow({where:{id},select:{viewCount:true,updatedAt:true}}));
 await api("properties/"+slug);
 const after=(await db.property.findUniqueOrThrow({where:{id},select:{viewCount:true,updatedAt:true}}));
 assert.equal(after.viewCount,before.viewCount+1);
 assert.equal(after.updatedAt.getTime(),before.updatedAt.getTime(),"Counting a view does not change updatedAt");
 const mine=(await api("listings","GET",owner.token)).body.data.find((l:{id:string})=>l.id===id);
 assert.equal(mine.viewCount,after.viewCount);
 assert.deepEqual(Object.keys(mine._count).sort(),["contacts","enquiries","favourites"]);
 const found=await api("properties?city=Jaipur&locality=Jagatpura&minPrice=4200000&maxPrice=4200000&minArea=1300&sort=areaAsc&q="+encodeURIComponent(stamp));
 assert.equal(found.body.data.total,1);
 const detail=await api("properties/"+slug);
 assert.ok(!("phone" in detail.body.data));
 assert.ok(!("whatsapp" in detail.body.data));
 await api("favourites/"+id,"PUT",buyer.token);
 await api("favourites/"+id,"PUT",buyer.token);
 assert.equal((await api("favourites","GET",buyer.token)).body.data.length,1);
 await api("properties/"+id+"/view","POST",buyer.token);
 assert.equal((await api("views","GET",buyer.token)).body.data[0].id,id);
 const contact=await api("properties/"+id+"/contact","POST",buyer.token,{channel:"WHATSAPP"});
 assert.equal(contact.body.data.href,"https://wa.me/919876512345");
 assert.equal(await db.contactEvent.count({where:{propertyId:id,actorId:buyer.id}}),1);
 const payload={name:"QA Buyer",phone:"9812345678",message:"When can I see this plot?"};
 const lead=await api("properties/"+id+"/enquiries","POST",buyer.token,payload,201);
 await api("properties/"+id+"/enquiries","POST",buyer.token,{...payload,phone:"+919812345678"},409);
 assert.equal((await api("enquiries","GET",buyer.token)).body.data.length,0);
 await api("enquiries/"+lead.body.data.id,"PATCH",buyer.token,{status:"CONTACTED"},404);
 await api("enquiries/"+lead.body.data.id,"PATCH",owner.token,{status:"CONTACTED"});
 assert.match((await api("enquiries/export?property="+id,"GET",staff)).body,/CONTACTED/);
 const notices=await api("notifications","GET",owner.token);
 assert.ok(notices.body.data.some((n:{title:string})=>n.title==="New property enquiry"));
 await api("properties/"+id+"/report","POST",buyer.token,{reason:"Development test report"},201);
 const reports=await api("admin/reports","GET",staff);
 const report=reports.body.data.find((r:{propertyId:string})=>r.propertyId===id);
 await api("admin/reports/"+report.id,"PATCH",staff,{resolved:true});
 const summary=await api("admin/dashboard","GET",staff);
 assert.ok(summary.body.data.active>=1);
 const amenity=await api("admin/masters/amenities","POST",staff,{name:"QA "+stamp});
 await api("admin/masters/amenities/"+amenity.body.data.id,"PATCH",staff,{name:"QA edited "+stamp});
 await api("admin/masters/amenities/"+amenity.body.data.id,"DELETE",staff);
 await api("listings/"+id,"PATCH",owner.token,{title:"QA revised property "+stamp});
 await api("properties/"+slug,"GET",undefined,undefined,404);
 await api("listings/"+id+"/status","PATCH",staff,{status:"APPROVED"});
 await api("listings/"+id+"/status","PATCH",owner.token,{status:"UNPUBLISHED"});
 await api("properties/"+slug,"GET",undefined,undefined,404);
 await api("listings/"+id+"/status","PATCH",owner.token,{status:"APPROVED"});
 await api("listings/"+id+"/status","PATCH",staff,{status:"UNPUBLISHED"});
 await api("listings/"+id+"/status","PATCH",owner.token,{status:"APPROVED"},403);
 await api("listings/"+id+"/status","PATCH",staff,{status:"APPROVED"});
 await api("listings/"+id+"/status","PATCH",owner.token,{status:"SOLD"});
 await api("properties/"+slug,"GET",undefined,undefined,404);
 await api("admin/users/"+buyer.id,"PATCH",staff,{suspended:true});
 await api("profile","GET",buyer.token,undefined,401);
 await api("admin/users/"+buyer.id,"PATCH",staff,{suspended:false});
 const fresh=await request("/api/auth/sign-in/email","POST",undefined,{email:"buyer-"+stamp+"@example.test",password});
 assert.ok(fresh.token);
 // Optional sign-in features and the shared help pages.
 const {body:config}=await api("config");
 assert.equal(config.data.passwordReset,true);
 assert.equal((await api("info/support")).body.data.title,"Help and support");
 assert.ok((await api("info/privacy")).body.data.sections.length>=5);
 await api("info/unknown","GET",undefined,undefined,404);
 assert.equal((await api("profile","GET",fresh.token)).body.data.hasPassword,true);

 // Password reset: the emailed token sets a new password, signs out other sessions and is single-use.
 const buyerEmail="buyer-"+stamp+"@example.test", newPassword=randomBytes(20).toString("hex");
 const resetStarted=new Date();
 await request("/api/auth/request-password-reset","POST",undefined,{email:buyerEmail,redirectTo:base+"/reset-password"});
 await request("/api/auth/request-password-reset","POST",undefined,{email:"nobody-"+stamp+"@example.test",redirectTo:base+"/reset-password"});
 const issued=await db.verification.findFirst({where:{identifier:{startsWith:"reset-password:"},value:buyer.id,createdAt:{gte:resetStarted}},orderBy:{createdAt:"desc"}});
 assert.ok(issued,"A reset token was issued for the existing account");
 const resetToken=issued.identifier.slice("reset-password:".length);
 await request("/api/auth/reset-password","POST",undefined,{newPassword,token:"not-a-real-token"},400);
 await request("/api/auth/reset-password","POST",undefined,{newPassword,token:resetToken});
 await request("/api/auth/reset-password","POST",undefined,{newPassword,token:resetToken},400);
 await api("profile","GET",fresh.token,undefined,401);
 await request("/api/auth/sign-in/email","POST",undefined,{email:buyerEmail,password},401);
 const renewed=await request("/api/auth/sign-in/email","POST",undefined,{email:buyerEmail,password:newPassword});
 assert.ok(renewed.token);
 fresh.token=renewed.token;

 await api("profile","DELETE",fresh.token,{},422);
 await api("profile","DELETE",fresh.token,{confirm:"DELETE"},422);
 await api("profile","DELETE",fresh.token,{password:"invalid-password"},403);
 await api("profile","DELETE",fresh.token,{password:newPassword});
 await api("profile","GET",fresh.token,undefined,401);
 assert.equal(await db.contactEvent.count({where:{actorId:buyer.id}}),0);
 await api("listings/"+id,"DELETE",owner.token);
 assert.equal((await api("listings","GET",owner.token)).body.data.length,0);
 console.log("Passed marketplace API smoke workflow.");
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{
 await db.user.deleteMany({where:{id:{in:[ownerId,buyerId].filter((id):id is string=>!!id)}}}).catch(()=>null);
 await db.$disconnect();
});
