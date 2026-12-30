import React from 'react';
import {
  ArrowRight,
  GraduationCap,
  Laptop,
  Mail,
  MessageCircle,
  Phone,
  Palette,
  FileText,
  Globe,
} from 'lucide-react';
import heroImg from '../../assets/images/hero_efdr_workspace_1798668981364.jpg';
import computersImg from '../../assets/images/shop_computers_1798668981580.jpg';
import printersImg from '../../assets/images/shop_printers_ink_1798668981758.jpg';
import accessoriesImg from '../../assets/images/shop_accessories_1798668982044.jpg';
import peripheralsImg from '../../assets/images/shop_peripherals_1798668982688.jpg';
import labImg from '../../assets/images/formation_it_lab_1798668982279.jpg';
import { usePublicData } from '../../context/PublicDataContext';
import {
  calculateInstallments,
  formatFCFA,
  getWhatsAppUrl,
  MAIN_SERVICE_GROUPS,
  OFFICIAL_CENTER,
  PRODUCT_CATEGORIES,
} from '../../lib/constants';
import type { PageRoute, ProductCategory } from '../../types';

const SHOP_CAT_IMAGES: Record<ProductCategory, string> = {
  ordinateurs: computersImg,
  impression_consommables: printersImg,
  accessoires: accessoriesImg,
  equipements_peripheriques: peripheralsImg,
};

const SERVICE_ICONS = [Laptop, Palette, FileText, Globe];

interface HomePageProps {
  onNavigate: (route: PageRoute, presetCategory?: string, presetTitle?: string) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { siteSettings, formations, products } = usePublicData();
  const activeFormations = formations.filter((f) => f.active).slice(0, 3);

  return (
    <div className="bg-slate-50">
      {/* 1. HERO — Single dominant commercial focal point */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <img
                    src={OFFICIAL_CENTER.logoWhite}
                    alt="Logo officiel ETS FIEF DES ROIS (E-FDR SERVICE)"
                    className="h-12 w-12 object-contain shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-efdr-navy">
                      {siteSettings.officialName}
                    </p>
                    <p className="text-xs font-medium text-efdr-green-700">
                      {siteSettings.city || 'Bénin'} · Informatique & Numérique
                    </p>
                  </div>
                </div>

                <h1
                  className="font-display font-extrabold text-efdr-navy tracking-tight leading-[1.08]"
                  style={{ fontSize: 'clamp(2.2rem, 3.8vw, 3.35rem)', textWrap: 'balance' }}
                >
                  Matériel informatique, formations et services numériques au Bénin.
                </h1>

                <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                  {siteSettings.slogan}. Équipez-vous en ordinateurs, imprimantes et accessoires, formez-vous sur nos 3 modules officiels ou confiez-nous vos travaux d’infographie, sérigraphie et bureautique.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate('shop')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-efdr-green-600 text-white text-sm font-semibold hover:bg-efdr-green-700 transition-colors"
                  >
                    Découvrir la boutique
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('formations')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-300 bg-white text-efdr-navy text-sm font-semibold hover:bg-slate-50 transition-colors"
                  >
                    Voir les formations
                  </button>
                </div>
              </div>

              <div className="pt-5 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
                <a
                  href={`tel:${OFFICIAL_CENTER.phoneTel}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-efdr-navy hover:text-efdr-blue-700 tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5 text-efdr-green-600" />
                  {siteSettings.phone}
                </a>
                <a
                  href={`mailto:${siteSettings.email}`}
                  className="inline-flex items-center gap-1.5 hover:text-efdr-blue-700"
                >
                  <Mail className="w-3.5 h-3.5 text-efdr-green-600" />
                  {siteSettings.email}
                </a>
                <a
                  href={getWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-efdr-green-700 hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp direct
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={heroImg}
                  alt="Espace de travail moderne E-FDR SERVICE équipé d’un ordinateur portable et d’une imprimante"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. BOUTIQUE INFORMATIQUE — 4 visual hardware categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold text-efdr-blue-700">Boutique informatique</p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-efdr-navy tracking-tight">
              Équipements et consommables sur demande ou en stock
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-efdr-blue-700 hover:underline whitespace-nowrap shrink-0"
          >
            Ouvrir la boutique
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {PRODUCT_CATEGORIES.map((cat) => {
            const count = products.filter(
              (p) => p.active !== false && p.archived !== true && p.category === cat.id
            ).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onNavigate('shop')}
                className="group text-left bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
              >
                <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                  <img
                    src={SHOP_CAT_IMAGES[cat.id]}
                    alt={cat.label}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Catégorie {cat.letter}
                    </p>
                    <h3 className="font-display text-base font-bold text-efdr-navy mt-0.5">
                      {cat.label}
                    </h3>
                  </div>
                  <p className="text-xs font-medium text-efdr-blue-700 tabular-nums pt-2 border-t border-slate-100">
                    {count > 0
                      ? `${count} article${count > 1 ? 's' : ''} disponible${count > 1 ? 's' : ''}`
                      : 'Demander un devis'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. FORMATIONS OFFICIELLES — 3 modules with exact FCFA prices & 3-tranche payment */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold text-efdr-green-700">Nos formations</p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-efdr-navy tracking-tight">
                3 modules officiels payables en 3 tranches
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Des parcours structurés en informatique, bureautique, infographie, maintenance et réseaux, avec transparence totale sur les tarifs officiels.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('formations')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-efdr-navy text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
              >
                <GraduationCap className="w-4 h-4 text-emerald-400" />
                Voir les programmes et s’inscrire
              </button>
            </div>
            <div className="lg:col-span-7">
              <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={labImg}
                  alt="Salle de formation équipée E-FDR SERVICE"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {activeFormations.map((f) => {
              const total = typeof f.priceFcfa === 'number' && f.priceFcfa > 0 ? f.priceFcfa : null;
              const tranches = total ? calculateInstallments(total, f.installmentsCount || 3) : [];
              return (
                <div
                  key={f.id}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-efdr-blue-700">
                      {f.moduleNumber ? `Module ${f.moduleNumber}` : f.level}
                    </p>
                    <h3 className="font-display text-lg font-bold text-efdr-navy leading-snug">
                      {f.title}
                    </h3>
                    {f.objectives && (
                      <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                        {f.objectives}
                      </p>
                    )}
                  </div>
                  <div className="pt-4 border-t border-slate-200 space-y-1">
                    <p className="font-mono text-xl font-extrabold text-efdr-navy tabular-nums">
                      {total ? formatFCFA(total) : f.priceLabel}
                    </p>
                    {tranches.length > 0 && (
                      <p className="text-xs text-slate-600 tabular-nums">
                        3 tranches : {tranches.map((t) => t.toLocaleString('fr-FR')).join(' / ')} FCFA
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. SERVICES A–D — Asymmetric bento showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold text-efdr-blue-700">Nos services</p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-efdr-navy tracking-tight">
              Quatre pôles pour particuliers, étudiants et entreprises
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('services')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-efdr-blue-700 hover:underline whitespace-nowrap shrink-0"
          >
            Tous nos services
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {MAIN_SERVICE_GROUPS.map((group, idx) => {
            const Icon = SERVICE_ICONS[idx % SERVICE_ICONS.length];
            return (
              <div
                key={group.name}
                className="bg-white border border-slate-200 rounded-xl p-6 flex items-start justify-between gap-5"
              >
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-efdr-blue-700">
                    <Icon className="w-4 h-4" />
                    <span>Pôle {group.letter}</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-efdr-navy">{group.name}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{group.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('order', group.name)}
                  className="shrink-0 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-efdr-navy hover:bg-slate-50"
                >
                  Devis
                </button>
              </div>
            );
          })}
        </div>

        {/* Bottom action bar */}
        <div className="bg-efdr-navy text-white rounded-2xl p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-2xl font-bold">
              Besoin de conseils pour choisir un ordinateur ou entretenir une imprimante ?
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Consultez nos guides pratiques gratuits ou contactez notre équipe directement au {siteSettings.phone}.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('guides')}
              className="px-5 py-2.5 rounded-lg bg-efdr-green-600 text-white text-sm font-semibold hover:bg-efdr-green-700"
            >
              Lire nos conseils
            </button>
            <button
              type="button"
              onClick={() => onNavigate('order')}
              className="px-5 py-2.5 rounded-lg border border-white/25 text-white text-sm font-semibold hover:bg-white/10"
            >
              Demander un devis
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
