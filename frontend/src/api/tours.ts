import { api } from "./client";
import type { Departure, Tour, TourDetail } from "../types/api";

export async function getTours(params: {
  q?: string;
  diem_den?: string;
  page?: number;
  page_size?: number;
}) {
  const { data } = await api.get<Tour[]>("/tours", { params });
  return data;
}

export async function getTour(tourId: string) {
  const { data } = await api.get<TourDetail>(`/tours/${tourId}`);
  return data;
}

export async function getDepartures(tourId: string) {
  const { data } = await api.get<Departure[]>(`/tours/${tourId}/departures`);
  return data;
}
