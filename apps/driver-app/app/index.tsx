import { formatTaka, isWalletOverLimit } from '@rentbook/types';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '@/i18n';
import { colors, radius } from '@/theme';

// Sample wallet (poisha) until the API is connected.
const wallet = { balance: -42000, negativeLimit: 100000 };

export default function DriverHomeScreen() {
  const { m, locale, setLocale } = useI18n();
  const [online, setOnline] = useState(false);
  const blocked = isWalletOverLimit(wallet.balance, wallet.negativeLimit);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.brand}>{m.partner.title}</Text>
          <Pressable
            onPress={() => setLocale(locale === 'bn' ? 'en' : 'bn')}
            style={styles.langButton}
          >
            <Text style={styles.langText}>{locale === 'bn' ? 'English' : 'বাংলা'}</Text>
          </Pressable>
        </View>

        <View style={[styles.onlineCard, online && styles.onlineCardActive]}>
          <Text style={[styles.onlineText, online && { color: '#fff' }]}>
            {online ? m.driver.goOffline : m.driver.goOnline}
          </Text>
          <Switch
            value={online}
            onValueChange={setOnline}
            disabled={blocked}
            trackColor={{ true: colors.accent, false: colors.border }}
          />
        </View>

        <View style={styles.wallet}>
          <Text style={styles.walletLabel}>{m.partner.walletBalance}</Text>
          <Text style={styles.walletValue}>{formatTaka(wallet.balance, locale)}</Text>
          <Text style={styles.walletHint}>
            {m.partner.dueLimit}: {formatTaka(-wallet.negativeLimit, locale)}
          </Text>
          <Pressable style={styles.payButton}>
            <Text style={styles.payText}>{m.partner.payDues}</Text>
          </Pressable>
        </View>

        {blocked ? <Text style={styles.warning}>{m.partner.blockedWarning}</Text> : null}

        <Text style={styles.section}>{m.driver.newRequests}</Text>
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{online ? '…' : m.driver.goOnline}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, gap: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontSize: 18, fontWeight: '800', color: colors.text },
  langButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  langText: { fontSize: 13, fontWeight: '600', color: colors.text },
  onlineCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  onlineCardActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  onlineText: { fontSize: 18, fontWeight: '700', color: colors.text },
  wallet: { backgroundColor: colors.text, borderRadius: radius.lg, padding: 20 },
  walletLabel: { color: '#ffffffaa', fontSize: 13 },
  walletValue: { color: '#fff', fontSize: 30, fontWeight: '800', marginTop: 4 },
  walletHint: { color: '#ffffffaa', fontSize: 12, marginTop: 4 },
  payButton: {
    backgroundColor: '#e2136e',
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  payText: { color: '#fff', fontWeight: '700' },
  warning: {
    color: colors.danger,
    backgroundColor: '#fdecea',
    padding: 12,
    borderRadius: radius.md,
  },
  section: { fontSize: 16, fontWeight: '700', color: colors.text },
  empty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 32,
    alignItems: 'center',
  },
  emptyText: { color: colors.muted },
});
