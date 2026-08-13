import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { v4 as uuid } from 'uuid';
import carbone from 'carbone';
import { pool } from '../db/pool.js';

const router = express.Router();

// POST /api/documents/generer/:dossierId
// Récupère le modèle .docx correspondant à la forme juridique du dossier
// (stocké en base, table document_templates) et le fusionne avec toutes les
// données saisies par le client (dossier_donnees) pour produire le document
// final. C'est le "connecteur base de données de modèles" demandé.
router.post('/generer/:dossierId', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT d.forme_juridique, dd.donnees
       FROM dossiers d JOIN dossier_donnees dd ON dd.dossier_id = d.id
       WHERE d.id = $1`,
      [req.params.dossierId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Dossier introuvable.' });
    const { forme_juridique, donnees } = rows[0];

    const { rows: templateRows } = await pool.query(
      `SELECT id, contenu FROM document_templates
       WHERE forme_juridique=$1 AND actif=true ORDER BY uploaded_at DESC LIMIT 1`,
      [forme_juridique]
    );
    if (!templateRows.length) {
      return res.status(404).json({ error: `Aucun modèle actif pour la forme ${forme_juridique}. Déposez-en un via /api/templates.` });
    }

    // Carbone a besoin d'un fichier sur disque : on écrit le modèle (venu de
    // la base) dans un fichier temporaire, on génère, puis on nettoie.
    const tmpTemplate = path.join(os.tmpdir(), `modele-${uuid()}.docx`);
    fs.writeFileSync(tmpTemplate, templateRows[0].contenu);

    carbone.render(tmpTemplate, donnees, async (err, result) => {
      fs.unlinkSync(tmpTemplate);
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'Erreur lors de la génération du document.' });
      }
      await pool.query(
        `INSERT INTO documents (dossier_id, template_id, type, statut_signature) VALUES ($1,$2,'statuts','non_envoye')`,
        [req.params.dossierId, templateRows[0].id]
      );
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', 'attachment; filename="statuts-genere.docx"');
      res.send(result);
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la génération du document.' });
  }
});

export default router;
