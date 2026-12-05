# SD 0.0: Tìm kiếm và xem chi tiết tour
```mermaid
sequenceDiagram
    autonumber
    actor KH as Khách hàng
    participant SP as TourSearchPage
    participant SC as TourSearchController
    participant O as IOperationService
    participant T as Tour
    participant LKH as LichKhoiHanh
    participant DP as TourDetailPage
    participant DC as TourDetailController

    KH->>SP: Mở chức năng tìm kiếm tour
    activate SP

    KH->>SP: Nhập tiêu chí tìm kiếm
    KH->>SP: Nhấn Tìm kiếm

    SP->>SC: searchTours(criteria, sort, page)
    activate SC

    SC->>SC: Validate tiêu chí tìm kiếm

    alt Tiêu chí không hợp lệ
        SC-->>SP: InvalidSearchCriteria
        SP-->>KH: Thông báo tiêu chí tìm kiếm không hợp lệ

    else Tiêu chí hợp lệ
        SC->>O: searchTours(criteria, sort, page)
        activate O

        O->>T: findActiveTours(criteria)
        activate T
        T-->>O: Danh sách tour Đang mở
        deactivate T

        O->>LKH: findAvailableDepartures(tourId)
        activate LKH
        LKH-->>O: Danh sách lịch Mở bán hoặc Đã chốt còn chỗ
        deactivate LKH

        O-->>SC: Danh sách tour phù hợp
        deactivate O

        alt Không tìm thấy tour phù hợp
            SC-->>SP: EmptySearchResult
            SP-->>KH: Hiển thị không có tour phù hợp

        else Có kết quả tìm kiếm
            SC->>SC: Sắp xếp và phân trang kết quả
            SC-->>SP: SearchResult
            SP-->>KH: Hiển thị danh sách tour

            KH->>SP: Chọn một tour
            SP->>DP: Mở chi tiết tour(tourId)
            activate DP

            DP->>DC: getTourDetail(tourId)
            activate DC

            DC->>O: getTourDetail(tourId)
            activate O

            O->>T: findById(tourId)
            activate T
            T-->>O: Thông tin tour
            deactivate T

            alt Tour không tồn tại hoặc không Đang mở
                O-->>DC: TourUnavailable
                DC-->>DP: TourUnavailable
                DP-->>KH: Thông báo tour không khả dụng

            else Tour hợp lệ
                O->>LKH: findAvailableDepartures(tourId)
                activate LKH
                LKH-->>O: Danh sách lịch Mở bán hoặc Đã chốt còn chỗ
                deactivate LKH

                O-->>DC: TourDetail + DepartureList
                deactivate O

                DC->>DC: Tính giá trẻ em (70%, làm tròn nghìn)

                alt Không có lịch khởi hành còn chỗ
                    DC-->>DP: TourDetail (không có lịch còn chỗ)
                    DP-->>KH: Hiển thị chi tiết tour và thông báo chưa có lịch khởi hành phù hợp

                else Có lịch khởi hành còn chỗ
                    DC-->>DP: TourDetail + DepartureList
                    DP-->>KH: Hiển thị chi tiết tour, giá và lịch khởi hành

                    KH->>DP: Chọn lịch khởi hành
                    DP-->>KH: Chuyển sang UC03 - Đặt tour
                end
            end

            deactivate DC
            deactivate DP
        end
    end

    deactivate SC
    deactivate SP
```
# SD 0.1: Đặt Tour
```mermaid
sequenceDiagram
    autonumber
    actor KH as Khách hàng
    participant UI as BookingForm
    participant BC as BookingController
    participant O as IOperationService
    participant LKH as LichKhoiHanh
    participant B as Booking
    participant N as INotificationService

    KH->>UI: Chọn lịch và nhập số người
    KH->>UI: Xác nhận đặt tour
    activate UI

    UI->>BC: createBooking(departureId, adultCount, childCount)
    activate BC

    BC->>BC: Validate dữ liệu đầu vào

    BC->>O: getDeparture(departureId)
    activate O
    O-->>BC: Thông tin lịch khởi hành
    deactivate O

    BC->>BC: Lấy thông tin người đặt từ tài khoản NGUOI_DUNG
    BC->>BC: Tính giá trẻ em (70%, làm tròn nghìn)
    BC->>BC: Tính tổng tiền và số chỗ cần giữ

    Note over BC,O: Bắt đầu transaction đặt tour

    BC->>O: reserveSeats(departureId, seatCount)
    activate O
    O->>LKH: Kiểm tra trạng thái và số chỗ trống
    activate LKH

    alt Lịch không ở trạng thái Mở bán hoặc Đã chốt, hoặc không đủ chỗ
        LKH-->>O: ReservationFailed
        O-->>BC: Từ chối giữ chỗ
        BC-->>UI: BookingRejected
        UI-->>KH: Hiển thị lý do từ chối

    else Lịch ở trạng thái Mở bán hoặc Đã chốt và đủ chỗ
        LKH->>LKH: Tăng số chỗ đã đặt
        LKH-->>O: ReservationSucceeded
        deactivate LKH
        O-->>BC: Giữ chỗ thành công
        deactivate O

        BC->>B: createBooking(...)
        activate B
        Note over BC,B: Trạng thái = Chờ thanh toán<br/>Hạn giữ chỗ = thời điểm đặt + 15 phút

        alt Tạo booking thành công
            B-->>BC: BookingCreated(bookingId)

            Note over BC,O: Commit transaction

            BC->>N: send(userId, noiDung)
            activate N
            N-->>BC: NotificationResult
            deactivate N

            BC-->>UI: BookingResult(bookingId, totalAmount, deadline)
            UI-->>KH: Hiển thị mã booking và hạn thanh toán

        else Tạo booking thất bại
            B-->>BC: BookingCreationFailed
            deactivate B

            Note over BC,O: Rollback transaction<br/>Hoàn tác việc tăng số chỗ đã đặt
            BC-->>UI: BookingCreationFailed
            UI-->>KH: Thông báo không thể tạo booking
        end
    end

    deactivate BC
    deactivate UI
```
# SD 0.2: thanh toán
```mermaid
sequenceDiagram
    autonumber
    actor KH as Khách hàng
    participant UI as PaymentForm
    participant PC as PaymentController
    participant B as IBookingService
    participant P as IPaymentService
    participant TT as ThanhToan
    participant PG as PaymentGatewayAdapter
    participant E as EventDispatcher
    participant BH as BookingPaymentEventHandler
    participant BE as Booking
    participant N as INotificationService

    KH->>UI: Mở trang thanh toán
    activate UI
    UI->>PC: getBooking(bookingId)
    activate PC
    PC->>B: getBooking(bookingId)
    activate B
    B-->>PC: Thông tin Booking
    deactivate B
    PC-->>UI: Booking và số tiền cần thanh toán
    deactivate PC
    deactivate UI

    KH->>UI: Xác nhận thanh toán
    activate UI
    UI->>PC: processPayment(bookingId, amount, method)
    activate PC
    PC->>P: processPayment(bookingId, amount, method)
    activate P

    P->>B: getBooking(bookingId)
    activate B
    B-->>P: Thông tin Booking và trạng thái
    deactivate B

    alt Booking không hợp lệ hoặc đã hết hạn
        P-->>PC: PaymentRejected
        PC-->>UI: PaymentRejected
        UI-->>KH: Thông báo Booking không thể thanh toán

    else Booking còn hạn và đang chờ thanh toán
        P->>TT: createPaymentRecord(bookingId, amount)
        activate TT
        TT-->>P: Giao dịch Chờ xử lý
        deactivate TT

        Note over P,PG: Demo: Adapter mô phỏng kết quả thanh toán,<br/>không kết nối cổng thật và không xử lý tiền thật.
        P->>PG: sendPaymentRequest(amount, method)
        activate PG
        PG-->>P: paymentResult, gatewayTransactionId
        deactivate PG

        alt Thanh toán thành công
            P->>TT: markSucceeded(gatewayTransactionId)
            activate TT
            TT-->>P: StatusUpdated
            deactivate TT

            P->>E: publish(PaymentSucceeded)
            activate E
            E->>BH: handle(PaymentSucceeded)
            activate BH
            BH->>BE: getBooking(bookingId)
            activate BE
            BE-->>BH: Trạng thái Booking

            alt Booking còn hợp lệ
                BH->>BE: Chuyển trạng thái Đã xác nhận
                BE-->>BH: BookingConfirmed

                BH->>N: send(userId, noiDung)
                activate N
                N-->>BH: NotificationResult
                deactivate N

                BH-->>E: BookingConfirmed

            else Booking đã hết hạn hoặc bị hủy
                Note over BH,BE: Không xác nhận Booking
                deactivate BE
                BH->>P: processRefund(bookingId, amount)
                Note over BH,P: Kích hoạt UC06 - Hoàn tiền 100%
                P-->>BH: RefundResult
                BH-->>E: BookingNotConfirmed
            end

            deactivate BH
            E-->>P: EventHandled
            deactivate E

            P-->>PC: PaymentProcessed
            PC-->>UI: PaymentProcessed
            UI-->>KH: Hiển thị kết quả giao dịch và trạng thái Booking

        else Thanh toán thất bại
            P->>TT: markFailed()
            activate TT
            TT-->>P: StatusUpdated
            deactivate TT

            P-->>PC: PaymentFailed
            PC-->>UI: PaymentFailed
            UI-->>KH: Hiển thị thanh toán thất bại
        end
    end

    deactivate P
    deactivate PC
    deactivate UI
```
# SD 0.3: Huỷ Đặt Tour
```mermaid
sequenceDiagram
    autonumber
    actor KH as Khách hàng
    actor NV as Nhân viên điều hành
    participant UI as CancelBookingDialog
    participant CC as CancelBookingController
    participant B as Booking
    participant O as IOperationService
    participant P as IPaymentService
    participant N as INotificationService

    alt Khách hàng tự hủy
        KH->>UI: Chọn Booking và yêu cầu hủy
        activate UI
        UI->>CC: cancelBooking(bookingId, reason, userId)
        activate CC
    else Nhân viên điều hành hủy theo yêu cầu
        NV->>UI: Chọn Booking và yêu cầu hủy
        activate UI
        UI->>CC: cancelBooking(bookingId, reason, userId)
        activate CC
    end

    CC->>B: getBooking(bookingId)
    activate B
    B-->>CC: Thông tin Booking và chủ Booking
    deactivate B

    CC->>CC: Kiểm tra quyền và trạng thái Booking

    CC->>O: getDeparture(departureId)
    activate O
    O-->>CC: Ngày khởi hành và trạng thái lịch
    deactivate O

    alt Booking không hợp lệ hoặc lịch đã khởi hành
        CC-->>UI: CancellationRejected
        UI-->>KH: Thông báo không thể hủy

    else Booking được phép hủy
        CC->>CC: Tính số ngày còn lại và tiền hoàn (BR03)
        Note over CC: >= 7 ngày: 100%<br/>3-6 ngày: 50%<br/>< 3 ngày: 0%

        CC-->>UI: Hiển thị số tiền hoàn dự kiến
        UI-->>KH: Yêu cầu xác nhận hủy

        KH->>UI: Xác nhận hủy
        UI->>CC: confirmCancellation()

        CC->>B: Chuyển trạng thái Đã hủy
        activate B
        B-->>CC: BookingCancelled
        deactivate B

        CC->>O: releaseSeats(departureId, seatCount)
        activate O
        O-->>CC: ReleaseSucceeded
        deactivate O

        opt Tiền hoàn > 0
            CC->>P: processRefund(bookingId, amount)
            activate P
            Note over CC,P: PaymentSubsystem kiểm tra giao dịch thanh toán gốc<br/>và điều kiện hoàn tiền theo UC06.
            P-->>CC: RefundResult
            deactivate P
        end

        CC->>N: send(userId, thông báo hủy)
        activate N
        N-->>CC: NotificationResult
        deactivate N

        CC-->>UI: CancellationResult
        UI-->>KH: Hiển thị kết quả hủy và hoàn tiền
    end

    deactivate CC
    deactivate UI
```
# SD 0.4: Hoàn tiền
```mermaid
sequenceDiagram
    autonumber
    participant CC as CancelBookingController
    participant TC as TourManagementController
    participant PC as PaymentController
    participant E as EventDispatcher
    participant BH as BookingDepartureEventHandler
    participant P as IPaymentService
    participant RC as RefundController
    participant T as ThanhToan
    participant PG as PaymentGatewayAdapter
    participant N as INotificationService

    alt UC05 - Hủy đặt tour
        Note over CC,P: Booking đã thanh toán và tiền hoàn > 0
        CC->>P: processRefund(bookingId, amount)
        activate P
        P-->>CC: RefundAccepted
        deactivate P

    else UC07 - Hủy lịch khởi hành
        TC->>E: publish(DepartureCancelled)
        activate E
        E->>BH: handle(DepartureCancelled)
        activate BH
        Note over BH: Xử lý các Booking liên quan<br/>và yêu cầu hoàn 100% cho Booking đã thanh toán
        BH->>P: processRefund(bookingId, amount)
        activate P
        P-->>BH: RefundAccepted
        deactivate P
        deactivate BH
        deactivate E

    else UC04 - Thanh toán thành công sau khi Booking hết hạn
        Note over PC,P: Hoàn 100% số tiền đã thanh toán
        PC->>P: processRefund(bookingId, amount)
        activate P
        P-->>PC: RefundAccepted
        deactivate P
    end

    P->>RC: Xử lý yêu cầu hoàn tiền
    activate RC

    RC->>T: findOriginalPayment(bookingId)
    activate T
    T-->>RC: Giao dịch thanh toán gốc và gatewayTransactionId
    deactivate T

    RC->>T: Kiểm tra các giao dịch hoàn tiền của Booking
    activate T
    T-->>RC: Trạng thái và tổng số tiền đã hoàn
    deactivate T

    RC->>RC: Kiểm tra giao dịch gốc và số tiền còn được hoàn

    alt Không có giao dịch gốc hợp lệ hoặc đã hoàn đủ
        RC-->>P: RefundRejected

    else Giao dịch hợp lệ
        RC->>T: createRefundRecord(bookingId, amount)
        activate T
        Note over T: Loại giao dịch = Hoàn tiền<br/>ma_giao_dich_ctt = NULL<br/>Trạng thái = Chờ xử lý
        T-->>RC: RefundRecordCreated
        deactivate T

        RC->>PG: sendRefundRequest(originalGatewayTransactionId, amount)
        activate PG
        Note over RC,PG: Adapter mô phỏng kết quả hoàn tiền,<br/>không chuyển tiền thật
        PG-->>RC: refundResult, refundGatewayTransactionId
        deactivate PG

        alt Hoàn tiền thành công
            RC->>T: markSucceeded(refundGatewayTransactionId)
            activate T
            T-->>RC: StatusUpdated
            deactivate T

            RC->>E: publish(RefundSucceeded)
            activate E
            E->>N: send(userId, thông báo hoàn tiền)
            activate N
            N-->>E: NotificationResult
            deactivate N
            deactivate E

            RC-->>P: RefundSucceeded

        else Cổng thanh toán từ chối
            RC->>T: markFailed()
            activate T
            T-->>RC: StatusUpdated
            deactivate T

            RC-->>P: RefundFailed
            Note over RC: Thông báo để Nhân viên điều hành xử lý

        else Không nhận được kết quả
            Note over RC,T: Giữ trạng thái Chờ xử lý
            RC-->>P: RefundPending
            Note over RC: Tra cứu lại trạng thái giao dịch<br/>trước khi quyết định thử lại
        end
    end

    deactivate RC
```
# SD 0.5: Quản lý tour và lịch khởi hành
```mermaid
sequenceDiagram
    autonumber
    actor NV as Nhân viên điều hành
    participant UI as TourManagementPanel
    participant TC as TourManagementController
    participant MC as MinimumCheckController
    participant T as Tour
    participant LKH as LichKhoiHanh
    participant E as EventDispatcher
    participant B as Booking
    participant P as IPaymentService
    participant N as INotificationService

    NV->>UI: Mở tab Tour và lịch khởi hành
    activate UI
    UI->>TC: getTourAndDepartureList()
    activate TC

    TC->>T: getTours()
    activate T
    T-->>TC: Danh sách tour
    deactivate T

    TC->>LKH: getDepartures()
    activate LKH
    LKH-->>TC: Danh sách lịch khởi hành
    deactivate LKH

    TC-->>UI: Hiển thị dữ liệu
    deactivate TC
    deactivate UI

    alt Tạo hoặc cập nhật tour
        NV->>UI: Nhập thông tin tour
        activate UI
        UI->>TC: saveTour(tourData)
        activate TC

        TC->>TC: Kiểm tra dữ liệu tour
        activate TC
        deactivate TC

        TC->>T: createOrUpdate(tourData)
        activate T
        T-->>TC: SaveResult
        deactivate T

        TC-->>UI: Hiển thị kết quả

    else Tạo hoặc cập nhật lịch khởi hành
        NV->>UI: Nhập thông tin lịch
        UI->>TC: saveDeparture(tourId, departureData)

        TC->>TC: Kiểm tra số khách tối thiểu và số chỗ tối đa
        activate TC
        deactivate TC

        TC->>LKH: createOrUpdate(departureData)
        activate LKH
        LKH-->>TC: SaveResult
        deactivate LKH

        TC-->>UI: Hiển thị kết quả

    else Hủy lịch khởi hành
        NV->>UI: Chọn hủy lịch
        UI->>TC: cancelDeparture(departureId)

        TC->>LKH: Chuyển trạng thái Đã hủy
        activate LKH
        deactivate LKH

        TC->>E: publish(DepartureCancelled)
        activate E

        E->>B: Hủy tất cả Booking liên quan
        activate B
        deactivate B

        E->>P: Hoàn tiền 100% cho Booking đã thanh toán
        activate P
        deactivate P

        E->>N: Gửi thông báo lịch bị hủy
        activate N
        deactivate N

        deactivate E
        TC-->>UI: Hiển thị kết quả hủy
    end

    deactivate TC
    deactivate UI

    Note over MC,LKH: Tác vụ kiểm tra tự động tại mốc 3 ngày trước khởi hành
    activate MC
    MC->>LKH: getDeparturesDueForMinimumCheck()
    activate LKH
    LKH-->>MC: Danh sách lịch cần kiểm tra
    deactivate LKH

    MC->>MC: So sánh số khách với số khách tối thiểu
    activate MC
    deactivate MC

    alt Đạt số khách tối thiểu
        MC->>LKH: Chuyển trạng thái Đã chốt
        activate LKH
        deactivate LKH
    else Không đạt số khách tối thiểu
        MC->>N: Gửi cảnh báo cho Nhân viên điều hành
        activate N
        N-->>MC: NotificationResult
        deactivate N
        Note over MC,N: Nhân viên điều hành xem xét và quyết định hủy lịch
    end

    deactivate MC
```
# SD 0.6: Phân công hướng dẫn viên và phương tiện
```mermaid
sequenceDiagram
    autonumber
    actor NV as Nhân viên điều hành
    participant UI as AssignmentPanel
    participant AC as AssignmentController
    participant LKH as LichKhoiHanh
    participant PHDV as PhanCongHDV
    participant HDV as HuongDanVien
    participant PX as PhanCongXe
    participant XE as PhuongTien
    participant N as INotificationService

    NV->>UI: Mở tab Phân công
    activate UI
    UI->>AC: getAssignmentData(departureId)
    activate AC

    AC->>LKH: getDeparture(departureId)
    activate LKH
    LKH-->>AC: Thông tin lịch và thời gian tour
    deactivate LKH

    AC-->>UI: Danh sách HDV và phương tiện
    deactivate AC
    deactivate UI

    NV->>UI: Chọn HDV và/hoặc phương tiện
    activate UI
    UI->>AC: assign(departureId, guideIds, vehicleId, primaryGuideId)
    activate AC

    AC->>LKH: Kiểm tra trạng thái lịch khởi hành
    activate LKH
    LKH-->>AC: Trạng thái lịch
    deactivate LKH

    alt Lịch không ở trạng thái Mở bán hoặc Đã chốt
        AC-->>UI: AssignmentRejected
        UI-->>NV: Thông báo không thể phân công lịch này

    else Lịch đủ điều kiện phân công
        AC->>LKH: getTourDuration(departureId)
        activate LKH
        LKH-->>AC: Ngày khởi hành và thời lượng tour
        deactivate LKH

        Note over AC,LKH: Khoảng kiểm tra: ngày khởi hành đến<br/>ngày khởi hành + thời lượng tour - 1

        opt Có phân công HDV
            AC->>AC: Kiểm tra tối đa một HDV chính

            AC->>PHDV: checkConflict(guideIds, timeRange)
            activate PHDV
            PHDV->>HDV: Kiểm tra lịch phân công HDV
            activate HDV
            Note over PHDV,HDV: Bỏ qua các lịch thuộc lịch khởi hành Đã hủy
            HDV-->>PHDV: Kết quả kiểm tra
            deactivate HDV
            PHDV-->>AC: HDVAvailability
            deactivate PHDV
        end

        opt Có phân công phương tiện
            AC->>PX: checkConflict(vehicleId, timeRange)
            activate PX
            PX->>XE: Kiểm tra lịch sử dụng phương tiện
            activate XE
            Note over PX,XE: Bỏ qua các lịch thuộc lịch khởi hành Đã hủy
            XE-->>PX: Kết quả kiểm tra và sức chứa
            deactivate XE
            PX-->>AC: VehicleAvailability
            deactivate PX
        end

        alt HDV hoặc phương tiện bị trùng lịch (BR04)
            AC-->>UI: AssignmentRejected
            UI-->>NV: Thông báo đối tượng bị trùng lịch

        else Không có xung đột
            opt Phương tiện không đủ sức chứa
                AC-->>UI: VehicleCapacityWarning
                UI-->>NV: Cảnh báo sức chứa phương tiện không đủ
                NV->>UI: Xác nhận tiếp tục phân công
                UI->>AC: confirmAssignment()
            end

            AC-->>UI: Yêu cầu xác nhận lưu phân công
            UI-->>NV: Hiển thị thông tin phân công

            NV->>UI: Xác nhận lưu
            UI->>AC: confirmAssignment()

            opt Có phân công HDV
                AC->>PHDV: createAssignments(departureId, guideIds, primaryGuideId)
                activate PHDV
                PHDV-->>AC: HDVAssigned
                deactivate PHDV
            end

            opt Có phân công phương tiện
                AC->>PX: createAssignment(departureId, vehicleId)
                activate PX
                PX-->>AC: VehicleAssigned
                deactivate PX
            end

            AC->>N: send(guideIds, thông báo phân công)
            activate N
            N-->>AC: NotificationResult
            deactivate N

            AC-->>UI: AssignmentSucceeded
            UI-->>NV: Hiển thị phân công thành công
        end
    end

    deactivate AC
    deactivate UI
```
# SD 0.7: Cập nhật trạng thái hành trình
```mermaid
sequenceDiagram
    autonumber
    actor HDV as Hướng dẫn viên
    actor NV as Nhân viên điều hành
    participant UI as JourneyPanel
    participant JC as JourneyStatusController
    participant PC as PhanCongHDV
    participant LKH as LichKhoiHanh
    participant E as EventDispatcher
    participant B as Booking

    alt Hướng dẫn viên cập nhật
        HDV->>UI: Chọn lịch và thao tác Bắt đầu/Kết thúc
        activate UI
        UI->>JC: updateJourneyStatus(departureId, action, userId)
        activate JC
        JC->>PC: checkAssignment(guideId, departureId)
        activate PC
        PC-->>JC: Kết quả kiểm tra phân công
        deactivate PC
    else Nhân viên điều hành cập nhật thay
        NV->>UI: Chọn lịch và thao tác Bắt đầu/Kết thúc
        UI->>JC: updateJourneyStatus(departureId, action, userId)
        Note over JC: Kiểm tra quyền Điều hành
    end

    alt HDV không được phân công (BR08)
        JC-->>UI: AccessDenied
        UI-->>HDV: Từ chối cập nhật
    else Có quyền cập nhật
        JC->>LKH: getCurrentStatus(departureId)
        activate LKH
        LKH-->>JC: Trạng thái hiện tại
        deactivate LKH

        alt Bắt đầu hành trình
            JC->>LKH: changeStatus(Đang khởi hành)
            activate LKH
            Note over JC,LKH: Chỉ chuyển từ Đã chốt
            LKH-->>JC: StatusUpdated
            deactivate LKH
            JC-->>UI: UpdateSucceeded

        else Kết thúc hành trình
            JC->>LKH: changeStatus(Hoàn thành)
            activate LKH
            Note over JC,LKH: Chỉ chuyển từ Đang khởi hành
            LKH-->>JC: StatusUpdated
            deactivate LKH

            JC->>E: publish(DepartureCompleted)
            activate E
            E->>B: Cập nhật Booking Đã xác nhận
            activate B
            B->>B: Chuyển trạng thái Hoàn thành
            activate B
            deactivate B
            deactivate B
            E-->>JC: EventProcessed
            deactivate E

            JC-->>UI: UpdateSucceeded

        else Chuyển trạng thái không hợp lệ
            JC-->>UI: InvalidStatusTransition
        end

        UI-->>HDV: Hiển thị kết quả cập nhật
    end

    deactivate JC
    deactivate UI
```
# SD 0.8: Đánh giá tour
```mermaid
sequenceDiagram
    autonumber
    actor KH as Khách hàng
    participant UI as ReviewForm
    participant RC as ReviewController
    participant B as Booking
    participant DG as DanhGia

    KH->>UI: Mở danh sách booking của tôi
    activate UI
    UI->>RC: getReviewableBookings(userId)
    activate RC

    RC->>B: Tìm booking của khách
    activate B
    B-->>RC: Danh sách booking
    deactivate B

    RC-->>UI: Danh sách booking và trạng thái đánh giá
    deactivate RC
    deactivate UI

    KH->>UI: Chọn booking và nhấn Đánh giá
    activate UI
    UI->>RC: getReviewForm(bookingId, userId)
    activate RC

    RC->>B: Kiểm tra chủ booking và trạng thái
    activate B
    B-->>RC: Booking information
    deactivate B

    alt Booking không thuộc khách hoặc chưa Hoàn thành
        RC-->>UI: ReviewNotAllowed
        UI-->>KH: Thông báo không đủ điều kiện đánh giá

    else Đủ điều kiện
        RC->>DG: findByBooking(bookingId)
        activate DG
        DG-->>RC: Kết quả kiểm tra đánh giá hiện có
        deactivate DG

        alt Booking đã có đánh giá
            RC-->>UI: ReviewAlreadyExists
            UI-->>KH: Thông báo booking đã được đánh giá và không thể sửa

        else Chưa có đánh giá
            RC-->>UI: ReviewFormData
            deactivate RC
            UI-->>KH: Hiển thị form đánh giá
            deactivate UI

            KH->>UI: Nhập số sao và nhận xét
            KH->>UI: Nhấn Gửi
            activate UI
            UI->>RC: submitReview(bookingId, rating, comment)
            activate RC

            RC->>RC: Kiểm tra số sao từ 1 đến 5

            RC->>B: Kiểm tra lại chủ booking và trạng thái
            activate B
            B-->>RC: Booking information
            deactivate B

            RC->>DG: findByBooking(bookingId)
            activate DG
            DG-->>RC: Kết quả kiểm tra đánh giá hiện có
            deactivate DG

            alt Chưa có đánh giá
                RC->>DG: createReview(bookingId, rating, comment)
                activate DG
                DG-->>RC: ReviewCreated
                deactivate DG

            else Đã có đánh giá
                RC-->>UI: ReviewAlreadyExists
                UI-->>KH: Thông báo booking đã được đánh giá
            end

            RC-->>UI: ReviewResult
            UI-->>KH: Hiển thị kết quả đánh giá
            deactivate RC
            deactivate UI
        end
    end
```
# SD 0.9: Xem báo cáo
```mermaid
sequenceDiagram
    autonumber
    actor QL as Quản lý
    participant UI as Dashboard
    participant RC as ReportController
    participant R as ReportRepository
    participant DB as Database

    QL->>UI: Mở Dashboard báo cáo
    activate UI
    UI->>RC: getReport(fromDate, toDate, filters)
    activate RC

    RC->>RC: Kiểm tra quyền Quản lý
    activate RC
    deactivate RC

    RC->>RC: Kiểm tra khoảng thời gian và bộ lọc
    activate RC
    deactivate RC

    alt Tham số không hợp lệ
        RC-->>UI: ValidationError
        UI-->>QL: Hiển thị lỗi truy vấn

    else Tham số hợp lệ
        RC->>R: getRevenueReport(fromDate, toDate, filters)
        activate R
        R->>DB: Truy vấn giao dịch thanh toán và hoàn tiền
        activate DB
        DB-->>R: Dữ liệu giao dịch
        deactivate DB

        R->>R: Tính doanh thu thuần<br/>(Thanh toán thành công - Hoàn tiền thành công)

        RC->>R: getCapacityReport(fromDate, toDate, filters)
        R->>DB: Truy vấn Booking và lịch khởi hành<br/>(Loại trừ lịch Đã hủy)
        activate DB
        DB-->>R: Dữ liệu Booking và lịch
        deactivate DB

        R->>R: Tính số Booking (Đã xác nhận, Hoàn thành)<br/>và tỷ lệ lấp đầy

        R-->>RC: ReportData
        deactivate R

        RC-->>UI: ReportData
        UI-->>QL: Hiển thị doanh thu và công suất
    end

    deactivate RC
    deactivate UI
```