import express from 'express';
import { pool } from '../db/pool.js';
import { notifierParEmail } from './email.js';

const router = express.Router();

// POST /api/contact
router.post('/', async (req, res) => {
  try {
    const { nom, email, telephone, besoin, message } = req.body;
    if (!nom || !email) return res.status(400).json({ error: 'Nom et email requis.' });

    await pool.query(
      `INSERT INTO contacts (nom, email, telephone, besoin, message) VALUES ($1,$2,$3,$4,$5)`,
      [nom, email, telephone || null, besoin || null, message || null]
    );

    await notifierParEmail({
      sujet: `Nouveau message de contact — ${nom}`,
      titreExcel: 'Contact',
      texteIntro: 'Nouveau message reçu depuis le formulaire de contact du site.',
      lignes: [
        ['Nom', nom], ['Email', email], ['Téléphone', telephone],
        ['Besoin', besoin], ['Message', message]
      ]
    });

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de l'envoi du message." });
  }
});

export default router;
