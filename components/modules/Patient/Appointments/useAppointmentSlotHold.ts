"use client"

import {releaseAvailableDoctorSchedule,reserveAvailableDoctorSchedule,} from "@/services/schedule.services"
import { useQueryClient } from "@tanstack/react-query"
import { useCallback, useEffect, useRef, useState } from "react"
import {DEFAULT_SLOT_HOLD_TTL_SECONDS,
  getAvailableDoctorSchedulesQueryKey,
  getHoldExpiryTimestamp,
  getSlotReservationErrorMessage,} from "./appointmentBooking.utils"

interface ActiveHold {
  doctorId: string
  scheduleId: string
}

interface UseAppointmentSlotHoldOptions {
  initialDoctorId: string
  initialScheduleId: string
  isCountdownActive: boolean
  onInitialReserveFailed: (message: string) => void
  onHoldExpired: () => void
}

export const useAppointmentSlotHold = ({
  initialDoctorId,
  initialScheduleId,
  isCountdownActive,
  onInitialReserveFailed,
  onHoldExpired,
}: UseAppointmentSlotHoldOptions) => {
  const queryClient = useQueryClient()
  const [isReserving, setIsReserving] = useState(false)
  const [holdExpiresAt, setHoldExpiresAt] = useState<number | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState(0)

  const activeHoldRef = useRef<ActiveHold | null>(null)
  const bookingSucceededRef = useRef(false)
  const isBookingPendingRef = useRef(false)
  const onInitialReserveFailedRef = useRef(onInitialReserveFailed)
  const onHoldExpiredRef = useRef(onHoldExpired)

  useEffect(() => {
    onInitialReserveFailedRef.current = onInitialReserveFailed
    onHoldExpiredRef.current = onHoldExpired
  }, [onInitialReserveFailed, onHoldExpired])

  const releaseHold = useCallback(async () => {
    const hold = activeHoldRef.current
    activeHoldRef.current = null
    setHoldExpiresAt(null)
    setRemainingSeconds(0)

    if (!hold) return

    await releaseAvailableDoctorSchedule(hold.doctorId, hold.scheduleId)
    await queryClient.invalidateQueries({
      queryKey: getAvailableDoctorSchedulesQueryKey(hold.doctorId),
    })
  }, [queryClient])

  const reserveSlot = useCallback(async (doctorId: string, scheduleId: string) => {
    setIsReserving(true)
    try {
      const result = await reserveAvailableDoctorSchedule(doctorId, scheduleId)

      if (!result.success) {
        await queryClient.invalidateQueries({
          queryKey: getAvailableDoctorSchedulesQueryKey(doctorId),
        })
        return {
          success: false as const,
          message: getSlotReservationErrorMessage(result.message, result.statusCode),
        }
      }

      const previousHold = activeHoldRef.current
      const ttlSeconds = result.data.expiresInSeconds || DEFAULT_SLOT_HOLD_TTL_SECONDS
      activeHoldRef.current = { doctorId, scheduleId }
      setHoldExpiresAt(getHoldExpiryTimestamp(ttlSeconds))
      setRemainingSeconds(ttlSeconds)

      if (previousHold && (previousHold.doctorId !== doctorId || previousHold.scheduleId !== scheduleId)) {
        void releaseAvailableDoctorSchedule(previousHold.doctorId, previousHold.scheduleId)
      }

      void queryClient.invalidateQueries({
        queryKey: getAvailableDoctorSchedulesQueryKey(doctorId),
      })

      return { success: true as const }
    } finally {
      setIsReserving(false)
    }
  }, [queryClient])

  useEffect(() => {
    if (!initialDoctorId || !initialScheduleId) return
    let cancelled = false

    const reserveInitialSlot = async () => {
      setIsReserving(true)
      const result = await reserveAvailableDoctorSchedule(initialDoctorId, initialScheduleId)
      if (cancelled) return
      setIsReserving(false)

      if (result.success) {
        const ttlSeconds = result.data.expiresInSeconds || DEFAULT_SLOT_HOLD_TTL_SECONDS
        activeHoldRef.current = { doctorId: initialDoctorId, scheduleId: initialScheduleId }
        setHoldExpiresAt(getHoldExpiryTimestamp(ttlSeconds))
        setRemainingSeconds(ttlSeconds)
        await queryClient.invalidateQueries({
          queryKey: getAvailableDoctorSchedulesQueryKey(initialDoctorId),
        })
        return
      }

      setHoldExpiresAt(null)
      setRemainingSeconds(0)
      onInitialReserveFailedRef.current(
        getSlotReservationErrorMessage(result.message, result.statusCode),
      )
      await queryClient.invalidateQueries({
        queryKey: getAvailableDoctorSchedulesQueryKey(initialDoctorId),
      })
    }

    void reserveInitialSlot()
    return () => {
      cancelled = true
    }
  }, [initialDoctorId, initialScheduleId, queryClient])

  useEffect(() => {
    if (!isCountdownActive || holdExpiresAt === null) return

    const tick = () => {
      const nextRemaining = Math.max(0, Math.ceil((holdExpiresAt - Date.now()) / 1000))
      setRemainingSeconds(nextRemaining)

      if (nextRemaining <= 0) {
        if (bookingSucceededRef.current || isBookingPendingRef.current) return
        void releaseHold()
        onHoldExpiredRef.current()
      }
    }

    const intervalId = window.setInterval(tick, 1000)
    return () => window.clearInterval(intervalId)
  }, [isCountdownActive, holdExpiresAt, releaseHold])

  useEffect(() => {
    const releaseIfNotBooking = () => {
      if (bookingSucceededRef.current || isBookingPendingRef.current) return
      const hold = activeHoldRef.current
      if (!hold) return
      activeHoldRef.current = null
      void releaseAvailableDoctorSchedule(hold.doctorId, hold.scheduleId)
    }

    window.addEventListener("pagehide", releaseIfNotBooking)
    return () => {
      window.removeEventListener("pagehide", releaseIfNotBooking)
      releaseIfNotBooking()
    }
  }, [])

  const markBookingPending = useCallback(() => {
    isBookingPendingRef.current = true
  }, [])

  const markBookingSucceeded = useCallback(() => {
    bookingSucceededRef.current = true
    isBookingPendingRef.current = false
    activeHoldRef.current = null
    setHoldExpiresAt(null)
    setRemainingSeconds(0)
  }, [])

  const markBookingFailed = useCallback(() => {
    isBookingPendingRef.current = false
  }, [])

  const hasActiveHold = useCallback(() => Boolean(activeHoldRef.current), [])

  return {
    isReserving,
    holdExpiresAt,
    remainingSeconds,
    reserveSlot,
    releaseHold,
    hasActiveHold,
    markBookingPending,
    markBookingSucceeded,
    markBookingFailed,
  }
}
