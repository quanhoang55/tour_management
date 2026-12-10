import { useEffect, useRef } from "react";
import * as maptilersdk from "@maptiler/sdk";
import "@maptiler/sdk/dist/maptiler-sdk.css";
import type { Tour } from "../types/api";

export function TourMap({ tour }: { tour: Pick<Tour, "ten_tour" | "diem_den" | "vi_do" | "kinh_do"> }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const longitude = Number(tour.kinh_do);
  const latitude = Number(tour.vi_do);

  useEffect(() => {
    if (!containerRef.current) return;
    const apiKey = import.meta.env.VITE_MAPTILER_API_KEY;
    if (!apiKey) return;
    const position: [number, number] = [longitude, latitude];
    maptilersdk.config.apiKey = apiKey;
    const map = new maptilersdk.Map({
      container: containerRef.current,
      style: maptilersdk.MapStyle.OPENSTREETMAP,
      center: position,
      zoom: 9,
      navigationControl: true,
    });
    const markerElement = document.createElement("div");
    markerElement.className = "fieldwork-marker";
    const popupContent = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = tour.ten_tour;
    popupContent.append(title, document.createElement("br"), document.createTextNode(tour.diem_den));
    const popup = new maptilersdk.Popup({ offset: 18 }).setDOMContent(popupContent);
    new maptilersdk.Marker({ element: markerElement }).setLngLat(position).setPopup(popup).addTo(map);
    return () => map.remove();
  }, [latitude, longitude, tour.diem_den, tour.ten_tour]);

  return <div className="map-wrap"><div ref={containerRef} className="tour-map maptiler-map" aria-label={`Map showing ${tour.diem_den}`} /><div className="map-caption"><span className="live-dot" />Điểm đến · {tour.diem_den}</div>{!import.meta.env.VITE_MAPTILER_API_KEY && <div className="map-config-warning">Add VITE_MAPTILER_API_KEY to frontend/.env</div>}</div>;
}
