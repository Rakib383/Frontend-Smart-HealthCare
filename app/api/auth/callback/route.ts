import { setTokenInCookies } from "@/lib/tokenUtils";
import { NextRequest, NextResponse } from "next/server";

interface OAuthExchangeResponse {
    success?: boolean;
    data?: {
        accessToken?: string;
        refreshToken?: string;
        sessionToken?: string;
    };
}

export async function GET(request: NextRequest) {
    const code = request.nextUrl.searchParams.get("code");
    const redirectParam = request.nextUrl.searchParams.get("redirect") || "/dashboard";
    const safeRedirect = redirectParam.startsWith("/") && !redirectParam.startsWith("//")
        ? redirectParam
        : "/dashboard";

    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");

    if (!code || !apiBaseUrl) {
        return NextResponse.redirect(new URL("/login?error=oauth_failed", request.url));
    }

    try {
        const response = await fetch(`${apiBaseUrl}/auth/google/exchange`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ code }),
            cache: "no-store",
        });

        if (!response.ok) {
            return NextResponse.redirect(new URL("/login?error=oauth_failed", request.url));
        }

        const payload = (await response.json()) as OAuthExchangeResponse;
        const accessToken = payload.data?.accessToken;
        const refreshToken = payload.data?.refreshToken;
        const sessionToken = payload.data?.sessionToken;

        if (!accessToken || !refreshToken || !sessionToken) {
            return NextResponse.redirect(new URL("/login?error=oauth_failed", request.url));
        }

        await setTokenInCookies("accessToken", accessToken);
        await setTokenInCookies("refreshToken", refreshToken);
        await setTokenInCookies("better-auth.session_token", sessionToken);

        return NextResponse.redirect(new URL(safeRedirect, request.url));
    } catch (error) {
        console.error("OAuth code exchange failed:", error);
        return NextResponse.redirect(new URL("/login?error=oauth_failed", request.url));
    }
}
