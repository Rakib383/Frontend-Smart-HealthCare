"use server"

import axios from "axios"
import { httpClient } from "@/lib/axios/httpClient"
import type { ApiErrorResponse } from "@/types/api.types"
import type { UserRole } from "@/lib/authUtils"

export type AdminUserStatus = "ACTIVE" | "BLOCKED" | "DELETED"

export interface IManagedAdmin {
  id: string
  userId: string
  name: string
  email: string
  profilePhoto: string | null
  contactNumber: string | null
  isDeleted: boolean
  createdAt: string
  user: {
    id: string
    role: UserRole
    status: AdminUserStatus
    emailVerified: boolean
    isDeleted: boolean
  }
}

export interface ICreateAdminPayload {
  password: string
  admin: {
    name: string
    email: string
    contactNumber?: string
    address?: string
    profilePhoto?: string
  }
}

export type CreateAdminResult =
  | { success: true; data: IManagedAdmin }
  | { success: false; message: string }

export interface IUpdateAdminPayload {
  admin: {
    name: string
    profilePhoto?: string
    contactNumber?: string
  }
}

export const createAdmin = async (payload: ICreateAdminPayload): Promise<CreateAdminResult> => {
  try {
    const response = await httpClient.post<IManagedAdmin>("/users/create-admin", payload)
    if (!response.success) {
      return {
        success: false,
        message: response.message || "The admin account could not be created.",
      }
    }
    return { success: true, data: response.data }
  } catch (error) {
    console.error("Error creating admin:", error)
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
      const serverMessage = error.response?.data?.message
      if (serverMessage && !/^request failed with status code/i.test(serverMessage)) {
        return { success: false, message: serverMessage }
      }
      if (error.response?.status === 403) {
        return { success: false, message: "Only a super admin can create admin accounts." }
      }
      if (error.response?.status === 409) {
        return { success: false, message: "A user with this email already exists." }
      }
      if (!error.response) {
        return { success: false, message: "Could not reach the server. Please try again." }
      }
    }
    return { success: false, message: "We couldn't create this admin account. Please try again." }
  }
}

export const getAdmins = async () => {
  try {
    return await httpClient.get<IManagedAdmin[]>("/admins")
  } catch (error) {
    console.error("Error fetching admins:", error)
    throw error
  }
}

export const updateAdmin = async (id: string, payload: IUpdateAdminPayload) => {
  try {
    return await httpClient.patch<IManagedAdmin>(`/admins/${encodeURIComponent(id)}`, payload)
  } catch (error) {
    console.error("Error updating admin:", error)
    throw error
  }
}

export const deleteAdmin = async (id: string) => {
  try {
    return await httpClient.delete<IManagedAdmin>(`/admins/${encodeURIComponent(id)}`)
  } catch (error) {
    console.error("Error deleting admin:", error)
    throw error
  }
}

export const changeUserStatus = async (payload: { userId: string; userStatus: Exclude<AdminUserStatus, "DELETED"> }) => {
  try {
    const response = await httpClient.patch("/admins/change-user-status", payload)
    if (!response.success) {
        throw new Error(response.message || "The user status could not be updated.")
    }
    return response
  } catch (error) {
    console.error("Error changing user status:", error)
    throw error
  }
}

export const changeAdminRole = async (payload: { userId: string; role: "ADMIN" | "SUPER_ADMIN" }) => {
  try {
    return await httpClient.patch("/admins/change-user-role", payload)
  } catch (error) {
    console.error("Error changing admin role:", error)
    throw error
  }
}
