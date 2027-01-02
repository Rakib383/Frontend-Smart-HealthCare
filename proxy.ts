import { NextRequest, NextResponse } from "next/server";
import { getDefaultDashboardRoute, getRouteOwner, isAuthRoute, UserRole } from "./lib/authUtils";
import { jwtUtils } from "./lib/jwtUtils";
import { isTokenExpiringSoon } from "./lib/tokenUtils";
import {
    getUserInfo,
    requestNewTokensWithRefreshToken,
    type RefreshedTokens,
} from "./services/auth.services";

const DEFAULT_COOKIE_MAX_AGE = 60 * 60 * 24;

function getTokenMaxAge(token: string, fallback = DEFAULT_COOKIE_MAX_AGE): number {
    const payload = jwtUtils.decodeToken(token);
    if (!payload?.exp) return fallback;
    const remaining = payload.exp - Math.floor(Date.now() / 1000);
    return remaining > 0 ? remaining : fallback;
}

function buildUpdatedCookieHeader(request: NextRequest, tokens: RefreshedTokens): string {
    const cookieMap = new Map(request.cookies.getAll().map((cookie) => [cookie.name, cookie.value]));
    cookieMap.set("accessToken", tokens.accessToken);
    cookieMap.set("refreshToken", tokens.refreshToken);

    if (tokens.sessionToken) {
        cookieMap.set("better-auth.session_token", tokens.sessionToken);
    }

    return Array.from(cookieMap.entries())
        .map(([name, value]) => `${name}=${value}`)
        .join("; ");
}

function applyAuthCookies(
    response: NextResponse,
    refreshedTokens: RefreshedTokens | null,
    shouldClearStaleCookies: boolean,
): NextResponse {
    if (refreshedTokens) {
        const cookieOptions = {
            httpOnly: true,
            secure: true,
            sameSite: "lax" as const,
            path: "/",
        };

        response.cookies.set("accessToken", refreshedTokens.accessToken, {
            ...cookieOptions,
            maxAge: getTokenMaxAge(refreshedTokens.accessToken),
        });

        response.cookies.set("refreshToken", refreshedTokens.refreshToken, {
            ...cookieOptions,
            maxAge: getTokenMaxAge(refreshedTokens.refreshToken, 7 * DEFAULT_COOKIE_MAX_AGE),
        });

        if (refreshedTokens.sessionToken) {
            response.cookies.set("better-auth.session_token", refreshedTokens.sessionToken, {
                ...cookieOptions,
                maxAge: DEFAULT_COOKIE_MAX_AGE,
            });
        }
    } else if (shouldClearStaleCookies) {
        response.cookies.delete("accessToken");
        response.cookies.delete("refreshToken");
        response.cookies.delete("better-auth.session_token");
    }

    return response;
}


export async function proxy(request: NextRequest) {
    try {
        const { pathname } = request.nextUrl; // eg /dashboard, /admin/dashboard, /doctor/dashboard
        let accessToken = request.cookies.get("accessToken")?.value;
        let refreshToken = request.cookies.get("refreshToken")?.value;
        let sessionToken = request.cookies.get("better-auth.session_token")?.value;

        let decodedAccessToken = accessToken
            ? jwtUtils.verifyToken(accessToken, process.env.JWT_ACCESS_SECRET as string).data
            : undefined;

        let isValidAccessToken = Boolean(
            accessToken
            && sessionToken
            && decodedAccessToken
            && decodedAccessToken.emailVerified !== false
        );

        let refreshedTokens: RefreshedTokens | null = null;
        let shouldClearStaleCookies = false;

        // Proactively refresh if expiring soon, or seamlessly recover if accessToken expired while refreshToken + sessionToken exist
        const shouldAttemptRefresh = Boolean(
            refreshToken
            && sessionToken
            && (
                !decodedAccessToken
                || (isValidAccessToken && accessToken && (await isTokenExpiringSoon(accessToken)))
            )
        );

        if (shouldAttemptRefresh && refreshToken && sessionToken) {
            const refreshResult = await requestNewTokensWithRefreshToken(refreshToken, sessionToken);

            if (refreshResult.ok && refreshResult.tokens) {
                refreshedTokens = refreshResult.tokens;
                accessToken = refreshResult.tokens.accessToken;
                refreshToken = refreshResult.tokens.refreshToken;
                sessionToken = refreshResult.tokens.sessionToken ?? sessionToken;

                decodedAccessToken = jwtUtils.verifyToken(
                    accessToken,
                    process.env.JWT_ACCESS_SECRET as string,
                ).data;

                isValidAccessToken = Boolean(
                    accessToken
                    && sessionToken
                    && decodedAccessToken
                    && decodedAccessToken.emailVerified !== false
                );
            } else if (refreshResult.status === 401 && !isValidAccessToken) {
                shouldClearStaleCookies = true;
            }
        }

        const createNextResponse = () => {
            if (refreshedTokens) {
                const requestHeaders = new Headers(request.headers);
                requestHeaders.set("x-token-refreshed", "1");
                requestHeaders.set("cookie", buildUpdatedCookieHeader(request, refreshedTokens));

                return applyAuthCookies(
                    NextResponse.next({
                        request: {
                            headers: requestHeaders,
                        },
                    }),
                    refreshedTokens,
                    false,
                );
            }

            return applyAuthCookies(NextResponse.next(), null, shouldClearStaleCookies);
        };

        const createRedirectResponse = (url: URL) =>
            applyAuthCookies(NextResponse.redirect(url), refreshedTokens, shouldClearStaleCookies);

        const routerOwner = getRouteOwner(pathname);

        // If an unverified accessToken cookie exists from an older session, redirect straight to verify-email
        if (decodedAccessToken && decodedAccessToken.emailVerified === false && pathname !== "/verify-email" && routerOwner !== null) {
            const verifyEmailUrl = new URL("/verify-email", request.url);
            if (typeof decodedAccessToken.email === "string") {
                verifyEmailUrl.searchParams.set("email", decodedAccessToken.email);
            }
            return createRedirectResponse(verifyEmailUrl);
        }

        let userRole: UserRole | null = null;

        if (decodedAccessToken) {
            userRole = decodedAccessToken.role as UserRole;
        }

        const unifySuperAdminAndAdminRole = userRole === "SUPER_ADMIN" ? "ADMIN" : userRole;

        userRole = unifySuperAdminAndAdminRole;

        const isAuth = isAuthRoute(pathname);

        // Keep authenticated users out of guest-only authentication pages.
        if (isAuth && isValidAccessToken) {
            return createRedirectResponse(new URL(getDefaultDashboardRoute(userRole as UserRole), request.url));
        }

        // Rule - 2 : User is trying to access reset password page
        if (pathname === "/reset-password") {

            const email = request.nextUrl.searchParams.get("email");

            // case - 1 user has needPasswordChange true
            //no need for case 1 if need password change is handled from change-password page
            if (accessToken && email) {
                const userInfo = await getUserInfo({ accessToken, sessionToken });

                if (
                    userInfo?.needPasswordChange
                    || userInfo?.email?.toLowerCase() === email.toLowerCase()
                ) {
                    return createNextResponse();
                } else {
                    return createRedirectResponse(new URL(getDefaultDashboardRoute(userRole as UserRole), request.url));
                }
            }

            // Case-2 user coming from forgot password

            if (email) {
                return createNextResponse();
            }

            return createNextResponse();
        }

        // Rule-3 User trying to access Public route -> allow
        if (routerOwner === null) {
            return createNextResponse();
        }

        // Rule - 4 User is Not logged in but trying to access protected route -> redirect to login
        if (!accessToken || !isValidAccessToken) {
            const loginUrl = new URL("/login", request.url);
            loginUrl.searchParams.set("redirect", pathname);
            return createRedirectResponse(loginUrl);
        }

        //Rule - Enforcing user to stay in reset password or verify email page if their needPasswordChange or isEmailVerified flags are not satisfied respectively

        if (accessToken) {
            const userInfo = await getUserInfo({ accessToken, sessionToken });

            if (userInfo) {
                // need email verification scenario
                if (userInfo.emailVerified === false) {
                    if (pathname !== "/verify-email") {
                        const verifyEmailUrl = new URL("/verify-email", request.url);
                        verifyEmailUrl.searchParams.set("email", userInfo.email);
                        return createRedirectResponse(verifyEmailUrl);
                    }

                    return createNextResponse();
                }

                if (userInfo.emailVerified && pathname === "/verify-email") {
                    return createRedirectResponse(new URL(getDefaultDashboardRoute(userRole as UserRole), request.url));
                }

                // need password change scenario
                if (userInfo.needPasswordChange) {
                    if (pathname !== "/reset-password") {
                        const resetPasswordUrl = new URL("/reset-password", request.url);
                        resetPasswordUrl.searchParams.set("email", userInfo.email);
                        return createRedirectResponse(resetPasswordUrl);
                    }

                    return createNextResponse();
                }

                if (!userInfo.needPasswordChange && pathname === "/reset-password") {
                    return createRedirectResponse(new URL(getDefaultDashboardRoute(userRole as UserRole), request.url));
                }
            }
        }

        // Rule - 5 User trying to access Common protected route -> allow
        if (routerOwner === "COMMON") {
            return createNextResponse();
        }

        //Rule-6 User trying to visit role based protected but doesn't have required role -> redirect to their default dashboard

        if (routerOwner === "ADMIN" || routerOwner === "DOCTOR" || routerOwner === "PATIENT") {
            if (routerOwner !== userRole) {
                return createRedirectResponse(new URL(getDefaultDashboardRoute(userRole as UserRole), request.url));
            }
        }

        return createNextResponse();

    } catch (error) {
        console.error("Error in proxy middleware:", error);
    }
}

export const config = {
    matcher: [
        /*
         * Match all request paths except for the ones starting with:
         * - api (API routes)
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico, sitemap.xml, robots.txt (metadata files)
         */
        '/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.well-known).*)',
    ]
}