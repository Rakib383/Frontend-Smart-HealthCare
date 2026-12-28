"use server"

import { httpClient } from "@/lib/axios/httpClient"
import { IRegisterPatientPayload, registerPatientZodSchema } from "@/zod/auth.validation"
import axios from "axios"

type RegistrationResult = { success: true } | { success: false; message: string }

const getErrorMessage = (error: unknown, fallback: string) => {
    if (axios.isAxiosError(error)) {
        if (error.response?.status === 409) {
            return "An account with this email already exists. Please sign in instead."
        }
        const responseData: unknown = error.response?.data
        if (
            responseData &&
            typeof responseData === "object" &&
            "message" in responseData &&
            typeof responseData.message === "string"
        ) {
            const message = responseData.message.trim()
            if (/already exists/i.test(message)) {
                return "An account with this email already exists. Please sign in instead."
            }
            if (message && !/prisma|invocation|request failed with status code/i.test(message)) {
                return message
            }
        }
    }

    return fallback
}

export async function registerPatientAction(payload: IRegisterPatientPayload): Promise<RegistrationResult> {
    const parsedPayload = registerPatientZodSchema.safeParse(payload)
    if (!parsedPayload.success) {
        return { success: false, message: parsedPayload.error.issues[0]?.message ?? "Check your registration details." }
    }

    try {
        await httpClient.post("/auth/register", {
            name: parsedPayload.data.name,
            email: parsedPayload.data.email,
            password: parsedPayload.data.password,
        })

        return { success: true }
    } catch (error: unknown) {
        return { success: false, message: getErrorMessage(error, "Unable to create your account. Please try again.") }
    }
}
