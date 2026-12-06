#!/usr/bin/env python3
"""Le bot qui écrit les descriptions produit.

Il tourne dans sa propre tâche planifiée (`agent-notes.yml`) : à chaque
passage, il choisit quelques articles sans description (ou dont la description
a vieilli), demande un texte court au modèle, vérifie la réponse puis l'écrit
dans `data/descriptions.json`. Le site lit ce fichier à la demande : s'il est
absent ou vide, les fiches s'affichent exactement comme avant.

Le catalogue est bien trop grand pour être couvert par douze notes par jour :
la politique est donc explicite — les 300 articles à la plus forte remise
forment la cible, et leur couverture est mesurée à chaque passage. Un bloc
`_etat` (dernier code, dernière réussite, couverture) est écrit même sans clé,
pour qu'une panne de fournisseur se voie sur `etat.html` au lieu de ressembler
à une journée sans nouveauté. Rien n'y change d'un passage à l'autre sans
nouvelle note : la tâche ne produit donc pas de commit vide.

Aucune clé n'est écrite ici. Sans aucune clé (principal ni secours), le script
ne fait rien et sort avec le code 0, donc la tâche de collecte n'échoue jamais
à cause de lui.

En revanche, quand des clés existent mais que **tous** les fournisseurs échouent
(429, 5xx, panne de transport) même après la nouvelle tentative de
`commun.appeler()`, le passage sort avec le code 1 : un run vert qui n'écrit
rien laisserait croire à une journée sans nouveauté. Les articles concernés
restent hors du cache, donc rien n'est gelé : ils seront repris au passage
suivant.

L'appel passe par `agents/commun.py`, comme les deux agents : il hérite donc du
repli automatique quand le principal refuse pour clé, quota ou modèle inconnu,
répond par une erreur serveur ou laisse le transport casser (timeout, réseau) :
`AI_API_KEY_BACKUP` (Gemini par défaut), puis `AI_API_KEY_SECOURS` (Groq) si
le secours est tombé aussi.

Variables d'environnement :
  AI_API_KEY           clé du fournisseur principal
  AI_API_BASE          base compatible OpenAI (défaut : Z.ai)
  AI_MODEL             modèle (défaut : glm-4.5-flash)
  AI_API_KEY_BACKUP    clé(s) de secours, séparées par des virgules
  AI_API_BASE_BACKUP   base(s) de secours (défaut : Gemini)
  AI_MODEL_BACKUP      modèle(s) de secours (défaut : gemini-3.5-flash-lite)
  AI_API_KEY_SECOURS   clé(s) de la troisième voie, après le secours (défaut : Groq)
  AI_API_BASE_SECOURS  base(s) de la troisième voie (défaut : https://api.groq.com/openai/v1)
  AI_MODEL_SECOURS     modèle(s) de la troisième voie (défaut : openai/gpt-oss-120b)
"""
import argparse
import json
import re
import sys
import time
from datetime import datetime, timezone

from . import RACINE

sys.path.insert(0, str(RACINE / "agents"))
import commun  # noqa: E402 — le module partagé porte l'appel et son repli

PROMOS = RACINE / "data" / "promos.json"
CACHE = RACINE / "data" / "descriptions.json"

MIN_LEN, MAX_LEN = 60, 320
# Politique de couverture : les articles à la plus forte remise d'abord.
CIBLE_TOP = 300

SYSTEM = (
    "Tu écris les notes de style d'un radar de promos streetwear, en français. "
    "Deux phrases au maximum, 240 caractères, ton posé et précis, jamais publicitaire. "
    "Tu décris la pièce à partir de son nom, de sa marque et de sa catégorie : "
    "silhouette, matière, détail, place dans l'histoire de la marque. "
    "Interdit : inventer une matière, une date, un lieu ou une collaboration absents du nom ; "
    "parler de prix, de stock ou de livraison ; les emojis, les guillemets, le markdown, "
    "les formules comme « découvrez », « plongez », « ne manquez pas ». "
    "Réponds uniquement par le texte, sans préambule."
)


def lire_json(path, defaut):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return defaut


def ecrire_json(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")
    tmp.replace(path)


def age_jours(iso):
    try:
        t = datetime.fromisoformat(iso.replace("Z", "+00:00"))
    except (AttributeError, ValueError):
        return 10 ** 6
    if t.tzinfo is None:
        t = t.replace(tzinfo=timezone.utc)
    return (datetime.now(timezone.utc) - t).days


def note_de(cache, lien):
    """Texte déjà en cache pour ce lien, quel que soit le format de l'entrée."""
    entree = cache.get(lien)
    if isinstance(entree, dict):
        return (entree.get("d") or "").strip()
    return entree.strip() if isinstance(entree, str) else ""


def decrivables(items):
    """Articles qui méritent une note : lien exploitable et nom lisible."""
    return [x for x in items
            if (x.get("lien") or "").startswith("http")
            and len((x.get("nom") or "").strip()) >= 8]


def prioritaires(items, cible=CIBLE_TOP):
    """Les articles de la cible : les plus fortes remises d'abord."""
    retenus = decrivables(items)
    retenus.sort(key=lambda x: (-(x.get("remise") or 0), x.get("nom") or ""))
    return retenus[:cible]


def couverture(items, cache, cible=CIBLE_TOP):
    """Part de la cible qui a déjà une note (0 à 1)."""
    top = prioritaires(items, cible)
    if not top:
        return 0.0
    return sum(1 for x in top if note_de(cache, x["lien"])) / len(top)


def choisir(items, cache, limit, refresh_days):
    """Sans description d'abord, puis les plus anciennes, à remise égale."""
    neufs, vieux = [], []
    for x in decrivables(items):
        lien = (x.get("lien") or "").strip()
        entree = cache.get(lien)
        if not note_de(cache, lien):
            neufs.append(x)
        elif isinstance(entree, dict) and age_jours(entree.get("t")) >= refresh_days:
            vieux.append(x)
    cle = lambda x: (-(x.get("remise") or 0), x.get("nom") or "")
    neufs.sort(key=cle)
    vieux.sort(key=cle)
    return (neufs + vieux)[:limit]


def prompt(x):
    tailles = x.get("tailles") or []
    bouts = [
        "Marque : " + str(x.get("marque") or ""),
        "Modèle : " + str(x.get("nom") or ""),
        "Boutique : " + str(x.get("boutique") or ""),
        "Catégories : " + ", ".join(x.get("cat") or []),
    ]
    if tailles:
        bouts.append("Tailles proposées : " + ", ".join(str(t) for t in tailles[:12]))
    return "\n".join(bouts)


def appeler(texte):
    """Une note de style, par le module partagé : repli Gemini inclus.

    Les réessais, la désactivation de `thinking` et la bascule sur refus
    (401/403/404/429) sont dans `commun.appeler()`, pas ici.
    """
    return commun.appeler(SYSTEM, texte, temperature=0.5, max_tokens=300, essais=3)


def nettoyer(texte):
    t = (texte or "").strip()
    t = re.sub(r"^```[a-z]*\s*|\s*```$", "", t)
    t = re.sub(r"[*_#>`]", "", t)
    t = re.sub(r"^[«\"'“”\s]+|[»\"'“”\s]+$", "", t)
    t = re.sub(r"\s+", " ", t)
    return t.strip()


def valide(t):
    if not (MIN_LEN <= len(t) <= MAX_LEN):
        return False
    if re.search(r"https?:|www\.|\d+\s*€|€\s*\d+", t):
        return False
    if not re.search(r"[.!?]$", t):
        return False
    return True


def main():
    ap = argparse.ArgumentParser(description="Écrit les descriptions produit.")
    ap.add_argument("--limit", type=int, default=12, help="articles traités par passage")
    ap.add_argument("--refresh-days", type=int, default=45, help="âge avant réécriture")
    ap.add_argument("--budget", type=int, default=480,
                    help="secondes de travail par passage (0 : sans limite)")
    ap.add_argument("--dry-run", action="store_true", help="n'appelle pas l'API")
    args = ap.parse_args()

    promos = lire_json(PROMOS, {}).get("items") or []
    cache_brut = lire_json(CACHE, {})
    cache = cache_brut.get("items") if isinstance(cache_brut, dict) else {}
    cache = cache if isinstance(cache, dict) else {}
    maintenant = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    etat = dict(cache_brut.get("_etat") or {}) if isinstance(cache_brut, dict) else {}
    ancien_maj = cache_brut.get("_maj") if isinstance(cache_brut, dict) else None
    ecrits, echecs, pannes = 0, 0, 0
    derniere_erreur = None
    avec_cle = [f for f in commun.fournisseurs() if f.get("cle")]

    def enregistrer(code, erreur=None):
        etat.update({
            "dernier_code": code,
            "notes": len(cache),
            "couverture_top": round(couverture(promos, cache), 3),
            # Avec un repli, une clé refusée ne coûte qu'un essai ; sans repli,
            # elle arrête tout jusqu'au lendemain. `etat.html` le dit.
            "repli": len(avec_cle) > 1,
        })
        if code == "panne":
            # Depuis quand : gardé d'un passage à l'autre, sinon une panne de
            # trois jours se lit comme trois pannes d'une heure.
            etat["panne_depuis"] = etat.get("panne_depuis") or maintenant
            if erreur is not None:
                etat["panne_code"] = erreur.code
                etat["panne_fournisseur"] = (erreur.echecs[-1][0]
                                             if erreur.echecs else "")
        else:
            etat.pop("panne_depuis", None)
            etat.pop("panne_code", None)
            etat.pop("panne_fournisseur", None)
        reussi = commun.dernier_appel().get("nom")
        if reussi:
            etat["fournisseur"] = reussi
        contenu = {"_etat": etat, "items": cache}
        maj = maintenant if ecrits else ancien_maj
        if maj:
            contenu["_maj"] = maj
        ecrire_json(CACHE, contenu)

    if not commun.a_une_cle():
        print("Aucune clé d'API (ni AI_API_KEY, ni AI_API_KEY_BACKUP, ni "
              "AI_API_KEY_SECOURS) : descriptions inchangées.")
        enregistrer("sans_cle")
        return 0

    # Le canari de 05:00 a déjà posé la question : quand personne ne répond,
    # refaire douze appels à 06:10 ne produit rien de plus et retarde l'issue.
    raison = commun.canari_muet()
    if raison:
        # Panne déjà signalée par le canari : le passage reste vert, l'issue
        # ouverte n'est pas commentée une fois de plus, et l'état de panne est
        # quand même enregistré pour que `etat.html` la montre.
        connu = commun.panne_connue()
        print("Passage sauté (%s) : %s." % ("panne connue" if connu else "panne", raison))
        commun.resumer("## Notes de style\n\n%s — passage sauté : %s."
                       % ("**Dégradé** (panne connue)" if connu else "Passage sauté", raison))
        if connu:
            commun.annotation("warning", "Panne IA connue, passage sauté : %s" % raison)
        enregistrer("panne")
        return 0 if connu else 1

    cible = choisir(promos, cache, args.limit, args.refresh_days)
    print("%d article(s) à décrire (cache : %d, couverture de la cible : %.1f %%)."
          % (len(cible), len(cache), 100 * couverture(promos, cache)))
    if args.dry_run:
        for x in cible:
            print(" -", x.get("marque"), "·", x.get("nom"))
        return 0

    # Un passage doit rester borné : douze articles à soixante secondes
    # dépassaient le quart d'heure du workflow, qui était tué sans rien dire.
    echeance = time.monotonic() + args.budget if args.budget > 0 else None
    for rang, x in enumerate(cible):
        if echeance is not None and time.monotonic() >= echeance:
            print("Budget de %d s épuisé : %d article(s) laissé(s) au passage suivant."
                  % (args.budget, len(cible) - rang))
            break
        lien = x["lien"]
        try:
            brut = appeler(prompt(x))
        except commun.Echec as e:
            derniere_erreur = e
            # Le repli a déjà fait son travail ; `code` dit ce qui a bloqué à la fin.
            print("%s sur %s" % (e, lien[:60]))
            echecs += 1
            # Panne : les fournisseurs ne répondent pas, ce n'est pas l'article
            # qui est en cause. Insister sur les autres ne servirait à rien et
            # la marque n'entre pas au cache, donc elle n'est pas gelée.
            if getattr(e, "panne", False) or e.code in (401, 403, 429) \
                    or e.code in commun.PASSAGERES:
                pannes += 1
                break
            if e.code is None:
                break  # réponse inutilisable : le suivant peut encore passer
            continue
        texte = nettoyer(brut)
        if not valide(texte):
            print("Réponse écartée (%d car.) pour %s" % (len(texte), lien[:60]))
            echecs += 1
            continue
        cache[lien] = {"d": texte, "t": datetime.now(timezone.utc).replace(microsecond=0).isoformat()}
        ecrits += 1
        time.sleep(0.8)

    if pannes:
        code = "panne"
    elif ecrits and echecs:
        code = "partiel"
    elif ecrits:
        code = "ok"
    elif echecs:
        code = "echec"
    else:
        code = "ok"
    if ecrits:
        etat["derniere_reussite"] = maintenant
    enregistrer(code, derniere_erreur)
    print("%d description(s) écrite(s), %d écartée(s) ; couverture de la cible : %.1f %%."
          % (ecrits, echecs, 100 * couverture(promos, cache)))
    if pannes:
        # Une panne de fournisseur n'est pas « rien de neuf » : le run doit le dire.
        print("Panne des fournisseurs : appel au modèle impossible après une nouvelle "
              "tentative ; le passage sort en échec, les articles seront repris ensuite.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
