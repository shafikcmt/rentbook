import type { Map as LeafletMap } from 'leaflet';

/**
 * Leaflet finishes a zoom animation on a timer and crashes if the map is gone by then
 * ("reading '_leaflet_pos'"). Marking the zoom as done first makes that timer do nothing.
 */
export function removeMap(map: LeafletMap | null) {
  if (!map) return;
  (map as unknown as { _animatingZoom: boolean })._animatingZoom = false;
  map.remove();
}
