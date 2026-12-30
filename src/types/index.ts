export type PageRoute =
  | 'home'
  | 'about'
  | 'shop'
  | 'services'
  | 'formations'
  | 'projects'
  | 'news'
  | 'pricing'
  | 'guides'
  | 'faq'
  | 'contact'
  | 'order'
  | 'tracking'
  | 'login'
  | 'admin'
  | 'accounting';

export type ProductCategory =
  | 'ordinateurs'
  | 'impression_consommables'
  | 'accessoires'
  | 'equipements_peripheriques';

export type StockStatus = 'disponible' | 'stock_limite' | 'sur_commande' | 'indisponible';

export type RevenueCategory = 'materiel' | 'prestation' | 'formation' | 'autre';

export type AppUserRole = 'admin' | 'comptable';

export interface AuthUser {
  id: string;
  phone: string;
  displayName: string;
  role: AppUserRole;
  canAccessAccounting: boolean;
  mustChangePassword?: boolean;
  source?: 'env' | 'store';
}

export interface ManagedUserItem {
  id: string;
  phone: string;
  displayName: string;
  role: AppUserRole;
  canAccessAccounting: boolean;
  active: boolean;
  source: 'env' | 'store';
  createdAt?: string;
}

export type OrderStatus =
  | 'recue'
  | 'a_preciser'
  | 'devis_envoye'
  | 'en_attente_validation'
  | 'en_cours'
  | 'prete'
  | 'livree'
  | 'annulee';

export type RegistrationStatus =
  | 'recue'
  | 'a_confirmer'
  | 'confirmee'
  | 'en_cours'
  | 'terminee'
  | 'annulee';

export type QuoteStatus = 'brouillon' | 'envoye' | 'accepte' | 'refuse' | 'expire';

export type InvoiceStatus =
  | 'brouillon'
  | 'emise'
  | 'payee'
  | 'partiellement_payee'
  | 'impayee'
  | 'annulee'
  | 'remboursee';

export type PaymentMethod = 'especes' | 'mobile_money' | 'virement' | 'autre' | 'differe';
export type SettledPaymentMethod = 'especes' | 'mobile_money' | 'virement' | 'autre';

export type ExpenseCategory =
  | 'fournitures'
  | 'stock_materiel'
  | 'transport'
  | 'maintenance'
  | 'achats'
  | 'fonctionnement'
  | 'autres';

export type StaffRoleType =
  | 'super_admin'
  | 'admin'
  | 'responsable_formations'
  | 'responsable_prestations';

export interface SiteSettings {
  officialName: string;
  commercialName: string;
  slogan: string;
  phone: string;
  whatsapp?: string;
  email: string;
  address?: string;
  city?: string;
  hours?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  linkedinUrl?: string;
  aboutMission?: string;
  aboutVision?: string;
  aboutCommitment?: string;
  updatedAt?: unknown;
}

export interface AccountingSettings {
  legalEntity: string;
  taxIdIfu?: string;
  rccm?: string;
  bankDetails?: string;
  mobileMoneyInfo?: string;
  initialCashBalance: number;
  invoicePrefix: string;
  quotePrefix: string;
  invoiceFooterNote?: string;
  updatedAt?: unknown;
}

export interface ServiceItem {
  id: string;
  title: string;
  category: string;
  description?: string;
  priceLabel: string;
  unit?: string;
  precision?: string;
  isIndicative: boolean;
  onQuote?: boolean;
  active: boolean;
  sortOrder?: number;
}

export interface ProductItem {
  id: string;
  name: string;
  category: ProductCategory;
  subcategory?: string;
  brand?: string;
  description?: string;
  specs?: string;
  priceFcfa?: number | null;
  stockQty?: number | null;
  stockStatus: StockStatus;
  imageUrl?: string;
  active: boolean;
  archived?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface QuoteCartItem {
  productId: string;
  name: string;
  category: ProductCategory;
  brand?: string;
  priceFcfa?: number | null;
  quantity: number;
}

export interface FormationItem {
  id: string;
  moduleNumber?: number;
  title: string;
  level: string;
  duration: string;
  objectives?: string;
  prerequisites?: string;
  priceFcfa?: number | null;
  priceLabel: string;
  installmentsCount?: number;
  syllabus?: string[];
  syllabusIndicative?: boolean;
  registrationTerms?: string;
  nextSessionDate?: string;
  capacity?: number;
  enrolledCount?: number;
  isIndicative?: boolean;
  active: boolean;
}

export interface TrainingRegistration {
  id: string;
  formationId: string;
  formationTitle: string;
  fullName: string;
  phone: string;
  email?: string;
  message?: string;
  status: RegistrationStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectItem {
  id: string;
  title: string;
  category: string;
  summary: string;
  clientAuthorized: boolean;
  year?: string;
  deliverables?: string;
}

export interface NewsItem {
  id: string;
  title: string;
  kind: 'actualite' | 'promotion' | 'formation';
  summary: string;
  content?: string;
  publishedDate: string;
  active: boolean;
}

export interface FaqItem {
  id: string;
  theme: string;
  question: string;
  answer: string;
  sortOrder?: number;
}

export interface TestimonialItem {
  id: string;
  authorName: string;
  authorRole?: string;
  serviceUsed?: string;
  rating: number;
  comment: string;
  consentToPublish: boolean;
  approved: boolean;
  createdAt?: unknown;
}

export interface ContactMessage {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  subject: string;
  message: string;
  status: 'nouveau' | 'traite' | 'archive';
  createdAt?: unknown;
}

export interface OrderRequest {
  id: string;
  refCode: string;
  orderType?: 'service' | 'boutique' | 'devis_boutique';
  clientName: string;
  clientPhone: string;
  clientEmail?: string;
  category: string;
  serviceTitle?: string;
  description: string;
  quantity: number;
  items?: QuoteCartItem[];
  formatSpecs?: string;
  desiredDeadline?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: number;
  attachmentDataUrl?: string;
  status: OrderStatus;
  internalNote?: string;
  publicNote?: string;
  invoiceId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderTracking {
  refCode: string;
  category: string;
  status: OrderStatus;
  publicNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClientRecord {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  company?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LineItem {
  designation: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  total: number;
}

export interface QuoteItem {
  id: string;
  quoteNumber: string;
  orderRef?: string;
  clientName: string;
  clientPhone?: string;
  clientEmail?: string;
  issueDate: string;
  validityDays?: number;
  discount?: number;
  subtotal: number;
  total: number;
  notes?: string;
  status: QuoteStatus;
  linesCount?: number;
  lines: LineItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  sourceType: 'manuelle' | 'commande';
  revenueCategory?: RevenueCategory;
  orderId?: string;
  orderRef?: string;
  issueDate: string;
  clientName: string;
  clientPhone?: string;
  clientEmail?: string;
  clientAddress?: string;
  lines: LineItem[];
  subtotal: number;
  discount: number;
  total: number;
  paidAmount: number;
  remainingAmount: number;
  paymentMethod: PaymentMethod;
  observations?: string;
  status: InvoiceStatus;
  issuedBy?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InvoiceHistoryItem {
  id: string;
  action: string;
  reason: string;
  previousStatus?: string;
  newStatus?: string;
  previousTotal?: number;
  newTotal?: number;
  actorEmail: string;
  createdAt?: unknown;
}

export interface InvoicePaymentItem {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  date: string;
  amount: number;
  method: SettledPaymentMethod;
  reference?: string;
  note?: string;
  cashEntryId?: string;
  recordedBy: string;
  createdAt?: unknown;
}

export interface CashEntryItem {
  id: string;
  date: string;
  motif: string;
  origin: string;
  revenueCategory?: RevenueCategory;
  amount: number;
  paymentMethod: SettledPaymentMethod;
  invoiceRef?: string;
  observation?: string;
  isCorrection: boolean;
  correctionReason?: string;
  originalEntryId?: string;
  recordedBy: string;
  createdAt?: unknown;
}

export interface CashExitItem {
  id: string;
  date: string;
  beneficiary: string;
  motif: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod: SettledPaymentMethod;
  receiptName?: string;
  receiptType?: string;
  receiptDataUrl?: string;
  observation?: string;
  isCorrection: boolean;
  correctionReason?: string;
  originalExitId?: string;
  recordedBy: string;
  createdAt?: unknown;
}

export interface CashClosingItem {
  id: string;
  date: string;
  openingBalance: number;
  totalCashIn: number;
  totalCashOut: number;
  theoreticalCashBalance: number;
  countedCashBalance: number;
  variance: number;
  varianceExplanation?: string;
  closedBy: string;
  createdAt?: unknown;
}

export interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  actorEmail: string;
  createdAt?: unknown;
}

export interface StaffRoleItem {
  id: string;
  email: string;
  displayName?: string;
  role: StaffRoleType;
  active: boolean;
}
