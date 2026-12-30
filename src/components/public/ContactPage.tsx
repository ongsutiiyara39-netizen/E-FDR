import React, { useState } from 'react';
import { Phone, Mail, MessageCircle, MapPin, Clock, CheckCircle2 } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { usePublicData } from '../../context/PublicDataContext';
import { useToast } from '../../context/ToastContext';
import { getWhatsAppUrl, OFFICIAL_CENTER } from '../../lib/constants';
import {
  db,
  generateDocId,
  handleFirestoreError,
  OperationType,
} from '../../lib/firebase';

export function ContactPage() {
  const { siteSettings } = usePublicData();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !subject.trim() || !message.trim()) {
      showToast('Veuillez remplir tous les champs obligatoires.', 'error');
      return;
    }

    setSubmitting(true);
    const msgId = generateDocId('msg');
    const apiPayload = {
      fullName: fullName.trim().slice(0, 120),
      phone: phone.trim().slice(0, 40),
      ...(email.trim() ? { email: email.trim().slice(0, 120) } : {}),
      subject: subject.trim().slice(0, 160),
      message: message.trim().slice(0, 2000),
    };

    try {
      let savedViaApi = false;
      try {
        const res = await fetch('/api/public/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(apiPayload),
        });
        if (res.ok) {
          savedViaApi = true;
        } else if (res.status >= 400 && res.status < 500) {
          const data = await res.json().catch(() => ({}));
          showToast(data.error || 'Veuillez vérifier les informations saisies.', 'error');
          return;
        }
      } catch {
        // Backend unreachable (e.g. static hosting) — fall back to Firestore
      }

      if (!savedViaApi) {
        const payload: Record<string, unknown> = {
          ...apiPayload,
          status: 'nouveau',
          createdAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'contact_messages', msgId), payload).catch((err) => {
          handleFirestoreError(err, OperationType.CREATE, `contact_messages/${msgId}`);
        });
      }

      setSent(true);
      setFullName('');
      setPhone('');
      setEmail('');
      setSubject('');
      setMessage('');
      showToast('Votre message a bien été envoyé.');
    } catch {
      showToast('Impossible d’envoyer le message pour le moment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold text-efdr-green-700">Contact</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
          Échanger avec E-FDR SERVICE
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          Appelez-nous, écrivez sur WhatsApp ou transmettez votre demande via le formulaire ci-dessous.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-efdr-navy">
              Coordonnées officielles
            </h2>
            <div className="space-y-4 text-sm">
              <a
                href={`tel:${OFFICIAL_CENTER.phoneTel}`}
                className="flex items-start gap-3 text-slate-700 hover:text-efdr-blue-700"
              >
                <Phone className="w-5 h-5 text-efdr-green-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-slate-500">Téléphone</p>
                  <p className="font-semibold text-efdr-navy tabular-nums">{siteSettings.phone}</p>
                </div>
              </a>
              <a
                href={`mailto:${siteSettings.email}`}
                className="flex items-start gap-3 text-slate-700 hover:text-efdr-blue-700"
              >
                <Mail className="w-5 h-5 text-efdr-green-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-slate-500">E-mail officiel</p>
                  <p className="font-semibold text-efdr-navy break-all">{siteSettings.email}</p>
                </div>
              </a>
              <div className="flex items-start gap-3 text-slate-700">
                <MapPin className="w-5 h-5 text-efdr-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-slate-500">Adresse</p>
                  <p className="font-medium text-efdr-navy">
                    {siteSettings.address || 'À confirmer par la direction'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 text-slate-700">
                <Clock className="w-5 h-5 text-efdr-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-slate-500">Disponibilité / Horaires</p>
                  <p className="font-medium text-efdr-navy">
                    {siteSettings.hours || 'À confirmer'}
                  </p>
                </div>
              </div>
            </div>
            <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-3">
              <a
                href={getWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Ouvrir WhatsApp
              </a>
              <a
                href={`tel:${OFFICIAL_CENTER.phoneTel}`}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors"
              >
                <Phone className="w-4 h-4" />
                Appeler
              </a>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <h2 className="font-display text-lg font-bold text-efdr-navy mb-5">
            Envoyer un message
          </h2>
          {sent ? (
            <div className="py-10 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-efdr-green-600 mx-auto" />
              <h3 className="font-display text-lg font-bold text-efdr-navy">
                Message transmis
              </h3>
              <p className="text-sm text-slate-600">
                Nous avons bien reçu votre message et reviendrons vers vous rapidement.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-2 px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800"
              >
                Envoyer un autre message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nom complet *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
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
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Objet *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Renseignement, partenariat..."
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Message *
                </label>
                <textarea
                  rows={5}
                  required
                  maxLength={2000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Ne communiquez jamais de mot de passe, code confidentiel ou code OTP."
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-lg bg-efdr-green-600 text-white text-sm font-semibold hover:bg-efdr-green-700 transition-colors disabled:opacity-60"
              >
                {submitting ? 'Envoi en cours...' : 'Envoyer le message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
