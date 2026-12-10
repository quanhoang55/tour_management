from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    ma_booking: int
    ma_lkh: int
    thoi_diem_dat: datetime
    so_luong_nguoi_lon: int
    so_luong_tre_em: int
    tong_tien: Decimal
    trang_thai: str
    han_giu_cho: datetime


class BookingListItem(BookingResponse):
    ten_tour: str
    diem_den: str
    ngay_khoi_hanh: datetime
    so_cho_con_lai: int


class PaymentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    phuong_thuc: str = Field(default="Chuyển khoản", pattern="^(Chuyển khoản)$")


class PaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    ma_tt: int
    ma_booking: int
    thoi_diem_giao_dich: datetime
    so_tien: Decimal
    phuong_thuc: str
    loai_giao_dich: str
    ma_giao_dich_ctt: str | None
    trang_thai: str
    demo: bool = True
