import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../ThemeContext';

export interface ChartDatasetInput {
  label: string;
  data: number[];
  backgroundColor?: string | string[];
  borderColor?: string;
}

interface Props {
  title: string;
  type: 'bar' | 'doughnut' | 'line' | 'pie';
  labels: string[];
  datasets: ChartDatasetInput[];
  height?: number;
}

export function ChartCard({ title, labels, datasets }: Props) {
  const { colors } = useTheme();
  const primary = datasets[0]?.data || [];
  const maxVal = Math.max(1, ...primary);
  const bg = datasets[0]?.backgroundColor;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.title, { color: colors.navy }]}>{title}</Text>
      {labels.map((lbl, idx) => {
        const val = primary[idx] || 0;
        const pct = Math.round((val / maxVal) * 100);
        const barColor = Array.isArray(bg) ? bg[idx % bg.length] : bg || colors.orange;
        return (
          <View key={idx} style={styles.row}>
            <View style={styles.labelRow}>
              <Text style={[styles.label, { color: colors.text }]}>{lbl}</Text>
              <Text style={[styles.val, { color: colors.textMuted }]}>{val}</Text>
            </View>
            <View style={[styles.track, { backgroundColor: colors.cardAlt }]}>
              <View style={[styles.fill, { width: `${pct}%`, backgroundColor: barColor }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  title: { fontSize: 14, fontWeight: '800', marginBottom: 10 },
  row: { marginBottom: 8 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  label: { fontSize: 12, fontWeight: '600' },
  val: { fontSize: 12, fontWeight: '800' },
  track: { height: 8, borderRadius: 6, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 6 },
});
