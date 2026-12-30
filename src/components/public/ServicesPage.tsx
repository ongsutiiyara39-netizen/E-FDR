import React, { useMemo, useState } from 'react';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { getWhatsAppUrl } from '../../lib/constants';
import type { PageRoute } from '../../types';

export function ServicesPage({
  onNavigate,
}: {
  onNavigate: (route: PageRoute, presetCategory?: string, presetTitle?: string) => void;
}) {
  const { services } = usePublicData();
  const [selectedCategory, setSelectedCategory] = useState<string>('Tous');

  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(activeServices.map((s) => s.category)));
    return ['Tous', ...cats];
  }, [activeServices]);

  const filtered =
    selectedCategory === 'Tous'
      ? activeServices
      : activeServices.filter((s) => s.category === selectedCategory);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold text-efdr-green-700">Nos prestations</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
          Services informatiques, graphisme, impression & assistance
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          Les tarifs affichés sont indicatifs en FCFA jusqu’à validation officielle par la direction. Pour les volumes importants, la sérigraphie et les projets personnalisés, un devis vous est transmis avant confirmation.
        </p>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-2 pb-2 border-b border-slate-200">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              selectedCategory === cat
                ? 'bg-efdr-navy text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((srv) => (
          <div
            key={srv.id}
            className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>{srv.category}</span>
                {srv.isIndicative && <span>Indicatif</span>}
              </div>
              <h2 className="font-display text-lg font-bold text-efdr-navy">
                {srv.title}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {srv.description || srv.precision}
              </p>
              {srv.precision && srv.description && (
                <p className="text-xs text-slate-500">{srv.precision}</p>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono text-sm font-semibold text-efdr-navy tabular-nums">
                  {srv.onQuote ? 'Sur devis' : srv.priceLabel}
                </span>
                {srv.unit && (
                  <span className="text-xs text-slate-500">{srv.unit}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('order', srv.category, srv.title)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700 transition-colors"
                >
                  Demander / Devis
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <a
                  href={getWhatsAppUrl(`Bonjour E-FDR SERVICE, je souhaite des informations sur : ${srv.title}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Contacter sur WhatsApp pour ${srv.title}`}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  <MessageCircle className="w-4 h-4 text-efdr-green-600" />
                </a>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
