'use client';

import 'leaflet/dist/leaflet.css';
import type * as Leaflet from 'leaflet';
import type { Map as LeafletMap, Marker } from 'leaflet';
import { useEffect, useRef } from 'react';
import { pin, TILE_ATTRIBUTION, TILE_URL, type MapPoint } from './live-map';
import { removeMap } from './remove-map';

type End = 'pickup' | 'drop';

/** Small map under the address boxes: the customer drags a pin to the exact spot. */
export function PinMap({
  pickup,
  drop,
  onMove,
  onTap,
  focus = null,
  labels,
  className,
}: {
  pickup: MapPoint | null;
  drop: MapPoint | null;
  onMove: (which: End, to: MapPoint) => void;
  /** Tapped an empty spot on the map */
  onTap?: (at: MapPoint) => void;
  /** Zoom to this pin so it can be placed precisely */
  focus?: End | null;
  labels: Record<End, string>;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const leaflet = useRef<typeof Leaflet | null>(null);
  const markers = useRef<Partial<Record<End, Marker>>>({});
  const tapped = useRef(false);
  const latest = useRef({ pickup, drop, onMove, onTap, labels });

  function sync() {
    const L = leaflet.current;
    const m = map.current;
    if (!L || !m) return;
    let moved = false;
    for (const which of ['pickup', 'drop'] as const) {
      const point = latest.current[which];
      const old = markers.current[which];
      if (!point) {
        old?.remove();
        delete markers.current[which];
        continue;
      }
      if (old) {
        const at = old.getLatLng();
        // Already there: the customer dragged it, so don't jump the map around.
        if (at.lat === point.lat && at.lng === point.lng) continue;
        old.setLatLng([point.lat, point.lng]);
      } else {
        const marker = L.marker([point.lat, point.lng], {
          draggable: true,
          autoPan: true,
          title: latest.current.labels[which],
          icon: L.divIcon({
            // Padding makes the pin easy to grab with a thumb.
            html: `<div style="display:flex;justify-content:center"><div style="padding:14px 14px 0;transform:translateY(calc(-100% + 7px))">${pin(
              which === 'pickup' ? '#0f9d58' : '#111827',
              latest.current.labels[which],
            ).replace(/transform:[^"]*/, '')}</div></div>`,
            className: '',
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
        }).addTo(m);
        marker.on('dragend', () => {
          const { lat, lng } = marker.getLatLng();
          const to = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
          marker.setLatLng([to.lat, to.lng]);
          latest.current.onMove(which, to);
        });
        markers.current[which] = marker;
      }
      moved = true;
    }
    const points = Object.values(markers.current).map((x) => x.getLatLng());
    if (moved && points.length && !tapped.current)
      m.fitBounds(L.latLngBounds(points), {
        paddingTopLeft: [48, 60],
        paddingBottomRight: [48, 24],
        maxZoom: 15,
      });
    if (moved) tapped.current = false;
  }

  // Leaflet needs `window`, so it loads on the client only.
  useEffect(() => {
    let disposed = false;
    void import('leaflet').then((L) => {
      if (disposed || !box.current || map.current) return;
      leaflet.current = L;
      const m = L.map(box.current, { zoomControl: false, scrollWheelZoom: false });
      m.setView([23.7, 90.35], 7);
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(m);
      L.control.zoom({ position: 'bottomright' }).addTo(m);
      m.on('click', (e: Leaflet.LeafletMouseEvent) => {
        tapped.current = true;
        latest.current.onTap?.({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      });
      map.current = m;
      sync();
    });
    return () => {
      disposed = true;
      removeMap(map.current);
      map.current = null;
      markers.current = {};
    };
  }, []);

  useEffect(() => {
    latest.current = { pickup, drop, onMove, onTap, labels };
    sync();
  });

  useEffect(() => {
    const marker = focus && markers.current[focus];
    if (marker) map.current?.setView(marker.getLatLng(), 15);
  }, [focus]);

  return <div ref={box} className={className ?? 'h-56 w-full'} style={{ zIndex: 0 }} />;
}
