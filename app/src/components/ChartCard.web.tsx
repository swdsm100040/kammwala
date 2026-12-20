import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Chart from 'chart.js/auto';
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

export function ChartCard({ title, type, labels, datasets, height = 220 }: Props) {
  const { colors, isDark } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    const textColor = isDark ? '#E2E8F0' : '#334155';
    const gridColor = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.08)';

    chartInstanceRef.current = new Chart(canvas, {
      type,
      data: {
        labels,
        datasets: datasets.map((ds) => ({
          ...ds,
          borderWidth: type === 'line' ? 2.5 : 1,
          tension: 0.35,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: textColor, font: { size: 11, weight: 'bold' } },
          },
        },
        scales:
          type === 'doughnut' || type === 'pie'
            ? undefined
            : {
                x: {
                  ticks: { color: textColor, font: { size: 11 } },
                  grid: { color: gridColor },
                },
                y: {
                  beginAtZero: true,
                  ticks: { color: textColor, font: { size: 11 } },
                  grid: { color: gridColor },
                },
              },
      },
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [type, JSON.stringify(labels), JSON.stringify(datasets), isDark]);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.title, { color: colors.navy }]}>{title}</Text>
      <View style={{ height, width: '100%' }}>
        {/* @ts-ignore - web canvas */}
        <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
      </View>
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
  title: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 10,
  },
});
