import json
import os
import tempfile
import unittest
from datetime import date, timedelta
from unittest import mock
from urllib import error as urlerror

from promo import scraper
from promo.retention import HISTORIQUE_POINTS

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class TestDatePubliee(unittest.TestCase):
    """`maj` ne doit dater que les relevés réellement complets.

    Quand une boutique ne répond pas, ses anciens prix sont republiés : les
    dater de l'heure du passage ferait passer du vieux pour du frais.
    """

    ANCIEN = "2026-12-01T09:32:31Z"
    TENTATIVE = "2026-12-06T06:17:52Z"

    def test_releve_complet_avance_la_date(self):
        statut = {"A": {"ok": True}, "B": {"ok": True}}
        self.assertTrue(scraper.releve_complet(statut, ["A", "B"]))
        self.assertEqual(
            scraper.date_publiee(self.ANCIEN, self.TENTATIVE, True), self.TENTATIVE)

    def test_une_boutique_muette_garde_la_date_du_dernier_releve_complet(self):
        statut = {"A": {"ok": True}, "B": {"ok": False}}
        self.assertFalse(scraper.releve_complet(statut, ["A", "B"]))
        self.assertEqual(
            scraper.date_publiee(self.ANCIEN, self.TENTATIVE, False), self.ANCIEN)

    def test_toutes_les_boutiques_muettes_gardent_la_date(self):
        statut = {"A": {"ok": False}, "B": {"ok": False}}
        self.assertFalse(scraper.releve_complet(statut, ["A", "B"]))
        self.assertEqual(
            scraper.date_publiee(self.ANCIEN, self.TENTATIVE, False), self.ANCIEN)

    def test_premier_passage_en_echec_publie_la_tentative(self):
        self.assertEqual(scraper.date_publiee(None, self.TENTATIVE, False),
                         self.TENTATIVE)

    def test_boutique_absente_du_statut_compte_comme_muette(self):
        self.assertFalse(scraper.releve_complet({"A": {"ok": True}}, ["A", "B"]))
        self.assertFalse(scraper.releve_complet({}, []))


class TestChoixOffre(unittest.TestCase):
    def test_prix_barre_vient_de_la_meme_variante(self):
        variantes = [
            {"price": "99.00", "compare_at_price": "150.00", "available": True},
            {"price": "79.00", "compare_at_price": None, "available": True},
            {"price": "59.00", "compare_at_price": "199.00", "available": False},
        ]
        prix, ancien = scraper.choisir_offre(variantes)
        self.assertEqual(prix, 99.0)
        self.assertEqual(ancien, 150.0)

    def test_aucune_variante_soldee(self):
        variantes = [
            {"price": "120.00", "compare_at_price": "120.00", "available": True},
            {"price": "110.00", "compare_at_price": None, "available": True},
        ]
        self.assertEqual(scraper.choisir_offre(variantes), (None, None))

    def test_variante_la_moins_chere_parmi_les_soldees(self):
        variantes = [
            {"price": "80.00", "compare_at_price": "100.00", "available": True},
            {"price": "70.00", "compare_at_price": "140.00", "available": True},
        ]
        self.assertEqual(scraper.choisir_offre(variantes), (70.0, 140.0))

    def test_variantes_shopify_prix_par_taille(self):
        produit = {
            "variants": [
                {"id": 11, "option1": "43 / RECONDITIONNÉ / RD172", "price": "799.00", "compare_at_price": "1189.00", "available": True},
                {"id": 12, "option1": "42 / RECONDITIONNÉ / 61065", "price": "999.00", "compare_at_price": "1989.00", "available": True},
                {"id": 13, "option1": "42 / RECONDITIONNÉ / 78686", "price": "499.00", "compare_at_price": "400.00", "available": False},
            ]
        }
        variantes = scraper.variantes_shopify(produit)
        self.assertEqual([v["taille"] for v in variantes],
                         ["43 / RECONDITIONNÉ / RD172", "42 / RECONDITIONNÉ / 61065", "42 / RECONDITIONNÉ / 78686"])
        self.assertEqual([v["prix"] for v in variantes], [799.0, 999.0, 499.0])
        self.assertIsNone(variantes[2]["ancien_prix"])
        self.assertFalse(variantes[2]["disponible"])

    def test_taille_variante_ignore_le_coloris(self):
        self.assertEqual(scraper.taille_variante({"option1": "Noir", "option2": "42.5"}), "42.5")
        self.assertEqual(scraper.taille_variante({"option1": "M", "option2": "Noir"}), "M")

    def test_marque_deduite_du_nom(self):
        self.assertEqual(scraper.marque_de("Air Jordan 1 Low"), "Air Jordan")
        self.assertEqual(scraper.marque_de("New Balance 550"), "New Balance")
        self.assertEqual(scraper.marque_de("Veste inconnue"), "Veste")


class TestFetchResilience(unittest.TestCase):
    def test_timeout_reessaie_puis_leve(self):
        appels = {"n": 0}

        def ouvrir(url, timeout):
            appels["n"] += 1
            raise TimeoutError("delai depasse")

        with mock.patch.object(scraper.time, "sleep"):
            with self.assertRaises(TimeoutError):
                scraper.fetch("http://exemple.test", essais=3, ouvrir=ouvrir, delai=0)
        self.assertEqual(appels["n"], 3)

    def test_http_5xx_reessaie_puis_leve(self):
        appels = {"n": 0}

        def ouvrir(url, timeout):
            appels["n"] += 1
            raise urlerror.HTTPError(url, 503, "indisponible", {}, None)

        with mock.patch.object(scraper.time, "sleep"):
            with self.assertRaises(urlerror.HTTPError) as ctx:
                scraper.fetch("http://exemple.test", essais=4, ouvrir=ouvrir, delai=0)
        self.assertEqual(ctx.exception.code, 503)
        self.assertEqual(appels["n"], 4)

    def test_http_4xx_ne_reessaie_pas(self):
        appels = {"n": 0}

        def ouvrir(url, timeout):
            appels["n"] += 1
            raise urlerror.HTTPError(url, 404, "introuvable", {}, None)

        with mock.patch.object(scraper.time, "sleep"):
            with self.assertRaises(urlerror.HTTPError):
                scraper.fetch("http://exemple.test", essais=4, ouvrir=ouvrir, delai=0)
        self.assertEqual(appels["n"], 1)

    def test_fetch_json_invalide_leve_valueerror(self):
        with mock.patch.object(scraper, "fetch", return_value="{pas du json"):
            with self.assertRaises(ValueError):
                scraper.fetch_json("http://exemple.test")


class TestCollecterBoutique(unittest.TestCase):
    def test_journalise_timeout_et_reprend_les_anciens(self):
        anciens = [{"boutique": "B", "lien": "http://x/1"}]

        def fn():
            raise TimeoutError("delai depasse")

        r, statut = scraper.collecter_boutique(
            "B", fn, ancien_items=anciens, tentative="2026-12-08T00:00:00Z",
            dernier_reussi="2026-12-07T00:00:00Z")
        self.assertEqual(r, anciens)
        self.assertFalse(statut["ok"])
        self.assertEqual(statut["erreur"]["type"], "TimeoutError")
        self.assertEqual(statut["erreur"]["boutique"], "B")
        self.assertEqual(statut["dernier_releve_reussi"], "2026-12-07T00:00:00Z")

    def test_journalise_http_5xx(self):
        def fn():
            raise urlerror.HTTPError("http://x", 500, "boom", {}, None)

        r, statut = scraper.collecter_boutique("B", fn, tentative="T")
        self.assertEqual(r, [])
        self.assertFalse(statut["ok"])
        self.assertEqual(statut["erreur"]["type"], "HTTPError")
        self.assertEqual(statut["erreur"]["http_status"], 500)

    def test_journalise_json_invalide(self):
        def fn():
            raise ValueError("JSON invalide")

        r, statut = scraper.collecter_boutique("B", fn, tentative="T")
        self.assertEqual(r, [])
        self.assertFalse(statut["ok"])
        self.assertEqual(statut["erreur"]["type"], "ValueError")


class TestBadgesHorsSerie(unittest.TestCase):
    """Les extrêmes des badges se gardent hors de la série que l'élagage coupe.

    Le fichier publié reste borné par `elaguer_historique`, mais « déjà à X »
    et « prix barré à vérifier » ne doivent pas s'éteindre avec les vieux
    points qui les fondent.
    """

    LIEN = "https://a.test/products/piece"
    BAS = 50.0
    ARTICLE = {"lien": LIEN, "prix": 90.0, "ancien_prix": 120.0,
               "boutique": "BoutiqueTest", "nom": "Pièce", "tailles": ["M"]}

    def _serie(self, prix, anc):
        """35 points récents, tous identiques sauf le plus ancien."""
        debut = date.today() - timedelta(days=HISTORIQUE_POINTS + 5)
        return [[(debut + timedelta(days=n)).isoformat(), prix, anc]
                for n in range(HISTORIQUE_POINTS + 5)]

    def _preparer(self, serie):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        os.chdir(RACINE)
        self.addCleanup(os.chdir, RACINE)
        os.chdir(tmp.name)
        os.makedirs("data")
        with open("data/promos.json", "w", encoding="utf-8") as f:
            json.dump({"maj": serie[-1][0], "items": [], "statut": {}}, f)
        with open("data/history.json", "w", encoding="utf-8") as f:
            json.dump({self.LIEN: {"h": serie, "v": serie[-1][0],
                                   "d": serie[0][0]}}, f)

    def _releve(self):
        with mock.patch.object(
                scraper, "sources",
                return_value=[("BoutiqueTest", lambda: [dict(self.ARTICLE)])]):
            self.assertEqual(scraper.main(), 0)
        with open("data/promos.json", encoding="utf-8") as f:
            publie = json.load(f)["items"][0]
        with open("data/history.json", encoding="utf-8") as f:
            garde = json.load(f)[self.LIEN]
        return publie, garde

    def test_pmin_survit_aux_points_elagues(self):
        serie = self._serie(100.0, 120.0)
        # Le prix le plus bas est le point le plus ancien : hors des
        # HISTORIQUE_POINTS derniers, donc emporté par l'élagage.
        serie[0][1] = self.BAS
        self._preparer(serie)
        publie, garde = self._releve()
        self.assertEqual(publie["pmin"], self.BAS)
        self.assertEqual(garde["pmin"], self.BAS)
        self.assertEqual(len(garde["h"]), HISTORIQUE_POINTS)
        self.assertNotIn(self.BAS, [e[1] for e in garde["h"]])
        # Relevé suivant : le point bas n'est plus dans la série, le badge
        # doit quand même le retrouver dans l'entrée.
        publie, garde = self._releve()
        self.assertEqual(publie["pmin"], self.BAS)
        self.assertEqual(garde["pmin"], self.BAS)

    def test_inf_survit_aux_points_elagues(self):
        serie = self._serie(100.0, 120.0)
        # L'ancien prix le plus bas est le point le plus ancien : l'élagage
        # l'emporte, l'avertissement doit rester.
        serie[0][2] = 60.0
        article = dict(self.ARTICLE, prix=100.0)
        self._preparer(serie)
        with mock.patch.object(scraper, "sources",
                               return_value=[("BoutiqueTest",
                                              lambda: [dict(article)])]):
            for passage in (1, 2):
                self.assertEqual(scraper.main(), 0)
                with open("data/promos.json", encoding="utf-8") as f:
                    publie = json.load(f)["items"][0]
                with open("data/history.json", encoding="utf-8") as f:
                    garde = json.load(f)[self.LIEN]
                self.assertEqual(publie["inf"], 60.0, "passage %d" % passage)
                self.assertEqual(garde["inf"], 60.0)
                self.assertEqual(len(garde["h"]), HISTORIQUE_POINTS)
                self.assertNotIn(60.0, [e[2] for e in garde["h"]])


class TestMainCollecte(unittest.TestCase):
    def test_main_utilise_collecter_boutique_pour_chaque_source(self):
        with tempfile.TemporaryDirectory() as d:
            os.chdir(d)
            os.makedirs("data", exist_ok=True)
            source = mock.Mock(side_effect=TimeoutError("delai depasse"))

            def faux_charger(chemin, defaut):
                return defaut

            with mock.patch.object(scraper, "sources", return_value=[("BoutiqueTest", source)]), \
                 mock.patch.object(scraper, "charger", side_effect=faux_charger):
                code = scraper.main()
            self.assertEqual(code, 0)
            source.assert_called_once()
            with open("data/promos.json", encoding="utf-8") as f:
                statut = json.load(f)["statut"]["BoutiqueTest"]
            self.assertFalse(statut["ok"])
            self.assertEqual(statut["erreur"]["type"], "TimeoutError")


FIXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")


def fixture(nom):
    with open(os.path.join(FIXTURES, nom), encoding="utf-8") as f:
        return f.read()


class TestAdaptateursFiges(unittest.TestCase):
    """Contrat de chaque adaptateur sur une réponse figée, sans réseau.

    Le canari vérifie en direct que la source ressemble encore à ce que le
    scraper sait lire ; ces tests-ci couvrent l'autre moitié, qu'aucun contrôle
    distant ne voit : un remaniement du scraper ne doit plus changer ce qu'on
    sait extraire d'une réponse connue.
    """

    def shopify(self):
        """Le flux d'outlet : une page pleine, puis la page vide qui l'arrête."""
        with mock.patch.object(scraper, "fetch",
                              side_effect=[fixture("shopify-outlet.json"),
                                           json.dumps({"products": []})]), \
                mock.patch.object(scraper.time, "sleep"):
            return scraper.shopify("Boutique Test", "https://boutique.test",
                                  "/collections/outlet",
                                  "https://boutique.test/products/",
                                  maxpages=2, auto=False)

    def test_shopify_extrait_le_contrat_du_flux(self):
        items = self.shopify()
        self.assertEqual(len(items), 1)
        it = items[0]
        self.assertEqual(it["boutique"], "Boutique Test")
        self.assertEqual(it["marque"], "adidas Originals")
        self.assertEqual(it["nom"], "Samba OG Cloud White")
        self.assertEqual(it["prix"], 95.0)
        self.assertEqual(it["ancien_prix"], 145.0)
        self.assertEqual(it["remise"], 34)
        self.assertEqual(it["tailles"], ["41", "42"])
        self.assertEqual(it["lien"],
                         "https://boutique.test/products/samba-og-cloud-white")
        self.assertEqual(it["image"], "https://cdn.boutique.test/samba-og.jpg")
        self.assertEqual(it["cat"], ["cat_sneakers", "gender:mens", "Sneakers"])
        # Prix par taille : seule la variante disponible la moins chère fait foi.
        self.assertEqual(it["pt"]["41"], [95.0, 145.0])
        # L'instantané des variantes part avec l'article, taille épuisée comprise.
        self.assertEqual([v["taille"] for v in it["_variantes"]], ["41", "42", "43"])
        self.assertFalse(it["_variantes"][2]["disponible"])

    def test_shopify_ecarte_non_solde_et_epuise(self):
        liens = [x["lien"] for x in self.shopify()]
        self.assertNotIn("https://boutique.test/products/chemise-denim-regular", liens)
        self.assertNotIn("https://boutique.test/products/lot-chaussettes", liens)

    def test_dimension_garde_le_libelle_entier_d_une_variante(self):
        # Dimension Stores encode la pointure, l'état et le numéro de pièce dans
        # la même option : le libellé entier est conservé, sans quoi l'état et
        # la pièce disparaîtraient de la fiche.
        page = fixture("shopify-dimension.json")
        with mock.patch.object(scraper, "fetch",
                              side_effect=[page, json.dumps({"products": []})]), \
                mock.patch.object(scraper.time, "sleep"):
            items = scraper.shopify("Dimension Stores", "https://dimension.test",
                                  "/collections/good-deals",
                                  "https://dimension.test/products/",
                                  maxpages=2, auto=False)
        self.assertEqual(len(items), 1)
        it = items[0]
        self.assertEqual(it["tailles"],
                         ["43 / RECONDITIONNÉ / RD172", "42 / NEUF / RD171"])
        self.assertEqual(it["prix"], 210.0)
        self.assertEqual(it["remise"], 25)
        self.assertEqual([v["taille"] for v in it["_variantes"]],
                         ["43 / RECONDITIONNÉ / RD172", "42 / NEUF / RD171",
                          "44 / NEUF / RD173"])
        self.assertFalse(it["_variantes"][2]["disponible"])

    def test_footshop_extrait_le_balisage_et_ecarte_le_non_solde(self):
        page = fixture("footshop-promos.html")
        with mock.patch.object(scraper, "fetch", return_value=page), \
                mock.patch.object(scraper.time, "sleep"):
            items = scraper.footshop(maxpages=2)
        self.assertEqual(len(items), 1)
        it = items[0]
        self.assertEqual(it["boutique"], "Footshop")
        self.assertEqual(it["marque"], "Nike")
        self.assertEqual(it["nom"], "Nike Air Max 90 Essential")
        self.assertEqual(it["prix"], 89.99)
        self.assertEqual(it["ancien_prix"], 129.99)
        self.assertEqual(it["remise"], 31)
        self.assertEqual(it["tailles"], ["42", "43"])
        self.assertEqual(it["image"], "https://img.footshop.test/air-max-90.jpg")
        self.assertEqual(it["lien"],
                         "https://www.footshop.fr/fr/nike-air-max-90-essential.html")


if __name__ == "__main__":
    unittest.main(verbosity=2)
