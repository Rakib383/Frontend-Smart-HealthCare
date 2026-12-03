"use server"

import axios from "axios"
import { revalidatePath } from "next/cache"
import { httpClient } from "@/lib/axios/httpClient"
import type { ApiErrorResponse } from "@/types/api.types"
import type { IDoctor } from "@/types/doctor.types"
import type { UserRole } from "@/lib/authUtils"

export interface IMyProfileUpdate {
  name: string
  role: UserRole
  image: string | null
  contactNumber: string | null
  address: string | null
}

export type UpdateMyProfileResult =
  | { success: true; data: IMyProfileUpdate }
  | { success: false; message: string }

export interface ICreateDoctorPayload {
  password: string;
  doctor: {
    name: string;
    email: string;
    contactNumber: string;
    address?: string;
    registrationNumber: string;
    experience?: number;
    gender: "MALE" | "FEMALE";
    appointmentFee: number;
    qualification: string;
    currentWorkingPlace: string;
    designation: string;
  };
  specialties: string[];
}

export const createDoctor = async (payload: ICreateDoctorPayload) => {
  try {
    return await httpClient.post<IDoctor>("/users/create-doctor", payload)
  } catch (error) {
    console.error("Error creating doctor:", error)
    throw error
  }
}

export const updateMyProfile = async (formData: FormData): Promise<UpdateMyProfileResult> => {
  try {
    const response = await httpClient.patch<IMyProfileUpdate>(
      "/users/me/profile",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    )

    if (!response.success) {
      return {
        success: false,
        message: response.message || "Your profile could not be updated.",
      }
    }

    revalidatePath("/my-profile")
    return { success: true, data: response.data }
  } catch (error) {
    console.error("Error updating profile:", error)

    if (axios.isAxiosError<ApiErrorResponse>(error)) {
      return {
        success: false,
        message:
          error.response?.data?.message ??
          (error.response
            ? "Your profile could not be updated. Please check your details and try again."
            : "Could not reach the server. Please try again."),
      }
    }

    return {
      success: false,
      message: "Your profile could not be updated. Please try again.",
    }
  }
}
