import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { adminApi } from "../api/admin";
import type {
  AdminRole,
  AdminSection,
  AssignmentState,
  AssignmentUpdate,
  BookingCancellationResult,
  DepartureAdmin,
  DepartureCreate,
  GuideDeparture,
  OccupancyReport,
  OverviewReport,
  RevenueReport,
  TourAdmin,
  TourCreate,
} from "../api/admin";
import { apiMessage } from "../api/client";
import { TourMap } from "../components/TourMap";
import { dateLabel, money } from "../lib/format";

const roleSections: Record<AdminRole, AdminSection[]> = {
  "Điều hành": ["overview", "tours", "departures", "bookings", "assignments"],
  "Hướng dẫn viên": ["guide"],
  HDV: ["guide"],
  "Quản lý": ["reports"],
};

const sectionLabels: Record<AdminSection, string> = {
  overview: "Overview",
  tours: "Tours",
  departures: "Departures",
  bookings: "Bookings",
  assignments: "Assignments",
  guide: "My assigned tours",
  reports: "Reports",
};

const sectionIcons: Record<AdminSection, string> = {
  overview: "▦",
  tours: "▣",
  departures: "▤",
  bookings: "▧",
  assignments: "♧",
  guide: "↗",
  reports: "▥",
};

const tourStatusOptions = ["Đang mở", "Đã đóng"];

function roleFromToken(token: string | null): AdminRole | null {
  const encodedPayload = token?.split(".")[1];
  if (!encodedPayload) return null;
  try {
    const base64 = encodedPayload.replaceAll("-", "+").replaceAll("_", "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(padded), (character) =>
      character.charCodeAt(0),
    );
    const role = (
      JSON.parse(new TextDecoder().decode(bytes)) as { role?: string }
    ).role;
    return role === "Điều hành" ||
      role === "Hướng dẫn viên" ||
      role === "HDV" ||
      role === "Quản lý"
      ? role
      : null;
  } catch {
    return null;
  }
}

function initialAdminRole(): AdminRole | null {
  return roleFromToken(localStorage.getItem("fieldwork_admin_token"));
}

function defaultSection(role: AdminRole | null): AdminSection {
  if (role === "Quản lý") return "reports";
  if (role === "HDV" || role === "Hướng dẫn viên") return "guide";
  return "overview";
}

function localDateKey() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());
}

function localDateAfter(days: number) {
  const date = new Date(`${localDateKey()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function fieldLabel(key: string) {
  const labels: Record<string, string> = {
    ten_tour: "Tour name",
    diem_den: "Destination",
    so_ngay: "Duration (days)",
    gia_nguoi_lon: "Adult price (VND)",
    vi_do: "Latitude",
    kinh_do: "Longitude",
    mo_ta: "Description",
    trang_thai: "Status",
    ngay_khoi_hanh: "Departure date",
    so_cho_toi_da: "Seat capacity",
    so_khach_toi_thieu: "Minimum passengers",
  };
  return (
    labels[key] ||
    key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

function errorMessage(error: unknown) {
  return apiMessage(error, "The request failed. Try again.");
}

function positiveIdList(value: string): number[] | null {
  if (!value.trim()) return [];
  const parts = value.split(",").map((part) => part.trim());
  const ids = parts.map(Number);
  if (ids.some((id) => !Number.isSafeInteger(id) || id < 1)) return null;
  return new Set(ids).size === ids.length ? ids : null;
}

type ReportView =
  | { kind: "overview"; data: OverviewReport }
  | { kind: "revenue"; data: RevenueReport }
  | { kind: "occupancy"; data: OccupancyReport[] }
  | { kind: "bookings"; data: { confirmed: number; completed: number } }
  | null;

export function AdminPage() {
  const [adminToken, setAdminToken] = useState(() =>
    localStorage.getItem("fieldwork_admin_token"),
  );
  const [adminRole, setAdminRole] = useState<AdminRole | null>(
    initialAdminRole,
  );
  const [userName, setUserName] = useState(
    () => localStorage.getItem("fieldwork_admin_name") || "",
  );
  const [login, setLogin] = useState({ username: "", password: "" });
  const [section, setSection] = useState<AdminSection>(() =>
    defaultSection(initialAdminRole()),
  );
  const [tours, setTours] = useState<TourAdmin[]>([]);
  const [departures, setDepartures] = useState<DepartureAdmin[]>([]);
  const [bookings, setBookings] = useState<
    Awaited<ReturnType<typeof adminApi.bookings>>
  >([]);
  const [guideRows, setGuideRows] = useState<GuideDeparture[]>([]);
  const [report, setReport] = useState<ReportView>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadedKey, setLoadedKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [departureQuery, setDepartureQuery] = useState("");
  const [departureTourFilter, setDepartureTourFilter] = useState("all");
  const [departureStatusFilter, setDepartureStatusFilter] = useState("all");
  const [departureDateFrom, setDepartureDateFrom] = useState("");
  const [departureDateTo, setDepartureDateTo] = useState("");
  const [appliedBookingQuery, setAppliedBookingQuery] = useState("");
  const [tourStatusFilter, setTourStatusFilter] = useState("all");
  const [tourDestinationFilter, setTourDestinationFilter] = useState("all");
  const [mapTourId, setMapTourId] = useState<number | null>(null);
  const [tourEditorId, setTourEditorId] = useState<number | null>(null);
  const [creatingTour, setCreatingTour] = useState(false);
  const [creatingDeparture, setCreatingDeparture] = useState(false);
  const [selectedDepartureId, setSelectedDepartureId] = useState<number | null>(
    null,
  );
  const [selectedBooking, setSelectedBooking] = useState<Awaited<
    ReturnType<typeof adminApi.booking>
  > | null>(null);
  const [bookingDetailLoading, setBookingDetailLoading] = useState(false);
  const [cancellation, setCancellation] =
    useState<BookingCancellationResult | null>(null);
  const [selectedGuideDeparture, setSelectedGuideDeparture] =
    useState<GuideDeparture | null>(null);
  const [guideDetailLoading, setGuideDetailLoading] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [tourImage, setTourImage] = useState<File | null>(null);

  const selectedTour =
    tours.find((tour) => tour.ma_tour === tourEditorId) || null;
  const selectedDeparture =
    departures.find((departure) => departure.ma_lkh === selectedDepartureId) ||
    null;
  const mapTour =
    selectedTour ||
    tours.find((tour) => tour.ma_tour === selectedDeparture?.ma_tour) ||
    tours.find((tour) => tour.ma_tour === mapTourId) ||
    null;
  const accessibleSections = adminRole ? roleSections[adminRole] : [];
  const currentLoadKey = `${adminToken || ""}:${section}:${section === "bookings" ? appliedBookingQuery : ""}`;
  const sectionLoading =
    Boolean(adminToken && adminRole && loadedKey !== currentLoadKey) || loading;

  const clearSession = useCallback(() => {
    localStorage.removeItem("fieldwork_admin_token");
    localStorage.removeItem("fieldwork_admin_role");
    localStorage.removeItem("fieldwork_admin_name");
    setAdminToken(null);
    setAdminRole(null);
    setUserName("");
  }, []);

  const showRequestError = useCallback(
    (cause: unknown) => {
      setError(errorMessage(cause));
      if (axios.isAxiosError(cause) && cause.response?.status === 401)
        clearSession();
    },
    [clearSession],
  );

  const load = useCallback(
    async (bookingSearch = appliedBookingQuery) => {
      if (
        !adminToken ||
        !adminRole ||
        !roleSections[adminRole].includes(section)
      )
        return false;
      const requestKey = `${adminToken}:${section}:${section === "bookings" ? bookingSearch : ""}`;
      try {
        if (section === "overview") {
          const [tourRows, departureRows] = await Promise.all([
            adminApi.tours(),
            adminApi.departures(),
          ]);
          setTours(tourRows);
          setDepartures(departureRows);
        } else if (section === "tours") {
          setTours(await adminApi.tours());
          setDepartures(await adminApi.departures());
        } else if (section === "departures" || section === "assignments") {
          const [tourRows, departureRows] = await Promise.all([
            adminApi.tours(),
            adminApi.departures(),
          ]);
          setTours(tourRows);
          setDepartures(departureRows);
        } else if (section === "bookings") {
          setBookings(await adminApi.bookings(bookingSearch));
        } else if (section === "guide") {
          setGuideRows(await adminApi.guideDepartures());
        } else if (section === "reports") {
          setReport({ kind: "overview", data: await adminApi.overview() });
        }
        setError("");
        return true;
      } catch (cause) {
        if (
          section === "overview" ||
          section === "departures" ||
          section === "assignments"
        ) {
          setTours([]);
          setDepartures([]);
        } else if (section === "tours") {
          setTours([]);
          setDepartures([]);
        } else if (section === "bookings") {
          setBookings([]);
        } else if (section === "guide") {
          setGuideRows([]);
        } else if (section === "reports") {
          setReport(null);
        }
        showRequestError(cause);
        return false;
      } finally {
        setLoadedKey(requestKey);
      }
    },
    [adminToken, adminRole, section, appliedBookingQuery, showRequestError],
  );

  useEffect(() => {
    if (adminToken && adminRole) void load();
  }, [adminToken, adminRole, load]);

  async function performMutation(
    action: () => Promise<unknown>,
    onSuccess?: () => void,
  ) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      onSuccess?.();
      await load();
      return true;
    } catch (cause) {
      showRequestError(cause);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submitLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginBusy(true);
    setError("");
    try {
      const result = await adminApi.login(login);
      localStorage.setItem("fieldwork_admin_token", result.access_token);
      localStorage.setItem("fieldwork_admin_role", result.role);
      localStorage.setItem("fieldwork_admin_name", result.user_name);
      setAdminToken(result.access_token);
      setAdminRole(result.role);
      setUserName(result.user_name);
      setSection(defaultSection(result.role));
      setLogin({ username: "", password: "" });
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoginBusy(false);
    }
  }

  function changeSection(next: AdminSection) {
    setSection(next);
    setError("");
    setNotice("");
    setForm({});
    setTourImage(null);
    setTourEditorId(null);
    setCreatingTour(false);
    setCreatingDeparture(false);
    setSelectedDepartureId(null);
    setSelectedBooking(null);
    setSelectedGuideDeparture(null);
    setCancellation(null);
  }

  async function saveNewTour(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body: TourCreate = {
      ten_tour: form.ten_tour || "",
      diem_den: form.diem_den || "",
      mo_ta: form.mo_ta || null,
      so_ngay: Number(form.so_ngay),
      gia_nguoi_lon: Number(form.gia_nguoi_lon),
      vi_do: Number(form.vi_do),
      kinh_do: Number(form.kinh_do),
      hinh_anh_url: null,
      trang_thai: "Đang mở",
    };
    setBusy(true);
    setError("");
    setNotice("");
    let created: TourAdmin | null = null;
    try {
      created = await adminApi.createTour(body);
      setCreatingTour(false);
      setForm({});
      await load();
      if (tourImage) {
        await adminApi.uploadTourImage(created.ma_tour, tourImage);
        setTourImage(null);
        await load();
      }
      setNotice(`Tour #${created.ma_tour} saved.`);
    } catch (cause) {
      showRequestError(cause);
      if (created) {
        setCreatingTour(false);
        setForm({});
        await load();
        setError(
          `Tour #${created.ma_tour} was saved, but its image upload failed. ${errorMessage(cause)}`,
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function saveTourEdits(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTour) return;
    const body: Record<string, string | number | null> = {};
    const stringFields = ["ten_tour", "diem_den", "mo_ta", "trang_thai"];
    for (const key of stringFields) {
      if (Object.hasOwn(form, key))
        body[key] = key === "mo_ta" && form[key] === "" ? null : form[key];
    }
    for (const key of ["so_ngay", "gia_nguoi_lon", "vi_do", "kinh_do"]) {
      if (Object.hasOwn(form, key)) body[key] = Number(form[key]);
    }
    const saved = await performMutation(
      () => adminApi.updateTour(selectedTour.ma_tour, body),
      () => {
        setTourEditorId(null);
        setForm({});
      },
    );
    if (saved) setNotice(`Tour #${selectedTour.ma_tour} updated.`);
  }

  async function saveNewDeparture(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body: DepartureCreate = {
      ma_tour: Number(form.ma_tour),
      ngay_khoi_hanh: form.ngay_khoi_hanh || "",
      so_cho_toi_da: Number(form.so_cho_toi_da),
      so_khach_toi_thieu: Number(form.so_khach_toi_thieu),
      trang_thai: "Mở bán",
    };
    const saved = await performMutation(
      () => adminApi.createDeparture(body),
      () => {
        setCreatingDeparture(false);
        setForm({});
      },
    );
    if (saved) setNotice("Departure created.");
  }

  async function openTourEditor(id: number) {
    setBusy(true);
    setError("");
    setTourEditorId(null);
    try {
      const fresh = await adminApi.tour(id);
      setTours((rows) =>
        rows.map((tour) => (tour.ma_tour === id ? fresh : tour)),
      );
      setCreatingTour(false);
      setTourEditorId(id);
      setMapTourId(id);
      setSelectedDepartureId(null);
      setForm({});
    } catch (cause) {
      showRequestError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function selectDeparture(departure: DepartureAdmin) {
    setSelectedDepartureId(departure.ma_lkh);
    setMapTourId(departure.ma_tour);
    setForm({});
    setError("");
    try {
      const fresh = await adminApi.departure(departure.ma_lkh);
      setDepartures((rows) =>
        rows.map((row) => (row.ma_lkh === fresh.ma_lkh ? fresh : row)),
      );
    } catch (cause) {
      showRequestError(cause);
    }
  }

  async function saveDepartureEdits(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDeparture) return;
    const body: Record<string, string | number> = {};
    if (Object.hasOwn(form, "ngay_khoi_hanh"))
      body.ngay_khoi_hanh = form.ngay_khoi_hanh;
    if (Object.hasOwn(form, "so_cho_toi_da"))
      body.so_cho_toi_da = Number(form.so_cho_toi_da);
    if (Object.hasOwn(form, "so_khach_toi_thieu"))
      body.so_khach_toi_thieu = Number(form.so_khach_toi_thieu);
    const saved = await performMutation(
      () => adminApi.updateDeparture(selectedDeparture.ma_lkh, body),
      () => setForm({}),
    );
    if (saved) setNotice(`Departure #${selectedDeparture.ma_lkh} updated.`);
  }

  async function openBooking(id: number) {
    setBookingDetailLoading(true);
    setError("");
    setCancellation(null);
    setSelectedBooking(null);
    try {
      setSelectedBooking(await adminApi.booking(id));
    } catch (cause) {
      showRequestError(cause);
    } finally {
      setBookingDetailLoading(false);
    }
  }

  async function cancelBooking() {
    if (!selectedBooking) return;
    const accepted = window.confirm(
      "Cancel this booking? The server will change the booking status and calculate a refund amount. This endpoint does not create or report a refund transaction.",
    );
    if (!accepted) return;
    setBusy(true);
    setError("");
    setCancellation(null);
    try {
      const result = await adminApi.cancelBooking(selectedBooking.ma_booking);
      setCancellation(result);
      setSelectedBooking((current) =>
        current ? { ...current, trang_thai: result.trang_thai } : null,
      );
      await load();
      setSelectedBooking(await adminApi.booking(selectedBooking.ma_booking));
    } catch (cause) {
      showRequestError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function openGuideDeparture(id: number) {
    setGuideDetailLoading(true);
    setError("");
    setSelectedGuideDeparture(null);
    try {
      setSelectedGuideDeparture(await adminApi.guideDeparture(id));
    } catch (cause) {
      showRequestError(cause);
    } finally {
      setGuideDetailLoading(false);
    }
  }

  async function updateGuideJourney(status: "Đang khởi hành" | "Hoàn thành") {
    if (!selectedGuideDeparture) return;
    const updated = await performMutation(() =>
      adminApi.updateGuideStatus(selectedGuideDeparture.ma_lkh, status),
    );
    if (updated) {
      const refreshed = await adminApi.guideDeparture(
        selectedGuideDeparture.ma_lkh,
      );
      setSelectedGuideDeparture(refreshed);
      setNotice(`Departure status changed to ${status}.`);
    }
  }

  async function loadReport(
    kind: Exclude<NonNullable<ReportView>["kind"], "overview">,
  ) {
    setLoading(true);
    setError("");
    setReport(null);
    try {
      if (kind === "revenue")
        setReport({ kind, data: await adminApi.revenue() });
      if (kind === "occupancy")
        setReport({ kind, data: await adminApi.occupancy() });
      if (kind === "bookings")
        setReport({ kind, data: await adminApi.bookingSummary() });
    } catch (cause) {
      showRequestError(cause);
    } finally {
      setLoading(false);
    }
  }

  if (!adminToken || !adminRole) {
    return (
      <main className="admin-login">
        <p className="eyebrow">FIELDWORK · STAFF ACCESS</p>
        <h1>Admin sign in</h1>
        <p>Sign in with the username and password for your internal account.</p>
        <form onSubmit={(event) => void submitLogin(event)}>
          <label>
            Username
            <input
              autoComplete="username"
              required
              value={login.username}
              onChange={(event) =>
                setLogin({ ...login, username: event.target.value })
              }
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={login.password}
              onChange={(event) =>
                setLogin({ ...login, password: event.target.value })
              }
            />
          </label>
          {error && (
            <div className="admin-error" role="alert">
              {error}
            </div>
          )}
          <button className="primary-button" type="submit" disabled={loginBusy}>
            {loginBusy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </main>
    );
  }

  const tourRows = tours.filter((tour) => {
    const matchesText = `${tour.ten_tour} ${tour.diem_den}`
      .toLocaleLowerCase()
      .includes(query.toLocaleLowerCase());
    const matchesStatus =
      tourStatusFilter === "all" || tour.trang_thai === tourStatusFilter;
    const matchesDestination =
      tourDestinationFilter === "all" ||
      tour.diem_den === tourDestinationFilter;
    return matchesText && matchesStatus && matchesDestination;
  });
  const departureRows = departures.filter((departure) => {
    const tour = tours.find((row) => row.ma_tour === departure.ma_tour);
    const matchesQuery =
      `${tour?.ten_tour || ""} ${tour?.diem_den || ""} ${departure.ma_lkh}`
        .toLocaleLowerCase()
        .includes(departureQuery.toLocaleLowerCase());
    const matchesTour =
      departureTourFilter === "all" ||
      departure.ma_tour === Number(departureTourFilter);
    const matchesStatus =
      departureStatusFilter === "all" ||
      departure.trang_thai === departureStatusFilter;
    const departureDate = departure.ngay_khoi_hanh.slice(0, 10);
    const matchesFrom =
      !departureDateFrom || departureDate >= departureDateFrom;
    const matchesTo = !departureDateTo || departureDate <= departureDateTo;
    return (
      matchesQuery && matchesTour && matchesStatus && matchesFrom && matchesTo
    );
  });
  const assignmentRows = departures.filter((departure) =>
    ["Mở bán", "Đã chốt"].includes(departure.trang_thai),
  );
  const upcomingDepartures = departures.filter(
    (departure) =>
      departure.ngay_khoi_hanh >= localDateKey() &&
      !["Hoàn thành", "Đã hủy"].includes(departure.trang_thai),
  );
  const departuresDueForMinimumCheck = upcomingDepartures.filter(
    (departure) =>
      departure.trang_thai === "Mở bán" &&
      departure.ngay_khoi_hanh.slice(0, 10) <= localDateAfter(3) &&
      departure.so_cho_da_dat < departure.so_khach_toi_thieu,
  );
  const selectedDepartureTour = selectedDeparture
    ? tours.find((tour) => tour.ma_tour === selectedDeparture.ma_tour) || null
    : null;

  return (
    <div className="admin-shell">
      <aside className="admin-rail" aria-label="Admin navigation">
        <Link to="/" className="admin-logo" aria-label="Fieldwork home">
          F
        </Link>
        {accessibleSections.map((id) => (
          <button
            type="button"
            title={sectionLabels[id]}
            aria-label={sectionLabels[id]}
            aria-current={section === id ? "page" : undefined}
            className={section === id ? "active" : ""}
            onClick={() => changeSection(id)}
            key={id}
          >
            {sectionIcons[id]}
          </button>
        ))}
        <small>
          {adminRole === "Quản lý"
            ? "MANAGEMENT"
            : adminRole === "HDV" || adminRole === "Hướng dẫn viên"
              ? "GUIDE"
              : "OPS"}
        </small>
      </aside>

      <header className="admin-top">
        <b>FIELDWORK</b>
        <span>/</span>
        <span>{adminRole || "Staff workspace"}</span>
        <aside>
          {userName && <span className="admin-user-name">{userName}</span>}
          <button type="button" className="admin-logout" onClick={clearSession}>
            Sign out
          </button>
        </aside>
      </header>

      <main className="admin-main">
        <p className="eyebrow">
          {adminRole === "Quản lý"
            ? "MANAGEMENT"
            : adminRole === "HDV" || adminRole === "Hướng dẫn viên"
              ? "FIELD DESK"
              : "OPERATIONS"}
          {section !== "overview" &&
            ` / ${sectionLabels[section].toUpperCase()}`}
        </p>
        <h1>{sectionLabels[section]}</h1>
        {error && (
          <div className="admin-error" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="admin-notice" role="status">
            {notice}
          </div>
        )}
        {sectionLoading ? (
          <div className="admin-state" role="status">
            Loading {sectionLabels[section].toLowerCase()}…
          </div>
        ) : null}

        {!sectionLoading && section === "overview" && (
          <>
            <div className="admin-metrics">
              <div>
                <b>{upcomingDepartures.length}</b> upcoming departures
              </div>
              <div>
                <b>{departuresDueForMinimumCheck.length}</b> within 3 days below
                minimum
              </div>
              <div>
                <b>
                  {upcomingDepartures.reduce(
                    (total, departure) => total + departure.so_cho_da_dat,
                    0,
                  )
                    ? Math.round(
                        (100 *
                          upcomingDepartures.reduce(
                            (total, departure) =>
                              total + departure.so_cho_da_dat,
                            0,
                          )) /
                          Math.max(
                            1,
                            upcomingDepartures.reduce(
                              (total, departure) =>
                                total + departure.so_cho_toi_da,
                              0,
                            ),
                          ),
                      )
                    : 0}
                  %
                </b>
                seat utilization
              </div>
            </div>
            <div className="admin-map-workspace">
              <section className="admin-map-content">
                {upcomingDepartures.length ? (
                  <AdminRows
                    rows={upcomingDepartures}
                    tours={tours}
                    onSelect={(departure) => {
                      void selectDeparture(departure);
                      setSection("departures");
                    }}
                  />
                ) : error ? null : (
                  <div className="admin-empty">
                    No upcoming departures are available.
                  </div>
                )}
              </section>
              <aside className="admin-map-side">
                {mapTour ? (
                  <TourMap tour={mapTour} />
                ) : (
                  <div className="admin-map-empty">
                    Select a departure to view its tour’s stored destination
                    coordinates.
                  </div>
                )}
              </aside>
            </div>
            <p className="admin-note">
              The API returns the full departure list without date filters. This
              view shows future departures that are not completed or cancelled.
              The scheduled minimum-passenger check is not exposed here.
            </p>
          </>
        )}

        {!sectionLoading && section === "tours" && (
          <div className="admin-map-workspace">
            <section className="admin-map-content" aria-label="Tour management">
              <div className="admin-toolbar">
                <input
                  aria-label="Search tours"
                  placeholder="Search tour or destination"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
                <select
                  aria-label="Filter tours by status"
                  value={tourStatusFilter}
                  onChange={(event) => setTourStatusFilter(event.target.value)}
                >
                  <option value="all">All statuses</option>
                  {tourStatusOptions.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter tours by destination"
                  value={tourDestinationFilter}
                  onChange={(event) =>
                    setTourDestinationFilter(event.target.value)
                  }
                >
                  <option value="all">All destinations</option>
                  {[...new Set(tours.map((tour) => tour.diem_den))]
                    .sort()
                    .map((destination) => (
                      <option key={destination} value={destination}>
                        {destination}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setCreatingTour(true);
                    setTourEditorId(null);
                    setForm({});
                    setTourImage(null);
                  }}
                >
                  Create tour +
                </button>
              </div>

              {creatingTour && (
                <form
                  className="admin-form"
                  onSubmit={(event) => void saveNewTour(event)}
                >
                  <h2>Create tour</h2>
                  <TourFields form={form} setForm={setForm} />
                  <label>
                    Tour image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) =>
                        setTourImage(event.target.files?.[0] || null)
                      }
                    />
                  </label>
                  <div className="admin-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setCreatingTour(false);
                        setForm({});
                        setTourImage(null);
                      }}
                    >
                      Discard
                    </button>
                    <button type="submit" disabled={busy}>
                      {busy ? "Saving…" : "Save tour"}
                    </button>
                  </div>
                </form>
              )}

              {tourRows.length ? (
                <div className="admin-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Tour</th>
                        <th>Destination</th>
                        <th>Duration</th>
                        <th>Price</th>
                        <th>Status</th>
                        <th>Departures</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {tourRows.map((tour) => (
                        <tr
                          key={tour.ma_tour}
                          className={
                            mapTour?.ma_tour === tour.ma_tour ? "selected" : ""
                          }
                        >
                          <td>
                            <button
                              className="admin-row-link"
                              type="button"
                              onClick={() => {
                                setTourEditorId(null);
                                setSelectedDepartureId(null);
                                setMapTourSelection(tour.ma_tour);
                              }}
                            >
                              {tour.ten_tour}
                            </button>
                          </td>
                          <td>{tour.diem_den}</td>
                          <td>{tour.so_ngay} days</td>
                          <td>{money(tour.gia_nguoi_lon)}</td>
                          <td>
                            <StatusLabel value={tour.trang_thai} />
                          </td>
                          <td>
                            {
                              departures.filter(
                                (departure) =>
                                  departure.ma_tour === tour.ma_tour,
                              ).length
                            }
                          </td>
                          <td>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void openTourEditor(tour.ma_tour)}
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : error ? null : (
                <div className="admin-empty">No tours match these filters.</div>
              )}

              {selectedTour && (
                <form
                  className="admin-form"
                  onSubmit={(event) => void saveTourEdits(event)}
                >
                  <div className="admin-form-heading">
                    <h2>Edit {selectedTour.ten_tour}</h2>
                    <button
                      type="button"
                      onClick={() => {
                        setTourEditorId(null);
                        setForm({});
                      }}
                    >
                      Close
                    </button>
                  </div>
                  <TourFields
                    form={form}
                    setForm={setForm}
                    tour={selectedTour}
                  />
                  <label>
                    Tour image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) =>
                        setTourImage(event.target.files?.[0] || null)
                      }
                    />
                    {selectedTour.hinh_anh_url && (
                      <img
                        className="admin-tour-preview"
                        src={selectedTour.hinh_anh_url}
                        alt={selectedTour.ten_tour}
                      />
                    )}
                  </label>
                  <div className="admin-actions">
                    <button
                      type="button"
                      disabled={busy || !tourImage}
                      onClick={() =>
                        void (async () => {
                          if (!tourImage) return;
                          const image = tourImage;
                          const success = await performMutation(() =>
                            adminApi.uploadTourImage(
                              selectedTour.ma_tour,
                              image,
                            ),
                          );
                          if (success) {
                            setTourImage(null);
                            setNotice("Tour image uploaded.");
                          }
                        })()
                      }
                    >
                      Upload image
                    </button>
                    <button type="submit" disabled={busy}>
                      {busy ? "Saving…" : "Save changes"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (
                          !window.confirm(
                            `Delete “${selectedTour.ten_tour}”? Tours with departures cannot be deleted.`,
                          )
                        )
                          return;
                        void performMutation(
                          () => adminApi.deleteTour(selectedTour.ma_tour),
                          () => {
                            setTourEditorId(null);
                            setForm({});
                          },
                        );
                      }}
                    >
                      Delete tour
                    </button>
                  </div>
                </form>
              )}
            </section>
            <aside className="admin-map-side">
              {mapTour ? (
                <TourMap tour={mapTour} />
              ) : (
                <div className="admin-map-empty">
                  Select a tour to view its stored destination coordinates.
                </div>
              )}
            </aside>
          </div>
        )}

        {!sectionLoading && section === "departures" && (
          <div className="admin-map-workspace">
            <section
              className="admin-map-content"
              aria-label="Departure schedule management"
            >
              <div className="admin-toolbar admin-departure-toolbar">
                <input
                  aria-label="Search departures"
                  placeholder="Search tour or departure ID"
                  value={departureQuery}
                  onChange={(event) => setDepartureQuery(event.target.value)}
                />
                <select
                  aria-label="Filter departures by tour"
                  value={departureTourFilter}
                  onChange={(event) =>
                    setDepartureTourFilter(event.target.value)
                  }
                >
                  <option value="all">All tours</option>
                  {tours.map((tour) => (
                    <option key={tour.ma_tour} value={tour.ma_tour}>
                      {tour.ten_tour}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter departures by status"
                  value={departureStatusFilter}
                  onChange={(event) =>
                    setDepartureStatusFilter(event.target.value)
                  }
                >
                  <option value="all">All statuses</option>
                  {[
                    "Mở bán",
                    "Đã chốt",
                    "Đang khởi hành",
                    "Hoàn thành",
                    "Đã hủy",
                  ].map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
              <div className="admin-toolbar admin-departure-toolbar">
                <label>
                  From
                  <input
                    aria-label="Departure date from"
                    type="date"
                    value={departureDateFrom}
                    onChange={(event) =>
                      setDepartureDateFrom(event.target.value)
                    }
                  />
                </label>
                <label>
                  To
                  <input
                    aria-label="Departure date to"
                    type="date"
                    value={departureDateTo}
                    onChange={(event) => setDepartureDateTo(event.target.value)}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setCreatingDeparture(true);
                    setSelectedDepartureId(null);
                    setForm({});
                  }}
                >
                  Create departure +
                </button>
              </div>
              {creatingDeparture && (
                <form
                  className="admin-form"
                  onSubmit={(event) => void saveNewDeparture(event)}
                >
                  <h2>Create departure</h2>
                  <label>
                    Tour
                    <select
                      required
                      value={form.ma_tour || ""}
                      onChange={(event) =>
                        setForm({ ...form, ma_tour: event.target.value })
                      }
                    >
                      <option value="">Choose tour</option>
                      {tours.map((tour) => (
                        <option key={tour.ma_tour} value={tour.ma_tour}>
                          {tour.ten_tour}
                        </option>
                      ))}
                    </select>
                  </label>
                  {(
                    [
                      "ngay_khoi_hanh",
                      "so_cho_toi_da",
                      "so_khach_toi_thieu",
                    ] as const
                  ).map((key) => (
                    <label key={key}>
                      {fieldLabel(key)}
                      <input
                        required
                        type={key === "ngay_khoi_hanh" ? "date" : "number"}
                        min={key === "ngay_khoi_hanh" ? undefined : 1}
                        value={form[key] || ""}
                        onChange={(event) =>
                          setForm({ ...form, [key]: event.target.value })
                        }
                      />
                    </label>
                  ))}
                  <p className="admin-note">
                    New departures are created with status “Mở bán” and zero
                    booked seats.
                  </p>
                  <div className="admin-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setCreatingDeparture(false);
                        setForm({});
                      }}
                    >
                      Discard
                    </button>
                    <button type="submit" disabled={busy}>
                      {busy ? "Saving…" : "Save departure"}
                    </button>
                  </div>
                </form>
              )}
              {departureRows.length ? (
                <AdminRows
                  rows={departureRows}
                  tours={tours}
                  onSelect={(departure) => {
                    setCreatingDeparture(false);
                    void selectDeparture(departure);
                  }}
                />
              ) : error ? null : (
                <div className="admin-empty">
                  No departures match these filters.
                </div>
              )}
              {selectedDeparture && (
                <div className="admin-detail">
                  <div className="admin-form-heading">
                    <h2>
                      {selectedDepartureTour?.ten_tour ||
                        `Tour #${selectedDeparture.ma_tour}`}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDepartureId(null);
                        setForm({});
                      }}
                    >
                      Close
                    </button>
                  </div>
                  <p>
                    {dateLabel(selectedDeparture.ngay_khoi_hanh)} ·{" "}
                    {selectedDeparture.so_cho_da_dat}/
                    {selectedDeparture.so_cho_toi_da} seats booked ·{" "}
                    <StatusLabel value={selectedDeparture.trang_thai} />
                  </p>
                  <p>
                    Minimum passengers: {selectedDeparture.so_khach_toi_thieu}
                  </p>
                  <form onSubmit={(event) => void saveDepartureEdits(event)}>
                    <label>
                      {fieldLabel("ngay_khoi_hanh")}
                      <input
                        type="date"
                        value={
                          form.ngay_khoi_hanh ??
                          selectedDeparture.ngay_khoi_hanh
                        }
                        onChange={(event) =>
                          setForm({
                            ...form,
                            ngay_khoi_hanh: event.target.value,
                          })
                        }
                      />
                    </label>
                    <label>
                      {fieldLabel("so_cho_toi_da")}
                      <input
                        type="number"
                        min={selectedDeparture.so_cho_da_dat}
                        value={
                          form.so_cho_toi_da ??
                          String(selectedDeparture.so_cho_toi_da)
                        }
                        onChange={(event) =>
                          setForm({
                            ...form,
                            so_cho_toi_da: event.target.value,
                          })
                        }
                      />
                    </label>
                    <label>
                      {fieldLabel("so_khach_toi_thieu")}
                      <input
                        type="number"
                        min="1"
                        max={
                          form.so_cho_toi_da || selectedDeparture.so_cho_toi_da
                        }
                        value={
                          form.so_khach_toi_thieu ??
                          String(selectedDeparture.so_khach_toi_thieu)
                        }
                        onChange={(event) =>
                          setForm({
                            ...form,
                            so_khach_toi_thieu: event.target.value,
                          })
                        }
                      />
                    </label>
                    <button type="submit" disabled={busy}>
                      {busy ? "Saving…" : "Save schedule details"}
                    </button>
                  </form>
                  <p className="admin-note">
                    Status is shown from the server. The current PATCH handler
                    does not run the booking cancellation and refund flow
                    required when a departure is cancelled, so this page does
                    not edit departure status.
                  </p>
                </div>
              )}
            </section>
            <aside className="admin-map-side">
              {mapTour ? (
                <TourMap tour={mapTour} />
              ) : (
                <div className="admin-map-empty">
                  Select a departure to view its tour’s stored destination
                  coordinates.
                </div>
              )}
            </aside>
          </div>
        )}

        {!sectionLoading && section === "bookings" && (
          <>
            <div className="admin-toolbar">
              <input
                aria-label="Search bookings"
                placeholder="Search booking ID or status"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    if (query === appliedBookingQuery) void load(query);
                    else setAppliedBookingQuery(query);
                  }
                }}
              />
              <button
                type="button"
                onClick={() => {
                  if (query === appliedBookingQuery) void load(query);
                  else setAppliedBookingQuery(query);
                }}
              >
                Search bookings
              </button>
            </div>
            {bookings.length ? (
              <div className="admin-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Booking ID</th>
                      <th>Customer ID</th>
                      <th>Departure ID</th>
                      <th>Guests</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((booking) => (
                      <tr key={booking.ma_booking}>
                        <td>#{booking.ma_booking}</td>
                        <td>#{booking.ma_nd}</td>
                        <td>#{booking.ma_lkh}</td>
                        <td>
                          {booking.so_luong_nguoi_lon + booking.so_luong_tre_em}
                        </td>
                        <td>{money(booking.tong_tien)}</td>
                        <td>
                          <StatusLabel value={booking.trang_thai} />
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => void openBooking(booking.ma_booking)}
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : error ? null : (
              <div className="admin-empty">No bookings match this search.</div>
            )}
            <p className="admin-note">
              The booking responses provide customer and departure IDs,
              passenger counts, total, and status. They do not include customer
              contact, tour names, payment records, refund records, or a
              cancellation quote.
            </p>
            {bookingDetailLoading && (
              <div className="admin-state">Loading booking details…</div>
            )}
            {selectedBooking && (
              <section
                className="admin-detail"
                aria-label={`Booking ${selectedBooking.ma_booking} details`}
              >
                <div className="admin-form-heading">
                  <h2>Booking #{selectedBooking.ma_booking}</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBooking(null);
                      setCancellation(null);
                    }}
                  >
                    Close
                  </button>
                </div>
                <dl className="admin-definition-list">
                  <dt>Customer ID</dt>
                  <dd>#{selectedBooking.ma_nd}</dd>
                  <dt>Departure ID</dt>
                  <dd>#{selectedBooking.ma_lkh}</dd>
                  <dt>Booked at</dt>
                  <dd>
                    {new Date(selectedBooking.thoi_diem_dat).toLocaleString(
                      "vi-VN",
                    )}
                  </dd>
                  <dt>Adults</dt>
                  <dd>{selectedBooking.so_luong_nguoi_lon}</dd>
                  <dt>Children</dt>
                  <dd>{selectedBooking.so_luong_tre_em}</dd>
                  <dt>Total</dt>
                  <dd>{money(selectedBooking.tong_tien)}</dd>
                  <dt>Booking status</dt>
                  <dd>
                    <StatusLabel value={selectedBooking.trang_thai} />
                  </dd>
                </dl>
                {cancellation && (
                  <div className="admin-notice" role="status">
                    Booking cancelled. The server calculated{" "}
                    {cancellation.refund_percentage}% and{" "}
                    {money(cancellation.refund_amount)} as the refund amount. No
                    refund transaction status is returned.
                  </div>
                )}
                {["Chờ thanh toán", "Đã xác nhận"].includes(
                  selectedBooking.trang_thai,
                ) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void cancelBooking()}
                  >
                    {busy ? "Cancelling…" : "Cancel booking"}
                  </button>
                )}
                <p className="admin-note">
                  Cancellation is checked by the server. The endpoint changes
                  booking status and releases seats, but does not create a
                  payment refund transaction or provide a pre-cancellation
                  quote.
                </p>
              </section>
            )}
          </>
        )}

        {!sectionLoading && section === "assignments" && (
          <div className="admin-map-workspace">
            <section className="admin-map-content">
              {assignmentRows.length ? (
                <AdminRows
                  rows={assignmentRows}
                  tours={tours}
                  onSelect={(departure) => {
                    void selectDeparture(departure);
                  }}
                />
              ) : error ? null : (
                <div className="admin-empty">
                  No “Mở bán” or “Đã chốt” departures are available for
                  assignment.
                </div>
              )}
              {selectedDeparture && (
                <AssignmentPanel
                  key={selectedDeparture.ma_lkh}
                  departure={selectedDeparture}
                  busy={busy}
                  onError={setError}
                  onSave={async (body) => {
                    let result: AssignmentState | null = null;
                    const saved = await performMutation(async () => {
                      result = await adminApi.updateAssignments(
                        selectedDeparture.ma_lkh,
                        body,
                      );
                      return result;
                    });
                    return saved ? result : null;
                  }}
                />
              )}
            </section>
            <aside className="admin-map-side">
              {mapTour ? (
                <TourMap tour={mapTour} />
              ) : (
                <div className="admin-map-empty">
                  Select a departure to view its tour’s stored destination
                  coordinates.
                </div>
              )}
            </aside>
          </div>
        )}

        {!sectionLoading && section === "guide" && (
          <>
            {guideRows.length ? (
              <div className="admin-guide-layout">
                <div className="admin-cards">
                  {guideRows.map((departure) => (
                    <article key={departure.ma_lkh}>
                      <small>
                        {dateLabel(departure.ngay_khoi_hanh)} · Departure #
                        {departure.ma_lkh}
                      </small>
                      <h2>{departure.tour_name}</h2>
                      <p>
                        {departure.destination} · {departure.so_cho_da_dat}/
                        {departure.so_cho_toi_da} seats
                      </p>
                      <StatusLabel value={departure.trang_thai} />
                      <button
                        type="button"
                        onClick={() =>
                          void openGuideDeparture(departure.ma_lkh)
                        }
                      >
                        Open assigned tour
                      </button>
                    </article>
                  ))}
                </div>
                {guideDetailLoading && (
                  <div className="admin-state">Loading assigned departure…</div>
                )}
                {selectedGuideDeparture && (
                  <GuideDepartureDetail
                    departure={selectedGuideDeparture}
                    busy={busy}
                    onStatus={(status) => void updateGuideJourney(status)}
                    onClose={() => setSelectedGuideDeparture(null)}
                  />
                )}
              </div>
            ) : error ? null : (
              <div className="admin-empty">
                No departures are assigned to this guide account.
              </div>
            )}
            <p className="admin-note">
              The guide endpoints return tour name and destination, but no tour
              coordinates, route stops, vehicle details, or passenger list. The
              map shown in the design reference cannot be populated from this
              response.
            </p>
          </>
        )}

        {!sectionLoading && section === "reports" && (
          <ReportsPanel
            report={report}
            loading={loading}
            onLoad={(kind) => void loadReport(kind)}
          />
        )}
      </main>
    </div>
  );

  function setMapTourSelection(tourId: number) {
    setTourEditorId(null);
    setSelectedDepartureId(null);
    setMapTourId(tourId);
  }
}

function TourFields({
  form,
  setForm,
  tour,
}: {
  form: Record<string, string>;
  setForm: (next: Record<string, string>) => void;
  tour?: TourAdmin;
}) {
  const fields: Array<{
    key: keyof TourCreate;
    type: string;
    min?: string;
    step?: string;
  }> = [
    { key: "ten_tour", type: "text" },
    { key: "diem_den", type: "text" },
    { key: "so_ngay", type: "number", min: "1" },
    { key: "gia_nguoi_lon", type: "number", min: "1", step: "1000" },
    { key: "vi_do", type: "number", min: "-90", step: "any" },
    { key: "kinh_do", type: "number", min: "-180", step: "any" },
  ];
  return (
    <>
      {fields.map(({ key, type, min, step }) => {
        const value = form[key] ?? (tour ? String(tour[key] ?? "") : "");
        const max =
          key === "vi_do" ? "90" : key === "kinh_do" ? "180" : undefined;
        return (
          <label key={key}>
            {fieldLabel(key)}
            <input
              required={!tour}
              type={type}
              min={min}
              max={max}
              step={step}
              value={value}
              onChange={(event) =>
                setForm({ ...form, [key]: event.target.value })
              }
            />
            {key === "gia_nguoi_lon" && (
              <small>
                {value && Number(value) > 0
                  ? money(value)
                  : "Enter the adult price in VND."}
              </small>
            )}
          </label>
        );
      })}
      <label>
        {fieldLabel("mo_ta")}
        <textarea
          rows={6}
          value={form.mo_ta ?? (tour?.mo_ta || "")}
          onChange={(event) => setForm({ ...form, mo_ta: event.target.value })}
        />
      </label>
      {tour && (
        <label>
          {fieldLabel("trang_thai")}
          <select
            value={form.trang_thai ?? tour.trang_thai}
            onChange={(event) =>
              setForm({ ...form, trang_thai: event.target.value })
            }
          >
            {tourStatusOptions.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

function StatusLabel({ value }: { value: string }) {
  return <span className="admin-status">{value}</span>;
}

function AdminRows({
  rows,
  tours,
  onSelect,
}: {
  rows: DepartureAdmin[];
  tours: TourAdmin[];
  onSelect: (departure: DepartureAdmin) => void;
}) {
  return (
    <div className="admin-rows">
      {rows.map((departure) => (
        <button
          type="button"
          key={departure.ma_lkh}
          onClick={() => onSelect(departure)}
        >
          <small>
            DEPARTURE #{departure.ma_lkh} ·{" "}
            {dateLabel(departure.ngay_khoi_hanh)}
          </small>
          <strong>
            {tours.find((tour) => tour.ma_tour === departure.ma_tour)
              ?.ten_tour || `Tour #${departure.ma_tour}`}
          </strong>
          <span>
            {departure.so_cho_da_dat}/{departure.so_cho_toi_da} booked ·{" "}
            {departure.trang_thai}
          </span>
        </button>
      ))}
    </div>
  );
}

function AssignmentPanel({
  departure,
  busy,
  onSave,
  onError,
}: {
  departure: DepartureAdmin;
  busy: boolean;
  onSave: (body: AssignmentUpdate) => Promise<AssignmentState | null>;
  onError: (message: string) => void;
}) {
  const [guides, setGuides] = useState("");
  const [vehicles, setVehicles] = useState("");
  const [current, setCurrent] = useState<AssignmentState | null>(null);
  const [loading, setLoading] = useState(true);
  const [capacityWarning, setCapacityWarning] = useState(false);
  useEffect(() => {
    let active = true;
    adminApi
      .assignments(departure.ma_lkh)
      .then((result) => {
        if (!active) return;
        setCurrent(result);
        setGuides(result.guide_ids.join(", "));
        setVehicles(result.vehicle_ids.join(", "));
      })
      .catch((cause: unknown) => {
        if (active) onError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [departure.ma_lkh, onError]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const guideIds = positiveIdList(guides);
    const vehicleIds = positiveIdList(vehicles);
    if (!guideIds || !vehicleIds) {
      onError("Enter comma-separated positive IDs without duplicates.");
      return;
    }
    if (
      (current?.guide_ids.length || current?.vehicle_ids.length) &&
      !window.confirm(
        "Saving replaces all guide and vehicle assignments for this departure. Continue?",
      )
    )
      return;
    onError("");
    setCapacityWarning(false);
    const result = await onSave({
      guide_ids: guideIds,
      vehicle_ids: vehicleIds,
    });
    if (result) {
      setCurrent(result);
      setGuides(result.guide_ids.join(", "));
      setVehicles(result.vehicle_ids.join(", "));
      setCapacityWarning(result.capacity_warning);
    }
  }

  if (loading) return <div className="admin-state">Loading assignments…</div>;
  return (
    <form className="admin-form" onSubmit={(event) => void submit(event)}>
      <h2>Assignments · departure #{departure.ma_lkh}</h2>
      <label>
        Guide IDs
        <input
          inputMode="numeric"
          placeholder="Example: 2, 5"
          value={guides}
          onChange={(event) => setGuides(event.target.value)}
        />
      </label>
      <label>
        Vehicle IDs
        <input
          inputMode="numeric"
          placeholder="Example: 1"
          value={vehicles}
          onChange={(event) => setVehicles(event.target.value)}
        />
      </label>
      <p className="admin-note">
        The API accepts IDs and returns current IDs. It provides no guide or
        vehicle catalog, active status, availability list, or role field, so the
        page cannot offer verified resource choices.
      </p>
      {capacityWarning && (
        <p className="admin-error" role="alert">
          The server saved these assignments, then reported that vehicle
          capacity is below the booked seat count. The API does not support a
          confirmation before saving.
        </p>
      )}
      <button type="submit" disabled={busy}>
        {busy ? "Saving…" : "Save assignments"}
      </button>
    </form>
  );
}

function GuideDepartureDetail({
  departure,
  busy,
  onStatus,
  onClose,
}: {
  departure: GuideDeparture;
  busy: boolean;
  onStatus: (status: "Đang khởi hành" | "Hoàn thành") => void;
  onClose: () => void;
}) {
  return (
    <section
      className="admin-detail"
      aria-label={`Departure ${departure.ma_lkh} details`}
    >
      <div className="admin-form-heading">
        <h2>{departure.tour_name}</h2>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      <p>
        Departure #{departure.ma_lkh} · {departure.destination} ·{" "}
        {dateLabel(departure.ngay_khoi_hanh)}
      </p>
      <p>
        {departure.so_cho_da_dat}/{departure.so_cho_toi_da} seats ·{" "}
        <StatusLabel value={departure.trang_thai} />
      </p>
      {departure.trang_thai === "Đã chốt" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onStatus("Đang khởi hành")}
        >
          {busy ? "Updating…" : "Start journey"}
        </button>
      )}
      {departure.trang_thai === "Đang khởi hành" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onStatus("Hoàn thành")}
        >
          {busy ? "Updating…" : "Complete journey"}
        </button>
      )}
      <p className="admin-note">
        The update is checked against the signed-in guide’s assignments and the
        allowed status transition by the backend.
      </p>
    </section>
  );
}

function ReportsPanel({
  report,
  loading,
  onLoad,
}: {
  report: ReportView;
  loading: boolean;
  onLoad: (kind: "revenue" | "occupancy" | "bookings") => void;
}) {
  return (
    <>
      <div
        className="admin-toolbar admin-report-tabs"
        role="group"
        aria-label="Management reports"
      >
        <button
          type="button"
          disabled={loading}
          onClick={() => onLoad("revenue")}
        >
          Revenue
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={() => onLoad("occupancy")}
        >
          Occupancy
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={() => onLoad("bookings")}
        >
          Booking summary
        </button>
      </div>
      {loading && <div className="admin-state">Loading report…</div>}
      {!loading && report?.kind === "overview" && (
        <div className="admin-metrics">
          <Metric value={money(report.data.net_revenue)} label="Net revenue" />
          <Metric
            value={String(report.data.confirmed_bookings)}
            label="Confirmed bookings"
          />
          <Metric
            value={String(report.data.completed_bookings)}
            label="Completed bookings"
          />
          <Metric
            value={String(report.data.total_departures)}
            label="Departures"
          />
        </div>
      )}
      {!loading && report?.kind === "revenue" && (
        <div className="admin-metrics">
          <Metric
            value={money(report.data.successful_payments)}
            label="Successful payments"
          />
          <Metric
            value={money(report.data.successful_refunds)}
            label="Successful refunds"
          />
          <Metric value={money(report.data.net_revenue)} label="Net revenue" />
        </div>
      )}
      {!loading && report?.kind === "bookings" && (
        <div className="admin-metrics">
          <Metric
            value={String(report.data.confirmed)}
            label="Confirmed bookings"
          />
          <Metric
            value={String(report.data.completed)}
            label="Completed bookings"
          />
        </div>
      )}
      {!loading &&
        report?.kind === "occupancy" &&
        (report.data.length ? (
          <div className="admin-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Departure</th>
                  <th>Tour ID</th>
                  <th>Date</th>
                  <th>Seats booked</th>
                  <th>Maximum seats</th>
                  <th>Occupancy</th>
                </tr>
              </thead>
              <tbody>
                {report.data.map((row) => (
                  <tr key={row.ma_lkh}>
                    <td>#{row.ma_lkh}</td>
                    <td>#{row.ma_tour}</td>
                    <td>{dateLabel(row.ngay_khoi_hanh)}</td>
                    <td>{row.booked_seats}</td>
                    <td>{row.maximum_seats}</td>
                    <td>
                      {Number(row.occupancy_rate).toLocaleString("vi-VN", {
                        maximumFractionDigits: 1,
                      })}
                      %
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="admin-empty">No occupancy rows were returned.</div>
        ))}
      <p className="admin-note">
        These endpoints return system-wide totals. They do not accept the
        date-range or tour filters described for UC11, and occupancy rows
        include tour IDs rather than tour names.
      </p>
    </>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <b>{value}</b> {label}
    </div>
  );
}
