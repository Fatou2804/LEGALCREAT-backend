import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import cors from 'cors';

import { pool } from './db/pool.js';
import authRouter from './routes/auth.js';
import dossiersRouter from './routes/dossiers.js';
import templatesRouter from './routes/templates.js';
import rappelRouter from './routes/rappel.js';
import contactRouter from './routes/contact.js';
import documentsRouter from './routes/documents.js';
import claudeRouter from './routes/claude.js';
import stripeWebhookRouter from './routes/payments.js';
import docusignRouter from './routes/signature.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// --- CORS : le site vitrine (IONOS, www.legalcreat.com) et ce backend
// (Railway ou autre) sont sur des domaines différents. `credentials: true`
// est nécessaire pour que le cookie de session (connexion client) soit
// accepté d'un domaine à l'autre.
app.use(cors({
  origin: process.env.SITE_URL || 'https://www.legalcreat.com',
  credentials: true
}));

// Webhook Stripe : corps BRUT requis pour vérifier la signature — monté
// AVANT express.json() global.
app.use('/api/webhooks/stripe', express.raw({ type: 'application/json' }));
app.use('/api/webhooks', stripeWebhookRouter);

app.use(express.json());

const PgSession = connectPgSimple(session);
app.use(session({
  store: new PgSession({ pool, createTableIfMissing: true }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    // 'none' est nécessaire pour un cookie envoyé entre deux domaines
    // différents (site sur IONOS, API sur Railway) — exige HTTPS des deux côtés.
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000
  }
}));

// Sert aussi le site directement si vous hébergez tout au même endroit
// (utile en local pour tout tester d'un coup avec `npm run dev`).
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', authRouter);
app.use('/api/dossiers', dossiersRouter);
app.use('/api/templates', templatesRouter);
app.use('/api/rappel', rappelRouter);
app.use('/api/contact', contactRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/claude', claudeRouter);
app.use('/api/webhooks', docusignRouter);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`LegalCreat backend démarré sur le port ${port}`));
