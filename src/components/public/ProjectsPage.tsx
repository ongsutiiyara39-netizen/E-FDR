import React, { useMemo, useState } from 'react';
import { usePublicData } from '../../context/PublicDataContext';
import type { PageRoute } from '../../types';

export function ProjectsPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { projects } = usePublicData();
  const [filter, setFilter] = useState('Tous');

  const authorized = useMemo(() => projects.filter((p) => p.clientAuthorized), [projects]);
  const categories = useMemo(
    () => ['Tous', ...Array.from(new Set(authorized.map((p) => p.category)))],
    [authorized]
  );

  const items = filter === 'Tous' ? authorized : authorized.filter((p) => p.category === filter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold text-efdr-green-700">Nos réalisations</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
          Travaux réalisés & activités du centre
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          Conformément à notre politique de confidentialité, seules les réalisations et visuels ayant fait l’objet d’une autorisation préalable sont publiés dans cette galerie.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 pb-2 border-b border-slate-200">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              filter === cat
                ? 'bg-efdr-navy text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {items.map((p) => (
          <article
            key={p.id}
            className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-efdr-blue-700">{p.category}</span>
                {p.year && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{p.year}</span>
                  </>
                )}
              </div>
              <h2 className="font-display text-xl font-bold text-efdr-navy">{p.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{p.summary}</p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-500">{p.deliverables || 'Sur mesure'}</span>
              <button
                type="button"
                onClick={() => onNavigate('order')}
                className="text-xs font-semibold text-efdr-green-700 hover:underline whitespace-nowrap"
              >
                Demander un projet similaire
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
