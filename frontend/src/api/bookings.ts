import { api } from "./client";
import type { BookingCreate, BookingListItem, BookingResponse, PaymentResponse } from "../types/api";

export async function createBooking(payload: BookingCreate) {
  const { data } = await api.post<BookingResponse>("/bookings", payload);
  return data;
}

export async function getMyBookings() {
  const { data } = await api.get<BookingListItem[]>("/bookings/me");
  return data;
}

export async function payBooking(bookingId: number) {
  const { data } = await api.post<PaymentResponse>(`/bookings/${bookingId}/payments`, { phuong_thuc: "Chuyển khoản" });
  return data;
}
