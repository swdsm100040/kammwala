import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Image,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, STATUS_COLORS, ThemePalette } from '../theme';
import { useTheme } from '../ThemeContext';
import { Lang, t } from '../i18n';
import {
  Address,
  AppNotification,
  Banner,
  Booking,
  Category,
  Complaint,
  Coupon,
  Gender,
  GeoLocation,
  ServiceItem,
  User,
} from '../types';
import { apiRequest, getSocket } from '../api';
import { detectCurrentLocation } from '../utils/location';
import { getBannerImageSource, getServiceImageSource } from '../utils/brandAssets';
import { BrandHeader } from '../components/BrandHeader';
import { LiveMapView } from '../components/LiveMapView';
import { InvoiceModal } from '../components/InvoiceModal';
import { MediaAttachField } from '../components/MediaAttachField';
import { WhatsAppChatBox } from '../components/WhatsAppChatBox';
import { ProfileAvatarPicker } from '../components/ProfileAvatarPicker';
import { CardsSkeleton } from '../components/SkeletonLoader';

interface Props {
  user: User;
  lang: Lang;
  initialServiceId?: string;
  onToggleLang: () => void;
  onUpdateUser: (u: User) => void;
  onLogout: () => void;
}

const SLOTS = [
  { type: 'now', label: 'Now / within 60 min' },
  { type: 'scheduled', label: 'Today, 5:00 PM - 7:00 PM' },
  { type: 'scheduled', label: 'Tomorrow, 10:00 AM - 12:00 PM' },
  { type: 'scheduled', label: 'Tomorrow, 3:00 PM - 5:00 PM' },
];

function notify(title: string, msg: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${msg}`);
  } else {
    Alert.alert(title, msg);
  }
}

export function CustomerApp({ user, lang, initialServiceId, onToggleLang, onUpdateUser, onLogout }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [tab, setTab] = useState<'home' | 'bookings' | 'alerts' | 'account'>('home');
  const [loading, setLoading] = useState(true);
  const [profileName, setProfileName] = useState(user.name);
  const [profileGender, setProfileGender] = useState<Gender>(user.gender || 'male');
  const [profilePic, setProfilePic] = useState(user.profilePic || '');
  const [autoGeo, setAutoGeo] = useState<GeoLocation | null>(user.location || null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [workSize, setWorkSize] = useState<'small' | 'medium' | 'large'>('small');
  const [quoteNoteDrafts, setQuoteNoteDrafts] = useState<Record<string, string>>({});

  const [selectedCat, setSelectedCat] = useState<Category | null>(null);
  const [selectedAddress, setSelectedAddress] = useState<Address | null>(
    user.addresses?.[0] || null
  );
  const [checkoutService, setCheckoutService] = useState<ServiceItem | null>(null);
  const [slotIdx, setSlotIdx] = useState(0);
  const [problemNotes, setProblemNotes] = useState('');
  const [problemPhoto, setProblemPhoto] = useState('');
  const [problemPhotoUri, setProblemPhotoUri] = useState('');
  const [problemVideo, setProblemVideo] = useState('');
  const [preferredPaymentMode, setPreferredPaymentMode] = useState<'online' | 'cash'>('online');
  const [couponCode, setCouponCode] = useState('');
  const [useWallet, setUseWallet] = useState(false);

  const [invoiceBooking, setInvoiceBooking] = useState<Booking | null>(null);
  const [chatInputs, setChatInputs] = useState<Record<string, string>>({});
  const [ratingDrafts, setRatingDrafts] = useState<Record<string, { stars: number; review: string }>>({});

  // Add address modal
  const [showAddAddr, setShowAddAddr] = useState(false);
  const [newAddrLabel, setNewAddrLabel] = useState('Home');
  const [newAddrFlat, setNewAddrFlat] = useState('');
  const [newAddrBldg, setNewAddrBldg] = useState('');
  const [newAddrStreet, setNewAddrStreet] = useState('');
  const [newAddrCity, setNewAddrCity] = useState(user.city || 'Mumbai');
  const [newAddrState, setNewAddrState] = useState('Maharashtra');
  const [newAddrFull, setNewAddrFull] = useState('');
  const [newAddrPin, setNewAddrPin] = useState('400053');
  const [newAddrCoords, setNewAddrCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  // Complaint modal
  const [complaintBooking, setComplaintBooking] = useState<Booking | null>(null);
  const [cmpSubject, setCmpSubject] = useState('Re-work Warranty Request');
  const [cmpDesc, setCmpDesc] = useState('');

  async function loadAll() {
    try {
      const [catRes, bkRes, cmpRes, notRes] = await Promise.all([
        apiRequest<{ categories: Category[]; services: ServiceItem[]; banners: Banner[]; coupons: Coupon[] }>(
          `/api/catalog?city=${encodeURIComponent(user.city || 'Mumbai')}`
        ),
        apiRequest<{ bookings: Booking[] }>('/api/bookings'),
        apiRequest<{ complaints: Complaint[] }>('/api/complaints'),
        apiRequest<{ notifications: AppNotification[] }>('/api/notifications'),
      ]);
      setCategories(catRes.categories);
      setServices(catRes.services);
      setBanners(catRes.banners);
      setCoupons(catRes.coupons);
      setBookings(bkRes.bookings);
      setComplaints(cmpRes.complaints);
      setNotifications(notRes.notifications || []);
      if (!selectedCat && catRes.categories.length > 0) {
        setSelectedCat(catRes.categories[0]);
      }
      if (initialServiceId && !checkoutService) {
        const pre = catRes.services.find((s) => s.id === initialServiceId);
        if (pre) openCheckout(pre);
      }
    } catch (e: any) {
      console.warn('Load failed:', e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // Auto-detect customer's current GPS location on launch
    detectCurrentLocation(user.city || 'Mumbai').then(async (geo) => {
      setAutoGeo(geo);
      try {
        const res = await apiRequest<{ user: User }>('/api/auth/profile', {
          method: 'PUT',
          body: { location: geo, city: geo.city },
        });
        onUpdateUser(res.user);
      } catch {
        // ignore background location sync errors
      }
    });
    const socket = getSocket();
    const onUpdated = (updated: Booking) => {
      if (updated.customerId === user.id) {
        setBookings((prev) => {
          const exists = prev.some((b) => b.id === updated.id);
          return exists ? prev.map((b) => (b.id === updated.id ? updated : b)) : [updated, ...prev];
        });
      }
    };
    socket.on('booking:updated', onUpdated);
    return () => {
      socket.off('booking:updated', onUpdated);
    };
  }, [user.id]);

  const catServices = services.filter((s) => !selectedCat || s.categoryId === selectedCat.id);
  const pastCompleted = bookings.filter((b) => ['Completed', 'Paid', 'Rated'].includes(b.status));

  function openCheckout(service: ServiceItem) {
    setCheckoutService(service);
    setWorkSize(service.pricingType === 'quote' ? 'large' : 'small');
    setSlotIdx(0);
    setProblemNotes('');
    setProblemPhoto('');
    setProblemPhotoUri('');
    setProblemVideo('');
    setPreferredPaymentMode('online');
    setCouponCode('');
    setUseWallet(false);
  }

  function computeCheckoutPreview() {
    if (!checkoutService) return { base: 0, visit: 39, discount: 0, total: 0 };
    const base = checkoutService.effectivePrice ?? checkoutService.price;
    const visit = user.plusMember ? 0 : 39;
    let discount = 0;
    const cpn = coupons.find((c) => c.code.toUpperCase() === couponCode.trim().toUpperCase());
    if (cpn && base >= cpn.minOrder) {
      discount =
        cpn.discountType === 'flat'
          ? cpn.value
          : Math.min(cpn.maxDiscount || 150, Math.round((base * cpn.value) / 100));
    }
    if (useWallet && (user.walletCredits || 0) > 0) {
      discount += Math.min(user.walletCredits || 0, Math.max(0, base - discount));
    }
    return { base, visit, discount, total: Math.max(0, base - discount) + visit };
  }

  async function submitBooking() {
    if (!checkoutService) return;
    if (!selectedAddress) {
      notify('Address Required', 'Please add a service address first.');
      return;
    }
    try {
      const slot = SLOTS[slotIdx];
      const res = await apiRequest<{ booking: Booking; candidatesCount: number }>('/api/bookings', {
        method: 'POST',
        body: {
          serviceId: checkoutService.id,
          addressId: selectedAddress.id,
          slotType: slot.type,
          slotLabel: slot.label,
          workSize,
          problemNotes,
          problemPhoto,
          problemVideo,
          preferredPaymentMode,
          couponCode,
          useWallet,
        },
      });
      setCheckoutService(null);
      setBookings((prev) => [res.booking, ...prev]);
      setTab('bookings');
      notify(
        'Booking Confirmed!',
        `Booking ${res.booking.code} created. Searching ${res.candidatesCount} nearby verified partner(s). Start OTP: ${res.booking.startOtp}`
      );
      loadAll();
    } catch (e: any) {
      notify('Booking Error', e.message);
    }
  }

  async function handlePartRespond(bookingId: string, partId: string, action: 'approved' | 'declined') {
    try {
      const res = await apiRequest<{ booking: Booking }>(
        `/api/bookings/${bookingId}/extra-parts/${partId}/respond`,
        { method: 'POST', body: { action } }
      );
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? res.booking : b)));
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function handleQuoteRespond(
    bookingId: string,
    quoteId: string,
    action: 'Accepted' | 'Revision Requested' | 'Rejected'
  ) {
    try {
      const res = await apiRequest<{ booking: Booking }>(
        `/api/bookings/${bookingId}/quotations/${quoteId}/respond`,
        {
          method: 'POST',
          body: { action, customerNote: quoteNoteDrafts[quoteId] || '' },
        }
      );
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? res.booking : b)));
      notify('Quotation Updated', `Response recorded: ${action}`);
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function handlePay(
    bookingId: string,
    mode: 'online' | 'cash',
    paymentPhase?: 'inspection' | 'advance' | 'milestone' | 'final' | 'partial',
    milestoneId?: string,
    amount?: number
  ) {
    try {
      const res = await apiRequest<{ booking: Booking }>(`/api/bookings/${bookingId}/pay`, {
        method: 'POST',
        body: { mode, paymentPhase, milestoneId, amount },
      });
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? res.booking : b)));
      notify(
        'Payment Recorded',
        mode === 'online'
          ? 'Paid securely via UPI/Card (Razorpay Demo).'
          : 'Cash payment confirmed. Please rate the partner!'
      );
    } catch (e: any) {
      notify('Payment Error', e.message);
    }
  }

  async function handleRate(bookingId: string) {
    const draft = ratingDrafts[bookingId] || { stars: 5, review: '' };
    try {
      const res = await apiRequest<{ booking: Booking }>(`/api/bookings/${bookingId}/rate`, {
        method: 'POST',
        body: { rating: draft.stars, review: draft.review || 'Great service!' },
      });
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? res.booking : b)));
    } catch (e: any) {
      notify('Rating Error', e.message);
    }
  }

  async function handleSendChat(bookingId: string) {
    const text = (chatInputs[bookingId] || '').trim();
    if (!text) return;
    try {
      const res = await apiRequest<{ booking: Booking }>(`/api/bookings/${bookingId}/messages`, {
        method: 'POST',
        body: { text },
      });
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? res.booking : b)));
      setChatInputs((prev) => ({ ...prev, [bookingId]: '' }));
    } catch (e: any) {
      notify('Chat Error', e.message);
    }
  }

  async function handleCancel(booking: Booking) {
    try {
      const res = await apiRequest<{ booking: Booking }>(`/api/bookings/${booking.id}/status`, {
        method: 'POST',
        body: { status: 'Cancelled' },
      });
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? res.booking : b)));
      notify(
        'Booking Cancelled',
        ['On the way', 'Started'].includes(booking.status)
          ? 'Worker was already en route. ₹50 cancellation fee applies.'
          : 'Cancelled free of charge before worker departure.'
      );
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function handleSos(booking: Booking) {
    try {
      await apiRequest(`/api/bookings/${booking.id}/sos`, {
        method: 'POST',
        body: { note: `Customer SOS for ${booking.code}` },
      });
      notify('SOS Alert Sent', 'Kamm Wale Safety Team & emergency desk alerted immediately.');
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  function handleGetCurrentLocation() {
    const geo = (globalThis as any)?.navigator?.geolocation;
    if (!geo) {
      setNewAddrCoords({ lat: 19.1363, lng: 72.8277 });
      setNewAddrFull(`Current GPS Location, ${user.city || 'Mumbai'}`);
      setNewAddrPin('400053');
      notify('Location Set', 'GPS fallback coordinates populated.');
      return;
    }
    setLocatingGps(true);
    geo.getCurrentPosition(
      async (pos: any) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setNewAddrCoords({ lat, lng });
        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
          );
          const data = await resp.json();
          if (data?.display_name) {
            setNewAddrFull(data.display_name);
            if (data.address?.postcode) setNewAddrPin(String(data.address.postcode).slice(0, 6));
          } else {
            setNewAddrFull(`Near Lat ${lat}, Lng ${lng}, ${user.city || 'Mumbai'}`);
          }
        } catch {
          setNewAddrFull(`GPS Pin (${lat}, ${lng}), ${user.city || 'Mumbai'}`);
        } finally {
          setLocatingGps(false);
        }
      },
      (err: any) => {
        setLocatingGps(false);
        notify(
          'Location Permission Needed',
          err?.message || 'Allow location access in browser/device or type your address manually.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleAddAddress() {
    const composed =
      newAddrFull.trim() ||
      [newAddrFlat, newAddrBldg, newAddrStreet, newAddrCity, newAddrState, newAddrPin]
        .filter(Boolean)
        .join(', ');
    if (!composed) return;
    try {
      const res = await apiRequest<{ addresses: Address[]; address: Address }>(
        '/api/customer/addresses',
        {
          method: 'POST',
          body: {
            label: newAddrLabel,
            houseFlat: newAddrFlat.trim(),
            building: newAddrBldg.trim(),
            streetArea: newAddrStreet.trim(),
            city: newAddrCity.trim() || user.city || 'Mumbai',
            state: newAddrState.trim() || 'Maharashtra',
            fullAddress: composed,
            pincode: newAddrPin,
            lat: newAddrCoords?.lat,
            lng: newAddrCoords?.lng,
          },
        }
      );
      onUpdateUser({ ...user, addresses: res.addresses });
      setSelectedAddress(res.address);
      setNewAddrFlat('');
      setNewAddrBldg('');
      setNewAddrStreet('');
      setNewAddrFull('');
      setNewAddrCoords(null);
      setShowAddAddr(false);
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function togglePlus() {
    try {
      const res = await apiRequest<{ user: User }>('/api/customer/profile', {
        method: 'PUT',
        body: { plusMember: !user.plusMember },
      });
      onUpdateUser(res.user);
      notify(
        res.user.plusMember ? 'Kamm Wale Plus Activated!' : 'Membership Paused',
        res.user.plusMember ? 'Enjoy FREE ₹39 visiting fees on every booking!' : 'Standard ₹39 visit fee applies.'
      );
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function submitComplaint() {
    if (!complaintBooking) return;
    try {
      const res = await apiRequest<{ complaint: Complaint }>('/api/complaints', {
        method: 'POST',
        body: {
          bookingId: complaintBooking.id,
          type: 'warranty',
          subject: cmpSubject,
          description: cmpDesc || 'Requesting free re-work under warranty guarantee.',
        },
      });
      setComplaints((prev) => [res.complaint, ...prev]);
      setComplaintBooking(null);
      setCmpDesc('');
      notify('Warranty Claim Submitted', 'Support & partner will resolve your re-work request shortly.');
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  const preview = computeCheckoutPreview();

  return (
    <View style={styles.root}>
      <BrandHeader user={user} lang={lang} onToggleLang={onToggleLang} onLogout={onLogout} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.maxContainer}>
          {loading && categories.length === 0 ? (
            <CardsSkeleton count={4} />
          ) : tab === 'home' && (
            <>
              {/* Address Bar */}
              <View style={styles.addressBar}>
                <Ionicons name="location" size={18} color={COLORS.orange} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {(user.addresses || []).map((addr) => {
                      const active = selectedAddress?.id === addr.id;
                      return (
                        <TouchableOpacity
                          key={addr.id}
                          style={[styles.addrPill, active && styles.addrPillActive]}
                          onPress={() => setSelectedAddress(addr)}
                        >
                          <Text style={[styles.addrPillText, active && { color: '#fff' }]}>
                            {addr.label} ({addr.pincode})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                    <TouchableOpacity style={styles.addAddrBtn} onPress={() => setShowAddAddr(true)}>
                      <Ionicons name="add" size={14} color={COLORS.navy} />
                      <Text style={styles.addAddrText}>Add Address</Text>
                    </TouchableOpacity>
                  </View>
                </ScrollView>
              </View>
              {selectedAddress && (
                <Text style={styles.selectedAddrFull}>{selectedAddress.fullAddress}</Text>
              )}

              {/* Offers Banners */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {banners.map((b) => (
                    <TouchableOpacity
                      key={b.id}
                      style={[styles.bannerCard, { backgroundColor: b.bgColor }]}
                      onPress={() => {
                        const cat = categories.find((c) => c.id === b.categoryId);
                        if (cat) setSelectedCat(cat);
                      }}
                    >
                      <Image
                        source={getBannerImageSource(b.imageUrl, b.categoryId, b.title)}
                        style={{ width: '100%', height: 74, borderRadius: 8, marginBottom: 7 }}
                        resizeMode="cover"
                      />
                      <Text style={styles.bannerTag}>{b.tag}</Text>
                      <Text style={styles.bannerTitle}>{b.title}</Text>
                      <Text style={styles.bannerSub}>{b.subtitle}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              {/* Book Again */}
              {pastCompleted.length > 0 && (
                <View style={styles.sectionBox}>
                  <Text style={styles.sectionTitle}>{t(lang, 'bookAgain')}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      {pastCompleted.slice(0, 4).map((bk) => {
                        const srv = services.find((s) => s.id === bk.serviceId);
                        return (
                          <TouchableOpacity
                            key={bk.id}
                            style={styles.bookAgainCard}
                            onPress={() => srv && openCheckout(srv)}
                          >
                            <Text style={styles.bookAgainName} numberOfLines={1}>
                              {bk.serviceName}
                            </Text>
                            <Text style={styles.bookAgainMeta}>
                              Last ₹{bk.totalAmount} · {bk.partnerName}
                            </Text>
                            <Text style={styles.bookAgainCta}>Tap to Re-book →</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </ScrollView>
                </View>
              )}

              {/* Categories Grid */}
              <Text style={styles.sectionTitle}>{t(lang, 'servicesTitle')}</Text>
              <View style={styles.catGrid}>
                {categories.map((cat) => {
                  const active = selectedCat?.id === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[
                        styles.catCard,
                        active && { borderColor: COLORS.orange, backgroundColor: COLORS.orangeLight },
                      ]}
                      onPress={() => setSelectedCat(cat)}
                    >
                      <View style={[styles.catIconBox, { backgroundColor: cat.color }]}>
                        <Ionicons name={(cat.icon as any) || 'construct'} size={20} color="#fff" />
                      </View>
                      <Text style={styles.catName}>
                        {lang === 'hi' ? cat.nameHi : cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Sub-services List */}
              {selectedCat && (
                <View style={{ marginTop: 14 }}>
                  <Text style={styles.sectionTitle}>
                    {lang === 'hi' ? selectedCat.nameHi : selectedCat.name} · Sub-services
                  </Text>
                  <Text style={styles.catDesc}>{selectedCat.description}</Text>

                  {catServices.map((srv) => (
                    <View key={srv.id} style={styles.serviceCard}>
                      <Image
                        source={getServiceImageSource(srv.image, srv.categoryId, selectedCat?.name || srv.name)}
                        style={{ width: 68, height: 68, borderRadius: 10, marginRight: 10, alignSelf: 'center' }}
                        resizeMode="cover"
                      />
                      <View style={{ flex: 1 }}>
                        <View style={styles.srvTopRow}>
                          <Text style={styles.srvName}>
                            {lang === 'hi' ? srv.nameHi : srv.name}
                          </Text>
                          <View
                            style={[
                              styles.priceTypeBadge,
                              {
                                backgroundColor:
                                  srv.pricingType === 'quote' ? COLORS.infoBg : COLORS.successBg,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                fontSize: 10,
                                fontWeight: '700',
                                color: srv.pricingType === 'quote' ? COLORS.info : COLORS.success,
                              }}
                            >
                              {srv.pricingType === 'quote'
                                ? t(lang, 'inspectionQuote')
                                : t(lang, 'upfrontPrice')}
                            </Text>
                          </View>
                        </View>

                        <Text style={styles.srvMeta}>
                          ★ {srv.rating} ({srv.reviewCount} reviews) · {srv.durationMin} mins ·{' '}
                          {srv.warrantyDays}-day warranty
                        </Text>

                        <View style={styles.includedList}>
                          {srv.included.map((inc, idx) => (
                            <Text key={idx} style={styles.includedItem}>
                              • {inc}
                            </Text>
                          ))}
                        </View>
                      </View>

                      <View style={styles.srvRight}>
                        <Text style={styles.srvPrice}>
                          ₹{srv.effectivePrice ?? srv.price}
                        </Text>
                        <Text style={styles.srvPriceNote}>
                          {srv.pricingType === 'quote' ? 'Inspection fee' : 'Starting rate'}
                        </Text>
                        <TouchableOpacity
                          style={styles.bookBtn}
                          onPress={() => openCheckout(srv)}
                        >
                          <Text style={styles.bookBtnText}>{t(lang, 'bookNow')}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </>
          )}

          {tab === 'bookings' && (
            <View>
              <Text style={styles.sectionTitle}>My Bookings & Live Tracking</Text>
              {bookings.length === 0 && (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No bookings yet. Book a repair from Home!</Text>
                </View>
              )}

              {bookings.map((bk) => {
                const badge = STATUS_COLORS[bk.status] || { bg: '#E5E7EB', text: '#374151' };
                const isActive = !['Completed', 'Paid', 'Rated', 'Cancelled'].includes(bk.status);
                const pendingParts = (bk.extraParts || []).filter((p) => p.status === 'pending');

                return (
                  <View key={bk.id} style={styles.bookingCard}>
                    <View style={styles.bkHeader}>
                      <View>
                        <Text style={styles.bkCode}>
                          {bk.code} · {bk.slotLabel}
                        </Text>
                        <Text style={styles.bkTitle}>{bk.serviceName}</Text>
                      </View>
                      <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.statusText, { color: badge.text }]}>{bk.status}</Text>
                      </View>
                    </View>

                    {/* OTP Security Lock Box */}
                    {isActive && bk.status !== 'Cancelled' && (
                      <View style={styles.otpRow}>
                        <View style={styles.otpBox}>
                          <Text style={styles.otpLabel}>START OTP</Text>
                          <Text style={styles.otpVal}>{bk.startOtp}</Text>
                        </View>
                        <View style={styles.otpBox}>
                          <Text style={styles.otpLabel}>END OTP</Text>
                          <Text style={styles.otpVal}>{bk.endOtp}</Text>
                        </View>
                        <View style={{ flex: 1, justifyContent: 'center' }}>
                          <Text style={styles.otpHintText}>
                            Share Start OTP when worker arrives & End OTP only after work is done.
                          </Text>
                        </View>
                      </View>
                    )}

                    {/* Live Map Tracking */}
                    {['Searching partner', 'Accepted', 'Assigned', 'On the way', 'Started'].includes(
                      bk.status
                    ) && (
                      <LiveMapView
                        booking={bk}
                        onMaskedCall={() =>
                          notify(
                            'Masked Call Connected',
                            `Calling ${bk.partnerName} via Kamm Wale virtual bridge (+91-80-XXXX-9911). Your real number stays hidden.`
                          )
                        }
                        onSos={() => handleSos(bk)}
                      />
                    )}

                    {/* Extra Parts / Quote Approval */}
                    {pendingParts.map((part) => (
                      <View key={part.id} style={styles.approvalCard}>
                        <Text style={styles.approvalTitle}>
                          Partner proposed {part.type === 'quote' ? 'Inspection Quote' : 'Extra Part'}:
                        </Text>
                        <Text style={styles.approvalDetail}>
                          {part.name} — ₹{part.amount}
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                          <TouchableOpacity
                            style={[styles.smallBtn, { backgroundColor: COLORS.success }]}
                            onPress={() => handlePartRespond(bk.id, part.id, 'approved')}
                          >
                            <Text style={styles.smallBtnText}>Approve ₹{part.amount}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.smallBtn, { backgroundColor: COLORS.danger }]}
                            onPress={() => handlePartRespond(bk.id, part.id, 'declined')}
                          >
                            <Text style={styles.smallBtnText}>Decline</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}

                    {/* Price Summary + Lifecycle & Quotations & Milestones */}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                      <View style={[styles.badgePill, { backgroundColor: colors.navyLight }]}>
                        <Text style={[styles.badgeText, { color: colors.navy }]}>
                          Stage: {bk.lifecycleStage || bk.status}
                        </Text>
                      </View>
                      {bk.workSize && (
                        <View style={[styles.badgePill, { backgroundColor: colors.orangeLight }]}>
                          <Text style={[styles.badgeText, { color: colors.orange }]}>
                            Size: {bk.workSize.toUpperCase()}
                          </Text>
                        </View>
                      )}
                      {bk.qualityCheck && (
                        <View
                          style={[
                            styles.badgePill,
                            { backgroundColor: bk.qualityCheck.passed ? colors.successBg : colors.warningBg },
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgeText,
                              { color: bk.qualityCheck.passed ? colors.success : colors.warning },
                            ]}
                          >
                            QA {bk.qualityCheck.passed ? 'Passed' : 'Rework'}
                          </Text>
                        </View>
                      )}
                    </View>

                    {bk.inspection && (
                      <View style={[styles.extraCard, { backgroundColor: colors.cardAlt }]}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: colors.navy }}>
                          Site Inspection ({bk.inspection.status}) · {bk.inspection.scheduledDate}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                          Inspector: {bk.inspection.inspectorName}
                        </Text>
                        {Boolean(bk.inspection.measurements) && (
                          <Text style={{ fontSize: 11, color: colors.text, marginTop: 3 }}>
                            Measurements: {bk.inspection.measurements}
                          </Text>
                        )}
                      </View>
                    )}

                    {(bk.quotations || []).map((q) => (
                      <View key={q.id} style={[styles.extraCard, { borderColor: colors.navy, borderWidth: 1 }]}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: colors.navy }}>
                            Quotation v{q.version} ({q.status})
                          </Text>
                          <Text style={{ fontSize: 14, fontWeight: '900', color: colors.orange }}>
                            ₹{q.total}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>
                          Inspection ₹{q.inspectionFee} · Labour ₹{q.labour} · Materials ₹{q.materials} · Equip/Transport ₹
                          {(q.equipment || 0) + (q.transport || 0)} · Discount -₹{q.discount} · GST ₹{q.tax}
                        </Text>
                        {Boolean(q.notes) && (
                          <Text style={{ fontSize: 11, color: colors.text, marginTop: 3 }}>{q.notes}</Text>
                        )}
                        {q.status === 'Customer Review' && (
                          <View style={{ marginTop: 8 }}>
                            <TextInput
                              style={[styles.chatInput, { marginBottom: 6 }]}
                              placeholder="Optional note or revision request..."
                              placeholderTextColor={colors.textMuted}
                              value={quoteNoteDrafts[q.id] || ''}
                              onChangeText={(txt) =>
                                setQuoteNoteDrafts((prev) => ({ ...prev, [q.id]: txt }))
                              }
                            />
                            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                              <TouchableOpacity
                                style={[styles.smallBtn, { backgroundColor: colors.success }]}
                                onPress={() => handleQuoteRespond(bk.id, q.id, 'Accepted')}
                              >
                                <Text style={styles.smallBtnText}>Approve Work Order</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={[styles.smallBtn, { backgroundColor: colors.warning }]}
                                onPress={() => handleQuoteRespond(bk.id, q.id, 'Revision Requested')}
                              >
                                <Text style={styles.smallBtnText}>Request Revision</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={[styles.smallBtn, { backgroundColor: colors.danger }]}
                                onPress={() => handleQuoteRespond(bk.id, q.id, 'Rejected')}
                              >
                                <Text style={styles.smallBtnText}>Decline</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        )}
                      </View>
                    ))}

                    {(bk.milestones || []).length > 0 && (
                      <View style={[styles.extraCard, { backgroundColor: colors.cardAlt }]}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: colors.navy, marginBottom: 4 }}>
                          Payment Milestones
                        </Text>
                        {(bk.milestones || []).map((ms) => (
                          <View
                            key={ms.id}
                            style={{
                              flexDirection: 'row',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              paddingVertical: 4,
                            }}
                          >
                            <Text style={{ fontSize: 11, color: colors.text, flex: 1 }}>
                              • {ms.title} ({ms.percent}%) — ₹{ms.amount}
                            </Text>
                            {ms.status === 'paid' ? (
                              <Text style={{ fontSize: 11, fontWeight: '800', color: colors.success }}>PAID ✓</Text>
                            ) : (
                              <TouchableOpacity
                                style={[styles.smallBtn, { backgroundColor: colors.navy }]}
                                onPress={() => handlePay(bk.id, 'online', 'milestone', ms.id, ms.amount)}
                              >
                                <Text style={styles.smallBtnText}>Pay ₹{ms.amount}</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        ))}
                      </View>
                    )}

                    {(bk.progressUpdates || []).length > 0 && (
                      <View style={{ marginBottom: 6 }}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: colors.navy }}>
                          Recent Progress Evidence:
                        </Text>
                        {(bk.progressUpdates || []).slice(0, 3).map((p) => (
                          <Text key={p.id} style={{ fontSize: 11, color: colors.textMuted }}>
                            ✓ {p.stage}: {p.note} ({p.by})
                          </Text>
                        ))}
                      </View>
                    )}

                    <View style={styles.priceRow}>
                      <Text style={styles.priceLabel}>
                        Bill Total (incl. ₹{bk.visitingFee} visit fee) · Paid ₹{bk.paidAmount || 0} · Balance ₹
                        {bk.balanceAmount ?? (bk.paymentStatus === 'paid' ? 0 : bk.totalAmount)}
                      </Text>
                      <Text style={styles.priceVal}>₹{bk.totalAmount}</Text>
                    </View>
                    {(Boolean(bk.problemPhoto) || Boolean(bk.problemVideo)) && (
                      <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: 6 }}>
                        Attachments:{' '}
                        {bk.problemPhoto ? `Image (${bk.problemPhoto})` : ''}
                        {bk.problemPhoto && bk.problemVideo ? ' · ' : ''}
                        {bk.problemVideo ? `Video (${bk.problemVideo})` : ''}
                      </Text>
                    )}

                    {/* Payment Actions when Completed */}
                    {bk.status === 'Completed' && bk.paymentStatus === 'pending' && (
                      <View style={styles.payBox}>
                        <Text style={styles.payHeading}>Work Completed! Choose payment method:</Text>
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                          <TouchableOpacity
                            style={[styles.payBtn, { backgroundColor: COLORS.navy }]}
                            onPress={() => handlePay(bk.id, 'online')}
                          >
                            <Text style={styles.payBtnText}>{t(lang, 'payOnline')}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.payBtn, { backgroundColor: COLORS.orange }]}
                            onPress={() => handlePay(bk.id, 'cash')}
                          >
                            <Text style={styles.payBtnText}>{t(lang, 'payCash')}</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}

                    {/* Rating Form when Paid */}
                    {bk.status === 'Paid' && (
                      <View style={styles.rateBox}>
                        <Text style={styles.payHeading}>Rate Partner ({bk.partnerName})</Text>
                        <View style={{ flexDirection: 'row', gap: 6, marginVertical: 6 }}>
                          {[1, 2, 3, 4, 5].map((star) => {
                            const current = ratingDrafts[bk.id]?.stars || 5;
                            return (
                              <TouchableOpacity
                                key={star}
                                onPress={() =>
                                  setRatingDrafts((prev) => ({
                                    ...prev,
                                    [bk.id]: { stars: star, review: prev[bk.id]?.review || '' },
                                  }))
                                }
                              >
                                <Ionicons
                                  name={star <= current ? 'star' : 'star-outline'}
                                  size={24}
                                  color="#F59E0B"
                                />
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                        <TextInput
                          style={styles.chatInput}
                          placeholder="Share feedback..."
                          value={ratingDrafts[bk.id]?.review || ''}
                          onChangeText={(txt) =>
                            setRatingDrafts((prev) => ({
                              ...prev,
                              [bk.id]: { stars: prev[bk.id]?.stars || 5, review: txt },
                            }))
                          }
                        />
                        <TouchableOpacity
                          style={[styles.smallBtn, { backgroundColor: COLORS.success, marginTop: 6 }]}
                          onPress={() => handleRate(bk.id)}
                        >
                          <Text style={styles.smallBtnText}>Submit Rating</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {/* WhatsApp-style Masked Chat */}
                    {bk.partnerName && isActive && (
                      <WhatsAppChatBox
                        peerName={bk.assignedMemberName || bk.partnerName}
                        myRole="customer"
                        messages={bk.messages || []}
                        inputValue={chatInputs[bk.id] || ''}
                        onChangeText={(txt) =>
                          setChatInputs((prev) => ({ ...prev, [bk.id]: txt }))
                        }
                        onSend={() => handleSendChat(bk.id)}
                      />
                    )}

                    {/* Footer Controls */}
                    <View style={styles.bkFooter}>
                      <TouchableOpacity
                        style={styles.linkBtn}
                        onPress={() => setInvoiceBooking(bk)}
                      >
                        <Ionicons name="document-text-outline" size={14} color={COLORS.navy} />
                        <Text style={styles.linkBtnText}>Invoice</Text>
                      </TouchableOpacity>

                      {['Completed', 'Paid', 'Rated'].includes(bk.status) && (
                        <TouchableOpacity
                          style={styles.linkBtn}
                          onPress={() => setComplaintBooking(bk)}
                        >
                          <Ionicons name="shield-outline" size={14} color={COLORS.warning} />
                          <Text style={[styles.linkBtnText, { color: COLORS.warning }]}>
                            {bk.warrantyDays}-Day Warranty / Complaint
                          </Text>
                        </TouchableOpacity>
                      )}

                      {['Searching partner', 'Accepted', 'Assigned', 'On the way'].includes(
                        bk.status
                      ) && (
                        <TouchableOpacity
                          style={styles.linkBtn}
                          onPress={() => handleCancel(bk)}
                        >
                          <Ionicons name="close-circle-outline" size={14} color={COLORS.danger} />
                          <Text style={[styles.linkBtnText, { color: COLORS.danger }]}>Cancel</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {tab === 'alerts' && (
            <View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <Text style={styles.sectionTitle}>Notifications ({notifications.filter((n) => !n.read).length} unread)</Text>
                <TouchableOpacity
                  style={[styles.smallBtn, { backgroundColor: colors.navy }]}
                  onPress={async () => {
                    await apiRequest('/api/notifications/read-all', { method: 'POST' });
                    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                  }}
                >
                  <Text style={styles.smallBtnText}>Mark All Read</Text>
                </TouchableOpacity>
              </View>
              {notifications.length === 0 && (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No notifications yet.</Text>
                </View>
              )}
              {notifications.map((n) => (
                <View
                  key={n.id}
                  style={[
                    styles.bookingCard,
                    { borderLeftWidth: 4, borderLeftColor: n.read ? colors.border : colors.orange },
                  ]}
                >
                  <Text style={{ fontWeight: '800', color: colors.navy, fontSize: 13 }}>{n.title}</Text>
                  <Text style={{ fontSize: 12, color: colors.text, marginTop: 3 }}>{n.message}</Text>
                  <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 4 }}>
                    {new Date(n.createdAt).toLocaleString()}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {tab === 'account' && (
            <View style={{ gap: 12 }}>
              <View style={styles.accountCard}>
                <Text style={styles.sectionTitle}>My Profile & Auto-Detected Location</Text>
                <ProfileAvatarPicker
                  profilePic={profilePic}
                  gender={profileGender}
                  onChangePic={setProfilePic}
                  onChangeGender={setProfileGender}
                />
                <TextInput
                  style={styles.modalInput}
                  value={profileName}
                  onChangeText={setProfileName}
                  placeholder="Full Name"
                  placeholderTextColor={colors.textMuted}
                />
                <Text style={styles.catDesc}>
                  +91 {user.phone} · City: {user.city} · Gender: {profileGender.toUpperCase()}
                </Text>
                {autoGeo && (
                  <Text style={{ fontSize: 12, color: colors.success, fontWeight: '700', marginBottom: 8 }}>
                    📍 GPS: {autoGeo.fullAddress} ({autoGeo.pincode})
                  </Text>
                )}
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                  <TouchableOpacity
                    style={[styles.smallBtn, { backgroundColor: colors.navy }]}
                    onPress={async () => {
                      try {
                        const res = await apiRequest<{ user: User }>('/api/auth/profile', {
                          method: 'PUT',
                          body: { name: profileName, gender: profileGender, profilePic },
                        });
                        onUpdateUser(res.user);
                        notify('Profile Updated', 'Name, gender, and photo saved to MongoDB.');
                      } catch (e: any) {
                        notify('Error', e.message);
                      }
                    }}
                  >
                    <Text style={styles.smallBtnText}>Save Profile</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.smallBtn, { backgroundColor: colors.orange }]}
                    onPress={async () => {
                      const geo = await detectCurrentLocation(user.city || 'Mumbai');
                      setAutoGeo(geo);
                      const res = await apiRequest<{ user: User }>('/api/auth/profile', {
                        method: 'PUT',
                        body: { location: geo, city: geo.city },
                      });
                      onUpdateUser(res.user);
                      notify('Location Refreshed', `${geo.fullAddress} (${geo.pincode})`);
                    }}
                  >
                    <Text style={styles.smallBtnText}>Refresh Auto GPS</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.plusBanner}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.plusTitle}>
                      Kamm Wale Plus {user.plusMember ? '(ACTIVE)' : '(₹199/year)'}
                    </Text>
                    <Text style={styles.plusSub}>
                      Zero ₹39 visiting fee + priority partner matching
                    </Text>
                  </View>
                  <TouchableOpacity style={styles.plusBtn} onPress={togglePlus}>
                    <Text style={styles.plusBtnText}>
                      {user.plusMember ? 'Active' : 'Join Now'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.accountCard}>
                <Text style={styles.sectionTitle}>Refer & Earn ₹50</Text>
                <Text style={styles.catDesc}>
                  Invite a neighbour! Your referral code:{' '}
                  <Text style={{ fontWeight: '800', color: COLORS.orange }}>
                    {user.referralCode || 'KAMM50'}
                  </Text>{' '}
                  · Wallet Balance: ₹{user.walletCredits || 0}
                </Text>
              </View>

              <View style={styles.accountCard}>
                <Text style={styles.sectionTitle}>Warranty & Support Claims ({complaints.length})</Text>
                {complaints.map((c) => (
                  <View key={c.id} style={styles.cmpRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', color: COLORS.text }}>
                        {c.bookingCode}: {c.subject}
                      </Text>
                      <Text style={{ fontSize: 12, color: COLORS.textMuted }}>{c.description}</Text>
                      {Boolean(c.resolutionNote) && (
                        <Text style={{ fontSize: 11, color: COLORS.success, marginTop: 2 }}>
                          Resolution: {c.resolutionNote}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: c.status === 'resolved' ? COLORS.success : COLORS.warning,
                      }}
                    >
                      {c.status.toUpperCase()}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Tab Bar */}
      <View style={styles.tabBar}>
        {[
          { id: 'home', icon: 'home', label: t(lang, 'home') },
          { id: 'bookings', icon: 'calendar', label: `${t(lang, 'bookings')} (${bookings.length})` },
          {
            id: 'alerts',
            icon: 'notifications',
            label: `Alerts (${notifications.filter((n) => !n.read).length})`,
          },
          { id: 'account', icon: 'person', label: t(lang, 'account') },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <TouchableOpacity
              key={item.id}
              style={styles.tabItem}
              onPress={() => setTab(item.id as any)}
            >
              <Ionicons
                name={(active ? item.icon : `${item.icon}-outline`) as any}
                size={20}
                color={active ? COLORS.orange : COLORS.textMuted}
              />
              <Text style={[styles.tabLabel, active && { color: COLORS.orange, fontWeight: '800' }]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Checkout Modal */}
      <Modal
        visible={Boolean(checkoutService)}
        transparent
        animationType="slide"
        onRequestClose={() => setCheckoutService(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>{checkoutService?.name}</Text>
              <TouchableOpacity onPress={() => setCheckoutService(null)}>
                <Ionicons name="close" size={22} color={COLORS.text} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              <Text style={styles.fieldLabel}>1. Work Size Classification & Slot</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                {[
                  { id: 'small', label: 'Small Repair' },
                  { id: 'medium', label: 'Medium Job' },
                  { id: 'large', label: 'Large Project' },
                ].map((ws) => (
                  <TouchableOpacity
                    key={ws.id}
                    style={[styles.slotChip, { flex: 1, alignItems: 'center' }, workSize === ws.id && styles.slotChipActive]}
                    onPress={() => setWorkSize(ws.id as any)}
                  >
                    <Text style={[styles.slotChipText, workSize === ws.id && { color: '#fff' }]}>
                      {ws.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                {SLOTS.map((sl, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.slotChip, slotIdx === idx && styles.slotChipActive]}
                    onPress={() => setSlotIdx(idx)}
                  >
                    <Text style={[styles.slotChipText, slotIdx === idx && { color: '#fff' }]}>
                      {sl.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>2. Problem Details, Image & Video (helps worker bring parts)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Describe the issue (e.g., ceiling fan capacitor weak)"
                placeholderTextColor={colors.textMuted}
                value={problemNotes}
                onChangeText={setProblemNotes}
              />
              <MediaAttachField
                photoUri={problemPhotoUri}
                photoName={problemPhoto}
                videoName={problemVideo}
                onSelectPhoto={(uri, name) => {
                  setProblemPhotoUri(uri);
                  setProblemPhoto(name);
                }}
                onSelectVideo={(_uri, name) => setProblemVideo(name)}
                onClearPhoto={() => {
                  setProblemPhotoUri('');
                  setProblemPhoto('');
                }}
                onClearVideo={() => setProblemVideo('')}
              />

              <Text style={styles.fieldLabel}>3. Coupon & Wallet</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Coupon code (try PEHLAKAAM or GURUJI20)"
                placeholderTextColor={colors.textMuted}
                value={couponCode}
                onChangeText={setCouponCode}
                autoCapitalize="characters"
              />
              {(user.walletCredits || 0) > 0 && (
                <TouchableOpacity
                  style={styles.walletToggle}
                  onPress={() => setUseWallet(!useWallet)}
                >
                  <Ionicons
                    name={useWallet ? 'checkbox' : 'square-outline'}
                    size={18}
                    color={colors.orange}
                  />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                    Use ₹{user.walletCredits} Referral Wallet Balance
                  </Text>
                </TouchableOpacity>
              )}

              <Text style={styles.fieldLabel}>4. Payment Option</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                {[
                  { id: 'online', label: 'Online (UPI / Card)', icon: 'card-outline' },
                  { id: 'cash', label: 'Cash After Service', icon: 'cash-outline' },
                ].map((opt) => {
                  const active = preferredPaymentMode === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[
                        styles.slotChip,
                        {
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          paddingVertical: 10,
                        },
                        active && styles.slotChipActive,
                      ]}
                      onPress={() => setPreferredPaymentMode(opt.id as 'online' | 'cash')}
                    >
                      <Ionicons
                        name={opt.icon as any}
                        size={16}
                        color={active ? '#fff' : colors.text}
                      />
                      <Text style={[styles.slotChipText, active && { color: '#fff' }]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.summaryBox}>
                <View style={styles.sumRow}>
                  <Text style={styles.sumLabel}>Service Charge</Text>
                  <Text style={styles.sumVal}>₹{preview.base}</Text>
                </View>
                <View style={styles.sumRow}>
                  <Text style={styles.sumLabel}>Visiting / Convenience Fee</Text>
                  <Text style={styles.sumVal}>
                    {preview.visit === 0 ? 'FREE (Plus)' : `₹${preview.visit}`}
                  </Text>
                </View>
                {preview.discount > 0 && (
                  <View style={styles.sumRow}>
                    <Text style={[styles.sumLabel, { color: colors.success }]}>Discount</Text>
                    <Text style={[styles.sumVal, { color: colors.success }]}>-₹{preview.discount}</Text>
                  </View>
                )}
                <View style={styles.sumRow}>
                  <Text style={styles.sumLabel}>Payment Method</Text>
                  <Text style={styles.sumVal}>
                    {preferredPaymentMode === 'online' ? 'Online (UPI / Card)' : 'Cash After Service'}
                  </Text>
                </View>
                <View style={[styles.sumRow, { marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderColor: colors.border }]}>
                  <Text style={{ fontWeight: '800', color: colors.navy }}>Payable After Work</Text>
                  <Text style={{ fontWeight: '800', fontSize: 16, color: colors.orange }}>
                    ₹{preview.total}
                  </Text>
                </View>
              </View>
            </ScrollView>

            <TouchableOpacity style={styles.confirmBtn} onPress={submitBooking}>
              <Text style={styles.confirmBtnText}>
                Confirm Booking · ₹{preview.total} ({preferredPaymentMode === 'online' ? 'Online' : 'Cash'})
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Add Address Modal */}
      <Modal visible={showAddAddr} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add Service Address</Text>
            <TouchableOpacity
              style={[styles.attachBtn, { marginTop: 10, justifyContent: 'center' }]}
              onPress={handleGetCurrentLocation}
              disabled={locatingGps}
            >
              <Ionicons name="locate" size={16} color={colors.navy} />
              <Text style={{ fontSize: 12, fontWeight: '800', color: colors.navy }}>
                {locatingGps ? 'Detecting GPS Location...' : 'Get Current Location (GPS)'}
              </Text>
            </TouchableOpacity>
            {newAddrCoords && (
              <Text style={{ fontSize: 11, color: colors.success, fontWeight: '700', marginBottom: 8 }}>
                GPS Pin Captured: {newAddrCoords.lat}, {newAddrCoords.lng} ✓
              </Text>
            )}
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              {['Home', 'Office', "Parents' Home"].map((lbl) => (
                <TouchableOpacity
                  key={lbl}
                  style={[styles.slotChip, newAddrLabel === lbl && styles.slotChipActive]}
                  onPress={() => setNewAddrLabel(lbl)}
                >
                  <Text style={[styles.slotChipText, newAddrLabel === lbl && { color: '#fff' }]}>
                    {lbl}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                style={[styles.modalInput, { flex: 1 }]}
                placeholder="House / Flat No."
                placeholderTextColor={colors.textMuted}
                value={newAddrFlat}
                onChangeText={setNewAddrFlat}
              />
              <TextInput
                style={[styles.modalInput, { flex: 1 }]}
                placeholder="Building / Society"
                placeholderTextColor={colors.textMuted}
                value={newAddrBldg}
                onChangeText={setNewAddrBldg}
              />
            </View>
            <TextInput
              style={styles.modalInput}
              placeholder="Street / Area / Landmark"
              placeholderTextColor={colors.textMuted}
              value={newAddrStreet}
              onChangeText={setNewAddrStreet}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                style={[styles.modalInput, { flex: 1 }]}
                placeholder="City"
                placeholderTextColor={colors.textMuted}
                value={newAddrCity}
                onChangeText={setNewAddrCity}
              />
              <TextInput
                style={[styles.modalInput, { flex: 1 }]}
                placeholder="State"
                placeholderTextColor={colors.textMuted}
                value={newAddrState}
                onChangeText={setNewAddrState}
              />
            </View>
            <TextInput
              style={styles.modalInput}
              placeholder="Full Address / GPS Auto-fill (optional if fields filled)"
              placeholderTextColor={colors.textMuted}
              value={newAddrFull}
              onChangeText={setNewAddrFull}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Pincode (e.g. 400053)"
              placeholderTextColor={colors.textMuted}
              value={newAddrPin}
              onChangeText={setNewAddrPin}
              keyboardType="number-pad"
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={[styles.confirmBtn, { flex: 1, backgroundColor: colors.textMuted }]}
                onPress={() => setShowAddAddr(false)}
              >
                <Text style={styles.confirmBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.confirmBtn, { flex: 1 }]} onPress={handleAddAddress}>
                <Text style={styles.confirmBtnText}>Save Pin</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Warranty / Complaint Modal */}
      <Modal visible={Boolean(complaintBooking)} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Warranty Claim ({complaintBooking?.code})</Text>
            <TextInput
              style={[styles.modalInput, { marginTop: 10 }]}
              value={cmpSubject}
              onChangeText={setCmpSubject}
              placeholder="Subject"
            />
            <TextInput
              style={[styles.modalInput, { height: 80 }]}
              multiline
              value={cmpDesc}
              onChangeText={setCmpDesc}
              placeholder="Describe the issue for free re-work guarantee..."
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={[styles.confirmBtn, { flex: 1, backgroundColor: COLORS.textMuted }]}
                onPress={() => setComplaintBooking(null)}
              >
                <Text style={styles.confirmBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.confirmBtn, { flex: 1 }]} onPress={submitComplaint}>
                <Text style={styles.confirmBtnText}>Submit Claim</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <InvoiceModal booking={invoiceBooking} onClose={() => setInvoiceBooking(null)} />
    </View>
  );
}

function createStyles(C: ThemePalette) {
  return StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scrollContent: { padding: 14, paddingBottom: 80, alignItems: 'center' },
  maxContainer: { width: '100%', maxWidth: 900 },
  addressBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  addrPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  addrPillActive: { backgroundColor: C.navy, borderColor: C.navy },
  addrPillText: { fontSize: 12, fontWeight: '700', color: C.text },
  addAddrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: C.navyLight,
  },
  addAddrText: { fontSize: 12, fontWeight: '700', color: C.navy },
  selectedAddrFull: { fontSize: 12, color: C.textMuted, marginBottom: 6, paddingLeft: 26 },
  bannerCard: {
    width: 260,
    borderRadius: 14,
    padding: 14,
  },
  bannerTag: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 6,
  },
  bannerTitle: { color: '#fff', fontSize: 15, fontWeight: '800' },
  bannerSub: { color: 'rgba(255,255,255,0.9)', fontSize: 12, marginTop: 4 },
  sectionBox: { marginVertical: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: C.navy, marginBottom: 8 },
  bookAgainCard: {
    width: 200,
    backgroundColor: C.card,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  bookAgainName: { fontSize: 13, fontWeight: '700', color: C.text },
  bookAgainMeta: { fontSize: 11, color: C.textMuted, marginTop: 3 },
  bookAgainCta: { fontSize: 11, fontWeight: '800', color: C.orange, marginTop: 6 },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  catCard: {
    width: '31%',
    minWidth: 104,
    backgroundColor: C.card,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: C.border,
  },
  catIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  catName: { fontSize: 12, fontWeight: '700', color: C.text, textAlign: 'center' },
  catDesc: { fontSize: 12, color: C.textMuted, marginBottom: 10 },
  serviceCard: {
    flexDirection: 'row',
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
    gap: 12,
  },
  srvTopRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  srvName: { fontSize: 15, fontWeight: '700', color: C.text },
  priceTypeBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  srvMeta: { fontSize: 11, color: C.textMuted, marginTop: 4 },
  includedList: { marginTop: 6 },
  includedItem: { fontSize: 11, color: C.textMuted },
  srvRight: { alignItems: 'flex-end', justifyContent: 'space-between' },
  srvPrice: { fontSize: 18, fontWeight: '800', color: C.navy },
  srvPriceNote: { fontSize: 10, color: C.textMuted },
  bookBtn: {
    backgroundColor: C.orange,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 6,
  },
  bookBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  emptyBox: { backgroundColor: C.card, padding: 24, borderRadius: 14, alignItems: 'center' },
  emptyText: { color: C.textMuted, fontWeight: '600' },
  bookingCard: {
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  bkHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  bkCode: { fontSize: 11, fontWeight: '700', color: C.textMuted },
  bkTitle: { fontSize: 15, fontWeight: '800', color: C.text, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '800' },
  otpRow: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: C.navyLight,
    padding: 10,
    borderRadius: 10,
    marginBottom: 10,
  },
  otpBox: {
    backgroundColor: C.card,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: 'center',
  },
  otpLabel: { fontSize: 9, fontWeight: '800', color: C.textMuted },
  otpVal: { fontSize: 16, fontWeight: '800', color: C.navy, letterSpacing: 2 },
  otpHintText: { fontSize: 11, color: C.navy },
  approvalCard: {
    backgroundColor: C.warningBg,
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
  },
  approvalTitle: { fontSize: 12, fontWeight: '700', color: C.warning },
  approvalDetail: { fontSize: 14, fontWeight: '800', color: C.text, marginTop: 2 },
  smallBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, alignSelf: 'flex-start' },
  smallBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderColor: C.border,
  },
  priceLabel: { fontSize: 13, fontWeight: '600', color: C.textMuted },
  priceVal: { fontSize: 15, fontWeight: '800', color: C.navy },
  payBox: {
    backgroundColor: C.bg,
    padding: 12,
    borderRadius: 10,
    marginTop: 6,
  },
  payHeading: { fontSize: 13, fontWeight: '700', color: C.text },
  payBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  payBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  rateBox: { backgroundColor: C.bg, padding: 12, borderRadius: 10, marginTop: 6 },
  chatBox: { backgroundColor: C.bg, padding: 10, borderRadius: 10, marginTop: 8 },
  chatTitle: { fontSize: 11, fontWeight: '800', color: C.textMuted, marginBottom: 4 },
  chatLine: { fontSize: 12, color: C.text, marginBottom: 2 },
  chatInput: {
    backgroundColor: C.inputBg,
    color: C.text,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 36,
    fontSize: 12,
  },
  sendChatBtn: {
    backgroundColor: C.navy,
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bkFooter: { flexDirection: 'row', gap: 14, marginTop: 10, flexWrap: 'wrap' },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  linkBtnText: { fontSize: 12, fontWeight: '700', color: C.navy },
  accountCard: {
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  plusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.navyDark,
    borderRadius: 12,
    padding: 14,
    marginTop: 8,
    gap: 10,
  },
  plusTitle: { color: '#fff', fontSize: 14, fontWeight: '800' },
  plusSub: { color: 'rgba(255,255,255,0.85)', fontSize: 11, marginTop: 2 },
  plusBtn: {
    backgroundColor: C.orange,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  plusBtnText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  cmpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderColor: C.border,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: C.card,
    borderTopWidth: 1,
    borderColor: C.border,
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 2 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: C.textMuted },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 18,
    maxHeight: '88%',
  },
  modalHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: C.navy, flex: 1 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: C.text, marginBottom: 6 },
  slotChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
  },
  slotChipActive: { backgroundColor: C.navy, borderColor: C.navy },
  slotChipText: { fontSize: 11, fontWeight: '700', color: C.text },
  modalInput: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    marginBottom: 10,
    backgroundColor: C.inputBg,
    color: C.text,
  },
  attachBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.navyLight,
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  walletToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  summaryBox: {
    backgroundColor: C.bg,
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 2 },
  sumLabel: { fontSize: 12, color: C.textMuted },
  sumVal: { fontSize: 12, fontWeight: '700', color: C.text },
  confirmBtn: {
    backgroundColor: C.orange,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  confirmBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  badgePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '800' },
  extraCard: {
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.cardAlt,
    marginBottom: 8,
  },
  });
}
