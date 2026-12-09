from datetime import date, datetime, timezone
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class DTO(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="forbid")


class TourSummary(DTO):
    ma_tour: int
    ten_tour: str
    mo_ta: str | None
    diem_den: str
    vi_do: Decimal = Field(ge=Decimal("-90"), le=Decimal("90"))
    kinh_do: Decimal = Field(ge=Decimal("-180"), le=Decimal("180"))
    hinh_anh_url: str | None = None
    so_ngay: int
    gia_nguoi_lon: Decimal


class DepartureAvailability(DTO):
    ma_lkh: int
    ngay_khoi_hanh: date
    so_cho_toi_da: int
    so_cho_da_dat: int
    so_cho_con_lai: int
    trang_thai: str


class TourDetail(TourSummary):
    departures: list[DepartureAvailability]


class BookingCreate(DTO):
    ma_lkh: int = Field(gt=0)
    so_luong_nguoi_lon: int = Field(ge=1)
    so_luong_tre_em: int = Field(ge=0)


class ReviewCreate(DTO):
    so_sao: int = Field(ge=1, le=5)
    noi_dung: str | None = Field(default=None, max_length=5000)


class ProfileRead(DTO):
    ma_nd: int
    ten_dang_nhap: str
    vai_tro: str
    ho_ten: str
    email: str
    so_dien_thoai: str
    dia_chi: str | None


class ProfileUpdate(DTO):
    ho_ten: str | None = Field(default=None, min_length=1, max_length=200)
    so_dien_thoai: str | None = Field(default=None, min_length=1, max_length=30)
    dia_chi: str | None = Field(default=None, max_length=500)
