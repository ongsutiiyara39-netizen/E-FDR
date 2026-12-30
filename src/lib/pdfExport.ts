import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  AccountingSettings,
  CashEntryItem,
  CashExitItem,
  InvoiceItem,
  QuoteItem,
  SiteSettings,
} from '../types';
import {
  EXPENSE_CATEGORY_LABELS,
  formatDateFR,
  formatFCFA,
  INVOICE_STATUS_LABELS,
  OFFICIAL_CENTER,
  PAYMENT_METHOD_LABELS,
  REVENUE_CATEGORY_LABELS,
} from './constants';

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch(OFFICIAL_CENTER.logoWhite);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateInvoicePDF(
  invoice: InvoiceItem,
  siteSettings: SiteSettings,
  accountingSettings: AccountingSettings | null,
  action: 'download' | 'preview' = 'download'
): Promise<string | void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoData = await loadLogoDataUrl();

  // Header brand bar
  doc.setFillColor(12, 23, 51); // efdr-navy
  doc.rect(0, 0, 210, 4, 'F');
  doc.setFillColor(10, 143, 72); // efdr-green
  doc.rect(0, 4, 70, 1.5, 'F');
  doc.setFillColor(26, 44, 199); // efdr-blue
  doc.rect(70, 4, 140, 1.5, 'F');

  if (logoData) {
    doc.addImage(logoData, 'PNG', 14, 10, 26, 26);
  }

  doc.setTextColor(12, 23, 51);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(siteSettings.officialName || OFFICIAL_CENTER.officialName, 44, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(10, 143, 72);
  doc.text(`${siteSettings.commercialName || OFFICIAL_CENTER.commercialName} — ${siteSettings.slogan || OFFICIAL_CENTER.slogan}`, 44, 22);

  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8.5);
  doc.text(`Tél : ${siteSettings.phone || OFFICIAL_CENTER.phone}  |  E-mail : ${siteSettings.email || OFFICIAL_CENTER.email}`, 44, 27);
  if (siteSettings.address) {
    doc.text(`Adresse : ${siteSettings.address}`, 44, 31.5);
  }
  const legalParts: string[] = [];
  if (accountingSettings?.taxIdIfu) legalParts.push(`IFU : ${accountingSettings.taxIdIfu}`);
  if (accountingSettings?.rccm) legalParts.push(`RCCM : ${accountingSettings.rccm}`);
  if (legalParts.length > 0) {
    doc.text(legalParts.join('  |  '), 44, 36);
  }

  // Right title block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(26, 44, 199);
  doc.text(invoice.status === 'brouillon' ? 'FACTURE (BROUILLON)' : 'FACTURE', 196, 18, { align: 'right' });

  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`N° ${invoice.invoiceNumber}`, 196, 25, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Date d'émission : ${formatDateFR(invoice.issueDate)}`, 196, 30, { align: 'right' });
  doc.text(`Statut : ${INVOICE_STATUS_LABELS[invoice.status]}`, 196, 35, { align: 'right' });

  // Divider
  doc.setDrawColor(226, 232, 240);
  doc.line(14, 42, 196, 42);

  // Client box
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 46, 110, 26, 2, 2, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, 46, 110, 26, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('FACTURÉ À', 18, 52);

  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.clientName, 18, 58);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const clientLines: string[] = [];
  if (invoice.clientPhone) clientLines.push(`Tél : ${invoice.clientPhone}`);
  if (invoice.clientEmail) clientLines.push(`E-mail : ${invoice.clientEmail}`);
  if (invoice.clientAddress) clientLines.push(invoice.clientAddress);
  doc.text(clientLines.join('  ·  '), 18, 63.5, { maxWidth: 102 });

  // Payment box
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(128, 46, 68, 26, 2, 2, 'F');
  doc.roundedRect(128, 46, 68, 26, 2, 2, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('RÉFÉRENCE & RÈGLEMENT', 132, 52);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Mode : ${PAYMENT_METHOD_LABELS[invoice.paymentMethod]}`, 132, 58);
  doc.text(
    `Origine : ${invoice.sourceType === 'commande' ? `Commande ${invoice.orderRef || ''}` : 'Facturation manuelle'}`,
    132,
    63.5
  );
  doc.text('Devise : Franc CFA (FCFA)', 132, 68.5);

  // Table of items
  autoTable(doc, {
    startY: 79,
    head: [['Désignation', 'Qté', 'Prix unitaire', 'Remise', 'Total']],
    body: invoice.lines.map((line) => [
      line.designation,
      String(line.quantity),
      formatFCFA(line.unitPrice),
      line.discount > 0 ? formatFCFA(line.discount) : '—',
      formatFCFA(line.total),
    ]),
    theme: 'grid',
    headStyles: {
      fillColor: [12, 23, 51],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'left',
    },
    styles: {
      fontSize: 9,
      cellPadding: 3.5,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
    },
    columnStyles: {
      0: { cellWidth: 86 },
      1: { halign: 'right', cellWidth: 16 },
      2: { halign: 'right', cellWidth: 30 },
      3: { halign: 'right', cellWidth: 22 },
      4: { halign: 'right', cellWidth: 28, fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 130) + 8;

  // Totals block
  const boxX = 120;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(boxX, finalY, 76, 40, 2, 2, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(boxX, finalY, 76, 40, 2, 2, 'S');

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Sous-total', boxX + 4, finalY + 7);
  doc.text(formatFCFA(invoice.subtotal), 192, finalY + 7, { align: 'right' });

  doc.text('Remise globale', boxX + 4, finalY + 13);
  doc.text(invoice.discount > 0 ? `- ${formatFCFA(invoice.discount)}` : '0 FCFA', 192, finalY + 13, { align: 'right' });

  doc.setDrawColor(203, 213, 225);
  doc.line(boxX + 4, finalY + 16.5, 192, finalY + 16.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(12, 23, 51);
  doc.text('TOTAL FACTURE', boxX + 4, finalY + 23);
  doc.text(formatFCFA(invoice.total), 192, finalY + 23, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(10, 143, 72);
  doc.text('Déjà payé', boxX + 4, finalY + 29.5);
  doc.text(formatFCFA(invoice.paidAmount), 192, finalY + 29.5, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(invoice.remainingAmount > 0 ? 185 : 15, invoice.remainingAmount > 0 ? 28 : 23, invoice.remainingAmount > 0 ? 28 : 42);
  doc.text('Reste à payer', boxX + 4, finalY + 35.5);
  doc.text(formatFCFA(invoice.remainingAmount), 192, finalY + 35.5, { align: 'right' });

  // Observations
  if (invoice.observations) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text('OBSERVATIONS', 14, finalY + 6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(invoice.observations, 14, finalY + 11, { maxWidth: 98 });
  }

  // Signature area
  const sigY = Math.max(finalY + 54, 225);
  doc.setDrawColor(203, 213, 225);
  doc.line(130, sigY + 18, 194, sigY + 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Signature & Cachet E-FDR SERVICE', 162, sigY + 23, { align: 'center' });

  if (accountingSettings?.bankDetails || accountingSettings?.mobileMoneyInfo) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const payDetails: string[] = [];
    if (accountingSettings.mobileMoneyInfo) payDetails.push(`Mobile Money : ${accountingSettings.mobileMoneyInfo}`);
    if (accountingSettings.bankDetails) payDetails.push(`Banque : ${accountingSettings.bankDetails}`);
    doc.text(payDetails, 14, sigY + 8, { maxWidth: 108 });
  }

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(14, 276, 196, 276);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  const footerNote =
    accountingSettings?.invoiceFooterNote ||
    `${siteSettings.officialName} (${siteSettings.commercialName}) — ${siteSettings.phone} — ${siteSettings.email}`;
  doc.text(footerNote, 105, 282, { align: 'center', maxWidth: 180 });

  if (invoice.status === 'brouillon') {
    doc.setTextColor(220, 38, 38);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('DOCUMENT PROVISOIRE — NON ÉMIS OFFICIELLEMENT', 105, 287, { align: 'center' });
  }

  if (action === 'preview') {
    return doc.output('bloburl').toString();
  }
  doc.save(`${invoice.invoiceNumber}.pdf`);
}

export async function generateQuotePDF(
  quote: QuoteItem,
  siteSettings: SiteSettings
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoData = await loadLogoDataUrl();

  doc.setFillColor(10, 143, 72);
  doc.rect(0, 0, 210, 4, 'F');

  if (logoData) {
    doc.addImage(logoData, 'PNG', 14, 10, 24, 24);
  }
  doc.setTextColor(12, 23, 51);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(siteSettings.officialName || OFFICIAL_CENTER.officialName, 42, 17);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`${siteSettings.phone}  |  ${siteSettings.email}`, 42, 23);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(10, 143, 72);
  doc.text('DEVIS', 196, 18, { align: 'right' });
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`N° ${quote.quoteNumber}`, 196, 25, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Date : ${formatDateFR(quote.issueDate)}`, 196, 30, { align: 'right' });
  if (quote.validityDays) {
    doc.text(`Validité : ${quote.validityDays} jours`, 196, 35, { align: 'right' });
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Client : ${quote.clientName}`, 14, 48);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    [quote.clientPhone, quote.clientEmail, quote.orderRef ? `Réf : ${quote.orderRef}` : '']
      .filter(Boolean)
      .join('  ·  '),
    14,
    53.5
  );

  autoTable(doc, {
    startY: 62,
    head: [['Désignation', 'Qté', 'Prix unitaire', 'Remise', 'Total']],
    body: quote.lines.map((l) => [
      l.designation,
      String(l.quantity),
      formatFCFA(l.unitPrice),
      l.discount > 0 ? formatFCFA(l.discount) : '—',
      formatFCFA(l.total),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [10, 143, 72], textColor: [255, 255, 255] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
    },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 120) + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`TOTAL DU DEVIS : ${formatFCFA(quote.total)}`, 196, finalY, { align: 'right' });

  if (quote.notes) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Conditions / notes : ${quote.notes}`, 14, finalY + 12, { maxWidth: 180 });
  }
  doc.save(`${quote.quoteNumber}.pdf`);
}

export async function generateCashStatementPDF(
  entries: CashEntryItem[],
  exits: CashExitItem[],
  periodLabel: string,
  openingCashBalance: number,
  siteSettings: SiteSettings
): Promise<void> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const logoData = await loadLogoDataUrl();
  if (logoData) doc.addImage(logoData, 'PNG', 14, 8, 18, 18);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(12, 23, 51);
  doc.text(`${siteSettings.commercialName} — Journal de Caisse`, 36, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Période : ${periodLabel}  |  Solde initial espèces : ${formatFCFA(openingCashBalance)}`, 36, 21);

  const cashInTotal = entries
    .filter((e) => e.paymentMethod === 'especes')
    .reduce((acc, e) => acc + e.amount, 0);
  const cashOutTotal = exits
    .filter((e) => e.paymentMethod === 'especes')
    .reduce((acc, e) => acc + e.amount, 0);
  const mobileInTotal = entries
    .filter((e) => e.paymentMethod === 'mobile_money')
    .reduce((acc, e) => acc + e.amount, 0);
  const bankInTotal = entries
    .filter((e) => e.paymentMethod === 'virement')
    .reduce((acc, e) => acc + e.amount, 0);

  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Entrées Espèces : ${formatFCFA(cashInTotal)}  |  Sorties Espèces : ${formatFCFA(cashOutTotal)}  |  Solde théorique Espèces : ${formatFCFA(openingCashBalance + cashInTotal - cashOutTotal)}  |  Mobile Money : ${formatFCFA(mobileInTotal)}  |  Virements : ${formatFCFA(bankInTotal)}`,
    14,
    33
  );

  const rows: string[][] = [
    ...entries.map((e) => [
      formatDateFR(e.date),
      e.isCorrection ? 'Correction Entrée' : 'Entrée',
      e.origin,
      `${REVENUE_CATEGORY_LABELS[e.revenueCategory || 'prestation']} — ${e.motif}`,
      e.invoiceRef || '—',
      PAYMENT_METHOD_LABELS[e.paymentMethod],
      formatFCFA(e.amount),
      '—',
    ]),
    ...exits.map((e) => [
      formatDateFR(e.date),
      e.isCorrection ? 'Correction Sortie' : 'Sortie',
      e.beneficiary,
      `${EXPENSE_CATEGORY_LABELS[e.category]} — ${e.motif}`,
      e.receiptName || '—',
      PAYMENT_METHOD_LABELS[e.paymentMethod],
      '—',
      formatFCFA(e.amount),
    ]),
  ].sort((a, b) => a[0].localeCompare(b[0]));

  autoTable(doc, {
    startY: 38,
    head: [['Date', 'Type', 'Tiers', 'Motif / Catégorie', 'Réf / Justif.', 'Mode', 'Entrée', 'Sortie']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [12, 23, 51], fontSize: 8.5 },
    styles: { fontSize: 8, cellPadding: 2.5 },
    columnStyles: {
      6: { halign: 'right' },
      7: { halign: 'right' },
    },
  });

  doc.save(`E-FDR-Journal-Caisse-${periodLabel.replace(/\s+/g, '_')}.pdf`);
}
