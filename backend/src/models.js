const mongoose = require('mongoose');

const { Schema } = mongoose;

const AddressSchema = new Schema(
  {
    id: String,
    label: String,
    houseFlat: String,
    building: String,
    streetArea: String,
    city: String,
    state: String,
    fullAddress: String,
    pincode: String,
    lat: Number,
    lng: Number,
  },
  { _id: false }
);

const CategorySchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: String,
    nameHi: String,
    phase: Number,
    active: Boolean,
    icon: String,
    color: String,
    description: String,
  },
  { versionKey: false }
);

const ServiceSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    categoryId: String,
    name: String,
    nameHi: String,
    description: String,
    image: String,
    pricingType: String,
    price: Number,
    cityPrices: Schema.Types.Mixed,
    durationMin: Number,
    warrantyDays: Number,
    included: [String],
    rating: Number,
    reviewCount: Number,
  },
  { versionKey: false }
);

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: String,
    phone: String,
    role: String,
    adminStaffRole: String,
    staffTitle: String,
    employeeId: String,
    emergencyContact: String,
    gender: String,
    profilePic: String,
    city: String,
    language: String,
    status: String,
    plusMember: Boolean,
    referralCode: String,
    walletCredits: Number,
    location: Schema.Types.Mixed,
    addresses: [AddressSchema],
    createdAt: String,
  },
  { versionKey: false }
);

const PartnerSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: String,
    type: String,
    businessName: String,
    ownerName: String,
    firstName: String,
    middleName: String,
    surname: String,
    employeeId: String,
    emergencyContact: String,
    specialization: String,
    teamSize: Number,
    vendorType: String,
    submittedByPartnerId: String,
    phone: String,
    gender: String,
    profilePic: String,
    city: String,
    categories: [String],
    experienceYears: Number,
    serviceArea: Schema.Types.Mixed,
    rating: Number,
    totalRatings: Number,
    onlineStatus: Boolean,
    approvalStatus: String,
    verificationStage: String,
    aadhaarConsent: Boolean,
    rejectionReason: String,
    policeVerified: Boolean,
    commissionRate: Number,
    cashCommissionOwed: Number,
    lat: Number,
    lng: Number,
    detectedAddress: String,
    documents: [Schema.Types.Mixed],
    bankAccount: Schema.Types.Mixed,
    teamMembers: [Schema.Types.Mixed],
  },
  { versionKey: false }
);

const BookingSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    code: String,
    customerId: String,
    customerName: String,
    customerPhone: String,
    serviceId: String,
    serviceName: String,
    categoryId: String,
    pricingType: String,
    address: Schema.Types.Mixed,
    slotType: String,
    slotLabel: String,
    problemNotes: String,
    problemPhoto: String,
    problemVideo: String,
    preferredPaymentMode: String,
    workSize: String,
    lifecycleStage: String,
    statusHistory: [Schema.Types.Mixed],
    inspection: Schema.Types.Mixed,
    quotations: [Schema.Types.Mixed],
    milestones: [Schema.Types.Mixed],
    beforeWorkPhoto: String,
    progressUpdates: [Schema.Types.Mixed],
    materialRequests: [Schema.Types.Mixed],
    qualityCheck: Schema.Types.Mixed,
    afterWorkPhoto: String,
    status: String,
    partnerId: String,
    partnerName: String,
    partnerType: String,
    assignedMemberId: String,
    assignedMemberName: String,
    startOtp: String,
    endOtp: String,
    basePrice: Number,
    visitingFee: Number,
    discount: Number,
    couponCode: String,
    extraParts: [Schema.Types.Mixed],
    totalAmount: Number,
    commissionAmount: Number,
    partnerEarning: Number,
    paymentMode: String,
    paymentStatus: String,
    paidAmount: Number,
    balanceAmount: Number,
    rating: Number,
    review: String,
    warrantyDays: Number,
    workerLocation: Schema.Types.Mixed,
    rejectedPartnerIds: [String],
    messages: [Schema.Types.Mixed],
    cancellationFee: Number,
    createdAt: String,
    completedAt: String,
  },
  { versionKey: false }
);

const PaymentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    bookingId: String,
    bookingCode: String,
    partnerId: String,
    amount: Number,
    serviceAndParts: Number,
    visitingFee: Number,
    commission: Number,
    partnerNet: Number,
    mode: String,
    paymentPhase: String,
    milestoneId: String,
    status: String,
    createdAt: String,
  },
  { versionKey: false }
);

const PayoutSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    partnerId: String,
    partnerName: String,
    amount: Number,
    period: String,
    status: String,
    utr: String,
    createdAt: String,
  },
  { versionKey: false }
);

const ComplaintSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    bookingId: String,
    bookingCode: String,
    customerId: String,
    customerName: String,
    type: String,
    subject: String,
    description: String,
    status: String,
    resolutionNote: String,
    refundAmount: Number,
    createdAt: String,
  },
  { versionKey: false }
);

const CouponSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    code: String,
    discountType: String,
    value: Number,
    maxDiscount: Number,
    minOrder: Number,
    active: Boolean,
    label: String,
  },
  { versionKey: false }
);

const BannerSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    title: String,
    subtitle: String,
    tag: String,
    bgColor: String,
    imageUrl: String,
    categoryId: String,
  },
  { versionKey: false }
);

const SiteConfigSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    heroTagline: String,
    heroTitle: String,
    heroSubtitle: String,
    heroImage: String,
    aboutTitle: String,
    aboutProblem: String,
    aboutSolution: String,
    aboutImage: String,
    smallRepairsTitle: String,
    smallRepairsSubtitle: String,
    largeProjectsTitle: String,
    largeProjectsSubtitle: String,
    howItWorksTitle: String,
    becomeContractorTitle: String,
    becomeContractorSubtitle: String,
    contactPhone: String,
    contactEmail: String,
    contactAddress: String,
    contactHours: String,
    privacyPolicy: String,
    termsConditions: String,
    otpExpiryMin: Number,
    otpMaxResends: Number,
    otpMaxAttempts: Number,
    defaultGstPercent: Number,
    defaultCommissionPercent: Number,
    inspectionFeeDefault: Number,
    inspectionFeeRefundable: Boolean,
    milestoneSplits: [Number],
    serviceableCities: [String],
    cancellationPolicy: String,
    warrantyTerms: String,
  },
  { versionKey: false }
);

const ExpenseSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    bookingId: String,
    bookingCode: String,
    category: String,
    amount: Number,
    description: String,
    status: String,
    createdBy: String,
    createdAt: String,
  },
  { versionKey: false }
);

const NotificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: String,
    role: String,
    title: String,
    message: String,
    bookingId: String,
    bookingCode: String,
    read: Boolean,
    createdAt: String,
  },
  { versionKey: false }
);

const AuditLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    actorId: String,
    actorName: String,
    actorRole: String,
    action: String,
    entityType: String,
    entityId: String,
    details: String,
    createdAt: String,
  },
  { versionKey: false }
);

const SosAlertSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    bookingId: String,
    bookingCode: String,
    triggeredByRole: String,
    triggeredByName: String,
    phone: String,
    note: String,
    status: String,
    createdAt: String,
  },
  { versionKey: false }
);

const ContactMessageSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: String,
    contact: String,
    subject: String,
    message: String,
    status: String,
    createdAt: String,
  },
  { versionKey: false }
);

module.exports = {
  Category: mongoose.model('Category', CategorySchema),
  Service: mongoose.model('Service', ServiceSchema),
  User: mongoose.model('User', UserSchema),
  Partner: mongoose.model('Partner', PartnerSchema),
  Booking: mongoose.model('Booking', BookingSchema),
  Payment: mongoose.model('Payment', PaymentSchema),
  Payout: mongoose.model('Payout', PayoutSchema),
  Complaint: mongoose.model('Complaint', ComplaintSchema),
  Coupon: mongoose.model('Coupon', CouponSchema),
  Banner: mongoose.model('Banner', BannerSchema),
  SosAlert: mongoose.model('SosAlert', SosAlertSchema),
  ContactMessage: mongoose.model('ContactMessage', ContactMessageSchema),
  SiteConfig: mongoose.model('SiteConfig', SiteConfigSchema),
  Expense: mongoose.model('Expense', ExpenseSchema),
  Notification: mongoose.model('Notification', NotificationSchema),
  AuditLog: mongoose.model('AuditLog', AuditLogSchema),
};
