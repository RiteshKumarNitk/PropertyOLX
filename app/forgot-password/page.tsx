import { notFound } from "next/navigation";
import { ForgotPasswordForm } from "@/components/account";
import { authFeatures } from "@/lib/features";
export const metadata={title:"Forgot password",robots:{index:false}};
export default function ForgotPassword(){
 if(!authFeatures().passwordReset)notFound();
 return <div className="container page auth-page auth-single"><ForgotPasswordForm/></div>;
}
