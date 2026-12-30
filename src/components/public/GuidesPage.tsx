import React from 'react';
import { ArrowRight, GraduationCap, Laptop, Printer, ShieldCheck, Users } from 'lucide-react';
import type { PageRoute } from '../../types';

export function GuidesPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold text-efdr-blue-700">Engagements & Conseils pratiques</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
          Choisir son matériel et travailler sereinement
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          Retrouvez nos engagements de service ainsi que des repères simples pour bien choisir un ordinateur et préserver vos imprimantes au quotidien.
        </p>
      </div>

      {/* Why choose & commitments */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-efdr-navy">
            <ShieldCheck className="w-5 h-5 text-efdr-green-600" />
            <h2 className="font-display text-xl font-bold">Pourquoi choisir E-FDR SERVICE ?</h2>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
            <li>• Un interlocuteur unique réunissant boutique informatique, formations pratiques, infographie, sérigraphie et services bureautiques.</li>
            <li>• Des demandes suivies par référence unique (sans exposition publique de vos données personnelles).</li>
            <li>• Des tarifs de formation officiels transparents avec paiement possible en 3 tranches.</li>
            <li>• Aucun paiement en ligne imposé : confirmation directe avec l’équipe avant toute commande validée.</li>
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-efdr-navy">
            <Users className="w-5 h-5 text-efdr-blue-700" />
            <h2 className="font-display text-xl font-bold">Accompagnement étudiants & professionnels</h2>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
            <li>• <strong>Étudiants</strong> : saisie et mise en page de mémoires/rapports, impressions, CV, conseils pour choisir un PC adapté aux études et formations pratiques.</li>
            <li>• <strong>Particuliers & chercheurs d’emploi</strong> : dossiers de candidature, lettres de motivation, numérisation et assistance aux démarches numériques.</li>
            <li>• <strong>Entreprises & organisations</strong> : création de supports visuels, sérigraphie sur commande, maintenance informatique et devis matériel multi-articles.</li>
          </ul>
        </div>
      </section>

      {/* Practical buying guide: Computers */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <Laptop className="w-6 h-6 text-efdr-blue-700 shrink-0" />
          <div>
            <p className="text-xs font-semibold text-efdr-blue-700">Guide pratique</p>
            <h2 className="font-display text-2xl font-bold text-efdr-navy">
              Conseils pour choisir un ordinateur
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <h3 className="font-bold text-efdr-navy">1. Définir l’usage principal</h3>
            <p className="text-slate-600 leading-relaxed">
              Un PC pour la bureautique et les études (Word, Excel, navigateur) n’exige pas les mêmes ressources qu’un poste destiné à l’infographie, au montage vidéo ou à la création visuelle intensive.
            </p>
          </div>
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <h3 className="font-bold text-efdr-navy">2. Privilégier le confort de stockage</h3>
            <p className="text-slate-600 leading-relaxed">
              Un disque SSD rend le démarrage et l’ouverture des logiciels beaucoup plus rapides au quotidien. Pensez aussi à la mémoire vive (RAM) et au confort d’écran selon vos heures de travail.
            </p>
          </div>
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <h3 className="font-bold text-efdr-navy">3. Protéger l’équipement</h3>
            <p className="text-slate-600 leading-relaxed">
              Utilisez un onduleur ou une multiprise adaptée pour limiter les risques liés aux variations électriques, et prévoyez une housse de transport ou un disque externe pour vos sauvegardes.
            </p>
          </div>
        </div>
      </section>

      {/* Practical maintenance guide: Printers */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <Printer className="w-6 h-6 text-efdr-green-600 shrink-0" />
          <div>
            <p className="text-xs font-semibold text-efdr-green-700">Guide d’entretien</p>
            <h2 className="font-display text-2xl font-bold text-efdr-navy">
              Conseils pour entretenir une imprimante
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <h3 className="font-bold text-efdr-navy">1. Utiliser des consommables adaptés</h3>
            <p className="text-slate-600 leading-relaxed">
              Vérifiez systématiquement la compatibilité exacte des cartouches, toners ou tambours avec la référence de votre imprimante, et stockez vos ramettes de papier à l’abri de l’humidité.
            </p>
          </div>
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <h3 className="font-bold text-efdr-navy">2. Imprimer régulièrement</h3>
            <p className="text-slate-600 leading-relaxed">
              Sur une imprimante jet d’encre, une impression test périodique limite le séchage des buses. Nettoyez la vitre du scanner et les capots avec un chiffon sec et non pelucheux.
            </p>
          </div>
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <h3 className="font-bold text-efdr-navy">3. Réagir tôt aux bourrages</h3>
            <p className="text-slate-600 leading-relaxed">
              Retirez toujours le papier coincé doucement dans le sens du trajet normal, sans outil métallique, et faites diagnostiquer les bourrages répétés avant d’endommager les rouleaux.
            </p>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <div className="bg-efdr-navy text-white rounded-2xl p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <GraduationCap className="w-4 h-4" />
            Besoin d’un conseil personnalisé ?
          </div>
          <h3 className="font-display text-2xl font-bold">
            Échangez avec E-FDR SERVICE avant votre achat ou inscription
          </h3>
          <p className="text-sm text-slate-300">
            Expliquez-nous votre budget et vos usages : nous vous aidons à cibler le matériel, le service ou le module de formation adapté.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-efdr-green-600 text-white text-sm font-semibold hover:bg-efdr-green-700"
          >
            Voir la boutique
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="px-5 py-2.5 rounded-lg border border-white/25 text-white text-sm font-semibold hover:bg-white/10"
          >
            Nous contacter
          </button>
        </div>
      </div>
    </div>
  );
}
