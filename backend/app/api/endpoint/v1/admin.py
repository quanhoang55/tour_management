from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi import File, UploadFile
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
import httpx

from app.api.auth import require_roles
from app.db import get_session
from app.core.config import settings
from app.models.entities import (
    Booking,
    Departure,
    Guide,
    GuideAssignment,
    Payment,
    Tour,
    User,
    Vehicle,
    VehicleAssignment,
)
from app.schemas.admin import (
    AssignmentRead,
    AssignmentUpdate,
    BookingSearch,
    BookingSummaryReport,
    CancelResult,
    DepartureAdminCreate,
    DepartureAdminRead,
    DepartureAdminUpdate,
    GuideDepartureRead,
    OccupancyReport,
    OverviewReport,
    RevenueReport,
    TourAdminCreate,
    TourAdminRead,
    TourAdminUpdate,
)

ops = APIRouter(prefix="/ops", tags=["Operations"])


@ops.post("/tours/{tour_id}/image")
async def upload_tour_image(
    tour_id: int,
    image: UploadFile = File(...),
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    tour = await session.get(Tour, tour_id)
    if tour is None:
        raise HTTPException(404, "Tour not found")
    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(415, "An image file is required")
    if not settings.SUPABASE_URL or not settings.SUPABASE_SECRET_KEY:
        raise HTTPException(503, "Supabase Storage is not configured")
    suffix = (image.filename or "image").rsplit(".", 1)[-1].lower()
    if not suffix.isalnum() or len(suffix) > 8:
        suffix = "jpg"
    object_path = f"tours/{tour_id}/{uuid4().hex}.{suffix}"
    content = await image.read(10 * 1024 * 1024 + 1)
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(413, "Image must be 10 MB or smaller")
    headers = {
        "apikey": settings.SUPABASE_SECRET_KEY,
        "Authorization": f"Bearer {settings.SUPABASE_SECRET_KEY}",
        "Content-Type": image.content_type,
        "x-upsert": "true",
    }
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/tour_image/{object_path}",
            headers=headers,
            content=content,
        )
    if response.is_error:
        raise HTTPException(502, "Image upload to Supabase Storage failed")
    tour.hinh_anh_url = f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/public/tour_image/{object_path}"
    await session.commit()
    return {"ma_tour": tour_id, "hinh_anh_url": tour.hinh_anh_url}


def _tour_status(value: str) -> None:
    if value not in ("Đang mở", "Đã đóng"):
        raise HTTPException(422, "Invalid tour status")


@ops.get("/tours", response_model=list[TourAdminRead])
async def ops_tours(
    q: str | None = None,
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    query = select(Tour).order_by(Tour.ma_tour)
    if q:
        query = query.where(
            or_(Tour.ten_tour.ilike(f"%{q}%"), Tour.diem_den.ilike(f"%{q}%"))
        )
    return list((await session.scalars(query)).all())


@ops.post("/tours", response_model=TourAdminRead, status_code=201)
async def create_tour(
    body: TourAdminCreate,
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    _tour_status(body.trang_thai)
    tour = Tour(**body.model_dump())
    session.add(tour)
    await session.commit()
    await session.refresh(tour)
    return tour


@ops.get("/tours/{tour_id}", response_model=TourAdminRead)
async def get_ops_tour(
    tour_id: int,
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    tour = await session.get(Tour, tour_id)
    if tour is None:
        raise HTTPException(404, "Tour not found")
    return tour


@ops.patch("/tours/{tour_id}", response_model=TourAdminRead)
async def update_tour(
    tour_id: int,
    body: TourAdminUpdate,
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    tour = await session.get(Tour, tour_id)
    if tour is None:
        raise HTTPException(404, "Tour not found")
    updates = body.model_dump(exclude_unset=True)
    if "trang_thai" in updates:
        _tour_status(updates["trang_thai"])
    for key, value in updates.items():
        setattr(tour, key, value)
    await session.commit()
    await session.refresh(tour)
    return tour


@ops.delete("/tours/{tour_id}", status_code=204)
async def delete_tour(
    tour_id: int,
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    tour = await session.get(Tour, tour_id)
    if tour is None:
        raise HTTPException(404, "Tour not found")
    if await session.scalar(
        select(func.count()).select_from(Departure).where(Departure.ma_tour == tour_id)
    ):
        raise HTTPException(409, "Tour has departures and cannot be deleted")
    await session.delete(tour)
    await session.commit()


@ops.get("/departures", response_model=list[DepartureAdminRead])
async def ops_departures(
    ma_tour: int | None = None,
    trang_thai: str | None = None,
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    query = select(Departure).order_by(Departure.ngay_khoi_hanh)
    if ma_tour is not None:
        query = query.where(Departure.ma_tour == ma_tour)
    if trang_thai is not None:
        query = query.where(Departure.trang_thai == trang_thai)
    return list((await session.scalars(query)).all())


@ops.post("/departures", response_model=DepartureAdminRead, status_code=201)
async def create_departure(
    body: DepartureAdminCreate,
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    tour = await session.get(Tour, body.ma_tour)
    if tour is None:
        raise HTTPException(404, "Tour not found")
    if body.so_khach_toi_thieu > body.so_cho_toi_da:
        raise HTTPException(422, "Minimum passengers exceed capacity")
    if body.trang_thai not in (
        "Mở bán",
        "Đã chốt",
        "Đang khởi hành",
        "Hoàn thành",
        "Đã hủy",
    ):
        raise HTTPException(422, "Invalid departure status")
    departure = Departure(**body.model_dump(), so_cho_da_dat=0)
    session.add(departure)
    await session.commit()
    await session.refresh(departure)
    return departure


@ops.get("/departures/{departure_id}", response_model=DepartureAdminRead)
async def get_ops_departure(
    departure_id: int,
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    departure = await session.get(Departure, departure_id)
    if departure is None:
        raise HTTPException(404, "Departure not found")
    return departure


@ops.patch("/departures/{departure_id}", response_model=DepartureAdminRead)
async def update_departure(
    departure_id: int,
    body: DepartureAdminUpdate,
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    departure = await session.get(Departure, departure_id)
    if departure is None:
        raise HTTPException(404, "Departure not found")
    updates = body.model_dump(exclude_unset=True)
    capacity = updates.get("so_cho_toi_da", departure.so_cho_toi_da)
    minimum = updates.get("so_khach_toi_thieu", departure.so_khach_toi_thieu)
    if capacity < departure.so_cho_da_dat or minimum > capacity:
        raise HTTPException(422, "Invalid departure capacity")
    if "trang_thai" in updates and updates["trang_thai"] not in (
        "Mở bán",
        "Đã chốt",
        "Đang khởi hành",
        "Hoàn thành",
        "Đã hủy",
    ):
        raise HTTPException(422, "Invalid departure status")
    for key, value in updates.items():
        setattr(departure, key, value)
    await session.commit()
    await session.refresh(departure)
    return departure


@ops.get("/bookings", response_model=list[BookingSearch])
async def search_bookings(
    q: str | None = Query(default=None),
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    query = select(Booking).order_by(Booking.thoi_diem_dat.desc())
    if q and q.isdigit():
        query = query.where(Booking.ma_booking == int(q))
    elif q:
        query = query.where(Booking.trang_thai.ilike(f"%{q}%"))
    return list((await session.scalars(query)).all())


@ops.get("/bookings/{booking_id}", response_model=BookingSearch)
async def get_ops_booking(
    booking_id: int,
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    booking = await session.get(Booking, booking_id)
    if booking is None:
        raise HTTPException(404, "Booking not found")
    return booking


@ops.post("/bookings/{booking_id}/cancel", response_model=CancelResult)
async def cancel_ops_booking(
    booking_id: int,
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    booking = await session.scalar(
        select(Booking).where(Booking.ma_booking == booking_id).with_for_update()
    )
    if booking is None:
        raise HTTPException(404, "Booking not found")
    departure = await session.scalar(
        select(Departure).where(Departure.ma_lkh == booking.ma_lkh).with_for_update()
    )
    if departure is None:
        raise HTTPException(404, "Departure not found")
    if booking.trang_thai not in (
        "Chờ thanh toán",
        "Đã xác nhận",
    ) or departure.trang_thai in ("Đang khởi hành", "Hoàn thành"):
        raise HTTPException(409, "Booking cannot be cancelled")
    days = (departure.ngay_khoi_hanh - date.today()).days
    percentage = 100 if days >= 7 else 50 if days >= 3 else 0
    amount = (
        booking.tong_tien * Decimal(percentage) / Decimal(100)
        if booking.trang_thai == "Đã xác nhận"
        else Decimal(0)
    )
    booking.trang_thai = "Đã hủy"
    departure.so_cho_da_dat = max(
        0,
        departure.so_cho_da_dat - booking.so_luong_nguoi_lon - booking.so_luong_tre_em,
    )
    await session.commit()
    return CancelResult(
        ma_booking=booking.ma_booking,
        trang_thai=booking.trang_thai,
        refund_percentage=percentage,
        refund_amount=amount,
    )


@ops.get("/departures/{departure_id}/assignments", response_model=AssignmentRead)
async def get_assignments(
    departure_id: int,
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    if await session.get(Departure, departure_id) is None:
        raise HTTPException(404, "Departure not found")
    guides = list(
        (
            await session.scalars(
                select(GuideAssignment.ma_hdv).where(
                    GuideAssignment.ma_lkh == departure_id
                )
            )
        ).all()
    )
    vehicles = list(
        (
            await session.scalars(
                select(VehicleAssignment.ma_pt).where(
                    VehicleAssignment.ma_lkh == departure_id
                )
            )
        ).all()
    )
    return AssignmentRead(guide_ids=guides, vehicle_ids=vehicles)


@ops.put("/departures/{departure_id}/assignments", response_model=AssignmentRead)
async def update_assignments(
    departure_id: int,
    body: AssignmentUpdate,
    session: AsyncSession = Depends(get_session),
    _: User = Depends(require_roles("Điều hành")),
):
    departure = await session.get(Departure, departure_id)
    if departure is None:
        raise HTTPException(404, "Departure not found")
    if departure.trang_thai not in ("Mở bán", "Đã chốt"):
        raise HTTPException(409, "Departure cannot be assigned")
    tour = await session.get(Tour, departure.ma_tour)
    end_date = departure.ngay_khoi_hanh + timedelta(days=tour.so_ngay - 1)
    for guide_id in body.guide_ids:
        guide = await session.get(Guide, guide_id)
        if guide is None:
            raise HTTPException(404, "Guide not found")
        existing = await session.execute(
            select(Departure, Tour)
            .join(GuideAssignment, GuideAssignment.ma_lkh == Departure.ma_lkh)
            .join(Tour, Tour.ma_tour == Departure.ma_tour)
            .where(GuideAssignment.ma_hdv == guide_id, Departure.trang_thai != "Đã hủy")
        )
        for other, other_tour in existing.all():
            other_end = other.ngay_khoi_hanh + timedelta(days=other_tour.so_ngay - 1)
            if (
                other.ngay_khoi_hanh <= end_date
                and departure.ngay_khoi_hanh <= other_end
            ):
                raise HTTPException(409, "Guide has an overlapping assignment")
    for vehicle_id in body.vehicle_ids:
        if await session.get(Vehicle, vehicle_id) is None:
            raise HTTPException(404, "Vehicle not found")
    await session.execute(
        GuideAssignment.__table__.delete().where(GuideAssignment.ma_lkh == departure_id)
    )
    await session.execute(
        VehicleAssignment.__table__.delete().where(
            VehicleAssignment.ma_lkh == departure_id
        )
    )
    for guide_id in body.guide_ids:
        session.add(
            GuideAssignment(ma_lkh=departure_id, ma_hdv=guide_id, vai_tro_hdv="Hỗ trợ")
        )
    if body.guide_ids:
        await session.flush()
        await session.execute(
            GuideAssignment.__table__.update()
            .where(
                GuideAssignment.ma_lkh == departure_id,
                GuideAssignment.ma_hdv == body.guide_ids[0],
            )
            .values(vai_tro_hdv="Chính")
        )
    for vehicle_id in body.vehicle_ids:
        session.add(VehicleAssignment(ma_lkh=departure_id, ma_pt=vehicle_id))
    await session.commit()
    capacity = (
        await session.scalar(
            select(func.coalesce(func.sum(Vehicle.so_cho), 0)).where(
                Vehicle.ma_pt.in_(body.vehicle_ids)
            )
        )
        if body.vehicle_ids
        else 0
    )
    return AssignmentRead(
        guide_ids=body.guide_ids,
        vehicle_ids=body.vehicle_ids,
        capacity_warning=capacity < departure.so_cho_da_dat,
    )
