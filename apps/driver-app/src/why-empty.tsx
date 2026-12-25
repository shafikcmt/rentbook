import { Card, colors, Empty, Muted, useApi, useI18n } from '@rentbook/mobile';
import { describePoint, type RequestFeedInfoDto } from '@rentbook/types';
import { Text } from 'react-native';

/** No bookings nearby: say which vehicle, place and distance the list is based on. */
export function WhyEmpty() {
  const { m, f, num, dateTime, locale } = useI18n();
  const { data } = useApi<RequestFeedInfoDto>('/partner/requests/info', { interval: 30_000 });
  const p = m.partner;
  return (
    <>
      <Empty icon="📭" title={p.noRequests} />
      {data ? (
        <Card>
          <Text style={{ fontWeight: '700', color: colors.text }}>{p.whyEmpty}</Text>
          <Muted>
            •{' '}
            {f(p.whyVehicle, {
              vehicle: m.vehicles[data.vehicleType],
              reg: data.registrationNumber,
            })}
          </Muted>
          <Muted>• {f(p.whyFixed, { km: num(data.fixedKm) })}</Muted>
          <Muted>• {f(p.whyBidding, { km: num(data.biddingKm) })}</Muted>
          {data.location ? (
            <Muted>
              •{' '}
              {f(data.location.at ? p.whyPlace : p.whyArea, {
                place: describePoint(data.location, locale === 'en' ? 'en' : 'bn').label,
                time: data.location.at ? dateTime(data.location.at) : '',
              })}
            </Muted>
          ) : null}
          {data.tooFar ? (
            <Text style={{ fontWeight: '600', color: colors.text }}>
              {f(p.whyFar, { count: num(data.tooFar) })}
            </Text>
          ) : null}
          {data.otherTypes ? (
            <Text style={{ fontWeight: '600', color: colors.text }}>
              {f(p.whyOther, { count: num(data.otherTypes) })}
            </Text>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}
