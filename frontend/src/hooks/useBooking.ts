import { useMutation, useQuery } from "@tanstack/react-query";
import { createBooking, getMyBookings, payBooking } from "../api/bookings";
import { useAuth } from "./useAuth";

export function useCreateBooking() {
  return useMutation({ mutationFn: createBooking });
}

export function useMyBookings() {
  const { session } = useAuth();
  const hasAdminSession = Boolean(localStorage.getItem("fieldwork_admin_token"));
  return useQuery({ queryKey: ["bookings", "me", hasAdminSession ? "admin" : "customer"], queryFn: getMyBookings, enabled: Boolean(session || hasAdminSession) });
}

export function usePayBooking() {
  return useMutation({ mutationFn: payBooking });
}
