'use client';

import type { PartnerProfileDto } from '@rentbook/types';
import { Alert, Button, Card, cn, Field, Input } from '@rentbook/ui';
import { api, FileUpload, fileUrl, Hotline, useAction, useErrorText } from '@rentbook/ui/client';
import {
  ArrowLeft,
  ArrowRight,
  Car,
  Check,
  CloudCheck,
  FileText,
  IdCard,
  Pencil,
  Send,
  SteeringWheel,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { LogOutLink, PartnerGate, useProfile } from '@/components/partner-context';
import {
  emptyVehicle,
  VehicleForm,
  vehicleBody,
  vehicleErrors,
  type VehicleInput,
} from '@/components/vehicle-form';
import { vehicleIcons } from '@/components/vehicle-icons';
import { useRouter } from '@/i18n/navigation';

type Role = 'OWNER' | 'DRIVER';
type Step = 'you' | 'papers' | 'vehicle' | 'review';
const STEPS: Step[] = ['you', 'papers', 'vehicle', 'review'];
const STEP_ICONS: Record<Step, LucideIcon> = {
  you: UserRound,
  papers: IdCard,
  vehicle: Car,
  review: Send,
};

interface Draft {
  step: Step;
  name: string;
  role: Role;
  drivesSelf: boolean;
  nidNumber: string;
  nidPhotoUrl: string | null;
  licenseNumber: string;
  licensePhotoUrl: string | null;
  vehicle: VehicleInput;
}

const draftKey = (userId: string) => `rentbook:partner-apply:${userId}`;

/** Start from what the server already has (a re-application), then any draft saved on this device. */
function initialDraft(p: PartnerProfileDto): Draft {
  const existing = p.vehicles[0];
  const base: Draft = {
    step: 'you',
    name: p.me.name ?? '',
    role: p.me.roles.includes('OWNER') || !p.me.roles.includes('DRIVER') ? 'OWNER' : 'DRIVER',
    drivesSelf: p.me.roles.includes('DRIVER') || !p.me.roles.includes('OWNER'),
    nidNumber: p.nidNumber ?? '',
    nidPhotoUrl: p.nidPhotoUrl,
    licenseNumber: p.licenseNumber ?? '',
    licensePhotoUrl: p.licensePhotoUrl,
    vehicle: existing
      ? {
          type: existing.type,
          registrationNumber: existing.registrationNumber,
          brand: existing.brand ?? '',
          model: existing.model ?? '',
          color: existing.color ?? '',
          seats: existing.seats ? String(existing.seats) : '',
          capacityKg: existing.capacityKg ? String(existing.capacityKg) : '',
          photoUrls: existing.photoUrls,
          paperUrls: existing.paperUrls,
        }
      : emptyVehicle,
  };
  if (typeof window === 'undefined') return base;
  try {
    const saved = localStorage.getItem(draftKey(p.me.id));
    if (!saved) return base;
    const draft = JSON.parse(saved) as Partial<Draft>;
    return {
      ...base,
      ...draft,
      step: draft.step && STEPS.includes(draft.step) ? draft.step : 'you',
      vehicle: { ...base.vehicle, ...draft.vehicle },
    };
  } catch {
    return base;
  }
}

function ApplyWizard() {
  const t = useTranslations();
  const errorText = useErrorText();
  const router = useRouter();
  const profile = useProfile();
  const p = profile.data!;
  const [d, setD] = useState<Draft>(() => initialDraft(p));
  const [showErrors, setShowErrors] = useState(false);
  const action = useAction();
  const top = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const set = (patch: Partial<Draft>) => setD((prev) => ({ ...prev, ...patch }));
  const needsLicence = d.role === 'DRIVER' || d.drivesSelf;
  const index = STEPS.indexOf(d.step);

  // Save every change on this device so a dropped connection or a closed tab loses nothing.
  useEffect(() => {
    try {
      localStorage.setItem(draftKey(p.me.id), JSON.stringify(d));
    } catch {
      // Private mode or full storage: the form still works, it just isn't saved.
    }
  }, [d, p.me.id]);

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (d.name.trim().length < 2) e.name = t('partner.apply.err.name');
    if (!/^\d{10,17}$/.test(d.nidNumber)) e.nidNumber = t('partner.apply.err.nidNumber');
    if (!d.nidPhotoUrl) e.nidPhoto = t('partner.apply.err.nidPhoto');
    if (needsLicence && !d.licenseNumber.trim())
      e.licenseNumber = t('partner.apply.err.licenseNumber');
    if (needsLicence && !d.licensePhotoUrl) e.licensePhoto = t('partner.apply.err.licensePhoto');
    return e;
  }, [d, needsLicence, t]);
  const vErrors = useMemo(
    () => vehicleErrors(d.vehicle, (key) => t(`partner.apply.err.${key}`)),
    [d.vehicle, t],
  );
  const stepValid: Record<Step, boolean> = {
    you: !errors.name,
    papers: !errors.nidNumber && !errors.nidPhoto && !errors.licenseNumber && !errors.licensePhoto,
    vehicle: Object.keys(vErrors).length === 0,
    review: true,
  };

  // Bring the first problem into view: on a phone it is often below the fold.
  const scrollToError = () =>
    requestAnimationFrame(() =>
      formRef.current
        ?.querySelector('.text-xs.text-destructive')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    );
  const go = (step: Step | undefined) => {
    if (!step) return;
    setShowErrors(false);
    set({ step });
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const next = () => {
    if (!stepValid[d.step]) {
      setShowErrors(true);
      scrollToError();
      return;
    }
    go(STEPS[index + 1]);
  };
  const back = () => go(STEPS[index - 1]);

  const submit = async () => {
    const firstBad = STEPS.find((s) => !stepValid[s]);
    if (firstBad) {
      set({ step: firstBad });
      setShowErrors(true);
      scrollToError();
      return;
    }
    const res = await action.run(() =>
      api('/partner/apply', {
        body: {
          name: d.name.trim(),
          role: d.role,
          drivesSelf: d.role === 'DRIVER' ? true : d.drivesSelf,
          nidNumber: d.nidNumber,
          nidPhotoUrl: d.nidPhotoUrl,
          licenseNumber: needsLicence ? d.licenseNumber.trim() : undefined,
          licensePhotoUrl: needsLicence ? d.licensePhotoUrl : undefined,
          vehicle: vehicleBody(d.vehicle),
        },
      }),
    );
    if (res) {
      try {
        localStorage.removeItem(draftKey(p.me.id));
      } catch {
        // nothing saved to clear
      }
      await profile.reload();
      router.replace('/');
    }
  };

  const err = (key: string) => (showErrors ? errors[key] : undefined);
  const last = d.step === 'review';

  return (
    <form
      ref={formRef}
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (last) void submit();
        else next();
      }}
    >
      <div ref={top} className="scroll-mt-4">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{t('partner.apply.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('partner.apply.subtitle')}</p>
      </div>

      <Stepper current={index} valid={stepValid} onPick={(i) => go(STEPS[i])} />

      <Card className="flex flex-col gap-5 p-5 sm:p-6">
        {d.step === 'you' ? (
          <>
            <StepHeading title={t('partner.apply.youTitle')} hint={t('partner.apply.youHint')} />
            <Field label={t('partner.apply.name')} error={err('name')}>
              <Input
                value={d.name}
                onChange={(e) => set({ name: e.target.value })}
                maxLength={60}
                autoComplete="name"
                autoFocus={!d.name}
              />
            </Field>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">{t('partner.apply.role')}</span>
              <div className="grid gap-2 sm:grid-cols-2">
                <RoleCard
                  icon={Car}
                  title={t('partner.apply.OWNER')}
                  hint={t('partner.apply.OWNERHint')}
                  selected={d.role === 'OWNER'}
                  onClick={() => set({ role: 'OWNER' })}
                />
                <RoleCard
                  icon={SteeringWheel}
                  title={t('partner.apply.DRIVER')}
                  hint={t('partner.apply.DRIVERHint')}
                  selected={d.role === 'DRIVER'}
                  onClick={() => set({ role: 'DRIVER' })}
                />
              </div>
            </div>
            {d.role === 'OWNER' ? (
              <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border px-4 py-3">
                <span className="flex flex-col">
                  <span className="text-sm font-medium">{t('partner.apply.drivesSelf')}</span>
                  <span className="text-xs text-muted-foreground">
                    {t('partner.apply.drivesSelfHint')}
                  </span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={d.drivesSelf}
                  onChange={(e) => set({ drivesSelf: e.target.checked })}
                  className="peer sr-only"
                />
                <span
                  aria-hidden
                  className="relative h-7 w-12 shrink-0 rounded-full bg-muted transition peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-card after:shadow after:transition peer-checked:after:translate-x-5"
                />
              </label>
            ) : null}
          </>
        ) : null}

        {d.step === 'papers' ? (
          <>
            <StepHeading
              title={t('partner.apply.papersTitle')}
              hint={t('partner.apply.papersHint')}
            />
            <Field
              label={t('partner.apply.nidNumber')}
              error={err('nidNumber')}
              hint={t('partner.apply.nidHint')}
            >
              <Input
                value={d.nidNumber}
                onChange={(e) => set({ nidNumber: e.target.value.replace(/\D/g, '') })}
                inputMode="numeric"
                maxLength={17}
              />
            </Field>
            <FileUpload
              label={t('partner.apply.nidPhoto')}
              value={d.nidPhotoUrl}
              onChange={(nidPhotoUrl) => set({ nidPhotoUrl })}
              required
              hint={t('partner.apply.photoHint')}
              error={err('nidPhoto')}
            />
            {needsLicence ? (
              <>
                <div className="h-px bg-border" />
                <Field label={t('partner.apply.licenseNumber')} error={err('licenseNumber')}>
                  <Input
                    value={d.licenseNumber}
                    onChange={(e) => set({ licenseNumber: e.target.value.toUpperCase() })}
                    maxLength={30}
                  />
                </Field>
                <FileUpload
                  label={t('partner.apply.licensePhoto')}
                  value={d.licensePhotoUrl}
                  onChange={(licensePhotoUrl) => set({ licensePhotoUrl })}
                  required
                  hint={t('partner.apply.photoHint')}
                  error={err('licensePhoto')}
                />
              </>
            ) : null}
          </>
        ) : null}

        {d.step === 'vehicle' ? (
          <>
            <StepHeading
              title={
                d.role === 'DRIVER'
                  ? t('partner.apply.vehicleDriverTitle')
                  : t('partner.apply.vehicleTitle')
              }
              hint={t('partner.apply.vehicleHint')}
            />
            <VehicleForm
              value={d.vehicle}
              onChange={(vehicle) => set({ vehicle })}
              errors={showErrors ? vErrors : {}}
            />
          </>
        ) : null}

        {d.step === 'review' ? <Review d={d} needsLicence={needsLicence} onEdit={go} /> : null}
      </Card>

      {showErrors && !stepValid[d.step] ? (
        <Alert variant="warning">{t('partner.apply.required')}</Alert>
      ) : null}
      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <CloudCheck className="size-4" />
        {t('partner.apply.draftSaved')}
      </p>

      {/* Big thumb-reach buttons stay at the bottom of the screen on phones. */}
      <div className="sticky bottom-0 z-20 -mx-4 border-t border-border bg-background/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <div className="flex gap-3">
          {index > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-14 px-5"
              onClick={back}
              aria-label={t('common.back')}
            >
              <ArrowLeft />
              <span className="hidden sm:inline">{t('common.back')}</span>
            </Button>
          ) : null}
          <Button type="submit" size="lg" className="h-14 flex-1 text-base" disabled={action.busy}>
            {last
              ? action.busy
                ? t('partner.apply.submitting')
                : t('partner.apply.submit')
              : t('partner.apply.continue')}
            {last ? <Check /> : <ArrowRight />}
          </Button>
        </div>
      </div>
    </form>
  );
}

function Stepper({
  current,
  valid,
  onPick,
}: {
  current: number;
  valid: Record<Step, boolean>;
  onPick: (index: number) => void;
}) {
  const t = useTranslations();
  return (
    <nav aria-label={t('partner.apply.stepOf', { current: current + 1, total: STEPS.length })}>
      <div className="mb-2 text-xs font-medium text-muted-foreground">
        {t('partner.apply.stepOf', { current: current + 1, total: STEPS.length })}
      </div>
      <ol className="grid grid-cols-4 gap-2">
        {STEPS.map((step, i) => {
          const Icon = STEP_ICONS[step];
          const done = i < current;
          const active = i === current;
          // Earlier steps can always be revisited; a later one only once everything before it is filled.
          const reachable = i <= current || STEPS.slice(0, i).every((s) => valid[s]);
          return (
            <li key={step}>
              <button
                type="button"
                disabled={!reachable || active}
                onClick={() => onPick(i)}
                aria-current={active ? 'step' : undefined}
                className="group flex w-full flex-col items-center gap-1.5 disabled:cursor-default"
              >
                <span
                  className={cn(
                    'h-1.5 w-full rounded-full transition-colors',
                    done || active ? 'bg-primary' : 'bg-muted',
                  )}
                />
                <span
                  className={cn(
                    'flex items-center gap-1 text-[11px] font-medium sm:text-xs',
                    active ? 'text-primary' : done ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {done ? <Check className="size-3.5" /> : <Icon className="size-3.5" />}
                  {t(`partner.apply.steps.${step}`)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function StepHeading({ title, hint }: { title: string; hint: string }) {
  return (
    <div>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}

function RoleCard({
  icon: Icon,
  title,
  hint,
  selected,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  hint: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        'flex min-h-16 items-center gap-3 rounded-2xl border p-4 text-left transition',
        selected
          ? 'border-primary bg-primary/5 ring-1 ring-primary'
          : 'border-border hover:bg-muted/60',
      )}
    >
      <span
        className={cn(
          'grid size-11 shrink-0 place-items-center rounded-xl',
          selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
        )}
      >
        <Icon className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">{title}</span>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </span>
      <span
        className={cn(
          'grid size-5 shrink-0 place-items-center rounded-full border-2',
          selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
        )}
      >
        {selected ? <Check className="size-3" strokeWidth={3} /> : null}
      </span>
    </button>
  );
}

function Review({
  d,
  needsLicence,
  onEdit,
}: {
  d: Draft;
  needsLicence: boolean;
  onEdit: (step: Step) => void;
}) {
  const t = useTranslations();
  const v = d.vehicle;
  const VIcon = vehicleIcons[v.type];
  const details = [v.brand, v.model, v.color]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(' · ');
  const roleText =
    d.role === 'DRIVER'
      ? t('partner.apply.DRIVER')
      : d.drivesSelf
        ? `${t('partner.apply.OWNER')} · ${t('partner.apply.drivesSelf')}`
        : t('partner.apply.OWNER');

  return (
    <>
      <StepHeading title={t('partner.apply.reviewTitle')} hint={t('partner.apply.reviewHint')} />
      <ReviewBlock title={t('partner.apply.steps.you')} onEdit={() => onEdit('you')}>
        <Row label={t('partner.apply.name')} value={d.name.trim()} />
        <Row label={t('partner.apply.role')} value={roleText} />
      </ReviewBlock>
      <ReviewBlock title={t('partner.apply.papersTitle')} onEdit={() => onEdit('papers')}>
        <Row label={t('partner.apply.nidNumber')} value={d.nidNumber} />
        {needsLicence ? (
          <Row label={t('partner.apply.licenseNumber')} value={d.licenseNumber} />
        ) : null}
        <Thumbs
          urls={[d.nidPhotoUrl, needsLicence ? d.licensePhotoUrl : null].filter(
            (u): u is string => !!u,
          )}
        />
      </ReviewBlock>
      <ReviewBlock
        title={
          d.role === 'DRIVER'
            ? t('partner.apply.vehicleDriverTitle')
            : t('partner.apply.vehicleTitle')
        }
        onEdit={() => onEdit('vehicle')}
      >
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <VIcon className="size-5" />
          </span>
          <div className="min-w-0">
            <div className="font-semibold">{v.registrationNumber}</div>
            <div className="truncate text-xs text-muted-foreground">
              {t(`vehicles.${v.type}`)}
              {details ? ` · ${details}` : ''}
            </div>
          </div>
        </div>
        <Thumbs urls={[...v.photoUrls, ...v.paperUrls]} />
        <div className="flex gap-4 text-xs text-muted-foreground">
          <span>
            {t('partner.apply.vehiclePhotos')}:{' '}
            {t('partner.apply.photos', { count: v.photoUrls.length })}
          </span>
          <span className="flex items-center gap-1">
            <FileText className="size-3.5" />
            {t('partner.apply.photos', { count: v.paperUrls.length })}
          </span>
        </div>
      </ReviewBlock>
    </>
  );
}

function ReviewBlock({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: ReactNode;
}) {
  const t = useTranslations();
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          className="-mr-2 flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary hover:bg-primary/5"
        >
          <Pencil className="size-3.5" />
          {t('common.edit')}
        </button>
      </div>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const t = useTranslations();
  return (
    <div className="flex items-baseline justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value || t('partner.apply.notGiven')}</span>
    </div>
  );
}

function Thumbs({ urls }: { urls: string[] }) {
  if (urls.length === 0) return null;
  return (
    <div className="flex gap-2 overflow-x-auto">
      {urls.map((url, i) =>
        url.endsWith('.pdf') ? (
          <span
            key={`${i}-${url}`}
            className="grid size-16 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground"
          >
            <FileText className="size-5" />
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${i}-${url}`}
            src={fileUrl(url)}
            alt=""
            className="size-16 shrink-0 rounded-xl object-cover"
          />
        ),
      )}
    </div>
  );
}

export default function ApplyPage() {
  const t = useTranslations();
  return (
    <PartnerGate>
      <div className="min-h-dvh bg-muted/40">
        <header className="mx-auto flex max-w-xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2 font-bold">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              R
            </span>
            {t('partner.title')}
          </div>
          <div className="flex items-center gap-1">
            <LogOutLink />
            <LocaleSwitcher />
          </div>
        </header>
        <div className="mx-auto max-w-xl px-4 pb-6">
          <ApplyWizard />
          <Hotline audience="partner" className="mt-4" />
        </div>
      </div>
    </PartnerGate>
  );
}
