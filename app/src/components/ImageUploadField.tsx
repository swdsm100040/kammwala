import React from 'react';
import { View, Text, TextInput, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../ThemeContext';

interface Props {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  previewHeight?: number;
  presets?: { label: string; url: string }[];
}

export function ImageUploadField({
  label,
  value,
  onChange,
  placeholder = 'Paste image URL...',
  previewHeight = 100,
  presets,
}: Props) {
  const { colors } = useTheme();

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: colors.navy }]}>{label}</Text>
      {Boolean(value) && (
        <View style={[styles.previewWrap, { borderColor: colors.border, backgroundColor: colors.cardAlt }]}>
          <Image
            source={{ uri: value }}
            style={{ width: '100%', height: previewHeight, borderRadius: 10 }}
            resizeMode="cover"
          />
          <TouchableOpacity
            style={[styles.clearBtn, { backgroundColor: colors.danger }]}
            onPress={() => onChange('')}
          >
            <Ionicons name="close" size={14} color="#fff" />
          </TouchableOpacity>
        </View>
      )}
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: colors.inputBg,
            borderColor: colors.border,
            color: colors.text,
          },
        ]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
      />
      {presets && presets.length > 0 && (
        <View style={styles.presetsRow}>
          {presets.map((p) => (
            <TouchableOpacity
              key={p.label}
              style={[
                styles.presetChip,
                {
                  borderColor: value === p.url ? colors.orange : colors.border,
                  backgroundColor: value === p.url ? colors.orangeLight : colors.cardAlt,
                },
              ]}
              onPress={() => onChange(p.url)}
            >
              <Text style={[styles.presetText, { color: value === p.url ? colors.orange : colors.text }]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 5 },
  previewWrap: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 8,
    position: 'relative',
  },
  clearBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
  },
  presetsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  presetChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  presetText: { fontSize: 11, fontWeight: '700' },
});
