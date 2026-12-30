import React, { useState } from 'react';
import { Calendar, Clock, GraduationCap, X, CheckCircle2 } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { usePublicData } from '../../context/PublicDataContext';
import { useToast } from '../../context/ToastContext';
import {
  db,
  generateDocId,
  handleFirestoreError,
  OperationType,
} from '../../lib/firebase';
import type { FormationItem } from '../../types';

export function FormationsPage() {
  const { formations } = usePublicData();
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
    const regId = generateDocId('reg');
    try {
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

      setSuccess(true);
      showToast('Pré-inscription transmise avec succès.');
    } catch {
      showToast('Impossible d’enregistrer votre pré-inscription pour le moment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold text-efdr-blue-700">Nos formations</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
          Apprendre l’informatique et la bureautique concrètement
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          Les calendriers, durées définitives et tarifs sont confirmés par E-FDR SERVICE après réception de votre demande de pré-inscription.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {formations.filter((f) => f.active).map((f) => {
          const remaining =
            typeof f.capacity === 'number' && typeof f.enrolledCount === 'number'
              ? Math.max(0, f.capacity - f.enrolledCount)
              : null;
          return (
            <div
              key={f.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5 font-medium text-efdr-blue-700">
                    <GraduationCap className="w-4 h-4" />
                    {f.level}
                  </span>
                  {f.isIndicative && <span>Tarif indicatif</span>}
                </div>
                <h2 className="font-display text-xl font-bold text-efdr-navy">
                  {f.title}
                </h2>
                {f.objectives && (
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {f.objectives}
                  </p>
                )}
                <div className="space-y-2 text-xs text-slate-600 pt-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Durée : {f.duration}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Session : {f.nextSessionDate || 'À confirmer'}</span>
                  </div>
                  {f.prerequisites && (
                    <p className="text-slate-500">Prérequis : {f.prerequisites}</p>
                  )}
                  {remaining !== null && (
                    <p className="text-slate-500 tabular-nums">
                      Capacité indicative : {remaining} / {f.capacity} places disponibles
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-sm font-bold text-efdr-navy tabular-nums">
                    {f.priceLabel}
                  </p>
                  <p className="text-xs text-slate-500">
                    {f.isIndicative ? 'À valider par la direction' : 'Tarif officiel'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openModal(f)}
                  className="px-4 py-2.5 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700 transition-colors whitespace-nowrap"
                >
                  Se pré-inscrire
                </button>
              </div>
            </div>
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
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-efdr-blue-700">Pré-inscription</p>
                <h2 className="font-display text-lg font-bold text-efdr-navy mt-0.5">
                  {selected.title}
                </h2>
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
                  Votre pré-inscription a bien été reçue. Notre équipe vous contactera pour confirmer le calendrier, les disponibilités et les modalités.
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
                    placeholder="Précisez vos horaires souhaités ou votre niveau..."
                  />
                </div>
                <p className="text-xs text-slate-500">
                  Vos coordonnées sont uniquement utilisées pour traiter votre inscription par les responsables autorisés.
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
