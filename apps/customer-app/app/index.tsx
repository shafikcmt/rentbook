import { VehicleType } from '@rentbook/types';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '@/i18n';
import { colors, radius } from '@/theme';

const vehicleEmoji: Record<VehicleType, string> = {
  BIKE: '🏍️',
  CAR: '🚗',
  MICROBUS: '🚐',
  PICKUP: '🛻',
  TRUCK: '🚚',
};

export default function HomeScreen() {
  const { m, locale, setLocale } = useI18n();
  const [vehicle, setVehicle] = useState<VehicleType>(VehicleType.CAR);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.brand}>{m.common.appName}</Text>
          <Pressable
            onPress={() => setLocale(locale === 'bn' ? 'en' : 'bn')}
            style={styles.langButton}
            accessibilityRole="button"
          >
            <Text style={styles.langText}>{locale === 'bn' ? 'English' : 'বাংলা'}</Text>
          </Pressable>
        </View>

        <Text style={styles.title}>{m.web.heroTitle}</Text>

        <View style={styles.card}>
          <View style={styles.inputRow}>
            <View style={[styles.dot, { backgroundColor: colors.primary }]} />
            <TextInput
              placeholder={m.web.pickupPlaceholder}
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.inputRow}>
            <View style={[styles.dot, { backgroundColor: colors.accent }]} />
            <TextInput
              placeholder={m.web.dropPlaceholder}
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
          </View>
        </View>

        <Text style={styles.section}>{m.web.chooseVehicle}</Text>
        <View style={styles.grid}>
          {Object.values(VehicleType).map((type) => {
            const active = type === vehicle;
            return (
              <Pressable
                key={type}
                onPress={() => setVehicle(type)}
                style={[styles.vehicle, active && styles.vehicleActive]}
                accessibilityState={{ selected: active }}
              >
                <Text style={styles.vehicleEmoji}>{vehicleEmoji[type]}</Text>
                <Text style={[styles.vehicleLabel, active && { color: colors.primary }]}>
                  {m.vehicles[type]}
                </Text>
                <Text style={styles.vehicleHint}>{m.web.vehicleHints[type]}</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable style={styles.cta} accessibilityRole="button">
          <Text style={styles.ctaText}>{m.web.getFare}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, gap: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontSize: 22, fontWeight: '800', color: colors.primary },
  langButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  langText: { fontSize: 13, fontWeight: '600', color: colors.text },
  title: { fontSize: 26, fontWeight: '800', color: colors.text, lineHeight: 34 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  input: { flex: 1, fontSize: 16, paddingVertical: 10, color: colors.text },
  divider: { height: 1, backgroundColor: colors.border, marginLeft: 22 },
  section: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  vehicle: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 14,
  },
  vehicleActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  vehicleEmoji: { fontSize: 26 },
  vehicleLabel: { fontSize: 15, fontWeight: '700', color: colors.text, marginTop: 6 },
  vehicleHint: { fontSize: 12, color: colors.muted, marginTop: 2 },
  cta: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
