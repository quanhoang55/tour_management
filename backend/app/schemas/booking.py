from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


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
