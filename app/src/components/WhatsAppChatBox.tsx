import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../ThemeContext';
import { ChatMessage } from '../types';

interface Props {
  peerName: string;
  myRole: 'customer' | 'partner';
  messages: ChatMessage[];
  inputValue: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
}

function formatTime(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function WhatsAppChatBox({
  peerName,
  myRole,
  messages,
  inputValue,
  onChangeText,
  onSend,
}: Props) {
  const { isDark } = useTheme();

  const headerBg = isDark ? '#1F2C34' : '#075E54';
  const canvasBg = isDark ? '#0B141A' : '#EFEAE2';
  const myBubbleBg = isDark ? '#005C4B' : '#D9FDD3';
  const peerBubbleBg = isDark ? '#202C33' : '#FFFFFF';
  const textColor = isDark ? '#E9EDEF' : '#111B21';
  const mutedColor = isDark ? '#8696A0' : '#667781';
  const composerBg = isDark ? '#202C33' : '#F0F2F5';
  const inputBg = isDark ? '#2A3942' : '#FFFFFF';

  const initials = (peerName || 'KW')
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  return (
    <View style={[styles.wrapper, { borderColor: isDark ? '#2A3942' : '#D1D7DB' }]}>
      {/* WhatsApp Top Bar */}
      <View style={[styles.waHeader, { backgroundColor: headerBg }]}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials || 'KW'}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.peerName} numberOfLines={1}>
            {peerName}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={styles.onlineDot} />
            <Text style={styles.subStatus}>Masked Chat · Number Hidden</Text>
          </View>
        </View>
        <Ionicons name="lock-closed" size={14} color="#A7F3D0" />
      </View>

      {/* Chat Messages Area */}
      <View style={[styles.canvas, { backgroundColor: canvasBg }]}>
        {messages.length === 0 ? (
          <View style={styles.emptyPill}>
            <Text style={styles.emptyPillText}>
              🔒 Messages are masked. Your real phone number is never shared.
            </Text>
          </View>
        ) : (
          messages.map((m) => {
            const isMine = m.senderRole === myRole;
            return (
              <View
                key={m.id}
                style={[
                  styles.bubbleRow,
                  { justifyContent: isMine ? 'flex-end' : 'flex-start' },
                ]}
              >
                <View
                  style={[
                    styles.bubble,
                    {
                      backgroundColor: isMine ? myBubbleBg : peerBubbleBg,
                      borderTopRightRadius: isMine ? 2 : 12,
                      borderTopLeftRadius: isMine ? 12 : 2,
                    },
                  ]}
                >
                  {!isMine && (
                    <Text style={styles.senderTag}>{m.senderName}</Text>
                  )}
                  <Text style={[styles.msgText, { color: textColor }]}>{m.text}</Text>
                  <View style={styles.metaRow}>
                    <Text style={[styles.timeText, { color: mutedColor }]}>
                      {formatTime(m.timestamp)}
                    </Text>
                    {isMine && (
                      <Ionicons name="checkmark-done" size={13} color="#53BDEB" />
                    )}
                  </View>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Bottom Pill Input Bar */}
      <View style={[styles.composer, { backgroundColor: composerBg }]}>
        <TextInput
          style={[styles.input, { backgroundColor: inputBg, color: textColor }]}
          placeholder="Type a message..."
          placeholderTextColor={mutedColor}
          value={inputValue}
          onChangeText={onChangeText}
          onSubmitEditing={onSend}
        />
        <TouchableOpacity style={styles.sendCircle} onPress={onSend}>
          <Ionicons name="send" size={16} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    marginTop: 10,
  },
  waHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 10,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#25D366',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  peerName: { color: '#fff', fontSize: 14, fontWeight: '800' },
  onlineDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#25D366' },
  subStatus: { color: '#D1FAE5', fontSize: 10, fontWeight: '600' },
  canvas: {
    padding: 10,
    gap: 6,
    minHeight: 90,
  },
  emptyPill: {
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 243, 205, 0.92)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginVertical: 10,
  },
  emptyPillText: { fontSize: 11, color: '#54656F', fontWeight: '600', textAlign: 'center' },
  bubbleRow: {
    flexDirection: 'row',
    width: '100%',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 5,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  senderTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#00A884',
    marginBottom: 2,
  },
  msgText: {
    fontSize: 13,
    lineHeight: 18,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
    marginTop: 2,
  },
  timeText: { fontSize: 9.5 },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    gap: 8,
  },
  input: {
    flex: 1,
    height: 38,
    borderRadius: 20,
    paddingHorizontal: 14,
    fontSize: 13,
  },
  sendCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#00A884',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
