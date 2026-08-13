import nodemailer from 'nodemailer';
import ExcelJS from 'exceljs';

// Configuration SMTP générique — fonctionne avec les identifiants de votre
// messagerie IONOS (contactweb@legalcreat.com), ou avec Brevo/Resend/Gmail
// si vous préférez un service dédié à l'envoi transactionnel.
// Récupérez vos identifiants SMTP IONOS dans : Espace client IONOS > Emails
// > [votre adresse] > Paramètres du client de messagerie.
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,          // ex: smtp.ionos.fr
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_PORT === '465',
  auth: {
    user: process.env.SMTP_USER,        // ex: contactweb@legalcreat.com
    pass: process.env.SMTP_PASSWORD
  }
});

const DEST = process.env.NOTIFICATION_EMAIL || 'contactweb@legalcreat.com';

// Génère un classeur Excel à partir d'un objet simple {champ: valeur}
async function buildExcelBuffer(titre, lignes) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(titre.slice(0, 30));
  sheet.columns = [
    { header: 'Champ', key: 'champ', width: 32 },
    { header: 'Valeur', key: 'valeur', width: 60 }
  ];
  lignes.forEach(([champ, valeur]) => sheet.addRow({ champ, valeur: valeur ?? '' }));
  sheet.getRow(1).font = { bold: true };
  return workbook.xlsx.writeBuffer();
}

// Envoie une notification par email avec un Excel en pièce jointe.
// Utilisée par le formulaire de contact, les demandes de rappel, et les
// dossiers transmis (avec ou sans compte client).
export async function notifierParEmail({ sujet, titreExcel, lignes, texteIntro }) {
  try {
    const buffer = await buildExcelBuffer(titreExcel, lignes);
    const texteBrut = lignes.map(([k, v]) => `${k} : ${v ?? '—'}`).join('\n');

    await transporter.sendMail({
      from: `"LegalCreat — Site" <${process.env.SMTP_USER}>`,
      to: DEST,
      subject: sujet,
      text: `${texteIntro}\n\n${texteBrut}`,
      attachments: [{
        filename: `${titreExcel.replace(/\s+/g, '-')}.xlsx`,
        content: buffer,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      }]
    });
  } catch (err) {
    // On ne bloque jamais la réponse au client si l'email échoue — on log
    // seulement, la donnée est de toute façon déjà sauvegardée en base.
    console.error('Erreur envoi email de notification :', err.message);
  }
}
