
import { ApiResponse } from "@/types/api.types";
import axios from "axios"
import { isTokenExpiringSoon, setTokenInCookies } from "../tokenUtils";
import { cookies, headers } from "next/headers";
import { requestNewTokensWithRefreshToken, type RefreshedTokens } from "@/services/auth.services";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

if (!API_BASE_URL) {
    throw new Error("API_BASE_URL is not defined in environment variables")
}


async function tryRefreshToken(
    accessToken: string,
    refreshToken: string,
    sessionToken: string,
): Promise<RefreshedTokens | null> {
    if (!(await isTokenExpiringSoon(accessToken))) {
        return null;
    }

    const requestHeader = await headers()

    if (requestHeader.get("x-token-refreshed") === "1") {
        return null;
    }

    try {
        const result = await requestNewTokensWithRefreshToken(refreshToken, sessionToken);

        if (!result.ok || !result.tokens) {
            return null;
        }

        try {
            await setTokenInCookies("accessToken", result.tokens.accessToken);
            await setTokenInCookies("refreshToken", result.tokens.refreshToken);

            if (result.tokens.sessionToken) {
                await setTokenInCookies("better-auth.session_token", result.tokens.sessionToken, 24 * 60 * 60);
            }
        } catch {
            // cookies().set() is disallowed during Server Component renders; still use refreshed tokens for this request
        }

        return result.tokens;
    } catch (error) {
        console.error("Error refreshing token in http client:", error);
        return null;
    }

}

const axiosInstance = async () => {

    const cookieStore = await cookies();
    const accessToken = cookieStore.get("accessToken")?.value;
    const refreshToken = cookieStore.get("refreshToken")?.value;
    const sessionToken = cookieStore.get("better-auth.session_token")?.value;

    let refreshedTokens: RefreshedTokens | null = null;

    if (accessToken && refreshToken && sessionToken) {
        refreshedTokens = await tryRefreshToken(accessToken, refreshToken, sessionToken);
    }

    const cookieMap = new Map(cookieStore.getAll().map((cookie) => [cookie.name, cookie.value]));

    if (refreshedTokens) {
        cookieMap.set("accessToken", refreshedTokens.accessToken);
        cookieMap.set("refreshToken", refreshedTokens.refreshToken);

        if (refreshedTokens.sessionToken) {
            cookieMap.set("better-auth.session_token", refreshedTokens.sessionToken);
        }
    }

    const cookieHeader = Array.from(cookieMap.entries())
        .map(([name, value]) => `${name}=${value}`)
        .join("; ");




    const instance = axios.create({
        baseURL: API_BASE_URL,
        timeout: 30000,
        headers: {
            "Content-Type": "application/json",
            Cookie: cookieHeader
        }
    })

    return instance
}

export interface ApiRequestOptions {
    params?: Record<string, unknown>,
    headers?: Record<string, string>
}


const httpGet = async <TData>(endPoint: string, options?: ApiRequestOptions): Promise<ApiResponse<TData>> => {

    try {

        const instance = await axiosInstance();

        const response = await instance.get<ApiResponse<TData>>(endPoint, {
            params: options?.params,
            headers: options?.headers
        })

        return response.data

    } catch (error) {

        console.error(`GET request to ${endPoint} failed:`, error)

        throw error

    }
}


const httpPost = async <TData>(endPoint: string, data: unknown, options?: ApiRequestOptions): Promise<ApiResponse<TData>> => {
    try {

        const instance = await axiosInstance();

        const response = await instance.post<ApiResponse<TData>>(endPoint, data, {
            params: options?.params,
            headers: options?.headers
        })

        return response.data;

    } catch (error) {

        console.error(
            `POST request to ${endPoint} failed:`,
            error instanceof Error ? error.message : "Unknown error"
        )

        throw (error)

    }
}

const httpPut = async <TData>(endPoint: string, data: unknown, options?: ApiRequestOptions): Promise<ApiResponse<TData>> => {
    try {

        const instance = await axiosInstance();

        const response = await instance.put<ApiResponse<TData>>(endPoint, data, {
            params: options?.params,
            headers: options?.headers
        })

        return response.data;

    } catch (error) {

        console.error(`PUT request to ${endPoint} failed:`, error)

        throw (error)

    }
}


const httpPatch = async <TData>(endPoint: string, data: unknown, options?: ApiRequestOptions): Promise<ApiResponse<TData>> => {
    try {

        const instance = await axiosInstance();

        const response = await instance.patch<ApiResponse<TData>>(endPoint, data, {
            params: options?.params,
            headers: options?.headers
        })

        return response.data;

    } catch (error) {

        console.error(`PATCH request to ${endPoint} failed:`, error)

        throw (error)

    }
}
const httpDelete = async <TData>(endPoint: string, options?: ApiRequestOptions): Promise<ApiResponse<TData>> => {
    try {

        const instance = await axiosInstance();

        const response = await instance.delete<ApiResponse<TData>>(endPoint, {
            params: options?.params,
            headers: options?.headers
        })

        return response.data;

    } catch (error) {

        console.error(`DELETE request to ${endPoint} failed:`, error)

        throw (error)

    }
}




export const httpClient = {
    get: httpGet,
    post: httpPost,
    put: httpPut,
    patch: httpPatch,
    delete: httpDelete
}