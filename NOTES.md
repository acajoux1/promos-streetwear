# Promos Streetwear — notes techniques

## Fonctionnement

- Boutiques : Starcow Paris, END., Footshop, Laced Run, Dimension Stores
- Relevé : toutes les 1 h (`.github/workflows/maj.yml`), avec `pull --rebase` avant l'envoi.
  Les étapes (collecte, prix par taille, contrat des données, flux) passent par `pipeline.py` :
  l'ordre est dans le code. Une étape critique en échec (collecte, contrat) arrête tout ; une
  étape non critique (prix par taille, flux) laisse les suivantes tourner sur les fichiers
  précédents, puis le workflow rougit en fin de job — les données valides sont publiées sans
  que le passage passe pour vert.
- **Deux dates, et non une.** `promos.json` porte `maj` (dernier relevé
  **complet**, celui où toutes les boutiques ont répondu) et `collecte` (heure
  de la dernière tentative, qui avance à chaque passage). Une boutique muette
  republie ses anciens articles : les dater de l'heure du passage ferait passer
  des prix de plusieurs jours pour un relevé frais, et le bandeau « données
  anciennes » ne s'allumerait jamais. `maj` reste donc en arrière tant que le
  relevé est partiel, le bandeau le dit et nomme la boutique fautive, et
  `etat.json` publie les deux dates — la prochaine collecte se compte depuis
  `collecte`. Chien de garde et contrôle de santé jugent sur `maj` : une
  boutique muette plus de trois heures se voit donc, même quand les quatre
  autres collectent.
- **Le contrôle de santé sépare les deux pannes.** `promo.verifie_sante` et
  `promo.verifie_site` lisent `collecte`, pas seulement `maj` : plus aucune
  tentative depuis 3 h → « le passage horaire ne tourne plus » (et la
  surveillance relance `maj.yml` une fois) ; tentative fraîche mais `maj`
  ancien avec une boutique muette → « relevé partiel », que les autres
  boutiques soient fraîches, **sans relance** — elle rejouait le même passage
  contre la même boutique, une fois par heure. Les issues d'incident de la
  collecte et de la surveillance portent ce constat (`incident.constat_collecte`) :
  relevé partiel, collecte à l'arrêt, ou relevé complet (la panne est ailleurs :
  tests, publication, Pages).
- **La suite de tests ne bloque plus la collecte.** Elle tourne toujours
  avant, mais son échec n'arrête plus la publication : une erreur console dans
  l'interface (un fichier de données absent, `data/promo_band.json`, par
  exemple) a figé le relevé du 1er au 6 décembre 2026 alors que les collectes
  étaient saines. Le passage publie, puis finit rouge (« Signalement des tests
  en échec ») : l'issue d'incident reste ouverte, GitHub prévient. Le contrat
  des données et la couverture continuent, eux, de refuser un fichier douteux.
- Bandeau saisonnier : `data/promo_band.json` (`{"texte": "…", "jusqua":
  "AAAA-MM-JJ"}`), affiché par `app.js`, vierge ou expiré = pas de bandeau.
  `feed.py` le réécrit vide s'il manque : son absence produisait un 404, donc
  une erreur console, donc un test d'interface rouge.
- Sources : `boutiques.json` (nom, type, collection, préfixe produit). `scraper.py` construit
  ses adaptateurs à partir de ce fichier, et `canary.py` contrôle les mêmes entrées. Quand une
  collection soldée ne rend plus rien, `collection_auto()` cherche son remplaçant dans
  `/collections.json` par mot-clé (`soldes`, `sale`, `outlet`, …) : un slug daté comme
  `soldes-2026` ne fige plus la collecte au changement d'année.
- `scraper.py` : collecte les promos (`data/promos.json`), l'historique de prix (`data/history.json`),
  la santé par boutique (`data/sante.json`, alerte si une boutique perd plus de la moitié de ses articles)
  et l'instantané des variantes (`data/variantes.json` : prix et disponibilité réels de chaque taille,
  lus dans le flux `products.json` des boutiques Shopify, donc sans requête produit individuelle).
  Cet instantané est un fichier de travail ignoré par Git : il ne sert qu'à `size_prices.py`
  dans la même exécution et n'alourdit pas le dépôt.
- `size_prices.py` : prix et disponibilité par taille (`data/prix_tailles.json`, détaillé)
  et index léger consommé au démarrage (`data/tailles_index.json` : bornes + prix mini par taille).
  Il affiche aussi le nombre de variantes à prix aberrant (>= 1500 €) par boutique, et le
  passage **échoue** quand ce nombre dépasse à la fois 50 et 0,5 % des variantes : quelques
  pièces d'archive à 2 000 € sont normales, un parsing cassé en produit des milliers. Le
  seuil est dans `aberrantes_bloquantes()`.
  Pour ne régénérer que l'index sans refaire de réseau :
  `python3 -m promo.size_prices --index-seulement`
- Prix par taille : `size_prices.py` lit `data/variantes.json` en priorité ; chaque taille garde le prix
  de ses propres variantes (chez Dimension Stores, chaque pointure est une pièce unique avec son prix).
  Les variantes indisponibles sont ignorées pour les bornes (repli sur toutes si aucune n'est disponible) ;
  le prix barré vient toujours de la même variante soldée (`choisir_offre`) et n'est retenu que s'il est
  supérieur au prix payé. Le réseau n'est sollicité que pour les fiches sans instantané (Footshop,
  dont la page liste ne donne qu'un prix unique par produit).
- Feuilles de style : tout est dans `style.css`. Thème sombre `#121212`, surfaces `#181818`/
  `#1E1E1E`, un seul accent orange `#F5A000` réservé aux badges de remise, aux CTA, au bandeau promo
  et aux états actifs ; rayons 12–28 px (tokens `--r-*`), filets gris `#2B2B2B`.
- Contraste : `--mut` (#A3A3A3) donne ≈ 7:1 sur `#121212`, et `--dim` (#8A8A8A) ≈ 5,4:1 : les petites
  majuscules restent au-dessus du seuil AA de 4,5:1. L'orange #F5A000 sur #121212 dépasse 8:1.
- Polices : titres et texte en Archivo (Google Fonts, graisses 300 à 900, `display=swap`), une seule
  famille géométrique, chargée depuis Google Fonts ; aucune police locale n'est servie. Repli
  Helvetica Neue / Arial puis sans-serif système.
- Version du cache du service worker : calculée, plus recopiée (`version_sw.py`, lancé par le
  workflow avant la publication). Elle dérive du contenu des fichiers de `SHELL` (`sw.js` ; index,
  `app-accueil.js`, `app-fiche.js`, `app.js`, `veille.js`, `veille-moteur.js`, `style.css`, `manifest.json`, pages méthode et état, icône 192 et les cinq
  visuels éditoriaux `img/story-*.jpg`) : elle change exactement quand l'un d'eux change, et
  `python3 -m promo.version_sw --verifier` dit si elle a pris du retard.
- `feed.py` : écrit `feed.xml` (RSS 2.0, 60 dernières baisses) et `sitemap.xml` (accueil, méthode, état)
  à partir des JSON déjà livrés, sans réseau. Lancé par le workflow juste après `size_prices.py`.
  Il écrit aussi les fiches `p/<modèle>-<hash>.html` des 40 meilleures remises : page statique
  avec balises OG, prix par taille et lien profond vers la fiche complète, ajoutée au plan du site.
  Elles servent au partage et au référencement, pas au parcours quotidien.
- `data/promos-top.json` : les 200 meilleures baisses, réduites aux champs affichés, écrites par
  `feed.py` et précachées par le service worker (`HORS_LIGNE`) pour une consultation hors ligne.
  `data/audit.json` : trace du dernier audit de structure de l'agent du lundi (`agents/structure.py`),
  commitée avec les données pour être relue sans les journaux d'un run.
- `enrich.py` (le bot) : écrit une note de deux phrases par article dans `data/descriptions.json`,
  affichée sous « Le mot du radar » dans la fiche. Il choisit les articles sans note, puis les
  notes de plus de `--refresh-days` (45 j), `--limit` (12) par passage. Il a sa propre tâche
  quotidienne (`.github/workflows/agent-notes.yml`, 06:10) et pousse `data/descriptions.json`
  directement dans `main` : ce sont des données additives, et elles ne s'arrêtent plus quand
  l'agent histoire n'a pas de fournisseur. API compatible OpenAI : `AI_API_KEY`, `AI_API_BASE`
     (défaut `https://api.z.ai/api/paas/v4`), `AI_MODEL` (défaut `glm-4.5-flash`), lus dans les
  secrets du dépôt, jamais dans le code. Les réponses hors bornes (60–320 caractères, pas d’URL,
  pas de prix, ponctuation finale) sont écartées. **Sans `AI_API_KEY`, le script n'écrit aucune
  note et sort en 0** : la collecte n’en dépend pas. Un bloc `_etat` (dernier code, dernière
  réussite, couverture de la cible, depuis quand et chez quel fournisseur la panne dure, avec son
  statut HTTP, et si un repli est configuré) est écrit même dans ce cas, pour que l'absence de clé
  se voie sur `etat.html` ; rien n'y change sans nouvelle note, donc aucun commit vide. Le passage
  est borné par `--budget` (480 s) : douze articles à soixante secondes dépassaient le quart
  d'heure du workflow, qui était tué sans rien dire. Politique de
  couverture : les 300 articles à la plus forte remise sont la cible (`CIBLE_TOP`), leur part
  couverte est affichée à chaque passage. `--dry-run` liste les articles visés sans appeler.
- Deux agents autonomes : chacun travaille sur une branche et ouvre une pull request, jamais un
  commit direct sur `main`. L'agent structure fusionne désormais sa PR en squash quand ses
  garde-fous et les contrôles passent (sinon elle reste ouverte en relecture) ; l'agent histoire
  fait de même, et son run échoue si la fusion n'a pas eu lieu. Les deux s’arrêtent proprement si
  aucune clé n'est configurée. Les PR d'agent sans activité depuis trente jours sont fermées avec
  leur branche (`menage.py`, le lundi).
  - **Structure et expérience** (`agents/structure.py`, lundi 06:40, `agent-structure.yml`) :
    audit déterministe (identifiants dupliqués, images sans `alt`, boutons sans texte, liens
    internes cassés, cache du service worker, JSON, marques sans histoire), puis au plus deux
    retouches demandées au modèle. Seuil de tolérance : 2 modifications, 3 fichiers, 120 lignes,
    +15 % par fichier ; fichiers autorisés seulement (`index.html`, `methode.html`, `etat.html`,
    `style.css`, `NOTES.md`), jamais `app.js` ni `data/` ; identifiants et liens protégés conservés.
    Syntaxe JS, équilibre HTML/CSS et suite de tests vérifiés : au premier échec, tout est annulé.
  - **Histoires** (`agents/histoire.py`, tous les jours à 05:20, `agent-histoire.yml`) : repère les
    marques du catalogue sans histoire, demande une fiche et ses sources, puis **vérifie** chaque
    source — domaine de confiance (ou site officiel exact de la marque, table `OFFICIELS`),
    page accessible, marque citée, et chacune des années de la frise présente dans le texte.
    Un domaine qui contient juste le nom de la marque (`kardo-magasin.test`) est refusé. Ce qui
    ne passe pas est écarté. Le résultat va dans `data/histoires.json`, fusionné au
    chargement (`HIST_EXTRA`), jamais dans `app.js` ; les sources s’affichent sous la frise dans la
    fiche. Une marque refusée n’est retentée qu’après 14 jours (`_tentatives`).
  - Les deux lisent `AI_API_KEY`, `AI_API_BASE`, `AI_MODEL` dans les secrets du dépôt (ou les
    variables de dépôt pour les deux dernières ; une valeur vide vaut le défaut). Aucun accès
    en écriture à `main`, aux tests ou aux workflows depuis le code des agents.
  - **Repli automatique** (`agents/commun.py`) : si le principal répond **401/403** (clé refusée),
    **429** (quota épuisé), **404/400** (modèle ou route inconnue) ou **500/502/503** (panne
    passagère du service), ou si le transport casse (**timeout**, DNS, connexion coupée, réponse
    illisible : aucun statut HTTP), l'appel passe au fournisseur suivant sans attendre les réessais,
    inutiles quand la limite est journalière et risqués quand le service est à terre. Le dernier
    fournisseur de la liste, lui, réessaie sur place : sans repli, c'est sa seule chance.
    Le secours par défaut est **Gemini** (Google AI Studio, `gemini-3.5-flash-lite`,
    `https://generativelanguage.googleapis.com/v1beta/openai`), gratuit sans carte bancaire et
    compatible OpenAI ; la clé se crée sur `aistudio.google.com/apikey`. Les variables :
    `AI_API_KEY_BACKUP` en **secret**, `AI_API_BASE_BACKUP` et `AI_MODEL_BACKUP` en variables
    (facultatives, elles servent à changer de fournisseur sans toucher au code). Plusieurs clés
    de secours se mettent à la suite, séparées par des virgules ; base et modèle les suivent dans
    le même ordre (une seule valeur vaut pour toutes). Les quatre workflows qui appellent un
    modèle transmettent ces valeurs.
    **Troisième voie** (`AI_API_KEY_SECOURS`) : quand le principal *et* toutes les clés de secours
    ont échoué — un quota Gemini tombé en même temps que celui de Z.ai —, elle prend la main en
    dernier. **Groq** par défaut (`openai/gpt-oss-120b`, `https://api.groq.com/openai/v1`), offre
    gratuite sans carte bancaire et quota distinct de celui de Gemini ; la clé se crée sur
    `console.groq.com/keys`. Mêmes règles que le secours (plusieurs clés, `AI_API_BASE_SECOURS`
    et `AI_MODEL_SECOURS` dans le même ordre), et rien ne change quand elle n'est pas configurée. Le journal dit toujours qui a répondu — « Réponse de Z.ai (…). » ou « Z.ai
    indisponible (HTTP 429 …) → repli sur Gemini. » — pour qu'un run vert ne laisse jamais
    deviner le fournisseur. Sans `AI_API_KEY_BACKUP`, le comportement est celui d'avant (réessais
    sur le principal). `enrich.py` (les notes de style) passe par le même `commun.appeler()` :
    il hérite du repli, et les 429 sur les descriptions ne bloquent plus le passage.
- Historique et prix par taille : les bornes vivent dans `promo/retention.py`. Un point par jour et
  par changement de prix, plafonné à 30 points par article (`HISTORIQUE_POINTS`), et articles sortis
  du catalogue ou pas revus depuis 45 jours oubliés (`HISTORIQUE_JOURS`). La date de première
  observation est gardée à part (`d`) pour que les badges annoncent l'ancienneté réelle du suivi même
  après élagage. `prix_tailles.json` est un instantané réécrit à chaque passage : rien ne s'y accumule
  d'un relevé à l'autre, mais le bloc de tailles d'une fiche est plafonné à 40 variantes, avec des
  bornes recalculées sur celles qui restent.
  `python3 -m promo.retention --simulation` affiche ce que la rétention changerait sur les fichiers
  livrés (entrées, points, tailles, octets) sans écrire dans `data/`.
- `verifie_sante.py` : lancé par le workflow **après** la publication. Il échoue — donc GitHub
  prévient le propriétaire — si le relevé a plus de 3 h, si le catalogue tombe sous 500 articles,
  si une boutique n'a pas répondu ou si `sante.json` signale un effondrement. Un échec ne bloque
  pas la publication : les données valides sont déjà en ligne. `maj.yml` a un `timeout-minutes`
  pour qu'un passage bloqué ne retienne pas la file horaire.
- `verifie_site.py` (`.github/workflows/surveillance.yml`, toutes les heures à :50) : regarde le
  site **réellement publié** — accueil, `promos.json`, `index` des tailles — et non les fichiers du
  dépôt. Si le relevé a plus de 3 h, il relance `maj.yml` par l'API (`workflow_dispatch`, qui est
  l'exception autorisée à `GITHUB_TOKEN`) ; sinon les problèmes finissent en échec, donc en courriel.
  C'est le chien de garde : le cron de GitHub ne respecte pas l'heure demandée et saute parfois un
  passage.

## Mobile

- Bandeau resserré : 52 px de barre sous 760 px (58 px au-delà, avec un léger flou d’arrière-plan), recherche à 16 px
  pour qu'iOS ne zoome pas au focus, pastilles de filtre sur une seule ligne défilante.
- Héro sans hauteur minimale imposée : le vide sous les boutons disparaît, la carte fait la taille de
  son contenu (≈ 430 px au lieu de 520). Titre à `clamp(27px,8.6vw,36px)`, chapô à 13 px, deux boutons
  de largeur égale.
- Le mot-symbole `PROMOS` revient dans la carte (`line-height:.95`, sans `translateY`) au lieu d'être
  coupé par son bord. Les marges basses gardent `env(safe-area-inset-*)`.
- Vérifié à 360, 390, 414, 768 et 1280 px : aucun débordement horizontal, polices locales chargées.

## Mesure du démarrage

Mesuré avant d'alléger quoi que ce soit (`node`, V8, 5 passes) :

| Fichier | Taille | gzip | `JSON.parse` |
| --- | --- | --- | --- |
| `data/promos.json` | 2,39 Mo | 0,36 Mo | 6,5 ms |
| `data/tailles_index.json` | 1,13 Mo | 0,13 Mo | 5,4 ms |
| `data/history.json` | 1,37 Mo | — | 3,6 ms |

Conclusion : GitHub Pages compresse déjà, le parsing pèse une dizaine de millisecondes. Un découpage
en plusieurs payloads ne se justifiait pas. Seule optimisation retenue : l'index des tailles part
**en même temps** que `promos.json` (`fetchSizeIndex` avant la requête, `applySizeIndex` après le
parsing) au lieu d'attendre ; et `history.json` n'est chargé qu'après la grille, à l'inactivité.

Depuis, le premier rendu ne dépend plus du tout de l'index : seul `promos.json` bloque l'affichage,
`tailles_index.json` est appliqué une fois la grille dessinée (sans la tronquer : `shownN` est
conservé et la grille redépliée), et `descriptions.json` n'est demandé qu'à l'ouverture d'une fiche.
Les URL horodatées (`?…=Date.now()`) ont disparu : GitHub Pages peut répondre 304, et le service
worker revalide les JSON de `data/` avec `no-cache` en indexant les entrées par chemin (une URL
horodatée créait une entrée de cache par passage). `history.json` ne garde que les liens encore en
promo. Enfin, un échec du premier chargement est retenté deux fois, et revenir sur l'onglet après
quinze minutes recharge silencieusement les données : la page ne reste plus figée sur une copie
ancienne en attendant un rechargement manuel.

## Monétisation — décision à prendre, pas encore codée

Aucun lien affilié n'est posé aujourd'hui et aucun classement n'est vendu. Si la question se pose,
elle doit être tranchée **avant** d'ajouter des boutiques : le choix des sources et l'ordre des résultats
en dépendent. Trois options, par ordre de discrétion : rien (statu quo), liens affiliés signalés dans
la fiche, ou emplacements sponsorisés séparés de la grille. Le point non négociable est la transparence :
la page méthode affirme qu'aucun classement n'est vendu, il faudrait la corriger en même temps.

## Boutiques — état

Cinq sources. En ajouter suppose un adaptateur et un relevé réel pour le valider ; l'IP de la VM de
développement est limitée par Shopify (`local_rate_limited`), donc aucun ajout n'a été tenté ici :
`data/sante.json` absorbe déjà la surveillance (alerte si une boutique perd plus de la moitié de ses
articles), ce qui rend l'extension possible sans devenir aveugle.

## Tests

Les tests vivent dans `tests/` (paquet, lancé depuis la racine) :
`python -m unittest discover -p 'test*.py'`. La commande tourne dans `maj.yml` et dans `tests.yml`
  (push sur une branche, pull request, lancement manuel). Les dépendances de test sont épinglées dans
  `requirements-ci.txt` (Playwright fixe aussi la version de Chromium). La suite couvre :
- les prix par taille (`tests/test_size_prices.py`)
- le choix d'offre et les marques du scraper (`tests/test_scraper.py`)
- l'intégrité des JSON livrés : bornes = variantes disponibles, `articles`/`by_link` cohérents,
  index identique aux bornes (`tests/test_data_integrity.py`)
- le diagnostic de santé des collectes (`tests/test_verifie_sante.py`, sans réseau)
- l'interface dans un vrai navigateur (`tests/test_interface.py`, ignoré si Playwright est absent) : grille
  remplie, aucun débordement horizontal, tiroir et fiche qui s'ouvrent et se ferment, recherche
  tolérante, lien profond `#p=`, et aucune erreur console. En local :
  `python -m pip install -r requirements-ci.txt && python -m playwright install --with-deps chromium`,
  puis `python -m unittest tests.test_interface`.
- la version du cache du service worker (`tests/test_version_sw.py`), l'orchestrateur (`tests/test_pipeline.py`)
  et le contrôle du site publié (`tests/test_verifie_site.py`).
- les adaptateurs sur une réponse figée par type de boutique (`tests/fixtures/`, sans réseau) : une
  rupture de parsing se voit dans la suite, pas seulement le lendemain dans le canari.
- le chargement des trois fichiers d'interface dans l'ordre de `index.html` (`tests/test_app_chargement.py`) :
  le découpage en `app-accueil.js`, `app-fiche.js` et `app.js` ne peut pas perdre une globale au démarrage.
- `./verifier.sh` : une seule commande pour la syntaxe JS des fichiers d'interface et du service worker,
  `py_compile`, toute la suite et la version du cache ; elle s'arrête au premier échec.
- Les deux workflows qui en ont besoin (horaire et tests) installent Playwright et Chromium ; le
  navigateur est mis en cache sur `~/.cache/ms-playwright`, la clé suivant `requirements-ci.txt`.

## Interface

- Démarrage : `index.html` + `data/promos.json` + `data/tailles_index.json` (~3,5 Mo) ;
  `data/prix_tailles.json` (une offre par taille et état) n'est chargé qu'à l'ouverture d'une fiche produit.
- La fourchette affichée en haut d'une fiche est calculée à partir des mêmes prix par taille que le bloc
  de tailles : `min`/`max` de l'index = minimum et maximum du bloc.
- Fiche produit : tailles et prix, offres par état (neuf / reconditionné), historique de prix,
  alerte de prix barré peu crédible, lien profond partageable `#p=<lien>&t=<taille>`.
- Fermeture d'une fiche : bouton ✕ de 42 × 42 px dans une barre haute ancrée au panneau (hors flux,
  fond papier + filet), donc toujours atteignable même avec des centaines de tailles. Le panneau est
  borné à `88dvh` (repli `88vh`) : il ne peut plus dépasser l'écran visible des navigateurs mobiles.
  Le contenu défile dessous ; le fond assombri et la touche Échap ferment aussi la fiche.
- Bandeau : 58 px, wordmark Archivo 900, liens discrets (favoris, alertes, boutiques) et un bouton
  rond « filtres » avec pastille orange du nombre de filtres actifs. Recherche arrondie, pastilles de
  filtres actifs en pilules.
- Accueil éditorial : bandeau promo orange refermable (choix mémorisé), héro typographique, carrousel
  de cinq stories (image générée, titre en capitales, texte court, flèche ronde ↗), tuiles carrées de
  catégories en défilement horizontal, puis trending : les dix meilleures remises de la semaine,
  dédoublonnées par marque et par type, numérotées. Chaque tuile applique sa catégorie et son type.
- Fiche : bloc « L’HISTOIRE » (pourquoi la pièce existe, qui est derrière, ce qu’elle raconte, frise
  création → sortie → réédition, citation, « dans le même univers »), et indicateur de bon plan
  (« au plus bas depuis X j », « stock limité ») calculé sur l’historique et les tailles disponibles.
  Les textes sont stockés dans `HISTOIRES` (`app.js`) : 79 entrées, soit près de soixante-dix
  marques (Nike, adidas, Carhartt WIP, Levi’s, Stone Island, Gramicci, Casablanca, Edwin, Vans,
  Supreme, Patta, Kardo, Entire Studios, Homecore, Staple, Club 1984, Prada, Burberry, Acne
  Studios, Barbour, Butter Goods, TALA…), sinon une entrée par type d’article, sinon un texte
  générique. Dates et faits recoupés avec les sources des marques (Levi’s, Stone Island, Salomon,
  Gramicci, Edwin, A.P.C., Universal Works, Denim Tears, Peachy Den, Kardo, Homecore, Staple,
  Prada, Burberry, Acne Studios, Barbour, Butter Goods, TALA).
- Identité : `SIG` (`app.js`) donne une année de naissance et une signature courte par marque ;
  la carte l’affiche sous le nom, la fiche en tête (« Depuis 1985 · … »). Repli par type d’article
  sans date pour les marques inconnues, jamais de date inventée.
- La paire du jour : `PAIRES` (`app.js`) réunit une trentaine de modèles dont la date de sortie et
  l’idée d’origine sont documentées (swoosh, semelle liège, air visible, split tongue…). Le bloc
  change chaque jour, passe en tête le jour de l’anniversaire quand la date exacte est connue
  (Air Max 1 le 26 mars, Vans le 16 mars), et propose la fiche de la paire si elle est en promo,
  sinon les sneakers du jour. Aucun classement payé n’entre dans le choix.
- Produit voyageur : un seul article (le premier résultat avec image) fixé en `position:fixed`, déplacé
  et estompé au défilement. Masqué sous 900 px et sous `prefers-reduced-motion`.
- Barre mobile fixe en bas (Accueil, Rechercher, Wishlist, Catégories, Profil), 64 px + zone de
  sécurité iOS ; le contenu est décalé d’autant et le bouton retour en haut passe au-dessus.
- Carte produit : toute la surface ouvre la fiche — image, marque, nom, prix, tailles. Seul le
  bouton « Voir l’offre » garde son lien boutique (`target="_blank"`), et le cœur reste
  indépendant de la carte.
- Navigation : une seule entrée d’historique par couche (fiche produit, tiroir de filtres) ; le
  Retour, Échap ou ✕ ferment la couche sans recharger la page. Un lien direct `#p=…` ouvre la fiche
  sur une entrée neuve, donc la croix la ferme au lieu de la rouvrir. Recherche, filtres et onglets
  amènent aux résultats (repère : le titre « Toutes les promos »), et l’onglet actif suit la vue
  réelle (favoris, recherche, catégories, profil). L’onglet Profil ouvre le tiroir directement sur
  le bloc de tailles, déplié.
- Historique : la courbe est tracée à l'ouverture (`strokeDashoffset` animé ~2 s).
- Filtres : cinq sections — catégories (avec le type d’article et les collections sous les puces
  de catégorie), prix & boutique, tailles & marques, alertes, affichage. Le type d’article
  (manteau, veste, sweat, chemise, short, pantalon, sneakers…) est déduit du titre, du rayon et des
  étiquettes, avec son compteur par catégorie : aucun article n’est masqué sans que la puce
  correspondante soit visible et désactivable. Seuls les huit types les plus fournis sont
  affichés ; les autres sont repliés derrière « Plus de types », et le type choisi reste
  visible même replié (puce et pastille). Seules les catégories sont
  ouvertes à l'ouverture du tiroir ; le profil tailles vit dans la section tailles au lieu d'occuper
  sa propre section. Le filtre de genre (Femme, Homme, Unisexe) est calculé, pas deviné :
  l'étiquette `gender:` de la boutique fait foi (Mens + Womens = unisexe), sinon son rayon dans
  l'URL (`baskets-femme`, `baskets-homme`), sinon le titre (`Women's`, `Wmns`, `W'`, `Men's`) ;
  sans signal explicite, l'article est rangé avec les unisexes plutôt que dans un genre inventé.
  Chaque puce affiche son nombre d'articles dans la catégorie courante ; le choix reste visible
  (pastille, badge, compteur) et il est enregistré avec les autres préférences.
- Dédoublonnage : un même modèle vendu par plusieurs boutiques n'apparaît qu'une fois
  (désactivable via « Regrouper les doublons »).
- Mes alertes : recherches enregistrées localement, avec le nombre d'articles et de nouveautés.
  La fiche réserve un emplacement `<div id="veilleSlot">` que `veille.js` remplit via
  `Veille.majAlertes()` : pas de réécriture de `openAlerts`, la fiche reste dessinée par `app.js`.
- Veille (`veille.js`) : notifications locales. À chaque relevé (événement `promos:maj` émis par
  `loadPromos`), chaque alerte enregistrée et chaque seuil personnel sont revérifiés ; jusqu'à quatre
  notifications sont envoyées par le service worker, une seule fois par article et par prix
  (`ls("vus")`, borné à 400 repères). **La veille se contrôle aussi en arrière-plan** quand
  l'application est installée sur un navigateur qui gère Periodic Background Sync (Chrome/Android) :
  `veille.js` enregistre la balise `veille-promos` (une fois par heure au mieux) et recopie seuils,
  tailles suivies et repères dans le cache `veille` ; au réveil, le service worker refait les deux
  contrôles purement numériques (seuil atteint, retour en stock) et notifie. Les alertes à filtres
  restent au premier plan. À l'ouverture, les repères du cache sont fusionnés pour ne pas sonner deux
  fois. Sans ce réveil, la veille reste celle du premier plan — c'est dit dans l'interface et sur la
  page méthode. Les deux contrôles chiffrés sont calculés une seule fois, dans `veille-moteur.js`,
  chargé par la page (`<script>`) comme par le service worker (`importScripts`) : une même alerte ne
  peut pas diverger entre le premier plan et le réveil. `tests/test_veille_fond.py` rejoue l'événement
  `periodicsync` dans un faux navigateur (`tests/veille_fond_harness.js`) et vérifie seuil atteint,
  retour en stock et absence de doublon au réveil suivant ; `tests/test_veille_page.py` fait de même
  pour le chemin premier plan (`tests/veille_page_harness.js`), et vérifie que `veille.js` remet bien
  ses seuils, ses retours, ses articles et ses tailles au moteur partagé au lieu de recalculer. Ce
  même test couvre les deux contrôles restés dans la page : une alerte à filtres enregistrés et une
  offre 15 % moins chère ailleurs, chacun notifié une seule fois, sans faux positif pour un article
  hors filtre ni pour une remise de 10 %. Le harnais y emploie `pass()`, `shoePriceBounds()`,
  `catOf()` et `searchScore()` découpés à la volée dans `app.js` plutôt que des copies, ces deux
  dernières sur des articles aux champs réels : aucun de ces contrôles ne peut tester une version
  périmée de l'interface, et le harnais échoue si l'une des fonctions disparaît ou change de
  dépendances.
- Seuil par article : « M'alerter sous X € » dans la fiche, stocké avec le nom de l'article, prévient
  dès que le prix passe sous le seuil (et non seulement en cas de baisse déclarée par la boutique).
- Comparateur : la fiche liste les autres boutiques du même modèle, triées par prix, avec le prix de
  la taille sélectionnée quand il est connu, l'écart avec l'offre courante et un repère « meilleur prix ».
- Badges d'historique : « PLUS BAS · N J » quand le prix courant égale le minimum relevé, « MIN N J · x € »
  sinon. `N` est l'ancienneté réelle des relevés de l'article (5 jours aujourd'hui), jamais un
  90 jours théorique : le badge ne promet pas plus d'historique qu'il n'en existe. Rien n'est affiché
  sous trois relevés, un « plus bas » sur un point unique ne veut rien dire. Les badges sont posés
  après coup (`annotateBasSuivi`) sans redessiner la grille.
- Baisses depuis la dernière visite : une photo des prix (`prix_visite`) est gardée d'une visite
  à l'autre ; le bandeau annonce les articles réellement moins chers depuis, avec une date de
  référence, et un filtre dédié. « Ignorer » remet le compteur à zéro. Cela ne dépend pas de la
  granularité quotidienne de l'historique.
- Tailles épuisées : l'index publie les pointures dont toutes les variantes sont parties (`e`).
  Elles restent visibles, sans prix inventé, et « Me prévenir si elle revient » enregistre une
  surveillance ; la veille prévient au relevé où la taille réapparaît.
- Prix par taille : avec une seule taille sélectionnée, « Prix maximum » et les tris de prix portent
  sur cette taille, pas sur le plus bas de l'article.
- Recherche sans résultat exact : les articles partageant au moins un terme sont proposés, avec une
  mention explicite, et la requête reste notée dans `ls("vides")` pour compléter les synonymes et
  les marques manquantes. Cette liste ne s'affiche plus dans le tiroir : elle n'aide pas à choisir
  un article.
- Comparateur : ligne « prix médian ailleurs » qui juge le prix barré sur les prix réellement
  pratiqués par les autres boutiques, au lieu d'une règle arbitraire.
- Veille : en plus des alertes et des seuils, deux contrôles — retour en stock d'une taille
  surveillée, et « moins cher ailleurs » (15 % ou plus) pour un article dont un seuil est suivi.
  Les deux passent par la même déduplication et la même limite de quatre notifications.
- Accessibilité : le focus revient à l'élément qui a ouvert une couche, la tabulation reste piégée
  dans la fiche et le tiroir, `aria-expanded` suit le bouton filtres, et le compteur de résultats
  est en `aria-live`.
- Sélection de la semaine : cinq articles au plus bas depuis le début du suivi, classés par remise
  affichée, calculés après l'inactivité et masqués dès qu'un filtre ou un tri est actif.
- Recherche tolérante : accents et pluriels normalisés, synonymes du vestiaire (`chaussures` ↔ `sneaker`,
  `sweat` ↔ `hoodie`…), et un nombre cherché correspond aussi à une taille. Les requêtes sans résultat
  sont mémorisées dans `ls("vides")` (40 dernières), sans affichage dans l'interface, pour arbitrer
  la suite.
- Profil tailles : « Filtrer tout le catalogue » applique les trois tailles du profil à tous les
  résultats, sans les perdre au changement de catégorie (`syncProfFilter` après `pruneSZBR`).
- Favoris partageables : `#f=` porte la liste encodée en base64url ; à l'ouverture, un bandeau propose
  d'importer les liens encore en promo. « Partager mes favoris » est dans le tiroir, section Alertes.
- Bandeau « nouvelle version » : `controllerchange` du service worker déclenche un rechargement proposé,
  sans écraser la position de lecture.
- Pied de page : méthode, état des collectes, flux RSS. Pages `methode.html` (règles de calcul, limites)
  et `etat.html` (santé par boutique, lue dans `data/sante.json`, et état des notes de style).

## Tourner seul sans intervention

- `surveillance.yml` tourne au cron `:50` **et** à la fin de chaque `maj.yml` (`workflow_run`) :
  si le cron de GitHub est sauté ou très en retard, le chien de garde n'est pas muet pour autant.
  `verifie_site.relance_utile()` empêche les boucles : pas de relance quand un passage est déjà
  en file, ni quand le dernier s'est terminé il y a moins de vingt minutes (déploiement Pages
  compris). Une relance refusée n'est pas une alerte : le contrôle suivant tranche.
-   `couverture.py` (après la publication) mesure ce qui manque *dans* les articles : part des
  articles avec prix par taille, avec image. Seuils 80 / 90 %, calibrés sous les valeurs
  observées (100 % sur les deux). Un parseur cassé à moitié ne passe plus.
  `verifie_sante.py` alerte en plus au-delà de 300 Mo publiés (limite Pages : 1 Go).
- `schema.py` (étape critique du pipeline) vérifie la forme de `promos.json` et de l'index :
  articles complets, prix positifs, pas de doublon de lien, bornes cohérentes, index de la même
  collecte. Un fichier hors contrat n'est pas publié.
- `canary.py` (07:30) interroge chaque boutique pour elle-même et vérifie que la réponse
  ressemble encore à ce que le scraper sait lire (`products.json` avec variantes et images,
  balisage Footshop). Une rupture d'adaptateur est signalée par son nom le matin, avant la
  collecte ratée. Il lit les mêmes entrées que le scraper, `boutiques.json`.
- `canari_ia.py` (05:00, `canari-ia.yml`) : un appel minimal par fournisseur
  (`commun.diagnostic_fournisseurs()`, contrat JSON compris), puis un verdict commité dans
  `data/verdict_ia.json` — qui répond, avec quel statut, en combien de temps, et la médiane des
  trente derniers passages. Trois états : **vert** ; **dégradé** (au moins un muet : bandeau dans
  le résumé, annotation `::warning`, issue seulement au deuxième passage d'affilée) ; **panne**
  (personne ne répond : le **premier** passage est rouge et ouvre l'issue, les suivants restent
  verts avec une annotation et disent depuis quand la panne dure — sans cela, chaque matin
  ajoutait un commentaire à une issue déjà ouverte et un rouge de trois semaines ne se lisait
  plus). `verdict_ia.json` porte pour cela `suites_panne`, `panne_depuis` et `connue` ; les agents
  de 05:20 et 06:10 sortent en `0` quand la panne est connue au lieu de sortir en échec, et
  `incident.fermer()` refuse de refermer l'issue tant que le canari ne voit aucun répondant. Il
  signale aussi l'absence de repli
  (`AI_API_KEY_BACKUP` et `AI_API_KEY_SECOURS` vides) et un fournisseur qui n'honore pas la
  sortie JSON. Les agents de
  05:20 et 06:10 lisent ce verdict (`PROMOS_VERDICT`) et s'arrêtent **avant** le premier appel
  quand il annonce une panne : quatre passages ne racontent plus la même histoire quatre fois.
  Hors de ces deux workflows la variable n'est pas posée, donc le verdict n'est jamais lu.
- `incident.yml` + `incident.py` : chaque workflow en échec ouvre **une** issue à son nom
  (`Incident · <workflow>`), commentée une fois par run (déduplication par URL) et refermée quand
  **tous** les workflows de la cause sont repassés au vert (le canari peut repasser avant que les
  notes n'aient échoué : fermer là-dessus enterrait l'incident trop tôt). Un membre dont le dernier
  run est plus ancien que le dernier commentaire de l'issue ne compte pas : il n'a pas retenté
  depuis, et une structure hebdomadaire tombée le lundi ne garde plus l'issue ouverte une semaine.
  Le corps traduit le
  statut HTTP lu dans le verdict du canari en action — clé à régénérer (401/403), quota épuisé
  (429), service surchargé (5xx), modèle inconnu (400/404) — et dit quand aucun repli n'est
  configuré. Les quatre workflows qui vivent des
  fournisseurs IA (canari 05:00, histoire 05:20, notes 06:10, structure le lundi) partagent la
  cause `Fournisseurs IA` et donc une seule issue `Incident · Fournisseurs IA`, avec le workflow
  et le run en lignes : une panne de fournisseur ne produit plus quatre issues. Permission
  `issues: write` seulement, aucun service externe. Le courriel GitHub reste un filet, plus le
  seul canal.
- `menage.yml` + `menage.py` (lundi) : ferme les pull requests d'agent sans activité depuis
  trente jours et supprime leur branche. Les PR humaines ne sont jamais touchées.
- **Veille en arrière-plan** : sur une application installée, `periodicsync` réveille le service
  worker environ une fois par heure ; il relit `data/promos.json` et l'index des tailles, compare aux
  seuils et aux tailles suivies (miroir dans le cache `veille`, préservé lors des mises à jour du
  cache) et notifie. Aucun serveur, aucun compte ; les alertes à filtres restent au premier plan.
- `.github/dependabot.yml` : PR mensuelles pour les actions GitHub et la version épinglée de
  Playwright ; `tests.yml` les vérifie avant fusion.
- Restent manuels, par nature : les secrets `AI_API_KEY_BACKUP` (clé Gemini gratuite) et
  `AI_API_KEY_SECOURS` (clé Groq gratuite, troisième voie) — Settings → Secrets and variables →
  Actions — sans lesquels l'agent histoire et les notes s'arrêtent quand le principal tombe ; et
  l'ajout d'une boutique dans `boutiques.json`.
