import React, { forwardRef, useCallback, useImperativeHandle, useRef } from 'react';
import { Platform } from 'react-native';
import MapView, { Polygon, type MapViewProps, type Region } from 'react-native-maps';
import { CHICAGO_BOUNDS, CHICAGO_HOLES, CHICAGO_OUTLINE } from '../data/chicagoBoundary';
import { colors } from '../theme';

/**
 * Every map in the app. A MapView that:
 *  - outlines the City of Chicago boundary,
 *  - dims everything outside the city (and the suburbs surrounded by it),
 *  - cannot be panned or zoomed out of Chicago (clamped after every move).
 * Same props as MapView. Ref exposes animateToRegion.
 */

export interface ChicagoMapHandle {
  animateToRegion: (r: Region, ms?: number) => void;
}

const toLL = (ring: [number, number][]) => ring.map(([latitude, longitude]) => ({ latitude, longitude }));
const OUTLINE = toLL(CHICAGO_OUTLINE);
const HOLES = CHICAGO_HOLES.map(toLL);

// A big frame around the region; Chicago is cut out of it so only the outside is dimmed.
const FRAME = toLL([
  [40.6, -89.2],
  [43.1, -89.2],
  [43.1, -86.3],
  [40.6, -86.3],
]);

const PAD = 0.02; // degrees of slack outside the city edge
/** Widest view allowed: the whole city plus a little margin. */
const MAX_LAT_DELTA = CHICAGO_BOUNDS.north - CHICAGO_BOUNDS.south + 0.06;
const MAX_LNG_DELTA = CHICAGO_BOUNDS.east - CHICAGO_BOUNDS.west + 0.06;

const DIM = 'rgba(15,27,45,0.28)';

export function clampToChicago(r: Region): Region {
  const latitudeDelta = Math.min(r.latitudeDelta, MAX_LAT_DELTA);
  const longitudeDelta = Math.min(r.longitudeDelta, MAX_LNG_DELTA);
  const clamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(Math.max(v, lo), hi));
  return {
    latitudeDelta,
    longitudeDelta,
    latitude: clamp(r.latitude, CHICAGO_BOUNDS.south - PAD + latitudeDelta / 2, CHICAGO_BOUNDS.north + PAD - latitudeDelta / 2),
    longitude: clamp(r.longitude, CHICAGO_BOUNDS.west - PAD + longitudeDelta / 2, CHICAGO_BOUNDS.east + PAD - longitudeDelta / 2),
  };
}

export function isInChicago(lat: number, lng: number): boolean {
  const inRing = (ring: [number, number][]) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [yi, xi] = ring[i];
      const [yj, xj] = ring[j];
      if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  return inRing(CHICAGO_OUTLINE) && !CHICAGO_HOLES.some(inRing);
}

// Extra room south so the city's south edge can be lifted above a bottom sheet.
const WEB_BOUNDS = [
  [CHICAGO_BOUNDS.south - PAD - 0.2, CHICAGO_BOUNDS.west - PAD],
  [CHICAGO_BOUNDS.north + PAD, CHICAGO_BOUNDS.east + PAD],
];

export const ChicagoMap = forwardRef<ChicagoMapHandle, MapViewProps & { children?: React.ReactNode }>(function ChicagoMap(
  { children, onRegionChangeComplete, initialRegion, ...rest },
  ref,
) {
  const mapRef = useRef<MapView>(null);

  useImperativeHandle(ref, () => ({
    animateToRegion: (r: Region, ms = 400) => mapRef.current?.animateToRegion(clampToChicago(r), ms),
  }));

  const handleRegionChange = useCallback(
    (r: Region, details: any) => {
      const c = clampToChicago(r);
      const moved =
        Math.abs(c.latitude - r.latitude) > 1e-4 ||
        Math.abs(c.longitude - r.longitude) > 1e-4 ||
        c.latitudeDelta < r.latitudeDelta - 1e-4 ||
        c.longitudeDelta < r.longitudeDelta - 1e-4;
      if (moved) mapRef.current?.animateToRegion(c, 250);
      onRegionChangeComplete?.(moved ? c : r, details);
    },
    [onRegionChangeComplete],
  );

  const webOnly = Platform.OS === 'web' ? ({ webMaxBounds: WEB_BOUNDS, webMinZoom: 9.25 } as any) : {};

  return (
    <MapView
      ref={mapRef}
      initialRegion={initialRegion ? clampToChicago(initialRegion) : undefined}
      onRegionChangeComplete={handleRegionChange}
      minZoomLevel={9}
      showsPointsOfInterests={false}
      rotateEnabled={false}
      pitchEnabled={false}
      {...webOnly}
      {...rest}
    >
      {/* dim outside the city */}
      <Polygon coordinates={FRAME} holes={[OUTLINE]} fillColor={DIM} strokeColor="transparent" strokeWidth={0} tappable={false} />
      {HOLES.map((h, i) => (
        <Polygon key={i} coordinates={h} fillColor={DIM} strokeColor="transparent" strokeWidth={0} tappable={false} />
      ))}
      {/* city edge */}
      <Polygon coordinates={OUTLINE} fillColor="transparent" strokeColor={colors.ink} strokeWidth={2.5} tappable={false} />
      {children}
    </MapView>
  );
});
