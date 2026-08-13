// Protège une route : bloque tout appel sans session valide.
// Utilisé sur toutes les routes qui exposent des données propres à un client
// (ses dossiers, ses documents) pour garantir qu'un compte n'est visible
// que par la personne qui l'a créé et qui est connectée avec le bon mot de passe.
export function requireAuth(req, res, next) {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'Non connecté. Merci de vous authentifier.' });
  }
  next();
}
