"use server";

import { setTokenInCookies } from "@/lib/tokenUtils";
import {
    changePasswordPayloadSchema,
    requestPasswordResetSchema,
    resetPasswordPayloadSchema,
    type IChangePasswordPayload,
    type IResetPasswordPayload,
} from "@/zod/auth.validation";
import { cookies } from "next/headers";

const BASE_API_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

if (!BASE_API_URL) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is not defined");
}

export interface RefreshedTokens {
    accessToken: string;
    refreshToken: string;
    sessionToken?: string;
}

export interface RefreshTokenResult {
    ok: boolean;
    status: number;
    tokens: RefreshedTokens | null;
}

export async function requestNewTokensWithRefreshToken(
    refreshToken: string,
    sessionToken?: string,
): Promise<RefreshTokenResult> {
    try {
        let resolvedSessionToken = sessionToken;

        if (!resolvedSessionToken) {
            const cookieStore = await cookies();
            resolvedSessionToken = cookieStore.get("better-auth.session_token")?.value;
        }

        if (!refreshToken || !resolvedSessionToken) {
            return { ok: false, status: 401, tokens: null };
        }

        const res = await fetch(`${BASE_API_URL}/auth/refresh-token`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Cookie: `refreshToken=${refreshToken}; better-auth.session_token=${resolvedSessionToken}`,
            },
            cache: "no-store",
        });

        if (!res.ok) {
            return { ok: false, status: res.status, tokens: null };
        }

        const payload = await res.json();
        const data = isRecord(payload) && isRecord(payload.data) ? payload.data : null;

        const accessToken = typeof data?.accessToken === "string" ? data.accessToken : "";
        const newRefreshToken = typeof data?.refreshToken === "string" ? data.refreshToken : "";
        const newSessionToken =
            typeof data?.sessionToken === "string"
                ? data.sessionToken
                : typeof data?.token === "string"
                    ? data.token
                    : undefined;

        if (!accessToken || !newRefreshToken) {
            return { ok: false, status: res.status, tokens: null };
        }

        return {
            ok: true,
            status: res.status,
            tokens: {
                accessToken,
                refreshToken: newRefreshToken,
                sessionToken: newSessionToken,
            },
        };
    } catch (error) {
        console.error("Error refreshing token:", error);
        return { ok: false, status: 0, tokens: null };
    }
}

export async function getNewTokensWithRefreshToken(
    refreshToken: string,
    sessionToken?: string,
): Promise<boolean> {
    const result = await requestNewTokensWithRefreshToken(refreshToken, sessionToken);

    if (!result.ok || !result.tokens) {
        return false;
    }

    try {
        await setTokenInCookies("accessToken", result.tokens.accessToken);
        await setTokenInCookies("refreshToken", result.tokens.refreshToken);

        if (result.tokens.sessionToken) {
            await setTokenInCookies("better-auth.session_token", result.tokens.sessionToken, 24 * 60 * 60);
        }
    } catch {
        // cookies().set() is disallowed during Server Component renders; middleware handles cookie persistence
    }

    return true;
}

export async function getUserInfo(overrideTokens?: { accessToken?: string; sessionToken?: string }) {
    try {
        const cookieStore = await cookies();
        const accessToken = overrideTokens?.accessToken ?? cookieStore.get("accessToken")?.value;
        const sessionToken = overrideTokens?.sessionToken ?? cookieStore.get("better-auth.session_token")?.value;

        if (!accessToken || !sessionToken) {
            return null;
        }

        const res = await fetch(`${BASE_API_URL}/auth/me`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
                Cookie: `accessToken=${accessToken}; better-auth.session_token=${sessionToken}`
            },
            cache: "no-store",
        });

        if (!res.ok) {
            console.error("Failed to fetch user info:", res.status, res.statusText);
            return null;
        }

        const { data } = await res.json();

        return data;
    } catch (error) {
        console.error("Error fetching user info:", error);
        return null;
    }
}

export type ChangePasswordResult =
    | { success: true; message: string }
    | { success: false; message: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

export type PasswordResetActionResult =
    | { success: true; message: string }
    | { success: false; message: string };

const postPasswordResetRequest = async (
    endpoint: string,
    payload: unknown,
): Promise<PasswordResetActionResult> => {
    let response: Response;

    try {
        response = await fetch(`${BASE_API_URL}${endpoint}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            cache: "no-store",
        });
    } catch {
        return { success: false, message: "Could not reach the server. Please try again." };
    }

    let result: unknown;
    try {
        result = await response.json();
    } catch {
        return { success: false, message: "The server returned an invalid response. Please try again." };
    }

    if (!isRecord(result)) {
        return { success: false, message: "The server returned an invalid response. Please try again." };
    }

    if (!response.ok || result.success !== true) {
        return {
            success: false,
            message: typeof result.message === "string" ? result.message : "Unable to complete the password reset.",
        };
    }

    return {
        success: true,
        message: typeof result.message === "string" ? result.message : "Request completed successfully.",
    };
};

export async function requestPasswordResetOtp(email: string): Promise<PasswordResetActionResult> {
    const parsed = requestPasswordResetSchema.safeParse({ email });

    if (!parsed.success) {
        return { success: false, message: parsed.error.issues[0]?.message ?? "Enter a valid email address." };
    }

    return postPasswordResetRequest("/auth/forget-password", parsed.data);
}

export async function resetPassword(payload: IResetPasswordPayload): Promise<PasswordResetActionResult> {
    const parsed = resetPasswordPayloadSchema.safeParse(payload);

    if (!parsed.success) {
        return { success: false, message: parsed.error.issues[0]?.message ?? "Invalid password reset details." };
    }

    const result = await postPasswordResetRequest("/auth/reset-password", parsed.data);

    if (result.success) {
        const cookieStore = await cookies();
        cookieStore.delete("accessToken");
        cookieStore.delete("refreshToken");
        cookieStore.delete("better-auth.session_token");
    }

    return result;
}

export async function changePassword(payload: IChangePasswordPayload): Promise<ChangePasswordResult> {
    const parsedPayload = changePasswordPayloadSchema.safeParse(payload);

    if (!parsedPayload.success) {
        return {
            success: false,
            message: parsedPayload.error.issues[0]?.message ?? "Invalid password details.",
        };
    }

    if (parsedPayload.data.currentPassword === parsedPayload.data.newPassword) {
        return {
            success: false,
            message: "New password must be different from your current password.",
        };
    }

    const cookieStore = await cookies();
    const cookieHeader = cookieStore.getAll()
        .map(({ name, value }) => `${name}=${value}`)
        .join("; ");

    if (!cookieStore.get("accessToken")?.value || !cookieStore.get("better-auth.session_token")?.value) {
        return { success: false, message: "Your session has expired. Please sign in again." };
    }

    let res: Response;

    try {
        res = await fetch(`${BASE_API_URL}/auth/change-password`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Cookie: cookieHeader,
            },
            body: JSON.stringify(parsedPayload.data),
            cache: "no-store",
        });
    } catch {
        return { success: false, message: "Could not reach the server. Please try again." };
    }

    let result: unknown;
    try {
        result = await res.json();
    } catch {
        return { success: false, message: "The server returned an invalid response. Please try again." };
    }

    if (!isRecord(result)) {
        return { success: false, message: "The server returned an invalid response. Please try again." };
    }

    if (!res.ok || result.success !== true) {
        return {
            success: false,
            message: typeof result.message === "string" ? result.message : "Unable to change your password.",
        };
    }

    const data = isRecord(result.data) ? result.data : {};
    const { accessToken, refreshToken, token } = data;

    if (typeof accessToken !== "string" || typeof refreshToken !== "string") {
        return {
            success: false,
            message: "Password changed, but your session could not be refreshed. Please sign in again.",
        };
    }

    await setTokenInCookies("accessToken", accessToken);
    await setTokenInCookies("refreshToken", refreshToken);

    if (typeof token === "string" && token) {
        await setTokenInCookies("better-auth.session_token", token);
    }

    return {
        success: true,
        message: typeof result.message === "string" ? result.message : "Password changed successfully.",
    };
}