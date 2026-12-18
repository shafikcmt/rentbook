import { Pressable, Text, View } from 'react-native';
import { colors } from './theme';

export function StarInput({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  label: (n: number) => string;
}) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 4 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          accessibilityRole="radio"
          accessibilityLabel={label(n)}
          accessibilityState={{ checked: value === n }}
          onPress={() => onChange(n)}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontSize: 32, color: n <= value ? colors.accent : '#d5d8dc' }}>★</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function RatingText({ rating, count }: { rating?: number | null; count?: number }) {
  if (!rating) return null;
  return (
    <Text style={{ fontSize: 13, color: colors.text, fontWeight: '600' }}>
      <Text style={{ color: colors.accent }}>★</Text> {rating.toFixed(1)}
      {count ? <Text style={{ color: colors.muted, fontWeight: '400' }}> ({count})</Text> : null}
    </Text>
  );
}
