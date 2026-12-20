import React, { useRef } from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../ThemeContext';
import { Gender } from '../types';

interface Props {
  profilePic?: string;
  gender?: Gender;
  name?: string;
  onChangePic?: (uri: string) => void;
  onChangeGender?: (g: Gender) => void;
  compact?: boolean;
}

export function AvatarCircle({
  profilePic,
  gender = 'male',
  size = 44,
}: {
  profilePic?: string;
  gender?: Gender;
  size?: number;
}) {
  const { colors } = useTheme();
  const bg =
    gender === 'female' ? '#EC4899' : gender === 'other' ? '#8B5CF6' : colors.navy;
  const icon =
    gender === 'female' ? 'woman' : gender === 'other' ? 'person' : 'man';

  if (profilePic) {
    return (
      <Image
        source={{ uri: profilePic }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: colors.orange,
        }}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon as any} size={Math.round(size * 0.52)} color="#fff" />
    </View>
  );
}

export function ProfileAvatarPicker({
  profilePic,
  gender = 'male',
  onChangePic,
  onChangeGender,
}: Props) {
  const { colors } = useTheme();
  const fileRef = useRef<HTMLInputElement | null>(null);

  function handleFile(e: any) {
    const file = e?.target?.files?.[0];
    if (!file || !onChangePic) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChangePic(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <View style={styles.wrap}>
      {/* @ts-ignore */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFile}
      />

      <View style={styles.topRow}>
        <AvatarCircle profilePic={profilePic} gender={gender} size={54} />
        <View style={{ flex: 1, gap: 6 }}>
          {onChangePic && (
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <TouchableOpacity
                style={[styles.uploadBtn, { backgroundColor: colors.navyLight }]}
                onPress={() => fileRef.current?.click()}
              >
                <Ionicons name="camera-outline" size={14} color={colors.navy} />
                <Text style={[styles.uploadText, { color: colors.navy }]}>
                  {profilePic ? 'Change Photo' : 'Upload Profile Pic'}
                </Text>
              </TouchableOpacity>
              {Boolean(profilePic) && (
                <TouchableOpacity
                  style={[styles.uploadBtn, { backgroundColor: colors.dangerBg }]}
                  onPress={() => onChangePic('')}
                >
                  <Text style={[styles.uploadText, { color: colors.danger }]}>Remove</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {onChangeGender && (
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'male', label: 'Male', icon: 'male' },
                  { id: 'female', label: 'Female', icon: 'female' },
                  { id: 'other', label: 'Other', icon: 'person' },
                ] as const
              ).map((g) => {
                const active = gender === g.id;
                return (
                  <TouchableOpacity
                    key={g.id}
                    style={[
                      styles.genderChip,
                      {
                        backgroundColor: active ? colors.orange : colors.cardAlt,
                        borderColor: active ? colors.orange : colors.border,
                      },
                    ]}
                    onPress={() => onChangeGender(g.id)}
                  >
                    <Ionicons
                      name={g.icon as any}
                      size={12}
                      color={active ? '#fff' : colors.text}
                    />
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: active ? '#fff' : colors.text,
                      }}
                    >
                      {g.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 12 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  uploadText: { fontSize: 11, fontWeight: '700' },
  genderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
});
