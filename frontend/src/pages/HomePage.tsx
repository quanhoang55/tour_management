import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { useTours } from "../hooks/useTours";
import { apiMessage } from "../api/client";
import { money } from "../lib/format";
import { ErrorState, LoadingState, EmptyState } from "../components/StateView";

export function HomePage() {
  const [search, setSearch] = useState("");
  const [submitted, setSubmitted] = useState("");
  const query = useTours({ q: submitted || undefined });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(search.trim());
  };
  return (
    <>
      <div className="home-page">
        <section className="hero-panel">
          <div className="hero-copy">
            <p className="eyebrow">EXPLORE VIETNAM</p>
            <h1>
              Find your
              <br />
              <em>next journey.</em>
            </h1>
            <p className="hero-text">
              Small-group journeys, local expertise and unforgettable
              experiences.
            </p>
            <form className="search-box" onSubmit={submit}>
              <span className="search-icon">⌕</span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search a destination or tour"
                aria-label="Tìm kiếm tour"
              />
              <button type="submit">Search tours →</button>
            </form>
          </div>
          <div className="hero-image">
            <img
              src="https://lfkruyyhwpiwizskjdau.supabase.co/storage/v1/object/public/tour_image/tour-03-hoi-an.jpg"
              alt="Hoi An at night"
            />
            <div className="hero-stamp">
              HỘI AN / THU BỒN RIVER
              <br />
              <strong>FIELDWORK</strong>
            </div>
          </div>
        </section>
        <section className="section-heading">
          <div>
            <p className="eyebrow">01 / WHERE TO GO</p>
            <h2>Popular destinations</h2>
          </div>
          <span className="result-count">
            {query.data?.length ?? "—"} journeys
          </span>
        </section>
        {query.isLoading && <LoadingState />}
        {query.isError && <ErrorState message={apiMessage(query.error)} />}
        {query.data && query.data.length === 0 && <EmptyState />}
        <div className="tour-grid">
          {query.data?.map((tour, index) => (
            <Link
              className="tour-card"
              to={`/tours/${tour.ma_tour}`}
              key={tour.ma_tour}
            >
              <div className="card-image">
                {tour.hinh_anh_url ? (
                  <img src={tour.hinh_anh_url} alt={tour.ten_tour} />
                ) : (
                  <div className="image-placeholder">
                    {String(index + 1).padStart(2, "0")}
                  </div>
                )}
                <span className="card-number">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <div className="card-body">
                <div className="card-meta">
                  <span>{tour.diem_den}</span>
                  <span>{tour.so_ngay} NGÀY</span>
                </div>
                <h3>{tour.ten_tour}</h3>
                <p>{tour.mo_ta}</p>
                <div className="card-bottom">
                  <strong>Từ {money(tour.gia_nguoi_lon)}</strong>
                  <span className="arrow">↗</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
        <section className="home-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">02 / UPCOMING DEPARTURES</p>
              <h2>Journeys worth taking</h2>
            </div>
            <span className="result-count">Weekend departures →</span>
          </div>
          <div className="journey-strip">
            {query.data?.slice(0, 3).map((tour) => (
              <Link
                to={`/tours/${tour.ma_tour}`}
                className="journey-card"
                key={tour.ma_tour}
              >
                <img src={tour.hinh_anh_url || ""} alt="" />
                <div className="journey-info">
                  <span>
                    {tour.diem_den} · {tour.so_ngay} days
                  </span>
                  <h3>{tour.ten_tour}</h3>
                  <p>Departure availability and remaining seats</p>
                  <strong>
                    {money(tour.gia_nguoi_lon)} <small>per person</small>
                  </strong>
                </div>
              </Link>
            ))}
          </div>
        </section>
        <section className="style-section">
          <div className="style-image">
            <img
              src={query.data?.[1]?.hinh_anh_url || ""}
              alt="Vietnam landscape"
            />
          </div>
          <div className="style-list">
            <p className="eyebrow">03 / FIND YOUR STYLE</p>
            <h2>How do you want to travel?</h2>
            {[
              "Weekend getaways",
              "Cultural experiences",
              "Scenic road trips",
              "Coastal journeys",
            ].map((item, i) => (
              <div className="style-row" key={item}>
                <div>
                  <strong>{item}</strong>
                  <span>
                    {
                      [
                        "Make the most of two days on the coast.",
                        "Follow the history of old towns and citadels.",
                        "Take the mountain road between destinations.",
                        "Trace the shoreline from city to island.",
                      ][i]
                    }
                  </span>
                </div>
                <b>→</b>
              </div>
            ))}
          </div>
        </section>
        <section className="reasons">
          <p className="eyebrow">04 / THE FIELDWORK WAY</p>
          <h2>Why travel with Fieldwork</h2>
          <div className="reason-grid">
            {[
              "Small-group journeys",
              "Local expertise",
              "Transparent pricing",
              "Clear availability",
            ].map((item, i) => (
              <div key={item}>
                <span>0{i + 1}</span>
                <strong>{item}</strong>
                <p>
                  {
                    [
                      "Travel in a smaller group with more room to ask questions and explore.",
                      "See each destination with people who know it well.",
                      "Review the fare and total before you book.",
                      "See departure dates and remaining seats up front.",
                    ][i]
                  }
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="lime-cta">
        <div>
          <h2>The coast is calling</h2>
          <p>Find a departure that fits your plans.</p>
        </div>
        <Link className="outline-button" to="#tours">
          Explore journeys →
        </Link>
      </section>
    </>
  );
}
