import { api, colors, Field, Input, Muted, radius, useI18n } from '@rentbook/mobile';
import { nearestDistrict, type PlaceDto } from '@rentbook/types';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

export interface PickedPlace {
  address: string;
  lat: number;
  lng: number;
}

/** Address box with suggestions (Barikoi or district search on the API) and "my location". */
export function PlaceField({
  label,
  placeholder,
  value,
  onChange,
  allowMyLocation,
}: {
  label: string;
  placeholder: string;
  value: PickedPlace | null;
  onChange: (p: PickedPlace | null) => void;
  allowMyLocation?: boolean;
}) {
  const { m, locale } = useI18n();
  const [text, setText] = useState(value?.address ?? '');
  const [results, setResults] = useState<PlaceDto[]>([]);
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    if (!open || text.trim().length < 2) return;
    const id = setTimeout(() => {
      void api<PlaceDto[]>(`/places/search?q=${encodeURIComponent(text.trim())}`)
        .then(setResults)
        .catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(id);
  }, [text, open]);

  const locateMe = async () => {
    setLocating(true);
    setDenied(false);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setDenied(true);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const d = nearestDistrict(point);
      const address = `${m.booking.myLocation}, ${locale === 'en' ? d.name : d.nameBn}`;
      setText(address);
      setOpen(false);
      onChange({ address, ...point });
    } catch {
      setDenied(true);
    } finally {
      setLocating(false);
    }
  };

  return (
    <Field label={label}>
      <Input
        value={text}
        placeholder={placeholder}
        onChangeText={(v) => {
          setText(v);
          setOpen(true);
          if (value) onChange(null);
        }}
        onFocus={() => setOpen(true)}
      />
      {allowMyLocation ? (
        <Pressable
          onPress={() => void locateMe()}
          style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          {locating ? <ActivityIndicator size="small" color={colors.primary} /> : <Text>📍</Text>}
          <Text style={{ color: colors.primary, fontWeight: '600' }}>
            {m.booking.useMyLocation}
          </Text>
        </Pressable>
      ) : null}
      {denied ? <Muted>{m.booking.locationDenied}</Muted> : null}
      {open && text.trim().length >= 2 && results.length ? (
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: colors.border,
            overflow: 'hidden',
          }}
        >
          {results.slice(0, 6).map((r) => (
            <Pressable
              key={r.id}
              onPress={() => {
                const address = r.secondary ? `${r.label}, ${r.secondary}` : r.label;
                setText(address);
                setOpen(false);
                setResults([]);
                onChange({ address, lat: r.lat, lng: r.lng });
              }}
              style={({ pressed }) => ({
                minHeight: 48,
                paddingHorizontal: 14,
                paddingVertical: 10,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
                backgroundColor: pressed ? colors.primarySoft : colors.card,
              })}
            >
              <Text style={{ fontSize: 15, color: colors.text }}>{r.label}</Text>
              {r.secondary ? <Muted style={{ fontSize: 12 }}>{r.secondary}</Muted> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
      {open && text.trim().length >= 2 && !value && !results.length ? (
        <Muted style={{ fontSize: 12 }}>{m.booking.pickFromList}</Muted>
      ) : null}
    </Field>
  );
}
