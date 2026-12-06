#!/usr/bin/env python3
"""Instantané public de la santé de la collecte : `data/etat.json`.

Le chien de garde historique vit dans GitHub Actions, donc dans ce qu'il
surveille : si Actions est en panne ou désactivé, plus personne ne regarde le
site. Ce fichier donne à un cron extérieur (n'importe quel service qui sait
lire une URL) tout ce qu'il faut pour alerter sans jeton ni API GitHub.

Contenu, volontairement minimal et stable :

    {
      "maj": "2026-12-01T06:08:58Z",      # dernier relevé complet
      "collecte": "2026-12-01T06:08:58Z",  # dernière tentative
      "articles": 5299,                    # articles servis
      "boutiques_ok": 5,                   # boutiques qui ont répondu
      "boutiques": 5,
      "prochaine_collecte": "2026-12-01T07:08:58Z",
      "version": "promos-1e6dfcc9"
    }

`maj` ne bouge que si **toutes** les boutiques ont répondu : une boutique
muette republie ses anciens prix, et les dater de l'heure du passage ferait
paraître frais ce qui ne l'est pas. `collecte` avance à chaque tentative,
qu'elle ait ramené du neuf ou non : c'est elle qu'un cron extérieur doit
surveiller, avec la part `boutiques_ok` / `boutiques`.

`boutiques_ok` compte les boutiques qui ont répondu sans alerte de volume
(une boutique en échec garde ses anciens prix, datés). `version` est celle
qu'écrira `version_sw.py` juste après, pas celle encore en ligne.

Écrit par `pipeline.py` après le flux : jamais à la main.
"""
import json
import sys
from datetime import datetime, timedelta, timezone

from . import config_site
from . import version_sw

PROMOS = "data/promos.json"
SANTE = "data/sante.json"
ETAT = "data/etat.json"
INTERVALLE_H = 1


def charger(chemin, defaut):
    try:
        with open(chemin, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return defaut


def prochaine(maj, heures=INTERVALLE_H):
    """Date ISO du prochain relevé attendu, ou None si `maj` est illisible."""
    try:
        t = datetime.fromisoformat(str(maj).replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return None
    if t.tzinfo is None:
        t = t.replace(tzinfo=timezone.utc)
    return (t + timedelta(hours=heures)).strftime("%Y-%m-%dT%H:%M:%SZ")


def construire(promo, sante, version=None, site=None):
    """Le contenu de `etat.json`, à partir des fichiers publiés."""
    promo = promo if isinstance(promo, dict) else {}
    boutiques = (sante or {}).get("boutiques") if isinstance(sante, dict) else None
    boutiques = boutiques if isinstance(boutiques, dict) else {}
    maj = promo.get("maj")
    # La prochaine collecte se compte depuis la tentative : un relevé partiel
    # garde une vieille date `maj` et annoncerait sinon une heure déjà passée.
    collecte = promo.get("collecte") or maj
    return {
        "site": site or config_site.lire(),
        "maj": maj,
        "collecte": collecte,
        "articles": len(promo.get("items") or []),
        "boutiques_ok": sum(1 for e in boutiques.values()
                            if isinstance(e, dict) and e.get("n")
                            and not e.get("alerte")),
        "boutiques": len(boutiques) or None,
        "prochaine_collecte": prochaine(collecte),
        # La version du cache suit la coquille : version_sw.py tourne juste
        # après le pipeline, donc on publie la valeur attendue, pas l'ancienne.
        "version": version if version is not None else version_sw.empreinte(),
    }


def main():
    promo = charger(PROMOS, {})
    if not promo.get("maj"):
        print("promos.json illisible : état non publié")
        return 1
    sante = charger(SANTE, {})
    etat = construire(promo, sante)
    with open(ETAT, "w", encoding="utf-8") as f:
        json.dump(etat, f, ensure_ascii=False, separators=(",", ":"))
    print("État publié : %s article(s), relevé du %s, prochaine collecte %s."
          % (etat["articles"], etat["maj"], etat["prochaine_collecte"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
