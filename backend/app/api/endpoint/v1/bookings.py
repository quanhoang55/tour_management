from datetime import datetime, timedelta, timezone
from decimal import ROUND_HALF_UP, Decimal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import get_current_customer, get_current_local_user
from app.db import get_session
from app.models.entities import Booking, Departure, Payment, Tour, User
from app.schemas.booking import BookingListItem, BookingResponse, PaymentCreate, PaymentResponse
from app.schemas.customer import BookingCreate

router = APIRouter(prefix="/bookings", tags=["Bookings"])


def _payment_view(payment: Payment) -> dict:
    return {
        "ma_tt": payment.ma_tt,
        "ma_booking": payment.ma_booking,
        "thoi_diem_giao_dich": payment.thoi_diem_giao_dich,
        "so_tien": payment.so_tien,
        "phuong_thuc": payment.phuong_thuc,
        "loai_giao_dich": payment.loai_giao_dich,
        "ma_giao_dich_ctt": payment.ma_giao_dich_ctt,
        "trang_thai": payment.trang_thai,
        "demo": True,
    }


def _booking_view(booking: Booking, departure: Departure, tour: Tour) -> dict:
    expiry = booking.thoi_diem_dat + timedelta(minutes=15)
    return {
        "ma_booking": booking.ma_booking,
        "ma_lkh": booking.ma_lkh,
        "thoi_diem_dat": booking.thoi_diem_dat,
        "so_luong_nguoi_lon": booking.so_luong_nguoi_lon,
        "so_luong_tre_em": booking.so_luong_tre_em,
        "tong_tien": booking.tong_tien,
        "trang_thai": booking.trang_thai,
        "han_giu_cho": expiry,
        "ten_tour": tour.ten_tour,
        "diem_den": tour.diem_den,
        "ngay_khoi_hanh": datetime.combine(
            departure.ngay_khoi_hanh, datetime.min.time(), tzinfo=timezone.utc
        ),
        "so_cho_con_lai": departure.so_cho_toi_da - departure.so_cho_da_dat,
    }


@router.get("/me", response_model=list[BookingListItem])
async def list_my_bookings(
    customer: User = Depends(get_current_local_user),
    session: AsyncSession = Depends(get_session),
):
    rows = await session.execute(
        select(Booking, Departure, Tour)
        .join(Departure, Booking.ma_lkh == Departure.ma_lkh)
        .join(Tour, Departure.ma_tour == Tour.ma_tour)
        .where(Booking.ma_nd == customer.ma_nd)
        .order_by(Booking.thoi_diem_dat.desc())
    )
    return [
        _booking_view(booking, departure, tour)
        for booking, departure, tour in rows.all()
    ]


@router.get("/{booking_id}", response_model=BookingListItem)
async def get_my_booking(
    booking_id: int,
    customer: User = Depends(get_current_local_user),
    session: AsyncSession = Depends(get_session),
):
    row = await session.execute(
        select(Booking, Departure, Tour)
        .join(Departure, Booking.ma_lkh == Departure.ma_lkh)
        .join(Tour, Departure.ma_tour == Tour.ma_tour)
        .where(Booking.ma_booking == booking_id, Booking.ma_nd == customer.ma_nd)
    )
    result = row.first()
    if result is None:
        raise HTTPException(404, "Booking not found")
    return _booking_view(*result)


@router.get("/{booking_id}/payments", response_model=list[PaymentResponse])
async def list_my_payments(
    booking_id: int,
    customer: User = Depends(get_current_customer),
    session: AsyncSession = Depends(get_session),
):
    booking = await session.scalar(
        select(Booking).where(
            Booking.ma_booking == booking_id, Booking.ma_nd == customer.ma_nd
        )
    )
    if booking is None:
        raise HTTPException(404, "Booking not found")
    payments = await session.scalars(
        select(Payment)
        .where(Payment.ma_booking == booking_id)
        .order_by(Payment.thoi_diem_giao_dich.desc())
    )
    return [_payment_view(payment) for payment in payments.all()]


@router.post("/{booking_id}/payments", response_model=PaymentResponse)
async def pay_my_booking(
    booking_id: int,
    body: PaymentCreate,
    customer: User = Depends(get_current_customer),
    session: AsyncSession = Depends(get_session),
):
    """Complete the configured demo payment without contacting a provider."""
    now = datetime.now(timezone.utc)
    try:
        booking = await session.scalar(
            select(Booking)
            .where(Booking.ma_booking == booking_id, Booking.ma_nd == customer.ma_nd)
            .with_for_update()
        )
        if booking is None:
            raise HTTPException(404, "Booking not found")
        existing = await session.scalar(
            select(Payment)
            .where(
                Payment.ma_booking == booking_id,
                Payment.loai_giao_dich == "Thanh toán",
                Payment.trang_thai == "Thành công",
            )
            .order_by(Payment.ma_tt.desc())
        )
        if existing is not None:
            return _payment_view(existing)
        if booking.trang_thai != "Chờ thanh toán":
            raise HTTPException(409, "Booking is not awaiting payment")
        if booking.thoi_diem_dat + timedelta(minutes=15) <= now:
            raise HTTPException(409, "Booking hold has expired")
        payment = Payment(
            ma_booking=booking.ma_booking,
            thoi_diem_giao_dich=now,
            so_tien=booking.tong_tien,
            phuong_thuc=body.phuong_thuc,
            loai_giao_dich="Thanh toán",
            ma_giao_dich_ctt=f"DEMO-{booking.ma_booking}-{int(now.timestamp())}",
            trang_thai="Thành công",
        )
        session.add(payment)
        booking.trang_thai = "Đã xác nhận"
        await session.flush()
        await session.commit()
        await session.refresh(payment)
        return _payment_view(payment)
    except HTTPException:
        await session.rollback()
        raise
    except Exception:
        await session.rollback()
        raise


def child_fare(adult_fare: Decimal) -> Decimal:
    return (adult_fare * Decimal("0.70") / Decimal("1000")).quantize(
        Decimal("1"), rounding=ROUND_HALF_UP
    ) * Decimal("1000")


@router.post("", response_model=BookingResponse, status_code=201)
async def create_booking(
    body: BookingCreate,
    customer: User = Depends(get_current_customer),
    session: AsyncSession = Depends(get_session),
):
    now = datetime.now(timezone.utc)
    try:
        departure = await session.scalar(
            select(Departure).where(Departure.ma_lkh == body.ma_lkh).with_for_update()
        )
        if departure is None:
            raise HTTPException(404, "Departure not found")
        tour = await session.get(Tour, departure.ma_tour)
        if (
            tour is None
            or tour.trang_thai != "Đang mở"
            or departure.trang_thai not in ("Mở bán", "Đã chốt")
        ):
            raise HTTPException(409, "Departure is not bookable")
        seats = body.so_luong_nguoi_lon + body.so_luong_tre_em
        if departure.so_cho_toi_da - departure.so_cho_da_dat < seats:
            raise HTTPException(409, "Insufficient seats")
        total = (
            tour.gia_nguoi_lon * body.so_luong_nguoi_lon
            + child_fare(tour.gia_nguoi_lon) * body.so_luong_tre_em
        )
        booking = Booking(
            ma_nd=customer.ma_nd,
            ma_lkh=departure.ma_lkh,
            thoi_diem_dat=now,
            so_luong_nguoi_lon=body.so_luong_nguoi_lon,
            so_luong_tre_em=body.so_luong_tre_em,
            tong_tien=total,
            trang_thai="Chờ thanh toán",
        )
        departure.so_cho_da_dat += seats
        session.add(booking)
        await session.flush()
        await session.commit()
    except Exception:
        await session.rollback()
        raise
    return BookingResponse.model_validate(
        {
            "ma_booking": booking.ma_booking,
            "ma_lkh": booking.ma_lkh,
            "thoi_diem_dat": booking.thoi_diem_dat,
            "so_luong_nguoi_lon": booking.so_luong_nguoi_lon,
            "so_luong_tre_em": booking.so_luong_tre_em,
            "tong_tien": booking.tong_tien,
            "trang_thai": booking.trang_thai,
            "han_giu_cho": now + timedelta(minutes=15),
        }
    )
