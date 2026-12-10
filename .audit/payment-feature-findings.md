# Customer booking payment audit

## Current path

- `GET /api/v1/bookings/me` returns booking summary fields and booking status. It does not return payment transaction status.
- `POST /api/v1/bookings` creates a booking in `Chờ thanh toán` and reserves seats for 15 minutes.
- `DashboardPage` renders booking cards without expansion, detail fields, or payment actions.
- `THANH_TOAN` exists in the SQLAlchemy model and initial migration. It stores amount, payment method, type, provider transaction ID, and status.
- `backend/app/app.py` mounts customer booking routes, but there are no payment initiation, status, or callback routes. OpenAPI confirms only the three existing booking routes.
- The design documents describe `IPaymentGateway` and a simulated `PaymentGatewayAdapter`; `docs/Squence_Diagram.md` explicitly says the demo does not connect to a real gateway or process real money. No such interface, adapter, callback verifier, payment DTO, or payment-focused test exists in the code.
- `backend/app/core/config.py` has only the generic `PAYMENT_WEBHOOK_SECRETS` setting. No provider-specific settings are in `.env.example`; neither current env file has payment provider keys. The env audit printed key names only.

## Domain rules to preserve

The design in `docs/backend_design.md` requires the backend to create a pending payment for the persisted `BOOKING.tong_tien`, verify the provider callback signature, booking reference, amount, and transaction ID, then mark payment `Thành công`. A timely success transitions the booking from `Chờ thanh toán` to `Đã xác nhận`. An expired booking is not reactivated and a late success triggers a full refund.

`Đã thanh toán` is not a persisted booking status in the existing ERD or SQL check constraint. The customer-facing UI can communicate successful payment, while the stored transaction status is `Thành công` and stored booking status is `Đã xác nhận`.

## Smallest sufficient implementation

The implementation needs an actual provider selection and its sandbox/production credentials, plus a reachable callback URL. Once selected, the narrow code path is payment initiate/status/callback routes, a provider adapter that creates checkout and verifies signed callbacks, a transactional/idempotent payment-to-booking update, and an expandable customer booking card that opens the returned checkout URL and refreshes status.

For the selected demo mode, no migration is needed for the current `THANH_TOAN` model. The backend creates a successful demo transaction with the persisted booking amount and transitions the booking atomically to `Đã xác nhận`. The frontend shows `Đã thanh toán` for that stored state. No card number or CVV is collected or stored.

## Real-provider limitation

The repository and environment have no selected or configured real provider. The implemented button is explicitly labeled demo and does not process money. A real-provider implementation still needs sandbox credentials, a callback URL, a provider adapter, signed callback verification, and late-payment refund handling.
