#!/usr/bin/env python3
"""Canari des fournisseurs IA : un appel minimal par fournisseur, chaque matin.

Les agents histoire (05:20) et notes (06:10) ne se plaignent qu'à leur heure : si
tous les fournisseurs sont à terre, chacun échoue pour la même raison, à vingt
minutes d'intervalle, et il faut lire deux runs pour comprendre qu'il n'y a
qu'un incident. Ce canari pose la question une fois, tôt, avant les deux
passages : **qui répond ?** Il n'écrit aucune donnée et n'appelle pas de modèle
pour autre chose qu'un mot.

Aucun client n'est réécrit ici : `commun.diagnostic_fournisseurs()` fait déjà un
seul essai par fournisseur, sans reprise ni attente, et nomme les muets. Le run
sort en échec dès que plus personne ne répond — c'est `incident.yml` qui ouvre
alors l'issue, comme pour les autres workflows.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "agents"))
import commun as c


def main():
    """0 si au moins un fournisseur répond, 1 sinon — un run vert doit rassurer."""
    if not c.a_une_cle():
        # Sans clé, la question « qui répond ? » n'a pas de réponse : ce n'est
        # pas une panne, c'est un canari qui ne peut rien contrôler. Le dire
        # franchement vaut mieux qu'un vert qui ne prouve rien.
        c.resumer("## Canari des fournisseurs IA\n\n"
                  "**Aucune clé configurée** (`AI_API_KEY` ni `AI_API_KEY_BACKUP`) : "
                  "les agents histoire et notes ne produiront rien. "
                  "Voir Settings → Secrets and variables → Actions.")
        return 1

    essais = c.diagnostic_fournisseurs()
    lignes = ["## Canari des fournisseurs IA", "",
              "| Fournisseur | Modèle | État | Détail | Durée |",
              "| --- | --- | --- | --- | --- |"]
    for f in essais:
        lignes.append("| %s | %s | %s | %s | %.1f s |" % (
            f["nom"], f["modele"], "répond" if f["ok"] else "muet",
            (f["detail"] or "—").replace("|", "\\|")[:200], f["duree"]))
    repond = [f for f in essais if f["ok"]]
    if repond:
        lignes += ["", "**%s** répond : les passages de 05:20 et 06:10 peuvent travailler."
                   % repond[0]["nom"]]
    else:
        lignes += ["", "**Aucun fournisseur ne répond** : l'agent histoire (05:20) et "
                   "les notes (06:10) vont échouer pour la même raison. "
                   "Vérifier les secrets `AI_API_KEY` et `AI_API_KEY_BACKUP`."]
    c.resumer("\n".join(lignes))

    for f in essais:
        c.log("%-10s %-4s %5.1f s  %s" % (f["nom"], "ok" if f["ok"] else "KO",
                                         f["duree"], f["detail"]))
    if not repond:
        c.log("Aucun fournisseur ne répond : les deux agents du matin échoueront.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
