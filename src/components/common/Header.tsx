import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { OFFICIAL_CENTER } from '../../lib/constants';
import type { PageRoute } from '../../types';

interface HeaderProps {
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
}

const PRIMARY_NAV: { route: PageRoute; label: string }[] = [
  { route: 'home', label: 'Accueil' },
  { route: 'shop', label: 'Boutique' },
  { route: 'services', label: 'Services' },
  { route: 'formations', label: 'Formations' },
  { route: 'contact', label: 'Contact' },
];

const MOBILE_EXTRA_NAV: { route: PageRoute; label: string }[] = [
  { route: 'pricing', label: 'Tarifs indicatifs' },
  { route: 'guides', label: 'Conseils & Engagements' },
  { route: 'about', label: 'À propos' },
  { route: 'projects', label: 'Réalisations' },
  { route: 'news', label: 'Actualités' },
  { route: 'faq', label: 'FAQ & Avis' },
  { route: 'tracking', label: 'Suivi de demande' },
  { route: 'login', label: 'Espace professionnel' },
];

export function Header({ currentRoute, onNavigate }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const go = (route: PageRoute) => {
    setMenuOpen(false);
    onNavigate(route);
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Official brand logo + single-line wordmark */}
        <button
          type="button"
          onClick={() => go('home')}
          className="flex items-center gap-2.5 shrink-0 whitespace-nowrap focus:outline-none"
        >
          <img
            src={OFFICIAL_CENTER.logoTransparent}
            alt="Logo officiel E-FDR SERVICE"
            className="h-9 w-9 object-contain shrink-0"
            referrerPolicy="no-referrer"
          />
          <span className="font-display text-lg font-extrabold tracking-tight text-efdr-navy whitespace-nowrap shrink-0">
            E-FDR SERVICE
          </span>
        </button>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-6"
        >
          {PRIMARY_NAV.map((item) => {
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => go(item.route)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  active
                    ? 'text-efdr-blue-700 border-efdr-green-600'
                    : 'text-slate-600 border-transparent hover:text-efdr-navy hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action + mobile menu trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => go('order')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700 transition-colors whitespace-nowrap shrink-0"
          >
            Demander un devis
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={menuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-4 py-4 space-y-1">
          {[...PRIMARY_NAV, ...MOBILE_EXTRA_NAV].map((item) => (
            <button
              key={item.route}
              type="button"
              onClick={() => go(item.route)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                currentRoute === item.route
                  ? 'bg-efdr-blue-50 text-efdr-blue-700'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => go('order')}
              className="w-full py-2.5 rounded-lg bg-efdr-green-600 text-white text-sm font-semibold"
            >
              Demander un devis
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
