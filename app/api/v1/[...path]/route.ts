import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkOrigin, csvCell, fail, HttpError, json, limit, ok } from "@/lib/http";
import { cardSelect, publicDetail, publicWhere, search } from "@/lib/properties";
import { changeListing, listingBody, ownerInclude, phone, saveListing, transitionInput } from "@/lib/listing";
import { banner, changeMaster, masters, setting, stats } from "@/lib/admin";
import { localMediaDir, localMediaName, notify, uploadImage } from "@/lib/services";
import { Prisma, Status } from "@/generated/prisma/client";
import { authFeatures } from "@/lib/features";
import { infoKey, infoPage } from "@/lib/legal";
import { describeQuery, normaliseQuery, savedSearchBody, savedSearchLimit, savedSearchPatch } from "@/lib/saved-searches";

export const runtime = "nodejs";
const leadStatus = z.enum(["NEW","CONTACTED","INTERESTED","CLOSED"]);
const pageNumber = z.coerce.number().int().min(1).max(500).default(1);
const csv = csvCell;

async function dispatch(request: Request, context: { params: Promise<{path:string[]}> }) {
  try {
    checkOrigin(request);
    const { path } = await context.params;
    const [group,id,action,record] = path;
    const method = request.method;
    const get = method === "GET";
    const params = new URL(request.url).searchParams;
    const query = Object.fromEntries(params);
    if (get && group === "properties" && path.length === 1) return ok(await search(query));
    if (get && group === "properties" && path.length === 2) {
      const listing = await publicDetail(id);
      if (!listing) throw new HttpError(404,"Property unavailable");
      // Raw SQL so the counter does not change the listing's updatedAt.
      await db.$executeRaw`UPDATE "Property" SET "viewCount" = "viewCount" + 1 WHERE "id" = ${listing.id}`;
      return ok(listing);
    }
    if (get && group === "masters" && path.length === 1) return ok(await masters());
    if (get && group === "banners" && path.length === 1) return ok(await db.banner.findMany({where:{active:true},orderBy:{position:"asc"}}));
    if (get && group === "media" && path.length === 2) {
      if (!localMediaName.test(id)) throw new HttpError(404,"Photo unavailable");
      const { readFile } = await import("node:fs/promises");
      const file = await readFile(localMediaDir + "/" + id).catch(() => null);
      if (!file) throw new HttpError(404,"Photo unavailable");
      return new Response(new Uint8Array(file), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
    }
    if (get && group === "settings" && path.length === 1) return ok(Object.fromEntries((await db.appSetting.findMany()).map(x=>[x.key,x.value])));
    if (get && group === "config" && path.length === 1) return ok(authFeatures());
    if (get && group === "info" && path.length === 2) {
      const key = infoKey(path[1]);
      if (!key) throw new HttpError(404,"Page not found");
      return ok(infoPage(key, Object.fromEntries((await db.appSetting.findMany()).map(x=>[x.key,x.value]))));
    }
    const actor = await currentUser(request.headers);
    if (!actor) throw new HttpError(401,"Sign in to continue");
    const userId = actor.id;
    const admin = actor.role === "ADMIN";

    if (group === "properties" && id && action && path.length === 3) {
      if (action === "contact" && method === "POST") {
        const { channel } = z.object({channel:z.enum(["CALL","WHATSAPP"])}).parse(await json(request));
        await limit("contact:"+userId,15,3_600_000);
        const number = await db.$transaction(async tx=>{
          const property = await tx.property.findFirst({where:{id,...publicWhere},select:{phone:true,whatsapp:true,demo:true}});
          if (!property) throw new HttpError(404,"Contact details are unavailable");
          const selected = property.demo ? "" : channel === "CALL" ? property.phone : property.whatsapp || property.phone;
          if (!property.demo && !selected) throw new HttpError(404,"Contact details are unavailable");
          await tx.contactEvent.create({data:{propertyId:id,actorId:userId,channel}});
          return selected;
        },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
        // Demo listings record the contact request but never reveal a phone number.
        if (!number) return ok({demo:true,message:"Demo listing: the advertiser’s "+(channel==="CALL"?"phone number":"WhatsApp chat")+" would open here. Your contact request was recorded."});
        const digits = number.replace(/\D/g,"");
        return ok({href:channel === "CALL" ? "tel:"+number : "https://wa.me/"+(digits.length===10 ? "91"+digits : digits)});
      }
      const property = await db.property.findFirst({where:{id,...publicWhere},select:{id:true,ownerId:true,title:true}});
      if (!property) throw new HttpError(404,"Property unavailable");
      if (action === "view" && method === "POST") {
        await db.recentlyViewed.upsert({where:{userId_propertyId:{userId,propertyId:id}},create:{userId,propertyId:id},update:{updatedAt:new Date()}});
        return ok(true);
      }
      if (action === "report" && method === "POST") {
        await limit("report:"+userId,10,3_600_000);
        const {reason} = z.object({reason:z.string().trim().min(5).max(1000)}).parse(await json(request));
        return ok(await db.propertyReport.upsert({where:{propertyId_userId:{propertyId:id,userId}},create:{propertyId:id,userId,reason},update:{reason,resolved:false}}),201);
      }
      if (action === "enquiries" && method === "POST") {
        if (property.ownerId===userId) throw new HttpError(422,"You own this listing");
        await limit("enquiry:"+userId,5,3_600_000);
        const data = z.object({name:z.string().trim().min(2).max(100),phone,message:z.string().trim().min(5).max(1500),source:z.enum(["WEB","MOBILE"]).default("WEB")}).parse(await json(request));
        const canonicalPhone = data.phone.replace(/^\+/,"").replace(/^91(\d{10})$/,"$1");
        const title = "New property enquiry";
        const body = property.title || "Your property";
        const day = new Date().toISOString().slice(0,10);
        if (await db.enquiry.findFirst({where:{propertyId:id,phone:canonicalPhone,day},select:{id:true}})) throw new HttpError(409,"You have already sent an enquiry for this property today. The advertiser will be in touch.");
        const enquiry = await db.$transaction(async tx=>{
          if (!await tx.property.findFirst({where:{id,...publicWhere},select:{id:true}})) throw new HttpError(404,"Property unavailable");
          const lead = await tx.enquiry.create({data:{...data,phone:canonicalPhone,userId,propertyId:id,day}});
          await tx.notification.create({data:{userId:property.ownerId,title,body}});
          return lead;
        },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable}).catch(error=>{
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new HttpError(409,"You have already sent an enquiry for this property today. The advertiser will be in touch.");
          throw error;
        });
        await notify(property.ownerId,title,body);
        return ok(enquiry,201);
      }
    }

    if (group === "profile" && path.length === 1) {
      if (get) {
        const { id,name,email,role } = actor;
        const [profile, password] = await Promise.all([db.userProfile.findUnique({where:{userId}}), db.account.count({where:{userId,providerId:"credential"}})]);
        return ok({id,name,email,role,profile,hasPassword:password>0});
      }
      if (method === "PATCH") {
        const { name, ...profile } = z.object({name:z.string().trim().min(2).max(100),phone:phone.nullable(),accountType:z.enum(["OWNER","BROKER","BUILDER"])}).parse(await json(request));
        await db.$transaction(async tx=>{ await tx.user.update({where:{id:userId},data:{name}}); await tx.userProfile.upsert({where:{userId},create:{userId,...profile},update:profile}); });
        return ok(true);
      }
      if (method === "DELETE") {
        // Accounts with a password confirm with it; Google-only accounts type DELETE instead.
        const body = z.object({password:z.string().min(1).max(128).optional(),confirm:z.literal("DELETE").optional()}).parse(await json(request));
        await limit("delete:"+userId,5,3_600_000);
        if (await db.account.count({where:{userId,providerId:"credential"}})) {
          const { auth } = await import("@/lib/auth");
          if (!body.password) throw new HttpError(422,"Enter your password to delete your account");
          try { await auth.api.verifyPassword({headers:request.headers,body:{password:body.password}}); }
          catch { throw new HttpError(403,"Password verification failed"); }
        } else if (body.confirm !== "DELETE") throw new HttpError(422,"Type DELETE to confirm");
        await db.$transaction(async tx=>{
          await tx.$executeRaw`UPDATE "Enquiry" SET "userId" = NULL, "name" = 'Deleted user', "phone" = '', "message" = '', "day" = 'deleted:' || "id", "updatedAt" = now() WHERE "userId" = ${userId}`;
          await tx.contactEvent.deleteMany({where:{actorId:userId}}); await tx.user.delete({where:{id:userId}});
        });
        return ok(true);
      }
    }
    if (group === "favourites" && path.length <= 2) {
      if (!id && get) return ok((await db.favourite.findMany({where:{userId,property:publicWhere},select:{property:{select:cardSelect}},orderBy:{createdAt:"desc"},take:100})).map(x=>x.property));
      if (id && method === "PUT") {
        if (!await db.property.findFirst({where:{id,...publicWhere},select:{id:true}})) throw new HttpError(404,"Property unavailable");
        await db.favourite.upsert({where:{userId_propertyId:{userId,propertyId:id}},create:{userId,propertyId:id},update:{}});
        return ok(true);
      }
      if (id && method === "DELETE") { await db.favourite.deleteMany({where:{userId,propertyId:id}}); return ok(true); }
    }
    if (group === "views" && get && path.length === 1) return ok((await db.recentlyViewed.findMany({where:{userId,property:publicWhere},select:{property:{select:cardSelect}},orderBy:{updatedAt:"desc"},take:12})).map(x=>x.property));
    if (group === "uploads" && method === "POST" && path.length === 1) {
      await limit("upload:"+userId,30,3_600_000);
      const {url} = await uploadImage(request,userId);
      return ok({url},201);
    }
    if (group === "notifications" && path.length <= 2) {
      if (!id && get) return ok(await db.notification.findMany({where:{userId},orderBy:{createdAt:"desc"},take:100}));
      if (!id && method === "PATCH") { await db.notification.updateMany({where:{userId,read:false},data:{read:true}}); return ok(true); }
      if (id && method === "PATCH") {
        await db.notification.update({where:{id,userId},data:{read:true}}); return ok(true);
      }
    }
    if (group === "devices" && path.length === 1 && ["PUT","DELETE"].includes(method)) {
      const {token} = z.object({token:z.string().min(20).max(4096)}).parse(await json(request));
      if (method === "PUT") await db.device.upsert({where:{token},create:{token,userId},update:{userId}});
      else await db.device.deleteMany({where:{token,userId}});
      return ok(true);
    }
    if (group === "saved-searches" && path.length <= 2) {
      if (!id && get) return ok(await db.savedSearch.findMany({where:{userId},select:{id:true,name:true,query:true,alerts:true,lastAlertAt:true,createdAt:true},orderBy:{createdAt:"desc"}}));
      if (!id && method === "POST") {
        const body = savedSearchBody.parse(await json(request));
        const queryString = normaliseQuery(body.query);
        const existing = await db.savedSearch.findFirst({where:{userId,query:queryString}});
        if (existing) return ok(existing);
        if (await db.savedSearch.count({where:{userId}}) >= savedSearchLimit) throw new HttpError(422,`You can save up to ${savedSearchLimit} searches. Delete one to save another.`);
        return ok(await db.savedSearch.create({data:{userId,query:queryString,name:body.name ?? await describeQuery(queryString)}}),201);
      }
      if (id && method === "PATCH") {
        const body = savedSearchPatch.parse(await json(request));
        const { count } = await db.savedSearch.updateMany({where:{id,userId},data:body});
        if (!count) throw new HttpError(404,"Saved search not found");
        return ok(true);
      }
      if (id && method === "DELETE") { await db.savedSearch.deleteMany({where:{id,userId}}); return ok(true); }
    }
    if (group === "listings" && path.length <= 3) {
      if (!id && method === "POST") return ok(await saveListing(actor,listingBody.parse(await json(request))),201);
      if (!id && get) {
        const status = z.enum(Status).optional().parse(query.status);
        return ok(await db.property.findMany({where:{ownerId:userId,deletedAt:null,status},include:ownerInclude,orderBy:[{updatedAt:"desc"},{id:"desc"}],skip:(pageNumber.parse(query.page)-1)*30,take:30}));
      }
      if (id && !action && get) return ok(await db.property.findFirstOrThrow({where:{id,deletedAt:null,...(admin?{}:{ownerId:userId})},include:ownerInclude}));
      if (id && !action && method === "PATCH") return ok(await saveListing(actor,listingBody.parse(await json(request)),id));
      if (id && !action && method === "DELETE") {
        await db.property.update({where:{id,ownerId:userId,deletedAt:null},data:{deletedAt:new Date(),featured:false}}); return ok(true);
      }
      if (id && action === "status" && method === "PATCH") return ok(await changeListing(actor,id,transitionInput.parse(await json(request))));
    }

    if (group === "enquiries" && id === "sent" && get && path.length === 2) {
      return ok(await db.enquiry.findMany({where:{userId},select:{id:true,message:true,status:true,createdAt:true,property:{select:{title:true,slug:true,status:true,deletedAt:true}}},orderBy:{createdAt:"desc"},skip:(pageNumber.parse(query.page)-1)*30,take:30}));
    }
    if (group === "enquiries" && path.length <= 2) {
      const scope = {property:admin ? undefined : {ownerId:userId}};
      if (id !== "export" && id && method === "PATCH") {
        const {status} = z.object({status:leadStatus}).parse(await json(request));
        return ok(await db.$transaction(async tx=>{
          const lead = await tx.enquiry.update({where:{id,...scope},data:{status}});
          if (admin) await tx.auditLog.create({data:{actorId:userId,action:"enquiry."+status.toLowerCase(),subject:id}});
          return lead;
        }));
      }
      if (get && (!id || (id==="export" && admin))) {
        const filters = z.object({status:leadStatus.optional(),property:z.string().optional(),since:z.iso.date().optional(),until:z.iso.date().optional(),page:pageNumber}).parse(query);
        const leads = await db.enquiry.findMany({where:{...scope,status:filters.status,propertyId:filters.property,createdAt:{
          gte:filters.since ? new Date(filters.since) : undefined,
          lte:filters.until ? new Date(filters.until+"T23:59:59.999Z") : undefined,
        }},include:{property:{select:{title:true}}},orderBy:{createdAt:"desc"},skip:id?0:(filters.page-1)*30,take:id?5000:30});
        if (!id) return ok(leads);
        const rows = leads.map(e=>[e.property.title,e.name,e.phone,e.message,e.status,e.source,e.createdAt.toISOString()].map(csv).join(","));
        return new Response(["Property,Name,Phone,Message,Status,Source,Created",...rows].join("\r\n"),{headers:{"content-type":"text/csv; charset=utf-8","content-disposition":"attachment; filename=enquiries.csv","cache-control":"no-store"}});
      }
    }
    if (group === "admin") {
      if (!admin) throw new HttpError(403,"Administrator access required");
      if (id === "dashboard" && get) return ok(await stats());
      if (id === "properties" && get) {
        const filter = z.object({q:z.string().max(120).optional(),status:z.enum(["DRAFT","PENDING","APPROVED","REJECTED","UNPUBLISHED","SOLD","RENTED"]).optional(),page:pageNumber}).parse(query);
        return ok(await db.property.findMany({where:{deletedAt:null,status:filter.status,title:filter.q?{contains:filter.q,mode:"insensitive"}:undefined},include:ownerInclude,orderBy:{updatedAt:"desc"},skip:(filter.page-1)*30,take:30}));
      }
      if (id === "users" && get) {
        if (action) return ok(await db.user.findUniqueOrThrow({where:{id:action},select:{id:true,name:true,email:true,suspended:true,role:true,profile:true,properties:{where:{deletedAt:null},select:{id:true,title:true,status:true},take:50},_count:{select:{enquiries:true,sessions:true}}}}));
        if (query.type) z.enum(["OWNER","BROKER","BUILDER"]).parse(query.type);
        return ok(await db.user.findMany({where:{profile:query.type?{accountType:query.type}:undefined},select:{id:true,name:true,email:true,role:true,suspended:true,profile:true,_count:{select:{properties:true}}},orderBy:{createdAt:"desc"},skip:(pageNumber.parse(query.page)-1)*30,take:30}));
      }
      if (id === "users" && action && method === "PATCH") {
        if (action === userId) throw new HttpError(422,"You cannot suspend your own account");
        const {suspended} = z.object({suspended:z.boolean()}).parse(await json(request));
        await db.$transaction(async tx=>{
          await tx.user.update({where:{id:action,role:{not:"ADMIN"}},data:{suspended}});
          await tx.auditLog.create({data:{actorId:userId,action:suspended?"user.suspend":"user.activate",subject:action}});
          if (suspended) await tx.session.deleteMany({where:{userId:action}});
        });
        return ok(true);
      }
      if (id === "masters" && action && ((!record && method==="POST") || (record && ["PATCH","DELETE"].includes(method)))) {
        return ok(await changeMaster(userId,action,record,method,method==="DELETE"?null:await json(request)));
      }
      if (id === "settings" && method === "PUT") {
        const {key,value} = setting.parse(await json(request));
        await db.$transaction(async tx=>{ await tx.appSetting.upsert({where:{key},create:{key,value},update:{value}}); await tx.auditLog.create({data:{actorId:userId,action:"settings.update",subject:key}}); });
        return ok(true);
      }
      if (id === "banners") {
        if (get) return ok(await db.banner.findMany({orderBy:{position:"asc"}}));
        if (method==="POST" || (action && ["PATCH","DELETE"].includes(method))) {
          const data = method==="DELETE" ? null : banner.parse(await json(request));
          return ok(await db.$transaction(async tx=>{
            const row = data ? action ? await tx.banner.update({where:{id:action},data}) : await tx.banner.create({data}) : await tx.banner.delete({where:{id:action}});
            await tx.auditLog.create({data:{actorId:userId,action:"banner."+method.toLowerCase(),subject:row.id}});
            return row;
          }));
        }
      }
      if (id === "reports" && get) return ok(await db.propertyReport.findMany({include:{property:{select:{title:true}},user:{select:{name:true}}},orderBy:[{resolved:"asc"},{createdAt:"desc"}],skip:(pageNumber.parse(query.page)-1)*30,take:30}));
      if (id === "reports" && action && method === "PATCH") {
        const {resolved} = z.object({resolved:z.boolean()}).parse(await json(request));
        await db.$transaction(async tx=>{ await tx.propertyReport.update({where:{id:action},data:{resolved}}); await tx.auditLog.create({data:{actorId:userId,action:"report.review",subject:action}}); });
        return ok(true);
      }
    }
    throw new HttpError(404,"Endpoint unavailable");
  } catch (error) { return fail(error); }
}
export const GET = dispatch;
export const POST = dispatch;
export const PUT = dispatch;
export const PATCH = dispatch;
export const DELETE = dispatch;
