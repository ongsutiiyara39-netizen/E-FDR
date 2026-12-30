import React from 'react';
import { usePublicData } from '../../context/PublicDataContext';
import { formatDateFR } from '../../lib/constants';

export function NewsPage() {
  const { news } = usePublicData();
  const activeNews = news.filter((n) => n.active);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <div className="space-y-3">
        <p className="text-xs font-semibold text-efdr-blue-700">Actualités & promotions</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
          Annonces du centre et sessions à venir
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          Retrouvez ici les nouveautés, promotions et ouvertures de sessions publiées par E-FDR SERVICE.
        </p>
      </div>

      {activeNews.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Aucune actualité publiée pour le moment.
        </div>
      ) : (
        <div className="space-y-6">
          {activeNews.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-efdr-green-700">
                  {item.kind === 'actualite'
                    ? 'Actualité'
                    : item.kind === 'promotion'
                    ? 'Promotion'
                    : 'Session de formation'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatDateFR(item.publishedDate)}</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-efdr-navy">
                {item.title}
              </h2>
              <p className="text-sm font-medium text-slate-700">{item.summary}</p>
              {item.content && (
                <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line pt-1">
                  {item.content}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
