import React from 'react';
import {
  INVOICE_STATUS_LABELS,
  INVOICE_STATUS_STYLES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
  QUOTE_STATUS_LABELS,
  REGISTRATION_STATUS_LABELS,
} from '../../lib/constants';
import type {
  InvoiceStatus,
  OrderStatus,
  QuoteStatus,
  RegistrationStatus,
} from '../../types';

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${
        ORDER_STATUS_STYLES[status] || 'text-slate-700 bg-slate-100 border-slate-200'
      }`}
    >
      {ORDER_STATUS_LABELS[status] || status}
    </span>
  );
}

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${
        INVOICE_STATUS_STYLES[status] || 'text-slate-700 bg-slate-100 border-slate-200'
      }`}
    >
      {INVOICE_STATUS_LABELS[status] || status}
    </span>
  );
}

export function QuoteStatusBadge({ status }: { status: QuoteStatus }) {
  const styles: Record<QuoteStatus, string> = {
    brouillon: 'text-slate-700 bg-slate-100 border-slate-200',
    envoye: 'text-blue-800 bg-blue-50 border-blue-200',
    accepte: 'text-emerald-800 bg-emerald-50 border-emerald-200',
    refuse: 'text-rose-800 bg-rose-50 border-rose-200',
    expire: 'text-amber-800 bg-amber-50 border-amber-200',
  };
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {QUOTE_STATUS_LABELS[status]}
    </span>
  );
}

export function RegistrationStatusBadge({ status }: { status: RegistrationStatus }) {
  const styles: Record<RegistrationStatus, string> = {
    recue: 'text-blue-800 bg-blue-50 border-blue-200',
    a_confirmer: 'text-amber-800 bg-amber-50 border-amber-200',
    confirmee: 'text-emerald-800 bg-emerald-50 border-emerald-200',
    en_cours: 'text-efdr-blue-700 bg-efdr-blue-50 border-efdr-blue-100',
    terminee: 'text-slate-700 bg-slate-100 border-slate-200',
    annulee: 'text-rose-800 bg-rose-50 border-rose-200',
  };
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {REGISTRATION_STATUS_LABELS[status]}
    </span>
  );
}
