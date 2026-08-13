import express from 'express';
import Stripe from 'stripe';
import { pool } from '../db/pool.js';

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// IMPORTANT : montée avec express.raw() dans server.js pour cette route précise,
// avant express.json() global — nécessaire pour vérifier la signature Stripe.
router.post('/stripe', async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Signature webhook Stripe invalide :', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const dossierId = session.metadata.dossierId;
    await pool.query(`UPDATE paiements SET statut='paye', paid_at=now() WHERE stripe_session_id=$1`, [session.id]);
    await pool.query(`UPDATE dossiers SET statut='paye', updated_at=now() WHERE id=$1`, [dossierId]);
    console.log(`✅ Paiement confirmé — dossier ${dossierId}`);
    // C'est ici que vous pourriez déclencher automatiquement l'envoi en signature
    // DocuSign (voir routes/signature.js -> sendForSignature(dossierId))
  }

  res.json({ received: true });
});

export default router;
