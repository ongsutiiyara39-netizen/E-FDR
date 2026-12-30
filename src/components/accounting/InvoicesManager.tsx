import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Plus,
  Trash2,
  FileDown,
  Eye,
  CheckCircle2,
  History,
  CreditCard,
  Search,
  Edit3,
  X,
  FileSpreadsheet,
  Ban,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import {
  formatDateFR,
  formatFCFA,
  formatTimestampFR,
  INVOICE_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  SETTLED_PAYMENT_METHODS,
  todayISO,
} from '../../lib/constants';
import { exportInvoicesToExcel } from '../../lib/excelExport';
import {
  ACCOUNTANT_EMAIL,
  db,
  generateSequentialNumber,
  handleFirestoreError,
  logAuditEvent,
  OperationType,
} from '../../lib/firebase';
import { generateInvoicePDF } from '../../lib/pdfExport';
import type {
  AccountingSettings,
  InvoiceHistoryItem,
  InvoiceItem,
  InvoiceStatus,
  LineItem,
  OrderRequest,
  PaymentMethod,
  SettledPaymentMethod,
  SiteSettings,
} from '../../types';
import { InvoiceStatusBadge } from '../common/StatusBadge';

interface InvoicesManagerProps {
  invoices: InvoiceItem[];
  orders: OrderRequest[];
  siteSettings: SiteSettings;
  accountingSettings: AccountingSettings;
  preselectedOrder: OrderRequest | null;
  onClearPreselectedOrder: () => void;
  onRefresh: () => Promise<void>;
}

const emptyLine = (): LineItem => ({
  designation: '',
  quantity: 1,
  unitPrice: 0,
  discount: 0,
  total: 0,
});

export function InvoicesManager({
  invoices,
  orders,
  siteSettings,
  accountingSettings,
  preselectedOrder,
  onClearPreselectedOrder,
  onRefresh,
}: InvoicesManagerProps) {
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('tous');
  const [showEditor, setShowEditor] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [sourceType, setSourceType] = useState<'manuelle' | 'commande'>('manuelle');
  const [orderId, setOrderId] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [issueDate, setIssueDate] = useState(todayISO());
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [lines, setLines] = useState<LineItem[]>([emptyLine()]);
  const [globalDiscount, setGlobalDiscount] = useState<number>(0);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('especes');
  const [observations, setObservations] = useState('');

  // Modals
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [paymentModalInv, setPaymentModalInv] = useState<InvoiceItem | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<SettledPaymentMethod>('especes');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');
  const [payDate, setPayDate] = useState(todayISO());

  const [historyModalInv, setHistoryModalInv] = useState<InvoiceItem | null>(null);
  const [historyItems, setHistoryItems] = useState<InvoiceHistoryItem[]>([]);

  const [correctModalInv, setCorrectModalInv] = useState<InvoiceItem | null>(null);
  const [correctStatus, setCorrectStatus] = useState<InvoiceStatus>('annulee');
  const [correctReason, setCorrectReason] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setSourceType('manuelle');
    setOrderId('');
    setOrderRef('');
    setIssueDate(todayISO());
    setClientName('');
    setClientPhone('');
    setClientEmail('');
    setClientAddress('');
    setLines([emptyLine()]);
    setGlobalDiscount(0);
    setPaidAmount(0);
    setPaymentMethod('especes');
    setObservations('');
  };

  useEffect(() => {
    if (preselectedOrder) {
      resetForm();
      setSourceType('commande');
      setOrderId(preselectedOrder.id);
      setOrderRef(preselectedOrder.refCode);
      setClientName(preselectedOrder.clientName);
      setClientPhone(preselectedOrder.clientPhone);
      setClientEmail(preselectedOrder.clientEmail || '');
      setLines([
        {
          designation: preselectedOrder.serviceTitle || preselectedOrder.category,
          quantity: preselectedOrder.quantity || 1,
          unitPrice: 0,
          discount: 0,
          total: 0,
        },
      ]);
      setObservations(`Référence commande : ${preselectedOrder.refCode} — ${preselectedOrder.description.slice(0, 180)}`);
      setShowEditor(true);
      onClearPreselectedOrder();
    }
  }, [preselectedOrder, onClearPreselectedOrder]);

  const recalcLines = (updated: LineItem[]) =>
    updated.map((l) => {
      const qty = Math.max(0, Number(l.quantity) || 0);
      const unit = Math.max(0, Number(l.unitPrice) || 0);
      const disc = Math.max(0, Number(l.discount) || 0);
      return { ...l, quantity: qty, unitPrice: unit, discount: disc, total: Math.max(0, qty * unit - disc) };
    });

  const subtotal = useMemo(() => lines.reduce((s, l) => s + l.total, 0), [lines]);
  const total = Math.max(0, subtotal - (Number(globalDiscount) || 0));
  const safePaid = Math.min(total, Math.max(0, Number(paidAmount) || 0));
  const remaining = Math.max(0, total - safePaid);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'tous' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.clientName.toLowerCase().includes(q) ||
        (inv.orderRef || '').toLowerCase().includes(q) ||
        inv.issueDate.includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  const handleEditDraft = (inv: InvoiceItem) => {
    setEditingId(inv.id);
    setSourceType(inv.sourceType);
    setOrderId(inv.orderId || '');
    setOrderRef(inv.orderRef || '');
    setIssueDate(inv.issueDate);
    setClientName(inv.clientName);
    setClientPhone(inv.clientPhone || '');
    setClientEmail(inv.clientEmail || '');
    setClientAddress(inv.clientAddress || '');
    setLines(inv.lines.map((l) => ({ ...l })));
    setGlobalDiscount(inv.discount || 0);
    setPaidAmount(inv.paidAmount || 0);
    setPaymentMethod(inv.paymentMethod);
    setObservations(inv.observations || '');
    setShowEditor(true);
  };

  const handleSave = async (targetStatus: 'brouillon' | 'emise') => {
    if (!clientName.trim()) {
      showToast('Veuillez saisir le nom du client.', 'error');
      return;
    }
    const cleanLines = recalcLines(lines).filter((l) => l.designation.trim().length > 0);
    if (cleanLines.length === 0) {
      showToast('Ajoutez au moins une ligne de prestation valide.', 'error');
      return;
    }

    setSaving(true);
    try {
      const calcSubtotal = cleanLines.reduce((s, l) => s + l.total, 0);
      const calcDiscount = Math.max(0, Number(globalDiscount) || 0);
      const calcTotal = Math.max(0, calcSubtotal - calcDiscount);
      const calcPaid = targetStatus === 'brouillon' ? Math.min(calcTotal, Math.max(0, Number(paidAmount) || 0)) : Math.min(calcTotal, Math.max(0, Number(paidAmount) || 0));
      const calcRemaining = Math.max(0, calcTotal - calcPaid);

      let finalStatus: InvoiceStatus = targetStatus;
      if (targetStatus === 'emise') {
        if (calcPaid >= calcTotal && calcTotal > 0) finalStatus = 'payee';
        else if (calcPaid > 0) finalStatus = 'partiellement_payee';
        else finalStatus = paymentMethod === 'differe' ? 'impayee' : 'emise';
      }

      if (editingId) {
        const existing = invoices.find((i) => i.id === editingId);
        if (!existing || existing.status !== 'brouillon') {
          showToast('Seul un brouillon peut être modifié directement.', 'error');
          setSaving(false);
          return;
        }
        const invoiceNumber =
          targetStatus === 'emise' && existing.invoiceNumber.startsWith('BROUILLON-')
            ? await generateSequentialNumber('invoices', accountingSettings.invoicePrefix || 'FAC')
            : existing.invoiceNumber;

        await updateDoc(doc(db, 'invoices', editingId), {
          invoiceNumber,
          sourceType,
          ...(orderId ? { orderId } : {}),
          ...(orderRef ? { orderRef } : {}),
          issueDate,
          clientName: clientName.trim().slice(0, 140),
          ...(clientPhone.trim() ? { clientPhone: clientPhone.trim().slice(0, 40) } : {}),
          ...(clientEmail.trim() ? { clientEmail: clientEmail.trim().slice(0, 120) } : {}),
          ...(clientAddress.trim() ? { clientAddress: clientAddress.trim().slice(0, 250) } : {}),
          lines: cleanLines,
          subtotal: calcSubtotal,
          discount: calcDiscount,
          total: calcTotal,
          paidAmount: calcPaid,
          remainingAmount: calcRemaining,
          paymentMethod,
          ...(observations.trim() ? { observations: observations.trim().slice(0, 1200) } : {}),
          status: finalStatus,
          ...(targetStatus === 'emise' ? { issuedBy: ACCOUNTANT_EMAIL } : {}),
          updatedAt: serverTimestamp(),
        });

        await addDoc(collection(db, 'invoices', editingId, 'history'), {
          action: targetStatus === 'emise' ? 'EMISSION' : 'MODIFICATION_BROUILLON',
          reason: targetStatus === 'emise' ? 'Validation et émission officielle de la facture' : 'Mise à jour du brouillon',
          previousStatus: existing.status,
          newStatus: finalStatus,
          previousTotal: existing.total,
          newTotal: calcTotal,
          actorEmail: ACCOUNTANT_EMAIL,
          createdAt: serverTimestamp(),
        });

        if (targetStatus === 'emise' && calcPaid > 0 && paymentMethod !== 'differe') {
          await recordInitialPayment(editingId, invoiceNumber, calcPaid, paymentMethod, clientName.trim(), issueDate);
        }

        if (targetStatus === 'emise' && orderId) {
          await updateDoc(doc(db, 'orders', orderId), { invoiceId: editingId, updatedAt: serverTimestamp() });
        }

        await logAuditEvent(
          targetStatus === 'emise' ? 'FACTURE_EMISE' : 'FACTURE_BROUILLON_MODIFIE',
          'invoice',
          `${invoiceNumber} — ${clientName.trim()} (${formatFCFA(calcTotal)})`,
          editingId
        );
        showToast(targetStatus === 'emise' ? `Facture ${invoiceNumber} émise.` : 'Brouillon mis à jour.');
      } else {
        const invoiceNumber =
          targetStatus === 'emise'
            ? await generateSequentialNumber('invoices', accountingSettings.invoicePrefix || 'FAC')
            : `BROUILLON-${Date.now().toString().slice(-6)}`;

        const invRef = doc(collection(db, 'invoices'));
        await setDoc(invRef, {
          invoiceNumber,
          sourceType,
          ...(orderId ? { orderId } : {}),
          ...(orderRef ? { orderRef } : {}),
          issueDate,
          clientName: clientName.trim().slice(0, 140),
          ...(clientPhone.trim() ? { clientPhone: clientPhone.trim().slice(0, 40) } : {}),
          ...(clientEmail.trim() ? { clientEmail: clientEmail.trim().slice(0, 120) } : {}),
          ...(clientAddress.trim() ? { clientAddress: clientAddress.trim().slice(0, 250) } : {}),
          lines: cleanLines,
          subtotal: calcSubtotal,
          discount: calcDiscount,
          total: calcTotal,
          paidAmount: calcPaid,
          remainingAmount: calcRemaining,
          paymentMethod,
          ...(observations.trim() ? { observations: observations.trim().slice(0, 1200) } : {}),
          status: finalStatus,
          ...(targetStatus === 'emise' ? { issuedBy: ACCOUNTANT_EMAIL } : {}),
          createdBy: ACCOUNTANT_EMAIL,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await addDoc(collection(db, 'invoices', invRef.id, 'history'), {
          action: targetStatus === 'emise' ? 'CREATION_ET_EMISSION' : 'CREATION_BROUILLON',
          reason: sourceType === 'commande' ? `Facture créée depuis commande ${orderRef}` : 'Création manuelle directe',
          newStatus: finalStatus,
          newTotal: calcTotal,
          actorEmail: ACCOUNTANT_EMAIL,
          createdAt: serverTimestamp(),
        });

        if (targetStatus === 'emise' && calcPaid > 0 && paymentMethod !== 'differe') {
          await recordInitialPayment(invRef.id, invoiceNumber, calcPaid, paymentMethod, clientName.trim(), issueDate);
        }

        if (targetStatus === 'emise' && orderId) {
          await updateDoc(doc(db, 'orders', orderId), { invoiceId: invRef.id, updatedAt: serverTimestamp() });
        }

        await logAuditEvent(
          targetStatus === 'emise' ? 'FACTURE_EMISE' : 'FACTURE_BROUILLON_CREE',
          'invoice',
          `${invoiceNumber} — ${clientName.trim()} (${formatFCFA(calcTotal)})`,
          invRef.id
        );
        showToast(targetStatus === 'emise' ? `Facture ${invoiceNumber} créée et émise.` : 'Brouillon enregistré.');
      }

      setShowEditor(false);
      resetForm();
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'invoices');
    } finally {
      setSaving(false);
    }
  };

  const recordInitialPayment = async (
    invoiceId: string,
    invoiceNumber: string,
    amount: number,
    method: SettledPaymentMethod,
    origin: string,
    date: string
  ) => {
    const entryRef = doc(collection(db, 'cash_entries'));
    const payDocRef = doc(collection(db, 'invoice_payments'));
    const batch = writeBatch(db);
    batch.set(entryRef, {
      date,
      motif: `Règlement facture ${invoiceNumber}`,
      origin: origin.slice(0, 140),
      amount,
      paymentMethod: method,
      invoiceRef: invoiceNumber,
      observation: method === 'especes' ? 'Encaissement espèces enregistré en caisse.' : `Paiement ${PAYMENT_METHOD_LABELS[method]} (hors espèces).`,
      isCorrection: false,
      recordedBy: ACCOUNTANT_EMAIL,
      createdAt: serverTimestamp(),
    });
    batch.set(payDocRef, {
      invoiceId,
      invoiceNumber,
      date,
      amount,
      method,
      cashEntryId: entryRef.id,
      recordedBy: ACCOUNTANT_EMAIL,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  };

  const handleDeleteDraft = async (inv: InvoiceItem) => {
    if (inv.status !== 'brouillon') return;
    try {
      await deleteDoc(doc(db, 'invoices', inv.id));
      await logAuditEvent('BROUILLON_SUPPRIME', 'invoice', `Suppression brouillon ${inv.invoiceNumber}`, inv.id);
      showToast('Brouillon supprimé.');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `invoices/${inv.id}`);
    }
  };

  const handleOpenPreview = async (inv: InvoiceItem) => {
    const url = await generateInvoicePDF(inv, siteSettings, accountingSettings, 'preview');
    if (typeof url === 'string') setPreviewUrl(url);
  };

  const handleOpenHistory = async (inv: InvoiceItem) => {
    setHistoryModalInv(inv);
    try {
      const snap = await getDocs(
        query(collection(db, 'invoices', inv.id, 'history'), orderBy('createdAt', 'desc'), limit(50))
      );
      setHistoryItems(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InvoiceHistoryItem, 'id'>) }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `invoices/${inv.id}/history`);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalInv) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Montant invalide.', 'error');
      return;
    }
    try {
      const newPaid = Math.min(paymentModalInv.total, paymentModalInv.paidAmount + amt);
      const newRem = Math.max(0, paymentModalInv.total - newPaid);
      const newStatus: InvoiceStatus = newRem === 0 ? 'payee' : 'partiellement_payee';

      const entryRef = doc(collection(db, 'cash_entries'));
      const payDocRef = doc(collection(db, 'invoice_payments'));
      const batch = writeBatch(db);

      batch.set(entryRef, {
        date: payDate,
        motif: `Règlement facture ${paymentModalInv.invoiceNumber}`,
        origin: paymentModalInv.clientName.slice(0, 140),
        amount: amt,
        paymentMethod: payMethod,
        invoiceRef: paymentModalInv.invoiceNumber,
        observation: payNote.trim() || (payMethod === 'especes' ? 'Encaissement espèces.' : `Règlement ${PAYMENT_METHOD_LABELS[payMethod]} (hors caisse espèces).`),
        isCorrection: false,
        recordedBy: ACCOUNTANT_EMAIL,
        createdAt: serverTimestamp(),
      });

      batch.set(payDocRef, {
        invoiceId: paymentModalInv.id,
        invoiceNumber: paymentModalInv.invoiceNumber,
        date: payDate,
        amount: amt,
        method: payMethod,
        ...(payRef.trim() ? { reference: payRef.trim().slice(0, 120) } : {}),
        ...(payNote.trim() ? { note: payNote.trim().slice(0, 400) } : {}),
        cashEntryId: entryRef.id,
        recordedBy: ACCOUNTANT_EMAIL,
        createdAt: serverTimestamp(),
      });

      batch.update(doc(db, 'invoices', paymentModalInv.id), {
        paidAmount: newPaid,
        remainingAmount: newRem,
        paymentMethod: payMethod,
        status: newStatus,
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(collection(db, 'invoices', paymentModalInv.id, 'history')), {
        action: 'REGLEMENT',
        reason: `Règlement de ${formatFCFA(amt)} par ${PAYMENT_METHOD_LABELS[payMethod]}${payNote ? ` — ${payNote}` : ''}`.slice(0, 500),
        previousStatus: paymentModalInv.status,
        newStatus,
        previousTotal: paymentModalInv.total,
        newTotal: paymentModalInv.total,
        actorEmail: ACCOUNTANT_EMAIL,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      await logAuditEvent(
        'REGLEMENT_FACTURE',
        'invoice',
        `${paymentModalInv.invoiceNumber} : +${formatFCFA(amt)} (${PAYMENT_METHOD_LABELS[payMethod]})`,
        paymentModalInv.id
      );
      showToast('Règlement enregistré et répercuté au journal.');
      setPaymentModalInv(null);
      setPayNote('');
      setPayRef('');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `invoices/${paymentModalInv.id}`);
    }
  };

  const handleCorrectStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctModalInv) return;
    if (correctReason.trim().length < 5) {
      showToast('Veuillez préciser le motif de rectification (min. 5 caractères).', 'error');
      return;
    }
    try {
      const updatedObs = `${correctModalInv.observations ? correctModalInv.observations + '\n' : ''}[${todayISO()}] Rectification → ${INVOICE_STATUS_LABELS[correctStatus]} : ${correctReason.trim()}`.slice(0, 1200);
      await updateDoc(doc(db, 'invoices', correctModalInv.id), {
        status: correctStatus,
        observations: updatedObs,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'invoices', correctModalInv.id, 'history'), {
        action: 'RECTIFICATION_STATUT',
        reason: correctReason.trim().slice(0, 500),
        previousStatus: correctModalInv.status,
        newStatus: correctStatus,
        previousTotal: correctModalInv.total,
        newTotal: correctModalInv.total,
        actorEmail: ACCOUNTANT_EMAIL,
        createdAt: serverTimestamp(),
      });
      await logAuditEvent(
        'RECTIFICATION_FACTURE',
        'invoice',
        `${correctModalInv.invoiceNumber} → ${INVOICE_STATUS_LABELS[correctStatus]} (${correctReason.trim()})`,
        correctModalInv.id
      );
      showToast('Rectification historisée.');
      setCorrectModalInv(null);
      setCorrectReason('');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `invoices/${correctModalInv.id}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Action bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par numéro, client, date..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="tous">Tous les statuts</option>
            {(Object.keys(INVOICE_STATUS_LABELS) as InvoiceStatus[]).map((st) => (
              <option key={st} value={st}>
                {INVOICE_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportInvoicesToExcel(filteredInvoices)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="w-4 h-4 text-efdr-green-600" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowEditor(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700"
          >
            <Plus className="w-4 h-4" />
            Nouvelle facture manuelle
          </button>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredInvoices.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">Aucune facture ne correspond à votre recherche.</p>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowEditor(true);
              }}
              className="px-4 py-2 rounded-lg bg-efdr-navy text-white text-xs font-semibold"
            >
              Créer une première facture
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Numéro</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Origine</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Payé</th>
                  <th className="py-3 px-4 text-right">Reste</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-efdr-navy whitespace-nowrap">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateFR(inv.issueDate)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{inv.clientName}</p>
                      {inv.clientPhone && (
                        <p className="text-xs text-slate-500 tabular-nums">{inv.clientPhone}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {inv.sourceType === 'commande' ? `Cmd ${inv.orderRef || ''}` : 'Manuelle'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-right tabular-nums whitespace-nowrap">
                      {formatFCFA(inv.total)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-efdr-green-700 text-right tabular-nums whitespace-nowrap">
                      {formatFCFA(inv.paidAmount)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-rose-700 text-right tabular-nums whitespace-nowrap">
                      {formatFCFA(inv.remainingAmount)}
                    </td>
                    <td className="py-3 px-4">
                      <InvoiceStatusBadge status={inv.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {inv.status === 'brouillon' && (
                          <>
                            <button
                              type="button"
                              title="Modifier le brouillon"
                              onClick={() => handleEditDraft(inv)}
                              className="p-1.5 rounded hover:bg-slate-100 text-slate-600"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Supprimer le brouillon"
                              onClick={() => handleDeleteDraft(inv)}
                              className="p-1.5 rounded hover:bg-rose-50 text-rose-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          title="Aperçu PDF"
                          onClick={() => handleOpenPreview(inv)}
                          className="p-1.5 rounded hover:bg-slate-100 text-efdr-blue-700"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Télécharger PDF A4"
                          onClick={() => generateInvoicePDF(inv, siteSettings, accountingSettings, 'download')}
                          className="p-1.5 rounded hover:bg-slate-100 text-slate-700"
                        >
                          <FileDown className="w-4 h-4" />
                        </button>
                        {inv.status !== 'brouillon' &&
                          inv.status !== 'annulee' &&
                          inv.status !== 'remboursee' &&
                          inv.remainingAmount > 0 && (
                            <button
                              type="button"
                              title="Enregistrer un règlement"
                              onClick={() => {
                                setPaymentModalInv(inv);
                                setPayAmount(inv.remainingAmount);
                                setPayMethod(inv.paymentMethod === 'differe' ? 'especes' : inv.paymentMethod);
                                setPayDate(todayISO());
                              }}
                              className="p-1.5 rounded hover:bg-emerald-50 text-efdr-green-700"
                            >
                              <CreditCard className="w-4 h-4" />
                            </button>
                          )}
                        {inv.status !== 'brouillon' && (
                          <button
                            type="button"
                            title="Rectifier / Annuler / Rembourser"
                            onClick={() => {
                              setCorrectModalInv(inv);
                              setCorrectStatus('annulee');
                              setCorrectReason('');
                            }}
                            className="p-1.5 rounded hover:bg-amber-50 text-amber-700"
                          >
                            <Ban className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Historique de la facture"
                          onClick={() => handleOpenHistory(inv)}
                          className="p-1.5 rounded hover:bg-slate-100 text-slate-600"
                        >
                          <History className="w-4 h-4" />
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

      {/* Create / Edit Invoice Modal */}
      {showEditor && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full my-8 p-6 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-efdr-navy">
                  {editingId ? 'Modifier le brouillon de facture' : 'Nouvelle facture'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Création manuelle directe ou liée à une commande en ligne. Numérotation séquentielle attribuée à l’émission.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Origine</label>
                <select
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as 'manuelle' | 'commande')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="manuelle">Manuelle (sur place / tél. / WhatsApp)</option>
                  <option value="commande">Depuis une commande en ligne</option>
                </select>
              </div>
              {sourceType === 'commande' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Associer à une commande existante
                  </label>
                  <select
                    value={orderId}
                    onChange={(e) => {
                      const ord = orders.find((o) => o.id === e.target.value);
                      setOrderId(e.target.value);
                      if (ord) {
                        setOrderRef(ord.refCode);
                        setClientName(ord.clientName);
                        setClientPhone(ord.clientPhone);
                        setClientEmail(ord.clientEmail || '');
                        setLines([
                          {
                            designation: ord.serviceTitle || ord.category,
                            quantity: ord.quantity,
                            unitPrice: 0,
                            discount: 0,
                            total: 0,
                          },
                        ]);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Sélectionner une commande...</option>
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.refCode} — {o.clientName} ({o.category})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Client *</label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Nom ou structure"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Téléphone</label>
                <input
                  type="tel"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail</label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Adresse</label>
                <input
                  type="text"
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Multi-line items */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-700">Lignes de prestations</h3>
                <button
                  type="button"
                  onClick={() => setLines((prev) => [...prev, emptyLine()])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-efdr-blue-700 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter une ligne
                </button>
              </div>
              <div className="space-y-2">
                {lines.map((line, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-end bg-slate-50 border border-slate-200 rounded-lg p-3"
                  >
                    <div className="col-span-12 sm:col-span-5">
                      <label className="block text-[11px] text-slate-500 mb-1">Désignation</label>
                      <input
                        type="text"
                        value={line.designation}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx] = { ...next[idx], designation: e.target.value };
                          setLines(recalcLines(next));
                        }}
                        placeholder="Ex. Impression couleur A4"
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[11px] text-slate-500 mb-1">Qté</label>
                      <input
                        type="number"
                        min={1}
                        value={line.quantity}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx] = { ...next[idx], quantity: Number(e.target.value) };
                          setLines(recalcLines(next));
                        }}
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[11px] text-slate-500 mb-1">P.U. (FCFA)</label>
                      <input
                        type="number"
                        min={0}
                        value={line.unitPrice}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx] = { ...next[idx], unitPrice: Number(e.target.value) };
                          setLines(recalcLines(next));
                        }}
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums"
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-2">
                      <label className="block text-[11px] text-slate-500 mb-1">Remise</label>
                      <input
                        type="number"
                        min={0}
                        value={line.discount}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx] = { ...next[idx], discount: Number(e.target.value) };
                          setLines(recalcLines(next));
                        }}
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums"
                      />
                    </div>
                    <div className="col-span-1 flex justify-end">
                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="col-span-12 text-right font-mono text-xs font-semibold text-efdr-navy tabular-nums">
                      Total ligne : {formatFCFA(line.total)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Mode de règlement
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                        <option key={m} value={m}>
                          {PAYMENT_METHOD_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Montant déjà payé (FCFA)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={total}
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Observations
                  </label>
                  <textarea
                    rows={2}
                    value={observations}
                    onChange={(e) => setObservations(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Sous-total</span>
                  <span className="font-mono tabular-nums">{formatFCFA(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">Remise globale</span>
                  <input
                    type="number"
                    min={0}
                    value={globalDiscount}
                    onChange={(e) => setGlobalDiscount(Number(e.target.value))}
                    className="w-32 rounded border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-base text-efdr-navy">
                  <span>TOTAL</span>
                  <span className="font-mono tabular-nums">{formatFCFA(total)}</span>
                </div>
                <div className="flex justify-between text-efdr-green-700">
                  <span>Payé</span>
                  <span className="font-mono tabular-nums">{formatFCFA(safePaid)}</span>
                </div>
                <div className="flex justify-between font-semibold text-rose-700">
                  <span>Reste à payer</span>
                  <span className="font-mono tabular-nums">{formatFCFA(remaining)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('brouillon')}
                className="px-4 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-700 disabled:opacity-60"
              >
                Enregistrer en brouillon
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('emise')}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700 disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                Valider & Émettre officiellement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PDF Preview Modal */}
      {previewUrl && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-efdr-navy">Aperçu A4 de la facture</h3>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(previewUrl);
                  setPreviewUrl(null);
                }}
                className="text-slate-500 hover:text-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <iframe title="Aperçu PDF Facture" src={previewUrl} className="w-full flex-1" />
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {paymentModalInv && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleRecordPayment} className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-efdr-navy">Enregistrer un règlement</h3>
                <p className="text-xs text-slate-500">
                  {paymentModalInv.invoiceNumber} · Reste : {formatFCFA(paymentModalInv.remainingAmount)}
                </p>
              </div>
              <button type="button" onClick={() => setPaymentModalInv(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Montant (FCFA)</label>
                <input
                  type="number"
                  min={1}
                  max={paymentModalInv.remainingAmount}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mode de paiement</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as SettledPaymentMethod)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {SETTLED_PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500 mt-1">
                {payMethod === 'especes'
                  ? 'Sera ajouté au solde physique de la caisse espèces.'
                  : 'Enregistré séparément (non ajouté aux espèces physiques).'}
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Référence transaction (optionnel)</label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Note (optionnel)</label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPaymentModalInv(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold">
                Valider le règlement
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Correction / Cancellation Modal */}
      {correctModalInv && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCorrectStatus} className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-efdr-navy">
              Rectifier {correctModalInv.invoiceNumber}
            </h3>
            <p className="text-xs text-slate-600">
              Une facture émise n’est jamais supprimée ni modifiée silencieusement. Cette action sera conservée dans l’historique d’audit.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nouveau statut</label>
              <select
                value={correctStatus}
                onChange={(e) => setCorrectStatus(e.target.value as InvoiceStatus)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="annulee">Annulée</option>
                <option value="remboursee">Remboursée</option>
                <option value="impayee">Impayée</option>
                <option value="emise">Émise</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Motif obligatoire *</label>
              <textarea
                rows={3}
                required
                minLength={5}
                value={correctReason}
                onChange={(e) => setCorrectReason(e.target.value)}
                placeholder="Expliquez la raison de cette rectification..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCorrectModalInv(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold">
                Enregistrer la rectification
              </button>
            </div>
          </form>
        </div>
      )}

      {/* History Modal */}
      {historyModalInv && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-efdr-navy">
                Historique — {historyModalInv.invoiceNumber}
              </h3>
              <button type="button" onClick={() => setHistoryModalInv(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto divide-y divide-slate-100">
              {historyItems.length === 0 ? (
                <p className="text-sm text-slate-500">Aucun événement enregistré.</p>
              ) : (
                historyItems.map((h) => (
                  <div key={h.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-efdr-navy">{h.action}</span>
                      <span className="text-slate-500 tabular-nums">{formatTimestampFR(h.createdAt)}</span>
                    </div>
                    <p className="text-sm text-slate-700">{h.reason}</p>
                    <p className="text-xs text-slate-500">Auteur : {h.actorEmail}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
