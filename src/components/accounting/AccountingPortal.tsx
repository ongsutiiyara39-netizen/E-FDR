import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  FileText,
  Wallet,
  Calculator,
  ClipboardList,
  ShieldAlert,
  Settings,
  LogOut,
  History,
  ArrowLeft,
  KeyRound,
  Download,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePublicData } from '../../context/PublicDataContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch, apiPut, getAuthToken } from '../../lib/apiClient';
import {
  formatTimestampFR,
  OFFICIAL_CENTER,
} from '../../lib/constants';
import type {
  AccountingSettings,
  AuditLogItem,
  CashClosingItem,
  CashEntryItem,
  CashExitItem,
  InvoiceItem,
  OrderRequest,
  PageRoute,
} from '../../types';
import { ChangePasswordModal } from '../auth/ChangePasswordModal';
import { LoginPage } from '../auth/LoginPage';
import { OrderStatusBadge } from '../common/StatusBadge';
import { AccountingDashboard } from './AccountingDashboard';
import { CashRegisterManager } from './CashRegisterManager';
import { InvoicesManager } from './InvoicesManager';

type AccTab =
  | 'dashboard'
  | 'invoices'
  | 'orders'
  | 'cash'
  | 'closing'
  | 'audit'
  | 'settings';

const DEFAULT_ACC_SETTINGS: AccountingSettings = {
  legalEntity: 'ETS FIEF DES ROIS (E-FDR SERVICE)',
  taxIdIfu: '',
  rccm: '',
  bankDetails: '',
  mobileMoneyInfo: '',
  initialCashBalance: 0,
  invoicePrefix: 'FAC',
  quotePrefix: 'DEV',
  invoiceFooterNote: '',
};

export function AccountingPortal({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { user, authReady, isAdmin, isAccountingAuthorized, logout } = useAuth();
  const { siteSettings } = usePublicData();
  const { showToast } = useToast();

  const [tab, setTab] = useState<AccTab>('dashboard');
  const [loading, setLoading] = useState(false);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [orders, setOrders] = useState<OrderRequest[]>([]);
  const [entries, setEntries] = useState<CashEntryItem[]>([]);
  const [exits, setExits] = useState<CashExitItem[]>([]);
  const [closings, setClosings] = useState<CashClosingItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [accSettings, setAccSettings] = useState<AccountingSettings>(DEFAULT_ACC_SETTINGS);
  const [preselectedOrder, setPreselectedOrder] = useState<OrderRequest | null>(null);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [exportingBackup, setExportingBackup] = useState(false);

  const loadAccountingData = useCallback(async () => {
    if (!isAccountingAuthorized) return;
    setLoading(true);
    try {
      const data = await apiFetch<{
        invoices: InvoiceItem[];
        orders: OrderRequest[];
        cashEntries: CashEntryItem[];
        cashExits: CashExitItem[];
        cashClosings: CashClosingItem[];
        auditLogs: AuditLogItem[];
        accountingSettings?: AccountingSettings;
      }>('/api/accounting/overview');

      setInvoices(data.invoices || []);
      setOrders(data.orders || []);
      setEntries(data.cashEntries || []);
      setExits(data.cashExits || []);
      setClosings(data.cashClosings || []);
      setAuditLogs(data.auditLogs || []);
      if (data.accountingSettings) {
        setAccSettings({ ...DEFAULT_ACC_SETTINGS, ...data.accountingSettings });
      }
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les données comptables.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [isAccountingAuthorized, showToast]);

  useEffect(() => {
    if (authReady && isAccountingAuthorized) {
      loadAccountingData();
    }
  }, [authReady, isAccountingAuthorized, loadAccountingData]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiPut<{ accountingSettings: AccountingSettings }>(
        '/api/accounting/settings',
        {
          legalEntity: accSettings.legalEntity.trim().slice(0, 160),
          taxIdIfu: (accSettings.taxIdIfu || '').trim().slice(0, 80),
          rccm: (accSettings.rccm || '').trim().slice(0, 80),
          bankDetails: (accSettings.bankDetails || '').trim().slice(0, 300),
          mobileMoneyInfo: (accSettings.mobileMoneyInfo || '').trim().slice(0, 200),
          initialCashBalance: Math.max(0, Number(accSettings.initialCashBalance) || 0),
          invoicePrefix: (accSettings.invoicePrefix || 'FAC').trim().slice(0, 16).toUpperCase(),
          quotePrefix: (accSettings.quotePrefix || 'DEV').trim().slice(0, 16).toUpperCase(),
          invoiceFooterNote: (accSettings.invoiceFooterNote || '').trim().slice(0, 400),
        }
      );
      if (res.accountingSettings) {
        setAccSettings({ ...DEFAULT_ACC_SETTINGS, ...res.accountingSettings });
      }
      showToast('Paramètres comptables enregistrés.');
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer les paramètres comptables.',
        'error'
      );
    }
  };

  const handleExportBackup = async () => {
    setExportingBackup(true);
    try {
      const token = getAuthToken();
      const response = await fetch('/api/accounting/backup', {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.ok) {
        throw new Error('Impossible de télécharger la sauvegarde.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `E-FDR-Backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Sauvegarde JSON exportée avec succès.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erreur lors de l’export de sauvegarde.',
        'error'
      );
    } finally {
      setExportingBackup(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center text-sm text-slate-500">
        Vérification de la session sécurisée...
      </div>
    );
  }

  // Gate 1: Not signed in — render phone + password login page
  if (!user) {
    return <LoginPage onNavigate={onNavigate} intendedRoute="accounting" />;
  }

  // Gate 2: Signed in, but NOT authorized for accounting (including admins without explicit grant)
  if (!isAccountingAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-16 bg-slate-50">
        <div className="max-w-md w-full bg-white border border-rose-200 rounded-2xl p-8 space-y-5 text-center shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-rose-900">
              Accès refusé
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Le profil <strong>{user.displayName}</strong> ({user.phone}) ne dispose pas des
              droits comptables requis. Un compte administrateur n’a pas automatiquement accès aux
              données financières sans autorisation explicite du propriétaire.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="w-full py-2.5 rounded-lg bg-efdr-blue-700 text-white text-sm font-semibold hover:bg-efdr-blue-800"
              >
                Aller à l’espace administration
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await logout();
                onNavigate('login');
              }}
              className="w-full py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
            >
              Se déconnecter / Changer de compte
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="text-xs text-slate-500 hover:text-slate-800 py-1"
            >
              Retourner au site vitrine
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: AccTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
    { id: 'invoices', label: 'Factures', icon: FileText },
    { id: 'orders', label: 'Commandes à facturer', icon: ClipboardList },
    { id: 'cash', label: 'Journal de caisse', icon: Wallet },
    { id: 'closing', label: 'Arrêté de caisse', icon: Calculator },
    { id: 'audit', label: 'Journal d’audit', icon: History },
    { id: 'settings', label: 'Paramètres', icon: Settings },
  ];

  return (
    <div className="min-h-[85vh] bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="no-print lg:w-64 shrink-0 bg-efdr-navy text-slate-200 flex flex-col justify-between">
        <div className="p-5 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
            <div className="bg-white rounded-lg p-1 shrink-0">
              <img
                src={OFFICIAL_CENTER.logoWhite}
                alt="E-FDR SERVICE"
                className="w-8 h-8 object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-white truncate">Espace Comptable</p>
              <p className="text-[11px] text-emerald-400 truncate">{user.phone}</p>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-efdr-blue-700 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-slate-800 space-y-2">
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-200 hover:bg-slate-800"
          >
            <ClipboardList className="w-4 h-4" />
            Espace administration
          </button>
          <button
            type="button"
            onClick={() => setPwdModalOpen(true)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
          >
            <KeyRound className="w-4 h-4" />
            Changer le mot de passe
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" />
            Voir le site public
          </button>
          <button
            type="button"
            onClick={async () => {
              await logout();
              onNavigate('login');
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-rose-300 hover:bg-rose-950/50"
          >
            <LogOut className="w-4 h-4" />
            Déconnexion sécurisée
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-efdr-navy">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Connecté : {user.displayName} · Accès vérifié côté serveur · Déconnexion auto après 30 min
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              disabled={exportingBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {exportingBackup ? 'Export...' : 'Sauvegarde JSON'}
            </button>
            <button
              type="button"
              onClick={loadAccountingData}
              disabled={loading}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {loading ? 'Actualisation...' : 'Actualiser'}
            </button>
          </div>
        </div>

        {tab === 'dashboard' && (
          <AccountingDashboard
            invoices={invoices}
            entries={entries}
            exits={exits}
            closings={closings}
            openingCashBalance={accSettings.initialCashBalance}
            siteSettings={siteSettings}
          />
        )}

        {tab === 'invoices' && (
          <InvoicesManager
            invoices={invoices}
            orders={orders}
            siteSettings={siteSettings}
            accountingSettings={accSettings}
            preselectedOrder={preselectedOrder}
            onClearPreselectedOrder={() => setPreselectedOrder(null)}
            onRefresh={loadAccountingData}
          />
        )}

        {tab === 'orders' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="font-display text-sm font-bold text-efdr-navy">
                Demandes & commandes en ligne prêtes à facturer
              </h2>
            </div>
            {orders.length === 0 ? (
              <p className="p-8 text-sm text-slate-500">Aucune commande en ligne enregistrée.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Référence</th>
                      <th className="py-3 px-4">Client</th>
                      <th className="py-3 px-4">Prestation</th>
                      <th className="py-3 px-4">Statut</th>
                      <th className="py-3 px-4 text-right">Facturation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-efdr-navy">
                          {ord.refCode}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{ord.clientName}</p>
                          <p className="text-xs text-slate-500 tabular-nums">{ord.clientPhone}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">
                          {ord.items && ord.items.length > 0
                            ? `Boutique (${ord.items.length} réf.) : ${ord.items.map((it) => `${it.name} ×${it.quantity}`).join(', ')}`
                            : `${ord.serviceTitle || ord.category} (×${ord.quantity})`}
                        </td>
                        <td className="py-3 px-4">
                          <OrderStatusBadge status={ord.status} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          {ord.invoiceId ? (
                            <span className="text-xs font-medium text-efdr-green-700">Facturée</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setPreselectedOrder(ord);
                                setTab('invoices');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-efdr-blue-700 text-white text-xs font-semibold hover:bg-efdr-blue-800"
                            >
                              Créer une facture
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'cash' && (
          <CashRegisterManager
            entries={entries}
            exits={exits}
            closings={closings}
            openingCashBalance={accSettings.initialCashBalance}
            siteSettings={siteSettings}
            mode="journal"
            onRefresh={loadAccountingData}
          />
        )}

        {tab === 'closing' && (
          <CashRegisterManager
            entries={entries}
            exits={exits}
            closings={closings}
            openingCashBalance={accSettings.initialCashBalance}
            siteSettings={siteSettings}
            mode="cloture"
            onRefresh={loadAccountingData}
          />
        )}

        {tab === 'audit' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="font-display text-sm font-bold text-efdr-navy">
                Journal de sécurité & traçabilité
              </h2>
            </div>
            {auditLogs.length === 0 ? (
              <p className="p-8 text-sm text-slate-500">Aucun événement journalisé.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Date & heure</th>
                      <th className="py-3 px-4">Action</th>
                      <th className="py-3 px-4">Détail</th>
                      <th className="py-3 px-4">Auteur</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2.5 px-4 tabular-nums whitespace-nowrap text-slate-500">
                          {formatTimestampFR(log.createdAt)}
                        </td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-efdr-navy whitespace-nowrap">
                          {log.action}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{log.summary}</td>
                        <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">{log.actorEmail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-5"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-efdr-navy">
                Mentions légales & paramètres de facturation
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Aucun identifiant fiscal n’est inventé par défaut. Renseignez ici les mentions officielles d’ETS FIEF DES ROIS dès validation.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Entité légale</label>
                <input
                  type="text"
                  required
                  value={accSettings.legalEntity}
                  onChange={(e) => setAccSettings({ ...accSettings, legalEntity: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Numéro IFU (optionnel)</label>
                <input
                  type="text"
                  value={accSettings.taxIdIfu || ''}
                  onChange={(e) => setAccSettings({ ...accSettings, taxIdIfu: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="À renseigner"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">RCCM (optionnel)</label>
                <input
                  type="text"
                  value={accSettings.rccm || ''}
                  onChange={(e) => setAccSettings({ ...accSettings, rccm: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="À renseigner"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Solde initial de caisse espèces (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  value={accSettings.initialCashBalance}
                  onChange={(e) => setAccSettings({ ...accSettings, initialCashBalance: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Préfixe facture</label>
                  <input
                    type="text"
                    value={accSettings.invoicePrefix}
                    onChange={(e) => setAccSettings({ ...accSettings, invoicePrefix: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Préfixe devis</label>
                  <input
                    type="text"
                    value={accSettings.quotePrefix}
                    onChange={(e) => setAccSettings({ ...accSettings, quotePrefix: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Compte Mobile Money (affiché PDF)</label>
                <input
                  type="text"
                  value={accSettings.mobileMoneyInfo || ''}
                  onChange={(e) => setAccSettings({ ...accSettings, mobileMoneyInfo: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Coordonnées bancaires (optionnel)</label>
                <input
                  type="text"
                  value={accSettings.bankDetails || ''}
                  onChange={(e) => setAccSettings({ ...accSettings, bankDetails: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Note pied de page facture</label>
                <input
                  type="text"
                  value={accSettings.invoiceFooterNote || ''}
                  onChange={(e) => setAccSettings({ ...accSettings, invoiceFooterNote: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700"
            >
              Enregistrer les paramètres
            </button>
          </form>
        )}
      </main>
      <ChangePasswordModal
        open={pwdModalOpen}
        onClose={() => setPwdModalOpen(false)}
        onSuccess={() => onNavigate('login')}
      />
    </div>
  );
}
