from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class TourAdminCreate(BaseModel):
    ten_tour: str = Field(min_length=1, max_length=200)
    mo_ta: str | None = None
    diem_den: str = Field(min_length=1, max_length=200)
    vi_do: Decimal = Field(ge=-90, le=90)
    kinh_do: Decimal = Field(ge=-180, le=180)
    hinh_anh_url: str | None = None
    so_ngay: int = Field(gt=0)
    gia_nguoi_lon: Decimal = Field(gt=0)
    trang_thai: str = "Đang mở"


class TourAdminUpdate(BaseModel):
    ten_tour: str | None = Field(default=None, min_length=1, max_length=200)
    mo_ta: str | None = None
    diem_den: str | None = Field(default=None, min_length=1, max_length=200)
    vi_do: Decimal | None = Field(default=None, ge=-90, le=90)
    kinh_do: Decimal | None = Field(default=None, ge=-180, le=180)
    hinh_anh_url: str | None = None
    so_ngay: int | None = Field(default=None, gt=0)
    gia_nguoi_lon: Decimal | None = Field(default=None, gt=0)
    trang_thai: str | None = None


class TourAdminRead(TourAdminCreate):
    model_config = ConfigDict(from_attributes=True)
    ma_tour: int


class DepartureAdminCreate(BaseModel):
    ma_tour: int
    ngay_khoi_hanh: date
    so_cho_toi_da: int = Field(gt=0)
    so_khach_toi_thieu: int = Field(ge=1)
    trang_thai: str = "Mở bán"


class DepartureAdminUpdate(BaseModel):
    ngay_khoi_hanh: date | None = None
    so_cho_toi_da: int | None = Field(default=None, gt=0)
    so_khach_toi_thieu: int | None = Field(default=None, ge=1)
    trang_thai: str | None = None


class DepartureAdminRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    ma_lkh: int
    ma_tour: int
    ngay_khoi_hanh: date
    so_cho_toi_da: int
    so_cho_da_dat: int
    so_khach_toi_thieu: int
    trang_thai: str


class BookingSearch(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    ma_booking: int
    ma_nd: int
    ma_lkh: int
    thoi_diem_dat: datetime
    so_luong_nguoi_lon: int
    so_luong_tre_em: int
    tong_tien: Decimal
    trang_thai: str


class CancelResult(BaseModel):
    ma_booking: int
    trang_thai: str
    refund_percentage: int
    refund_amount: Decimal


class AssignmentUpdate(BaseModel):
    guide_ids: list[int] = Field(default_factory=list)
    vehicle_ids: list[int] = Field(default_factory=list)


class AssignmentRead(BaseModel):
    guide_ids: list[int]
    vehicle_ids: list[int]
    capacity_warning: bool = False


class GuideDepartureRead(DepartureAdminRead):
    tour_name: str
    destination: str


class StatusUpdate(BaseModel):
    trang_thai: str


class OverviewReport(BaseModel):
    net_revenue: Decimal
    confirmed_bookings: int
    completed_bookings: int
    total_departures: int


class RevenueReport(BaseModel):
    successful_payments: Decimal
    successful_refunds: Decimal
    net_revenue: Decimal


class OccupancyReport(BaseModel):
    ma_lkh: int
    ma_tour: int
    ngay_khoi_hanh: date
    booked_seats: int
    maximum_seats: int
    occupancy_rate: Decimal


class BookingSummaryReport(BaseModel):
    confirmed: int
    completed: int
