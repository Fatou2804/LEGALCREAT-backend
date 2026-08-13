import express from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db/pool.js';

const router = express.Router();

// POST /api/auth/signup
router.post('/signup', async (req, res) => {
  try {
    const { email, password, nomComplet } = req.body;
    if (!email || !password || password.length < 8) {
      return res.status(400).json({ error: 'Email et mot de passe (8 caractères minimum) requis.' });
    }
    const existing = await pool.query('SELECT id FROM users WHERE email=$1', [email.toLowerCase()]);
    if (existing.rows.length) {
      return res.status(409).json({ error: 'Un compte existe déjà avec cet email.' });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const { rows } = await pool.query(
      `INSERT INTO users (email, password_hash, nom_complet) VALUES ($1,$2,$3) RETURNING id, email, nom_complet`,
      [email.toLowerCase(), passwordHash, nomComplet || null]
    );
    req.session.userId = rows[0].id; // connecte automatiquement après inscription
    res.json({ user: { id: rows[0].id, email: rows[0].email, nomComplet: rows[0].nom_complet } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de la création du compte." });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email et mot de passe requis.' });

    const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [email.toLowerCase()]);
    if (!rows.length) return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });

    // Régénère l'ID de session à chaque connexion (bonne pratique de sécurité,
    // évite la fixation de session)
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ error: 'Erreur de session.' });
      req.session.userId = user.id;
      res.json({ user: { id: user.id, email: user.email, nomComplet: user.nom_complet } });
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la connexion.' });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

// GET /api/auth/me — vérifie si une session valide existe (utilisé par compte.html au chargement)
router.get('/me', async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Non connecté.' });
  const { rows } = await pool.query('SELECT id, email, nom_complet FROM users WHERE id=$1', [req.session.userId]);
  if (!rows.length) return res.status(401).json({ error: 'Non connecté.' });
  res.json({ user: { id: rows[0].id, email: rows[0].email, nomComplet: rows[0].nom_complet } });
});

export default router;
