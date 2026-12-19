'use client';

import type { AdminPartnerDto, VehicleDto } from '@rentbook/types';
import { Alert, Badge, Button, Card, Sheet, Textarea } from '@rentbook/ui';
import {
  api,
  dateTime,
  fileUrl,
  InviteShare,
  localPhone,
  money,
  RatingBadge,
  useAction,
  useErrorText,
} from '@rentbook/ui/client';
import { FileText, Phone } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { EditPartnerSheet, EditVehicleSheet } from './edit-partner-sheets';
import { vehicleIcons } from './vehicle-icons';

function Doc({ url, label }: { url: string | null; label: string }) {
  if (!url) return null;
  const isPdf = url.endsWith('.pdf');
  return (
    <a
      href={fileUrl(url)}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex flex-col gap-1 text-xs"
    >
      {isPdf ? (
        <span className="grid size-24 place-items-center rounded-xl border border-border bg-muted">
          <FileText className="size-6 text-muted-foreground" />
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={fileUrl(url)}
          alt={label}
          className="size-24 rounded-xl border border-border object-cover transition group-hover:opacity-80"
        />
      )}
      <span className="max-w-24 truncate text-muted-foreground">{label}</span>
    </a>
  );
}

const STATUS_VARIANT = {
  PENDING_VERIFICATION: 'warning',
  ACTIVE: 'success',
  BLOCKED: 'danger',
} as const;
const V_VARIANT = {
  PENDING_APPROVAL: 'warning',
  ACTIVE: 'success',
  INACTIVE: 'muted',
  REJECTED: 'danger',
} as const;

/** Owner/driver with papers and vehicles, plus approve / reject / block. */
export function PartnerCard({
  partner,
  onChange,
  onRemoved,
}: {
  partner: AdminPartnerDto;
  onChange: (p: AdminPartnerDto) => void;
  /** Called after the partner was deleted for good */
  onRemoved?: (p: AdminPartnerDto) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const action = useAction();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [sharing, setSharing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editVehicle, setEditVehicle] = useState<VehicleDto | null>(null);
  const [confirm, setConfirm] = useState<'partner' | string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const removePartner = async () => {
    const res = await action.run(() =>
      api<{ result: 'deleted' | 'deactivated'; partner?: AdminPartnerDto }>(
        `/admin/partners/${partner.id}`,
        { method: 'DELETE' },
      ),
    );
    if (!res) return;
    setConfirm(null);
    if (res.result === 'deleted') onRemoved?.(partner);
    else if (res.partner) {
      onChange(res.partner);
      setNotice(t('admin.partnerDeactivated', { name: partner.name }));
    }
  };
  const removeVehicle = async (id: string) => {
    const res = await action.run(() =>
      api<AdminPartnerDto>(`/admin/vehicles/${id}`, { method: 'DELETE' }),
    );
    if (res) {
      setConfirm(null);
      onChange(res);
    }
  };
  const pending =
    partner.status === 'PENDING_VERIFICATION' ||
    partner.vehicles.some((v) => v.status === 'PENDING_APPROVAL');

  const run = async (path: string, body: object = {}) => {
    const res = await action.run(() => api<AdminPartnerDto>(path, { body }));
    if (res) onChange(res);
    return res;
  };

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-lg font-semibold">{partner.name || '—'}</span>
            <Badge variant={STATUS_VARIANT[partner.status]}>
              {partner.status === 'ACTIVE'
                ? t('admin.approved')
                : partner.status === 'BLOCKED'
                  ? t('admin.blocked')
                  : t('admin.pending')}
            </Badge>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
            <a
              href={`tel:${localPhone(partner.phone)}`}
              className="inline-flex items-center gap-1 font-medium text-primary"
            >
              <Phone className="size-3.5" />
              {localPhone(partner.phone)}
            </a>
            <span>
              {partner.roles
                .filter((r) => r === 'OWNER' || r === 'DRIVER')
                .map((r) => t(`partner.apply.${r as 'OWNER' | 'DRIVER'}`))
                .join(' + ')}
            </span>
            {partner.fleetOwner ? (
              <span className="font-medium text-foreground">
                {t('admin.fleetOf', { name: partner.fleetOwner.name })} ·{' '}
                {localPhone(partner.fleetOwner.phone)}
              </span>
            ) : null}
            <span>
              {t('admin.joined')} {dateTime(partner.createdAt, locale)}
            </span>
            {partner.rating ? (
              <RatingBadge rating={partner.rating} count={partner.ratingCount} />
            ) : null}
            {partner.wallet ? (
              <span className={partner.wallet.balance < 0 ? 'text-red-700' : ''}>
                {t('admin.balance')} {money(partner.wallet.balance, locale)}
              </span>
            ) : null}
          </div>
          {partner.rejectReason ? (
            <div className="mt-1 text-xs text-destructive">{partner.rejectReason}</div>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setEditing(true)}>
            {t('admin.editPartner')}
          </Button>
          {pending ? (
            <>
              <Button variant="outline" onClick={() => setRejectOpen(true)} disabled={action.busy}>
                {t('admin.reject')}
              </Button>
              <Button
                onClick={() => void run(`/admin/partners/${partner.id}/approve`)}
                disabled={action.busy}
              >
                {t('admin.approve')}
              </Button>
            </>
          ) : partner.status === 'BLOCKED' ? (
            <Button
              variant="outline"
              onClick={() => void run(`/admin/users/${partner.id}/status`, { status: 'ACTIVE' })}
              disabled={action.busy}
            >
              {t('admin.unblock')}
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => setSharing(!sharing)}>
                {t('invite.sendLink')}
              </Button>
              <Button
                variant="ghost"
                className="text-destructive"
                onClick={() => void run(`/admin/users/${partner.id}/status`, { status: 'BLOCKED' })}
                disabled={action.busy}
              >
                {t('admin.block')}
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            className="text-destructive"
            onClick={() => setConfirm('partner')}
            disabled={action.busy}
          >
            {t('admin.removePartner')}
          </Button>
        </div>
      </div>
      {notice ? (
        <Alert variant="warning" className="mt-4">
          {notice}
        </Alert>
      ) : null}
      {confirm === 'partner' ? (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-destructive/30 bg-red-500/5 p-4">
          <p className="text-sm">{t('admin.removePartnerConfirm', { name: partner.name })}</p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setConfirm(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={action.busy}
              onClick={() => void removePartner()}
            >
              {t('admin.removePartner')}
            </Button>
          </div>
        </div>
      ) : null}
      {editing ? (
        <EditPartnerSheet
          partner={partner}
          onClose={() => setEditing(false)}
          onSaved={(p) => {
            setEditing(false);
            onChange(p);
          }}
        />
      ) : null}
      {editVehicle ? (
        <EditVehicleSheet
          vehicle={editVehicle}
          onClose={() => setEditVehicle(null)}
          onSaved={(p) => {
            setEditVehicle(null);
            onChange(p);
          }}
        />
      ) : null}
      {sharing ? (
        <div className="mt-4">
          <InviteShare name={partner.name} phone={partner.phone} owner={partner.fleetOwner?.name} />
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-3">
        <Doc url={partner.nidPhotoUrl} label={`${t('admin.nid')} ${partner.nidNumber ?? ''}`} />
        <Doc
          url={partner.licensePhotoUrl}
          label={`${t('admin.licence')} ${partner.licenseNumber ?? ''}`}
        />
      </div>

      {partner.vehicles.map((v) => {
        const Icon = vehicleIcons[v.type];
        return (
          <div key={v.id} className="mt-4 rounded-2xl border border-border p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Icon className="size-4 text-primary" />
              <span className="font-semibold">{v.registrationNumber}</span>
              <span className="text-muted-foreground">
                {t(`vehicles.${v.type}`)} · {[v.brand, v.model, v.color].filter(Boolean).join(' ')}
                {v.seats ? ` · ${v.seats} seats` : ''}
                {v.capacityKg ? ` · ${v.capacityKg} kg` : ''}
              </span>
              <Badge variant={V_VARIANT[v.status]}>{t(`partner.vehicleStatus.${v.status}`)}</Badge>
              {v.isOnline ? <Badge variant="success">{t('admin.online')}</Badge> : null}
            </div>
            <div className="mt-3 flex flex-wrap gap-3">
              {v.photoUrls.map((u, i) => (
                <Doc key={u} url={u} label={`${t('admin.photos')} ${i + 1}`} />
              ))}
              {v.paperUrls.map((u, i) => (
                <Doc key={u} url={u} label={`${t('admin.papers')} ${i + 1}`} />
              ))}
            </div>
            {partner.status === 'ACTIVE' && v.status === 'PENDING_APPROVAL' ? (
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  onClick={() =>
                    void action
                      .run(() => api(`/admin/vehicles/${v.id}/approve`, { body: {} }))
                      .then(() =>
                        onChange({
                          ...partner,
                          vehicles: partner.vehicles.map((x) =>
                            x.id === v.id ? { ...x, status: 'ACTIVE' } : x,
                          ),
                        }),
                      )
                  }
                >
                  {t('admin.approve')}
                </Button>
              </div>
            ) : null}
            {confirm === v.id ? (
              <div className="mt-3 flex flex-col gap-2 rounded-xl bg-red-500/5 p-3">
                <p className="text-sm">
                  {t('admin.removeVehicleConfirm', { reg: v.registrationNumber })}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setConfirm(null)}>
                    {t('common.cancel')}
                  </Button>
                  <Button
                    variant="destructive"
                    disabled={action.busy}
                    onClick={() => void removeVehicle(v.id)}
                  >
                    {t('admin.removePartner')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex gap-2">
                <Button variant="outline" onClick={() => setEditVehicle(v)}>
                  {t('admin.editVehicle')}
                </Button>
                <Button
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => setConfirm(v.id)}
                >
                  {t('admin.removePartner')}
                </Button>
              </div>
            )}
          </div>
        );
      })}

      {action.error ? (
        <Alert variant="danger" className="mt-3">
          {errorText(action.error)}
        </Alert>
      ) : null}

      <Sheet open={rejectOpen} onClose={() => setRejectOpen(false)} title={t('admin.reject')}>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t('admin.rejectReason')}
          maxLength={200}
        />
        <Button
          variant="destructive"
          size="lg"
          className="mt-4 w-full"
          disabled={!reason.trim() || action.busy}
          onClick={async () => {
            if (await run(`/admin/partners/${partner.id}/reject`, { reason: reason.trim() }))
              setRejectOpen(false);
          }}
        >
          {t('admin.reject')}
        </Button>
      </Sheet>
    </Card>
  );
}
