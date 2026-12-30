import React, { useMemo, useState } from 'react';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { getWhatsAppUrl, MAIN_SERVICE_GROUPS } from '../../lib/constants';
import type { PageRoute } from '../../types';

interface ServicesPageProps {
  onNavigate: (route: PageRoute, presetCategory?: string, presetTitle?: string) => void;
}

export function ServicesPage({ onNavigate }: ServicesPageProps) {
  const { services } = usePublicData();
  const [selectedCategory, setSelectedCategory] = useState<string>('Tous');

  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);

  const categories = useMemo(() => {
    const baseNames = MAIN_SERVICE_GROUPS.map((g) => g.name) as string[];
    const extras = Array.from(
      new Set(activeServices.map((s) => s.category).filter((c) => !baseNames.includes(c)))
    );
    return ['Tous', ...baseNames, ...extras];
  }, [activeServices]);

  const displayedGroups = useMemo(() => {
    const list =
      selectedCategory === 'Tous'
        ? activeServices
        : activeServices.filter((s) => s.category === selectedCategory);

    const groupMap = new Map<string, typeof activeServices>();
    list.forEach((s) => {
      const current = groupMap.get(s.category) || [];
      current.push(s);
      groupMap.set(s.category, current);
    });
    return Array.from(groupMap.entries());
  }, [activeServices, selectedCategory]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14 space-y-10">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold text-efdr-blue-700">Nos services</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
          Informatique, infographie, prestations et solutions numériques
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          Toutes nos prestations sont organisées en quatre pôles complémentaires. Les tarifs des services restent indicatifs jusqu’à confirmation par devis selon votre besoin précis.
        </p>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-4">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              selectedCategory === cat
                ? 'bg-efdr-navy text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grouped Services */}
      <div className="space-y-10">
        {displayedGroups.map(([groupName, groupItems]) => {
          const meta = MAIN_SERVICE_GROUPS.find((g) => g.name === groupName);
          return (
            <section key={groupName} className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-2 border-b border-slate-200">
                <div>
                  {meta && (
                    <p className="text-xs font-semibold uppercase tracking-wide text-efdr-blue-700">
                      Pôle {meta.letter}
                    </p>
                  )}
                  <h2 className="font-display text-2xl font-bold text-efdr-navy">
                    {groupName}
                  </h2>
                </div>
                {meta && <p className="text-xs text-slate-500 max-w-md">{meta.summary}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {groupItems.map((srv) => (
                  <article
                    key={srv.id}
                    className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-slate-300 transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-medium text-efdr-blue-700">{srv.category}</span>
                        <span>{srv.isIndicative ? 'Tarif indicatif' : 'Tarif officiel'}</span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-efdr-navy leading-snug">
                        {srv.title}
                      </h3>
                      {srv.description && (
                        <p className="text-sm text-slate-600 leading-relaxed">{srv.description}</p>
                      )}
                      {srv.precision && (
                        <p className="text-xs text-slate-500">{srv.precision}</p>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
                      <div>
                        <p className="font-mono text-sm font-bold text-efdr-navy tabular-nums">
                          {srv.priceLabel}
                        </p>
                        {srv.unit && <p className="text-xs text-slate-500">{srv.unit}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onNavigate('order', srv.category, srv.title)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700 transition-colors"
                        >
                          Demander un devis
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <a
                          href={getWhatsAppUrl(
                            `Bonjour E-FDR SERVICE, je souhaite des informations sur : ${srv.title} (${srv.category}).`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Contacter sur WhatsApp pour ${srv.title}`}
                          className="inline-flex items-center justify-center p-2 rounded-lg border border-slate-300 text-efdr-green-700 hover:bg-efdr-green-50 transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* Note */}
      <div className="bg-slate-100 border border-slate-200 rounded-xl p-5 text-xs sm:text-sm text-slate-700 leading-relaxed">
        <strong>Information importante :</strong> les frais officiels liés aux plateformes publiques (ANIP, IFU, RCCM, etc.) ne sont pas inclus dans les frais d’accompagnement de E-FDR SERVICE. Aucun mot de passe ni code OTP ne doit être communiqué via les formulaires.
      </div>
    </div>
  );
}
