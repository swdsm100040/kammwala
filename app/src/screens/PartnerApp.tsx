import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  Platform,
  Switch,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { STATUS_COLORS, ThemePalette } from '../theme';
import { useTheme } from '../ThemeContext';
import { Lang, t } from '../i18n';
import {
  AppNotification,
  Booking,
  Category,
  Gender,
  GeoLocation,
  Partner,
  TeamMember,
  User,
} from '../types';
import { apiRequest, getSocket } from '../api';
import { detectCurrentLocation } from '../utils/location';
import { BrandHeader } from '../components/BrandHeader';
import { ChartCard } from '../components/ChartCard';
import { WhatsAppChatBox } from '../components/WhatsAppChatBox';
import { AvatarCircle, ProfileAvatarPicker } from '../components/ProfileAvatarPicker';
import { DashboardSkeleton } from '../components/SkeletonLoader';
import { InfoTooltip } from '../components/InfoTooltip';

interface Props {
  user: User;
  partner: Partner;
  lang: Lang;
  onToggleLang: () => void;
  onUpdatePartner: (p: Partner) => void;
  onLogout: () => void;
}

const SKILL_OPTIONS = [
  'Electrician',
  'Electrician & AC',
  'Plumber',
  'Painter & Waterproofing',
  'Carpenter & Modular Kitchen',
  'AC & Appliance',
  'Home Cleaning',
  'Pest Control',
  'Civil / Mason',
  'CCTV & Smart Home',
  'General Helper',
];

const RATING_OPTIONS = [5.0, 4.8, 4.5, 4.0, 3.5];
const TEAM_PAGE_SIZE = 4;

function notify(title: string, msg: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${msg}`);
  else Alert.alert(title, msg);
}

export function PartnerApp({
  user,
  partner,
  lang,
  onToggleLang,
  onUpdatePartner,
  onLogout,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const isTeam = partner.type === 'team';
  const isEmployee = partner.type === 'employee';
  const isVendor = partner.type === 'vendor';
  const [tab, setTab] = useState<'jobs' | 'team' | 'earnings' | 'alerts'>('jobs');
  const [loading, setLoading] = useState(true);
  const [hoveredKpi, setHoveredKpi] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [incoming, setIncoming] = useState<Booking[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [vendors, setVendors] = useState<Partner[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [earnings, setEarnings] = useState<any>(null);

  // Onboarding / Profile state
  const [businessName, setBusinessName] = useState(partner.businessName || '');
  const [ownerName, setOwnerName] = useState(partner.ownerName || user.name);
  const [firstName, setFirstName] = useState(partner.firstName || '');
  const [middleName, setMiddleName] = useState(partner.middleName || '');
  const [surname, setSurname] = useState(partner.surname || '');
  const [empIdInput, setEmpIdInput] = useState(partner.employeeId || user.employeeId || '');
  const [emergencyPhone, setEmergencyPhone] = useState(partner.emergencyContact || user.emergencyContact || '');
  const [specialization, setSpecialization] = useState(partner.specialization || '');
  const [teamSize, setTeamSize] = useState(String(partner.teamSize || partner.teamMembers?.length || 1));
  const [vendorType, setVendorType] = useState<'material_supplier' | 'labour_provider' | 'specialist_service'>(
    partner.vendorType || 'material_supplier'
  );
  const [aadhaarConsent, setAadhaarConsent] = useState(partner.aadhaarConsent ?? true);
  const [partnerGender, setPartnerGender] = useState<Gender>(partner.gender || user.gender || 'male');
  const [partnerPic, setPartnerPic] = useState(partner.profilePic || user.profilePic || '');
  const [partnerGeo, setPartnerGeo] = useState<GeoLocation | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [selectedCats, setSelectedCats] = useState<string[]>(partner.categories || ['cat-electrician']);
  const [pincodes, setPincodes] = useState((partner.serviceArea?.pincodes || ['400053']).join(', '));
  const [aadhaarRef, setAadhaarRef] = useState(
    partner.documents?.find((d) => d.docType.includes('Aadhaar'))?.fileRef || 'aadhaar_clear_front_back.jpg'
  );
  const [panRef, setPanRef] = useState(
    partner.documents?.find((d) => d.docType.includes('PAN'))?.fileRef || 'pan_card.jpg'
  );
  const [upiId, setUpiId] = useState(partner.bankAccount?.upi || '');
  const [accountNo, setAccountNo] = useState(partner.bankAccount?.accountNo || '');
  const [ifsc, setIfsc] = useState(partner.bankAccount?.ifsc || '');

  // Job action drafts
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [extraName, setExtraName] = useState<Record<string, string>>({});
  const [extraAmt, setExtraAmt] = useState<Record<string, string>>({});
  const [chatInputs, setChatInputs] = useState<Record<string, string>>({});

  // Site Inspection / Quote / Progress / Material Drafts
  const [inspectDrafts, setInspectDrafts] = useState<Record<string, { measurements: string; notes: string }>>({});
  const [quoteDrafts, setQuoteDrafts] = useState<
    Record<string, { labour: string; materials: string; notes: string }>
  >({});
  const [progDrafts, setProgDrafts] = useState<Record<string, { stage: string; note: string }>>({});
  const [matDrafts, setMatDrafts] = useState<Record<string, { itemName: string; qty: string; cost: string }>>({});

  // Vendor Submission Form (for Prime Contractor)
  const [vndBiz, setVndBiz] = useState('');
  const [vndOwner, setVndOwner] = useState('');
  const [vndPhone, setVndPhone] = useState('');
  const [vndType, setVndType] = useState<'material_supplier' | 'labour_provider' | 'specialist_service'>(
    'material_supplier'
  );

  // Team Modal (Add / Edit) + Dropdowns + Pagination
  const [teamModalVisible, setTeamModalVisible] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memName, setMemName] = useState('');
  const [memPhone, setMemPhone] = useState('');
  const [memAadhaar, setMemAadhaar] = useState('');
  const [memSkill, setMemSkill] = useState(SKILL_OPTIONS[0]);
  const [memRating, setMemRating] = useState<number>(4.8);
  const [memGender, setMemGender] = useState<Gender>('male');
  const [memPic, setMemPic] = useState('');
  const [showSkillDropdown, setShowSkillDropdown] = useState(false);
  const [showRatingDropdown, setShowRatingDropdown] = useState(false);
  const [teamPage, setTeamPage] = useState(1);

  async function loadPartnerData() {
    try {
      const [catRes, bkRes, earnRes, vndRes, notRes] = await Promise.all([
        apiRequest<{ categories: Category[] }>('/api/catalog?all=true'),
        apiRequest<{ bookings: Booking[]; incoming: Booking[] }>('/api/bookings'),
        apiRequest('/api/partner/earnings'),
        apiRequest<{ vendors: Partner[] }>('/api/vendors'),
        apiRequest<{ notifications: AppNotification[] }>('/api/notifications'),
      ]);
      setCategories(catRes.categories);
      setBookings(bkRes.bookings);
      setIncoming(bkRes.incoming || []);
      setEarnings(earnRes);
      setVendors(vndRes.vendors || []);
      setNotifications(notRes.notifications || []);
    } catch (e: any) {
      console.warn(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPartnerData();
    // Auto-detect Partner's (Contractor Team / Self Contractor) current GPS location
    detectCurrentLocation(partner.city || 'Mumbai').then(async (geo) => {
      setPartnerGeo(geo);
      try {
        const res = await apiRequest<{ partner: Partner | null }>('/api/auth/profile', {
          method: 'PUT',
          body: { location: geo, city: geo.city },
        });
        if (res.partner) onUpdatePartner(res.partner);
      } catch {
        // ignore background GPS sync errors
      }
    });
    const socket = getSocket();
    const refresh = () => loadPartnerData();
    socket.on('job:incoming', refresh);
    socket.on('booking:updated', refresh);
    return () => {
      socket.off('job:incoming', refresh);
      socket.off('booking:updated', refresh);
    };
  }, [partner.id, partner.onlineStatus, partner.approvalStatus]);

  async function submitOnboarding() {
    try {
      const docs = [
        { id: 'doc-aadhaar', docType: isTeam ? 'Owner Aadhaar' : 'Aadhaar', fileRef: aadhaarRef, verified: false },
        { id: 'doc-pan', docType: 'PAN', fileRef: panRef, verified: false },
        { id: 'doc-selfie', docType: 'Live Selfie', fileRef: 'selfie_verified.jpg', verified: false },
      ];
      const res = await apiRequest<{ partner: Partner }>('/api/partner/onboarding', {
        method: 'PUT',
        body: {
          businessName: businessName || ownerName,
          ownerName: ownerName || [firstName, middleName, surname].filter(Boolean).join(' '),
          firstName,
          middleName,
          surname,
          employeeId: empIdInput || undefined,
          emergencyContact: emergencyPhone || undefined,
          specialization: specialization || undefined,
          teamSize: Number(teamSize || 1),
          vendorType: isVendor ? vendorType : undefined,
          aadhaarConsent,
          gender: partnerGender,
          profilePic: partnerPic,
          city: partnerGeo?.city || partner.city,
          lat: partnerGeo?.lat,
          lng: partnerGeo?.lng,
          detectedAddress: partnerGeo?.fullAddress,
          categories: selectedCats,
          pincodes,
          documents: docs,
          bankAccount: { accountHolder: ownerName, accountNo, ifsc, upi: upiId },
        },
      });
      onUpdatePartner(res.partner);
      notify('Submitted for Approval', 'Admin will verify your ID proof & bank details within 24–48 hrs.');
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function toggleOnline(val: boolean) {
    try {
      const res = await apiRequest<{ partner: Partner }>('/api/partner/online', {
        method: 'PUT',
        body: { online: val },
      });
      onUpdatePartner(res.partner);
    } catch (e: any) {
      notify('Cannot Go Online', e.message);
    }
  }

  async function acceptJob(bookingId: string, memberId?: string) {
    try {
      await apiRequest(`/api/bookings/${bookingId}/accept`, {
        method: 'POST',
        body: { memberId },
      });
      await loadPartnerData();
    } catch (e: any) {
      notify('Accept Error', e.message);
    }
  }

  async function rejectJob(bookingId: string) {
    try {
      await apiRequest(`/api/bookings/${bookingId}/reject`, { method: 'POST' });
      await loadPartnerData();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function assignMember(bookingId: string, memberId: string) {
    try {
      await apiRequest(`/api/bookings/${bookingId}/assign-member`, {
        method: 'POST',
        body: { memberId },
      });
      await loadPartnerData();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function updateJobStatus(bookingId: string, status: string) {
    try {
      await apiRequest(`/api/bookings/${bookingId}/status`, {
        method: 'POST',
        body: {
          status,
          otp: otpInputs[bookingId] || '',
          afterWorkPhoto: 'after_work_clean.jpg',
        },
      });
      setOtpInputs((prev) => ({ ...prev, [bookingId]: '' }));
      await loadPartnerData();
    } catch (e: any) {
      notify('Verification Failed', e.message);
    }
  }

  async function addExtraPart(bookingId: string, type: 'part' | 'quote') {
    const name = (extraName[bookingId] || '').trim();
    const amount = Number(extraAmt[bookingId] || 0);
    if (!name || amount <= 0) {
      notify('Invalid Input', 'Enter item/quote description and amount.');
      return;
    }
    try {
      await apiRequest(`/api/bookings/${bookingId}/extra-parts`, {
        method: 'POST',
        body: { name, amount, type },
      });
      setExtraName((p) => ({ ...p, [bookingId]: '' }));
      setExtraAmt((p) => ({ ...p, [bookingId]: '' }));
      notify('Sent to Customer', 'Customer must approve the charge in their app.');
      await loadPartnerData();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function submitInspection(bookingId: string) {
    const d = inspectDrafts[bookingId] || { measurements: '', notes: '' };
    try {
      await apiRequest(`/api/bookings/${bookingId}/inspection`, {
        method: 'POST',
        body: {
          measurements: d.measurements || 'Verified site area',
          siteNotes: d.notes || 'Ready for quotation',
          status: 'completed',
        },
      });
      notify('Inspection Saved', 'Site measurements recorded and status updated.');
      await loadPartnerData();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function submitWorkforceQuote(bookingId: string) {
    const q = quoteDrafts[bookingId] || { labour: '', materials: '', notes: '' };
    const labour = Number(q.labour || 0);
    const materials = Number(q.materials || 0);
    if (labour <= 0 && materials <= 0) {
      notify('Invalid Quote', 'Enter labour or materials amount.');
      return;
    }
    try {
      await apiRequest(`/api/bookings/${bookingId}/quotations`, {
        method: 'POST',
        body: { labour, materials, notes: q.notes || 'Detailed quote from site inspection', submitToCustomer: true },
      });
      setQuoteDrafts((p) => ({ ...p, [bookingId]: { labour: '', materials: '', notes: '' } }));
      notify('Quotation Sent', 'Formal itemized quote sent to customer for approval.');
      await loadPartnerData();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function submitProgressUpdate(bookingId: string) {
    const pr = progDrafts[bookingId] || { stage: 'Work In Progress', note: '' };
    try {
      await apiRequest(`/api/bookings/${bookingId}/progress`, {
        method: 'POST',
        body: {
          stage: pr.stage || 'Work In Progress',
          note: pr.note || 'Progress check photo captured',
          photo: 'progress_site_photo.jpg',
        },
      });
      setProgDrafts((p) => ({ ...p, [bookingId]: { stage: '', note: '' } }));
      notify('Progress Logged', 'Progress photo and stage update shared with customer & ops.');
      await loadPartnerData();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function submitMaterialReq(bookingId: string) {
    const m = matDrafts[bookingId] || { itemName: '', qty: '1', cost: '0' };
    if (!m.itemName.trim()) {
      notify('Material Name Required', 'Enter item description.');
      return;
    }
    try {
      await apiRequest(`/api/bookings/${bookingId}/materials`, {
        method: 'POST',
        body: {
          itemName: m.itemName.trim(),
          qty: Number(m.qty || 1),
          unit: 'Units',
          estimatedCost: Number(m.cost || 0),
          vendorId: vendors[0]?.id,
        },
      });
      setMatDrafts((p) => ({ ...p, [bookingId]: { itemName: '', qty: '1', cost: '' } }));
      notify('Material Requested', 'Material request sent to KammWala Operations.');
      await loadPartnerData();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function submitVendorByPrime() {
    if (!vndBiz.trim() || vndPhone.trim().length < 10) {
      notify('Invalid Input', 'Enter Vendor Business Name and 10-digit mobile.');
      return;
    }
    try {
      await apiRequest('/api/partner/vendors', {
        method: 'POST',
        body: {
          businessName: vndBiz.trim(),
          ownerName: vndOwner.trim() || vndBiz.trim(),
          phone: vndPhone.trim(),
          vendorType: vndType,
          categories: selectedCats,
        },
      });
      setVndBiz('');
      setVndOwner('');
      setVndPhone('');
      notify('Vendor Submitted', 'Submitted for mandatory KammWala Admin approval.');
      await loadPartnerData();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function sendChat(bookingId: string) {
    const text = (chatInputs[bookingId] || '').trim();
    if (!text) return;
    try {
      await apiRequest(`/api/bookings/${bookingId}/messages`, { method: 'POST', body: { text } });
      setChatInputs((p) => ({ ...p, [bookingId]: '' }));
      await loadPartnerData();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  function openAddTeamModal() {
    setEditingMemberId(null);
    setMemName('');
    setMemPhone('');
    setMemAadhaar('');
    setMemSkill(SKILL_OPTIONS[0]);
    setMemRating(4.8);
    setMemGender('male');
    setMemPic('');
    setShowSkillDropdown(false);
    setShowRatingDropdown(false);
    setTeamModalVisible(true);
  }

  function openEditTeamModal(mem: TeamMember) {
    setEditingMemberId(mem.id);
    setMemName(mem.name);
    setMemPhone(mem.phone);
    setMemAadhaar(mem.idProof || '');
    setMemSkill(mem.skill || SKILL_OPTIONS[0]);
    setMemRating(mem.rating ?? 4.8);
    setMemGender(mem.gender || 'male');
    setMemPic(mem.profilePic || '');
    setShowSkillDropdown(false);
    setShowRatingDropdown(false);
    setTeamModalVisible(true);
  }

  async function saveTeamMember() {
    if (!memName.trim() || !memPhone.trim()) {
      notify('Required Fields', 'Please enter Worker Name and Phone number.');
      return;
    }
    try {
      if (editingMemberId) {
        const res = await apiRequest<{ teamMembers: TeamMember[] }>(
          `/api/partner/team/${editingMemberId}`,
          {
            method: 'PUT',
            body: {
              name: memName.trim(),
              phone: memPhone.trim(),
              skill: memSkill,
              idProof: memAadhaar.trim() || '0000-0000-0000',
              rating: memRating,
              gender: memGender,
              profilePic: memPic,
            },
          }
        );
        onUpdatePartner({ ...partner, teamMembers: res.teamMembers });
      } else {
        const res = await apiRequest<{ teamMembers: TeamMember[] }>('/api/partner/team', {
          method: 'POST',
          body: {
            name: memName.trim(),
            phone: memPhone.trim(),
            skill: memSkill,
            idProof: memAadhaar.trim() || '0000-0000-0000',
            rating: memRating,
            gender: memGender,
            profilePic: memPic,
          },
        });
        onUpdatePartner({ ...partner, teamMembers: res.teamMembers });
      }
      setTeamModalVisible(false);
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function removeTeamMember(memberId: string) {
    try {
      const res = await apiRequest<{ teamMembers: TeamMember[] }>(`/api/partner/team/${memberId}`, {
        method: 'DELETE',
      });
      onUpdatePartner({ ...partner, teamMembers: res.teamMembers });
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function settleCashCommission() {
    try {
      const res = await apiRequest<{ partner: Partner }>('/api/partner/settle-commission', {
        method: 'POST',
      });
      onUpdatePartner(res.partner);
      await loadPartnerData();
      notify('Commission Settled', 'Cash commission dues cleared via UPI.');
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  // Pagination calculation for Active Team
  const allMembers = partner.teamMembers || [];
  const totalTeamPages = Math.max(1, Math.ceil(allMembers.length / TEAM_PAGE_SIZE));
  const safePage = Math.min(teamPage, totalTeamPages);
  const pagedMembers = allMembers.slice(
    (safePage - 1) * TEAM_PAGE_SIZE,
    safePage * TEAM_PAGE_SIZE
  );

  // ==================== ONBOARDING / PENDING / REJECTED GATE ====================
  if (partner.approvalStatus !== 'approved') {
    const isRejected = partner.approvalStatus === 'rejected';
    const isPending = partner.approvalStatus === 'pending';

    return (
      <View style={styles.root}>
        <BrandHeader user={user} lang={lang} onToggleLang={onToggleLang} onLogout={onLogout} />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.maxContainer}>
            <View
              style={[
                styles.statusBanner,
                {
                  backgroundColor: isRejected
                    ? colors.dangerBg
                    : isPending
                    ? colors.warningBg
                    : colors.navyLight,
                },
              ]}
            >
              <Ionicons
                name={isRejected ? 'alert-circle' : isPending ? 'time' : 'document-text'}
                size={24}
                color={isRejected ? colors.danger : isPending ? colors.warning : colors.navy}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.statusBannerTitle}>
                  {isRejected
                    ? 'Application Rejected — Fix & Re-upload'
                    : isPending
                    ? 'Approval Pending (24–48 hrs)'
                    : 'Complete Partner Verification'}
                </Text>
                <Text style={styles.statusBannerSub}>
                  {isRejected
                    ? `Reason: ${partner.rejectionReason}`
                    : isPending
                    ? 'Our Admin team is verifying your ID proof & bank details. You can update documents below or ask Admin to approve.'
                    : 'No partner gets jobs until Admin verifies ID proof & bank/UPI.'}
                </Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                {isTeam
                  ? 'Prime Contractor KYC & Agency'
                  : isEmployee
                  ? 'KammWala Employee / Technician KYC'
                  : isVendor
                  ? 'Vendor Registration & Capabilities'
                  : 'Local Contractor KYC & Skills'}
              </Text>

              <ProfileAvatarPicker
                profilePic={partnerPic}
                gender={partnerGender}
                onChangePic={setPartnerPic}
                onChangeGender={setPartnerGender}
              />
              {partnerGeo && (
                <Text style={{ fontSize: 11, color: colors.success, fontWeight: '700', marginBottom: 8 }}>
                  📍 Auto-Detected GPS: {partnerGeo.city} ({partnerGeo.pincode}) · {partnerGeo.lat}, {partnerGeo.lng}
                </Text>
              )}

              {isTeam && (
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TextInput style={[styles.input, { flex: 1 }]} placeholder="First Name" value={firstName} onChangeText={setFirstName} />
                  <TextInput style={[styles.input, { flex: 1 }]} placeholder="Middle" value={middleName} onChangeText={setMiddleName} />
                  <TextInput style={[styles.input, { flex: 1 }]} placeholder="Surname" value={surname} onChangeText={setSurname} />
                </View>
              )}

              {isEmployee && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput style={[styles.input, { flex: 1 }]} placeholder="Employee ID (e.g. KW-EMP-01)" value={empIdInput} onChangeText={setEmpIdInput} />
                  <TextInput style={[styles.input, { flex: 1 }]} placeholder="Emergency Contact Phone" value={emergencyPhone} onChangeText={setEmergencyPhone} keyboardType="phone-pad" />
                </View>
              )}

              {isVendor && (
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                  {[
                    { id: 'material_supplier', label: 'Material Supplier' },
                    { id: 'labour_provider', label: 'Labour Provider' },
                    { id: 'specialist_service', label: 'Specialist' },
                  ].map((vt) => (
                    <TouchableOpacity
                      key={vt.id}
                      style={[styles.catChip, vendorType === vt.id && styles.catChipActive]}
                      onPress={() => setVendorType(vt.id as any)}
                    >
                      <Text style={[styles.catChipText, vendorType === vt.id && { color: '#fff' }]}>{vt.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {isTeam && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput style={[styles.input, { flex: 2 }]} placeholder="Specialization (e.g. Civil & Interiors)" value={specialization} onChangeText={setSpecialization} />
                  <TextInput style={[styles.input, { flex: 1 }]} placeholder="Team Size" value={teamSize} onChangeText={setTeamSize} keyboardType="number-pad" />
                </View>
              )}

              <TouchableOpacity
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}
                onPress={() => setAadhaarConsent(!aadhaarConsent)}
              >
                <Ionicons name={aadhaarConsent ? 'checkbox' : 'square-outline'} size={18} color={colors.navy} />
                <Text style={{ fontSize: 11, color: colors.textMuted, flex: 1 }}>
                  Consent: Aadhaar stored masked (`XXXX-XXXX-...`) for authorized KYC verification only.
                </Text>
              </TouchableOpacity>

              <Text style={styles.label}>Owner / Full Name</Text>
              <TextInput
                style={styles.input}
                value={ownerName}
                onChangeText={setOwnerName}
                placeholderTextColor={colors.textMuted}
              />

              <Text style={styles.label}>{isTeam ? 'Business / Agency Name' : 'Display Name'}</Text>
              <TextInput
                style={styles.input}
                value={businessName}
                onChangeText={setBusinessName}
                placeholderTextColor={colors.textMuted}
              />

              <Text style={styles.label}>Skill Categories</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                {categories.map((cat) => {
                  const selected = selectedCats.includes(cat.id);
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[styles.catChip, selected && styles.catChipActive]}
                      onPress={() =>
                        setSelectedCats((prev) =>
                          prev.includes(cat.id)
                            ? prev.filter((id) => id !== cat.id)
                            : [...prev, cat.id]
                        )
                      }
                    >
                      <Text style={[styles.catChipText, selected && { color: '#fff' }]}>
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Service Area Pincodes (comma-separated)</Text>
              <TextInput style={styles.input} value={pincodes} onChangeText={setPincodes} />

              <Text style={styles.label}>Aadhaar Document Ref (Re-upload if rejected)</Text>
              <TextInput style={styles.input} value={aadhaarRef} onChangeText={setAadhaarRef} />

              <Text style={styles.label}>PAN Document Ref</Text>
              <TextInput style={styles.input} value={panRef} onChangeText={setPanRef} />

              <Text style={styles.label}>UPI ID & Bank Account (Weekly Payouts)</Text>
              <TextInput style={styles.input} placeholder="UPI ID" value={upiId} onChangeText={setUpiId} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Account No"
                  value={accountNo}
                  onChangeText={setAccountNo}
                />
                <TextInput
                  style={[styles.input, { width: 130 }]}
                  placeholder="IFSC"
                  value={ifsc}
                  onChangeText={setIfsc}
                />
              </View>

              <TouchableOpacity style={styles.primaryBtn} onPress={submitOnboarding}>
                <Text style={styles.primaryBtnText}>
                  {isRejected ? 'Re-submit Fixed Documents' : 'Submit for Admin Approval'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ==================== APPROVED PARTNER DASHBOARD ====================
  return (
    <View style={styles.root}>
      <BrandHeader user={user} lang={lang} onToggleLang={onToggleLang} onLogout={onLogout} />

      {/* Duty Status Bar */}
      <View style={styles.dutyBar}>
        <TouchableOpacity
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 220 }}
          onPress={() => setShowProfileModal(true)}
        >
          <AvatarCircle profilePic={partner.profilePic} gender={partner.gender} size={42} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <Text style={styles.partnerName}>{partner.businessName}</Text>
              {partner.policeVerified && (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="shield-checkmark" size={12} color={colors.success} />
                  <Text style={styles.verifiedText}>Police Verified</Text>
                </View>
              )}
            </View>
            <Text style={styles.partnerMeta}>
              ★ {partner.rating} ({partner.totalRatings} jobs) ·{' '}
              {isTeam
                ? `Prime Contractor (${allMembers.length} Team)`
                : isEmployee
                ? `Employee ID: ${partner.employeeId || 'KW-EMP'}`
                : isVendor
                ? `Vendor (${partner.vendorType || 'Supplier'})`
                : 'Local Contractor'}{' '}
              · 📍 {partnerGeo?.city || partner.city} (Edit Profile)
            </Text>
          </View>
        </TouchableOpacity>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text
            style={{
              fontSize: 12,
              fontWeight: '800',
              color: partner.onlineStatus ? colors.success : colors.textMuted,
            }}
          >
            {partner.onlineStatus ? t(lang, 'onlineDuty') : t(lang, 'offlineDuty')}
          </Text>
          <Switch
            value={partner.onlineStatus}
            onValueChange={toggleOnline}
            trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
            thumbColor={partner.onlineStatus ? colors.success : '#64748B'}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.maxContainer}>
          {loading && bookings.length === 0 && incoming.length === 0 ? (
            <DashboardSkeleton />
          ) : tab === 'jobs' && (
            <>
              {incoming.length > 0 && (
                <View style={{ marginBottom: 14 }}>
                  <Text style={[styles.sectionTitle, { color: colors.orange }]}>
                    🔔 {t(lang, 'incomingJobs')} ({incoming.length})
                  </Text>
                  {incoming.map((job) => (
                    <View key={job.id} style={styles.incomingCard}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.jobTitle}>{job.serviceName}</Text>
                        <Text style={styles.earningBadge}>Est. ₹{job.partnerEarning}</Text>
                      </View>
                      <Text style={styles.jobMeta}>
                        {job.code} · {job.slotLabel} · {job.address?.fullAddress}
                      </Text>
                      {Boolean(job.problemNotes) && (
                        <Text style={styles.problemNote}>Note: {job.problemNotes}</Text>
                      )}

                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                        <TouchableOpacity
                          style={[styles.actionBtn, { backgroundColor: colors.success, flex: 1 }]}
                          onPress={() => acceptJob(job.id)}
                        >
                          <Text style={styles.actionBtnText}>{t(lang, 'accept')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actionBtn, { backgroundColor: colors.danger }]}
                          onPress={() => rejectJob(job.id)}
                        >
                          <Text style={styles.actionBtnText}>{t(lang, 'reject')}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              <Text style={styles.sectionTitle}>{t(lang, 'activeJobs')}</Text>
              {bookings.length === 0 && (
                <View style={styles.card}>
                  <Text style={{ color: colors.textMuted }}>
                    No assigned jobs yet. Keep Online Duty ON to receive nearby job alerts!
                  </Text>
                </View>
              )}

              {bookings.map((bk) => {
                const badge = STATUS_COLORS[bk.status] || { bg: '#E5E7EB', text: '#374151' };
                const active = !['Completed', 'Paid', 'Rated', 'Cancelled'].includes(bk.status);

                return (
                  <View key={bk.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.jobCode}>
                          {bk.code} · {bk.slotLabel}
                        </Text>
                        <Text style={styles.jobTitle}>{bk.serviceName}</Text>
                      </View>
                      <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.statusText, { color: badge.text }]}>{bk.status}</Text>
                      </View>
                    </View>

                    <Text style={styles.jobMeta}>
                      Customer: {bk.customerName} · {bk.address?.fullAddress}
                    </Text>

                    {isTeam && active && (
                      <View style={styles.assignBox}>
                        <Text style={styles.assignLabel}>
                          {bk.assignedMemberName
                            ? `Assigned to: ${bk.assignedMemberName}`
                            : 'Assign a Team Member to this job:'}
                        </Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                            {allMembers.map((mem) => {
                              const picked = bk.assignedMemberId === mem.id;
                              return (
                                <TouchableOpacity
                                  key={mem.id}
                                  style={[styles.memChip, picked && styles.memChipActive]}
                                  onPress={() => assignMember(bk.id, mem.id)}
                                >
                                  <Text style={[styles.memChipText, picked && { color: '#fff' }]}>
                                    {mem.name} ({mem.skill.split(' ')[0]})
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </ScrollView>
                      </View>
                    )}

                    {['Accepted', 'Assigned'].includes(bk.status) && (
                      <TouchableOpacity
                        style={[styles.primaryBtn, { backgroundColor: colors.navy, marginTop: 10 }]}
                        onPress={() => updateJobStatus(bk.id, 'On the way')}
                      >
                        <Text style={styles.primaryBtnText}>Start Travel (Mark On the Way)</Text>
                      </TouchableOpacity>
                    )}

                    {bk.status === 'On the way' && (
                      <View style={styles.otpActionRow}>
                        <TextInput
                          style={[styles.input, { flex: 1, marginBottom: 0 }]}
                          placeholder="Ask Customer for 4-digit Start OTP"
                          placeholderTextColor={colors.textMuted}
                          keyboardType="number-pad"
                          maxLength={4}
                          value={otpInputs[bk.id] || ''}
                          onChangeText={(txt) => setOtpInputs((p) => ({ ...p, [bk.id]: txt }))}
                        />
                        <TouchableOpacity
                          style={[styles.actionBtn, { backgroundColor: colors.orange }]}
                          onPress={() => updateJobStatus(bk.id, 'Started')}
                        >
                          <Text style={styles.actionBtnText}>Verify Start OTP</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {bk.status === 'Started' && (
                      <View style={{ marginTop: 10, gap: 10 }}>
                        <View style={styles.extraBox}>
                          <Text style={styles.assignLabel}>
                            Add Extra Parts / Inspection Quote (Customer Approves in App)
                          </Text>
                          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                            <TextInput
                              style={[styles.input, { flex: 2, marginBottom: 0 }]}
                              placeholder="Part / Quote item"
                              placeholderTextColor={colors.textMuted}
                              value={extraName[bk.id] || ''}
                              onChangeText={(txt) => setExtraName((p) => ({ ...p, [bk.id]: txt }))}
                            />
                            <TextInput
                              style={[styles.input, { flex: 1, marginBottom: 0 }]}
                              placeholder="₹ Amt"
                              placeholderTextColor={colors.textMuted}
                              keyboardType="number-pad"
                              value={extraAmt[bk.id] || ''}
                              onChangeText={(txt) => setExtraAmt((p) => ({ ...p, [bk.id]: txt }))}
                            />
                          </View>
                          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                            <TouchableOpacity
                              style={[styles.actionBtn, { backgroundColor: colors.navy, flex: 1 }]}
                              onPress={() => addExtraPart(bk.id, 'part')}
                            >
                              <Text style={styles.actionBtnText}>+ Send Extra Part</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.actionBtn, { backgroundColor: colors.info, flex: 1 }]}
                              onPress={() => addExtraPart(bk.id, 'quote')}
                            >
                              <Text style={styles.actionBtnText}>+ Send Job Quote</Text>
                            </TouchableOpacity>
                          </View>
                        </View>

                        <View style={styles.otpActionRow}>
                          <TextInput
                            style={[styles.input, { flex: 1, marginBottom: 0 }]}
                            placeholder="Ask Customer for 4-digit End OTP"
                            placeholderTextColor={colors.textMuted}
                            keyboardType="number-pad"
                            maxLength={4}
                            value={otpInputs[bk.id] || ''}
                            onChangeText={(txt) => setOtpInputs((p) => ({ ...p, [bk.id]: txt }))}
                          />
                          <TouchableOpacity
                            style={[styles.actionBtn, { backgroundColor: colors.success }]}
                            onPress={() => updateJobStatus(bk.id, 'Completed')}
                          >
                            <Text style={styles.actionBtnText}>Complete Job</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}

                    {(bk.extraParts || []).length > 0 && (
                      <View style={{ marginTop: 8 }}>
                        {bk.extraParts.map((ep) => (
                          <Text key={ep.id} style={{ fontSize: 12, color: colors.textMuted }}>
                            • {ep.name}: ₹{ep.amount} ({ep.status.toUpperCase()})
                          </Text>
                        ))}
                      </View>
                    )}

                    {active && (
                      <View style={{ marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border }}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: colors.navy, marginBottom: 6 }}>
                          Site Execution: Inspection · Formal Quote · Progress · Materials
                        </Text>

                        {/* Progress Evidence Update (W22-W23) */}
                        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }}>
                          <TextInput
                            style={[styles.input, { flex: 1, marginBottom: 0 }]}
                            placeholder="Stage (e.g. Putty coat)"
                            placeholderTextColor={colors.textMuted}
                            value={progDrafts[bk.id]?.stage || ''}
                            onChangeText={(txt) =>
                              setProgDrafts((p) => ({ ...p, [bk.id]: { stage: txt, note: p[bk.id]?.note || '' } }))
                            }
                          />
                          <TextInput
                            style={[styles.input, { flex: 1, marginBottom: 0 }]}
                            placeholder="Progress note..."
                            placeholderTextColor={colors.textMuted}
                            value={progDrafts[bk.id]?.note || ''}
                            onChangeText={(txt) =>
                              setProgDrafts((p) => ({ ...p, [bk.id]: { stage: p[bk.id]?.stage || '', note: txt } }))
                            }
                          />
                          <TouchableOpacity
                            style={[styles.actionBtn, { backgroundColor: colors.navy }]}
                            onPress={() => submitProgressUpdate(bk.id)}
                          >
                            <Text style={styles.actionBtnText}>+ Progress</Text>
                          </TouchableOpacity>
                        </View>

                        {/* Material Request (W24) */}
                        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }}>
                          <TextInput
                            style={[styles.input, { flex: 2, marginBottom: 0 }]}
                            placeholder="Material request (e.g. 20L Paint)"
                            placeholderTextColor={colors.textMuted}
                            value={matDrafts[bk.id]?.itemName || ''}
                            onChangeText={(txt) =>
                              setMatDrafts((p) => ({ ...p, [bk.id]: { ...(p[bk.id] || { qty: '1', cost: '' }), itemName: txt } }))
                            }
                          />
                          <TextInput
                            style={[styles.input, { flex: 1, marginBottom: 0 }]}
                            placeholder="₹ Est."
                            keyboardType="number-pad"
                            placeholderTextColor={colors.textMuted}
                            value={matDrafts[bk.id]?.cost || ''}
                            onChangeText={(txt) =>
                              setMatDrafts((p) => ({ ...p, [bk.id]: { ...(p[bk.id] || { itemName: '', qty: '1' }), cost: txt } }))
                            }
                          />
                          <TouchableOpacity
                            style={[styles.actionBtn, { backgroundColor: colors.orange }]}
                            onPress={() => submitMaterialReq(bk.id)}
                          >
                            <Text style={styles.actionBtnText}>+ Material</Text>
                          </TouchableOpacity>
                        </View>

                        {/* Site Inspection & Formal Quote Builder for Large/Inspection Jobs */}
                        {(bk.pricingType === 'quote' || bk.workSize === 'large' || bk.workSize === 'medium') && (
                          <View style={{ marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderColor: colors.border }}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, marginBottom: 4 }}>
                              Inspection Measurements & Formal Quotation Builder
                            </Text>
                            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }}>
                              <TextInput
                                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                                placeholder="Measurements (sq ft / points)"
                                placeholderTextColor={colors.textMuted}
                                value={inspectDrafts[bk.id]?.measurements || ''}
                                onChangeText={(txt) =>
                                  setInspectDrafts((p) => ({ ...p, [bk.id]: { measurements: txt, notes: p[bk.id]?.notes || '' } }))
                                }
                              />
                              <TouchableOpacity
                                style={[styles.actionBtn, { backgroundColor: colors.info }]}
                                onPress={() => submitInspection(bk.id)}
                              >
                                <Text style={styles.actionBtnText}>Save Inspect</Text>
                              </TouchableOpacity>
                            </View>
                            <View style={{ flexDirection: 'row', gap: 6 }}>
                              <TextInput
                                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                                placeholder="Labour ₹"
                                keyboardType="number-pad"
                                placeholderTextColor={colors.textMuted}
                                value={quoteDrafts[bk.id]?.labour || ''}
                                onChangeText={(txt) =>
                                  setQuoteDrafts((p) => ({ ...p, [bk.id]: { ...(p[bk.id] || { materials: '', notes: '' }), labour: txt } }))
                                }
                              />
                              <TextInput
                                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                                placeholder="Materials ₹"
                                keyboardType="number-pad"
                                placeholderTextColor={colors.textMuted}
                                value={quoteDrafts[bk.id]?.materials || ''}
                                onChangeText={(txt) =>
                                  setQuoteDrafts((p) => ({ ...p, [bk.id]: { ...(p[bk.id] || { labour: '', notes: '' }), materials: txt } }))
                                }
                              />
                              <TouchableOpacity
                                style={[styles.actionBtn, { backgroundColor: colors.success }]}
                                onPress={() => submitWorkforceQuote(bk.id)}
                              >
                                <Text style={styles.actionBtnText}>Send Quote</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        )}
                      </View>
                    )}

                    {active && (
                      <WhatsAppChatBox
                        peerName={bk.customerName}
                        myRole="partner"
                        messages={bk.messages || []}
                        inputValue={chatInputs[bk.id] || ''}
                        onChangeText={(txt) => setChatInputs((p) => ({ ...p, [bk.id]: txt }))}
                        onSend={() => sendChat(bk.id)}
                      />
                    )}

                    <View style={styles.earningFooter}>
                      <Text style={{ fontSize: 12, color: colors.textMuted }}>
                        Bill: ₹{bk.totalAmount} · Commission: ₹{bk.commissionAmount}
                      </Text>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: colors.success }}>
                        Your Earning: ₹{bk.partnerEarning}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </>
          )}

          {tab === 'team' && (
            <View style={{ gap: 12 }}>
              {isTeam ? (
                <View style={styles.card}>
                  {/* Top Bar with Add Team Member Button */}
                  <View style={styles.teamHeaderBar}>
                    <View>
                      <Text style={[styles.sectionTitle, { marginBottom: 2 }]}>
                        Active Team ({allMembers.length})
                      </Text>
                      <Text style={{ fontSize: 12, color: colors.textMuted }}>
                        Manage verified workers, Aadhaar ID, skills & ratings
                      </Text>
                    </View>
                    <TouchableOpacity style={styles.addTopBtn} onPress={openAddTeamModal}>
                      <Ionicons name="person-add" size={16} color="#fff" />
                      <Text style={styles.addTopBtnText}>Add Team Member</Text>
                    </TouchableOpacity>
                  </View>

                  {allMembers.length === 0 && (
                    <Text style={{ color: colors.textMuted, paddingVertical: 16 }}>
                      No team members yet. Click &ldquo;Add Team Member&rdquo; above to add one.
                    </Text>
                  )}

                  {pagedMembers.map((mem) => (
                    <View key={mem.id} style={styles.teamRow}>
                      <AvatarCircle profilePic={mem.profilePic} gender={mem.gender} size={42} />
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <Text style={{ fontWeight: '800', fontSize: 15, color: colors.text }}>
                            {mem.name}
                          </Text>
                          <View style={[styles.skillPill, { backgroundColor: colors.navyLight }]}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.navy }}>
                              {mem.skill}
                            </Text>
                          </View>
                          <View style={[styles.skillPill, { backgroundColor: colors.warningBg }]}>
                            <Text style={{ fontSize: 11, fontWeight: '800', color: colors.warning }}>
                              ★ {(mem.rating ?? 4.8).toFixed(1)}
                            </Text>
                          </View>
                          <View style={[styles.skillPill, { backgroundColor: colors.cardAlt }]}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted }}>
                              {(mem.gender || 'male').toUpperCase()}
                            </Text>
                          </View>
                        </View>
                        <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 3 }}>
                          Phone: {mem.phone} · Aadhaar: {mem.idProof}
                        </Text>
                        {Boolean(mem.adminNote) && (
                          <Text style={{ fontSize: 11, color: colors.info, marginTop: 2 }}>
                            Admin Review: {mem.adminNote}
                          </Text>
                        )}
                      </View>

                      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                        <TouchableOpacity
                          style={[styles.iconActionBtn, { backgroundColor: colors.navyLight }]}
                          onPress={() => openEditTeamModal(mem)}
                        >
                          <Ionicons name="create-outline" size={16} color={colors.navy} />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.navy }}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.iconActionBtn, { backgroundColor: colors.dangerBg }]}
                          onPress={() => removeTeamMember(mem.id)}
                        >
                          <Ionicons name="trash-outline" size={16} color={colors.danger} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}

                  {/* Pagination Controls */}
                  {allMembers.length > 0 && (
                    <View style={styles.paginationBar}>
                      <Text style={{ fontSize: 12, color: colors.textMuted }}>
                        Showing {(safePage - 1) * TEAM_PAGE_SIZE + 1}–
                        {Math.min(safePage * TEAM_PAGE_SIZE, allMembers.length)} of {allMembers.length}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                        <TouchableOpacity
                          disabled={safePage <= 1}
                          style={[styles.pageBtn, safePage <= 1 && { opacity: 0.4 }]}
                          onPress={() => setTeamPage((p) => Math.max(1, p - 1))}
                        >
                          <Text style={styles.pageBtnText}>Prev</Text>
                        </TouchableOpacity>
                        {Array.from({ length: totalTeamPages }, (_, i) => i + 1).map((pg) => (
                          <TouchableOpacity
                            key={pg}
                            style={[
                              styles.pageBtn,
                              pg === safePage && { backgroundColor: colors.orange, borderColor: colors.orange },
                            ]}
                            onPress={() => setTeamPage(pg)}
                          >
                            <Text
                              style={[
                                styles.pageBtnText,
                                pg === safePage && { color: '#fff' },
                              ]}
                            >
                              {pg}
                            </Text>
                          </TouchableOpacity>
                        ))}
                        <TouchableOpacity
                          disabled={safePage >= totalTeamPages}
                          style={[styles.pageBtn, safePage >= totalTeamPages && { opacity: 0.4 }]}
                          onPress={() => setTeamPage((p) => Math.min(totalTeamPages, p + 1))}
                        >
                          <Text style={styles.pageBtnText}>Next</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Partner Training & Genuine Kit Store</Text>
                  <Text style={{ fontSize: 13, color: colors.textMuted, marginBottom: 10 }}>
                    Complete safety modules to boost your ranking and buy genuine parts at wholesale partner rates.
                  </Text>
                  {[
                    '1. Start/End OTP & Customer Etiquette (4 min video)',
                    '2. Electrical Safety & MCB Load Testing Guide',
                    '3. Genuine Parts Pack: Havells Capacitors, Tap Cartridges (5-10% margin)',
                  ].map((item, idx) => (
                    <View key={idx} style={styles.teamRow}>
                      <Ionicons name="play-circle" size={20} color={colors.orange} />
                      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, flex: 1 }}>
                        {item}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
              {isTeam && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Submitted & Approved Vendors ({vendors.length})</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted, marginBottom: 10 }}>
                    Prime Contractors can submit material/specialist vendors. Mandatory KammWala Admin approval required before active procurement.
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      placeholder="Vendor Business Name"
                      placeholderTextColor={colors.textMuted}
                      value={vndBiz}
                      onChangeText={setVndBiz}
                    />
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      placeholder="Owner Name"
                      placeholderTextColor={colors.textMuted}
                      value={vndOwner}
                      onChangeText={setVndOwner}
                    />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      placeholder="Vendor 10-digit Phone"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="phone-pad"
                      maxLength={10}
                      value={vndPhone}
                      onChangeText={setVndPhone}
                    />
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: colors.orange, justifyContent: 'center' }]}
                      onPress={submitVendorByPrime}
                    >
                      <Text style={styles.actionBtnText}>+ Submit Vendor</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                    {[
                      { id: 'material_supplier', label: 'Material Supplier' },
                      { id: 'labour_provider', label: 'Labour Provider' },
                      { id: 'specialist_service', label: 'Specialist' },
                    ].map((vt) => (
                      <TouchableOpacity
                        key={vt.id}
                        style={[styles.catChip, vndType === vt.id && styles.catChipActive]}
                        onPress={() => setVndType(vt.id as any)}
                      >
                        <Text style={[styles.catChipText, vndType === vt.id && { color: '#fff' }]}>{vt.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {vendors.map((v) => (
                    <View key={v.id} style={styles.teamRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: '800', color: colors.text }}>{v.businessName}</Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>
                          {v.vendorType} · +91 {v.phone} · Stage: {v.verificationStage || v.approvalStatus}
                        </Text>
                      </View>
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '800',
                          color: v.approvalStatus === 'approved' ? colors.success : colors.warning,
                        }}
                      >
                        {v.approvalStatus.toUpperCase()}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {tab === 'alerts' && (
            <View style={{ gap: 10 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>
                  Workforce Notifications ({notifications.filter((n) => !n.read).length} unread)
                </Text>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: colors.navy }]}
                  onPress={async () => {
                    await apiRequest('/api/notifications/read-all', { method: 'POST' });
                    setNotifications((p) => p.map((n) => ({ ...n, read: true })));
                  }}
                >
                  <Text style={styles.actionBtnText}>Mark All Read</Text>
                </TouchableOpacity>
              </View>
              {notifications.map((n) => (
                <View key={n.id} style={[styles.card, { borderLeftWidth: 4, borderLeftColor: n.read ? colors.border : colors.orange }]}>
                  <Text style={{ fontWeight: '800', color: colors.navy }}>{n.title}</Text>
                  <Text style={{ fontSize: 12, color: colors.text, marginTop: 2 }}>{n.message}</Text>
                </View>
              ))}
            </View>
          )}

          {tab === 'earnings' && earnings && (
            <View style={{ gap: 12 }}>
              <View style={[styles.kpiGrid, hoveredKpi !== null && { zIndex: 999, elevation: 24 }]}>
                <View style={[styles.kpiBox, hoveredKpi === 'net' && { zIndex: 60 }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.kpiLabel}>Net Earnings</Text>
                    <InfoTooltip
                      title="Net Earnings"
                      detail={`Total take-home payout after ${earnings.summary.commissionRatePercent}% platform commission (Gross ₹${earnings.summary.totalGross || 0}).`}
                      onVisibilityChange={(open) => setHoveredKpi(open ? 'net' : null)}
                    />
                  </View>
                  <Text style={[styles.kpiVal, { color: colors.success }]}>
                    ₹{earnings.summary.totalNet}
                  </Text>
                </View>
                <View style={[styles.kpiBox, hoveredKpi === 'paid' && { zIndex: 60 }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.kpiLabel}>Jobs Paid</Text>
                    <InfoTooltip
                      title="Jobs Paid"
                      detail="Number of completed bookings where Online or Cash settlement is recorded."
                      onVisibilityChange={(open) => setHoveredKpi(open ? 'paid' : null)}
                    />
                  </View>
                  <Text style={styles.kpiVal}>{earnings.summary.jobsCompleted}</Text>
                </View>
                <View style={[styles.kpiBox, hoveredKpi === 'comm' && { zIndex: 60 }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.kpiLabel}>
                      Commission ({earnings.summary.commissionRatePercent}%)
                    </Text>
                    <InfoTooltip
                      title="Platform Commission"
                      detail={`KammWala platform service fee at ${earnings.summary.commissionRatePercent}% (Cash Owed: ₹${earnings.summary.cashCommissionOwed || 0}).`}
                      onVisibilityChange={(open) => setHoveredKpi(open ? 'comm' : null)}
                    />
                  </View>
                  <Text style={[styles.kpiVal, { color: colors.navy }]}>
                    ₹{earnings.summary.totalCommission}
                  </Text>
                </View>
              </View>

              {/* Chart.js Analytics for Self Partner & Contractor (Team) */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                <View style={{ flex: 1, minWidth: 280 }}>
                  <ChartCard
                    title="Earnings & Commission Split (Chart.js)"
                    type="bar"
                    labels={['Total Gross', 'Net Earning', 'Commission', 'Cash Owed']}
                    datasets={[
                      {
                        label: 'Amount (₹)',
                        data: [
                          earnings.summary.totalGross || 0,
                          earnings.summary.totalNet || 0,
                          earnings.summary.totalCommission || 0,
                          earnings.summary.cashCommissionOwed || 0,
                        ],
                        backgroundColor: ['#0B3B82', '#16A34A', '#F96302', '#F59E0B'],
                      },
                    ]}
                  />
                </View>

                <View style={{ flex: 1, minWidth: 280 }}>
                  {isTeam && (earnings.teamReport || []).length > 0 ? (
                    <ChartCard
                      title="Team Workers Performance (Chart.js)"
                      type="doughnut"
                      labels={earnings.teamReport.map((tr: any) => tr.name)}
                      datasets={[
                        {
                          label: 'Earnings / Jobs',
                          data: earnings.teamReport.map((tr: any) => Math.max(1, tr.earnings || tr.jobsCompleted)),
                          backgroundColor: ['#F96302', '#0B3B82', '#16A34A', '#0EA5E9', '#8B5CF6', '#EC4899'],
                        },
                      ]}
                    />
                  ) : (
                    <ChartCard
                      title="Recent Jobs Earning Trend (Chart.js)"
                      type="line"
                      labels={
                        (earnings.recentJobEarnings || []).length > 0
                          ? earnings.recentJobEarnings.map((j: any) => j.code)
                          : ['No Jobs Yet']
                      }
                      datasets={[
                        {
                          label: 'Net Earning (₹)',
                          data:
                            (earnings.recentJobEarnings || []).length > 0
                              ? earnings.recentJobEarnings.map((j: any) => j.earning)
                              : [0],
                          backgroundColor: '#16A34A',
                          borderColor: '#16A34A',
                        },
                        {
                          label: 'Commission (₹)',
                          data:
                            (earnings.recentJobEarnings || []).length > 0
                              ? earnings.recentJobEarnings.map((j: any) => j.commission)
                              : [0],
                          backgroundColor: '#F96302',
                          borderColor: '#F96302',
                        },
                      ]}
                    />
                  )}
                </View>
              </View>

              {earnings.summary.cashCommissionOwed > 0 && (
                <View style={[styles.card, { backgroundColor: colors.warningBg }]}>
                  <Text style={{ fontWeight: '800', color: colors.warning }}>
                    Cash Job Commission Due: ₹{earnings.summary.cashCommissionOwed}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.text, marginVertical: 4 }}>
                    Collected cash from customers. Deducted from next payout or settle instantly via UPI:
                  </Text>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: colors.navy, alignSelf: 'flex-start' }]}
                    onPress={settleCashCommission}
                  >
                    <Text style={styles.actionBtnText}>
                      Pay ₹{earnings.summary.cashCommissionOwed} via UPI
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {isTeam && (earnings.teamReport || []).length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Team Earnings Report</Text>
                  {earnings.teamReport.map((tr: any) => (
                    <View key={tr.memberId} style={styles.teamRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: '700', color: colors.text }}>{tr.name}</Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>{tr.skill}</Text>
                      </View>
                      <Text style={{ fontWeight: '800', color: colors.navy }}>
                        {tr.jobsCompleted} jobs · ₹{tr.earnings}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Weekly Bank Payout History</Text>
                {earnings.payouts.length === 0 ? (
                  <Text style={{ color: colors.textMuted }}>Weekly payouts run every Monday.</Text>
                ) : (
                  earnings.payouts.map((po: any) => (
                    <View key={po.id} style={styles.teamRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: '700', color: colors.text }}>{po.period}</Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>UTR: {po.utr}</Text>
                      </View>
                      <Text style={{ fontWeight: '800', color: colors.success }}>
                        ₹{po.amount} ({po.status.toUpperCase()})
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Tabs */}
      <View style={styles.tabBar}>
        {[
          { id: 'jobs', icon: 'briefcase', label: `Jobs (${incoming.length + bookings.length})` },
          { id: 'team', icon: isTeam ? 'people' : 'school', label: isTeam ? 'Team & Vendors' : 'Training' },
          { id: 'alerts', icon: 'notifications', label: `Alerts (${notifications.filter((n) => !n.read).length})` },
          { id: 'earnings', icon: 'wallet', label: t(lang, 'earnings') },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <TouchableOpacity key={item.id} style={styles.tabItem} onPress={() => setTab(item.id as any)}>
              <Ionicons
                name={(active ? item.icon : `${item.icon}-outline`) as any}
                size={20}
                color={active ? colors.orange : colors.textMuted}
              />
              <Text style={[styles.tabLabel, active && { color: colors.orange, fontWeight: '800' }]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Add / Edit Team Member Popup Modal */}
      <Modal
        visible={teamModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTeamModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>
                {editingMemberId ? 'Edit Team Member' : 'Add Team Member'}
              </Text>
              <TouchableOpacity onPress={() => setTeamModalVisible(false)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 480 }}>
              <ProfileAvatarPicker
                profilePic={memPic}
                gender={memGender}
                onChangePic={setMemPic}
                onChangeGender={setMemGender}
              />

              <Text style={styles.label}>Worker Full Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Suresh Meena"
                placeholderTextColor={colors.textMuted}
                value={memName}
                onChangeText={setMemName}
              />

              <Text style={styles.label}>Mobile Number</Text>
              <TextInput
                style={styles.input}
                placeholder="10-digit phone"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                maxLength={10}
                value={memPhone}
                onChangeText={setMemPhone}
              />

              <Text style={styles.label}>Aadhaar Card Number</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 4821-9012-8841"
                placeholderTextColor={colors.textMuted}
                value={memAadhaar}
                onChangeText={setMemAadhaar}
              />

              {/* Skill Dropdown */}
              <Text style={styles.label}>Skill (Dropdown)</Text>
              <TouchableOpacity
                style={styles.dropdownTrigger}
                onPress={() => {
                  setShowSkillDropdown(!showSkillDropdown);
                  setShowRatingDropdown(false);
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{memSkill}</Text>
                <Ionicons name={showSkillDropdown ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
              </TouchableOpacity>
              {showSkillDropdown && (
                <View style={styles.dropdownMenu}>
                  {SKILL_OPTIONS.map((sk) => (
                    <TouchableOpacity
                      key={sk}
                      style={[
                        styles.dropdownItem,
                        memSkill === sk && { backgroundColor: colors.navyLight },
                      ]}
                      onPress={() => {
                        setMemSkill(sk);
                        setShowSkillDropdown(false);
                      }}
                    >
                      <Text style={{ fontSize: 13, color: colors.text, fontWeight: memSkill === sk ? '800' : '500' }}>
                        {sk}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Rating Dropdown */}
              <Text style={[styles.label, { marginTop: 6 }]}>Worker Rating (Dropdown)</Text>
              <TouchableOpacity
                style={styles.dropdownTrigger}
                onPress={() => {
                  setShowRatingDropdown(!showRatingDropdown);
                  setShowSkillDropdown(false);
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                  ★ {memRating.toFixed(1)}
                </Text>
                <Ionicons name={showRatingDropdown ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
              </TouchableOpacity>
              {showRatingDropdown && (
                <View style={styles.dropdownMenu}>
                  {RATING_OPTIONS.map((rt) => (
                    <TouchableOpacity
                      key={rt}
                      style={[
                        styles.dropdownItem,
                        memRating === rt && { backgroundColor: colors.warningBg },
                      ]}
                      onPress={() => {
                        setMemRating(rt);
                        setShowRatingDropdown(false);
                      }}
                    >
                      <Text style={{ fontSize: 13, color: colors.text, fontWeight: '700' }}>
                        ★ {rt.toFixed(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.textMuted }]}
                onPress={() => setTeamModalVisible(false)}
              >
                <Text style={styles.primaryBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, { flex: 1 }]} onPress={saveTeamMember}>
                <Text style={styles.primaryBtnText}>
                  {editingMemberId ? 'Save Changes' : 'Add Worker'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Partner Profile, Gender, Avatar & Auto GPS Modal */}
      <Modal
        visible={showProfileModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowProfileModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Partner Profile & GPS</Text>
              <TouchableOpacity onPress={() => setShowProfileModal(false)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ProfileAvatarPicker
              profilePic={partnerPic}
              gender={partnerGender}
              onChangePic={setPartnerPic}
              onChangeGender={setPartnerGender}
            />
            <Text style={styles.label}>Owner Name</Text>
            <TextInput style={styles.input} value={ownerName} onChangeText={setOwnerName} />
            <Text style={{ fontSize: 12, color: colors.success, fontWeight: '700', marginBottom: 10 }}>
              📍 Current GPS: {partnerGeo?.fullAddress || partner.detectedAddress || partner.city} ({partner.lat}, {partner.lng})
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.navy }]}
                onPress={async () => {
                  const geo = await detectCurrentLocation(partner.city || 'Mumbai');
                  setPartnerGeo(geo);
                  const res = await apiRequest<{ partner: Partner }>('/api/auth/profile', {
                    method: 'PUT',
                    body: {
                      name: ownerName,
                      gender: partnerGender,
                      profilePic: partnerPic,
                      location: geo,
                      city: geo.city,
                    },
                  });
                  if (res.partner) onUpdatePartner(res.partner);
                  setShowProfileModal(false);
                  notify('Profile Saved', 'Photo, gender & GPS location saved to MongoDB.');
                }}
              >
                <Text style={styles.primaryBtnText}>Save & Refresh GPS</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function createStyles(C: ThemePalette) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    scrollContent: { padding: 14, paddingBottom: 80, alignItems: 'center' },
    maxContainer: { width: '100%', maxWidth: 920 },
    dutyBar: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: C.card,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderColor: C.border,
      gap: 10,
    },
    partnerName: { fontSize: 15, fontWeight: '800', color: C.navy },
    partnerMeta: { fontSize: 11, color: C.textMuted, marginTop: 2 },
    verifiedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: C.successBg,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 10,
    },
    verifiedText: { fontSize: 10, fontWeight: '800', color: C.success },
    statusBanner: {
      flexDirection: 'row',
      gap: 12,
      padding: 14,
      borderRadius: 14,
      marginBottom: 12,
      alignItems: 'center',
    },
    statusBannerTitle: { fontSize: 15, fontWeight: '800', color: C.text },
    statusBannerSub: { fontSize: 12, color: C.text, marginTop: 2 },
    card: {
      backgroundColor: C.card,
      borderRadius: 14,
      padding: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: C.border,
    },
    sectionTitle: { fontSize: 16, fontWeight: '800', color: C.navy, marginBottom: 8 },
    label: { fontSize: 12, fontWeight: '700', color: C.text, marginBottom: 4 },
    input: {
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      height: 42,
      backgroundColor: C.inputBg,
      color: C.text,
      fontSize: 13,
      marginBottom: 10,
    },
    catChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 16,
      backgroundColor: C.bg,
      borderWidth: 1,
      borderColor: C.border,
    },
    catChipActive: { backgroundColor: C.navy, borderColor: C.navy },
    catChipText: { fontSize: 11, fontWeight: '700', color: C.text },
    primaryBtn: {
      backgroundColor: C.orange,
      paddingVertical: 12,
      borderRadius: 10,
      alignItems: 'center',
    },
    primaryBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
    incomingCard: {
      backgroundColor: C.orangeLight,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1.5,
      borderColor: C.orange,
      marginBottom: 10,
    },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
    jobCode: { fontSize: 11, fontWeight: '700', color: C.textMuted },
    jobTitle: { fontSize: 15, fontWeight: '800', color: C.text },
    earningBadge: {
      backgroundColor: C.successBg,
      color: C.success,
      fontWeight: '800',
      fontSize: 12,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    jobMeta: { fontSize: 12, color: C.textMuted, marginTop: 4 },
    problemNote: {
      fontSize: 12,
      color: C.navy,
      backgroundColor: C.card,
      padding: 8,
      borderRadius: 8,
      marginTop: 6,
    },
    actionBtn: {
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    statusText: { fontSize: 11, fontWeight: '800' },
    assignBox: {
      backgroundColor: C.navyLight,
      padding: 10,
      borderRadius: 10,
      marginTop: 8,
    },
    assignLabel: { fontSize: 12, fontWeight: '700', color: C.navy },
    memChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 14,
      backgroundColor: C.card,
      borderWidth: 1,
      borderColor: C.navy,
    },
    memChipActive: { backgroundColor: C.navy },
    memChipText: { fontSize: 11, fontWeight: '700', color: C.navy },
    otpActionRow: { flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'center' },
    extraBox: {
      backgroundColor: C.bg,
      padding: 10,
      borderRadius: 10,
    },
    chatBox: { backgroundColor: C.bg, padding: 10, borderRadius: 10, marginTop: 10 },
    earningFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 10,
      paddingTop: 8,
      borderTopWidth: 1,
      borderColor: C.border,
    },
    teamHeaderBar: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 10,
      marginBottom: 10,
    },
    addTopBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: C.orange,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 10,
    },
    addTopBtnText: { color: '#fff', fontWeight: '800', fontSize: 12 },
    teamRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 11,
      borderTopWidth: 1,
      borderColor: C.border,
    },
    skillPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
    iconActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 7,
      borderRadius: 8,
    },
    paginationBar: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 10,
      paddingTop: 12,
      marginTop: 4,
      borderTopWidth: 1,
      borderColor: C.border,
    },
    pageBtn: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.cardAlt,
    },
    pageBtnText: { fontSize: 12, fontWeight: '700', color: C.text },
    kpiGrid: { flexDirection: 'row', gap: 10 },
    kpiBox: {
      flex: 1,
      backgroundColor: C.card,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: C.border,
    },
    kpiLabel: { fontSize: 11, fontWeight: '700', color: C.textMuted },
    kpiVal: { fontSize: 20, fontWeight: '800', color: C.text, marginTop: 4 },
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
      backgroundColor: 'rgba(15,23,42,0.6)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 16,
    },
    modalCard: {
      width: '100%',
      maxWidth: 460,
      backgroundColor: C.card,
      borderRadius: 16,
      padding: 18,
      borderWidth: 1,
      borderColor: C.border,
    },
    dropdownTrigger: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      height: 42,
      backgroundColor: C.inputBg,
      marginBottom: 8,
    },
    dropdownMenu: {
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 10,
      backgroundColor: C.cardAlt,
      marginBottom: 10,
      overflow: 'hidden',
    },
    dropdownItem: {
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderBottomWidth: 1,
      borderColor: C.border,
    },
  });
}
