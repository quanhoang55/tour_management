# Class Diagram
```mermaid


classDiagram
direction LR

namespace Boundary {
    class TourSearchPage
    class TourDetailPage
    class BookingForm
    class PaymentForm
    class CancelBookingDialog
    class TourManagementPanel
    class AssignmentPanel
    class JourneyPanel
    class ReviewForm
    class ReportDashboard
    class PaymentGatewayAdapter
}

namespace Control {
    class TourSearchController
    class TourDetailController
    class BookingController
    class PaymentController
    class HoldExpiryController
    class CancelBookingController
    class RefundController
    class TourManagementController
    class MinimumCheckController
    class AssignmentController
    class JourneyStatusController
    class ReviewController
    class ReportController
}

namespace Entity {
    class NguoiDung {
        +int ma_nd
        +string ten_dang_nhap
        +string mat_khau_hash
        +string vai_tro
        +string ho_ten
        +string email
        +string so_dien_thoai
        +string dia_chi
        +hasRole(role: string) bool
    }

    class Tour {
        +int ma_tour
        +string ten_tour
        +string mo_ta
        +string diem_den
        +int so_ngay
        +decimal gia_nguoi_lon
        +string trang_thai
        +calculateChildPrice() decimal
    }

    class LichKhoiHanh {
        +int ma_lkh
        +int ma_tour
        +date ngay_khoi_hanh
        +int so_cho_toi_da
        +int so_cho_da_dat
        +int so_khach_toi_thieu
        +string trang_thai
        +calculateAvailableSeats() int
        +isBookable() bool
        +reserveSeats(seatCount: int) bool
        +releaseSeats(seatCount: int) void
    }

    class Booking {
        +int ma_booking
        +int ma_nd
        +int ma_lkh
        +datetime thoi_diem_dat
        +int so_luong_nguoi_lon
        +int so_luong_tre_em
        +decimal tong_tien
        +string trang_thai
        +calculateHoldExpiry() datetime
        +confirm() void
        +cancel() void
    }

    class ThanhToan {
        +int ma_tt
        +int ma_booking
        +datetime thoi_diem_giao_dich
        +decimal so_tien
        +string phuong_thuc
        +string loai_giao_dich
        +string ma_giao_dich_ctt
        +string trang_thai
        +markSucceeded(gatewayTxnId: string) void
        +markFailed() void
    }

    class HuongDanVien {
        +int ma_hdv
        +string so_the_hdv
        +string ngon_ngu_chinh
        +string trang_thai
        +isAvailable(startDate: date, endDate: date) bool
    }

    class PhuongTien {
        +int ma_pt
        +string bien_so
        +string loai_phuong_tien
        +int so_cho
        +string trang_thai
        +isAvailable(startDate: date, endDate: date) bool
    }

    class PhanCongHDV {
        +int ma_lkh
        +int ma_hdv
        +string vai_tro_hdv
        +isPrimary() bool
    }

    class PhanCongXe {
        +int ma_lkh
        +int ma_pt
        +string ghi_chu
        +isAvailable() bool
    }

    class DanhGia {
        +int ma_dg
        +int ma_booking
        +int so_sao
        +string noi_dung
        +datetime ngay_danh_gia
        +isValidRating() bool
    }
}

namespace External {
    class IPaymentGateway {
        <<interface>>
        +sendPaymentRequest(amount: decimal, method: string) GatewayResult
        +sendRefundRequest(originalTxnId: string, amount: decimal) GatewayResult
    }
}

%% Boundary - Control dependencies
TourSearchPage ..> TourSearchController
TourDetailPage ..> TourDetailController
BookingForm ..> BookingController
PaymentForm ..> PaymentController
CancelBookingDialog ..> CancelBookingController
TourManagementPanel ..> TourManagementController
TourManagementController ..> MinimumCheckController
AssignmentPanel ..> AssignmentController
JourneyPanel ..> JourneyStatusController
ReviewForm ..> ReviewController
ReportDashboard ..> ReportController

%% Control - Entity dependencies
TourSearchController ..> Tour
TourSearchController ..> LichKhoiHanh
TourDetailController ..> Tour
TourDetailController ..> LichKhoiHanh
BookingController ..> NguoiDung
BookingController ..> Tour
BookingController ..> LichKhoiHanh
BookingController ..> Booking
PaymentController ..> Booking
PaymentController ..> ThanhToan
HoldExpiryController ..> Booking
HoldExpiryController ..> LichKhoiHanh
CancelBookingController ..> Booking
CancelBookingController ..> LichKhoiHanh
CancelBookingController ..> ThanhToan
RefundController ..> Booking
RefundController ..> ThanhToan
TourManagementController ..> Tour
TourManagementController ..> LichKhoiHanh
TourManagementController ..> Booking
MinimumCheckController ..> LichKhoiHanh
AssignmentController ..> LichKhoiHanh
AssignmentController ..> HuongDanVien
AssignmentController ..> PhuongTien
AssignmentController ..> PhanCongHDV
AssignmentController ..> PhanCongXe
JourneyStatusController ..> PhanCongHDV
JourneyStatusController ..> LichKhoiHanh
JourneyStatusController ..> Booking
ReviewController ..> Booking
ReviewController ..> DanhGia
ReportController ..> Tour
ReportController ..> LichKhoiHanh
ReportController ..> Booking
ReportController ..> ThanhToan

%% Payment integration
PaymentController ..> PaymentGatewayAdapter
RefundController ..> PaymentGatewayAdapter
PaymentGatewayAdapter ..|> IPaymentGateway

%% Entity associations
NguoiDung "1" -- "0..1" HuongDanVien : hồ sơ hướng dẫn viên
NguoiDung "1" -- "0..*" Booking : tạo
Tour "1" *-- "0..*" LichKhoiHanh : có lịch khởi hành
LichKhoiHanh "1" -- "0..*" Booking : tiếp nhận
Booking "1" -- "0..*" ThanhToan : ghi nhận giao dịch
Booking "1" -- "0..1" DanhGia : có đánh giá
LichKhoiHanh "1" -- "0..*" PhanCongHDV : phân công
HuongDanVien "1" -- "0..*" PhanCongHDV : tham gia
LichKhoiHanh "1" -- "0..*" PhanCongXe : điều động
PhuongTien "1" -- "0..*" PhanCongXe : phục vụ

```