from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import require_roles
from app.db import get_session
from app.models.entities import Departure, Guide, GuideAssignment, Tour, User
from app.schemas.admin import GuideDepartureRead, StatusUpdate

router = APIRouter(prefix="/guide", tags=["Tour Guide"])


async def _guide(user: User, session: AsyncSession) -> Guide:
    guide = await session.scalar(select(Guide).where(Guide.ma_nd == user.ma_nd))
    if guide is None:
        raise HTTPException(403, "Guide profile not found")
    return guide


@router.get("/departures", response_model=list[GuideDepartureRead])
async def guide_departures(
    user: User = Depends(require_roles("Hướng dẫn viên", "HDV")),
    session: AsyncSession = Depends(get_session),
):
    guide = await _guide(user, session)
    rows = await session.execute(
        select(Departure, Tour)
        .join(GuideAssignment, GuideAssignment.ma_lkh == Departure.ma_lkh)
        .join(Tour, Tour.ma_tour == Departure.ma_tour)
        .where(GuideAssignment.ma_hdv == guide.ma_hdv)
        .order_by(Departure.ngay_khoi_hanh)
    )
    return [
        GuideDepartureRead.model_validate(
            {
                **departure.__dict__,
                "tour_name": tour.ten_tour,
                "destination": tour.diem_den,
            }
        )
        for departure, tour in rows.all()
    ]


@router.get("/departures/{departure_id}", response_model=GuideDepartureRead)
async def guide_departure(
    departure_id: int,
    user: User = Depends(require_roles("Hướng dẫn viên", "HDV")),
    session: AsyncSession = Depends(get_session),
):
    guide = await _guide(user, session)
    row = await session.execute(
        select(Departure, Tour)
        .join(GuideAssignment, GuideAssignment.ma_lkh == Departure.ma_lkh)
        .join(Tour, Tour.ma_tour == Departure.ma_tour)
        .where(GuideAssignment.ma_hdv == guide.ma_hdv, Departure.ma_lkh == departure_id)
    )
    result = row.first()
    if result is None:
        raise HTTPException(404, "Assigned departure not found")
    departure, tour = result
    return GuideDepartureRead.model_validate(
        {**departure.__dict__, "tour_name": tour.ten_tour, "destination": tour.diem_den}
    )


@router.patch("/departures/{departure_id}/status", response_model=GuideDepartureRead)
async def update_guide_status(
    departure_id: int,
    body: StatusUpdate,
    user: User = Depends(require_roles("Hướng dẫn viên", "HDV")),
    session: AsyncSession = Depends(get_session),
):
    guide = await _guide(user, session)
    assignment = await session.scalar(
        select(GuideAssignment).where(
            GuideAssignment.ma_lkh == departure_id,
            GuideAssignment.ma_hdv == guide.ma_hdv,
        )
    )
    departure = await session.get(Departure, departure_id)
    if assignment is None or departure is None:
        raise HTTPException(404, "Assigned departure not found")
    valid = {"Đã chốt": "Đang khởi hành", "Đang khởi hành": "Hoàn thành"}
    if valid.get(departure.trang_thai) != body.trang_thai:
        raise HTTPException(409, "Invalid journey status transition")
    departure.trang_thai = body.trang_thai
    tour = await session.get(Tour, departure.ma_tour)
    await session.commit()
    return GuideDepartureRead.model_validate(
        {**departure.__dict__, "tour_name": tour.ten_tour, "destination": tour.diem_den}
    )
