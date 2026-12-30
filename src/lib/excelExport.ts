import * as XLSX from 'xlsx';
import type {
  CashClosingItem,
  CashEntryItem,
  CashExitItem,
  InvoiceItem,
} from '../types';
import {
  EXPENSE_CATEGORY_LABELS,
  INVOICE_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  REVENUE_CATEGORY_LABELS,
} from './constants';

export function exportInvoicesToExcel(invoices: InvoiceItem[], filename = 'E-FDR-Factures.xlsx') {
  const rows = invoices.map((inv) => ({
    'Numéro': inv.invoiceNumber,
    'Date': inv.issueDate,
    'Origine': inv.sourceType === 'commande' ? `Commande (${inv.orderRef || ''})` : 'Manuelle',
    'Catégorie recette': REVENUE_CATEGORY_LABELS[inv.revenueCategory || 'prestation'],
    'Client': inv.clientName,
    'Téléphone': inv.clientPhone || '',
    'Statut': INVOICE_STATUS_LABELS[inv.status],
    'Mode règlement': PAYMENT_METHOD_LABELS[inv.paymentMethod],
    'Sous-total (FCFA)': inv.subtotal,
    'Remise (FCFA)': inv.discount,
    'Total (FCFA)': inv.total,
    'Payé (FCFA)': inv.paidAmount,
    'Reste à payer (FCFA)': inv.remainingAmount,
    'Observations': inv.observations || '',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Factures');
  XLSX.writeFile(wb, filename);
}

export function exportCashJournalToExcel(
  entries: CashEntryItem[],
  exits: CashExitItem[],
  closings: CashClosingItem[],
  filename = 'E-FDR-Journal-Caisse.xlsx'
) {
  const wb = XLSX.utils.book_new();

  const entriesSheet = XLSX.utils.json_to_sheet(
    entries.map((e) => ({
      'Date': e.date,
      'Origine / Client': e.origin,
      'Catégorie recette': REVENUE_CATEGORY_LABELS[e.revenueCategory || 'prestation'],
      'Motif': e.motif,
      'Mode de paiement': PAYMENT_METHOD_LABELS[e.paymentMethod],
      'Référence facture': e.invoiceRef || '',
      'Montant (FCFA)': e.amount,
      'Correction': e.isCorrection ? 'Oui' : 'Non',
      'Observation': e.observation || e.correctionReason || '',
      'Saisi par': e.recordedBy,
    }))
  );
  XLSX.utils.book_append_sheet(wb, entriesSheet, 'Entrées');

  const exitsSheet = XLSX.utils.json_to_sheet(
    exits.map((e) => ({
      'Date': e.date,
      'Bénéficiaire': e.beneficiary,
      'Catégorie': EXPENSE_CATEGORY_LABELS[e.category],
      'Motif': e.motif,
      'Mode de paiement': PAYMENT_METHOD_LABELS[e.paymentMethod],
      'Montant (FCFA)': e.amount,
      'Justificatif': e.receiptName || '',
      'Correction': e.isCorrection ? 'Oui' : 'Non',
      'Observation': e.observation || e.correctionReason || '',
      'Saisi par': e.recordedBy,
    }))
  );
  XLSX.utils.book_append_sheet(wb, exitsSheet, 'Sorties');

  if (closings.length > 0) {
    const closingSheet = XLSX.utils.json_to_sheet(
      closings.map((c) => ({
        'Date': c.date,
        'Solde ouverture espèces (FCFA)': c.openingBalance,
        'Entrées espèces (FCFA)': c.totalCashIn,
        'Sorties espèces (FCFA)': c.totalCashOut,
        'Solde théorique (FCFA)': c.theoreticalCashBalance,
        'Montant compté (FCFA)': c.countedCashBalance,
        'Écart (FCFA)': c.variance,
        'Explication écart': c.varianceExplanation || '',
        'Clôturé par': c.closedBy,
      }))
    );
    XLSX.utils.book_append_sheet(wb, closingSheet, 'Arrêtés de caisse');
  }

  XLSX.writeFile(wb, filename);
}
