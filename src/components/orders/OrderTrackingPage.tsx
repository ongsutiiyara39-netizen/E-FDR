import React, { useEffect, useState } from 'react';
import { Search, MessageCircle, AlertCircle } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { OrderStatusBadge } from '../common/StatusBadge';
import {
  formatTimestampFR,
  getWhatsAppUrl,
  ORDER_STATUS_LABELS,
} from '../../lib/constants';
import {
  db,
  handleFirestoreError,
  isValidId,
  OperationType,
} from '../../lib/firebase';
import type { OrderStatus, OrderTracking } from '../../types';

const STATUS_FLOW: OrderStatus[] = [
  'recue',
  'a_preciser',
  'devis_envoye',
  'en_attente_validation',
  'en_cours',
  'prete',
  'livree',
];

export function OrderTrackingPage({ initialRef }: { initialRef?: string }) {
  const [refInput, setRefInput] = useState(initialRef || '');
  const [result, setResult] = useState<OrderTracking | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const performLookup = async (code: string) => {
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    if (!isValidId(cleaned)) {
      setError('Format de référence invalide (ex. EFDR-2026-AB12CD).');
      setResult(null);
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    try {
      let apiResolved = false;
      try {
        const res = await fetch(`/api/public/tracking/${encodeURIComponent(cleaned)}`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.tracking) {
            setResult(data.tracking as OrderTracking);
            apiResolved = true;
          } else if (data && data.refCode) {
            setResult(data as OrderTracking);
            apiResolved = true;
          }
        } else if (res.status === 404) {
          // Try Firestore fallback before declaring not found
        }
      } catch {
        // Backend unreachable — fall back to Firestore
      }

      if (!apiResolved) {
        const snap = await getDoc(doc(db, 'order_tracking', cleaned)).catch((err) => {
          handleFirestoreError(err, OperationType.GET, `order_tracking/${cleaned}`);
        });
        if (!snap.exists()) {
          setError(`Aucune demande trouvée pour la référence « ${cleaned} ».`);
          return;
        }
        setResult(snap.data() as OrderTracking);
      }
    } catch {
      setError('Impossible de vérifier cette référence pour le moment.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialRef) {
      setRefInput(initialRef);
      performLookup(initialRef);
    }
  }, [initialRef]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLookup(refInput);
  };

  const activeIdx = result ? STATUS_FLOW.indexOf(result.status) : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="space-y-2 text-center">
        <p className="text-xs font-semibold text-efdr-blue-700">Suivi client</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
          Suivre l’état d’une demande
        </h1>
        <p className="text-sm text-slate-600">
          Saisissez la référence reçue lors de l’envoi (ex. EFDR-2026-XXXXXX). Pour protéger votre vie privée, aucune donnée personnelle n’est affichée.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          value={refInput}
          onChange={(e) => setRefInput(e.target.value.toUpperCase())}
          placeholder="EFDR-2026-XXXXXX"
          className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-mono uppercase tracking-wide"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-efdr-navy text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
        >
          <Search className="w-4 h-4" />
          {loading ? 'Recherche...' : 'Consulter'}
        </button>
      </form>

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center gap-3 text-sm text-rose-800">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <p className="text-xs text-slate-500">Référence</p>
              <p className="font-mono text-xl font-bold text-efdr-navy">{result.refCode}</p>
              <p className="text-xs text-slate-500 mt-1">{result.category}</p>
            </div>
            <div className="text-left sm:text-right space-y-1.5">
              <OrderStatusBadge status={result.status} />
              <p className="text-xs text-slate-500">
                Dernière mise à jour : {formatTimestampFR(result.updatedAt)}
              </p>
            </div>
          </div>

          {result.publicNote && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm text-slate-700">
              {result.publicNote}
            </div>
          )}

          {result.status !== 'annulee' && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-500">Progression</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {STATUS_FLOW.map((st, idx) => {
                  const done = activeIdx >= idx;
                  return (
                    <div
                      key={st}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium ${
                        st === result.status
                          ? 'bg-efdr-blue-50 border-efdr-blue-600 text-efdr-blue-800'
                          : done
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      {idx + 1}. {ORDER_STATUS_LABELS[st]}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <a
              href={getWhatsAppUrl(`Bonjour E-FDR SERVICE, je souhaite des précisions sur ma demande ${result.refCode}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700"
            >
              <MessageCircle className="w-4 h-4" />
              Poser une question sur WhatsApp
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
