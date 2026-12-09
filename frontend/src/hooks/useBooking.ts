import { useMutation, useQuery } from "@tanstack/react-query";
import { createBooking, getMyBookings } from "../api/bookings";
import { useAuth } from "./useAuth";

export function useCreateBooking() {
  return useMutation({ mutationFn: createBooking });
}

export function useMyBookings() {
  const { session } = useAuth();
  return useQuery({ queryKey: ["bookings", "me"], queryFn: getMyBookings, enabled: Boolean(session) });
}
