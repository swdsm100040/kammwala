import React, { useRef } from 'react';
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
  placeholder = 'Paste image URL or upload file...',
  previewHeight = 100,
  presets,
}: Props) {
  const { colors } = useTheme();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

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
      <View style={styles.row}>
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
        <TouchableOpacity
          style={[styles.uploadBtn, { backgroundColor: colors.navy }]}
          onPress={() => inputRef.current?.click()}
        >
          <Ionicons name="cloud-upload-outline" size={16} color="#fff" />
          <Text style={styles.uploadText}>Upload</Text>
        </TouchableOpacity>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFile}
        />
      </View>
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
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  uploadText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  presetsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  presetChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  presetText: { fontSize: 11, fontWeight: '700' },
});
