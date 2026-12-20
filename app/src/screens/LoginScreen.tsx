import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
} from 'react-native';
import { SkeletonBox } from '../components/SkeletonLoader';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { useTheme } from '../ThemeContext';
import { Lang, t } from '../i18n';
import { User, Partner, UserRole, Gender, GeoLocation } from '../types';
import { apiRequest, getApiBaseUrl, setApiBaseUrl, setAuthToken } from '../api';
import { detectCurrentLocation } from '../utils/location';
import { ProfileAvatarPicker } from '../components/ProfileAvatarPicker';

interface Props {
  lang: Lang;
  initialRole?: UserRole;
  onBackToHome?: () => void;
  onToggleLang: () => void;
  onAuthenticated: (user: User, partner: Partner | null) => void;
}

const ROLE_CARDS: {
  role: UserRole;
  icon: any;
  titleKey: string;
  customTitle?: string;
  descKey: string;
  customDesc?: string;
  color: string;
}[] = [
  {
    role: 'customer',
    icon: 'home-outline',
    titleKey: 'customerRole',
    descKey: 'customerDesc',
    color: COLORS.orange,
  },
  {
    role: 'contractor',
    icon: 'people-outline',
    titleKey: 'contractorRole',
    customTitle: 'Prime Contractor (Team & Large Projects)',
    descKey: 'contractorDesc',
    color: COLORS.navy,
  },
  {
    role: 'self_contractor',
    icon: 'construct-outline',
    titleKey: 'selfRole',
    customTitle: 'Local Contractor (Individual Pro)',
    descKey: 'selfDesc',
    color: '#0D9488',
  },
  {
    role: 'employee',
    icon: 'id-card-outline',
    titleKey: 'employeeRole',
    customTitle: 'KammWala Employee / Technician',
    descKey: 'employeeDesc',
    customDesc: 'Company field staff login via Employee ID & Mobile OTP',
    color: '#7C3AED',
  },
  {
    role: 'vendor',
    icon: 'storefront-outline',
    titleKey: 'vendorRole',
    customTitle: 'Vendor / Material & Specialist Supplier',
    descKey: 'vendorDesc',
    customDesc: 'Material supplier, labour provider or specialist vendor (KammWala approved)',
    color: '#B45309',
  },
];

export function LoginScreen({ lang, initialRole, onBackToHome, onToggleLang, onAuthenticated }: Props) {
  const { colors, isDark, toggleTheme } = useTheme();
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    initialRole && initialRole !== 'admin' ? initialRole : 'customer'
  );
  const [phone, setPhone] = useState(
    initialRole === 'admin'
      ? '9999999999'
      : initialRole === 'contractor'
      ? '9876543212'
      : initialRole === 'self_contractor'
      ? '9876543211'
      : initialRole === 'employee'
      ? '9876543215'
      : initialRole === 'vendor'
      ? '9876543216'
      : '9876543210'
  );
  const [employeeId, setEmployeeId] = useState('KW-EMP-01');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('Mumbai');
  const [gender, setGender] = useState<Gender>('male');
  const [profilePic, setProfilePic] = useState('');
  const [detectedGeo, setDetectedGeo] = useState<GeoLocation | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('1234');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState(getApiBaseUrl());

  useEffect(() => {
    detectCurrentLocation('Mumbai').then((geo) => {
      setDetectedGeo(geo);
      if (geo.city) setCity(geo.city);
    });
  }, []);

  async function handleRequestOtp() {
    setError('');
    setLoading(true);
    try {
      await apiRequest('/api/auth/request-otp', {
        method: 'POST',
        body: {
          phone,
          employeeId: selectedRole === 'employee' ? employeeId.trim() : undefined,
          role: selectedRole,
        },
      });
      setOtpSent(true);
      setOtp('1234');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(overridePhone?: string, overrideRole?: UserRole) {
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User; partner: Partner | null }>(
        '/api/auth/verify-otp',
        {
          method: 'POST',
          body: {
            phone: overridePhone || phone,
            employeeId: (overrideRole || selectedRole) === 'employee' ? employeeId.trim() : undefined,
            emergencyContact: emergencyContact.trim() || undefined,
            otp: otp || '1234',
            role: overrideRole || selectedRole,
            name: name.trim() || undefined,
            city: city.trim() || 'Mumbai',
            gender,
            profilePic,
            location: detectedGeo,
          },
        }
      );
      await setAuthToken(res.token);
      onAuthenticated(res.user, res.partner);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(demoPhone: string, demoRole: UserRole) {
    setSelectedRole(demoRole);
    setPhone(demoPhone);
    setOtp('1234');
    await handleVerifyOtp(demoPhone, demoRole);
  }

  return (
    <ScrollView contentContainerStyle={[styles.scroll, { backgroundColor: colors.bg }]}>
      <View style={styles.container}>
        <View style={styles.topRow}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {onBackToHome && (
              <TouchableOpacity
                style={[
                  styles.serverPill,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                onPress={onBackToHome}
              >
                <Ionicons name="arrow-back" size={14} color={colors.navy} />
                <Text style={[styles.serverText, { color: colors.navy }]}>Home</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.langPill, { backgroundColor: colors.navyLight }]}
              onPress={onToggleLang}
            >
              <Ionicons name="language" size={14} color={colors.navy} />
              <Text style={[styles.langText, { color: colors.navy }]}>
                {lang === 'en' ? 'English / हिंदी' : 'हिंदी / English'}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity
              style={[
                styles.serverPill,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
              onPress={toggleTheme}
            >
              <Ionicons
                name={isDark ? 'sunny' : 'moon'}
                size={14}
                color={isDark ? '#FBBF24' : colors.navy}
              />
              <Text style={[styles.serverText, { color: colors.text }]}>
                {isDark ? 'Light' : 'Dark'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.serverPill,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
              onPress={() => setShowServerConfig(!showServerConfig)}
            >
              <Ionicons name="server-outline" size={14} color={colors.textMuted} />
              <Text style={[styles.serverText, { color: colors.textMuted }]}>API</Text>
            </TouchableOpacity>
          </View>
        </View>

        {showServerConfig && (
          <View style={styles.serverBox}>
            <Text style={styles.serverLabel}>Backend API URL (use LAN IP for physical phone):</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                value={serverUrlInput}
                onChangeText={setServerUrlInput}
                placeholder="http://192.168.1.5:4000"
              />
              <TouchableOpacity
                style={styles.saveUrlBtn}
                onPress={async () => {
                  await setApiBaseUrl(serverUrlInput);
                  setShowServerConfig(false);
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={[styles.brandBox]}>
          <View style={{ backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6 }}>
            <Image source={require('../../assets/kamm-wala-new-logo.gif')} style={styles.logo} resizeMode="contain" />
          </View>
          <Text style={[styles.tagline, { color: colors.textMuted }]}>{t(lang, 'tagline')}</Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.heading, { color: colors.navy }]}>{t(lang, 'whoAreYou')}</Text>
          <Text style={[styles.subHeading, { color: colors.textMuted }]}>{t(lang, 'chooseRoleSub')}</Text>

          <View style={styles.roleList}>
            {ROLE_CARDS.map((item) => {
              const active = selectedRole === item.role;
              return (
                <TouchableOpacity
                  key={item.role}
                  style={[
                    styles.roleCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    active && { borderColor: item.color, backgroundColor: colors.orangeLight },
                  ]}
                  onPress={() => {
                    setSelectedRole(item.role);
                    setOtpSent(false);
                    setError('');
                    if (item.role === 'employee') setPhone('9876543215');
                    else if (item.role === 'vendor') setPhone('9876543216');
                    else if (item.role === 'contractor') setPhone('9876543212');
                    else if (item.role === 'self_contractor') setPhone('9876543211');
                    else setPhone('9876543210');
                  }}
                >
                  <View style={[styles.roleIcon, { backgroundColor: item.color }]}>
                    <Ionicons name={item.icon} size={20} color="#fff" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.roleTitle, { color: colors.text }]}>
                      {item.customTitle || t(lang, item.titleKey)}
                    </Text>
                    <Text style={[styles.roleDesc, { color: colors.textMuted }]}>
                      {item.customDesc || t(lang, item.descKey)}
                    </Text>
                  </View>
                  <Ionicons
                    name={active ? 'radio-button-on' : 'radio-button-off'}
                    size={22}
                    color={active ? item.color : colors.textMuted}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          {selectedRole === 'employee' && (
            <View style={{ marginBottom: 10 }}>
              <Text style={[styles.inputLabel, { color: colors.text }]}>Employee ID (optional if mobile entered)</Text>
              <TextInput
                style={[styles.input, { marginBottom: 4, backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]}
                value={employeeId}
                onChangeText={setEmployeeId}
                placeholder="e.g. KW-EMP-01"
                placeholderTextColor={colors.textMuted}
              />
            </View>
          )}
          <Text style={[styles.inputLabel, { color: colors.text }]}>{t(lang, 'enterPhone')}</Text>
          <View style={styles.phoneRow}>
            <View style={[styles.countryCode, { backgroundColor: colors.cardAlt, borderColor: colors.border }]}>
              <Text style={[styles.countryText, { color: colors.text }]}>+91</Text>
            </View>
            <TextInput
              style={[styles.input, { flex: 1, marginBottom: 0, backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              maxLength={10}
              placeholder="9876543210"
              placeholderTextColor={colors.textMuted}
            />
          </View>

          {otpSent && (
            <View style={{ marginTop: 12 }}>
              <Text style={[styles.inputLabel, { color: colors.text }]}>
                OTP ({t(lang, 'otpHint')})
              </Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]}
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="1234"
              />
              <ProfileAvatarPicker
                profilePic={profilePic}
                gender={gender}
                onChangePic={setProfilePic}
                onChangeGender={setGender}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  style={[styles.input, { flex: 1, backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]}
                  value={name}
                  onChangeText={setName}
                  placeholder="Your Name (for new signup)"
                  placeholderTextColor={colors.textMuted}
                />
                <TextInput
                  style={[styles.input, { width: 110, backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]}
                  value={city}
                  onChangeText={setCity}
                  placeholder="City"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              {selectedRole === 'employee' && (
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]}
                  value={emergencyContact}
                  onChangeText={setEmergencyContact}
                  keyboardType="phone-pad"
                  placeholder="Emergency Contact Phone"
                  placeholderTextColor={colors.textMuted}
                />
              )}
            </View>
          )}
          {detectedGeo && (
            <Text style={{ fontSize: 11, color: colors.success, fontWeight: '700', marginTop: 6 }}>
              📍 Auto-Detected Location: {detectedGeo.city} ({detectedGeo.pincode}) · GPS {detectedGeo.lat}, {detectedGeo.lng}
            </Text>
          )}

          {Boolean(error) && <Text style={styles.errorText}>{error}</Text>}

          {!otpSent ? (
            <TouchableOpacity style={styles.primaryBtn} onPress={handleRequestOtp} disabled={loading}>
              {loading ? (
                <SkeletonBox width={90} height={16} borderRadius={8} />
              ) : (
                <Text style={styles.primaryBtnText}>{t(lang, 'sendOtp')}</Text>
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: COLORS.navy }]}
              onPress={() => handleVerifyOtp()}
              disabled={loading}
            >
              {loading ? (
                <SkeletonBox width={90} height={16} borderRadius={8} />
              ) : (
                <Text style={styles.primaryBtnText}>{t(lang, 'verifyOtp')}</Text>
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* One-Click Demo Personas for instant walkthrough */}
        <View style={[styles.demoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.demoTitle, { color: colors.textMuted }]}>Quick Demo Accounts (Instant Login)</Text>
          <View style={styles.demoGrid}>
            <TouchableOpacity
              style={[styles.demoChip, { backgroundColor: colors.navyLight }]}
              onPress={() => quickLogin('9876543210', 'customer')}
            >
              <Text style={[styles.demoChipText, { color: colors.navy }]}>Customer (Rajesh)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.demoChip, { backgroundColor: colors.navyLight }]}
              onPress={() => quickLogin('9876543211', 'self_contractor')}
            >
              <Text style={[styles.demoChipText, { color: colors.navy }]}>Self Partner (Ramesh)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.demoChip, { backgroundColor: colors.navyLight }]}
              onPress={() => quickLogin('9876543212', 'contractor')}
            >
              <Text style={[styles.demoChipText, { color: colors.navy }]}>Contractor Team (Mahesh)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.demoChip, { backgroundColor: colors.navyLight }]}
              onPress={() => quickLogin('9876543215', 'employee')}
            >
              <Text style={[styles.demoChipText, { color: colors.navy }]}>Employee (KW-EMP-01)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.demoChip, { backgroundColor: colors.navyLight }]}
              onPress={() => quickLogin('9876543216', 'vendor')}
            >
              <Text style={[styles.demoChipText, { color: colors.navy }]}>Vendor (Mumbai Hardware)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.demoChip, { backgroundColor: colors.navyLight }]}
              onPress={() => quickLogin('9876543214', 'self_contractor')}
            >
              <Text style={[styles.demoChipText, { color: colors.navy }]}>Rejected Partner (Re-upload)</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Discrete Admin Web Login */}
        <TouchableOpacity
          style={styles.adminFooterLink}
          onPress={() => quickLogin('9999999999', 'admin')}
        >
          <Ionicons name="shield-checkmark-outline" size={14} color={COLORS.textMuted} />
          <Text style={styles.adminFooterText}>Admin Panel Login (Ops Team Only)</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    backgroundColor: COLORS.bg,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 520,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.navyLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  langText: { fontSize: 12, fontWeight: '700', color: COLORS.navy },
  serverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  serverText: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  serverBox: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  serverLabel: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  saveUrlBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 10,
  },
  brandBox: {
    alignItems: 'center',
    marginBottom: 14,
  },
  logo: {
    width: 240,
    height: 68,
  },
  tagline: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  heading: { fontSize: 20, fontWeight: '800', color: COLORS.navy },
  subHeading: { fontSize: 12, color: COLORS.textMuted, marginTop: 2, marginBottom: 14 },
  roleList: { gap: 10, marginBottom: 16 },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: '#fff',
  },
  roleIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  roleDesc: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: COLORS.text, marginBottom: 6 },
  phoneRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  countryCode: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    justifyContent: 'center',
  },
  countryText: { fontWeight: '700', color: COLORS.text },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: '#FAFAFA',
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 10,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
  },
  primaryBtn: {
    backgroundColor: COLORS.orange,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  demoCard: {
    marginTop: 14,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  demoTitle: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, marginBottom: 8 },
  demoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  demoChip: {
    backgroundColor: COLORS.navyLight,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  demoChipText: { fontSize: 11, fontWeight: '700', color: COLORS.navy },
  adminFooterLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 16,
    paddingVertical: 8,
  },
  adminFooterText: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
});
