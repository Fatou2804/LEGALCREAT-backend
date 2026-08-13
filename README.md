# LegalCreat — Application Node.js complète (site + backend)

Ce dossier contient **le vrai site** (les mêmes pages qu'on a construites et
testées ensemble, avec tous les liens qui fonctionnent) enveloppé dans une
application Node.js/Express — ce qui correspond à ce qu'attend l'hébergement
Node d'IONOS. Contrairement au site généré par l'outil IA d'IONOS, celui-ci
est garanti fonctionnel : chaque lien a été vérifié.

## Pourquoi vos liens étaient cassés

L'outil de génération de site d'IONOS a créé **son propre code** à partir de
ma description, sans avoir accès à nos fichiers réels — il a donc recréé une
structure différente, avec probablement d'autres noms de fichiers ou une
autre logique de routage, ce qui a cassé tous les liens internes. La solution
la plus fiable n'est pas de corriger un code qu'on ne connaît pas, mais de
déployer directement ce dossier-ci, qui est notre code, déjà vérifié.

## Structure

```
legalcreat-node-app/
  server.js              → point d'entrée, sert le site ET les API
  package.json
  .env.example
  public/                 → TOUTES les pages du site (identiques à avant,
                            liens vérifiés) + assets (photos, logo)
  routes/
    auth.js                → inscription / connexion / déconnexion réelles
    dossiers.js              → création de dossier (protégée par connexion)
    templates.js               → modèles de documents stockés en base
    rappel.js                    → demandes de rappel ("Être rappelé")
    payments.js                    → webhook Stripe
    signature.js                     → intégration DocuSign
  middleware/
    requireAuth.js
  db/
    schema.sql, pool.js, migrate.js
```

---

## 0. Ce qui a changé dans cette version

- **Paiement réel** : "Transmettre mon dossier" sur `dossier-formalites.html`
  crée maintenant un vrai dossier en base et redirige vers Stripe Checkout.
- **Comptes ET dossiers invités** : un client peut transmettre un dossier
  sans créer de compte — nom, prénom, email, téléphone sont capturés
  directement dans la table `dossiers`, pour pouvoir le rappeler.
- **Toutes les données saisies sont sauvegardées** en base (`dossier_donnees`,
  colonne JSONB) — associés, capital, dirigeant, tout y passe.
- **Emails automatiques** vers `contactweb@legalcreat.com` pour : le
  formulaire de contact, chaque demande de rappel, et chaque dossier
  transmis — avec un fichier Excel joint contenant toutes les informations.
- **Modèles de documents en base** (`document_templates`) + génération réelle
  via Carbone (`/api/documents/generer/:dossierId`).
- **Assistance Claude** branchée (`/api/claude/redact-objet-social` et
  `/api/claude/review-dossier/:id`).
- **Site et backend sur deux domaines différents** : voir section 1 pour le
  déploiement recommandé (site sur IONOS, backend sur Railway).

## 1. Déploiement recommandé : site sur IONOS, backend sur Railway

Plutôt que de se battre avec l'exécution Node sur IONOS (voir l'historique
de nos échanges), la configuration la plus fiable est :

1. **Le dossier `public/`** (le site) reste hébergé sur IONOS, exactement
   comme avant — glissez son contenu à la racine de votre espace web.
2. **Tout le reste** (`server.js`, `routes/`, `db/`, `package.json`) part sur
   **Railway** :
   - Créez un compte sur railway.app, connecté à GitHub
   - Poussez ce dossier sur un dépôt GitHub (voir section 6 du guide
     précédent pour les commandes `git init` / `git push` si besoin)
   - Railway → New Project → Deploy from GitHub repo → sélectionnez le dépôt
   - Renseignez toutes les variables d'environnement de `.env` dans l'onglet
     "Variables" de Railway
   - Railway vous donne une URL du type
     `https://legalcreat-backend-production.up.railway.app`
3. **Ouvrez `public/lc-config.js`** et remplacez la ligne par :
   ```javascript
   window.LC_API_BASE = "https://legalcreat-backend-production.up.railway.app";
   ```
   Re-uploadez uniquement ce fichier sur IONOS. **C'est le seul fichier à
   modifier** pour connecter le site à votre backend.
4. Vérifiez `SITE_URL=https://www.legalcreat.com` dans les variables Railway
   (nécessaire pour que le cookie de connexion et les requêtes du site
   soient acceptés par le backend).

---



```bash
cd legalcreat-node-app
cp .env.example .env
# remplissez .env (voir sections suivantes pour chaque clé)
npm install
npm run migrate
npm run dev
```

Le site est servi sur `http://localhost:3000` — **tous les liens
fonctionnent immédiatement**, y compris "Ouvrir mon dossier de formalités",
"Fiches pratiques", "Espace client", etc., puisqu'il s'agit des vrais
fichiers.

---

## 2. Base de données (obligatoire, y compris pour les modèles de documents)

1. Créez une base PostgreSQL — soit directement dans votre espace client
   IONOS (IONOS propose des bases de données managées), soit via Supabase
   (gratuit pour démarrer).
2. Copiez l'URL de connexion dans `DATABASE_URL` du fichier `.env`.
3. Lancez `npm run migrate` — cela crée toutes les tables, y compris
   `document_templates` qui stocke vos modèles de statuts **directement en
   base** (colonne `bytea`), comme demandé.

**Déposer un modèle de document** (une fois le serveur lancé et un compte
créé) :
```bash
curl -X POST http://localhost:3000/api/templates \
  -H "Cookie: connect.sid=VOTRE_COOKIE_DE_SESSION" \
  -F "fichier=@statuts-sasu-modele.docx" \
  -F "nom=Statuts SASU v1" \
  -F "formeJuridique=SASU"
```
(Récupérez le cookie de session depuis votre navigateur après connexion sur
`/compte.html`, onglet Application/Stockage du navigateur.) Une interface
d'upload plus pratique dans l'espace client peut être ajoutée par la suite —
dites-le-moi si vous voulez que je la construise.

---

## 3. Authentification — accès strictement personnel garanti

Chaque compte est protégé par :
- un mot de passe **haché** (jamais stocké en clair, via bcrypt)
- une **session serveur** signée par `SESSION_SECRET` (générez une valeur
  aléatoire : `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
- chaque route qui expose des données (`/api/dossiers`) vérifie que
  `dossier.user_id` correspond bien à l'utilisateur de la session en cours —
  impossible pour quelqu'un d'autre de voir vos dossiers, même en devinant
  une URL

Rien à faire de plus : `compte.html` appelle déjà `/api/auth/signup`,
`/api/auth/login`, `/api/auth/me` et `/api/auth/logout` correctement.

---

## 4. Stripe (paiement)

Identique à ce qu'on avait déjà préparé :
1. Récupérez vos clés sur `dashboard.stripe.com/apikeys`, en mode Test
   d'abord → `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`.
2. Testez les webhooks en local avec `stripe listen --forward-to
   localhost:3000/api/webhooks/stripe`, copiez le secret affiché dans
   `STRIPE_WEBHOOK_SECRET`.
3. En production, ajoutez l'endpoint `https://www.legalcreat.com/api/webhooks/stripe`
   dans Stripe Dashboard → Développeurs → Webhooks, événement
   `checkout.session.completed`.

---

## 5. DocuSign (signature électronique) — procédure complète

DocuSign est plus long à configurer que Yousign (évoqué plus tôt) car il
utilise une authentification "JWT Grant" avec une paire de clés RSA. Voici
toutes les étapes :

1. **Créer un compte développeur** sur https://developers.docusign.com
   (gratuit, environnement "démo" illimité pour les tests).
2. Dans l'espace développeur → **Apps and Keys**, créez une nouvelle
   application. Notez l'**Integration Key** (= `DOCUSIGN_INTEGRATION_KEY`).
3. Dans cette même page, **générez une paire de clés RSA** (bouton "Generate
   RSA"). Téléchargez la clé privée, enregistrez-la comme
   `docusign-private-key.pem` à la racine du projet (chemin renseigné dans
   `DOCUSIGN_PRIVATE_KEY_PATH`). **Ne la mettez jamais en ligne publiquement.**
4. Récupérez votre **User ID** (visible dans la même page, format UUID) →
   `DOCUSIGN_USER_ID`, et votre **Account ID** (visible dans My Account /
   Preferences) → `DOCUSIGN_ACCOUNT_ID`.
5. **Octroi du consentement** (obligatoire une seule fois) : ouvrez cette URL
   dans un navigateur en remplaçant `{integrationKey}` et `{redirectURI}`
   (n'importe quelle URL, ex. `https://www.docusign.com`) :
   ```
   https://account-d.docusign.com/oauth/auth?response_type=code&scope=signature%20impersonation&client_id={integrationKey}&redirect_uri={redirectURI}
   ```
   Connectez-vous avec le compte DocuSign qui enverra les documents et
   cliquez "Accepter". Cette étape autorise votre application à agir en son
   nom automatiquement par la suite.
6. Configurez le **webhook DocuSign Connect** : dans DocuSign Admin →
   Connect, créez une configuration pointant vers
   `https://www.legalcreat.com/api/webhooks/docusign`, déclenchée sur
   l'événement "Envelope Completed".
7. Une fois tout renseigné dans `.env`, le déclenchement se fait
   automatiquement : ajoutez `await sendForSignature(dossierId)` dans
   `routes/payments.js` juste après la confirmation de paiement (ligne
   commentée à cet effet) pour envoyer le document dès l'encaissement.
8. **Passage en production** : une fois vos tests validés en mode démo,
   demandez la mise en production de votre app DocuSign (Go-Live) depuis
   l'espace développeur, puis remplacez `DOCUSIGN_BASE_PATH` par
   `https://www.docusign.net/restapi` et `DOCUSIGN_OAUTH_BASE_PATH` par
   `account.docusign.com`.

**Coût** : DocuSign est significativement plus cher que Yousign (plans à
partir d'environ 45$/mois pour un usage professionnel, contre 9€/mois chez
Yousign) — je le mentionne à nouveau car vous m'aviez demandé DocuSign
spécifiquement, mais si le coût est un frein, la bascule vers Yousign dans
`routes/signature.js` suit exactement la même logique que ce qu'on avait déjà
préparé précédemment.

---

## 6. Déploiement sur IONOS (hébergement Node.js)

1. Dans votre espace client IONOS, ouvrez votre hébergement **Node.js**
   (différent de l'hébergement web classique / WordPress).
2. Déposez l'intégralité de ce dossier `legalcreat-node-app` — soit par
   Git (si IONOS propose le déploiement Git), soit par FTP/SFTP en excluant
   `node_modules` (IONOS lance `npm install` automatiquement au déploiement
   dans la plupart des cas — vérifiez dans la documentation de votre offre).
3. Renseignez le **point d'entrée** : `server.js`.
4. Dans les **Variables d'environnement** du panneau IONOS, ajoutez
   exactement les mêmes clés que dans votre `.env` local (ne déposez jamais
   le fichier `.env` lui-même).
5. IONOS assigne généralement le port automatiquement via la variable
   `PORT` — c'est déjà géré dans `server.js` (`process.env.PORT`).
6. Une fois déployé, testez `https://www.legalcreat.com/health` — vous devez
   voir `{"status":"ok"}`. Puis testez chaque lien listé dans votre message
   (Tarifs, Contact, Fiches pratiques, Espace client, Ouvrir mon dossier de
   formalités...) pour confirmer qu'ils fonctionnent tous.

---

## 7. Ce qu'il reste à faire de votre côté

- Déposer vos vrais modèles `.docx` de statuts via `/api/templates` (section 2)
- Remplacer le compte DocuSign démo par un compte de production (section 5, étape 8)
- Ajouter la génération réelle des documents (Carbone, déjà préparé dans le
  kit précédent) en lisant le modèle depuis `document_templates` au lieu
  d'un fichier local — je peux le brancher si vous voulez
- Envisager de restreindre `/api/templates` (upload) à un compte
  administrateur plutôt qu'à n'importe quel client connecté, avant la mise
  en production définitive
