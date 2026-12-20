import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../ThemeContext';
import { Booking } from '../types';

interface Props {
  booking: Booking;
  onMaskedCall: () => void;
  onSos: () => void;
}

export function LiveMapView({ booking, onMaskedCall, onSos }: Props) {
  const { colors } = useTheme();
  const isAtSite = ['Started', 'Completed', 'Paid', 'Rated'].includes(booking.status);
  const isEnRoute = booking.status === 'On the way';
  const workerLeft = isAtSite ? '58%' : isEnRoute ? '40%' : '20%';
  const workerTop = isAtSite ? '48%' : isEnRoute ? '50%' : '64%';

  const etaText = isAtSite
    ? 'Worker at your location'
    : isEnRoute
    ? '1.2 km away · ETA 8 mins'
    : booking.partnerName
    ? '2.8 km away · Preparing to leave'
    : 'Scanning nearest verified partners...';

  return (
    <View style={[styles.container, { borderColor: colors.border, backgroundColor: colors.card }]}>
      <View style={styles.mapCanvas}>
        <View style={[styles.roadH, { top: '30%' }]} />
        <View style={[styles.roadH, { top: '65%' }]} />
        <View style={[styles.roadV, { left: '30%' }]} />
        <View style={[styles.roadV, { left: '70%' }]} />

        <View style={styles.areaPill}>
          <Ionicons name="navigate" size={12} color="#0B3B82" />
          <Text style={styles.areaText}>
            {booking.address?.label || 'Home'} · {booking.address?.pincode || '400053'}
          </Text>
        </View>

        <View style={[styles.pinBox, { left: '74%', top: '36%' }]}>
          <View style={[styles.pinCircle, { backgroundColor: '#0B3B82' }]}>
            <Ionicons name="home" size={16} color="#fff" />
          </View>
          <Text style={styles.pinLabel}>You</Text>
        </View>

        {booking.partnerName && (
          <View style={[styles.pinBox, { left: workerLeft, top: workerTop }]}>
            <View style={[styles.pinCircle, { backgroundColor: '#F96302' }]}>
              <Ionicons name="construct" size={16} color="#fff" />
            </View>
            <Text style={styles.pinLabel}>
              {booking.assignedMemberName || booking.partnerName}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.footer}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.etaTitle, { color: colors.text }]}>{etaText}</Text>
          <Text style={[styles.etaSub, { color: colors.textMuted }]} numberOfLines={1}>
            {booking.address?.fullAddress}
          </Text>
        </View>
        <View style={styles.actions}>
          {booking.partnerName && (
            <TouchableOpacity
              style={[styles.callBtn, { backgroundColor: colors.navy }]}
              onPress={onMaskedCall}
            >
              <Ionicons name="call" size={14} color="#fff" />
              <Text style={styles.actionText}>Masked Call</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.sosBtn} onPress={onSos}>
            <Ionicons name="warning" size={14} color="#fff" />
            <Text style={styles.actionText}>SOS</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    marginBottom: 12,
  },
  mapCanvas: {
    height: 175,
    backgroundColor: '#EBF3EC',
    position: 'relative',
    overflow: 'hidden',
  },
  roadH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 10,
    backgroundColor: '#FFFFFF',
    opacity: 0.85,
  },
  roadV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 10,
    backgroundColor: '#FFFFFF',
    opacity: 0.85,
  },
  areaPill: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
  },
  areaText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0B3B82',
  },
  pinBox: {
    position: 'absolute',
    alignItems: 'center',
    transform: [{ translateX: -20 }, { translateY: -20 }],
  },
  pinCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    elevation: 3,
  },
  pinLabel: {
    marginTop: 2,
    fontSize: 10,
    fontWeight: '700',
    color: '#111827',
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    gap: 8,
  },
  etaTitle: { fontSize: 13, fontWeight: '700' },
  etaSub: { fontSize: 11, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 6 },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  sosBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DC2626',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  actionText: { color: '#fff', fontSize: 11, fontWeight: '700' },
});
