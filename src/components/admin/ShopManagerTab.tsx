import React, { useMemo, useState } from 'react';
import {
  Plus,
  Edit3,
  Archive,
  RotateCcw,
  Trash2,
  ImagePlus,
  X,
  Search,
  Package,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { apiDelete, apiPatch, apiPost } from '../../lib/apiClient';
import {
  ALLOWED_IMAGE_TYPES,
  formatFCFA,
  MAX_PRODUCT_IMAGE_BYTES,
  PRODUCT_CATEGORIES,
  STOCK_STATUS_LABELS,
} from '../../lib/constants';
import type { ProductCategory, ProductItem, StockStatus } from '../../types';

interface ShopManagerTabProps {
  products: ProductItem[];
  onRefresh: () => Promise<void>;
}

const DEFAULT_CATEGORY: ProductCategory = 'ordinateurs';

const STOCK_STATUS_STYLES: Record<StockStatus, string> = {
  disponible: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  stock_limite: 'text-amber-800 bg-amber-50 border-amber-200',
  sur_commande: 'text-blue-800 bg-blue-50 border-blue-200',
  indisponible: 'text-rose-800 bg-rose-50 border-rose-200',
};

export function ShopManagerTab({ products, onRefresh }: ShopManagerTabProps) {
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'tous' | ProductCategory>('tous');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>(DEFAULT_CATEGORY);
  const [subcategory, setSubcategory] = useState('');
  const [brand, setBrand] = useState('');
  const [description, setDescription] = useState('');
  const [specs, setSpecs] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [stockQtyInput, setStockQtyInput] = useState('');
  const [stockStatus, setStockStatus] = useState<StockStatus>('disponible');
  const [imageUrl, setImageUrl] = useState('');
  const [active, setActive] = useState(true);

  const activeCategoryMeta = useMemo(
    () => PRODUCT_CATEGORIES.find((c) => c.id === category) || PRODUCT_CATEGORIES[0],
    [category]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!showArchived && p.archived) return false;
      if (showArchived && !p.archived) return false;
      if (catFilter !== 'tous' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.subcategory || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, catFilter, showArchived]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategory(DEFAULT_CATEGORY);
    setSubcategory(PRODUCT_CATEGORIES[0].subcategories[0] || '');
    setBrand('');
    setDescription('');
    setSpecs('');
    setPriceInput('');
    setStockQtyInput('');
    setStockStatus('disponible');
    setImageUrl('');
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (p: ProductItem) => {
    setEditing(p);
    setName(p.name);
    setCategory(p.category);
    setSubcategory(p.subcategory || '');
    setBrand(p.brand || '');
    setDescription(p.description || '');
    setSpecs(p.specs || '');
    setPriceInput(typeof p.priceFcfa === 'number' ? String(p.priceFcfa) : '');
    setStockQtyInput(typeof p.stockQty === 'number' ? String(p.stockQty) : '');
    setStockStatus(p.stockStatus);
    setImageUrl(p.imageUrl || '');
    setActive(p.active);
    setModalOpen(true);
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      showToast('Format invalide. Utilisez PNG, JPG ou WEBP.', 'error');
      return;
    }
    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      showToast('Image trop lourde (max. 320 Ko).', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl.length > 450000) {
        showToast('Image encodée trop volumineuse.', 'error');
        return;
      }
      setImageUrl(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      showToast('Veuillez saisir le nom du produit.', 'error');
      return;
    }
    const trimmedImage = imageUrl.trim();
    if (
      trimmedImage &&
      !trimmedImage.startsWith('https://') &&
      !trimmedImage.startsWith('data:image/')
    ) {
      showToast('Utilisez une image téléversée (PNG/JPG/WEBP) ou une URL HTTPS.', 'error');
      return;
    }

    const parsedPrice = priceInput.trim() === '' ? null : Number(priceInput);
    if (parsedPrice !== null && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      showToast('Prix FCFA invalide.', 'error');
      return;
    }

    const parsedQty = stockQtyInput.trim() === '' ? null : Number(stockQtyInput);
    if (parsedQty !== null && (!Number.isFinite(parsedQty) || parsedQty < 0)) {
      showToast('Quantité en stock invalide.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        category,
        subcategory: subcategory.trim(),
        brand: brand.trim(),
        description: description.trim(),
        specs: specs.trim(),
        priceFcfa: parsedPrice !== null ? Math.round(parsedPrice) : null,
        stockQty: parsedQty !== null ? Math.floor(parsedQty) : null,
        stockStatus,
        imageUrl: trimmedImage,
        active,
      };
      if (editing) {
        await apiPatch(`/api/admin/products/${editing.id}`, payload);
        showToast('Produit mis à jour.');
      } else {
        await apiPost('/api/admin/products', payload);
        showToast('Produit ajouté à la boutique.');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStock = async (p: ProductItem) => {
    const next: StockStatus = p.stockStatus === 'indisponible' ? 'disponible' : 'indisponible';
    try {
      await apiPatch(`/api/admin/products/${p.id}`, { stockStatus: next });
      showToast(next === 'disponible' ? 'Marqué en stock.' : 'Marqué indisponible.');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Modification impossible.', 'error');
    }
  };

  const handleToggleActive = async (p: ProductItem) => {
    try {
      await apiPatch(`/api/admin/products/${p.id}`, { active: !p.active });
      showToast(p.active ? 'Produit masqué de la boutique.' : 'Produit publié dans la boutique.');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Modification impossible.', 'error');
    }
  };

  const handleArchive = async (p: ProductItem) => {
    try {
      await apiDelete(`/api/admin/products/${p.id}`);
      showToast('Produit archivé.');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Archivage impossible.', 'error');
    }
  };

  const handleRestore = async (p: ProductItem) => {
    try {
      await apiPatch(`/api/admin/products/${p.id}`, { archived: false, active: true });
      showToast('Produit restauré.');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Restauration impossible.', 'error');
    }
  };

  const handlePermanentDelete = async (p: ProductItem) => {
    try {
      await apiDelete(`/api/admin/products/${p.id}?permanent=true`);
      showToast('Produit supprimé définitivement.');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
    }
  };

  const getCategoryLabel = (catId: ProductCategory) =>
    PRODUCT_CATEGORIES.find((c) => c.id === catId)?.shortLabel || catId;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un article, marque..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'tous' | ProductCategory)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="tous">Toutes catégories (A–D)</option>
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.letter}. {c.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`px-3 py-2 rounded-lg border text-xs font-semibold ${
              showArchived
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {showArchived ? 'Voir les actifs' : 'Voir les archivés'}
          </button>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Ajouter un produit
        </button>
      </div>

      {/* Product list */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Package className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-700">
              {showArchived
                ? 'Aucun produit archivé.'
                : 'Aucun produit enregistré dans cette vue.'}
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              La boutique publique n’affiche aucun faux prix ni article inventé. Ajoutez vos
              véritables équipements informatiques avec leurs prix (ou laissez vide pour « Prix sur
              devis »).
            </p>
            {!showArchived && (
              <button
                type="button"
                onClick={openCreate}
                className="px-4 py-2 rounded-lg bg-efdr-navy text-white text-xs font-semibold"
              >
                Ajouter un premier produit
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Article</th>
                  <th className="py-3 px-4">Catégorie</th>
                  <th className="py-3 px-4 text-right">Prix</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4">Visibilité</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                            <Package className="w-5 h-5 text-slate-400" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-efdr-navy truncate max-w-[220px]">
                            {p.name}
                          </p>
                          <p className="text-xs text-slate-500 truncate max-w-[220px]">
                            {[p.brand, p.subcategory].filter(Boolean).join(' · ') || 'Sans précision'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {getCategoryLabel(p.category)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                      {typeof p.priceFcfa === 'number' ? formatFCFA(p.priceFcfa) : 'Sur devis'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleToggleStock(p)}
                        title="Cliquer pour basculer disponible / indisponible"
                        className={`px-2 py-0.5 rounded border text-xs font-medium ${STOCK_STATUS_STYLES[p.stockStatus]}`}
                      >
                        {STOCK_STATUS_LABELS[p.stockStatus]}
                        {typeof p.stockQty === 'number' ? ` (${p.stockQty})` : ''}
                      </button>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {p.archived ? (
                        <span className="text-xs text-slate-500">Archivé</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleActive(p)}
                          className={`px-2 py-0.5 rounded text-xs font-semibold ${
                            p.active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {p.active ? 'Publié' : 'Masqué'}
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {!p.archived ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              title="Modifier"
                              className="p-1.5 rounded hover:bg-slate-100 text-slate-700"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleArchive(p)}
                              title="Archiver"
                              className="p-1.5 rounded hover:bg-amber-50 text-amber-700"
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRestore(p)}
                              title="Restaurer"
                              className="p-1.5 rounded hover:bg-emerald-50 text-efdr-green-700"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePermanentDelete(p)}
                              title="Supprimer définitivement"
                              className="p-1.5 rounded hover:bg-rose-50 text-rose-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-start justify-center p-4 overflow-y-auto"
        >
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full my-8 p-6 space-y-5"
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-efdr-navy">
                  {editing ? 'Modifier le produit' : 'Nouveau produit boutique'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Laissez le prix vide pour afficher « Prix sur devis » côté client.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nom du produit *
                </label>
                <input
                  required
                  maxLength={160}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex. Nom et modèle exact"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catégorie *
                </label>
                <select
                  value={category}
                  onChange={(e) => {
                    const nextCat = e.target.value as ProductCategory;
                    setCategory(nextCat);
                    const meta = PRODUCT_CATEGORIES.find((c) => c.id === nextCat);
                    setSubcategory(meta?.subcategories[0] || '');
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.letter}. {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sous-catégorie
                </label>
                <select
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Non précisée</option>
                  {activeCategoryMeta.subcategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Marque (optionnel)
                </label>
                <input
                  maxLength={100}
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Ex. marque constructeur"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Statut de disponibilité *
                </label>
                <select
                  value={stockStatus}
                  onChange={(e) => setStockStatus(e.target.value as StockStatus)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {(Object.keys(STOCK_STATUS_LABELS) as StockStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {STOCK_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prix (FCFA, optionnel)
                </label>
                <input
                  type="number"
                  min={0}
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder="Vide = Prix sur devis"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Quantité en stock (optionnel)
                </label>
                <input
                  type="number"
                  min={0}
                  value={stockQtyInput}
                  onChange={(e) => setStockQtyInput(e.target.value)}
                  placeholder="Non suivi si vide"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description commerciale
                </label>
                <textarea
                  rows={2}
                  maxLength={1500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Usage recommandé, points forts..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Caractéristiques techniques (une par ligne)
                </label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={specs}
                  onChange={(e) => setSpecs(e.target.value)}
                  placeholder="Processeur, mémoire, stockage, format..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2 space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Photo produit (PNG/JPG/WEBP ≤ 320 Ko ou URL HTTPS)
                </label>
                <div className="flex flex-col sm:flex-row gap-3 items-start">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt="Aperçu produit"
                      referrerPolicy="no-referrer"
                      className="w-20 h-20 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                      <ImagePlus className="w-6 h-6 text-slate-400" />
                    </div>
                  )}
                  <div className="flex-1 w-full space-y-2">
                    <input
                      type="text"
                      value={imageUrl.startsWith('data:') ? '' : imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://... (ou importer un fichier ci-dessous)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5" />
                        Importer une image
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp"
                          onChange={handleImageFile}
                          className="hidden"
                        />
                      </label>
                      {imageUrl && (
                        <button
                          type="button"
                          onClick={() => setImageUrl('')}
                          className="text-xs text-rose-600 hover:underline"
                        >
                          Retirer la photo
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Publier immédiatement dans la boutique informatique
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700 disabled:opacity-60"
              >
                {saving ? 'Enregistrement...' : editing ? 'Mettre à jour' : 'Ajouter le produit'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
