import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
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
  photoName,
  videoName,
  onSelectPhoto,
  onSelectVideo,
  onClearPhoto,
  onClearVideo,
}: Props) {
  const { colors } = useTheme();

  return (
    <View style={{ marginBottom: 12 }}>
      <View style={styles.btnRow}>
        <TouchableOpacity
          style={[styles.attachBtn, { backgroundColor: colors.navyLight }]}
          onPress={() => onSelectPhoto('mobile://problem_photo.jpg', 'problem_photo.jpg')}
        >
          <Ionicons name="image-outline" size={16} color={colors.navy} />
          <Text style={[styles.btnText, { color: colors.navy }]}>
            {photoName ? 'Image Attached ✓' : 'Attach Image'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.attachBtn, { backgroundColor: colors.orangeLight }]}
          onPress={() => onSelectVideo('mobile://problem_video.mp4', 'problem_video.mp4')}
        >
          <Ionicons name="videocam-outline" size={16} color={colors.orange} />
          <Text style={[styles.btnText, { color: colors.orange }]}>
            {videoName ? 'Video Attached ✓' : 'Attach Video'}
          </Text>
        </TouchableOpacity>
      </View>

      {Boolean(photoName) && (
        <View style={[styles.previewRow, { backgroundColor: colors.cardAlt, borderColor: colors.border }]}>
          <Ionicons name="image" size={18} color={colors.navy} />
          <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1}>
            Image: {photoName}
          </Text>
          <TouchableOpacity onPress={onClearPhoto}>
            <Ionicons name="close-circle" size={18} color={colors.danger} />
          </TouchableOpacity>
        </View>
      )}

      {Boolean(videoName) && (
        <View style={[styles.previewRow, { backgroundColor: colors.cardAlt, borderColor: colors.border }]}>
          <Ionicons name="film" size={18} color={colors.orange} />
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
  fileName: { flex: 1, fontSize: 12, fontWeight: '600' },
});
