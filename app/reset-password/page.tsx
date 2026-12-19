import { ResetPasswordForm } from "@/components/account";
export const metadata={title:"Reset password",robots:{index:false}};
export default async function ResetPassword({searchParams}:{searchParams:Promise<{token?:string;error?:string}>}){
 const {token,error}=await searchParams;
 return <div className="container page auth-page auth-single"><ResetPasswordForm token={token} invalid={Boolean(error)}/></div>;
}
