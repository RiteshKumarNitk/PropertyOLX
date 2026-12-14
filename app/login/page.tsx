import { AuthForm } from "@/components/account";
export const metadata={title:"Sign in",robots:{index:false}};
export default async function Login({searchParams}:{searchParams:Promise<{next?:string;mode?:string}>}){
 const {next,mode}=await searchParams;
 return <div className="container page"><AuthForm initialRegister={mode==="register"} next={next&&/^\/(?![\/\\])/.test(next)?next:"/dashboard"}/></div>;
}
