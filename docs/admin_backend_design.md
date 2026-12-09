# Admin and Operations Backend Design

## 1. Scope and Design Principles

This document describes the backend design for the administration and
operations functions of the Tour Management System, based on Parts 1--6
of the system design report.

The design follows the system's existing **Modular Monolith**
architecture. The administration interface does not introduce a separate
Admin subsystem or a new `Admin` / `Super Admin` role. Instead, access
is determined by the existing roles:

-   **Operations** (`Điều hành`)
-   **Tour Guide** (`Hướng dẫn viên`)
-   **Management** (`Quản lý`)

Most administration and operational functions belong to the
`OperationSubsystem`. Booking cancellation must coordinate with the
`BookingSubsystem` and, when applicable, the `PaymentSubsystem`.
Management reports belong to the management role, while journey status
updates are performed by assigned tour guides.

The backend should preserve the existing business rules and subsystem
boundaries. The endpoint names and service names below are
implementation proposals; they are not additional use cases or
requirements from the report.

## 2. Functional Scope by Role

### 2.1 Operations

Operations users are responsible for:

-   Managing tours and departure schedules (UC07).
-   Assigning tour guides and vehicles to departures (UC08).
-   Searching for booking records and processing customer-requested
    booking cancellations (UC05).

Operations users should not receive unrestricted CRUD access to
bookings. Booking management in UC05 is limited to searching for a
booking and cancelling it under the specified business rules.

### 2.2 Tour Guides

Tour guides can:

-   View the departures assigned to them.
-   Update the journey status of their assigned departures (UC09).

A tour guide must not be able to view or update journeys assigned to
another guide.

### 2.3 Management

Management users can access the management reports defined in UC11:

-   Net revenue.
-   Departure occupancy / capacity fill rate.
-   Booking summary information.

The backend must enforce role-based access control for these functions.

## 3. API Design Proposal

The following REST endpoints are a suggested implementation interface
for the existing use cases.

### 3.1 Operations APIs

  -----------------------------------------------------------------------------------------------------
  Method                  Endpoint                                              Purpose
  ----------------------- ----------------------------------------------------- -----------------------
  `GET`                   `/api/v1/ops/tours`                                   Search and list tours

  `POST`                  `/api/v1/ops/tours`                                   Create a tour

  `GET`                   `/api/v1/ops/tours/{tour_id}`                         Retrieve tour details

  `PATCH`                 `/api/v1/ops/tours/{tour_id}`                         Update tour information

  `DELETE`                `/api/v1/ops/tours/{tour_id}`                         Delete a tour, subject
                                                                                to applicable business
                                                                                constraints

  `GET`                   `/api/v1/ops/departures`                              Search and list
                                                                                departures

  `POST`                  `/api/v1/ops/departures`                              Create a departure

  `GET`                   `/api/v1/ops/departures/{departure_id}`               Retrieve departure
                                                                                details

  `PATCH`                 `/api/v1/ops/departures/{departure_id}`               Update departure
                                                                                information

  `GET`                   `/api/v1/ops/bookings`                                Search for booking
                                                                                records

  `GET`                   `/api/v1/ops/bookings/{booking_id}`                   Retrieve booking
                                                                                details

  `POST`                  `/api/v1/ops/bookings/{booking_id}/cancel`            Cancel a booking on the
                                                                                customer's request

  `GET`                   `/api/v1/ops/departures/{departure_id}/assignments`   Retrieve guide and
                                                                                vehicle assignments

  `PUT`                   `/api/v1/ops/departures/{departure_id}/assignments`   Create or update guide
                                                                                and vehicle assignments
  -----------------------------------------------------------------------------------------------------

The `DELETE` tour endpoint is an API design option, not permission to
delete tours in cases where existing departures or bookings make
deletion invalid. The service layer must enforce the applicable domain
constraints.

### 3.2 Tour Guide APIs

  --------------------------------------------------------------------------------------------------
  Method                  Endpoint                                           Purpose
  ----------------------- -------------------------------------------------- -----------------------
  `GET`                   `/api/v1/guide/departures`                         List departures
                                                                             assigned to the
                                                                             authenticated guide

  `GET`                   `/api/v1/guide/departures/{departure_id}`          Retrieve details of an
                                                                             assigned departure

  `PATCH`                 `/api/v1/guide/departures/{departure_id}/status`   Update the journey
                                                                             status
  --------------------------------------------------------------------------------------------------

The authenticated principal identifies the guide. The client must not be
allowed to select an arbitrary guide ID to access another guide's
assignments.

### 3.3 Management APIs

  ----------------------------------------------------------------------------------------
  Method                  Endpoint                                 Purpose
  ----------------------- ---------------------------------------- -----------------------
  `GET`                   `/api/v1/management/reports/overview`    Retrieve management
                                                                   summary information

  `GET`                   `/api/v1/management/reports/revenue`     Retrieve net revenue
                                                                   information

  `GET`                   `/api/v1/management/reports/occupancy`   Retrieve departure
                                                                   occupancy information

  `GET`                   `/api/v1/management/reports/bookings`    Retrieve booking
                                                                   summary information
  ----------------------------------------------------------------------------------------

These endpoints are intended for the `Quản lý` role, not for a newly
introduced Admin role.

## 4. Application Services and Responsibilities

The service names below are proposed implementation abstractions. They
should implement the report's use cases and business rules rather than
introduce new business functionality.

### 4.1 `TourManagementService`

Responsible for tour management under UC07:

-   Create tours.
-   Retrieve and search tours.
-   Update tour information.
-   Apply the business constraints associated with tour changes.

### 4.2 `DepartureManagementService`

Responsible for departure management under UC07:

-   Create and update departure schedules.
-   Retrieve and search departures.
-   Maintain departure information and status according to the defined
    business rules.
-   Coordinate departure cancellation when the minimum passenger
    requirement is not met.

### 4.3 `MinimumCheckService`

Responsible for applying BR05:

-   Check the minimum passenger requirement three days before departure.
-   If the requirement is met, update the departure status to `Đã chốt`.
-   If the requirement is not met, support the cancellation process.
-   Coordinate the cancellation of related bookings and full refunds for
    paid bookings through the appropriate subsystem interfaces.

This process should be executed by a scheduled application job or
another controlled trigger. The scheduling mechanism is an
implementation decision; the business rule itself comes from the report.

### 4.4 `BookingCancellationService`

Responsible for the cancellation flow in UC05.

The same booking-cancellation business logic should be reused whether
the cancellation is initiated by a customer or by Operations as part of
a departure cancellation. Do not implement two independent cancellation
workflows.

The service must:

1.  Retrieve and validate the booking.
2.  Check that the booking status is `Chờ thanh toán` or `Đã xác nhận`.
3.  Check that the departure is not `Đang khởi hành` or `Hoàn thành`.
4.  Calculate the refund amount according to BR03.
5.  Update the booking status to `Đã hủy`.
6.  Release the reserved seats.
7.  Coordinate the refund with the `PaymentSubsystem` when applicable.

**Refund policy (BR03):**

  Time before departure     Refund
  ----------------------- --------
  At least 7 days             100%
  3--6 days                    50%
  Less than 3 days              0%

The refund process must use the report's refund status `Chờ xử lý` where
that status is required. Do not replace it with `Đang xử lý`.

### 4.5 `AssignmentService`

Responsible for guide and vehicle assignments under UC08.

Before creating or updating an assignment, validate the following:

-   Only departures with status `Mở bán` or `Đã chốt` can be assigned.
-   Guide and vehicle availability must be checked over the complete
    trip period.
-   The assignment period starts on the departure date and ends on
    `departure date + duration - 1 day`.
-   The same guide or vehicle must not have overlapping assignments,
    except where the related departure is cancelled.
-   Each departure can have at most one primary guide.
-   A departure may have multiple supporting guides.
-   Guide assignments and vehicle assignments can be managed
    independently.
-   If vehicle capacity is lower than the passenger count, return a
    warning for Operations to confirm. Do not silently reject the
    assignment solely because of this capacity difference.

The service should validate these rules before persisting the assignment
changes.

### 4.6 `JourneyStatusService`

Responsible for journey status updates under UC09.

The valid status transition is:

`Đã chốt` → `Đang khởi hành` → `Hoàn thành`

The service must:

-   Identify the authenticated tour guide.
-   Verify that the departure is assigned to that guide.
-   Reject attempts to update a departure assigned to another guide.
-   Validate the requested status transition.
-   Persist the new journey status.
-   When the journey is completed, publish or dispatch the completion
    event so the `BookingSubsystem` can update the related bookings.

Do not trust a guide ID supplied by the client as the source of
authorization. Use the authenticated principal.

### 4.7 `ReportService`

Responsible for the management reports in UC11.

It provides:

-   Net revenue.
-   Departure occupancy / capacity fill.
-   Booking summary counts.

**Net revenue:**

`Net revenue = Successful payments − Successful refunds`

Only successful payment and refund transactions should contribute to
this calculation.

**Occupancy:**

`Occupancy rate = Booked seats / Maximum seats × 100%`

Cancelled departures must be excluded from the occupancy report.

Booking summary counts should use the statuses specified in UC11:

-   `Đã xác nhận`
-   `Hoàn thành`

The service should obtain the required data through the relevant
subsystem interfaces or reporting queries that respect the modular
boundaries.

## 5. Subsystem Responsibilities and Integration

The backend remains a **Modular Monolith** with the four subsystems
defined in the report.

  -----------------------------------------------------------------------
  Subsystem                           Main responsibilities / entities
  ----------------------------------- -----------------------------------
  `OperationSubsystem`                Tour, LichKhoiHanh, HuongDanVien,
                                      PhuongTien, PhanCongHDV, PhanCongXe

  `BookingSubsystem`                  Booking, DanhGia

  `PaymentSubsystem`                  ThanhToan

  `NotificationSubsystem`             Notification handling
  -----------------------------------------------------------------------

The administration interface does not require a separate subsystem. Most
administration functions are implemented by application services in the
`OperationSubsystem`.

### 5.1 Booking Cancellation Integration

`OperationSubsystem` must not directly access `BookingRepository` or
`PaymentRepository`.

For a customer-requested cancellation initiated through the Operations
interface:

1.  The Operations API receives the request.
2.  The application layer invokes the booking-cancellation capability
    through the `BookingSubsystem` interface.
3.  The `BookingSubsystem` applies the booking cancellation rules and
    updates booking-related data.
4.  If a refund is applicable, the cancellation flow coordinates with
    the `PaymentSubsystem` through its interface.
5.  Relevant events can be dispatched to the `NotificationSubsystem`
    where required by the existing design.

The exact implementation may use synchronous subsystem interfaces and
event dispatching, consistent with the report's Modular Monolith design.

### 5.2 Departure Cancellation Integration

When a departure fails the minimum passenger requirement:

1.  `OperationSubsystem` determines that the departure must be cancelled
    under BR05.
2.  It coordinates cancellation of related bookings through the
    `BookingSubsystem`.
3.  Paid bookings are eligible for the full-refund handling specified by
    the report.
4.  Refund processing is coordinated through the `PaymentSubsystem`.
5.  The relevant departure-cancellation event can be dispatched to other
    interested subsystems, including notification handling.

`OperationSubsystem` should not bypass these subsystem boundaries by
directly modifying booking or payment records.

### 5.3 Journey Completion Integration

When a guide changes a departure to `Hoàn thành`:

1.  `JourneyStatusService` validates the guide's assignment and the
    status transition.
2.  `OperationSubsystem` persists the departure status.
3.  The completion event is dispatched.
4.  `BookingSubsystem` handles the related booking updates.

This follows the event-driven interaction already represented in the
report.

## 6. Authentication and Authorization

The backend should enforce authorization at the API boundary and
validate resource-level access inside the application service.

  -----------------------------------------------------------------------
  Role                                Allowed functional scope
  ----------------------------------- -----------------------------------
  `Điều hành`                         Tour and departure management,
                                      guide and vehicle assignments,
                                      booking search and
                                      customer-requested cancellation

  `Hướng dẫn viên`                    View assigned departures and update
                                      the status of their own assigned
                                      journeys

  `Quản lý`                           Access management reports
  -----------------------------------------------------------------------

Important authorization rules:

-   Do not create an additional `Admin` or `Super Admin` role unless the
    requirements are formally changed.
-   A tour guide can access only departures assigned to that guide.
-   The guide identity must come from the authenticated principal, not
    an arbitrary request-body field.
-   Management report endpoints must be restricted to `Quản lý`.
-   Operations booking access must remain within UC05: search and
    cancellation, not unrestricted booking CRUD.

## 7. Transaction and Data Consistency

Transaction boundaries should be controlled by the application/service
layer.

Repositories should perform persistence operations but should not
independently commit transactions. This allows a service to coordinate
multiple repository operations within a single transaction where
appropriate.

Examples include:

-   Cancelling a booking and releasing its reserved seats.
-   Creating or updating guide and vehicle assignments after
    availability validation.
-   Updating a departure status and recording the corresponding domain
    event.

Interactions across subsystem boundaries should use the defined
subsystem interfaces and event mechanism. Do not make
`OperationSubsystem` directly depend on repositories owned by
`BookingSubsystem` or `PaymentSubsystem`.

For payment/refund operations that involve an external provider in a
real deployment, the payment integration must follow the
`PaymentSubsystem` boundary. The simplified demo implementation should
not be mistaken for the production payment architecture.

## 8. Key Design Decisions

1.  **No separate Admin subsystem:** administration screens are
    primarily interfaces to existing OperationSubsystem capabilities.
2.  **No new role:** use `Điều hành`, `Hướng dẫn viên`, and `Quản lý` as
    defined in the report.
3.  **No unrestricted booking CRUD for Operations:** UC05 provides
    booking search and customer-requested cancellation.
4.  **One cancellation workflow:** customer-requested cancellation and
    departure-triggered cancellation reuse the same booking business
    logic.
5.  **Respect subsystem ownership:** OperationSubsystem does not
    directly access BookingRepository or PaymentRepository.
6.  **Use authenticated identity for guide access:** a guide can update
    only journeys assigned to them.
7.  **Preserve business rules:** apply BR03, BR05, BR08, the assignment
    constraints, and the status transitions defined in the report.
8.  **Keep the Modular Monolith:** use synchronous subsystem interfaces
    and the existing event dispatcher instead of introducing
    microservices.
9.  **Keep the core domain model unchanged:** retain the existing
    entities and do not add Admin-only entities without an explicit
    requirement.

## 9. Suggested Implementation Order

A practical implementation sequence is:

1.  Implement role-based authorization for the existing roles.
2.  Implement tour and departure management.
3.  Implement guide and vehicle assignment validation.
4.  Implement booking search and the shared booking-cancellation
    workflow.
5.  Implement the minimum passenger check and departure-cancellation
    coordination.
6.  Implement guide-specific departure retrieval and journey status
    updates.
7.  Implement management reports.
8.  Add integration tests for subsystem boundaries, business rules,
    authorization, and transaction consistency.

This order is an implementation suggestion. It does not change the
use-case scope or priority defined in the report.
