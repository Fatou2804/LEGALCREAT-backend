import express from 'express';
import multer from 'multer';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// POST /api/templates — dépose un nouveau modèle de document (ex: statuts-sasu-modele.docx)
// Protégé par connexion pour l'instant ; en production, restreignez ceci à un compte
// administrateur plutôt qu'à n'importe quel client connecté (ajoutez un champ "role"
// sur la table users et vérifiez role='admin' ici).
router.post('/', requireAuth, upload.single('fichier'), async (req, res) => {
  try {
    const { nom, formeJuridique, typeDocument } = req.body;
    if (!req.file || !nom || !formeJuridique) {
      return res.status(400).json({ error: 'fichier, nom et formeJuridique sont requis.' });
    }
    const { rows } = await pool.query(
      `INSERT INTO document_templates (nom, forme_juridique, type_document, contenu, mime_type)
       VALUES ($1,$2,$3,$4,$5) RETURNING id, nom, forme_juridique, uploaded_at`,
      [nom, formeJuridique, typeDocument || 'statuts', req.file.buffer, req.file.mimetype]
    );
    res.json({ template: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de l'enregistrement du modèle." });
  }
});

// GET /api/templates — liste des modèles disponibles (sans le contenu binaire, pour rester léger)
router.get('/', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, nom, forme_juridique, type_document, version, actif, uploaded_at
     FROM document_templates WHERE actif=true ORDER BY forme_juridique, uploaded_at DESC`
  );
  res.json({ templates: rows });
});

// GET /api/templates/:id/fichier — télécharge le modèle
router.get('/:id/fichier', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT nom, contenu, mime_type FROM document_templates WHERE id=$1`,
    [req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Modèle introuvable.' });
  const { nom, contenu, mime_type } = rows[0];
  res.setHeader('Content-Type', mime_type);
  res.setHeader('Content-Disposition', `attachment; filename="${nom}.docx"`);
  res.send(contenu);
});

export default router;
