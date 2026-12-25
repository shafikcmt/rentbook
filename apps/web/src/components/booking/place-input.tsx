'use client';

import {
  completionFor,
  describePoint,
  editKeepsPin,
  GOOD_FIX_ERROR_M,
  locationProblem,
  popularPlaces,
  suggestPlaces,
  type PlaceDto,
} from '@rentbook/types';
import { cn } from '@rentbook/ui';
import { api } from '@rentbook/ui/client';
import { Clock, Crosshair, Loader2, MapPin, Mic, Sparkles, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

export interface PickedPlace {
  address: string;
  lat: number;
  lng: number;
  /** Only the area is known, so the pin must be moved */
  approx?: boolean;
}

const noSubscribe = () => () => undefined;
const RECENT_KEY = 'rb.recentPlaces';

function readRecent(): PickedPlace[] {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as PickedPlace[];
    return Array.isArray(list) ? list.slice(0, 5) : [];
  } catch {
    return [];
  }
}

/** Remember the last few addresses so the next booking is one tap. */
function saveRecent(place: PickedPlace) {
  try {
    const list = readRecent().filter((p) => p.address !== place.address);
    localStorage.setItem(RECENT_KEY, JSON.stringify([place, ...list].slice(0, 5)));
  } catch {
    // private mode: nothing to remember
  }
}

// The Web Speech API is not in TypeScript's DOM types yet; only the bits we use.
interface SpeechResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}
interface Recognizer {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}
type RecognizerCtor = new () => Recognizer;

function speechCtor(): RecognizerCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognizerCtor;
    webkitSpeechRecognition?: RecognizerCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Address box made for people who type slowly or misspell:
 * - suggestions from the first letter, instantly and offline ("ঢ" → ঢাকা), typos forgiven;
 * - the rest of the top match shown greyed in the box (Tab or → fills it);
 * - recent addresses and "my location" on focus, voice input with the mic;
 * - street-level results from the server (Barikoi) merged in after 3 letters.
 * The text stays editable after picking, so people can add house/road details.
 */
export function PlaceInput({
  label,
  icon,
  placeholder,
  value,
  onChange,
  allowMyLocation,
  autoLocate,
  invalid,
}: {
  label: string;
  icon: ReactNode;
  placeholder: string;
  value: PickedPlace | null;
  onChange: (place: PickedPlace | null) => void;
  allowMyLocation?: boolean;
  /** Fill in the current location on load when the browser already allows it */
  autoLocate?: boolean;
  invalid?: boolean;
}) {
  const t = useTranslations('booking');
  const ts = useTranslations('placeSearch');
  const locale = useLocale() === 'en' ? 'en' : 'bn';
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(value?.address ?? '');
  // The address as it was picked: typing more around it keeps the pin, changing it doesn't.
  const [pickedLabel, setPickedLabel] = useState(value?.address ?? '');
  // The parent renames the place when its pin is dragged far on the map.
  const [shown, setShown] = useState(value?.address);
  if (value && value.address !== shown) {
    setShown(value.address);
    if (value.address !== text) {
      setText(value.address);
      setPickedLabel(value.address);
    }
  }
  // Server results, remembered with the text they answer so old answers are ignored.
  const [remoteFor, setRemoteFor] = useState<{ q: string; list: PlaceDto[] }>({
    q: '',
    list: [],
  });
  const [recent, setRecent] = useState<PickedPlace[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<'denied' | 'wrong' | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState(false);
  const canSpeak = useSyncExternalStore(
    noSubscribe,
    () => !!speechCtor(),
    () => false,
  );
  const recognizer = useRef<Recognizer | null>(null);
  const [editing, setEditing] = useState(false);

  const q = text.trim();
  const hasPin = !!value;
  // Offline suggestions: instant, from the first letter, even on a slow network.
  const local = editing && q ? suggestPlaces(q, locale, 8) : [];

  useEffect(() => {
    // With a pin set, the person is only adding house or road details.
    if (!editing || hasPin || [...q].length < 3) return;
    const id = window.setTimeout(async () => {
      setBusy(true);
      try {
        const list = await api<PlaceDto[]>(
          `/places/search?q=${encodeURIComponent(q)}&lang=${locale}`,
          { auth: false },
        );
        setRemoteFor({ q, list });
      } catch {
        setRemoteFor({ q, list: [] });
      } finally {
        setBusy(false);
      }
    }, 500);
    return () => window.clearTimeout(id);
  }, [q, locale, editing, hasPin]);
  const remote = remoteFor.q === q ? remoteFor.list : [];

  // Server results already include our own matches; use them once they arrive.
  const results: PlaceDto[] = (remote.length ? remote : local).slice(0, 8);
  const sure = results.filter((r) => !r.fuzzy);
  const guesses = results.filter((r) => r.fuzzy);
  const ordered = [...sure, ...guesses];
  const top = ordered[0];
  const ghost = editing && !hasPin && top && !top.fuzzy ? completionFor(text, top.label) : '';

  const popular = popularPlaces(locale);

  const pick = (p: { label: string; lat: number; lng: number; approx?: boolean }) => {
    setEditing(false);
    const place: PickedPlace = { address: p.label, lat: p.lat, lng: p.lng, approx: p.approx };
    setText(place.address);
    setPickedLabel(place.address);
    setOpen(false);
    saveRecent(place);
    setRecent(readRecent());
    onChange(place);
  };

  const fillGhost = () => {
    if (!ghost || !top) return false;
    pick(top);
    return true;
  };

  const locate = (silent: boolean) => {
    if (!navigator.geolocation) {
      if (!silent) setGeoError('denied');
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (locationProblem(point, pos.coords.accuracy)) {
          setLocating(false);
          if (!silent) setGeoError('wrong');
          return;
        }
        let address = describePoint(point, locale).label;
        try {
          const rev = await api<PlaceDto>(
            `/places/reverse?lat=${point.lat}&lng=${point.lng}&lang=${locale}`,
            { auth: false },
          );
          if (rev.label) address = rev.label;
        } catch {
          // offline name is good enough
        }
        setEditing(false);
        setText(address);
        setPickedLabel(address);
        setOpen(false);
        setLocating(false);
        onChange({ address, ...point, approx: pos.coords.accuracy > GOOD_FIX_ERROR_M });
      },
      () => {
        setLocating(false);
        if (!silent) setGeoError('denied');
      },
      // A tap asks again: the browser may still hold the wrong place from before the VPN went off.
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: silent ? 60_000 : 0 },
    );
  };

  // Pickup fills itself when the browser already has location permission.
  useEffect(() => {
    if (!autoLocate || value || !navigator.permissions) return;
    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((status) => {
        if (status.state === 'granted') locate(true);
      })
      .catch(() => undefined);
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const listen = () => {
    const Ctor = speechCtor();
    if (!Ctor) return;
    if (listening) {
      recognizer.current?.abort();
      return;
    }
    const rec = new Ctor();
    rec.lang = locale === 'en' ? 'en-US' : 'bn-BD';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const said = e.results[0]?.[0]?.transcript?.trim();
      if (!said) return;
      setEditing(true);
      setText(said);
      setActive(0);
      setOpen(true);
      if (value) onChange(null);
      input.current?.focus();
    };
    rec.onerror = () => setVoiceError(true);
    rec.onend = () => setListening(false);
    recognizer.current = rec;
    setVoiceError(false);
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
      setVoiceError(true);
    }
  };

  const showEmptyMenu = open && !q;
  const showResults = open && !!q && editing && !hasPin;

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
          <span className="relative">
            {ghost ? (
              <span
                aria-hidden
                className="field-input pointer-events-none absolute inset-0 overflow-hidden whitespace-pre"
              >
                {/* Whole word in grey under the typed text: splitting a Bangla letter from
                    its vowel sign would break the shaping ("ঢ" + "াকা"). */}
                <span className="text-muted-foreground/50">{text + ghost}</span>
              </span>
            ) : null}
            <input
              ref={input}
              value={text}
              onChange={(e) => {
                setEditing(true);
                setText(e.target.value);
                setActive(0);
                setOpen(true);
                setVoiceError(false);
                if (value)
                  onChange(
                    editKeepsPin(pickedLabel, e.target.value)
                      ? { ...value, address: e.target.value }
                      : null,
                  );
              }}
              onKeyDown={(e) => {
                const atEnd = e.currentTarget.selectionStart === text.length;
                if ((e.key === 'Tab' || (e.key === 'ArrowRight' && atEnd)) && ghost) {
                  if (fillGhost()) e.preventDefault();
                } else if (e.key === 'ArrowDown' && ordered.length) {
                  e.preventDefault();
                  setActive((i) => Math.min(i + 1, ordered.length - 1));
                } else if (e.key === 'ArrowUp' && ordered.length) {
                  e.preventDefault();
                  setActive((i) => Math.max(i - 1, 0));
                } else if (e.key === 'Enter' && showResults && ordered[active]) {
                  e.preventDefault();
                  pick(ordered[active]!);
                } else if (e.key === 'Escape') setOpen(false);
              }}
              onFocus={() => {
                setRecent(readRecent());
                setOpen(true);
              }}
              onBlur={() => window.setTimeout(() => setOpen(false), 150)}
              placeholder={placeholder}
              className="field-input relative"
              autoComplete="off"
              lang={locale}
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="both"
            />
          </span>
        </span>
        {busy || locating ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        ) : text ? (
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              setText('');
              onChange(null);
              setOpen(true);
              input.current?.focus();
            }}
            className="-mr-2 grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-card"
            aria-label={ts('clear')}
          >
            <X className="size-4" />
          </button>
        ) : null}
        {canSpeak ? (
          <button
            type="button"
            onClick={listen}
            className={cn(
              '-mr-2 grid size-11 shrink-0 place-items-center rounded-full transition',
              listening
                ? 'animate-pulse bg-primary text-primary-foreground'
                : 'text-primary hover:bg-card',
            )}
            aria-label={ts('speak')}
            title={ts('speak')}
          >
            <Mic className="size-5" />
          </button>
        ) : null}
      </label>

      {listening ? <p className="px-1 pt-1 text-xs text-primary">{ts('listening')}</p> : null}
      {voiceError ? (
        <p className="px-1 pt-1 text-xs text-destructive">{ts('voiceFailed')}</p>
      ) : null}
      {locating ? <p className="px-1 pt-1 text-xs text-muted-foreground">{ts('finding')}</p> : null}

      {allowMyLocation && !value && !locating ? (
        <button
          type="button"
          onClick={() => locate(false)}
          className="mt-1.5 inline-flex min-h-9 items-center gap-1.5 px-1 text-sm font-medium text-primary"
        >
          <Crosshair className="size-4" />
          {t('useMyLocation')}
        </button>
      ) : null}
      {geoError ? (
        <p className="px-1 text-xs text-destructive">
          {t(geoError === 'wrong' ? 'locationWrong' : 'locationDenied')}
        </p>
      ) : null}

      {showEmptyMenu ? (
        <div
          id={listId}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-2xl border border-border bg-card p-1 shadow-xl"
          onMouseDown={(e) => e.preventDefault()}
        >
          {allowMyLocation ? (
            <button
              type="button"
              onClick={() => locate(false)}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-primary hover:bg-muted"
            >
              <Crosshair className="size-4 shrink-0" />
              {t('useMyLocation')}
            </button>
          ) : null}
          {recent.length ? (
            <>
              <div className="px-3 pt-2 pb-1 text-[11px] font-semibold text-muted-foreground uppercase">
                {ts('recent')}
              </div>
              {recent.map((p) => (
                <button
                  key={p.address}
                  type="button"
                  onClick={() => pick({ ...p, label: p.address })}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-muted"
                >
                  <Clock className="size-4 shrink-0 text-muted-foreground" />
                  <span className="truncate">{p.address}</span>
                </button>
              ))}
            </>
          ) : null}
          <div className="px-3 pt-2 pb-1 text-[11px] font-semibold text-muted-foreground uppercase">
            {ts('popular')}
          </div>
          <div className="flex flex-wrap gap-1.5 px-2 pb-2">
            {popular.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => pick(p)}
                className="min-h-10 rounded-full border border-border px-3 text-sm hover:bg-muted"
              >
                {p.label}
              </button>
            ))}
          </div>
          {!canSpeak ? (
            <p className="px-3 pb-2 text-xs text-muted-foreground">{ts('voiceHint')}</p>
          ) : null}
        </div>
      ) : null}

      {showResults ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-2xl border border-border bg-card p-1 shadow-xl"
        >
          {ordered.length === 0 && !busy ? (
            <li className="px-3 py-3 text-sm text-muted-foreground">{ts('noMatch')}</li>
          ) : null}
          {ordered.map((p, i) => (
            <li key={p.id}>
              {p.fuzzy && i === sure.length ? (
                <div className="flex items-center gap-1.5 px-3 pt-2 pb-1 text-xs font-semibold text-amber-700">
                  <Sparkles className="size-3.5" />
                  {ts('didYouMean')}
                </div>
              ) : null}
              <button
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(p)}
                className={cn(
                  'flex min-h-12 w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left',
                  i === active && 'bg-muted',
                )}
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    <Highlight text={p.label} query={q} />
                  </span>
                  {p.secondary ? (
                    <span className="block truncate text-xs text-muted-foreground">
                      {p.secondary}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
          {ghost ? (
            <li className="hidden px-3 pt-1 pb-2 text-[11px] text-muted-foreground sm:block">
              {ts('tabToFill')}
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}

/** Bold the part of a suggestion the person already typed. */
function Highlight({ text, query }: { text: string; query: string }) {
  if (query && text.toLowerCase().startsWith(query.toLowerCase())) {
    // Keep vowel signs and hasanta with their letter so Bangla stays joined.
    let cut = query.length;
    while (cut < text.length && /[\p{M}\u09CD\u200C\u200D]/u.test(text[cut]!)) cut++;
    if (text[cut - 1] === '\u09CD' && cut < text.length) cut++;
    return (
      <>
        <span className="font-bold text-primary">{text.slice(0, cut)}</span>
        {text.slice(cut)}
      </>
    );
  }
  return <>{text}</>;
}
