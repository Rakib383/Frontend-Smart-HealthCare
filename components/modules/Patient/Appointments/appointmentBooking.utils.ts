import { getDoctors } from "@/services/doctor.services"
import type { IDoctor } from "@/types/doctor.types"
import type { IDoctorSchedule } from "@/types/schedule.types"
import axios from "axios"
import { format } from "date-fns"

export type PaymentChoice = "PAY_NOW" | "PAY_LATER"
export type BookingStep = 1 | 2 | 3

export const SLOT_POLL_INTERVAL_MS = 4_000
export const DEFAULT_SLOT_HOLD_TTL_SECONDS = 300

export const getAvailableDoctorSchedulesQueryKey = (doctorId: string) =>
  ["available-doctor-schedules", doctorId] as const

export const isSlotHeldByOther = (slot: IDoctorSchedule, currentUserId: string) =>
  Boolean(slot.reserved && (!currentUserId || slot.reservedBy !== currentUserId))

export const getHoldExpiryTimestamp = (ttlSeconds: number) =>
  Date.now() + ttlSeconds * 1000

export const formatCountdown = (totalSeconds: number) => {
  const safeSeconds = Math.max(0, totalSeconds)
  const minutes = Math.floor(safeSeconds / 60)
  const seconds = safeSeconds % 60
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

export const formatFee = (fee: number) =>
  new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" }).format(fee)

const toDate = (value: string | Date) =>
  value instanceof Date ? value : new Date(value)

export const formatShortSlotDate = (iso: string | Date) =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(toDate(iso))

export const formatSlotTimeRange = (startIso: string | Date, endIso: string | Date) => {
  const fmt = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  })
  return `${fmt.format(toDate(startIso))} – ${fmt.format(toDate(endIso))}`
}

export const formatSlot = (slot: IDoctorSchedule) => {
  const start = new Date(slot.schedule.startDateTime)
  const end = new Date(slot.schedule.endDateTime)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null

  return {
    dateKey: format(start, "yyyy-MM-dd"),
    date: format(start, "EEEE, MMMM d"),
    time: `${format(start, "h:mm a")} – ${format(end, "h:mm a")}`,
  }
}

export const groupSlotsByDate = (slots: IDoctorSchedule[]) => {
  const sorted = [...slots].sort(
    (left, right) =>
      new Date(left.schedule.startDateTime).getTime() -
      new Date(right.schedule.startDateTime).getTime(),
  )

  const grouped = new Map<string, { label: string; slots: IDoctorSchedule[] }>()
  sorted.forEach((slot) => {
    const display = formatSlot(slot)
    if (!display) return
    const group = grouped.get(display.dateKey) ?? { label: display.date, slots: [] }
    group.slots.push(slot)
    grouped.set(display.dateKey, group)
  })

  return Array.from(grouped.values())
}

export const getSlotReservationErrorMessage = (message: string, statusCode?: number) =>
  statusCode === 409 || message.toLowerCase().includes("currently being selected")
    ? "This slot is currently in process. Please choose another time."
    : message

export const getBookingErrorMessage = (error: unknown) => {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    const message = error.response?.data?.message
    if (message?.toLowerCase().includes("no longer available")) {
      return "That time was just booked. Please choose another available slot."
    }
    if (message?.toLowerCase().includes("currently being selected")) {
      return "This slot is currently in process. Please choose another time."
    }
    return message ?? "We couldn't book this appointment. Please try again."
  }
  if (error instanceof Error && error.message.includes("409")) {
    return "This slot is no longer available. Please choose another time."
  }
  return error instanceof Error ? error.message : "We couldn't book this appointment. Please try again."
}

export const getAllDoctors = async () => {
  const doctors: IDoctor[] = []
  let page = 1

  while (true) {
    const response = await getDoctors(`page=${page}&limit=100`)
    doctors.push(...response.data)
    if (!response.meta || page >= response.meta.totalPages) return doctors
    page += 1
  }
}
