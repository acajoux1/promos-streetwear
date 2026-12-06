#!/usr/bin/env python3
"""Canari des fournisseurs IA : un appel minimal par fournisseur, chaque matin.

Les agents histoire (05:20) et notes (06:10) ne se plaignent qu'à leur heure : si
tous les fournisseurs sont à terre, chacun échoue pour la même raison, à vingt
minutes d'intervalle, et il faut lire deux runs pour comprendre qu'il n'y a
qu'un incident. Ce canari pose la question une fois, tôt, avant les deux
passages : **qui répond ?** Il n'écrit aucune donnée métier et n'appelle pas de
modèle pour autre chose qu'un mot (et un objet JSON de contrat).

Aucun client n'est réécrit ici : `commun.diagnostic_fournisseurs()` fait déjà un
seul essai par fournisseur, sans reprise ni attente, et nomme les muets.

Un canari sans clé n'est pas en panne : il le dit et sort en 0, sans ouvrir
d'issue (les agents, eux, s'arrêtent proprement faute de clé).

Trois états, et trois suites :

- **vert** : tout le monde répond. Le passage est vert et rien ne s'ouvre.
- **dégradé** : au moins un répond, au moins un est muet. Le run reste vert au
  premier passage (un fournisseur en surcharge n'est pas un incident), mais le
  résumé affiche un bandeau et GitHub une annotation. Au deuxième passage
  dégradé consécutif, le run sort en échec et `incident.yml` ouvre l'issue : un
  muet qui dure, ce n'est plus une surprise.
- **panne** : personne ne répond. Le premier passage de la panne sort en échec
  (l'issue d'incident s'ouvre), puis les suivants restent **verts avec une
  annotation** et un résumé qui dit depuis quand la panne dure : sans cela,
  chaque matin ajoutait un commentaire à une issue déjà ouverte, pendant des
  semaines, et le rouge permanent ne se lisait plus. `incident.py` refuse de
  refermer l'issue tant que le canari ne voit aucun répondant.

Le verdict du jour est écrit dans `data/verdict_ia.json` et commité par
`canari-ia.yml` : les agents du matin le lisent (`commun.canari_muet()`) et
s'arrêtent sans refaire le même diagnostic, et `incident.py` y lit le statut
HTTP pour traduire la panne en action.
"""
import sys
from datetime import datetime, timezone

from . import RACINE

sys.path.insert(0, str(RACINE / "agents"))
import commun as c

VERDICT = "data/verdict_ia.json"
HISTORIQUE = 30       # durées gardées par fournisseur, pour la tendance
PASSAGES_DEGRADES = 2  # au-delà, un fournisseur muet mérite une issue
PASSAGES_PANNE = 2     # au-delà, la panne est connue : plus de rouge ni de commentaire


def mediane(valeurs):
    """La médiane d'une liste, ou None si elle est vide."""
    if not valeurs:
        return None
    tri = sorted(valeurs)
    milieu = len(tri) // 2
    if len(tri) % 2:
        return tri[milieu]
    return round((tri[milieu - 1] + tri[milieu]) / 2, 2)


def durees(anciennes, essais):
    """L'historique des durées par fournisseur, enrichi du passage et borné."""
    hist = dict(anciennes) if isinstance(anciennes, dict) else {}
    for f in essais:
        suite = list(hist.get(f["nom"]) or [])[-(HISTORIQUE - 1):]
        suite.append(round(float(f.get("duree") or 0.0), 2))
        hist[f["nom"]] = suite
    return hist


def debut_panne(ancien):
    """Le premier jour connu de la panne, pour que le résumé la date.

    Le verdict précédent fait foi. Au premier passage après l'ajout du
    compteur il n'en porte pas encore : `descriptions.json` garde alors la date
    où les notes de style ont commencé à échouer — la même panne de
    fournisseurs, vue de l'autre bout.
    """
    notes = (c.lire_json("data/descriptions.json", {}) or {}).get("_etat") or {}
    dates = [str(d) for d in (
        ancien.get("panne_depuis") if isinstance(ancien, dict) else None,
        notes.get("panne_depuis")) if d]
    if dates:
        return min(dates)
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def constat(essais):
    """Ce qui cloche, en une ligne : « Gemini (HTTP 503 : …) »."""
    return " ; ".join(
        "%s (%s)" % (f["nom"], (f.get("detail") or "muet").strip())
        for f in essais if not f.get("ok"))


def contrat(essais):
    """La ligne du contrat JSON, ou "" si la question n'a pas été posée."""
    repond = [f for f in essais if f.get("ok") and f.get("contrat") is not None]
    if not repond:
        return ""
    fautifs = [f["nom"] for f in repond if not f["contrat"]]
    if not fautifs:
        return ("**Contrat JSON** : les fournisseurs qui répondent renvoient bien "
                "l'objet demandé.")
    return ("**Contrat JSON** : %s ne renvoie pas l'objet demandé — l'agent "
            "structure perd sa sortie structurée et retombe sur du texte à "
            "découper." % ", ".join(fautifs))


def main():
    """0 tant que la panne n'est pas nette, 1 sinon — un run vert doit rassurer."""
    if not c.a_une_cle():
        # Sans clé, la question « qui répond ? » n'a pas de réponse : ce n'est
        # pas une panne, c'est un canari qui ne peut rien contrôler. Le dire
        # franchement, sans ouvrir d'issue ni faire rougir le passage : le
        # contraire ouvrait un incident quotidien pour une clé absente, alors
        # que les agents, eux, s'arrêtent proprement.
        c.resumer("## Canari des fournisseurs IA\n\n"
                  "**Aucune clé configurée** (`AI_API_KEY`, `AI_API_KEY_BACKUP` "
                  "ni `AI_API_KEY_SECOURS`) : "
                  "les agents histoire et notes ne produiront rien — ce n'est pas "
                  "une panne, le canari n'a simplement rien à contrôler.\n"
                  "Voir Settings → Secrets and variables → Actions.")
        c.log("Aucune clé configurée : canari sans objet, passage vert.")
        return 0

    ancien = c.lire_json(VERDICT, {}) or {}
    if not isinstance(ancien, dict):
        ancien = {}
    essais = c.diagnostic_fournisseurs(contrat=True)
    repond = [f for f in essais if f.get("ok")]
    muets = [f for f in essais if not f.get("ok")]
    panne = not repond
    degrade = bool(repond) and bool(muets)
    suites = int(ancien.get("suites_degrade") or 0) + 1 if degrade else 0
    # Une panne ne s'annonce qu'une fois : le premier passage sans fournisseur
    # ouvre l'issue, les suivants sont « dégradés » (verts, annotés) tant que
    # personne ne répond. Sinon chaque matin commentait l'issue déjà ouverte, et
    # un rouge qui dure des semaines ne se lit plus.
    suite = int(ancien.get("suites_panne") or 0)
    if panne and not suite and ancien.get("panne"):
        suite = 1  # verdict écrit avant le compteur : la panne durait déjà
    suites_panne = suite + 1 if panne else 0
    connue = panne and suites_panne >= PASSAGES_PANNE
    debut = debut_panne(ancien) if panne else None
    avec_cle = [f for f in c.fournisseurs() if f.get("cle")]
    repli = len(avec_cle) > 1

    hist = durees(ancien.get("durees"), essais)
    lignes = ["## Canari des fournisseurs IA", "",
              "| Fournisseur | Modèle | État | Détail | Durée | Médiane |",
              "| --- | --- | --- | --- | --- | --- |"]
    for f in essais:
        med = mediane(hist.get(f["nom"]) or [])
        lignes.append("| %s | %s | %s | %s | %.1f s | %s |" % (
            f["nom"], f["modele"], "répond" if f["ok"] else "muet",
            (f["detail"] or "—").replace("|", "\\|")[:200], f["duree"],
            "%.1f s" % med if med is not None else "—"))

    if connue:
        lignes += ["", "**Panne connue depuis le %s (%dᵉ passage)** — aucun fournisseur "
                   "ne répond. Le passage reste vert et l'issue d'incident, déjà "
                   "ouverte, n'est plus commentée : elle se refermera au premier "
                   "passage où quelqu'un répond." % (str(debut)[:10], suites_panne)]
    elif panne:
        lignes += ["", "**Aucun fournisseur ne répond** : l'agent histoire (05:20) et "
                   "les notes (06:10) vont échouer pour la même raison. "
                   "Vérifier les secrets `AI_API_KEY`, `AI_API_KEY_BACKUP` et "
                   "`AI_API_KEY_SECOURS`. "
                   "L'issue d'incident s'ouvre ; les passages suivants resteront "
                   "verts tant que la panne dure."]
    elif degrade:
        if suites >= PASSAGES_DEGRADES:
            lignes += ["", "**Dégradé (%dᵉ passage d'affilée)** — %s ne répond pas ; "
                       "**%s** assure le passage. L'issue d'incident s'ouvre."
                       % (suites, constat(essais), repond[0]["nom"])]
        else:
            lignes += ["", "**Dégradé** — %s ne répond pas ; **%s** assure le passage. "
                       "Pas d'issue au premier passage : le suivant tranche."
                       % (constat(essais), repond[0]["nom"])]
    else:
        lignes += ["", "**%s** répond : les passages de 05:20 et 06:10 peuvent travailler."
                   % repond[0]["nom"]]

    ligne_contrat = contrat(essais)
    if ligne_contrat:
        lignes += ["", ligne_contrat]
    if not repli:
        lignes += ["", "**Aucun repli configuré** (`AI_API_KEY_BACKUP` et "
                   "`AI_API_KEY_SECOURS` vides) : une clé refusée ou un quota "
                   "épuisé arrête tous les agents jusqu'au lendemain. Une clé de "
                   "secours gratuite (Gemini, puis Groq) suffit."]
    c.resumer("\n".join(lignes))

    if connue:
        c.annotation("warning", "Panne IA connue depuis le %s (%dᵉ passage) : %s"
                     % (str(debut)[:10], suites_panne, constat(essais)))
    elif panne:
        c.annotation("error", "Aucun fournisseur IA ne répond : %s" % constat(essais))
    elif degrade:
        c.annotation("warning", "Fournisseur IA muet : %s" % constat(essais))
    if not repli:
        c.annotation("notice", "Aucun repli IA configuré : AI_API_KEY_BACKUP et "
                     "AI_API_KEY_SECOURS sont vides.")

    for f in essais:
        c.log("%-10s %-4s %5.1f s  %s" % (f["nom"], "ok" if f["ok"] else "KO",
                                         f["duree"], f["detail"]))
    if connue:
        c.log("Panne connue (%dᵉ passage) : aucun fournisseur ne répond, passage "
              "laissé vert sans nouveau commentaire." % suites_panne)
    elif panne:
        c.log("Aucun fournisseur ne répond : les deux agents du matin échoueront.")
    elif degrade:
        c.log("Passage dégradé (%d d'affilée) : %s." % (suites, constat(essais)))

    faute = next((f for f in reversed(muets) if f.get("code")), None)
    c.ecrire_json(VERDICT, {
        "quand": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "repondants": [f["nom"] for f in repond],
        "muets": [f["nom"] for f in muets],
        "total": len(essais),
        "panne": panne,
        "connue": connue,
        "panne_depuis": debut,
        "suites_panne": suites_panne,
        "degrade": degrade,
        "suites_degrade": suites,
        "repli": repli,
        "detail": constat(essais)[:300],
        "code": (faute or {}).get("code"),
        "fournisseur": (faute or {}).get("nom", ""),
        "contrat": {f["nom"]: f["contrat"] for f in essais
                    if f.get("contrat") is not None},
        "durees": hist,
    })

    return 1 if (panne and not connue) or (degrade and suites >= PASSAGES_DEGRADES) else 0


if __name__ == "__main__":
    sys.exit(main())
