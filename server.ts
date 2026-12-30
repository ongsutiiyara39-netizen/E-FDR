import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  DEFAULT_ACCOUNTING_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  INITIAL_FAQS,
  INITIAL_FORMATIONS,
  INITIAL_NEWS,
  INITIAL_PROJECTS,
  INITIAL_SERVICES,
} from './server/defaults.ts';

type UserRole = 'admin' | 'comptable';

interface StoredUser {
  id: string;
  phoneNormalized: string;
  phoneDisplay: string;
  displayName: string;
  role: UserRole;
  canAccessAccounting: boolean;
  active: boolean;
  passwordSalt: string;
  passwordHash: string;
  source: 'env' | 'store';
  createdAt: string;
  updatedAt: string;
}

interface SessionRecord {
  token: string;
  userId: string;
  phoneNormalized: string;
  phoneDisplay: string;
  displayName: string;
  role: UserRole;
  canAccessAccounting: boolean;
  source: 'env' | 'store';
  createdAt: number;
  lastActivityAt: number;
}

interface RateLimitEntry {
  count: number;
  firstAttemptAt: number;
  blockedUntil: number;
}

interface DatabaseSchema {
  version: number;
  users: StoredUser[];
  recoveryCodeSalt: string | null;
  recoveryCodeHash: string | null;
  siteSettings: Record<string, unknown>;
  accountingSettings: Record<string, unknown>;
  products: Record<string, unknown>[];
  services: Record<string, unknown>[];
  formations: Record<string, unknown>[];
  projects: Record<string, unknown>[];
  news: Record<string, unknown>[];
  faqs: Record<string, unknown>[];
  testimonials: Record<string, unknown>[];
  contactMessages: Record<string, unknown>[];
  registrations: Record<string, unknown>[];
  orders: Record<string, unknown>[];
  clients: Record<string, unknown>[];
  quotes: Record<string, unknown>[];
  invoices: Record<string, unknown>[];
  invoiceHistory: Record<string, Record<string, unknown>[]>;
  invoicePayments: Record<string, unknown>[];
  cashEntries: Record<string, unknown>[];
  cashExits: Record<string, unknown>[];
  cashClosings: Record<string, unknown>[];
  auditLogs: Record<string, unknown>[];
  counters: Record<string, { year: number; seq: number }>;
}

interface AuthedRequest extends Request {
  session?: SessionRecord;
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'efdr-private-db.json');

const SESSION_IDLE_MS = 30 * 60 * 1000; // 30 minutes
const SESSION_MAX_MS = 8 * 60 * 60 * 1000; // 8 hours
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const LOGIN_MAX_FAILS = 5;
const RESET_WINDOW_MS = 30 * 60 * 1000;
const RESET_MAX_FAILS = 5;

const sessions = new Map<string, SessionRecord>();
const loginAttempts = new Map<string, RateLimitEntry>();
const resetAttempts = new Map<string, RateLimitEntry>();

function normalizePhone(input: string): string {
  // Remove spaces, dashes, dots, parentheses, '+', and invisible unicode characters
  let digits = String(input || '').replace(/\D+/g, '');
  // Strip optional Benin international prefixes (00229 / 229) for 8-digit or 10-digit numbers
  if (digits.startsWith('00229') && (digits.length === 13 || digits.length === 15)) {
    digits = digits.slice(5);
  } else if (digits.startsWith('229') && (digits.length === 11 || digits.length === 13)) {
    digits = digits.slice(3);
  }
  // Normalize Benin 10-digit format (leading '01' introduced in Nov 2024) to the 8-digit core
  // so '0167818672', '67818672', '+229 01 67 81 86 72', and '+229 67 81 86 72' all match.
  if (digits.startsWith('01') && digits.length === 10) {
    digits = digits.slice(2);
  }
  return digits;
}

function hashSecret(secret: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(secret, salt, 64).toString('hex');
  return { salt, hash };
}

function verifySecret(secret: string, salt: string, expectedHashHex: string): boolean {
  try {
    const derived = crypto.scryptSync(secret, salt, 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function createInitialDb(): DatabaseSchema {
  return {
    version: 3,
    users: [],
    recoveryCodeSalt: null,
    recoveryCodeHash: null,
    siteSettings: { ...DEFAULT_SITE_SETTINGS },
    accountingSettings: { ...DEFAULT_ACCOUNTING_SETTINGS },
    products: [],
    services: INITIAL_SERVICES.map((s) => ({ ...s })),
    formations: INITIAL_FORMATIONS.map((f) => ({ ...f })),
    projects: INITIAL_PROJECTS.map((p) => ({ ...p })),
    news: INITIAL_NEWS.map((n) => ({ ...n })),
    faqs: INITIAL_FAQS.map((f) => ({ ...f })),
    testimonials: [],
    contactMessages: [],
    registrations: [],
    orders: [],
    clients: [],
    quotes: [],
    invoices: [],
    invoiceHistory: {},
    invoicePayments: [],
    cashEntries: [],
    cashExits: [],
    cashClosings: [],
    auditLogs: [],
    counters: {},
  };
}

function loadDb(): DatabaseSchema {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    }
    if (!fs.existsSync(DB_FILE)) {
      const initial = createInitialDb();
      saveDb(initial);
      return initial;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const merged: DatabaseSchema = {
      ...createInitialDb(),
      ...parsed,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      products: Array.isArray(parsed.products) ? parsed.products : [],
      invoiceHistory:
        parsed.invoiceHistory && typeof parsed.invoiceHistory === 'object'
          ? parsed.invoiceHistory
          : {},
      counters:
        parsed.counters && typeof parsed.counters === 'object' ? parsed.counters : {},
    };
    // Safe non-destructive v3 migration: preserve all customer, order, client, quote,
    // invoice, payment, cash, and auth records while upgrading default catalog entries
    // to the 3 official formations (195k/200k/220k FCFA) and 4 service categories.
    if (Number(parsed.version || 0) < 3) {
      merged.formations = INITIAL_FORMATIONS.map((f) => ({ ...f }));
      merged.services = INITIAL_SERVICES.map((s) => ({ ...s }));
      merged.faqs = INITIAL_FAQS.map((f) => ({ ...f }));
      merged.version = 3;
      saveDb(merged);
    }
    return merged;
  } catch (err) {
    console.error('Database load error, initializing fresh store:', err);
    return createInitialDb();
  }
}

function sanitizeImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 450000 ? trimmed : '';
  }
  if (/^https:\/\/[^\s<>"]+$/.test(trimmed) && trimmed.length <= 500) {
    return trimmed;
  }
  return '';
}

function saveDb(data: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  const tmpFile = `${DB_FILE}.tmp.${process.pid}`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, DB_FILE);
}

const db = loadDb();

// Ephemeral env-configured accounts (always take precedence over stored hashes when set)
function getEnvAccounts(): StoredUser[] {
  const result: StoredUser[] = [];
  const adminPhone = (process.env.EFDR_ADMIN_PHONE || '').trim();
  const adminPassword = process.env.EFDR_ADMIN_PASSWORD || '';
  if (adminPhone && adminPassword) {
    const norm = normalizePhone(adminPhone);
    const { salt, hash } = hashSecret(adminPassword);
    result.push({
      id: 'env_admin',
      phoneNormalized: norm,
      phoneDisplay: adminPhone,
      displayName: 'Administrateur E-FDR',
      role: 'admin',
      canAccessAccounting: false, // Admin never gets accounting automatically
      active: true,
      passwordSalt: salt,
      passwordHash: hash,
      source: 'env',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  const accPhone = (process.env.EFDR_ACCOUNTANT_PHONE || '').trim();
  const accPassword = process.env.EFDR_ACCOUNTANT_PASSWORD || '';
  if (accPhone && accPassword) {
    const norm = normalizePhone(accPhone);
    const { salt, hash } = hashSecret(accPassword);
    result.push({
      id: 'env_accountant',
      phoneNormalized: norm,
      phoneDisplay: accPhone,
      displayName: 'Comptable E-FDR',
      role: 'comptable',
      canAccessAccounting: true,
      active: true,
      passwordSalt: salt,
      passwordHash: hash,
      source: 'env',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }
  return result;
}

const envAccounts = getEnvAccounts();
const envRecoveryCode = (process.env.EFDR_RECOVERY_CODE || '').trim();
const envRecoveryHash = envRecoveryCode ? hashSecret(envRecoveryCode) : null;

function allActiveUsers(): StoredUser[] {
  const envPhones = new Set(envAccounts.map((u) => normalizePhone(u.phoneNormalized || u.phoneDisplay)));
  const stored = db.users.filter((u) => !envPhones.has(normalizePhone(u.phoneNormalized || u.phoneDisplay)));
  return [...envAccounts, ...stored];
}

function hasAnyConfiguredAccounts(): boolean {
  return allActiveUsers().some((u) => u.active);
}

function appendAudit(action: string, entityType: string, summary: string, actorLabel: string, entityId?: string) {
  db.auditLogs.unshift({
    id: `aud_${crypto.randomUUID().slice(0, 12)}`,
    action: action.slice(0, 100),
    entityType: entityType.slice(0, 60),
    ...(entityId ? { entityId: entityId.slice(0, 128) } : {}),
    summary: summary.slice(0, 600),
    actorEmail: actorLabel.slice(0, 120),
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 1000) {
    db.auditLogs = db.auditLogs.slice(0, 1000);
  }
}

function nextSequentialNumber(kind: 'invoices' | 'quotes', prefix: string): string {
  const year = new Date().getFullYear();
  const key = `${kind}_${year}`;
  const current = db.counters[key] || { year, seq: 0 };
  const next = current.seq + 1;
  db.counters[key] = { year, seq: next };
  return `${prefix}-${year}-${String(next).padStart(4, '0')}`;
}

function generateOrderRef(): string {
  const year = new Date().getFullYear();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buf = crypto.randomBytes(6);
  let rand = '';
  for (let i = 0; i < 6; i++) rand += chars[buf[i] % chars.length];
  return `EFDR-${year}-${rand}`;
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(map: Map<string, RateLimitEntry>, key: string, windowMs: number): number {
  const now = Date.now();
  const entry = map.get(key);
  if (!entry) return 0;
  if (entry.blockedUntil > now) {
    return Math.ceil((entry.blockedUntil - now) / 1000);
  }
  if (now - entry.firstAttemptAt > windowMs) {
    map.delete(key);
  }
  return 0;
}

function recordFailedAttempt(
  map: Map<string, RateLimitEntry>,
  key: string,
  maxFails: number,
  windowMs: number
) {
  const now = Date.now();
  const current = map.get(key);
  if (!current || now - current.firstAttemptAt > windowMs) {
    map.set(key, { count: 1, firstAttemptAt: now, blockedUntil: 0 });
    return;
  }
  current.count += 1;
  if (current.count >= maxFails) {
    current.blockedUntil = now + windowMs;
  }
}

function revokeUserSessions(userId: string, exceptToken?: string) {
  for (const [tok, sess] of sessions.entries()) {
    if (sess.userId === userId && tok !== exceptToken) {
      sessions.delete(tok);
    }
  }
}

function publicUserView(s: SessionRecord | StoredUser) {
  return {
    id: 'userId' in s ? s.userId : s.id,
    phone: s.phoneDisplay,
    displayName: s.displayName,
    role: s.role,
    canAccessAccounting: s.role === 'comptable' || s.canAccessAccounting === true,
    source: s.source,
  };
}

// Clean up expired sessions periodically
setInterval(() => {
  const now = Date.now();
  for (const [tok, sess] of sessions.entries()) {
    if (now - sess.lastActivityAt > SESSION_IDLE_MS || now - sess.createdAt > SESSION_MAX_MS) {
      sessions.delete(tok);
    }
  }
}, 5 * 60 * 1000).unref();

// ---- Express App & Security Middleware ----
const app = express();
app.set('trust proxy', true);
app.disable('x-powered-by');
app.use(express.json({ limit: '1.5mb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentification requise. Veuillez vous connecter.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const sess = sessions.get(token);
  if (!sess) {
    res.status(401).json({ error: 'Session invalide ou expirée. Veuillez vous reconnecter.' });
    return;
  }
  const now = Date.now();
  if (now - sess.lastActivityAt > SESSION_IDLE_MS || now - sess.createdAt > SESSION_MAX_MS) {
    sessions.delete(token);
    res.status(401).json({ error: 'Session expirée pour inactivité. Veuillez vous reconnecter.' });
    return;
  }
  // Ensure user is still active and keep role synced
  const liveUser = allActiveUsers().find((u) => u.id === sess.userId);
  if (!liveUser || !liveUser.active) {
    sessions.delete(token);
    res.status(401).json({ error: 'Ce compte a été désactivé.' });
    return;
  }
  sess.role = liveUser.role;
  sess.canAccessAccounting = liveUser.role === 'comptable' || liveUser.canAccessAccounting;
  sess.lastActivityAt = now;
  req.session = sess;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const s = req.session;
  if (!s) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }
  if (s.role !== 'admin' && s.role !== 'comptable') {
    res.status(403).json({ error: 'Accès refusé : rôle administrateur requis.' });
    return;
  }
  // Specifically restrict admin console mutations to admin role (comptable accesses accounting directly)
  next();
}

function requireAccounting(req: AuthedRequest, res: Response, next: NextFunction) {
  const s = req.session;
  if (!s) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }
  if (s.role !== 'comptable' && !s.canAccessAccounting) {
    res.status(403).json({
      error:
        'Accès refusé : le profil administrateur ne dispose pas des droits comptables sans autorisation explicite.',
    });
    return;
  }
  next();
}

// ============================================================================
// 1. AUTHENTICATION ROUTES (/api/auth/*)
// ============================================================================
app.get('/api/auth/status', (_req, res) => {
  res.json({
    needsSetup: !hasAnyConfiguredAccounts(),
    envConfigured: envAccounts.length > 0,
    hasRecoveryCode: Boolean(envRecoveryHash || (db.recoveryCodeHash && db.recoveryCodeSalt)),
  });
});

const setupSchema = z.object({
  adminPhone: z.string().min(6).max(30),
  adminName: z.string().min(2).max(100).optional(),
  adminPassword: z.string().min(8, 'Le mot de passe administrateur doit contenir au moins 8 caractères.').max(128),
  accountantPhone: z.string().min(6).max(30),
  accountantName: z.string().min(2).max(100).optional(),
  accountantPassword: z.string().min(8, 'Le mot de passe comptable doit contenir au moins 8 caractères.').max(128),
  recoveryCode: z.string().min(8, 'Le code de récupération doit contenir au moins 8 caractères.').max(128),
});

app.post('/api/auth/setup', (req, res) => {
  if (hasAnyConfiguredAccounts()) {
    res.status(403).json({ error: 'La configuration initiale est déjà verrouillée.' });
    return;
  }
  const parsed = setupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides.' });
    return;
  }
  const {
    adminPhone,
    adminName,
    adminPassword,
    accountantPhone,
    accountantName,
    accountantPassword,
    recoveryCode,
  } = parsed.data;

  const adminNorm = normalizePhone(adminPhone);
  const accNorm = normalizePhone(accountantPhone);
  if (adminNorm.length < 6 || accNorm.length < 6) {
    res.status(400).json({ error: 'Numéro de téléphone invalide.' });
    return;
  }
  if (adminNorm === accNorm) {
    res.status(400).json({
      error: 'Veuillez utiliser deux numéros distincts pour l’Administrateur et le Comptable.',
    });
    return;
  }

  const now = new Date().toISOString();
  const adminHashed = hashSecret(adminPassword);
  const accHashed = hashSecret(accountantPassword);
  const recHashed = hashSecret(recoveryCode.trim());

  db.users = [
    {
      id: `usr_admin_${crypto.randomUUID().slice(0, 8)}`,
      phoneNormalized: adminNorm,
      phoneDisplay: adminPhone.trim(),
      displayName: (adminName || 'Administrateur E-FDR').trim(),
      role: 'admin',
      canAccessAccounting: false,
      active: true,
      passwordSalt: adminHashed.salt,
      passwordHash: adminHashed.hash,
      source: 'store',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `usr_acc_${crypto.randomUUID().slice(0, 8)}`,
      phoneNormalized: accNorm,
      phoneDisplay: accountantPhone.trim(),
      displayName: (accountantName || 'Comptable E-FDR').trim(),
      role: 'comptable',
      canAccessAccounting: true,
      active: true,
      passwordSalt: accHashed.salt,
      passwordHash: accHashed.hash,
      source: 'store',
      createdAt: now,
      updatedAt: now,
    },
  ];
  db.recoveryCodeSalt = recHashed.salt;
  db.recoveryCodeHash = recHashed.hash;

  appendAudit(
    'CONFIGURATION_INITIALE',
    'auth',
    'Création initiale des comptes Administrateur et Comptable par téléphone + mot de passe',
    'Configuration initiale'
  );
  saveDb(db);
  res.status(201).json({ ok: true, message: 'Comptes configurés avec succès. Vous pouvez vous connecter.' });
});

const loginSchema = z.object({
  phone: z.string().min(4).max(40),
  password: z.string().min(1).max(128),
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Veuillez saisir votre numéro de téléphone et votre mot de passe.' });
    return;
  }
  const phoneNorm = normalizePhone(parsed.data.phone);
  const ip = getClientIp(req);
  const rateKey = `${ip}:${phoneNorm}`;
  const waitSec = checkRateLimit(loginAttempts, rateKey, LOGIN_WINDOW_MS);
  if (waitSec > 0) {
    const mins = Math.ceil(waitSec / 60);
    res.status(429).json({
      error: `Trop de tentatives infructueuses. Réessayez dans ${mins} minute${mins > 1 ? 's' : ''}.`,
    });
    return;
  }

  const user = allActiveUsers().find(
    (u) => u.active && normalizePhone(u.phoneNormalized || u.phoneDisplay) === phoneNorm
  );
  if (!user || !verifySecret(parsed.data.password, user.passwordSalt, user.passwordHash)) {
    recordFailedAttempt(loginAttempts, rateKey, LOGIN_MAX_FAILS, LOGIN_WINDOW_MS);
    appendAudit(
      'ECHEC_CONNEXION',
      'session',
      `Tentative refusée pour le numéro ${parsed.data.phone.trim()}`,
      'Système'
    );
    saveDb(db);
    res.status(401).json({ error: 'Numéro de téléphone ou mot de passe incorrect.' });
    return;
  }

  loginAttempts.delete(rateKey);
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const session: SessionRecord = {
    token,
    userId: user.id,
    phoneNormalized: user.phoneNormalized,
    phoneDisplay: user.phoneDisplay,
    displayName: user.displayName,
    role: user.role,
    canAccessAccounting: user.role === 'comptable' || user.canAccessAccounting === true,
    source: user.source,
    createdAt: now,
    lastActivityAt: now,
  };
  sessions.set(token, session);

  appendAudit(
    user.role === 'comptable' ? 'CONNEXION_COMPTABLE' : 'CONNEXION_ADMIN',
    'session',
    `Connexion autorisée (${user.displayName} · ${user.phoneDisplay})`,
    `${user.displayName} (${user.phoneDisplay})`
  );
  saveDb(db);

  res.json({
    token,
    user: publicUserView(session),
    expiresInSeconds: Math.floor(SESSION_IDLE_MS / 1000),
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: publicUserView(req.session!) });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  const s = req.session!;
  sessions.delete(s.token);
  appendAudit('DECONNEXION', 'session', 'Déconnexion sécurisée', `${s.displayName} (${s.phoneDisplay})`);
  saveDb(db);
  res.json({ ok: true });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8, 'Le nouveau mot de passe doit contenir au moins 8 caractères.').max(128),
});

app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
  const s = req.session!;
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides.' });
    return;
  }
  if (s.source === 'env') {
    res.status(400).json({
      error:
        'Ce compte est défini par les variables d’environnement du serveur. Modifiez la variable correspondante dans les paramètres de secrets.',
    });
    return;
  }
  const user = db.users.find((u) => u.id === s.userId);
  if (!user || !verifySecret(parsed.data.currentPassword, user.passwordSalt, user.passwordHash)) {
    res.status(400).json({ error: 'Le mot de passe actuel est incorrect.' });
    return;
  }
  const hashed = hashSecret(parsed.data.newPassword);
  user.passwordSalt = hashed.salt;
  user.passwordHash = hashed.hash;
  user.updatedAt = new Date().toISOString();
  revokeUserSessions(user.id, s.token);
  appendAudit('CHANGEMENT_MOT_DE_PASSE', 'security', `Mot de passe modifié pour ${user.phoneDisplay}`, `${s.displayName} (${s.phoneDisplay})`);
  saveDb(db);
  res.json({ ok: true, message: 'Mot de passe mis à jour avec succès.' });
});

const resetPasswordSchema = z.object({
  phone: z.string().min(4).max(40),
  recoveryCode: z.string().min(4).max(128),
  newPassword: z.string().min(8, 'Le nouveau mot de passe doit contenir au moins 8 caractères.').max(128),
});

app.post('/api/auth/reset-password', (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides.' });
    return;
  }
  const ip = getClientIp(req);
  const waitSec = checkRateLimit(resetAttempts, ip, RESET_WINDOW_MS);
  if (waitSec > 0) {
    res.status(429).json({ error: 'Trop de tentatives de réinitialisation. Veuillez patienter.' });
    return;
  }

  const recoveryOk = envRecoveryHash
    ? verifySecret(parsed.data.recoveryCode.trim(), envRecoveryHash.salt, envRecoveryHash.hash)
    : db.recoveryCodeSalt && db.recoveryCodeHash
    ? verifySecret(parsed.data.recoveryCode.trim(), db.recoveryCodeSalt, db.recoveryCodeHash)
    : false;

  if (!recoveryOk) {
    recordFailedAttempt(resetAttempts, ip, RESET_MAX_FAILS, RESET_WINDOW_MS);
    res.status(401).json({ error: 'Code de récupération invalide.' });
    return;
  }

  const norm = normalizePhone(parsed.data.phone);
  const user = db.users.find((u) => normalizePhone(u.phoneNormalized || u.phoneDisplay) === norm);
  if (!user) {
    recordFailedAttempt(resetAttempts, ip, RESET_MAX_FAILS, RESET_WINDOW_MS);
    res.status(404).json({ error: 'Aucun compte modifiable trouvé pour ce numéro.' });
    return;
  }
  const hashed = hashSecret(parsed.data.newPassword);
  user.passwordSalt = hashed.salt;
  user.passwordHash = hashed.hash;
  user.updatedAt = new Date().toISOString();
  revokeUserSessions(user.id);
  resetAttempts.delete(ip);

  appendAudit(
    'REINITIALISATION_MOT_DE_PASSE',
    'security',
    `Mot de passe réinitialisé via code propriétaire pour ${user.phoneDisplay}`,
    'Procédure de récupération'
  );
  saveDb(db);
  res.json({ ok: true, message: 'Mot de passe réinitialisé. Connectez-vous avec le nouveau mot de passe.' });
});

// ============================================================================
// 2. PUBLIC SHOWCASE & SUBMISSION ROUTES (/api/public/*) — NO LOGIN REQUIRED
// ============================================================================
app.get('/api/public/catalog', (_req, res) => {
  res.json({
    isFromDatabase: db.services.length > 0,
    siteSettings: db.siteSettings,
    products: db.products.filter((p) => p.active !== false && p.archived !== true),
    services: [...db.services].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0)),
    formations: db.formations,
    projects: db.projects.filter((p) => p.clientAuthorized !== false),
    news: [...db.news].sort((a, b) => String(b.publishedDate || '').localeCompare(String(a.publishedDate || ''))),
    faqs: [...db.faqs].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0)),
    testimonials: db.testimonials.filter((t) => t.approved === true),
  });
});

app.get('/api/public/tracking/:refCode', (req, res) => {
  const code = String(req.params.refCode || '').trim().toUpperCase();
  if (!/^[A-Z0-9-]{4,40}$/.test(code)) {
    res.status(400).json({ error: 'Format de référence invalide.' });
    return;
  }
  const order = db.orders.find((o) => String(o.refCode).toUpperCase() === code);
  if (!order) {
    res.status(404).json({ error: `Aucune demande trouvée pour la référence « ${code} ».` });
    return;
  }
  // STRICT PII ISOLATION — never return client name, phone, email, or attachments!
  res.json({
    refCode: order.refCode,
    category: order.category,
    status: order.status,
    publicNote: order.publicNote || 'Demande enregistrée. En attente d’examen par notre équipe.',
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  });
});

const orderCartItemSchema = z.object({
  productId: z.string().min(1).max(80),
  name: z.string().min(1).max(160),
  category: z.enum([
    'ordinateurs',
    'impression_consommables',
    'accessoires',
    'equipements_peripheriques',
  ]),
  brand: z.string().max(100).optional(),
  priceFcfa: z.number().nonnegative().nullable().optional(),
  quantity: z.number().int().min(1).max(10000),
});

const orderSchema = z.object({
  orderType: z.enum(['service', 'boutique', 'devis_boutique']).optional().default('service'),
  clientName: z.string().min(1).max(120),
  clientPhone: z.string().min(4).max(40),
  clientEmail: z.string().max(120).optional().default(''),
  category: z.string().min(1).max(80),
  serviceTitle: z.string().max(140).optional().default(''),
  description: z.string().min(1).max(2000),
  quantity: z.number().int().min(1).max(1000000),
  items: z.array(orderCartItemSchema).max(50).optional(),
  formatSpecs: z.string().max(250).optional().default(''),
  desiredDeadline: z.string().max(60).optional().default(''),
  attachmentName: z.string().max(180).optional(),
  attachmentType: z.string().max(100).optional(),
  attachmentSize: z.number().max(300000).optional(),
  attachmentDataUrl: z.string().max(380000).optional(),
});

app.post('/api/public/orders', (req, res) => {
  const parsed = orderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Veuillez vérifier les informations saisies.' });
    return;
  }
  const now = new Date().toISOString();
  const refCode = generateOrderRef();
  const d = parsed.data;
  // Never allow client to set status, invoiceId, or internalNote
  const order = {
    id: refCode,
    refCode,
    orderType: d.orderType,
    clientName: d.clientName.trim(),
    clientPhone: d.clientPhone.trim(),
    ...(d.clientEmail.trim() ? { clientEmail: d.clientEmail.trim() } : {}),
    category: d.category.trim(),
    ...(d.serviceTitle.trim() ? { serviceTitle: d.serviceTitle.trim() } : {}),
    description: d.description.trim(),
    quantity: d.quantity,
    ...(Array.isArray(d.items) && d.items.length > 0 ? { items: d.items } : {}),
    ...(d.formatSpecs.trim() ? { formatSpecs: d.formatSpecs.trim() } : {}),
    ...(d.desiredDeadline ? { desiredDeadline: d.desiredDeadline } : {}),
    ...(d.attachmentName && d.attachmentDataUrl
      ? {
          attachmentName: d.attachmentName,
          attachmentType: d.attachmentType || '',
          attachmentSize: d.attachmentSize || 0,
          attachmentDataUrl: d.attachmentDataUrl,
        }
      : {}),
    status: 'recue',
    publicNote: 'Demande enregistrée. En attente d’examen par notre équipe.',
    createdAt: now,
    updatedAt: now,
  };
  db.orders.unshift(order);
  saveDb(db);
  res.status(201).json({ refCode });
});

const contactSchema = z.object({
  fullName: z.string().min(1).max(120),
  phone: z.string().min(4).max(40),
  email: z.string().max(120).optional().default(''),
  subject: z.string().min(1).max(160),
  message: z.string().min(1).max(2000),
});

app.post('/api/public/contact', (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Veuillez remplir tous les champs obligatoires.' });
    return;
  }
  const d = parsed.data;
  db.contactMessages.unshift({
    id: `msg_${crypto.randomUUID().slice(0, 10)}`,
    fullName: d.fullName.trim(),
    phone: d.phone.trim(),
    ...(d.email.trim() ? { email: d.email.trim() } : {}),
    subject: d.subject.trim(),
    message: d.message.trim(),
    status: 'nouveau',
    createdAt: new Date().toISOString(),
  });
  saveDb(db);
  res.status(201).json({ ok: true });
});

const regSchema = z.object({
  formationId: z.string().min(1).max(128),
  formationTitle: z.string().min(1).max(160),
  fullName: z.string().min(1).max(120),
  phone: z.string().min(4).max(40),
  email: z.string().max(120).optional().default(''),
  message: z.string().max(800).optional().default(''),
});

app.post('/api/public/registrations', (req, res) => {
  const parsed = regSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Veuillez vérifier les informations saisies.' });
    return;
  }
  const d = parsed.data;
  const now = new Date().toISOString();
  db.registrations.unshift({
    id: `reg_${crypto.randomUUID().slice(0, 10)}`,
    formationId: d.formationId,
    formationTitle: d.formationTitle.trim(),
    fullName: d.fullName.trim(),
    phone: d.phone.trim(),
    ...(d.email.trim() ? { email: d.email.trim() } : {}),
    ...(d.message.trim() ? { message: d.message.trim() } : {}),
    status: 'recue',
    createdAt: now,
    updatedAt: now,
  });
  saveDb(db);
  res.status(201).json({ ok: true });
});

const testimonialSchema = z.object({
  authorName: z.string().min(1).max(100),
  authorRole: z.string().max(100).optional().default(''),
  serviceUsed: z.string().max(100).optional().default(''),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(1).max(800),
  consentToPublish: z.literal(true),
});

app.post('/api/public/testimonials', (req, res) => {
  const parsed = testimonialSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Veuillez remplir tous les champs et autoriser la publication.' });
    return;
  }
  const d = parsed.data;
  db.testimonials.unshift({
    id: `tst_${crypto.randomUUID().slice(0, 10)}`,
    authorName: d.authorName.trim(),
    ...(d.authorRole.trim() ? { authorRole: d.authorRole.trim() } : {}),
    ...(d.serviceUsed.trim() ? { serviceUsed: d.serviceUsed.trim() } : {}),
    rating: d.rating,
    comment: d.comment.trim(),
    consentToPublish: true,
    approved: false, // Mandatory moderation
    createdAt: new Date().toISOString(),
  });
  saveDb(db);
  res.status(201).json({ ok: true });
});

// ============================================================================
// 3. PROTECTED ADMIN ROUTES (/api/admin/*) — ROLE: admin (or comptable)
// ============================================================================
app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
  res.json({
    orders: db.orders,
    quotes: db.quotes,
    registrations: db.registrations,
    messages: db.contactMessages,
    testimonials: db.testimonials,
    clients: db.clients,
    siteSettings: db.siteSettings,
    products: db.products,
    services: db.services,
    formations: db.formations,
    projects: db.projects,
    news: db.news,
  });
});

app.patch('/api/admin/orders/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Demande introuvable.' });
    return;
  }
  const allowedStatuses = [
    'recue',
    'a_preciser',
    'devis_envoye',
    'en_attente_validation',
    'en_cours',
    'prete',
    'livree',
    'annulee',
  ];
  if (req.body.status && allowedStatuses.includes(req.body.status)) {
    order.status = req.body.status;
  }
  if (typeof req.body.publicNote === 'string') {
    order.publicNote = req.body.publicNote.trim().slice(0, 500);
  }
  if (typeof req.body.internalNote === 'string') {
    order.internalNote = req.body.internalNote.trim().slice(0, 1000);
  }
  order.updatedAt = new Date().toISOString();
  appendAudit(
    'MAJ_STATUT_COMMANDE',
    'order',
    `${order.refCode} → ${order.status}`,
    `${req.session!.displayName} (${req.session!.phoneDisplay})`,
    String(order.id)
  );
  saveDb(db);
  res.json({ order });
});

app.post('/api/admin/quotes', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const { clientName, clientPhone, orderRef, lines, notes, validityDays, discount } = req.body || {};
  if (!clientName || !Array.isArray(lines) || lines.length === 0) {
    res.status(400).json({ error: 'Client et au moins une ligne sont requis.' });
    return;
  }
  const cleanLines = lines.map((l: Record<string, unknown>) => {
    const quantity = Math.max(1, Number(l.quantity) || 1);
    const unitPrice = Math.max(0, Number(l.unitPrice) || 0);
    const disc = Math.max(0, Number(l.discount) || 0);
    return {
      designation: String(l.designation || '').trim().slice(0, 200),
      quantity,
      unitPrice,
      discount: disc,
      total: Math.max(0, quantity * unitPrice - disc),
    };
  });
  const subtotal = cleanLines.reduce((s: number, l: { total: number }) => s + l.total, 0);
  const globalDisc = Math.max(0, Number(discount) || 0);
  const total = Math.max(0, subtotal - globalDisc);
  const prefix = String(db.accountingSettings.quotePrefix || 'DEV');
  const quoteNumber = nextSequentialNumber('quotes', prefix);
  const now = new Date().toISOString();
  const quote = {
    id: `quo_${crypto.randomUUID().slice(0, 10)}`,
    quoteNumber,
    ...(orderRef ? { orderRef: String(orderRef).slice(0, 40) } : {}),
    clientName: String(clientName).trim().slice(0, 140),
    ...(clientPhone ? { clientPhone: String(clientPhone).trim().slice(0, 40) } : {}),
    issueDate: now.slice(0, 10),
    validityDays: Number(validityDays) || 15,
    discount: globalDisc,
    subtotal,
    total,
    ...(notes ? { notes: String(notes).trim().slice(0, 1000) } : {}),
    status: 'envoye',
    linesCount: cleanLines.length,
    lines: cleanLines,
    createdAt: now,
    updatedAt: now,
  };
  db.quotes.unshift(quote);
  appendAudit('DEVIS_CREE', 'quote', `${quoteNumber} — ${quote.clientName} (${total} FCFA)`, `${req.session!.displayName} (${req.session!.phoneDisplay})`);
  saveDb(db);
  res.status(201).json({ quote });
});

app.patch('/api/admin/quotes/:id', requireAuth, requireAdmin, (req, res) => {
  const quote = db.quotes.find((q) => q.id === req.params.id);
  if (!quote) {
    res.status(404).json({ error: 'Devis introuvable.' });
    return;
  }
  const allowed = ['brouillon', 'envoye', 'accepte', 'refuse', 'expire'];
  if (req.body.status && allowed.includes(req.body.status)) {
    quote.status = req.body.status;
    quote.updatedAt = new Date().toISOString();
    saveDb(db);
  }
  res.json({ quote });
});

app.patch('/api/admin/registrations/:id', requireAuth, requireAdmin, (req, res) => {
  const reg = db.registrations.find((r) => r.id === req.params.id);
  if (!reg) {
    res.status(404).json({ error: 'Inscription introuvable.' });
    return;
  }
  const allowed = ['recue', 'a_confirmer', 'confirmee', 'en_cours', 'terminee', 'annulee'];
  if (req.body.status && allowed.includes(req.body.status)) {
    reg.status = req.body.status;
    reg.updatedAt = new Date().toISOString();
    saveDb(db);
  }
  res.json({ registration: reg });
});

app.post('/api/admin/services', requireAuth, requireAdmin, (req, res) => {
  const { title, category, priceLabel, unit, precision, description } = req.body || {};
  if (!title || !priceLabel) {
    res.status(400).json({ error: 'Intitulé et tarif requis.' });
    return;
  }
  const srv = {
    id: `srv_${crypto.randomUUID().slice(0, 8)}`,
    title: String(title).trim().slice(0, 140),
    category: String(category || 'Autre prestation').trim().slice(0, 60),
    description: String(description || '').trim().slice(0, 800),
    priceLabel: String(priceLabel).trim().slice(0, 80),
    unit: String(unit || '').trim().slice(0, 60),
    precision: String(precision || '').trim().slice(0, 250),
    isIndicative: true,
    onQuote: String(priceLabel).toLowerCase().includes('devis'),
    active: true,
    sortOrder: db.services.length + 1,
  };
  db.services.push(srv);
  saveDb(db);
  res.status(201).json({ service: srv });
});

app.patch('/api/admin/services/:id', requireAuth, requireAdmin, (req, res) => {
  const srv = db.services.find((s) => s.id === req.params.id);
  if (!srv) {
    res.status(404).json({ error: 'Service introuvable.' });
    return;
  }
  if (typeof req.body.active === 'boolean') srv.active = req.body.active;
  if (typeof req.body.title === 'string' && req.body.title.trim()) srv.title = req.body.title.trim().slice(0, 140);
  if (typeof req.body.category === 'string' && req.body.category.trim()) srv.category = req.body.category.trim().slice(0, 60);
  if (typeof req.body.description === 'string') srv.description = req.body.description.trim().slice(0, 800);
  if (typeof req.body.priceLabel === 'string') srv.priceLabel = req.body.priceLabel.trim().slice(0, 80);
  if (typeof req.body.unit === 'string') srv.unit = req.body.unit.trim().slice(0, 60);
  if (typeof req.body.precision === 'string') srv.precision = req.body.precision.trim().slice(0, 250);
  if (typeof req.body.isIndicative === 'boolean') srv.isIndicative = req.body.isIndicative;
  if (typeof req.body.onQuote === 'boolean') srv.onQuote = req.body.onQuote;
  saveDb(db);
  res.json({ service: srv });
});

// ---- Admin Boutique / Products CRUD ----
const productCategoryEnum = z.enum([
  'ordinateurs',
  'impression_consommables',
  'accessoires',
  'equipements_peripheriques',
]);
const stockStatusEnum = z.enum(['disponible', 'stock_limite', 'sur_commande', 'indisponible']);

const productCreateSchema = z.object({
  name: z.string().min(2).max(160),
  category: productCategoryEnum,
  subcategory: z.string().max(100).optional().default(''),
  brand: z.string().max(100).optional().default(''),
  description: z.string().max(1500).optional().default(''),
  specs: z.string().max(2000).optional().default(''),
  priceFcfa: z.number().nonnegative().max(100000000).nullable().optional(),
  stockQty: z.number().int().min(0).max(1000000).nullable().optional(),
  stockStatus: stockStatusEnum.optional().default('sur_commande'),
  imageUrl: z.string().max(450000).optional().default(''),
  active: z.boolean().optional().default(true),
});

app.get('/api/admin/products', requireAuth, requireAdmin, (_req, res) => {
  res.json({ products: db.products });
});

app.post('/api/admin/products', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const parsed = productCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données produit invalides.' });
    return;
  }
  const d = parsed.data;
  const now = new Date().toISOString();
  const safeImage = sanitizeImageUrl(d.imageUrl);
  if (d.imageUrl && d.imageUrl.trim() && !safeImage) {
    res.status(400).json({ error: 'Format d’image non autorisé. Utilisez PNG, JPG, WEBP (max. 320 Ko) ou URL HTTPS.' });
    return;
  }
  const product = {
    id: `prd_${crypto.randomUUID().slice(0, 10)}`,
    name: d.name.trim(),
    category: d.category,
    subcategory: d.subcategory.trim(),
    brand: d.brand.trim(),
    description: d.description.trim(),
    specs: d.specs.trim(),
    priceFcfa: typeof d.priceFcfa === 'number' ? Math.round(d.priceFcfa) : null,
    stockQty: typeof d.stockQty === 'number' ? d.stockQty : null,
    stockStatus: d.stockStatus,
    imageUrl: safeImage,
    active: d.active,
    archived: false,
    createdAt: now,
    updatedAt: now,
  };
  db.products.unshift(product);
  appendAudit(
    'PRODUIT_CREE',
    'product',
    `${product.name} (${product.category})`,
    `${req.session!.displayName} (${req.session!.phoneDisplay})`,
    product.id
  );
  saveDb(db);
  res.status(201).json({ product });
});

app.patch('/api/admin/products/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Produit introuvable.' });
    return;
  }
  const b = req.body || {};
  if (typeof b.name === 'string' && b.name.trim().length >= 2) product.name = b.name.trim().slice(0, 160);
  if (['ordinateurs', 'impression_consommables', 'accessoires', 'equipements_peripheriques'].includes(b.category)) {
    product.category = b.category;
  }
  if (typeof b.subcategory === 'string') product.subcategory = b.subcategory.trim().slice(0, 100);
  if (typeof b.brand === 'string') product.brand = b.brand.trim().slice(0, 100);
  if (typeof b.description === 'string') product.description = b.description.trim().slice(0, 1500);
  if (typeof b.specs === 'string') product.specs = b.specs.trim().slice(0, 2000);
  if (b.priceFcfa === null || b.priceFcfa === '') {
    product.priceFcfa = null;
  } else if (typeof b.priceFcfa === 'number' && Number.isFinite(b.priceFcfa) && b.priceFcfa >= 0) {
    product.priceFcfa = Math.round(b.priceFcfa);
  }
  if (b.stockQty === null || b.stockQty === '') {
    product.stockQty = null;
  } else if (typeof b.stockQty === 'number' && Number.isFinite(b.stockQty) && b.stockQty >= 0) {
    product.stockQty = Math.floor(b.stockQty);
  }
  if (['disponible', 'stock_limite', 'sur_commande', 'indisponible'].includes(b.stockStatus)) {
    product.stockStatus = b.stockStatus;
  }
  if (typeof b.imageUrl === 'string') {
    const safeImage = sanitizeImageUrl(b.imageUrl);
    if (b.imageUrl.trim() && !safeImage) {
      res.status(400).json({ error: 'Format d’image non autorisé. Utilisez PNG, JPG, WEBP ou URL HTTPS.' });
      return;
    }
    product.imageUrl = safeImage;
  }
  if (typeof b.active === 'boolean') product.active = b.active;
  if (typeof b.archived === 'boolean') product.archived = b.archived;
  product.updatedAt = new Date().toISOString();
  appendAudit(
    'PRODUIT_MODIFIE',
    'product',
    `${product.name} — statut: ${product.stockStatus}`,
    `${req.session!.displayName} (${req.session!.phoneDisplay})`,
    String(product.id)
  );
  saveDb(db);
  res.json({ product });
});

app.delete('/api/admin/products/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const permanent = req.query.permanent === 'true';
  const idx = db.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Produit introuvable.' });
    return;
  }
  const actor = `${req.session!.displayName} (${req.session!.phoneDisplay})`;
  if (permanent) {
    const [removed] = db.products.splice(idx, 1);
    appendAudit('PRODUIT_SUPPRIME', 'product', `Suppression définitive : ${removed.name}`, actor, String(removed.id));
  } else {
    db.products[idx].archived = true;
    db.products[idx].active = false;
    db.products[idx].updatedAt = new Date().toISOString();
    appendAudit('PRODUIT_ARCHIVE', 'product', `Archivage : ${db.products[idx].name}`, actor, String(db.products[idx].id));
  }
  saveDb(db);
  res.json({ ok: true });
});

// ---- Admin Formations CRUD ----
function formatFcfaLabel(priceFcfa: number): string {
  return `${Math.round(priceFcfa).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
}

app.post('/api/admin/formations', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const b = req.body || {};
  if (!b.title || typeof b.title !== 'string' || b.title.trim().length < 2) {
    res.status(400).json({ error: 'Intitulé de formation requis.' });
    return;
  }
  const priceFcfa =
    typeof b.priceFcfa === 'number' && Number.isFinite(b.priceFcfa) && b.priceFcfa >= 0
      ? Math.round(b.priceFcfa)
      : null;
  const formation = {
    id: `frm_${crypto.randomUUID().slice(0, 8)}`,
    moduleNumber: Number.isFinite(Number(b.moduleNumber)) ? Number(b.moduleNumber) : db.formations.length + 1,
    title: b.title.trim().slice(0, 160),
    level: String(b.level || 'Tous niveaux').trim().slice(0, 60),
    duration: String(b.duration || 'À confirmer').trim().slice(0, 120),
    objectives: String(b.objectives || '').trim().slice(0, 1000),
    prerequisites: String(b.prerequisites || '').trim().slice(0, 300),
    priceFcfa,
    priceLabel: priceFcfa !== null ? formatFcfaLabel(priceFcfa) : String(b.priceLabel || 'Sur devis').trim().slice(0, 80),
    installmentsCount: Math.max(1, Math.min(12, Math.floor(Number(b.installmentsCount) || 3))),
    syllabus: Array.isArray(b.syllabus)
      ? b.syllabus.map((x: unknown) => String(x).trim().slice(0, 200)).filter(Boolean).slice(0, 30)
      : [],
    syllabusIndicative: typeof b.syllabusIndicative === 'boolean' ? b.syllabusIndicative : true,
    registrationTerms: String(b.registrationTerms || '').trim().slice(0, 800),
    nextSessionDate: String(b.nextSessionDate || 'À confirmer').trim().slice(0, 120),
    capacity: Math.max(1, Math.floor(Number(b.capacity) || 15)),
    enrolledCount: Math.max(0, Math.floor(Number(b.enrolledCount) || 0)),
    isIndicative: Boolean(b.isIndicative),
    active: b.active !== false,
  };
  db.formations.push(formation);
  appendAudit('FORMATION_CREEE', 'formation', `${formation.title} — ${formation.priceLabel}`, `${req.session!.displayName} (${req.session!.phoneDisplay})`, formation.id);
  saveDb(db);
  res.status(201).json({ formation });
});

app.patch('/api/admin/formations/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const f = db.formations.find((item) => item.id === req.params.id);
  if (!f) {
    res.status(404).json({ error: 'Formation introuvable.' });
    return;
  }
  const b = req.body || {};
  if (typeof b.moduleNumber === 'number' && Number.isFinite(b.moduleNumber) && b.moduleNumber >= 1) {
    f.moduleNumber = Math.floor(b.moduleNumber);
  }
  if (typeof b.title === 'string' && b.title.trim()) f.title = b.title.trim().slice(0, 160);
  if (typeof b.level === 'string') f.level = b.level.trim().slice(0, 60);
  if (typeof b.duration === 'string') f.duration = b.duration.trim().slice(0, 120);
  if (typeof b.objectives === 'string') f.objectives = b.objectives.trim().slice(0, 1000);
  if (typeof b.prerequisites === 'string') f.prerequisites = b.prerequisites.trim().slice(0, 300);
  if (b.priceFcfa === null || b.priceFcfa === '') {
    f.priceFcfa = null;
    if (typeof b.priceLabel === 'string') f.priceLabel = b.priceLabel.trim().slice(0, 80);
  } else if (typeof b.priceFcfa === 'number' && Number.isFinite(b.priceFcfa) && b.priceFcfa >= 0) {
    const rounded = Math.round(b.priceFcfa);
    f.priceFcfa = rounded;
    f.priceLabel = formatFcfaLabel(rounded);
  } else if (typeof b.priceLabel === 'string' && b.priceLabel.trim()) {
    f.priceLabel = b.priceLabel.trim().slice(0, 80);
  }
  if (typeof b.installmentsCount === 'number' && Number.isFinite(b.installmentsCount)) {
    f.installmentsCount = Math.max(1, Math.min(12, Math.floor(b.installmentsCount)));
  }
  if (Array.isArray(b.syllabus)) {
    f.syllabus = b.syllabus.map((x: unknown) => String(x).trim().slice(0, 200)).filter(Boolean).slice(0, 30);
  }
  if (typeof b.syllabusIndicative === 'boolean') f.syllabusIndicative = b.syllabusIndicative;
  if (typeof b.registrationTerms === 'string') f.registrationTerms = b.registrationTerms.trim().slice(0, 800);
  if (typeof b.nextSessionDate === 'string') f.nextSessionDate = b.nextSessionDate.trim().slice(0, 120);
  if (typeof b.capacity === 'number' && Number.isFinite(b.capacity)) f.capacity = Math.max(1, Math.floor(b.capacity));
  if (typeof b.enrolledCount === 'number' && Number.isFinite(b.enrolledCount)) f.enrolledCount = Math.max(0, Math.floor(b.enrolledCount));
  if (typeof b.isIndicative === 'boolean') f.isIndicative = b.isIndicative;
  if (typeof b.active === 'boolean') f.active = b.active;
  appendAudit('FORMATION_MODIFIEE', 'formation', `${f.title} — ${f.priceLabel}`, `${req.session!.displayName} (${req.session!.phoneDisplay})`, String(f.id));
  saveDb(db);
  res.json({ formation: f });
});

app.delete('/api/admin/formations/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const idx = db.formations.findIndex((f) => f.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Formation introuvable.' });
    return;
  }
  const [removed] = db.formations.splice(idx, 1);
  appendAudit('FORMATION_SUPPRIMEE', 'formation', `Suppression formation : ${removed.title}`, `${req.session!.displayName} (${req.session!.phoneDisplay})`);
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/admin/news', requireAuth, requireAdmin, (req, res) => {
  const { title, kind, summary, content } = req.body || {};
  if (!title || !summary) {
    res.status(400).json({ error: 'Titre et résumé requis.' });
    return;
  }
  const item = {
    id: `nws_${crypto.randomUUID().slice(0, 8)}`,
    title: String(title).trim().slice(0, 160),
    kind: ['actualite', 'promotion', 'formation'].includes(kind) ? kind : 'actualite',
    summary: String(summary).trim().slice(0, 400),
    content: String(content || '').trim().slice(0, 2500),
    publishedDate: new Date().toISOString().slice(0, 10),
    active: true,
  };
  db.news.unshift(item);
  saveDb(db);
  res.status(201).json({ item });
});

app.delete('/api/admin/news/:id', requireAuth, requireAdmin, (req, res) => {
  db.news = db.news.filter((n) => n.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/admin/projects', requireAuth, requireAdmin, (req, res) => {
  const { title, category, summary, deliverables } = req.body || {};
  if (!title || !summary) {
    res.status(400).json({ error: 'Titre et description requis.' });
    return;
  }
  const item = {
    id: `prj_${crypto.randomUUID().slice(0, 8)}`,
    title: String(title).trim().slice(0, 140),
    category: String(category || 'Infographie').trim().slice(0, 60),
    summary: String(summary).trim().slice(0, 600),
    deliverables: String(deliverables || '').trim().slice(0, 200),
    clientAuthorized: true,
    year: String(new Date().getFullYear()),
  };
  db.projects.unshift(item);
  saveDb(db);
  res.status(201).json({ item });
});

app.delete('/api/admin/projects/:id', requireAuth, requireAdmin, (req, res) => {
  db.projects = db.projects.filter((p) => p.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

app.patch('/api/admin/testimonials/:id', requireAuth, requireAdmin, (req, res) => {
  const item = db.testimonials.find((t) => t.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Témoignage introuvable.' });
    return;
  }
  if (typeof req.body.approved === 'boolean') item.approved = req.body.approved;
  saveDb(db);
  res.json({ item });
});

app.delete('/api/admin/testimonials/:id', requireAuth, requireAdmin, (req, res) => {
  db.testimonials = db.testimonials.filter((t) => t.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

app.patch('/api/admin/messages/:id', requireAuth, requireAdmin, (req, res) => {
  const msg = db.contactMessages.find((m) => m.id === req.params.id);
  if (!msg) {
    res.status(404).json({ error: 'Message introuvable.' });
    return;
  }
  if (['nouveau', 'traite', 'archive'].includes(req.body.status)) {
    msg.status = req.body.status;
    saveDb(db);
  }
  res.json({ message: msg });
});

app.post('/api/admin/clients', requireAuth, requireAdmin, (req, res) => {
  const { name, phone, email, company, address, notes } = req.body || {};
  if (!name || !phone) {
    res.status(400).json({ error: 'Nom et téléphone requis.' });
    return;
  }
  const now = new Date().toISOString();
  const client = {
    id: `cli_${crypto.randomUUID().slice(0, 8)}`,
    name: String(name).trim().slice(0, 140),
    phone: String(phone).trim().slice(0, 40),
    email: String(email || '').trim().slice(0, 120),
    company: String(company || '').trim().slice(0, 140),
    address: String(address || '').trim().slice(0, 250),
    notes: String(notes || '').trim().slice(0, 600),
    createdAt: now,
    updatedAt: now,
  };
  db.clients.unshift(client);
  saveDb(db);
  res.status(201).json({ client });
});

app.put('/api/admin/site-settings', requireAuth, requireAdmin, (req, res) => {
  const b = req.body || {};
  db.siteSettings = {
    ...db.siteSettings,
    officialName: String(b.officialName || DEFAULT_SITE_SETTINGS.officialName).trim().slice(0, 120),
    commercialName: String(b.commercialName || DEFAULT_SITE_SETTINGS.commercialName).trim().slice(0, 120),
    slogan: String(b.slogan || DEFAULT_SITE_SETTINGS.slogan).trim().slice(0, 200),
    phone: String(b.phone || DEFAULT_SITE_SETTINGS.phone).trim().slice(0, 40),
    whatsapp: String(b.whatsapp || b.phone || DEFAULT_SITE_SETTINGS.whatsapp).trim().slice(0, 40),
    email: String(b.email || DEFAULT_SITE_SETTINGS.email).trim().slice(0, 120),
    address: String(b.address || '').trim().slice(0, 250),
    city: String(b.city || '').trim().slice(0, 100),
    hours: String(b.hours || '').trim().slice(0, 200),
    aboutMission: String(b.aboutMission || '').trim().slice(0, 1500),
    aboutVision: String(b.aboutVision || '').trim().slice(0, 1500),
    aboutCommitment: String(b.aboutCommitment || '').trim().slice(0, 1500),
    updatedAt: new Date().toISOString(),
  };
  saveDb(db);
  res.json({ siteSettings: db.siteSettings });
});

app.post('/api/admin/seed-catalog', requireAuth, requireAdmin, (_req, res) => {
  if (db.services.length === 0) db.services = INITIAL_SERVICES.map((s) => ({ ...s }));
  if (db.formations.length === 0) db.formations = INITIAL_FORMATIONS.map((f) => ({ ...f }));
  if (db.projects.length === 0) db.projects = INITIAL_PROJECTS.map((p) => ({ ...p }));
  if (db.news.length === 0) db.news = INITIAL_NEWS.map((n) => ({ ...n }));
  if (db.faqs.length === 0) db.faqs = INITIAL_FAQS.map((f) => ({ ...f }));
  saveDb(db);
  res.json({ ok: true });
});

// User & role permission management — strictly restricted to Comptable / explicit owner rights
app.get('/api/admin/users', requireAuth, requireAccounting, (_req, res) => {
  const list = allActiveUsers().map((u) => ({
    id: u.id,
    phone: u.phoneDisplay,
    displayName: u.displayName,
    role: u.role,
    canAccessAccounting: u.role === 'comptable' || u.canAccessAccounting === true,
    active: u.active,
    source: u.source,
    createdAt: u.createdAt,
  }));
  res.json({ users: list });
});

const createUserSchema = z.object({
  phone: z.string().min(6).max(30),
  displayName: z.string().min(2).max(100),
  password: z.string().min(8).max(128),
  role: z.enum(['admin', 'comptable']),
  canAccessAccounting: z.boolean().optional().default(false),
});

app.post('/api/admin/users', requireAuth, requireAccounting, (req: AuthedRequest, res) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides.' });
    return;
  }
  const norm = normalizePhone(parsed.data.phone);
  if (allActiveUsers().some((u) => normalizePhone(u.phoneNormalized || u.phoneDisplay) === norm)) {
    res.status(409).json({ error: 'Ce numéro de téléphone est déjà associé à un compte.' });
    return;
  }
  const now = new Date().toISOString();
  const { salt, hash } = hashSecret(parsed.data.password);
  const newUser: StoredUser = {
    id: `usr_${crypto.randomUUID().slice(0, 10)}`,
    phoneNormalized: norm,
    phoneDisplay: parsed.data.phone.trim(),
    displayName: parsed.data.displayName.trim(),
    role: parsed.data.role,
    // Admin gets accounting access ONLY if explicitly granted!
    canAccessAccounting:
      parsed.data.role === 'comptable' ? true : Boolean(parsed.data.canAccessAccounting),
    active: true,
    passwordSalt: salt,
    passwordHash: hash,
    source: 'store',
    createdAt: now,
    updatedAt: now,
  };
  db.users.push(newUser);
  appendAudit(
    'UTILISATEUR_CREE',
    'user',
    `Création compte ${newUser.role} (${newUser.phoneDisplay}) · accès comptable: ${newUser.canAccessAccounting ? 'oui' : 'non'}`,
    `${req.session!.displayName} (${req.session!.phoneDisplay})`
  );
  saveDb(db);
  res.status(201).json({ user: publicUserView(newUser) });
});

app.patch('/api/admin/users/:id/accounting-access', requireAuth, requireAccounting, (req: AuthedRequest, res) => {
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404).json({ error: 'Utilisateur modifiable introuvable.' });
    return;
  }
  if (user.role === 'comptable') {
    res.status(400).json({ error: 'Le profil comptable conserve toujours ses droits.' });
    return;
  }
  user.canAccessAccounting = Boolean(req.body.canAccessAccounting);
  user.updatedAt = new Date().toISOString();
  appendAudit(
    'PERMISSION_COMPTABLE_MODIFIEE',
    'user',
    `${user.phoneDisplay} → accès comptable ${user.canAccessAccounting ? 'AUTORISÉ' : 'RETIRÉ'}`,
    `${req.session!.displayName} (${req.session!.phoneDisplay})`
  );
  saveDb(db);
  res.json({ user: publicUserView(user) });
});

app.delete('/api/admin/users/:id', requireAuth, requireAccounting, (req: AuthedRequest, res) => {
  if (req.params.id === req.session!.userId) {
    res.status(400).json({ error: 'Vous ne pouvez pas supprimer votre propre compte actif.' });
    return;
  }
  const idx = db.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Utilisateur introuvable ou géré par variables d’environnement.' });
    return;
  }
  const [removed] = db.users.splice(idx, 1);
  revokeUserSessions(removed.id);
  appendAudit('UTILISATEUR_SUPPRIME', 'user', `Compte supprimé : ${removed.phoneDisplay}`, `${req.session!.displayName} (${req.session!.phoneDisplay})`);
  saveDb(db);
  res.json({ ok: true });
});

// ============================================================================
// 4. PROTECTED ACCOUNTING ROUTES (/api/accounting/*)
//    Strictly requires role === 'comptable' OR explicit canAccessAccounting === true
// ============================================================================
app.get('/api/accounting/overview', requireAuth, requireAccounting, (_req, res) => {
  res.json({
    invoices: db.invoices,
    orders: db.orders,
    cashEntries: db.cashEntries,
    cashExits: db.cashExits,
    cashClosings: db.cashClosings,
    auditLogs: db.auditLogs,
    accountingSettings: db.accountingSettings,
    clients: db.clients,
  });
});

app.post('/api/accounting/invoices', requireAuth, requireAccounting, (req: AuthedRequest, res) => {
  const s = req.session!;
  const actorLabel = `${s.displayName} (${s.phoneDisplay})`;
  const b = req.body || {};
  if (!b.clientName || !Array.isArray(b.lines) || b.lines.length === 0) {
    res.status(400).json({ error: 'Nom du client et au moins une ligne de prestation requis.' });
    return;
  }
  const cleanLines = b.lines.map((l: Record<string, unknown>) => {
    const quantity = Math.max(0, Number(l.quantity) || 0);
    const unitPrice = Math.max(0, Number(l.unitPrice) || 0);
    const discount = Math.max(0, Number(l.discount) || 0);
    return {
      designation: String(l.designation || '').trim().slice(0, 200),
      quantity,
      unitPrice,
      discount,
      total: Math.max(0, quantity * unitPrice - discount),
    };
  });
  const subtotal = cleanLines.reduce((sum: number, l: { total: number }) => sum + l.total, 0);
  const discount = Math.max(0, Number(b.discount) || 0);
  const total = Math.max(0, subtotal - discount);
  const paidAmount = Math.min(total, Math.max(0, Number(b.paidAmount) || 0));
  const remainingAmount = Math.max(0, total - paidAmount);
  const targetStatus = b.status === 'emise' ? 'emise' : 'brouillon';
  const paymentMethod = ['especes', 'mobile_money', 'virement', 'autre', 'differe'].includes(b.paymentMethod)
    ? b.paymentMethod
    : 'especes';

  let finalStatus = targetStatus;
  if (targetStatus === 'emise') {
    if (paidAmount >= total && total > 0) finalStatus = 'payee';
    else if (paidAmount > 0) finalStatus = 'partiellement_payee';
    else finalStatus = paymentMethod === 'differe' ? 'impayee' : 'emise';
  }

  const prefix = String(db.accountingSettings.invoicePrefix || 'FAC');
  const invoiceNumber =
    targetStatus === 'emise'
      ? nextSequentialNumber('invoices', prefix)
      : `BROUILLON-${Date.now().toString().slice(-6)}`;

  const id = `inv_${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();
  const issueDate = String(b.issueDate || now.slice(0, 10));

  const revenueCategory = ['materiel', 'prestation', 'formation', 'autre'].includes(b.revenueCategory)
    ? b.revenueCategory
    : 'prestation';

  const invoice: Record<string, unknown> = {
    id,
    invoiceNumber,
    sourceType: b.sourceType === 'commande' ? 'commande' : 'manuelle',
    revenueCategory,
    ...(b.orderId ? { orderId: String(b.orderId) } : {}),
    ...(b.orderRef ? { orderRef: String(b.orderRef) } : {}),
    issueDate,
    clientName: String(b.clientName).trim().slice(0, 140),
    ...(b.clientPhone ? { clientPhone: String(b.clientPhone).trim().slice(0, 40) } : {}),
    ...(b.clientEmail ? { clientEmail: String(b.clientEmail).trim().slice(0, 120) } : {}),
    ...(b.clientAddress ? { clientAddress: String(b.clientAddress).trim().slice(0, 250) } : {}),
    lines: cleanLines,
    subtotal,
    discount,
    total,
    paidAmount,
    remainingAmount,
    paymentMethod,
    ...(b.observations ? { observations: String(b.observations).trim().slice(0, 1200) } : {}),
    status: finalStatus,
    ...(targetStatus === 'emise' ? { issuedBy: actorLabel } : {}),
    createdBy: actorLabel,
    createdAt: now,
    updatedAt: now,
  };

  db.invoices.unshift(invoice);
  db.invoiceHistory[id] = [
    {
      id: `h_${crypto.randomUUID().slice(0, 8)}`,
      action: targetStatus === 'emise' ? 'CREATION_ET_EMISSION' : 'CREATION_BROUILLON',
      reason: b.sourceType === 'commande' ? `Facture créée depuis commande ${b.orderRef || ''}` : 'Création manuelle directe',
      newStatus: finalStatus,
      newTotal: total,
      actorEmail: actorLabel,
      createdAt: now,
    },
  ];

  if (targetStatus === 'emise' && paidAmount > 0 && paymentMethod !== 'differe') {
    const entryId = `in_${crypto.randomUUID().slice(0, 10)}`;
    db.cashEntries.unshift({
      id: entryId,
      date: issueDate,
      motif: `Règlement facture ${invoiceNumber}`,
      origin: String(b.clientName).trim().slice(0, 140),
      revenueCategory,
      amount: paidAmount,
      paymentMethod,
      invoiceRef: invoiceNumber,
      observation: paymentMethod === 'especes' ? 'Encaissement espèces enregistré en caisse.' : `Paiement ${paymentMethod} (hors espèces).`,
      isCorrection: false,
      recordedBy: actorLabel,
      createdAt: now,
    });
    db.invoicePayments.unshift({
      id: `pay_${crypto.randomUUID().slice(0, 10)}`,
      invoiceId: id,
      invoiceNumber,
      date: issueDate,
      amount: paidAmount,
      method: paymentMethod,
      cashEntryId: entryId,
      recordedBy: actorLabel,
      createdAt: now,
    });
  }

  if (targetStatus === 'emise' && b.orderId) {
    const ord = db.orders.find((o) => o.id === b.orderId);
    if (ord) {
      ord.invoiceId = id;
      ord.updatedAt = now;
    }
  }

  appendAudit(
    targetStatus === 'emise' ? 'FACTURE_EMISE' : 'FACTURE_BROUILLON_CREE',
    'invoice',
    `${invoiceNumber} — ${invoice.clientName} (${total} FCFA)`,
    actorLabel,
    id
  );
  saveDb(db);
  res.status(201).json({ invoice });
});

app.patch('/api/accounting/invoices/:id', requireAuth, requireAccounting, (req: AuthedRequest, res) => {
  const s = req.session!;
  const actorLabel = `${s.displayName} (${s.phoneDisplay})`;
  const inv = db.invoices.find((i) => i.id === req.params.id);
  if (!inv) {
    res.status(404).json({ error: 'Facture introuvable.' });
    return;
  }
  if (inv.status !== 'brouillon') {
    res.status(400).json({ error: 'Seul un brouillon peut être modifié directement. Utilisez la rectification historisée.' });
    return;
  }
  const b = req.body || {};
  const cleanLines = Array.isArray(b.lines)
    ? b.lines.map((l: Record<string, unknown>) => {
        const quantity = Math.max(0, Number(l.quantity) || 0);
        const unitPrice = Math.max(0, Number(l.unitPrice) || 0);
        const discount = Math.max(0, Number(l.discount) || 0);
        return {
          designation: String(l.designation || '').trim().slice(0, 200),
          quantity,
          unitPrice,
          discount,
          total: Math.max(0, quantity * unitPrice - discount),
        };
      })
    : (inv.lines as { total: number }[]);

  const subtotal = cleanLines.reduce((sum: number, l: { total: number }) => sum + l.total, 0);
  const discount = Math.max(0, Number(b.discount ?? inv.discount) || 0);
  const total = Math.max(0, subtotal - discount);
  const paidAmount = Math.min(total, Math.max(0, Number(b.paidAmount ?? inv.paidAmount) || 0));
  const remainingAmount = Math.max(0, total - paidAmount);
  const paymentMethod = ['especes', 'mobile_money', 'virement', 'autre', 'differe'].includes(b.paymentMethod)
    ? b.paymentMethod
    : inv.paymentMethod;
  const issueDate = String(b.issueDate || inv.issueDate);
  const targetStatus = b.status === 'emise' ? 'emise' : 'brouillon';

  let finalStatus = targetStatus;
  if (targetStatus === 'emise') {
    if (paidAmount >= total && total > 0) finalStatus = 'payee';
    else if (paidAmount > 0) finalStatus = 'partiellement_payee';
    else finalStatus = paymentMethod === 'differe' ? 'impayee' : 'emise';
  }

  const prevStatus = inv.status;
  const prevTotal = inv.total;
  const prefix = String(db.accountingSettings.invoicePrefix || 'FAC');
  if (targetStatus === 'emise' && String(inv.invoiceNumber).startsWith('BROUILLON-')) {
    inv.invoiceNumber = nextSequentialNumber('invoices', prefix);
  }
  const now = new Date().toISOString();
  inv.sourceType = b.sourceType === 'commande' ? 'commande' : 'manuelle';
  if (['materiel', 'prestation', 'formation', 'autre'].includes(b.revenueCategory)) {
    inv.revenueCategory = b.revenueCategory;
  } else if (!inv.revenueCategory) {
    inv.revenueCategory = 'prestation';
  }
  inv.orderId = b.orderId || inv.orderId;
  inv.orderRef = b.orderRef || inv.orderRef;
  inv.issueDate = issueDate;
  inv.clientName = String(b.clientName || inv.clientName).trim().slice(0, 140);
  inv.clientPhone = String(b.clientPhone || '').trim().slice(0, 40);
  inv.clientEmail = String(b.clientEmail || '').trim().slice(0, 120);
  inv.clientAddress = String(b.clientAddress || '').trim().slice(0, 250);
  inv.lines = cleanLines;
  inv.subtotal = subtotal;
  inv.discount = discount;
  inv.total = total;
  inv.paidAmount = paidAmount;
  inv.remainingAmount = remainingAmount;
  inv.paymentMethod = paymentMethod;
  inv.observations = String(b.observations || '').trim().slice(0, 1200);
  inv.status = finalStatus;
  if (targetStatus === 'emise') inv.issuedBy = actorLabel;
  inv.updatedAt = now;

  db.invoiceHistory[String(inv.id)] = [
    {
      id: `h_${crypto.randomUUID().slice(0, 8)}`,
      action: targetStatus === 'emise' ? 'EMISSION' : 'MODIFICATION_BROUILLON',
      reason: targetStatus === 'emise' ? 'Validation et émission officielle' : 'Mise à jour du brouillon',
      previousStatus: prevStatus,
      newStatus: finalStatus,
      previousTotal: prevTotal,
      newTotal: total,
      actorEmail: actorLabel,
      createdAt: now,
    },
    ...(db.invoiceHistory[String(inv.id)] || []),
  ];

  if (targetStatus === 'emise' && paidAmount > 0 && paymentMethod !== 'differe') {
    const entryId = `in_${crypto.randomUUID().slice(0, 10)}`;
    db.cashEntries.unshift({
      id: entryId,
      date: issueDate,
      motif: `Règlement facture ${inv.invoiceNumber}`,
      origin: String(inv.clientName),
      revenueCategory: inv.revenueCategory || 'prestation',
      amount: paidAmount,
      paymentMethod,
      invoiceRef: inv.invoiceNumber,
      observation: paymentMethod === 'especes' ? 'Encaissement espèces enregistré en caisse.' : `Paiement ${paymentMethod} (hors espèces).`,
      isCorrection: false,
      recordedBy: actorLabel,
      createdAt: now,
    });
  }

  if (targetStatus === 'emise' && inv.orderId) {
    const ord = db.orders.find((o) => o.id === inv.orderId);
    if (ord) {
      ord.invoiceId = inv.id;
      ord.updatedAt = now;
    }
  }

  appendAudit(
    targetStatus === 'emise' ? 'FACTURE_EMISE' : 'FACTURE_BROUILLON_MODIFIE',
    'invoice',
    `${inv.invoiceNumber} — ${inv.clientName} (${total} FCFA)`,
    actorLabel,
    String(inv.id)
  );
  saveDb(db);
  res.json({ invoice: inv });
});

app.delete('/api/accounting/invoices/:id', requireAuth, requireAccounting, (req: AuthedRequest, res) => {
  const idx = db.invoices.findIndex((i) => i.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Facture introuvable.' });
    return;
  }
  if (db.invoices[idx].status !== 'brouillon') {
    res.status(400).json({ error: 'Impossible de supprimer une facture déjà émise.' });
    return;
  }
  const [removed] = db.invoices.splice(idx, 1);
  appendAudit('BROUILLON_SUPPRIME', 'invoice', `Suppression brouillon ${removed.invoiceNumber}`, `${req.session!.displayName} (${req.session!.phoneDisplay})`);
  saveDb(db);
  res.json({ ok: true });
});

app.get('/api/accounting/invoices/:id/history', requireAuth, requireAccounting, (req, res) => {
  res.json({ history: db.invoiceHistory[req.params.id] || [] });
});

app.post('/api/accounting/invoices/:id/payments', requireAuth, requireAccounting, (req: AuthedRequest, res) => {
  const s = req.session!;
  const actorLabel = `${s.displayName} (${s.phoneDisplay})`;
  const inv = db.invoices.find((i) => i.id === req.params.id);
  if (!inv || inv.status === 'brouillon') {
    res.status(404).json({ error: 'Facture émise introuvable.' });
    return;
  }
  const amount = Number(req.body.amount);
  const method = ['especes', 'mobile_money', 'virement', 'autre'].includes(req.body.method)
    ? req.body.method
    : 'especes';
  if (!Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ error: 'Montant invalide.' });
    return;
  }
  const now = new Date().toISOString();
  const date = String(req.body.date || now.slice(0, 10));
  const prevStatus = inv.status;
  const newPaid = Math.min(Number(inv.total), Number(inv.paidAmount) + amount);
  const newRem = Math.max(0, Number(inv.total) - newPaid);
  const newStatus = newRem === 0 ? 'payee' : 'partiellement_payee';

  const entryId = `in_${crypto.randomUUID().slice(0, 10)}`;
  db.cashEntries.unshift({
    id: entryId,
    date,
    motif: `Règlement facture ${inv.invoiceNumber}`,
    origin: String(inv.clientName),
    revenueCategory: inv.revenueCategory || 'prestation',
    amount,
    paymentMethod: method,
    invoiceRef: inv.invoiceNumber,
    observation:
      String(req.body.note || '').trim() ||
      (method === 'especes'
        ? 'Encaissement espèces.'
        : `Règlement ${method} (hors caisse espèces).`),
    isCorrection: false,
    recordedBy: actorLabel,
    createdAt: now,
  });

  db.invoicePayments.unshift({
    id: `pay_${crypto.randomUUID().slice(0, 10)}`,
    invoiceId: inv.id,
    invoiceNumber: inv.invoiceNumber,
    date,
    amount,
    method,
    ...(req.body.reference ? { reference: String(req.body.reference).slice(0, 120) } : {}),
    ...(req.body.note ? { note: String(req.body.note).slice(0, 400) } : {}),
    cashEntryId: entryId,
    recordedBy: actorLabel,
    createdAt: now,
  });

  inv.paidAmount = newPaid;
  inv.remainingAmount = newRem;
  inv.paymentMethod = method;
  inv.status = newStatus;
  inv.updatedAt = now;

  db.invoiceHistory[String(inv.id)] = [
    {
      id: `h_${crypto.randomUUID().slice(0, 8)}`,
      action: 'REGLEMENT',
      reason: `Règlement de ${amount} FCFA par ${method}${req.body.note ? ` — ${String(req.body.note)}` : ''}`.slice(0, 500),
      previousStatus: prevStatus,
      newStatus,
      previousTotal: inv.total,
      newTotal: inv.total,
      actorEmail: actorLabel,
      createdAt: now,
    },
    ...(db.invoiceHistory[String(inv.id)] || []),
  ];

  appendAudit('REGLEMENT_FACTURE', 'invoice', `${inv.invoiceNumber} : +${amount} FCFA (${method})`, actorLabel, String(inv.id));
  saveDb(db);
  res.json({ invoice: inv });
});

app.post('/api/accounting/invoices/:id/correct', requireAuth, requireAccounting, (req: AuthedRequest, res) => {
  const s = req.session!;
  const actorLabel = `${s.displayName} (${s.phoneDisplay})`;
  const inv = db.invoices.find((i) => i.id === req.params.id);
  if (!inv || inv.status === 'brouillon') {
    res.status(404).json({ error: 'Facture émise introuvable.' });
    return;
  }
  const reason = String(req.body.reason || '').trim();
  const status = String(req.body.status || '');
  if (reason.length < 5 || !['annulee', 'remboursee', 'impayee', 'emise'].includes(status)) {
    res.status(400).json({ error: 'Statut valide et motif d’au moins 5 caractères obligatoires.' });
    return;
  }
  const now = new Date().toISOString();
  const prevStatus = inv.status;
  inv.status = status;
  inv.observations = `${inv.observations ? `${String(inv.observations)}\n` : ''}[${now.slice(0, 10)}] Rectification → ${status} : ${reason}`.slice(0, 1200);
  inv.updatedAt = now;

  db.invoiceHistory[String(inv.id)] = [
    {
      id: `h_${crypto.randomUUID().slice(0, 8)}`,
      action: 'RECTIFICATION_STATUT',
      reason: reason.slice(0, 500),
      previousStatus: prevStatus,
      newStatus: status,
      previousTotal: inv.total,
      newTotal: inv.total,
      actorEmail: actorLabel,
      createdAt: now,
    },
    ...(db.invoiceHistory[String(inv.id)] || []),
  ];

  appendAudit('RECTIFICATION_FACTURE', 'invoice', `${inv.invoiceNumber} → ${status} (${reason})`, actorLabel, String(inv.id));
  saveDb(db);
  res.json({ invoice: inv });
});

app.post('/api/accounting/cash-entries', requireAuth, requireAccounting, (req: AuthedRequest, res) => {
  const s = req.session!;
  const actorLabel = `${s.displayName} (${s.phoneDisplay})`;
  const b = req.body || {};
  const amount = Number(b.amount);
  if (!b.motif || !b.origin || !Number.isFinite(amount) || amount === 0) {
    res.status(400).json({ error: 'Motif, origine et montant non nul requis.' });
    return;
  }
  const method = ['especes', 'mobile_money', 'virement', 'autre'].includes(b.paymentMethod)
    ? b.paymentMethod
    : 'especes';
  const revenueCategory = ['materiel', 'prestation', 'formation', 'autre'].includes(b.revenueCategory)
    ? b.revenueCategory
    : 'prestation';
  const entry = {
    id: `in_${crypto.randomUUID().slice(0, 10)}`,
    date: String(b.date || new Date().toISOString().slice(0, 10)),
    motif: String(b.motif).trim().slice(0, 250),
    origin: String(b.origin).trim().slice(0, 140),
    revenueCategory,
    amount,
    paymentMethod: method,
    ...(b.invoiceRef ? { invoiceRef: String(b.invoiceRef).trim().slice(0, 60) } : {}),
    ...(b.observation ? { observation: String(b.observation).trim().slice(0, 600) } : {}),
    isCorrection: Boolean(b.isCorrection),
    ...(b.correctionReason ? { correctionReason: String(b.correctionReason).trim().slice(0, 400) } : {}),
    recordedBy: actorLabel,
    createdAt: new Date().toISOString(),
  };
  db.cashEntries.unshift(entry);
  appendAudit(entry.isCorrection ? 'CORRECTION_ENTREE_CAISSE' : 'ENTREE_CAISSE', 'cash_entry', `${entry.motif} (${revenueCategory}) — ${amount} FCFA (${method})`, actorLabel);
  saveDb(db);
  res.status(201).json({ entry });
});

app.post('/api/accounting/cash-exits', requireAuth, requireAccounting, (req: AuthedRequest, res) => {
  const s = req.session!;
  const actorLabel = `${s.displayName} (${s.phoneDisplay})`;
  const b = req.body || {};
  const amount = Number(b.amount);
  if (!b.beneficiary || !b.motif || !Number.isFinite(amount) || amount === 0) {
    res.status(400).json({ error: 'Bénéficiaire, motif et montant non nul requis.' });
    return;
  }
  const category = ['fournitures', 'stock_materiel', 'transport', 'maintenance', 'achats', 'fonctionnement', 'autres'].includes(b.category)
    ? b.category
    : 'autres';
  const method = ['especes', 'mobile_money', 'virement', 'autre'].includes(b.paymentMethod)
    ? b.paymentMethod
    : 'especes';
  const exit = {
    id: `out_${crypto.randomUUID().slice(0, 10)}`,
    date: String(b.date || new Date().toISOString().slice(0, 10)),
    beneficiary: String(b.beneficiary).trim().slice(0, 140),
    motif: String(b.motif).trim().slice(0, 250),
    category,
    amount,
    paymentMethod: method,
    ...(b.receiptName && b.receiptDataUrl
      ? {
          receiptName: String(b.receiptName).slice(0, 180),
          receiptType: String(b.receiptType || '').slice(0, 100),
          receiptDataUrl: String(b.receiptDataUrl).slice(0, 380000),
        }
      : {}),
    ...(b.observation ? { observation: String(b.observation).trim().slice(0, 600) } : {}),
    isCorrection: Boolean(b.isCorrection),
    ...(b.correctionReason ? { correctionReason: String(b.correctionReason).trim().slice(0, 400) } : {}),
    recordedBy: actorLabel,
    createdAt: new Date().toISOString(),
  };
  db.cashExits.unshift(exit);
  appendAudit(exit.isCorrection ? 'CORRECTION_SORTIE_CAISSE' : 'SORTIE_CAISSE', 'cash_exit', `${exit.motif} (${category}) — ${amount} FCFA`, actorLabel);
  saveDb(db);
  res.status(201).json({ exit });
});

app.post('/api/accounting/cash-closings', requireAuth, requireAccounting, (req: AuthedRequest, res) => {
  const s = req.session!;
  const actorLabel = `${s.displayName} (${s.phoneDisplay})`;
  const b = req.body || {};
  const openingBalance = Number(db.accountingSettings.initialCashBalance || 0);
  const totalCashIn = db.cashEntries
    .filter((e) => e.paymentMethod === 'especes')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const totalCashOut = db.cashExits
    .filter((e) => e.paymentMethod === 'especes')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const theoreticalCashBalance = openingBalance + totalCashIn - totalCashOut;
  const countedCashBalance = Number(b.countedCashBalance);
  const variance = countedCashBalance - theoreticalCashBalance;
  const explanation = String(b.varianceExplanation || '').trim();
  if (variance !== 0 && explanation.length < 3) {
    res.status(400).json({ error: 'Un écart a été constaté. Veuillez saisir une explication.' });
    return;
  }
  const closing = {
    id: `cls_${crypto.randomUUID().slice(0, 10)}`,
    date: String(b.date || new Date().toISOString().slice(0, 10)),
    openingBalance,
    totalCashIn,
    totalCashOut,
    theoreticalCashBalance,
    countedCashBalance,
    variance,
    ...(explanation ? { varianceExplanation: explanation.slice(0, 800) } : {}),
    closedBy: actorLabel,
    createdAt: new Date().toISOString(),
  };
  db.cashClosings.unshift(closing);
  appendAudit('ARRETE_DE_CAISSE', 'cash_closing', `Arrêté du ${closing.date} : théorique ${theoreticalCashBalance}, compté ${countedCashBalance}, écart ${variance}`, actorLabel);
  saveDb(db);
  res.status(201).json({ closing });
});

app.put('/api/accounting/settings', requireAuth, requireAccounting, (req: AuthedRequest, res) => {
  const b = req.body || {};
  db.accountingSettings = {
    legalEntity: String(b.legalEntity || DEFAULT_ACCOUNTING_SETTINGS.legalEntity).trim().slice(0, 160),
    taxIdIfu: String(b.taxIdIfu || '').trim().slice(0, 80),
    rccm: String(b.rccm || '').trim().slice(0, 80),
    bankDetails: String(b.bankDetails || '').trim().slice(0, 300),
    mobileMoneyInfo: String(b.mobileMoneyInfo || '').trim().slice(0, 200),
    initialCashBalance: Math.max(0, Number(b.initialCashBalance) || 0),
    invoicePrefix: String(b.invoicePrefix || 'FAC').trim().slice(0, 16).toUpperCase(),
    quotePrefix: String(b.quotePrefix || 'DEV').trim().slice(0, 16).toUpperCase(),
    invoiceFooterNote: String(b.invoiceFooterNote || '').trim().slice(0, 400),
    updatedAt: new Date().toISOString(),
  };
  appendAudit('MAJ_PARAMETRES_COMPTABLES', 'settings', 'Mise à jour des paramètres comptables', `${req.session!.displayName} (${req.session!.phoneDisplay})`);
  saveDb(db);
  res.json({ accountingSettings: db.accountingSettings });
});

app.get('/api/accounting/backup', requireAuth, requireAccounting, (_req, res) => {
  // Never export password hashes or recovery code hashes in backup files!
  const { users: _u, recoveryCodeHash: _rh, recoveryCodeSalt: _rs, ...safeData } = db;
  res.setHeader('Content-Disposition', `attachment; filename="E-FDR-Backup-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json({
    exportedAt: new Date().toISOString(),
    ...safeData,
  });
});

// ============================================================================
// 5. FRONTEND SERVING (Vite dev middleware or static dist/)
// ============================================================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // HMR/WebSocket is disabled in this environment. Vite 8 still injects /@vite/client
    // and unconditionally opens a WebSocket to port 24678, which fails with an unhandled
    // rejection behind HTTPS proxies. Serve a tiny WebSocket-free shim with identical
    // exports so CSS injection (updateStyle/removeStyle) works with zero WS errors.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
let lastInsertedStyle;
export class ErrorOverlay extends HTMLElement {}
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
  }
  sheetsMap.delete(id);
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`E-FDR SERVICE server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
