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
  Modal,
  Switch,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { STATUS_COLORS, ThemePalette } from '../theme';
import { useTheme } from '../ThemeContext';
import { Lang } from '../i18n';
import {
  AdminStaffRole,
  AuditLogRecord,
  Banner,
  Booking,
  Category,
  Complaint,
  Coupon,
  ExpenseRecord,
  Partner,
  ServiceItem,
  SiteConfig,
  TeamMember,
  User,
} from '../types';
import { apiRequest, getSocket } from '../api';
import { BrandHeader } from '../components/BrandHeader';
import { ChartCard } from '../components/ChartCard';
import { ImageUploadField } from '../components/ImageUploadField';
import { DashboardSkeleton } from '../components/SkeletonLoader';
import { InfoTooltip } from '../components/InfoTooltip';

interface Props {
  user: User;
  lang: Lang;
  onToggleLang: () => void;
  onLogout: () => void;
}

function notify(title: string, msg: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${msg}`);
  else Alert.alert(title, msg);
}

const STAFF_ROLE_TABS: Record<
  AdminStaffRole,
  { label: string; tabs: ('overview' | 'partners' | 'jobs' | 'pricing' | 'cms' | 'ops' | 'audit')[] }
> = {
  super_admin: { label: 'Super Admin', tabs: ['overview', 'partners', 'jobs', 'pricing', 'cms', 'ops', 'audit'] },
  operations_manager: { label: 'Operations Manager', tabs: ['overview', 'jobs', 'partners', 'audit'] },
  booking_executive: { label: 'Booking Executive', tabs: ['overview', 'jobs'] },
  contractor_manager: { label: 'Contractor Manager', tabs: ['overview', 'partners', 'pricing'] },
  site_supervisor: { label: 'Site Supervisor', tabs: ['overview', 'jobs', 'audit'] },
  accounts_manager: { label: 'Accounts Manager', tabs: ['overview', 'ops', 'audit'] },
  customer_support: { label: 'Customer Support', tabs: ['overview', 'ops', 'jobs'] },
};

export function AdminApp({ user, lang, onToggleLang, onLogout }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const isWide = width >= 820;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [expandedRoles, setExpandedRoles] = useState<Record<string, boolean>>({
    [user.adminStaffRole || 'super_admin']: true,
  });

  const [staffRole, setStaffRole] = useState<AdminStaffRole>(user.adminStaffRole || 'super_admin');
  const [tab, setTab] = useState<'overview' | 'partners' | 'jobs' | 'pricing' | 'ops' | 'cms' | 'audit'>('overview');
  const [loading, setLoading] = useState(true);
  const [hoveredKpiIdx, setHoveredKpiIdx] = useState<number | null>(null);
  const [overview, setOverview] = useState<any>(null);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [customers, setCustomers] = useState<User[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [expDesc, setExpDesc] = useState('');
  const [expAmt, setExpAmt] = useState('');
  const [expCat, setExpCat] = useState('material');
  const [adminQuoteDrafts, setAdminQuoteDrafts] = useState<
    Record<string, { labour: string; materials: string; notes: string }>
  >({});
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [contactInquiries, setContactInquiries] = useState<any[]>([]);
  const [siteConfig, setSiteConfig] = useState<Partial<SiteConfig>>({});
  const [banners, setBanners] = useState<Banner[]>([]);

  // New Banner form
  const [banTitle, setBanTitle] = useState('');
  const [banSub, setBanSub] = useState('');
  const [banTag, setBanTag] = useState('OFFER');
  const [banColor, setBanColor] = useState('#F96302');
  const [banImage, setBanImage] = useState('');
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);

  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});
  const [cityFilter, setCityFilter] = useState('Mumbai');
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponVal, setNewCouponVal] = useState('50');

  // Add Contractor Modal
  const [showAddPartner, setShowAddPartner] = useState(false);
  const [newPrtType, setNewPrtType] = useState<'team' | 'self'>('team');
  const [newPrtBiz, setNewPrtBiz] = useState('');
  const [newPrtOwner, setNewPrtOwner] = useState('');
  const [newPrtPhone, setNewPrtPhone] = useState('');
  const [newPrtCity, setNewPrtCity] = useState('Mumbai');
  const [newPrtAadhaar, setNewPrtAadhaar] = useState('');
  const [newPrtUpi, setNewPrtUpi] = useState('');
  const [newPrtAutoApprove, setNewPrtAutoApprove] = useState(true);

  // Worker review draft notes
  const [workerNoteDrafts, setWorkerNoteDrafts] = useState<Record<string, string>>({});

  // Add Live Job Modal
  const [showAddJob, setShowAddJob] = useState(false);
  const [jobCustName, setJobCustName] = useState('');
  const [jobCustPhone, setJobCustPhone] = useState('9876543210');
  const [jobAddr, setJobAddr] = useState('Flat B-402, Lokhandwala Complex, Andheri West, Mumbai');
  const [jobPin, setJobPin] = useState('400053');
  const [jobServiceId, setJobServiceId] = useState('');
  const [jobPartnerId, setJobPartnerId] = useState('');
  const [jobNotes, setJobNotes] = useState('');

  // Add / Edit Service (typed category like Electrician, Plumber, etc.)
  const [showAddService, setShowAddService] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [srvCatTyped, setSrvCatTyped] = useState('Electrician');
  const [srvName, setSrvName] = useState('');
  const [srvDesc, setSrvDesc] = useState('');
  const [srvImage, setSrvImage] = useState('');
  const [srvPrice, setSrvPrice] = useState('199');
  const [srvDuration, setSrvDuration] = useState('45');
  const [srvType, setSrvType] = useState<'fixed' | 'quote'>('fixed');
  const [srvWarranty, setSrvWarranty] = useState('15');

  async function loadAll() {
    try {
      const [ov, prt, cust, bk, cat, cmp, cnt, cms] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest<{ partners: Partner[] }>('/api/admin/partners'),
        apiRequest<{ customers: User[] }>('/api/admin/customers'),
        apiRequest<{ bookings: Booking[] }>('/api/bookings'),
        apiRequest<{ categories: Category[]; services: ServiceItem[]; coupons: Coupon[] }>(
          `/api/catalog?all=true&city=${encodeURIComponent(cityFilter)}`
        ),
        apiRequest<{ complaints: Complaint[] }>('/api/complaints'),
        apiRequest<{ contacts: any[] }>('/api/admin/contacts'),
        apiRequest<{ siteConfig: SiteConfig; banners: Banner[] }>('/api/site-config'),
      ]);
      setOverview(ov);
      setPartners(prt.partners);
      setCustomers(cust.customers);
      setBookings(bk.bookings);
      setExpenses((ov as any)?.expenses || []);
      setAuditLogs((ov as any)?.auditLogs || []);
      setCategories(cat.categories);
      setServices(cat.services);
      setCoupons(cat.coupons);
      setComplaints(cmp.complaints);
      setContactInquiries(cnt.contacts || []);
      setSiteConfig(cms.siteConfig || {});
      setBanners(cms.banners || []);
      if (!jobServiceId && cat.services.length > 0) {
        setJobServiceId(cat.services[0].id);
      }
    } catch (e: any) {
      console.warn(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    const socket = getSocket();
    socket.on('booking:updated', loadAll);
    socket.on('sos:alert', loadAll);
    return () => {
      socket.off('booking:updated', loadAll);
      socket.off('sos:alert', loadAll);
    };
  }, [cityFilter]);

  async function verifyPartner(partnerId: string, approvalStatus: 'approved' | 'rejected') {
    try {
      await apiRequest(`/api/admin/partners/${partnerId}/verify`, {
        method: 'POST',
        body: {
          approvalStatus,
          rejectionReason: rejectReasons[partnerId] || 'Blurry ID proof uploaded',
        },
      });
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function togglePolice(partner: Partner) {
    try {
      await apiRequest(`/api/admin/partners/${partner.id}/verify`, {
        method: 'POST',
        body: { policeVerified: !partner.policeVerified },
      });
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function createPartner() {
    if (!newPrtOwner.trim() || !newPrtPhone.trim()) {
      notify('Required', 'Owner name and 10-digit phone are required.');
      return;
    }
    try {
      await apiRequest('/api/admin/partners', {
        method: 'POST',
        body: {
          type: newPrtType,
          businessName: newPrtBiz.trim() || `${newPrtOwner.trim()} Services`,
          ownerName: newPrtOwner.trim(),
          phone: newPrtPhone.trim(),
          city: newPrtCity.trim() || 'Mumbai',
          aadhaar: newPrtAadhaar.trim() || 'aadhaar_admin_added.jpg',
          upi: newPrtUpi.trim(),
          autoApprove: newPrtAutoApprove,
          policeVerified: newPrtAutoApprove,
        },
      });
      setShowAddPartner(false);
      setNewPrtBiz('');
      setNewPrtOwner('');
      setNewPrtPhone('');
      setNewPrtAadhaar('');
      setNewPrtUpi('');
      await loadAll();
      notify('Partner Added', 'Contractor / Partner created successfully.');
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function reviewTeamWorker(partnerId: string, mem: TeamMember, updates: Partial<TeamMember>) {
    try {
      await apiRequest(`/api/admin/partners/${partnerId}/team/${mem.id}/review`, {
        method: 'POST',
        body: updates,
      });
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function createLiveJob() {
    try {
      await apiRequest('/api/admin/bookings', {
        method: 'POST',
        body: {
          customerName: jobCustName.trim() || 'Walk-in Customer',
          customerPhone: jobCustPhone.trim() || '9876543210',
          fullAddress: jobAddr.trim() || 'Mumbai City',
          pincode: jobPin.trim() || '400053',
          serviceId: jobServiceId || services[0]?.id,
          partnerId: jobPartnerId || undefined,
          problemNotes: jobNotes.trim() || 'Live job added by Admin',
        },
      });
      setShowAddJob(false);
      setJobCustName('');
      setJobNotes('');
      await loadAll();
      notify('Live Job Created', 'New job added to Live Jobs queue.');
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function createService() {
    if (!srvName.trim()) {
      notify('Required', 'Service name is required.');
      return;
    }
    try {
      if (editingServiceId) {
        await apiRequest(`/api/admin/services/${editingServiceId}`, {
          method: 'PUT',
          body: {
            name: srvName.trim(),
            description: srvDesc.trim(),
            image: srvImage.trim(),
            price: Number(srvPrice || 199),
            durationMin: Number(srvDuration || 45),
            pricingType: srvType,
            warrantyDays: Number(srvWarranty || 15),
          },
        });
      } else {
        if (!srvCatTyped.trim()) {
          notify('Required', 'Type a category (e.g. Electrician, Plumber).');
          return;
        }
        await apiRequest('/api/admin/services', {
          method: 'POST',
          body: {
            categoryName: srvCatTyped.trim(),
            name: srvName.trim(),
            description: srvDesc.trim(),
            image: srvImage.trim(),
            price: Number(srvPrice || 199),
            durationMin: Number(srvDuration || 45),
            pricingType: srvType,
            warrantyDays: Number(srvWarranty || 15),
            city: cityFilter,
          },
        });
      }
      setShowAddService(false);
      setEditingServiceId(null);
      setSrvName('');
      setSrvDesc('');
      setSrvImage('');
      await loadAll();
      notify('Saved', 'Service saved to MongoDB.');
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function saveSiteCms() {
    try {
      const res = await apiRequest<{ siteConfig: SiteConfig }>('/api/admin/site-config', {
        method: 'PUT',
        body: siteConfig,
      });
      setSiteConfig(res.siteConfig);
      notify('Site CMS Saved', 'Landing page texts, images & legal policies updated in MongoDB!');
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function saveBanner() {
    if (!banTitle.trim()) return;
    const payload = {
      title: banTitle.trim(),
      subtitle: banSub.trim(),
      tag: banTag.trim() || 'OFFER',
      bgColor: banColor.trim() || '#F96302',
      imageUrl: banImage.trim(),
    };
    try {
      if (editingBannerId) {
        const res = await apiRequest<{ banners: Banner[] }>(
          `/api/admin/banners/${editingBannerId}`,
          { method: 'PUT', body: payload }
        );
        setBanners(res.banners);
        setEditingBannerId(null);
        notify('Updated', 'Banner updated cleanly.');
      } else {
        const res = await apiRequest<{ banners: Banner[] }>('/api/admin/banners', {
          method: 'POST',
          body: payload,
        });
        setBanners(res.banners);
        notify('Added', 'New banner published.');
      }
      setBanTitle('');
      setBanSub('');
      setBanTag('OFFER');
      setBanColor('#F96302');
      setBanImage('');
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function manualAssign(bookingId: string, partnerId: string) {
    try {
      await apiRequest(`/api/admin/bookings/${bookingId}/manual-assign`, {
        method: 'POST',
        body: { partnerId },
      });
      await loadAll();
      notify('Assigned', 'Booking manually assigned to partner.');
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function toggleCategory(cat: Category) {
    try {
      await apiRequest(`/api/admin/categories/${cat.id}`, {
        method: 'PUT',
        body: { active: !cat.active },
      });
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function saveCityPrice(srv: ServiceItem) {
    const val = Number(priceEdits[srv.id]);
    if (!val || val <= 0) return;
    try {
      await apiRequest(`/api/admin/services/${srv.id}`, {
        method: 'PUT',
        body: { city: cityFilter, cityPrice: val },
      });
      notify('Price Updated', `${srv.name} in ${cityFilter} updated to ₹${val}`);
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function runPayouts() {
    try {
      const res = await apiRequest<{ payouts: any[] }>('/api/admin/payouts/run', { method: 'POST' });
      notify('Weekly Payouts Settled', `Processed ${res.payouts.length} partner bank payouts.`);
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function resolveComplaint(id: string) {
    try {
      await apiRequest(`/api/admin/complaints/${id}/resolve`, {
        method: 'POST',
        body: { resolutionNote: 'Re-work scheduled / refund approved by Admin', refundAmount: 0 },
      });
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function switchStaffRole(
    nextRole: AdminStaffRole,
    desiredTab?: 'overview' | 'partners' | 'jobs' | 'pricing' | 'cms' | 'ops' | 'audit'
  ) {
    try {
      await apiRequest('/api/admin/switch-staff-role', {
        method: 'POST',
        body: { staffRole: nextRole },
      });
      setStaffRole(nextRole);
      const allowed = STAFF_ROLE_TABS[nextRole].tabs;
      if (desiredTab && allowed.includes(desiredTab)) {
        setTab(desiredTab);
      } else if (!allowed.includes(tab)) {
        setTab(allowed[0]);
      }
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function setPartnerStage(
    partnerId: string,
    verificationStage: 'verified' | 'rejected' | 'expired' | 'resubmission_required'
  ) {
    try {
      await apiRequest(`/api/admin/partners/${partnerId}/verify`, {
        method: 'POST',
        body: {
          verificationStage,
          approvalStatus: verificationStage === 'verified' ? 'approved' : 'rejected',
          rejectionReason: rejectReasons[partnerId] || `Marked as ${verificationStage}`,
        },
      });
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function transitionLifecycle(bookingId: string, stage: string, note?: string) {
    try {
      await apiRequest(`/api/bookings/${bookingId}/lifecycle`, {
        method: 'POST',
        body: { stage, note },
      });
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function scheduleSiteInspection(bookingId: string) {
    try {
      await apiRequest(`/api/bookings/${bookingId}/inspection`, {
        method: 'POST',
        body: { scheduledDate: 'Today, 4:00 PM', status: 'scheduled' },
      });
      notify('Inspection Scheduled', 'Customer & Site Supervisor notified.');
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function sendAdminQuote(bookingId: string) {
    const q = adminQuoteDrafts[bookingId] || { labour: '', materials: '', notes: '' };
    const labour = Number(q.labour || 0);
    const materials = Number(q.materials || 0);
    if (labour <= 0 && materials <= 0) {
      notify('Quote Amount Required', 'Enter labour or materials amount.');
      return;
    }
    try {
      await apiRequest(`/api/bookings/${bookingId}/quotations`, {
        method: 'POST',
        body: { labour, materials, notes: q.notes || 'Admin formal quotation', submitToCustomer: true },
      });
      setAdminQuoteDrafts((p) => ({ ...p, [bookingId]: { labour: '', materials: '', notes: '' } }));
      notify('Quotation Sent', 'Formal quotation sent to customer for approval.');
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function approveMaterial(bookingId: string, matId: string, status: 'approved' | 'delivered' | 'rejected') {
    try {
      await apiRequest(`/api/bookings/${bookingId}/materials/${matId}/status`, {
        method: 'POST',
        body: { status },
      });
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function recordQualityCheck(bookingId: string, passed: boolean) {
    try {
      await apiRequest(`/api/bookings/${bookingId}/quality-check`, {
        method: 'POST',
        body: { passed, notes: passed ? 'Verified by Site Supervisor QA' : 'Minor touchup requested by QA' },
      });
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function addExpense() {
    const amount = Number(expAmt || 0);
    if (amount <= 0 || !expDesc.trim()) return;
    try {
      await apiRequest('/api/admin/expenses', {
        method: 'POST',
        body: { amount, description: expDesc.trim(), category: expCat },
      });
      setExpAmt('');
      setExpDesc('');
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  async function createCoupon() {
    if (!newCouponCode.trim()) return;
    try {
      await apiRequest('/api/admin/coupons', {
        method: 'POST',
        body: { code: newCouponCode, discountType: 'flat', value: Number(newCouponVal || 50) },
      });
      setNewCouponCode('');
      await loadAll();
    } catch (e: any) {
      notify('Error', e.message);
    }
  }

  const approvedPartners = partners.filter((p) => p.approvalStatus === 'approved');
  const allTeamWorkers = partners.flatMap((p) =>
    (p.teamMembers || []).map((m) => ({ partner: p, member: m }))
  );

  const navItems: {
    id: 'overview' | 'partners' | 'jobs' | 'pricing' | 'cms' | 'ops' | 'audit';
    label: string;
    icon: any;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Reports & SOS', icon: 'stats-chart-outline' },
    { id: 'partners', label: 'Workforce & Vendors', icon: 'people-outline', count: partners.length },
    { id: 'jobs', label: 'Live Jobs & Quotes', icon: 'briefcase-outline', count: bookings.length },
    { id: 'pricing', label: 'Services & Prices', icon: 'pricetags-outline' },
    { id: 'cms', label: 'CMS, Cities & Settings', icon: 'globe-outline' },
    { id: 'ops', label: 'Payouts, Expenses & Claims', icon: 'wallet-outline' },
    { id: 'audit', label: 'Audit Logs', icon: 'shield-checkmark-outline', count: auditLogs.length },
  ];

  const allowedNavItems = navItems.filter((item) =>
    STAFF_ROLE_TABS[staffRole].tabs.includes(item.id)
  );
  const activeNavItem = allowedNavItems.find((i) => i.id === tab) || allowedNavItems[0];

  function renderSidebarContent(isDrawer = false) {
    const collapsed = !isDrawer && sidebarCollapsed;
    return (
      <View style={[styles.sidebarInner, isDrawer && { width: 284 }, collapsed && { padding: 8, alignItems: 'center' }]}>
        <View style={[styles.sidebarHeader, collapsed && { justifyContent: 'center', padding: 8 }]}>
          <View style={styles.sidebarBrandBadge}>
            <Ionicons name="shield-checkmark" size={16} color="#fff" />
          </View>
          {!collapsed && (
            <View style={{ flex: 1 }}>
              <Text style={styles.sidebarBrandTitle}>KammWala Ops</Text>
              <Text style={styles.sidebarRoleSub}>{STAFF_ROLE_TABS[staffRole].label}</Text>
            </View>
          )}
          {!isDrawer ? (
            <TouchableOpacity
              onPress={() => setSidebarCollapsed((c) => !c)}
              style={styles.collapseToggleBtn}
            >
              <Ionicons
                name={collapsed ? 'chevron-forward' : 'chevron-back'}
                size={15}
                color={colors.navy}
              />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={() => setDrawerOpen(false)} style={{ padding: 4 }}>
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {collapsed ? (
          <ScrollView style={{ flex: 1, width: '100%' }} showsVerticalScrollIndicator={false}>
            <View style={{ gap: 6, alignItems: 'center' }}>
              {allowedNavItems.map((item) => {
                const active = tab === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.sideIconOnlyBtn,
                      active && { backgroundColor: colors.navy },
                    ]}
                    onPress={() => setTab(item.id)}
                  >
                    <Ionicons
                      name={item.icon}
                      size={20}
                      color={active ? '#fff' : colors.textMuted}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        ) : (
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
            <View style={styles.rowBetween}>
              <Text style={styles.sidebarSectionLabel}>STAFF ROLE (RBAC) & MENU</Text>
              <TouchableOpacity
                onPress={() => {
                  const allOpen = (Object.keys(STAFF_ROLE_TABS) as AdminStaffRole[]).every(
                    (rk) => expandedRoles[rk]
                  );
                  const next: Record<string, boolean> = {};
                  (Object.keys(STAFF_ROLE_TABS) as AdminStaffRole[]).forEach((rk) => {
                    next[rk] = !allOpen;
                  });
                  setExpandedRoles(next);
                }}
              >
                <Text style={{ fontSize: 10, fontWeight: '800', color: colors.orange, marginBottom: 6 }}>
                  {(Object.keys(STAFF_ROLE_TABS) as AdminStaffRole[]).every((rk) => expandedRoles[rk])
                    ? 'Collapse'
                    : 'Expand All'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={{ gap: 6, paddingBottom: 18 }}>
              {(Object.keys(STAFF_ROLE_TABS) as AdminStaffRole[]).map((rk) => {
                const activeRole = staffRole === rk;
                const isExpanded = Boolean(expandedRoles[rk]);
                const roleNavItems = navItems.filter((item) =>
                  STAFF_ROLE_TABS[rk].tabs.includes(item.id)
                );

                return (
                  <View key={rk} style={styles.roleGroupWrap}>
                    {/* Clickable Staff Role Header */}
                    <TouchableOpacity
                      style={[
                        styles.rbacRoleHeader,
                        activeRole && {
                          backgroundColor: colors.orangeLight,
                          borderColor: colors.orange,
                        },
                      ]}
                      onPress={() => {
                        if (staffRole !== rk) {
                          switchStaffRole(rk);
                          setExpandedRoles((prev) => ({ ...prev, [rk]: true }));
                        } else {
                          setExpandedRoles((prev) => ({ ...prev, [rk]: !prev[rk] }));
                        }
                      }}
                    >
                      <Ionicons
                        name={activeRole ? 'person-circle' : 'person-circle-outline'}
                        size={17}
                        color={activeRole ? colors.orange : colors.navy}
                      />
                      <Text
                        style={[
                          styles.rbacRoleHeaderText,
                          activeRole && { color: colors.orange, fontWeight: '900' },
                        ]}
                        numberOfLines={1}
                      >
                        {STAFF_ROLE_TABS[rk].label}
                      </Text>
                      <Ionicons
                        name={isExpanded ? 'chevron-down' : 'chevron-forward'}
                        size={14}
                        color={activeRole ? colors.orange : colors.textMuted}
                      />
                    </TouchableOpacity>

                    {/* Nested Admin Menu indented to the right under the clicked Staff Role */}
                    {isExpanded && (
                      <View style={styles.nestedMenuContainer}>
                        {roleNavItems.map((item) => {
                          const isItemActive = activeRole && tab === item.id;
                          return (
                            <TouchableOpacity
                              key={`${rk}-${item.id}`}
                              style={[
                                styles.nestedMenuItem,
                                isItemActive && styles.sideMenuItemActive,
                              ]}
                              onPress={() => {
                                if (staffRole !== rk) {
                                  switchStaffRole(rk, item.id);
                                } else {
                                  setTab(item.id);
                                }
                                if (isDrawer) setDrawerOpen(false);
                              }}
                            >
                              <Ionicons
                                name={item.icon}
                                size={15}
                                color={isItemActive ? '#fff' : colors.textMuted}
                              />
                              <Text
                                style={[
                                  styles.nestedMenuText,
                                  isItemActive && { color: '#fff', fontWeight: '800' },
                                ]}
                                numberOfLines={1}
                              >
                                {item.label}
                              </Text>
                              {item.count !== undefined && (
                                <View
                                  style={[
                                    styles.sideBadge,
                                    {
                                      backgroundColor: isItemActive
                                        ? 'rgba(255,255,255,0.22)'
                                        : colors.cardAlt,
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.sideBadgeText,
                                      { color: isItemActive ? '#fff' : colors.navy },
                                    ]}
                                  >
                                    {item.count}
                                  </Text>
                                </View>
                              )}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </ScrollView>
        )}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <BrandHeader
        user={user}
        lang={lang}
        onToggleLang={onToggleLang}
        onLogout={onLogout}
        subtitle={`Admin Ops · ${STAFF_ROLE_TABS[staffRole].label} (RBAC)`}
      />

      {/* Mobile Compact Bar w/ Hamburger Drawer Toggle */}
      {!isWide && (
        <View style={styles.mobileTopMenuBar}>
          <TouchableOpacity
            style={styles.menuToggleBtn}
            onPress={() => setDrawerOpen(true)}
          >
            <Ionicons name="menu" size={20} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>Menu</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '800', color: colors.navy, fontSize: 13 }} numberOfLines={1}>
              {activeNavItem?.label}
            </Text>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>
              Role: {STAFF_ROLE_TABS[staffRole].label}
            </Text>
          </View>
        </View>
      )}

      {/* Main Responsive Shell: Left Sidebar + Right Scrollable Workspace */}
      <View style={styles.shellRow}>
        {isWide && (
          <View style={[styles.sidebarDesktop, sidebarCollapsed && { width: 68 }]}>
            {renderSidebarContent(false)}
          </View>
        )}

        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
          <View style={styles.maxContainer}>
            {/* Section Page Header inside Content Area */}
            <View style={styles.pageTitleBar}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {activeNavItem && (
                  <View style={[styles.sideBadge, { backgroundColor: colors.navyLight, padding: 8, borderRadius: 10 }]}>
                    <Ionicons name={activeNavItem.icon} size={18} color={colors.navy} />
                  </View>
                )}
                <View>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: colors.navy }}>
                    {activeNavItem?.label}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>
                    KammWala Operations · Signed in as {STAFF_ROLE_TABS[staffRole].label}
                  </Text>
                </View>
              </View>
            </View>
          {loading && !overview && <DashboardSkeleton />}
          {tab === 'overview' && overview && (
            <>
              <View style={[styles.kpiGrid, hoveredKpiIdx !== null && { zIndex: 999, elevation: 24 }]}>
                {[
                  {
                    label: 'Total Bookings',
                    val: overview.kpis.totalBookings,
                    color: colors.navy,
                    info: `Total bookings logged: ${overview.kpis.totalBookings} (Completed: ${overview.kpis.completedBookings}, Cancelled: ${overview.kpis.cancelledBookings || 0}). Includes Small Repairs & Large Quote Projects.`,
                  },
                  {
                    label: 'Completed',
                    val: overview.kpis.completedBookings,
                    color: colors.success,
                    info: `Jobs finished with End-OTP / QA Check: ${overview.kpis.completedBookings} out of ${overview.kpis.totalBookings} total bookings.`,
                  },
                  {
                    label: 'GMV Volume',
                    val: `₹${overview.kpis.totalGmv}`,
                    color: colors.orange,
                    info: `Gross Merchandise Value across all Online (UPI/Card) & Cash collected bookings (₹${overview.kpis.totalGmv}).`,
                  },
                  {
                    label: 'Platform Rev',
                    val: `₹${overview.kpis.platformRevenue}`,
                    color: colors.success,
                    info: `Net KammWala Revenue: Commission (₹${overview.chartData?.totalCommission || 0}) + Visiting Fees (₹${overview.chartData?.totalVisitingFees || 0}).`,
                  },
                  {
                    label: 'Online Partners',
                    val: overview.kpis.onlinePartners,
                    color: colors.info,
                    info: `${overview.kpis.onlinePartners} verified workforce profiles (Prime Contractors, Local Contractors & Employees) currently active for dispatch.`,
                  },
                  {
                    label: 'Pending KYC',
                    val: overview.kpis.pendingPartners,
                    color: colors.warning,
                    info: `${overview.kpis.pendingPartners} workforce or vendor application(s) awaiting Admin document verification.`,
                  },
                ].map((k, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.kpiCard,
                      hoveredKpiIdx === idx && { zIndex: 60 },
                    ]}
                  >
                    <View style={styles.kpiHeaderRow}>
                      <Text style={styles.kpiLabel}>{k.label}</Text>
                      <InfoTooltip
                        title={k.label}
                        detail={k.info}
                        onVisibilityChange={(open) => setHoveredKpiIdx(open ? idx : null)}
                      />
                    </View>
                    <Text style={[styles.kpiVal, { color: k.color }]}>{k.val}</Text>
                  </View>
                ))}
              </View>

              {/* Chart.js Analytics in Reports & SOS */}
              <View style={styles.chartRow}>
                <View style={styles.chartCol}>
                  <ChartCard
                    title="Bookings & Revenue by Category (Chart.js)"
                    type="bar"
                    labels={
                      (overview.chartData?.bookingsByCategory || []).map((x: any) => x.label).length > 0
                        ? overview.chartData.bookingsByCategory.map((x: any) => x.label)
                        : ['Electrician']
                    }
                    datasets={[
                      {
                        label: 'Revenue (₹)',
                        data:
                          (overview.chartData?.bookingsByCategory || []).map((x: any) => x.revenue).length > 0
                            ? overview.chartData.bookingsByCategory.map((x: any) => x.revenue)
                            : [0],
                        backgroundColor: colors.orange,
                      },
                      {
                        label: 'Jobs Count',
                        data:
                          (overview.chartData?.bookingsByCategory || []).map((x: any) => x.count).length > 0
                            ? overview.chartData.bookingsByCategory.map((x: any) => x.count)
                            : [0],
                        backgroundColor: colors.navy,
                      },
                    ]}
                  />
                </View>
                <View style={styles.chartCol}>
                  <ChartCard
                    title="Live Booking Status Mix (Chart.js)"
                    type="doughnut"
                    labels={
                      (overview.chartData?.bookingsByStatus || []).map((x: any) => x.label).length > 0
                        ? overview.chartData.bookingsByStatus.map((x: any) => x.label)
                        : ['Active']
                    }
                    datasets={[
                      {
                        label: 'Bookings',
                        data:
                          (overview.chartData?.bookingsByStatus || []).map((x: any) => x.count).length > 0
                            ? overview.chartData.bookingsByStatus.map((x: any) => x.count)
                            : [1],
                        backgroundColor: ['#F96302', '#0B3B82', '#16A34A', '#F59E0B', '#EC4899', '#DC2626'],
                      },
                    ]}
                  />
                </View>
              </View>

              {(overview.sosAlerts || []).length > 0 && (
                <View style={[styles.card, { borderColor: colors.danger, backgroundColor: colors.dangerBg }]}>
                  <Text style={[styles.sectionTitle, { color: colors.danger }]}>
                    🚨 Live SOS Safety Alerts ({overview.sosAlerts.length})
                  </Text>
                  {overview.sosAlerts.map((a: any) => (
                    <Text key={a.id} style={{ fontSize: 12, color: colors.text, marginBottom: 4 }}>
                      • [{a.bookingCode}] {a.triggeredByName} ({a.phone}): {a.note}
                    </Text>
                  ))}
                </View>
              )}

              <View style={styles.card}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8, zIndex: 30 }}>
                  <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Top Rated Partners</Text>
                  <InfoTooltip
                    title="Top Rated Partners"
                    detail="Highest-rated verified workforce partners sorted by customer star rating and completed job history."
                  />
                </View>
                {overview.topPartners.map((p: Partner) => (
                  <View key={p.id} style={styles.rowItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', color: colors.text }}>{p.businessName}</Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {p.type.toUpperCase()} · {p.city} · {p.onlineStatus ? 'ONLINE' : 'OFFLINE'}
                      </Text>
                    </View>
                    <Text style={{ fontWeight: '800', color: colors.orange }}>
                      ★ {p.rating} ({p.totalRatings})
                    </Text>
                  </View>
                ))}
              </View>

              <View style={styles.card}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8, zIndex: 25 }}>
                  <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Customers ({customers.length})</Text>
                  <InfoTooltip
                    title="Registered Customers"
                    detail="Active & blocked customer accounts across serviceable cities. Blocking prevents new OTP logins or bookings."
                  />
                </View>
                {customers.map((c) => (
                  <View key={c.id} style={styles.rowItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', color: colors.text }}>{c.name}</Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        +91 {c.phone} · {c.city} · {c.status.toUpperCase()}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.smallBtn,
                        { backgroundColor: c.status === 'blocked' ? colors.success : colors.danger },
                      ]}
                      onPress={async () => {
                        await apiRequest(`/api/admin/customers/${c.id}/block`, {
                          method: 'POST',
                          body: { blocked: c.status !== 'blocked' },
                        });
                        loadAll();
                      }}
                    >
                      <Text style={styles.smallBtnText}>
                        {c.status === 'blocked' ? 'Unblock' : 'Block'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </>
          )}

          {tab === 'partners' && (
            <View>
              <View style={styles.topActionBar}>
                <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>
                  Partner KYC Queue & Contractor Onboarding
                </Text>
                <TouchableOpacity
                  style={styles.topPrimaryBtn}
                  onPress={() => setShowAddPartner(true)}
                >
                  <Ionicons name="add-circle" size={16} color="#fff" />
                  <Text style={styles.topPrimaryBtnText}>Add Contractor / Partner</Text>
                </TouchableOpacity>
              </View>

              {partners.map((p) => (
                <View key={p.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: colors.navy }}>
                        {p.businessName} ({p.type === 'team' ? 'Contractor Team' : 'Self Partner'})
                      </Text>
                      <Text style={{ fontSize: 12, color: colors.textMuted }}>
                        {p.ownerName} · +91 {p.phone} · ★ {p.rating} · Pincodes: {p.serviceArea?.pincodes.join(', ')}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '800', color: colors.text }}>
                        {p.businessName} ·{' '}
                        {p.type === 'team'
                          ? 'Prime Contractor'
                          : p.type === 'employee'
                          ? `Employee (${p.employeeId || 'KW-EMP'})`
                          : p.type === 'vendor'
                          ? `Vendor (${p.vendorType || 'Supplier'})`
                          : 'Local Contractor'}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        Owner: {p.ownerName} · +91 {p.phone} · Stage: {p.verificationStage || p.approvalStatus}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.badge,
                        {
                          backgroundColor:
                            p.approvalStatus === 'approved'
                              ? colors.successBg
                              : p.approvalStatus === 'rejected'
                              ? colors.dangerBg
                              : colors.warningBg,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: colors.text }}>
                        {(p.verificationStage || p.approvalStatus).toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <View style={{ marginTop: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                      Documents & Bank:
                    </Text>
                    {(p.documents || []).map((d) => (
                      <Text key={d.id} style={{ fontSize: 11, color: colors.textMuted }}>
                        • {d.docType}: {d.fileRef} ({d.verified ? 'Verified' : 'Pending'})
                      </Text>
                    ))}
                    <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                      UPI: {p.bankAccount?.upi || 'N/A'} · Acc: {p.bankAccount?.accountNo || 'N/A'}
                    </Text>
                  </View>

                  <TextInput
                    style={[styles.input, { marginTop: 8 }]}
                    placeholder="Rejection reason (if rejecting, e.g. Blurry Aadhaar)"
                    placeholderTextColor={colors.textMuted}
                    value={rejectReasons[p.id] ?? p.rejectionReason}
                    onChangeText={(txt) => setRejectReasons((prev) => ({ ...prev, [p.id]: txt }))}
                  />

                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    <TouchableOpacity
                      style={[styles.smallBtn, { backgroundColor: colors.success }]}
                      onPress={() => setPartnerStage(p.id, 'verified')}
                    >
                      <Text style={styles.smallBtnText}>Verify & Approve</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.smallBtn, { backgroundColor: colors.warning }]}
                      onPress={() => setPartnerStage(p.id, 'resubmission_required')}
                    >
                      <Text style={styles.smallBtnText}>Resubmit Docs</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.smallBtn, { backgroundColor: colors.danger }]}
                      onPress={() => setPartnerStage(p.id, 'rejected')}
                    >
                      <Text style={styles.smallBtnText}>Reject</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.smallBtn, { backgroundColor: '#64748B' }]}
                      onPress={() => setPartnerStage(p.id, 'expired')}
                    >
                      <Text style={styles.smallBtnText}>Mark Expired</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.smallBtn,
                        { backgroundColor: p.policeVerified ? colors.navy : colors.textMuted },
                      ]}
                      onPress={() => togglePolice(p)}
                    >
                      <Text style={styles.smallBtnText}>
                        {p.policeVerified ? 'Police Verified ✓' : 'Mark Police Check'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {/* Review Every Worker Section */}
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  Review Every Team Worker ({allTeamWorkers.length})
                </Text>
                {allTeamWorkers.map(({ partner: prt, member: mem }) => (
                  <View key={mem.id} style={styles.workerReviewBox}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: '800', color: colors.text }}>
                          {mem.name} · <Text style={{ color: colors.orange }}>★ {(mem.rating ?? 4.8).toFixed(1)}</Text>
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>
                          Contractor: {prt.businessName} · Skill: {mem.skill} · Phone: {mem.phone}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>
                          Aadhaar: {mem.idProof} · Status: {mem.active ? 'ACTIVE' : 'SUSPENDED'}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={[
                          styles.smallBtn,
                          { backgroundColor: mem.active ? colors.danger : colors.success },
                        ]}
                        onPress={() => reviewTeamWorker(prt.id, mem, { active: !mem.active })}
                      >
                        <Text style={styles.smallBtnText}>
                          {mem.active ? 'Suspend' : 'Activate'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                      <TextInput
                        style={[styles.input, { flex: 1, marginBottom: 0, height: 36 }]}
                        placeholder="Admin audit / review note..."
                        placeholderTextColor={colors.textMuted}
                        value={workerNoteDrafts[mem.id] ?? mem.adminNote ?? ''}
                        onChangeText={(txt) =>
                          setWorkerNoteDrafts((p) => ({ ...p, [mem.id]: txt }))
                        }
                      />
                      <TouchableOpacity
                        style={[styles.smallBtn, { backgroundColor: colors.navy }]}
                        onPress={() =>
                          reviewTeamWorker(prt.id, mem, {
                            adminNote: workerNoteDrafts[mem.id] ?? mem.adminNote ?? 'Verified by Admin',
                          })
                        }
                      >
                        <Text style={styles.smallBtnText}>Save Review</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>

              {/* Customer Reviews on Workers */}
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  Customer Ratings & Worker Reviews ({(overview?.workerReviews || []).length})
                </Text>
                {(overview?.workerReviews || []).map((rv: any) => (
                  <View key={rv.bookingId} style={styles.rowItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', color: colors.text }}>
                        {rv.bookingCode} · {rv.workerName} ({rv.serviceName})
                      </Text>
                      <Text style={{ fontSize: 12, color: colors.textMuted }}>
                        &ldquo;{rv.review}&rdquo; — by {rv.customerName}
                      </Text>
                    </View>
                    <Text style={{ fontWeight: '800', color: colors.orange }}>★ {rv.rating}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {tab === 'jobs' && (
            <View>
              <View style={styles.topActionBar}>
                <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>
                  Live Jobs & Manual Dispatch
                </Text>
                <TouchableOpacity style={styles.topPrimaryBtn} onPress={() => setShowAddJob(true)}>
                  <Ionicons name="add-circle" size={16} color="#fff" />
                  <Text style={styles.topPrimaryBtnText}>Add Live Job</Text>
                </TouchableOpacity>
              </View>

              {bookings.map((bk) => {
                const badge = STATUS_COLORS[bk.status] || { bg: '#E5E7EB', text: '#374151' };
                return (
                  <View key={bk.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={{ fontWeight: '800', color: colors.navy, flex: 1 }}>
                        {bk.code} · {bk.serviceName}
                      </Text>
                      <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: badge.text }}>
                          {bk.status}
                        </Text>
                      </View>
                    </View>
                    <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>
                      Customer: {bk.customerName} ({bk.customerPhone}) · {bk.address?.fullAddress} · Total: ₹{bk.totalAmount}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.text, marginTop: 2 }}>
                      Partner: {bk.partnerName || 'Unassigned'}
                      {bk.assignedMemberName ? ` (Member: ${bk.assignedMemberName})` : ''} · Lifecycle:{' '}
                      <Text style={{ fontWeight: '800', color: colors.orange }}>{bk.lifecycleStage || bk.status}</Text> · Size:{' '}
                      {(bk.workSize || 'small').toUpperCase()} · OTP: {bk.startOtp}/{bk.endOtp}
                    </Text>

                    {/* Operations Lifecycle, Inspection, Quotation, Material & Quality Controls */}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                      {['Under Review', 'Inspection Scheduled', 'Quality Check', 'Closed'].map((st) => (
                        <TouchableOpacity
                          key={st}
                          style={[
                            styles.smallBtn,
                            {
                              backgroundColor: bk.lifecycleStage === st ? colors.orange : colors.cardAlt,
                              borderWidth: 1,
                              borderColor: colors.border,
                            },
                          ]}
                          onPress={() => transitionLifecycle(bk.id, st)}
                        >
                          <Text
                            style={[
                              styles.smallBtnText,
                              { color: bk.lifecycleStage === st ? '#fff' : colors.text },
                            ]}
                          >
                            {st}
                          </Text>
                        </TouchableOpacity>
                      ))}
                      <TouchableOpacity
                        style={[styles.smallBtn, { backgroundColor: colors.info }]}
                        onPress={() => scheduleSiteInspection(bk.id)}
                      >
                        <Text style={styles.smallBtnText}>+ Schedule Inspection</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.smallBtn, { backgroundColor: colors.success }]}
                        onPress={() => recordQualityCheck(bk.id, true)}
                      >
                        <Text style={styles.smallBtnText}>QA Pass ✓</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.smallBtn, { backgroundColor: colors.warning }]}
                        onPress={() => recordQualityCheck(bk.id, false)}
                      >
                        <Text style={styles.smallBtnText}>QA Rework</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Material Requests pending approval */}
                    {(bk.materialRequests || []).map((mat) => (
                      <View
                        key={mat.id}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginTop: 6,
                          padding: 6,
                          borderRadius: 8,
                          backgroundColor: colors.cardAlt,
                        }}
                      >
                        <Text style={{ fontSize: 11, color: colors.text, flex: 1 }}>
                          Material: {mat.qty} {mat.unit} {mat.itemName} (₹{mat.estimatedCost}) · {mat.status.toUpperCase()}
                        </Text>
                        {mat.status === 'pending' && (
                          <TouchableOpacity
                            style={[styles.smallBtn, { backgroundColor: colors.success }]}
                            onPress={() => approveMaterial(bk.id, mat.id, 'approved')}
                          >
                            <Text style={styles.smallBtnText}>Approve & Log Expense</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ))}

                    {/* Formal Admin Quote Composer for Quote/Large Jobs */}
                    {(bk.pricingType === 'quote' || bk.workSize === 'large' || bk.workSize === 'medium') && (
                      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                        <TextInput
                          style={[styles.input, { flex: 1, marginBottom: 0 }]}
                          placeholder="Labour ₹"
                          keyboardType="number-pad"
                          placeholderTextColor={colors.textMuted}
                          value={adminQuoteDrafts[bk.id]?.labour || ''}
                          onChangeText={(txt) =>
                            setAdminQuoteDrafts((p) => ({
                              ...p,
                              [bk.id]: { ...(p[bk.id] || { materials: '', notes: '' }), labour: txt },
                            }))
                          }
                        />
                        <TextInput
                          style={[styles.input, { flex: 1, marginBottom: 0 }]}
                          placeholder="Materials ₹"
                          keyboardType="number-pad"
                          placeholderTextColor={colors.textMuted}
                          value={adminQuoteDrafts[bk.id]?.materials || ''}
                          onChangeText={(txt) =>
                            setAdminQuoteDrafts((p) => ({
                              ...p,
                              [bk.id]: { ...(p[bk.id] || { labour: '', notes: '' }), materials: txt },
                            }))
                          }
                        />
                        <TouchableOpacity
                          style={[styles.smallBtn, { backgroundColor: colors.navy, justifyContent: 'center' }]}
                          onPress={() => sendAdminQuote(bk.id)}
                        >
                          <Text style={styles.smallBtnText}>+ Send Quote</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {(!bk.partnerId || bk.status === 'No partner found' || bk.status === 'Searching partner') && (
                      <View style={{ marginTop: 8 }}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.orange }}>
                          Manual Admin Dispatch — Assign Partner:
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                          {approvedPartners.map((ap) => (
                            <TouchableOpacity
                              key={ap.id}
                              style={[styles.smallBtn, { backgroundColor: colors.navy }]}
                              onPress={() => manualAssign(bk.id, ap.id)}
                            >
                              <Text style={styles.smallBtnText}>{ap.businessName}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {tab === 'pricing' && (
            <View>
              <View style={styles.topActionBar}>
                <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>
                  Services & City Pricing Manager
                </Text>
                <TouchableOpacity
                  style={styles.topPrimaryBtn}
                  onPress={() => {
                    setEditingServiceId(null);
                    setSrvName('');
                    setSrvDesc('');
                    setSrvImage('');
                    setSrvPrice('199');
                    setSrvDuration('45');
                    setSrvWarranty('15');
                    setSrvType('fixed');
                    setShowAddService(true);
                  }}
                >
                  <Ionicons name="add-circle" size={16} color="#fff" />
                  <Text style={styles.topPrimaryBtnText}>Add Service (Type Electrician, Plumber...)</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Categories (Phase 1 / 2 / 3 Launch Control)</Text>
                {categories.map((cat) => (
                  <View key={cat.id} style={styles.rowItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', color: colors.text }}>
                        {cat.name} (Phase {cat.phase})
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>{cat.description}</Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.smallBtn,
                        { backgroundColor: cat.active ? colors.success : colors.textMuted },
                      ]}
                      onPress={() => toggleCategory(cat)}
                    >
                      <Text style={styles.smallBtnText}>{cat.active ? 'LIVE' : 'HIDDEN'}</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>City-wise Service Price Manager</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  {['Mumbai', 'Pune', 'Delhi', 'Bengaluru'].map((c) => (
                    <TouchableOpacity
                      key={c}
                      style={[
                        styles.smallBtn,
                        { backgroundColor: cityFilter === c ? colors.orange : colors.cardAlt },
                      ]}
                      onPress={() => setCityFilter(c)}
                    >
                      <Text
                        style={[
                          styles.smallBtnText,
                          { color: cityFilter === c ? '#fff' : colors.text },
                        ]}
                      >
                        {c}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {services.map((srv) => (
                  <View key={srv.id} style={styles.rowItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', fontSize: 13, color: colors.text }}>{srv.name}</Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {cityFilter} Rate: ₹{srv.effectivePrice ?? srv.price} ({srv.pricingType})
                      </Text>
                    </View>
                    <TextInput
                      style={[styles.input, { width: 80, marginBottom: 0, height: 36 }]}
                      placeholder={`₹${srv.effectivePrice ?? srv.price}`}
                      placeholderTextColor={colors.textMuted}
                      keyboardType="number-pad"
                      value={priceEdits[srv.id] || ''}
                      onChangeText={(txt) => setPriceEdits((p) => ({ ...p, [srv.id]: txt }))}
                    />
                    <TouchableOpacity
                      style={[styles.smallBtn, { backgroundColor: colors.navy }]}
                      onPress={() => saveCityPrice(srv)}
                    >
                      <Text style={styles.smallBtnText}>Save</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.smallBtn, { backgroundColor: colors.orange }]}
                      onPress={() => {
                        setEditingServiceId(srv.id);
                        setSrvName(srv.name);
                        setSrvDesc(srv.description || '');
                        setSrvImage(srv.image || '');
                        setSrvPrice(String(srv.price));
                        setSrvDuration(String(srv.durationMin || 45));
                        setSrvWarranty(String(srv.warrantyDays || 15));
                        setSrvType(srv.pricingType);
                        setShowAddService(true);
                      }}
                    >
                      <Text style={styles.smallBtnText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={async () => {
                        await apiRequest(`/api/admin/services/${srv.id}`, { method: 'DELETE' });
                        loadAll();
                      }}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </View>
          )}

          {tab === 'cms' && (
            <View style={{ gap: 12 }}>
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.sectionTitle}>
                    Website & Landing Page CMS (All Texts, Images & Legal)
                  </Text>
                  <TouchableOpacity style={styles.topPrimaryBtn} onPress={saveSiteCms}>
                    <Ionicons name="save-outline" size={16} color="#fff" />
                    <Text style={styles.topPrimaryBtnText}>Save All CMS</Text>
                  </TouchableOpacity>
                </View>

                {[
                  { key: 'heroTagline', label: 'Hero Tagline' },
                  { key: 'heroTitle', label: 'Hero Headline' },
                  { key: 'heroSubtitle', label: 'Hero Subtitle', multi: true },
                  { key: 'heroImage', label: 'Hero Image URL (optional)' },
                  { key: 'aboutTitle', label: 'About Us Title' },
                  { key: 'aboutProblem', label: 'About — Problem Text', multi: true },
                  { key: 'aboutSolution', label: 'About — Solution Text', multi: true },
                  { key: 'aboutImage', label: 'About Image URL (optional)' },
                  { key: 'smallRepairsTitle', label: 'Small Repairs Title' },
                  { key: 'smallRepairsSubtitle', label: 'Small Repairs Subtitle', multi: true },
                  { key: 'largeProjectsTitle', label: 'Large Projects Title' },
                  { key: 'largeProjectsSubtitle', label: 'Large Projects Subtitle', multi: true },
                  { key: 'howItWorksTitle', label: 'How It Works Title' },
                  { key: 'becomeContractorTitle', label: 'Become a Contractor Title' },
                  { key: 'becomeContractorSubtitle', label: 'Become a Contractor Subtitle', multi: true },
                  { key: 'contactPhone', label: 'Contact Phone' },
                  { key: 'contactEmail', label: 'Contact Email' },
                  { key: 'contactAddress', label: 'Contact Address' },
                  { key: 'contactHours', label: 'Working Hours' },
                  { key: 'privacyPolicy', label: 'Privacy Policy Content', multi: true },
                  { key: 'termsConditions', label: 'Terms & Conditions Content', multi: true },
                ].map((field) =>
                  field.key === 'heroImage' || field.key === 'aboutImage' ? (
                    <ImageUploadField
                      key={field.key}
                      label={field.label}
                      value={(siteConfig as any)[field.key] || ''}
                      onChange={(txt) =>
                        setSiteConfig((prev) => ({ ...prev, [field.key]: txt }))
                      }
                      previewHeight={120}
                    />
                  ) : (
                    <View key={field.key} style={{ marginBottom: 6 }}>
                      <Text style={styles.fieldLabel}>{field.label}</Text>
                      <TextInput
                        style={[
                          styles.input,
                          field.multi && { height: 74, paddingTop: 8, textAlignVertical: 'top' },
                        ]}
                        multiline={Boolean(field.multi)}
                        value={(siteConfig as any)[field.key] || ''}
                        onChangeText={(txt) =>
                          setSiteConfig((prev) => ({ ...prev, [field.key]: txt }))
                        }
                        placeholderTextColor={colors.textMuted}
                      />
                    </View>
                  )
                )}

                <TouchableOpacity style={styles.topPrimaryBtn} onPress={saveSiteCms}>
                  <Text style={styles.topPrimaryBtnText}>Save Website CMS Changes</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Commercial, Multi-City & Security Config (Non-Hardcoded)</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>Default GST (%)</Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="number-pad"
                      value={String(siteConfig.defaultGstPercent ?? 18)}
                      onChangeText={(t) => setSiteConfig((p) => ({ ...p, defaultGstPercent: Number(t || 0) }))}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>Commission (%)</Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="number-pad"
                      value={String(siteConfig.defaultCommissionPercent ?? 15)}
                      onChangeText={(t) => setSiteConfig((p) => ({ ...p, defaultCommissionPercent: Number(t || 0) }))}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>OTP Expiry (min)</Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="number-pad"
                      value={String(siteConfig.otpExpiryMin ?? 10)}
                      onChangeText={(t) => setSiteConfig((p) => ({ ...p, otpExpiryMin: Number(t || 5) }))}
                    />
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                  <Text style={[styles.fieldLabel, { marginBottom: 0, flex: 1 }]}>
                    Serviceable Cities (comma-separated, Multi-City Config):
                  </Text>
                  <Switch
                    value={Boolean(siteConfig.inspectionFeeRefundable)}
                    onValueChange={(v) => setSiteConfig((p) => ({ ...p, inspectionFeeRefundable: v }))}
                  />
                  <Text style={{ fontSize: 11, color: colors.text }}>Refund Inspection Fee</Text>
                </View>
                <TextInput
                  style={styles.input}
                  value={(siteConfig.serviceableCities || ['Mumbai']).join(', ')}
                  onChangeText={(t) =>
                    setSiteConfig((p) => ({
                      ...p,
                      serviceableCities: t.split(',').map((x) => x.trim()).filter(Boolean),
                    }))
                  }
                />
                <Text style={styles.fieldLabel}>Cancellation & Refund Policy</Text>
                <TextInput
                  style={styles.input}
                  value={siteConfig.cancellationPolicy || ''}
                  onChangeText={(t) => setSiteConfig((p) => ({ ...p, cancellationPolicy: t }))}
                />
                <TouchableOpacity style={styles.topPrimaryBtn} onPress={saveSiteCms}>
                  <Text style={styles.topPrimaryBtnText}>Save Commercial & City Config</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Promotional Banners Manager ({banners.length})</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Banner Title"
                  placeholderTextColor={colors.textMuted}
                  value={banTitle}
                  onChangeText={setBanTitle}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Banner Subtitle"
                  placeholderTextColor={colors.textMuted}
                  value={banSub}
                  onChangeText={setBanSub}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Tag (OFFER)"
                    placeholderTextColor={colors.textMuted}
                    value={banTag}
                    onChangeText={setBanTag}
                  />
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Bg Hex (#F96302)"
                    placeholderTextColor={colors.textMuted}
                    value={banColor}
                    onChangeText={setBanColor}
                  />
                </View>
                <ImageUploadField
                  label="Banner Image (upload or URL)"
                  value={banImage}
                  onChange={setBanImage}
                  previewHeight={95}
                />
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                  <TouchableOpacity
                    style={[styles.topPrimaryBtn, { flex: 1 }]}
                    onPress={saveBanner}
                  >
                    <Text style={styles.topPrimaryBtnText}>
                      {editingBannerId ? 'Save Banner Changes' : '+ Add Banner'}
                    </Text>
                  </TouchableOpacity>
                  {editingBannerId && (
                    <TouchableOpacity
                      style={{
                        backgroundColor: colors.cardAlt,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: 10,
                        justifyContent: 'center',
                        paddingHorizontal: 14,
                      }}
                      onPress={() => {
                        setEditingBannerId(null);
                        setBanTitle('');
                        setBanSub('');
                        setBanTag('OFFER');
                        setBanColor('#F96302');
                        setBanImage('');
                      }}
                    >
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Cancel</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {banners.map((b) => (
                  <View key={b.id} style={styles.rowItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '800', color: colors.text }}>
                        [{b.tag}] {b.title}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>{b.subtitle}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingBannerId(b.id);
                        setBanTitle(b.title);
                        setBanSub(b.subtitle);
                        setBanTag(b.tag || 'OFFER');
                        setBanColor(b.bgColor || '#F96302');
                        setBanImage(b.imageUrl || '');
                      }}
                      style={{ marginRight: 10 }}
                    >
                      <Ionicons name="create-outline" size={18} color={colors.navy} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={async () => {
                        const res = await apiRequest<{ banners: Banner[] }>(
                          `/api/admin/banners/${b.id}`,
                          { method: 'DELETE' }
                        );
                        setBanners(res.banners);
                      }}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </View>
          )}

          {tab === 'audit' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Security & Action Audit Logs ({auditLogs.length})</Text>
              {auditLogs.map((log) => (
                <View key={log.id} style={styles.rowItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '800', color: colors.navy, fontSize: 12 }}>
                      [{log.action}] {log.actorName} ({log.actorRole})
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.text, marginTop: 2 }}>{log.details}</Text>
                    <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 2 }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {tab === 'ops' && (
            <View style={{ gap: 12 }}>
              {/* Chart.js Analytics in Payouts, Claims & Coupons */}
              {overview?.chartData && (
                <View style={styles.chartRow}>
                  <View style={styles.chartCol}>
                    <ChartCard
                      title="Payouts & Commission Split (Chart.js)"
                      type="bar"
                      labels={['Partner Net', 'Commission', 'Visit Fees', 'Payouts Sent']}
                      datasets={[
                        {
                          label: 'Amount (₹)',
                          data: [
                            overview.chartData.totalPartnerNet || 0,
                            overview.chartData.totalCommission || 0,
                            overview.chartData.totalVisitingFees || 0,
                            overview.chartData.totalPayoutsPaid || 0,
                          ],
                          backgroundColor: ['#16A34A', '#F96302', '#0B3B82', '#0284C7'],
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.chartCol}>
                    <ChartCard
                      title="Claims & Active Coupons (Chart.js)"
                      type="doughnut"
                      labels={['Open Claims', 'Resolved Claims', 'Active Coupons']}
                      datasets={[
                        {
                          label: 'Count',
                          data: [
                            overview.chartData.openComplaintsCount || 0,
                            overview.chartData.resolvedComplaintsCount || 0,
                            overview.chartData.activeCouponsCount || 0,
                          ],
                          backgroundColor: ['#F59E0B', '#16A34A', '#0B3B82'],
                        },
                      ]}
                    />
                  </View>
                </View>
              )}

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.sectionTitle}>Weekly Partner Payouts</Text>
                  <TouchableOpacity
                    style={[styles.smallBtn, { backgroundColor: colors.orange }]}
                    onPress={runPayouts}
                  >
                    <Text style={styles.smallBtnText}>Run Weekly Payout Batch</Text>
                  </TouchableOpacity>
                </View>
                {(overview?.payouts || []).map((po: any) => (
                  <View key={po.id} style={styles.rowItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', color: colors.text }}>{po.partnerName}</Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {po.period} · {po.utr}
                      </Text>
                    </View>
                    <Text style={{ fontWeight: '800', color: colors.success }}>₹{po.amount}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Complaints & Warranty Claims ({complaints.length})</Text>
                {complaints.map((c) => (
                  <View key={c.id} style={styles.rowItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', color: colors.text }}>
                        {c.bookingCode} · {c.subject}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {c.customerName}: {c.description}
                      </Text>
                    </View>
                    {c.status === 'open' ? (
                      <TouchableOpacity
                        style={[styles.smallBtn, { backgroundColor: colors.success }]}
                        onPress={() => resolveComplaint(c.id)}
                      >
                        <Text style={styles.smallBtnText}>Resolve</Text>
                      </TouchableOpacity>
                    ) : (
                      <Text style={{ fontSize: 11, fontWeight: '800', color: colors.success }}>
                        RESOLVED
                      </Text>
                    )}
                  </View>
                ))}
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Expense Management ({expenses.length})</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  <TextInput
                    style={[styles.input, { flex: 2, marginBottom: 0 }]}
                    placeholder="Expense description (e.g. Site cement/cable)"
                    placeholderTextColor={colors.textMuted}
                    value={expDesc}
                    onChangeText={setExpDesc}
                  />
                  <TextInput
                    style={[styles.input, { width: 85, marginBottom: 0 }]}
                    placeholder="₹ Amt"
                    keyboardType="number-pad"
                    placeholderTextColor={colors.textMuted}
                    value={expAmt}
                    onChangeText={setExpAmt}
                  />
                  <TouchableOpacity
                    style={[styles.smallBtn, { backgroundColor: colors.navy, justifyContent: 'center' }]}
                    onPress={addExpense}
                  >
                    <Text style={styles.smallBtnText}>+ Record</Text>
                  </TouchableOpacity>
                </View>
                {expenses.map((ex) => (
                  <View key={ex.id} style={styles.rowItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', color: colors.text }}>
                        {ex.bookingCode} · {ex.description}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {ex.category} · by {ex.createdBy} · {ex.status.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={{ fontWeight: '800', color: colors.danger }}>₹{ex.amount}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  Contact Us Inquiries ({contactInquiries.length})
                </Text>
                {contactInquiries.length === 0 ? (
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    No website inquiries yet.
                  </Text>
                ) : (
                  contactInquiries.map((inq) => (
                    <View key={inq.id} style={styles.rowItem}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: '700', color: colors.text }}>
                          {inq.name} ({inq.contact}) · {inq.subject}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>{inq.message}</Text>
                      </View>
                      {inq.status === 'open' ? (
                        <TouchableOpacity
                          style={[styles.smallBtn, { backgroundColor: colors.success }]}
                          onPress={async () => {
                            await apiRequest(`/api/admin/contacts/${inq.id}/resolve`, {
                              method: 'POST',
                            });
                            loadAll();
                          }}
                        >
                          <Text style={styles.smallBtnText}>Resolve</Text>
                        </TouchableOpacity>
                      ) : (
                        <Text style={{ fontSize: 11, fontWeight: '800', color: colors.success }}>
                          RESOLVED
                        </Text>
                      )}
                    </View>
                  ))
                )}
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Coupons Manager</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  <TextInput
                    style={[styles.input, { flex: 1, marginBottom: 0 }]}
                    placeholder="Coupon Code (e.g. DIWALI75)"
                    placeholderTextColor={colors.textMuted}
                    value={newCouponCode}
                    onChangeText={setNewCouponCode}
                    autoCapitalize="characters"
                  />
                  <TextInput
                    style={[styles.input, { width: 80, marginBottom: 0 }]}
                    placeholder="₹ Off"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                    value={newCouponVal}
                    onChangeText={setNewCouponVal}
                  />
                  <TouchableOpacity
                    style={[styles.smallBtn, { backgroundColor: colors.navy }]}
                    onPress={createCoupon}
                  >
                    <Text style={styles.smallBtnText}>Add</Text>
                  </TouchableOpacity>
                </View>
                {coupons.map((cpn) => (
                  <View key={cpn.id} style={styles.rowItem}>
                    <Text style={{ fontWeight: '800', color: colors.orange, flex: 1 }}>
                      {cpn.code} — {cpn.label}
                    </Text>
                    <TouchableOpacity
                      onPress={async () => {
                        await apiRequest(`/api/admin/coupons/${cpn.id}`, { method: 'DELETE' });
                        loadAll();
                      }}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </View>
          )}
          </View>
        </ScrollView>
      </View>

      {/* Mobile Slide-Over Sidebar Drawer */}
      <Modal
        visible={drawerOpen && !isWide}
        transparent
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <View style={styles.drawerPanel}>{renderSidebarContent(true)}</View>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setDrawerOpen(false)}
          />
        </View>
      </Modal>

      {/* Add Contractor / Partner Modal */}
      <Modal visible={showAddPartner} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Add Contractor / Partner</Text>
              <TouchableOpacity onPress={() => setShowAddPartner(false)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 460 }}>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                {(['team', 'self'] as const).map((tp) => (
                  <TouchableOpacity
                    key={tp}
                    style={[
                      styles.smallBtn,
                      {
                        flex: 1,
                        backgroundColor: newPrtType === tp ? colors.navy : colors.cardAlt,
                      },
                    ]}
                    onPress={() => setNewPrtType(tp)}
                  >
                    <Text
                      style={[
                        styles.smallBtnText,
                        { color: newPrtType === tp ? '#fff' : colors.text },
                      ]}
                    >
                      {tp === 'team' ? 'Contractor (Team)' : 'Self Contractor'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={styles.input}
                placeholder="Business / Agency Name"
                placeholderTextColor={colors.textMuted}
                value={newPrtBiz}
                onChangeText={setNewPrtBiz}
              />
              <TextInput
                style={styles.input}
                placeholder="Owner Full Name"
                placeholderTextColor={colors.textMuted}
                value={newPrtOwner}
                onChangeText={setNewPrtOwner}
              />
              <TextInput
                style={styles.input}
                placeholder="10-digit Mobile Phone"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                maxLength={10}
                value={newPrtPhone}
                onChangeText={setNewPrtPhone}
              />
              <TextInput
                style={styles.input}
                placeholder="City (e.g. Mumbai)"
                placeholderTextColor={colors.textMuted}
                value={newPrtCity}
                onChangeText={setNewPrtCity}
              />
              <TextInput
                style={styles.input}
                placeholder="Aadhaar Ref / Number"
                placeholderTextColor={colors.textMuted}
                value={newPrtAadhaar}
                onChangeText={setNewPrtAadhaar}
              />
              <TextInput
                style={styles.input}
                placeholder="UPI ID"
                placeholderTextColor={colors.textMuted}
                value={newPrtUpi}
                onChangeText={setNewPrtUpi}
              />
              <View style={[styles.rowBetween, { marginBottom: 12 }]}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                  Auto-Approve & Mark Police Verified
                </Text>
                <Switch value={newPrtAutoApprove} onValueChange={setNewPrtAutoApprove} />
              </View>
            </ScrollView>
            <TouchableOpacity style={styles.topPrimaryBtn} onPress={createPartner}>
              <Text style={styles.topPrimaryBtnText}>Create Partner</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Add Live Job Modal */}
      <Modal visible={showAddJob} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Add Live Job</Text>
              <TouchableOpacity onPress={() => setShowAddJob(false)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 460 }}>
              <TextInput
                style={styles.input}
                placeholder="Customer Name"
                placeholderTextColor={colors.textMuted}
                value={jobCustName}
                onChangeText={setJobCustName}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Phone"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="phone-pad"
                  value={jobCustPhone}
                  onChangeText={setJobCustPhone}
                />
                <TextInput
                  style={[styles.input, { width: 100 }]}
                  placeholder="Pincode"
                  placeholderTextColor={colors.textMuted}
                  value={jobPin}
                  onChangeText={setJobPin}
                />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Full Address"
                placeholderTextColor={colors.textMuted}
                value={jobAddr}
                onChangeText={setJobAddr}
              />
              <Text style={styles.fieldLabel}>Select Service:</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {services.slice(0, 8).map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    style={[
                      styles.smallBtn,
                      { backgroundColor: jobServiceId === s.id ? colors.orange : colors.cardAlt },
                    ]}
                    onPress={() => setJobServiceId(s.id)}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: jobServiceId === s.id ? '#fff' : colors.text,
                      }}
                    >
                      {s.name} (₹{s.price})
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.fieldLabel}>Assign Partner (optional):</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                <TouchableOpacity
                  style={[
                    styles.smallBtn,
                    { backgroundColor: !jobPartnerId ? colors.navy : colors.cardAlt },
                  ]}
                  onPress={() => setJobPartnerId('')}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: !jobPartnerId ? '#fff' : colors.text }}>
                    Auto-Search Nearby
                  </Text>
                </TouchableOpacity>
                {approvedPartners.map((ap) => (
                  <TouchableOpacity
                    key={ap.id}
                    style={[
                      styles.smallBtn,
                      { backgroundColor: jobPartnerId === ap.id ? colors.navy : colors.cardAlt },
                    ]}
                    onPress={() => setJobPartnerId(ap.id)}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: jobPartnerId === ap.id ? '#fff' : colors.text,
                      }}
                    >
                      {ap.businessName}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={styles.input}
                placeholder="Problem Notes"
                placeholderTextColor={colors.textMuted}
                value={jobNotes}
                onChangeText={setJobNotes}
              />
            </ScrollView>
            <TouchableOpacity style={styles.topPrimaryBtn} onPress={createLiveJob}>
              <Text style={styles.topPrimaryBtnText}>Create Live Job</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Add Service (Type Electrician, Plumber, etc.) Modal */}
      <Modal visible={showAddService} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>
                {editingServiceId ? 'Edit Service & Rate' : 'Add New Service'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setShowAddService(false);
                  setEditingServiceId(null);
                }}
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 460 }}>
              {!editingServiceId && (
                <>
                  <Text style={styles.fieldLabel}>
                    Type Category (e.g., Electrician, Plumber, Painter...)
                  </Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Type Electrician, Plumber, Carpenter..."
                    placeholderTextColor={colors.textMuted}
                    value={srvCatTyped}
                    onChangeText={setSrvCatTyped}
                  />
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                    {['Electrician', 'Plumber', 'Painter', 'Carpenter', 'AC & Appliance'].map((q) => (
                      <TouchableOpacity
                        key={q}
                        style={[
                          styles.smallBtn,
                          { backgroundColor: srvCatTyped === q ? colors.navy : colors.cardAlt },
                        ]}
                        onPress={() => setSrvCatTyped(q)}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '700',
                            color: srvCatTyped === q ? '#fff' : colors.text,
                          }}
                        >
                          {q}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
              <Text style={styles.fieldLabel}>Service Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Inverter Battery Installation"
                placeholderTextColor={colors.textMuted}
                value={srvName}
                onChangeText={setSrvName}
              />
              <Text style={styles.fieldLabel}>Description</Text>
              <TextInput
                style={styles.input}
                placeholder="Short description shown on Service Detail page"
                placeholderTextColor={colors.textMuted}
                value={srvDesc}
                onChangeText={setSrvDesc}
              />
              <ImageUploadField
                label="Service Cover Image (upload or URL)"
                value={srvImage}
                onChange={setSrvImage}
                previewHeight={105}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Price ₹"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  value={srvPrice}
                  onChangeText={setSrvPrice}
                />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Duration (mins)"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  value={srvDuration}
                  onChangeText={setSrvDuration}
                />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Warranty Days"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  value={srvWarranty}
                  onChangeText={setSrvWarranty}
                />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                {(['fixed', 'quote'] as const).map((pt) => (
                  <TouchableOpacity
                    key={pt}
                    style={[
                      styles.smallBtn,
                      { flex: 1, backgroundColor: srvType === pt ? colors.orange : colors.cardAlt },
                    ]}
                    onPress={() => setSrvType(pt)}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: srvType === pt ? '#fff' : colors.text,
                      }}
                    >
                      {pt === 'fixed' ? 'Small Repair (Fixed)' : 'Large Project (Quote)'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
            <TouchableOpacity style={styles.topPrimaryBtn} onPress={createService}>
              <Text style={styles.topPrimaryBtnText}>Save Service</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function createStyles(C: ThemePalette) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    shellRow: { flex: 1, flexDirection: 'row' },
    sidebarDesktop: {
      width: 276,
      backgroundColor: C.card,
      borderRightWidth: 1,
      borderColor: C.border,
      flexShrink: 0,
    },
    collapseToggleBtn: {
      width: 26,
      height: 26,
      borderRadius: 7,
      backgroundColor: C.card,
      borderWidth: 1,
      borderColor: C.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sideIconOnlyBtn: {
      width: 44,
      height: 44,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: C.cardAlt,
    },
    roleGroupWrap: {
      marginBottom: 2,
    },
    rbacRoleHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 9,
      paddingHorizontal: 10,
      borderRadius: 10,
      backgroundColor: C.cardAlt,
      borderWidth: 1,
      borderColor: C.border,
    },
    rbacRoleHeaderText: {
      flex: 1,
      fontSize: 12.5,
      fontWeight: '700',
      color: C.navy,
    },
    nestedMenuContainer: {
      marginLeft: 18,
      paddingLeft: 10,
      marginTop: 5,
      borderLeftWidth: 2,
      borderLeftColor: C.orange,
      gap: 3,
    },
    nestedMenuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: 8,
    },
    nestedMenuText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '600',
      color: C.text,
    },
    sidebarInner: { flex: 1, padding: 12 },
    sidebarHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 10,
      borderRadius: 12,
      backgroundColor: C.cardAlt,
      borderWidth: 1,
      borderColor: C.border,
      marginBottom: 14,
    },
    sidebarBrandBadge: {
      width: 32,
      height: 32,
      borderRadius: 9,
      backgroundColor: C.orange,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sidebarBrandTitle: { fontSize: 13, fontWeight: '900', color: C.navy },
    sidebarRoleSub: { fontSize: 11, fontWeight: '700', color: C.orange },
    sidebarSectionLabel: {
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.8,
      color: C.textMuted,
      marginBottom: 6,
      marginLeft: 6,
    },
    sideMenuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 11,
      borderRadius: 10,
    },
    sideMenuItemActive: { backgroundColor: C.navy },
    sideMenuText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: C.text },
    sideBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
    sideBadgeText: { fontSize: 10.5, fontWeight: '800' },
    sidebarDivider: { height: 1, backgroundColor: C.border, marginVertical: 12 },
    rbacSideChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 7,
      paddingHorizontal: 10,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    rbacSideText: { fontSize: 11.5, fontWeight: '600', color: C.textMuted },
    mobileTopMenuBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 9,
      backgroundColor: C.card,
      borderBottomWidth: 1,
      borderColor: C.border,
    },
    menuToggleBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: C.navy,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 9,
    },
    drawerOverlay: {
      flex: 1,
      flexDirection: 'row',
      backgroundColor: 'rgba(15,23,42,0.55)',
    },
    drawerPanel: {
      width: 274,
      backgroundColor: C.card,
      height: '100%',
      borderRightWidth: 1,
      borderColor: C.border,
    },
    pageTitleBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderColor: C.border,
    },
    navBar: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      backgroundColor: C.card,
      borderBottomWidth: 1,
      borderColor: C.border,
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 8,
      flexShrink: 0,
    },
    navPill: {
      paddingHorizontal: 13,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: C.cardAlt,
      borderWidth: 1,
      borderColor: C.border,
    },
    navPillActive: { backgroundColor: C.navy, borderColor: C.navy },
    navPillText: { fontSize: 12, fontWeight: '700', color: C.text },
    scrollContent: { padding: 16, paddingBottom: 40, alignItems: 'center' },
    maxContainer: { width: '100%', maxWidth: 1080 },
    topActionBar: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 10,
      marginBottom: 12,
    },
    topPrimaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: C.orange,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 10,
    },
    topPrimaryBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
    kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12, position: 'relative', zIndex: 10 },
    kpiCard: {
      width: '31%',
      minWidth: 140,
      backgroundColor: C.card,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: C.border,
      position: 'relative',
      zIndex: 1,
    },
    kpiHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 4,
    },
    kpiLabel: { fontSize: 11, fontWeight: '700', color: C.textMuted },
    kpiVal: { fontSize: 20, fontWeight: '800', marginTop: 4 },
    chartRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, position: 'relative', zIndex: 1 },
    chartCol: { flex: 1, minWidth: 290 },
    card: {
      backgroundColor: C.card,
      borderRadius: 14,
      padding: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: C.border,
    },
    sectionTitle: { fontSize: 16, fontWeight: '800', color: C.navy, marginBottom: 8 },
    fieldLabel: { fontSize: 12, fontWeight: '700', color: C.text, marginBottom: 4 },
    rowItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 9,
      borderTopWidth: 1,
      borderColor: C.border,
    },
    workerReviewBox: {
      paddingVertical: 10,
      borderTopWidth: 1,
      borderColor: C.border,
    },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    input: {
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 8,
      paddingHorizontal: 10,
      height: 40,
      backgroundColor: C.inputBg,
      color: C.text,
      fontSize: 13,
      marginBottom: 8,
    },
    smallBtn: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    smallBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(15,23,42,0.6)',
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
      borderWidth: 1,
      borderColor: C.border,
    },
  });
}
