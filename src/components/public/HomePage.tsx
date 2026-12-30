import React from 'react';
import {
  ArrowRight,
  Phone,
  MessageCircle,
  FileText,
  Printer,
  Palette,
  Shirt,
  GraduationCap,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { formatDateFR, getWhatsAppUrl, OFFICIAL_CENTER } from '../../lib/constants';
import type { PageRoute } from '../../types';

interface HomePageProps {
  onNavigate: (route: PageRoute, presetCategory?: string) => void;
}

const PILLAR_SERVICES = [
  {
    num: '01',
    icon: FileText,
    category: 'CV & Documents',
    title: 'Création de CV & bureautique',
    summary: 'CV simples ou professionnels, lettres de motivation, saisie et mise en forme de rapports et mémoires.',
  },
  {
    num: '02',
    icon: Printer,
    category: 'Impression & Scan',
    title: 'Impression, photocopie & scan',
    summary: 'Tirages noir et blanc ou couleur au format A4, photocopies rapides et numérisation haute lisibilité.',
  },
  {
    num: '03',
    icon: Palette,
    category: 'Infographie',
    title: 'Infographie & création graphique',
    summary: 'Flyers, affiches personnalisées, logos et visuels professionnels optimisés pour l’impression et les réseaux.',
  },
  {
    num: '04',
    icon: Shirt,
    category: 'Sérigraphie',
    title: 'Sérigraphie & personnalisation',
    summary: 'Personnalisation de textiles et supports de communication sur devis selon la quantité et la technique.',
  },
  {
    num: '05',
    icon: GraduationCap,
    category: 'Formation',
    title: 'Formations informatiques',
    summary: 'Initiation Windows, bureautique complète (Word, Excel, PowerPoint) et accompagnement individuel pratique.',
  },
  {
    num: '06',
    icon: ShieldCheck,
    category: 'Assistance numérique',
    title: 'Démarches en ligne (ANIP, IFU, RCCM)',
    summary: 'Accompagnement rigoureux dans vos formalités numériques sans jamais conserver vos mots de passe ni codes OTP.',
  },
];

export function HomePage({ onNavigate }: HomePageProps) {
  const { siteSettings, formations, projects, news } = usePublicData();

  return (
    <div className="bg-slate-50">
      {/* Hero Section — Balanced 2-column split */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="text-xs font-semibold tracking-wide text-efdr-blue-700">
                {siteSettings.officialName} · Bénin
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-efdr-navy leading-[1.12]">
                Votre partenaire en informatique et solutions numériques
              </h1>
              <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
                Formations bureautiques, création de CV, impression, infographie, sérigraphie et accompagnement dans vos démarches en ligne. Des services fiables, accessibles et suivis avec clarté.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('order')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-efdr-green-600 text-white text-sm font-semibold hover:bg-efdr-green-700 transition-colors whitespace-nowrap"
                >
                  Demander un devis
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href={getWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-efdr-green-600" />
                  WhatsApp
                </a>
                <a
                  href={`tel:${OFFICIAL_CENTER.phoneTel}`}
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-efdr-blue-700 hover:text-efdr-navy transition-colors whitespace-nowrap tabular-nums"
                >
                  <Phone className="w-4 h-4" />
                  {siteSettings.phone}
                </a>
              </div>
              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
                <span>Tarifs indicatifs transparents en FCFA</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('tracking')}
                  className="inline-flex items-center gap-1.5 text-efdr-blue-700 font-medium hover:underline"
                >
                  <Search className="w-3.5 h-3.5" />
                  Suivre une demande existante
                </button>
              </div>
            </div>

            {/* Right visual anchor featuring the official logo */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 sm:p-10 flex flex-col items-center text-center">
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs mb-6">
                  <img
                    src={OFFICIAL_CENTER.logoWhite}
                    alt="Logo officiel ETS FIEF DES ROIS — E-FDR SERVICE"
                    className="w-44 h-44 sm:w-52 sm:h-52 object-contain mx-auto"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <p className="font-display text-lg font-bold text-efdr-navy">
                  {siteSettings.officialName}
                </p>
                <p className="text-sm text-efdr-green-700 font-medium mt-1">
                  {siteSettings.commercialName}
                </p>
                <div className="mt-5 w-full pt-5 border-t border-slate-200 grid grid-cols-2 gap-4 text-left">
                  <div>
                    <p className="text-xs text-slate-500">Téléphone</p>
                    <p className="text-sm font-semibold text-efdr-navy tabular-nums mt-0.5">
                      {siteSettings.phone}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Devise & zone</p>
                    <p className="text-sm font-semibold text-efdr-navy mt-0.5">
                      FCFA · Bénin
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column summary strip below hero split */}
          <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-sm font-semibold text-efdr-navy">Prestations sur place & en ligne</p>
              <p className="text-xs text-slate-500 mt-1">Dépôt direct au centre, WhatsApp ou formulaire web</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-efdr-navy">Suivi par référence</p>
              <p className="text-xs text-slate-500 mt-1">Numéro EFDR attribué à chaque demande envoyée</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-efdr-navy">Confidentialité préservée</p>
              <p className="text-xs text-slate-500 mt-1">Aucun mot de passe ni code OTP demandé</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-efdr-navy">Devis clairs avant travaux</p>
              <p className="text-xs text-slate-500 mt-1">Validation humaine avant confirmation</p>
            </div>
          </div>
        </div>
      </section>

      {/* Core Services Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold text-efdr-green-700 mb-1.5">
              Catalogue des prestations
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-efdr-navy tracking-tight">
              Nos principaux domaines d’intervention
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('services')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-efdr-blue-700 hover:text-efdr-navy whitespace-nowrap"
          >
            Voir tous les services
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {PILLAR_SERVICES.map((srv) => {
            const Icon = srv.icon;
            return (
              <div
                key={srv.num}
                className="group bg-white border border-slate-200 rounded-xl p-6 flex flex-col hover:border-efdr-blue-600/40 transition-colors"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-efdr-blue-700 group-hover:bg-efdr-blue-50 transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {srv.num}
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-efdr-navy mb-2">
                  {srv.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed flex-1">
                  {srv.summary}
                </p>
                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => onNavigate('order', srv.category)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-efdr-green-700 hover:text-efdr-green-600"
                  >
                    Commander / Devis
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('pricing')}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    Tarifs indicatifs
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Formations Preview */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold text-efdr-blue-700 mb-1.5">
                Montée en compétences
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-efdr-navy tracking-tight">
                Formations informatiques & bureautiques
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('formations')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-efdr-blue-700 hover:text-efdr-navy whitespace-nowrap"
            >
              Calendrier & pré-inscription
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
            {formations.filter((f) => f.active).slice(0, 4).map((f) => (
              <div
                key={f.id}
                className="py-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{f.level}</span>
                    <span aria-hidden="true">·</span>
                    <span>{f.duration}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-efdr-navy">
                    {f.title}
                  </h3>
                  <p className="text-sm text-slate-600">{f.objectives}</p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-left md:text-right">
                    <p className="font-mono text-sm font-semibold text-efdr-navy tabular-nums">
                      {f.priceLabel}
                    </p>
                    <p className="text-xs text-slate-500">
                      {f.isIndicative ? 'Tarif indicatif' : 'Tarif validé'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('formations')}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                  >
                    S’inscrire
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Realizations & News split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-efdr-green-700 mb-1">
                  Savoir-faire
                </p>
                <h2 className="font-display text-2xl font-bold text-efdr-navy">
                  Aperçu de nos réalisations
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="text-xs font-semibold text-efdr-blue-700 hover:underline whitespace-nowrap"
              >
                Tout voir
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {projects.filter((p) => p.clientAuthorized).slice(0, 4).map((p) => (
                <div
                  key={p.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                      <span>{p.category}</span>
                      {p.year && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{p.year}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-base font-bold text-efdr-navy mb-1.5">
                      {p.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                      {p.summary}
                    </p>
                  </div>
                  {p.deliverables && (
                    <p className="text-xs text-slate-500 mt-4 pt-3 border-t border-slate-100">
                      {p.deliverables}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-efdr-blue-700 mb-1">
                  Informations
                </p>
                <h2 className="font-display text-2xl font-bold text-efdr-navy">
                  Actualités & annonces
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('news')}
                className="text-xs font-semibold text-efdr-blue-700 hover:underline whitespace-nowrap"
              >
                Toutes les actualités
              </button>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {news.filter((n) => n.active).slice(0, 3).map((n) => (
                <article key={n.id} className="p-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="capitalize font-medium text-efdr-green-700">
                      {n.kind === 'actualite' ? 'Actualité' : n.kind === 'promotion' ? 'Promotion' : 'Formation'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDateFR(n.publishedDate)}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-efdr-navy">
                    {n.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{n.summary}</p>
                </article>
              ))}
            </div>

            <div className="bg-efdr-navy text-white rounded-xl p-6 space-y-4">
              <h3 className="font-display text-lg font-bold">
                Besoin d’une prestation rapide ?
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Décrivez votre besoin en ligne ou échangez directement avec notre équipe par téléphone ou WhatsApp.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('order')}
                  className="px-4 py-2.5 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700 transition-colors"
                >
                  Envoyer une demande
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="px-4 py-2.5 rounded-lg border border-slate-600 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
                >
                  Nous contacter
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
