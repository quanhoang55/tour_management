from fastapi import APIRouter, HTTPException, Query

from app.models.entities import Departure
from app.schemas.customer import DepartureAvailability, TourDetail, TourSummary
from app.supabase_api import select_rows

router = APIRouter(prefix="/tours", tags=["Tours"])
PUBLIC_DEPARTURES = ("Mở bán", "Đã chốt")


def _departure_dto(row: dict) -> DepartureAvailability:
    return DepartureAvailability(
        ma_lkh=row["ma_lkh"],
        ngay_khoi_hanh=row["ngay_khoi_hanh"],
        so_cho_toi_da=row["so_cho_toi_da"],
        so_cho_da_dat=row["so_cho_da_dat"],
        so_cho_con_lai=row["so_cho_toi_da"] - row["so_cho_da_dat"],
        trang_thai=row["trang_thai"],
    )


def _availability(d: Departure) -> DepartureAvailability:
    return DepartureAvailability(
        ma_lkh=d.ma_lkh,
        ngay_khoi_hanh=d.ngay_khoi_hanh,
        so_cho_toi_da=d.so_cho_toi_da,
        so_cho_da_dat=d.so_cho_da_dat,
        so_cho_con_lai=d.so_cho_toi_da - d.so_cho_da_dat,
        trang_thai=d.trang_thai,
    )


@router.get("", response_model=list[TourSummary])
async def search_tours(
    q: str | None = Query(default=None, max_length=200),
    diem_den: str | None = Query(default=None, max_length=200),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    params = {"select": "ma_tour,ten_tour,mo_ta,diem_den,vi_do,kinh_do,hinh_anh_url,so_ngay,gia_nguoi_lon", "trang_thai": "eq.Đang mở", "order": "ma_tour.asc", "offset": str((page - 1) * page_size), "limit": str(page_size)}
    if q:
        params["ten_tour"] = f"ilike.*{q}*"
    if diem_den:
        params["diem_den"] = f"ilike.*{diem_den}*"
    return await select_rows("TOUR", params=params)


@router.get("/{tour_id}", response_model=TourDetail)
async def tour_detail(tour_id: int):
    tours = await select_rows("TOUR", params={"ma_tour": f"eq.{tour_id}", "trang_thai": "eq.Đang mở", "limit": "1"})
    if not tours:
        raise HTTPException(404, "Tour not found")
    tour = tours[0]
    deps = await select_rows("LICH_KHOI_HANH", params={"ma_tour": f"eq.{tour_id}", "trang_thai": "in.(Mở bán,Đã chốt)", "order": "ngay_khoi_hanh.asc"})
    deps = [d for d in deps if d["so_cho_da_dat"] < d["so_cho_toi_da"]]
    return TourDetail(
        **{k: tour[k] for k in ("ma_tour", "ten_tour", "mo_ta", "diem_den", "vi_do", "kinh_do", "hinh_anh_url", "so_ngay", "gia_nguoi_lon")},
        departures=[_departure_dto(d) for d in deps],
    )


@router.get("/{tour_id}/departures", response_model=list[DepartureAvailability])
async def tour_departures(tour_id: int):
    tours = await select_rows("TOUR", params={"ma_tour": f"eq.{tour_id}", "trang_thai": "eq.Đang mở", "limit": "1"})
    if not tours:
        raise HTTPException(404, "Tour not found")
    deps = await select_rows("LICH_KHOI_HANH", params={"ma_tour": f"eq.{tour_id}", "trang_thai": "in.(Mở bán,Đã chốt)", "order": "ngay_khoi_hanh.asc"})
    deps = [d for d in deps if d["so_cho_da_dat"] < d["so_cho_toi_da"]]
    return [_departure_dto(d) for d in deps]
