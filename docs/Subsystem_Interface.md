# Subsystem and Interface
```mermaid

flowchart TB

    subgraph Backend["Backend Application — Modular Monolith"]

        subgraph Business["Business Layer — Subsystems"]
            direction LR

            OP["OperationSubsystem<br/>--------------------<br/>Tour<br/>LichKhoiHanh<br/>HuongDanVien<br/>PhuongTien<br/>PhanCongHDV / PhanCongXe"]

            BK["BookingSubsystem<br/>--------------------<br/>Booking<br/>DanhGia"]

            PM["PaymentSubsystem<br/>--------------------<br/>ThanhToan"]

            NT["NotificationSubsystem<br/>--------------------<br/>Notification Handling"]
        end

        subgraph Interfaces["Internal Service Interfaces"]
            direction LR
            IO["IOperationService"]
            IB["IBookingService"]
            IP["IPaymentService"]
            IN["INotificationService"]
        end

        subgraph Integration["External Payment Integration — Adapter"]
            PGI["IPaymentGateway"]
            PA["PaymentGatewayAdapter<br/>(Simulation in project scope)"]
        end

        subgraph Events["Event Dispatcher and Business Events"]
            direction TB
            ED["EventDispatcher"]

            subgraph EventList["Published Events"]
                direction LR
                E1["PaymentSucceeded"]
                E2["RefundSucceeded"]
                E3["DepartureCancelled"]
                E4["DepartureCompleted"]
            end
        end

        RPT["ReportController / Read-only Query<br/>UC11"]

        OP -->|Provides| IO
        BK -->|Provides| IB
        PM -->|Provides| IP
        NT -->|Provides| IN

        BK -->|Uses| IO
        BK -->|Uses| IP
        OP -->|Uses| IN
        BK -->|Uses| IN

        PM -->|Uses| PGI
        PA -.->|Implements| PGI

        PM -->|Publishes| ED
        OP -->|Publishes| ED

        ED --> E1
        ED --> E2
        ED --> E3
        ED --> E4

        E1 -->|Consumes| BK
        E1 -->|Consumes| NT
        E2 -->|Consumes| NT
        E3 -->|Consumes| BK
        E4 -->|Consumes| BK
        E4 -->|Consumes| NT

    end

    subgraph External["External System"]
        PG["External Payment Provider<br/>(Integration target)"]
    end

    PA -->|Provider API| PG

    DB[("Shared Relational Database — RDBMS<br/>--------------------<br/>NGUOI_DUNG — Shared Account Data<br/>TOUR / LICH_KHOI_HANH<br/>HUONG_DAN_VIEN / PHUONG_TIEN<br/>PHAN_CONG_HDV / PHAN_CONG_XE<br/>BOOKING / DANH_GIA<br/>THANH_TOAN<br/>Read-only Report Views")]

    OP -->|Repository Access| DB
    BK -->|Repository Access| DB
    PM -->|Repository Access| DB
    RPT -->|Reads Report Views| DB

    style OP fill:#E8F1FF,stroke:#487CED,color:#1A1A1A
    style BK fill:#E8F1FF,stroke:#487CED,color:#1A1A1A
    style PM fill:#E8F1FF,stroke:#487CED,color:#1A1A1A
    style NT fill:#E8F1FF,stroke:#487CED,color:#1A1A1A
    style ED fill:#FFF3D6,stroke:#D99A00,color:#1A1A1A
    style DB fill:#E8F5E9,stroke:#388E3C,color:#1A1A1A
    style PA fill:#F3E5F5,stroke:#8E44AD,color:#1A1A1A
    style RPT fill:#F5F5F5,stroke:#757575,color:#1A1A1A

```