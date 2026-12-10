from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import require_roles
from app.db import get_session
from app.models.entities import Booking, Departure, Payment, User
from app.schemas.admin import (
    BookingSummaryReport,
    OccupancyReport,
    OverviewReport,
    RevenueReport,
)

router = APIRouter(prefix="/management/reports", tags=["Management Reports"])


async def revenue(session: AsyncSession) -> tuple[Decimal, Decimal, Decimal]:
    payments = await session.scalar(
        select(func.coalesce(func.sum(Payment.so_tien), 0)).where(
            Payment.loai_giao_dich == "Thanh toán", Payment.trang_thai == "Thành công"
        )
    ) or Decimal(0)
    refunds = await session.scalar(
        select(func.coalesce(func.sum(Payment.so_tien), 0)).where(
            Payment.loai_giao_dich == "Hoàn tiền", Payment.trang_thai == "Thành công"
        )
    ) or Decimal(0)
    return Decimal(payments), Decimal(refunds), Decimal(payments) - Decimal(refunds)


@router.get("/overview", response_model=OverviewReport)
async def overview(
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Quản lý")),
):
    paid, refunded, net = await revenue(session)
    confirmed = (
        await session.scalar(
            select(func.count())
            .select_from(Booking)
            .where(Booking.trang_thai == "Đã xác nhận")
        )
        or 0
    )
    completed = (
        await session.scalar(
            select(func.count())
            .select_from(Booking)
            .where(Booking.trang_thai == "Hoàn thành")
        )
        or 0
    )
    departures = await session.scalar(select(func.count()).select_from(Departure)) or 0
    return OverviewReport(
        net_revenue=net,
        confirmed_bookings=confirmed,
        completed_bookings=completed,
        total_departures=departures,
    )


@router.get("/revenue", response_model=RevenueReport)
async def revenue_report(
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Quản lý")),
):
    paid, refunded, net = await revenue(session)
    return RevenueReport(
        successful_payments=paid, successful_refunds=refunded, net_revenue=net
    )


@router.get("/occupancy", response_model=list[OccupancyReport])
async def occupancy(
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Quản lý")),
):
    rows = await session.execute(
        select(Departure)
        .where(Departure.trang_thai != "Đã hủy")
        .order_by(Departure.ngay_khoi_hanh)
    )
    result = []
    for departure in rows.scalars():
        result.append(
            OccupancyReport(
                ma_lkh=departure.ma_lkh,
                ma_tour=departure.ma_tour,
                ngay_khoi_hanh=departure.ngay_khoi_hanh,
                booked_seats=departure.so_cho_da_dat,
                maximum_seats=departure.so_cho_toi_da,
                occupancy_rate=Decimal(departure.so_cho_da_dat * 100)
                / Decimal(departure.so_cho_toi_da),
            )
        )
    return result


@router.get("/bookings", response_model=BookingSummaryReport)
async def booking_summary(
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Quản lý")),
):
    confirmed = (
        await session.scalar(
            select(func.count())
            .select_from(Booking)
            .where(Booking.trang_thai == "Đã xác nhận")
        )
        or 0
    )
    completed = (
        await session.scalar(
            select(func.count())
            .select_from(Booking)
            .where(Booking.trang_thai == "Hoàn thành")
        )
        or 0
    )
    return BookingSummaryReport(confirmed=confirmed, completed=completed)
