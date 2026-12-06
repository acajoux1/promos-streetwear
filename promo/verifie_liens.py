#!/usr/bin/env python3
"""Vérifie que les liens des promos répondent encore.

Un lien qui renvoie 404 ou qui ne répond plus ne sert à rien : il faut le
savoir avant que le visiteur ne s'en aperçoive. Ce module fait des requêtes
HEAD (puis GET en repli) et renvoie la liste des liens morts, sans toucher
aux données.
"""
import urllib.error
import urllib.request


def _vivant(code):
    """Un code HTTP est « vivant » s'il est dans la famille 2xx ou 3xx."""
    return 200 <= code < 400


def verifier(liens, timeout=10, ouvrir=None):
    """Renvoie la liste des liens morts parmi `liens`.

    `ouvrir(url, timeout)` peut être injecté pour les tests ; par défaut on
    utilise urllib avec une requête HEAD, puis GET si le serveur refuse HEAD.
    """
    if ouvrir is None:
        def ouvrir(url, t):
            req = urllib.request.Request(
                url, method="HEAD",
                headers={"User-Agent": "promos-liens/1.0"},
            )
            try:
                with urllib.request.urlopen(req, timeout=t) as r:
                    return r.getcode()
            except urllib.error.HTTPError as e:
                # Certains serveurs refusent HEAD : on retente en GET.
                if e.code in (405, 501):
                    req2 = urllib.request.Request(
                        url, headers={"User-Agent": "promos-liens/1.0"})
                    try:
                        with urllib.request.urlopen(req2, timeout=t) as r2:
                            return r2.getcode()
                    except urllib.error.HTTPError as e2:
                        return e2.code
                    except (urllib.error.URLError, TimeoutError, OSError):
                        return 0
                return e.code
            except (urllib.error.URLError, TimeoutError, OSError):
                return 0

    morts = []
    vus = set()
    for url in liens or []:
        url = str(url or "").strip()
        if not url or url in vus:
            continue
        vus.add(url)
        code = ouvrir(url, timeout)
        if not _vivant(code):
            morts.append((url, code))
    return morts


def main():
    import json
    import os
    import sys
    chemin = os.path.join("data", "promos.json")
    try:
        with open(chemin, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        print("promos.json illisible")
        return 1
    liens = [x.get("lien") for x in (data.get("items") or [])]
    morts = verifier(liens)
    if not morts:
        print("Tous les liens répondent (%d vérifiés)." % len(set(liens)))
        return 0
    print("%d lien(s) mort(s) :" % len(morts))
    for url, code in morts:
        print(" -", code or "injoignable", url)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())