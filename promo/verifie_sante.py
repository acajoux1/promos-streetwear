"""Contrôle de santé des collectes.

Lancé par le workflow après la publication des données : en cas d'échec, GitHub
prévient le propriétaire du dépôt. Le contrôle ne bloque jamais la publication,
il sert à ce qu'une boutique muette ou des données figées ne passent pas
inaperçues — `etat.html` les affichait déjà, mais personne ne le lisait.
"""
import json
import os
from datetime import datetime, timezone

PROMOS = "data/promos.json"
SANTE = "data/sante.json"
AGE_MAX_H = 3
MIN_ARTICLES = 500
# GitHub Pages plafonne le site à 1 Go, et le dépôt republie ses données à
# chaque passage : à 300 Mo, il reste largement le temps de réagir.
TAILLE_MAX_MO = 300


def charger(chemin):
    try:
        with open(chemin, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def age_heures(maj, maintenant=None):
    maintenant = maintenant or datetime.now(timezone.utc)
    try:
        t = datetime.strptime(str(maj)[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=timezone.utc)
    except (TypeError, ValueError):
        return None
    return (maintenant - t).total_seconds() / 3600


def taille_livree(racine="."):
    """Taille en Mo de ce qui est réellement publié (données, fiches, flux)."""
    total = 0
    for dossier in ("data", "p"):
        for chemin, _, fichiers in os.walk(os.path.join(racine, dossier)):
            for nom in fichiers:
                try:
                    total += os.path.getsize(os.path.join(chemin, nom))
                except OSError:
                    pass
    for nom in ("feed.xml", "sitemap.xml"):
        try:
            total += os.path.getsize(os.path.join(racine, nom))
        except OSError:
            pass
    return total / 1e6


def muettes(promo):
    """Boutiques qui n’ont pas répondu au dernier passage."""
    return [nom for nom, etat in (promo.get("statut") or {}).items()
            if isinstance(etat, dict) and etat.get("ok") is False]


def age_tentative(promo, maintenant=None):
    """Âge de la dernière tentative de collecte, ou None si `collecte` manque."""
    if not promo.get("collecte"):
        return None
    return age_heures(promo.get("collecte"), maintenant)


def diagnostic_releve(promo, maintenant=None, age_max=AGE_MAX_H):
    """Problèmes du relevé publié : la collecte tourne-t-elle, et depuis quand ?

    `promos.json` porte deux dates : `maj` (dernier relevé **complet**) et
    `collecte` (dernière tentative). Une boutique muette fige `maj` alors que
    `collecte` avance : sans cette distinction, le contrôle criait « relevé
    vieux » aussi bien quand le passage horaire était mort que quand une seule
    boutique boudait, et la surveillance relançait la collecte pour rien.

    Trois constats, du plus grave au moins grave :
      - aucune tentative récente : le passage horaire ne tourne plus ;
      - tentative récente, relevé ancien, boutique(s) muette(s) : relevé partiel ;
      - tentative récente, tout le monde répond, relevé ancien : rien ne remonte.
    """
    problemes = []
    age = age_heures(promo.get("maj"), maintenant)
    tentative = age_tentative(promo, maintenant)
    muets = muettes(promo)
    if age is None:
        problemes.append("date de relevé illisible")
    if tentative is None:
        problemes.append("date de collecte absente : relevé publié avant la "
                         "séparation entre relevé complet et tentative")
    elif tentative > age_max:
        problemes.append("aucune tentative de collecte depuis %.0f h (seuil %s h) : "
                         "le passage horaire ne tourne plus" % (tentative, age_max))
    if age is not None and age > age_max:
        if tentative is not None and tentative <= age_max and muets:
            problemes.append("relevé partiel depuis %.0f h : %s n’a pas répondu, "
                             "les autres boutiques sont fraîches" % (age, ", ".join(muets)))
        elif tentative is not None and tentative <= age_max:
            problemes.append("relevé vieux de %.0f h (seuil %s h) alors que la "
                             "collecte tourne : rien n’est remonté" % (age, age_max))
        else:
            problemes.append("relevé vieux de %.0f h (seuil %s h)" % (age, age_max))
    return problemes


def collecte_morte(promo, maintenant=None, age_max=AGE_MAX_H):
    """Vrai quand la panne est côté collecte, pas côté boutique.

    Un relevé partiel garde une vieille date `maj` alors que `collecte` avance :
    relancer ne répare rien, la boutique muette ne répondra pas plus vite. La
    relance est donc réservée au cas où plus aucune tentative n’a lieu — ou au
    fichier absent, qui ne porte aucune date.
    """
    tentative = age_tentative(promo or {}, maintenant)
    if tentative is not None:
        return tentative > age_max
    age = age_heures((promo or {}).get("maj"), maintenant)
    return age is None or age > age_max


def diagnostic(promo, sante, maintenant=None, age_max=AGE_MAX_H, minimum=MIN_ARTICLES,
               taille_mo=None, taille_max=TAILLE_MAX_MO):
    problemes = list(diagnostic_releve(promo, maintenant, age_max))
    items = promo.get("items") or []
    if len(items) < minimum:
        problemes.append(f"{len(items)} articles seulement (seuil {minimum})")
    for nom, etat in (promo.get("statut") or {}).items():
        if etat.get("ok") is False:
            problemes.append(f"{nom} n’a pas répondu (reprise de {etat.get('n', 0)} anciens articles)")
    for nom, etat in (sante.get("boutiques") or {}).items():
        if etat.get("alerte"):
            problemes.append(f"{nom} : {etat.get('n')} articles contre {etat.get('avant')} au relevé précédent")
    if taille_mo is not None and taille_mo > taille_max:
        problemes.append(f"{taille_mo:.0f} Mo publiés (seuil {taille_max} Mo)")
    return problemes


def main():
    promo = charger(PROMOS)
    if not promo:
        print("promos.json absent ou illisible")
        return 1
    problemes = diagnostic(promo, charger(SANTE), taille_mo=taille_livree())
    if not problemes:
        print(f"Collectes en ordre : {len(promo.get('items') or [])} articles")
        return 0
    print("PROBLÈME DE COLLECTE")
    for p in problemes:
        print(" -", p)
    print("Voir etat.html et les journaux du workflow.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
