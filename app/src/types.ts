export type UserRole = 'customer' | 'contractor' | 'self_contractor' | 'employee' | 'vendor' | 'admin';

export type AdminStaffRole =
  | 'super_admin'
  | 'operations_manager'
  | 'booking_executive'
  | 'contractor_manager'
  | 'site_supervisor'
  | 'accounts_manager'
  | 'customer_support';

export interface Address {
  id: string;
  label: string;
  houseFlat?: string;
  building?: string;
  streetArea?: string;
  city?: string;
  state?: string;
  fullAddress: string;
  pincode: string;
  lat: number;
  lng: number;
}

export type Gender = 'male' | 'female' | 'other';

export interface GeoLocation {
  lat: number;
  lng: number;
  city: string;
  pincode: string;
  fullAddress: string;
}

export interface User {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  adminStaffRole?: AdminStaffRole;
  staffTitle?: string;
  employeeId?: string;
  emergencyContact?: string;
  gender?: Gender;
  profilePic?: string;
  city: string;
  language: 'en' | 'hi';
  status: 'active' | 'blocked';
  plusMember?: boolean;
  referralCode?: string;
  walletCredits?: number;
  location?: GeoLocation | null;
  addresses?: Address[];
}

export interface TeamMember {
  id: string;
  name: string;
  phone: string;
  skill: string;
  idProof: string;
  rating?: number;
  gender?: Gender;
  profilePic?: string;
  adminNote?: string;
  active: boolean;
  busy?: boolean;
}

export interface PartnerDocument {
  id: string;
  docType: string;
  fileRef: string;
  verified: boolean;
}

export interface Partner {
  id: string;
  userId: string;
  type: 'team' | 'self' | 'employee' | 'vendor';
  businessName: string;
  ownerName: string;
  firstName?: string;
  middleName?: string;
  surname?: string;
  employeeId?: string;
  emergencyContact?: string;
  specialization?: string;
  teamSize?: number;
  vendorType?: 'material_supplier' | 'labour_provider' | 'specialist_service';
  submittedByPartnerId?: string;
  phone: string;
  gender?: Gender;
  profilePic?: string;
  city: string;
  categories: string[];
  experienceYears: number;
  serviceArea: { pincodes: string[]; radiusKm: number };
  rating: number;
  totalRatings: number;
  onlineStatus: boolean;
  approvalStatus: 'draft' | 'pending' | 'approved' | 'rejected';
  verificationStage?: 'uploaded' | 'verification_pending' | 'verified' | 'rejected' | 'expired' | 'resubmission_required';
  aadhaarConsent?: boolean;
  rejectionReason: string;
  policeVerified: boolean;
  commissionRate: number;
  cashCommissionOwed: number;
  lat: number;
  lng: number;
  detectedAddress?: string;
  documents: PartnerDocument[];
  bankAccount: {
    accountHolder: string;
    accountNo: string;
    ifsc: string;
    upi: string;
    verified: boolean;
  };
  teamMembers: TeamMember[];
}

export interface Category {
  id: string;
  name: string;
  nameHi: string;
  phase: number;
  active: boolean;
  icon: string;
  color: string;
  description: string;
}

export interface ServiceItem {
  id: string;
  categoryId: string;
  name: string;
  nameHi: string;
  description?: string;
  image?: string;
  pricingType: 'fixed' | 'quote';
  price: number;
  effectivePrice?: number;
  cityPrices?: Record<string, number>;
  durationMin: number;
  warrantyDays: number;
  included: string[];
  rating: number;
  reviewCount: number;
}

export interface ExtraPart {
  id: string;
  name: string;
  amount: number;
  type: 'part' | 'quote';
  status: 'pending' | 'approved' | 'declined';
}

export interface ChatMessage {
  id: string;
  senderRole: 'customer' | 'partner';
  senderName: string;
  text: string;
  timestamp: string;
}

export interface BookingQuotation {
  id: string;
  version: number;
  status: 'Draft' | 'Submitted' | 'Customer Review' | 'Accepted' | 'Rejected' | 'Revision Requested' | 'Approved' | 'Work Order Created';
  inspectionFee: number;
  labour: number;
  materials: number;
  equipment: number;
  transport: number;
  additionalCharges: number;
  discount: number;
  tax: number;
  total: number;
  notes?: string;
  variationNote?: string;
  createdBy?: string;
  createdAt?: string;
  approvedAt?: string;
  customerNote?: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  percent: number;
  amount: number;
  status: 'pending' | 'paid';
  paidAt?: string;
}

export interface MaterialRequest {
  id: string;
  itemName: string;
  qty: number;
  unit: string;
  estimatedCost: number;
  vendorId?: string;
  vendorName?: string;
  status: 'pending' | 'approved' | 'delivered' | 'rejected';
  requestedBy?: string;
  approvedBy?: string;
  createdAt?: string;
}

export interface Booking {
  id: string;
  code: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceId: string;
  serviceName: string;
  categoryId: string;
  pricingType: 'fixed' | 'quote';
  workSize?: 'small' | 'medium' | 'large';
  lifecycleStage?: string;
  statusHistory?: { status: string; timestamp: string; changedBy: string; role: string; note: string }[];
  inspection?: {
    scheduledDate?: string;
    inspectorName?: string;
    measurements?: string;
    siteNotes?: string;
    sitePhoto?: string;
    fee?: number;
    status?: string;
  } | null;
  quotations?: BookingQuotation[];
  milestones?: ProjectMilestone[];
  beforeWorkPhoto?: string;
  progressUpdates?: { id: string; stage: string; note: string; photo?: string; timestamp: string; by: string }[];
  materialRequests?: MaterialRequest[];
  qualityCheck?: { passed: boolean; inspectorName: string; notes: string; checkedAt: string } | null;
  address: Address;
  slotType: string;
  slotLabel: string;
  problemNotes: string;
  problemPhoto: string;
  problemVideo?: string;
  preferredPaymentMode?: 'online' | 'cash';
  afterWorkPhoto: string;
  status: string;
  partnerId: string | null;
  partnerName: string | null;
  partnerType: 'team' | 'self' | 'employee' | 'vendor' | null;
  assignedMemberId: string | null;
  assignedMemberName: string | null;
  startOtp: string;
  endOtp: string;
  basePrice: number;
  visitingFee: number;
  discount: number;
  couponCode: string;
  extraParts: ExtraPart[];
  totalAmount: number;
  paidAmount?: number;
  balanceAmount?: number;
  commissionAmount: number;
  partnerEarning: number;
  paymentMode: 'online' | 'cash' | null;
  paymentStatus: 'pending' | 'partial' | 'paid';
  rating: number | null;
  review: string;
  warrantyDays: number;
  workerLocation: { lat: number; lng: number };
  messages: ChatMessage[];
  createdAt: string;
  completedAt: string | null;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'flat' | 'percent';
  value: number;
  maxDiscount?: number;
  minOrder: number;
  active: boolean;
  label: string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  bgColor: string;
  imageUrl?: string;
  categoryId: string;
}

export interface SiteConfig {
  id: string;
  heroTagline: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  aboutTitle: string;
  aboutProblem: string;
  aboutSolution: string;
  aboutImage: string;
  smallRepairsTitle: string;
  smallRepairsSubtitle: string;
  largeProjectsTitle: string;
  largeProjectsSubtitle: string;
  howItWorksTitle: string;
  becomeContractorTitle: string;
  becomeContractorSubtitle: string;
  contactPhone: string;
  contactEmail: string;
  contactAddress: string;
  contactHours: string;
  privacyPolicy: string;
  termsConditions: string;
  otpExpiryMin?: number;
  otpMaxResends?: number;
  otpMaxAttempts?: number;
  defaultGstPercent?: number;
  defaultCommissionPercent?: number;
  inspectionFeeDefault?: number;
  inspectionFeeRefundable?: boolean;
  milestoneSplits?: number[];
  serviceableCities?: string[];
  cancellationPolicy?: string;
  warrantyTerms?: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  role: string;
  title: string;
  message: string;
  bookingId?: string;
  bookingCode?: string;
  read: boolean;
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  bookingId?: string;
  bookingCode: string;
  category: string;
  amount: number;
  description: string;
  status: string;
  createdBy: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface Complaint {
  id: string;
  bookingId: string | null;
  bookingCode: string;
  customerId: string;
  customerName: string;
  type: string;
  subject: string;
  description: string;
  status: 'open' | 'resolved';
  resolutionNote: string;
  refundAmount: number;
  createdAt: string;
}
