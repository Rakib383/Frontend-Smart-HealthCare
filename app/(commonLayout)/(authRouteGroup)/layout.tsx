import PublicFooter from "@/components/modules/home/PublicFooter"
import PublicNavbar from "@/components/modules/home/PublicNavbar"

const AuthRouteLayout = ({ children }: { children: React.ReactNode }) => (
  <div className="flex min-h-screen flex-col bg-slate-50">
    <PublicNavbar />
    <main className="flex flex-1 flex-col [&>main]:min-h-0 [&>main]:flex-1">{children}</main>
    <PublicFooter />
  </div>
)

export default AuthRouteLayout
