"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
} from "lucide-react"
import { useIsMobile } from "@/hooks/use-mobile"
import type { IDoctorSchedule } from "@/types/schedule.types"

interface DoctorBookingActionsProps {
  doctorId: string
  isLoggedIn: boolean
  schedules: IDoctorSchedule[]
  availabilityError?: boolean
}

const toDate = (value: string | Date) =>
  value instanceof Date ? value : new Date(value)

const formatSlotDate = (iso: string | Date) =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(toDate(iso))

const formatSlotTime = (startIso: string | Date, endIso: string | Date) => {
  const fmt = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  })
  return `${fmt.format(toDate(startIso))} – ${fmt.format(toDate(endIso))}`
}

export default function DoctorBookingActions({
  doctorId,
  isLoggedIn,
  schedules,
  availabilityError = false,
}: DoctorBookingActionsProps) {
  const router = useRouter()
  const isMobile = useIsMobile()
  const slotsPerPage = isMobile ? 2 : 6

  const availableSlots = schedules.filter(
    (slot) =>
      !slot.isBooked &&
      slot.schedule?.startDateTime,
  )

  const [selectedScheduleId, setSelectedScheduleId] = useState<string>(
    availableSlots[0]?.scheduleId ?? "",
  )
  const [page, setPage] = useState(0)

  const hasAvailableSlots = availableSlots.length > 0
  const totalPages = Math.ceil(availableSlots.length / slotsPerPage)
  const currentPage = Math.min(page, Math.max(totalPages - 1, 0))
  const visibleSlots = availableSlots.slice(
    currentPage * slotsPerPage,
    (currentPage + 1) * slotsPerPage,
  )
  const currentSelection = visibleSlots.some(
    (slot) => slot.scheduleId === selectedScheduleId,
  )
    ? selectedScheduleId
    : visibleSlots[0]?.scheduleId ?? ""

  const handleBookAppointment = () => {
    if (!hasAvailableSlots || !currentSelection) return

    if (!isLoggedIn) {
      const redirectPath = `/dashboard/book-appointments?${new URLSearchParams({
        doctorId,
        scheduleId: currentSelection,
      }).toString()}`
      router.push(`/login?redirect=${encodeURIComponent(redirectPath)}`)
      return
    }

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
            hasAvailableSlots
              ? "bg-teal-50 text-teal-700"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          {availabilityError
            ? "Unavailable"
            : hasAvailableSlots
            ? `${availableSlots.length} slot${availableSlots.length === 1 ? "" : "s"} open`
            : "Currently unavailable"}
        </span>
      </div>

      {availabilityError ? (
        <p
          className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          role="alert"
        >
          We couldn&apos;t load this doctor&apos;s availability. Please try again later.
        </p>
      ) : hasAvailableSlots ? (
        <>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {visibleSlots.map((slot) => {
              const isSelected = currentSelection === slot.scheduleId
              const start = slot.schedule!.startDateTime
              const end = slot.schedule!.endDateTime

              return (
                <button
                  key={slot.scheduleId}
                  type="button"
                  onClick={() => setSelectedScheduleId(slot.scheduleId)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                    isSelected
                      ? "border-teal-700 bg-teal-50/70 text-[#142b4a]"
                      : "border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-slate-50"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800">
                    <Calendar className="size-3.5" aria-hidden="true" />
                    {formatSlotDate(start)}
                  </span>
                  <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium">
                    <Clock className="size-3.5 text-slate-400" aria-hidden="true" />
                    {formatSlotTime(start, end)}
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
        <button
          type="button"
          disabled={!hasAvailableSlots || availabilityError}
          onClick={handleBookAppointment}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          Book Appointment
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
        {!isLoggedIn && hasAvailableSlots && !availabilityError ? (
          <p className="mt-2 text-center text-xs text-slate-500">
            You&apos;ll be asked to sign in before completing your booking.
          </p>
        ) : null}
      </div>
    </div>
  )
}
