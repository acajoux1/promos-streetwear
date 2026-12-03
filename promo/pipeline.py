#!/usr/bin/env python3
"""Enchaîne la collecte, les prix par taille, le contrat, le flux et l'état.

Trois scripts appelés en trois étapes du workflow, c'étaient trois fois le même
code de départ et un ordre à tenir à la main. Ici l'ordre est dans le code.

Toutes les étapes tournent, même après un échec non critique : si les prix par
taille cassent, le flux, les fiches et le plan du site sont quand même
régénérés avec l'index de la veille, plutôt que de laisser le site incohérent.
Les étapes critiques (collecte, contrat des données) arrêtent tout : publier
un `promos.json` hors contrat serait pire que ne rien publier.

**Rien n'est laissé à moitié écrit.** Avant la première étape, les fichiers
livrés (`data/`, flux, plan, fiches, `robots.txt`) sont copiés dans un
répertoire temporaire. Si une étape critique échoue, ils sont restaurés tels
quels : le passage est rouge et le site garde la dernière version valide, au
lieu de publier une collecte incomplète.

Codes de sortie : 0 si tout va bien, le code de l'étape critique en échec
sinon, 2 si seules des étapes non critiques ont échoué (passage dégradé : les
données valides sont publiées, puis le workflow rougit).
"""
import os
import shutil
import subprocess
import sys
import tempfile
import time

ETAPES = (
    ("Collecte des promos", ("-m", "promo.scraper"), True),
    ("Prix par taille", ("-m", "promo.size_prices"), False),
    ("Contrat des données", ("-m", "promo.schema"), True),
    ("Flux RSS, fiches et plan du site", ("-m", "promo.feed"), False),
    ("État publié", ("-m", "promo.etat"), False),
)

# Tout ce que le pipeline écrit et que le site sert : sauvegardé avant, restauré
# en cas d'échec critique.
LIVRES = ("data", "feed.xml", "sitemap.xml", "p", "robots.txt")


def sauvegarder(racine="."):
    """Copie des fichiers livrés dans un répertoire temporaire, retourné."""
    dossier = tempfile.mkdtemp(prefix="promos-avant-")
    for nom in LIVRES:
        source = os.path.join(racine, nom)
        cible = os.path.join(dossier, nom)
        if os.path.isdir(source):
            shutil.copytree(source, cible)
        elif os.path.isfile(source):
            shutil.copy2(source, cible)
    return dossier


def restaurer(dossier, racine="."):
    """Remet les fichiers livrés dans l'état de la sauvegarde, puis l'efface."""
    for nom in LIVRES:
        source = os.path.join(dossier, nom)
        cible = os.path.join(racine, nom)
        if os.path.isdir(source):
            shutil.rmtree(cible, ignore_errors=True)
            shutil.copytree(source, cible)
        elif os.path.isfile(source):
            shutil.copy2(source, cible)
        elif os.path.isdir(cible):
            shutil.rmtree(cible, ignore_errors=True)
        elif os.path.isfile(cible):
            os.remove(cible)
    shutil.rmtree(dossier, ignore_errors=True)


def executer(etapes=ETAPES, python=None, racine=None, securiser=True):
    """Lance les étapes dans l'ordre ; voir les codes de sortie du module."""
    python = python or sys.executable
    racine = racine or "."
    sauvegarde = sauvegarder(racine) if securiser else None
    degradees = []
    for etape in etapes:
        nom, args = etape[0], etape[1]
        critique = etape[2] if len(etape) > 2 else True
        depart = time.monotonic()
        code = subprocess.run([python, *args], cwd=racine).returncode
        duree = time.monotonic() - depart
        etat = "ok" if code == 0 else "ÉCHEC (%d)" % code
        print("— %s : %s en %.0f s" % (nom, etat, duree), flush=True)
        if not code:
            continue
        if critique:
            print("Arrêt : les étapes suivantes partiraient sur des données "
                  "incomplètes.", flush=True)
            if sauvegarde is not None:
                restaurer(sauvegarde, racine)
                print("Fichiers livrés restaurés : la dernière version valide "
                      "reste en ligne.", flush=True)
            return code
        degradees.append(nom)
        print("Dégradé : l'étape suivante tourne avec les fichiers précédents.",
              flush=True)
    if sauvegarde is not None:
        shutil.rmtree(sauvegarde, ignore_errors=True)
    if degradees:
        print("Passage dégradé (%s) : les données valides sont publiées, le "
              "workflow doit le signaler." % ", ".join(degradees), flush=True)
        return 2
    return 0


def main():
    return executer(racine=os.path.dirname(os.path.dirname(os.path.abspath(__file__))) or ".")


if __name__ == "__main__":
    raise SystemExit(main())
