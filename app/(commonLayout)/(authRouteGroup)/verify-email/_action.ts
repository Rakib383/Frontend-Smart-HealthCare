"use server"

import { httpClient } from "@/lib/axios/httpClient"
import { setTokenInCookies } from "@/lib/tokenUtils"
import axios from "axios"
import { verifyEmailZodSchema, IVerifyEmailPayload } from "@/zod/auth.validation"

type VerificationResult = { success: true; redirectPath: string } | { success: false; message: string }
type VerificationResponse = {
    token: string | null
    accessToken?: string
    refreshToken?: string
}

const getErrorMessage = (error: unknown, fallback: string) => {
    if (axios.isAxiosError(error)) {
        const responseData: unknown = error.response?.data
        if (responseData && typeof responseData === "object" && "message" in responseData && typeof responseData.message === "string") {
            return responseData.message
        }
    }

    return error instanceof Error ? error.message : fallback
}

export async function verifyEmailAction(payload: IVerifyEmailPayload): Promise<VerificationResult> {
    const parsedPayload = verifyEmailZodSchema.safeParse(payload)
    if (!parsedPayload.success) {
        return { success: false, message: parsedPayload.error.issues[0]?.message ?? "Enter a valid verification code." }
    }

    try {
        const response = await httpClient.post<VerificationResponse>("/auth/verify-email", {
            email: parsedPayload.data.email.trim(),
            otp: parsedPayload.data.otp.trim(),
        })

        if (!response.data.token || !response.data.accessToken || !response.data.refreshToken) {
            return { success: true, redirectPath: "/login" }
        }

        await setTokenInCookies("accessToken", response.data.accessToken)
        await setTokenInCookies("refreshToken", response.data.refreshToken)
        await setTokenInCookies("better-auth.session_token", response.data.token)

        return { success: true, redirectPath: "/dashboard" }
    } catch (error: unknown) {
        return { success: false, message: getErrorMessage(error, "Unable to verify your email. Please try again.") }
    }
}

type ResendOtpResult = { success: true; message: string } | { success: false; message: string }

export async function resendVerificationOtpAction(email: string): Promise<ResendOtpResult> {
    const parsedEmail = verifyEmailZodSchema.shape.email.safeParse(email.trim())
    if (!parsedEmail.success) {
        return { success: false, message: parsedEmail.error.issues[0]?.message ?? "Enter a valid email address." }
    }

    try {
        await httpClient.post<null>("/auth/resend-verification-otp", {
            email: parsedEmail.data,
        })

        return {
            success: true,
            message: "A new 6-digit verification code has been sent to your email.",
        }
    } catch (error: unknown) {
        return {
            success: false,
            message: getErrorMessage(error, "Unable to resend verification code. Please try again."),
        }
    }
}
