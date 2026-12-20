import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  StyleSheet,
} from 'react-native';
import { CardsSkeleton, SkeletonBox } from '../components/SkeletonLoader';
import { Ionicons } from '@expo/vector-icons';
import { ThemePalette } from '../theme';
import { useTheme } from '../ThemeContext';
import { Lang } from '../i18n';
import { Banner, Category, GeoLocation, ServiceItem, SiteConfig, UserRole } from '../types';
import { apiRequest } from '../api';
import { detectCurrentLocation } from '../utils/location';
import {
  ABOUT_DEFAULT_IMG,
  BRAND_ICON_IMG,
  BRAND_LOGO_IMG,
  CAT_ELECTRICAL_IMG,
  CAT_PROJECTS_IMG,
  HERO_DEFAULT_IMG,
  getBannerImageSource,
  getServiceImageSource,
} from '../utils/brandAssets';

export type PublicPage =
  | 'home'
  | 'about'
  | 'services'
  | 'service_detail'
  | 'small_repairs'
  | 'large_projects'
  | 'how_it_works'
  | 'become_contractor'
  | 'contact'
  | 'book'
  | 'privacy'
  | 'terms';

interface Props {
  lang: Lang;
  onToggleLang: () => void;
  onOpenLogin: (role?: UserRole, preselectedServiceId?: string) => void;
}

const SUBJECTS = ['Booking Help', 'Partner Onboarding', 'Business / Team Tie-up', 'Feedback'];

const NAV_ITEMS: { id: PublicPage; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'services', label: 'Services' },
  { id: 'small_repairs', label: 'Small Repairs' },
  { id: 'large_projects', label: 'Large Projects' },
  { id: 'how_it_works', label: 'How It Works' },
  { id: 'become_contractor', label: 'Become a Contractor' },
  { id: 'book', label: 'Book a Service' },
  { id: 'contact', label: 'Contact Us' },
];

export function LandingScreen({ lang, onToggleLang, onOpenLogin }: Props) {
  const { colors, isDark, toggleTheme } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [page, setPage] = useState<PublicPage>('home');
  const [siteConfig, setSiteConfig] = useState<Partial<SiteConfig>>({});
  const [banners, setBanners] = useState<Banner[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [detailService, setDetailService] = useState<ServiceItem | null>(null);
  const [bookServiceId, setBookServiceId] = useState<string>('');
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [detectedGeo, setDetectedGeo] = useState<GeoLocation | null>(null);

  // Contact Us form state
  const [cName, setCName] = useState('');
  const [cContact, setCContact] = useState('');
  const [cSubject, setCSubject] = useState(SUBJECTS[0]);
  const [cMessage, setCMessage] = useState('');
  const [submittingContact, setSubmittingContact] = useState(false);
  const [contactStatus, setContactStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    (async () => {
      const geo = await detectCurrentLocation('Mumbai');
      setDetectedGeo(geo);
      try {
        const [catRes, cmsRes] = await Promise.all([
          apiRequest<{ categories: Category[]; services: ServiceItem[]; banners: Banner[] }>(
            `/api/catalog?city=${encodeURIComponent(geo.city || 'Mumbai')}`
          ),
          apiRequest<{ siteConfig: SiteConfig; banners: Banner[] }>('/api/site-config'),
        ]);
        setCategories(catRes.categories || []);
        setServices(catRes.services || []);
        setBanners(cmsRes.banners?.length ? cmsRes.banners : catRes.banners || []);
        setSiteConfig(cmsRes.siteConfig || {});
        if (catRes.services?.length) {
          setBookServiceId(catRes.services[0].id);
        }
      } catch {
        // fallback if API starting up
      } finally {
        setLoadingCatalog(false);
      }
    })();
  }, []);

  function openServiceDetail(srv: ServiceItem) {
    setDetailService(srv);
    setBookServiceId(srv.id);
    setPage('service_detail');
  }

  async function submitContactForm() {
    setContactStatus(null);
    if (!cName.trim() || !cContact.trim() || !cMessage.trim()) {
      setContactStatus({ ok: false, text: 'Please enter your name, phone/email, and message.' });
      return;
    }
    setSubmittingContact(true);
    try {
      await apiRequest('/api/contact', {
        method: 'POST',
        body: {
          name: cName.trim(),
          contact: cContact.trim(),
          subject: cSubject,
          message: cMessage.trim(),
        },
      });
      setContactStatus({
        ok: true,
        text: 'Thank you! Your inquiry has been saved to MongoDB. Support will reach out shortly.',
      });
      setCName('');
      setCContact('');
      setCMessage('');
    } catch (e: any) {
      setContactStatus({ ok: false, text: e.message || 'Unable to send message right now.' });
    } finally {
      setSubmittingContact(false);
    }
  }

  const smallRepairs = services.filter((s) => s.pricingType !== 'quote');
  const largeProjects = services.filter((s) => s.pricingType === 'quote');
  const filteredServices =
    selectedCatId === 'all' ? services : services.filter((s) => s.categoryId === selectedCatId);
  const selectedBookService = services.find((s) => s.id === bookServiceId) || services[0];

  function renderServiceCards(list: ServiceItem[]) {
    return (
      <View style={styles.gridWrap}>
        {list.map((srv) => {
          const catObj = categories.find((c) => c.id === srv.categoryId);
          return (
          <View key={srv.id} style={styles.serviceCard}>
            <Image
              source={getServiceImageSource(srv.image, srv.categoryId, catObj?.name || srv.name)}
              style={styles.srvImage}
              resizeMode="cover"
            />
            <View style={styles.srvHead}>
              <View
                style={[
                  styles.priceBadge,
                  {
                    backgroundColor:
                      srv.pricingType === 'quote' ? colors.infoBg : colors.successBg,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '800',
                    color: srv.pricingType === 'quote' ? colors.info : colors.success,
                  }}
                >
                  {srv.pricingType === 'quote' ? 'Large Project (Quote)' : 'Small Repair (Fixed)'}
                </Text>
              </View>
              <Text style={styles.srvRating}>★ {srv.rating}</Text>
            </View>

            <Text style={styles.srvTitle}>{lang === 'hi' ? srv.nameHi : srv.name}</Text>
            <Text style={styles.srvMeta}>
              {srv.durationMin} mins · {srv.warrantyDays}-day warranty
            </Text>

            <View style={{ marginVertical: 8, flex: 1 }}>
              {(srv.included || []).slice(0, 2).map((inc, idx) => (
                <Text key={idx} style={styles.srvInc}>
                  ✓ {inc}
                </Text>
              ))}
            </View>

            <View style={styles.srvFooter}>
              <View>
                <Text style={styles.srvPrice}>₹{srv.effectivePrice ?? srv.price}</Text>
                <Text style={styles.srvPriceNote}>
                  {srv.pricingType === 'quote' ? 'Inspection fee' : 'Starting rate'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  style={styles.detailBtn}
                  onPress={() => openServiceDetail(srv)}
                >
                  <Text style={styles.detailBtnText}>Details</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.srvBookBtn}
                  onPress={() => onOpenLogin('customer', srv.id)}
                >
                  <Text style={styles.srvBookBtnText}>Book →</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
          );
        })}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* Top Navbar */}
      <View style={styles.navbar}>
        <View style={styles.navInner}>
          <TouchableOpacity style={styles.brandLeft} onPress={() => setPage('home')}>
            <View style={styles.logoWrap}>
              <Image
                source={BRAND_LOGO_IMG}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            {detectedGeo && (
              <View style={[styles.gpsPill, { backgroundColor: colors.navyLight }]}>
                <Ionicons name="location" size={12} color={colors.orange} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.navy }}>
                  {detectedGeo.city} ({detectedGeo.pincode})
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.navActions}>
            <TouchableOpacity style={styles.iconPill} onPress={toggleTheme}>
              <Ionicons
                name={isDark ? 'sunny' : 'moon'}
                size={14}
                color={isDark ? '#FBBF24' : colors.navy}
              />
              <Text style={styles.iconPillText}>{isDark ? 'Light' : 'Dark'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.iconPill, { backgroundColor: colors.navyLight, borderColor: 'transparent' }]}
              onPress={onToggleLang}
            >
              <Ionicons name="language" size={14} color={colors.navy} />
              <Text style={[styles.iconPillText, { color: colors.navy }]}>
                {lang === 'en' ? 'EN / हिं' : 'हिं / EN'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.loginCta} onPress={() => onOpenLogin('customer')}>
              <Ionicons name="log-in-outline" size={15} color="#fff" />
              <Text style={styles.loginCtaText}>Login / Register</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Full Page Navigation Links */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ width: '100%', maxWidth: 1120, marginTop: 8 }}>
          <View style={styles.navLinks}>
            {NAV_ITEMS.map((item) => {
              const active = page === item.id || (page === 'service_detail' && item.id === 'services');
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.navLinkBtn, active && styles.navLinkActive]}
                  onPress={() => setPage(item.id)}
                >
                  <Text style={[styles.navLinkText, active && { color: '#fff' }]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.pageContainer}>
          {/* ==================== HOME PAGE ==================== */}
          {page === 'home' && (
            <>
              <View style={styles.heroCard}>
                <View style={styles.heroFlex}>
                  <View style={{ flex: 1, minWidth: 260 }}>
                    <View style={styles.heroBadge}>
                      <Ionicons name="shield-checkmark" size={14} color="#fff" />
                      <Text style={styles.heroBadgeText}>
                        {siteConfig.heroTagline || 'Ghar ka har kaam, ek app mein'}
                      </Text>
                    </View>
                    <Text style={styles.heroTitle}>
                      {siteConfig.heroTitle ||
                        'Book Verified Electricians, Plumbers, Painters & Home Repair Pros in 60 Seconds.'}
                    </Text>
                    <Text style={styles.heroSub}>
                      {siteConfig.heroSubtitle ||
                        'Zero haggling, transparent upfront pricing, live OpenStreetMap tracking, Start/End OTP lock & 7–30 day warranty.'}
                    </Text>

                    <View style={styles.heroCtaRow}>
                      <TouchableOpacity
                        style={styles.primaryHeroBtn}
                        onPress={() => setPage('book')}
                      >
                        <Ionicons name="flash" size={17} color="#fff" />
                        <Text style={styles.primaryHeroBtnText}>Book a Service</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.secondaryHeroBtn}
                        onPress={() => setPage('become_contractor')}
                      >
                        <Ionicons name="construct-outline" size={17} color={colors.navy} />
                        <Text style={styles.secondaryHeroBtnText}>Become a Contractor</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.heroVisualWrap}>
                    <Image
                      source={siteConfig.heroImage ? { uri: siteConfig.heroImage } : HERO_DEFAULT_IMG}
                      style={styles.heroImg}
                      resizeMode="cover"
                    />
                    <View style={styles.heroFloatBadge}>
                      <Image source={BRAND_ICON_IMG} style={styles.heroFloatIcon} resizeMode="cover" />
                      <View>
                        <Text style={{ fontSize: 11, fontWeight: '900', color: '#0B2D71' }}>
                          4.9 ★ Verified Pros
                        </Text>
                        <Text style={{ fontSize: 10, fontWeight: '600', color: '#64748B' }}>
                          Police Checked · 60-Min ETA
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                <View style={styles.statsRow}>
                  {[
                    { num: `${categories.length || 7}+`, lbl: 'Categories' },
                    { num: `${smallRepairs.length}`, lbl: 'Small Repairs (Fixed)' },
                    { num: `${largeProjects.length}`, lbl: 'Large Projects (Quote)' },
                    { num: '7–30 Days', lbl: 'Re-work Warranty' },
                  ].map((st, idx) => (
                    <View key={idx} style={styles.statBox}>
                      <Text style={styles.statNum}>{st.num}</Text>
                      <Text style={styles.statLbl}>{st.lbl}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Promotional Banners (Admin Editable) */}
              {banners.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 14 }}>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    {banners.map((b) => (
                      <TouchableOpacity
                        key={b.id}
                        style={[styles.bannerCard, { backgroundColor: b.bgColor || colors.navy }]}
                        onPress={() => {
                          setSelectedCatId(b.categoryId || 'all');
                          setPage('services');
                        }}
                      >
                        <Image
                          source={getBannerImageSource(b.imageUrl, b.categoryId, b.title)}
                          style={styles.bannerImg}
                          resizeMode="cover"
                        />
                        <Text style={styles.bannerTag}>{b.tag}</Text>
                        <Text style={styles.bannerTitle}>{b.title}</Text>
                        <Text style={styles.bannerSub}>{b.subtitle}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              )}

              {/* Quick Split: Small Repairs vs Large Projects */}
              <View style={styles.twoCol}>
                <TouchableOpacity
                  style={[styles.splitCard, { borderTopWidth: 4, borderTopColor: colors.orange }]}
                  onPress={() => setPage('small_repairs')}
                >
                  <Text style={styles.eyebrow}>FAST FIXES</Text>
                  <Text style={styles.cardHeading}>
                    {siteConfig.smallRepairsTitle || 'Small Repairs — Fixed Upfront Rates'}
                  </Text>
                  <Text style={styles.cardBody}>
                    {siteConfig.smallRepairsSubtitle ||
                      'Tap leaks, ceiling fans, switchboards & door locks at fixed rates.'}
                  </Text>
                  <Text style={styles.linkMore}>Explore {smallRepairs.length} Small Repairs →</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.splitCard, { borderTopWidth: 4, borderTopColor: colors.navy }]}
                  onPress={() => setPage('large_projects')}
                >
                  <Text style={[styles.eyebrow, { color: colors.navy }]}>INSPECTION + QUOTE</Text>
                  <Text style={styles.cardHeading}>
                    {siteConfig.largeProjectsTitle || 'Large Projects — Inspection + Written Quote'}
                  </Text>
                  <Text style={styles.cardBody}>
                    {siteConfig.largeProjectsSubtitle ||
                      'Full-house painting, civil masonry, modular kitchen & termite control.'}
                  </Text>
                  <Text style={[styles.linkMore, { color: colors.navy }]}>
                    Explore {largeProjects.length} Large Projects →
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Featured Services Preview */}
              <View style={{ marginTop: 18 }}>
                <View style={styles.rowBetween}>
                  <Text style={styles.sectionTitle}>Popular Services</Text>
                  <TouchableOpacity onPress={() => setPage('services')}>
                    <Text style={styles.linkMore}>View All Services →</Text>
                  </TouchableOpacity>
                </View>
                {loadingCatalog ? (
                  <CardsSkeleton count={3} />
                ) : (
                  renderServiceCards(services.slice(0, 6))
                )}
              </View>
            </>
          )}

          {/* ==================== SERVICES PAGE ==================== */}
          {page === 'services' && (
            <View>
              <Text style={styles.eyebrow}>ALL SERVICES</Text>
              <Text style={styles.sectionTitle}>Browse All Categories & Services</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 12 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={[styles.catChip, selectedCatId === 'all' && styles.catChipActive]}
                    onPress={() => setSelectedCatId('all')}
                  >
                    <Text style={[styles.catChipText, selectedCatId === 'all' && { color: '#fff' }]}>
                      All ({services.length})
                    </Text>
                  </TouchableOpacity>
                  {categories.map((cat) => {
                    const active = selectedCatId === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[styles.catChip, active && styles.catChipActive]}
                        onPress={() => setSelectedCatId(cat.id)}
                      >
                        <Text style={[styles.catChipText, active && { color: '#fff' }]}>
                          {lang === 'hi' ? cat.nameHi : cat.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
              {renderServiceCards(filteredServices)}
            </View>
          )}

          {/* ==================== SERVICE DETAIL PAGE ==================== */}
          {page === 'service_detail' && detailService && (
            <View style={styles.detailCard}>
              <TouchableOpacity style={styles.backLink} onPress={() => setPage('services')}>
                <Ionicons name="arrow-back" size={16} color={colors.navy} />
                <Text style={{ fontWeight: '700', color: colors.navy }}>Back to All Services</Text>
              </TouchableOpacity>

              <Image
                source={getServiceImageSource(detailService.image, detailService.categoryId, detailService.name)}
                style={styles.detailHeroImg}
                resizeMode="cover"
              />

              <View style={styles.rowBetween}>
                <Text style={styles.eyebrow}>
                  {detailService.pricingType === 'quote'
                    ? 'LARGE PROJECT · INSPECTION + QUOTE'
                    : 'SMALL REPAIR · FIXED UPFRONT RATE'}
                </Text>
                <Text style={styles.srvRating}>
                  ★ {detailService.rating} ({detailService.reviewCount} reviews)
                </Text>
              </View>

              <Text style={[styles.sectionTitle, { marginTop: 4 }]}>{detailService.name}</Text>
              <Text style={styles.cardBody}>
                {detailService.description ||
                  `Verified Kamm Wale specialist service with ${detailService.warrantyDays}-day re-work guarantee.`}
              </Text>

              <View style={styles.detailMetaGrid}>
                <View style={styles.statBox}>
                  <Text style={styles.statNum}>
                    ₹{detailService.effectivePrice ?? detailService.price}
                  </Text>
                  <Text style={styles.statLbl}>
                    {detailService.pricingType === 'quote' ? 'Inspection Fee' : 'Service Rate'}
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statNum}>{detailService.durationMin} mins</Text>
                  <Text style={styles.statLbl}>Estimated Duration</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statNum}>{detailService.warrantyDays} Days</Text>
                  <Text style={styles.statLbl}>Re-work Warranty</Text>
                </View>
              </View>

              <Text style={[styles.cardHeading, { marginTop: 14 }]}>What&apos;s Included</Text>
              {(detailService.included || []).map((inc, idx) => (
                <Text key={idx} style={[styles.cardBody, { marginBottom: 4 }]}>
                  ✓ {inc}
                </Text>
              ))}

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
                <TouchableOpacity
                  style={styles.primaryHeroBtn}
                  onPress={() => onOpenLogin('customer', detailService.id)}
                >
                  <Text style={styles.primaryHeroBtnText}>
                    Book This Service · ₹{detailService.effectivePrice ?? detailService.price}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.secondaryHeroBtn}
                  onPress={() => setPage('book')}
                >
                  <Text style={styles.secondaryHeroBtnText}>Plan Booking</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ==================== SMALL REPAIRS PAGE ==================== */}
          {page === 'small_repairs' && (
            <View>
              <Text style={styles.eyebrow}>SMALL REPAIRS</Text>
              <Text style={styles.sectionTitle}>
                {siteConfig.smallRepairsTitle || 'Small Repairs — Fixed Upfront Rates'}
              </Text>
              <Image source={CAT_ELECTRICAL_IMG} style={styles.sectionBannerImg} resizeMode="cover" />
              <Text style={[styles.cardBody, { marginBottom: 14 }]}>
                {siteConfig.smallRepairsSubtitle}
              </Text>
              {renderServiceCards(smallRepairs)}
            </View>
          )}

          {/* ==================== LARGE PROJECTS PAGE ==================== */}
          {page === 'large_projects' && (
            <View>
              <Text style={styles.eyebrow}>LARGE PROJECTS</Text>
              <Text style={styles.sectionTitle}>
                {siteConfig.largeProjectsTitle || 'Large Projects — Inspection + Written Quote'}
              </Text>
              <Image source={CAT_PROJECTS_IMG} style={styles.sectionBannerImg} resizeMode="cover" />
              <Text style={[styles.cardBody, { marginBottom: 14 }]}>
                {siteConfig.largeProjectsSubtitle}
              </Text>
              {renderServiceCards(largeProjects)}
            </View>
          )}

          {/* ==================== ABOUT PAGE ==================== */}
          {page === 'about' && (
            <View style={{ gap: 14 }}>
              <Text style={styles.eyebrow}>ABOUT KAMM WALE</Text>
              <Text style={styles.sectionTitle}>
                {siteConfig.aboutTitle || 'Why Indian Households & Skilled Pros Trust Kamm Wale'}
              </Text>
              <Image
                source={siteConfig.aboutImage ? { uri: siteConfig.aboutImage } : ABOUT_DEFAULT_IMG}
                style={styles.detailHeroImg}
                resizeMode="cover"
              />
              <View style={styles.twoCol}>
                <View style={[styles.infoCard, { borderLeftWidth: 4, borderLeftColor: colors.danger }]}>
                  <Text style={[styles.cardHeading, { color: colors.danger }]}>The Old Problem</Text>
                  <Text style={styles.cardBody}>{siteConfig.aboutProblem}</Text>
                </View>
                <View style={[styles.infoCard, { borderLeftWidth: 4, borderLeftColor: colors.success }]}>
                  <Text style={[styles.cardHeading, { color: colors.success }]}>
                    The Kamm Wale Solution
                  </Text>
                  <Text style={styles.cardBody}>{siteConfig.aboutSolution}</Text>
                </View>
              </View>
            </View>
          )}

          {/* ==================== HOW IT WORKS PAGE ==================== */}
          {page === 'how_it_works' && (
            <View style={{ gap: 14 }}>
              <Text style={styles.eyebrow}>HOW IT WORKS</Text>
              <Text style={styles.sectionTitle}>
                {siteConfig.howItWorksTitle || 'How Kamm Wale Works'}
              </Text>
              <View style={styles.threeCol}>
                {[
                  {
                    step: '01',
                    title: 'Auto-Detect Location & Book',
                    desc: 'Your current GPS city & pincode are detected automatically. Choose Small Repairs or Large Projects, attach photo/video, and select Online or Cash.',
                  },
                  {
                    step: '02',
                    title: 'Track Live & Verify Start OTP',
                    desc: 'Track your verified worker live on OpenStreetMap, chat via masked WhatsApp-style chat, and share your 4-digit Start OTP when they arrive.',
                  },
                  {
                    step: '03',
                    title: 'End OTP, Pay & Download PDF',
                    desc: 'Approve any extra parts inside the app, share End OTP on completion, pay Online or Cash, download your PDF Tax Invoice, and enjoy 7–30 day warranty.',
                  },
                ].map((s) => (
                  <View key={s.step} style={styles.infoCard}>
                    <Text style={styles.stepNum}>{s.step}</Text>
                    <Text style={styles.cardHeading}>{s.title}</Text>
                    <Text style={styles.cardBody}>{s.desc}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* ==================== BECOME A CONTRACTOR PAGE ==================== */}
          {page === 'become_contractor' && (
            <View style={{ gap: 14 }}>
              <Text style={styles.eyebrow}>PARTNER WITH KAMM WALE</Text>
              <Text style={styles.sectionTitle}>
                {siteConfig.becomeContractorTitle ||
                  'Grow Your Earnings as a Kamm Wale Partner or Contractor Team'}
              </Text>
              <Text style={styles.cardBody}>{siteConfig.becomeContractorSubtitle}</Text>
              <Image source={ABOUT_DEFAULT_IMG} style={styles.sectionBannerImg} resizeMode="cover" />

              <View style={styles.twoCol}>
                <View style={styles.infoCard}>
                  <Text style={[styles.cardHeading, { color: colors.navy }]}>
                    Contractor (Team / Agency)
                  </Text>
                  <Text style={styles.cardBody}>
                    • Add your team workers with Aadhaar, Photo, Gender & Skill{'\n'}
                    • Receive large jobs & assign them to team members{'\n'}
                    • Track team earnings & payouts with live Chart.js reports
                  </Text>
                  <TouchableOpacity
                    style={[styles.primaryHeroBtn, { marginTop: 14, backgroundColor: colors.navy }]}
                    onPress={() => onOpenLogin('contractor')}
                  >
                    <Text style={styles.primaryHeroBtnText}>Register as Contractor (Team) →</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.infoCard}>
                  <Text style={[styles.cardHeading, { color: '#0D9488' }]}>
                    Self Contractor (Individual)
                  </Text>
                  <Text style={styles.cardBody}>
                    • Accept nearby job alerts directly within 60 seconds{'\n'}
                    • Only 10% introductory commission for first 3 months{'\n'}
                    • Weekly bank/UPI payouts & police verification badge
                  </Text>
                  <TouchableOpacity
                    style={[styles.primaryHeroBtn, { marginTop: 14, backgroundColor: '#0D9488' }]}
                    onPress={() => onOpenLogin('self_contractor')}
                  >
                    <Text style={styles.primaryHeroBtnText}>Register as Self Contractor →</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          {/* ==================== BOOK A SERVICE PAGE ==================== */}
          {page === 'book' && (
            <View style={styles.infoCard}>
              <Text style={styles.eyebrow}>QUICK BOOKING</Text>
              <Text style={styles.sectionTitle}>Book a Service</Text>
              <Text style={[styles.cardBody, { marginBottom: 12 }]}>
                Detected Location: {detectedGeo?.fullAddress || 'Mumbai'} ({detectedGeo?.pincode || '400053'}). Select a service below and continue to instant OTP confirmation.
              </Text>

              <Text style={styles.inputLabel}>Select Service</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                {services.map((s) => {
                  const active = (selectedBookService?.id || '') === s.id;
                  return (
                    <TouchableOpacity
                      key={s.id}
                      style={[styles.catChip, active && styles.catChipActive]}
                      onPress={() => setBookServiceId(s.id)}
                    >
                      <Text style={[styles.catChipText, active && { color: '#fff' }]}>
                        {s.name} (₹{s.effectivePrice ?? s.price})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {selectedBookService && (
                <View style={styles.detailMetaGrid}>
                  <View style={styles.statBox}>
                    <Text style={styles.statNum}>
                      ₹{selectedBookService.effectivePrice ?? selectedBookService.price}
                    </Text>
                    <Text style={styles.statLbl}>Service Charge</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statNum}>₹39</Text>
                    <Text style={styles.statLbl}>Visit Fee (Free w/ Plus)</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statNum}>{selectedBookService.warrantyDays} Days</Text>
                    <Text style={styles.statLbl}>Warranty</Text>
                  </View>
                </View>
              )}

              <TouchableOpacity
                style={[styles.primaryHeroBtn, { marginTop: 16, justifyContent: 'center' }]}
                onPress={() => onOpenLogin('customer', selectedBookService?.id)}
              >
                <Text style={styles.primaryHeroBtnText}>
                  Continue to Login & Confirm Booking →
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ==================== CONTACT US PAGE ==================== */}
          {page === 'contact' && (
            <View style={styles.twoCol}>
              <View style={styles.infoCard}>
                <Text style={styles.cardHeading}>Kamm Wale Support Desk</Text>
                {[
                  { icon: 'call-outline', label: 'Helpline', val: siteConfig.contactPhone || '+91 1800-526-6925' },
                  { icon: 'mail-outline', label: 'Email', val: siteConfig.contactEmail || 'support@kammwale.in' },
                  { icon: 'location-outline', label: 'Head Office', val: siteConfig.contactAddress || 'Mumbai, Maharashtra' },
                  { icon: 'time-outline', label: 'Hours', val: siteConfig.contactHours || '7:00 AM – 10:00 PM Daily' },
                ].map((row, idx) => (
                  <View key={idx} style={styles.contactInfoRow}>
                    <View style={styles.contactIconCircle}>
                      <Ionicons name={row.icon as any} size={18} color={colors.orange} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.contactInfoLabel}>{row.label}</Text>
                      <Text style={styles.contactInfoVal}>{row.val}</Text>
                    </View>
                  </View>
                ))}
              </View>

              <View style={styles.infoCard}>
                <Text style={styles.cardHeading}>Send Us a Message</Text>
                <Text style={styles.inputLabel}>Your Name</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Full name"
                  placeholderTextColor={colors.textMuted}
                  value={cName}
                  onChangeText={setCName}
                />
                <Text style={styles.inputLabel}>Mobile Number or Email</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. 9876543210 or name@email.com"
                  placeholderTextColor={colors.textMuted}
                  value={cContact}
                  onChangeText={setCContact}
                />
                <Text style={styles.inputLabel}>Topic</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  {SUBJECTS.map((sub) => {
                    const active = cSubject === sub;
                    return (
                      <TouchableOpacity
                        key={sub}
                        style={[
                          styles.topicChip,
                          active && { backgroundColor: colors.navy, borderColor: colors.navy },
                        ]}
                        onPress={() => setCSubject(sub)}
                      >
                        <Text style={[styles.topicChipText, active && { color: '#fff' }]}>
                          {sub}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={styles.inputLabel}>Message</Text>
                <TextInput
                  style={[styles.input, { height: 84, paddingTop: 10, textAlignVertical: 'top' }]}
                  multiline
                  placeholder="Write your query..."
                  placeholderTextColor={colors.textMuted}
                  value={cMessage}
                  onChangeText={setCMessage}
                />

                {contactStatus && (
                  <View
                    style={[
                      styles.alertBox,
                      { backgroundColor: contactStatus.ok ? colors.successBg : colors.dangerBg },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: contactStatus.ok ? colors.success : colors.danger,
                      }}
                    >
                      {contactStatus.text}
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.submitContactBtn}
                  onPress={submitContactForm}
                  disabled={submittingContact}
                >
                  {submittingContact ? (
                    <SkeletonBox width={110} height={16} borderRadius={8} />
                  ) : (
                    <Text style={styles.submitContactBtnText}>Submit Inquiry</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ==================== PRIVACY POLICY PAGE ==================== */}
          {page === 'privacy' && (
            <View style={styles.infoCard}>
              <Text style={styles.eyebrow}>LEGAL & COMPLIANCE</Text>
              <Text style={styles.sectionTitle}>Privacy Policy</Text>
              <Text style={[styles.cardBody, { marginTop: 10, lineHeight: 22 }]}>
                {siteConfig.privacyPolicy}
              </Text>
            </View>
          )}

          {/* ==================== TERMS & CONDITIONS PAGE ==================== */}
          {page === 'terms' && (
            <View style={styles.infoCard}>
              <Text style={styles.eyebrow}>LEGAL & TERMS</Text>
              <Text style={styles.sectionTitle}>Terms & Conditions</Text>
              <Text style={[styles.cardBody, { marginTop: 10, lineHeight: 22 }]}>
                {siteConfig.termsConditions}
              </Text>
            </View>
          )}
        </View>

        {/* ==================== FOOTER ==================== */}
        <View style={styles.footer}>
          <View style={styles.footerInner}>
            <View style={{ flex: 1, minWidth: 220 }}>
              <Text style={styles.footerBrand}>Kamm Wale</Text>
              <Text style={styles.footerTagline}>
                Ghar ka har kaam, ek app mein. Trusted home repairs across India.
              </Text>
            </View>
            <View style={styles.footerLinks}>
              {[
                { id: 'home', label: 'Home' },
                { id: 'about', label: 'About' },
                { id: 'services', label: 'Services' },
                { id: 'small_repairs', label: 'Small Repairs' },
                { id: 'large_projects', label: 'Large Projects' },
                { id: 'how_it_works', label: 'How It Works' },
                { id: 'become_contractor', label: 'Become a Contractor' },
                { id: 'contact', label: 'Contact Us' },
                { id: 'privacy', label: 'Privacy Policy' },
                { id: 'terms', label: 'Terms & Conditions' },
              ].map((lnk) => (
                <TouchableOpacity key={lnk.id} onPress={() => setPage(lnk.id as PublicPage)}>
                  <Text style={styles.footerLink}>{lnk.label}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity onPress={() => onOpenLogin('customer')}>
                <Text style={[styles.footerLink, { color: colors.orange }]}>Login / Register</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => onOpenLogin('admin')}>
                <Text style={styles.footerLink}>Admin CMS</Text>
              </TouchableOpacity>
            </View>
          </View>
          <Text style={styles.copyText}>© 2026 Kamm Wale Home Services. All rights reserved.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

function createStyles(C: ThemePalette) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    navbar: {
      backgroundColor: C.card,
      borderBottomWidth: 1,
      borderColor: C.border,
      paddingHorizontal: 14,
      paddingVertical: 10,
      alignItems: 'center',
    },
    navInner: {
      width: '100%',
      maxWidth: 1120,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    brandLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
    logoWrap: {
      backgroundColor: '#FFFFFF',
      borderRadius: 8,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    logo: { width: 148, height: 42 },
    gpsPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 14,
    },
    navLinks: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    navLinkBtn: {
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 16,
      backgroundColor: C.cardAlt,
    },
    navLinkActive: { backgroundColor: C.navy },
    navLinkText: { fontSize: 12, fontWeight: '700', color: C.text },
    navActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 6,
    },
    iconPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 20,
      backgroundColor: C.cardAlt,
      borderWidth: 1,
      borderColor: C.border,
    },
    iconPillText: { fontSize: 12, fontWeight: '700', color: C.text },
    loginCta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: C.orange,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 20,
    },
    loginCtaText: { color: '#fff', fontSize: 12, fontWeight: '800' },
    scrollContent: { alignItems: 'center', flexGrow: 1 },
    pageContainer: {
      width: '100%',
      maxWidth: 1120,
      paddingHorizontal: 16,
      paddingVertical: 18,
      flex: 1,
    },
    heroCard: {
      backgroundColor: C.card,
      borderRadius: 20,
      padding: 20,
      borderWidth: 1,
      borderColor: C.border,
    },
    heroFlex: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, alignItems: 'center' },
    heroVisualWrap: {
      width: 340,
      maxWidth: '100%',
      position: 'relative',
      borderRadius: 16,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.cardAlt,
    },
    heroImg: { width: '100%', height: 215 },
    heroFloatBadge: {
      position: 'absolute',
      left: 10,
      bottom: 10,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: 'rgba(255,255,255,0.95)',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#E2E8F0',
    },
    heroFloatIcon: { width: 28, height: 28, borderRadius: 7 },
    heroBadge: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: C.navy,
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 20,
      marginBottom: 12,
    },
    heroBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
    heroTitle: { fontSize: 25, lineHeight: 33, fontWeight: '900', color: C.navy, marginBottom: 10 },
    heroSub: { fontSize: 14, lineHeight: 21, color: C.textMuted, marginBottom: 16 },
    heroCtaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
    primaryHeroBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: C.orange,
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderRadius: 12,
    },
    primaryHeroBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
    secondaryHeroBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: C.navyLight,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 12,
    },
    secondaryHeroBtnText: { color: C.navy, fontSize: 14, fontWeight: '800' },
    statsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      borderTopWidth: 1,
      borderColor: C.border,
      paddingTop: 14,
    },
    statBox: {
      flex: 1,
      minWidth: 130,
      backgroundColor: C.cardAlt,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: C.border,
    },
    statNum: { fontSize: 16, fontWeight: '900', color: C.orange },
    statLbl: { fontSize: 11, fontWeight: '600', color: C.textMuted, marginTop: 2 },
    bannerCard: { width: 270, borderRadius: 14, padding: 14, overflow: 'hidden' },
    bannerImg: { width: '100%', height: 112, borderRadius: 10, marginBottom: 9 },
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
    eyebrow: { fontSize: 11, fontWeight: '800', color: C.orange, letterSpacing: 1.1 },
    sectionTitle: { fontSize: 21, fontWeight: '900', color: C.navy, marginTop: 2, marginBottom: 6 },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
    linkMore: { fontSize: 12.5, fontWeight: '800', color: C.orange, marginTop: 8 },
    catChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 13,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: C.card,
      borderWidth: 1,
      borderColor: C.border,
    },
    catChipActive: { backgroundColor: C.navy, borderColor: C.navy },
    catChipText: { fontSize: 12, fontWeight: '700', color: C.text },
    gridWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    serviceCard: {
      flexGrow: 1,
      flexBasis: 270,
      maxWidth: 360,
      backgroundColor: C.card,
      borderRadius: 16,
      padding: 15,
      borderWidth: 1,
      borderColor: C.border,
    },
    srvImage: { width: '100%', height: 140, borderRadius: 10, marginBottom: 10 },
    srvHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    priceBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
    srvRating: { fontSize: 12, fontWeight: '800', color: '#F59E0B' },
    srvTitle: { fontSize: 15, fontWeight: '800', color: C.text },
    srvMeta: { fontSize: 11, color: C.textMuted, marginTop: 3 },
    srvInc: { fontSize: 11.5, color: C.textMuted, marginBottom: 2 },
    srvFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: 10,
      borderTopWidth: 1,
      borderColor: C.border,
    },
    srvPrice: { fontSize: 18, fontWeight: '900', color: C.navy },
    srvPriceNote: { fontSize: 10, color: C.textMuted },
    detailBtn: {
      backgroundColor: C.navyLight,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 8,
    },
    detailBtnText: { color: C.navy, fontSize: 12, fontWeight: '700' },
    srvBookBtn: {
      backgroundColor: C.orange,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
    },
    srvBookBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
    detailCard: {
      backgroundColor: C.card,
      borderRadius: 18,
      padding: 20,
      borderWidth: 1,
      borderColor: C.border,
    },
    backLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 },
    detailHeroImg: { width: '100%', height: 240, borderRadius: 14, marginBottom: 14 },
    sectionBannerImg: { width: '100%', height: 185, borderRadius: 14, marginVertical: 10 },
    detailMetaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
    twoCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
    threeCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    splitCard: {
      flex: 1,
      minWidth: 280,
      backgroundColor: C.card,
      borderRadius: 16,
      padding: 18,
      borderWidth: 1,
      borderColor: C.border,
    },
    infoCard: {
      flex: 1,
      minWidth: 280,
      backgroundColor: C.card,
      borderRadius: 16,
      padding: 18,
      borderWidth: 1,
      borderColor: C.border,
    },
    cardHeading: { fontSize: 16, fontWeight: '800', color: C.navy, marginBottom: 8 },
    cardBody: { fontSize: 13, lineHeight: 20, color: C.textMuted },
    stepNum: { fontSize: 22, fontWeight: '900', color: C.orange, marginBottom: 6 },
    contactInfoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 10,
      borderTopWidth: 1,
      borderColor: C.border,
    },
    contactIconCircle: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: C.orangeLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    contactInfoLabel: { fontSize: 11, fontWeight: '700', color: C.textMuted },
    contactInfoVal: { fontSize: 13, fontWeight: '700', color: C.text, marginTop: 1 },
    inputLabel: { fontSize: 12, fontWeight: '700', color: C.text, marginBottom: 4 },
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
    topicChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 16,
      backgroundColor: C.cardAlt,
      borderWidth: 1,
      borderColor: C.border,
    },
    topicChipText: { fontSize: 11, fontWeight: '700', color: C.text },
    alertBox: { padding: 10, borderRadius: 10, marginBottom: 10 },
    submitContactBtn: {
      backgroundColor: C.orange,
      paddingVertical: 13,
      borderRadius: 10,
      alignItems: 'center',
    },
    submitContactBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
    footer: {
      width: '100%',
      backgroundColor: C.card,
      borderTopWidth: 1,
      borderColor: C.border,
      paddingHorizontal: 16,
      paddingVertical: 20,
      marginTop: 20,
      alignItems: 'center',
    },
    footerInner: {
      width: '100%',
      maxWidth: 1120,
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 14,
      marginBottom: 10,
    },
    footerBrand: { fontSize: 18, fontWeight: '900', color: C.navy },
    footerTagline: { fontSize: 12, color: C.textMuted, marginTop: 2 },
    footerLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    footerLink: { fontSize: 12, fontWeight: '700', color: C.text },
    copyText: { fontSize: 11, color: C.textMuted },
  });
}
