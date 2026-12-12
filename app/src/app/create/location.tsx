import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Marker, type MapPressEvent, type MarkerDragStartEndEvent } from 'react-native-maps';
import { ChicagoMap, isInChicago, type ChicagoMapHandle } from '../../components/ChicagoMap';
import { BigButton, type IconName } from '../../components/BigButton';
import { Screen } from '../../components/Screen';
import { Notice } from '../../components/StateViews';
import { T } from '../../components/T';
import { MissingDraft } from '../../create/MissingDraft';
import { FALLBACK_ADDRESS } from '../../create/submit';
import { photoStepDone, useCreateFlow } from '../../createFlow';
import { MIN_TOUCH, colors, radius, spacing } from '../../theme';
import type { LatLng } from '../../types';

const LOOP: LatLng = { lat: 41.8789, lng: -87.6359 };
const DELTA = 0.006;
/** ~30 m in degrees at Chicago's latitude. */
const STEP_LAT = 30 / 111_320;
const STEP_LNG = 30 / (111_320 * Math.cos((LOOP.lat * Math.PI) / 180));

const DENIED_MSG = 'Location is off for this app. Turn it on in Settings, or move the pin.';
const NOT_FOUND_MSG = 'We could not find where you are. The pin is downtown. Move it to the right place.';

const OUTSIDE_MSG = 'That spot is outside Chicago.';

function inChicago(p: LatLng) {
  return isInChicago(p.lat, p.lng);
}

/** Street address, or null when no street was found. Never returns coordinates. */
async function streetFor(p: LatLng): Promise<string | null> {
  try {
    const [a] = await Location.reverseGeocodeAsync({ latitude: p.lat, longitude: p.lng });
    if (!a) return null;
    const street = [a.streetNumber, a.street].filter(Boolean).join(' ') || a.name;
    if (!street) return null;
    return `${street}, ${a.city ?? 'Chicago'}`;
  } catch {
    return null;
  }
}

type Dir = 'up' | 'down' | 'left' | 'right';
const NUDGES: { dir: Dir; label: string; icon: IconName }[] = [
  { dir: 'up', label: 'Up', icon: 'arrow-up' },
  { dir: 'down', label: 'Down', icon: 'arrow-down' },
  { dir: 'left', label: 'Left', icon: 'arrow-left' },
  { dir: 'right', label: 'Right', icon: 'arrow-right' },
];

function NudgeButton({ label, icon, onPress, disabled }: { label: string; icon: IconName; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Move pin ${label.toLowerCase()}`}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.nudge, pressed && styles.nudgePressed]}
    >
      <MaterialCommunityIcons name={icon} size={24} color={colors.ink} />
      <T variant="label">{label}</T>
    </Pressable>
  );
}

export default function LocationStep() {
  const { draft, update } = useCreateFlow();
  const { height } = useWindowDimensions();
  const mapRef = useRef<ChicagoMapHandle>(null);
  const [point, setPoint] = useState<LatLng | null>(draft.location ?? null);
  /** undefined = looking it up, null = no street found, string = street address */
  const [street, setStreet] = useState<string | null | undefined>(
    draft.location ? (draft.address && draft.address !== FALLBACK_ADDRESS ? draft.address : null) : undefined,
  );
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const geoSeq = useRef(0);
  const mapCenter = useRef<LatLng | null>(draft.location ?? null);

  const moveTo = useCallback(
    async (p: LatLng, recenter: boolean) => {
      setPoint(p);
      if (recenter) {
        mapCenter.current = p;
        mapRef.current?.animateToRegion(
          { latitude: p.lat, longitude: p.lng, latitudeDelta: DELTA, longitudeDelta: DELTA },
          300,
        );
      }
      const seq = ++geoSeq.current;
      setStreet(undefined);
      const s = await streetFor(p);
      if (seq !== geoSeq.current) return;
      setStreet(s);
      // Coordinates stay in `location`; the address text is never raw coordinates.
      update({ location: p, address: s ?? FALLBACK_ADDRESS });
    },
    [update],
  );

  /** A move made by the person (tap, drag, nudge). Spots outside the city are refused; the pin stays put. */
  const userMove = useCallback(
    (p: LatLng, recenter: boolean) => {
      if (!inChicago(p)) {
        setNotice(OUTSIDE_MSG);
        // Snap a dragged marker back to where it was.
        setPoint((old) => (old ? { ...old } : old));
        return;
      }
      setNotice(null);
      moveTo(p, recenter);
    },
    [moveTo],
  );

  const locate = useCallback(async () => {
    setLocating(true);
    setNotice(null);
    let found: LatLng | null = null;
    let denied = false;
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.granted) {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        found = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      } else {
        denied = true;
      }
    } catch {
      found = null;
    }
    setLocating(false);
    if (found && inChicago(found)) {
      await moveTo(found, true);
    } else {
      setNotice(denied ? DENIED_MSG : NOT_FOUND_MSG);
      await moveTo(point ?? LOOP, true);
    }
  }, [moveTo, point]);

  useEffect(() => {
    if (!draft.location && photoStepDone(draft)) locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!photoStepDone(draft)) return <MissingDraft />;

  const start = point ?? LOOP;
  const mapHeight = Math.max(240, Math.round(height * 0.45));

  function nudge(dir: Dir) {
    const p = point ?? LOOP;
    const next: LatLng = {
      lat: p.lat + (dir === 'up' ? STEP_LAT : dir === 'down' ? -STEP_LAT : 0),
      lng: p.lng + (dir === 'right' ? STEP_LNG : dir === 'left' ? -STEP_LNG : 0),
    };
    // Let the pin visibly move; only re-center the map when it gets near the edge.
    const c = mapCenter.current;
    const far = !c || Math.abs(next.lat - c.lat) > DELTA * 0.35 || Math.abs(next.lng - c.lng) > DELTA * 0.35;
    userMove(next, far);
  }

  let addressText: string;
  if (locating || !point) addressText = 'Finding your location…';
  else if (street === undefined) addressText = 'Finding the address…';
  else if (street === null) addressText = 'Address not found. The pin shows the place.';
  else addressText = street;

  return (
    <Screen
      back
      step={{ current: 2, total: 3 }}
      overline="Step 2 of 3"
      title="Where is it?"
      footer={
        <BigButton
          size="large"
          icon="arrow-right"
          iconRight
          label="Next"
          disabled={!point || street === undefined || locating}
          onPress={() => router.push('/create/details')}
        />
      }
    >
      <View style={[styles.mapWrap, { height: mapHeight }]}>
        <ChicagoMap
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={{ latitude: start.lat, longitude: start.lng, latitudeDelta: DELTA, longitudeDelta: DELTA }}
          onPress={(e: MapPressEvent) => {
            const c = e.nativeEvent.coordinate;
            userMove({ lat: c.latitude, lng: c.longitude }, false);
          }}
          accessibilityLabel="Map showing where the problem is. Use the Move pin buttons below to move it."
        >
          {point ? (
            <Marker
              coordinate={{ latitude: point.lat, longitude: point.lng }}
              draggable
              onDragEnd={(e: MarkerDragStartEndEvent) => {
                const c = e.nativeEvent.coordinate;
                userMove({ lat: c.latitude, lng: c.longitude }, false);
              }}
              title="The problem is here"
            />
          ) : null}
        </ChicagoMap>
      </View>

      <View style={styles.addressRow} accessible accessibilityLiveRegion="polite" accessibilityLabel={`Address: ${addressText}`}>
        <MaterialCommunityIcons name="map-marker-outline" size={28} color={colors.ink} style={styles.addressIcon} />
        <T variant="title3" style={[styles.address, street === null && !locating && styles.addressMissing]}>
          {addressText}
        </T>
      </View>

      {notice ? <Notice tone="error" text={notice} /> : null}

      <View style={styles.group}>
        <T variant="bodyStrong" nativeID="movePinLabel">
          Move pin
        </T>
        <T variant="caption">Each press moves it about 30 meters. You can also tap or drag on the map.</T>
        <View style={styles.nudges} accessibilityLabelledBy="movePinLabel">
          {NUDGES.map((n) => (
            <NudgeButton key={n.dir} label={n.label} icon={n.icon} disabled={!point || locating} onPress={() => nudge(n.dir)} />
          ))}
        </View>
      </View>

      <BigButton
        variant="secondary"
        icon="crosshairs-gps"
        label="Use my location"
        loading={locating}
        loadingLabel="Finding your location…"
        onPress={locate}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  mapWrap: { width: '100%', borderRadius: radius.card, overflow: 'hidden', backgroundColor: colors.sunken },
  addressRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  addressIcon: { marginTop: 0 },
  address: { flex: 1 },
  addressMissing: { color: colors.ink2 },
  group: { gap: spacing.xs },
  nudges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingTop: spacing.xxs },
  nudge: {
    flexGrow: 1,
    flexBasis: '40%',
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.control,
    borderWidth: 2,
    borderColor: colors.lineStrong,
    backgroundColor: colors.canvas,
  },
  nudgePressed: { backgroundColor: colors.sunken },
});
