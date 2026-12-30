import React from 'react';
import { ArrowRight, ShieldCheck, Target, Eye } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { OFFICIAL_CENTER } from '../../lib/constants';
import type { PageRoute } from '../../types';

export function AboutPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { siteSettings } = usePublicData();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-8 space-y-4">
          <p className="text-xs font-semibold text-efdr-blue-700">À propos du centre</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
            {siteSettings.officialName} ({siteSettings.commercialName})
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            {siteSettings.slogan}. Nous accompagnons au Bénin les particuliers, étudiants, demandeurs d’emploi, entrepreneurs et organisations dans leurs besoins en formation informatique, bureautique, création visuelle, sérigraphie et services numériques.
          </p>
        </div>
        <div className="md:col-span-4 flex justify-center">
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <img
              src={OFFICIAL_CENTER.logoWhite}
              alt="Logo officiel E-FDR SERVICE"
              className="w-36 h-36 object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <Target className="w-5 h-5 text-efdr-green-600" />
          <h2 className="font-display text-lg font-bold text-efdr-navy">Notre mission</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {siteSettings.aboutMission}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <Eye className="w-5 h-5 text-efdr-blue-700" />
          <h2 className="font-display text-lg font-bold text-efdr-navy">Notre vision</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {siteSettings.aboutVision}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <ShieldCheck className="w-5 h-5 text-efdr-green-600" />
          <h2 className="font-display text-lg font-bold text-efdr-navy">Notre engagement</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {siteSettings.aboutCommitment}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <h3 className="font-display text-lg font-bold text-efdr-navy">
            Informations institutionnelles
          </h3>
          <p className="text-sm text-slate-600">
            L’historique détaillé, la présentation de l’équipe ainsi que l’adresse physique exacte sont configurables depuis l’espace d’administration après validation officielle par la direction.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('contact')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-efdr-green-600 text-white text-sm font-semibold hover:bg-efdr-green-700 whitespace-nowrap shrink-0"
        >
          Nous contacter
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
