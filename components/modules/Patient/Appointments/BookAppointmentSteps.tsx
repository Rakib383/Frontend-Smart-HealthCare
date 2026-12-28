"use client"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useIsMobile } from "@/hooks/use-mobile"
import { UserStatus, type IDoctor } from "@/types/doctor.types"
import type { IDoctorSchedule } from "@/types/schedule.types"
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Check,
  Clock,
  CreditCard,
  LoaderCircle,
  MapPin,
  Search,
  Star,
  Wallet,
} from "lucide-react"
import Link from "next/link"
import { useMemo, useState } from "react"
import { SlotStatusLegend } from "./SlotStatusLegend"
import {
  formatCountdown,
  formatFee,
  formatSlot,
  groupSlotsByDate,
  isSlotHeldByOther,
  type PaymentChoice,
} from "./appointmentBooking.utils"

const getDoctorSpecialtyTitles = (doctor: IDoctor): string[] =>
  [
    ...new Set(
      (doctor.specialties ?? []).flatMap((entry) => {
        if (typeof entry === "string") return entry.trim() ? [entry.trim()] : []
        const specialty = entry.specialty
        const title =
          entry.title ??
          entry.specialtyName ??
          entry.name ??
          (typeof specialty === "object" ? specialty?.title : specialty)
        return typeof title === "string" && title.trim() ? [title.trim()] : []
      }),
    ),
  ]

const formatDoctorRole = (doctor: IDoctor): string => {
  const baseRole = doctor.designation || doctor.qualification || ""
  const specialties = getDoctorSpecialtyTitles(doctor)
  if (baseRole && specialties.length > 0) {
    return `${baseRole} (${specialties.join(", ")})`
  }
  return specialties.join(", ") || baseRole
}

const DoctorChoice = ({
  doctor,
  selected,
  onSelect,
  onContinue,
}: {
  doctor: IDoctor
  selected: boolean
  onSelect: () => void
  onContinue: () => void
}) => (
  <article
    className={`overflow-hidden rounded-xl border transition-all ${
      selected
        ? "border-emerald-600 bg-emerald-50/60 shadow-sm"
        : "border-border bg-background hover:border-emerald-400/60 hover:bg-muted/40"
    }`}
  >
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className="w-full p-4 text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 font-semibold text-primary">
          {doctor.profilePhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={doctor.profilePhoto} alt="" className="size-full object-cover" />
          ) : (
            doctor.name.slice(0, 1).toUpperCase()
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold">{doctor.name}</p>
              <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                {formatDoctorRole(doctor)}
              </p>
            </div>
            {selected && (
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                <Check className="size-4" aria-hidden="true" />
              </span>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {doctor.experience !== undefined && <span>{doctor.experience} years experience</span>}
            <span className="inline-flex items-center gap-1">
              <Star className="size-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
              {Number.isFinite(doctor.averageRating) ? doctor.averageRating.toFixed(1) : "New"}
            </span>
            <span className="font-semibold text-foreground">{formatFee(doctor.appointmentFee)}</span>
          </div>
        </div>
      </div>
    </button>

    {selected && (
      <div className="grid grid-cols-2 gap-2 border-t border-emerald-200/80 px-4 py-3">
        <Button
          type="button"
          variant="outline"
          className="w-full bg-background"
          render={
            <Link href={`/consultation/doctor/${encodeURIComponent(doctor.id)}`}>
              See details
            </Link>
          }
        />
        <Button
          type="button"
          className="w-full bg-emerald-700 text-white hover:bg-emerald-800"
          onClick={onContinue}
        >
          Choose time
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    )}
  </article>
)

interface DoctorSelectionStepProps {
  doctors: IDoctor[]
  isLoading: boolean
  isError: boolean
  selectedDoctorId: string
  onSelectDoctor: (doctorId: string) => void
  onContinue: () => void
}

export const DoctorSelectionStep = ({
  doctors,
  isLoading,
  isError,
  selectedDoctorId,
  onSelectDoctor,
  onContinue,
}: DoctorSelectionStepProps) => {
  const [doctorSearch, setDoctorSearch] = useState("")

  const availableDoctors = useMemo(() => {
    const query = doctorSearch.trim().toLowerCase()
    return doctors
      .filter((doctor) => doctor.user?.status === UserStatus.ACTIVE)
      .filter(
        (doctor) =>
          !query ||
          [
            doctor.name,
            doctor.designation,
            doctor.qualification,
            doctor.currentWorkingPlace,
            ...getDoctorSpecialtyTitles(doctor),
          ].some((value) => value?.toLowerCase().includes(query)),
      )
      .sort((left, right) => right.averageRating - left.averageRating)
  }, [doctors, doctorSearch])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Choose a doctor</CardTitle>
        <CardDescription className="hidden sm:block">
          Search active doctors, then continue to available times.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            placeholder="Search name, specialty, or clinic..."
            value={doctorSearch}
            onChange={(event) => setDoctorSearch(event.target.value)}
            className="pl-9"
            aria-label="Search doctors"
          />
        </div>

        {isError ? (
          <Alert variant="destructive">
            <AlertDescription>We couldn&apos;t load doctors right now. Please try again.</AlertDescription>
          </Alert>
        ) : isLoading ? (
          <div className="grid gap-3 md:grid-cols-2" aria-label="Loading doctors">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-32 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : availableDoctors.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center">
            <p className="font-medium">No doctors found</p>
            <p className="mt-1 text-sm text-muted-foreground">Try a different search.</p>
          </div>
        ) : (
          <div className="grid max-h-[32rem] gap-3 overflow-y-auto pr-1 md:grid-cols-2">
            {availableDoctors.map((doctor) => (
              <DoctorChoice
                key={doctor.id}
                doctor={doctor}
                selected={doctor.id === selectedDoctorId}
                onSelect={() => onSelectDoctor(doctor.id)}
                onContinue={onContinue}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

interface TimeSlotSelectionStepProps {
  selectedDoctor?: IDoctor
  slots: IDoctorSchedule[]
  isLoading: boolean
  isError: boolean
  currentUserId: string
  selectedScheduleId: string
  isReserving: boolean
  onSelectSlot: (scheduleId: string) => void
  onContinue: (scheduleId: string) => void
  onBack: () => void
}

export const TimeSlotSelectionStep = ({
  selectedDoctor,
  slots,
  isLoading,
  isError,
  currentUserId,
  selectedScheduleId,
  isReserving,
  onSelectSlot,
  onContinue,
  onBack,
}: TimeSlotSelectionStepProps) => {
  const isMobile = useIsMobile()
  const slotPageSize = isMobile ? 2 : 3
  const [slotPage, setSlotPage] = useState(0)
  const [hasNavigatedSlots, setHasNavigatedSlots] = useState(false)

  const slotsByDate = useMemo(() => groupSlotsByDate(slots), [slots])

  const selectedSlotDateIndex = selectedScheduleId
    ? slotsByDate.findIndex((group) =>
        group.slots.some(
          (slot) =>
            slot.scheduleId === selectedScheduleId &&
            !isSlotHeldByOther(slot, currentUserId),
        ),
      )
    : -1
  const directSlotPage = selectedSlotDateIndex >= 0
    ? Math.floor(selectedSlotDateIndex / slotPageSize)
    : 0
  const slotPageCount = Math.ceil(slotsByDate.length / slotPageSize)
  const effectiveSlotPage = hasNavigatedSlots
    ? Math.min(slotPage, Math.max(0, slotPageCount - 1))
    : directSlotPage
  const visibleSlotsByDate = slotsByDate.slice(
    effectiveSlotPage * slotPageSize,
    (effectiveSlotPage + 1) * slotPageSize,
  )

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-xl">Select a time</CardTitle>
            <CardDescription>
              {selectedDoctor
                ? `Available appointments with ${selectedDoctor.name}`
                : "Choose a doctor first"}
            </CardDescription>
          </div>
          {selectedDoctor && (
            <Badge variant="outline" className="gap-1.5 px-3 py-1.5">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              {formatFee(selectedDoctor.appointmentFee)}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {!selectedDoctor ? (
          <div className="rounded-xl border border-dashed p-8 text-center">
            <p className="text-sm text-muted-foreground">No doctor is selected.</p>
            <Button type="button" variant="outline" className="mt-3" onClick={onBack}>
              Choose a doctor
            </Button>
          </div>
        ) : isError ? (
          <Alert variant="destructive">
            <AlertDescription>We couldn&apos;t load this doctor&apos;s availability. Try again.</AlertDescription>
          </Alert>
        ) : isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Loading appointment times">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="h-20 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : slots.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center">
            <CalendarClock className="mx-auto size-7 text-muted-foreground" aria-hidden="true" />
            <p className="mt-3 font-medium">No upcoming times available</p>
            <p className="mt-1 text-sm text-muted-foreground">Choose another doctor or check back later.</p>
          </div>
        ) : (
          <div className="space-y-5">
            <SlotStatusLegend />

            {visibleSlotsByDate.map((group) => (
              <section key={group.label} className="space-y-2">
                <h3 className="text-sm font-semibold">{group.label}</h3>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {group.slots.map((slot) => {
                    const display = formatSlot(slot)
                    if (!display) return null
                    const heldByOther = isSlotHeldByOther(slot, currentUserId)
                    const selected = !heldByOther && slot.scheduleId === selectedScheduleId
                    return (
                      <article
                        key={slot.scheduleId}
                        className={`overflow-hidden rounded-lg border transition-all ${
                          heldByOther
                            ? "border-amber-300 bg-amber-50/85 text-amber-950"
                            : selected
                              ? "border-emerald-600 bg-emerald-50/70 text-emerald-950 shadow-sm"
                              : "border-border bg-background hover:border-emerald-400/60 hover:bg-muted/40"
                        }`}
                      >
                        <button
                          type="button"
                          aria-pressed={selected}
                          aria-disabled={heldByOther}
                          disabled={heldByOther || isReserving}
                          onClick={() => onSelectSlot(slot.scheduleId)}
                          className={`relative w-full px-3 py-3 text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50 ${
                            heldByOther ? "cursor-not-allowed" : "disabled:cursor-wait"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold">{display.time}</span>
                            {selected ? (
                              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                                <Check className="size-3" aria-hidden="true" />
                              </span>
                            ) : heldByOther ? (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                                <Clock className="size-3" aria-hidden="true" />
                                In process
                              </span>
                            ) : null}
                          </div>
                        </button>
                        {selected && (
                          <div className="border-t border-emerald-200/80 px-3 py-2">
                            <Button
                              type="button"
                              size="sm"
                              disabled={isReserving}
                              className="w-full bg-emerald-700 text-white hover:bg-emerald-800"
                              onClick={() => onContinue(slot.scheduleId)}
                            >
                              {isReserving ? "Reserving..." : "Continue to payment"}
                              <ArrowRight className="size-4" aria-hidden="true" />
                            </Button>
                          </div>
                        )}
                      </article>
                    )
                  })}
                </div>
              </section>
            ))}

            {slotPageCount > 1 && (
              <div className="flex items-center justify-between border-t pt-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={effectiveSlotPage === 0}
                  onClick={() => {
                    setHasNavigatedSlots(true)
                    setSlotPage(Math.max(0, effectiveSlotPage - 1))
                  }}
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Previous
                </Button>
                <span className="text-xs text-muted-foreground">
                  {effectiveSlotPage + 1} of {slotPageCount}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={effectiveSlotPage >= slotPageCount - 1}
                  onClick={() => {
                    setHasNavigatedSlots(true)
                    setSlotPage(Math.min(slotPageCount - 1, effectiveSlotPage + 1))
                  }}
                >
                  Next
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t pt-4">
          <Button type="button" variant="outline" onClick={onBack}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

interface PaymentReviewStepProps {
  isLoading: boolean
  isRedirecting?: boolean
  selectedDoctor?: IDoctor
  selectedSlot?: IDoctorSchedule
  isSlotTaken: boolean
  hold: { remainingSeconds: number } | null
  paymentChoice: PaymentChoice
  isBooking: boolean
  onPaymentChoiceChange: (choice: PaymentChoice) => void
  onBack: () => void
  onConfirm: () => void
}

export const PaymentReviewStep = ({
  isLoading,
  isRedirecting = false,
  selectedDoctor,
  selectedSlot,
  isSlotTaken,
  hold,
  paymentChoice,
  isBooking,
  onPaymentChoiceChange,
  onBack,
  onConfirm,
}: PaymentReviewStepProps) => {
  const canBook = Boolean(selectedDoctor && selectedSlot && !isBooking && !isRedirecting)

  if (isRedirecting) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
          <LoaderCircle className="size-8 animate-spin text-emerald-700" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">
              {paymentChoice === "PAY_NOW"
                ? "Redirecting to secure payment..."
                : "Booking confirmed! Redirecting..."}
            </h2>
            <p className="text-sm text-muted-foreground">
              {paymentChoice === "PAY_NOW"
                ? "Please wait while we open Stripe checkout."
                : "Taking you to My Appointments."}
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Payment</CardTitle>
        <CardDescription>Review your appointment and choose a payment option.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {isLoading ? (
          <div className="space-y-3" aria-label="Loading appointment summary">
            <div className="h-24 animate-pulse rounded-xl bg-muted" />
            <div className="h-24 animate-pulse rounded-xl bg-muted" />
          </div>
        ) : selectedDoctor && selectedSlot ? (
          <>
            {hold && (
              <Alert className="border-amber-300 bg-amber-50/90 text-amber-950">
                <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm">
                    <Clock className="size-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <span>
                      Confirm your booking within{" "}
                      <strong className="font-semibold tabular-nums">
                        {formatCountdown(hold.remainingSeconds)}
                      </strong>{" "}
                      or this slot will be released.
                    </span>
                  </span>
                </AlertDescription>
              </Alert>
            )}

            <div className="grid gap-4 rounded-xl bg-muted/40 p-4 sm:grid-cols-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Doctor</p>
                <p className="mt-1 font-semibold">{selectedDoctor.name}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Date and time</p>
                <p className="mt-1 font-semibold">{formatSlot(selectedSlot)?.date}</p>
                <p className="text-sm text-muted-foreground">{formatSlot(selectedSlot)?.time}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Fee</p>
                <p className="mt-1 text-lg font-semibold">{formatFee(selectedDoctor.appointmentFee)}</p>
              </div>
            </div>

            {selectedDoctor.currentWorkingPlace && (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="size-4" aria-hidden="true" />
                {selectedDoctor.currentWorkingPlace}
              </p>
            )}

            <fieldset className="grid gap-3 sm:grid-cols-2" disabled={isBooking}>
              <legend className="mb-2 text-sm font-medium">Payment method</legend>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                  paymentChoice === "PAY_NOW"
                    ? "border-emerald-600 bg-emerald-50/60"
                    : "border-border hover:border-emerald-400/60"
                }`}
              >
                <input
                  type="radio"
                  name="paymentChoice"
                  value="PAY_NOW"
                  checked={paymentChoice === "PAY_NOW"}
                  onChange={() => onPaymentChoiceChange("PAY_NOW")}
                  className="mt-1 accent-emerald-600"
                />
                <span>
                  <span className="flex items-center gap-2 font-medium">
                    <CreditCard className="size-4 text-emerald-700" aria-hidden="true" />
                    Pay online now
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    Continue to secure card checkout.
                  </span>
                </span>
              </label>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                  paymentChoice === "PAY_LATER"
                    ? "border-emerald-600 bg-emerald-50/60"
                    : "border-border hover:border-emerald-400/60"
                }`}
              >
                <input
                  type="radio"
                  name="paymentChoice"
                  value="PAY_LATER"
                  checked={paymentChoice === "PAY_LATER"}
                  onChange={() => onPaymentChoiceChange("PAY_LATER")}
                  className="mt-1 accent-emerald-600"
                />
                <span>
                  <span className="flex items-center gap-2 font-medium">
                    <Wallet className="size-4 text-emerald-700" aria-hidden="true" />
                    Pay later
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    Reserve now and pay from My Appointments.
                  </span>
                </span>
              </label>
            </fieldset>
          </>
        ) : (
          <Alert variant={isSlotTaken ? "destructive" : "default"}>
            <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span>
                {isSlotTaken
                  ? "This slot is currently in process. Please choose another time."
                  : "Please select a doctor and available time before payment."}
              </span>
              <Button type="button" variant="outline" size="sm" onClick={onBack}>
                Choose another time
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <div className="flex items-center justify-between border-t pt-4">
          <Button type="button" variant="outline" onClick={onBack}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back
          </Button>
          <Button
            type="button"
            className="min-w-44 bg-emerald-700 text-white hover:bg-emerald-800"
            disabled={!canBook}
            onClick={onConfirm}
          >
            {isBooking
              ? "Booking..."
              : paymentChoice === "PAY_NOW"
                ? "Continue to payment"
                : "Confirm appointment"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
