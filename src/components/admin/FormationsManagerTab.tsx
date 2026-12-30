import React, { useState } from 'react';
import { Plus, Edit3, Trash2, GraduationCap, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { apiDelete, apiPatch, apiPost } from '../../lib/apiClient';
import { calculateInstallments, formatFCFA } from '../../lib/constants';
import type { FormationItem } from '../../types';

interface FormationsManagerTabProps {
  formations: FormationItem[];
  onRefresh: () => Promise<void>;
}

export function FormationsManagerTab({ formations, onRefresh }: FormationsManagerTabProps) {
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FormationItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [moduleNumber, setModuleNumber] = useState(1);
  const [title, setTitle] = useState('');
  const [level, setLevel] = useState('Tous niveaux');
  const [duration, setDuration] = useState('À confirmer');
  const [objectives, setObjectives] = useState('');
  const [prerequisites, setPrerequisites] = useState('');
  const [priceFcfaInput, setPriceFcfaInput] = useState('');
  const [installmentsCount, setInstallmentsCount] = useState(3);
  const [syllabusText, setSyllabusText] = useState('');
  const [syllabusIndicative, setSyllabusIndicative] = useState(true);
  const [registrationTerms, setRegistrationTerms] = useState('');
  const [nextSessionDate, setNextSessionDate] = useState('À confirmer');
  const [capacity, setCapacity] = useState(15);
  const [active, setActive] = useState(true);

  const openCreate = () => {
    setEditing(null);
    setModuleNumber(formations.length + 1);
    setTitle('');
    setLevel('Tous niveaux');
    setDuration('À confirmer');
    setObjectives('');
    setPrerequisites('');
    setPriceFcfaInput('');
    setInstallmentsCount(3);
    setSyllabusText('');
    setSyllabusIndicative(true);
    setRegistrationTerms('Inscription ouverte au centre ou par pré-inscription en ligne.');
    setNextSessionDate('À confirmer');
    setCapacity(15);
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (f: FormationItem) => {
    setEditing(f);
    setModuleNumber(f.moduleNumber || 1);
    setTitle(f.title);
    setLevel(f.level || 'Tous niveaux');
    setDuration(f.duration || 'À confirmer');
    setObjectives(f.objectives || '');
    setPrerequisites(f.prerequisites || '');
    setPriceFcfaInput(typeof f.priceFcfa === 'number' ? String(f.priceFcfa) : '');
    setInstallmentsCount(f.installmentsCount || 3);
    setSyllabusText((f.syllabus || []).join('\n'));
    setSyllabusIndicative(f.syllabusIndicative !== false);
    setRegistrationTerms(f.registrationTerms || '');
    setNextSessionDate(f.nextSessionDate || 'À confirmer');
    setCapacity(f.capacity || 15);
    setActive(f.active);
    setModalOpen(true);
  };

  const previewAmount = priceFcfaInput.trim() === '' ? null : Number(priceFcfaInput);
  const previewTranches =
    previewAmount !== null && Number.isFinite(previewAmount) && previewAmount > 0
      ? calculateInstallments(previewAmount, installmentsCount)
      : [];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      showToast('Veuillez saisir l’intitulé du module.', 'error');
      return;
    }
    const parsedPrice = priceFcfaInput.trim() === '' ? null : Number(priceFcfaInput);
    if (parsedPrice !== null && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      showToast('Tarif FCFA invalide.', 'error');
      return;
    }

    const syllabusLines = syllabusText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      const payload = {
        moduleNumber: Math.max(1, Math.floor(Number(moduleNumber) || 1)),
        title: title.trim(),
        level: level.trim() || 'Tous niveaux',
        duration: duration.trim() || 'À confirmer',
        objectives: objectives.trim(),
        prerequisites: prerequisites.trim(),
        priceFcfa: parsedPrice !== null ? Math.round(parsedPrice) : null,
        installmentsCount: Math.max(1, Math.min(12, Math.floor(Number(installmentsCount) || 3))),
        syllabus: syllabusLines,
        syllabusIndicative,
        registrationTerms: registrationTerms.trim(),
        nextSessionDate: nextSessionDate.trim() || 'À confirmer',
        capacity: Math.max(1, Math.floor(Number(capacity) || 15)),
        isIndicative: parsedPrice === null,
        active,
      };
      if (editing) {
        await apiPatch(`/api/admin/formations/${editing.id}`, payload);
        showToast('Formation mise à jour.');
      } else {
        await apiPost('/api/admin/formations', payload);
        showToast('Formation créée.');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (f: FormationItem) => {
    try {
      await apiPatch(`/api/admin/formations/${f.id}`, { active: !f.active });
      showToast(f.active ? 'Formation désactivée.' : 'Formation publiée.');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Modification impossible.', 'error');
    }
  };

  const handleDelete = async (f: FormationItem) => {
    try {
      await apiDelete(`/api/admin/formations/${f.id}`);
      showToast('Formation supprimée.');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-600">
          Gérez les modules officiels, leurs tarifs en FCFA et le découpage automatique en tranches.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-efdr-green-600 text-white text-xs font-semibold hover:bg-efdr-green-700"
        >
          <Plus className="w-4 h-4" />
          Nouveau module
        </button>
      </div>

      {formations.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm text-slate-600">Aucun module de formation enregistré.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {formations.map((f) => {
            const count = f.installmentsCount || 3;
            const tranches =
              typeof f.priceFcfa === 'number' && f.priceFcfa > 0
                ? calculateInstallments(f.priceFcfa, count)
                : [];
            return (
              <div
                key={f.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-efdr-blue-700">
                      Module {f.moduleNumber || '—'} · {f.level}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(f)}
                      className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        f.active
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {f.active ? 'Publié' : 'Masqué'}
                    </button>
                  </div>
                  <h3 className="font-display text-base font-bold text-efdr-navy leading-snug">
                    {f.title}
                  </h3>
                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    <p className="font-mono text-lg font-bold text-efdr-navy tabular-nums">
                      {typeof f.priceFcfa === 'number' ? formatFCFA(f.priceFcfa) : f.priceLabel}
                    </p>
                    {tranches.length > 1 && (
                      <p className="text-xs text-slate-600 tabular-nums">
                        {count} tranches : {tranches.map((t) => formatFCFA(t)).join(' / ')}
                      </p>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Durée : {f.duration} · Session : {f.nextSessionDate || 'À confirmer'}
                  </p>
                  {f.syllabus && f.syllabus.length > 0 && (
                    <p className="text-xs text-slate-600">
                      {f.syllabus.length} points de programme
                      {f.syllabusIndicative !== false ? ' (indicatif)' : ' (validé)'}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openEdit(f)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Modifier
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(f)}
                    title="Supprimer le module"
                    className="p-1.5 rounded text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
                  {editing ? 'Modifier le module de formation' : 'Nouveau module de formation'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Les tranches sont calculées automatiquement avec ajustement exact du total.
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

            <div className="grid grid-cols-1 sm:grid-cols-6 gap-4">
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1">N°</label>
                <input
                  type="number"
                  min={1}
                  value={moduleNumber}
                  onChange={(e) => setModuleNumber(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Intitulé officiel *
                </label>
                <input
                  required
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tarif total (FCFA)
                </label>
                <input
                  type="number"
                  min={0}
                  value={priceFcfaInput}
                  onChange={(e) => setPriceFcfaInput(e.target.value)}
                  placeholder="Vide = Sur devis"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre de tranches
                </label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={installmentsCount}
                  onChange={(e) => setInstallmentsCount(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Capacité (places)
                </label>
                <input
                  type="number"
                  min={1}
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>

              {previewTranches.length > 0 && (
                <div className="sm:col-span-6 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-xs text-slate-700 space-y-1">
                  <p className="font-semibold text-efdr-navy">Aperçu automatique de l’échéancier :</p>
                  <p className="font-mono tabular-nums">
                    {previewTranches.map((t, i) => `Tranche ${i + 1} : ${formatFCFA(t)}`).join(' · ')}
                  </p>
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Niveau</label>
                <input
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Durée</label>
                <input
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prochaine session
                </label>
                <input
                  value={nextSessionDate}
                  onChange={(e) => setNextSessionDate(e.target.value)}
                  placeholder="À confirmer"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Objectifs pédagogiques
                </label>
                <textarea
                  rows={2}
                  value={objectives}
                  onChange={(e) => setObjectives(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Prérequis</label>
                <input
                  value={prerequisites}
                  onChange={(e) => setPrerequisites(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Programme détaillé (un point par ligne)
                </label>
                <textarea
                  rows={5}
                  value={syllabusText}
                  onChange={(e) => setSyllabusText(e.target.value)}
                  placeholder="Saisir chaque thème sur une ligne séparée..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Modalités d’inscription & paiement
                </label>
                <textarea
                  rows={2}
                  value={registrationTerms}
                  onChange={(e) => setRegistrationTerms(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-6 flex flex-wrap gap-6">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syllabusIndicative}
                    onChange={(e) => setSyllabusIndicative(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Programme à titre de proposition indicative (à valider par la direction)
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Module publié sur la page Formations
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
                {saving ? 'Enregistrement...' : editing ? 'Mettre à jour' : 'Créer le module'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
