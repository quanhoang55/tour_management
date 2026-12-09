# Tour Management Web Design Specification

> Design and implementation brief for Codex\
> Product: Tour Management & Operations System\
> Design reference: User-provided logistics dashboard screenshot\
> Version: 1.0

## 1. Product direction

Build a modern web application for **tour discovery, booking, payment,
tour operations, resource assignment, journey tracking, reviews, and
management reporting**.

The visual direction is inspired by the supplied logistics dashboard:

-   Minimal, map-centric interface.
-   A large interactive map as a primary workspace.
-   A compact navigation rail and contextual side panel.
-   Dense but well-organized operational information.
-   Neutral surfaces with one vivid lime accent.
-   Clear status labels, compact metadata, and restrained controls.

Do not copy the logistics domain. Adapt its information architecture and
visual language to tourism.

The application serves four human roles:

1.  **Customer** --- discover tours, book departures, pay, manage
    bookings, cancel bookings, track refund status, and review completed
    tours.
2.  **Operations staff (Điều hành)** --- manage tours and departure
    schedules, assign guides and vehicles, monitor operational status,
    and handle cancellations.
3.  **Tour guide (Hướng dẫn viên)** --- view assigned departures and
    update journey status for authorized departures.
4.  **Manager (Quản lý)** --- view revenue and capacity/utilization
    reports.

Authentication is a prerequisite for protected workflows. Public tour
discovery may be accessible without signing in.

## 2. Visual identity

### 2.1 Three-color palette

Use exactly these three brand colors:

  -----------------------------------------------------------------------
  Token                   Hex                     Role
  ----------------------- ----------------------- -----------------------
  `--color-surface`       `#F4F4F0`               Primary warm off-white
                                                  surface and page
                                                  background

  `--color-ink`           `#252722`               Primary dark color for
                                                  typography, navigation,
                                                  icons, and strong UI
                                                  elements

  `--color-accent`        `#B7E34A`               Lime accent for primary
                                                  actions, active states,
                                                  map highlights, and
                                                  important statuses
  -----------------------------------------------------------------------

Neutral white, borders, and opacity variations may be used as supporting
UI neutrals. They are not additional brand colors.

Suggested supporting neutrals: - White panels: `#FFFFFF` - Subtle
border: `rgba(37, 39, 34, 0.12)` - Muted text:
`rgba(37, 39, 34, 0.62)` - Disabled surface: `rgba(37, 39, 34, 0.06)`

Do not introduce unrelated saturated colors. Statuses should primarily
use text, icons, outlines, and the existing accent. If semantic status
colors are essential for accessibility, keep them muted and limited to
status indicators rather than using them as brand colors.

### 2.2 Color usage rules

-   Page background: warm off-white.
-   Main content panels, drawers, and floating map panels: white.
-   Sidebar/navigation: charcoal or white depending on the page
    composition; keep contrast strong.
-   Main text: charcoal.
-   Primary CTA: lime background with charcoal text.
-   Selected navigation item: subtle charcoal or lime treatment, not
    both competing.
-   Map route emphasis and selected markers: lime or charcoal.
-   Avoid large lime backgrounds. Lime is a controlled accent, not a
    dominant surface color.
-   Do not use gradients, glossy effects, or heavy shadows.

## 3. Typography

Use Google Fonts:

### Headings --- Bebas Neue

``` css
font-family: "Bebas Neue", sans-serif;
font-weight: 400;
font-style: normal;
```

Use Bebas Neue for: - Page titles. - Large section headings. - Large
numeric highlights when appropriate. - Short map-area titles or
editorial labels.

Do not use Bebas Neue for paragraphs, table data, form labels, buttons
with long text, or small metadata. Its condensed display character is
intended for headings.

### All other content --- Fira Sans

Use Fira Sans for: - Body text. - Navigation labels. - Buttons. - Forms
and validation messages. - Tables and lists. - Map popups and
tooltips. - Status labels and metadata.

Recommended weights: - 300: secondary supporting text, only where
legibility remains strong. - 400: normal body text. - 500: navigation,
labels, and controls. - 600: table headers, card titles, and emphasized
values. - 700: important values and strong emphasis.

Use a restrained type scale: - Page title: 32--40px, Bebas Neue. -
Section title: 22--28px, Bebas Neue. - Panel/card title: 16--18px, Fira
Sans 600. - Body: 14--16px, Fira Sans 400. - Metadata/table secondary
text: 12--13px, Fira Sans 400 or 500.

Load only the required font families and weights. Avoid loading every
Fira Sans weight and italic variant unless the implementation actually
uses them.

## 4. Layout and interaction principles

### 4.1 Overall application shell

Use a desktop-first responsive dashboard shell:

1.  **Primary navigation rail** --- narrow, icon-led navigation for main
    sections.
2.  **Contextual sidebar/list panel** --- search, filters, lists,
    selected record details, or workflow controls.
3.  **Main workspace** --- map, table, calendar, report, or detail
    content depending on the page.
4.  **Contextual detail panel** --- optional floating bottom panel or
    right-side drawer for the currently selected tour/departure/booking.

The supplied reference uses a narrow icon rail, a wider list panel, and
a large map canvas. Reuse this pattern for operational pages.

Do not force every page into a map split-view. Booking forms, payment
flows, reviews, and reports should use layouts appropriate to their
tasks.

### 4.2 Spacing and geometry

-   Use a consistent spacing scale based on 4px or 8px increments.
-   Keep panel padding around 16--24px.
-   Use clear separation between navigation, filters, content, and
    detail areas.
-   Prefer compact rows and cards with sufficient vertical breathing
    room.
-   Use subtle 1px borders to define panels.
-   Use small corner radii (roughly 8--12px) for panels and controls.
-   Avoid excessive rounded cards, pill-shaped containers everywhere,
    and oversized empty hero sections.
-   Avoid heavy drop shadows. Use borders and surface contrast first.

### 4.3 Responsive behavior

-   Desktop: full split-view layout; map and data panel can be visible
    simultaneously.
-   Tablet: collapsible navigation and adjustable side panel.
-   Mobile: switch to one primary content surface at a time; show the
    map as a dedicated tab or expandable view. Use bottom navigation
    only if it improves the mobile workflow.
-   Tables should become compact lists or horizontally scrollable data
    regions; do not shrink text until unreadable.

### 4.4 Interaction behavior

-   Selecting a list item should highlight the corresponding map
    marker/route and update the detail panel.
-   Selecting a map marker should focus the matching list item.
-   Filters should update results without resetting unrelated page
    state.
-   Use clear loading, empty, error, disabled, and success states.
-   Confirm destructive actions such as cancellation, deleting/removing
    assignments, or closing a tour.
-   Show progress and current status for multi-step booking and payment
    workflows.
-   Do not rely on color alone to communicate a status; include text
    and/or an icon.

## 5. OpenStreetMap as a core product feature

OpenStreetMap must be a recognizable product differentiator and a
first-class part of the operations experience.

### 5.1 Map library

Recommended: - **Leaflet** for the map engine. - **React Leaflet** for
React integration. - OpenStreetMap-compatible tile layer for map tiles.

Keep the map implementation isolated in reusable components, for
example: - `TourMap` - `DepartureMap` - `RouteLayer` -
`DestinationMarker` - `GuideOrVehicleMarker` (only if the system has
valid location data) - `MapPopup` - `MapControls`

### 5.2 Map use cases

Customer-facing: - Show tour destination and relevant points of interest
when location data exists. - Show the tour route or itinerary
geographically when route data is available. - Display
departure/destination context on the tour detail page.

Operations-facing: - Show selected tour/departure locations. - Show
route and stops for a departure when route data is available. - Link
selected departure rows to map markers. - Support map/list synchronized
selection.

Guide-facing: - Show the assigned tour route and relevant stops if the
system stores this data. - Do not imply live GPS tracking unless a real
location feed is implemented.

### 5.3 Map data integrity and licensing

-   Do not invent coordinates, routes, stops, or live vehicle/guide
    positions.
-   Only render markers and routes from stored or otherwise verified
    geographic data.
-   Keep tile-provider configuration replaceable; do not hard-code an
    assumption that the public OSM tile service is an unrestricted
    production tile provider.
-   Follow the selected tile provider's usage policy, attribution
    requirements, caching rules, and rate limits.
-   Display required OpenStreetMap attribution on the map.
-   Geocoding and routing are separate services from the base map tiles.
    Add them only when required and select providers with suitable usage
    terms.
-   Do not send private customer data to public geocoding services.

## 6. Application navigation and pages

Navigation must be role-aware. Users should only see pages and actions
they are authorized to access. The following is the recommended
information architecture based on the system scope and use cases.

### 6.1 Shared/public pages

#### Explore Tours --- `/tours`

Purpose: public tour discovery.

Features: - Search tours. - Filter and sort results. - Browse tour cards
or compact list results. - Display destination, duration, price, and
concise tour information. - Open tour details.

Design: - Clean search header with a compact filter area. - Results as
cards or rows, not a dense admin table. - Optional map/list toggle to
explore destinations geographically. - Keep the main CTA obvious but
visually restrained.

#### Tour Details --- `/tours/:tourId`

Purpose: inspect a tour and its departure options.

Features: - Tour description, destination, duration, and price. -
Available departure schedules. - Remaining seat information where
available. - Select a departure and proceed to booking. - Map showing
destination/route when geographic data exists.

Design: - Clear information hierarchy. - Tour information and departure
selection should be easy to scan. - Map should support the content, not
push essential booking information below the fold.

### 6.2 Customer workspace

#### My Bookings --- `/my-bookings`

Features: - List the customer's bookings. - Show booking code, tour,
departure date, passenger counts, total price, and status. - Open
booking details. - Continue payment when eligible. - Cancel booking when
permitted. - View refund status. - Create a review when eligible.

Design: - Compact booking list with strong status labels. - Filters by
booking status and date. - Details in a side drawer or dedicated detail
page. - Keep primary next action visible for each booking.

#### Booking Flow --- `/tours/:tourId/book`

Features: - Select departure. - Enter adult and child quantities. -
Enter required contact information. - Validate availability and price. -
Show price breakdown and total. - Create a booking and temporarily
reserve seats according to the backend rules.

Design: - Step-based or clearly sectioned form. - Show selected
tour/departure summary persistently. - Make passenger counts and price
calculation easy to verify. - Explain the temporary reservation/payment
deadline when applicable. - Prevent accidental duplicate submissions.

#### Payment --- `/bookings/:bookingId/payment`

Features: - Review booking and amount. - Select supported payment
method. - Submit payment. - Display payment result and transaction
status.

Design: - Focused checkout layout with minimal navigation
distractions. - Show booking summary, amount, and payment status. -
Clear pending, successful, and failed states. - Never show a successful
payment state before the backend confirms it.

#### Booking Detail / Cancellation / Refund

Features: - View booking details and status history. - Request
cancellation when permitted. - Show cancellation/refund calculation
returned by the backend. - Track refund status.

Design: - Timeline or structured status history. - Separate booking
status from payment/refund status. - Use confirmation dialogs for
cancellation. - Make refund status explicit; do not imply that a pending
refund has completed.

#### Tour Review

Features: - Submit a rating and review for an eligible booking. - Show
the review associated with the booking. - Enforce backend rules for
review eligibility and editability.

Design: - Simple form with rating and text input. - Show eligibility and
submission state clearly.

### 6.3 Operations workspace

#### Operations Overview --- `/ops`

Purpose: operational landing page.

Features: - Overview of upcoming departures. - Operational status
summaries. - Items requiring attention, such as departures needing
assignments or decisions. - Quick access to tours, schedules, bookings,
and assignments.

Design: - Compact operational dashboard, not a marketing dashboard. -
Prioritize actionable lists over decorative charts. - Use map/list
split-view where geographic context is useful.

#### Tour Management --- `/ops/tours`

Features: - List, search, filter, create, and update tours. - Manage
tour status (for example, open/closed). - View tour details and
associated departures.

Design: - Data table/list with search and filters. - Create/edit form in
a dedicated page or side drawer. - Avoid putting every field into the
list row.

#### Departure Schedule Management --- `/ops/departures`

Features: - Create and update departure schedules. - Manage capacity and
minimum passenger requirements. - Review booked/reserved seat counts. -
Confirm or cancel departures according to business rules. - Inspect
bookings associated with a departure.

Design: - Calendar/list toggle where useful. - Departure rows should
expose date, tour, capacity, booked seats, and status. - Map/list
split-view can show destination and route for the selected departure. -
Make capacity and status visually scannable.

#### Booking Operations --- `/ops/bookings`

Features: - Search and inspect bookings. - Filter by
booking/departure/status. - Support permitted operational cancellation
workflows. - Inspect payment and refund state without conflating the
two.

Design: - Dense but readable table. - Filters above the table. - Booking
detail drawer with status history and relevant actions. - Respect role
permissions and backend validation.

#### Guide & Vehicle Assignment --- `/ops/assignments`

Features: - View guides and vehicles available for a departure. -
Assign/unassign guides. - Assign/unassign vehicles. - Detect schedule
conflicts. - Inspect assignment coverage for upcoming departures.

Design: - Use a split-view workspace: departure list/details on one
side, assignment controls and map context on the other. - Availability
and conflict information must be explicit. - Do not show a resource as
available unless the backend confirms it. - Map is contextual;
assignment correctness is more important than map decoration.

### 6.4 Tour guide workspace

#### My Assigned Tours --- `/guide/assignments`

Features: - List departures assigned to the signed-in guide. - View tour
and departure details. - View route/stops when available. - Update
journey status only for authorized assigned departures.

Design: - Mobile-friendly and task-oriented. - Show the next relevant
departure prominently. - Use large, clear status actions. - Keep
irrelevant management controls out of the guide interface.

### 6.5 Manager workspace

#### Reports --- `/management/reports`

Features: - Revenue reports. - Tour/departure capacity and utilization
reports. - Date-range filtering. - Read-only aggregated information.

Design: - Clear date filters and summary metrics. - Use charts only when
they communicate trends or comparisons better than tables. - Keep chart
colors consistent with the three-color identity and neutral supporting
tones. - Provide a readable data table or summary alongside important
charts. - Reports are read-only; do not expose operational mutation
controls here.

### 6.6 Account and system pages

-   Sign in.
-   Account/profile.
-   Notifications.
-   Not found / access denied.
-   Loading, empty, and error states.

Authentication and authorization must be enforced by the backend. Hiding
navigation items is not a security boundary.

## 7. Status and data presentation

Use consistent status vocabulary across pages. The frontend should
display backend status values clearly and should not independently
invent business transitions.

Recommended presentation patterns: - Status as compact text badge with a
small icon or dot. - Capacity as `booked / total` plus a progress
indicator. - Money formatted consistently with the application's
currency rules. - Dates and times formatted consistently using the
user's locale/timezone policy. - Booking, departure, payment, and refund
statuses displayed as separate concepts.

Avoid: - Using the same badge color for unrelated states without text. -
Showing a generic "Completed" status for a completed payment when the
booking itself is not completed. - Inferring available seats from stale
client-side data. - Hiding important errors inside toast messages only.

## 8. Recommended frontend technology stack

The goal is a fast, lightweight, maintainable frontend that consumes the
system's REST API.

  -----------------------------------------------------------------------
  Concern                 Recommendation          Reason
  ----------------------- ----------------------- -----------------------
  UI framework            React                   Mature component
                                                  ecosystem and suitable
                                                  for dashboard workflows

  Build tool              Vite                    Fast development server
                                                  and lean client-side
                                                  build

  Language                TypeScript              Safer API contracts,
                                                  domain models, and
                                                  component props

  Styling                 Tailwind CSS            Utility-first styling
                                                  with low runtime
                                                  overhead

  UI primitives           Radix UI; optionally    Accessible primitives;
                          shadcn/ui components    add only components
                                                  actually needed

  Routing                 React Router            Clear route
                                                  organization and
                                                  role-aware layouts

  Server state            TanStack Query          API caching, request
                                                  lifecycle,
                                                  invalidation, and
                                                  loading/error states

  Forms                   React Hook Form + Zod   Efficient forms and
                                                  schema validation

  Maps                    Leaflet + React Leaflet Lightweight open-source
                                                  interactive maps

  Icons                   Lucide React            Consistent, lightweight
                                                  icon set

  Charts                  Recharts, only for      Use only on reporting
                          reports                 pages where charts add
                                                  value

  Date utilities          date-fns                Small modular date
                                                  utilities
  -----------------------------------------------------------------------

### 8.1 Architectural guidance

-   Build a client-side application with Vite unless the product later
    requires server-side rendering or SEO-heavy public pages.
-   Treat the backend REST API as the source of truth.
-   Keep API calls in a dedicated API/service layer; do not call `fetch`
    directly throughout UI components.
-   Use TanStack Query for remote/server state. Do not duplicate API
    data into global client state without a concrete reason.
-   Keep local UI state local (selected tab, open drawer, temporary
    filters).
-   Define TypeScript types for API request/response DTOs.
-   Keep role-based route guards and navigation configuration
    centralized.
-   Lazy-load route pages and map-heavy components.
-   Load Leaflet only on pages that actually render a map.
-   Avoid large animation libraries, unnecessary global state libraries,
    and oversized component frameworks.
-   Do not add Redux unless application complexity demonstrates a real
    need.
-   Do not add a second backend or database in the frontend project.

### 8.2 Suggested project structure

``` text
src/
├── app/
│   ├── router/
│   ├── providers/
│   └── layouts/
│       ├── PublicLayout.tsx
│       ├── CustomerLayout.tsx
│       ├── OperationsLayout.tsx
│       ├── GuideLayout.tsx
│       └── ManagerLayout.tsx
├── components/
│   ├── ui/
│   ├── navigation/
│   ├── data-display/
│   ├── forms/
│   └── feedback/
├── features/
│   ├── tours/
│   ├── departures/
│   ├── bookings/
│   ├── payments/
│   ├── refunds/
│   ├── assignments/
│   ├── journey/
│   ├── reviews/
│   ├── reports/
│   ├── notifications/
│   └── auth/
├── maps/
│   ├── components/
│   ├── layers/
│   └── providers/
├── services/
│   ├── api-client.ts
│   └── endpoints/
├── hooks/
├── lib/
├── types/
├── styles/
└── main.tsx
```

Organize feature code by business domain. Avoid creating one enormous
`components/` directory containing all business logic.

## 9. API and domain integration rules

The system design describes a layered backend with a modular-monolith
business layer and REST API boundary. The frontend must integrate with
that boundary rather than depending on backend internal classes or
database tables.

Frontend feature areas should align with these backend responsibilities:

-   **OperationSubsystem:** tours, departure schedules, guides,
    vehicles, assignments, and journey status.
-   **BookingSubsystem:** booking lifecycle, cancellation, and reviews.
-   **PaymentSubsystem:** payment transactions and refunds.
-   **NotificationSubsystem:** user-facing notifications.

Important rules: - Use backend responses for booking totals, seat
availability, cancellation/refund calculations, payment results, and
status transitions. - Do not reproduce critical business rules only in
the frontend. - Treat payment as successful only after receiving a
confirmed backend result. - Treat seat availability as potentially
changing; revalidate on booking submission. - Prevent duplicate
submissions and handle retry/error responses safely. - Keep payment
status, booking status, departure status, and refund status distinct. -
Respect role-based authorization on every protected API operation. - Do
not assume that a guide can update any departure; the backend must
validate assignment ownership. - Use server-provided
pagination/filtering for large operational lists where supported.

## 10. Accessibility and usability

-   Maintain readable contrast between text and surfaces.
-   Ensure all controls have visible focus states.
-   Support keyboard navigation for menus, dialogs, forms, and tables.
-   Provide labels and validation messages for form fields.
-   Give icon-only buttons accessible names and tooltips.
-   Do not rely on color alone for map markers or status.
-   Provide a list alternative for important map information.
-   Ensure map controls do not obscure essential page actions.
-   Respect reduced-motion preferences.

## 11. Performance requirements

-   Prefer small, composable components over large all-in-one page
    components.
-   Lazy-load route-level bundles.
-   Lazy-load maps and charts.
-   Avoid rendering the entire map marker set unnecessarily; cluster
    markers when data volume requires it.
-   Debounce text search where appropriate.
-   Use server-side pagination for large tables when supported by the
    API.
-   Use stable query keys and targeted cache invalidation.
-   Avoid unnecessary rerenders of map layers.
-   Optimize images and use appropriately sized assets.
-   Avoid autoplay media, background video, heavy parallax, and
    decorative animation.
-   Measure actual bundle size and runtime performance before adding
    dependencies.

## 12. Explicit visual anti-patterns

Do not build: - A generic admin template with a grid of identical
rounded cards. - A purple/blue gradient SaaS dashboard. - A
glassmorphism interface with blurred panels everywhere. - A map used
only as a decorative background. - A page with too many competing accent
colors. - Oversized headings that push useful data below the fold. -
Excessive shadows, borders, pills, or animations. - Dense tables with
tiny text and no hierarchy. - A single universal layout forced onto
customer, operations, guide, and manager workflows.

## 13. Implementation priorities

Build in this order:

1.  Design tokens, fonts, shared controls, navigation, and responsive
    application shell.
2.  Public tour discovery and tour detail.
3.  Customer booking and payment flow.
4.  My bookings, cancellation, refund status, and reviews.
5.  Operations tour and departure management.
6.  Guide and vehicle assignment workflows.
7.  Guide assigned-tour workspace and journey status updates.
8.  Manager reports.
9.  Map/list synchronization and map enhancements across relevant
    workflows.
10. Accessibility, performance, and responsive refinement.

## 14. Instructions to Codex

Treat this document as the frontend design and implementation baseline.

Before implementing a page: 1. Identify its user role and permissions.
2. Identify the relevant business use cases and backend API operations.
3. Choose the simplest layout that supports the task. 4. Reuse the
shared design tokens and components. 5. Use the map only when geographic
context improves the task. 6. Preserve backend ownership of business
rules and state transitions.

When a detail is not specified by the system design or API contract, do
not invent business behavior, data, geographic coordinates, or workflow
transitions. Implement the UI boundary cleanly and leave an explicit
integration point.

The result should feel like a **premium, minimal tour operations
platform**: map-centric where geography matters, data-dense where
operations matter, and simple where customers need to complete a task.
