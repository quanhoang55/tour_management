import axios from "axios";
import { supabase } from "./supabase";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use(async (config) => {
  const requestPath = config.url || "";
  const isStaffRequest = requestPath.includes("/admin/") || requestPath.includes("/ops/") || requestPath.includes("/guide/") || requestPath.includes("/management/");
  const isBookingRead = requestPath === "/bookings/me" || /^\/bookings\/\d+$/.test(requestPath);
  const adminToken = (isStaffRequest || isBookingRead) ? localStorage.getItem("fieldwork_admin_token") : null;
  if (isStaffRequest && adminToken) {
    config.headers.Authorization = `Bearer ${adminToken}`;
    return config;
  }
  const { data } = await supabase.auth.getSession();
  if (data.session?.access_token) {
    config.headers.Authorization = `Bearer ${data.session.access_token}`;
  } else if (isBookingRead && adminToken) {
    // The dashboard can use the admin session as a fallback in local development.
    config.headers.Authorization = `Bearer ${adminToken}`;
  }
  return config;
});

export function apiMessage(
  error: unknown,
  fallback = "Không thể kết nối máy chủ",
) {
  if (axios.isAxiosError(error)) {
    return (
      error.response?.data?.error?.message ||
      error.response?.data?.detail ||
      fallback
    );
  }
  return fallback;
}
