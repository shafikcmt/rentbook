'use client';

import 'leaflet/dist/leaflet.css';
import type * as Leaflet from 'leaflet';
import type { Map as LeafletMap, Marker, Polyline } from 'leaflet';
import { useEffect, useRef } from 'react';
import type { MapPoint } from './live-map';
import { removeMap } from './remove-map';

const TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

/** Bangladesh, for the first view before we know where anything is. */
const BD_CENTER: [number, number] = [23.7, 90.35];

export interface RequestPin extends MapPoint {
  id: string;
  /** Short text on the pin, e.g. "৳350" or "Bid" */
  label: string;
  /** Pickup address (popup title) */
  title: string;
  /** Second popup line, e.g. "2.4 km away · to Mirpur 10" */
  subtitle: string;
  bidding: boolean;
}

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

// Inline styles so the pins look right without depending on Tailwind scanning.
const pinHtml = (label: string, bidding: boolean, selected: boolean) => {
  const bg = bidding ? '#b45309' : '#0f9d58';
  const ring = selected ? 'box-shadow:0 0 0 3px #fff,0 0 0 5px ' + bg + ';' : '';
  return `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);cursor:pointer">
     <div style="background:${bg};color:#fff;font:700 12px/1 system-ui,sans-serif;padding:7px 10px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3);${ring}">${esc(label)}</div>
     <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid ${bg}"></div>
   </div>`;
};
const meHtml = (label: string) =>
  `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-11px)">
     <div style="width:22px;height:22px;border-radius:50%;background:#2563eb;border:4px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,.2),0 2px 6px rgba(0,0,0,.3)"></div>
     <div style="margin-top:4px;background:#1e3a8a;color:#fff;font:600 10px/1 system-ui,sans-serif;padding:3px 6px;border-radius:6px">${esc(label)}</div>
   </div>`;

/**
 * Lalamove-style map of open bookings for drivers: one pin per pickup (fare or "Bid"),
 * a blue dot for the driver, and a dashed line to the booking they tap.
 * Pins update in place when the list refreshes, without moving the map under the driver's finger.
 */
export function RequestsMap({
  me,
  pins,
  selectedId,
  onSelect,
  onDetails,
  labels,
  className,
}: {
  me: MapPoint | null;
  pins: RequestPin[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** "See details" in a pin's popup (defaults to onSelect) */
  onDetails?: (id: string) => void;
  labels: { me: string; details: string };
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const leaflet = useRef<typeof Leaflet | null>(null);
  const markers = useRef(new Map<string, { marker: Marker; key: string; sel: boolean }>());
  const meMarker = useRef<Marker | null>(null);
  const line = useRef<Polyline | null>(null);
  const fitted = useRef('');
  const latest = useRef({ me, pins, selectedId, onSelect, onDetails, labels });
  useEffect(() => {
    latest.current = { me, pins, selectedId, onSelect, onDetails, labels };
  });

  function sync() {
    const L = leaflet.current;
    const m = map.current;
    if (!L || !m) return;
    const { me: here, pins: list, selectedId: sel, labels: l } = latest.current;
    const icon = (html: string) => L.divIcon({ html, className: '', iconSize: [0, 0] });

    // Driver's own position.
    if (here) {
      if (meMarker.current) meMarker.current.setLatLng([here.lat, here.lng]);
      else
        meMarker.current = L.marker([here.lat, here.lng], {
          icon: icon(meHtml(l.me)),
          zIndexOffset: -500,
          interactive: false,
        }).addTo(m);
    } else {
      meMarker.current?.remove();
      meMarker.current = null;
    }

    // Booking pins: add new, update changed, drop the ones that are gone.
    const seen = new Set<string>();
    for (const p of list) {
      seen.add(p.id);
      const isSel = p.id === sel;
      const key = `${p.lat},${p.lng},${p.label}`;
      const popup = `<div style="font:13px/1.4 system-ui,sans-serif;min-width:180px">
          <div style="font-weight:700">${esc(p.title)}</div>
          <div style="color:#555;margin:2px 0 8px">${esc(p.subtitle)}</div>
          <button type="button" data-request="${esc(p.id)}" style="width:100%;min-height:40px;border:0;border-radius:10px;background:#0f9d58;color:#fff;font-weight:600;cursor:pointer">${esc(l.details)}</button>
        </div>`;
      const existing = markers.current.get(p.id);
      if (existing && existing.key === key) {
        existing.marker.setPopupContent(popup);
        // Change the look in place so an open popup stays open.
        if (existing.sel !== isSel) {
          existing.marker.setIcon(icon(pinHtml(p.label, p.bidding, isSel)));
          existing.marker.setZIndexOffset(isSel ? 1000 : 0);
          existing.sel = isSel;
        }
        continue;
      }
      existing?.marker.remove();
      const marker = L.marker([p.lat, p.lng], {
        icon: icon(pinHtml(p.label, p.bidding, isSel)),
        zIndexOffset: isSel ? 1000 : 0,
      })
        .bindPopup(popup, { offset: [0, -34], closeButton: false })
        .on('click', () => latest.current.onSelect(p.id))
        .addTo(m);
      markers.current.set(p.id, { marker, key, sel: isSel });
    }
    for (const [id, { marker }] of markers.current) {
      if (!seen.has(id)) {
        marker.remove();
        markers.current.delete(id);
      }
    }

    // Dashed line from me to the booking I picked.
    const picked = list.find((p) => p.id === sel);
    line.current?.remove();
    line.current = null;
    if (here && picked) {
      line.current = L.polyline(
        [
          [here.lat, here.lng],
          [picked.lat, picked.lng],
        ],
        { color: '#2563eb', weight: 3, opacity: 0.7, dashArray: '6 8', interactive: false },
      ).addTo(m);
    }

    // Re-fit only when a booking appears or goes, not on every refresh.
    const ids = list
      .map((p) => p.id)
      .sort()
      .join(',');
    const fitKey = `${ids}|${here ? 'me' : ''}`;
    if (fitKey !== fitted.current) {
      fitted.current = fitKey;
      const pts: [number, number][] = list.map((p) => [p.lat, p.lng]);
      if (here) pts.push([here.lat, here.lng]);
      if (pts.length === 1) m.setView(pts[0]!, 14);
      else if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 15 });
    }
  }

  // Create the map once (Leaflet needs `window`, so it loads on the client only).
  useEffect(() => {
    let disposed = false;
    const el = box.current;
    const markerMap = markers.current;
    void import('leaflet').then((L) => {
      if (disposed || !el || map.current) return;
      leaflet.current = L;
      const m = L.map(el, { zoomControl: false }).setView(BD_CENTER, 7);
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(m);
      L.control.zoom({ position: 'bottomright' }).addTo(m);
      map.current = m;
      sync();
    });
    // "See details" inside a popup.
    const onClick = (e: MouseEvent) => {
      const id = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-request]')?.dataset
        .request;
      if (id) {
        map.current?.closePopup();
        (latest.current.onDetails ?? latest.current.onSelect)(id);
      }
    };
    el?.addEventListener('click', onClick);
    return () => {
      disposed = true;
      el?.removeEventListener('click', onClick);
      removeMap(map.current);
      map.current = null;
      markerMap.clear();
      meMarker.current = null;
      line.current = null;
      fitted.current = '';
    };
  }, []);

  useEffect(() => {
    sync();
  }, [me?.lat, me?.lng, pins, selectedId]);

  return <div ref={box} className={className ?? 'h-72 w-full'} style={{ zIndex: 0 }} />;
}
