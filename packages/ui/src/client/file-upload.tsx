'use client';

import { Camera, CheckCircle2, FileText, Loader2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { cn } from '../lib/utils';
import { api, fileUrl } from './api';
import { useErrorText } from './error-text';
import { useAction } from './hooks';

/** Downscale big phone photos before upload: saves data on slow networks. */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.size < 400_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.82),
    );
    return blob ?? file;
  } catch {
    return file;
  }
}

/** One photo/document slot with preview. */
export function FileUpload({
  label,
  value,
  onChange,
  required,
  hint,
  error,
  invalid,
}: {
  label: string;
  value: string | null;
  onChange: (url: string | null) => void;
  required?: boolean;
  hint?: string;
  error?: string;
  /** Red border without a message (the parent shows it). */
  invalid?: boolean;
}) {
  const t = useTranslations('common');
  const errorText = useErrorText();
  const input = useRef<HTMLInputElement>(null);
  const action = useAction();
  const [isPdf, setIsPdf] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setIsPdf(file.type === 'application/pdf');
    const body = new FormData();
    const blob = await shrink(file);
    body.append('file', blob, blob === file ? file.name : 'photo.jpg');
    const res = await action.run(() => api<{ url: string }>('/uploads', { body }));
    if (res) onChange(res.url);
  };

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <span className="text-sm font-medium">
          {label}
          {required ? <span className="text-destructive"> *</span> : null}
        </span>
      ) : null}
      <div
        className={cn(
          'relative flex h-28 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition',
          value
            ? 'border-primary/40 bg-primary/5'
            : error || invalid
              ? 'border-destructive/60 bg-destructive/5'
              : 'border-border bg-muted/50 hover:bg-muted',
        )}
      >
        {value && !isPdf && !value.endsWith('.pdf') ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={fileUrl(value)}
            alt={label}
            className="absolute inset-0 size-full object-cover"
          />
        ) : null}
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="relative z-10 flex min-h-11 items-center gap-2 rounded-xl bg-card/90 px-4 text-sm font-medium shadow-sm"
        >
          {action.busy ? (
            <Loader2 className="size-4 animate-spin" />
          ) : value ? (
            value.endsWith('.pdf') ? (
              <FileText className="size-4 text-primary" />
            ) : (
              <CheckCircle2 className="size-4 text-primary" />
            )
          ) : (
            <Camera className="size-4" />
          )}
          {action.busy ? t('uploading') : value ? t('uploaded') : t('upload')}
        </button>
        {value ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="absolute right-2 top-2 z-10 grid size-8 place-items-center rounded-full bg-card/90"
            aria-label="Remove"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>
      {action.error ? (
        <span className="text-xs text-destructive">{errorText(action.error)}</span>
      ) : error && !value ? (
        <span className="text-xs font-medium text-destructive">{error}</span>
      ) : hint ? (
        <span className="text-xs text-muted-foreground">{hint}</span>
      ) : null}
      <input
        ref={input}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}

/** Several photos (vehicle photos, papers). */
export function MultiUpload({
  label,
  values,
  onChange,
  max = 4,
  required,
  hint,
  error,
}: {
  label: string;
  values: string[];
  onChange: (urls: string[]) => void;
  max?: number;
  required?: boolean;
  hint?: string;
  error?: string;
}) {
  const slots = [...values, ...(values.length < max ? [null] : [])];
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </span>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {slots.map((url, i) => (
          <FileUpload
            key={url ?? `empty-${i}`}
            label=""
            value={url}
            onChange={(next) => {
              const copy = [...values];
              if (next) copy[i] = next;
              else copy.splice(i, 1);
              onChange(copy.filter(Boolean));
            }}
            invalid={!!error && values.length === 0}
          />
        ))}
      </div>
      {error && values.length === 0 ? (
        <span className="text-xs font-medium text-destructive">{error}</span>
      ) : hint ? (
        <span className="text-xs text-muted-foreground">{hint}</span>
      ) : null}
    </div>
  );
}
