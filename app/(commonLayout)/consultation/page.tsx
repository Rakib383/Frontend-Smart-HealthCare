import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query"
import DoctorsList from "@/components/modules/Consultation/DoctorsList"
import PublicFooter from "@/components/modules/home/PublicFooter"
import PublicNavbar from "@/components/modules/home/PublicNavbar"
import { getDoctors } from "@/services/doctor.services"
import { getSpecialties } from "@/services/specialty.services"

const doctorsQueryString = "page=1&limit=12&sortBy=averageRating&sortOrder=desc&user.status=ACTIVE"

const ConsultationPage = async () => {
  const queryClient = new QueryClient()

  await Promise.all([
    queryClient.prefetchQuery({
      queryKey: ["doctors", doctorsQueryString],
      queryFn: () => getDoctors(doctorsQueryString),
    }),
    queryClient.prefetchQuery({
      queryKey: ["consultation-specialties"],
      queryFn: getSpecialties,
    }),
  ])

  return (
    <>
      <PublicNavbar />
      <main className="flex-1 bg-slate-50">
        <HydrationBoundary state={dehydrate(queryClient)}>
          <DoctorsList />
        </HydrationBoundary>
      </main>
      <PublicFooter />
    </>
  )
}

export default ConsultationPage
