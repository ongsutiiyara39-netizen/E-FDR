import React, { useCallback, useEffect, useState } from 'react';
import {
  ClipboardList,
  GraduationCap,
  FileText,
  Layers,
  Newspaper,
  MessageSquare,
  Star,
  Settings,
  Users,
  UserCheck,
  LogOut,
  ArrowLeft,
  ShieldAlert,
  Database,
  FileDown,
  Plus,
  Trash2,
  Check,
  X,
  MessageCircle,
  KeyRound,
  LayoutDashboard,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePublicData } from '../../context/PublicDataContext';
import { useToast } from '../../context/ToastContext';
import { apiDelete, apiFetch, apiPatch, apiPost, apiPut } from '../../lib/apiClient';
import {
  formatFCFA,
  formatTimestampFR,
  getWhatsAppUrl,
  OFFICIAL_CENTER,
  ORDER_STATUS_LABELS,
  QUOTE_STATUS_LABELS,
  REGISTRATION_STATUS_LABELS,
  SERVICE_CATEGORIES,
} from '../../lib/constants';
import { generateQuotePDF } from '../../lib/pdfExport';
import type {
  AppUserRole,
  ClientRecord,
  ContactMessage,
  ManagedUserItem,
  OrderRequest,
  OrderStatus,
  PageRoute,
  QuoteItem,
  QuoteStatus,
  RegistrationStatus,
  SiteSettings,
  TestimonialItem,
  TrainingRegistration,
} from '../../types';
import { ChangePasswordModal } from '../auth/ChangePasswordModal';
import {
  OrderStatusBadge,
  QuoteStatusBadge,
  RegistrationStatusBadge,
} from '../common/StatusBadge';

type AdminTab =
  | 'dashboard'
  | 'orders'
  | 'clients'
  | 'quotes'
  | 'registrations'
  | 'services'
  | 'content'
  | 'testimonials'
  | 'messages'
  | 'settings'
  | 'users';

export function AdminPortal({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { user, isAdmin, isAccountingAuthorized, logout } = useAuth();
  const {
    siteSettings,
    services,
    news,
    projects,
    formations,
    testimonials,
    isFromDatabase,
    firebaseConnected,
    refreshPublicData,
    seedInitialCatalog,
  } = usePublicData();
  const { showToast } = useToast();
  const isOpenAccess = !user;

  const notifyProtectedWrite = useCallback(() => {
    showToast(
      'Accès libre actif (sans mot de passe). Les modifications Firebase privées seront activées dès qu’on ajoute la connexion sécurisée ensemble.',
      'info'
    );
  }, [showToast]);

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [loading, setLoading] = useState(false);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);

  const [orders, setOrders] = useState<OrderRequest[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [registrations, setRegistrations] = useState<TrainingRegistration[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [allTestimonials, setAllTestimonials] = useState<TestimonialItem[]>([]);
  const [usersList, setUsersList] = useState<ManagedUserItem[]>([]);

  // Order detail modal
  const [activeOrder, setActiveOrder] = useState<OrderRequest | null>(null);
  const [orderStatus, setOrderStatus] = useState<OrderStatus>('recue');
  const [orderPublicNote, setOrderPublicNote] = useState('');
  const [orderInternalNote, setOrderInternalNote] = useState('');

  // Quick Quote modal
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [qClientName, setQClientName] = useState('');
  const [qClientPhone, setQClientPhone] = useState('');
  const [qOrderRef, setQOrderRef] = useState('');
  const [qDesignation, setQDesignation] = useState('');
  const [qQty, setQQty] = useState(1);
  const [qUnitPrice, setQUnitPrice] = useState(0);
  const [qNotes, setQNotes] = useState('');

  // Client creation
  const [cliName, setCliName] = useState('');
  const [cliPhone, setCliPhone] = useState('');
  const [cliEmail, setCliEmail] = useState('');
  const [cliCompany, setCliCompany] = useState('');
  const [cliAddress, setCliAddress] = useState('');
  const [cliNotes, setCliNotes] = useState('');

  // Service creation
  const [newSrvTitle, setNewSrvTitle] = useState('');
  const [newSrvCat, setNewSrvCat] = useState(SERVICE_CATEGORIES[0]);
  const [newSrvPrice, setNewSrvPrice] = useState('');
  const [newSrvUnit, setNewSrvUnit] = useState('');
  const [newSrvPrecision, setNewSrvPrecision] = useState('');

  // News & project creation
  const [newsTitle, setNewsTitle] = useState('');
  const [newsKind, setNewsKind] = useState<'actualite' | 'promotion' | 'formation'>('actualite');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsContent, setNewsContent] = useState('');

  const [projTitle, setProjTitle] = useState('');
  const [projCat, setProjCat] = useState(SERVICE_CATEGORIES[2]);
  const [projSummary, setProjSummary] = useState('');
  const [projDeliv, setProjDeliv] = useState('');

  // Site settings form
  const [settingsForm, setSettingsForm] = useState<SiteSettings>(siteSettings);

  // User account creation (owner / accounting-authorized only)
  const [newUserName, setNewUserName] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState<AppUserRole>('admin');
  const [newUserAccounting, setNewUserAccounting] = useState(false);

  useEffect(() => {
    setSettingsForm(siteSettings);
  }, [siteSettings]);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) {
      // Open access mode: refresh live public Firebase catalog without requesting protected PII/private records.
      await refreshPublicData();
      return;
    }
    setLoading(true);
    try {
      const overview = await apiFetch<{
        orders: OrderRequest[];
        quotes: QuoteItem[];
        registrations: TrainingRegistration[];
        messages: ContactMessage[];
        testimonials: TestimonialItem[];
        clients: ClientRecord[];
      }>('/api/admin/overview');

      setOrders(overview.orders || []);
      setQuotes(overview.quotes || []);
      setRegistrations(overview.registrations || []);
      setMessages(overview.messages || []);
      setAllTestimonials(overview.testimonials || []);
      setClients(overview.clients || []);

      if (isAccountingAuthorized) {
        const usersRes = await apiFetch<{ users: ManagedUserItem[] }>('/api/admin/users');
        setUsersList(usersRes.users || []);
      }
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les données d’administration.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isAccountingAuthorized, refreshPublicData, showToast]);

  useEffect(() => {
    if (isAdmin) {
      loadAdminData();
    }
  }, [isAdmin, loadAdminData]);

  const handleSeed = async () => {
    if (isOpenAccess) {
      notifyProtectedWrite();
      return;
    }
    try {
      await seedInitialCatalog();
      showToast('Catalogue initial enregistré.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erreur lors de l’initialisation.',
        'error'
      );
    }
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOpenAccess) {
      notifyProtectedWrite();
      return;
    }
    if (!activeOrder) return;
    try {
      await apiPatch(`/api/admin/orders/${activeOrder.id}`, {
        status: orderStatus,
        publicNote: orderPublicNote.trim().slice(0, 500),
        internalNote: orderInternalNote.trim().slice(0, 1000),
      });
      showToast('Statut de la demande mis à jour.');
      setActiveOrder(null);
      await loadAdminData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Impossible de mettre à jour la demande.',
        'error'
      );
    }
  };

  const handleAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOpenAccess) {
      notifyProtectedWrite();
      return;
    }
    if (!cliName.trim() || !cliPhone.trim()) return;
    try {
      await apiPost('/api/admin/clients', {
        name: cliName.trim(),
        phone: cliPhone.trim(),
        email: cliEmail.trim(),
        company: cliCompany.trim(),
        address: cliAddress.trim(),
        notes: cliNotes.trim(),
      });
      setCliName('');
      setCliPhone('');
      setCliEmail('');
      setCliCompany('');
      setCliAddress('');
      setCliNotes('');
      await loadAdminData();
      showToast('Client ajouté.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Impossible d’ajouter le client.',
        'error'
      );
    }
  };

  const handleCreateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOpenAccess) {
      notifyProtectedWrite();
      return;
    }
    if (!qClientName.trim() || !qDesignation.trim()) return;
    try {
      const qty = Math.max(1, Number(qQty) || 1);
      const unit = Math.max(0, Number(qUnitPrice) || 0);
      const res = await apiPost<{ quote: QuoteItem }>('/api/admin/quotes', {
        clientName: qClientName.trim(),
        clientPhone: qClientPhone.trim(),
        orderRef: qOrderRef.trim(),
        notes: qNotes.trim(),
        lines: [
          {
            designation: qDesignation.trim(),
            quantity: qty,
            unitPrice: unit,
            discount: 0,
          },
        ],
      });
      showToast(`Devis ${res.quote.quoteNumber} créé.`);
      setQuoteModalOpen(false);
      setQClientName('');
      setQClientPhone('');
      setQOrderRef('');
      setQDesignation('');
      setQQty(1);
      setQUnitPrice(0);
      setQNotes('');
      await loadAdminData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Impossible de créer le devis.',
        'error'
      );
    }
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOpenAccess) {
      notifyProtectedWrite();
      return;
    }
    if (!newSrvTitle.trim() || !newSrvPrice.trim()) return;
    try {
      await apiPost('/api/admin/services', {
        title: newSrvTitle.trim(),
        category: newSrvCat,
        priceLabel: newSrvPrice.trim(),
        unit: newSrvUnit.trim(),
        precision: newSrvPrecision.trim(),
      });
      setNewSrvTitle('');
      setNewSrvPrice('');
      setNewSrvUnit('');
      setNewSrvPrecision('');
      await refreshPublicData();
      showToast('Service ajouté au catalogue.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Impossible d’ajouter le service.',
        'error'
      );
    }
  };

  const handleToggleService = async (srvId: string, active: boolean) => {
    if (isOpenAccess) {
      notifyProtectedWrite();
      return;
    }
    try {
      await apiPatch(`/api/admin/services/${srvId}`, { active: !active });
      await refreshPublicData();
      showToast(active ? 'Service désactivé.' : 'Service activé.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Impossible de modifier le service.',
        'error'
      );
    }
  };

  const handleAddNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOpenAccess) {
      notifyProtectedWrite();
      return;
    }
    if (!newsTitle.trim() || !newsSummary.trim()) return;
    try {
      await apiPost('/api/admin/news', {
        title: newsTitle.trim(),
        kind: newsKind,
        summary: newsSummary.trim(),
        content: newsContent.trim(),
      });
      setNewsTitle('');
      setNewsSummary('');
      setNewsContent('');
      await refreshPublicData();
      showToast('Actualité publiée.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Impossible de publier l’actualité.',
        'error'
      );
    }
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOpenAccess) {
      notifyProtectedWrite();
      return;
    }
    if (!projTitle.trim() || !projSummary.trim()) return;
    try {
      await apiPost('/api/admin/projects', {
        title: projTitle.trim(),
        category: projCat,
        summary: projSummary.trim(),
        deliverables: projDeliv.trim(),
      });
      setProjTitle('');
      setProjSummary('');
      setProjDeliv('');
      await refreshPublicData();
      showToast('Réalisation ajoutée.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Impossible d’ajouter la réalisation.',
        'error'
      );
    }
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOpenAccess) {
      notifyProtectedWrite();
      return;
    }
    try {
      await apiPut('/api/admin/site-settings', settingsForm);
      await refreshPublicData();
      showToast('Paramètres du site mis à jour.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Impossible d’enregistrer les paramètres.',
        'error'
      );
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAccountingAuthorized) return;
    try {
      await apiPost('/api/admin/users', {
        displayName: newUserName.trim(),
        phone: newUserPhone.trim(),
        password: newUserPassword,
        role: newUserRole,
        canAccessAccounting: newUserRole === 'comptable' ? true : newUserAccounting,
      });
      setNewUserName('');
      setNewUserPhone('');
      setNewUserPassword('');
      setNewUserRole('admin');
      setNewUserAccounting(false);
      await loadAdminData();
      showToast('Compte utilisateur créé.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Impossible de créer ce compte.',
        'error'
      );
    }
  };

  const handleToggleAccountingAccess = async (u: ManagedUserItem) => {
    try {
      await apiPatch(`/api/admin/users/${u.id}/accounting-access`, {
        canAccessAccounting: !u.canAccessAccounting,
      });
      await loadAdminData();
      showToast(
        !u.canAccessAccounting
          ? 'Accès comptable accordé explicitement.'
          : 'Accès comptable retiré.'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Impossible de modifier ce droit.',
        'error'
      );
    }
  };

  // Open access mode: no login/password wall on #/admin while the owner configures auth later.
  // Only block if a non-admin account is explicitly signed in.
  if (user && !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-16 bg-slate-50">
        <div className="max-w-md w-full bg-white border border-rose-200 rounded-2xl p-8 space-y-5 text-center">
          <ShieldAlert className="w-12 h-12 text-rose-600 mx-auto" />
          <h1 className="font-display text-xl font-bold text-rose-900">Accès refusé</h1>
          <p className="text-sm text-slate-600">
            Le compte <strong>{user.phone}</strong> ne dispose pas des droits d’administration.
          </p>
          <button
            type="button"
            onClick={async () => {
              await logout();
              onNavigate('admin');
            }}
            className="w-full py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold"
          >
            Revenir à l’administration
          </button>
        </div>
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
    { id: 'orders', label: 'Demandes & commandes', icon: ClipboardList },
    { id: 'clients', label: 'Clients', icon: UserCheck },
    { id: 'quotes', label: 'Devis', icon: FileText },
    { id: 'registrations', label: 'Inscriptions', icon: GraduationCap },
    { id: 'services', label: 'Services & tarifs', icon: Layers },
    { id: 'content', label: 'Actualités & projets', icon: Newspaper },
    { id: 'testimonials', label: 'Modération avis', icon: Star },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'settings', label: 'Paramètres site', icon: Settings },
    ...(isAccountingAuthorized
      ? [{ id: 'users' as AdminTab, label: 'Comptes & droits', icon: Users }]
      : []),
  ];

  const pendingOrdersCount = orders.filter(
    (o) => o.status === 'recue' || o.status === 'a_preciser' || o.status === 'en_attente_validation'
  ).length;
  const unreadMessagesCount = messages.filter((m) => m.status === 'nouveau').length;
  const pendingReviewsCount = allTestimonials.filter((t) => !t.approved).length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <aside className="lg:w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col justify-between">
        <div className="p-5 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <img
              src={OFFICIAL_CENTER.logoTransparent}
              alt="E-FDR SERVICE"
              className="w-9 h-9 object-contain"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-efdr-navy truncate">Administration</p>
              <p className="text-[11px] text-slate-500 truncate">
                {user
                  ? `${user.displayName} · ${user.role === 'comptable' ? 'Comptable' : 'Admin'}`
                  : 'Accès libre · Firebase'}
              </p>
            </div>
          </div>
          <nav className="space-y-1">
            {tabs.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    tab === item.id
                      ? 'bg-efdr-blue-50 text-efdr-blue-800'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-efdr-navy'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-slate-100 space-y-2">
          {isAccountingAuthorized && (
            <button
              type="button"
              onClick={() => onNavigate('accounting')}
              className="w-full py-2 px-3 rounded-lg bg-efdr-navy text-white text-xs font-semibold hover:bg-slate-800"
            >
              Ouvrir l’espace comptable
            </button>
          )}
          {user && (
            <button
              type="button"
              onClick={() => setPwdModalOpen(true)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-600 hover:bg-slate-50"
            >
              <KeyRound className="w-4 h-4" />
              Changer le mot de passe
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
            Site public
          </button>
          {user && (
            <button
              type="button"
              onClick={async () => {
                await logout();
                onNavigate('home');
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="w-4 h-4" />
              Déconnexion
            </button>
          )}
        </div>
      </aside>

      <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-efdr-navy">
              {tabs.find((t) => t.id === tab)?.label}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {user
                ? `Connecté avec ${user.phone}${!isAccountingAuthorized ? ' · Données comptables strictement isolées' : ''}`
                : `Accès public sans mot de passe · ${firebaseConnected ? 'Connecté à Firebase Firestore' : 'Données catalogue par défaut'}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!isFromDatabase && (
              <button
                type="button"
                onClick={handleSeed}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700"
              >
                <Database className="w-4 h-4" />
                Initialiser le catalogue
              </button>
            )}
            <button
              type="button"
              onClick={loadAdminData}
              disabled={loading}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
            >
              {loading ? 'Chargement...' : 'Actualiser'}
            </button>
          </div>
        </div>

        {isOpenAccess && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3 text-xs sm:text-sm text-blue-900 leading-relaxed">
            <ShieldAlert className="w-5 h-5 text-efdr-blue-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">
                Espace Administration ouvert sans mot de passe (relié à Firebase)
              </p>
              <p className="text-blue-800">
                Vous pouvez parcourir librement le tableau de bord et consulter le catalogue public ({services.length} services, {formations.length} formations, {projects.length} réalisations, {news.length} actualités, {testimonials.length} avis publiés). Pour protéger vos clients et vos finances, les commandes privées, messages, fiches clients et modifications restent verrouillés dans Firebase jusqu’à ce que nous activions ensemble la connexion sécurisée.
              </p>
            </div>
          </div>
        )}

        {/* DASHBOARD OVERVIEW */}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-semibold text-slate-500">Commandes en attente</p>
                <p className="font-display text-3xl font-bold text-efdr-navy mt-1 tabular-nums">
                  {pendingOrdersCount}
                </p>
                <p className="text-xs text-slate-400 mt-1">{orders.length} au total</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-semibold text-slate-500">Clients enregistrés</p>
                <p className="font-display text-3xl font-bold text-efdr-blue-700 mt-1 tabular-nums">
                  {clients.length}
                </p>
                <p className="text-xs text-slate-400 mt-1">{quotes.length} devis créés</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-semibold text-slate-500">Pré-inscriptions formations</p>
                <p className="font-display text-3xl font-bold text-efdr-green-700 mt-1 tabular-nums">
                  {registrations.length}
                </p>
                <p className="text-xs text-slate-400 mt-1">{services.filter((s) => s.active).length} services actifs</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-semibold text-slate-500">Messages non traités</p>
                <p className="font-display text-3xl font-bold text-amber-700 mt-1 tabular-nums">
                  {unreadMessagesCount}
                </p>
                <p className="text-xs text-slate-400 mt-1">{pendingReviewsCount} avis à modérer</p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-efdr-navy">
                Dernières demandes reçues
              </h2>
              {orders.length === 0 ? (
                <p className="text-sm text-slate-500">Aucune demande client enregistrée.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {orders.slice(0, 5).map((ord) => (
                    <div key={ord.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-efdr-navy">
                          {ord.refCode} — {ord.clientName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {ord.serviceTitle || ord.category} · {ord.clientPhone}
                        </p>
                      </div>
                      <OrderStatusBadge status={ord.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {orders.length === 0 ? (
              <p className="p-8 text-sm text-slate-500">Aucune demande client enregistrée.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Référence</th>
                      <th className="py-3 px-4">Client</th>
                      <th className="py-3 px-4">Besoin</th>
                      <th className="py-3 px-4">Statut</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-efdr-navy whitespace-nowrap">
                          {ord.refCode}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{ord.clientName}</p>
                          <p className="text-xs text-slate-500 tabular-nums">{ord.clientPhone}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 max-w-xs truncate">
                          {ord.serviceTitle || ord.category} (×{ord.quantity}) — {ord.description}
                        </td>
                        <td className="py-3 px-4">
                          <OrderStatusBadge status={ord.status} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveOrder(ord);
                                setOrderStatus(ord.status);
                                setOrderPublicNote(ord.publicNote || '');
                                setOrderInternalNote(ord.internalNote || '');
                              }}
                              className="px-2.5 py-1 rounded border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Traiter
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setQClientName(ord.clientName);
                                setQClientPhone(ord.clientPhone);
                                setQOrderRef(ord.refCode);
                                setQDesignation(ord.serviceTitle || ord.category);
                                setQQty(ord.quantity);
                                setQuoteModalOpen(true);
                              }}
                              className="px-2.5 py-1 rounded bg-efdr-blue-700 text-white text-xs font-semibold"
                            >
                              Devis
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* CLIENTS */}
        {tab === 'clients' && (
          <div className="space-y-6">
            <form onSubmit={handleAddClient} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="font-display text-sm font-bold text-efdr-navy">Ajouter un client</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input required placeholder="Nom complet *" value={cliName} onChange={(e) => setCliName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Téléphone *" value={cliPhone} onChange={(e) => setCliPhone(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input type="email" placeholder="E-mail (optionnel)" value={cliEmail} onChange={(e) => setCliEmail(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="Entreprise / Structure" value={cliCompany} onChange={(e) => setCliCompany(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="Adresse" value={cliAddress} onChange={(e) => setCliAddress(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="Notes" value={cliNotes} onChange={(e) => setCliNotes(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <button type="submit" className="px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold">
                Enregistrer le client
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {clients.length === 0 ? (
                <p className="p-8 text-sm text-slate-500">Aucun client enregistré dans le répertoire.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Client</th>
                        <th className="py-3 px-4">Téléphone</th>
                        <th className="py-3 px-4">E-mail</th>
                        <th className="py-3 px-4">Structure</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {clients.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 px-4 font-medium text-slate-900">{c.name}</td>
                          <td className="py-3 px-4 tabular-nums text-xs">{c.phone}</td>
                          <td className="py-3 px-4 text-xs text-slate-600">{c.email || '—'}</td>
                          <td className="py-3 px-4 text-xs text-slate-600">{c.company || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* QUOTES */}
        {tab === 'quotes' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setQuoteModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold"
              >
                <Plus className="w-4 h-4" />
                Nouveau devis PDF
              </button>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {quotes.length === 0 ? (
                <p className="p-8 text-sm text-slate-500">Aucun devis créé.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Numéro</th>
                        <th className="py-3 px-4">Client</th>
                        <th className="py-3 px-4 text-right">Total</th>
                        <th className="py-3 px-4">Statut</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {quotes.map((q) => (
                        <tr key={q.id}>
                          <td className="py-3 px-4 font-mono text-xs font-semibold">{q.quoteNumber}</td>
                          <td className="py-3 px-4">{q.clientName}</td>
                          <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">{formatFCFA(q.total)}</td>
                          <td className="py-3 px-4">
                            <QuoteStatusBadge status={q.status} />
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <select
                                value={q.status}
                                onChange={async (e) => {
                                  await apiPatch(`/api/admin/quotes/${q.id}`, {
                                    status: e.target.value as QuoteStatus,
                                  });
                                  await loadAdminData();
                                }}
                                className="rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                              >
                                {(Object.keys(QUOTE_STATUS_LABELS) as QuoteStatus[]).map((st) => (
                                  <option key={st} value={st}>{QUOTE_STATUS_LABELS[st]}</option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => generateQuotePDF(q, siteSettings)}
                                className="p-1.5 rounded border border-slate-200 text-efdr-blue-700 hover:bg-slate-50"
                                title="Télécharger PDF"
                              >
                                <FileDown className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* REGISTRATIONS */}
        {tab === 'registrations' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {registrations.length === 0 ? (
              <p className="p-8 text-sm text-slate-500">Aucune inscription reçue.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Apprenant</th>
                      <th className="py-3 px-4">Formation</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {registrations.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{r.fullName}</p>
                          <p className="text-xs text-slate-500 tabular-nums">{r.phone}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">{r.formationTitle}</td>
                        <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">
                          {formatTimestampFR(r.createdAt)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <RegistrationStatusBadge status={r.status} />
                            <select
                              value={r.status}
                              onChange={async (e) => {
                                await apiPatch(`/api/admin/registrations/${r.id}`, {
                                  status: e.target.value as RegistrationStatus,
                                });
                                await loadAdminData();
                              }}
                              className="rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                            >
                              {(Object.keys(REGISTRATION_STATUS_LABELS) as RegistrationStatus[]).map(
                                (st) => (
                                  <option key={st} value={st}>
                                    {REGISTRATION_STATUS_LABELS[st]}
                                  </option>
                                )
                              )}
                            </select>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* SERVICES */}
        {tab === 'services' && (
          <div className="space-y-6">
            <form onSubmit={handleAddService} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="font-display text-sm font-bold text-efdr-navy">Ajouter une prestation</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input required placeholder="Intitulé" value={newSrvTitle} onChange={(e) => setNewSrvTitle(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <select value={newSrvCat} onChange={(e) => setNewSrvCat(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                  {SERVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input required placeholder="Tarif (ex. 2 000 FCFA)" value={newSrvPrice} onChange={(e) => setNewSrvPrice(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="Unité (ex. par page)" value={newSrvUnit} onChange={(e) => setNewSrvUnit(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <button type="submit" className="rounded-lg bg-efdr-green-600 text-white text-xs font-semibold px-4 py-2">
                  Ajouter
                </button>
              </div>
              <input placeholder="Précision / conditions (optionnel)" value={newSrvPrecision} onChange={(e) => setNewSrvPrecision(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </form>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Prestation</th>
                      <th className="py-3 px-4">Catégorie</th>
                      <th className="py-3 px-4">Tarif indicatif</th>
                      <th className="py-3 px-4 text-right">État</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {services.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 px-4 font-medium">{s.title}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">{s.category}</td>
                        <td className="py-3 px-4 font-mono text-xs">{s.priceLabel}</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleService(s.id, s.active)}
                            className={`px-2.5 py-1 rounded text-xs font-semibold ${
                              s.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {s.active ? 'Actif' : 'Désactivé'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* CONTENT: News & Projects */}
        {tab === 'content' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <form onSubmit={handleAddNews} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h2 className="font-display text-sm font-bold text-efdr-navy">Publier une actualité / promotion</h2>
                <input required placeholder="Titre" value={newsTitle} onChange={(e) => setNewsTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <select value={newsKind} onChange={(e) => setNewsKind(e.target.value as 'actualite' | 'promotion' | 'formation')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                  <option value="actualite">Actualité</option>
                  <option value="promotion">Promotion</option>
                  <option value="formation">Session de formation</option>
                </select>
                <input required placeholder="Résumé court" value={newsSummary} onChange={(e) => setNewsSummary(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <textarea rows={3} placeholder="Contenu détaillé (optionnel)" value={newsContent} onChange={(e) => setNewsContent(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <button type="submit" className="px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold">Publier</button>
              </form>
              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {news.map((n) => (
                  <div key={n.id} className="p-4 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-efdr-navy">{n.title}</p>
                      <p className="text-xs text-slate-500">{n.publishedDate}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (isOpenAccess) {
                          notifyProtectedWrite();
                          return;
                        }
                        await apiDelete(`/api/admin/news/${n.id}`);
                        await refreshPublicData();
                      }}
                      className="text-rose-500 hover:bg-rose-50 p-1.5 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <form onSubmit={handleAddProject} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h2 className="font-display text-sm font-bold text-efdr-navy">Ajouter une réalisation autorisée</h2>
                <input required placeholder="Titre" value={projTitle} onChange={(e) => setProjTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <select value={projCat} onChange={(e) => setProjCat(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                  {SERVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <textarea required rows={2} placeholder="Description" value={projSummary} onChange={(e) => setProjSummary(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="Livrables (ex. Flyers A5 · Logo)" value={projDeliv} onChange={(e) => setProjDeliv(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <button type="submit" className="px-4 py-2 rounded-lg bg-efdr-blue-700 text-white text-xs font-semibold">Ajouter à la galerie</button>
              </form>
              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {projects.map((p) => (
                  <div key={p.id} className="p-4 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-efdr-navy">{p.title}</p>
                      <p className="text-xs text-slate-500">{p.category}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (isOpenAccess) {
                          notifyProtectedWrite();
                          return;
                        }
                        await apiDelete(`/api/admin/projects/${p.id}`);
                        await refreshPublicData();
                      }}
                      className="text-rose-500 hover:bg-rose-50 p-1.5 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TESTIMONIALS */}
        {tab === 'testimonials' && (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {allTestimonials.length === 0 ? (
              <p className="p-8 text-sm text-slate-500">Aucun avis soumis.</p>
            ) : (
              allTestimonials.map((t) => (
                <div key={t.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-efdr-navy">
                      {t.authorName} · {t.rating}/5
                    </p>
                    <p className="text-sm text-slate-600">{t.comment}</p>
                    <p className="text-xs text-slate-500">
                      Statut : {t.approved ? 'Publié' : 'En attente de modération'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await apiPatch(`/api/admin/testimonials/${t.id}`, {
                          approved: !t.approved,
                        });
                        await loadAdminData();
                        await refreshPublicData();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5 text-efdr-green-600" />
                      {t.approved ? 'Masquer' : 'Approuver'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiDelete(`/api/admin/testimonials/${t.id}`);
                        await loadAdminData();
                        await refreshPublicData();
                      }}
                      className="p-1.5 rounded text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* MESSAGES */}
        {tab === 'messages' && (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {messages.length === 0 ? (
              <p className="p-8 text-sm text-slate-500">Aucun message reçu.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-efdr-navy">
                      {m.subject} — {m.fullName}
                    </p>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {formatTimestampFR(m.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{m.message}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-1">
                    <span className="tabular-nums">{m.phone}</span>
                    {m.email && <span>{m.email}</span>}
                    <select
                      value={m.status}
                      onChange={async (e) => {
                        await apiPatch(`/api/admin/messages/${m.id}`, {
                          status: e.target.value as 'nouveau' | 'traite' | 'archive',
                        });
                        await loadAdminData();
                      }}
                      className="rounded border border-slate-300 px-2 py-1 text-xs bg-white ml-auto"
                    >
                      <option value="nouveau">Nouveau</option>
                      <option value="traite">Traité</option>
                      <option value="archive">Archivé</option>
                    </select>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* SETTINGS */}
        {tab === 'settings' && (
          <form onSubmit={handleSaveSiteSettings} className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-4">
            <h2 className="font-display text-lg font-bold text-efdr-navy">Coordonnées & textes publics</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nom officiel</label>
                <input value={settingsForm.officialName} onChange={(e) => setSettingsForm({ ...settingsForm, officialName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nom commercial</label>
                <input value={settingsForm.commercialName} onChange={(e) => setSettingsForm({ ...settingsForm, commercialName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Slogan</label>
                <input value={settingsForm.slogan} onChange={(e) => setSettingsForm({ ...settingsForm, slogan: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Téléphone</label>
                <input value={settingsForm.phone} onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail public</label>
                <input value={settingsForm.email} onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Adresse physique</label>
                <input value={settingsForm.address || ''} onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Horaires d’ouverture</label>
                <input value={settingsForm.hours || ''} onChange={(e) => setSettingsForm({ ...settingsForm, hours: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold">
              Enregistrer les modifications
            </button>
          </form>
        )}

        {/* USERS & ACCOUNTING PERMISSIONS (Strictly owner / accounting-authorized) */}
        {tab === 'users' && isAccountingAuthorized && (
          <div className="space-y-6 max-w-3xl">
            <form onSubmit={handleCreateUser} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="font-display text-sm font-bold text-efdr-navy">
                Créer un compte professionnel (téléphone + mot de passe)
              </h2>
              <p className="text-xs text-slate-500">
                Un compte <strong>Administrateur</strong> ne reçoit pas automatiquement l’accès
                comptable : vous devez cocher l’autorisation explicite si nécessaire.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="Nom complet" value={newUserName} onChange={(e) => setNewUserName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input required type="tel" placeholder="Numéro de téléphone" value={newUserPhone} onChange={(e) => setNewUserPhone(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input required type="password" minLength={8} placeholder="Mot de passe initial (min. 8 car.)" value={newUserPassword} onChange={(e) => setNewUserPassword(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <select value={newUserRole} onChange={(e) => setNewUserRole(e.target.value as AppUserRole)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                  <option value="admin">Profil Administrateur</option>
                  <option value="comptable">Profil Comptable</option>
                </select>
              </div>
              {newUserRole === 'admin' && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newUserAccounting}
                    onChange={(e) => setNewUserAccounting(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Accorder explicitement les droits comptables à cet administrateur
                </label>
              )}
              <div>
                <button type="submit" className="px-4 py-2 rounded-lg bg-efdr-navy text-white text-xs font-semibold">
                  Créer le compte
                </button>
              </div>
            </form>

            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {usersList.map((u) => (
                <div key={u.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-efdr-navy">{u.displayName}</p>
                    <p className="text-xs text-slate-500">
                      {u.phone} · {u.role === 'comptable' ? 'Comptable' : 'Administrateur'}
                      {' · '}
                      {u.canAccessAccounting ? 'Accès comptable autorisé' : 'Sans accès comptable'}
                      {u.source === 'env' ? ' · Configuré via serveur' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {u.role === 'admin' && u.source === 'store' && (
                      <button
                        type="button"
                        onClick={() => handleToggleAccountingAccess(u)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                          u.canAccessAccounting
                            ? 'border-amber-300 bg-amber-50 text-amber-800'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {u.canAccessAccounting ? 'Retirer accès comptable' : 'Autoriser comptabilité'}
                      </button>
                    )}
                    {u.source === 'store' && u.id !== user?.id && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiDelete(`/api/admin/users/${u.id}`);
                            await loadAdminData();
                            showToast('Compte supprimé.');
                          } catch (err) {
                            showToast(
                              err instanceof Error ? err.message : 'Suppression impossible.',
                              'error'
                            );
                          }
                        }}
                        className="text-xs text-rose-600 hover:underline px-2"
                      >
                        Supprimer
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Order Status Update Modal */}
      {activeOrder && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleUpdateOrder} className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-efdr-navy">{activeOrder.refCode}</h3>
                <p className="text-xs text-slate-500">{activeOrder.clientName} · {activeOrder.clientPhone}</p>
              </div>
              <button type="button" onClick={() => setActiveOrder(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700 space-y-1">
              <p><strong>Prestation :</strong> {activeOrder.serviceTitle || activeOrder.category} (×{activeOrder.quantity})</p>
              <p><strong>Description :</strong> {activeOrder.description}</p>
              {activeOrder.attachmentDataUrl && (
                <a href={activeOrder.attachmentDataUrl} download={activeOrder.attachmentName || 'piece-jointe'} className="inline-block text-efdr-blue-700 hover:underline pt-1">
                  Télécharger la pièce jointe ({activeOrder.attachmentName})
                </a>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Statut</label>
              <select value={orderStatus} onChange={(e) => setOrderStatus(e.target.value as OrderStatus)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                  <option key={st} value={st}>{ORDER_STATUS_LABELS[st]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Note visible au client (suivi public)</label>
              <input value={orderPublicNote} onChange={(e) => setOrderPublicNote(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Note interne (privée)</label>
              <textarea rows={2} value={orderInternalNote} onChange={(e) => setOrderInternalNote(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex items-center justify-between pt-2">
              <a
                href={getWhatsAppUrl(`Bonjour ${activeOrder.clientName}, concernant votre demande ${activeOrder.refCode}, le statut est désormais : ${ORDER_STATUS_LABELS[orderStatus]}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-efdr-green-700 hover:underline"
              >
                <MessageCircle className="w-4 h-4" />
                Notifier par WhatsApp
              </a>
              <div className="flex gap-2">
                <button type="button" onClick={() => setActiveOrder(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Fermer</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold">Mettre à jour</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Quick Quote Modal */}
      {quoteModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateQuote} className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-efdr-navy">Nouveau devis commercial</h3>
            <input required placeholder="Nom du client" value={qClientName} onChange={(e) => setQClientName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input placeholder="Téléphone" value={qClientPhone} onChange={(e) => setQClientPhone(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <input placeholder="Réf. commande" value={qOrderRef} onChange={(e) => setQOrderRef(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <input required placeholder="Désignation prestation" value={qDesignation} onChange={(e) => setQDesignation(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input type="number" min={1} placeholder="Quantité" value={qQty} onChange={(e) => setQQty(Number(e.target.value))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
              <input type="number" min={0} placeholder="Prix unitaire FCFA" value={qUnitPrice} onChange={(e) => setQUnitPrice(Number(e.target.value))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
            </div>
            <textarea rows={2} placeholder="Conditions / délai" value={qNotes} onChange={(e) => setQNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <p className="text-right font-mono text-sm font-bold text-efdr-navy tabular-nums">
              Total : {formatFCFA(qQty * qUnitPrice)}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setQuoteModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Annuler</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold">Créer le devis</button>
            </div>
          </form>
        </div>
      )}

      <ChangePasswordModal
        open={pwdModalOpen}
        onClose={() => setPwdModalOpen(false)}
        onSuccess={() => onNavigate('login')}
      />
    </div>
  );
}
