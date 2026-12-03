"""Modules du radar : collecte, données, site et contrôles.

Le paquet ne contient que du code ; les fichiers livrés (`data/`, pages HTML,
flux, plan du site) restent à la racine du dépôt, que chaque module adresse
depuis le répertoire courant. `RACINE` sert aux rares chemins construits
depuis `__file__` (config, service worker, verdict).

Usage, depuis la racine du dépôt : `python3 -m promo.pipeline`.
"""
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
