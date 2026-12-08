#!/usr/bin/env python3
"""Bornes de rétention des fichiers de données publiés.

`data/history.json` et `data/prix_tailles.json` vivent dans le dépôt et sont
réécrits à chaque passage horaire. Sans borne explicite, ce qui y entre une
fois y reste : l'historique garderait une entrée par lien jamais revu, et son
fichier suivrait le nombre de relevés plutôt que le catalogue. Les fenêtres
sont ici, et `tests/test_retention.py` vérifie qu'elles tiennent.

`python3 -m promo.retention --simulation` dit ce que l'élagage changerait sur
les fichiers livrés (entrées, points, tailles, octets) sans rien écrire.
"""
import json
import sys
from datetime import date, timedelta

# Un point par jour et par changement de prix suffit à tracer la courbe ;
# au-delà, elle ne dit plus rien et le fichier n'a pas à grandir avec l'âge.
HISTORIQUE_JOURS = 45
HISTORIQUE_POINTS = 30

# `prix_tailles.json` est un instantané réécrit à chaque passage : une fiche
# par lien encore en promo, donc rien ne s'y accumule d'un relevé à l'autre.
# Ce qui peut encore enfler, c'est le bloc de tailles d'une fiche quand un flux
# répète ses variantes ; le plafond couvre largement un vrai catalogue.
PRIX_TAILLES_TAILLES = 40

PROMOS = "data/promos.json"
HISTORIQUE = "data/history.json"
PRIX_TAILLES = "data/prix_tailles.json"


def elaguer_historique(history, liens, jour):
    """Ne garde que les articles encore en promo et vus dans la fenêtre.

    `liens` sont ceux du relevé courant et `jour` sa date (``AAAA-MM-JJ``).
    Une entrée sortie du catalogue ne fera plus jamais avancer sa courbe, et
    une entrée pas revue depuis `HISTORIQUE_JOURS` ne sert plus aucune fiche :
    les deux alourdissaient le fichier livré sans rien apporter. Les séries
    sont ramenées à leurs `HISTORIQUE_POINTS` derniers points ; la date de
    première observation (`d`), le plus bas prix vu (`pmin`) et l'ancien prix
    plancher (`inf`) restent, eux, pour que les badges annoncent l'ancienneté
    et les extrêmes réels même après élagage.
    """
    limite = _moins_jours(jour, HISTORIQUE_JOURS)
    garde = {}
    for lien, entree in history.items():
        if _motif_exclusion(lien, entree, liens, limite, jour):
            continue
        serie = entree.get("h")
        if isinstance(serie, list) and len(serie) > HISTORIQUE_POINTS:
            entree = dict(entree, h=serie[-HISTORIQUE_POINTS:])
        garde[lien] = entree
    return garde


def borner_prix_tailles(payload):
    """Ramène chaque fiche de prix à son bloc de tailles publié.

    Un flux qui répète ses variantes (ou un parsing qui les dédouble) ferait
    enfler une seule fiche ; au-delà de `PRIX_TAILLES_TAILLES`, les tailles en
    trop sont coupées et les bornes recalculées sur celles qui restent, sans
    inventer de prix. Le total publié suit toujours le nombre de fiches gardées.
    """
    fiches = _fiches(payload)
    if fiches is None:
        return payload
    garde, coupees = {}, 0
    for lien, fiche in fiches.items():
        variantes = fiche.get("variantes") if isinstance(fiche, dict) else None
        en_trop = _en_trop(variantes)
        if en_trop:
            coupees += en_trop
            gardees = variantes[:PRIX_TAILLES_TAILLES]
            prix = [v["prix"] for v in gardees
                    if isinstance(v, dict) and isinstance(v.get("prix"), (int, float))
                    and not isinstance(v.get("prix"), bool)]
            fiche = dict(fiche, variantes=gardees)
            if prix:
                fiche["prix_min"], fiche["prix_max"] = min(prix), max(prix)
        garde[lien] = fiche
    if coupees:
        print("{} taille(s) au-delà du plafond de {} par fiche écartée(s)."
              .format(coupees, PRIX_TAILLES_TAILLES))
    return dict(payload, by_link=garde, total=len(garde))


def rapport(history, prix, liens, jour):
    """Ce que la rétention changerait, en nombres et en octets.

    Lecture seule : rien n'est écrit ni tronqué ici. Les motifs d'exclusion
    viennent de la même fonction que l'élagage, donc le rapport ne peut pas
    annoncer autre chose que ce que la collecte appliquera.
    """
    limite = _moins_jours(jour, HISTORIQUE_JOURS)
    motifs = {"hors_catalogue": 0, "trop_vieux": 0}
    for lien, entree in history.items():
        motif = _motif_exclusion(lien, entree, liens, limite, jour)
        if motif:
            motifs[motif] += 1
    garde = elaguer_historique(history, liens, jour)
    fiches = _fiches(prix) or {}
    return {
        "historique": {
            "avant": len(history),
            "apres": len(garde),
            "hors_catalogue": motifs["hors_catalogue"],
            "trop_vieux": motifs["trop_vieux"],
            "points_coupes": _points(history) - _points(garde),
            "octets_avant": _octets(history),
            "octets_apres": _octets(garde),
        },
        "prix_tailles": {
            "fiches": len(fiches),
            "tailles_coupees": sum(_en_trop(f.get("variantes"))
                                   for f in fiches.values() if isinstance(f, dict)),
        },
    }


def main(argv=None):
    """`--simulation` : rapport de rétention, sans écrire dans `data/`."""
    argv = sys.argv[1:] if argv is None else argv
    if "--simulation" not in argv:
        print("Usage : python3 -m promo.retention --simulation")
        return 2
    promos = charger(PROMOS)
    history = charger(HISTORIQUE)
    prix = charger(PRIX_TAILLES)
    manquants = [nom for nom, valeur in ((PROMOS, promos), (HISTORIQUE, history))
                 if not valeur]
    if manquants:
        print("Fichiers absents ou illisibles : " + ", ".join(manquants))
        return 1
    liens = {x.get("lien") for x in promos.get("items") or []
             if isinstance(x, dict) and x.get("lien")}
    jour = str(promos.get("maj") or date.today())[:10]
    r = rapport(history, prix, liens, jour)
    h = r["historique"]
    print("Historique (%s) : %d entrée(s) → %d" % (jour, h["avant"], h["apres"]))
    print("  hors catalogue : %d · trop vieilles : %d · points coupés : %d"
          % (h["hors_catalogue"], h["trop_vieux"], h["points_coupes"]))
    print("  %.1f Ko → %.1f Ko" % (h["octets_avant"] / 1024.0,
                                   h["octets_apres"] / 1024.0))
    p = r["prix_tailles"]
    print("Prix par taille : %d fiche(s), %d taille(s) au-delà du plafond de %d"
          % (p["fiches"], p["tailles_coupees"], PRIX_TAILLES_TAILLES))
    print("Simulation : aucun fichier n'a été modifié.")
    return 0


def charger(chemin):
    """JSON lu en lecture seule ; absent ou illisible vaut dictionnaire vide."""
    try:
        with open(chemin, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def _motif_exclusion(lien, entree, liens, limite, jour):
    """Raison pour laquelle une entrée d'historique sort, ou ``None``."""
    if lien not in liens or not isinstance(entree, dict):
        return "hors_catalogue"
    vu = str(entree.get("v") or entree.get("d") or jour)
    if vu < limite:
        return "trop_vieux"
    return None


def _fiches(prix):
    """Les fiches de `prix_tailles.json`, ou ``None`` si le bloc manque."""
    fiches = prix.get("by_link")
    return fiches if isinstance(fiches, dict) else None


def _en_trop(variantes):
    """Tailles d'une fiche au-delà du plafond publié."""
    if not isinstance(variantes, list):
        return 0
    return max(0, len(variantes) - PRIX_TAILLES_TAILLES)


def _points(history):
    """Points d'historique publiés, toutes séries confondues."""
    return sum(len(e["h"]) for e in history.values()
               if isinstance(e, dict) and isinstance(e.get("h"), list))


def _octets(valeur):
    """Poids du JSON compact, tel qu'il est publié."""
    return len(json.dumps(valeur, ensure_ascii=False,
                          separators=(",", ":")).encode("utf-8"))


def _moins_jours(jour, jours):
    """Date ``AAAA-MM-JJ`` reculée de `jours`, en texte comparable."""
    return (date.fromisoformat(str(jour)[:10]) - timedelta(days=jours)).isoformat()


if __name__ == "__main__":
    raise SystemExit(main())
