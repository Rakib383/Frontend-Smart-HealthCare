"use client"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { bookAppointment,
  bookAppointmentWithPayLater,
  type IBookAppointmentPayload,} from "@/services/appointment.services"
import { getAvailableDoctorSchedules } from "@/services/schedule.services"
import type { IDoctor } from "@/types/doctor.types"
import type { IDoctorSchedule } from "@/types/schedule.types"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check } from "lucide-react"
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"
import {DoctorSelectionStep,PaymentReviewStep,TimeSlotSelectionStep,} from "./BookAppointmentSteps"
import {
  getAllDoctors,
  getAvailableDoctorSchedulesQueryKey,
  getBookingErrorMessage,
  isSlotHeldByOther,
  SLOT_POLL_INTERVAL_MS,
  type BookingStep,
  type PaymentChoice,
} from "./appointmentBooking.utils"
import { useAppointmentSlotHold } from "./useAppointmentSlotHold"

const EMPTY_DOCTORS: IDoctor[] = []
const EMPTY_SLOTS: IDoctorSchedule[] = []

const STEP_ITEMS = [
  { number: 1 as const, label: "Doctor" },
  { number: 2 as const, label: "Time" },
  { number: 3 as const, label: "Payment" },
]

const BookAppointment = ({initialDoctorId = "",initialScheduleId = "",currentUserId = "",}: {
  initialDoctorId?: string
  initialScheduleId?: string
  currentUserId?: string
}) => {
  const queryClient = useQueryClient()
  const router = useRouter()

  const [step, setStep] = useState<BookingStep>(
    initialScheduleId && initialDoctorId ? 3 : initialDoctorId ? 2 : 1,
  )
  const [selectedDoctorId, setSelectedDoctorId] = useState(initialDoctorId)
  const [selectedScheduleId, setSelectedScheduleId] = useState(initialScheduleId)
  const [paymentChoice, setPaymentChoice] = useState<PaymentChoice>("PAY_NOW")
  const [bookingError, setBookingError] = useState("")
  const [isRedirecting, setIsRedirecting] = useState(false)

  const handleInitialReserveFailed = useCallback((message: string) => {
    setSelectedScheduleId("")
    setStep(2)
    setBookingError(message)
  }, [])

  const handleHoldExpired = useCallback(() => {
    setSelectedScheduleId("")
    setBookingError("Your 5-minute reservation expired. Please choose an available time again.")
    setStep(2)
  }, [])

  const {
    isReserving,
    holdExpiresAt,
    remainingSeconds,
    reserveSlot,
    releaseHold,
    hasActiveHold,
    markBookingPending,
    markBookingSucceeded,
    markBookingFailed,
  } = useAppointmentSlotHold({
    initialDoctorId,
    initialScheduleId,
    isCountdownActive: step === 3,
    onInitialReserveFailed: handleInitialReserveFailed,
    onHoldExpired: handleHoldExpired,
  })

  const doctorsQuery = useQuery({
    queryKey: ["appointment-booking-doctors"],
    queryFn: getAllDoctors,
    staleTime: 60_000,
  })

  const doctors = doctorsQuery.data ?? EMPTY_DOCTORS
  const selectedDoctor = doctors.find((doctor) => doctor.id === selectedDoctorId)

  const slotsQuery = useQuery({
    queryKey: getAvailableDoctorSchedulesQueryKey(selectedDoctorId),
    queryFn: () => getAvailableDoctorSchedules(selectedDoctorId),
    enabled: Boolean(selectedDoctorId),
    staleTime: 0,
    refetchInterval: selectedDoctorId && (step === 2 || step === 3) ? SLOT_POLL_INTERVAL_MS : false,
    refetchOnWindowFocus: true,
  })

  const slots = slotsQuery.data?.data ?? EMPTY_SLOTS
  const rawSelectedSlot = slots.find((slot) => slot.scheduleId === selectedScheduleId)
  const isSlotTaken = Boolean(rawSelectedSlot && isSlotHeldByOther(rawSelectedSlot, currentUserId))
  const selectedSlot = rawSelectedSlot && !isSlotTaken ? rawSelectedSlot : undefined

  const bookingMutation = useMutation({
    mutationFn: async () => {
      if (!selectedDoctorId || !selectedSlot) {
        throw new Error("Choose a doctor and an available time slot.")
      }

      markBookingPending()
      const payload: IBookAppointmentPayload = {
        doctorId: selectedDoctorId,
        scheduleId: selectedSlot.scheduleId,
      }
      const result = paymentChoice === "PAY_NOW"
        ? await bookAppointment(payload)
        : await bookAppointmentWithPayLater(payload)

      if (!result.success) throw new Error(result.message || "We couldn't book this appointment.")
      return result
    },
    onSuccess: (result) => {
      markBookingSucceeded()
      setIsRedirecting(true)
      void queryClient.invalidateQueries({ queryKey: ["patient-appointments"] })

      if (paymentChoice === "PAY_NOW" && result.data.paymentUrl) {
        window.location.assign(result.data.paymentUrl)
        return
      }

      const bookedAppointmentId =
        result.data?.appointment?.id ??
        (result.data as { id?: string } | undefined)?.id
      const query = new URLSearchParams({ booking_confirmed: "1" })
      if (bookedAppointmentId) query.set("appointment_id", bookedAppointmentId)
      router.replace(`/dashboard/my-appointments?${query.toString()}`)
    },
    onError: async (error) => {
      markBookingFailed()
      setIsRedirecting(false)
      setBookingError(getBookingErrorMessage(error))
      await queryClient.invalidateQueries({
        queryKey: getAvailableDoctorSchedulesQueryKey(selectedDoctorId),
      })
    },
  })

  const chooseDoctor = (doctorId: string) => {
    if (hasActiveHold()) void releaseHold()
    setSelectedDoctorId(doctorId)
    setSelectedScheduleId("")
    setBookingError("")
  }

  const chooseSlot = (scheduleId: string) => {
    const targetSlot = slots.find((slot) => slot.scheduleId === scheduleId)
    if (!targetSlot || isSlotHeldByOther(targetSlot, currentUserId)) return
    setSelectedScheduleId(scheduleId)
    setBookingError("")
  }

  const proceedToPayment = async (scheduleId = selectedScheduleId) => {
    if (!selectedDoctorId || !scheduleId || isReserving) return
    const targetSlot = slots.find((slot) => slot.scheduleId === scheduleId)
    if (!targetSlot || isSlotHeldByOther(targetSlot, currentUserId)) return

    setBookingError("")
    const result = await reserveSlot(selectedDoctorId, scheduleId)

    if (!result.success) {
      setSelectedScheduleId("")
      setBookingError(result.message)
      return
    }

    setSelectedScheduleId(scheduleId)
    setStep(3)
  }

  const goToStep = (nextStep: BookingStep) => {
    if (nextStep === step) return
    if (nextStep === 2 && !selectedDoctor) return
    if (nextStep === 3) {
      if (!selectedSlot) return
      void proceedToPayment(selectedSlot.scheduleId)
      return
    }

    if (step === 3) {
      if (hasActiveHold()) void releaseHold()
      if (!selectedSlot) {
        setSelectedScheduleId("")
        setBookingError("")
      }
    }
    setStep(nextStep)
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Book an appointment</h1>
        <p className="text-sm text-muted-foreground">Complete each step to reserve your visit.</p>
      </header>

      {bookingError && (
        <Alert variant="destructive">
          <AlertDescription>{bookingError}</AlertDescription>
        </Alert>
      )}

      <nav aria-label="Booking progress" className="rounded-xl border bg-background p-3 sm:p-4">
        <ol className="grid grid-cols-3">
          {STEP_ITEMS.map((item, index) => {
            const completed = step > item.number
            const active = step === item.number

            return (
              <li
                key={item.number}
                aria-current={active ? "step" : undefined}
                className="relative flex flex-col items-center"
              >
                {index > 0 && (
                  <span
                    className={`absolute right-1/2 top-4 h-0.5 w-full ${
                      completed || active ? "bg-emerald-600" : "bg-border"
                    }`}
                    aria-hidden="true"
                  />
                )}
                <div className="relative z-10 flex flex-col items-center gap-1.5 select-none">
                  <span
                    className={`flex size-8 items-center justify-center rounded-full text-sm font-semibold ${
                      completed
                        ? "bg-emerald-600 text-white"
                        : active
                          ? "bg-emerald-600 text-white ring-4 ring-emerald-600/15"
                          : "border bg-background text-muted-foreground"
                    }`}
                  >
                    {completed ? <Check className="size-4" aria-hidden="true" /> : item.number}
                  </span>
                  <span className={`text-xs font-medium sm:text-sm ${active ? "text-emerald-700" : "text-muted-foreground"}`}>
                    {item.label}
                  </span>
                </div>
              </li>
            )
          })}
        </ol>
      </nav>

      {step === 1 && (
        <DoctorSelectionStep
          doctors={doctors}
          isLoading={doctorsQuery.isPending}
          isError={doctorsQuery.isError}
          selectedDoctorId={selectedDoctorId}
          onSelectDoctor={chooseDoctor}
          onContinue={() => setStep(2)}
        />
      )}

      {step === 2 && (
        <TimeSlotSelectionStep
          key={selectedDoctorId || "no-doctor"}
          selectedDoctor={selectedDoctor}
          slots={slots}
          isLoading={slotsQuery.isPending}
          isError={slotsQuery.isError}
          currentUserId={currentUserId}
          selectedScheduleId={selectedScheduleId}
          isReserving={isReserving}
          onSelectSlot={chooseSlot}
          onContinue={(scheduleId) => void proceedToPayment(scheduleId)}
          onBack={() => setStep(1)}
        />
      )}

      {step === 3 && (
        <PaymentReviewStep
          isLoading={
            (doctorsQuery.isPending || slotsQuery.isPending) &&
            Boolean(selectedDoctorId && selectedScheduleId)
          }
          isRedirecting={isRedirecting}
          selectedDoctor={selectedDoctor}
          selectedSlot={selectedSlot}
          isSlotTaken={isSlotTaken}
          hold={holdExpiresAt !== null ? { remainingSeconds } : null}
          paymentChoice={paymentChoice}
          isBooking={bookingMutation.isPending}
          onPaymentChoiceChange={setPaymentChoice}
          onBack={() => goToStep(2)}
          onConfirm={() => {
            if (bookingMutation.isPending || isRedirecting) return
            setBookingError("")
            bookingMutation.mutate()
          }}
        />
      )}
    </div>
  )
}

export default BookAppointment
