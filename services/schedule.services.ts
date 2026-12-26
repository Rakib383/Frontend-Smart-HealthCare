"use server"

import axios from "axios"
import { httpClient } from "@/lib/axios/httpClient"
import type { ApiErrorResponse } from "@/types/api.types"
import type {
  ICreateDoctorSchedulePayload,
  ICreateSchedulePayload,
  IDoctorSchedule,
  ISchedule,
  IUpdateDoctorSchedulePayload,
  IUpdateSchedulePayload,
} from "@/types/schedule.types"

export const getSchedules = async (queryString: string) => {
  try {
    return await httpClient.get<ISchedule[]>(`/schedules${queryString ? `?${queryString}` : ""}`)
  } catch (error) {
    console.error("Error fetching schedules:", error)
    throw error
  }
}

const getScheduleMutationErrorMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const serverMessage = error.response?.data?.message
    if (serverMessage && !/^request failed with status code/i.test(serverMessage)) {
      return serverMessage
    }
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return "Creating these slots took too long. Try a shorter date range and try again."
    }
    if (!error.response) {
      return "Could not connect to the schedule service. Check your connection and try again."
    }
    if (error.response.status === 409) {
      return "Some of these schedule slots already exist. Try a different date or time range."
    }
    if (error.response.status === 400) {
      return "Please check the selected dates and times and try again."
    }
  }
  return fallback
}

export const createSchedules = async (payload: ICreateSchedulePayload) => {
  try {
    return await httpClient.post<ISchedule[]>("/schedules", payload)
  } catch (error) {
    console.error("Error creating schedules:", error)
    return {
      success: false,
      message: getScheduleMutationErrorMessage(
        error,
        "We couldn't create these schedule slots right now. Please try again.",
      ),
      data: [] as ISchedule[],
    }
  }
}

export const updateSchedule = async (id: string, payload: IUpdateSchedulePayload) => {
  try {
    return await httpClient.patch<ISchedule>(`/schedules/${encodeURIComponent(id)}`, payload)
  } catch (error) {
    console.error("Error updating schedule:", error)
    return {
      success: false,
      message: getScheduleMutationErrorMessage(
        error,
        "We couldn't update this schedule slot right now. Please try again.",
      ),
      data: null as unknown as ISchedule,
    }
  }
}

export const deleteSchedule = async (id: string) => {
  try {
    return await httpClient.delete<null>(`/schedules/${encodeURIComponent(id)}`)
  } catch (error) {
    console.error("Error deleting schedule:", error)
    throw error
  }
}

export const getMyDoctorSchedules = async (queryString: string) => {
  try {
    return await httpClient.get<IDoctorSchedule[]>(`/doctor-schedules/my-doctor-schedules${queryString ? `?${queryString}` : ""}`)
  } catch (error) {
    console.error("Error fetching doctor availability:", error)
    throw error
  }
}

export const getAllDoctorSchedules = async (queryString: string) => {
  try {
    return await httpClient.get<IDoctorSchedule[]>(`/doctor-schedules${queryString ? `?${queryString}` : ""}`)
  } catch (error) {
    console.error("Error fetching doctor schedules:", error)
    throw error
  }
}

export const getAvailableDoctorSchedules = async (doctorId: string) => {
  try {
    return await httpClient.get<IDoctorSchedule[]>(
      `/doctor-schedules/available/${encodeURIComponent(doctorId)}`,
    )
  } catch (error) {
    console.error("Error fetching available appointment slots:", error)
    throw error
  }
}

export type ReserveDoctorScheduleResult =
  | { success: true; data: { reserved: boolean; expiresInSeconds: number } }
  | { success: false; message: string; statusCode?: number }

export const reserveAvailableDoctorSchedule = async (
  doctorId: string,
  scheduleId: string,
): Promise<ReserveDoctorScheduleResult> => {
  try {
    const response = await httpClient.post<{ reserved: boolean; expiresInSeconds: number }>(
      `/doctor-schedules/available/${encodeURIComponent(doctorId)}/${encodeURIComponent(scheduleId)}/reserve`,
      {},
    )

    if (!response.success) {
      return {
        success: false,
        message: response.message || "This appointment time is currently being selected.",
      }
    }

    return { success: true, data: response.data }
  } catch (error) {
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
      return {
        success: false,
        statusCode: error.response?.status,
        message:
          error.response?.data?.message ??
          "This appointment time is currently being selected. Please choose another available slot.",
      }
    }

    return {
      success: false,
      message: "We couldn't hold this appointment slot right now. Please try again.",
    }
  }
}

export const releaseAvailableDoctorSchedule = async (doctorId: string, scheduleId: string) => {
  try {
    const response = await httpClient.delete<{ reserved: boolean }>(
      `/doctor-schedules/available/${encodeURIComponent(doctorId)}/${encodeURIComponent(scheduleId)}/reserve`,
    )
    return { success: response.success }
  } catch (error) {
    console.error("Error releasing doctor schedule reservation:", error)
    return { success: false }
  }
}

export const getMyDoctorScheduleIds = async () => {
  try {
    const pageSize = 100
    let page = 1
    const scheduleIds: string[] = []

    while (true) {
      const response = await httpClient.get<IDoctorSchedule[]>(
        `/doctor-schedules/my-doctor-schedules?page=${page}&limit=${pageSize}&sortBy=createdAt&sortOrder=desc`,
      )
      scheduleIds.push(...response.data.map((schedule) => schedule.scheduleId))
      if (!response.meta || page >= response.meta.totalPages) break
      page += 1
    }

    return scheduleIds
  } catch (error) {
    console.error("Error fetching assigned doctor schedule IDs:", error)
    throw error
  }
}

export const createMyDoctorSchedules = async (payload: ICreateDoctorSchedulePayload) => {
  try {
    return await httpClient.post<IDoctorSchedule[]>("/doctor-schedules/create-my-doctor-schedule", payload)
  } catch (error) {
    console.error("Error creating doctor availability:", error)
    throw error
  }
}

export const updateMyDoctorSchedules = async (payload: IUpdateDoctorSchedulePayload) => {
  try {
    return await httpClient.patch<null>("/doctor-schedules/update-my-doctor-schedule", payload)
  } catch (error) {
    console.error("Error updating doctor availability:", error)
    throw error
  }
}

export const deleteMyDoctorSchedule = async (id: string) => {
  try {
    return await httpClient.delete<null>(`/doctor-schedules/delete-my-doctor-schedule/${encodeURIComponent(id)}`)
  } catch (error) {
    console.error("Error deleting doctor availability:", error)
    throw error
  }
}
