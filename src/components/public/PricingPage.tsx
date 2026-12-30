import React from 'react';
import { ArrowRight, Info } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import type { PageRoute } from '../../types';

export function PricingPage({
  onNavigate,
}: {
  onNavigate: (route: PageRoute, presetCategory?: string, presetTitle?: string) => void;
}) {
  const { services } = usePublicData();
  const activeServices = services.filter((s) => s.active);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-semibold text-efdr-green-700">Grille tarifaire en FCFA</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
            Tarifs indicatifs des prestations
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Ces montants sont présentés à titre indicatif jusqu’à validation officielle par la direction d’E-FDR SERVICE. Les frais officiels liés aux démarches administratives (ANIP, IFU, RCCM) ne sont pas inclus dans les frais d’accompagnement.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('order')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-efdr-green-600 text-white text-sm font-semibold hover:bg-efdr-green-700 whitespace-nowrap shrink-0"
        >
          Demander un devis précis
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 flex items-start gap-3 text-sm text-blue-900">
        <Info className="w-5 h-5 text-efdr-blue-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Pour les commandes complexes, la sérigraphie, les gros volumes et les travaux personnalisés, le tarif définitif est établi sur devis avant tout lancement.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3.5 px-5">Prestation</th>
                <th className="py-3.5 px-5">Catégorie</th>
                <th className="py-3.5 px-5">Tarif indicatif</th>
                <th className="py-3.5 px-5">Unité</th>
                <th className="py-3.5 px-5">Précisions</th>
                <th className="py-3.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {activeServices.map((srv) => (
                <tr key={srv.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-5 font-semibold text-efdr-navy whitespace-nowrap">
                    {srv.title}
                  </td>
                  <td className="py-3.5 px-5 text-slate-600 whitespace-nowrap">
                    {srv.category}
                  </td>
                  <td className="py-3.5 px-5 font-mono font-semibold text-efdr-navy tabular-nums whitespace-nowrap">
                    {srv.onQuote ? 'Sur devis' : srv.priceLabel}
                  </td>
                  <td className="py-3.5 px-5 text-slate-600 whitespace-nowrap">
                    {srv.unit || '—'}
                  </td>
                  <td className="py-3.5 px-5 text-slate-600 min-w-[220px]">
                    {srv.precision || '—'}
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onNavigate('order', srv.category, srv.title)}
                      className="text-xs font-semibold text-efdr-blue-700 hover:underline"
                    >
                      Demander
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
