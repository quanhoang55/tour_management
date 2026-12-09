import { useQuery } from "@tanstack/react-query";
import { getDepartures, getTour, getTours } from "../api/tours";

export function useTours(params: { q?: string; diem_den?: string }) {
  return useQuery({
    queryKey: ["tours", params],
    queryFn: () => getTours({ ...params, page: 1, page_size: 20 }),
  });
}

export function useTour(tourId?: string) {
  return useQuery({
    queryKey: ["tour", tourId],
    queryFn: () => getTour(tourId!),
    enabled: Boolean(tourId),
  });
}

export function useDepartures(tourId?: string) {
  return useQuery({
    queryKey: ["departures", tourId],
    queryFn: () => getDepartures(tourId!),
    enabled: Boolean(tourId),
  });
}
