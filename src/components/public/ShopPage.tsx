import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  MessageCircle,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import computersImg from '../../assets/images/shop_computers_1798668981580.jpg';
import printersImg from '../../assets/images/shop_printers_ink_1798668981758.jpg';
import accessoriesImg from '../../assets/images/shop_accessories_1798668982044.jpg';
import peripheralsImg from '../../assets/images/shop_peripherals_1798668982688.jpg';
import { usePublicData } from '../../context/PublicDataContext';
import { useQuoteCart } from '../../context/QuoteCartContext';
import { useToast } from '../../context/ToastContext';
import {
  formatFCFA,
  getWhatsAppUrl,
  PRODUCT_CATEGORIES,
  STOCK_STATUS_LABELS,
} from '../../lib/constants';
import type { PageRoute, ProductCategory, ProductItem } from '../../types';

const CATEGORY_IMAGES: Record<ProductCategory, string> = {
  ordinateurs: computersImg,
  impression_consommables: printersImg,
  accessoires: accessoriesImg,
  equipements_peripheriques: peripheralsImg,
};

const STOCK_TEXT_COLORS: Record<ProductItem['stockStatus'], string> = {
  disponible: 'text-emerald-700',
  stock_limite: 'text-amber-700',
  sur_commande: 'text-efdr-blue-700',
  indisponible: 'text-slate-500',
};

interface ShopPageProps {
  onNavigate: (route: PageRoute, presetCategory?: string, presetTitle?: string) => void;
}

export function ShopPage({ onNavigate }: ShopPageProps) {
  const { products } = usePublicData();
  const { items: cartItems, totalCount, addProduct, updateQuantity, removeItem } = useQuoteCart();
  const { showToast } = useToast();

  const [selectedCategory, setSelectedCategory] = useState<'tous' | ProductCategory>('tous');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('toutes');
  const [searchQuery, setSearchQuery] = useState('');
  const [detailProduct, setDetailProduct] = useState<ProductItem | null>(null);
  const [detailQty, setDetailQty] = useState(1);
  const [cartOpen, setCartOpen] = useState(false);

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (p.active === false || p.archived === true) return false;
      if (selectedCategory !== 'tous' && p.category !== selectedCategory) return false;
      if (selectedSubcategory !== 'toutes' && p.subcategory !== selectedSubcategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.subcategory || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.specs || '').toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, selectedSubcategory, searchQuery]);

  const activeCategoryMeta =
    selectedCategory === 'tous'
      ? null
      : PRODUCT_CATEGORIES.find((c) => c.id === selectedCategory) || null;

  const handleAddToCart = (product: ProductItem, qty = 1) => {
    addProduct(product, qty);
    showToast(`${product.name} ajouté à votre demande de devis.`);
  };

  const handleOrderSingle = (product: ProductItem) => {
    addProduct(product, 1);
    onNavigate('order', 'Boutique informatique', `Commande matériel — ${product.name}`);
  };

  const cartKnownTotal = cartItems.reduce((sum, item) => {
    return typeof item.priceFcfa === 'number' ? sum + item.priceFcfa * item.quantity : sum;
  }, 0);
  const hasUnpricedItems = cartItems.some((item) => typeof item.priceFcfa !== 'number');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14 space-y-12">
      {/* Header + Search + Cart trigger */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold text-efdr-blue-700">Boutique informatique</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-efdr-navy tracking-tight">
            Matériels, imprimantes et accessoires informatiques
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Sélectionnez un ou plusieurs équipements pour envoyer une demande de devis ou de commande. Aucun paiement en ligne : notre équipe confirme le prix exact, la disponibilité et les modalités.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-lg bg-efdr-navy text-white text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <ShoppingBag className="w-4 h-4 text-emerald-400" />
          <span>Ma sélection devis</span>
          <span className="font-mono text-xs bg-white/15 px-2 py-0.5 rounded tabular-nums">
            {totalCount}
          </span>
        </button>
      </div>

      {/* Category visual overview cards (always honest, zero invented SKUs) */}
      <section aria-label="Catégories de la boutique" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {PRODUCT_CATEGORIES.map((cat) => {
          const count = products.filter(
            (p) => p.active !== false && p.archived !== true && p.category === cat.id
          ).length;
          const isActive = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(isActive ? 'tous' : cat.id);
                setSelectedSubcategory('toutes');
              }}
              className={`group text-left bg-white border rounded-xl overflow-hidden transition-all duration-200 flex flex-col ${
                isActive
                  ? 'border-efdr-blue-700 ring-1 ring-efdr-blue-700'
                  : 'border-slate-200 hover:border-slate-300 hover:-translate-y-0.5 hover:shadow-md'
              }`}
            >
              <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                <img
                  src={CATEGORY_IMAGES[cat.id]}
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
                  <h2 className="font-display text-base font-bold text-efdr-navy mt-0.5">
                    {cat.label}
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1">
                    {cat.description}
                  </p>
                </div>
                <p className="text-xs font-medium text-efdr-blue-700 tabular-nums pt-2 border-t border-slate-100">
                  {count > 0
                    ? `${count} article${count > 1 ? 's' : ''} au catalogue`
                    : 'Disponible sur demande de devis'}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Filter & search toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('tous');
                setSelectedSubcategory('toutes');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                selectedCategory === 'tous'
                  ? 'bg-efdr-navy text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Tout voir
            </button>
            {PRODUCT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setSelectedSubcategory('toutes');
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-efdr-navy text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat.shortLabel}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un produit, marque..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:border-efdr-blue-700 focus:outline-none"
            />
          </div>
        </div>

        {activeCategoryMeta && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 border-t border-slate-100 text-xs">
            <button
              type="button"
              onClick={() => setSelectedSubcategory('toutes')}
              className={`font-medium transition-colors ${
                selectedSubcategory === 'toutes'
                  ? 'text-efdr-blue-700 underline underline-offset-4'
                  : 'text-slate-600 hover:text-efdr-navy'
              }`}
            >
              Toutes sous-catégories
            </button>
            {activeCategoryMeta.subcategories.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setSelectedSubcategory(sub)}
                className={`font-medium transition-colors ${
                  selectedSubcategory === sub
                    ? 'text-efdr-blue-700 underline underline-offset-4'
                    : 'text-slate-600 hover:text-efdr-navy'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Product Grid or Honest Empty State */}
      {visibleProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 space-y-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-efdr-blue-700">
              <Package className="w-4 h-4" />
              <span>Catalogue en cours d’alimentation par la direction</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-efdr-navy">
              {searchQuery
                ? 'Aucun article ne correspond à votre recherche.'
                : activeCategoryMeta
                ? `Demandez un devis pour : ${activeCategoryMeta.label}`
                : 'Besoin d’un ordinateur, d’une imprimante ou d’accessoires ?'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Aucun tarif, marque ni stock fictif n’est affiché. Les références officielles et prix en FCFA sont ajoutés directement depuis l’espace d’administration. En attendant, indiquez-nous le matériel recherché pour recevoir une proposition adaptée.
            </p>
          </div>

          {activeCategoryMeta && (
            <div className="border-t border-slate-100 pt-5">
              <p className="text-xs font-semibold text-slate-700 mb-3">
                Équipements couverts dans cette catégorie :
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-sm text-slate-700">
                {activeCategoryMeta.subcategories.map((sub) => (
                  <div key={sub} className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-efdr-green-600 shrink-0" />
                    <span>{sub}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  'order',
                  'Boutique informatique',
                  activeCategoryMeta
                    ? `Demande matériel — ${activeCategoryMeta.label}`
                    : 'Demande de devis matériel informatique'
                )
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-efdr-green-600 text-white text-sm font-semibold hover:bg-efdr-green-700 transition-colors"
            >
              Demander un devis matériel
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href={getWhatsAppUrl(
                `Bonjour E-FDR SERVICE, je souhaite obtenir la disponibilité et le prix d’un matériel informatique${
                  activeCategoryMeta ? ` (${activeCategoryMeta.label})` : ''
                }.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-efdr-navy hover:bg-slate-50"
            >
              <MessageCircle className="w-4 h-4 text-efdr-green-600" />
              Vérifier via WhatsApp
            </a>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleProducts.map((product) => {
            const catLabel =
              PRODUCT_CATEGORIES.find((c) => c.id === product.category)?.shortLabel || 'Matériel';
            const imgSrc = product.imageUrl || CATEGORY_IMAGES[product.category];
            return (
              <article
                key={product.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
              >
                <button
                  type="button"
                  onClick={() => {
                    setDetailProduct(product);
                    setDetailQty(1);
                  }}
                  className="aspect-[4/3] w-full bg-slate-100 overflow-hidden block text-left"
                >
                  <img
                    src={imgSrc}
                    alt={product.name}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </button>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="uppercase tracking-wide font-semibold text-slate-500">
                        {product.brand ? `${product.brand} · ${catLabel}` : catLabel}
                      </span>
                      <span className={`font-medium ${STOCK_TEXT_COLORS[product.stockStatus]}`}>
                        {STOCK_STATUS_LABELS[product.stockStatus]}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDetailProduct(product);
                        setDetailQty(1);
                      }}
                      className="text-left"
                    >
                      <h3 className="font-display text-base font-bold text-efdr-navy hover:text-efdr-blue-700 transition-colors">
                        {product.name}
                      </h3>
                    </button>
                    {product.description && (
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {product.description}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-base font-bold text-efdr-navy tabular-nums">
                        {typeof product.priceFcfa === 'number'
                          ? formatFCFA(product.priceFcfa)
                          : 'Prix sur devis'}
                      </span>
                      {typeof product.stockQty === 'number' && (
                        <span className="text-xs text-slate-500 tabular-nums">
                          Qté : {product.stockQty}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddToCart(product, 1)}
                        className="px-3 py-2 rounded-lg border border-efdr-navy text-efdr-navy text-xs font-semibold hover:bg-slate-50 transition-colors"
                      >
                        Ajouter au devis
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOrderSingle(product)}
                        className="px-3 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700 transition-colors"
                      >
                        Commander
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Product Detail Modal */}
      {detailProduct && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] overflow-y-auto grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-6 bg-slate-100 aspect-[4/3] md:aspect-auto">
              <img
                src={detailProduct.imageUrl || CATEGORY_IMAGES[detailProduct.category]}
                alt={detailProduct.name}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {PRODUCT_CATEGORIES.find((c) => c.id === detailProduct.category)?.label}
                      {detailProduct.subcategory ? ` · ${detailProduct.subcategory}` : ''}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-efdr-navy mt-1">
                      {detailProduct.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailProduct(null)}
                    aria-label="Fermer"
                    className="text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex items-baseline justify-between gap-3 py-3 border-y border-slate-100">
                  <p className="font-mono text-2xl font-bold text-efdr-navy tabular-nums">
                    {typeof detailProduct.priceFcfa === 'number'
                      ? formatFCFA(detailProduct.priceFcfa)
                      : 'Prix sur devis'}
                  </p>
                  <span className={`text-xs font-semibold ${STOCK_TEXT_COLORS[detailProduct.stockStatus]}`}>
                    {STOCK_STATUS_LABELS[detailProduct.stockStatus]}
                  </span>
                </div>

                {detailProduct.brand && (
                  <p className="text-sm text-slate-700">
                    <span className="font-semibold text-slate-900">Marque :</span> {detailProduct.brand}
                  </p>
                )}
                {detailProduct.description && (
                  <p className="text-sm text-slate-600 leading-relaxed">{detailProduct.description}</p>
                )}
                {detailProduct.specs && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                    <p className="text-xs font-semibold text-slate-800">Caractéristiques techniques</p>
                    <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                      {detailProduct.specs}
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-semibold text-slate-700">Quantité souhaitée</span>
                  <div className="inline-flex items-center border border-slate-300 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                      className="p-2 text-slate-600 hover:text-efdr-navy"
                      aria-label="Diminuer la quantité"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="px-4 font-mono text-sm font-semibold tabular-nums">{detailQty}</span>
                    <button
                      type="button"
                      onClick={() => setDetailQty((q) => Math.min(1000, q + 1))}
                      className="p-2 text-slate-600 hover:text-efdr-navy"
                      aria-label="Augmenter la quantité"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      handleAddToCart(detailProduct, detailQty);
                      setDetailProduct(null);
                      setCartOpen(true);
                    }}
                    className="px-4 py-2.5 rounded-lg border border-efdr-navy text-efdr-navy text-xs font-semibold hover:bg-slate-50"
                  >
                    Ajouter à la sélection
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      addProduct(detailProduct, detailQty);
                      setDetailProduct(null);
                      onNavigate('order', 'Boutique informatique', `Commande — ${detailProduct.name}`);
                    }}
                    className="px-4 py-2.5 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700"
                  >
                    Demander un devis
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Aucun paiement en ligne. E-FDR SERVICE confirme la disponibilité et le prix final avant validation.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Slide-over Quote Cart Drawer */}
      {cartOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end">
          <div className="bg-white w-full max-w-md h-full flex flex-col border-l border-slate-200 shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-efdr-navy">Ma sélection devis / commande</h2>
                <p className="text-xs text-slate-500 tabular-nums">{totalCount} article(s)</p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Fermer"
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {cartItems.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="text-sm text-slate-600">Votre sélection est vide pour le moment.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      onNavigate('order', 'Boutique informatique', 'Demande de devis matériel sur mesure');
                    }}
                    className="px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold"
                  >
                    Demander un devis libre
                  </button>
                </div>
              ) : (
                cartItems.map((item) => (
                  <div
                    key={item.productId}
                    className="border border-slate-200 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-efdr-navy">{item.name}</p>
                        {item.brand && <p className="text-xs text-slate-500">{item.brand}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        className="text-slate-400 hover:text-rose-600"
                        aria-label="Retirer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-3">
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
                      <span className="font-mono text-xs font-bold text-efdr-navy tabular-nums">
                        {typeof item.priceFcfa === 'number'
                          ? formatFCFA(item.priceFcfa * item.quantity)
                          : 'Sur devis'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cartItems.length > 0 && (
              <div className="p-6 border-t border-slate-200 bg-slate-50 space-y-4">
                <div className="space-y-1 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Total indicatif chiffré</span>
                    <span className="font-mono font-bold text-efdr-navy tabular-nums">
                      {cartKnownTotal > 0 ? formatFCFA(cartKnownTotal) : 'À confirmer'}
                    </span>
                  </div>
                  {hasUnpricedItems && (
                    <p className="text-[11px] text-amber-800">
                      Certains articles sont « Prix sur devis » et seront chiffrés par E-FDR SERVICE.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCartOpen(false);
                    onNavigate('order', 'Boutique informatique', `Devis boutique (${totalCount} article(s))`);
                  }}
                  className="w-full py-3 rounded-lg bg-efdr-green-600 text-white text-sm font-semibold hover:bg-efdr-green-700 transition-colors"
                >
                  Finaliser ma demande de devis
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
