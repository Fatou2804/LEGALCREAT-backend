import express from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { pool } from '../db/pool.js';

const router = express.Router();
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// POST /api/claude/redact-objet-social — { description: "..." }
// Renvoie une PROPOSITION de clause, à relire avant intégration au modèle.
router.post('/redact-objet-social', async (req, res) => {
  try {
    const { description } = req.body;
    if (!description) return res.status(400).json({ error: 'description requise.' });
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 400,
      messages: [{
        role: 'user',
        content: `Rédige une clause d'objet social pour des statuts de société française, à partir de cette description client. Reste factuel, n'invente aucune activité non mentionnée ou clairement impliquée. Réponds uniquement avec le texte de la clause.\n\nDescription : "${description}"`
      }]
    });
    const clause = message.content.map(b => b.type === 'text' ? b.text : '').join('');
    res.json({ clause, warning: 'Proposition IA — à relire avant intégration au document final.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la génération.' });
  }
});

// POST /api/claude/review-dossier/:dossierId — relit les données avant génération
router.post('/review-dossier/:dossierId', async (req, res) => {
  try {
    const { rows } = await pool.query(`SELECT donnees FROM dossier_donnees WHERE dossier_id=$1`, [req.params.dossierId]);
    if (!rows.length) return res.status(404).json({ error: 'Dossier introuvable.' });
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 500,
      messages: [{
        role: 'user',
        content: `Relis ces données d'un dossier de création de société française. Signale UNIQUEMENT les incohérences concrètes (associé marié en communauté sans mention du conjoint, somme des % de détention ≠ 100%, bénéficiaire effectif >25% non signalé, déclaration du dirigeant non cochée). Si tout est cohérent, réponds "Aucune incohérence détectée."\n\n${JSON.stringify(rows[0].donnees, null, 2)}`
      }]
    });
    res.json({ review: message.content.map(b => b.type === 'text' ? b.text : '').join('') });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la relecture.' });
  }
});

export default router;
