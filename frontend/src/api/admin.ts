import { api } from "./client";

export type AdminRole = "Điều hành" | "Hướng dẫn viên" | "HDV" | "Quản lý";
export type AdminSection =
  | "overview"
  | "tours"
  | "departures"
  | "bookings"
  | "assignments"
  | "guide"
  | "reports";

export interface AdminLoginRequest {
  username: string;
  password: string;
}

export interface AdminLoginResponse {
  access_token: string;
  token_type: "bearer";
  user_name: string;
  role: AdminRole;
}

export interface TourAdmin {
  ma_tour: number;
  ten_tour: string;
  mo_ta: string | null;
  diem_den: string;
  vi_do: number | string;
  kinh_do: number | string;
  hinh_anh_url: string | null;
  so_ngay: number;
  gia_nguoi_lon: number | string;
  trang_thai: string;
}

export type TourCreate = Omit<TourAdmin, "ma_tour">;
export type TourUpdate = Partial<TourCreate>;

export interface DepartureAdmin {
  ma_lkh: number;
  ma_tour: number;
  ngay_khoi_hanh: string;
  so_cho_toi_da: number;
  so_cho_da_dat: number;
  so_khach_toi_thieu: number;
  trang_thai: string;
}

export type DepartureCreate = Pick<
  DepartureAdmin,
  "ma_tour" | "ngay_khoi_hanh" | "so_cho_toi_da" | "so_khach_toi_thieu"
> & { trang_thai?: string };
export type DepartureUpdate = Partial<
  Pick<
    DepartureAdmin,
    | "ngay_khoi_hanh"
    | "so_cho_toi_da"
    | "so_khach_toi_thieu"
    | "trang_thai"
  >
>;

export interface OpsBooking {
  ma_booking: number;
  ma_nd: number;
  ma_lkh: number;
  thoi_diem_dat: string;
  so_luong_nguoi_lon: number;
  so_luong_tre_em: number;
  tong_tien: number | string;
  trang_thai: string;
}

export interface BookingCancellationResult {
  ma_booking: number;
  trang_thai: string;
  refund_percentage: number;
  refund_amount: number | string;
}

export interface AssignmentState {
  guide_ids: number[];
  vehicle_ids: number[];
  capacity_warning: boolean;
}

export interface AssignmentUpdate {
  guide_ids: number[];
  vehicle_ids: number[];
}

export interface GuideDeparture extends DepartureAdmin {
  tour_name: string;
  destination: string;
}

export interface OverviewReport {
  net_revenue: number | string;
  confirmed_bookings: number;
  completed_bookings: number;
  total_departures: number;
}

export interface RevenueReport {
  successful_payments: number | string;
  successful_refunds: number | string;
  net_revenue: number | string;
}

export interface OccupancyReport {
  ma_lkh: number;
  ma_tour: number;
  ngay_khoi_hanh: string;
  booked_seats: number;
  maximum_seats: number;
  occupancy_rate: number | string;
}

export interface BookingSummaryReport {
  confirmed: number;
  completed: number;
}

export const adminApi = {
  async login(body: AdminLoginRequest) {
    return (await api.post<AdminLoginResponse>("/admin/auth/login", body)).data;
  },
  async tours(q?: string) {
    return (await api.get<TourAdmin[]>("/ops/tours", { params: q ? { q } : {} })).data;
  },
  async tour(id: number) {
    return (await api.get<TourAdmin>(`/ops/tours/${id}`)).data;
  },
  async createTour(body: TourCreate) {
    return (await api.post<TourAdmin>("/ops/tours", body)).data;
  },
  async updateTour(id: number, body: TourUpdate) {
    return (await api.patch<TourAdmin>(`/ops/tours/${id}`, body)).data;
  },
  async deleteTour(id: number) {
    await api.delete(`/ops/tours/${id}`);
  },
  async uploadTourImage(id: number, image: File) {
    const body = new FormData();
    body.append("image", image);
    return (
      await api.post<{ ma_tour: number; hinh_anh_url: string }>(
        `/ops/tours/${id}/image`,
        body,
        { headers: { "Content-Type": "multipart/form-data" } },
      )
    ).data;
  },
  async departures(filters?: { ma_tour?: number; trang_thai?: string }) {
    return (await api.get<DepartureAdmin[]>("/ops/departures", { params: filters })).data;
  },
  async departure(id: number) {
    return (await api.get<DepartureAdmin>(`/ops/departures/${id}`)).data;
  },
  async createDeparture(body: DepartureCreate) {
    return (await api.post<DepartureAdmin>("/ops/departures", body)).data;
  },
  async updateDeparture(id: number, body: DepartureUpdate) {
    return (await api.patch<DepartureAdmin>(`/ops/departures/${id}`, body)).data;
  },
  async bookings(q?: string) {
    return (await api.get<OpsBooking[]>("/ops/bookings", { params: q ? { q } : {} })).data;
  },
  async booking(id: number) {
    return (await api.get<OpsBooking>(`/ops/bookings/${id}`)).data;
  },
  async cancelBooking(id: number) {
    return (await api.post<BookingCancellationResult>(`/ops/bookings/${id}/cancel`)).data;
  },
  async assignments(id: number) {
    return (await api.get<AssignmentState>(`/ops/departures/${id}/assignments`)).data;
  },
  async updateAssignments(id: number, body: AssignmentUpdate) {
    return (await api.put<AssignmentState>(`/ops/departures/${id}/assignments`, body)).data;
  },
  async guideDepartures() {
    return (await api.get<GuideDeparture[]>("/guide/departures")).data;
  },
  async guideDeparture(id: number) {
    return (await api.get<GuideDeparture>(`/guide/departures/${id}`)).data;
  },
  async updateGuideStatus(id: number, trang_thai: string) {
    return (await api.patch<GuideDeparture>(`/guide/departures/${id}/status`, { trang_thai })).data;
  },
  async overview() {
    return (await api.get<OverviewReport>("/management/reports/overview")).data;
  },
  async revenue() {
    return (await api.get<RevenueReport>("/management/reports/revenue")).data;
  },
  async occupancy() {
    return (await api.get<OccupancyReport[]>("/management/reports/occupancy")).data;
  },
  async bookingSummary() {
    return (await api.get<BookingSummaryReport>("/management/reports/bookings")).data;
  },
};
