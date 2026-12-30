import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Phone,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { OFFICIAL_CENTER } from '../../lib/constants';
import type { AuthUser, PageRoute } from '../../types';

interface LoginPageProps {
  onNavigate: (route: PageRoute) => void;
  intendedRoute?: 'admin' | 'accounting';
  onSuccess?: (user: AuthUser) => void;
}

export function LoginPage({ onNavigate, intendedRoute, onSuccess }: LoginPageProps) {
  const {
    needsSetup,
    hasRecoveryCode,
    serverUnavailable,
    authError,
    login,
    setupInitialAccounts,
    resetPassword,
    clearAuthError,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'reset'>('login');

  // Login form state
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Reset form state
  const [resetPhone, setResetPhone] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // First-run setup state (only displayed when needsSetup === true)
  const [adminPhone, setAdminPhone] = useState('');
  const [adminName, setAdminName] = useState('Administrateur E-FDR');
  const [adminPassword, setAdminPassword] = useState('');
  const [accountantPhone, setAccountantPhone] = useState('');
  const [accountantName, setAccountantName] = useState('Comptable E-FDR');
  const [accountantPassword, setAccountantPassword] = useState('');
  const [setupRecoveryCode, setSetupRecoveryCode] = useState('');
  const [showSetupPasswords, setShowSetupPasswords] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    clearAuthError();

    if (!phone.trim() || !password) {
      setLocalError('Veuillez saisir votre numéro de téléphone et votre mot de passe.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedUser = await login(phone.trim(), password);
      if (loggedUser) {
        if (onSuccess) {
          onSuccess(loggedUser);
        } else if (intendedRoute === 'accounting' && loggedUser.canAccessAccounting) {
          onNavigate('accounting');
        } else if (intendedRoute === 'admin' && loggedUser.role === 'admin') {
          onNavigate('admin');
        } else if (loggedUser.role === 'comptable' && loggedUser.canAccessAccounting) {
          onNavigate('accounting');
        } else {
          onNavigate('admin');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    clearAuthError();

    if (
      !adminPhone.trim() ||
      !adminPassword ||
      !accountantPhone.trim() ||
      !accountantPassword ||
      !setupRecoveryCode.trim()
    ) {
      setLocalError('Veuillez remplir tous les champs obligatoires de configuration.');
      return;
    }
    if (adminPassword.length < 8 || accountantPassword.length < 8) {
      setLocalError('Chaque mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (setupRecoveryCode.trim().length < 8) {
      setLocalError('Le code de récupération doit contenir au moins 8 caractères.');
      return;
    }

    setSubmitting(true);
    try {
      const ok = await setupInitialAccounts({
        adminPhone: adminPhone.trim(),
        adminName: adminName.trim() || 'Administrateur E-FDR',
        adminPassword,
        accountantPhone: accountantPhone.trim(),
        accountantName: accountantName.trim() || 'Comptable E-FDR',
        accountantPassword,
        recoveryCode: setupRecoveryCode.trim(),
      });
      if (ok) {
        setPhone('');
        setPassword('');
        setAdminPassword('');
        setAccountantPassword('');
        setSetupRecoveryCode('');
        setInfoMessage(
          'Comptes initiaux configurés avec succès. Vous pouvez maintenant vous connecter avec votre numéro de téléphone.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    clearAuthError();

    if (!resetPhone.trim() || !recoveryCode.trim() || !newPassword) {
      setLocalError('Veuillez renseigner le numéro, le code de récupération et le nouveau mot de passe.');
      return;
    }
    if (newPassword.length < 8) {
      setLocalError('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setLocalError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(resetPhone.trim(), recoveryCode.trim(), newPassword);
      setPhone(resetPhone.trim());
      setPassword('');
      setRecoveryCode('');
      setNewPassword('');
      setConfirmNewPassword('');
      setMode('login');
      setInfoMessage(
        'Mot de passe réinitialisé avec succès. Connectez-vous avec votre nouveau mot de passe.'
      );
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : 'Impossible de réinitialiser le mot de passe. Vérifiez vos informations.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const displayedError = localError || authError;

  return (
    <div className="min-h-screen bg-gradient-to-br from-efdr-navy via-slate-900 to-slate-950 flex flex-col justify-between px-4 py-8">
      <div className="max-w-5xl w-full mx-auto">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour au site public
        </button>
      </div>

      <div className="w-full max-w-md mx-auto my-8">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
          {/* Header Brand Banner */}
          <div className="bg-gradient-to-r from-efdr-blue-700 via-efdr-navy to-efdr-green-700 px-6 py-7 text-center text-white">
            <div className="inline-flex items-center justify-center bg-white rounded-xl p-2 shadow-md mb-4">
              <img
                src={OFFICIAL_CENTER.logoWhite}
                alt="Logo officiel E-FDR SERVICE"
                className="h-14 w-14 object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <h1 className="font-display text-xl font-bold tracking-tight">
              Espace professionnel E-FDR SERVICE
            </h1>
            <p className="text-xs text-blue-100 mt-1.5">
              ETS FIEF DES ROIS · Accès réservé au personnel habilité
            </p>
          </div>

          <div className="p-6 sm:p-7 space-y-5">
            {serverUnavailable && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
                <span>
                  Le serveur de connexion n’est pas joignable sur cette adresse. Si vous avez ouvert
                  une copie statique (ex. GitHub Pages), utilisez le lien officiel hébergé avec le
                  serveur actif.
                </span>
              </div>
            )}

            {displayedError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                <span>{displayedError}</span>
              </div>
            )}

            {infoMessage && (
              <div
                role="status"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900"
              >
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
                <span>{infoMessage}</span>
              </div>
            )}

            {/* FIRST-RUN SETUP MODE */}
            {needsSetup ? (
              <form onSubmit={handleSetupSubmit} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 leading-relaxed">
                  <p className="font-semibold mb-1 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-efdr-blue-700" />
                    Configuration initiale unique
                  </p>
                  <p>
                    Aucun identifiant n’est encore défini. Enregistrez les comptes{' '}
                    <strong>Administrateur</strong> et <strong>Comptable</strong> ainsi qu’un code
                    de récupération propriétaire. Les mots de passe seront hachés côté serveur et
                    ne seront jamais stockés en clair.
                  </p>
                </div>

                <div className="space-y-3 pt-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Compte Administrateur
                  </p>
                  <div className="grid grid-cols-1 gap-2.5">
                    <input
                      type="text"
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="Nom affiché"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-efdr-blue-600 focus:border-efdr-blue-600 outline-none"
                    />
                    <input
                      type="tel"
                      value={adminPhone}
                      onChange={(e) => setAdminPhone(e.target.value)}
                      placeholder="Numéro de téléphone administrateur"
                      autoComplete="tel"
                      required
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-efdr-blue-600 focus:border-efdr-blue-600 outline-none"
                    />
                    <input
                      type={showSetupPasswords ? 'text' : 'password'}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Mot de passe (min. 8 caractères)"
                      autoComplete="new-password"
                      required
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-efdr-blue-600 focus:border-efdr-blue-600 outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Compte Comptable (accès exclusif)
                  </p>
                  <div className="grid grid-cols-1 gap-2.5">
                    <input
                      type="text"
                      value={accountantName}
                      onChange={(e) => setAccountantName(e.target.value)}
                      placeholder="Nom affiché"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-efdr-green-600 focus:border-efdr-green-600 outline-none"
                    />
                    <input
                      type="tel"
                      value={accountantPhone}
                      onChange={(e) => setAccountantPhone(e.target.value)}
                      placeholder="Numéro de téléphone comptable"
                      autoComplete="tel"
                      required
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-efdr-green-600 focus:border-efdr-green-600 outline-none"
                    />
                    <input
                      type={showSetupPasswords ? 'text' : 'password'}
                      value={accountantPassword}
                      onChange={(e) => setAccountantPassword(e.target.value)}
                      placeholder="Mot de passe (min. 8 caractères)"
                      autoComplete="new-password"
                      required
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-efdr-green-600 focus:border-efdr-green-600 outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Code de récupération propriétaire
                  </label>
                  <input
                    type={showSetupPasswords ? 'text' : 'password'}
                    value={setupRecoveryCode}
                    onChange={(e) => setSetupRecoveryCode(e.target.value)}
                    placeholder="Minimum 8 caractères (à conserver en lieu sûr)"
                    required
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-efdr-blue-600 focus:border-efdr-blue-600 outline-none"
                  />
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 pt-1 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showSetupPasswords}
                      onChange={(e) => setShowSetupPasswords(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Afficher les mots de passe saisis
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-efdr-blue-700 hover:bg-efdr-blue-800 disabled:opacity-60 text-white font-semibold text-sm transition-colors shadow-sm"
                >
                  {submitting ? 'Configuration en cours…' : 'Enregistrer les accès initiaux'}
                </button>
              </form>
            ) : mode === 'reset' ? (
              /* RESET PASSWORD MODE */
              <form onSubmit={handleResetSubmit} className="space-y-4">
                <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
                  <KeyRound className="w-4 h-4 text-efdr-blue-700" />
                  Réinitialiser un mot de passe
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Saisissez votre numéro de téléphone ainsi que le code de récupération
                  propriétaire défini lors de la configuration.
                </p>

                <div>
                  <label
                    htmlFor="reset-phone"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Numéro de téléphone
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reset-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      value={resetPhone}
                      onChange={(e) => setResetPhone(e.target.value)}
                      placeholder="Ex. 01 96 65 99 14"
                      autoComplete="tel"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-efdr-blue-600 focus:border-efdr-blue-600 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="recovery-code"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Code de récupération
                  </label>
                  <input
                    id="recovery-code"
                    name="recoveryCode"
                    type="password"
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    placeholder="Code confidentiel propriétaire"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-efdr-blue-600 focus:border-efdr-blue-600 outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-password"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Nouveau mot de passe
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="new-password"
                      name="newPassword"
                      type={showNewPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 8 caractères"
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-efdr-blue-600 focus:border-efdr-blue-600 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      aria-label={
                        showNewPassword
                          ? 'Masquer le mot de passe'
                          : 'Afficher le mot de passe'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showNewPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="confirm-new-password"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Confirmer le nouveau mot de passe
                  </label>
                  <input
                    id="confirm-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Ressaisissez le mot de passe"
                    autoComplete="new-password"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-efdr-blue-600 focus:border-efdr-blue-600 outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-efdr-blue-700 hover:bg-efdr-blue-800 disabled:opacity-60 text-white font-semibold text-sm transition-colors shadow-sm"
                >
                  {submitting ? 'Réinitialisation…' : 'Réinitialiser le mot de passe'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setLocalError(null);
                    clearAuthError();
                  }}
                  className="w-full text-center text-xs font-medium text-slate-600 hover:text-efdr-blue-700 transition-colors pt-1"
                >
                  Retour à la connexion
                </button>
              </form>
            ) : (
              /* STANDARD PHONE + PASSWORD LOGIN MODE */
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-phone"
                    className="block text-sm font-semibold text-slate-700 mb-1.5"
                  >
                    Numéro de téléphone
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Ex. 01 96 65 99 14"
                      autoComplete="tel"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-efdr-blue-600 focus:border-efdr-blue-600 outline-none transition-shadow"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Formats acceptés : 8 chiffres, avec 01, ou avec +229.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-semibold text-slate-700 mb-1.5"
                  >
                    Mot de passe
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Votre mot de passe personnel"
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-efdr-blue-600 focus:border-efdr-blue-600 outline-none transition-shadow"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? 'Masquer le mot de passe'
                          : 'Afficher le mot de passe'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-efdr-blue-700 hover:bg-efdr-blue-800 disabled:opacity-60 text-white font-semibold text-sm transition-colors shadow-sm"
                >
                  {submitting ? 'Vérification en cours…' : 'Se connecter'}
                </button>

                {hasRecoveryCode && (
                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setResetPhone(phone);
                        setLocalError(null);
                        setInfoMessage(null);
                        clearAuthError();
                      }}
                      className="text-xs font-medium text-efdr-blue-700 hover:underline"
                    >
                      Mot de passe oublié ?
                    </button>
                  </div>
                )}
              </form>
            )}

            <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-efdr-green-600 shrink-0" />
              <span>Session sécurisée · Expiration automatique après inactivité</span>
            </div>
          </div>
        </div>
      </div>

      <p className="text-center text-xs text-slate-400">
        © {new Date().getFullYear()} ETS FIEF DES ROIS (E-FDR SERVICE)
      </p>
    </div>
  );
}
