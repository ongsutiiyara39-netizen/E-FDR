import React, { useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  Mail,
  MessageCircle,
  Phone,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import labImg from '../../assets/images/formation_it_lab_1798668982279.jpg';
import { usePublicData } from '../../context/PublicDataContext';
import { useToast } from '../../context/ToastContext';
import {
  calculateInstallments,
  formatFCFA,
  getWhatsAppUrl,
  OFFICIAL_CENTER,
} from '../../lib/constants';
import {
  db,
  generateDocId,
  handleFirestoreError,
  OperationType,
} from '../../lib/firebase';
import type { FormationItem } from '../../types';

export function FormationsPage() {
  const { formations, siteSettings } = usePublicData();
  const { showToast } = useToast();
  const [selected, setSelected] = useState<FormationItem | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const openModal = (f: FormationItem) => {
    setSelected(f);
    setSuccess(false);
    setFullName('');
    setPhone('');
    setEmail('');
    setMessage('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (!fullName.trim() || !phone.trim()) {
      showToast('Veuillez indiquer votre nom complet et votre téléphone.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      // 1. Primary path: live server endpoint so Admin sees registrations immediately
      let savedViaApi = false;
      try {
        const res = await fetch('/api/public/registrations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            formationId: selected.id.slice(0, 128),
            formationTitle: selected.title.slice(0, 160),
            fullName: fullName.trim().slice(0, 120),
            phone: phone.trim().slice(0, 40),
            email: email.trim().slice(0, 120),
            message: message.trim().slice(0, 800),
          }),
        });
        if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
          savedViaApi = true;
        }
      } catch {
        savedViaApi = false;
      }

      // 2. Fallback: Firebase Firestore validated create-only submission
      if (!savedViaApi) {
        const regId = generateDocId('reg');
        const payload: Record<string, unknown> = {
          formationId: selected.id.slice(0, 128),
          formationTitle: selected.title.slice(0, 160),
          fullName: fullName.trim().slice(0, 120),
          phone: phone.trim().slice(0, 40),
          status: 'recue',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (email.trim()) payload.email = email.trim().slice(0, 120);
        if (message.trim()) payload.message = message.trim().slice(0, 800);

        await setDoc(doc(db, 'training_registrations', regId), payload).catch((err) => {
          handleFirestoreError(err, OperationType.CREATE, `training_registrations/${regId}`);
        });
      }

      setSuccess(true);
      showToast('Pré-inscription transmise avec succès.');
    } catch {
      showToast('Impossible d’enregistrer votre pré-inscription pour le moment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const activeFormations = formations.filter((f) => f.active);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14 space-y-12">
      {/* Header with visual studio training room */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-4">
          <p className="text-xs font-semibold text-efdr-blue-700">Nos formations officielles</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
            Trois parcours pratiques avec paiement en 3 tranches
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Choisissez votre module de formation en informatique, infographie ou maintenance et réseaux. Les tarifs officiels affichés peuvent être réglés en trois tranches ajustées au franc près, sans frais cachés.
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-600 pt-1">
            <a
              href={`tel:${OFFICIAL_CENTER.phoneTel}`}
              className="inline-flex items-center gap-1.5 font-semibold text-efdr-navy hover:text-efdr-blue-700 tabular-nums"
            >
              <Phone className="w-3.5 h-3.5 text-efdr-green-600" />
              {siteSettings.phone}
            </a>
            <a
              href={`mailto:${siteSettings.email}`}
              className="inline-flex items-center gap-1.5 font-medium hover:text-efdr-blue-700"
            >
              <Mail className="w-3.5 h-3.5 text-efdr-green-600" />
              {siteSettings.email}
            </a>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
            <img
              src={labImg}
              alt="Salle de formation informatique moderne équipée"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </div>

      {/* Indicative syllabus disclaimer */}
      <div className="bg-slate-100 border border-slate-200 rounded-xl px-5 py-3.5 text-xs text-slate-700 leading-relaxed">
        <strong>Transparence :</strong> les montants des trois modules correspondent aux tarifs officiels communiqués par {siteSettings.commercialName}. Les contenus détaillés de programme (syllabi) ci-dessous sont présentés comme <em>propositions pédagogiques à valider par la direction</em> lors de la confirmation de session. Aucune date d’échéance n’est imposée d’avance sur le site.
      </div>

      {/* 3 Official Formation Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {activeFormations.map((f) => {
          const totalFcfa = typeof f.priceFcfa === 'number' && f.priceFcfa > 0 ? f.priceFcfa : null;
          const count = f.installmentsCount && f.installmentsCount > 0 ? f.installmentsCount : 3;
          const installments = totalFcfa !== null ? calculateInstallments(totalFcfa, count) : [];

          return (
            <article
              key={f.id}
              className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-efdr-blue-700">
                    <GraduationCap className="w-4 h-4" />
                    {f.moduleNumber ? `Module ${f.moduleNumber}` : f.level}
                  </span>
                  <span className="text-slate-500">
                    {f.isIndicative ? 'Tarif indicatif' : 'Tarif officiel'}
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-xl font-bold text-efdr-navy leading-snug">
                    {f.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">{f.level}</p>
                </div>

                {f.objectives && (
                  <p className="text-sm text-slate-600 leading-relaxed">{f.objectives}</p>
                )}

                {/* Official price + 3 installments auto breakdown */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-600">Prix total</span>
                    <span className="font-mono text-xl font-extrabold text-efdr-navy tabular-nums">
                      {totalFcfa !== null ? formatFCFA(totalFcfa) : f.priceLabel}
                    </span>
                  </div>

                  {installments.length > 0 && (
                    <div className="pt-2.5 border-t border-slate-200 space-y-1.5">
                      <p className="text-[11px] font-semibold text-efdr-green-700">
                        Paiement possible en {installments.length} tranches :
                      </p>
                      <ul className="space-y-1 text-xs">
                        {installments.map((amount, idx) => (
                          <li
                            key={idx}
                            className="flex items-center justify-between text-slate-700"
                          >
                            <span>Tranche {idx + 1}</span>
                            <span className="font-mono font-semibold tabular-nums text-efdr-navy">
                              {formatFCFA(amount)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <p className="text-[11px] text-slate-500 pt-1">
                        Total vérifié : {formatFCFA(installments.reduce((a, b) => a + b, 0))} · Échéancier communiqué par le centre.
                      </p>
                    </div>
                  )}
                </div>

                {/* Syllabus */}
                {Array.isArray(f.syllabus) && f.syllabus.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <p className="text-xs font-semibold text-slate-800">
                      Programme indicatif
                      {f.syllabusIndicative !== false ? ' (à valider par la direction)' : ''} :
                    </p>
                    <ul className="space-y-1.5 text-xs text-slate-600">
                      {f.syllabus.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-efdr-green-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-1.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{f.duration}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{f.nextSessionDate || 'À confirmer'}</span>
                  </div>
                  {f.prerequisites && (
                    <p className="text-slate-500">Prérequis : {f.prerequisites}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={() => openModal(f)}
                  className="w-full px-4 py-2.5 rounded-lg bg-efdr-green-600 text-white text-sm font-semibold hover:bg-efdr-green-700 transition-colors"
                >
                  S’inscrire à ce module
                </button>
                <a
                  href={getWhatsAppUrl(
                    `Bonjour E-FDR SERVICE, je souhaite des renseignements sur la formation : ${f.title} (${
                      totalFcfa !== null ? formatFCFA(totalFcfa) : f.priceLabel
                    }).`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-efdr-navy hover:bg-slate-50 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-efdr-green-600" />
                  Poser une question sur WhatsApp
                </a>
              </div>
            </article>
          );
        })}
      </div>

      {/* Registration Modal */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-efdr-blue-700">Pré-inscription formation</p>
                <h2 className="font-display text-lg font-bold text-efdr-navy mt-0.5">
                  {selected.title}
                </h2>
                <p className="font-mono text-xs font-semibold text-efdr-green-700 mt-1 tabular-nums">
                  {typeof selected.priceFcfa === 'number'
                    ? `${formatFCFA(selected.priceFcfa)} · payable en ${selected.installmentsCount || 3} tranches`
                    : selected.priceLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Fermer"
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {success ? (
              <div className="py-6 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-efdr-green-600 mx-auto" />
                <h3 className="font-display text-lg font-bold text-efdr-navy">
                  Demande enregistrée
                </h3>
                <p className="text-sm text-slate-600">
                  Votre pré-inscription a bien été reçue. Notre équipe vous contactera au numéro indiqué pour confirmer le démarrage, les horaires et l’échéancier de paiement.
                </p>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="mt-2 px-5 py-2.5 rounded-lg bg-efdr-navy text-white text-sm font-semibold"
                >
                  Fermer
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nom et prénom *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Ex. Jean Kossi"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Téléphone / WhatsApp *
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={40}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      placeholder="Ex. 01 96 65 99 14"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      E-mail (optionnel)
                    </label>
                    <input
                      type="email"
                      maxLength={120}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      placeholder="vous@exemple.com"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Disponibilités ou précisions (optionnel)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={800}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Précisez vos horaires souhaités ou questions sur le paiement en 3 tranches..."
                  />
                </div>
                <p className="text-xs text-slate-500">
                  Vos coordonnées sont uniquement utilisées par les responsables autorisés de {siteSettings.commercialName} pour traiter votre inscription.
                </p>
                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700 disabled:opacity-60"
                  >
                    {submitting ? 'Envoi...' : 'Confirmer la pré-inscription'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
