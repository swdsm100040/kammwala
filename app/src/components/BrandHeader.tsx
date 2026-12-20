import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../ThemeContext';
import { Lang } from '../i18n';
import { User } from '../types';
import { AvatarCircle } from './ProfileAvatarPicker';

interface Props {
  user?: User | null;
  lang: Lang;
  onToggleLang: () => void;
  onLogout?: () => void;
  subtitle?: string;
}

export function BrandHeader({ user, lang, onToggleLang, onLogout, subtitle }: Props) {
  const { colors, isDark, toggleTheme } = useTheme();

  const roleLabel =
    user?.role === 'customer'
      ? 'Customer'
      : user?.role === 'contractor'
      ? 'Contractor (Team)'
      : user?.role === 'self_contractor'
      ? 'Self Partner'
      : user?.role === 'admin'
      ? 'Admin Console'
      : '';

  return (
    <View
      style={[
        styles.header,
        { backgroundColor: colors.card, borderBottomColor: colors.border },
      ]}
    >
      <View style={styles.left}>
        <View style={styles.logoWrap}>
          <Image source={require('../../assets/kamm-wala-new-logo.gif')} style={styles.logo} resizeMode="contain" />
        </View>
        {user && (
          <AvatarCircle profilePic={user.profilePic} gender={user.gender} size={32} />
        )}
        <View style={styles.brandMeta}>
          <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
            {subtitle
              ? subtitle
              : user
              ? `${user.name} · ${roleLabel}`
              : 'Ghar ka har kaam, ek app mein'}
          </Text>
        </View>
      </View>

      <View style={styles.right}>
        <TouchableOpacity
          style={[styles.pillBtn, { backgroundColor: colors.cardAlt, borderColor: colors.border, borderWidth: 1 }]}
          onPress={toggleTheme}
        >
          <Ionicons
            name={isDark ? 'sunny' : 'moon'}
            size={14}
            color={isDark ? '#FBBF24' : colors.navy}
          />
          <Text style={[styles.pillText, { color: colors.text }]}>
            {isDark ? 'Light' : 'Dark'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.pillBtn, { backgroundColor: colors.navyLight }]}
          onPress={onToggleLang}
        >
          <Ionicons name="language" size={14} color={colors.navy} />
          <Text style={[styles.pillText, { color: colors.navy }]}>
            {lang === 'en' ? 'EN / हिं' : 'हिं / EN'}
          </Text>
        </TouchableOpacity>

        {onLogout && (
          <TouchableOpacity
            style={[styles.pillBtn, { backgroundColor: colors.dangerBg }]}
            onPress={onLogout}
          >
            <Ionicons name="log-out-outline" size={15} color={colors.danger} />
            <Text style={[styles.pillText, { color: colors.danger }]}>Exit</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
    width: '100%',
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 180,
    gap: 10,
  },
  logoWrap: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  logo: {
    width: 140,
    height: 40,
  },
  brandMeta: {
    flexShrink: 1,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
