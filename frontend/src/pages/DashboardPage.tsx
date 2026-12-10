import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useMyBookings, usePayBooking } from "../hooks/useBooking";
import { apiMessage } from "../api/client";
import { dateLabel, money } from "../lib/format";

const tabs = ["Đặt chỗ của tôi", "Thông báo", "Tài khoản"];
export function DashboardPage() {
  const [tab, setTab] = useState(tabs[0]);
  const { session, signIn } = useAuth();
  const hasAdminSession = Boolean(localStorage.getItem("fieldwork_admin_token"));
  const bookings = useMyBookings();
  const payMutation = usePayBooking();
  const queryClient = useQueryClient();
  const [expandedBookingId, setExpandedBookingId] = useState<number | null>(null);
  const displayName = session?.user.user_metadata?.full_name || session?.user.email || "bạn";
  return (
    <div className="dashboard-page">
      <div className="dashboard-head">
        <div>
          <p className="eyebrow">CUSTOMER SPACE</p>
          <h1>Xin chào, {displayName.split(" ")[0]}.</h1>
          <p className="lead">
            Quản lý hành trình và thông tin cá nhân của bạn.
          </p>
        </div>
        <div className="profile-badge">{displayName[0]?.toUpperCase() || "U"}</div>
      </div>
      <div className="dashboard-tabs">
        {tabs.map((item) => (
          <button
            className={tab === item ? "active" : ""}
            onClick={() => setTab(item)}
            key={item}
          >
            {item}
          </button>
        ))}
      </div>
      {tab === tabs[0] && (
        !session && !hasAdminSession ? <div className="dashboard-empty">
          <span className="empty-symbol">◎</span><h2>Đăng nhập để xem đặt chỗ</h2>
          <p>Đăng nhập bằng Google để xem các hành trình của bạn.</p>
          <button className="primary-button" onClick={() => void signIn()}>Đăng nhập Google</button>
        </div> : bookings.isLoading ? <div className="dashboard-empty"><p>Đang tải đặt chỗ...</p></div> : bookings.isError ? <div className="dashboard-empty error-state"><h2>Không tải được đặt chỗ</h2><p>{apiMessage(bookings.error)}</p></div> : bookings.data?.length === 0 ? <div className="dashboard-empty">
          <span className="empty-symbol">○</span><h2>Chưa có đặt chỗ</h2><p>Những hành trình bạn đặt sẽ xuất hiện ở đây.</p>
          <Link className="primary-button" to="/">Khám phá tour</Link>
        </div> : <div className="booking-list">{bookings.data?.map((booking) => {
          const expanded = expandedBookingId === booking.ma_booking;
          const paid = booking.trang_thai === "Đã xác nhận" || booking.trang_thai === "Hoàn thành";
          return <article className={`booking-card ${expanded ? "expanded" : ""}`} key={booking.ma_booking}>
            <button className="booking-card-toggle" type="button" onClick={() => setExpandedBookingId(expanded ? null : booking.ma_booking)} aria-expanded={expanded}>
              <div><p className="eyebrow">BOOKING #{booking.ma_booking}</p><h2>{booking.ten_tour}</h2><p className="muted">{booking.diem_den} · {dateLabel(booking.ngay_khoi_hanh)}</p></div>
              <div className="booking-card-meta"><span className="status-pill">{booking.trang_thai}</span><strong>{money(booking.tong_tien)}</strong><small>{booking.so_luong_nguoi_lon + booking.so_luong_tre_em} khách</small></div>
            </button>
            {expanded && <div className="booking-card-details">
              <div><span className="muted">Hạn giữ chỗ</span><strong>{new Date(booking.han_giu_cho).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</strong></div>
              <div><span className="muted">Thanh toán</span><strong>{paid ? "Đã thanh toán" : "Chưa thanh toán"}</strong></div>
              {!paid && booking.trang_thai === "Chờ thanh toán" && <button className="primary-button dashboard-pay-button" type="button" disabled={payMutation.isPending} onClick={() => payMutation.mutate(booking.ma_booking, { onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["bookings", "me"] }) })}>
                {payMutation.isPending && payMutation.variables === booking.ma_booking ? "Đang xử lý…" : "Thanh toán (demo)"}
              </button>}
              {paid && <span className="payment-success">Thanh toán thành công</span>}
              {payMutation.isError && payMutation.variables === booking.ma_booking && <p className="form-error">{apiMessage(payMutation.error)}</p>}
              <p className="payment-demo-note">Demo thanh toán. Không kết nối ngân hàng thật.</p>
            </div>}
          </article>;
        })}</div>
      )}
      {tab === tabs[1] && (
        <div className="dashboard-empty">
          <span className="empty-symbol">✦</span>
          <h2>Thông báo</h2>
          <p>Tính năng thông báo sẽ sẵn sàng khi backend được kết nối.</p>
          <span className="placeholder-tag">COMING SOON</span>
        </div>
      )}
      {tab === tabs[2] && (
        <div className="account-panel">
          <div className="profile-large">Q</div>
          <div>
            <p className="eyebrow">PROFILE</p>
            <h2>Tài khoản khách hàng</h2>
            <p className="muted">
              API hồ sơ khách hàng chưa có trong backend hiện tại.
            </p>
          </div>
          <span className="placeholder-tag">COMING SOON</span>
        </div>
      )}
    </div>
  );
}
