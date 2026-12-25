import { api, colors, Field, Input, Muted, radius, storage, useI18n } from '@rentbook/mobile';
import {
  describePoint,
  editKeepsPin,
  GOOD_FIX_ERROR_M,
  locationProblem,
  popularPlaces,
  suggestPlaces,
  type PlaceDto,
} from '@rentbook/types';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

export interface PickedPlace {
  address: string;
  lat: number;
  lng: number;
  /** Only the area is known, so the pin must be moved */
  approx?: boolean;
}

const RECENT_KEY = 'rb.recentPlaces';

async function readRecent(): Promise<PickedPlace[]> {
  try {
    const list = JSON.parse((await storage.get(RECENT_KEY)) ?? '[]') as PickedPlace[];
    return Array.isArray(list) ? list.slice(0, 5) : [];
  } catch {
    return [];
  }
}

/**
 * Address box made for people who type slowly or misspell:
 * suggestions from the first letter, instantly and offline ("ঢ" → ঢাকা, typos forgiven),
 * recent addresses and popular places before typing, "my location" (filled in on its own
 * when permission is already given), and Barikoi street results from the API after 3 letters.
 */
export function PlaceField({
  label,
  placeholder,
  value,
  onChange,
  allowMyLocation,
  autoLocate,
}: {
  label: string;
  placeholder: string;
  value: PickedPlace | null;
  onChange: (p: PickedPlace | null) => void;
  allowMyLocation?: boolean;
  autoLocate?: boolean;
}) {
  const { m, locale } = useI18n();
  const lang = locale === 'en' ? 'en' : 'bn';
  const [text, setText] = useState(value?.address ?? '');
  // The address as it was picked: typing more around it keeps the pin, changing it doesn't.
  const [pickedLabel, setPickedLabel] = useState(value?.address ?? '');
  // The parent renames the place when its pin is moved far on the map.
  const [shown, setShown] = useState(value?.address);
  if (value && value.address !== shown) {
    setShown(value.address);
    if (value.address !== text) {
      setText(value.address);
      setPickedLabel(value.address);
    }
  }
  const hasPin = !!value;
  const [remoteFor, setRemoteFor] = useState<{ q: string; list: PlaceDto[] }>({ q: '', list: [] });
  const [recent, setRecent] = useState<PickedPlace[]>([]);
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [denied, setDenied] = useState(false);
  const [wrong, setWrong] = useState(false);

  const q = text.trim();
  const local = open && q ? suggestPlaces(q, lang, 8) : [];
  const remote = remoteFor.q === q ? remoteFor.list : [];
  const results: PlaceDto[] = remote.length ? remote : local;
  const sure = results.filter((r) => !r.fuzzy);
  const guesses = results.filter((r) => r.fuzzy);

  useEffect(() => {
    if (!open || hasPin || [...q].length < 3) return;
    const id = setTimeout(() => {
      void api<PlaceDto[]>(`/places/search?q=${encodeURIComponent(q)}&lang=${lang}`)
        .then((list) => setRemoteFor({ q, list }))
        .catch(() => setRemoteFor({ q, list: [] }));
    }, 500);
    return () => clearTimeout(id);
  }, [q, open, lang, hasPin]);

  const pick = (place: PickedPlace) => {
    setText(place.address);
    setPickedLabel(place.address);
    setOpen(false);
    onChange(place);
    void readRecent().then((list) => {
      const next = [place, ...list.filter((p) => p.address !== place.address)].slice(0, 5);
      void storage.set(RECENT_KEY, JSON.stringify(next));
    });
  };

  const locateMe = async (silent = false) => {
    try {
      const perm = silent
        ? await Location.getForegroundPermissionsAsync()
        : await Location.requestForegroundPermissionsAsync();
      setDenied(perm.status !== 'granted' && !silent);
      if (perm.status !== 'granted') return;
      setLocating(true);
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      if (locationProblem(point, pos.coords.accuracy)) {
        setWrong(!silent);
        return;
      }
      setWrong(false);
      let address = describePoint(point, lang).label;
      try {
        const rev = await api<PlaceDto>(
          `/places/reverse?lat=${point.lat}&lng=${point.lng}&lang=${lang}`,
        );
        if (rev.label) address = rev.label;
      } catch {
        // offline name is good enough
      }
      setText(address);
      setPickedLabel(address);
      setOpen(false);
      onChange({ address, ...point, approx: (pos.coords.accuracy ?? 0) > GOOD_FIX_ERROR_M });
    } catch {
      if (!silent) setDenied(true);
    } finally {
      setLocating(false);
    }
  };

  // Pickup fills itself when location permission was given before.
  useEffect(() => {
    if (!autoLocate || value) return;
    void Location.getForegroundPermissionsAsync()
      .then((perm) => {
        if (perm.status === 'granted') void locateMe(true);
      })
      .catch(() => undefined);
    // Only on first open of the screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const row = (key: string, title: string, sub: string | undefined, onPress: () => void) => (
    <Pressable
      key={key}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        backgroundColor: pressed ? colors.primarySoft : colors.card,
      })}
    >
      <Text style={{ fontSize: 15, color: colors.text }}>{title}</Text>
      {sub ? <Muted style={{ fontSize: 12 }}>{sub}</Muted> : null}
    </Pressable>
  );
  const box = {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden' as const,
  };
  const heading = (title: string) => (
    <Text
      style={{
        paddingHorizontal: 14,
        paddingTop: 8,
        fontSize: 12,
        fontWeight: '700',
        color: colors.muted,
      }}
    >
      {title}
    </Text>
  );

  return (
    <Field label={label}>
      <Input
        value={text}
        placeholder={placeholder}
        onChangeText={(v) => {
          setText(v);
          setOpen(true);
          if (value) onChange(editKeepsPin(pickedLabel, v) ? { ...value, address: v } : null);
        }}
        onFocus={() => {
          setOpen(true);
          void readRecent().then(setRecent);
        }}
      />
      {allowMyLocation && !value ? (
        <Pressable
          onPress={() => void locateMe()}
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          {locating ? <ActivityIndicator size="small" color={colors.primary} /> : <Text>📍</Text>}
          <Text style={{ color: colors.primary, fontWeight: '600' }}>
            {locating ? m.placeSearch.finding : m.booking.useMyLocation}
          </Text>
        </Pressable>
      ) : null}
      {wrong ? <Muted>{m.booking.locationWrong}</Muted> : null}
      {denied ? <Muted>{m.booking.locationDenied}</Muted> : null}

      {open && !q ? (
        <View style={box}>
          {recent.length ? heading(m.placeSearch.recent) : null}
          {recent.map((p) => row(`r:${p.address}`, `🕘 ${p.address}`, undefined, () => pick(p)))}
          {heading(m.placeSearch.popular)}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 10 }}>
            {popularPlaces(lang).map((p) => (
              <Pressable
                key={p.id}
                onPress={() => pick({ address: p.label, lat: p.lat, lng: p.lng })}
                style={{
                  minHeight: 40,
                  justifyContent: 'center',
                  paddingHorizontal: 12,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Text style={{ color: colors.text }}>{p.label}</Text>
              </Pressable>
            ))}
          </View>
          <Muted style={{ fontSize: 12, paddingHorizontal: 14, paddingBottom: 10 }}>
            🎤 {m.placeSearch.voiceHint}
          </Muted>
        </View>
      ) : null}

      {open && q && !hasPin && results.length ? (
        <View style={box}>
          {sure.map((r) =>
            row(r.id, r.label, r.secondary, () =>
              pick({ address: r.label, lat: r.lat, lng: r.lng, approx: r.approx }),
            ),
          )}
          {guesses.length ? heading(`✨ ${m.placeSearch.didYouMean}`) : null}
          {guesses.map((r) =>
            row(r.id, r.label, r.secondary, () =>
              pick({ address: r.label, lat: r.lat, lng: r.lng, approx: r.approx }),
            ),
          )}
        </View>
      ) : null}
      {open && q && !value && !results.length ? (
        <Muted style={{ fontSize: 12 }}>{m.placeSearch.noMatch}</Muted>
      ) : null}
    </Field>
  );
}
