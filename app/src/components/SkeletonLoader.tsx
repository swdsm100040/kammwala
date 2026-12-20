import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '../ThemeContext';

interface SkeletonBoxProps {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function SkeletonBox({
  width = '100%',
  height = 16,
  borderRadius = 8,
  style,
}: SkeletonBoxProps) {
  const { colors, isDark } = useTheme();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 750,
          useNativeDriver: false,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: false,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: isDark ? '#273449' : '#E2E8F0',
          opacity: pulse,
          borderWidth: 1,
          borderColor: colors.border,
        },
        style,
      ]}
    />
  );
}

export function DashboardSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <View style={styles.kpiGrid}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <View
            key={i}
            style={[
              styles.kpiCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <SkeletonBox width="55%" height={12} borderRadius={6} />
            <SkeletonBox width="40%" height={24} borderRadius={8} style={{ marginTop: 10 }} />
          </View>
        ))}
      </View>

      <View style={styles.chartRow}>
        {[1, 2].map((i) => (
          <View
            key={i}
            style={[
              styles.chartCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <SkeletonBox width="60%" height={16} borderRadius={6} style={{ marginBottom: 14 }} />
            <SkeletonBox width="100%" height={150} borderRadius={12} />
          </View>
        ))}
      </View>

      <View
        style={[
          styles.listCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <SkeletonBox width="45%" height={16} borderRadius={6} style={{ marginBottom: 12 }} />
        {[1, 2, 3].map((row) => (
          <SkeletonBox
            key={row}
            width="100%"
            height={42}
            borderRadius={10}
            style={{ marginBottom: 8 }}
          />
        ))}
      </View>
    </View>
  );
}

export function CardsSkeleton({ count = 3 }: { count?: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.cardsGrid}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.cardItem,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <SkeletonBox width="100%" height={110} borderRadius={10} style={{ marginBottom: 10 }} />
          <SkeletonBox width="70%" height={15} borderRadius={6} style={{ marginBottom: 8 }} />
          <SkeletonBox width="90%" height={11} borderRadius={6} style={{ marginBottom: 6 }} />
          <SkeletonBox width="50%" height={11} borderRadius={6} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', gap: 12, padding: 6 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '31%',
    minWidth: 140,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
  },
  chartRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  chartCard: {
    flex: 1,
    minWidth: 280,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
  },
  listCard: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    width: '100%',
  },
  cardItem: {
    flexGrow: 1,
    flexBasis: 250,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
  },
});
