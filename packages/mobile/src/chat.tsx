import type { ChatDto, ChatMessageDto } from '@rentbook/types';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { api } from './api';
import { useAction, useApi } from './hooks';
import { useErrorText, useI18n } from './i18n';
import { colors, radius } from './theme';
import { Banner, Button, Input, Loading, Muted, Sheet } from './ui';

function ChatPanel({ tripId, role }: { tripId: string; role: 'customer' | 'driver' }) {
  const { m, dateTime } = useI18n();
  const errorText = useErrorText();
  const { data, error, loading, setData } = useApi<ChatDto>(`/chat/${tripId}`, { interval: 4000 });
  const action = useAction();
  const [body, setBody] = useState('');
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const send = async (text: string) => {
    if (!text.trim() || !data) return;
    const sent = await action.run(() =>
      api<ChatMessageDto>(`/chat/${tripId}`, { body: { body: text.trim() } }),
    );
    if (sent) {
      setData({ ...data, messages: [...data.messages, sent] });
      setBody('');
    }
  };
  const quick = Object.values(role === 'customer' ? m.chat.quickCustomer : m.chat.quickDriver);
  if (loading && !data) return <Loading />;
  return (
    <View style={{ gap: 10 }}>
      {error ? <Banner tone="danger">{errorText(error)}</Banner> : null}
      <ScrollView
        ref={scroll}
        style={{ maxHeight: 340 }}
        contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        {data?.messages.length ? (
          data.messages.map((msg) => (
            <View
              key={msg.id}
              style={{
                alignSelf: msg.mine ? 'flex-end' : 'flex-start',
                maxWidth: '85%',
                backgroundColor: msg.mine ? colors.primary : colors.background,
                borderRadius: radius.lg,
                paddingHorizontal: 14,
                paddingVertical: 10,
                gap: 2,
              }}
            >
              {!msg.mine ? (
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted }}>
                  {msg.senderName}
                </Text>
              ) : null}
              <Text style={{ fontSize: 15, color: msg.mine ? '#fff' : colors.text }}>
                {msg.body}
              </Text>
              <Text
                style={{
                  fontSize: 10,
                  textAlign: 'right',
                  color: msg.mine ? '#ffffffb3' : colors.muted,
                }}
              >
                {dateTime(msg.createdAt)}
              </Text>
            </View>
          ))
        ) : (
          <Muted style={{ textAlign: 'center', paddingVertical: 16 }}>{m.chat.empty}</Muted>
        )}
      </ScrollView>
      {data?.canSend ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {quick.map((q) => (
                <Pressable
                  key={q}
                  disabled={action.busy}
                  onPress={() => void send(q)}
                  style={{
                    minHeight: 40,
                    justifyContent: 'center',
                    paddingHorizontal: 14,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                  }}
                >
                  <Text style={{ fontSize: 13, color: colors.text }}>{q}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Input
                value={body}
                onChangeText={setBody}
                placeholder={m.chat.placeholder}
                maxLength={1000}
                onSubmitEditing={() => void send(body)}
                returnKeyType="send"
              />
            </View>
            <Button
              title={m.chat.send}
              busy={action.busy}
              disabled={!body.trim()}
              onPress={() => void send(body)}
            />
          </View>
        </>
      ) : data ? (
        <Muted style={{ textAlign: 'center' }}>{m.chat.closed}</Muted>
      ) : null}
      {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}
    </View>
  );
}

/** "Message" button with unread count; opens the trip chat in a sheet. */
export function TripChatButton({
  tripId,
  role,
  otherName,
  unread = 0,
  onClosed,
}: {
  tripId: string;
  role: 'customer' | 'driver';
  otherName: string;
  unread?: number;
  onClosed?: () => void;
}) {
  const { m, f, num } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        title={`💬 ${m.chat.open}${unread ? ` (${num(unread)})` : ''}`}
        onPress={() => setOpen(true)}
        style={{ flex: 1 }}
      />
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
          onClosed?.();
        }}
        title={f(m.chat.with, { name: otherName })}
      >
        {open ? <ChatPanel tripId={tripId} role={role} /> : null}
      </Sheet>
    </>
  );
}
