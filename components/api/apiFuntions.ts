"use client";

import { scrubPlaceholderEmails } from "@/lib/placeholder-email";
import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getPersistor, getStore, resetStore } from "@/store";
import { isProMarketingPath } from "@/lib/pro-paths";
import {
  isSessionReplacedPayload,
  rememberSessionReplacedNotice,
  sessionReplacedMessage,
} from "@/lib/session-replaced";
import {
  clearAuth,
  logout as logoutAction,
  updateAuthTokens,
  updateAuthUser,
  type AuthPayload,
  type AuthUser,
} from "@/store/authSlice";
import { decryptData } from "./encrypted";
import { apiErrorToastId } from "./toast-api-error";
import { authApi, userApi } from "./ApiRoutesFile";
import { clearClientCache } from "@/lib/client-cache";
import {
  PHONE_VERIFICATION_REQUIRED,
  requestPhoneVerification,
} from "@/lib/auth/phone-verification";

export type QueryParams = Record<
  string,
  string | number | boolean | null | undefined
>;

export type RequestOptions = {
  silent?: boolean;
  multipart?: boolean;
  token?: string | null;
  config?: AxiosRequestConfig;
  /** Skip token-refresh retry on 401 (login/register/OTP/etc.). */
  skipLogoutOn401?: boolean;
  /** Bypass the short-lived successful-GET cache (force a network round-trip). */
  force?: boolean;
  /** Override default GET reuse window for this request only. */
  cacheTtlMs?: number;
};

export type LogoutOptions = {
  silent?: boolean;
  skipRedirect?: boolean;
  /** Another tab already signed out (and revoked the session): clear this tab only, no server call. */
  localOnly?: boolean;
};

const API_BASE_URL = String(process.env.NEXT_PUBLIC_API_BASE_URL || "").trim();

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function buildUrl(endpoint: string): string {
  const base = String(API_BASE_URL || "").replace(/\/+$/, "");
  const path = String(endpoint || "").replace(/^\/+/, "");
  if (!base) return `/${path}`;
  return `${base}/${path}`;
}

let authMePromise: Promise<AuthUser | null> | null = null;
let logoutInFlight = false;
/** The refresh call answered SESSION_REPLACED: its body (message), else null. */
let refreshSessionReplaced: unknown = null;
let refreshInFlight: Promise<boolean> | null = null;

/** Share identical in-flight GET requests (endpoint + params). */
const getInFlight = new Map<string, Promise<unknown>>();

/**
 * Reuse successful GETs across navigations / remounts so marketplace pages
 * feel instant. Cleared on mutations, realtime invalidation, or focus refresh.
 */
const getRecentSuccess = new Map<string, { at: number; data: unknown }>();
const GET_RECENT_TTL_MS = 45_000;

function clearAuthMeCache(): void {
  authMePromise = null;
}

function clearRequestCaches(): void {
  getInFlight.clear();
  getRecentSuccess.clear();
  // Customer portal page cache (lib/client-cache.ts): never show the previous user's data.
  clearClientCache();
}

/** The tab switched to another signed-in user (per-role sessions): forget the previous user's cached answers. */
export function clearSessionCaches(): void {
  clearAuthMeCache();
  clearRequestCaches();
  refreshInFlight = null;
}

/** Drop all short-lived GET results (or those matching an endpoint root). */
export function invalidateGetCache(endpointOrRoot?: string): void {
  if (!endpointOrRoot) {
    getRecentSuccess.clear();
    return;
  }
  invalidateCachedGets(endpointOrRoot);
}

export function clearGetCache(): void {
  getRecentSuccess.clear();
}

function buildGetRequestKey(
  endpoint: string,
  params?: QueryParams,
  options?: RequestOptions,
): string {
  const normalizedParams: Record<string, string> = {};
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === "") continue;
      normalizedParams[key] = String(value);
    }
  }
  const tokenScope =
    options?.token === null
      ? "anon"
      : options?.token
        ? `tok:${options.token.slice(0, 12)}`
        : "session";
  return `${String(endpoint || "").replace(/^\/+/, "")}?${JSON.stringify(normalizedParams)}|${tokenScope}`;
}

function endpointRoot(endpoint: string): string {
  const clean = String(endpoint || "")
    .replace(/^\/+/, "")
    .split("?")[0];
  return clean
    .replace(/\/(status|convert-to-estimate|archive|unarchive|accept|decline|cancel|close|complete|send)(\/.*)?$/i, "")
    .replace(/\/[a-f\d]{24}(\/.*)?$/i, "")
    .replace(/\/[a-zA-Z0-9_-]{20,}(\/.*)?$/i, "");
}

/** Drop cached GETs for this resource after POST/PUT/DELETE. */
function invalidateCachedGets(endpoint: string): void {
  const root = endpointRoot(endpoint);
  if (!root) return;
  for (const key of Array.from(getRecentSuccess.keys())) {
    if (key.startsWith(root)) getRecentSuccess.delete(key);
  }
}

/** Decrypt the persisted `userData` blob from Redux. */
export function getPersistedAuth(): AuthPayload | null {
  if (!isBrowser()) return null;
  try {
    const encrypted = getStore().getState().auth.userData;
    if (!encrypted) return null;
    return decryptData<AuthPayload>(encrypted);
  } catch {
    return null;
  }
}

export function getAuthToken(): string | null {
  if (!isBrowser()) return null;
  const fromPersist = getPersistedAuth()?.token;
  if (fromPersist) return fromPersist;
  return getStore().getState().auth.token;
}

export function getRefreshToken(): string | null {
  if (!isBrowser()) return null;
  const fromPersist = getPersistedAuth()?.refreshToken;
  if (typeof fromPersist === "string" && fromPersist) return fromPersist;
  return getStore().getState().auth.refreshToken;
}

export function getAuthUser(): AuthUser | null {
  if (!isBrowser()) return null;
  const fromPersist = getPersistedAuth()?.user;
  if (fromPersist) return fromPersist;
  return getStore().getState().auth.user;
}

function getBearerToken(override?: string | null): string | null {
  // `token: null` means anonymous — do not fall back to the session JWT.
  if (override === null) return null;
  if (typeof override === "string" && override) return override;
  return getAuthToken();
}

export function extractErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) {
    if (typeof error === "string" && error.trim()) return error.trim();
    if (error instanceof Error && error.message) return error.message;
    return "Something went wrong. Please try again.";
  }

  const data = error.response?.data as
    | {
        message?: string;
        error?: string;
        errors?: Array<string | { field?: string; message?: string }>;
      }
    | string
    | undefined;

  if (typeof data === "string" && data.trim()) return data.trim();

  if (data && typeof data === "object") {
    const fieldErrors = Array.isArray(data.errors)
      ? data.errors
          .map((item) => {
            if (typeof item === "string") return item.trim();
            const field = item.field?.trim();
            const msg = item.message?.trim();
            if (field && msg) return `${field}: ${msg}`;
            return msg || field || "";
          })
          .filter(Boolean)
      : [];

    const apiMessage =
      (typeof data.message === "string" && data.message.trim()) ||
      (typeof data.error === "string" && data.error.trim()) ||
      "";

    if (apiMessage && fieldErrors.length > 0) {
      if (fieldErrors.length === 1 && fieldErrors[0] === apiMessage) {
        return apiMessage;
      }
      if (/validation error/i.test(apiMessage)) return fieldErrors.join(" · ");
      return `${apiMessage} — ${fieldErrors.join(" · ")}`;
    }

    if (apiMessage) return apiMessage;
    if (fieldErrors.length > 0) return fieldErrors.join(" · ");
  }

  if (error.code === "ERR_NETWORK") {
    return "Network error. Check your connection and try again.";
  }

  if (error.response?.status === 500) {
    return "Server error. Please try again shortly.";
  }

  return error.message || "Request failed. Please try again.";
}

export function showApiErrorToast(
  errorOrMessage: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  const message =
    typeof errorOrMessage === "string" && errorOrMessage.trim()
      ? errorOrMessage.trim()
      : extractErrorMessage(errorOrMessage) || fallback;
  if (isBrowser()) toast.error(message);
  return message;
}

/**
 * Tell the server this session is over (tokens revoked, live sockets closed). Fire-and-forget
 * with keepalive so it still goes out while the page navigates to the login screen; plain fetch,
 * so a 401 here (already signed out / session replaced) never re-enters the logout flow.
 * Previous: logout only cleared this browser — the tokens kept working until they expired.
 */
function revokeSessionOnServer(): void {
  if (!isBrowser()) return;
  const token = getAuthToken();
  if (!token) return;
  const refreshToken = getRefreshToken();
  try {
    void fetch(buildUrl(authApi.logout), {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(refreshToken ? { refreshToken } : {}),
    }).catch(() => undefined);
  } catch {
    /* offline: the token still expires on its own */
  }
}

export function handleUserLogout(options: LogoutOptions = {}): void {
  if (logoutInFlight) return;
  logoutInFlight = true;

  try {
    // Read the tokens before the store is cleared below.
    if (!options.localOnly) revokeSessionOnServer();
    clearAuthMeCache();
    clearRequestCaches();
    if (isBrowser()) {
      try {
        // Central reset: clears auth, location, categories, and every other slice.
        getStore().dispatch(resetStore());
        void getPersistor().purge();
      } catch {
        try {
          getStore().dispatch(logoutAction());
        } catch {
          getStore().dispatch(clearAuth());
        }
      }

      if (!options.silent) {
        toast.success("Signed out successfully");
      }

      if (!options.skipRedirect) {
        const path = window.location.pathname || "";
        const isAuthPage =
          path.startsWith("/login") ||
          path.startsWith("/register") ||
          path.startsWith("/signup") ||
          path.startsWith("/verify-otp") ||
          path.startsWith("/pro/login") ||
          path.startsWith("/pros/join") ||
          path.startsWith("/pro/verify-otp") ||
          path.startsWith("/forgot-password") ||
          path.startsWith("/verify-forgot-otp") ||
          path.startsWith("/reset-password") ||
          path.startsWith("/pro/forgot-password") ||
          path.startsWith("/pro/verify-forgot-otp") ||
          path.startsWith("/pro/reset-password") ||
          path.startsWith("/contractor/login") ||
          path.startsWith("/technical/login");

        if (!isAuthPage) {
          window.location.href = path.startsWith("/contractor")
            ? "/contractor/login"
            : path.startsWith("/technical")
              ? "/technical/login"
              : path === "/pro" || path.startsWith("/pro/") || isProMarketingPath(path)
                ? "/pro/login"
                : "/login";
        }
      }
    }
  } finally {
    if (isBrowser()) {
      window.setTimeout(() => {
        logoutInFlight = false;
      }, 800);
    } else {
      logoutInFlight = false;
    }
  }
}

function isSessionReplaced(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 401 && isSessionReplacedPayload(error.response?.data);
}

/**
 * 401 SESSION_REPLACED (signed in on another device): clear the session and go to the login page,
 * which shows the backend's message. No refresh attempt. Safe to call many times — one toast,
 * one logout.
 */
function endReplacedSession(body: unknown): void {
  if (!isBrowser() || !getAuthToken()) return;
  const message = sessionReplacedMessage(body);
  rememberSessionReplacedNotice(message);
  toast.error(message, { id: "session-replaced" });
  handleUserLogout({ silent: true });
}

function errorCodeOf(error: unknown): string {
  if (!axios.isAxiosError(error)) return "";
  const data = error.response?.data as { code?: unknown } | undefined;
  return typeof data?.code === "string" ? data.code : "";
}

/**
 * The account itself lost access (deleted by an admin, or set inactive /
 * suspended / banned). Refreshing can't help, so the session ends.
 */
// Crew deactivated by their company get their own text (backend utils/crewStatus.js).
const ACCOUNT_BLOCKED_MESSAGE =
  /^(This account has been deleted\.?|User account is (inactive|suspended|banned|deleted)|Your (technician|contractor) account is inactive\..*)$/;

function isAccountBlocked(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  if (status !== 401 && status !== 403) return false;
  const message = (error.response?.data as { message?: unknown } | undefined)?.message;
  return typeof message === "string" && ACCOUNT_BLOCKED_MESSAGE.test(message.trim());
}

function notifyRequestError(error: unknown, silent?: boolean): void {
  if (!isBrowser()) return;
  // The portal answers this with the verification modal instead of a toast.
  if (errorCodeOf(error) === PHONE_VERIFICATION_REQUIRED) {
    requestPhoneVerification();
    return;
  }
  if (isSessionReplaced(error)) {
    endReplacedSession(axios.isAxiosError(error) ? error.response?.data : null);
    return;
  }
  // Only an open session is ended here. A refused sign-in ("Your technician account is inactive…",
  // "This account has been deleted") is shown once by the login screen's own toast.
  // Previous: toasted here too, so the login page showed the message twice.
  if (isAccountBlocked(error) && getAuthToken()) {
    // One toast however many requests were in flight.
    toast.error(extractErrorMessage(error), { id: "account-blocked" });
    handleUserLogout({ silent: true });
    return;
  }
  if (silent) return;
  const message = extractErrorMessage(error);
  // Same id as toastApiError(): a form that shows this error too doesn't stack a second toast.
  toast.error(message, { id: apiErrorToastId(message) });
}

/** Exact backend messages that mean the access token should be refreshed. */
const TOKEN_REFRESH_MESSAGES = new Set([
  "Session has been terminated. Please login again.",
  "Session expired, please login again",
  "Invalid or expired token",
]);

/**
 * True only when a 401 indicates an expired/terminated session token
 * (not a generic unauthorized / wrong-credentials response).
 */
function isTokenExpiredUnauthorized(error: unknown): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 401) {
    return false;
  }

  const data = error.response?.data as
    | {
        message?: unknown;
        code?: unknown;
        name?: unknown;
        error?: unknown;
      }
    | string
    | undefined;

  if (typeof data === "string") {
    const trimmed = data.trim();
    return (
      TOKEN_REFRESH_MESSAGES.has(trimmed) ||
      trimmed === "TokenExpiredError" ||
      /TokenExpiredError/i.test(trimmed)
    );
  }

  if (!data || typeof data !== "object") return false;

  const message =
    typeof data.message === "string" ? data.message.trim() : "";
  if (TOKEN_REFRESH_MESSAGES.has(message)) return true;
  if (message === "TokenExpiredError") return true;

  const code = typeof data.code === "string" ? data.code.trim() : "";
  const name = typeof data.name === "string" ? data.name.trim() : "";
  const nestedError =
    typeof data.error === "string"
      ? data.error.trim()
      : data.error &&
          typeof data.error === "object" &&
          typeof (data.error as { name?: unknown }).name === "string"
        ? String((data.error as { name: string }).name).trim()
        : "";

  return (
    code === "TokenExpiredError" ||
    name === "TokenExpiredError" ||
    nestedError === "TokenExpiredError"
  );
}

/**
 * Call refresh-token once, replace the access token in persisted auth data,
 * and return true if the original request should be retried.
 */
async function attemptTokenRefresh(): Promise<boolean> {
  if (!isBrowser()) return false;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return false;

    try {
      const res = await axios.post<{
        success?: boolean;
        tokens?: { accessToken?: string; refreshToken?: string };
        token?: string;
        refreshToken?: string;
      }>(
        buildUrl(authApi.refreshToken),
        { refreshToken },
        {
          headers: { "Content-Type": "application/json" },
          timeout: 30_000,
        },
      );

      const accessToken =
        res.data?.tokens?.accessToken ||
        (typeof res.data?.token === "string" ? res.data.token : "");
      const nextRefresh =
        res.data?.tokens?.refreshToken ||
        (typeof res.data?.refreshToken === "string"
          ? res.data.refreshToken
          : undefined);

      if (!accessToken) return false;

      getStore().dispatch(
        updateAuthTokens({
          accessToken,
          refreshToken: nextRefresh,
        }),
      );
      return true;
    } catch (refreshError) {
      if (isSessionReplaced(refreshError) && axios.isAxiosError(refreshError)) {
        refreshSessionReplaced = refreshError.response?.data ?? {};
      }
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/**
 * The realtime socket was refused because the access token expired (connect_error code
 * "TokenExpiredError", WS-021). Refresh it over HTTP once; the new token re-creates the socket.
 */
export function refreshTokenForSocket(): Promise<boolean> {
  return attemptTokenRefresh();
}

function handleHttpError(
  error: unknown,
  options?: RequestOptions | boolean,
): never {
  const silent = typeof options === "boolean" ? options : options?.silent;

  // Expired/invalid session tokens are refreshed + retried in unwrapWithRefresh.
  // If refresh fails there, the user is logged out before this runs.
  notifyRequestError(error, silent);
  throw error;
}

function createApiClient(): AxiosInstance {
  const instance = axios.create({
    baseURL: String(API_BASE_URL || "").replace(/\/+$/, "") || undefined,
    timeout: 30_000,
  });

  instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    const headers = config.headers;
    const isMultipart =
      typeof FormData !== "undefined" && config.data instanceof FormData;

    if (!isMultipart && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const anon =
      headers.get("X-Skip-Auth") === "1" || headers.get("X-Skip-Auth") === "true";
    if (anon) {
      headers.delete("X-Skip-Auth");
      headers.delete("Authorization");
    } else if (!headers.has("Authorization") && isBrowser()) {
      const token = getAuthToken();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    }

    return config;
  });

  instance.interceptors.response.use(
    (response: AxiosResponse) => {
      // Unclaimed listings carry a synthetic `…@unclaimed-listing.invalid` e-mail: never show it.
      scrubPlaceholderEmails(response.data);
      return response;
    },
    (error: AxiosError) => Promise.reject(error),
  );

  return instance;
}

const http = createApiClient();

function resolveConfig(options: RequestOptions = {}): AxiosRequestConfig {
  const headers: Record<string, string> = {};
  if (options.token === null) {
    // Public/anonymous calls — block the request interceptor from attaching a session JWT.
    headers["X-Skip-Auth"] = "1";
  } else {
    const token = getBearerToken(options.token);
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  return {
    ...options.config,
    headers: {
      ...headers,
      ...(options.config?.headers as Record<string, string> | undefined),
    },
  };
}

type RequestRunner<T> = () => Promise<AxiosResponse<T>>;

async function unwrapWithRefresh<T>(
  run: RequestRunner<T>,
  options?: RequestOptions,
): Promise<T> {
  try {
    const response = await run();
    return response.data;
  } catch (error) {
    const skipAuth =
      Boolean(options?.skipLogoutOn401) || options?.token === null;

    if (!skipAuth && isTokenExpiredUnauthorized(error)) {
      const refreshed = await attemptTokenRefresh();
      if (refreshed) {
        try {
          const retry = await run();
          return retry.data;
        } catch (retryError) {
          // New access token still rejected — end the session.
          handleUserLogout({ silent: true });
          handleHttpError(retryError, options);
        }
      }

      // Refresh refused because another device signed in: friendly notice, no generic toast.
      if (refreshSessionReplaced) {
        const body = refreshSessionReplaced;
        refreshSessionReplaced = null;
        endReplacedSession(body);
        throw error;
      }
      // Access token expired/invalid and refresh failed — force re-login.
      handleUserLogout({ silent: true });
    }

    handleHttpError(error, options);
  }
}

export async function getData<T = unknown>(
  endpoint: string,
  params?: QueryParams,
  options?: RequestOptions,
): Promise<T> {
  const key = buildGetRequestKey(endpoint, params, options);

  const inFlight = getInFlight.get(key);
  if (inFlight) return inFlight as Promise<T>;

  const ttl =
    typeof options?.cacheTtlMs === "number" && Number.isFinite(options.cacheTtlMs)
      ? Math.max(0, options.cacheTtlMs)
      : GET_RECENT_TTL_MS;

  if (!options?.force) {
    const recent = getRecentSuccess.get(key);
    if (recent && Date.now() - recent.at < ttl) {
      return Promise.resolve(recent.data as T);
    }
  }

  let request!: Promise<T>;
  request = unwrapWithRefresh(
    () =>
      http.get<T>(buildUrl(endpoint), {
        ...resolveConfig(options),
        params,
      }),
    options,
  )
    .then((data) => {
      getRecentSuccess.set(key, { at: Date.now(), data });
      return data;
    })
    .finally(() => {
      if (getInFlight.get(key) === request) {
        getInFlight.delete(key);
      }
    });

  getInFlight.set(key, request);
  return request;
}

export async function getDataOptional<T = unknown>(
  endpoint: string,
  params?: QueryParams,
  options?: RequestOptions,
): Promise<T | null> {
  try {
    return await getData<T>(endpoint, params, { ...options, silent: true });
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    notifyRequestError(error, options?.silent);
    throw error;
  }
}

export async function postData<T = unknown>(
  endpoint: string,
  payload?: unknown,
  options?: RequestOptions,
): Promise<T> {
  invalidateCachedGets(endpoint);
  return unwrapWithRefresh(
    () => http.post<T>(buildUrl(endpoint), payload, resolveConfig(options)),
    options,
  );
}

export async function putData<T = unknown>(
  endpoint: string,
  payload?: unknown,
  options?: RequestOptions,
): Promise<T> {
  invalidateCachedGets(endpoint);
  return unwrapWithRefresh(
    () => http.put<T>(buildUrl(endpoint), payload, resolveConfig(options)),
    options,
  );
}

export async function patchData<T = unknown>(
  endpoint: string,
  payload?: unknown,
  options?: RequestOptions,
): Promise<T> {
  invalidateCachedGets(endpoint);
  return unwrapWithRefresh(
    () => http.patch<T>(buildUrl(endpoint), payload, resolveConfig(options)),
    options,
  );
}

export async function deleteData<T = unknown>(
  endpoint: string,
  options?: RequestOptions,
): Promise<T> {
  invalidateCachedGets(endpoint);
  return unwrapWithRefresh(
    () => http.delete<T>(buildUrl(endpoint), resolveConfig(options)),
    options,
  );
}

export const api = {
  get: getData,
  getOptional: getDataOptional,
  post: (endpoint: string, payload?: unknown, isMultipart = false) =>
    postData(endpoint, payload, { multipart: isMultipart }),
  put: (
    endpoint: string,
    payload?: unknown,
    isMultipart = false,
    customToken: string | null = null,
  ) =>
    putData(endpoint, payload, {
      multipart: isMultipart,
      token: customToken,
    }),
  patch: (endpoint: string, payload?: unknown, isMultipart = false) =>
    patchData(endpoint, payload, { multipart: isMultipart }),
  deleteData,
};

/**
 * Refresh latest user via GET /user/me when logged in.
 * Always hits the network (no GET cache). Only updates the persisted `user`
 * (and provider) — never replaces the token unless refresh-token runs first
 * because the access token expired.
 * Callers should invoke this once per session (AuthMeSync) or after explicit
 * profile needs — not on every route change.
 */
export async function refreshAuthMe(): Promise<AuthUser | null> {
  if (!isBrowser()) return null;

  const previousToken = getAuthToken();
  if (!previousToken) return null;
  if (authMePromise) return authMePromise;

  authMePromise = (async () => {
    try {
      invalidateCachedGets(userApi.me);

      const meRes = await getData<{
        user?: AuthUser & { _id?: string; name?: string };
        data?: AuthUser & { _id?: string; name?: string };
        provider?: unknown;
        email?: string;
        phone?: string;
        firstName?: string;
        [key: string]: unknown;
      }>(userApi.me, undefined, { silent: true, force: true });

      // API may return `{ data: user }`, `{ user }`, or the user object itself.
      const nestedData = meRes?.data;
      const rawUser =
        (nestedData &&
        typeof nestedData === "object" &&
        ("email" in nestedData ||
          "phone" in nestedData ||
          "firstName" in nestedData ||
          "_id" in nestedData ||
          "id" in nestedData)
          ? nestedData
          : null) ||
        (meRes?.user && typeof meRes.user === "object" ? meRes.user : null) ||
        (meRes &&
        typeof meRes === "object" &&
        ("email" in meRes || "phone" in meRes || "firstName" in meRes)
          ? (meRes as AuthUser & { _id?: string; name?: string })
          : null);

      if (!rawUser || typeof rawUser !== "object") return null;

      getStore().dispatch(
        updateAuthUser({
          user: rawUser,
          ...(meRes?.provider !== undefined
            ? { provider: meRes.provider }
            : {}),
        }),
      );

      return getAuthUser();
    } finally {
      authMePromise = null;
    }
  })();

  return authMePromise;
}

export function useAuth() {
  const [token, setToken] = useState<string | null>(() =>
    isBrowser() ? getAuthToken() : null,
  );
  const [userData, setUserData] = useState<AuthUser | null>(() =>
    isBrowser() ? getAuthUser() : null,
  );

  useEffect(() => {
    if (!isBrowser()) return;

    const sync = () => {
      clearAuthMeCache();
      setToken(getAuthToken());
      setUserData(getAuthUser());
    };

    window.addEventListener("auth-change", sync);
    window.addEventListener("storage", sync);

    return () => {
      window.removeEventListener("auth-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return {
    token,
    userData,
    handleUserLogout,
    getPersistedAuth,
    getAuthToken,
    getAuthUser,
  };
}

export default function ApiFunction() {
  const auth = useAuth();
  return {
    getData,
    postData,
    putData,
    patchData,
    deleteData,
    getDataOptional,
    get: getData,
    getOptional: getDataOptional,
    post: api.post,
    put: api.put,
    patch: api.patch,
    ...auth,
  };
}
