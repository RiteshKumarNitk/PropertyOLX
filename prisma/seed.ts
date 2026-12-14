import "../lib/load-local-env";
import { db } from "../lib/db";
import { auth } from "../lib/auth";
import { seedDemo } from "./demo-data";

function databaseHost() {
  try { return new URL(process.env.DATABASE_URL ?? "").hostname; } catch { return ""; }
}

async function main() {
  // Reference data: safe for every environment and idempotent (existing rows are never changed).
  const state = await db.state.upsert({where:{id:"rajasthan"},update:{},create:{id:"rajasthan",name:"Rajasthan"}});
  const city = await db.city.upsert({where:{id:"jaipur"},update:{},create:{id:"jaipur",name:"Jaipur",stateId:state.id}});
  for (const [id,name] of Object.entries({
    jagatpura:"Jagatpura",mansarovar:"Mansarovar",vaishali:"Vaishali Nagar",malviya:"Malviya Nagar",ajmer:"Ajmer Road",
    "c-scheme":"C-Scheme","tonk-road":"Tonk Road","pratap-nagar":"Pratap Nagar",
  })) {
    await db.locality.upsert({where:{id},update:{},create:{id,name,cityId:city.id}});
  }
  for (const [id,name,segment,hasRooms] of [
    ["apartment","Flat / Apartment","RESIDENTIAL",true],["house","Independent House","RESIDENTIAL",true],
    ["villa","Villa","RESIDENTIAL",true],["plot","Residential Plot","RESIDENTIAL",false],["farmhouse","Farmhouse","RESIDENTIAL",true],
    ["studio","Studio Apartment","RESIDENTIAL",true],["pg","PG / Hostel","RESIDENTIAL",true],
    ["office","Office Space","COMMERCIAL",false],["shop","Shop / Showroom","COMMERCIAL",false],
    ["warehouse","Warehouse","COMMERCIAL",false],["industrial","Industrial Property","COMMERCIAL",false],["land","Commercial Land","COMMERCIAL",false],
  ] as const) await db.propertyCategory.upsert({where:{id},update:{},create:{id,name,segment,hasRooms}});
  for (const [id,name] of Object.entries({
    security:"24/7 security",pool:"Swimming pool",gym:"Gym",garden:"Landscape garden",lift:"Lift",power:"Power backup",club:"Clubhouse",
    parking:"Visitor parking",play:"Children's play area",cctv:"CCTV surveillance",water:"24-hour water supply",fire:"Fire safety system",
  })) {
    await db.amenity.upsert({where:{id},update:{},create:{id,name}});
  }
  for (const [id,name] of Object.entries({north:"North",east:"East",south:"South",west:"West","north-east":"North East","north-west":"North West","south-east":"South East","south-west":"South West"})) {
    await db.facing.upsert({where:{id},update:{},create:{id,name}});
  }
  for (const [id,name] of Object.entries({furnished:"Furnished",semi:"Semi-furnished",unfurnished:"Unfurnished"})) await db.furnishing.upsert({where:{id},update:{},create:{id,name}});
  for (const [id,name,sqftFactor] of [["sqft","sq ft",1],["sqm","sq m",10.76391],["sqyd","sq yd",9]] as const) await db.areaUnit.upsert({where:{id},update:{},create:{id,name,sqftFactor}});

  let adminId: string | null = null;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    const user = await db.user.findUnique({where:{email}});
    if (user && user.role !== "ADMIN") throw new Error("Admin email already belongs to an existing account. Use a fresh admin address.");
    adminId = user?.id ?? null;
    if (!user) {
      const created = await auth.api.signUpEmail({body:{email,password,name:"Nivara Administrator"}});
      await db.user.update({where:{id:created.user.id},data:{role:"ADMIN"}});
      adminId = created.user.id;
    }
  }
  if (process.env.SEED_DEMO !== "true") return;

  // Fictional demo data is allowed only in a local database unless explicitly overridden.
  const host = databaseHost();
  if (!["localhost","127.0.0.1","::1"].includes(host) && process.env.ALLOW_REMOTE_DEMO_SEED !== "true") {
    throw new Error("Refusing to seed demo data into a non-local database (" + (host || "unknown host") + "). Use the local demo database.");
  }
  const demoPassword = process.env.DEMO_ACCOUNT_PASSWORD;
  if (!demoPassword || demoPassword.length < 10) throw new Error("Set DEMO_ACCOUNT_PASSWORD (10+ characters) to create the demo accounts.");
  const result = await seedDemo(db, auth, demoPassword, adminId);
  console.log("Seeded " + result.listings + " demo listings (" + result.public + " public) and demo accounts.");
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
