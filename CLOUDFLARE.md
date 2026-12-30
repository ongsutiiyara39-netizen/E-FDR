# Déploiement E-FDR SERVICE sur Cloudflare

Ce guide décrit comment déployer la plateforme **ETS FIEF DES ROIS (E-FDR SERVICE)** sur Cloudflare sans modifier le serveur Express (`server.ts`) existant.

## Architecture recommandée

L'application comprend deux parties complémentaires :

1. **Interface publique & portails (SPA Vite)** — générée dans le dossier `dist/` via `npm run build`.
2. **Backend API sécurisé (`server.ts`)** — gère l'authentification téléphone + mot de passe, la boutique administrable, les formations, les commandes privées, la facturation et la caisse (`data/efdr-private-db.json`).

> ⚠️ Cloudflare Pages héberge uniquement des fichiers statiques (HTML/CSS/JS/images). Les routes `/api/*` nécessitent soit un serveur Node.js persistant (exposé via Cloudflare Tunnel ou domaine API), soit une migration dédiée vers Cloudflare Workers + base persistante (D1/R2).

---

## Option A : Cloudflare Pages (frontend) + serveur Node.js (API)

### 1. Préparer le build statique

- **Commande de build** : `npm run build`
- **Répertoire de sortie** : `dist`
- **Version Node.js** : `20` ou supérieure

Le routage client utilise le hash (`#/shop`, `#/formations`, `#/admin`, `#/accounting`), ce qui évite tout problème de rechargement 404 sur Cloudflare Pages.

### 2. Héberger `server.ts` sur un VPS / conteneur Node.js

Sur le serveur backend (ex. VPS Linux ou Cloud Run) :

```bash
npm install
npm run build
NODE_ENV=production node --import tsx server.ts
```

Définissez vos variables d'environnement secrètes côté serveur uniquement (ne jamais les inscrire dans le code source ni dans GitHub) :

- `EFDR_ADMIN_PHONE`
- `EFDR_ADMIN_PASSWORD`
- `EFDR_ACCOUNTING_PHONE`
- `EFDR_ACCOUNTING_PASSWORD`
- `EFDR_RECOVERY_CODE` (si utilisé)

### 3. Relier `/api/*` avec Cloudflare Tunnel ou Pages Functions

- **Cloudflare Tunnel (`cloudflared`)** : exposez votre serveur local ou VPS Node.js en HTTPS sécurisé sur `api.votredomaine.com` sans ouvrir de port public.
- **Même domaine (recommandé)** : utilisez un Worker Cloudflare / règle de routage afin de rediriger les requêtes `https://votredomaine.com/api/*` vers l'origine Node.js, et tout le reste vers Cloudflare Pages (`dist/`).

---

## Option B : Mode catalogue public seul (sans backend actif)

Si seul le dossier `dist/` est publié sur Cloudflare Pages sans backend `/api/*` :

- Les pages publiques (`Accueil`, `Boutique`, `Services`, `Formations`, `Guides`, `Contact`, `FAQ`) restent consultables grâce au repli automatique vers Firebase Firestore (lecture publique) et aux données officielles intégrées.
- Les espaces **Administration** et **Comptabilité** (authentification serveur, gestion de stock, facturation et caisse) restent volontairement verrouillés et requièrent la connexion au backend `server.ts`.

---

## Checklist avant mise en ligne

- Vérifier que `.env` et `data/efdr-private-db.json` ne sont pas versionnés dans GitHub.
- Activer le mode SSL/TLS **Full (strict)** dans Cloudflare.
- Planifier une sauvegarde régulière de `data/efdr-private-db.json` (et utiliser l'export **Sauvegarde JSON** dans l'espace Comptable).
- Vérifier que l'en-tête `Authorization` est bien transmis par le proxy vers `/api/*`.
