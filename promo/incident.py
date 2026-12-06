#!/usr/bin/env python3
"""Canal d'incident : une issue GitHub par workflow en échec.

Le courriel de GitHub se perd vite, et un échec répété finit par ne plus être
lu. Ici chaque workflow qui échoue ouvre **une seule** issue à son nom, y
ajoute une ligne par passage en échec (dédupliquée par l'URL du run), et la
referme au premier passage vert du même workflow. Aucun service externe, aucun
secret supplémentaire : le jeton fourni par Actions suffit (`issues: write`).

L'issue est un journal, pas un doublon du journal du run : elle porte le nom du
workflow, la branche, l'URL et l'heure, pour retrouver les journaux ensuite.

Les workflows qui appellent les mêmes fournisseurs IA tombent ensemble : le
canari à 05:00, l'histoire à 05:20, les notes à 06:10, la structure le lundi.
Quatre issues pour une seule panne, c'était quatre fois le même diagnostic.
Ils partagent donc une cause commune et **une seule** issue ; les workflows
sans cause partagée gardent la leur.
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

from . import RACINE
from .verifie_sante import AGE_MAX_H, age_heures, age_tentative, charger, muettes

API = "https://api.github.com"
TITRE = "Incident · %s"
LABEL = "incident"

# Cause commune aux workflows qui échouent quand les fournisseurs IA ne
# répondent plus (ils lisent tous `agents/commun.py`). Les autres workflows
# restent leur propre cause : une issue à leur nom.
CAUSE_IA = "Fournisseurs IA"
CAUSES = {
    "Canari des fournisseurs IA": CAUSE_IA,
    "Agent histoire": CAUSE_IA,
    "Notes de style": CAUSE_IA,
    "Agent structure": CAUSE_IA,
}

# Workflows de collecte : leur issue dit ce que le relevé publié montre, sinon
# il fallait ouvrir le journal du run pour distinguer un relevé partiel d'une
# collecte à l'arrêt.
COLLECTE = {"Mise à jour des promos", "Surveillance du site publié"}

# Verdict écrit par `canari_ia.py` et commité par `canari-ia.yml` : il porte le
# statut HTTP du dernier muet, donc l'action à écrire dans l'issue.
VERDICT = RACINE / "data" / "verdict_ia.json"

# Ce que le statut HTTP veut dire pour la personne qui lit l'issue. Un code seul
# ne dit pas s'il faut régénérer une clé, attendre ou changer de modèle.
ACTIONS = {
    400: "requête refusée : corriger `AI_MODEL` / `AI_API_BASE`",
    401: "clé refusée : régénérer `AI_API_KEY` (ou `AI_API_KEY_BACKUP` / `AI_API_KEY_SECOURS`)",
    403: "clé sans droit sur ce modèle : vérifier les droits du compte",
    404: "modèle ou route inconnue : corriger `AI_MODEL` / `AI_API_BASE`",
    429: "quota épuisé : attendre le renouvellement ou ajouter une clé de secours",
    500: "erreur du fournisseur : réessayer plus tard",
    502: "passerelle du fournisseur en panne : réessayer plus tard",
    503: "service surchargé : réessayer plus tard",
}


def action(code):
    """Ce qu'il y a à faire, en une phrase, pour un statut HTTP donné."""
    if not code:
        return ("aucun statut HTTP : lire le journal du run (timeout, réponse "
                "vide ou coupure du transport)")
    return ACTIONS.get(int(code), "statut %s inattendu : lire le journal du run" % code)


def date_iso(texte):
    """Date d'une chaîne ISO de l'API, ou None si elle est inexploitable."""
    try:
        t = datetime.fromisoformat(str(texte).replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return None
    return t.replace(tzinfo=timezone.utc) if t.tzinfo is None else t


def verdict_fichier(max_age_heures=6):
    """Le dernier verdict du canari, s'il est assez récent pour être cru.

    Un verdict de la veille ne dit rien du passage du jour : au-delà de six
    heures, l'issue se rabat sur les seules lignes du run plutôt que de
    recopier une panne peut-être déjà réparée. Même règle que
    `commun.verdict_canari()`.
    """
    try:
        with open(VERDICT, encoding="utf-8") as f:
            v = json.load(f)
    except (OSError, ValueError):
        return {}
    if not isinstance(v, dict) or not v.get("quand"):
        return {}
    t = date_iso(v["quand"])
    if t is None:
        return {}
    if (datetime.now(timezone.utc) - t).total_seconds() > max_age_heures * 3600:
        return {}
    return v


def constat_ia(verdict):
    """Ce que le canari a vu, traduit en action ; rien s'il n'a rien vu de tel."""
    if not isinstance(verdict, dict):
        return []
    if not (verdict.get("panne") or verdict.get("degrade")):
        return []
    lignes = []
    if verdict.get("muets"):
        lignes.append("- fournisseur(s) muet(s) : %s" % ", ".join(verdict["muets"]))
    if verdict.get("repondants"):
        lignes.append("- fournisseur(s) qui répondent : %s"
                      % ", ".join(verdict["repondants"]))
    if verdict.get("detail"):
        lignes.append("- constat du canari : %s" % verdict["detail"])
    lignes.append("- action : %s" % action(verdict.get("code")))
    if verdict.get("repli") is False:
        lignes.append("- **aucun repli configuré** (`AI_API_KEY_BACKUP` et "
                      "`AI_API_KEY_SECOURS` vides) : une panne du principal "
                      "arrête tous les agents.")
    lignes.append("")
    return lignes


def constat_collecte(promo=None, maintenant=None):
    """Ce que le dernier relevé publié dit de la panne, en trois cas.

    `promos.json` sépare `maj` (dernier relevé complet) et `collecte` (dernière
    tentative) : l'issue peut donc annoncer « relevé partiel, une boutique
    muette, rien à relancer » ou « plus aucune tentative, la collecte est à
    l'arrêt », au lieu de la seule URL du passage en échec. Sans cette
    distinction, les deux pannes s'écrivaient pareil et la seconde seule
    méritait une relance.
    """
    if promo is None:
        promo = charger("data/promos.json")
    if not isinstance(promo, dict) or not promo:
        return ["- relevé illisible : `data/promos.json` absent ou hors contrat", ""]
    age = age_heures(promo.get("maj"), maintenant)
    tentative = age_tentative(promo, maintenant)
    muets = muettes(promo)
    quand = "%.0f" % age if age is not None else "?"
    lignes = []
    if tentative is None:
        lignes.append("- relevé sans date de tentative : impossible de distinguer "
                      "un relevé partiel d’une collecte à l’arrêt")
    elif tentative > AGE_MAX_H:
        lignes.append("- **la collecte ne tourne plus** : dernière tentative il y a "
                      "%.0f h (seuil %s h)" % (tentative, AGE_MAX_H))
        lignes.append("- action : relancer le workflow ; s’il tourne sans écrire "
                      "`promos.json`, lire son journal")
    elif muets:
        lignes.append("- **relevé partiel** : la collecte tourne (tentative il y a "
                      "%.0f h) mais %s n’a pas répondu ; les prix restent ceux du "
                      "dernier relevé complet, il y a %s h"
                      % (tentative, ", ".join(muets), quand))
        lignes.append("- action : rien à relancer, la boutique muette est seule en "
                      "cause ; le passage horaire retentera")
    else:
        lignes.append("- **relevé complet** : toutes les boutiques ont répondu "
                      "(relevé il y a %s h), la panne n’est pas dans les données" % quand)
        lignes.append("- action : lire le journal du run (tests, publication ou Pages)")
    lignes.append("")
    return lignes


def membres(workflow):
    """Les workflows qui partagent la cause de celui-ci, lui compris."""
    famille = cause(workflow)
    noms = sorted(n for n, c in CAUSES.items() if c == famille)
    return noms or [workflow]




def cause(workflow):
    """Cause à regrouper : la famille du workflow, ou lui-même s'il est seul."""
    nom = (workflow or "").strip()
    return CAUSES.get(nom, nom)


def titre(workflow):
    return TITRE % cause(workflow)


def requete(chemin, methode="GET", charge=None, jeton="", base=API, timeout=20):
    """(code HTTP, objet JSON ou None) ; code 0 si le réseau n'a pas répondu."""
    data = json.dumps(charge).encode("utf-8") if charge is not None else None
    entetes = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "promos-incident/1.0",
    }
    if jeton:
        entetes["Authorization"] = "Bearer " + jeton
    if data is not None:
        entetes["Content-Type"] = "application/json"
    req = urllib.request.Request(base + chemin, data=data, method=methode,
                                 headers=entetes)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            corps = r.read().decode("utf-8", "replace")
            return r.getcode(), (json.loads(corps) if corps.strip() else None)
    except urllib.error.HTTPError as e:
        return e.code, None
    except (urllib.error.URLError, TimeoutError, OSError):
        return 0, None


def identifiants(depot, jeton, requete=requete):
    """Nom de workflow → identifiant, ou None si l'API ne répond pas."""
    code, data = requete("/repos/%s/actions/workflows?per_page=100" % depot, jeton=jeton)
    if code != 200 or not isinstance(data, dict):
        return None
    return {(w.get("name") or "").strip(): w.get("id")
            for w in data.get("workflows") or [] if w.get("id")}


def dernier_run(depot, ident, jeton, requete=requete):
    """(conclusion, date) du dernier run de ce workflow.

    ("", None) s'il n'y en a aucun, None si l'API ne répond pas — deux cas à
    ne pas confondre : un workflow jamais lancé ne bloque rien, une API muette
    empêche de conclure. La date, elle, sert à distinguer un échec d'avant
    l'incident d'un échec qui l'entretient.
    """
    code, data = requete(
        "/repos/%s/actions/workflows/%s/runs?per_page=1" % (depot, ident), jeton=jeton)
    # Une réponse 200 sans la bonne forme ne dit rien : on ne conclut pas.
    if code != 200 or not isinstance(data, dict) or "workflow_runs" not in data:
        return None
    runs = data.get("workflow_runs") or []
    if not runs:
        return "", None
    run = runs[0]
    quand = run.get("created_at") or run.get("run_started_at") or run.get("updated_at")
    return (run.get("conclusion") or "").lower(), date_iso(quand)


# Pages de commentaires lues au plus quand il faut paginer : 5 000
# commentaires, bien au-delà de ce qu'une issue d'incident peut accumuler.
PAGES_MAX = 50


def page_de_commentaires(depot, numero, jeton, requete, taille, page):
    """(dates lisibles, nombre de commentaires) d'une page, ou None si illisible."""
    code, data = requete(
        "/repos/%s/issues/%d/comments?per_page=%d&page=%d"
        % (depot, numero, taille, page), jeton=jeton)
    if code != 200 or not isinstance(data, list):
        return None
    dates = [date_iso(c.get("created_at")) for c in data if isinstance(c, dict)]
    return [d for d in dates if d is not None], len(data)


def dernier_commentaire(depot, numero, jeton, requete=requete, taille=100):
    """Date du dernier commentaire de l'issue, ou None si elle est illisible.

    L'API rend les commentaires du plus ancien au plus récent : sur une longue
    panne (un commentaire par run en échec), la première page ne porte pas le
    vrai dernier. L'issue, elle, donne son nombre de commentaires : on en déduit
    la dernière page et on la lit directement, au lieu d'en parcourir cinquante.
    Si ce compte est illisible, ou si la page annoncée ne rend rien (compte
    périmé), on retombe sur la lecture page après page, bornée par `PAGES_MAX`.
    """
    code, issue = requete("/repos/%s/issues/%d" % (depot, numero), jeton=jeton)
    nombre = issue.get("comments") if code == 200 and isinstance(issue, dict) else None
    if isinstance(nombre, bool) or not isinstance(nombre, int) or nombre < 0:
        nombre = None
    if nombre:
        lues = page_de_commentaires(
            depot, numero, jeton, requete, taille, (nombre - 1) // taille + 1)
        if lues is not None and lues[0]:
            return max(lues[0])
    dernier = None
    for page in range(1, PAGES_MAX + 1):
        lues = page_de_commentaires(depot, numero, jeton, requete, taille, page)
        if lues is None:
            return None
        dates, combien = lues
        if dates:
            dernier = max(dates)
        if combien < taille:
            return dernier
    return dernier


def membres_en_echec(depot, workflow, jeton, requete=requete, depuis=None):
    """(workflows de la même cause encore en échec, état lisible ?).

    `depuis` est la date du dernier commentaire de l'issue : un membre dont le
    dernier run est plus ancien n'a pas retenté depuis, et son échec d'alors ne
    doit pas retenir l'issue. Sans quoi un workflow hebdomadaire, tombé une
    fois, la garderait ouverte jusqu'au lundi suivant.
    """
    autres = [n for n in membres(workflow) if n != workflow]
    vus = identifiants(depot, jeton, requete)
    if vus is None:
        return [], False
    en_echec = []
    for nom in autres:
        if nom not in vus:
            continue  # workflow retiré : il ne retient plus l'issue ouverte
        etat = dernier_run(depot, vus[nom], jeton, requete)
        if etat is None:
            return [], False
        conclusion, quand = etat
        if not conclusion or conclusion == "success":
            continue
        if depuis and quand and quand < depuis:
            continue  # pas retenté depuis le dernier commentaire de l'issue
        en_echec.append(nom)
    return en_echec, True


def titres(workflow):
    """Titres acceptés pour la cause : le courant, puis ceux d'avant le regroupement.

    Avant « Fournisseurs IA », chaque workflow ouvrait sa propre issue
    (« Incident · Agent histoire », « Incident · Notes de style »). Depuis le
    regroupement, `trouver` ne cherchait que le nouveau titre : ces deux issues
    ne pouvaient plus se refermer, jamais. On les accepte donc encore.
    """
    noms = [titre(workflow)]
    for membre in membres(workflow):
        ancien = TITRE % membre
        if ancien not in noms:
            noms.append(ancien)
    return noms


def trouver(depot, workflow, jeton, requete=requete):
    """Numéro de l'issue d'incident ouverte pour la cause de ce workflow, sinon None."""
    attendus = titres(workflow)
    recherche = urllib.parse.quote("repo:%s is:issue is:open label:%s" % (depot, LABEL),
                                   safe=":%")
    code, data = requete("/search/issues?q=" + recherche + "&per_page=50", jeton=jeton)
    if code != 200 or not isinstance(data, dict):
        return None
    for issue in data.get("items") or []:
        if (issue.get("title") or "").strip() in attendus:
            return issue.get("number")
    return None


def corps(workflow, url, branche="", quand=None, verdict=None):
    quand = quand or datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    famille = cause(workflow)
    if famille != workflow:
        entete = ("Le workflow **%s** a échoué : cause commune « **%s** ». "
                  "Une seule issue pour tous les workflows qui en dépendent."
                  % (workflow, famille))
    else:
        entete = "Le workflow **%s** a échoué." % workflow
    lignes = [entete, ""]
    if famille == CAUSE_IA:
        lignes += constat_ia(verdict)
    elif famille in COLLECTE:
        lignes += constat_collecte()
    lignes += [
        "- workflow : %s" % workflow,
        "- passage : %s" % (url or "URL inconnue"),
        "- branche : %s" % (branche or "?"),
        "- constaté le : %s" % quand, "",
        "L’issue se referme quand tous les workflows de cette cause auront "
        "retenté et seront repassés au vert (celui qui n’a pas retenté depuis "
        "le dernier commentaire ne la retient pas). Les journaux restent sur "
        "la page du run."]
    return "\n".join(lignes)


def assurer_label(depot, jeton, requete=requete):
    requete("/repos/%s/labels" % depot, "POST",
            {"name": LABEL, "color": "d93f0b",
             "description": "Passage automatique en échec"}, jeton=jeton)


def fermer(depot, workflow, jeton, requete=requete):
    numero = trouver(depot, workflow, jeton, requete)
    if numero is None:
        return "aucun incident ouvert"
    famille = cause(workflow)
    if famille == CAUSE_IA:
        # Le canari écrit `panne` tant que personne ne répond. Un passage vert
        # pendant une panne connue (les agents s'arrêtent proprement) ne doit
        # pas refermer l'issue : la panne, elle, n'est pas réparée.
        verdict = verdict_fichier()
        if verdict.get("panne"):
            return ("issue gardée ouverte : le canari ne voit toujours aucun "
                    "fournisseur répondre")
    if famille != workflow:
        # Une cause n'est réparée que quand tous ses workflows sont verts : le
        # canari peut repasser avant l'histoire, et fermer là-dessus enterrait
        # l'incident alors que les notes échouaient encore.
        restants, lisibles = membres_en_echec(
            depot, workflow, jeton, requete,
            depuis=dernier_commentaire(depot, numero, jeton, requete))
        if not lisibles:
            return "issue gardée ouverte : état des autres workflows illisible"
        if restants:
            return "issue gardée ouverte : %s pas encore au vert" % ", ".join(restants)
        reprise = ("Reprise : le workflow **%s** est repassé au vert et tous les "
                   "workflows de la cause « %s » le sont aussi." % (workflow, famille))
    else:
        reprise = "Reprise : le workflow **%s** est repassé au vert." % workflow
    requete("/repos/%s/issues/%d/comments" % (depot, numero), "POST",
            {"body": reprise}, jeton=jeton)
    code, _ = requete("/repos/%s/issues/%d" % (depot, numero), "PATCH",
                      {"state": "closed"}, jeton=jeton)
    return "fermé" if code == 200 else "fermeture refusée (HTTP %s)" % code


def signaler(workflow, url, conclusion, branche="", jeton="", depot="", requete=requete):
    """Ouvre, commente ou ferme l'issue d'incident ; retourne ce qui a été fait."""
    if not jeton or not depot:
        return "sans jeton ou sans dépôt : rien à signaler"
    if conclusion != "failure":
        return fermer(depot, workflow, jeton, requete)

    numero = trouver(depot, workflow, jeton, requete)
    texte = corps(workflow, url, branche, verdict=verdict_fichier())
    if numero is not None:
        code, comments = requete(
            "/repos/%s/issues/%d/comments?per_page=100" % (depot, numero), jeton=jeton)
        if code == 200 and any(url and url in (c.get("body") or "")
                               for c in comments or []):
            return "déjà signalé"
        code, _ = requete("/repos/%s/issues/%d/comments" % (depot, numero), "POST",
                          {"body": texte}, jeton=jeton)
        return "commenté" if code in (200, 201) else "commentaire refusé (HTTP %s)" % code

    assurer_label(depot, jeton, requete)
    code, _ = requete("/repos/%s/issues" % depot, "POST",
                      {"title": titre(workflow), "body": texte, "labels": [LABEL]},
                      jeton=jeton)
    return "ouvert" if code == 201 else "ouverture refusée (HTTP %s)" % code


def main(argv=None):
    ap = argparse.ArgumentParser(description="Signale un passage en échec.")
    ap.add_argument("--workflow", required=True, help="nom du workflow en échec")
    ap.add_argument("--url", default="", help="URL du run")
    ap.add_argument("--conclusion", default="failure", help="conclusion du run")
    ap.add_argument("--branche", default="", help="branche du run")
    args = ap.parse_args(argv)

    depot = os.environ.get("GITHUB_REPOSITORY", "")
    jeton = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN") or ""
    fait = signaler(args.workflow, args.url, args.conclusion, args.branche,
                    jeton, depot)
    print("%s : %s" % (args.workflow, fait))
    return 0 if not fait.startswith(("ouverture refusée", "commentaire refusé")) else 1


if __name__ == "__main__":
    sys.exit(main())
