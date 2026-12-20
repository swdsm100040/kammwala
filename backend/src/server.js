const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const fs = require('fs');
const http = require('http');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const { v4: uuidv4 } = require('uuid');
const { initStore, getDb, saveDb, resetDb } = require('./store');

const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'kamm-wale-dev-secret-2026';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const DEMO_OTP = process.env.DEMO_OTP || '1234';
const DEFAULT_CITY = process.env.DEFAULT_CITY || 'Mumbai';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: CORS_ORIGIN, methods: ['GET', 'POST', 'PUT', 'DELETE'] },
});

app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json({ limit: '5mb' }));

const webDistDir = path.join(__dirname, '..', '..', 'app', 'dist');
if (fs.existsSync(webDistDir)) {
  app.use(express.static(webDistDir));
}

// Temporary OTP store in memory
const otpStore = new Map();

function signToken(user) {
  return jwt.sign({ userId: user.id, role: user.role, phone: user.phone }, JWT_SECRET, {
    expiresIn: '30d',
  });
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const db = getDb();
    const user = db.users.find((u) => u.id === decoded.userId);
    if (!user) return res.status(401).json({ error: 'User not found' });
    if (user.status === 'blocked') return res.status(403).json({ error: 'Account blocked by admin' });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function getPartnerByUser(db, userId) {
  return db.partners.find((p) => p.userId === userId);
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findEligiblePartners(db, booking) {
  const addrLat = booking.address?.lat || 19.1363;
  const addrLng = booking.address?.lng || 72.8277;
  const rejected = new Set(booking.rejectedPartnerIds || []);

  return db.partners
    .filter((p) => {
      if (p.approvalStatus !== 'approved') return false;
      if (!p.onlineStatus) return false;
      if (rejected.has(p.id)) return false;
      if (!p.categories.includes(booking.categoryId)) return false;
      const user = db.users.find((u) => u.id === p.userId);
      if (user && user.status === 'blocked') return false;
      return true;
    })
    .map((p) => ({
      partner: p,
      distanceKm: Number(haversineKm(addrLat, addrLng, p.lat || 19.12, p.lng || 72.83).toFixed(1)),
    }))
    .sort((a, b) => {
      // Nearest + highest-rated online partner first
      const scoreA = a.distanceKm - (a.partner.rating || 4) * 1.5;
      const scoreB = b.distanceKm - (b.partner.rating || 4) * 1.5;
      return scoreA - scoreB;
    });
}

function recalcBookingTotals(booking, partnerCommissionRate = 0.15) {
  const approvedExtras = (booking.extraParts || [])
    .filter((ep) => ep.status === 'approved')
    .reduce((sum, ep) => sum + Number(ep.amount || 0), 0);
  const serviceSubtotal = Math.max(0, Number(booking.basePrice || 0) + approvedExtras - Number(booking.discount || 0));
  const visitingFee = Number(booking.visitingFee || 0);
  const totalAmount = serviceSubtotal + visitingFee;
  const commissionAmount = Math.round(serviceSubtotal * partnerCommissionRate);
  const partnerEarning = Math.max(0, serviceSubtotal - commissionAmount);

  booking.totalAmount = totalAmount;
  booking.commissionAmount = commissionAmount;
  booking.partnerEarning = partnerEarning;
}

function emitBookingUpdate(booking) {
  io.emit('booking:updated', booking);
}

const ADMIN_STAFF_ROLES = {
  super_admin: { title: 'Super Admin', permissions: ['all'] },
  operations_manager: {
    title: 'Operations Manager',
    permissions: ['overview', 'liveJobs', 'inspections', 'quotations', 'materials', 'quality'],
  },
  booking_executive: { title: 'Booking Executive', permissions: ['overview', 'liveJobs', 'customers'] },
  contractor_manager: {
    title: 'Contractor Manager',
    permissions: ['overview', 'kyc', 'vendors', 'catalog'],
  },
  site_supervisor: {
    title: 'Site Supervisor',
    permissions: ['overview', 'liveJobs', 'inspections', 'materials', 'quality'],
  },
  accounts_manager: {
    title: 'Accounts Manager',
    permissions: ['overview', 'finance', 'expenses', 'quotations'],
  },
  customer_support: {
    title: 'Customer Support',
    permissions: ['overview', 'finance', 'reports', 'customers'],
  },
};

function maskAadhaarText(str) {
  const digits = String(str || '').replace(/\D/g, '');
  if (digits.length >= 4) return `XXXX-XXXX-${digits.slice(-4)}`;
  return String(str || '');
}

function addNotification(db, { userId, role, title, message, bookingId = '', bookingCode = '' }) {
  db.notifications = db.notifications || [];
  const item = {
    id: `not-${uuidv4().slice(0, 8)}`,
    userId: userId || 'admin',
    role: role || 'customer',
    title,
    message,
    bookingId,
    bookingCode,
    read: false,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(item);
  io.emit('notification:new', item);
  return item;
}

function addAuditLog(db, actor, { action, entityType, entityId, details }) {
  db.auditLogs = db.auditLogs || [];
  db.auditLogs.unshift({
    id: `aud-${uuidv4().slice(0, 8)}`,
    actorId: actor?.id || 'system',
    actorName: actor?.name || 'System',
    actorRole: actor?.adminStaffRole || actor?.role || 'system',
    action,
    entityType,
    entityId,
    details,
    createdAt: new Date().toISOString(),
  });
}

function pushBookingStatus(booking, status, actor, note = '') {
  booking.lifecycleStage = status;
  booking.statusHistory = booking.statusHistory || [];
  booking.statusHistory.push({
    status,
    timestamp: new Date().toISOString(),
    changedBy: actor?.name || 'System',
    role: actor?.adminStaffRole || actor?.role || 'system',
    note,
  });
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'Kamm Wale API', timestamp: new Date().toISOString() });
});

// Public Contact Us endpoint (Landing Page)
app.post('/api/contact', async (req, res) => {
  const { name, contact, subject, message } = req.body;
  if (!name || !contact || !message) {
    return res.status(400).json({ error: 'Name, phone/email, and message are required' });
  }
  const db = getDb();
  db.contactMessages = db.contactMessages || [];
  const entry = {
    id: `cnt-${uuidv4().slice(0, 6)}`,
    name: String(name).trim(),
    contact: String(contact).trim(),
    subject: String(subject || 'General Inquiry').trim(),
    message: String(message).trim(),
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  db.contactMessages.unshift(entry);
  await saveDb();
  res.status(201).json({ contactMessage: entry });
});

app.get('/api/admin/contacts', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  res.json({ contacts: db.contactMessages || [] });
});

app.post('/api/admin/contacts/:id/resolve', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const item = (db.contactMessages || []).find((c) => c.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Inquiry not found' });
  item.status = 'resolved';
  await saveDb();
  res.json({ contactMessage: item });
});

// ==================== AUTH ====================
app.post('/api/auth/request-otp', (req, res) => {
  const { phone, employeeId, role } = req.body;
  const db = getDb();
  const cfg = (db.siteConfigs && db.siteConfigs[0]) || {};
  const maxResends = Number(cfg.otpMaxResends || 3);
  const expiryMin = Number(cfg.otpExpiryMin || 10);

  let targetPhone = phone;
  if (!targetPhone && employeeId) {
    const empUser = db.users.find(
      (u) => u.employeeId && u.employeeId.toUpperCase() === String(employeeId).trim().toUpperCase()
    );
    if (!empUser) return res.status(404).json({ error: `Employee ID ${employeeId} not found` });
    targetPhone = empUser.phone;
  }

  const cleanPhone = String(targetPhone || '').replace(/\D/g, '').slice(-10);
  if (cleanPhone.length !== 10) {
    return res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number (or Employee ID)' });
  }
  const key = `${cleanPhone}:${role || 'any'}`;
  const existing = otpStore.get(key) || { resends: 0, attempts: 0 };
  if (existing.resends >= maxResends) {
    return res.status(429).json({ error: `OTP resend limit (${maxResends}) reached. Try again later.` });
  }
  const otp = DEMO_OTP;
  otpStore.set(key, {
    otp,
    resends: existing.resends + 1,
    attempts: 0,
    expiresAt: Date.now() + expiryMin * 60 * 1000,
  });
  return res.json({
    ok: true,
    phone: cleanPhone,
    demoOtp: otp,
    expiryMin,
    message: `OTP sent (valid ${expiryMin} min, use ${otp} for demo testing)`,
  });
});

app.post('/api/auth/verify-otp', (req, res) => {
  const { phone, employeeId, otp, role, name, city, gender, profilePic, location, emergencyContact } = req.body;
  const db = getDb();
  const cfg = (db.siteConfigs && db.siteConfigs[0]) || {};
  const maxAttempts = Number(cfg.otpMaxAttempts || 5);

  let targetPhone = phone;
  if (!targetPhone && employeeId) {
    const empUser = db.users.find(
      (u) => u.employeeId && u.employeeId.toUpperCase() === String(employeeId).trim().toUpperCase()
    );
    if (empUser) targetPhone = empUser.phone;
  }

  const cleanPhone = String(targetPhone || '').replace(/\D/g, '').slice(-10);
  if (cleanPhone.length !== 10) {
    return res.status(400).json({ error: 'Valid 10-digit mobile number or Employee ID required' });
  }

  const key = `${cleanPhone}:${role || 'any'}`;
  const otpRec = otpStore.get(key);
  if (otpRec && otpRec.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'OTP expired. Please request a new OTP.' });
  }
  if (String(otp || '').trim() !== DEMO_OTP) {
    if (otpRec) {
      otpRec.attempts = (otpRec.attempts || 0) + 1;
      if (otpRec.attempts >= maxAttempts) {
        otpStore.delete(key);
        return res.status(429).json({ error: `Max failed attempts (${maxAttempts}) reached. Request a new OTP.` });
      }
    }
    return res.status(400).json({ error: `Invalid OTP. Use demo OTP ${DEMO_OTP}.` });
  }
  otpStore.delete(key);

  const targetRole = role || 'customer';
  let user = db.users.find((u) => u.phone === cleanPhone && u.role === targetRole);

  // Also allow admin login with 9999999999
  if (!user && targetRole === 'admin') {
    user = db.users.find((u) => u.role === 'admin');
    if (!user || cleanPhone !== user.phone) {
      return res.status(403).json({ error: 'Unauthorized admin mobile number (use 9999999999)' });
    }
  }

  const detectedCity = location?.city || city || DEFAULT_CITY;

  if (!user) {
    const newId = `usr-${uuidv4().slice(0, 8)}`;
    const generatedEmpId =
      targetRole === 'employee'
        ? employeeId || `KW-EMP-${String(db.partners.filter((p) => p.type === 'employee').length + 10)}`
        : undefined;
    user = {
      id: newId,
      name:
        name ||
        (targetRole === 'customer'
          ? 'New Customer'
          : targetRole === 'employee'
          ? 'KammWala Technician'
          : targetRole === 'vendor'
          ? 'New Vendor'
          : 'New Partner'),
      phone: cleanPhone,
      role: targetRole,
      employeeId: generatedEmpId,
      emergencyContact: emergencyContact || '',
      gender: gender || 'male',
      profilePic: profilePic || '',
      city: detectedCity,
      language: 'en',
      status: 'active',
      plusMember: false,
      referralCode: `KW${cleanPhone.slice(-4)}`,
      walletCredits: targetRole === 'customer' ? 50 : 0,
      location: location || null,
      addresses:
        targetRole === 'customer'
          ? [
              {
                id: `addr-${uuidv4().slice(0, 6)}`,
                label: location ? 'Current GPS' : 'Home',
                houseFlat: 'House 12',
                building: '',
                streetArea: 'Civil Lines',
                city: detectedCity,
                state: 'Maharashtra',
                fullAddress: location?.fullAddress || `Andheri West, ${detectedCity}`,
                pincode: location?.pincode || '400053',
                lat: location?.lat || 19.1363,
                lng: location?.lng || 72.8277,
              },
            ]
          : [],
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);

    if (['contractor', 'self_contractor', 'employee', 'vendor'].includes(targetRole)) {
      const pType =
        targetRole === 'contractor'
          ? 'team'
          : targetRole === 'employee'
          ? 'employee'
          : targetRole === 'vendor'
          ? 'vendor'
          : 'self';
      db.partners.push({
        id: `prt-${uuidv4().slice(0, 8)}`,
        userId: user.id,
        type: pType,
        businessName: name || (pType === 'employee' ? 'KammWala Field Technician' : 'My Service'),
        ownerName: name || 'Partner',
        employeeId: generatedEmpId,
        emergencyContact: emergencyContact || '',
        vendorType: pType === 'vendor' ? 'material_supplier' : undefined,
        phone: cleanPhone,
        gender: gender || 'male',
        profilePic: profilePic || '',
        city: detectedCity,
        categories: ['cat-electrician'],
        experienceYears: 2,
        serviceArea: { pincodes: [location?.pincode || '400053'], radiusKm: 10 },
        rating: 5.0,
        totalRatings: 0,
        onlineStatus: false,
        approvalStatus: 'draft',
        verificationStage: 'uploaded',
        aadhaarConsent: false,
        rejectionReason: '',
        policeVerified: false,
        commissionRate: pType === 'employee' ? 0 : 0.1,
        cashCommissionOwed: 0,
        lat: location?.lat || 19.136,
        lng: location?.lng || 72.828,
        detectedAddress: location?.fullAddress || '',
        documents: [],
        bankAccount: { accountHolder: '', accountNo: '', ifsc: '', upi: '', verified: false },
        teamMembers: [],
      });
    }
    saveDb();
  }

  if (user.status === 'blocked') {
    return res.status(403).json({ error: 'Account has been blocked by Admin.' });
  }

  const partner = getPartnerByUser(db, user.id) || null;
  const token = signToken(user);
  return res.json({ token, user, partner });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const db = getDb();
  const partner = getPartnerByUser(db, req.user.id) || null;
  res.json({ user: req.user, partner });
});

app.put('/api/auth/profile', authMiddleware, (req, res) => {
  const db = getDb();
  const { name, gender, profilePic, city, language, location } = req.body;
  if (name !== undefined) req.user.name = name;
  if (gender !== undefined) req.user.gender = gender;
  if (profilePic !== undefined) req.user.profilePic = profilePic;
  if (city !== undefined) req.user.city = city;
  if (language !== undefined) req.user.language = language;
  if (location !== undefined) {
    req.user.location = location;
    if (location?.city) req.user.city = location.city;
  }

  const partner = getPartnerByUser(db, req.user.id);
  if (partner) {
    if (name !== undefined) partner.ownerName = name;
    if (gender !== undefined) partner.gender = gender;
    if (profilePic !== undefined) partner.profilePic = profilePic;
    if (city !== undefined) partner.city = city;
    if (location?.lat && location?.lng) {
      partner.lat = location.lat;
      partner.lng = location.lng;
      partner.detectedAddress = location.fullAddress || partner.detectedAddress;
      if (location.city) partner.city = location.city;
    }
  }
  saveDb();
  res.json({ user: req.user, partner: partner || null });
});

// ==================== PUBLIC SITE CMS ====================
app.get('/api/site-config', (req, res) => {
  const db = getDb();
  res.json({
    siteConfig: (db.siteConfigs && db.siteConfigs[0]) || {},
    banners: db.banners || [],
  });
});

// ==================== CATALOG ====================
app.get('/api/catalog', (req, res) => {
  const db = getDb();
  const city = req.query.city || DEFAULT_CITY;
  const includeInactive = req.query.all === 'true';

  const categories = db.categories.filter((c) => includeInactive || c.active);
  const services = db.services.map((s) => ({
    ...s,
    effectivePrice: (s.cityPrices && s.cityPrices[city]) || s.price,
  }));

  res.json({
    categories,
    services,
    banners: db.banners,
    coupons: db.coupons.filter((c) => includeInactive || c.active),
  });
});

// ==================== CUSTOMER PROFILE & ADDRESSES ====================
app.put('/api/customer/profile', authMiddleware, (req, res) => {
  const db = getDb();
  const { name, city, language, plusMember } = req.body;
  if (name !== undefined) req.user.name = name;
  if (city !== undefined) req.user.city = city;
  if (language !== undefined) req.user.language = language;
  if (plusMember !== undefined) req.user.plusMember = Boolean(plusMember);
  saveDb();
  res.json({ user: req.user });
});

app.post('/api/customer/addresses', authMiddleware, (req, res) => {
  const db = getDb();
  const { label, houseFlat, building, streetArea, city, state, fullAddress, pincode, lat, lng } = req.body;
  const composed =
    fullAddress ||
    [houseFlat, building, streetArea, city, state, pincode].filter(Boolean).join(', ');
  if (!composed) return res.status(400).json({ error: 'Full address or address fields required' });
  const newAddr = {
    id: `addr-${uuidv4().slice(0, 6)}`,
    label: label || 'Home',
    houseFlat: houseFlat || '',
    building: building || '',
    streetArea: streetArea || '',
    city: city || req.user.city || DEFAULT_CITY,
    state: state || 'Maharashtra',
    fullAddress: composed,
    pincode: pincode || '400053',
    lat: Number(lat || 19.1363 + (Math.random() - 0.5) * 0.03),
    lng: Number(lng || 72.8277 + (Math.random() - 0.5) * 0.03),
  };
  req.user.addresses = req.user.addresses || [];
  req.user.addresses.push(newAddr);
  saveDb();
  res.json({ addresses: req.user.addresses, address: newAddr });
});

app.delete('/api/customer/addresses/:id', authMiddleware, (req, res) => {
  req.user.addresses = (req.user.addresses || []).filter((a) => a.id !== req.params.id);
  saveDb();
  res.json({ addresses: req.user.addresses });
});

// ==================== BOOKINGS & JOB LIFECYCLE ====================
app.get('/api/bookings', authMiddleware, (req, res) => {
  const db = getDb();
  let list = [];
  if (req.user.role === 'customer') {
    list = db.bookings.filter((b) => b.customerId === req.user.id);
  } else if (req.user.role === 'admin') {
    list = db.bookings;
  } else {
    const partner = getPartnerByUser(db, req.user.id);
    if (!partner) return res.json({ bookings: [], incoming: [] });
    const ownBookings = db.bookings.filter((b) => b.partnerId === partner.id);
    const incoming =
      partner.approvalStatus === 'approved' && partner.onlineStatus
        ? db.bookings.filter(
            (b) =>
              b.status === 'Searching partner' &&
              !b.partnerId &&
              partner.categories.includes(b.categoryId) &&
              !(b.rejectedPartnerIds || []).includes(partner.id)
          )
        : [];
    return res.json({
      bookings: ownBookings.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
      incoming,
    });
  }

  res.json({
    bookings: list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    incoming: [],
  });
});

app.get('/api/bookings/:id', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  res.json({ booking });
});

app.post('/api/bookings', authMiddleware, (req, res) => {
  const db = getDb();
  const {
    serviceId,
    addressId,
    slotType,
    slotLabel,
    problemNotes,
    problemPhoto,
    problemVideo,
    preferredPaymentMode,
    workSize,
    couponCode,
    useWallet,
  } = req.body;
  const service = db.services.find((s) => s.id === serviceId);
  if (!service) return res.status(400).json({ error: 'Selected service not found' });

  const address =
    (req.user.addresses || []).find((a) => a.id === addressId) || (req.user.addresses && req.user.addresses[0]);
  if (!address) return res.status(400).json({ error: 'Please add a service address first' });

  const cfg = (db.siteConfigs && db.siteConfigs[0]) || {};
  const city = req.user.city || DEFAULT_CITY;
  const basePrice = (service.cityPrices && service.cityPrices[city]) || service.price;
  const visitingFee = req.user.plusMember ? 0 : 39;

  let discount = 0;
  let appliedCoupon = '';
  if (couponCode) {
    const coupon = db.coupons.find((c) => c.code.toUpperCase() === couponCode.trim().toUpperCase() && c.active);
    if (coupon && basePrice >= (coupon.minOrder || 0)) {
      appliedCoupon = coupon.code;
      if (coupon.discountType === 'flat') discount = coupon.value;
      else discount = Math.min(coupon.maxDiscount || 150, Math.round((basePrice * coupon.value) / 100));
    }
  }
  if (useWallet && req.user.walletCredits > 0) {
    const walletUse = Math.min(req.user.walletCredits, Math.max(0, basePrice - discount));
    discount += walletUse;
    req.user.walletCredits -= walletUse;
  }

  const bookingNum = 1001 + db.bookings.length;
  const startOtp = String(Math.floor(1000 + Math.random() * 9000));
  const endOtp = String(Math.floor(1000 + Math.random() * 9000));

  const resolvedWorkSize =
    workSize || (service.pricingType === 'quote' ? 'large' : 'small');
  const initialTotal = Math.max(0, basePrice - discount) + visitingFee;

  const booking = {
    id: `bk-${uuidv4().slice(0, 8)}`,
    code: `KW-${bookingNum}`,
    customerId: req.user.id,
    customerName: req.user.name,
    customerPhone: req.user.phone,
    serviceId: service.id,
    serviceName: service.name,
    categoryId: service.categoryId,
    pricingType: service.pricingType,
    workSize: resolvedWorkSize,
    lifecycleStage: 'New',
    statusHistory: [
      {
        status: 'New',
        timestamp: new Date().toISOString(),
        changedBy: req.user.name,
        role: 'customer',
        note: `Submitted ${resolvedWorkSize} work request`,
      },
    ],
    inspection: null,
    quotations: [],
    milestones: [],
    beforeWorkPhoto: '',
    progressUpdates: [],
    materialRequests: [],
    qualityCheck: null,
    address,
    slotType: slotType || 'now',
    slotLabel: slotLabel || 'Now / within 60 min',
    problemNotes: problemNotes || '',
    problemPhoto: problemPhoto || '',
    problemVideo: problemVideo || '',
    preferredPaymentMode: preferredPaymentMode === 'cash' ? 'cash' : 'online',
    afterWorkPhoto: '',
    status: 'Searching partner',
    partnerId: null,
    partnerName: null,
    partnerType: null,
    assignedMemberId: null,
    assignedMemberName: null,
    startOtp,
    endOtp,
    basePrice,
    visitingFee,
    discount,
    couponCode: appliedCoupon,
    extraParts: [],
    totalAmount: initialTotal,
    paidAmount: 0,
    balanceAmount: initialTotal,
    commissionAmount: 0,
    partnerEarning: 0,
    paymentMode: null,
    paymentStatus: 'pending',
    rating: null,
    review: '',
    warrantyDays: service.warrantyDays || 15,
    workerLocation: { lat: address.lat - 0.018, lng: address.lng - 0.015 },
    rejectedPartnerIds: [],
    messages: [],
    createdAt: new Date().toISOString(),
    completedAt: null,
  };

  recalcBookingTotals(booking, (Number(cfg.defaultCommissionPercent || 15)) / 100);
  booking.balanceAmount = booking.totalAmount;
  db.bookings.unshift(booking);
  addNotification(db, {
    userId: req.user.id,
    role: 'customer',
    title: `Booking Received (${booking.code})`,
    message: `${booking.serviceName} (${resolvedWorkSize} job) is Under Review by KammWala Operations.`,
    bookingId: booking.id,
    bookingCode: booking.code,
  });
  saveDb();

  const candidates = findEligiblePartners(db, booking);
  io.emit('job:incoming', { booking, candidatePartnerIds: candidates.map((c) => c.partner.id) });
  emitBookingUpdate(booking);

  res.status(201).json({ booking, candidatesCount: candidates.length });
});

app.post('/api/bookings/:id/accept', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  if (booking.partnerId && booking.partnerId !== getPartnerByUser(db, req.user.id)?.id) {
    return res.status(409).json({ error: 'Job already accepted by another partner' });
  }
  const partner = getPartnerByUser(db, req.user.id);
  if (!partner || partner.approvalStatus !== 'approved') {
    return res.status(403).json({ error: 'Partner must be approved by Admin first' });
  }

  booking.partnerId = partner.id;
  booking.partnerName = partner.businessName || partner.ownerName;
  booking.partnerType = partner.type;
  booking.workerLocation = {
    lat: partner.lat || booking.address.lat - 0.015,
    lng: partner.lng || booking.address.lng - 0.012,
  };

  if (partner.type === 'team' && req.body.memberId) {
    const member = (partner.teamMembers || []).find((m) => m.id === req.body.memberId);
    if (member) {
      booking.assignedMemberId = member.id;
      booking.assignedMemberName = member.name;
      booking.status = 'Assigned';
    } else {
      booking.status = 'Accepted';
    }
  } else {
    booking.status = 'Accepted';
  }

  recalcBookingTotals(booking, partner.commissionRate || 0.15);
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking });
});

app.post('/api/bookings/:id/reject', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const partner = getPartnerByUser(db, req.user.id);
  if (!partner) return res.status(403).json({ error: 'Partner profile required' });

  booking.rejectedPartnerIds = booking.rejectedPartnerIds || [];
  if (!booking.rejectedPartnerIds.includes(partner.id)) {
    booking.rejectedPartnerIds.push(partner.id);
  }
  const remaining = findEligiblePartners(db, booking);
  if (remaining.length === 0 && (booking.rejectedPartnerIds.length >= 3 || remaining.length === 0)) {
    booking.status = 'No partner found';
  }
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking, remainingCount: remaining.length });
});

app.post('/api/bookings/:id/assign-member', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const partner = getPartnerByUser(db, req.user.id);
  if (!partner || partner.type !== 'team' || booking.partnerId !== partner.id) {
    return res.status(403).json({ error: 'Only assigned Contractor team can assign members' });
  }
  const member = (partner.teamMembers || []).find((m) => m.id === req.body.memberId);
  if (!member) return res.status(404).json({ error: 'Team member not found' });

  booking.assignedMemberId = member.id;
  booking.assignedMemberName = member.name;
  booking.status = 'Assigned';
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking });
});

app.post('/api/bookings/:id/status', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  const { status, otp, afterWorkPhoto } = req.body;
  const partner = getPartnerByUser(db, req.user.id);

  if (status === 'On the way') {
    booking.status = 'On the way';
    // Move simulated worker closer
    booking.workerLocation = {
      lat: (booking.workerLocation.lat + booking.address.lat) / 2,
      lng: (booking.workerLocation.lng + booking.address.lng) / 2,
    };
  } else if (status === 'Started') {
    if (String(otp || '').trim() !== booking.startOtp) {
      return res.status(400).json({ error: 'Invalid Start OTP. Ask customer for the 4-digit Start OTP.' });
    }
    booking.status = 'Started';
    booking.workerLocation = { lat: booking.address.lat, lng: booking.address.lng };
  } else if (status === 'Completed') {
    if (String(otp || '').trim() !== booking.endOtp) {
      return res.status(400).json({ error: 'Invalid End OTP. Ask customer for the 4-digit End OTP.' });
    }
    booking.status = 'Completed';
    booking.afterWorkPhoto = afterWorkPhoto || 'work_completed_photo.jpg';
    booking.completedAt = new Date().toISOString();
  } else if (status === 'Cancelled') {
    const afterLeave = ['On the way', 'Started'].includes(booking.status);
    booking.status = 'Cancelled';
    booking.cancellationFee = afterLeave ? 50 : 0;
  } else {
    return res.status(400).json({ error: 'Unsupported status transition' });
  }

  recalcBookingTotals(booking, partner?.commissionRate || 0.15);
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking });
});

// Extra parts or Inspection + Quote proposal
app.post('/api/bookings/:id/extra-parts', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const { name, amount, type } = req.body;
  if (!name || Number(amount) <= 0) {
    return res.status(400).json({ error: 'Item description and positive amount required' });
  }
  const part = {
    id: `ep-${uuidv4().slice(0, 6)}`,
    name,
    amount: Number(amount),
    type: type || 'part', // 'part' | 'quote'
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  booking.extraParts = booking.extraParts || [];
  booking.extraParts.push(part);
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking, part });
});

app.post('/api/bookings/:id/extra-parts/:partId/respond', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const part = (booking.extraParts || []).find((p) => p.id === req.params.partId);
  if (!part) return res.status(404).json({ error: 'Proposal not found' });

  const { action } = req.body; // 'approved' | 'declined'
  part.status = action === 'approved' ? 'approved' : 'declined';

  const partner = db.partners.find((p) => p.id === booking.partnerId);
  recalcBookingTotals(booking, partner?.commissionRate || 0.15);
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking });
});

// Payment (Online/Cash, supporting Inspection, Advance, Milestone, Partial & Final)
app.post('/api/bookings/:id/pay', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  const { mode, paymentPhase, milestoneId, amount } = req.body;
  const partner = db.partners.find((p) => p.id === booking.partnerId);
  if ((booking.quotations || []).every((q) => !['Approved', 'Work Order Created'].includes(q.status))) {
    recalcBookingTotals(booking, partner?.commissionRate || 0.15);
  }

  let payAmt = Number(amount || 0);
  if (milestoneId && Array.isArray(booking.milestones)) {
    const ms = booking.milestones.find((m) => m.id === milestoneId);
    if (ms) {
      payAmt = Number(ms.amount || 0);
      ms.status = 'paid';
      ms.paidAt = new Date().toISOString();
    }
  }
  const currentPaid = Number(booking.paidAmount || 0);
  const remaining = Math.max(0, Number(booking.totalAmount || 0) - currentPaid);
  if (payAmt <= 0 || paymentPhase === 'final' || !paymentPhase) {
    payAmt = remaining > 0 ? remaining : Number(booking.totalAmount || 0);
  }

  booking.paymentMode = mode === 'cash' ? 'cash' : 'online';
  booking.paidAmount = Math.min(Number(booking.totalAmount || payAmt), currentPaid + payAmt);
  booking.balanceAmount = Math.max(0, Number(booking.totalAmount || 0) - booking.paidAmount);

  if (booking.balanceAmount <= 0 || !paymentPhase || paymentPhase === 'final') {
    booking.paymentStatus = 'paid';
    booking.status = 'Paid';
    if (booking.lifecycleStage !== 'Closed') pushBookingStatus(booking, 'Completed', req.user, 'Full payment settled');
  } else {
    booking.paymentStatus = 'partial';
  }

  const ratio = booking.totalAmount > 0 ? payAmt / booking.totalAmount : 1;
  const commSlice = Math.round((booking.commissionAmount || 0) * ratio);
  const netSlice = Math.max(0, payAmt - commSlice);

  if (booking.paymentMode === 'cash' && partner) {
    partner.cashCommissionOwed = (partner.cashCommissionOwed || 0) + commSlice + (currentPaid === 0 ? booking.visitingFee : 0);
  }

  db.payments.unshift({
    id: `pay-${uuidv4().slice(0, 8)}`,
    bookingId: booking.id,
    bookingCode: booking.code,
    partnerId: booking.partnerId,
    amount: payAmt,
    serviceAndParts: Math.max(0, payAmt - (currentPaid === 0 ? booking.visitingFee : 0)),
    visitingFee: currentPaid === 0 ? booking.visitingFee : 0,
    commission: commSlice,
    partnerNet: netSlice,
    mode: booking.paymentMode,
    paymentPhase: paymentPhase || 'final',
    milestoneId: milestoneId || '',
    status: booking.paymentMode === 'online' ? 'settled' : 'cash_collected',
    createdAt: new Date().toISOString(),
  });

  addNotification(db, {
    userId: booking.customerId,
    role: 'customer',
    title: `Payment Recorded (${booking.code})`,
    message: `₹${payAmt} (${paymentPhase || 'final'}) paid via ${booking.paymentMode}. Balance: ₹${booking.balanceAmount}.`,
    bookingId: booking.id,
    bookingCode: booking.code,
  });
  addAuditLog(db, req.user, {
    action: 'BOOKING_PAYMENT',
    entityType: 'booking',
    entityId: booking.id,
    details: `${booking.code}: Paid ₹${payAmt} (${paymentPhase || 'final'}) via ${booking.paymentMode}`,
  });

  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking });
});

// Controlled Booking Lifecycle Transition (Section 9)
app.post('/api/bookings/:id/lifecycle', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const { stage, note } = req.body;
  if (!stage) return res.status(400).json({ error: 'Target lifecycle stage required' });

  pushBookingStatus(booking, stage, req.user, note || '');
  if (stage === 'Completed' && booking.status !== 'Paid' && booking.status !== 'Rated') booking.status = 'Completed';
  if (stage === 'Closed') booking.completedAt = booking.completedAt || new Date().toISOString();
  if (stage === 'Cancelled') booking.status = 'Cancelled';

  addNotification(db, {
    userId: booking.customerId,
    role: 'customer',
    title: `${booking.code}: ${stage}`,
    message: note || `Booking status updated to ${stage}.`,
    bookingId: booking.id,
    bookingCode: booking.code,
  });
  addAuditLog(db, req.user, {
    action: 'LIFECYCLE_CHANGE',
    entityType: 'booking',
    entityId: booking.id,
    details: `${booking.code} -> ${stage}${note ? ` (${note})` : ''}`,
  });
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking });
});

// Site Inspection Management (Section 8.2 / A13 / W19)
app.post('/api/bookings/:id/inspection', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const cfg = (db.siteConfigs && db.siteConfigs[0]) || {};
  const { scheduledDate, inspectorName, measurements, siteNotes, sitePhoto, fee, status } = req.body;

  booking.inspection = {
    ...(booking.inspection || {}),
    scheduledDate: scheduledDate || booking.inspection?.scheduledDate || 'Today, 4:00 PM',
    inspectorName: inspectorName || req.user.name,
    measurements: measurements !== undefined ? measurements : booking.inspection?.measurements || '',
    siteNotes: siteNotes !== undefined ? siteNotes : booking.inspection?.siteNotes || '',
    sitePhoto: sitePhoto !== undefined ? sitePhoto : booking.inspection?.sitePhoto || '',
    fee: fee !== undefined ? Number(fee) : Number(cfg.inspectionFeeDefault || 99),
    status: status || 'scheduled',
  };

  const nextStage = booking.inspection.status === 'completed' ? 'Quotation Pending' : 'Inspection Scheduled';
  pushBookingStatus(booking, nextStage, req.user, `Inspection ${booking.inspection.status}: ${booking.inspection.scheduledDate}`);
  addNotification(db, {
    userId: booking.customerId,
    role: 'customer',
    title: `Site Inspection (${booking.code})`,
    message: `Inspection ${booking.inspection.status} by ${booking.inspection.inspectorName} (${booking.inspection.scheduledDate}).`,
    bookingId: booking.id,
    bookingCode: booking.code,
  });
  addAuditLog(db, req.user, {
    action: 'INSPECTION_UPDATED',
    entityType: 'booking',
    entityId: booking.id,
    details: `${booking.code}: ${booking.inspection.status} by ${booking.inspection.inspectorName}`,
  });
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking });
});

// Versioned Inspection Quotation Creation (Section 10.3-10.4)
app.post('/api/bookings/:id/quotations', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const cfg = (db.siteConfigs && db.siteConfigs[0]) || {};

  const {
    inspectionFee = cfg.inspectionFeeDefault || 99,
    labour = 0,
    materials = 0,
    equipment = 0,
    transport = 0,
    additionalCharges = 0,
    discount = 0,
    gstPercent = cfg.defaultGstPercent || 18,
    notes = '',
    variationNote = '',
    submitToCustomer = true,
    customSplits,
  } = req.body;

  const subTotal =
    Number(inspectionFee) +
    Number(labour) +
    Number(materials) +
    Number(equipment) +
    Number(transport) +
    Number(additionalCharges) -
    Number(discount);
  const cleanSub = Math.max(0, subTotal);
  const tax = Math.round((cleanSub * Number(gstPercent)) / 100);
  const total = cleanSub + tax;

  booking.quotations = booking.quotations || [];
  const version = booking.quotations.length + 1;
  const quote = {
    id: `qt-${uuidv4().slice(0, 6)}`,
    version,
    status: submitToCustomer ? 'Customer Review' : 'Draft',
    inspectionFee: Number(inspectionFee),
    labour: Number(labour),
    materials: Number(materials),
    equipment: Number(equipment),
    transport: Number(transport),
    additionalCharges: Number(additionalCharges),
    discount: Number(discount),
    tax,
    total,
    notes,
    variationNote,
    createdBy: req.user.name,
    createdAt: new Date().toISOString(),
    customerNote: '',
  };
  booking.quotations.push(quote);

  if (submitToCustomer) {
    const splits =
      Array.isArray(customSplits) && customSplits.length > 0
        ? customSplits.map(Number)
        : cfg.milestoneSplits || [30, 40, 30];
    const labels = ['Advance & Prep', 'Mid-Work Stage', 'Final Handover & QA'];
    booking.milestones = splits.map((pct, i) => ({
      id: `ms-${i + 1}-${uuidv4().slice(0, 4)}`,
      title: labels[i] || `Milestone ${i + 1}`,
      percent: pct,
      amount: Math.round((total * pct) / 100),
      status: 'pending',
    }));
    pushBookingStatus(booking, 'Awaiting Approval', req.user, `Quotation v${version} (₹${total}) sent for approval`);
    addNotification(db, {
      userId: booking.customerId,
      role: 'customer',
      title: `Quotation v${version} Ready (${booking.code})`,
      message: `Review itemized quotation of ₹${total} and approve to start work.`,
      bookingId: booking.id,
      bookingCode: booking.code,
    });
  }

  addAuditLog(db, req.user, {
    action: 'QUOTATION_CREATED',
    entityType: 'booking',
    entityId: booking.id,
    details: `${booking.code}: Created Quotation v${version} (₹${total})`,
  });
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking, quote });
});

// Customer Quotation Approval / Revision / Rejection (C20)
app.post('/api/bookings/:id/quotations/:quoteId/respond', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const quote = (booking.quotations || []).find((q) => q.id === req.params.quoteId);
  if (!quote) return res.status(404).json({ error: 'Quotation not found' });

  const { action, customerNote } = req.body; // 'Accepted' | 'Revision Requested' | 'Rejected'
  quote.customerNote = customerNote || '';
  if (action === 'Accepted') {
    quote.status = 'Work Order Created';
    quote.approvedAt = new Date().toISOString();
    booking.totalAmount = quote.total;
    booking.balanceAmount = Math.max(0, quote.total - Number(booking.paidAmount || 0));
    const commPct = Number((db.siteConfigs?.[0]?.defaultCommissionPercent || 15)) / 100;
    booking.commissionAmount = Math.round(quote.total * commPct);
    booking.partnerEarning = Math.max(0, quote.total - booking.commissionAmount);
    pushBookingStatus(booking, 'Assigned', req.user, `Customer approved Quotation v${quote.version}; Work Order Created`);
  } else if (action === 'Revision Requested') {
    quote.status = 'Revision Requested';
    pushBookingStatus(booking, 'Quotation Pending', req.user, customerNote || 'Customer requested quotation revision');
  } else {
    quote.status = 'Rejected';
    pushBookingStatus(booking, 'Cancelled', req.user, customerNote || 'Quotation declined by customer');
  }

  addNotification(db, {
    userId: booking.partnerId ? db.partners.find((p) => p.id === booking.partnerId)?.userId || 'admin' : 'admin',
    role: 'contractor',
    title: `Quotation ${action} (${booking.code})`,
    message: `Customer ${action} Quotation v${quote.version}.`,
    bookingId: booking.id,
    bookingCode: booking.code,
  });
  addAuditLog(db, req.user, {
    action: 'QUOTATION_RESPONSE',
    entityType: 'booking',
    entityId: booking.id,
    details: `${booking.code}: Quotation v${quote.version} -> ${quote.status}`,
  });
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking });
});

// Workforce Progress Updates + Before/Progress/After Photos (W22-W23 / FR-014 / FR-015)
app.post('/api/bookings/:id/progress', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const { stage, note, photo, photoType } = req.body;

  if (photoType === 'before' && photo) booking.beforeWorkPhoto = photo;
  if (photoType === 'after' && photo) booking.afterWorkPhoto = photo;

  booking.progressUpdates = booking.progressUpdates || [];
  booking.progressUpdates.unshift({
    id: `prg-${uuidv4().slice(0, 6)}`,
    stage: stage || 'Work In Progress',
    note: note || '',
    photo: photo || '',
    timestamp: new Date().toISOString(),
    by: req.user.name,
  });

  if (!['Completed', 'Closed', 'Quality Check'].includes(booking.lifecycleStage)) {
    pushBookingStatus(booking, 'In Progress', req.user, stage || 'Progress photo/update added');
  }
  addNotification(db, {
    userId: booking.customerId,
    role: 'customer',
    title: `Work Update (${booking.code})`,
    message: `${stage || 'Progress update'}: ${note || 'Evidence photo uploaded'}`,
    bookingId: booking.id,
    bookingCode: booking.code,
  });
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking });
});

// Material Requests & Approval (W24 / A16 / FR-022)
app.post('/api/bookings/:id/materials', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const { itemName, qty, unit, estimatedCost, vendorId } = req.body;
  if (!itemName) return res.status(400).json({ error: 'Material name is required' });
  const vendor = vendorId ? db.partners.find((p) => p.id === vendorId) : null;

  booking.materialRequests = booking.materialRequests || [];
  const mat = {
    id: `mat-${uuidv4().slice(0, 6)}`,
    itemName,
    qty: Number(qty || 1),
    unit: unit || 'Units',
    estimatedCost: Number(estimatedCost || 0),
    vendorId: vendor ? vendor.id : '',
    vendorName: vendor ? vendor.businessName : 'KammWala Store / Market',
    status: 'pending',
    requestedBy: req.user.name,
    createdAt: new Date().toISOString(),
  };
  booking.materialRequests.push(mat);
  addAuditLog(db, req.user, {
    action: 'MATERIAL_REQUESTED',
    entityType: 'booking',
    entityId: booking.id,
    details: `${booking.code}: Requested ${mat.qty} ${mat.unit} ${mat.itemName} (₹${mat.estimatedCost})`,
  });
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking, material: mat });
});

app.post('/api/bookings/:id/materials/:matId/status', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const mat = (booking.materialRequests || []).find((m) => m.id === req.params.matId);
  if (!mat) return res.status(404).json({ error: 'Material request not found' });

  const { status } = req.body; // 'approved' | 'delivered' | 'rejected'
  mat.status = status || 'approved';
  mat.approvedBy = req.user.name;

  if (status === 'approved' && mat.estimatedCost > 0) {
    db.expenses = db.expenses || [];
    db.expenses.unshift({
      id: `exp-${uuidv4().slice(0, 6)}`,
      bookingId: booking.id,
      bookingCode: booking.code,
      category: 'material',
      amount: mat.estimatedCost,
      description: `${mat.qty} ${mat.unit} ${mat.itemName} (${mat.vendorName})`,
      status: 'approved',
      createdBy: req.user.name,
      createdAt: new Date().toISOString(),
    });
  }
  addAuditLog(db, req.user, {
    action: 'MATERIAL_STATUS_UPDATED',
    entityType: 'booking',
    entityId: booking.id,
    details: `${booking.code}: ${mat.itemName} -> ${mat.status}`,
  });
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking });
});

// Quality Check Gate (Section 7 #13 / A18)
app.post('/api/bookings/:id/quality-check', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const { passed, notes } = req.body;

  booking.qualityCheck = {
    passed: Boolean(passed),
    inspectorName: req.user.name,
    notes: notes || '',
    checkedAt: new Date().toISOString(),
  };
  pushBookingStatus(
    booking,
    passed ? 'Completed' : 'In Progress',
    req.user,
    passed ? `Quality Check Passed: ${notes || 'Approved'}` : `Rework required: ${notes || ''}`
  );
  addNotification(db, {
    userId: booking.customerId,
    role: 'customer',
    title: `Quality Check ${passed ? 'Passed' : 'Rework Scheduled'} (${booking.code})`,
    message: notes || (passed ? 'Work passed KammWala Quality Inspection.' : 'Site Supervisor requested minor fixes.'),
    bookingId: booking.id,
    bookingCode: booking.code,
  });
  addAuditLog(db, req.user, {
    action: 'QUALITY_CHECK',
    entityType: 'booking',
    entityId: booking.id,
    details: `${booking.code}: QA ${passed ? 'PASSED' : 'FAILED'} by ${req.user.name}`,
  });
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking });
});

app.post('/api/bookings/:id/rate', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  const rating = Math.min(5, Math.max(1, Number(req.body.rating || 5)));
  booking.rating = rating;
  booking.review = req.body.review || '';
  booking.status = 'Rated';

  const partner = db.partners.find((p) => p.id === booking.partnerId);
  if (partner) {
    const prevCount = partner.totalRatings || 0;
    const prevAvg = partner.rating || 5;
    partner.totalRatings = prevCount + 1;
    partner.rating = Number(((prevAvg * prevCount + rating) / partner.totalRatings).toFixed(2));
  }
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking });
});

app.post('/api/bookings/:id/messages', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const text = String(req.body.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Message cannot be empty' });

  const msg = {
    id: `msg-${uuidv4().slice(0, 6)}`,
    senderRole: req.user.role === 'customer' ? 'customer' : 'partner',
    senderName: req.user.name,
    text,
    timestamp: new Date().toISOString(),
  };
  booking.messages = booking.messages || [];
  booking.messages.push(msg);
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking, message: msg });
});

app.post('/api/bookings/:id/sos', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  const alert = {
    id: `sos-${uuidv4().slice(0, 6)}`,
    bookingId: booking ? booking.id : null,
    bookingCode: booking ? booking.code : 'GENERAL',
    triggeredByRole: req.user.role,
    triggeredByName: req.user.name,
    phone: req.user.phone,
    note: req.body.note || 'Emergency SOS triggered during active job',
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  db.sosAlerts.unshift(alert);
  saveDb();
  io.emit('sos:alert', alert);
  res.json({ alert });
});

// ==================== COMPLAINTS & WARRANTY ====================
app.get('/api/complaints', authMiddleware, (req, res) => {
  const db = getDb();
  const list =
    req.user.role === 'admin'
      ? db.complaints
      : db.complaints.filter((c) => c.customerId === req.user.id);
  res.json({ complaints: list });
});

app.post('/api/complaints', authMiddleware, (req, res) => {
  const db = getDb();
  const { bookingId, type, subject, description } = req.body;
  const booking = db.bookings.find((b) => b.id === bookingId);
  const complaint = {
    id: `cmp-${uuidv4().slice(0, 6)}`,
    bookingId: bookingId || null,
    bookingCode: booking ? booking.code : 'N/A',
    customerId: req.user.id,
    customerName: req.user.name,
    type: type || 'warranty',
    subject: subject || 'Service Warranty / Quality Issue',
    description: description || '',
    status: 'open',
    resolutionNote: '',
    refundAmount: 0,
    createdAt: new Date().toISOString(),
  };
  if (booking && type === 'dispute') booking.status = 'Disputed';
  db.complaints.unshift(complaint);
  saveDb();
  res.status(201).json({ complaint });
});

// ==================== PARTNER PORTAL ====================
app.put('/api/partner/onboarding', authMiddleware, (req, res) => {
  const db = getDb();
  const partner = getPartnerByUser(db, req.user.id);
  if (!partner) return res.status(404).json({ error: 'Partner profile not found' });

  const {
    businessName,
    ownerName,
    firstName,
    middleName,
    surname,
    employeeId,
    emergencyContact,
    specialization,
    teamSize,
    vendorType,
    aadhaarConsent,
    gender,
    profilePic,
    city,
    categories,
    experienceYears,
    pincodes,
    radiusKm,
    lat,
    lng,
    detectedAddress,
    documents,
    bankAccount,
  } = req.body;
  if (ownerName) {
    partner.ownerName = ownerName;
    req.user.name = ownerName;
  }
  if (firstName !== undefined) partner.firstName = firstName;
  if (middleName !== undefined) partner.middleName = middleName;
  if (surname !== undefined) partner.surname = surname;
  if (employeeId !== undefined) {
    partner.employeeId = employeeId;
    req.user.employeeId = employeeId;
  }
  if (emergencyContact !== undefined) {
    partner.emergencyContact = emergencyContact;
    req.user.emergencyContact = emergencyContact;
  }
  if (specialization !== undefined) partner.specialization = specialization;
  if (teamSize !== undefined) partner.teamSize = Number(teamSize);
  if (vendorType !== undefined) partner.vendorType = vendorType;
  if (aadhaarConsent !== undefined) partner.aadhaarConsent = Boolean(aadhaarConsent);
  if (gender !== undefined) {
    partner.gender = gender;
    req.user.gender = gender;
  }
  if (profilePic !== undefined) {
    partner.profilePic = profilePic;
    req.user.profilePic = profilePic;
  }
  if (businessName) partner.businessName = businessName;
  if (city) {
    partner.city = city;
    req.user.city = city;
  }
  if (lat !== undefined && lng !== undefined) {
    partner.lat = Number(lat);
    partner.lng = Number(lng);
  }
  if (detectedAddress !== undefined) partner.detectedAddress = detectedAddress;
  if (Array.isArray(categories) && categories.length > 0) partner.categories = categories;
  if (experienceYears !== undefined) partner.experienceYears = Number(experienceYears);
  if (pincodes || radiusKm) {
    partner.serviceArea = {
      pincodes: Array.isArray(pincodes)
        ? pincodes
        : String(pincodes || '400053')
            .split(',')
            .map((p) => p.trim())
            .filter(Boolean),
      radiusKm: Number(radiusKm || 10),
    };
  }
  if (Array.isArray(documents) && documents.length > 0) {
    partner.documents = documents.map((d) => ({
      ...d,
      fileRef: d.docType?.toLowerCase().includes('aadhaar') && /\d{8,12}/.test(d.fileRef || '')
        ? maskAadhaarText(d.fileRef)
        : d.fileRef,
    }));
  }
  if (bankAccount) partner.bankAccount = { ...partner.bankAccount, ...bankAccount };

  partner.approvalStatus = 'pending';
  partner.verificationStage = 'verification_pending';
  partner.rejectionReason = '';
  addAuditLog(db, req.user, {
    action: 'WORKFORCE_ONBOARDING_SUBMITTED',
    entityType: 'partner',
    entityId: partner.id,
    details: `${partner.businessName || partner.ownerName} submitted verification docs`,
  });
  saveDb();
  res.json({ partner, user: req.user });
});

// Vendors submitted by Prime Contractors (require mandatory KammWala approval)
app.get('/api/vendors', authMiddleware, (req, res) => {
  const db = getDb();
  const vendors = db.partners.filter((p) => p.type === 'vendor');
  res.json({ vendors });
});

app.post('/api/partner/vendors', authMiddleware, (req, res) => {
  const db = getDb();
  const prime = getPartnerByUser(db, req.user.id);
  const { businessName, ownerName, phone, vendorType, categories, city, docRef } = req.body;
  const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
  if (!businessName || cleanPhone.length !== 10) {
    return res.status(400).json({ error: 'Vendor business name and 10-digit mobile required' });
  }
  let vUser = db.users.find((u) => u.phone === cleanPhone && u.role === 'vendor');
  if (!vUser) {
    vUser = {
      id: `usr-vnd-${uuidv4().slice(0, 6)}`,
      name: ownerName || businessName,
      phone: cleanPhone,
      role: 'vendor',
      city: city || req.user.city || DEFAULT_CITY,
      language: 'en',
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    db.users.push(vUser);
  }
  const vendor = {
    id: `prt-vnd-${uuidv4().slice(0, 6)}`,
    userId: vUser.id,
    type: 'vendor',
    businessName,
    ownerName: ownerName || businessName,
    vendorType: vendorType || 'material_supplier',
    submittedByPartnerId: prime ? prime.id : req.user.id,
    phone: cleanPhone,
    city: city || req.user.city || DEFAULT_CITY,
    categories: Array.isArray(categories) && categories.length ? categories : ['cat-plumber'],
    experienceYears: 3,
    serviceArea: { pincodes: ['400053'], radiusKm: 15 },
    rating: 5.0,
    totalRatings: 0,
    onlineStatus: false,
    approvalStatus: 'pending',
    verificationStage: 'verification_pending',
    rejectionReason: '',
    policeVerified: false,
    commissionRate: 0.08,
    cashCommissionOwed: 0,
    lat: 19.136,
    lng: 72.828,
    documents: [{ id: `doc-${uuidv4().slice(0, 5)}`, docType: 'Business/Govt ID', fileRef: docRef || 'gst_license.pdf', verified: false }],
    bankAccount: { accountHolder: businessName, accountNo: '', ifsc: '', upi: '', verified: false },
    teamMembers: [],
  };
  db.partners.push(vendor);
  addAuditLog(db, req.user, {
    action: 'VENDOR_SUBMITTED',
    entityType: 'partner',
    entityId: vendor.id,
    details: `Prime partner submitted vendor ${businessName} for mandatory KammWala approval`,
  });
  saveDb();
  res.status(201).json({ vendor });
});

app.put('/api/partner/online', authMiddleware, (req, res) => {
  const db = getDb();
  const partner = getPartnerByUser(db, req.user.id);
  if (!partner) return res.status(404).json({ error: 'Partner profile not found' });
  if (partner.approvalStatus !== 'approved') {
    return res.status(403).json({ error: 'Only approved partners can go online' });
  }
  partner.onlineStatus = Boolean(req.body.online);
  saveDb();
  res.json({ partner });
});

app.post('/api/partner/team', authMiddleware, (req, res) => {
  const db = getDb();
  const partner = getPartnerByUser(db, req.user.id);
  if (!partner || partner.type !== 'team') {
    return res.status(403).json({ error: 'Only Contractor (Team) accounts have team members' });
  }
  const { name, phone, skill, idProof, rating, gender, profilePic } = req.body;
  if (!name || !phone) return res.status(400).json({ error: 'Name and phone are required' });
  const member = {
    id: `mem-${uuidv4().slice(0, 6)}`,
    name,
    phone,
    skill: skill || 'Electrician',
    idProof: idProof || '0000-0000-0000',
    rating: Number(rating || 4.8),
    gender: gender || 'male',
    profilePic: profilePic || '',
    adminNote: '',
    active: true,
    busy: false,
  };
  partner.teamMembers = partner.teamMembers || [];
  partner.teamMembers.push(member);
  saveDb();
  res.json({ teamMembers: partner.teamMembers, member });
});

app.put('/api/partner/team/:memberId', authMiddleware, (req, res) => {
  const db = getDb();
  const partner = getPartnerByUser(db, req.user.id);
  if (!partner || partner.type !== 'team') {
    return res.status(403).json({ error: 'Only Contractor (Team) accounts have team members' });
  }
  const member = (partner.teamMembers || []).find((m) => m.id === req.params.memberId);
  if (!member) return res.status(404).json({ error: 'Team member not found' });
  const { name, phone, skill, idProof, rating, active, gender, profilePic } = req.body;
  if (name !== undefined) member.name = name;
  if (phone !== undefined) member.phone = phone;
  if (skill !== undefined) member.skill = skill;
  if (idProof !== undefined) member.idProof = idProof;
  if (rating !== undefined) member.rating = Number(rating);
  if (active !== undefined) member.active = Boolean(active);
  if (gender !== undefined) member.gender = gender;
  if (profilePic !== undefined) member.profilePic = profilePic;
  saveDb();
  res.json({ teamMembers: partner.teamMembers, member });
});

app.delete('/api/partner/team/:memberId', authMiddleware, (req, res) => {
  const db = getDb();
  const partner = getPartnerByUser(db, req.user.id);
  if (!partner) return res.status(404).json({ error: 'Partner not found' });
  partner.teamMembers = (partner.teamMembers || []).filter((m) => m.id !== req.params.memberId);
  saveDb();
  res.json({ teamMembers: partner.teamMembers });
});

app.get('/api/partner/earnings', authMiddleware, (req, res) => {
  const db = getDb();
  const partner = getPartnerByUser(db, req.user.id);
  if (!partner) return res.status(404).json({ error: 'Partner not found' });

  const partnerBookings = db.bookings.filter((b) => b.partnerId === partner.id && b.paymentStatus === 'paid');
  const totalGross = partnerBookings.reduce((s, b) => s + (b.totalAmount - b.visitingFee), 0);
  const totalCommission = partnerBookings.reduce((s, b) => s + b.commissionAmount, 0);
  const totalNet = partnerBookings.reduce((s, b) => s + b.partnerEarning, 0);
  const payouts = db.payouts.filter((p) => p.partnerId === partner.id);

  // Team breakdown if contractor
  const teamReport = (partner.teamMembers || []).map((m) => {
    const jobs = partnerBookings.filter((b) => b.assignedMemberId === m.id);
    return {
      memberId: m.id,
      name: m.name,
      skill: m.skill,
      jobsCompleted: jobs.length,
      earnings: jobs.reduce((s, b) => s + b.partnerEarning, 0),
    };
  });

  const recentJobEarnings = partnerBookings.slice(0, 8).map((b) => ({
    code: b.code,
    serviceName: b.serviceName,
    earning: b.partnerEarning,
    commission: b.commissionAmount,
    totalAmount: b.totalAmount,
  }));

  res.json({
    summary: {
      jobsCompleted: partnerBookings.length,
      totalGross,
      totalCommission,
      totalNet,
      cashCommissionOwed: partner.cashCommissionOwed || 0,
      commissionRatePercent: Math.round((partner.commissionRate || 0.15) * 100),
    },
    payouts,
    teamReport,
    recentJobEarnings,
  });
});

app.post('/api/partner/settle-commission', authMiddleware, (req, res) => {
  const db = getDb();
  const partner = getPartnerByUser(db, req.user.id);
  if (!partner) return res.status(404).json({ error: 'Partner not found' });
  partner.cashCommissionOwed = 0;
  saveDb();
  res.json({ partner, message: 'Cash commission settled via UPI' });
});

// ==================== ADMIN PANEL ====================
app.get('/api/admin/overview', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const totalBookings = db.bookings.length;
  const completedBookings = db.bookings.filter((b) => ['Completed', 'Paid', 'Rated'].includes(b.status)).length;
  const cancelledBookings = db.bookings.filter((b) => b.status === 'Cancelled').length;
  const totalGmv = db.payments.reduce((s, p) => s + p.amount, 0);
  const platformRevenue = db.payments.reduce((s, p) => s + p.commission + p.visitingFee, 0);
  const pendingPartners = db.partners.filter((p) => p.approvalStatus === 'pending').length;
  const onlinePartners = db.partners.filter((p) => p.onlineStatus && p.approvalStatus === 'approved').length;
  const openComplaints = db.complaints.filter((c) => c.status === 'open').length;

  const topPartners = [...db.partners]
    .filter((p) => p.approvalStatus === 'approved')
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5);

  // Chart datasets for Admin Reports & Payouts
  const bookingsByCategory = db.categories
    .map((cat) => ({
      label: cat.name,
      count: db.bookings.filter((b) => b.categoryId === cat.id).length,
      revenue: db.bookings
        .filter((b) => b.categoryId === cat.id && b.paymentStatus === 'paid')
        .reduce((s, b) => s + b.totalAmount, 0),
    }))
    .filter((x) => x.count > 0 || x.revenue > 0);

  const statusNames = ['Searching partner', 'Accepted', 'Assigned', 'On the way', 'Started', 'Completed', 'Paid', 'Rated', 'Cancelled'];
  const bookingsByStatus = statusNames
    .map((st) => ({
      label: st,
      count: db.bookings.filter((b) => b.status === st).length,
    }))
    .filter((x) => x.count > 0);

  const workerReviews = db.bookings
    .filter((b) => b.rating != null)
    .map((b) => ({
      bookingId: b.id,
      bookingCode: b.code,
      serviceName: b.serviceName,
      customerName: b.customerName,
      partnerName: b.partnerName,
      workerName: b.assignedMemberName || b.partnerName,
      rating: b.rating,
      review: b.review,
      createdAt: b.completedAt || b.createdAt,
    }));

  res.json({
    kpis: {
      totalBookings,
      completedBookings,
      cancelledBookings,
      totalGmv,
      platformRevenue,
      pendingPartners,
      onlinePartners,
      openComplaints,
    },
    topPartners,
    workerReviews,
    chartData: {
      bookingsByCategory,
      bookingsByStatus,
      totalCommission: db.payments.reduce((s, p) => s + p.commission, 0),
      totalVisitingFees: db.payments.reduce((s, p) => s + p.visitingFee, 0),
      totalPartnerNet: db.payments.reduce((s, p) => s + p.partnerNet, 0),
      totalPayoutsPaid: db.payouts.reduce((s, p) => s + p.amount, 0),
      openComplaintsCount: openComplaints,
      resolvedComplaintsCount: db.complaints.filter((c) => c.status === 'resolved').length,
      activeCouponsCount: db.coupons.filter((c) => c.active).length,
    },
    sosAlerts: db.sosAlerts,
    payments: db.payments,
    payouts: db.payouts,
    expenses: db.expenses || [],
    auditLogs: (db.auditLogs || []).slice(0, 60),
    notifications: db.notifications || [],
    staffRoles: ADMIN_STAFF_ROLES,
  });
});

app.get('/api/notifications', authMiddleware, (req, res) => {
  const db = getDb();
  const list = (db.notifications || []).filter((n) =>
    req.user.role === 'admin' ? true : n.userId === req.user.id || n.role === req.user.role
  );
  res.json({ notifications: list, unreadCount: list.filter((n) => !n.read).length });
});

app.post('/api/notifications/read-all', authMiddleware, (req, res) => {
  const db = getDb();
  (db.notifications || []).forEach((n) => {
    if (req.user.role === 'admin' || n.userId === req.user.id || n.role === req.user.role) {
      n.read = true;
    }
  });
  saveDb();
  res.json({ ok: true });
});

app.post('/api/admin/switch-staff-role', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const { staffRole } = req.body;
  if (!ADMIN_STAFF_ROLES[staffRole]) return res.status(400).json({ error: 'Invalid staff role' });
  const db = getDb();
  req.user.adminStaffRole = staffRole;
  req.user.staffTitle = ADMIN_STAFF_ROLES[staffRole].title;
  addAuditLog(db, req.user, {
    action: 'STAFF_ROLE_SWITCH',
    entityType: 'user',
    entityId: req.user.id,
    details: `Switched active RBAC role to ${ADMIN_STAFF_ROLES[staffRole].title}`,
  });
  saveDb();
  res.json({
    user: req.user,
    staffRole,
    title: ADMIN_STAFF_ROLES[staffRole].title,
    permissions: ADMIN_STAFF_ROLES[staffRole].permissions,
  });
});

app.get('/api/admin/expenses', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  res.json({ expenses: getDb().expenses || [] });
});

app.post('/api/admin/expenses', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const { bookingCode, category, amount, description, status } = req.body;
  if (!amount || !description) return res.status(400).json({ error: 'Amount and description required' });
  const expense = {
    id: `exp-${uuidv4().slice(0, 6)}`,
    bookingId: '',
    bookingCode: bookingCode || 'OPS-GEN',
    category: category || 'material',
    amount: Number(amount),
    description,
    status: status || 'approved',
    createdBy: req.user.name,
    createdAt: new Date().toISOString(),
  };
  db.expenses = db.expenses || [];
  db.expenses.unshift(expense);
  addAuditLog(db, req.user, {
    action: 'EXPENSE_RECORDED',
    entityType: 'expense',
    entityId: expense.id,
    details: `Recorded ₹${expense.amount} (${expense.category}) - ${expense.description}`,
  });
  saveDb();
  res.status(201).json({ expense, expenses: db.expenses });
});

app.get('/api/admin/audit-logs', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  res.json({ auditLogs: (getDb().auditLogs || []).slice(0, 100) });
});

app.get('/api/admin/partners', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const canViewFullDocs = ['super_admin', 'contractor_manager', undefined].includes(req.user.adminStaffRole);
  const partners = db.partners.map((p) =>
    canViewFullDocs
      ? p
      : {
          ...p,
          documents: (p.documents || []).map((d) => ({
            ...d,
            fileRef: d.docType?.toLowerCase().includes('aadhaar') ? maskAadhaarText(d.fileRef) : d.fileRef,
          })),
          teamMembers: (p.teamMembers || []).map((m) => ({
            ...m,
            idProof: maskAadhaarText(m.idProof),
          })),
        }
  );
  res.json({ partners });
});

app.post('/api/admin/partners', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const {
    type,
    businessName,
    ownerName,
    phone,
    city,
    categories,
    aadhaar,
    upi,
    autoApprove,
    policeVerified,
  } = req.body;
  const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
  if (!ownerName || cleanPhone.length !== 10) {
    return res.status(400).json({ error: 'Owner name and valid 10-digit phone required' });
  }
  const role = type === 'self' ? 'self_contractor' : 'contractor';
  let user = db.users.find((u) => u.phone === cleanPhone && u.role === role);
  if (!user) {
    user = {
      id: `usr-${uuidv4().slice(0, 8)}`,
      name: ownerName,
      phone: cleanPhone,
      role,
      city: city || DEFAULT_CITY,
      language: 'en',
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
  }
  const partner = {
    id: `prt-${uuidv4().slice(0, 8)}`,
    userId: user.id,
    type: type === 'self' ? 'self' : 'team',
    businessName: businessName || `${ownerName} Services`,
    ownerName,
    phone: cleanPhone,
    city: city || DEFAULT_CITY,
    categories: Array.isArray(categories) && categories.length > 0 ? categories : ['cat-electrician'],
    experienceYears: 5,
    serviceArea: { pincodes: ['400053'], radiusKm: 12 },
    rating: 4.8,
    totalRatings: 0,
    onlineStatus: Boolean(autoApprove),
    approvalStatus: autoApprove ? 'approved' : 'pending',
    rejectionReason: '',
    policeVerified: Boolean(policeVerified),
    commissionRate: 0.15,
    cashCommissionOwed: 0,
    lat: 19.136,
    lng: 72.828,
    documents: [
      { id: `doc-${uuidv4().slice(0, 5)}`, docType: 'Aadhaar', fileRef: aadhaar || 'aadhaar_verified.jpg', verified: Boolean(autoApprove) },
    ],
    bankAccount: {
      accountHolder: ownerName,
      accountNo: 'XXXX-XXXX-0001',
      ifsc: 'SBIN0001001',
      upi: upi || `${cleanPhone}@upi`,
      verified: Boolean(autoApprove),
    },
    teamMembers: [],
  };
  db.partners.unshift(partner);
  saveDb();
  res.status(201).json({ partner });
});

app.post('/api/admin/partners/:id/team/:memberId/review', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const partner = db.partners.find((p) => p.id === req.params.id);
  if (!partner) return res.status(404).json({ error: 'Partner not found' });
  const member = (partner.teamMembers || []).find((m) => m.id === req.params.memberId);
  if (!member) return res.status(404).json({ error: 'Worker not found' });
  if (req.body.rating !== undefined) member.rating = Number(req.body.rating);
  if (req.body.adminNote !== undefined) member.adminNote = req.body.adminNote;
  if (req.body.active !== undefined) member.active = Boolean(req.body.active);
  saveDb();
  res.json({ partner, member });
});

app.post('/api/admin/partners/:id/verify', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const partner = db.partners.find((p) => p.id === req.params.id);
  if (!partner) return res.status(404).json({ error: 'Partner not found' });

  const { approvalStatus, verificationStage, rejectionReason, policeVerified, blocked } = req.body;
  if (verificationStage) {
    partner.verificationStage = verificationStage;
    if (verificationStage === 'verified') partner.approvalStatus = 'approved';
    else if (verificationStage === 'verification_pending') partner.approvalStatus = 'pending';
    else partner.approvalStatus = 'rejected';
  }
  if (approvalStatus) {
    partner.approvalStatus = approvalStatus;
    partner.verificationStage =
      verificationStage ||
      (approvalStatus === 'approved' ? 'verified' : approvalStatus === 'pending' ? 'verification_pending' : 'rejected');
    partner.rejectionReason =
      approvalStatus === 'rejected' ? rejectionReason || 'Document verification failed' : '';
    if (approvalStatus === 'approved') {
      partner.documents = (partner.documents || []).map((d) => ({ ...d, verified: true }));
      partner.bankAccount.verified = true;
    }
  }
  if (policeVerified !== undefined) partner.policeVerified = Boolean(policeVerified);
  if (blocked !== undefined) {
    const user = db.users.find((u) => u.id === partner.userId);
    if (user) user.status = blocked ? 'blocked' : 'active';
    if (blocked) partner.onlineStatus = false;
  }
  addNotification(db, {
    userId: partner.userId,
    role: partner.type === 'employee' ? 'employee' : partner.type === 'vendor' ? 'vendor' : 'contractor',
    title: `KYC Status: ${partner.verificationStage || partner.approvalStatus}`,
    message: partner.rejectionReason || `Your profile verification stage is now ${partner.verificationStage || partner.approvalStatus}.`,
  });
  addAuditLog(db, req.user, {
    action: 'WORKFORCE_VERIFIED',
    entityType: 'partner',
    entityId: partner.id,
    details: `${partner.businessName || partner.ownerName} -> ${partner.verificationStage || partner.approvalStatus}`,
  });
  saveDb();
  res.json({ partner });
});

app.get('/api/admin/customers', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  res.json({ customers: db.users.filter((u) => u.role === 'customer') });
});

app.post('/api/admin/customers/:id/block', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  user.status = req.body.blocked ? 'blocked' : 'active';
  saveDb();
  res.json({ user });
});

app.post('/api/admin/categories', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const { name, description, phase, icon, color } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Category name is required' });
  const existing = db.categories.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
  if (existing) return res.json({ category: existing });
  const category = {
    id: `cat-${uuidv4().slice(0, 6)}`,
    name: name.trim(),
    nameHi: name.trim(),
    phase: Number(phase || 1),
    active: true,
    icon: icon || 'construct',
    color: color || '#F96302',
    description: description || `${name.trim()} home services`,
  };
  db.categories.push(category);
  saveDb();
  res.status(201).json({ category });
});

app.put('/api/admin/categories/:id', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const cat = db.categories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Category not found' });
  if (req.body.active !== undefined) cat.active = Boolean(req.body.active);
  if (req.body.name) cat.name = req.body.name;
  saveDb();
  res.json({ category: cat });
});

app.post('/api/admin/services', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const {
    categoryId,
    categoryName,
    name,
    description,
    image,
    price,
    pricingType,
    durationMin,
    warrantyDays,
    included,
    city,
  } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Service name is required' });

  let resolvedCat = db.categories.find((c) => c.id === categoryId);
  if (!resolvedCat && categoryName) {
    const typed = categoryName.trim();
    resolvedCat = db.categories.find((c) => c.name.toLowerCase().includes(typed.toLowerCase()));
    if (!resolvedCat) {
      resolvedCat = {
        id: `cat-${uuidv4().slice(0, 6)}`,
        name: typed,
        nameHi: typed,
        phase: 1,
        active: true,
        icon: 'construct',
        color: '#F96302',
        description: `${typed} home services`,
      };
      db.categories.push(resolvedCat);
    }
  }
  if (!resolvedCat) resolvedCat = db.categories[0];

  const base = Number(price || 199);
  const targetCity = city || DEFAULT_CITY;
  const srv = {
    id: `srv-${uuidv4().slice(0, 6)}`,
    categoryId: resolvedCat.id,
    name: name.trim(),
    nameHi: name.trim(),
    description: description || `${name.trim()} by verified Kamm Wale specialist`,
    image: image || '',
    pricingType: pricingType === 'quote' ? 'quote' : 'fixed',
    price: base,
    cityPrices: { Mumbai: base, Pune: base, Delhi: base, Bengaluru: base, [targetCity]: base },
    durationMin: Number(durationMin || 45),
    warrantyDays: Number(warrantyDays || 15),
    included: Array.isArray(included) && included.length > 0
      ? included
      : ['Verified technician visit', 'Standard tool & safety check'],
    rating: 4.8,
    reviewCount: 1,
  };
  db.services.unshift(srv);
  saveDb();
  res.status(201).json({ service: srv, category: resolvedCat });
});

app.post('/api/admin/bookings', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const { customerName, customerPhone, fullAddress, pincode, serviceId, slotLabel, partnerId, problemNotes } = req.body;
  const service = db.services.find((s) => s.id === serviceId) || db.services[0];
  if (!service) return res.status(400).json({ error: 'No service available' });

  const partner = partnerId ? db.partners.find((p) => p.id === partnerId) : null;
  const bookingNum = 1001 + db.bookings.length;
  const startOtp = String(Math.floor(1000 + Math.random() * 9000));
  const endOtp = String(Math.floor(1000 + Math.random() * 9000));
  const booking = {
    id: `bk-${uuidv4().slice(0, 8)}`,
    code: `KW-${bookingNum}`,
    customerId: 'usr-cust-1',
    customerName: customerName || 'Walk-in Customer',
    customerPhone: customerPhone || '9876543210',
    serviceId: service.id,
    serviceName: service.name,
    categoryId: service.categoryId,
    pricingType: service.pricingType,
    address: {
      id: `addr-${uuidv4().slice(0, 5)}`,
      label: 'Admin Dispatch',
      fullAddress: fullAddress || 'Andheri West, Mumbai',
      pincode: pincode || '400053',
      lat: 19.1363,
      lng: 72.8277,
    },
    slotType: 'now',
    slotLabel: slotLabel || 'Now / within 60 min',
    problemNotes: problemNotes || 'Created by Admin Dispatch',
    problemPhoto: '',
    afterWorkPhoto: '',
    status: partner ? 'Accepted' : 'Searching partner',
    partnerId: partner ? partner.id : null,
    partnerName: partner ? partner.businessName || partner.ownerName : null,
    partnerType: partner ? partner.type : null,
    assignedMemberId: null,
    assignedMemberName: null,
    startOtp,
    endOtp,
    basePrice: service.price,
    visitingFee: 39,
    discount: 0,
    couponCode: '',
    extraParts: [],
    totalAmount: service.price + 39,
    commissionAmount: 0,
    partnerEarning: 0,
    paymentMode: null,
    paymentStatus: 'pending',
    rating: null,
    review: '',
    warrantyDays: service.warrantyDays || 15,
    workerLocation: { lat: 19.13, lng: 72.83 },
    rejectedPartnerIds: [],
    messages: [],
    createdAt: new Date().toISOString(),
    completedAt: null,
  };
  recalcBookingTotals(booking, partner?.commissionRate || 0.15);
  db.bookings.unshift(booking);
  saveDb();
  emitBookingUpdate(booking);
  res.status(201).json({ booking });
});

app.put('/api/admin/services/:id', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const srv = db.services.find((s) => s.id === req.params.id);
  if (!srv) return res.status(404).json({ error: 'Service not found' });
  const { price, city, cityPrice, pricingType, name, description, image, durationMin, warrantyDays } = req.body;
  if (price !== undefined) srv.price = Number(price);
  if (city && cityPrice !== undefined) {
    srv.cityPrices = srv.cityPrices || {};
    srv.cityPrices[city] = Number(cityPrice);
  }
  if (pricingType) srv.pricingType = pricingType;
  if (name) srv.name = name;
  if (description !== undefined) srv.description = description;
  if (image !== undefined) srv.image = image;
  if (durationMin !== undefined) srv.durationMin = Number(durationMin);
  if (warrantyDays !== undefined) srv.warrantyDays = Number(warrantyDays);
  saveDb();
  res.json({ service: srv });
});

app.delete('/api/admin/services/:id', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  db.services = db.services.filter((s) => s.id !== req.params.id);
  saveDb();
  res.json({ ok: true });
});

app.put('/api/admin/site-config', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  db.siteConfigs = db.siteConfigs || [{ id: 'main' }];
  db.siteConfigs[0] = { ...db.siteConfigs[0], ...req.body, id: 'main' };
  saveDb();
  res.json({ siteConfig: db.siteConfigs[0] });
});

app.post('/api/admin/banners', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const { title, subtitle, tag, bgColor, imageUrl, categoryId } = req.body;
  if (!title) return res.status(400).json({ error: 'Banner title is required' });
  const banner = {
    id: `ban-${uuidv4().slice(0, 6)}`,
    title,
    subtitle: subtitle || '',
    tag: tag || 'OFFER',
    bgColor: bgColor || '#0B3B82',
    imageUrl: imageUrl || '',
    categoryId: categoryId || 'cat-electrician',
  };
  db.banners.unshift(banner);
  saveDb();
  res.status(201).json({ banner, banners: db.banners });
});

app.put('/api/admin/banners/:id', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const ban = db.banners.find((b) => b.id === req.params.id);
  if (!ban) return res.status(404).json({ error: 'Banner not found' });
  Object.assign(ban, req.body, { id: ban.id });
  saveDb();
  res.json({ banner: ban, banners: db.banners });
});

app.delete('/api/admin/banners/:id', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  db.banners = db.banners.filter((b) => b.id !== req.params.id);
  saveDb();
  res.json({ ok: true, banners: db.banners });
});

app.post('/api/admin/bookings/:id/manual-assign', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const partner = db.partners.find((p) => p.id === req.body.partnerId);
  if (!partner) return res.status(404).json({ error: 'Partner not found' });

  booking.partnerId = partner.id;
  booking.partnerName = partner.businessName || partner.ownerName;
  booking.partnerType = partner.type;
  booking.status = 'Accepted';
  pushBookingStatus(booking, 'Assigned', req.user, `Operations manually assigned ${booking.partnerName}`);
  recalcBookingTotals(booking, partner.commissionRate || 0.15);
  addNotification(db, {
    userId: partner.userId,
    role: partner.type === 'employee' ? 'employee' : 'contractor',
    title: `Job Assigned (${booking.code})`,
    message: `${booking.serviceName} at ${booking.address?.fullAddress}`,
    bookingId: booking.id,
    bookingCode: booking.code,
  });
  addAuditLog(db, req.user, {
    action: 'MANUAL_ASSIGN',
    entityType: 'booking',
    entityId: booking.id,
    details: `${booking.code} assigned to ${booking.partnerName}`,
  });
  saveDb();
  emitBookingUpdate(booking);
  res.json({ booking });
});

app.post('/api/admin/complaints/:id/resolve', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const cmp = db.complaints.find((c) => c.id === req.params.id);
  if (!cmp) return res.status(404).json({ error: 'Complaint not found' });
  cmp.status = 'resolved';
  cmp.resolutionNote = req.body.resolutionNote || 'Resolved by Support Team';
  cmp.refundAmount = Number(req.body.refundAmount || 0);
  saveDb();
  res.json({ complaint: cmp });
});

app.post('/api/admin/payouts/run', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const created = [];
  db.partners
    .filter((p) => p.approvalStatus === 'approved')
    .forEach((p) => {
      const po = {
        id: `po-${uuidv4().slice(0, 6)}`,
        partnerId: p.id,
        partnerName: p.businessName || p.ownerName,
        amount: Math.max(500, 1200 - (p.cashCommissionOwed || 0)),
        period: 'Weekly Auto-Settlement',
        status: 'paid',
        utr: `UTR${Math.floor(100000000 + Math.random() * 899999999)}`,
        createdAt: new Date().toISOString(),
      };
      p.cashCommissionOwed = 0;
      db.payouts.unshift(po);
      created.push(po);
    });
  saveDb();
  res.json({ payouts: created });
});

app.post('/api/admin/coupons', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  const { code, discountType, value, minOrder, label } = req.body;
  if (!code || !value) return res.status(400).json({ error: 'Code and value required' });
  const coupon = {
    id: `cpn-${uuidv4().slice(0, 6)}`,
    code: code.toUpperCase().trim(),
    discountType: discountType || 'flat',
    value: Number(value),
    minOrder: Number(minOrder || 0),
    active: true,
    label: label || `₹${value} OFF`,
  };
  db.coupons.unshift(coupon);
  saveDb();
  res.json({ coupon });
});

app.delete('/api/admin/coupons/:id', authMiddleware, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  const db = getDb();
  db.coupons = db.coupons.filter((c) => c.id !== req.params.id);
  saveDb();
  res.json({ ok: true });
});

app.post('/api/dev/reset', async (req, res) => {
  const db = await resetDb();
  res.json({ ok: true, categories: db.categories.length, partners: db.partners.length });
});

io.on('connection', (socket) => {
  socket.on('ping', () => socket.emit('pong'));
});

initStore()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Kamm Wale Backend listening on http://localhost:${PORT} (MongoDB Mongoose active)`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err);
    process.exit(1);
  });
