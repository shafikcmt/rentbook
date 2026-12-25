'use client';

import 'leaflet/dist/leaflet.css';
import type * as Leaflet from 'leaflet';
import type { Map as LeafletMap, Marker } from 'leaflet';
import { useEffect, useRef } from 'react';
import { removeMap } from './remove-map';

export interface MapPoint {
  lat: number;
  lng: number;
}

export const TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

// Inline styles so the pins look right without depending on Tailwind scanning.
// The dot (7px above the bottom edge) sits exactly on the place.
export const pin = (bg: string, label: string) =>
  `<div style="display:flex;flex-direction:column;align-items:center;transform:translateY(calc(-100% + 7px))">
     <div style="background:${bg};color:#fff;font:600 11px/1 system-ui,sans-serif;padding:5px 8px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.25)">${label}</div>
     <div style="width:10px;height:10px;border-radius:50%;background:${bg};border:2px solid #fff;margin-top:2px;box-shadow:0 1px 3px rgba(0,0,0,.3)"></div>
   </div>`;
const car = (label: string) =>
  `<div style="display:flex;flex-direction:column;align-items:center">
     <div style="width:34px;height:34px;border-radius:50%;background:#0f9d58;border:3px solid #fff;display:grid;place-items:center;box-shadow:0 2px 8px rgba(0,0,0,.35)">
       <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>
     </div>
     <div style="margin-top:2px;background:#111;color:#fff;font:600 10px/1 system-ui,sans-serif;padding:3px 6px;border-radius:6px">${label}</div>
   </div>`;

/**
 * Light map (Leaflet + OpenStreetMap tiles, no API key) with pickup, drop and the driver's live
 * position. Set NEXT_PUBLIC_MAP_TILE_URL to use another tile provider (e.g. Barikoi) in production.
 */
export function LiveMap({
  pickup,
  drop,
  driver,
  toDrop = false,
  labels,
  className,
}: {
  pickup: MapPoint;
  drop?: MapPoint | null;
  driver?: MapPoint | null;
  /** The trip has started: keep the driver and the destination in view, not the pickup */
  toDrop?: boolean;
  labels: { pickup: string; drop: string; driver: string };
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const driverMarker = useRef<Marker | null>(null);
  const leaflet = useRef<typeof Leaflet | null>(null);
  const latest = useRef({ pickup, drop, driver, toDrop, labels });
  useEffect(() => {
    latest.current = { pickup, drop, driver, toDrop, labels };
  });

  // Create the map once (Leaflet needs `window`, so it loads on the client only).
  useEffect(() => {
    let disposed = false;
    void import('leaflet').then((L) => {
      if (disposed || !box.current || map.current) return;
      leaflet.current = L;
      const { pickup: p, drop: d, labels: l } = latest.current;
      const m = L.map(box.current, { zoomControl: false, attributionControl: true });
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(m);
      L.control.zoom({ position: 'bottomright' }).addTo(m);
      const icon = (html: string) =>
        L.divIcon({ html, className: '', iconSize: [0, 0], iconAnchor: [0, 0] });
      L.marker([p.lat, p.lng], { icon: icon(pin('#0f9d58', l.pickup)) }).addTo(m);
      const points: [number, number][] = [[p.lat, p.lng]];
      if (d) {
        L.marker([d.lat, d.lng], { icon: icon(pin('#111827', l.drop)) }).addTo(m);
        L.polyline(
          [
            [p.lat, p.lng],
            [d.lat, d.lng],
          ],
          { color: '#0f9d58', weight: 3, opacity: 0.6, dashArray: '6 8' },
        ).addTo(m);
        points.push([d.lat, d.lng]);
      }
      m.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 15 });
      map.current = m;
      syncDriver();
    });
    return () => {
      disposed = true;
      removeMap(map.current);
      map.current = null;
      driverMarker.current = null;
    };
  }, []);

  /** Show the driver together with the stop they are heading to. */
  function fitDriver() {
    const { driver: dv, pickup: p, drop: d, toDrop: started } = latest.current;
    if (!dv || !map.current || !leaflet.current) return;
    const stop = started && d ? d : p;
    map.current.fitBounds(
      leaflet.current.latLngBounds([
        [dv.lat, dv.lng],
        [stop.lat, stop.lng],
      ]),
      { padding: [56, 56], maxZoom: 16 },
    );
  }

  function syncDriver() {
    const L = leaflet.current;
    const m = map.current;
    if (!L || !m) return;
    const { driver: dv, labels: l } = latest.current;
    if (!dv) {
      driverMarker.current?.remove();
      driverMarker.current = null;
      return;
    }
    if (driverMarker.current) {
      driverMarker.current.setLatLng([dv.lat, dv.lng]);
    } else {
      driverMarker.current = L.marker([dv.lat, dv.lng], {
        icon: L.divIcon({
          html: car(l.driver),
          className: '',
          iconSize: [0, 0],
          iconAnchor: [17, 17],
        }),
        zIndexOffset: 1000,
      }).addTo(m);
      fitDriver();
    }
    if (!m.getBounds().pad(-0.1).contains([dv.lat, dv.lng])) m.panTo([dv.lat, dv.lng]);
  }

  useEffect(() => {
    syncDriver();
  }, [driver?.lat, driver?.lng]);

  useEffect(() => {
    fitDriver();
  }, [toDrop]);

  return <div ref={box} className={className ?? 'h-64 w-full'} style={{ zIndex: 0 }} />;
}
