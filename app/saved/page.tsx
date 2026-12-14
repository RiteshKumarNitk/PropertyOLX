import { pageUser } from "@/lib/page-auth";
import { db } from "@/lib/db";
import { cardSelect,publicWhere } from "@/lib/properties";
import { CardGrid } from "@/components/cards";
export const metadata={title:"Saved properties",robots:{index:false}};
export default async function Saved(){
 const user=await pageUser("/saved");
 const rows=await db.favourite.findMany({where:{userId:user.id,property:publicWhere},select:{property:{select:cardSelect}},orderBy:{createdAt:"desc"},take:100});
 const items=rows.map(r=>r.property);
 return <div className="container page"><h1>Saved properties</h1><p className="page-intro">Keep track of the properties you want to revisit.</p><CardGrid items={items} saved={items.map(p=>p.id)}/></div>;
}
