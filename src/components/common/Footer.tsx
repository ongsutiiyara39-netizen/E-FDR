import React from 'react';
import { Phone, Mail, MessageCircle, Lock } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { getWhatsAppUrl, OFFICIAL_CENTER } from '../../lib/constants';
import type { PageRoute } from '../../types';

interface FooterProps {
  onNavigate: (route: PageRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { siteSettings } = usePublicData();

  return (
    <footer className="no-print bg-efdr-navy text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="bg-white rounded-lg p-1.5 shrink-0">
                <img
                  src={OFFICIAL_CENTER.logoWhite}
                  alt="Logo officiel E-FDR SERVICE"
                  className="h-10 w-10 object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <p className="font-display text-base font-bold text-white leading-tight">
                  {siteSettings.officialName}
                </p>
                <p className="text-xs text-emerald-400 font-medium">
                  {siteSettings.commercialName}
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              {siteSettings.slogan}
            </p>
            <p className="text-xs text-slate-400">
              Zone d’activité : Bénin · Devise : Franc CFA (FCFA)
            </p>
          </div>

          {/* Public Pages */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Le centre</h3>
            <ul className="space-y-2.5 text-sm">
              {[
                { route: 'home' as PageRoute, label: 'Accueil' },
                { route: 'about' as PageRoute, label: 'À propos' },
                { route: 'services' as PageRoute, label: 'Nos services' },
                { route: 'formations' as PageRoute, label: 'Nos formations' },
                { route: 'projects' as PageRoute, label: 'Nos réalisations' },
                { route: 'news' as PageRoute, label: 'Actualités et promotions' },
              ].map((link) => (
                <li key={link.route}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.route)}
                    className="text-slate-300 hover:text-white transition-colors"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Client Space */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Clients & Tarifs</h3>
            <ul className="space-y-2.5 text-sm">
              {[
                { route: 'pricing' as PageRoute, label: 'Tarifs indicatifs' },
                { route: 'order' as PageRoute, label: 'Demande de prestation / devis' },
                { route: 'tracking' as PageRoute, label: 'Suivi de demande' },
                { route: 'faq' as PageRoute, label: 'FAQ & Témoignages' },
                { route: 'contact' as PageRoute, label: 'Contact' },
              ].map((link) => (
                <li key={link.route}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.route)}
                    className="text-slate-300 hover:text-white transition-colors"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Coordonnées</h3>
            <div className="space-y-3 text-sm">
              <a
                href={`tel:${OFFICIAL_CENTER.phoneTel}`}
                className="flex items-center gap-2.5 text-slate-200 hover:text-white transition-colors"
              >
                <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="tabular-nums">{siteSettings.phone}</span>
              </a>
              <a
                href={`mailto:${siteSettings.email}`}
                className="flex items-center gap-2.5 text-slate-200 hover:text-white transition-colors break-all"
              >
                <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{siteSettings.email}</span>
              </a>
              <a
                href={getWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 mt-1 px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Discuter sur WhatsApp
              </a>
              <p className="text-xs text-slate-400 pt-1">
                {siteSettings.hours || 'Horaires à confirmer'}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} {siteSettings.officialName} ({siteSettings.commercialName}). Tous droits réservés.
          </p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="hover:text-slate-200 transition-colors"
            >
              Administration
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('accounting')}
              className="inline-flex items-center gap-1.5 hover:text-emerald-300 transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              Accès privé
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
