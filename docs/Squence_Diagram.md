# SD 1: Đặt Tour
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
        Note over BC: Rollback transaction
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

        alt Tạo Booking thành công
            B-->>BC: BookingCreated(bookingId)

            Note over BC,O: Commit transaction

            BC->>N: send(userId, noiDung)
            activate N
            N-->>BC: NotificationResult
            deactivate N

            BC-->>UI: BookingResult(bookingId, totalAmount, deadline)
            UI-->>KH: Hiển thị mã Booking và hạn thanh toán

        else Tạo Booking thất bại
            B-->>BC: BookingCreationFailed
            deactivate B

            Note over BC,O: Rollback transaction<br/>Hoàn tác việc tăng số chỗ đã đặt
            BC-->>UI: BookingCreationFailed
            UI-->>KH: Thông báo không thể tạo Booking
        end
    end

    deactivate BC
    deactivate UI
```
# SD 2: thanh toán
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

    else Booking còn hạn và đang Chờ thanh toán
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

            alt Booking còn hiệu lực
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
                activate P
                Note over BH,P: Kích hoạt UC06 - Hoàn tiền 100%
                P-->>BH: RefundResult
                deactivate P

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
# SD 3: Huỷ Đặt Tour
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

        Note over CC,O: Bắt đầu transaction hủy Booking

        CC->>B: Chuyển trạng thái Đã hủy
        activate B
        B-->>CC: BookingCancelled
        deactivate B

        CC->>O: releaseSeats(departureId, seatCount)
        activate O
        O-->>CC: ReleaseSucceeded
        deactivate O

        Note over CC,O: Commit transaction

        opt Booking đã thanh toán và tiền hoàn > 0
            CC->>P: processRefund(bookingId, amount)
            activate P
            Note over CC,P: PaymentSubsystem kiểm tra giao dịch gốc<br/>và điều kiện hoàn tiền theo UC06
            P-->>CC: RefundResult
            deactivate P
        end

        CC->>N: send(userId, noiDung)
        activate N
        N-->>CC: NotificationResult
        deactivate N

        CC-->>UI: CancellationResult
        UI-->>KH: Hiển thị kết quả hủy và hoàn tiền
    end

    deactivate CC
    deactivate UI
```
# SD 4: Hoàn tiền
```mermaid
sequenceDiagram
    autonumber
    participant CC as CancelBookingController
    participant TC as TourManagementController
    participant BH as BookingDepartureEventHandler
    participant PC as PaymentController
    participant P as IPaymentService
    participant RC as RefundController
    participant T as ThanhToan
    participant PG as PaymentGatewayAdapter
    participant E as EventDispatcher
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

    Note over P,RC: PaymentSubsystem tiếp nhận và xử lý yêu cầu hoàn tiền
    P->>RC: processRefundRequest(bookingId, amount)
    activate RC

    RC->>T: findOriginalPayment(bookingId)
    activate T
    T-->>RC: Giao dịch thanh toán gốc và originalTxnId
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

        RC->>PG: sendRefundRequest(originalTxnId, amount)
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
            E->>N: send(userId, noiDung)
            activate N
            N-->>E: NotificationResult
            deactivate N
            E-->>RC: EventHandled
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
            RC->>PG: getTransactionStatus(originalTxnId)
            activate PG
            PG-->>RC: TransactionStatus
            deactivate PG
            RC-->>P: RefundPending
        end
    end

    deactivate RC
```
# SD 5: Phân công hướng dẫn viên và phương tiện
```mermaid
sequenceDiagram
    autonumber
    actor NV as Nhân viên điều hành
    participant UI as AssignmentPanel
    participant AC as AssignmentController
    participant O as IOperationService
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

    AC->>O: getDeparture(departureId)
    activate O
    O-->>AC: Thông tin lịch và thời gian tour
    deactivate O

    AC->>O: getAvailableGuides(departureId)
    activate O
    O-->>AC: Danh sách Hướng dẫn viên
    deactivate O

    AC->>O: getAvailableVehicles(departureId)
    activate O
    O-->>AC: Danh sách Phương tiện
    deactivate O

    AC-->>UI: Dữ liệu phân công
    deactivate AC
    deactivate UI

    NV->>UI: Chọn HDV và/hoặc phương tiện
    activate UI
    UI->>AC: assign(departureId, guideIds, vehicleId, primaryGuideId)
    activate AC

    AC->>O: getDeparture(departureId)
    activate O
    O-->>AC: Trạng thái lịch khởi hành
    deactivate O

    alt Lịch không ở trạng thái Mở bán hoặc Đã chốt
        AC-->>UI: AssignmentRejected
        UI-->>NV: Thông báo không thể phân công lịch này

    else Lịch đủ điều kiện phân công
        AC->>O: getDepartureDuration(departureId)
        activate O
        O-->>AC: Ngày khởi hành và thời lượng tour
        deactivate O

        Note over AC,O: Khoảng kiểm tra: ngày khởi hành đến<br/>ngày khởi hành + thời lượng tour - 1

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
                UI->>AC: confirmCapacityWarning()
            end

            AC-->>UI: Yêu cầu xác nhận lưu phân công
            UI-->>NV: Hiển thị thông tin phân công

            NV->>UI: Xác nhận lưu
            UI->>AC: confirmAssignment()

            Note over AC,O: Bắt đầu transaction lưu phân công

            opt Có phân công HDV
                AC->>O: assignGuide(departureId, guideIds, primaryGuideId)
                activate O
                O->>PHDV: createAssignments(departureId, guideIds, primaryGuideId)
                activate PHDV
                PHDV-->>O: HDVAssigned
                deactivate PHDV
                O-->>AC: HDVAssigned
                deactivate O
            end

            opt Có phân công phương tiện
                AC->>O: assignVehicle(departureId, vehicleId)
                activate O
                O->>PX: createAssignment(departureId, vehicleId)
                activate PX
                PX-->>O: VehicleAssigned
                deactivate PX
                O-->>AC: VehicleAssigned
                deactivate O
            end

            Note over AC,O: Commit transaction

            AC->>N: send(guideIds, noiDung)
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