import express from 'express';
import Stripe from 'stripe';
import { pool } from '../db/pool.js';
import { notifierParEmail } from './email.js';

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const AUTONOME_PAR_FORME = {
  Transport: 24900, Holding: 34900, SCI: 22900, SARL: 27900, EURL: 27900,
  EI: 6000, AutoEntrepreneur: 6000
};
const PRICES = { accompagne: 54900, premium: 89000 };

function makeReference(formeJuridique) {
  const prefix = (formeJuridique || 'XX').slice(0, 2).toUpperCase();
  return `LC-${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function flatten(obj, prefix = '') {
  const out = {};
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(out, flatten(value, path));
    } else if (Array.isArray(value)) {
      out[path] = JSON.stringify(value);
    } else {
      out[path] = value;
    }
  }
  return out;
}

// POST /api/dossiers
// Fonctionne QUE le client ait un compte ou non : s'il est connecté, le
// dossier est rattaché à son compte ; sinon, on capture au minimum
// nom/prénom/email/téléphone directement, pour pouvoir le rappeler.
router.post('/', async (req, res) => {
  try {
    const { nom, prenom, email, telephone, formeJuridique, formule, donnees } = req.body;

    if (!formeJuridique || !formule) {
      return res.status(400).json({ error: 'formeJuridique et formule sont requis.' });
    }
    if (!req.session.userId && (!nom || !email || !telephone)) {
      return res.status(400).json({ error: 'Sans compte, nom, email et téléphone sont requis pour vous recontacter.' });
    }

    const montant = formule === 'autonome'
      ? (AUTONOME_PAR_FORME[formeJuridique] ?? 24900)
      : PRICES[formule];
    if (montant === undefined) return res.status(400).json({ error: 'Formule inconnue.' });

    const reference = makeReference(formeJuridique);
    const { rows } = await pool.query(
      `INSERT INTO dossiers (user_id, nom, prenom, email, telephone, forme_juridique, formule, statut, montant_centimes, reference)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'en_attente_paiement',$8,$9) RETURNING id`,
      [req.session.userId || null, nom || null, prenom || null, email || null, telephone || null, formeJuridique, formule, montant, reference]
    );
    const dossierId = rows[0].id;

    await pool.query(`INSERT INTO dossier_donnees (dossier_id, donnees) VALUES ($1,$2)`, [dossierId, donnees || {}]);

    const lignesDonnees = Object.entries(flatten(donnees || {}));
    await notifierParEmail({
      sujet: `Nouveau dossier transmis — ${reference}`,
      titreExcel: `Dossier ${reference}`,
      texteIntro: `Nouveau dossier ${formeJuridique} (formule ${formule}).`,
      lignes: [
        ['Référence', reference], ['Nom', nom], ['Prénom', prenom],
        ['Email', email], ['Téléphone', telephone], ['Forme juridique', formeJuridique],
        ['Formule', formule], ['Montant', (montant / 100) + ' €'],
        ...lignesDonnees
      ]
    });

    if (montant === 0) {
      await pool.query(`UPDATE dossiers SET statut='paye', updated_at=now() WHERE id=$1`, [dossierId]);
      return res.json({ dossierId, reference, checkoutUrl: null, free: true });
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      customer_email: email || undefined,
      line_items: [{
        price_data: {
          currency: 'eur',
          product_data: { name: `Dossier ${formeJuridique} — formule ${formule}`, description: `Référence ${reference}` },
          unit_amount: montant
        },
        quantity: 1
      }],
      metadata: { dossierId, reference },
      success_url: `${process.env.PUBLIC_URL}/merci.html?dossier=${reference}`,
      cancel_url: `${process.env.PUBLIC_URL}/tarifs.html`
    });

    await pool.query(
      `INSERT INTO paiements (dossier_id, stripe_session_id, montant_centimes, statut) VALUES ($1,$2,$3,'en_attente')`,
      [dossierId, session.id, montant]
    );

    res.json({ dossierId, reference, checkoutUrl: session.url });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la création du dossier.' });
  }
});

// GET /api/dossiers — uniquement pour un compte connecté
router.get('/', async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Non connecté.' });
  const { rows } = await pool.query(
    `SELECT id, reference, statut, forme_juridique, formule, created_at FROM dossiers WHERE user_id=$1 ORDER BY created_at DESC`,
    [req.session.userId]
  );
  res.json({ dossiers: rows });
});

export default router;
