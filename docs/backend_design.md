# Fieldwork Tour Management Backend Design

**Version:** 1.0\
**Scope:** Customer-facing backend/API implementation first\
**Source of truth:** `part_1_2_3.pdf`, `part_4.pdf`, `part_5.pdf`,
`part_6.pdf`\
**Related frontend specification:**
`docs/tour_management_web_design_spec.md`

------------------------------------------------------------------------

## 1. Purpose and implementation boundary

This document translates the system-analysis and system-design report
into a backend implementation plan: relational entities, Pydantic
request/response DTOs, customer-facing endpoints, application services,
transaction boundaries, and integrations.

### 1.1 Delivery scope: customer endpoints first

Implement the customer-facing capabilities first:

-   UC01: Search tours.
-   UC02: View tour details and public departure availability.
-   UC03: Create a booking and temporarily reserve seats.
-   UC04: Initiate and complete payment through the payment gateway.
-   UC05: Customer cancels their own eligible booking.
-   UC10: Customer submits a review for an eligible completed booking.
-   Customer dashboard support: list/view own bookings, notifications,
    and own account profile.

The report's internal actors and capabilities are **not part of this
implementation phase**:

-   Operations staff: tour/departure administration, staff cancellation,
    guide/vehicle assignments.
-   Tour guides: journey status updates.
-   Managers: revenue and occupancy reports.

Do not expose owner/admin/guide/manager endpoints in this phase. Keep
module boundaries and interfaces ready for later implementation.

### 1.2 Important distinction between report scope and dashboard UI

The report explicitly models UC01--UC11 and 10 core database entities.
The Customer Dashboard UI additionally contains Notifications and
Account screens. Account data can be served from `NGUOI_DUNG`. The
report describes `NotificationSubsystem` as a shared subsystem that does
not own core business data and does not define a `NOTIFICATION`
entity/data store.

Therefore: - Implement Account read/update only for fields already
represented by `NGUOI_DUNG` and allowed by the existing authentication
contract. - Before implementing persistent notification list/read
endpoints, inspect the current repository for an existing notification
store/service. If none exists, document that persistent notifications
require a schema/API extension; do not silently add a `NOTIFICATION`
table and claim it came from the ERD. - A notification sender/interface
can still be defined for domain events and outbound notifications.

### 1.3 Authentication precondition

Authentication is a system precondition, not a new business use case in
the report. UC01 and UC02 are public. Customer operations from UC03
onward require an authenticated user.

Preserve the existing provider-agnostic authentication architecture: -
`AuthService.verify_token(...) -> AuthenticatedUser`. -
`AuthenticatedUser` is the verified principal, not a database ORM row. -
Resolve the principal to the local `NGUOI_DUNG` customer record in the
application/service boundary. - Require role `Khách hàng` for
customer-only operations. - Never accept `ma_nd` / owner identity from
request bodies or query parameters. - Enforce resource ownership on
every booking, payment, cancellation, review, and profile operation.

If the existing project already has `get_current_user`,
`UserSyncService`, repository abstractions, or a repository factory,
extend and reuse them. Do not replace them with provider-specific auth
logic.

------------------------------------------------------------------------

## 2. Source-derived system architecture

Part 6 specifies Client--Server, Layered Architecture, and a Modular
Monolith at the business layer. The system has four business subsystems:

1.  `OperationSubsystem`: owns Tour, Departure, Guide, Vehicle, and
    assignment data.
2.  `BookingSubsystem`: owns Booking and Review data; coordinates seat
    reservation/release through `IOperationService`.
3.  `PaymentSubsystem`: owns Payment/Refund transactions; integrates
    with an external gateway through `IPaymentGateway` and an Adapter.
4.  `NotificationSubsystem`: shared subsystem; receives direct requests
    and business events. It does not own core business entities in the
    report.

### 2.1 Backend layers

  -----------------------------------------------------------------------
  Layer                               Responsibility
  ----------------------------------- -----------------------------------
  API / Presentation                  FastAPI routers, dependency
                                      injection, authentication, request
                                      parsing, HTTP response mapping

  Application                         Use-case orchestration,
                                      authorization, transaction
                                      boundaries, DTO mapping, calls
                                      between subsystem interfaces

  Domain                              Entities/value objects, state
                                      transitions, BR01--BR10, invariants
                                      and business policies

  Infrastructure / Data Access        ORM mappings, repositories, SQL
                                      transactions, gateway adapter,
                                      background worker, event dispatcher
  -----------------------------------------------------------------------

Keep the HTTP layer thin. Controllers/routers must not contain business
calculations or direct SQL.

### 2.2 Subsystem ownership and dependencies

-   `BookingSubsystem` calls `IOperationService` to read a departure and
    reserve/release seats.
-   `BookingSubsystem` calls `IPaymentService` when a cancellation
    requires a refund.
-   `PaymentSubsystem` must not call BookingSubsystem directly to mutate
    a booking. It emits a payment result event; BookingSubsystem handles
    the event and changes booking state.
-   `OperationSubsystem` communicates booking/departure consequences
    through events (for example, departure cancellation); it must not
    reach into Booking repositories.
-   `NotificationSubsystem` consumes business events and sends
    notifications.
-   Transaction boundaries belong to the Application Layer. Repositories
    execute data operations inside a transaction supplied by the
    application; repositories must not independently own business
    transactions.

### 2.3 Suggested project structure

Adapt to the actual repository. Do not duplicate existing folders or
replace the current template unnecessarily.

``` text
backend/
└── app/
    ├── api/
    │   ├── deps.py
    │   └── endpoint/
    │       └── v1/
    │           ├── tours.py
    │           ├── bookings.py
    │           ├── payments.py
    │           ├── reviews.py
    │           ├── users.py
    │           ├── notifications.py   # only if backed by an existing store/service
    │           └── webhooks.py
    ├── core/
    │   ├── config.py
    │   ├── exceptions.py
    │   └── security.py
    ├── models/                         # ORM/database models, not API DTOs
    │   ├── tour.py
    │   ├── departure.py
    │   ├── user.py
    │   ├── booking.py
    │   ├── payment.py
    │   ├── guide.py
    │   ├── vehicle.py
    │   ├── assignment.py
    │   └── review.py
    ├── schemas/                        # Pydantic request/response DTOs
    │   ├── common.py
    │   ├── tour.py
    │   ├── departure.py
    │   ├── booking.py
    │   ├── payment.py
    │   ├── review.py
    │   ├── user.py
    │   └── notification.py             # only if supported
    ├── services/
    │   ├── tour_service.py
    │   ├── booking_service.py
    │   ├── payment_service.py
    │   ├── cancellation_service.py
    │   ├── review_service.py
    │   ├── user_service.py
    │   └── notification_service.py
    ├── subsystems/
    │   ├── interfaces.py               # IOperationService, IBookingService, ...
    │   ├── operation/
    │   ├── booking/
    │   ├── payment/
    │   └── notification/
    ├── repositories/
    │   ├── base.py
    │   ├── factory.py
    │   └── sql/
    ├── integrations/
    │   └── payments/
    │       ├── base.py                 # IPaymentGateway
    │       ├── adapter.py
    │       └── providers/
    ├── events/
    │   ├── dispatcher.py
    │   └── contracts.py
    ├── workers/
    │   └── booking_expiry.py
    └── app.py
```

Names are a suggested organization, not a mandate to recreate an
existing architecture. Keep the project's established naming and import
conventions.

------------------------------------------------------------------------

## 3. Data model: 10 ERD entities / DFD data stores

The report defines exactly 10 core entities, matching DFD stores
D1--D10. Keep the relational schema normalized and preserve the
specified keys and constraints.

### 3.1 Entity definitions

  ------------------------------------------------------------------------
  DFD store               Entity                  Attributes from
                                                  relational schema
  ----------------------- ----------------------- ------------------------
  D1                      `TOUR`                  `ma_tour` PK,
                                                  `ten_tour`, `mo_ta`
                                                  nullable, `diem_den`,
                                                  `so_ngay`,
                                                  `gia_nguoi_lon`,
                                                  `trang_thai`

  D2                      `LICH_KHOI_HANH`        `ma_lkh` PK, `ma_tour`
                                                  FK, `ngay_khoi_hanh`,
                                                  `so_cho_toi_da`,
                                                  `so_cho_da_dat`,
                                                  `so_khach_toi_thieu`,
                                                  `trang_thai`

  D3                      `NGUOI_DUNG`            `ma_nd` PK,
                                                  `ten_dang_nhap` unique,
                                                  `mat_khau_hash`,
                                                  `vai_tro`, `ho_ten`,
                                                  `email` unique,
                                                  `so_dien_thoai`,
                                                  `dia_chi` nullable

  D4                      `BOOKING`               `ma_booking` PK, `ma_nd`
                                                  FK, `ma_lkh` FK,
                                                  `thoi_diem_dat`,
                                                  `so_luong_nguoi_lon`,
                                                  `so_luong_tre_em`,
                                                  `tong_tien`,
                                                  `trang_thai`

  D5                      `THANH_TOAN`            `ma_tt` PK, `ma_booking`
                                                  FK,
                                                  `thoi_diem_giao_dich`,
                                                  `so_tien`,
                                                  `phuong_thuc`,
                                                  `loai_giao_dich`,
                                                  `ma_giao_dich_ctt`
                                                  unique when present,
                                                  `trang_thai`

  D6                      `HUONG_DAN_VIEN`        `ma_hdv` PK, `ma_nd`
                                                  FK + unique,
                                                  `so_the_hdv` unique,
                                                  `ngon_ngu_chinh`,
                                                  `trang_thai`

  D7                      `PHUONG_TIEN`           `ma_pt` PK, `bien_so`
                                                  unique,
                                                  `loai_phuong_tien`,
                                                  `so_cho`, `trang_thai`

  D8                      `PHAN_CONG_HDV`         composite PK (`ma_lkh`,
                                                  `ma_hdv`), `vai_tro_hdv`

  D9                      `PHAN_CONG_XE`          composite PK (`ma_lkh`,
                                                  `ma_pt`), `ghi_chu`
                                                  nullable

  D10                     `DANH_GIA`              `ma_dg` PK, `ma_booking`
                                                  FK + unique, `so_sao`,
                                                  `noi_dung` nullable,
                                                  `ngay_danh_gia`
  ------------------------------------------------------------------------

Use the exact existing migrations/schema as the final authority for
physical column types and names. The report specifies integer
identity/serial for `ma_tour`; preserve other existing PK types rather
than guessing.

### 3.2 Relationships

-   `TOUR` 1 --- N `LICH_KHOI_HANH`.
-   `NGUOI_DUNG` 1 --- N `BOOKING` (only role `Khách hàng`).
-   `LICH_KHOI_HANH` 1 --- N `BOOKING`.
-   `BOOKING` 1 --- N `THANH_TOAN`.
-   `NGUOI_DUNG` 1 --- 0..1 `HUONG_DAN_VIEN` (only role `HDV`).
-   `LICH_KHOI_HANH` N --- N `HUONG_DAN_VIEN` through `PHAN_CONG_HDV`.
-   `LICH_KHOI_HANH` N --- N `PHUONG_TIEN` through `PHAN_CONG_XE`.
-   `BOOKING` 1 --- 0..1 `DANH_GIA`.

### 3.3 Database constraints

Implement or preserve: - PK, FK, NOT NULL, UNIQUE, CHECK constraints
from the relational schema. - `UNIQUE(ma_tour, ngay_khoi_hanh)` on
departure. - `so_cho_da_dat BETWEEN 0 AND so_cho_toi_da`. -
`so_khach_toi_thieu BETWEEN 1 AND so_cho_toi_da`. -
`so_luong_nguoi_lon >= 1`, `so_luong_tre_em >= 0`, `tong_tien > 0`. -
Payment `so_tien > 0`, allowed payment methods and transaction
types/statuses. - Successful payment requires `ma_giao_dich_ctt`. - One
review per booking (`UNIQUE(ma_booking)`), with
`so_sao BETWEEN 1 AND 5`. - `ma_nd` on BOOKING must reference a user
with role `Khách hàng`. - `HUONG_DAN_VIEN.ma_nd` must reference a user
with role `HDV`. - Do not use cascading deletes for historical business
records. The report specifies restrictive/no-action FK behavior;
assignment removal is explicit deletion from assignment rows.

### 3.4 Derived values deliberately not stored

The ERD intentionally omits: - `ngay_ket_thuc` =
`ngay_khoi_hanh + so_ngay - 1`. - `han_giu_cho` =
`thoi_diem_dat + 15 minutes`. - `gia_tre_em`. - `so_cho_con_lai`.

Compute these in domain/service logic or DTO mapping. Two values are
intentionally persisted: - `LICH_KHOI_HANH.so_cho_da_dat` for seat
availability/performance and concurrency control. - `BOOKING.tong_tien`
as the final price snapshot at booking time.

Do not add contact-name/email/phone columns to `BOOKING`; customer
contact details are referenced through `BOOKING.ma_nd -> NGUOI_DUNG`.

### 3.5 Relational database requirement

The ERD relies on relational constraints, transactions, row locking,
composite keys, filtered unique indexes, and referential integrity. Use
the existing SQL relational backend for this project. Do not implement
the core schema in MongoDB or weaken the data model to fit a document
database.

If the repository has a multi-backend repository factory, preserve it as
a reusable template feature, but configure this tour-management
deployment to use the relational SQL backend.

------------------------------------------------------------------------

## 4. Business rules: implement in backend, never trust frontend

Use the report's BR01--BR10 as domain rules. Customer endpoint
implementation must enforce the relevant rules.

  -----------------------------------------------------------------------
  Rule                                Required behavior
  ----------------------------------- -----------------------------------
  BR01                                New booking is `Chờ thanh toán`;
                                      hold expires 15 minutes after
                                      `thoi_diem_dat`; expiry cancels
                                      booking and releases seats. A late
                                      successful payment after expiry
                                      triggers a 100% refund; it must not
                                      reactivate the booking.

  BR02                                Never reserve more than remaining
                                      seats. Adults and children each
                                      consume one seat.

  BR03                                Customer cancellation: whole days
                                      before departure \>= 7 → 100%
                                      refund; 3--6 → 50%; \< 3 → 0%.
                                      Cannot cancel once departure is
                                      `Đang khởi hành`.

  BR04                                Guide/vehicle assignments cannot
                                      overlap date ranges, except
                                      cancelled departures.
                                      Owner/operations phase; preserve
                                      domain contract for later.

  BR05                                Three days before departure, if
                                      minimum passenger count is not met,
                                      Operations is notified to cancel
                                      the departure; related bookings are
                                      cancelled and paid bookings
                                      refunded 100%. Owner/operations
                                      phase; preserve event contract.

  BR06                                Child price = 70% of adult price,
                                      rounded to the nearest thousand
                                      VND.

  BR07                                Only the customer who owns a
                                      `Hoàn thành` booking may submit one
                                      review for it; one review maximum
                                      per booking; review cannot be
                                      edited after submission according
                                      to the report.

  BR08                                Guide may update journey status
                                      only for a departure assigned to
                                      that guide. Guide phase.

  BR09                                Enforce allowed state transitions
                                      for departure, booking, and
                                      payment.

  BR10                                Refund must return through the
                                      original payment gateway using the
                                      original `ma_giao_dich_ctt`.
  -----------------------------------------------------------------------

### 4.1 State values and transitions

Departure: `Mở bán -> Đã chốt -> Đang khởi hành -> Hoàn thành`

A departure may transition to `Đã hủy` through the defined cancellation
process. `Mở bán` and `Đã chốt` departures are publicly bookable if
seats remain.

Booking: - `Chờ thanh toán -> Đã xác nhận -> Hoàn thành` -
`Chờ thanh toán -> Đã hủy` - `Đã xác nhận -> Đã hủy`

Payment: - `Chờ xử lý -> Thành công` - `Chờ xử lý -> Thất bại`

Keep booking status, payment status, and refund status separate. A
refund is a `THANH_TOAN` row with `loai_giao_dich = "Hoàn tiền"`; do not
invent a separate refund table unless an existing implementation already
has one.

------------------------------------------------------------------------

## 5. Pydantic DTO design

### 5.1 DTO principles

Use Pydantic v2. Keep API DTOs in `schemas/`, ORM/database models in
`models/`, and domain logic in services/domain modules.

-   Do not use ORM models as request/response types.
-   Do not expose `mat_khau_hash`.
-   Do not accept `ma_nd` from customer request bodies.
-   Do not accept client-supplied `tong_tien`, child price, available
    seats, booking status, payment status, or refund amount as
    authoritative values.
-   Use `Decimal` for money; never float.
-   Use timezone-aware `datetime`.
-   Use `ConfigDict(from_attributes=True)` for ORM-to-response mapping
    where suitable.
-   Separate Create/Update/Read DTOs.
-   Use strict validation and forbid unexpected request fields where
    compatible with the existing API conventions.
-   Return stable response DTOs rather than raw ORM rows.

### 5.2 Shared DTOs

``` python
class PageMeta(BaseModel):
    page: int
    page_size: int
    total_items: int
    total_pages: int

class PaginatedResponse[T](BaseModel):
    items: list[T]
    meta: PageMeta

class ErrorResponse(BaseModel):
    code: str
    message: str
    details: dict[str, object] | list[object] | None = None
    request_id: str | None = None
```

Adapt generic syntax to the Python version already used by the
repository.

### 5.3 Tour and departure DTOs

`TourSummaryResponse` - `ma_tour` - `ten_tour` - `mo_ta` (optional) -
`diem_den` - `so_ngay` - `gia_nguoi_lon` - optional computed
`gia_tre_em` - optional cover/gallery fields only if an existing media
model/storage contract exists.

`DepartureAvailabilityResponse` - `ma_lkh` - `ngay_khoi_hanh` -
`so_cho_toi_da` - `so_cho_da_dat` - computed `so_cho_con_lai` -
`so_khach_toi_thieu` - `trang_thai` - computed `ngay_ket_thuc` if needed
by the UI.

`TourDetailResponse` - all public tour summary fields - list of bookable
departure availability DTOs - review summary/list only if supported by
existing review queries.

Public tour responses must not expose internal guide, vehicle, user,
assignment, or payment information.

### 5.4 Booking DTOs

`BookingCreateRequest` - `ma_lkh: int` - `so_luong_nguoi_lon: int`
(\>= 1) - `so_luong_tre_em: int` (\>= 0)

Do not include `ma_nd`, `tong_tien`, status, contact fields, seat count,
or hold expiry. The authenticated customer is resolved server-side;
contact details come from `NGUOI_DUNG`.

`BookingCreateResponse` - booking summary - selected departure summary -
adult/child quantities - server-calculated unit prices and total -
`thoi_diem_dat` - computed `han_giu_cho` - remaining hold seconds or
expiry timestamp - booking status

`BookingResponse` - `ma_booking` - `thoi_diem_dat` - `han_giu_cho`
(computed) - passenger quantities - `tong_tien` (persisted snapshot) -
`trang_thai` - nested tour/departure summary - derived payment/refund
summary if relevant.

`MyBookingsResponse` is a paginated list of `BookingResponse` or a
dedicated compact DTO.

`CancellationQuoteResponse` - booking ID - booking status - departure
date - whole days remaining - refund percentage - amount paid -
estimated refund amount - eligibility/reason - quote timestamp

The server calculates the quote. The client never submits its own refund
percentage or amount.

`BookingCancelRequest` - optional `reason` only if accepted by the
product contract; the current ERD has no cancellation-reason column, so
do not persist it without a documented schema change.

`BookingCancelResponse` - updated booking status - released seat count -
refund amount - refund transaction status or pending state when a refund
is initiated.

### 5.5 Payment DTOs

`PaymentCreateRequest` - `phuong_thuc` from the exact supported
payment-method enum.

Do not accept `so_tien`, `ma_giao_dich_ctt`, payment status, or
arbitrary callback data from the customer.

`PaymentCreateResponse` - `ma_tt` - `ma_booking` - `so_tien` -
`phuong_thuc` - `loai_giao_dich` - `trang_thai` - `checkout_url` only if
the configured gateway returns one - provider/reference data safe to
expose to the customer.

`PaymentStatusResponse` - payment transaction ID - booking ID - amount -
method - transaction type - status - transaction timestamp.

Gateway callback/webhook DTOs are provider-specific internal schemas.
Verify signatures and amount/booking identity before updating data.
Never expose webhook DTOs as customer API contracts.

### 5.6 Review DTOs

`ReviewCreateRequest` - `so_sao: int` (1--5) - `noi_dung: str | None`

The booking ID belongs in the route. Derive customer identity from
authentication.

`ReviewResponse` - review ID - booking ID - rating - content - review
timestamp.

### 5.7 User/profile DTOs

`UserProfileResponse` - `ho_ten` - `email` - `so_dien_thoai` -
`dia_chi` - safe account metadata only if already supported.

`UserProfileUpdateRequest` - only editable fields already supported by
the existing account/auth design. - Never permit customer role changes,
account ID changes, username changes, password hash changes, or
privileged fields.

The verified principal is not the `NGUOI_DUNG` row. Resolve it through
the existing user-sync/identity mapping.

### 5.8 Notification DTOs

Only create persistent `NotificationResponse`,
`NotificationListResponse`, and mark-read request DTOs if the repository
already has a notification persistence model or an approved schema
extension. The report defines NotificationSubsystem as shared and does
not list a notification entity in the 10-table ERD.

------------------------------------------------------------------------

## 6. Customer API contract

Use a consistent version prefix such as `/api/v1`. Match the project's
existing prefix if one is already established.

### 6.1 Public endpoints --- UC01 and UC02

  -------------------------------------------------------------------------------------------------
  Method            Endpoint                        Purpose                       Auth
  ----------------- ------------------------------- ----------------------------- -----------------
  GET               `/tours`                        Search/filter/sort/paginate   Public
                                                    public tours                  

  GET               `/tours/{tour_id}`              Tour detail with bookable     Public
                                                    departures                    

  GET               `/tours/{tour_id}/departures`   Public departure availability Public

  GET               `/tours/{tour_id}/reviews`      Public reviews, if required   Public
                                                    by product/UI                 
  -------------------------------------------------------------------------------------------------

Search query DTO should support only real report/product filters, such
as destination, departure date range, price range, sort, page, and page
size. Filter to tours `Đang mở` with departures `Mở bán` or `Đã chốt`;
only show departures with remaining seats where the UI promises
bookability.

### 6.2 Authenticated customer endpoints --- UC03, UC05, UC10

  ---------------------------------------------------------------------------------------------
  Method                  Endpoint                                      Purpose
  ----------------------- --------------------------------------------- -----------------------
  POST                    `/bookings`                                   Create booking and
                                                                        reserve seats for 15
                                                                        minutes

  GET                     `/bookings/me`                                List current customer's
                                                                        bookings

  GET                     `/bookings/{booking_id}`                      Read a booking owned by
                                                                        current customer

  GET                     `/bookings/{booking_id}/cancellation-quote`   Calculate
                                                                        cancellation/refund
                                                                        preview

  POST                    `/bookings/{booking_id}/cancel`               Cancel own eligible
                                                                        booking

  POST                    `/bookings/{booking_id}/reviews`              Submit one review for
                                                                        own completed booking
  ---------------------------------------------------------------------------------------------

Every booking endpoint must enforce ownership. A booking belonging to
another customer must not be exposed; follow the project's established
404-vs-403 resource-hiding policy consistently.

### 6.3 Payment endpoints --- UC04

  -----------------------------------------------------------------------------------
  Method                  Endpoint                            Purpose
  ----------------------- ----------------------------------- -----------------------
  POST                    `/bookings/{booking_id}/payments`   Initiate payment for
                                                              own eligible booking

  GET                     `/bookings/{booking_id}/payments`   List/read payment
                                                              transactions for own
                                                              booking

  GET                     `/payments/{payment_id}`            Read own payment
                                                              status, if useful to
                                                              the UI

  POST                    `/webhooks/payments/{provider}`     Receive provider
                                                              callback; provider
                                                              signature
                                                              authentication, not
                                                              customer bearer auth
  -----------------------------------------------------------------------------------

Payment initiation must verify: - Booking exists and belongs to the
authenticated customer. - Booking status is `Chờ thanh toán`. - Hold has
not expired. - Requested method is supported. - Amount is read from
persisted `BOOKING.tong_tien`, not from request input.

The gateway callback must verify signature, booking reference, expected
amount, provider transaction ID, and provider status. Duplicate
callbacks must be idempotent. On successful payment within the hold
period, mark payment successful and transition booking to `Đã xác nhận`
through the payment-success event. If payment arrives after the hold
expired and booking was cancelled, initiate a 100% refund according to
BR01; do not reopen the booking.

### 6.4 Account endpoints

  Method   Endpoint      Purpose
  -------- ------------- ---------------------------------
  GET      `/users/me`   Read current customer's profile
  PATCH    `/users/me`   Update permitted profile fields

Do not implement signup/login/password reset as part of the tour use
cases unless those capabilities already exist in the shared
authentication subsystem. Account provisioning is outside the report's
10 use cases.

### 6.5 Notifications endpoints --- conditional

Potential routes, only if persistence exists: -
`GET /notifications/me` -
`PATCH /notifications/{notification_id}/read` -
`POST /notifications/me/read-all`

The report does not define notification storage. If no notification
model exists, do not add these routes as fake endpoints. Record the gap
and ask for an approved schema extension before persistent in-app
notifications are implemented.

------------------------------------------------------------------------

## 7. Sequence-derived application workflows

### 7.1 UC03 / SD01 --- Create booking

1.  Customer submits departure ID and adult/child counts.
2.  API authenticates the customer and resolves the local customer
    record.
3.  Booking application service obtains departure and tour information
    through `IOperationService`.
4.  Validate tour is `Đang mở`; departure is `Mở bán` or `Đã chốt`.
5.  Validate adult \>= 1, child \>= 0.
6.  Calculate child price as 70% of adult price, rounded to nearest
    1,000 VND (BR06).
7.  Calculate total on the server.
8.  Start one application-managed database transaction.
9.  Lock the departure row (`SELECT ... FOR UPDATE` or equivalent
    supported by the database).
10. Re-check remaining seats under the lock (BR02).
11. Insert booking with `Chờ thanh toán` and immutable total snapshot.
12. Increment `so_cho_da_dat` by adults + children in the same
    transaction.
13. Commit and return booking ID plus 15-minute expiry.
14. Send notification after successful commit; notification failure must
    not roll back a valid booking.

If any booking/seat write fails, rollback both. Do not allow overbooking
under concurrent requests.

### 7.2 BR01 background expiry

A background worker periodically finds bookings where: - status is
`Chờ thanh toán` - `thoi_diem_dat + 15 minutes <= now`

For each booking, use a transaction and row locks to: - Re-check status
and expiry. - Change booking to `Đã hủy`. - Release exactly adults +
children seats through `IOperationService`. - Commit. - Emit
cancellation/expiry event and notify customer.

The worker must be safe when run more than once. A booking must not
release seats twice.

### 7.3 UC04 / SD02 --- Payment

1.  Customer requests payment for own booking.
2.  Payment service loads booking through `IBookingService`.
3.  Verify booking is `Chờ thanh toán` and still within the hold window.
4.  Create a `THANH_TOAN` row with `loai_giao_dich = Thanh toán`, exact
    persisted booking amount, selected supported method, and status
    `Chờ xử lý`.
5.  Payment adapter sends the payment request to the configured gateway.
6.  Gateway processes payment and sends a signed callback.
7.  Verify callback signature, booking reference, amount, and gateway
    transaction identity.
8.  Update transaction to `Thành công` or `Thất bại`.
9.  On success within the hold window, emit `PaymentSucceeded`;
    BookingSubsystem transitions booking to `Đã xác nhận`.
10. Notify customer.

If payment succeeds after booking expiry/cancellation, trigger full
refund (BR01). A failed payment does not automatically cancel a
still-valid booking; it remains `Chờ thanh toán` until expiry or another
valid transition.

### 7.4 UC05 / SD03 --- Customer cancellation

1.  Customer requests cancellation of own booking.
2.  Verify booking status is `Chờ thanh toán` or `Đã xác nhận`.
3.  Verify departure has not reached `Đang khởi hành`.
4.  Calculate whole days before departure and refund percentage using
    BR03.
5.  Return a cancellation quote before confirmation.
6.  On confirmed cancellation, in one transaction:
    -   lock booking and departure rows,
    -   re-check ownership/status/date,
    -   transition booking to `Đã hủy`,
    -   release seats exactly once.
7.  If already paid and refund amount \> 0, invoke `IPaymentService` to
    start refund.
8.  Refund is sent to the original gateway/transaction according to
    BR10.
9.  Notify customer after state changes.

For \< 3 days, cancellation is still allowed but refund is 0. For an
unpaid booking, no refund transaction is created.

### 7.5 UC06 / SD04 --- Refund integration

Customer cancellation can initiate refund. Departure cancellation by
Operations and late payment after expiry can also initiate refund, but
those triggers belong to future/internal workflows.

Refund service must: - Find the original successful payment for the
booking. - Require original gateway transaction ID. - Ensure cumulative
refunds do not exceed the amount paid. - Prevent duplicate refund. -
Create a `THANH_TOAN` row with `loai_giao_dich = Hoàn tiền`, initial
status `Chờ xử lý`. - Send refund request using the original transaction
reference. - Store the provider refund transaction ID and final
status. - Keep `Chờ xử lý` if provider response is pending/unknown;
reconcile by querying provider. - Mark `Thất bại` if gateway rejects. -
Emit refund event and notify on result.

### 7.6 UC10 --- Review

-   Booking must belong to the current customer.
-   Booking status must be `Hoàn thành`.
-   One review maximum per booking.
-   Rating must be 1--5.
-   `noi_dung` is optional.
-   Persist once; the report says reviews cannot be edited after
    submission.
-   Enforce with both service validation and unique database constraint.

------------------------------------------------------------------------

## 8. Payment adapter and external gateway boundary

Use an adapter interface so the domain/application layer is not coupled
to VNPay, MoMo, or another provider.

Suggested interface (adapt method names to current code):

``` python
class IPaymentGateway(Protocol):
    async def create_payment(...): ...
    async def verify_callback(...): ...
    async def refund(original_transaction_id: str, amount: Decimal, ...): ...
    async def get_transaction_status(...): ...
```

Provider-specific signing, payload mapping, redirect URLs, and callback
parsing belong inside the adapter/provider implementation.

Never store card number, CVV, or raw sensitive payment credentials. The
report explicitly forbids storing card data.

Use only payment methods configured and supported by the selected
provider. The database enum list in the report includes `VNPay`, `MoMo`,
`Thẻ nội địa`, `Thẻ quốc tế`, and `Chuyển khoản`; do not claim all are
operational unless adapters exist.

------------------------------------------------------------------------

## 9. Events and future owner/admin phase

Define internal event contracts now where needed, but do not expose
owner/admin HTTP routes in this phase.

Relevant event names from the system design include: -
`PaymentSucceeded` - `RefundSucceeded` - `DepartureCancelled` -
`DepartureCompleted`

Also define a payment-failed event if needed by the implemented
workflow, without changing the report's state model.

Future owner/admin work will add: - UC07 tour/departure management and
minimum passenger handling. - UC08 guide/vehicle assignment and BR04
conflict checks. - UC09 journey status updates and BR08 authorization. -
UC11 management reports.

Keep those future use cases behind subsystem interfaces. Do not
implement their HTTP endpoints now.

------------------------------------------------------------------------

## 10. Error handling and HTTP semantics

Use a consistent error envelope matching existing project conventions.

Suggested domain/application error codes: - `TOUR_NOT_FOUND` -
`DEPARTURE_NOT_FOUND` - `DEPARTURE_NOT_BOOKABLE` -
`INSUFFICIENT_SEATS` - `BOOKING_NOT_FOUND` - `BOOKING_NOT_OWNED` -
`BOOKING_HOLD_EXPIRED` - `BOOKING_NOT_CANCELLABLE` -
`PAYMENT_METHOD_UNAVAILABLE` - `PAYMENT_ALREADY_PROCESSED` -
`PAYMENT_CALLBACK_INVALID` - `REFUND_NOT_AVAILABLE` -
`REVIEW_NOT_ELIGIBLE` - `REVIEW_ALREADY_EXISTS` -
`CUSTOMER_PROFILE_NOT_FOUND`

Use appropriate HTTP status codes (400/401/403/404/409/422/502/503)
consistently. Do not leak SQL, provider secrets, stack traces, or
another customer's data.

------------------------------------------------------------------------

## 11. Testing requirements

### 11.1 DTO tests

-   Required/optional fields.
-   Numeric boundaries.
-   Invalid rating and passenger quantities.
-   Decimal serialization.
-   Timezone-aware datetime.
-   Rejection of client-supplied privileged/derived fields.

### 11.2 Public tour tests

-   Only `Đang mở` tours.
-   Only bookable departure states `Mở bán` and `Đã chốt`.
-   Search, sort, filters, pagination.
-   Available seat calculation.

### 11.3 Booking tests

-   Correct child-price rounding.
-   Correct total calculation.
-   Adults and children both consume seats.
-   Insufficient seats.
-   Concurrent booking race: no overbooking.
-   Atomic rollback if booking creation or seat update fails.
-   15-minute hold expiry and exactly-once seat release.

### 11.4 Payment/refund tests

-   Valid and invalid callback signatures.
-   Amount/booking mismatch.
-   Duplicate callback.
-   Success before expiry.
-   Success after expiry triggers 100% refund.
-   Failed payment leaves valid booking pending.
-   Refund uses original gateway transaction ID.
-   Duplicate refund prevented.
-   Refund amount never exceeds amount paid.
-   Pending provider response remains `Chờ xử lý`.

### 11.5 Authorization tests

-   Anonymous can access public tour endpoints.
-   Anonymous cannot create/read/cancel/pay/review bookings or access
    profile.
-   Customer A cannot read/cancel/pay/review Customer B's booking.
-   Customer cannot set another user's ID or privileged role.
-   Customer cannot access owner/admin/guide routes.

### 11.6 Review tests

-   Only own completed booking.
-   Rating 1--5.
-   One review per booking.
-   No edit after submission.

------------------------------------------------------------------------

## 12. Non-functional requirements from the report

-   NFR01 Performance: 95% of search requests under 2 seconds at 200
    concurrent users; other core requests under 3 seconds.
-   NFR02 Security: one-way password hashing (bcrypt/Argon2); do not
    store card number or CVV; enforce authentication and resource
    authorization.
-   NFR03 Availability: system availability target is specified in the
    source report; inspect the exact NFR table before choosing
    deployment values.
-   NFR04 Reliability: zero overbooking; use transactions, row-level
    locking, constraints, and concurrency tests.
-   NFR05 Usability: first-time customer can complete booking in under 3
    minutes; backend should return clear, actionable validation errors.
-   NFR06 Maintainability: layered architecture, modular monolith,
    interfaces, adapters, and isolated subsystem responsibilities.

------------------------------------------------------------------------

## 13. Implementation order

1.  Audit the current backend template, authentication, config,
    repositories, database, migrations, and API conventions.
2.  Map the 10 ERD entities to existing ORM/database models; identify
    missing tables/columns.
3.  Implement Pydantic DTOs and enum/value types.
4.  Implement public Tour/Departure read APIs (UC01--UC02).
5.  Implement customer identity resolution and ownership dependency.
6.  Implement booking creation with transactional seat reservation (UC03
    / BR01, BR02, BR06).
7.  Implement booking list/detail and cancellation quote/cancel (UC05 /
    BR03).
8.  Implement payment initiation, adapter boundary, callback
    verification, and status (UC04).
9.  Implement refunds for customer cancellation and late payment (UC06 /
    BR01, BR03, BR10).
10. Implement review creation (UC10 / BR07).
11. Implement account profile endpoints using existing user identity
    model.
12. Inspect notification persistence. Implement notification read
    endpoints only if supported by existing schema; otherwise document
    the extension.
13. Add background hold-expiry worker.
14. Add tests and API documentation.
15. Verify all owner/admin/guide endpoints remain unimplemented.

------------------------------------------------------------------------

## 14. Source traceability and known modeling caveats

This design is based on the uploaded report parts: - `part_1_2_3.pdf`:
scope, actors, functional/non-functional requirements, BR01--BR10. -
`part_4.pdf`: BFD, DFD Context/Level 0/Level 1, D1--D10 data stores,
ERD, relational schema and constraints. - `part_5.pdf`: Use Case model,
actors, UC01--UC11 specifications, activity diagrams and analysis
classes. - `part_6.pdf`: layered/modular-monolith architecture,
SD01--SD04 and SD06 sequence diagrams, class design, subsystem
interfaces, Adapter and Observer/event design.

Important source distinctions: 1. The report's detailed Chapter 1--6 set
is aligned around 11 use cases (UC01--UC11). Use that numbering, not the
older 10-use-case mapping in the separate `Baseline.pdf`, if both files
exist in the repository. 2. The uploaded ERD has 10 core entities and no
Notification entity. Persistent notifications need an explicit extension
or an existing implementation. 3. The ERD does not include cancellation
reason, media/gallery, tour itinerary stop coordinates, or map route
geometry. Do not invent these as ERD fields. Add them only if existing
project models or an approved change request supports them. 4. The
system design describes an external payment gateway and adapter, but a
specific provider and its production credentials/configuration are not
established by the diagrams alone. 5. Customer registration/account
provisioning is outside the 11 use cases and is assumed to be
preconfigured or handled by the existing authentication subsystem.
