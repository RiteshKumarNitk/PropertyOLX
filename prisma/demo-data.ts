// Fictional demonstration data for the LOCAL demo database only.
// Every listing is flagged demo=true, shows a "Demo" badge and states that it is fictional.
import type { PrismaClient } from "../generated/prisma/client";

type Purpose = "BUY" | "RENT";
type Status = "APPROVED" | "PENDING" | "REJECTED" | "DRAFT" | "SOLD";
type Who = "owner" | "broker";
type Listing = {
  slug: string; title: string; project?: string; locality: string; category: string; purpose: Purpose;
  price: number; area: number; unit?: "sqft" | "sqyd"; bhk?: number; furnishing?: string; facing?: string;
  floor?: number; totalFloors?: number; age?: number; construction?: "READY" | "UNDER_CONSTRUCTION";
  deposit?: number; maintenance?: number; parking?: number; photos: string[]; amenities: string[];
  who: Who; featured?: boolean; status?: Status; reason?: string; blurb: string; daysAgo: number; negotiable?: boolean;
};

const DEMO_NOTE = "Demo listing: this property, its price and its advertiser are fictional and exist only to demonstrate Nivara.";
const pins: Record<string, string> = {
  jagatpura: "302017", mansarovar: "302020", vaishali: "302021", "c-scheme": "302001",
  malviya: "302017", ajmer: "302024", "tonk-road": "302018", "pratap-nagar": "302033",
};
const P = (...names: string[]) => names.map(n => "/photos/demo/" + n + ".jpg");
const apt = P("living-sunlit", "kitchen-open", "dining-table", "living-sofa");
const apt2 = P("family-lounge", "family-kitchen", "living-chairs", "dining-stair");
const apt3 = P("living-sofa", "lounge-courtyard", "kitchen-open", "living-gallery-wall");
const house = P("house-pool", "house-terrace", "family-lounge", "family-kitchen");
const house2 = P("house-terrace", "house-stair", "family-sofa", "dining-stair");
const villa = P("villa-pool", "villa-facade", "family-feature-wall", "dining-table");
const villa2 = P("villa-facade", "villa-deck", "family-lounge", "kitchen-open");
const plot = P("plot-sunset", "plot-field", "plot-horizon");
const plot2 = P("plot-field", "plot-horizon", "plot-sunset");
const office = P("office-glass", "office-corridor", "office-cabin");
const office2 = P("office-corridor", "office-cabin", "office-glass");
const studio = P("living-chairs", "kitchen-open", "living-gallery-wall");

const listings: Listing[] = [
  // Public listings for sale
  { slug: "serene-residences-demo", title: "Serene Residences 3 BHK", project: "Serene Residences", locality: "jagatpura", category: "apartment", purpose: "BUY", price: 7250000, area: 1420, bhk: 3, furnishing: "semi", facing: "east", floor: 6, totalFloors: 12, age: 2, maintenance: 2800, parking: 1, photos: apt, amenities: ["lift", "security", "power", "garden", "parking", "play"], who: "owner", featured: true, blurb: "A bright corner apartment with a long balcony, modular kitchen and two covered parking bays, a short drive from the Jagatpura railway overbridge.", daysAgo: 2 },
  { slug: "the-courtyard-villa-demo", title: "The Courtyard Villa", project: "Courtyard Enclave", locality: "vaishali", category: "villa", purpose: "BUY", price: 18500000, area: 2800, bhk: 4, furnishing: "furnished", facing: "north-east", age: 3, maintenance: 4500, parking: 2, photos: villa, amenities: ["pool", "garden", "security", "power", "club", "cctv"], who: "broker", featured: true, blurb: "A four-bedroom villa arranged around a planted courtyard, with a private plunge pool and a home office on the upper level.", daysAgo: 4 },
  { slug: "aangan-heights-demo", title: "Aangan Heights 2 BHK", project: "Aangan Heights", locality: "mansarovar", category: "apartment", purpose: "BUY", price: 5480000, area: 1165, bhk: 2, furnishing: "semi", facing: "north", floor: 3, totalFloors: 9, age: 5, maintenance: 2200, parking: 1, photos: apt2, amenities: ["lift", "security", "power", "parking"], who: "owner", blurb: "A practical two-bedroom home near the Mansarovar metro station with cross ventilation and a utility balcony.", daysAgo: 6 },
  { slug: "modern-garden-house-demo", title: "Modern Garden House", locality: "ajmer", category: "house", purpose: "BUY", price: 11800000, area: 2100, bhk: 3, furnishing: "unfurnished", facing: "east", totalFloors: 2, age: 1, parking: 2, photos: house, amenities: ["garden", "power", "water", "cctv"], who: "owner", blurb: "A newly built independent house on a 200 sq yd plot with a lawn, terrace garden and solar-ready roof.", daysAgo: 9 },
  { slug: "garden-view-plot-demo", title: "Garden View Residential Plot", locality: "ajmer", category: "plot", purpose: "BUY", price: 3850000, area: 200, unit: "sqyd", facing: "north", photos: plot, amenities: ["security", "water"], who: "broker", blurb: "A JDA-approved residential plot in a gated layout with 30 ft roads, boundary wall and water connection available.", daysAgo: 11 },
  { slug: "heritage-lane-apartment-demo", title: "Heritage Lane 3 BHK", project: "Heritage Lane", locality: "c-scheme", category: "apartment", purpose: "BUY", price: 16500000, area: 1650, bhk: 3, furnishing: "furnished", facing: "east", floor: 4, totalFloors: 7, age: 6, maintenance: 5000, parking: 2, photos: apt3, amenities: ["lift", "security", "power", "parking", "gym", "cctv"], who: "broker", featured: true, blurb: "A furnished central-city apartment with large living rooms, two parking bays and quick access to Statue Circle.", daysAgo: 3 },
  { slug: "tonk-road-business-suites-demo", title: "Tonk Road Business Suite", project: "Business Suites", locality: "tonk-road", category: "office", purpose: "BUY", price: 9500000, area: 1250, furnishing: "semi", floor: 5, totalFloors: 10, age: 4, maintenance: 6000, parking: 2, photos: office, amenities: ["lift", "power", "security", "parking", "fire"], who: "broker", blurb: "A fitted office suite with a reception, two cabins and a 14-seat workstation area in a Grade-A building.", daysAgo: 13 },
  { slug: "pratap-nagar-corner-plot-demo", title: "Pratap Nagar Corner Plot", locality: "pratap-nagar", category: "plot", purpose: "BUY", price: 5200000, area: 250, unit: "sqyd", facing: "north-east", photos: plot2, amenities: ["water"], who: "owner", negotiable: true, blurb: "A corner plot with two open sides facing a park, in a fully developed sector with schools nearby.", daysAgo: 15 },
  { slug: "sapphire-towers-2bhk-demo", title: "Sapphire Towers 2 BHK", project: "Sapphire Towers", locality: "jagatpura", category: "apartment", purpose: "BUY", price: 4600000, area: 980, bhk: 2, furnishing: "unfurnished", facing: "west", floor: 8, totalFloors: 14, construction: "UNDER_CONSTRUCTION", parking: 1, photos: apt2, amenities: ["lift", "pool", "gym", "club", "security", "play"], who: "broker", blurb: "An under-construction apartment in a tower with a clubhouse and pool; possession is planned in the next 18 months.", daysAgo: 17 },
  { slug: "lotus-enclave-house-demo", title: "Lotus Enclave Independent House", locality: "mansarovar", category: "house", purpose: "BUY", price: 13500000, area: 2400, bhk: 4, furnishing: "semi", facing: "south-east", totalFloors: 2, age: 8, parking: 2, photos: house2, amenities: ["garden", "power", "water", "cctv"], who: "owner", blurb: "A well-kept duplex with a separate guest room on the ground floor and a covered car porch for two cars.", daysAgo: 19 },
  { slug: "aravali-villa-demo", title: "Aravali Signature Villa", project: "Aravali Greens", locality: "jagatpura", category: "villa", purpose: "BUY", price: 27500000, area: 3600, bhk: 5, furnishing: "furnished", facing: "east", age: 2, maintenance: 7500, parking: 3, photos: villa2, amenities: ["pool", "garden", "club", "gym", "security", "power", "cctv"], who: "broker", featured: true, blurb: "A five-bedroom villa with a pool deck, double-height living room and staff quarters in a gated community.", daysAgo: 5 },
  { slug: "malviya-nagar-showroom-demo", title: "Malviya Nagar Main Road Showroom", locality: "malviya", category: "shop", purpose: "BUY", price: 11000000, area: 650, furnishing: "unfurnished", floor: 0, totalFloors: 3, age: 7, parking: 2, photos: office2, amenities: ["power", "security", "parking"], who: "broker", blurb: "A ground-floor showroom with a 24 ft frontage on a busy main road and an attached storage room.", daysAgo: 21 },
  { slug: "ajmer-road-logistics-warehouse-demo", title: "Ajmer Road Logistics Warehouse", locality: "ajmer", category: "warehouse", purpose: "BUY", price: 32000000, area: 12000, furnishing: "unfurnished", age: 5, parking: 6, photos: office2, amenities: ["power", "security", "fire", "cctv"], who: "broker", blurb: "A 12,000 sq ft warehouse with 28 ft clear height, two loading docks and access for 32 ft trailers.", daysAgo: 25 },
  { slug: "vaishali-greens-3bhk-demo", title: "Vaishali Greens 3 BHK", project: "Vaishali Greens", locality: "vaishali", category: "apartment", purpose: "BUY", price: 8800000, area: 1550, bhk: 3, furnishing: "semi", facing: "north", floor: 2, totalFloors: 8, age: 4, maintenance: 3000, parking: 1, photos: apt, amenities: ["lift", "security", "power", "garden", "play", "parking"], who: "owner", blurb: "A garden-facing three-bedroom flat with a large master suite and dedicated study corner.", daysAgo: 8 },
  { slug: "pratap-nagar-family-home-demo", title: "Pratap Nagar Family Home", locality: "pratap-nagar", category: "house", purpose: "BUY", price: 7800000, area: 1800, bhk: 3, furnishing: "semi", facing: "west", totalFloors: 2, age: 10, parking: 1, photos: house2, amenities: ["power", "water", "garden"], who: "owner", negotiable: true, blurb: "A comfortable family home with a rooftop terrace, ample storage and a quiet lane location.", daysAgo: 28 },
  { slug: "c-scheme-executive-office-demo", title: "C-Scheme Executive Office", locality: "c-scheme", category: "office", purpose: "BUY", price: 24000000, area: 2200, furnishing: "furnished", floor: 3, totalFloors: 6, age: 6, maintenance: 9000, parking: 4, photos: office, amenities: ["lift", "power", "security", "parking", "fire", "cctv"], who: "broker", blurb: "A furnished office floor with a boardroom, 30 workstations and four reserved parking bays.", daysAgo: 30 },
  { slug: "tonk-road-studio-demo", title: "Tonk Road Studio Apartment", project: "Metro Square", locality: "tonk-road", category: "studio", purpose: "BUY", price: 2800000, area: 520, bhk: 1, furnishing: "furnished", facing: "south", floor: 7, totalFloors: 11, age: 3, maintenance: 1500, parking: 1, photos: studio, amenities: ["lift", "security", "power", "gym"], who: "owner", blurb: "A compact furnished studio that suits first-time buyers or investors, close to colleges and the airport road.", daysAgo: 33 },
  { slug: "jagatpura-residential-plot-demo", title: "Jagatpura Residential Plot", locality: "jagatpura", category: "plot", purpose: "BUY", price: 3300000, area: 150, unit: "sqyd", facing: "east", photos: plot, amenities: ["security", "water"], who: "owner", blurb: "An east-facing plot in a developing colony with underground drainage and street lighting in place.", daysAgo: 36 },
  // Public listings for rent
  { slug: "terrace-studio-demo", title: "The Terrace Studio", locality: "malviya", category: "studio", purpose: "RENT", price: 21000, deposit: 63000, area: 615, bhk: 1, furnishing: "furnished", facing: "east", floor: 4, totalFloors: 4, age: 6, maintenance: 1200, parking: 1, photos: studio, amenities: ["power", "security"], who: "owner", blurb: "A furnished top-floor studio with a private terrace, ideal for a working professional.", daysAgo: 1 },
  { slug: "corner-office-demo", title: "Sunlit Corner Office", locality: "malviya", category: "office", purpose: "RENT", price: 42000, deposit: 252000, area: 970, furnishing: "semi", floor: 2, totalFloors: 5, age: 5, maintenance: 3500, parking: 2, photos: office2, amenities: ["lift", "power", "security", "parking"], who: "broker", blurb: "A corner office with windows on two sides, a pantry and space for 12 workstations.", daysAgo: 7 },
  { slug: "palm-court-demo", title: "Palm Court 3 BHK", project: "Palm Court", locality: "jagatpura", category: "apartment", purpose: "RENT", price: 28500, deposit: 85500, area: 1320, bhk: 3, furnishing: "semi", facing: "north-east", floor: 5, totalFloors: 10, age: 4, maintenance: 2500, parking: 1, photos: apt3, amenities: ["lift", "security", "power", "pool", "play", "gym"], who: "owner", featured: true, blurb: "A family apartment with wardrobes in every bedroom, a pool and children's play area in the society.", daysAgo: 2 },
  { slug: "c-scheme-furnished-2bhk-demo", title: "C-Scheme Furnished 2 BHK", locality: "c-scheme", category: "apartment", purpose: "RENT", price: 35000, deposit: 105000, area: 1100, bhk: 2, furnishing: "furnished", facing: "east", floor: 3, totalFloors: 5, age: 9, maintenance: 2000, parking: 1, photos: apt, amenities: ["lift", "security", "power"], who: "broker", blurb: "A fully furnished apartment in the city centre with air conditioning, appliances and a reserved car park.", daysAgo: 5 },
  { slug: "vaishali-nagar-retail-shop-demo", title: "Vaishali Nagar Retail Shop", locality: "vaishali", category: "shop", purpose: "RENT", price: 55000, deposit: 330000, area: 420, furnishing: "unfurnished", floor: 0, totalFloors: 2, age: 4, parking: 1, photos: office, amenities: ["power", "security"], who: "broker", blurb: "A high-visibility shop on the market road, suitable for retail, a clinic or a café.", daysAgo: 10 },
  { slug: "mansarovar-2bhk-flat-demo", title: "Mansarovar 2 BHK Flat", locality: "mansarovar", category: "apartment", purpose: "RENT", price: 16000, deposit: 32000, area: 950, bhk: 2, furnishing: "unfurnished", facing: "south", floor: 1, totalFloors: 4, age: 12, maintenance: 800, parking: 1, photos: apt2, amenities: ["water", "power"], who: "owner", blurb: "A budget-friendly two-bedroom flat near the market, schools and the metro line.", daysAgo: 12 },
  { slug: "tonk-road-warehouse-rent-demo", title: "Tonk Road Warehouse", locality: "tonk-road", category: "warehouse", purpose: "RENT", price: 180000, deposit: 1080000, area: 15000, furnishing: "unfurnished", age: 6, parking: 8, photos: office, amenities: ["power", "security", "fire", "cctv"], who: "broker", blurb: "A warehouse with a covered loading bay, office block and three-phase power on the Tonk Road industrial belt.", daysAgo: 14 },
  { slug: "pratap-nagar-house-rent-demo", title: "Pratap Nagar Independent House", locality: "pratap-nagar", category: "house", purpose: "RENT", price: 32000, deposit: 96000, area: 1900, bhk: 3, furnishing: "semi", facing: "north", totalFloors: 2, age: 7, parking: 2, photos: house, amenities: ["garden", "power", "water"], who: "owner", blurb: "A full independent house for families, with a private garden and parking for two cars.", daysAgo: 16 },
  { slug: "ajmer-road-villa-rent-demo", title: "Ajmer Road Pool Villa", locality: "ajmer", category: "villa", purpose: "RENT", price: 85000, deposit: 255000, area: 3200, bhk: 4, furnishing: "furnished", facing: "east", age: 3, maintenance: 5000, parking: 3, photos: villa, amenities: ["pool", "garden", "security", "power", "club"], who: "broker", blurb: "A furnished four-bedroom villa with a pool and landscaped lawns, available for a long lease.", daysAgo: 18 },
  { slug: "jagatpura-coworking-office-demo", title: "Jagatpura Co-working Floor", locality: "jagatpura", category: "office", purpose: "RENT", price: 65000, deposit: 390000, area: 1800, furnishing: "furnished", floor: 1, totalFloors: 4, age: 2, maintenance: 4000, parking: 4, photos: office2, amenities: ["lift", "power", "security", "parking", "cctv"], who: "broker", blurb: "A plug-and-play office floor with 32 seats, two meeting rooms and a breakout area.", daysAgo: 20 },
  // Listings for the moderation and owner workflows (not public)
  { slug: "shanti-kunj-2bhk-demo", title: "Shanti Kunj 2 BHK", project: "Shanti Kunj", locality: "malviya", category: "apartment", purpose: "BUY", price: 6200000, area: 1080, bhk: 2, furnishing: "semi", facing: "east", floor: 2, totalFloors: 6, age: 3, maintenance: 1800, parking: 1, photos: apt3, amenities: ["lift", "security", "power"], who: "owner", status: "PENDING", blurb: "A well-planned apartment close to the Malviya Nagar shopping district, awaiting review.", daysAgo: 1 },
  { slug: "tonk-road-retail-unit-demo", title: "Tonk Road Retail Unit", locality: "tonk-road", category: "shop", purpose: "BUY", price: 7400000, area: 480, furnishing: "unfurnished", floor: 0, totalFloors: 4, age: 2, parking: 1, photos: office, amenities: ["power", "security"], who: "broker", status: "PENDING", blurb: "A ground-floor retail unit in a new commercial complex, awaiting review.", daysAgo: 1 },
  { slug: "mansarovar-corner-house-demo", title: "Mansarovar Corner House", locality: "mansarovar", category: "house", purpose: "BUY", price: 9900000, area: 2000, bhk: 3, furnishing: "unfurnished", facing: "north-west", totalFloors: 2, age: 15, parking: 1, photos: P("family-sofa"), amenities: ["water"], who: "owner", status: "REJECTED", reason: "Add exterior photographs and confirm the plot dimensions before resubmitting.", blurb: "A corner house that needs updated photographs before it can be published.", daysAgo: 3 },
  { slug: "vaishali-penthouse-draft-demo", title: "Vaishali Nagar Penthouse", locality: "vaishali", category: "apartment", purpose: "BUY", price: 21000000, area: 2600, bhk: 4, furnishing: "furnished", facing: "east", floor: 12, totalFloors: 12, parking: 2, photos: [], amenities: ["lift", "pool"], who: "owner", status: "DRAFT", blurb: "Draft listing still being prepared by the owner.", daysAgo: 0 },
  { slug: "pratap-nagar-2bhk-sold-demo", title: "Pratap Nagar 2 BHK", locality: "pratap-nagar", category: "apartment", purpose: "BUY", price: 3900000, area: 900, bhk: 2, furnishing: "semi", facing: "east", floor: 1, totalFloors: 4, age: 6, parking: 1, photos: apt2, amenities: ["power", "water"], who: "owner", status: "SOLD", blurb: "A compact apartment that has been marked as sold by its owner.", daysAgo: 60 },
];

export const demoAccounts = {
  customer: { email: "customer@nivara-demo.test", name: "Aditi Verma (Demo customer)" },
  owner: { email: "owner@nivara-demo.test", name: "Vikram Mehta (Demo owner)", accountType: "OWNER" },
  broker: { email: "broker@nivara-demo.test", name: "Nivara Demo Realty (Demo broker)", accountType: "BROKER" },
} as const;

type Auth = { api: { signUpEmail(args: { body: { email: string; password: string; name: string } }): Promise<{ user: { id: string } }> } };

async function account(db: PrismaClient, auth: Auth, email: string, name: string, password: string) {
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return existing.id;
  return (await auth.api.signUpEmail({ body: { email, password, name } })).user.id;
}

export async function seedDemo(db: PrismaClient, auth: Auth, password: string, adminId: string | null) {
  const customerId = await account(db, auth, demoAccounts.customer.email, demoAccounts.customer.name, password);
  const ownerId = await account(db, auth, demoAccounts.owner.email, demoAccounts.owner.name, password);
  const brokerId = await account(db, auth, demoAccounts.broker.email, demoAccounts.broker.name, password);
  await db.userProfile.upsert({ where: { userId: ownerId }, update: {}, create: { userId: ownerId, accountType: "OWNER", phone: "0000000000" } });
  await db.userProfile.upsert({ where: { userId: brokerId }, update: {}, create: { userId: brokerId, accountType: "BROKER", phone: "0000000000" } });
  await db.userProfile.upsert({ where: { userId: customerId }, update: {}, create: { userId: customerId, accountType: "OWNER" } });

  const ids: Record<string, string> = {};
  for (const [i, l] of listings.entries()) {
    const status = l.status ?? "APPROVED";
    const rooms = l.bhk != null;
    const created = new Date(Date.now() - (l.daysAgo + 2) * 86_400_000 - i * 3_600_000);
    const publishedAt = status === "APPROVED" || status === "SOLD" ? new Date(Date.now() - l.daysAgo * 86_400_000 - i * 60_000) : null;
    const owner = l.who === "owner" ? ownerId : brokerId;
    const factor = l.unit === "sqyd" ? 9 : 1;
    const row = await db.property.upsert({ where: { slug: l.slug }, update: {}, create: {
      slug: l.slug, title: l.title, project: l.project ?? null, ownerId: owner, localityId: l.locality, categoryId: l.category,
      purpose: l.purpose, price: l.price, area: l.area, squareFeet: l.area * factor, areaUnitId: l.unit ?? "sqft",
      builtUpArea: l.category === "plot" ? null : Math.round(l.area * 1.18),
      bhk: l.bhk ?? null, bedrooms: l.bhk ?? null, bathrooms: rooms ? Math.max(1, Math.min(4, l.bhk!)) : null,
      balconies: rooms ? Math.min(3, l.bhk!) : null, floor: l.floor ?? null, totalFloors: l.totalFloors ?? null,
      furnishingId: l.furnishing ?? null, facingId: l.facing ?? null, construction: l.construction ?? "READY",
      listedBy: l.who === "owner" ? "OWNER" : "BROKER", age: l.construction === "UNDER_CONSTRUCTION" ? null : l.age ?? null,
      parking: l.parking ?? null, maintenance: l.maintenance ?? null, deposit: l.purpose === "RENT" ? l.deposit ?? null : null,
      negotiable: l.negotiable ?? false, availableAt: l.construction === "UNDER_CONSTRUCTION" ? new Date(Date.now() + 540 * 86_400_000) : null,
      address: "Illustrative address (demo), " + l.title, pin: pins[l.locality],
      description: l.blurb + "\n\n" + DEMO_NOTE,
      contactName: l.who === "owner" ? demoAccounts.owner.name : demoAccounts.broker.name, phone: "0000000000",
      demo: true, status, featured: !!l.featured && status === "APPROVED", rejectionReason: l.reason ?? null,
      publishedAt, createdAt: created,
      images: { create: l.photos.map((url, position) => ({ url, position })) },
      amenities: { create: l.amenities.map(amenityId => ({ amenityId })) },
    } });
    ids[l.slug] = row.id;
    if (status !== "DRAFT" && !(await db.propertyApprovalHistory.count({ where: { propertyId: row.id } }))) {
      await db.propertyApprovalHistory.create({ data: { propertyId: row.id, status: "PENDING", actorId: owner, createdAt: created } });
      if (adminId && status !== "PENDING") {
        await db.propertyApprovalHistory.create({ data: { propertyId: row.id, status: status === "SOLD" ? "APPROVED" : status, reason: l.reason ?? null, actorId: adminId, createdAt: publishedAt ?? new Date() } });
      }
    }
    // Admin activity for the dashboard feed, added once per listing.
    const decision = status === "SOLD" ? "APPROVED" : status;
    if (adminId && (decision === "APPROVED" || decision === "REJECTED") && !(await db.auditLog.count({ where: { subject: row.id } }))) {
      await db.auditLog.create({ data: { actorId: adminId, action: "listing." + decision, subject: row.id, createdAt: publishedAt ?? created } });
    }
  }

  // Customer activity: favourites, recent views and enquiries with varied lead states.
  for (const slug of ["serene-residences-demo", "palm-court-demo", "the-courtyard-villa-demo", "heritage-lane-apartment-demo"]) {
    await db.favourite.upsert({ where: { userId_propertyId: { userId: customerId, propertyId: ids[slug] } }, update: {}, create: { userId: customerId, propertyId: ids[slug] } });
  }
  for (const slug of ["aangan-heights-demo", "serene-residences-demo", "vaishali-greens-3bhk-demo"]) {
    await db.recentlyViewed.upsert({ where: { userId_propertyId: { userId: customerId, propertyId: ids[slug] } }, update: {}, create: { userId: customerId, propertyId: ids[slug] } });
  }
  const leads: [string, string, "NEW" | "CONTACTED" | "INTERESTED" | "CLOSED", number][] = [
    ["serene-residences-demo", "Is the east-facing balcony on the sixth floor? I would like to visit this weekend.", "NEW", 0],
    ["palm-court-demo", "We are a family of four. Is the flat available from next month and are pets allowed?", "CONTACTED", 1],
    ["aangan-heights-demo", "Please share the maintenance details and whether the price is negotiable.", "INTERESTED", 3],
    ["the-courtyard-villa-demo", "Can you arrange a site visit on Saturday morning?", "NEW", 1],
    ["corner-office-demo", "Looking for a 12-seat office from January. Is the rent inclusive of maintenance?", "CLOSED", 6],
  ];
  for (const [slug, message, status, days] of leads) {
    const at = new Date(Date.now() - days * 86_400_000);
    const day = at.toISOString().slice(0, 10);
    const exists = await db.enquiry.findFirst({ where: { propertyId: ids[slug], userId: customerId } });
    if (!exists) await db.enquiry.create({ data: { propertyId: ids[slug], userId: customerId, name: "Aditi Verma", phone: "0000000000", message, status, source: days % 2 ? "MOBILE" : "WEB", day, createdAt: at } });
  }
  if (!(await db.notification.count({ where: { userId: ownerId } }))) {
    await db.notification.createMany({ data: [
      { userId: ownerId, title: "New property enquiry", body: "Serene Residences 3 BHK" },
      { userId: ownerId, title: "Listing rejected", body: "Mansarovar Corner House" },
      { userId: ownerId, title: "Listing approved", body: "Palm Court 3 BHK", read: true },
    ] });
    await db.notification.createMany({ data: [
      { userId: brokerId, title: "New property enquiry", body: "The Courtyard Villa" },
      { userId: customerId, title: "Welcome to Nivara", body: "Save properties, compare them and contact advertisers from one account." },
    ] });
  }
  if (!(await db.propertyReport.count())) {
    await db.propertyReport.create({ data: { propertyId: ids["malviya-nagar-showroom-demo"], userId: customerId, reason: "The frontage in the photographs does not match the description (demo report)." } });
  }
  return { listings: listings.length, public: listings.filter(l => !l.status).length };
}
