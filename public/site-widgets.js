/* LegalCreat — widgets partagés : bouton "Se faire rappeler" toujours visible + recherche par mots-clés
   A inclure sur chaque page avec : <script src="site-widgets.js"></script> juste avant </body> */

(function(){

/* ---------- Index de recherche (mots-clés par page) ---------- */
const SEARCH_INDEX = [
  {title:'Accueil', url:'index.html', excerpt:"Créer une SAS, SASU, Holding ou SCI.", keywords:'accueil legalcreat sas sasu holding sci transport creation'},
  {title:'Nos offres', url:'offres.html', excerpt:'Transport, Holding, SCI : nos trois dossiers.', keywords:'offres transport holding sci vtc taxi immobilier'},
  {title:'Tarifs', url:'tarifs.html', excerpt:'Formules et tarifs par activité.', keywords:'tarifs prix formule essentielle complete premium montant'},
  {title:'Ouvrir mon dossier', url:'tunnel-projet.html', excerpt:'Trouver sa formule en deux minutes.', keywords:'tunnel devis qualification formule demarrer projet'},
  {title:'Compléter mon dossier', url:'dossier-formalites.html', excerpt:'Formulaire pour la rédaction des statuts.', keywords:'dossier formalites statuts capital associes dirigeant siege beneficiaires effectifs'},
  {title:'FAQ', url:'faq.html', excerpt:'Réponses aux questions fréquentes.', keywords:'questions frequentes faq difference delai sasu sas'},
  {title:'Contact', url:'contact.html', excerpt:'Nous contacter ou être rappelé.', keywords:'contact rappel telephone email coordonnees'},
  {title:'Espace client', url:'compte.html', excerpt:'Connexion, documents et suivi de dossier.', keywords:'compte connexion login mot de passe documents cni justificatif statuts espace client'},
  {title:'Mentions légales', url:'mentions-legales.html', excerpt:'Informations légales sur LegalCreat.', keywords:'mentions legales rgpd cgu siret rcs cookies confidentialite'},
  {title:'Fiches pratiques', url:'fiches.html', excerpt:'Comprendre chaque structure juridique.', keywords:'fiches pratiques guide sasu sas holding sci comparatif'},
  {title:'Fiche pratique — SASU', url:'fiche-sasu.html', excerpt:'Fonctionnement, avantages et limites de la SASU.', keywords:'sasu associe unique president fiche pratique'},
  {title:'Fiche pratique — SAS', url:'fiche-sas.html', excerpt:'Fonctionnement, avantages et limites de la SAS.', keywords:'sas plusieurs associes actions fiche pratique'},
  {title:'Fiche pratique — Holding', url:'fiche-holding.html', excerpt:'Structurer une holding : mécanique et intérêt.', keywords:'holding filiales mere fille fiche pratique'},
  {title:'Fiche pratique — SCI', url:'fiche-sci.html', excerpt:'Constituer une SCI pour un projet immobilier.', keywords:'sci immobiliere parts gerance fiche pratique'},
  {title:'Lexique', url:'glossaire.html', excerpt:'Les notions clés expliquées : capital, apports, IS/IR, bénéficiaire effectif...', keywords:'lexique glossaire definition capital apport is ir kbis beneficiaire effectif pacte associes sarl eurl gerant micro-entreprise modification dissolution liquidation'},
  {title:'Modification & fermeture de société', url:'offres.html#modification-fermeture', excerpt:'Transfert de siège, changement de dirigeant, dissolution-liquidation — sur devis.', keywords:'modification statutaire fermeture dissolution liquidation transfert siege changement dirigeant devis'},
  {title:'Fiche pratique — SARL / EURL', url:'fiche-sarl-eurl.html', excerpt:"L'alternative encadrée à la SAS/SASU.", keywords:'sarl eurl gerant majoritaire minoritaire fiche pratique repere'},
  {title:'Fiche pratique — Entreprise individuelle', url:'fiche-ei.html', excerpt:'Démarrer seul sans créer de société.', keywords:'entreprise individuelle ei patrimoine fiche pratique repere'},
  {title:'Fiche pratique — Auto-entrepreneur', url:'fiche-autoentrepreneur.html', excerpt:'Le régime le plus simple pour tester une activité.', keywords:'auto-entrepreneur micro-entreprise micro-social franchise tva fiche pratique repere'}
];

/* ---------- Styles ---------- */
const style = document.createElement('style');
style.textContent = `
.lc-fab-stack{position:fixed;right:18px;bottom:18px;display:flex;flex-direction:column;gap:10px;z-index:999}
.lc-fab{width:52px;height:52px;border-radius:50%;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 8px 22px rgba(11,31,58,.25)}
.lc-fab.call{background:#B8862E;color:#fff}
.lc-fab.search{background:#0B1F3A;color:#fff}
.lc-fab-label{position:fixed;right:78px;bottom:18px;background:#0B1F3A;color:#fff;font-family:Inter,Arial,sans-serif;font-size:12.5px;font-weight:600;padding:8px 12px;border-radius:3px;opacity:0;pointer-events:none;transition:opacity .15s;white-space:nowrap}
.lc-fab-stack:hover .lc-fab-label{opacity:1}
.lc-overlay{position:fixed;inset:0;background:rgba(11,31,58,.55);display:none;align-items:flex-start;justify-content:center;z-index:1000;padding:8vh 16px}
.lc-overlay.show{display:flex}
.lc-modal{background:#FBF9F4;border-radius:6px;max-width:480px;width:100%;padding:26px;font-family:Inter,Arial,sans-serif;color:#0B1F3A;max-height:80vh;overflow:auto}
.lc-modal h3{font-family:'Fraunces',Georgia,serif;margin:0 0 6px;font-size:21px}
.lc-modal p.sub{color:#4B5A70;font-size:13.5px;margin:0 0 18px}
.lc-modal label{display:block;font-size:12.5px;font-weight:600;margin:12px 0 5px}
.lc-modal input,.lc-modal select{width:100%;padding:10px 11px;border:1px solid #E3E0D4;border-radius:3px;font-size:14px;font-family:Inter}
.lc-slots{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}
.lc-slot{padding:10px;border:1px solid #E3E0D4;border-radius:3px;text-align:center;font-size:13px;cursor:pointer;background:#fff}
.lc-slot.picked{background:#0B1F3A;color:#fff;border-color:#0B1F3A}
.lc-modal .lc-btn{margin-top:18px;width:100%;padding:13px;border:none;border-radius:3px;background:#0B1F3A;color:#fff;font-weight:600;font-size:14.5px;cursor:pointer}
.lc-close{position:absolute;top:18px;right:20px;background:none;border:none;font-size:20px;cursor:pointer;color:#4B5A70}
.lc-modal{position:relative}
.lc-confirm{background:#eef6f0;border:1px solid #3A6B52;color:#20402f;padding:12px 14px;border-radius:4px;font-size:13.5px;margin-top:14px;display:none}
.lc-search-input{width:100%;padding:13px 14px;border:1px solid #E3E0D4;border-radius:3px;font-size:15px;font-family:Inter}
.lc-results{margin-top:14px;display:flex;flex-direction:column;gap:8px}
.lc-result{display:block;text-decoration:none;color:#0B1F3A;border:1px solid #E3E0D4;border-radius:4px;padding:12px 14px}
.lc-result:hover{border-color:#B8862E}
.lc-result b{font-family:'Fraunces',Georgia,serif;font-weight:600;font-size:15px;display:block;margin-bottom:2px}
.lc-result span{font-size:12.5px;color:#4B5A70}
.lc-empty{color:#4B5A70;font-size:13.5px;margin-top:14px}
`;
document.head.appendChild(style);

/* ---------- Boutons flottants ---------- */
const stack = document.createElement('div');
stack.className = 'lc-fab-stack';
stack.innerHTML = `
  <button class="lc-fab search" id="lcSearchOpen" aria-label="Rechercher">🔍</button>
  <button class="lc-fab call" id="lcCallOpen" aria-label="Se faire rappeler">📞</button>
`;
document.body.appendChild(stack);

/* ---------- Modale : se faire rappeler ---------- */
const callOverlay = document.createElement('div');
callOverlay.className = 'lc-overlay';
callOverlay.id = 'lcCallOverlay';
callOverlay.innerHTML = `
  <div class="lc-modal">
    <button class="lc-close" id="lcCallClose">✕</button>
    <h3>Être rappelé par un expert</h3>
    <p class="sub">Choisissez un créneau, nous vous appelons à l'heure indiquée.</p>
    <label>Nom complet</label><input id="lcName" placeholder="Votre nom" />
    <label>Email</label><input id="lcEmail" type="email" placeholder="vous@exemple.fr" />
    <label>Téléphone</label><input id="lcPhone" type="tel" placeholder="06 12 34 56 78" />
    <label>Créneau souhaité</label>
    <div class="lc-slots" id="lcSlots"></div>
    <button class="lc-btn" id="lcConfirm">Réserver ce créneau →</button>
    <div class="lc-confirm" id="lcConfirmMsg"></div>
    <p style="font-size:11.5px;color:#4B5A70;margin-top:14px">Démo — pour un agenda réellement synchronisé, ce module peut être remplacé par une intégration Calendly.</p>
  </div>
`;
document.body.appendChild(callOverlay);

function buildSlots(){
  const days = ['Demain','Après-demain','Jeudi','Vendredi'];
  const hours = ['9h–10h','11h–12h','14h–15h','16h–17h'];
  const wrap = document.getElementById('lcSlots');
  wrap.innerHTML = '';
  let picked = null;
  days.slice(0,2).forEach(d=>{
    hours.slice(0,2).forEach(h=>{
      const b = document.createElement('div');
      b.className = 'lc-slot';
      b.textContent = d+' · '+h;
      b.onclick = ()=>{ document.querySelectorAll('.lc-slot').forEach(s=>s.classList.remove('picked')); b.classList.add('picked'); picked = b.textContent; };
      wrap.appendChild(b);
    });
  });
}

document.getElementById('lcCallOpen').onclick = ()=>{ buildSlots(); document.getElementById('lcConfirmMsg').style.display='none'; callOverlay.classList.add('show'); };
document.getElementById('lcCallClose').onclick = ()=> callOverlay.classList.remove('show');
callOverlay.addEventListener('click', (e)=>{ if(e.target===callOverlay) callOverlay.classList.remove('show'); });
document.getElementById('lcConfirm').onclick = async ()=>{
  const slot = document.querySelector('.lc-slot.picked');
  const msg = document.getElementById('lcConfirmMsg');
  const name = document.getElementById('lcName').value;
  const emailVal = document.getElementById('lcEmail').value;
  const phone = document.getElementById('lcPhone').value;
  if(!slot){ msg.style.display='block'; msg.style.background='#fbeaea'; msg.style.borderColor='#a33'; msg.style.color='#7a2222'; msg.textContent='Choisissez un créneau avant de valider.'; return; }
  if(!name || !phone){ msg.style.display='block'; msg.style.background='#fbeaea'; msg.style.borderColor='#a33'; msg.style.color='#7a2222'; msg.textContent='Merci de renseigner votre nom et votre téléphone.'; return; }
  try{
    const res = await fetch((window.LC_API_BASE||'')+'/api/rappel', {
      method:'POST', headers:{'Content-Type':'application/json'}, credentials:'include',
      body: JSON.stringify({ nom:name, email:emailVal, telephone:phone, creneau:slot.textContent })
    });
    if(!res.ok) throw new Error('fail');
    msg.style.display='block'; msg.style.background='#eef6f0'; msg.style.borderColor='#3A6B52'; msg.style.color='#20402f';
    msg.textContent = 'Rappel confirmé — '+slot.textContent+'. Vous recevrez un SMS de rappel.';
  } catch(e){
    msg.style.display='block'; msg.style.background='#fbeaea'; msg.style.borderColor='#a33'; msg.style.color='#7a2222';
    msg.textContent = "Erreur d'envoi — réessayez, ou contactez-nous directement.";
  }
};

/* ---------- Overlay recherche ---------- */
const searchOverlay = document.createElement('div');
searchOverlay.className = 'lc-overlay';
searchOverlay.id = 'lcSearchOverlay';
searchOverlay.innerHTML = `
  <div class="lc-modal" style="max-width:560px">
    <button class="lc-close" id="lcSearchClose">✕</button>
    <h3>Rechercher sur LegalCreat</h3>
    <p class="sub">Tapez un mot-clé : SASU, capital, bénéficiaire effectif, rappel...</p>
    <input class="lc-search-input" id="lcSearchInput" placeholder="Rechercher..." autocomplete="off" />
    <div class="lc-results" id="lcResults"></div>
  </div>
`;
document.body.appendChild(searchOverlay);

function runSearch(q){
  const results = document.getElementById('lcResults');
  q = q.trim().toLowerCase();
  if(!q){ results.innerHTML=''; return; }
  const hits = SEARCH_INDEX.filter(p => (p.title+' '+p.excerpt+' '+p.keywords).toLowerCase().includes(q));
  results.innerHTML = hits.length
    ? hits.map(p=>`<a class="lc-result" href="${p.url}"><b>${p.title}</b><span>${p.excerpt}</span></a>`).join('')
    : '<p class="lc-empty">Aucun résultat. Essayez « SASU », « capital » ou « tarifs ».</p>';
}
document.getElementById('lcSearchOpen').onclick = ()=>{ searchOverlay.classList.add('show'); document.getElementById('lcSearchInput').value=''; document.getElementById('lcResults').innerHTML=''; setTimeout(()=>document.getElementById('lcSearchInput').focus(),50); };
document.getElementById('lcSearchClose').onclick = ()=> searchOverlay.classList.remove('show');
searchOverlay.addEventListener('click',(e)=>{ if(e.target===searchOverlay) searchOverlay.classList.remove('show'); });
document.getElementById('lcSearchInput').addEventListener('input', (e)=> runSearch(e.target.value));
document.addEventListener('keydown', (e)=>{ if(e.key==='Escape'){ callOverlay.classList.remove('show'); searchOverlay.classList.remove('show'); } });

})();
