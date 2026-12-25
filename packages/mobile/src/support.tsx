import type { TicketDto, TicketStatus } from '@rentbook/types';
import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { api } from './api';
import { useAction, useApi } from './hooks';
import { useErrorText, useI18n } from './i18n';
import { colors, radius } from './theme';
import { Badge, Banner, Button, Card, Empty, Field, Input, Loading, Muted, Title } from './ui';

const tone: Record<TicketStatus, 'warning' | 'primary' | 'muted'> = {
  OPEN: 'warning',
  ANSWERED: 'primary',
  CLOSED: 'muted',
};

function Thread({ id, onBack }: { id: string; onBack: () => void }) {
  const { m, dateTime } = useI18n();
  const errorText = useErrorText();
  const { data, error, loading, setData } = useApi<TicketDto>(`/support/${id}`, {
    interval: 15000,
  });
  const action = useAction();
  const [body, setBody] = useState('');
  const send = async () => {
    const updated = await action.run(() =>
      api<TicketDto>(`/support/${id}/messages`, { body: { body } }),
    );
    if (updated) {
      setData(updated);
      setBody('');
    }
  };
  return (
    <View style={{ gap: 12 }}>
      <Button
        variant="ghost"
        title={`← ${m.support.title}`}
        onPress={onBack}
        style={{ alignSelf: 'flex-start' }}
      />
      {loading && !data ? <Loading /> : null}
      {error ? <Banner tone="danger">{errorText(error)}</Banner> : null}
      {data ? (
        <>
          <View style={{ gap: 4 }}>
            <Muted>{data.code}</Muted>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
              {data.subject}
            </Text>
            <Badge label={m.support.status[data.status]} tone={tone[data.status]} />
          </View>
          {(data.messages ?? []).map((msg) => {
            const mine = !msg.fromStaff;
            return (
              <View
                key={msg.id}
                style={{
                  alignSelf: mine ? 'flex-end' : 'flex-start',
                  maxWidth: '85%',
                  backgroundColor: mine ? colors.primary : colors.card,
                  borderColor: colors.border,
                  borderWidth: mine ? 0 : 1,
                  borderRadius: radius.lg,
                  padding: 12,
                  gap: 4,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: mine ? '#ffffffcc' : colors.muted,
                  }}
                >
                  {msg.fromStaff ? m.support.team : m.support.you}
                </Text>
                <Text style={{ fontSize: 15, color: mine ? '#fff' : colors.text }}>{msg.body}</Text>
                <Text
                  style={{
                    fontSize: 10,
                    color: mine ? '#ffffffaa' : colors.muted,
                    textAlign: 'right',
                  }}
                >
                  {dateTime(msg.createdAt)}
                </Text>
              </View>
            );
          })}
          <Input
            value={body}
            onChangeText={setBody}
            placeholder={m.support.reply}
            multiline
            maxLength={2000}
          />
          {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}
          <Button
            title={m.support.send}
            disabled={!body.trim()}
            busy={action.busy}
            onPress={() => void send()}
          />
        </>
      ) : null}
    </View>
  );
}

/** Help & support: list, new request and chat on one screen (customer and driver apps). */
export function SupportCenter({
  tripId,
  supportPhone,
}: {
  tripId?: string;
  supportPhone?: string | null;
}) {
  const { m, dateTime } = useI18n();
  const errorText = useErrorText();
  const [view, setView] = useState<'list' | 'new' | string>(tripId ? 'new' : 'list');
  const [notice, setNotice] = useState(false);
  const list = useApi<TicketDto[]>(view === 'list' ? '/support' : null);
  const action = useAction();
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  if (view !== 'list' && view !== 'new') return <Thread id={view} onBack={() => setView('list')} />;

  if (view === 'new') {
    const submit = async () => {
      const created = await action.run(() =>
        api<TicketDto>('/support', { body: { subject, body, tripId } }),
      );
      if (created) {
        setNotice(true);
        setSubject('');
        setBody('');
        setView(created.id);
      }
    };
    return (
      <View style={{ gap: 14 }}>
        <Button
          variant="ghost"
          title={`← ${m.support.title}`}
          onPress={() => setView('list')}
          style={{ alignSelf: 'flex-start' }}
        />
        <Title>{m.support.newTicket}</Title>
        <Field label={m.support.subject}>
          <Input
            value={subject}
            onChangeText={setSubject}
            placeholder={m.support.subjectPlaceholder}
            maxLength={120}
          />
        </Field>
        <Field label={m.support.message}>
          <Input
            value={body}
            onChangeText={setBody}
            placeholder={m.support.messagePlaceholder}
            multiline
            maxLength={2000}
          />
        </Field>
        {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}
        <Button
          size="lg"
          title={m.support.send}
          disabled={subject.trim().length < 3 || body.trim().length < 2}
          busy={action.busy}
          onPress={() => void submit()}
        />
      </View>
    );
  }

  return (
    <View style={{ gap: 14 }}>
      <Title sub={m.support.subtitle}>{m.support.title}</Title>
      {notice ? <Banner tone="success">{m.support.sent}</Banner> : null}
      <Button size="lg" title={`+ ${m.support.newTicket}`} onPress={() => setView('new')} />
      {supportPhone ? (
        <Button
          variant="outline"
          title={`📞 ${m.support.callInstead}: ${supportPhone}`}
          onPress={() => void Linking.openURL(`tel:${supportPhone}`)}
        />
      ) : null}
      {list.loading && !list.data ? <Loading /> : null}
      {list.error ? <Banner tone="danger">{errorText(list.error)}</Banner> : null}
      {list.data && !list.data.length ? <Empty icon="💬" title={m.support.empty} /> : null}
      {list.data?.map((ticket) => (
        <Pressable key={ticket.id} onPress={() => setView(ticket.id)}>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.text }}>
                {ticket.subject}
              </Text>
              <Badge label={m.support.status[ticket.status]} tone={tone[ticket.status]} />
            </View>
            {ticket.lastMessage ? <Muted>{ticket.lastMessage}</Muted> : null}
            <Muted style={{ fontSize: 12 }}>
              {ticket.code} · {dateTime(ticket.updatedAt)}
            </Muted>
          </Card>
        </Pressable>
      ))}
    </View>
  );
}
