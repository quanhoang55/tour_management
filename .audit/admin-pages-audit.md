# Admin pages audit

Scope: seven `/admin` pages, the fourteen images in `docs/admin_page_frontend_design/`, the web design specification, the four Parts 1–6 report PDFs, and the actual FastAPI implementation. This audit changed frontend code only. Backend files were already modified or untracked in the shared worktree before this audit began; their current code was inspected, not changed here.

## Page findings

| Page and role | Existing behavior and backend support | Change and verification |
|---|---|---|
| Operations Overview, `Điều hành` | Uses tours and departures, which the ops endpoints provide. No overview endpoint or scheduled minimum-check endpoint exists. The old “open below minimum” count included every future date, making it wider than BR05's three-day checkpoint. | Metric now counts open departures within three days that remain below minimum. Future departures and map selection still use server tour coordinates. Build verified; browser interaction not verified. |
| Tour Management, `Điều hành`, UC07 | Tour list, create, detail, patch, delete and image upload are backed by actual routes. The read DTO includes coordinates and image URL. Tour statuses are `Đang mở` and `Đã đóng`. | Added typed API integration, list filters, detail fetch, create/edit/delete and upload handling. Edit sends only touched fields, avoiding accidental `null` values. Build verified; persistence interactions not verified in browser. |
| Departure Schedule Management, `Điều hành`, UC07 | List, create, detail and patch are backed. API accepts tour/status filters; date filtering is not server-supported. PATCH accepts all statuses but does not propagate departure cancellation to bookings/refunds. | Added local search/tour/status/date filters, create, detail and safe date/capacity/minimum edits. Status is read-only because its current update path does not execute the specified cancellation/refund cascade. Date bounds compare ISO calendar dates inclusively. Build verified; browser interaction not verified. |
| Guide & Vehicle Assignment, `Điều hành`, UC08 | GET/PUT only read/write guide and vehicle ID arrays. No resource catalog, active/available state or role list is returned. Server checks guide overlap but currently includes the departure being edited in that overlap query, so retaining its current guide can make a replacement PUT fail as an overlapping assignment. It does not check vehicle overlap/activity and reports capacity warning after commit. It stores `Chính`/`Hỗ trợ`, while report terms are `HDV chính`/`HDV phụ`. | Connected GET/PUT and validated comma-separated positive unique IDs. Existing assignment replacement requires confirmation. Shows server capacity warning and a capability note. ID entry is the only honest UI supported by current payloads. The backend gaps remain unresolved and interactions are not browser-verified. |
| Booking Operations, `Điều hành`, UC05 | Search supports booking ID or status, detail returns only booking fields, cancel returns status/refund percentage/amount. It has no quote route or payment/refund transaction result. Cancellation calculates the bracket, releases seats, and changes booking status but does not create a payment refund. | Added actual inspect drawer, server cancellation confirmation/result, refreshed status and explicit limitation text. Search sends `q`; it does not claim contact, payment, or refund data. Browser interaction not verified. |
| My Assigned Tours, `Hướng dẫn viên` / backend alias `HDV`, UC09 | Guide list/detail include assigned departure and tour name/destination; status patch enforces assignment and transitions `Đã chốt` → `Đang khởi hành` → `Hoàn thành`. No route stops, coordinates, vehicle, or passenger list is returned. | Connected list/detail/status transitions, with actions only in the expected current status. The reference map/details requiring absent fields remain unsupported. Build verified; browser interaction not verified. |
| Management Reports, `Quản lý`, UC11 | Overview, revenue, occupancy, booking summary endpoints return system-wide aggregates. No date/tour filters are accepted. Occupancy excludes cancelled departures, with tour ID but no tour name. | Connected all report routes with typed metrics/table. No unsupported filter controls or fabricated labels/data were added. The reference date/tour-filter interactions are unsupported. Build verified; browser interaction not verified. |

## Reference image coverage

All images were inspected: Operations Overview; Tour Management; Create Tour; Departure Management; Departure Selected; Create Departure; Guide & Vehicle Assignments; Assignments Confirmed; Booking Management; Booking Record; Booking detail drawer; My Assigned Tours; Assigned Tour Details; Journey Status Update.

The lime/off-white/charcoal styling and map-first operations layout remain. Headings use the Merriweather Sans choice already established in this repository. Reference interactions that need data the backend does not return are called out above rather than simulated.

## Endpoint contract audit

Every requested route is mounted and used by `frontend/src/api/admin.ts`; roles below are enforced by backend dependencies, not only hidden in the UI. Successful response shapes are listed compactly. Errors are raised by FastAPI with status/detail; frontend displays the API message. Input validation is enforced by Pydantic and route logic.

| Route | Request and response checked | Role and frontend use |
|---|---|---|
| `GET /ops/tours` | Optional `q`; array of tour records with id, text, coordinates, image URL, duration, Decimal price, status. | `Điều hành`; overview, tours, departures and assignments data. |
| `POST /ops/tours` | Tour fields; 201 tour record. Status must be `Đang mở` or `Đã đóng`. | `Điều hành`; create tour. |
| `GET /ops/tours/{tour_id}` | Path id; tour record or 404. | `Điều hành`; edit/detail selection. |
| `PATCH /ops/tours/{tour_id}` | Partial tour fields; updated tour or 404/422. | `Điều hành`; edit. |
| `DELETE /ops/tours/{tour_id}` | Path id; 204, 404, or 409 if departures exist. | `Điều hành`; delete with confirmation. |
| `GET /ops/departures` | Optional `ma_tour`, `trang_thai`; departure array. | `Điều hành`; full list used for local filters and counts. |
| `POST /ops/departures` | Tour/date/capacity/minimum/status; 201 departure. Checks tour, capacity and status. | `Điều hành`; create. |
| `GET /ops/departures/{departure_id}` | Path id; departure or 404. | `Điều hành`; selected detail. |
| `PATCH /ops/departures/{departure_id}` | Partial date/capacity/minimum/status; updated row or 404/409/422. Does not run cancellation cascade. | `Điều hành`; frontend sends only date/capacity/minimum. |
| `GET /ops/bookings` | Optional `q`; digit searches ID, other text searches status; array of booking summaries. | `Điều hành`; booking list. |
| `GET /ops/bookings/{booking_id}` | Path id; summary fields or 404. No customer contact/payment details. | `Điều hành`; inspect drawer. |
| `POST /ops/bookings/{booking_id}/cancel` | Path id; cancellation status, percentage and amount or 404/409. No refund transaction. | `Điều hành`; cancel action. |
| `GET /ops/departures/{departure_id}/assignments` | Path id; guide ID array, vehicle ID array, capacity warning. | `Điều hành`; assignment panel. |
| `PUT /ops/departures/{departure_id}/assignments` | Guide/vehicle ID arrays; saved arrays and capacity warning. Validates departure, guide existence/guide overlap and vehicle existence. | `Điều hành`; assignment replacement. |
| `GET /guide/departures` | No input; only assigned rows with tour name/destination. | Guide/HDV; assigned tour cards. |
| `GET /guide/departures/{departure_id}` | Path id; assigned row or 404. | Guide/HDV; detail panel. |
| `PATCH /guide/departures/{departure_id}/status` | Body `trang_thai`; updated assigned row or 404/409. Only the two forward transitions are accepted. | Guide/HDV; start/complete controls. |
| `GET /management/reports/overview` | No input; net revenue, confirmed/completed booking counts, total departures. | `Quản lý`; default report. |
| `GET /management/reports/revenue` | No input; successful payments/refunds/net revenue. | `Quản lý`; revenue tab. |
| `GET /management/reports/occupancy` | No input; rows of departure/tour IDs, date, booked/max seats, rate. | `Quản lý`; occupancy tab. |
| `GET /management/reports/bookings` | No input; confirmed/completed counts. | `Quản lý`; booking summary tab. |

The list includes 21 operations across the three groups, despite the initial task inventory counting seventeen endpoint paths. The additional tour-image route `/ops/tours/{tour_id}/image` is also called by the existing admin UI. It takes multipart `image`, requires `Điều hành`, and returns `ma_tour` plus `hinh_anh_url`; backend code uploads to the configured public `tour_image` bucket and persists the URL. This route existed before this audit.

## Functionality classifications

| Function | Classification | Evidence / limit |
|---|---|---|
| `/admin` route and role-specific navigation | Implemented, backend-guarded; browser not verified | `frontend/src/App.tsx`, `AdminPage.tsx`; `require_roles` guards each protected route. |
| Staff username/password login, session clear on 401 | Implemented in code; request shape and auth code inspected, browser not verified | `/admin/auth/login`, `frontend/src/api/client.ts` staff-token interceptor. |
| Tour create/read/update/delete and image upload | Implemented in code; request/response contracts and route code inspected, mutations not browser-verified | `/ops/tours*` routes and image route. |
| Departure list/create/read/edit | Implemented in code; request/response contracts and route code inspected, mutations not browser-verified | `/ops/departures*`; status changes intentionally not offered. |
| Assignment read/replace and ID validation | Implemented in code; contract inspected, mutations not browser-verified | `/assignments`; no verified resource catalog or pre-save capacity confirmation. |
| Booking search/read/cancel | Implemented in code; contract and route logic inspected, mutations not browser-verified | `/ops/bookings*`; quote and persisted refund unsupported. |
| Guide assignment scoping and allowed journey status controls | Implemented in code; route logic inspected, not runtime-tested | `/guide/departures*`. |
| Management aggregate reports | Implemented in code; contracts and query logic inspected, requests not browser-verified | Four report routes. Date and tour filters unsupported by backend. |
| Loading, empty and error presentation | Implemented in code; browser not verified | Errors no longer masquerade as empty result lists. |
| Ops cancel departure with booking cascade/refunds | Unsupported by current backend implementation | PATCH status does not invoke that flow. |
| Full assignment resource selection and safe confirmation | Unsupported by current response/validation | No catalogs or availability endpoint; capacity warning arrives after save. |
| Booking customer/contact/payment/refund detail and pre-cancel quote | Unsupported by current API | DTO omits those records and no quote route exists. |
| Guide map/route/vehicle/passenger details | Unsupported by guide response | Response has no coordinates or those details. |
| UC11 date/tour filters | Unsupported by reports API | Aggregate routes accept no filter parameters. |

## Permission findings

The frontend shows Operations sections only for `Điều hành`, Guide only for `Hướng dẫn viên`/`HDV`, and Reports only for `Quản lý`. The admin token is sent on staff routes by the shared Axios client. The actual backend `require_roles` dependency checks each API. Guide detail and status routes also query the signed-in guide's assignment. These controls were inspected in code and OpenAPI route generation, not exercised against signed-in browser sessions.

## Verification

- `npm run build`: passed. Vite reports the existing large JavaScript chunk warning (about 2 MB minified).
- `npm run lint`: passed with one `react(set-state-in-effect)` warning at the existing data-loading effect in `AdminPage.tsx`.
- `PYTHONPATH=. uv --cache-dir /tmp/tour-uv-cache run --project . --with pytest pytest tests`: 5 tests passed. These are customer DTO tests, not admin interaction tests.
- FastAPI TestClient health/OpenAPI smoke: passed earlier in this run; `/health` returned 200 and all listed routes were present.
- Browser E2E: not verified. Browser automation packages/binaries are absent in this environment, and the local dev server could not be reached from the separate command execution context.
- No admin-specific tests exist in the repository test suite. No backend code was changed in this task.

## Files changed by this audit

- `frontend/src/api/admin.ts`: typed calls and DTOs for admin route contracts.
- `frontend/src/pages/AdminPage.tsx`: role navigation, API-backed page interactions, field/state handling, and unsupported-capability messaging.
- `frontend/src/App.css`: admin layout and state styles, including the existing Merriweather Sans heading choice.
- `frontend/src/components/TourMap.tsx`: render tour-provided popup text without interpreting it as HTML. This shared component is also used by customer pages; its displayed content and map behavior remain the same.
