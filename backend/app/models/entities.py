"""SQLAlchemy mapping for the ten entities in the approved ERD."""

from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Tour(Base):
    __tablename__ = "TOUR"
    ma_tour: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ten_tour: Mapped[str] = mapped_column(String(200), nullable=False)
    mo_ta: Mapped[str | None] = mapped_column(Text)
    diem_den: Mapped[str] = mapped_column(String(200), nullable=False)
    vi_do: Mapped[Decimal] = mapped_column(Numeric(9, 6), nullable=False)
    kinh_do: Mapped[Decimal] = mapped_column(Numeric(9, 6), nullable=False)
    hinh_anh_url: Mapped[str | None] = mapped_column(Text)
    so_ngay: Mapped[int] = mapped_column(Integer, nullable=False)
    gia_nguoi_lon: Mapped[Decimal] = mapped_column(Numeric(14, 0), nullable=False)
    trang_thai: Mapped[str] = mapped_column(String(30), nullable=False)
    __table_args__ = (
        CheckConstraint("so_ngay > 0"),
        CheckConstraint("gia_nguoi_lon > 0"),
        CheckConstraint("vi_do BETWEEN -90 AND 90"),
        CheckConstraint("kinh_do BETWEEN -180 AND 180"),
        CheckConstraint("trang_thai IN ('Đang mở','Đã đóng')"),
    )


class Departure(Base):
    __tablename__ = "LICH_KHOI_HANH"
    ma_lkh: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ma_tour: Mapped[int] = mapped_column(
        ForeignKey("TOUR.ma_tour", ondelete="RESTRICT"), nullable=False
    )
    ngay_khoi_hanh: Mapped[date] = mapped_column(Date, nullable=False)
    so_cho_toi_da: Mapped[int] = mapped_column(Integer, nullable=False)
    so_cho_da_dat: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    so_khach_toi_thieu: Mapped[int] = mapped_column(Integer, nullable=False)
    trang_thai: Mapped[str] = mapped_column(String(30), nullable=False)
    __table_args__ = (
        UniqueConstraint("ma_tour", "ngay_khoi_hanh"),
        CheckConstraint(
            "so_cho_toi_da > 0 AND so_cho_da_dat BETWEEN 0 AND so_cho_toi_da"
        ),
        CheckConstraint("so_khach_toi_thieu BETWEEN 1 AND so_cho_toi_da"),
        CheckConstraint(
            "trang_thai IN ('Mở bán','Đã chốt','Đang khởi hành','Hoàn thành','Đã hủy')"
        ),
    )


class User(Base):
    __tablename__ = "NGUOI_DUNG"
    ma_nd: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ten_dang_nhap: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    mat_khau_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    vai_tro: Mapped[str] = mapped_column(String(30), nullable=False)
    ho_ten: Mapped[str] = mapped_column(String(200), nullable=False)
    email: Mapped[str] = mapped_column(String(254), unique=True, nullable=False)
    so_dien_thoai: Mapped[str | None] = mapped_column(String(30), nullable=True)
    dia_chi: Mapped[str | None] = mapped_column(String(500))


class SupabaseIdentity(Base):
    """Maps a verified Supabase Auth subject to the local customer record."""

    __tablename__ = "SUPABASE_IDENTITY"
    auth_user_id: Mapped[str] = mapped_column(UUID(as_uuid=False), primary_key=True)
    ma_nd: Mapped[int] = mapped_column(
        ForeignKey("NGUOI_DUNG.ma_nd", ondelete="RESTRICT"), unique=True, nullable=False
    )
    email: Mapped[str] = mapped_column(String(254), nullable=False)


class Booking(Base):
    __tablename__ = "BOOKING"
    ma_booking: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    ma_nd: Mapped[int] = mapped_column(
        ForeignKey("NGUOI_DUNG.ma_nd", ondelete="RESTRICT"), nullable=False
    )
    ma_lkh: Mapped[int] = mapped_column(
        ForeignKey("LICH_KHOI_HANH.ma_lkh", ondelete="RESTRICT"), nullable=False
    )
    thoi_diem_dat: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    so_luong_nguoi_lon: Mapped[int] = mapped_column(Integer, nullable=False)
    so_luong_tre_em: Mapped[int] = mapped_column(Integer, nullable=False)
    tong_tien: Mapped[Decimal] = mapped_column(Numeric(14, 0), nullable=False)
    trang_thai: Mapped[str] = mapped_column(String(30), nullable=False)
    __table_args__ = (
        CheckConstraint("so_luong_nguoi_lon >= 1 AND so_luong_tre_em >= 0"),
        CheckConstraint("tong_tien > 0"),
        CheckConstraint(
            "trang_thai IN ('Chờ thanh toán','Đã xác nhận','Hoàn thành','Đã hủy')"
        ),
    )


class Payment(Base):
    __tablename__ = "THANH_TOAN"
    ma_tt: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ma_booking: Mapped[int] = mapped_column(
        ForeignKey("BOOKING.ma_booking", ondelete="RESTRICT"), nullable=False
    )
    thoi_diem_giao_dich: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    so_tien: Mapped[Decimal] = mapped_column(Numeric(14, 0), nullable=False)
    phuong_thuc: Mapped[str] = mapped_column(String(30), nullable=False)
    loai_giao_dich: Mapped[str] = mapped_column(String(20), nullable=False)
    ma_giao_dich_ctt: Mapped[str | None] = mapped_column(String(200), unique=True)
    trang_thai: Mapped[str] = mapped_column(String(30), nullable=False)
    __table_args__ = (
        CheckConstraint("so_tien > 0"),
        CheckConstraint(
            "phuong_thuc IN ('VNPay','MoMo','Thẻ nội địa','Thẻ quốc tế','Chuyển khoản')"
        ),
        CheckConstraint("loai_giao_dich IN ('Thanh toán','Hoàn tiền')"),
        CheckConstraint("trang_thai IN ('Chờ xử lý','Thành công','Thất bại')"),
        CheckConstraint("trang_thai != 'Thành công' OR ma_giao_dich_ctt IS NOT NULL"),
    )


class Guide(Base):
    __tablename__ = "HUONG_DAN_VIEN"
    ma_hdv: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ma_nd: Mapped[int] = mapped_column(
        ForeignKey("NGUOI_DUNG.ma_nd", ondelete="RESTRICT"), unique=True, nullable=False
    )
    so_the_hdv: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    ngon_ngu_chinh: Mapped[str] = mapped_column(String(100), nullable=False)
    trang_thai: Mapped[str] = mapped_column(String(30), nullable=False)


class Vehicle(Base):
    __tablename__ = "PHUONG_TIEN"
    ma_pt: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    bien_so: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    loai_phuong_tien: Mapped[str] = mapped_column(String(100), nullable=False)
    so_cho: Mapped[int] = mapped_column(Integer, nullable=False)
    trang_thai: Mapped[str] = mapped_column(String(30), nullable=False)


class GuideAssignment(Base):
    __tablename__ = "PHAN_CONG_HDV"
    ma_lkh: Mapped[int] = mapped_column(
        ForeignKey("LICH_KHOI_HANH.ma_lkh", ondelete="RESTRICT"), primary_key=True
    )
    ma_hdv: Mapped[int] = mapped_column(
        ForeignKey("HUONG_DAN_VIEN.ma_hdv", ondelete="RESTRICT"), primary_key=True
    )
    vai_tro_hdv: Mapped[str] = mapped_column(String(100), nullable=False)


class VehicleAssignment(Base):
    __tablename__ = "PHAN_CONG_XE"
    ma_lkh: Mapped[int] = mapped_column(
        ForeignKey("LICH_KHOI_HANH.ma_lkh", ondelete="RESTRICT"), primary_key=True
    )
    ma_pt: Mapped[int] = mapped_column(
        ForeignKey("PHUONG_TIEN.ma_pt", ondelete="RESTRICT"), primary_key=True
    )
    ghi_chu: Mapped[str | None] = mapped_column(Text)


class Review(Base):
    __tablename__ = "DANH_GIA"
    ma_dg: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ma_booking: Mapped[int] = mapped_column(
        ForeignKey("BOOKING.ma_booking", ondelete="RESTRICT"),
        unique=True,
        nullable=False,
    )
    so_sao: Mapped[int] = mapped_column(Integer, nullable=False)
    noi_dung: Mapped[str | None] = mapped_column(Text)
    ngay_danh_gia: Mapped[date] = mapped_column(Date, nullable=False)
    __table_args__ = (CheckConstraint("so_sao BETWEEN 1 AND 5"),)
