import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useTheme } from '../ThemeContext';
import { Booking } from '../types';

interface Props {
  booking: Booking;
  onMaskedCall: () => void;
  onSos: () => void;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function LiveMapView({ booking, onMaskedCall, onSos }: Props) {
  const { colors } = useTheme();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  const custLat = booking.address?.lat || 19.1363;
  const custLng = booking.address?.lng || 72.8277;

  const isAtSite = ['Started', 'Completed', 'Paid', 'Rated'].includes(booking.status);
  const isEnRoute = booking.status === 'On the way';

  // Keep a small visual offset when at site so markers never overlap completely
  const workerLat = isAtSite
    ? custLat - 0.0005
    : booking.workerLocation?.lat || custLat - (isEnRoute ? 0.007 : 0.015);
  const workerLng = isAtSite
    ? custLng - 0.0007
    : booking.workerLocation?.lng || custLng - (isEnRoute ? 0.006 : 0.014);

  const distKm = haversineKm(custLat, custLng, workerLat, workerLng);
  const etaMins = Math.max(2, Math.round((distKm / 22) * 60));

  const etaText = isAtSite
    ? 'Worker at your location'
    : booking.partnerName
    ? `${distKm.toFixed(1)} km away · ETA ~${etaMins} mins`
    : 'Scanning nearest verified partners...';

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el) return;

    if (!mapRef.current) {
      mapRef.current = L.map(el, {
        center: [custLat, custLng],
        zoom: 14,
        zoomControl: true,
        attributionControl: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    // Clear existing non-tile layers
    map.eachLayer((layer) => {
      if (!(layer instanceof L.TileLayer)) {
        map.removeLayer(layer);
      }
    });

    const customerIcon = L.divIcon({
      className: 'kw-cust-pin',
      html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
        <div style="background:#0B3B82;color:#fff;width:32px;height:32px;border-radius:16px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);font-size:14px;">🏠</div>
        <span style="background:#fff;color:#0B3B82;font-weight:800;font-size:10px;padding:1px 6px;border-radius:6px;margin-top:2px;box-shadow:0 1px 4px rgba(0,0,0,0.2);white-space:nowrap;">You (${booking.address?.label || 'Home'})</span>
      </div>`,
      iconSize: [0, 0],
    });

    L.marker([custLat, custLng], { icon: customerIcon }).addTo(map);

    if (booking.partnerName) {
      const workerDisplay = booking.assignedMemberName || booking.partnerName;
      const workerIcon = L.divIcon({
        className: 'kw-worker-pin',
        html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
          <div style="background:#F96302;color:#fff;width:32px;height:32px;border-radius:16px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);font-size:14px;">🔧</div>
          <span style="background:#fff;color:#111827;font-weight:800;font-size:10px;padding:1px 6px;border-radius:6px;margin-top:2px;box-shadow:0 1px 4px rgba(0,0,0,0.2);white-space:nowrap;">${workerDisplay}</span>
        </div>`,
        iconSize: [0, 0],
      });

      L.marker([workerLat, workerLng], { icon: workerIcon }).addTo(map);

      if (!isAtSite) {
        L.polyline(
          [
            [workerLat, workerLng],
            [custLat, custLng],
          ],
          { color: '#F96302', weight: 3.5, dashArray: '6, 6', opacity: 0.9 }
        ).addTo(map);
      }

      const bounds = L.latLngBounds([
        [custLat, custLng],
        [workerLat, workerLng],
      ]);
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 16 });
    } else {
      map.setView([custLat, custLng], 14);
    }

    setTimeout(() => {
      map.invalidateSize();
    }, 100);
  }, [custLat, custLng, workerLat, workerLng, booking.partnerName, booking.assignedMemberName, booking.status]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <View style={[styles.container, { borderColor: colors.border, backgroundColor: colors.card }]}>
      <View style={styles.mapWrap}>
        {/* @ts-ignore - web Leaflet container */}
        <div ref={mapContainerRef} style={{ width: '100%', height: 210, zIndex: 1 }} />
        <View style={styles.areaPill}>
          <Ionicons name="navigate" size={12} color="#0B3B82" />
          <Text style={styles.areaText}>
            Live Map · {booking.address?.label || 'Home'} ({booking.address?.pincode || '400053'})
          </Text>
        </View>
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
  mapWrap: {
    height: 210,
    position: 'relative',
    width: '100%',
  },
  areaPill: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 400,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  areaText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0B3B82',
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    gap: 8,
  },
  etaTitle: { fontSize: 13, fontWeight: '800' },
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
