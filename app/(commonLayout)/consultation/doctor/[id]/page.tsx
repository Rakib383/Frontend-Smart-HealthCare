import Image from "next/image"
import Link from "next/link"
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  Building2,
  MapPin,
  Phone,
  Star,
  Stethoscope,
} from "lucide-react"
import DoctorBookingActions from "@/components/modules/Consultation/DoctorBookingActions"
import PublicFooter from "@/components/modules/home/PublicFooter"
import PublicNavbar from "@/components/modules/home/PublicNavbar"
import { getUserInfo } from "@/services/auth.services"
import { getDoctorById } from "@/services/doctor.services"
import { getAvailableDoctorSchedules } from "@/services/schedule.services"
import type { IDoctorSchedule } from "@/types/schedule.types"

interface DoctorDetailsPageProps {
  params: Promise<{ id: string }>
}

const formatFee = (fee?: number) => {
  if (typeof fee !== "number" || !Number.isFinite(fee)) return "—"
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(fee)
}

export default async function ConsultationDoctorByIdPage({
  params,
}: DoctorDetailsPageProps) {
  const { id } = await params
  const [doctorResponse, schedulesResponse, userInfo] = await Promise.all([
    getDoctorById(id).catch(() => null),
    getAvailableDoctorSchedules(id).catch(() => null),
    getUserInfo(),
  ])

  const doctor = doctorResponse?.data
  if (!doctor) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <PublicNavbar />
        <main className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:px-8">
          <Link
            href="/#doctors"
            className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700 transition-colors hover:text-teal-800"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to Doctors
          </Link>
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <h1 className="text-xl font-bold text-[#142b4a]">
              Doctor profile unavailable
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              We couldn&apos;t load this doctor&apos;s details right now. Please
              make sure the backend server is running and try again.
            </p>
          </div>
        </main>
        <PublicFooter />
      </div>
    )
  }

  const specialties: string[] = (doctor.specialties ?? [])
    .map((item: { specialty?: { title?: string } | string; title?: string }) =>
      typeof item?.specialty === "string"
        ? item.specialty
        : item?.specialty?.title || item?.title || "",
    )
    .filter(Boolean)

  const schedules: IDoctorSchedule[] = schedulesResponse?.data ?? []

  const rating = Number.isFinite(doctor.averageRating)
    ? doctor.averageRating.toFixed(1)
    : "0.0"

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicNavbar />

      <main className="mx-auto max-w-[1200px] px-4 py-4 sm:px-6 sm:py-10 lg:px-8 lg:py-16">
        <Link
          href="/#doctors"
          className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700 transition-colors hover:text-teal-800"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to Doctors
        </Link>

        <div className="mt-4 grid gap-6 sm:mt-6 sm:gap-8 lg:mt-10 lg:grid-cols-[1.2fr_0.9fr]">
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 lg:p-10">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                <div className="relative size-28 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                  <Image
                    src={doctor.profilePhoto || "/images/doctor-placeholder.svg"}
                    alt={doctor.name}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                      <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                      {rating}
                    </span>
                    {specialties.map((spec) => (
                      <span
                        key={spec}
                        className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800"
                      >
                        {spec}
                      </span>
                    ))}
                  </div>

                  <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#142b4a] sm:text-3xl">
                    {doctor.name}
                  </h1>
                  <p className="mt-1 text-sm font-medium text-slate-600">
                    {doctor.designation || "Clinical Specialist"}
                  </p>
                </div>
              </div>

              <div className="mt-8 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2 lg:mt-10 lg:gap-y-6 lg:pt-8">
                <div className="flex items-start gap-3">
                  <Award className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Qualification</p>
                    <p className="text-sm font-semibold text-[#142b4a]">
                      {doctor.qualification || "Not listed"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Stethoscope className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Experience</p>
                    <p className="text-sm font-semibold text-[#142b4a]">
                      {doctor.experience != null ? `${doctor.experience}+ years` : "Not listed"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Building2 className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Current Working Place</p>
                    <p className="text-sm font-semibold text-[#142b4a]">
                      {doctor.currentWorkingPlace || "Not listed"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Address</p>
                    <p className="text-sm font-semibold text-[#142b4a]">
                      {doctor.address || "Not listed"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Contact Number</p>
                    <p className="text-sm font-semibold text-[#142b4a]">
                      {doctor.contactNumber || "Not listed"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <BadgeCheck className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Registration Number</p>
                    <p className="text-sm font-semibold text-[#142b4a]">
                      {doctor.registrationNumber || "Not listed"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Award className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Gender</p>
                    <p className="text-sm font-semibold text-[#142b4a]">
                      {doctor.gender === "MALE" ? "Male" : "Female"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Consultation Fee</p>
                    <p className="text-sm font-semibold text-[#142b4a]">
                      {formatFee(doctor.appointmentFee)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div>
            <DoctorBookingActions
              doctorId={doctor.id}
              isLoggedIn={Boolean(userInfo)}
              currentUserId={typeof userInfo?.id === "string" ? userInfo.id : ""}
              userRole={typeof userInfo?.role === "string" ? userInfo.role : ""}
              schedules={schedules}
              availabilityError={!schedulesResponse?.success}
            />
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  )
}
