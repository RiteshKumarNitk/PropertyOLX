import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { currentUser } from "./auth";
export async function pageUser(next:string,admin=false){
 const user=await currentUser(await headers());
 if(!user)redirect("/login?next="+encodeURIComponent(next));
 if(admin&&user.role!=="ADMIN")notFound();
 return user;
}
