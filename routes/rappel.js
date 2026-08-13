import express from 'express';
import { pool } from '../db/pool.js';
import { notifierParEmail } from './email.js';

const router = express.Router();

// POST /api/rappel — appelée par le bouton flottant "Se faire rappeler"
router.post('/', async (req, res) => {
  try {
    const { nom, prenom, email, telephone, creneau } = req.body;
    if (!nom || !telephone) return res.status(400).json({ error: 'Nom et téléphone requis.' });

    await pool.query(
      `INSERT INTO demandes_rappel (nom, prenom, email, telephone, creneau) VALUES ($1,$2,$3,$4,$5)`,
      [nom, prenom || null, email || null, telephone, creneau || null]
    );

    await notifierParEmail({
      sujet: `Nouvelle demande de rappel — ${nom}`,
      titreExcel: 'Demande de rappel',
      texteIntro: 'Un client souhaite être rappelé.',
      lignes: [
        ['Nom', nom], ['Prénom', prenom], ['Email', email],
        ['Téléphone', telephone], ['Créneau souhaité', creneau]
      ]
    });

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de l'enregistrement de la demande." });
  }
});

export default router;
