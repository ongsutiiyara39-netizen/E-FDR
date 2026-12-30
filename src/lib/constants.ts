import type {
  ExpenseCategory,
  InvoiceStatus,
  OrderStatus,
  PaymentMethod,
  QuoteStatus,
  RegistrationStatus,
  SettledPaymentMethod,
  StaffRoleType,
} from '../types';

export const OFFICIAL_CENTER = {
  officialName: 'ETS FIEF DES ROIS',
  commercialName: 'E-FDR SERVICE',
  slogan: 'Votre partenaire en informatique et solutions numériques',
  phone: '01 96 65 99 14',
  phoneTel: '+2290196659914',
  whatsappNumber: '2290196659914',
  email: 'fiefdesrois95@gmail.com',
  country: 'Bénin',
  currency: 'FCFA',
  logoTransparent: '/assets/efdr-logo.png',
  logoWhite: '/assets/efdr-logo-white.png',
};

export function getWhatsAppUrl(message?: string): string {
  const text = encodeURIComponent(
    message ||
      'Bonjour E-FDR SERVICE, je souhaite obtenir des renseignements sur vos prestations.'
  );
  return `https://wa.me/${OFFICIAL_CENTER.whatsappNumber}?text=${text}`;
}

export function formatFCFA(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
}

export function formatDateFR(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatTimestampFR(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const d = (value as { toDate: () => Date }).toDate();
    return d.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  if (typeof value === 'string') return formatDateFR(value);
  return '—';
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateOrderRef(): string {
  const year = new Date().getFullYear();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  const buf = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
    for (let i = 0; i < 6; i++) rand += chars[buf[i] % chars.length];
  } else {
    for (let i = 0; i < 6; i++) rand += chars[Math.floor(Math.random() * chars.length)];
  }
  return `EFDR-${year}-${rand}`;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  recue: 'Reçue',
  a_preciser: 'À préciser',
  devis_envoye: 'Devis envoyé',
  en_attente_validation: 'En attente de validation',
  en_cours: 'En cours',
  prete: 'Prête',
  livree: 'Livrée ou retirée',
  annulee: 'Annulée',
};

export const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  recue: 'text-blue-800 bg-blue-50 border-blue-200',
  a_preciser: 'text-amber-800 bg-amber-50 border-amber-200',
  devis_envoye: 'text-indigo-800 bg-indigo-50 border-indigo-200',
  en_attente_validation: 'text-amber-900 bg-amber-50 border-amber-200',
  en_cours: 'text-efdr-blue-700 bg-efdr-blue-50 border-efdr-blue-100',
  prete: 'text-efdr-green-700 bg-efdr-green-50 border-efdr-green-100',
  livree: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  annulee: 'text-rose-800 bg-rose-50 border-rose-200',
};

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  recue: 'Reçue',
  a_confirmer: 'À confirmer',
  confirmee: 'Confirmée',
  en_cours: 'En cours',
  terminee: 'Terminée',
  annulee: 'Annulée',
};

export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  brouillon: 'Brouillon',
  envoye: 'Envoyé',
  accepte: 'Accepté',
  refuse: 'Refusé',
  expire: 'Expiré',
};

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  brouillon: 'Brouillon',
  emise: 'Émise',
  payee: 'Payée',
  partiellement_payee: 'Partiellement payée',
  impayee: 'Impayée',
  annulee: 'Annulée',
  remboursee: 'Remboursée',
};

export const INVOICE_STATUS_STYLES: Record<InvoiceStatus, string> = {
  brouillon: 'text-slate-700 bg-slate-100 border-slate-200',
  emise: 'text-blue-800 bg-blue-50 border-blue-200',
  payee: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  partiellement_payee: 'text-amber-800 bg-amber-50 border-amber-200',
  impayee: 'text-rose-800 bg-rose-50 border-rose-200',
  annulee: 'text-slate-600 bg-slate-100 border-slate-300',
  remboursee: 'text-purple-800 bg-purple-50 border-purple-200',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  especes: 'Espèces',
  mobile_money: 'Mobile Money',
  virement: 'Virement bancaire',
  autre: 'Autre moyen',
  differe: 'Paiement différé',
};

export const SETTLED_PAYMENT_METHODS: SettledPaymentMethod[] = [
  'especes',
  'mobile_money',
  'virement',
  'autre',
];

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  fournitures: 'Fournitures',
  stock_materiel: 'Achats / stock matériel',
  transport: 'Transport',
  maintenance: 'Maintenance',
  achats: 'Autres achats',
  fonctionnement: 'Fonctionnement',
  autres: 'Autres charges',
};

export const REVENUE_CATEGORY_LABELS: Record<'materiel' | 'prestation' | 'formation' | 'autre', string> = {
  materiel: 'Vente matériel informatique',
  prestation: 'Prestations de services',
  formation: 'Formations',
  autre: 'Autre recette',
};

export const STOCK_STATUS_LABELS: Record<
  'disponible' | 'stock_limite' | 'sur_commande' | 'indisponible',
  string
> = {
  disponible: 'En stock',
  stock_limite: 'Stock limité',
  sur_commande: 'Sur commande',
  indisponible: 'Indisponible',
};

export const PRODUCT_CATEGORIES: {
  id: 'ordinateurs' | 'impression_consommables' | 'accessoires' | 'equipements_peripheriques';
  letter: string;
  label: string;
  shortLabel: string;
  description: string;
  subcategories: string[];
}[] = [
  {
    id: 'ordinateurs',
    letter: 'A',
    label: 'Ordinateurs',
    shortLabel: 'Ordinateurs',
    description: 'Postes adaptés aux études, à la bureautique, au travail professionnel et à la création graphique.',
    subcategories: [
      'Ordinateurs portables',
      'Ordinateurs de bureau',
      'PC professionnels',
      'PC pour étudiants',
      'PC pour infographie et graphisme',
      'Accessoires et composants informatiques',
    ],
  },
  {
    id: 'impression_consommables',
    letter: 'B',
    label: 'Impression et consommables',
    shortLabel: 'Impression',
    description: 'Imprimantes de différentes gammes, encres, toners, tambours et papier d’impression.',
    subcategories: [
      'Imprimantes',
      'Cartouches d’encre',
      'Toners et encres',
      'Tambours et consommables',
      'Papier d’impression',
    ],
  },
  {
    id: 'accessoires',
    letter: 'C',
    label: 'Accessoires informatiques',
    shortLabel: 'Accessoires',
    description: 'Périphériques du quotidien, stockage externe, audio, visioconférence et connectique.',
    subcategories: [
      'Claviers',
      'Souris',
      'Tapis de souris',
      'Clés USB',
      'Disques durs externes',
      'SSD',
      'Casques et écouteurs',
      'Haut-parleurs',
      'Webcams',
      'Câbles et adaptateurs',
    ],
  },
  {
    id: 'equipements_peripheriques',
    letter: 'D',
    label: 'Équipements et périphériques',
    shortLabel: 'Équipements',
    description: 'Écrans, protection électrique, connectivité réseau et projection pour bureaux et salles.',
    subcategories: [
      'Écrans et moniteurs',
      'Onduleurs',
      'Multiprises',
      'Routeurs et équipements réseau',
      'Vidéoprojecteurs',
      'Autres équipements informatiques',
    ],
  },
];

/**
 * Split a total FCFA amount into equal integer installments with the last
 * installment adjusted so the sum equals the exact total.
 */
export function calculateInstallments(totalFcfa: number, count = 3): number[] {
  const safeTotal = Math.max(0, Math.round(totalFcfa));
  const safeCount = Math.max(1, Math.floor(count));
  const base = Math.floor(safeTotal / safeCount);
  const parts: number[] = [];
  let sum = 0;
  for (let i = 0; i < safeCount - 1; i++) {
    parts.push(base);
    sum += base;
  }
  parts.push(safeTotal - sum);
  return parts;
}

export const STAFF_ROLE_LABELS: Record<StaffRoleType, string> = {
  super_admin: 'Super administrateur',
  admin: 'Administrateur',
  responsable_formations: 'Responsable des formations',
  responsable_prestations: 'Responsable des prestations',
};

export const SERVICE_CATEGORIES = [
  'Informatique',
  'Infographie et sérigraphie',
  'Prestations de services',
  'Solutions numériques',
  'Boutique informatique',
  'Autre prestation',
];

export const MAIN_SERVICE_GROUPS = [
  {
    letter: 'A',
    name: 'Informatique',
    summary: 'Formation, installation, maintenance, assistance technique et optimisation de vos ordinateurs.',
  },
  {
    letter: 'B',
    name: 'Infographie et sérigraphie',
    summary: 'Création graphique, identité visuelle, impression et personnalisation de supports publicitaires.',
  },
  {
    letter: 'C',
    name: 'Prestations de services',
    summary: 'Saisie de mémoires et rapports, mise en page, photocopies, impressions et numérisation.',
  },
  {
    letter: 'D',
    name: 'Solutions numériques',
    summary: 'Accompagnement informatique, démarches en ligne et conseil sur les outils numériques.',
  },
] as const;

export const MAX_ATTACHMENT_BYTES = 240 * 1024; // ~240 KB raw (~320 KB base64) to stay strictly under Firestore 350k char rule limit
export const MAX_PRODUCT_IMAGE_BYTES = 320 * 1024; // ~320 KB raw image for admin uploads
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const ALLOWED_ATTACHMENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
];
