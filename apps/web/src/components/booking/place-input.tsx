'use client';

import { nearestDistrict, type PlaceDto } from '@rentbook/types';
import { cn } from '@rentbook/ui';
import { api } from '@rentbook/ui/client';
import { Crosshair, Loader2, MapPin } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export interface PickedPlace {
  address: string;
  lat: number;
  lng: number;
}

/**
 * Address box with suggestions. The text stays editable after picking a suggestion,
 * so people can add house/road details while we keep the picked coordinates.
 */
export function PlaceInput({
  label,
  icon,
  placeholder,
  value,
  onChange,
  allowMyLocation,
  invalid,
}: {
  label: string;
  icon: ReactNode;
  placeholder: string;
  value: PickedPlace | null;
  onChange: (place: PickedPlace | null) => void;
  allowMyLocation?: boolean;
  invalid?: boolean;
}) {
  const t = useTranslations('booking');
  const locale = useLocale();
  const listId = useId();
  const [text, setText] = useState(value?.address ?? '');
  const [results, setResults] = useState<PlaceDto[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState(false);
  const typed = useRef(false);

  useEffect(() => {
    if (!typed.current) return;
    const q = text.trim();
    if (q.length < 2) return;
    const id = window.setTimeout(async () => {
      setBusy(true);
      try {
        setResults(
          await api<PlaceDto[]>(`/places/search?q=${encodeURIComponent(q)}`, { auth: false }),
        );
        setOpen(true);
      } catch {
        setResults([]);
      } finally {
        setBusy(false);
      }
    }, 300);
    return () => window.clearTimeout(id);
  }, [text]);

  const pick = (p: PlaceDto) => {
    typed.current = false;
    const address = p.label;
    setText(address);
    setOpen(false);
    onChange({ address, lat: p.lat, lng: p.lng });
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return setGeoError(true);
    setLocating(true);
    setGeoError(false);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const d = nearestDistrict(point);
        const address = `${t('myLocation')}, ${locale === 'en' ? d.name : d.nameBn}`;
        typed.current = false;
        setText(address);
        setLocating(false);
        onChange({ address, ...point });
      },
      () => {
        setLocating(false);
        setGeoError(true);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <div className="relative">
      <label
        className={cn(
          'flex items-center gap-3 rounded-2xl bg-muted px-4 py-2.5 focus-within:ring-2 focus-within:ring-ring',
          invalid && 'ring-2 ring-destructive/60',
        )}
      >
        {icon}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
          <input
            value={text}
            onChange={(e) => {
              typed.current = true;
              setText(e.target.value);
              if (!e.target.value.trim()) onChange(null);
              else if (value) onChange({ ...value, address: e.target.value });
            }}
            onFocus={() => results.length && setOpen(true)}
            onBlur={() => window.setTimeout(() => setOpen(false), 150)}
            placeholder={placeholder}
            className="field-input"
            autoComplete="off"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
          />
        </span>
        {busy ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : null}
      </label>

      {allowMyLocation && !value ? (
        <button
          type="button"
          onClick={useMyLocation}
          className="mt-1.5 inline-flex min-h-9 items-center gap-1.5 px-1 text-sm font-medium text-primary"
        >
          {locating ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Crosshair className="size-4" />
          )}
          {t('useMyLocation')}
        </button>
      ) : null}
      {geoError ? <p className="px-1 text-xs text-destructive">{t('locationDenied')}</p> : null}

      {open && results.length ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-2xl border border-border bg-card p-1 shadow-xl"
        >
          {results.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(p)}
                className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-muted"
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{p.label}</span>
                  {p.secondary ? (
                    <span className="block truncate text-xs text-muted-foreground">
                      {p.secondary}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
