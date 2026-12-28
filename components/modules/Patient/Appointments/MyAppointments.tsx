"use client"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "@/components/ui/toast"
import {
  getMyAppointments,
  initiateAppointmentPayment,
  verifyAppointmentPayment,
  type AppointmentPaymentStatus,
  type AppointmentStatus,
  type IPatientAppointment,
} from "@/services/appointment.services"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createReview, updateReview } from "@/services/review.services"
import axios from "axios"
import { format } from "date-fns"
import { CalendarClock, CalendarPlus, CheckCircle2, Clock3, CreditCard, LoaderCircle, RefreshCw, Star } from "lucide-react"
import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"

const EMPTY_APPOINTMENTS: IPatientAppointment[] = []

const statusLabels: Record<AppointmentStatus, string> = {
  SCHEDULED: "Scheduled",
  INPROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELED: "Canceled",
}

const getErrorMessage = (error: unknown) => {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    const message = error.response?.data?.message
    if (message?.toLowerCase().includes("already completed")) {
      return "This appointment can no longer be paid online."
    }
    return message ?? "We couldn't complete the request. Please try again."
  }
  return "We couldn't complete the request. Please try again."
}

const getStatusClassName = (status: AppointmentStatus) => {
  if (status === "COMPLETED") return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
  if (status === "INPROGRESS") return "border-blue-500/30 bg-blue-500/10 text-blue-700"
  if (status === "CANCELED") return "border-muted-foreground/30 bg-muted text-muted-foreground"
  return "border-amber-500/30 bg-amber-500/10 text-amber-700"
}

const getPaymentClassName = (status: AppointmentPaymentStatus) =>
  status === "PAID"
    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
    : "border-amber-500/30 bg-amber-500/10 text-amber-700"

const formatAppointmentDate = (value: string | Date) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "Date unavailable" : format(date, "EEE, MMM d, yyyy")
}

const formatAppointmentTime = (appointment: IPatientAppointment) => {
  const start = new Date(appointment.schedule.startDateTime)
  const end = new Date(appointment.schedule.endDateTime)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "Time unavailable"
  return `${format(start, "h:mm a")} – ${format(end, "h:mm a")}`
}

const formatFee = (fee: number) =>
  new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" }).format(fee)

const MyAppointments = ({
  paymentCancelled,
  paymentSuccess,
  bookingConfirmed,
  paymentAppointmentId,
  paymentId,
  checkoutSessionId,
}: {
  paymentCancelled: boolean
  paymentSuccess: boolean
  bookingConfirmed: boolean
  paymentAppointmentId: string | null
  paymentId: string | null
  checkoutSessionId: string | null
}) => {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<"ALL" | AppointmentStatus>("ALL")
  const [paymentError, setPaymentError] = useState("")
  const [reviewAppointment, setReviewAppointment] = useState<IPatientAppointment | null>(null)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewComment, setReviewComment] = useState("")
  const [reviewError, setReviewError] = useState("")
  const [isPaymentModalDismissed, setIsPaymentModalDismissed] = useState(false)
  const [isBookingModalDismissed, setIsBookingModalDismissed] = useState(false)
  const [isRedirectingPayment, setIsRedirectingPayment] = useState(false)
  const paymentConfirmationStartedAt = useRef<number | null>(null)
  useEffect(() => {
    paymentConfirmationStartedAt.current = paymentSuccess ? Date.now() : null
  }, [paymentSuccess])
  const appointmentsQuery = useQuery({
    queryKey: ["patient-appointments"],
    queryFn: getMyAppointments,
    refetchInterval: (query) => {
      if (!paymentSuccess || !paymentAppointmentId) return false
      if (
        paymentConfirmationStartedAt.current !== null
        && Date.now() - paymentConfirmationStartedAt.current >= 30000
      ) return false
      const appointment = query.state.data?.data.find((item) => item.id === paymentAppointmentId)
      return appointment?.paymentStatus === "PAID" ? false : 2000
    },
  })
  const refetchAppointments = appointmentsQuery.refetch
  const paymentVerificationQuery = useQuery({
    queryKey: ["payment-session-verification", paymentAppointmentId, paymentId, checkoutSessionId],
    queryFn: () => verifyAppointmentPayment({
      appointmentId: paymentAppointmentId!,
      sessionId: checkoutSessionId ?? undefined,
      paymentId: paymentId ?? undefined,
    }),
    enabled: paymentSuccess && Boolean(paymentAppointmentId),
    refetchOnMount: "always",
    refetchInterval: (query) => {
      if (query.state.data?.data.paymentStatus === "PAID") return false
      if (!checkoutSessionId) return false
      if (
        paymentConfirmationStartedAt.current !== null
        && Date.now() - paymentConfirmationStartedAt.current >= 30000
      ) return false
      return 2000
    },
  })
  useEffect(() => {
    if (paymentVerificationQuery.data?.data.paymentStatus === "PAID") {
      void refetchAppointments()
    }
  }, [paymentVerificationQuery.data?.data.paymentStatus, refetchAppointments])

  const appointments = appointmentsQuery.data?.data ?? EMPTY_APPOINTMENTS
  const paymentConfirmation = paymentAppointmentId
    ? appointments.find((appointment) => appointment.id === paymentAppointmentId)
    : undefined
  const counts = useMemo(() => ({
    total: appointments.length,
    upcoming: appointments.filter(
      (appointment) =>
        appointment.status === "SCHEDULED",
    ).length,
    completed: appointments.filter((appointment) => appointment.status === "COMPLETED").length,
    unpaid: appointments.filter(
      (appointment) =>
        appointment.paymentStatus === "UNPAID"
        && appointment.status !== "CANCELED",
    ).length,
  }), [appointments])

  const filteredAppointments = useMemo(() => {
    const term = search.trim().toLowerCase()
    return appointments
      .filter((appointment) => statusFilter === "ALL" || appointment.status === statusFilter)
      .filter((appointment) => !term || appointment.doctor.name.toLowerCase().includes(term))
      .sort((left, right) => {
        if ((paymentSuccess || bookingConfirmed) && paymentAppointmentId) {
          if (left.id === paymentAppointmentId) return -1
          if (right.id === paymentAppointmentId) return 1
        }
        return new Date(left.schedule.startDateTime).getTime() - new Date(right.schedule.startDateTime).getTime()
      })
  }, [appointments, search, statusFilter, paymentSuccess, bookingConfirmed, paymentAppointmentId])

  const openReviewDialog = (appointment: IPatientAppointment) => {
    const existingReview = appointment.review
    setReviewAppointment(appointment)
    setReviewRating(existingReview?.rating ?? 5)
    setReviewComment(existingReview?.comment ?? "")
    setReviewError("")
  }

  const reviewMutation = useMutation({
    mutationFn: () => {
      if (!reviewAppointment) throw new Error("Select an appointment to review.")
      if (!reviewComment.trim()) throw new Error("Please add a written review.")

      const existingReview = reviewAppointment.review
      const payload = {
        rating: reviewRating,
        comment: reviewComment.trim(),
      }

      return existingReview
        ? updateReview(existingReview.id, payload)
        : createReview({
            appointmentId: reviewAppointment.id,
            ...payload,
          })
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["patient-appointments"] }),
        queryClient.invalidateQueries({ queryKey: ["doctor-reviews"] }),
      ])
      setReviewAppointment(null)
      setReviewError("")
      toast.add({
        title: "Review saved",
        description: "Thank you for sharing your experience.",
        type: "success",
        timeout: 6000,
      })
    },
    onError: (error) => setReviewError(getErrorMessage(error)),
  })

  const paymentMutation = useMutation({
    mutationFn: initiateAppointmentPayment,
    onSuccess: (result) => {
      if (!result.success || !result.data?.paymentUrl) {
        setPaymentError(result.message || "A payment link is not available right now.")
        return
      }
      setIsRedirectingPayment(true)
      window.location.assign(result.data.paymentUrl)
    },
    onError: (error) => {
      setIsRedirectingPayment(false)
      setPaymentError(getErrorMessage(error))
    },
  })

  const summary = [
    { label: "All appointments", value: counts.total, icon: CalendarClock },
    { label: "Scheduled", value: counts.upcoming, icon: Clock3 },
    { label: "Completed", value: counts.completed, icon: CheckCircle2 },
    { label: "Awaiting payment", value: counts.unpaid, icon: CreditCard },
  ]

  const isPaymentSuccessModalOpen = paymentSuccess && !isPaymentModalDismissed
  const isBookingConfirmedModalOpen = bookingConfirmed && !paymentSuccess && !isBookingModalDismissed
  const isPaymentConfirmed = paymentConfirmation?.paymentStatus === "PAID"

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">My appointments</h1>
          <p className="text-sm text-muted-foreground">
            View your upcoming visits, appointment history, and payment status.
          </p>
        </div>
        <Button render={<Link href="/dashboard/book-appointments" />} className="hidden w-full sm:inline-flex sm:w-auto">
          <CalendarPlus aria-hidden="true" />
          Book an appointment
        </Button>
      </header>

      {paymentCancelled && (
        <Alert>
          <AlertDescription>
            Checkout was canceled. Your appointment is still listed below, and you can try paying again.
          </AlertDescription>
        </Alert>
      )}
      {paymentSuccess && (
        <Alert>
          <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {paymentConfirmation?.paymentStatus === "PAID"
                ? "Appointment booked and payment complete. Your confirmed appointment is highlighted below."
                : paymentVerificationQuery.isError
                  ? "We couldn’t verify the payment status yet. Please check again."
                : paymentConfirmation
                  ? "Your payment was successful. We’re confirming the payment status and will update this appointment automatically."
                  : "Your payment was successful. We’re loading your booked appointment."}
            </span>
            {paymentConfirmation?.paymentStatus !== "PAID" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (paymentAppointmentId) {
                    void paymentVerificationQuery.refetch()
                  }
                  void refetchAppointments()
                }}
                disabled={appointmentsQuery.isFetching || paymentVerificationQuery.isFetching}
              >
                <RefreshCw aria-hidden="true" />
                {appointmentsQuery.isFetching || paymentVerificationQuery.isFetching ? "Checking..." : "Check payment status"}
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}
      {paymentError && (
        <Alert variant="destructive">
          <AlertDescription>{paymentError}</AlertDescription>
        </Alert>
      )}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Appointment summary">
        {summary.map(({ label, value, icon: Icon }) => (
          <Card key={label} size="sm">
            <CardContent className="flex items-center justify-between gap-2 p-3 sm:gap-3 sm:p-4">
              <div className="min-w-0 space-y-1">
                <p className="truncate text-[13px] text-muted-foreground sm:text-sm">{label}</p>
                <p className="text-xl font-semibold tabular-nums sm:text-2xl">{value}</p>
              </div>
              <Icon className="size-4 shrink-0 text-primary sm:size-5" aria-hidden="true" />
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Input
            type="search"
            aria-label="Search appointments by doctor"
            placeholder="Search by doctor..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="min-w-0 flex-1"
          />
          <Select
            value={statusFilter}
            onValueChange={(value) => {
              if (value === "ALL" || value === "SCHEDULED" || value === "INPROGRESS" || value === "COMPLETED" || value === "CANCELED") {
                setStatusFilter(value)
              }
            }}
          >
            <SelectTrigger aria-label="Filter appointments by status" className="w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem value="SCHEDULED">Scheduled</SelectItem>
              <SelectItem value="INPROGRESS">In progress</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
              <SelectItem value="CANCELED">Canceled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {appointmentsQuery.isError ? (
          <div className="flex flex-col gap-3 rounded-xl border border-destructive/40 p-5 sm:flex-row sm:items-center sm:justify-between" role="alert">
            <p className="text-sm text-destructive">{getErrorMessage(appointmentsQuery.error)}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void appointmentsQuery.refetch()}>
              <RefreshCw aria-hidden="true" />
              Try again
            </Button>
          </div>
        ) : appointmentsQuery.isPending ? (
          <div className="space-y-3" aria-label="Loading appointments">
            {[0, 1, 2].map((item) => (
              <Card key={item}>
                <CardContent className="space-y-3">
                  <div className="h-5 w-48 animate-pulse rounded bg-muted" />
                  <div className="h-4 w-full max-w-md animate-pulse rounded bg-muted" />
                  <div className="h-4 w-32 animate-pulse rounded bg-muted" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredAppointments.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <CalendarClock className="size-6" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-semibold">
                  {appointments.length === 0 ? "No appointments yet" : "No matching appointments"}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {appointments.length === 0
                    ? "Book a visit with a doctor to see it here."
                    : "Try changing the search or status filter."}
                </p>
              </div>
              {appointments.length === 0 && (
                <Button render={<Link href="/dashboard/book-appointments" />}>
                  Find a doctor
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredAppointments.map((appointment) => (
              <Card
                key={appointment.id}
                className={(paymentSuccess || bookingConfirmed) && appointment.id === paymentAppointmentId ? "border-primary ring-2 ring-primary/20" : undefined}
              >
                <CardContent className="space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">
                        {appointment.doctor.name.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate font-semibold">{appointment.doctor.name}</h2>
                        <p className="truncate text-sm text-muted-foreground">
                          {appointment.doctor.designation || appointment.doctor.qualification || "Healthcare professional"}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline" className={getStatusClassName(appointment.status)}>
                        {statusLabels[appointment.status]}
                      </Badge>
                      <Badge variant="outline" className={getPaymentClassName(appointment.paymentStatus)}>
                        {appointment.paymentStatus === "PAID" ? "Paid" : "Unpaid"}
                      </Badge>
                    </div>
                  </div>

                  <div className="grid gap-3 border-t pt-4 sm:grid-cols-3">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">Date</p>
                      <p className="text-sm font-medium">{formatAppointmentDate(appointment.schedule.startDateTime)}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">Time</p>
                      <p className="text-sm font-medium">{formatAppointmentTime(appointment)}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">Appointment fee</p>
                      <p className="text-sm font-medium">{formatFee(appointment.doctor.appointmentFee)}</p>
                    </div>
                  </div>

                  {appointment.paymentStatus === "UNPAID" && appointment.status !== "CANCELED" && (
                    <div className="flex justify-end border-t pt-3">
                      <Button
                        type="button"
                        size="sm"
                        disabled={paymentMutation.isPending || isRedirectingPayment}
                        onClick={() => {
                          if (paymentMutation.isPending || isRedirectingPayment) return
                          setPaymentError("")
                          paymentMutation.mutate(appointment.id)
                        }}
                      >
                        <CreditCard aria-hidden="true" />
                        {isRedirectingPayment
                          ? "Redirecting..."
                          : paymentMutation.isPending
                            ? "Starting checkout..."
                            : "Pay online"}
                      </Button>
                    </div>
                  )}

                  {appointment.status === "COMPLETED"
                    && appointment.paymentStatus === "PAID"
                    && Boolean(appointment.prescription) && (
                      <div className="flex justify-end border-t pt-3">
                        {appointment.review ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openReviewDialog(appointment)}
                          >
                            Edit review
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => openReviewDialog(appointment)}
                          >
                            Leave a review
                          </Button>
                        )}
                      </div>
                    )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Dialog
        open={isPaymentSuccessModalOpen}
        onOpenChange={(open) => {
          if (!open) setIsPaymentModalDismissed(true)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="items-center text-center">
            <span className="mx-auto mb-2 flex size-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-8 ring-emerald-50">
              {isPaymentConfirmed || !paymentVerificationQuery.isFetching ? (
                <CheckCircle2 className="size-8" aria-hidden="true" />
              ) : (
                <LoaderCircle className="size-8 animate-spin" aria-hidden="true" />
              )}
            </span>
            <DialogTitle className="text-xl font-bold text-slate-950">
              {isPaymentConfirmed
                ? "Payment Successful!"
                : paymentVerificationQuery.isError
                  ? "Payment Received"
                  : "Confirming Your Payment..."}
            </DialogTitle>
            <DialogDescription className="text-center text-sm text-slate-600">
              {isPaymentConfirmed
                ? "Your appointment has been booked and payment is complete. A receipt has been sent to your email."
                : paymentVerificationQuery.isError
                  ? "We received your checkout redirect, but couldn't refresh the final status yet. You can check again below."
                  : "Your online payment succeeded. We're finalizing your appointment confirmation."}
            </DialogDescription>
          </DialogHeader>

          {paymentConfirmation && (
            <div className="mx-5 space-y-2 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Doctor</span>
                <span className="font-semibold text-slate-950">{paymentConfirmation.doctor.name}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Date</span>
                <span className="font-medium text-slate-900">
                  {formatAppointmentDate(paymentConfirmation.schedule.startDateTime)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Time</span>
                <span className="font-medium text-slate-900">
                  {formatAppointmentTime(paymentConfirmation)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-emerald-200/70 pt-2">
                <span className="text-slate-600">Amount paid</span>
                <span className="font-bold text-emerald-800">
                  {formatFee(paymentConfirmation.doctor.appointmentFee)}
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="border-t pt-4 sm:justify-center">
            {!isPaymentConfirmed && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (paymentAppointmentId) void paymentVerificationQuery.refetch()
                  void refetchAppointments()
                }}
                disabled={appointmentsQuery.isFetching || paymentVerificationQuery.isFetching}
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                {appointmentsQuery.isFetching || paymentVerificationQuery.isFetching ? "Checking..." : "Refresh status"}
              </Button>
            )}
            <Button
              type="button"
              className="w-full bg-emerald-800 text-white hover:bg-emerald-900 sm:w-auto"
              onClick={() => setIsPaymentModalDismissed(true)}
            >
              View my appointments
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isBookingConfirmedModalOpen}
        onOpenChange={(open) => {
          if (!open) setIsBookingModalDismissed(true)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="items-center text-center">
            <span className="mx-auto mb-2 flex size-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-8 ring-emerald-50">
              <CheckCircle2 className="size-8" aria-hidden="true" />
            </span>
            <DialogTitle className="text-xl font-bold text-slate-950">
              Booking Confirmed!
            </DialogTitle>
            <DialogDescription className="text-center text-sm text-slate-600">
              Your appointment slot is reserved. You can complete your payment online anytime from My Appointments.
            </DialogDescription>
          </DialogHeader>

          {paymentConfirmation && (
            <div className="mx-5 space-y-2 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Doctor</span>
                <span className="font-semibold text-slate-950">{paymentConfirmation.doctor.name}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Date</span>
                <span className="font-medium text-slate-900">
                  {formatAppointmentDate(paymentConfirmation.schedule.startDateTime)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Time</span>
                <span className="font-medium text-slate-900">
                  {formatAppointmentTime(paymentConfirmation)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-emerald-200/70 pt-2">
                <span className="text-slate-600">Consultation fee</span>
                <span className="font-bold text-emerald-800">
                  {formatFee(paymentConfirmation.doctor.appointmentFee)}
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="border-t pt-4 sm:justify-center">
            <Button
              type="button"
              className="w-full bg-emerald-800 text-white hover:bg-emerald-900 sm:w-auto"
              onClick={() => setIsBookingModalDismissed(true)}
            >
              View my appointments
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={reviewAppointment !== null}
        onOpenChange={(open) => {
          if (!open && !reviewMutation.isPending) setReviewAppointment(null)
        }}
      >
        <DialogContent className="sm:max-w-lg" closeButtonDisabled={reviewMutation.isPending}>
          <DialogHeader>
            <DialogTitle>
              {reviewAppointment?.review
                ? "Edit your review"
                : "Leave a review"}
            </DialogTitle>
            <DialogDescription>
              {reviewAppointment
                ? `Share your experience with ${reviewAppointment.doctor.name}.`
                : "Share your experience."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 px-6 py-5">
            {reviewError && (
              <Alert variant="destructive">
                <AlertDescription>{reviewError}</AlertDescription>
              </Alert>
            )}
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Rating</legend>
              <div className="flex items-center gap-1" role="radiogroup" aria-label="Review rating">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <button
                    key={rating}
                    type="button"
                    role="radio"
                    aria-checked={reviewRating === rating}
                    onClick={() => setReviewRating(rating)}
                    className="rounded-md p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Star
                      className={`size-7 ${rating <= reviewRating ? "fill-amber-400 text-amber-500" : "text-muted-foreground/30"}`}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="block space-y-2">
              <span className="text-sm font-medium">Written review</span>
              <textarea
                value={reviewComment}
                onChange={(event) => setReviewComment(event.target.value)}
                placeholder="Tell others about your experience..."
                className="min-h-28 w-full resize-none rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                maxLength={1000}
              />
            </label>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={reviewMutation.isPending}
              onClick={() => setReviewAppointment(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={reviewMutation.isPending || !reviewComment.trim()}
              onClick={() => {
                setReviewError("")
                reviewMutation.mutate()
              }}
            >
              {reviewMutation.isPending ? "Saving..." : "Save review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default MyAppointments
