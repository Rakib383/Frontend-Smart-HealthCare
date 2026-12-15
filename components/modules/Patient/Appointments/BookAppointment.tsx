"use client"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  bookAppointment,
  bookAppointmentWithPayLater,
  type IBookAppointmentPayload,
} from "@/services/appointment.services"
import { getDoctors } from "@/services/doctor.services"
import { getAvailableDoctorSchedules } from "@/services/schedule.services"
import { useIsMobile } from "@/hooks/use-mobile"
import { UserStatus, type IDoctor } from "@/types/doctor.types"
import type { IDoctorSchedule } from "@/types/schedule.types"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { format } from "date-fns"
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  CreditCard,
  MapPin,
  Search,
  Star,
  Wallet,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"

type PaymentChoice = "PAY_NOW" | "PAY_LATER"
type BookingStep = 1 | 2 | 3

const EMPTY_DOCTORS: IDoctor[] = []
const EMPTY_SLOTS: IDoctorSchedule[] = []

const formatFee = (fee: number) =>
  new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" }).format(fee)

const getAllDoctors = async () => {
  const doctors: IDoctor[] = []
  let page = 1

  while (true) {
    const response = await getDoctors(`page=${page}&limit=100`)
    doctors.push(...response.data)
    if (!response.meta || page >= response.meta.totalPages) return doctors
    page += 1
  }
}

const formatSlot = (slot: IDoctorSchedule) => {
  const start = new Date(slot.schedule.startDateTime)
  const end = new Date(slot.schedule.endDateTime)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null

  return {
    dateKey: format(start, "yyyy-MM-dd"),
    date: format(start, "EEEE, MMMM d"),
    time: `${format(start, "h:mm a")} – ${format(end, "h:mm a")}`,
  }
}

const getBookingErrorMessage = (error: unknown) => {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    const message = error.response?.data?.message
    if (message?.toLowerCase().includes("no longer available")) {
      return "That time was just booked. Please choose another available slot."
    }
    return message ?? "We couldn't book this appointment. Please try again."
  }
  return error instanceof Error ? error.message : "We couldn't book this appointment. Please try again."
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
        ? "border-primary bg-primary/5 shadow-sm"
        : "border-border bg-background hover:border-primary/40 hover:bg-muted/40"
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
              <p className="mt-0.5 truncate text-sm text-muted-foreground">
                {doctor.designation || doctor.qualification}
              </p>
            </div>
            {selected && (
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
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
      <div className="grid grid-cols-2 gap-2 border-t px-4 py-3">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          render={
            <Link href={`/consultation/doctor/${encodeURIComponent(doctor.id)}`}>
              See details
            </Link>
          }
        />
        <Button type="button" className="w-full" onClick={onContinue}>
          Choose time
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    )}
  </article>
)

const BookAppointment = ({
  initialDoctorId = "",
  initialScheduleId = "",
}: {
  initialDoctorId?: string
  initialScheduleId?: string
}) => {
  const queryClient = useQueryClient()
  const [step, setStep] = useState<BookingStep>(
    initialScheduleId && initialDoctorId ? 3 : initialDoctorId ? 2 : 1,
  )
  const [doctorSearch, setDoctorSearch] = useState("")
  const [selectedDoctorId, setSelectedDoctorId] = useState(initialDoctorId)
  const [selectedScheduleId, setSelectedScheduleId] = useState(initialScheduleId)
  const [paymentChoice, setPaymentChoice] = useState<PaymentChoice>("PAY_NOW")
  const [bookingError, setBookingError] = useState("")
  const [bookingSuccess, setBookingSuccess] = useState("")
  const [payLaterConfirmation, setPayLaterConfirmation] = useState<string | null>(null)
  const [slotPage, setSlotPage] = useState(0)
  const [hasNavigatedSlots, setHasNavigatedSlots] = useState(false)
  const isMobile = useIsMobile()
  const slotPageSize = isMobile ? 2 : 3

  useEffect(() => {
    if (!payLaterConfirmation) return
    const timeoutId = window.setTimeout(() => setPayLaterConfirmation(null), 5000)
    return () => window.clearTimeout(timeoutId)
  }, [payLaterConfirmation])

  const doctorsQuery = useQuery({
    queryKey: ["appointment-booking-doctors"],
    queryFn: getAllDoctors,
    staleTime: 60_000,
  })

  const doctors = doctorsQuery.data ?? EMPTY_DOCTORS
  const availableDoctors = useMemo(() => {
    const query = doctorSearch.trim().toLowerCase()
    return doctors
      .filter((doctor) => doctor.user?.status === UserStatus.ACTIVE)
      .filter((doctor) => !query || [
        doctor.name,
        doctor.designation,
        doctor.qualification,
        doctor.currentWorkingPlace,
      ].some((value) => value?.toLowerCase().includes(query)))
      .sort((left, right) => right.averageRating - left.averageRating)
  }, [doctors, doctorSearch])

  const selectedDoctor = doctors.find((doctor) => doctor.id === selectedDoctorId)

  const slotsQuery = useQuery({
    queryKey: ["available-doctor-schedules", selectedDoctorId],
    queryFn: () => getAvailableDoctorSchedules(selectedDoctorId),
    enabled: Boolean(selectedDoctorId),
    staleTime: 30_000,
  })

  const slots = slotsQuery.data?.data ?? EMPTY_SLOTS
  const selectedSlot = slots.find((slot) => slot.scheduleId === selectedScheduleId)
  const sortedSlots = useMemo(
    () => [...slots].sort((left, right) =>
      new Date(left.schedule.startDateTime).getTime() -
      new Date(right.schedule.startDateTime).getTime()
    ),
    [slots],
  )

  const slotsByDate = useMemo(() => {
    const grouped = new Map<string, { label: string; slots: IDoctorSchedule[] }>()
    sortedSlots.forEach((slot) => {
      const display = formatSlot(slot)
      if (!display) return
      const group = grouped.get(display.dateKey) ?? { label: display.date, slots: [] }
      group.slots.push(slot)
      grouped.set(display.dateKey, group)
    })
    return Array.from(grouped.values())
  }, [sortedSlots])

  const selectedSlotDateIndex = selectedSlot
    ? slotsByDate.findIndex((group) => group.slots.some((slot) => slot.scheduleId === selectedSlot.scheduleId))
    : -1
  const directSlotPage = selectedSlotDateIndex >= 0
    ? Math.floor(selectedSlotDateIndex / slotPageSize)
    : 0
  const effectiveSlotPage = hasNavigatedSlots
    ? Math.min(slotPage, Math.max(0, Math.ceil(slotsByDate.length / slotPageSize) - 1))
    : directSlotPage
  const slotPageCount = Math.ceil(slotsByDate.length / slotPageSize)
  const visibleSlotsByDate = slotsByDate.slice(
    effectiveSlotPage * slotPageSize,
    (effectiveSlotPage + 1) * slotPageSize,
  )

  const bookingMutation = useMutation({
    mutationFn: async () => {
      if (!selectedDoctorId || !selectedScheduleId) {
        throw new Error("Choose a doctor and an available time slot.")
      }

      const payload: IBookAppointmentPayload = {
        doctorId: selectedDoctorId,
        scheduleId: selectedScheduleId,
      }
      const result = paymentChoice === "PAY_NOW"
        ? await bookAppointment(payload)
        : await bookAppointmentWithPayLater(payload)

      if (!result.success) throw new Error(result.message || "We couldn't book this appointment.")
      return result
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["patient-appointments"] })
      await queryClient.invalidateQueries({ queryKey: ["available-doctor-schedules", selectedDoctorId] })

      if (paymentChoice === "PAY_NOW" && result.data.paymentUrl) {
        window.location.assign(result.data.paymentUrl)
        return
      }

      if (paymentChoice === "PAY_NOW") {
        setBookingSuccess("Your appointment is booked. Payment checkout wasn't available, but you can pay from My Appointments.")
      } else {
        setPayLaterConfirmation(
          `Your appointment with ${selectedDoctor?.name ?? "your doctor"} is confirmed. You can pay later from My Appointments.`,
        )
      }
      setSelectedScheduleId("")
      setStep(1)
    },
    onError: async (error) => {
      setBookingError(getBookingErrorMessage(error))
      await queryClient.invalidateQueries({ queryKey: ["available-doctor-schedules", selectedDoctorId] })
    },
  })

  const chooseDoctor = (doctorId: string) => {
    setSelectedDoctorId(doctorId)
    setSelectedScheduleId("")
    setSlotPage(0)
    setHasNavigatedSlots(false)
    setBookingError("")
    setBookingSuccess("")
  }

  const chooseSlot = (scheduleId: string) => {
    setSelectedScheduleId(scheduleId)
    setBookingError("")
  }

  const goToStep = (nextStep: BookingStep) => {
    if (nextStep === 2 && !selectedDoctor) return
    if (nextStep === 3 && !selectedSlot) return
    setStep(nextStep)
  }

  const canBook = Boolean(selectedDoctor && selectedSlot && !bookingMutation.isPending)
  const stepItems = [
    { number: 1 as const, label: "Doctor" },
    { number: 2 as const, label: "Time" },
    { number: 3 as const, label: "Payment" },
  ]

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Dialog
        open={Boolean(payLaterConfirmation)}
        onOpenChange={(open) => {
          if (!open) setPayLaterConfirmation(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="items-center border-b-0 px-8 pt-8 text-center">
            <span className="mb-2 flex size-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="size-9" aria-hidden="true" />
            </span>
            <DialogTitle className="text-xl">Appointment booked!</DialogTitle>
            <DialogDescription>{payLaterConfirmation}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="justify-center">
            <Button className="w-full" onClick={() => setPayLaterConfirmation(null)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Book an appointment</h1>
        <p className="text-sm text-muted-foreground">Complete each step to reserve your visit.</p>
      </header>

      {bookingError && (
        <Alert variant="destructive">
          <AlertDescription>{bookingError}</AlertDescription>
        </Alert>
      )}
      {bookingSuccess && (
        <Alert>
          <CheckCircle2 aria-hidden="true" />
          <AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{bookingSuccess}</span>
            <Link href="/dashboard/my-appointments" className="font-medium underline underline-offset-4">
              View my appointments
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <nav aria-label="Booking progress" className="rounded-xl border bg-background p-3 sm:p-4">
        <ol className="grid grid-cols-3">
          {stepItems.map((item, index) => {
            const completed = step > item.number
            const active = step === item.number
            const accessible =
              item.number === 1 ||
              (item.number === 2 && Boolean(selectedDoctor)) ||
              (item.number === 3 && Boolean(selectedSlot))

            return (
              <li key={item.number} className="relative flex flex-col items-center">
                {index > 0 && (
                  <span
                    className={`absolute right-1/2 top-4 h-0.5 w-full ${
                      completed || active ? "bg-primary" : "bg-border"
                    }`}
                    aria-hidden="true"
                  />
                )}
                <button
                  type="button"
                  disabled={!accessible}
                  onClick={() => goToStep(item.number)}
                  className="relative z-10 flex flex-col items-center gap-1.5 disabled:cursor-default"
                >
                  <span
                    className={`flex size-8 items-center justify-center rounded-full text-sm font-semibold ${
                      completed
                        ? "bg-primary text-primary-foreground"
                        : active
                          ? "bg-primary text-primary-foreground ring-4 ring-primary/10"
                          : "border bg-background text-muted-foreground"
                    }`}
                  >
                    {completed ? <Check className="size-4" aria-hidden="true" /> : item.number}
                  </span>
                  <span className={`text-xs font-medium sm:text-sm ${active ? "text-primary" : "text-muted-foreground"}`}>
                    {item.label}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Choose a doctor</CardTitle>
            <CardDescription>Search active doctors, then continue to available times.</CardDescription>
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

            {doctorsQuery.isError ? (
              <Alert variant="destructive">
                <AlertDescription>We couldn&apos;t load doctors right now. Please try again.</AlertDescription>
              </Alert>
            ) : doctorsQuery.isPending ? (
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
                    onSelect={() => chooseDoctor(doctor.id)}
                    onContinue={() => setStep(2)}
                  />
                ))}
              </div>
            )}

          </CardContent>
        </Card>
      )}

      {step === 2 && (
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
                <Button type="button" variant="outline" className="mt-3" onClick={() => setStep(1)}>
                  Choose a doctor
                </Button>
              </div>
            ) : slotsQuery.isError ? (
              <Alert variant="destructive">
                <AlertDescription>We couldn&apos;t load this doctor&apos;s availability. Try again.</AlertDescription>
              </Alert>
            ) : slotsQuery.isPending ? (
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
                {visibleSlotsByDate.map((group) => (
                  <section key={group.label} className="space-y-2">
                    <h3 className="text-sm font-semibold">{group.label}</h3>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {group.slots.map((slot) => {
                        const display = formatSlot(slot)
                        if (!display) return null
                        const selected = slot.scheduleId === selectedScheduleId
                        return (
                          <article
                            key={slot.scheduleId}
                            className={`overflow-hidden rounded-lg border transition-all ${
                              selected
                                ? "border-primary bg-primary/5 shadow-sm"
                                : "border-border hover:border-primary/40 hover:bg-muted/40"
                            }`}
                          >
                            <button
                              type="button"
                              aria-pressed={selected}
                              onClick={() => chooseSlot(slot.scheduleId)}
                              className="relative w-full px-3 py-3 text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50"
                            >
                              {selected && (
                                <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                  <Check className="size-3" aria-hidden="true" />
                                </span>
                              )}
                              <span className="block pr-7 text-sm font-semibold">{display.time}</span>
                            </button>
                            {selected && (
                              <div className="border-t px-3 py-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  className="w-full"
                                  onClick={() => setStep(3)}
                                >
                                  Continue to payment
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
              <Button type="button" variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Payment</CardTitle>
            <CardDescription>Review your appointment and choose a payment option.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {selectedDoctor && selectedSlot ? (
              <>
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

                <fieldset className="grid gap-3 sm:grid-cols-2" disabled={bookingMutation.isPending}>
                  <legend className="mb-2 text-sm font-medium">Payment method</legend>
                  <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
                    paymentChoice === "PAY_NOW" ? "border-primary bg-primary/5" : "border-border"
                  }`}>
                    <input
                      type="radio"
                      name="paymentChoice"
                      value="PAY_NOW"
                      checked={paymentChoice === "PAY_NOW"}
                      onChange={() => setPaymentChoice("PAY_NOW")}
                      className="mt-1 accent-primary"
                    />
                    <span>
                      <span className="flex items-center gap-2 font-medium">
                        <CreditCard className="size-4 text-primary" aria-hidden="true" />
                        Pay online now
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        Continue to secure card checkout.
                      </span>
                    </span>
                  </label>
                  <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
                    paymentChoice === "PAY_LATER" ? "border-primary bg-primary/5" : "border-border"
                  }`}>
                    <input
                      type="radio"
                      name="paymentChoice"
                      value="PAY_LATER"
                      checked={paymentChoice === "PAY_LATER"}
                      onChange={() => setPaymentChoice("PAY_LATER")}
                      className="mt-1 accent-primary"
                    />
                    <span>
                      <span className="flex items-center gap-2 font-medium">
                        <Wallet className="size-4 text-primary" aria-hidden="true" />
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
              <Alert>
                <AlertDescription>Please select a doctor and time before payment.</AlertDescription>
              </Alert>
            )}

            <div className="flex items-center justify-between border-t pt-4">
              <Button type="button" variant="outline" onClick={() => setStep(2)}>
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back
              </Button>
              <Button
                type="button"
                className="min-w-44"
                disabled={!canBook}
                onClick={() => {
                  setBookingError("")
                  setBookingSuccess("")
                  bookingMutation.mutate()
                }}
              >
                {bookingMutation.isPending
                  ? "Booking..."
                  : paymentChoice === "PAY_NOW"
                    ? "Continue to payment"
                    : "Confirm appointment"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default BookAppointment
