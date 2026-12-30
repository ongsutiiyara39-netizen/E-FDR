import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileDown, FileSpreadsheet, Wallet, TrendingUp, TrendingDown, FileText } from 'lucide-react';
import {
  EXPENSE_CATEGORY_LABELS,
  formatDateFR,
  formatFCFA,
  PAYMENT_METHOD_LABELS,
  REVENUE_CATEGORY_LABELS,
  todayISO,
} from '../../lib/constants';
import { exportCashJournalToExcel, exportInvoicesToExcel } from '../../lib/excelExport';
import { generateCashStatementPDF } from '../../lib/pdfExport';
import type {
  CashClosingItem,
  CashEntryItem,
  CashExitItem,
  ExpenseCategory,
  InvoiceItem,
  RevenueCategory,
  SiteSettings,
} from '../../types';
import { InvoiceStatusBadge } from '../common/StatusBadge';

type PeriodFilter = 'jour' | 'semaine' | 'mois' | 'personnalise';

interface AccountingDashboardProps {
  invoices: InvoiceItem[];
  entries: CashEntryItem[];
  exits: CashExitItem[];
  closings: CashClosingItem[];
  openingCashBalance: number;
  siteSettings: SiteSettings;
}

export function AccountingDashboard({
  invoices,
  entries,
  exits,
  closings,
  openingCashBalance,
  siteSettings,
}: AccountingDashboardProps) {
  const today = todayISO();
  const [period, setPeriod] = useState<PeriodFilter>('mois');
  const [customStart, setCustomStart] = useState(today.slice(0, 8) + '01');
  const [customEnd, setCustomEnd] = useState(today);

  const dateRange = useMemo(() => {
    if (period === 'jour') return { start: today, end: today, label: `Journée du ${formatDateFR(today)}` };
    if (period === 'semaine') {
      const d = new Date(`${today}T00:00:00`);
      d.setDate(d.getDate() - 6);
      const start = d.toISOString().slice(0, 10);
      return { start, end: today, label: `7 derniers jours (${formatDateFR(start)} - ${formatDateFR(today)})` };
    }
    if (period === 'mois') {
      const start = today.slice(0, 8) + '01';
      return { start, end: today, label: `Mois en cours (${today.slice(0, 7)})` };
    }
    return { start: customStart, end: customEnd, label: `Du ${formatDateFR(customStart)} au ${formatDateFR(customEnd)}` };
  }, [period, today, customStart, customEnd]);

  const inRange = (d: string) => d >= dateRange.start && d <= dateRange.end;

  const filteredEntries = useMemo(() => entries.filter((e) => inRange(e.date)), [entries, dateRange]);
  const filteredExits = useMemo(() => exits.filter((e) => inRange(e.date)), [exits, dateRange]);
  const filteredInvoices = useMemo(() => invoices.filter((i) => inRange(i.issueDate)), [invoices, dateRange]);

  // STRICT RULE: Unpaid invoices NEVER count as received revenue. Only real CashEntry movements count!
  const metrics = useMemo(() => {
    const todayIn = entries.filter((e) => e.date === today).reduce((s, e) => s + e.amount, 0);
    const todayOut = exits.filter((e) => e.date === today).reduce((s, e) => s + e.amount, 0);

    // Physical cash drawer balance ONLY includes 'especes'
    const allCashIn = entries
      .filter((e) => e.paymentMethod === 'especes')
      .reduce((s, e) => s + e.amount, 0);
    const allCashOut = exits
      .filter((e) => e.paymentMethod === 'especes')
      .reduce((s, e) => s + e.amount, 0);
    const theoreticalCashBalance = openingCashBalance + allCashIn - allCashOut;

    const periodInTotal = filteredEntries.reduce((s, e) => s + e.amount, 0);
    const periodOutTotal = filteredExits.reduce((s, e) => s + e.amount, 0);
    const periodMobileIn = filteredEntries
      .filter((e) => e.paymentMethod === 'mobile_money')
      .reduce((s, e) => s + e.amount, 0);
    const periodBankIn = filteredEntries
      .filter((e) => e.paymentMethod === 'virement')
      .reduce((s, e) => s + e.amount, 0);
    const periodCashIn = filteredEntries
      .filter((e) => e.paymentMethod === 'especes')
      .reduce((s, e) => s + e.amount, 0);

    const issuedInvoices = filteredInvoices.filter((i) => i.status !== 'brouillon');
    const paidCount = filteredInvoices.filter((i) => i.status === 'payee').length;
    const partialCount = filteredInvoices.filter((i) => i.status === 'partiellement_payee').length;
    const unpaidCount = filteredInvoices.filter(
      (i) => i.status === 'impayee' || i.status === 'emise'
    ).length;
    const draftCount = filteredInvoices.filter((i) => i.status === 'brouillon').length;

    const totalInvoicedAmount = issuedInvoices
      .filter((i) => i.status !== 'annulee' && i.status !== 'remboursee')
      .reduce((s, i) => s + i.total, 0);
    const totalPendingReceivable = issuedInvoices
      .filter((i) => i.status !== 'annulee' && i.status !== 'remboursee')
      .reduce((s, i) => s + i.remainingAmount, 0);

    return {
      todayIn,
      todayOut,
      theoreticalCashBalance,
      periodInTotal,
      periodOutTotal,
      periodMobileIn,
      periodBankIn,
      periodCashIn,
      issuedCount: issuedInvoices.length,
      paidCount,
      partialCount,
      unpaidCount,
      draftCount,
      totalInvoicedAmount,
      totalPendingReceivable,
    };
  }, [entries, exits, filteredEntries, filteredExits, filteredInvoices, openingCashBalance, today]);

  // Monthly chart (last 6 months)
  const monthlyData = useMemo(() => {
    const map = new Map<string, { month: string; recettes: number; depenses: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
      map.set(key, { month: label, recettes: 0, depenses: 0 });
    }
    entries.forEach((e) => {
      const key = e.date.slice(0, 7);
      const row = map.get(key);
      if (row) row.recettes += e.amount;
    });
    exits.forEach((e) => {
      const key = e.date.slice(0, 7);
      const row = map.get(key);
      if (row) row.depenses += e.amount;
    });
    return Array.from(map.values());
  }, [entries, exits]);

  const revenueCategoryData = useMemo(() => {
    const cats: RevenueCategory[] = ['materiel', 'prestation', 'formation', 'autre'];
    return cats.map((cat) => {
      const amount = filteredEntries
        .filter((e) => (e.revenueCategory || 'prestation') === cat)
        .reduce((s, e) => s + e.amount, 0);
      return {
        key: cat,
        category: REVENUE_CATEGORY_LABELS[cat],
        montant: amount,
      };
    });
  }, [filteredEntries]);

  const stockPurchaseTotal = useMemo(
    () =>
      filteredExits
        .filter((e) => e.category === 'stock_materiel')
        .reduce((s, e) => s + e.amount, 0),
    [filteredExits]
  );

  const otherExpensesTotal = useMemo(
    () =>
      filteredExits
        .filter((e) => e.category !== 'stock_materiel')
        .reduce((s, e) => s + e.amount, 0),
    [filteredExits]
  );

  const expenseCategoryData = useMemo(() => {
    const cats = Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[];
    return cats.map((cat) => ({
      category: EXPENSE_CATEGORY_LABELS[cat],
      montant: filteredExits
        .filter((e) => e.category === cat)
        .reduce((s, e) => s + e.amount, 0),
    }));
  }, [filteredExits]);

  const recentOps = useMemo(() => {
    const combined = [
      ...entries.map((e) => ({
        id: `in-${e.id}`,
        date: e.date,
        type: 'Entrée' as const,
        label: e.motif,
        party: e.origin,
        method: PAYMENT_METHOD_LABELS[e.paymentMethod],
        amount: e.amount,
      })),
      ...exits.map((e) => ({
        id: `out-${e.id}`,
        date: e.date,
        type: 'Sortie' as const,
        label: `${EXPENSE_CATEGORY_LABELS[e.category]} — ${e.motif}`,
        party: e.beneficiary,
        method: PAYMENT_METHOD_LABELS[e.paymentMethod],
        amount: -e.amount,
      })),
    ];
    return combined.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  }, [entries, exits]);

  return (
    <div className="space-y-6">
      {/* Toolbar: Period filters & Exports */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {([
            ['jour', 'Aujourd’hui'],
            ['semaine', '7 jours'],
            ['mois', 'Ce mois'],
            ['personnalise', 'Personnalisé'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                period === key
                  ? 'bg-efdr-navy text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
          {period === 'personnalise' && (
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-md border border-slate-300 px-2 py-1"
              />
              <span>au</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-md border border-slate-300 px-2 py-1"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              generateCashStatementPDF(
                filteredEntries,
                filteredExits,
                dateRange.label,
                openingCashBalance,
                siteSettings
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export PDF Caisse
          </button>
          <button
            type="button"
            onClick={() => exportCashJournalToExcel(filteredEntries, filteredExits, closings)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-efdr-green-600" />
            Excel Caisse
          </button>
          <button
            type="button"
            onClick={() => exportInvoicesToExcel(filteredInvoices)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-efdr-blue-700" />
            Excel Factures
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Recettes encaissées aujourd’hui</span>
            <TrendingUp className="w-4 h-4 text-efdr-green-600" />
          </div>
          <p className="font-mono text-2xl font-bold text-efdr-navy tabular-nums">
            {formatFCFA(metrics.todayIn)}
          </p>
          <p className="text-xs text-slate-500">
            Hors factures impayées
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Dépenses du jour</span>
            <TrendingDown className="w-4 h-4 text-rose-600" />
          </div>
          <p className="font-mono text-2xl font-bold text-rose-700 tabular-nums">
            {formatFCFA(metrics.todayOut)}
          </p>
          <p className="text-xs text-slate-500">
            Sorties enregistrées ce jour
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Solde théorique Caisse (Espèces)</span>
            <Wallet className="w-4 h-4 text-efdr-blue-700" />
          </div>
          <p className="font-mono text-2xl font-bold text-efdr-blue-800 tabular-nums">
            {formatFCFA(metrics.theoreticalCashBalance)}
          </p>
          <p className="text-xs text-slate-500">
            Initial {formatFCFA(openingCashBalance)} · Hors Mobile Money / Virements
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Factures émises ({dateRange.label.split(' ')[0]})</span>
            <FileText className="w-4 h-4 text-slate-500" />
          </div>
          <p className="font-mono text-2xl font-bold text-efdr-navy tabular-nums">
            {metrics.issuedCount}
          </p>
          <p className="text-xs text-slate-600 tabular-nums">
            {metrics.paidCount} payées · {metrics.partialCount} partielles · {metrics.unpaidCount} impayées
          </p>
        </div>
      </div>

      {/* Period Summary distinguishing Cash vs Electronic vs Invoiced */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
        <div>
          <p className="text-xs text-slate-500">Total facturé (période)</p>
          <p className="font-mono text-base font-bold text-efdr-navy tabular-nums mt-1">
            {formatFCFA(metrics.totalInvoicedAmount)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Reste à recouvrer</p>
          <p className="font-mono text-base font-bold text-amber-700 tabular-nums mt-1">
            {formatFCFA(metrics.totalPendingReceivable)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Encaissé Espèces</p>
          <p className="font-mono text-base font-bold text-efdr-green-700 tabular-nums mt-1">
            {formatFCFA(metrics.periodCashIn)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Encaissé Mobile Money</p>
          <p className="font-mono text-base font-bold text-efdr-blue-700 tabular-nums mt-1">
            {formatFCFA(metrics.periodMobileIn)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Encaissé Virements</p>
          <p className="font-mono text-base font-bold text-slate-800 tabular-nums mt-1">
            {formatFCFA(metrics.periodBankIn)}
          </p>
        </div>
      </div>

      {/* Breakdown by activity (strictly collected payments only) & stock purchases */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-display text-sm font-bold text-efdr-navy">
              Répartition des recettes encaissées par activité ({dateRange.label})
            </h3>
            <p className="text-xs text-slate-500">
              Calculée uniquement sur les encaissements réels. Les factures impayées ne sont jamais comptées.
            </p>
          </div>
          <span className="font-mono text-sm font-bold text-efdr-green-700 tabular-nums">
            Total encaissé : {formatFCFA(metrics.periodInTotal)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {revenueCategoryData.map((row) => (
            <div key={row.key} className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <p className="text-xs text-slate-600">{row.category}</p>
              <p className="font-mono text-base font-bold text-efdr-navy tabular-nums mt-1">
                {formatFCFA(row.montant)}
              </p>
            </div>
          ))}
          <div className="bg-rose-50 border border-rose-200 rounded-lg p-3.5">
            <p className="text-xs text-rose-800">Achats / stock matériel</p>
            <p className="font-mono text-base font-bold text-rose-700 tabular-nums mt-1">
              {formatFCFA(stockPurchaseTotal)}
            </p>
            <p className="text-[11px] text-rose-700/80 mt-0.5 tabular-nums">
              Autres charges : {formatFCFA(otherExpensesTotal)}
            </p>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-sm font-bold text-efdr-navy mb-4">
            Évolution mensuelle des recettes encaissées & dépenses (FCFA)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: unknown) => formatFCFA(Number(val))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="recettes" name="Recettes encaissées" fill="#0a8f48" radius={[4, 4, 0, 0]} />
                <Bar dataKey="depenses" name="Dépenses" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-sm font-bold text-efdr-navy mb-4">
            Dépenses par catégorie ({dateRange.label})
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={expenseCategoryData} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="category" width={100} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: unknown) => formatFCFA(Number(val))} />
                <Bar dataKey="montant" name="Montant" fill="#1a2cc7" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Operations & Draft/Unpaid Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-display text-sm font-bold text-efdr-navy">
              Dernières opérations de caisse
            </h3>
          </div>
          {recentOps.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">Aucune opération enregistrée pour le moment.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Opération</th>
                    <th className="py-2.5 px-4">Mode</th>
                    <th className="py-2.5 px-4 text-right">Montant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentOps.map((op) => (
                    <tr key={op.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateFR(op.date)}
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-slate-800 truncate max-w-[220px]">{op.label}</p>
                        <p className="text-xs text-slate-500 truncate max-w-[220px]">{op.party}</p>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">{op.method}</td>
                      <td
                        className={`py-2.5 px-4 font-mono text-xs font-semibold text-right tabular-nums whitespace-nowrap ${
                          op.amount >= 0 ? 'text-efdr-green-700' : 'text-rose-700'
                        }`}
                      >
                        {op.amount >= 0 ? '+' : ''}
                        {formatFCFA(op.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-display text-sm font-bold text-efdr-navy">
              Dernières factures
            </h3>
          </div>
          {invoices.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">Aucune facture créée.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {invoices.slice(0, 6).map((inv) => (
                <div key={inv.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-efdr-navy">
                      {inv.invoiceNumber}
                    </p>
                    <p className="text-xs text-slate-600 truncate">{inv.clientName}</p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <p className="font-mono text-xs font-semibold tabular-nums">
                      {formatFCFA(inv.total)}
                    </p>
                    <InvoiceStatusBadge status={inv.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
