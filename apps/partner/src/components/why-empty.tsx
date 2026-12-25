'use client';

import { describePoint, type RequestFeedInfoDto } from '@rentbook/types';
import { Card, EmptyState } from '@rentbook/ui';
import { dateTime, number, useApi } from '@rentbook/ui/client';
import { Inbox } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

/** No bookings nearby: say which vehicle, place and distance the list is based on. */
export function WhyEmpty() {
  const t = useTranslations();
  const locale = useLocale();
  const { data } = useApi<RequestFeedInfoDto>('/partner/requests/info', { interval: 30_000 });
  return (
    <div className="flex flex-col gap-3">
      <EmptyState icon={<Inbox className="size-5" />} title={t('partner.noRequests')} />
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
                {data.location.at
                  ? t('partner.whyPlace', {
                      place: describePoint(data.location, locale === 'en' ? 'en' : 'bn').label,
                      time: dateTime(data.location.at, locale),
                    })
                  : t('partner.whyArea', {
                      place: describePoint(data.location, locale === 'en' ? 'en' : 'bn').label,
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
