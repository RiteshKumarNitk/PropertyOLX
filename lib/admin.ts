import { z } from "zod";
import { db } from "./db";
import { HttpError } from "./http";

const name = z.string().trim().min(2).max(120);
const basic = z.object({ name }).strict();
export const masterKeys = ["states","cities","localities","categories","amenities","facings","furnishings","areaUnits"] as const;
export async function masters() {
  const [states,cities,localities,categories,amenities,facings,furnishings,areaUnits] = await Promise.all([
    db.state.findMany({ orderBy:{name:"asc"} }), db.city.findMany({ orderBy:{name:"asc"} }),
    db.locality.findMany({ orderBy:{name:"asc"} }), db.propertyCategory.findMany({ orderBy:{name:"asc"} }),
    db.amenity.findMany({ orderBy:{name:"asc"} }), db.facing.findMany({ orderBy:{name:"asc"} }),
    db.furnishing.findMany({ orderBy:{name:"asc"} }), db.areaUnit.findMany({ orderBy:{name:"asc"} }),
  ]);
  return { states,cities,localities,categories,amenities,facings,furnishings,areaUnits };
}

export function changeMaster(actorId: string, key: string, id: string | undefined, method: string, input: unknown) {
  return db.$transaction(async tx => {
    const registry = {
      states: [tx.state,basic],
      cities: [tx.city,basic.extend({stateId:z.string().min(1)})],
      localities: [tx.locality,basic.extend({cityId:z.string().min(1)})],
      categories: [tx.propertyCategory,basic.extend({segment:z.enum(["RESIDENTIAL","COMMERCIAL"]),hasRooms:z.boolean()})],
      amenities: [tx.amenity,basic], facings: [tx.facing,basic], furnishings: [tx.furnishing,basic],
      areaUnits: [tx.areaUnit,basic.extend({sqftFactor:z.coerce.number().positive().max(10000)})],
    } as const;
    const entry = Object.hasOwn(registry,key) ? registry[key as keyof typeof registry] : undefined;
    if (!entry) throw new HttpError(404,"Master table unavailable");
    const [delegate,schema] = entry;
    const model = delegate as unknown as {
      create(args:{data:object}):Promise<{id:string}>;
      update(args:{where:{id:string};data:object}):Promise<{id:string}>;
      delete(args:{where:{id:string}}):Promise<{id:string}>;
    };
    const result = id ? method === "DELETE" ? await model.delete({where:{id}}) : await model.update({where:{id},data:schema.parse(input)})
      : await model.create({data:schema.parse(input)});
    if (key === "areaUnits" && method === "PATCH") {
      await tx.$executeRaw`UPDATE "Property" p SET "squareFeet" = p."area" * u."sqftFactor", "updatedAt" = now()
        FROM "AreaUnit" u WHERE p."areaUnitId" = u."id" AND u."id" = ${result.id}`;
    }
    await tx.auditLog.create({data:{actorId,action:"master."+key+"."+method.toLowerCase(),subject:result.id}});
    return result;
  });
}

export async function stats() {
  const since = new Date();
  since.setUTCDate(1);
  since.setUTCHours(0,0,0,0);
  since.setUTCMonth(since.getUTCMonth()-5);
  const [users,properties,enquiries,activity,monthly] = await db.$transaction([
    db.user.count(),
    db.$queryRaw<Array<{status:string;total:number}>>`SELECT "status"::text AS status, count(*)::int AS total
      FROM "Property" WHERE "deletedAt" IS NULL GROUP BY "status"`,
    db.enquiry.count(), db.auditLog.findMany({orderBy:{createdAt:"desc"},take:12}),
    db.$queryRaw<Array<{month:string;total:number}>>`SELECT to_char(date_trunc('month',"createdAt"),'YYYY-MM') AS "month", count(*)::int AS total
      FROM "Property" WHERE "createdAt" >= ${since} AND "deletedAt" IS NULL GROUP BY 1 ORDER BY 1`,
  ]);
  const counts = Object.fromEntries(properties.map(p=>[p.status,p.total]));
  return { users, total:properties.reduce((sum,p)=>sum+p.total,0), active:counts.APPROVED ?? 0, counts, enquiries, activity, monthly };
}
export const settingKeys = ["name","logo","email","phone","support","instagram","facebook","privacy","terms"] as const;
export const setting = z.object({key:z.enum(settingKeys),value:z.string().trim().max(20000)}).superRefine(({key,value},ctx)=>{
  if (value && ["logo","instagram","facebook"].includes(key) && !/^https:\/\//i.test(value)) ctx.addIssue({code:"custom",message:"Enter an HTTPS address"});
});
export const banner = z.object({
  title:name,imageUrl:z.url().refine(s=>s.startsWith("https://")),href:z.string().max(1000).refine(s=>/^\/(?![\/\\])|^https:\/\//i.test(s),"Enter a local path or HTTPS URL"),
  position:z.coerce.number().int().min(0).max(10000),active:z.boolean(),
});
