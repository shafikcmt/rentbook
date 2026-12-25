'use client';

import { describePoint, suggestPlaces, type PlaceSuggestion } from '@rentbook/types';
import { Alert, Button, Card, Input } from '@rentbook/ui';
import { api, useAction, useErrorText, type MapPoint } from '@rentbook/ui/client';
import { MapPin } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

/**
 * For a computer (or VPN) that cannot give a real position: the driver types their area and
 * nearby bookings are matched from there. The next real GPS position replaces it, and it is
 * never shown to a customer as the driver's live location.
 */
export function AreaPicker({ area, onSaved }: { area: MapPoint | null; onSaved: () => void }) {
  const t = useTranslations('partner');
  const locale = useLocale() === 'en' ? 'en' : 'bn';
  const errorText = useErrorText();
  const action = useAction();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const options = text.trim() ? suggestPlaces(text, locale, 6) : [];

  const pick = async (place: PlaceSuggestion) => {
    const res = await action.run(() =>
      api('/partner/location', { body: { lat: place.lat, lng: place.lng, manual: true } }),
    );
    if (!res) return;
    setEditing(false);
    setText('');
    onSaved();
  };

  if (area && !editing) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
        <span className="flex items-center gap-2 font-medium">
          <MapPin className="size-4 text-primary" />
          {t('myArea', { place: describePoint(area, locale).label })}
        </span>
        <Button variant="outline" onClick={() => setEditing(true)}>
          {t('changeArea')}
        </Button>
      </Card>
    );
  }
  return (
    <Card className="flex flex-col gap-2 p-4">
      <label htmlFor="driver-area" className="font-semibold">
        {t('setAreaTitle')}
      </label>
      <Input
        id="driver-area"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('setAreaPlaceholder')}
        autoComplete="off"
        maxLength={60}
      />
      {options.map((place) => (
        <button
          key={place.id}
          type="button"
          disabled={action.busy}
          onClick={() => void pick(place)}
          className="flex min-h-11 items-center gap-2 rounded-xl bg-muted/60 px-3 text-left text-sm font-medium hover:bg-muted"
        >
          <MapPin className="size-4 shrink-0 text-primary" />
          {place.label}
        </button>
      ))}
      <p className="text-xs text-muted-foreground">{t('setAreaHint')}</p>
      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
    </Card>
  );
}
