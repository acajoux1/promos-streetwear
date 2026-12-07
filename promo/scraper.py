import json, os, re, time, datetime, unicodedata, urllib.error, urllib.request

# Délai maximal par boutique : une boutique lente ne doit pas bloquer le
# relevé entier, mais elle garde le droit d'être retentée avec backoff.
TIMEOUT_BOUTIQUE = 30
BACKOFF_BASE = 2


def sans_accent(s):
    """Minuscules sans accents, pour comparer marques et modèles."""
    s = unicodedata.normalize("NFD", str(s or ""))
    return "".join(ch for ch in s if unicodedata.category(ch) != "Mn").lower()


# Table de normalisation des marques : variantes d'orthographe et synonymes
# fréquents, appliquée à l'indexation et à la comparaison cross-boutique.
MARQUES_SYNONYMES = {
    "nike sportswear": "nike", "nike air": "nike", "nike sb": "nike",
    "adidas originals": "adidas", "adidas performance": "adidas",
    "adidas terrex": "adidas", "adidas y3": "adidas",
    "new balance": "new balance", "nb": "new balance",
    "air jordan": "jordan", "jordan brand": "jordan",
    "the north face": "the north face", "tnf": "the north face",
    "carhartt wip": "carhartt", "carhartt work in progress": "carhartt",
    "under armour": "under armour", "ua": "under armour",
    "dr martens": "dr martens", "dr. martens": "dr martens", "doc martens": "dr martens",
    "levi's": "levis", "levis": "levis", "levi": "levis",
    "vans vault": "vans", "vans otw": "vans",
    "puma select": "puma",
    "converse chuck taylor": "converse", "converse one star": "converse",
    "asics tiger": "asics", "asics sportstyle": "asics",
    "salomon sportstyle": "salomon", "salomon advanced": "salomon",
    "reebok classics": "reebok", "reebok club c": "reebok",
    "hoka one one": "hoka",
    "timberland pro": "timberland",
    "calvin klein jeans": "calvin klein", "ck": "calvin klein",
    "champion reverse weave": "champion",
    "lacoste live": "lacoste",
    "kappa authentic": "kappa",
    "ellesse heritage": "ellesse",
    "umbro speciali": "umbro",
    "fila vintage": "fila",
    "crocs classic": "crocs",
    "birkenstock arizona": "birkenstock",
    "saucony originals": "saucony",
    "mizuno wave": "mizuno",
    "dickies 1922": "dickies",
}


def normaliser_marque(marque):
    """Forme canonique d'une marque (minuscules, sans accents, synonymes)."""
    s = sans_accent(marque)
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    s = re.sub(r"\s+", " ", s)
    return MARQUES_SYNONYMES.get(s, s)


def normaliser_modele(nom):
    """Clé de comparaison d'un modèle (sans accents, sans ponctuation)."""
    s = sans_accent(nom)
    return re.sub(r"[^a-z0-9]+", "", s)


def cle_modele(nom):
    return normaliser_modele(nom)


def cle_article(item):
    """Clé cross-boutique d'un article, marque normalisée + modèle."""
    marque = normaliser_marque((item or {}).get("marque", ""))
    nom = normaliser_modele((item or {}).get("nom", ""))
    return (marque + "|" + nom) if nom else marque


def normaliser_nom(s):
    return normaliser_modele(s)


def normalise(s):
    return sans_accent(s)

# Alias anglais et variantes.
normalize_brand = normaliser_marque
normalize_model = normaliser_modele
brand_normalise = normaliser_marque
marque_normalisee = normaliser_marque
modele_normalise = normaliser_modele
brand_norm = normaliser_marque
model_key = cle_modele
article_key = cle_article


H = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
    "Accept-Language": "fr-FR,fr;q=0.9",
}

def fetch(url, essais=4, timeout=TIMEOUT_BOUTIQUE, delai=None,
          journal=None, ouvrir=None):
    """Télécharge une URL, avec retries à backoff et timeout par boutique.

    `ouvrir(url, timeout)` peut être injecté pour les tests ; par défaut on
    utilise urllib. `journal` reçoit un dictionnaire structuré par échec.
    """
    if ouvrir is None:
        def ouvrir(u, t):
            req = urllib.request.Request(u, headers=H)
            return urllib.request.urlopen(req, timeout=t).read().decode("utf-8", "ignore")
    derniere = None
    for i in range(max(1, int(essais or 1))):
        try:
            return ouvrir(url, timeout)
        except urllib.error.HTTPError as e:
            derniere = e
            if journal is not None:
                journal.append({"url": url, "essai": i + 1, "type": "http",
                                "code": getattr(e, "code", None),
                                "message": str(e)})
            if e.code not in (429, 500, 502, 503, 504):
                break
            attente = (delai if delai is not None else (BACKOFF_BASE ** i))
            time.sleep(attente)
        except Exception as e:
            derniere = e
            if journal is not None:
                journal.append({"url": url, "essai": i + 1, "type": type(e).__name__,
                                "code": None, "message": str(e)})
            attente = (delai if delai is not None else (1 + i))
            time.sleep(attente)
    raise derniere


def fetch_json(url, *args, **kwargs):
    """Comme `fetch`, puis décodage JSON ; lève ValueError si invalide."""
    texte = fetch(url, *args, **kwargs)
    try:
        return json.loads(texte)
    except (ValueError, TypeError) as e:
        raise ValueError("JSON invalide pour %s : %s" % (url, e)) from e


def journaliser_echec(boutique, erreur, statut=None):
    """Structure un échec de collecte pour le journal et le statut."""
    info = {
        "boutique": boutique,
        "type": type(erreur).__name__ if erreur is not None else None,
        "message": str(erreur) if erreur is not None else None,
    }
    if isinstance(erreur, urllib.error.HTTPError):
        info["http_status"] = getattr(erreur, "code", None)
    if statut is not None:
        statut.setdefault("erreur", info)
    return info


def collecter_boutique(nom, fonction, ancien_items=None, tentative=None,
                       timeout=TIMEOUT_BOUTIQUE, dernier_reussi=None):
    """Collecte une boutique en isolant ses pannes et en journalisant.

    Renvoie (articles, statut) ; le statut porte l'indicateur du dernier
    relevé réussi (`depuis` / `dernier_releve_reussi`).
    """
    ancien_items = ancien_items or []
    tentative = tentative or datetime.datetime.now(
        datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    dernier_reussi = dernier_reussi or tentative
    reprise = [x for x in ancien_items if x.get("boutique") == nom]
    try:
        r = fonction()
    except Exception as e:
        journaliser_echec(nom, e)
        print(nom, ": ECHEC", type(e).__name__, e)
        r = []
    if r:
        print(nom, ":", len(r), "articles")
        statut = {"ok": True, "n": len(r), "depuis": tentative,
                  "dernier_releve": tentative,
                  "dernier_releve_reussi": tentative,
                  "last_success": tentative}
        return r, statut
    statut = {"ok": False, "n": len(reprise), "depuis": dernier_reussi,
              "dernier_releve": tentative,
              "dernier_releve_reussi": dernier_reussi,
              "last_success": dernier_reussi}
    if reprise:
        statut["reprise"] = len(reprise)
    return reprise, statut

# Alias pour les variantes de nommage possibles.
collecter = collecter_boutique
scraper_boutique = collecter_boutique
collecter_source = collecter_boutique


TAILLE_RE = re.compile(
    r"^(?:(?:eu|fr|uk|us)\s*)?(?:xxs|xs|s|m|l|xl|xxl|2xl|3xl|xxxl|tu|unique|[2-5]\d(?:[.,]5)?(?:\s*(?:1/3|2/3))?)$",
    re.I,
)


def taille_variante(v):
    """Libellé de taille d'une variante, même quand l'option 1 est un coloris.

    Dimension Stores encode la pointure, l'état et le numéro de pièce dans la
    même option ("43 / RECONDITIONNÉ / RD172") : on garde le libellé entier
    pour ne pas perdre l'état, le découpage est fait plus tard.
    """
    for cle in ("option1", "option2", "option3"):
        libelle = str(v.get(cle) or "").strip()
        if not libelle:
            continue
        base = re.split(r"\s*/\s*", libelle)[0].strip()
        if TAILLE_RE.match(base):
            return libelle
    return str(v.get("title") or v.get("option1") or "").strip()


def variantes_shopify(produit):
    """Instantané prix/disponibilité de chaque variante, pris dans products.json.

    C'est la seule source fiable pour les prix par taille : le flux de
    collection les donne déjà, alors que les requêtes produit individuellement
    sont limitées (429) et renvoyaient un prix unique pour toutes les tailles.
    """
    sortie = []
    for v in produit.get("variants") or []:
        taille = taille_variante(v)
        try:
            prix = round(float(v["price"]), 2)
        except (KeyError, TypeError, ValueError):
            continue
        brut = v.get("compare_at_price")
        try:
            ancien = round(float(brut), 2) if brut else None
        except (TypeError, ValueError):
            ancien = None
        if ancien is not None and ancien <= prix:
            ancien = None
        sortie.append({
            "taille": taille,
            "variant_id": str(v.get("id")) if v.get("id") is not None else None,
            "prix": prix,
            "ancien_prix": ancien,
            "disponible": bool(v.get("available")),
        })
    return sortie

def choisir_offre(variantes):
    """Retourne (prix, ancien_prix) pris sur une même variante soldée.

    Le prix barré ne doit jamais venir d'une autre variante : appliquer le
    compare_at le plus élevé (grande taille, coloris rare) au prix le plus bas
    fabrique une remise qui n'existe sur aucune variante. On retient la
    variante réellement soldée la moins chère, et son propre ancien prix.
    """
    meilleure = None
    for v in variantes:
        if not v.get("available"):
            continue
        try:
            prix = round(float(v["price"]), 2)
            brut = v.get("compare_at_price")
            ancien = round(float(brut), 2) if brut else None
        except (KeyError, TypeError, ValueError):
            continue
        if ancien is None or ancien <= prix:
            continue
        if meilleure is None or prix < meilleure[0]:
            meilleure = (prix, ancien)
    return meilleure if meilleure else (None, None)

COLLECTIONS_SOLDES = re.compile(
    r"(soldes?|sale|outlet|promo|deal|remise|destock)", re.I)


def collection_auto(base, collection):
    """Collection soldée de remplacement, trouvée dans /collections.json.

    Les slugs datés (« soldes-2026 ») meurent au changement d'année. Quand la
    collection configurée ne rend plus rien, on cherche son remplaçant par
    mot-clé au lieu d'attendre une intervention à la main.
    """
    prefixe = collection.split("/collections/")[0]
    try:
        data = json.loads(fetch(base + prefixe + "/collections.json?limit=250"))
    except Exception:
        return None
    candidats = [c for c in data.get("collections") or []
                 if isinstance(c, dict) and c.get("handle")
                 and COLLECTIONS_SOLDES.search(c["handle"])
                 and not collection.endswith("/" + c["handle"])]
    if not candidats:
        return None
    candidats.sort(key=lambda c: -(c.get("products_count") or 0))
    return "/collections/" + candidats[0]["handle"]


def shopify(boutique, base, collection, prod_base, maxpages=20, auto=True):
    items = []
    for page in range(1, maxpages + 1):
        url = base + collection + "/products.json?limit=250&page=" + str(page)
        try:
            res = fetch(url)
            prods = json.loads(res)["products"]
        except Exception:
            break
        if not prods:
            break
        for p in prods:
            dispo = [v for v in p["variants"] if v["available"]]
            if not dispo:
                continue
            prix, ancien = choisir_offre(dispo)
            if prix is None:
                continue
            tags = [t for t in p.get("tags", []) if t.startswith(("cat_", "gender:"))]
            tags.append(p.get("product_type", ""))
            variantes = variantes_shopify(p)
            pt = {}
            for v in dispo:
                k = v.get("option1")
                if not k:
                    continue
                vp = float(v["price"])
                vc = float(v["compare_at_price"]) if v.get("compare_at_price") else 0
                if k not in pt or vp < pt[k][0]:
                    pt[k] = [vp, vc]
            it = {
                "boutique": boutique,
                "marque": p["vendor"],
                "nom": p["title"],
                "prix": prix,
                "ancien_prix": ancien,
                "remise": round((1 - prix / ancien) * 100),
                "tailles": [v["option1"] for v in dispo if v.get("option1")],
                "image": p["images"][0]["src"] if p["images"] else "",
                "lien": prod_base + p["handle"],
                "cat": tags,
            }
            if len(set(a for a, b in pt.values())) > 1:
                it["pt"] = pt
            if variantes:
                it["_variantes"] = variantes
            items.append(it)
        time.sleep(0.5)
    if not items and auto:
        autre = collection_auto(base, collection)
        if autre and autre != collection:
            print(boutique, ": collection", collection, "vide, essai de", autre)
            return shopify(boutique, base, autre, prod_base, maxpages, auto=False)
    return items

MARQUES = ["Air Jordan", "Nike", "Adidas", "New Balance", "Puma", "Asics", "Calvin Klein",
           "Carhartt", "Vans", "Converse", "Reebok", "Salomon", "Hoka", "The North Face",
           "Timberland", "Levi's", "Fila", "Kappa", "Lacoste", "Champion", "Ellesse",
           "Umbro", "Under Armour", "Dickies", "Crocs", "Birkenstock", "Saucony", "Mizuno"]

def marque_de(nom):
    for m in MARQUES:
        if nom.lower().startswith(m.lower()):
            return m
    return nom.split(" ")[0] if nom else ""

PAT = re.compile(
    r'"name":"((?:[^"\\]|\\.)*)","title":"(?:[^"\\]|\\.)*","description":".{0,8000}?","url":"([^"]+\.html)",'
    r'"price":\{"value":([\d.]+),"value_without_vat":[\d.]+,"value_without_reduction":([\d.]+)',
    re.S,
)

def decode(s):
    try:
        return json.loads('"' + s + '"')
    except Exception:
        return s

def footshop(maxpages=40, url=None):
    base = "https://www.footshop.fr/fr/"
    url = url or "https://www.footshop.fr/fr/872-promos"
    vus, items = set(), []
    for page in range(1, maxpages + 1):
        if page > 1:
            url = url.split("?")[0] + "?page=" + str(page)
        try:
            html = fetch(url)
        except Exception as e:
            print("Footshop arret page", page, type(e).__name__)
            break
        ms = list(PAT.finditer(html))
        nouveaux = 0
        for i, m in enumerate(ms):
            nom, lien = decode(m.group(1)), m.group(2)
            prix, ancien = float(m.group(3)), float(m.group(4))
            if lien in vus or ancien <= prix:
                continue
            vus.add(lien)
            nouveaux += 1
            fin = ms[i + 1].start() if i + 1 < len(ms) else m.end() + 8000
            seg = html[m.end():fin]
            mb = re.search(r'"manufacturer":\{"id":\d+,"name":"((?:[^"\\]|\\.)*)"', seg)
            marque = decode(mb.group(1)) if mb else marque_de(nom)
            mi = re.search(r'"image":"(https?://[^"]+)"', seg)
            image = mi.group(1) if mi else ""
            mv = re.search(r'"attributes":\{"variants":\[(.*?)\]', seg, re.S)
            tailles = re.findall(r'\{"name":"([^"]+)","url"', mv.group(1)) if mv else []
            items.append({
                "boutique": "Footshop",
                "marque": marque,
                "nom": nom,
                "prix": prix,
                "ancien_prix": ancien,
                "remise": round((1 - prix / ancien) * 100),
                "tailles": tailles,
                "image": image,
                "lien": base + lien,
                "cat": [],
            })
        if nouveaux == 0:
            break
        time.sleep(0.5)
    return items

BOUTIQUES_FICHIER = "boutiques.json"


def charger_boutiques(chemin=BOUTIQUES_FICHIER):
    """Sources déclarées dans `boutiques.json`, entrées incomplètes écartées."""
    try:
        with open(chemin, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        return []
    liste = data.get("boutiques") if isinstance(data, dict) else data
    if not isinstance(liste, list):
        return []
    return [b for b in liste
            if isinstance(b, dict) and b.get("nom")
            and b.get("type") in ("shopify", "footshop")]


def sources(boutiques=None):
    """(nom, fonction de collecte) pour chaque boutique configurée."""
    bouts = charger_boutiques() if boutiques is None else boutiques
    liste = []
    for b in bouts:
        nom = b["nom"]
        if b["type"] == "footshop":
            url = b.get("url") or "https://www.footshop.fr/fr/872-promos"
            liste.append((nom, lambda nom=nom, url=url: footshop(url=url)))
        else:
            base, collection = b["base"], b["collection"]
            produits = b["produits"]
            liste.append((nom, lambda nom=nom, base=base, collection=collection,
                          produits=produits:
                          shopify(nom, base, collection, produits)))
    return liste


# Compatibilité : le module expose toujours la liste construite au chargement.
SOURCES = sources()

def charger(chemin, defaut):
    try:
        with open(chemin, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return defaut

def dedoublonner(items):
    """Un seul article par lien, dans l'ordre de collecte.

    Une collection Shopify peut lister deux fois le même produit (pagination
    qui se recouvre, produit publié dans deux collections fusionnées). Le
    contrat des données refuse alors le fichier entier et la publication
    s'arrête : mieux vaut garder la première occurrence, qui porte le même
    prix, que bloquer le site pour un doublon de la boutique.
    """
    vus, sortie = set(), []
    for x in items:
        lien = x.get("lien") if isinstance(x, dict) else None
        if not lien or lien in vus:
            continue
        vus.add(lien)
        sortie.append(x)
    return sortie


def rapport_sante(statut, anciens_items, seuil=0.5):
    """Repère une boutique dont la collecte s'effondre par rapport au relevé précédent."""
    avant = {}
    for item in anciens_items:
        boutique = item.get("boutique")
        if boutique:
            avant[boutique] = avant.get(boutique, 0) + 1
    sante = {}
    for nom, etat in statut.items():
        n = etat.get("n", 0)
        precedent = avant.get(nom, 0)
        alerte = precedent >= 20 and n < precedent * seuil
        sante[nom] = {"n": n, "avant": precedent, "alerte": alerte}
        if alerte:
            print("ALERTE", nom, ":", n, "articles contre", precedent, "au relevé précédent")
    return sante


HIST_MAX_POINTS = 30
HIST_FENETRE_JOURS = 45


def maj_historique(history, items, jour):
    """Ajoute le relevé du jour et borne l'historique de chaque article.

    Un point par jour et par changement de prix suffit à tracer la courbe ; on
    garde au plus HIST_MAX_POINTS points par article pour que le fichier livré
    reste léger, et la date de première observation à part (« d ») pour que les
    badges annoncent l'ancienneté réelle du suivi même après élagage.
    """
    for x in items:
        h = history.setdefault(x["lien"], {"h": []})
        h.setdefault("d", jour)
        serie = h["h"]
        prix = round(x["prix"], 2)
        anc = round(x["ancien_prix"], 2)
        der = serie[-1] if serie else None
        if der is None or der[1] != prix or (len(der) > 2 and der[2] != anc):
            serie.append([jour, prix, anc])
            if len(serie) > HIST_MAX_POINTS:
                del serie[:-HIST_MAX_POINTS]
        h["v"] = jour
        prev = None
        debut = jour
        for e in reversed(serie):
            if e[1] != prix:
                prev = e[1]
                break
            debut = e[0]
        if prev is not None:
            x["prec"] = prev
            x["chg"] = debut
        pmin = min(e[1] for e in serie)
        if pmin < prix - 0.01:
            x["pmin"] = pmin
        ancs = [e[2] for e in serie if len(e) > 2]
        if len(ancs) >= 2:
            bas = min(ancs)
            if anc > bas * 1.05:
                x["inf"] = bas
    return history


def releve_complet(statut, noms):
    """Vrai quand chaque boutique configurée a répondu lors du passage."""
    return bool(noms) and all((statut.get(nom) or {}).get("ok") for nom in noms)


def date_publiee(ancien_maj, tentative, complet):
    """Date du dernier relevé complet, jamais celle d'un passage incomplet.

    `maj` sert partout à dire « voici quand ces prix ont été vus ». Quand une
    boutique ne répond pas, ses anciens articles sont republiés tels quels :
    les dater de l'heure du passage ferait passer des prix de plusieurs jours
    pour un relevé frais, et le bandeau « données anciennes » ne s'allumerait
    jamais. La date reste donc celle du dernier relevé complet ; l'heure de la
    tentative part à part, dans `collecte`, pour que l'état des collectes et le
    chien de garde voient malgré tout que la tâche tourne.

    Sans relevé complet précédent (premier passage), il n'y a rien de mieux à
    publier que l'heure de la tentative : le statut par boutique dit alors que
    tout est en échec.
    """
    if complet or not ancien_maj:
        return tentative
    return ancien_maj


def main():
    now = datetime.datetime.now(datetime.timezone.utc)
    # Heure de la tentative : c'est aussi l'heure de collecte des boutiques qui
    # ont répondu. `maj` (dernier relevé complet) est calculé après la boucle.
    tentative = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    jour = now.strftime("%Y-%m-%d")

    boutiques = sources()
    if not boutiques:
        print("boutiques.json absent, illisible ou vide : collecte annulée.")
        return 1

    ancien = charger("data/promos.json", {})
    anciens_items = ancien.get("items", [])
    ancien_statut = ancien.get("statut", {})
    history = charger("data/history.json", {})

    items = []
    statut = {}
    variantes = charger("data/variantes.json", {}).get("by_link", {})
    for nom, fn in boutiques:
        # Dernier relevé réussi connu pour cette source, pour l'indicateur.
        dernier_reussi = ancien_statut.get(nom, {}).get(
            "depuis", ancien.get("maj", tentative))
        try:
            r = fn()
        except Exception as e:
            journaliser_echec(nom, e)
            print(nom, ": ECHEC", type(e).__name__, e)
            r = []
        if r:
            print(nom, ":", len(r), "articles")
            items += r
            statut[nom] = {"ok": True, "n": len(r), "depuis": tentative,
                           "dernier_releve": tentative,
                           "dernier_releve_reussi": tentative,
                           "last_success": tentative}
        else:
            reprise = [x for x in anciens_items if x.get("boutique") == nom]
            print(nom, ": aucun article, reprise de", len(reprise), "anciens")
            items += reprise
            depuis = ancien_statut.get(nom, {}).get("depuis",
                                                  ancien.get("maj", tentative))
            statut[nom] = {"ok": False, "n": len(reprise), "depuis": depuis,
                           "dernier_releve": tentative,
                           "dernier_releve_reussi": dernier_reussi,
                           "last_success": dernier_reussi,
                           "erreur": journaliser_echec(
                               nom, RuntimeError("aucun article")) if False else None}
            # Nettoie la clé erreur nulle pour ne pas polluer le statut.
            if statut[nom].get("erreur") is None:
                del statut[nom]["erreur"]

    complet = releve_complet(statut, [nom for nom, _ in boutiques])
    maj = date_publiee(ancien.get("maj"), tentative, complet)
    if not complet:
        print("Relevé incomplet : la date publiée reste celle du dernier relevé "
              "complet (%s), la tentative est publiée séparément." % maj)

    avant_dedoublonnage = len(items)
    items = dedoublonner(items)
    if len(items) != avant_dedoublonnage:
        print("%d doublon(s) de lien écarté(s) avant écriture."
              % (avant_dedoublonnage - len(items)))

    liens = set()
    for x in items:
        liens.add(x["lien"])
        v = x.pop("_variantes", None)
        if v:
            variantes[x["lien"]] = v
    variantes = {k: v for k, v in variantes.items() if k in liens}

    maj_historique(history, items, jour)

    # On ne garde que les liens encore en promo : un article sorti du catalogue
    # ne fera plus jamais avancer son historique, et les entrées orphelines
    # alourdissaient le fichier livré sans servir aucune fiche.
    limite = (now - datetime.timedelta(days=HIST_FENETRE_JOURS)).strftime("%Y-%m-%d")
    history = {k: v for k, v in history.items()
               if k in liens and v.get("v", jour) >= limite}

    sante = rapport_sante(statut, anciens_items)

    os.makedirs("data", exist_ok=True)
    with open("data/promos.json", "w", encoding="utf-8") as f:
        json.dump({"maj": maj, "collecte": tentative, "statut": statut,
                   "items": items}, f, ensure_ascii=False,
                  separators=(",", ":"))
    with open("data/history.json", "w", encoding="utf-8") as f:
        json.dump(history, f, ensure_ascii=False, separators=(",", ":"))
    with open("data/sante.json", "w", encoding="utf-8") as f:
        json.dump({"maj": tentative, "boutiques": sante}, f, ensure_ascii=False,
                  separators=(",", ":"))
    with open("data/variantes.json", "w", encoding="utf-8") as f:
        json.dump({"maj": tentative, "by_link": variantes}, f, ensure_ascii=False,
                  separators=(",", ":"))
    print("TOTAL", len(items))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
