import { Link, useParams } from "react-router-dom";
import { useTour } from "../hooks/useTours";
import { apiMessage } from "../api/client";
import { dateLabel, money } from "../lib/format";
import { ErrorState, LoadingState } from "../components/StateView";
import { TourMap } from "../components/TourMap";

export function TourDetailPage() {
  const { tourId } = useParams();
  const query = useTour(tourId);
  if (query.isLoading) return <LoadingState />;
  if (query.isError || !query.data)
    return (
      <ErrorState message={apiMessage(query.error, "Không tìm thấy tour")} />
    );
  const tour = query.data;
  return (
    <div className="detail-page">
      <div className="breadcrumb">
        <Link to="/">Khám phá</Link>
        <span>/</span>
        {tour.diem_den}
      </div>
      <div className="detail-layout">
        <section className="detail-content">
          <div className="detail-kicker">
            <span>TOUR 0{tour.ma_tour}</span>
            <span>{tour.so_ngay} NGÀY</span>
          </div>
          <h1>{tour.ten_tour}</h1>
          <p className="lead">{tour.mo_ta}</p>
          <div className="detail-image">
            {tour.hinh_anh_url && (
              <img src={tour.hinh_anh_url} alt={tour.ten_tour} />
            )}
            <div className="image-location">{tour.diem_den}</div>
          </div>
          <div className="price-row">
            <div>
              <span className="label">GIÁ NGƯỜI LỚN</span>
              <strong>{money(tour.gia_nguoi_lon)}</strong>
            </div>
            <span className="muted">Trẻ em tính 70% giá người lớn</span>
          </div>
        </section>
        <aside className="detail-aside">
          <TourMap tour={tour} />
          <div className="departure-panel">
            <div className="panel-title">
              <div>
                <span className="eyebrow">CHỌN LỊCH KHỞI HÀNH</span>
                <h2>Sẵn sàng lên đường?</h2>
              </div>
              <span className="availability-mark">● Còn chỗ</span>
            </div>
            {tour.departures.length === 0 ? (
              <p className="muted">Chưa có lịch khởi hành còn chỗ.</p>
            ) : (
              <div className="departure-list">
                {tour.departures.map((departure) => (
                  <div className="departure-row" key={departure.ma_lkh}>
                    <div>
                      <strong>{dateLabel(departure.ngay_khoi_hanh)}</strong>
                      <span>{departure.trang_thai}</span>
                    </div>
                    <div className="seats">
                      <b>{departure.so_cho_con_lai}</b>
                      <span>chỗ trống</span>
                    </div>
                    <Link
                      className="small-button"
                      to={`/bookings/new?departure=${departure.ma_lkh}&tour=${tour.ma_tour}`}
                    >
                      Chọn
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
