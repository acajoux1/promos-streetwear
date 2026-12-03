"""Adresse publique du site, lue dans `site.json` : une seule source.

L'URL était recopiée dans `feed.py`, dans les balises canoniques et Open Graph
d'`index.html`, et dans `verifie_site.py`. Changer d'hébergeur cassait alors le
flux, le plan du site, les aperçus sociaux et le chien de garde sans prévenir.
Ici tout le monde lit le même fichier.
"""
import json
from pathlib import Path

DEFAUT = "https://acajoux1.github.io/promos-streetwear/"
FICHIER = Path(__file__).resolve().parent.parent / "site.json"


def lire(chemin=FICHIER):
    """URL du site, toujours terminée par « / »."""
    try:
        with open(chemin, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        return DEFAUT
    valeur = data.get("site") if isinstance(data, dict) else None
    if not isinstance(valeur, str) or not valeur.startswith("http"):
        return DEFAUT
    return valeur if valeur.endswith("/") else valeur + "/"
