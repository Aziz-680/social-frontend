import axios from "axios";
import { toast } from "sonner";

let sessionExpirationHandled = false;

export const apiClient = axios.create({
  // Keep REST requests same-origin so browsers don't block the auth cookie as third-party.
  // next.config.ts proxies /api to the configured backend in production.
  baseURL: "/api",
  withCredentials: true,
});

// Global interceptor for session expiration
apiClient.interceptors.response.use(
  (response) => {
    if (response.config.url?.includes("/auth/login")) sessionExpirationHandled = false;
    return response;
  },
  (error) => {
    if (error.response?.status === 401 && typeof window !== "undefined") {
      if (
        !sessionExpirationHandled &&
        !["/login", "/register", "/"].includes(window.location.pathname)
      ) {
        sessionExpirationHandled = true;
        toast.error("Your session has expired. Please sign in again.");
        window.dispatchEvent(new Event("social:session-expired"));
      }
    }
    return Promise.reject(error);
  }
);