import React, { useRef } from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../ThemeContext';

interface Props {
  photoUri: string;
  photoName: string;
  videoName: string;
  onSelectPhoto: (uri: string, name: string) => void;
  onSelectVideo: (uri: string, name: string) => void;
  onClearPhoto: () => void;
  onClearVideo: () => void;
}

export function MediaAttachField({
  photoUri,
  photoName,
  videoName,
  onSelectPhoto,
  onSelectVideo,
  onClearPhoto,
  onClearVideo,
}: Props) {
  const { colors } = useTheme();
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const vidInputRef = useRef<HTMLInputElement | null>(null);

  function handleFileChange(e: any, kind: 'image' | 'video') {
    const file = e?.target?.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (kind === 'image') onSelectPhoto(url, file.name);
    else onSelectVideo(url, file.name);
  }

  return (
    <View style={{ marginBottom: 12 }}>
      {/* Hidden native browser file inputs */}
      {/* @ts-ignore */}
      <input
        ref={imgInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => handleFileChange(e, 'image')}
      />
      {/* @ts-ignore */}
      <input
        ref={vidInputRef}
        type="file"
        accept="video/*"
        style={{ display: 'none' }}
        onChange={(e) => handleFileChange(e, 'video')}
      />

      <View style={styles.btnRow}>
        <TouchableOpacity
          style={[styles.attachBtn, { backgroundColor: colors.navyLight }]}
          onPress={() => imgInputRef.current?.click()}
        >
          <Ionicons name="image-outline" size={16} color={colors.navy} />
          <Text style={[styles.btnText, { color: colors.navy }]}>
            {photoName ? 'Change Image' : 'Attach Image'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.attachBtn, { backgroundColor: colors.orangeLight }]}
          onPress={() => vidInputRef.current?.click()}
        >
          <Ionicons name="videocam-outline" size={16} color={colors.orange} />
          <Text style={[styles.btnText, { color: colors.orange }]}>
            {videoName ? 'Change Video' : 'Attach Video'}
          </Text>
        </TouchableOpacity>
      </View>

      {Boolean(photoUri || photoName) && (
        <View style={[styles.previewRow, { backgroundColor: colors.cardAlt, borderColor: colors.border }]}>
          {Boolean(photoUri) && (
            <Image source={{ uri: photoUri }} style={styles.thumb} />
          )}
          <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1}>
            Image: {photoName || 'attached.jpg'}
          </Text>
          <TouchableOpacity onPress={onClearPhoto}>
            <Ionicons name="close-circle" size={18} color={colors.danger} />
          </TouchableOpacity>
        </View>
      )}

      {Boolean(videoName) && (
        <View style={[styles.previewRow, { backgroundColor: colors.cardAlt, borderColor: colors.border }]}>
          <Ionicons name="film" size={20} color={colors.orange} />
          <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1}>
            Video: {videoName}
          </Text>
          <TouchableOpacity onPress={onClearVideo}>
            <Ionicons name="close-circle" size={18} color={colors.danger} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  btnRow: { flexDirection: 'row', gap: 8 },
  attachBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  btnText: { fontSize: 12, fontWeight: '700' },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  thumb: { width: 40, height: 40, borderRadius: 6 },
  fileName: { flex: 1, fontSize: 12, fontWeight: '600' },
});
