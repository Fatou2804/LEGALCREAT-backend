import express from 'express';
import fs from 'fs';
import docusign from 'docusign-esign';
import { pool } from '../db/pool.js';

const router = express.Router();

// ---------- Authentification DocuSign (JWT Grant) ----------
// Voir README.md section DocuSign pour la procédure complète de configuration
// (compte développeur, clé d'intégration, génération de la paire de clés RSA,
// octroi du consentement). Une fois configuré, cette fonction obtient
// automatiquement un jeton d'accès valide sans intervention manuelle.
async function getDocusignAccessToken() {
  const apiClient = new docusign.ApiClient();
  apiClient.setOAuthBasePath(process.env.DOCUSIGN_OAUTH_BASE_PATH); // account-d.docusign.com en mode démo

  const privateKey = fs.readFileSync(process.env.DOCUSIGN_PRIVATE_KEY_PATH);

  const results = await apiClient.requestJWTUserToken(
    process.env.DOCUSIGN_INTEGRATION_KEY,
    process.env.DOCUSIGN_USER_ID,
    ['signature', 'impersonation'],
    privateKey,
    3600
  );
  return results.body.access_token;
}

function getApiClient(accessToken) {
  const apiClient = new docusign.ApiClient();
  apiClient.setBasePath(process.env.DOCUSIGN_BASE_PATH); // https://demo.docusign.net/restapi en mode démo
  apiClient.addDefaultHeader('Authorization', 'Bearer ' + accessToken);
  return apiClient;
}

// Appelée après confirmation du paiement (routes/payments.js) pour envoyer le
// document complet en signature au client.
export async function sendForSignature(dossierId) {
  const { rows } = await pool.query(
    `SELECT u.email, u.nom_complet, d.reference, doc.id AS document_id, doc.chemin_complet
     FROM dossiers d
     JOIN users u ON u.id = d.user_id
     JOIN documents doc ON doc.dossier_id = d.id
     WHERE d.id = $1`,
    [dossierId]
  );
  if (!rows.length) throw new Error('Dossier ou document introuvable pour signature.');
  const { email, nom_complet, reference, document_id, chemin_complet } = rows[0];

  const accessToken = await getDocusignAccessToken();
  const apiClient = getApiClient(accessToken);
  const envelopesApi = new docusign.EnvelopesApi(apiClient);

  const documentBase64 = fs.readFileSync(chemin_complet).toString('base64');

  const envelopeDefinition = {
    emailSubject: `Statuts à signer — Dossier ${reference}`,
    documents: [{
      documentBase64,
      name: 'Statuts.pdf',
      fileExtension: 'pdf',
      documentId: '1'
    }],
    recipients: {
      signers: [{
        email,
        name: nom_complet || email,
        recipientId: '1',
        routingOrder: '1',
        tabs: {
          signHereTabs: [{ documentId: '1', pageNumber: '1', xPosition: '100', yPosition: '700' }]
        }
      }]
    },
    status: 'sent' // envoie immédiatement l'email de signature au client
  };

  const result = await envelopesApi.createEnvelope(process.env.DOCUSIGN_ACCOUNT_ID, { envelopeDefinition });

  await pool.query(
    `UPDATE documents SET docusign_envelope_id=$1, statut_signature='envoye' WHERE id=$2`,
    [result.envelopeId, document_id]
  );
  await pool.query(`UPDATE dossiers SET statut='envoye_signature', updated_at=now() WHERE id=$1`, [dossierId]);

  return result.envelopeId;
}

// Webhook DocuSign Connect — configuré dans DocuSign Admin > Connect
// (voir README.md). Reçoit une notification à chaque changement de statut
// d'enveloppe, notamment la complétion de signature.
router.post('/docusign', express.json(), async (req, res) => {
  const event = req.body;
  const envelopeId = event?.data?.envelopeId;
  const status = event?.event; // ex: 'envelope-completed'

  if (envelopeId && status === 'envelope-completed') {
    await pool.query(`UPDATE documents SET statut_signature='signe' WHERE docusign_envelope_id=$1`, [envelopeId]);
    await pool.query(
      `UPDATE dossiers SET statut='signe', updated_at=now()
       WHERE id = (SELECT dossier_id FROM documents WHERE docusign_envelope_id=$1)`,
      [envelopeId]
    );
    console.log(`✅ Signature DocuSign complétée — enveloppe ${envelopeId}`);
  }

  res.json({ received: true });
});

export default router;
