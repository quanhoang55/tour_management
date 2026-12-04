# Class Diagram
```mermaid

classDiagram
direction TB

%% =========================
%% BOUNDARY CLASSES
%% =========================
jk
class TourSearchPage {
    <<boundary>>
    +searchTours(criteria)
    +displayResults()
    +displayError()
}

class TourDetailPage {
    <<boundary>>
    +showTourDetail()
    +selectDeparture()
}

class BookingForm {
    <<boundary>>
    +submitBooking()
    +displayBookingResult()
    +showHoldTimer()
}

class PaymentForm {
    <<boundary>>
    +submitPayment()
    +displayPaymentResult()
}

class CancelBookingDialog {
    <<boundary>>
    +confirmCancellation()
    +displayRefundAmount()
    +displayResult()
}

class TourManagementPanel {
    <<boundary>>
    +createTour()
    +updateTour()
    +closeTour()
    +createDeparture()
    +cancelDeparture()
}

class AssignmentPanel {
    <<boundary>>
    +selectGuide()
    +selectVehicle()
    +displayAssignmentResult()
}

class JourneyPanel {
    <<boundary>>
    +startJourney()
    +completeJourney()
    +displayResult()
}

class ReviewForm {
    <<boundary>>
    +submitReview()
    +displayReview()
}

class ReportDashboard {
    <<boundary>>
    +setDateRange()
    +filterByTour()
    +displayReport()
}

%% =========================
%% CONTROL CLASSES
%% =========================

class TourSearchController {
    <<control>>
    +validateCriteria()
    +searchTours()
    +sortResults()
    +paginateResults()
}

class TourDetailController {
    <<control>>
    +getTourDetail()
    +calculateChildPrice()
    +calculateAvailableSeats()
}

class BookingController {
    <<control>>
    +validateBooking()
    +calculateTotalPrice()
    +createBooking()
    +reserveSeats()
}

class PaymentController {
    <<control>>
    +validateBooking()
    +processPayment()
    +handlePaymentResult()
}

class HoldExpiryController {
    <<control>>
    +findExpiredBookings()
    +expireBooking()
    +releaseSeats()
}

class CancelBookingController {
    <<control>>
    +validateCancellation()
    +calculateRefundAmount()
    +cancelBooking()
    +releaseSeats()
}

class RefundController {
    <<control>>
    +findOriginalPayment()
    +validateRefund()
    +processRefund()
    +handleRefundResult()
}

class TourManagementController {
    <<control>>
    +createTour()
    +updateTour()
    +closeTour()
    +createDeparture()
    +cancelDeparture()
}

class MinimumCheckController {
    <<control>>
    +checkMinimumPassengers()
    +confirmDeparture()
    +notifyInsufficientPassengers()
}

class AssignmentController {
    <<control>>
    +findAvailableGuides()
    +findAvailableVehicles()
    +checkScheduleConflict()
    +saveAssignment()
}

class JourneyStatusController {
    <<control>>
    +validateGuideAssignment()
    +startJourney()
    +completeJourney()
}

class ReviewController {
    <<control>>
    +validateBooking()
    +validateRating()
    +createReview()
}

class ReportController {
    <<control>>
    +validateReportRequest()
    +calculateNetRevenue()
    +calculateOccupancy()
    +generateReport()
}

%% =========================
%% ADAPTER CLASS
%% =========================

class PaymentGatewayAdapter {
    <<adapter>>
    +sendPaymentRequest()
    +sendRefundRequest()
    +receiveTransactionResult()
}

%% =========================
%% ENTITY CLASSES
%% =========================

class NguoiDung {
    <<entity>>
    +maNd
    +tenDangNhap
    +matKhauHash
    +hoTen
    +email
    +soDienThoai
    +diaChi
    +vaiTro
}

class Tour {
    <<entity>>
    +maTour
    +tenTour
    +moTa
    +diemDen
    +soNgay
    +giaNguoiLon
    +trangThai
    +calculateChildPrice()
}

class LichKhoiHanh {
    <<entity>>
    +maLkh
    +ngayKhoiHanh
    +soChoToiDa
    +soKhachToiThieu
    +soChoDaDat
    +trangThai
    +calculateAvailableSeats()
    +reserveSeats()
    +releaseSeats()
}

class Booking {
    <<entity>>
    +maBooking
    +soNguoiLon
    +soTreEm
    +tongTien
    +thoiDiemDat
    +trangThai
    +calculateHoldExpiry()
}

class ThanhToan {
    <<entity>>
    +maThanhToan
    +soTien
    +phuongThuc
    +loaiGiaoDich
    +maGiaoDichCTT
    +trangThai
}

class HuongDanVien {
    <<entity>>
    +maHDV
    +maNd
    +soThe
    +ngonNguChinh
    +trangThai
}

class PhuongTien {
    <<entity>>
    +maPhuongTien
    +bienSo
    +loai
    +soCho
    +trangThai
}

class PhanCongHDV {
    <<entity>>
    +maLkh <<PK, FK>>
    +maHDV <<PK, FK>>
    +vaiTroHDV
}

class PhanCongXe {
    <<entity>>
    +maLkh <<PK, FK>>
    +maPhuongTien <<PK, FK>>
    +ghiChu
}

class DanhGia {
    <<entity>>
    +maDanhGia
    +soSao
    +noiDung
    +ngayDanhGia
}

%% =========================
%% BOUNDARY - CONTROL
%% =========================

TourSearchPage --> TourSearchController
TourDetailPage --> TourDetailController
BookingForm --> BookingController
PaymentForm --> PaymentController
CancelBookingDialog --> CancelBookingController
TourManagementPanel --> TourManagementController
AssignmentPanel --> AssignmentController
JourneyPanel --> JourneyStatusController
ReviewForm --> ReviewController
ReportDashboard --> ReportController

%% =========================
%% CONTROL - ENTITY
%% =========================

TourSearchController --> Tour
TourSearchController --> LichKhoiHanh

TourDetailController --> Tour
TourDetailController --> LichKhoiHanh

BookingController --> NguoiDung
BookingController --> LichKhoiHanh
BookingController --> Booking

PaymentController --> Booking
PaymentController --> ThanhToan
PaymentController --> PaymentGatewayAdapter

HoldExpiryController --> Booking
HoldExpiryController --> LichKhoiHanh

CancelBookingController --> Booking
CancelBookingController --> LichKhoiHanh
CancelBookingController --> ThanhToan

RefundController --> Booking
RefundController --> ThanhToan
RefundController --> PaymentGatewayAdapter

TourManagementController --> Tour
TourManagementController --> LichKhoiHanh

MinimumCheckController --> LichKhoiHanh
MinimumCheckController --> Booking

AssignmentController --> LichKhoiHanh
AssignmentController --> HuongDanVien
AssignmentController --> PhuongTien
AssignmentController --> PhanCongHDV
AssignmentController --> PhanCongXe

JourneyStatusController --> PhanCongHDV
JourneyStatusController --> LichKhoiHanh

ReviewController --> Booking
ReviewController --> DanhGia

ReportController --> Tour
ReportController --> LichKhoiHanh
ReportController --> ThanhToan

%% =========================
%% ENTITY RELATIONSHIPS
%% =========================

NguoiDung "1" --> "0..*" Booking : places
NguoiDung "1" --> "0..1" HuongDanVien : has profile

Tour "1" --> "0..*" LichKhoiHanh : has
LichKhoiHanh "1" --> "0..*" Booking : contains
Booking "1" --> "0..*" ThanhToan : has transactions

LichKhoiHanh "1" --> "0..*" PhanCongHDV : has
HuongDanVien "1" --> "0..*" PhanCongHDV : assigned

LichKhoiHanh "1" --> "0..*" PhanCongXe : has
PhuongTien "1" --> "0..*" PhanCongXe : assigned

Booking "1" --> "0..1" DanhGia : receives

```