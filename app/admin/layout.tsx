import { pageUser } from "@/lib/page-auth";
import { AdminTabs } from "@/components/site-nav";
export const metadata={title:{default:"Administration",template:"%s | Nivara Admin"},robots:{index:false,follow:false}};
export default async function AdminLayout({children}:{children:React.ReactNode}){
 await pageUser("/admin",true);
 return <div className="container page admin-page"><div className="page-head"><div><h1>Admin console</h1><p className="muted">Moderate listings, manage users and reference data, and review leads.</p></div></div>
 <AdminTabs tabs={[["/admin","Dashboard"],["/admin/properties","Listings"],["/admin/users","Users"],["/admin/enquiries","Enquiries"],["/admin/reports","Reports"],["/admin/masters","Categories & localities"],["/admin/banners","Banners"],["/admin/settings","Settings"]]}/>{children}</div>;
}
