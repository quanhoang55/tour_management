export interface Tour {
  ma_tour: number
  ten_tour: string
  mo_ta: string | null
  diem_den: string
  vi_do: number | string
  kinh_do: number | string
  hinh_anh_url: string | null
  so_ngay: number
  gia_nguoi_lon: number | string
}

export interface Departure {
  ma_lkh: number
  ngay_khoi_hanh: string
  so_cho_toi_da: number
  so_cho_da_dat: number
  so_cho_con_lai: number
  trang_thai: string
}

export interface TourDetail extends Tour {
  departures: Departure[]
}

export interface BookingCreate {
  ma_lkh: number
  so_luong_nguoi_lon: number
  so_luong_tre_em: number
}

export interface BookingResponse {
  ma_booking: number
  ma_lkh: number
  thoi_diem_dat: string
  so_luong_nguoi_lon: number
  so_luong_tre_em: number
  tong_tien: number | string
  trang_thai: string
  han_giu_cho: string
}

export interface BookingListItem extends BookingResponse {
  ten_tour: string
  diem_den: string
  ngay_khoi_hanh: string
  so_cho_con_lai: number
}

export interface PaymentResponse {
  ma_tt: number
  ma_booking: number
  thoi_diem_giao_dich: string
  so_tien: number | string
  phuong_thuc: string
  loai_giao_dich: string
  ma_giao_dich_ctt: string | null
  trang_thai: string
  demo: boolean
}
