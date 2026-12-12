/**
 * WEB ONLY. Leaflet-based stand-in for react-native-maps (which has no web support).
 * Metro swaps it in via metro.config.js when platform === 'web'.
 * Implements only what this app uses: MapView (initialRegion, onPress, style,
 * ref.animateToRegion) and Marker (coordinate, onPress, draggable, onDragEnd,
 * custom children, accessibilityLabel).
 */
import 'leaflet/dist/leaflet.css';
import './leaflet-overrides.css';
import L from 'leaflet';
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { View } from 'react-native';
import { MapContainer, Marker as LMarker, Polygon as LPolygon, TileLayer, useMapEvents } from 'react-leaflet';

type LatLng = { latitude: number; longitude: number };
type Region = LatLng & { latitudeDelta: number; longitudeDelta: number };
type CoordEvent = { nativeEvent: { coordinate: LatLng } };

function zoomFor(r: Region) {
  const z = Math.log2(360 / Math.max(r.longitudeDelta, 0.0005));
  return Math.max(3, Math.min(18, Math.floor(z * 4) / 4));
}

function ClickHandler({ onPress }: { onPress?: (e: CoordEvent) => void }) {
  useMapEvents({
    click(e) {
      onPress?.({ nativeEvent: { coordinate: { latitude: e.latlng.lat, longitude: e.latlng.lng } } });
    },
  });
  return null;
}

interface MapViewProps {
  style?: any;
  initialRegion?: Region;
  onPress?: (e: CoordEvent) => void;
  accessibilityLabel?: string;
  children?: React.ReactNode;
  [key: string]: any;
}

export interface MapViewHandle {
  animateToRegion: (r: Region, ms?: number) => void;
}

const DEFAULT_REGION: Region = { latitude: 41.85, longitude: -87.68, latitudeDelta: 0.2, longitudeDelta: 0.2 };

const MapView = forwardRef<MapViewHandle, MapViewProps>(function MapView(
  { style, initialRegion, onPress, accessibilityLabel, children, scrollEnabled, zoomEnabled, webMaxBounds, webMinZoom, mapPadding },
  ref,
) {
  const mapRef = useRef<L.Map | null>(null);
  const boxRef = useRef<any>(null);
  const region = initialRegion ?? DEFAULT_REGION;

  useImperativeHandle(ref, () => ({
    animateToRegion(r: Region) {
      mapRef.current?.flyTo([r.latitude, r.longitude], zoomFor(r), { duration: 0.6 });
    },
  }));

  // Frame the initial region inside the area not covered by overlays (top bar / bottom sheet).
  const padKey = mapPadding ? `${mapPadding.top ?? 0}-${mapPadding.bottom ?? 0}` : '';
  useEffect(() => {
    if (!mapPadding) return;
    const t = setTimeout(() => {
      const m = mapRef.current;
      if (!m) return;
      m.invalidateSize();
      const r = region;
      m.fitBounds(
        [
          [r.latitude - r.latitudeDelta / 2, r.longitude - r.longitudeDelta / 2],
          [r.latitude + r.latitudeDelta / 2, r.longitude + r.longitudeDelta / 2],
        ],
        { paddingTopLeft: [mapPadding.left ?? 0, mapPadding.top ?? 0], paddingBottomRight: [mapPadding.right ?? 0, mapPadding.bottom ?? 0], animate: false },
      );
    }, 80);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [padKey]);

  // Leaflet needs a size refresh once the flex layout settles.
  useEffect(() => {
    const t = setTimeout(() => mapRef.current?.invalidateSize(), 50);
    const el = boxRef.current as unknown as HTMLElement | null;
    let ro: ResizeObserver | undefined;
    if (el && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => mapRef.current?.invalidateSize());
      ro.observe(el);
    }
    return () => {
      clearTimeout(t);
      ro?.disconnect();
    };
  }, []);

  return (
    <View ref={boxRef} style={style} accessibilityLabel={accessibilityLabel}>
      <MapContainer
        ref={mapRef}
        center={[region.latitude, region.longitude]}
        zoom={zoomFor(region)}
        style={{ height: '100%', width: '100%', zIndex: 0 }}
        zoomControl={false}
        zoomSnap={0.25}
        zoomDelta={0.5}
        dragging={scrollEnabled !== false}
        scrollWheelZoom={zoomEnabled !== false}
        doubleClickZoom={zoomEnabled !== false}
        touchZoom={zoomEnabled !== false}
        boxZoom={zoomEnabled !== false}
        keyboard={scrollEnabled !== false}
        attributionControl
        maxBounds={webMaxBounds}
        maxBoundsViscosity={webMaxBounds ? 1 : undefined}
        minZoom={webMinZoom}
      >
        <TileLayer
          attribution="Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors"
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
          maxZoom={16}
        />
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
          maxZoom={16}
        />
        <ClickHandler onPress={onPress} />
        {children}
      </MapContainer>
    </View>
  );
});

const DEFAULT_PIN_HTML =
  '<div style="width:34px;height:34px;border-radius:17px 17px 17px 0;transform:rotate(-45deg);background:#B3121B;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4)"></div>';

interface MarkerProps {
  coordinate: LatLng;
  onPress?: (e: CoordEvent) => void;
  draggable?: boolean;
  onDragEnd?: (e: CoordEvent) => void;
  accessibilityLabel?: string;
  title?: string;
  children?: React.ReactNode;
  [key: string]: any;
}

export function Marker({ coordinate, onPress, draggable, onDragEnd, accessibilityLabel, title, children }: MarkerProps) {
  const markerRef = useRef<L.Marker | null>(null);
  const [el, setEl] = useState<HTMLElement | null>(null);
  const hasChildren = React.Children.count(children) > 0;

  const iconRef = useRef<L.DivIcon>(
    L.divIcon({
      className: '',
      html: hasChildren ? '' : DEFAULT_PIN_HTML,
      iconSize: hasChildren ? [0, 0] : [34, 34],
      iconAnchor: hasChildren ? [0, 0] : [17, 34],
    }),
  );

  // Grab the marker's DOM node once Leaflet adds it, then make it keyboard/screen-reader friendly.
  useEffect(() => {
    const node = markerRef.current?.getElement() ?? null;
    if (!node) return;
    setEl(node);
    const label = accessibilityLabel ?? title;
    if (label) node.setAttribute('aria-label', label);
    if (onPress) {
      node.setAttribute('role', 'button');
      node.setAttribute('tabindex', '0');
      const onKey = (ev: KeyboardEvent) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          onPress({ nativeEvent: { coordinate } });
        }
      };
      node.addEventListener('keydown', onKey);
      return () => node.removeEventListener('keydown', onKey);
    }
  }, [accessibilityLabel, title, onPress, coordinate]);

  return (
    <>
      <LMarker
        ref={markerRef}
        position={[coordinate.latitude, coordinate.longitude]}
        icon={iconRef.current}
        draggable={!!draggable}
        keyboard={false}
        eventHandlers={{
          click: () => onPress?.({ nativeEvent: { coordinate } }),
          dragend: (e) => {
            const p = (e.target as L.Marker).getLatLng();
            onDragEnd?.({ nativeEvent: { coordinate: { latitude: p.lat, longitude: p.lng } } });
          },
        }}
      />
      {hasChildren && el
        ? createPortal(
            <div style={{ position: 'absolute', transform: 'translate(-50%, -50%)', cursor: onPress ? 'pointer' : 'default' }}>
              {children}
            </div>,
            el,
          )
        : null}
    </>
  );
}

/** Non-interactive polygon (never swallows map taps). */
export function Polygon({
  coordinates,
  holes,
  fillColor = 'transparent',
  strokeColor = 'transparent',
  strokeWidth = 0,
}: {
  coordinates: LatLng[];
  holes?: LatLng[][];
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  [key: string]: any;
}) {
  const toLL = (r: LatLng[]) => r.map((p) => [p.latitude, p.longitude] as [number, number]);
  const positions = [toLL(coordinates), ...(holes ?? []).map(toLL)];
  return (
    <LPolygon
      positions={positions}
      interactive={false}
      pathOptions={{
        fillColor,
        fillOpacity: fillColor === 'transparent' ? 0 : 1,
        color: strokeColor,
        weight: strokeWidth,
        opacity: strokeColor === 'transparent' ? 0 : 1,
      }}
    />
  );
}

export type MapPressEvent = CoordEvent;
export type MarkerDragStartEndEvent = CoordEvent;
export const PROVIDER_DEFAULT = undefined;
export default MapView;
