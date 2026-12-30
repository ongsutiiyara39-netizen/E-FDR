import React, { useState } from 'react';
import { ChevronDown, Star, CheckCircle2 } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { usePublicData } from '../../context/PublicDataContext';
import { useToast } from '../../context/ToastContext';
import {
  db,
  generateDocId,
  handleFirestoreError,
  OperationType,
} from '../../lib/firebase';

export function FaqAndTestimonialsPage() {
  const { faqs, testimonials } = usePublicData();
  const { showToast } = useToast();
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id || null);

  const [authorName, setAuthorName] = useState('');
  const [authorRole, setAuthorRole] = useState('');
  const [serviceUsed, setServiceUsed] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || !comment.trim() || !consent) {
      showToast('Veuillez remplir votre nom, votre avis et autoriser la publication.', 'error');
      return;
    }
    setSubmitting(true);
    const tstId = generateDocId('tst');
    const apiPayload: Record<string, unknown> = {
      authorName: authorName.trim().slice(0, 100),
      rating: Math.max(1, Math.min(5, Math.round(Number(rating) || 5))),
      comment: comment.trim().slice(0, 800),
      consentToPublish: true,
      ...(authorRole.trim() ? { authorRole: authorRole.trim().slice(0, 100) } : {}),
      ...(serviceUsed.trim() ? { serviceUsed: serviceUsed.trim().slice(0, 100) } : {}),
    };

    try {
      let savedViaApi = false;
      try {
        const res = await fetch('/api/public/testimonials', {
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
        // Backend unreachable — fall back to Firestore
      }

      if (!savedViaApi) {
        const payload: Record<string, unknown> = {
          ...apiPayload,
          approved: false,
          createdAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'testimonials', tstId), payload).catch((err) => {
          handleFirestoreError(err, OperationType.CREATE, `testimonials/${tstId}`);
        });
      }

      setSent(true);
      setAuthorName('');
      setAuthorRole('');
      setServiceUsed('');
      setComment('');
      setConsent(false);
      showToast('Merci ! Votre avis sera publié après validation.');
    } catch {
      showToast('Impossible d’envoyer votre avis pour le moment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-16">
      {/* FAQ */}
      <section className="space-y-8">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-semibold text-efdr-blue-700">Questions fréquentes</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
            Réponses aux questions courantes
          </h1>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {faqs.map((faq) => {
            const isOpen = openId === faq.id;
            return (
              <div key={faq.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : faq.id)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                >
                  <div>
                    <p className="text-xs text-efdr-green-700 font-medium mb-0.5">{faq.theme}</p>
                    <p className="font-display text-sm sm:text-base font-bold text-efdr-navy">
                      {faq.question}
                    </p>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Testimonials & Submission */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-efdr-green-700">Témoignages vérifiés</p>
            <h2 className="font-display text-2xl font-bold text-efdr-navy">
              Avis clients validés
            </h2>
          </div>

          {testimonials.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500">
              Aucun avis client n’a encore été publié. Aucun faux témoignage n’est affiché : chaque retour est modéré et publié avec l’accord de son auteur.
            </div>
          ) : (
            <div className="space-y-4">
              {testimonials.map((t) => (
                <article
                  key={t.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
                >
                  <div className="flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: t.rating }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">« {t.comment} »</p>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-efdr-navy">{t.authorName}</span>
                    {t.authorRole && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{t.authorRole}</span>
                      </>
                    )}
                    {t.serviceUsed && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{t.serviceUsed}</span>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-efdr-navy">
            Laisser un avis après une prestation
          </h3>
          {sent ? (
            <div className="py-6 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-efdr-green-600 mx-auto" />
              <p className="text-sm text-slate-600">
                Merci pour votre retour. Il sera affiché après validation par l’équipe.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="text-xs font-semibold text-efdr-blue-700 hover:underline"
              >
                Envoyer un autre avis
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Votre nom *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Profil (optionnel)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={authorRole}
                    onChange={(e) => setAuthorRole(e.target.value)}
                    placeholder="Étudiant, PME..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Prestation
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={serviceUsed}
                    onChange={(e) => setServiceUsed(e.target.value)}
                    placeholder="CV, Formation..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Note
                </label>
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value={5}>5 / 5 — Excellent</option>
                  <option value={4}>4 / 5 — Très bien</option>
                  <option value={3}>3 / 5 — Satisfaisant</option>
                  <option value={2}>2 / 5 — À améliorer</option>
                  <option value={1}>1 / 5 — Insatisfaisant</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Votre commentaire *
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={800}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-start gap-2.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  J’autorise E-FDR SERVICE à publier mon avis et mon nom après modération.
                </span>
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700 disabled:opacity-60"
              >
                {submitting ? 'Transmission...' : 'Soumettre mon avis'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
