"""Modules du radar : collecte, données, site et contrôles.

Le paquet ne contient que du code ; les fichiers livrés (`data/`, pages HTML,
flux, plan du site) restent à la racine du dépôt, que chaque module adresse
depuis le répertoire courant. `RACINE` est la seule définition du chemin de
cette racine : les modules qui en ont besoin l'importent d'ici.

Usage, depuis la racine du dépôt : `python3 -m promo.pipeline`.
"""
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
