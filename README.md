# PROMOS.

Radar personnel des promos streetwear : cinq boutiques comparées, prix vérifié taille par taille,
historique du plus bas vu, alertes et veille locales. Site statique (HTML, CSS, JavaScript sans
dépendance), données collectées chaque heure par GitHub Actions et publiées sur GitHub Pages.

- Site : https://acajoux1.github.io/promos-streetwear/
- Méthode de calcul : `methode.html` · État des collectes : `etat.html`

## Structure

- `index.html`, `style.css` : la page. `app.js` porte l’état, les filtres, la recherche et le
  démarrage ; `app-accueil.js` l’accueil éditorial, les cartes et la grille ; `app-fiche.js` la fiche
  produit (tailles et prix, historique, comparateur, partage).
- `veille.js` : notifications locales (alertes, seuils, retours en stock), sans serveur ; sur une
  application installée, le service worker les contrôle aussi en arrière-plan quand le navigateur
  le permet.
- `veille-moteur.js` : le calcul commun des deux alertes chiffrées (seuil atteint, retour en stock),
  chargé par la page comme par le service worker pour qu’ils signalent la même chose.
- `sw.js`, `manifest.json` : service worker et installation en PWA.
- `boutiques.json` : les sources (nom, type, collection soldée, préfixe produit). En ajouter une
  suffit : le scraper et le canari la prennent en compte.
- `promo/` : le paquet des modules (collecte, données, site, contrôles). Il s'exécute depuis la
  racine du dépôt, par exemple `python3 -m promo.pipeline`.
- `promo/pipeline.py`, `promo/scraper.py`, `promo/size_prices.py`, `promo/schema.py`,
  `promo/feed.py` : collecte horaire, prix par taille, contrat des données, flux RSS et fiches SEO.
  Une étape critique en échec arrête tout ; si seuls les prix par taille tombent, le flux est quand
  même régénéré et le passage rougit.
- `promo/canary.py`, `promo/couverture.py`, `promo/verifie_sante.py`,
  `promo/verifie_site.py` : forme de chaque source une fois par jour, couverture des données
  (tailles, images), contrôle des fichiers après la collecte et du site réellement publié (avec
  relance bornée si les données sont figées).
- `promo/canari_ia.py` : qui répond le matin parmi les fournisseurs IA (contrat JSON compris), verdict
  du jour dans `data/verdict_ia.json`, et arrêt des deux passages du matin quand plus personne ne
  répond.
- `promo/incident.py`, `promo/menage.py` : une issue par cause de panne (les workflows qui dépendent des
  fournisseurs IA partagent la leur), refermée quand toute la cause est repassée au vert ;
  fermeture des pull requests d’agents sans activité depuis trente jours.
- `promo/version_sw.py` : version du cache du service worker, dérivée du contenu de la coquille.
- `requirements-ci.txt` : dépendances de test épinglées (Playwright et son Chromium).
- `verifier.sh` : tout vérifier en une commande (syntaxe JavaScript et Python, suite de tests,
  version du cache du service worker).
- `promo/enrich.py` : notes de style par article, écrites avec un modèle et affichées dans la fiche.
- `agents/` et `.github/workflows/agent-*.yml` : deux agents autonomes — structure et expérience
  utilisateur d’un côté, histoires de marques vérifiées par leurs sources de l’autre. Ils travaillent
  sur une branche et ouvrent une pull request, jamais un commit direct sur `main` ; les deux
  fusionnent en squash quand leurs contrôles passent, et laissent la PR ouverte sinon. Sans aucune
  clé, ils s’arrêtent sans rien changer. Les notes de style ont leur propre tâche
  (`agent-notes.yml`), et les PR d’agents sans activité depuis trente jours sont fermées.
- `data/` : promos, historique, prix par taille, index des tailles, état des collectes.
- `tests/` : la suite `unittest` (un fichier par module testé, fixtures et serveur local).

## Vérifier en local

```sh
python3 -m http.server 3001        # puis http://127.0.0.1:3001
./verifier.sh                      # syntaxe, suite de tests, version du cache
python3 -m unittest discover -p 'test*.py'
python3 -m promo.pipeline            # collecte + prix par taille + flux, en local
python3 -m promo.version_sw --verifier  # la version du cache suit-elle la coquille ?
python3 -m promo.retention --simulation # ce que la rétention changerait, sans écrire
```

Les tests d’interface demandent Playwright : `python3 -m pip install -r requirements-ci.txt &&
python3 -m playwright install --with-deps chromium` (sinon ils sont ignorés, sans échec).

Aucun compte, aucun serveur applicatif, aucun traceur : les préférences et favoris restent dans le
navigateur.
