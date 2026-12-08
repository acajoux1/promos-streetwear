#!/usr/bin/env python3
"""Bornes de rétention des fichiers de données publiés.

`data/history.json` et `data/prix_tailles.json` vivent dans le dépôt et sont
réécrits à chaque passage horaire. Sans borne explicite, ce qui y entre une
fois y reste : l'historique garderait une entrée par lien jamais revu, et son
fichier suivrait le nombre de relevés plutôt que le catalogue. Les fenêtres
sont ici, et `tests/test_retention.py` vérifie qu'elles tiennent.
"""

# Un point par jour et par changement de prix suffit à tracer la courbe ;
# au-delà, elle ne dit plus rien et le fichier n'a pas à grandir avec l'âge.
HISTORIQUE_JOURS = 45
HISTORIQUE_POINTS = 30

# `prix_tailles.json` est un instantané réécrit à chaque passage : une fiche
# par lien encore en promo, donc rien ne s'y accumule d'un relevé à l'autre.
# Ce qui peut encore enfler, c'est le bloc de tailles d'une fiche quand un flux
# répète ses variantes ; le plafond couvre largement un vrai catalogue.
PRIX_TAILLES_TAILLES = 40


def elaguer_historique(history, liens, jour):
    """Ne garde que les articles encore en promo et vus dans la fenêtre.

    `liens` sont ceux du relevé courant et `jour` sa date (``AAAA-MM-JJ``).
    Une entrée sortie du catalogue ne fera plus jamais avancer sa courbe, et
    une entrée pas revue depuis `HISTORIQUE_JOURS` ne sert plus aucune fiche :
    les deux alourdissaient le fichier livré sans rien apporter. Les séries
    sont ramenées à leurs `HISTORIQUE_POINTS` derniers points ; la date de
    première observation (`d`) reste, elle, pour que les badges annoncent
    l'ancienneté réelle du suivi même après élagage.
    """
    limite = _moins_jours(jour, HISTORIQUE_JOURS)
    garde = {}
    for lien, entree in history.items():
        if lien not in liens or not isinstance(entree, dict):
            continue
        vu = str(entree.get("v") or entree.get("d") or jour)
        if vu < limite:
            continue
        serie = entree.get("h")
        if isinstance(serie, list) and len(serie) > HISTORIQUE_POINTS:
            entree = dict(entree, h=serie[-HISTORIQUE_POINTS:])
        garde[lien] = entree
    return garde


def borner_prix_tailles(payload, taille_max=PRIX_TAILLES_TAILLES):
    """Ramène chaque fiche de prix à son bloc de tailles publié.

    Un flux qui répète ses variantes (ou un parsing qui les dédouble) ferait
    enfler une seule fiche ; au-delà de `taille_max`, les tailles en trop sont
    coupées et les bornes recalculées sur celles qui restent, sans inventer de
    prix. Le total publié suit toujours le nombre de fiches gardées.
    """
    fiches = payload.get("by_link")
    if not isinstance(fiches, dict):
        return payload
    garde, coupees = {}, 0
    for lien, fiche in fiches.items():
        variantes = fiche.get("variantes") if isinstance(fiche, dict) else None
        if isinstance(variantes, list) and len(variantes) > taille_max:
            coupees += len(variantes) - taille_max
            gardees = variantes[:taille_max]
            prix = [v["prix"] for v in gardees
                    if isinstance(v, dict) and isinstance(v.get("prix"), (int, float))
                    and not isinstance(v.get("prix"), bool)]
            fiche = dict(fiche, variantes=gardees)
            if prix:
                fiche["prix_min"], fiche["prix_max"] = min(prix), max(prix)
        garde[lien] = fiche
    if coupees:
        print("{} taille(s) au-delà du plafond de {} par fiche écartée(s)."
              .format(coupees, taille_max))
    return dict(payload, by_link=garde, total=len(garde))


def _moins_jours(jour, jours):
    """Date ``AAAA-MM-JJ`` reculée de `jours`, en texte comparable."""
    from datetime import date, timedelta

    return (date.fromisoformat(str(jour)[:10]) - timedelta(days=jours)).isoformat()
