import React, { useMemo, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  Plus,
  Minus,
  FileUp,
  FileDown,
  FileSpreadsheet,
  Calculator,
  X,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import {
  ALLOWED_ATTACHMENT_TYPES,
  EXPENSE_CATEGORY_LABELS,
  formatDateFR,
  formatFCFA,
  MAX_ATTACHMENT_BYTES,
  PAYMENT_METHOD_LABELS,
  SETTLED_PAYMENT_METHODS,
  todayISO,
} from '../../lib/constants';
import { exportCashJournalToExcel } from '../../lib/excelExport';
import {
  ACCOUNTANT_EMAIL,
  db,
  handleFirestoreError,
  logAuditEvent,
  OperationType,
} from '../../lib/firebase';
import { generateCashStatementPDF } from '../../lib/pdfExport';
import type {
  CashClosingItem,
  CashEntryItem,
  CashExitItem,
  ExpenseCategory,
  SettledPaymentMethod,
  SiteSettings,
} from '../../types';

interface CashRegisterManagerProps {
  entries: CashEntryItem[];
  exits: CashExitItem[];
  closings: CashClosingItem[];
  openingCashBalance: number;
  siteSettings: SiteSettings;
  mode: 'journal' | 'cloture';
  onRefresh: () => Promise<void>;
}

export function CashRegisterManager({
  entries,
  exits,
  closings,
  openingCashBalance,
  siteSettings,
  mode,
  onRefresh,
}: CashRegisterManagerProps) {
  const { showToast } = useToast();

  const [typeFilter, setTypeFilter] = useState<'tous' | 'entree' | 'sortie'>('tous');
  const [methodFilter, setMethodFilter] = useState<string>('tous');
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');

  // Modal state
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [isCorrection, setIsCorrection] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('');

  // Entry form
  const [inDate, setInDate] = useState(todayISO());
  const [inMotif, setInMotif] = useState('');
  const [inOrigin, setInOrigin] = useState('');
  const [inAmount, setInAmount] = useState<number>(0);
  const [inMethod, setInMethod] = useState<SettledPaymentMethod>('especes');
  const [inInvoiceRef, setInInvoiceRef] = useState('');
  const [inObs, setInObs] = useState('');

  // Exit form
  const [outDate, setOutDate] = useState(todayISO());
  const [outBeneficiary, setOutBeneficiary] = useState('');
  const [outMotif, setOutMotif] = useState('');
  const [outCategory, setOutCategory] = useState<ExpenseCategory>('fournitures');
  const [outAmount, setOutAmount] = useState<number>(0);
  const [outMethod, setOutMethod] = useState<SettledPaymentMethod>('especes');
  const [outObs, setOutObs] = useState('');
  const [receipt, setReceipt] = useState<{ name: string; type: string; dataUrl: string } | null>(null);

  // Cash closing form
  const [closeDate, setCloseDate] = useState(todayISO());
  const [countedCash, setCountedCash] = useState<number>(0);
  const [varianceExplanation, setVarianceExplanation] = useState('');

  const cashTotals = useMemo(() => {
    const cashIn = entries
      .filter((e) => e.paymentMethod === 'especes')
      .reduce((s, e) => s + e.amount, 0);
    const cashOut = exits
      .filter((e) => e.paymentMethod === 'especes')
      .reduce((s, e) => s + e.amount, 0);
    const mobileIn = entries
      .filter((e) => e.paymentMethod === 'mobile_money')
      .reduce((s, e) => s + e.amount, 0);
    const bankIn = entries
      .filter((e) => e.paymentMethod === 'virement')
      .reduce((s, e) => s + e.amount, 0);
    const otherIn = entries
      .filter((e) => e.paymentMethod === 'autre')
      .reduce((s, e) => s + e.amount, 0);
    return {
      cashIn,
      cashOut,
      theoreticalCash: openingCashBalance + cashIn - cashOut,
      mobileIn,
      bankIn,
      otherIn,
    };
  }, [entries, exits, openingCashBalance]);

  const combinedRows = useMemo(() => {
    const matchDates = (d: string) =>
      (!dateStart || d >= dateStart) && (!dateEnd || d <= dateEnd);

    const list = [
      ...(typeFilter === 'sortie'
        ? []
        : entries
            .filter((e) => matchDates(e.date))
            .filter((e) => methodFilter === 'tous' || e.paymentMethod === methodFilter)
            .map((e) => ({
              id: `in_${e.id}`,
              kind: 'entree' as const,
              date: e.date,
              party: e.origin,
              motif: e.motif,
              category: e.invoiceRef || '—',
              method: e.paymentMethod,
              amount: e.amount,
              isCorrection: e.isCorrection,
              proof: e.invoiceRef || '',
              proofUrl: '',
              note: e.observation || e.correctionReason || '',
            }))),
      ...(typeFilter === 'entree'
        ? []
        : exits
            .filter((e) => matchDates(e.date))
            .filter((e) => methodFilter === 'tous' || e.paymentMethod === methodFilter)
            .map((e) => ({
              id: `out_${e.id}`,
              kind: 'sortie' as const,
              date: e.date,
              party: e.beneficiary,
              motif: e.motif,
              category: EXPENSE_CATEGORY_LABELS[e.category],
              method: e.paymentMethod,
              amount: e.amount,
              isCorrection: e.isCorrection,
              proof: e.receiptName || '',
              proofUrl: e.receiptDataUrl || '',
              note: e.observation || e.correctionReason || '',
            }))),
    ];
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [entries, exits, typeFilter, methodFilter, dateStart, dateEnd]);

  const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
      showToast('Justificatif invalide. Utilisez PNG, JPG, WEBP ou PDF.', 'error');
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      showToast('Justificatif trop lourd (max. 240 Ko).', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl.length <= 350000) {
        setReceipt({ name: file.name.slice(0, 180), type: file.type, dataUrl });
      }
    };
    reader.readAsDataURL(file);
  };

  const submitEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(inAmount);
    if (!inMotif.trim() || !inOrigin.trim() || !Number.isFinite(amt) || amt === 0) {
      showToast('Veuillez remplir tous les champs obligatoires.', 'error');
      return;
    }
    if (isCorrection && correctionReason.trim().length < 5) {
      showToast('Précisez le motif de correction.', 'error');
      return;
    }
    try {
      await addDoc(collection(db, 'cash_entries'), {
        date: inDate,
        motif: inMotif.trim().slice(0, 250),
        origin: inOrigin.trim().slice(0, 140),
        amount: amt,
        paymentMethod: inMethod,
        ...(inInvoiceRef.trim() ? { invoiceRef: inInvoiceRef.trim().slice(0, 60) } : {}),
        ...(inObs.trim() ? { observation: inObs.trim().slice(0, 600) } : {}),
        isCorrection,
        ...(isCorrection ? { correctionReason: correctionReason.trim().slice(0, 400) } : {}),
        recordedBy: ACCOUNTANT_EMAIL,
        createdAt: serverTimestamp(),
      });
      await logAuditEvent(
        isCorrection ? 'CORRECTION_ENTREE_CAISSE' : 'ENTREE_CAISSE',
        'cash_entry',
        `${inMotif.trim()} — ${formatFCFA(amt)} (${PAYMENT_METHOD_LABELS[inMethod]})`
      );
      showToast('Entrée enregistrée au journal.');
      setEntryModalOpen(false);
      setInMotif('');
      setInOrigin('');
      setInAmount(0);
      setInInvoiceRef('');
      setInObs('');
      setIsCorrection(false);
      setCorrectionReason('');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cash_entries');
    }
  };

  const submitExit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(outAmount);
    if (!outBeneficiary.trim() || !outMotif.trim() || !Number.isFinite(amt) || amt === 0) {
      showToast('Veuillez remplir tous les champs obligatoires.', 'error');
      return;
    }
    if (isCorrection && correctionReason.trim().length < 5) {
      showToast('Précisez le motif de correction.', 'error');
      return;
    }
    try {
      await addDoc(collection(db, 'cash_exits'), {
        date: outDate,
        beneficiary: outBeneficiary.trim().slice(0, 140),
        motif: outMotif.trim().slice(0, 250),
        category: outCategory,
        amount: amt,
        paymentMethod: outMethod,
        ...(receipt
          ? { receiptName: receipt.name, receiptType: receipt.type, receiptDataUrl: receipt.dataUrl }
          : {}),
        ...(outObs.trim() ? { observation: outObs.trim().slice(0, 600) } : {}),
        isCorrection,
        ...(isCorrection ? { correctionReason: correctionReason.trim().slice(0, 400) } : {}),
        recordedBy: ACCOUNTANT_EMAIL,
        createdAt: serverTimestamp(),
      });
      await logAuditEvent(
        isCorrection ? 'CORRECTION_SORTIE_CAISSE' : 'SORTIE_CAISSE',
        'cash_exit',
        `${outMotif.trim()} (${EXPENSE_CATEGORY_LABELS[outCategory]}) — ${formatFCFA(amt)}`
      );
      showToast('Sortie enregistrée au journal.');
      setExitModalOpen(false);
      setOutBeneficiary('');
      setOutMotif('');
      setOutAmount(0);
      setOutObs('');
      setReceipt(null);
      setIsCorrection(false);
      setCorrectionReason('');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cash_exits');
    }
  };

  const submitClosing = async (e: React.FormEvent) => {
    e.preventDefault();
    const counted = Number(countedCash);
    const variance = counted - cashTotals.theoreticalCash;
    if (variance !== 0 && varianceExplanation.trim().length < 3) {
      showToast('Un écart de caisse a été détecté. Une explication est obligatoire.', 'error');
      return;
    }
    try {
      await addDoc(collection(db, 'cash_closings'), {
        date: closeDate,
        openingBalance: openingCashBalance,
        totalCashIn: cashTotals.cashIn,
        totalCashOut: cashTotals.cashOut,
        theoreticalCashBalance: cashTotals.theoreticalCash,
        countedCashBalance: counted,
        variance,
        ...(varianceExplanation.trim() ? { varianceExplanation: varianceExplanation.trim().slice(0, 800) } : {}),
        closedBy: ACCOUNTANT_EMAIL,
        createdAt: serverTimestamp(),
      });
      await logAuditEvent(
        'ARRETE_DE_CAISSE',
        'cash_closing',
        `Arrêté du ${closeDate} : théorique ${formatFCFA(cashTotals.theoreticalCash)}, compté ${formatFCFA(counted)}, écart ${formatFCFA(variance)}`
      );
      showToast('Arrêté de caisse enregistré.');
      setVarianceExplanation('');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cash_closings');
    }
  };

  if (mode === 'cloture') {
    const variance = (Number(countedCash) || 0) - cashTotals.theoreticalCash;
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Solde initial espèces</p>
            <p className="font-mono text-xl font-bold text-efdr-navy tabular-nums mt-1">
              {formatFCFA(openingCashBalance)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Total entrées espèces</p>
            <p className="font-mono text-xl font-bold text-efdr-green-700 tabular-nums mt-1">
              + {formatFCFA(cashTotals.cashIn)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Total sorties espèces</p>
            <p className="font-mono text-xl font-bold text-rose-700 tabular-nums mt-1">
              - {formatFCFA(cashTotals.cashOut)}
            </p>
          </div>
          <div className="bg-efdr-navy text-white rounded-xl p-5">
            <p className="text-xs text-slate-300">Solde théorique espèces</p>
            <p className="font-mono text-xl font-bold tabular-nums mt-1">
              {formatFCFA(cashTotals.theoreticalCash)}
            </p>
          </div>
        </div>

        <form onSubmit={submitClosing} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 max-w-2xl">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-efdr-blue-700" />
            <h3 className="font-display text-lg font-bold text-efdr-navy">
              Nouvel arrêté de caisse physique
            </h3>
          </div>
          <p className="text-xs text-slate-600">
            Seules les opérations en <strong>espèces</strong> entrent dans le calcul de la caisse physique. Les encaissements Mobile Money ({formatFCFA(cashTotals.mobileIn)}) et virements ({formatFCFA(cashTotals.bankIn)}) sont suivis séparément.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date de l’arrêté</label>
              <input
                type="date"
                required
                value={closeDate}
                onChange={(e) => setCloseDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Montant réellement compté en espèces (FCFA)
              </label>
              <input
                type="number"
                required
                value={countedCash}
                onChange={(e) => setCountedCash(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          <div
            className={`rounded-lg border p-4 flex items-center justify-between ${
              variance === 0
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-300 text-amber-900'
            }`}
          >
            <span className="text-xs font-semibold">Écart constaté (Compté − Théorique)</span>
            <span className="font-mono text-base font-bold tabular-nums">
              {variance >= 0 ? '+' : ''}
              {formatFCFA(variance)}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Explication de l’écart {variance !== 0 ? '(obligatoire)' : '(optionnel)'}
            </label>
            <textarea
              rows={2}
              required={variance !== 0}
              value={varianceExplanation}
              onChange={(e) => setVarianceExplanation(e.target.value)}
              placeholder="Justifiez tout écart constaté..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700"
          >
            Valider l’arrêté de caisse
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-display text-sm font-bold text-efdr-navy">Historique des arrêtés</h3>
          </div>
          {closings.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">Aucun arrêté enregistré pour le moment.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-right">Théorique</th>
                    <th className="py-3 px-4 text-right">Compté</th>
                    <th className="py-3 px-4 text-right">Écart</th>
                    <th className="py-3 px-4">Explication</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {closings.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 px-4 text-xs tabular-nums">{formatDateFR(c.date)}</td>
                      <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">{formatFCFA(c.theoreticalCashBalance)}</td>
                      <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">{formatFCFA(c.countedCashBalance)}</td>
                      <td
                        className={`py-3 px-4 font-mono text-xs font-bold text-right tabular-nums ${
                          c.variance === 0 ? 'text-efdr-green-700' : 'text-rose-700'
                        }`}
                      >
                        {formatFCFA(c.variance)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{c.varianceExplanation || 'Conforme'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Balance distinction cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Caisse physique (Espèces)</p>
          <p className="font-mono text-xl font-bold text-efdr-navy tabular-nums mt-1">
            {formatFCFA(cashTotals.theoreticalCash)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Mobile Money (séparé)</p>
          <p className="font-mono text-xl font-bold text-efdr-blue-700 tabular-nums mt-1">
            {formatFCFA(cashTotals.mobileIn)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Virements bancaires (séparé)</p>
          <p className="font-mono text-xl font-bold text-slate-800 tabular-nums mt-1">
            {formatFCFA(cashTotals.bankIn)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Autres encaissements</p>
          <p className="font-mono text-xl font-bold text-slate-700 tabular-nums mt-1">
            {formatFCFA(cashTotals.otherIn)}
          </p>
        </div>
      </div>

      {/* Filters & actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'tous' | 'entree' | 'sortie')}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="tous">Entrées & Sorties</option>
            <option value="entree">Entrées uniquement</option>
            <option value="sortie">Sorties uniquement</option>
          </select>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="tous">Tous modes</option>
            {SETTLED_PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABELS[m]}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dateStart}
            onChange={(e) => setDateStart(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
          />
          <input
            type="date"
            value={dateEnd}
            onChange={(e) => setDateEnd(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => generateCashStatementPDF(entries, exits, 'Complet', openingCashBalance, siteSettings)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileDown className="w-4 h-4" />
            PDF
          </button>
          <button
            type="button"
            onClick={() => exportCashJournalToExcel(entries, exits, closings)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="w-4 h-4 text-efdr-green-600" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => {
              setIsCorrection(false);
              setEntryModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700"
          >
            <Plus className="w-4 h-4" />
            Entrée
          </button>
          <button
            type="button"
            onClick={() => {
              setIsCorrection(false);
              setExitModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
          >
            <Minus className="w-4 h-4" />
            Sortie / Dépense
          </button>
        </div>
      </div>

      {/* Journal Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {combinedRows.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">Aucun mouvement de caisse trouvé.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Client / Bénéficiaire</th>
                  <th className="py-3 px-4">Motif</th>
                  <th className="py-3 px-4">Réf / Catégorie</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4 text-right">Entrée</th>
                  <th className="py-3 px-4 text-right">Sortie</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {combinedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateFR(row.date)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                      <span className={row.kind === 'entree' ? 'text-efdr-green-700' : 'text-rose-700'}>
                        {row.isCorrection ? 'Correction ' : ''}
                        {row.kind === 'entree' ? 'Entrée' : 'Sortie'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-800">{row.party}</td>
                    <td className="py-3 px-4">
                      <p className="text-slate-800">{row.motif}</p>
                      {row.note && <p className="text-xs text-slate-500">{row.note}</p>}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {row.proofUrl ? (
                        <a
                          href={row.proofUrl}
                          download={row.proof || 'justificatif'}
                          className="text-efdr-blue-700 hover:underline"
                        >
                          {row.category} · Justif.
                        </a>
                      ) : (
                        row.category
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {PAYMENT_METHOD_LABELS[row.method]}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-efdr-green-700 text-right tabular-nums whitespace-nowrap">
                      {row.kind === 'entree' ? formatFCFA(row.amount) : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-rose-700 text-right tabular-nums whitespace-nowrap">
                      {row.kind === 'sortie' ? formatFCFA(row.amount) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Entry Modal */}
      {entryModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={submitEntry} className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <h3 className="font-display text-lg font-bold text-efdr-navy">Nouvelle entrée d’argent</h3>
              <button type="button" onClick={() => setEntryModalOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
                <input type="date" required value={inDate} onChange={(e) => setInDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Montant (FCFA) *</label>
                <input type="number" required value={inAmount} onChange={(e) => setInAmount(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Client ou origine *</label>
                <input type="text" required value={inOrigin} onChange={(e) => setInOrigin(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mode de paiement *</label>
                <select value={inMethod} onChange={(e) => setInMethod(e.target.value as SettledPaymentMethod)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                  {SETTLED_PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Motif *</label>
              <input type="text" required value={inMotif} onChange={(e) => setInMotif(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Référence facture</label>
                <input type="text" value={inInvoiceRef} onChange={(e) => setInInvoiceRef(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Optionnel" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Observation</label>
                <input type="text" value={inObs} onChange={(e) => setInObs(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={isCorrection} onChange={(e) => setIsCorrection(e.target.checked)} />
              Écriture de correction (ne supprime jamais l’historique)
            </label>
            {isCorrection && (
              <input
                type="text"
                required
                placeholder="Motif obligatoire de la correction"
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                className="w-full rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm"
              />
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEntryModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Annuler</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold">Enregistrer</button>
            </div>
          </form>
        </div>
      )}

      {/* Exit Modal */}
      {exitModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={submitExit} className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <h3 className="font-display text-lg font-bold text-efdr-navy">Nouvelle sortie / dépense</h3>
              <button type="button" onClick={() => setExitModalOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
                <input type="date" required value={outDate} onChange={(e) => setOutDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Montant (FCFA) *</label>
                <input type="number" required value={outAmount} onChange={(e) => setOutAmount(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Catégorie *</label>
                <select value={outCategory} onChange={(e) => setOutCategory(e.target.value as ExpenseCategory)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                  {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                    <option key={cat} value={cat}>{EXPENSE_CATEGORY_LABELS[cat]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mode de paiement *</label>
                <select value={outMethod} onChange={(e) => setOutMethod(e.target.value as SettledPaymentMethod)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                  {SETTLED_PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bénéficiaire / Fournisseur *</label>
              <input type="text" required value={outBeneficiary} onChange={(e) => setOutBeneficiary(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Motif de la dépense *</label>
              <input type="text" required value={outMotif} onChange={(e) => setOutMotif(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Justificatif (PDF / Image, max. 240 Ko)</label>
              {receipt ? (
                <div className="flex items-center justify-between border border-slate-200 rounded-lg px-3 py-2 text-xs">
                  <span className="truncate">{receipt.name}</span>
                  <button type="button" onClick={() => setReceipt(null)} className="text-rose-600">Retirer</button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2 border border-dashed border-slate-300 rounded-lg px-3 py-3 text-xs text-slate-600 cursor-pointer hover:bg-slate-50">
                  <FileUp className="w-4 h-4" />
                  Joindre un justificatif
                  <input type="file" accept=".png,.jpg,.jpeg,.webp,.pdf" onChange={handleReceiptChange} className="hidden" />
                </label>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Observation</label>
              <input type="text" value={outObs} onChange={(e) => setOutObs(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setExitModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Annuler</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold">Enregistrer la dépense</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
