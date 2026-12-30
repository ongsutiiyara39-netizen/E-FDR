import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileUp,
  Info,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShieldAlert,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { useQuoteCart } from '../../context/QuoteCartContext';
import { useToast } from '../../context/ToastContext';
import {
  ALLOWED_ATTACHMENT_TYPES,
  formatFCFA,
  getWhatsAppUrl,
  MAX_ATTACHMENT_BYTES,
  SERVICE_CATEGORIES,
} from '../../lib/constants';
import {
  db,
  generateOrderRef,
  handleFirestoreError,
  OperationType,
} from '../../lib/firebase';
import type { PageRoute } from '../../types';

interface OrderRequestPageProps {
  presetCategory?: string;
  presetTitle?: string;
  onNavigate: (route: PageRoute) => void;
  onTrackRef: (refCode: string) => void;
}

export function OrderRequestPage({
  presetCategory,
  presetTitle,
  onNavigate,
  onTrackRef,
}: OrderRequestPageProps) {
  const { showToast } = useToast();
  const { items: cartItems, updateQuantity, removeItem, clearCart } = useQuoteCart();

  const initialCategory =
    cartItems.length > 0
      ? 'Boutique informatique'
      : presetCategory && SERVICE_CATEGORIES.includes(presetCategory)
      ? presetCategory
      : SERVICE_CATEGORIES[0];

  const [category, setCategory] = useState(initialCategory);
  const [serviceTitle, setServiceTitle] = useState(
    presetTitle || (cartItems.length > 0 ? `Demande boutique (${cartItems.length} article(s))` : '')
  );
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [description, setDescription] = useState(
    cartItems.length > 0
      ? `Demande de devis / commande pour les articles sélectionnés dans la boutique.`
      : ''
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [formatSpecs, setFormatSpecs] = useState('');
  const [desiredDeadline, setDesiredDeadline] = useState('');
  const [attachment, setAttachment] = useState<{
    name: string;
    type: string;
    size: number;
    dataUrl: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdRef, setCreatedRef] = useState<string | null>(null);

  useEffect(() => {
    if (cartItems.length > 0 && category !== 'Boutique informatique') {
      setCategory('Boutique informatique');
    }
  }, [cartItems.length, category]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
      showToast('Format non autorisé. Utilisez PNG, JPG, WEBP ou PDF.', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      showToast(
        'Fichier trop volumineux (max. 240 Ko). Pour un fichier lourd, envoyez-le via WhatsApp avec votre référence.',
        'error'
      );
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl.length > 350000) {
        showToast('Fichier encodé trop volumineux.', 'error');
        return;
      }
      setAttachment({
        name: file.name.slice(0, 180),
        type: file.type.slice(0, 100),
        size: file.size,
        dataUrl,
      });
    };
    reader.readAsDataURL(file);
  };

  const cartKnownTotal = cartItems.reduce((sum, item) => {
    return typeof item.priceFcfa === 'number' ? sum + item.priceFcfa * item.quantity : sum;
  }, 0);
  const hasUnpricedItems = cartItems.some((item) => typeof item.priceFcfa !== 'number');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !clientPhone.trim() || !description.trim()) {
      showToast('Veuillez remplir votre nom, téléphone et la description du besoin.', 'error');
      return;
    }

    const totalCartQty = cartItems.reduce((s, i) => s + i.quantity, 0);
    const safeQty =
      cartItems.length > 0
        ? Math.max(1, totalCartQty)
        : Math.max(1, Math.min(1000000, Math.floor(Number(quantity) || 1)));

    const formattedCartSummary =
      cartItems.length > 0
        ? `\n\nArticles sélectionnés :\n${cartItems
            .map(
              (i) =>
                `- ${i.name} (x${i.quantity}) — ${
                  typeof i.priceFcfa === 'number' ? formatFCFA(i.priceFcfa * i.quantity) : 'Prix sur devis'
                }`
            )
            .join('\n')}`
        : '';

    const fullDescription = `${description.trim()}${formattedCartSummary}`.slice(0, 2000);
    const orderType = cartItems.length > 0 ? 'devis_boutique' : 'service';

    setSubmitting(true);
    try {
      let refCode: string | null = null;

      // 1. Primary path: live server endpoint so Admin sees the order immediately
      try {
        const apiRes = await fetch('/api/public/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderType,
            clientName: clientName.trim().slice(0, 120),
            clientPhone: clientPhone.trim().slice(0, 40),
            clientEmail: clientEmail.trim().slice(0, 120),
            category: category.slice(0, 80),
            serviceTitle: serviceTitle.trim().slice(0, 140),
            description: fullDescription,
            quantity: safeQty,
            ...(cartItems.length > 0 ? { items: cartItems } : {}),
            formatSpecs: formatSpecs.trim().slice(0, 250),
            desiredDeadline: desiredDeadline.slice(0, 60),
            ...(attachment
              ? {
                  attachmentName: attachment.name,
                  attachmentType: attachment.type,
                  attachmentSize: attachment.size,
                  attachmentDataUrl: attachment.dataUrl,
                }
              : {}),
          }),
        });
        if (apiRes.ok && (apiRes.headers.get('content-type') || '').includes('application/json')) {
          const data = await apiRes.json();
          if (data.refCode) refCode = String(data.refCode);
        }
      } catch {
        refCode = null;
      }

      // 2. Fallback: Firebase Firestore atomic order + tracking creation
      if (!refCode) {
        const generated = generateOrderRef();
        const publicNote = 'Demande enregistrée. En attente d’examen par notre équipe.';
        const batch = writeBatch(db);
        const orderPayload: Record<string, unknown> = {
          refCode: generated,
          clientName: clientName.trim().slice(0, 120),
          clientPhone: clientPhone.trim().slice(0, 40),
          category: category.slice(0, 80),
          description: fullDescription,
          quantity: safeQty,
          status: 'recue',
          publicNote,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (clientEmail.trim()) orderPayload.clientEmail = clientEmail.trim().slice(0, 120);
        if (serviceTitle.trim()) orderPayload.serviceTitle = serviceTitle.trim().slice(0, 140);
        if (formatSpecs.trim()) orderPayload.formatSpecs = formatSpecs.trim().slice(0, 250);
        if (desiredDeadline) orderPayload.desiredDeadline = desiredDeadline.slice(0, 60);
        if (attachment) {
          orderPayload.attachmentName = attachment.name;
          orderPayload.attachmentType = attachment.type;
          orderPayload.attachmentSize = attachment.size;
          orderPayload.attachmentDataUrl = attachment.dataUrl;
        }

        batch.set(doc(db, 'orders', generated), orderPayload);
        batch.set(doc(db, 'order_tracking', generated), {
          refCode: generated,
          category: category.slice(0, 80),
          status: 'recue',
          publicNote,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await batch.commit().catch((err) => {
          handleFirestoreError(err, OperationType.WRITE, `orders/${generated}`);
        });
        refCode = generated;
      }

      if (cartItems.length > 0) clearCart();
      setCreatedRef(refCode);
      showToast(`Demande enregistrée sous la référence ${refCode}.`);
    } catch {
      showToast('Impossible d’enregistrer la demande pour le moment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const copyRef = async () => {
    if (!createdRef) return;
    try {
      await navigator.clipboard.writeText(createdRef);
      showToast('Référence copiée.');
    } catch {
      showToast('Copiez manuellement la référence.', 'info');
    }
  };

  if (createdRef) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center space-y-6">
          <CheckCircle2 className="w-14 h-14 text-efdr-green-600 mx-auto" />
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-efdr-navy">
              Demande bien reçue
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Votre demande est enregistrée avec le statut <strong>Reçue</strong>. Elle ne constitue pas encore une commande validée ni une facture : notre équipe l’examinera pour confirmer les prix, la disponibilité et le délai avec vous.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-left">
              <p className="text-xs text-slate-500">Votre référence de suivi</p>
              <p className="font-mono text-xl font-bold text-efdr-navy tracking-wide">
                {createdRef}
              </p>
            </div>
            <button
              type="button"
              onClick={copyRef}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Copy className="w-3.5 h-3.5" />
              Copier
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onTrackRef(createdRef)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-efdr-blue-700 text-white text-sm font-semibold hover:bg-efdr-blue-800"
            >
              <Search className="w-4 h-4" />
              Suivre ma demande
            </button>
            <a
              href={getWhatsAppUrl(
                `Bonjour E-FDR SERVICE, je viens d'envoyer une demande en ligne sous la référence ${createdRef} (${category}).`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-efdr-green-600 text-white text-sm font-semibold hover:bg-efdr-green-700"
            >
              <MessageCircle className="w-4 h-4" />
              Notifier via WhatsApp
            </a>
          </div>
          <button
            type="button"
            onClick={() => {
              setCreatedRef(null);
              setDescription('');
              setAttachment(null);
            }}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 underline"
          >
            Envoyer une autre demande
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-efdr-green-700">Commandes & Devis</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
            Demande de devis ou de commande
          </h1>
          <p className="text-sm text-slate-600">
            Aucun paiement en ligne. Recevez une référence de suivi pour tout matériel boutique ou prestation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('tracking')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-efdr-blue-700 hover:underline whitespace-nowrap shrink-0"
        >
          <Search className="w-4 h-4" />
          Suivre une référence
        </button>
      </div>

      {/* Selected Boutique Products Cart Summary */}
      {cartItems.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-efdr-blue-700" />
              <h2 className="font-display text-base font-bold text-efdr-navy">
                Matériels sélectionnés depuis la boutique
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="text-xs font-semibold text-efdr-blue-700 hover:underline"
            >
              Ajouter d’autres articles
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {cartItems.map((item) => (
              <div
                key={item.productId}
                className="py-3 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-efdr-navy">{item.name}</p>
                  {item.brand && <p className="text-xs text-slate-500">{item.brand}</p>}
                </div>
                <div className="flex items-center gap-4">
                  <div className="inline-flex items-center border border-slate-300 rounded-lg">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                      className="p-1.5 text-slate-600"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 font-mono text-xs font-semibold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                      className="p-1.5 text-slate-600"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="font-mono text-xs font-bold text-efdr-navy tabular-nums w-28 text-right">
                    {typeof item.priceFcfa === 'number'
                      ? formatFCFA(item.priceFcfa * item.quantity)
                      : 'Sur devis'}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeItem(item.productId)}
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Retirer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-slate-600">Total indicatif des articles chiffrés</span>
            <span className="font-mono font-bold text-efdr-navy tabular-nums">
              {cartKnownTotal > 0 ? formatFCFA(cartKnownTotal) : 'À confirmer sur devis'}
            </span>
          </div>
          {hasUnpricedItems && (
            <p className="text-xs text-amber-800">
              Un ou plusieurs articles sont « Prix sur devis » et seront chiffrés par notre équipe.
            </p>
          )}
        </div>
      )}

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-900">
        <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <p>
          Sécurité : ne joignez jamais de mot de passe, code confidentiel, code OTP ANIP ou pièce d’identité sensible non requise.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Catégorie *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white"
            >
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Objet précis (optionnel)
            </label>
            <input
              type="text"
              maxLength={140}
              value={serviceTitle}
              onChange={(e) => setServiceTitle(e.target.value)}
              placeholder="Ex. Devis PC portable, Flyer A5..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nom complet *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              placeholder="Votre nom"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Téléphone / WhatsApp *
            </label>
            <input
              type="tel"
              required
              maxLength={40}
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              placeholder="Ex. 01 96 65 99 14"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              E-mail (optionnel)
            </label>
            <input
              type="email"
              maxLength={120}
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              placeholder="client@exemple.com"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Description détaillée du besoin *
          </label>
          <textarea
            rows={4}
            required
            maxLength={1500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Précisez vos besoins, marques souhaitées, budget indicatif ou caractéristiques attendues..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {cartItems.length === 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Quantité *
              </label>
              <input
                type="number"
                min={1}
                max={1000000}
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm tabular-nums"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Format / Dimensions / Spécifications
            </label>
            <input
              type="text"
              maxLength={250}
              value={formatSpecs}
              onChange={(e) => setFormatSpecs(e.target.value)}
              placeholder="Ex. A4 couleur, T-shirt L, RAM..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Délai souhaité
            </label>
            <input
              type="date"
              value={desiredDeadline}
              onChange={(e) => setDesiredDeadline(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Pièce jointe ou maquette (optionnel — PNG, JPG, WEBP ou PDF, max. 240 Ko)
          </label>
          {attachment ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
              <div className="truncate">
                <p className="font-medium text-efdr-navy truncate">{attachment.name}</p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {Math.round(attachment.size / 1024)} Ko
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                aria-label="Retirer le fichier"
                className="text-slate-500 hover:text-rose-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-600 hover:border-efdr-blue-600 hover:bg-efdr-blue-50/30 transition-colors cursor-pointer">
              <FileUp className="w-4 h-4 text-efdr-blue-700" />
              <span>Joindre un fichier de référence</span>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          )}
        </div>

        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Info className="w-4 h-4 shrink-0" />
            Une référence de suivi vous sera délivrée immédiatement.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-lg bg-efdr-green-600 text-white text-sm font-semibold hover:bg-efdr-green-700 transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {submitting ? 'Enregistrement...' : 'Envoyer ma demande'}
          </button>
        </div>
      </form>
    </div>
  );
}
