'use client';

import { describePoint, type RequestFeedInfoDto } from '@rentbook/types';
import { Card } from '@rentbook/ui';
import { dateTime, number, useApi } from '@rentbook/ui/client';
import { Radar } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

/** No bookings nearby: say which vehicle, place and distance the list is based on. */
export function WhyEmpty() {
  const t = useTranslations();
  const locale = useLocale();
  const { data } = useApi<RequestFeedInfoDto>('/partner/requests/info', { interval: 30_000 });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col items-center gap-3 rounded-3xl bg-card px-6 py-8 text-center">
        <span className="relative grid size-28 place-items-center">
          <span className="absolute inset-0 animate-radar rounded-full bg-primary/40" />
          <span className="absolute inset-0 animate-radar rounded-full bg-primary/40 [animation-delay:1.2s]" />
          <span className="relative grid size-12 place-items-center rounded-full bg-primary text-primary-foreground">
            <Radar className="size-6" />
          </span>
        </span>
        <p className="font-semibold">{t('partner.noRequests')}</p>
      </div>
      {data ? (
        <Card className="p-4 text-sm">
          <h3 className="font-semibold">{t('partner.whyEmpty')}</h3>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-muted-foreground">
            <li>
              {t('partner.whyVehicle', {
                vehicle: t(`vehicles.${data.vehicleType}`),
                reg: data.registrationNumber,
              })}
            </li>
            <li>{t('partner.whyFixed', { km: number(data.fixedKm, locale) })}</li>
            <li>{t('partner.whyBidding', { km: number(data.biddingKm, locale) })}</li>
            {data.location ? (
              <li>
                {t('partner.whyPlace', {
                  place: describePoint(data.location, locale === 'en' ? 'en' : 'bn').label,
                  time: dateTime(data.location.at, locale),
                })}
              </li>
            ) : null}
          </ul>
          {data.tooFar ? (
            <p className="mt-3 font-medium">
              {t('partner.whyFar', { count: number(data.tooFar, locale) })}
            </p>
          ) : null}
          {data.otherTypes ? (
            <p className="mt-1.5 font-medium">
              {t('partner.whyOther', { count: number(data.otherTypes, locale) })}
            </p>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}
