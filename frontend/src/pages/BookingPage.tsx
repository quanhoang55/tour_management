import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTour } from "../hooks/useTours";
import { useCreateBooking } from "../hooks/useBooking";
import { apiMessage } from "../api/client";
import { dateLabel, money } from "../lib/format";

export function BookingPage() {
  const [params] = useSearchParams();
  const tourQuery = useTour(params.get("tour") || undefined);
  const departureId = Number(params.get("departure"));
  const departure = tourQuery.data?.departures.find(
    (item) => item.ma_lkh === departureId,
  );
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const mutation = useCreateBooking();
  const adultPrice = Number(tourQuery.data?.gia_nguoi_lon || 0);
  const childPrice = Math.round((adultPrice * 0.7) / 1000) * 1000;
  const total = useMemo(
    () => adults * adultPrice + children * childPrice,
    [adults, children, adultPrice, childPrice],
  );
  if (mutation.isSuccess)
    return (
      <div className="center-page">
        <div className="success-card">
          <span className="success-icon">✓</span>
          <p className="eyebrow">BOOKING RECEIVED</p>
          <h1>Đã giữ chỗ.</h1>
          <p>
            Chỗ của bạn được giữ trong 15 phút. Hoàn tất thanh toán để xác nhận
            hành trình.
          </p>
          <div className="booking-code">
            MÃ ĐẶT CHỖ <strong>#{mutation.data.ma_booking}</strong>
          </div>
          <div className="hold-box">
            Hạn giữ chỗ
            <br />
            <strong>
              {new Date(mutation.data.han_giu_cho).toLocaleTimeString("vi-VN", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </strong>
          </div>
          <Link className="primary-button" to="/dashboard">
            Xem đặt chỗ của tôi
          </Link>
        </div>
      </div>
    );
  if (tourQuery.isLoading)
    return (
      <div className="center-page">
        <div className="state-card">Đang chuẩn bị biểu mẫu...</div>
      </div>
    );
  if (!tourQuery.data || !departure)
    return (
      <div className="center-page">
        <div className="state-card error-state">
          Lịch khởi hành không tồn tại.
        </div>
      </div>
    );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate({
      ma_lkh: departure.ma_lkh,
      so_luong_nguoi_lon: adults,
      so_luong_tre_em: children,
    });
  };
  return (
    <div className="booking-page">
      <div className="booking-steps"><span className="active"><b>1</b> Details</span><i /><span><b>2</b> Payment</span><i /><span><b>3</b> Confirmation</span></div>
      <div className="breadcrumb">
        <Link to={`/tours/${tourQuery.data.ma_tour}`}>Back to tour</Link>
        <span>/</span>Booking
      </div>
      <div className="booking-layout">
        <form className="booking-form" onSubmit={submit}>
          <p className="eyebrow">STEP 1 OF 3&nbsp; / &nbsp;TRAVELER DETAILS</p>
          <h1>Reserve your seats.</h1>
          <p className="lead">{tourQuery.data.ten_tour}</p>
          <div className="form-section">
            <label>
              NGÀY KHỞI HÀNH
              <div className="readonly-field">
                {dateLabel(departure.ngay_khoi_hanh)}{" "}
                <span>{departure.so_cho_con_lai} chỗ còn lại</span>
              </div>
            </label>
            <div className="quantity-grid">
              <label>
                NGƯỜI LỚN{" "}
                <Quantity value={adults} min={1} onChange={setAdults} />
                <small>{money(adultPrice)} / người</small>
              </label>
              <label>
                TRẺ EM{" "}
                <Quantity value={children} min={0} onChange={setChildren} />
                <small>{money(childPrice)} / người</small>
              </label>
            </div>
          </div>
          {mutation.isError && (
            <div className="form-error">{apiMessage(mutation.error)}</div>
          )}
          <button
            className="primary-button"
            type="submit"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Đang giữ chỗ..." : "Xác nhận đặt chỗ ↗"}
          </button>
          <p className="fine-print">
            Bằng việc tiếp tục, bạn đồng ý với điều khoản đặt tour. Giá và số
            chỗ được xác nhận bởi máy chủ.
          </p>
        </form>
        <aside className="summary-card">
          <p className="eyebrow">TÓM TẮT</p>
          <h2>{tourQuery.data.diem_den}</h2>
          <div className="summary-line">
            <span>Người lớn × {adults}</span>
            <b>{money(adults * adultPrice)}</b>
          </div>
          <div className="summary-line">
            <span>Trẻ em × {children}</span>
            <b>{money(children * childPrice)}</b>
          </div>
          <div className="summary-total">
            <span>TỔNG CỘNG</span>
            <strong>{money(total)}</strong>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Quantity({
  value,
  min,
  onChange,
}: {
  value: number;
  min: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="quantity">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))}>
        −
      </button>
      <strong>{value}</strong>
      <button type="button" onClick={() => onChange(value + 1)}>
        ＋
      </button>
    </div>
  );
}
