-- Schéma PostgreSQL — LegalCreat (site + espace client + dossiers + modèles)
-- Exécuté par npm run migrate (voir db/migrate.js)

CREATE EXTENSION IF NOT EXISTS pgcrypto; -- pour gen_random_uuid()

-- Comptes clients : un compte n'est visible/modifiable que par son propriétaire,
-- garanti par le mot de passe haché + la session serveur (voir routes/auth.js).
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  nom_complet TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Table utilisée automatiquement par connect-pg-simple pour stocker les sessions
-- (créée par la librairie elle-même au démarrage si absente — laissée ici pour référence)
-- CREATE TABLE "session" (...);

CREATE TABLE IF NOT EXISTS dossiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE, -- NULL si le client n'a pas de compte
  nom TEXT,
  prenom TEXT,
  email TEXT,
  telephone TEXT,
  forme_juridique TEXT NOT NULL,
  formule TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'brouillon',
  -- brouillon -> en_attente_paiement -> paye -> document_genere -> envoye_signature -> signe
  montant_centimes INTEGER NOT NULL,
  reference TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom TEXT NOT NULL,
  email TEXT NOT NULL,
  telephone TEXT,
  besoin TEXT,
  message TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dossier_donnees (
  dossier_id UUID PRIMARY KEY REFERENCES dossiers(id) ON DELETE CASCADE,
  donnees JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- Modèles de documents stockés directement en base (bytea), comme demandé.
-- Adapté à des fichiers .docx de quelques centaines de Ko. Pour des volumes
-- plus importants ou beaucoup de modèles, un stockage objet (S3/Scaleway) avec
-- juste le chemin en base serait plus performant — mais Postgres convient très
-- bien à ce stade.
CREATE TABLE IF NOT EXISTS document_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom TEXT NOT NULL,                 -- ex: "Statuts SASU v2"
  forme_juridique TEXT NOT NULL,     -- SASU, SAS, SARL, EURL, SCI, Holding, EI, AutoEntrepreneur
  type_document TEXT NOT NULL DEFAULT 'statuts', -- statuts, pv_nomination, attestation...
  contenu BYTEA NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  version INTEGER NOT NULL DEFAULT 1,
  actif BOOLEAN NOT NULL DEFAULT true,
  uploaded_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id UUID REFERENCES dossiers(id) ON DELETE CASCADE,
  template_id UUID REFERENCES document_templates(id),
  type TEXT NOT NULL,
  chemin_complet TEXT,
  chemin_apercu TEXT,
  docusign_envelope_id TEXT,
  statut_signature TEXT DEFAULT 'non_envoye', -- non_envoye, envoye, signe
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS paiements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id UUID REFERENCES dossiers(id) ON DELETE CASCADE,
  stripe_session_id TEXT UNIQUE NOT NULL,
  montant_centimes INTEGER NOT NULL,
  statut TEXT NOT NULL DEFAULT 'en_attente',
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Demandes de rappel ("Être rappelé par un expert")
CREATE TABLE IF NOT EXISTS demandes_rappel (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom TEXT NOT NULL,
  prenom TEXT,
  email TEXT,
  telephone TEXT NOT NULL,
  creneau TEXT,
  dossier_id UUID REFERENCES dossiers(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dossiers_user ON dossiers(user_id);
CREATE INDEX IF NOT EXISTS idx_dossiers_statut ON dossiers(statut);
CREATE INDEX IF NOT EXISTS idx_templates_forme ON document_templates(forme_juridique, actif);
