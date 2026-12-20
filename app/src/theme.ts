import { Platform, Dimensions } from 'react-native';

export interface ThemePalette {
  mode: 'light' | 'dark';
  orange: string;
  orangeLight: string;
  orangeDark: string;
  navy: string;
  navyLight: string;
  navyDark: string;
  bg: string;
  card: string;
  cardAlt: string;
  inputBg: string;
  text: string;
  textMuted: string;
  border: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
  info: string;
  infoBg: string;
}

export const LIGHT_COLORS: ThemePalette = {
  mode: 'light',
  orange: '#F96302',
  orangeLight: '#FFF1E8',
  orangeDark: '#D95100',
  navy: '#0B3B82',
  navyLight: '#E8F0FE',
  navyDark: '#072759',
  bg: '#F4F6FA',
  card: '#FFFFFF',
  cardAlt: '#F8FAFC',
  inputBg: '#FAFAFA',
  text: '#111827',
  textMuted: '#5A6475',
  border: '#E2E8F0',
  success: '#16A34A',
  successBg: '#DCFCE7',
  warning: '#D97706',
  warningBg: '#FEF3C7',
  danger: '#DC2626',
  dangerBg: '#FEE2E2',
  info: '#0284C7',
  infoBg: '#E0F2FE',
};

export const DARK_COLORS: ThemePalette = {
  mode: 'dark',
  orange: '#FF7A26',
  orangeLight: '#3B2112',
  orangeDark: '#F96302',
  navy: '#60A5FA',
  navyLight: '#1E293B',
  navyDark: '#0F172A',
  bg: '#0B1120',
  card: '#111827',
  cardAlt: '#1E293B',
  inputBg: '#1F2937',
  text: '#F8FAFC',
  textMuted: '#94A3B8',
  border: '#273449',
  success: '#22C55E',
  successBg: '#143320',
  warning: '#FBBF24',
  warningBg: '#3A280A',
  danger: '#F87171',
  dangerBg: '#3D1515',
  info: '#38BDF8',
  infoBg: '#0E2E42',
};

// Backwards-compatible default alias
export const COLORS = LIGHT_COLORS;

export const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  Requested: { bg: '#E0F2FE', text: '#0369A1' },
  'Searching partner': { bg: '#FEF3C7', text: '#B45309' },
  Accepted: { bg: '#DBEAFE', text: '#1D4ED8' },
  Assigned: { bg: '#E0E7FF', text: '#4338CA' },
  'On the way': { bg: '#FFEDD5', text: '#C2410C' },
  Started: { bg: '#FCE7F3', text: '#BE185D' },
  Completed: { bg: '#DCFCE7', text: '#15803D' },
  Paid: { bg: '#D1FAE5', text: '#047857' },
  Rated: { bg: '#DCFCE7', text: '#166534' },
  Cancelled: { bg: '#FEE2E2', text: '#B91C1C' },
  'No partner found': { bg: '#FEE2E2', text: '#991B1B' },
  Disputed: { bg: '#FEF2F2', text: '#DC2626' },
};

export const isWeb = Platform.OS === 'web';
export const isWideScreen = () => Dimensions.get('window').width >= 768;
