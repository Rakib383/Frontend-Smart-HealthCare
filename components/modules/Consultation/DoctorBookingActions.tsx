"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
} from "lucide-react"
import { SlotStatusLegend } from "@/components/modules/Patient/Appointments/SlotStatusLegend"
import {
  formatShortSlotDate,
  formatSlotTimeRange,
  getAvailableDoctorSchedulesQueryKey,
  getSlotReservationErrorMessage,
  isSlotHeldByOther,
  SLOT_POLL_INTERVAL_MS,
} from "@/components/modules/Patient/Appointments/appointmentBooking.utils"
import { useIsMobile } from "@/hooks/use-mobile"
import {
  getAvailableDoctorSchedules,
  reserveAvailableDoctorSchedule,
} from "@/services/schedule.services"
import type { IDoctorSchedule } from "@/types/schedule.types"

interface DoctorBookingActionsProps {
  doctorId: string
  isLoggedIn: boolean
  currentUserId?: string
  userRole?: string
  schedules: IDoctorSchedule[]
  availabilityError?: boolean
}

export default function DoctorBookingActions({
  doctorId,
  isLoggedIn,
  currentUserId = "",
  userRole = "",
  schedules,
  availabilityError = false,
}: DoctorBookingActionsProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const isMobile = useIsMobile()
  const slotsPerPage = isMobile ? 2 : 6

  const schedulesQuery = useQuery({
    queryKey: getAvailableDoctorSchedulesQueryKey(doctorId),
    queryFn: () => getAvailableDoctorSchedules(doctorId),
    initialData: availabilityError
      ? undefined
      : { success: true, message: "", data: schedules },
    refetchInterval: SLOT_POLL_INTERVAL_MS,
    refetchOnWindowFocus: true,
    staleTime: 0,
  })

  const liveSchedules = schedulesQuery.data?.data ?? schedules
  const hasLoadError = availabilityError && !schedulesQuery.data?.success

  const availableSlots = liveSchedules.filter(
    (slot) =>
      !slot.isBooked &&
      slot.schedule?.startDateTime,
  )
  const selectableSlots = availableSlots.filter(
    (slot) => !isSlotHeldByOther(slot, currentUserId),
  )

  const [selectedScheduleId, setSelectedScheduleId] = useState<string>(
    selectableSlots[0]?.scheduleId ?? "",
  )
  const [page, setPage] = useState(0)
  const [isReserving, setIsReserving] = useState(false)
  const [isRedirecting, setIsRedirecting] = useState(false)
  const [bookingError, setBookingError] = useState("")

  const hasAvailableSlots = availableSlots.length > 0
  const hasSelectableSlots = selectableSlots.length > 0
  const totalPages = Math.ceil(availableSlots.length / slotsPerPage)
  const currentPage = Math.min(page, Math.max(totalPages - 1, 0))
  const visibleSlots = availableSlots.slice(
    currentPage * slotsPerPage,
    (currentPage + 1) * slotsPerPage,
  )
  const currentSelection = visibleSlots.some(
    (slot) =>
      slot.scheduleId === selectedScheduleId &&
      !isSlotHeldByOther(slot, currentUserId),
  )
    ? selectedScheduleId
    : visibleSlots.find((slot) => !isSlotHeldByOther(slot, currentUserId))?.scheduleId ?? ""

  const isNonPatientUser = isLoggedIn && userRole !== "PATIENT"

  const handleBookAppointment = async () => {
    if (isNonPatientUser || !hasSelectableSlots || !currentSelection || isReserving || isRedirecting) return

    if (!isLoggedIn) {
      setIsRedirecting(true)
      const redirectPath = `/dashboard/book-appointments?${new URLSearchParams({
        doctorId,
        scheduleId: currentSelection,
      }).toString()}`
      router.push(`/login?redirect=${encodeURIComponent(redirectPath)}`)
      return
    }

    setBookingError("")

    if (userRole === "PATIENT") {
      setIsReserving(true)
      const result = await reserveAvailableDoctorSchedule(doctorId, currentSelection)

      if (!result.success) {
        setIsReserving(false)
        setBookingError(getSlotReservationErrorMessage(result.message, result.statusCode))
        await queryClient.invalidateQueries({
          queryKey: getAvailableDoctorSchedulesQueryKey(doctorId),
        })
        return
      }
    }

    setIsRedirecting(true)
    const params = new URLSearchParams({ doctorId, scheduleId: currentSelection })
    router.push(`/dashboard/book-appointments?${params.toString()}`)
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:p-8">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-[#142b4a]">
          Upcoming Available Timeslots
        </h2>
        <span
          className={`rounded-full px-3 py-1 text-center text-xs font-semibold ${
            hasLoadError || !hasAvailableSlots
              ? "bg-slate-100 text-slate-500"
              : hasSelectableSlots
                ? "bg-teal-50 text-teal-700"
                : "bg-amber-100 text-amber-900"
          }`}
        >
          {hasLoadError
            ? "Unavailable"
            : !hasAvailableSlots
              ? "Currently unavailable"
              : hasSelectableSlots
                ? `${selectableSlots.length} slot${selectableSlots.length === 1 ? "" : "s"} available`
                : "All slots in process"}
        </span>
      </div>

      {bookingError ? (
        <p
          className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950"
          role="alert"
        >
          {bookingError}
        </p>
      ) : null}

      {hasLoadError ? (
        <p
          className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          role="alert"
        >
          We couldn&apos;t load this doctor&apos;s availability. Please try again later.
        </p>
      ) : hasAvailableSlots ? (
        <>
          <SlotStatusLegend variant="compact" className="mt-4" />

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {visibleSlots.map((slot) => {
              const heldByOther = isSlotHeldByOther(slot, currentUserId)
              const isSelected = !heldByOther && currentSelection === slot.scheduleId
              const start = slot.schedule!.startDateTime
              const end = slot.schedule!.endDateTime

              return (
                <button
                  key={slot.scheduleId}
                  type="button"
                  disabled={heldByOther}
                  aria-disabled={heldByOther}
                  onClick={() => {
                    if (heldByOther) return
                    setBookingError("")
                    setSelectedScheduleId(slot.scheduleId)
                  }}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                    heldByOther
                      ? "cursor-not-allowed border-amber-300 bg-amber-50/85 text-amber-950"
                      : isSelected
                        ? "border-emerald-600 bg-emerald-50/75 text-[#142b4a]"
                        : "border-slate-200 bg-white text-slate-700 hover:border-emerald-400/70 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        heldByOther ? "text-amber-900" : isSelected ? "text-emerald-800" : "text-teal-800"
                      }`}
                    >
                      <Calendar className="size-3.5" aria-hidden="true" />
                      {formatShortSlotDate(start)}
                    </span>
                    {heldByOther ? (
                      <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                        In process
                      </span>
                    ) : null}
                  </div>
                  <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium">
                    <Clock
                      className={`size-3.5 ${
                        heldByOther ? "text-amber-700" : isSelected ? "text-emerald-600" : "text-slate-400"
                      }`}
                      aria-hidden="true"
                    />
                    {formatSlotTimeRange(start, end)}
                  </span>
                </button>
              )
            })}
          </div>
          {totalPages > 1 ? (
            <nav
              className="mt-4 flex items-center justify-between gap-3"
              aria-label="Available timeslot pages"
            >
              <button
                type="button"
                aria-label="Show previous timeslots"
                onClick={() => setPage(currentPage - 1)}
                disabled={currentPage === 0}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Previous</span>
              </button>
              <span className="text-xs font-medium text-slate-500" aria-live="polite">
                Page {currentPage + 1} of {totalPages}
              </span>
              <button
                type="button"
                aria-label="Show next timeslots"
                onClick={() => setPage(currentPage + 1)}
                disabled={currentPage >= totalPages - 1}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </nav>
          ) : null}
        </>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          This doctor isn&apos;t available right now. Please check back later.
        </p>
      )}

      <div className="mt-6">
        {isNonPatientUser ? (
          <p
            className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-center text-xs font-medium text-amber-950"
            role="status"
          >
            To book an appointment, please sign in or register with a patient account.
          </p>
        ) : null}
        <button
          type="button"
          disabled={!currentSelection || hasLoadError || isReserving || isRedirecting || isNonPatientUser}
          onClick={() => void handleBookAppointment()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          {isRedirecting ? "Redirecting..." : isReserving ? "Reserving slot..." : "Book Appointment"}
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
        {!isLoggedIn && hasAvailableSlots && !hasLoadError ? (
          <p className="mt-2 text-center text-xs text-slate-500">
            You&apos;ll be asked to sign in before completing your booking.
          </p>
        ) : null}
      </div>
    </div>
  )
}
