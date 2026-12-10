import unittest
from datetime import date
from decimal import Decimal

from pydantic import ValidationError

from app.schemas.booking import PaymentCreate
from app.schemas.customer import BookingCreate, DepartureAvailability, ProfileUpdate, TourSummary


class CustomerDTOTests(unittest.TestCase):
  def test_booking_request_rejects_client_controlled_fields(self):
    with self.assertRaises(ValidationError):
        BookingCreate(ma_lkh=1, so_luong_nguoi_lon=1, so_luong_tre_em=0, ma_nd=42)

  def test_booking_request_enforces_passenger_bounds(self):
    with self.assertRaises(ValidationError):
        BookingCreate(ma_lkh=1, so_luong_nguoi_lon=0, so_luong_tre_em=0)

  def test_profile_update_forbids_privileged_fields(self):
    with self.assertRaises(ValidationError):
        ProfileUpdate(vai_tro="Quản trị viên")

  def test_departure_availability_serializes_explicit_seat_count(self):
    item = DepartureAvailability(ma_lkh=1, ngay_khoi_hanh=date(2027, 1, 1),
        so_cho_toi_da=20, so_cho_da_dat=7, so_cho_con_lai=13, trang_thai="Mở bán")
    self.assertEqual(item.model_dump(mode="json")["so_cho_con_lai"], 13)

  def test_money_uses_decimal_in_tour_response(self):
    item = TourSummary(ma_tour=1, ten_tour="Tour", mo_ta=None, diem_den="Hà Nội",
        vi_do=Decimal("21.0285"), kinh_do=Decimal("105.8542"),
        so_ngay=2, gia_nguoi_lon=Decimal("1000000"))
    self.assertEqual(item.gia_nguoi_lon, Decimal("1000000"))

  def test_demo_payment_accepts_only_supported_method(self):
    self.assertEqual(PaymentCreate().phuong_thuc, "Chuyển khoản")
    with self.assertRaises(ValidationError):
        PaymentCreate(phuong_thuc="VNPay")

  def test_demo_payment_forbids_client_amount_and_status(self):
    with self.assertRaises(ValidationError):
        PaymentCreate(so_tien=1000, trang_thai="Thành công")


if __name__ == "__main__":
    unittest.main()
